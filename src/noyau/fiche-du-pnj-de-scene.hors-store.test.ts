/**
 * LA FICHE VIVANTE D'UN PNJ DE SCÈNE (#2333) : ce que la partie écrit sur lui se garde (`fichesDesPnj`) et se relit
 * partout où la partie le lit (`ficheDuPnjDeScene`) — prière, combat, taverne, temps, save.
 * LDB 40 l.25 ; LDB 41 l.17 ; LDB 09 l.260 ; NADJ 16 l.34 ; #5056
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { seedBattleRng, battleRng } from './battleRng';
import { applyEffects } from './combatEffects';
import { finalizeBattle } from './combatFlow';
import { touchActors } from './combatOrParty';
import { inBattleId } from './monde/combatants';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { garderLesFichesDesPnj } from './combatPlacement';
import { enTeteDuPorteur } from './ficheDuPorteur';
import { groupeDeScenario, tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { testScene } from '../scenes/test-fixture';
import { avecSequelles, traumaById, dechirureFractureFicheId } from '../engine/trauma';
import { applyOps } from '../engine/ops';
import { hasCondition, COND } from '../engine/conditions';
import { bonus } from '../engine/characteristics';
import { alcoholFailures } from '../engine/drunkenness';
import { raisonDeModeDeSoin, resolveWoundsHeal } from '../engine/healing';
import { setRule, resetRule } from '../engine/policy';
import { MINUTES_PER_DAY } from '../engine/clock';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { initialNet } from './etat';
import type { Combatant, HitLocation } from '../engine/types';
import type { EncounterMember, Scene, SceneEntity } from './monde/scene';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
afterEach(() => { vi.restoreAllMocks(); });

const s = () => banc.getState();

/** Sœur de Shallya : prêtresse au 2e Niveau, Invocation (Shallya) ; Prière 45. */
const SOEUR: SceneEntity = {
  id: 'soeur', kind: 'personnage', label: 'Sœur Hilde', creature: { id: 'humain' }, pos: { x: 2, y: 2 },
  carrieres: { pretre: 2 }, talentsDeCarriere: { pretre: [{ id: 'invocation', spec: 'shallya' }] },
} as SceneEntity;
const BRUTE: SceneEntity = { id: 'brute', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 15, y: 10 } } as SceneEntity;

const membres = (soeur: Omit<EncounterMember, 'entityId'>): EncounterMember[] => [{ entityId: 'soeur', ...soeur }, { entityId: 'brute' }];

/** La scène de la sœur : deux rencontres où elle est alliée puis adverse. */
function sceneDeLaSoeur(id = 'chez-la-soeur'): Scene {
  const sc = testScene();
  return {
    ...sc, id,
    entities: [sc.entities.find((e) => e.kind === 'heroStart')!, SOEUR, BRUTE],
    encounters: [{ id: 'enc-allie', members: membres({ side: 'allie' }) }, { id: 'enc-adverse', members: membres({}) }],
  };
}
const AILLEURS: Scene = { ...testScene(), id: 'ailleurs', entities: testScene().entities.filter((e) => e.kind === 'heroStart'), encounters: [] };

const LOCS: HitLocation[] = ['brasG', 'brasD', 'jambeG', 'jambeD'];

/** Le soldat, porteur de quatre Blessures Critiques (déchirures mineures). */
function blesse(): Combatant {
  const [hero] = groupeDeScenario(idsDeTest, 'soldat');
  hero.traumas = avecSequelles([], LOCS.map((loc) => traumaById(dechirureFractureFicheId('dechirure', 'mineur', loc), { be: 25 }, loc)!));
  hero.criticalWounds = LOCS.length;
  return hero;
}

/** Le groupe du soldat blessé entre dans la scène de la sœur, sans MJ. */
function monte(): void {
  banc.setState({ party: [blesse()], battle: null, pendingCast: null, pendingCascade: null, journal: [], net: { ...initialNet() } });
  s().lancerLaScene(sceneDeLaSoeur());
}

const soeur = (): Combatant => ficheDuPnjDeScene(s(), 'soeur')!;
const prier = (): void => { applyEffects(banc.getState, banc.setState, [{ type: 'castSpell', casterId: 'soeur', sort: { id: 'larmes-de-shallya' }, targetId: s().party[0].id }]); };
const journal = (): string => s().journal.map((l) => l.texte).join('\n');
const etats = (c: Combatant): string[] => c.conditions.map((x) => x.id);

