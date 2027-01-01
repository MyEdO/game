/**
 * LE DOMAINE DE SLAANESH, LES MIRACLES D’ULRIC, LES SORTS D’IMPERIUM ET LA MAGIE DE VILLAGE, joués par la porte du jeu : chacun fait ce que son livre annonce.
 * PDTC 27 ; PDTC 35
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JEU_DE_TEST_5E, SANS_DEROUTE, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { runFlow } from './effets/effets';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { castTargetBlock, refusDIncanter } from './combat/incantation';
import { surprendreParLInvisible } from './combat/arme';
import { effectiveSpellOf } from './combat/surincantation';
import { ouvrirLesReperages } from './combat/turnHooks';
import { etatDeTourNeuf } from './combat/tour';
import { finalizeBattle } from './combat/victoire';
import { bulkCarriers } from './carriers';
import { transmettreLObjet } from './progressionDuHeros';
import { avecLaPosition } from './compagnies';
import { leFeuBrule, type Scene } from './monde/scene';
import { testFlow } from './monde/flow';
import { discTiles } from './monde/zones';
import { franchirLesAuras } from './combat/entreeDansLAura';
import { fireTriggers } from './declenchement';
import { type TriggerCtx } from './triggeredEffects';
import { carteEcrite } from './worldMap';
import { effectiveChar } from '../engine/characteristics';
import { bourseBrass } from '../engine/bourse';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { conditionGating } from '../engine/porteeDUnTest';
import { hasCondition } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { detourneDe, markAttacked } from '../engine/engagement';
import { EMPTY_FLOW, type Flow } from '../engine/flowCore';
import { evalCondition } from '../engine/conditionsDuFlux';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { armeDeTest } from '../engine/objetsDeTest.testkit';
import { apercoit } from '../engine/perception';
import { castBlockedBy } from '../engine/canauxDeMagie';
import { type CastResult } from '../engine/magic';
import { testValue } from '../engine/skills';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { skillDRBonusLines } from '../engine/ops/passifs';
import { applyOps } from '../engine/ops';
import { campOf } from '../engine/relations';
import { objetsDuSort } from '../engine/objetsDuSort';
import { sansVoix } from '../engine/voix';
import { texteAuJournal } from '../hote/journal';
import { t } from '../i18n';
import { fermeturesDuFlux } from './verbesOuverts';
import { PASSE } from './laissezPasser.testkit';
import { personnesHorsJeu } from './revelation';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { attaquePosee, idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { etapeEnAttente } from './sequenceOuverte';
import { garanti } from '../lib/garanti';
import { emptyScene } from './monde/sceneNeuve';

type Coeur = '4e' | '5e';
const FM = 40;
const jet = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });
const pion = (id: string, camp: Combatant['camp'], x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), ...plus, characteristics: { 'force-mentale': FM, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 40, ...plus.characteristics },
} as Partial<Combatant>);
const INVOCATION = [{ talentId: 'invocation', times: 1 }] as never;
/** Un adversaire hors de cause : le combat ne finit pas sans lui. */
const loin = () => pion('loin', 'ennemis', 29);
const mage = (plus: Partial<Combatant> = {}) => pion('mage', 'groupe', 5, { talents: INVOCATION, ...plus });
const objet = (id: string): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id });

function ouvrir(coeur: Coeur, tous: Combatant[], scene: Partial<Scene> = {}, enCombat = true): Banc {
  const catalogue = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(SANS_DEROUTE);
  const banc = ouvrirLeBanc({ catalogue, ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  for (const c of tous) if (c.items?.length) recomputeLoadout(c, catalogue);
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 30, 11), metresPerTile: 1, ...scene }, gameTime: 720, journal: [], partyPos: { x: 5, y: 5 },
    party: tous.filter((c) => c.camp === 'groupe'),
    battle: enCombat ? { ...etatDeTourNeuf(), combatants: tous, order, baseOrder: order, turn: 0, round: 1, log: [], over: null } : null,
  });
  return banc;
}
const lu = (b: Banc, id: string): Combatant => (b.getState().battle?.combatants ?? b.getState().party).find((c) => c.id === id)!;
const cat = (b: Banc) => b.getState().catalogue;
interface Lancer { sur?: string[]; choix?: string; centre?: { x: number; y: number }; rayon?: number; dr?: number; objet?: string; de?: number; test?: number }
/** `mage` lance `id`, réussi à `dr` DR, et joue ses étapes, les dés de Test à `test`, les autres à `de`. */
function lancer(b: Banc, id: string, { sur = ['mage'], choix, centre, rayon = 2, dr = 0, objet: uid, de, test }: Lancer = {}): void {
  const auteur = lu(b, 'mage');
  const spell = effectiveSpellOf({ spellId: id, effetAuChoix: choix } as Parameters<typeof effectiveSpellOf>[0], auteur, cat(b))!;
  const cibles = sur.map((x) => lu(b, x));
  const jouer = () => applyCast(b.getState, b.setState, PASSE, auteur, cibles, spell, jet(dr), false, undefined, {
    ...(uid ? { objetsVises: { [cibles[0].id]: uid } } : {}),
    ...(centre ? { pose: { centre, cases: discTiles(centre, rayon), forme: { kind: 'disque', rayon } } } : {}),
  });
  lesDesA(de ?? 5, test ?? 50, jouer);
  draineCascade(b.getState, 200, (e) => (e.target != null ? test : de), (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined));
}
const dites = (b: Banc): string => {
  const s = b.getState();
  return [...s.journal, ...(s.battle?.log ?? []).map((e) => e.entree)].flatMap((e) => texteAuJournal(e, s) ?? []).join('\n');
};
/** Le Round finit et le suivant s'ouvre, les dés de Test posés à `de`. */
const finDuRound = (b: Banc, de?: number): void => {
  b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
  lesDesA(5, de ?? 50, () => {
    advanceTurn(b.getState, b.setState);
    draineCascade(b.getState, 40);
    if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
    draineCascade(b.getState, 40);
  });
};
const sort = (b: Banc, id: string) => effectiveSpellOf({ spellId: id } as never, lu(b, 'mage'), cat(b))!;
const refus = (b: Banc, id: string, sur = 'mage') => (refusDIncanter(b.getState(), lu(b, 'mage'), sort(b, id) as never) ?? castTargetBlock(b.getState, lu(b, 'mage'), sort(b, id) as never, lu(b, sur))?.refus)?.motif;
/** Le groupe se tient en un lieu dont la région est de `milieu`. */
const auSite = (b: Banc, milieu: string): void => {
  const id = 'site', provenanceDesMilieux = { maison: 'fixture' };
  const worldMap = carteEcrite({ id: 'carte', label: 'Carte', regions: [{ id, label: id, milieux: [milieu], provenanceDesMilieux }], places: [{ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, region: { id } }], routes: [] } as never);
  b.setState({ worldMap, ...avecLaPosition(b.getState(), { lieu: lieuDeTest(id) }) });
};
const effetsDe = (c: Combatant, id: string) => (c.activeEffects ?? []).filter((e) => e.sourceSpellId === id);
/** Le Test de `skill` que le mage passe hors combat, dé à `de` ; `auChoix` : il y joue son modificateur. */
function tester(b: Banc, skill: string, de: number, auChoix = false): number {
  runFlow(b.getState, b.setState, testFlow({ skill: { id: skill as never }, difficulty: 'intermediaire', drRequis: 0, noSupport: true }, EMPTY_FLOW, EMPTY_FLOW));
  if (auChoix) b.getState().jetJouerLeModificateur('cascade', idDuTest(b.getState()));
  imposerLesD100(de);
  b.getState().jetLancer('cascade', idDuTest(b.getState()));
  const sl = testOuvert(b.getState())!.sl!;
  b.getState().jetValider('cascade');
  return sl;
}
afterEach(() => { vi.restoreAllMocks(); });

