/**
 * Les champs des zones de Sort et de ce qui tient à elles, aux deux cœurs, sur des sorts de fixture : la barrière qui trie
 * (`gate`, `enferme`), le `dedans` et ce qu'il lie à l'aire (`dansLAire`), son retour à chaque Round (`chaqueRound`), le Test
 * dû pour se mouvoir (`testAuMouvement`, `arrete`), les crans d'une incantation, la Psychologie apaisée, la Prière qui dure
 * encore. LDB 40 l.17 ; LDB 42 l.49, l.116 ; LDB 47 l.309 ; LDB 48 l.387-393 ; CRB 065 l.17 ; CRB 067 l.55, l.101 ;
 * CRB 070 l.49, l.173, l.565 ; CRB 071 l.111, l.422, l.547 ; CRB 072 l.19, l.146 ; CRB 074 l.27
 */
import { describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer } from '../data/schemas/catalogue/catalogue';
import { hasCondition } from '../engine/conditions';
import { evalCondition } from '../engine/flowCore';
import { combattantDeTest, tombeDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { difficulteDIncantation, type CastResult } from '../engine/magic';
import type { Coeur } from '../engine/modeleDeProgression';
import type { GameOp } from '../engine/ops';
import { effectivePsychTraits } from '../engine/psychology';
import { dispellableSpellsOn } from '../engine/dispel';
import { sortDansSaZone } from '../engine/polariteDesOps';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { combatConditionCtx } from './combat/flowEval';
import { applyCast, refusDuLancer } from './combatFlow';
import { applyZoneCrossings, rejouerLesZones, suivreLesZones } from './combatPlacement';
import { donnerUnTourNeuf, poser } from './combatDeTest.testkit';
import { occupied } from './monde/combatGeometry';
import { valeurNetteDeZone } from './monde/aiSpellValue';
import { actorIn } from './monde/combatants';
import type { Pt } from './monde/path';
import { decayZones, type BattleZone } from './monde/zones';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';

type Flow = NonNullable<SpellData['effects']>;
type OpDeZone = Omit<Partial<Extract<GameOp, { op: 'zone' }>>, 'dedans'> & { dedans?: { flow: Flow; chaqueRound?: 'entree' | 'fin' } };
const ops = (on: 'caster' | 'target', ...liste: object[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste as GameOp[] } }) as Flow;
const RIEN: Flow = { kind: 'sequence', etapes: [] };
/** Un sort à zone autour du lanceur, un disque d'un mètre de rayon par défaut, qui dure 3 Rounds. */
const aZone = (nom: string, zone: OpDeZone, champs: Partial<SpellData> = {}) => sortDeTest(nom, {
  range: { kind: 'self' }, duration: { kind: 'rounds', value: 3 }, effects: ops('caster', { op: 'zone', shape: 'disc', radiusMeters: 4, ...zone }), ...champs,
});
const DEMON = { kind: 'has', who: 'target', what: 'trait', ref: { id: 'demoniaque' } } as const;
const LIE = { op: 'condition', id: { id: 'brise' }, carried: true, dansLAire: true };
const TOMBE = ops('target', { op: 'condition', id: { id: 'a-terre' } });
const TEST = { characteristic: 'agilite', difficulty: 'intermediaire', menace: 'magie' } as const;
const testDe = (echec: Flow): Flow => ({ kind: 'test', test: TEST, reussite: RIEN, echec }) as Flow;

const CERCLE = aZone('cercle', { barrier: true, gate: DEMON });
const PRISON = aZone('prison', { barrier: true, enferme: true, gate: DEMON });
const EFFROI = aZone('effroi', { dedans: { flow: ops('target', LIE) }, affects: { kind: 'not', of: DEMON } });
const MIASME = aZone('miasme', { dedans: { flow: testDe(ops('target', { op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true })), chaqueRound: 'entree' } });
const FOURNAISE = aZone('fournaise', { dedans: { flow: testDe(ops('target', { op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true })), chaqueRound: 'fin' } });
const CALME = aZone('calme', { dedans: { flow: ops('target', { op: 'suppressPsych', types: ['animosite', 'haine'], dansLAire: true }) } });
const TANGAGE = sortDeTest('tangage', { range: { kind: 'touch' }, duration: { kind: 'rounds', value: 3 }, effects: ops('target', { op: 'testAuMouvement', flow: testDe(TOMBE) }) });
const muet = (unite: 'cran' | 'dr', amount: number) => aZone(`muet-${unite}`, { dedans: { flow: ops('target', { op: 'testMod', amount, unite, contexte: 'incantation', dansLAire: true }) } });
const MUET_EN_CRANS = muet('cran', -1);
const ORAISON = sortDeTest('oraison', { ecole: 'Béni', family: 'beni', cn: null, range: { kind: 'touch' }, duration: { kind: 'rounds', value: 3 }, effects: ops('target', { op: 'testMod', amount: 10 }) });
const LUMIERE = sortDeTest('lumiere', { cn: 4, range: { kind: 'touch' }, duration: { kind: 'instant' } });

