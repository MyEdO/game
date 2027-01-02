/**
 * LES SORTS DE LA MAGIE NATURELLE, DE LA SORCELLERIE, DU CHAOS ET DES SKAVENS, joués par la porte du jeu : chacun fait ce que son livre annonce.
 * RM 48 ; EDOC 085-106 ; LRCC 23 ; HEPG 37
 */
import { relanceGratuite } from '../engine/activeFlags';
import { toursImposes } from '../engine/tourImpose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JEU_DE_TEST_5E, SANS_DEROUTE, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import { runFlow } from './effets/effets';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { menerLeCouple } from './combat/crochets';
import { advanceTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyMiscast } from './combat/contrecoupDuSort';
import { castTargetBlock, refusDIncanter } from './combat/incantation';
import { effectiveSpellOf } from './combat/surincantation';
import { etatDeTourNeuf } from './combat/tour';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { avecLaPosition } from './compagnies';
import { type Scene } from './monde/scene';
import { testFlow } from './monde/flow';
import { discTiles } from './monde/zones';
import { fireTriggers } from './declenchement';
import { carteEcrite } from './worldMap';
import { effectiveChar, poserLesBlessures } from '../engine/characteristics';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { absentDuMonde, projeterLesEtats, removeActiveEffects } from '../engine/conditions';
import { canTakeAction } from '../engine/porteeDUnTest';
import { stacks } from '../engine/pionsDEtat';
import { EMPTY_FLOW } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';