/** Ce que le mage dit savoir faire d'un adversaire par le geste de `id`. */
const geste = (b: Banc, id: string, sur: string, choix?: string, test?: number): void => {
  donnerUnTourNeuf(b, 'mage');
  b.getState().jouerLeGesteOffert('mage', `spells/${id}`, sur);
  draineCascade(b.getState, 40, (e) => (e.target != null ? test : undefined), (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined));
};
const evenement = (b: Banc, id: string, trigger: Parameters<typeof fireTriggers>[2], ctx: Partial<TriggerCtx> = {}, de = 99): void => {
  lesDesA(de, de, () => { fireTriggers(b.getState, lu(b, id), trigger, { set: b.setState, ...ctx }); draineCascade(b.getState, 40); });
};
const inerte = (b: Banc, id: string): [boolean, boolean] => {
  const g = conditionGating(lu(b, id), cat(b));
  return [!!g.noAction, g.cannotDefend === true];
};

describe('Le Domaine de Slaanesh (PDTC 27)', () => {
  const don = (face: number, autres: Combatant[] = [], dr = 0): Banc => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 6, { engagedWith: ['mage'] }), pion('f', 'ennemis', 20), ...autres]);
    lancer(b, 'don-de-slaanesh', { de: face, dr });
    b.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === 'mage' ? { ...c, engagedWith: ['e'], meleeThisRound: ['e'] } : c.id === 'e' ? { ...c, engagedWith: ['mage'] } : c)) } }));
    return b;
  };
  it('Don 3 : la volonté du lanceur domine un ennemi Engagé, pas un autre', () => {
    const b = don(3);
    geste(b, 'don-de-slaanesh', 'f');
    expect(campOf(lu(b, 'f'))).toBe('ennemis');
    geste(b, 'don-de-slaanesh', 'e');
    expect(campOf(lu(b, 'e'))).toBe('groupe');
  });
  it('Don 4 : qui est Engagé passe le Round à contempler, sur un Test de Force Mentale raté, un Round à la fois', () => {
    const b = don(4);
    evenement(b, 'mage', 'onRoundStart');
    expect([inerte(b, 'e'), inerte(b, 'f')]).toEqual([[true, true], [false, false]]);
    finDuRound(b, 1);
    expect(inerte(b, 'e')).toEqual([false, false]);
  });
  it('Don 5 : l’ennemi appelé vient ou subit un État Brisé', () => {
    const b = don(5);
    geste(b, 'don-de-slaanesh', 'f', 'briser');
    geste(b, 'don-de-slaanesh', 'e', 'venir');
    expect([stacks(lu(b, 'f'), 'brise'), effetsDe(lu(b, 'e'), 'don-de-slaanesh').length > 0]).toEqual([1, true]);
  });
  it('Don 7 : +10 par DR en Initiative et en Agilité', () => {
    const b = don(7, [], 3);
    expect([testValue(lu(b, 'mage'), { characteristic: 'initiative' }, undefined, cat(b)), testValue(lu(b, 'mage'), { characteristic: 'agilite' }, undefined, cat(b)) - lu(b, 'mage').characteristics.agilite]).toEqual([70, 30]);
  });
  it.each([[0, 0], [1, 1], [3, 3]])('Engeance du Chaos : à %i DR, %i Corruption', (dr, n) => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 7, { species: 'humains-reiklander' } as never)]);
    lancer(b, 'engeance-du-chaos', { sur: ['e'], dr });
    expect((lu(b, 'e').mutations ?? []).length).toBe(n);
  });
  it('Fléau de la chair : la victime n’agit plus et reste sans défense, et chaque fin de Round lui rend un Test', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 9), loin()]);
    lancer(b, 'fleau-de-la-chair', { sur: ['e'], test: 95 });
    expect(inerte(b, 'e')).toEqual([true, true]);
    finDuRound(b, 95);
    expect(inerte(b, 'e')).toEqual([true, true]);
    finDuRound(b, 1);
    expect(inerte(b, 'e')).toEqual([false, false]);
  });
  it.each([[1, 'empetre'], [5, 'blesse'], [8, 'rien']])('Fléau de la chair, d10 à %i : la créature proche %s', (face, subit) => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 18), pion('v', 'ennemis', 19), loin()]);
    lancer(b, 'fleau-de-la-chair', { sur: ['e'], test: 95 });
    lesDesA(face, 99, () => { fireTriggers(b.getState, lu(b, 'e'), 'onRoundStart', { set: b.setState }); draineCascade(b.getState, 40); });
    lesDesA(1, 99, () => { fireTriggers(b.getState, lu(b, 'e'), 'onTurnStart', { set: b.setState }); draineCascade(b.getState, 40); });
    const v = lu(b, 'v');
    expect(hasCondition(v, 'empetre') ? 'empetre' : v.wounds.current < 60 ? 'blesse' : 'rien').toBe(subit);
  });
  it('Marionnette de chair : gagné, le Test opposé étendu livre la cible, qui n’incante plus ; perdu, il la laisse (PDTC 27 l.303)', () => {
    for (const [fm, camp] of [[90, 'groupe'], [5, 'ennemis']] as const) {
      const b = ouvrir('4e', [mage({ characteristics: { 'force-mentale': fm } as never }), pion('e', 'ennemis', 7), loin()]);
      lancer(b, 'marionnette-de-chair', { sur: ['e'], test: 50 });
      expect(campOf(lu(b, 'e'))).toBe(camp);
      expect(!!castBlockedBy(lu(b, 'e'), 'langue')).toBe(camp === 'groupe');
    }
  });
  it('Pavane de Slaanesh : qui danse n’est Surpris qu’à la première attaque', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 7), loin()]);
    lancer(b, 'pavane-de-slaanesh', { sur: ['e'], test: 95 });
    expect(hasCondition(lu(b, 'e'), 'surpris')).toBe(false);
    evenement(b, 'e', 'onAttacked', { victim: lu(b, 'mage') });
    expect([hasCondition(lu(b, 'e'), 'surpris'), effetsDe(lu(b, 'e'), 'pavane-de-slaanesh').length]).toEqual([true, 0]);
  });
  it('Plaisir dans la douleur : un Critique fait lâcher les armes et laisse sans défense', () => {
    const b = ouvrir('4e', [mage(), pion('a', 'groupe', 6, { items: [objet('dague')] }), loin()]);
    lancer(b, 'plaisir-dans-la-douleur', { sur: ['a'] });
    evenement(b, 'a', 'onCritSubi');
    expect(inerte(b, 'a')).toEqual([true, true]);
  });
  it('Souffle d’inspiration : le bonus se joue sur un Test au choix, une fois', () => {
    const b = ouvrir('4e', [mage({ fortune: 0 })], {}, false); b.setState({ cadence: 'manuel' } as never);
    lancer(b, 'souffle-d-inspiration');
    const ecart = tester(b, 'calme', 45, true) - tester(b, 'calme', 45);
    expect(ecart).toBe(4);
  });
  it('Murmures imprudents : la cible vaincue livre ce qui la pousse, le vainqueur risque la Corruption', () => {
    const b = ouvrir('4e', [mage({ characteristics: { 'force-mentale': 90 } as never }), pion('e', 'ennemis', 7), loin()]);
    lancer(b, 'murmures-imprudents', { sur: ['e'], test: 99 });
    expect([/pousse e /.test(dites(b)), lu(b, 'mage').corruption]).toEqual([true, 1]);
  });
  it('Tourment somptueux : la frénésie frappe amis et ennemis', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 9), loin()]);
    lancer(b, 'tourment-somptueux', { sur: ['e'] });
    expect(JSON.stringify(effetsDe(lu(b, 'e'), 'tourment-somptueux'))).toMatch(/"attaquer".*"tous"|"tous".*"attaquer"/);
  });
  it('Illusion irrésistible : qui l’atteint perd le Round sur un Test de Force Mentale raté', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 12), loin()]);
    lancer(b, 'illusion-irresistible', { sur: [], centre: { x: 12, y: 5 }, rayon: 1 });
    finDuRound(b, 95);
    expect([lu(b, 'e'), lu(b, 'loin')].map((c) => !!c.loseNextAction && !!c.loseNextMovement)).toEqual([true, false]);
  });
});

