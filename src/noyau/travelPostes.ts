/**
 * POSTES d'Activité d'une Étape de voyage (EDOC 8) — module FEUILLE (convention « baril ») :
 * n'importe RIEN de `travelFlow` (ré-exporté par lui). Chaque héros tient une Activité, ou deux de front (DSLF 116 l.13) ; depuis la
 * Phase B (voyage terrestre), TOUS les jets de l'Étape (Activités + Exposition de fin d'Étape) passent
 * par la CASCADE influençable du JOUR (`purpose:'travelDay'`) au lieu d'être auto-résolus inline —
 * Chance/Pacte/Résilience s'appliquent, exactement comme la nuit et le voyage fluvial.
 *
 * Deux temps, zéro duplication de formule (moteur PUR `engine/activities` + `engine/exposure`) :
 *  - `buildStageSteps` construit les ÉTAPES influençables de l'ouverture d'une Étape (la bande des postes, le bilan)
 *    et pose l'Étape en cours dans l'état d'Étape de ses voyageurs (`StageContext`, `ecrireLEtatDEtape`) ;
 *  - les APPLIERS (`etapePoste`, `etapeBilan`) appliquent la conséquence
 *    RAW à la VALIDATION de chaque étape — un poste réussi/raté (ops/Exténué/issue de portée Étape), puis
 *    l'agrégation (fourrage cumulé, camp, cartes, Rencontre), puis la fin d'Étape (`travelFlow`) qui INSÈRE les jets
 *    d'Exposition sur TOUS les postes tenus, ceux de l'Activité supplémentaire compris (op du groupe
 *    `activiteDeVoyageSupplementaire` : un choix par héros, puis sa bande et son bilan).
 *    EDOC 08 l.90, l.131, l.133, l.195
 */