import { durationClockMinutes, niSansFocalisation, type CastResult } from '../engine/magic';
import { evaluateMissile } from '../engine/testDeMagie';
import { bourseBrass, setBourseBrass } from '../engine/bourse';
import { gestesDesEffets } from '../engine/gesteOffert';
import { passifsSubis } from '../engine/trauma';
import { sortsAOublier } from '../engine/sortsDuPnj';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { drFixe } from '../engine/tests.testkit';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import type { Combatant, ItemInstance } from '../engine/types';
import { campOf } from '../engine/relations';
import { texteAuJournal } from '../hote/journal';
import { PASSE } from './laissezPasser.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { fermeturesDuFlux } from './verbesOuverts';
import { emptyScene } from './monde/sceneNeuve';
import { enTexte } from '../lib/enTexte';
import { naitreLaTouche } from '../engine/modeDeCombat';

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
interface Lancer { sur?: string[]; choix?: string; centre?: { x: number; y: number }; rayon?: number; dr?: number; objet?: string; de?: number; test?: number; critique?: boolean }
/** `mage` lance `id`, réussi à `dr` DR, et joue ses étapes, les dés de Test à `test`, les autres à `de`. */
function lancer(b: Banc, id: string, { sur = ['mage'], choix, centre, rayon = 2, dr = 0, objet: uid, de, test, critique = false }: Lancer = {}): void {
  const auteur = lu(b, 'mage');
  const spell = effectiveSpellOf({ spellId: id, effetAuChoix: choix } as Parameters<typeof effectiveSpellOf>[0], auteur, cat(b))!;
  const cibles = sur.map((x) => lu(b, x));
  const jouer = () => applyCast(b.getState, b.setState, PASSE, auteur, cibles, spell, { ...jet(dr), isCritical: critique }, false, undefined, {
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
/** Le geste que `id` offre au mage. */
function jouerLeGeste(b: Banc, id: string, cible?: string): void {
  if (b.getState().battle) donnerUnTourNeuf(b, 'mage');
  b.getState().jouerLeGesteOffert('mage', `spells/${id}`, cible as never);
  draineCascade(b.getState, 20);
}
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
  draineCascade(b.getState, 40, (e) => (e.target != null && e.kind !== 'adverseDuTestOppose' ? test : undefined));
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

/** La relance du jet de `flux` s'offre-t-elle à sa fenêtre ? */
const relanceOuverte = (b: Banc, etape: string) => fermeturesDuFlux(b.getState(), 'cascade', etape).relancer === null;
const carac = (c: Partial<Record<string, number>>) => ({ characteristics: c as never });
const ennemi = (plus: Partial<Combatant> = {}, x = 7) => pion('e', 'ennemis', x, plus);
const blessuresPerdues = (b: Banc, id: string) => lu(b, id).wounds!.max - lu(b, id).wounds!.current;
const corruptionDe = (b: Banc, id: string) => lu(b, id).corruption ?? 0;
const etats = (b: Banc, id: string, ...ids: string[]) => ids.map((e) => stacks(lu(b, id), e as never, cat(b)));
const traits = (b: Banc, id: string) => (lu(b, id).traits ?? []).map((t) => t.id);
/** L'horloge avance de `heures`, les dés de Test à `test`. */
const passer = (b: Banc, heures: number, test: number, de = 5): void => {
  lesDesA(de, test, () => b.getState().avancerLHorloge(heures * 60));
  draineCascade(b.getState, 200, (e) => (e.target != null ? test : de));
};

describe('Magie naturelle (RM 48)', () => {
  it('Quête de l’entrave : un Test étendu d’Orientation, une heure par Test, mène à l’entrave', () => {
    const b = ouvrir('4e', [mage({ ...carac({ initiative: 95, 'force-mentale': 90 }) })], {}, false);
    b.setState({ cadence: 'auto' } as never);
    lancer(b, 'quete-de-l-entrave', { de: 1 });
    const debut = b.getState().gameTime;
    lesDesA(5, 5, () => jouerLeGeste(b, 'quete-de-l-entrave'));
    expect([b.getState().gameTime - debut, /ne révèle rien/.test(dites(b)), gestesDesEffets(lu(b, 'mage')).length]).toEqual([60, true, 0]);
    lancer(b, 'quete-de-l-entrave', { de: 6 });
    lesDesA(5, 5, () => jouerLeGeste(b, 'quete-de-l-entrave'));
    expect(gestesDesEffets(lu(b, 'mage')).length).toBe(1);
  });
  it('Fléau des esprits, étalé sur un seuil : l’esprit y passe un Test de Force Mentale Difficile, un vivant entre', () => {
    const b = ouvrir('4e', [mage(), ennemi()]);
    lancer(b, 'fleau-des-esprits', { choix: 'seuil' });
    const z = b.getState().battle!.zones!.slice(-1)[0];
    expect([b.getState().battle!.zones!.length, z.barriere, z.tiles.some((t) => t.x === 5 && t.y === 5)]).toEqual([1, { test: { characteristic: 'force-mentale', difficulty: 'difficile' } }, true]);
    expect(effetsDe(lu(b, 'mage'), 'fleau-des-esprits')).toEqual([]);
  });
  it('Flambée éclaire à dix mètres', () => {
    const b = ouvrir('4e', [mage()], {}, false);
    lancer(b, 'flambee', { centre: { x: 5, y: 5 } });
    expect(b.getState().scene!.zonesPosees!).toMatchObject([{ lumiere: { radiusM: 10, tone: 'flamme' } }]);
  });
  it('Charme de malheur perce la bourse, 1d10 sous par jour', () => {
    const b = ouvrir('4e', [mage()], {}, false);
    setBourseBrass(lu(b, 'mage'), 100, idsDeTest, cat(b));
    lancer(b, 'charme-de-malheur');
    passer(b, 24, 50);
    expect(bourseBrass(lu(b, 'mage'))).toBe(95);
  });
  it('Pacte des dieux : la Pie-grièche prend une Blessure, Brück une pistole au bord de l’eau, Morock dit les morts', () => {
    const b = ouvrir('4e', [mage()], {}, false);
    setBourseBrass(lu(b, 'mage'), 100, idsDeTest, cat(b));
    lancer(b, 'pacte-des-dieux', { choix: 'pie-grieche' });
    expect([blessuresPerdues(b, 'mage'), bourseBrass(lu(b, 'mage'))]).toEqual([1, 100]);
    lancer(b, 'pacte-des-dieux', { choix: 'bruck' });
    expect([blessuresPerdues(b, 'mage'), bourseBrass(lu(b, 'mage'))]).toEqual([1, 100]);
    auSite(b, 'riviere');
    lancer(b, 'pacte-des-dieux', { choix: 'bruck' });
    expect([blessuresPerdues(b, 'mage'), bourseBrass(lu(b, 'mage'))]).toEqual([1, 88]);
    auSite(b, 'cimetiere');
    lancer(b, 'pacte-des-dieux', { choix: 'morock' });
    expect(dites(b)).toContain('Aucun mort à 40 m au plus.');
  });
  it('Pacte des dieux : une grande tâche coûte bien plus, et rapporte plus (RM 48 l.199)', () => {
    const b = ouvrir('4e', [mage()], {}, false);
    setBourseBrass(lu(b, 'mage'), 300, idsDeTest, cat(b));
    lancer(b, 'pacte-des-dieux', { choix: 'pie-grieche-grande', de: 6 });
    auSite(b, 'riviere');
    lancer(b, 'pacte-des-dieux', { choix: 'bruck-grande' });
    auSite(b, 'cimetiere');
    lancer(b, 'pacte-des-dieux', { choix: 'morock-grande' });
    expect([blessuresPerdues(b, 'mage'), bourseBrass(lu(b, 'mage')), dites(b).includes('Aucun mort à 80 m au plus.'), /Exposition Mineure/.test(dites(b))]).toEqual([6, 60, true, true]);
  });
});

describe('Sorcellerie (RM 48)', () => {
  it('Aimant de sang exige le sang d’une cible blessée, et dit sa direction au lancement puis à volonté', () => {
    const b = ouvrir('4e', [mage(), ennemi({}, 9)]);
    expect(refus(b, 'aimant-de-sang', 'e')).toBeDefined();
    poserLesBlessures(lu(b, 'e'), { ...lu(b, 'e').wounds, current: lu(b, 'e').wounds.current - 1 });
    expect(refus(b, 'aimant-de-sang', 'e')).not.toBe('conditionNonRemplie');
    lancer(b, 'aimant-de-sang', { sur: ['e'] });
    const vues = () => dites(b).split('\n').filter((l) => l.startsWith('Direction d’e : Est')).length;
    const n = vues();
    jouerLeGeste(b, 'aimant-de-sang', 'e');
    expect([n, vues()]).toEqual([1, 2]);
  });
  it('Abîme du miroir garde qui le franchit, éprouvé chaque jour, son reflet le disant vivant, jusqu’à la seconde incantation (RM 48 l.343)', () => {
    for (const [test, mort] of [[10, false], [95, true]] as const) {
      const b = ouvrir('4e', [mage(), pion('h', 'groupe', 11), loin()]);
      lancer(b, 'abime-du-miroir', { sur: [], centre: { x: 8, y: 5 }, rayon: 1 });
      donnerUnTourNeuf(b, 'h');
      menerLeCouple(b.getState, b.setState, lu(b, 'h'), [{ x: 11, y: 5 }, { x: 10, y: 5 }, { x: 9, y: 5 }], [{ x: 10, y: 5 }, { x: 9, y: 5 }]);
      draineCascade(b.getState, 40);
      expect(absentDuMonde(lu(b, 'h'))).toBe(true);
      passer(b, 24, test);
      expect([!!lu(b, 'h').dead, JSON.stringify([...b.getState().journal, ...b.getState().battle!.log]).includes('"quoi":"sante"')]).toEqual([mort, !mort]);
      if (mort) continue;
      lancer(b, 'abime-du-miroir', { sur: [], centre: { x: 15, y: 5 }, rayon: 1 });
      expect([absentDuMonde(lu(b, 'h')), effetsDe(lu(b, 'h'), 'abime-du-miroir').length]).toEqual([false, 0]);
    }
  });
  it('Lien du pacte : la cible consent ou refuse ; qui frappe l’autre lié prend le Trait Pacte rompu', () => {
    for (const [choix, attendu] of [['non', false], ['oui', true]] as const) {
      const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6), loin()]);
      b.setState({ cadence: 'manuel' } as never);
      lancer(b, 'lien-du-pacte', { sur: ['h'], choix });
      fireTriggers(b.getState, lu(b, 'mage'), 'onAttacked', { victim: lu(b, 'h'), set: b.setState });
      draineCascade(b.getState, 20);
      expect([traits(b, 'h').includes('pacte-rompu'), traits(b, 'mage').includes('pacte-rompu')]).toEqual([attendu, false]);
    }
  });
  it('Chemin égaré fait errer tous ceux qui le suivent, hormis le lanceur', () => {
    const b = ouvrir('4e', [mage(), ennemi(), pion('hors', 'groupe', 25)]);
    lancer(b, 'chemin-egare', { sur: [], centre: { x: 5, y: 5 }, rayon: 4 });
    expect(['mage', 'e', 'hors'].map((id) => toursImposes(lu(b, id), cat(b)).map((t) => t.op.geste))).toEqual([[], ['errer'], []]);
  });
});