describe('Les miracles d’Ulric (PDTC 35)', () => {
  it('Anéantissement des faibles : une relance d’attaque manquée, rouverte chaque Round', () => {
    const b = ouvrir('4e', [mage({ fortune: 0, weapons: [armeDeTest('dague')] }), pion('e', 'ennemis', 6, { weapons: [], conditions: [{ id: 'surpris', value: 1 }] } as never), loin()]);
    lancer(b, 'aneantissement-des-faibles');
    /** Le mage attaque au dé `de` ; sa relance offerte, puis ce qu'elle rejoue. */
    const attaquer = (de: number) => {
      donnerUnTourNeuf(b, 'mage');
      b.setState({ ...attaquePosee({ attackerId: 'mage', targetId: 'e', location: null, result: null } as never) });
      lesDesA(de, de, () => lancerLAttaque(b.getState()));
      const jet = idDeLAttaque(b.getState());
      const offerte = fermeturesDuFlux(b.getState(), 'cascade', jet).relancer === null;
      lesDesA(1, 1, () => b.getState().jetRelancer('cascade', jet));
      const relancee = !!garanti(etapeEnAttente(b.getState(), (st) => st.id === jet) ?? undefined, jet, 'étape de l’attaque').rerolled;
      b.getState().jetValider('cascade');
      draineCascade(b.getState, 40);
      return [offerte, relancee];
    };
    expect([attaquer(1), attaquer(99), attaquer(99)]).toEqual([[false, false], [true, true], [false, false]]);
    finDuRound(b);
    expect(attaquer(99)).toEqual([true, true]);
  });
  it('Cœur du loup : les alliés ne craignent plus rien', () => {
    const b = ouvrir('4e', [mage(), pion('a', 'groupe', 6, { conditions: [{ id: 'brise', stacks: 2 }] } as never), loin()]);
    lancer(b, 'courage-du-loup', { sur: ['a'] });
    expect([stacks(lu(b, 'a'), 'brise'), JSON.stringify(effetsDe(lu(b, 'a'), 'courage-du-loup')).includes('"psychTypes":["peur","terreur"]')]).toEqual([0, true]);
  });
});

