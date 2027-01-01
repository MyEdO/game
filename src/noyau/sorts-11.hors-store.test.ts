/**
 * LES SORTS DES HAUTS ELFES, DES PEAUX-VERTES, DE LUSTRIE, DE MYRMIDIA ET DE LA GUEULE, joués par la porte du jeu : chacun fait ce que son livre annonce.
 * HEPG 36-37 ; HCVM p. 120, 456-503 ; Lustria 35, 53 ; AA 26-41 ; ADE II 13 ; AU2 05 ; MSRC 17 ; CRB 072
 */
import { relanceGratuite } from '../engine/activeFlags';
import { toursImposes } from '../engine/tourImpose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JEU_DE_TEST_5E, SANS_DEROUTE, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import { runFlow } from './effets/effets';
import { advanceTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { castTargetBlock, refusDIncanter } from './combat/incantation';
import { candidatesDeLIncantation } from './combat/ciblesDeSurincantation';
import { castOvercastAxes, effectiveSpellOf } from './combat/surincantation';
import { SANS_SURINCANTATION } from '../engine/overcast';
import { etatDeTourNeuf } from './combat/tour';
import { fuitSansRiposte } from './combat/deplacement';
import { avecLaPosition } from './compagnies';
import { type Scene } from './monde/scene';
import { registerScene, resetSceneRegistry } from './monde/registreDesScenes';
import { testFlow } from './monde/flow';
import { discTiles } from './monde/zones';
import { effectSourcesOf } from './triggeredEffects';
import { fireTriggers } from './declenchement';
import { carteEcrite } from './worldMap';
import { effectiveChar, poserLesBlessures } from '../engine/characteristics';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { projeterLesEtats, removeActiveEffects } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { EMPTY_FLOW, type Condition, type Flow } from '../engine/flowCore';
import { evalCondition } from '../engine/conditionsDuFlux';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';

import { durationClockMinutes, type CastResult } from '../engine/magic';
import { evaluateCasting, evaluateMissile } from '../engine/testDeMagie';
import { chanceInterdite } from '../engine/skills';
import type { CleDOption } from '../engine/optionsDuLancement';
import { degatsReduits } from '../engine/mitigation';
import { manqueDAir } from '../engine/suffocation';
import { detourneDe } from '../engine/engagement';
import { hasSecondeVue } from '../engine/windsOfMagic';
import { idDeLaStructure, structureCombatant } from '../engine/structures';
import { apercoit } from '../engine/perception';
import { resolveQualities } from '../engine/qualities/dispatch';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { structureIsDown } from './monde/scene';
import { aurasDuCombat } from './monde/auras';
import { losClear } from './monde/lineOfSight';
import { magieDuLieu } from './magieDuLieu';
import { voileDuLieu } from './meteoDuLieu';
import { combatConditionCtx, runPureFlowLines } from './combat/flowEval';
import { spectateurDe } from './visionState';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { presencesRevelees } from './revelation';
import { campOf } from '../engine/relations';
import { texteAuJournal } from '../hote/journal';
import { PASSE } from './laissezPasser.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { raisonVerrouDe } from '../engine/poseDesEtats';
import { applyOps } from '../engine/ops';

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
interface Lancer { sur?: string[]; choix?: string; centre?: { x: number; y: number }; rayon?: number; dr?: number; objet?: string; de?: number; test?: number; critique?: boolean; options?: CleDOption[]; rounds?: number }
/** `mage` lance `id`, réussi à `dr` DR, et joue ses étapes, les dés de Test à `test`, les autres à `de`. */
function lancer(b: Banc, id: string, { sur = ['mage'], choix, centre, rayon = 2, dr = 0, objet: uid, de, test, critique = false, options, rounds }: Lancer = {}): void {
  const auteur = lu(b, 'mage');
  const spell = effectiveSpellOf({ spellId: id, effetAuChoix: choix, optionsDeSurincantation: options } as Parameters<typeof effectiveSpellOf>[0], auteur, cat(b))!;
  const cibles = sur.map((x) => lu(b, x));
  const res = { ...jet(dr), isCritical: critique }, missile = !!spell.missile;
  const jouer = () => applyCast(b.getState, b.setState, PASSE, auteur, cibles, spell, missile ? evaluateMissile(auteur, cibles[0], spell, res, undefined, undefined, cat(b)) : res, missile, undefined, {
    ...(options ? { optionsDeSurincantation: options } : {}), ...(dr ? { drDOption: dr } : {}), ...(rounds ? { durationBonusRounds: rounds } : {}),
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
  advanceTurn(b.getState, b.setState);
  draineCascade(b.getState, 40, (e) => (e.target != null ? de : undefined));
  if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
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
const echoir = (b: Banc, id: string, sortId: string, test?: number): void => {
  const c = lu(b, id);
  jouerLesFinsDEffet(b.getState, b.setState, c, removeActiveEffects(c, (e) => e.sourceSpellId === sortId, [], cat(b)));
  draineCascade(b.getState, 40, (e) => (e.target != null ? test : undefined));
};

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

const carac = (c: Partial<Record<string, number>>) => ({ characteristics: c as never });
const ennemi = (plus: Partial<Combatant> = {}, x = 7) => pion('e', 'ennemis', x, plus);
const blessuresPerdues = (b: Banc, id: string) => lu(b, id).wounds!.max - lu(b, id).wounds!.current;
const corruptionDe = (b: Banc, id: string) => lu(b, id).corruption ?? 0;
const etats = (b: Banc, id: string, ...ids: string[]) => ids.map((e) => stacks(lu(b, id), e as never, cat(b)));
/** Combien `reveler`, `inapercu` et les autres passifs du sort `id` tiennent sur `qui`. */
const passifsDuSort = (b: Banc, qui: string, id: string) => effetsDe(lu(b, qui), id).flatMap((e) => (e.passive ?? []).map((o) => o.op));
/** `qui` manque-t-il d'air ? */
const etouffe = (b: Banc, qui: string) => (lu(b, qui).activeEffects ?? []).some((e) => !!e.suffocates);
/** La scène, la case (`x`, `y`) sous l'eau. */
const noyerLaCase = (scene: Scene, x: number, y: number): Scene => ({ ...scene, layers: scene.layers.map((l) => ({ ...l, tiles: l.tiles.map((t, i) => (i === y * scene.dimensions.w + x ? 'eau' : t)) })) });
const sortBrut = (id: string) => entreeDe('spells', id, catalogueDuBanc(SANS_DEROUTE))!;

describe('Hauts Elfes (HEPG 36-37)', () => {
  it('Zone de confort : un Dégât de feu ou de froid de moins, et les nuées comme les petites créatures ne vous attaquent plus', () => {
    const b = ouvrir('4e', [mage(), ennemi({ traits: [{ id: 'nuee' }] as never }, 7), pion('rat', 'ennemis', 8, { size: 'petite' }), pion('chat', 'ennemis', 9, { size: 'minuscule' }), pion('homme', 'ennemis', 10)]);
    lancer(b, 'zone-de-confort');
    const { scene, battle } = b.getState();
    const passifsProjetes = aurasDuCombat(scene, battle!.combatants, [], [], cat(b)).get('mage');
    const degats = (id: string) => degatsReduits({ ...lu(b, 'mage'), passifsProjetes }, 10, { types: [id], magique: false, provenance: 'melee' }, cat(b)).degats;
    expect(['feu', 'froid', 'poison'].map(degats)).toEqual([9, 9, 10]);
    finDuRound(b);
    const tous = b.getState().battle!.combatants;
    expect(['e', 'rat', 'chat', 'homme'].map((id) => detourneDe(lu(b, id), lu(b, 'mage'), tous, cat(b)))).toEqual([true, false, true, false]);
  });
  it('Révéler la magie : les créatures magiques de la zone se voient, et le lanceur a la Seconde vue', () => {
    const enchantee = (uid: string): ItemInstance => ({ ...objet('dague'), uid, qualities: [{ id: 'magique' }] } as ItemInstance);
    const b = ouvrir('4e', [mage(), ennemi({ traits: [{ id: 'demoniaque' }] as never, items: [enchantee('pres'), objet('corde')] }), pion('h', 'groupe', 9, { items: [enchantee('hors')] }), loin()]);
    lancer(b, 'reveler-la-magie', { sur: ['e'] });
    expect(presencesRevelees(b.getState()).map(({ id }) => id), 'l’objet magique dans le diamètre, lui seul').toEqual(['pres']);
    expect([passifsDuSort(b, 'e', 'reveler-la-magie'), hasSecondeVue(lu(b, 'mage'), cat(b))]).toEqual([['revele'], true]);
    expect(sortBrut('reveler-la-magie').target).toMatchObject({ kind: 'area', span: 'diameter', metres: { bonusOf: 'force-mentale' } });
  });
  it.each([['réussite', 10, 0, 0], ['échec', 80, 2, 0], ['Maladresse', 99, 2, 1]] as const)('Purifier le corps, un poison, %s du lanceur', (_, test, cible, lanceur) => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6, { conditions: [{ id: 'empoisonne', value: 2 }] as never }), loin()]);
    lancer(b, 'purifier-le-corps', { sur: ['h'], choix: 'poison', test });
    expect([etats(b, 'h', 'empoisonne'), etats(b, 'mage', 'empoisonne')]).toEqual([[cible], [lanceur]]);
  });
  it('Ôter la saleté lève la souillure', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6)], {}, false);
    lu(b, 'h').activeEffects = [{ label: 'boue', bonus: 0, duration: { scale: 'permanent' }, effectId: 'souille' }] as never;
    lancer(b, 'oter-la-salete', { sur: ['h'] });
    expect(lu(b, 'h').activeEffects).toEqual([]);
  });
  it.each(['oter-la-salete', 'toilette'])('%s libère l’Exténué d’une Rébellion intestinale', (id) => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6)], {}, false);
    const qui = id === 'toilette' ? 'mage' : 'h';
    const verrou = () => raisonVerrouDe(lu(b, qui), 'extenue', cat(b));
    applyOps(lu(b, qui), [{ op: 'condition', id: { id: 'extenue' }, value: 1, unlockBy: 'toilette', pionDistinct: true, deverrouillerSeulement: true }], { auteurId: null, idNeuf: b.getState().forgerUnId, catalogue: cat(b) });
    expect(verrou()).toEqual({ motif: 'verrouParActe', acte: 'toilette' });
    lancer(b, id, { sur: [qui] });
    expect([verrou(), etats(b, qui, 'extenue')]).toEqual([undefined, [1]]);
  });
});

