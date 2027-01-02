/**
 * Accès typé à NOTRE base de jeu — APP-OWNED et ÉDITABLE (éditeur de données DEV in-app,
 * écran 'dataEditor'). Les *.json de ce dossier sont la SOURCE CANONIQUE app-owned, curée à la main :
 * aucune migration ne les régénère.
 */
import type { PlayerText } from '../i18n/playerText';
import { type Id, type RefASpecialisation } from './schemas/grammaire/ref';
import * as objetsSousCatalogue from './schemas/catalogue/objets';
import type { Somme, TrappingRef } from './schemas/grammaire/reference';
import type { IdsParEspace } from './schemas/_ids.generated';
// Types de la SCÈNE, en TYPE seul (aucun cycle runtime) : les semences d'une scène neuve portent
// EXACTEMENT les types des champs qu'elles alimentent — les redéclarer ici en ferait une seconde vérité.
import type { EffectSource } from '../engine/types';
import { type Catalogue } from './schemas/catalogue/catalogue';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import {
  derivedStake as enjeuDeriveSousCatalogue,
  stakeRef as enjeuSousCatalogue,
  type CatalogStake,
  type DerivedStake,
  type GenreDEnjeu,
} from './schemas/catalogue/enjeuDeCascade';
import {
  advancementLabel as advancementLabelSousCatalogue,
  libelleDeLaCible as libelleDeLaCibleSousCatalogue,
  testSkillLabel as testSkillLabelSousCatalogue,
  type AdvancementRef,
  type TestDeclare,
} from './schemas/catalogue/libelles';
import {
  type StakeDataset,
} from './schemas/catalogue/enjeux';
import type * as stakesDef from './schemas/defs/regles/stakes';
import type * as activitiesDef from './schemas/defs/regles/activities';
import { datasetDe, type DatasetDe, type EntreeDe } from './schemas/datasets';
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
export {
  accords,
  affairesDeVille,
  airNavigation,
  artefacts,
  astres,
  bandesDe,
  books,
  buildings,
  calendarIntercalary,
  calendarMonths,
  calendarPhases,
  calendarWeekdays,
  caracDuSigle,
  type CareerData,
  careerLevels,
  careers,
  carrieresAleatoires,
  celestialHouses,
  characteristics,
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
  domains,
  emplacementsDesPiecesDuCatalogue,
  type EtatData,
  etats,
  factions,
  findTeinteById,
  findTraitById,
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
  lisieres,
  localisationsDeCoque,
  locations,
  maladies,
  type ManeuverDef,
  type ManeuverMeasure,
  maneuvers,
  massBattleHazards,
  massBattleMightModifiers,
  massBattlePowerEstimate,
  massBattleStructures,
  massBattleTravaux,
  materials,
  MERCHANT_ARCHETYPES,
  methodesDIntrigue,
  milieux,
  modelesDeBatiment,
  motivations,
  mutations,
  mutationTables,
  NAVAL_TRAITS,
  navalPorts,
  optionsDeCreation,
  oups,
  planDeBestiaire,
  plansDeCarriere,
  precipitations,
  pregens,
  presetsDePersonnage,
  profilsDeVoyage,
  props,
  propulsions,
  qualities,
  raceAppearance,
  races,
  recolte,
  regles,
  rendus,
  reseauRoutier,
  riverNavigation,
  seaCargo,
  type SeaCargoData,
  seaNavigation,
  seaPerils,
  seaShanties,
  petitsProdiges,
  semencesDeScene,
  shipConstruction,
  type ShipSize,
  type SkillData,
  skills,
  sortesDAmbition,
  species,
  type SpellData,
  spells,
  stars,
  type StationData,
  stations,
  type StructureAppearanceDef,
  structures,
  symptomLabel,
  symptoms,
  tableauDesCheveux,
  tableauDesYeux,
  tableDeTalents,
  tablesDeCoque,
  type TalentData,
  talents,
  talentsAleatoires,
  TAVERN_GAMES,
  terrains,
  terrainsDElection,
  type TraitData,
  traitIdByLabel,
  traits,
  trappingsEnVente,
  trappingsInstanciables,
  vehicles,
  vents,
  visibilites,
  voiesDeDeplacement,
  weaponGroups,
  weather,
  weatherConditions,
  weatherTemperatures,
} from './collections';
export {
  breathTypes,
  careerLabelFor,
  cargaisonsAleatoires,
  conditionLabel,
  damageTypes,
  especesCrb,
  etatsDObjet,
  findQualityById,
  findSpellById,
  findTalentById,
  psychologies,
  refLabel,
  skillIdByLabel,
  specDeRefByLabel,
  specIdByLabel,
  specPoolOf,
  tablesDeSites,
  taillesDeLaRace,
  talentIdByLabel,
} from './recherche';

