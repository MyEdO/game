/**
 * Accès typé à NOTRE base de jeu — APP-OWNED et ÉDITABLE (éditeur de données DEV in-app,
 * écran 'dataEditor'). Les *.json de ce dossier sont la SOURCE CANONIQUE app-owned, curée à la main :
 * aucune migration ne les régénère.
 */
import type { PlayerText } from '../i18n/playerText';
import { type Id, type RefASpecialisation } from './schemas/grammaire/ref';
import * as objetsSousCatalogue from './schemas/catalogue/objets';
import { cibleCodex } from './schemas/catalogue/references';
import type { BrancheDeDotation } from './schemas/catalogue/objets';
import type { Somme, TrappingRef } from './schemas/grammaire/reference';
import type { IdsParEspace } from './schemas/_ids.generated';
// Types de la SCÈNE, en TYPE seul (aucun cycle runtime) : les semences d'une scène neuve portent
// EXACTEMENT les types des champs qu'elles alimentent — les redéclarer ici en ferait une seconde vérité.
import type { z } from 'zod';
import type { authoredStakeSchema } from './schemas/grammaire/mecanique/tests';
import type { EffectSource } from '../engine/types';
import { type RangeeDe } from './schemas/rangees';
import { type DeDeTable } from '../engine/tables';
import { type Catalogue } from './schemas/catalogue/catalogue';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import {
  derivedStake as enjeuDeriveSousCatalogue, enjeuParleSousCatalogue, porteurDEnjeu, stakeRef as enjeuSousCatalogue,
  type CatalogStake, type DerivedStake,
} from './schemas/catalogue/enjeuDeCascade';
import {
  advancementLabel as advancementLabelSousCatalogue,
  choixLabel as choixLabelSousCatalogue,
  qualityRefLabel as qualityRefLabelSousCatalogue,
  libelleDeLaCible as libelleDeLaCibleSousCatalogue,
  testSkillLabel as testSkillLabelSousCatalogue,
  trappingRefLabel as trappingRefLabelSousCatalogue,
  type AdvancementRef,
  type TestDeclare,
} from './schemas/catalogue/libelles';
import {
  enjeuParle,
  categorieDeLEntreeDeLEnjeu,
  estDansLePool,
  texteDeLEnjeu,
  interpolerLEnjeu,
  type StakeDataset,
  type StakeKey,
} from './schemas/catalogue/enjeux';
import type * as stakesDef from './schemas/defs/regles/stakes';
import type * as activitiesDef from './schemas/defs/regles/activities';
import { datasetDe, type DatasetDe, type EntreeDe } from './schemas/datasets';
import * as carrieresSousCatalogue from './schemas/catalogue/carrieresAleatoires';
import * as creationSousCatalogue from './schemas/catalogue/creation';
import type * as tableDesCarrieresAleatoires from './schemas/defs/personnages/carrieres-aleatoires';
import type * as tableauDesRacesAleatoires from './schemas/defs/personnages/especes-aleatoires';
import type * as tableauDeLaNatureDeMutation from './schemas/defs/sante/mutation-nature';
import especesAleatoiresJson from './especes-aleatoires.json';
import mutationNatureJson from './mutation-nature.json';
import grappleJson from './grapple.json';
import type * as grappleDef from './schemas/defs/combat/grapple';
import waterExposureJson from './water-exposure.json';
import stakesJson from './stakes.json';
import activitiesStakeJson from './activities.json';
import actionsJson from './actions.json';
import type * as actionsDef from './schemas/defs/combat/actions';
import { CharKey } from '../engine/types';
import type * as waterExposureDef from './schemas/defs/voyage/water-exposure';
import type { SpeciesData } from './collections';
import { refLabel } from './recherche';
export {
  accords,
  affairesDeVille,
  airNavigation,
  allAxes,
  artefacts,
  astres,
  type AxisData,
  bandesDe,
  books,
  buildings,
  calendarIntercalary,
  calendarMonths,
  calendarPhases,
  calendarWeekdays,
  caracDuSigle,
  type CareerData,
  type CareerLevelData,
  careerLevels,
  careers,
  carrieresAleatoires,
  celestialHouses,
  charAbr,
  characteristics,
  type ClassData,
  classes,
  contacts,
  contrebande,
  creatures,
  creatureTemplates,
  crewMorale,
  type CrewRoleData,
  crewRoles,
  crewTestTypes,
  critiquesDeCoque,
  croissances,
  defautsDeCompilation,
  details,
  diseaseLabel,
  disponibilite,
  type DoctrineData,
  doctrines,
  type DomainData,
  domains,
  emplacementsDesPiecesDuCatalogue,
  type EtatData,
  etats,
  fabricationAtouts,
  factions,
  findBookById,
  findCoiffureById,
  findCouleurById,
  findCrewRoleById,
  findCrewTestTypeById,
  findDiseaseById,
  findDomainById,
  findEnsembleParHabille,
  findMerchantArchetypeById,
  findMutationById,
  findNavalPortById,
  findNavalTrait,
  findPieceById,
  findPresetDePersonnageById,
  findPropById,
  findPropMaterialById,
  findSeaShantyById,
  findStation,
  findStructureById,
  findSymptomById,
  findTeinteById,
  findTeteById,
  findTraitById,
  findTrappingEnVente,
  findVehicleById,
  gabarits,
  gardeRobe,
  generateurs,
  gods,
  type GroupeDArme,
  groups,
  jauges,
  type KitDeToit,
  landCargo,
  lieuxServices,
  lightLevels,
  lightTones,
  type LigneDeGardeRobe,
  lisieres,
  localisationsDeCoque,
  locations,
  maladies,
  type ManeuverDef,
  type ManeuverMeasure,
  maneuvers,
  massBattleHazards,
  massBattleHazardsDie,
  massBattleMightModifiers,
  massBattlePowerEstimate,
  massBattleStructures,
  massBattleTravaux,
  materials,
  matieresCouvrantes,
  matieresDe,
  MERCHANT_ARCHETYPES,
  methodesDIntrigue,
  milieux,
  modelesDeBatiment,
  motivations,
  mutations,
  mutationTables,
  NAVAL_TRAITS,
  navalPorts,
  offertASonEdition,
  optionsDeCreation,
  oups,
  ouvertParSaRegle,
  piecesDeLObjet,
  planDeBestiaire,
  type PlanDeCarriere,
  plansDeCarriere,
  precipitations,
  type PregenDef,
  pregens,
  presetsDePersonnage,
  profilsDeVoyage,
  props,
  propulsions,
  type PsychologyData,
  qualities,
  raceAppearance,
  races,
  recolte,
  refEstVolumique,
  type RegleData,
  regles,
  rendus,
  reseauRoutier,
  riverNavigation,
  seaCargo,
  type SeaCargoData,
  seaNavigation,
  seaPerils,
  seaShanties,
  seasonLabel,
  semencesDeScene,
  shipConstruction,
  type ShipSize,
  siegeEngines,
  type SkillData,
  skills,
  sortesDAmbition,
  type SpecEntry,
  specEntryId,
  species,
  type SpeciesData,
  type SpellData,
  spells,
  starDie,
  stars,
  starSubDie,
  type StationData,
  stations,
  type StructureAppearanceDef,
  structureAppearances,
  structures,
  SYMPTOM_SEVERITIES,
  symptomLabel,
  symptoms,
  tableauDesCheveux,
  tableauDesYeux,
  tableDeTalents,
  tablesDeCoque,
  tablesDeLocalisation,
  type TalentData,
  talents,
  talentsAleatoires,
  TAVERN_GAMES,
  terrains,
  terrainsDElection,
  type TraitData,
  traitIdByLabel,
  traits,
  trappingsEffectifs,
  trappingsEnVente,
  trappingsInstanciables,
  vehicles,
  vents,
  visibilites,
  voiesDeDeplacement,
  weaponGroups,
  weather,
  weatherConditions,
  weatherPhysicalTestChars,
  weatherTemperatures,
} from './collections';
export {
  armesChoisissables,
  blessingsOf,
  type BreathTypeData,
  breathTypes,
  byId,
  careerLabelFor,
  careersForSpecies,
  cargaisonsAleatoires,
  chaosSpellsOf,
  choixDeLaFeuilleDId,
  choixDeLaSpec,
  conditionIds,
  conditionLabel,
  creatureSemee,
  cultIds,
  damageTypes,
  entryKey,
  especesCrb,
  etatsDObjet,
  findById,
  findCareerById,
  findConditionById,
  findCreatureById,
  findFicheDeVehicule,
  findGodById,
  findGroupById,
  findManeuverById,
  findPsychologyById,
  findQualityById,
  findSpeciesById,
  findSpellById,
  findTalentById,
  findWeaponGroupById,
  groupesLabel,
  groupLabel,
  levelsForCareer,
  miraclesOf,
  navireSeme,
  objetSeme,
  porteurDeLaManoeuvre,
  profilsStandard,
  psychologies,
  psychologyLabel,
  qualityIdByLabel,
  refLabel,
  skillIdByLabel,
  skillRefLabel,
  SPEC_SOURCES,
  specCatalogOf,
  specDeRefByLabel,
  specIdByLabel,
  specLabel,
  specPoolOf,
  structureCriticalsLabel,
  tablesDeSites,
  taillesDeLaRace,
  talentIdByLabel,
  talentRefLabel,
  trappingDesObjetsPuisDuCatalogue,
  type TypeResolu,
  vehiculeSeme,
} from './recherche';