describe('Guide de Frenchy (HCVM)', () => {
  it('Piste Froide : ignoré de tous des heures durant, jusqu’au crime suivant', () => {
    const b = ouvrir('4e', [mage(carac({ sociabilite: 32 }))], {}, false);
    lancer(b, 'piste-froide');
    expect([passifsDuSort(b, 'mage', 'piste-froide').includes('inapercu'), durationClockMinutes(sort(b, 'piste-froide').duration, lu(b, 'mage'), 0, 0, cat(b))]).toEqual([true, 180]);
    fireTriggers(b.getState, lu(b, 'mage'), 'onDelit', { set: b.setState });
    expect(effetsDe(lu(b, 'mage'), 'piste-froide')).toEqual([]);
  });
  it('Lune de Malheur : Exténué, et plus un Point de Chance tant qu’elle dure (TT 11 l.160-162)', () => {
    const b = ouvrir('4e', [mage(), ennemi(), loin()]);
    lancer(b, 'lune-de-malheur', { sur: ['e'] });
    expect([etats(b, 'e', 'extenue'), chanceInterdite(lu(b, 'e'), undefined, cat(b))]).toEqual([[1], true]);
    for (let i = 0; i < 5; i++) finDuRound(b);
    expect(chanceInterdite(lu(b, 'e'), undefined, cat(b))).toBe(false);
  });
  it('Z’Oeils de Mork : 4 Dégâts et le DR sur la ligne, à une porte aussi, aucun à un mur d’Endurance 65 ou plus (TT 11 l.396)', () => {
    const porte = { x: 9, y: 5, side: 'E', door: true, structure: 'porte' }, pierre = { x: 11, y: 5, side: 'E', structure: 'mur-en-pierre' };
    const murs = [porte, pierre] as never as NonNullable<Scene['walls']>;
    const catalogue = catalogueDuBanc(SANS_DEROUTE);
    const faites = murs.map((w) => ({ ...structureCombatant(entreeDe('structures', String(w.structure), catalogue)!, idDeLaStructure(w), catalogue), pos: { x: w.x, y: w.y }, structureEdge: { x: w.x, y: w.y, side: w.side, z: 0 } }) as Combatant);
    const { structures } = sortBrut('z-oeils-de-mork').target as unknown as { structures: Flow };
    const pertes = faites.map((c) => { const avant = c.wounds.current; runPureFlowLines(c, c, structures, { idNeuf: idsDeTest, auteurId: 'mage', caster: mage(), catalogue, drDIncantation: 2 }); return [effectiveChar(c, 'endurance', catalogue) < 65, avant - c.wounds.current]; });
    expect([pertes[0][0], Number(pertes[0][1]) > 0, pertes[1]]).toEqual([true, true, [false, 0]]);
    const b = ouvrir('4e', [mage(), ennemi(), loin()]);
    lancer(b, 'z-oeils-de-mork', { sur: ['e'], dr: 3 });
    expect(blessuresPerdues(b, 'e')).toBe(4 + FM / 10 + 3 - 3);
  });
  it('Coup d’Boule ! frappe la tête, 5 Dégâts de plus à un mage', () => {
    const perte = (talents: object[], items: object[] = []) => { const b = ouvrir('4e', [mage(), ennemi({ talents: talents as never, items: items as never }), loin()]); lancer(b, 'coup-d-boule', { sur: ['e'] }); return blessuresPerdues(b, 'e'); };
    const nu = perte([]);
    expect([perte([{ talentId: 'seconde-vue', times: 1 }]) - nu, perte([{ talentId: 'harmonisation-aethyrique', times: 1 }]) - nu, perte([], [{ ...objet('heaume'), equipped: true }]) < nu]).toEqual([5, 5, true]);
  });
  it.each([['Test réussi', 10, 0], ['Test raté', 95, 1]] as const)('Soleil Noir : 8 Dégâts de feu plus DR chaque Round, %s', (_, test, flammes) => {
    const perte = (dr: number) => { const b = ouvrir('4e', [mage(), ennemi({}, 12), loin()]); lancer(b, 'soleil-noir', { sur: [], centre: { x: 12, y: 5 }, dr }); lesDesA(5, test, () => finDuRound(b, test)); return [blessuresPerdues(b, 'e'), Math.min(1, etats(b, 'e', 'en-flammes')[0])]; };
    const [[sans, feu], [avec]] = [perte(0), perte(3)];
    expect([avec - sans, feu]).toEqual([3, flammes]);
  });
  it('Algues Cruelles : au Tour suivant, qui est encore Empêtré se noie, qui s’est dégagé non', () => {
    for (const [libre, noye] of [[false, true], [true, false]] as const) {
      const b = ouvrir('4e', [mage(), ennemi(), loin()]);
      lancer(b, 'algues-cruelles', { sur: ['e'], dr: 3 });
      expect([etats(b, 'e', 'empetre'), etouffe(b, 'e')]).toEqual([[3], false]);
      if (libre) projeterLesEtats(lu(b, 'e'), []);
      finDuRound(b, 95);
      expect(etouffe(b, 'e')).toBe(noye);
    }
  });
  it('Vague Scélérate exige un fleuve ou un lac, et porte à deux fois le Bonus de Force Mentale', () => {
    const b = ouvrir('4e', [mage()], {}, false);
    const ailleurs = refus(b, 'vague-scelerate');
    const la = ['foret', 'riviere', 'lac'].map((milieu) => { auSite(b, milieu); return refus(b, 'vague-scelerate') === 'conditionDeLancement'; });
    expect([ailleurs, la]).toEqual(['conditionDeLancement', [true, false, false]]);
  });
  it.each([['prise-de-tete', { kind: 'distance', value: { bonusOf: 'force-mentale' }, unite: 'm' }], ['coup-d-boule', { kind: 'distance', value: { bonusOf: 'force-mentale' }, unite: 'm' }], ['z-oeils-de-mork', { kind: 'self' }]] as const)('%s porte où sa version d’origine le dit', (id, portee) => {
    expect(sortBrut(id).range).toEqual(portee);
  });
});

