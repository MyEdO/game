/** La santé à bord : contagion, scorbut, épuisement, mal de mer et eau contaminée. MDG 72 l.20-50, MDG 73 l.3-75, MDG 74 l.3-71, MDG 75 l.3-21 */
import { shipboardSouls } from './registresDuBord';
import { enJours, maladieAuxDes, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { runSeaDay, continueSeaDayAfterCascade } from './voyageEnMer/journee';
import type { SeaVoyageState } from './voyageEnMer/etat';
import { hasCondition } from '../engine/conditions';
import { poserLArrivee, reglerLaPartie } from './reglesDeLaPartie.testkit';
import { seedBattleRng } from './battleRng';
import { modificateurDeDifficulte, type Combatant } from '../engine/types';
import { testValue } from '../engine/skills';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lotsDeCale } from '../engine/caleDeTest.testkit';
import { regle } from '../data/schemas/catalogue/catalogue';
import { type CascadeStep, WORLD_STEP_OWNER } from './pendings/cascade';
import { applyEffects } from './effets/effets';
import { imposerLesD100 } from './battleRng.testkit';
import { applierDe } from './cascade';
import { dailyWaterLitres } from '../engine/navigationAuVent';
import { feedFromMeal, noterLeRepas } from '../engine/provisions';
import { duskMinute, minutesUntilNext, MINUTES_PER_DAY } from '../engine/clock';
import type { Id } from '../data/schemas/grammaire/ref';
import { avanceEtapeCascade, draineCascade, draineEtapes, type PoseDe, TESTE_DE_TEST } from './cascade.testkit';
import { t } from '../i18n';
import { tonDuFait } from './recapLine';
import { contractDisease } from '../engine/disease';
import { makeRNG } from '../engine/dice';
import { cibleDe } from '../engine/tests';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { GenreDeCascade } from './tablesPosees';
import { jetDe, entreeDeMaladie } from '../engine/journal.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { freshState, get, set, banc, stepCascade, cataloguesDuJour, etatDuPeril, equipage, mjAuSiege1, poserLeBancDeMer } from '../voyageEnMer.testkit';
import maladiesLivrees from '../data/maladies.json';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

const MALADIES_LIVREES = [...maladiesLivrees];
poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);
import { poserLInventaire } from '../engine/items/pose';

poserLeBancDeMer();

describe('Contagion de proximité en mer (LDB 20 l.200 ; MDG 75 l.7)', () => {
  beforeEach(freshState);

  it('la journée détaillée expose les PJ à l’équipage jusqu’au crépuscule avant la halte', () => {
    const debut = get().gameTime + 30;
    const minutes = minutesUntilNext(debut, duskMinute());
    const verole = contractDisease('verole-de-test', { incubation: 'instant', duration: enJours(5) })!;
    set({ gameTime: debut, vessel: { ...get().vessel!, porteurDeLEquipage: { diseases: [verole] } } });
    const pjs = get().party.map((h) => h.id).sort();
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const bandes = draineEtapes(get, 100, (etape) => (etape.kind === 'contagion' ? 1 : undefined))
      .filter((etape) => etape.kind === 'contagion').map((etape) => etape.participants!.map((r) => r.id).sort());
    expect(get().pendingRest?.places.bord).toBe(true);
    expect(get().pendingCascade).toBeNull();
    expect(get().gameTime - debut).toBe(minutes);
    expect(bandes).toEqual(Array(Math.ceil(minutes / 60)).fill(pjs));
    expect(get().party.flatMap((h) => (h.diseases ?? []).filter((d) => d.id === verole.id))).toEqual([]);
  });

  it('l’équipage contracte au début des 24 h du dernier jour détaillé et sort d’incubation à quai', () => {
    const debut = get().gameTime;
    const verole = contractDisease('verole-de-test', { incubation: 'instant', duration: enJours(5) })!;
    const [source, ...compagnons] = get().party;
    const party = [{ ...source, diseases: [verole] }, ...compagnons.map((pj) => ({ ...pj, maladiesSurvecues: [verole.id] }))];
    set({ party, worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: 1 }] } });
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const heures: number[] = [];
    draineEtapes(get, 100, (etape, rangee) => {
      if (etape.kind === 'equipage-progression' || etape.kind === 'equipage-orientation') return 1;
      if (etape.kind !== 'contagion' || rangee?.id !== WORLD_STEP_OWNER) return undefined;
      heures.push(get().gameTime - debut);
      seedBattleRng(7); // premier d10 : un jour d’incubation
      return 100;
    });
    expect(heures).toEqual([0]);
    expect(get().gameTime - debut).toBe(MINUTES_PER_DAY);
    expect(get().pendingShoreLeave).toBeTruthy();
    expect(get().vessel?.porteurDeLEquipage?.diseases).toMatchObject([{ id: verole.id, phase: 'active' }]);
  });

  it.each([true, false])('au port, la maladie prise en mer se déclare par Étapes (%s), celle du départ non, puis l’escale close joue la Phase d’arrivée ; EDOC 055 l.13, l.15', (etapes) => {
    reglerLaPartie('voyage-etapes', etapes);
    poserLArrivee({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'condition', id: { id: 'assourdi' }, value: 1 }] } });
    const verole = () => contractDisease('verole-de-test', { incubation: enJours(300), duration: enJours(5) })!;
    const [ancien, nouveau, ...autres] = get().party;
    const tous = (fn: (h: Combatant) => Combatant) => set({ party: get().party.map(fn) });
    set({ party: [{ ...ancien, diseases: [verole()] }, { ...nouveau, diseases: [] }, ...autres], worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: 1 }] } });
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    tous((h) => (h.id === nouveau.id ? { ...h, diseases: [verole()] } : h));
    draineEtapes(get, 100, (etape) => (etape.kind === 'equipage-progression' || etape.kind === 'equipage-orientation' ? 1 : undefined));
    expect(get().pendingShoreLeave, 'prémisse : l’escale est ouverte').toBeTruthy();
    const phase = (id: string) => get().party.find((h) => h.id === id)!.diseases!.find((d) => d.id === 'verole-de-test')?.phase;
    expect([phase(ancien.id), phase(nouveau.id)]).toEqual(['incubation', etapes ? 'active' : 'incubation']);
    get().fenetreChoisir('relacheATerre', 'accorder', true);
    draineEtapes(get);
    expect(get().party.filter((h) => hasCondition(h, 'assourdi'))).toHaveLength(etapes ? 1 : 0);
  });

  it('l’échéance du rapide attend ses deux Tests de scène à la première heure, avant l’escale', () => {
    const debut = get().gameTime;
    const fin = { kind: 'effet', effet: { type: 'setFlag', flag: 'echeance-mer' } } as const;
    const suite = { kind: 'test', test: { characteristic: 'endurance' }, reussite: fin, echec: fin } as const;
    applyEffects(get, set, [{
      type: 'delayedEffect', afterMinutes: 60,
      flow: { kind: 'test', test: { characteristic: 'force' }, reussite: suite, echec: suite },
    }]);
    set({ vessel: { ...get().vessel!, jauges: { 'humeur-de-manann': { score: 1000 } } } });
    get().partirEnVoyage('r1', 'mer', { fast: true, cadence: 'jourParJour' });
    const jours = get().travelPlan!.sea!.fast!.days;
    stepCascade(); // la Rude épreuve
    stepCascade(); // le palier
    expect(get().gameTime - debut).toBe(60);
    expect(get().pendingShoreLeave).toBeNull();
    expect(get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind).toBe('testDeScene');
    expect(get().flags['echeance-mer']).toBeUndefined();
    expect(get().scheduledEffects).toEqual([]);
    get().jetLancer('cascade', idDuTest(get()));
    get().jetValider('cascade');
    expect(get().gameTime - debut).toBe(60);
    expect(get().pendingShoreLeave).toBeNull();
    expect(testOuvert(get())?.sujet?.characteristic).toBe('endurance');
    expect(get().flags['echeance-mer']).toBeUndefined();
    get().jetLancer('cascade', idDuTest(get()));
    get().jetValider('cascade');
    draineEtapes(get);
    expect(get().flags['echeance-mer']).toBe(true);
    expect(get().gameTime - debut).toBe(jours * MINUTES_PER_DAY);
    expect(get().pendingShoreLeave).toBeTruthy();
    expect(get().travelPlan).toBeNull();
  });
});

