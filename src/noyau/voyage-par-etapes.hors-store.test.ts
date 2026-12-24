/**
 * LE VOYAGE PAR ÉTAPES (EDOC 08 l.9) : le nombre d'Étapes se fixe au départ du trajet (EDOC 08 l.23, l.25), puis chaque
 * Étape se joue une fois sur sa part du trajet — Météo (l.50), Activités (l.131) et Rencontre à son ouverture, Exposition
 * à sa fin (l.90) — quel que soit le nombre de jours de marche (LDB 51 l.193-195), qui restent ceux du Livre de base avec
 * leurs péripéties (LDB 51 l.208).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { describe, it, expect, beforeEach, vi, onTestFinished } from 'vitest';
import { candidatsDuTest, ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng, seedBattleRng } from './battleRng';
import { avanceEtapeCascade, type PoseDe } from './cascade.testkit';
import { MALADIE_DE_TEST, TEMPERATURES_DE_TEST, TEMPS_DE_TEST } from './meteoDuLieu.testkit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import {
  tableStepDef,
  fenetreDesParticipants,
} from './cascade';
import { avecLesTables } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { tableTotale } from '../lib/tableTotale';
import { garanti } from '../lib/garanti';
import { creditBourse } from './bourseFlow';
import { campaignStart, fromDate, joursParSemaine, toDate } from '../engine/clock';
import { emptyScene } from './monde/scene';
import type { MapRouteTrace, Region, WorldMap } from './worldMap';
import type { Combatant } from '../engine/types';
import type { Possession } from '../engine/possession';
import { currentSeason, type Weather } from '../engine/travelStages';
import { devisDeTrajet, type TravelRecapDay } from './travelFlow';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { bibliothequeDe, livreAugmente, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import {
  LIVRE_DES_PROFILS,
  tablesDEtapeDeFixture,
  type RangeeDEtape,
  CARTE_DE_FIXTURE,
  DEUX_SAISONS,
  EMPIRE,
  JUNGLE,
  LIVRE_DE_LA_CARTE,
  LIVRE_DES_DEUX_SAISONS,
  SAISON_INONDEE,
  SAISON_SECHE,
  ORIENTATION_A_LA_CARTE,
  ORIENTATION_DIFFICILE,
  ORIENTATION_INTERMEDIAIRE,
  TEST_AVANCE_AU_DEPART,
  ORIENTATION_REFUSEE,
  CALENDRIER_DE_FIXTURE,
  saisonsDuCalendrierDeFixture,
} from '../engine/profilsDeVoyageDeTest.testkit';
import { applyOps } from '../engine/ops';
import { entreeDeRefus } from '../engine/journal';
import { itemLabel } from '../engine/items';
import { evalCondition } from '../engine/flowCore';
import { conditionCtxDe } from './bourseFlow';
import { previsualiserLeTest } from './combatEffects';
import { refusDOpDuMonde } from './opsDuMonde';
import { mecaniqueDe, REGIMES_DE_SCENE } from '../data/schemas/grammaire/mecanique';
import { testeDeLaCle } from '../engine/skills';
import { libelleDuTeste } from './rollSeam';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const get = () => banc.getState();

const SOURCE = { book: 'livre-des-etapes', page: 1 } as const;
/** Le coche de fixture : un passage payant au Mouvement 6. */
const COCHE = 'coche-de-fixture';

/** Ce qu'un banc change au catalogue des Étapes : les rangées de Météo de chaque saison, la conséquence de chaque
 *  Rencontre, le retrait des Activités de voyage. */
interface Variante {
  meteos?: readonly { min: number; max: number | null; weather: { id: Weather } }[];
  consequence?: RangeeDEtape['consequence'];
  sansActivite?: boolean;
  /** La règle `voyage-etapes-duree` allumée. */
  dureeDEtape?: boolean;
}

/** Le catalogue du banc des Étapes : la règle `voyage-etapes` et ses réglages posés ; la bête de fixture à Mouvement 8 ;
 *  le coche ; le profil à deux saisons et ses saisons ; chaque saison du calendrier de fixture tire la Pluie (Exposition « difficile ») ; chaque table de Rencontre au d6 ne porte qu'une
 *  rangée sans suite ; la `variante` posée. */
function livreDesEtapes(voyageParEtapes: boolean, variante: Variante): Catalogue {
  const fond = get().catalogue;
  return catalogueDeTest({
    ...bibliothequeDe(fond),
    ...LIVRE_DES_PROFILS,
    'profils-de-voyage.json': [...LIVRE_DES_PROFILS['profils-de-voyage.json'], LIVRE_DE_LA_CARTE.profil, LIVRE_DES_DEUX_SAISONS.profil],
    'trappings.json': [...fond['trappings.json'], LIVRE_DE_LA_CARTE.carte],
    regles: { ...fond.composition.regles, 'voyage-etapes': voyageParEtapes, 'voyage-etapes-km-par-etape': 50, 'voyage-etapes-supplementaires': false, 'voyage-etapes-groupe-lent': 1, 'voyage-attraper-froid': true, 'voyage-allures': true, 'voyage-etapes-duree': variante.dureeDEtape ?? false },
    'books.json': [...fond['books.json'], { id: SOURCE.book, type: 'books', label: 'Le livre des Étapes', abbr: 'TEST', language: 'VF', folder: null }],
    ...livreAugmente(fond, { ...LIVRE_DE_LA_BETE, 'montures.json': LIVRE_DE_LA_BETE['montures.json']!.map((m) => ({ ...m, m: 8 })) }),
    ...(variante.sansActivite ? { 'activities.json': fond['activities.json'].filter((a) => !a.contexts.includes('voyage')) } : {}),
    'vehicles.json': [...fond['vehicles.json'], { id: COCHE, type: 'vehicles', label: 'Coche de fixture', source: SOURCE, travel: { movement: 6, classes: [{ id: 'interieur', label: 'Intérieur', brassPerKm: 1 }] }, voies: [{ voie: { id: 'terrestre' } }] }],
    'maladies.json': [...fond['maladies.json'], MALADIE_DE_TEST],
    'weather.json': {
      ...fond['weather.json'],
      seasons: [
        ...saisonsDuCalendrierDeFixture(variante.meteos ?? [{ min: 1, max: null, weather: { id: 'pluie' } }], { n: 1, sides: 100 }),
        ...LIVRE_DES_DEUX_SAISONS.saisons,
      ],
      conditions: fond['weather.json'].conditions.map(({ id }) => ({ id, label: `Météo ${id}`, icon: 'meteo/beau', ...(id === 'pluie' ? { temperature: TEMPS_DE_TEST[0].temperature } : {}) })),
      temperatures: [...fond['weather.json'].temperatures, ...TEMPERATURES_DE_TEST],
      physicalTestChars: [],
    },
    'tables.json': [...fond['tables.json'], ...tablesDEtapeDeFixture({ n: 1, sides: 6 }, (categorie) => [{
      min: 1, max: 6, id: `rencontre-${categorie}`, label: 'Une rencontre', ...(variante.consequence ? { consequence: variante.consequence } : {}),
    }])],
  });
}