describe('Lustrie (Lustria 35 et 53)', () => {
  it('Poumons d’eau : respire sous l’eau, étouffe à l’air', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 7), loin()]);
    lancer(b, 'poumons-d-eau', { sur: ['h'] });
    const manque = () => ['h', 'mage'].map((id) => manqueDAir(lu(b, id), cat(b)));
    expect(manque()).toEqual([true, false]);
    finDuRound(b);
    expect(manque()).toEqual([true, false]);
    b.setState((s) => ({ scene: noyerLaCase(s.scene!, 7, 5) }));
    finDuRound(b);
    expect(manque()).toEqual([false, false]);
  });
  it('Manteau de Mathlann : la coque et son équipage disparaissent, qui n’est pas à bord reste vu', () => {
    const nef = combattantDeTest({ id: 'nef', label: 'nef', camp: 'groupe', bodyShape: 'vehicule', creatureId: 'cogue', pos: { x: 9, y: 5 }, conditions: [], weapons: [] });
    const b = ouvrir('4e', [mage(), nef, pion('marin', 'groupe', 9), pion('terre', 'groupe', 25), ennemi({}, 14)]);
    expect([refus(b, 'manteau-de-mathlann', 'nef'), refus(b, 'manteau-de-mathlann', 'marin')]).toEqual([undefined, 'conditionDeLancement']);
    lancer(b, 'manteau-de-mathlann', { sur: ['nef'] });
    const { scene, battle } = b.getState();
    const auras = aurasDuCombat(scene, battle!.combatants, [], [], cat(b));
    const vus = ['nef', 'marin', 'terre'].map((id) => apercoit(lu(b, 'e'), { ...lu(b, id), passifsProjetes: auras.get(id) }, cat(b), 'adversaire'));
    expect(vus).toEqual([false, false, true]);
  });
  it('Linceul de brume : on n’y voit plus au-delà de dix mètres', () => {
    const b = ouvrir('4e', [mage(), loin()]);
    lancer(b, 'linceul-de-brume', { sur: [], centre: { x: 5, y: 5 }, rayon: 40 });
    const s = b.getState(), voit = (x: number) => losClear(s.scene!, { x: 5, y: 5 }, { x, y: 5 }, voileDuLieu(s, null), s.catalogue);
    expect([voit(13), voit(20)]).toEqual([true, false]);
  });
  it.each([['réussie', 10, 1], ['ratée', 90, 2]] as const)('Déforgeage arcanique, Force Mentale %s :', (_, test, restent) => {
    const magique = (id: string) => ({ ...objet(id), qualities: [{ id: 'magique' }] });
    const b = ouvrir('4e', [mage(), ennemi({ items: [magique('dague'), objet('epee')] as never }), loin()]);
    lancer(b, 'deforgeage-arcanique', { sur: ['e'], test });
    expect(lu(b, 'e').items!.filter((i) => !i.destroyed).map((i) => i.uid)).toEqual(restent === 1 ? ['epee'] : ['dague', 'epee']);
  });
  it('Déforgeage arcanique : 1 Point d’Armure de moins par DR, et surincanté, 1 Dégât par Point d’Armure (HEPG 42 l.34-38)', () => {
    const joue = (dr: number, ...options: CleDOption[]) => {
      const b = ouvrir('4e', [mage(), ennemi({ items: [{ ...objet('cotte-de-mailles'), equipped: true }] as never, ...carac({ endurance: 5 }) }), loin()]);
      const pa = () => Object.values(lu(b, 'e').armour ?? {}).reduce<number>((s, n) => s + Number(n), 0);
      const avant = pa();
      lancer(b, 'deforgeage-arcanique', { sur: ['e'], test: 90, dr, ...(options.length ? { options } : {}) });
      return [blessuresPerdues(b, 'e'), avant - pa(), avant];
    };
    const [base, , pa] = joue(0);
    expect([base, joue(1)[1], joue(8, 'spells:deforgeage-arcanique:dr-8')[0]]).toEqual([Math.floor(pa / 2), 1, pa]);
  });
  it('Drain de magie dissipe les Sorts qui durent, pas les Miracles', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 7), loin()]);
    lancer(b, 'zone-de-confort');
    lancer(b, 'en-bon-ordre', { sur: ['h', 'mage'] });
    expect(effetsDe(lu(b, 'mage'), 'zone-de-confort').length).toBeGreaterThan(0);
    lancer(b, 'drain-de-magie', { sur: ['mage', 'h'] });
    expect([effetsDe(lu(b, 'mage'), 'zone-de-confort').length, effetsDe(lu(b, 'mage'), 'en-bon-ordre').length]).toEqual([0, 1]);
  });
  it.each([['réussi', 5, 0], ['raté', 95, 12]] as const)('Ligne tellurique, Test %s : l’armure ne compte pas, l’Endurance si', (_, test, perdues) => {
    const b = ouvrir('4e', [mage(), ennemi({ items: [{ ...objet('cotte-de-mailles'), equipped: true }] as never }), loin()]);
    lancer(b, 'ligne-tellurique', { sur: ['e'], test });
    expect(blessuresPerdues(b, 'e')).toBe(perdues);
  });
  it('Ligne tellurique : sur une ligne de force seule ; +4 DR, un pont de terre des heures durant, +6, un chemin à travers bois qui reste (Lustria 53 l.136-149)', () => {
    const b = ouvrir('4e', [mage(), loin()]);
    expect(refus(b, 'ligne-tellurique')).toBe('conditionDeLancement');
    b.setState((s) => ({ scene: { ...noyerLaCase(noyerLaCase(s.scene!, 9, 5), 9, 0), magie: { phenomena: [{ id: 'ligne-de-force-naturelle' }] } } as never, enSceneDepuis: 0 }));
    expect(refus(b, 'ligne-tellurique')).toBeUndefined();
    const sols = (option: string, sur: string) => {
      b.setState((s) => ({ scene: { ...s.scene!, layers: s.scene!.layers.map((l) => ({ ...l, tiles: l.tiles.map((x, i) => (i === 5 * 30 + 9 ? sur : x)) })) } as never }));
      lancer(b, 'ligne-tellurique', { sur: ['mage'], test: 5, centre: { x: 9, y: 5 }, options: [`spells:ligne-tellurique:${option}` as CleDOption] });
      const { scene, battle } = b.getState();
      return [scene!.layers[0].tiles[5 * 30 + 9], battle!.zones?.slice(-1)[0]?.duration];
    };
    expect(sols('pont', 'eau-noire')[0], 'un pont sur toute eau').toBe('terre');
    expect([sols('pont', 'eau'), sols('chemin', 'bois')]).toEqual([['terre', { scale: 'clock', until: 720 + 4 * 60 }], ['terre', { scale: 'rounds', left: 1 }]]);
    finDuRound(b);
    finDuRound(b);
    expect(b.getState().scene!.layers[0].tiles[5 * 30 + 9], 'le chemin reste').toBe('terre');
  });
  it.each(['ligne-tellurique', 'ruine-des-cites', 'deflagration-mentale'])('%s : la ligne de force d’un lieu voisin suffit, à BFM miles au plus (Lustria 53 l.136)', (id) => {
    const ici = emptyScene('scene-test', 30, 11), la = { ...emptyScene('cromlech', 5, 5), magie: { phenomena: [{ id: 'ligne-de-force-naturelle' }] } } as Scene;
    const a = (km: number) => {
      const b = ouvrir('4e', [mage(), ennemi(), loin()]);
      registerScene(la, cat(b));
      const lieu = (l: string, scene: string, x: number) => ({ id: l, label: l, pos: { x, y: 0 }, scene: { id: scene } });
      b.setState({ worldMap: carteEcrite({ id: 'carte', label: 'Carte', regions: [], places: [lieu('ici', ici.id, 0), lieu('la', la.id, 10)], routes: [{ id: 'r', a: { id: 'ici' }, b: { id: 'la' }, km, modes: ['terre'] }] } as never), ...avecLaPosition(b.getState(), { lieu: lieuDeTest('ici') }) });
      return refusDIncanter(b.getState(), lu(b, 'mage'), sort(b, id) as never)?.motif;
    };
    expect([a(6), a(7)]).toEqual([undefined, 'conditionDeLancement']);
    resetSceneRegistry();
  });
  it.each([['porte', undefined, true], ['mur-en-pierre', undefined, false], ['mur-en-pierre', 'fortifiee', true]] as const)('Ruine des cités sur « %s », option %s : effondrée %s', (structure, option, tombe) => {
    const w = { x: 9, y: 5, side: 'E', door: structure === 'porte', structure } as never as NonNullable<Scene['walls']>[number];
    const b = ouvrir('4e', [mage(), loin()], { walls: [w] } as never);
    const id = idDeLaStructure(w), fort = structure === 'mur-en-pierre' ? { traits: [{ id: 'impenetrable-structure' }] } : {};
    b.setState((s) => ({ battle: { ...s.battle!, combatants: [...s.battle!.combatants, { ...structureCombatant(entreeDe('structures', structure, cat(b))!, id, cat(b)), ...fort, pos: { x: 9, y: 5 }, structureEdge: { x: 9, y: 5, side: 'E', z: 0 } } as Combatant] } }));
    lancer(b, 'ruine-des-cites', { sur: [id], ...(option ? { options: [`spells:ruine-des-cites:${option}` as CleDOption] } : {}) });
    expect(structureIsDown(b.getState().scene!, w)).toBe(tombe);
    expect(b.getState().scene!.solsPoses?.poses.map((p) => p.terrain) ?? []).toEqual(tombe ? ['decombres'] : []);
  });
  it('Déraciner les montagnes ne se lance que devant une colline ou une montagne (Lustria 53 l.109)', () => {
    const b = ouvrir('4e', [mage(), loin()]);
    const a = (milieu: string) => { auSite(b, milieu); return refus(b, 'deraciner-les-montagnes'); };
    expect([a('foret'), a('colline'), a('montagne')]).toEqual(['conditionDeLancement', undefined, undefined]);
  });
  it.each([['réussi', 1, 10, false], ['raté', 95, 10, true], ['raté hors du relief', 95, 25, false]] as const)('Déraciner les montagnes, Test %s : à terre au début de son Round, son Tour perdu (Lustria 53 l.107-111)', (_, de, x, perdu) => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', x), loin()]);
    lancer(b, 'deraciner-les-montagnes', { centre: { x: 2, y: 5 }, rayon: 20 });
    expect(etats(b, 'h', 'a-terre'), 'rien au lancer').toEqual([0]);
    finDuRound(b);
    draineCascade(b.getState, 40, (e) => (e.target != null ? 1 : undefined));
    lesDesA(5, de, () => { advanceTurn(b.getState, b.setState); draineCascade(b.getState, 40, (e) => (e.target != null ? de : undefined)); });
    const { battle } = b.getState();
    expect([etats(b, 'h', 'a-terre')[0] > 0, battle!.order[battle!.turn] !== 'h' || battle!.acted]).toEqual([perdu, perdu]);
  });
  it.each([[0, 95, 0, 0, 0], [1, 95, 4, 0, 7], [1, 1, 4, 0, 0], [2, 95, 8, 0, 7]] as const)('Déraciner les montagnes, %i Round ajouté, Athlétisme à %i : le relief avance de %i m, qui est sur son trajet perd %i ou %i (Lustria 53 l.113)', (rounds, de, avance, dessus, rejoint) => {
    const b = ouvrir('4e', [mage(), pion('d', 'groupe', 10), ennemi({}, 25), loin()]);
    lancer(b, 'deraciner-les-montagnes', { centre: { x: 2, y: 5 }, rayon: 20, rounds });
    const zone = () => b.getState().battle!.zones?.find((z) => z.vortex)?.vortex?.centre.x;
    let x = zone();
    for (let i = 0; i <= rounds; i++) {
      b.setState((s) => ({ battle: { ...s.battle!, ...etatDeTourNeuf(), turn: 0 } }));
      lesDesA(5, de, () => { advanceTurn(b.getState, b.setState); draineCascade(b.getState, 60, (e) => (e.target == null ? undefined : e.kind === 'testDAgir' ? 1 : de), (e) => (e.kind === 'vortexCap' ? 'E' : undefined)); });
      x = zone() ?? x;
      if (i < rounds) finDuRound(b, 1);
      draineCascade(b.getState, 20, (e) => (e.target != null ? 1 : undefined));
    }
    expect([x, blessuresPerdues(b, 'd'), blessuresPerdues(b, 'e')]).toEqual([2 + avance, dessus, rejoint]);
  });
  it.each([['esquivée', 1, 0], ['subie', 95, 12]] as const)('Déraciner les montagnes à +5 DR : l’avalanche %s (Lustria 53 l.114)', (_, test, perdues) => {
    const b = ouvrir('4e', [mage(), ennemi(), loin()]);
    lancer(b, 'deraciner-les-montagnes', { sur: ['e'], centre: { x: 8, y: 5 }, rayon: 20, test, options: ['spells:deraciner-les-montagnes:avalanche'] });
    expect(blessuresPerdues(b, 'e')).toBe(perdues);
  });
  it('Ruine des cités surincantée : les bâtiments les plus proches du premier, le sol ouvert entre eux (Lustria 53 l.162)', () => {
    const [ici, pres, loin2] = [[9, 5], [15, 5], [9, 10]].map(([x, y]) => ({ x, y, side: 'E', door: true, structure: 'porte' })) as never as NonNullable<Scene['walls']>;
    const ouvrirLaRue = () => {
      const b = ouvrir('4e', [mage(), ennemi({ pos: { x: 12, y: 5 } }), pion('cote', 'ennemis', 12, { pos: { x: 12, y: 9 } }), loin()], { walls: [ici, pres, loin2] } as never);
      const portes = [ici, pres, loin2].map((w) => ({ ...structureCombatant(entreeDe('structures', 'porte', cat(b))!, idDeLaStructure(w), cat(b)), pos: { x: w.x, y: w.y }, structureEdge: { x: w.x, y: w.y, side: 'E', z: 0 } }) as Combatant);
      b.setState((s) => ({ battle: { ...s.battle!, combatants: [...s.battle!.combatants, ...portes] } }));
      return b;
    };
    const b = ouvrirLaRue(), ruine = sort(b, 'ruine-des-cites');
    const pc = (targets: number) => ({ casterId: 'mage', targetId: idDeLaStructure(ici), spellId: 'ruine-des-cites', overcast: { ...SANS_SURINCANTATION, targets } }) as never;
    const offertes = (pas: number) => candidatesDeLIncantation(b.getState(), pc(pas), lu(b, 'mage'), ruine).map((c) => c.id);
    expect(castOvercastAxes(pc(0), ruine, cat(b))).toContain('targets');
    expect([offertes(0), offertes(1), offertes(2)]).toEqual([[], [idDeLaStructure(loin2)], [idDeLaStructure(loin2), idDeLaStructure(pres)]]);
    const jouer = (test: number) => {
      const rue = ouvrirLaRue();
      lancer(rue, 'ruine-des-cites', { sur: [ici, pres].map((w) => idDeLaStructure(w)), test });
      return { rue, crevasse: rue.getState().scene!.solsPoses!.poses.find((p) => p.hauteurM !== undefined)! };
    };
    const { rue, crevasse } = jouer(95);
    expect([crevasse.hauteurM, crevasse.cases.length, crevasse.cases.every((c) => c.x > 9 && c.x < 15)]).toEqual([-4, 15, true]);
    expect([blessuresPerdues(rue, 'e') > 0, blessuresPerdues(rue, 'cote'), blessuresPerdues(jouer(5).rue, 'e'), blessuresPerdues(jouer(45).rue, 'e')]).toEqual([true, 0, 0, 0]);
  });
  it.each([['esquivé', 5, 0, false], ['écrasé', 95, 17, true]] as const)('Ruine des cités : un occupant %s', (_, test, perdues, enseveli) => {
    const b = ouvrir('4e', [mage(), ennemi(), loin()]);
    lancer(b, 'ruine-des-cites', { sur: ['e'], test });
    expect([blessuresPerdues(b, 'e'), etouffe(b, 'e')]).toEqual([perdues, enseveli]);
  });
});