import {
  abriTrouve,
  activitesDuPoste,
  specsAuTest,
  travelActivitySpec,
  travelActivitySpecs,
  activitesDeVoyage,
  activitiesFor,
  aggregateActivityOutcomes,
  activityById,
  chasseAvecDesBetes,
  competencesAPratiquer,
  defaultTravelRole,
  fourrageDe,
  guetVeille,
  guidesInferes,
  issueDuBilan,
  meilleureActivite,
  pireConsequence,
  posteEpingle,
  refusCandidatActivite,
  seJumellent,
  stageAssignmentFromRoles,
  viseUnGibier,
  voiesDuGibier,
  voiesSousUneTente,
  STAGE_OUTCOME_AGG,
  type ActivityDef,
  type DrARepartir,
  type StagePosting,
  type TravelActivityResult,
  type StageOutcome,
} from '../engine/activities';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { stageEncounterCategory } from '../engine/travelEncounter';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { panserLaPlaie, plaiesOuvertesActives } from '../engine/plaiesOuvertes';
import {
  actesDeSoin,
  applyHealWounds,
  cappedHealAmount,
  estActeDuCorps,
  HEAL_SKILL,
  healWoundsDelta,
  libelleDeLActe,
  raisonDeModeDeSoin,
  resolveSoinDEtat,
  reussirLeSoin,
  type HealMode,
} from '../engine/healing';
import { bonusDe } from '../engine/characteristics';
import { pionsRetirables, removeActiveEffects, retirerLEtat, stacks } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import { extendedTestSteps, isDoubleRoll } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { appliquerIssueActivite, applyOpsDeLActivite, voiesDeLActivite } from './activityIssue';
import { rangeeDuPorteur, coutureStep, displayStep, bandStep, choiceStep, idDansLaSequence, pousseSi } from './rollSeam';
import { type BuiltCascadeStep } from './stepBrand';
import { recapDe } from './recapLine';
import {
  entreeDeGeste,
  entreeDeJalon,
  type RaisonDuRefus,
  entreeDeSansObjet,
} from '../engine/journal';
import { jouerLeFlowDeLaCompagnie } from './effets/effets';
import { avecLesDus } from './maladiesALaPorte';
import { milieuxDeLEtape, ouEnChemin } from './milieuxDeLaCarte';
import { devisDeTrajet } from './travelFlow';
import { betesDeChasse, gibierAuxSites, sitesAUneJournee } from './recolte';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import {
  stageCount, forageYield, priseDeChasse, severiteDExposition,
  weatherCondition, temperatureDef, type Weather, type SaisonDeMeteo, type GroupeEnRoute,
} from '../engine/travelStages';
import { issueDeMarge } from '../engine/issueDeTest';
import { weatherTestMods } from '../engine/weatherTestMod';
import { abriterDeLExposition, exposureFirstFailChars, partyHasTent, quitterLAbriDeLEtape } from '../engine/exposure';
import { aCourtDeVivres, donnerLesRations, estNourriParLeFourrage, isStarving, nourrirParLeFourrage } from '../engine/provisions';
import { dayIndex } from '../engine/clock';
import { cloreLEtapeDeRepos } from '../engine/rest';
import { isRation, retirerLesUnites, unitesDeLObjet } from '../engine/items/inventaire';
import type { SourceDuFait } from '../engine/journal';
import { deferredUpkeepSteps } from './restFlow';
import { nourrisDuJour } from './entretien/journee';
import { testDeFaim } from './entretien/tests';
import { cranDuSoutien, effectiveSkillCharKey, soutienDe, type SupportDetail, type TestDesigne } from '../engine/skills';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type LigneDeDR } from '../engine/types';
import type { ModLine } from '../engine/combat';
import { weatherRef } from '../engine/travelStages';
import { partyWalkSpeed, vehicleTravel, type TravelMode } from '../engine/travel';
import { partyMounts } from '../engine/mountTravel';
import type { Possession } from '../engine/possession';
import type { CascadeStepMeta } from './pendings/etape';
import type { BatchParticipant } from './pendings/cascade';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { GesteDuNoyau, GesteFermable } from './actionsDuNoyau';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import type { IdDeHeros } from './designations';
import { denouerLaRangee, pushStep, purposeDeLaCascadeEnCours } from './cascade';
import { ouvertParSaRegle, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { exposureWaveBand, nightBands } from './nightBands';
import { garanti } from '../lib/garanti';
import { dataLabel } from '../data/schemas/dataLabel';
import {
  stepDetail,
} from './rollSeam';
import { postingTenu, type JetDEtendu } from '../engine/activities';
import { refuserGesteDuSiege } from './refusVisible';
import { betesHorsRencontre, ecrireActeur, porteurParId } from './monde/combatants';
import { touchActors } from './combatOrParty';
import { effectifDesVoyageurs, type VoyageursDuTrajet } from './compagnies';
import { tenuParUnHumain } from './sieges';
import {
  ecrireLEtatDEtape,
  joursANourrir,
  marcheursDe,
  metaDesVoyageurs,
  postesDeLaRoute,
  retarderLeTrajetDuTour,
  trajetDEtape,
  voyageursDuMeta,
  type TrajetDEtape,
} from './voyageursDuTrajet';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { IntegriteDuLieu } from '../data/schemas/grammaire/integrite';
import { nomDe } from '../engine/nom';
import {
  enPleineNature,
  etapeResumee,
  ouSeTient,
  profilDeVoyageDeLaRoute,
  profilDuTrajet,
  routeSansEtape,
  type OuSurLaCarte,
  routeEnMer,
} from './worldMap';
import { entendreUneRumeur } from './rumeursFlow';
import { deDeRencontreDeLEtape, etapeDeRencontre, referentDesVoyageurs, tablesDEtape } from './rencontresDeVoyage';
import { lieuDeLaRoute } from '../engine/modeleDeProgression';

/** L'Étape en cours (posée par `buildStageSteps`, lue par les appliers et par chaque jour de l'Étape, remplacée par
 *  l'Étape suivante). Résultats de poste ACCUMULÉS (agrégés par le pas `etapeBilan`) + drapeaux. */
export interface StageContext {
  /** Le rang de l'Étape dans le trajet (0 à `TravelPlan.etapes` − 1), qui suffixe les ids de ses étapes (`suffixeDEtape`). */
  index: number;
  weather: Weather;
  /** La saison d'Étape, celle du profil de voyage de la route (`saisonDuProfil`). */
  season: SaisonDeMeteo['id'];
  /** Ids des héros vivants (cibles potentielles de l'Exposition). */
  livingIds: string[];
  /** Résultats des postes déjà validés cette Étape — l'agrégation les relit (fourrage/camp/carte/Rencontre). */
  results: TravelActivityResult[];
  /** Héros dont le camp a retiré un Exténué pendant l'Étape (`etapePosteCamp`). EDOC 08 l.176 */
  relevesDuCamp: string[];
  /** Les héros que le fourrage de l'Étape ravitaille, chacun avec les rations (`uid`) qu'il en a reçues. Lustria 83 l.119 */
  ravitailles: Record<string, string[]>;
  /** La fin de l'Étape est jouée (`ETAPE_FIN_KIND`) : son abri et son temps ne tiennent plus l'Exposition. Lustria 83 l.72 */
  close?: true;
  /** L'Intégrité du lieu traversé, celle du temps de l'Étape, puis ce que le jeu en fait. LSS 35 l.41-79 ; LSS 38 l.98 */
  integrite?: IntegriteDuLieu;
  /** Le nombre de résultats de la route à l'ouverture du camp : ceux du camp les suivent. Absent tant que nul camp n'est ouvert. DSLF 116 l.5 */
  auCamp?: number;
  /** Un guet du camp d'hier veille encore. DSLF 119 l.53 ; valeur maison */
  aguetsDeLaVeille?: true;
  /** Le jour de repos pris au camp : `du` au matin qui vient, `pris` une fois passé. DSLF 119 l.39 */
  reposAuCamp?: 'du' | 'pris';
}

/** EDOC 08 l.176 */
function etatQuiFerme(hero: Combatant, def: ActivityDef, stage: StageContext): ActivityDef['fermeeParLEtat'] {
  const etat = def.fermeeParLEtat;
  return etat && (stacks(hero, etat.id) > 0 || stage.relevesDuCamp.includes(hero.id)) ? { id: etat.id } : undefined;
}

/** Un Plein air ou un camp réussi à l'Étape `stage` dispense le groupe de tout Test d'Exposition dû au mauvais temps. EDOC 08 l.141 ; DSLF 119 l.33 */
export const dispenseParLePleinAir = (stage: StageContext): boolean => {
  const { gates, retenus } = aggregateActivityOutcomes(stage.results);
  return gates.includes('suppressExposure') || !!retenus.campMonte?.success;
};

/** EDOC 08 l.157 ; DSLF 119 l.53 */
export const groupeAuxAguets = (stage: StageContext | undefined): boolean => !!stage && (guetVeille(stage.results) || !!stage.aguetsDeLaVeille);

/** Les Activités de camp du trajet `plan` (`enPleineNature.activites.camp`) ; `undefined` : ses Étapes n'ont pas de camp. DSLF 116 l.5 */
const listeDuCamp = (s: Pick<Jeu, 'worldMap'> & { catalogue: Catalogue }, { routeId, contourne }: Pick<TrajetDEtape, 'routeId' | 'contourne'>) =>
  enPleineNature(s.worldMap, routeId, contourne, s.catalogue)?.activites?.camp;

/** Les Étapes du trajet `plan` finissent-elles par un camp ? DSLF 116 l.5 */
export const campeAuSoir = (s: Pick<Jeu, 'worldMap'> & { catalogue: Catalogue }, plan: Pick<TrajetDEtape, 'routeId' | 'contourne'>): boolean => listeDuCamp(s, plan) !== undefined;

/** L'Étape en cours des `voyageurs` attend-elle son camp ? DSLF 116 l.5 */
export function campDu(s: Jeu & { catalogue: Catalogue }, voyageurs: VoyageursDuTrajet): boolean {
  const plan = trajetDEtape(s, voyageurs);
  return !!plan?.stage && !plan.stage.close && plan.stage.auCamp === undefined && campeAuSoir(s, plan);
}

/** Les résultats que juge l'Étape `stage` : au camp, celui d'un héros y remplace le sien en route à la même Activité. DSLF 118 l.27, l.57 */
function resultatsJuges({ results, auCamp = results.length }: Pick<StageContext, 'results' | 'auCamp'>): TravelActivityResult[] {
  const duCamp = results.slice(auCamp);
  return [...results.slice(0, auCamp).filter((r) => !duCamp.some((c) => c.actorId === r.actorId && c.activityId === r.activityId)), ...duCamp];
}

/** Reconstruit une réf de compétence libre depuis le meta sérialisé d'une étape. */
function freeSkillFromMeta(meta?: CascadeStepMeta): RefDesignee | undefined {
  const id = meta?.freeSkillId;
  return typeof id === 'string' ? { id, spec: typeof meta?.freeSkillSpec === 'string' ? meta.freeSkillSpec : undefined } : undefined;
}

/** Le meta d'une étape ou d'une rangée qui tient le poste `posting` : son Activité, sa compétence libre et son gibier. */
function metaDuPoste(posting: StagePosting): CascadeStepMeta {
  const meta: CascadeStepMeta = { activityId: posting.activityId };
  if (posting.freeSkill?.id) { meta.freeSkillId = posting.freeSkill.id; if (posting.freeSkill.spec) meta.freeSkillSpec = posting.freeSkill.spec; }
  if (posting.gibier !== undefined) meta.gibier = posting.gibier;
  return meta;
}

/** Le poste que tient l'étape ou la rangée de meta `meta` (`metaDuPoste`). */
function posteDuMeta(meta?: CascadeStepMeta): StagePosting | undefined {
  const freeSkill = freeSkillFromMeta(meta);
  return typeof meta?.activityId === 'string' ? { activityId: meta.activityId, ...(freeSkill ? { freeSkill } : {}), ...(typeof meta.gibier === 'string' ? { gibier: meta.gibier } : {}) } : undefined;
}

/** Modificateur météo au Test d'une Activité — DONNÉE (`ActivityDef.weatherMod`, plus d'`id` en dur) :
 *  Plein air (l.106) / Approvisionnement (l.56) portent leur table météo ; les autres n'en ont pas. */
function weatherModOf(def: ActivityDef, weather: Weather): number {
  return def.weatherMod?.[weather] ?? 0;
}

/** Mods CIRCONSTANCIELS d'une rangée BATCH d'Activité (SOURCE UNIQUE avec le mono) : Météo
 *  (`weatherMod`, l.106/56) + « Tests physiques » de la pluie diluvienne (l.82). La DIFFICULTÉ n'y est
 *  PAS (#1072) : elle voyage en donnée de LIGNE (`RollParticipant.difficulty`), rendue en texte + valeur
 *  par `RollLine`. `undefined` si aucun mod (rien à détailler). */
function stageActivityMods(weather: Weather, wMod: number, pMod: number, cat: Catalogue): ModLine[] | undefined {
  const mods: ModLine[] = [
    ...(wMod !== 0 ? [{ label: t('tp.modWeather', { weather: weatherCondition(weather, cat).label }), value: wMod, famille: 'circonstance' as const, ref: weatherRef(weather) }] : []),
    ...(pMod !== 0 ? [{ label: t('tp.modPhysical'), value: pMod, famille: 'circonstance' as const, ref: weatherRef(weather) }] : []),
  ];
  return mods.length ? mods : undefined;
}

/** Le groupe en route pour le mode de voyage courant (`GroupeEnRoute`) : à pied, le Mouvement effectif le plus lent
 *  (`partyWalkSpeed`, ou `aPied` que l'appelant tient déjà) ; en selle, le M le plus faible des montures possédées ; en véhicule, le Déplacement du véhicule, la `marche` d'un véhicule possédé.
 *  `undefined` si non déterminable (mode `monture` sans aucune bête). EDOC 8 l.25 */
function groupeEnRoute(party: Combatant[], possessions: Possession[], mode: TravelMode, cat: Catalogue, aPied?: number, marche?: number): GroupeEnRoute | undefined {
  if (mode === 'monture') {
    const mounts = partyMounts(party, possessions, cat);
    return mounts.length ? { mouvementMin: Math.min(...mounts.map((m) => m.profile.m)), enSelle: true } : undefined;
  }
  const mouvementMin = mode === 'pied' ? aPied ?? partyWalkSpeed(party) : marche ?? vehicleTravel(mode, cat)?.movement;
  return mouvementMin ? { mouvementMin, enSelle: false } : undefined;
}

/** Le nombre d'Étapes du `trajet` (`stageCount`) pour les `marcheurs` que l'appelant résout (le groupe, ou les membres
 *  debout d'une compagnie), sur la base de sa route (`MapRoute.etapes`) et le profil de voyage de sa région
 *  (`profilDeVoyageDeLaRoute`), lu au départ ; `undefined` sur une route sans Étape (`routeSansEtape`). EDOC 8 l.23,
 *  l.25 ; MyEdO/game#7014 ; MyEdO/game#7525. `aPied` : la vitesse à pied de ces marcheurs, que l'appelant tient déjà ;
 *  `marche` : celle du véhicule possédé qu'ils mènent (`tractionDe`). */
export function etapesDuTrajet(s: Pick<Jeu, 'worldMap' | 'possessions'> & { catalogue: Catalogue }, trajet: Pick<NonNullable<Jeu['travelPlan']>, 'routeId' | 'km' | 'mode'>, marcheurs: Combatant[], aPied?: number, marche?: number): number | undefined {
  if (routeSansEtape(s.worldMap, trajet.routeId)) return undefined;
  const route = s.worldMap?.routes.find((r) => r.id === trajet.routeId);
  const profil = profilDeVoyageDeLaRoute(s.worldMap, trajet.routeId, s.catalogue);
  return stageCount({ km: trajet.km, etapes: route?.etapes }, groupeEnRoute(marcheurs, s.possessions, trajet.mode, s.catalogue, aPied, marche), profil, s.catalogue);
}

/** Le suffixe des ids des étapes de l'Étape de rang `index` : deux Étapes ouvertes le même jour partagent une séquence
 *  (`assertIdsUniques`), la première du trajet garde les ids nus. */
export const suffixeDEtape = (index: number | undefined): string => (index ? `-etape-${index + 1}` : '');

/** Les Étapes du trajet `plan`, fixées à son départ. EDOC 8 l.9 */
const etapesDuPlan = (plan: TrajetDEtape): number => garanti(plan.etapes, plan.routeId, 'Étapes du trajet');

/** Les vivants de l'effectif des `voyageurs` (`effectifDesVoyageurs`) qui ne sont pas hors de la rencontre. */
const voyageursEnRoute = (s: Jeu, voyageurs: VoyageursDuTrajet): Combatant[] =>
  effectifDesVoyageurs(s, voyageurs).filter((h) => !h.dead && !h.outOfRencontre);

/** Le poste `poste` là où vit le `gibier` : la même Activité au petit gibier quand le sien n'y est pas, son jumeau de même. PUR. DSLF 121 l.13 */
function posteAuGibier(poste: StagePosting, gibier: readonly string[]): StagePosting {
  const { gibier: vise, jumeau, ...auPetitGibier } = poste;
  return { ...auPetitGibier, ...(vise !== undefined && gibier.includes(vise) ? { gibier: vise } : {}), ...(jumeau ? { jumeau: posteAuGibier(jumeau, gibier) } : {}) };
}

/** Le gibier qui vit sur la route du trajet `plan` (`gibierAuxSites`). */
const gibierDeLaRoute = (s: Jeu & { catalogue: Catalogue }, plan: TrajetDEtape): string[] => gibierAuxSites(s, [{ route: plan.routeId }]);

/** Les Activités qu'offre le `trajet` (`profilDuTrajet`) sous le temps `temps` d'une Étape (`activitesDeVoyage`), ou de tout temps sans lui. */
export const activitesSurLaRoute = (s: Pick<Jeu, 'worldMap'>, { routeId, contourne }: Pick<TrajetDEtape, 'routeId' | 'contourne'>, temps: Weather | undefined, cat: Catalogue): ActivityDef[] =>
  activitesDeVoyage([profilDuTrajet(s.worldMap, routeId, contourne, cat)], cat, temps);

/** Le poste que joue `hero`, posté à `poste`, sous le temps `temps`, là où vit le `gibier` (`posteAuGibier`) : celui-là s'il
 *  est encore tenu, offert parmi les `activites` et ouvert (`posteEpingle`) ; sinon, d'un temps qui impose ses Activités
 *  (`activitesSeules`), celle qu'il réussit le mieux (`meilleureActivite`), et de tout autre temps son rôle au mieux (`defaultTravelRole`) ; `undefined` sans rôle à tenir. PUR. Lustria 83 l.60 */
function posteDuMoment(hero: Combatant, poste: StagePosting | undefined, temps: Weather, gibier: readonly string[], activites: readonly ActivityDef[], cat: Catalogue): StagePosting | undefined {
  const epingle = posteEpingle({ ...hero, travelRole: poste }, activites, cat);
  if (epingle) return posteAuGibier(epingle, gibier);
  if (weatherCondition(temps, cat).activitesSeules) {
    const imposee = meilleureActivite(hero, activites, cat);
    return imposee ? { activityId: imposee.option.id } : undefined;
  }
  const auMieux = defaultTravelRole(hero, activites, cat);
  return auMieux === null ? undefined : posteAuGibier({ activityId: auMieux }, gibier);
}

/**
 * Ouvre l'Étape de rang `index` (EDOC 8) du trajet des `voyageurs` : pose l'Étape en cours (`StageContext`), que sa fin
 * lit avec ou sans poste (EDOC 08 l.90 ; LSS 37 l.5), clôt l'Étape de repos de la précédente (`etapeDeRepos`) et son abri
 * (`quitterLAbriDeLEtape`), puis construit la bande des postes (`bandeDePostes`), chaque
 * héros à son `posteDuMoment`, et le pas d'agrégation
 * `etapeBilan` (fourrage cumulé, camp, cartes, Rencontre, suite du temps), avec ou sans poste tenu. Sa fin vient à l'ouverture de la
 * suivante ou à l'arrivée. Ne consomme AUCUN RNG.
 */
export function buildStageSteps(get: Get, set: Set, voyageurs: VoyageursDuTrajet, weather: Weather, season: SaisonDeMeteo['id'], index: number): BuiltCascadeStep[] {
  const { catalogue: cat } = get();
  const plan = trajetDEtape(get(), voyageurs);
  if (!plan) return [];
  const enRoute = voyageursEnRoute(get(), voyageurs);
  // EDOC 08 l.176
  for (const h of enRoute) {
    cloreLEtapeDeRepos(h, dayIndex(get().gameTime) - 1);
    quitterLAbriDeLEtape(h);
  }
  const veille = plan.stage;
  const aguetsDeLaVeille = veille?.auCamp !== undefined && guetVeille(veille.results.slice(veille.auCamp));
  const livingIds = enRoute.map((h) => h.id);
  const stage: StageContext = { index, weather, season, livingIds, results: [], relevesDuCamp: [], ravitailles: {}, integrite: structuredClone(weatherCondition(weather, cat).integrite), ...(aguetsDeLaVeille ? { aguetsDeLaVeille } : {}) };
  ecrireLEtatDEtape(set, voyageurs, (e) => ({ ...e, stage }));
  const stages = etapesDuPlan(plan);
  const suffixe = suffixeDEtape(index);
  const gibier = gibierDeLaRoute(get(), plan);
  const activites = activitesSurLaRoute(get(), plan, weather, cat);
  const impose = weatherCondition(weather, cat).activitesSeules !== undefined;
  const postes = enRoute.flatMap((hero) => {
    const tenu = plan.postes?.[hero.id];
    const poste = tenu || impose ? posteDuMoment(hero, tenu, weather, gibier, activites, cat) : undefined;
    return poste ? [[hero, poste] as const] : [];
  });
  const steps = bandeDePostes(get, voyageurs, postes, stage, stages, suffixe);
  steps.push(coutureStep({ id: `stage-agg${suffixe}`, kind: 'etapeBilan', icon: 'interface/bilan', label: t('step.stageAgg'), meta: metaDesVoyageurs(voyageurs) }));
  return steps;
}

/** Le Soutien que les bêtes de chasse des `voyageurs` (`betesDeChasse`) donnent aux `chasseurs` d'une bande, par id de
 *  chasseur, chacun avec le Test de son poste : chaque bête qui n'a encore aidé personne à l'Étape aide son maître s'il
 *  chasse, puis celles qui restent le premier chasseur dont leur aide monte le cran du Soutien (`cranDuSoutien`).
 *  PUR. DSLF 126 l.61 ; LDB 12 l.198 ; CRB 024 l.144 */
function soutienDesBetes(s: Jeu & { catalogue: Catalogue }, voyageurs: VoyageursDuTrajet, chasseurs: readonly { hero: Combatant; test: TestDesigne }[]): Map<string, SupportDetail> {
  const soutiens = new Map<string, SupportDetail>();
  if (!chasseurs.length) return soutiens;
  const prises = new Set(trajetDEtape(s, voyageurs)?.stage?.results.flatMap((r) => r.betes ?? []));
  const maitres = new Map(s.possessions.map((p) => [p.uid, p.ownerId]));
  const aider = (id: string, parmi: typeof chasseurs): boolean => parmi.some(({ hero, test }) => {
    const avant = soutiens.get(hero.id);
    const apres = soutienDe(hero, test, [...(avant?.ids ?? []), id], s.catalogue);
    if (cranDuSoutien(apres) <= (avant ? cranDuSoutien(avant) : 0)) return false;
    soutiens.set(hero.id, apres);
    return true;
  });
  const libres = betesDeChasse(s, voyageurs).flatMap(({ id }) => (prises.has(id) ? [] : [id]));
  const sansMaitre = libres.filter((id) => !aider(id, chasseurs.filter((c) => c.hero.id === maitres.get(id))));
  for (const id of sansMaitre) aider(id, chasseurs);
  return soutiens;
}

/** Les étapes d'une BANDE de postes des `voyageurs` (`postes` : chaque héros et le poste qu'il tient), ids suffixés de
 *  `suffixe` : un jet par poste TESTÉ, ceux des jumeaux (`StagePosting.jumeau`) dans leur propre bande, un pas d'AFFICHAGE par poste sans Test (Récupérer) ou achevé. Chaque étape et chaque
 *  rangée porte son poste en meta (`metaDuPoste`), chaque étape ses voyageurs (`metaDesVoyageurs`). Ne consomme AUCUN RNG.
 *  Au camp, qui reprend son Activité de la route a +1 DR. DSLF 118 l.27, l.57 */
function bandeDePostes(get: Get, voyageurs: VoyageursDuTrajet, postes: readonly (readonly [Combatant, StagePosting])[], stage: StageContext, stages: number, suffixe: string): BuiltCascadeStep[] {
  const { weather } = stage;
  const { catalogue: cat } = get();
  const plan = trajetDEtape(get(), voyageurs);
  const steps: BuiltCascadeStep[] = [];
  // Postes AVEC Test → UN SEUL pas BATCH (une rangée par héros, jets INDÉPENDANTS — arbitrage user
  // 2026-07-11 : « chacun a son propre jet », pas de séquence « jet 1/5 »). Primitive #328 (`BatchParticipant`,
  // flux `cascadeEnBande`). Postes SANS Test → pas d'affichage à conséquence immédiate.
  const batchParts: [BatchParticipant[], BatchParticipant[]] = [[], []];
  const milieux = plan ? milieuxDeLEtape(get(), plan.routeId, cat, voyageurs === 'groupe' ? undefined : voyageurs.compagnie) : [];
  const subi = abriTrouve(stage.results) ? undefined : weather;
  const sousTente = partyHasTent(effectifDesVoyageurs(get(), voyageurs));
  const enRoute = stage.results.slice(0, stage.auCamp ?? 0);
  const deuxFois: LigneDeDR[] = [{ label: t('tp.enRouteEtAuCamp'), dr: 1, famille: 'jet' }];
  const tenus = postes.flatMap(([hero, poste]) => activitesDuPoste(poste).flatMap((posting, rang) => {
    const def = activityById(posting.activityId, cat);
    if (!def) return [];
    const wMod = weatherModOf(def, weather);
    // EDOC 08 l.82
    const duTemps = (test: TestDesigne): ModLine[] => {
      const pMod = weatherTestMods(subi, effectiveSkillCharKey(hero, test, undefined, cat), cat).reduce((n, l) => n + l.value, 0);
      return stageActivityMods(weather, wMod, pMod, cat) ?? [];
    };
    const specs = travelActivitySpecs(hero, def, { mods: duTemps, stages, freeSkill: posting.freeSkill, voies: voiesDuGibier(def, posting.gibier, cat) ?? voiesSousUneTente(def, sousTente) }, cat);
    return specs.length ? [{ hero, posting, def, spec: specs[0], specs, bande: rang ? 1 as const : 0 as const, jumelee: poste.jumeau !== undefined }] : []; // poste non tenu (`postingTenu`, EDOC 8 l.172)
  }));
  const soutiens = soutienDesBetes(get(), voyageurs, tenus.flatMap(({ hero, posting, def, spec }) =>
    (spec.test && !spec.refus && chasseAvecDesBetes(def, posting.gibier, cat) ? [{ hero, test: spec.test }] : [])));
  for (const { hero, posting, def, spec, specs, bande, jumelee } of tenus) {
    const id = `poste-${hero.id}${bande ? JUMEAU : ''}${suffixe}`;
    // LDB 12 l.170-186
    const cumul = plan?.extendedProgress?.[def.id] ?? 0;
    if (spec.drTarget != null && cumul >= spec.drTarget) {
      steps.push(displayStep({ id, kind: 'etapePosteFini', actorId: hero.id, icon: def.icon,
        label: dataLabel(def.label), outcome: recapDe([{ sorte: 'etendu', test: 'activite', objet: dataLabel(def.label), cumul, cible: spec.drTarget }]) }));
      continue;
    }
    if (spec.target == null) {
      // Activité SANS Test (Récupérer) : pas de rangée de jet — un pas d'affichage dont l'applier applique l'issue.
      steps.push(displayStep({ id, kind: 'etapePoste', actorId: hero.id, icon: def.icon, label: dataLabel(def.label), meta: { ...metaDuPoste(posting), ...metaDesVoyageurs(voyageurs) } }));
    } else {
      // Test ÉTENDU (Établir des cartes, EDOC 8 l.161) : la rangée porte sa progression cumulée (drDone AVANT ce jet,
      // `spec.drTarget`), que `etapeBilan` accumule.
      const betes = chasseAvecDesBetes(def, posting.gibier, cat) ? soutiens.get(hero.id) : undefined;
      const reprise = enRoute.some((r) => r.actorId === hero.id && r.activityId === def.id);
      batchParts[bande].push({
        ...garanti(rangeeDuPorteur({
          actor: hero, voies: voiesDeLActivite(spec.refus ? [spec] : specsAuTest(specs)).map((voie) => (reprise ? { ...voie, surLeDR: () => deuxFois } : voie)), ...(betes ? { groupe: { dresses: betes.ids } } : {}),
          meta: metaDuPoste(posting), cadreDuTest: { activite: { id: def.id, gibier: posting.gibier, milieux, ...(jumelee ? { jumelee: true as const } : {}) } },
        }, spec.difficulty, cat), hero.id, 'rangée du poste'),
        ...(spec.drTarget != null ? { extendedDrDone: Math.min(cumul, spec.drTarget), extendedDrTarget: spec.drTarget, extendedDrPartage: true } : {}),
      });
    }
  }
  // Une bande par le mint (`bandStep`) : jets INDÉPENDANTS (#351, cf. l'applier) et POSSESSION posée —
  // plusieurs héros postés → fenêtre de GROUPE, un seul → SON `actorId`. Sans elle, l'arbitre rendait la
  // fenêtre à l'HÔTE SEUL et le siège qui tient le posté ne voyait jamais sa rangée (classe #1268).
  for (const [bande, rangees] of batchParts.entries()) pousseSi(steps, bandStep({ id: `stage-postes${bande ? JUMEAU : ''}${suffixe}`, kind: 'etapePosteEnBande', icon: 'voyage/boussole', label: t(stage.auCamp === undefined ? 'step.stagePostes' : 'step.campPostes'), stake: stakeRef('voyage', plan && enPleineNature(get().worldMap, plan.routeId, plan.contourne, cat)?.activites ? 'etape-activites-en-pleine-nature' : 'etape-activites', undefined, cat), meta: metaDesVoyageurs(voyageurs) }, rangees));
  return steps;
}

/** Le suffixe des ids de la bande des Activités menées de front (`assertIdsUniques`). */
const JUMEAU = '-jumeau';
const RENONCER = 'renoncer';

/** La clé d'option du poste `p`, par ids : l'Activité, puis la compétence libre et sa spécialisation, ou le gibier ; son jumeau, dans l'un ou l'autre ordre. */
function cleDuPoste(p: StagePosting): string {
  return activitesDuPoste(p).map((x) => [x.activityId, x.freeSkill?.id, x.freeSkill?.spec, x.gibier].filter(Boolean).join(':')).sort().join('+');
}

/** Les paires d'Activités que `hero` peut mener de front parmi les `activites` (`seJumellent`), la chasse au petit gibier. PUR. DSLF 116 l.13 */
const postesJumeaux = (hero: Combatant, activites: readonly ActivityDef[], cat: Catalogue): StagePosting[] => {
  const ouvertes = activites.filter((def) => def.jumelage && !refusCandidatActivite(hero, def, cat));
  return ouvertes.flatMap((a, i) => ouvertes.slice(i + 1).filter((b) => seJumellent(a, b)).map((b) => ({ activityId: a.id, jumeau: { activityId: b.id } })));
};

/** Le nom des Activités que tient le poste `poste`. */
const libelleDuPoste = (poste: StagePosting, cat: Catalogue): string => {
  const [seul, jumeau] = activitesDuPoste(poste).map(({ activityId }) => activityById(activityId, cat)!.label);
  return jumeau === undefined ? seul : t('tp.postesJumeaux', { une: seul, autre: jumeau });
};

/** Chaque poste d'Activité de voyage offert au héros `hero` là où vit le `gibier` : les `activites` de l'Étape, une fois par
 *  Compétence offerte à Pratiquer une Compétence, la chasse au petit gibier puis à chaque gibier, chacun fermé par
 *  son accès réservé ou par la raison qui empêche `hero` de le tenter (`refusCandidatActivite`, `competencesAPratiquer`). PUR. EDOC 08 l.131, l.172, l.176 ; DSLF 121 l.13-15 */
function postesOfferts(hero: Combatant, gibier: readonly string[], activites: readonly ActivityDef[], cat: Catalogue): { poste: StagePosting; label: PlayerText; refus: RaisonDuRefus | null }[] {
  return activites.flatMap((def): ReturnType<typeof postesOfferts> => {
    if (!def.freeSkill) {
      const refus = refusCandidatActivite(hero, def, cat) ?? null;
      return [
        { poste: { activityId: def.id }, label: dataLabel(def.label), refus },
        ...(viseUnGibier(def) ? gibier : []).map((id) => ({
          poste: { activityId: def.id, gibier: id }, label: t('tp.postePrecise', { activite: def.label, precision: refLabel('trappings', { id }, undefined, cat) }), refus,
        })),
      ];
    }
    return competencesAPratiquer(hero, def, cat).map(({ ref, refus }) => ({
      poste: { activityId: def.id, freeSkill: ref },
      label: t('tp.postePrecise', { activite: def.label, precision: refLabel('skills', ref, undefined, cat) }), refus: refus ?? null,
    }));
  });
}

/** Les familles des rôles de marche : trouver à manger, exercer une Compétence, aider le groupe à avancer. */
export type FamilleDeRole = 'marche' | 'vivres' | 'exercice';
const familleDuRole = (def: ActivityDef): FamilleDeRole => (def.freeSkill ? 'exercice' : def.fourrage ? 'vivres' : 'marche');
/** Ce que rapporte l'Activité `def`, hors de son échec, selon son enjeu. */
function effetDuRole(def: ActivityDef | undefined): string | null {
  const enjeu = def?.stake;
  return (typeof enjeu === 'string' ? enjeu : enjeu?.find((e) => e.genre !== 'echec')?.effet) ?? null;
}

/** Un membre du groupe et le rôle de marche qu'il tiendra sur la route (`Combatant.travelRole`) : ceux qui s'offrent à
 *  lui, chacun à sa `famille` (`null` : le premier), l'`effet` qu'il en attend, la `competence` qu'il y pratique, le sien `tenu`, le premier sans rôle épinglé, le sien au mieux
 *  (`defaultTravelRole`), et celui qu'il prend à court de vivres (`stageAssignmentFromRoles`). MyEdO/game#7024 ; MyEdO/game#7616 */
export interface MarcheurEnVue { id: IdDeHeros; nom: string; roles: (GesteFermable & { id: string; libelle: string; famille: FamilleDeRole | null; effet: string | null; competence: string | null; tenu: boolean })[] }

/** Les routes de terre et de fleuve qui partent du lieu du groupe, à tout mode : celles que son trajet peut prendre, à travers
 *  champs quand il en contournerait les postes à pied (`DevisDeTrajet.contourne`). */
function routesAuDepart(s: Jeu & Partial<CatalogueDeLaPartie>): Extract<OuSurLaCarte, { route: string }>[] {
  const ou = ouSeTient(s);
  if (!ou || !('lieu' in ou)) return [];
  return (s.worldMap?.routes ?? []).filter((r) => !routeEnMer(r, catalogueDu(s)) && (r.a.id === ou.lieu || r.b.id === ou.lieu))
    .map((r) => ({ route: r.id, ...(devisDeTrajet(s, 'groupe', r, ou.lieu, 'pied').contourne && { horsPiste: true as const }) }));
}

/** Les Activités de voyage des routes `ou` que le groupe peut prendre (`activitesDeVoyage`), dans l'ordre du catalogue ;
 *  toutes sans route. */
function activitesEnVue(s: Jeu, ou: readonly OuSurLaCarte[], cat: Catalogue): ActivityDef[] {
  const profils = ou.flatMap((o) => ('lieu' in o ? [] : [profilDuTrajet(s.worldMap, o.route, o.horsPiste, cat)]));
  return profils.length ? activitesDeVoyage(profils, cat) : activitiesFor('voyage', cat);
}

/** Le rôle de marche de chaque membre vivant du groupe (`MarcheurEnVue`), sous la règle des Étapes de voyage ; aucun sans
 *  elle. PUR. EDOC 08 l.131 ; MyEdO/game#7024 */
export function marcheursEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): MarcheurEnVue[] {
  const cat = catalogueDu(s);
  if (!regle('voyage-etapes', cat)) return [];
  const ou = [...sitesAUneJournee(s), ...routesAuDepart(s)];
  const gibier = gibierAuxSites(s, ou);
  const ici = ouEnChemin(s);
  const activites = activitesEnVue(s, ici && 'route' in ici ? [ici] : ou, cat);
  const marcheurs = s.party.filter((h) => !h.dead);
  const nourris = stageAssignmentFromRoles(marcheurs, activites, cat);
  const sansVivres = stageAssignmentFromRoles(marcheurs, activites, cat, aCourtDeVivres(marcheurs, Infinity, cat).length);
  return marcheurs.map((hero) => {
    const epingle = posteEpingle(hero, activites, cat);
    const tenu = epingle && posteAuGibier(epingle, gibier);
    const parDefaut = defaultTravelRole(hero, activites, cat);
    const auMieux = (epingle ? undefined : nourris[hero.id]) ?? (parDefaut === null ? undefined : { activityId: parDefaut });
    const aJeun = epingle ? undefined : sansVivres[hero.id];
    const activite = auMieux ? libelleDuPoste(auMieux, cat) : t('tp.roleSans');
    const libelleAuMieux = aJeun !== undefined && (!auMieux || cleDuPoste(aJeun) !== cleDuPoste(auMieux)) ? t('tp.roleAuMieuxAJeun', { activite, fourrage: libelleDuPoste(aJeun, cat) })
      : auMieux ? t('tp.roleAuMieux', { activite }) : activite;
    const pris = (aJeun ?? auMieux)?.activityId;
    const role = (poste: StagePosting | null) => ({ geste: { verbe: 'affecterAuRoleDeMarche', args: [hero.id, poste] } satisfies GesteDuNoyau, tenu: poste ? !!tenu && cleDuPoste(tenu) === cleDuPoste(poste) : !tenu });
    return {
      id: hero.id, nom: nomDe(hero),
      roles: [
        { id: 'au-mieux', libelle: libelleAuMieux, famille: null, effet: pris ? effetDuRole(activityById(pris, cat)) : null, competence: null, refus: null, ...role(null) },
        ...postesOfferts(hero, gibier, activites, cat).filter(({ poste, refus }) => (!poste.freeSkill && poste.gibier === undefined) || refus === null).map(({ poste, label, refus }) => ({
          id: cleDuPoste(poste), libelle: label, famille: familleDuRole(activityById(poste.activityId, cat)!), effet: effetDuRole(activityById(poste.activityId, cat)), competence: poste.freeSkill ? refLabel('skills', poste.freeSkill, undefined, cat) : null, refus, ...role(poste),
        })),
        ...postesJumeaux(hero, activites, cat).map((poste) => ({
          id: cleDuPoste(poste), libelle: libelleDuPoste(poste, cat), famille: familleDuRole(activityById(poste.activityId, cat)!), effet: t('tp.postesJumeaux.effet'), competence: null, refus: null, ...role(poste),
        })),
      ],
    };
  });
}

