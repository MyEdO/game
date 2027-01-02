import { idsDeTest } from '../engine/idsDeTest.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { type Scene } from './monde/scene';
import { approachFearTrigger } from './combat/tourPilote';
import { checkFocusInterruption } from './combat/focalisation';
import { computeRunReach, displayedReach } from './combat/deplacement';
import { openCombatEndCascade } from './combat/finDeCombat';
import { applyEffects } from './effets/effets';
import { lancerLeScenario } from './lancementDeScenario';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { testScenarios } from '../scenes/test-scenarios';
import { mountUp } from './mount';
import type { Pt } from './monde/path';
import { gainCorruption } from './corruptionFlow';
import { etapeDeMarcheForcee } from './camp';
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
import { draineCascade, draineEtapes } from './cascade.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { pratiquer, issueDActivite, idDeLActivite } from './interlude.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { corruptionDue } from './corruptionDue.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { difficulteDuSoin } from '../engine/healing';
import { psychTest } from '../engine/psychology';
import { nuitDuDormeur, testDeRecuperation } from '../engine/rest';
import { tirerLesVents } from './combat/roundHooks';
import { buildScurvySteps } from './voyageEnMer/vivres';
import { testerLeTrauma } from './cibleAcquise';
import { cloreLesPlaiesDuJour, testDeLInfection } from './entretien/tests';
import { startDisengage } from './rompreLeContact';
import { etapeTenue, prendreLaVoie } from './rompreLeContact.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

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
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  for (const k of ['agilite', 'force-mentale', 'endurance'] as const) h.characteristics[k] = 70;
  return h;
}

/** Combat de la scène de test, tour du héros, rien d'engagé. */
function auCombat(): { H: Combatant; E: Combatant } {
  banc.setState({ party: [heros()], pendingCascade: null });
  g().lancerLaScene(testScene());
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = g().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const E = b.combatants.find((c) => c.camp === 'ennemis')!;
  H.pos = { x: 10, y: 10 };
  E.pos = { x: 15, y: 10 };
  H.engagedWith = [];
  donnerUnTourNeuf(banc, H.id, { movedPreAction: false });
  return { H, E };
}

/** Le scénario `entrainement` (le banc de la recette : un cheval allié libre), au Tour de du Sorcier,
 *  Mouvement intact. `dejaEnSelle` : en selle avant son Tour (`mountUp`, comme une rencontre qui pose un
 *  cavalier), sinon le cheval attend à une case. */