describe('la prière de la sœur se garde sur sa fiche', () => {
  it('deux Prières sur la même cible : +1 Péché, lu par la troisième ; la scène quittée remet la répétition (LDB 41 l.17 ; LDB 40 l.36 ; #5056)', () => {
    monte();
    imposerLesD100(44);
    prier();
    expect(soeur().sinPoints ?? 0).toBe(0);
    imposerLesD100(44);
    prier();
    expect(soeur().sinPoints).toBe(1);
    // Le dé des unités (1) ne dépasse pas le Péché (1) : la Colère des dieux.
    imposerLesD100(41, 99, 99, 99);
    prier();
    expect(journal()).toMatch(/Colère des dieux/);
    s().entrerDansLaScene(AILLEURS);
    s().entrerDansLaScene(sceneDeLaSoeur());
    expect(soeur().prieresDeRencontre).toEqual({});
    imposerLesD100(44);
    prier();
    expect(soeur().sinPoints, 'une Prière sur une cible neuve de la scène ne pèche pas').toBe(1);
  });

  it('la Colère qui la laisse Sonnée : Exténuée à la lecture suivante, et le repos du jour l’en libère (LDB 40 l.46 ; LDB 16 l.92)', () => {
    monte();
    imposerLesD100(99, 3, 99);
    prier();
    expect(etats(soeur())).toEqual(['extenue']);
    expect(enTeteDuPorteur(s(), 'soeur')?.etats.map((e) => e.id)).toEqual(['extenue']);
    s().avancerLeTemps(MINUTES_PER_DAY);
    expect(etats(soeur())).toEqual([]);
  });

  it('un déplacement de l’entité déplace sa fiche gardée', () => {
    monte();
    imposerLesD100(44);
    prier();
    applyEffects(banc.getState, banc.setState, [{ type: 'moveEntity', id: 'soeur', to: { x: 5, y: 5 } } as never]);
    expect(soeur().pos).toEqual({ x: 5, y: 5 });
    expect(s().fichesDesPnj.map((g) => g.fiche.id)).toEqual(['soeur']);
  });
});

describe('la prêtresse que sa Colère met hors d’action', () => {
  it('« Purifier la chair » à 1 PB : Inconsciente, elle quitte la scène et le registre comme un tombé de combat (LDB 40 l.75)', () => {
    monte();
    const f = soeur();
    applyOps(f, [{ op: 'wounds', amount: f.wounds.max - 1, ignoreTB: true, ignoreAP: true }], { idNeuf: s().forgerUnId, rng: battleRng() });
    garderLesFichesDesPnj(banc.getState, banc.setState, [f]);
    expect(soeur().wounds.current).toBe(1);
    const heberge: { fin?: Combatant } = {};
    banc.subscribe((e) => { if (e.pnjHeberge) heberge.fin = structuredClone(e.pnjHeberge.combattant); });
    imposerLesD100(99, 84, ...Array<number>(30).fill(99));
    prier();
    expect(journal()).toMatch(/Purifier la chair/);
    expect(heberge.fin?.wounds.current).toBe(0);
    expect(etats(heberge.fin!)).toContain('inconscient');
    expect(s().scene!.entities.map((e) => e.id)).toEqual(['start', 'brute']);
    expect(s().fichesDesPnj).toEqual([]);
  });
});

describe('le PNJ qui sort d’un combat garde sa fiche', () => {
  function combat(id: string): void {
    seedBattleRng(777);
    s().lancerLeCombat(id, undefined, { noSurprise: true });
    banc.abandonner();
  }
  const cbt = (id: string): Combatant => inBattleId(s().battle, id)!;
  const frapper = (id: string, ops: Parameters<typeof applyOps>[1]): void => {
    applyOps(cbt(id), ops, { idNeuf: s().forgerUnId, rng: battleRng() });
    banc.setState(touchActors(s()));
  };
  const fin = (): void => finalizeBattle(banc.getState, banc.setState);

  it('blessée au combat, elle garde ses Blessures à la fiche affichée et au combat suivant', () => {
    monte();
    combat('enc-adverse');
    const max = cbt('soeur').wounds.max;
    frapper('soeur', [{ op: 'wounds', amount: 4, ignoreTB: true, ignoreAP: true }]);
    fin();
    expect(soeur().wounds.current).toBe(max - 4);
    expect(enTeteDuPorteur(s(), 'soeur')?.blessures).toEqual([max - 4, max]);
    combat('enc-adverse');
    expect(cbt('soeur').wounds.current).toBe(max - 4);
  });

  it('tombée, elle quitte la scène et le registre', () => {
    monte();
    combat('enc-adverse');
    frapper('soeur', [{ op: 'wounds', amount: 4, ignoreTB: true, ignoreAP: true }]);
    fin();
    combat('enc-adverse');
    frapper('soeur', [{ op: 'condition', id: { id: 'inconscient' }, value: 1 }]);
    fin();
    expect(s().scene!.entities.map((e) => e.id)).toEqual(['start', 'brute']);
    expect(s().fichesDesPnj.map((g) => g.fiche.id), 'la brute, debout, garde la sienne').toEqual(['brute']);
  });

  it('alliée à la première rencontre, adverse à la seconde : son camp suit la déclaration du membre', () => {
    monte();
    combat('enc-allie');
    expect(cbt('soeur').kind).toBe('heros');
    frapper('soeur', [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }]);
    fin();
    combat('enc-adverse');
    expect(cbt('soeur').kind).toBe('ennemi');
  });
});