/** Hilda, Mouvement 4, s'approvisionne (Survie 70) : au dé de 5, son Succès tire une Rencontre. EDOC 08 l.182 */
const hilda = (): Combatant => (blessuresSurLeProfil({
  id: 'h', label: 'Hilda', kind: 'heros',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
  wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [{ id: 'survie-en-exterieur', advances: 40 } as never], talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  items: [], movement: 4, travelRole: { activityId: 'approvisionnement' },
}) as Combatant);

/** La région de la route quand elle déclare un profil de voyage (`poser`), sa région mère, et une région disjointe. */
const REGION = regionDeTest('region-des-etapes');
const REGION_MERE = regionDeTest('region-mere-des-etapes');
const REGION_DISJOINTE = regionDeTest('region-disjointe-des-etapes');

/** Pose le trajet `route` de A à B sous le catalogue des Étapes et sa `variante`, Hilda au départ ; sous `profil`, la
 *  route traverse une région qui déclare ce profil de voyage, et dont la région mère déclare le Savoir `savoir`, sinon
 *  elle lit le profil par défaut. */
function poser(route: Partial<MapRouteTrace>, voyageParEtapes = true, variante: Variante = {}, profil?: NonNullable<Region['profilDeVoyage']>['id'], savoir?: string): void {
  banc.recomposer(livreDesEtapes(voyageParEtapes, variante));
  seedBattleRng(7);
  const scene = (id: string) => { const s = emptyScene('scene-test', 10, 10); s.id = id; s.label = id; return s; };
  const worldMap: WorldMap = { id: 'c', label: 'c',
    ...(profil ? { regions: [
      { id: REGION_MERE, label: 'Reikland', ...(savoir ? { savoir, provenanceDuSavoir: { maison: 'Banc des Étapes.' } } : {}) },
      { id: REGION, label: 'Région', parent: { id: REGION_MERE }, profilDeVoyage: { id: profil }, provenanceDuProfilDeVoyage: { maison: 'Banc des Étapes.' } },
      { id: REGION_DISJOINTE, label: 'Kislev' },
    ] } : {}),
    places: [
    { id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'lieu-a' } },
    { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'lieu-b' } },
  ], routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 120, modes: ['pied', COCHE], perilDie: 0, ...(profil ? { region: { id: REGION } } : {}), ...route }] };
  banc.setState({ party: [hilda()], gameTime: campaignStart(), travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
  get().chargerLeProjet({ scenes: [scene('lieu-a'), scene('lieu-b')], entryId: 'lieu-a', worldMap, projet: null });
  banc.setState({ gameTime: campaignStart() });
}

/** Une route de `etapes` Étapes, valeur de scénario à sa provenance. */
const enEtapes = (etapes: number): Partial<MapRouteTrace> => ({ etapes, provenances: { etapes: { maison: 'Banc des Étapes.' } } });

describe('le nombre d’Étapes se fixe au départ du trajet, sur sa route et le groupe en route ; EDOC 08 l.23, l.25', () => {
  const bete: Possession = { uid: 'm1', ownerId: 'h', nature: 'bete', ref: { id: BETE_DE_FIXTURE }, learnedTraits: ['dresse-monture'], location: { kind: 'avec-son-proprietaire' }, items: [] } as Possession;
  const MOYENS = [
    { moyen: 'à pied, Mouvement 4', mode: 'pied', montee: false, sansMoitie: true },
    { moyen: 'en selle, Mouvement 8', mode: 'monture', montee: true, sansMoitie: false },
    { moyen: 'en coche, Mouvement 6', mode: COCHE, montee: false, sansMoitie: true },
  ] as const;
  // 120 km sans base : trois Étapes de 50 km au plus ; la base de la route, quatre.
  for (const { moyen, mode, montee, sansMoitie } of MOYENS) for (const [base, route, etapes] of [['de la route', enEtapes(4), 4], ['des km', {}, 3]] as const) {
    it(`${moyen}, base ${base} : ${sansMoitie ? etapes : Math.floor(etapes / 2)} Étapes`, () => {
      poser(route);
      if (montee) banc.setState({ possessions: [bete] });
      creditBourse(get, banc.setState, 'h', { gold: 50, silver: 0, brass: 0 });
      get().partirEnVoyage('r1', mode, { cadence: 'jourParJour' });
      expect(get().travelPlan?.mode, `prémisse : le trajet part ${moyen}`).toBe(mode);
      expect(get().travelPlan?.etapes).toBe(sansMoitie ? etapes : Math.floor(etapes / 2));
    });
  }
});

/** Les étapes appliquées des genres relevés, chacune avec les km de son jour de route, son Étape et le `mod` de sa table. */
const RELEVES = ['etapeOrientation', 'etape-meteo', 'etapePosteEnBande', 'rencontreDeVoyage', 'etapeFinDEtape', 'etapeExposition', 'rencontreDeVoyageDuJour'];
type Applier = NonNullable<ReturnType<typeof tablesDuJeu>['appliers'][string]>;
type Jouee = { kind: string; jour: number; kmFrom: number; kmTo: number; etape: unknown; mod: number };
function relever(): Jouee[] {
  const jouees: Jouee[] = [];
  const jeu = tablesDuJeu().appliers;
  const espion = (kind: string): Applier => (g, s, step, h, sctx) => {
    const plan = garanti(g().travelPlan, kind, 'trajet en cours');
    const jour = garanti(plan.recap?.days[plan.recap.days.length - 1], kind, 'jour en cours');
    jouees.push({ kind: step.kind, jour: plan.log?.length ?? 0, kmFrom: jour.kmFrom, kmTo: jour.kmTo, etape: step.meta?.etape, mod: step.table?.mod ?? 0 });
    return garanti(jeu[kind], kind, 'applier')(g, s, step, h, sctx);
  };
  avecLesTables({ appliers: { ...jeu, ...tableTotale(RELEVES, (kind) => espion(kind)) } });
  return jouees;
}

/** Le d100 du prochain Test de scène lancé (`jeterLeTest`), consommé par ce seul jet. */
let prochainD100: number | undefined;

/** Part à pied, chaque dé à 5 (au plus la face haute), sauf le d100 que `jeterLeTest` pose. */
function partir(): void {
  prochainD100 = undefined;
  const des = vi.spyOn(battleRng(), 'int').mockImplementation((min, max) => {
    const d100 = prochainD100;
    prochainD100 = undefined;
    return d100 ?? Math.max(min, Math.min(max, 5));
  });
  onTestFinished(() => des.mockRestore());
  get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
}

/** Joue le trajet jusqu'à l'arrivée, chaque dé à 5 (au plus la face haute) sauf ceux que `poserLeDe` pose : chaque Test
 *  réussit, aucune péripétie ne tombe sur son seuil ; rend le nombre de jours de route. */
function voyagerJusquALArrivee(poserLeDe?: PoseDe): number {
  partir();
  return poursuivreJusquALArrivee(poserLeDe);
}

/** Poursuit le trajet parti (`partir`) jusqu'à l'arrivée ; rend le nombre de jours de route. */
function poursuivreJusquALArrivee(poserLeDe?: PoseDe): number {
  let jours = 0;
  log = [];
  for (let i = 0; i < 400 && get().travelPlan; i++) {
    jours = Math.max(jours, (get().travelPlan?.log?.length ?? 0) + 1);
    if (get().pendingCascade) avanceEtapeCascade(get, poserLeDe);
    else if (get().pendingTest) { get().jetLancer('test'); get().jetValider('test'); }
    else if (get().pendingRest) get().fenetreValider('repos');
    else banc.reprendreTout();
    if (get().travelPlan?.log) log = get().travelPlan!.log!;
  }
  expect(get().travelPlan, 'prémisse : le trajet arrive').toBeNull();
  return jours;
}

/** Les jours clos du dernier trajet joué (`voyagerJusquALArrivee`). */
let log: TravelRecapDay[] = [];

const compte = (jouees: readonly { kind: string }[], kind: string) => jouees.filter((j) => j.kind === kind).length;

describe('chaque Étape se joue une fois sur sa part du trajet ; EDOC 08 l.9, l.50, l.90, l.131', () => {
  it('120 km en trois Étapes, à pied : Météo, Activités et Rencontre à l’ouverture de chacune, Exposition à sa fin, péripéties chaque jour', () => {
    poser({ ...enEtapes(3), perilDie: 8 });
    const jouees = relever();
    const jours = voyagerJusquALArrivee();
    expect(jours, 'prémisse : plus de jours que d’Étapes').toBeGreaterThan(3);
    expect(['etape-meteo', 'etapePosteEnBande', 'rencontreDeVoyage', 'etapeFinDEtape'].map((k) => [k, compte(jouees, k)])).toEqual([
      ['etape-meteo', 3], ['etapePosteEnBande', 3], ['rencontreDeVoyage', 3], ['etapeFinDEtape', 3],
    ]);
    // L'Étape k s'ouvre le jour dont la marche passe ses k × 40 km.
    const ouvertures = jouees.filter((j) => j.kind === 'etape-meteo');
    expect(ouvertures.map((j, k) => j.kmFrom <= k * 40 && (k === 0 || k * 40 < j.kmTo)), 'chaque Météo au jour qui passe le seuil de son Étape').toEqual([true, true, true]);
    // Sans tente ni manteau sous la Pluie, la fin de chaque Étape fait tenter son Exposition à Hilda.
    const genres = jouees.filter((j) => j.kind === 'etapeFinDEtape' || j.kind === 'etapeExposition').map((j) => j.kind);
    expect(genres, 'chaque fin d’Étape joue son Exposition').toEqual(['etapeFinDEtape', 'etapeExposition', 'etapeFinDEtape', 'etapeExposition', 'etapeFinDEtape', 'etapeExposition']);
    expect(jouees.filter((j) => j.kind === 'etapeFinDEtape').map((j) => j.kmTo).slice(-1), 'l’arrivée clôt la dernière').toEqual([120]);
    expect(compte(jouees, 'rencontreDeVoyageDuJour'), 'une péripétie tirée par jour de route').toBe(jours);
  });

  it('40 km en quatre Étapes : un jour qui passe plusieurs seuils les ouvre toutes, dans l’ordre, la fin de chacune avant la suivante', () => {
    poser({ ...enEtapes(4), km: 40 });
    const jouees = relever();
    const jours = voyagerJusquALArrivee();
    expect(jours, 'prémisse : deux jours de route').toBe(2);
    expect(jouees.filter((j) => j.kind === 'etape-meteo' || j.kind === 'etapeFinDEtape').map((j) => [j.kind, j.jour])).toEqual([
      ['etape-meteo', 0], ['etapeFinDEtape', 0], ['etape-meteo', 0], ['etapeFinDEtape', 0], ['etape-meteo', 0],
      ['etapeFinDEtape', 1], ['etape-meteo', 1], ['etapeFinDEtape', 1],
    ]);
    expect(compte(jouees, 'etapePosteEnBande')).toBe(4);
  });

  it('une Rencontre qui décale le prochain jet de Météo le verse à l’Étape suivante, ouverte le même jour ; EDOC 08 l.230', () => {
    poser({ ...enEtapes(4), km: 40 }, true, { consequence: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'meteoDuProchainJet', mod: 40 }] } } });
    const jouees = relever();
    voyagerJusquALArrivee();
    expect(jouees.filter((j) => j.kind === 'etape-meteo').map((j) => [j.etape, j.jour, j.mod]), 'trois Étapes ouvertes le premier jour, chacune après la Rencontre de la précédente').toEqual([
      [0, 0, 0], [1, 0, 40], [2, 0, 40], [3, 1, 40],
    ]);
  });

  it('120 km en trois Étapes, Hilda en Plein air : chaque jour porte la Météo et le Plein air de son Étape ; EDOC 08 l.50, l.90, l.141', () => {
    poser(enEtapes(3), true, { meteos: [{ min: 1, max: 50, weather: { id: 'pluie' } }, { min: 51, max: null, weather: { id: 'beau' } }] });
    banc.setState({ party: [{ ...hilda(), travelRole: { activityId: 'plein-air' } }] });
    setDesFixes(true);
    onTestFinished(resetDesFixes);
    // Pluie, Beau, Pluie ; le Plein air de la première Étape échoue.
    const METEOS = [10, 80, 10];
    const etapeEnCours = () => get().travelPlan?.stage?.index;
    const jours = voyagerJusquALArrivee((etape, rangee) =>
      (etape.kind === 'etape-meteo' && !etape.table?.result ? METEOS[Number(etape.meta?.etape)] : rangee && etapeEnCours() === 0 ? 100 : undefined));
    expect(jours, 'prémisse : plus de jours que d’Étapes').toBeGreaterThan(3);
    const etapeDuJour = (kmTo: number) => Math.min(2, Math.ceil(kmTo / 40) - 1);
    expect(log.map((d) => [d.weather?.id, !!d.pleinAir])).toEqual(log.map((d) => [['pluie', 'beau', 'pluie'][etapeDuJour(d.kmTo)], etapeDuJour(d.kmTo) !== 0]));
    expect(new Set(log.map((d) => etapeDuJour(d.kmTo))), 'prémisse : un jour au moins par Étape').toEqual(new Set([0, 1, 2]));
  });

  it('sans aucune Activité de voyage, chaque Étape finit et fait tenter son Exposition ; EDOC 08 l.90', () => {
    poser(enEtapes(3), true, { sansActivite: true });
    banc.setState({ party: [{ ...hilda(), travelRole: undefined }] });
    const jouees = relever();
    voyagerJusquALArrivee();
    expect(get().catalogue.composition.regles['voyage-etapes'], 'prémisse : règle allumée').toBe(true);
    expect(['etape-meteo', 'etapePosteEnBande', 'etapeFinDEtape', 'etapeExposition'].map((k) => [k, compte(jouees, k)])).toEqual([
      ['etape-meteo', 3], ['etapePosteEnBande', 0], ['etapeFinDEtape', 3], ['etapeExposition', 3],
    ]);
  });

  for (const duree of [true, false]) {
    it(`règle « Durée d’une Étape » ${duree ? 'allumée' : 'éteinte'} : le groupe arrive au jour que le devis annonçait ; EDOC 08 l.9 ; Lustria 83 l.11 ; MyEdO/game#7014`, () => {
      poser({ ...enEtapes(1), km: 40 }, true, { dureeDEtape: duree });
      const devis = devisDeTrajet(get(), 'groupe', get().worldMap!.routes[0], lieuDeTest('pa'), 'pied');
      if (duree) expect(devis.plan?.days, 'une Étape d’une semaine').toBe(joursParSemaine(get().catalogue));
      expect(voyagerJusquALArrivee()).toBe(devis.plan?.days);
    });
  }

  it('règle « Voyage par Étapes » éteinte : aucune Étape, une péripétie tirée par jour de route', () => {
    poser({ perilDie: 8 }, false);
    const jouees = relever();
    const jours = voyagerJusquALArrivee();
    expect(get().catalogue.composition.regles['voyage-etapes'], 'prémisse : règle éteinte').toBe(false);
    expect(jours, 'prémisse : plusieurs jours de route').toBeGreaterThan(1);
    expect(RELEVES.map((k) => [k, compte(jouees, k)])).toEqual([
      ['etapeOrientation', 0], ['etape-meteo', 0], ['etapePosteEnBande', 0], ['rencontreDeVoyage', 0], ['etapeFinDEtape', 0], ['etapeExposition', 0], ['rencontreDeVoyageDuJour', jours],
    ]);
  });
});