describe('Magie du Chaos (EDOC 085-106)', () => {
  it.each([
    ['la cible perd de deux DR : un démon l’habite', 90, 5, 40, [true, 'groupe', false]],
    ['la cible gagne : l’âme du lanceur est arrachée', 5, 90, 40, [false, 'ennemis', true]],
  ] as const)('Esclave des Ténèbres : %s', (_, fmMage, fmCible, test, attendu) => {
    const b = ouvrir('4e', [mage(carac({ 'force-mentale': fmMage })), pion('h', 'groupe', 9), ennemi(carac({ 'force-mentale': fmCible })), loin()]);
    lancer(b, 'esclave-des-tenebres', { sur: ['e'], test });
    expect([traits(b, 'e').includes('demoniaque'), campOf(lu(b, 'e')), !!lu(b, 'mage').dead]).toEqual(attendu);
  });
  it('Obsession, une fois par Domaine : une Maladresse l’emporte, et la fin du Sort corrompt', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 7)], {}, false);
    lancer(b, 'obsession', { sur: ['h'], dr: 2 });
    expect(refus(b, 'obsession', 'h')).toBe('sortDejaActif');
    passer(b, 1, 60);
    expect(canTakeAction(lu(b, 'h'), cat(b))).toBe(true);
    passer(b, 1, 99, 10);
    expect(canTakeAction(lu(b, 'h'), cat(b))).toBe(false);
    passer(b, 8, 10);
    expect(canTakeAction(lu(b, 'h'), cat(b))).toBe(true);
    passer(b, 48, 90);
    expect([effetsDe(lu(b, 'h'), 'obsession').length, corruptionDe(b, 'h')]).toEqual([0, 1]);
  });
  it.each(['4e', '5e'] as const)('Pouvoir du Chaos (%s) : NI de moitié et +20 à l’incantation dans la zone, Corruption à la fin du Round', (coeur) => {
    const b = ouvrir(coeur, [mage(), ennemi({}, 20)]);
    const ni = () => niSansFocalisation(sort(b, 'malefoudre') as never, lu(b, 'mage'), {} as never, cat(b));
    const avant = ni();
    lancer(b, 'pouvoir-du-chaos', { sur: [], centre: { x: 5, y: 5 } });
    expect([avant, ni()]).toEqual([7, 4]);
    finDuRound(b, 95);
    expect([corruptionDe(b, 'mage'), corruptionDe(b, 'e')]).toEqual([1, 0]);
  });
  it.each(['4e', '5e'] as const)('Pouvoir du Chaos (%s) : le même dé y incante à deux DR de plus que dehors (EDOC 103 l.131)', (coeur) => {
    const dr = (zone: boolean) => {
      const b = ouvrir(coeur, [mage({ spells: ['flechette'], skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }] } as never), ennemi({}, 9)]);
      if (zone) lancer(b, 'pouvoir-du-chaos', { sur: [], centre: { x: 5, y: 5 } });
      b.setState({ cadence: 'manuel' } as never);
      donnerUnTourNeuf(b, 'mage');
      b.getState().incanterLeSort('mage', 'flechette');
      cliquerSurLeCombattant(b.getState, 'e', { confirm: true });
      jeterLIncantation(b.getState());
      b.getState().jetImposerLeResultat('cascade', 23, idDeLIncantation(b.getState()));
      return Number(incantationEnCours(b.getState())!.result!.sl);
    };
    expect(dr(true) - dr(false)).toBe(2);
  });
  it.each([
    ['réussite', 10, 0, [0, 0, 0]], ['échec', 60, 0, [1, 0, 0]], ['Maladresse', 99, 0, [1, 1, 1]], ['Maladresse, un Point de Détermination', 99, 1, [1, 0, 1]],
  ] as const)('Éclair du changement, %s', (_, test, resolve, attendu) => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 9, { species: 'humains-reiklander', resolve }), loin()]);
    lancer(b, 'eclair-du-changement', { sur: ['h'], test, choix: resolve ? 'resister' : 'muter' });
    const h = lu(b, 'h');
    expect([corruptionDe(b, 'h'), h.mutations?.length ?? 0, h.talents.filter((t) => t.talentId === 'magie-du-chaos').length]).toEqual(attendu);
  });
  it('Flammes vacillantes : vivants et démons relancent chaque Test, au prix d’une Corruption, sauf la marque de Tzeentch', () => {
    const marque = { traits: [{ id: 'marque-de-tzeentch' }] } as never as Partial<Combatant>;
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 7), pion('m', 'groupe', 8, marque), pion('hors', 'groupe', 28)]);
    lancer(b, 'flammes-vacillantes-du-capricieux-destin', { sur: ['h', 'm'], centre: { x: 6, y: 5 }, rayon: 5 });
    expect(['h', 'm', 'hors'].map((id) => !!(relanceGratuite(lu(b, id), undefined, true, undefined) !== undefined))).toEqual([true, true, false]);
  });
  it.each([[[], 95, [1, true, false]], [[], 5, [0, true, false]], [['marque-de-tzeentch'], 95, [0, false, false]]] as const)('Flammes vacillantes : relancer coûte à qui porte %j un Test de Résistance au dé %i, qui ne se relance pas (EDOC 104 l.90)', (traits, de, attendu) => {
    const b = ouvrir('4e', [mage({ fortune: 0, traits: traits.map((id) => ({ id })) } as never)], {}, false);
    b.setState({ cadence: 'manuel' } as never);
    lancer(b, 'flammes-vacillantes-du-capricieux-destin', { centre: { x: 5, y: 5 }, rayon: 5 });
    runFlow(b.getState, b.setState, testFlow({ skill: { id: 'calme' }, difficulty: 'intermediaire', drRequis: 0, noSupport: true }, EMPTY_FLOW, EMPTY_FLOW));
    const test = idDuTest(b.getState());
    imposerLesD100(95);
    b.getState().jetLancer('cascade', test);
    expect(relanceOuverte(b, test)).toBe(true);
    b.getState().jetRelancer('cascade', test);
    b.getState().jetValider('cascade');
    const cout = b.getState().pendingCascade?.participants.find((p) => p.kind === 'testDeclenche');
    if (cout) { imposerLesD100(de); b.getState().jetLancer('cascade', cout.id); }
    const relance = !!cout && relanceOuverte(b, cout.id);
    if (cout) b.getState().jetValider('cascade');
    expect([corruptionDe(b, 'mage'), !!cout, relance]).toEqual(attendu);
  });
  it('La Main Pourpre dure une heure par DR, une au moins', () => {
    const b = ouvrir('4e', [mage()]);
    lancer(b, 'la-main-pourpre', { dr: 1 });
    expect(lu(b, 'mage').activeEffects?.some((e) => e.effectId === 'paumes-violettes')).toBe(true);
    expect([0, 3].map((dr) => durationClockMinutes(sort(b, 'la-main-pourpre').duration, lu(b, 'mage'), 0, dr, cat(b)))).toEqual([60, 180]);
  });
  it('Malédiction de Tzeentch : un Sort au hasard manque à la cible, un jour par DR', () => {
    const b = ouvrir('4e', [mage(carac({ 'force-mentale': 90 })), pion('h', 'groupe', 7, { spells: ['alerte', 'feux-follets'], characteristics: { 'force-mentale': 20 } as never })], {}, false);
    lancer(b, 'malediction-de-tzeentch', { sur: ['h'], test: 45 });
    expect([sortsAOublier(lu(b, 'h'), cat(b)).length, /pendant 7 jours/.test(dites(b))]).toEqual([1, true]);
    passer(b, 7 * 24, 50);
    expect(sortsAOublier(lu(b, 'h'), cat(b)).length).toBe(2);
  });
  it('Avantage de Tzeentch : un Sort que le lanceur ignore s’ouvre ; sa seule Incantation imparfaite le reprend, et le don avec lui (EDOC 104 l.25-27)', () => {
    const joue = (rate: string) => {
      const b = ouvrir('4e', [mage({ spells: ['avantage-de-tzeentch'] })], {}, false);
      lancer(b, 'avantage-de-tzeentch', { choix: 'illuminer' });
      const ouvert = lu(b, 'mage').activeEffects?.flatMap((e) => e.sortOuvert?.spell ?? []);
      applyMiscast(b.getState, b.setState, lu(b, 'mage'), 'mineure', { sort: rate });
      draineCascade(b.getState, 40);
      return [ouvert, lu(b, 'mage').activeEffects?.some((e) => e.sortOuvert) ?? false, lu(b, 'mage').spells];
    };
    expect([joue('alerte'), joue('illuminer')]).toEqual([[['illuminer'], true, ['avantage-de-tzeentch']], [['illuminer'], false, []]]);
  });
  it('Maître du Destin : l’échec corrompt d’un Point par DR négatif, et le Sort ne se relance pas tant qu’il dure', () => {
    const b = ouvrir('4e', [mage()], {}, false);
    applyCast(b.getState, b.setState, PASSE, lu(b, 'mage'), [lu(b, 'mage')], sort(b, 'maitre-du-destin') as never, { ...jet(-3), cast: false }, false, undefined, {}); draineCascade(b.getState, 20);
    expect(corruptionDe(b, 'mage')).toBe(3);
    lancer(b, 'maitre-du-destin', { dr: 2 });
    expect(refus(b, 'maitre-du-destin')).toBe('sortDejaActif');
  });
  it('Parole de Tzeentch : Sonné de 1 + l’écart ; Maladresse, Inconscient et corrompu ; les États partis, un Test de Résistance', () => {
    const b = ouvrir('4e', [mage(carac({ intelligence: 80 })), pion('h', 'groupe', 7, carac({ intelligence: 30, endurance: 40 })), loin()]);
    lancer(b, 'parole-de-tzeentch', { sur: ['h'], test: 50 });
    expect([etats(b, 'h', 'sonne', 'inconscient'), corruptionDe(b, 'h')]).toEqual([[6, 0], 0]);
    projeterLesEtats(lu(b, 'h'), []);
    finDuRound(b, 85);
    expect([corruptionDe(b, 'h'), effetsDe(lu(b, 'h'), 'parole-de-tzeentch').length]).toEqual([1, 0]);
    const m = ouvrir('4e', [mage(carac({ intelligence: 80 })), pion('h', 'groupe', 7, carac({ intelligence: 30 })), loin()]);
    lancer(m, 'parole-de-tzeentch', { sur: ['h'], test: 99 });
    expect([etats(m, 'h', 'inconscient'), corruptionDe(m, 'h')]).toEqual([[1], 1]);
  });
  it.each([['échec', 85, [1, 0, 0]], ['Maladresse', 99, [0, 0, 1]], ['réussite', 5, [0, 0, 0]]] as const)('Parole de Tzeentch sur un adversaire que nul ne tient, %s : le Test se joue à la fin du Round', (_, de, attendu) => {
    const b = ouvrir('4e', [mage(carac({ intelligence: 80 })), ennemi(carac({ intelligence: 30, endurance: 40 }), 7), loin()]);
    lancer(b, 'parole-de-tzeentch', { sur: ['e'], test: 50 });
    projeterLesEtats(lu(b, 'e'), []);
    lesDesA(5, de, () => finDuRound(b));
    expect([corruptionDe(b, 'e'), ...['parole-de-tzeentch', 'sans-ambition-courte'].map((id) => (lu(b, 'e').activeEffects ?? []).filter((x) => (x.effectId ?? x.sourceSpellId) === id).length)]).toEqual(attendu);
  });
  it('la Peur de Corne d’Andar nomme sa source : la fin du Round joue son Test de Calme', () => {
    const b = ouvrir('4e', [mage(), ennemi(), loin()]);
    lancer(b, 'corne-d-andar', { sur: ['e'], test: 95 });
    const peur = () => lu(b, 'e').psychState?.filter((p) => p.type === 'peur').map((p) => [p.indice, p.sourceId, p.lastTestRound]);
    expect(peur()).toEqual([[1, 'mage', undefined]]);
    finDuRound(b, 95);
    expect(peur()).toEqual([[1, 'mage', 1]]);
  });
  it('Parole de Tzeentch hors combat : les États partis, un seul Test de Résistance, au premier Round qui passe', () => {
    const b = ouvrir('4e', [mage(carac({ intelligence: 80 })), pion('h', 'groupe', 7, carac({ intelligence: 30, endurance: 40 }))], {}, false);
    lancer(b, 'parole-de-tzeentch', { sur: ['h'], test: 50 });
    projeterLesEtats(lu(b, 'h'), []);
    lesDesA(5, 85, () => b.getState().avancerLeTemps(60));
    draineCascade(b.getState, 40, (e) => (e.target != null ? 85 : undefined));
    expect([corruptionDe(b, 'h'), effetsDe(lu(b, 'h'), 'parole-de-tzeentch').length]).toEqual([1, 0]);
  });
  it('Percevoir l’écheveau dit la Motivation et l’intention d’une cible en vue', () => {
    const b = ouvrir('4e', [mage(), ennemi({}, 25)]);
    lancer(b, 'percevoir-l-echeveau', { sur: ['e'] });
    expect([/veut votre perte/.test(dites(b)), /pousse e /.test(dites(b))]).toEqual([true, true]);
  });
  it('Percevoir l’écheveau dit l’Ambition que la cible poursuit (EDOC 104 l.157)', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 9), loin()]);
    const ambitions: Ambition[] = [{ id: 'dette', titre: 'Payer sa dette.', desc: 'Le récit.', sorte: { id: 'ambition-courte' }, etapes: [{ id: 'dette-payee', desc: 'Payer.', when: { kind: 'flag', expr: 'dette' } }] }];
    b.setState({ campaignNarratif: { ...b.getState().campaignNarratif, ambitions } as never, objectives: [{ id: 'dette-payee', titre: 'Payer.', desc: 'Payer.', porteur: { heros: 'h' } }] as never });
    lancer(b, 'percevoir-l-echeveau', { sur: ['h'] });
    expect(dites(b)).toContain('Ce que vise h : Payer sa dette.');
  });
  it('Transformation de Tzeentch : sa fin oppose Résistance à Langue (Magick), et corrompt d’un Point plus l’écart', () => {
    const b = ouvrir('4e', [mage({ skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 20 }] as never, ...carac({ intelligence: 80 }) }), pion('h', 'groupe', 7, carac({ endurance: 30 })), loin()]);
    lancer(b, 'transformation-de-tzeentch', { sur: ['h'] });
    expect(corruptionDe(b, 'h')).toBe(0);
    echoir(b, 'h', 'transformation-de-tzeentch', 50);
    expect(corruptionDe(b, 'h')).toBe(6);
  });
});

