/**
 * TOUT TEST REÇOIT UNE FOIS LES DR DE SON PORTEUR (#6808), par quelque voie que son dé naisse et quel que soit son
 * porteur : la part de toute issue (LDB 85 l.154 ; MDG 41 l.85 ; MDG 82 l.17) et celle d'une réussite (LDB 10 l.19 ;
 * MDG 41 l.81). Chaque cas compare le porteur à son jumeau sans DR, au même dé.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { applyEffects } from './effets/effets';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { spyApplier, draineCascade } from './cascade.testkit';
import { rollBatchParticipant } from './jetDeLEtape';
import { startCascade } from './cascade';
import { bandRowOfStep } from './bandes';
import { monoStep } from './rollSeam';
import { tablesDuJeu } from './tablesDuJeu';
import { jetsEnVue } from './jetsEnVue';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { jeterLAttaque } from '../engine/combat';
import { resolveMelee } from '../engine/toucheResolue';
import { deFixe, desEnSuite, desDe } from '../engine/dice.testkit';
import { setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { resolveCasting } from '../engine/testDeMagie';
import {
  drDuCritiqueDeNavire,
  propulsionAvarieeDuNavire,
} from '../engine/shipCritical';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { cibleDuTest, type CadreDuTest } from '../engine/tests';
import { JET_DE_TEST, jete } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import type { CascadeRoll } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import { d100 } from '../engine/dice';
import { manoeuvreEnCours, jeterLeRole, rangeeDe, rangeeDuRole, forcerLeRole } from './equipageEnCombat.testkit';
import { emptyScene } from './monde/sceneNeuve';

const KIND = cleDeFixture('dr-du-porteur-a-la-porte');
let banc: Banc;
const g = () => banc.getState();
afterEach(() => { vi.restoreAllMocks(); setDesFixes(false); });

/** Un porteur à −1 DR sur tout Test de `skill`, et +2 sur ceux qu'il réussit ; `nu`, son jumeau sans DR. */
const porteur = (skill: string, over: Partial<Combatant> = {}, nu = false): Combatant => combattantDeTest({
  id: 'P', label: 'P', camp: 'groupe', fortune: 1, resilience: 1, fate: 1, characteristics: { endurance: 43, 'capacite-de-combat': 50, agilite: 50 }, ...over,
  activeEffects: [...(over.activeEffects ?? []), ...(nu ? [] : [{ label: 'Porte', bonus: 0, duration: { scale: 'adventure' }, drBonus: [{ skill: { id: skill }, bonus: -1 }, { skill: { id: skill }, bonus: 2, surReussite: true }] }])] as never,
});

