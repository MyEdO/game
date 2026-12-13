import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/test-fixture';
import { emptyScene, type Scene } from './monde/scene';
import { approachFearTrigger, checkFocusInterruption, computeRunReach, displayedReach, openCombatEndCascade } from './combatFlow';
import { applyEffects } from './combatEffects';
import { lancerLeScenario } from './lancementDeScenario';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { testScenarios } from '../scenes/test-scenarios';
import { mountUp } from './mount';
import type { Pt } from './monde/path';
import { gainCorruption } from './corruptionFlow';
import { etapeDeMarcheForcee } from './restFlow';
import { forcedMarchTest } from '../engine/travel';
import { fleeTouche } from './pendings';
import { planJump } from './monde/jumpMove';
import { testValue } from '../engine/skills';
import { clampTarget, rollTest, cibleDuTest } from '../engine/tests';
import { makeRNG } from '../engine/dice';
import { modificateurDeDifficulte, type Combatant, type Difficulty } from '../engine/types';
import { refLabel, regles } from '../data';
import { setDataset } from '../data/overrides';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { testDeRegle } from '../engine/reglesChiffrees';
import { FICHE_DE_TEST, poserFicheDeTest, restaurerFiche, testDeFiche, testDuJeu } from '../engine/ficheDeTest.testkit';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { draineCascade } from './cascade.testkit';
import { cliquerSurLeCombattant } from './combatOrParty';
import { pratiquer } from './interlude.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

/**
 * CÂBLAGE des Tests nommés (#2779, #1173) : la compétence et la Difficulté d'un Test que nomme une règle
 * sont LUES dans sa fiche (`regles.json`, `tests`) par l'ouvreur réel, qui les pose sur le pending ou
 * l'étape ; le jet applique celles du pending. La fiche est posée par le seam (`setDataset('regles', …)`)
 * avec, pour CHAQUE Test, une compétence et une Difficulté autres que celles du jeu : un ouvreur qui
 * écrit l'une ou l'autre en dur rougit ici.
 */
const cible = (c: Combatant, regle: keyof typeof FICHE_DE_TEST, cle: string) => {
  const [skill, d] = (FICHE_DE_TEST[regle] as Record<string, [string, Difficulty]>)[cle];
  return clampTarget(cibleDuTest(testValue(c, { skill: { id: skill } }) + modificateurDeDifficulte(d, '4e'))).target;
};

let banc: Banc;
const g = () => banc.getState();
const etapeDApproche = () => g().pendingCascade?.participants.find((e) => e.kind === 'approche');
const etapeDeCourse = () => g().pendingCascade?.participants.find((e) => e.kind === 'course');

function heros(): Combatant {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1, talentsRolled: false });
  for (const k of ['agilite', 'force-mentale', 'endurance'] as const) h.characteristics[k] = 70;
  return h;
}

/** Combat de la scène de test, tour du héros, rien d'engagé. */
function auCombat(): { H: Combatant; E: Combatant } {
  banc.setState({ party: [heros()], pendingDisengage: null, pendingCascade: null });
  g().lancerLaScene(testScene());
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = g().battle!;
  const H = b.combatants.find((c) => c.kind === 'heros')!;
  const E = b.combatants.find((c) => c.kind === 'ennemi')!;
  H.pos = { x: 10, y: 10 };
  E.pos = { x: 15, y: 10 };
  H.engagedWith = [];
  banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id), action: null, acted: false, movementUsed: 0, movedPreAction: false } });
  return { H, E };
}

/** Le scénario `entrainement` (le banc de la recette : un cheval allié libre), au Tour de du Sorcier,
 *  Mouvement intact. `dejaEnSelle` : en selle avant son Tour (`mountUp`, comme une rencontre qui pose un
 *  cavalier), sinon le cheval attend à une case. */
function enSelle({ dejaEnSelle = true } = {}): { R: Combatant; monture: Combatant } {
  lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(testScenarios.find((sc) => sc.id === 'entrainement')!, idsDeTest, banc.getState().catalogue));
  if (!g().battle) g().lancerLeCombat('enc-entrainement');
  if (g().pendingRoundStart) g().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = g().battle!;
  const monture = b.combatants.find((c) => c.mountable)!;
  const R = b.combatants.find((c) => c.id === 'sorcier-de-test')!;
  R.pos = { x: monture.pos!.x + 1, y: monture.pos!.y };
  if (dejaEnSelle) mountUp(R, monture, []);
  banc.setState({ battle: { ...b, turn: b.order.indexOf(R.id), action: null, acted: false, movementUsed: 0, movedPreAction: false, runBudget: null } });
  return { R, monture };
}