describe('l’adversaire de taverne garde sa fiche', () => {
  beforeEach(() => { setRule('jeux-de-taverne', true); });
  afterEach(() => { resetRule('jeux-de-taverne'); });

  /** Pose le DR de chaque rangée de la manche ouverte, puis la clôt. */
  function poseManche(sl: number): void {
    const pc = s().pendingCascade!;
    const band = pc.participants[0];
    const rows = band.participants!.map((r) => ({ ...r, result: { roll: sl >= 0 ? 11 : 99, target: r.target!, sl, success: sl >= 0 } }));
    banc.setState({ pendingCascade: { ...pc, participants: [{ ...band, participants: rows }] } });
    s().jetValider('cascade');
  }

  it('Bras de fer : l’Exténué de l’attrition touche la sœur et lui reste (NADJ 16 l.34)', () => {
    const [a] = tousLesHerosDeScenario(idsDeTest) as Combatant[];
    banc.setState({ party: [a], battle: null, pendingCascade: null, journal: [] });
    s().lancerLaScene(sceneDeLaSoeur());
    s().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { kind: 'pnj', id: 'soeur' } });
    const be = bonus(soeur().characteristics.endurance);
    // Aucun camp n'approche des 10 DR : chaque manche passe sans vainqueur.
    for (let manche = 1; manche <= be; manche++) poseManche(-6);
    expect(hasCondition(soeur(), COND.extenue)).toBe(true);
  });

  it('Cerevis : la sœur qui rate son Test de Résistance à l’alcool reste ivre hors de la partie (NADJ 16 l.90 ; LDB 09 l.485)', () => {
    const [a] = tousLesHerosDeScenario(idsDeTest) as Combatant[];
    banc.setState({ party: [a], battle: null, pendingCascade: null, journal: [] });
    s().lancerLaScene(sceneDeLaSoeur());
    imposerLesD100(...Array<number>(40).fill(99));
    s().jouerALaTaverne(a.id, { gameId: 'cerevis', opponent: { kind: 'pnj', id: 'soeur' } });
    const seq = s().sequence!;
    const combined = { echecs: { joueur: 0, adversaire: 2 }, effacements: { joueur: 0, adversaire: 0 }, tour: 1 };
    banc.setState({ sequence: { ...seq, chargeUtile: { ...(seq.chargeUtile as object), combined } } as typeof seq });
    s().jetLancer('cascadeEnBande', a.id);
    s().jetValider('cascade');
    expect(alcoholFailures(soeur())).toBe(1);
  });
});

describe('le registre et le temps', () => {
  it('un État daté expire à l’avance de l’horloge ; la guérison du jour agit sur la fiche gardée (LDB 72 l.18 ; LDB 18 l.296)', () => {
    monte();
    const fiche = soeur();
    applyOps(fiche, [{ op: 'condition', id: { id: 'a-terre' }, value: 1, durationHours: 1 }, { op: 'wounds', amount: 4, ignoreTB: true, ignoreAP: true }], { idNeuf: s().forgerUnId, rng: battleRng(), now: s().gameTime } as never);
    garderLesFichesDesPnj(banc.getState, banc.setState, [fiche]);
    expect(etats(soeur())).toContain('a-terre');
    s().avancerLHorloge(120);
    expect(etats(soeur())).not.toContain('a-terre');
    const avant = soeur().wounds.current;
    s().avancerLeTemps(MINUTES_PER_DAY);
    expect(soeur().wounds.current).toBeGreaterThan(avant);
  });

  it('save puis chargement : le registre revient, élagué de ce que le registre courant ne connaît plus', () => {
    monte();
    imposerLesD100(99, 3, 99);
    prier();
    const save = JSON.parse(exporterLaSauvegarde(snapshotSave(s(), 'x')));
    save.data.fichesDesPnj[0].fiche.conditions.push({ id: 'etat-hors-registre', value: 1 });
    const lue = lireSave(JSON.stringify(save));
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const { etat, retraits } = chargerLaSave(lue);
    expect(etat.fichesDesPnj.map((g) => [g.sceneId, g.fiche.id, etats(g.fiche)])).toEqual([['chez-la-soeur', 'soeur', ['extenue']]]);
    expect(retraits?.etats).toEqual(['etat-hors-registre']);
  });

  it('un héros soigné hors combat se soigne de nouveau une fois la scène quittée (LDB 09 l.260)', () => {
    monte();
    const hero = structuredClone(s().party[0]);
    applyOps(hero, [{ op: 'wounds', amount: 6, ignoreTB: true, ignoreAP: true }], { idNeuf: s().forgerUnId, rng: battleRng() });
    resolveWoundsHeal(hero, 3, 1, true, battleRng(), { test: { skill: { id: 'guerison' } }, bandages: false } as never);
    banc.setState({ party: [hero] });
    expect(raisonDeModeDeSoin(s().party[0], 'blessures')).not.toBeNull();
    s().entrerDansLaScene(AILLEURS);
    expect(raisonDeModeDeSoin(s().party[0], 'blessures')).toBeNull();
  });
});
