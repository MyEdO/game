/**
 * REPOS — source UNIQUE de la nuit de sommeil (remplace le POC restPartyOvernight de combat/).
 *
 * `sleepParty` est LE moteur de nuit : horloge jusqu'à l'aube (chaque journée de repos se termine
 * à l'aube — le « temps minimum entre deux repos » est le temps lui-même), entretien quotidien #T3
 * (anti-double-comptage), récupération + cauchemars par héros, contagion de promiscuité. Consommé
 * par : la MODALE de Repos (ci-dessous), la nuit de voyage (travelFlow), la clôture d'interlude et
 * la triche de recette (`reposerLeGroupe`).
 *
 * La MODALE (pendingRest) ajoute par-dessus la phase RÉGLAGES par héros (couchage + pitance, coût
 * RAW calculé) ; « Dormir » ouvre ensuite une CHAÎNE de cascades séquentielles influençables (#347,
 * `openRestNight`/`continueRestNights`) — une nuit à la fois, jamais un jet pré-résolu, même pour un
 * repos de plusieurs jours (chaque nuit est reconstruite APRÈS que la précédente ait été validée).
 *
 * RAW :
 *  - CRB 038 l.13 : une récupération au franchissement de jour, puis seulement le sommeil à l’aube.
 *  - Récupération (LDB 18 l.296) : Résistance +20 après « une bonne nuit de sommeil » → DR+BE PB,
 *    + BE/jour inconditionnel — le canon ne module PAS la récupération par la qualité du lit ;
 *  - Prix et chambres : LDB 66 l.12-16, l.28 (`CHAMBRES`, `prixDuCouchage`) ; qualité : `QUALITE_DU_REPOS` (LDB 66 l.5) ;
 *  - Couchages d'un établissement : ACE 04 l.246 (`PendingRest.couchages`) ;
 *  - Dehors : le Test du camp de chaque campeur (LDB 09 l.554, `etapesDuCampDuGroupe`), puis l'Exposition (LDB 18 l.326-334 —
 *    engine/exposure) selon `expositionDeLaNuit` (combat/meteo) ;
 *  - Faim (LDB 18 l.337-343) : un héros sans pitance ne récupère pas (engine/provisions).
 */