describe('Entretien-survie maritime — #272 résiduel (Scorbut/Épuisement : la surface se DÉRIVE des porteurs, #1479)', () => {
  beforeEach(freshState);

  const BISCUITS = 'ration-biscuits-de-mer' as Id<'trapping'>, SOUPE = 'ration-soupe-chou-fermente' as Id<'trapping'>;
  const FRAIS = 'nourriture-courses-journee' as Id<'trapping'>;

  /** Pose `jours` repas par le geste du jeu (`noterLeRepas`) : `soupe` jours de soupe, le reste en biscuits. */
  function repasSansFrais(porteur: Pick<Combatant, 'regimeDeBord'>, jours: number, soupe = 0): void {
    for (let k = 0; k < jours; k++) noterLeRepas(porteur, k < soupe ? SOUPE : BISCUITS);
  }

  /** Chaque Personnage a passé 30 jours sans vivre frais. MDG 75 l.29 */
  function moisSansFraisDuGroupe(): void {
    for (const h of get().party) repasSansFrais(h, 30);
  }

  /** Une journée de mer sous ordres commandés (bande jouée d'office) : l'équipage mange `cale` et a déjà passé `jours`
   *  jours sans frais, dont `soupe` de soupe ; le d100 de sa rangée vaut `de`. */
  function journeeDeLEquipage(jours: number, cale: Record<string, number>, de: number, soupe = 0): void {
    const equipage: Pick<Combatant, 'regimeDeBord'> = {};
    repasSansFrais(equipage, jours, soupe);
    set({ vessel: { ...get().vessel!, provisions: lotsDeCale(cale, get().gameTime), porteurDeLEquipage: { regimeDeBord: equipage.regimeDeBord } } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, orders: { cadence: 'commande' }, sea: { ...plan.sea!, daysAtSea: 5, milesToday: 50, weather: { ...plan.sea!.weather, vent: 'calme-plat' } } } });
    imposerLesD100(de);
    continueSeaDayAfterCascade(get, set);
  }
  const scorbutDeLEquipage = () => (get().vessel!.porteurDeLEquipage?.diseases ?? []).map((d) => d.id);
  const contractionsDeLEquipage = () => get().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'maladie' && e.fait.cible === WORLD_STEP_OWNER);

  it('Scorbut : au 30e jour de biscuits, l’équipage collectif teste à 40 ; l’échec lui donne le scorbut (MDG 75 l.29 ; #4243)', () => {
    journeeDeLEquipage(29, { [BISCUITS]: 500 }, 41);
    expect(scorbutDeLEquipage(), 'd100 41 contre 40 : échec').toEqual(['scorbut']);
    const contractions = contractionsDeLEquipage();
    expect(contractions, 'une contraction, nommée « l’équipage »').toEqual([entreeDeMaladie(WORLD_STEP_OWNER, 'scorbut', t('crew.lEquipage'))]);
    expect(contractions.map((e) => (e.sorte === 'fait' ? tonDuFait(e.fait) : null)), 'au ton du groupe').toEqual(['echec']);
    expect(get().vessel!.porteurDeLEquipage!.regimeDeBord).toEqual({ joursSansVivreFrais: 30, joursDeSoupe: 0 });
  });

  it('Scorbut : la rangée collective réussit à 40 (MDG 75 l.29)', () => {
    journeeDeLEquipage(29, { [BISCUITS]: 500 }, 40);
    expect(scorbutDeLEquipage()).toEqual([]);
  });

  it('Scorbut de l’équipage en jour par jour, solo : sa rangée de monde se lance au verbe, la bande se valide et la journée avance (#4243)', () => {
    const equipage: Pick<Combatant, 'regimeDeBord'> = {};
    repasSansFrais(equipage, 29);
    set({ vessel: { ...get().vessel!, provisions: lotsDeCale({ [BISCUITS]: 500 }, get().gameTime), porteurDeLEquipage: { regimeDeBord: equipage.regimeDeBord } } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 5, milesToday: 50, weather: { ...plan.sea!.weather, vent: 'calme-plat' } } } });
    continueSeaDayAfterCascade(get, set);
    const bande = get().pendingCascade!.participants.find((st) => st.kind === 'mer-scorbut')!;
    expect(bande.participants!.map((r) => [r.id, r.interactive])).toEqual([[WORLD_STEP_OWNER, true]]);
    imposerLesD100(41);
    get().jetLancer('cascadeEnBande', WORLD_STEP_OWNER);
    get().jetValider('cascade');
    expect(scorbutDeLEquipage(), 'd100 41 contre 40 : échec').toEqual(['scorbut']);
    expect(draineEtapes(get).map((e) => [e.kind, e.worldOwner]), 'la Durée se tire, puis la séquence des maladies se clôt').toEqual([['temps-de-maladie', true]]);
    expect(get().pendingRest, 'la journée avance jusqu’à la halte').toBeTruthy();
  });

  it('Scorbut : un jour de vivre frais remet le mois à zéro, aucun Test au 30e jour (MDG 75 l.29-31)', () => {
    journeeDeLEquipage(29, { [FRAIS]: 500 }, 99);
    expect(scorbutDeLEquipage()).toEqual([]);
    expect(get().vessel!.porteurDeLEquipage!.regimeDeBord).toEqual({ joursSansVivreFrais: 0, joursDeSoupe: 0 });
  });

  it('Scorbut : 15 jours de soupe mangée par l’équipage font son Test Facile, 80 (MDG 75 l.29)', () => {
    journeeDeLEquipage(29, { [SOUPE]: 500 }, 80, 14);
    expect(scorbutDeLEquipage(), 'le 15e jour de soupe est celui de la journée').toEqual([]);
    expect(get().vessel!.porteurDeLEquipage!.regimeDeBord!.joursDeSoupe, 'le mois de soupe repart à zéro après le Test').toBe(0);
  });

  it('Scorbut d’un Personnage : sa Durée ne décompte, soins compris, qu’au jour où il mange du frais, le repas écrit avant le pas de maladie (MDG 75 l.31)', () => {
    const [aLAuberge, enMer, soignant] = get().party;
    for (const h of [aLAuberge, enMer]) h.diseases = [maladieAuxDes('carence-de-test', makeRNG(2))!];
    soignant.skills = [...(soignant.skills ?? []).filter((s) => s.id !== 'guerison'), { id: 'guerison', advances: 10, characteristic: 'intelligence' }];
    const avant = aLAuberge.diseases![0].minutesLeft;
    feedFromMeal(aLAuberge);
    poserLInventaire(enMer, [...(enMer.items ?? []), itemFromTrappingById(BISCUITS, idsDeTest)!]);
    get().avancerLeTemps(MINUTES_PER_DAY);
    // LDB 09 l.265 ; MDG 75 l.31
    expect(aLAuberge.diseases![0].minutesLeft).toBe(avant - MINUTES_PER_DAY - (get().gameTime % MINUTES_PER_DAY));
    expect(enMer.diseases![0].minutesLeft).toBe(avant);
  });

  it('Résistance (Maladie) : chaque rangée de Test de contraction, PJ et équipage, porte la menace maladie — scorbut et tonneau exposé (LDB 10 l.1012-1016 ; MDG 75 l.8, l.29)', () => {
    moisSansFraisDuGroupe();
    const equipage: Pick<Combatant, 'regimeDeBord'> = {};
    repasSansFrais(equipage, 29);
    set({ vessel: { ...get().vessel!, waterLitres: 1000, tonneauContamine: { maladie: 'courante-de-test', litres: 130 }, provisions: lotsDeCale({ [BISCUITS]: 500 }, get().gameTime), porteurDeLEquipage: { regimeDeBord: equipage.regimeDeBord } } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 29, milesToday: 50, weather: { ...plan.sea!.weather, vent: 'calme-plat' } } } });
    continueSeaDayAfterCascade(get, set);
    const rangees = (kind: string) => get().pendingCascade!.participants.find((st) => st.kind === kind)!.participants!.map((r) => [r.id, r.menace]);
    const attendu = [...get().party.filter((h) => !h.dead).map((h) => [h.id, 'maladie']), [WORLD_STEP_OWNER, 'maladie']];
    expect(rangees('mer-tonneau-expose')).toEqual(attendu);
    expect(rangees('mer-scorbut')).toEqual(attendu);
  });

  it('Scorbut : 15 jours de soupe MANGÉE font le Test Facile du Personnage, la soupe portée sans être mangée non (MDG 75 l.29)', () => {
    const [mangeur, porteur] = get().party;
    repasSansFrais(mangeur, 30, 15);
    repasSansFrais(porteur, 30, 14);
    poserLInventaire(porteur, [...(porteur.items ?? []), itemFromTrappingById(SOUPE, idsDeTest)!]);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 5, milesToday: 50, weather: { ...plan.sea!.weather, vent: 'calme-plat' } } } });
    continueSeaDayAfterCascade(get, set);
    const bande = get().pendingCascade!.participants.find((st) => st.kind === 'mer-scorbut')!;
    const resistance = (h: Combatant) => testValue(h, { skill: { id: 'resistance' }, characteristic: 'endurance' });
    const cible = (h: Combatant) => bande.participants!.find((r) => r.id === h.id)!.target;
    expect(cible(mangeur)).toBe(resistance(mangeur) + modificateurDeDifficulte('facile', '4e'));
    expect(cible(porteur)).toBe(resistance(porteur) + modificateurDeDifficulte('intermediaire', '4e'));
    expect(bande.participants!.map((r) => r.id)).toEqual([mangeur.id, porteur.id]);
  });

  /**
   * #1479 — « À partir du moment où je dois faire un jet, il doit apparaitre. Y'a pas de "classe
   * spéciale" […] face a ... une maladie » (utilisateur, 2026-08-24). Le Scorbut est un Test de
   * Résistance porté par un héros que son joueur TIENT : sa fenêtre s'ouvre en solo comme ailleurs.
   */
  it('Scorbut : en solo jour-par-jour, la BANDE s’ouvre (M) — un jet subi n’est plus silencieux', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    moisSansFraisDuGroupe();
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 29, milesToday: 50 } } });
    continueSeaDayAfterCascade(get, set);
    const casc = get().pendingCascade!;
    expect(casc.purpose).toBe('seaScorbut');
    const bande = casc.participants.find((st) => st.kind === 'mer-scorbut')!;
    expect(bande, 'UNE bande, pas N étapes qui défilent pour le MÊME Test').toBeTruthy();
    expect(bande.participants).toHaveLength(get().party.filter((h) => !h.dead).length);
    expect(bande.participants!.every((r) => r.interactive), 'chaque porteur tient SA rangée').toBe(true);
    draineCascade(get);
    expect(get().pendingRest, 'la journée reprend une fois la bande jouée').toBeTruthy();
    expect(get().journal.some((l) => l.sorte === 'fait' && l.fait.genre === 'maladie' && l.fait.id === 'scorbut')).toBe(true);
  });

  it('Scorbut : sous ORDRES COMMANDÉS, aucune fenêtre — la journée va d’un trait jusqu’à la halte', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    moisSansFraisDuGroupe();
    set({ travelPlan: { ...plan, orders: { cadence: 'commande' }, sea: { ...plan.sea!, daysAtSea: 29, milesToday: 50 } } });
    continueSeaDayAfterCascade(get, set);
    expect(get().pendingCascade, 'traversée commandée = sans fenêtre (attendu validé en recette #1426)').toBeNull();
    expect(get().pendingRest).toBeTruthy();
    expect(get().journal.some((l) => l.sorte === 'fait' && l.fait.genre === 'maladie' && l.fait.id === 'scorbut'), 'jamais moins de TRACES').toBe(true);
  });

  it('Scorbut : AVEC siège MJ, l’étape SURFACE (V) — plus d’auto-résolution silencieuse ; la journée reprend après résolution', () => {
    set({ net: mjAuSiege1(get().net) });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    moisSansFraisDuGroupe();
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 29, milesToday: 50 } } });
    continueSeaDayAfterCascade(get, set);
    expect(get().pendingCascade).toBeTruthy();
    expect(get().pendingCascade!.purpose).toBe('seaScorbut');
    expect(get().pendingCascade!.participants.every((s) => s.kind === 'mer-scorbut')).toBe(true);
    let guard = 0;
    while (get().pendingCascade?.purpose === 'seaScorbut' && guard++ < 10) stepCascade();
    expect(get().pendingRest).toBeTruthy(); // jamais résolue en silence — la journée reprend malgré tout
    expect(get().journal.some((l) => l.sorte === 'fait' && l.fait.genre === 'maladie' && l.fait.id === 'scorbut')).toBe(true); // parité recap/journal avec le chemin inline
  });
});