/** Otto, Initiative 70, le meilleur du groupe au Test d'Orientation, que Hilda (Initiative 30) soutient. */
const otto = (): Combatant => ({ ...hilda(), id: 'o', label: 'Otto', characteristics: { ...hilda().characteristics, initiative: 70 }, travelRole: undefined });

/** Avance la journée du départ jusqu'au Test qu'ouvre l'étape d'Orientation, et le rend. */
function jusquAuTestDOrientation() {
  for (let i = 0; i < 20 && get().pendingCascade && !get().pendingTest; i++) avanceEtapeCascade(get);
  return garanti(get().pendingTest, 'etapeOrientation', 'Test d’Orientation ouvert');
}

/** Lance le Test de scène ouvert au d100 `d100` et le valide. */
function jeterLeTest(d100: number): void {
  prochainD100 = d100;
  get().jetLancer('test');
  get().jetValider('test');
}

describe('le Test d’Orientation au départ change le nombre d’Étapes ; EDOC 08 l.27 ; Lustria 83 l.17', () => {
  for (const [issue, d100, base, etapes] of [['réussite', 5, 3, 2], ['échec', 96, 3, 3], ['réussite au minimum', 5, 1, 1]] as const) {
    it(`${issue}, ${base} Étape(s) à la route : ${etapes}`, () => {
      poser(enEtapes(base), true, {}, ORIENTATION_INTERMEDIAIRE);
      partir();
      expect(jusquAuTestDOrientation().sujet?.skill?.id, 'prémisse : le Test d’Orientation').toBe('orientation');
      expect(get().travelPlan?.etapes, 'prémisse : la route fixe les Étapes').toBe(base);
      jeterLeTest(d100);
      expect(get().travelPlan?.etapes).toBe(etapes);
    });
  }

  for (const [profil, difficulty] of [[ORIENTATION_INTERMEDIAIRE, 'intermediaire'], [ORIENTATION_DIFFICILE, 'difficile']] as const) {
    it(`la Difficulté se lit sur le Test du profil : ${difficulty}`, () => {
      poser(enEtapes(3), true, {}, profil);
      partir();
      expect(jusquAuTestDOrientation().difficulty).toBe(difficulty);
    });
  }

  it('le meilleur est proposé ; Hilda seule participe (réglage `participants`), et c’est elle qui jette', () => {
    poser(enEtapes(3), true, {}, ORIENTATION_INTERMEDIAIRE);
    banc.setState({ party: [hilda(), otto()] });
    partir();
    const test = jusquAuTestDOrientation();
    expect([test.actorId, candidatsDuTest(get()).map((c) => c.id)], 'prémisse : Otto proposé, Hilda candidate').toEqual(['o', ['h', 'o']]);
    get().jetRegler('test', 'participants', ['h']);
    expect(get().pendingTest?.actorId).toBe('h');
    // Au d100 de 50, Otto (70, soutenu) réussirait ; Hilda (30) échoue. LDB 12 l.189
    jeterLeTest(50);
    expect(get().travelPlan?.etapes).toBe(3);
  });

  it('personne ne peut tenter : pas de jet, et le trajet part sur ses Étapes', () => {
    // Le Pistage, Compétence avancée, que Hilda n'a pas apprise. LDB 09 l.30
    poser(enEtapes(3), true, {}, TEST_AVANCE_AU_DEPART);
    const jouees = relever();
    partir();
    for (let i = 0; i < 20 && get().pendingCascade && !get().pendingTest && !compte(jouees, 'etape-meteo'); i++) avanceEtapeCascade(get);
    expect([compte(jouees, 'etapeOrientation'), get().pendingTest, compte(jouees, 'etape-meteo'), get().travelPlan?.etapes]).toEqual([1, null, 1, 3]);
  });

  it('une orientation que son Effet refuse : l’étape dit le refus au journal, ne joue rien, et le trajet garde ses Étapes', () => {
    poser(enEtapes(3), true, {}, ORIENTATION_REFUSEE);
    const jeu = tablesDuJeu().appliers;
    const appliques: unknown[] = [];
    avecLesTables({ appliers: { ...jeu, etapeOrientation: (g, s, step, h, sctx) => {
      const avant = g().journal.length;
      const r = garanti(jeu.etapeOrientation, 'etapeOrientation', 'applier')(g, s, step, h, sctx);
      appliques.push({ joue: g().journal.slice(avant), applique: r?.applique });
      return r;
    } } });
    partir();
    for (let i = 0; i < 20 && get().pendingCascade && !appliques.length; i++) avanceEtapeCascade(get);
    expect([appliques, get().pendingTest, get().travelPlan?.etapes]).toEqual([[{ joue: [], applique: [entreeDeRefus({ motif: 'sansNavire' })] }], null, 3]);
  });

  it('un profil sans Test d’Orientation n’ouvre pas d’étape au départ', () => {
    poser(enEtapes(3));
    const jouees = relever();
    voyagerJusquALArrivee();
    expect([compte(jouees, 'etapeOrientation'), compte(jouees, 'etape-meteo')]).toEqual([0, 3]);
  });

  it('120 km, trois Étapes ramenées à deux : l’étape ne joue qu’une fois, et les Étapes s’ouvrent sur le nouveau nombre', () => {
    poser(enEtapes(3), true, {}, ORIENTATION_INTERMEDIAIRE);
    const jouees = relever();
    const jours = voyagerJusquALArrivee();
    expect(jours, 'prémisse : plusieurs jours de route').toBeGreaterThan(2);
    expect(['etapeOrientation', 'etape-meteo', 'etapeFinDEtape'].map((k) => [k, compte(jouees, k)])).toEqual([['etapeOrientation', 1], ['etape-meteo', 2], ['etapeFinDEtape', 2]]);
    // L'Étape k s'ouvre le jour dont la marche passe ses k × 60 km.
    const ouvertures = jouees.filter((j) => j.kind === 'etape-meteo');
    expect(ouvertures.map((j, k) => j.kmFrom <= k * 60 && (k === 0 || k * 60 < j.kmTo))).toEqual([true, true]);
  });
});