/** Quand se tient une Activité de plus que celle de la route : au temps libre d'un événement, ou au camp du soir.
 *  EDOC 08 l.195 ; DSLF 116 l.5 */
type MomentDuSupplement = 'supplement' | 'camp';

/** Les Activités qu'offre le camp du trajet `plan` sous le temps `temps` (`listeDuCamp`, `activitesDeVoyage`). DSLF 116 l.5 */
function activitesDuCamp(s: Pick<Jeu, 'worldMap'> & { catalogue: Catalogue }, plan: Pick<TrajetDEtape, 'routeId' | 'contourne'>, temps: Weather): ActivityDef[] {
  const activites = listeDuCamp(s, plan);
  return activites ? activitesDeVoyage([{ activites }], s.catalogue, temps) : [];
}

/** Les Activités offertes au `moment` de l'Étape `stage` du trajet `plan`. EDOC 08 l.195 ; DSLF 116 l.5 */
const activitesEnPlus = (s: Jeu & { catalogue: Catalogue }, moment: MomentDuSupplement, plan: TrajetDEtape, stage: StageContext): ActivityDef[] =>
  (moment === 'camp' ? activitesDuCamp(s, plan, stage.weather) : activitesSurLaRoute(s, plan, stage.weather, s.catalogue).filter((def) => !issueDuBilan(def)));