describe('Myrmidia (AA 26-41)', () => {
  it('Commander la Légion : +10 au prochain Test de Commandement, un seul', () => {
    const b = ouvrir('4e', [mage()], {}, false);
    b.setState({ cadence: 'manuel' } as never);
    const nu = tester(b, 'commandement', 25);
    lancer(b, 'commander-la-legion');
    expect([tester(b, 'commandement', 25), tester(b, 'commandement', 25)]).toEqual([nu + 1, nu]);
  });
  it('En Bon Ordre : l’allié fuit sans riposte, l’adversaire non', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 7), ennemi({}, 8)]);
    lancer(b, 'en-bon-ordre', { sur: ['h'] });
    expect(['h', 'e'].map((id) => fuitSansRiposte(lu(b, id), cat(b)))).toEqual([true, false]);
  });
  it('Dévotion de la Vierge Guerrière ne touche que les alliés myrmidéens', () => {
    const { affects } = sortBrut('devotion-de-la-vierge-guerriere').target as unknown as { affects: Condition };
    const b = ouvrir('4e', [mage(), pion('m', 'groupe', 7, { groups: ['myrmidien'] as never }), pion('u', 'groupe', 8, { groups: ['ulricain'] as never }), ennemi({ groups: ['myrmidien'] as never })]);
    expect(['m', 'u', 'e'].map((id) => evalCondition(affects, combatConditionCtx(lu(b, id), { caster: lu(b, 'mage'), now: 0, catalogue: cat(b) }), cat(b)))).toEqual([true, false, false]);
  });
  it('Fureur Vengeresse : charge l’adversaire, et relance chaque Test de Corps à corps', () => {
    const b = ouvrir('4e', [mage(), ennemi()]);
    lancer(b, 'fureur-vengeresse');
    expect([toursImposes(lu(b, 'mage'), cat(b)).map((t) => t.op.geste), !!(relanceGratuite(lu(b, 'mage'), 'corps-a-corps', false, undefined) !== undefined), !!(relanceGratuite(lu(b, 'mage'), 'esquive', false, undefined) !== undefined)]).toEqual([['attaquer'], true, false]);
  });
});