describe('la Météo d’Étape se tire dans la saison du profil de voyage de la route ; EDOC 08 l.50, l.62-66, l.92 ; Lustria 83 l.21, l.25', () => {
  /** 8 h, le jour `day` du mois d'index `mois` de l'année de la campagne. */
  const le = (mois: number, day: number) => fromDate({ year: toDate(campaignStart()).year, mois, day, hour: 8, minute: 0 });
  /** L'étape de Météo de la première Étape, ouverte au départ. */
  const meteoOuverte = () => garanti(get().pendingCascade?.participants.find((st) => st.kind === 'etape-meteo')?.table, 'etape-meteo', 'Météo d’Étape ouverte');

  for (const [jour, saison, meteo] of [[16, SAISON_INONDEE, 'pluie'], [17, SAISON_SECHE, 'sec']] as const) {
    it(`profil à deux saisons, le ${jour} Sommerzeit : la table et le dé de la saison ${saison}, sa météo tirée`, () => {
      poser(enEtapes(1), true, {}, DEUX_SAISONS);
      banc.setState({ gameTime: le(4, jour) });
      partir();
      const table = meteoOuverte();
      expect([table.tableId, tableStepDef(table.tableId, get().catalogue)?.die]).toEqual([`stage-weather-${saison}`, { n: 1, sides: 10 }]);
      poursuivreJusquALArrivee();
      expect(log.map((d) => d.weather?.id)).toEqual(log.map(() => meteo));
    });
  }

  /** La région mère de la route au nord, au décalage de +20. EDOC 08 l.62-66 */
  const auNord = () => {
    const carte = garanti(get().worldMap, 'carte', 'carte du banc');
    banc.setState({ worldMap: { ...carte, regions: carte.regions?.map((r) => (r.id === REGION_MERE ? { ...r, decalageMeteo: 20, provenanceDuDecalage: { maison: 'Banc des Étapes.' } } : r)) } });
  };
  for (const [profil, nom, mod] of [[EMPIRE, 'qui admet le décalage de latitude', 20], [JUNGLE, 'qui ne l’admet pas', 0]] as const) {
    it(`la région mère décale le jet de +20 ; la fille déclare un profil ${nom} : décalage de ${mod}`, () => {
      poser(enEtapes(1), true, {}, profil);
      auNord();
      partir();
      expect(meteoOuverte().mod ?? 0).toBe(mod);
    });
  }

  /** Le dé du Test d'Exposition de fin d'Étape tombe à 100 ; tout autre dé suit le jet. */
  const rateLExposition: PoseDe = (etape) => (etape.kind === 'etapeExposition' ? 100 : undefined);
  it('au galop, la journée passe minuit au jour où s’ouvre l’été : l’Étape garde la saison de sa table tirée, le printemps, froide, et son Exposition ratée contracte la maladie ; EDOC 08 l.50, l.92', () => {
    const { debut } = CALENDRIER_DE_FIXTURE.ete;
    poser({ ...enEtapes(1), km: 20, modes: ['pied', 'diligence'] });
    reglerLaPartie('voyage-heure-de-depart', false);
    const cocher = { ...hilda(), skills: [{ id: 'conduite-d-attelage', advances: 40 }] } as Combatant;
    banc.setState({ party: [cocher], gameTime: le(debut.month, debut.day) - 10 * 60 });
    creditBourse(get, banc.setState, 'h', { gold: 500, silver: 0, brass: 0 });
    get().partirEnVoyage('r1', 'diligence', { allure: 'galop', cadence: 'jourParJour' });
    let tiree: string | undefined;
    let saisonDeLEtape: string | undefined;
    for (let i = 0; i < 200 && get().pendingCascade && saisonDeLEtape === undefined; i++) {
      avanceEtapeCascade(get);
      tiree ??= get().pendingCascade?.participants.find((st) => st.kind === 'etape-meteo')?.table?.tableId;
      saisonDeLEtape = get().travelPlan?.stage?.season;
    }
    expect(currentSeason(get().gameTime, get().catalogue), 'prémisse : l’Étape s’applique en été').toBe('ete');
    expect([tiree, saisonDeLEtape]).toEqual(['stage-weather-printemps', 'printemps']);
    const jouees = relever();
    poursuivreJusquALArrivee(rateLExposition);
    expect(compte(jouees, 'etapeExposition'), 'prémisse : un Test d’Exposition').toBe(1);
    expect((garanti(get().party.find((h) => h.id === 'h'), 'h', 'le cocher').diseases ?? []).map((d) => d.id)).toEqual([MALADIE_DE_TEST.id]);
  });

  for (const [{ debut }, nom, maladie] of [[CALENDRIER_DE_FIXTURE.hiver, 'au jour où s’ouvre l’hiver, saison froide', [MALADIE_DE_TEST.id]], [CALENDRIER_DE_FIXTURE.ete, 'au jour où s’ouvre l’été', []]] as const) {
    it(`Hilda rate son Exposition sous la Pluie ${nom} : ${maladie.length ? 'la maladie' : 'aucune maladie'}`, () => {
      poser(enEtapes(1));
      banc.setState({ gameTime: le(debut.month, debut.day) });
      const jouees = relever();
      voyagerJusquALArrivee(rateLExposition);
      expect(compte(jouees, 'etapeExposition'), 'prémisse : un Test d’Exposition').toBe(1);
      expect((garanti(get().party.find((h) => h.id === 'h'), 'h', 'Hilda').diseases ?? []).map((d) => d.id)).toEqual(maladie);
    });
  }
});