describe('chaque voie du dé d’une étape', () => {
  interface Etape { meta?: CascadeStepMeta; cadreDuTest?: CadreDuTest; domaine?: string; over?: Partial<Combatant> }
  interface Voie extends Etape { jouer: () => void }
  const resultat = () => g().pendingCascade!.participants[0].result as CascadeRoll;
  const relu = (r: CascadeRoll): [number, boolean] => [r.sl, r.success];
  const VOIES: Record<string, Voie & { reussi: boolean; seul4e?: true }> = {
    'naturel réussi': { reussi: true, jouer: () => { imposerLesD100(23); g().jetLancer('cascade', 'mono'); } },
    'naturel raté': { reussi: false, jouer: () => { imposerLesD100(78); g().jetLancer('cascade', 'mono'); } },
    'relancé (Chance)': { reussi: true, jouer: () => { imposerLesD100(78, 23); g().jetLancer('cascade', 'mono'); g().jetRelancer('cascade', 'mono'); } },
    'fixé réussi': { reussi: true, jouer: () => { setDesFixes(true); imposerLesD100(78); g().jetLancer('cascade', 'mono'); g().jetImposerLeResultat('cascade', 23, 'mono'); } },
    'fixé raté': { reussi: false, jouer: () => { setDesFixes(true); imposerLesD100(23); g().jetLancer('cascade', 'mono'); g().jetImposerLeResultat('cascade', 78, 'mono'); } },
    'inversé (jeton)': {
      reussi: true, seul4e: true, over: { activeEffects: [{ label: 'Pratiquer', bonus: 0, duration: { scale: 'adventure' }, reverseToken: {} }] as never },
      jouer: () => { imposerLesD100(82); g().jetLancer('cascade', 'mono'); g().jetInverser('cascade', 'mono'); },
    },
    'forcé (Résilience)': { reussi: true, jouer: () => { g().jetForcerLaReussite('cascade', 'mono'); } },
    'forcé, dé choisi': { reussi: true, jouer: () => { g().jetForcerLaReussite('cascade', 'mono'); g().jetImposerLeResultat('cascade', 23, 'mono'); } },
    'Résistance (Menace)': { reussi: true, seul4e: true, over: { talents: [{ id: 'resistance', spec: 'maladie', times: 1 }] }, jouer: () => { g().jetDeciderLIssue('cascade', 'reussite', 'mono'); } },
    'Résistance sur un jet réussi': { reussi: true, seul4e: true, over: { talents: [{ id: 'resistance', spec: 'maladie', times: 1 }] }, jouer: () => { imposerLesD100(23); g().jetLancer('cascade', 'mono'); g().jetDeciderLIssue('cascade', 'reussite', 'mono'); } },
  };
  const ouvrir = ({ over, meta, cadreDuTest, domaine }: Etape, nu: boolean): void => {
    setDesFixes(false);
    const h = porteur('calme', over, nu);
    banc.setState({ battle: null, party: [h], pendingCascade: null });
    const st = monoStep({ id: 'mono', kind: KIND, actor: h, label: fixtureText('Mono'), difficulty: 'intermediaire', stake: combatStakeRef('combat-fatigue', undefined, catalogueDuProcessus()), ligne: { valeur: 50, valeurEtrangere: true }, teste: { skill: { id: 'calme' } }, menace: 'maladie', ...(cadreDuTest ? { cadreDuTest } : {}), ...(domaine ? { domaine } : {}) }, g().catalogue)!;
    startCascade(g, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [meta ? { ...st, meta: { ...st.meta, ...meta } } : st] });
  };
  const issue = ({ jouer, ...etape }: Voie, nu: boolean): [number, boolean] => {
    ouvrir(etape, nu);
    jouer();
    return relu(resultat());
  };
  for (const coeur of ['4e', '5e'] as const) {
    it.each(Object.keys(VOIES).filter((v) => coeur === '4e' || !VOIES[v].seul4e))(`${coeur}, %s`, (voie) => {
      const { reussi } = VOIES[voie];
      banc = ouvrirLeBanc(coeur === '5e' ? { catalogue: catalogueDuJeu5e() } : {});
      avecLesTables({ appliers: { ...tablesDuJeu().appliers, [KIND]: spyApplier([], () => null) } });
      const [nu, verdictNu] = issue(VOIES[voie], true);
      const [avec, verdict] = issue(VOIES[voie], false);
      expect([verdictNu, verdict], 'prémisse : l’issue de la voie').toEqual([reussi, reussi]);
      // CRB 024 l.61-63 ; LDB 10 l.19
      expect(avec - nu).toBe(reussi || coeur === '5e' ? 1 : -1);
    });
  }

  it.each([23, 78])('le DR d’une Caractéristique compte à toute issue, au dé %i (LDB 85 l.154)', (de) => {
    banc = ouvrirLeBanc();
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, [KIND]: spyApplier([], () => null) } });
    const dr = (over: Partial<Combatant>) => issue({ over, jouer: () => { imposerLesD100(de); g().jetLancer('cascade', 'mono'); } }, true)[0];
    expect(dr({ activeEffects: [{ label: 'Sang-froid', bonus: 0, duration: { scale: 'adventure' }, drBonus: [{ characteristic: 'force-mentale', bonus: 1 }] }] as never }) - dr({})).toBe(1);
  });

  it('au 5e, l’écran nomme avant le dé le DR que le cadre du Test ouvre : le Domaine (CRB 046 l.17)', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, [KIND]: spyApplier([], () => null) } });
    const drs = (domaine: string) => {
      ouvrir({ domaine, over: { activeEffects: [{ label: 'Azyr', bonus: 0, duration: { scale: 'adventure' }, drBonus: [{ skill: { id: 'calme' }, domaine: 'cieux', bonus: 1 }] }] as never } }, true);
      return jetsEnVue(g()).flatMap((j) => j.lignes).flatMap((l) => ('modsDR' in l ? l.modsDR : undefined) ?? []).map((l) => l.dr);
    };
    expect([drs('cieux'), drs('feu')]).toEqual([[1], []]);
  });

  it('une étape passée en rangée de bande garde le cadre qui ouvre un DR : le Domaine (CRB 046 l.17)', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, [KIND]: spyApplier([], () => null) } });
    const dr = (domaine: string) => {
      ouvrir({ domaine, over: { activeEffects: [{ label: 'Azyr', bonus: 0, duration: { scale: 'adventure' }, drBonus: [{ skill: { id: 'calme' }, domaine: 'cieux', bonus: 1 }] }] as never } }, true);
      return rollBatchParticipant(bandRowOfStep(g().pendingCascade!.participants[0]), deFixe(23)).sl;
    };
    expect(dr('cieux') - dr('feu')).toBe(1);
  });

  it('réussite forcée au dé 48 sous −3 DR d’étape : le plancher se vérifie après eux, DR 0 (LDB 17 l.68)', () => {
    banc = ouvrirLeBanc();
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, [KIND]: spyApplier([], () => null) } });
    expect(issue({ meta: { modificateurDR: -3 }, jouer: () => { g().jetForcerLaReussite('cascade', 'mono'); g().jetImposerLeResultat('cascade', 48, 'mono'); } }, true)).toEqual([0, true]);
  });

  it.each([[23, 1], [78, -1]])('ennemi sans fenêtre, dé %i', (de, attendu) => {
    banc = ouvrirLeBanc();
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, [KIND]: spyApplier([], () => null) } });
    const dr = (nu: boolean) => {
      const e = porteur('calme', { camp: 'ennemis' }, nu);
      banc.setState({ battle: { combatants: [e], order: ['P'], turn: 0, round: 1, log: [] } as never, party: [], pendingCascade: null });
      imposerLesD100(de);
      startCascade(g, banc.setState, { title: fixtureText('T'), purpose: 'combat', steps: [monoStep({ id: 'mono', kind: KIND, actor: e, label: fixtureText('Mono'), difficulty: 'intermediaire', stake: combatStakeRef('combat-fatigue', undefined, catalogueDuProcessus()), ligne: { valeur: 50, valeurEtrangere: true }, teste: { skill: { id: 'calme' } } })!] });
      return resultat().sl;
    };
    expect(dr(false) - dr(true)).toBe(attendu);
  });
});