poserLesSorts(CERCLE, PRISON, EFFROI, MIASME, FOURNAISE, CALME, TANGAGE, MUET_EN_CRANS, ORAISON, LUMIERE);

let banc: Banc;
const g = () => banc.getState();
const lu = (id: string): Combatant => actorIn(g(), id)!;
const a = (id: string, etat: string) => hasCondition(lu(id), etat, g().catalogue);
const REUSSIE: CastResult = { cast: true, roll: 30, target: 70, sl: drFixe(0), isCritical: false, isFumble: false };
const zone = () => g().battle!.zones![0];

/** Un combat au cœur `coeur` : le mage `m` en (2,2), et `autres` ; le tour à `actif`. */
function ouvrir(coeur: Coeur, autres: SurchargeDeCombattant[], actif = 'm', mage: SurchargeDeCombattant = {}): void {
  banc = ouvrirLeBanc({ catalogue: composer(BIBLIOTHEQUE, { regles: SANS_DEROUTE, coeur }) });
  poser(banc, [
    combattantDeTest({ id: 'm', label: 'Mage', kind: 'heros', pos: { x: 2, y: 2 }, ...mage }),
    ...autres.map((c) => combattantDeTest({ kind: 'heros', label: c.id, ...c })),
    combattantDeTest({ id: 'loin', label: 'Loin', kind: 'ennemi', pos: { x: 11, y: 11 } }),
  ], actif);
}
const lancer = (sort: { id: string }, cible = 'm') => {
  const caster = lu('m');
  applyCast(g, banc.setState, caster, [lu(cible)], sort as never, REUSSIE, false);
};
/** Porte `id` en `p`, comme un déplacement subi. */
const porter = (id: string, p: Pt) => {
  const de = lu(id).pos!;
  lu(id).pos = p;
  applyZoneCrossings(g, banc.setState, lu(id), [de, p]);
};
const ferme = (id: string, p: Pt, sansTest = false) => occupied(g().scene, g().battle!, lu(id), g().catalogue, sansTest).has(`${p.x},${p.y}`);
const DEMONIAQUE = { traits: [{ id: 'demoniaque' }] } as SurchargeDeCombattant;
const COEURS: Coeur[] = ['4e', '5e'];

describe.each(COEURS)('au cœur %s, la barrière trie', (coeur) => {
  it.each([
    { nom: 'le démon n’entre pas', sort: CERCLE, qui: DEMONIAQUE, pos: { x: 9, y: 2 }, vers: { x: 3, y: 2 }, barre: true },
    { nom: 'l’homme entre', sort: CERCLE, qui: {}, pos: { x: 9, y: 2 }, vers: { x: 3, y: 2 }, barre: false },
    { nom: 'le démon déjà dedans sort d’un cercle', sort: CERCLE, qui: DEMONIAQUE, pos: { x: 3, y: 2 }, vers: { x: 9, y: 2 }, barre: false },
    { nom: 'le démon ne sort pas d’une prison', sort: PRISON, qui: DEMONIAQUE, pos: { x: 3, y: 2 }, vers: { x: 9, y: 2 }, barre: true },
    { nom: 'le démon se meut dans sa prison', sort: PRISON, qui: DEMONIAQUE, pos: { x: 3, y: 2 }, vers: { x: 2, y: 3 }, barre: false },
    { nom: 'l’homme sort d’une prison de démon', sort: PRISON, qui: {}, pos: { x: 3, y: 2 }, vers: { x: 9, y: 2 }, barre: false },
  ])('$nom', ({ sort, qui, pos, vers, barre }) => {
    ouvrir(coeur, [{ id: 'x', pos, ...qui }]);
    lancer(sort);
    expect([false, true].map((sansTest) => ferme('x', vers, sansTest))).toEqual([barre, barre]);
  });

  it('un cavalier que la barrière arrête arrête sa monture', () => {
    ouvrir(coeur, [{ id: 'x', pos: { x: 9, y: 2 }, mountId: 'y', ...DEMONIAQUE }, { id: 'y', pos: { x: 9, y: 2 }, riderId: 'x' }, { id: 'z', pos: { x: 9, y: 5 } }]);
    lancer(CERCLE);
    expect(['y', 'z'].map((id) => ferme(id, { x: 3, y: 2 }))).toEqual([true, false]);
  });
});