/** Le mage seul avec `items`, hors combat. */
const seul = (items: string[] = [], plus: Partial<Combatant> = {}): Banc => ouvrir('4e', [mage({ items: items.map(objet), ...plus })], {}, false);
const possede = (b: Banc, id: string): ItemInstance | undefined => lu(b, 'mage').items?.find((i) => i.uid === id);

describe('Les indispensables sorts de Sullasara (ISS)', () => {
  it('Appel sauvage : des loups libres viennent en forêt, rien ne vient en ville', () => {
    for (const [milieu, n] of [['foret', 2], ['ville', 0]] as const) {
      const b = ouvrir('4e', [mage(), loin()]);
      auSite(b, milieu);
      lancer(b, 'appel-sauvage', { choix: 'loup' });
      expect(b.getState().battle!.combatants.filter((c) => c.summon && campOf(c) === 'neutre').length).toBe(n);
    }
  });
  it('Bête en forme soigne la bête, et +20 à l’Emprise sur elle seule', () => {
    const b = ouvrir('4e', [mage(), pion('loup', 'groupe', 6, { traits: [{ id: 'bestial' }], wounds: { ...blessuresDeBase(60), current: 20 } } as never), pion('a', 'groupe', 7, { wounds: { ...blessuresDeBase(60), current: 20 } } as never), loin()]);
    lancer(b, 'bete-en-forme', { sur: ['loup'], dr: 2 });
    expect(lu(b, 'loup').wounds.current).toBe(26);
    lancer(b, 'bete-en-forme', { sur: ['a'], dr: 2 });
    expect([lu(b, 'a').wounds.current, effetsDe(lu(b, 'mage'), 'bete-en-forme').length]).toEqual([20, 1]);
  });
  it('Repousser la cruauté : qui blesse la bête marquée perd 10 en Sociabilité', () => {
    const b = ouvrir('4e', [mage(), pion('loup', 'groupe', 6, { traits: [{ id: 'bestial' }] } as never), pion('e', 'ennemis', 7), loin()]);
    lancer(b, 'repousser-la-cruaute', { sur: ['loup'] });
    evenement(b, 'loup', 'onHitTaken', { victim: lu(b, 'e'), woundsDealt: 0 });
    expect(effectiveChar(lu(b, 'e'), 'sociabilite', cat(b))).toBe(40);
    for (const _coup of [1, 2]) evenement(b, 'loup', 'onHitTaken', { victim: lu(b, 'e'), woundsDealt: 3 });
    expect(effectiveChar(lu(b, 'e'), 'sociabilite', cat(b))).toBe(30);
  });
  it.each([[1, true], [99, false]])('Repousser la cruauté : qui la voit, l’Intuition jetée à %i, s’en détourne : %s ; la bête sans raison, jamais', (de, detourne) => {
    const b = ouvrir('4e', [mage(), pion('loup', 'groupe', 6, { traits: [{ id: 'bestial' }] } as never), pion('e', 'ennemis', 7), pion('ours', 'ennemis', 8, { groups: ['sans-raison'] } as never), loin()]);
    lancer(b, 'repousser-la-cruaute', { sur: ['loup'] });
    evenement(b, 'loup', 'onCombatStart', {}, de);
    expect(['e', 'ours'].map((id) => detourneDe(lu(b, id), lu(b, 'loup'), b.getState().battle!.combatants))).toEqual([detourne, false]);
  });
  it.each([[2, false], [3, true]])('Dégoût : à %i de Corruption, qui rate son Test se trahit : %s', (corruption, trahi) => {
    const b = ouvrir('4e', [mage({ items: [objet('dague')] }), pion('e', 'ennemis', 7, { corruption, characteristics: { 'force-mentale': 5 } as never }), loin()]);
    lancer(b, 'degout', { objet: 'dague' });
    lesDesA(5, 50, () => geste(b, 'degout', 'e', undefined, 50));
    expect(/Points? de Corruption/.test(dites(b))).toBe(trahi);
  });
  it('Illuminer : le soleil de midi porte plus loin que le feu de camp', () => {
    const portee = (choix: string) => { const b = ouvrir('4e', [mage(), loin()]); lancer(b, 'illuminer', { choix }); return effetsDe(lu(b, 'mage'), 'illuminer').map((e) => e.light?.radiusM).filter(Boolean); };
    expect([portee('bougie'), portee('feu')]).toEqual([[20], [40]]);
  });
  it('Illuminer aveugle qui regarde la source dans le noir, sauf un hiérophante, et personne en plein jour', () => {
    const aveugles = (nuit: boolean) => {
      const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 7), pion('h', 'ennemis', 8, { talents: [{ talentId: 'magie-des-arcanes', spec: 'lumiere', times: 1 }] } as never), loin()]);
      if (nuit) b.setState({ gameTime: 0 });
      lancer(b, 'illuminer', { choix: 'bougie' });
      lesDesA(5, 99, () => { evenement(b, 'mage', 'onTurnEnd'); });
      return ['e', 'h'].filter((x) => hasCondition(lu(b, x), 'aveugle'));
    };
    expect([aveugles(true), aveugles(false)]).toEqual([['e'], []]);
  });
  it.each([['petite', 6, true], ['petite', 11, false], ['tresPetite', 6, false]])('Mouchard : une créature de Taille %s à %i m, signalée : %s', (size, x, signalee) => {
    const b = ouvrir('4e', [mage({ items: [objet('dague')] }), pion('e', 'ennemis', 20, { size } as never), loin()]);
    lancer(b, 'mouchard', { choix: 'objet/dague' });
    const chemin = Array.from({ length: 20 - (x + 1) }, (_, i) => ({ x: 19 - i, y: 5 })), avant = dites(b).length;
    franchirLesAuras(b.getState, b.setState, lu(b, 'e'), { x: 20, y: 5 }, chemin);
    expect(/Mouchard/.test(dites(b).slice(avant))).toBe(signalee);
  });
  it('Mouchard : la toile suit l’objet, chez qui le porte comme au sol, et rien n’alerte près du lanceur', () => {
    const b = ouvrir('4e', [mage({ items: [objet('dague')] }), pion('h', 'groupe', 18), pion('e', 'ennemis', 29), loin()]);
    lancer(b, 'mouchard', { choix: 'objet/dague' });
    const signale = (de: number, a: number) => {
      const pas = Math.sign(a - de), chemin = Array.from({ length: Math.abs(a - de) }, (_, i) => ({ x: de + pas * (i + 1), y: 5 })), avant = dites(b).length;
      franchirLesAuras(b.getState, b.setState, lu(b, 'e'), { x: de, y: 5 }, chemin);
      return /Mouchard/.test(dites(b).slice(avant));
    };
    const tenir = (id?: string) => b.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === 'mage' || c.id === 'h' ? { ...c, items: c.id === id ? [objet('dague')] : [] } : c)) } }));
    tenir('h');
    const chezLAutre = [signale(29, 20), signale(12, 7)];
    tenir();
    const perdue = signale(29, 20);
    b.setState((s) => ({ scene: { ...s.scene!, entities: [{ id: 'sac', kind: 'prop', pos: { x: 22, y: 9 } } as never] }, objetsAuSol: { sac: [objet('dague')] } }));
    expect([chezLAutre, perdue, signale(29, 22), signale(12, 7)]).toEqual([[true, false], false, true, false]);
  });
  it.each([[['seconde-vue'], 1, true], [['seconde-vue'], 99, false], [[], 1, false]] as const)('Mouchard : l’intrus aux Talents %j, dé à %i, apprend quel objet le trahit : %s', (talents, de, su) => {
    const intrus = pion('e', 'groupe', 20, { talents: talents.map((talentId) => ({ talentId, times: 1 })) } as never);
    const b = ouvrir('4e', [mage({ items: [objet('dague'), objet('cape')] }), intrus, loin()]);
    lancer(b, 'mouchard', { choix: 'objet/dague' });
    const avant = b.getState().journal.length;
    b.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === 'e' ? { ...c, pos: { x: 7, y: 5 } } : c)) } }));
    lesDesA(5, de, () => { franchirLesAuras(b.getState, b.setState, lu(b, 'e'), { x: 20, y: 5 }, Array.from({ length: 13 }, (_, i) => ({ x: 19 - i, y: 5 }))); draineCascade(b.getState, 40, () => de); });
    const revele = [...b.getState().journal.slice(avant), ...b.getState().battle!.log.map((l) => l.entree)].flatMap((e) => (e.sorte === 'revelation' && e.revele.quoi === 'objets' ? [[e.auSiegeDe, e.revele.objets.map((o) => String(o.nom))]] : []));
    expect(revele).toEqual(su ? [['e', ['Dague']]] : []);
  });
  it('Coffre en bois : en forêt, l’objet d’Encombrement 1 + DR quitte le monde', () => {
    const b = seul(['dague']);
    auSite(b, 'ville');
    expect(refus(b, 'coffre-en-bois')).toBeDefined();
    auSite(b, 'foret');
    expect(refus(b, 'coffre-en-bois')).toBeUndefined();
    lancer(b, 'coffre-en-bois', { objet: 'dague' });
    expect(!!possede(b, 'dague')?.horsDuMonde).toBe(true);
    const charge = seul(['jambieres-d-acier']);
    const vise = (dr: number) => objetsDuSort(lu(charge, 'mage'), lu(charge, 'mage'), sort(charge, 'coffre-en-bois') as never, { issue: { sl: drFixe(dr) }, drDIncantation: dr } as never, cat(charge)).length;
    expect([vise(1), vise(2)]).toEqual([0, 1]);
  });
  it('Rigidité de l’acier et Histoire du métal visent, l’un ce qui n’est pas de métal, l’autre ce qui l’est', () => {
    const b = seul(['dague', 'cape']);
    const vises = (id: string) => objetsDuSort(lu(b, 'mage'), lu(b, 'mage'), sort(b, id) as never, undefined, cat(b)).map((o) => o.uid).sort();
    expect([vises('rigidite-de-l-acier'), vises('histoire-du-metal')]).toEqual([['cape'], ['dague']]);
  });
  it('Passé de la piste : +2 DR au Pistage, et le Test immédiat repère qui est passé', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 7), loin()], { environnement: 'sauvage' } as never);
    lancer(b, 'passe-de-la-piste', { test: 2 });
    expect(skillDRBonusLines(lu(b, 'mage'), { id: 'pistage' }, {}, cat(b)).length).toBe(1);
  });
  it.each([[0, 2], [1, 2], [2, 8], [4, 33], [6, 99]])('Girouette : à %i DR, le temps de %i jours', (dr, jours) => {
    const b = seul(), dits: number[] = [];
    const lire = (f: Flow): void => {
      if (f.kind === 'si') { const suite = evalCondition(f.condition, { issue: { sl: drFixe(dr) } } as never, cat(b)) ? f.alors : f.sinon; if (suite) lire(suite); }
      else if (f.kind === 'effet' && f.effet.type === 'ops') for (const o of f.effet.ops) if (o.op === 'reveler' && o.quoi === 'meteo') dits.push(Number(o.count));
    };
    lire(sort(b, 'girouette').effects!);
    lancer(b, 'girouette', { dr });
    expect([dits, dites(b).includes(t('journal.revelation.aucuneMeteo'))]).toEqual([[jours], true]);
  });
  it('Parole d’oiseau : on n’entend plus la voix du lanceur, et les oiseaux livrent une rumeur', () => {
    const b = ouvrir('4e', [mage(), pion('a', 'groupe', 6), loin()]);
    lancer(b, 'parole-d-oiseau', { test: 2 });
    expect(!!sansVoix(lu(b, 'mage'), cat(b))).toBe(true);
  });
  const leVisent = (b: Banc) => ['e', 'loin'].map((id) => apercoit(lu(b, id), lu(b, 'mage'), cat(b), 'adversaire'));
  it('Cape d’activité : nul ne vise le lanceur ; celui qu’il attaque le perce à jour, et lui seul (ISS 07)', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 6), loin()]);
    lancer(b, 'cape-d-activite');
    expect(leVisent(b)).toEqual([false, false]);
    surprendreParLInvisible(b.getState, lu(b, 'mage'), lu(b, 'e'));
    expect(leVisent(b)).toEqual([true, false]);
  });
  it.each([[1], [99]])('Cape d’activité : l’attaque du lanceur, au dé %i, le montre à l’attaqué seul (ISS 13 l.21)', (de) => {
    const b = ouvrir('4e', [mage({ weapons: [armeDeTest('dague')] }), pion('e', 'ennemis', 6), loin()]);
    lancer(b, 'cape-d-activite');
    donnerUnTourNeuf(b, 'mage');
    expect(leVisent(b)).toEqual([false, false]);
    b.setState({ ...attaquePosee({ attackerId: 'mage', targetId: 'e', location: null, result: null } as never) });
    lesDesA(de, de, () => lancerLAttaque(b.getState()));
    b.getState().jetValider('cascade');
    draineCascade(b.getState, 40);
    expect(leVisent(b)).toEqual([true, false]);
  });
  it.each([[1, true], [99, false]] as const)('Cape d’activité : l’Intuition de l’observateur, à son Tour, au dé de %i le perce : %s', (de, perce) => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 6), loin()]);
    lancer(b, 'cape-d-activite');
    lesDesA(de, de, () => { ouvrirLesReperages(b.getState, b.setState, lu(b, 'e')); draineCascade(b.getState, 20); });
    expect(leVisent(b)).toEqual([perce, false]);
  });
  it.each([['precieux', 5], ['rien', 0]])('Splendeur ombreuse : %s, l’objet paraît valoir %i fois son prix', (choix, facteur) => {
    const b = seul(['dague']);
    lancer(b, 'splendeur-ombreuse', { objet: 'dague', choix });
    expect(possede(b, 'dague')!.prixFeint?.facteur).toBe(facteur);
  });
  describe('Splendeur ombreuse, devant le marchand (ISS 13 l.37-39)', () => {
    const chez = (creature: string) => {
      const b = seul(['dague']);
      b.setState((s) => ({ scene: { ...s.scene!, entities: [{ id: 'p', kind: 'personnage', label: 'P', creature: { id: creature }, pos: { x: 6, y: 5 } }] } as never }));
      lancer(b, 'splendeur-ombreuse', { objet: 'dague', choix: 'precieux' });
      b.setState({ merchant: { entityId: 'p', compagnie: b.getState().compagnieDuGroupe, archetype: 'armurier', settlement: 'ville', resaleRate: 0.5, stock: [], cart: [], bargainLocked: false } });
      const bourse = bourseBrass(lu(b, 'mage'));
      const vendre = (de: number) => {
        imposerLesD100(de);
        b.getState().fenetreChoisir('marchand', 'ajouterALaVente', 'dague');
        b.getState().fenetreChoisir('marchand', 'vendre', true);
        return [possede(b, 'dague')?.prixFeint?.inspecte?.p, !!possede(b, 'dague'), bourseBrass(lu(b, 'mage')) - bourse];
      };
      return { b, vendre };
    };
    it('le marchand sans Seconde vue paie le prix feint, sans Test', () => {
      expect(chez('humain').vendre(1)).toEqual([undefined, false, 240]);
    });
    it('celui qui l’a inspecte l’objet : raté, il paie le prix feint', () => {
      expect(chez('envouteuse').vendre(99)).toEqual([undefined, false, 240]);
    });
    it('réussi, la vente s’arrête ; il n’offre plus que la vraie valeur, sans second Test', () => {
      const { vendre } = chez('envouteuse');
      expect(vendre(1)).toEqual([true, true, 0]);
      expect(vendre(99)).toEqual([undefined, false, 48]);
    });
  });
  it('Suspendre la mort : une autre blessure emporte la cible', () => {
    const b = ouvrir('4e', [mage(), pion('a', 'groupe', 6, { wounds: { ...blessuresDeBase(60), current: 0 } } as never), loin()]);
    lancer(b, 'suspendre-la-mort', { sur: ['a'] });
    expect(effetsDe(lu(b, 'a'), 'suspendre-la-mort').length).toBeGreaterThan(0);
    evenement(b, 'a', 'onWoundLoss');
    expect([effetsDe(lu(b, 'a'), 'suspendre-la-mort').length, !!lu(b, 'a').dead]).toEqual([0, true]);
  });
  it('Vision de la mort : la cible perce l’invisible des esprits', () => {
    const b = seul();
    lancer(b, 'vision-de-la-mort', { choix: 'non' });
    expect(JSON.stringify(effetsDe(lu(b, 'mage'), 'vision-de-la-mort'))).toMatch(/mort-vivant/);
  });
  it('Cuisson instantanée ne sonne pas qui ignore la douleur', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 6), pion('i', 'ennemis', 7, { traits: [{ id: 'insensible-a-la-douleur' }] } as never), loin()]);
    lancer(b, 'cuisson-instantanee', { sur: ['e'] });
    lancer(b, 'cuisson-instantanee', { sur: ['i'] });
    expect([hasCondition(lu(b, 'e'), 'sonne'), hasCondition(lu(b, 'i'), 'sonne')]).toEqual([true, false]);
  });
  it('Flamme incessante éclaire comme une bougie, sans s’éteindre avant l’heure', () => {
    const b = seul();
    lancer(b, 'flamme-incessante');
    expect(effetsDe(lu(b, 'mage'), 'flamme-incessante').map((e) => e.light?.radiusM).filter(Boolean)).toEqual([10]);
  });
  it('Confort : la Survie en extérieur se passe en Accessible, +2 DR sur Intermédiaire', () => {
    const b = seul(['dague'], { fortune: 0 }); b.setState({ cadence: 'manuel' } as never);
    const avant = tester(b, 'survie-en-exterieur', 45);
    lancer(b, 'confort');
    expect(tester(b, 'survie-en-exterieur', 45) - avant).toBe(2);
  });
  it('Sentir le métal : qui porte une armure de métal à portée se dit, pas les autres', () => {
    const b = ouvrir('4e', [mage(), pion('nu', 'ennemis', 7), pion('ferre', 'ennemis', 8, { items: [{ ...objet('jambieres-d-acier'), equipped: true }] }), loin()]);
    lancer(b, 'sentir-le-metal');
    expect([/ferre/.test(dites(b)), /\bnu\b/.test(dites(b))]).toEqual([true, false]);
  });
  it('Coup de vent éteint les feux du décor sous la rafale', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 15), loin()], { entities: [{ id: 'f', kind: 'prop', decor: { id: 'feu-camp' }, pos: { x: 15, y: 5 } }] } as never);
    lancer(b, 'coup-de-vent-iss', { sur: ['e'], choix: 'violent', centre: { x: 15, y: 5 }, test: 99 });
    expect([hasCondition(lu(b, 'e'), 'a-terre'), leFeuBrule(b.getState().scene!, 'f')]).toEqual([true, false]);
  });
});