/** ÉPUISEMENT : MDG 61 l.26, l.72 ; MDG 72 l.20-28, MDG 73 l.15 ; #1595 (issuecomment-6153321990). */
describe('Épuisement — les impliqués testent à la fin de la Période de travail (MDG 61 l.72, #1595)', () => {
  beforeEach(freshState);

  /** Joue les étapes, comme un joueur, jusqu'à la bande d'Épuisement ; `voie` tranche le choix de
   *  Progression (MDG 73 l.9), sinon son défaut. `undefined` si la journée se clôt sans la bande. */
  function jusquaLaBande(opts: { poser?: PoseDe; voie?: 'nav' | 'crew' }): CascadeStep | undefined {
    for (let i = 0; i < 120 && get().pendingCascade && get().pendingCascade!.purpose !== 'seaExhaustion'; i++) {
      avanceEtapeCascade(get, opts.poser, (st) => (st.kind === 'merProgressionChoix' ? opts.voie : undefined));
    }
    const casc = get().pendingCascade;
    return casc?.purpose === 'seaExhaustion' ? casc.participants.find((st) => st.kind === 'mer-epuisement') : undefined;
  }

  /** Temps clément du jour en cours (setup : la météo du lendemain se tire à la clôture). */
  const tempsClement = { temperature: 'mediane', precipitations: 'aucune', vent: 'brise-fraiche' } as const;

  /** Joue UNE journée par `runSeaDay`, comme un joueur, jusqu'à la bande d'Épuisement ; `undefined` si
   *  la journée se clôt sans elle. */
  function bandeDuJour(opts: { pace?: number; poser?: PoseDe; voie?: 'nav' | 'crew'; sea?: Partial<SeaVoyageState>; cadence?: 'jourParJour' | 'commande'; echoue?: string } = {}): CascadeStep | undefined {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: opts.cadence ?? 'jourParJour', ...(opts.pace ? { pace: opts.pace } : {}) })!;
    set({
      vessel: { ...get().vessel!, daysToEvent: 99 },
      travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 1, ...opts.sea, weather: { ...plan.sea!.weather, ...tempsClement, ...opts.sea?.weather } } },
    });
    if (opts.echoue) etatDuPeril('echoue', opts.echoue);
    runSeaDay(get, set);
    return jusquaLaBande(opts);
  }

  /** Clôt la journée en cours, dort (le bouton Repos), et joue le LENDEMAIN jusqu'à sa bande. */
  function bandeDuLendemain(opts: { voie?: 'nav' | 'crew' } = {}): CascadeStep | undefined {
    draineCascade(get);
    const sea = get().travelPlan!.sea!;
    set({
      vessel: { ...get().vessel!, daysToEvent: 99 },
      travelPlan: { ...get().travelPlan!, sea: { ...sea, weather: { ...sea.weather!, ...tempsClement }, meteoDue: undefined } },
    });
    get().fenetreValider('repos');
    return jusquaLaBande(opts);
  }

  it('un Timonier et un Mousse testent en Accessible ; la Vigie, le marin au repos et le passager ne testent pas', () => {
    const [timonier, mousse] = equipage(['timonier', 'mousse', 'vigie', 'repos', undefined], [0, 1]);
    const bande = bandeDuJour();
    expect(bande, 'la Période de travail à la voile ouvre la bande').toBeTruthy();
    expect(bande!.participants!.map((r) => r.id)).toEqual([timonier.id, mousse.id]);
    expect(bande!.participants!.map((r) => r.difficulty), 'jour non forcé').toEqual(['accessible', 'accessible']);
  });

  it('voie Navigation retenue : le barreur et son soutien de Voile, sans poste de propulsion, testent', () => {
    const [capitaine, navigateur] = equipage(['capitaine', 'navigateur', 'vigie'], [0, 1]);
    const bande = bandeDuJour({ voie: 'nav' });
    expect(bande, 'la Période de travail à la voile ouvre la bande').toBeTruthy();
    expect(bande!.participants!.map((r) => r.id)).toEqual([capitaine.id, navigateur.id]);
  });

  it('jour forcé avec un soutien : le soutien teste lui aussi, en Complexe', () => {
    const [capitaine, soutien] = equipage(['capitaine', 'repos', 'vigie'], [0, 1]);
    const bande = bandeDuJour({ pace: 1 });
    expect(bande!.participants!.map((r) => r.id)).toEqual([capitaine.id, soutien.id]);
    expect(bande!.participants!.map((r) => r.difficulty)).toEqual(['complexe', 'complexe']);
  });

  it('le lendemain, en voie d’équipage, l’ex-barreur sans poste de propulsion ne teste plus', () => {
    const [capitaine, navigateur] = equipage(['capitaine', 'navigateur', 'vigie'], [0, 1]);
    expect(bandeDuJour({ voie: 'nav' })!.participants!.map((r) => r.id), 'jour 1 : voie Navigation').toEqual([capitaine.id, navigateur.id]);
    expect(bandeDuLendemain({ voie: 'crew' }), 'jour 2 : personne n’a manié ni ne tient de poste de propulsion').toBeUndefined();
    expect(get().travelPlan!.sea!.daysAtSea, 'le lendemain s’est bien joué').toBe(3);
    expect(get().pendingRest).toBeTruthy();
  });

  it('un Mousse inconscient ne teste pas', () => {
    const [timonier] = equipage(['timonier', 'mousse'], [0, 1]);
    set({ party: get().party.map((h, i) => (i === 1 ? { ...h, conditions: [...h.conditions, { id: 'inconscient', value: 1 }] } : h)) } as never);
    expect(bandeDuJour()!.participants!.map((r) => r.id)).toEqual([timonier.id]);
  });

  it('un Capitaine qui a Forcé le rythme teste, en Complexe, que le Test de Voile soit gagné ou perdu', () => {
    for (const [de, issue] of [[1, 'reussite'], [100, 'echec']] as const) {
      freshState();
      const [capitaine] = equipage(['capitaine', 'vigie', 'repos'], [0]);
      const bande = bandeDuJour({ pace: 1, poser: (etape) => (etape.kind === 'mer-forcer-le-rythme' ? de : undefined) });
      expect(get().travelPlan!.sea!.paceToday, `rythme forcé : ${issue}`).toBe(issue);
      expect(get().travelPlan!.sea!.lines.filter((e) => e.sorte === 'compte'), `le gain se dit au jour : ${issue}`)
        .toEqual(issue === 'reussite' ? [{ sorte: 'compte', compte: { flux: 'voyage', quoi: 'rythmeForce', m: 1 } }] : []);
      expect(bande!.participants!.map((r) => r.id), 'le Capitaine a manié les voiles en forçant').toEqual([capitaine.id]);
      expect(bande!.participants!.map((r) => r.difficulty)).toEqual(['complexe']);
    }
  });

  it('affalé, encalminé, échoué ou à vapeur : aucune Période de travail, aucune bande', () => {
    const cas: [string, () => void, Parameters<typeof bandeDuJour>[0]][] = [
      ['affalé', () => {}, { sea: { weather: { vent: 'violente-tempete' } as SeaVoyageState['weather'] } }],
      ['encalminé', () => {}, { sea: { weather: { vent: 'calme-plat' } as SeaVoyageState['weather'] } }],
      ['échoué', () => {}, { echoue: 'bas-fonds' }],
      ['à vapeur', () => set({ vessel: { ...get().vessel!, upgrades: [{ id: 'propulsion-a-vapeur' }] } }), {}],
    ];
    for (const [nom, navire, opts] of cas) {
      freshState();
      equipage(['timonier', 'mousse'], [0, 1]);
      navire();
      expect(bandeDuJour(opts), nom).toBeUndefined();
      expect(get().pendingRest, `${nom} : la journée s’est close`).toBeTruthy();
    }
  });

  it('sous ordres COMMANDÉS, la bande se résout sans fenêtre et le compte rendu du jour montre le jet de chaque impliqué, sans le redire au journal (#4172)', () => {
    const [timonier, mousse, vigie] = equipage(['timonier', 'mousse', 'vigie'], [0, 1]);
    expect(bandeDuJour({ cadence: 'commande' })).toBeUndefined();
    expect(get().pendingCascade).toBeNull();
    expect(get().pendingRest).toBeTruthy();
    const auCompteRendu = (h: Combatant) => get().travelPlan!.log!.slice(-1)[0].entries!.filter((e) => e.id!.startsWith('mer-mer-epuisement') && e.actorId === h.id && e.d).length;
    expect([timonier, mousse, vigie].map(auCompteRendu)).toEqual([1, 1, 0]);
    expect(get().journal.filter((l) => jetDe({ skill: 'resistance' }).asymmetricMatch(l))).toEqual([]);
  });

  it('avec siège MJ, la bande SURFACE et la journée reprend après résolution', () => {
    equipage(['timonier', 'mousse'], [0, 1]);
    set({ net: mjAuSiege1(get().net) });
    expect(bandeDuJour(), 'la bande s’ouvre').toBeTruthy();
    draineCascade(get);
    expect(get().pendingRest).toBeTruthy();
  });
});