function enSelle({ dejaEnSelle = true } = {}): { R: Combatant; monture: Combatant } {
  lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(testScenarios.find((sc) => sc.id === 'entrainement')!, idsDeTest, banc.getState().catalogue));
  if (!g().battle) g().lancerLeCombat('enc-entrainement');
  draineEtapes(g);
  if (g().pendingRoundStart) g().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = g().battle!;
  const monture = b.combatants.find((c) => c.mountable)!;
  const R = b.combatants.find((c) => c.id === 'sorcier-de-test')!;
  R.pos = { x: monture.pos!.x + 1, y: monture.pos!.y };
  if (dejaEnSelle) mountUp(R, monture, []);
  donnerUnTourNeuf(banc, R.id, { movedPreAction: false, runBudget: null });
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
    banc.setState({ battle: null, journal: [], pendingCascade: null, suspendedCascades: [] });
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

  it('Course d’un cavalier : le clic de case au-delà de la Marche, Course armée, ouvre le Test de `course` sur Chevaucher (LDB 14 l.177), Difficulté de la fiche', () => {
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
    g().franchirLArete({ x: 2, y: 1 }, 'chute');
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

  it('Fuite : le fuyard touché dans le dos doit le Test de `fuite`', () => {
    const { H, E } = auCombat();
    E.characteristics['capacite-de-combat'] = 90;
    H.engagedWith = [E.id];
    E.engagedWith = [H.id];
    poserLesBlessures(H, blessuresDeBase(40, 40, H));
    startDisengage(g, banc.setState, H);
    prendreLaVoie(g, 'fuir');
    const { skill, difficulty } = testDeFiche('fuite', 'touche-en-fuyant');
    expect(etapeTenue(g(), 'toucheEnFuyant')).toMatchObject({ teste: { skill }, difficulty, target: cible(H, 'fuite', 'touche-en-fuyant') });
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

  it('Marche forcée : l’étape porte le Test de `temps-de-voyage` (LDB 51 l.195)', () => {
    const hero = heros();
    const { skill, difficulty } = testDeFiche('temps-de-voyage', 'marche-forcee');
    const etape = etapeDeMarcheForcee(hero, undefined, g().catalogue)!;
    expect({ rollLabel: etape.rollLabel, difficulty: etape.difficulty }).toEqual({ rollLabel: refLabel('skills', skill), difficulty });
  });

  it('Exposition d’un effet de scène : le Test de `influences-corruptrices` à sa nature, posé puis jeté', () => {
    const hero = heros();
    banc.setState({ party: [hero] });
    applyEffects(g, banc.setState, [{ type: 'corruptionExposure', niveau: 'mineure', nature: 'spirituelle', heroId: hero.id }]);
    expect(corruptionDue(g())).toMatchObject({ test: testDeFiche('influences-corruptrices', 'spirituelle') });
    g().jetLancer('cascadeEnBande', corruptionDue(g())!.heroId);
    expect(corruptionDue(g())!.target).toBe(cible(hero, 'influences-corruptrices', 'spirituelle'));
  });

  it('Exposition d’une Activité d’interlude : le même Test de `influences-corruptrices`', () => {
    const hero = heros();
    poserLInventaire(hero, [...(hero.items ?? []), { uid: 'art1', name: 'Amulette étrange', kind: 'trapping', qualities: [], enc: 0, equipped: false, identified: false } as never]);
    hero.skills.push({ id: 'recherche', characteristic: 'intelligence', advances: 5 }); // le Test de Recherche se tente (LDB 09 l.30)
    banc.setState({ party: [hero], interlude: null, bank: [], pendingOrders: [], pendingCascade: null });
    g().lancerLaScene(testScene());
    banc.abandonner();
    banc.setState({ worldMap: { id: 'w', label: 'Monde', places: [{ id: lieuDeTest('altdorf'), label: 'Altdorf', pos: { x: 50, y: 50 }, scene: { id: testScene().id } }], routes: [] }, ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('altdorf') }) });
    g().ouvrirLInterlude(3);
    draineCascade(g);
    const itl = g().interlude!;
    itl.perHero[hero.id] = { ...itl.perHero[hero.id], modificateurs: undefined, left: 3 };
    banc.setState({ interlude: { ...itl } });
    pratiquer(g, hero.id, 'tester-objets-magiques', { itemUid: 'art1' });
    g().jetLancer('cascade', idDeLActivite(g()));
    banc.setState((s) => issueDActivite(s, { roll: 98, success: verdictFixe(false), sl: drFixe(-5) }));
    g().jetValider('cascade');
    expect(corruptionDue(g())).toMatchObject({ nature: 'physique', test: testDeFiche('influences-corruptrices', 'physique') });
  });

  it('Exposition de fin de combat : la rangée porte le Test de `influences-corruptrices`', () => {
    const { H, E } = auCombat();
    E.traits = [...(E.traits ?? []), { id: 'corruption', arg: 'mineure' }] as Combatant['traits'];
    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    const bande = g().pendingCascade!.participants.find((s) => s.kind === 'expositionALaCorruption')!;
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
      banc.setState({ battle: { ...g().battle!, log: [] } });
      expect(gainCorruption(g, banc.setState, E, 1)).toEqual([]);
      expect(corruptionDue(g())).toBeNull();
      const contenue = reussit(graine, skill, d);
      const [gain, jet, ...mutation] = g().battle!.log.map((e) => e.entree);
      expect(gain, `graine ${graine}`).toMatchObject({ sorte: 'fait', fait: { genre: 'corruption', valeur: 1 } });
      expect(jet, `graine ${graine}`).toMatchObject({ sorte: 'jet', camp: { sujet: { teste: { skill: { id: skill } }, difficulte: d } }, reussi: contenue });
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
    expect(corruptionDue(g())).toMatchObject({ kind: 'seuil', test: testDeFiche('corrompu', 'contenir') });
    g().jetLancer('cascadeEnBande', corruptionDue(g())!.heroId);
    expect(corruptionDue(g())!.target).toBe(cible(hero, 'corrompu', 'contenir'));
  });
});

/** Un Test nommé tel que ses ouvreurs l'exposent. */
const ouvert = (x: { test: unknown; difficulty: Difficulty }) => ({ ...(x.test as { skill: { id: string } }), difficulty: x.difficulty });