describe('une carte du trajet rend le Test d’Orientation au départ Accessible ; EDOC 08 l.163', () => {
  /** Donne à Hilda la carte de fixture par l'op `giveTrapping` : née sur la route `trajet`, ou du sujet `spec`. */
  function donnerLaCarte(naissance: { trajet?: string; spec?: string }): void {
    const h = garanti(get().party[0], 'h', 'Hilda');
    applyOps(h, [{ op: 'giveTrapping', objet: { id: CARTE_DE_FIXTURE, ...(naissance.spec ? { spec: naissance.spec } : {}) } }], {
      rng: battleRng(), idNeuf: get().forgerUnId, auteurId: null, ...(naissance.trajet ? { trajet: { route: naissance.trajet, jour: 0 } } : {}),
    });
    banc.setState({ party: [...get().party] });
  }

  const CAS = [
    ['la carte de la route', { trajet: 'r1' }, 'accessible'],
    ['la carte de la région de la route', { spec: REGION }, 'accessible'],
    ['la carte d’une région qui l’englobe', { spec: REGION_MERE }, 'accessible'],
    ['la carte d’une autre route', { trajet: 'r2' }, 'intermediaire'],
    ['la carte d’une région disjointe', { spec: REGION_DISJOINTE }, 'intermediaire'],
    ['une carte sans sujet', {}, 'intermediaire'],
  ] as const;
  for (const [cas, naissance, difficulty] of CAS) {
    it(`${cas} : ${difficulty}`, () => {
      poser(enEtapes(3), true, {}, ORIENTATION_A_LA_CARTE);
      donnerLaCarte(naissance);
      partir();
      expect(jusquAuTestDOrientation().difficulty).toBe(difficulty);
    });
  }

  it('le sujet se nomme sur la carte du monde : la région, la route « Départ – Arrivée », la précision imprimée telle quelle quand la carte ne la porte pas', () => {
    poser(enEtapes(3), true, {}, ORIENTATION_A_LA_CARTE);
    for (const naissance of [{ spec: REGION_MERE }, { trajet: 'r1' }, { spec: 'de la région' }]) donnerLaCarte(naissance);
    const noms = (get().party[0].items ?? []).filter((i) => i.trappingId === CARTE_DE_FIXTURE).map((i) => itemLabel(i, get().catalogue));
    expect(noms).toEqual(['Carte de fixture (Reikland)', 'Carte de fixture (A – B)', 'Carte de fixture (de la région)']);
  });

  it('hors trajet, la carte de la route n’est celle d’aucun trajet', () => {
    poser(enEtapes(3), true, {}, ORIENTATION_A_LA_CARTE);
    donnerLaCarte({ trajet: 'r1' });
    const cond = { kind: 'hasItem', objet: { id: CARTE_DE_FIXTURE }, duTrajet: true } as const;
    const avant = evalCondition(cond, conditionCtxDe(get()), get().catalogue);
    partir();
    expect([avant, evalCondition(cond, conditionCtxDe(get()), get().catalogue)]).toEqual([false, true]);
  });

  it('un modificateur de situation à la carte du trajet s’ajoute au Test de son porteur, sur cette route seule (Lustria 83 l.17)', () => {
    const modificateurs = [{ when: { kind: 'hasItem', objet: { id: CARTE_DE_FIXTURE }, duTrajet: true }, mod: 20, label: 'Carte' }] as const;
    const lignes = ([{ trajet: 'r1' }, { trajet: 'r2' }] as const).map((naissance) => {
      poser(enEtapes(3), true, {}, ORIENTATION_A_LA_CARTE);
      donnerLaCarte(naissance);
      partir();
      const vue = previsualiserLeTest(get(), ['h'], { test: { skill: { id: 'orientation' }, difficulty: 'complexe', modificateurs: [...modificateurs] } });
      return garanti(vue, 'orientation', 'ligne du Test').ligne;
    });
    expect(lignes.map((l) => (l.mods ?? []).filter((m) => m.label === 'Carte').map((m) => m.value))).toEqual([[20], []]);
    expect(lignes[0].target! - lignes[1].target!).toBe(20);
  });
});