describe.each(COEURS)('au cœur %s, l’État lié à la zone', (coeur) => {
  it('vient à qui s’y trouve et à qui y entre, s’en va à la sortie, et laisse l’État venu d’ailleurs', () => {
    ouvrir(coeur, [{ id: 'x', pos: { x: 3, y: 2 } }, { id: 'y', pos: { x: 9, y: 2 }, conditions: [{ id: 'brise', value: 1 }] as never }, { id: 'd', pos: { x: 2, y: 3 }, ...DEMONIAQUE }]);
    lancer(EFFROI);
    expect(['m', 'x', 'd'].map((id) => a(id, 'brise'))).toEqual([true, true, false]);
    porter('x', { x: 9, y: 4 });
    expect(a('x', 'brise')).toBe(false);
    const pions = () => lu('y').conditions.find((c) => c.id === 'brise')?.value ?? 0;
    porter('y', { x: 3, y: 2 });
    expect(pions()).toBe(2);
    porter('y', { x: 9, y: 2 });
    expect(pions()).toBe(1);
  });

  it('s’en va avec la zone', () => {
    ouvrir(coeur, [{ id: 'x', pos: { x: 3, y: 2 } }]);
    lancer(EFFROI);
    expect(lu('x').activeEffects?.map((e) => e.duration)).toEqual([{ scale: 'rounds', left: zone().rounds }]);
    expect(decayZones([{ ...zone(), rounds: 1 }]).zones).toEqual([]);
  });

  it('survit à la sauvegarde', () => {
    ouvrir(coeur, [{ id: 'x', pos: { x: 3, y: 2 } }]);
    lancer(EFFROI);
    const { battle } = g();
    banc.setState({ battle: { ...JSON.parse(JSON.stringify({ ...battle, reachable: null })), reachable: new Map() } });
    suivreLesZones(g, banc.setState);
    expect(lu('x').conditions.find((c) => c.id === 'brise')?.value).toBe(1);
    porter('x', { x: 9, y: 4 });
    expect(a('x', 'brise')).toBe(false);
  });
});

describe.each(COEURS)('au cœur %s, le Test dû pour se mouvoir', (coeur) => {
  const clic = (p: Pt) => g().cliquerLaCaseDuCombat(p, { confirm: true });
  const etape = () => g().pendingCascade?.participants[g().pendingCascade!.cursor];
  const jeter = (de: number) => { void draineCascade(g, 20, () => de); banc.reprendreLesEnAttente(); };
  const enMer = () => { ouvrir(coeur, [{ id: 'x', pos: { x: 6, y: 6 } }]); lancer(TANGAGE, 'x'); donnerUnTourNeuf(banc, 'x'); };

  it('réussi, le pas voulu se joue, et le Test vaut pour le Tour', () => {
    enMer();
    clic({ x: 7, y: 6 });
    expect([etape()?.kind, lu('x').pos]).toEqual(['testDuMouvement', { x: 6, y: 6 }]);
    jeter(5);
    expect([lu('x').pos, a('x', 'a-terre')]).toEqual([{ x: 7, y: 6 }, false]);
    clic({ x: 8, y: 6 });
    expect([g().pendingCascade, lu('x').pos]).toEqual([null, { x: 8, y: 6 }]);
  });

  it('raté, qui voulait marcher tombe et perd son Mouvement', () => {
    enMer();
    clic({ x: 7, y: 6 });
    jeter(95);
    expect([lu('x').pos, a('x', 'a-terre')]).toEqual([{ x: 6, y: 6 }, true]);
    clic({ x: 7, y: 6 });
    expect(lu('x').pos).toEqual({ x: 6, y: 6 });
  });

  it('un déplacement subi n’en demande aucun', () => {
    enMer();
    porter('x', { x: 7, y: 6 });
    expect([g().pendingCascade, a('x', 'a-terre')]).toEqual([null, false]);
  });

  it.each([{ de: 5, x: 5 }, { de: 95, x: 1 }])('une zone qui arrête s’ouvre au Test réussi et se ferme au Test raté (dé $de)', ({ de, x }) => {
    ouvrir(coeur, [{ id: 'x', pos: { x: 1, y: 2 } }], 'm', { pos: { x: 6, y: 9 } });
    g().battle!.zones = [{ id: 'z', label: 'Mur', tiles: Array.from({ length: 12 }, (_, y) => ({ x: 3, y })), rounds: 3, source: { kind: 'sort', id: CERCLE.id }, crossTest: { ...TEST }, arrete: true } satisfies BattleZone];
    donnerUnTourNeuf(banc, 'x');
    expect([ferme('x', { x: 3, y: 2 }), ferme('x', { x: 3, y: 2 }, true)]).toEqual([false, true]);
    clic({ x: 5, y: 2 });
    expect([etape()?.kind, lu('x').pos]).toEqual(['testDuMouvement', { x: 1, y: 2 }]);
    jeter(de);
    expect(lu('x').pos).toEqual({ x, y: 2 });
    expect(ferme('x', { x: 3, y: 2 })).toBe(de === 95);
  });

  it('le Test en attente survit à la sauvegarde', () => {
    enMer();
    clic({ x: 7, y: 6 });
    const { pendingCascade } = g();
    expect(JSON.parse(JSON.stringify(pendingCascade))).toEqual(pendingCascade);
    banc.setState({ pendingCascade: JSON.parse(JSON.stringify(pendingCascade)) });
    jeter(5);
    expect(lu('x').pos).toEqual({ x: 7, y: 6 });
  });
});