describe('La Gueule (ADE II 13)', () => {
  it('Bouf ’crâne : Peur 2, et −20 aux adversaires qui y résistent', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 8), ennemi()]);
    lancer(b, 'bouf-crane');
    expect(lu(b, 'mage').traits!.find((t) => t.id === 'peur')).toMatchObject({ value: 2 });
    const { scene, battle } = b.getState();
    const auras = aurasDuCombat(scene, battle!.combatants, [], [], cat(b));
    expect(['e', 'h'].map((id) => (auras.get(id) ?? []).map(({ op }) => ('amount' in op ? op.amount : op.op)))).toEqual([[-20], []]);
  });
  const mord = (groupes: string[], traitsDe: string[] = [], type = 'melee') => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 7, { groups: groupes as never }), ennemi({ traits: traitsDe.map((id) => ({ id })) as never }, 8), loin()]);
    poserLesBlessures(lu(b, 'h'), { ...lu(b, 'h').wounds, current: lu(b, 'h').wounds.current - 20 });
    lancer(b, 'festin-des-damnes', { sur: ['h'], choix: 'accepter' });
    for (let i = 0; i < 2; i++) fireTriggers(b.getState, lu(b, 'h'), 'onHit', { victim: lu(b, 'e'), set: b.setState, attackType: type as never, woundsDealt: 6 });
    draineCascade(b.getState, 20);
    return b;
  };
  it('Festin des Damnés : les Blessures infligées au corps à corps le soignent, sans morsure ; un tir, non', () => {
    expect([blessuresPerdues(mord(['ogre']), 'h'), blessuresPerdues(mord(['ogre'], [], 'distance'), 'h')]).toEqual([8, 20]);
  });
  it.each([[['humain'], 95, 1], [['humain'], 5, 0], [['ogre'], 95, 0]] as const)('Festin des Damnés achevé, %j au dé %i : Sonné %i', (groupes, test, sonne) => {
    const b = mord([...groupes]);
    echoir(b, 'h', 'festin-des-damnes', test);
    expect(etats(b, 'h', 'sonne')).toEqual([sonne]);
  });
  it('Festin des Damnés : −30 contre la maladie d’un adversaire Infecté blessé, une seule fois', () => {
    const malus = (b: Banc) => effetsDe(lu(b, 'h'), 'festin-des-damnes').flatMap((e) => (e.passive ?? []).flatMap((o) => (o.op === 'testMod' ? [o.amount] : [])));
    expect([malus(mord(['humain'], ['infecte'])), malus(mord(['humain']))]).toEqual([[-30], []]);
  });
  it.each([[5, 0], [95, 1]] as const)('Festin des Damnés : qui veut résister passe une Résistance, dé %i', (test, soumis) => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 7), loin()]);
    b.setState({ cadence: 'manuel' } as never);
    lancer(b, 'festin-des-damnes', { sur: ['h'], choix: 'resister', test });
    expect(effetsDe(lu(b, 'h'), 'festin-des-damnes').length).toBe(soumis);
  });
  it('Goûtemort dit de quoi et quand le mort est mort', () => {
    const b = ouvrir('4e', [mage(), ennemi({ dead: true, wounds: { ...blessuresDeBase(10), current: 0 }, deces: { le: 700, cause: { quoi: 'coup' } } as never }), loin()]);
    lancer(b, 'goutemort', { sur: ['e'] });
    expect(dites(b)).toMatch(/mort/);
  });
  it('La Gueule disparue emporte un morceau de qui y est encore', () => {
    for (const [libre, critiques] of [[false, 1], [true, 0]] as const) {
      const b = ouvrir('4e', [mage(), ennemi(), loin()]);
      lancer(b, 'la-gueule', { sur: ['e'], test: 95 });
      expect([blessuresPerdues(b, 'e'), etats(b, 'e', 'empetre')]).toEqual([7, [3]]);
      if (libre) projeterLesEtats(lu(b, 'e'), []);
      echoir(b, 'e', 'la-gueule', 50);
      expect(lu(b, 'e').criticalWounds ?? 0).toBe(critiques);
    }
  });
});

