/**
 * Accès typé à NOTRE base de jeu — APP-OWNED et ÉDITABLE (éditeur de données DEV in-app,
 * écran 'dataEditor'). Les *.json de ce dossier sont la SOURCE CANONIQUE app-owned, curée à la main :
 * aucune migration ne les régénère.
 */
import type { NomDeDonnee, PlayerText } from '../i18n/playerText';
import { dataLabel } from './schemas/dataLabel';
import type { TrappingData } from './schemas/trappings.types';
import type { CreatureData } from './schemas/creatures.types';
import type { SourceRef } from './schemas/grammaire/valeurs/source';
import type { SpecsSource } from './schemas/grammaire/valeurs/sources';
import {
  type FeuilleDeSpec,
  type FeuilleDId,
  type Id,
  type RefASpecialisation,
  type TypeEntite,
} from './schemas/grammaire/ref';
import {
  lireCleDEspace,
  retenuParFiltre,
  suivreLeChemin,
} from './schemas/grammaire/cle-d-espace';
import {
  DATASET_DE_LA_CATEGORIE,
  DATASET_DE_L_ESPACE,
  type DatasetDeCategorie,
} from './schemas/_cles-de-dataset.generated';
import { RACINES_VIVANTES } from './_racines-vivantes.generated';
import { trappingsInstanciables as trappingsInstanciablesSousCatalogue } from './schemas/catalogue/trappingsInstanciables';
import { premierOffert } from './schemas/catalogue/semences';
import * as objetsSousCatalogue from './schemas/catalogue/objets';
import { cibleCodex, type PorteurDeManoeuvre, porteurDeLaManoeuvre as porteurDeLaManoeuvreSousCatalogue } from './schemas/catalogue/references';
import * as porteursSousCatalogue from './schemas/catalogue/porteurs';
import type { SkillRef, TalentRef } from './schemas/catalogue/refFormatLivre';
import type { BrancheDeDotation } from './schemas/catalogue/objets';
import type { Somme, TrappingRef } from './schemas/grammaire/reference';
import type { IdsParEspace } from './schemas/_ids.generated';
import { charKeySchema } from './schemas/grammaire/valeurs/profil';
import { resoutEnEntree, sourceAuCatalogue, SOURCES_DE_SPECS, type SourceDeCatalogue } from './schemas/grammaire/sourcesDeSpecs';
// Types de la SCÈNE, en TYPE seul (aucun cycle runtime) : les semences d'une scène neuve portent
// EXACTEMENT les types des champs qu'elles alimentent — les redéclarer ici en ferait une seconde vérité.
import type { z } from 'zod';
import type { authoredStakeSchema } from './schemas/grammaire/mecanique/tests';
import { slugId } from './schemas/slug';
import { emplacementsDesPieces } from '../engine/classementDeTrait';
import { memoParIdentite } from '../lib/memoParIdentite';
import { norm } from '../lib/normalize';
import { tableTotale } from '../lib/tableTotale';
import type { EffectSource } from '../engine/types';
import characteristicsJson from './characteristics.json';
import speciesJson from './species.json';
import classesJson from './classes.json';
import careersJson from './careers.json';
import careerLevelsJson from './careerLevels.json';
import skillsJson from './skills.json';
import talentsJson from './talents.json';
import etatsJson from './etats.json';
import psychologyJson from './psychology.json';
import type * as psychologyDef from './schemas/defs/sante/psychology';
import maladiesJson from './maladies.json';
import traitsJson from './traits.json';
import qualitiesJson from './qualities.json';
import mutationsJson from './mutations.json';
import mutationTablesJson from './mutationTables.json';
import structureCriticalsJson from './structure-criticals.json';
import { rangeesDe, type RangeeDe } from './schemas/rangees';
import { deDeLaTableTiree, type DeDeTable } from '../engine/tables';
import { OPTIONAL_RULES } from '../engine/policy';
import {
  ouvertParSaRegle as ouvertSousLeCatalogue,
  offertASonEdition as offertSousLeCatalogue,
  type Catalogue,
  coeurDeLaPartie,
  collectionDuCatalogue,
  entreeDe,
  entreeDeLEdition,
} from './schemas/catalogue/catalogue';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import {
  derivedStake as enjeuDeriveSousCatalogue, enjeuParleSousCatalogue, porteurDEnjeu, stakeRef as enjeuSousCatalogue,
  type CatalogStake, type DerivedStake,
} from './schemas/catalogue/enjeuDeCascade';
import {
  advancementLabel as advancementLabelSousCatalogue,
  careerLabelFor as careerLabelForSousCatalogue,
  charAbr as charAbrSousCatalogue,
  sourceRefLabel as sourceRefLabelSousCatalogue,
  choixLabel as choixLabelSousCatalogue,
  entryKey as entryKeySousCatalogue,
  libelleDeSpecSource,
  libelleOuAbsence,
  qualityRefLabel as qualityRefLabelSousCatalogue,
  refLabel as refLabelSousCatalogue,
  skillRefLabel as skillRefLabelSousCatalogue,
  specLabel as specLabelSousCatalogue,
  talentRefLabel as talentRefLabelSousCatalogue,
  testSkillLabel as testSkillLabelSousCatalogue,
  trappingRefLabel as trappingRefLabelSousCatalogue,
  type AdvancementRef,
  type PorteurDeSexe,
  type TestDeclare,
  groupLabel as groupLabelSousCatalogue,
  groupesLabel as groupesLabelSousCatalogue,
} from './schemas/catalogue/libelles';
import {
  choixDeLaFeuilleDId as choixDeLaFeuilleDIdSousCatalogue,
  choixDeLaSpec as choixDeLaSpecSousCatalogue,
} from './schemas/catalogue/choix';
import { idsDeLEspaceSous, poolDeSpecs, specAuCatalogue, specCatalogOf as specCatalogOfSousCatalogue } from './schemas/catalogue/ids';
import { findArcanePhenomenonById } from './schemas/catalogue/arcanePhenomena';
import { porteLeMarqueur } from './schemas/catalogue/marqueurs';
import {
  ensembleDe,
  piecesDeLObjet as piecesDeLObjetSousLeCatalogue,
} from './schemas/catalogue/garde-robe';
import {
  CATEGORIES_A_POOL_DES_TABLES_TIREES,
  enjeuParle,
  categorieDeLEntreeDeLEnjeu,
  estCategorieNommeeAPool,
  texteDeLEnjeu,
  interpolerLEnjeu,
  type CategorieNommeeAPool,
  type StakeDataset,
  type StakeKey,
} from './schemas/catalogue/enjeux';
import type * as stakesDef from './schemas/defs/regles/stakes';
import type * as careersDef from './schemas/defs/personnages/careers';
import type * as careerLevelsDef from './schemas/defs/personnages/careerLevels';
import type * as speciesDef from './schemas/defs/personnages/species';
import type { TirageDeTalents } from './schemas/grammaire/avancement';
import type * as disponibiliteDef from './schemas/defs/objets/disponibilite';
import type * as recolteDef from './schemas/defs/objets/recolte';
import type * as navalPortsDef from './schemas/defs/mer/naval-ports';
import type * as navalTraitsDef from './schemas/defs/mer/naval-traits';
import type * as lieuxServicesDef from './schemas/defs/lieux/lieux-services';
import type * as stationsDef from './schemas/defs/voyage/stations';
import type * as crewRolesDef from './schemas/defs/mer/crew-roles';
import type * as groupsDef from './schemas/defs/creatures/groups';
import type * as weaponGroupsDef from './schemas/defs/combat/weaponGroups';
import type * as lightLevelsDef from './schemas/defs/combat/lightLevels';
import type * as lightTonesDef from './schemas/defs/scene/lightTones';
import type * as rendusDef from './schemas/defs/scene/rendus';
import type * as detailsDef from './schemas/defs/personnages/details';
import type * as semencesDeSceneDef from './schemas/defs/scene/semences-de-scene';
import type * as defautsDeCompilationDef from './schemas/defs/scene/defauts-de-compilation';
import type * as astrologyDef from './schemas/defs/personnages/astrology';
import type * as locationsDef from './schemas/defs/lieux/locations';
import type * as factionsDef from './schemas/defs/lieux/factions';
import type * as milieuxDef from './schemas/defs/lieux/milieux';
import type * as terrainsDElectionDef from './schemas/defs/creatures/terrains-d-election';
import type * as lisieresDef from './schemas/defs/scene/lisieres';
import type * as propulsionsDef from './schemas/defs/voyage/propulsions';
import type * as voiesDeDeplacementDef from './schemas/defs/voyage/voies-de-deplacement';
import type * as localisationsDeCoqueDef from './schemas/defs/mer/localisations-de-coque';
import type * as tablesDeCoqueDef from './schemas/defs/mer/tables-de-coque';
import type * as critiquesDeCoqueDef from './schemas/defs/mer/critiques-de-coque';
import type * as profilsDeVoyageDef from './schemas/defs/voyage/profils-de-voyage';
import type * as reseauRoutierDef from './schemas/defs/voyage/reseau-routier';
import type * as generateursDef from './schemas/defs/regles/generateurs';
import type * as methodesDIntrigueDef from './schemas/defs/regles/methodes-d-intrigue';
import type * as croissancesDef from './schemas/defs/lieux/croissances';
import type * as affairesDeVilleDef from './schemas/defs/lieux/affaires-de-ville';
import type * as accordsDef from './schemas/defs/lieux/accords';
import type * as artefactsDef from './schemas/defs/magie/artefacts';
import type * as astresDef from './schemas/defs/magie/astres';
import type * as jaugesDef from './schemas/defs/sante/jauges';
import type * as contactsDef from './schemas/defs/personnages/contacts';
import type * as motivationsDef from './schemas/defs/personnages/motivations';
import type * as sortesDAmbitionDef from './schemas/defs/personnages/sortesDAmbition';
import type * as plansDeCarriereDef from './schemas/defs/personnages/plans-de-carriere';
import type * as creatureTemplatesDef from './schemas/defs/creatures/creatureTemplates';
import type * as doctrinesDef from './schemas/defs/combat/doctrines';
import type * as godsDef from './schemas/defs/magie/gods';
import type * as racesDef from './schemas/defs/personnages/races';
import type * as breathTypesDef from './schemas/defs/creatures/breath-types';
import type * as damageTypesDef from './schemas/defs/combat/damage-types';
import type * as characteristicsDef from './schemas/defs/personnages/characteristics';
import type * as seaWeatherDef from './schemas/defs/mer/sea-weather';
import type * as shipConstructionDef from './schemas/defs/mer/ship-construction';
import type * as riverNavigationDef from './schemas/defs/voyage/river-navigation';
import type * as airNavigationDef from './schemas/defs/voyage/air-navigation';
import type * as axesDef from './schemas/defs/regles/axes';
import type * as calendarMonthsDef from './schemas/defs/voyage/calendarMonths';
import type * as calendarIntercalaryDef from './schemas/defs/voyage/calendarIntercalary';
import type * as calendarPhasesDef from './schemas/defs/voyage/calendarPhases';
import type * as merchantsDef from './schemas/defs/commerce/merchants';
import type * as buildingsDef from './schemas/defs/lieux/buildings';
import type * as modelesDeBatimentDef from './schemas/defs/scene/modeles-de-batiment';
import type * as structuresDef from './schemas/defs/combat/structures';
import type * as calendarWeekdaysDef from './schemas/defs/voyage/calendarWeekdays';
import type * as qualitySubtypesDef from './schemas/defs/objets/qualitySubtypes';
import type * as etatsDObjetDef from './schemas/defs/objets/etats-d-objet';
import type * as qualityTypesDef from './schemas/defs/objets/qualityTypes';
import type * as weatherDef from './schemas/defs/voyage/weather';
import type * as planDeBestiaireDef from './schemas/defs/apparence/planDeBestiaire';
import type * as booksDef from './schemas/defs/regles/books';
import booksJson from './books.json';
import type * as vehiclesDef from './schemas/defs/voyage/vehicles';
import type * as qualitiesDef from './schemas/defs/objets/qualities';
import type * as tavernGamesDef from './schemas/defs/lieux/tavernGames';
import type * as talentsDef from './schemas/defs/personnages/talents';
import type * as traitsDef from './schemas/defs/creatures/traits';
import type * as creaturesDef from './schemas/defs/creatures/creatures';
import type * as spellsDef from './schemas/defs/magie/spells';
import type * as maneuversDef from './schemas/defs/creatures/maneuvers';
import type * as domainsDef from './schemas/defs/magie/domains';
import type * as etatsDef from './schemas/defs/combat/etats';
import type * as maladiesDef from './schemas/defs/sante/maladies';
import type * as symptomsDef from './schemas/defs/sante/symptoms';
import type * as mutationsDef from './schemas/defs/sante/mutations';
import type * as tablesDeCorruption from './schemas/defs/sante/mutationTables';
import type * as activitiesDef from './schemas/defs/regles/activities';
import { datasetDe, type DatasetDe, type EntreeDe } from './schemas/datasets';
import type * as pregensDef from './schemas/defs/personnages/pregens';
import type { MerchantArchetypeDef } from './schemas/merchants.types';
import type * as crewTestTypesDef from './schemas/defs/mer/crew-test-types';
import type * as signesAstrologiques from './schemas/defs/personnages/stars';
import type * as couleurDesYeux from './schemas/defs/personnages/eyes';
import type * as couleurDesCheveux from './schemas/defs/personnages/hairs';
import type * as tableauDesOups from './schemas/defs/combat/oups';
import type * as tableDesTalentsAleatoires from './schemas/defs/personnages/talents-aleatoires';
import type * as optionsDeCreationDef from './schemas/defs/personnages/options-de-creation';
import * as carrieresSousCatalogue from './schemas/catalogue/carrieresAleatoires';
import * as creationSousCatalogue from './schemas/catalogue/creation';
import type * as tableDesCarrieresAleatoires from './schemas/defs/personnages/carrieres-aleatoires';
import type * as tableauDesRacesAleatoires from './schemas/defs/personnages/especes-aleatoires';
import type * as tableauDeLaNatureDeMutation from './schemas/defs/sante/mutation-nature';
import type * as especesCrbDef from './schemas/defs/personnages/especesCrb';
import type * as tableauDesCargaisons from './schemas/defs/commerce/cargaisons-aleatoires';
import type * as sitesDef from './schemas/defs/lieux/sites';
import { catalogueDesEngins, findSiegeEngineById, findTrappingById } from './apparencesObjets';
export { catalogueDesEngins, trappings, apparences, findSiegeEngineById, findTrappingById } from './apparencesObjets';
import vehiclesJson from './vehicles.json';
import merchantsJson from './merchants.json';
import structuresJson from './structures.json';
import structureAppearanceJson from './structureAppearance.json';
import type * as structureAppearanceDef from './schemas/defs/scene/structureAppearance';
import materialsJson from './materials.json';
import type { MaterialDomain, MatiereDe, PropMaterialData, RoofMaterialDef, TeinteDObjet, CouleurNommee } from './schemas/materials.types';
import { couleurDe } from './schemas/catalogue/apparences';
import type * as materialsDef from './schemas/defs/scene/materials';
import terrainsJson from './terrains.json';
import type * as terrainsDef from './schemas/defs/scene/terrains';
import buildingsJson from './buildings.json';
import modelesDeBatimentJson from './modeles-de-batiment.json';
import ambianceJson from './ambiance.json';
import localisationJson from './localisation.json';
import type * as localisationDef from './schemas/defs/combat/localisation';
import type * as ambianceDef from './schemas/defs/scene/ambiance';
import navalTraitsJson from './naval-traits.json';
import navalPortsJson from './naval-ports.json';
import lieuxServicesJson from './lieux-services.json';
import seaShantiesJson from './sea-shanties.json';
import crewRolesJson from './crew-roles.json';
import crewTestTypesJson from './crew-test-types.json';
import stationsJson from './stations.json';
import weaponGroupsJson from './weaponGroups.json';
import qualitySubtypesJson from './qualitySubtypes.json';
import etatsDObjetJson from './etats-d-objet.json';
import qualityTypesJson from './qualityTypes.json';
import groupsJson from './groups.json';
import breathTypesJson from './breath-types.json';
import damageTypesJson from './damage-types.json';
import creaturesJson from './creatures.json';
import spellsJson from './spells.json';
import maneuversJson from './maneuvers.json';
import domainsJson from './domains.json';
import lightLevelsJson from './lightLevels.json';
import lightTonesJson from './lightTones.json';
import rendusJson from './rendus.json';
import propsJson from './props.json';
import eyesJson from './eyes.json';
import hairsJson from './hairs.json';
import calendarMonthsJson from './calendarMonths.json';
import calendarIntercalaryJson from './calendarIntercalary.json';
import calendarWeekdaysJson from './calendarWeekdays.json';
import calendarPhasesJson from './calendarPhases.json';
import weatherJson from './weather.json';
import { saisonParId } from './saisons';
import symptomsJson from './symptoms.json';
import detailsJson from './details.json';
import semencesDeSceneJson from './semences-de-scene.json';
import defautsDeCompilationJson from './defauts-de-compilation.json';
import starsJson from './stars.json';
import astrologyJson from './astrology.json';
import locationsJson from './locations.json';
import factionsJson from './factions.json';
import milieuxJson from './milieux.json';
import terrainsDElectionJson from './terrains-d-election.json';
import propulsionsJson from './propulsions.json';
import voiesDeDeplacementJson from './voies-de-deplacement.json';
import localisationsDeCoqueJson from './localisations-de-coque.json';
import tablesDeCoqueJson from './tables-de-coque.json';
import critiquesDeCoqueJson from './critiques-de-coque.json';
import lisieresJson from './lisieres.json';
import profilsDeVoyageJson from './profils-de-voyage.json';
import reseauRoutierJson from './reseau-routier.json';
import generateursJson from './generateurs.json';
import methodesDIntrigueJson from './methodes-d-intrigue.json';
import croissancesJson from './croissances.json';
import affairesDeVilleJson from './affaires-de-ville.json';
import accordsJson from './accords.json';
import artefactsJson from './artefacts.json';
import astresJson from './astres.json';
import jaugesJson from './jauges.json';
import contactsJson from './contacts.json';
import motivationsJson from './motivations.json';
import sortesDAmbitionJson from './sortesDAmbition.json';
import plansDeCarriereJson from './plans-de-carriere.json';
import creatureTemplatesJson from './creatureTemplates.json';
import doctrinesJson from './doctrines.json';
import racesJson from './races.json';
import raceAppearanceJson from './raceAppearance.json';
import gabaritsJson from './gabarits.json';
import planDeBestiaireJson from './planDeBestiaire.json';
import type * as gabaritsDef from './schemas/defs/apparence/gabarits';
import gardeRobeJson from './garde-robe.json';
import { type HabilleDEnsemble, type PieceId } from './schemas/defs/apparence/garde-robe';
import type * as gardeRobeDef from './schemas/defs/apparence/garde-robe';
import presetsDePersonnageJson from './presets-de-personnage.json';
import type * as presetsDePersonnageDef from './schemas/defs/personnages/presets-de-personnage';
import godsJson from './gods.json';
import pregensJson from './pregens.json';
import oupsJson from './oups.json';
import talentsAleatoiresJson from './talents-aleatoires.json';
import optionsDeCreationJson from './options-de-creation.json';
import carrieresAleatoiresJson from './carrieres-aleatoires.json';
import especesAleatoiresJson from './especes-aleatoires.json';
import mutationNatureJson from './mutation-nature.json';
import especesCrbJson from './especesCrb.json';
import cargaisonsAleatoiresJson from './cargaisons-aleatoires.json';
import sitesJson from './sites.json';
import tavernGamesJson from './tavernGames.json';
import massBattleJson from './mass-battle.json';
import type * as massBattleDef from './schemas/defs/combat/mass-battle';
import grappleJson from './grapple.json';
import type * as grappleDef from './schemas/defs/combat/grapple';
import reglesJson from './regles.json';
import disponibiliteJson from './disponibilite.json';
import recolteJson from './recolte.json';
import waterExposureJson from './water-exposure.json';
import stakesJson from './stakes.json';
import activitiesStakeJson from './activities.json';
import actionsJson from './actions.json';
import type * as classesDef from './schemas/defs/personnages/classes';
import type * as skillsDef from './schemas/defs/personnages/skills';
import type * as raceAppearanceDef from './schemas/defs/apparence/raceAppearance';
import type * as actionsDef from './schemas/defs/combat/actions';
import axesJson from './axes.json';
import seaNavigationJson from './sea-navigation.json';
import seaPerilsJson from './sea-perils.json';
import seaEventsJson from './sea-events.json';
import seaWeatherJson from './sea-weather.json';
import shipConstructionJson from './ship-construction.json';
import riverNavigationJson from './river-navigation.json';
import airNavigationJson from './air-navigation.json';
import seaCargoJson from './sea-cargo.json';
import crewMoraleJson from './crew-morale.json';
import landCargoJson from './land-cargo.json';
import contrebandeJson from './contrebande.json';
import { CharKey, type HitLocation, VehicleData, StructureData } from '../engine/types';
import type * as seaNavigationDef from './schemas/defs/mer/sea-navigation';
import type * as seaCargoDef from './schemas/defs/commerce/sea-cargo';
import type * as crewMoraleDef from './schemas/defs/mer/crew-morale';
import type * as propsDef from './schemas/defs/scene/props';
import type * as reglesDef from './schemas/defs/regles/regles';
import type * as waterExposureDef from './schemas/defs/voyage/water-exposure';
import type * as seaPerilsDef from './schemas/defs/mer/sea-perils';
import type * as seaShantiesDef from './schemas/defs/mer/sea-shanties';
import type * as seaEventsDef from './schemas/defs/mer/sea-events';
import type * as landCargoDef from './schemas/defs/commerce/land-cargo';
import type * as contrebandeDef from './schemas/defs/commerce/contrebande';