/** L'Activité que nomme la clé d'option `choix` (`cleDuPoste`). */
const activiteDuChoix = (choix: string): string => choix.split(':')[0];

/** Ce que porte le meta d'une étape de la chaîne d'une Activité de plus (`metaDeLaSuite`). */
const metaDeLaSuite = (moment: MomentDuSupplement, voyageurs: VoyageursDuTrajet, heros: readonly string[], choix: readonly string[]): CascadeStepMeta =>
  ({ momentDuSupplement: moment, herosDuSupplement: [...heros], choixDuSupplement: [...choix], ...metaDesVoyageurs(voyageurs) });
function suiteDuMeta({ id, meta: sien }: { id: string; meta?: CascadeStepMeta }): { moment: MomentDuSupplement; voyageurs: VoyageursDuTrajet; heros: string[]; choix: string[] } {
  const meta = garanti(sien, id, 'meta d’une Activité de plus');
  return { moment: meta.momentDuSupplement as MomentDuSupplement, voyageurs: voyageursDuMeta(meta), heros: meta.herosDuSupplement as string[], choix: meta.choixDuSupplement as string[] };
}

/** Le choix par défaut, au camp, du premier de `restants` : une Activité à une seule issue que nul n'a tenue à l'Étape ni prise au
 *  camp (`choix`), s'il est de ceux qui la réussissent le mieux (`guidesInferes`) ; sinon renoncer. MyEdO/game#8014 */
function choixParDefautAuCamp(stage: StageContext, restants: readonly Combatant[], choix: readonly string[], activites: readonly ActivityDef[], cat: Catalogue): string {
  const tenues = new Set([...stage.results.map((r) => r.activityId), ...choix.map(activiteDuChoix)]);
  return guidesInferes(restants, activites, tenues, cat).get(restants[0].id) ?? RENONCER;
}

/** Le choix de l'Activité de plus du héros des `voyageurs` qui suit ceux de `choix` (les clés déjà choisies par ceux
 *  d'avant) : chaque Activité offerte au `moment` qu'il peut tenir, une option par Compétence offerte à Pratiquer une Compétence et par
 *  gibier de la route, ou renoncer. EDOC 08 l.172, l.176, l.195 ; DSLF 116 l.5-7 */
function choixDActiviteSupplementaire(s: Jeu & { catalogue: Catalogue }, moment: MomentDuSupplement, voyageurs: VoyageursDuTrajet, heros: readonly string[], choix: readonly string[]): BuiltCascadeStep | undefined {
  const plan = trajetDEtape(s, voyageurs);
  const stage = plan?.stage;
  const heroId = heros[choix.length];
  if (!stage || heroId === undefined) return undefined;
  const { catalogue: cat } = s;
  const restants = heros.slice(choix.length).map((id) => garanti(porteurParId(s, id), id, 'héros d’une Activité de plus'));
  const [hero] = restants;
  const offertes = activitesEnPlus(s, moment, plan, stage);
  const options: { key: string; label: PlayerText; refus?: RaisonDuRefus }[] = postesOfferts(hero, gibierDeLaRoute(s, plan), offertes, cat)
    .filter(({ poste }) => !etatQuiFerme(hero, activityById(poste.activityId, cat)!, stage))
    .map(({ poste, label, refus }) => ({ key: cleDuPoste(poste), label, ...(refus === null ? {} : { refus }) }));
  const auCamp = moment === 'camp';
  options.push({ key: RENONCER, label: t(auCamp ? 'tp.campSeReposer' : 'tp.supplementRenoncer') });
  return choiceStep({
    id: `activite-${moment}-${heroId}${suffixeDEtape(stage.index)}`, kind: 'choixDActiviteSupplementaire', actorId: heroId, icon: auCamp ? 'repos/campement' : 'voyage/boussole',
    label: t(auCamp ? 'tp.campActivite' : 'tp.supplementChoix', { name: nomDe(hero) }),
    options, ...(auCamp ? { defaultChoice: choixParDefautAuCamp(stage, restants, choix, offertes, cat) } : {}),
    ...(auCamp && enDoubleJournee(stage, heroId) ? { stake: stakeRef('voyage', 'etape-double-journee', undefined, cat) } : {}),
    meta: metaDeLaSuite(moment, voyageurs, heros, choix),
  });
}

/** Ouvre le choix de l'Activité supplémentaire de chaque héros vivant, dans la séquence en cours. EDOC 08 l.195 */
export function ouvrirLActiviteSupplementaire(get: Get, set: Set): [] {
  const heros = voyageursEnRoute(get(), 'groupe').map((h) => h.id);
  const choix = choixDActiviteSupplementaire(get(), 'supplement', 'groupe', heros, []);
  if (choix) pushStep(set, choix, purposeDeLaCascadeEnCours);
  return [];
}

/** Ouvre le camp de l'Étape en cours des `voyageurs`, quand elle l'attend (`campDu`) : le choix de chacun, puis son bilan. DSLF 116 l.5 */
export function ouvrirLeCamp(get: Get, set: Set, voyageurs: VoyageursDuTrajet): BuiltCascadeStep[] {
  if (!campDu(get(), voyageurs)) return [];
  ecrireLEtatDEtape(set, voyageurs, (e) => (e.stage ? { ...e, stage: { ...e.stage, auCamp: e.stage.results.length } } : e));
  const choix = choixDActiviteSupplementaire(get(), 'camp', voyageurs, voyageursEnRoute(get(), voyageurs).map((h) => h.id), []);
  return choix ? [choix] : [];
}

/** Le héros `id` a-t-il tenu un poste de la route à l'Étape `stage` ? DSLF 116 l.7 */
const enDoubleJournee = ({ results, auCamp }: StageContext, id: string): boolean => results.slice(0, auCamp).some((r) => r.actorId === id);

/** Le Test de Résistance de chacun des `heros` qui a tenu un poste de la route et prend une Activité au camp ; aucun sans. DSLF 116 l.7 */
function prixDuCamp(get: Get, voyageurs: VoyageursDuTrajet, heros: readonly string[], choix: readonly string[]): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  const stage = garanti(trajetDEtape(get(), voyageurs)?.stage, 'etapeCampPrix', 'Étape en cours');
  const rangees = heros.flatMap((id, k) => {
    const actor = porteurParId(get(), id);
    return !actor || choix[k] === RENONCER || !enDoubleJournee(stage, id) ? []
      : rangeeDuPorteur({ actor, ligne: { test: { skill: { id: 'resistance' }, contexte: 'etat' } } }, 'difficile', cat) ?? [];
  });
  return bandStep({ id: `camp-prix${suffixeDEtape(stage.index)}`, kind: 'etapeCampPrix', icon: 'repos/campement', label: t('step.campPrix'),
    stake: stakeRef('voyage', 'etape-double-journee', undefined, cat), meta: metaDeLaSuite('camp', voyageurs, heros, choix) }, rangees);
}

/** Le Test que passe d'abord chacun des `heros` qui souffre de l'État que nomme son Activité (`epreuveSousLEtat`), puis la bande des
 *  postes (`bandeSupplementaire`), aussitôt sans lui. DSLF 119 l.55 */