describe('Mal de mer — #460 (MDG 75 l.10-21, câblage jamais branché, cycle de maladie réutilisé)', () => {
  beforeEach(freshState);

  /** Bande du mal de mer de la maladie `diseaseId` : une rangée par porteur, chacune avec SON verdict. */
  const bandeMalDeMer = (rows: { id: string; success: boolean }[], diseaseId = 'mal-de-mer'): CascadeStep => ({
    id: 'x', kind: 'mer-mal-de-mer', label: fixtureText('x'), groupOwner: true, meta: { diseaseId },
    participants: rows.map((r) => ({ difficulty: 'intermediaire', teste: TESTE_DE_TEST, id: r.id, interactive: true, base: 40, target: 40, result: { roll: r.success ? 1 : 99, target: 40, sl: drFixe(r.success ? 6 : -6), success: verdictFixe(r.success) } })),
  });

  it.each(['mal-de-mer', 'mal-de-mer-temporaire'])('applier `mer-mal-de-mer` : la rangée en échec contracte %s (malaise, nausée), pas sa voisine', (diseaseId) => {
    const [a, b] = get().party;
    a.diseases = [];
    b.diseases = [];
    applierDe('mer-mal-de-mer')!(get, set, bandeMalDeMer([{ id: a.id, success: verdictFixe(false) }, { id: b.id, success: verdictFixe(true) }], diseaseId), a, { steps: [], index: 0 });
    const [heros, voisin] = [a.id, b.id].map((id) => get().party.find((h) => h.id === id)!);
    expect(heros.diseases?.map((d) => [d.id, d.symptoms.map((s) => s.symptom).sort()])).toEqual([[diseaseId, ['malaise', 'nausee']]]);
    expect(voisin.diseases ?? [], 'la réussite ne contracte rien').toHaveLength(0);
  });

  it('applier `mer-mal-de-mer` : réussir le Test du premier voyage immunise au `mal-de-mer` ; celui du mauvais temps, à rien (MDG 75 l.16-19)', () => {
    const [a, b] = get().party;
    a.diseases = [];
    b.diseases = [];
    a.maladiesSurvecues = [];
    b.maladiesSurvecues = [];
    applierDe('mer-mal-de-mer')!(get, set, bandeMalDeMer([{ id: a.id, success: verdictFixe(true) }]), a, { steps: [], index: 0 });
    applierDe('mer-mal-de-mer')!(get, set, bandeMalDeMer([{ id: b.id, success: verdictFixe(true) }], 'mal-de-mer-temporaire'), b, { steps: [], index: 0 });
    expect(get().party.flatMap((h) => h.diseases ?? [])).toHaveLength(0);
    expect([a.id, b.id].map((id) => get().party.find((h) => h.id === id)!.maladiesSurvecues)).toEqual([['mal-de-mer'], []]);
  });

  it('le premier jour appelle chaque PJ non-elfe et ajoute la bande de tempête selon l’ordre du vent', () => {
    for (const { cat, version } of cataloguesDuJour()) {
      banc.abandonner();
      freshState();
      set({ pendingSeaActivities: null });
      const getDuVoyage = () => ({ ...get(), catalogue: cat });
      const [heros, ...autres] = get().party;
      set({
        net: mjAuSiege1(get().net),
        party: [{
          ...heros,
          characteristics: { ...heros.characteristics, endurance: 40 },
          skills: [{ id: 'resistance', advances: 8, characteristic: 'endurance' }],
          activeEffects: [{
            label: 'Effet contre le mal de mer', bonus: 0, duration: { scale: 'permanent' },
            diseaseTestMod: { diseases: ['mal-de-mer'], amount: 7 },
          }],
        }, ...autres],
      });
      const plan = planEnMer(getDuVoyage, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 0, weather: { ...plan.sea!.weather, vent: 'vent-modere' } } } });
      continueSeaDayAfterCascade(getDuVoyage, set);
      expect(get().pendingCascade).toBeTruthy();
      expect(get().pendingCascade!.purpose).toBe('seaScorbut');
      const bandes = get().pendingCascade!.participants.filter((s) => s.kind === 'mer-mal-de-mer');
      expect(bandes.map((b) => b.id)).toEqual(version === 'A' ? ['mer-mal-de-mer-premier'] : ['mer-mal-de-mer-premier', 'mer-mal-de-mer-tempete']);
      if (version === 'B') {
        expect(bandes[1].participants?.map((r) => [r.id, r.difficulty])).toEqual(get().party.map((h) => [h.id, 'intermediaire']));
      }
      expect(bandes[0].participants!.map((r) => r.id)).toEqual(get().party.map((h) => h.id));
      expect(bandes[0].participants![0]).toMatchObject({
        base: 48, target: 45, difficulty: 'complexe', menace: 'maladie',
        mods: expect.arrayContaining([expect.objectContaining({ label: 'Effet contre le mal de mer', value: 7 })]),
      });
    }
  });

  it('le héros dispensé du premier jour n’y a pas de rangée, et le journal le dit ; la tempête l’appelle, avec l’Avantage (CRB 021 l.562)', () => {
    const origine = get().catalogue;
    banc.recomposer(catalogueDeTest({ ...livreDe(origine), 'talents.json': [...origine['talents.json'], {
      id: 'marin-du-banc', type: 'talents', label: 'Marin du banc', source: { book: 'core-rulebook-5e', page: 1 }, max: 1,
      test: { matches: [
        { skill: { id: 'resistance' }, contexte: 'premierJourEnMer', donne: 'dispense' },
        { skill: { id: 'resistance' }, contexte: 'tempeteEnMer', donne: 'avantage' },
      ] },
    }] }));
    const [porteur, ...autres] = get().party;
    const party = [{ ...porteur, talents: [...porteur.talents, { talentId: 'marin-du-banc', times: 1 }] }, ...autres];
    const dit = [{ sorte: 'sansObjet', nom: porteur.label, raison: { motif: 'dispenseDuTest', talent: 'marin-du-banc' } }];
    const jour = (vent: 'vent-modere' | 'vent-violent') => {
      set({ net: mjAuSiege1(get().net), party, pendingCascade: null, journal: [] });
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 0, weather: { ...plan.sea!.weather, vent } } } });
      continueSeaDayAfterCascade(get, set);
      const bandes = get().pendingCascade!.participants.filter((s) => s.kind === 'mer-mal-de-mer');
      return bandes.map((b) => b.participants!.map((r) => [r.id, cibleDe(r).sources.map((x) => [x.sens, x.cause])]));
    };
    const sans = autres.map((h) => [h.id, []]);
    expect(jour('vent-modere')).toEqual([sans]);
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual(dit);
    const appele = [[porteur.id, [['avantage', 'talents/marin-du-banc']]], ...sans];
    expect(jour('vent-violent')).toEqual([appele, appele]);
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([]);
  });

  it('mauvais temps (Vent violent ou plus, l.218) → une bande `mer-mal-de-mer`, même hors 1er jour', () => {
    set({ net: mjAuSiege1(get().net) });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 5, weather: { ...plan.sea!.weather, vent: 'vent-violent' } } } });
    continueSeaDayAfterCascade(get, set);
    expect(get().pendingCascade).toBeTruthy();
    const bande = get().pendingCascade!.participants.find((s) => s.kind === 'mer-mal-de-mer');
    expect(bande?.participants).toHaveLength(get().party.length);
    expect(bande?.participants?.map((r) => r.difficulty)).toEqual(get().party.map(() => 'intermediaire'));
  });

  it('ni 1er jour ni mauvais temps → aucune étape `mer-mal-de-mer` (jour de routine)', () => {
    set({ net: mjAuSiege1(get().net) });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 5, weather: { ...plan.sea!.weather, vent: 'calme-plat' } } } });
    continueSeaDayAfterCascade(get, set);
    expect(get().pendingCascade).toBeNull();
    expect(get().pendingRest).toBeTruthy();
  });

  it('Personnage elfe (`hauts-elfes`) IMMUNISÉ (l.215) : aucune étape posée, même au 1er jour + mauvais temps', () => {
    set({ net: mjAuSiege1(get().net) });
    const party = get().party.map((h) => ({ ...h, species: 'hauts-elfes' }));
    set({ party });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 0, weather: { ...plan.sea!.weather, vent: 'vent-violent' } } } });
    continueSeaDayAfterCascade(get, set);
    // Aucune maladie déclenchée du tout ce jour (ni tonneau — pas d'eau suivie — ni scorbut) : routine.
    expect(get().pendingCascade).toBeNull();
    expect(get().pendingRest).toBeTruthy();
  });

  it('l’immunité suit le groupe `elfe` de l’espèce (`grantGroups`), pas son id : groupe retiré → testé', () => {
    set({ net: mjAuSiege1(get().net) });
    const { catalogue } = get();
    banc.recomposer(catalogueDeTest({
      ...livreDe(catalogue),
      'species.json': catalogue['species.json'].map((espece) => espece.id === 'hauts-elfes'
        ? { ...espece, grantGroups: espece.grantGroups.filter((groupe) => groupe !== 'elfe') }
        : espece),
    }));
    set({ party: get().party.map((h) => ({ ...h, species: 'hauts-elfes' })) });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 0, weather: { ...plan.sea!.weather, vent: 'calme-plat' } } } });
    continueSeaDayAfterCascade(get, set);
    const bandes = get().pendingCascade?.participants.filter((s) => s.kind === 'mer-mal-de-mer') ?? [];
    expect(bandes).toHaveLength(1);
  });

  it('déjà immunisé au `mal-de-mer` → aucune bande du premier voyage', () => {
    set({ net: mjAuSiege1(get().net) });
    const party = get().party.map((h) => ({ ...h, maladiesSurvecues: ['mal-de-mer'] }));
    set({ party });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 0, weather: { ...plan.sea!.weather, vent: 'calme-plat' } } } });
    continueSeaDayAfterCascade(get, set);
    expect(get().pendingCascade).toBeNull();
    expect(get().pendingRest).toBeTruthy();
  });

  it('immunisé au `mal-de-mer` : toujours appelé à la bande du mauvais temps, de sa maladie (MDG 75 l.17, l.19)', () => {
    set({ net: mjAuSiege1(get().net) });
    set({ party: get().party.map((h) => ({ ...h, maladiesSurvecues: ['mal-de-mer'] })) });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 0, weather: { ...plan.sea!.weather, vent: 'vent-violent' } } } });
    continueSeaDayAfterCascade(get, set);
    const bandes = get().pendingCascade?.participants.filter((s) => s.kind === 'mer-mal-de-mer') ?? [];
    expect(bandes.map((b) => [b.id, b.meta?.diseaseId, b.participants?.map((r) => r.id)])).toEqual([
      ['mer-mal-de-mer-tempete', 'mal-de-mer-temporaire', get().party.map((h) => h.id)],
    ]);
  });
});