/** La donnée de l'Empoignade : `init` à la touche déclarée, `win` par issue du Test gagné, jouée avec `ctx.issue` au DR par
 *  l'étape `issueDEmpoignade`. LDB 14 l.159-169 */
export const GRAPPLE = datasetDe<typeof grappleDef>(grappleJson);

/** Tables d'exposition hydrique (MSRC 16 l.13-63), lues par `engine/waterExposure.ts`. */
export type WaterExposureData = DatasetDe<typeof waterExposureDef>;
/** Un modificateur d'exposition hydrique (MSRC 16 l.13, l.23-47). */
export type WaterExposureModifier = WaterExposureData['modificateurs'][number];
/** Mode d'exposition hydrique (MSRC 16 l.5, l.37). */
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
 *  RÉSERVÉ au contenu : `src/noyau`/`src/engine` n'en écrivent aucun (garde
 *  `cascade-step-stake-guard.test.ts`, volet « l'enjeu AUTHORÉ reste au contenu »). Aucun foyer de règle : le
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

/** Le prédicat d'appartenance d'un id au pool d'une catégorie. */
type PoolDEntrees = (id: string) => boolean;

/** POOLS d'ids des catégories d'entrée NOMMÉES (`CATEGORIES_NOMMEES_A_POOL`), pour les familles dont le foyer
 *  DESCEND à l'entrée jouée. Les catégories des tables tirées (`CATEGORIES_A_POOL_DES_TABLES_TIREES`) entrent seules,
 *  lues sur la racine VIVANTE (`entreeDeCategorie`) : une édition au Codex y entre. */
const STAKE_ENTRY_POOLS = {
  symptoms: (id) => symptoms.some((s) => s.id === id),
  seaShanties: (id) => !!findSeaShantyById(id),
  maladies: (id) => !!findDiseaseById(id),
  psychologies: (id) => !!findPsychologyById(id),
  maneuvers: (id) => !!findManeuverById(id),
  spells: (id) => !!findSpellById(id),
  mutations: (id) => mutations.some((m) => m.id === id),
  mutationTables: (id) => mutationTables.some((t) => t.id === id),
  // Un jeu de taverne PORTE sa règle (sa fiche Codex la recopie verbatim) : c'est le foyer des effets
  // qu'une partie inflige (l'ivresse d'un jeu à boire, NADJ 16 l.90).
  tavernGames: (id) => TAVERN_GAMES.some((g) => g.id === id),
  // Catégories atteignables par l'ENTITÉ SOURCE d'un effet (`CATEGORY_BY_SOURCE_KIND`, engine/types) —
  // la table est TOTALE côté source, donc le pool l'est aussi : sans elles, un jet exigé par un objet
  // ou un Talent replierait en silence sur le foyer de son `kind`.
  talents: (id) => talents.some((t) => t.id === id),
  traits: (id) => traits.some((t) => t.id === id),
  trappings: (id) => findTrappingById(id) !== undefined,
  qualities: (id) => qualities.some((q) => q.id === id),
  etats: (id) => etats.some((e) => e.id === id),
  creatures: (id) => creatures.some((c) => c.id === id),
  // L'espèce de la rangée tirée du Tableau des Races aléatoires (`especesAleatoires`). LDB 04 l.91
  especes: (id) => !!findSpeciesById(id),
  // La carrière de la rangée tirée du Tableau des Classes et Carrières aléatoires (`carrieresAleatoires`). LDB 05 l.214
  careers: (id) => !!findCareerById(id),
  // Le signe de la rangée tirée du Tableau des Signes astrologiques (`stars.json`). ADE II 03 l.36
  stars: (id) => stars.some((s) => s.id === id),
  regles: (id) => regles.some((r) => r.id === id),
  actions: (id) => findActionById(id) !== undefined,
  activities: (id) => ACTIVITIES.some((a) => a.id === id),
  // L'acte d'une Motivation (`motivations.json`, source `motivation`) : sa fiche porte la règle. LDB 05 l.431-443
  motivations: (id) => motivations.some((m) => m.id === id),
  sortesDAmbition: (id) => sortesDAmbition.some((s) => s.id === id),
  jauges: (id) => jauges.some((j) => j.id === id),
  optionsDeCreation: (id) => optionsDeCreation.some((o) => o.id === id),
  // La pression d'une voie sous la surface (`pression.effects`, source `voieDeDeplacement`) : sa fiche porte la règle. DPG 30 l.119
  voiesDeDeplacement: (id) => voiesDeDeplacement.some((v) => v.id === id),
  // L'effet d'un lieu sur le dé d'une incantation (`chiffres`, source `phenomene`) : sa fiche porte la règle. EDOC 13 l.258
  arcanePhenomena: (id) => findArcanePhenomenonById(id, catalogueDuProcessus()) !== undefined,
  // L'effet d'un Domaine au lancement (`casterOps`, source `domaine`) : sa fiche porte la règle. MyEdO/game#5888
  domains: (id) => findDomainById(id) !== undefined,
  // Le dieu dont un commandement est enfreint, ou l'attribut d'un Dieu Sombre (`effects`), source `dieu` : sa fiche porte la règle.
  // LDB 40 l.25-31 ; CRB 074
  gods: (id) => findGodById(id) !== undefined,
  // La COMPÉTENCE testée est le foyer quand le jet n'existe que par elle (cumuler l'Avantage :
  // Intuition/Savoir/Survie/Prière portent chacune SA phrase de combat, LDB 09).
  skills: (id) => !!byId('skill', id),
  // La RANGÉE tirée d'une table d'effets (rangée à `id`) : le foyer du Test qu'elle exige (`consequence`).
  effectTableRows: (id) => rangeesNommees().some((r) => r.rangee.id === id),
  // La RANGÉE tirée d'une table de Critiques de coque : le foyer du coup à l'équipage (`crewHit.test`). MSRC 07 l.78
  rangeesDeCritiqueDeCoque: (id) => critiquesDeCoque.some((d) => d.entries.some((r) => r.id === id)),
  // La RANGÉE tirée d'une table d'Incantation Imparfaite ou de Colère des dieux.
  imparfaiteRows: (id) => catalogueDuProcessus()['miscast.json'].some((table) => table.entries.some((r) => r.id === id)),
  // Le profil de voyage qui porte le Test au départ (`orientation`) : le foyer de son enjeu. EDOC 08 l.27
  profilsDeVoyage: (id) => profilsDeVoyage.some((p) => p.id === id),
  // L'incident de monte dont la séquelle porte le Test (`siForcee.price`) : le foyer de son enjeu. EDOC 07 l.159
  incidentsMonture: (id) => entreeDe('incidentsMonture', id, catalogueDuProcessus()) !== undefined,
  // Le temps d'Étape qui porte le Test de son épreuve ou de sa suite (`epreuve`, `consequence`) : le foyer de son enjeu.
  // EDOC 08 l.86 ; LSS 35 l.65 ; Lustria 83 l.56
  weatherConditions: (id) => entreeDe('weatherConditions', id, catalogueDuProcessus()) !== undefined,
  // La règle optionnelle qui inflige l'effet (source `regleOptionnelle`) : sa fiche porte la règle.
  reglesOptionnelles: (id) => OPTIONAL_RULES.some((r) => r.id === id),
  stations: (id) => !!findStation(id),
  // La sorte d'établissement dont l'offre porte le Test : le foyer de son enjeu. MyEdO/game#7472
  lieuxServices: (id) => lieuxServices.some((s) => s.id === id),
  // La méthode d'intrigue dont un acte se joue : sa fiche porte ses issues. HEPG 51
  methodesDIntrigue: (id) => methodesDIntrigue.some((m) => m.id === id),
} satisfies Record<CategorieNommeeAPool, PoolDEntrees>;