describe('chaque jet d’un coup, au 4e', () => {
  beforeEach(() => { banc = ouvrirLeBanc(); });
  const engager = (a: Combatant, d: Combatant) => {
    banc.setState({ battle: { combatants: [a, d], order: [a.id, d.id], turn: 0, round: 1, log: [] } as never, party: [a] });
  };
  const adversaire = (over: Partial<Combatant> = {}) => combattantDeTest({ id: 'E', label: 'E', camp: 'ennemis', ...over });

  it.each([[23, 1], [78, -1]])('attaque au dé %i', (de, attendu) => {
    const dr = (nu: boolean) => { const a = porteur('corps-a-corps', {}, nu); const d = adversaire(); engager(a, d); return resolveMelee(a, d, unarmedWeapon(), desDe(deFixe(de)), { defense: 'aucune' }).attackerDetail!.sl; };
    expect(dr(false) - dr(true)).toBe(attendu);
  });

  it.each([['parade', 'corps-a-corps', 23, 1], ['parade', 'corps-a-corps', 78, -1], ['esquive', 'esquive', 23, 1], ['esquive', 'esquive', 78, -1]] as const)('%s (%s) au dé %i', (defense, skill, de, attendu) => {
    const dr = (nu: boolean) => { const d = porteur(skill, {}, nu); const a = adversaire(); engager(a, d); return resolveMelee(a, d, unarmedWeapon(), desDe(deFixe(de)), { defense }).defenderDetail!.sl; };
    expect(dr(false) - dr(true)).toBe(attendu);
  });

  it.each([['melee', 23, 3], ['distance', 23, 3], ['melee', 78, 0], ['distance', 78, 0]] as const)('cible sans défense, %s au dé %i : DR %i (LDB 16 l.113)', (portee, de, dr) => {
    const d = adversaire({ conditions: [{ id: 'inconscient', value: 1 }] });
    const t = jeterLAttaque(JET_DE_TEST, de, cibleDuTest(50), 50, d, portee, []);
    expect([t.success, t.sl, t.isDouble]).toEqual([true, dr, true]);
  });

  it('la chanson qui veut un Corps à corps réussi n’ajoute rien au raté (MDG 41 l.81)', () => {
    const chanson = (nu: boolean, de: number) => {
      const a = porteur('corps-a-corps', {}, true); const d = adversaire();
      engager(a, d);
      const acteur = g().battle!.combatants[0];
      const ops = g().catalogue['sea-shanties.json'].find((s: { id: string }) => s.id === 'jacques-bret-a-rencontre-notre-acier')!.crewOps as GameOp[];
      if (!nu) applyOps(acteur, ops, { idNeuf: idsDeTest, auteurId: null });
      return resolveMelee(acteur, d, unarmedWeapon(), desDe(deFixe(de)), { defense: 'aucune' }).attackerDetail!.sl;
    };
    expect([23, 78].map((de) => chanson(false, de) - chanson(true, de))).toEqual([1, 0]);
  });
});