describe('Skavens (LRCC 23) et Hauts Elfes (HEPG 37)', () => {
  it('Armure des ténèbres : +20 en Discrétion dans la pénombre seulement', () => {
    const dr = (ambientLight: string) => { const b = ouvrir('4e', [mage()], { ambientLight } as never, false); b.setState({ cadence: 'manuel' } as never); lancer(b, 'armure-d-obscurite'); return Number(tester(b, 'discretion', 1)); };
    expect(dr('nuit') - dr('jour')).toBe(2);
  });
  it('Malevent hurlant : les tirs perdent 10 dedans et du dehors, les ennemis ne volent plus, les alliés tirent sans gêne', () => {
    const b = ouvrir('4e', [mage(), pion('a', 'groupe', 6), ennemi({}, 8), pion('dehors', 'ennemis', 27)]);
    lancer(b, 'rafale-hurlante', { sur: [], centre: { x: 5, y: 5 }, rayon: 6 });
    const passifs = (id: string) => passifsSubis(lu(b, id), cat(b)).flatMap(({ op }) => (op.op === 'tantQue' ? [] : [op.op === 'restriction' ? 'vol' : 'amount' in op ? `${op.op} ${enTexte(op.amount)}` : op.op]));
    expect(['mage', 'a', 'e', 'dehors'].map(passifs)).toEqual([['incomingAttackMod -10'], ['incomingAttackMod -10'], ['testMod -10', 'vol'], []]);
  });
  it('Faveur du Rat Cornu donne un Point de Chance et ne se reprend pas avant treize heures', () => {
    const b = ouvrir('4e', [mage({ fortune: 0 })], {}, false);
    lancer(b, 'faveur-du-rat-cornu');
    expect(lu(b, 'mage').fortune).toBe(1);
    expect(refus(b, 'faveur-du-rat-cornu')).toBe('sortDejaActif');
    b.getState().avancerLHorloge(13 * 60);
    expect(refus(b, 'faveur-du-rat-cornu')).toBeUndefined();
  });
  it('Malefoudre ajoute les PA de métal, et l’Incantation Critique brûle le lanceur', () => {
    const perte = (items: string[]) => {
      const b = ouvrir('4e', [mage(), ennemi({ items: items.map((i) => ({ ...objet(i), equipped: true })) as never }), loin()]);
      return (evaluateMissile(lu(b, 'mage'), lu(b, 'e'), sort(b, 'malefoudre') as never, jet(0), 'corps', 0, cat(b)) as { woundsLost: number }).woundsLost;
    };
    expect(perte(['cotte-de-mailles']) - perte([])).toBe(2);
    const brulure = (critique: boolean) => { const b = ouvrir('4e', [mage(), ennemi(), loin()]); lancer(b, 'malefoudre', { sur: ['e'], critique }); return blessuresPerdues(b, 'mage'); };
    expect([brulure(false), brulure(true)]).toEqual([0, 1]);
  });
  it('Maletempête frappe à la tête, et son lanceur la déplace', () => {
    const b = ouvrir('4e', [mage(), ennemi({ items: [{ ...objet('heaume'), equipped: true }] as never }, 15), loin()]);
    lancer(b, 'maletempete', { sur: [], centre: { x: 15, y: 5 } });
    finDuRound(b);
    const perdues = blessuresPerdues(b, 'e');
    expect(perdues).toBe(7);
    jouerLeGeste(b, 'maletempete');
    expect(b.getState().pendingZoneADeplacer).toEqual({ casterId: 'mage', spellId: 'maletempete' });
  });
  it('Flétrissement tue qui n’a plus d’Endurance ; un Point de Destin le garde à 1 d’Endurance et 0 Blessure', () => {
    for (const [fate, attendu] of [[0, [true]], [1, [false, 1, 0]]] as const) {
      const b = ouvrir('4e', [mage(), pion('h', 'groupe', 7, { fate, characteristics: { endurance: 4 } as never }), loin()]);
      lancer(b, 'fletrissement', { sur: ['h'], dr: 6, test: 90 });
      if (lu(b, 'h').mortEnSuspens) { checkBattleOver(b.getState, b.setState); b.getState().fenetreChoisir('destin', 'issue', 'survivre'); }
      const h = lu(b, 'h');
      expect(attendu.length === 1 ? [!!h.dead] : [!!h.dead, effectiveChar(h, 'endurance', cat(b)), h.wounds!.current]).toEqual(attendu);
    }
  });
  it('Pustule toxique : la percer coûte une Blessure et enduit l’arme', () => {
    const b = ouvrir('4e', [mage(), ennemi({}, 6)]);
    lancer(b, 'pustule-toxique');
    expect(blessuresPerdues(b, 'mage')).toBe(0);
    jouerLeGeste(b, 'pustule-toxique');
    expect([blessuresPerdues(b, 'mage'), gestesDesEffets(lu(b, 'mage')).length, effetsDe(lu(b, 'mage'), 'pustule-toxique')]).toEqual([1, 0, []]);
  });
  it.each([['ratée', 99, 0, 1 + 4], ['réussie', 1, 0, 1], ['ratée', 99, 3, 3 + 4]] as const)('Pustule toxique : l’arme enduite, Résistance %s (%i), un coup à %i Blessure en coûte %i (LRCC 23 l.359)', (_, de, woundsLost, attendu) => {
    const b = ouvrir('4e', [mage({ items: [objet('dague')], loadouts: [{ id: 's', main: 'dague' }], activeLoadoutId: 's' }), ennemi({}, 6), loin()]);
    const frapper = () => {
      const avant = blessuresPerdues(b, 'e');
      lesDesA(de, de, () => applyAttackResult(b.getState, b.setState, lu(b, 'mage'), lu(b, 'e'), lu(b, 'mage').weapons[0], naitreLaTouche({
        attackerRoll: 30, netSL: 1, location: 'corps', damage: woundsLost, woundsLost, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
      }, 'gardee'), { suite: { passe: PASSE } }));
      draineCascade(b.getState, 20, () => de);
      return [blessuresPerdues(b, 'e') - avant, /"resistance"[^}]*}},"difficulte":"(\w+)"/.exec(JSON.stringify(b.getState().battle!.log))?.[1]];
    };
    expect(frapper()[0], 'arme nue').toBe(woundsLost);
    lancer(b, 'pustule-toxique');
    jouerLeGeste(b, 'pustule-toxique');
    expect(frapper()).toEqual([attendu, 'difficile']);
  });
  it.each([['échec', 60, 3, 3], ['Maladresse', 99, 6, 7]] as const)('Éclair fracassant, %s', (_, test, aveugle, sonne) => {
    const b = ouvrir('4e', [mage(), ennemi()]);
    lancer(b, 'eclair-fracassant', { sur: ['e'], test });
    expect(etats(b, 'e', 'aveugle', 'sonne')).toEqual([aveugle, sonne]);
  });
  it.each([['un démon mineur', ['demoniaque'], true], ['un Spectre, Terreur', ['ethere', 'terreur'], false]] as const)('Bannissement mineur sur %s : %s', (_, ids, banni) => {
    const b = ouvrir('4e', [mage(carac({ 'force-mentale': 90 })), ennemi({ traits: ids.map((id) => ({ id })) as never, ...carac({ 'force-mentale': 5 }) }), loin()]);
    lancer(b, 'bannissement-mineur', { sur: ['e'], test: 45 });
    expect(!lu(b, 'e') || !!lu(b, 'e').dead || !!(lu(b, 'e') as never as { banni?: boolean }).banni || absentDuMonde(lu(b, 'e'))).toBe(banni);
  });
});