describe('le Test au départ est d’Orientation ou du Savoir du lieu, jeté sur la seule voie que le groupe retient ; EDOC 08 l.27, l.163 ; LDB 12 l.195', () => {
  /** Hilda reconvertie : `orientation` avancée de `orientation`, Savoir (Reikland) avancé de `reikland`. */
  const voyageur = (id: string, avances: { orientation?: number; reikland?: number }): Combatant => ({
    ...hilda(), id, label: id, travelRole: undefined,
    skills: [
      ...(avances.orientation ? [{ id: 'orientation', advances: avances.orientation }] : []),
      ...(avances.reikland ? [{ id: 'savoir', spec: 'reikland', advances: avances.reikland }] : []),
    ] as never,
  });
  const ORIENTATION = 'orientation';
  const SAVOIR = 'savoir|reikland';
  /** Le savant (Savoir (Reikland) 70, Orientation 35) et le guide (Orientation 60, aucun Savoir), ou le savant seul. */
  const partirAvec = (savoir: string | undefined, seul = false): void => {
    poser(enEtapes(3), true, {}, ORIENTATION_A_LA_CARTE, savoir);
    banc.setState({ party: [voyageur('savant', { reikland: 40, orientation: 5 }), ...(seul ? [] : [voyageur('guide', { orientation: 30 })])] });
    partir();
  };
  const etape = () => garanti(get().pendingCascade?.participants[get().pendingCascade!.cursor], 'test', 'étape du Test au départ');
  const laVoie = () => [etape().voie, Object.keys(etape().voies ?? {})];
  const candidats = () => candidatsDuTest(get()).map((c) => [c.id, c.teste, c.difficulty]);
  const jetDuTest = () => { const p = garanti(get().pendingTest, 'test', 'Test au départ'); return [p.actorId, p.sujet, p.skill, p.support?.ids ?? []]; };
  /** Le libellé de la voie `cle`, que porte le Test qui s'y jette. */
  const libelle = (cle: string) => libelleDuTeste(testeDeLaCle(cle), get().catalogue);
  /** Le titre de la fenêtre : celui de la séquence, et l'intitulé du Test. */
  const titre = () => [get().pendingCascade?.title, get().pendingTest?.label];
  /** Le titre nomme le Test entier, toutes ses voies. */
  const leTestEntier = () => { const l = testSkillLabel(LIVRE_DE_LA_CARTE.profil.orientation.test, get().catalogue); return [l, l]; };

  it('la région mère déclare Savoir (Reikland) : le savant, de plus forte chance, est présélectionné sur Savoir (Reikland), que lui seul peut tenter', () => {
    partirAvec('reikland');
    jusquAuTestDOrientation();
    expect(laVoie()).toEqual([SAVOIR, [ORIENTATION, SAVOIR]]);
    expect(candidats()).toEqual([['savant', { skill: { id: 'savoir', spec: 'reikland' } }, 'intermediaire']]);
    expect(jetDuTest()).toEqual(['savant', { skill: { id: 'savoir', spec: 'reikland' } }, libelle(SAVOIR), []]);
    expect(titre(), 'le titre nomme le Test entier').toEqual(leTestEntier());
  });

  it('le groupe retient l’Orientation : le guide la jette, soutenu par le savant ; le titre ne change pas', () => {
    partirAvec('reikland');
    jusquAuTestDOrientation();
    const avant = titre();
    expect(avant).toEqual(leTestEntier());
    get().jetRegler('test', 'voie', ORIENTATION);
    expect(laVoie()).toEqual([ORIENTATION, [ORIENTATION, SAVOIR]]);
    expect(candidats()).toEqual([['savant', { skill: { id: 'orientation' } }, 'intermediaire'], ['guide', { skill: { id: 'orientation' } }, 'intermediaire']]);
    expect(jetDuTest()).toEqual(['guide', { skill: { id: 'orientation' } }, libelle(ORIENTATION), ['savant']]);
    expect(titre()).toEqual(avant);
    get().jetRegler('test', 'voie', SAVOIR);
    expect(jetDuTest()).toEqual(['savant', { skill: { id: 'savoir', spec: 'reikland' } }, libelle(SAVOIR), []]);
    expect(titre()).toEqual(avant);
  });

  it('sur Savoir (Reikland), le guide, sans Augmentation, n’est ni jeteur ni aidant : le réglage des participants ne s’offre pas', () => {
    partirAvec('reikland');
    jusquAuTestDOrientation();
    get().jetRegler('test', 'participants', ['guide']);
    expect(jetDuTest()).toEqual(['savant', { skill: { id: 'savoir', spec: 'reikland' } }, libelle(SAVOIR), []]);
    expect(fenetreDesParticipants(get())?.participants).toBeUndefined();
  });

  it('participants réglés puis voie changée : la voie remet l’équipe à son proposé, Soutien recalculé', () => {
    partirAvec('reikland');
    jusquAuTestDOrientation();
    get().jetRegler('test', 'voie', ORIENTATION);
    get().jetRegler('test', 'participants', ['savant']);
    expect(jetDuTest()).toEqual(['savant', { skill: { id: 'orientation' } }, libelle(ORIENTATION), []]);
    get().jetRegler('test', 'voie', SAVOIR);
    get().jetRegler('test', 'voie', ORIENTATION);
    expect(jetDuTest()).toEqual(['guide', { skill: { id: 'orientation' } }, libelle(ORIENTATION), ['savant']]);
  });

  it('le savant seul peut tenter les deux voies : le réglage de la voie s’offre et se lit, celui des participants non', () => {
    partirAvec('reikland', true);
    jusquAuTestDOrientation();
    const fenetre = fenetreDesParticipants(get());
    expect([fenetre?.participants, fenetre?.voie?.choisie, fenetre?.voie?.options]).toEqual([
      undefined, SAVOIR, [{ valeur: ORIENTATION, libelle: libelle(ORIENTATION) }, { valeur: SAVOIR, libelle: libelle(SAVOIR) }],
    ]);
    get().jetRegler('test', 'voie', ORIENTATION);
    expect([jetDuTest(), fenetreDesParticipants(get())?.voie?.choisie]).toEqual([['savant', { skill: { id: 'orientation' } }, libelle(ORIENTATION), []], ORIENTATION]);
  });

  it('la carte du trajet rend Accessible le Test de chaque voie', () => {
    poser(enEtapes(3), true, {}, ORIENTATION_A_LA_CARTE, 'reikland');
    const savant = voyageur('savant', { reikland: 40, orientation: 5 });
    applyOps(savant, [{ op: 'giveTrapping', objet: { id: CARTE_DE_FIXTURE } }], { rng: battleRng(), idNeuf: get().forgerUnId, auteurId: null, trajet: { route: 'r1', jour: 0 } });
    banc.setState({ party: [savant, voyageur('guide', { orientation: 30 })] });
    partir();
    jusquAuTestDOrientation();
    expect(Object.entries(etape().voies ?? {}).map(([voie, { candidats: cs }]) => [voie, cs.map((c) => [c.id, c.difficulty])])).toEqual([
      [ORIENTATION, [['savant', 'accessible'], ['guide', 'accessible']]],
      [SAVOIR, [['savant', 'accessible']]],
    ]);
  });

  it('aucune région du trajet ne déclare de Savoir : seule l’Orientation se jette, et la voie ne se règle pas', () => {
    partirAvec(undefined);
    jusquAuTestDOrientation();
    expect(laVoie()).toEqual([undefined, []]);
    expect(candidats()).toEqual([
      ['savant', { skill: { id: 'orientation' } }, 'intermediaire'],
      ['guide', { skill: { id: 'orientation' } }, 'intermediaire'],
    ]);
    expect(fenetreDesParticipants(get())?.voie).toBeUndefined();
  });
});