describe('Tests nommés du repos, du soin, de la peur et du voyage — la fiche posée décide', () => {
  beforeEach(() => {
    banc = ouvrirLeBanc();
    poserFicheDeTest();
    banc.recomposer(catalogueDeTest({ ...livreDe(g().catalogue), 'regles.json': [...regles] }));
    banc.setState({ battle: null, journal: [], pendingCascade: null, suspendedCascades: [] });
    g().ensemencerLeTirage(4);
  });
  afterEach(() => {
    banc.abandonner();
    restaurerFiche();
  });
  const cat5e = () => catalogueDeTest({ ...livreDe(g().catalogue), coeur: '5e' });

  it('Récupération et cauchemars de la nuit (LDB 18 l.294 ; LDB 21 l.95 ; CRB 038 l.13)', () => {
    const c = heros();
    for (const cat of [g().catalogue, cat5e()]) {
      expect(ouvert(testDeRecuperation(c, 0, undefined, cat))).toEqual(testDeFiche('guerison-des-blessures', 'recuperer'));
    }
    expect(testDeRecuperation(c, 0, 'tresFacile', g().catalogue).difficulty, 'le couchage prime').toBe('tresFacile');
    c.nightmares = true;
    const dus: Parameters<Parameters<typeof nuitDuDormeur>[1]>[0][] = [];
    nuitDuDormeur(c, (x) => dus.push(x), { jour: 0 }, g().catalogue);
    expect(dus.find((x) => x.kind === 'cauchemar')).toMatchObject({ test: { skill: testDeFiche('trauma', 'cauchemars').skill }, difficulty: testDeFiche('trauma', 'cauchemars').difficulty });
  });

  it('Chirurgie, rééducation et infection traitée (LDB 10 l.182 ; LDB 18 l.120 ; CRB 038 l.31, l.88, l.142)', () => {
    for (const cat of [g().catalogue, cat5e()]) {
      expect(difficulteDuSoin('guerison', 'chirurgie', cat)).toBe(testDeFiche('blessures-critiques', 'chirurgie').difficulty);
      expect(difficulteDuSoin('guerison', 'reeducation', cat)).toBe(testDeFiche('blessures-critiques', 'reeducation').difficulty);
    }
    expect(difficulteDuSoin('guerison', 'infection', cat5e())).toBe(testDeFiche('guerison-des-blessures', 'traiter-l-infection').difficulty);
  });

  it('Plaie ouverte et infection du jour, au cœur 5e (CRB 038 l.31 ; CRB 039 l.173)', () => {
    const c = heros();
    expect(testDeLInfection(c, 0, cat5e()).difficulty).toBe(testDeFiche('guerison-des-blessures', 'infection').difficulty);
    c.plaieOuverte = true;
    const dus: Parameters<Parameters<typeof cloreLesPlaiesDuJour>[3]>[0][] = [];
    cloreLesPlaiesDuJour(c, 0, 0, (x) => dus.push(x), cat5e());
    expect(dus.find((x) => x.kind === 'plaie-ouverte')?.difficulty).toBe(testDeFiche('guerison-des-blessures', 'plaie-ouverte').difficulty);
  });

  it('Scorbut : la soupe donne la Difficulté de `prevenir-le-scorbut`, sans elle celle de la maladie (MDG 75 l.29)', () => {
    const [nourri, prive] = [heros(), heros()];
    nourri.regimeDeBord = { joursSansVivreFrais: 30, joursDeSoupe: 15 };
    prive.regimeDeBord = { joursSansVivreFrais: 30, joursDeSoupe: 0 };
    banc.setState({ party: [nourri, { ...prive, id: 'prive' }] });
    const [bande] = buildScurvySteps(g, banc.setState);
    const rangee = (id: string) => bande.participants!.find((r) => r.id === id)!.difficulty;
    expect(rangee(nourri.id)).toBe(testDeFiche('prevenir-le-scorbut', 'a-la-soupe-de-chou').difficulty);
    expect(rangee('prive')).toBe('intermediaire');
  });

  it('Vents Tourbillonnants : le Test de `reperer-les-vents` (LDB 46 l.184)', () => {
    const { H } = auCombat();
    H.talents = [...(H.talents ?? []), { talentId: 'seconde-vue', times: 1 }];
    tirerLesVents(g, banc.setState);
    const etape = g().pendingCascade!.participants.find((e) => e.kind === 'ventsReperes')!;
    expect(etape).toMatchObject({ actorId: H.id, teste: { skill: testDeFiche('reperer-les-vents', 'reperer').skill }, difficulty: testDeFiche('reperer-les-vents', 'reperer').difficulty });
  });

  it('Intimider un groupe, au cœur 5e : le Test `un-groupe` (CRB 037 l.35)', () => {
    banc.recomposer(cat5e());
    auCombat();
    g().tenterDIntimider('intimider');
    const choix = g().pendingCascade!.participants.find((e) => e.kind === 'cibleDIntimidation')!;
    g().jetRegler('cascade', 'choix', 'bande:ennemis', choix.id);
    g().jetValider('cascade');
    expect(g().pendingCascade!.participants.find((e) => e.kind === 'intimider')!.difficulty).toBe(testDeFiche('intimider-en-combat', 'un-groupe').difficulty);
  });

  it('Sans peur : le Test de `ignorer-la-peur` (LDB 10 l.1047)', () => {
    expect(psychTest('peur', true, g().catalogue).difficulty).toBe(testDeFiche('ignorer-la-peur', 'ignorer').difficulty);
  });

  it('Ambition anéantie : le Calme de `trauma` (ADE II 33 l.7)', () => {
    const c = heros();
    banc.recomposer(catalogueDeTest({ ...livreDe(g().catalogue), regles: { ...g().catalogue.composition.regles, 'psycho-acquisition-optionnelle': true } }));
    banc.setState({ party: [c] });
    testerLeTrauma(g, banc.setState, c);
    const etape = g().pendingCascade!.participants[0];
    expect(etape.difficulty ?? etape.participants?.[0].difficulty).toBe(testDeFiche('trauma', 'ambition-aneantie').difficulty);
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