export { catalogueDesEngins, trappings, apparences, findTrappingById } from './apparencesObjets';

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
export type NightStakeId = GenreDEnjeu<'nuit'>;
export type VoyageStakeId = GenreDEnjeu<'voyage'>;
export type FlowStakeId = GenreDEnjeu<'flux'>;
export type CombatStakeId = GenreDEnjeu<'combat'>;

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
export type { CatalogStake, DerivedStake, StakeRef } from './schemas/catalogue/enjeuDeCascade';

/** RÉFÉRENCE d'enjeu — l'UNIQUE constructeur : la clé se valide À LA CONSTRUCTION (fail-closed au plus
 *  tôt : une étape qui LANCE et dont l'enjeu n'existe pas ne se construit pas). `entryId` = l'ENTRÉE
 *  JOUÉE quand l'étape en nomme une (le symptôme, la maladie contractée, la manœuvre subie, la chanson
 *  chantée) : le renvoi descend alors à SA fiche ; un id inconnu replie sur le foyer de la clé (déclaré,
 *  jamais silencieux). `entryCategory` = la catégorie FOURNIE par le producteur, pour les clés dont le
 *  dataset ne peut pas la déclarer (`entryFromSource` : l'entité source d'un effet peut être de
 *  n'importe quelle nature). */
function stakeRef<D extends StakeDataset>(
  dataset: D,
  kind: GenreDEnjeu<D>,
  opts?: { entryId?: string; entryCategory?: string; values?: Record<string, string | number> },
): CatalogStake & { key: { dataset: D } } {
  return enjeuSousCatalogue(dataset, kind, opts, catalogueDuProcessus());
}

/** Enjeu d'une étape de cascade de COMBAT (#1117 L2, `stakeRef`) : `entryId`/`entryCategory` viennent du
 *  `meta` de l'étape ou de la source de l'effet. */
export function combatStakeRef(
  id: CombatStakeId,
  opts?: { entryId?: string; entryCategory?: string; values?: Record<string, string | number> },
): CatalogStake {
  return stakeRef('combat', id, opts);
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

export type { TrappingData, TrappingTypeId } from './schemas/trappings.types';
export type { ItemCapabilities } from './schemas/grammaire/valeurs/armes';

export type { CreatureData } from './schemas/creatures.types';
/** Tables d'EFFETS référençables (`tables.json`, tirées par l'op `rollTable` variante `table: { id }`) —
 *  chargement et recherche par id dans `data/effectTables.ts`, depuis le schéma du dataset. */
export { effectTables} from './effectTables';
/** Les documents du Tableau des Races aléatoires, un par table imprimée (LDB 04 l.93-101 ; NADJ 50 l.11-20 ;
 *  ADE II 08 l.11-20), chaque rangée l'espèce nominale de sa race — app-owned éditable au Codex (`setDataset`),
 *  même référence. */
export const especesAleatoires = datasetDe<typeof tableauDesRacesAleatoires>(especesAleatoiresJson);
/** Les documents du tableau corps ou esprit de la mutation, un par race (LDB 19 l.76-81 ; ADE II 08 l.71-76 ;
 *  NADJ 53 l.5) — app-owned éditable au Codex (`setDataset`), même référence ; chaque rangée tire l'une des deux
 *  natures (`affinerDataset` de `schemas/defs/sante/mutation-nature.ts`). */
export const mutationNature = datasetDe<typeof tableauDeLaNatureDeMutation>(mutationNatureJson);
export type { PorteurDeSexe } from './schemas/catalogue/libelles';
export type { SkillRef } from './schemas/catalogue/refFormatLivre';
export type { SkillRefDesignee } from './schemas/defs-scenes/communs';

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

export { dataLabel } from './schemas/dataLabel';
export { type AdvancementRef } from './schemas/catalogue/libelles';
/** Le nom que montre l'affichage pour la cible `ref` (`libelles.ts`), sous le catalogue du processus. */
export const libelleDeLaCible = (ref: Parameters<typeof libelleDeLaCibleSousCatalogue>[0]): PlayerText => libelleDeLaCibleSousCatalogue(ref, catalogueDuProcessus());

export function idDObjet(v: string | undefined, cat: Catalogue = catalogueDuProcessus()): Id<'trapping'> | undefined {
  return objetsSousCatalogue.idDObjet(v, cat);
}

export function testSkillLabel(test: { readonly skill: RefASpecialisation } | { readonly characteristic: CharKey }): PlayerText;
export function testSkillLabel(test: TestDeclare): PlayerText | undefined;
export function testSkillLabel(test: TestDeclare): PlayerText | undefined {
  return testSkillLabelSousCatalogue(test, catalogueDuProcessus());
}
/** Libellé d'affichage d'un `AdvancementRef` : « Savoir (Au choix) », « A ou B », « 3 Talents
 *  aléatoires », « Magie des Arcanes (Bête) ». SOURCE UNIQUE (Codex + résolution création). */
export function advancementLabel(category: string, a: AdvancementRef): PlayerText {
  return advancementLabelSousCatalogue(category, a, catalogueDuProcessus());
}