export { catalogueDesEngins, trappings, apparences, findSiegeEngineById, findTrappingById } from './apparencesObjets';

/** La donnée de l'Empoignade : `init` à la touche déclarée, `win` par issue du Test gagné, jouée avec `ctx.issue` au DR par
 *  l'étape `issueDEmpoignade`. LDB 14 l.157-167 */
export const GRAPPLE = datasetDe<typeof grappleDef>(grappleJson);

/** Tables d'exposition hydrique (MSRC 54 l.5-55), lues par `engine/waterExposure.ts`. */
export type WaterExposureData = DatasetDe<typeof waterExposureDef>;
/** Un modificateur d'exposition hydrique (MSRC 54 l.5, l.15-39). */
export type WaterExposureModifier = WaterExposureData['modificateurs'][number];
/** Mode d'exposition hydrique (MSRC 53 l.5, MSRC 54 l.29). */
export type WaterExposureMode = WaterExposureModifier['appliesTo'][number];
export const WATER_EXPOSURE = datasetDe<typeof waterExposureDef>(waterExposureJson);

/** ENJEUX des jets de cascade (#1117, collection #1681) — cf. `schemas/defs/regles/stakes.ts`. */
export const STAKES = datasetDe<typeof stakesDef>(stakesJson);
/** Ids des enjeux d'une cascade : l'union GÉNÉRÉE des ids de l'espace de la cascade (`scripts/gen-espaces.mts`),
 *  l'argument de sa porte typée. */