/** Le pool de la catégorie `categorie`, `undefined` quand elle n'en a pas (`categorieAPool`). */
function poolDeLaCategorie(categorie: string): PoolDEntrees | undefined {
  if (estCategorieNommeeAPool(categorie)) return STAKE_ENTRY_POOLS[categorie];
  return CATEGORIES_A_POOL_DES_TABLES_TIREES.has(categorie) ? (id) => entreeDeCategorie(categorie, id) !== undefined : undefined;
}

/** Catégorie de l'ENTRÉE d'un `kind` — TABLE DES PORTES vers le foyer de la règle (`categorieDeLEntreeDeLEnjeu`).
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
 *  Une catégorie déclarée sans pool est refusée au parse de `stakes.json` (`schemas/defs/regles/stakes.ts`). */
function entryCategoryOf(key: StakeKey): { category: string; has: PoolDEntrees } | undefined {
  const category = categorieDeLEntreeDeLEnjeu(key, catalogueDuProcessus());
  const has = category === undefined ? undefined : poolDeLaCategorie(category);
  return category !== undefined && has ? { category, has } : undefined;
}

/** Fiche de l'ENTRÉE jouée — `undefined` si la clé n'en nomme pas, si le `kind` n'a pas de catégorie
 *  d'entrées, ou si l'id est inconnu (repli DÉCLARÉ sur la fiche du `kind`). */