it('au 5e, un DR nommé de l’attaque, à terre, compte à l’opposition comme à la ligne (CRB 024 l.58-63)', () => {
  banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
  const cat = g().catalogue;
  const coup = (conditions: Combatant['conditions']) => {
    const a = combattantDeTest({ id: 'A', label: 'A', camp: 'groupe', characteristics: { 'capacite-de-combat': 60 }, conditions });
    const d = combattantDeTest({ id: 'E', label: 'E', camp: 'ennemis' });
    const { netSL, attackerDetail } = resolveMelee(a, d, unarmedWeapon(undefined, cat), desDe(desEnSuite([12, 78], { boucle: true })), { defense: 'parade' }, cat);
    return { netSL, sl: attackerDetail!.sl, nomme: (attackerDetail!.modsDR ?? []).reduce((n, l) => n + l.dr, 0) };
  };
  const [nu, aTerre] = [coup([]), coup([{ id: 'a-terre', value: 1 }])];
  expect(aTerre.nomme, 'prémisse : un DR nommé').toBeLessThan(nu.nomme);
  expect([aTerre.sl - nu.sl, aTerre.netSL - nu.netSL]).toEqual([aTerre.nomme - nu.nomme, aTerre.nomme - nu.nomme]);
});

it.each([23, 78])('le Tonifiant de lucidité, une heure bu (VDM 75 l.505), compte à l’Incantation, Intelligence ou Force Mentale, au dé %i', (de) => {
  banc = ouvrirLeBanc();
  const cat = g().catalogue;
  const { consumable } = entreeDe('trappings', 'tonifiant-de-lucidite', cat)!;
  const ops = (consumable as { effet: { ops: GameOp[] } }).effet.ops;
  const dr = (bu: boolean) => {
    const mage = combattantDeTest({ id: 'M', label: 'M', camp: 'groupe', characteristics: { intelligence: 40 }, skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }] });
    banc.setState({ party: [mage] });
    if (bu) applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: 'M', ops }], undefined, undefined, { heroId: 'M' });
    draineCascade(g);
    g().avancerLeTemps(60);
    draineCascade(g);
    return resolveCasting(g().party[0], entreeDe('spells', 'flechette', cat)!, d100(deFixe(de)), 'intermediaire', 0, {}, undefined, {}, undefined, cat).sl;
  };
  expect(dr(true) - dr(false)).toBe(1);
});