export type NightStakeId = IdsParEspace['stakes.json?cascade=nuit'];
export type VoyageStakeId = IdsParEspace['stakes.json?cascade=voyage'];
export type FlowStakeId = IdsParEspace['stakes.json?cascade=flux'];
export type CombatStakeId = IdsParEspace['stakes.json?cascade=combat'];

/** ENJEU d'une ACTIVITÉ (#1117 L3) — porté par l'ENTITÉ elle-même (`activities.json`), pas par un
 *  fichier d'enjeux tiers : une Activité EST déjà une entrée Codex éditable qui porte sa règle en
 *  `desc` verbatim. Le catalogue au type de son schéma. */
export const ACTIVITIES = datasetDe<typeof activitiesDef>(activitiesStakeJson);

/** REGISTRE DES ACTIONS de combat (`actions.json`, spec HUD « Zone 12 ») : une entrée = un acte
 *  offert au joueur, avec son identité STABLE, son affichage, sa règle Codex, son coût et les IDS
 *  de code qui l'exécutent. Le CODE derrière ces ids vit dans `src/noyau/actionRegistry.ts` —
 *  `src/data` n'en dépend jamais. */
export type ActionDef = EntreeDe<typeof actionsDef>;
export const ACTIONS = datasetDe<typeof actionsDef>(actionsJson);
/** Id d'une action du registre : l'union GÉNÉRÉE des ids de `actions.json` (`scripts/gen-espaces.mts`). */
export type ActionId = IdsParEspace['actions.json'];
/** Action par id STABLE (jamais par libellé). */
export const findActionById = (id: string): ActionDef | undefined => ACTIONS.find((a) => a.id === id);

/** RÉFÉRENCE d'enjeu vers un DATASET, forme du MOTEUR : la clé de la donnée + les valeurs CALCULÉES par le flux
 *  pour ses trous. Un document n'en écrit que la clé (`catalogStakeSchema`, `grammaire/mecanique/tests.ts`). Seule
 *  forme ouverte au MOTEUR — un littéral de texte au call-site n'y compile pas (arbitrage Z5 appliqué à la zone
 *  d'enjeu), les producteurs passent par la porte fail-closed `stakeRef`, sous ses signatures typées par famille
 *  (`combatStakeRef`, `flowStakeRef`, `nightStakeRef`, `voyageStakeRef`, `activityStakeRef`). */
export type { CatalogStake, DerivedStake } from './schemas/catalogue/enjeuDeCascade';

