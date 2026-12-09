/**
 * POSTES d'Activité d'une Étape de voyage (EDOC 8) — module FEUILLE (convention « baril ») :
 * n'importe RIEN de `travelFlow` (ré-exporté par lui). Chaque héros tient ≤1 Activité ; depuis la
 * Phase B (voyage terrestre), TOUS les jets de l'Étape (Activités + Exposition de fin d'Étape) passent
 * par la CASCADE influençable du JOUR (`purpose:'travelDay'`) au lieu d'être auto-résolus inline —
 * Chance/Pacte/Résilience s'appliquent, exactement comme la nuit et le voyage fluvial.
 *
 * Deux temps, zéro duplication de formule (moteur PUR `engine/activities` + `engine/exposure`) :
 *  - `buildStageSteps` construit les ÉTAPES influençables de l'ouverture d'une Étape (la bande des postes, le bilan)
 *    et pose l'Étape en cours sur le plan (`travelPlan.stage`) ;
 *  - les APPLIERS (`etapePoste`, `etapeBilan`, `etapeExposition`) appliquent la conséquence
 *    RAW à la VALIDATION de chaque étape — un poste réussi/raté (ops/Exténué/issue de portée Étape), puis
 *    l'agrégation (fourrage cumulé, camp, cartes, Rencontre), puis la fin d'Étape (`travelFlow`) qui INSÈRE les jets
 *    d'Exposition sur TOUS les postes tenus, ceux de l'Activité supplémentaire compris (op du groupe
 *    `activiteDeVoyageSupplementaire` : un choix par héros, puis sa bande et son bilan).
 *    EDOC 08 l.90, l.131, l.133, l.195
 */
import type { IconId } from '../data/schemas/icons';
import type { CodexTarget } from '../engine/ruleRefs';
import { battleRng } from './battleRng';
import {
  travelActivitySpec, aggregateActivityOutcomes, activityById, activitiesFor, competencesAPratiquer,
  type ActivityDef, type StagePosting, type TravelActivityResult,
} from '../engine/activities';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { stageEncounterCategory } from '../engine/travelEncounter';
import { encounterTable, rollEncounter, encounterDie, type EncounterCategory } from '../engine/travelTables';
import { applyOps, type GameOp } from '../engine/ops';
import { applyHealWounds, cappedHealAmount } from '../engine/healing';
import { bonusDe } from '../engine/characteristics';
import { pionsRetirables, removeCondition, stacks } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import { extendedTestSteps, type EchecSansJet } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { appliquerIssueActivite, appliquerLesOpsDeLActivite } from './activityIssue';
import { rollStep, monoStep, displayStep, bandStep, choiceStep, idDansLaSequence, pousseSi, tableStep } from './rollSeam';
import { type BuiltCascadeStep } from './stepBrand';
import { recapDe } from './recapLine';
import { ligneDeTexte, type EntreeDuJournal, type RecapTone } from '../engine/journal';
import { noteEvent } from './evenementDuJour';
import { jouerFlowEntier, refusDOuvrirLeFlow, runFlow } from './combatEffects';
import { t, type MsgKey } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import {
  stageCount, forageYield, stageExposureDifficulty, weatherResistanceTest,
  weatherCondition, type Weather, type SaisonDeMeteo, type GroupeEnRoute,
} from '../engine/travelStages';
import { weatherTestMods } from '../engine/weatherTestMod';
 // #341
import { hasCoat, partyHasTent, applyExposureFailure, exposureFailureRank, isWeatherWarded, exposureFirstFailChars } from '../engine/exposure';
import { donnerLesRations } from '../engine/provisions';
import { contractDiseaseOnce } from '../engine/disease';
import { effectiveSkillCharKey } from '../engine/skills';
import type { Difficulty, Combatant } from '../engine/types';
import type { ModLine } from '../engine/combat';
import { weatherRef } from '../engine/travelStages';
import { partyWalkSpeed, vehicleTravel, type TravelMode } from '../engine/travel';
import { partyMounts } from '../engine/mountTravel';
import type { Possession } from '../engine/possession';
import type { CascadeStepMeta, BatchParticipant } from './pendings';
import type { Get, Set } from './flowTypes';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { Jeu } from './etat';
import { type TableStepDef, denouerLaRangee, pushStep, purposeDeLaCascadeEnCours } from './cascade';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import { garanti } from '../lib/garanti';
import { dataLabel } from '../data/schemas/dataLabel';
import {
  stepDetail,
} from './rollSeam';
import { postingTenu, type JetDEtendu } from '../engine/activities';
import { refuserGesteDuSiege } from './refusVisible';
import { ecrireActeur } from './monde/combatants';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { nomDe } from '../engine/nom';
import { profilDeVoyageDeLaRoute } from './worldMap';

const POSTE_ICON: Record<string, IconId> = {
  'plein-air': 'expedition/grand-air', approvisionnement: 'objet/consommable', 'recueillir-informations': 'expedition/rumeurs', 'rester-aux-aguets': 'interface/oeil',
  'etablir-cartes': 'expedition/cartographie', 'pratiquer-competence': 'expedition/entrainement', recuperer: 'repos/lit', 'monter-camp': 'repos/campement',
};

/** Clés de libellé d'une catégorie de Rencontre (EDOC 8) — des CLÉS, jamais des phrases figées à
 *  l'évaluation du module (dette nommée de `src/i18n/index.ts`). */
const ENCOUNTER_KEY: Record<EncounterCategory, MsgKey> = {
  positives: 'tp.encounterPositive',
  fortuites: 'tp.encounterChance',
  dangereuses: 'tp.encounterDanger',
};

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
}

/** Les pions d'Exténué que porte le héros `h`, seul site du module qui lit cet État. */
const pionsDExtenue = (h: Combatant): number => stacks(h, 'extenue');

/** EDOC 08 l.176 */
function aSouffertDExtenue(hero: Combatant, stage: StageContext): boolean {
  return pionsDExtenue(hero) > 0 || stage.relevesDuCamp.includes(hero.id);
}

/** Un Plein air réussi à l'Étape `stage` dispense le groupe de tout Test d'Exposition dû au mauvais temps. EDOC 08 l.141 */
export const dispenseParLePleinAir = (stage: StageContext): boolean => aggregateActivityOutcomes(stage.results).gates.includes('suppressExposure');