function epreuvesPuisBande(get: Get, moment: MomentDuSupplement, voyageurs: VoyageursDuTrajet, heros: readonly string[], choix: readonly string[]): BuiltCascadeStep[] {
  const { catalogue: cat } = get();
  const stage = trajetDEtape(get(), voyageurs)?.stage;
  const rangees = heros.flatMap((id, k) => {
    const actor = porteurParId(get(), id);
    const epreuve = activityById(activiteDuChoix(choix[k]), cat)?.epreuveSousLEtat;
    return !actor || !epreuve || stacks(actor, epreuve.etat.id, cat) === 0 ? []
      : rangeeDuPorteur({ actor, ligne: { test: { skill: epreuve.test.skill, characteristic: epreuve.test.characteristic, contexte: 'etat' } } }, epreuve.test.difficulty ?? DIFFICULTE_PAR_DEFAUT, cat) ?? [];
  });
  const bande = bandStep({ id: `camp-eveil${suffixeDEtape(stage?.index)}`, kind: 'etapeCampEpreuve', icon: 'action/viser', label: t('step.campEveil'),
    stake: stakeRef('voyage', 'etape-guet-extenue', undefined, cat), meta: metaDeLaSuite(moment, voyageurs, heros, choix) }, rangees);
  return bande ? [bande] : bandeSupplementaire(get, moment, voyageurs, heros, choix);
}

/** La bande des Activités de plus que tiennent les `heros` des `voyageurs` au `moment`, à leurs `choix`, chacun
 *  à son `posteDuMoment`, et son bilan (`etapeBilanSupplementaire`), qui ne solde que les résultats neufs ; celui du camp vient même sans
 *  bande. EDOC 08 l.195 ; DSLF 116 l.5 */
function bandeSupplementaire(get: Get, moment: MomentDuSupplement, voyageurs: VoyageursDuTrajet, heros: readonly string[], choix: readonly string[]): BuiltCascadeStep[] {
  const s = get();
  const plan = trajetDEtape(s, voyageurs);
  if (!plan?.stage) return [];
  const { stage } = plan;
  const gibier = gibierDeLaRoute(s, plan);
  const activites = activitesEnPlus(s, moment, plan, stage);
  const postes = heros.flatMap((id, k) => {
    const hero = porteurParId(s, id);
    const choisi = hero && postesOfferts(hero, gibier, activites, s.catalogue).find(({ poste }) => cleDuPoste(poste) === choix[k])?.poste;
    const poste = hero && choix[k] !== RENONCER ? posteDuMoment(hero, choisi, stage.weather, gibier, activites, s.catalogue) : undefined;
    return hero && poste ? [[hero, poste] as const] : [];
  });
  if (!postes.length && moment !== 'camp') return [];
  const suffixe = `-${moment}${suffixeDEtape(stage.index)}`;
  const steps = bandeDePostes(get, voyageurs, postes, stage, etapesDuPlan(plan), suffixe);
  steps.push(coutureStep({ id: `stage-agg${suffixe}`, kind: 'etapeBilanSupplementaire', icon: 'interface/bilan', label: t(moment === 'camp' ? 'step.campBilan' : 'step.stageAggSupplement'),
    meta: { momentDuSupplement: moment, depuis: stage.auCamp ?? stage.results.length, ...metaDesVoyageurs(voyageurs) } }));
  return steps;
}

/** L'issue du Test étendu `result` attend-elle le camp de l'Étape pour jouer ses conséquences : une Activité reprise au camp n'y compte
 *  qu'une fois. DSLF 118 l.57 */
const attendLeCamp = (s: Jeu & { catalogue: Catalogue }, plan: TrajetDEtape, { stageOutcome }: Pick<TravelActivityResult, 'stageOutcome'>): boolean =>
  !!stageOutcome && STAGE_OUTCOME_AGG[stageOutcome] === 'extended' && campeAuSoir(s, plan);

/** Ceux des `voyageurs` qui récupèrent au camp de l'Étape entament leur jour de repos (`etapeDeRepos`). DSLF 119 l.39-41 */
function entamerLeRepos(get: Get, voyageurs: VoyageursDuTrajet): void {
  const { results, auCamp } = garanti(trajetDEtape(get(), voyageurs)?.stage, 'reposAuCamp', 'Étape en cours');
  const reposes = new Set(results.slice(auCamp).flatMap((r) => (r.success && r.stageOutcome === 'reposAuCamp' ? [r.actorId] : [])));
  for (const h of voyageursEnRoute(get(), voyageurs)) if (reposes.has(h.id)) h.etapeDeRepos = { du: dayIndex(get().gameTime) };
}

/** Le jour que l'Étape des `voyageurs` passe au camp quand l'un d'eux y récupère : dû au matin pour le groupe, un jour de retard sur le
 *  trajet d'une compagnie au tour. DSLF 119 l.39-41 */
function deciderDuRepos(get: Get, set: Set, voyageurs: VoyageursDuTrajet): Applique {
  const { results, auCamp } = garanti(trajetDEtape(get(), voyageurs)?.stage, 'reposAuCamp', 'Étape en cours');
  if (!aggregateActivityOutcomes(results.slice(auCamp)).gates.includes('reposAuCamp')) return [];
  ecrireLEtatDEtape(set, voyageurs, (e) => (e.stage ? { ...e, stage: { ...e.stage, reposAuCamp: voyageurs === 'groupe' ? 'du' : 'pris' } } : e));
  if (voyageurs === 'groupe') return [];
  entamerLeRepos(get, voyageurs);
  retarderLeTrajetDuTour(set, voyageurs.compagnie);
  return [entreeDeJalon({ flux: 'voyage', moment: 'retard' })];
}

/** Le groupe passe au camp le jour de repos dû (`reposAuCamp`) : ceux qui récupèrent l'entament, et le camp de la veille vaut pour la nuit
 *  qui vient. DSLF 119 l.33, l.39-41 */
export function passerLeJourAuCamp(get: Get, set: Set): Applique {
  const plan = garanti(trajetDEtape(get(), 'groupe'), 'reposAuCamp', 'trajet en cours');
  const stage = garanti(plan.stage, 'reposAuCamp', 'Étape en cours');
  entamerLeRepos(get, 'groupe');
  ecrireLEtatDEtape(set, 'groupe', (e) => ({ ...e, stage: { ...stage, reposAuCamp: 'pris' } }));
  const camp = aggregateActivityOutcomes(resultatsJuges(stage)).retenus.campMonte;
  const porteur = (camp && porteurParId(get(), camp.actorId)) ?? referentDesVoyageurs(get(), 'groupe');
  const nuits = activitesDuCamp(get(), plan, stage.weather).filter((def) => def.stageOutcome === 'campMonte').flatMap((def) => {
    const pire = pireConsequence(def);
    return (camp?.success ? camp.consequences ?? [] : pire ? [pire] : []).flatMap((flow) => jouerLeFlowDeLaCompagnie(get, set, porteur, flow, def.label).applique);
  });
  set(touchActors(get()));
  return [entreeDeJalon({ flux: 'voyage', moment: 'retard' }), ...nuits];
}

/** Le jour de repos passé (`reposAuCamp`) finit au matin (`cloreLEtapeDeRepos`). DSLF 119 l.39-41 */
export function finirLeJourAuCamp(get: Get, set: Set): void {
  for (const h of voyageursEnRoute(get(), 'groupe')) cloreLEtapeDeRepos(h, dayIndex(get().gameTime) - 1);
  ecrireLEtatDEtape(set, 'groupe', (e) => {
    const { reposAuCamp: _pris, ...stage } = garanti(e.stage, 'reposAuCamp', 'Étape en cours');
    return { ...e, stage };
  });
  set(touchActors(get()));
}

// ── APPLIERS des étapes de l'Étape (purpose `travelDay`) : conséquence RAW par `kind`, moteur PUR ──

/** Ce qu'une issue d'Étape individuelle donne à son titulaire `hero`, des `voyageurs` : son Étape de repos
 *  (`etapeDeRepos`), ou la rumeur qui circule, gardée par sa compagnie (`entendreUneRumeur`). EDOC 08 l.153, l.176 */
function donnerLIssueIndividuelle(get: Get, set: Set, voyageurs: VoyageursDuTrajet, hero: Combatant, issue: StageOutcome | undefined): Applique {
  if (issue === 'countsAsRest') {
    hero.etapeDeRepos = { du: dayIndex(get().gameTime) };
    return [entreeDeGeste({ id: hero.id, nom: nomDe(hero) }, { verbe: 'seMenager' })];
  }
  if (issue !== 'gatherInfo') return [];
  return entendreUneRumeur(get, set, { auteur: hero, porteur: voyageurs === 'groupe' ? get().compagnieDuGroupe : voyageurs.compagnie });
}

/** UN poste RÉSOLU : son issue (`appliquerIssueActivite`, source unique terre et mer) enregistrée dans le
 *  contexte d'Étape (l'agrégation `etapeBilan` la relira) avec les `betes` qui l'ont aidé, puis ce qu'elle donne à son titulaire
 *  (`donnerLIssueIndividuelle`) et les conséquences de ses bandes, hors celles que le bilan retient (`issueDuBilan`, `attendLeCamp`) ; sans effet pour qui a souffert pendant l'Étape de l'État qui ferme l'Activité
 *  (`fermeeParLEtat`). Partagé par le pas d'affichage (`etapePoste`, sans Test) et le pas BATCH
 *  (`etapePosteEnBande`, avec Test). EDOC 08 l.176 */
function applyPoste(
  get: Get, set: Set, voyageurs: VoyageursDuTrajet, hero: Combatant, def: ActivityDef, posting: StagePosting,
  { result: roll = null, teste, support }: Partial<Pick<BatchParticipant, 'result' | 'teste' | 'support'>> = {},
): Applique {
  const plan = trajetDEtape(get(), voyageurs);
  const betes = support?.ids;
  const spec = travelActivitySpec(hero, def, {
    teste, freeSkill: posting.freeSkill, voies: voiesDuGibier(def, posting.gibier, get().catalogue), stages: plan ? etapesDuPlan(plan) : undefined,
  }, get().catalogue);
  if (!spec) return [];
  const etat = plan?.stage && etatQuiFerme(hero, def, plan.stage);
  if (etat) return [entreeDeSansObjet(nomDe(hero), { motif: 'etatPendantLEtape', etat, activite: dataLabel(def.label) })];
  const { result, applique } = appliquerIssueActivite(get, set, hero, def, spec, roll);
  if (result.success) applique.push(...donnerLIssueIndividuelle(get, set, voyageurs, hero, result.stageOutcome));
  const stage = trajetDEtape(get(), voyageurs)?.stage;
  if (stage) ecrireLEtatDEtape(set, voyageurs, (e) => ({ ...e, stage: { ...stage, results: [...stage.results, { ...structuredClone(result), ...(posting.gibier === undefined ? {} : { gibier: posting.gibier }), ...(betes ? { betes } : {}) }] } }));
  if (result.success && result.stageOutcome === 'abri') for (const h of voyageursEnRoute(get(), voyageurs)) abriterDeLExposition(h, get().gameTime, get().catalogue);
  if (!issueDuBilan(result) && !(plan && attendLeCamp(get(), plan, result))) for (const flow of result.consequences ?? []) applique.push(...jouerLeFlowDeLaCompagnie(get, set, porteurParId(get(), hero.id), flow, def.label).applique);
  return applique;
}

/** L'épreuve de traversée du temps `weather` (`WeatherCondition.epreuve`) à l'ouverture de l'Étape de rang `index`,
 *  distincte de l'Exposition de fin d'Étape ; aucune sans. EDOC 08 l.86, l.127 ; LSS 35 l.65, l.75-77 */
export function etapeDeLEpreuve({ catalogue: cat }: { catalogue: Catalogue }, voyageurs: VoyageursDuTrajet, weather: Weather, index: number): BuiltCascadeStep[] {
  const { epreuve, label } = weatherCondition(weather, cat);
  return epreuve
    ? [coutureStep({ id: `etape-epreuve${suffixeDEtape(index)}`, kind: 'etapeEpreuve', icon: 'repos/froid', label: stepDetail(t('step.traversee'), dataLabel(label)), meta: { temps: weather, ...metaDesVoyageurs(voyageurs) } })]
    : [];
}

type RefTemperature = NonNullable<ReturnType<typeof weatherCondition>['temperature']>;

/** Le Test d'EXPOSITION des `heros` sous la `temperature`, à l'adresse `id`, l'abri du groupe fourni ou non (`abri`, `null` hors
 *  d'une Étape) : la fabrique commune, sur la route d'Étape ; rien sans température qui expose.
 *  EDOC 08 l.90 ; LDB 18 l.326-334 */