import type { IdDeLieu } from '../lib/idDeLieu';
import type { z } from 'zod';
import type { IconId } from '../data/schemas/icons';
import type { restPlacesSchema } from '../data/schemas/defs-scenes/scene';
import type { Combatant, EffectSource } from '../engine/types';
import { estJete, reverseRoll } from '../engine/tests';
import { type RollBreakdown } from '../engine/combat';
import { hitLocationByShape } from '../engine/localisationDuCoup';
import { entreeDeGeste, entreeDeJalon, type EntreeDuJournal, type RaisonDuRefus, type RecapTone } from '../engine/journal';
import { fireWakeTriggers, reposSansReserve } from './clockHooks';
import { betesHorsRencontre, porteurParId, possessionEnJeu } from './monde/combatants';
import { placeDuPorteur } from './compagnies';
import type { IdDeCompagnie } from './designations';
import { touchActors } from './combatOrParty';
import { reposDeLaScene } from './monde/scene';
import { peutTenter, testValue } from '../engine/skills';
import { designeGaranti } from './ligneDeJet';
import { dessouler } from '../engine/drunkenness';
import { COND, epuiserLesRoundsHorsCombat, poserLEtat, stacks } from '../engine/conditions';
import { entreeDeFait, type Applique } from '../engine/faits';
import { campOf } from '../engine/relations';
import { nomDe } from '../engine/nom';
import {
  applyRecoveryDay,
  solderLaRecuperation,
  applyDiseaseEnd,
  nuitDuDormeur,
  journeesDeRepos,
  seDelasser,
} from '../engine/rest';
import {
  expositionDue,
  protegerDeLaMaladie,
  compterLaPerteLocalisee,
  difficulteDeContraction,
  dansLaMaladie,
  localiserLaMaladie,
  tempsALEntretien,
  infectionsActives,
  issueDeLaPlaie,
  issueDeLInfection,
} from '../engine/disease';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { applyOps } from '../engine/ops';
import { activityById } from '../engine/activities';
import { trajetDEtape, voyageursDuHeros } from './voyageursDuTrajet';
import type { OpsCtx } from '../engine/ops/contexte';
import { issueDeTest } from '../engine/issueDeTest';
import { flattenFlow } from '../engine/flowCore';
import { applyFractureEnd } from '../engine/trauma';
import { type CouvertDuJour, caleDuGroupe, reservistesAuCamp } from './entretien/journee';
import { type DeferredUpkeepTest, differe, testDeLaBeteNegligee, testDeLInfection } from './entretien/tests';
import { runDailyUpkeep } from './upkeep';
import {
  exposureShelterFromTent,
  exposureTestCount,
  fixerLEcheanceDExposition,
  heaviestPossession,
  mettreALAbri,
  partyHasTent,
  perilDExposition,
  dropHeaviestPossession,
  type ExposureKind,
  type ExposureSeverity,
  sansMaterielDeCamp,
} from '../engine/exposure';
import { applyForcedMarch } from '../engine/travel';
import { testDeRegle } from '../engine/reglesChiffrees';
import { type CascadeApplier, startCascade, runCascadeImmediate, confierLaBorne } from './cascade';
import { nightBands, bandeDeNuit, ISSUES_DUES, type NightRowApplier, nextExposureWave, exposureWaveBand } from './nightBands';
import { EXPOSURE_BAND_KINDS } from './bandesDExposition';
import { coutureStep, dieStep, idDansLaSequence, monoStep, choiceStep, displayStep, ligneReportee, pousseSi, tableStep } from './rollSeam';
import { jouerLaRangee } from './rangeesDeTable';
import { enjeuDuTirage } from './verdictsDInterlude/tirage';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { porteursABord, porteursDeMaladies, porteursDesBetes } from './shipCrew';
import { slBonus } from '../engine/formule';
import { appliquerContagion, appliquerLeRisqueDeContagion, etapesDeContagion, type ContagionSpec } from './contagion';
import { etapeDuRecalcul } from './jaugesALaPorte';
import { etapeDeLEpreuve, etapeDuRisque, etapeDuTemps } from './maladiesALaPorte';
import { membresALaSceneDuGroupe, serviceDuLieu } from './lieuDeLaReserve';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { calculerLesTestsDExposition, exposer, groupeAuMemeLieu, incubationPendantLeVoyage, type GroupeExpose } from './expositionAMaladie';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { type BuiltCascadeStep } from './stepBrand';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/etape';
import type { Cloture } from './pendings/cloture';
import { isRation } from '../engine/items/inventaire';
import {
  aCourtDeVivres,
  feedFromMeal,
  appliquerLeTestDePrivation,
  donnerLesRations,
  jourSansSoins,
  rationsDeLaCale,
  type Besoin,
  nourrirParLeFourrage,
  vivresAssuresParmi,
} from '../engine/provisions';
import {
  forageYield,
  quantiteDuTest,
  type Weather,
  severiteDExposition,
} from '../engine/travelStages';
import { toBrass, fromBrass, priceToMoney, toMoney, type Money } from '../engine/money';
import { condCtx, payFromGroup, refusDuMontant } from './bourseFlow';
import type { EtatDesRangs } from './lieutenants';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, entreeOfferteDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { momentDeLaRecuperation } from '../engine/regimeDesBlessures';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { libelleOuAbsence, refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import type { QualiteDeRepos } from '../data/schemas/grammaire/valeurs/enums';
import { aubeApresNuits, MINUTES_PER_DAY, dayIndex } from '../engine/clock';
import { etapesDuTrainDeVie, offrirLeTrainDeVie } from './trainDeVie';
import { jouerLEntretienDesRoundsEcoules } from './outOfCombatUpkeep';
import { comptePorteursDeSuite, confierLaSuite, jouerLesClotures } from './effets/suites';
import { jouerDesOps } from './effets/ops';
import { MAIN_RENDUE } from './effets/marche';
import { attendSonDestin } from './combat/hitModifiers';
import { checkPartyWiped } from './partyWipe';
import { appliquerLEchecDePrivation, appliquerLeDeDePrivation } from './echecDePrivation';
import { appliquerLEchecDExposition, appliquerLeDeDExposition } from './echecDExposition';
import { continueTravelAfterNight } from './travelFlow';
import { expositionDeLaNuit } from './combat/meteo';
import { meteoDuLieu, tempsSubiPar } from './meteoDuLieu';
import { localisationTiree, tableDeLocalisation, tablesDeLocalisation } from './tablesDeLocalisation';
import { bus, EVT } from './bus';
import type { Jeu } from './etat';

type SceneRestPlaces = z.output<typeof restPlacesSchema>;

export type RestKind = keyof SceneRestPlaces;
/** Un couchage en chambre d'auberge. */
export type CouchageEnChambre = 'chambre' | 'grande' | 'belle';
/** Une chambre d'auberge de la nuit, `<couchage>-<numéro>` (`lireLaChambre`). */
export type IdDeChambre = string;
/** Un couchage sans chambre. */
export type CouchageSansChambre = 'commune' | 'maison' | 'dehors' | 'bord';
/** Un couchage : une chambre d'auberge, ou un couchage sans chambre. */
export type RestLodging = CouchageSansChambre | IdDeChambre;
export type RestFood = 'repas' | 'ration' | 'maison' | 'rien';

/** Lieux de repos OFFERTS par le contexte (scène, effet, halte de voyage) — combinables :
 *  un village peut offrir l'auberge ET le camp ; chaque héros choisit ENSUITE le sien. */
export interface RestPlaces extends SceneRestPlaces {
  /** MDG 03 l.71 · 09 l.87 */
  bord?: boolean;
}

/** L'offre par DÉFAUT d'un contexte nommé (`kind`, faute de `lodging` explicite fourni par
 *  l'effet `rest` / halte de voyage) — dormir dehors reste toujours possible (choix personnel :
 *  on peut manger à l'auberge et dormir à la belle étoile). */
export function placesOfKind(kind: RestKind): RestPlaces {
  return kind === 'auberge' ? { auberge: true, camp: true } : kind === 'maison' ? { maison: true, camp: true } : { camp: true };
}

/** Où le groupe passe la nuit : un lieu nommé (scène, établissement, navire), ou la route d'une halte de voyage par les
 *  ids de ses deux extrémités. */
export type LieuDuRepos = { nom: PlayerText } | { route: { de: IdDeLieu; vers: IdDeLieu } };

/** Le lieu de la scène COURANTE, pour une nuit qui s'y passe (bouton de Repos, hôtellerie de ville,
 *  effet `rest`, attente de l'aube au départ). */
export function sceneLieu(get: Get): LieuDuRepos {
  return { nom: dataLabel(garanti(get().scene, undefined, 'scène de la nuit').label) };
}

/** Le lieu d'une halte de nuit SUR LA ROUTE du voyage (terre et fleuve) : ses deux extrémités. */
export function routeLieu(plan: { fromPlaceId: IdDeLieu; toPlaceId: IdDeLieu }): LieuDuRepos {
  return { route: { de: plan.fromPlaceId, vers: plan.toPlaceId } };
}

/** Entrée du PROCÈS-VERBAL (bilan multi-jets, réutilisable : jour de mer #232, chronique de voyage…).
 *  Une ligne = un jet de ROUTINE déjà résolu (témoin), en LECTURE SEULE ; un jet de nuit de repos est une ÉTAPE de
 *  cascade influençable (`noyau/cascade.ts`, #347). */
export interface NightEntry {
  id?: string;
  actorId?: string;
  icon?: IconId;
  label: string;
  /** Le jet (base + mods = cible · d100 · DR). */
  d?: RollBreakdown;
  /** Issue / note du jet (« +7 PB », « jour 4/6 »), rédigée par l'hôte, entrées jointes par une espace. */
  issue?: EntreeDuJournal[];
  /** RUBRIQUE de la ligne : les lignes consécutives d'une MÊME rubrique (les contributeurs d'un même
   *  Test d'équipage) se lisent sous UNE rubrique, sans répéter l'en-tête. */
  group?: string;
  /** Vocabulaire PARTAGÉ (#349) — `RecapTone`, `engine/journal.ts` (même trio que le ton d'une entrée). */
  tone?: RecapTone;
  /** Relance de Chance déjà consommée sur CETTE ligne (LDB 12 l.40 : une relance max par Test). */
  rerolled?: boolean;
  /** ENJEU du jet consigné (#1117 L1b) — la RÉFÉRENCE de donnée, jamais un texte : l'entrée de PV
   *  porte ce que l'ÉTAPE mettait en jeu (`CascadeStep.stake`, recopié à l'émission). Rendu UNE fois
   *  par rubrique (`group`) — l'enjeu est celui de l'étape, pas de chaque ligne. */
  stake?: CascadeStep['stake'];
}

export interface PendingRest extends PendingBase {
  /** Le camp déjà joué avant d'avancer à l'aube en cas de péril mortel : les campeurs qu'il abrite, et les testeurs
   *  dont le Test de Résistance attend l'aube. CRB 037 l.57-59 ; LDB 09 l.554 */
  campAuCoucher?: { abrites: string[]; aResister: string[]; extenues: string[] };
  places: RestPlaces;
  /** Les couchages d'auberge de la nuit, résolus à l'ouverture (`ouvrirLeRepos`) ; aucun hors d'une auberge. */
  couchages: readonly CouchageDuRepos[];
  /** OÙ le groupe passe la nuit, dit par l'APPELANT d'`ouvrirLeRepos` (route de la halte, navire, scène courante,
   *  établissement). */
  lieu: LieuDuRepos;
  /** Qualité de la chambre et du repas (`QUALITE_DU_REPOS`). */
  quality: QualiteDeRepos;
  jours: number;
  perHero: Record<string, { lodging: RestLodging; food: RestFood }>;
  phase: 'setup';
  /** COOP : ✓ par siège avant de dormir (l'hôte dort à l'unanimité). */
  readyBySeat?: Record<number, boolean>;
  /** Halte de NUIT d'un voyage (travelFlow) : portée par la DERNIÈRE cascade de nuit du séjour
   *  (`openRestNight`) — sa clôture reprend la route (`dispatchCascadeDone`, `combat/clotureDeLaCascade.ts`). */
  travelHalt?: boolean;
  /** HALTE de voyage À PIED au-delà des heures RAW : héros à tester en MARCHE FORCÉE (LDB 51 l.195) — leurs
   *  jets ouvrent la cascade de la nuit (influençables), avant l'abri/la récupération. */
  travelMarch?: string[];
}

import type { Get, Set } from './flowTypes';
import type { PendingBase } from './fluxDeJet/contrat';
import { dataLabel } from '../data/schemas/dataLabel';
import { listeEt, t, type MsgKey } from '../i18n';
import { lieuDuGroupe, couchagesDeLAubergeDeScene, type CouchageDuRepos } from './worldMap';
import { hebergementsDuLieu, refusDuServiceFerme } from './lieuFlow';
import { entreeDeLEtat, lieuDuFret } from './etatsDesLieux';
import { estPose } from './etatsPosesDesLieux';
import { facteurDuPrixDesAliments, motifDuRefusDuPrixDesAliments } from './opsDIntermede';
import { refuserGeste } from './refusVisible';
import { garanti } from '../lib/garanti';
import { libelleDuLitteral } from './libelles';
import type { PlayerText } from '../i18n/playerText';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { GesteFermable } from './actionsDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import type { CorpsDesChoix } from './choixDesFenetres';
import { tableTotale } from '../lib/tableTotale';
import { type FragmentDeTables, type PartDeTable } from './tablesPosees';

/** Libellé de la Compétence lancée, lu à la DONNÉE par id STABLE — jamais un littéral au call-site (#1341). */
const SKILL_RESISTANCE = (cat: Catalogue): string => refLabel('skills', { id: 'resistance' }, undefined, cat);

/** LDB 18 l.296 ; MSRC 16 l.95 ; CRB 021 l.203 */
interface PasDeNuit { debut: number; fin: number; minuit: boolean }

/** CRB 038 l.13. Récupération en fin de jour : résoudre la journée avant les heures qui restent jusqu’à l’aube. */
function pasDeNuit(s: ReturnType<Get>): PasDeNuit {
  const { gameTime: debut, catalogue } = s;
  const aube = aubeApresNuits(debut, 1, catalogue);
  const borne = (dayIndex(debut) + 1) * MINUTES_PER_DAY;
  const minuit = momentDeLaRecuperation(catalogue) === 'finDuJour' && borne < aube;
  return { debut, fin: minuit ? borne : aube, minuit };
}

/** L'aube du groupe reste indépendante de la clôture du jour, même pour une nuit commencée après minuit. */
function reveillerLeGroupe(get: Get, set: Set): void {
  if (momentDeLaRecuperation(get().catalogue) !== 'finDuJour') return;
  const lignes = fireWakeTriggers(get, set, get().party);
  if (lignes.length) get().ecrireAuJournal(lignes.map(({ entree }) => entree));
}

/** L’étape du repos à reprendre après l’effet, le Round ou le Test qui a pris la main. */
export interface RepriseDuRepos {
  /** La minute où le repos a commencé. */
  debut: number;
  nuits: number;
  rang: number;
  fedDaily?: CouvertDuJour;
  suite: Cloture[];
  travail?: boolean;
  phase: { genre: 'aube' } | { genre: 'horloge'; pas: PasDeNuit } | { genre: 'entretien'; contagion: ContagionSpec[]; pas: PasDeNuit }
    | { genre: 'tests'; etapes: BuiltCascadeStep[]; pas: PasDeNuit } | { genre: 'sommeil' };
}

/** Les nuits du groupe, l'une après l'autre : l'horloge, l'entretien et ses Tests, puis le sommeil des dormeurs, chaque
 *  Test qu'un siège tient ouvert chez lui. Le couvert de l’interlude ne dispense pas de son travail (#6164 c.7655114408). */
export function sleepParty(
  get: Get,
  set: Set,
  days = 1,
  opts: { fedDaily?: CouvertDuJour; travail?: boolean; suite?: Cloture[] } = {},
): void {
  const nuits = Math.max(1, Math.floor(days));
  get().ecrireAuJournal([entreeDeJalon({ flux: 'repos', moment: 'ouverture', jours: nuits })]);
  reprendreLeRepos(get, set, {
    debut: get().gameTime, nuits, rang: 0, fedDaily: opts.fedDaily, travail: opts.travail, suite: opts.suite ?? [], phase: { genre: 'aube' },
  });
}

/** Le repos s'arrête à la minute où la réserve de la coque s'épuise (`reposSansReserve`).
 *  LDB 18 l.296 ; MSRC 16 l.95 ; CRB 021 l.203 ; LDB 16 l.76, l.105 ; DPG 30 l.117 ; #4855 */
function reprendreLeRepos(get: Get, set: Set, reprise: RepriseDuRepos): void {
  if (get().battle || get().partyWiped) return;
  const n = reprise.nuits;
  let phase = reprise.phase;
  const confierLeRepos = (rang: number, attente: RepriseDuRepos['phase']): void =>
    confierLaSuite(set, [{ verbe: 'reprendreLeRepos', reprise: { ...reprise, rang, phase: attente } }]);

  /** Joue les Tests d'une nuit, arrêtés aux vrais choix ; rend `false` quand l'un d'eux a pris la main, le repos confié
   *  à sa clôture au rang `rang`, à sa phase `suite`. */
  const jouerLesTestsDuRepos = (etapes: BuiltCascadeStep[], rang: number, suite: RepriseDuRepos['phase']): boolean => {
    if (!etapes.length) return true;
    const finSurArret = displayStep({
      id: `suite-repos-${rang}-${suite.genre}`, kind: 'suiteDuRepos', label: t('rf.nuit'), worldOwner: true,
      meta: { repriseDuRepos: { ...reprise, rang, phase: suite } },
    });
    return !!runCascadeImmediate(get, set, etapes, { title: t('rf.nuit'), purpose: 'upkeep', arret: 'vraisChoix' }, finSurArret);
  };

  const quotidien = momentDeLaRecuperation(get().catalogue) === 'finDuJour';
  const reposDepuis = reprise.travail ? undefined : reprise.debut;
  for (let rang = reprise.rang; rang < n;) {
    if (phase.genre === 'aube') {
      const pas = pasDeNuit(get());
      const court = reposSansReserve(get, pas.fin - pas.debut);
      if (court !== undefined) {
        get().avancerLeTemps(court);
        break;
      }
      phase = { genre: 'horloge', pas };
      if (jouerLEntretienDesRoundsEcoules(get, set, pas.fin - pas.debut, pas.fin) === MAIN_RENDUE) {
        confierLeRepos(rang, phase);
        return;
      }
    }
    if (phase.genre === 'horloge') {
      const { pas } = phase;
      const minutes = pas.fin - pas.debut;
      const contagion = calculerLesTestsDExposition(get, set, minutes, [groupeAuMemeLieu(get, set)]);
      const avant = comptePorteursDeSuite(get());
      get().avancerLHorloge(minutes);
      phase = { genre: 'entretien', contagion, pas };
      if (comptePorteursDeSuite(get()) > avant) {
        confierLeRepos(rang, phase);
        return;
      }
    }

    if (phase.genre === 'entretien') {
      const contagion = [...phase.contagion];
      const deferred: DeferredUpkeepTest[] = [];
      const camps: BuiltCascadeStep[] = [];
      const avant = comptePorteursDeSuite(get());
      set({ lastNightDay: dayIndex(get().gameTime) });
      runDailyUpkeep(get, set, {
        fedDaily: reprise.fedDaily, reposDepuis, onDeferTest: (d) => deferred.push(d), onContagion: (c) => contagion.push(c),
        onCamp: (campeurs, day) => camps.push(...etapesDuCampDuGroupe(get, campeurs, day)),
      });
      const s = get();
      phase = { genre: 'tests', pas: phase.pas, etapes: [...nightBands([...deferredUpkeepSteps(s, deferred, 0, s.catalogue), ...camps]), ...etapesDeContagion(get, set, contagion)] };
      if (comptePorteursDeSuite(get()) > avant) {
        confierLeRepos(rang, phase);
        return;
      }
    }

    if (phase.genre === 'tests') {
      const { etapes, pas } = phase;
      phase = pas.minuit ? { genre: 'aube' } : { genre: 'sommeil' };
      if (!jouerLesTestsDuRepos(etapes, rang, phase)) return;
      if (phase.genre === 'aube') continue;
    }
    if (quotidien) reveillerLeGroupe(get, set);
    const { catalogue } = get();
    const { etapes, journal } = etapesDesDormeurs(get, { jour: dayIndex(get().gameTime) - 1, reposDepuis }, rang > 0 ? (h) => epuiserLesRoundsHorsCombat(h, catalogue) : undefined);
    set(touchActors(get()));
    if (journal.length) get().ecrireAuJournal(journal);
    bus.emit(EVT.SCENE_DIRTY);
    rang++;
    phase = { genre: 'aube' };
    if (!jouerLesTestsDuRepos(nightBands(etapes), rang, phase)) return;
  }

  offrirLeTrainDeVie(get, set); // LDB 08 l.97-99 : offert à son siège, jamais tranché d'office
  jouerLesClotures(get, set, reprise.suite);
}

/** La nuit des dormeurs du groupe, de ses bêtes et de ses serviteurs (`nuitDuDormeur`) : un Test, une étape ; ce qui s'applique sans Test se
 *  dit au journal rendu. `avant` : ce que chacun passe avant sa nuit. LDB 18 l.296 ; LDB 21 l.95 ; #4804 */
function etapesDesDormeurs(get: Get, journee: Parameters<typeof nuitDuDormeur>[2], avant?: (h: Combatant) => EntreeDuJournal[]): { etapes: BuiltCascadeStep[]; journal: EntreeDuJournal[] } {
  const { party, catalogue } = get();
  const etapes: BuiltCascadeStep[] = [];
  const journal: EntreeDuJournal[] = [];
  for (const h of [...party, ...betesHorsRencontre(get())]) {
    if (h.dead || attendSonDestin(get(), h)) continue;
    if (avant) journal.push(...avant(h));
    journal.push(...nuitDuDormeur(h, (spec) => {
      const test = garanti(spec.test, spec.kind, 'Test du dormeur');
      pousseSi(etapes, monoStep({ id: `${spec.kind}-${h.id}`, kind: spec.kind, actor: h, label: dataLabel(spec.label), icon: garanti(UPKEEP_STEP_ICON[spec.kind], spec.kind, 'icône du Test du dormeur'),
        rollLabel: garanti(testSkillLabel(test, catalogue), spec.kind, 'compétence du Test du dormeur'), difficulty: garanti(spec.difficulty, spec.kind, 'Difficulté du Test du dormeur'),
        stake: stakeRef('nuit', spec.kind, undefined, catalogue),
        ligne: { test }, meta: spec.meta as CascadeStepMeta }, catalogue));
    }, journee, catalogue));
  }
  return { etapes, journal };
}

/** Une bête couche avec son propriétaire (`avec-son-proprietaire`), un membre de la réserve logé à la scène du groupe à son
 *  couchage, hors d'une chambre. LDB 20 l.206 ; LDB 66 l.28 ; MDG 14 l.208 ; #6306 */
function groupesDeLaNuit(get: Get, set: Set, p: PendingRest): GroupeExpose[] {
  const parCouchage = new Map<RestLodging, GroupeExpose>();
  for (const porteur of [...porteursABord(get, set), ...porteursDesBetes(get, set)]) {
    const couchage = porteur.id === WORLD_STEP_OWNER ? 'bord' : p.perHero[possessionEnJeu(get(), porteur.id)?.ownerId ?? porteur.id]?.lodging;
    if (!couchage) continue;
    parCouchage.set(couchage, [...(parCouchage.get(couchage) ?? []), porteur]);
  }
  // MyEdO/game#5315
  const s = get();
  for (const { heros, lieu } of membresALaSceneDuGroupe(s)) {
    const dormeur = placeDuPorteur(s, heros.id)?.heros ?? heros;
    if (dormeur.dead) continue;
    const { couchage } = serviceDuLieu(dormeur, lieu.noeud, s);
    if (couchage && !lireLaChambre(couchage)) parCouchage.set(couchage, [...(parCouchage.get(couchage) ?? []), ...exposer(s, [heros])]);
  }
  return [...parCouchage.values()];
}

// ── CASCADE de NUIT (régime SÉQUENTIEL influençable, cf. cascade.ts) : chaque jet subi devient une
//    ÉTAPE (Lancer → Chance/Résilience → Valider, qui VERROUILLE le jet avant le suivant). La
//    CONSÉQUENCE par `kind` réutilise les primitives PURES (applyRecoveryDay…) et l'échec d'Exposition unique
//    (`appliquerLEchecDExposition`), communes à la nuit réglée et à celles de `sleepParty`. Une défaillance
//    impacte la suite (escalade Exposition, abri → nombre de jets) → c'est pourquoi c'est séquentiel.

/** Symptôme JOUÉ par un Test d'entretien différé, quand le producteur en nomme un — l'ENTRÉE que la
 *  clé d'enjeu doit nommer pour que le renvoi descende à SA fiche (et non à l'intro du chapitre). */
function symptomOf(meta: CascadeStepMeta | undefined): string | undefined {
  return typeof meta?.symptom === 'string' ? meta.symptom : undefined;
}

/** Les campeurs vivants d'ids `ids`, relus dans l'état courant ; ni qui attend son Destin (`attendSonDestin`). */
const campeursVivants = (get: Get, ids: readonly string[]): Combatant[] => ids.flatMap((id) => {
  const h = porteurParId(get(), id);
  return h && !h.dead && !attendSonDestin(get(), h) ? [h] : [];
});

/** Bande d'Exposition dehors, au camp ou en attendant, à l'adresse `id` (la route par défaut). LDB 18 l.326-334, CRB 037 l.55 */
export function buildExposureBand(
  get: Get, camperIds: readonly string[], nuit: Pick<ReturnType<typeof expositionDeLaNuit>, 'temperature'>, tests: number,
  { attente, id }: { attente?: true; id?: string } = {},
): ReturnType<typeof exposureWaveBand> {
  const { catalogue } = get();
  if (!nuit.temperature || tests <= 0) return { bande: [], applique: [] };
  return exposureWaveBand(campeursVivants(get, camperIds), {
    route: 'exposition-nocturne', auRepos: !attente, id, ...(attente ? { id: idDansLaSequence(get, 'exposition-nocturne', 'upkeep'), differeLaSuite: true } : {}), volet: nuit.temperature.volet, difficulte: nuit.temperature.difficulte, vagues: tests, temperature: nuit.temperature.id, etape: null,
    stake: stakeRef('nuit', 'exposition-nocturne', undefined, catalogue),
  }, catalogue);
}

/** L'applier commun des routes d'Exposition (`EXPOSURE_BAND_KINDS`). LDB 18 l.330-334 */
const appliquerLExposition = bandeDeNuit((get, set, band, row, hero) => {
  if (hero.dead) return;
  const kind = band.meta?.kind as ExposureKind;
  fixerLEcheanceDExposition(hero, get().gameTime, get().catalogue);
  if (row.result!.success) return { applique: [] };
  const issue = issueDeTest(row.result!, { requis: 0 }, get().catalogue);
  // LDB 18 l.332
  const heavy = kind === 'chaleur' && entreeOfferteDe('stakes', 'exposition-delestage', get().catalogue) ? heaviestPossession(hero, get().catalogue) : undefined;
  const drop = heavy ? choiceStep({
    id: `${band.id}-${row.id}-drop`, kind: 'exposition-delestage', actorId: hero.id, icon: 'objet/divers',
    label: t('step.possessionLourde'),
    options: [{ key: 'jeter', label: t('opt.jeter', { quoi: heavy.label }) }, { key: 'garder', label: t('opt.garderPaquetage') }],
    defaultChoice: 'garder', // consommé par `runCascadeImmediate` (repos multi-jours)
    meta: { issue, ...(band.meta?.temperature ? { temperature: band.meta.temperature } : {}) },
  }) : undefined;
  if (heavy && drop) {
    return { applique: [], insert: [drop] };
  }
  // L'horloge est déjà à l'aube. CRB 037 l.55-59 et #6164 c.7652158286.
  const vagues = Number(band.meta?.waves ?? 1);
  const restantes = vagues - Number(band.meta?.wave ?? 0) - 1;
  const ecoulees = band.kind === 'exposition-nocturne' && vagues > 1 ? Math.round(8 * 60 * restantes / vagues) : 0;
  return appliquerLEchecDExposition(get, set, hero, kind, band.meta?.temperature, issue, ecoulees);
}, (get, _set, band, _ctx, suites) => suitesPuisVague(get, band, suites));

/** L'applier de la bande de Faim ou de Soif : le Test réussi, ou l'échec et son dé (`appliquerLEchecDePrivation`). LDB 18 l.338-342 */
const appliquerLaPrivationDeLaNuit = (besoin: Besoin) => bandeDeNuit((get, set, _band, row, hero) => (row.result!.success
  ? { applique: appliquerLeTestDePrivation(hero, besoin, true, null, get().catalogue, crochetsDeBlessure(get, set).onPerteHorsCoup).log }
  : appliquerLEchecDePrivation(get, set, hero, besoin)));

/** Les étapes `suites` qu'ouvre un échec d'Exposition (délestage, dé de la défaillance), puis la vague suivante de `band` :
 *  elle se construit après elles, la dernière la déclenche (`meta.nextWaveOf`). */
function suitesPuisVague(get: Get, band: CascadeStep | undefined, suites: readonly BuiltCascadeStep[]): BuiltCascadeStep[] {
  if (!band) return [...suites];
  if (!suites.length) return nextExposureWave(get, band);
  const last = suites[suites.length - 1];
  last.meta = { ...last.meta, nextWaveOf: String(band.id) };
  return [...suites];
}

/** Fin de Durée : résolution ET réconciliation des États portés par un passif (LDB 20 l.188) en UN geste —
 *  `applyDiseaseEnd` (engine/rest) est le foyer unique, ici comme dans toute autre voie. Les Tests que doit la maladie qui
 *  reste, sa Durée encore écoulée ou les minuits qu'elle attendait, s'insèrent à l'issue du précédent (MDG 14 l.220). */
const appliquerLaFinDeDuree = bandeDeNuit((get, set, band, row, hero, ctx) => {
  const cat = get().catalogue;
  const diseaseName = String(row.meta?.diseaseName ?? '');
  const suivant: DeferredUpkeepTest[] = [];
  const defer = differe(get, set, hero, Number(band.meta?.day), (test) => { suivant.push(test); }, cat);
  const issue = issueDeTest(row.result!, { requis: 0 }, cat);
  const ouvrir = tempsALEntretien(defer, cat);
  const incubation = incubationPendantLeVoyage(get);
  const applique = applyDiseaseEnd(hero, diseaseName, issue,
    (ops) => opsDeLaSource(get, set, hero, ops, { kind: 'maladie', id: diseaseName }, { issue, onTempsDeMaladie: ouvrir }),
    ouvrir, defer, incubation && ((id) => incubation(hero.id, id)), cat, crochetsDeBlessure(get, set).onPerteHorsCoup);
  return { applique, insert: deferredUpkeepSteps(get(), suivant, ctx.steps.length, cat) };
});

/** Les ops `ops` de `source` (une maladie, ou l'origine d'un symptôme octroyé), jouées à son porteur `hero` : elle est l'entité
 *  SOURCE de ce qu'elles infligent. */
function opsDeLaSource(get: Get, set: Set, hero: Combatant, ops: readonly GameOp[], source: EffectSource | undefined,
  ctx: Pick<OpsCtx, 'location' | 'issue' | 'onTempsDeMaladie'>): EntreeDuJournal[] {
  const { forgerUnId, catalogue } = get();
  return jouerDesOps(get, set, hero, ops, { idNeuf: forgerUnId, auteurId: null, ...(source ? { source } : {}), catalogue, ...ctx });
}

/** Icône d'étape de cascade par `kind` de Test d'entretien différé. */
const UPKEEP_STEP_ICON: Record<string, IconId> = {
  'plaie-ouverte': 'medical/infection', 'infection-plaie': 'medical/infection',
  faim: 'repos/repas-fait-maison', 'maladie-test-quotidien': 'medical/infection', 'maladie-perte-localisee': 'medical/infection',
  'localisation-de-maladie': 'medical/infection', 'maladie-persistance': 'medical/infection',
  'maladie-fin-de-duree': 'medical/infection', 'maladie-epreuve-tiree': 'medical/infection', 'maladie-fin-de-symptome': 'medical/infection', 'protection-du-soignant': 'medical/infection',
  'convalescence-fracture': 'medical/bequille', contagion: 'medical/infection', 'risque-de-contagion': 'medical/infection', recuperation: 'repos/lit', cauchemar: 'creature/hurlement', 'extenue-tenace': 'repos/lit',
  'animal-neglige': 'voyage/en-selle', 'soin-des-animaux': 'voyage/en-selle',
};

/** La table des suites de la bête négligée (`tables.json`). AA 09 l.15 */
const ANIMAL_NEGLIGE_SUITE = 'animal-neglige-suite';
/** La table des voleurs de la chambre commune (`tables.json`), et la règle qui l'ouvre. LDB 66 l.26 */
export const VOLEURS = 'voleurs-de-la-chambre-commune';
/** Le libellé et l'icône de l'étape de chaque table de la nuit (`tirerLaTableDeLaNuit`). */
const TABLES_DE_LA_NUIT = {
  [ANIMAL_NEGLIGE_SUITE]: { label: 'step.animalNegligeSuite', icon: 'voyage/en-selle' },
  [VOLEURS]: { label: 'step.voleursDeLaChambreCommune', icon: 'ressource/bourse' },
} as const satisfies Record<string, { label: MsgKey; icon: IconId }>;

/** Un Échec pose un État Exténué au porteur de la rangée. LDB 09 l.554 */
const extenueSurEchec = bandeDeNuit((get, _set, _band, row, hero) => (row.result!.success ? {} : { applique: poserLEtat(hero, COND.extenue, 1, get().catalogue) }));

/** Le Test de marche forcée du marcheur `h` (`testDeRegle`) sous le temps `temps` qu'il subit (`tempsSubiPar`), étape de
 *  nuit. LDB 51 l.195 ; EDOC 08 l.82 */
export function etapeDeMarcheForcee(h: Combatant, temps: Weather | undefined, cat: Catalogue): BuiltCascadeStep | undefined {
  const test = testDeRegle('temps-de-voyage', 'marche-forcee', cat);
  return monoStep({ id: `march-${h.id}`, kind: 'marche-forcee', actor: h, label: dataLabel(test.label), icon: 'voyage/a-pied',
    difficulty: test.difficulty, stake: stakeRef('nuit', 'marche-forcee', undefined, cat), ligne: { test: { skill: test.skill, contexte: 'etat' }, temps } }, cat);
}

/** Les Tests de marche forcée des marcheurs `ids` encore en vie du groupe. LDB 51 l.195 */
export const etapesDeLaMarche = (get: Get, ids: readonly string[]): BuiltCascadeStep[] =>
  get().party.flatMap((h) => (ids.includes(h.id) && !h.dead ? etapeDeMarcheForcee(h, tempsSubiPar(get(), h.id), get().catalogue) ?? [] : []));

/** CRB 038 l.31, CRB 039 l.173-175. Les avances sans repos peuvent franchir plusieurs
 *  minuits. Recalculer le jet du lendemain après l'issue validée du jour, y compris
 *  à la reprise de la cascade. Une Infection résorbée n'appelle plus de jet. */
const denouerLaPlaie: NightRowApplier = (get, set, band, row, hero, ctx) => {
  const cat = get().catalogue;
  const jour = Number(row.meta?.day ?? band.meta?.day);
  const fin = Number(row.meta?.dernierJour);
  const echec = band.kind === 'infection-plaie' && !row.result!.success;
  const temps: DeferredUpkeepTest[] = [];
  const ouvrir = tempsALEntretien(differe(get, set, hero, jour, (test) => { temps.push(test); }, cat), cat);
  const applique = band.kind === 'plaie-ouverte'
    ? issueDeLaPlaie(hero, row.result!.success)
    : echec ? issueDeLInfection(hero, ouvrir, cat) : [];
  return { applique, insert: [...deferredUpkeepSteps(get(), temps, ctx.steps.length, cat), ...lendemainDeLInfection(hero, jour, fin, cat)] };
};

function lendemainDeLInfection(hero: Combatant, jour: number, fin: number, cat: Catalogue): BuiltCascadeStep[] {
  if (!(jour < fin) || hero.dead || !infectionsActives(hero, cat)) return [];
  const spec = testDeLInfection(hero, fin, cat);
  const etape = monoStep({
    id: `infection-${hero.id}-j${jour + 1}`, kind: spec.kind, actor: hero, label: spec.label,
    icon: 'medical/infection', rollLabel: SKILL_RESISTANCE(cat), difficulty: spec.difficulty,
    stake: stakeRef('nuit', spec.kind, undefined, cat), ligne: { test: spec.test },
    meta: { ...spec.meta, day: jour + 1 },
  }, cat);
  return etape ? [etape] : [];
}

const SURVIE = { skill: { id: 'survie-en-exterieur' } } as const;

/** Le camp d'une compagnie : l'aube `day`, la `rudesse` du temps, les `cueilleurs` qui ont déjà cherché à manger ce
 *  jour-là ; `expose` : sa nuit réglée joue ensuite l'Exposition des campeurs (`expositionDuCamp`). */
interface CampDeCompagnie { day: number; rudesse: ExposureSeverity; cueilleurs: string[]; expose?: true }

/** Ce que la chaîne du camp porte d'étape en étape : ses `campeurs`, les `pourvus` et les `testes` du Test en cours. Au camp
 *  d'un seul lieu (`materielCompense`), son Test trouvé ou manqué dit les `abrites` et les `extenues`, puis la chaîne passe à
 *  la cueillette. LDB 09 l.554 ; CRB 030 l.25, l.31 */
interface ChaineDuCamp extends CampDeCompagnie { campeurs: string[]; pourvus: string[]; testes: string[]; abrites?: string[]; extenues?: string[] }

/** La nuit au camp du cœur de `cat`. LDB 09 l.554 ; CRB 030 l.31 */
const reglesDuCamp = (cat: Catalogue) => garanti(entreeDe('regles', 'camper', cat)?.camp, 'camper', 'nuit au camp');

/** L'étape du camp : l'un des `candidats`, que le groupe désigne, tente la Survie en extérieur, à la Difficulté de la rudesse
 *  du temps, la valeur `campement-difficulte` pour celle que la règle laisse à la table ; aucune sans candidat qui peut
 *  tenter. Le Test du seul lieu de tous se soutient ; les autres, chacun le sien, non. LDB 09 l.554 ; LDB 12 l.189 ;
 *  CRB 030 l.25, l.31 ; MyEdO/game#6112 */
function etapeDuCamp(candidats: Combatant[], chaine: ChaineDuCamp, cat: Catalogue): BuiltCascadeStep | undefined {
  const { difficultes, materielCompense } = reglesDuCamp(cat);
  const cueillette = chaine.abrites !== undefined;
  const id = `j${chaine.day}-${chaine.campeurs[0]}-${chaine.testes.length + 1}`;
  return monoStep({
    ...(cueillette
      ? { id: `cueillette-${id}`, kind: 'cueillette', label: t('step.cueillette'), icon: 'repos/campement', stake: stakeRef('nuit', 'cueillette', undefined, cat) }
      : { id: `campement-${id}`, kind: 'campement', label: t('step.campement'), icon: 'repos/campement', stake: stakeRef('nuit', 'abri-de-fortune', undefined, cat) }),
    difficulty: difficultes[chaine.rudesse] ?? regle('campement-difficulte', cat),
    groupe: { membres: candidats, ...(cueillette || !materielCompense ? { sansSoutien: true } : {}) }, test: SURVIE, meta: { ...chaine } }, cat);
}

/** La suite de la chaîne du camp `chaine` : l'étape du campeur suivant qui reste à pourvoir et n'a pas tenté (`etapeDuCamp`) ; sans lui,
 *  l'Exposition de la nuit réglée (`expositionDuCamp`). LDB 09 l.554 ; CRB 030 l.25 */
function suiteDuCamp(get: Get, chaine: ChaineDuCamp): BuiltCascadeStep[] {
  const candidats = campeursVivants(get, chaine.campeurs).filter((h) => !chaine.pourvus.includes(h.id) && !chaine.testes.includes(h.id));
  const suivant = etapeDuCamp(candidats, chaine, get().catalogue);
  return suivant ? [suivant] : chaine.expose ? expositionDuCamp(get, chaine.campeurs, chaine.abrites ?? chaine.pourvus) : [];
}

/** Ceux de `campeurs` à qui manque de quoi manger ce soir. LDB 18 l.338 ; MyEdO/game#7616 */
const sansVivresAuCamp = (campeurs: readonly Combatant[], cat: Catalogue): Combatant[] => aCourtDeVivres(campeurs, vivresAssuresParmi(campeurs) ? 0 : 1, cat);

/** La chaîne `chaine` du camp de `campeurs`, passée du lieu trouvé ou manqué à la cueillette de qui n'a pas de vivres, une fois
 *  par jour et par campeur. CRB 030 l.25 */
function versLaCueillette(campeurs: readonly Combatant[], chaine: Omit<ChaineDuCamp, 'pourvus' | 'testes'> & { abrites: string[] }, cat: Catalogue): ChaineDuCamp {
  const demunis = sansVivresAuCamp(campeurs, cat);
  return { ...chaine, pourvus: campeurs.filter((h) => !demunis.includes(h)).map((h) => h.id), testes: chaine.cueilleurs };
}

/** Les `campeurs` dans l'ordre où le DR d'un testeur les pourvoit : ceux qui ne peuvent pas tenter (`peutTenter`), puis
 *  les plus faibles valeurs de Survie en extérieur (`testValue`), l'ordre des `campeurs` à égalité.
 *  LDB 09 l.554 ; MyEdO/game#6112 */
function ordreDuPourvoi(campeurs: readonly Combatant[], cat: Catalogue): Combatant[] {
  const cle = (h: Combatant) => (peutTenter(h, SURVIE, cat) ? testValue(h, SURVIE, undefined, cat) : -Infinity);
  return campeurs.map((h, i) => ({ h, i, k: cle(h) })).sort((a, b) => a.k - b.k || a.i - b.i).map(({ h }) => h);
}

/** Le camp des `campeurs` d'une compagnie, à l'aube du jour `day`. Au camp d'un seul lieu : le Test qui le cherche, sauf
 *  si leur matériel les abrite déjà du froid, de la pluie et de l'Exposition, puis la cueillette. Ailleurs : l'étape de son premier testeur (`etapeDuCamp`) parmi ceux
 *  que le Test aurait à pourvoir ; sous une tente (`partyHasTent`), qui a ses vivres
 *  (`aCourtDeVivres`) est déjà pourvu, valeur maison. LDB 09 l.554 ; LDB 12 l.189 ; CRB 030 l.25, l.31 ; MyEdO/game#6112 ; MyEdO/game#7616 */
export function etapesDuCamp(campeurs: Combatant[], camp: CampDeCompagnie, cat: Catalogue): BuiltCascadeStep[] {
  const ids = campeurs.map((h) => h.id);
  const lieuCherche = sansMaterielDeCamp(campeurs).length > 0 || regle('penurie-d-eau', cat) || (camp.rudesse !== 'clement' && !exposureShelterFromTent(campeurs, cat));
  const deTous = reglesDuCamp(cat).materielCompense && !lieuCherche;
  const demunis = !reglesDuCamp(cat).materielCompense && partyHasTent(campeurs) ? sansVivresAuCamp(campeurs, cat) : campeurs;
  const chaine: ChaineDuCamp = deTous
    ? versLaCueillette(campeurs, { ...camp, campeurs: ids, abrites: [] }, cat)
    : { ...camp, campeurs: ids, pourvus: campeurs.filter((h) => !demunis.includes(h)).map((h) => h.id), testes: [] };
  const st = etapeDuCamp(campeurs.filter((h) => !chaine.pourvus.includes(h.id) && !chaine.testes.includes(h.id)), chaine, cat);
  return st ? [st] : [];
}

/** Ceux des `campeurs` dont l'Étape en cours a déjà joué une Activité de fourrage. CRB 030 l.25 */
const cueilleursDuJour = (get: Get, campeurs: readonly Combatant[]): string[] => campeurs.map((h) => h.id).filter((id) =>
  trajetDEtape(get(), voyageursDuHeros(get(), id))?.stage?.results.some((r) => r.actorId === id && activityById(r.activityId, get().catalogue)?.fourrage));

/** Le camp des `campeurs` de la compagnie `compagnie`, à l'aube du jour `day` (`etapesDuCamp`), sous le temps de son lieu
 *  (`meteoDuLieu`). `expose` : leur Exposition suit. LDB 09 l.554 ; CRB 030 l.31 ; MyEdO/game#5859 */
export function etapesDuCampDe(get: Get, compagnie: IdDeCompagnie, campeurs: Combatant[], day: number, expose?: true): BuiltCascadeStep[] {
  const { catalogue } = get();
  const { temps } = meteoDuLieu(get(), compagnie);
  return etapesDuCamp(campeurs, { day, rudesse: temps ? severiteDExposition(temps, catalogue) : 'clement', cueilleurs: cueilleursDuJour(get, campeurs), expose }, catalogue);
}

/** Le camp des `campeurs` de la compagnie du groupe (`etapesDuCampDe`). MyEdO/game#5859 */
export const etapesDuCampDuGroupe = (get: Get, campeurs: Combatant[], day: number, expose?: true): BuiltCascadeStep[] =>
  etapesDuCampDe(get, get().compagnieDuGroupe, campeurs, day, expose);

/** Le Test de Résistance du testeur `h` dont le Test du camp a échoué, à l'aube du jour `day`. LDB 09 l.554 */
const etapeDeResistanceDuCamp = (h: Combatant, day: number, cat: Catalogue): BuiltCascadeStep | undefined => monoStep({
  id: `campement-resistance-${h.id}`, kind: 'campement-resistance', actor: h, label: t('step.campementResistance'),
  icon: 'repos/campement', rollLabel: SKILL_RESISTANCE(cat), difficulty: 'intermediaire',
  stake: stakeRef('nuit', 'abri-de-fortune', undefined, cat),
  ligne: { test: { skill: { id: 'resistance' }, characteristic: 'endurance', contexte: 'etat' } },
  meta: { day },
}, cat);

/** Les campeurs de la nuit réglée `p` qui finit à l'aube `aube` : le groupe qui dort dehors, et les réservistes non logés de
 *  sa compagnie (`reservistesAuCamp`), sauf la nuit à bord. LDB 09 l.554 ; MyEdO/game#5859 */
function campeursDeLaNuit(get: Get, p: PendingRest, aube: number): Combatant[] {
  const aBord = Object.values(p.perHero).some(({ lodging }) => lodging === 'bord');
  return [...get().party.filter((h) => !h.dead && !attendSonDestin(get(), h) && p.perHero[h.id]?.lodging === 'dehors'), ...(aBord ? [] : reservistesAuCamp(get(), aube))];
}

/** L'Exposition du groupe engagé parmi les campeurs `ids` d'une nuit réglée : ceux que la Tente ou un Test du camp abrite
 *  (`pourvus`), puis les autres. LDB 09 l.554 ; LDB 18 l.328 ; CRB 037 l.57-59 ; plan
 *  `docs/plans/2026-12-03-tour-de-campagne.md` § 3.17 */
function expositionDuCamp(get: Get, ids: readonly string[], pourvus: readonly string[]): BuiltCascadeStep[] {
  const { catalogue, ecrireAuJournal, party } = get();
  const nuit = expositionDeLaNuit(get);
  if (nuit.severite === 'clement') return [];
  const engages = party.flatMap((h) => (ids.includes(h.id) ? [h.id] : []));
  return [true, false].flatMap((abrite) => {
    const campeurs = engages.filter((id) => (nuit.tente || pourvus.includes(id)) === abrite);
    const tests = exposureTestCount(nuit.severite, abrite, catalogue);
    if (abrite && !tests) ecrireAuJournal(campeursVivants(get, campeurs).flatMap((h) => mettreALAbri(h, catalogue)));
    const { bande, applique } = buildExposureBand(get, campeurs, nuit, tests, abrite ? { id: 'exposition-nocturne-abrites' } : {});
    ecrireAuJournal(applique);
    return bande;
  });
}

/** Convertit les Tests d'entretien DIFFÉRÉS (`runDailyUpkeep` onDeferTest — Faim/Soif/maladie/
 *  convalescence/dessoûlage, nuit d'un membre de la réserve) en étapes de cascade influençables, chacune au porteur de son
 *  dé (`porteurParId`, héros ou PNJ hébergé), avec leur enjeu verbatim (`stakes.json`)
 *  quand il est documenté. SOURCE UNIQUE partagée par la nuit (`buildNightCascade`) et l'avance
 *  d'horloge (`avancerLeTemps`). `startIndex` = décalage d'id quand d'autres étapes précèdent (marche forcée). #5350 */
export function deferredUpkeepSteps(
  s: Jeu, deferred: DeferredUpkeepTest[], startIndex = 0, cat: Catalogue = catalogueDuProcessus(),
): BuiltCascadeStep[] {
  const steps: BuiltCascadeStep[] = [];
  // Une bande se place au premier porteur rencontré. Reporter les récupérations après toutes les
  // plaies du même jour, y compris si le premier blessé du groupe n’a aucune plaie (CRB 038 l.13+31).
  const tests = momentDeLaRecuperation(cat) === 'finDuJour' ? [...deferred].sort((a, b) =>
    a.day - b.day || Number(a.kind === 'recuperation') - Number(b.kind === 'recuperation')) : deferred;
  for (const t of tests) {
    const id = `${t.kind}-${t.heroId}-j${t.day}-${startIndex + steps.length}`;
    if (t.kind === 'echeance-de-jauge' && t.heroId === WORLD_STEP_OWNER) {
      pousseSi(steps, etapeDuRecalcul(id, t.heroId, t, t.day));
      continue;
    }
    const h = porteurParId(s, t.heroId);
    if (!h || h.dead || (attendSonDestin(s, h) && !ISSUES_DUES.has(t.kind))) continue;
    if (t.kind === 'temps-de-maladie') {
      pousseSi(steps, etapeDuTemps(id, h.id, t, { day: t.day }));
      continue;
    }
    if (t.kind === 'echeance-de-jauge') {
      pousseSi(steps, etapeDuRecalcul(id, h.id, t, t.day));
      continue;
    }
    if (t.kind === 'epreuve-de-maladie') {
      pousseSi(steps, etapeDeLEpreuve(id, h.id, t.tirage.epreuve, dataLabel(t.label), { day: t.day }, cat));
      continue;
    }
    if (t.kind === 'risque-de-maladie') {
      steps.push(etapeDuRisque(id, h.id, t, cat));
      continue;
    }
    // MSRC 16 l.134 ; LDB 20 l.176
    if (t.tirage) {
      pousseSi(steps, tableStep({ id, kind: t.kind, label: dataLabel(t.label), icon: UPKEEP_STEP_ICON[t.kind],
        actorId: h.id, table: { tableId: tableDeLocalisation(t.tirage.forme, cat) }, stake: stakeRef('nuit', t.kind, undefined, cat), meta: { ...t.meta, day: t.day } as CascadeStepMeta }));
      continue;
    }
    const st = monoStep({ id, kind: t.kind, actor: h, label: dataLabel(t.label),
      // La compétence se DÉRIVE des ids quand le producteur les porte (Dessoûlage = Résistance à
      // l'alcool, LDB 09 l.485) ; sans ids, le repli reste la Résistance de l'entretien (LDB 18 l.338).
      icon: UPKEEP_STEP_ICON[t.kind] ?? 'navigation/des', rollLabel: testSkillLabel(t.test ?? {}, cat) ?? SKILL_RESISTANCE(cat),
      difficulty: t.difficulty, ...(t.contexte ? { contexte: t.contexte } : {}),
      // L'ENTRÉE JOUÉE (le symptôme dû ce jour) entre dans la clé : le renvoi descend à SA fiche.
      stake: stakeRef('nuit', t.kind, { entryId: symptomOf(t.meta as CascadeStepMeta | undefined) }, cat),
      // Ligne montée par le wrapper d'entretien (`entretien/tests.ts`, `rollStep`) AU MOMENT du Test dû : la
      // remonter ici la calculerait sur un héros que l'entretien a changé entre-temps.
      montee: ligneReportee(t),
      teste: designeGaranti(t.test ?? {}, t.kind),
      // Le JOUR rejoint le `meta` : il entre dans la CLÉ de bande (`nightBands`) — trois jours
      // franchis font trois bandes de Dessoûlage, pas trois rangées de même id dans une seule.
      meta: { ...t.meta, day: t.day } as CascadeStepMeta }, cat);
    if (!st) continue;
    steps.push(st);
  }
  return steps;
}

/**
 * Construit la cascade d'UNE nuit (single-night INTERACTIVE) : avance l'horloge à l'aube, applique
 * l'entretien et la récupération sans jet, puis monte les étapes influençables. Réutilise les calculs
 * et les bandes de Contraction communs avec `sleepParty`. Renvoie les étapes et l'horloge avant et
 * après le repos.
 */
export function buildNightCascade(get: Get, set: Set, p: PendingRest, opts: { fedDaily?: CouvertDuJour; extraContagion?: ContagionSpec[] } = {}): { steps: BuiltCascadeStep[]; slept: { from: number; to: number } } {
  const from = get().gameTime;
  protegerAuCoucher(get, p);
  const pas = { debut: from, fin: aubeApresNuits(from, 1, get().catalogue), minuit: false };
  const contagion = avancerLaNuitReglee(get, set, p, pas);
  const entretien = effectuerLEntretienDeLaNuitReglee(get, set, p, pas, contagion, opts.extraContagion ?? [], { fedDaily: opts.fedDaily });
  reveillerLeGroupe(get, set);
  const steps = construireLesEtapesDeLaNuitReglee(get, set, p, pas, entretien);
  return { steps, slept: { from, to: get().gameTime } };
}

export type RepriseDeLaNuitReglee =
  | { phase: 'apresMinuit' }
  | { phase: 'entretien'; pas: PasDeNuit; contagion: ContagionSpec[] }
  | { phase: 'etapes'; pas: PasDeNuit; entretien: BuiltCascadeStep[] };

function protegerAuCoucher(get: Get, p: PendingRest): void {
  // CRB 037 l.57-59 ; #6164 c.7652158286. Un couchage couvert protège dès le coucher.
  for (const h of get().party) {
    const couchage = p.perHero[h.id]?.lodging;
    if (!couchage || !h.activeEffects?.some(perilDExposition)) continue;
    const nuit = expositionDeLaNuit(get);
    if (couchage !== 'dehors' || (nuit.tente && !nuit.tests)) {
      const abri = mettreALAbri(h, get().catalogue);
      if (abri.length) get().ecrireAuJournal(abri);
    }
  }
}

function avancerLaNuitReglee(get: Get, set: Set, p: PendingRest, pas: PasDeNuit): ContagionSpec[] {
  const minutes = pas.fin - pas.debut;
  const contagion = calculerLesTestsDExposition(
    get, set, minutes, groupesDeLaNuit(get, set, p), p.travelHalt ? incubationPendantLeVoyage(get) : undefined,
  );
  get().avancerLHorloge(minutes);
  return contagion;
}

/** LDB 18 l.202, l.342 ; LDB 20 l.110, l.135, l.162 ; LDB 66 l.14 */
function effectuerLEntretienDeLaNuitReglee(
  get: Get, set: Set, p: PendingRest, pas: PasDeNuit, exposition: readonly ContagionSpec[], extraContagion: readonly ContagionSpec[],
  couvert: Pick<Parameters<typeof runDailyUpkeep>[2], 'fedDaily' | 'nuitPayee'> = {},
): BuiltCascadeStep[] {
  // Le second pas d'une nuit coupée à minuit n'ouvre pas de nuit d'écurie. LDB 66 l.14
  const nuitOuverte = get().lastNightDay === dayIndex(get().gameTime);
  set({ lastNightDay: dayIndex(get().gameTime) });
  const contagion = [...exposition];
  const deferred: DeferredUpkeepTest[] = [];
  const camps: BuiltCascadeStep[] = [];
  const jeuneurs = new Set(get().party.filter((h) => p.perHero[h.id]?.food === 'rien').map((h) => h.id));
  runDailyUpkeep(get, set, { ...couvert, jeuneurs, reposDepuis: pas.debut,
    maitresALAuberge: nuitOuverte ? [] : get().party.filter((h) => p.perHero[h.id] && toitDuCouchage(p.perHero[h.id].lodging) === 'auberge').map((h) => h.id),
    onDeferTest: (t) => deferred.push(t), onContagion: (c) => contagion.push(c),
    // Le camp de cette aube se joue après le sommeil (`construireLesEtapesDeLaNuitReglee`).
    onCamp: (campeurs, day) => { if (day !== dayIndex(pas.fin)) camps.push(...etapesDuCampDuGroupe(get, campeurs, day)); } });
  const s = get();
  const { catalogue } = s;
  const steps: BuiltCascadeStep[] = [];
  // MARCHE FORCÉE de la journée de voyage (LDB 51 l.195) : un jet par héros — la chaîne ouvre la cascade.
  steps.push(...etapesDeLaMarche(get, p.travelMarch ?? []));
  // Tests d'entretien DIFFÉRÉS (faim, soif, maladie, convalescence, dessoûlage) → étapes influençables.
  steps.push(...deferredUpkeepSteps(s, deferred, steps.length, catalogue), ...camps);
  // LDB 20 l.206 ; MDG 14 l.208 ; LDB 66 l.5
  steps.push(...etapesDeContagion(get, set, [...contagion, ...extraContagion]));
  return steps;
}

/** L'étape de la table `tableId` de `tables.json` pour `actorId`, sous le jour et la bête liée de `meta`, puis la couture
 *  derrière laquelle la nuit reprend, le Test qu'une rangée ouvre joué. AA 09 l.15 ; LDB 66 l.26 */
function tirerLaTableDeLaNuit(
  tableId: keyof typeof TABLES_DE_LA_NUIT, actorId: string, cat: Catalogue, meta?: CascadeStepMeta,
): BuiltCascadeStep[] {
  const { label, icon } = TABLES_DE_LA_NUIT[tableId];
  const id = `${tableId}-${meta?.beteLiee ?? actorId}`;
  const table = tableStep({ id, kind: 'tableDuRepos', label: t(label), icon, actorId, table: { tableId }, stake: enjeuDuTirage(tableId, cat), ...(meta ? { meta } : {}) });
  return table ? [table, coutureStep({ id: `${id}-fin`, kind: 'suiteDuRepos', label: t('rf.nuit') })] : [];
}

/** Les voleurs de la nuit réglée `p` : leur table pour le dormeur de la chambre commune, le dé qui le désigne d'abord
 *  quand ils sont plusieurs. LDB 66 l.26 ; TAV 22 l.15 ; MyEdO/game#7698 */
function voleursDeLaChambreCommune(get: Get, p: PendingRest): BuiltCascadeStep[] {
  const { catalogue, party } = get();
  if (!regle(VOLEURS, catalogue)) return [];
  const dormeurs = party.filter((h) => !h.dead && !attendSonDestin(get(), h) && p.perHero[h.id]?.lodging === 'commune');
  if (dormeurs.length < 2) return dormeurs.flatMap((h) => tirerLaTableDeLaNuit(VOLEURS, h.id, catalogue));
  const steps: BuiltCascadeStep[] = [];
  pousseSi(steps, dieStep({
    id: 'dormeur-vise', kind: 'cibleDuVol', worldOwner: true, icon: TABLES_DE_LA_NUIT[VOLEURS].icon,
    label: t('step.dormeurVise', { dormeurs: dormeurs.map((h, i) => `${i + 1} ${nomDe(h)}`).join(', ') }),
    spec: { n: 1, sides: dormeurs.length }, stake: enjeuDuTirage(VOLEURS, catalogue), meta: { candidats: dormeurs.map((h) => h.id) },
  }));
  return steps;
}

function construireLesEtapesDeLaNuitReglee(
  get: Get, set: Set, p: PendingRest, pas: PasDeNuit, entretien: readonly BuiltCascadeStep[],
): BuiltCascadeStep[] {
  const log: EntreeDuJournal[] = [];
  const { catalogue } = get();
  const steps = [...entretien, ...etapesDuTrainDeVie(get)]; // LDB 08 l.97-99
  const dormeurs = etapesDesDormeurs(get, { jour: dayIndex(pas.fin) - 1, reposDepuis: pas.debut });
  steps.push(...dormeurs.etapes);
  log.push(...dormeurs.journal);

  const campeurs = campeursDeLaNuit(get, p, pas.fin);
  if (campeurs.length) {
    const day = dayIndex(pas.fin);
    const nuit = expositionDeLaNuit(get);
    if (nuit.tente && nuit.severite !== 'clement') log.push(entreeDeGeste(null, { verbe: 'monterLaTente' }));
    const ids = campeurs.map((h) => h.id);
    const camp = p.campAuCoucher ? [] : etapesDuCampDuGroupe(get, campeurs, day, true);
    for (const h of campeursVivants(get, p.campAuCoucher?.aResister ?? [])) pousseSi(steps, etapeDeResistanceDuCamp(h, day, catalogue));
    log.push(...campeursVivants(get, p.campAuCoucher?.extenues ?? []).flatMap((h) => poserLEtat(h, COND.extenue, 1, catalogue)));
    steps.push(...(camp.length ? camp : expositionDuCamp(get, ids, p.campAuCoucher?.abrites ?? [])));
  }

  steps.push(...voleursDeLaChambreCommune(get, p));

  // BANDES (#1117 L3) : les Tests qui répondent à la MÊME entrée de règle le MÊME jour font UNE
  // fenêtre, une rangée par héros appelé — 1er des TROIS bâtisseurs à passer par la fabrique.
  const banded = nightBands(steps, get);

  // Journal : le titre de nuit + tout ce qui s'est ajouté APRÈS l'entretien (tente, récupération sans
  // jet…) — l'entretien lui-même est déjà dans le journal (`runDailyUpkeep`, écriture unique, #216).
  set(touchActors(get()));
  get().ecrireAuJournal([entreeDeJalon({ flux: 'repos', moment: 'ouverture', jours: 1 }), ...log]);
  bus.emit(EVT.SCENE_DIRTY);
  return banded;
}

/** LDB 66 l.12-16 */
export function serviceBrass(id: string, cat: Catalogue): number {
  const service = entreeDe('trappings', id, cat);
  if (!service) throw new Error(`restCost : tarif de service introuvable au catalogue "${id}" (trappings.json).`);
  return toBrass(priceToMoney(service.price));
}

/** La qualité d'une chambre et d'un repas : facteur des prix listés, risque (en %) d'exposition à la
 *  Courante galopante du repas consommé. LDB 66 l.5 */
const QUALITE_DU_REPOS = {
  pietre: { prix: 0.5, courante: 10 },
  normale: { prix: 1, courante: 0 },
  grande: { prix: 2, courante: 0 },
} as const satisfies Record<QualiteDeRepos, { prix: number; courante: number }>;

/** Les lits et le prix (en chambres privées) de chaque couchage en chambre. LDB 66 l.28 ; TAV 18 l.29-31 */
export const CHAMBRES = { chambre: { lits: 2, prix: 1 }, grande: { lits: 4, prix: 2 }, belle: { lits: 2, prix: 2 } } as const satisfies Record<CouchageEnChambre, { lits: number; prix: number }>;

/** LDB 66 l.12-16, l.28 */
const SERVICES_DU_REPOS: Record<CouchageDuRepos['id'], { id: string; multiplicateur: number; lits?: number; risqueDuRepas?: boolean }> = {
  commune: { id: 'chambre-commune-nuit', multiplicateur: 1 },
  chambre: { id: 'chambre-privee-nuit', multiplicateur: CHAMBRES.chambre.prix, lits: CHAMBRES.chambre.lits },
  grande: { id: 'chambre-privee-nuit', multiplicateur: CHAMBRES.grande.prix, lits: CHAMBRES.grande.lits },
  belle: { id: 'chambre-privee-nuit', multiplicateur: CHAMBRES.belle.prix, lits: CHAMBRES.belle.lits },
  repas: { id: 'repas-auberge', multiplicateur: 1, risqueDuRepas: true },
};

/** LDB 66 l.5 */
export function prixDuCouchage(couchage: CouchageDuRepos, qualite: QualiteDeRepos, facteur = 1, cat: Catalogue = catalogueDuProcessus()): Money {
  if (couchage.price) return fromBrass(toBrass(toMoney(couchage.price)) * facteur);
  const service = SERVICES_DU_REPOS[couchage.id];
  const prix = serviceBrass(service.id, cat) * service.multiplicateur;
  return fromBrass(Math.ceil(prix * QUALITE_DU_REPOS[qualite].prix * facteur));
}

/** Le couchage `id` de la nuit `p`, `undefined` s'il n'y est pas offert. */
export const couchageDuRepos = (p: Pick<PendingRest, 'couchages'>, id: CouchageDuRepos['id']): CouchageDuRepos | undefined => p.couchages.find((o) => o.id === id);

/** Le couchage en chambre de l'appariement de troupe (`appariementEnChambres`) : le premier de `CHAMBRES` que la nuit
 *  offre. */
const chambreDeTroupe = (p: Pick<PendingRest, 'couchages'>): CouchageEnChambre | undefined => COUCHAGES_EN_CHAMBRE.find((o) => couchageDuRepos(p, o));
export const COUCHAGES_EN_CHAMBRE = Object.keys(CHAMBRES) as CouchageEnChambre[];
/** Le libellé d'une chambre prise et d'une chambre neuve, par couchage. */
export const LIBELLES_DE_CHAMBRE = {
  chambre: { prise: 'rf.chambre', neuve: 'rf.chambreNeuve' },
  grande: { prise: 'rf.grandeChambre', neuve: 'rf.grandeChambreNeuve' },
  belle: { prise: 'rf.belleChambre', neuve: 'rf.belleChambreNeuve' },
} as const satisfies Record<CouchageEnChambre, { prise: MsgKey; neuve: MsgKey }>;
const ID_DE_CHAMBRE = new RegExp(`^(${COUCHAGES_EN_CHAMBRE.join('|')})-([1-9]\\d*)$`);

/** Le couchage et le numéro de la chambre `id` ; `null` : `id` n'est pas une chambre. */
function lireLaChambre(id: string): { couchage: CouchageEnChambre; numero: number } | null {
  const m = ID_DE_CHAMBRE.exec(id);
  return m ? { couchage: m[1] as CouchageEnChambre, numero: Number(m[2]) } : null;
}
const idDeChambre = (couchage: CouchageEnChambre, numero: number): IdDeChambre => `${couchage}-${numero}`;

/** Une chambre de la nuit : son id, son couchage, son numéro et ses occupants. */
export interface ChambreDuRepos { id: IdDeChambre; couchage: CouchageEnChambre; numero: number; occupants: string[] }

/** Les chambres de la nuit, dérivées du couchage de chaque héros vivant réglé, par couchage puis par numéro. PUR. */
export function chambresDuRepos(p: Pick<PendingRest, 'perHero'>, party: Combatant[]): ChambreDuRepos[] {
  const parId = new Map<string, ChambreDuRepos>();
  for (const h of party) {
    const id = !h.dead ? p.perHero[h.id]?.lodging : undefined;
    const lue = id === undefined ? null : lireLaChambre(id);
    if (!id || !lue) continue;
    const c = parId.get(id) ?? { id, ...lue, occupants: [] };
    c.occupants.push(h.id);
    parId.set(id, c);
  }
  return [...parId.values()].sort((a, b) => COUCHAGES_EN_CHAMBRE.indexOf(a.couchage) - COUCHAGES_EN_CHAMBRE.indexOf(b.couchage) || a.numero - b.numero);
}

/** Une chambre offerte au dormeur : son couchage, son numéro, ses lits, ceux qui y dorment, et si elle est pleine sans lui. */
interface ChambreOfferte { couchage: CouchageEnChambre; numero: number; lits: number; occupants: string[]; pleine: boolean }

/** Un couchage que la nuit offre au dormeur `pid` (`undefined` : hors de toute rangée) : son id, son libellé, sa
 *  chambre (`null` hors chambre) et sa raison de fermeture (`refus`) ou `null`. */
export interface CouchageDeLaNuit { id: RestLodging; libelle: string; chambre: ChambreOfferte | null; refus: RaisonDuRefus | null }

/** Les chambres que la nuit offre au dormeur `pid` : une chambre prise, fermée s'il n'y dort pas et que ses lits sont
 *  tous occupés, ou la chambre neuve d'un couchage de la nuit (numéro libre suivant). PUR. */
function chambresOffertes(p: Pick<PendingRest, 'perHero' | 'couchages'>, party: Combatant[], pid?: string): CouchageDeLaNuit[] {
  const prises = chambresDuRepos(p, party);
  const nom = (id: string) => party.find((h) => h.id === id)?.label ?? id;
  const ouvertes = prises.map((c) => {
    const lits = CHAMBRES[c.couchage].lits;
    const chambre = t(LIBELLES_DE_CHAMBRE[c.couchage].prise, { n: c.numero, lits });
    const autres = c.occupants.filter((o) => o !== pid).map(nom);
    const pleine = c.occupants.length >= lits && !c.occupants.includes(pid ?? '');
    return {
      id: c.id, libelle: autres.length ? t('rf.chambreAvec', { chambre, noms: listeEt(autres) }) : chambre,
      chambre: { couchage: c.couchage, numero: c.numero, lits, occupants: c.occupants, pleine }, refus: pleine ? { motif: 'chambrePleine' as const } : null,
    };
  });
  const neuves = COUCHAGES_EN_CHAMBRE.filter((couchage) => couchageDuRepos(p, couchage)).map((couchage) => {
    let numero = 1;
    while (prises.some((c) => c.id === idDeChambre(couchage, numero))) numero++;
    const lits = CHAMBRES[couchage].lits;
    return { id: idDeChambre(couchage, numero), libelle: t(LIBELLES_DE_CHAMBRE[couchage].neuve, { lits }), chambre: { couchage, numero, lits, occupants: [], pleine: false }, refus: null };
  });
  return [...ouvertes, ...neuves];
}

/** Les couchages que la nuit offre au dormeur `pid` : les chambres d'une auberge, puis les couchages sans chambre
 *  (`lodgingOptions`). PUR. LDB 66 */
export function couchagesDeLaNuit(p: Pick<PendingRest, 'perHero' | 'couchages' | 'places'>, party: Combatant[], pid?: string): CouchageDeLaNuit[] {
  return [
    ...chambresOffertes(p, party, pid),
    ...lodgingOptions(p).map((id) => ({ id, libelle: garanti(libelleDuLitteral(id, 'couchage'), id, 'couchage sans chambre'), chambre: null, refus: null })),
  ];
}

/** L'appariement par défaut en chambres du couchage `couchage` : les héros vivants de `heros`, dans leur ordre, par lits
 *  de la chambre, vers l'id de leur chambre. LDB 66 l.28 PUR. */
export function appariementEnChambres(heros: Combatant[], couchage: CouchageEnChambre): Record<string, IdDeChambre> {
  return Object.fromEntries(heros.filter((h) => !h.dead).map((h, i) => [h.id, idDeChambre(couchage, Math.floor(i / CHAMBRES[couchage].lits) + 1)]));
}

/** Couchages sans chambre que propose la nuit — PAR HÉROS ensuite (choix personnels) ; avec les chambres
 *  d'une auberge : `couchagesDeLaNuit`. */
export function lodgingOptions(p: Pick<PendingRest, 'places' | 'couchages'>): CouchageSansChambre[] {
  const { places } = p;
  const out: CouchageSansChambre[] = [];
  if (couchageDuRepos(p, 'commune')) out.push('commune');
  if (places.maison) out.push('maison');
  if (places.bord) out.push('bord'); // à bord = hamacs (MDG 03 l.71) ; par défaut si offert
  if (places.camp || places.auberge || places.maison) out.push('dehors'); // la belle étoile reste un choix
  return out;
}

/** Pitances qu'offre la nuit (repas d'auberge, table de la maison), communes à toute la troupe. */
export const pitancesDuLieu = (p: Pick<PendingRest, 'places' | 'couchages'>): Extract<RestFood, 'repas' | 'maison'>[] => [...(couchageDuRepos(p, 'repas') ? ['repas' as const] : []), ...(p.places.maison ? ['maison' as const] : [])];

/** Pitances proposées à un héros (orthogonales au couchage : manger à l'auberge et dormir dehors est permis).
 *  « ration » si le garde-manger de l'état `s` en a une au prochain minuit : la cale à bord en mer (`caleDuGroupe`), sinon
 *  le sac de l'un de ceux de sa table (`table`, lui compris). MDG 14 l.238 ; LDB 18 l.338 ; LDB 66 l.20 ; #4770 */
export function foodOptions(s: Pick<Jeu, 'travelPlan' | 'vessel' | 'gameTime'>, p: Pick<PendingRest, 'places' | 'couchages'>, table: readonly Combatant[], cat: Catalogue): RestFood[] {
  const cale = caleDuGroupe(s);
  const servie = cale ? rationsDeLaCale(cale, (dayIndex(s.gameTime) + 1) * MINUTES_PER_DAY, cat)(1, []) !== null : table.some((h) => (h.items ?? []).some((i) => isRation(i)));
  return [...pitancesDuLieu(p), ...(servie ? ['ration' as const] : []), 'rien'];
}

/** Pitances du choix « pour toute la troupe » : celles du lieu, sans la ration, qui dépend du garde-manger de chacun. */
export function nourrituresDeTroupe(p: Pick<PendingRest, 'places' | 'couchages'>): RestFood[] {
  return [...pitancesDuLieu(p), 'rien'];
}

/** Ce que la note d'une nuit lit d'elle. */
type PartsDeLaNuit = Pick<PendingRest, 'couchages' | 'quality' | 'perHero' | 'jours'>;

/** Part de chaque héros vivant réglé dans la note du repos, par nuit × days, au prix de chaque couchage pris
 *  (`prixDuCouchage`) ; d'une chambre partagée, un sou du reste à chacun de ses premiers occupants (ingénierie). La somme
 *  des parts EST `restCost`. LDB 66 l.12-16, l.28 */
export function partsDuRepos(p: PartsDeLaNuit, party: Combatant[], cat: Catalogue = catalogueDuProcessus()): Record<string, Money> {
  const prixDe = (id: CouchageDuRepos['id']) => toBrass(prixDuCouchage(garanti(couchageDuRepos(p, id), id, 'couchage de la nuit'), p.quality, 1, cat));
  const enChambre = new Map<string, number>();
  for (const c of chambresDuRepos(p, party)) {
    const prix = prixDe(c.couchage);
    c.occupants.forEach((id, i) => enChambre.set(id, Math.floor(prix / c.occupants.length) + (i < prix % c.occupants.length ? 1 : 0)));
  }
  const parts: Record<string, Money> = {};
  for (const h of party.filter((x) => !x.dead && p.perHero[x.id])) {
    const { lodging, food } = p.perHero[h.id];
    const brass = (lodging === 'commune' ? prixDe('commune') : 0) + (food === 'repas' ? prixDe('repas') : 0);
    parts[h.id] = fromBrass(((enChambre.get(h.id) ?? 0) + brass) * Math.max(1, p.jours));
  }
  return parts;
}

/** Coût total du repos : la somme des `partsDuRepos`. */
export function restCost(p: PartsDeLaNuit, party: Combatant[], cat: Catalogue = catalogueDuProcessus()): Money {
  return fromBrass(Object.values(partsDuRepos(p, party, cat)).reduce((n, m) => n + toBrass(m), 0));
}

/** Offre de repos À LA POSITION DU GROUPE : la scène résolue (`reposDeLaScene`) à la zone de repos (rect d'auteur)
 *  qui l'y couvre, prioritaire, sinon à la scène entière. PARAMÉTRABLE SUR LA ZONE dans l'éditeur. */
export function restPlacesHere(st: Jeu): ReturnType<typeof reposDeLaScene> | null {
  const sc = st.scene;
  if (!sc) return null;
  const pos = st.partyPos;
  const zone = pos ? [...(sc.restZones ?? [])].reverse().find((z) =>
    pos.x >= z.rect.x && pos.x < z.rect.x + z.rect.w && pos.y >= z.rect.y && pos.y < z.rect.y + z.rect.h
    && (z.rect.z ?? 0) === (pos.z ?? 0)) : undefined;
  const repos = reposDeLaScene(sc, zone);
  const { places } = repos;
  return places.auberge || places.maison || places.camp ? repos : null;
}

/** Options d'`ouvrirLeRepos` : l'APPELANT dit où le groupe dort (`places` = l'offre, `lieu` = où). */
export interface OpenRestOpts {
  lieu: LieuDuRepos;
  places?: RestPlaces;
  quality?: QualiteDeRepos;
  /** Les couchages d'auberge de la nuit : ceux de l'établissement résolus par `placeServices`, ou ceux que la scène
   *  déclare (`Scene.rest.couchages`, `restPlacesHere`) ; absents : ceux d'une auberge de scène (`couchagesDeLAubergeDeScene`). */
  couchages?: readonly CouchageDuRepos[];
  jours?: number;
  travelHalt?: boolean;
  /** Le jour de voyage CLOS par cette halte — rejoint `travelPlan.log`, sa seule demeure. */
  travelDay?: import('./travelFlow').TravelRecapDay;
  travelMarch?: string[];
}

/** Le repos qu'offre l'endroit où se tient le groupe : à un lieu de la carte, l'établissement d'hébergement
 *  `hebergementId` (`hebergementsDuLieu`), son offre de repos (places, qualité, couchages d'auberge) et son nom d'auteur (le
 *  nom du lieu sans lui) ; ailleurs, la scène à la position du groupe (`restPlacesHere`) ; `null` : aucun. */
export function reposDuLieu(get: Get, hebergementId?: string): OpenRestOpts | null {
  const s = get();
  const ici = lieuDuGroupe(s);
  if (ici) {
    const etablissement = hebergementsDuLieu(s).find((svc) => svc.id === hebergementId);
    if (!etablissement) return null;
    const nom = etablissement.nommeParLAuteur ? dataLabel(etablissement.label) : libelleOuAbsence(ici, 'lieu', ici.id);
    return { ...etablissement.rest, lieu: { nom } };
  }
  const scene = restPlacesHere(s);
  return scene && { ...scene, lieu: sceneLieu(get) };
}

/** Le repos ne s'ouvre ni en combat ni sur une nuit qui attend encore son règlement : la garde de toute ouverture
 *  (`ouvrirLeRepos`), le verdict de l'effet `rest`, et le premier refus du verbe (`refusDuRepos`). PUR. */
export const refusDuReposClos = (s: Pick<Jeu, 'battle' | 'pendingRest'>): RaisonDuRefus | null =>
  (s.battle ? { motif: 'enCombat', effet: 'rest' } : s.pendingRest ? { motif: 'nuitARegler' } : null);

/** Refus du verbe `ouvrirLeRepos` : le repos clos (`refusDuReposClos`), l'hébergement `hebergementId` fermé
 *  (`refusDuServiceFerme`) ou inconnu au lieu de la carte, ou aucun repos : un hébergement qui ne vend aucun lit,
 *  ou, hors lieu, aucun là où se tient le groupe (`restPlacesHere`) ; `null` : il s'ouvre. Verdict UNIQUE du verbe et de son offre (`gesteDuRepos`). PUR. */
export function refusDuRepos(s: Jeu, hebergementId?: string): RaisonDuRefus | null {
  const ferme = refusDuReposClos(s) ?? refusDuServiceFerme(s, hebergementId);
  if (ferme) return ferme;
  if (lieuDuGroupe(s)) {
    const hebergement = hebergementsDuLieu(s).find((svc) => svc.id === hebergementId);
    if (!hebergement) return { motif: 'etablissementInconnu', id: hebergementId ?? '' };
    return hebergement.rest.couchages.some((c) => !SERVICES_DU_REPOS[c.id].risqueDuRepas) ? null : { motif: 'sansRepos' };
  }
  return restPlacesHere(s) ? null : { motif: 'sansRepos' };
}

/** L'offre de dormir là où se tient le groupe, porteur la scène (`restPlacesHere`, `ouvrirLeRepos`) : son refus,
 *  `refusDuRepos`. PUR. #5477 */
export function gesteDuRepos(s: Jeu): GesteFermable {
  return { geste: { verbe: 'ouvrirLeRepos', args: [] }, refus: refusDuRepos(s) };
}

/** Le réglage que la nuit propose à chaque héros vivant du groupe, le premier dont les bourses couvrent la note : sous un
 *  toit d'abord, la chambre de troupe puis les couchages sans chambre, dehors en dernier ; sous chacun, la première
 *  pitance offerte, puis la suivante, aucune à qui a déjà pris le repas de la seule journée. LDB 66 l.12-16, l.28 */
function nuitParDefaut(s: Jeu & CatalogueDeLaPartie, nuit: Omit<PartsDeLaNuit, 'perHero'> & Pick<PendingRest, 'places'>): PendingRest['perHero'] {
  const { party, catalogue: cat } = s;
  const vivants = party.filter((h) => !h.dead);
  const chambre = chambreDeTroupe(nuit);
  const chambres = chambre && appariementEnChambres(vivants, chambre);
  const sansChambre = lodgingOptions(nuit);
  const toits: ((h: Combatant) => RestLodging)[] = [
    ...(chambres ? [(h: Combatant) => chambres[h.id]] : []), ...sansChambre.filter((c) => c !== 'dehors').map((c) => () => c),
  ];
  const pitances = vivants.map((h): RestFood[] => (nuit.jours === 1 && h.hunger?.coveredDay === true ? ['rien'] : foodOptions(s, nuit, vivants, cat)));
  const rangs = [...Array(Math.max(1, ...pitances.map((p) => p.length))).keys()];
  const nuits = [toits, sansChambre.filter((c) => c === 'dehors').map((c) => () => c)].flatMap((couchages) => rangs.flatMap((k) => couchages.map((couchage) =>
    Object.fromEntries(vivants.map((h, i) => [h.id, { lodging: couchage(h), food: pitances[i][Math.min(k, pitances[i].length - 1)] }])))));
  return nuits.find((perHero) => !refusDuMontant(s, restCost({ ...nuit, perHero }, party, cat))) ?? nuits[nuits.length - 1];
}

/** Ouvre la modale de Repos avec une OFFRE de lieux (effet, halte de voyage, bouton de Repos).
 *  LDB 22 l.64 ; CRB 046 l.89 ; LDB 66 l.12-16 ; CRB 072 l.91 */
export function ouvrirLeRepos(get: Get, set: Set, opts: OpenRestOpts): void {
  const st = get();
  if (refusDuReposClos(st)) return;
  const places = { ...(opts.places ?? { maison: true, camp: true }) }; // #2097
  const quality = opts.quality ?? 'normale';
  const couchages = places.auberge ? structuredClone(opts.couchages ?? couchagesDeLAubergeDeScene(st.catalogue)) : [];
  const repas = couchageDuRepos({ couchages }, 'repas');
  const lieu = lieuDuFret(st);
  const repasRefuse = !repas ? null : lieu !== undefined && estPose(st, lieu, 'vivres-gates') ? entreeDeLEtat(st, 'pose.vivres-gates', lieu) : toBrass(prixDuCouchage(repas, quality, 1, st.catalogue)) > 0 ? motifDuRefusDuPrixDesAliments(st)?.entree : null;
  const facteurAliments = repas ? facteurDuPrixDesAliments(st) : 1;
  const nuit = {
    places,
    couchages: repasRefuse ? couchages.filter((couchage) => couchage !== repas)
      : facteurAliments === 1 ? couchages
      : couchages.map((couchage) => couchage === repas ? { ...couchage, price: prixDuCouchage(couchage, quality, facteurAliments, st.catalogue) } : couchage),
  };
  const days = Math.max(1, opts.jours ?? 1);
  const perHero = nuitParDefaut(st, { ...nuit, quality, jours: days });
  // CHRONIQUE de voyage (#333) : une halte de voyage porte le jour FINALISÉ — on l'accumule sur le plan
  // (même `set` que la nuit à régler) pour que le trajet en vue (`voyageEnVue`) en tienne le journal (une journée par
  // jour passé), source unique (STRUCTURE `TravelRecapDay`, jamais une chaîne recomposée). No-op hors halte.
  const logPatch = opts.travelDay && st.travelPlan
    ? { travelPlan: { ...st.travelPlan, log: [...(st.travelPlan.log ?? []), opts.travelDay] } }
    : {};
  set({ ...logPatch, pendingRest: { ...nuit, lieu: opts.lieu, quality, jours: days, perHero, phase: 'setup', travelHalt: opts.travelHalt, travelMarch: opts.travelMarch } });
  if (repasRefuse) get().ecrireAuJournal(repasRefuse);
}

/** Le dormeur `pid` de la nuit à régler : un héros du groupe qui dort ici, tant que la nuit n'est pas réglée. */
export const dormeurDuRepos = (s: Pick<Jeu, 'pendingRest' | 'party'>, pid: string | undefined): Combatant | undefined =>
  (s.pendingRest?.phase === 'setup' && pid !== undefined && s.pendingRest.perHero[pid] ? s.party.find((h) => h.id === pid) : undefined);

/** Les choix de la nuit à régler (`CorpsDesChoix`) : le couchage et la pitance du dormeur de la rangée. */
export function choixDuRepos(get: Get, set: Set) {
  const regler = (pid: string, patch: Partial<PendingRest['perHero'][string]>) => {
    const p = garanti(get().pendingRest, pid, 'nuit à régler');
    set({ pendingRest: { ...p, perHero: { ...p.perHero, [pid]: { ...p.perHero[pid], ...patch } } } });
  };
  return {
    repos: {
      couchage: (lodging, pid) => regler(pid, { lodging }),
      pitance: (food, pid) => regler(pid, { food }),
    },
  } satisfies Partial<CorpsDesChoix>;
}

/** Les bourses du groupe couvrent-elles la note de la halte réglée (`restCost`) ? Vrai sans halte. LDB 66 */
export function noteDAubergeCouverte(s: Pick<Jeu, 'pendingRest'> & EtatDesRangs, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !s.pendingRest || !refusDuMontant(s, restCost(s.pendingRest, s.party, cat));
}

/** Les risques d'exposition des couchages que prend un dormeur réglé `cfg` : le `risque` de chaque couchage pris
 *  (ACE 04 l.246), le repas sans risque propre exposant à la Courante galopante de la qualité (LDB 66 l.5). PUR. */
export function risquesDesCouchages(p: Pick<PendingRest, 'couchages' | 'quality'>, cfg: PendingRest['perHero'][string]): { maladie: string; pourcent: number }[] {
  const couchage = cfg.lodging === 'commune' ? 'commune' : lireLaChambre(cfg.lodging)?.couchage;
  // Le repas est résolu en premier pour conserver l'ordre des tirages.
  const prises: (CouchageDuRepos['id'] | undefined)[] = [cfg.food === 'repas' ? 'repas' : undefined, couchage];
  return prises.flatMap((id) => {
    const pris = id && couchageDuRepos(p, id);
    return pris ? risqueDuCouchage(pris, p.quality) : [];
  });
}

function risqueDuCouchage(c: CouchageDuRepos, qualite: QualiteDeRepos): { maladie: string; pourcent: number }[] {
  if (c.risque) return [{ maladie: c.risque.disease.id, pourcent: c.risque.pct }];
  const courante = SERVICES_DU_REPOS[c.id].risqueDuRepas ? QUALITE_DU_REPOS[qualite].courante : 0;
  return courante > 0 ? [{ maladie: 'courante-galopante', pourcent: courante }] : [];
}

/** La carte de la maison, avant partage des prix des chambres entre leurs occupants. */
export function offresDeLaNuit(p: Pick<PendingRest, 'couchages' | 'quality'>, cat: Catalogue) {
  return p.couchages.map((c) => ({
    id: c.id, prix: prixDuCouchage(c, p.quality, 1, cat), risque: risqueDuCouchage(c, p.quality)[0]?.pourcent ?? null,
    lits: SERVICES_DU_REPOS[c.id].lits ?? null,
  }));

}

/** Les Contractions qu'une pitance et un couchage réglés `cfg` font devoir au héros `h` le jour `jour` : chaque risque de
 *  ses couchages (`risquesDesCouchages`) dont la maladie lui est due. LDB 66 l.5 ; ACE 04 l.246 */
export function contagionsDesCouchages(
  p: Pick<PendingRest, 'couchages' | 'quality'>, cfg: PendingRest['perHero'][string], h: Combatant, jour: number,
  cat: Catalogue = catalogueDuProcessus(),
): ContagionSpec[] {
  return risquesDesCouchages(p, cfg).flatMap(({ maladie, pourcent }) => (expositionDue(h, maladie, jour, cat)
    ? [{ porteurId: h.id, diseaseName: maladie, difficulty: difficulteDeContraction(maladie, h, cat), nombre: 1, jour, pourcent }]
    : []));
}

/** Sert à `h` la pitance `food` ; rend la faim qu'un repas lève. */
function servirLaPitance(h: Combatant, food: RestFood): Applique {
  return food === 'repas' || food === 'maison' ? feedFromMeal(h) : [];
}

/** Dormir : paie (RAW ch.66), nourrit, puis ouvre la CHAÎNE de cascades de nuit (#347, `openRestNight`). Corps de la
 *  validation du repos (`fenetreValider('repos')`), que l'hôte joue au quorum, la note couverte. */
function dormir(get: Get, set: Set): void {
  const s = get();
  const reglee = s.pendingRest!;
  // « rien » ne refuse que la ration offerte (`foodOptions`) : à qui n'en a pas, le garde-manger du jour reste ouvert à ce
  // que le camp ou un des siens y apporte. LDB 09 l.554 ; LDB 10 l.864, l.915 ; #4770
  const offerte = foodOptions(s, reglee, s.party, s.catalogue).includes('ration');
  const p: PendingRest = offerte ? reglee : { ...reglee, perHero: Object.fromEntries(Object.entries(reglee.perHero).map(([id, cfg]) => [id, cfg.food === 'rien' ? { ...cfg, food: 'ration' as const } : cfg])) };

  // 1. La note d'auberge (LDB 66) — dépense de BANDE tirée gloutonnement des bourses, au profit de chaque dormeur
  //    pour sa part (`partsDuRepos`), couverte par la validation (`FERMETURES_DE_LA_VALIDATION.rest`) ; la part de
  //    chaque nuit compte au train de vie au jour que la nuit ouvre, une fois, au pas qui finit à l'aube (`nuitPayee`).
  //    LDB 57 l.36 ; MyEdO/game#7129
  const cost = restCost(p, s.party, s.catalogue);
  if (toBrass(cost) > 0) payFromGroup(get, set, cost, { motif: 'trainDeVie', beneficiaires: partsDuRepos(p, s.party, s.catalogue) });

  // 2. Pitance AVANT la nuit (un héros nourri n'est plus affamé). Chaque couchage pris expose au risque de son
  //    établissement (`risquesDesCouchages`, ACE 04 l.246), le repas sans risque propre à celui de sa qualité
  //    (`QUALITE_DU_REPOS`, LDB 66 l.5) — Test DIFFÉRÉ en étape de cascade.
  //    `party` est relu APRÈS le débit : `payFromGroup` remplace les objets héros des bourses ponctionnées,
  //    et `feedFromMeal` mute EN PLACE — nourrir un objet héros périmé laisserait le dormeur affamé.
  const party = get().party;
  const extraContagion: ContagionSpec[] = [];
  const repas: Applique = [];
  for (const h of party) {
    const cfg = p.perHero[h.id];
    if (!cfg || h.dead) continue;
    repas.push(...servirLaPitance(h, cfg.food));
    // La ration se consomme à l'entretien quotidien ; qui n'en veut pas y jeûne (`runDailyUpkeep`, `jeuneurs`).
    extraContagion.push(...contagionsDesCouchages(p, cfg, h, dayIndex(get().gameTime), s.catalogue));
  }
  if (repas.length) get().ecrireAuJournal(repas);

  // 3. Nuit(s) → CHAÎNE de cascades séquentielles influençables (#347, patron #253) : CHAQUE jet subi
  //    (faim, maladie, convalescence, contagion, abri, Exposition, récupération, cauchemars) est une
  //    ÉTAPE qu'on lance, influence (Chance/Résilience) puis VERROUILLE avant la suivante — AUCUN jet
  //    pré-résolu. Un repos de PLUSIEURS jours n'est PAS pré-construit d'un coup (l'entretien de la
  //    nuit N+1 lit l'état MUTÉ par la nuit N — compteurs de faim/soif, jours de maladie…) : chaque
  //    nuit est reconstruite APRÈS que la précédente ait été validée, chaînée par `dispatchCascadeDone`
  //    (`combat/clotureDeLaCascade.ts`, `done.restNights`) — une nuit UNIQUE est le cas `days=1` de la même primitive.
  //    Le report de voyage du jour a déjà été lu en phase RÉGLAGES (`voyageEnVue`).
  set({ pendingRest: null });
  openRestNight(get, set, p, p.jours, extraContagion);
}

/** Le toit d'une nuit : l'auberge, un logis, le bord, ou le campement. */
export type ToitDeLaNuit = 'auberge' | 'maison' | 'bord' | 'campement';

/** Les toits, du premier qui fait celui de la nuit (`toitDeLaNuit`) au dernier. */
const TOITS: readonly ToitDeLaNuit[] = ['auberge', 'maison', 'bord'];

/** Le toit de chaque couchage sans chambre. LDB 66 l.12-16 ; MDG 03 l.71 */
const TOIT_DU_COUCHAGE = { commune: 'auberge', maison: 'maison', bord: 'bord', dehors: 'campement' } as const satisfies Record<CouchageSansChambre, ToitDeLaNuit>;

/** Le toit du couchage `l` : l'auberge pour une chambre (`lireLaChambre`), sinon celui du couchage sans chambre. */
export const toitDuCouchage = (l: RestLodging): ToitDeLaNuit => (lireLaChambre(l) ? 'auberge' : TOIT_DU_COUCHAGE[l as CouchageSansChambre]);

/** Le toit de la nuit — le couchage RÉELLEMENT choisi (pas l'OFFRE du lieu) : tout le monde dehors →
 *  campement, même si une auberge était dispo (le joueur a choisi la belle étoile). Identique pour
 *  toutes les nuits d'un repos multi-jours (les choix de couchage ne changent pas en cours de séjour). */
export function toitDeLaNuit(p: PendingRest, party: Combatant[]): ToitDeLaNuit {
  const toits = new Set(party.filter((h) => !h.dead && p.perHero[h.id]).map((h) => toitDuCouchage(p.perHero[h.id].lodging)));
  return TOITS.find((toit) => toits.has(toit)) ?? 'campement';
}

/** Le titre de la nuit, par son toit (`toitDeLaNuit`). */
export const TITRE_DE_LA_NUIT = { auberge: 'rf.nightInn', maison: 'rf.nightHome', bord: 'rf.nightAboard', campement: 'rf.nightCamp' } as const satisfies Record<ToitDeLaNuit, MsgKey>;

/** Ouvre (ou enchaîne) UNE nuit de repos (#347) : reconstruit `buildNightCascade` pour CETTE nuit et
 *  l'ouvre en cascade influençable, en portant `nightsLeft` (nuits ENCORE à enchaîner après celle-ci)
 *  sur la cascade — sa clôture (`continueRestNights`, appelée par `dispatchCascadeDone`) reprend alors
 *  la nuit suivante. `extraContagion` (repas de la qualité à risque) ne s'applique qu'à la nuit d'ARRIVÉE (repas
 *  du soir posé une fois en amont par `dormir`). La nuit s'arrête à la minute où la réserve de la coque s'épuise, le voyage
 *  interrompu (`reposSansReserve`). DPG 30 l.117
 */
export function openRestNight(
  get: Get, set: Set, p: PendingRest, nightsLeft: number, extraContagion: ContagionSpec[] = [], apresLesRounds?: true,
  reprise?: RepriseDeLaNuitReglee,
): void {
  // CRB 037 l.57-59. L'abri peut éviter une échéance mortelle avant l'aube.
  if (!apresLesRounds && !reprise && !p.campAuCoucher) {
    protegerAuCoucher(get, p);
    const { party, catalogue } = get();
    // Les repas de chaque nuit ont été payés à l'ouverture (partsDuRepos). Le premier est déjà servi.
    if (nightsLeft < p.jours) {
      const repas = party.flatMap((h) => (!h.dead && !attendSonDestin(get(), h) && p.perHero[h.id] ? servirLaPitance(h, p.perHero[h.id].food) : []));
      if (repas.length) get().ecrireAuJournal(repas);
    }
    const aube = aubeApresNuits(get().gameTime, 1, catalogue);
    const campeurs = campeursDeLaNuit(get, p, aube);
    if (campeurs.some((h) => h.activeEffects?.some(perilDExposition))) {
      const nuit = expositionDeLaNuit(get);
      if (!nuit.tente && nuit.severite !== 'clement' && !exposureTestCount(nuit.severite, true, catalogue)) {
        const steps = nightBands(etapesDuCampDuGroupe(get, campeurs, dayIndex(aube)), get);
        if (steps.length) {
          startCascade(get, set, {
            title: t('step.campement'), icon: 'repos/campement', purpose: 'night',
            steps, restNights: { p, nightsLeft, auCoucher: extraContagion },
          });
          return;
        }
      }
    }
  }
  // CRB 038 l.13. À la reprise, seul le reliquat de la nuit reste à jouer.
  if (reprise && checkPartyWiped(get, set)) return;
  if (reprise?.phase === 'apresMinuit') {
    apresLesRounds = undefined;
    reprise = undefined;
  }
  const pas = reprise?.pas ?? pasDeNuit(get());
  const court = apresLesRounds || reprise ? undefined : reposSansReserve(get, pas.fin - pas.debut);
  if (court !== undefined) {
    const { travelPlan } = get();
    if (travelPlan) set({ travelPlan: { ...travelPlan, interrupted: true } });
    return get().avancerLeTemps(court);
  }
  if (!apresLesRounds && jouerLEntretienDesRoundsEcoules(get, set, pas.fin - pas.debut, pas.fin) === MAIN_RENDUE) {
    confierLaSuite(set, [{ verbe: 'reprendreLaNuit', p, nightsLeft, extraContagion }]);
    return;
  }
  const steps = preparerLaNuitReglee(get, set, p, pas, nightsLeft, extraContagion, reprise);
  if (!steps) return;
  if (pas.minuit) {
    const suite = { ...p, travelMarch: undefined };
    const apres = { phase: 'apresMinuit' } as const;
    if (!steps.length) return openRestNight(get, set, suite, nightsLeft, [], true, apres);
    startCascade(get, set, {
      title: t(TITRE_DE_LA_NUIT[toitDeLaNuit(p, get().party)]), icon: 'temps/nuit', purpose: 'night', steps,
      apresSequence: [{ verbe: 'reprendreLaNuit', p: suite, nightsLeft, extraContagion: [], reprise: apres }],
    });
    return;
  }
  const remaining = nightsLeft - 1;
  const prochainRepos = p.campAuCoucher ? { ...p, campAuCoucher: undefined } : p;
  // La halte de voyage (travelHalt) reprend la route à la clôture — SEULEMENT sur la DERNIÈRE nuit du
  // séjour (`remaining === 0`) : une nuit intermédiaire d'un repos multi-jours ne doit PAS re-déclencher
  // la reprise du voyage avant que les nuits suivantes n'aient eu lieu.
  const isLast = remaining <= 0;
  if (steps.length) {
    startCascade(get, set, {
      title: t(TITRE_DE_LA_NUIT[toitDeLaNuit(p, get().party)]), icon: 'temps/nuit', purpose: 'night',
      travelHalt: isLast ? p.travelHalt : undefined, steps, restNights: { p: prochainRepos, nightsLeft: remaining },
    });
  } else if (checkPartyWiped(get, set)) {
    return;
  } else if (remaining > 0) {
    // `buildNightCascade` a DÉJÀ journalisé le titre + tout ce qui suit l'entretien (#216) — rien à
    // influencer cette nuit-ci (PB pleins, pas de campement) → enchaîne directement la suivante.
    openRestNight(get, set, prochainRepos, remaining, []);
  } else if (p.travelHalt && !confierLaBorne(get, set, { travelHalt: true })) {
    continueTravelAfterNight(get, set);
  }
}

/** CRB 021 l.203 */
function preparerLaNuitReglee(
  get: Get, set: Set, p: PendingRest, pas: PasDeNuit, nightsLeft: number, extraContagion: ContagionSpec[],
  reprise?: Exclude<RepriseDeLaNuitReglee, { phase: 'apresMinuit' }>,
): BuiltCascadeStep[] | undefined {
  const confierLaNuit = (suite: RepriseDeLaNuitReglee): void =>
    confierLaSuite(set, [{ verbe: 'reprendreLaNuit', p, nightsLeft, extraContagion, reprise: suite }]);
  if (!reprise) {
    const avant = comptePorteursDeSuite(get());
    const contagion = avancerLaNuitReglee(get, set, p, pas);
    reprise = { phase: 'entretien', contagion, pas };
    if (comptePorteursDeSuite(get()) > avant) {
      confierLaNuit(reprise);
      return;
    }
  }
  if (reprise.phase === 'entretien') {
    const avant = comptePorteursDeSuite(get());
    const entretien = effectuerLEntretienDeLaNuitReglee(get, set, p, pas, reprise.contagion, extraContagion, pas.minuit ? {} : {
      nuitPayee: partsDuRepos({ ...p, jours: 1 }, get().party, get().catalogue),
    });
    if (!pas.minuit) reveillerLeGroupe(get, set);
    reprise = { phase: 'etapes', entretien, pas };
    if (comptePorteursDeSuite(get()) > avant) {
      confierLaNuit(reprise);
      return;
    }
  }
  if (pas.minuit) return nightBands(reprise.entretien, get);
  return construireLesEtapesDeLaNuitReglee(get, set, p, pas, reprise.entretien);
}

/** Reprend le repos MULTI-JOURS (#347) à la clôture d'une nuit (`dispatchCascadeDone`, `combat/clotureDeLaCascade.ts`,
 *  `done.restNights`) : ouvre la nuit SUIVANTE tant que `nightsLeft > 0`. No-op silencieux — le
 *  travelHalt de fin de séjour est repris par `openRestNight` lui-même sur la DERNIÈRE nuit. */
export function continueRestNights(get: Get, set: Set, ctx: NonNullable<PendingCascade['restNights']>, etapes: CascadeStep[]): void {
  if (ctx.nightsLeft <= 0) return;
  if (ctx.auCoucher) {
    const camp = etapes.filter((e) => e.kind === 'campement');
    const { abrites, pourvus, extenues } = camp[camp.length - 1].meta as unknown as ChaineDuCamp;
    const campAuCoucher = {
      abrites: abrites ?? pourvus, extenues: extenues ?? [],
      aResister: extenues ? [] : camp.flatMap((e) => (e.result?.success || e.actorId === undefined ? [] : [e.actorId])),
    };
    return openRestNight(get, set, { ...ctx.p, campAuCoucher }, ctx.nightsLeft, ctx.auCoucher);
  }
  openRestNight(get, set, ctx.p, ctx.nightsLeft, []);
}

/** Le repos se renonce hors halte de voyage (`MODAL_DEFS.repos.sortieFermee`). */
export function sortiesDuRepos(_get: Get, set: Set) {
  return { repos: () => set({ pendingRest: null }) } satisfies Partial<SortiesDeFenetre>;
}

export function validationsDuRepos(get: Get, set: Set) {
  return { repos: () => dormir(get, set) } satisfies Partial<ValidationsDeFenetre>;
}

export function creerActionsDuRepos(get: Get, set: Set) {
  return {
    ouvrirLeRepos: (hebergementId) => {
      const refus = refusDuRepos(get(), hebergementId);
      if (refus) return void refuserGeste(get, set, refus);
      ouvrirLeRepos(get, set, garanti(reposDuLieu(get, hebergementId), hebergementId, 'repos du lieu'));
    },
    offrirLeRepos: (opts) => ouvrirLeRepos(get, set, opts),
    // « Dormir » : sommeil de `days` journée(s) (défaut 1) — récup. (Exténué/Blessures) + cauchemars (LDB 16/18/21).
    reposerLeGroupe: (days = 1) => { sleepParty(get, set, days); },
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  ...EXPOSURE_BAND_KINDS, 'recuperation', 'cauchemar', 'extenue-tenace', 'exposition-delestage', 'expositionDe', 'marche-forcee', 'faim', 'privationDe',
  'plaie-ouverte', 'infection-plaie',
  'soif', 'dessoulage', 'convalescence-fracture', 'maladie-test-quotidien', 'maladie-perte-localisee', 'localisation-de-maladie',
  'maladie-persistance', 'maladie-fin-de-duree', 'maladie-epreuve-tiree', 'maladie-fin-de-symptome', 'protection-du-soignant', 'contagion', 'risque-de-contagion', 'campement', 'cueillette', 'campement-resistance', 'animal-neglige', 'tableDuRepos', 'cibleDuVol', 'soin-des-animaux', 'suiteDuRepos',
] as const;

/** La Survie en extérieur du campeur `hero`, au camp où chacun fait la sienne ou à la cueillette (`ChaineDuCamp.abrites`) : sa réussite
 *  donne une ration à lui, puis aux moins capables (`ordreDuPourvoi`), autant que `forageYield`, et au camp les abrite ; l'échec au
 *  camp ouvre sa Résistance. LDB 09 l.554 ; CRB 030 l.25 */
const pourvoirAuCamp: CascadeApplier = (get, set, step, hero) => {
  if (!step.result || !hero || attendSonDestin(get(), hero)) return;
  const { catalogue } = get();
  const chaine = step.meta as unknown as ChaineDuCamp;
  const cueillette = chaine.abrites !== undefined;
  const auCoucher = !!get().pendingCascade?.restNights?.auCoucher;
  const campeurs = campeursVivants(get, chaine.campeurs);
  const pourvus = [...chaine.pourvus];
  const applique = nourrirParLeFourrage(campeurs, catalogue);
  const insert: BuiltCascadeStep[] = [];
  if (step.result.success && !hero.dead) {
    const autres = ordreDuPourvoi(campeurs.filter((h) => h.id !== hero.id && !pourvus.includes(h.id)), catalogue);
    for (const h of [hero, ...autres].slice(0, forageYield(step.result, 'recherche', catalogue))) {
      pourvus.push(h.id);
      applique.push(...donnerLesRations([h], 1, get().forgerUnId, catalogue, { libelle: t(cueillette ? 'step.cueillette' : 'step.campement') }));
      if (auCoucher && !cueillette) applique.push(...mettreALAbri(h, catalogue));
    }
  } else if (!auCoucher && !cueillette && !hero.dead) pousseSi(insert, etapeDeResistanceDuCamp(hero, chaine.day, catalogue));
  const suite = { ...chaine, pourvus, testes: [...chaine.testes, hero.id] };
  step.meta = { ...suite };
  insert.push(...suiteDuCamp(get, suite));
  set(touchActors(get(), chaine.campeurs));
  return { applique, insert: nightBands(insert, get) };
};

/** La Survie en extérieur qui cherche le lieu du camp de tous : réussie, elle les abrite et les abreuve, et compense à autant
 *  d'entre eux que `materielCompense`, dans l'ordre du groupe, la tente ou le couchage qui leur manque ; les autres démunis
 *  reçoivent l'État Exténué, à l'aube quand le camp se joue au coucher. CRB 030 l.31 */
const trouverLeLieuDuCamp: CascadeApplier = (get, set, step, hero) => {
  if (!step.result || !hero || attendSonDestin(get(), hero)) return;
  const { catalogue, gameTime, forgerUnId: idNeuf } = get();
  const chaine = step.meta as unknown as ChaineDuCamp;
  const auCoucher = !!get().pendingCascade?.restNights?.auCoucher;
  const campeurs = campeursVivants(get, chaine.campeurs);
  const { result } = step;
  const extenues = sansMaterielDeCamp(campeurs).slice(quantiteDuTest(result, garanti(reglesDuCamp(catalogue).materielCompense, 'camper', 'matériel compensé')));
  const applique: Applique = [];
  if (result.success && regle('penurie-d-eau', catalogue)) {
    applique.push(...applyOps(hero, [{ op: 'vivresAssures', eauSeule: true, durationDays: 1 }], { idNeuf, auteurId: null, now: gameTime, catalogue, source: { kind: 'regle', id: 'camper' } }));
  }
  if (auCoucher) applique.push(...(result.success ? campeurs : []).flatMap((h) => mettreALAbri(h, catalogue)));
  else applique.push(...extenues.flatMap((h) => poserLEtat(h, COND.extenue, 1, catalogue)));
  const abrites = result.success ? chaine.campeurs : [];
  const suite = versLaCueillette(campeurs, { ...chaine, abrites, extenues: extenues.map((h) => h.id) }, catalogue);
  step.meta = { ...suite };
  const insert = suiteDuCamp(get, suite);
  set(touchActors(get(), chaine.campeurs));
  return { applique, insert: nightBands(insert, get) };
};

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    reprendreLaNuit: (get, set, { p, nightsLeft, extraContagion, reprise }) => openRestNight(get, set, p, nightsLeft, extraContagion, true, reprise),
    reprendreLeRepos: (get, set, { reprise }) => {
      if (!checkPartyWiped(get, set)) reprendreLeRepos(get, set, reprise);
    },
  },
  appliers: {
    suiteDuRepos: (get, set, step) => {
      if (step.couture) return;
      const reprise = garanti(step.meta?.repriseDuRepos, step.id, 'suite du repos');
      if (!checkPartyWiped(get, set)) reprendreLeRepos(get, set, reprise);
    },
    ...tableTotale(EXPOSURE_BAND_KINDS, () => appliquerLExposition),
    recuperation: bandeDeNuit((get, _set, band, row, hero) => {
      const before = hero.wounds.current;
      const sortie: Applique = [];
      const { catalogue } = get();
      const journee = garanti(row.meta?.journee, row.id, 'journée de la récupération');
      const jour = {
        journeesDeRepos: journeesDeRepos(hero, journee, catalogue),
        ...(momentDeLaRecuperation(catalogue) === 'finDuJour' ? { blessuresARecuperer: solderLaRecuperation(hero, Number(row.meta?.day ?? band.meta?.day)) } : {}),
      };
      applyRecoveryDay(hero, { sl: row.result!.sl, success: row.result!.success }, sortie, catalogue, jour);
      if (hero.wounds.current <= before) sortie.unshift(entreeDeFait(hero, { genre: 'blessures', cible: hero.id, camp: campOf(hero), valeur: 0 }));
      return { applique: sortie };
    }),
    cauchemar: bandeDeNuit((get, _set, _band, row, hero) => {
      if (row.result!.success) return { applique: [] };
      return { applique: poserLEtat(hero, COND.extenue, 1, get().catalogue) }; // LDB 21 l.95
    }),
    // MDG 11 l.205
    'extenue-tenace': bandeDeNuit((get, _set, _band, row, hero) => ({ applique: row.result!.success ? seDelasser(hero, get().catalogue, 'parLeReposEprouve') : [] })),
    'exposition-delestage': (get, set, step, hero, ctx) => {
      if (!hero || step.chosen == null) return;
      const band = ctx.steps.find((s) => s.id === step.meta?.nextWaveOf);
      const applique: Applique = [];
      if (step.chosen === 'jeter') dropHeaviestPossession(hero, applique, { libelle: t('step.possessionLourde') }, get().catalogue); // LDB 18 l.332
      const sortie = step.chosen === 'jeter' ? { applique } : appliquerLEchecDExposition(get, set, hero, 'chaleur', step.meta?.temperature, step.meta?.issue);
      return { ...sortie, insert: suitesPuisVague(get, band, 'insert' in sortie ? sortie.insert ?? [] : []) };
    },
    expositionDe: (get, set, step, hero, ctx) => {
      if (!step.de?.result) return;
      const band = ctx.steps.find((s) => s.id === step.meta?.nextWaveOf);
      const sortie = hero && !hero.dead ? appliquerLeDeDExposition(get, set, step, hero) : { applique: [] };
      return { ...sortie, insert: suitesPuisVague(get, band, []) };
    },
    // LDB 09 l.554 ; CRB 030 l.25 ; MyEdO/game#6112
    campement: (get, ...reste) => (reglesDuCamp(get().catalogue).materielCompense ? trouverLeLieuDuCamp : pourvoirAuCamp)(get, ...reste),
    cueillette: pourvoirAuCamp,
    'campement-resistance': extenueSurEchec,
    // AA 09 l.15 ; EDOC 07 l.146
    'animal-neglige': bandeDeNuit((get, _set, band, row, bete) => {
      if (row.result!.success) return {};
      const cat = get().catalogue;
      const avant = stacks(bete, COND.extenue, cat);
      const applique = poserLEtat(bete, COND.extenue, 1, cat);
      if (avant === 0 || !regle('entretien-des-animaux-suites', cat)) return { applique };
      const proprietaire = garanti(get().possessions.find((p) => p.uid === bete.id), bete.id, 'possession de la bête négligée').ownerId;
      return { applique, insert: tirerLaTableDeLaNuit(ANIMAL_NEGLIGE_SUITE, proprietaire, cat, { beteLiee: bete.id, ...(band.meta?.day !== undefined ? { day: band.meta.day } : {}) }) };
    }),
    // LDB 66 l.26 ; TAV 22 l.15
    cibleDuVol: (get, _set, step) => {
      const face = step.de?.result?.total;
      const vise = face === undefined ? undefined : step.meta?.candidats?.[face - 1];
      return vise === undefined ? {} : { insert: tirerLaTableDeLaNuit(VOLEURS, vise, get().catalogue) };
    },
    // AA 09 l.15 ; LDB 66 l.26
    tableDuRepos: (get, set, step, porteur) => {
      const { tableId, result } = garanti(step.table, step.id, 'table de la nuit');
      if (!porteur || !result) return;
      const ev = garanti(findEffectTableById(tableId, get().catalogue).entries.find((r) => r.id === result.id), result.id, 'rangée de la table de la nuit');
      return { applique: jouerLaRangee(get, set, ev, [porteur], 'chaqueHeros', step.meta?.beteLiee) };
    },
    // AA 09 l.13, l.15
    'soin-des-animaux': bandeDeNuit((get, _set, band, row) => {
      if (row.result!.success) return {};
      const { catalogue } = get();
      const test = testDeLaBeteNegligee();
      const betes = ((row.meta?.betes ?? []) as string[]).flatMap((id) => {
        const b = porteurParId(get(), id);
        return b && !b.dead ? [b] : [];
      });
      return {
        insert: betes.flatMap((b) => {
          jourSansSoins(b);
          return monoStep({ id: `${test.kind}-${b.id}`, kind: test.kind, actor: b, label: test.label, icon: UPKEEP_STEP_ICON[test.kind],
            rollLabel: SKILL_RESISTANCE(catalogue), difficulty: test.difficulty, stake: stakeRef('nuit', test.kind, undefined, catalogue),
            ligne: { test: test.test }, ...(band.meta?.day !== undefined ? { meta: { day: band.meta.day } } : {}) }, catalogue) ?? [];
        }),
      };
    }),
    'marche-forcee': bandeDeNuit((get, _set, _band, row, hero) => ({ applique: applyForcedMarch(hero, row.result!.success, get().catalogue) })), // LDB 51 l.195
    faim: appliquerLaPrivationDeLaNuit('faim'),
    soif: appliquerLaPrivationDeLaNuit('soif'),
    privationDe: (get, set, step, hero) => (step.de?.result && hero && !hero.dead ? appliquerLeDeDePrivation(get, set, step, hero) : undefined),
    // LDB 09 l.485 ; #253 ; #6849
    dessoulage: bandeDeNuit((get, _set, _band, row, hero) => ({ applique: dessouler(hero, get().gameTime, row.result!.sl, get().catalogue) })),
    'convalescence-fracture': bandeDeNuit((get, _set, _band, row, hero) => ({
      applique: applyFractureEnd(hero, row.result!.success, String(row.meta?.severity ?? 'mineur'), String(row.meta?.location ?? ''), get().catalogue, row.meta?.crb === true ? true : undefined),
    })),
    'plaie-ouverte': bandeDeNuit(denouerLaPlaie),
    'infection-plaie': bandeDeNuit(denouerLaPlaie),
    'maladie-test-quotidien': bandeDeNuit((get, set, _band, row, hero) => {
      // Le Test d'un symptôme (`onTick`) ou de la maladie (`DiseaseDef.dailyTest`), ses ops d'échec en `meta.opsEchec`.
      // LDB 20 l.145 ; EDOC 08 l.104-108
      if (row.result!.success) return {};
      const opsEchec = row.meta?.opsEchec ?? [];
      // L'issue du Test (DR négatif de l'échec) → alimente `rollTable{drAjoute}` (Vers de carie : « ajoutez le
      // nombre de DR négatifs », MSRC 16 l.84) et les échelles `parDR` de ces ops.
      // L'ORIGINE du symptôme (sa maladie, ou l'objet qui l'octroie) est l'entité SOURCE de ce qu'il inflige : tout effet
      // actif posé par ces ops (Trait octroyé, État durable) porte son ancrage de règle, donc sa fiche à l'écran.
      return { applique: opsDeLaSource(get, set, hero, opsEchec, row.meta?.source, { issue: issueDeTest(row.result!, { requis: 0 }, get().catalogue) }) };
    }),
    // LDB 20 l.176 ; CRB 039 l.181
    'maladie-perte-localisee': bandeDeNuit((get, set, _band, row, hero) => {
      const source = { kind: 'maladie' as const, id: String(row.meta?.diseaseName ?? '') };
      const issue = issueDeTest(row.result!, { requis: 0 }, get().catalogue);
      const { applique, perte } = compterLaPerteLocalisee(hero, source.id, issue, Number(row.meta?.be ?? 0), get().catalogue);
      return { applique: perte ? [...applique, ...opsDeLaSource(get, set, hero, perte.ops, source, { location: perte.localisation, issue })] : applique };
    }),
    // MSRC 16 l.134 ; LDB 20 l.176 ; CRB 039 l.179
    'localisation-de-maladie': (get, set, step, hero) => {
      const rangee = step.table?.result?.id;
      if (!hero || !rangee) return;
      const lieu = localisationTiree(rangee);
      const source = { kind: 'maladie' as const, id: String(step.meta?.diseaseName) };
      const ops = localiserLaMaladie(hero, source.id, lieu, get().catalogue);
      return { applique: [
        entreeDeFait(hero, { genre: 'localisation', cible: hero.id, camp: campOf(hero), valeur: lieu }, { entite: source }),
        ...opsDeLaSource(get, set, hero, ops, source, { location: lieu }),
      ] };
    },
    'maladie-persistance': appliquerLaFinDeDuree,
    'maladie-fin-de-duree': appliquerLaFinDeDuree,
    'maladie-epreuve-tiree': appliquerLaFinDeDuree,
    // LDB 09 l.265 ; CRB 039 l.201
    'protection-du-soignant': bandeDeNuit((get, set, _band, row, hero) => {
      if (!row.result!.success) return {};
      const cat = get().catalogue;
      const maladies = (row.meta?.maladies ?? []) as string[];
      const jour = Number(row.meta?.jour);
      const { aLaReussite, parDR } = garanti(entreeDe('regles', 'traitement-des-maladies', cat)?.protegesDuSoin, 'traitement-des-maladies', 'protégés du soin');
      const exposes = new Set((get().pendingCascade?.participants ?? [])
        .filter((st) => st.kind === 'contagion' && maladies.includes(String(st.meta?.diseaseName)))
        .flatMap((st) => (st.participants ?? []).filter((r) => r.meta?.jour === jour).map((r) => r.id)));
      const presents = (row.meta?.presents ?? []) as string[];
      const autres = porteursDeMaladies(get, set)
        .filter((p) => presents.includes(p.id) && p.id !== hero.id && p.id !== row.meta?.patientId)
        .sort((a, b) => Number(exposes.has(b.id)) - Number(exposes.has(a.id)));
      protegerDeLaMaladie(hero, maladies, jour);
      for (const p of autres.slice(0, aLaReussite + slBonus({ issue: issueDeTest(row.result!, { requis: 0 }, cat) }, parDR) - 1)) {
        protegerDeLaMaladie(p.porteur, maladies, jour);
        p.ecrire();
      }
      return {};
    }),
    // LDB 20 l.163 ; CRB 039 l.197
    'maladie-fin-de-symptome': bandeDeNuit((get, set, _band, row, hero) => {
      const { catalogue } = get();
      const symptome = String(row.meta?.symptom);
      const noeud = garanti(entreeDe('symptoms', symptome, catalogue)?.aLaFin, symptome, 'Test à la fin du symptôme');
      const jet = garanti(estJete(row.result) ? row.result : undefined, row.id, 'jet de fin du symptôme');
      if (jet.success) return {};
      const issue = issueDeTest(jet, { requis: 0 }, catalogue);
      const lieu = hitLocationByShape(reverseRoll(jet.roll), hero.bodyShape, catalogue);
      const source = garanti(row.meta?.source, symptome, 'origine de la fin du symptôme');
      const echec = flattenFlow(noeud.echec, { ...condCtx(get), location: lieu, issue }, catalogue).flatMap((e) => (e.type === 'ops' ? e.ops : []));
      const ops = source.kind === 'maladie' ? dansLaMaladie(echec, source.id) : echec;
      return { applique: [
        entreeDeFait(hero, { genre: 'localisation', cible: hero.id, camp: campOf(hero), valeur: lieu }, { entite: source }),
        ...opsDeLaSource(get, set, hero, ops, source, { location: lieu, issue }),
      ] };
    }),
    contagion: appliquerContagion,
    'risque-de-contagion': appliquerLeRisqueDeContagion,
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDeLocalisation],
} satisfies FragmentDeTables;