describe('Les miracles de Handrich (ADE3 34)', () => {
  it.each([[0, 2], [2, 3], [4, 4], [6, 5]])('Marché conclu : à %i DR, +%i DR au prochain Marchandage, une fois', (dr, bonus) => {
    const b = seul([], { fortune: 0 }); b.setState({ cadence: 'manuel' } as never);
    const nu = tester(b, 'marchandage', 45);
    lancer(b, 'marche-conclu', { dr });
    expect([tester(b, 'marchandage', 45) - nu, tester(b, 'marchandage', 45) - nu]).toEqual([bonus, 0]);
  });
  it('Porte mes fardeaux : la bête suit et n’attaque plus, si le Dressage réussit', () => {
    for (const [test, suit] of [[2, true], [99, false]] as const) {
      const b = ouvrir('4e', [mage({ skills: [{ id: 'dressage', characteristic: 'intelligence', advances: 40 }] } as never), pion('ane', 'ennemis', 6), loin()]);
      lancer(b, 'porte-mes-fardeaux', { sur: ['ane'], test });
      expect([campOf(lu(b, 'ane')) === 'groupe', conditionGating(lu(b, 'ane'), cat(b)).interdit.has('melee')]).toEqual([suit, suit]);
    }
  });
  it('Porte mes fardeaux : une bête à la fois suit le mage hors du combat, porte, et repart au terme du voyage, sa charge rendue (ADE3 34 l.29)', () => {
    const bete = (id: string, x: number) => pion(id, 'ennemis', x, { creatureId: 'loup' });
    const b = ouvrir('4e', [mage({ skills: [{ id: 'dressage', characteristic: 'intelligence', advances: 40 }], items: [objet('corde')] } as never), bete('a', 6), bete('b', 7), loin()]);
    const { getState: get, setState: set } = b;
    lancer(b, 'porte-mes-fardeaux', { sur: ['a'], test: 2 });
    lancer(b, 'porte-mes-fardeaux', { sur: ['b'], test: 2 });
    expect(['a', 'b'].map((id) => [campOf(lu(b, id)), conditionGating(lu(b, id), cat(b)).interdit.has('melee')])).toEqual([['ennemis', false], ['groupe', true]]);
    finalizeBattle(get, set);
    const betes = () => get().possessions.filter((p) => !p.destroyed);
    expect(betes()).toMatchObject([{ nature: 'bete', ownerId: 'mage', ref: { id: 'loup' } }]);
    expect(bulkCarriers(get()).map((c) => c.id)).toEqual([betes()[0].uid]);
    const lieu = (id: string, x: number) => ({ id: lieuDeTest(id), label: id, pos: { x, y: 0 }, scene: { id }, region: { id: 'region' } });
    set({ battle: null, mode: 'exploration', compagnies: avecLaPosition(get(), { lieu: lieuDeTest('la') }).compagnies, worldMap: carteEcrite({
      id: 'carte', label: 'Carte', regions: [{ id: 'region', label: 'region', milieux: ['plaine'], provenanceDesMilieux: 'maison' }], places: [lieu('la', 0), lieu('bas', 9)],
      routes: [{ id: 'route', a: { id: lieuDeTest('la') }, b: { id: lieuDeTest('bas') }, km: 4, modes: ['pied'], perilDie: 0 }],
    } as never) });
    transmettreLObjet(get, set, 'corde', betes()[0].uid);
    const portent = () => [get().party[0].items!.some((i) => i.uid === 'corde'), betes().map((p) => p.items.length)];
    expect(portent()).toEqual([false, [1]]);
    get().partirEnVoyage('route', 'pied');
    draineCascade(get, 200, () => 5);
    expect([get().travelRecap?.status, ...portent()]).toEqual(['arrived', true, []]);
  });
  it.each([[30, 4, 0], [30, 0, 2], [50, 0, 3]] as const)('Topez là, l’Opposition gagnée à la Force Mentale de %i contre %i DR : %i attaques permises, une par Round', (fm, dr, permises) => {
    const b = ouvrir('4e', [mage({ characteristics: { sociabilite: 1 } as never }), pion('e', 'ennemis', 6, { characteristics: { 'force-mentale': fm } as never }), loin()]);
    lancer(b, 'topez-la', { sur: ['e'], dr, test: 1 });
    const attaque = () => { const libre = !detourneDe(lu(b, 'e'), lu(b, 'mage'), b.getState().battle!.combatants, cat(b)); lu(b, 'e').attackedThisRound = []; markAttacked(lu(b, 'e'), lu(b, 'mage')); return libre; };
    expect([1, 2, 3].map(attaque).filter(Boolean)).toHaveLength(permises);
  });
  it('Porte mes fardeaux, hors combat : la bête de la scène suit aussitôt le mage, et quitte la scène (ADE3 34 l.29)', () => {
    const b = ouvrir('4e', [mage({ skills: [{ id: 'dressage', characteristic: 'intelligence', advances: 40 }] } as never)], { entities: [{ id: 'mule', kind: 'personnage', creature: { id: 'loup' }, pos: { x: 6, y: 5 } }] as never }, false);
    const mule = personnesHorsJeu(b.getState()).find((c) => c.id === 'mule')!;
    applyCast(b.getState, b.setState, PASSE, lu(b, 'mage'), [mule], sort(b, 'porte-mes-fardeaux'), jet(0), false);
    lesDesA(2, 2, () => draineCascade(b.getState, 40, () => 2));
    expect(b.getState().possessions.filter((p) => !p.destroyed)).toMatchObject([{ nature: 'bete', ownerId: 'mage' }]);
    expect(b.getState().scene!.entities.map((e) => e.id)).toEqual([]);
  });
  it('Topez là : la cible liée ne peut plus attaquer le lanceur, qui pèche s’il l’attaque', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 6), pion('f', 'ennemis', 7), loin()]);
    lancer(b, 'topez-la', { sur: ['e'], dr: 9, test: 99 });
    expect(effetsDe(lu(b, 'e'), 'topez-la').length).toBeGreaterThan(0);
    evenement(b, 'mage', 'onAttackResolved', { victim: lu(b, 'f') });
    expect(lu(b, 'mage').sinPoints ?? 0).toBe(0);
    for (const _coup of [1, 2]) evenement(b, 'mage', 'onAttackResolved', { victim: lu(b, 'e') });
    expect(lu(b, 'mage').sinPoints).toBe(1);
  });
});

