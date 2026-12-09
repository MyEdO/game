/**
 * LE VOYAGE PAR ÉTAPES (EDOC 08 l.9) : le nombre d'Étapes se fixe au départ du trajet (EDOC 08 l.23, l.25), puis chaque
 * Étape se joue une fois sur sa part du trajet — Météo (l.50), Activités (l.131) et Rencontre à son ouverture, Exposition
 * à sa fin (l.90) — quel que soit le nombre de jours de marche (LDB 51 l.193-195), qui restent ceux du Livre de base avec
 * leurs péripéties (LDB 51 l.208).
 */
import { describe, it, expect, beforeEach, vi, onTestFinished } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng, seedBattleRng } from './battleRng';
import { avanceEtapeCascade, type PoseDe } from './cascade.testkit';
import { avecLesTables } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { tableTotale } from '../lib/tableTotale';
import { garanti } from '../lib/garanti';
import { creditBourse } from './bourseFlow';
import { campaignStart } from '../engine/clock';
import { emptyScene } from './monde/scene';
import type { MapRouteTrace, WorldMap } from './worldMap';
import type { Combatant } from '../engine/types';
import type { Possession } from '../engine/possession';
import type { Season, Weather } from '../engine/travelStages';
import type { TravelRecapDay } from './travelFlow';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import type { RencontreDEtape } from '../engine/travelTables';
import { weatherIdSchema } from '../data/schemas/defs/weather';
import { bibliothequeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import { LIVRE_DES_PROFILS } from '../engine/profilsDeVoyageDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const get = () => banc.getState();

const SOURCE = { book: 'livre-des-etapes', page: 1 } as const;
/** Le coche de fixture : un passage payant au Mouvement 6. */
const COCHE = 'coche-de-fixture';
const SAISONS: Season[] = ['printemps', 'ete', 'automne', 'hiver'];

/** Ce qu'un banc change au catalogue des Étapes : les rangées de Météo de chaque saison, la conséquence de chaque
 *  Rencontre, le retrait des Activités de voyage. */
interface Variante {
  meteos?: readonly { min: number; max: number | null; weather: Weather }[];
  consequence?: RencontreDEtape['consequence'];
  sansActivite?: boolean;
}

/** Le catalogue du banc des Étapes : la règle `voyage-etapes` et ses réglages posés ; la bête de fixture à Mouvement 8 ;
 *  le coche ; chaque saison tire la Pluie (Exposition « difficile ») ; chaque table de Rencontre au d6 ne porte qu'une
 *  rangée sans suite ; la `variante` posée. */
function livreDesEtapes(voyageParEtapes: boolean, variante: Variante): Catalogue {
  const fond = get().catalogue;
  const rangee = (id: string): RencontreDEtape => ({ min: 1, max: 6, id, label: 'Une rencontre', desc: 'La route passe.', ...(variante.consequence ? { consequence: variante.consequence } : {}) });
  return catalogueDeTest({
    ...bibliothequeDe(fond),
    ...LIVRE_DES_PROFILS,
    regles: { ...fond.composition.regles, 'voyage-etapes': voyageParEtapes, 'voyage-etapes-km-par-etape': 50, 'voyage-etapes-supplementaires': false, 'voyage-etapes-groupe-lent': 1, 'voyage-attraper-froid': true, 'voyage-allures': true },
    'books.json': [...fond['books.json'], { id: SOURCE.book, type: 'books', label: 'Le livre des Étapes', abbr: 'TEST', language: 'VF', folder: null }],
    'creatures.json': [...fond['creatures.json'], ...LIVRE_DE_LA_BETE['creatures.json']!],
    'montures.json': [...fond['montures.json'], ...LIVRE_DE_LA_BETE['montures.json']!.map((m) => ({ ...m, m: 8 }))],
    'planDeBestiaire.json': [...fond['planDeBestiaire.json'], ...LIVRE_DE_LA_BETE['planDeBestiaire.json']!],
    ...(variante.sansActivite ? { 'activities.json': fond['activities.json'].filter((a) => !a.contexts.includes('voyage')) } : {}),
    'vehicles.json': [...fond['vehicles.json'], { id: COCHE, type: 'vehicles', label: 'Coche de fixture', source: SOURCE, travel: { movement: 6, classes: [{ id: 'interieur', label: 'Intérieur', brassPerKm: 1 }] } }],
    'weather.json': {
      ...fond['weather.json'],
      seasons: SAISONS.map((id) => ({ id, label: `Saison ${id}`, die: { n: 1, sides: 100 }, entries: [...(variante.meteos ?? [{ min: 1, max: null, weather: 'pluie' }])] })),
      conditions: weatherIdSchema.options.map((id) => ({ id, label: `Météo ${id}`, ...(id === 'pluie' ? { exposition: 'difficile' as const } : {}) })),
      physicalTestChars: [],
    },
    'rencontres-edoc.json': { id: 'rencontres-des-etapes', type: 'rencontres-edoc', label: 'Rencontres', source: SOURCE, die: { n: 1, sides: 6 },
      tables: { positives: [rangee('rencontre-positive')], fortuites: [rangee('rencontre-fortuite')], dangereuses: [rangee('rencontre-dangereuse')] } },
  });
}

/** Hilda, Mouvement 4, s'approvisionne (Survie 70) : au dé de 5, son Succès tire une Rencontre. EDOC 08 l.182 */
const hilda = (): Combatant => (blessuresSurLeProfil({
  id: 'h', label: 'Hilda', kind: 'heros',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
  wounds: blessuresDeBase(12), advantage: 0, conditions: [], skills: [{ id: 'survie-en-exterieur', advances: 40 } as never], talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  items: [], movement: 4, travelRole: { activityId: 'approvisionnement' },
}) as Combatant);

/** Pose le trajet `route` de A à B sous le catalogue des Étapes et sa `variante`, Hilda au départ. */
function poser(route: Partial<MapRouteTrace>, voyageParEtapes = true, variante: Variante = {}): void {
  banc.recomposer(livreDesEtapes(voyageParEtapes, variante));
  seedBattleRng(7);
  const scene = (id: string) => { const s = emptyScene('scene-test', 10, 10); s.id = id; s.label = id; return s; };
  const worldMap: WorldMap = { id: 'c', label: 'c', places: [
    { id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'lieu-a' } },
    { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'lieu-b' } },
  ], routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 120, modes: ['pied', COCHE], perilDie: 0, ...route }] };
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
const RELEVES = ['etape-meteo', 'etapePosteEnBande', 'etapeRencontre', 'etapeFinDEtape', 'etapeExposition', 'perilATerre'];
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

