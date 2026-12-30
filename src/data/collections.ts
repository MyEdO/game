/** Les collections du catalogue et leurs types d’entrée. */
import type { PlayerText } from '../i18n/playerText';
import type { TrappingData } from './schemas/trappings.types';
import { trappingsInstanciables as trappingsInstanciablesSousCatalogue } from './schemas/catalogue/trappingsInstanciables';
import * as objetsSousCatalogue from './schemas/catalogue/objets';
import { charKeySchema } from './schemas/grammaire/valeurs/profil';
import { slugId } from './schemas/slug';
import { emplacementsDesPieces } from '../engine/classementDeTrait';
import { memoParIdentite } from '../lib/memoParIdentite';
import { norm } from '../lib/normalize';
import characteristicsJson from './characteristics.json';
import speciesJson from './species.json';
import classesJson from './classes.json';
import careersJson from './careers.json';
import careerLevelsJson from './careerLevels.json';
import skillsJson from './skills.json';
import talentsJson from './talents.json';
import etatsJson from './etats.json';
import type * as psychologyDef from './schemas/defs/sante/psychology';
import maladiesJson from './maladies.json';
import traitsJson from './traits.json';
import qualitiesJson from './qualities.json';
import mutationsJson from './mutations.json';
import mutationTablesJson from './mutationTables.json';
import { rangeesDe, type RangeeDe } from './schemas/rangees';
import { deDeLaTableTiree, type DeDeTable } from '../engine/tables';
import {
  ouvertParSaRegle as ouvertSousLeCatalogue,
  offertASonEdition as offertSousLeCatalogue,
  type Catalogue,
  collectionDuCatalogue,
  entreeDe,
  libelleDe,
} from './schemas/catalogue/catalogue';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { charAbr as charAbrSousCatalogue, libelleOuAbsence } from './schemas/catalogue/libelles';
import { porteLeMarqueur } from './schemas/catalogue/marqueurs';
import { ensembleDe, piecesDeLObjet as piecesDeLObjetSousLeCatalogue } from './schemas/catalogue/garde-robe';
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
import type * as characteristicsDef from './schemas/defs/personnages/characteristics';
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
import * as creationSousCatalogue from './schemas/catalogue/creation';
import type * as tableDesCarrieresAleatoires from './schemas/defs/personnages/carrieres-aleatoires';
import { catalogueDesEngins } from './apparencesObjets';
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
import localisationJson from './localisation.json';
import type * as localisationDef from './schemas/defs/combat/localisation';
import navalTraitsJson from './naval-traits.json';
import navalPortsJson from './naval-ports.json';
import lieuxServicesJson from './lieux-services.json';
import seaShantiesJson from './sea-shanties.json';
import crewRolesJson from './crew-roles.json';
import crewTestTypesJson from './crew-test-types.json';
import stationsJson from './stations.json';
import weaponGroupsJson from './weaponGroups.json';
import groupsJson from './groups.json';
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
import tavernGamesJson from './tavernGames.json';
import massBattleJson from './mass-battle.json';
import type * as massBattleDef from './schemas/defs/combat/mass-battle';
import reglesJson from './regles.json';
import disponibiliteJson from './disponibilite.json';
import recolteJson from './recolte.json';
import type * as classesDef from './schemas/defs/personnages/classes';
import type * as skillsDef from './schemas/defs/personnages/skills';
import type * as raceAppearanceDef from './schemas/defs/apparence/raceAppearance';
import axesJson from './axes.json';
import seaNavigationJson from './sea-navigation.json';
import seaPerilsJson from './sea-perils.json';
import seaEventsJson from './sea-events.json';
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
import type * as seaPerilsDef from './schemas/defs/mer/sea-perils';
import type * as seaShantiesDef from './schemas/defs/mer/sea-shanties';
import type * as seaEventsDef from './schemas/defs/mer/sea-events';
import type * as landCargoDef from './schemas/defs/commerce/land-cargo';
import type * as contrebandeDef from './schemas/defs/commerce/contrebande';
import { indexParChamp, indexParId } from './versionDataset';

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
export type SkillData = EntreeDe<typeof skillsDef>;
/** Talent (LDB 10), son id fermé sur l'union générée (`Id<'talent'>`). */
export type TalentData = EntreeDe<typeof talentsDef>;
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