describe('Tempête de Magie (VDM 85 l.84 ; HEPG 42 l.71)', () => {
  const FOCALISE = { skills: [{ id: 'focalisation', spec: 'cieux', characteristic: 'force-mentale', advances: 30 }], talents: [...INVOCATION as never[], { talentId: 'magie-des-arcanes', spec: 'cieux', times: 1 }] } as never;
  const sousLaTempete = (...phenomenes: string[]) => {
    const b = ouvrir('4e', [mage(FOCALISE), ennemi(), loin()], { magie: { phenomena: phenomenes.map((id) => ({ id })) } } as never);
    b.setState({ enSceneDepuis: 0, catalogue: catalogueDuBanc({ ...SANS_DEROUTE, 'magie-vdm-environnementale': true }) });
    return b;
  };
  /** Le Round finit, le Flux tiré à `flux`, le Test de Focalisation à `test`, `choix` au choix du Flux : les étapes jouées. */
  const round = (b: Banc, flux: number, test = 99, choix?: string): string[] => {
    b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
    advanceTurn(b.getState, b.setState);
    const etapes = draineCascade(b.getState, 40, (e) => (e.table ? flux : e.target != null ? test : undefined), (e) => (e.kind === 'fluxChoisi' ? choix : undefined));
    if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
    return etapes.filter((k) => k.startsWith('flux'));
  };
  const critique = (b: Banc, id: string, success = true) => evaluateCasting(lu(b, 'mage'), sort(b, id), { ...jet(success ? 6 : -1), success: verdictFixe(success), roll: success ? 42 : 87, isDouble: false } as never, false, magieDuLieu(b.getState(), lu(b, 'mage')), [], cat(b)).isCritical;

  it('le Flux du Round rend critique tout Sort réussi de son Domaine, et lui seul', () => {
    const b = sousLaTempete('tempete-de-magie');
    expect(critique(b, 'bouclier-ceruleen')).toBe(false);
    expect(round(b, 4)).toEqual(['fluxMagique']);
    expect([critique(b, 'bouclier-ceruleen'), critique(b, 'bouclier-ceruleen', false), critique(b, 'cauteriser')]).toEqual([true, false, false]);
    round(b, 3);
    expect(critique(b, 'bouclier-ceruleen')).toBe(false);
    b.setState((s) => ({ scene: { ...s.scene!, magie: undefined } }));
    expect([round(b, 4), b.getState().battle!.fluxMagique]).toEqual([[], undefined]);
  });

  it('qui tient un appui arcanique choisit le Flux au Test réussi ; Blocage le lui retire', () => {
    const b = sousLaTempete('tempete-de-magie', 'jonction-saturee');
    expect([round(b, 3, 99), b.getState().battle!.fluxMagique]).toEqual([['fluxMagique', 'fluxControle'], 3]);
    expect([round(b, 3, 1), b.getState().battle!.fluxMagique]).toEqual([['fluxMagique', 'fluxControle', 'fluxChoisi'], 4]);
    expect([round(b, 3, 1, '8'), b.getState().battle!.fluxMagique]).toEqual([['fluxMagique', 'fluxControle', 'fluxChoisi'], 8]);
    lancer(b, 'blocage', { sur: ['e'], options: ['spells:blocage:dr-9'] });
    expect([round(b, 3, 1), b.getState().battle!.fluxMagique]).toEqual([['fluxMagique'], 3]);
  });
});