describe('Tonneau d\'eau contaminé — #460 (MDG 75 l.8, `vessel.waterLitres` seul — la petite bière y échappe)', () => {
  beforeEach(freshState);

  /** Une journée de mer jour par jour, solo, mer calme : seul le tonneau (et ce que le test pose) met un Test en jeu. */
  function journeeAuTonneau(maladie?: string): void {
    set({ vessel: { ...get().vessel!, waterLitres: 1000, ...(maladie ? { tonneauContamine: { maladie, litres: 130 } } : {}) } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 5, weather: { ...plan.sea!.weather, vent: 'calme-plat' } } } });
    continueSeaDayAfterCascade(get, set);
  }
  const bandeDuTonneau = (kind: GenreDeCascade) => get().pendingCascade!.participants.find((s) => s.kind === kind)!;
  const actif = (id: string) => maladieAuxDes(id, makeRNG(1), { incubation: 'instant' })!;

  /** Joue la rangée `pid` au verbe, d100 imposé, puis valide la bande. */
  function jouerLaRangee(pid: string, de: number): void {
    imposerLesD100(de);
    get().jetLancer('cascadeEnBande', pid);
    get().jetValider('cascade');
  }

  it('PJ porteur ACTIF de peste noire : SA rangée de contamination, son échec contamine le tonneau en perce', () => {
    const party = [...get().party];
    party[0] = { ...party[0], diseases: [actif('grande-peste-de-test')] };
    set({ party });
    journeeAuTonneau();
    const bande = bandeDuTonneau('mer-tonneau-contamine');
    expect(bande.participants!.map((r) => r.id)).toEqual([party[0].id]);
    expect(bande.actorId).toBe(party[0].id);
    jouerLaRangee(party[0].id, 99);
    expect(get().vessel!.tonneauContamine).toMatchObject({ maladie: 'grande-peste-de-test' });
  });

  it('l’équipage collectif porteur ACTIF de vérole urticante fait le Test à 40 ; l’échec contamine le tonneau (MDG 75 l.8 ; #4243)', () => {
    set({ vessel: { ...get().vessel!, porteurDeLEquipage: { diseases: [actif('verole-de-test')] } } });
    journeeAuTonneau();
    const [rangee] = bandeDuTonneau('mer-tonneau-contamine').participants!;
    expect(rangee.id).toBe(WORLD_STEP_OWNER);
    expect(rangee.target, 'valeur maison 40, Intermédiaire (+0)').toBe(40);
    expect(rangee.interactive, 'jour par jour : le siège qui tient le monde la joue').toBe(true);
    jouerLaRangee(WORLD_STEP_OWNER, 41);
    expect(get().vessel!.tonneauContamine).toMatchObject({ maladie: 'verole-de-test' });
  });

  it('le tonneau contaminé le reste jusqu’à ce qu’il soit vide : quiconque y boit entre-temps s’y expose (MDG 75 l.8 ; MDG 76 l.9)', () => {
    const { total } = shipboardSouls(get());
    const parJour = total * dailyWaterLitres(planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!.sea!.weather.temperature, get().catalogue);
    const jour = (litres: number) => {
      set({ pendingCascade: null, vessel: { ...get().vessel!, waterLitres: 1000, tonneauContamine: { maladie: 'courante-de-test', litres } } });
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 5, weather: { ...plan.sea!.weather, vent: 'calme-plat' } } } });
      continueSeaDayAfterCascade(get, set);
      return [bandeDuTonneau('mer-tonneau-expose')?.kind, get().vessel!.tonneauContamine?.litres];
    };
    expect(jour(parJour + 3)).toEqual(['mer-tonneau-expose', 3]);
    expect(jour(3)).toEqual(['mer-tonneau-expose', undefined]);
  });

  it('rangée de contamination réussie → le tonneau reste sain', () => {
    set({ vessel: { ...get().vessel!, porteurDeLEquipage: { diseases: [actif('verole-de-test')] } } });
    journeeAuTonneau();
    jouerLaRangee(WORLD_STEP_OWNER, 40);
    expect(get().vessel!.tonneauContamine).toBeUndefined();
  });

  it('PARITÉ : les 5 maladies contaminant le tonneau le DÉCLARENT en donnée, et elles seules (MDG 75 l.8 ; LSS 61 l.95-103)', () => {
    const declares = MALADIES_LIVREES.filter((m) => 'contaminatesWaterBarrel' in m && m.contaminatesWaterBarrel).map((m) => m.id).sort();
    expect(declares).toEqual(['courante-galopante', 'fievre-du-ventre-noir', 'flux-sanglant', 'peste-noire', 'verole-urticante']);
  });

  it('SANS tonneau d\'eau suivi (`vessel.waterLitres` absent) → aucune étape de tonneau, même avec un porteur actif', () => {
    set({ net: mjAuSiege1(get().net) });
    const party = [...get().party];
    party[0] = { ...party[0], diseases: [actif('grande-peste-de-test')] };
    set({ party }); // vessel.waterLitres reste undefined (freshState)
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 5, weather: { ...plan.sea!.weather, vent: 'calme-plat' } } } });
    continueSeaDayAfterCascade(get, set);
    expect(get().pendingCascade).toBeNull();
    expect(get().pendingRest).toBeTruthy();
  });

  it.each(['courante-de-test', 'flux-de-test'])('tonneau contaminé par %s : Endurance Facile des PJ et seuil de l’équipage (MDG 75 l.8 ; LDB 20 l.41, l.62)', (diseaseId) => {
    const [heros, ...autres] = get().party;
    set({ party: [{
      ...heros,
      characteristics: { ...heros.characteristics, endurance: 40 },
      skills: [{ id: 'resistance', characteristic: 'endurance', advances: 17 }],
      activeEffects: [{ label: 'Effet contre la maladie', bonus: 0, duration: { scale: 'permanent' }, diseaseTestMod: { diseases: [diseaseId], amount: 3 } }],
    }, ...autres] });
    journeeAuTonneau(diseaseId);
    const bande = bandeDuTonneau('mer-tonneau-expose');
    expect(bande.participants!.map((r) => r.id)).toEqual([...get().party.map((h) => h.id), WORLD_STEP_OWNER]);
    const [premier] = bande.participants!;
    expect(premier).toMatchObject({
      label: 'Endurance', base: 40, target: 83, menace: 'maladie',
      mods: expect.arrayContaining([expect.objectContaining({ label: 'Effet contre la maladie', value: 3 })]),
    });
    const equipage = bande.participants!.find((r) => r.id === WORLD_STEP_OWNER)!;
    expect(equipage).toMatchObject({ base: regle('mer-resistance-de-l-equipage', get().catalogue), menace: 'maladie' });
  });

  it('exposition : l’équipage collectif qui échoue porte la maladie du tonneau (`porteurDeLEquipage`)', () => {
    journeeAuTonneau('courante-de-test');
    for (const h of get().party) get().jetLancer('cascadeEnBande', h.id);
    jouerLaRangee(WORLD_STEP_OWNER, 99);
    expect((get().vessel!.porteurDeLEquipage?.diseases ?? []).map((d) => d.id)).toEqual(['courante-de-test']);
  });

  it('exposition : un PJ qui échoue contracte la maladie, un PJ qui réussit non', () => {
    const [perdant, gagnant] = get().party;
    journeeAuTonneau('courante-de-test');
    imposerLesD100(99, 1);
    get().jetLancer('cascadeEnBande', perdant.id);
    get().jetLancer('cascadeEnBande', gagnant.id);
    for (const h of get().party.slice(2)) get().jetLancer('cascadeEnBande', h.id);
    get().jetLancer('cascadeEnBande', WORLD_STEP_OWNER);
    get().jetValider('cascade');
    const maladiesDe = (id: string) => (get().party.find((h) => h.id === id)!.diseases ?? []).map((d) => d.id);
    expect(maladiesDe(perdant.id)).toEqual(['courante-de-test']);
    expect(maladiesDe(gagnant.id)).toEqual([]);
  });

  it('un porteur DÉJÀ atteint de la maladie du tonneau n\'est PAS re-testé (`contractionDue`)', () => {
    const party = [...get().party];
    party[0] = { ...party[0], diseases: [actif('courante-de-test')] };
    set({ party });
    journeeAuTonneau('courante-de-test');
    expect(bandeDuTonneau('mer-tonneau-expose').participants!.map((r) => r.id)).toEqual([...party.slice(1).map((h) => h.id), WORLD_STEP_OWNER]);
  });
});