/** ENJEU AUTHORÉ par un DOCUMENT DE CONTENU (Flow d'une scène/campagne), la sortie d'`authoredStakeSchema` —
 *  arbitrage user 2026-08-12 (#1262) : « l'enjeu d'un Flow authoré s'AUTHORE DANS LA SCÈNE — champ stake dans
 *  l'éditeur de Flow, comme le reste du contenu de campagne ». Son enjeu voyage avec le document (JSON
 *  portable), il ne pointe aucun dataset app-owned.
 *
 *  RÉSERVÉ au contenu : `src/noyau`/`src/engine` n'en écrivent aucun (`murs/jet-declare`). Aucun foyer de règle : le
 *  document ne renvoie à aucune fiche Codex. */
export type AuthoredStake = z.output<typeof authoredStakeSchema>;

/** ENJEU d'une entrée de jet (étape de cascade, pending, `FlowTest`) : réf de dataset, texte authoré
 *  par le document, OU dérivé de l'entité porteuse. Les trois passent par la MÊME porte de résolution
 *  (`resolveStake`) — une surface n'en connaît toujours qu'une. */
export type StakeRef = CatalogStake | AuthoredStake | DerivedStake;

/** ENJEU RÉSOLU rendu par la surface : le texte de la donnée (trous remplis) + la fiche de règle
 *  DÉRIVÉE de la même entrée — le producteur ne nomme ni l'un ni l'autre.
 *  `text` ABSENT = l'entrée ne porte pas de gabarit (son issue se lit en chips d'ops, #1117) : la
 *  surface ne rend PAS de phrase, le foyer de règle reste servi. */
export interface ResolvedStake {
  text?: string;
  rule?: { category: string; id: string };
}

export { cibleCodex } from './schemas/catalogue/references';

/** Fiche de l'ENTRÉE jouée par un `kind` — TABLE DES PORTES vers le foyer de la règle (`categorieDeLEntreeDeLEnjeu`).
 *  (a) DÉCLARATIVE : l'enjeu `kind` de `stakes.json` déclare `entryCategory`, la même à chaque tirage — porte par
 *      défaut, elle PRIME sur les suivantes.
 *  (b) DYNAMIQUE BORNÉE : le producteur fournit `key.entryCategory`, valide seulement si la catégorie
 *      a un pool (`categorieAPool`) — pour un `kind` jouant sur N catégories connues au tirage
 *      (les Critiques par localisation).
 *  (c) PAR LA SOURCE : le dataset pose `entryFromSource: true` (schéma `defs/regles/stakes.ts`),
 *      qui déclare que la catégorie ne se connaît qu'au RUNTIME — le producteur la tire de
 *      `ActiveEffect.source` (`CATEGORY_BY_SOURCE_KIND`) et la verse par la porte (b) ; le kind
 *      `agir-malgre-effet` en vit (un même gate est exigé par un objet, un Talent, une maladie…).
 *      CRITÈRE : `entryFromSource` ne se déclare que si la catégorie est irréductiblement dynamique
 *      (le même `kind` sert N natures de source) — si une déclaration statique peut la dire, c'est
 *      (a) ou (b).
 *  Une catégorie déclarée sans pool est refusée au parse de `stakes.json` (`schemas/defs/regles/stakes.ts`).
 *  `undefined` si la clé ne nomme pas d'entrée, si le `kind` n'a pas de catégorie d'entrées, ou si l'id est inconnu
 *  (repli DÉCLARÉ sur la fiche du `kind`). */
function entryRule(key: StakeKey): { category: string; id: string } | undefined {
  const cat = catalogueDuProcessus();
  const category = key.entryId === undefined ? undefined : categorieDeLEntreeDeLEnjeu(key, cat);
  return category !== undefined && estDansLePool(category, key.entryId!, cat) ? { category, id: key.entryId! } : undefined;
}