/** Joue le trajet jusqu'à l'arrivée, chaque dé à 5 (au plus la face haute) sauf ceux que `poserLeDe` pose : chaque Test
 *  réussit, aucune péripétie ne tombe sur son seuil ; rend le nombre de jours de route. */
function voyagerJusquALArrivee(poserLeDe?: PoseDe): number {
  const des = vi.spyOn(battleRng(), 'int').mockImplementation((min, max) => Math.max(min, Math.min(max, 5)));
  onTestFinished(() => des.mockRestore());
  get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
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
    expect(['etape-meteo', 'etapePosteEnBande', 'etapeRencontre', 'etapeFinDEtape'].map((k) => [k, compte(jouees, k)])).toEqual([
      ['etape-meteo', 3], ['etapePosteEnBande', 3], ['etapeRencontre', 3], ['etapeFinDEtape', 3],
    ]);
    // L'Étape k s'ouvre le jour dont la marche passe ses k × 40 km.
    const ouvertures = jouees.filter((j) => j.kind === 'etape-meteo');
    expect(ouvertures.map((j, k) => j.kmFrom <= k * 40 && (k === 0 || k * 40 < j.kmTo)), 'chaque Météo au jour qui passe le seuil de son Étape').toEqual([true, true, true]);
    // Sans tente ni manteau sous la Pluie, la fin de chaque Étape fait tenter son Exposition à Hilda.
    const genres = jouees.filter((j) => j.kind === 'etapeFinDEtape' || j.kind === 'etapeExposition').map((j) => j.kind);
    expect(genres, 'chaque fin d’Étape joue son Exposition').toEqual(['etapeFinDEtape', 'etapeExposition', 'etapeFinDEtape', 'etapeExposition', 'etapeFinDEtape', 'etapeExposition']);
    expect(jouees.filter((j) => j.kind === 'etapeFinDEtape').map((j) => j.kmTo).slice(-1), 'l’arrivée clôt la dernière').toEqual([120]);
    expect(compte(jouees, 'perilATerre'), 'une péripétie tirée par jour de route').toBe(jours);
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
    poser(enEtapes(3), true, { meteos: [{ min: 1, max: 50, weather: 'pluie' }, { min: 51, max: null, weather: 'beau' }] });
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

  it('règle « Voyage par Étapes » éteinte : aucune Étape, une péripétie tirée par jour de route', () => {
    poser({ perilDie: 8 }, false);
    const jouees = relever();
    const jours = voyagerJusquALArrivee();
    expect(get().catalogue.composition.regles['voyage-etapes'], 'prémisse : règle éteinte').toBe(false);
    expect(jours, 'prémisse : plusieurs jours de route').toBeGreaterThan(1);
    expect(RELEVES.map((k) => [k, compte(jouees, k)])).toEqual([
      ['etape-meteo', 0], ['etapePosteEnBande', 0], ['etapeRencontre', 0], ['etapeFinDEtape', 0], ['etapeExposition', 0], ['perilATerre', jours],
    ]);
  });
});