describe('Le reste', () => {
  it('Œil de la bête donne la Vision nocturne, ou double celle qu’on a', () => {
    const portee = (plus: Partial<Combatant>) => {
      const b = ouvrir('4e', [mage(plus), loin()]);
      const mesure = () => spectateurDe({ ...emptyScene('nuit'), metresPerTile: 2 }, 0, [lu(b, 'mage')], { x: 1, y: 1, z: 0 }, cat(b)).darkTiles;
      const avant = mesure();
      lancer(b, 'oeil-de-la-bete');
      return [avant, mesure()];
    };
    const [nu, doue] = [portee({}), portee({ talents: [...INVOCATION as never as object[], { talentId: 'vision-nocturne', times: 1 }] as never })];
    expect([nu[0], nu[1] > 0, doue[1] === 2 * doue[0] && doue[0] > 0]).toEqual([0, true, true]);
  });
  const filtre = (b: Banc) => (sort(b, 'invitation-de-vanhel-a-la-danse-macabre').target as { affects: Condition }).affects;
  it.each(['squelette', 'zombie'] as const)('Invitation de Vanhel : chaque mort, et lui seul, se relève, %s, au camp du lanceur, corrompu d’un point par 100 mètres (AU2 05 l.203)', (id) => {
    const mort = (x: string, ou: number, plus: object = {}) => pion(x, 'ennemis', ou, { dead: true, deces: { genre: 'maladie' }, groups: ['vivant'], wounds: { ...blessuresDeBase(10), current: 0 }, ...plus } as never);
    const joue = (tranches: number) => {
      const b = ouvrir('4e', [mage(), mort('a', 8), mort('b', 12), loin()]);
      const vivant = (id: string, plus: object) => evalCondition(filtre(b), combatConditionCtx({ ...lu(b, 'a'), id, ...plus } as Combatant, { caster: lu(b, 'mage'), catalogue: cat(b) }), cat(b));
      lancer(b, 'invitation-de-vanhel-a-la-danse-macabre', { sur: ['a', 'b'], choix: id, options: Array(tranches).fill('spells:invitation-de-vanhel-a-la-danse-macabre:rayon') });
      const leves = b.getState().battle!.combatants.filter((c) => c.creatureId === id);
      return [vivant('tombe', { dead: false, deces: undefined }), leves.length, leves.map((c) => campOf(c)), corruptionDe(b, 'mage')];
    };
    expect([joue(0), joue(3)]).toEqual([[false, 2, ['groupe', 'groupe'], 1], [false, 2, ['groupe', 'groupe'], 4]]);
  });
  it('Joie de Halétha : le couple qui consent conçoit, une grossesse', () => {
    const b = ouvrir('5e', [mage({ species: 'humains-reiklander', appearance: { sex: 'M' } as never }), pion('h', 'groupe', 6, { species: 'humains-reiklander', appearance: { sex: 'F' } as never })], {}, false);
    b.setState({ cadence: 'manuel' } as never);
    lancer(b, 'haletha-s-joy', { sur: ['mage', 'h'], choix: 'oui' });
    expect(['mage', 'h'].map((x) => lu(b, x).enfants?.length ?? 0)).toEqual([1, 1]);
  });
  it('Œil du Berger dit où est la créature, au bout de dix minutes moins le Bonus d’Initiative (CRB 072 l.73)', () => {
    const b = ouvrir('5e', [mage({ characteristics: { initiative: 40 } as never }), ennemi({}, 9), loin()]);
    lancer(b, 'shepherd-s-eye', { sur: ['e'] });
    b.getState().avancerLeTemps(5);
    expect(dites(b)).not.toContain('Direction');
    b.getState().avancerLeTemps(1);
    expect(dites(b)).toContain('Direction d’e : Est');
  });
});