/** L'entrée d'enjeu de la clé : son texte (`texteDeLEnjeu`) et le foyer de sa règle. */
function stakeEntry(key: StakeKey): { text?: string; rule?: { category: string; id: string } } | undefined {
  const lu = texteDeLEnjeu(key, catalogueDuProcessus());
  if (!lu) return undefined;
  const text = lu.texte !== undefined ? { text: lu.texte } : {};
  // MÉTÉO : la condition `key.kind` est le foyer de la règle.
  if (key.dataset === 'meteo') return { ...text, rule: { category: 'weatherConditions', id: key.kind } };
  // RÉCUPÉRATION d'un État : l'État `key.kind` est le foyer de la règle.
  if (key.dataset === 'etat') return { ...text, rule: { category: 'etats', id: key.kind } };
  if (key.dataset === 'activite') {
    // ACTIVITÉS : le FOYER par DÉFAUT est l'Activité ELLE-MÊME (catégorie Codex `activities`, où vit sa `desc`
    // verbatim) — une fiche `regles.json` doublon serait le péché de l'amendement A. Une entrée peut NOMMER un autre
    // foyer (`rule`) quand la règle vit ailleurs (Augure → la table des Symboles).
    return { ...text, rule: lu.foyer ? cibleCodex(lu.foyer) : { category: 'activities', id: key.kind } };
  }
  // CASCADES (`stakes.json`) : la fiche de l'ENTRÉE jouée PRIME sur celle du `kind` (une étape « Blessé » renvoie au
  // symptôme Blessé, pas à l'intro du chapitre des maladies ; la maladie contractée, la manœuvre subie, la chanson
  // chantée) ; à défaut, le foyer que l'entrée déclare. Entrée SANS gabarit : le foyer voyage seul.
  const rule = entryRule(key) ?? (lu.foyer ? cibleCodex(lu.foyer) : undefined);
  return { ...text, ...(rule ? { rule } : {}) };
}

/** RÉFÉRENCE d'enjeu — l'UNIQUE constructeur : la clé se valide À LA CONSTRUCTION (fail-closed au plus
 *  tôt : une étape qui LANCE et dont l'enjeu n'existe pas ne se construit pas). `entryId` = l'ENTRÉE
 *  JOUÉE quand l'étape en nomme une (le symptôme, la maladie contractée, la manœuvre subie, la chanson
 *  chantée) : le renvoi descend alors à SA fiche ; un id inconnu replie sur le foyer de la clé (déclaré,
 *  jamais silencieux). `entryCategory` = la catégorie FOURNIE par le producteur, pour les clés dont le
 *  dataset ne peut pas la déclarer (`entryFromSource` : l'entité source d'un effet peut être de
 *  n'importe quelle nature). */
function stakeRef<D extends StakeDataset>(
  dataset: D,
  kind: string,
  opts?: { entryId?: string; entryCategory?: string; values?: Record<string, string | number> },
): CatalogStake & { key: { dataset: D } } {
  return enjeuSousCatalogue(dataset, kind, opts, catalogueDuProcessus());
}

/** Enjeu d'une étape de cascade de VOYAGE (`stakeRef`) : les valeurs remplissent les trous du gabarit. */
export function voyageStakeRef(id: VoyageStakeId, values?: Record<string, string | number>): CatalogStake {
  return stakeRef('voyage', id, { values });
}

/** Enjeu d'une étape de cascade de COMBAT (#1117 L2, `stakeRef`) : `entryId`/`entryCategory` viennent du
 *  `meta` de l'étape ou de la source de l'effet. */
export function combatStakeRef(
  id: CombatStakeId,
  opts?: { entryId?: string; entryCategory?: string; values?: Record<string, string | number> },
): CatalogStake {
  return stakeRef('combat', id, opts);
}

/** Enjeu d'une étape de NUIT (`stakeRef`) : le TYPE ferme l'id (`NightStakeId`, généré) en PREMIER
 *  rideau, le throw est le second. `entryId` = le symptôme joué par une étape de maladie. */
export function nightStakeRef(id: NightStakeId, entryId?: string): CatalogStake {
  return stakeRef('nuit', id, { entryId });
}

/** L'Activité a-t-elle son enjeu authoré ? PRÉDICAT de la MÊME porte que `activityStakeRef` — pour
 *  les surfaces qui rendent un catalogue MIXTE (le volet d'Activité sert aussi celles SANS Test, qui
 *  n'ont rien à mettre en jeu) sans connaître le stock ni rattraper un throw. */
export function hasActivityStake(activityId: string): boolean {
  return !!stakeEntry({ dataset: 'activite', kind: activityId });
}

/** Enjeu d'une ACTIVITÉ (#1117 L3, `stakeRef`) : le renvoi vise le foyer déclaré, à défaut la fiche
 *  Codex de l'Activité elle-même. */
export function activityStakeRef(activityId: string): CatalogStake {
  return stakeRef('activite', activityId);
}