function expositionDeLEtape(
  heros: readonly Combatant[], temperature: RefTemperature | undefined, abri: boolean | null, id: string, cat: Catalogue,
): ReturnType<typeof exposureWaveBand> {
  const def = temperature && temperatureDef(temperature.id, cat);
  if (!temperature || !def?.exposure) return { bande: [], applique: [] };
  return exposureWaveBand(heros, {
    route: 'etapeExposition', id, volet: def.exposure, difficulte: def.difficulty ?? DIFFICULTE_PAR_DEFAUT, vagues: 1, etape: abri === null ? null : { abri },
    temperature: temperature.id, stake: stakeRef('voyage', 'voyage-exposition', { values: { chars: exposureFirstFailChars(def.exposure) } }, cat),
  }, cat);
}

/** Le Test d'EXPOSITION de l'Étape des `voyageurs` au `moment` où sa température le place (`aLOuverture`), pour leurs héros
 *  vivants, sous leur Tente s'ils en ont une, sous la règle optionnelle de la température. EDOC 08 l.90 ; Lustria 83 l.40 */
export function buildExposureSteps(
  state: Jeu & { catalogue: Catalogue }, voyageurs: VoyageursDuTrajet, stage: StageContext, moment: 'ouverture' | 'fin',
): ReturnType<typeof exposureWaveBand> {
  const { catalogue: cat } = state;
  const temperature = weatherCondition(stage.weather, cat).temperature;
  const def = temperature && temperatureDef(temperature.id, cat);
  if (!def || !!def.aLOuverture !== (moment === 'ouverture') || !ouvertParSaRegle(def, cat)) return { bande: [], applique: [] };
  const effectif = effectifDesVoyageurs(state, voyageurs);
  const heros = stage.livingIds.flatMap((id) => effectif.filter((h) => h.id === id && !h.dead));
  return expositionDeLEtape(heros, temperature, partyHasTent(effectif), `etapeExposition${suffixeDEtape(stage.index)}`, cat);
}

/** Ouvre, dans la séquence en cours, le Test d'EXPOSITION des héros vivants des `heros` qui cherchent hors du camp, sans
 *  abri : aucun sous une Météo clémente ni après un Plein air réussi à l'Étape ; ou sous la température `duLieu` où ils
 *  entrent, hors de toute Étape. EDOC 08 l.90, l.141, l.233 ; DSLF 114 l.72 */
export function ouvrirLeTestDExposition(get: Get, set: Set, heros: readonly string[], duLieu?: RefTemperature): [] {
  const { catalogue: cat } = get();
  const stage = duLieu ? undefined : garanti(trajetDEtape(get(), 'groupe')?.stage, 'testDExposition', 'Étape terrestre en cours');
  if (stage && (dispenseParLePleinAir(stage) || severiteDExposition(stage.weather, cat) === 'clement')) return [];
  const chercheurs = heros.flatMap((id) => porteurParId(get(), id) ?? []).filter((x) => !x.dead);
  const { bande, applique } = expositionDeLEtape(chercheurs, duLieu ?? (stage && weatherCondition(stage.weather, cat).temperature), stage ? false : null, idDansLaSequence(get, 'etapeExposition'), cat);
  if (applique.length) get().ecrireAuJournal(applique);
  for (const st of bande) pushStep(set, st, purposeDeLaCascadeEnCours);
  return [];
}