function entryRule(key: StakeKey): { category: string; id: string } | undefined {
  const cat = key.entryId ? entryCategoryOf(key) : undefined;
  return cat && cat.has(key.entryId!) ? { category: cat.category, id: key.entryId! } : undefined;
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
 *  (`combatStakeRef`…) et du document (`AuthoredStake`). Rend `undefined` quand la source manque ou
 *  ne nomme aucune fiche : le producteur n'a alors rien à dire, et il vaut mieux se taire qu'inventer.
 *  PURE : aucun texte ici — seuls les IDS entrent dans la référence. */
export function derivedStake(from: EffectSource | undefined): DerivedStake | undefined {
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
  return found && { category: found.category, id: ref.from.id };
}

/** Une espèce jouable, au type de son schéma (`schemas/defs/personnages/species.ts`) : `id` STABLE (cible de `Combatant.species`,
 *  pregens, draft), le `label` ne sert qu'à l'affichage. */
export type SpeciesData = EntreeDe<typeof speciesDef>;
export type ClassData = EntreeDe<typeof classesDef>;
export type DoctrineData = EntreeDe<typeof doctrinesDef>;
export type CareerData = EntreeDe<typeof careersDef>;
/** Un Niveau de Carrière, au type de son schéma (`schemas/defs/personnages/careerLevels.ts`). LDB 7 */
export type CareerLevelData = EntreeDe<typeof careerLevelsDef>;
/** Entrée `specs[]` d'une Compétence/Talent — id STABLE (résolu par `specLabel`, cf. `langue`/
 *  `chevaucher`/`discretion`/`art`/talent `resistance`) + libellé d'affichage FR. Un domaine
 *  `specsSource` n'a PAS de `specs[]` (le pool DÉRIVE du registre partagé, cf. `specPoolOf`).
 *  `pool: false` — l'entrée est VALIDE (résolution, `testValue`, bonus de règle) mais n'est pas
 *  PROPOSÉE d'office par le créateur/l'avancement (`LDB 09 l.40`) ; les écrans de RÉFÉRENCE
 *  l'impriment (`specCatalogOf`). Absente = dans le pool. CATALOGUE ⊇ POOL (`specAuCatalogue`, `grammaire/ref.ts`). */
export type SpecEntry = NonNullable<SkillData['specs']>[number];
/** id d'une entrée `specs[]`. */
export function specEntryId(e: SpecEntry): string {
  return e.id;
}
export type { SpecsSource } from './schemas/grammaire/valeurs/sources';
export type SkillData = EntreeDe<typeof skillsDef>;
/** Talent (LDB 10), son id fermé sur l'union générée (`Id<'talent'>`). */
export type TalentData = EntreeDe<typeof talentsDef>;
export type { ItemCapabilities, TrappingData, TrappingTypeId } from './schemas/trappings.types';
/** Groupe d'objet (taxonomie `subType` id-ifiée) : Groupe d'ARME (Base, Escrime, Deux-mains, Armes
 *  d'hast…), famille de MUNITION (Arc, Arbalète, Poudre noire…), type d'ARMURE (Plate, Mailles, Cuir
 *  souple/bouilli) ou catégorie d'INVENTAIRE (Outils, Possessions diverses…). `id` = cible de
 *  `Trapping/Weapon/ItemInstance.subType` (réf, ≠ libellé). Union discriminée par `kind`, chaque cas sa
 *  CHARGE (`defs/combat/weaponGroups.ts`). */
export type WeaponGroupData = EntreeDe<typeof weaponGroupsDef>;
/** Un Groupe d'ARME. */
export type GroupeDArme = Extract<WeaponGroupData, { kind: 'weapon' }>;
/** Groupe d'APPARTENANCE (WFRP4, Traits psy ciblés — LDB 21) : identité CANONIQUE i18n-safe.
 *  `id` STABLE (jamais traduit) ; `label` = rendu FR localisable. Registre SSOT (`groups.json`),
 *  référencé par les cibles de Traits psy et les filtres `onlyGroups`/`exceptGroups`/zones. */
export type GroupData = EntreeDe<typeof groupsDef>;

export type { CreatureData } from './schemas/creatures.types';
/** État (LDB 16), son id fermé sur l'union générée (`Id<'etat'>`). */
export type EtatData = EntreeDe<typeof etatsDef>;

/** État psychologique (LDB 21), son id fermé sur l'union générée (`Id<'psychology'>`). */
export type PsychologyData = EntreeDe<typeof psychologyDef>;
/** Manœuvre au catalogue (LDB 85), son id fermé sur l'union générée (`Id<'maneuver'>`) ; la joue `resolveManeuver` (`noyau/combatManeuvers`). */
export type ManeuverDef = EntreeDe<typeof maneuversDef>;
/** Portée/Souffle d'une manœuvre en mètres (`measureMeters`, `noyau/combatManeuvers`). */
export type ManeuverMeasure = NonNullable<ManeuverDef['range']>;
/** Trait de créature (LDB 85), son id fermé sur l'union générée (`Id<'trait'>`). */
export type TraitData = EntreeDe<typeof traitsDef>;
/** Atout/Défaut d'arme, d'armure ou d'objet. LDB 60 ; LDB 62-63 */
export type QualityData = EntreeDe<typeof qualitiesDef>;
/** Symptôme de maladie (LDB 20), son id fermé sur l'union générée (`Id<'symptome'>`). */
export type SymptomData = EntreeDe<typeof symptomsDef>;
/** Domaine de magie (Couleur, LDB 48) : ses ATTRIBUTS éditables au Codex — riders « à la touche »
 *  (`effects`, gatés par les Conditions Flow `relation`/`has`), mitigation de Projectile
 *  (`missile`), ops post-incantation au lanceur (`casterOps`). Le `label` correspond au `subType`
 *  d'un Sort d'Arcane (`domainOf`). Son id est fermé sur l'union générée (`Id<'domain'>`). */
export type DomainData = EntreeDe<typeof domainsDef>;
/** Sort (LDB 46-50), son id fermé sur l'union générée (`Id<'spell'>`). */
export type SpellData = EntreeDe<typeof spellsDef>;

/** Signe astral (ADE II 3), une rangée du Tableau des Signes astrologiques (`stars.json`). */
export type StarData = RangeeDe<typeof signesAstrologiques>;
/** Lieu (Glorieux Reikland, LDB) : hiérarchie par `parent` (label d'un autre lieu). */
type LocationData = EntreeDe<typeof locationsDef>;
/** Ouvrage WFRP4 référencé (bibliographie). `desc` = présentation en texte/Markdown (règle 5). */
export type BookData = EntreeDe<typeof booksDef>;
/** Une espèce du plan de bestiaire (`planDeBestiaire.json`, #2993) : la base humanoïde à sa race de rendu, un corps
 *  de générateur, ou omise et son motif ; l'échelle d'art de qui porte un corps. */
type PlanDEspece = EntreeDe<typeof planDeBestiaireDef>;

import { indexParChamp, indexParId, memoParVersion } from './versionDataset';
/** Mémo d'une vue dérivée d'un dataset vivant (#1692). */

export const characteristics = datasetDe<typeof characteristicsDef>(characteristicsJson);
/** Abréviation FR AFFICHÉE d'une caractéristique à jet (« CC », « Ag »…), dérivée de `characteristics.json`
 *  par `id` (jamais recopiée en dur dans l'UI — `CharKey` reste un id opaque, cf. engine/types.ts). */
export const charAbr = (k: CharKey): PlayerText => charAbrSousCatalogue(k, catalogueDuProcessus());
/** La caractéristique à jet qu'abrège un sigle imprimé (« F », « FM »), casse ignorée — inverse de
 *  `charAbr`, lu par la saisie d'un Indice relatif (`lireIndiceRelatif`). */
export function caracDuSigle(sigle: string, cat: Catalogue): CharKey | undefined {
  const characteristics = collectionDuCatalogue('characteristics', cat);
  return charKeySchema.safeParse(characteristics.find((c) => c.nature === 'roll' && c.abr != null && norm(c.abr) === norm(sigle))?.id).data;
}

export const species = datasetDe<typeof speciesDef>(speciesJson);
export const classes = datasetDe<typeof classesDef>(classesJson);
export const careers = datasetDe<typeof careersDef>(careersJson);
export const careerLevels = datasetDe<typeof careerLevelsDef>(careerLevelsJson);
export const skills = datasetDe<typeof skillsDef>(skillsJson);
export const talents = datasetDe<typeof talentsDef>(talentsJson);
export const etats = datasetDe<typeof etatsDef>(etatsJson);
/** Procédures / options de jeu (Sombre Pacte, modes d'attaque/défense, Empoignade, Focalisation
 *  étendue…) — prose du livre ADRESSÉE au `Source/` (`descRef`, #1887) ou inline (`desc`, stock
 *  `PROSE_INLINE_TOLEREE`), app-owned. Routées en tooltip
 *  `CodexRef` (catégorie `regles`). */
export type RegleData = EntreeDe<typeof reglesDef>;
/** Une valeur que le livre chiffre, lue par `engine/reglesChiffrees.ts`. */
export const regles = datasetDe<typeof reglesDef>(reglesJson);
/** Tables numériques de Disponibilité & de Troc (LDB 59 « Faire son marché » p.290-291) — app-owned
 *  éditable ; consommé par `engine/disponibilite` (mêmes références). */
export const disponibilite = datasetDe<typeof disponibiliteDef>(disponibiliteJson);
/** Barèmes de la récolte d'une créature, lus par `engine/harvest`. ZI 13 l.275-316, l.389-406 */
export const recolte = datasetDe<typeof recolteDef>(recolteJson);
/** Maladie (LDB 20), son id fermé sur l'union générée (`Id<'maladie'>`) ; le cycle vit dans `engine/disease`. */
export type DiseaseDef = EntreeDe<typeof maladiesDef>;
export const maladies = datasetDe<typeof maladiesDef>(maladiesJson);
/** La Maladie `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`), comme `findTraitById`. */
export function findDiseaseById(id: string): DiseaseDef | undefined {
  return entreeDe('maladies', id, catalogueDuProcessus());
}
/** Libellé d'affichage d'une Maladie par son id (repli sur l'id). */
export function diseaseLabel(id: string): PlayerText {
  return dataLabel(findDiseaseById(id)?.label, id);
}
// Traits app-owned — TOUT dans `traits.json` ; chaque entrée garde sa vraie `source`.
export const traits = datasetDe<typeof traitsDef>(traitsJson);
const traitParLabelMinuscule = memoParIdentite((cat: Catalogue) =>
  new Map(collectionDuCatalogue('traits', cat).map((t) => [t.label.toLowerCase(), t])));

export const traitIdByLabel = (label: string, cat: Catalogue): string =>
  traitParLabelMinuscule(cat).get(label.toLowerCase())?.id ?? slugId(label);

/** Le Trait `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`), comme `findSpellById`. */
export function findTraitById(id: string): TraitData | undefined {
  return entreeDe('traits', id, catalogueDuProcessus());
}
export const qualities = datasetDe<typeof qualitiesDef>(qualitiesJson);
/** Jeux de taverne (NADJ 16), servis par régime par `findTavernGameById` (`engine/tavernGame.ts`). */
export const TAVERN_GAMES = datasetDe<typeof tavernGamesDef>(tavernGamesJson);
export const fabricationAtouts = (): QualityData['id'][] => objetsSousCatalogue.fabricationAtouts(catalogueDuProcessus());
/** Symptômes de maladie (LDB 20) — entités de DONNÉE éditables au Codex (passive/onTick/capabilities). */
export const symptoms = datasetDe<typeof symptomsDef>(symptomsJson);
/** Le symptôme `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`). */
export const findSymptomById = (id: string): SymptomData | undefined => entreeDe('symptoms', id, catalogueDuProcessus());
/** Libellé FR d'un symptôme par son id (repli sur l'id si inconnu). */
export const symptomLabel = (id: string): PlayerText => dataLabel(findSymptomById(id)?.label, id);
/** Les paliers de SÉVÉRITÉ d'une instance de symptôme, dans l'ordre CROISSANT (LDB 20 l.157 « (Modéré) »,
 *  l.170 « (Grave) ») — SOURCE UNIQUE de l'énumération (canaux `passiveBySeverity`/`difficultyBySeverity`,
 *  atelier du Codex). La LOGIQUE reste keyée par ces ids ; leur AFFICHAGE vit sur le nœud
 *  `symptomSeveritySchema` (`schemas/grammaire/valeurs/enums.ts`), lu par `libelleDeValeur`. */
export const SYMPTOM_SEVERITIES = ['moderee', 'grave'] as const;
// Mutations (entités) + Tables de Corruption (plages de leur dé → réf), DÉCOUPLÉES (cf. data/mutations.ts) —
// app-owned éditables au Codex. Le runtime du tirage (`rollMutation`) vit dans `mutations.ts`.
/** Mutation au catalogue (LDB 19), son id fermé sur l'union générée de `mutations.json`. */
export type MutationData = EntreeDe<typeof mutationsDef>;
export const mutations = datasetDe<typeof mutationsDef>(mutationsJson);
export const mutationTables = datasetDe<typeof tablesDeCorruption>(mutationTablesJson);
/** Tables d'EFFETS référençables (`tables.json`, tirées par l'op `rollTable` variante `table: { id }`) —
 *  chargement et recherche par id dans `data/effectTables.ts`, depuis le schéma du dataset. */
export { effectTables, findEffectTableById, rangeesNommees } from './effectTables';
import { rangeesNommees } from './effectTables';
const mutationParId = indexParId('mutations', mutations);
/** Résout une Mutation (entité) par son `id` STABLE — lookup DONNÉE sans cycle (le résolveur de tirage
 *  `mutationById` de `data/mutations` importe le moteur → réservé au runtime de corruption). */
export function findMutationById(id: string | null | undefined): MutationData | undefined {
  return mutationParId(id);
}
/** AA 10 l.175-193 ; ADE II 08 l.235-247. */
export const siegeEngines = () => catalogueDesEngins;

/** AA 02 l.17, l.21 */
export const trappingsEffectifs = (): TrappingData[] => collectionDuCatalogue('trappings', catalogueDuProcessus());


export const trappingsInstanciables = (): TrappingData[] => trappingsInstanciablesSousCatalogue(catalogueDuProcessus());
/** `ouvertParSaRegle` du catalogue sur `catalogueDuProcessus()` (#5069, fossile 3). */
export const ouvertParSaRegle = (e: CareerData | SpeciesData | TrappingData): boolean => ouvertSousLeCatalogue(e, catalogueDuProcessus());
/** `offertASonEdition` du catalogue sur `catalogueDuProcessus()`. */
export const offertASonEdition = (e: { readonly source: { readonly book: string } }, edition: string): boolean => offertSousLeCatalogue(e, edition, catalogueDuProcessus());
export function bandesDe(trappingId: string): readonly TrappingData[] {
  return objetsSousCatalogue.bandesDe(trappingId, catalogueDuProcessus());
}

export const trappingsEnVente = (): TrappingData[] => objetsSousCatalogue.trappingsEnVente(catalogueDuProcessus());

export const findTrappingEnVente = (id: string): TrappingData | undefined =>
  objetsSousCatalogue.findTrappingEnVente(id, catalogueDuProcessus());
/** LDB 63 l.39-58 */
export const emplacementsDesPiecesDuCatalogue = memoParIdentite((cat: Catalogue) =>
  emplacementsDesPieces(collectionDuCatalogue('trappings', cat), (id) => objetsSousCatalogue.matiereDuGroupe(id, cat)));
/** Véhicules / embarcations à coque — FOYER UNIQUE app-owned (data-driven). Trois facettes par
 *  enregistrement (achat / voyage / coque) ; cf. `VehicleData`. La facette `travel` est lue par
 *  `engine/travel` ; les facettes `purchase`/`hull` par le marché et les incidents/combat. */
export const vehicles = datasetDe<typeof vehiclesDef>(vehiclesJson);
const vehiculeParId = indexParId('vehicles', vehicles);
export const findVehicleById: (id: string) => VehicleData | undefined = vehiculeParId;

/** Archétypes de marchand (#2, donnée éditable — aucun archétype en dur dans le code) — FOYER UNIQUE
 *  app-owned, indexé par `findMerchantArchetypeById` :
 *  ajouter un archétype = une entrée JSON ici, rien d'autre. */
export const MERCHANT_ARCHETYPES = datasetDe<typeof merchantsDef>(merchantsJson);
export const findMerchantArchetypeById: (id: string) => MerchantArchetypeDef | undefined = indexParId('merchants', MERCHANT_ARCHETYPES);

/** Structures destructibles de siège (ADE II 8) — catalogue app-owned éditable au Codex. Modèle à PV
 *  calqué sur la facette `hull` des véhicules ; lu par `engine/structures.ts` (`structureCombatant`). */
export const structures = datasetDe<typeof structuresDef>(structuresJson);
const structureParId = indexParId('structures', structures);
export const findStructureById: (id: string) => StructureData | undefined = structureParId;
/** Apparence de RENDU des structures (murs/portes) — donnée pure, découplée des règles ci-dessus. */
export const structureAppearances = datasetDe<typeof structureAppearanceDef>(structureAppearanceJson);
/** Apparence PARTAGÉE d'une structure d'arête (mur/porte), au type de son schéma (`schemas/defs/scene/structureAppearance.ts`). */
export type StructureAppearanceDef = EntreeDe<typeof structureAppearanceDef>;

/** ADE II 08 l.13-321. */
const massBattle = datasetDe<typeof massBattleDef>(massBattleJson);
export const massBattlePowerEstimate = massBattle.powerEstimate;
export const massBattleMightModifiers = massBattle.mightModifiers;
export const massBattleStructures = massBattle.structures;
export const massBattleTravaux = massBattle.travaux;
export const massBattleHazards = massBattle.hazards.entries;
/** Le dé des Facteurs environnementaux (ADE II 08 l.311), lu sur leur nœud à l'appel. */
export const massBattleHazardsDie = (): DeDeTable => deDeLaTableTiree(massBattle.hazards);

/** LES matières du monde (#1686) — donnée pure, UN document, le domaine PORTÉ par l'entrée. */
export const materials = datasetDe<typeof materialsDef>(materialsJson);

/** LES terrains du monde (#1690) — règle (franchissabilité, raccord, opacité, bâti) ET rendu (teinte,
 *  rampe, recette, décor posé, bloc plein) dans UNE entrée. Binding muté EN PLACE par `setDataset`
 *  (`data/overrides.ts`) : la façade `src/noyau/monde/terrain` et le catalogue de rendu le lisent VIVANT. */
export const terrains = datasetDe<typeof terrainsDef>(terrainsJson);
/** Les familles de kit 3D de toit, une par modèle `toit--<famille>` (`kitDeToitSchema`, `kit` d'une couverture). */
export type KitDeToit = NonNullable<RoofMaterialDef['kit']>;

/** Les types de bâtiment (#1715), au catalogue de donnée vivante. */
export const buildings = datasetDe<typeof buildingsDef>(buildingsJson);
/** Le catalogue des modèles de bâtiment, au catalogue de donnée vivante. */
export const modelesDeBatiment = datasetDe<typeof modelesDeBatimentDef>(modelesDeBatimentJson);

/**
 * Les matières d'UN domaine — vue DÉRIVÉE du document, jamais un second catalogue, et jamais un
 * SNAPSHOT : la fonction balaie `materials` À L'APPEL. Le tableau est le seul binding partagé, splicé
 * en place par `setDataset` (`data/overrides.ts`) ; une vue évaluée au niveau module aurait figé les
 * entrées d'avant l'édition. Coût mesuré du balayage de 16 entrées au cardinal réel du rendu
 * (18 026 lookups, 65 scènes) : +4,1 ms contre un index `Map` (#1686 lot 3a-1).
 * Apparences servies : `prop` (recettes volumiques de décor), `roof` (couvertures + plan vu du
 * dessus), `relief` (falaises/rampes/tabliers/piliers/POV), `couleur` (nuancier de la palette des personnages).
 */
export const matieresDe = <D extends MaterialDomain>(domain: D): MatiereDe<D>[] =>
  materials.filter((m): m is MatiereDe<D> => m.domain === domain);

/** Matières POSABLES sur une masse de toit : les entrées de domaine `roof` que la DONNÉE déclare
 *  couvrantes (`couverture`) — SOURCE UNIQUE du validateur de scène (`noyau/validateScene.ts`) et des
 *  sélecteurs de l'éditeur, qui vivent dans deux couches et ne peuvent pas
 *  s'importer l'une l'autre. Lecture VIVANTE, comme `matieresDe`. */
export const matieresCouvrantes = (): RoofMaterialDef[] => matieresDe('roof').filter((m) => m.couverture);

/** Les tables de Localisation des coups (`localisation.json`), par forme de corps. */
export const tablesDeLocalisation = datasetDe<typeof localisationDef>(localisationJson);
/** Lumière, visibilité et météo des regards Godot. */
export const ambiance = datasetDe<typeof ambianceDef>(ambianceJson);

/** Taille de navire MDG (catégorie dérivée de la LONGUEUR, tableau CARACTÉRISTIQUES DE BATEAU STANDARD,
 *  MDG 12 l.122-131 : 1-10 m Minuscule … 81 m+ Monstrueuse) — ids stables des bandes d'installation. */
export type ShipSize = 'minuscule' | 'tres-petite' | 'petite' | 'moyenne' | 'grande' | 'enorme' | 'monstrueuse';
/** Trait naval ou Amélioration (`naval-traits.json`), keyé par id STABLE (`NavalTraitRef.id`). */
type NavalTraitData = EntreeDe<typeof navalTraitsDef>;
/** Traits & Améliorations de navire (MDG 12) — catalogue app-owned éditable au Codex. La DONNÉE (`desc`
 *  verbatim + effet) vit ici ; `engine/navalTraits.ts` ne fait que la LIRE (aucune valeur codée en dur).
 *  `kind` distingue Trait (construction) et Amélioration (ajout/retrait) ; `ranked` = prend un Indice
 *  (« Renforcé 2 », « Peu maniable 1 »). L'EFFET mécanique passe par la langue UNIQUE des ops (`passive: OpPassive[]`,
 *  MÊME vocabulaire/éditeur que traits & mutations) — `ap` (Blindage → PA de coque), `moveMod` (Lissage → M),
 *  `skillDRBonus` (Peu maniable → DR des Tests de Voile/Ramer). Restent en CHAMP DE DOMAINE les sous-systèmes
 *  navire hors vocabulaire combattant : `ram` (Bélier → collision proue/frontale) et `structure` (Plat-bord →
 *  couvert de pont, arêtes du pourtour). Absent = pas d'effet mécanisé ou déjà baké dans les colonnes du véhicule
 *  (Renforcé/Solide → E/B). */
export const NAVAL_TRAITS = datasetDe<typeof navalTraitsDef>(navalTraitsJson);
const traitNavalParId = indexParId('navalTraits', NAVAL_TRAITS);
/** Entrée du catalogue pour une réf par id STABLE (`NavalTraitRef.id`) — l'Indice vit dans `NavalTraitRef.value`,
 *  PAS dans la clé (jamais un parsing de libellé « Renforcé 2 »). PUR. */
export function findNavalTrait(id: string): NavalTraitData | undefined {
  return traitNavalParId(id);
}
/** Index des ports de la Mer des Griffes (#217, MDG 15 l.441-506) — catalogue app-owned éditable au
 *  Codex, consommé PAR RÉFÉRENCE depuis un lieu de la carte du monde (`MapPlace.port.ref`,
 *  `noyau/worldMap.ts`). `production`/`surplus`/`demande` sont keyés par id de la voie `mer` de `cargoes.json`
 *  (+ marqueurs `commerce-mer`/`minimum-vital`), même vocabulaire que `PortProfile` (`engine/seaVoyage.ts`). */
export type NavalPortData = EntreeDe<typeof navalPortsDef>;
export const navalPorts = datasetDe<typeof navalPortsDef>(navalPortsJson);
const portNavalParId = indexParId('navalPorts', navalPorts);
export function findNavalPortById(id: string): NavalPortData | undefined {
  return portNavalParId(id);
}

/** LOT 1 #422 : 4 datasets NAVAUX de contenu (tables MDG 12/13/15) exposés au Codex — mêmes garanties
 *  de référence LIVE (singleton ESM, même fichier physique relu par `engine/seaNavigation.ts`,
 *  `engine/seaWeather.ts`, `engine/shipBuild.ts`) que `WATER_EXPOSURE` ci-dessus. Types réutilisés DEPUIS le schéma zod (`schemas/defs/**`, porte
 *  `datasetDe`) — pas de redéclaration divergente. */
export const seaNavigation = datasetDe<typeof seaNavigationDef>(seaNavigationJson);
/** MDG 13 l.423-564 */
export const seaPerils = datasetDe<typeof seaPerilsDef>(seaPerilsJson);
export type SeaWeatherData = DatasetDe<typeof seaWeatherDef>;
export const seaWeather = datasetDe<typeof seaWeatherDef>(seaWeatherJson);
export const shipConstruction = datasetDe<typeof shipConstructionDef>(shipConstructionJson);
/** Événements de bord et d'escale, Voyage rapide (MDG 15 l.32-262), lus par `engine/seaVoyage.ts`. */
export type SeaEventsData = DatasetDe<typeof seaEventsDef>;
export const seaEvents = datasetDe<typeof seaEventsDef>(seaEventsJson);

/** MSRC 07 */
export const riverNavigation = datasetDe<typeof riverNavigationDef>(riverNavigationJson);
/** EER 014 l.7-45 */
export const airNavigation = datasetDe<typeof airNavigationDef>(airNavigationJson);

/** Règles de négoce (#3433) : MDG 15 maritime, MSRC 13 terrestre — lues par `engine/seaVoyage.ts`,
 *  `engine/landCargo.ts` et `engine/cargo.ts`. */
export type SeaCargoData = DatasetDe<typeof seaCargoDef>;
export const seaCargo = datasetDe<typeof seaCargoDef>(seaCargoJson);
/** Paies et constats du bord qui déplacent le Moral d'équipage. MDG 14 l.133-178 */
export const crewMorale = datasetDe<typeof crewMoraleDef>(crewMoraleJson);
export const landCargo = datasetDe<typeof landCargoDef>(landCargoJson);
/** Règles de la contrebande. Salzenmund 69 l.35-42 ; Salzenmund 71 l.9-113 */
export const contrebande = datasetDe<typeof contrebandeDef>(contrebandeJson);

/** Vocabulaire des SERVICES de lieu (#343, `lieux-services.json`) — catalogue EXTENSIBLE désigné par
 *  `ref('serviceDeLieu')` (`MapPlace.services[].kind`, et `PlacePoi.service` hors des établissements du lieu) et résolu par `placeServices`
 *  (`src/noyau/worldMap.ts`). `port`/`marche` y donnent le libellé, l'icône et le fond par défaut du port et du
 *  marché d'un lieu, qui gardent leur propre schéma riche — id STABLE → libellé/icône d'affichage du hub de lieu. */
export const lieuxServices = datasetDe<typeof lieuxServicesDef>(lieuxServicesJson);
/** Chanson de marins (MDG 09 l.218-248), payload du Talent Chanson de marin ; ses ops jouées par `chanterLaChanson`
 *  (`noyau/combat/gestes/equipage`). */
export type SeaShantyData = EntreeDe<typeof seaShantiesDef>;
export const seaShanties = datasetDe<typeof seaShantiesDef>(seaShantiesJson);
const chansonMarinParId = indexParId('seaShanties', seaShanties);
export function findSeaShantyById(id: string): SeaShantyData | undefined {
  return chansonMarinParId(id);
}
/** Rôles d'équipage naval (MDG 14 « Tests d'équipage ») — catalogue app-owned éditable au Codex.
 *  Chaque rôle mappe une (ou plusieurs, ex. Mousse = Voile/Ramer → meilleure) Compétence par `id` STABLE
 *  (+ `spec` pour Artilleur/Cuisinier/Chansonnier). Le `desc` est le verbatim de la colonne « Tâches ».
 *  Solde d'un rôle (MDG 14 l.293-302 « Exemples de mercenaires ») : coûts quotidien/hebdomadaire
 *  verbatim ; `source` = correspondance RAW explicite, `maison` = correspondance arbitrée. #216 */
export type CrewRoleData = EntreeDe<typeof crewRolesDef>;
/** Type de Test d'équipage — MDG 14. Sa `rule` ADRESSE le passage MDG 14 (`cibleCodex`) ; l'ENJEU AFFICHÉ
 *  est le descripteur d'EFFET du `kind` joué (`stakes.json`, cascade `voyage`, `voyageStakeRef`). */
export type CrewTestTypeData = DatasetDe<typeof crewTestTypesDef>['types'][number];
/** Station à bord d'un véhicule (`stations.json`) : cible de `ShipCrewHit.crewTarget.stations`, de
 *  `vehicles.json › stations` et de `Combatant.station`. */
export type StationData = EntreeDe<typeof stationsDef>;
export const stations = datasetDe<typeof stationsDef>(stationsJson);
const stationParId = indexParId('stations', stations);
export const findStation: (id: string) => StationData | undefined = stationParId;
export const crewRoles = datasetDe<typeof crewRolesDef>(crewRolesJson);
const roleEquipageParId = indexParId('crewRoles', crewRoles);
export const findCrewRoleById: (id: string) => CrewRoleData | undefined = roleEquipageParId;
export const crewTestTypes = datasetDe<typeof crewTestTypesDef>(crewTestTypesJson).types;
const testEquipageParId = indexParId('crewTestTypes', crewTestTypes);
export const findCrewTestTypeById: (id: string) => CrewTestTypeData | undefined = testEquipageParId;
/** Groupes d'objet app-owned (taxonomie `subType` id-ifiée) — éditable au Codex. */
export const weaponGroups = datasetDe<typeof weaponGroupsDef>(weaponGroupsJson);
export const groups = datasetDe<typeof groupsDef>(groupsJson);
// Bestiaire APP-OWNED — TOUT dans `creatures.json` ; chaque entrée garde sa vraie `source`.
export const creatures = datasetDe<typeof creaturesDef>(creaturesJson);
// Sorts app-owned (Magie Mineure/Arcanes, Bénédictions, Miracles…) — TOUT dans `spells.json` ; chaque sort
// garde sa vraie `source`.
export const spells = datasetDe<typeof spellsDef>(spellsJson);
/** Manœuvres app-owned (attaques naturelles activées — LDB 85) : ENTITÉ de 1ʳᵉ classe éditable au Codex,
 *  effets en GameOp. Octroyées aux créatures via `TraitData.grantsManeuvers` ; résolues par id. */
export const maneuvers = datasetDe<typeof maneuversDef>(maneuversJson);
/** Niveaux de lumière ambiante app-owned (brouillard de guerre) : `scalar` 0..1 (assombrissement du
 *  rendu) + `baseSightTiles` (rayon de vue de base en cases — réglage MAISON : le LDB ne stat pas la
 *  portée de vue). Édité au Codex. `Scene.ambientLight` réfère un `id` (ou `auto` = suit l'horloge). */
export const lightLevels = datasetDe<typeof lightLevelsDef>(lightLevelsJson);
/** TON de lumière app-owned (#1245, L4) : l'APPARENCE d'une source PONCTUELLE — couleur, part
 *  d'intensité (facteur du calage anti-saturation du rendu, jamais une intensité absolue) et
 *  vacillement optionnel. Aucune conséquence de règle : le moteur ne connaît d'une source que son
 *  RAYON (LDB 74). Référencé par `tone` (prop, instance de scène, op `light`, `ActiveEffect.light`) ;
 *  absent = `flamme`. Résolu au bord du RENDU. */
export const lightTones = datasetDe<typeof lightTonesDef>(lightTonesJson);
/** RENDU d'un coup, d'une incantation ou d'une zone d'effet (#3771, #3783) : couleur, et par phase (départ, impact,
 *  manque, parade, zone) le visuel que l'hôte dessine et le son du registre (`schemas/sons/defs`) ; le projectile, sa vitesse et
 *  sa cloche. Référencé par `rendu` (Groupe d'arme, objet, forme d'arme, Domaine, Type de Souffle, manœuvre). Aucune conséquence de
 *  règle. Résolu par `effetsDeLAppel` (`src/noyau/effetsDeLAppel.ts`). */
export const rendus = datasetDe<typeof rendusDef>(rendusJson);
export type { PropData } from './schemas/props.types';
export const props = datasetDe<typeof propsDef>(propsJson);
/** Type de décor par id — `undefined` en entrée rend `undefined` : une entité qui ne NOMME aucun type
 *  n'en résout aucun, exactement comme une ref hors registre (#877). */
export const findPropById = indexParId('props', props);
/** Un type de décor rend-il en VOLUME (recette authorée) plutôt qu'en billboard sous `cat` ? Le marqueur `volume`
 *  (`defs/scene/props.ts`), le MÊME que lit le schéma de scène (`defs-scenes/scene.ts`) : l'émetteur de décor et
 *  l'inspecteur le lisent ici. `ref` absente = aucun type résolu, donc aucun volume : la même absence qu'une ref hors
 *  registre (#877). */
export const refEstVolumique = (ref: string | undefined, cat: Catalogue = catalogueDuProcessus()): boolean => ref !== undefined && porteLeMarqueur('prop', 'volume', ref, cat);
/** Matière de rendu d'une recette volumique de décor, par id — lecture VIVANTE du document (`matieresDe`),
 *  jamais un index cuit au chargement. Unicité des ids sur tout le périmètre des matières (#1686). */
export const findPropMaterialById = (id: string): PropMaterialData | undefined => matieresDe('prop').find((m) => m.id === id);
/** Teinte d’objet par id — lecture vivante du catalogue, absence si l’id est inconnu. */
export const findTeinteById = (id: string | undefined): TeinteDObjet | undefined => matieresDe('objet').find((m) => m.id === id);
/** Couleur nommée du nuancier, par id, sous `cat` ; absente si l'id n'en nomme aucune. */
export const findCouleurById = (id: string, cat: Catalogue = catalogueDuProcessus()): CouleurNommee | undefined =>
  couleurDe(id, cat);
/** Domaines de magie app-owned (LDB 48) — ENTITÉ éditable au Codex (attributs en données : onHit,
 *  projectile, post-incantation). Le RUNTIME résout par `id` STABLE (= `SpellData.domain.id`, cf.
 *  `findDomainById`). */
export const domains = datasetDe<typeof domainsDef>(domainsJson);
/** Le Domaine `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`), comme `findSpellById`. */
export function findDomainById(id: string | null | undefined): DomainData | undefined {
  return entreeDe('domains', id, catalogueDuProcessus());
}
/** Un axe du catalogue `axes.json` (#409) — vue TS de son schéma zod. */
export type AxisData = EntreeDe<typeof axesDef>;
/** Catalogue des axes de forces/faiblesses (mécanique MAISON, #409) : socle de base (`core`) +
 *  exemples de scénario (négoce/ingénierie/navigation). `derivation` liste des ids STABLES de
 *  `skills.json`/`talents.json` — résolus par `axisScore` (`src/engine/axes.ts`). Intégrité des ids
 *  vérifiée par `axes-integrity.test.ts` (patron `book-source-integrity.test.ts`). */
export const allAxes = datasetDe<typeof axesDef>(axesJson);
/** Le dé du Tableau de couleur des yeux (`eyes.json`, LDB 05 l.744) ; les rangées vivent dans le document de chaque race. */
export const tableauDesYeux = datasetDe<typeof couleurDesYeux>(eyesJson);
/** Le dé du Tableau de couleur des cheveux (`hairs.json`, LDB 05 l.758) ; les rangées vivent dans le document de chaque race. */
export const tableauDesCheveux = datasetDe<typeof couleurDesCheveux>(hairsJson);

/** Calendrier impérial — tables de CONTENU éditables au Codex (cf. `engine/clock.ts` pour la mécanique). */
export const calendarMonths = datasetDe<typeof calendarMonthsDef>(calendarMonthsJson);
export const calendarIntercalary = datasetDe<typeof calendarIntercalaryDef>(calendarIntercalaryJson);
export const calendarWeekdays = datasetDe<typeof calendarWeekdaysDef>(calendarWeekdaysJson);
export const calendarPhases = datasetDe<typeof calendarPhasesDef>(calendarPhasesJson);
/** Table de Météo de voyage TERRESTRE (EDOC 8). `saisons` = plages du dé `die` → météo par saison ;
 *  `conditions` = EFFETS par météo (mêmes formes de donnée que `sea-weather.json`). Éditable au Codex. */
const weatherData = datasetDe<typeof weatherDef>(weatherJson);
/** 1 entrée par saison, `entries` = plages de son dé `die` → météo (lecture par `weatherFromRoll`, `weatherDie`). */
export const weather = weatherData.saisons;
/**
 * Libellé d'affichage d'une SAISON (`Season`, `src/engine/travelStages.ts`) — SOURCE UNIQUE, keyée par
 * l'id STABLE : le nom FR vit dans la donnée éditable (`weather.json › saisons[].label`), jamais en
 * table d'écran. Même patron que `specLabel`/`refLabel` ci-dessous. Une saison sans fiche météo n'a
 * pas de nom à afficher : elle est NOMMÉE par sa clé plutôt que passée sous silence.
 */
export function seasonLabel(id: string): PlayerText {
  return libelleOuAbsence(saisonParId(id), 'saison', id);
}

/** Effets par météo (visibilité, mods de tir, poudre, Tests physiques, plafond de mouvement…). */
export const weatherConditions = weatherData.conditions;
/** Températures de la météo, terre et mer (cadence et difficulté du Test d'Exposition, eau du jour en mer). */
export const weatherTemperatures = weatherData.temperatures;
/** Caractéristiques réputées « physiques » (liste MAISON, EDOC 8 l.82 non chiffrée), lues à l'appel. */
export const weatherPhysicalTestChars = (): CharKey[] => weatherData.physicalTestChars;
/** Textes d'aide de la création (conventions de noms, espérance de vie, tailles moyennes, Ambitions), LDB 05 l.596-787 ;
 *  les jets d'Âge et de Taille vivent dans le document de chaque race (`races.json`). */
export const details = datasetDe<typeof detailsDef>(detailsJson);
/** Semences d'une scène NEUVE (#1716) — lues par `emptyScene` (`noyau/monde/scene.ts`), éditables au Codex. */
export const semencesDeScene = datasetDe<typeof semencesDeSceneDef>(semencesDeSceneJson);
/** Défauts du COMPILATEUR de scène (#1716) — lus par `mapSpec.ts`/`buildBoardingScene`, éditables au Codex. */
export const defautsDeCompilation = datasetDe<typeof defautsDeCompilationDef>(defautsDeCompilationJson);
/** Les rangées du Tableau des Signes astrologiques (`stars.json`). */
export const stars: StarData[] = rangeesDe<typeof signesAstrologiques>(starsJson);
/** Le dé du Tableau des Signes astrologiques, lu à l'appel. */
export const starDie = (): DeDeTable => creationSousCatalogue.starDie(catalogueDuProcessus());
/** Le dé qui départage les variantes d'un même seuil (`StarData.sub`), lu à l'appel. */
export const starSubDie = (): DeDeTable => deDeLaTableTiree(starsJson.sub);
/** Les 5 demeures célestes (ADE II 3 l.502-512, « Déterminer les demeures célestes ») — ossature
 *  narrative du thème astral (flavor pur, aucun effet mécanique). `rand` = borne haute de sa bande imprimée (l.504-512). */
export const celestialHouses = datasetDe<typeof astrologyDef>(astrologyJson);
/** Apparences d'espèce (app-owned, éditable) — lues par le Codex (`noyau/codex/categories/tables.ts`), la
 *  composition (`noyau/apparence/composition.ts`) et `scripts/personnage-3d/base/`. */
export const raceAppearance = datasetDe<typeof raceAppearanceDef>(raceAppearanceJson);
/** Le plan de bestiaire (`planDeBestiaire.json`, #2993) : lu par la composition d'un combattant
 *  (`noyau/apparence/combattant.ts`) et par `scripts/personnage-3d/base/`. */
export const planDeBestiaire: PlanDEspece[] = datasetDe<typeof planDeBestiaireDef>(planDeBestiaireJson);
/** Carrures (`gabarits.json`, #2972), résolues par `src/noyau/apparence/gabarit.ts`. */
export const gabarits = datasetDe<typeof gabaritsDef>(gabaritsJson);
/** Garde-robe des éléments 3D (`garde-robe.json`, #3114, #3113, #3111, #3116) : têtes, coiffures, tenues, emplacements, pièces, ensembles, emblèmes, variantes. */
export const gardeRobe = datasetDe<typeof gardeRobeDef>(gardeRobeJson);
/** Une ligne de la garde-robe. */
type EntreeDeGardeRobe = EntreeDe<typeof gardeRobeDef>;
/** Une ligne de la garde-robe, de nature `K`. */
export type LigneDeGardeRobe<K extends EntreeDeGardeRobe['kind'] = EntreeDeGardeRobe['kind']> = Extract<EntreeDeGardeRobe, { kind: K }>;
/** Lecteur d'une nature de la garde-robe par id ; une ligne d'une autre nature n'en est pas une. */
const parNature = <K extends LigneDeGardeRobe['kind']>(kind: K) => {
  const idx = indexParChamp<LigneDeGardeRobe, string>('gardeRobe', gardeRobe, (e) => (e.kind === kind ? e.id : undefined));
  return (id: string | null | undefined) => idx(id) as LigneDeGardeRobe<K> | undefined;
};
export const findPieceById = parNature('piece');
export const findTeteById = parNature('tete');
export const findCoiffureById = parNature('coiffure');
/** `ensembleDe` du catalogue sur `catalogueDuProcessus()` (#5070, fossile 3). */
export const findEnsembleParHabille = (habille: HabilleDEnsemble): LigneDeGardeRobe<'ensemble'> | undefined => ensembleDe(habille, catalogueDuProcessus());
/** `piecesDeLObjet` du catalogue sur `catalogueDuProcessus()` (#5070, fossile 3). */
export const piecesDeLObjet = (trappingId: string | undefined, locs?: readonly HitLocation[]): readonly PieceId[] =>
  piecesDeLObjetSousLeCatalogue(trappingId, locs, catalogueDuProcessus());
/** Presets de personnage entier (`presets-de-personnage.json`, #3086). */
export const presetsDePersonnage = datasetDe<typeof presetsDePersonnageDef>(presetsDePersonnageJson);
export const findPresetDePersonnageById = indexParId('presetsDePersonnage', presetsDePersonnage);
export const locations: LocationData[] = datasetDe<typeof locationsDef>(locationsJson);
/** Les factions du monde (`factions.json`, #5473). */
export const factions = datasetDe<typeof factionsDef>(factionsJson);
/** Les milieux où poussent herbes et ingrédients (`milieux.json`, MyEdO/game#5491). */
export const milieux = datasetDe<typeof milieuxDef>(milieuxJson);
/** Les terrains d'élection d'un Talent ou d'un Trait de marcheur (`terrains-d-election.json`). */
export const terrainsDElection = datasetDe<typeof terrainsDElectionDef>(terrainsDElectionJson);
/** Ce qui meut un véhicule (`propulsions.json`, #7491). */
export const propulsions = datasetDe<typeof propulsionsDef>(propulsionsJson);
/** Ce qui porte un trajet et une coque (`voies-de-deplacement.json`, #7491). */
export const voiesDeDeplacement = datasetDe<typeof voiesDeDeplacementDef>(voiesDeDeplacementJson);
/** Où porte un coup sur une coque (`localisations-de-coque.json`, #7491). */
export const localisationsDeCoque = datasetDe<typeof localisationsDeCoqueDef>(localisationsDeCoqueJson);
/** Les tables qui tirent la localisation d'un coup sur une coque (`tables-de-coque.json`, #7491). */
export const tablesDeCoque = datasetDe<typeof tablesDeCoqueDef>(tablesDeCoqueJson);
/** Les Critiques de chaque localisation de coque (`critiques-de-coque.json`, #7491). */
export const critiquesDeCoque = datasetDe<typeof critiquesDeCoqueDef>(critiquesDeCoqueJson);
/** Les lisières qu'une scène déclare autour de sa zone jouable (`lisieres.json`, MyEdO/game#6459). */
export const lisieres = datasetDe<typeof lisieresDef>(lisieresJson);
/** Les profils du voyage par Étapes (`profils-de-voyage.json`, MyEdO/game#6498). */
export const profilsDeVoyage = datasetDe<typeof profilsDeVoyageDef>(profilsDeVoyageJson);
/** Le réseau routier : relais, compagnies de diligences, péages et patrouilles (`reseau-routier.json`, MyEdO/game#7624). */
export const reseauRoutier = datasetDe<typeof reseauRoutierDef>(reseauRoutierJson);
/** Les générateurs composés (`generateurs.json`, MyEdO/game#7489). */
export const generateurs = datasetDe<typeof generateursDef>(generateursJson);
/** Les méthodes d'intrigue (`methodes-d-intrigue.json`). HEPG 51 */
export const methodesDIntrigue = datasetDe<typeof methodesDIntrigueDef>(methodesDIntrigueJson);
/** Les croissances d'un lieu (`croissances.json`, MyEdO/game#5480). */
export const croissances = datasetDe<typeof croissancesDef>(croissancesJson);
/** Les affaires d'une ville (`affaires-de-ville.json`, MyEdO/game#7769). */
export const affairesDeVille = datasetDe<typeof affairesDeVilleDef>(affairesDeVilleJson);
/** Les accords entre factions (`accords.json`, MyEdO/game#7712). */
export const accords = datasetDe<typeof accordsDef>(accordsJson);
/** Les genres d'artefact magique (`artefacts.json`, MyEdO/game#738). */
export const artefacts = datasetDe<typeof artefactsDef>(artefactsJson);
/** Les astres d'où un objet magique tire sa puissance (`astres.json`, MyEdO/game#738). */
export const astres = datasetDe<typeof astresDef>(astresJson);
/** Les jauges nommées (`jauges.json`). */
export const jauges = datasetDe<typeof jaugesDef>(jaugesJson);
/** Les sortes de Contact (`contacts.json`, MyEdO/game#7420). */
export const contacts = datasetDe<typeof contactsDef>(contactsJson);

/** Les Motivations (`motivations.json`). LDB 05 l.431-443 */
export const motivations = datasetDe<typeof motivationsDef>(motivationsJson);
/** Les sortes d'Ambition (`sortesDAmbition.json`). LDB 05 l.793-841 ; CRB 017 l.13-25, l.68-70 */
export const sortesDAmbition = datasetDe<typeof sortesDAmbitionDef>(sortesDAmbitionJson);
/** Un plan de carrière d'archétype (`plans-de-carriere.json`, #5600). */
export type PlanDeCarriere = EntreeDe<typeof plansDeCarriereDef>;
/** Les plans de carrière d'archétype (`plans-de-carriere.json`, #5600). */
export const plansDeCarriere: readonly PlanDeCarriere[] = datasetDe<typeof plansDeCarriereDef>(plansDeCarriereJson);
/** Un gabarit de créature (`creatureTemplates.json`, MyEdO/game#6005). */
export type GabaritDeCreature = EntreeDe<typeof creatureTemplatesDef>;
/** Les gabarits de créature (`creatureTemplates.json`, MyEdO/game#6005). */
export const creatureTemplates: readonly GabaritDeCreature[] = datasetDe<typeof creatureTemplatesDef>(creatureTemplatesJson);
/** Les doctrines tactiques de l'IA de combat (`doctrines.json`, #5599). */
export const doctrines = datasetDe<typeof doctrinesDef>(doctrinesJson);
export const books = datasetDe<typeof booksDef>(booksJson);
const livreParId = indexParId('books', books);
/** Résout un Livre par son `id` STABLE (cible de `source.book`) — `abbr`/`label` ne servent qu'à l'affichage. */
export function findBookById(id: string | null | undefined): BookData | undefined {
  return livreParId(id);
}
/** Libellé d'AFFICHAGE d'une réf de source (« Archives de l'Empire II p. 41 ») : titre du livre résolu
 *  par son `id` (l'id si inconnu), puis la page. */
export function sourceRefLabel(ref: Pick<SourceRef, 'book' | 'page'>): PlayerText {
  return sourceRefLabelSousCatalogue(ref, catalogueDuProcessus());
}
/** Culte/Dieu (LDB 41) : `id` = slug STABLE (« sigmar »), `label` = nom affiché (« Sigmar »), Bénédictions/
 *  Miracles en ids de sort, desc = lore en Markdown (Codex). Dataset éditable (Compendium). */
export type GodData = EntreeDe<typeof godsDef>;
export const gods = datasetDe<typeof godsDef>(godsJson);
/** Les documents de race : l'`id` de chacun est celui que porte `species.refChar`. */
export const races = datasetDe<typeof racesDef>(racesJson);
/** Prétirés officiels (fiches imprimées) — éditables au Codex ; la FABRIQUE (`heroDeFiche`)
 *  vit dans `pregens.ts`, qui consomme CE tableau (même référence → mutation live de l'éditeur). */
export const pregens = datasetDe<typeof pregensDef>(pregensJson);
/** Une entrée de `pregens.json` : la fiche imprimée d'un prétiré officiel, au type de son schéma (`schemas/defs/personnages/pregens.ts`). */
export type PregenDef = EntreeDe<typeof pregensDef>;
/** Tableau des Oups ! (LDB Maladresses) — app-owned éditable ; consommé par `oups.ts` (même référence). */
export const oups = rangeesDe<typeof tableauDesOups>(oupsJson);
/** Ce que la création offre en plus de ses étapes. DPG 19 l.95 ; HEPG 19 l.13 ; HEPG 20 l.5 */
export const optionsDeCreation = datasetDe<typeof optionsDeCreationDef>(optionsDeCreationJson);
/** Les documents du Tableau des Talents aléatoires (LDB 05 l.514-531), patron `mutationTables` : le dé est
 *  un champ de l'entrée-document — app-owned éditable au Codex (`setDataset`), même référence. */
export const talentsAleatoires = datasetDe<typeof tableDesTalentsAleatoires>(talentsAleatoiresJson);
/** Le document vivant que désigne le tirage d'une espèce. */
export const tableDeTalents = (table: TirageDeTalents['table']) => creationSousCatalogue.tableDeTalents(table, catalogueDuProcessus());
/** Les documents du Tableau des Classes et Carrières aléatoires (LDB 05 l.214-299), par `kind` : une colonne
 *  par colonne imprimée, les portions (MDG 09 l.9) et les variantes (AA 02 l.109-128) — app-owned éditable au
 *  Codex (`setDataset`), même référence. */
export const carrieresAleatoires = datasetDe<typeof tableDesCarrieresAleatoires>(carrieresAleatoiresJson);
/** LDB 05 l.210-214 ; MDG 09 l.9 */
export function tableDeCarrieres(colonne: string | undefined, avecPortion: boolean): { die: DeDeTable; entries: RangeeDe<typeof tableDesCarrieresAleatoires>[] } {
  return carrieresSousCatalogue.tableDeCarrieres(colonne, avecPortion, catalogueDuProcessus());
}
/** ADE I 07 l.9-23 ; Middenheim 09 l.57 ; AA 05 l.135-140 ; VDM 03 l.11 */
export function substitutionsDe(tiree: string, sp: SpeciesData): string[] {
  return carrieresSousCatalogue.substitutionsDe(tiree, sp, catalogueDuProcessus());
}
/** AA 02 l.109-128 ; VDM 03 l.17-31 */
export function varianteDe(tiree: string, sp: SpeciesData) {
  return carrieresSousCatalogue.varianteDe(tiree, sp, catalogueDuProcessus());
}
/** AA 02 l.109-113 ; VDM 03 l.17-19 ; ADE I 07 l.9-23 */
export function offreDuJet(sp: SpeciesData, jet: { id: string; second?: { id: string } }): string[] {
  return carrieresSousCatalogue.offreDuJet(sp, jet, catalogueDuProcessus());
}
/** Les documents du Tableau des Races aléatoires, un par table imprimée (LDB 04 l.93-101 ; NADJ 14 l.66-75 ;
 *  ADE II 02 l.112-121), chaque rangée l'espèce nominale de sa race — app-owned éditable au Codex (`setDataset`),
 *  même référence. */
export const especesAleatoires = datasetDe<typeof tableauDesRacesAleatoires>(especesAleatoiresJson);
/** La seule table du Tableau des Races aléatoires dont les races des rangées égalent `races`, lue à l'appel. */
export function tableDesRacesAleatoires(races: ReadonlySet<string>): (typeof especesAleatoires)[number] {
  return creationSousCatalogue.tableDesRacesAleatoires(races, catalogueDuProcessus());
}
/** Les documents du tableau corps ou esprit de la mutation, un par race (LDB 19 l.76-81 ; ADE II 02 l.172-177 ;
 *  NADJ 15 l.174) — app-owned éditable au Codex (`setDataset`), même référence ; chaque rangée tire l'une des deux
 *  natures (`affinerDataset` de `schemas/defs/sante/mutation-nature.ts`). */
export const mutationNature = datasetDe<typeof tableauDeLaNatureDeMutation>(mutationNatureJson);
/** Les documents du Tableau des cargaisons, un par voie et colonne saisonnière (MDG 15 l.404-418 ;
 *  MSRC 13 l.69-78) — app-owned éditable au Codex (`setDataset`), même référence. */
export const cargaisonsAleatoires = datasetDe<typeof tableauDesCargaisons>(cargaisonsAleatoiresJson);
/** Les tables de sites à fouiller (`sites.json`, Lustria 84 l.21-51), app-owned éditables au Codex (`setDataset`), même
 *  référence. */
export const tablesDeSites = datasetDe<typeof sitesDef>(sitesJson);

/** Résout un État par son `id` STABLE (`ConditionId`). */
export function findConditionById(id: string): EtatData | undefined {
  return entreeDe('etats', id, catalogueDuProcessus());
}

/** États PSYCHOLOGIQUES (LDB 21) — base app-owned éditable au Codex, prose ADRESSÉE au `Source/`
 *  (`descRef`, #1389 : première famille migrée). */
export const psychologies = datasetDe<typeof psychologyDef>(psychologyJson);
/** Résout un état psychologique par son `id` STABLE. Absent → undefined (folding inerte). */
export function findPsychologyById(id: string): PsychologyData | undefined {
  return entreeDe('psychologies', id, catalogueDuProcessus());
}
/** Libellé d'affichage d'un État par son id (repli sur l'id). SOURCE UNIQUE du nom d'État affiché. */
export function conditionLabel(id: string): PlayerText {
  return dataLabel(findConditionById(id)?.label, id);
}
/** Libellé d'affichage de la table des Critiques de Structure (rangée de tirage `TableRollLine`), lu VIVANT à l'appel. */
export const structureCriticalsLabel = (): PlayerText => dataLabel(structureCriticalsJson.label);
/** Libellé d'affichage d'un état psychologique par son `id`, repli sur l'id — délègue au
 *  résolveur de libellé GÉNÉRIQUE (`refLabel`), jamais une copie locale du motif `MAP.get(id)?.label ?? id`. */
export function psychologyLabel(id: string): PlayerText {
  return refLabel('psychologies', { id });
}
/** ids d'États du catalogue, dans l'ordre du dataset — vue VIVANTE (`memoParVersion`), reconstruite
 *  après une édition au Codex. */
export const conditionIds = memoParVersion('etats', () => etats.map((e) => e.id));
/** Résout une Espèce par son `id` STABLE (slug du libellé) — réf runtime/données (Combatant.species,
 *  pregens, draft). Le libellé ne sert qu'à l'affichage. */
export function findSpeciesById(id: string | undefined): SpeciesData | undefined {
  return id === undefined ? undefined : entreeDe('species', id, catalogueDuProcessus());
}
/** La création du livre de base 5e de chaque espèce du CRB, keyée par l'id de son espèce (`especesCrb.json`). CRB 008-012 */
export const especesCrb = datasetDe<typeof especesCrbDef>(especesCrbJson);
/** Les profils standard (`profilsStandardDe`) de `species.json`. */
export const profilsStandard = (): string[] => porteursSousCatalogue.profilsStandardDe(species);
/** La fiche spawnable non créature que désigne `id` : coque de `vehicles.json` (facette `hull`, MDG 13) ou engin du
 *  catalogue des engins de siège (AA 10, ADE II 08), réduite à son libellé et sa source ; la clé `definition` d'un élément 3D
 *  `vehicule` la nomme (#2987). */
export function findFicheDeVehicule(id: string): { readonly label: string; readonly source: { readonly book: string } | undefined } | undefined {
  const coque = findVehicleById(id);
  const fiche = (coque?.hull ? coque : undefined) ?? findSiegeEngineById(id);
  return fiche && { label: fiche.label, source: fiche.source };
}
export { premierOffert };
/** Ce qu'un effet NEUF sème avant tout choix d'auteur (`givePossession`, `startPursuit`, `setVessel`, `payerEnObjets`,
 *  Conditions `hasItem`, `tenant`, `presente` et `attitude`). */
export const creatureSemee = (): string => premierOffert(creatures, 'Créature semée par un effet neuf');
export const vehiculeSeme = (): string => premierOffert(vehicles, 'Véhicule semé par un effet neuf');
export const navireSeme = (): string => premierOffert(vehicles.filter((v) => v.ship), 'Navire semé par un effet neuf');
export const objetSeme = (): string => premierOffert(trappingsInstanciables(), 'Objet semé par un effet neuf');

/** Taille CONFÉRÉE par les talents d'espèce FIXES (une référence ARRÊTÉE, sans sélection, tirage ni choix résiduels — chip décoratif du créateur avant résolution complète, #572) :
 *  `sizeFromTalents` (engine/size.ts), sinon Moyenne. */
export function speciesSize(sp: SpeciesData): import('../engine/size').SizeCategory {
  return porteursSousCatalogue.speciesSize(sp, catalogueDuProcessus());
}
/** Tailles DISTINCTES (`speciesSize`) des espèces d'une race d'apparence, jointes par `species.refChar`
 *  (`races-keyspaces.test.ts`) : une seule est la Taille de la race ; aucune ou plusieurs, elle est indéterminée. */
export function taillesDeLaRace(race: string): import('../engine/size').SizeCategory[] {
  return [...new Set(species.filter((sp) => sp.refChar === race).map(speciesSize))];
}

/** LDB 05 l.208-214, l.314-316 ; MDG 09 l.9 */
export function careersForSpecies(sp: SpeciesData, ignoreRestrictions = false): CareerData[] {
  return carrieresSousCatalogue.careersForSpecies(sp, ignoreRestrictions, catalogueDuProcessus());
}
/** Résout une Carrière par son `id` STABLE. Le libellé ne sert qu'à l'affichage. */
export function findCareerById(id: string | undefined): CareerData | undefined {
  return id === undefined ? undefined : entreeDe('careers', id, catalogueDuProcessus());
}
export function entryKey(e: Record<string, unknown>): PlayerText {
  return entryKeySousCatalogue(e, catalogueDuProcessus());
}
export type { PorteurDeSexe } from './schemas/catalogue/libelles';
export function careerLabelFor(c: { career?: string } & PorteurDeSexe): PlayerText {
  return careerLabelForSousCatalogue(c, catalogueDuProcessus());
}
export function levelsForCareer(careerId: string): readonly porteursSousCatalogue.NiveauDeCarriere[] {
  return porteursSousCatalogue.levelsForCareer(careerId, catalogueDuProcessus());
}
export function skillIdByLabel(label: string, cat: Catalogue): string {
  const skills = collectionDuCatalogue('skills', cat);
  const skill = skills.find((s) => s.label === label) ?? skills.find((s) => s.label.toLowerCase() === label.toLowerCase());
  return skill?.id ?? slugId(label);
}
/** REGISTRE de la porte `byId` : type d'entité de la grammaire → index de son dataset par `id`
 *  STABLE. Un type y entre AVEC le lot qui migre son concept (patron `TYPES`,
 *  `schemas/grammaire/ref.ts`) — ce qui n'y est pas déclaré ne se résout pas par la porte. */
const PAR_ID = {
  skill: (id: string) => entreeDe('skills', id, catalogueDuProcessus()),
} satisfies Partial<Record<TypeEntite, (id: string) => unknown>>;
/** Types d'entité que la porte résout — sous-ensemble DÉCLARÉ de `TypeEntite`. */
export type TypeResolu = keyof typeof PAR_ID;
type EntiteDe<T extends TypeResolu> = NonNullable<ReturnType<(typeof PAR_ID)[T]>>;
/**
 * PORTE UNIQUE de résolution d'une entité par son `id` STABLE (#1463 L2) : le type d'entité
 * paramètre le lookup ET le type rendu ; `undefined` si l'id est absent de son dataset.
 * L'`id` est un `string` NU — l'id fermé `Id<'skill'>` se frappe à la porte zod, côté DONNÉE
 * (`idDe`, `schemas/grammaire/ref.ts`) ; le moteur, lui, porte des ids nus (`SkillInstance.id`).
 */
export function byId<T extends TypeResolu>(type: T, id: string): EntiteDe<T> | undefined {
  return PAR_ID[type](id) as EntiteDe<T> | undefined;
}
export type { SkillRef, TalentRef } from './schemas/catalogue/refFormatLivre';
export type { SkillRefDesignee } from './schemas/defs-scenes/communs';
/** Libellé d'affichage d'une `SkillRef` : « Langue (Magick) 63 », « Savoir (Au choix) 65 »,
 *  « Métier (Armurier ou Forgeron) 50 ». */
export function skillRefLabel(ref: SkillRef): PlayerText {
  return skillRefLabelSousCatalogue(ref, catalogueDuProcessus());
}
export function talentIdByLabel(label: string, cat: Catalogue): string {
  const collection = collectionDuCatalogue('talents', cat);
  const homonymes = collection.filter((t) => t.label === label);
  return (homonymes.find((t) => entreeDeLEdition(t, collection, coeurDeLaPartie(cat), cat)) ?? homonymes[0])?.id ?? slugId(label);
}
/** Le Talent `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`), comme `findSpellById`. */
export function findTalentById(id: string): TalentData | undefined {
  return entreeDe('talents', id, catalogueDuProcessus());
}
/** Libellé d'affichage d'une `TalentRef` : « Magie des Arcanes (Ghur) », « Maîtrise du combat 2 »
 *  (base+spec via `refLabel`, + niveau si ≥2). */
export function talentRefLabel(ref: TalentRef): PlayerText {
  return talentRefLabelSousCatalogue(ref, catalogueDuProcessus());
}
/** Sous-type d'une QUALITÉ (classification RAW : qualités d'Arme LDB 62, d'Armure LDB 63, d'Objet). */
export type QualitySubtypeData = EntreeDe<typeof qualitySubtypesDef>;
export const qualitySubtypes = datasetDe<typeof qualitySubtypesDef>(qualitySubtypesJson);
const sousTypeQualiteParId = indexParId('qualitySubtypes', qualitySubtypes);
/** Résout un sous-type de Qualité par son `id` STABLE (= `QualityData.subType`). */
export function findQualitySubtypeById(id: string | null | undefined): QualitySubtypeData | undefined {
  return sousTypeQualiteParId(id);
}
/** Les états d'un vivre ou d'un objet (`etats-d-objet.json`). LDB 47 l.97 ; RM 48 l.179 */
export const etatsDObjet = datasetDe<typeof etatsDObjetDef>(etatsDObjetJson);
/** Type d'une QUALITÉ : Atout (bénéfique) / Défaut (handicap) — classification RAW (LDB 62/63). */
export type QualityTypeData = EntreeDe<typeof qualityTypesDef>;
export const qualityTypes = datasetDe<typeof qualityTypesDef>(qualityTypesJson);
const typeQualiteParId = indexParId('qualityTypes', qualityTypes);
/** Résout un type de Qualité par son `id` STABLE (= `QualityData.polarite`). */
export function findQualityTypeById(id: string | null | undefined): QualityTypeData | undefined {
  return typeQualiteParId(id);
}
/** Résout un Groupe d'objet par son `id` STABLE (`subType` d'un Weapon/ItemInstance, `subType.id` d'un trapping). */
export function findWeaponGroupById(id: string | null | undefined): WeaponGroupData | undefined {
  return entreeDe('weaponGroups', id, catalogueDuProcessus());
}
const groupeParId = indexParId('groups', groups);
/** Résout un Groupe d'APPARTENANCE par son `id` STABLE (cible de Trait psy, filtre onlyGroups/exceptGroups). */
export function findGroupById(id: string | null | undefined): GroupData | undefined {
  return groupeParId(id);
}
/** Libellé d'affichage d'un Groupe d'appartenance par son id (repli sur l'id). SOURCE UNIQUE du nom de Groupe. */
export function groupLabel(id: string | null | undefined): PlayerText {
  return groupLabelSousCatalogue(id, catalogueDuProcessus());
}
/** Libellés d'une liste de Groupes, joints comme le Test les décrit (`FlowTest.vsGroups`). */
export function groupesLabel(ids: readonly string[]): PlayerText {
  return groupesLabelSousCatalogue(ids, catalogueDuProcessus());
}
/** Type de Souffle — argument du Trait Souffle et règle du Type, composée par `souffleDuType`
 *  (`engine/creatureAttacks.ts`). Registre SSOT (`breath-types.json`). LDB 85 l.322-329 ; EDOC 13 l.237 */
export type BreathTypeData = EntreeDe<typeof breathTypesDef>;
export const breathTypes = datasetDe<typeof breathTypesDef>(breathTypesJson);
/** Le Type de Souffle `id` (id STABLE) du catalogue du processus, sous sa forme effective (`composer`). */
export function findBreathTypeById(id: string | null | undefined): BreathTypeData | undefined {
  return entreeDe('breathTypes', id, catalogueDuProcessus());
}
/** Type de Dégâts ignoré par le Trait Immunité (LDB 85 : « poison, magiques ou électriques ») — argument du
 *  Trait Immunité (multi-valeurs) ET valeur de la Condition `has … what:'immunity'` (Venin (Poison)…). Registre SSOT
 *  (`damage-types.json`, éditable). */
export type DamageTypeData = EntreeDe<typeof damageTypesDef>;
export const damageTypes = datasetDe<typeof damageTypesDef>(damageTypesJson);
const typeDegatsParId = indexParId('damageTypes', damageTypes);
/** Résout un Type de Dégâts par son `id` STABLE. */
export function findDamageTypeById(id: string | null | undefined): DamageTypeData | undefined {
  return typeDegatsParId(id);
}
/** Résout une créature par son `id` STABLE, sous sa forme EFFECTIVE (`composer`), comme `findSpellById` — référence
 *  runtime/données (scènes, encounters). */
export function findCreatureById(id: string | undefined): CreatureData | undefined {
  return entreeDe('creatures', id, catalogueDuProcessus());
}
export { isNamed } from './schemas/catalogue/porteurs';
export { groupeDeLArme } from './schemas/catalogue/objets';
export function trappingDesObjetsPuisDuCatalogue(objets: ReadonlyMap<string, TrappingData>, id: string): TrappingData | undefined {
  return objetsSousCatalogue.trappingDesObjetsPuisDuCatalogue(objets, id, catalogueDuProcessus);
}

export const armesChoisissables = () => objetsSousCatalogue.armesChoisissables(catalogueDuProcessus());
/** La Qualité `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`), comme `findSpellById`. */
export function findQualityById(id: string): QualityData | undefined {
  return entreeDe('qualities', id, catalogueDuProcessus());
}
const qualiteParLabelMinuscule = memoParIdentite((cat: Catalogue) =>
  new Map(collectionDuCatalogue('qualities', cat).map((q) => [q.label.toLowerCase(), q])));
const qualiteParSlugDeLabel = memoParIdentite((cat: Catalogue) =>
  new Map(collectionDuCatalogue('qualities', cat).map((q) => [slugId(q.label), q])));

export const qualityIdByLabel = (label: string, cat: Catalogue): string | undefined => {
  const q = qualiteParLabelMinuscule(cat).get(label.toLowerCase()) ?? qualiteParSlugDeLabel(cat).get(slugId(label));
  if (!q) return undefined;
  const canonique = slugId(q.label);
  return entreeDe('qualities', canonique, cat) ? canonique : q.id;
};

/** Le Sort `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`) : POINT UNIQUE de lecture
 *  d'un sort par id pour le moteur, le store et l'UI. Une variante active (`variantWhenSchema`) y republie ses champs de
 *  `VARIANT_RESOLVED_FIELDS` (`src/data/schemas/defs/magie/spells.ts`) ; sans elle, l'entrée de base est rendue telle quelle. */
export function findSpellById(id: string): SpellData | undefined {
  return entreeDe('spells', id, catalogueDuProcessus());
}
/** La Manœuvre `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`), comme `findSpellById`. */
export function findManeuverById(id: string): ManeuverDef | undefined {
  return entreeDe('maneuvers', id, catalogueDuProcessus());
}
export function porteurDeLaManoeuvre(id: string): PorteurDeManoeuvre | undefined {
  return porteurDeLaManoeuvreSousCatalogue(id, catalogueDuProcessus());
}
/** Le Culte/Dieu `id` (id STABLE, « sigmar ») du catalogue du processus, sous sa forme EFFECTIVE (`composer`), comme `findSpellById`. */
export function findGodById(id: string): GodData | undefined {
  return entreeDe('gods', id, catalogueDuProcessus());
}
/** Libellé affiché d'un Culte/Dieu (id → « Sigmar ») ; id inconnu → l'id lui-même. */
export function godLabel(id: string): PlayerText {
  return dataLabel(findGodById(id)?.label, id);
}
/** Ids des cultes À BÉNÉDICTIONS, triés — DÉRIVÉ de la donnée (choix de culte du joker
 *  « Béni (Au choix) » à la création/avancement). Les fiches de SAVEUR (dieux nains/elfes/halflings,
 *  provinciaux, Puissances de la Ruine) n'accordent ni Bénédictions ni Miracles (LDB 37 l.17,
 *  LDB 36 l.9, LDB 38 l.9) → exclues de tout choix de Prière. */
export const cultIds = memoParVersion('gods', (): string[] => gods.filter((g) => g.blessings.length > 0).map((g) => g.id).sort());
/** Les six Bénédictions d'un culte, IDS de sort (le runtime/grimoire compare par id ; l'UI résout en
 *  libellé). Culte inconnu → []. */
export function blessingsOf(cult: string): string[] {
  return findGodById(cult)?.blessings ?? [];
}
/** Les Miracles d'un culte, IDS de sort. Culte inconnu → []. */
export function miraclesOf(cult: string): string[] {
  return findGodById(cult)?.miracles ?? [];
}
/** Les Sorts du Chaos accordés par un Dieu Sombre, IDS de sort (le grimoire compare par id). Dieu inconnu → []. */
export function chaosSpellsOf(god: string): string[] {
  return findGodById(god)?.chaosSpells ?? [];
}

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
/** ENTRÉE d'une catégorie Codex par `id`, lue sur la collection vivante de son dataset — au bout de son
 *  chemin dans la racine vivante de son fichier (`DATASET_DE_LA_CATEGORIE`, `RACINES_VIVANTES`) — par
 *  l'index vivant du dataset (`indexParId`) ; `undefined` hors de ces catégories (clés du prototype
 *  comprises) ou pour un id absent. Porte générique de `findById`. */
export function entreeDeCategorie(category: string, id: string): { id: string; label: string } | undefined {
  if (!Object.prototype.hasOwnProperty.call(DATASET_DE_LA_CATEGORIE, category)) return undefined;
  const d = DATASET_DE_LA_CATEGORIE[category];
  const entrees = suivreLeChemin(RACINES_VIVANTES[d.fichier], d.chemin) as readonly { id: string; label: string }[] | undefined;
  return entrees && indexParId(d.cle, entrees)(id);
}
/** Résout une entrée de dataset par (catégorie, `id`) — rendu/lookup des refs structurées. Une catégorie
 *  sans `case` se lit par la porte générique `entreeDeCategorie`. */
export function findById(category: string, id: string): { label: string } | undefined {
  switch (category) {
    case 'qualitySubtypes': return findQualitySubtypeById(id);
    case 'breathTypes': return findBreathTypeById(id);
    case 'damageTypes': return findDamageTypeById(id);
    case 'qualityTypes': return findQualityTypeById(id);
    case 'spells': return findSpellById(id);
    default: return entreeDeCategorie(category, id);
  }
}
/** La collection VIVANTE d'un dataset, au bout de son chemin dans la racine de son fichier. */
const collectionDeRacine = (d: DatasetDeCategorie): readonly { id: string; label: string }[] =>
  suivreLeChemin(RACINES_VIVANTES[d.fichier], d.chemin) as readonly { id: string; label: string }[];
/** L'entrée `id` de la collection de RACINE de `fichier`, lue sur sa racine vivante par l'index du dataset
 *  qui la porte (`DATASET_DE_L_ESPACE`). */
function entreeDeRacine(fichier: string, id: string): Readonly<Record<string, unknown>> | undefined {
  if (!Object.prototype.hasOwnProperty.call(DATASET_DE_L_ESPACE, fichier)) throw new Error(`entreeDeRacine : « ${fichier} » ne porte aucun dataset de racine.`);
  const d = DATASET_DE_L_ESPACE[fichier];
  return indexParId(d.cle, collectionDeRacine(d))(id) as Readonly<Record<string, unknown>> | undefined;
}
/** Les choix d'une feuille d'id sous le catalogue du processus. */
export function choixDeLaFeuilleDId(feuille: Pick<FeuilleDId, 'type' | 'sousListe'>): { id: string; label: string }[] {
  return choixDeLaFeuilleDIdSousCatalogue(feuille, catalogueDuProcessus());
}
/** Les spécialisations d'une feuille sous le catalogue du processus. */
export function choixDeLaSpec(feuille: FeuilleDeSpec): { id: string; label: string }[] {
  return choixDeLaSpecSousCatalogue(feuille, catalogueDuProcessus());
}
/** UNE source de spéc, lue sur sa déclaration (`SOURCES_DE_SPECS`) : `pool()` = ids CHOISISSABLES par un
 *  joueur ; `label()` = affichage ; `entree()` = l'entrée de l'univers qu'un id nomme, lue sur la racine
 *  vivante de son document (`entreeDeRacine`) ; aucune hors d'une source `resoutEnEntree` (vocabulaire, niche). `admetEntree()` juge
 *  une entrée résolue par le filtre déclaré de l'univers, campagne comprise. Une source de lieux n'a ni pool, ni entrée :
 *  son sujet se pose en jeu. Le pool borne le CHOIX joueur ;
 *  l'univers (⊇ pool) est le catalogue de l'entrée qui la déclare (`catalogueSpecs`, `grammaire/ref.ts`), le
 *  Triton compris (MDG 16 l.303). */
export const SPEC_SOURCES = tableTotale(
  Object.keys(SOURCES_DE_SPECS) as SpecsSource[],
  (src): { pool(): string[]; label(id: string): string; entree(id: string): Readonly<Record<string, unknown>> | undefined; admetEntree(entree: { readonly id: string }): boolean } => {
    if (!sourceAuCatalogue(src)) return { pool: () => [], label: (id) => libelleDeSpecSource(src, id, catalogueDuProcessus()), entree: () => undefined, admetEntree: () => false };
    const decl: SourceDeCatalogue = SOURCES_DE_SPECS[src];
    const { fichier, filtre } = lireCleDEspace(decl.univers);
    const entree = resoutEnEntree(src) ? (id: string) => entreeDeRacine(fichier, id) : () => undefined;
    return {
      pool: () => poolDeSpecs({ specsSource: src }, catalogueDuProcessus()),
      label: (id) => libelleDeSpecSource(src, id, catalogueDuProcessus()),
      entree,
      admetEntree: (entree) => filtre ? retenuParFiltre(filtre, entree as Readonly<Record<string, unknown>>) : (idsDeLEspaceSous(decl.univers, catalogueDuProcessus('bibliotheque'))?.has(entree.id) ?? false),
    };
  },
);
export function specIdByLabel(label: string, source: SpecsSource, cat: Catalogue): string | undefined {
  if (!sourceAuCatalogue(source)) return undefined;
  const cle = norm(label);
  return [...(idsDeLEspaceSous(SOURCES_DE_SPECS[source].univers, cat) ?? [])]
    .find((id) => norm(libelleDeSpecSource(source, id, cat)) === cle);
}

/** LDB 09 l.40 */
export function specDeRefByLabel(label: string, ds: 'skills' | 'talents', refId: string, cat: Catalogue): string {
  const def = entreeDe(ds, refId, cat);
  if (!def) return label;
  const auCatalogue = specCatalogOfSousCatalogue(def, cat).find((id) => specLabelSousCatalogue(ds, refId, id, cat) === label);
  if (auCatalogue) return auCatalogue;
  const candidat = slugId(label);
  return specAuCatalogue(ds === 'skills' ? 'skill' : 'talent', refId, candidat, cat) ? candidat : label;
}

/** POOL d'une def (Compétence/Talent) — ce qu'un choix joueur PROPOSE d'office (`LDB 09 l.40`) :
 *  `poolDeSpecs` (`schemas/catalogue/ids.ts`) sous `catalogueDuProcessus()` (#5070, fossile 3).
 *  Ne JAMAIS l'utiliser pour juger de la VALIDITÉ d'une spec (`refusDeSpec`, `grammaire/ref.ts`). */
export function specPoolOf(def: { specsSource?: SpecsSource; specs?: SpecEntry[] }): string[] {
  return poolDeSpecs(def, catalogueDuProcessus());
}
/** CATALOGUE ÉNUMÉRABLE d'une def : toutes les entrées `specs[]` (y compris `pool: false`), sinon le
 *  pool du registre partagé. C'est la liste qu'un écran de RÉFÉRENCE imprime (Codex/éditeur) et la
 *  base des round-trips libellé→id. Le catalogue d'une `specsSource` va AU-DELÀ de cet énumérable
 *  (univers entier, `specAuCatalogue`, `grammaire/ref.ts`) : ce qui est énumérable ⊆ ce qui est désigné. */
export function specCatalogOf(def: { specsSource?: SpecsSource; specs?: SpecEntry[] }): string[] {
  return specCatalogOfSousCatalogue(def, catalogueDuProcessus());
}
/** Libellé d'affichage d'une spéc (`RefDesignee.spec`) : si la def désigne une `specsSource`, résout via le
 *  catalogue `SPEC_SOURCES` (registre partagé d'ids : Groupe d'arme → libellé, Vent, Lore, dieu, chanson) ;
 *  sinon cherche l'id dans `def.specs` (`SpecEntry[]`, résolu en label FR) ; sinon verbatim (texte
 *  libre / id inconnu — jamais d'erreur d'affichage). SOURCE UNIQUE de résolution de spéc. */
export function specLabel(category: string, refId: string, specId: string): PlayerText {
  return specLabelSousCatalogue(category, refId, specId, catalogueDuProcessus());
}

export { dataLabel } from './schemas/dataLabel';
export { libelleOuAbsence, specEntryLabel, type AdvancementRef } from './schemas/catalogue/libelles';
/** Libellé d'affichage d'une `RefDesignee` : « Magie des Arcanes (Ghur) » — base (repli sur l'id) + spec —,
 *  ou d'un emplacement `choix` par `choixLabel`. Aucun site ne s'en sert de clé : une identité de
 *  référence est `refKey(id, spec)`. */
export function refLabel(category: string, ref: RefASpecialisation, repli = ref.id): NomDeDonnee {
  return refLabelSousCatalogue(category, ref, repli, catalogueDuProcessus());
}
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
/** Libellé d'affichage d'une `TalentInstance` (id+spec → « Magie des Arcanes (Bête) »). Repli sur l'id. */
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