/** EDOC 08 l.157. */
export function groupeAuxAguets(stage: StageContext | undefined): boolean {
  return !!stage && aggregateActivityOutcomes(stage.results).gates.includes('noSurprise');
}

/** Reconstruit une réf de compétence libre depuis le meta sérialisé d'une étape. */
function freeSkillFromMeta(meta?: CascadeStepMeta): RefDesignee | undefined {
  const id = meta?.freeSkillId;
  return typeof id === 'string' ? { id, spec: typeof meta?.freeSkillSpec === 'string' ? meta.freeSkillSpec : undefined } : undefined;
}

/** Le meta d'une étape ou d'une rangée qui tient le poste `posting` : son Activité et sa compétence libre. */
function metaDuPoste(posting: StagePosting): CascadeStepMeta {
  const meta: CascadeStepMeta = { activityId: posting.activityId };
  if (posting.freeSkill?.id) { meta.freeSkillId = posting.freeSkill.id; if (posting.freeSkill.spec) meta.freeSkillSpec = posting.freeSkill.spec; }
  return meta;
}

/** Le poste que tient l'étape ou la rangée de meta `meta` (`metaDuPoste`). */
function posteDuMeta(meta?: CascadeStepMeta): StagePosting | undefined {
  const freeSkill = freeSkillFromMeta(meta);
  return typeof meta?.activityId === 'string' ? { activityId: meta.activityId, ...(freeSkill ? { freeSkill } : {}) } : undefined;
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
 *  (`partyWalkSpeed`) ; en selle, le M le plus faible des montures possédées ; en véhicule, le Déplacement du véhicule.
 *  `undefined` si non déterminable (mode `monture` sans aucune bête). EDOC 8 l.25 */
function groupeEnRoute(party: Combatant[], possessions: Possession[], mode: TravelMode, cat: Catalogue): GroupeEnRoute | undefined {
  if (mode === 'monture') {
    const mounts = partyMounts(party, possessions, cat);
    return mounts.length ? { mouvementMin: Math.min(...mounts.map((m) => m.profile.m)), enSelle: true } : undefined;
  }
  const mouvementMin = mode === 'pied' ? partyWalkSpeed(party) : vehicleTravel(mode, cat)?.movement;
  return mouvementMin ? { mouvementMin, enSelle: false } : undefined;
}

/** Le nombre d'Étapes du `trajet` (`stageCount`), sur la base de sa route (`MapRoute.etapes`) et le profil de voyage de
 *  sa région (`profilDeVoyageDeLaRoute`), lu au départ. EDOC 8 l.23, l.25 */
export function etapesDuTrajet(s: Jeu & { catalogue: Catalogue }, trajet: Pick<NonNullable<Jeu['travelPlan']>, 'routeId' | 'km' | 'mode'>): number {
  const route = s.worldMap?.routes.find((r) => r.id === trajet.routeId);
  const profil = profilDeVoyageDeLaRoute(s.worldMap, trajet.routeId, s.catalogue);
  return stageCount({ km: trajet.km, etapes: route?.etapes }, groupeEnRoute(s.party, s.possessions, trajet.mode, s.catalogue), profil, s.catalogue);
}

/** Le suffixe des ids des étapes de l'Étape de rang `index` : deux Étapes ouvertes le même jour partagent une séquence
 *  (`assertIdsUniques`), la première du trajet garde les ids nus. */
export const suffixeDEtape = (index: number | undefined): string => (index ? `-etape-${index + 1}` : '');

/** Les Étapes du trajet `plan`, fixées à son départ. EDOC 8 l.9 */
const etapesDuPlan = (plan: NonNullable<Jeu['travelPlan']>): number => garanti(plan.etapes, plan.routeId, 'Étapes du trajet');

/**
 * Ouvre l'Étape de rang `index` (EDOC 8) : pose l'Étape en cours (`travelPlan.stage`), que sa fin lit avec ou sans poste
 * (EDOC 08 l.90), puis construit la bande des postes (`bandeDePostes`) et le pas d'agrégation `etapeBilan` (fourrage
 * cumulé, camp, cartes, Rencontre) ; aucun pas sans poste. Sa fin vient à l'ouverture de la suivante ou à l'arrivée.
 * Ne consomme AUCUN RNG.
 */
export function buildStageSteps(get: Get, set: Set, weather: Weather, season: SaisonDeMeteo['id'], index: number): BuiltCascadeStep[] {
  const { travelPlan: plan, party, catalogue: cat } = get();
  if (!plan) return [];
  const livingIds = party.filter((h) => !h.dead && !h.outOfRencontre).map((h) => h.id);
  const stage: StageContext = { index, weather, season, livingIds, results: [], relevesDuCamp: [] };
  set({ travelPlan: { ...plan, stage } });
  if (!plan.postes || Object.keys(plan.postes).length === 0) return [];

  const stages = etapesDuPlan(plan);
  const suffixe = suffixeDEtape(index);
  const postes = party.flatMap((hero) => (plan.postes?.[hero.id] ? [[hero, plan.postes[hero.id]] as const] : []));
  const steps = bandeDePostes(get, postes, weather, stages, suffixe);
  // Bilan de l'ÉTAPE : aucun personnage n'en est le concerné (c'est la journée du groupe qui se solde) —
  // étape de MONDE, routée au siège MJ (`worldOwner`), jamais une fenêtre sans propriétaire déclaré.
  steps.push(displayStep({ id: `stage-agg${suffixe}`, kind: 'etapeBilan', icon: 'interface/bilan', label: t('step.stageAgg'), worldOwner: true,
    meta: { weatherLabel: dataLabel(weatherCondition(weather, cat).label), stages } }));
  return steps;
}

/** Les étapes d'une BANDE de postes (`postes` : chaque héros et le poste qu'il tient), ids suffixés de `suffixe` : un jet
 *  par poste TESTÉ, un pas d'AFFICHAGE par poste sans Test (Récupérer) ou achevé. Chaque étape et chaque rangée porte son
 *  poste en meta (`metaDuPoste`). Ne consomme AUCUN RNG. */
function bandeDePostes(get: Get, postes: readonly (readonly [Combatant, StagePosting])[], weather: Weather, stages: number, suffixe: string): BuiltCascadeStep[] {
  const { travelPlan: plan, catalogue: cat } = get();
  const steps: BuiltCascadeStep[] = [];
  // Postes AVEC Test → UN SEUL pas BATCH (une rangée par héros, jets INDÉPENDANTS — arbitrage user
  // 2026-07-11 : « chacun a son propre jet », pas de séquence « jet 1/5 »). Primitive #328 (`BatchParticipant`,
  // flux `cascadeEnBande`). Postes SANS Test → pas d'affichage à conséquence immédiate.
  const batchParts: BatchParticipant[] = [];
  for (const [hero, posting] of postes) {
    const def = activityById(posting.activityId, cat);
    if (!def) continue;
    const spec = travelActivitySpec(hero, def, { skillMod: weatherModOf(def, weather), stages, freeSkill: posting.freeSkill });
    if (!spec) continue; // poste non tenu (`postingTenu`, EDOC 8 l.172)
    // Test étendu DÉJÀ ACHEVÉ (LDB 12 l.170-186 : un Test étendu SE TERMINE à la cible — il ne se relance
    // PAS chaque jour, sinon le cumul déborde son plafond « 5/2 », « 6/2 » à chaque re-complétion) : le
    // poste n'a plus d'objet → un pas d'AFFICHAGE « achevée », aucun jet ni accumulation (F1).
    if (spec.drTarget != null && (plan?.extendedProgress ?? 0) >= spec.drTarget) {
      steps.push(displayStep({ id: `poste-${hero.id}${suffixe}`, kind: 'etapePosteFini', actorId: hero.id, icon: POSTE_ICON[def.id] ?? 'voyage/boussole',
        label: dataLabel(def.label), outcome: recapDe([ligneDeTexte(t('tp.activityDone', { label: def.label, dr: spec.drTarget }))]) }));
      continue;
    }
    if (spec.target == null) {
      // Activité SANS Test (Récupérer) : pas de rangée de jet — un pas d'affichage dont l'applier applique l'issue.
      steps.push(displayStep({ id: `poste-${hero.id}${suffixe}`, kind: 'etapePoste', actorId: hero.id, icon: POSTE_ICON[def.id] ?? 'voyage/boussole', label: dataLabel(def.label), meta: metaDuPoste(posting) }));
    } else {
      // label = Compétence RÉELLEMENT utilisée, résolue AVEC sa spec (« Métier (Cartographe) ») via
      // `testSkillLabel` ; base/cible déjà influençables. Test ÉTENDU (Établir des cartes, EDOC 8 l.161) : la
      // rangée porte sa progression cumulée (drDone AVANT ce jet, drTarget = 2 × Étapes) → barre de DR
      // sur SA rangée, persistante (arbitrage user). L'accumulation réelle vit dans `etapeBilan`.
      // Mods de rangée : Difficulté + `testMods` + Météo (déjà dans `spec.target`) + « Tests physiques » de la pluie
      // diluvienne (l.82), CE dernier ajouté ici car keyé sur la carac de la compétence utilisée par CE
      // héros (`effectiveSkillCharKey`) — le −10 s'ajoute au mod météo (recalcul de la cible, dont les
      // bornes viennent de `getTestPolicy` via `clampTarget`, jamais d'un plafond écrit ici).
      const wMod = weatherModOf(def, weather);
      const char = effectiveSkillCharKey(hero, spec.test, undefined, cat);
      const pMod = weatherTestMods(weather, char, cat).reduce((s, l) => s + l.value, 0); // CANAL UNIQUE (#341)
      const mods = [...spec.mods, ...(stageActivityMods(weather, wMod, pMod, cat) ?? [])];
      const difficulty = spec.difficulty;
      batchParts.push({
        id: hero.id,
        label: testSkillLabel(spec.test, cat),
        teste: structuredClone(spec.test), // #2097
        interactive: true,
        difficulty,
        result: null,
        meta: metaDuPoste(posting),
        // Les mods de MÉTÉO (`wMod`/`pMod`) s'ajoutent à la CIBLE, ils ne sont pas dans la valeur. Poste
        // qu'il ne peut pas tenter (`spec.refus`) : la ligne naît `ECHEC_SANS_JET` (LDB 09 l.30 ; #2588 Q1).
        ...rollStep({ actor: hero, test: spec.test, valeur: spec.value, difficulty, surLaCible: mods, refus: spec.refus }, cat),
        ...(spec.drTarget != null ? { extendedDrDone: Math.min(plan?.extendedProgress ?? 0, spec.drTarget), extendedDrTarget: spec.drTarget, extendedDrPartage: true } : {}),
      });
    }
  }
  // Une bande par le mint (`bandStep`) : jets INDÉPENDANTS (#351, cf. l'applier) et POSSESSION posée —
  // plusieurs héros postés → fenêtre de GROUPE, un seul → SON `actorId`. Sans elle, l'arbitre rendait la
  // fenêtre à l'HÔTE SEUL et le siège qui tient le posté ne voyait jamais sa rangée (classe #1268).
  pousseSi(steps, bandStep({ id: `stage-postes${suffixe}`, kind: 'etapePosteEnBande', icon: 'voyage/boussole', label: t('step.stagePostes')}, batchParts));
  return steps;
}

/** Le suffixe des ids de la bande de l'Activité supplémentaire (`assertIdsUniques`). */
const SUPPLEMENT = '-supplement';
const RENONCER = 'renoncer';

/** La clé d'option du poste `p`, par ids : l'Activité, puis la compétence libre et sa spécialisation. */
function cleDuPoste(p: StagePosting): string {
  return p.freeSkill ? [p.activityId, p.freeSkill.id, ...(p.freeSkill.spec ? [p.freeSkill.spec] : [])].join(':') : p.activityId;
}

/** Le poste de la clé d'option `cle` (`cleDuPoste`). */
function posteDeCle(cle: string): StagePosting {
  const [activityId, id, ...spec] = cle.split(':');
  return id ? { activityId, freeSkill: { id, ...(spec.length ? { spec: spec.join(':') } : {}) } } : { activityId };
}

/** Le choix de l'Activité supplémentaire du héros `heros[index]` (`choix` : les clés déjà choisies par ceux d'avant) :
 *  chaque Activité de voyage qu'il peut tenir, une option par Compétence offerte à Pratiquer une Compétence, ou renoncer.
 *  EDOC 08 l.172, l.176, l.195 */
function choixDActiviteSupplementaire(s: Jeu & { catalogue: Catalogue }, heros: readonly string[], index: number, choix: readonly string[]): BuiltCascadeStep | undefined {
  const stage = s.travelPlan?.stage;
  const heroId = heros[index];
  if (!stage || heroId === undefined) return undefined;
  const hero = garanti(s.party.find((h) => h.id === heroId), heroId, 'héros de l’Activité supplémentaire');
  const options: { key: string; label: PlayerText; refus?: string }[] = [];
  for (const def of activitiesFor('voyage', s.catalogue)) {
    if (def.unavailableIfExtenue && aSouffertDExtenue(hero, stage)) continue;
    if (!def.freeSkill) { options.push({ key: cleDuPoste({ activityId: def.id }), label: dataLabel(def.label) }); continue; }
    for (const { ref, refus } of competencesAPratiquer(hero, def)) {
      options.push({
        key: cleDuPoste({ activityId: def.id, freeSkill: ref }),
        label: t('tp.supplementPratiquer', { activite: def.label, competence: refLabel('skills', ref, undefined, s.catalogue) }),
        ...(refus ? { refus } : {}),
      });
    }
  }
  options.push({ key: RENONCER, label: t('tp.supplementRenoncer') });
  return choiceStep({
    id: `activite${SUPPLEMENT}-${heroId}${suffixeDEtape(stage.index)}`, kind: 'choixDActiviteSupplementaire', actorId: heroId, icon: 'voyage/boussole',
    label: t('tp.supplementChoix', { name: nomDe(hero) }),
    options, meta: { herosDuSupplement: [...heros], indexDuSupplement: index, choixDuSupplement: [...choix] },
  });
}

/** Ouvre le choix de l'Activité supplémentaire de chaque héros vivant, dans la séquence en cours. EDOC 08 l.195 */
export function ouvrirLActiviteSupplementaire(get: Get, set: Set): [] {
  const heros = get().party.filter((h) => !h.dead && !h.outOfRencontre).map((h) => h.id);
  const choix = choixDActiviteSupplementaire(get(), heros, 0, []);
  if (choix) pushStep(set, choix, purposeDeLaCascadeEnCours);
  return [];
}

/** La bande de l'Activité supplémentaire que tiennent les `heros` à leurs `choix`, et son bilan (`etapeBilanSupplementaire`),
 *  qui ne solde que les résultats neufs. EDOC 08 l.195 */
function bandeSupplementaire(get: Get, heros: readonly string[], choix: readonly string[]): BuiltCascadeStep[] {
  const s = get();
  const plan = s.travelPlan;
  if (!plan?.stage) return [];
  const postes = heros.flatMap((id, k) => {
    const hero = s.party.find((h) => h.id === id);
    return hero && choix[k] !== RENONCER ? [[hero, posteDeCle(choix[k])] as const] : [];
  });
  if (!postes.length) return [];
  const stages = etapesDuPlan(plan);
  const suffixe = `${SUPPLEMENT}${suffixeDEtape(plan.stage.index)}`;
  const steps = bandeDePostes(get, postes, plan.stage.weather, stages, suffixe);
  steps.push(displayStep({ id: `stage-agg${suffixe}`, kind: 'etapeBilanSupplementaire', icon: 'interface/bilan', label: t('step.stageAggSupplement'), worldOwner: true,
    meta: { stages, depuis: plan.stage.results.length } }));
  return steps;
}

// ── APPLIERS des étapes de l'Étape (purpose `travelDay`) : conséquence RAW par `kind`, moteur PUR ──

/** UN poste RÉSOLU : son issue (`appliquerIssueActivite`, source unique terre et mer) enregistrée dans le
 *  contexte d'Étape (l'agrégation `etapeBilan` la relira). Partagé par le pas d'affichage
 *  (`etapePoste`, sans Test) et le pas BATCH (`etapePosteEnBande`, avec Test). */
function applyPoste(get: Get, set: Set, hero: Combatant, def: ActivityDef, freeSkill: RefDesignee | undefined, roll: { roll: number; target: number; sl: number; success: boolean } | EchecSansJet | null): Applique {
  const spec = travelActivitySpec(hero, def, { freeSkill });
  if (!spec) return [];
  const { result, applique } = appliquerIssueActivite(get, hero, def, spec, roll);
  const plan = get().travelPlan;
  if (plan?.stage) set({ travelPlan: { ...plan, stage: { ...plan.stage, results: [...plan.stage.results, result] } } });
  return applique;
}

/** Le Test de Résistance de traversée. EDOC 8 l.86, l.127 */
const SUJET_RESISTANCE = { skill: { id: 'resistance' }, characteristic: 'endurance' } as const;

/** Test de RÉSISTANCE de traversée (Neige l.86 / Blizzard l.127) à l'ouverture de l'Étape de rang `index` : UNE
 *  BANDE (une rangée par héros voyageant, jets INDÉPENDANTS influençables) — DISTINCTE de l'Exposition
 *  de fin d'Étape. L'ENJEU verbatim (donnée `resistanceTest.enjeu`) est porté sur la bande ; l'échec
 *  octroie un Exténué (applier `resistanceALaMeteo`). La POSSESSION est posée par le mint (`bandStep`) :
 *  plusieurs voyageurs → fenêtre de GROUPE, un seul → SON `actorId`. Renvoie `[]` si la météo du jour
 *  n'impose aucun Test de traversée. */
export function buildWeatherResistanceSteps(get: Get, weather: Weather, index: number): BuiltCascadeStep[] {
  const { catalogue: cat, party } = get();
  const rt = weatherResistanceTest(weather, cat);
  if (!rt) return [];
  const parts: BatchParticipant[] = [];
  for (const hero of party) {
    if (hero.dead || hero.outOfRencontre) continue;
    parts.push({
      id: hero.id, label: refLabel('skills', SUJET_RESISTANCE.skill, undefined, cat), teste: { skill: structuredClone(SUJET_RESISTANCE.skill) }, interactive: true, // #2097
      difficulty: rt.difficulty,
      ...rollStep({ actor: hero, test: SUJET_RESISTANCE, difficulty: rt.difficulty }, cat),
      result: null,
    });
  }
  const stake = rt.enjeu ? stakeRef('meteo', weather, undefined, cat) : undefined; // ENJEU = la RÉFÉRENCE de la condition (#1117), résolue au rendu
  const out: BuiltCascadeStep[] = [];
  pousseSi(out, bandStep({ id: `weather-resistance${suffixeDEtape(index)}`, kind: 'resistanceALaMeteo', icon: 'repos/froid',
    label: stepDetail(t('step.traversee'), dataLabel(weatherCondition(weather, cat).label)), ...(stake ? { stake } : {}) }, parts));
  return out;
}

/** L'étape `id` du Test d'EXPOSITION du héros `h` sous la Météo de l'Étape `stage`, à la Difficulté `difficulty`
 *  (`stageExposureDifficulty`), appliquée par `etapeExposition`. Protection magique = pas de jet (issue directe).
 *  EDOC 08 l.90 ; LDB 18 l.326-334 */
function etapeDExposition(h: Combatant, stage: StageContext, difficulty: Difficulty, id: string, cat: Catalogue): BuiltCascadeStep | undefined {
  return monoStep({
    id, kind: 'etapeExposition', actor: h, icon: 'repos/froid', label: t('step.exposition'),
    rollLabel: refLabel('skills', { id: 'resistance' }, undefined, cat), difficulty,
    // MÊME Test d'Exposition que la nuit de repos : EDOC 08 l.90 renvoie à LDB p181, donc MÊME entrée.
    stake: stakeRef('voyage', 'voyage-exposition', { values: { chars: exposureFirstFailChars('froid') } }, cat),
    ligne: { test: { skill: { id: 'resistance' }, characteristic: 'endurance' } },
    meta: { weatherLabel: dataLabel(weatherCondition(stage.weather, cat).label), warded: isWeatherWarded(h), coldSeason: !!garanti(entreeDe('weather', stage.season, cat), stage.season, 'saison d’Étape').froide },
  }, cat);
}

/** Jets d'EXPOSITION de fin d'Étape (l.73) à insérer : un par héros vivant devant un Test de Résistance
 *  (météo × équipement via `stageExposureDifficulty`). */
export function buildExposureSteps(state: { party: Combatant[]; catalogue: Catalogue }, stage: StageContext): BuiltCascadeStep[] {
  const { party, catalogue: cat } = state;
  if (!regle('voyage-attraper-froid', cat)) return [];
  const tent = partyHasTent(party);
  const out: BuiltCascadeStep[] = [];
  for (const id of stage.livingIds) {
    const h = party.find((x) => x.id === id);
    if (!h || h.dead) continue;
    const diff = stageExposureDifficulty(stage.weather, hasCoat(h), tent, cat);
    if (!diff) continue; // bien équipé sous pluie/neige normale, ou beau temps → aucun Test
    pousseSi(out, etapeDExposition(h, stage, diff, `expo-${id}${suffixeDEtape(stage.index)}`, cat));
  }
  return out;
}

/** Ouvre, dans la séquence en cours, le Test d'EXPOSITION de chaque héros vivant des `heros` qui cherche hors du camp, sans
 *  tente : aucun sous une Météo clémente ni après un Plein air réussi à l'Étape. EDOC 08 l.90, l.141, l.233 */
export function ouvrirLeTestDExposition(get: Get, set: Set, heros: readonly string[]): [] {
  const { party, catalogue: cat, travelPlan } = get();
  const stage = garanti(travelPlan?.stage, 'testDExposition', 'Étape terrestre en cours');
  if (dispenseParLePleinAir(stage)) return [];
  for (const h of party.filter((x) => !x.dead && heros.includes(x.id))) {
    const diff = stageExposureDifficulty(stage.weather, hasCoat(h), false);
    const st = diff ? etapeDExposition(h, stage, diff, idDansLaSequence(get, `expo-${h.id}`), cat) : undefined;
    if (st) pushStep(set, st, purposeDeLaCascadeEnCours);
  }
  return [];
}

/** Suite « Rhume commun » d'une Exposition ratée (`contractDiseaseOnce`) : contraction à l'incubation authorée en saison
 *  froide, sinon la seule ré-exposition. Mute `hero.diseases`. EDOC 08 l.90-92, l.122 */
function coldExposureChill(hero: Combatant, coldSeason: boolean, cat: Catalogue): Applique {
  return contractDiseaseOnce(hero, 'rhume-commun', battleRng(), { incubation: 'raw', contraction: coldSeason }, cat);
}

export function creerActionsDesPostesDeVoyage(get: Get, set: Set) {
  return {
    affecterAuRoleDeMarche: (heroId, role) => {
      if (role && !postingTenu(role)) { refuserGesteDuSiege(get, set, t('tp.refusPosteNonTenu', { label: activityById(role.activityId, get().catalogue)?.label ?? role.activityId })); return; }
      set((s) => ecrireActeur(s, heroId, (h) => ({ ...h, travelRole: role ?? undefined })));
    },
  } satisfies FabriqueDuNoyau;
}

/** Joue le Flow de donnée `flow` du voyage sous la cascade du jour, à moins qu'il ne s'ouvre pas (`refusDOuvrirLeFlow`) :
 *  rend les lignes du journal, l'annonce de ce qui le porte puis ce refus. */
function jouerLeFlowDuVoyage(get: Get, set: Set, flow: Flow | undefined, label: string, annonce?: string): EntreeDuJournal[] {
  const refus = flow ? refusDOuvrirLeFlow(get(), flow) : null;
  if (flow && !refus) jouerFlowEntier(runFlow(get, set, flow, label));
  return [annonce, refus].flatMap((texte) => (texte ? [ligneDeTexte(texte)] : []));
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  'etapePoste', 'etapePosteEnBande', 'resistanceALaMeteo', 'etapeBilan', 'etapePosteCamp', 'etapeOrientation', 'etapeRencontre', 'etapeExposition',
  'choixDActiviteSupplementaire', 'etapeBilanSupplementaire',
] as const;

/** Les genres d'étape que ce module produit SANS applier : l'hôte ou le jet les traite (`GenreHote`). */
export const GENRES_HOTES = ['etapePosteFini'] as const;

/** Le BILAN des postes résolus de l'Étape depuis le `depuis`-ième résultat, lu sur l'état : les rations du fourrage
 *  cumulé et les Activités qui les donnent, la progression des cartes (Test ÉTENDU inter-Étapes, jets cumulés dans l'ordre
 *  des rangées comme leurs barres), et les camps de TOUTE l'Étape avec l'indice du premier camp neuf, celui que la chaîne
 *  de camp ouvre (`etapePosteCamp` relit la liste entière). Lu par son application.
 *  EDOC 8 l.161, l.180 ; LDB 12 l.170-185 */
function bilanDeLEtape(s: Jeu, stages: number, depuis: number) {
  const plan = s.travelPlan;
  const tous = plan?.stage?.results;
  if (!plan || !tous) return null;
  const results = tous.slice(depuis);
  const fourrages = new Map<string, number>();
  for (const r of results) if (r.resolver === 'forage') fourrages.set(r.activityId, (fourrages.get(r.activityId) ?? 0) + forageYield(r, 'recherche'));
  const jetsDeCarte = aggregateActivityOutcomes(results).etendus.mapMade ?? [];
  const cible = results.find((r) => r.drTarget != null)?.drTarget ?? 2 * stages;
  return {
    fourrages: [...fourrages],
    camps: aggregateActivityOutcomes(tous).aRepartir.campCare ?? [],
    premierCamp: aggregateActivityOutcomes(tous.slice(0, depuis)).aRepartir.campCare?.length ?? 0,
    carte: jetsDeCarte.length ? carteDeLEtape(jetsDeCarte, plan.extendedProgress ?? 0, cible) : null,
  };
}

/** La progression des `jets` de carte depuis `prev` vers `cible`, et le jet qui l'achève (`acheveur`). EDOC 8 l.161 ;
 *  LDB 12 l.170-185 */
function carteDeLEtape(jets: readonly JetDEtendu[], prev: number, cible: number) {
  const { cloture, ...progres } = extendedTestSteps(prev, jets, cible, getTestPolicy().coeur);
  return { cible, ...progres, acheveur: cloture === undefined ? undefined : jets[cloture] };
}

/** Applique à l'auteur du jet `acheveur`, qui achève un Test étendu, ce que son Activité déclare à l'achèvement
 *  (`extended.acheve`). EDOC 8 l.161 */
function appliquerLAchevement(get: Get, acheveur: JetDEtendu): Applique {
  const def = garanti(activityById(acheveur.activityId, get().catalogue), acheveur.activityId, 'Activité du Test étendu');
  const ops = def.extended?.acheve;
  const auteur = get().party.find((h) => h.id === acheveur.actorId);
  return ops && auteur ? appliquerLesOpsDeLActivite(get, auteur, def, ops) : [];
}

/** Les lignes du bilan `b` : les cartes. */
function lignesDuBilan(b: NonNullable<ReturnType<typeof bilanDeLEtape>>): string[] {
  return b.carte ? [b.carte.done ? t('tp.mapDone', { dr: b.carte.cible }) : b.carte.echoue ? t('tp.mapFailed') : t('tp.mapProgress', { total: b.carte.total, target: b.carte.cible })] : [];
}

/** Solde le bilan `bilanDeLEtape(depuis)` : les rations, la progression des cartes, et la chaîne de camp insérée.
 *  EDOC 8 l.145, l.161, l.180 ; LDB 09 l.558-560 */
function solderLeBilan(get: Get, set: Set, stages: number, depuis: number): { applique: Applique; insert: BuiltCascadeStep[] } | undefined {
  const bilan = bilanDeLEtape(get(), stages, depuis);
  if (!bilan) return undefined;
  const vivants = get().party.filter((x) => !x.dead && !x.outOfRencontre);
  const rations = bilan.fourrages.flatMap(([id, n]) => donnerLesRations(vivants, n, get().forgerUnId, get().catalogue, { entite: { kind: 'activite', id } }));
  // ACHEVÉ : progression FIGÉE à la cible, `buildStageSteps` n'ouvre plus de jet (F1).
  if (bilan.carte) set({ travelPlan: { ...get().travelPlan!, extendedProgress: bilan.carte.done ? bilan.carte.cible : bilan.carte.echoue ? 0 : bilan.carte.total } }); // CRB 076 l.113
  const acheve = bilan.carte?.acheveur ? appliquerLAchevement(get, bilan.carte.acheveur) : [];
  set({ party: [...get().party] });
  const insert: BuiltCascadeStep[] = [];
  pousseSi(insert, choixDuCamp(get(), bilan.camps, bilan.premierCamp));
  return { applique: [...rations, ...lignesDuBilan(bilan).map((x) => ligneDeTexte(x)), ...acheve], insert };
}

function soinDuCamp(campeur: Combatant, patient: Combatant, soignes: readonly string[], cat: Catalogue): number {
  return cappedHealAmount(patient, 1 + (soignes.includes(patient.id) ? 0 : bonusDe(campeur, 'intelligence', undefined, cat)));
}

/** EDOC 08 l.180 · LDB 09 l.260 · #4158 */
function choixDuCamp(
  s: Jeu & { catalogue: Catalogue },
  camps: readonly Pick<TravelActivityResult, 'actorId' | 'sl'>[],
  index = 0,
  restant?: number,
  soignes: string[] = [],
): BuiltCascadeStep | undefined {
  const resultat = camps[index];
  if (!resultat) return undefined;
  const { actorId, sl } = resultat;
  const campeur = garanti(s.party.find((h) => h.id === actorId), actorId, 'campeur');
  const dr = restant ?? sl;
  const options = [];
  for (const patient of s.party) {
    if (patient.dead || patient.outOfRencontre) continue;
    if (pionsRetirables(patient, 'extenue', false, s.catalogue) > 0) {
      options.push({ key: `extenue:${patient.id}`, label: t('tp.campRemoveFatigue', { name: nomDe(patient) }) });
    }
    const pb = soinDuCamp(campeur, patient, soignes, s.catalogue);
    if (pb > 0) options.push({ key: `guerison:${patient.id}`, label: t('tp.campHeal', { name: nomDe(patient), n: pb }) });
  }
  options.push({ key: 'renoncer', label: t('tp.campPass') });
  return choiceStep({
    id: `camp-${actorId}-${index}-${dr}${suffixeDEtape(s.travelPlan?.stage?.index)}`, kind: 'etapePosteCamp', actorId, icon: 'repos/campement',
    label: t('tp.campChoice', { name: nomDe(campeur), n: dr }),
    options, meta: { indexCamp: index, drDuCamp: dr, soignesAuCamp: soignes },
  });
}

/** Les catégories de Rencontre, une table tirable chacune. EDOC 8 l.186-233 */
const CATEGORIES_DE_RENCONTRE = ['positives', 'fortuites', 'dangereuses'] as const satisfies readonly EncounterCategory[];
const tableDeRencontre = (c: EncounterCategory) => `rencontres-${c}` as const;
/** La catégorie de Codex des rangées de chaque table de Rencontre (`src/data/schemas/defs/rencontres-edoc.ts`). */
const FICHE_DE_RENCONTRE = { positives: 'rencontresPositives', fortuites: 'rencontresFortuites', dangereuses: 'rencontresDangereuses' } as const satisfies Record<EncounterCategory, string>;

/** La rangée de Rencontre tirée ce jour, dernier événement d'une table de Rencontre (`noteEvent`) : la donnée qui cause
 *  les conséquences qu'elle joue. EDOC 08 l.233 */
export function rangeeDeRencontreDuJour(s: Jeu): CodexTarget | undefined {
  const evenements = s.travelPlan?.evenements ?? [];
  for (let k = evenements.length - 1; k >= 0; k--) {
    const categorie = CATEGORIES_DE_RENCONTRE.find((c) => tableDeRencontre(c) === evenements[k].source.table);
    if (categorie) return { category: FICHE_DE_RENCONTRE[categorie], id: evenements[k].source.id };
  }
  return undefined;
}
/** Le ton de l'événement du jour d'une Rencontre, par sa catégorie. EDOC 8 l.186-233 */
const TON_DE_RENCONTRE: Record<EncounterCategory, RecapTone> = { positives: 'reussite', fortuites: 'neutre', dangereuses: 'echec' };

/** EDOC 08 l.182-233 */
const tablesDeRencontres = memoParIdentite((cat: Catalogue) => {
  const tables = new Map<string, TableStepDef>();
  if (!cat['rencontres-edoc.json']) return tables;
  for (const categorie of CATEGORIES_DE_RENCONTRE) {
    const rows = encounterTable(categorie, cat);
    if (!rows.length) continue;
    tables.set(tableDeRencontre(categorie), {
      label: t(ENCOUNTER_KEY[categorie]),
      die: encounterDie(cat),
      rows: rows.map(({ id, min, max, label }) => ({ id, min, max, label })),
      lines: (roll) => [rollEncounter(categorie, roll, cat).label],
    });
  }
  return tables;
});

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Poste SANS Test (Récupérer) : l'issue s'applique d'office, sous l'étape d'affichage qui nomme l'Activité et son
     *  porteur ; aucune rangée de jet. */
    etapePoste: (get, set, step, hero) => {
      const posting = posteDuMeta(step.meta);
      const def = posting && activityById(posting.activityId, get().catalogue);
      if (!posting || !def || !hero) return;
      const cons = applyPoste(get, set, hero, def, posting.freeSkill, step.result ?? null);
      set({ party: [...get().party] });
      return { applique: cons };
    },
    /** Postes AVEC Test = UN pas BATCH (arbitrage user 2026-07-11 : jets INDÉPENDANTS, un par héros posté).
     *  Chaque rangée porte son propre jet influençable (déjà résolu ici) ; sa CONSÉQUENCE est rendue SUR SA
     *  rangée (`part.outcome`, le portrait porte l'attribution — pas de note agrégée à l'étape). `aggregate:
     *  'none'` (ces Tests ne sont pas reliés) : aucun `step.result` agrégé posé/lu (#351). */
    etapePosteEnBande: (get, set, step) => {
      if (!step.participants) return;
      for (const part of step.participants) {
        const posting = posteDuMeta(part.meta);
        const hero = get().party.find((h) => h.id === part.id);
        const def = posting ? activityById(posting.activityId, get().catalogue) : undefined;
        if (!hero || !def || !posting) { part.outcome = []; continue; }
        const applique = applyPoste(get, set, hero, def, posting.freeSkill, part.result ?? null);
        // Conséquence SUR SA rangée (le portrait attribue), puis au journal : une ligne par héros, pas d'agrégat.
        for (const l of denouerLaRangee(part, applique)) get().ecrireAuJournal(l.entree);
      }
      set({ party: [...get().party] });
      return {};
    },
    /** Test de RÉSISTANCE de traversée (l.86/127) : échec → Exténué (op `condition`, patron #338/#340), son fait
     *  et sa ligne SUR SA rangée (le portrait attribue). Succès → aucune note (la rangée ✓ ±DR porte le verdict). */
    resistanceALaMeteo: (get, set, step) => {
      if (!step.participants) return;
      for (const part of step.participants) {
        const hero = get().party.find((h) => h.id === part.id);
        const res = part.result;
        if (!hero || !res || res.success) { part.outcome = []; continue; }
        const op: GameOp = { op: 'condition', id: { id: 'extenue' }, value: 1 }; // EDOC 8 l.86/127
        const applique = applyOps(hero, [op], { idNeuf: get().forgerUnId, rng: battleRng(), auteurId: null, catalogue: get().catalogue });
        for (const l of denouerLaRangee(part, applique)) get().ecrireAuJournal(l.entree);
      }
      set({ party: [...get().party] });
      return {};
    },
    /** EDOC 08 l.161, l.182-233 ; EDOC 09 l.5 */
    etapeBilan: (get, set, step) => {
      const solde = solderLeBilan(get, set, Number(step.meta?.stages ?? 1), 0);
      if (!solde) return;
      const categorie = stageEncounterCategory(get().travelPlan?.stage?.results ?? []);
      pousseSi(solde.insert, categorie && tablesDeRencontres(get().catalogue).has(tableDeRencontre(categorie)) ? tableStep({
        id: `etape-rencontre${suffixeDEtape(get().travelPlan?.stage?.index)}`, kind: 'etapeRencontre', worldOwner: true, icon: 'interface/attention', label: t(ENCOUNTER_KEY[categorie]),
        table: { tableId: tableDeRencontre(categorie) },
        stake: stakeRef('voyage', 'etape-rencontre', undefined, get().catalogue),
      }) : undefined);
      return solde;
    },
    /** EDOC 08 l.195 ; EDOC 09 l.5 */
    etapeBilanSupplementaire: (get, set, step) => solderLeBilan(get, set, Number(step.meta?.stages ?? 1), Number(step.meta?.depuis ?? 0)),
    /** EDOC 08 l.172, l.195 */
    choixDActiviteSupplementaire: (get, _set, step) => {
      if (!step.chosen) return;
      const meta = garanti(step.meta, step.id, 'meta du choix d’Activité supplémentaire');
      const heros = meta.herosDuSupplement as string[];
      const choix = [...(meta.choixDuSupplement as string[]), step.chosen];
      const suivant = choixDActiviteSupplementaire(get(), heros, Number(meta.indexDuSupplement) + 1, choix);
      return { insert: suivant ? [suivant] : bandeSupplementaire(get, heros, choix) };
    },
    etapePosteCamp: (get, set, step, campeur) => {
      if (!campeur || !step.chosen) return;
      const camps = aggregateActivityOutcomes(get().travelPlan?.stage?.results ?? []).aRepartir.campCare ?? [];
      const index = Number(step.meta?.indexCamp);
      const dr = Number(step.meta?.drDuCamp);
      const soignes = step.meta?.soignesAuCamp as string[];
      const insert: BuiltCascadeStep[] = [];
      if (step.chosen === 'renoncer') {
        pousseSi(insert, choixDuCamp(get(), camps, index + 1));
        return { applique: [ligneDeTexte(t('tp.campForfeit', { name: nomDe(campeur), n: dr }))], insert };
      }
      const separateur = step.chosen.indexOf(':');
      const usage = step.chosen.slice(0, separateur);
      const patientId = step.chosen.slice(separateur + 1);
      const patient = garanti(get().party.find((h) => h.id === patientId), patientId, 'patient du camp');
      const lignes: Applique = [];
      if (usage === 'extenue') {
        lignes.push(ligneDeTexte(t('tp.campCare', { name: nomDe(patient), n: 1 })));
        removeCondition(patient, 'extenue', 1, lignes, get().catalogue);
        const plan = get().travelPlan;
        // EDOC 08 l.176
        if (plan?.stage && !plan.stage.relevesDuCamp.includes(patientId)) set({ travelPlan: { ...plan, stage: { ...plan.stage, relevesDuCamp: [...plan.stage.relevesDuCamp, patientId] } } });
      } else applyHealWounds(patient, soinDuCamp(campeur, patient, soignes, get().catalogue), lignes, {}, get().catalogue);
      set({ party: [...get().party] });
      const patientsSoignes = usage === 'guerison' && !soignes.includes(patientId) ? [...soignes, patientId] : soignes;
      const prochainChoix = dr > 1
        ? choixDuCamp(get(), camps, index, dr - 1, patientsSoignes)
        : choixDuCamp(get(), camps, index + 1);
      pousseSi(insert, prochainChoix);
      return { applique: lignes, insert };
    },
    /** EDOC 08 l.27 ; Lustria 83 l.17 */
    etapeOrientation: (get, set) => {
      const plan = garanti(get().travelPlan, 'etapeOrientation', 'trajet en cours');
      const { orientation } = profilDeVoyageDeLaRoute(get().worldMap, plan.routeId, get().catalogue);
      return { applique: jouerLeFlowDuVoyage(get, set, garanti(orientation, plan.routeId, 'Test au départ du profil de voyage'), t('step.stageOrientation')) };
    },
    /** EDOC 08 l.182-233 */
    etapeRencontre: (get, set, step) => {
      const tiree = step.table?.result;
      const categorie = CATEGORIES_DE_RENCONTRE.find((c) => tableDeRencontre(c) === step.table?.tableId);
      const entree = tiree && categorie && encounterTable(categorie, get().catalogue).find((e) => e.id === tiree.id);
      if (!tiree || !categorie || !entree) return;
      const evenement = noteEvent(get, set, { source: { table: tableDeRencontre(categorie), id: entree.id }, title: entree.label, text: entree.desc, jet: { naturel: tiree.roll, effectif: tiree.die }, tone: TON_DE_RENCONTRE[categorie] });
      const j = jouerLeFlowDuVoyage(get, set, entree.consequence, entree.label, evenement);
      if (entree.stageOutcome === 'fullRecovery') {
        for (const h of get().party.filter((x) => !x.dead)) {
          const sortie: Applique = [];
          if (h.wounds.current < h.wounds.max) applyHealWounds(h, h.wounds.max - h.wounds.current, sortie, { wake: false }, get().catalogue);
          const ex = pionsDExtenue(h);
          if (ex > 0) removeCondition(h, 'extenue', ex, sortie, get().catalogue);
          j.push(...sortie);
        }
        set({ party: [...get().party] });
        j.push(ligneDeTexte(t('tp.calmTravel')));
      }
      return { applique: j };
    },
    /** Un Test d'EXPOSITION de fin d'Étape (l.73) : échec → escalade cumulative de froid (l.415), rhume
     *  CONTRACTÉ en saison froide ou PROLONGÉ (`coldExposureChill`). Protection magique = ignorée d'office.
     *  Le RANG d'échec se déduit des effets de froid DÉJÀ PERSISTÉS (activeEffects `exposition-froid`,
     *  seule mémoire du cumul inter-Étapes) par `exposureFailureRank`. */
    etapeExposition: (get, _set, step, hero) => {
      if (!hero || !step.result) return;
      const weatherLabel = String(step.meta?.weatherLabel ?? '');
      if (step.meta?.warded) return { applique: [ligneDeTexte(t('eff.meteoConjuree', { name: nomDe(hero), what: t('eff.protectionDuFroid') }))] };
      // Le jet est DÉJÀ affiché par la rangée de l'étape (CascadeModal) — pas de re-print (#295 Lot 5) ;
      // succès sans effet (rien à ajouter) → aucune conséquence.
      if (step.result.success) return { applique: [] };
      const j: EntreeDuJournal[] = [ligneDeTexte(t('tp.exposureLine', { name: nomDe(hero), weather: weatherLabel }))];
      const prior = (hero.activeEffects ?? []).filter((e) => e.effectId === 'exposition-froid').length;
      j.push(...applyExposureFailure(hero, exposureFailureRank(prior), battleRng()).log);
      if (regle('voyage-attraper-froid', get().catalogue)) j.push(...coldExposureChill(hero, !!step.meta?.coldSeason, get().catalogue));
      return { applique: j };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDeRencontres],
} satisfies FragmentDeTables;