/** Enjeu d'une MODALE MONO (#1117 L1b, `stakeRef`) : le TYPE ferme l'id (`FlowStakeId`, généré) en
 *  PREMIER rideau, le throw est le second. `entryId` = la chanson chantée, le type de Test d'équipage.
 *  Sans `values`, l'enjeu a la forme qu'un document saisit (`catalogStakeSchema`) : un Effet en pose un
 *  par défaut sans recopier sa clé. */
export function flowStakeRef(id: FlowStakeId, opts?: { entryId?: string }): CatalogStake & { key: { dataset: 'flux' }; values?: never };
export function flowStakeRef(id: FlowStakeId, opts: { entryId?: string; values: Record<string, string | number> }): CatalogStake;
export function flowStakeRef(
  id: FlowStakeId,
  opts?: { entryId?: string; values?: Record<string, string | number> },
): CatalogStake & { key: { dataset: 'flux' } } {
  return stakeRef('flux', id, opts);
}

/** PORTE de l'enjeu DÉRIVÉ du porteur (#1262 V2 L6d) — la troisième provenance, à côté du dataset
 *  (`combatStakeRef`…) et du document (`AuthoredStake`). Seuls les IDS entrent dans la référence. */
export function derivedStake(from: EffectSource): DerivedStake {
  return enjeuDeriveSousCatalogue(from, catalogueDuProcessus());
}

/** L'enjeu PARLE-t-il ? PRÉDICAT partagé par le RÉSOLVEUR (qui jette sinon) et par le VALIDATEUR de
 *  scène (qui refuse le document) — une seule définition de « utilisable », sans quoi l'authoring
 *  déclarerait bon ce que le runtime refuse. Un enjeu authoré BLANC ne dit rien : un document portable
 *  peut être édité hors de l'app (JSON à la main, outil tiers), et `'   '` y passerait la présence.
 *  Une réf de dataset parle par construction (ses portes sont fail-closed à la construction) ; un
 *  enjeu DÉRIVÉ parle si son entité porteuse a toujours sa fiche. PUR. */
export function stakeSpeaks(stake: StakeRef | undefined): boolean {
  if (stake && 'from' in stake) return enjeuParleSousCatalogue(stake, catalogueDuProcessus());
  return enjeuParle(stake);
}

/** RÉSOLVEUR UNIQUE d'enjeu (#1117) — la seule porte qui transforme une `StakeRef` en texte affichable.
 *  FAIL-CLOSED aux DEUX bouts : une clé sans entrée JETTE (une surface qui demande son enjeu et n'en
 *  reçoit AUCUN en silence, c'est l'étape muette qu'on a supprimée), et un trou sans valeur JETTE
 *  aussi (un « {driftKm} » affiché tel quel serait un texte cassé rendu au joueur).
 *  Une entrée SANS gabarit rend un enjeu sans `text` : ce n'est pas un silence — son issue est dite
 *  par les chips d'ops du jet, et son foyer de règle reste rendu.
 *  ENJEU AUTHORÉ (`AuthoredStake`, Flow d'un document de scène) : le document EST la source, il n'y a
 *  ni entrée à chercher ni trou à remplir — le texte sort tel qu'authoré, sans foyer de règle.
 *  ENJEU DÉRIVÉ (`DerivedStake`) : l'entité porteuse EST ce qui se joue — son LIBELLÉ est résolu ICI
 *  (l'étape ne porte que des ids) et sa fiche est le foyer de règle. La porte reste UNIQUE : la
 *  surface ne connaît toujours que `resolveStake`. */
export function resolveStake(ref: StakeRef): ResolvedStake {
  if ('from' in ref) {
    const found = porteurDEnjeu(ref.from, catalogueDuProcessus());
    if (!found) throw new Error(`resolveStake(dérivé '${ref.from.kind}/${ref.from.id}') : entité porteuse introuvable — une surface qui LANCE dit ce qu'elle met en jeu`);
    return { text: `Ce qui se joue : ${found.label}.`, rule: regleDeLEnjeu(ref) };
  }
  if ('authored' in ref) {
    if (!stakeSpeaks(ref)) throw new Error('resolveStake(authoré) : enjeu vide — un Flow qui LANCE dit ce qu\'il met en jeu');
    return { text: ref.authored };
  }
  const entry = stakeEntry(ref.key);
  if (!entry) {
    throw new Error(`resolveStake('${ref.key.dataset}/${ref.key.kind}') : aucune entrée d'enjeu — une surface qui LANCE dit ce qu'elle met en jeu`);
  }
  const text = interpolerLEnjeu(ref, entry.text);
  return { ...(text ? { text } : {}), ...(entry.rule ? { rule: entry.rule } : {}) };
}