describe('le Test à chaque Round', () => {
  it('se joue une fois par Round et par corps, entrée et sortie comprises (CRB 074 l.27)', () => {
    ouvrir('5e', [{ id: 'x', kind: 'ennemi', pos: { x: 3, y: 2 }, characteristics: { agilite: 1 }, wounds: { current: 12, max: 12 } as never }]);
    const perdues = () => { void draineCascade(g, 20, () => 95); return lu('x').wounds.max - lu('x').wounds.current; };
    lancer(MIASME);
    expect(perdues()).toBe(1);
    porter('x', { x: 9, y: 2 });
    porter('x', { x: 3, y: 2 });
    expect(perdues()).toBe(1);
    rejouerLesZones(g, banc.setState);
    expect(perdues()).toBe(2);
    banc.setState({ battle: { ...g().battle!, round: 2 } });
    porter('x', { x: 9, y: 2 });
    porter('x', { x: 3, y: 2 });
    expect(perdues()).toBe(2);
  });

  it('à la fin du Round seule, ni la pose ni l’entrée n’en demandent, et le dernier Round le joue (EDOC 13 l.392 ; VDM 10 l.278)', () => {
    ouvrir('4e', [{ id: 'x', kind: 'ennemi', pos: { x: 9, y: 2 }, characteristics: { agilite: 1 }, wounds: { current: 12, max: 12 } as never }]);
    const perdues = () => { void draineCascade(g, 20, () => 95); return lu('x').wounds.max - lu('x').wounds.current; };
    lancer(FOURNAISE);
    porter('x', { x: 3, y: 2 });
    expect(perdues()).toBe(0);
    zone().rounds = 1;
    rejouerLesZones(g, banc.setState);
    expect(perdues()).toBe(1);
  });
});

describe('les crans d’une incantation (CRB 070 l.49, l.565)', () => {
  const difficulte = (id = 'm') => difficulteDIncantation(lu(id), LUMIERE as never, g().catalogue);

  it.each(COEURS)('au cœur %s, un cran dans l’aire, aucun dehors', (coeur) => {
    ouvrir(coeur, [{ id: 'x', pos: { x: 9, y: 2 } }]);
    lancer(MUET_EN_CRANS);
    expect([difficulte(), difficulte('x')]).toEqual(['complexe', 'intermediaire']);
    porter('m', { x: 9, y: 9 });
    expect(difficulte()).toBe('intermediaire');
  });

  it('un lanceur que nul air n’atteint incante à un cran de plus au cœur 5e, et garde sa Difficulté au cœur 4e', () => {
    const lues = COEURS.map((coeur) => {
      ouvrir(coeur, []);
      lu('m').activeEffects = [{ label: 'Gorge serrée', bonus: 0, duration: { scale: 'rounds', left: 2 }, suffocates: true } as never];
      return difficulte();
    });
    expect(lues).toEqual(['intermediaire', 'complexe']);
  });
});