describe('l’op `etapes` du trajet terrestre en cours ; EDOC 08 l.27', () => {
  const op = { op: 'etapes', n: -1 } as const;

  it('`n` est un entier non nul', () => {
    const flow = (n: number) => ({ kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'etapes', n }] } });
    expect([0, -1, 2].map((n) => parserSousCatalogue(mecaniqueDe(REGIMES_DE_SCENE).flow, flow(n), catalogueDuProcessus()).success)).toEqual([false, true, true]);
  });

  it('refusée sans trajet, sans Étapes au trajet (règle éteinte), puis, à la baisse, sans Étape qui reste à ouvrir', () => {
    poser(enEtapes(3), false);
    const sansTrajet = refusDOpDuMonde(get(), op);
    partir();
    const sansEtapes = refusDOpDuMonde(get(), op);
    poser(enEtapes(3), true, {}, ORIENTATION_INTERMEDIAIRE);
    partir();
    jusquAuTestDOrientation();
    const auDepart = refusDOpDuMonde(get(), op);
    jeterLeTest(96);
    for (let i = 0; i < 20 && get().pendingCascade && !get().travelPlan?.etapesOuvertes; i++) avanceEtapeCascade(get);
    expect(get().travelPlan?.etapesOuvertes, 'prémisse : la Météo a ouvert la première Étape').toBe(1);
    expect([sansTrajet, sansEtapes, auDepart, refusDOpDuMonde(get(), { op: 'etapes', n: -3 })]).toEqual([
      { motif: 'horsDuTrajetParEtapes' }, { motif: 'horsDuTrajetParEtapes' }, null, { motif: 'etapeDejaOuverte' },
    ]);
    expect(refusDOpDuMonde(get(), { op: 'etapes', n: -2 }), 'les Étapes qui restent à ouvrir se sautent (LSS 37 l.22)').toBeNull();
    expect(refusDOpDuMonde(get(), { op: 'etapes', n: 1 }), 'une Étape de plus se joue en route (Lustria 83 l.122, l.127)').toBeNull();
  });
});