describe('Ce que chaque Sort demande à sa cible', () => {
  it.each([[[], true], [[{ id: 'magique' }], false]] as const)('Arme enchantée sur une dague de qualités %j : enchantée %s (LDB 48 l.409)', (qualities, enchantee) => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6, { items: [{ ...objet('dague'), equipped: true, qualities }] as never }), loin()]);
    lancer(b, 'arme-enchantee', { sur: ['h'] });
    expect(lu(b, 'h').weapons.some((w) => resolveQualities(w, cat(b)).some((q) => q.id === 'incassable'))).toBe(enchantee);
  });
  it('Pied de Gork : la victime esquive à −10 (TT 11)', () => {
    const b = ouvrir('4e', [mage(), ennemi(), loin()]);
    lancer(b, 'pied-de-gork', { sur: ['e'], centre: { x: 7, y: 5 }, test: 50 });
    const { journal, battle } = b.getState();
    const jets = [...journal, ...battle!.log.map((e) => e.entree)].flatMap((e) => (e.sorte === 'jet' ? [e.camp] : []));
    expect(jets).toMatchObject([{ sujet: { teste: { skill: { id: 'esquive' } }, difficulte: 'complexe' } }]);
  });
  it.each([['sans venin', undefined, 'intermediaire'], ['au venin facile', 'facile', 'complexe']] as const)('Don du Dieu-Araignée : un gobelin des forêts %s empoisonne (Trait %s), Résistance %s (TT 11)', (_, arg, difficulte) => {
    const b = ouvrir('4e', [mage(), pion('g', 'groupe', 6, { groups: ['gobelins-des-forets'] as never, traits: (arg ? [{ id: 'venin', arg }] : []) as never }), loin()]);
    lancer(b, 'don-du-dieu-araignee', { sur: ['g'], centre: { x: 6, y: 5 } });
    const venins = effectSourcesOf(lu(b, 'g'), () => undefined, undefined, cat(b)).filter((s) => s.key === 'trait:venin').map((s) => ['facile', 'intermediaire', 'complexe'].filter((d) => JSON.stringify(s.effects).includes(`"${d}"`)));
    expect(venins).toEqual([[difficulte]]);
  });
});