describe.each(COEURS)('au cœur %s, la Psychologie apaisée', (coeur) => {
  it('se tait dans l’aire et revient dehors', () => {
    ouvrir(coeur, [{ id: 'x', pos: { x: 3, y: 2 }, psychTraits: [{ type: 'haine', target: 'orque' }, { type: 'effraye', target: 'orque' }] as never }]);
    const types = () => effectivePsychTraits(lu('x'), g().catalogue).map((p) => p.type);
    const avant = types();
    expect(avant).toContain('haine');
    lancer(CALME);
    expect(types()).toEqual(avant.filter((t) => t !== 'haine'));
    porter('x', { x: 9, y: 2 });
    expect(types()).toEqual(avant);
  });
});

describe.each(COEURS)('au cœur %s, la Prière qui dure encore (LDB 40 l.17 ; CRB 065 l.17)', (coeur) => {
  it('se refuse à qui l’a lancée jusqu’à ce qu’elle finisse, pas à un autre', () => {
    const pretre: SurchargeDeCombattant = { talents: [{ talentId: 'beni', times: 1 }] as never, skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 20 }] as never, spells: [ORAISON.id] as never };
    ouvrir(coeur, [{ id: 'x', pos: { x: 3, y: 2 }, ...pretre }], 'm', pretre);
    const refus = (id: string) => refusDuLancer(g(), lu(id), lu('m'), ORAISON as never)?.motif;
    expect(refus('m')).toBeUndefined();
    lancer(ORAISON, 'x');
    expect([refus('m'), refus('x')]).toEqual(['priereEnCours', undefined]);
    lu('x').activeEffects = [];
    expect(refus('m')).toBeUndefined();
  });
});

describe('les faits d’un corps que trie une zone (LDB 48 l.393 ; CRB 071 l.422)', () => {
  it.each([
    { champ: 'mutations' as const, corps: {}, vaut: 0 },
    { champ: 'mutations' as const, corps: { mutations: [{ kind: 'physique', label: 'Cornes' }] } as never as SurchargeDeCombattant, vaut: 1 },
    { champ: 'excesDeCorruption' as const, corps: { corruption: 6 }, vaut: 0 },
    { champ: 'excesDeCorruption' as const, corps: { corruption: 7 }, vaut: 1 },
  ])('$champ vaut $vaut', ({ champ, corps, vaut }) => {
    const tient = (value: number) => evalCondition({ kind: 'compare', subject: { who: 'target', field: champ }, op: '>=', value }, combatConditionCtx(combattantDeTest(corps), {}));
    expect([tient(vaut), tient(vaut + 1)]).toEqual([true, false]);
  });
  it('un corps tombé n’est pas pris', () => {
    ouvrir('5e', [{ id: 'x', pos: { x: 3, y: 2 } }]);
    tombeDeTest(lu('x'));
    lu('x').dead = true;
    lancer(EFFROI);
    expect(a('x', 'brise')).toBe(false);
  });
});

describe('ce que l’IA et la Dissipation lisent d’une zone (LDB 46 l.158 ; CRB 071 l.422)', () => {
  it('une barrière vaut contre l’adversaire qu’elle arrête, un `dedans` contre celui qu’il touche', () => {
    ouvrir('5e', [{ id: 'homme', kind: 'ennemi', pos: { x: 3, y: 2 } }, { id: 'demon', kind: 'ennemi', pos: { x: 2, y: 3 }, ...DEMONIAQUE }]);
    const vaut = (sort: { effects?: unknown }, id: string) =>
      valeurNetteDeZone(lu('m'), sortDansSaZone(sort as SpellData), [lu(id)], [], { landProb: 1, refEnemy: lu(id), horizon: 3, catalogue: g().catalogue }) > 0;
    expect([CERCLE, EFFROI].map((s) => ['homme', 'demon'].map((id) => vaut(s, id)))).toEqual([[false, true], [true, false]]);
  });

  it('la zone se dissipe comme le Sort qui la pose, sur son lanceur', () => {
    ouvrir('5e', []);
    lancer(CERCLE);
    expect(dispellableSpellsOn(g().battle!.combatants, g().battle!.zones).map((d) => [d.spellId, d.carriers])).toEqual([[CERCLE.id, ['m']]]);
  });
});