/** Une case que la Course atteint et que la Marche n'atteint pas. */
function caseDeCourse(): Pt {
  const marche = displayedReach(g);
  const cle = [...computeRunReach(g).keys()].find((k) => !marche.has(k));
  if (!cle) throw new Error('aucune case de Course hors Marche sur la scène de test');
  const [x, y] = cle.split(',').map(Number);
  return { x, y };
}

describe('Tests nommés — compétence et Difficulté de la fiche, posées par l’ouvreur réel', () => {
  beforeEach(() => {
    banc = ouvrirLeBanc();
    poserFicheDeTest();
    banc.recomposer(catalogueDeTest({ ...livreDe(g().catalogue), 'regles.json': [...regles] }));
    banc.setState({ battle: null, journal: [], pendingCorruption: null, pendingRenounce: null, corruptionQueue: [] });
    g().ensemencerLeTirage(4);
  });
  afterEach(() => {
    banc.abandonner();
    restaurerFiche();
  });

  it('Course : `ouvrirLaCourse` ouvre l’étape du Test de `course`, qui se jette', () => {
    const { H } = auCombat();
    g().ouvrirLaCourse({ x: 16, y: 10 });
    const { skill, difficulty } = testDeFiche('course', 'courir');
    expect(etapeDeCourse()).toMatchObject({ actorId: H.id, teste: { skill }, difficulty });
    g().jetLancer('cascade', etapeDeCourse()!.id);
    expect(etapeDeCourse()!.result!.target).toBe(cible(H, 'course', 'courir'));
  });

  it('Course d’un cavalier : le clic de case au-delà de la Marche, Course armée, ouvre le Test de `course` sur Chevaucher (LDB 14 l.179), Difficulté de la fiche', () => {
    const { R } = enSelle();
    const cible = caseDeCourse();
    g().cliquerLaCase(cible, undefined, { intentionId: 'course' });
    g().cliquerLaCase(cible, undefined, { intentionId: 'course' });
    expect(etapeDeCourse(), 'la Course s’ouvre').toMatchObject({ actorId: R.id, teste: { skill: { id: 'chevaucher' } }, difficulty: testDeFiche('course', 'courir').difficulty });
    expect((etapeDeCourse()!.meta!.chemin as string[]).slice(-1)[0]).toBe(`${cible.x},${cible.y}`);
  });

  it('Course d’un cavalier qui vient de monter : « Monter » a pris le Mouvement du Tour, la Course vient en plus (LDB 15 l.41) et s’ouvre sur Chevaucher', () => {
    const { R, monture } = enSelle({ dejaEnSelle: false });
    g().monterEnSelle(monture.id);
    expect(g().battle!.combatants.find((c) => c.id === R.id)!.mountId).toBe(monture.id);
    expect(displayedReach(g).size, 'témoin : la Marche est épuisée').toBe(0);
    const [cle] = [...computeRunReach(g)].sort((a, b) => b[1] - a[1])[0];
    const [x, y] = cle.split(',').map(Number);
    const cible = { x, y };
    g().cliquerLaCase(cible, undefined, { intentionId: 'course' });
    g().cliquerLaCase(cible, undefined, { intentionId: 'course' });
    expect(etapeDeCourse(), 'la Course s’ouvre').toMatchObject({ actorId: R.id, teste: { skill: { id: 'chevaucher' } } });
    expect((etapeDeCourse()!.meta!.chemin as string[]).slice(-1)[0]).toBe(`${cible.x},${cible.y}`);
  });

  it('Chute volontaire : `franchirLArete` pose la bande du Test de `chute`, `jetLancer@cascadeEnBande` le jette', () => {
    const s = emptyScene('scene-test', 4, 4);
    s.layers[0].height = Array.from({ length: 16 }, (_, i) => (i === 2 ? 4 : 0));
    const hero = heros();
    banc.setState({ party: [hero], mode: 'exploration', partyPos: { x: 2, y: 0 }, scene: s, pendingCascade: null });
    g().franchirLArete({ x: 2, y: 1 });
    const courante = () => { const p = g().pendingCascade!; return p.participants[p.cursor]; };
    g().jetRegler('cascade', 'choix', 'tenter', courante().id);
    g().jetValider('cascade');
    expect(courante()).toMatchObject({ kind: 'chute-volontaire' });
    expect(courante().participants![0].difficulty).toBe(testDeFiche('chute', 'tenter').difficulty);
    g().jetLancer('cascadeEnBande', hero.id);
    expect(courante().participants![0].result!.target).toBe(cible(hero, 'chute', 'tenter'));
  });

  it('Saut : le Test du plan est celui de `saut` à la clé de l’élan', () => {
    const s: Scene = emptyScene('scene-test', 5, 3);
    s.layers.push({ z: 1, tiles: Array.from({ length: 15 }, (_, i) => (i % 5 === 2 ? 'vide' : 'plancher')), height: Array.from({ length: 15 }, (_, i) => (i % 5 === 2 ? 0 : 4)) });
    for (const [elan, cle] of [[0, 'sans-elan'], [2, 'avec-elan']] as const) {
      const plan = planJump(s, { x: 1, y: 1, z: 1 }, { x: 3, y: 1, z: 1 }, 4, elan, g().catalogue);
      expect(plan.kind === 'test' && (plan.flow as Extract<Flow, { kind: 'test' }>).test, cle).toMatchObject(testDeFiche('saut', cle));
    }
  });

  it('Fuite : `jetRegler(\'desengagement\', \'fuir\')` pose le Test de `fuite` sur le slot du fuyard, `jetLancer@fuite` le jette', () => {
    const { H, E } = auCombat();
    E.characteristics['capacite-de-combat'] = 90;
    H.engagedWith = [E.id];
    E.engagedWith = [H.id];
    banc.setState({
      battle: { ...g().battle! },
      pendingDisengage: { moverId: H.id, foeId: E.id, canSacrifice: false, phase: 'choix', atk: null, def: null, result: null },
    });
    g().jetRegler('desengagement', 'fuir', true);
    expect(fleeTouche(g().pendingDisengage!)!.test).toMatchObject(testDeFiche('fuite', 'touche-en-fuyant'));
    g().jetLancer('fuite', H.id);
    expect(fleeTouche(g().pendingDisengage!)!.jet!.target).toBe(cible(H, 'fuite', 'touche-en-fuyant'));
  });

  it('Se rapprocher d’une Peur, clic-sol : le Test `se-rapprocher`, posé puis jeté', () => {
    const { H, E } = auCombat();
    H.psychState = [{ type: 'peur', sourceId: E.id, indice: 2, calmeDR: 0 }];
    banc.setState({ battle: { ...g().battle!, reachable: new Map([['11,10', 1]]) } });
    g().cliquerLaCase({ x: 11, y: 10 }, undefined, { confirm: true });
    const { skill, difficulty } = testDeFiche('calme-d-approche', 'se-rapprocher');
    expect(etapeDApproche()).toMatchObject({ teste: { skill }, difficulty });
    g().jetLancer('cascade', etapeDApproche()!.id);
    expect(etapeDApproche()!.result!.target).toBe(cible(H, 'calme-d-approche', 'se-rapprocher'));
  });

  it('Se rapprocher d’une Peur, charge : le même Test `se-rapprocher`', () => {
    const { H, E } = auCombat();
    H.psychState = [{ type: 'peur', sourceId: E.id, indice: 2, calmeDR: 0 }];
    E.pos = { x: 13, y: 10 };
    cliquerSurLeCombattant(g, E.id, { confirm: true, intentionId: 'charge' });
    const { skill, difficulty } = testDeFiche('calme-d-approche', 'se-rapprocher');
    expect(etapeDApproche()).toMatchObject({ teste: { skill }, difficulty });
  });

  it('La source de Peur se rapproche : la rangée du craintif porte le Test `source-se-rapproche`', () => {
    const { H, E } = auCombat();
    H.psychState = [{ type: 'peur', sourceId: E.id, indice: 2, calmeDR: 0 }];
    approachFearTrigger(g, banc.setState, E, { x: 15, y: 10 }, { x: 12, y: 10 });
    const rangee = g().pendingCascade!.participants.find((s) => s.kind === 'testDeclencheEnBande')!.participants!.find((p) => p.id === H.id)!;
    const { skill, difficulty } = testDeFiche('calme-d-approche', 'source-se-rapproche');
    expect({ skill: rangee.teste.skill, difficulty: rangee.difficulty }).toEqual({ skill, difficulty });
  });

  it('Focalisation interrompue : l’étape porte le Test de `interruption-de-focalisation`', () => {
    const { H } = auCombat();
    H.focus = { spell: 'armure-aethyrique', dr: 3 };
    checkFocusInterruption(g, banc.setState, H);
    const etape = g().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    const { skill, difficulty } = testDeFiche('interruption-de-focalisation', 'maintenir');
    expect({ rollLabel: etape.rollLabel, difficulty: etape.difficulty }).toEqual({ rollLabel: refLabel('skills', skill), difficulty });
  });

  it('Marche forcée : l’étape de nuit et le jet sans halte portent le Test de `temps-de-voyage` (LDB 51 l.195)', () => {
    const hero = heros();
    const { skill, difficulty } = testDeFiche('temps-de-voyage', 'marche-forcee');
    const etape = etapeDeMarcheForcee(hero, g().catalogue)!;
    expect({ rollLabel: etape.rollLabel, difficulty: etape.difficulty }).toEqual({ rollLabel: refLabel('skills', skill), difficulty });
    expect(forcedMarchTest(hero, makeRNG(3), g().catalogue)!.d).toMatchObject({ label: refLabel('skills', skill), difficulty });
  });

  it('Exposition d’un effet de scène : le Test de `influences-corruptrices` à la clé choisie, posé puis jeté', () => {
    const hero = heros();
    banc.setState({ party: [hero] });
    applyEffects(g, banc.setState, [{ type: 'corruptionExposure', level: 'mineure', heroId: hero.id }]);
    expect(g().pendingCorruption).toMatchObject({ nature: 'physique', test: testDeFiche('influences-corruptrices', 'physique') });
    g().jetRegler('corruption', 'nature', 'spirituelle');
    expect(g().pendingCorruption).toMatchObject({ nature: 'spirituelle', test: testDeFiche('influences-corruptrices', 'spirituelle') });
    g().jetLancer('corruption');
    expect(g().pendingCorruption!.target).toBe(cible(hero, 'influences-corruptrices', 'spirituelle'));
  });

  it('Exposition d’une Activité d’interlude : le même Test de `influences-corruptrices`', () => {
    const hero = heros();
    hero.items = [...(hero.items ?? []), { uid: 'art1', name: 'Amulette étrange', kind: 'trapping', qualities: [], enc: 0, equipped: false, identified: false } as never];
    hero.skills.push({ id: 'recherche', characteristic: 'intelligence', advances: 5 }); // le Test de Recherche se tente (LDB 09 l.30)
    banc.setState({ party: [hero], interlude: null, bank: [], pendingOrders: [], pendingActivity: null });
    g().lancerLaScene(testScene());
    banc.abandonner();
    banc.setState({ worldMap: { id: 'w', label: 'Monde', places: [{ id: lieuDeTest('altdorf'), label: 'Altdorf', pos: { x: 50, y: 50 }, scene: { id: testScene().id } }], routes: [] }, ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('altdorf') }) });
    g().ouvrirLInterlude(3);
    draineCascade(g);
    const itl = g().interlude!;
    itl.perHero[hero.id] = { ...itl.perHero[hero.id], modificateurs: undefined, left: 3 };
    banc.setState({ interlude: { ...itl } });
    pratiquer(g, hero.id, 'tester-objets-magiques', { itemUid: 'art1' });
    g().jetLancer('activite');
    banc.setState({ pendingActivity: { ...g().pendingActivity!, roll: 98, success: verdictFixe(false), sl: drFixe(-5) } });
    g().jetValider('activite');
    expect(g().pendingCorruption).toMatchObject({ nature: 'physique', test: testDeFiche('influences-corruptrices', 'physique') });
  });

  it('Exposition de fin de combat : la rangée porte le Test de `influences-corruptrices`', () => {
    const { H, E } = auCombat();
    E.traits = [...(E.traits ?? []), { id: 'corruption', arg: 'mineure' }] as Combatant['traits'];
    openCombatEndCascade(g, banc.setState);
    const bande = g().pendingCascade!.participants.find((s) => s.kind === 'corruptionDeFinDeCombat')!;
    const rangee = bande.participants!.find((p) => p.id === H.id)!;
    const { skill, difficulty } = testDeFiche('influences-corruptrices', 'physique');
    expect({ label: rangee.label, difficulty: rangee.difficulty }).toEqual({ label: refLabel('skills', skill), difficulty });
  });

  it('Seuil « Corrompu » d’un PNJ : le repli auto-résolu jette le Test de `corrompu`, montré par son entrée `jet`', () => {
    const { E } = auCombat();
    E.characteristics.agilite = 50;
    E.characteristics.endurance = 85;
    const [jeuSkill, jeuDiff] = testDuJeu('corrompu', 'contenir');
    const [skill, d] = FICHE_DE_TEST.corrompu.contenir;
    const reussit = (graine: number, s: string, x: Difficulty) => rollTest({ porteur: E.id, teste: { skill: { id: s } } }, testValue(E, { skill: { id: s } }), x, makeRNG(graine)).success;
    const ecarts = { competence: 0, difficulte: 0 };
    for (let graine = 1; graine <= 60; graine++) {
      E.corruption = 99;
      g().ensemencerLeTirage(graine);
      const lignes = gainCorruption(g, banc.setState, E, 1);
      expect(g().pendingCorruption).toBeNull();
      const contenue = reussit(graine, skill, d);
      const [, jet, ...mutation] = lignes;
      expect(jet?.sorte === 'jet' ? { sujet: jet.camp.sujet, reussi: jet.reussi } : jet, `graine ${graine}`).toEqual({
        sujet: { teste: { skill: { id: skill } }, difficulte: d, precision: { entite: { kind: 'regle', id: 'corrompu' } } },
        reussi: contenue,
      });
      expect(mutation.length > 0, `graine ${graine} : l’échec mute, la Corruption contenue s’arrête au jet`).toBe(!contenue);
      if (reussit(graine, jeuSkill, d) !== reussit(graine, skill, d)) ecarts.competence++;
      if (reussit(graine, skill, jeuDiff) !== reussit(graine, skill, d)) ecarts.difficulte++;
    }
    expect(ecarts.competence * ecarts.difficulte, 'les graines départagent compétence et Difficulté').toBeGreaterThan(0);
  });

  it('Seuil « Corrompu » : le Test de `corrompu`, posé puis jeté', () => {
    const hero = heros();
    hero.corruption = 99;
    banc.setState({ party: [hero] });
    gainCorruption(g, banc.setState, hero, 1);
    expect(g().pendingCorruption).toMatchObject({ kind: 'seuil', test: testDeFiche('corrompu', 'contenir') });
    g().jetLancer('corruption');
    expect(g().pendingCorruption!.target).toBe(cible(hero, 'corrompu', 'contenir'));
  });
});

describe('fiche de test — l’origine se lit à la pose (modules partagés entre fichiers)', () => {
  const regleCourse = () => regles.find((r) => r.id === 'course')!;
  const testDeCourse = () => testDeRegle('course', 'courir');

  it('posée puis restaurée : la fiche du livre revient', () => {
    poserFicheDeTest();
    expect(testDeCourse()).toMatchObject(testDeFiche('course', 'courir'));
    restaurerFiche();
  });

  it('un test qui ne pose rien, après un test qui pose, lit la fiche du livre (LDB 15 l.41)', () => {
    expect(testDeCourse()).toMatchObject({ skill: { id: 'athletisme' }, difficulty: 'accessible' });
  });

  it('une fiche déjà reposée par un autre fichier est celle que la restauration rend', () => {
    const livre = structuredClone([...regles]);
    const autre = livre.map((r) => (r.id === 'course'
      ? { ...r, tests: r.tests!.map((x) => ({ ...x, test: { ...x.test, difficulty: 'facile' as const } })) }
      : r));
    try {
      setDataset('regles', autre);
      poserFicheDeTest();
      restaurerFiche();
      expect(regleCourse().tests![0].test.difficulty).toBe('facile');
    } finally {
      setDataset('regles', livre);
    }
  });
});