/** Signe astral (ADE II 18), une rangée du Tableau des Signes astrologiques (`stars.json`). */
export type StarData = RangeeDe<typeof signesAstrologiques>;
/** Lieu (Glorieux Reikland, LDB) : hiérarchie par `parent` (label d'un autre lieu). */
type LocationData = EntreeDe<typeof locationsDef>;
/** Ouvrage WFRP4 référencé (bibliographie). `desc` = présentation en texte/Markdown (règle 5). */
export type BookData = EntreeDe<typeof booksDef>;
/** Une espèce du plan de bestiaire (`planDeBestiaire.json`, #2993) : la base humanoïde à sa race de rendu, un corps
 *  de générateur, ou omise et son motif ; l'échelle d'art de qui porte un corps. */
type PlanDEspece = EntreeDe<typeof planDeBestiaireDef>;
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
/** Barèmes de la récolte d'une créature, lus par `engine/harvest`. ZI 46 l.25-64, l.123-140 */
export const recolte = datasetDe<typeof recolteDef>(recolteJson);
/** Maladie (LDB 20), son id fermé sur l'union générée (`Id<'maladie'>`) ; le cycle vit dans `engine/disease`. */
export type DiseaseDef = EntreeDe<typeof maladiesDef>;
export const maladies = datasetDe<typeof maladiesDef>(maladiesJson);
/** La Maladie `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`), comme `findTraitById`. */
export function findDiseaseById(id: string): DiseaseDef | undefined {
  return entreeDe('maladies', id, catalogueDuProcessus());
}
/** Libellé d'affichage d'une Maladie par son id. */
export function diseaseLabel(id: string): PlayerText {
  return libelleDe('maladies', id, catalogueDuProcessus());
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
/** Jeux de taverne (NADJ 54), servis par régime par `findTavernGameById` (`engine/tavernGame.ts`). */
export const TAVERN_GAMES = datasetDe<typeof tavernGamesDef>(tavernGamesJson);
export const fabricationAtouts = (): QualityData['id'][] => objetsSousCatalogue.fabricationAtouts(catalogueDuProcessus());
/** Symptômes de maladie (LDB 20) — entités de DONNÉE éditables au Codex (passive/onTick/capabilities). */
export const symptoms = datasetDe<typeof symptomsDef>(symptomsJson);
/** Le symptôme `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`). */
export const findSymptomById = (id: string): SymptomData | undefined => entreeDe('symptoms', id, catalogueDuProcessus());
/** Libellé FR d'un symptôme par son id. */
export const symptomLabel = (id: string): PlayerText => libelleDe('symptoms', id, catalogueDuProcessus());
/** Les paliers de SÉVÉRITÉ d'une instance de symptôme, dans l'ordre CROISSANT (LDB 20 l.151 « (Modéré) »,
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
const mutationParId = indexParId('mutations', mutations);
/** Résout une Mutation (entité) par son `id` STABLE — lookup DONNÉE sans cycle (le résolveur de tirage
 *  `mutationById` de `data/mutations` importe le moteur → réservé au runtime de corruption). */
export function findMutationById(id: string | null | undefined): MutationData | undefined {
  return mutationParId(id);
}
/** AA 78 l.41-59 ; ADE II 29 l.126-138. */
export const siegeEngines = () => catalogueDesEngins;

/** AA 04 l.7, l.11 */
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
/** LDB 63 l.37-56 */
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

/** Structures destructibles de siège (ADE II 29) — catalogue app-owned éditable au Codex. Modèle à PV
 *  calqué sur la facette `hull` des véhicules ; lu par `engine/structures.ts` (`structureCombatant`). */
export const structures = datasetDe<typeof structuresDef>(structuresJson);
const structureParId = indexParId('structures', structures);
export const findStructureById: (id: string) => StructureData | undefined = structureParId;
/** Apparence de RENDU des structures (murs/portes) — donnée pure, découplée des règles ci-dessus. */
export const structureAppearances = datasetDe<typeof structureAppearanceDef>(structureAppearanceJson);
/** Apparence PARTAGÉE d'une structure d'arête (mur/porte), au type de son schéma (`schemas/defs/scene/structureAppearance.ts`). */
export type StructureAppearanceDef = EntreeDe<typeof structureAppearanceDef>;

/** ADE II 26 l.11-13, ADE II 27 l.3-42, ADE II 28 l.3-54, ADE II 29 l.3-212. */
const massBattle = datasetDe<typeof massBattleDef>(massBattleJson);
export const massBattlePowerEstimate = massBattle.powerEstimate;
export const massBattleMightModifiers = massBattle.mightModifiers;
export const massBattleStructures = massBattle.structures;
export const massBattleTravaux = massBattle.travaux;
export const massBattleHazards = massBattle.hazards.entries;
/** Le dé des Facteurs environnementaux (ADE II 29 l.202), lu sur leur nœud à l'appel. */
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

/** Taille de navire MDG (catégorie dérivée de la LONGUEUR, tableau CARACTÉRISTIQUES DE BATEAU STANDARD,
 *  MDG 55 l.15-24 : 1-10 m Minuscule … 81 m+ Monstrueuse) — ids stables des bandes d'installation. */
export type ShipSize = 'minuscule' | 'tres-petite' | 'petite' | 'moyenne' | 'grande' | 'enorme' | 'monstrueuse';
/** Trait naval ou Amélioration (`naval-traits.json`), keyé par id STABLE (`NavalTraitRef.id`). */
type NavalTraitData = EntreeDe<typeof navalTraitsDef>;
/** Traits & Améliorations de navire (MDG 54-58) — catalogue app-owned éditable au Codex. La DONNÉE (`desc`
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
/** Index des ports de la Mer des Griffes (#217, MDG 81 l.132-195) — catalogue app-owned éditable au
 *  Codex, consommé PAR RÉFÉRENCE depuis un lieu de la carte du monde (`MapPlace.port.navalPort`,
 *  `noyau/worldMap.ts`). `production`/`surplus`/`demande` sont keyés par id de la voie `mer` de `cargoes.json`
 *  (+ marqueurs `commerce-mer`/`minimum-vital`), même vocabulaire que `PortProfile` (`engine/seaVoyage.ts`). */
export type NavalPortData = EntreeDe<typeof navalPortsDef>;
export const navalPorts = datasetDe<typeof navalPortsDef>(navalPortsJson);
const portNavalParId = indexParId('navalPorts', navalPorts);
export function findNavalPortById(id: string): NavalPortData | undefined {
  return portNavalParId(id);
}

/** LOT 1 #422 : les datasets NAVAUX de contenu (tables MDG 54-58/59-70/78-81) exposés au Codex — mêmes garanties
 *  de référence LIVE (singleton ESM, même fichier physique relu par `engine/seaNavigation.ts`,
 *  `engine/shipBuild.ts`) que `WATER_EXPOSURE` ci-dessus. Types réutilisés DEPUIS le schéma zod (`schemas/defs/**`, porte
 *  `datasetDe`) — pas de redéclaration divergente. */
export const seaNavigation = datasetDe<typeof seaNavigationDef>(seaNavigationJson);
/** MDG 66 l.3-43, MDG 67 l.3-104 */
export const seaPerils = datasetDe<typeof seaPerilsDef>(seaPerilsJson);
export const shipConstruction = datasetDe<typeof shipConstructionDef>(shipConstructionJson);
/** Événements de bord et d'escale, Voyage rapide (MDG 78 l.32-77, MDG 79 l.3-181), lus par `engine/seaVoyage.ts`. */
export type SeaEventsData = DatasetDe<typeof seaEventsDef>;
export const seaEvents = datasetDe<typeof seaEventsDef>(seaEventsJson);

/** MSRC 26-32 */
export const riverNavigation = datasetDe<typeof riverNavigationDef>(riverNavigationJson);
/** EER 014 l.7-45 */
export const airNavigation = datasetDe<typeof airNavigationDef>(airNavigationJson);

/** Règles de négoce (#3433) : MDG 81 maritime, MSRC 40 fluvial — lues par `engine/seaVoyage.ts`,
 *  `engine/landCargo.ts` et `engine/cargo.ts`. */
export type SeaCargoData = DatasetDe<typeof seaCargoDef>;
export const seaCargo = datasetDe<typeof seaCargoDef>(seaCargoJson);
/** Paies et constats du bord qui déplacent le Moral d'équipage. MDG 74 l.3-48 */
export const crewMorale = datasetDe<typeof crewMoraleDef>(crewMoraleJson);
export const landCargo = datasetDe<typeof landCargoDef>(landCargoJson);
/** Règles de la contrebande. Salzenmund 69 l.35-42 ; Salzenmund 71 l.9-113 */
export const contrebande = datasetDe<typeof contrebandeDef>(contrebandeJson);

/** Vocabulaire des SERVICES de lieu (#343, `lieux-services.json`) — catalogue EXTENSIBLE désigné par
 *  `ref('serviceDeLieu')` (`MapPlace.services[].kind`, et `PlacePoi.service` hors des établissements du lieu) et résolu par `placeServices`
 *  (`src/noyau/worldMap.ts`). `port`/`marche` y donnent le libellé, l'icône et le fond par défaut du port et du
 *  marché d'un lieu, qui gardent leur propre schéma riche — id STABLE → libellé/icône d'affichage du hub de lieu. */
export const lieuxServices = datasetDe<typeof lieuxServicesDef>(lieuxServicesJson);
/** Chanson de marins (MDG 41 l.67-97), payload du Talent Chanson de marin ; ses ops jouées par `chanterLaChanson`
 *  (`noyau/combat/gestes/equipage`). */
export type SeaShantyData = EntreeDe<typeof seaShantiesDef>;
export const seaShanties = datasetDe<typeof seaShantiesDef>(seaShantiesJson);
const chansonMarinParId = indexParId('seaShanties', seaShanties);
export function findSeaShantyById(id: string): SeaShantyData | undefined {
  return chansonMarinParId(id);
}
/** Rôles d'équipage naval (MDG 71-77 « Tests d'équipage ») — catalogue app-owned éditable au Codex.
 *  Chaque rôle mappe une (ou plusieurs, ex. Mousse = Voile/Ramer → meilleure) Compétence par `id` STABLE
 *  (+ `spec` pour Artilleur/Cuisinier/Chansonnier). Le `desc` est le verbatim de la colonne « Tâches ».
 *  Solde d'un rôle (MDG 77 l.11-20 « Exemples de mercenaires ») : coûts quotidien/hebdomadaire
 *  verbatim ; `source` = correspondance RAW explicite, `maison` = correspondance arbitrée. #216 */
export type CrewRoleData = EntreeDe<typeof crewRolesDef>;
/** Type de Test d'équipage — MDG 71-77. Sa `rule` ADRESSE le passage MDG 71-77 (`cibleCodex`) ; l'ENJEU AFFICHÉ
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
/** Le dé du Tableau de couleur des yeux (`eyes.json`, LDB 06 l.428) ; les rangées vivent dans le document de chaque race. */
export const tableauDesYeux = datasetDe<typeof couleurDesYeux>(eyesJson);
/** Le dé du Tableau de couleur des cheveux (`hairs.json`, LDB 06 l.442) ; les rangées vivent dans le document de chaque race. */
export const tableauDesCheveux = datasetDe<typeof couleurDesCheveux>(hairsJson);

/** Calendrier impérial — tables de CONTENU éditables au Codex (cf. `engine/clock.ts` pour la mécanique). */
export const calendarMonths = datasetDe<typeof calendarMonthsDef>(calendarMonthsJson);
export const calendarIntercalary = datasetDe<typeof calendarIntercalaryDef>(calendarIntercalaryJson);
export const calendarWeekdays = datasetDe<typeof calendarWeekdaysDef>(calendarWeekdaysJson);
export const calendarPhases = datasetDe<typeof calendarPhasesDef>(calendarPhasesJson);
/** La météo, terre et mer : ses tables et les degrés de chaque axe du ciel. EDOC 052 l.5-45 ; MDG 63 l.3-140 */
const weatherData = datasetDe<typeof weatherDef>(weatherJson);
/** Une table par saison ou par lieu, `entries` = plages de son dé `die` → les axes qu'elle tire (`src/noyau/tirageDuCiel.ts`). */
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
/** MDG 63 l.24-41 */
export const precipitations = weatherData.precipitations;
/** MDG 63 l.67-83 */
export const visibilites = weatherData.visibilites;
/** MDG 63 l.85-122 */
export const vents = weatherData.vents;
/** Caractéristiques réputées « physiques » (liste MAISON, EDOC 052 l.35 non chiffrée), lues à l'appel. */
export const weatherPhysicalTestChars = (): CharKey[] => weatherData.physicalTestChars;
/** Textes d'aide de la création (conventions de noms, espérance de vie, tailles moyennes, Ambitions), LDB 06 l.280-469 ;
 *  les jets d'Âge et de Taille vivent dans le document de chaque race (`races.json`). */
export const details = datasetDe<typeof detailsDef>(detailsJson);
/** Semences d'une scène NEUVE (#1716) — lues par `emptyScene` (`noyau/monde/sceneNeuve.ts`), éditables au Codex. */
export const semencesDeScene = datasetDe<typeof semencesDeSceneDef>(semencesDeSceneJson);
/** Défauts du COMPILATEUR de scène (#1716) — lus par `mapSpec.ts`/`buildBoardingScene`, éditables au Codex. */
export const defautsDeCompilation = datasetDe<typeof defautsDeCompilationDef>(defautsDeCompilationJson);
/** Les rangées du Tableau des Signes astrologiques (`stars.json`). */
export const stars: StarData[] = rangeesDe<typeof signesAstrologiques>(starsJson);
/** Le dé du Tableau des Signes astrologiques, lu à l'appel. */
export const starDie = (): DeDeTable => creationSousCatalogue.starDie(catalogueDuProcessus());
/** Le dé qui départage les variantes d'un même seuil (`StarData.sub`), lu à l'appel. */
export const starSubDie = (): DeDeTable => deDeLaTableTiree(starsJson.sub);
/** Les 5 demeures célestes (ADE II 20 l.96-106, « Déterminer les demeures célestes ») — ossature
 *  narrative du thème astral (flavor pur, aucun effet mécanique). `rand` = borne haute de sa bande imprimée (ADE II 20 l.98-106). */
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

/** Les Motivations (`motivations.json`). LDB 06 l.115-127 */
export const motivations = datasetDe<typeof motivationsDef>(motivationsJson);
/** Les sortes d'Ambition (`sortesDAmbition.json`). LDB 06 l.475-523 ; CRB 017 l.13-25, l.68-70 */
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
/** Les documents du Tableau des Talents aléatoires (LDB 06 l.198-215), patron `mutationTables` : le dé est
 *  un champ de l'entrée-document — app-owned éditable au Codex (`setDataset`), même référence. */
export const talentsAleatoires = datasetDe<typeof tableDesTalentsAleatoires>(talentsAleatoiresJson);
/** Le document vivant que désigne le tirage d'une espèce. */
export const tableDeTalents = (table: TirageDeTalents['table']) => creationSousCatalogue.tableDeTalents(table, catalogueDuProcessus());
/** Les documents du Tableau des Classes et Carrières aléatoires (LDB 05 l.214-299), par `kind` : une colonne
 *  par colonne imprimée, les portions (MDG 39 l.9) et les variantes (AA 10 l.5-24) — app-owned éditable au
 *  Codex (`setDataset`), même référence. */
export const carrieresAleatoires = datasetDe<typeof tableDesCarrieresAleatoires>(carrieresAleatoiresJson);