/** La fiche de règle de l'enjeu `ref`, sans son texte : le foyer de l'entrée d'un dataset, la fiche de l'entité porteuse
 *  d'un enjeu dérivé ; aucune pour un enjeu authoré. Celle que `resolveStake` sert. */
export function regleDeLEnjeu(ref: StakeRef): ResolvedStake['rule'] {
  if ('authored' in ref) return undefined;
  if (!('from' in ref)) return stakeEntry(ref.key)?.rule;
  const found = porteurDEnjeu(ref.from, catalogueDuProcessus());
  return found?.fiche;
}
export type { SpecsSource } from './schemas/grammaire/valeurs/sources';
export type { ItemCapabilities, TrappingData, TrappingTypeId } from './schemas/trappings.types';

export type { CreatureData } from './schemas/creatures.types';
/** Tables d'EFFETS référençables (`tables.json`, tirées par l'op `rollTable` variante `table: { id }`) —
 *  chargement et recherche par id dans `data/effectTables.ts`, depuis le schéma du dataset. */
export { effectTables, findEffectTableById, rangeesNommees } from './effectTables';
export type { PropData } from './schemas/props.types';
/** LDB 05 l.210-214 ; MDG 39 l.9 */
export function tableDeCarrieres(colonne: string | undefined, avecPortion: boolean): { die: DeDeTable; entries: RangeeDe<typeof tableDesCarrieresAleatoires>[] } {
  return carrieresSousCatalogue.tableDeCarrieres(colonne, avecPortion, catalogueDuProcessus());
}
/** ADE I 40 l.9-23 ; Middenheim 54 l.11 ; AA 24 l.23-28 ; VDM 14 l.11 */
export function substitutionsDe(tiree: string, sp: SpeciesData): string[] {
  return carrieresSousCatalogue.substitutionsDe(tiree, sp, catalogueDuProcessus());
}
/** AA 10 l.5-24 ; VDM 14 l.17-31 */
export function varianteDe(tiree: string, sp: SpeciesData) {
  return carrieresSousCatalogue.varianteDe(tiree, sp, catalogueDuProcessus());
}
/** AA 10 l.5-9 ; VDM 14 l.17-19 ; ADE I 40 l.9-23 */
export function offreDuJet(sp: SpeciesData, jet: { id: string; second?: { id: string } }): string[] {
  return carrieresSousCatalogue.offreDuJet(sp, jet, catalogueDuProcessus());
}
/** Les documents du Tableau des Races aléatoires, un par table imprimée (LDB 04 l.93-101 ; NADJ 50 l.11-20 ;
 *  ADE II 08 l.11-20), chaque rangée l'espèce nominale de sa race — app-owned éditable au Codex (`setDataset`),
 *  même référence. */
export const especesAleatoires = datasetDe<typeof tableauDesRacesAleatoires>(especesAleatoiresJson);
/** La seule table du Tableau des Races aléatoires dont les races des rangées égalent `races`, lue à l'appel. */
export function tableDesRacesAleatoires(races: ReadonlySet<string>): (typeof especesAleatoires)[number] {
  return creationSousCatalogue.tableDesRacesAleatoires(races, catalogueDuProcessus());
}
/** Les documents du tableau corps ou esprit de la mutation, un par race (LDB 19 l.76-81 ; ADE II 08 l.71-76 ;
 *  NADJ 53 l.5) — app-owned éditable au Codex (`setDataset`), même référence ; chaque rangée tire l'une des deux
 *  natures (`affinerDataset` de `schemas/defs/sante/mutation-nature.ts`). */
export const mutationNature = datasetDe<typeof tableauDeLaNatureDeMutation>(mutationNatureJson);
export type { PorteurDeSexe } from './schemas/catalogue/libelles';
export type { SkillRef } from './schemas/catalogue/refFormatLivre';
export type { SkillRefDesignee } from './schemas/defs-scenes/communs';
export { isNamed } from './schemas/catalogue/porteurs';
export { groupeDeLArme } from './schemas/catalogue/objets';