describe('le marin d’un Test d’équipage (MDG 39 l.54)', () => {
  beforeEach(() => { banc = ouvrirLeBanc(); });
  const NAVIGATION = propulsionAvarieeDuNavire('cogue', undefined, 'maritime', undefined)!.competence;
  const capitaine = (times: number) => combattantDeTest({
    id: 'cap', label: 'Cap', camp: 'groupe', resilience: 1, characteristics: { sociabilite: 60 }, skills: [{ id: 'commandement', characteristic: 'sociabilite', advances: 5 }],
    ...(times ? { talents: [{ id: 'commandant-emerite', times }] } : {}),
  });
  /** Le DR du capitaine à la manœuvre que la partie ouvre, son dé posé par `jouer`. */
  const aLaManoeuvre = (times: number, jouer: () => void): number => {
    setDesFixes(false);
    const coque = combattantDeTest({ id: 'ship', label: 'Coque', camp: 'neutre', bodyShape: 'vehicule', creatureId: 'coracle', crewIds: ['cap', 'tim'], pos: { x: 5, y: 5 } });
    const cap = { ...capitaine(times), shipRole: 'capitaine', pos: { x: 5, y: 5 } } as Combatant;
    const tim = combattantDeTest({ id: 'tim', label: 'Tim', camp: 'groupe', skills: [{ ...NAVIGATION, characteristic: 'agilite', advances: 20 }], shipRole: 'timonier', pos: { x: 5, y: 5 } });
    banc.setState({ battle: { combatants: [coque, cap, tim], order: ['tim'], turn: 0, round: 1, acted: false, log: [], over: null, reachable: new Map(), movementUsed: 0 } as never, party: [cap, tim], facing: { ship: 'N' }, scene: emptyScene('scene-test', 12, 12), pendingCascade: null });
    banc.getState().manoeuvrerLeNavire('tim');
    jouer();
    return jete(rangeeDe(manoeuvreEnCours(g()), 'cap').result).sl;
  };

  it.each<[string, () => void]>([
    ['tiré', () => { imposerLesD100(23); g().jetLancer('cascadeEnBande', 'cap'); }],
    ['fixé', () => { setDesFixes(true); imposerLesD100(88); g().jetLancer('cascadeEnBande', 'cap'); g().jetImposerLeResultat('cascadeEnBande', 23, 'cap'); }],
    ['forcé', () => { imposerLesD100(88); g().jetLancer('cascadeEnBande', 'cap'); g().jetForcerLaReussite('cascadeEnBande', 'cap'); }],
  ])('dé %s : Commandant émérite compte', (_voie, jouer) => {
    expect(aLaManoeuvre(2, jouer) - aLaManoeuvre(0, jouer)).toBe(2);
  });

  it('forcé sous une avarie de −9 DR, il garde un DR d’au moins 0 (LDB 17 l.68)', () => {
    const cle = 'voiles-trouees'; // MDG 70 l.58-62
    const barreur = combattantDeTest({ id: 'T', label: 'T', camp: 'groupe', resilience: 1, characteristics: { agilite: 30 }, skills: [{ ...NAVIGATION, characteristic: 'agilite', advances: 5 }] });
    const force = (n: number) => {
      banc.setState({ party: [{ ...barreur }] });
      return forcerLeRole(banc, rangeeDuRole(g, barreur, 'timonier', { coque: combattantDeTest({ id: 'cogue', label: 'Cogue', camp: 'neutre', bodyShape: 'vehicule', creatureId: 'cogue', critEntriesSuffered: Array.from({ length: n }, () => cle) }) })).result!;
    };
    const parAvarie = drDuCritiqueDeNavire({ critEntriesSuffered: [cle], conditions: [] }, { id: 'voile' });
    expect([force(0).sl, force(9).sl], `${parAvarie} DR par avarie`).toEqual([3, 0]);
  });

  it('hors de la fenêtre, le même jet le compte', () => {
    const dr = (times: number) => { const c = capitaine(times); banc.setState({ party: [c] }); return jeterLeRole(g, c, 'capitaine', deFixe(23)).sl; };
    expect(dr(2) - dr(0)).toBe(2);
  });
});
