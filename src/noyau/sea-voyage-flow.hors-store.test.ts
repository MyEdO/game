import { enJours, auxDes, maladieAuxDes, ecouler } from '../engine/maladie.testkit';
import { etatDeLaJauge } from '../engine/jauges';
import { jaugeDuMoral } from '../engine/crewMorale';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import {
  describe,
  it,
  expect,
  beforeEach,
  vi,
  onTestFinished,
} from 'vitest';
import { creatures, type CreatureData } from '../data';
import { setDataset } from '../data/overrides';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLeCalendrierDeFixture, CALENDRIER_DE_FIXTURE } from '../engine/profilsDeVoyageDeTest.testkit';
import { windForces, type SeaWeather } from '../engine/seaWeather';
import { catalogueDeTest, livreDe, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { bordEnVue } from './bordEnVue';
import {
    reparerAuPort,
  installerLAmelioration,
  buildSeaPlan,
  runSeaDay,
  continueSeaDayAfterCascade,
  continueSeaDayAfterExhaustion,
  continuerLeTempsEnMer,
  finalizePortArrivalTo,
  damageVesselHull,
  healVesselHull,
  heurterLePeril,
  buildOverspeedSteps,
  engineerOf,
  etapeDEquipage,
  entrerDansLeTourbillon,
  type SeaVoyageState,
  millesDeCroisiere,
  mDeCroisiere,
  SEA_BOARD_EVENT_TABLE,
  buildVoyageCrewStep,
} from './seaVoyageFlow';
import { noteDuCritiqueDeNavire, reparationDeVoile } from '../engine/shipCritical';
import { jouerLaFile, poseDuCritiqueDeNavire, subirLesCritiques, type DesDuCritiqueDeNavire } from './critiqueDeNavire.testkit';
import { ouvrirLesCritiques } from './critiqueDeNavire';
import { setDesFixes } from '../engine/fixedDie';
import { seedBattleRng, battleRng } from './battleRng';
import { modificateurDeDifficulte } from '../engine/types';
import { effectiveChar } from '../engine/characteristics';
import { skillBaseValue, testValue } from '../engine/skills';
import { toBrass } from '../engine/money';
import { partyMoneyTotal, creditBourse } from './bourseFlow';
import { bourseOf } from '../engine/bourse';
import { itemFromTrappingById } from '../engine/items';
import { lotsDeCale, quantitesDeCale } from '../engine/caleDeTest.testkit';
import { bankWithdraw } from './interludeFlow';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { traumaById } from '../engine/trauma';
import { composer, entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef, stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { interpolerLEnjeu, texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import type { Combatant } from '../engine/types';
import { avecRencontres, type AuthoredEnemy } from './monde/encounterAuthoring';
import { emptyScene, type Scene } from './monde/scene';
import type { WorldMap } from './worldMap';
import type { Effect, FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { formatDice } from '../engine/dice';
import type { CascadeStep } from './pendings';
import { garanti } from '../lib/garanti';
import { reprendreLeVoyage, type TravelRecapDay } from './travelFlow';
import { noteEvent } from './evenementDuJour';
import { voyageEnVue } from './voyageEnVue';
import { applyEffects, jouerFlowEntier, jouerLesClotures, runFlow } from './combatEffects';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { applyVesselCrewLoss, navigationDuNavire, nombreDInscrits, postesPerdus, resolveVesselWeek, shipboardSouls } from './shipCrew';
import { navireVise } from './navireOps';
import { estCompetenceDePropulsion } from '../engine/crewMorale';
import { applierDe, jetDeLaRangee, rollBatchParticipant, runCascadeImmediate, startCascade, stepInteraction, tableSpec, toutResoudre } from './cascade';
import { feedFromMeal, noterLeRepas, rationCount } from '../engine/provisions';
import {
  dayIndex,
  duskMinute,
  EPOCH_YEAR,
  fromDate,
  joursParSemaine,
  minutesParSemaine,
  minutesUntilNext,
  MINUTES_PER_DAY,
  semainesCompletes,
} from '../engine/clock';
import type { Id } from '../data/schemas/grammaire/ref';
import type { MeteoImposee } from '../data/schemas/grammaire/valeurs';
import {
  inexplique,
  membresHorsDifficulte,
  soutienDe,
  appliquerEnChaine,
  avanceEtapeCascade,
  avanceJusquAuGenre,
  draineCascade,
  draineEtapes,
  type PoseDe,
  type ChoisitCle,
  poseLeMaximum,
  tomberLesDes,
  TESTE_DE_TEST,
  jouerLInitiative,
} from './cascade.testkit';
import { attendreLEvenementDePort } from './evenementDePort.testkit';
import { jetsEnVue } from './jetsEnVue';
import { crewRoleValue } from '../engine/crewMorale';
import { orientationOutcome, savoirOceansBonus, seaMilesPerDay } from '../engine/seaNavigation';
import { dataLabel } from '../data/schemas/dataLabel';
import { findTableEntry } from '../engine/tables';
import type { SignalDuPort } from '../data/schemas/defs/naval-ports';
import { buildBand, displayStep, stepPrecision, testeurDOffice } from './rollSeam';
import { rollLine } from './ligneDeJet';
import {
  entreeDeDonnee,
  entreeDeJalon,
  entreeDeNarration,
  type EntreeDuJournal,
} from '../engine/journal';
import { redigerLEntree } from '../hote/journal';
import { t } from '../i18n';
import { hasCoat } from '../engine/exposure';
import { applyOps, entreeSansObjet } from '../engine/ops';
import { checkBattleOver } from './combatFlow';
import {
  modDuVoyageRapide,
  paliersDeVoyageRapide,
  seaBoardEventById,
  scoreDHumeur,
} from '../engine/seaVoyage';
import { tonDuFait, type RecapEvent } from './recapLine';
import { findSeaHazard, penaliteDEmpetrement, type SeaHazardDef } from '../engine/seaPerils';
import { nomDe } from '../engine/nom';
import { hullShipSize, shipSizeOfLength } from '../engine/coque';
import { overspeedRow, rangeesDuChangementDeCap } from '../engine/seaNavigation';
import type { RegleOptionnelleId } from '../engine/policy';
import { COND, hasCondition, isOutOfAction, sourceDeLEtat, stacks } from '../engine/conditions';
import { poserSurLaCoqueDuTrajet } from './coqueDuTrajet.testkit';
import { WORLD_STEP_OWNER } from './pendings';
import { lireLePorteur } from './soldeDuJet';
import { poserLeSiegeMJ, seatOwns } from './sieges';
import type { CampaignVessel, NetState } from './etat';
import { modalOwnerOf } from './modalArbiter';
import { contagiousDiseases, contractDisease } from '../engine/disease';
import { makeRNG } from '../engine/dice';
import { cibleDe, ECHEC_SANS_JET, estJete, evaluateTest, cibleDuTest } from '../engine/tests';
import { jete, drFixe, verdictFixe } from '../engine/tests.testkit';
import { hullNavalTraits } from '../engine/navalTraits';
import { applierQuiOuvre, avecLesTables, cleDeFixture } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import type { GenreDeCascade } from './tablesPosees';
import {
  aucunDe,
  desEnSuite,
  deFixe,
} from '../engine/dice.testkit';
import { ligneDe } from '../engine/modLine.testkit';
import { RULE_REF } from '../engine/ruleRefs';
import { refDeRegle } from '../engine/reglesChiffrees';
import { blessuresDeBase, blessuresSurLeProfil, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { entreeDeFait, faitDePossession, faitsDe, objetPossede, type FaitApplique } from '../engine/faits';
import { texteOuNomDe, jetDe, entreeDeMaladie } from '../engine/journal.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { avecLaPosition } from './compagnies';
import { humanizeRefus } from './codex/refus';
import { toMoney } from '../engine/money';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDe, moralDeTest } from '../engine/moralDeTest.testkit';

/** L'entrée d'une manche de Poursuite en mer (MDG 13 l.354-370). */
const estMancheEnMer = (e: EntreeDuJournal): boolean => e.sorte === 'compte' && e.compte.flux === 'poursuite' && 'enMer' in e.compte;
/** Le réseau où le siège 1, assis à la table (`siegesDeLaTable`), tient le rôle MJ. */
const mjAuSiege1 = (net: NetState): NetState => poserLeSiegeMJ({ ...net, seatNames: { ...net.seatNames, 1: 'MJ' } }, 1);

/** La Météo du jour en mer, au journal (MDG 13 l.164). */
const estLaMeteo = (e: EntreeDuJournal): boolean => e.sorte === 'donnee' && e.detail?.nature === 'meteoEnMer';
/** L'évènement de port tiré, au journal (MDG 15 l.127-129). */
const estLEvenementDePort = (e: EntreeDuJournal): boolean => e.sorte === 'donnee' && e.cible.category === 'seaPortEvents';
/** Les repères d'Orientation que disent `entrees` (MDG 13 l.307-331). */
const reperesDe = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) => (e.sorte === 'donnee' && e.detail?.nature === 'reperes' ? [e.detail] : []));

/**
 * VOYAGE MARITIME (7b) — la traversée jour par jour sur le navire de campagne (MDG 13/15), pilotée
 * par le pipeline CASCADE (#275 Ronde 2 cran 3) : un jour = `pendingCascade` `purpose:'travelDay'`,
 * Blessures de coque persistées sur `CampaignVessel` (#30), services portuaires. L'équipage hors
 * combat = les PJ (MDG 14 l.39).
 */

let banc: Banc;

/** Trois héros à l'Agilité distincte : l'ordre d'Initiative d'un abordage ne demande aucun départage. LDB 13 l.31 */
const troisHeros = (): Combatant[] => tousLesHerosDeScenario(idsDeTest).slice(0, 3)
  .map((h, i) => ({ ...h, characteristics: { ...h.characteristics, agilite: h.characteristics.agilite + i } }));

// La saison du jour de mer se lit au calendrier de fixture : l'époque y tombe au printemps.
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.recomposer(avecLeCalendrierDeFixture(banc.getState().catalogue));
});

const get = () => banc.getState();

function poserLaRegle(id: RegleOptionnelleId, valeur: string | number | boolean): void {
  const { catalogue } = get();
  banc.recomposer(catalogueDeTest({ ...livreDe(catalogue), regles: { ...catalogue.composition.regles, [id]: valeur } }));
}
const permettreLeSuccesDEquipageAZero = (): void => poserLaRegle('equipage-zero-dr-succes', true);
const set: Banc['setState'] = (e) => banc.setState(e);
/** Les dés de seuil du péril d'auteur `libelle` au journal. */
const desDuPeril = (libelle: string): number => get().journal
  .filter((l) => l.sorte === 'jet' && l.contexte?.id === 'seuil' && 'libelle' in l.camp.sujet && l.camp.sujet.libelle === libelle).length;

/** Pose sur la coque de trajet l'État `id` du péril `perilId`. MDG 13 l.473, l.485 */
const etatDuPeril = (id: 'echoue' | 'empetre-navire', perilId: string) => poserSurLaCoqueDuTrajet(banc, id, perilId);

/** Recompose le banc avec le péril `perilId` réécrit par `reecrire`. */
function avecLePeril(perilId: string, reecrire: (h: SeaHazardDef) => SeaHazardDef): void {
  const cat = get().catalogue;
  const perils = cat['sea-perils.json'];
  banc.recomposer(catalogueDeTest({ ...livreDe(cat), 'sea-perils.json': { ...perils, hazards: perils.hazards.map((h) => (h.id === perilId ? reecrire(h) : h)) } }));
}

function enjeuDe(etape: CascadeStep['stake']) {
  if (!etape || !('key' in etape)) throw new Error('Enjeu attendu dans le catalogue');
  const contenu = texteDeLEnjeu(etape.key, get().catalogue);
  if (!contenu) throw new Error(`Enjeu inconnu « ${etape.key.kind} »`);
  return { text: interpolerLEnjeu(etape, contenu.texte), foyer: contenu.foyer };
}

type EvenementDeBordDeFixture = Omit<Catalogue['sea-events.json']['boardEvents']['entries'][number], 'consequence'> & { consequence?: unknown };
function poserLesEvenementsDeBord(entrees: EvenementDeBordDeFixture[]): void {
  const cat = get().catalogue;
  const doc = cat['sea-events.json'];
  banc.recomposer(catalogueDeTest({
    ...livreDe(cat),
    'sea-events.json': { ...doc, boardEvents: { ...doc.boardEvents, entries: entrees as typeof doc.boardEvents.entries } },
  }));
}

function sceneDuKraken(): Scene {
  const s = emptyScene('scene-test', 10, 10); s.id = 'kraken'; s.label = 'Mer';
  return avecRencontres(s, [{
    id: 'enc-kraken',
    enemies: [{ statblock: { type: 'statblock', label: 'Kraken', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, B: 8 } }, pos: { x: 5, y: 5 } }],
  }]);
}
const combatPeril: WorldMap = {
  ...carteDeMer,
  routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Kraken', chancePct: 100, effects: [{ type: 'transition', scene: { id: 'kraken' } }] }] }],
};

function freshState() {
  seedBattleRng(1); // jour 1 navigable → le Test de Progression se joue
  set({
    party: troisHeros(),
    scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null,
    worldMap: carteDeMer,
    ...avecLaPosition(get(), { lieu: lieuDeTest('A') }),
    travelPlan: null,
    travelRecap: null,
    pendingRest: null,
    pendingCascade: null,
    suspendedCascades: [],
    gameTime: 8 * 60, // 08:00 jour 0
    lastUpkeepDay: 0,
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ roleId: 'mousse', count: 15 }] },
    journal: [],
  } as never);
}

function cataloguesDuJour() {
  const origine = get().catalogue;
  const meteo = origine['sea-weather.json'];
  const source = { book: 'livre-meteo-de-test', page: 1 };
  const ordreA = ['calme-plat', 'legere-brise', 'brise-fraiche', 'vent-modere', 'vent-violent', 'violente-tempete'];
  const ordreB = ['legere-brise', 'calme-plat', 'brise-fraiche', 'vent-violent', 'vent-modere', 'violente-tempete'];
  const composer = (version: 'A' | 'B') => {
    const a = version === 'A';
    const ordre = a ? ordreA : ordreB;
    const mod = a ? 0 : 1;
    const axe = (id: string, label: string) => ({ id, label: `${label} ${version}`, source });
    const cat = catalogueDeTest({
      ...livreDe(origine),
      'books.json': [...origine['books.json'], { id: source.book, type: 'books', label: 'Météo de test', abbr: 'TEST', language: 'VF', folder: null }],
      'sea-weather.json': {
        ...meteo, source,
        table: { die: { n: 1, sides: 10 }, entries: [
          { min: 1, max: 6, precipitations: { id: 'aucune' }, temperature: { id: 'mediane' }, visibilite: { id: a ? 'degage' : 'brume' }, vent: { id: 'legere-brise' }, source },
          { min: 7, max: 14, precipitations: { id: 'legeres' }, temperature: { id: a ? 'froide' : 'chaude' }, visibilite: { id: a ? 'brume' : 'degage' }, vent: { id: 'brise-fraiche' }, source },
        ] },
        seasonMod: { source, saisons: { ete: mod, automne: mod, hiver: mod, printemps: mod } },
        roseDesVents: { die: { n: 1, sides: 10 }, entries: [
          { min: 1, max: 6, direction: a ? 'dominant' : 'est', source },
          { min: 7, max: 10, direction: a ? 'nord' : 'sud', source },
        ] },
        windTickThreshold: a ? 1 : 2,
        windTicksPerDay: a ? 1 : 2,
        precipitations: [axe('aucune', 'Aucune'), axe('legeres', 'Légères')],
        visibilites: [axe('degage', 'Dégagé'), axe('brume', 'Brume')],
        vents: ordre.map((id) => {
          const vent = meteo.vents.find((v) => v.id === id)!;
          return { ...vent, ...axe(id, vent.label) };
        }),
      },
      'weather.json': { ...origine['weather.json'], temperatures: [axe('mediane', 'Médiane'), a ? axe('froide', 'Froide') : axe('chaude', 'Chaude')] },
    });
    return { version, cat, ordre };
  };
  const a = composer('A');
  return [a, composer('B'), a];
}

it('le départ, son annonce et les crans du lendemain lisent le catalogue du voyage', () => {
  const origine = get().catalogue;
  for (const { version, cat, ordre } of cataloguesDuJour()) {
    banc.abandonner();
    freshState();
    set({
      pendingSeaActivities: null, vessel: { ...get().vessel!, daysToEvent: 5 },
      party: get().party.map((h, i) => i === 0 ? { ...h, skills: [...h.skills, { id: 'voile', spec: 'cogue', characteristic: 'agilite' as const, advances: 10 }] } : h),
    });
    const getDuVoyage = () => ({ ...get(), catalogue: cat });
    const a = version === 'A';
    const weather: SeaWeather = a
      ? { precipitations: 'aucune', temperature: 'froide', visibilite: 'degage', vent: 'legere-brise' }
      : { precipitations: 'legeres', temperature: 'chaude', visibilite: 'brume', vent: 'brise-fraiche' };
    const windFrom = a ? 'nord' : 'sud';
    expect(get().catalogue).toBe(origine);
    expect(windForces(cat)).toEqual(ordre);
    const des = vi.spyOn(battleRng(), 'int');
    try {
      des.mockImplementation(desEnSuite([6, 8, 2, 6, 7]).int);
      const plan = buildSeaPlan(getDuVoyage, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
      expect(des, 'le départ ne tire rien').not.toHaveBeenCalled();
      set({ travelPlan: plan });
      runSeaDay(getDuVoyage, set);
      expect(des, 'un dé par axe, un pour la direction').toHaveBeenCalledTimes(5);
      expect(get().travelPlan!.sea).toMatchObject({ weather, windFrom, heading: 'est' });
      des.mockClear().mockImplementation(aucunDe.int);
      expect(get().travelPlan!.sea!.lines, 'la météo ne s’inscrit qu’au journal').toEqual([]);
      expect(get().journal.filter(estLaMeteo)).toEqual([entreeDeDonnee({ category: 'seaWeather', id: 'seaWeather' }, { nature: 'meteoEnMer', meteo: weather, ventDe: windFrom, cap: 'est' })]);
      const cascade = get().pendingCascade!;
      const choix = cascade.participants[cascade.cursor];
      expect(choix).toMatchObject({ id: 'merProgressionChoix', kind: 'merProgressionChoix' });
      expect(choix.options?.map((option) => option.key)).toEqual(['crew', 'nav']);
      expect(des).toHaveBeenCalledTimes(0);

      banc.abandonner();
      const duMatin = get().travelPlan!;
      set({ pendingCascade: null, travelPlan: { ...duMatin, sea: { ...duMatin.sea!, daysAtSea: joursParSemaine() - 1, milesToday: 0 } } });
      continueSeaDayAfterExhaustion(getDuVoyage, set);
      expect(des, 'le soir ne tire pas le lendemain').not.toHaveBeenCalled();
      expect(get().pendingSeaActivities?.day).toMatchObject({ kmFrom: 0, kmTo: 0, sea: { meteo: weather, windFrom, heading: 'est' } });
      const faces = a ? [5, 2, 8, 1, 2, 6] : [5, 2, 8, 1, 7, 6, 7];
      des.mockClear().mockImplementation(desEnSuite(faces).int);
      set({ pendingSeaActivities: null, pendingRest: null });
      runSeaDay(getDuVoyage, set);
      expect(des).toHaveBeenCalledTimes(faces.length);
      expect(get().travelPlan!.sea).toMatchObject({
        daysAtSea: joursParSemaine(), windFrom: a ? 'ouest' : 'sud',
        weather: { precipitations: 'aucune', temperature: 'mediane', visibilite: a ? 'brume' : 'degage', vent: a ? 'brise-fraiche' : 'calme-plat' },
      });
    } finally {
      des.mockRestore();
    }
  }
});

/** Le héros `h` sous protection magique de la météo (op `weatherWard`) : aucun Test d'Exposition. */
function abriteDesIntemperies(h: Combatant): Combatant {
  applyOps(h, [{ op: 'weatherWard' }], { auteurId: null, idNeuf: idsDeTest, label: 'Peau de loup d’hiver' });
  return h;
}

/** Fait avancer LA cascade active d'UNE étape — pilote PARTAGÉ `cascade.testkit › avanceEtapeCascade`. */

function stepCascade(): void {
  avanceEtapeCascade(get);
}

/** L'étape de cascade ouverte sous le curseur : sa valeur cible de Test étendu et la sorte que `jetsEnVue` en lit. LDB 12 l.174 */
function etendueOuverte(): { cible: number | undefined; sorte: string | undefined } {
  const p = get().pendingCascade!;
  return { cible: p.participants[p.cursor]?.extendedDrTarget, sorte: jetsEnVue(get())[0]?.sorte };
}

/** Joue la cascade active jusqu'à ouvrir l'étape `kind`, et rend `etendueOuverte`. */
function ouvrirLEtapeEtendue(kind: string): ReturnType<typeof etendueOuverte> | undefined {
  for (let i = 0; i < 80 && get().pendingCascade; i++) {
    const p = get().pendingCascade!;
    if (p.participants[p.cursor]?.kind === kind) return etendueOuverte();
    stepCascade();
  }
  return undefined;
}

describe('Contagion de proximité en mer (LDB 20 l.206 ; MDG 14 l.208)', () => {
  beforeEach(freshState);

  it('la journée détaillée expose les PJ à l’équipage jusqu’au crépuscule avant la halte', () => {
    const debut = get().gameTime + 30;
    const minutes = minutesUntilNext(debut, duskMinute());
    const verole = contractDisease('verole-urticante', { incubation: 'instant', duration: enJours(5) })!;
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
    const verole = contractDisease('verole-urticante', { incubation: 'instant', duration: enJours(5) })!;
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
    expect(get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind).toBe('jetDeTestDeScene');
    expect(get().flags['echeance-mer']).toBeUndefined();
    expect(get().scheduledEffects).toEqual([]);
    get().jetLancer('test');
    get().jetValider('test');
    expect(get().gameTime - debut).toBe(60);
    expect(get().pendingShoreLeave).toBeNull();
    expect(get().pendingTest?.sujet?.characteristic).toBe('endurance');
    expect(get().flags['echeance-mer']).toBeUndefined();
    get().jetLancer('test');
    get().jetValider('test');
    draineEtapes(get);
    expect(get().flags['echeance-mer']).toBe(true);
    expect(get().gameTime - debut).toBe(jours * MINUTES_PER_DAY);
    expect(get().pendingShoreLeave).toBeTruthy();
    expect(get().travelPlan).toBeNull();
  });
});

describe('buildSeaPlan — appareillage sur le navire de campagne', () => {
  beforeEach(freshState);

  it('exige un navire de campagne ; la coque de trajet repart des Blessures PERSISTÉES (#30)', () => {
    set({ vessel: null } as never);
    expect(planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])).toBeNull();
    freshState();
    set({ vessel: { ...get().vessel!, wounds: { current: 20, max: 50 } } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    expect(plan.mode).toBe('mer');
    expect(plan.sea!.heading).toBe('est');
    expect(plan.vehicle!.wounds.current).toBe(20); // Blessures de coque persistantes
  });

  it('jette sans défaut silencieux si la route mer n\'a pas de seaHeading (#416, pit #408)', () => {
    expect(() => planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), { km: 550 })).toThrow(/seaHeading/);
  });

  it('la traversée en vue compte en milles, la distance de la route telle quelle (MDG 13/15 l.57-78)', () => {
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])! });
    expect(voyageEnVue(get())).toMatchObject({ voie: 'maritime', unite: 'milles', km: 550, fait: 0 });
  });
});

describe('#296 — state.vessel SOURCE UNIQUE de la coque de trajet (non-divergence)', () => {
  beforeEach(freshState);

  it('un Dégât de coque en cours de traversée se lit IDENTIQUEMENT sur vessel (damageVesselHull)', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: plan });
    damageVesselHull(get, set, get().travelPlan!.vehicle!, 12, { label: 'Écueil' });
    expect(get().vessel!.wounds!.current).toBe(get().travelPlan!.vehicle!.wounds.current);
    expect(get().vessel!.wounds!.current).toBe(plan.vehicle!.wounds.max - 8);
    healVesselHull(get, set, get().travelPlan!.vehicle!, 3, { label: 'Calfatage' });
    expect(get().vessel!.wounds!.current).toBe(get().travelPlan!.vehicle!.wounds.current);
    expect(get().vessel!.wounds!.current).toBe(plan.vehicle!.wounds.max - 5);
  });

  it('reprise après une interruption (combat naval) : la coque de trajet, périmée, est RECHARGÉE depuis vessel.wounds — la reprise n’écrase plus le writeback du combat', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, interrupted: true } }); // voyage interrompu, coque de trajet = état D'AVANT combat
    const intactMax = plan.vehicle!.wounds.max;
    // `finalizeBattle` (combatFlow.ts) a déjà écrit la fin du combat naval sur `vessel.wounds` — la copie
    // de travail embarquée dans `travelPlan.vehicle` n'a pas bougé (objet distinct de la coque de bataille).
    set({ vessel: { ...get().vessel!, wounds: { current: intactMax - 15, max: intactMax } } });
    expect(get().travelPlan!.vehicle!.wounds.current).not.toBe(intactMax - 15); // toujours périmée avant la reprise
    reprendreLeVoyage(get, set);
    // Le rechargement a eu lieu AVANT que `runSeaDay` ne reprenne — aucun Dégât ultérieur ne peut avoir
    // déjà écrasé vessel avec l'ancienne valeur (c'était le bug caché du #296).
    expect(get().vessel!.wounds!.current).toBe(intactMax - 15);
  });

  it('#308 — effet adjustVessel (valeur ABSOLUE d\'auteur) pendant une traversée active : travelPlan.vehicle et vessel restent d\'accord', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: plan });
    applyEffects(get, set, [{ type: 'adjustVessel', hullCurrent: 12, hullMax: plan.vehicle!.wounds.max }]);
    expect(get().vessel!.wounds!.current).toBe(12);
    expect(get().travelPlan!.vehicle!.wounds.current).toBe(12);
  });

  it('la journée close ne porte que le DELTA de coque ; après un soin, la coque vive suit et la chronique du jour clos garde son delta', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const hull0 = get().travelPlan!.vehicle!.wounds.current;
    damageVesselHull(get, set, get().travelPlan!.vehicle!, 14, { label: 'Écueil' });
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      if (!get().pendingCascade) break;
      stepCascade();
    }
    const day = get().travelPlan!.log!.slice(-1)[0]!;
    expect(day.sea!.hullDelta).toBe(-10); // ce que la journée a coûté à la coque
    // Réparation APRÈS la clôture : la surface vive suit, et la chronique du jour clos garde son delta.
    healVesselHull(get, set, get().travelPlan!.vehicle!, 10, { label: 'Calfatage' });
    expect(get().vessel!.wounds!.current).toBe(hull0);
    expect(day.sea!.hullDelta).toBe(-10);
  });
});

describe('journée en mer — la journée est UNE cascade `purpose:travelDay` (#275 Ronde 2 cran 3)', () => {
  beforeEach(freshState);

  it('partirEnVoyage(mer) déroule la journée : Progression et Orientation sont des étapes de la cascade ; la nuit = halte de repos', () => {
    const kinds: string[] = [];
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    // La cascade se déroule étape par étape — garde-fou 30 pas (événements/crises possibles).
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      if (cur) kinds.push(cur.kind);
      stepCascade();
    }
    expect(kinds).toContain('equipage-progression'); // Test quotidien de Progression (MDG 14 l.61, ch.15 l.78)
    expect(kinds).toContain('equipage-orientation'); // « un Test par jour de voyage » (MDG 13 l.311)
    expect(get().pendingRest).toBeTruthy(); // halte de nuit — machinerie de repos EXISTANTE
    expect(get().travelPlan!.sea!.daysAtSea).toBe(1);
    // La journée de mer s'arrête au CRÉPUSCULE (18:00) : la nuit de sommeil (halte) enjambe minuit —
    // un seul franchissement de jour par cycle jour+nuit (l'entretien s'y résout, après le repas).
    expect(get().gameTime).toBe(18 * 60); // départ 08:00 jour 0 → crépuscule du même jour
  });
});

/**
 * SEUIL DE SUCCÈS d'un Test d'équipage résolu PAR CASCADE (#1019) — MDG 14 l.13. La machinerie de batch
 * (`cascade.ts`) est sous quarantaine d'import naval (#328) : le flux propriétaire lui INJECTE son
 * prédicat (`reglesDeSucces['crew-test']`), l'étape ne portant que l'id.
 * Sans cette injection, une étape de voyage retomberait sur le seuil générique et IGNORERAIT la règle
 * optionnelle `equipage-zero-dr-succes`.
 */
describe('Test d’équipage par CASCADE — seuil de succès injecté par le flux naval (MDG 14 l.13, #1019)', () => {
  beforeEach(freshState);

  /** Avance la journée jusqu'à l'étape d'équipage `kind` (non encore jouée), et la rend. */
  function driveToCrewStep(kind: string): CascadeStep | undefined {
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      if (cur?.kind === kind) return cur;
      stepCascade();
    }
    return undefined;
  }

  /** Joue la journée jusqu'à l'étape `equipage-progression`, FORCE un total d'équipage de 0 DR (chaque
   *  contributeur à 0), valide, et rend le `result` agrégé de l'étape committée. */
  function crewStepAtZero(): { sl: number; success: boolean } {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const step = driveToCrewStep('equipage-progression');
    expect(step).toBeTruthy();
    expect(step!.meta?.aggregateSuccessRule).toBe('crew-test'); // le flux naval verse SON id de règle
    expect(Number(step!.meta?.aggregateFlatDR ?? 0)).toBe(0); // Moral 75, sans saboteur ni trait → total = Σ des DR
    const p = get().pendingCascade!;
    const zeroed = p.participants.map((s, i) => (i !== p.cursor ? s : {
      ...s, participants: s.participants!.map((part) => ({ ...part, result: { roll: 40, target: 40, sl: drFixe(0), success: verdictFixe(true) } })),
    }));
    set({ pendingCascade: { ...p, participants: zeroed } });
    get().jetValider('cascade'); // agrège via `aggregateBatchStep` → prédicat de succès du registre
    const committed = get().pendingCascade?.participants.find((s) => s.kind === 'equipage-progression') ?? zeroed[p.cursor];
    return { sl: committed.result!.sl, success: committed.result!.success };
  }

  it('DR total 0 → ÉCHEC par défaut (« 1 DR ou plus … est un succès », l.13)', () => {
    const r = crewStepAtZero();
    expect(r.sl).toBe(0);
    expect(r.success).toBe(false);
  });

  it('DR total 0 → SUCCÈS sous la règle optionnelle « 0 DR compte comme un succès » (l.13, 2ᵉ phrase)', () => {
    permettreLeSuccesDEquipageAZero();
    const r = crewStepAtZero();
    expect(r.sl).toBe(0);
    expect(r.success).toBe(true); // le bord qui manquait avant l'injection
  });

  /** Le navire de campagne `vehicleId` à `mousses` inscrits et 3 héros à bord prend la mer : l'étape de Progression du jour. */
  function progressionAvec(vehicleId: string, mousses: number): CascadeStep {
    set({ vessel: { ...get().vessel!, vehicleId, crew: [{ roleId: 'mousse', count: mousses }] } });
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    return garanti(driveToCrewStep('equipage-progression'), vehicleId, 'étape de Progression');
  }
  /** Le Manque de bras que l'étape verse à l'agrégat : DR plat (Moral 75, sans saboteur ni trait : lui seul) et plafond. */
  const manqueDeBras = (step: CascadeStep) => ({ dr: Number(step.meta?.aggregateFlatDR ?? 0), plafond: step.meta?.aggregateCapTo });

  it('petit équipage à qui manque un bras : −2 DR et jamais mieux qu’un Succès Minime (MDG 14 l.55)', () => {
    expect(manqueDeBras(progressionAvec('cogue', 4))).toEqual({ dr: -2, plafond: 1 }); // 3 héros + 4 = 7, (É) 8
  });

  it('les héros comptent dans le minimum (MDG 13 l.77)', () => {
    expect(manqueDeBras(progressionAvec('cogue', 5))).toEqual({ dr: 0, plafond: undefined }); // 3 héros + 5 = 8
  });

  it('grand navire : −2 DR par tranche de 10 % manquante, rien sous la première (MDG 14 l.55)', () => {
    expect(manqueDeBras(progressionAvec('loup-imperial', 24))).toEqual({ dr: -2, plafond: 1 }); // 27/30 : 10 %
    freshState();
    expect(manqueDeBras(progressionAvec('loup-imperial', 25))).toEqual({ dr: 0, plafond: undefined }); // 28/30 : 6,7 %
  });

  it('le minimum est le (É) de la propulsion du jour : 5 bras tiennent les voiles d’un langskip, pas ses avirons (MDG 12 l.43)', () => {
    expect(manqueDeBras(progressionAvec('langskip', 2))).toEqual({ dr: 0, plafond: undefined }); // voile (É) 4
    const plan = get().travelPlan!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, modeToday: 'avirons' } } });
    const step = garanti(buildVoyageCrewStep(get, 'progression', 'equipage-progression'), 'langskip', 'étape aux avirons');
    expect(manqueDeBras(step)).toEqual({ dr: -2, plafond: 1 }); // avirons (É) 30
  });

  /** Un PJ ÉPINGLÉ (`shipRole`) à la barre sans Voile — Compétence Avancée sans Augmentation (LDB 09 l.30). */
  function barreSansVoile(): string {
    const [a, b, c] = get().party;
    set({ party: [a, b, { ...c, shipRole: 'timonier', skills: c.skills.filter((sk) => sk.id !== 'voile') }] });
    return c.id;
  }

  it('membre qui ne peut pas tenter son rôle : N+1 rangées, dont UNE échec sans jet à refus nommé (LDB 09 l.30 ; #2588 Q1)', () => {
    const muet = barreSansVoile();
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const rows = driveToCrewStep('equipage-progression')!.participants!;
    const sansJet = rows.filter((r) => r.result && !estJete(r.result));
    expect(sansJet.map((r) => r.id)).toEqual([muet]);
    expect(sansJet[0].result).toEqual(ECHEC_SANS_JET);
    expect(humanizeRefus(sansJet[0].refus!)).toBe(`${get().party[2].label} ne peut pas tenter le Test de Voile (Cogue).`);
    expect(sansJet[0].interactive).toBe(false);
    const tentables = rows.filter((r) => r.id !== muet);
    expect(tentables.length).toBeGreaterThan(0);
    expect(tentables.every((r) => r.result === null)).toBe(true); // les N autres attendent LEUR jet
  });

  it('membre qui ne peut pas tenter son rôle : total = Σ des N jets + DR plats (MDG 14 l.13)', () => {
    const muet = barreSansVoile();
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const step = driveToCrewStep('equipage-progression')!;
    for (const r of step.participants!) if (r.id !== muet) get().jetLancer('cascadeEnBande', r.id);
    const p = get().pendingCascade!;
    const rolled = p.participants[p.cursor];
    const somme = rolled.participants!.filter((r) => r.id !== muet).reduce((t, r) => t + jete(r.result).sl * (r.essential ? 2 : 1), 0);
    get().jetValider('cascade');
    const committed = get().pendingCascade?.participants.find((s) => s.kind === 'equipage-progression') ?? rolled;
    expect(committed.result!.sl).toBe(somme + Number(rolled.meta?.aggregateFlatDR ?? 0));
  });

  it('membre qui ne peut pas tenter son rôle : ni jet, ni Résilience, ni Chance — aucun tirage consommé (LDB 09 l.30 ; #2588 Q1)', () => {
    const muet = barreSansVoile();
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    driveToCrewStep('equipage-progression');
    const avant = get().party.find((h) => h.id === muet)!;
    const points = { fortune: Math.max(1, avant.fortune ?? 0), resilience: Math.max(1, avant.resilience ?? 0) };
    Object.assign(avant, points);
    seedBattleRng(9);
    get().jetLancer('cascadeEnBande', muet);
    get().jetForcerLaReussite('cascadeEnBande', muet);
    get().jetAjouterUnDR('cascadeEnBande', muet);
    get().jetRelancer('cascadeEnBande', muet);
    const p = get().pendingCascade!;
    expect(p.participants[p.cursor].participants!.find((r) => r.id === muet)!.result).toEqual(ECHEC_SANS_JET);
    const apres = get().party.find((h) => h.id === muet)!;
    expect({ fortune: apres.fortune, resilience: apres.resilience }).toEqual(points); // aucun point dépensé
    expect(battleRng().int(1, 1_000_000)).toBe(makeRNG(9).int(1, 1_000_000));
  });

  it('équipage au complet : aucune pénalité de Manque de bras, aucun plafond', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const step = driveToCrewStep('equipage-progression');
    expect(Number(step!.meta?.aggregateFlatDR ?? 0)).toBe(0);
    expect(step!.meta?.aggregateCapTo).toBeUndefined();
  });
});

describe('Carte marine (MDG 15) — Orientation & Planque (#147)', () => {
  beforeEach(freshState);


  it.each([0, 2, 3])('Carte portée par le Navigateur : le réglage %i donne exactement ces DR au total (MDG 15 l.290)', (bonus) => {
    banc.recomposer(catalogueDuBanc({ 'mer-carte-orientation-dr': bonus }));
    function orienter(avecCarte: boolean) {
      freshState();
      const [navigateur, ...autres] = get().party;
      const carte = itemFromTrappingById('carte-marine', idsDeTest, undefined, { trajet: { route: 'r1', jour: 0 } })!;
      set({ party: [{
        ...navigateur,
        shipRole: 'navigateur',
        skills: [{ id: 'orientation', characteristic: 'intelligence', advances: 40 }],
        items: avecCarte ? [carte] : [],
      }, ...autres] });
      get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
      for (let i = 0; i < 30; i++) {
        const p = get().pendingCascade;
        const etape = p?.participants[p.cursor];
        expect(etape).toBeDefined();
        if (etape!.kind === 'equipage-orientation') break;
        avanceEtapeCascade(get, () => 29);
      }
      const p = get().pendingCascade!;
      const etape = p.participants[p.cursor];
      expect(etape.kind).toBe('equipage-orientation');
      expect(etape.participants!.find((r) => r.id === navigateur.id))
        .toMatchObject({ roleId: 'navigateur', essential: true, teste: { skill: { id: 'orientation' } } });
      avanceEtapeCascade(get, () => 29);
      const [bilan] = reperesDe(get().journal);
      expect(bilan).toBeDefined();
      return bilan.dr;
    }
    expect(orienter(true) - orienter(false)).toBe(bonus);
  });

  function driveDayCaptureOrientation(): { plat: number; carte: NonNullable<CascadeStep['modsDR']> } | undefined {
    let extra: ReturnType<typeof driveDayCaptureOrientation>;
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      // À Moral 75 (bande crewTestDR 0), le DR plat isole le sabotage ; la Carte marine se nomme.
      if (cur?.kind === 'equipage-orientation') {
        extra = { plat: Number(cur.meta?.aggregateFlatDR ?? 0), carte: (cur.meta?.aggregateDRMods ?? []).filter((m) => m.ref?.category === 'trappings') };
      }
      stepCascade();
    }
    return extra;
  }

  it('un héros portant la Carte marine de la route → +2 DR au Test d’Orientation quotidien (règle maison mer-carte-orientation-dr)', () => {
    const chart = itemFromTrappingById('carte-marine', idsDeTest, undefined, { trajet: { route: 'r1', jour: 0 } })!;
    set({ party: get().party.map((h, i) => (i === 0 ? { ...h, items: [...(h.items ?? []), chart] } : h)) } as never);
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    expect(driveDayCaptureOrientation()).toEqual({ plat: 0, carte: [{ label: chart.label, famille: 'jet', dr: 2, ref: { category: 'trappings', id: 'carte-marine' } }] });
  });

  it('la Carte marine d’une autre route → aucun bonus d’Orientation : elle aide entre ses deux ports (MDG 15 l.290)', () => {
    const chart = itemFromTrappingById('carte-marine', idsDeTest, undefined, { trajet: { route: 'une-autre-route', jour: 0 } })!;
    set({ party: get().party.map((h, i) => (i === 0 ? { ...h, items: [...(h.items ?? []), chart] } : h)) } as never);
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    expect(driveDayCaptureOrientation()).toEqual({ plat: 0, carte: [] });
  });

  it('sans Carte marine → aucun bonus d’Orientation', () => {
    get().partirEnVoyage('r1', 'mer');
    expect(driveDayCaptureOrientation()).toEqual({ plat: 0, carte: [] });
  });

  it('#214 : un saboteur authoré sur la coque de campagne pèse (−DR) sur les Tests d’équipage de VOYAGE, clampé [-5,0]', () => {
    set({ vessel: { ...get().vessel!, saboteurDR: -3 } });
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    expect(driveDayCaptureOrientation()).toEqual({ plat: -3, carte: [] }); // MDG 14 l.45-47

    freshState();
    set({ vessel: { ...get().vessel!, saboteurDR: -9 } }); // hors fourchette RAW → clampé à -5
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    expect(driveDayCaptureOrientation()).toEqual({ plat: -5, carte: [] });
  });

  it('Planque (l.292) : sûre tant que le dépositaire GARDE la carte, à découvert si elle est perdue', () => {
    const hero = get().party[0];
    // Stash chartSecured à rate 100 = découverte GARANTIE sans la carte → isole l'effet de la possession.
    const deposit = { uid: 'depot-1', heroId: hero.id, kind: 'planque' as const, brass: 1000, rate: 100, chartSecured: true };

    // (a) le héros GARDE la carte → EN SÛRETÉ : le trésor est récupéré malgré rate 100. Le retrait est
    // recrédité au DÉPOSITAIRE (interludeFlow `bankWithdrawInner`, SOCLE POSSESSIONS #531) — SA bourse.
    const chart = itemFromTrappingById('carte-marine', idsDeTest)!;
    set({ party: get().party.map((h, i) => (i === 0 ? { ...h, items: [chart] } : h)), bank: [deposit] } as never);
    bankWithdraw(get, set, 'depot-1');
    expect(get().bank).toHaveLength(0);
    expect(toBrass(bourseOf(get().party[0]))).toBe(1000); // récupéré sur la bourse du déposant

    // (b) la carte est PERDUE (héros sans carte) → même stash → DÉCOUVERT : son d100 passe par la porte des jets, et
    // tout jet sous le seuil (rate 100) la perd (LDB 23 l.170).
    set({ party: get().party.map((h, i) => (i === 0 ? { ...h, items: [] } : h)), bank: [deposit] } as never);
    bankWithdraw(get, set, 'depot-1');
    expect(get().pendingCascade?.participants.map((p) => [p.kind, p.target]), 'le d100 de la planque est une étape de la porte').toEqual([['deBancaire', 100]]);
    avanceEtapeCascade(get, () => 99);
    expect(get().bank).toHaveLength(0);
    expect(toBrass(bourseOf(get().party[0]))).toBe(0);
  });
});

/** Groupe de prétirés, poste ÉPINGLÉ par index (`shipRole`, le geste du roster) ; Voile aux index
 *  `voile`, aucun autre porteur de Voile ni de Ramer. */
function equipage(postes: (string | undefined)[], voile: number[]): Combatant[] {
  const party = tousLesHerosDeScenario(idsDeTest).slice(0, postes.length).map((h, i) => ({
    ...h,
    ...(postes[i] ? { shipRole: postes[i] } : {}),
    skills: [...h.skills.filter((sk) => sk.id !== 'voile' && sk.id !== 'ramer'), ...(voile.includes(i) ? [{ id: 'voile', spec: 'cogue', characteristic: 'agilite' as const, advances: 10 }] : [])],
  }));
  set({ party } as never);
  return party;
}

describe('Tourbillon — l’Évasion se joue à la Difficulté du gabarit (MDG 13 l.531-535)', () => {
  beforeEach(freshState);

  it('C16 — l’entrée dans le tourbillon est son jalon : le tourbillon nommé et le DR cible de l’Évasion (#7051)', () => {
    const cat = get().catalogue;
    const perils = cat['sea-perils.json'];
    const tourbillon = { ...perils.tourbillons[0], id: 'tourbillon-de-fixture', label: 'Tourbillon (fixture)', evasion: { difficulty: 'accessible' as const, drCible: 10 } };
    banc.recomposer(catalogueDeTest({ ...livreDe(cat), 'sea-perils.json': { ...perils, tourbillons: [...perils.tourbillons, tourbillon] } }));
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    expect(entrerDansLeTourbillon(get, set, tourbillon.id, tourbillon.id)).toEqual([
      entreeDeJalon({ flux: 'tourbillon', moment: 'ouverture', tourbillon: { id: 'tourbillon-de-fixture', nom: 'Tourbillon (fixture)' }, cible: 10 }),
    ]);
  });

  function evasion(whirlpoolId: string): CascadeStep {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    entrerDansLeTourbillon(get, set, whirlpoolId, whirlpoolId);
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      if (cur?.kind === 'equipage-tourbillon') return cur;
      stepCascade();
    }
    throw new Error(`aucune étape d’Évasion jouée pour ${whirlpoolId}`);
  }

  it.each([
    ['tourbillon', 'intermediaire'],
    ['maelstrom', 'difficile'],
    ['rotation-lente', 'accessible'],
  ] as const)('%s : chaque membre jette l’Évasion %s, aucun DR plat sur le total (MDG 14 l.13)', (whirlpoolId, difficulte) => {
    const reference = Number(evasion('tourbillon').meta?.aggregateFlatDR ?? 0);
    freshState();
    const st = evasion(whirlpoolId);
    expect(membresHorsDifficulte(st, difficulte)).toEqual([]);
    expect(Number(st.meta?.aggregateFlatDR ?? 0)).toBe(reference);
  });

  // MSRC 12 l.66/140 ; Test de Navigation = Compétence de propulsion (MDG 13 l.17-19), Manœuvre comprise (l.119).
  it.each([
    ['bouteur', 'Bouteur', 20],
    ['greement-de-course', 'Gréement de course', -10],
  ] as const)('%s : ligne nommée %s sur la cible des seules rangées qui jettent la Compétence de propulsion, aucun DR plat', (traitId, label, value) => {
    const postes = ['capitaine', 'timonier', 'mousse', 'navigateur'];
    equipage(postes, [1, 2]);
    const sans = evasion('tourbillon');
    freshState();
    equipage(postes, [1, 2]);
    set({ vessel: { ...get().vessel!, upgrades: [{ id: traitId }] } });
    const avec = evasion('tourbillon');
    const navigation = navigationDuNavire(get, get().travelPlan!.vehicle!);
    const rangees = avec.participants!;
    const propulsion = rangees.filter((r) => r.teste.skill?.id === navigation.id);
    const autres = rangees.filter((r) => r.teste.skill?.id !== navigation.id);
    expect(propulsion.map((r) => r.roleId).sort()).toEqual(['mousse', 'timonier']);
    expect(autres.length).toBeGreaterThan(0);
    for (const r of propulsion) {
      expect(r.mods).toContainEqual({ label, value, famille: 'circonstance', ref: { category: 'navalTraits', id: traitId } });
      expect(r.target).toBe(sans.participants!.find((s) => s.id === r.id)!.target! + value);
    }
    for (const r of autres) {
      expect(r.mods?.some((m) => m.label === label)).toBeFalsy();
      expect(r.target).toBe(sans.participants!.find((s) => s.id === r.id)!.target);
    }
    expect(membresHorsDifficulte(avec, 'intermediaire')).toEqual([]);
    expect(Number(avec.meta?.aggregateFlatDR ?? 0)).toBe(Number(sans.meta?.aggregateFlatDR ?? 0));
  });
});

describe('Infestation de rats géants — Extermination des nuisibles Complexe (MDG 15 l.145)', () => {
  beforeEach(freshState);

  function driveDayCaptureExtermination(): CascadeStep | undefined {
    let extra: CascadeStep | undefined;
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      if (cur?.kind === 'equipage-extermination') extra ??= cur;
      stepCascade();
    }
    return extra;
  }

  /** L'infestation que pose la rangée de la donnée, par un événement de bord FORCÉ. */
  function infestationDeLaDonnee(): NonNullable<NonNullable<ReturnType<typeof get>['vessel']>['infestation']> {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'infestation-de-rats-geants' } } });
    runSeaDay(get, set);
    return get().vessel!.infestation!;
  }

  it('l’étape d’Extermination ouverte porte le total de l’infestation en cible de Test étendu (MDG 14 l.98)', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    set({ vessel: { ...get().vessel!, infestation: { label: 'Rats de fixture', crewTestType: 'extermination-nuisibles', difficulty: 'intermediaire', drCible: 13, progres: 0, chaqueNuit: EMPTY_FLOW } } });
    expect(ouvrirLEtapeEtendue('equipage-extermination')).toEqual({ cible: 13, sorte: 'etendu' });
  });

  it('Complexe (–10) : chaque membre jette l’Extermination Complexe, aucun DR plat sur le total (MDG 14 l.13)', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    set({ vessel: { ...get().vessel!, infestation: { label: 'Infestation de rats géants', crewTestType: 'extermination-nuisibles', difficulty: 'complexe', drCible: 25, progres: 0, chaqueNuit: EMPTY_FLOW } } });
    const st = driveDayCaptureExtermination()!;
    expect(membresHorsDifficulte(st, 'complexe')).toEqual([]);
    expect(st.meta?.aggregateFlatDR).toBeUndefined(); // Moral 75, sans saboteur ni trait
  });

  it('l’événement de bord FORCÉ pose l’infestation de la donnée sur le navire : Complexe, 25 DR', () => {
    const inf = infestationDeLaDonnee();
    expect(inf.difficulty).toBe('complexe');
    expect(inf.drCible).toBe(25);
    expect(inf.progres).toBe(0);
  });

  it('3d10 : un total NON multiple de 3 (ex. 4/7/11) est ATTEIGNABLE — 1d10×3 en interdirait 20/28', () => {
    const infestation = infestationDeLaDonnee();
    freshState();
    const vessel0 = get().vessel!;
    const contenance = entreeDe('vehicles', vessel0.vehicleId, get().catalogue)!.ship!.capacity; // MDG 12 l.72-77
    const seen = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      freshState();
      set({ vessel: { ...vessel0, infestation, cargo: [{ uid: 'lot-1', cargoId: 'bois-mer', enc: contenance, basePriceGold: 1 }] } });
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
      set({ travelPlan: plan });
      const before = get().vessel!.cargo!.reduce((n, l) => n + l.enc, 0);
      seedBattleRng(seed);
      continueSeaDayAfterCascade(get, set);
      tomberLesDes(get);
      const after = get().vessel!.cargo!.reduce((n, l) => n + l.enc, 0);
      const spoiled = before - after;
      expect(spoiled).toBeGreaterThanOrEqual(3);
      expect(spoiled).toBeLessThanOrEqual(30);
      seen.add(spoiled);
    }
    expect([...seen].some((v) => v % 3 !== 0)).toBe(true);
  });
});

describe('Infestation — les rats attaquent sur une étape d’Extermination à DR négatif (MDG 15 l.145, l.149)', () => {
  beforeEach(freshState);

  /** La journée de mer RÉELLE sous l'Infestation `ligne` de la donnée (son op appliquée par son Flow) : le d100 de
   *  chaque rangée de l'Extermination POSÉ à `d100(cible)`, la graine 1 posée au moment de ce jet, la
   *  face `face` au dé qui tire le membre du bord assailli. Rend l'état au dé `nombre` d'une attaque, ou à la nuit. */
  function journeeInfestee(ligne: 'infestation-de-rats-geants' | 'infestation-de-rats', d100: (cible: number) => number, face = 1) {
    const ev = seaBoardEventById(ligne, get().catalogue)!;
    jouerFlowEntier(runFlow(get, set, ev.consequence!, ev.label));
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      const p = get().pendingCascade;
      if (!p || p.participants[p.cursor]?.kind === 'nombreDAttaquesSubies') break;
      avanceEtapeCascade(get, (e, rangee) => (e.kind === 'equipage-extermination' && rangee ? (seedBattleRng(1), d100(rangee.target!))
        : e.kind === 'effetDe' && e.de?.spec.n === 1 ? face : undefined));
    }
    return get();
  }

  it('à l’arrivée, les 1d10 heures d’Extermination sont comprises dans la journée de mer', () => {
    const ev = seaBoardEventById('infestation-de-rats', get().catalogue)!;
    jouerFlowEntier(runFlow(get, set, ev.consequence!, ev.label));
    set({ worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: 1 }] } });
    const depart = get().gameTime;

    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const etapes = draineCascade(get, 30, (etape, rangee) =>
      etape.kind === 'equipage-extermination' && rangee ? Math.min(10, rangee.target!) : undefined);

    expect(etapes).toContain('equipage-extermination');
    expect(get().travelPlan).toBeNull();
    expect(get().journal).toContainEqual(expect.objectContaining(entreeDeJalon({
      flux: 'voyage', moment: 'arrivee', lieu: { id: carteDeMer.places[1].id, nom: carteDeMer.places[1].label }, eaux: 'mer',
    })));
    expect(get().gameTime - depart).toBe(MINUTES_PER_DAY);
    expect(get().journal.filter((e) => e.sorte === 'de' && e.libelle === t('sv.exterminationDuree')), 'les heures du Round tombent au dé de monde qu’aucune fenêtre ne montre').toEqual([
      { sorte: 'de', nom: null, libelle: t('sv.exterminationDuree'), roll: 5, total: 5, unite: 'h' },
    ]);
  });

  /** Les étapes de dé `nombre` d'attaques subies, en avant-plan comme derrière (`suspendedCascades`). */
  const etapesDAttaques = (s: ReturnType<typeof get>) => [s.pendingCascade, ...s.suspendedCascades]
    .flatMap((c) => c?.participants ?? []).filter((x) => x.kind === 'nombreDAttaquesSubies');

  /** Le dé `nombre` posé à 1 : la série d'une attaque s'ouvre, son d100 d'attaque et de localisation imposés (`des`),
   *  puis le héros perd sa Défense (97). Rend le coup tranché. */
  function uneAttaquePerdue(des: number[]) {
    avanceEtapeCascade(get, () => 1);
    expect(get().serieSubie).toBeTruthy();
    imposerLesD100(...des);
    get().jetLancer('defense');
    get().jetImposerLeResultat('defense', 97);
    const coup = get().pendingDefense!.result!;
    get().jetValider('defense');
    return coup;
  }

  it('Extermination à DR négatif : au soir, le dé `nombre` sur le héros tiré, puis la série ; `chaqueNuit` et la nuit la suivent', () => {
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot-1', cargoId: 'bois-mer', enc: 100, basePriceGold: 1 }] } });
    const s = journeeInfestee('infestation-de-rats-geants', (cible) => cible + 10);
    expect(s.pendingRest).toBeNull();
    expect(s.vessel!.infestation!.assaillie).toBeUndefined();
    expect(s.pendingCascade).toMatchObject({ purpose: 'sequence' });
    const [etape, ...autres] = etapesDAttaques(s);
    expect(autres).toEqual([]);
    expect(etape).toMatchObject({ actorId: 'soldat-de-test', de: { spec: { n: 1, sides: 10 } } });
    expect(etape.meta!.attaquesSubies![0].assaillant.statblock).toMatchObject({ label: 'Rats géants', char: { 'capacite-de-combat': 35 } });
    avanceEtapeCascade(get, () => 3);
    expect(get().serieSubie).toMatchObject({ cibleId: 'soldat-de-test', restantes: 3 });
    expect(get().pendingDefense).toMatchObject({ attackerId: get().serieSubie!.assaillant.id, defenderId: 'soldat-de-test' });
    for (let i = 0; i < 40 && !get().pendingRest; i++) {
      if (!get().pendingDefense) { avanceEtapeCascade(get); continue; }
      get().jetLancer('defense');
      get().jetValider('defense');
    }
    const nuit = get();
    expect(nuit.pendingRest).toBeTruthy();
    expect(nuit.travelPlan!.kmDone).toBeGreaterThan(0);
    expect(faitsDe(nuit.journal).filter((f) => f.genre === 'chargement' && f.contenu === 'cargaison')).toEqual([expect.objectContaining({ cible: nuit.vessel!.uid, valeur: nuit.vessel!.cargo![0].enc - 100 })]);
  });

  it('échec à DR 0, `test-etendu-dr-minimum` désactivée : aucune attaque', () => {
    const s = journeeInfestee('infestation-de-rats', (cible) => cible + 1);
    expect(s.pendingRest).toBeTruthy();
    expect(etapesDAttaques(s)).toEqual([]);
    expect(s.serieSubie).toBeNull();
  });

  it('échec à DR 0, `test-etendu-dr-minimum` activée : l’étape compte −1 DR, les rats attaquent (LDB 12 l.185)', () => {
    poserLaRegle('test-etendu-dr-minimum', true);
    const s = journeeInfestee('infestation-de-rats', (cible) => cible + 1);
    expect(etapesDAttaques(s).map((e) => e.actorId)).toEqual(['soldat-de-test']);
  });

  it('réussite à DR 0, `test-etendu-dr-minimum` activée : l’étape compte +1 DR, aucune attaque (LDB 12 l.185 ; MDG 14 l.13)', () => {
    poserLaRegle('test-etendu-dr-minimum', true);
    permettreLeSuccesDEquipageAZero();
    const s = journeeInfestee('infestation-de-rats', (cible) => cible);
    expect(s.vessel!.infestation!.progres).toBe(1);
    expect(etapesDAttaques(s)).toEqual([]);
  });

  it('rats géants : une touche qui blesse expose à la fièvre du rongeur (MDG 15 l.145)', () => {
    journeeInfestee('infestation-de-rats-geants', (cible) => cible + 10);
    const coup = uneAttaquePerdue([20, 23]);
    expect(coup.hit && (coup.woundsLost ?? 0) > 0).toBe(true);
    const s = get();
    expect(s.serieSubie).toBeNull();
    expect(s.pendingCascade!.participants.filter((x) => x.kind === 'maladieDeFinDeCombat').map((x) => [x.meta?.disease, x.participants!.map((p) => p.id)]))
      .toEqual([['fievre-du-rongeur', ['soldat-de-test']]]);
  });

  it('rats : une touche qui blesse n’expose à aucune maladie (MDG 15 l.149)', () => {
    journeeInfestee('infestation-de-rats', (cible) => cible + 10);
    const coup = uneAttaquePerdue([20, 23]);
    expect(coup.hit && (coup.woundsLost ?? 0) > 0).toBe(true);
    const s = get();
    expect(s.serieSubie).toBeNull();
    expect((s.pendingCascade?.participants ?? []).filter((x) => x.kind === 'maladieDeFinDeCombat')).toEqual([]);
  });

  it('rats (Très petite) contre un héros halfling (Petite) : la ligne « plus petit » +10 est dans leur jet (LDB 85 l.366)', () => {
    set({ party: tousLesHerosDeScenario(idsDeTest).filter((h) => h.id === 'voleur-de-test') });
    expect(get().party[0].size).toBe('petite');
    journeeInfestee('infestation-de-rats', (cible) => cible + 10);
    avanceEtapeCascade(get, () => 1);
    const pd = get().pendingDefense!;
    expect(pd.defenderId).toBe('voleur-de-test');
    expect(ligneDe(pd.atkCompo!.difficultyParts, refDeRegle('taille-modificateurs-en-combat'))?.value).toBe(10);
  });

  it('un membre de l’équipage tiré au sort sous l’attaque des rats : le dé `nombre` est porté par le monde, la série vise un Mousse (MDG 15 l.145 ; MDG 14 l.15)', () => {
    const s = journeeInfestee('infestation-de-rats-geants', (cible) => cible + 10, 9);
    const [etape, ...autres] = etapesDAttaques(s);
    expect(autres).toEqual([]);
    expect(etape).toMatchObject({ worldOwner: true, meta: { posteDuMembre: { roleId: 'mousse' } } });
    expect(etape.actorId).toBeUndefined();
    expect(draineCascade(get, 40, (e) => (e.kind === 'nombreDAttaquesSubies' ? 1 : undefined))).toContain('nombreDAttaquesSubies');
    expect(get().journal).toContainEqual(expect.objectContaining({
      sorte: 'fait', nom: 'Mousse', source: { libelle: 'Rats géants' }, fait: expect.objectContaining({ genre: 'presence', camp: 'neutre', raison: 'assailli', valeur: 1 }),
    }));
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([]);
  });

  it('le marqueur `assaillie` et `surDRNegatif` traversent une sauvegarde puis un chargement (MDG 15 l.145, l.149)', () => {
    const ev = seaBoardEventById('infestation-de-rats-geants', get().catalogue)!;
    jouerFlowEntier(runFlow(get, set, ev.consequence!, ev.label));
    const { vessel } = get();
    const infestation = vessel!.infestation!;
    set({ vessel: { ...vessel!, infestation: { ...infestation, assaillie: true } } });
    const lu = lireSave(JSON.stringify(snapshotSave(get(), '2026-11-12T00:00:00Z')), null);
    if (typeof lu === 'string') throw new Error(lu);
    const { etat } = chargerLaSave(lu);
    expect(etat.vessel!.infestation!.assaillie).toBe(true);
    expect(etat.vessel!.infestation!.surDRNegatif).toEqual(infestation.surDRNegatif);
  });
});

describe('Signal du port d’arrivée — phare (MDG 13 l.337) et clocher (MDG 13 l.351)', () => {
  const carteASignal = (signal: SignalDuPort, km: number): WorldMap => ({
    id: 'm2', label: 'Mer des Griffes',
    places: [
      { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
      { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' }, port: { taille: 3, richesse: 3, production: [], signal } },
    ],
    routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
  });

  /** Météo du jour posée par la météo imposée du navire (MDG 15 l.153), `visibilite` comprise. */
  function freshLighthouseState(km = 1, signal: SignalDuPort = 'phare', visibilite = 'degage') {
    seedBattleRng(1);
    const [a, b] = tousLesHerosDeScenario(idsDeTest);
    const vigie = { ...a, skills: [{ id: 'perception', characteristic: 'initiative', advances: 0 }], traumas: [traumaById('surdite', 'tete')] };
    const timonier = { ...b, skills: [{ id: 'voile', spec: 'cogue', characteristic: 'dexterite', advances: 30 }], traumas: [] };
    set({
      party: [vigie, timonier],
      scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
      battle: null,
      worldMap: carteASignal(signal, km),
      ...avecLaPosition(get(), { lieu: lieuDeTest('A') }),
      travelPlan: null,
      travelRecap: null,
      pendingRest: null,
      pendingCascade: null,
      suspendedCascades: [],
      gameTime: 8 * 60,
      lastUpkeepDay: 0,
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ roleId: 'mousse', count: 15 }], meteosImposees: [{ label: 'Visibilité du banc', jusqua: 8 * 60 + 30 * MINUTES_PER_DAY, meteo: { precipitations: { id: 'aucune' }, temperature: { id: 'mediane' }, visibilite: { id: visibilite }, vent: { id: 'brise-fraiche' } } }] },
      journal: [],
    } as never);
  }

  /** Joue le PREMIER jour de mer jusqu'à l'étape du phare, ou jusqu'à l'Orientation (bâtie après lui) s'il n'y en a pas. */
  function premierJourDeMer(km: number, signal: SignalDuPort = 'phare', visibilite = 'degage') {
    freshLighthouseState(km, signal, visibilite);
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    let phare: CascadeStep | undefined;
    let progression: CascadeStep | undefined;
    let milesToday = 0;
    let orientation = false;
    for (let i = 0; i < 30; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      if (cur?.kind === 'equipage-phare') { phare = cur; break; }
      if (cur?.kind === 'equipage-orientation') { orientation = true; break; }
      if (cur?.kind === 'equipage-progression') progression = cur;
      // Le choix de Progression (MDG 14 l.63) se répond par défaut — voie d'équipage.
      avanceEtapeCascade(get);
      if (cur?.kind === 'equipage-progression') milesToday = get().travelPlan?.sea?.milesToday ?? 0;
    }
    return { phare, progression, milesToday, orientation };
  }

  it('la Vigie SOURDE n’est PAS pénalisée au Test de Perception du phare (sense "vue" posé par kind "equipage-phare")', () => {
    const { phare, progression } = premierJourDeMer(1);
    expect(phare).toBeTruthy(); // l'étape du phare a bien été atteinte (port à phare, km 1 → dans la portée dès le jour 1)
    // Dé-navalisation (#328) : `sense`/`roleId` ne sont plus des champs du participant GÉNÉRIQUE —
    // l'effet du sens « vue » est BAKÉ dans la présentation `base` À LA CONSTRUCTION (`crewRoleValue`,
    // kind 'equipage-phare' = Perception visuelle). On l'OBSERVE : la base de la Vigie SOURDE au phare = sa
    // valeur de Perception avec sens « vue » (non pénalisée), non la valeur sans sens (pénalisée).
    const vigie = get().party.find((h) => h.traumas?.some((t) => t.traumaId === 'surdite'))!;
    const vigieRole = entreeDe('crewRoles', 'vigie', get().catalogue)!;
    const vigiePart = phare!.participants!.find((x) => x.id === vigie.id);
    expect(vigiePart).toBeTruthy();
    expect(vigiePart!.base).toBe(crewRoleValue(vigie, vigieRole, navigationDuNavire(get, get().travelPlan!.vehicle!), 'vue').value);
    // Autre étape (Progression, sans sens narratif dédié) : base résolue SANS sens — comportement historique.
    expect(progression).toBeTruthy();
    for (const part of progression!.participants!) expect(typeof part.base).toBe('number');
  });

  // MDG 13 l.339-346
  it.each([
    [5, 'facile'],
    [5.2, 'intermediaire'],
    [10.2, 'difficile'],
    [15.2, null],
  ] as const)('à %s milles restants, le Test de phare est %s', (milesRestants, difficulte) => {
    const { milesToday } = premierJourDeMer(1000);
    expect(milesToday).toBeGreaterThan(0);
    const jour = premierJourDeMer(milesToday + milesRestants);
    expect(jour.milesToday).toBe(milesToday);
    if (difficulte === null) { expect(jour.orientation).toBe(true); expect(jour.phare).toBeUndefined(); return; }
    expect(membresHorsDifficulte(jour.phare!, difficulte)).toEqual([]); // MDG 14 l.13
    expect(Number(jour.phare!.meta?.aggregateFlatDR ?? 0)).toBe(Number(jour.progression!.meta?.aggregateFlatDR ?? 0));
  });

  const visibilites = [
    ['brume', 'Brume', -1],
    ['brouillard', 'Brouillard', -2],
    ['puree-de-pois', 'Purée de pois', -3],
  ] as const;

  // MDG 13 l.234-243, l.337, l.351
  it.each(visibilites)('%s : DR du repérage du phare, du clocher et cible du d100', (visibilite, label, value) => {
    function reperer(signal: SignalDuPort, meteo: string) {
      const { phare, progression } = premierJourDeMer(1, signal, meteo);
      expect(phare?.kind).toBe('equipage-phare');
      expect(progression?.kind).toBe('equipage-progression');
      expect(progression!.meta?.aggregateDRMods ?? []).toEqual([]);
      avanceEtapeCascade(get, () => 29);
      const joue = get().pendingCascade?.participants.find((st) => st.id === phare!.id);
      return { mods: phare!.meta?.aggregateDRMods ?? [], result: joue!.result!, rangs: joue!.participants!.map((part) => part.result) };
    }
    const phareDegage = reperer('phare', 'degage');
    const phareMasque = reperer('phare', visibilite);
    const clocherDegage = reperer('clocher', 'degage');
    const clocherMasque = reperer('clocher', visibilite);
    expect(phareDegage.mods).toEqual([]);
    expect(phareMasque.rangs).toEqual(phareDegage.rangs);
    expect(phareMasque.result.sl).toBe(phareDegage.result.sl + value);
    expect(phareMasque.mods).toEqual([{ label, dr: value, famille: 'circonstance', ref: RULE_REF['meteo-maritime'] }]);
    expect(clocherDegage.mods).toEqual([]);
    expect(clocherMasque).toEqual(clocherDegage);
  });

  // MDG 13 l.309-311 ; MDG 14 l.13-19
  it.each(visibilites)('%s : la Vigie et le Navigateur prennent un seul malus au total de l’Orientation', (visibilite, label, value) => {
    function orienter(meteo: string) {
      freshLighthouseState(1000, 'phare', meteo);
      const [vigie, navigateur] = get().party;
      set({ party: [
        { ...vigie, shipRole: 'vigie' },
        { ...navigateur, shipRole: 'navigateur', skills: [...navigateur.skills, { id: 'orientation', characteristic: 'intelligence', advances: 20 }] },
      ] });
      get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
      for (let i = 0; i < 30; i++) {
        const p = get().pendingCascade;
        const step = p?.participants[p.cursor];
        if (!step || step.kind === 'equipage-orientation') break;
        if (step.kind === 'equipage-progression') expect(step.meta?.aggregateDRMods ?? []).toEqual([]);
        avanceEtapeCascade(get, () => 29);
      }
      const p = get().pendingCascade!;
      const orientation = p.participants[p.cursor];
      expect(orientation.kind).toBe('equipage-orientation');
      expect(orientation.participants!.map((part) => [part.roleId, part.essential])).toEqual([['vigie', false], ['navigateur', true]]);
      avanceEtapeCascade(get, () => 29);
      const [compteRendu] = reperesDe(get().journal);
      expect(compteRendu).toBeDefined();
      return {
        mods: orientation.meta?.aggregateDRMods ?? [],
        dr: compteRendu.dr,
        cibles: orientation.participants!.map((part) => part.target),
      };
    }
    const degage = orienter('degage');
    const masque = orienter(visibilite);
    expect(degage.mods).toEqual([]);
    expect(masque.cibles).toEqual(degage.cibles);
    expect(masque.dr).toBe(degage.dr + value);
    expect(masque.mods).toEqual([{ label, dr: value, famille: 'circonstance', ref: RULE_REF['meteo-maritime'] }]);
  });

  it('l’Orientation perd le malus du brouillard quand la Vigie et le Navigateur le percent tous deux (DPG 34 l.183)', () => {
    const malus = (porteurs: number) => {
      freshLighthouseState(1000, 'phare', 'brouillard');
      const [vigie, navigateur] = get().party;
      const talisman = { ...itemFromTrappingById('amulette', idsDeTest)!, uid: 'talisman', equipped: true, qualities: [{ id: 'rune-de-clairvoyance' }] };
      set({ party: [
        { ...vigie, shipRole: 'vigie' as const },
        { ...navigateur, shipRole: 'navigateur' as const, skills: [...navigateur.skills, { id: 'orientation', characteristic: 'intelligence' as const, advances: 20 }] },
      ].map((h, i) => (i < porteurs ? { ...h, items: [...(h.items ?? []), talisman] } : h)) });
      get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
      const etape = () => { const p = get().pendingCascade!; return p.participants[p.cursor]; };
      for (let i = 0; i < 30 && etape().kind !== 'equipage-orientation'; i++) avanceEtapeCascade(get, () => 29);
      expect(etape().kind).toBe('equipage-orientation');
      return (etape().meta?.aggregateDRMods ?? []).map((m) => m.dr);
    };
    expect([malus(0), malus(1), malus(2)]).toEqual([[-2], [-2], []]);
  });

  it('clocher : le Test de Perception est AUDITIF — la Vigie SOURDE y est pénalisée (MDG 13 l.351)', () => {
    const { phare } = premierJourDeMer(1, 'clocher');
    expect(phare).toBeTruthy();
    const vigie = get().party.find((h) => h.traumas?.some((t) => t.traumaId === 'surdite'))!;
    const vigiePart = phare!.participants!.find((x) => x.id === vigie.id)!;
    // La base est nue, la Surdité sort en composante nommée : la cible porte la valeur AUDITIVE.
    const ouie = crewRoleValue(vigie, entreeDe('crewRoles', 'vigie', get().catalogue)!, navigationDuNavire(get, get().travelPlan!.vehicle!), 'ouie').value!;
    expect(vigiePart.target).toBe(ouie + modificateurDeDifficulte(vigiePart.difficulty!, '4e'));
  });

  // MDG 13 l.339-346, l.351
  it.each([
    [2.5, 'facile'],
    [2.6, 'intermediaire'],
    [7.2, 'difficile'],
    [7.6, null],
  ] as const)('clocher à %s milles restants : distances du tableau divisées par 2, Test %s', (milesRestants, difficulte) => {
    const { milesToday } = premierJourDeMer(1000, 'clocher');
    expect(milesToday).toBeGreaterThan(0);
    const jour = premierJourDeMer(milesToday + milesRestants, 'clocher');
    expect(jour.milesToday).toBe(milesToday);
    if (difficulte === null) { expect(jour.orientation).toBe(true); expect(jour.phare).toBeUndefined(); return; }
    expect(membresHorsDifficulte(jour.phare!, difficulte)).toEqual([]); // MDG 14 l.13
  });

  /** Progression du jour posée par son applier à `dr` DR sur une traversée de `km` milles, sous une Légère brise
   *  imposée (M de la cogue intact, MDG 13 l.276-286), sans voguer de nuit (MDG 15 l.76) : milles du jour, M qui les a
   *  donnés, étape du signal insérée. */
  function progressionDuJour(km: number, signal: SignalDuPort, dr: number) {
    freshLighthouseState(km, signal);
    banc.recomposer(catalogueDuBanc({ 'mer-voguer-de-nuit': false }));
    set({ vessel: { ...get().vessel!, meteosImposees: [{ label: 'Légère brise', jusqua: get().gameTime + 30 * MINUTES_PER_DAY, meteo: { visibilite: { id: 'degage' }, vent: { id: 'legere-brise' } } }] } });
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const etape: CascadeStep = { id: 'equipage-progression', kind: 'equipage-progression', label: fixtureText('equipage-progression'), result: { roll: 0, target: 0, sl: drFixe(dr), success: verdictFixe(dr >= 1) } };
    const sortie = applierDe('equipage-progression')!(get, set, etape, undefined, { steps: [], index: 0 });
    const sea = get().travelPlan!.sea!;
    return { milesToday: sea.milesToday, effM: sea.effMToday, signal: sortie?.insert?.find((st) => st.kind === 'equipage-phare') };
  }

  it('la Progression, les voiles affalées et leur Critique lisent le catalogue du voyage', () => {
    freshLighthouseState(1000);
    banc.recomposer(catalogueDuBanc({ 'mer-voguer-de-nuit': false }));
    const origine = get().catalogue;
    const meteo = origine['sea-weather.json'];
    const source = { book: 'livre-vent-de-test', page: 1 };
    const catalogueDuVent = (a: boolean) => catalogueDeTest({
      ...livreDe(origine),
      'books.json': [...origine['books.json'], { id: source.book, type: 'books', label: 'Vent de test', abbr: 'TEST', language: 'VF', folder: null }],
      'sea-weather.json': {
        ...meteo, source,
        vents: meteo.vents.map((vent) => vent.id === 'legere-brise'
          ? { ...vent, source, effet: { ...vent.effet, arriere: { ...vent.effet.arriere, pctSail: a ? 0 : 40 } } }
          : vent),
        affaler: { difficulty: a ? 'intermediaire' : 'difficile', driftPctOfSpeed: a ? 25 : 50, failCritLocation: { id: 'greement' } },
      },
    });
    const catA = catalogueDuVent(true);
    const catB = catalogueDuVent(false);
    const meteoB = catB['sea-weather.json'];
    const catBEchec = catalogueDeTest({
      ...livreDe(catB),
      'sea-weather.json': { ...meteoB, affaler: { ...meteoB.affaler, driftPctOfSpeed: 25, failCritLocation: { id: 'coque' } } },
    });
    const equipage = structuredClone(get().party);
    const navire = structuredClone(get().vessel!);
    const cibles: number[] = [];
    for (const cat of [catA, catB, catA]) {
      const a = cat === catA;
      set({ vessel: structuredClone(navire), party: structuredClone(equipage) });
      const getDuVoyage = () => ({ ...get(), catalogue: cat });
      expect(get().catalogue).toBe(origine);
      const plan = planEnMer(getDuVoyage, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], { cadence: 'jourParJour' })!;
      const sea = { ...plan.sea!, windFrom: 'ouest' as const, weather: { ...plan.sea!.weather, vent: 'legere-brise', precipitations: 'aucune' } };
      set({ travelPlan: { ...plan, sea } });
      const contexte = { steps: [], index: 0 };
      applierDe('equipage-progression')!(getDuVoyage, set, {
        id: 'equipage-progression', kind: 'equipage-progression', label: fixtureText('Progression'),
        result: { roll: 50, target: 50, sl: drFixe(0), success: verdictFixe(false) },
      }, undefined, contexte);
      expect(get().travelPlan!.sea).toMatchObject({ effMToday: a ? 5 : 7, milesToday: a ? 45 : 63 });

      set({ travelPlan: { ...plan, sea: { ...sea, weather: { ...sea.weather, vent: 'violente-tempete' } } } });
      const suite = applierDe('merProgressionChoix')!(getDuVoyage, set, {
        id: 'merProgressionApresLesEvenements', kind: 'merProgressionChoix', label: fixtureText('Progression'),
        meta: { construireLaProgression: true },
      }, undefined, contexte);
      const affaler = suite?.insert?.find((st) => st.kind === 'equipage-affaler');
      if (!affaler) throw new Error('la progression n’a pas proposé le Test pour affaler les voiles');
      const difficulte = a ? 'intermediaire' : 'difficile';
      expect(membresHorsDifficulte(affaler, difficulte)).toEqual([]);
      const timonier = affaler.participants!.find((p) => p.id === equipage[1].id)!;
      expect(timonier.roleId).toBe('timonier');
      cibles.push(timonier.target!);
      expect(get().travelPlan!.sea).toMatchObject({ sailsDown: true, milesToday: a ? 23 : 45 });

      const de = vi.spyOn(battleRng(), 'int').mockReturnValue(1);
      try {
        const getALEchec = () => ({ ...get(), catalogue: a ? cat : catBEchec });
        applierDe('equipage-affaler')!(getALEchec, set, {
          ...affaler, result: { roll: 80, target: 50, sl: drFixe(-3), success: verdictFixe(false) },
        }, undefined, contexte);
        jouerLaFile(get);
        expect(get().vessel!.criticals).toEqual([a ? 'cordages-rompus' : 'coque-abimee']);
      } finally {
        de.mockRestore();
      }
    }
    expect(cibles[1] - cibles[0]).toBe(modificateurDeDifficulte('difficile', '4e') - modificateurDeDifficulte('intermediaire', '4e'));
    expect(cibles[2]).toBe(cibles[0]);
  });


  // MDG 15 l.57-78 ; MDG 13 l.339-346, l.351 — #4419 : M 5 sans voguer de nuit à −3 DR = 31,5 milles, arrondis à 32.
  it.each([
    ['phare', 5, 'facile'],
    ['phare', 10, 'intermediaire'],
    ['phare', 15, 'difficile'],
    ['clocher', 2.5, 'facile'],
    ['clocher', 7.5, 'difficile'],
  ] as const)('%s à %s milles restants pile après une Progression à demi-mille : Test %s', (signal, milesRestants, difficulte) => {
    const jour = progressionDuJour(32 + milesRestants, signal, -3);
    expect(jour.effM).toBe(5);
    expect(jour.milesToday).toBe(32);
    expect(jour.signal).toBeTruthy();
    expect(membresHorsDifficulte(jour.signal!, difficulte)).toEqual([]); // MDG 14 l.13
  });

  /** Signal repéré (applier de l'étape) puis Orientation du jour, sur le voyage en cours vers le port B. */
  function signalRepereEtOrientation(signal: SignalDuPort, savoirOceans = true) {
    premierJourDeMer(1, signal);
    const [vigie, timonier] = get().party;
    const navigateur = { ...vigie, skills: [{ id: 'orientation', characteristic: 'intelligence', advances: 20 }, ...(savoirOceans ? [{ id: 'savoir', spec: 'oceans', characteristic: 'intelligence', advances: 40 }] : [])] } as Combatant;
    set({ party: [navigateur, timonier] });
    const etape = (kind: GenreDeCascade, sl: number): CascadeStep => ({ id: kind, kind, label: fixtureText(kind), result: { roll: 0, target: 0, sl: drFixe(sl), success: verdictFixe(sl >= 1) } });
    applierDe('equipage-phare')!(get, set, etape('equipage-phare', 1), undefined, { steps: [], index: 0 });
    const lighthouseDR = get().travelPlan!.sea!.lighthouseDR;
    const sortie = applierDe('equipage-orientation')!(get, set, etape('equipage-orientation', 0), undefined, { steps: [], index: 0 });
    return { lighthouseDR, savoir: savoirOceansBonus(navigateur, get().catalogue), orientation: reperesDe(sortie?.applique ?? []) };
  }

  it('clocher repéré : Orientation à +2 DR forfaitaires, quel que soit Savoir (Océans) (MDG 13 l.351)', () => {
    const { lighthouseDR, savoir, orientation } = signalRepereEtOrientation('clocher');
    expect(savoir).toBeGreaterThan(2);
    expect(lighthouseDR).toBe(2);
    expect(orientation).toEqual([{ nature: 'reperes', dr: 2, phare: { signal: 'clocher', dr: 2 }, repere: expect.any(String) }]);
  });

  it('phare repéré : Orientation au premier chiffre de Savoir (Océans) (MDG 13 l.335)', () => {
    const { lighthouseDR, savoir, orientation } = signalRepereEtOrientation('phare');
    expect(savoir).toBeGreaterThan(2);
    expect(lighthouseDR).toBe(savoir);
    expect(orientation).toEqual([{ nature: 'reperes', dr: savoir, phare: { signal: 'phare', dr: savoir }, repere: expect.any(String) }]);
  });

  it('phare repéré par un navigateur SANS Savoir (Océans) : aucun bonus d’Orientation (MDG 13 l.335)', () => {
    const { lighthouseDR, savoir, orientation } = signalRepereEtOrientation('phare', false);
    expect(savoir).toBe(0);
    expect(lighthouseDR).toBe(0);
    expect(orientation, 'sans bonus, aucun signal n’est dit').toEqual([{ nature: 'reperes', dr: 0, repere: expect.any(String) }]);
  });

  /** C7 (#7079) — MUTATION : inverser `cote` dans l'applier `equipage-orientation` (seaVoyageFlow.ts). */
  it.each([[1, 'tribord'], [10, 'babord']] as const)('dérive majeure, d10 du côté à %i : le changement de cap suit les repères et nomme son côté %s (MDG 13 l.322-331)', (face, cote) => {
    premierJourDeMer(1, 'phare');
    const etape: CascadeStep = { id: 'equipage-orientation', kind: 'equipage-orientation', label: fixtureText('equipage-orientation'), result: { roll: 0, target: 0, sl: drFixe(-10), success: verdictFixe(false) } };
    const sortie = appliquerEnChaine(get, set, etape, desEnSuite([8, face]));
    const cat = get().catalogue;
    const reperes = orientationOutcome(-10, false, cat);
    expect(reperes.outcome).toBe('derive-majeure');
    const quartDeTour = findTableEntry(rangeesDuChangementDeCap(cat), 8 + reperes.courseChangeBonus);
    expect(quartDeTour.outcome).toBe('quart-de-tour');
    const navigation = { category: 'seaNavigation', id: 'seaNavigation' } as const;
    expect(sortie.applique).toEqual([
      entreeDeDonnee(navigation, { nature: 'reperes', dr: -10, repere: dataLabel(reperes.desc) }),
      entreeDeDonnee(navigation, { nature: 'changementDeCap', cote, rangee: dataLabel(quartDeTour.desc) }),
    ]);
  });

  // MDG 13 l.311, l.331
  it.each([
    [100, 30, 70],
    [20, 30, 0],
  ])('Changement de cap 12 (demi-tour) : parti au km %s avec %s milles du jour, la journée finit au km %s', (matin, milles, soir) => {
    premierJourDeMer(1000);
    const plan = get().travelPlan!;
    set({ pendingCascade: null, travelPlan: { ...plan, kmDone: matin, sea: { ...plan.sea!, milesToday: milles, causeDuJour: { cause: 'test' } } } });
    const derive: CascadeStep = { id: 'equipage-orientation', kind: 'equipage-orientation', label: fixtureText('equipage-orientation'), result: { roll: 99, target: 40, sl: drFixe(-6), success: verdictFixe(false) } };
    const sortie = appliquerEnChaine(get, set, derive, desEnSuite([10]));
    const demiTour = findTableEntry(rangeesDuChangementDeCap(get().catalogue), 12);
    expect(demiTour.outcome).toBe('demi-tour');
    expect(sortie.applique).toContainEqual(entreeDeDonnee({ category: 'seaNavigation', id: 'seaNavigation' }, { nature: 'changementDeCap', rangee: dataLabel(demiTour.desc) }));
    const journees: TravelRecapDay[] = [];
    banc.subscribe((s, p) => {
      const apres = s.travelPlan?.log ?? [];
      if (apres.length > (p.travelPlan?.log ?? []).length) journees.push(...apres.slice((p.travelPlan?.log ?? []).length));
    });
    continueSeaDayAfterExhaustion(get, set);
    expect(journees).toHaveLength(1);
    expect(journees[0]).toMatchObject({ kmFrom: matin, kmTo: soir });
    expect(get().travelPlan!.kmDone).toBe(soir);
  });

  // MDG 13 l.294, l.331
  it('Changement de cap 12 (demi-tour) un jour de voiles affalées : la dérive sous le vent ne s’inverse pas', () => {
    premierJourDeMer(1000);
    const plan = get().travelPlan!;
    set({ pendingCascade: null, travelPlan: { ...plan, kmDone: 100, sea: { ...plan.sea!, milesToday: -30, causeDuJour: { cause: 'affale', derive: 30, vent: -1 } } } });
    const derive: CascadeStep = { id: 'equipage-orientation', kind: 'equipage-orientation', label: fixtureText('equipage-orientation'), result: { roll: 99, target: 40, sl: drFixe(-6), success: verdictFixe(false) } };
    const sortie = appliquerEnChaine(get, set, derive, desEnSuite([10]));
    const demiTour = findTableEntry(rangeesDuChangementDeCap(get().catalogue), 12);
    expect(demiTour.outcome).toBe('demi-tour');
    expect(sortie.applique).toContainEqual(entreeDeDonnee({ category: 'seaNavigation', id: 'seaNavigation' }, { nature: 'changementDeCap', rangee: dataLabel(demiTour.desc) }));
    expect(get().travelPlan!.sea!.milesToday).toBe(-30);
  });
});

describe('table appliers — les 10 Tests d’équipage de VOYAGE (#275 Ronde 2 cran 3 — PILOTE RÉEL)', () => {
  beforeEach(freshState);

  function planWithSea() {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: plan });
    return plan;
  }

  /** Étape À PARTICIPANTS déjà agrégée (`commitStep`/`aggregateBatchStep`, #275 Décision 4 cran 1) —
   *  `result.sl` = total agrégé, `result.success` = total ≥ 1 (MDG 14 l.13). */
  function step(kind: GenreDeCascade, sl: number, success = sl >= 1): CascadeStep {
    return { id: kind, kind, label: fixtureText(kind), result: { roll: 0, target: 0, sl: drFixe(sl), success: verdictFixe(success) }};
  }

  const apply = (kind: GenreDeCascade, sl: number, success = sl >= 1) =>
    applierDe(kind)!(get, set, step(kind, sl, success), undefined, { steps: [], index: 0 });

  /** L'applier du Test, puis les dés qu'il ouvre, posés à `des`. */
  const enChaine = (kind: GenreDeCascade, sl: number, ...des: number[]) => appliquerEnChaine(get, set, step(kind, sl), desEnSuite(des));

  it('entretien : réussite (total ≥ 1) → réparation temporaire 1d10 Blessures, PERSISTÉE (#30 ; MDG 14 l.122 + ch.13 l.647)', () => {
    const plan = planWithSea();
    plan.vehicle!.wounds.current = 30; // coque endommagée (max 50 : cogue)
    enChaine('equipage-entretien', 1, 7);
    expect(get().vessel!.wounds!.current).toBe(37);
    expect(apply('equipage-entretien', 0)).toBeUndefined(); // MDG 14 l.13
    expect(get().vessel!.wounds!.current).toBe(37);
  });

  it('orientation : dérive majeure (DR ≤ −5) → Changement de cap (retard % sur la distance restante), km jamais réduit', () => {
    const plan = planWithSea();
    set({ travelPlan: { ...plan, kmDone: 100 } });
    const before = get().travelPlan!.km;
    enChaine('equipage-orientation', -6, 4); // 4 + 2 = 6 : +10 %, MDG 13 l.328
    expect(get().travelPlan!.km).toBe(before + (before - 100) * 0.1);
  });

  const deriver = (face: number) => enChaine('equipage-orientation', -4, face);
  const reste = () => get().travelPlan!.km - get().travelPlan!.kmDone;

  it('retards du cap : seul le plus lourd de la traversée compte, le journal dit celui qui l’est déjà (MDG 13 l.328-329)', () => {
    planWithSea();
    const depart = reste();
    deriver(4);
    expect(reste()).toBeCloseTo(depart * 1.1);
    deriver(4);
    expect(reste()).toBeCloseTo(depart * 1.1);
    expect(get().travelPlan!.sea!.lines.slice(-1)[0]).toMatchObject({ detail: { nature: 'changementDeCap', dejaCompte: true } });
    deriver(7);
    expect(reste()).toBeCloseTo(depart * 1.25);
    deriver(4);
    expect(reste()).toBeCloseTo(depart * 1.25);
  });

  it('retards du cap, règle `mer-retards-de-cap-cumules` active : chacun s’ajoute au reste de la route (MDG 13 l.328-329)', () => {
    poserLaRegle('mer-retards-de-cap-cumules', true);
    planWithSea();
    const depart = reste();
    deriver(4);
    deriver(7);
    expect(reste()).toBeCloseTo(depart * 1.1 * 1.25);
  });

  it('affaler : échec → Critique au Gréement PERSISTÉ (`vessel.criticals`)', () => {
    planWithSea();
    apply('equipage-affaler', -3, false);
    expect(get().vessel!.criticals ?? [], 'rien avant le dé de la rangée').toEqual([]);
    expect(jouerLaFile(get)).toEqual(['critiqueDeNavire']);
    expect(get().vessel!.criticals).toHaveLength(1);
  });

  it('affaler : réussite → aucun Critique, rien de plus à dire que le Test d’équipage', () => {
    planWithSea();
    expect(apply('equipage-affaler', 3, true)).toBeUndefined();
    expect(get().vessel!.criticals?.length ?? 0).toBe(0);
  });

  it('phare : réussite → bonus d’Orientation posé (Savoir Océans/manuel, ch.13 l.335)', () => {
    planWithSea();
    apply('equipage-phare', 1, true);
    expect(get().travelPlan!.sea!.lighthouseDR).toBeGreaterThanOrEqual(0);
  });

  it('phare : échec → aucun bonus posé', () => {
    planWithSea();
    apply('equipage-phare', -1, false);
    expect(get().travelPlan!.sea!.lighthouseDR).toBe(0);
  });

  it('extermination : progression cumulée jusqu’à extermination complète (MDG 14 l.98-104)', () => {
    planWithSea();
    set({ vessel: { ...get().vessel!, infestation: { label: 'Rats', crewTestType: 'extermination-nuisibles', difficulty: 'intermediaire', drCible: 5, progres: 0, chaqueNuit: EMPTY_FLOW } } });
    const extermination = (sl: number) => applierDe('equipage-extermination')!(get, set, { ...step('equipage-extermination', sl, true), extendedDrTarget: 5 }, undefined, { steps: [], index: 0 });
    extermination(3);
    expect(get().vessel!.infestation?.progres).toBe(3);
    extermination(2);
    expect(get().vessel!.infestation).toBeUndefined();
  });

  it('extermination : chaque Test avance l’horloge des heures de son propre dé (MDG 14 l.100 ; #7081)', () => {
    planWithSea();
    set({ vessel: { ...get().vessel!, infestation: { label: 'Rats', crewTestType: 'extermination-nuisibles', difficulty: 'intermediaire', drCible: 5, progres: 0, chaqueNuit: EMPTY_FLOW } } });
    const heures = [[3, 7], [2, 4]].map(([sl, face]) => {
      const avant = get().gameTime;
      const { etapes } = appliquerEnChaine(get, set, { ...step('equipage-extermination', sl, true), extendedDrTarget: 5 }, desEnSuite([face]));
      expect(etapes.map((e) => e.de?.spec)).toEqual([undefined, { n: 1, sides: 10 }]);
      return (get().gameTime - avant) / 60;
    });
    expect(heures).toEqual([7, 4]);
  });

  it.each([1, 9])('voyage-rapide : calcule ET applique le palier (Rude épreuve, l.28), dés à %i', (face) => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, fast: { days: 3, weeks: 0 } } } });
    const n = get().journal.length;
    const humeur = scoreDHumeur(get().vessel?.jauges, get().catalogue);
    enChaine('equipage-voyage-rapide', 2, face);
    // `finalizeFastVoyage` a tourné : `pendingFinalize` retombe à false (ou le plan a été purgé à l'accostage).
    expect(get().travelPlan?.sea?.fast?.pendingFinalize).toBeFalsy();
    // C2 (#7079) — MUTATIONS : rétablir la ligne du calcul avant la fiche, désigner le palier sous une autre catégorie que
    // `seaFastVoyage`, ou sous un autre palier que celui atteint (seaVoyageFlow.ts, `finalizeFastVoyage`).
    const atteint = findTableEntry(paliersDeVoyageRapide(get().catalogue), face + modDuVoyageRapide(2, humeur, 0)).id;
    expect(get().journal.slice(n)[0], 'le palier atteint ouvre son récit par sa fiche, sa prose lue au Codex (#4574)').toEqual({ sorte: 'donnee', cible: { category: 'seaFastVoyage', id: atteint }, detail: { nature: 'prose' } });
  });

  it.each(['equipage-voyage-rapide', 'testDEquipage'] as const)('%s : un total de Rude épreuve à −2 DR retire 2 points de Moral au navire, un total positif aucun (MDG 14 l.110, MDG 15 l.27)', (kind) => {
    const traverser = (sl: number): number => {
      set({ vessel: { ...get().vessel!, jauges: { ...get().vessel!.jauges, ...moralDeTest() } } });
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, fast: { days: 3, weeks: 0 } } } });
      // L'étape que le voyage construit (traversée rapide, nœud `test` de Flow à `crewTestType`), son total posé.
      const etape = etapeDEquipage(get, 'rude-epreuve', kind, stakeRef('voyage', 'equipage-voyage-rapide', undefined, get().catalogue))!;
      const resolue: CascadeStep = { ...etape, result: { roll: 0, target: 0, sl: drFixe(sl), success: verdictFixe(sl >= 1) } };
      applierDe(kind)!(get, set, resolue, undefined, { steps: [], index: 0 });
      return moralDe(get().vessel).score;
    };
    expect(traverser(-2)).toBe(73);
    expect(traverser(3)).toBe(75);
  });

  it('le capitaine Commandant émérite ajoute son niveau en DR au Test d’équipage qu’il réussit (MDG 09 l.54)', () => {
    const dr = (times: number): number => {
      const [capitaine, ...compagnons] = get().party;
      set({ party: [{
        ...capitaine, shipRole: 'capitaine', skills: [...capitaine.skills, { id: 'commandement', characteristic: 'sociabilite', advances: 10 }],
        talents: times ? [{ talentId: 'commandant-emerite', times }] : [],
      }, ...compagnons.map((h) => ({ ...h, shipRole: 'repos' as const }))] });
      set({ travelPlan: buildSeaPlan(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])! });
      const etape = etapeDEquipage(get, 'progression', 'equipage-progression', stakeRef('voyage', 'equipage-voyage-rapide', undefined, get().catalogue))!;
      const rangee = etape.participants!.find((r) => r.id === capitaine.id)!;
      return rollBatchParticipant(rangee, deFixe(1)).sl - evaluateTest(1, cibleDe(rangee)).sl;
    };
    expect([dr(0), dr(2)]).toEqual([0, 2]);
  });

  it('poursuite : gain de Distance mute la crise EN PLACE (ni échappé, ni rattrapé)', () => {
    const plan = planWithSea();
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, crisis: { kind: 'poursuite', label: 'Écumeur', distance: 0, escapeAt: 100, foeM: 3, foeTest: { id: 'voile' }, foeSkill: 10 } } } });
    apply('equipage-poursuite', 10, true);
    expect(get().travelPlan!.sea!.crisis).toBeTruthy();
  });

  it('tourbillon : chaque manche endommage la coque (IC − Endurance/10) et cumule l’évasion', () => {
    const plan = planWithSea();
    plan.vehicle!.wounds.current = plan.vehicle!.wounds.max;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, crisis: { kind: 'tourbillon', whirlpoolId: 'maelstrom', need: 999, progress: 0, label: 'Maelström' } } } });
    const before = plan.vehicle!.wounds.current;
    apply('equipage-tourbillon', 3, true);
    expect(get().travelPlan!.vehicle!.wounds.current).toBeLessThanOrEqual(before); // Dégâts de collision (peuvent être nuls si BE couvre)
    expect(get().travelPlan!.sea!.crisis).toBeTruthy(); // `need` 999 : le total agrégé ne peut pas l'atteindre en une manche
  });

  it('progression : applique les milles du jour PUIS insère le reste de la journée (Décision 2, cran 3)', () => {
    planWithSea();
    const out = apply('equipage-progression', 2, true);
    expect(get().travelPlan!.sea!.milesToday).toBeGreaterThan(0);
    // Orientation (toujours jouée) fait partie de l'insert post-progression.
    expect(out?.insert?.some((s) => s.kind === 'equipage-orientation')).toBe(true);
  });
});

describe('progression — cause « encalminé »/« affalé » pilotée par la STRUCTURE (sailsDown / m===null), pas par le libellé FR du vent', () => {
  beforeEach(freshState);

  // Mer calme (calme-plat → cellule `encalmine` sur TOUS les aspects, ch.13 l.276) → eff.m === null,
  // indépendamment de `sailsDown` (posé par un jour de vent violent PRÉCÉDENT, ne dépend pas de la météo courante).
  function planAtProgression(sailsDown: boolean) {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    const sea = { ...plan.sea!, weather: { ...plan.sea!.weather, vent: 'calme-plat' as const }, sailsDown };
    set({ travelPlan: { ...plan, sea } });
  }

  it('mer calme (eff.m === null), voiles NON affalées → cause « encalminé »', () => {
    planAtProgression(false);
    runSeaDay(get, set);
    expect(get().travelPlan!.sea!.causeDuJour).toMatchObject({ cause: 'encalmine' });
  });

  it('voiles affalées (sailsDown), MÊME mer calme → cause « affalé » (la structure prime sur le libellé du vent)', () => {
    planAtProgression(true);
    runSeaDay(get, set);
    expect(get().travelPlan!.sea!.causeDuJour).toMatchObject({ cause: 'affale' });
  });
});

describe('voiles affalées sans ancre : la dérive est créditée le long du trajet (MDG 13 l.294, l.262-270)', () => {
  function derive(windFrom: 'ouest' | 'est' | 'nord', upgrades?: { id: string }[]): { miles: number; cause: SeaVoyageState['causeDuJour'] } {
    freshState();
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    const vehicle = upgrades ? { ...plan.vehicle!, upgrades } : plan.vehicle!;
    set({ travelPlan: { ...plan, vehicle, kmDone: 100, sea: { ...plan.sea!, windFrom, sailsDown: true } } });
    runSeaDay(get, set);
    return { miles: get().travelPlan!.sea!.milesToday, cause: get().travelPlan!.sea!.causeDuJour };
  }

  it('cap est : vent d’ouest → vers l’avant, vent d’est → vers l’arrière, vent du nord → nul ; même dérive', () => {
    const arriere = derive('ouest');
    const face = derive('est');
    const lateral = derive('nord');
    expect(hullNavalTraits(get().travelPlan!.vehicle!).some((r) => r.id === 'ancre')).toBe(false);
    expect(arriere.miles).toBeGreaterThan(0);
    expect(face.miles).toBe(-arriere.miles);
    expect(lateral.miles).toBe(0);
    expect([arriere.cause, face.cause, lateral.cause]).toEqual([
      { cause: 'affale', derive: arriere.miles, vent: 1 }, { cause: 'affale', derive: arriere.miles, vent: -1 }, { cause: 'affale', derive: arriere.miles, vent: 0 },
    ]);
  });

  it('ancre jetée : aucune dérive', () => {
    expect(derive('ouest', [{ id: 'ancre' }])).toEqual({ miles: 0, cause: { cause: 'affale', ancre: true } });
  });
});

// MDG 13 l.294, l.298 ; sea-weather.json `encalmine.maison` (#6869)
describe('le jour de mer clos porte la cause de sa Progression dans son chrome, la distance dans kmFrom/kmTo', () => {
  beforeEach(freshState);

  /** Le jour dont l'état naval passe par `poser`, joué jusqu'à la halte du soir ; rend son relevé. */
  function jourClos(poser: (sea: SeaVoyageState) => Partial<SeaVoyageState>) {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, kmDone: 100, sea: { ...plan.sea!, ...poser(plan.sea!) } } });
    runSeaDay(get, set);
    for (let i = 0; i < 80 && get().pendingCascade && !get().pendingRest; i++) stepCascade();
    expect(get().pendingRest, 'prémisse : le jour se clôt sur la halte').toBeTruthy();
    return get().travelPlan!.log![0];
  }

  it('encalminé sans ancre : la cause porte la dérive au courant de la donnée, et le jour ne gagne aucun mille (C8-a)', () => {
    const origine = get().catalogue;
    const meteo = origine['sea-weather.json'];
    banc.recomposer(catalogueDeTest({ ...livreDe(origine), 'sea-weather.json': { ...meteo, encalmine: { ...meteo.encalmine, currentM: 3 } } }));
    const jour = jourClos((sea) => ({ weather: { ...sea.weather!, vent: 'calme-plat' } }));
    expect(jour.sea!.progression).toEqual({ cause: 'encalmine', derive: Math.round(seaMilesPerDay(3, true, 0, get().catalogue)) });
    expect(jour.kmTo).toBe(jour.kmFrom);
  });

  it('affalé sous un vent de face : la cause porte la dérive et le vent, et le jour recule d’autant (C8-b)', () => {
    const jour = jourClos(() => ({ windFrom: 'est', sailsDown: true }));
    expect(jour.sea!.progression).toEqual({ cause: 'affale', derive: jour.kmFrom - jour.kmTo, vent: -1 });
    expect(jour.kmTo).toBeLessThan(jour.kmFrom);
  });
});

describe('Embuscade maritime AUTHORÉE à ancrage déterministe — #212', () => {
  const abordageMap: WorldMap = {
    id: 'm', label: 'Mer des Griffes',
    places: [
      { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
      { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' }, port: { taille: 3, richesse: 3, production: ['bois-mer'] } },
    ],
    routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est', ambush: { scene: { id: 'ls-abordage' }, encounter: 'enc-abordage', at: 0.5 } }],
  };

  function portScene(id: string, nom: string): Scene {
    const s = emptyScene('scene-test', 2, 2); s.id = id; s.label = nom; return s;
  }
  function abordageScene(surprise?: 'groupe' | 'ennemis'): Scene {
    const s = emptyScene('scene-test', 10, 10); s.id = 'ls-abordage'; s.label = 'Abordage';
    return avecRencontres(s, [{
      id: 'enc-abordage',
      surprise,
      enemies: [{ statblock: { type: 'statblock', label: 'Écumeur', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, B: 8 } }, pos: { x: 5, y: 5 } }],
    }]);
  }
  function freshAmbush(worldMap: WorldMap = abordageMap, scene = abordageScene()) {
    seedBattleRng(1); // RNG semé : le jour joué directement à l'étape 'equipage-embuscade' ne tire AUCUN événement de bord
    set({
      party: troisHeros(), battle: null, travelPlan: null, travelRecap: null,
      pendingRest: null, pendingCascade: null, suspendedCascades: [], gameTime: 8 * 60, lastUpkeepDay: 0,
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ roleId: 'mousse', count: 15 }] }, journal: [],
    } as never);
    get().chargerLeProjet({ scenes: [portScene('port-a', 'Port A'), portScene('port-b', 'Port B'), scene], entryId: 'port-a', worldMap, projet: null });
    set({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ roleId: 'mousse', count: 15 }] } } as never); // lancerLaScene remet le vessel de campagne — repose-le
  }

  /** Deux coques séparées de `ecartEnCases` cases de bord à bord, la première en x = 1. */
  function abordageAvecCoques(ecartEnCases: number, metresPerTile = 1, alliees: AuthoredEnemy[] = [
    { vehicule: { id: 'cogue' }, side: 'allie', navireDeCampagne: true, pos: { x: 1, y: 5 } },
  ]) {
    const scene = emptyScene('ls-abordage', ecartEnCases + 10, 10);
    scene.metresPerTile = metresPerTile;
    return avecRencontres(scene, [{
      id: 'enc-abordage',
      enemies: [...alliees, { vehicule: { id: 'cogue' }, pos: { x: 1 + (COTE_DE_LA_COGUE - 1) + ecartEnCases, y: 5 } }],
    }]);
  }

  const COTE_DE_LA_COGUE = 3;

  function jourDAbordageAvecVisibilite(visibilite: NonNullable<MeteoImposee['visibilite']>['id'], scene = abordageScene()) {
    freshAmbush(abordageMap, scene);
    set({ vessel: {
      ...get().vessel!,
      meteosImposees: [{ label: 'Visibilité du banc', jusqua: get().gameTime + MINUTES_PER_DAY, meteo: { visibilite: { id: visibilite } } }],
    } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, kmDone: 280 } });
    runSeaDay(get, set);
    for (let i = 0; i < 30; i++) {
      const p = get().pendingCascade;
      const step = p?.participants[p.cursor];
      if (!step || step.kind === 'equipage-embuscade') break;
      avanceEtapeCascade(get, () => 29);
    }
    const p = get().pendingCascade!;
    const step = p.participants[p.cursor];
    expect(step.kind).toBe('equipage-embuscade');
    avanceEtapeCascade(get, () => 29);
    const joue = get().suspendedCascades.flatMap((suite) => suite.participants).find((st) => st.id === step.id);
    expect(get().battle).toBeTruthy();
    return { mods: step.meta?.aggregateDRMods ?? [], dr: joue!.result!.sl, rangs: joue!.participants!.map((part) => part.result) };
  }

  // MDG 13 l.234-243 ; MDG 14 l.80-85
  it.each([
    ['brume', 20, 'Brume', -1],
    ['brouillard', 10, 'Brouillard', -2],
    ['puree-de-pois', 5, 'Purée de pois', -3],
  ] as const)('%s : la Vigie teste à %s m et un mètre plus loin, à l’ouverture préparée', (visibilite, seuil, label, value) => {
    const auSeuil = jourDAbordageAvecVisibilite(visibilite, abordageAvecCoques(seuil));
    const auDela = jourDAbordageAvecVisibilite(visibilite, abordageAvecCoques(seuil + 1));
    const degage = jourDAbordageAvecVisibilite('degage', abordageAvecCoques(seuil + 1));
    expect(auSeuil).toEqual(degage);
    expect(auDela.rangs).toEqual(degage.rangs);
    expect(auDela.dr).toBe(degage.dr + value);
    expect(auDela.mods).toEqual([{ label, dr: value, famille: 'circonstance', ref: RULE_REF['meteo-maritime'] }]);
  });

  it('Brouillard à 20 m de la coque d’embarquement malgré une autre coque déclarée à 10 m', () => {
    const rencontre = () => abordageAvecCoques(4, 5, [
      { label: 'Coque de la Vigie', vehicule: { id: 'cogue' }, side: 'allie', pos: { x: 1, y: 5 } },
      { label: 'Autre coque', vehicule: { id: 'langskip' }, side: 'allie', navireDeCampagne: true, pos: { x: 3, y: 5 } },
    ]);
    const degage = jourDAbordageAvecVisibilite('degage', rencontre());
    const brouillard = jourDAbordageAvecVisibilite('brouillard', rencontre());
    const coque = get().battle!.combatants.find((c) => c.label === 'Coque de la Vigie');
    expect(coque?.crewIds).toEqual(expect.arrayContaining(get().party.map((h) => h.id)));
    expect(brouillard.dr).toBe(degage.dr - 2);
    expect(brouillard.mods).toEqual([{ label: 'Brouillard', dr: -2, famille: 'circonstance', ref: RULE_REF['meteo-maritime'] }]);
  });

  it('le repérage lit la coque hostile et la désignée dans le catalogue du voyage', () => {
    const ship = { crew: 1, manoeuvre: 0, lengthM: 6, capacity: 1, traits: [] };
    const propulsions = [{ propulsion: { id: 'avirons' as const }, m: 2, crew: 1 }];
    const hostile = { ...vehiculeDuLivreDeTest('hostile-du-reperage'), ship, propulsions };
    const repli = { ...vehiculeDuLivreDeTest('allie-du-reperage'), ship, propulsions };
    const designee = vehiculeDuLivreDeTest('cogue');
    const origine = get().catalogue;
    const catA = catalogueDeTest({
      'books.json': [{ id: 'livre-du-navire-de-test', type: 'books', label: 'Livre du repérage', abbr: 'VIG', language: 'VF', folder: null }],
      'vehicles.json': [hostile, repli, { ...designee, ship, propulsions }],
      'propulsions.json': origine['propulsions.json'],
      'voies-de-deplacement.json': origine['voies-de-deplacement.json'],
      'skills.json': origine['skills.json'],
      'crew-roles.json': origine['crew-roles.json'],
      'crew-test-types.json': origine['crew-test-types.json'],
      'crew-morale.json': origine['crew-morale.json'],
      'sea-weather.json': origine['sea-weather.json'],
      'sea-navigation.json': origine['sea-navigation.json'],
      'sea-events.json': origine['sea-events.json'],
      'sea-cargo.json': origine['sea-cargo.json'],
      'sizes.json': origine['sizes.json'],
      'ship-construction.json': origine['ship-construction.json'],
      'stakes.json': origine['stakes.json'],
      'reglesOptionnelles.json': [
        ...REGLES_DES_FLUX,
        ...origine['reglesOptionnelles.json'].filter(({ id }) => [
          'mer-voguer-de-nuit', 'mer-survitesse-tests-par-jour', 'mer-salissures-difficulte',
          'mer-carte-orientation-dr', 'mer-retards-de-cap-cumules', 'mer-reparation-temporaire-difficulte', 'mer-reparation-temporaire-reparation-difficulte',
        ].some((requise) => requise === id)),
      ],
    });
    const catB = catalogueDeTest({ ...livreDe(catA), 'vehicles.json': [hostile, repli, { ...designee, ship, propulsions, hull: undefined }] });
    const scene = avecRencontres({ ...emptyScene('ls-abordage', 19, 10), metresPerTile: 1 }, [{
      id: 'enc-abordage', enemies: [
        { vehicule: { id: repli.id }, side: 'allie', pos: { x: 3, y: 5 } },
        { vehicule: { id: designee.id }, side: 'allie', navireDeCampagne: true, pos: { x: 2, y: 5 } },
        { vehicule: { id: hostile.id }, pos: { x: 15, y: 5 } },
      ],
    }]);
    for (const catalogue of [catA, catB, catA]) {
      freshAmbush(abordageMap, scene);
      set({ vessel: {
        ...get().vessel!,
        meteosImposees: [{ label: 'Brouillard du banc', jusqua: get().gameTime + MINUTES_PER_DAY, meteo: { visibilite: { id: 'brouillard' } } }],
      } });
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0], { cadence: 'jourParJour' })!;
      set({ travelPlan: { ...plan, kmDone: 280 } });
      const getDuVoyage = () => ({ ...get(), catalogue });
      const progression: CascadeStep = {
        id: 'equipage-progression', kind: 'equipage-progression', label: fixtureText('Progression'),
        result: { roll: 30, target: 40, sl: drFixe(1), success: verdictFixe(true) },
      };
      const sortie = applierDe('equipage-progression')!(getDuVoyage, set, progression, undefined, { steps: [], index: 0 });
      const vigie = sortie?.insert?.find((st) => st.kind === 'equipage-embuscade');
      expect(vigie).toBeDefined();
      expect(vigie!.meta?.aggregateDRMods ?? []).toEqual(catalogue === catA
        ? [{ label: 'Brouillard', dr: -2, famille: 'circonstance', ref: RULE_REF['meteo-maritime'] }]
        : []);
    }
  });

  it('sans coque hostile authorée, l’ancrage de route ne devient pas une distance de repérage', () => {
    const degage = jourDAbordageAvecVisibilite('degage');
    expect(jourDAbordageAvecVisibilite('brouillard')).toEqual(degage);
    expect(degage.mods).toEqual([]);
  });

  it.each([
    { reussi: true, surprise: false },
    { reussi: false, surprise: true },
  ])('l’étape d’embuscade ouvre l’abordage authoré ; réussie $reussi → Test de Surprise $surprise (MDG 14 l.55)', ({ reussi, surprise }) => {
    freshAmbush(abordageMap, abordageScene('groupe'));
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0])! });
    const etape: CascadeStep = { id: 'equipage-embuscade', kind: 'equipage-embuscade', label: fixtureText('equipage-embuscade'), result: { roll: 0, target: 0, sl: drFixe(reussi ? 1 : -1), success: verdictFixe(reussi) } };
    applierDe('equipage-embuscade')!(get, set, etape, undefined, { steps: [], index: 0 });
    expect(get().scene!.id).toBe('ls-abordage');
    expect(get().battle).not.toBeNull();
    const enjeuSurprise = combatStakeRef('embuscade-reperer', undefined, get().catalogue);
    const enjeux = get().pendingCascade?.participants.map((p) => p.stake) ?? [];
    if (surprise) expect(enjeux).toContainEqual(enjeuSurprise);
    else expect(enjeux).not.toContainEqual(enjeuSurprise);
  });

  it('franchissement de l’ancrage (kmDone ≥ at × km) → Test de Perception PUIS abordage, une seule fois — la cascade-jour SURVIT au combat (#284/#275)', () => {
    freshAmbush();
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0], { cadence: 'jourParJour' })!;
    // Ancrage = 0.5 × 550 = 275 milles. On force `sea.crisis`-like via une progression déjà proche de l'ancrage :
    // kmDone 270, une progression du jour d'~20 milles franchit l'ancrage (290 ≥ 275).
    set({ travelPlan: { ...plan, kmDone: 270 } } as never);
    runSeaDay(get, set);
    // Déroule la cascade jusqu'à l'étape 'equipage-embuscade'.
    let guard = 0;
    while (get().pendingCascade && get().pendingCascade!.participants[get().pendingCascade!.cursor]?.kind !== 'equipage-embuscade' && guard++ < 30) stepCascade();
    const casc = get().pendingCascade;
    expect(casc).toBeTruthy();
    const embuscadeStep = casc!.participants[casc!.cursor];
    expect(embuscadeStep?.kind).toBe('equipage-embuscade'); // Test de Perception influençable (patron terrestre « Attaqués ! »)
    stepCascade(); // valide l'étape 'equipage-embuscade' → ouvre l'abordage (lancerLeCombat)
    expect(get().travelPlan!.sea!.ambushFired).toBe(true);
    expect(get().travelPlan!.interrupted).toBe(true);
    expect(get().battle).toBeTruthy(); // abordage ouvert par la couture partagée
    expect(get().scene!.id).toBe('ls-abordage');
    // La cascade-jour a été SUSPENDUE (pas perdue) : ses étapes restantes (Orientation/Extermination/
    // Entretien) vivent dans la pile, prêtes à reprendre au teardown de combat (#275 Ronde 2 cran 3).
    expect(get().pendingCascade).toBeNull(); // le slot est libre pour les cascades DU combat
    expect(get().suspendedCascades.length).toBe(1);
    expect(get().suspendedCascades[0].purpose).toBe('travelDay');
  });

  it('reprise après COMBAT ne double PAS l\'écran de victoire (décision ii, #275 Ronde 2 cran 3) : victoire d\'abord, cascade-jour ENSUITE', () => {
    freshAmbush();
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, kmDone: 270 } } as never);
    runSeaDay(get, set);
    let guard = 0;
    while (get().pendingCascade && get().pendingCascade!.participants[get().pendingCascade!.cursor]?.kind !== 'equipage-embuscade' && guard++ < 30) stepCascade();
    stepCascade(); // valide 'equipage-embuscade' → ouvre l'abordage (lancerLeCombat), suspend la cascade-jour
    expect(get().battle).toBeTruthy();
    expect(get().suspendedCascades.length).toBe(1);

    // Victoire du combat (raccourci de test — la résolution d'attaque RÉELLE est couverte ailleurs) :
    // l'ennemi tombe, `checkBattleOver` pose `over:'victoire'` + `pendingVictory`.
    const battle = get().battle!;
    for (const c of battle.combatants) if (c.kind === 'ennemi') c.dead = true;
    set({ battle: { ...battle } });
    checkBattleOver(get, set);
    expect(get().pendingVictory).toBeTruthy();
    expect(get().battle?.over).toBe('victoire');
    // AVANT la sortie de la victoire : la cascade-jour reste SUSPENDUE — l'écran de victoire passe devant.
    expect(get().pendingCascade).toBeNull();
    expect(get().suspendedCascades.length).toBe(1);

    get().fenetreFermer('victoire');
    // APRÈS la sortie de la victoire : elle s'efface ET la cascade-jour REPREND (teardown de combat,
    // couture universelle `resumeSuspendedCascade`).
    expect(get().pendingVictory).toBeNull();
    expect(get().battle).toBeNull();
    expect(get().suspendedCascades.length).toBe(0);
    expect(get().pendingCascade).toBeTruthy();
    expect(get().pendingCascade!.purpose).toBe('travelDay');
  });

  /** Entrées du jour clos de la traversée COMMANDÉE ci-dessous, sous la météo posée du plan (#3935). */
  const JOUR_CLOS_RELEVE = [
    { id: 'mer-equipage-progression-0-sorcier-de-test-0', actorId: 'sorcier-de-test', label: 'Capitaine ★', icon: 'voyage/ancre', d: { label: 'Commandement', base: 34, modifier: 0, target: 34, roll: 1, success: verdictFixe(true), sl: drFixe(3), difficulty: 'intermediaire' }, tone: 'reussite', group: 'Tests de Navigation pour la progression du bateau', stake: { key: { dataset: 'voyage', kind: 'equipage-progression' } } },
    { id: 'mer-equipage-embuscade-0-sorcier-de-test-0', actorId: 'sorcier-de-test', label: 'Vigie ★', icon: 'voyage/ancre', d: { label: 'Perception', base: 37, modifier: 0, target: 37, roll: 53, success: verdictFixe(false), sl: drFixe(-2), difficulty: 'intermediaire' }, tone: 'echec', group: 'Tests de Perception', stake: { key: { dataset: 'voyage', kind: 'equipage-embuscade' } } },
    { id: 'mer-equipage-orientation-0-sorcier-de-test-0', actorId: 'sorcier-de-test', label: 'Capitaine', icon: 'voyage/ancre', d: { label: 'Commandement', base: 34, modifier: 0, target: 34, roll: 99, success: verdictFixe(false), sl: drFixe(-6), difficulty: 'intermediaire' }, tone: 'echec', group: 'Tests d\'Orientation', stake: { key: { dataset: 'voyage', kind: 'equipage-orientation' } } },
  ];

  /**
   * TRAVERSÉE SOUS ORDRES (#1595) : l'embuscade ancrée n'exclut pas le jour du pilote immédiat. Le combat
   * qu'elle ouvre en plein vol parque la journée ENTIÈRE derrière lui ; le combat clos, le même pilote
   * reprend SANS fenêtre, et la clôture du jour se joue une fois. Le compte rendu du trajet porte les bandes
   * dès leur commit : celles d'avant l'embuscade à l'arrêt, puis le jour clos les garde toutes, chacune avec son
   * résumé DR au journal et aux lignes du jour.
   */
  it('traversée COMMANDÉE : routine sans fenêtre ; au franchissement, l’abordage parque le jour, qui reprend après la victoire et se clôt une fois, PV complet', () => {
    freshAmbush();
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0], { cadence: 'commande' })! } as never);
    runSeaDay(get, set);
    expect(get().pendingCascade, 'le jour de routine a ouvert une fenêtre').toBeNull();
    expect(get().battle).toBeNull();
    expect(get().travelPlan!.sea!.daysAtSea, 'le jour de routine ne s’est pas clos').toBe(1);

    freshAmbush();
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0], { cadence: 'commande' })!;
    set({ travelPlan: { ...plan, kmDone: 270 } } as never);
    runSeaDay(get, set);
    expect(get().battle, 'l’embuscade n’a pas ouvert son combat').toBeTruthy();
    expect(get().pendingCascade, 'le jour s’est ouvert en fenêtre').toBeNull();
    const [parque] = get().suspendedCascades;
    expect(parque?.piloteImmediat, 'le jour parqué a perdu son contexte de lancement').toEqual({ rowSurface: 'pv', arret: 'horsOrdres' });
    const joues = parque.participants.slice(0, parque.cursor);
    expect(joues.map((x) => x.kind)).toEqual(expect.arrayContaining(['equipage-progression', 'equipage-embuscade']));
    const resumesDR = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'testDEquipage');
    expect(get().travelPlan!.procesVerbal!.map((e) => e.id), 'à l’arrêt, le compte rendu du trajet ne porte pas les bandes déjà jouées, et elles seules').toEqual([
      'mer-equipage-progression-0-sorcier-de-test-0', 'mer-equipage-embuscade-0-sorcier-de-test-0',
    ]);
    expect(resumesDR(get().journal), 'à l’arrêt, une bande jouée n’a pas son résumé DR au journal').toHaveLength(2);
    expect(resumesDR(get().travelPlan!.sea!.lines), 'à l’arrêt, une bande jouée n’a pas son résumé DR aux lignes du jour').toEqual(resumesDR(get().journal));

    const battle = get().battle!;
    for (const c of battle.combatants) if (c.kind === 'ennemi') c.dead = true;
    set({ battle: { ...battle } });
    checkBattleOver(get, set);
    get().fenetreFermer('victoire');

    expect(get().pendingCascade, 'la reprise après la victoire a rouvert une fenêtre').toBeNull();
    expect(get().suspendedCascades).toEqual([]);
    expect(get().travelPlan!.sea!.daysAtSea, 'la clôture du jour ne s’est pas jouée une fois').toBe(1);
    expect(get().travelPlan!.log, 'la clôture du jour ne s’est pas jouée une fois').toHaveLength(1);
    const jourClos = get().travelPlan!.log!.slice(-1)[0]!;
    expect(jourClos.entries, 'le jour clos ne garde pas les rangées d’avant le combat puis celles du reste, chacune une fois, telles qu’à la base').toEqual(JOUR_CLOS_RELEVE);
    expect(get().travelPlan!.procesVerbal ?? [], 'le jour clos n’a pas emporté le compte rendu du trajet').toEqual([]);
    const auJournal = resumesDR(get().journal);
    expect(auJournal, 'un Test d’équipage n’a pas son résumé DR au journal').toHaveLength(new Set(jourClos.entries!.map((e) => e.group)).size);
    expect(new Set(auJournal.map((e) => JSON.stringify(e))).size, 'un résumé DR est écrit deux fois au journal').toBe(auJournal.length);
    expect(resumesDR(jourClos.lines.map((l) => l.entree)), 'un Test d’équipage n’a pas son résumé DR aux lignes du jour clos, une fois').toEqual(auJournal);
    for (const e of jourClos.entries!) {
      const de = `${e.d!.roll}/${e.d!.target}`;
      expect(get().journal.filter((l) => texteRedige(l).includes(de)), `le dé d’une bande au compte rendu est redit au journal (${e.id}, ${de})`).toEqual([]);
    }
  });

  it('route SANS embuscade authorée → le franchissement ne déclenche rien', () => {
    const noAmbush: WorldMap = { ...abordageMap, routes: [{ ...abordageMap.routes[0], ambush: undefined }] };
    freshAmbush(noAmbush);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), noAmbush.routes[0])!;
    set({ travelPlan: { ...plan, kmDone: 270 } } as never);
    runSeaDay(get, set);
    let guard = 0;
    while (get().pendingCascade && guard++ < 30) {
      const casc = get().pendingCascade!;
      if (casc.participants[casc.cursor]?.kind === 'equipage-embuscade') break;
      stepCascade();
    }
    expect(get().travelPlan?.sea?.ambushFired).toBeFalsy();
    expect(get().battle).toBeNull();
  });

  /**
   * #4075 M-I4 : la construction d'un jour de mer n'ouvre rien. Sans titulaire (rôles épinglés, `shipCrew`),
   * l'embuscade et la manche de crise sont des étapes du jour, ouvertes par leur applier sous le pilote du jour :
   * le jour interrompu attend en pile derrière le combat, il est annoncé, décompté et bâti une fois.
   */
  describe('abordage d’une étape du jour : le jour attend sous le combat et se dénoue une fois (#4075)', () => {
    type Soir = { jour: number; log: number; meteo: number; cpt: number | undefined };
    /** Les entrées écrites au journal depuis l'ouverture du banc, et le rang de la dernière vue au soir précédent. */
    let ecrites: EntreeDuJournal[] = [];
    let vues = 0;
    beforeEach(() => { ecrites = capterLesEntrees(banc); vues = 0; });
    const ancreA = (at: number): WorldMap => ({ ...abordageMap, routes: [{ ...abordageMap.routes[0], ambush: { scene: { id: 'ls-abordage' }, encounter: 'enc-abordage', at } }] });
    /** Le groupe aux rôles ÉPINGLÉS, le plan posé (compteur d'événement de bord à 3). */
    function monter(roles: string[], { cadence = 'jourParJour', kmDone = 270, at = 0.5, sea = {}, echoue }: { cadence?: 'jourParJour' | 'commande'; kmDone?: number; at?: number; sea?: Partial<SeaVoyageState>; echoue?: string } = {}) {
      const map = ancreA(at);
      freshAmbush(map);
      set({ party: get().party.map((h, i) => ({ ...h, shipRole: roles[i] })) } as never);
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), map.routes[0], { cadence })!;
      set({ vessel: { ...get().vessel!, daysToEvent: 3 }, travelPlan: { ...plan, kmDone, sea: { ...plan.sea!, ...sea } } });
      if (echoue) etatDuPeril('echoue', echoue);
    }
    function gagner() {
      const b = get().battle!;
      set({ battle: { ...b, combatants: b.combatants.map((c) => (c.kind === 'ennemi' ? { ...c, dead: true } : c)) } } as never);
      checkBattleOver(get, set);
      get().fenetreFermer('victoire');
      banc.reprendreTout();
    }
    /** Joue comme le joueur jusqu'au `n`-ième soir : étapes, victoire, repos, « Reprendre » quand la carte l'offre. */
    function jusquAuSoir(n: number): { soirs: Soir[]; combats: number } {
      const soirs: Soir[] = [];
      let combats = 0;
      for (let i = 0; i < 3000 && get().travelPlan && soirs.length < n; i++) {
        if (get().battle) { combats++; gagner(); continue; }
        if (get().pendingCascade) avanceEtapeCascade(get);
        else if (get().pendingSeaActivities) get().fenetreValider('activitesEnMer');
        else if (get().pendingRest) {
          const p = get().travelPlan!;
          const meteo = ecrites.slice(vues).filter(estLaMeteo).length;
          vues = ecrites.length;
          soirs.push({ jour: p.sea!.daysAtSea, log: p.log?.length ?? 0, meteo, cpt: get().vessel!.daysToEvent });
          if (soirs.length < n) get().fenetreValider('repos');
        } else if (get().travelPlan!.interrupted) get().reprendreLeVoyage();
        else break;
        banc.reprendreTout();
      }
      return { soirs, combats };
    }
    /** Au combat : le slot libre, le jour seul en pile, aucune halte ni journée comptée. */
    function leJourAttendSousLeCombat(cas: string) {
      expect(get().battle, `l’abordage est ouvert (${cas})`).toBeTruthy();
      expect(get().pendingCascade, `aucune séquence au slot sous le combat, fin de jour comprise (${cas})`).toBeNull();
      expect(get().suspendedCascades.map((c) => c.purpose), `le jour attend en pile (${cas})`).toEqual(['travelDay']);
      expect(get().travelPlan!.sea!.daysAtSea, `aucune journée comptée sous le combat (${cas})`).toBe(0);
      expect(get().pendingRest, `aucune halte sous le combat (${cas})`).toBeNull();
    }

    const crise = { kind: 'poursuite', label: 'Pirates', distance: -50, escapeAt: 10, foeM: 6, foeTest: { id: 'voile' }, foeSkill: 50 } as const;
    for (const cadence of ['jourParJour', 'commande'] as const) it.each([
      { cas: 'B, aucun PJ au rôle de la Progression (repos ×3), embuscade ancrée', roles: ['repos', 'repos', 'repos'], opts: {} },
      { cas: 'B, aucun PJ au rôle de la Progression (artilleur, chirurgien, cuisinier), embuscade ancrée', roles: ['artilleur', 'chirurgien', 'cuisinier'], opts: {} },
      { cas: 'B2, échoué, embuscade ancrée sans vigie', roles: ['artilleur', 'chirurgien', 'cuisinier'], opts: { kmDone: 280, echoue: 'rocher' } },
      { cas: 'C, Poursuite « rattrapé » sans titulaire', roles: ['vigie', 'artilleur', 'chirurgien'], opts: { kmDone: 10, at: 1, sea: { crisis: crise } } },
    ])(`$cas (${cadence}) : le jour de l’abordage est annoncé, décompté, bâti et compté une fois ; l’événement de bord tombe au jour du livre`, ({ roles, opts }) => {
      monter(roles, { ...opts, cadence });
      runSeaDay(get, set);
      banc.reprendreTout();
      const { soirs, combats } = jusquAuSoir(3);
      expect(combats, 'un seul abordage').toBe(1);
      expect(soirs.slice(0, 2), 'une « Météo du jour » et un décompte par jour, chaque jour compté une fois').toEqual([
        { jour: 1, log: 1, meteo: 1, cpt: 2 },
        { jour: 2, log: 2, meteo: 1, cpt: 1 },
      ]);
      expect([soirs[2].jour, soirs[2].log, soirs[2].meteo], 'une météo inscrite au troisième jour, compté une fois').toEqual([3, 3, 1]);
      expect(soirs[2].cpt, 'l’événement de bord du jour 3 a épuisé son délai, le suivant se tire au jour 4 (MDG 15 l.89)').toBeUndefined();
      const recaps = get().travelPlan!.log ?? [];
      expect(recaps.map((d) => d.events?.length ?? 0), 'l’événement de bord appartient au jour 3').toEqual([0, 0, 1]);
      const manches = recaps.flatMap((d) => d.lines ?? []).filter((l) => estMancheEnMer(l.entree));
      expect(manches, 'la manche de crise jouée une fois, au procès-verbal').toHaveLength(opts.sea && 'crisis' in opts.sea ? 1 : 0);
    });

    for (const geste of ['Suivant', 'Tout résoudre'] as const) it.each([
      { cas: 'repli sans vigie après le Dégagement d’un échoué', roles: ['artilleur', 'chirurgien', 'cuisinier'], opts: { kmDone: 280, echoue: 'rocher' } },
      { cas: 'Test de Perception d’équipage après la Progression', roles: ['chansonnier', 'repos', 'repos'], opts: {} },
    ])(`embuscade en DERNIÈRE étape du jour au slot, par « ${geste} » ($cas) : le jour attend sous le combat, puis un seul soir`, ({ cas, roles, opts }) => {
      monter(roles, opts);
      runSeaDay(get, set);
      banc.reprendreTout();
      expect(get().pendingCascade?.purpose, 'prémisse : le jour tient le slot').toBe('travelDay');
      for (let i = 0; i < 50 && get().pendingCascade && !get().battle; i++) {
        const p = get().pendingCascade!;
        const st = p.participants[p.cursor];
        if (geste === 'Tout résoudre' && st && stepInteraction(st) !== 'choix') toutResoudre(get, set); else avanceEtapeCascade(get);
        banc.reprendreTout();
      }
      const [jour] = get().suspendedCascades;
      expect(jour?.participants[jour.participants.length - 1]?.kind, 'prémisse : l’embuscade est la dernière étape du jour').toBe('equipage-embuscade');
      leJourAttendSousLeCombat(cas);
      gagner();
      expect(jusquAuSoir(1).soirs, 'le jour se dénoue une fois').toEqual([{ jour: 1, log: 1, meteo: 1, cpt: 2 }]);
    });

    it.each(['jourParJour', 'commande'] as const)('embuscade sans vigie SEULE étape du jour, sous le pilote immédiat (%s) : le jour attend sous le combat, puis un seul soir', (cadence) => {
      monter(['repos', 'repos', 'repos'], { cadence });
      runSeaDay(get, set);
      banc.reprendreTout();
      expect(get().suspendedCascades[0]?.participants.map((x) => x.kind), 'prémisse : l’embuscade est la seule étape du jour').toEqual(['equipage-embuscade']);
      leJourAttendSousLeCombat(cadence);
      gagner();
      expect(jusquAuSoir(1).soirs, 'le jour se dénoue une fois').toEqual([{ jour: 1, log: 1, meteo: 1, cpt: 2 }]);
    });

    it('après la sauvegarde de vapeur, le jour atteint l’embuscade sans vigie et se dénoue une fois', () => {
      const panne = 'Fuite de vapeur';
      freshAmbush();
      const { catalogue } = get();
      const document = catalogue['steam-breakdown.json'];
      banc.recomposer(catalogueDeTest({
        ...livreDe(catalogue),
        'steam-breakdown.json': { ...document, entries: [{
          id: 'panne-test', min: 1, max: 100, label: panne, desc: 'La chaudière fuit.',
          failDamage: { dice: { n: 1, sides: 10, plus: -5 } },
          source: { book: 'mer-des-griffes', page: 99 },
        }] },
      }));
      const [timonier, ...compagnons] = get().party;
      set({
        party: [
          { ...timonier, shipRole: 'timonier', skills: [...(timonier.skills ?? []), { id: 'metier', characteristic: 'intelligence', advances: 10, spec: 'ingenieur' }] },
          ...compagnons.map((h) => ({ ...h, shipRole: 'repos' })),
        ],
        vessel: { ...get().vessel!, upgrades: [{ id: 'propulsion-a-vapeur' }] },
      });
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), abordageMap.routes[0], { cadence: 'jourParJour' })!;
      set({ vessel: { ...get().vessel!, daysToEvent: 3 }, travelPlan: { ...plan, kmDone: 275 } });
      runSeaDay(get, set);
      for (let pas = 0; pas < 20 && get().pendingCascade; pas++) {
        const p = get().pendingCascade!;
        if (p.participants[p.cursor]?.kind === 'equipage-progression') break;
        stepCascade();
      }
      const jour = get().pendingCascade;
      const progression = jour?.participants[jour.cursor];
      expect(progression?.kind).toBe('equipage-progression');
      expect(progression?.participants?.map((r) => r.id)).toEqual([timonier.id]);
      get().jetLancer('cascadeEnBande', timonier.id);
      get().jetImposerLeResultat('cascadeEnBande', 99, timonier.id);
      get().jetValider('cascade');
      banc.reprendreTout();
      const fuite = avanceJusquAuGenre(get, 'mer-fuite-de-vapeur');
      expect([get().battle, get().pendingRest]).toEqual([null, null]);

      get().affecterAuRoleABord(timonier.id, 'capitaine');
      get().jetLancer('cascade', fuite.id);
      get().jetImposerLeResultat('cascade', 1, fuite.id);
      get().jetValider('cascade');
      banc.reprendreTout();
      expect(get().scene?.id).toBe('ls-abordage');
      leJourAttendSousLeCombat('vapeur');
      gagner();

      expect(jusquAuSoir(1).soirs).toEqual([{ jour: 1, log: 1, meteo: 1, cpt: 2 }]);
      expect(get().suspendedCascades).toEqual([]);
      expect(get().travelPlan!.log?.[0].lines?.filter((l) => l.entree.sorte === 'donnee' && l.entree.cible.category === 'steamBreakdowns').map((l) => l.entree)).toMatchObject([{ cible: { id: 'panne-test' }, detail: { nature: 'prose' } }]);
    });

    it.each([
      { kind: 'equipage-embuscade', roles: ['repos', 'repos', 'repos'], opts: {} },
      { kind: 'equipage-poursuite', roles: ['vigie', 'artilleur', 'chirurgien'], opts: { kmDone: 10, at: 1, sea: { crisis: crise } } },
      { kind: 'equipage-tourbillon', roles: ['vigie', 'artilleur', 'chirurgien'], opts: { kmDone: 10, at: 1, sea: { crisis: { kind: 'tourbillon', whirlpoolId: 'maelstrom', need: 999, progress: 0, label: 'Maelström' } as const } } },
    ])('étape du monde sans titulaire ($kind) : titrée par son enjeu, jamais par un Test que personne ne lance', ({ kind, roles, opts }) => {
      monter(roles, opts);
      runSeaDay(get, set);
      banc.reprendreTout();
      const etapes = [get().pendingCascade, ...get().suspendedCascades].flatMap((c) => c?.participants ?? []);
      const etape = etapes.find((e) => e.kind === kind);
      expect(etape?.worldOwner, `prémisse : l’étape ${kind} est portée par le monde`).toBe(true);
      expect(etape?.label).toBe(get().catalogue['stakes.json'].find((e) => e.cascade === 'voyage' && e.id === kind)?.label);
    });
  });
});

describe('Périls d’AUTEUR lus au fil des jours en mer — C.22 (route.perils)', () => {
  beforeEach(freshState);

  it('un `route.perils` à 100 % se déclenche CHAQUE jour de mer (patron terrestre), en plus de l’ambush ANCRÉE', () => {
    const perilMap: WorldMap = {
      ...carteDeMer,
      routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Récif affleurant', chancePct: 100, effects: [{ type: 'journal', desc: 'La coque frôle un récif.' }] }] }],
    };
    set({ worldMap: perilMap } as never);
    get().partirEnVoyage('r1', 'mer');
    // On déroule la 1ʳᵉ journée jusqu’à la halte : le péril d’auteur DOIT avoir joué son effet (journal).
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      if (!get().pendingCascade) break;
      stepCascade();
    }
    expect(get().journal.filter((l) => l.sorte === 'narration' && l.texte === 'La coque frôle un récif.')).toHaveLength(1);
  });

  it('un péril d’auteur `transition` INTERROMPT la traversée (comme l’embuscade)', () => {
    const port = emptyScene('scene-test', 2, 2); port.id = 'port-a'; port.label = 'Port';
    const ilot = emptyScene('scene-test', 10, 10); ilot.id = 'ilot'; ilot.label = 'Îlot';
    const perilDeTransition: WorldMap = {
      ...carteDeMer,
      routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Îlot en vue', chancePct: 100, effects: [{ type: 'transition', scene: { id: 'ilot' } }] }] }],
    };
    get().chargerLeProjet({ scenes: [port, ilot], entryId: 'port-a', worldMap: perilDeTransition, projet: null });
    set({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() }, journal: [] } as never); // lancerLaScene remet le vessel de campagne — repose-le
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), perilDeTransition.routes[0])!;
    set({ travelPlan: plan } as never);
    runSeaDay(get, set);
    // Le péril d'auteur est une ÉTAPE de monde (#1426) : son dé se joue dans la cascade du jour, comme
    // celui du péril à 100 % du cas précédent — on la déroule jusqu'à ce que la traversée s'arrête.
    for (let i = 0; i < 30 && get().pendingCascade && !get().travelPlan!.interrupted; i++) stepCascade();
    expect(get().travelPlan!.interrupted).toBe(true); // la traversée s’arrête sur le péril d’auteur
    expect(get().scene!.id).toBe('ilot'); // la mer applique ses effets sur-le-champ
  });
});

describe('Traversée RAPIDE — un seul Test de Rude épreuve (MDG 15 l.21-37, C.16)', () => {
  beforeEach(freshState);

  /** La Rude épreuve et son palier, aux dés du meilleur voyage. MDG 15 l.30-37 */
  function driveFast(): void {
    const p = get().pendingCascade;
    expect(p?.purpose).toBe('test');
    const cur = p!.participants[p!.cursor];
    expect(cur?.kind).toBe('equipage-voyage-rapide');
    lesDesA(9, 1, () => {
      stepCascade();
      expect(get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind).toBe('mer-voyage-rapide');
      stepCascade();
    });
  }

  it('C9, C11c — la traversée rapide part et accoste sur ses jalons maritimes, à sa durée (#7051)', () => {
    set({ vessel: { ...get().vessel!, waterLitres: 1000 } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    draineEtapes(get);
    expect(get().journal.filter((e) => e.sorte === 'jalon')).toEqual([
      entreeDeJalon({ flux: 'voyage', moment: 'depart', vers: { id: lieuDeTest('B'), nom: 'Erengrad' }, distance: { valeur: 550, unite: 'milles' }, moyen: { navire: { id: 'navire-1', nom: 'Cogue' }, eaux: 'mer', jours: 7 } }),
      entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: { id: lieuDeTest('B'), nom: 'Erengrad' }, eaux: 'mer', jours: 7 }),
    ]);
  });

  it('C9 — le départ en mer nomme le navire du trajet, en eaux maritimes (#7051)', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    expect(get().journal.filter((e) => e.sorte === 'jalon')).toEqual([
      entreeDeJalon({ flux: 'voyage', moment: 'depart', vers: { id: lieuDeTest('B'), nom: 'Erengrad' }, distance: { valeur: 550, unite: 'milles' }, moyen: { navire: { id: 'navire-1', nom: 'Cogue' }, eaux: 'mer' } }),
    ]);
  });

  it('appareille en UN Test, franchit les jours et accoste (pendingShoreLeave) sans dérouler la boucle jour par jour', () => {
    set({ vessel: { ...get().vessel!, waterLitres: 1000 } });
    const t0 = get().gameTime;
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    expect(get().pendingCascade?.purpose).toBe('seaHealth');
    expect(get().pendingShoreLeave).toBeNull();
    const entretien = draineEtapes(get);
    expect(entretien.some((step) => step.kind === 'equipage-voyage-rapide')).toBe(false);
    expect(get().travelPlan).toBeNull();
    expect(get().pendingShoreLeave).toBeTruthy();
    expect(get().travelRecap, 'le récit de l’arrivée s’ouvre, sans journée déroulée (#5168)').toMatchObject({ status: 'arrived', arrivee: lieuDeTest('B'), days: [] });
    expect(get().vessel!.lastVoyageMilles).toBe(550);
    expect(get().gameTime - t0).toBe(7 * MINUTES_PER_DAY);
    expect(get().lastUpkeepDay).toBe(7);
    expect(get().vessel!.waterLitres).toBeLessThan(1000); // eau des tonneaux consommée (comme le détaillé)
  });

  // Manann élevé → palier de voyage rapide BÉNIN (aucune perte d’équipage) : la population de consommation
  // reste les 15 inscrits, sans perte aléatoire du palier.
  const benign = { jauges: { 'humeur-de-manann': { score: 1000 } } };

  // CRB 038 l.13. Même sans risque infectieux, le deuxième jour dépend du résultat du premier.
  it('en 5e sous Aux Armes sans maladies ni suivi des vivres, la traversée rapide suspend le premier minuit avant de poursuivre', () => {
    banc.recomposer(composer(livreDe(get().catalogue), { coeur: '5e', regles: { 'maladie-mode': 'off', 'combat-aa-blessures': 'aa' } }));
    const h = get().party[0];
    h.wounds.current = h.wounds.max - 1;
    get().party.forEach(feedFromMeal);
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000 } });
    const debut = get().gameTime;
    get().partirEnVoyage('r1', 'mer', { fast: true, cadence: 'jourParJour' });
    driveFast();
    expect(get().gameTime).toBe(MINUTES_PER_DAY);
    expect(get().lastUpkeepDay).toBe(1);
    expect(get().pendingCascade?.purpose).toBe('seaHealth');
    expect(get().pendingShoreLeave).toBeNull();
    set({ pendingCascade: structuredClone(get().pendingCascade), travelPlan: structuredClone(get().travelPlan) });
    const joues = draineEtapes(get, 200, () => 1);
    expect(joues.filter((e) => e.kind === 'recuperation' && e.participants?.some((r) => r.id === h.id))).toHaveLength(1);
    expect(get().party[0].wounds.current).toBe(h.wounds.max);
    expect(get().gameTime - debut).toBe(7 * MINUTES_PER_DAY);
    expect(get().lastUpkeepDay).toBe(7);
    expect(get().pendingShoreLeave).toBeTruthy();
  });

  it.each(['jourParJour', 'commande'] as const)('la traversée rapide reprend après Résistance au poison (%s)', (cadence) => {
    const [h, ...reste] = get().party;
    const blesse = blessuresSurLeProfil({ ...h, characteristics: { ...h.characteristics, endurance: 65 }, conditions: [{ id: 'empoisonne', value: 1 }] });
    const porteur = () => get().party.find((c) => c.id === h.id)!;
    set({ party: [blesse, ...reste], vessel: { ...get().vessel!, ...benign, waterLitres: 1000 } });
    const debut = get().gameTime;
    const blessures = porteur().wounds.current;
    get().partirEnVoyage('r1', 'mer', { fast: true, cadence });
    driveFast();

    const cascade = get().pendingCascade!;
    expect(cascade.participants[cascade.cursor]).toMatchObject({ kind: 'testDeclenche', actorId: h.id });
    expect(cascade.participants[cascade.cursor].result).toBeFalsy();
    expect(get().lastUpkeepDay).toBe(0);
    expect(get().pendingShoreLeave).toBeNull();
    expect(porteur().wounds.current).toBe(blessures - 1);
    expect(get().travelPlan?.sea?.tempsEnMer?.repriseApresEffet).toBe(debut + 7 * MINUTES_PER_DAY);
    expect(get().gameTime).toBe(debut);

    imposerLesD100(5);
    stepCascade();
    const autresEtapes = draineEtapes(get);
    expect(autresEtapes.filter((step) => step.kind === 'testDeclenche')).toEqual([]);
    expect(get().gameTime - debut).toBe(7 * MINUTES_PER_DAY);
    expect(get().lastUpkeepDay).toBe(7);
    expect(get().vessel!.waterLitres).toBe(1000 - 18 * 3 * 7);
    expect(get().travelPlan).toBeNull();
    expect(get().pendingShoreLeave).toBeTruthy();
    expect(porteur().wounds.current).toBe(blessures - 1);
    expect(stacks(porteur(), 'empoisonne')).toBe(0);
  });

  it.each([
    ['détaillé', 'mediane', 964, 946],
    ['détaillé', 'caniculaire', 928, 928],
    ['rapide', 'mediane', 748, 622],
  ] as const)('le voyage %s prélève l’eau sous la température %s de son catalogue', (mode, temperature, litresA, litresB) => {
    const origine = get().catalogue;
    const regime = (litres: number) => catalogueDeTest({ ...livreDe(origine), regles: { ...origine.composition.regles, 'mer-eau-litres-mediane': litres } });
    const a = regime(2);
    const b = regime(3);
    const rapide = mode === 'rapide';
    for (const cat of [a, b, a]) {
      banc.abandonner();
      freshState();
      set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000 }, net: mjAuSiege1(get().net) });
      const getDuVoyage = () => ({ ...get(), catalogue: cat });
      expect(get().catalogue).toBe(origine);
      expect(shipboardSouls(get()).total).toBe(18);
      const plan = planEnMer(getDuVoyage, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
      if (rapide) {
        set({ travelPlan: { ...plan, sea: { ...plan.sea!, fast: { days: 7, weeks: 1 } } } });
        appliquerEnChaine(getDuVoyage, set, {
          id: 'equipage-voyage-rapide', kind: 'equipage-voyage-rapide', label: fixtureText('Rude épreuve'),
          result: { roll: 30, target: 50, sl: drFixe(2), success: verdictFixe(true) },
        }, desEnSuite([10]));
      } else {
        set({ travelPlan: { ...plan, sea: { ...plan.sea!, weather: { ...plan.sea!.weather, temperature, vent: 'legere-brise' } } } });
        continueSeaDayAfterCascade(getDuVoyage, set);
        expect(get().pendingCascade?.participants.map((st) => st.id)).toContain('mer-mal-de-mer-premier');
      }
      expect(get().vessel!.waterLitres).toBe(cat === a ? litresA : litresB);
    }
  });

  it('#245 — l’eau se consomme sur TOUTE la population (3 héros + 15 inscrits) sur 7 jours', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000 } }); // 3 héros + 15 inscrits → 18 âmes
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    // 18 âmes × 3 L (médiane) × 7 jours = 378 L.
    expect(get().vessel!.waterLitres).toBe(1000 - 18 * 3 * 7);
  });

  it('#245 — une cogue sans inscrit abreuve ses seuls héros, pas sa Caractéristique Équipage (MDG 12 l.21 ; MDG 14 l.287)', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, crew: [] } }); // 3 héros, 0 inscrit
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    expect(get().vessel!.waterLitres).toBe(1000 - 3 * 3 * 7);
  });

  const FRAIS = 'nourriture-courses-journee', PRESERVEE = 'ration-nourriture-preservee', BISCUITS = 'ration-biscuits-de-mer';
  const cale = (v: Record<string, number>) => lotsDeCale(v, get().gameTime);

  it('#245 — l’équipage mange les vivres de cale ; la cale vide → facteur de Moral « famine » (MDG 14 l.179)', () => {
    // 15 PNJ × 7 jours = 105 rations requises. Vivres de cale 20 + 20 + 10 = 50 < 105 → les derniers jours sans rien.
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [FRAIS]: 20, [PRESERVEE]: 20, [BISCUITS]: 10 }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    const v = get().vessel!;
    expect(quantitesDeCale(v.provisions)).toEqual({});
    expect(moralDe(v).notes).toContain('famine');
  });

  it('dernier jour nourri en partie → « nourriture-insuffisante » remplace la famine notée (MDG 14 l.171, l.179)', () => {
    // Avant le dernier repas de l'équipage, 108 rations mangées : il en reste 5 pour 15 bouches.
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [PRESERVEE]: 113 }), jauges: moralDeTest({ notes: ['famine'] }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    expect(moralDe(get().vessel).notes).toEqual(['nourriture-insuffisante']);
  });

  it('#245 — l’équipage mange le frais, puis la nourriture préservée, puis les biscuits de mer (MDG 14 l.238, l.263)', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [BISCUITS]: 70, [PRESERVEE]: 100, [FRAIS]: 30 }), jauges: moralDeTest({ notes: ['nourriture-insuffisante'] }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    const v = get().vessel!;
    // 15 PNJ et 3 héros × 7 jours = 126 : les 30 frais, puis 96 des 100 préservées ; les biscuits restent entiers.
    expect(quantitesDeCale(v.provisions)).toEqual({ [PRESERVEE]: 4, [BISCUITS]: 70 });
    expect(moralDe(v).notes ?? []).not.toContain('nourriture-insuffisante');
  });

  // 15 PNJ × 7 jours et 3 héros × 7 jours = 126 rations ; le dernier repas de l'équipage (15 rations, avant les 3 des
  // héros du jour d'arrivée) fait la nourriture du recalcul. #4453
  it('#1652 — dernier jour couvert par les seuls biscuits de mer → facteur « nourriture-biscuits-de-mer » (MDG 14 l.166)', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [PRESERVEE]: 50, [BISCUITS]: 100 }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    const v = get().vessel!;
    expect(quantitesDeCale(v.provisions)).toEqual({ [BISCUITS]: 24 });
    expect(moralDe(v).notes).toEqual(['nourriture-biscuits-de-mer']);
  });

  it('#1652 — dernier jour mêlé (nourriture préservée puis biscuits) → aucun facteur de nourriture (MDG 14 l.166)', () => {
    // Avant le dernier repas de l'équipage, 108 rations mangées : il prend les 7 dernières préservées et 8 biscuits.
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [PRESERVEE]: 115, [BISCUITS]: 70 }), jauges: moralDeTest({ notes: ['nourriture-biscuits-de-mer'] }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    const v = get().vessel!;
    expect(quantitesDeCale(v.provisions)).toEqual({ [BISCUITS]: 59 });
    expect(moralDe(v).notes).toBeUndefined();
  });

  it('#1652 — les biscuits finis avant l’arrivée → « famine » seule, les deux facteurs s’excluent (MDG 14 l.166, l.179)', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [BISCUITS]: 100 }), jauges: moralDeTest({ notes: ['nourriture-biscuits-de-mer'] }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    const v = get().vessel!;
    expect(quantitesDeCale(v.provisions)).toEqual({});
    expect(moralDe(v).notes).toEqual(['famine']);
  });

  it('#4058 — frais pour tout l’effectif chaque jour → « nourriture-au-dessus-des-rations » (MDG 14 l.156)', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [FRAIS]: 130, [BISCUITS]: 50 }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    expect(moralDe(get().vessel).notes).toEqual(['nourriture-au-dessus-des-rations']);
  });

  it('#4058 — frais épuisé, dernier jour aux biscuits → « nourriture-biscuits-de-mer » remplace le facteur du frais (MDG 14 l.156, l.166)', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [FRAIS]: 30, [BISCUITS]: 100 }), jauges: moralDeTest({ notes: ['nourriture-au-dessus-des-rations'] }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    expect(moralDe(get().vessel).notes).toEqual(['nourriture-biscuits-de-mer']);
  });

  it('#4058 — dernier jour mêlé (frais puis préservée) → aucun facteur de nourriture (MDG 14 l.156)', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [FRAIS]: 100, [PRESERVEE]: 50 }), jauges: moralDeTest({ notes: ['nourriture-au-dessus-des-rations'] }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    expect(moralDe(get().vessel).notes).toBeUndefined();
  });

  describe('#4058 — le frais pourrit (règle `mer-vivres-frais-peremption-jours`, MDG 14 l.238)', () => {
    /** Les faits des vivres pourris jetés de la cale. */
    const pourris = () => get().journal.flatMap((e) => (e.sorte === 'fait' && e.source?.libelle === t('upkeep.sourceVivresPourris') ? [e.fait] : []));

    it('le voyage rapide ne mange pas un lot qui pourrit en route : l’équipage passe aux biscuits', () => {
      banc.recomposer(catalogueDuBanc({ 'mer-vivres-frais-peremption-jours': 3 }));
      // Frais embarqué la veille : pourri au 3e jour de la traversée (jour 2 depuis le départ).
      set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: [
        ...lotsDeCale({ [FRAIS]: 100 }, get().gameTime - 24 * 60), ...cale({ [BISCUITS]: 100 }),
      ] } });
      get().partirEnVoyage('r1', 'mer', { fast: true });
      driveFast();
      const v = get().vessel!;
      // 15 PNJ : 2 jours de frais (30), 5 jours de biscuits (75) ; 3 héros : 1 jour de frais (3), 6 de biscuits (18).
      expect(quantitesDeCale(v.provisions)).toEqual({ [BISCUITS]: 7 });
      expect(moralDe(v).notes).toEqual(['nourriture-biscuits-de-mer']);
    });

    it('en mer, le frais pourri sort de la cale au passage de l’horloge, journal à l’appui', () => {
      banc.recomposer(catalogueDuBanc({ 'mer-vivres-frais-peremption-jours': 3 }));
      set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [FRAIS]: 200, [PRESERVEE]: 10, [BISCUITS]: 10 }) } });
      get().partirEnVoyage('r1', 'mer', { fast: true });
      driveFast();
      // 3 jours de frais pour l'équipage (45) et 2 pour les héros (6), puis 10 préservées et 10 biscuits, le reste à court ;
      // au 3e jour, les 149 frais pourris partent.
      expect(quantitesDeCale(get().vessel!.provisions)).toEqual({});
      expect(pourris()).toEqual([expect.objectContaining({ genre: 'possession', cible: get().vessel!.uid, objet: expect.objectContaining({ trapping: FRAIS }), valeur: -149, total: 0 })]);
    });

    it('à quai, la durée suit la règle : posée à 1 jour, le frais de la veille est jeté, la préservée et les biscuits restent', () => {
      banc.recomposer(catalogueDuBanc({ 'mer-vivres-frais-peremption-jours': 1 }));
      set({ vessel: { ...get().vessel!, provisions: cale({ [FRAIS]: 12, [PRESERVEE]: 5, [BISCUITS]: 7 }) }, journal: [] });
      get().avancerLeTemps(24 * 60);
      expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [PRESERVEE]: 5, [BISCUITS]: 7 });
      expect(pourris()).toEqual([expect.objectContaining({ genre: 'possession', cible: get().vessel!.uid, objet: expect.objectContaining({ trapping: FRAIS }), valeur: -12, total: 0 })]);
    });
  });

  it('scorbut : une traversée de 40 jours aux biscuits teste chaque porteur au 30e jour, une fois, avant l’accostage (MDG 14 l.230 ; MDG 15 l.25 ; #4454)', () => {
    const debut = get().gameTime;
    const milles = 40 * millesDeCroisiere(mDeCroisiere({ vehicleId: get().vessel!.vehicleId }), get().catalogue);
    set({ worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: milles }] }, vessel: { ...get().vessel!, ...benign, provisions: cale({ [BISCUITS]: (15 + get().party.length) * 40 }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    expect(get().travelPlan!.sea!.fast!.days).toBe(40);
    driveFast();
    const joursDesTests: number[] = [];
    draineEtapes(get, 200, (etape) => {
      if (etape.kind !== 'mer-scorbut') return undefined;
      joursDesTests.push(dayIndex(get().gameTime) - dayIndex(debut));
      return 100;
    });
    expect(joursDesTests, 'un Test par rangée, tous au 30e jour').toEqual(Array(get().party.length + 1).fill(30));
    expect(get().vessel!.porteurDeLEquipage!.diseases!.map((d) => d.id), 'd100 100 : échec').toEqual(['scorbut']);
    expect(get().vessel!.porteurDeLEquipage!.regimeDeBord!.joursSansVivreFrais).toBe(40);
    expect(get().travelPlan).toBeNull();
    expect(get().pendingShoreLeave).toBeTruthy();
  });

  it('scorbut : des comptes décalés font arrêter la traversée au multiple de 30 de chaque porteur, jusqu’au jour de l’accostage (MDG 14 l.230 ; #4454)', () => {
    const debut = get().gameTime;
    const milles = 65 * millesDeCroisiere(mDeCroisiere({ vehicleId: get().vessel!.vehicleId }), get().catalogue);
    const [premier, ...autres] = get().party;
    set({
      party: [{ ...premier, regimeDeBord: { joursSansVivreFrais: 25, joursDeSoupe: 0 } }, ...autres],
      worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: milles }] },
      vessel: { ...get().vessel!, ...benign, porteurDeLEquipage: { regimeDeBord: { joursSansVivreFrais: 10, joursDeSoupe: 0 } }, provisions: cale({ [BISCUITS]: (15 + get().party.length) * 65 }) },
    });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    expect(get().travelPlan!.sea!.fast!.days).toBe(65);
    driveFast();
    const joursParPorteur: Record<string, number[]> = {};
    draineEtapes(get, 2000, (etape, rangee) => {
      if (etape.kind !== 'mer-scorbut') return undefined;
      (joursParPorteur[rangee!.id] ??= []).push(dayIndex(get().gameTime) - dayIndex(debut));
      return 1;
    });
    expect(joursParPorteur).toEqual({
      [premier.id]: [5, 35, 65],
      ...Object.fromEntries(autres.map((h) => [h.id, [30, 60]])),
      [WORLD_STEP_OWNER]: [20, 50],
    });
    expect(get().travelPlan).toBeNull();
  });

  it('scorbut : sans cale suivie, les héros mangent leurs biscuits portés et la traversée s’arrête à leur 30e jour (MDG 14 l.230 ; #4454 ; #4453)', () => {
    const debut = get().gameTime;
    const milles = 40 * millesDeCroisiere(mDeCroisiere({ vehicleId: get().vessel!.vehicleId }), get().catalogue);
    const biscuits = () => Array.from({ length: 40 }, () => itemFromTrappingById(BISCUITS, idsDeTest)!);
    set({ party: get().party.map((h) => ({ ...h, items: biscuits() })), worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: milles }] }, vessel: { ...get().vessel!, ...benign } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    const joursParPorteur: Record<string, number[]> = {};
    draineEtapes(get, 200, (etape, rangee) => {
      if (etape.kind !== 'mer-scorbut') return undefined;
      (joursParPorteur[rangee!.id] ??= []).push(dayIndex(get().gameTime) - dayIndex(debut));
      return 1;
    });
    expect(joursParPorteur).toEqual(Object.fromEntries(get().party.map((h) => [h.id, [30]])));
    expect(get().party.map((h) => rationCount(h))).toEqual(get().party.map(() => 0));
    expect(get().travelPlan).toBeNull();
  });

  describe('#4453 — à bord en mer, un Personnage mange à la cale (arbitrage 2026-11-22 ; MDG 14 l.238 ; LDB 18 l.342)', () => {
    const rations = (n: number) => Array.from({ length: n }, () => itemFromTrappingById('ration', idsDeTest)!);
    const sacs = () => get().party.map((h) => rationCount(h));
    const regimes = () => get().party.map((h) => h.regimeDeBord?.joursSansVivreFrais);

    /** Les Tests de scorbut joués, par rangée et jour depuis le départ : ratés par les héros (d100 100), réussis par
     *  l'équipage (d100 1), qui reste ainsi appelable si son compte repassait à un multiple. */
    let scorbuts: Record<string, number[]> = {};
    let debutDuVoyage = 0;
    const de: PoseDe = (e, rangee) => {
      if (e.kind === 'mer-scorbut') {
        (scorbuts[rangee!.id] ??= []).push(dayIndex(get().gameTime) - dayIndex(debutDuVoyage));
        return rangee!.id === WORLD_STEP_OWNER ? 1 : 100;
      }
      return e.kind.startsWith('equipage-') || e.kind === 'merExposition' ? 1 : undefined;
    };
    beforeEach(() => { scorbuts = {}; debutDuVoyage = get().gameTime; });

    /** Joue la traversée jour par jour comme le joueur, haltes comprises, jusqu'à l'accostage. */
    function jusquAuPort(): void {
      for (let i = 0; i < 3000 && get().travelPlan; i++) {
        if (get().battle) break;
        if (get().pendingCascade) avanceEtapeCascade(get, de);
        else if (get().pendingSeaActivities) get().fenetreValider('activitesEnMer');
        else if (get().pendingRest) get().fenetreValider('repos');
        else if (get().travelPlan!.interrupted) get().reprendreLeVoyage();
        else break;
        banc.reprendreTout();
      }
    }

    /** La traversée de `r1` dans la cadence donnée, jusqu'à l'accostage. */
    function traverser(cadence: 'rapide' | 'jourParJour'): void {
      if (cadence === 'rapide') {
        get().partirEnVoyage('r1', 'mer', { fast: true });
        driveFast();
        draineEtapes(get, 200, de);
      } else {
        get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
        jusquAuPort();
      }
      expect(get().travelPlan).toBeNull();
    }

    it('sac plein et cale pleine : le sac reste intact, la cale perd le besoin du jour de chaque héros', () => {
      set({ party: get().party.map((h) => ({ ...h, items: rations(5) })), vessel: { ...get().vessel!, ...benign, provisions: cale({ [BISCUITS]: 500 }) } });
      get().partirEnVoyage('r1', 'mer', { fast: true });
      driveFast();
      draineEtapes(get);
      expect(get().travelPlan).toBeNull();
      expect(sacs()).toEqual([5, 5, 5]);
      expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [BISCUITS]: 500 - 18 * 7 });
      const coque = get().vessel!.uid;
      const repas = get().journal.flatMap((e) => (e.sorte === 'fait' && e.source?.libelle === t('upkeep.sourceRepasALaCale') ? [e.fait] : []));
      expect(repas.length, 'un repas du groupe à la cale par jour').toBeGreaterThan(0);
      expect(repas, 'chaque repas sort 3 rations de la cale, sur la coque').toEqual(repas.map(() => expect.objectContaining({ genre: 'possession', cible: coque, valeur: -3 })));
      expect(repas[repas.length - 1]).toMatchObject({ total: 500 - 18 * 7 });
      expect(get().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'possession' && e.fait.cible !== coque), 'la cale nourrit : le sac ne dit rien').toEqual([]);
    });

    it('un vivre frais de la cale remet à zéro le compte des jours sans vivre frais', () => {
      banc.recomposer(catalogueDuBanc({ 'mer-vivres-frais-peremption-jours': 30 }));
      set({
        party: get().party.map((h) => ({ ...h, items: rations(5), regimeDeBord: { joursSansVivreFrais: 12, joursDeSoupe: 3 } })),
        vessel: { ...get().vessel!, ...benign, provisions: cale({ [FRAIS]: 500 }) },
      });
      get().partirEnVoyage('r1', 'mer', { fast: true });
      driveFast();
      draineEtapes(get);
      expect(regimes()).toEqual([0, 0, 0]);
      expect(sacs()).toEqual([5, 5, 5]);
    });

    it('cale vide en mer : la Faim s’installe, même sac plein', () => {
      set({ party: get().party.map((h) => ({ ...h, items: rations(10) })), vessel: { ...get().vessel!, ...benign, provisions: cale({}) } });
      get().partirEnVoyage('r1', 'mer', { fast: true });
      driveFast();
      draineEtapes(get, 200, (etape) => (etape.kind === 'faim' ? 1 : undefined));
      expect(get().travelPlan).toBeNull();
      expect(sacs()).toEqual([10, 10, 10]);
      expect(get().party.map((h) => h.hunger?.days)).toEqual([7, 7, 7]);
    });

    it('à terre, le navire à quai : le héros mange son sac, la cale ne bouge pas', () => {
      set({ party: get().party.map((h) => ({ ...h, items: rations(2) })), vessel: { ...get().vessel!, provisions: cale({ [BISCUITS]: 50 }) } });
      get().avancerLeTemps(MINUTES_PER_DAY);
      expect(sacs()).toEqual([1, 1, 1]);
      expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [BISCUITS]: 50 });
      const vivres = objetPossede(rations(1)[0]);
      expect(get().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'possession'), 'chaque héros dit la ration qu’il prend à son sac').toEqual(
        get().party.map((h) => entreeDeFait(h, faitDePossession(h, vivres, -1), { entite: { kind: 'regle', id: 'faim-et-soif' } })),
      );
    });

    it('à terre après une arrivée tonneaux à sec : l’eau du pays désaltère, aucune Soif (LDB 18 l.340)', () => {
      set({ party: get().party.map((h) => ({ ...h, items: rations(2) })), vessel: { ...get().vessel!, waterLitres: 0 } });
      get().avancerLeTemps(MINUTES_PER_DAY);
      expect(get().party.map((h) => h.thirst)).toEqual([undefined, undefined, undefined]);
    });

    it('jour par jour, le jour d’arrivée se mange à la cale, avant l’accostage', () => {
      set({
        party: get().party.map((h) => ({ ...h, items: rations(5) })),
        worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: 1 }] },
        vessel: { ...get().vessel!, ...benign, daysToEvent: 99, provisions: cale({ [BISCUITS]: 100 }) },
      });
      get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
      jusquAuPort();
      expect(get().travelPlan).toBeNull();
      expect(get().pendingShoreLeave).toBeTruthy();
      expect(get().lastUpkeepDay).toBe(1);
      expect(sacs()).toEqual([5, 5, 5]);
      expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [BISCUITS]: 100 - 18 });
    });

    // 54 frais : l'équipage (15) en mange les jours 0 à 2, les héros (3) les jours 1 à 3, le soir pour l'un, après minuit
    // pour les autres ; ensuite les biscuits. Sur N jours, chacun compte N − 3 jours sans frais, quelle que soit la cadence.
    it.each(['rapide', 'jourParJour'] as const)('la cadence (%s) ne change ni le vivre mangé ni le compte des jours sans frais', (cadence) => {
      banc.recomposer(catalogueDuBanc({ 'mer-vivres-frais-peremption-jours': 30 }));
      const debut = get().gameTime;
      set({
        party: get().party.map((h) => ({ ...h, items: rations(5), regimeDeBord: { joursSansVivreFrais: 0, joursDeSoupe: 0 } })),
        vessel: { ...get().vessel!, ...benign, daysToEvent: 99, porteurDeLEquipage: { regimeDeBord: { joursSansVivreFrais: 0, joursDeSoupe: 0 } }, provisions: cale({ [FRAIS]: 54, [BISCUITS]: 500 }) },
      });
      traverser(cadence);
      const jours = dayIndex(get().gameTime) - dayIndex(debut);
      expect(jours).toBeGreaterThan(3);
      expect(regimes()).toEqual([jours - 3, jours - 3, jours - 3]);
      expect(get().vessel!.porteurDeLEquipage!.regimeDeBord!.joursSansVivreFrais).toBe(jours - 3);
      expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [BISCUITS]: 500 - (18 * jours - 54) });
      expect(sacs()).toEqual([5, 5, 5]);
      expect(scorbuts).toEqual({});
    });

    // Une journée aux biscuits, chaque porteur à 29 jours sans frais : l'équipage atteint 30 au repas du soir, les héros
    // au repas du jour d'arrivée ; chacun fait son Test une fois, ce jour-là, avant l'accostage. MDG 14 l.230
    it.each(['rapide', 'jourParJour'] as const)('la cadence (%s) ne change pas le Test de scorbut du jour d’arrivée, ni n’en double un', (cadence) => {
      const mois = { joursSansVivreFrais: 29, joursDeSoupe: 0 };
      set({
        party: get().party.map((h) => ({ ...h, regimeDeBord: mois })),
        worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: 1 }] },
        vessel: { ...get().vessel!, ...benign, daysToEvent: 99, porteurDeLEquipage: { regimeDeBord: mois }, provisions: cale({ [BISCUITS]: 100 }) },
      });
      traverser(cadence);
      expect(dayIndex(get().gameTime) - dayIndex(debutDuVoyage)).toBe(1);
      expect(scorbuts).toEqual(Object.fromEntries([...get().party.map((h) => [h.id, [1]]), [WORLD_STEP_OWNER, [cadence === 'rapide' ? 1 : 0]]]));
      expect(get().party.map((h) => (h.diseases ?? []).some((d) => d.id === 'scorbut'))).toEqual([true, true, true]);
      expect((get().vessel!.porteurDeLEquipage!.diseases ?? []).some((d) => d.id === 'scorbut')).toBe(false);
      expect(get().pendingShoreLeave).toBeTruthy();
    });

    // CRB 038 l.92. L'agonie du PNJ d'une autre scène n'empêche pas l'appareillage.
    it('en mer détaillée 5e, les Rounds de la fiche gardée précèdent la récupération à bord', () => {
      banc.recomposer(composer(livreDe(get().catalogue), { coeur: '5e', regles: { 'maladie-mode': 'off' } }));
      const fiche = combattantDeTest({
        id: 'agonisant', kind: 'pnj', progression: '5e', fate: 0, wounds: blessuresDeBase(12, 5),
        criticalWounds: 4, roundsAvantMortParCritiques: 2, conditions: [{ id: COND.inconscient, value: 1 }],
      });
      const h = get().party[0];
      h.wounds.current = h.wounds.max - 1;
      get().party.forEach(feedFromMeal);
      set({
        gameTime: 22 * 60, vessel: { ...get().vessel!, ...benign, daysToEvent: 99 },
        fichesDesPnj: [{ sceneId: 'ailleurs', fiche }],
      });
      get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
      const heures: number[] = [];
      draineEtapes(get, 100, (etape, ligne) => {
        if (etape.kind !== 'recuperation') return de(etape, ligne);
        // #5350. Une mort hors scène retire le PNJ du registre des fiches vivantes.
        expect(get().sceneInstances.ailleurs?.removedEntityIds).toContain(fiche.id);
        expect(get().fichesDesPnj.some((g) => g.fiche.id === fiche.id)).toBe(false);
        if (ligne?.id === h.id) heures.push(get().gameTime);
        return 1;
      });
      expect(heures).toEqual([MINUTES_PER_DAY]);
      expect(get().pendingRest?.travelHalt).toBe(true);
    });

    // CRB 038 l.13. La halte à venir n’est pas le repos du jour passé en mer.
    it.each(['halte de jour', 'halte après minuit', 'accostage'])('5e jour par jour, le voyage joue les seuls minuits franchis avant la suite (%s)', (issue) => {
      banc.recomposer(composer(livreDe(get().catalogue), { coeur: '5e', regles: { 'maladie-mode': 'off' } }));
      const depart = (issue === 'halte après minuit' ? 22 : 8) * 60;
      const arrivee = issue === 'accostage';
      const minuit = issue !== 'halte de jour';
      const h = get().party[0];
      h.wounds.current = h.wounds.max - 1;
      get().party.forEach(feedFromMeal);
      set({
        gameTime: depart, vessel: { ...get().vessel!, ...benign, daysToEvent: 99 },
        worldMap: arrivee ? { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: 1 }] } : carteDeMer,
      });
      get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
      const heures: number[] = [];
      draineEtapes(get, 100, (etape, ligne) => {
        if (etape.kind !== 'recuperation') return de(etape, ligne);
        if (ligne?.id === h.id) heures.push(get().gameTime);
        return 1;
      });
      expect(heures).toEqual(minuit ? [MINUTES_PER_DAY] : []);
      expect(get().lastUpkeepDay).toBe(minuit ? 1 : 0);
      expect(get().gameTime).toBe((minuit ? MINUTES_PER_DAY : 0) + (arrivee ? depart : duskMinute(get().catalogue)));
      if (arrivee) expect(get().pendingShoreLeave).toBeTruthy();
      else expect(get().pendingRest?.travelHalt).toBe(true);
    });

    it('jour par jour, un départ de nuit ne joue pas l’entretien en route : la halte le joue, soins du soignant compris (LDB 09 ; #4453)', () => {
      const [malade, soignant, ...autres] = get().party;
      const maladie = contractDisease('pneumonie', { incubation: 'instant', duration: enJours(40) })!;
      const reste = maladie.minutesLeft;
      set({
        gameTime: 22 * 60,
        party: [{ ...malade, diseases: [maladie] }, { ...soignant, skills: [...(soignant.skills ?? []), { id: 'guerison', advances: 10, characteristic: 'intelligence' }] }, ...autres] as never,
        vessel: { ...get().vessel!, ...benign, daysToEvent: 99 },
      });
      get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
      for (let i = 0; i < 200 && !get().pendingRest; i++) {
        if (!get().pendingCascade) break;
        avanceEtapeCascade(get, de);
      }
      expect(get().pendingRest, 'la halte du premier crépuscule').toBeTruthy();
      expect(dayIndex(get().gameTime), 'minuit passé en route').toBe(1);
      expect(get().lastUpkeepDay, 'aucun entretien en route').toBe(0);
      get().fenetreValider('repos');
      expect(get().lastUpkeepDay).toBe(2);
      expect(get().party[0].diseases![0].minutesLeft, 'le temps écoulé, et deux jours soignés').toBe(reste - (get().gameTime - 22 * 60) - 2 * MINUTES_PER_DAY);
    });
  });

  it('palier DÉSASTREUX (Humeur de Manann effondrée) : équipage manquant, cargaison perdue, coque meurtrie, 3 Critiques', () => {
    set({ vessel: {
      ...get().vessel!, jauges: { 'humeur-de-manann': { score: -1000 } }, // dizaine −100 → résultat ≤ 0 quel que soit le d10/DR
      wounds: { current: 50, max: 50 }, cargo: [{ uid: 'lot-2', cargoId: 'bois-mer', enc: 100, basePriceGold: 1 }], criticals: [],
    } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    setDesFixes(true);
    draineEtapes(get, 200, poseDuCritiqueDeNavire({ localisation: 30 }));
    const v = get().vessel!;
    expect(nombreDInscrits(v)).toBe(15 - 8); // l.33 : 50 % de 15 inscrits, 7,5 arrondi
    expect(v.cargo![0].enc).toBe(25); // l.33 : 75 % de 100 Enc
    expect(v.wounds!.current).toBe(13); // l.33 : 75 % de 50 Blessures, 37,5 arrondi à l'inférieur
    expect(v.criticals!.length).toBe(3); // l.33
  });

  it('palier PARFAIT (Humeur de Manann au zénith) : aucune conséquence négative', () => {
    set({ vessel: {
      ...get().vessel!, jauges: { 'humeur-de-manann': { score: 1000 } }, // dizaine +100 → résultat ≥ 10 → Voyage parfait
      wounds: { current: 50, max: 50 }, cargo: [{ uid: 'lot-3', cargoId: 'bois-mer', enc: 100, basePriceGold: 1 }], criticals: [],
    } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    const v = get().vessel!;
    expect(nombreDInscrits(v)).toBe(15);
    expect(v.cargo![0].enc).toBe(100);
    expect(v.wounds!.current).toBe(50);
    expect(v.criticals!.length).toBe(0);
  });
});

describe('Traversée rapide × embuscade ANCRÉE (#212) : interruption puis reprise en rapide', () => {
  const abordageMap: WorldMap = {
    id: 'm', label: 'Mer des Griffes',
    places: [
      { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
      { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' }, port: { taille: 3, richesse: 3, production: ['bois-mer'] } },
    ],
    routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est', ambush: { scene: { id: 'ls-abordage' }, encounter: 'enc-abordage', at: 0.5 } }],
  };
  function portScene(id: string, nom: string): Scene { const s = emptyScene('scene-test', 2, 2); s.id = id; s.label = nom; return s; }
  function abordageScene(): Scene {
    const s = emptyScene('scene-test', 10, 10); s.id = 'ls-abordage'; s.label = 'Abordage';
    return avecRencontres(s, [{
      id: 'enc-abordage',
      enemies: [{ statblock: { type: 'statblock', label: 'Écumeur', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, B: 8 } }, pos: { x: 5, y: 5 } }],
    }]);
  }
  beforeEach(() => {
    seedBattleRng(1);
    set({
      party: troisHeros(), battle: null, travelPlan: null, travelRecap: null,
      pendingRest: null, pendingCascade: null, suspendedCascades: [], gameTime: 8 * 60, lastUpkeepDay: 0,
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ roleId: 'mousse', count: 15 }] }, journal: [],
    } as never);
    get().chargerLeProjet({ scenes: [portScene('port-a', 'Port A'), portScene('port-b', 'Port B'), abordageScene()], entryId: 'port-a', worldMap: abordageMap, projet: null });
    set({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ roleId: 'mousse', count: 15 }] } } as never);
  });

  it('l’abordage ancré INTERROMPT le voyage rapide (cascade `purpose:test` suspendue) ; après le combat, la traversée se finit en rapide', () => {
    get().partirEnVoyage('r1', 'mer', { fast: true });
    const p = get().pendingCascade!;
    expect(p.participants[p.cursor]?.kind).toBe('equipage-voyage-rapide');
    lesDesA(9, 1, () => {
      stepCascade(); // la Rude épreuve
      stepCascade(); // le palier → embuscade ancrée → lancerLeCombat
    });
    expect(get().battle).toBeTruthy(); // abordage ouvert par la couture partagée (#212)
    expect(get().scene!.id).toBe('ls-abordage');
    expect(get().travelPlan!.sea!.ambushFired).toBe(true);
    expect(get().travelPlan!.interrupted).toBe(true);
    expect(get().travelPlan!.sea!.fast!.pendingFinalize).toBe(true); // le palier reste à appliquer
    // Timing (docs/plans/…) : à l'interruption, seule la narration d'embuscade part — le texte du palier
    // (la fiche `seaFastVoyage`) ne doit PAS précéder son application (l'écran de combat le démentirait).
    expect(get().journal.filter((e) => e.sorte === 'jalon'), 'C10b (#7051)').toEqual([
      entreeDeJalon({ flux: 'voyage', moment: 'depart', vers: { id: lieuDeTest('B'), nom: 'Erengrad' }, distance: { valeur: 550, unite: 'milles' }, moyen: { navire: { id: 'navire-1', nom: 'Cogue' }, eaux: 'mer', jours: 7 } }),
      entreeDeJalon({ flux: 'voyage', moment: 'interruption', vers: { id: lieuDeTest('B'), nom: 'Erengrad' }, rapide: true }),
    ]);
    expect(get().journal.some((e) => e.sorte === 'donnee' && e.cible.category === 'seaFastVoyage')).toBe(false);
    // Combat gagné → reprise : la traversée s’achève en rapide (arrivée), sans rejouer l’embuscade.
    set({ battle: null });
    get().reprendreLeVoyage();
    expect(get().pendingCascade?.purpose).toBe('seaHealth');
    expect(get().pendingShoreLeave).toBeNull();
    draineEtapes(get);
    expect(get().travelPlan).toBeNull();
    expect(get().pendingShoreLeave).toBeTruthy();
    expect(get().journal.filter((e) => e.sorte === 'donnee' && e.cible.category === 'seaFastVoyage')).toHaveLength(1);
  });

  it.each([0, 23])('rapide interrompu : les 121 min contagieuses commencent à H+%i, après l’abordage', (heuresAvantSymptomes) => {
    const rng = makeRNG(3);
    const verole = maladieAuxDes('verole-urticante', rng, heuresAvantSymptomes === 0
      ? { incubation: 'instant', duration: enJours(1) }
      : { incubation: enJours(1), duration: enJours(121 / MINUTES_PER_DAY) })!;
    const equipage = { id: WORLD_STEP_OWNER, label: t('crew.lEquipage'), kind: 'heros' as const, diseases: [verole] };
    ecouler(equipage, MINUTES_PER_DAY - (heuresAvantSymptomes * 60 || 121), auxDes(rng));
    delete verole.vecueJusqua;
    set({
      // Personne ne soigne à bord : LDB 09 l.265.
      party: get().party.map((h) => ({ ...h, skills: (h.skills ?? []).filter((s) => s.id !== 'guerison') })),
      vessel: { ...get().vessel!, jauges: { 'humeur-de-manann': { score: 1000 } }, porteurDeLEquipage: { diseases: equipage.diseases } },
    });
    const avant = get().gameTime;
    const contamines = () => get().party.filter((h) => h.diseases?.some((d) => d.id === verole.id)).map((h) => h.id).sort();
    const pjs = get().party.map((h) => h.id).sort();
    let auPort: string[] | undefined;
    const fermer = banc.subscribe((etat) => {
      if (etat.pendingShoreLeave && auPort === undefined) auPort = contamines();
    });
    try {
      get().partirEnVoyage('r1', 'mer', { fast: true, cadence: 'jourParJour' });
      const jours = get().travelPlan!.sea!.fast!.days;
      stepCascade();
      expect(get().battle).toBeTruthy();
      expect(get().gameTime).toBe(avant);
      expect(contamines()).toEqual([]);

      set({ battle: null });
      get().reprendreLeVoyage();
      const parPorteur = new Map<string, number>();
      const heuresDesBandes = new Map<string, number>();
      const etapes = draineEtapes(get, 100, (etape, rangee) => {
        if (etape.kind !== 'contagion' || !rangee) return undefined;
        heuresDesBandes.set(etape.id, get().gameTime - avant);
        const tentatives = (parPorteur.get(rangee.id) ?? 0) + 1;
        parPorteur.set(rangee.id, tentatives);
        return tentatives === 3 ? 100 : 1;
      });
      const bandes = etapes.filter((etape) => etape.kind === 'contagion');
      expect(get().gameTime - avant).toBe(jours * MINUTES_PER_DAY);
      expect(get().travelPlan).toBeNull();
      expect(bandes).toHaveLength(3);
      expect([...heuresDesBandes.values()]).toEqual([0, 60, 120].map((minute) => minute + heuresAvantSymptomes * 60));
      expect([...parPorteur].sort()).toEqual(pjs.map((id) => [id, 3]));
      expect(auPort).toEqual(pjs);
      expect(get().party.some((pj) => contagiousDiseases(pj).some((maladie) => maladie.id === verole.id))).toBe(true);
      expect(get().vessel!.porteurDeLEquipage?.diseases).toBeUndefined();
      const sauve = lireSave(JSON.stringify(snapshotSave(get(), '2026-11-19T00:00:00Z')), null);
      if (typeof sauve === 'string') throw new Error(sauve);
      expect(chargerLaSave(sauve).etat.vessel?.porteurDeLEquipage?.maladiesSurvecues).toEqual([verole.id]);
      get().reprendreLeVoyage();
      expect(get().gameTime - avant).toBe(jours * MINUTES_PER_DAY);
      expect(contamines()).toEqual(pjs);
      const effectif = shipboardSouls(get()).crew;
      expect(effectif).toBeGreaterThan(0);
      applyVesselCrewLoss(get, set, effectif, { postes: postesPerdus(get(), effectif) }, 'perte');
      expect(get().vessel!.porteurDeLEquipage).toBeUndefined();
    } finally {
      fermer();
    }
  });
});

describe('Cogue pirate (#327 A5.3) — l’op `navireHostile` PRÉSENTE les 3 choix (couture RÉELLE, re-recette)', () => {
  beforeEach(freshState);

  /** Nomme l’événement de bord `cogue-pirate` d’avance et déroule la résolution RÉELLE du jour
   *  (`runSeaDay` → étape d’événement de bord → op `navireHostile` → `openPirateHail`) — PAS un step
   *  fabriqué : on vérifie que la COUTURE présente bien la cascade de choix (le lot D ne testait que les
   *  appliers, sur un step monté à la main → il passait alors que le joueur ne voyait rien). */
  function forceHail(id = 'cogue-pirate') {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: id } } });
    runSeaDay(get, set);
  }

  it('Langskip skaeling : aucune extorsion (MDG 15 l.142) — fuir ou combattre, jamais se soumettre', () => {
    forceHail('langskip-skaeling');
    const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect(cur.kind).toBe('merPiratesSommation');
    expect(cur.options?.map((o) => o.key)).toEqual(['fuir', 'combattre']);
  });

  it.each([
    ['escaped', 10_000],
    ['caught', -10_000],
  ] as const)('C15 — la Poursuite en mer s’ouvre à mi-Distance de l’évasion, puis se clôt `%s` (#7051)', (issue, distance) => {
    forceHail();
    const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', 'fuir', cur.id);
    get().jetValider('cascade');
    const plan = get().travelPlan!;
    const crise = plan.sea!.crisis!;
    if (crise.kind !== 'poursuite') throw new Error('la fuite pose la Poursuite');
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, crisis: { ...crise, distance } } } });
    draineCascade(get);
    const jalons = (entrees: readonly EntreeDuJournal[] | undefined) => (entrees ?? []).filter((e) => e.sorte === 'jalon');
    const ouverture = entreeDeJalon({ flux: 'poursuite', moment: 'ouverture', enMer: true, distance: crise.escapeAt / 2, evasion: crise.escapeAt });
    const cloture = entreeDeJalon({ flux: 'poursuite', moment: 'cloture', enMer: true, issue });
    // Rattrapé, l'abordage interrompt le jour : la clôture reste aux lignes du bord, que le récit du jour clôt.
    expect({ journal: jalons(get().journal), bord: jalons(get().travelPlan?.sea?.lines), abordage: !!get().battle }).toEqual(issue === 'escaped'
      ? { journal: [ouverture, cloture], bord: [], abordage: false }
      : { journal: [ouverture], bord: [ouverture, cloture], abordage: true });
  });

  it('la Poursuite se joue au M de conception du navire hostile (Cogue : voile M 5, MDG 12)', () => {
    forceHail();
    const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', 'fuir', cur.id);
    get().jetValider('cascade');
    const crise = get().travelPlan!.sea!.crisis;
    expect(crise?.kind === 'poursuite' && crise.foeM).toBe(5);
  });

  it('runSeaDay ouvre la cascade de CHOIX (fuir/combattre/soumettre) — AUCUNE auto-résolution silencieuse', () => {
    forceHail();
    const p = get().pendingCascade;
    expect(p).toBeTruthy();
    const cur = p!.participants[p!.cursor];
    expect(cur.kind).toBe('merPiratesSommation');
    expect(cur.options?.map((o) => o.key)).toEqual(['fuir', 'combattre', 'soumettre']); // les 3 choix présentés
    // Rien de tranché AVANT le choix : ni fuite (Poursuite), ni pillage — le joueur décide.
    expect(get().travelPlan!.sea!.crisis).toBeFalsy();
    expect(get().journal.some((l) => texteRedige(l).includes('prend la fuite'))).toBe(false);
  });

  it('branche PRÉSENTÉE « fuir » (défaut) → Poursuite (mute la crise, aucune perte silencieuse)', () => {
    forceHail();
    const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', 'fuir', cur.id);
    get().jetValider('cascade');
    expect(get().travelPlan!.sea!.crisis?.kind).toBe('poursuite');
  });

  // MDG 13 l.354 ; MDG 14 l.55 ; #383 ; #4148
  it.each([
    { equipage: 'compétent', sansCompetence: false },
    { equipage: 'SANS compétence navale (étape du monde, plancher de Manque de bras)', sansCompetence: true },
  ])('après « fuir », équipage $equipage : la manche de Poursuite se joue le jour de la sommation, après elle', ({ sansCompetence }) => {
    if (sansCompetence) set({ party: get().party.map((h) => ({ ...h, skills: [] })) });
    forceHail();
    expect(get().suspendedCascades.map((c) => c.purpose), 'la sommation s’ouvre sous le jour en vol').toEqual(['travelDay']);
    const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', 'fuir', cur.id);
    get().jetValider('cascade'); // ferme la sommation → `reprendreLaPile` rend le jour, sans `setTimeout`
    draineCascade(get);
    const crise = get().travelPlan!.sea!.crisis;
    if (crise?.kind !== 'poursuite') throw new Error('la fuite pose la Poursuite');
    const journal = get().journal;
    const sommation = journal.findIndex((e) => e.sorte === 'jalon' && e.jalon.flux === 'poursuite');
    expect(get().journal[sommation], 'la Poursuite s’ouvre à mi-Distance de l’évasion').toEqual(entreeDeJalon({ flux: 'poursuite', moment: 'ouverture', enMer: true, distance: crise.escapeAt / 2, evasion: crise.escapeAt }));
    const manches = journal.flatMap((e, k) => (estMancheEnMer(e) ? [k] : []));
    expect(sommation, 'la sommation est au journal du jour').toBeGreaterThanOrEqual(0);
    expect(manches, 'une manche de Poursuite, dans le jour de la sommation').toHaveLength(1);
    expect(manches[0], 'la manche suit la sommation').toBeGreaterThan(sommation);
    expect(journal[manches[0]], 'la manche dit la variation de la Distance de la crise depuis la sommation').toEqual({
      sorte: 'compte', compte: { flux: 'poursuite', quoi: 'manche', enMer: true, ecart: crise.distance - crise.escapeAt / 2 },
    });
    expect(journal.filter(estLaMeteo), 'le jour n’est bâti qu’une fois').toHaveLength(1);
    expect(get().travelPlan!.sea!.daysAtSea).toBe(1);
    expect(get().pendingRest, 'le jour se dénoue sur la halte').toBeTruthy();
  });

  it('branche PRÉSENTÉE « soumettre » → pillage (100 %) puis choix du tribut (étape insérée)', () => {
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot-4', cargoId: 'vin', enc: 30, basePriceGold: 2 }] } } as never);
    forceHail();
    const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', 'soumettre', cur.id);
    get().jetValider('cascade');
    expect(get().vessel!.cargo!.reduce((n, l) => n + l.enc, 0)).toBe(0); // cale vidée (pirate-pillage-pct 100 %)
    const p2 = get().pendingCascade;
    expect(p2?.participants.some((s) => s.kind === 'merPiratesTribut')).toBe(true); // choix du tribut offert
  });

  /** Livre un marin au tribut de Stromfels par la sommation réelle (« soumettre », puis « livrer ») ; rend les faits
   *  d'équipage et de jauge que le tribut dit. */
  function livrerUnMarin(): FaitApplique[] {
    forceHail();
    const sommation = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    get().jetRegler('cascade', 'choix', 'soumettre', sommation.id);
    get().jetValider('cascade');
    const tribut = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect(tribut.kind).toBe('merPiratesTribut');
    const avant = get().journal.length;
    get().jetRegler('cascade', 'choix', 'livrer', tribut.id);
    get().jetValider('cascade');
    draineCascade(get);
    set({ pendingRest: null });
    return faitsDe(get().journal.slice(avant)).filter((f) => f.genre === 'equipage' || f.genre === 'jauge');
  }

  it('« livrer » : UN fait d’équipage, sans jet de Moral ; le déplaisir de Manann joue au seul recalcul qui suit, une fois pour deux tributs (MDG 14 l.143, l.170)', () => {
    const tribut = livrerUnMarin();
    const coque = navireVise(get())!.coque;
    expect(tribut).toEqual([{ genre: 'equipage', cible: coque.id, camp: 'groupe', raison: 'tribut', valeur: -1, effectif: get().party.length + 14, nominal: 15 }]); // héros et inscrits restants, sur 15 places (MDG 12 l.21-37)
    expect(moralDe(get().vessel)).toEqual(moralDe({ jauges: moralDeTest({ notes: ['deplaisir-de-manann'] }) }));
    livrerUnMarin();
    expect(moralDe(get().vessel).notes, 'deux tributs la même semaine').toEqual(['deplaisir-de-manann']);
    const semaine = (vessel: CampaignVessel, w: number) => resolveVesselWeek(vessel, [], null, w * minutesParSemaine(get().catalogue), [], get().catalogue);
    const facteurs = ({ recalcul }: ReturnType<typeof semaine>) => recalcul.dus.map((f) => f.id);
    const suivante = semaine(get().vessel!, 1);
    expect(facteurs(suivante), 'un seul jet au recalcul').toEqual(['deplaisir-de-manann']);
    expect(moralDe(suivante.vessel)).not.toHaveProperty('notes');
    expect(facteurs(semaine(suivante.vessel, 2)), 'la troisième semaine ne le rejoue pas').toEqual([]);
  });

  it('« livrer », règle `mer-moral-deplaisir-de-manann-au-tribut` désactivée : le tribut ne suscite aucun facteur', () => {
    poserLaRegle('mer-moral-deplaisir-de-manann-au-tribut', false);
    expect(livrerUnMarin().map((f) => f.genre)).toEqual(['equipage']);
    expect(moralDe(get().vessel)).not.toHaveProperty('notes');
  });
});

/** Joue la journée étape par étape JUSQU'À ce que l'étape d'événement de bord soit tirée et validée, et la rend : un
 *  tirage de MONDE que le siège ne fixe pas n'est pas un vrai choix, la journée le passe d'elle-même (#3534). Le
 *  `RecapEvent` du jour vit dans `travelPlan.evenements` tant que le jour n'est pas CLOS (la clôture le déplace dans
 *  `travelPlan.log`, cf. le bloc « Clôture du jour de mer » ci-dessous). */
function evenementDeBordTire(max = 40): CascadeStep {
  const tire = () => get().pendingCascade?.participants.find((s) => s.kind === 'mer-evenement-de-bord' && s.committed);
  for (let i = 0; i < max && get().pendingCascade && !tire(); i++) avanceEtapeCascade(get);
  const etape = tire();
  if (!etape) throw new Error('la journée s’est close sans montrer l’événement de bord tiré');
  return etape;
}

describe('Événement de bord RACONTÉ → carte-parchemin (#371 LOT 4, non couvert avant #383)', () => {
  beforeEach(freshState);

  it('un événement de bord FORCÉ (`forcedEventId` + `runSeaDay`) : sa source, son titre et son texte VERBATIM (`sea-events.json`), le dé de sa table, sans jet', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'calme-plat' } } });
    runSeaDay(get, set);
    const def = seaBoardEventById('calme-plat', get().catalogue)!;
    expect(voyageEnVue(get())!.evenements).toEqual([{
      source: { table: SEA_BOARD_EVENT_TABLE, id: 'calme-plat' }, title: def.label, text: def.desc, de: { n: 1, sides: 100 },
    }]);
  });

  /** CONTRAT (#1426) : l'événement de bord est une ÉTAPE À TABLE du canal de cascade (`mer-evenement-de-bord`, dé de
   *  MONDE) ; le `RecapEvent` naît quand l'étape est DRAINÉE. L'Humeur de Manann décale le dé (MDG 15 l.85). */
  it('un événement de bord TIRÉ sous l’Humeur de Manann : sa source (table, rangée), le dé naturel et le dé effectif, le dé de sa table', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 1, jauges: { 'humeur-de-manann': { score: -10 } } }, travelPlan: plan });
    imposerLesD100(70);
    runSeaDay(get, set);
    const etape = evenementDeBordTire();
    expect(etape.worldOwner, 'dé de MONDE : aucun acteur ne le porte').toBe(true);
    const def = seaBoardEventById('navigation-ordinaire', get().catalogue)!;
    expect(voyageEnVue(get())!.evenements, 'servi à l’hôte par le champ du trajet pendant le jour').toEqual([{
      source: { table: SEA_BOARD_EVENT_TABLE, id: 'navigation-ordinaire' }, title: def.label, text: def.desc,
      jet: { naturel: 70, effectif: 60 }, de: { n: 1, sides: 100 },
    }]);
  });

  it('un événement dû ne fixe pas le prochain délai du navire acquis en cours de journée', () => {
    const ancien = { ...get().vessel!, uid: 'navire-initial', daysToEvent: 1 };
    const route = {
      ...carteDeMer.routes[0],
      perils: [{ label: 'Un nouveau navire', chancePct: 100, effects: [{ type: 'setVessel' as const, navire: { id: 'cogue' } }] }],
    };
    set({ worldMap: { ...carteDeMer, routes: [route] }, vessel: ancien });
    get().partirEnVoyage(route.id, 'mer', { cadence: 'jourParJour' });
    expect(get().vessel!.daysToEvent).toBe(0);
    expect(avanceEtapeCascade(get, () => 1)).toBe('perilDeScene');
    expect(get().vessel!.uid).not.toBe(ancien.uid);
    expect(evenementDeBordTire().table?.result).toBeDefined();
    expect(get().vessel!.daysToEvent).toBeUndefined();
  });

  it('l’étape d’événement de bord tire au `die` de la table en donnée, jamais à un dé recopié (MDG 15 l.134 ; #1667)', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    const { catalogue } = get();
    const document = catalogue['sea-events.json'];
    banc.recomposer(catalogueDeTest({
      ...livreDe(catalogue),
      'sea-events.json': { ...document, boardEvents: { ...document.boardEvents, die: { n: 1, sides: 10 } } },
    }));
    set({ vessel: { ...get().vessel!, daysToEvent: 1 }, travelPlan: plan });
    runSeaDay(get, set);
    const etape = get().pendingCascade!.participants.find((s) => s.kind === 'mer-evenement-de-bord')!;
    expect(formatDice(tableSpec(etape.table!))).toBe('1d10');
  });

  /** L'Humeur de Manann DÉCALE le d100 de l'événement (MDG 15 l.85) : elle est le `mod` de la table
   *  d'étape, versé par `liveTableDecl` au rang du tirage. */
  it('l’Humeur de Manann du navire est le `mod` de la table d’événement de bord', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, jauges: { 'humeur-de-manann': { score: -40 } } } });
    set({ vessel: { ...get().vessel!, daysToEvent: 1 }, travelPlan: plan });
    runSeaDay(get, set);
    const etape = evenementDeBordTire();
    expect(etape.table!.mod).toBe(-40);
    expect(etape.table!.result!.die).toBe(etape.table!.result!.roll - 40); // le dé EFFECTIF est décalé
  });

  /** La FOURCHETTE 48-80 de la table (`sea-events.json`) rend « Navigation ordinaire », rangée narrative
   *  (MDG 15 l.160) — mesurée par la table du jour. */
  it('dé posé à 60 (Humeur neutre) → l’entrée « Navigation ordinaire », et la journée ne raconte aucun incident', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 1 }, travelPlan: plan });
    imposerLesD100(60);
    runSeaDay(get, set);
    const tiree = evenementDeBordTire().table!.result!;
    expect(tiree.die).toBe(60);
    expect(tiree.id).toBe('navigation-ordinaire');
    const rangee = seaBoardEventById(tiree.id, get().catalogue)!;
    expect(rangee.consequence).toBeUndefined();
  });

  /** UNE voix par événement, avant sa conséquence (MDG 15 l.134) : l'événement se désigne au journal par sa prose de
   *  donnée, écrit avant ce que sa conséquence écrit, et la rangée validée le GARDE en `outcome`.
   *  MUTATION : l'entrée écrite après `resolveBoardEvent`, ou `dejaDites` omis (`noyau/seaVoyageFlow.ts`) — rouge. */
  it('l’événement de bord ne s’écrit QU’UNE fois au journal, AVANT sa conséquence, et la rangée validée le GARDE', () => {
    poserLesEvenementsDeBord([{
      id: 'grain-fixture', label: 'Grain (fixture)', min: 1, max: 100, desc: 'Grain (fixture) : le pont ruisselle.',
      consequence: { kind: 'effet', effet: { type: 'journal', desc: 'Les écoutilles sont closes (fixture).' } },
      source: { book: 'mer-des-griffes', page: 131 },
    }]);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 1 }, travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'grain-fixture' } } });
    const entrees = capterLesEntrees(banc);
    runSeaDay(get, set);
    const etape = evenementDeBordTire();
    const evenement = entreeDeDonnee({ category: 'seaBoardEvents', id: 'grain-fixture' }, { nature: 'prose' });
    expect(entrees.filter((e) => (e.sorte === 'donnee' && e.cible.category === 'seaBoardEvents') || e.sorte === 'narration'))
      .toEqual([evenement, entreeDeNarration(fixtureText('Les écoutilles sont closes (fixture).'))]);
    expect(etape.committed, 'précondition : l’étape a bien été validée').toBe(true);
    expect(etape.outcome?.map((l) => l.entree), 'la pile garde l’événement de l’étape').toEqual([evenement]);
    expect(redigerLEntree(evenement)).toBe('Grain (fixture) : le pont ruisselle.');
  });
});

describe('Clôture du jour de mer — le récap porte les events, `travelPlan.evenements` se vide (#371 LOT 4, #4005)', () => {
  beforeEach(freshState);

  it('`continueSeaDayAfterCascade` : le `TravelRecapDay` (`travelPlan.log`) porte les events du jour ; le trajet n’en sert plus (pas de fuite au lendemain)', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    const def = seaBoardEventById('calme-plat', get().catalogue)!;
    const carried: RecapEvent = { source: { table: SEA_BOARD_EVENT_TABLE, id: 'calme-plat' }, title: def.label, text: def.desc, jet: { naturel: 21, effectif: 21 } };
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, milesToday: 5 } } });
    const meteoDuJour = get().travelPlan!.sea!.weather;
    noteEvent(get, set, carried);
    continueSeaDayAfterCascade(get, set);
    draineCascade(get); // les Tests de l'entretien-survie se jouent dans LEUR fenêtre (#1479), la clôture suit
    const log = get().travelPlan!.log!;
    expect(log).toHaveLength(1);
    expect(log[0].events).toEqual([carried]); // la carte du jour porte l'événement
    expect(voyageEnVue(get())!.evenements).toEqual([]); // vidé — pas de fuite au jour suivant
    const [journee] = voyageEnVue(get())!.journees;
    expect([journee.depuis, journee.jusqua], 'le jour clos, en milles exacts').toEqual([0, 5]);
    expect(journee.mer, 'le jour de mer en données : sa météo par axe, le vent, le cap, le bord').toEqual({
      meteo: meteoDuJour, windFrom: expect.any(String), heading: expect.any(String), hullDelta: expect.any(Number),
      morale: expect.any(Number), humeur: expect.any(Number), waterLitres: log[0].sea!.waterLitres, daysLeft: expect.any(Number),
    });
  });
});

describe('services portuaires (#30)', () => {
  beforeEach(freshState);

  it('réparation au port : 1 CO par Blessure restaurée (MDG 13 l.643), le temps de chantier passe', () => {
    set({ vessel: { ...get().vessel!, escale: lieuDeTest('A'), wounds: { current: 40, max: 50 } } });
    creditBourse(get, set, get().party[0].id, { gold: 20, silver: 0, brass: 0 });
    const t0 = get().gameTime;
    reparerAuPort(get, set);
    draineCascade(get);
    expect(get().vessel!.wounds!.current).toBe(50);
    expect(partyMoneyTotal(get).gold).toBe(10); // 10 Blessures × 1 CO
    expect(get().gameTime).toBeGreaterThan(t0);
    // Bourse insuffisante → refus (il ne reste que 10 CO, la réparation de 40 Blessures en coûte 40).
    set({ vessel: { ...get().vessel!, wounds: { current: 10, max: 50 } } });
    reparerAuPort(get, set);
    expect(get().pendingCascade).toBeNull();
    expect(get().refus?.raison).toEqual({ motif: 'bourseInsuffisante', cout: toMoney({ gold: 40 }) });
  });

  it('pose d’une Amélioration : coût par bande de Taille (MDG 12) — Nid-de-pie sur une cogue (25 m, Moyenne) = 5 CO', () => {
    set({ vessel: { ...get().vessel!, escale: lieuDeTest('A') } });
    creditBourse(get, set, get().party[0].id, { gold: 10, silver: 0, brass: 0 });
    const avant = get().gameTime;
    installerLAmelioration(get, set, 'nid-de-pie');
    expect(faitsDe(get().journal).filter((f) => f.genre === 'amelioration')[0]).toMatchObject({ genre: 'amelioration', amelioration: { id: 'nid-de-pie' }, valeur: 1 });
    expect(partyMoneyTotal(get).gold).toBe(5);
    expect(get().vessel!.upgrades).toEqual([{ id: 'nid-de-pie' }]);
    expect(get().gameTime, 'les jours attendent leur dé').toBe(avant);
    tomberLesDes(get, poseLeMaximum);
    expect(get().gameTime).toBeGreaterThan(avant);
    // Un Trait de CONSTRUCTION ne se pose pas après coup (ch.12 l.169).
    installerLAmelioration(get, set, 'renforce');
    expect(get().refus?.raison).toEqual({ motif: 'upgradeIsTrait', amelioration: { id: 'renforce' } });
  });
});

describe('#1652 — chaque événement lit SES paramètres en donnée (MDG 15 l.132-262)', () => {
  beforeEach(freshState);

  function jourForce(id: string): void {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: id } } });
    runSeaDay(get, set);
  }

  it('Bonne humeur : sa `consequence` fait bouger le Moral (MDG 15 l.167 « Gagnez 2d10 Moral »)', () => {
    const moral = (delta: object) => ({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'jauge', jauge: { id: 'moral-d-equipage' }, delta }] } });
    expect(seaBoardEventById('bonne-humeur', get().catalogue)?.consequence).toEqual(moral({ sign: 1, dice: { n: 2, sides: 10 } }));
    poserLesEvenementsDeBord(get().catalogue['sea-events.json'].boardEvents.entries.map((e) => (e.id === 'bonne-humeur' ? { ...e, consequence: moral({ sign: 1, dice: { n: 0, sides: 10, plus: 4 } }) } : e)));
    jourForce('bonne-humeur');
    expect(moralDe(get().vessel).score).toBe(75 + 4);
  });
});

/** Joue à quai de « B », Port de Taille `taille`, l'événement de port `id` dont l'heure est venue. */
const vivreAQuai = (id: string, taille: number, relache = true): void => {
  const [depart, arrivee] = carteDeMer.places;
  set({ worldMap: { ...carteDeMer, places: [depart, { ...arrivee, port: { taille, richesse: 1, production: [] } }] }, vessel: { ...get().vessel!, escale: lieuDeTest('B') } });
  jouerLesClotures(get, set, [{ verbe: 'evenementDePort', id, placeId: lieuDeTest('B'), relache }]);
};

describe('Port désert — #150 (l’événement de port survient APRÈS purge de travelPlan)', () => {
  beforeEach(freshState);

  it('Port désert (Taille 1 ou 2) : si le capitaine insiste pour fouiller, le Moral diminue d’1d10 — navire résolu depuis `vessel`, PAS `travelPlan` (déjà `null` ici, cf. accostage) (MDG 15 l.249)', () => {
    expect(get().travelPlan).toBeNull(); // reproduit exactement le contexte du bug : plan déjà purgé
    vivreAQuai('port-desert', 2);
    expect(get().pendingCascade?.participants[0].kind).toBe('choixDeFlux');
    avanceEtapeCascade(get, undefined, () => 'oui');
    tomberLesDes(get);
    expect(moralDe(get().vessel).score).toBeLessThan(75);
    expect(moralDe(get().vessel).score).toBeGreaterThanOrEqual(65);
  });

  it('Port désert : un port plus grand que Taille 2 n’est pas désert (MDG 15 l.249 « Taille 1 ou 2 »)', () => {
    vivreAQuai('port-desert', 3);
    expect(get().pendingCascade).toBeNull();
    expect(moralDe(get().vessel).score).toBe(75);
  });
});

describe('Relâche à terre — #185 (choix joueur AVANT événement de port, MDG 15 l.245 : « Si vous avez refusé la permission de faire relâche à terre à votre équipage, cet événement [Embrigadement] n\'a pas lieu »)', () => {
  beforeEach(freshState);

  it('sans Port en fonction, l’arrivée ne tire aucun événement de port (MDG 15 l.127)', () => {
    const [, sansPort] = carteDeMer.places;
    finalizePortArrivalTo(get, set, { ...sansPort, port: undefined }, true);
    expect([get().scheduledEffects, get().pendingCascade]).toEqual([[], null]);
  });

  it('relâche REFUSÉE : Embrigadement n\'a pas lieu — aucune perte d\'équipage, l’événement tiré reste sans objet', () => {
    vivreAQuai('embrigadement', 4, false);
    expect(nombreDInscrits(get().vessel!)).toBe(15);
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: expect.any(String), raison: { motif: 'evenementDePortEcarte', cause: 'relacheRefusee' } }]);
  });

  it('relâche ACCORDÉE (défaut) : Embrigadement se produit normalement (2d10 marins perdus, MDG 15 l.245)', () => {
    vivreAQuai('embrigadement', 4);
    const enleves = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect([enleves.kind, enleves.de?.spec], 'les 2d10 enlevés tombent à la porte').toEqual(['valeurLieeDe', { n: 2, sides: 10 }]);
    get().jetImposerLeResultat('cascadeTirage', 7, enleves.id);
    get().jetValider('cascade');
    expect(nombreDInscrits(get().vessel!)).toBe(15 - 7);
  });

  it('relâche REFUSÉE : Fête de Manann perd son bonus d\'Humeur (MDG 15 l.259)', () => {
    const drapeaux = get().flags;
    vivreAQuai('fete-de-manann', 4, false);
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: 'Fête de Manann', raison: { motif: 'evenementDePortEcarte', cause: 'relacheRefusee' } }]);
    expect(scoreDHumeur(get().vessel!.jauges, get().catalogue)).toBe(0);
    expect(get().flags, 'la relâche se lit sur la rangée, aucun drapeau de monde').toEqual(drapeaux);
  });

  it('relâche ACCORDÉE : Fête de Manann applique bien son bonus d\'Humeur (2d10)', () => {
    vivreAQuai('fete-de-manann', 4);
    tomberLesDes(get);
    expect(scoreDHumeur(get().vessel!.jauges, get().catalogue)).toBeGreaterThanOrEqual(2);
    expect(scoreDHumeur(get().vessel!.jauges, get().catalogue)).toBeLessThanOrEqual(20);
  });

  it('accostage RÉEL (continueSeaDayAfterCascade) : pendingShoreLeave s\'ouvre AVANT tout tirage d\'événement de port', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, kmDone: plan.km - 5, sea: { ...plan.sea!, milesToday: 5 } } });
    // Clôture directe du jour (équivalent RAW-fidèle de la fin de cascade, sans dépendre du tirage du jour).
    continueSeaDayAfterCascade(get, set);
    draineCascade(get); // Mal de mer du premier jour : sa bande se joue avant l'accostage (#1479)
    expect(get().pendingShoreLeave).toBeTruthy();
    expect(get().pendingShoreLeave!.to.id).toBe('B');
    expect(get().journal.some((l) => estLEvenementDePort(l))).toBe(false); // pas encore tiré
    get().fenetreChoisir('relacheATerre', 'accorder', true);
    expect(get().pendingShoreLeave).toBeNull();
    draineCascade(get); // les dés de la Désertion, puis ceux de l'événement de port
    attendreLEvenementDePort(get);
    expect(get().journal.some((l) => estLEvenementDePort(l))).toBe(true); // tiré APRÈS le choix
  });

  it.each([[true, 'relache-a-terre-accordee', 'Moral +1d10 au prochain calcul'], [false, 'relache-a-terre-refusee', 'Moral −2d10 au prochain calcul']] as const)(
    'la relâche accordée (%s) dit ce qu’elle vaut au Moral, et le navire le retient (MDG 14 l.159, l.167)', (accordee, facteur, detail) => {
      set({ pendingShoreLeave: { to: get().worldMap!.places.find((l) => l.id === lieuDeTest('B'))! } });
      const valeur = reglageDuChoixDeFenetre(get(), 'relacheATerre', 'accorder').valeurs?.find((v) => v.valeur === accordee);
      expect(valeur?.detail?.split(' · ')[0]).toBe(detail);
      get().fenetreChoisir('relacheATerre', 'accorder', accordee);
      expect(etatDeLaJauge(get().vessel!.jauges, jaugeDuMoral(get().catalogue)).notes).toEqual([facteur]);
    });

  /**
   * #1426 — le dé de Désertion est un dé de MONDE : le siège qui POSSÈDE le monde (ici l'hôte solo,
   * `sieges.worldSeat`) le VOIT et le lance, comme le jet d'un héros. L'option de confort
   * « Dés fixés » n'entre pas dans cette surface : elle n'ajoute que la POSE du dé.
   */
  it('seam de jet — Désertion : SANS siège MJ, le siège du monde tient la fenêtre (la journée reprend quand il l\'a jouée)', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, kmDone: plan.km - 5, sea: { ...plan.sea!, milesToday: 5 } } });
    continueSeaDayAfterCascade(get, set);
    draineCascade(get); // Mal de mer du premier jour : sa bande se joue avant l'accostage (#1479)
    get().fenetreChoisir('relacheATerre', 'accorder', true);
    expect(get().pendingCascade, 'le siège local possède le monde : son dé se joue, il ne se tire pas en silence').toBeTruthy();
    expect(get().journal.some((l) => estLEvenementDePort(l)), 'la suite attend le geste').toBe(false);
    draineCascade(get);
    expect(get().scheduledEffects.filter((e) => e.evenementDePort)).toHaveLength(1);
  });

  it('seam de jet (#275 Ronde 1, delta 1) — Désertion : AVEC siège MJ ≠ hôte, l\'étape SURFACE et est OWNÉE par le MJ', () => {
    set({ net: mjAuSiege1(get().net) });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    // daysAtSea non-nul + mer calme : évite le mal de mer (#460, MDG 14 l.211-222 — 1er jour/mauvais
    // temps) de surfacer AVANT la Désertion, seule étape que ce test veut ici.
    set({ travelPlan: { ...plan, kmDone: plan.km - 5, sea: { ...plan.sea!, daysAtSea: 5, milesToday: 5, weather: { ...plan.sea!.weather, vent: 'calme-plat' } } } });
    continueSeaDayAfterCascade(get, set);
    get().fenetreChoisir('relacheATerre', 'accorder', true);
    expect(get().pendingCascade).toBeTruthy(); // 'V' — surfacé au siège MJ, pas résolu d'office
    expect(get().journal.some((l) => estLEvenementDePort(l))).toBe(false); // suspendu AVANT la suite
    const owner = modalOwnerOf(get());
    expect(seatOwns(get(), 1, owner ?? undefined)).toBe(true);
    expect(seatOwns(get(), 0, owner ?? undefined)).toBe(false);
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

  /** Chaque Personnage a passé 30 jours sans vivre frais. MDG 14 l.230 */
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

  it('Scorbut : au 30e jour de biscuits, l’équipage collectif teste à 40 ; l’échec lui donne le scorbut (MDG 14 l.230 ; #4243)', () => {
    journeeDeLEquipage(29, { [BISCUITS]: 500 }, 41);
    expect(scorbutDeLEquipage(), 'd100 41 contre 40 : échec').toEqual(['scorbut']);
    const contractions = contractionsDeLEquipage();
    expect(contractions, 'une contraction, nommée « l’équipage »').toEqual([entreeDeMaladie(WORLD_STEP_OWNER, 'scorbut', t('crew.lEquipage'))]);
    expect(contractions.map((e) => (e.sorte === 'fait' ? tonDuFait(e.fait) : null)), 'au ton du groupe').toEqual(['echec']);
    expect(get().vessel!.porteurDeLEquipage!.regimeDeBord).toEqual({ joursSansVivreFrais: 30, joursDeSoupe: 0 });
  });

  it('Scorbut : la rangée collective réussit à 40 (MDG 14 l.230)', () => {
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

  it('Scorbut : un jour de vivre frais remet le mois à zéro, aucun Test au 30e jour (MDG 14 l.230-232)', () => {
    journeeDeLEquipage(29, { [FRAIS]: 500 }, 99);
    expect(scorbutDeLEquipage()).toEqual([]);
    expect(get().vessel!.porteurDeLEquipage!.regimeDeBord).toEqual({ joursSansVivreFrais: 0, joursDeSoupe: 0 });
  });

  it('Scorbut : 15 jours de soupe mangée par l’équipage font son Test Facile, 80 (MDG 14 l.230)', () => {
    journeeDeLEquipage(29, { [SOUPE]: 500 }, 80, 14);
    expect(scorbutDeLEquipage(), 'le 15e jour de soupe est celui de la journée').toEqual([]);
    expect(get().vessel!.porteurDeLEquipage!.regimeDeBord!.joursDeSoupe, 'le mois de soupe repart à zéro après le Test').toBe(0);
  });

  it('Scorbut d’un Personnage : sa Durée ne décompte, soins compris, qu’au jour où il mange du frais, le repas écrit avant le pas de maladie (MDG 14 l.232)', () => {
    const [aLAuberge, enMer, soignant] = get().party;
    for (const h of [aLAuberge, enMer]) h.diseases = [maladieAuxDes('scorbut', makeRNG(2))!];
    soignant.skills = [...(soignant.skills ?? []).filter((s) => s.id !== 'guerison'), { id: 'guerison', advances: 10, characteristic: 'intelligence' }];
    const avant = aLAuberge.diseases![0].minutesLeft;
    feedFromMeal(aLAuberge);
    enMer.items = [...(enMer.items ?? []), itemFromTrappingById(BISCUITS, idsDeTest)!];
    get().avancerLeTemps(MINUTES_PER_DAY);
    // LDB 09 l.265 ; MDG 14 l.232
    expect(aLAuberge.diseases![0].minutesLeft).toBe(avant - MINUTES_PER_DAY - (get().gameTime % MINUTES_PER_DAY));
    expect(enMer.diseases![0].minutesLeft).toBe(avant);
  });

  it('Résistance (Maladie) : chaque rangée de Test de contraction, PJ et équipage, porte la menace maladie — scorbut et tonneau exposé (LDB 10 l.1016-1020 ; MDG 14 l.209, l.230)', () => {
    moisSansFraisDuGroupe();
    const equipage: Pick<Combatant, 'regimeDeBord'> = {};
    repasSansFrais(equipage, 29);
    set({ vessel: { ...get().vessel!, waterLitres: 1000, provisions: lotsDeCale({ [BISCUITS]: 500 }, get().gameTime), porteurDeLEquipage: { regimeDeBord: equipage.regimeDeBord } } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 29, milesToday: 50, weather: { ...plan.sea!.weather, vent: 'calme-plat' }, waterContaminated: { diseaseId: 'courante-galopante' } } } });
    continueSeaDayAfterCascade(get, set);
    const rangees = (kind: string) => get().pendingCascade!.participants.find((st) => st.kind === kind)!.participants!.map((r) => [r.id, r.menace]);
    const attendu = [...get().party.filter((h) => !h.dead).map((h) => [h.id, 'maladie']), [WORLD_STEP_OWNER, 'maladie']];
    expect(rangees('mer-tonneau-expose')).toEqual(attendu);
    expect(rangees('mer-scorbut')).toEqual(attendu);
  });

  it('Scorbut : 15 jours de soupe MANGÉE font le Test Facile du Personnage, la soupe portée sans être mangée non (MDG 14 l.230)', () => {
    const [mangeur, porteur] = get().party;
    repasSansFrais(mangeur, 30, 15);
    repasSansFrais(porteur, 30, 14);
    porteur.items = [...(porteur.items ?? []), itemFromTrappingById(SOUPE, idsDeTest)!];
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

/** ÉPUISEMENT : MDG 13 l.62, l.111 ; MDG 14 l.24-32, l.69 ; #1595 (issuecomment-6153321990). */
describe('Épuisement — les impliqués testent à la fin de la Période de travail (MDG 13 l.111, #1595)', () => {
  beforeEach(freshState);

  /** Joue les étapes, comme un joueur, jusqu'à la bande d'Épuisement ; `voie` tranche le choix de
   *  Progression (MDG 14 l.63), sinon son défaut. `undefined` si la journée se clôt sans la bande. */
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

  it('sous ordres COMMANDÉS, la bande se résout sans fenêtre et le journal trace le jet de chaque impliqué', () => {
    const [timonier, mousse, vigie] = equipage(['timonier', 'mousse', 'vigie'], [0, 1]);
    expect(bandeDuJour({ cadence: 'commande' })).toBeUndefined();
    expect(get().pendingCascade).toBeNull();
    expect(get().pendingRest).toBeTruthy();
    const resistance = (h: Combatant) => get().journal.filter((l) => jetDe({ skill: 'resistance' }, { nom: h.label }).asymmetricMatch(l)).length;
    expect([timonier, mousse, vigie].map(resistance)).toEqual([1, 1, 0]);
  });

  it('avec siège MJ, la bande SURFACE et la journée reprend après résolution', () => {
    equipage(['timonier', 'mousse'], [0, 1]);
    set({ net: mjAuSiege1(get().net) });
    expect(bandeDuJour(), 'la bande s’ouvre').toBeTruthy();
    draineCascade(get);
    expect(get().pendingRest).toBeTruthy();
  });
});

describe('Mal de mer — #460 (MDG 14 l.211-222, câblage jamais branché, cycle de maladie réutilisé)', () => {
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
    expect(heros.diseases?.map((d) => [d.id, d.symptoms.map((s) => s.symptomId).sort()])).toEqual([[diseaseId, ['malaise', 'nausee']]]);
    expect(voisin.diseases ?? [], 'la réussite ne contracte rien').toHaveLength(0);
  });

  it('applier `mer-mal-de-mer` : réussir le Test du premier voyage immunise au `mal-de-mer` ; celui du mauvais temps, à rien (MDG 14 l.217-220)', () => {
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

  it('immunisé au `mal-de-mer` : toujours appelé à la bande du mauvais temps, de sa maladie (MDG 14 l.218, l.220)', () => {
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

describe('Tonneau d\'eau contaminé — #460 (MDG 14 l.209, `vessel.waterLitres` seul — la petite bière y échappe)', () => {
  beforeEach(freshState);

  /** Une journée de mer jour par jour, solo, mer calme : seul le tonneau (et ce que le test pose) met un Test en jeu. */
  function journeeAuTonneau(waterContaminated?: { diseaseId: string }): void {
    set({ vessel: { ...get().vessel!, waterLitres: 1000 } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 5, weather: { ...plan.sea!.weather, vent: 'calme-plat' }, ...(waterContaminated ? { waterContaminated } : {}) } } });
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

  it('PJ porteur ACTIF de peste noire : SA rangée de contamination, son échec contamine le tonneau dès demain', () => {
    const party = [...get().party];
    party[0] = { ...party[0], diseases: [actif('peste-noire')] };
    set({ party });
    journeeAuTonneau();
    const bande = bandeDuTonneau('mer-tonneau-contamine');
    expect(bande.participants!.map((r) => r.id)).toEqual([party[0].id]);
    expect(bande.actorId).toBe(party[0].id);
    jouerLaRangee(party[0].id, 99);
    expect(get().travelPlan!.sea!.waterContaminated).toEqual({ diseaseId: 'peste-noire' });
  });

  it('l’équipage collectif porteur ACTIF de vérole urticante fait le Test à 40 ; l’échec contamine le tonneau (MDG 14 l.209 ; #4243)', () => {
    set({ vessel: { ...get().vessel!, porteurDeLEquipage: { diseases: [actif('verole-urticante')] } } });
    journeeAuTonneau();
    const [rangee] = bandeDuTonneau('mer-tonneau-contamine').participants!;
    expect(rangee.id).toBe(WORLD_STEP_OWNER);
    expect(rangee.target, 'valeur maison 40, Intermédiaire (+0)').toBe(40);
    expect(rangee.interactive, 'jour par jour : le siège qui tient le monde la joue').toBe(true);
    jouerLaRangee(WORLD_STEP_OWNER, 41);
    expect(get().travelPlan!.sea!.waterContaminated).toEqual({ diseaseId: 'verole-urticante' });
  });

  it('rangée de contamination réussie → le tonneau reste sain', () => {
    set({ vessel: { ...get().vessel!, porteurDeLEquipage: { diseases: [actif('verole-urticante')] } } });
    journeeAuTonneau();
    jouerLaRangee(WORLD_STEP_OWNER, 40);
    expect(get().travelPlan!.sea!.waterContaminated).toBeUndefined();
  });

  it('PARITÉ : les 5 maladies contaminant le tonneau le DÉCLARENT en donnée, et elles seules (MDG 14 l.209 ; LSS 61 l.95-103)', () => {
    const declares = get().catalogue['maladies.json'].filter((m) => m.contaminatesWaterBarrel).map((m) => m.id).sort();
    expect(declares).toEqual(['courante-galopante', 'fievre-du-ventre-noir', 'flux-sanglant', 'peste-noire', 'verole-urticante']);
  });

  it('SANS tonneau d\'eau suivi (`vessel.waterLitres` absent) → aucune étape de tonneau, même avec un porteur actif', () => {
    set({ net: mjAuSiege1(get().net) });
    const party = [...get().party];
    party[0] = { ...party[0], diseases: [actif('peste-noire')] };
    set({ party }); // vessel.waterLitres reste undefined (freshState)
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 5, weather: { ...plan.sea!.weather, vent: 'calme-plat' } } } });
    continueSeaDayAfterCascade(get, set);
    expect(get().pendingCascade).toBeNull();
    expect(get().pendingRest).toBeTruthy();
  });

  it.each(['courante-galopante', 'flux-sanglant'])('tonneau contaminé par %s : Endurance Facile des PJ et seuil de l’équipage (MDG 14 l.209 ; LDB 20 l.41, l.64)', (diseaseId) => {
    const [heros, ...autres] = get().party;
    set({ party: [{
      ...heros,
      characteristics: { ...heros.characteristics, endurance: 40 },
      skills: [{ id: 'resistance', characteristic: 'endurance', advances: 17 }],
      activeEffects: [{ label: 'Effet contre la maladie', bonus: 0, duration: { scale: 'permanent' }, diseaseTestMod: { diseases: [diseaseId], amount: 3 } }],
    }, ...autres] });
    journeeAuTonneau({ diseaseId });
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
    journeeAuTonneau({ diseaseId: 'courante-galopante' });
    for (const h of get().party) get().jetLancer('cascadeEnBande', h.id);
    jouerLaRangee(WORLD_STEP_OWNER, 99);
    expect((get().vessel!.porteurDeLEquipage?.diseases ?? []).map((d) => d.id)).toEqual(['courante-galopante']);
  });

  it('exposition : un PJ qui échoue contracte la maladie, un PJ qui réussit non', () => {
    const [perdant, gagnant] = get().party;
    journeeAuTonneau({ diseaseId: 'courante-galopante' });
    imposerLesD100(99, 1);
    get().jetLancer('cascadeEnBande', perdant.id);
    get().jetLancer('cascadeEnBande', gagnant.id);
    for (const h of get().party.slice(2)) get().jetLancer('cascadeEnBande', h.id);
    get().jetLancer('cascadeEnBande', WORLD_STEP_OWNER);
    get().jetValider('cascade');
    const maladiesDe = (id: string) => (get().party.find((h) => h.id === id)!.diseases ?? []).map((d) => d.id);
    expect(maladiesDe(perdant.id)).toEqual(['courante-galopante']);
    expect(maladiesDe(gagnant.id)).toEqual([]);
  });

  it('un porteur DÉJÀ atteint de la maladie du tonneau n\'est PAS re-testé (`contractionDue`)', () => {
    const party = [...get().party];
    party[0] = { ...party[0], diseases: [actif('courante-galopante')] };
    set({ party });
    journeeAuTonneau({ diseaseId: 'courante-galopante' });
    expect(bandeDuTonneau('mer-tonneau-expose').participants!.map((r) => r.id)).toEqual([...party.slice(1).map((h) => h.id), WORLD_STEP_OWNER]);
  });
});

describe('Périls en mer — collision routée par la DONNÉE (#444, MDG 13 l.475-499, zéro IC/chance en dur)', () => {
  beforeEach(freshState);

  /** La Collision soudaine heurte le péril `id` (op `perilDeMer`). */
  function forceHazard(id: string): void {
    const consequence = { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'perilDeMer', collision: { id } }] } };
    poserLesEvenementsDeBord(get().catalogue['sea-events.json'].boardEvents.entries.map((e) => (e.id === 'collision-soudaine' ? { ...e, consequence } : e)));
  }

  it('la Collision soudaine heurte un Rocher (MDG 15 l.151 « se heurte à un rocher »)', () => {
    expect(seaBoardEventById('collision-soudaine', get().catalogue)?.consequence).toEqual({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'perilDeMer', collision: { id: 'rocher' } }] } });
  });

  /** Les Blessures que la coque a perdues sous le péril `libelle`, telles que le journal les dit. */
  const blessuresDuPeril = (libelle: string) => get().journal.flatMap((e) => (
    e.sorte === 'fait' && e.fait.genre === 'blessures' && e.source?.libelle === libelle ? [e.fait.valeur] : []));

  // MDG 13 l.446, l.475-479
  it('heurter un péril dit les Blessures que perd la coque du groupe, sous le péril ; la cargaison reste intacte', () => {
    const cargo = [{ uid: 'lot-1', cargoId: 'bois-mer', enc: 100, basePriceGold: 1 }];
    set({ vessel: { ...get().vessel!, cargo } });
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])! });
    const coque = get().travelPlan!.vehicle!;
    const avant = coque.wounds.current;
    const j = heurterLePeril(get, set, coque, 'iceberg');
    const perte = get().travelPlan!.vehicle!.wounds.current - avant;
    expect(perte).toBeLessThan(0);
    expect(j).toEqual([{
      sorte: 'fait', nom: nomDe(coque), source: { libelle: findSeaHazard('iceberg')!.label },
      fait: { genre: 'blessures', cible: get().vessel!.uid, camp: 'groupe', valeur: perte, mitigation: { be: 'deduit', pa: 'touches' } },
    }]);
    expect(get().vessel!.cargo).toEqual(cargo);
  });

  it('le dégât suit l’IC de la donnée : dix points d’IC de plus, dix Blessures de plus', () => {
    const blessuresSousLIC = (ic: number) => {
      freshState();
      const cat = get().catalogue;
      const perils = cat['sea-perils.json'];
      banc.recomposer(catalogueDeTest({ ...livreDe(cat), 'sea-perils.json': { ...perils, hazards: perils.hazards.map((h) => (h.id === 'rocher' ? { ...h, ic } : h)) } }));
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'collision-soudaine' } } });
      runSeaDay(get, set);
      const [valeur, ...autres] = blessuresDuPeril(findSeaHazard('rocher', get().catalogue)!.label);
      expect(autres).toEqual([]);
      return valeur;
    };
    expect(blessuresSousLIC(40) - blessuresSousLIC(30)).toBe(-10);
  });

  it('l’op `perilDeMer` résout chacun des 4 périls de la donnée (dégâts de coque encaissés)', () => {
    for (const id of ['iceberg', 'debris-marins', 'rocher', 'bas-fonds']) {
      freshState();
      forceHazard(id);
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'collision-soudaine' } } });
      const before = get().travelPlan!.vehicle!.wounds.current;
      runSeaDay(get, set);
      const hazard = findSeaHazard(id)!;
      expect(blessuresDuPeril(hazard.label)).toEqual([get().travelPlan!.vehicle!.wounds.current - before]);
    }
  });

  /** Les faits d'État `id` que le journal du voyage porte. */
  const faitsDEtat = (id: string) => get().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === id ? [e.fait] : []));

  it('Rocher : l’Échouage pose l’État « Échoué » sur la coque, au camp du groupe, à la source du péril ; le dégagement = Test de Force (MDG 13 l.471-473, #444)', () => {
    avecLePeril('rocher', (h) => ({ ...h, strandChancePct: 100 }));
    forceHazard('rocher');
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'collision-soudaine' } } });
    runSeaDay(get, set);
    expect(faitsDEtat('echoue'), 'rien avant le dé').toEqual([]);
    draineEtapes(get, 1);
    const coque = get().travelPlan!.vehicle!;
    expect(faitsDEtat('echoue')).toEqual([expect.objectContaining({ id: 'echoue', cible: coque.id, camp: 'groupe', valeur: 1 })]);
    expect(sourceDeLEtat(coque, 'echoue')).toBe('rocher');
  });

  it('un péril SANS `entangleChancePct` n’ouvre aucun dé d’empêtrement ; à 0 %, il s’en ouvre un, qui ne mord pas (MDG 13 l.485, #1479)', () => {
    const desOuverts = (chance: number | undefined) => {
      freshState();
      avecLePeril('debris-marins', ({ entangleChancePct: _, ...reste }) => (chance === undefined ? reste : { ...reste, entangleChancePct: chance }));
      forceHazard('debris-marins');
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'collision-soudaine' } } });
      runSeaDay(get, set);
      const des = draineEtapes(get).filter((e) => e.kind === 'mer-peril-empetrer').map((e) => e.target);
      return { des, empetre: faitsDEtat('empetre-navire').length };
    };
    expect([desOuverts(0), desOuverts(undefined)]).toEqual([{ des: [0], empetre: 0 }, { des: [], empetre: 0 }]);
  });

  it('Débris marins : l’empêtrement pose l’État « Empêtré » sur la coque à la source du péril (MDG 13 l.485)', () => {
    avecLePeril('debris-marins', (h) => ({ ...h, entangleChancePct: 100 }));
    forceHazard('debris-marins');
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'collision-soudaine' } } });
    runSeaDay(get, set);
    expect(faitsDEtat('empetre-navire'), 'rien avant le dé').toEqual([]);
    draineEtapes(get, 1);
    const coque = get().travelPlan!.vehicle!;
    expect(faitsDEtat('empetre-navire')).toEqual([expect.objectContaining({ id: 'empetre-navire', cible: coque.id, camp: 'groupe', valeur: 1 })]);
    expect(sourceDeLEtat(coque, 'empetre-navire')).toBe('debris-marins');
    expect(get().travelPlan!.sea!.degagement).toBe(0);
  });
  // MDG 13 l.485-491 ; MDG 12 l.124-131 ; #5338
  it.each([
    { longueur: 40, taille: 'grande', manDR: -1 },
    { longueur: 60, taille: 'enorme', manDR: 0 },
    { longueur: 100, taille: 'monstrueuse', manDR: 0 },
  ] as const)('Débris marins, navire de Taille $taille : empêtré (Man $manDR DR), son Test étendu de dégagement entre au jour', ({ longueur, taille, manDR }) => {
    const cat = get().catalogue;
    banc.recomposer(catalogueDeTest({
      ...livreDe(cat),
      'vehicles.json': cat['vehicles.json'].map((v) => (v.id === get().vessel!.vehicleId ? { ...v, ship: { ...v.ship!, lengthM: longueur } } : v)),
    }));
    avecLePeril('debris-marins', (h) => ({ ...h, entangleChancePct: 100 }));
    expect(shipSizeOfLength(longueur, get().catalogue)).toBe(taille);
    forceHazard('debris-marins');
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'collision-soudaine' } } });
    runSeaDay(get, set);
    const etapes = draineCascade(get);
    const coque = get().travelPlan!.vehicle!;
    expect(sourceDeLEtat(coque, 'empetre-navire')).toBe('debris-marins');
    expect(penaliteDEmpetrement(findSeaHazard('debris-marins', get().catalogue)!, hullShipSize(coque, get().catalogue)!)).toEqual({ manDR, mMod: 0 });
    expect(etapes, 'le Test étendu de dégagement se joue le jour de la collision').toContain('mer-degagement-debris');
  });
});

describe('Échouage/Empêtrement — dégagement par Test de Force (#444, appliers `mer-degagement`/`mer-degagement-debris`)', () => {
  beforeEach(freshState);

  function planWithSea() {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: plan });
    return plan;
  }
  function step(kind: GenreDeCascade, sl: number, success = sl >= 1): CascadeStep {
    return { id: kind, kind, label: fixtureText(kind), result: { roll: 0, target: 0, sl: drFixe(sl), success: verdictFixe(success) }};
  }
  const apply = (kind: GenreDeCascade, sl: number, success = sl >= 1) =>
    applierDe(kind)!(get, set, step(kind, sl, success), undefined, { steps: [], index: 0 });

  it('Débris marins : l’étape de dégagement met en jeu SON enjeu (MDG 13 l.487-491), pas la progression bloquée de l’Échouage', () => {
    planWithSea();
    etatDuPeril('empetre-navire', 'debris-marins');
    const need = findSeaHazard('debris-marins', get().catalogue)!.freeTest!.drCible;
    const st = apply('equipage-progression', 2, true)?.insert?.find((s) => s.kind === 'mer-degagement-debris');
    expect(st).toBeTruthy();
    expect(st?.stake).toHaveProperty('key.kind', 'mer-degagement-debris');
    expect(enjeuDe(st!.stake).text).toContain(`total de ${need} DR`); // MDG 13 l.491
  });

  it('mer-degagement : succès → l’État « Échoué » levé de la coque (MDG 13 l.473)', () => {
    planWithSea();
    etatDuPeril('echoue', 'rocher');
    const coque = () => get().travelPlan!.vehicle!;
    expect(apply('mer-degagement', 3, true)?.applique).toEqual([
      expect.objectContaining({ sorte: 'fait', fait: expect.objectContaining({ genre: 'etat', id: 'echoue', cible: coque().id, valeur: -1 }) }),
    ]);
    expect(hasCondition(coque(), 'echoue', get().catalogue)).toBe(false);
  });

  it('mer-degagement : échec → l’État « Échoué » PERSISTE (à retenter)', () => {
    planWithSea();
    etatDuPeril('echoue', 'rocher');
    apply('mer-degagement', -2, false);
    expect(hasCondition(get().travelPlan!.vehicle!, 'echoue', get().catalogue)).toBe(true);
  });

  const degager = (sl: number) =>
    applierDe('mer-degagement-debris')!(get, set, { ...step('mer-degagement-debris', sl, true), extendedDrTarget: 10 }, undefined, { steps: [], index: 0 });

  it('mer-degagement-debris : l’étape ouverte porte le total du péril en cible de Test étendu (MDG 13 l.491)', () => {
    avecLePeril('debris-marins', (h) => ({ ...h, freeTest: { ...h.freeTest!, drCible: 7 } }));
    planWithSea();
    etatDuPeril('empetre-navire', 'debris-marins');
    runSeaDay(get, set);
    expect(ouvrirLEtapeEtendue('mer-degagement-debris')).toEqual({ cible: 7, sorte: 'etendu' });
  });

  it('mer-degagement-debris : Test ÉTENDU — cumule jusqu’au total DR de l’étape, puis lève l’État « Empêtré » (MDG 13 l.491)', () => {
    const plan = planWithSea();
    etatDuPeril('empetre-navire', 'debris-marins');
    set({ travelPlan: { ...get().travelPlan!, sea: { ...plan.sea!, degagement: 6 } } });
    degager(5); // 6 + 5 = 11 ≥ 10 → dégagé
    expect(hasCondition(get().travelPlan!.vehicle!, 'empetre-navire', get().catalogue)).toBe(false);
    expect(get().travelPlan!.sea!.degagement).toBeUndefined();
  });

  it('mer-degagement-debris : progression insuffisante → l’État « Empêtré » PERSISTE avec le total cumulé', () => {
    const plan = planWithSea();
    etatDuPeril('empetre-navire', 'debris-marins');
    set({ travelPlan: { ...get().travelPlan!, sea: { ...plan.sea!, degagement: 0 } } });
    degager(3);
    expect(hasCondition(get().travelPlan!.vehicle!, 'empetre-navire', get().catalogue)).toBe(true);
    expect(get().travelPlan!.sea!.degagement).toBe(3);
  });

  it('ÉCHOUÉ : aucune Progression le temps du dégagement (`buildSeaDayCascade` route un Test de Force, milesToday reste à 0)', () => {
    planWithSea();
    etatDuPeril('echoue', 'rocher');
    runSeaDay(get, set);
    expect(get().travelPlan!.sea!.milesToday).toBe(0);
    expect(get().travelPlan!.sea!.causeDuJour).toEqual({ cause: 'echoue' });
    expect(get().pendingCascade?.participants.map((st) => st.kind), 'aucun jour de voyage, aucun repère à prendre (MDG 13 l.311)').not.toContain('equipage-orientation');
  });

  it('ÉCHOUÉ, cargaison de 18 Enc et 3 héros Moyens en surnombre (18 Enc) : le Test de Force de dégagement reste Intermédiaire et porte −36 sur la cible (MDG 13 l.473 ; MDG 12 l.21-35)', () => {
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot-6', cargoId: 'vin', enc: 18, basePriceGold: 0 }] } });
    const plan = planWithSea();
    set({ travelPlan: { ...plan, orders: { cadence: 'jourParJour' } } });
    etatDuPeril('echoue', 'rocher');
    runSeaDay(get, set);
    const st = get().pendingCascade?.participants.find((x) => x.kind === 'mer-degagement');
    expect(st?.difficulty).toBe('intermediaire');
    expect(ligneDe(st?.mods, RULE_REF['echouer-en-mer'])).toMatchObject({ value: -36, famille: 'circonstance' });
  });
});

describe('Précipitations sur le pont — Tests d’équipage du jour de mer (MDG 13 l.185-200, #1936)', () => {
  beforeEach(freshState);

  const MALUS_TRES_ABONDANTES: Record<string, number> = {
    athletisme: -30, escalade: -30, commandement: -20, orientation: -20, perception: -20, ramer: -20, voile: -20,
  };

  it('un jour Très abondantes : chaque marin du Test d’Orientation porte la ligne « Météo : Très abondantes » sur la cible', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, weather: { ...plan.sea!.weather, precipitations: 'tres-abondantes', vent: 'brise-fraiche' } } } });
    runSeaDay(get, set);
    let orientation: CascadeStep | undefined;
    for (let i = 0; i < 30 && !orientation; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      if (cur?.kind === 'equipage-orientation') { orientation = cur; break; }
      avanceEtapeCascade(get);
    }
    expect(orientation?.participants?.length).toBeGreaterThan(0);
    for (const part of orientation!.participants!) {
      expect(part.mods).toContainEqual(expect.objectContaining({
        label: 'Météo : Très abondantes', value: MALUS_TRES_ABONDANTES[part.teste.skill?.id ?? ''] ?? -10, famille: 'circonstance',
      }));
    }
  });

  /** Le plan du jour sous Précipitations `precip`, à la cadence `cadence` (ordres permanents). */
  const sousLaPluie = (precip: 'aucune' | 'tres-abondantes', cadence: 'jourParJour' | 'commande') => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, weather: { ...plan.sea!.weather, precipitations: precip, vent: 'brise-fraiche' } } } });
  };
  const METEO_CARAC = { label: 'Météo : Très abondantes', value: -10, famille: 'circonstance' };

  it('ÉCHOUÉ un jour Très abondantes : le Test de Force de dégagement porte « Météo » (Test de Caractéristique, −10) sur la cible', () => {
    sousLaPluie('tres-abondantes', 'jourParJour');
    etatDuPeril('echoue', 'rocher');
    runSeaDay(get, set);
    const st = get().pendingCascade?.participants.find((x) => x.kind === 'mer-degagement');
    expect(st?.mods).toContainEqual(expect.objectContaining(METEO_CARAC));
    expect(inexplique(st!)).toBe(0);
  });

  it('un Test de Caractéristique SANS Compétence ouvert en mer (`runFlow` → `openSkillTest`) porte « Météo » (−10) sur la cible', () => {
    sousLaPluie('tres-abondantes', 'jourParJour');
    runFlow(get, set, { kind: 'test', test: { characteristic: 'force', difficulty: 'intermediaire' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW });
    const pt = get().pendingTest!;
    expect(pt.sujet?.skill?.id).toBeUndefined();
    expect(pt.mods).toContainEqual(expect.objectContaining(METEO_CARAC));
  });

  it('cadence COMMANDÉE (résolution sur place) : au procès-verbal, la cible du Test d’Orientation inclut le −20 des Précipitations', () => {
    const lignesOrientation = (precip: 'aucune' | 'tres-abondantes') => {
      freshState();
      seedBattleRng(7);
      sousLaPluie(precip, 'commande');
      runSeaDay(get, set);
      expect(get().pendingCascade?.purpose ?? null, 'aucune fenêtre de jour en cadence commandée').not.toBe('travelDay');
      return (get().travelPlan?.log?.slice(-1)[0]?.entries ?? []).filter((e) => e.id?.startsWith('mer-equipage-orientation-')).map((e) => e.d!);
    };
    const seche = lignesOrientation('aucune');
    const mouille = lignesOrientation('tres-abondantes');
    expect(seche.length).toBeGreaterThan(0);
    expect(mouille.map((d) => d.base)).toEqual(seche.map((d) => d.base));
    expect(mouille.map((d) => d.target)).toEqual(seche.map((d) => d.target - 20));
  });

  it('EXPOSITION par le chemin joueur (`runSeaDay`) : sous Très abondantes, chaque cible de Résistance vaut celle du temps sec − 10', () => {
    const ciblesExposition = (precip: 'aucune' | 'tres-abondantes') => {
      freshState();
      seedBattleRng(7);
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 1, weather: { ...plan.sea!.weather, temperature: 'glaciale', precipitations: precip, vent: 'brise-fraiche' } } } });
      runSeaDay(get, set);
      let guard = 0;
      while (get().pendingCascade && get().pendingCascade!.purpose !== 'seaExposure' && guard++ < 80) stepCascade();
      const casc = get().pendingCascade;
      expect(casc?.purpose, 'la journée atteint les Tests d’Exposition').toBe('seaExposure');
      return casc!.participants[0].participants!.map((r) => ({ id: r.id, target: r.target!, mods: r.mods ?? [] }));
    };
    const sec = ciblesExposition('aucune');
    const mouille = ciblesExposition('tres-abondantes');
    expect(sec.length).toBeGreaterThan(0);
    expect(mouille.map((r) => r.id)).toEqual(sec.map((r) => r.id));
    expect(mouille.map((r) => r.target)).toEqual(sec.map((r) => r.target - 10));
    for (const r of mouille) expect(r.mods).toContainEqual(expect.objectContaining(METEO_CARAC));
  });

  it('ÉPUISEMENT par le chemin joueur (`runSeaDay`) : sous Très abondantes, la cible vaut celle du temps sec − 10, et le même dé fait l’Exténué (MDG 13 l.111, l.185, l.200)', () => {
    const extenue = (id: string): number => get().party.find((h) => h.id === id)?.conditions.find((c) => c.id === 'extenue')?.value ?? 0;
    /** Joue la journée de rythme forcé jusqu'à la bande d'Épuisement, puis la draine au dé `de(rangée)`. */
    const journee = (precip: 'aucune' | 'tres-abondantes', de: (id: string, target: number) => number) => {
      freshState();
      seedBattleRng(7);
      // Forcer le rythme est un Test de Voile (MDG 13 l.95-107) : un marin au moins doit pouvoir le tenter.
      set({ party: get().party.map((h) => ({ ...h, skills: [...h.skills.filter((sk) => sk.id !== 'voile'), { id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: 10 }] })) } as never);
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { pace: 1, cadence: 'jourParJour' })!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 1, forcePace: 1, paceToday: undefined, weather: { ...plan.sea!.weather, temperature: 'mediane', precipitations: precip, vent: 'brise-fraiche' } } } });
      runSeaDay(get, set);
      let guard = 0;
      while (get().pendingCascade && get().pendingCascade!.purpose !== 'seaExhaustion' && guard++ < 80) stepCascade();
      const casc = get().pendingCascade;
      expect(casc?.purpose, 'la journée atteint le Test d’Épuisement').toBe('seaExhaustion');
      const rangees = casc!.participants[0].participants!.map((r) => ({ id: r.id, target: r.target!, mods: r.mods ?? [], avant: extenue(r.id) }));
      draineCascade(get, 200, (etape, rangee) => (etape.kind === 'mer-epuisement' && rangee ? de(rangee.id, rangee.target!) : undefined));
      return rangees.map((r) => ({ ...r, gagne: extenue(r.id) - r.avant }));
    };
    const sec = journee('aucune', (_id, target) => target);
    const cibleSeche = new Map(sec.map((r) => [r.id, r.target]));
    const mouille = journee('tres-abondantes', (id) => cibleSeche.get(id)!);
    expect(sec.length).toBeGreaterThan(0);
    expect(mouille.map((r) => r.id)).toEqual(sec.map((r) => r.id));
    expect(mouille.map((r) => r.target)).toEqual(sec.map((r) => r.target - 10));
    for (const r of mouille) expect(r.mods).toContainEqual(expect.objectContaining(METEO_CARAC));
    expect(sec.map((r) => r.gagne), 'temps sec : le dé égal à la cible réussit').toEqual(sec.map(() => 0));
    expect(mouille.map((r) => r.gagne), 'sous la pluie : le même dé échoue, l’applier pose l’Exténué').toEqual(mouille.map(() => 1));
  });

  /** MDG 13 l.187-200 : écart de cible imposé par chaque palier à un Test de chacune des trois familles. */
  const PALIERS = [
    { precip: 'legeres', physique: -10, manoeuvre: 0, autre: 0 },
    { precip: 'abondantes', physique: -20, manoeuvre: -10, autre: 0 },
    { precip: 'tres-abondantes', physique: -30, manoeuvre: -20, autre: -10 },
  ] as const;
  it.each(PALIERS)('palier « $precip » au monteur canonique : Athlétisme $physique, Perception $manoeuvre, Résistance $autre', ({ precip, physique, manoeuvre, autre }) => {
    const h = get().party[0];
    const ecart = (skill: string, char: 'agilite' | 'initiative' | 'endurance') => {
      const sec = rollLine({ actor: h, test: { skill: { id: skill }, characteristic: char }, difficulty: 'intermediaire' }).target;
      return rollLine({ actor: h, test: { skill: { id: skill }, characteristic: char }, difficulty: 'intermediaire', pont: precip }).target - sec;
    };
    expect(ecart('athletisme', 'agilite')).toBe(physique);
    expect(ecart('perception', 'initiative')).toBe(manoeuvre);
    expect(ecart('resistance', 'endurance')).toBe(autre);
  });
});

describe('Survitesse — « Ça va lâcher, capitaine ! » (#443, MDG 13 l.121-142)', () => {
  beforeEach(freshState);

  // Cogue : sail.m = 5 (M de conception). Légère brise + vent arrière/latéral = pctSail 0 (aucun mod de
  // vent) → `eff.m` dépend UNIQUEMENT du modificateur `m` du navire (deterministe, aucun bruit de la météo tirée).
  function planWithSea(m?: number) {
    if (m != null) set({ vessel: { ...get().vessel!, modificateurs: [{ label: 'Vents favorables', m, jusqua: 'evenementDeBord' }] } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    const sea = {
      ...plan.sea!,
      weather: { ...plan.sea!.weather, vent: 'legere-brise' as const },
      windFrom: 'ouest' as const, // heading 'est' + vent d'ouest → aspect ARRIÈRE (pctSail 0)
    };
    set({ travelPlan: { ...plan, sea } });
    return plan;
  }
  function step(kind: GenreDeCascade, sl: number, success = sl >= 1, meta?: Record<string, number>): CascadeStep {
    return { id: kind, kind, label: fixtureText(kind), result: { roll: 0, target: 0, sl: drFixe(sl), success: verdictFixe(success) }, meta };
  }
  const apply = (kind: GenreDeCascade, sl: number, success = sl >= 1, meta?: Record<string, number>) =>
    applierDe(kind)!(get, set, step(kind, sl, success, meta), undefined, { steps: [], index: 0 });

  it('pas de survitesse (M dans les clous, ≤ M+4) → la Progression n’insère aucun Test de survitesse', () => {
    planWithSea(); // aucun modificateur → M 5, sous le seuil M+4 (safeBonus)
    const out = apply('equipage-progression', 2, true);
    expect(get().travelPlan!.sea!.effMToday).toBeLessThanOrEqual(9); // baseM(5) + safeBonus(4)
    expect(out?.insert?.some((s) => s.kind === 'mer-survitesse')).toBeFalsy();
  });

  it('survitesse (modificateur M +5 → M+5) → la Progression insère un Test de survitesse (ligne « ÇA VA LÂCHER, CAPITAINE ! »)', () => {
    planWithSea(5); // baseM_local 5+5=10, vent neutre (pctSail 0) → eff.m 10 = M+5
    const out = apply('equipage-progression', 2, true);
    expect(get().travelPlan!.sea!.effMToday).toBe(10);
    const row = overspeedRow(5, 10, get().catalogue)!;
    expect(row).toMatchObject({ difficulty: 'accessible', per: 'heure', damage: 1 }); // M+5
    const st = out?.insert?.find((s) => s.kind === 'mer-survitesse');
    expect(st).toBeTruthy();
    expect(st!.meta?.overspeedDamage).toBe(row.damage);
    expect(st!.worldOwner, 'MDG 12 l.60 : le navire teste, le MONDE tient le dé').toBe(true);
    expect(st!.actorId).toBeUndefined();
  });

  it('le Test se lance sur l’Endurance du NAVIRE ± la Difficulté, tenu par le MONDE (MDG 13 l.125, MDG 12 l.60)', () => {
    planWithSea(5);
    const st = apply('equipage-progression', 2, true)?.insert?.find((s) => s.kind === 'mer-survitesse');
    const hullE = effectiveChar(get().travelPlan!.vehicle!, 'endurance');
    expect(st!.target).toBe(hullE + modificateurDeDifficulte(overspeedRow(5, 10, get().catalogue)!.difficulty, '4e'));
    expect(st!.base).toBe(hullE);
    expect(st!.worldOwner).toBe(true);
  });

  it('deux PJ de Résistance différente donnent la MÊME cible', () => {
    const cible = (endurancePJ: number) => {
      freshState();
      set({ party: get().party.map((h, i) => (i === 0 ? { ...h, characteristics: { ...h.characteristics, endurance: endurancePJ } } : h)) });
      planWithSea(5);
      return apply('equipage-progression', 2, true)?.insert?.find((s) => s.kind === 'mer-survitesse')?.target;
    };
    const faible = cible(20);
    expect(faible).toBeDefined();
    expect(cible(70)).toBe(faible);
  });

  it('applier mer-survitesse : échec du Test de Résistance → Dégâts de coque = damage + X (X = DR négatifs), routés par damageVesselHull (#296)', () => {
    const plan = planWithSea();
    plan.vehicle!.wounds.current = plan.vehicle!.wounds.max;
    const before = plan.vehicle!.wounds.current;
    apply('mer-survitesse', -5, false, { overspeedDamage: 1 }); // ligne M+5 : 1+X, X=5 → 6, moins le BE 4 de la coque
    expect(get().travelPlan!.vehicle!.wounds.current).toBe(before - 2);
    expect(get().vessel!.wounds!.current).toBe(before - 2); // persisté (#296)
  });

  it('applier mer-survitesse : succès → aucun Dégât', () => {
    const plan = planWithSea();
    plan.vehicle!.wounds.current = plan.vehicle!.wounds.max;
    const before = plan.vehicle!.wounds.current;
    expect(apply('mer-survitesse', 3, true, { overspeedDamage: 1 })).toBeUndefined();
    expect(get().travelPlan!.vehicle!.wounds.current).toBe(before);
  });

  it('données éditées (`sea-navigation.json` via `overspeedRow`) : le Test de survitesse suit le tableau — bande extrême « M+9 ou plus » → damage 8', () => {
    planWithSea(20); // baseM_local 5+20=25, vent neutre → eff.m 25 = M+20 (plafonné par la table à « M+9 ou plus »)
    const row = overspeedRow(5, 25, get().catalogue)!;
    expect(row.damage).toBe(8); // « M+9 ou plus » — le calcul de la ligne suit la DONNÉE, jamais une valeur en dur
    const out = apply('equipage-progression', 2, true);
    const st = out?.insert?.find((s) => s.kind === 'mer-survitesse');
    expect(st!.meta?.overspeedDamage).toBe(8);
  });

  it('règle éditable `mer-survitesse-tests-par-jour` (#443, cadence infra-journalière mappée sur le jour) : N=2 → deux Tests de survitesse insérés', () => {
    banc.recomposer(catalogueDuBanc({ 'mer-survitesse-tests-par-jour': 2 }));
    planWithSea(5);
    const out = apply('equipage-progression', 2, true);
    expect(out?.insert?.filter((s) => s.kind === 'mer-survitesse').length).toBe(2);
  });

  // Navire MIXTE : Langskip (sail.m 4, oars.m 6, distincts — #524). Le référent M de conception DOIT
  // suivre le mode PERSISTÉ du jour (`sea.modeToday`), jamais la voile par défaut.
  function planLangskip(modeToday: 'voile' | 'avirons', effMToday: number) {
    set({ vessel: { ...get().vessel!, vehicleId: 'langskip' } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    const sea = { ...plan.sea!, milesToday: 1, effMToday, modeToday };
    set({ travelPlan: { ...plan, sea } });
    return plan;
  }

  it('navire MIXTE, modeToday=avirons → bande de survitesse calculée sur oars.m (Langskip : sail.m 4, oars.m 6)', () => {
    planLangskip('avirons', 11); // oars.m 6 → M+5 (safeBonus 4)
    const [st] = buildOverspeedSteps(get);
    expect(st).toBeTruthy();
    expect(enjeuDe(st!.stake).text).toContain('Survitesse M+5');
    expect(st!.meta?.overspeedDamage).toBe(overspeedRow(6, 11, get().catalogue)!.damage);
  });

  it('navire MIXTE, modeToday=voile → bande de survitesse calculée sur sail.m (Langskip : sail.m 4, oars.m 6)', () => {
    planLangskip('voile', 11); // sail.m 4 → M+7
    const [st] = buildOverspeedSteps(get);
    expect(st).toBeTruthy();
    expect(enjeuDe(st!.stake).text).toContain('Survitesse M+7');
    expect(st!.meta?.overspeedDamage).toBe(overspeedRow(4, 11, get().catalogue)!.damage);
  });

  it('navire à VAPEUR (Cogue + propulsion à vapeur), sans `modeToday` → référent M 4, pas la voile (MDG 12 l.313)', () => {
    set({ vessel: { ...get().vessel!, vehicleId: 'cogue', upgrades: [{ id: 'propulsion-a-vapeur' }] } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    const sea = { ...plan.sea!, modeToday: undefined, milesToday: 1, effMToday: 10 }; // M 4 → M+6 (sail.m 5 → M+5)
    set({ travelPlan: { ...plan, sea } });
    const [st] = buildOverspeedSteps(get);
    expect(st).toBeTruthy();
    expect(enjeuDe(st!.stake).text).toContain('Survitesse M+6');
    expect(st!.meta?.overspeedDamage).toBe(overspeedRow(4, 10, get().catalogue)!.damage);
  });
});

/**
 * #1104(b) — EXPOSITION du jour de mer (MDG 13 l.203-225) : chaque Test de la Période de travail est
 * une ÉTAPE influençable (héros × Tests de la bande), toutes dans UNE cascade du jour — plus de
 * résolution synchrone dont le journal était la seule surface. Même applier que la nuit (`EXPOSURE_BAND_KINDS`). LDB 18 l.330
 */
describe('Exposition en mer — une étape influençable par Test, une cascade par jour (#1104b)', () => {
  beforeEach(freshState);

  /** Plan de mer par temps GLACIAL (bande à 2 h → 4 Tests par héros, Difficulté Intermédiaire). */
  function glacialDay() {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 1, milesToday: 50, weather: { ...plan.sea!.weather, temperature: 'glaciale' } } } });
  }

  it('à l’échéance, le catalogue de mer fixe les vagues, la ligne de Résistance et son enjeu', () => {
    const origine = get().catalogue;
    const source = { book: 'livre-exposition-de-test', page: 1 };
    const meteo = origine['weather.json'];
    const sousExposition = (second: boolean) => catalogueDeTest({
      ...livreDe(origine),
      'books.json': [...origine['books.json'], { id: source.book, type: 'books', label: 'Exposition de test', abbr: 'TEST', language: 'VF', folder: null }],
      'propulsions.json': origine['propulsions.json'].map((p) => (p.id === 'voile' ? { ...p, periodeDeTravail: second ? 4 : 8, source } : p)),
      'weather.json': { ...meteo, temperatures: meteo.temperatures.map((temp) => temp.id === 'chaude'
        ? { ...temp, label: second ? 'Chaleur témoin' : 'Chaude', testEveryHours: 2, difficulty: 'intermediaire' as const, source } : temp) },
      'skills.json': origine['skills.json'].map((skill) => second && skill.id === 'resistance'
        ? { ...skill, label: 'Résistance témoin', tool: { capability: 'lockpicks' as const, withoutMod: -11 }, source } : skill),
    });
    const a = sousExposition(false);
    const b = sousExposition(true);
    const sansEnjeu = catalogueDeTest({
      ...livreDe(b), 'stakes.json': b['stakes.json'].filter((st) => !(st.cascade === 'voyage' && st.id === 'voyage-exposition')),
    });
    const porteur = combattantDeTest({
      id: get().party[0].id, kind: 'heros', characteristics: { endurance: 40 },
    });
    const ouvrir = (cat: typeof a) => {
      banc.abandonner();
      freshState();
      set({ party: [structuredClone(porteur)], net: mjAuSiege1(get().net) });
      const getDuVoyage = () => ({ ...get(), catalogue: cat });
      expect(get().catalogue).toBe(origine);
      const plan = planEnMer(getDuVoyage, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
      set({ travelPlan: { ...plan, sea: {
        ...plan.sea!, tempsEnMer: { fin: get().gameTime },
        weather: { ...plan.sea!.weather, temperature: 'chaude', precipitations: 'aucune' },
      } } });
      continuerLeTempsEnMer(getDuVoyage, set);
      return get().pendingCascade;
    };
    for (const cat of [a, b, a]) {
      const second = cat === b;
      const cascade = ouvrir(cat)!;
      expect(cascade.purpose).toBe('seaExposure');
      expect(cascade.participants).toHaveLength(1);
      const bande = cascade.participants[0];
      expect(bande).toMatchObject({
        kind: 'merExposition', meta: { kind: 'chaleur', waves: second ? 2 : 4 },
        stake: { key: { dataset: 'voyage', kind: 'voyage-exposition' } },
      });
      expect(bande.label, 'l’étape nomme son volet').toBe(stepPrecision(t('step.exposition'), t('step.chaleur')));
      expect(bande.participants).toHaveLength(1);
      const rangee = bande.participants![0];
      expect(rangee).toMatchObject({
        id: porteur.id, label: second ? 'Résistance témoin' : 'Résistance', difficulty: 'intermediaire',
        base: 40, target: second ? 29 : 40,
      });
      expect(rangee.mods ?? []).toEqual(second ? [{ label: 'Sans outil', value: -11, famille: 'jet', ref: { category: 'skills', id: 'resistance' } }] : []);
    }
    expect(() => ouvrir(sansEnjeu)).toThrow("stakeRef('voyage/voyage-exposition')");
  });

  it('AVEC siège MJ : UNE cascade `seaExposure`, une BANDE par VAGUE (héros en rangées), chaque ligne DIT sa Difficulté', () => {
    set({ net: mjAuSiege1(get().net) });
    glacialDay();
    continueSeaDayAfterCascade(get, set);
    const casc = get().pendingCascade!;
    expect(casc.purpose).toBe('seaExposure');
    const living = get().party.filter((h) => !h.dead).length;
    // 4 Tests/jour (`seaExposureTestsPerDay('glaciale')`) = 4 VAGUES ; la 1ʳᵉ s'ouvre, les suivantes se
    // construisent après elle (#1117 L3) — une RANGÉE par héros vivant dans la fenêtre.
    expect(casc.participants).toHaveLength(1);
    expect(casc.participants[0].kind).toBe('merExposition'); // applier d'escalade PARTAGÉ
    expect(casc.participants[0].meta?.waves).toBe(4);
    expect(casc.participants[0].participants).toHaveLength(living);
    expect(casc.participants[0].participants!.every((r) => r.difficulty === 'intermediaire')).toBe(true);
    expect(casc.participants[0].participants!.every((r) => r.interactive)).toBe(true); // aucun jet hors de portée du joueur
    let guard = 0;
    while (get().pendingCascade && !get().pendingRest && guard++ < 60) stepCascade(); // une Blessure critique du froid s’ouvre par-dessus
    expect(get().pendingRest).toBeTruthy(); // la journée reprend jusqu'à la halte
  });

  /** La traversée de `r1` jour par jour sous un froid glacial imposé (MDG 15 l.153), jouée comme le joueur, haltes et
   *  nuits à bord comprises, jusqu'au bout du `jours`-ième jour d'Exposition : chaque héros échoue la première vague du
   *  jour et tient les suivantes. Rend le nombre de jours d'Exposition joués. */
  function joursGlaciaux(jours: number): number {
    const t0 = get().gameTime;
    const glace: MeteoImposee = { precipitations: { id: 'aucune' }, temperature: { id: 'glaciale' }, visibilite: { id: 'degage' }, vent: { id: 'vent-modere' } };
    set({ vessel: {
      ...get().vessel!, daysToEvent: 99, meteosImposees: [{ label: 'Glace de fixture', jusqua: t0 + 400 * MINUTES_PER_DAY, meteo: glace }],
      waterLitres: 100_000, provisions: lotsDeCale({ 'ration-nourriture-preservee': 10_000 }, t0),
    } });
    const premiereVague = (etape?: CascadeStep) => etape?.kind === 'merExposition' && Number(etape.meta?.wave) === 0;
    const poser: PoseDe = (etape, rangee) => (etape.kind === 'merExposition' && rangee ? (premiereVague(etape) ? 100 : 1) : undefined);
    let jour = 0;
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    for (let i = 0; i < 3000 && get().travelPlan; i++) {
      const p = get().pendingCascade;
      if (p && premiereVague(p.participants[p.cursor]) && ++jour > jours) return jours;
      if (p) avanceEtapeCascade(get, poser);
      else if (get().pendingSeaActivities) get().fenetreValider('activitesEnMer');
      else if (get().pendingRest) get().fenetreValider('repos');
      else break;
      banc.reprendreTout();
    }
    return jour;
  }

  it('deux jours glaciaux par la traversée, nuit à bord comprise, un échec chaque jour : le second est de rang 2 (LDB 18 l.334)', () => {
    const id = get().party[0].id;
    expect(joursGlaciaux(2)).toBe(2);
    const froid = () => (get().party.find((h) => h.id === id)!.activeEffects ?? []).filter((e) => e.effectId === 'exposition-froid');
    expect(froid(), 'second échec : −10 aux autres Caractéristiques').toHaveLength(3 + 7);
  });

  it('trois jours glaciaux, trois échecs : le troisième fait des Dégâts, jamais −20 (LDB 18 l.334)', () => {
    const id = get().party[0].id;
    const heros = () => get().party.find((h) => h.id === id)!;
    const blessuresDeDepart = heros().wounds.current;
    expect(joursGlaciaux(3)).toBe(3);
    const froid = (heros().activeEffects ?? []).filter((e) => e.effectId === 'exposition-froid');
    expect(froid).toHaveLength(3 + 7);
    expect(froid.map((e) => e.bonus)).toEqual(froid.map(() => -10));
    expect(heros().wounds.current).toBeLessThan(blessuresDeDepart);
  });

  it('sans manteau, la rangée porte la ligne « Sans manteau » ; avec, aucune (LDB 65 l.44)', () => {
    set({ net: mjAuSiege1(get().net) });
    glacialDay();
    continueSeaDayAfterCascade(get, set);
    const p = get().pendingCascade!;
    const bande = p.participants[p.cursor];
    expect(bande.kind).toBe('merExposition');
    expect(bande.participants!.filter((r) => !hasCoat(get().party.find((h) => h.id === r.id)!)).length, 'un porteur sans manteau au moins').toBeGreaterThan(0);
    for (const r of bande.participants!) {
      const lignes = (r.mods ?? []).filter((m) => m.label === t('exp.noCoatMod'));
      expect(lignes, r.id).toHaveLength(hasCoat(get().party.find((h) => h.id === r.id)!) ? 0 : 1);
    }
  });

  it('SANS siège MJ : la vague s’ouvre quand même (M — les porteurs sont tenus), et la journée va jusqu’à la halte', () => {
    glacialDay();
    continueSeaDayAfterCascade(get, set);
    expect(get().pendingCascade!.purpose).toBe('seaExposure');
    draineCascade(get);
    expect(get().pendingRest).toBeTruthy();
  });

  it('sous ORDRES COMMANDÉS : aucune fenêtre d’Exposition — la journée va d’un trait jusqu’à la halte', () => {
    set({ party: get().party.map((h) => ({ ...h, wounds: blessuresDeBase(200) })) });
    glacialDay();
    set({ travelPlan: { ...get().travelPlan!, orders: { cadence: 'commande' } } });
    continueSeaDayAfterCascade(get, set);
    expect(get().pendingCascade).toBeNull();
    expect(get().pendingRest).toBeTruthy();
  });

  it('un héros sous protection magique ne reçoit AUCUNE étape (le Test n’a pas lieu)', () => {
    set({ net: mjAuSiege1(get().net) });
    const party = get().party.map((h, i) => (i === 0 ? { ...h, activeEffects: [...(h.activeEffects ?? []), { label: 'Abri', weatherImmune: true, duration: { scale: 'permanent' as const } }] } : h));
    set({ party } as never);
    glacialDay();
    continueSeaDayAfterCascade(get, set);
    const casc = get().pendingCascade!;
    const rows = casc.participants[0].participants!;
    expect(rows.some((r) => r.id === party[0].id)).toBe(false);
    expect(rows).toHaveLength(party.length - 1);
    expect(casc.participants[0].meta?.waves).toBe(4); // les 4 Tests du jour restent dus aux autres
  });
});

/**
 * #1104(b) — DISSIPATION des pénalités d'Exposition en mer : le Test fixe leur échéance, d'un bloc, à plus de
 * `exposition-dissipation-heures` heures ; le temps sans Test les dissipe. LDB 18 l.330, l.334
 */
describe('Exposition en mer — le Test fixe l’échéance des pénalités, le temps sans Test les dissipe (#1104b)', () => {
  beforeEach(freshState);

  /** Chaque héros rate la première vague d'Exposition du jour et tient les suivantes. */
  const premiereVagueRatee: PoseDe = (etape, rangee) =>
    (etape.kind === 'merExposition' && rangee ? (Number(etape.meta?.wave) === 0 ? 100 : 1) : undefined);

  /** Joue UN jour de mer de température `temperature` (clôture comprise), sans siège MJ (résolution I). */
  function seaDay(temperature: 'glaciale' | 'mediane'): void {
    const plan = get().travelPlan ?? planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: 1, milesToday: 50, weather: { ...plan.sea!.weather!, temperature } } } });
    set({ pendingRest: null });
    continueSeaDayAfterCascade(get, set);
    draineCascade(get, 200, premiereVagueRatee); // les fenêtres du jour se jouent (#1479) — le drainage EST le geste du joueur
  }

  /** Les échéances distinctes des pénalités d'Exposition portées par le groupe. */
  const echeances = (): number[] => [...new Set(get().party
    .flatMap((h) => (h.activeEffects ?? []).filter((e) => e.expiresOnRespite))
    .map((e) => (e.duration.scale === 'clock' ? e.duration.until : Number.NaN)))];
  const froidDe = (id: string) => (get().party.find((h) => h.id === id)!.activeEffects ?? []).filter((e) => e.effectId === 'exposition-froid');

  it('un jour GLACIAL raté fixe une seule échéance d’horloge à toutes les pénalités du groupe', () => {
    seaDay('glaciale');
    expect(froidDe(get().party[0].id)).toHaveLength(3);
    expect(echeances()).toHaveLength(1);
    expect(Number.isFinite(echeances()[0])).toBe(true);
  });

  it('la règle ÉDITABLE `exposition-dissipation-heures` gouverne AUSSI l’échéance en MER (48 h la recule de 24 h)', () => {
    seaDay('glaciale');
    const [sous24] = echeances();
    freshState();
    banc.recomposer(catalogueDuBanc({ 'exposition-dissipation-heures': 48 }));
    seaDay('glaciale');
    expect(echeances()).toEqual([sous24 + 24 * 60]);
  });

  it('un jour glacial raté, dix jours à terre sans Test, un nouveau jour glacial raté : rang 1', () => {
    const id = get().party[0].id;
    seaDay('glaciale');
    expect(froidDe(id)).toHaveLength(3);
    set({ travelPlan: null, pendingRest: null });
    get().laisserPasserLeTemps(10 * MINUTES_PER_DAY);
    draineCascade(get);
    expect(froidDe(id)).toHaveLength(0);
    seaDay('glaciale');
    expect(froidDe(id), 'premier échec après la dissipation').toHaveLength(3);
  });
});

/**
 * #1117 — le SOUTIEN doit atteindre la CIBLE du Test : « Chaque Personnage qui apporte son soutien
 * octroie un bonus de +10 au Test » (LDB 12, fiche `soutien`). La porte du Test de groupe rend la valeur
 * SOUTENUE ; trois étapes la posaient en `base` mais recalculaient leur cible depuis la carac NUE
 * (`effectiveTarget` sans `baseOverride`) — les soutiens n'amélioraient RIEN, et le réconciliateur
 * comblait l'écart par une chip « autres ». Invariant UNIVERSEL vérifié ici : sur toute étape qui
 * porte un `support`, l'écart base→cible s'explique par la SEULE Difficulté.
 */
describe('Soutien — il entre dans la CIBLE de toute étape soutenue (#1117)', () => {
  beforeEach(freshState);

  /** Le groupe de test soutient VRAIMENT : chaque pregen reçoit les Compétences des étapes visées
   *  (le Soutien exige un avancement dans la Compétence testée — LDB 12 l.195). */
  function partyThatSupports() {
    set({
      party: get().party.map((h) => ({
        ...h,
        skills: [
          ...h.skills.filter((sk) => !['voile', 'ramer', 'resistance'].includes(sk.id)),
          { id: 'voile', spec: 'cogue', advances: 10 },
          { id: 'ramer', advances: 10 },
          { id: 'resistance', advances: 10 },
        ],
      })),
    } as never);
  }

  // Cliquet « zéro chip anonyme » et lecture du Soutien : SOURCE UNIQUE `cascade.testkit`
  // (`inexplique`/`soutienDe`) — les quatre flux migrés jugent la MÊME grandeur.

  /** Toutes les étapes SOUTENUES posées par la cascade courante. */
  function soutenues(): CascadeStep[] {
    const p = get().pendingCascade;
    return (p?.participants ?? []).filter((st) => soutienDe(st) > 0 && st.target != null);
  }

  function seaDay(patch: Record<string, unknown>) {
    partyThatSupports();
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { pace: 1, cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, ...patch } } });
  }

  it('« Forcer le rythme » : la cible porte le Soutien (aucun résidu)', () => {
    seaDay({ forcePace: 1, paceToday: undefined });
    runSeaDay(get, set);
    const st = soutenues().find((x) => x.kind === 'mer-forcer-le-rythme');
    expect(st, 'l’étape de Forcer le rythme est posée ET soutenue').toBeTruthy();
    expect(soutienDe(st!), 'des soutiens contribuent, en ligne de mod NOMMÉE').toBeGreaterThan(0);
    expect(inexplique(st!), 'aucune chip « autres » : tout est nommé').toBe(0);
  });

  it('« Dégagement » (échouage) : la cible porte le Soutien (aucun résidu)', () => {
    seaDay({});
    etatDuPeril('echoue', 'bas-fonds');
    runSeaDay(get, set);
    const st = soutenues().find((x) => x.kind === 'mer-degagement');
    expect(st, 'l’étape de Dégagement est posée ET soutenue').toBeTruthy();
    expect(inexplique(st!), 'aucune chip « autres » : tout est nommé').toBe(0);
  });

  it('« Survitesse » : le navire teste, aucun Soutien de l’équipage n’entre dans la cible (MDG 13 l.125)', () => {
    seaDay({ forcePace: 1, milesToday: 50, effMToday: 12 });
    const steps = buildOverspeedSteps(get);
    expect(steps.length).toBeGreaterThan(0);
    for (const st of steps) {
      expect(soutienDe(st)).toBe(0);
      expect(inexplique(st), 'aucune chip « autres » : tout est nommé').toBe(0);
    }
  });

  it('le Soutien atteint le JET RÉEL, pas seulement l’affichage (cible roulée)', () => {
    seaDay({ forcePace: 1, paceToday: undefined });
    runSeaDay(get, set);
    const st = soutenues().find((x) => x.kind === 'mer-forcer-le-rythme')!;
    const attendu = st.target!;
    get().jetLancer('cascade', st.id);
    const roule = (get().pendingCascade!.participants.find((x) => x.id === st.id))!;
    expect(roule.result, 'le jet a bien eu lieu').toBeTruthy();
    expect(roule.result!.target, 'la cible ROULÉE est la cible soutenue').toBe(attendu);
    // Et cette cible vaut bien la base NUE + le Soutien (ligne de mod) ± Difficulté : le +Soutien
    // entre UNE fois dans la cible, il n'a pas été rejoué ailleurs.
    expect(attendu).toBe(st.base! + soutienDe(st) + modificateurDeDifficulte(st.difficulty!, '4e'));
  });

  it('« Forcer le rythme » : les seuls participants retenus manient la voile du jour (MDG 13 l.111 ; LDB 12 l.189)', () => {
    seaDay({ forcePace: 1, paceToday: undefined });
    runSeaDay(get, set);
    const etape = () => get().pendingCascade!.participants.find((x) => x.kind === 'mer-forcer-le-rythme')!;
    avanceJusquAuGenre(get, 'mer-forcer-le-rythme');
    const [, second] = [...etape().candidats!].sort((a, b) => b.chance - a.chance);
    get().jetRegler('cascade', 'participants', [second.id], etape().id);
    expect(etape()).toMatchObject({ actorId: second.id, target: second.lignes[0].target });
    expect(etape().support).toBeUndefined();
    avanceEtapeCascade(get);
    expect(get().travelPlan!.sea!.manieursToday).toEqual([second.id]);
  });

  it('voie « Navigation » : une base SOUTENUE qui franchit le plafond NOMME son écrêtage', () => {
    partyThatSupports();
    // Un barreur très compétent : base soutenue > 99 → la cible est écrêtée, et l'écart doit se NOMMER.
    set({
      party: get().party.map((h, i) => (i !== 0 ? h : {
        ...h,
        skills: [...h.skills.filter((sk) => sk.id !== 'voile'), { id: 'voile', spec: 'cogue', advances: 80 }],
      })),
    } as never);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { pace: 1, cadence: 'jourParJour' })!;
    set({ travelPlan: plan });
    runSeaDay(get, set);
    // Répond « Navigation » au choix de Progression (MDG 14 l.63).
    for (let i = 0; i < 30; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      if (cur?.kind === 'merProgressionChoix') { get().jetRegler('cascade', 'choix', 'nav', cur.id); get().jetValider('cascade'); break; }
      stepCascade();
    }
    const nav = get().pendingCascade!.participants.find((x) => x.kind === 'merProgressionNavigation');
    expect(nav, 'la voie Navigation est posée').toBeTruthy();
    expect(nav!.base!, 'la base soutenue franchit bien le plafond (sinon le cas ne prouve rien)').toBeGreaterThan(99);
    // Le CONTRAT d'abord (ce que le joueur lit), le mécanisme ensuite (ce qui le produit).
    expect(inexplique(nav!), 'aucune chip « autres » sur la voie Navigation').toBe(0);
    expect(nav!.clamped, 'l’écrêtage est MESURÉ à la construction').toBeTruthy();
  });

  it('« Survitesse » sous ÉTAT du groupe : la cible reste l’Endurance du navire ± la Difficulté (MDG 12 l.60)', () => {
    seaDay({ forcePace: 1, milesToday: 50, effMToday: 12 });
    set({ party: get().party.map((h) => ({ ...h, conditions: [{ id: 'empoisonne', value: 1 }] })) } as never);
    const porteur = get().party[0]!;
    expect(testValue(porteur, { skill: { id: 'resistance' }, characteristic: 'endurance' }), 'l’État mord les jets du PJ').toBeLessThan(skillBaseValue(porteur, { skill: { id: 'resistance' }, characteristic: 'endurance' }));

    const st = buildOverspeedSteps(get)[0];
    const hullE = effectiveChar(get().travelPlan!.vehicle!, 'endurance');
    expect(st.worldOwner).toBe(true);
    expect(st.base).toBe(hullE);
    expect(inexplique(st), 'aucune chip « autres »').toBe(0);
    expect(st.target).toBe(hullE + modificateurDeDifficulte(st.difficulty!, '4e'));
  });
});

/**
 * #1117 volet E — l'ENJEU d'un Test d'équipage disait la règle-cadre (« ce Test peut être remplacé
 * par un Test d'équipage »), qui n'apprend rien au joueur sur ce qu'il risque. Deux contrats :
 * l'enjeu AFFICHÉ décrit l'EFFET du jet (catalogue `stakes.json`), et le VERBATIM MDG 14 se
 * lit à un clic (fiche `regles.json` portée par le type). Et le choix ouvert par MDG 14 l.63
 * (« vous pouvez effectuer un Test d'équipage au lieu d'un Test de Navigation ») est POSÉ au joueur.
 */
describe('Tests d’équipage — enjeu d’EFFET, règle en fiche, choix de Progression (#1117)', () => {
  beforeEach(() => {
    freshState();
    // Un barreur qui peut tenter la Voile (LDB 09 l.30) : aucun prétiré ne l'a.
    set({ party: get().party.map((h, i) => (i === 0 ? { ...h, skills: [...h.skills, { id: 'voile', spec: 'cogue', characteristic: 'agilite' as const, advances: 10 }] } : h)) });
  });

  it('la Progression PROPOSE les deux voies RAW, équipage par défaut', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const choix = avanceJusquAuGenre(get, 'merProgressionChoix');
    expect(choix, 'le choix est POSÉ, jamais tranché en silence').toBeTruthy();
    expect(choix!.options!.map((o) => o.key)).toEqual(['crew', 'nav']);
    expect(choix!.defaultChoice, 'cadence commandée = voie d’équipage').toBe('crew');
  });

  it('« Navigation » retenue → un Test MONO de Voile/Ramer, et la journée continue pareil', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    for (let i = 0; i < 30; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      if (cur?.kind === 'merProgressionChoix') { get().jetRegler('cascade', 'choix', 'nav', cur.id); get().jetValider('cascade'); break; }
      stepCascade();
    }
    const nav = get().pendingCascade!.participants.find((s) => s.kind === 'merProgressionNavigation');
    expect(nav, 'la voie Navigation est insérée').toBeTruthy();
    expect(nav!.participants, 'voie MONO : un barreur, pas un batch d’équipage').toBeUndefined();
    const competence = navigationDuNavire(get, get().travelPlan!.vehicle!);
    expect(estCompetenceDePropulsion(competence, get().catalogue), 'Voile ou Ramer').toBe(true);
    expect(nav!.rollLabel).toBe(testSkillLabel({ skill: competence }, get().catalogue));
  });

  it('personne qui puisse tenter la Voile (LDB 09 l.30) : la voie Navigation reste OFFERTE, fermée avec son refus nommé', () => {
    set({ party: get().party.map((h) => ({ ...h, skills: h.skills.filter((sk) => sk.id !== 'voile') })) });
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const choix = avanceJusquAuGenre(get, 'merProgressionChoix');
    expect(choix, 'le choix MDG 14 l.63 reste posé').toBeTruthy();
    const nav = choix!.options!.find((o) => o.key === 'nav');
    expect(nav, 'la voie Navigation est présente').toBeTruthy();
    expect(nav!.refus).toEqual({ motif: 'nonTentable', qui: null, quoi: { skill: { id: 'voile', spec: 'cogue' } } });
    expect(choix!.options!.find((o) => o.key === 'crew')!.refus, 'la voie d’équipage reste ouverte').toBeUndefined();
    expect(choix!.defaultChoice).toBe('crew');
  });

  it('l’enjeu d’une étape d’équipage dit son EFFET, jamais la règle-cadre de substitution', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    let vus = 0;
    for (let i = 0; i < 40; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      for (const st of p.participants) {
        // Test d'ÉQUIPAGE = une bande qui AGRÈGE (`summed-dr`) ; les bandes de jets INDÉPENDANTS
        // (Mal de mer, Scorbut, Exposition, Épuisement — `aggregate:'none'`) ne sont pas du périmètre.
        if (!st.participants || !st.stake || st.aggregate === 'none') continue;
        vus += 1;
        const enjeu = enjeuDe(st.stake);
        expect(enjeu.text ?? '', `« ${st.kind} » : l’enjeu ne récite pas la règle-cadre`).not.toMatch(/peut être remplacé|au lieu d'un Test de Navigation/);
        expect(enjeu.foyer?.id, `« ${st.kind} » : la règle MDG reste à un clic`).toMatch(/^test-equipage-/);
      }
      stepCascade();
    }
    expect(vus, 'au moins une étape d’équipage a été mesurée').toBeGreaterThan(0);
  });
});

/**
 * #1153 L2bis (sonde du juge B2) — la rangée d'un contributeur de Test d'équipage se lit comme un jet
 * mono : base NUE (`LDB 09 l.17`) et TOUT le reste NOMMÉ. Le modificateur de chanson de marin
 * (`MDG 09 l.224` : « un modificateur de +10 sur les Tests individuels de chaque membre d'équipage
 * impliqué dans un Test d'équipage », donnée `sea-shanties.json`) est FONDU par `crewRoleValue` : il
 * doit ressortir en chip portant le NOM de la chanson, sinon la rangée ment de +10.
 */
describe('Test d’équipage — la chanson de marin est NOMMÉE sur la rangée (#1153)', () => {
  beforeEach(freshState);

  it('un équipage qui chante : base nue, chip de la chanson, cible fondue — aucun résidu', () => {
    // Chanson ACTIVE sur tout l'équipage (op `crewTestMod`, +10 aux Tests individuels).
    const chanson = { label: 'Naviguons tous ensemble', crewTestMod: 10, duration: { scale: 'permanent' as const } };
    set({
      party: get().party.map((h) => ({
        ...h,
        skills: [...h.skills.filter((sk) => !['voile', 'ramer'].includes(sk.id)), { id: 'voile', spec: 'cogue', advances: 12 }, { id: 'ramer', advances: 12 }],
        activeEffects: [...(h.activeEffects ?? []), chanson],
      })),
    } as never);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { pace: 1, cadence: 'jourParJour' })!;
    set({ travelPlan: plan });
    runSeaDay(get, set);
    // La journée s'ouvre sur le CHOIX de Progression (MDG 14 l.63) : on répond comme le joueur par
    // défaut (Test d'équipage) jusqu'à trouver le pas à contributeurs.
    let batch: CascadeStep | undefined;
    for (let i = 0; i < 20 && !batch; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      if (cur?.participants?.length) { batch = cur; break; }
      if (cur?.options && !cur.chosen) { get().jetRegler('cascade', 'choix', cur.defaultChoice ?? cur.options[0].key, cur.id); get().jetValider('cascade'); continue; }
      stepCascade();
    }
    expect(batch, 'la journée pose bien un Test d’équipage').toBeTruthy();
    for (const part of batch!.participants!) {
      const crew = get().party.find((h) => h.id === part.id)!;
      expect(part.mods, 'la chanson se NOMME sur la rangée du marin').toContainEqual({ label: chanson.label, value: chanson.crewTestMod, famille: 'jet' });
      expect(part.base, 'base NUE : la chanson n’y est plus fondue')
        .toBe(skillBaseValue(crew, { skill: part.teste.skill }));
      const st = { base: part.base, target: part.target, mods: part.mods, difficulty: part.difficulty, clamped: part.clamped } as never;
      expect(inexplique(st), 'aucune chip « autres » sur une rangée d’équipage').toBe(0);
    }
  });
});

/**
 * #1341 (2ᵉ site, trouvé par la passe V8c₃) — la SPÉCIALISATION d'un Test se demande par son ID.
 *
 * `engineerOf` (`seaVoyageFlow.ts`, PANNE DE VAPEUR, MDG 12 l.328) demandait le meilleur de `apt` en `'metier',
 * …, 'Ingénieur')` : le LIBELLÉ, là où `skills.json` stocke la spec `ingenieur` et où `testValue`
 * compare STRICTEMENT (`s.spec === spec`). Conséquence MESURÉE avant le correctif : la valeur retombait
 * sur la valeur SANS compétence (33 au lieu de 58 sur la fixture de ce fichier), et l'élection
 * élisait le PREMIER venu —
 * le mécano de la chaudière n'était donc jamais celui qui sait réparer.
 */
describe('#1341 (site maritime) — `engineerOf` demande la spec Métier par ID, jamais par LABEL', () => {
  /** Un ingénieur : Intelligence figée à 30, +25 avances en Métier (Ingénieur). */
  function ingenieur(): Combatant {
    const h = tousLesHerosDeScenario(idsDeTest)[0];
    h.characteristics.intelligence = 30;
    h.skills = [{ id: 'metier', characteristic: 'intelligence', advances: 25, spec: 'ingenieur' }];
    return h;
  }
  /** Un badaud : même Intelligence, aucune compétence de Métier. */
  function badaud(): Combatant {
    const h = tousLesHerosDeScenario(idsDeTest)[1];
    h.characteristics.intelligence = 30;
    h.skills = [];
    return h;
  }

  it('la spec « ingenieur » EXISTE dans skills.json (id, pas libellé)', () => {
    expect((entreeDe('skills', 'metier', get().catalogue)?.specs ?? []).some((s) => s.id === 'ingenieur')).toBe(true);
  });

  it('testValue trouve la spécialisation par son ID — le LIBELLÉ perd les avances (contre-preuve)', () => {
    const h = ingenieur();
    const parId = testValue(h, { skill: { id: 'metier', spec: 'ingenieur' } });
    const libelle = entreeDe('skills', 'metier', get().catalogue)?.specs?.find((s) => s.id === 'ingenieur')?.label;
    const parLabel = testValue(h, { skill: { id: 'metier', spec: libelle } });
    expect(parId, 'par id : les avances comptent').toBeGreaterThan(parLabel);
    // …et le libellé rend EXACTEMENT ce que rend une demande SANS compétence : la compétence est
    // réputée absente, les 25 avances tombent en silence (33 sur cette fixture, passifs compris).
    expect(parLabel, 'par libellé : la compétence est réputée absente').toBe(testValue(h, { skill: { id: 'metier', spec: 'inconnue-xyz' } }));
  });

  it('LE SITE — `engineerOf` élit bien l’INGÉNIEUR, là où la demande par libellé n’élit personne', () => {
    const b = badaud(), i = ingenieur();
    // Le SITE de production, pas son mécanisme : débrancher l'id au call-site rougit ICI.
    expect(engineerOf([b, i])?.id, 'le mécano de la chaudière est celui qui sait réparer').toBe(i.id);
    // Contre-preuve du mécanisme sous-jacent : la MÊME élection demandée par LIBELLÉ ne trouve aucun porteur.
    const libelle = entreeDe('skills', 'metier', get().catalogue)?.specs?.find((s) => s.id === 'ingenieur')?.label;
    expect(testeurDOffice({ membres: [b, i], sansSoutien: true }, { skill: { id: 'metier', spec: libelle } }, 'role'), 'par libellé : personne ne possède la spécialisation').toBeNull();
  });
});

/**
 * MANQUE DE BRAS — MDG 14 l.55, verbatim : « Même en occupant deux rôles, il peut être impossible de
 * remplir le nombre minimum de membres d'équipage requis. Dans ce cas, les résultats du Test
 * d'équipage subissent –2 DR et ne peuvent jamais être meilleurs qu'un Succès Minime. »
 *
 * Cas LIMITE : AUCUN PJ apte (tous Inconscients — LDB 16 l.115, « Vous ne pouvez absolument rien
 * faire de votre tour »). Le jour ne se saute pas en silence : il se JOUE au plancher, et la
 * non-viabilité du groupe est constatée par l'invariant HORS COMBAT (`checkPartyWiped`), qui présente
 * l'écran de défaite et purge le voyage.
 */
describe('aucun PJ apte : la journée se joue au plancher de Manque de bras (MDG 14 l.55)', () => {
  beforeEach(freshState);

  it('la Progression se fait au plancher, sans Test d’équipage posé, puis la défaite est CONSTATÉE', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({
      travelPlan: plan,
      party: get().party.map((h) => ({ ...h, conditions: [{ id: 'inconscient', value: 1 }] })),
      journal: [],
      partyWiped: false,
    });
    const causes: unknown[] = [];
    const desabonner = banc.subscribe((etat) => { const cause = etat.travelPlan?.sea?.causeDuJour; if (cause && !causes.includes(cause)) causes.push(cause); });
    runSeaDay(get, set);
    desabonner();

    expect(causes, 'la Progression du jour se fait au plancher').toEqual([{ cause: 'manqueDeBras' }]);
    const etapes: CascadeStep[] = get().pendingCascade?.participants ?? [];
    expect(etapes.some((e) => e.kind === 'equipage-progression'), 'une étape de Progression a été posée sans PJ apte').toBe(false);

    // Verrou : l'issue est la DÉFAITE hors combat (`noyau/partyWipe.ts` — prédicat identique à la
    // victoire de combat, constatée à la CLÔTURE de la cascade du jour), pas une interruption muette.
    draineCascade(get, 80);
    expect(get().partyWiped, 'le groupe entièrement à terre n’est pas constaté non viable').toBe(true);
    expect(get().travelPlan, 'le voyage a survécu à la défaite').toBeNull();
  });

  it('journée SANS JET (aucune étape bâtie) : le départ constate la défaite lui-même, aucune cascade à drainer', () => {
    set({
      party: get().party.map((h) => ({ ...h, conditions: [{ id: 'inconscient', value: 1 }] })),
      journal: [],
      partyWiped: false,
    });
    get().partirEnVoyage('r1', 'mer');

    expect(get().pendingCascade, 'la journée a bâti une étape : ce n’est pas le raccourci sans jet').toBeNull();
    expect(get().suspendedCascades, 'une séquence attend derrière').toEqual([]);
    expect(get().partyWiped, 'le raccourci « journée sans jet » n’a pas constaté le groupe non viable').toBe(true);
    expect(get().travelPlan, 'le voyage a survécu à la défaite').toBeNull();
    // La défaite PRÉCÈDE le dénouement du jour, comme à la clôture d'une cascade (`dispatchCascadeDone`) :
    // l'entretien du bord (`continueSeaDayAfterCascade`) n'est pas joué par un groupe qui n'est plus viable.
    expect(get().journal.map((e) => texteRedige(e)).join(' | '), 'l’entretien du jour s’est joué après la défaite').not.toMatch(/Résistance/);
  });
});

/**
 * Journée sous ordres PARQUÉE sur un choix sans défaut (`cascade.runCascadeImmediate`, #1595) : la
 * décision prise, le jour clos garde les bandes que le pilote a résolues sous `rowSurface`.
 */
describe('journée commandée parquée sur une décision : le jour clos garde le compte rendu des bandes de la reprise', () => {
  beforeEach(freshState);
  beforeEach(() => { avecLesTables({ appliers: { ...tablesDuJeu().appliers, 'progression-choix-test': () => {} } }); });

  it('la bande résolue à la reprise arrive au PV de la halte', () => {
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'commande' })! });
    const h = get().party[0];
    const bande = buildBand(get, { id: 'bande-pv', kind: 'equipage-orientation', label: fixtureText('Orientation'), difficulty: 'intermediaire', porteurs: [{ actor: h, ligne: { test: { skill: { id: 'equipage-orientation' }, characteristic: 'intelligence' } } }] })!;
    const decision: CascadeStep = { id: 'decision', kind: cleDeFixture('progression-choix-test'), label: fixtureText('Décision'), options: [{ key: 'a', label: fixtureText('A') }, { key: 'b', label: fixtureText('B') }] };
    expect(runCascadeImmediate(get, set, [decision, bande], { title: 'Jour', purpose: 'travelDay', rowSurface: 'pv' })).toBeUndefined();

    get().jetRegler('cascade', 'choix', 'a', 'decision');
    get().jetValider('cascade');
    for (let i = 0; i < 30 && get().pendingCascade && !get().pendingRest; i++) stepCascade();
    const entrees = get().travelPlan?.log?.slice(-1)[0]?.entries ?? [];
    expect(entrees.length, 'la bande résolue à la reprise n’est pas au PV du jour').toBeGreaterThan(0);
  });
});

describe('Salissures — Test de Résistance hebdomadaire du vaisseau par la porte des jets (#1105, MDG 13 l.148)', () => {
  beforeEach(freshState);

  function jourDeMer(jour = 8) {
    set({ gameTime: (jour + 3) * MINUTES_PER_DAY + 8 * 60 });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, daysAtSea: jour - 1 } } });
  }
  /** Joue la journée comme un joueur jusqu'au Test de Salissures, dont le dé est POSÉ à `de`. */
  function jusquAuxSalissures(de: number): CascadeStep | undefined {
    runSeaDay(get, set);
    let joue: CascadeStep | undefined;
    for (let i = 0; i < 40 && get().pendingCascade && !joue; i++) {
      const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
      avanceEtapeCascade(get, (st) => (st.kind === 'mer-salissures' ? de : undefined));
      if (cur?.kind === 'mer-salissures') joue = cur;
    }
    return joue;
  }
  /** Le dé de Salissures n'a qu'UNE surface (#1291) : aucune entrée de procès-verbal ne le recopie. */
  const entreeSalissures = () => (get().travelPlan?.procesVerbal ?? []).find((e) => e.id?.startsWith('mer-salissures'));
  /** Ce que le Test de Salissures dit au fil de la journée : ses faits de jauge et ses sans-objet. */
  const ditDesSalissures = () => (get().travelPlan?.sea?.lines ?? []).filter((e) => (e.sorte === 'fait' && e.fait.genre === 'jauge') || e.sorte === 'sansObjet');

  it('le septième jour ne déclenche aucun Test (MDG 13 l.148)', () => {
    jourDeMer(7);
    expect(jusquAuxSalissures(96)).toBeUndefined();
    expect(get().vessel!.fouling).toBeUndefined();
  });

  it('le Test est une ÉTAPE de la journée, tenue par le MONDE, sur l’Endurance du NAVIRE (MDG 12 l.60)', () => {
    jourDeMer();
    const st = jusquAuxSalissures(5);
    expect(st, 'le Test de la semaine passe par la porte des jets').toBeTruthy();
    expect(st!.worldOwner).toBe(true);
    expect(st!.actorId).toBeUndefined();
    expect(st!.difficulty).toBe('intermediaire');
    expect(st!.base).toBe(effectiveChar(get().travelPlan!.vehicle!, 'endurance'));
    expect(st!.target).toBe(effectiveChar(get().travelPlan!.vehicle!, 'endurance') + modificateurDeDifficulte('intermediaire', '4e'));
  });

  it('règle maison `mer-salissures-difficulte` (LDB 12 l.137) : la Difficulté éditée entre dans la cible', () => {
    banc.recomposer(catalogueDuBanc({ 'mer-salissures-difficulte': 'complexe' }));
    jourDeMer();
    const st = jusquAuxSalissures(5);
    expect(st!.difficulty).toBe('complexe');
    expect(st!.target).toBe(effectiveChar(get().travelPlan!.vehicle!, 'endurance') + modificateurDeDifficulte('complexe', '4e'));
  });

  it('deux GROUPES différents donnent la MÊME cible : seul le navire teste', () => {
    const cible = (groupe: Combatant[]) => {
      freshState();
      set({ party: groupe });
      jourDeMer();
      return jusquAuxSalissures(5)?.target;
    };
    const [a, b, c, d] = tousLesHerosDeScenario(idsDeTest);
    const faible = cible([{ ...a!, characteristics: { ...a!.characteristics, endurance: 20 } }]);
    expect(faible).toBeDefined();
    expect(cible([b!, c!, { ...d!, characteristics: { ...d!.characteristics, endurance: 70 } }])).toBe(faible);
  });

  it('la fenêtre du Test du navire s’ouvre chez l’hôte en solo', () => {
    jourDeMer();
    jusquAuxSalissures(96);
    expect(seatOwns(get(), 0, WORLD_STEP_OWNER), 'en solo, l’hôte tient le monde').toBe(true);
  });

  it('la Résilience d’un PJ ne bascule pas l’issue du Test du navire (LDB 17 l.21-24)', () => {
    jourDeMer();
    runSeaDay(get, set);
    let id: string | undefined;
    for (let i = 0; i < 40 && get().pendingCascade && !id; i++) {
      const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor];
      if (cur?.kind === 'mer-salissures') { id = cur.id; break; }
      avanceEtapeCascade(get);
    }
    expect(id, 'étape mer-salissures atteinte').toBeTruthy();
    get().jetLancer('cascade', id!);
    get().jetImposerLeResultat('cascade', 96, id!);
    const avant = get().party.map((h) => [h.resilience, h.fortune]);
    get().jetForcerLaReussite('cascade', id!);
    get().jetRelancer('cascade', id!);
    const st = get().pendingCascade!.participants.find((x) => x.id === id)!;
    expect(st.result?.success, 'l’échec du navire reste un échec').toBe(false);
    expect(get().party.map((h) => [h.resilience, h.fortune]), 'aucune ressource de héros dépensée').toEqual(avant);
  });

  it('aucun PJ apte : le Test du navire a lieu quand même, et la semaine est notée', () => {
    set({ party: get().party.map((h) => (blessuresSurLeProfil({ ...h, wounds: { ...h.wounds, current: 0 }, conditions: [...(h.conditions ?? []), { id: 'inconscient', value: 1 }] }))) } as never);
    expect(get().party.every((h) => isOutOfAction(h)), 'précondition : tout le groupe est hors de combat').toBe(true);
    jourDeMer();
    const st = jusquAuxSalissures(96);
    expect(st, 'le navire teste sans porteur de groupe').toBeTruthy();
    draineCascade(get);
    expect(get().vessel!.fouling).toEqual({ level: 1, lastTestDay: 11 });
  });

  it('échec → +1 niveau, semaine notée, le fait de jauge au fil de la journée, aucune entrée de procès-verbal', () => {
    jourDeMer();
    jusquAuxSalissures(96);
    expect(get().vessel!.fouling).toEqual({ level: 1, lastTestDay: 11 });
    const coque = get().travelPlan!.vehicle!;
    expect(ditDesSalissures()).toEqual([entreeDeFait(coque, { genre: 'jauge', cible: coque.id, camp: 'groupe', jauge: 'salissures', valeur: 1, total: 1 })]);
    expect(entreeSalissures()).toBeUndefined();
  });

  it('réussite → niveau inchangé, semaine notée, la rangée du Test le dit seule', () => {
    jourDeMer();
    jusquAuxSalissures(5);
    expect(get().vessel!.fouling).toEqual({ level: 0, lastTestDay: 11 });
    expect(ditDesSalissures()).toEqual([]);
    expect(entreeSalissures()).toBeUndefined();
  });

  it('échec au niveau MAXIMUM → niveau inchangé, le sans-objet dit la borne, aucun fait de jauge', () => {
    set({ vessel: { ...get().vessel!, fouling: { level: 5 } } });
    jourDeMer();
    jusquAuxSalissures(96);
    expect(get().vessel!.fouling).toEqual({ level: 5, lastTestDay: 11 });
    expect(ditDesSalissures()).toEqual([entreeSansObjet(get().travelPlan!.vehicle!, { motif: 'salissuresAuPire', niveau: 5 })]);
  });

  it('après sauvegarde, reprendre le même jour ne rejoue pas le Test, et le suivant tombe au seizième jour de mer', () => {
    jourDeMer();
    const plan = get().travelPlan!;
    expect(jusquAuxSalissures(96)).toBeDefined();
    const relecture = lireSave(JSON.stringify(snapshotSave(get(), '2026-11-20T00:00:00.000Z')), null);
    if (typeof relecture === 'string') throw new Error(relecture);
    const reprise = chargerLaSave(relecture).etat;
    set({ ...reprise, travelPlan: plan, pendingCascade: null });
    expect(jusquAuxSalissures(96)).toBeUndefined();
    expect(get().vessel!.fouling).toEqual({ level: 1, lastTestDay: 11 });

    for (const jour of [9, 15, 16]) {
      set({ pendingCascade: null, pendingRest: null });
      jourDeMer(jour);
      const test = jusquAuxSalissures(96);
      if (jour < 16) expect(test).toBeUndefined();
      else expect(test).toBeDefined();
    }
    expect(get().vessel!.fouling).toEqual({ level: 2, lastTestDay: 19 });
  });

  it('traversée commandée : la Salissure se résout sans fenêtre', () => {
    jourDeMer();
    set({ travelPlan: { ...get().travelPlan!, orders: { cadence: 'commande' } } });
    runSeaDay(get, set);
    expect(get().pendingCascade, 'traversée commandée = sans fenêtre (attendu validé en recette #1426)').toBeNull();
    expect(get().vessel!.fouling?.lastTestDay, 'le Test de la semaine a eu lieu').toBe(11);
    const pv = get().travelPlan?.log?.slice(-1)[0]?.entries ?? [];
    expect(pv.some((e) => e.id?.startsWith('mer-salissures')), 'le procès-verbal ne recopie pas le dé').toBe(false);
    const navire = get().travelPlan!.vehicle!.label;
    const traces = get().journal.filter((e) => e.sorte === 'jet' && texteOuNomDe(e).includes(t('sv.foulingTest')));
    expect(traces, 'le dé du navire a UNE surface : son entrée au journal (#1291)').toHaveLength(1);
    expect(texteOuNomDe(traces[0]!), 'l’entrée dit QUI lance (le navire) et QUOI (#1595)').toContain(navire);
    expect(traces[0]).toEqual(jetDe({ characteristic: 'endurance' }, { nom: null }));
  });
});

describe('Une journée de mer en vol ne se relance pas, la bande d’équipage reste dans sa séquence hôte (#4006)', () => {
  beforeEach(freshState);

  /** Les séquences `travelDay` vivantes, slot et pile confondus (`pendingCascade`/`suspendedCascades`). */
  const journeesVivantes = () => [get().pendingCascade, ...get().suspendedCascades].filter((c) => c?.purpose === 'travelDay');
  /** Une étape de la cascade, puis les reprises différées du banc (patron des sondes du jour). */
  const unPas = (poser?: PoseDe, choisir?: ChoisitCle) => { avanceEtapeCascade(get, poser, choisir); banc.reprendreTout(); };
  const affalerRate: PoseDe = (etape) => (etape.kind === 'testDEquipage' ? 99 : undefined);

  it('le péril d’auteur dont l’effet ouvre un Test parque le jour : sa clôture le reprend UNE fois, `daysAtSea` +1', () => {
    const perilMap: WorldMap = {
      ...carteDeMer,
      routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Froid mordant', chancePct: 100, effects: [{ type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' }] }] }],
    };
    set({ worldMap: perilMap } as never);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), perilMap.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 5 }, travelPlan: plan });
    runSeaDay(get, set);
    const jour = get().pendingCascade!;
    expect(jour.purpose, 'prémisse : le jour tient le slot').toBe('travelDay');
    for (let i = 0; i < 10 && get().pendingCascade?.purpose !== 'test'; i++) unPas();
    expect(get().pendingCascade?.purpose, 'prémisse : l’effet du péril ouvre sa séquence `test`').toBe('test');
    expect(get().suspendedCascades.map((c) => c.purpose), 'prémisse : le jour attend en pile').toEqual(['travelDay']);
    const curseurParque = get().suspendedCascades[0]!.cursor;
    expect(curseurParque, 'prémisse : le jour est parqué après son étape de péril').toBeGreaterThan(0);
    for (let i = 0; i < 10 && get().pendingCascade?.purpose === 'test'; i++) unPas();
    expect(journeesVivantes(), 'une seule journée vivante à la clôture du Test').toHaveLength(1);
    const repris = get().pendingCascade!;
    expect(repris.cursor).toBeGreaterThanOrEqual(curseurParque);
    expect(repris.participants.filter((st) => st.kind === 'perilDeScene' && st.committed), 'le péril déjà validé n’est pas rejoué').toHaveLength(1);
    expect(repris.participants.filter((st) => st.kind === 'merProgressionChoix' && st.options), 'un seul choix de Progression').toHaveLength(1);
    expect(get().suspendedCascades).toEqual([]);
    for (let i = 0; i < 40 && get().pendingCascade && !get().pendingRest; i++) {
      unPas();
      expect(journeesVivantes().length).toBeLessThanOrEqual(1);
    }
    expect(get().pendingRest, 'le jour se dénoue sur la halte').toBeTruthy();
    expect(get().travelPlan!.sea!.daysAtSea).toBe(1);
  });

  it('Ouragan nommé d’avance : la bande du coup à l’équipage (MDG 13 l.763) se joue dans le Test de l’événement, ouvert sous le jour en vol, que la pile rend ensuite à sa Progression', () => {
    seedBattleRng(1);
    setDesFixes(true);
    // Un héros reste debout après l'Ouragan : le groupe demeure viable jusqu'à la halte. LDB 18 l.15
    set({ party: get().party.map((h, i) => ({ ...h, ...(i === 0 ? { wounds: blessuresDeBase(200) } : {}), station: 'greement', skills: (h.skills ?? []).filter((s) => s.id !== 'voile') })) } as never);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'ouragan' } } } as never);
    runSeaDay(get, set);
    expect(get().pendingCascade?.purpose, 'prémisse : le Test d’équipage de l’Ouragan tient le slot').toBe('test');
    expect(get().suspendedCascades.map((c) => c.purpose), 'le jour en vol attend sous le Test').toEqual(['travelDay']);
    const curseurParque = get().suspendedCascades[0]!.cursor;
    const estBande = (x: CascadeStep) => x.kind === 'testDeclencheEnBande';
    const coupAuGreement = poseDuCritiqueDeNavire({ critique: 10 });
    const bandeVivante = () => [get().pendingCascade, ...get().suspendedCascades].some((c) => c?.participants.some(estBande));
    let bandeVue = false;
    let bandeDansLeTest = false;
    for (let i = 0; i < 20 && get().pendingCascade?.purpose === 'test'; i++) {
      expect(journeesVivantes(), 'une seule journée, en pile, pendant le Test de l’événement').toHaveLength(1);
      if (bandeVivante()) bandeVue = true;
      if (get().pendingCascade!.participants.some(estBande)) bandeDansLeTest = true;
      unPas((etape) => coupAuGreement(etape) ?? affalerRate(etape));
    }
    if (bandeVivante()) bandeVue = true;
    expect(bandeVue, 'prémisse : Affaler raté, le tirage des Critiques porte un coup à l’équipage, sa bande existe').toBe(true);
    expect(bandeDansLeTest, 'la bande rejoint la séquence du Test').toBe(true);
    for (const jour of journeesVivantes()) {
      expect(jour!.cursor, 'le jour reprend après l’événement déjà joué').toBeGreaterThanOrEqual(curseurParque);
      expect(jour!.participants.some(estBande), 'la bande ne passe pas dans le jour').toBe(false);
    }
    for (let i = 0; i < 40 && get().pendingCascade && !get().pendingRest; i++) unPas();
    expect(get().pendingRest).toBeTruthy();
    expect(get().travelPlan!.sea!.daysAtSea).toBe(1);
    expect(get().travelPlan!.log!.flatMap((j) => j.events ?? []).filter((e) => e.title === seaBoardEventById('ouragan', get().catalogue)!.label)).toHaveLength(1);
  });

  /* Le pilote du jour (`jouerLaJournee`) joue d'office l'étape de table de l'événement de bord : ce que son
   * applier ouvre suspend le jour, dont la clôture le reprend une fois. */
  const CADENCES = ['jourParJour', 'commande'] as const;
  /** Le montage des sondes du juge (#4006) : le gréement sans Voile, l'Humeur de Manann à −60, l'événement de bord
   *  dû ce jour. `sea` surcharge l'état de traversée (un événement nommé d'avance). */
  const monterLeJour = (graine: number, cadence: (typeof CADENCES)[number], sea: Partial<SeaVoyageState> = {}, daysToEvent = 1) => {
    freshState();
    set({
      party: get().party.map((h) => ({ ...h, station: 'greement', skills: (h.skills ?? []).filter((s) => s.id !== 'voile') })),
      vessel: { ...get().vessel!, jauges: { 'humeur-de-manann': { score: -60 } } },
    } as never);
    seedBattleRng(graine);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence })!;
    set({ vessel: { ...get().vessel!, daysToEvent }, travelPlan: { ...plan, sea: { ...plan.sea!, ...sea } } });
  };
  const jourDuMontage = (graine: number, cadence: (typeof CADENCES)[number], sea: Partial<SeaVoyageState> = {}) => {
    monterLeJour(graine, cadence, sea);
    runSeaDay(get, set);
  };
  /** Le jour du montage dont la table tire l'événement `id` : son dé tombe, à la face qui le désigne sous l'Humeur de Manann. */
  const jourOuLaTableTire = (id: string, cadence: (typeof CADENCES)[number], graine = 1) => {
    monterLeJour(graine, cadence);
    const face = garanti(seaBoardEventById(id, get().catalogue)!.max, id, 'borne haute de la rangée') - scoreDHumeur(get().vessel!.jauges, get().catalogue);
    const rng = battleRng();
    const tirer = rng.int.bind(rng);
    const des = vi.spyOn(rng, 'int').mockImplementationOnce((min, max) => { tirer(min, max); return face; });
    try {
      runSeaDay(get, set);
    } finally {
      des.mockRestore();
    }
  };
  /** L'événement de bord du jour est-il raconté (`travelPlan.evenements`, versé au procès-verbal à la clôture) ? */
  const evenementRaconte = (id: string) => [...(get().travelPlan!.evenements ?? []), ...(get().travelPlan!.log ?? []).flatMap((j) => j.events ?? [])]
    .some((e) => e.title === seaBoardEventById(id, get().catalogue)!.label);
  /** Une séquence vivante, slot ou pile, porte-t-elle une étape de ce `kind` à son curseur ? */
  const ouverte = (kind: string) => [get().pendingCascade, ...get().suspendedCascades].some((c) => c?.participants[c.cursor]?.kind === kind);
  const etapeAuSlot = () => get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind;
  const pile = () => get().suspendedCascades.map((c) => c.purpose);
  /** Les ouvertures de Poursuite au journal. */
  const ouverturesDePoursuite = () => get().journal.filter((e) => e.sorte === 'jalon' && e.jalon.flux === 'poursuite' && e.jalon.moment === 'ouverture').length;
  /** Joue la cascade jusqu'au slot libre ; rend la suite des `purpose` tenus au slot, sans répétition, et les
   *  `kind` des étapes jouées à la fenêtre. */
  const jusquAuSlotLibre = (poser?: PoseDe, choisir?: ChoisitCle) => {
    const vues: string[] = [];
    const etapes: string[] = [];
    for (let i = 0; i < 80 && get().pendingCascade; i++) {
      const p = get().pendingCascade!.purpose;
      if (vues[vues.length - 1] !== p) vues.push(p);
      expect(journeesVivantes().length, 'jamais deux journées vivantes').toBeLessThanOrEqual(1);
      etapes.push(etapeAuSlot() ?? '');
      unPas(poser, choisir);
    }
    expect(get().pendingCascade, 'la cascade se draine').toBeNull();
    return { vues, etapes };
  };
  /** Une journée comptée, une seule, dénouée sur la halte. */
  const uneJourneeComptee = (cas: string) => {
    expect(get().travelPlan!.sea!.daysAtSea, `une journée comptée (${cas})`).toBe(1);
    expect(get().travelPlan!.log, `le jour se dénoue une fois (${cas})`).toHaveLength(1);
    expect(get().pendingRest, `la halte du soir (${cas})`).toBeTruthy();
  };
  /** Joue la séquence `test` de l'événement tant qu'elle tient le slot : pendant ce temps, le jour attend en pile
   *  derrière son étape d'événement, sans Progression jouée, sans journée comptée ni halte ouverte. */
  const jouerLEvenement = (cas: string, poser?: PoseDe, choisir?: ChoisitCle) => {
    for (let i = 0; i < 40 && get().pendingCascade?.purpose === 'test'; i++) {
      const [jour] = journeesVivantes();
      expect(jour?.cursor, `le jour attend derrière son étape d’événement (${cas})`).toBe(1);
      expect(jour!.participants.some((x) => x.kind === 'equipage-progression' && x.committed), `aucune Progression jouée sous l’événement (${cas})`).toBe(false);
      expect(get().travelPlan!.sea!.daysAtSea, `aucune journée comptée sous l’événement (${cas})`).toBe(0);
      expect(get().pendingRest, `aucune halte sous l’événement (${cas})`).toBeNull();
      unPas(poser, choisir);
    }
  };

  it('Ouragan NATUREL : les avaries déterminent la Progression après le Test d’équipage', () => {
    for (const cadence of CADENCES) for (const d10 of [2, 7]) {
      const cas = `${cadence}, Gréement ${d10}`;
      jourOuLaTableTire('ouragan', cadence);
      expect(evenementRaconte('ouragan'), `prémisse (${cas}) : la table du jour tire l’Ouragan`).toBe(true);
      expect(ouverte('testDEquipage'), `prémisse (${cas}) : l’applier de la table ouvre le Test d’équipage`).toBe(true);
      expect(etapeAuSlot(), `le Test d’équipage tient le slot (${cas})`).toBe('testDEquipage');
      expect(pile(), `le jour attend sous le Test (${cas})`).toEqual(['travelDay']);
      const rng = battleRng();
      const tirer = rng.int.bind(rng);
      const deDuGreement = vi.spyOn(rng, 'int').mockImplementation((min, max) => {
        if (min === 1 && max === 10) return d10;
        if (min === 1 && max === 100) return 1;
        return tirer(min, max);
      });
      try {
        jouerLEvenement(cas, affalerRate);
      } finally {
        deDuGreement.mockRestore();
      }
      jusquAuSlotLibre((etape) => (etape.kind === 'equipage-progression' || etape.kind === 'equipage-orientation' ? 1 : undefined));
      uneJourneeComptee(cas);
      const recap = get().travelPlan!.log![0];
      expect(recap.sea!.progression, cas).toEqual(d10 === 7 ? { cause: 'avaries' } : { cause: 'test' });
      expect(recap.kmTo > recap.kmFrom, cas).toBe(d10 === 2);
    }
  });

  /** Ce que l'équipage de PJ devient au Test de l'événement du jour, avant sa Progression. */
  const CHUTES = {
    'tous sauf un à 0 Blessure, À terre': (h: Combatant, i: number) => (i > 0 ? { ...h, wounds: { ...h.wounds, current: 0 } } : h),
    'un seul à 0 Blessure, les autres debout': (h: Combatant, i: number) => (i === 0 ? { ...h, wounds: { ...h.wounds, current: 0 } } : h),
  } as const;
  it('Ouragan NATUREL où l’équipage de PJ tombe à 0 Blessure, À terre, sans être hors de combat : il tient ses rôles, joue la Progression du jour, et l’Orientation suit (MDG 14 l.39, MDG 13 l.66, LDB 18 l.15)', () => {
    for (const cadence of CADENCES) for (const [chute, tomber] of Object.entries(CHUTES)) {
      const cas = `${cadence}, ${chute}`;
      jourOuLaTableTire('ouragan', cadence);
      expect(evenementRaconte('ouragan'), `prémisse (${cas}) : la table du jour tire l’Ouragan`).toBe(true);
      let tombe = false;
      const chuteAuTest: PoseDe = (etape) => {
        if (etape.kind !== 'testDEquipage') return undefined;
        if (!tombe) { set({ party: get().party.map(tomber) } as never); tombe = true; }
        return 99;
      };
      const rng = battleRng();
      const tirer = rng.int.bind(rng);
      const deDuGreement = vi.spyOn(rng, 'int').mockImplementation((min, max) => {
        if (min === 1 && max === 10) return 2; // Gréement 2 : le navire reste mobile
        if (min === 1 && max === 100) return 1;
        return tirer(min, max);
      });
      try {
        jouerLEvenement(cas, chuteAuTest);
      } finally {
        deDuGreement.mockRestore();
      }
      expect(tombe, `prémisse (${cas}) : l’équipage tombe au Test de l’événement`).toBe(true);
      const { etapes } = jusquAuSlotLibre((etape) => (etape.kind === 'equipage-progression' || etape.kind === 'equipage-orientation' ? 1 : undefined));
      uneJourneeComptee(cas);
      const recap = get().travelPlan!.log![0];
      const testDeProgression = String(entreeDe('crewTestTypes', 'progression', get().catalogue)!.label);
      expect(etapes.includes('equipage-progression') || recap.lines.some(({ entree: e }) => e.sorte === 'testDEquipage' && e.libelle === testDeProgression), `l’équipage joue son Test de Progression (${cas})`).toBe(true);
      expect(recap.sea!.progression, `Progression appliquée (${cas})`).toEqual({ cause: 'test' });
      expect(recap.kmTo, `milles parcourus (${cas})`).toBeGreaterThan(recap.kmFrom);
      expect(etapes.includes('equipage-orientation') || reperesDe(recap.lines.map((l) => l.entree)).length > 0, `l’Orientation suit (${cas})`).toBe(true);
    }
  });

  it('événement de bord NATUREL à nœud `choix` (Vaisseau fantôme) puis à nœud `test` (Ouragan) : la halte s’ouvre après sa clôture, une journée comptée', () => {
    const montages = [{ evenement: 'vaisseau-fantome-litteralement', noeud: 'choixDeFlux' }, { evenement: 'ouragan', noeud: 'testDEquipage' }];
    for (const cadence of CADENCES) for (const { evenement, noeud } of montages) {
      const cas = `${cadence}, ${evenement}`;
      jourOuLaTableTire(evenement, cadence);
      expect(evenementRaconte(evenement), `prémisse (${cas}) : la table du jour tire l’événement`).toBe(true);
      expect(ouverte(noeud), `prémisse (${cas}) : l’applier de la table ouvre son nœud`).toBe(true);
      expect(etapeAuSlot(), `le nœud de l’événement tient le slot (${cas})`).toBe(noeud);
      expect(pile(), `le jour attend sous l’événement (${cas})`).toEqual(['travelDay']);
      jouerLEvenement(cas, affalerRate);
      jusquAuSlotLibre(affalerRate);
      uneJourneeComptee(cas);
    }
  });

  it('sommation NATURELLE (Cogue pirate) « fuir » : la Poursuite ouverte une fois, composée le jour même, une journée comptée', () => {
    const fuir: ChoisitCle = (etape) => (etape.kind === 'merPiratesSommation' ? 'fuir' : undefined);
    for (const cadence of CADENCES) {
      jourOuLaTableTire('cogue-pirate', cadence);
      expect(evenementRaconte('cogue-pirate'), `prémisse (${cadence}) : la table du jour tire la Cogue pirate`).toBe(true);
      expect(ouverte('merPiratesSommation'), `prémisse (${cadence}) : l’applier de la table ouvre la sommation`).toBe(true);
      expect(etapeAuSlot(), `la sommation tient le slot (${cadence})`).toBe('merPiratesSommation');
      expect(pile(), `le jour attend sous la sommation (${cadence})`).toEqual(['travelDay']);
      jouerLEvenement(cadence, undefined, fuir);
      expect(get().travelPlan!.sea!.crisis?.kind, `prémisse (${cadence}) : « fuir » pose la Poursuite`).toBe('poursuite');
      jusquAuSlotLibre(undefined, fuir);
      expect(ouverturesDePoursuite(), `la Poursuite ouverte une fois (${cadence})`).toBe(1);
      expect(get().travelPlan!.log![0]!.lines!.filter((l) => estMancheEnMer(l.entree)), `la manche de Poursuite se compose dans le jour de la sommation (${cadence})`).toHaveLength(1);
      uneJourneeComptee(cadence);
    }
  });

  it('sommation NATURELLE (Cogue pirate) « combattre » : le jour attend sous l’abordage et reprend une fois après la victoire', () => {
    const combattre: ChoisitCle = (etape) => (etape.kind === 'merPiratesSommation' ? 'combattre' : undefined);
    for (const cadence of CADENCES) {
      jourOuLaTableTire('cogue-pirate', cadence);
      expect(ouverte('merPiratesSommation'), `prémisse (${cadence}) : l’applier de la table ouvre la sommation`).toBe(true);
      expect(etapeAuSlot(), `la sommation tient le slot (${cadence})`).toBe('merPiratesSommation');
      unPas(undefined, combattre);
      expect(get().battle, `prémisse (${cadence}) : « combattre » ouvre l’abordage`).toBeTruthy();
      jouerLInitiative(get);
      expect(pile(), `le jour sous la carte d’abordage (${cadence})`).toEqual(['travelDay', 'affichage']);
      const battle = get().battle!;
      for (const c of battle.combatants) if (c.kind === 'ennemi') c.dead = true;
      set({ battle: { ...battle } });
      checkBattleOver(get, set);
      get().fenetreFermer('victoire');
      expect(get().travelPlan!.sea!.daysAtSea, `la victoire ne compte aucune journée (${cadence})`).toBe(0);
      const { vues } = jusquAuSlotLibre();
      expect(vues[0], `la carte d’abordage d’abord (${cadence})`).toBe('affichage');
      expect(vues.filter((p) => p === 'travelDay').length, `le jour repris au plus une fois au slot (${cadence})`).toBeLessThanOrEqual(1);
      uneJourneeComptee(cadence);
    }
  });

  const lignesDeMeteo = () => get().journal.filter(estLaMeteo).length;
  /** Les événements de bord racontés dans le jour en cours et dans les procès-verbaux clos. */
  const evenementsDeLaTraversee = () => [...(get().travelPlan!.evenements ?? []), ...(get().travelPlan!.log ?? []).flatMap((j) => j.events ?? [])];
  const racontes = (id: string) => evenementsDeLaTraversee().filter((e) => e.text === seaBoardEventById(id, get().catalogue)!.desc);

  it('Présage NOMMÉ d’avance (albatros, feu bleu ; réussi, raté) : le Test de Prière s’ouvre sous le jour en vol, puis le jour reprend, une seule Météo du jour, compteur retiré', () => {
    const prierManann = (x: CascadeStep) => !!x.stake && 'key' in x.stake && x.stake.key?.kind === 'mer-priere-manann';
    // Signe de l'écart d'Humeur de Manann selon l'issue (`sea-events.json`, MDG 15 l.157, l.173).
    const signes = { 'presage-divin-albatros': { reussi: 0, rate: -1 }, 'presage-divin-feu-bleu': { reussi: 1, rate: 0 } } as const;
    for (const cadence of CADENCES) for (const [presage, signe] of Object.entries(signes)) for (const issue of ['reussi', 'rate'] as const) {
      const cas = `${cadence}, ${presage}, ${issue}`;
      monterLeJour(1, cadence, { forcedEventId: presage }, 99);
      const [h, ...reste] = get().party;
      set({ party: [{ ...h, skills: [...(h.skills ?? []), { id: 'priere', characteristic: 'sociabilite', advances: 20 }], talents: [...h.talents, { talentId: 'beni', spec: 'manann', times: 1 }] }, ...reste] } as never);
      runSeaDay(get, set);
      expect(prierManann(get().pendingCascade!.participants[get().pendingCascade!.cursor]!), `le Test de Prière tient le slot (${cas})`).toBe(true);
      expect(pile(), `le jour attend sous le Test (${cas})`).toEqual(['travelDay']);
      const humeurAvant = scoreDHumeur(get().vessel!.jauges, get().catalogue);
      let prieres = 0;
      for (let i = 0; i < 80 && (get().pendingTest || get().pendingCascade); i++) {
        expect(journeesVivantes().length, `jamais deux journées vivantes (${cas})`).toBeLessThanOrEqual(1);
        if (get().pendingTest) {
          prieres++;
          expect(pile(), `le Test de Prière se joue sous le jour en vol (${cas})`).toEqual(['travelDay']);
          expect(get().travelPlan!.sea!.daysAtSea, `aucune journée comptée sous le Test (${cas})`).toBe(0);
          get().jetLancer('test');
          get().jetImposerLeResultat('test', issue === 'reussi' ? 1 : 99);
          get().jetValider('test');
        } else unPas();
      }
      expect(prieres, `un Test de Prière joué (${cas})`).toBe(1);
      expect(get().pendingCascade, `la cascade se draine (${cas})`).toBeNull();
      expect(Math.sign(scoreDHumeur(get().vessel!.jauges, get().catalogue) - humeurAvant), `l’issue du Test s’applique (${cas})`).toBe(signe[issue]);
      uneJourneeComptee(cas);
      expect(lignesDeMeteo(), `une seule Météo du jour (${cas})`).toBe(1);
      expect(racontes(presage), `le Présage raconté une fois (${cas})`).toHaveLength(1);
      expect(get().travelPlan!.sea!.forcedEventId, `l’événement nommé est consommé (${cas})`).toBeUndefined();
      expect(get().vessel!.daysToEvent, `le compteur est retiré : le délai suivant se tire le lendemain (${cas})`).toBeUndefined();
    }
  });

  it('le Présage nommé rend le jour aux Tests horaires de Contraction après la Prière (#4445)', () => {
    const id = 'presage-de-test';
    const label = 'Présage en mer';
    const benediction = { kind: 'talent', id: 'beni', spec: 'manann' } as const;
    const contagieuse = 'infection-de-test';
    const symptome = 'touxEternuements';
    poserLesEvenementsDeBord([{
      id, label, min: null, max: null, desc: 'Un albatros paraît.',
      consequence: {
        kind: 'test',
        test: { skill: { id: 'priere' }, difficulty: 'complexe', gate: benediction },
        reussite: EMPTY_FLOW,
        echec: EMPTY_FLOW,
      },
      source: { book: 'mer-des-griffes', page: 131 },
    }]);
    const { catalogue } = get();
    banc.recomposer(catalogueDeTest({
      ...livreDe(catalogue),
      'symptoms.json': [
        ...catalogue['symptoms.json'].filter((symptomeDeLaPartie) => symptomeDeLaPartie.id !== symptome),
        { id: symptome, type: 'symptoms', label: 'Toux', desc: 'La toux expose les personnes proches.', capabilities: { contagious: true } },
      ],
      'maladies.json': [...catalogue['maladies.json'], {
        id: contagieuse, type: 'maladies', label: 'Infection', desc: 'Infection contagieuse.', source: { book: 'livre-de-base', page: 1 },
        contractDifficulty: 'accessible',
        incubation: { dice: { n: 1, sides: 10 }, unit: 'days' },
        duration: { dice: { n: 1, sides: 10 }, unit: 'days' },
        symptoms: [{ symptomId: symptome }],
      }],
    }));

    monterLeJour(1, 'jourParJour', { forcedEventId: id }, 99);
    const debut = get().gameTime + 30;
    const duree = minutesUntilNext(debut, duskMinute());
    const maladie = contractDisease(contagieuse, { incubation: 'instant', duration: enJours(5) }, get().catalogue)!;
    const [pretre, ...compagnons] = get().party;
    set({
      gameTime: debut,
      vessel: { ...get().vessel!, porteurDeLEquipage: { diseases: [maladie] } },
      party: [
        { ...pretre, skills: [...(pretre.skills ?? []), { id: 'priere', characteristic: 'sociabilite', advances: 20 }], talents: [...pretre.talents, { talentId: 'beni', spec: 'manann', times: 1 }] },
        ...compagnons,
      ],
    });
    const pjs = get().party.map((h) => h.id).sort();

    runSeaDay(get, set);
    expect(get().pendingTest?.sujet?.skill?.id).toBe('priere');
    expect(pile()).toEqual(['travelDay']);
    expect(get().gameTime).toBe(debut);
    expect(get().pendingRest).toBeNull();
    get().jetLancer('test');
    get().jetImposerLeResultat('test', 1);
    get().jetValider('test');
    banc.reprendreTout();

    const heures = new Set<number>();
    const bandes = draineEtapes(get, 140, (etape) => {
      if (etape.kind !== 'contagion') return undefined;
      heures.add(get().gameTime - debut);
      return 1;
    }).filter((e) => e.kind === 'contagion');
    const nombreDHeures = Math.ceil(duree / 60);
    expect([...heures]).toEqual(Array.from({ length: nombreDHeures }, (_, heure) => heure * 60));
    expect(bandes.map((e) => e.participants!.map((r) => r.id).sort())).toEqual(Array(nombreDHeures).fill(pjs));
    expect(get().gameTime - debut).toBe(duree);
    expect(get().travelPlan?.sea?.tempsEnMer).toBeUndefined();
    expect(get().travelPlan?.log?.[0].events?.map((e) => e.title)).toEqual([label]);
    uneJourneeComptee('Prière et Contraction');
  });

  it('« Bateau endommagé » NOMMÉ d’avance : la bande du coup à l’équipage rejoint le jour en vol, qui se clôt une fois', () => {
    const estBande = (x: CascadeStep) => x.kind === 'testDeclencheEnBande';
    for (const cadence of CADENCES) {
      monterLeJour(1, cadence, { forcedEventId: 'bateau-endommage' });
      const hotes = new Set<string>();
      const releve = () => { for (const c of [get().pendingCascade, ...get().suspendedCascades]) if (c?.participants.some(estBande)) hotes.add(c.purpose); };
      lesDesA(3, 15, () => { // MDG 13 l.573-582
        runSeaDay(get, set);
        releve();
        for (let i = 0; i < 80 && get().pendingCascade; i++) { expect(journeesVivantes().length).toBeLessThanOrEqual(1); unPas(); releve(); }
      });
      // Traversée commandée : la journée de routine se joue d'un trait, la bande au procès-verbal du jour.
      if ((get().travelPlan!.log?.[0]?.entries ?? []).some((e) => e.id?.includes('testDeclencheEnBande'))) hotes.add('travelDay');
      expect([...hotes], `la bande rejoint le jour en vol, et lui seul (${cadence})`).toEqual(['travelDay']);
      uneJourneeComptee(cadence);
    }
  });

  it('sommation NOMMÉE d’avance (Cogue pirate, graines 3 et 7) « fuir » : une seule sommation sur la traversée du montage', () => {
    const fuir: ChoisitCle = (etape) => (etape.kind === 'merPiratesSommation' ? 'fuir' : undefined);
    for (const cadence of CADENCES) for (const graine of [3, 7]) {
      const cas = `${cadence}, graine ${graine}`;
      jourDuMontage(graine, cadence, { forcedEventId: 'cogue-pirate' });
      expect(etapeAuSlot(), `la sommation tient le slot (${cas})`).toBe('merPiratesSommation');
      expect(pile(), `le jour attend sous la sommation (${cas})`).toEqual(['travelDay']);
      const { etapes } = jusquAuSlotLibre(undefined, fuir);
      expect(etapes.filter((k) => k === 'merPiratesSommation'), `une seule sommation (${cas})`).toHaveLength(1);
      expect(racontes('cogue-pirate'), `la Cogue pirate racontée une fois (${cas})`).toHaveLength(1);
      expect(ouverturesDePoursuite(), `la Poursuite ouverte une fois (${cas})`).toBe(1);
      expect(get().travelPlan!.sea!.forcedEventId, `l’événement nommé est consommé (${cas})`).toBeUndefined();
      uneJourneeComptee(cas);
    }
  });

  it('nommé d’avance contre tiré à la table (Vaisseau fantôme, même départ) : même rang, même possession, même ligne, même pile ; seules différences : pas de rangée, pas de dé au procès-verbal, un tirage de moins', () => {
    const KIND = 'mer-evenement-de-bord';
    const EV = 'vaisseau-fantome-litteralement';
    for (const cadence of CADENCES) {
      const bras = (monter: () => void) => {
        monter();
        const [jour] = journeesVivantes();
        const rang = jour!.participants.findIndex((x) => x.kind === KIND);
        const etape = jour!.participants[rang]!;
        const releve = {
          rang, etape, slot: etapeAuSlot(), pile: pile(), curseur: jour!.cursor,
          lignes: get().journal.filter((l) => l.sorte === 'donnee' && l.cible.category === 'seaBoardEvents' && l.cible.id === EV),
          events: (get().travelPlan!.evenements ?? []).map((e) => ({ title: e.title, jet: e.jet })),
          forcedEventId: get().travelPlan!.sea!.forcedEventId,
          tirages: [battleRng().int(1, 1000), battleRng().int(1, 1000), battleRng().int(1, 1000)],
        };
        // Possession : l'étape posée seule au slot, telle qu'elle a été bâtie (sans son commit).
        const { committed: _c, outcome: _o, table, ...decl } = etape;
        const tableDeclaree = table ? (({ result: _r, ...d }) => d)(table) : undefined;
        freshState();
        startCascade(get, set, { title: 'possession', purpose: 'travelDay', steps: [{ ...decl, ...(tableDeclaree ? { table: tableDeclaree } : {}) } as never] });
        return { ...releve, proprietaire: modalOwnerOf(get() as never) };
      };
      const naturel = bras(() => jourOuLaTableTire(EV, cadence));
      expect(naturel.etape.table?.result?.id, `prémisse (${cadence}) : la table du jour tire le Vaisseau fantôme`).toBe(EV);
      const nomme = bras(() => jourDuMontage(1, cadence, { forcedEventId: EV }));
      expect(nomme.rang, `même rang dans le jour (${cadence})`).toBe(naturel.rang);
      expect([nomme.etape.worldOwner, nomme.etape.actorId], `même possession déclarée (${cadence})`).toEqual([true, undefined]);
      expect([naturel.etape.worldOwner, naturel.etape.actorId]).toEqual([true, undefined]);
      expect([nomme.proprietaire, naturel.proprietaire], `même propriétaire de la fenêtre (${cadence})`).toEqual([WORLD_STEP_OWNER, WORLD_STEP_OWNER]);
      expect(naturel.lignes, `prémisse (${cadence}) : une ligne de conséquence`).toHaveLength(1);
      expect(nomme.lignes, `même ligne au journal (${cadence})`).toEqual(naturel.lignes);
      expect([nomme.slot, nomme.pile, nomme.curseur], `même slot et même pile après le commit (${cadence})`).toEqual([naturel.slot, naturel.pile, naturel.curseur]);
      expect(nomme.forcedEventId, `l’événement nommé est consommé (${cadence})`).toBeUndefined();
      // Les trois différences, aucun dé n'étant tombé.
      expect([nomme.etape.table, nomme.etape.stake], `pas de rangée de table ni d’enjeu de tirage (${cadence})`).toEqual([undefined, undefined]);
      expect(naturel.etape.stake).toBeDefined();
      expect(naturel.events, `le dé au procès-verbal du tiré (${cadence})`).toEqual([{ title: seaBoardEventById(EV, get().catalogue)!.label, jet: { naturel: expect.any(Number), effectif: expect.any(Number) } }]);
      expect(nomme.events, `pas de dé au procès-verbal du nommé (${cadence})`).toEqual([{ title: seaBoardEventById(EV, get().catalogue)!.label, jet: undefined }]);
      expect(nomme.tirages.slice(1), `un tirage du générateur de moins (${cadence})`).toEqual(naturel.tirages.slice(0, 2));
    }
  });

  it('un événement nommé pendant qu’une étape tirée attend son commit : la rangée tirée se joue, l’événement nommé reste posé et se joue au jour suivant', () => {
    const NOMME = 'presage-divin-feu-bleu'; // sans Prêtre de Manann à bord : aucune conséquence (`sea-events.json`)
    const perilMap: WorldMap = {
      ...carteDeMer,
      routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Froid mordant', chancePct: 100, effects: [{ type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' }] }] }],
    };
    set({ worldMap: perilMap } as never);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), perilMap.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 1 }, travelPlan: plan });
    runSeaDay(get, set);
    for (let i = 0; i < 10 && get().pendingCascade?.purpose !== 'test'; i++) unPas();
    const [jour] = journeesVivantes();
    expect(pile(), 'prémisse : le Test du péril parque le jour').toEqual(['travelDay']);
    expect(jour!.participants[jour!.cursor]?.kind, 'prémisse : l’étape d’événement tirée attend son commit').toBe('mer-evenement-de-bord');
    expect(jour!.participants[jour!.cursor]?.table, 'prémisse : c’est l’étape de table').toBeDefined();
    set({ travelPlan: { ...get().travelPlan!, sea: { ...get().travelPlan!.sea!, forcedEventId: NOMME } } } as never);
    jusquAuSlotLibre();
    expect(racontes(NOMME), 'le jour joue sa rangée tirée, pas l’événement nommé').toHaveLength(0);
    expect(evenementsDeLaTraversee(), 'la rangée tirée est racontée').toHaveLength(1);
    expect(get().travelPlan!.sea!.forcedEventId, 'l’événement nommé reste posé').toBe(NOMME);
    get().fenetreValider('repos');
    jusquAuSlotLibre();
    expect(racontes(NOMME), 'le jour suivant joue l’événement nommé').toHaveLength(1);
    expect(get().travelPlan!.sea!.forcedEventId).toBeUndefined();
  });

  it('une séquence `test` close sous la halte, en mer, ne bâtit aucune journée (nœud `choix` d’un Flow)', () => {
    const choix = { kind: 'choix', invite: 'Payer', options: [{ id: 'oui', label: 'Oui', flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'oui', value: true } } }, { id: 'non', label: 'Non' }] } as never;
    for (const cadence of CADENCES) {
      freshState();
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence })!;
      set({ vessel: { ...get().vessel!, daysToEvent: 9 }, travelPlan: plan });
      runSeaDay(get, set);
      for (let i = 0; i < 150 && get().pendingCascade && !get().pendingRest; i++) unPas();
      expect(get().pendingRest, `prémisse (${cadence}) : la halte du soir attend`).toBeTruthy();
      const avant = { meteo: lignesDeMeteo(), jours: get().travelPlan!.sea!.daysAtSea, log: get().travelPlan!.log?.length };
      jouerFlowEntier(runFlow(get, set, choix, 'Décision'));
      expect([get().pendingCascade?.purpose, etapeAuSlot()], `prémisse (${cadence}) : le choix ouvre sa séquence \`test\``).toEqual(['test', 'choixDeFlux']);
      unPas(undefined, (e) => (e.kind === 'choixDeFlux' ? 'oui' : undefined));
      expect(get().flags.oui, `prémisse (${cadence}) : la branche est jouée`).toBe(true);
      expect(get().pendingCascade, `aucune journée bâtie à la clôture (${cadence})`).toBeNull();
      expect({ meteo: lignesDeMeteo(), jours: get().travelPlan!.sea!.daysAtSea, log: get().travelPlan!.log?.length }, `ni météo annoncée, ni journée comptée (${cadence})`).toEqual(avant);
      expect(get().pendingRest, `la halte attend toujours (${cadence})`).toBeTruthy();
    }
  });

  it('ouverture puis combat (Puissant monstre marin) : derrière le combat, la pile est [travelDay, affichage]', () => {
    for (const cadence of CADENCES) {
      jourOuLaTableTire('puissant-monstre-marin', cadence);
      expect(evenementRaconte('puissant-monstre-marin'), `prémisse (${cadence}) : la table du jour tire le Puissant monstre marin`).toBe(true);
      expect(get().battle, `prémisse (${cadence}) : le combat est ouvert`).toBeTruthy();
      expect(pile(), `le jour dessous, la carte que l’applier a ouverte dessus (${cadence})`).toEqual(['travelDay', 'affichage']);
    }
  });

  it('une séquence `test` close pendant le combat naval, ennemis hors de combat : le combat se conclut, aucune journée bâtie', () => {
    const choix = { kind: 'choix', invite: 'Payer', options: [{ id: 'oui', label: 'Oui', flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'oui', value: true } } }, { id: 'non', label: 'Non' }] } as never;
    for (const cadence of CADENCES) {
      jourOuLaTableTire('puissant-monstre-marin', cadence);
      expect(get().battle, `prémisse (${cadence}) : le Puissant monstre marin ouvre le combat`).toBeTruthy();
      for (let i = 0; i < 50 && get().pendingCascade; i++) unPas();
      expect(get().pendingCascade, `prémisse (${cadence}) : les dés du début de round sont joués`).toBeNull();
      const avant = { meteo: lignesDeMeteo(), jours: get().travelPlan!.sea!.daysAtSea, pile: pile() };
      const b = get().battle!;
      set({ battle: { ...b, combatants: b.combatants.map((c) => (c.kind === 'heros' ? c : { ...c, dead: true })) } } as never);
      jouerFlowEntier(runFlow(get, set, choix, 'Décision'));
      expect([get().pendingCascade?.purpose, etapeAuSlot()], `prémisse (${cadence}) : le choix ouvre sa séquence \`test\``).toEqual(['test', 'choixDeFlux']);
      unPas(undefined, (e) => (e.kind === 'choixDeFlux' ? 'oui' : undefined));
      expect(get().flags.oui, `prémisse (${cadence}) : la branche est jouée`).toBe(true);
      for (let i = 0; i < 10 && get().pendingCascade; i++) unPas();
      expect(get().battle?.over, `le combat se conclut (${cadence})`).toBe('victoire');
      expect(get().pendingCascade, `aucune journée au slot (${cadence})`).toBeNull();
      expect({ meteo: lignesDeMeteo(), jours: get().travelPlan!.sea!.daysAtSea, pile: pile() }, `ni météo annoncée, ni journée comptée, le jour toujours en pile (${cadence})`).toEqual(avant);
    }
  });

  describe('péril d’AUTEUR en traversée COMMANDÉE : ce que son effet ouvre passe avant le reste du jour', () => {
    const MALADIE = 'blessure-purulente';
    const perilMap = (effects: NonNullable<WorldMap['routes'][number]['perils']>[number]['effects']): WorldMap => ({
      ...carteDeMer, routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Fièvre', chancePct: 100, effects }] }],
    });
    const traverser = () => {
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], { cadence: 'commande' })!;
      set({ vessel: { ...get().vessel!, daysToEvent: 5 }, travelPlan: plan });
      runSeaDay(get, set);
    };
    const porteurs = () => get().party.filter((h) => (h.diseases ?? []).some((d) => d.id === MALADIE));
    const titreDeMaladie = t('eff.titreDeMaladie', { disease: 'Blessure Purulente' });

    it('[inflictDisease, exposureNight] : la maladie, son dé, puis le Test passent avant le jour, qui se dénoue une fois', () => {
      set({ worldMap: perilMap([{ type: 'inflictDisease', disease: MALADIE }, { type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' }]) } as never);
      traverser();
      expect(porteurs(), 'prémisse : la maladie est contractée').toHaveLength(1);
      expect(get().pendingCascade?.title, 'la révélation de la maladie tient le slot').toBe(titreDeMaladie);
      expect(pile(), 'le jour attend sous elle').toEqual(['travelDay']);
      expect(get().suspendedCascades[0]!.cursor, 'le jour parqué juste après son péril').toBe(1);
      expect(jusquAuSlotLibre().vues, 'la révélation, puis le Test ; le jour reprend sans fenêtre').toEqual(['affichage', 'test']);
      uneJourneeComptee('commande');
      expect(desDuPeril('Fièvre'), 'le péril joué une fois').toBe(1);
    });

    it('[inflictDisease, transition] : la révélation se montre avant la transition, puis le jour tronqué se dénoue une fois, voyage interrompu', () => {
      const scene = (id: string) => { const s = emptyScene('scene-test', 2, 2); s.id = id; s.label = id; return s; };
      const vessel = get().vessel;
      get().chargerLeProjet({ scenes: [scene('port-a'), scene('port-b'), scene('ilot')], entryId: 'port-a', worldMap: perilMap([{ type: 'inflictDisease', disease: MALADIE }, { type: 'transition', scene: { id: 'ilot' } }]), projet: null });
      set({ vessel } as never); // lancerLaScene remet le vessel de campagne — repose-le
      traverser();
      expect(get().scene!.id, 'la transition attend le dé de la maladie').toBe('port-a');
      expect(get().pendingCascade?.title, 'la révélation tient le slot').toBe(titreDeMaladie);
      expect(pile(), 'le jour attend sous elle').toEqual(['travelDay']);
      expect(get().travelPlan!.sea!.daysAtSea, 'aucune journée comptée avant la révélation').toBe(0);
      jusquAuSlotLibre();
      uneJourneeComptee('commande');
      expect(get().travelPlan!.interrupted, 'le voyage reste interrompu').toBe(true);
      expect(get().scene!.id).toBe('ilot');
    });
  });

  for (const geste of ['Suivant', 'Tout résoudre'] as const) it(`péril d’auteur [transition] en jour par jour, par « ${geste} », scène d’arrivée sans carte d’entrée ni rencontre : le jour tronqué se dénoue au même geste (#4075)`, () => {
    const scene = (id: string) => { const s = emptyScene('scene-test', 2, 2); s.id = id; s.label = id; return s; };
    const vessel = get().vessel;
    get().chargerLeProjet({ scenes: [scene('port-a'), scene('port-b'), scene('ilot')], entryId: 'port-a', worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Écueil', chancePct: 100, effects: [{ type: 'transition', scene: { id: 'ilot' } }] }] }] }, projet: null });
    set({ vessel } as never); // lancerLaScene remet le vessel de campagne — repose-le
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 5 }, travelPlan: plan });
    runSeaDay(get, set);
    expect([get().pendingCascade?.purpose, etapeAuSlot()], 'prémisse : le péril tient le slot, en tête du jour').toEqual(['travelDay', 'perilDeScene']);
    if (geste === 'Suivant') unPas(); else { get().jetLancer('cascade'); banc.reprendreTout(); }
    expect(get().scene!.id, 'prémisse : la transition mène à la scène d’arrivée').toBe('ilot');
    expect(get().travelPlan?.interrupted, 'le plan est interrompu').toBe(true);
    expect(get().pendingCascade?.purpose, 'au slot, l’entretien du soir que le dénouement du jour ouvre').toBe('seaScorbut');
    expect(pile(), 'la pile est vide : le jour tronqué s’est dénoué au même geste').toEqual([]);
    expect(get().travelPlan!.sea!.daysAtSea, 'aucune journée comptée sous l’entretien').toBe(0);
    jusquAuSlotLibre();
    uneJourneeComptee('jourParJour');
    expect(get().travelPlan!.interrupted, 'le voyage reste interrompu').toBe(true);
  });

  it('un jour tronqué par un péril d’auteur après un jour joué : son relevé ne porte aucune cause de Progression, pas celle de la veille', () => {
    const scene = (id: string) => { const s = emptyScene('scene-test', 2, 2); s.id = id; s.label = id; return s; };
    const vessel = get().vessel;
    get().chargerLeProjet({ scenes: [scene('port-a'), scene('port-b'), scene('ilot')], entryId: 'port-a', worldMap: carteDeMer, projet: null });
    set({ vessel } as never); // lancerLaScene remet le vessel de campagne — repose-le
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 5 }, travelPlan: plan });
    runSeaDay(get, set);
    jusquAuSlotLibre(affalerRate);
    expect(get().travelPlan!.log![0].sea!.progression, 'prémisse : le premier jour a joué sa Progression').toBeDefined();
    set({ pendingRest: null, worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Écueil', chancePct: 100, effects: [{ type: 'transition', scene: { id: 'ilot' } }] }] }] } } as never);
    runSeaDay(get, set);
    expect(etapeAuSlot(), 'prémisse : le péril tient le slot, en tête du jour').toBe('perilDeScene');
    jusquAuSlotLibre();
    expect(get().travelPlan!.interrupted, 'prémisse : le péril a tronqué le jour').toBe(true);
    const [, tronque] = get().travelPlan!.log!;
    expect(tronque.sea).toMatchObject({ hullDelta: expect.any(Number) });
    expect(tronque.sea!.progression).toBeUndefined();
  });

  /** Le jour de mer dont le premier péril joue `effects(priant)` (le priant a Prière à 200 avances, sa Petite Prière
   *  exaucée d'office) et dont le second, qui survient toujours, pose `encore` ; joué jusqu'au slot libre, chaque combat
   *  gagné sur-le-champ. */
  const jourAuxPerils = (cadence: (typeof CADENCES)[number], effects: (priant: string) => Effect[]) => {
    const scene = (id: string) => { const s = emptyScene('scene-test', 2, 2); s.id = id; s.label = id; return s; };
    const vessel = get().vessel;
    const priant = get().party[0]!;
    get().chargerLeProjet({ scenes: [scene('port-a'), scene('port-b'), scene('ilot')], entryId: 'port-a', worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], perils: [
      { label: 'Sanctuaire', chancePct: 100, effects: effects(priant.id) },
      { label: 'Encore', chancePct: 100, effects: [{ type: 'setFlag', flag: 'encore' }] },
    ] }] }, projet: null });
    set({ vessel, party: get().party.map((h) => (h.id === priant.id ? { ...h, skills: [...(h.skills ?? []), { id: 'priere', characteristic: 'sociabilite', advances: 200 } as never] } : h)) } as never); // lancerLaScene remet le vessel de campagne — repose-le
    reglerLaPartie('priere-petites', true);
    seedBattleRng(1);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], { cadence })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 5 }, travelPlan: plan });
    runSeaDay(get, set);
    let combats = 0;
    for (let i = 0; i < 5 && (get().battle || get().pendingCascade); i++) {
      if (get().battle) {
        combats += 1;
        const battle = get().battle!;
        for (const c of battle.combatants) if (c.kind === 'ennemi') c.dead = true;
        set({ battle: { ...battle } });
        checkBattleOver(get, set);
        get().fenetreFermer('victoire');
        banc.reprendreTout();
      } else jusquAuSlotLibre();
    }
    return { combats };
  };
  const priere = (priant: string, reward: FlowDeScene): Effect => ({ type: 'petitePriere', heroId: priant, reward });

  /** Les deux branches du nœud quittent la mer pour l'îlot. */
  const quitteLaMer: FlowDeScene = { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'setFlag', flag: 'branche' } }, { kind: 'effet', effet: { type: 'transition', scene: { id: 'ilot' } } }] };
  const NOEUDS_QUI_QUITTENT: { noeud: string; reward: FlowDeScene }[] = [
    { noeud: 'test', reward: { kind: 'test', test: { characteristic: 'force' }, reussite: quitteLaMer, echec: quitteLaMer } },
    { noeud: 'choix', reward: { kind: 'choix', invite: 'Prier encore', options: [{ id: 'oui', label: 'Oui', flow: quitteLaMer }, { id: 'non', label: 'Non', flow: quitteLaMer }] } },
    { noeud: 'si', reward: { kind: 'si', condition: { kind: 'always' }, alors: quitteLaMer } },
  ];
  for (const cadence of CADENCES) for (const { noeud, reward } of NOEUDS_QUI_QUITTENT) it(`cadence ${cadence}, péril d’auteur dont le nœud \`${noeud}\` change de scène dans sa branche : comme la transition au premier niveau, le voyage s’interrompt, le péril restant tombe, le jour se dénoue une fois (#4115)`, () => {
    jourAuxPerils(cadence, (priant) => [priere(priant, reward)]);
    expect(get().flags.branche, `prémisse (${noeud}) : la branche du nœud est jouée`).toBe(true);
    expect(get().scene!.id, `la branche a changé de scène (${noeud})`).toBe('ilot');
    expect(get().travelPlan!.interrupted, `le voyage est interrompu (${noeud})`).toBe(true);
    expect(get().flags.encore, `le péril restant n’est pas joué (${noeud})`).toBeUndefined();
    expect(pile(), `rien ne reste en pile (${noeud})`).toEqual([]);
    uneJourneeComptee(`${cadence}, ${noeud}`);
  });

  /** Un combat sur le pont (`combatEnMer`) : une créature de fixture, posée au registre le temps du test. */
  const combatSurLePont: Effect = { type: 'ops', on: 'navire', ops: [{ op: 'combatEnMer', adversaire: { id: 'monstre-de-fixture', nombre: 1 } }] } as never;
  const monstreDeFixture: CreatureData = {
    id: 'monstre-de-fixture', type: 'creatures', label: 'Monstre de fixture', title: null, folder: null,
    char: { 'capacite-de-combat': 30, force: 30, endurance: 30, agilite: 30, initiative: 30 }, traits: [],
    skills: [], talents: [], optionals: [], trappings: [], spells: [],
    appearance: { species: 'humain' }, followsCharacterRules: false,
    source: { book: 'livre-de-base', page: 1 },
  } as unknown as CreatureData;
  const COMBATS: { niveau: string; effects: (priant: string) => Effect[] }[] = [
    { niveau: 'premier niveau', effects: () => [combatSurLePont] },
    { niveau: 'branche `si`', effects: (priant) => [priere(priant, { kind: 'si', condition: { kind: 'always' }, alors: { kind: 'effet', effet: combatSurLePont } })] },
    { niveau: 'branche `test`', effects: (priant) => [priere(priant, { kind: 'test', test: { characteristic: 'force' }, reussite: { kind: 'effet', effet: combatSurLePont }, echec: { kind: 'effet', effet: combatSurLePont } })] },
  ];
  for (const cadence of CADENCES) for (const { niveau, effects } of COMBATS) it(`cadence ${cadence}, péril d’auteur qui ouvre un combat sur le pont (${niveau}) : après la victoire, le voyage est interrompu, le péril restant tombe, le jour se dénoue une fois (#4115)`, () => {
    const originales = [...creatures];
    setDataset('creatures', [...originales, monstreDeFixture]);
    onTestFinished(() => setDataset('creatures', originales));
    const { combats } = jourAuxPerils(cadence, effects);
    expect(combats, `prémisse (${niveau}) : le combat s’est ouvert, une fois`).toBe(1);
    expect(get().travelPlan!.interrupted, `le voyage est interrompu (${niveau})`).toBe(true);
    expect(get().flags.encore, `le péril restant n’est pas joué (${niveau})`).toBeUndefined();
    expect([get().pendingCascade, pile()], `rien ne reste en vol (${niveau})`).toEqual([null, []]);
    uneJourneeComptee(`${cadence}, ${niveau}`);
  });

  /** Une transition vers la scène du départ ne la quitte pas : au premier niveau comme dans une branche. */
  const resteAuPort: Effect = { type: 'transition', scene: { id: 'port-a' } };
  const RESTENT: { niveau: string; effects: (priant: string) => Effect[] }[] = [
    { niveau: 'premier niveau', effects: () => [resteAuPort] },
    { niveau: 'branche `si`', effects: (priant) => [priere(priant, { kind: 'si', condition: { kind: 'always' }, alors: { kind: 'effet', effet: resteAuPort } })] },
  ];
  for (const cadence of CADENCES) for (const { niveau, effects } of RESTENT) it(`cadence ${cadence}, transition vers la scène du départ (${niveau}) : le voyage continue, le péril suivant joué, le jour se dénoue une fois (#4115)`, () => {
    jourAuxPerils(cadence, effects);
    expect(get().scene!.id, `prémisse (${niveau}) : le groupe est dans la scène du départ`).toBe('port-a');
    expect(get().travelPlan!.interrupted, `le voyage n’est pas interrompu (${niveau})`).toBe(false);
    expect(get().flags.encore, `le péril suivant est joué (${niveau})`).toBe(true);
    uneJourneeComptee(`${cadence}, ${niveau}`);
  });

  for (const geste of ['Suivant', 'Tout résoudre'] as const) it(`péril d’auteur suivi d’un combat en tête du jour tenu au slot, par « ${geste} » : le jour attend sous le combat ; après la victoire, il reprend chez son pilote et se dénoue une fois (#4075)`, () => {
    const vessel = get().vessel;
    const port = emptyScene('port-a', 2, 2);
    get().chargerLeProjet({ scenes: [port, sceneDuKraken()], entryId: port.id, worldMap: combatPeril, projet: null });
    set({ vessel });
    // Le péril mène à la scène ; le Flow joué sous son applier ouvre la rencontre locale.
    const passages = applierQuiOuvre('perilDeScene', { kind: 'effet', effet: { type: 'startCombat', encounter: { id: 'enc-kraken' } } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), combatPeril.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 5 }, travelPlan: plan });
    runSeaDay(get, set);
    expect([get().pendingCascade?.purpose, get().pendingCascade?.cursor, etapeAuSlot()], 'prémisse : le péril tient le slot, en tête du jour').toEqual(['travelDay', 0, 'perilDeScene']);
    if (geste === 'Suivant') unPas(); else { get().jetLancer('cascade'); banc.reprendreTout(); }
    expect(passages.n, 'le péril a été joué une fois').toBe(1);
    expect(get().battle, 'le combat d’auteur est ouvert').toBeTruthy();
    expect(get().pendingCascade, 'le slot est libre pour le combat').toBeNull();
    expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor, c.participants.length]), 'le jour attend en pile, fini').toEqual([['travelDay', 1, 1]]);
    expect(get().travelPlan!.sea!.daysAtSea, 'aucune journée comptée sous le combat').toBe(0);
    expect(get().pendingRest, 'aucune halte sous le combat').toBeNull();
    const battle = get().battle!;
    for (const c of battle.combatants) if (c.kind === 'ennemi') c.dead = true;
    set({ battle: { ...battle } });
    checkBattleOver(get, set);
    get().fenetreFermer('victoire');
    banc.reprendreTout();
    expect(get().battle, 'la victoire ferme le combat').toBeNull();
    expect(get().suspendedCascades, 'le jour a quitté la pile').toEqual([]);
    expect(get().pendingCascade?.purpose, 'au slot, l’entretien du soir que le dénouement du jour ouvre').toBe('seaScorbut');
    expect(get().travelPlan!.sea!.daysAtSea, 'aucune journée comptée sous l’entretien').toBe(0);
    expect(jusquAuSlotLibre().vues, 'l’entretien du soir, seul').toEqual(['seaScorbut']);
    uneJourneeComptee(geste);
  });

  describe('péril d’auteur à maladie en jour par jour, le jour tenu au slot : la carte de maladie se montre (#4075)', () => {
    const MALADIE = 'blessure-purulente';
    const titreDeMaladie = t('eff.titreDeMaladie', { disease: 'Blessure Purulente' });
    const scene = (id: string) => { const s = emptyScene('scene-test', 2, 2); s.id = id; s.label = id; return s; };
    /** Le jour de mer au slot, son péril d'auteur en tête. */
    const jourAuSlot = (effects: NonNullable<WorldMap['routes'][number]['perils']>[number]['effects']) => {
      const vessel = get().vessel;
      get().chargerLeProjet({ scenes: [scene('port-a'), scene('port-b'), scene('ilot')], entryId: 'port-a', worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Fièvre', chancePct: 100, effects }] }] }, projet: null });
      set({ vessel } as never); // lancerLaScene remet le vessel de campagne — repose-le
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], { cadence: 'jourParJour' })!;
      set({ vessel: { ...get().vessel!, daysToEvent: 5 }, travelPlan: plan });
      runSeaDay(get, set);
      expect([get().pendingCascade?.purpose, etapeAuSlot()], 'prémisse : le péril tient le slot, en tête du jour').toEqual(['travelDay', 'perilDeScene']);
      expect(get().pendingCascade!.participants.length, 'prémisse : le péril est en MILIEU de jour').toBeGreaterThan(1);
    };
    const porteurs = () => get().party.filter((h) => (h.diseases ?? []).some((d) => d.id === MALADIE));
    const cartesVivantes = () => [get().pendingCascade, ...get().suspendedCascades].filter((c) => c?.title === titreDeMaladie);
    /** La carte au curseur du slot, le jour en pile derrière son péril ; fermée, plus aucune carte vivante. */
    const laCarteSeMontreUneFois = (cas: string) => {
      const carte = get().pendingCascade;
      expect([carte?.purpose, carte?.title, carte?.cursor], `la carte de maladie est au curseur du slot (${cas})`).toEqual(['affichage', titreDeMaladie, 0]);
      expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor]), `le jour attend en pile derrière son péril (${cas})`).toEqual([['travelDay', 1]]);
      expect(get().travelPlan!.sea!.daysAtSea, `aucune journée comptée sous la carte (${cas})`).toBe(0);
      expect(porteurs(), `prémisse (${cas}) : la maladie est contractée`).toHaveLength(1);
      unPas();
      expect(cartesVivantes(), `la carte fermée ne revient pas (${cas})`).toEqual([]);
      jusquAuSlotLibre();
      expect(cartesVivantes(), `la carte se montre une fois (${cas})`).toEqual([]);
      uneJourneeComptee(cas);
    };

    for (const geste of ['Suivant', 'Tout résoudre'] as const) it(`[inflictDisease], par « ${geste} » : la carte tient le slot, une fois, puis le jour reprend chez son pilote et se dénoue une fois`, () => {
      jourAuSlot([{ type: 'inflictDisease', disease: MALADIE }]);
      if (geste === 'Suivant') unPas(); else { get().jetLancer('cascade'); banc.reprendreTout(); }
      laCarteSeMontreUneFois(geste);
    });

    it('[inflictDisease, transition], par « Suivant » : la carte se montre avant la transition, une fois, puis le jour tronqué se dénoue une fois', () => {
      jourAuSlot([{ type: 'inflictDisease', disease: MALADIE }, { type: 'transition', scene: { id: 'ilot' } }]);
      unPas();
      expect(get().scene!.id, 'la transition attend le dé de la maladie').toBe('port-a');
      const carte = get().pendingCascade;
      expect([carte?.purpose, carte?.title, carte?.cursor], 'la carte de maladie est au curseur du slot').toEqual(['affichage', titreDeMaladie, 0]);
      expect(get().suspendedCascades.map((c) => [c.purpose, c.participants[c.cursor]?.kind]), 'le jour attend en pile, sur le dé').toEqual([['travelDay', 'temps-de-maladie']]);
      expect(get().travelPlan!.sea!.daysAtSea, 'aucune journée comptée sous la carte').toBe(0);
      unPas();
      expect(cartesVivantes(), 'la carte fermée ne revient pas').toEqual([]);
      jusquAuSlotLibre();
      uneJourneeComptee('transition');
      expect(get().scene!.id).toBe('ilot');
      expect(get().travelPlan!.interrupted, 'le voyage est interrompu').toBe(true);
    });

    it('la bande du coup à l’équipage émise sous le jour tenu au slot rejoint le jour, elle n’ouvre pas sa séquence', () => {
      jourAuSlot([{ type: 'inflictDisease', disease: MALADIE }]);
      const jour = get().pendingCascade!;
      expect(jour.piloteImmediat, 'prémisse : le jour est tenu au slot par son pilote à contexte').toBeDefined();
      set({ party: get().party.map((h) => ({ ...h, station: 'greement' })) } as never);
      expect(get().travelPlan!.vehicle, 'prémisse : la coque du voyage').toBeDefined();
      setDesFixes(true);
      ouvrirLesCritiques(get, set, { file: [{ id: 'greement' }] });
      const slot = get().pendingCascade!;
      expect(slot.purpose, 'le jour tient toujours le slot').toBe('travelDay');
      expect(slot.participants.slice(jour.participants.length).map((x) => x.kind), 'le Critique est ajouté au jour').toEqual(['critiqueDeNavire']);
      expect(pile(), 'aucune séquence parquée').toEqual([]);
      avanceJusquAuGenre(get, 'testDeclencheEnBande', poseDuCritiqueDeNavire({ critique: 10 }));
      expect(get().pendingCascade!.purpose, 'sa bande se joue dans le jour').toBe('travelDay');
    });
  });

  describe('Test de scène ouvert par l’applier de l’événement de bord, au niveau voyage (#4006)', () => {
    const drapeau = (flag: string) => ({ kind: 'effet' as const, effet: { type: 'setFlag' as const, flag } });
    const TEST_DE_SCENE = { kind: 'test' as const, test: { characteristic: 'force' as const }, reussite: drapeau('branche'), echec: drapeau('branche') };
    const evenementQuiOuvre = (ouvrir: boolean) => applierQuiOuvre('mer-evenement-de-bord', ouvrir ? TEST_DE_SCENE : null);
    /** Le Test de scène au slot, le jour en pile derrière son événement ; joué jusqu'à sa clôture, le jour reprend. */
    const jouerLeTest = (cas: string) => {
      expect([get().pendingCascade?.purpose, etapeAuSlot(), !!get().pendingTest], `le Test de scène tient le slot (${cas})`).toEqual(['test', 'jetDeTestDeScene', true]);
      expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor]), `le jour attend en pile derrière son événement (${cas})`).toEqual([['travelDay', 1]]);
      let tours = 0;
      for (; tours < 10 && get().pendingTest; tours++) {
        expect(journeesVivantes().map((c) => c!.cursor), `le jour attend derrière son événement (${cas})`).toEqual([1]);
        expect(get().travelPlan!.sea!.daysAtSea, `aucune journée comptée sous le Test (${cas})`).toBe(0);
        expect(get().pendingRest, `aucune halte sous le Test (${cas})`).toBeNull();
        expect(get().pendingShoreLeave, `aucun accostage sous le Test (${cas})`).toBeNull();
        get().jetLancer('test'); get().jetValider('test');
        banc.reprendreTout();
      }
      expect(tours, `le Test s’est clos (${cas})`).toBeLessThan(10);
      expect(get().flags.branche, `la branche du Test est jouée (${cas})`).toBe(true);
      jusquAuSlotLibre(affalerRate);
      expect(get().suspendedCascades, `la pile est vide (${cas})`).toEqual([]);
    };

    for (const cadence of CADENCES) it(`${cadence} (Collision soudaine, graine 1) : le Test au slot, le jour en pile ; clos, le jour se dénoue, une journée comptée, la halte`, () => {
      const passages = evenementQuiOuvre(true);
      jourDuMontage(1, cadence);
      expect(passages.n, `prémisse (${cadence}) : le pilote a joué l’applier de l’événement de bord`).toBe(1);
      jouerLeTest(cadence);
      expect(passages.n, `l’événement n’est pas rejoué (${cadence})`).toBe(1);
      uneJourneeComptee(cadence);
    });

    /** Le jour de l'accostage : 1 km du port, l'événement de bord dû, tous les dés à 1 (le Test de scène ne décale pas
     *  la suite des tirages du jour). */
    const jourAvantLePort = (cadence: (typeof CADENCES)[number], evenement: 'navigation-ordinaire' | 'collision-soudaine' = 'navigation-ordinaire') => {
      imposerLesD100();
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence })!;
      set({
        vessel: { ...get().vessel!, daysToEvent: 1 },
        travelPlan: { ...plan, kmDone: plan.km - 1, sea: { ...plan.sea!, forcedEventId: evenement } },
      });
      runSeaDay(get, set);
    };
    /** Le dénouement « arrivée au port », que le témoin sans nœud fixe : plan clos, relâche à terre en attente, sans halte. */
    const accostage = () => [get().travelPlan, get().pendingShoreLeave?.to.id, get().pendingRest, get().journal.slice(-1)[0]];
    const ACCOSTAGE = [null, 'B', null, entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: { id: lieuDeTest('B'), nom: 'Erengrad' }, eaux: 'mer' })];
    for (const cadence of CADENCES) it(`témoin sans nœud, ${cadence} : le jour de l’événement de bord finit sur l’accostage`, () => {
      const passages = evenementQuiOuvre(false);
      jourAvantLePort(cadence);
      jusquAuSlotLibre(affalerRate);
      expect(passages.n, `prémisse (${cadence}) : le pilote a joué l’applier de l’événement de bord`).toBe(1);
      expect(accostage()).toEqual(ACCOSTAGE);
    });
    for (const cadence of CADENCES) it(`${cadence}, jour de l’accostage : le Test passe avant l’arrivée, puis le navire accoste comme le témoin`, () => {
      const passages = evenementQuiOuvre(true);
      jourAvantLePort(cadence);
      expect(passages.n, `prémisse (${cadence}) : le pilote a joué l’applier de l’événement de bord`).toBe(1);
      jouerLeTest(cadence);
      expect(passages.n, `l’événement n’est pas rejoué (${cadence})`).toBe(1);
      expect(accostage(), `le même dénouement que le témoin (${cadence})`).toEqual(ACCOSTAGE);
    });
    for (const cadence of CADENCES) it(`${cadence} : Collision soudaine à un mille du port, l’échouage empêche d’accoster ce jour`, () => {
      jourAvantLePort(cadence, 'collision-soudaine');
      jusquAuSlotLibre();
      const plan = get().travelPlan!;
      expect(plan.kmDone).toBe(plan.km - 1);
      expect(plan.log?.[0]?.sea?.progression).toEqual({ cause: 'echoue' });
      expect(get().pendingShoreLeave).toBeNull();
      uneJourneeComptee(cadence);
    });
  });
});

describe('l’événement de bord tombe le jour où son compteur arrive à zéro (MDG 15 l.15, l.19)', () => {
  beforeEach(freshState);
  /** Une route assez longue pour qu'aucune arrivée ne coupe la traversée observée. */
  const merLongue: WorldMap = { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: 5000 }] };
  /** Appareille sous la graine, avec le délai du navire s’il est déjà connu. */
  const appareiller = (graine: number, daysToEvent?: number, cadence: 'jourParJour' | 'commande' = 'jourParJour') => {
    set({ worldMap: merLongue } as never);
    seedBattleRng(graine);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), merLongue.routes[0], { cadence })!;
    set({ travelPlan: plan, vessel: { ...get().vessel!, daysToEvent } });
    runSeaDay(get, set);
  };
  /** Joue la journée en cours jusqu'à sa halte (Activités hebdo validées en route) ; rend le compteur du soir. */
  const jouerLaJournee = (jour: number) => {
    for (let i = 0; i < 300 && !get().pendingRest; i++) {
      if (get().pendingCascade) avanceEtapeCascade(get);
      else if (get().pendingSeaActivities) get().fenetreValider('activitesEnMer');
      else break;
      banc.reprendreTout();
    }
    expect(get().pendingRest, `prémisse : la journée ${jour} se dénoue sur la halte`).toBeTruthy();
    return get().vessel!.daysToEvent;
  };
  /** Joue `jours` journées de plus (la halte de la veille validée, celle du dernier soir laissée) ; rend les
   *  compteurs du soir. */
  const traverser = (jours: number) => {
    const soirs: (number | undefined)[] = [];
    for (let jour = 1; jour <= jours; jour++) {
      if (get().pendingRest) { get().fenetreValider('repos'); banc.reprendreTout(); }
      soirs.push(jouerLaJournee(jour));
    }
    return soirs;
  };
  /** Les jours (1 = premier jour en mer) dont le procès-verbal raconte un événement de bord. */
  const joursDEvenement = () => (get().travelPlan!.log ?? []).flatMap((j, i) => (j.events?.length ? [i + 1] : []));

  it.each([1, 2, 3])('compteur posé à %i au départ : l’événement tombe ce jour-là, aucun avant', (compteur) => {
    appareiller(6, compteur);
    traverser(compteur);
    expect(joursDEvenement()).toEqual([compteur]);
  });

  it.each(Array.from({ length: 10 }, (_, k) => k + 1))('traversée commandée, compteur posé à %i au départ : l’événement tombe ce jour-là, aucun avant', (compteur) => {
    set({ gameTime: 160 * 1440 + 8 * 60, lastUpkeepDay: 160 } as never);
    // Le groupe tient dix jours sans vivres ni intempéries : LDB 18 l.15, l.342.
    set({ party: get().party.map((h) => abriteDesIntemperies(blessuresSurLeProfil({ ...h, wounds: blessuresDeBase(40) }))) });
    appareiller(1, compteur, 'commande');
    traverser(compteur);
    expect(joursDEvenement()[0]).toBe(compteur);
  });

  /** Les délais tirés au monde, dans l'ordre. */
  const delaisTires = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) => (e.sorte === 'de' && e.libelle === t('step.seaNextEvent') ? [e.total] : []));

  it.each([{ graine: 1, tirage: 5 }, { graine: 6, tirage: 1 }])('après un événement, le délai suivant, tiré le lendemain, le pose autant de jours plus tard (graine $graine : $tirage)', ({ graine, tirage }) => {
    // Le groupe tient la traversée sans vivres : LDB 18 l.15, l.342.
    set({ party: get().party.map((h) => blessuresSurLeProfil({ ...h, wounds: blessuresDeBase(40) })) });
    appareiller(2, 1);
    expect(traverser(1), 'le délai écoulé n’est plus au navire').toEqual([undefined]);
    expect(joursDEvenement()).toEqual([1]);
    seedBattleRng(graine);
    const entrees = capterLesEntrees(banc);
    const [lendemain] = traverser(tirage);
    expect(delaisTires(entrees), 'prémisse : le délai de cette graine').toEqual([tirage]);
    expect(lendemain, 'le lendemain est déjà décompté').toBe(tirage > 1 ? tirage - 1 : undefined);
    expect(joursDEvenement()).toEqual([1, 1 + tirage]);
  });

  it('premier événement d’une traversée : le délai tiré au départ le pose ce jour-là', () => {
    set({ gameTime: 160 * 1440 + 8 * 60, lastUpkeepDay: 160 } as never); // été : le froid ne coupe pas la traversée
    // Le groupe tient la traversée sans vivres : LDB 18 l.15, l.342.
    set({ party: get().party.map((h) => blessuresSurLeProfil({ ...h, wounds: blessuresDeBase(40) })) });
    const entrees = capterLesEntrees(banc);
    appareiller(20);
    const [tirage] = delaisTires(entrees);
    expect(tirage).toBeGreaterThan(1);
    expect(traverser(tirage)[0], 'le jour du départ est déjà décompté').toBe(tirage - 1);
    expect(joursDEvenement()).toEqual([tirage]);
  });
});

describe('Critiques maritimes de Bateau endommagé (MDG 15 l.143)', () => {
  beforeEach(freshState);
  /** L'entrée de la voile improvisée installée : son Test étendu atteint. MDG 13 l.718 */
  const voileInstallee = (e: EntreeDuJournal): boolean => e.sorte === 'etendu' && e.test === 'voile' && !e.echoue && e.cumul >= e.cible;

  /** Les dés d'un Critique tiré au Gréement, à la rangée de `critique`. MDG 13 l.578 */
  const auGreement = (critique: number): DesDuCritiqueDeNavire => ({ localisation: 15, critique });

  function jouerLaJourneeAvecCritique(des?: DesDuCritiqueDeNavire, {
    reparer = false, tempete = false, equipage = false, critiquesAvant = [] as readonly number[], observer = () => {},
  } = {}) {
    const [barreur, ...compagnons] = get().party;
    set({
      party: [{
        ...barreur,
        ...(reparer ? { shipRole: 'mousse', characteristics: { ...barreur.characteristics, agilite: 80 } } : {}),
        skills: [...barreur.skills, { id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: reparer ? 20 : 10 }],
      }, ...compagnons],
      vessel: { ...get().vessel!, daysToEvent: 99, ...(reparer ? { crew: [{ roleId: 'mousse', count: 15 }] } : {}) },
    });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: {
      ...plan.sea!,
      heading: 'est', windFrom: 'ouest',
      weather: { ...plan.sea!.weather, vent: tempete ? 'violente-tempete' : 'legere-brise' },
      ...(des ? { forcedEventId: 'bateau-endommage' } : {}),
    } } });
    for (const critique of critiquesAvant) subirLesCritiques({ getState: get, setState: set }, { file: [{ id: 'greement' }], equipageEpargne: true }, { critique });
    setDesFixes(true);
    const poserLeCritique = poseDuCritiqueDeNavire(des ?? {});
    const genresDuCritique: string[] = [];
    const offresDeVoile = new Set<string>();
    let m: number | undefined;
    let dr: number | undefined;
    runSeaDay(get, set);
    for (let n = 0; n < 80 && get().pendingCascade; n++) {
      m ??= get().travelPlan?.sea?.effMToday;
      const genre = equipage ? 'equipage-progression' : 'merProgressionNavigation';
      const progression = get().pendingCascade!.participants.find((st) => st.committed && st.kind === genre);
      dr ??= progression?.result?.sl;
      if (equipage && progression) {
        const rangéesDeVoile = progression.participants?.filter((r) => r.teste.skill?.id === 'voile' && estJete(r.result));
        expect(rangéesDeVoile?.length).toBeGreaterThan(0);
        for (const rangée of progression.participants ?? []) {
          if (!estJete(rangée.result)) continue;
          const cible = cibleDuTest(rangée.target);
          const naturel = evaluateTest(rangée.result.roll, cible);
          const talent = naturel.success ? lireLePorteur(get(), jetDeLaRangee(rangée), cible).reussite : 0;
          expect(rangée.result.sl).toBe(naturel.sl + talent - (rangée.teste.skill?.id === 'voile' ? 1 : 0));
          expect(rangée.result.success).toBe(naturel.success);
        }
      }
      observer();
      avanceEtapeCascade(get,
        (st) => {
          const { kind } = st;
          if (kind === 'localisationDeNavire' || kind === 'critiqueDeNavire') { genresDuCritique.push(kind); return poserLeCritique(st); }
          if (!reparer) return st.table || st.de ? undefined : 41;
          if (st.kind === 'merEntretienCritique') return 11;
          return st.target == null ? undefined : Math.max(1, Math.floor(st.target / 10) * 10);
        },
        (st) => {
          if (st.kind === 'merEntretienCritique' && st.options) {
            if (st.label === t('sact.entretienVoileImprovisee')) offresDeVoile.add(st.id);
            return reparer ? 'poursuivre' : 'terminer';
          }
          return st.kind === 'merProgressionChoix' ? (equipage ? 'crew' : 'nav') : undefined;
        },
      );
      banc.reprendreTout();
    }
    const trajet = get().travelPlan!;
    expect(trajet.sea!.daysAtSea).toBe(1);
    if (m === 0) expect(trajet.km, 'un jour immobile n’allonge pas la route (MDG 13 l.311)').toBe(plan.km);
    expect(genresDuCritique).toEqual(des ? ['localisationDeNavire', 'critiqueDeNavire'] : []);
    if (reparer) expect(offresDeVoile.size).toBe(1);
    return { m, milles: trajet.kmDone, dr };
  }

  function reparerATerre() {
    set({
      ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), mode: 'exploration', travelPlan: null, pendingRest: null, travelRecap: null,
      vessel: { ...get().vessel!, escale: lieuDeTest('A') },
    });
    get().reparerLeNavire();
    expect(get().vessel!.criticals).toEqual([]);
    set({ party: troisHeros() });
    seedBattleRng(1);
    expect(jouerLaJourneeAvecCritique()).toEqual({ m: 5, milles: 90, dr: 0 });
  }

  it.each([
    [undefined, 5, 90, 0],
    [2, 4, 65, -1],
    [3, 2.5, 41, -1],
    [4, 3, 49, -1],
    [7, 0, 0, undefined],
    [9, 0, 0, undefined],
    [10, 0, 0, undefined],
  ])('Gréement %s : M, milles et DR du jour du tirage', (d10, m, milles, dr) => {
    expect(jouerLaJourneeAvecCritique(d10 === undefined ? undefined : auGreement(d10))).toEqual({ m, milles, dr });
    if (d10 === undefined) return;
    const critiques = get().vessel!.criticals!;
    expect(critiques).toHaveLength(1);
    expect(get().travelPlan!.vehicle!.critEntriesSuffered).toEqual(critiques);
    expect(bordEnVue(get(), false)!.immobile).toBe(m ? null : { 7: 'Voiles détruites', 9: 'Vergue brisée', 10: 'Mât brisé' }[d10 as 7 | 9 | 10]);
    expect(bordEnVue(get(), false)!.journee.some((j) => j.id === 'orientation')).toBe(m > 0);
    if (!m) {
      const sauvegarde = lireSave(JSON.stringify(snapshotSave(get(), '2026-11-28T00:00:00Z')), null);
      if (typeof sauvegarde === 'string') throw new Error(sauvegarde);
      expect(sauvegarde.data.travelPlan?.log?.[0]?.sea?.daysLeft).toBe(-1);
    }

    reparerATerre();
  });

  it('la Progression en bande pénalise uniquement les vrais Tests de Voile sans modifier leur cible', () => {
    const resultat = jouerLaJourneeAvecCritique(auGreement(2), { equipage: true });
    expect(resultat.m).toBe(4);
    expect(resultat.dr).toEqual(expect.any(Number));
  });

  it('propose la voile improvisée au premier jour, puis progresse à 25 % après le Test d’équipage étendu', () => {
    const ouvertes: ReturnType<typeof etendueOuverte>[] = [];
    const observer = () => {
      const p = get().pendingCascade!;
      const st = p.participants[p.cursor];
      if (st?.kind === 'merEntretienCritique' && !st.options) ouvertes.push(etendueOuverte());
    };
    expect(jouerLaJourneeAvecCritique(auGreement(10), { reparer: true, observer })).toEqual({ m: 1.25, milles: 23, dr: 0 });
    expect(ouvertes.length).toBeGreaterThan(0);
    for (const ouverte of ouvertes) expect(ouverte).toEqual({ cible: reparationDeVoile(get().vessel!.criticals![0])!.dr, sorte: 'etendu' }); // MDG 13 l.718
    const critiques = get().vessel!.criticals!;
    expect(critiques).toHaveLength(1);
    expect(reparationDeVoile(critiques[0])?.improvisee).toBe(true);
    expect(get().travelPlan?.log?.[0]?.lines.some((ligne) => voileInstallee(ligne.entree))).toBe(true);
  });

  it.each([false, true])('deux mâts brisés demandent une seule voile de secours au jour 1 (voiles détruites : %s)', (voilesDetruites) => {
    const critiquesAvant = voilesDetruites ? [10, 7] : [10];
    const resultat = jouerLaJourneeAvecCritique(auGreement(10), { reparer: true, critiquesAvant });
    expect(resultat).toEqual(voilesDetruites ? { m: 0, milles: 0, dr: undefined } : { m: 1.25, milles: 23, dr: 0 });
    const critiques = get().vessel!.criticals!;
    expect(critiques.map((cle) => reparationDeVoile(cle)?.improvisee)).toEqual(voilesDetruites ? [true, undefined, true] : [true, true]);
    const plan = get().travelPlan!;
    expect(plan.log?.[0]?.lines.filter((ligne) => voileInstallee(ligne.entree))).toHaveLength(1);

    set({ pendingRest: null, travelRecap: null });
    subirLesCritiques({ getState: get, setState: set }, { file: [{ id: 'greement' }], equipageEpargne: true }, { critique: 10 });
    runSeaDay(get, set);
    draineEtapes(get, 80).forEach((etape) => expect(etape.kind).not.toBe('merEntretienCritique'));
    expect(get().travelPlan?.sea?.daysAtSea).toBe(2);
    reparerATerre();
  });

  it('réassemble le Test de Voile d’un ancien jour rechargé avant Bateau endommagé', () => {
    const [barreur, ...compagnons] = get().party;
    set({
      party: [{
        ...barreur,
        skills: [...barreur.skills, { id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: 30 }],
      }, ...compagnons],
      vessel: { ...get().vessel!, daysToEvent: 99 },
    });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour', pace: 1 })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, windFrom: 'ouest', weather: { ...plan.sea!.weather, vent: 'legere-brise' } } } });
    runSeaDay(get, set);
    const jour = get().pendingCascade!;
    const ancienTest = jour.participants[jour.cursor];
    expect(ancienTest.kind).toBe('mer-forcer-le-rythme');
    expect(ancienTest.meta?.modificateurDR).toBeUndefined();
    const evenement = displayStep({
      id: 'mer-evenement-de-bord', kind: 'mer-evenement-de-bord', label: t('step.seaBoardEvent'), worldOwner: true,
    });
    set({
      travelPlan: { ...get().travelPlan!, sea: { ...get().travelPlan!.sea!, forcedEventId: 'bateau-endommage' } },
      pendingCascade: { ...jour, participants: [evenement, ...jour.participants], cursor: 0, seq: jour.seq + 1 },
    });
    const sauvee = lireSave(JSON.stringify(snapshotSave(get(), '2026-11-28T00:00:00Z')), null);
    if (typeof sauvee === 'string') throw new Error(sauvee);
    set(chargerLaSave(sauvee).etat);

    setDesFixes(true);
    avanceEtapeCascade(get);
    expect(jouerLaFile(get, auGreement(2))).toEqual(['localisationDeNavire', 'critiqueDeNavire']);
    banc.reprendreTout();
    const repris = get().pendingCascade!;
    const nouveauTest = repris.participants[repris.cursor];
    expect(nouveauTest.kind).toBe('mer-forcer-le-rythme');
    expect(nouveauTest.target).toBe(ancienTest.target);
    expect(nouveauTest.meta?.modificateurDR).toBe(-1);
    avanceEtapeCascade(get, () => 41);
    const joue = get().pendingCascade?.participants.find((etape) => etape.id === nouveauTest.id);
    expect(joue?.result?.sl).toBe(evaluateTest(41, cibleDuTest(nouveauTest.target!)).sl - 1);
  });

  it('un voilier immobilisé sans ancre dérive par tempête sans Test d’Affaler', () => {
    expect(jouerLaJourneeAvecCritique(auGreement(7), { tempete: true })).toMatchObject({ m: 0, milles: 23, dr: undefined });
    expect(get().vessel?.criticals).toHaveLength(1);
    expect(get().travelPlan!.log![0].sea!.progression).toEqual({ cause: 'affale', derive: 23, vent: 1 });
  });

  it('Coque 8 : la Voie d’eau touche la coque en voyage', () => {
    const avant = get().party.map((h) => h.wounds.current);
    jouerLaJourneeAvecCritique({ localisation: 50, critique: 8 });
    expect(stacks(get().travelPlan!.vehicle!, 'voie-d-eau')).toBe(1);
    expect(get().party.some((h, i) => h.wounds.current < avant[i])).toBe(true);
    const critique = get().vessel!.criticals![0];
    expect(noteDuCritiqueDeNavire(critique)).toContain("Voie d'eau 1");
    const lue = lireSave(JSON.stringify(snapshotSave(get(), '2026-11-28T00:00:00Z')), null);
    if (typeof lue === 'string') throw new Error(lue);
    const { etat } = chargerLaSave(lue);
    expect(stacks(etat.travelPlan!.vehicle!, 'voie-d-eau')).toBe(1);
    expect(etat.vessel!.criticals).toEqual([critique]);
  });
});

describe('#5168 — la chronique du trajet en mer porte chaque journée, celle de l’accostage comprise', () => {
  beforeEach(freshState);

  it('jour par jour : une journée par jour de mer, la dernière au récit de l’arrivée, jusqu’au port', () => {
    // Départ la veille de l'hiver du calendrier de fixture, l'entretien et le Moral à jour à cette date. Le climat
    // imposé au navire (MDG 15 l.153) tient la mer et la cale pleine nourrit le bord : ni Exposition, ni tempête, ni
    // faim qui retienne la traversée. Navigateur aguerri : #5168, MDG 13 l.331.
    const { debut } = CALENDRIER_DE_FIXTURE.hiver;
    const t = fromDate({ year: EPOCH_YEAR, mois: debut.month, day: debut.day, hour: 8, minute: 0 }, get().catalogue) - MINUTES_PER_DAY;
    const merTenue: MeteoImposee = { precipitations: { id: 'aucune' }, temperature: { id: 'mediane' }, visibilite: { id: 'degage' }, vent: { id: 'vent-modere' } };
    set({ gameTime: t, lastUpkeepDay: dayIndex(t), vessel: {
      ...get().vessel!, jauges: { ...moralDeTest({ semaine: semainesCompletes(dayIndex(t), get().catalogue) }), 'humeur-de-manann': { score: 1000 } }, daysToEvent: 99,
      meteosImposees: [{ label: 'Mer tenue de fixture', jusqua: t + 400 * MINUTES_PER_DAY, meteo: merTenue }],
      waterLitres: 100_000, provisions: lotsDeCale({ 'ration-nourriture-preservee': 10_000 }, t),
    } });
    set({ party: get().party.map((h, i) => i === 0 ? { ...h, shipRole: 'navigateur' as const, skills: [...h.skills, { id: 'orientation', characteristic: 'intelligence' as const, advances: 60 }] } : h) });
    const journees: TravelRecapDay[] = [];
    banc.subscribe((s, p) => {
      const avant = p.travelPlan?.log ?? [];
      const apres = s.travelPlan?.log ?? [];
      if (apres.length > avant.length) journees.push(...apres.slice(avant.length));
      else if (s.travelRecap && s.travelRecap !== p.travelRecap) journees.push(...s.travelRecap.days);
    });
    get().partirEnVoyage('r1', 'mer', { cadence: 'commande' });
    for (let i = 0; i < 3000 && get().travelPlan; i++) {
      if (get().pendingCascade) avanceEtapeCascade(get);
      else if (get().pendingSeaActivities) get().fenetreValider('activitesEnMer');
      else if (get().pendingRest) get().fenetreValider('repos');
      else break;
      banc.reprendreTout();
    }
    expect(get().travelPlan, 'la traversée a accosté').toBeNull();
    expect(get().pendingShoreLeave?.to.id).toBe(lieuDeTest('B'));
    expect(get().travelRecap).toMatchObject({ status: 'arrived', depart: lieuDeTest('A'), arrivee: lieuDeTest('B'), route: 'r1' });
    expect(get().travelRecap!.days, 'le récit de l’arrivée porte la journée de l’accostage').toHaveLength(1);
    expect(journees.length).toBeGreaterThanOrEqual(3);
    journees.forEach((jour, k) => {
      expect(jour.kmFrom, `jour ${k + 1}`).toBe(k === 0 ? 0 : journees[k - 1].kmTo);
      expect(jour.lines.length, `jour ${k + 1}`).toBeGreaterThan(0);
      expect(jour.sea, `jour ${k + 1}`).toBeTruthy();
    });
    expect(journees[journees.length - 1]).toBe(get().travelRecap!.days[0]);
    expect(journees[journees.length - 1].kmTo, 'la dernière journée finit à l’accostage').toBe(get().travelRecap!.km);
  });
});