/** Référence à une Possession : par `id` du catalogue (+ quantité éventuelle), texte NARRATIF hors
 *  catalogue (statblocs de créature : « collection d'alcool sans pareille »), dotation de POSSESSION
 *  (`DotationDePossession`, véhicule, bête ou engin de siège — SOCLE POSSESSIONS #615/#617 §9, jamais un objet de sac),
 *  résolue DIRECTEMENT par son `type`, jamais par le foyer trappings — OU somme d'argent (`Somme`) —
 *  OU mention par nature (`DotationDeMention`) — OU « 1 parmi »
 *  (`{ pick: 1, of }`, RÉCURSIF, EN MIROIR d'`AdvancementRef`), dont une option peut être un lot d'objets ou de
 *  possessions dotés ensemble (`LotDeDotation`) — OU joker d'arme (`JokerDArme`), de tout le catalogue ou d'un Groupe
 *  d'armes, son Atout au choix compris. `pick`/`wildcard` sont des EMPLACEMENTS, résolus par
 *  `resolveTrappingChoices` (`src/engine/trappingChoices.ts`) avant matérialisation ; non tranchés, ils
 *  restent tels quels et ne produisent aucun objet.
 *  Une ref `{id}` peut aussi porter des Atouts d'objet ATTACHÉS (`qualities`, ex. Fabrication LDB
 *  ch.60 « Solide »/« Raffiné »/« Léger »/« Pratique ») ou un EMPLACEMENT « Atouts au choix »
 *  (`qualityChoice`, sa classe de qualité, LDB 60 l.7 ; LDB 60 l.11) — résolu par `resolveTrappingChoices` en `qualities`
 *  (#657 Lot 1, moteur fondation — matérialisé par `inventaireDesDotations`, `src/engine/items/armesDuPorteur.ts`). Annotation de
 *  `trappingRefSchema` (`schemas/grammaire/reference.ts`). */
export type { Somme, TrappingRef };
export { estMention } from './schemas/catalogue/objets';
export type { BrancheDeDotation } from './schemas/catalogue/objets';

export { dataLabel } from './schemas/dataLabel';
export { specEntryLabel, type AdvancementRef } from './schemas/catalogue/libelles';
/** Le nom que montre l'affichage pour la cible `ref` (`libelles.ts`), sous le catalogue du processus. */
export const libelleDeLaCible = (ref: Parameters<typeof libelleDeLaCibleSousCatalogue>[0]): PlayerText => libelleDeLaCibleSousCatalogue(ref, catalogueDuProcessus());
export { qualityInstance } from './schemas/catalogue/objets';

export function idDObjet(v: string | undefined, cat: Catalogue = catalogueDuProcessus()): Id<'trapping'> | undefined {
  return objetsSousCatalogue.idDObjet(v, cat);
}

export function qualityRefLabel(q: import('../engine/types').QualityInstance): PlayerText {
  return qualityRefLabelSousCatalogue(q, catalogueDuProcessus());
}
export function testSkillLabel(test: { readonly skill: RefASpecialisation } | { readonly characteristic: CharKey }): PlayerText;
export function testSkillLabel(test: TestDeclare): PlayerText | undefined;
export function testSkillLabel(test: TestDeclare): PlayerText | undefined {
  return testSkillLabelSousCatalogue(test, catalogueDuProcessus());
}
/** Libellé d'affichage d'une `TalentInstance` (id+spec → « Magie des Arcanes (Bête) »). */
export function talentConcrete(t: { talentId: string; spec?: string }): PlayerText {
  return refLabel('talents', { id: t.talentId, spec: t.spec });
}
/**
 * Libellé d'un EMPLACEMENT de spécialisation NON DÉSIGNÉ : « Savoir (Au choix) » pour un choix
 * LIBRE, « Savoir (Toutes) » pour chaque spécialisation du pool, « Métier (Armurier ou Forgeron) » pour un choix BORNÉ (options résolues en LIBELLÉS par
 * `specLabel`, jamais des ids bruts). SOURCE UNIQUE du rendu d'un `choix` — la réf de statbloc
 * (`skillRefLabel`) comme l'emplacement d'avancement (`advancementLabel`) passent ici.
 * `LDB 09 l.40`.
 */
export function choixLabel(category: string, id: string, choix: NonNullable<RefASpecialisation['choix']>): PlayerText {
  return choixLabelSousCatalogue(category, id, choix, catalogueDuProcessus());
}
/** Libellé d'affichage d'un `AdvancementRef` : « Savoir (Au choix) », « A ou B », « 3 Talents
 *  aléatoires », « Magie des Arcanes (Bête) ». SOURCE UNIQUE (Codex + résolution création). */
export function advancementLabel(category: string, a: AdvancementRef): PlayerText {
  return advancementLabelSousCatalogue(category, a, catalogueDuProcessus());
}
export function trappingRefLabel(ref: BrancheDeDotation): PlayerText {
  return trappingRefLabelSousCatalogue(ref, catalogueDuProcessus());
}