export function creerActionsDesPostesDeVoyage(get: Get, set: Set) {
  return {
    affecterAuRoleDeMarche: (heroId, role) => {
      const { catalogue: cat } = get();
      const hero = porteurParId(get(), heroId);
      const refus = role && !postingTenu(role, cat) ? { motif: 'posteNonTenu', poste: { id: role.activityId } } as const
        : hero && role && activitesDuPoste(role).map(({ activityId }) => refusCandidatActivite(hero, activityById(activityId, cat)!, cat)).find((r) => r !== undefined);
      if (refus) { refuserGesteDuSiege(get, set, refus); return; }
      set((s) => ecrireActeur(s, heroId, (h) => ({ ...h, travelRole: role ?? undefined })));
    },
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  'etapePoste', 'etapePosteEnBande', 'etapeEpreuve', 'etapeBilan', 'etapePosteCamp', 'etapeOrientation',
  'choixDActiviteSupplementaire', 'etapeCampPrix', 'etapeCampEpreuve', 'etapeBilanSupplementaire', 'etapeSuiteDuTemps',
] as const;

/** Les genres d'étape que ce module produit SANS applier : l'hôte ou le jet les traite (`GenreHote`). */
export const GENRES_HOTES = ['etapePosteFini'] as const;

/** Le BILAN des postes résolus de l'Étape depuis le `depuis`-ième résultat, lu sur l'état : les rations du fourrage
 *  cumulé et les Activités qui les donnent, les `prises` de chaque chasseur de gibier, la progression de chaque carte (Test
 *  ÉTENDU inter-Étapes, jets d'une même Activité cumulés dans l'ordre des rangées comme leurs barres), et les camps de TOUTE l'Étape avec l'indice du premier camp neuf, celui que la chaîne
 *  de camp ouvre (`etapePosteCamp` relit la liste entière). Là où l'Étape finit par un camp (`campeAuSoir`), ses cartes s'y soldent,
 *  route et camp ensemble (`resultatsJuges`). Lu par son application.
 *  EDOC 8 l.161, l.180 ; LDB 12 l.170-185 ; DSLF 121 l.15 ; MyEdO/game#7466 */
function bilanDeLEtape(s: Jeu & { catalogue: Catalogue }, voyageurs: VoyageursDuTrajet, depuis: number) {
  const plan = trajetDEtape(s, voyageurs);
  const tous = plan?.stage?.results;
  if (!plan || !tous) return null;
  const results = tous.slice(depuis);
  const fourrages = new Map<string, number>();
  const prises: { chasseur: string; activityId: string; prise: GameOp; sl: number }[] = [];
  for (const r of results) {
    if (r.resolver !== 'forage') continue;
    const fourrage = fourrageDe(garanti(activityById(r.activityId, s.catalogue), r.activityId, 'Activité de fourrage'));
    if (r.gibier === undefined) fourrages.set(r.activityId, (fourrages.get(r.activityId) ?? 0) + forageYield(r, fourrage, s.catalogue));
    else if (r.success) prises.push({ chasseur: r.actorId, activityId: r.activityId, prise: priseDeChasse(fourrage, r.gibier, s.catalogue), sl: r.sl });
  }
  const cartographies = !campeAuSoir(s, plan) ? results : plan.stage?.auCamp === undefined ? [] : resultatsJuges(plan.stage);
  const jetsDeCarte = aggregateActivityOutcomes(cartographies).etendus.mapMade ?? [];
  return {
    fourrages: [...fourrages],
    prises,
    camps: aggregateActivityOutcomes(tous).aRepartir.campCare ?? [],
    premierCamp: aggregateActivityOutcomes(tous.slice(0, depuis)).aRepartir.campCare?.length ?? 0,
    cartes: [...new Set(jetsDeCarte.map((j) => j.activityId))].map((id) =>
      carteDeLEtape(jetsDeCarte.filter((j) => j.activityId === id), plan.extendedProgress?.[id] ?? 0, garanti(cartographies.find((r) => r.activityId === id)?.drTarget, id, 'cible du Test étendu'), plan.moindreDR?.[id], s.catalogue)),
  };
}

/** La progression des `jets` de carte depuis `prev` vers `cible`, le jet qui l'achève (`acheveur`), et `objet`, l'Activité
 *  du premier jet telle que le groupe la connaît ; à une réussite par Étape (`reussiteParEtape`), une seule compte,
 *  et `moindreDR` garde le plus bas des meilleurs DR de ses Étapes réussies, depuis `avant`.
 *  EDOC 8 l.161 ; LDB 12 l.170-185 ; LSS 36 l.31 ; DSLF 118 l.57 */
function carteDeLEtape(jets: readonly JetDEtendu[], prev: number, cible: number, avant: number | undefined, cat: Catalogue) {
  const def = garanti(activityById(jets[0].activityId, cat), jets[0].activityId, 'Activité du Test étendu');
  const reussi = jets.findIndex((j) => j.success);
  const { cloture, ...progres } = def.extended && 'reussiteParEtape' in def.extended && def.extended.reussiteParEtape
    ? { cloture: reussi >= 0 && prev + 1 >= cible ? reussi : undefined, total: prev + (reussi >= 0 ? 1 : 0), done: reussi >= 0 && prev + 1 >= cible, echoue: false }
    : extendedTestSteps(prev, jets.map((j) => ({ ...j, isDouble: isDoubleRoll(j.roll) })), cible, getTestPolicy(cat));
  const objet = dataLabel(def.label);
  const moindreDR = reussi < 0 || !def.extended?.soin ? avant : Math.min(avant ?? Infinity, Math.max(...jets.flatMap((j) => (j.success ? [j.sl] : []))));
  return { id: def.id, cible, objet, moindreDR, ...progres, acheveur: cloture === undefined ? undefined : jets[cloture] };
}

/** L'op `o` d'un achèvement, l'objet qu'elle donne à sa valeur (`extended.valeurParEtape`) pour ses `etapes` couvertes, et à ce que gagne un
 *  ouvrage soigné (`extended.soin`) au `moindreDR` de ses Étapes. PUR. DSLF 118 l.57 */
function opDAchevement({ valeurParEtape: valeur, soin }: NonNullable<ActivityDef['extended']>, o: GameOp, etapes: number, moindreDR: number): GameOp {
  if (o.op !== 'giveTrapping' || !valeur) return o;
  const soigne = soin && moindreDR >= soin.drMin ? soin : undefined;
  const fois = (n = 0): number => n * etapes * (soigne?.facteur ?? 1);
  return { ...o, price: { gold: fois(valeur.gold), silver: fois(valeur.silver), brass: fois(valeur.brass) }, ...(soigne?.qualities ? { qualities: soigne.qualities } : {}) };
}

/** Applique à l'auteur du jet `acheveur`, qui achève un Test étendu à la cible `etapes`, ce que son Activité déclare à l'achèvement
 *  (`extended.acheve`, `opDAchevement`). EDOC 8 l.161 */
function appliquerLAchevement(get: Get, set: Set, acheveur: JetDEtendu, etapes: number, moindreDR: number): Applique {
  const def = garanti(activityById(acheveur.activityId, get().catalogue), acheveur.activityId, 'Activité du Test étendu');
  const { extended } = def;
  const ops = extended?.acheve?.map((o) => opDAchevement(extended, o, etapes, moindreDR));
  const auteur = porteurParId(get(), acheveur.actorId);
  return ops && auteur ? applyOpsDeLActivite(get, set, auteur, def, ops, undefined) : [];
}

/** Les rations que porte `h`, par `uid`. */
const rationsDe = (h: Combatant): string[] => (h.items ?? []).filter((i) => isRation(i)).map((i) => i.uid);

/** Les `ravitailles` de l'Étape, augmentés de ceux de `vivants` que le fourrage vient de nourrir : ses rations reçues, hors
 *  de celles d'`avant`, ou le repas qu'il en tire (`estNourriParLeFourrage`). Lustria 83 l.76, l.119 */
const ravitaillesApres = (ravitailles: StageContext['ravitailles'], vivants: readonly Combatant[], avant: ReadonlySet<string>, cat: Catalogue): StageContext['ravitailles'] => ({
  ...ravitailles,
  ...Object.fromEntries(vivants.flatMap((h) => {
    const recues = rationsDe(h).filter((uid) => !avant.has(uid));
    return recues.length || estNourriParLeFourrage(h, cat) ? [[h.id, [...(ravitailles[h.id] ?? []), ...recues]]] : [];
  })),
});

/** Gâte les vivres des `voyageurs` : leurs rations se perdent, hors celles du fourrage de l'Étape (`ravitailles`), et leurs vivres assurés, leurs postes
 *  se redonnent sans vivres (`postesDeLaRoute`), et leur Faim se teste à la fin de chaque Étape (`epreuvesDeFaimDeLEtape`).
 *  Lustria 83 l.119 ; MyEdO/game#7616 */
export function gaterLesVivres(get: Get, set: Set, voyageurs: VoyageursDuTrajet, source: SourceDuFait | undefined): Applique {
  const { catalogue } = get();
  const { ravitailles } = garanti(trajetDEtape(get(), voyageurs)?.stage, 'vivresGates', 'Étape en cours');
  const pertes: Applique = [];
  for (const h of voyageursEnRoute(get(), voyageurs)) {
    const gatees = (h.items ?? []).filter((i) => isRation(i, catalogue) && !ravitailles[h.id]?.includes(i.uid));
    if (gatees.length) retirerLesUnites(h, Object.fromEntries(gatees.map((i) => [i.uid, unitesDeLObjet(i)])), pertes, source, catalogue);
    removeActiveEffects(h, (e) => e.vivresAssures !== undefined, pertes, catalogue);
  }
  const { routeId, contourne, etapes } = garanti(trajetDEtape(get(), voyageurs), 'vivresGates', 'trajet en cours');
  const aNourrir = joursANourrir(get(), marcheursDe(get(), voyageurs), [{ route: { id: routeId }, jours: Infinity, etapes }]);
  const postes = postesDeLaRoute(get(), voyageurs, routeId, contourne, aNourrir);
  ecrireLEtatDEtape(set, voyageurs, (e) => ({ ...e, vivresGates: true, postes }));
  set(touchActors(get()));
  return pertes;
}

/** Les Tests de Faim de la fin de l'Étape en cours des `voyageurs` : un par héros en route que le fourrage de l'Étape n'a pas
 *  ravitaillé, que le Talent d'un des siens ne nourrit pas (`nourrisDuJour`), et que nul sac ne nourrit (`aCourtDeVivres`), si les vivres ont
 *  gâté, ou qui n'a pas mangé, si l'Étape résume ses journées (`etapeResumee`). Lustria 83 l.17, l.119 ; Lustria 88 l.60 */
export function epreuvesDeFaimDeLEtape(get: Get, voyageurs: VoyageursDuTrajet): BuiltCascadeStep[] {
  const s = get();
  const { catalogue: cat } = s;
  const trajet = trajetDEtape(s, voyageurs);
  const enRoute = voyageursEnRoute(s, voyageurs);
  if (!trajet || (!trajet.vivresGates && !etapeResumee(s.worldMap, trajet.routeId, cat))) return [];
  const stage = garanti(trajet.stage, 'epreuvesDeFaimDeLEtape', 'Étape en cours');
  const jour = dayIndex(s.gameTime);
  // LDB 51 l.195 ; #340
  const jourDeLEffort = voyageurs === 'groupe' && (s.travelPlan?.mode === 'pied' || s.travelPlan?.mode === 'monture') ? s.travelDayHours.day : jour;
  const vides = trajet.vivresGates ? aCourtDeVivres(enRoute, 1, cat) : enRoute.filter(isStarving);
  const demunis = enRoute.filter((h) => !stage.ravitailles[h.id] && vides.includes(h));
  const nourris = nourrisDuJour(s, voyageurs === 'groupe' ? s.compagnieDuGroupe : voyageurs.compagnie, enRoute, jourDeLEffort, demunis);
  const dus = demunis.filter((h) => !nourris.has(h.id)).map((h) => ({ ...testDeFaim(s, h, jour), ...(trajet.vivresGates ? { contexte: 'rencontreDExpedition' as const } : {}) }));
  return nightBands(deferredUpkeepSteps(s, dus, stage.index * enRoute.length, cat), get);
}

/** Solde le bilan `bilanDeLEtape(depuis)` des `voyageurs` : les rations, les prises, la progression des cartes, et la chaîne
 *  de camp insérée. EDOC 8 l.145, l.161, l.180 ; LDB 09 l.558-560 */
function solderLeBilan(get: Get, set: Set, voyageurs: VoyageursDuTrajet, depuis: number): { applique: Applique; insert: BuiltCascadeStep[] } | undefined {
  const bilan = bilanDeLEtape(get(), voyageurs, depuis);
  if (!bilan) return undefined;
  const vivants = voyageursEnRoute(get(), voyageurs);
  const { forgerUnId, catalogue } = get();
  const avant = new Set(vivants.flatMap(rationsDe));
  const rations = bilan.fourrages.flatMap(([id, n]) => donnerLesRations(vivants, n, forgerUnId, catalogue, { entite: { kind: 'activite', id } }));
  const nourris = bilan.fourrages.length ? nourrirParLeFourrage(vivants, catalogue) : [];
  if (bilan.fourrages.length) {
    ecrireLEtatDEtape(set, voyageurs, (e) => e.stage ? { ...e, stage: { ...e.stage, ravitailles: ravitaillesApres(e.stage.ravitailles, vivants, avant, catalogue) } } : e);
  }
  const prises = bilan.prises.flatMap(({ chasseur, activityId, prise, sl }) => {
    const hero = porteurParId(get(), chasseur);
    const def = garanti(activityById(activityId, catalogue), activityId, 'Activité de chasse');
    return hero ? applyOpsDeLActivite(get, set, hero, def, [prise], issueDeMarge(sl)) : [];
  });
  const cartes: Applique = [];
  for (const carte of bilan.cartes) {
    // ACHEVÉ : progression FIGÉE à la cible, `buildStageSteps` n'ouvre plus de jet (F1).
    const cumul = carte.done ? carte.cible : carte.echoue ? 0 : carte.total; // CRB 076 l.113
    ecrireLEtatDEtape(set, voyageurs, (e) => ({ ...e, extendedProgress: { ...e.extendedProgress, [carte.id]: cumul }, ...(carte.moindreDR === undefined ? {} : { moindreDR: { ...e.moindreDR, [carte.id]: carte.moindreDR } }) }));
    const acheve = carte.acheveur ? appliquerLAchevement(get, set, carte.acheveur, carte.cible, carte.moindreDR ?? 0) : [];
    const activite = { sorte: 'etendu', test: 'activite', objet: carte.objet, cumul, cible: carte.cible } as const;
    if (carte.echoue) cartes.push({ ...activite, echoue: true });
    else if (!acheve.length) cartes.push(activite);
    cartes.push(...acheve);
  }
  set(touchActors(get()));
  const insert: BuiltCascadeStep[] = [];
  pousseSi(insert, choixDuCamp(get(), voyageurs, bilan.camps, bilan.premierCamp));
  return { applique: [...rations, ...nourris, ...prises, ...cartes], insert };
}

/** Les PB que rend au `patient` le camp `camp` de `campeur` : tout le jet de Guérison (`healWoundsDelta`) d'un camp qui
 *  offre ses DR et soigne, aucun de celui dont le Test ne soigne pas ; de tout autre, du premier DR sa Guérison et 1, d'un DR
 *  de plus 1. EDOC 08 l.180 ; LDB 09 l.260 ; Lustria 83 l.88 ; LSS 36 l.27 */
function soinDuCamp({ camp, sl }: DrARepartir, campeur: Combatant, patient: Combatant, soignes: readonly string[], cat: Catalogue): number {
  const bi = bonusDe(campeur, 'intelligence', undefined, cat);
  if (camp) return camp.soigne ? cappedHealAmount(patient, healWoundsDelta(bi, sl, true, HEAL_SKILL), cat) : 0;
  return cappedHealAmount(patient, 1 + (soignes.includes(patient.id) ? 0 : bi), cat);
}

/** Les soins qu'un camp dont le Test soigne offre au `patient` : l'acte de chaque État qui se retire ainsi, dans l'ordre du
 *  catalogue. LDB 09 l.261 ; Lustria 83 l.88 ; LSS 36 l.27 */
const etatsSoignesAuCamp = ({ camp }: DrARepartir, patient: Combatant, cat: Catalogue): HealMode[] =>
  (camp?.soigne ? actesDeSoin(cat).filter((acte) => !estActeDuCorps(acte) && raisonDeModeDeSoin(patient, acte, cat) === null) : []);

/** La dépense du `index`-ième camp de `camps`, `restant` retraits ou DR encore à dépenser ; un camp qui offre ses DR et a
 *  retiré un Exténué ne fait qu'en retirer. Les patients sont les voyageurs, les bêtes et les serviteurs qui les suivent
 *  (`betesHorsRencontre`) ; un blessé que le camp ne soigne pas porte sa raison (`raisonDeModeDeSoin`). EDOC 08 l.180 ;
 *  LDB 09 l.260, l.521 ; VDM 13 l.548 ; Lustria 83 l.88 ; LSS 36 l.27 ; #4158 ; #7465 */
function choixDuCamp(
  s: Jeu & { catalogue: Catalogue },
  voyageurs: VoyageursDuTrajet,
  camps: readonly DrARepartir[],
  index = 0,
  restant?: number,
  soignes: string[] = [],
): BuiltCascadeStep | undefined {
  const resultat = camps[index];
  if (!resultat) return undefined;
  const { actorId, sl, camp } = resultat;
  const campeur = garanti(porteurParId(s, actorId), actorId, 'campeur');
  const dr = restant ?? sl + (camp?.drOffert ?? 0);
  const options = [];
  // Le campeur qu'aucun humain ne tient prend le défaut qui ne gaspille pas le DR : un État à soigner, puis un Exténué à retirer, sinon le patient
  // qui reçoit le plus de Blessures (`tenuParUnHumain`). MyEdO/game#7138 ; MyEdO/game#4158
  let extenue: string | undefined;
  let soin = { key: 'renoncer', pb: 0 };
  let vital: string | undefined;
  for (const patient of [...voyageursEnRoute(s, voyageurs), ...betesHorsRencontre(s, voyageurs).filter((b) => !b.dead)]) {
    if (pionsRetirables(patient, 'extenue', false, s.catalogue) > 0) {
      options.push({ key: `extenue:${patient.id}`, label: t('tp.campRemoveFatigue', { name: nomDe(patient) }) });
      extenue ??= `extenue:${patient.id}`;
    }
    for (const etat of camp && restant !== undefined ? [] : etatsSoignesAuCamp(resultat, patient, s.catalogue)) {
      options.push({ key: `${etat}:${patient.id}`, label: t('tp.campSoinDEtat', { acte: libelleDeLActe(etat, s.catalogue), name: nomDe(patient) }) });
      vital ??= `${etat}:${patient.id}`;
    }
    const refus = raisonDeModeDeSoin(patient, 'blessures', s.catalogue);
    if (refus && refus.motif !== 'soinMagiqueSeul') continue;
    const pb = camp && restant !== undefined ? 0 : soinDuCamp(resultat, campeur, patient, soignes, s.catalogue);
    if (pb > 0) options.push({ key: `guerison:${patient.id}`, label: t('tp.campHeal', { name: nomDe(patient), n: pb }), ...(refus ? { refus } : {}) });
    if (!refus && pb > soin.pb) soin = { key: `guerison:${patient.id}`, pb };
  }
  if (camp && restant !== undefined && !options.length) return choixDuCamp(s, voyageurs, camps, index + 1);
  options.push({ key: 'renoncer', label: t('tp.campPass') });
  return choiceStep({
    id: `camp-${actorId}-${index}-${dr}${suffixeDEtape(trajetDEtape(s, voyageurs)?.stage?.index)}`, kind: 'etapePosteCamp', actorId, icon: 'repos/campement',
    label: t('tp.campChoice', { n: dr }),
    options, ...(tenuParUnHumain(s, actorId) ? {} : { defaultChoice: vital ?? extenue ?? soin.key }), meta: { indexCamp: index, drDuCamp: dr, soignesAuCamp: soignes, ...metaDesVoyageurs(voyageurs) },
  });
}

/** Joue ce que l'Étape des `voyageurs` retient une fois pour tous (`issueDuBilan`) : celle que tous tiennent, au bilan de la route ;
 *  la meilleure, la pire de chaque Activité à une seule issue que nul n'a tenue (`pireConsequence`), et la première carte réussie
 *  (`attendLeCamp`), au dernier bilan de l'Étape, celui du camp quand elle en a un (`campeAuSoir`). DSLF 118 l.11, l.23, l.46-49, l.57 ; DSLF 117 l.14 */
function jouerLesIssuesDuBilan(get: Get, set: Set, voyageurs: VoyageursDuTrajet): Applique {
  const plan = garanti(trajetDEtape(get(), voyageurs), 'etapeBilan', 'trajet en cours');
  if (!plan.stage) return [];
  const { catalogue: cat } = get();
  const { weather, auCamp } = plan.stage;
  const juges = resultatsJuges(plan.stage);
  const campe = campeAuSoir(get(), plan);
  const dernier = !campe || auCamp !== undefined;
  const retenus = Object.values(aggregateActivityOutcomes(juges, voyageursEnRoute(get(), voyageurs).map((h) => h.id)).retenus)
    .filter((r) => (issueDuBilan(r) === 'unanime' ? auCamp === undefined : dernier));
  const offertes = dernier ? [...activitesSurLaRoute(get(), plan, weather, cat), ...activitesDuCamp(get(), plan, weather)] : [];
  const sansGuide = offertes.filter((def, i) => issueDuBilan(def) === 'meilleur' && offertes.indexOf(def) === i && !juges.some((r) => r.activityId === def.id));
  const carte = campe && dernier ? juges.find((r) => r.success && attendLeCamp(get(), plan, r)) : undefined;
  const joues = [
    ...[...retenus, ...(carte ? [carte] : [])].flatMap((r) => (r.consequences ?? []).map((flow) => ({ flow, id: r.activityId, porteur: porteurParId(get(), r.actorId) }))),
    ...sansGuide.flatMap((def) => { const flow = pireConsequence(def); return flow ? [{ flow, id: def.id, porteur: undefined }] : []; }),
  ];
  return joues.flatMap(({ flow, id, porteur }) =>
    jouerLeFlowDeLaCompagnie(get, set, porteur ?? referentDesVoyageurs(get(), voyageurs), flow, activityById(id, cat)!.label).applique);
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Poste SANS Test (Récupérer) : l'issue s'applique d'office, sous l'étape d'affichage qui nomme l'Activité et son
     *  porteur ; aucune rangée de jet. */
    etapePoste: (get, set, step, hero) => {
      const posting = posteDuMeta(step.meta);
      const def = posting && activityById(posting.activityId, get().catalogue);
      if (!posting || !def || !hero) return;
      const cons = applyPoste(get, set, voyageursDuMeta(step.meta), hero, def, posting);
      set(touchActors(get()));
      return { applique: cons };
    },
    /** Postes AVEC Test = UN pas BATCH (arbitrage user 2026-07-11 : jets INDÉPENDANTS, un par héros posté).
     *  Chaque rangée porte son propre jet influençable (déjà résolu ici) ; sa CONSÉQUENCE est rendue SUR SA
     *  rangée (`part.outcome`, le portrait porte l'attribution — pas de note agrégée à l'étape). `aggregate:
     *  'none'` (ces Tests ne sont pas reliés) : aucun `step.result` agrégé posé/lu (#351). */
    etapePosteEnBande: (get, set, step) => {
      if (!step.participants) return;
      const voyageurs = voyageursDuMeta(step.meta);
      for (const part of step.participants) {
        const posting = posteDuMeta(part.meta);
        const hero = porteurParId(get(), part.id);
        const def = posting ? activityById(posting.activityId, get().catalogue) : undefined;
        if (!hero || !def || !posting) { part.outcome = []; continue; }
        const applique = applyPoste(get, set, voyageurs, hero, def, posting, part);
        // Conséquence SUR SA rangée (le portrait attribue), puis au journal : une ligne par héros, pas d'agrégat.
        for (const l of denouerLaRangee(part, applique)) get().ecrireAuJournal(l.entree, part.id);
      }
      set(touchActors(get()));
      return {};
    },
    /** EDOC 08 l.86, l.127 ; LSS 35 l.65, l.75-77 */
    etapeEpreuve: (get, set, step) => {
      const temps = garanti(step.meta?.temps, step.id, 'temps de l’Étape') as Weather;
      const { epreuve, label } = weatherCondition(temps, get().catalogue);
      return jouerLeFlowDeLaCompagnie(get, set, referentDesVoyageurs(get(), voyageursDuMeta(step.meta)), garanti(epreuve, temps, 'épreuve de traversée'), label);
    },
    /** EDOC 08 l.161, l.182-233 ; EDOC 09 l.5 ; Lustria 83 l.56, l.60, l.80, l.108 ; LSS 37 l.5 ; DSLF 118 l.46-49 */
    etapeBilan: (get, set, step) => {
      const voyageurs = voyageursDuMeta(step.meta);
      const solde = solderLeBilan(get, set, voyageurs, 0);
      if (!solde) return;
      if (!referentDesVoyageurs(get(), voyageurs)) return solde;
      solde.applique.push(...jouerLesIssuesDuBilan(get, set, voyageurs));
      const { worldMap, catalogue } = get();
      const plan = garanti(trajetDEtape(get(), voyageurs), step.id, 'trajet en cours');
      const route = garanti(worldMap?.routes.find((r) => r.id === plan.routeId), plan.routeId, 'route du trajet');
      const profil = profilDuTrajet(worldMap, plan.routeId, plan.contourne, catalogue);
      if (plan.stage && weatherCondition(plan.stage.weather, catalogue).consequence) {
        pousseSi(solde.insert, coutureStep({ id: `etape-suite-du-temps${suffixeDEtape(plan.stage.index)}`, kind: 'etapeSuiteDuTemps', icon: 'voyage/vague',
          label: stepDetail(t('step.stageWeather'), dataLabel(weatherCondition(plan.stage.weather, catalogue).label)), meta: metaDesVoyageurs(voyageurs) }));
      }
      const results = plan.stage?.results ?? [];
      const tables = tablesDEtape(profil.tablesDEtape ?? [], lieuDeLaRoute(route, catalogue, plan.mode), stageEncounterCategory(results), catalogue);
      const inverse = aggregateActivityOutcomes(results).gates.includes('rencontreInversee');
      const id = `etape-rencontre${suffixeDEtape(plan.stage?.index)}`;
      pousseSi(solde.insert, profil.cadence ? deDeRencontreDeLEtape(profil, voyageurs, tables, id, catalogue, inverse) : etapeDeRencontre(get, voyageurs, tables, id, inverse));
      return solde;
    },
    /** EDOC 08 l.195 ; EDOC 09 l.5 ; DSLF 118 l.23, l.57 ; DSLF 119 l.33, l.39 */
    etapeBilanSupplementaire: (get, set, step) => {
      const voyageurs = voyageursDuMeta(step.meta);
      const solde = solderLeBilan(get, set, voyageurs, Number(step.meta?.depuis ?? 0));
      if (!solde || step.meta?.momentDuSupplement !== 'camp' || !referentDesVoyageurs(get(), voyageurs)) return solde;
      solde.applique.push(...jouerLesIssuesDuBilan(get, set, voyageurs), ...deciderDuRepos(get, set, voyageurs));
      set(touchActors(get()));
      return solde;
    },
    /** DSLF 116 l.7 */
    etapeCampPrix: (get, set, step) => {
      const { heros, choix, voyageurs } = suiteDuMeta(step);
      for (const part of step.participants ?? []) {
        const hero = porteurParId(get(), part.id);
        const def = activityById(activiteDuChoix(choix[heros.indexOf(part.id)]), get().catalogue);
        const applique = hero && def && !part.result?.success ? applyOpsDeLActivite(get, set, hero, def, [{ op: 'condition', id: { id: 'extenue' }, value: 1 }], undefined) : [];
        for (const l of denouerLaRangee(part, applique)) get().ecrireAuJournal(l.entree, part.id);
      }
      set(touchActors(get()));
      return { insert: epreuvesPuisBande(get, 'camp', voyageurs, heros, choix) };
    },
    /** DSLF 119 l.55 */
    etapeCampEpreuve: (get, set, step) => {
      const { heros, choix, moment, voyageurs } = suiteDuMeta(step);
      const manques = (step.participants ?? []).filter((p) => !p.result?.success).map((p) => p.id);
      const rates = manques.map((id): TravelActivityResult => {
        const def = garanti(activityById(activiteDuChoix(choix[heros.indexOf(id)]), get().catalogue), id, 'Activité éprouvée');
        return { activityId: def.id, actorId: id, sl: 0, success: false, ops: [], extenue: false, stageOutcome: def.stageOutcome };
      });
      ecrireLEtatDEtape(set, voyageurs, (e) => (e.stage ? { ...e, stage: { ...e.stage, results: [...e.stage.results, ...rates] } } : e));
      return { insert: bandeSupplementaire(get, moment, voyageurs, heros, choix.map((c, k) => (manques.includes(heros[k]) ? RENONCER : c))) };
    },
    /** EDOC 08 l.172, l.195 ; DSLF 116 l.5 */
    choixDActiviteSupplementaire: (get, _set, step) => {
      if (!step.chosen) return;
      const { heros, choix: faits, moment, voyageurs } = suiteDuMeta(step);
      const choix = [...faits, step.chosen];
      const suivant = choixDActiviteSupplementaire(get(), moment, voyageurs, heros, choix);
      if (suivant) return { insert: [suivant] };
      const prix = moment === 'camp' ? prixDuCamp(get, voyageurs, heros, choix) : undefined;
      return { insert: prix ? [prix] : epreuvesPuisBande(get, moment, voyageurs, heros, choix) };
    },
    etapePosteCamp: (get, set, step, campeur) => {
      if (!campeur || !step.chosen) return;
      const voyageurs = voyageursDuMeta(step.meta);
      const camps = aggregateActivityOutcomes(trajetDEtape(get(), voyageurs)?.stage?.results ?? []).aRepartir.campCare ?? [];
      const index = Number(step.meta?.indexCamp);
      const camp = garanti(camps[index], step.id, 'camp de l’Étape');
      const dr = Number(step.meta?.drDuCamp);
      const soignes = step.meta?.soignesAuCamp as string[];
      const insert: BuiltCascadeStep[] = [];
      if (step.chosen === 'renoncer') {
        pousseSi(insert, choixDuCamp(get(), voyageurs, camps, index + 1));
        return { applique: [entreeDeGeste({ id: campeur.id, nom: nomDe(campeur) }, { verbe: 'renoncer', dr })], insert };
      }
      const separateur = step.chosen.indexOf(':');
      const usage = step.chosen.slice(0, separateur);
      const patientId = step.chosen.slice(separateur + 1);
      const patient = garanti(porteurParId(get(), patientId), patientId, 'patient du camp');
      const lignes: Applique = [];
      if (usage === 'extenue') {
        lignes.push(...retirerLEtat(patient, 'extenue', 1, get().catalogue, { libelle: t('step.campement') }));
        const stage = trajetDEtape(get(), voyageurs)?.stage;
        // EDOC 08 l.176
        if (stage && !stage.relevesDuCamp.includes(patientId)) ecrireLEtatDEtape(set, voyageurs, (e) => ({ ...e, stage: { ...stage, relevesDuCamp: [...stage.relevesDuCamp, patientId] } }));
      } else if (camp.camp) {
        // Lustria 83 l.88 ; LSS 36 l.27
        const { catalogue, gameTime } = get();
        const [bi, soin] = [bonusDe(campeur, 'intelligence', undefined, catalogue), { test: HEAL_SKILL, bandages: false, roll: null } as const];
        lignes.push(...(usage === 'guerison'
          ? reussirLeSoin(patient, bi, camp.sl, soin, catalogue).log
          : avecLesDus(get, set, (ouvrir) => resolveSoinDEtat(patient, garanti(actesDeSoin(catalogue).find((acte) => acte === usage), usage, 'soin du camp'), camp.sl, true, soin, catalogue, bi, ouvrir, dayIndex(gameTime)))));
      } else {
        // EDOC 08 l.180, CRB 038 l.31. Seuls les PB effectivement rendus soignent la plaie du jour.
        const { catalogue } = get();
        const gain = applyHealWounds(patient, soinDuCamp(camp, campeur, patient, soignes, catalogue), lignes, {}, catalogue);
        if (gain > 0 && plaiesOuvertesActives(catalogue)) lignes.push(...panserLaPlaie(patient));
      }
      set(touchActors(get()));
      const patientsSoignes = usage === 'guerison' && !soignes.includes(patientId) ? [...soignes, patientId] : soignes;
      const prochainChoix = dr > 1 && !(camp.camp && usage !== 'extenue')
        ? choixDuCamp(get(), voyageurs, camps, index, dr - 1, patientsSoignes)
        : choixDuCamp(get(), voyageurs, camps, index + 1);
      pousseSi(insert, prochainChoix);
      return { applique: lignes, insert };
    },
    /** EDOC 08 l.27 ; Lustria 83 l.17 */
    etapeOrientation: (get, set, step) => {
      const voyageurs = voyageursDuMeta(step.meta);
      const plan = garanti(trajetDEtape(get(), voyageurs), 'etapeOrientation', 'trajet en cours');
      const { orientation } = profilDuTrajet(get().worldMap, plan.routeId, plan.contourne, get().catalogue);
      return jouerLeFlowDeLaCompagnie(get, set, referentDesVoyageurs(get(), voyageurs), garanti(orientation, plan.routeId, 'Test au départ du profil de voyage'), t('step.stageOrientation'));
    },
    /** Lustria 83 l.56, l.60 */
    etapeSuiteDuTemps: (get, set, step) => {
      const voyageurs = voyageursDuMeta(step.meta);
      const stage = garanti(trajetDEtape(get(), voyageurs)?.stage, step.id, 'Étape en cours');
      const { consequence, label } = weatherCondition(stage.weather, get().catalogue);
      return jouerLeFlowDeLaCompagnie(get, set, referentDesVoyageurs(get(), voyageurs), garanti(consequence, stage.weather, 'suite du temps à l’Étape'), dataLabel(label));
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