describe('la chair, la mort et la piste', () => {
  it('Fléau de la chair : l’écrasé se dégage par l’Agilité Complexe, un essai par Round, et suffoque après une minute (PDTC 27 l.240)', () => {
    const ecraser = () => {
      const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 18), pion('v', 'ennemis', 19, { characteristics: { agilite: 40, 'force-mentale': 40, endurance: 30, initiative: 40, force: 90 } as never }), loin()]);
      lancer(b, 'fleau-de-la-chair', { sur: ['e'], test: 95 });
      lesDesA(1, 99, () => { fireTriggers(b.getState, lu(b, 'e'), 'onRoundStart', { set: b.setState }); draineCascade(b.getState, 40); });
      lesDesA(1, 99, () => { fireTriggers(b.getState, lu(b, 'e'), 'onTurnStart', { set: b.setState }); draineCascade(b.getState, 40); });
      lu(b, 'e').activeEffects = [];
      return b;
    };
    const etat = (b: Banc) => [stacks(lu(b, 'v'), 'empetre'), effetsDe(lu(b, 'v'), 'fleau-de-la-chair').some((e) => e.suffocates)];
    const b = ecraser();
    applyOps(lu(b, 'v'), [{ op: 'removeCondition', id: { id: 'empetre' }, all: true }], { catalogue: cat(b), idNeuf: b.getState().forgerUnId, auteurId: null });
    expect(etat(b)).toEqual([1, false]);
    for (let i = 0; i < 9; i++) finDuRound(b, 31); // Agilité 40 − 10
    expect(etat(b)).toEqual([1, false]);
    finDuRound(b, 31);
    expect(etat(b)).toEqual([1, true]);
    finDuRound(b, 30);
    expect(etat(b)).toEqual([0, false]);
  });
  it.each([['foret', 35, false], ['cimetiere', 35, true], ['cimetiere', 30, false]] as const)('Vision de la mort, au milieu « %s », le Calme au dé %i : Brisé %s (ISS 14 l.45)', (milieu, test, brise) => {
    const b = ouvrir('4e', [mage(), pion('a', 'groupe', 6)], {}, false);
    auSite(b, milieu);
    lancer(b, 'vision-de-la-mort', { sur: ['a'], choix: 'oui', test });
    expect(hasCondition(lu(b, 'a'), 'brise')).toBe(brise);
  });
  it('Passé de la piste se refuse en ville, et finit à la proie trouvée (ISS 11 l.61)', () => {
    const ou = (milieu: string) => { const x = ouvrir('4e', [mage(), pion('e', 'ennemis', 7), loin()], { ambiance: 'exterieur' }); auSite(x, milieu); return x; };
    expect(['foret', 'prairie', 'ville'].map((x) => refus(ou(x), 'passe-de-la-piste'))).toEqual([undefined, undefined, 'conditionDeLancement']);
    const b = ou('foret'), pistage = () => skillDRBonusLines(lu(b, 'mage'), { id: 'pistage' }, {}, cat(b)).length;
    lancer(b, 'passe-de-la-piste', { test: 2 });
    evenement(b, 'mage', 'onDeplacement');
    expect(pistage()).toBe(1);
    evenement(b, 'mage', 'onProieTrouvee');
    expect(pistage()).toBe(0);
  });
});
