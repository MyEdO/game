import { nommerChamps, nommerNoeud, metasExtra, valeursDe, type MetaChamp, type MetaDesChamps } from './meta';
/**
 * FABRIQUE DE RÉFÉRENCE (#1466) — la seule façon de désigner une entité par son id.
 *
 * `ref(type)` construit ET ENREGISTRE le nœud FINAL : l'id est refiné AU PARSE contre le catalogue de la
 * FENÊTRE du jugement (`parserSousCatalogue`, `jugerSousCatalogue`, `schemas/catalogue/references.ts`), si bien
 * qu'une référence morte casse au chargement, en test et à la sauvegarde du Compendium — sans qu'aucune garde
 * nominative n'ait à l'énumérer ; hors fenêtre, le jugement LÈVE. La fabrique n'expose aucun nœud extensible :
 * zod perd le registre et la `.meta()` au `.extend`, la composition se fait donc ICI via `extra`.
 *
 * PORTÉE LOCALE (#2968 P-local) : `ref(portee)` désigne une entrée d'une collection du MÊME document, même
 * graphie `{ id }`, et `refs(portee)` une liste de ses ids. L'objet qui porte cette collection OUVRE la
 * portée (`ouvrirPortees`, `grammaire/collection-cle.ts`) : la racine d'un document, ou tout objet de son
 * arbre. Il juge chaque référence de son arbre contre les ids de sa collection (`jugerRefLocale`). Un id
 * local n'entre dans aucun espace de l'INDEX DES IDS.
 */
import { z } from 'zod';
import '../../../lib/zodEnFrancais';
import type { IdsParEspace } from '../_ids.generated';
import { ESPACES_DU_FICHIER, type CategorieCodexDuFichier } from '../_cles-de-dataset.generated';
import {
  cleDesLibelles,
  cleDesSpecs,
  cleFiltree,
  lireCleDEspace,
  marqueurPorte,
  pasDeLaSuite,
  vocabulaireDuFichier,
  type FiltreDEspace,
  type SousListeMarquee,
} from './cle-d-espace';
import { REGISTRE_DU_VOCABULAIRE_D_ART } from '../_vocabulaires-d-art.generated';
import { norm } from '../../../lib/normalize';
import { marquerProduit, produitDe } from './interne/produits';
import { declarationDeFeuilleDId as declarationLue, declarerFeuilleDId, estFeuilleDId as feuilleLue, typeDeFeuilleDId as typeLu } from './interne/feuilles';
import { declarationDeFeuilleDeSpec as declarationDeSpecLue, declarerFeuilleDeSpec } from './interne/feuillesDeSpec';
import { enfantsDe } from './descente';
import { listeSansCle } from './liste-sans-cle';
import type { Catalogue } from '../catalogue/catalogue';
import {
  admiseSansSpecialisation,
  entreeOuverte,
  marqueurDeLaForme,
  porteLeMarqueur,
  specPoseeEnJeu,
  type FormeDeMarqueur,
  type MarqueurDe,
} from '../catalogue/marqueurs';
import { memoParIdentite } from '../../../lib/memoParIdentite';

/** Clé générée (`IdsParEspace`) de la sous-liste `S` de l'espace de `T`, MARQUÉE (`<espace>?<S>`) ou DISCRIMINÉE
 *  (`<espace>?<champ>=<S>`), `never` pour une sous-liste que le type ne connaît pas (une chaîne non littérale, une
 *  `SousListeMarquee`). */
type CleDeLaSousListe<T extends TypeEntite, S> = S extends string
  ? (string extends S ? never : Extract<keyof IdsParEspace, `${(typeof TYPES)[T]['espace']}?${S}` | `${(typeof TYPES)[T]['espace']}?${string}=${S}`>)
  : never;

/** Id d'une référence de `type` : l'union GÉNÉRÉE (`IdsParEspace`), instantané au commit, de l'espace qui fait autorité
 *  sur son type (`TYPES`), de sa sous-liste marquée ou discriminée `S` quand elle est nommée — un id absent ne compile pas. Un id
 *  frappé à l'exécution passe par la porte zod (`idDe`), jugé sous le catalogue du parse, livre d'un jeu compris : il
 *  peut sortir de l'union, et une table totale sur `Id<T>` y mentirait (`IdDuJeu`, MyEdO/game#5849). */
export type Id<T extends TypeEntite, S = undefined> = IdsParEspace[[CleDeLaSousListe<T, S>] extends [never] ? (typeof TYPES)[T]['espace'] : CleDeLaSousListe<T, S>];

/** Ce qu'un type d'entité déclare : son espace de noms et le nom de son catalogue. */
export interface DeclarationDeType {
  /** CLÉ D'ESPACE (`grammaire/cle-d-espace.ts`) de l'espace qui fait AUTORITÉ sur les ids de ce type : une
   *  collection de document, ou un VOCABULAIRE (`grammaire/vocabulaires.ts`), registre TS d'art compris
   *  (#2968 P-art). */
  readonly espace: string;
  /** Le catalogue tel que l'AUTEUR le nomme, au pluriel (« des sorts ») : le refus d'une référence
   *  morte se lit à l'éditeur, au Compendium et à l'import d'un projet, jamais qu'en CI. */
  readonly catalogue: string;
}

/** Types d'entité référencés par les schémas, avec leur espace d'ids et leur catalogue. */
export const TYPES = {
  skill: { espace: 'skills.json', catalogue: 'compétences' },
  talent: { espace: 'talents.json', catalogue: 'talents' },
  trait: { espace: 'traits.json', catalogue: 'traits' },
  trapping: { espace: 'trappings.json', catalogue: 'objets' },
  engin: { espace: 'siege-engines.json', catalogue: 'engins de siège' },
  spell: { espace: 'spells.json', catalogue: 'sorts' },
  creature: { espace: 'creatures.json', catalogue: 'créatures' },
  vehicle: { espace: 'vehicles.json', catalogue: 'véhicules' },
  navire: { espace: 'vehicles.json?ship', catalogue: 'navires' },
  structure: { espace: 'structures.json', catalogue: 'structures' },
  structureAppearance: { espace: 'structureAppearance.json', catalogue: 'apparences de structure' },
  apparenceCrenelee: { espace: 'structureAppearance.json?parapet', catalogue: 'apparences crénelées' },
  apparenceAppareillee: { espace: 'structureAppearance.json?detail', catalogue: 'apparences appareillées' },
  career: { espace: 'careers.json', catalogue: 'carrières' },
  optionDeCreation: { espace: 'options-de-creation.json', catalogue: 'options de création' },
  careerLevel: { espace: 'careerLevels.json', catalogue: 'niveaux de carrière' },
  // #5600
  planDeCarriere: { espace: 'plans-de-carriere.json', catalogue: 'plans de carrière' },
  // CRB 046 l.9
  god: { espace: 'gods.json', catalogue: 'dieux' },
  species: { espace: 'species.json', catalogue: 'espèces' },
  // LDB 06 l.278-452 ; #5892
  race: { espace: 'races.json', catalogue: 'races' },
  // LDB 05 l.214 : `species.json › refCareer` nomme sa colonne du Tableau des Classes et Carrières aléatoires.
  carrieresAleatoires: { espace: 'carrieres-aleatoires.json', catalogue: 'colonnes du Tableau des Classes et Carrières aléatoires' },
  talentsAleatoires: { espace: 'talents-aleatoires.json', catalogue: 'tables de Talents aléatoires' },
  navalTrait: { espace: 'naval-traits.json', catalogue: 'traits navals' },
  // PORT du catalogue naval : `MapPlace.port.navalPort` résout AU PARSE, toutes les réfs mortes nommées.
  navalPort: { espace: 'naval-ports.json', catalogue: 'ports' },
  station: { espace: 'stations.json', catalogue: 'stations à bord' },
  crewRole: { espace: 'crew-roles.json', catalogue: 'rôles d’équipage' },
  crewTestType: { espace: 'crew-test-types.json#types', catalogue: 'types de Test d’équipage' },
  table: { espace: 'tables.json', catalogue: 'tables' },
  // Lustria 84 l.11 ; MyEdO/game#5274
  tableDeSites: { espace: 'sites.json', catalogue: 'tables de sites' },
  mutation: { espace: 'mutations.json', catalogue: 'mutations' },
  mutationTable: { espace: 'mutationTables.json', catalogue: 'tables de mutation' },
  etat: { espace: 'etats.json', catalogue: 'états' },
  maladie: { espace: 'maladies.json', catalogue: 'maladies' },
  symptome: { espace: 'symptoms.json', catalogue: 'symptômes' },
  material: { espace: 'materials.json', catalogue: 'matières' },
  // RÈGLE OPTIONNELLE : cible du terme `{rule}` d'une `Formula` (#1599) — une quantité que le livre ne
  // chiffre pas se lit au registre, l'id résout donc AU PARSE comme toute autre référence.
  regleOptionnelle: { espace: 'reglesOptionnelles.json', catalogue: 'règles optionnelles' },
  terrain: { espace: 'terrains.json', catalogue: 'terrains' },
  // PALIER D'ÉCLAIRAGE (#1716) : la semence d'éclairage d'une scène neuve (`semences-de-scene.json`) et
  // `Scene.ambientLight` nomment un palier — l'id résout AU PARSE.
  lightLevel: { espace: 'lightLevels.json', catalogue: 'paliers d’éclairage' },
  prop: { espace: 'props.json', catalogue: 'décors' },
  building: { espace: 'buildings.json', catalogue: 'bâtiments' },
  // AXE de forces/faiblesses (#409) : `activeAxes` d'un projet de scène résout AU PARSE.
  axe: { espace: 'axes.json', catalogue: 'axes' },
  weaponGroup: { espace: 'weaponGroups.json', catalogue: 'groupes d’armes' },
  maneuver: { espace: 'maneuvers.json', catalogue: 'manœuvres' },
  // JEU DE TAVERNE (#1921) : `SceneEntity.tavernGame.id` résout AU PARSE.
  tavernGame: { espace: 'tavernGames.json', catalogue: 'jeux de taverne' },
  // PSYCHOLOGIE (#1595) : `traits.json › capabilities.psychType` résout AU PARSE.
  psychology: { espace: 'psychology.json', catalogue: 'psychologies' },
  // EDO 84 l.24-39 : le mois d'un jour du calendrier et celui que suit un jour intercalaire résolvent AU PARSE.
  mois: { espace: 'calendarMonths.json', catalogue: 'mois du calendrier' },
  phaseDuJour: { espace: 'calendarPhases.json', catalogue: 'phases du jour' },
  regle: { espace: 'regles.json', catalogue: 'règles' },
  // LDB 46 l.34-83 ; VDM 10 l.218-267 : la règle « Incantations Imparfaites » nomme ses tables en vigueur.
  tableDImparfaite: { espace: 'miscast.json', catalogue: 'tables d’Incantation Imparfaite' },
  // VDM 10 l.205-215 ; CRB 070 l.81-91 : la règle « Surincantation » nomme sa table en vigueur.
  tableDeSurincantation: { espace: 'surincantation.json', catalogue: 'tables de Surincantation' },
  // CRB 039 l.211-215 ; CRB 097 l.15-17 : `symptoms.json › groupeDeRemede` nomme un groupe de la règle des remèdes du commerce.
  groupeDeRemedes: { espace: 'regles.json#[remedes-du-commerce].groupesDeSymptomes', catalogue: 'groupes de remèdes du commerce' },
  // LDB 47 l.97 ; RM 48 l.179
  etatDObjet: { espace: 'etats-d-objet.json', catalogue: 'états d’un objet' },
  quality: { espace: 'qualities.json', catalogue: 'qualités' },
  characteristic: { espace: 'characteristics.json', catalogue: 'caractéristiques' },
  // MDG 67 l.11-35, l.55-78 : le péril d'une op `perilDeMer` et l'évitement d'une op `navireMod` résolvent AU PARSE.
  riverPeril: { espace: 'river-perils.json#perils', catalogue: 'périls fluviaux' },
  seaHazard: { espace: 'sea-perils.json#hazards', catalogue: 'périls en mer' },
  fallHeightTable: { espace: 'tables-de-coque.json#[navire].tablesDeChute', catalogue: 'tables de hauteur de chute' },
  // EDOC 043 l.22-39 : la séquelle d'une monte (`Possession.mountInjuries`) et l'op `sequelleDeMonte` résolvent AU PARSE.
  incidentDeMonte: { espace: 'incidents-monture.json#entries', catalogue: 'incidents de monte' },
  // EDOC 044 l.78-83 ; SWC 05 l.91-95, l.169-174 : le problème qu'une op `subirUnProbleme` ou un Critique de coque nomme.
  problemeDeVehicule: { espace: 'problemes-vehicule.json#entries', catalogue: 'problèmes de véhicule' },
  tourbillon: { espace: 'sea-perils.json#tourbillons', catalogue: 'tourbillons' },
  detroit: { espace: 'sea-perils.json#detroits', catalogue: 'Détroits' },
  // MDG 63 l.11, l.28-83 : les axes d'un ciel écrit (`cielEcritSchema`) résolvent AU PARSE.
  precipitation: { espace: 'weather.json#precipitations', catalogue: 'précipitations' },
  visibilite: { espace: 'weather.json#visibilites', catalogue: 'visibilités' },
  forceDeVent: { espace: 'weather.json#vents', catalogue: 'forces de vent' },
  // EDOC 052 l.7-14 : le temps qu'il fait en un lieu (`Scene.meteo`).
  weatherCondition: { espace: 'weather.json#conditions', catalogue: 'conditions météo' },
  // MDG 63 l.43-65 ; EDOC 052 l.43 : la température d'un ciel et d'une condition de météo.
  temperature: { espace: 'weather.json#temperatures', catalogue: 'températures' },
  // EDOC 052 l.7-14 ; Lustria 83 l.21 : les saisons dont un profil de voyage tire la météo d'Étape.
  saisonDeMeteo: { espace: 'weather.json#saisons', catalogue: 'saisons de météo' },
  // VDM 84 l.7-11, VDM 85 l.3-14 ; EER 084 l.7 : l'état magique d'un lieu, son palier de Saturation et ses phénomènes.
  palierDeSaturation: { espace: 'arcane-phenomena.json#saturationLevels', catalogue: 'paliers de Saturation' },
  phenomeneArcanique: { espace: 'arcane-phenomena.json#phenomena', catalogue: 'phénomènes arcaniques' },
  // APPARENCE d'objet (#2948) : `trappings.json › shape`/`formChoices` résolvent AU PARSE contre les
  // racines du catalogue, une variante nomme sa racine et ses étiquettes de naissance.
  apparence: { espace: 'apparences.json', catalogue: 'apparences' },
  classe: { espace: 'classes.json', catalogue: 'classes de carrière' },
  // GABARIT (#2972) : `raceAppearance.json › gabarit` résout AU PARSE.
  gabarit: { espace: 'gabarits.json', catalogue: 'gabarits' },
  // CRB 113 ; TT 03 l.336-343 ; MyEdO/game#6005
  gabaritDeCreature: { espace: 'creatureTemplates.json', catalogue: 'gabarits de créature' },
  // RACE DE RENDU (#3113) : `presets-de-personnage.json › race` et l'id d'une tête de `garde-robe.json` résolvent AU PARSE.
  raceAppearance: { espace: 'raceAppearance.json', catalogue: 'races de rendu' },
  // PLAN DE BESTIAIRE (#2993) : une espèce d'apparence (`especeDApparenceSchema`) résout AU PARSE.
  planDeBestiaire: { espace: 'planDeBestiaire.json', catalogue: 'espèces du plan de bestiaire' },
  // GARDE-ROBE des éléments 3D (#3114) : un type, trois sous-listes discriminées par `kind`
  // (`idDe('gardeRobe', 'piece')`, patron `material`).
  gardeRobe: { espace: 'garde-robe.json', catalogue: 'garde-robe' },
  // EDOC 084 l.166, l.183 ; LDB 85 l.120, l.164
  groupe: { espace: 'groups.json', catalogue: 'groupes' },
  // EDOC 100 l.12 ; LDB 85 l.322
  breathType: { espace: 'breath-types.json', catalogue: 'types de Souffle' },
  // LDB 85 l.174
  damageType: { espace: 'damage-types.json', catalogue: 'types de Dégâts' },
  // VDM 80 l.53 ; ZI 35 l.27
  domain: { espace: 'domains.json', catalogue: 'domaines' },
  book: { espace: 'books.json', catalogue: 'livres' },
  trauma: { espace: 'traumas.json', catalogue: 'séquelles' },
  lightTone: { espace: 'lightTones.json', catalogue: 'tons de lumière' },
  // Effets visuels et sonores (#3771) : un Groupe d'arme, un objet, une forme d'arme, un Domaine désignent leur rendu.
  rendu: { espace: 'rendus.json', catalogue: 'rendus' },
  // #3771 : registre `src/data/schemas/sons/defs`.
  son: { espace: 'vocabulaire:sons', catalogue: 'sons' },
  // Catalogue des cargaisons (#1684) : sous-listes `mer`/`terre` par le discriminant `voie` de son def.
  cargo: { espace: 'cargoes.json', catalogue: 'cargaisons' },
  // Salzenmund 69 l.37-42, 71 l.73-79 ; MyEdO/game#7473
  natureDeContrebande: { espace: 'contrebande.json#natures', catalogue: 'natures de contrebande' },
  statutDeContrebande: { espace: 'contrebande.json#generateur.entries', catalogue: 'statuts de contrebande' },
  merchant: { espace: 'merchants.json', catalogue: 'archétypes de marchand' },
  action: { espace: 'actions.json', catalogue: 'actions' },
  activity: { espace: 'activities.json', catalogue: 'activités' },
  sceneDeBataille: { espace: 'activities.json?sceneKind', catalogue: 'scènes de bataille' },
  location: { espace: 'locations.json', catalogue: 'lieux' },
  // EDOC 091 l.9 ; #5473
  faction: { espace: 'factions.json', catalogue: 'factions' },
  // VDM 75 l.40 ; MSRC 07 l.17-38 ; MyEdO/game#5491
  milieu: { espace: 'milieux.json', catalogue: 'milieux' },
  jourIntercalaire: { espace: 'calendarIntercalary.json', catalogue: 'jours intercalaires' },
  terrainDElection: { espace: 'terrains-d-election.json', catalogue: 'terrains d’élection' },
  // MDG 55 l.26-28 ; MDG 60 l.7-9 ; #7491
  propulsion: { espace: 'propulsions.json', catalogue: 'propulsions' },
  // MSRC 27 l.5-11 ; MDG 59 l.9 ; #7491
  localisationDeCoque: { espace: 'localisations-de-coque.json', catalogue: 'localisations de coque' },
  tableDeCoque: { espace: 'tables-de-coque.json', catalogue: 'tables de coque' },
  voieDeDeplacement: { espace: 'voies-de-deplacement.json', catalogue: 'voies de déplacement' },
  // EDOC 050 l.7 ; MyEdO/game#6498
  profilDeVoyage: { espace: 'profils-de-voyage.json', catalogue: 'profils de voyage' },
  reseauRoutier: { espace: 'reseau-routier.json', catalogue: 'réseau routier' },
  // HEPG 51
  methodeDIntrigue: { espace: 'methodes-d-intrigue.json', catalogue: 'méthodes d’intrigue' },
  // MyEdO/game#7489
  generateur: { espace: 'generateurs.json', catalogue: 'générateurs' },
  especesAleatoires: { espace: 'especes-aleatoires.json', catalogue: 'Tableaux des Races aléatoires' },
  // MyEdO/game#6459
  lisiere: { espace: 'lisieres.json', catalogue: 'lisières' },
  // ADE II 21 l.25-36 ; MyEdO/game#738
  artefact: { espace: 'artefacts.json', catalogue: 'genres d’artefact' },
  // ADE II 21 l.167 ; MyEdO/game#738
  astre: { espace: 'astres.json', catalogue: 'astres' },
  // #5599
  doctrine: { espace: 'doctrines.json', catalogue: 'doctrines de combat' },
  serviceDeLieu: { espace: 'lieux-services.json', catalogue: 'services de lieu' },
  // DSLF 043-053
  contact: { espace: 'contacts.json', catalogue: 'contacts' },
  // LDB 06 l.115-127
  motivation: { espace: 'motivations.json', catalogue: 'motivations' },
  // LDB 06 l.475-523
  sorteDAmbition: { espace: 'sortesDAmbition.json', catalogue: 'sortes d’Ambition' },
  // Lustria 86 l.64 ; MyEdO/game#5480
  croissance: { espace: 'croissances.json', catalogue: 'croissances' },
  // MyEdO/game#7769
  affaireDeVille: { espace: 'affaires-de-ville.json', catalogue: 'affaires d’une ville' },
  // MyEdO/game#7712
  accord: { espace: 'accords.json', catalogue: 'accords' },
  jauge: { espace: 'jauges.json', catalogue: 'jauges' },
  // EERC 103 l.11-41 ; EERC 104 l.25
  travail: { espace: 'mass-battle.json#travaux', catalogue: 'travaux de défense' },
  // #2968 P-art : registre `src/data/schemas/fonds/defs`.
  fond: { espace: 'vocabulaire:fonds', catalogue: 'bandes d’ambiance' },
} as const satisfies Record<string, DeclarationDeType>;

export type TypeEntite = keyof typeof TYPES;

declare const CLE_DE_LA_PORTEE: unique symbol;

/** PORTÉE LOCALE : la collection `collection` de l'objet qui l'ouvre, et son `catalogue` tel que l'auteur le
 *  nomme, comme `DeclarationDeType` ; `retient` : les filtres (`retenuParFiltre`) que chaque entrée admise passe tous,
 *  toute la collection sans eux. Une référence la désigne par IDENTITÉ. */
export interface PorteeLocale<K extends string = string> {
  readonly collection: string;
  readonly catalogue: string;
  readonly retient?: readonly FiltreDEspace[];
  /** Le type des ids qu'elle désigne, que rend sa feuille (`ref(portee)`, `refs(portee)`) ; `string` sans marque. */
  readonly [CLE_DE_LA_PORTEE]?: K;
}

/** Ce que désigne une référence validée : un type de `TYPES`, ou la portée locale `local:<collection>`. */
export type CibleDeReference = TypeEntite | `local:${string}`;

const cibleLocale = (portee: PorteeLocale): CibleDeReference => `local:${portee.collection}`;

/** Les feuilles construites par `ref(portee)`, avec leur portée. */
const FEUILLES_LOCALES = new WeakMap<object, PorteeLocale>();

/** La portée d'une feuille construite par `ref(portee)`, `undefined` si le nœud n'en est pas une. */
export const porteeDeLaFeuille = (noeud: unknown): PorteeLocale | undefined =>
  typeof noeud === 'object' && noeud !== null ? FEUILLES_LOCALES.get(noeud) : undefined;

/** La portée où l'objet qui l'ouvre (`ouvrirPortees`) juge la valeur `id` de la feuille `noeud` : celle de `ref(portee)`,
 *  ou celle d'une feuille `idDe(type, sousListe, { portee })` pour un id ABSENT de son espace (un id présent, la
 *  feuille le juge) ; sans `id`, la portée que la feuille déclare. `undefined` hors de ces feuilles. */
export function porteeDuJugementLocal(noeud: unknown, id?: string): PorteeLocale | undefined {
  const locale = porteeDeLaFeuille(noeud);
  if (locale !== undefined) return locale;
  const declaration = declarationLue(noeud);
  if (declaration?.portee === undefined) return undefined;
  return id === undefined || !lecteurCourant(espaceDe(declaration.type), siteDuJugementLocal(declaration.type)).has(id) ? declaration.portee : undefined;
}

const siteDuJugementLocal = (type: TypeEntite): string => `idDe('${type}', …, { portee })`;

/** Le refus de l'id `id` de la référence locale `noeud`, absent de la collection de sa portée : sous une portée déclarée
 *  VIDE (`ouvrirPortees(…, 'vide')`), la feuille `idDe(type, sousListe, { portee })` vaut son catalogue seul et refuse
 *  comme lui (`refusDe`) ; sinon `refMorteLocale`. */
export function refusDeLaRefLocale(noeud: unknown, portee: PorteeLocale, id: string, vide: boolean): string {
  const declaration = vide && porteeDeLaFeuille(noeud) === undefined ? declarationLue(noeud) : undefined;
  return (declaration && refusDe(lectureCourante(), declaration.type, declaration.sousListe, siteDuJugementLocal(declaration.type), id)) ?? refMorteLocale(portee, id);
}

/** Clé de l'espace qui fait autorité sur les ids d'un type. */
export function espaceDe(type: TypeEntite): string {
  return TYPES[type].espace;
}

/** Lecture des ids d'un espace par sa clé : `undefined`, aucun espace. #5070 */
export type LectureDIds = (cle: string) => ReadonlySet<string> | undefined;

/** Ids d'un espace DÉSIGNÉ, lus par `lire` : une clé absente LÈVE — un désignateur qui vise un espace que la phase 2
 *  ne mesure pas refuserait tout en silence. */
function idsDesignes(lire: LectureDIds, cle: string, site: string): ReadonlySet<string> {
  const ids = lire(cle);
  if (!ids) throw new Error(`${site} : « ${cle} » n'est aucun espace des ids lus (l'INDEX DES IDS, \`npm run gen\`, ou le catalogue jugé).`);
  return ids;
}

/** La FENÊTRE d'un jugement : la lecture des ids, et le catalogue `cat` que lit `catalogueLu` ; sans `cat`, la fenêtre
 *  de FORME (`aLaFormeDe`), où aucun raffinement de catalogue ne juge. */
interface Fenetre {
  readonly ids: LectureDIds;
  readonly cat?: Catalogue;
}

/** Les ids de tout espace, sous la fenêtre de forme : chacun admis. */
const TOUS_LES_IDS: ReadonlySet<string> = new (class extends Set<string> {
  override has(): boolean {
    return true;
  }
})();

/** La fenêtre de FORME : chaque id admis, aucun catalogue. */
const FENETRE_DE_FORME: Fenetre = { ids: () => TOUS_LES_IDS };

/** La fenêtre posée, le temps d'un `sousLaFenetre` ; `undefined` hors de lui. */
let fenetre: Fenetre | undefined;

/** La fenêtre posée ; hors d'elle, une lecture d'ids ou de catalogue LÈVE : un jugement se fait sous un catalogue
 *  (`parserSousCatalogue`, `jugerSousCatalogue`, `schemas/catalogue/references.ts`). */
function fenetreCourante(): Fenetre {
  if (!fenetre) throw new Error('Lecture d’ids hors de la fenêtre d’un catalogue : jugez sous `parserSousCatalogue` ou `jugerSousCatalogue` (`schemas/catalogue/references.ts`).');
  return fenetre;
}

/** La lecture des ids que lit un jugement : celle de la fenêtre. */
const lectureCourante = (): LectureDIds => fenetreCourante().ids;

/** Ids d'un espace DÉSIGNÉ, à la lecture courante. */
const lecteurCourant = (cle: string, site: string): ReadonlySet<string> => idsDesignes(lectureCourante(), cle, site);

/** `juger()` sous la fenêtre `{ ids, cat }`, rendue à la précédente en sortie, levée comprise : la porte d'un parse sous
 *  un catalogue (`schemas/catalogue/references.ts`). */
export function sousLeCatalogue<T>(ids: LectureDIds, cat: Catalogue, juger: () => T): T {
  return sousLaFenetre({ ids, cat }, juger);
}

/** `juger()` sous la fenêtre `f`, rendue à la précédente en sortie, levée comprise. */
function sousLaFenetre<T>(f: Fenetre, juger: () => T): T {
  const precedente = fenetre;
  fenetre = f;
  try {
    return juger();
  } finally {
    fenetre = precedente;
  }
}

/** Le catalogue que juge un raffinement : celui de la fenêtre ; la fenêtre de forme n'en porte aucun. */
export const catalogueDeLaFenetre = (): Catalogue => {
  const { cat } = fenetreCourante();
  if (!cat) throw new Error('La fenêtre de forme ne porte aucun catalogue.');
  return cat;
};

/** Un raffinement de catalogue juge-t-il ? Pas sous la fenêtre de forme. */
const jugeLeCatalogue = (): boolean => fenetreCourante().cat !== undefined;

/** Les champs DISCRIMINANTS et les MARQUEURS que le plan généré (`ESPACES_DU_FICHIER`) déclare à l'espace `espace`
 *  (paramètres `espace.discriminant` et `espace.marqueurs` de son def). */
function filtresDuPlan(espace: string): { readonly discriminants: readonly string[]; readonly marqueurs: readonly string[] } {
  const lue = lireCleDEspace(espace);
  const pas = JSON.stringify(pasDeLaSuite(lue.niche ?? ''));
  const site = (ESPACES_DU_FICHIER[lue.fichier] ?? []).find((e) => JSON.stringify(e.pas) === pas);
  return site?.forme === 'liste' ? { discriminants: site.discriminant ?? [], marqueurs: site.marqueurs ?? [] } : { discriminants: [], marqueurs: [] };
}

/**
 * Clé d'espace de la sous-liste `valeur` d'un type, parmi ses filtres candidats : la sous-liste MARQUÉE (`<espace>?<valeur>`)
 * quand le plan déclare le marqueur `valeur`, et la sous-liste DISCRIMINÉE (`<espace>?<champ>=<valeur>`) de chacun de ses
 * champs discriminants. Le candidat dont la sous-liste, lue par `lire`, porte un id ; aucun, le premier (sous-liste vide).
 * Une valeur que plusieurs filtres portent (`weaponGroups.json` : `combat`, `kind` ; un marqueur homonyme d'une valeur
 * discriminée) lève : une sous-liste se désigne par une valeur qu'UN SEUL filtre porte.
 */
function cleDeSousListe(lire: LectureDIds, type: TypeEntite, valeur: string, site: string): string {
  const espace = espaceDe(type);
  const { discriminants, marqueurs } = filtresDuPlan(espace);
  const cles = [...(marqueurs.includes(valeur) ? [cleFiltree(espace, { champ: valeur })] : []), ...discriminants.map((champ) => cleFiltree(espace, { champ, vaut: valeur }))];
  if (!cles.length) throw new Error(`${site} : ${espace} n'a aucun champ discriminant ni marqueur « ${valeur} » (paramètres \`espace.discriminant\` et \`espace.marqueurs\` de son def).`);
  const portees = cles.filter((cle) => (lire(cle)?.size ?? 0) > 0);
  if (portees.length > 1) throw new Error(`${site} : ${espace} porte la valeur « ${valeur} » sous ${portees.length} filtres (${portees.join(', ')}).`);
  return portees[0] ?? cles[0];
}

/**
 * SOUS-LISTE qu'une feuille `idDe` retient de l'espace de son type : une chaîne, la sous-liste
 * MARQUÉE par ce marqueur (`idDe('crewTestType', 'heuresParTest')`) ou DISCRIMINÉE de cette valeur
 * (`idDe('material', 'prop')`) ; une `SousListeMarquee`, l'espace PRIVÉ des
 * sous-listes MARQUÉES qu'elle nomme — `idDe('trapping', INSTANCIABLE_PAR_ID)`.
 */
export type SousListe = string | SousListeMarquee;

/** Clé de la sous-liste marquée `marqueur` de l'espace d'un type (paramètre `espace.marqueurs` du def). */
const cleDuMarqueur = (type: TypeEntite, marqueur: string): string => cleFiltree(espaceDe(type), { champ: marqueur });

/** Refus d'une référence à l'entrée `id` qui porte le marqueur `marqueur`, ou `null` sans marqueur. */
const refusDeMarqueur = (type: TypeEntite, id: string, marqueur: string | undefined): string | null =>
  marqueur === undefined
    ? null
    : `« ${id} » porte le marqueur « ${marqueur} » : cette référence l'exclut du catalogue des ${TYPES[type].catalogue} (${espaceDe(type)}).`;

/** Le refus d'un id PRÉSENT dans l'espace de son type par une sous-liste marquée, lu par `lire` — `null` s'il est ADMIS. */
function refusDuMarqueur(lire: LectureDIds, type: TypeEntite, sousListe: SousListeMarquee, site: string, id: string): string | null {
  return refusDeMarqueur(type, id, sousListe.horsMarqueurs.find((m) => idsDesignes(lire, cleDuMarqueur(type, m), site).has(id)));
}

/** Le refus d'un id par une sous-liste NOMMÉE par une chaîne, marquée ou discriminée (`cleDeSousListe`), lu par `lire` —
 *  `null` s'il est ADMIS. */
const refusDeLaSousListeNommee = (lire: LectureDIds, type: TypeEntite, sousListe: string, site: string, id: string): string | null =>
  idsDesignes(lire, cleDeSousListe(lire, type, sousListe, site), site).has(id)
    ? null
    : `« ${id} » est hors de la sous-liste « ${sousListe} » du catalogue des ${TYPES[type].catalogue} (${espaceDe(type)}).`;

/** Le refus d'une sous-liste, jugé sur l'ENTRÉE résolue (objet du catalogue ou de la campagne) — la
 *  `SousListeMarquee` sur ses champs (`marqueurPorte`), la sous-liste nommée sur son id, lue par `lire` —, lu par le sélecteur qui
 *  résout une saisie hors du registre. */
function refusDeLEntree(lire: LectureDIds, type: TypeEntite, sousListe: SousListe, entree: { readonly id: string }): string | null {
  return typeof sousListe === 'string'
    ? refusDeLaSousListeNommee(lire, type, sousListe, `refusDeLEntree('${type}')`, entree.id)
    : refusDeMarqueur(type, entree.id, marqueurPorte(sousListe, entree));
}

/** Le refus d'un id par une feuille `idDe(type, sousListe?)`, lu par `lire` — `null` s'il est ADMIS —, lu à chaque
 *  validation. */
function refusDe(lire: LectureDIds, type: TypeEntite, sousListe: SousListe | undefined, site: string, id: string): string | null {
  if (typeof sousListe === 'string') return refusDeLaSousListeNommee(lire, type, sousListe, site, id);
  if (!idsDesignes(lire, espaceDe(type), site).has(id)) return refMorte(type, id);
  return sousListe === undefined ? null : refusDuMarqueur(lire, type, sousListe, site, id);
}

/**
 * L'ENTRÉE résolue appartient-elle à la sous-liste marquée ? Le runtime juge l'entrée elle-même (objet
 * du catalogue OU de la campagne, `noyau/monde/resolveursDuNarratif.ts`) par `marqueurPorte`, le prédicat
 * qui bâtit les clés `<espace>?!<marqueur>,…` que `refusDuMarqueur` lit au schéma.
 */
export function dansLaSousListe(sousListe: SousListeMarquee, entree: object): boolean {
  return marqueurPorte(sousListe, entree) === undefined;
}

/** Les ids ADMIS par `idDe(type, sousListe)`, dans l'ordre de la donnée, lus par `lire` — les options d'un sélecteur
 *  et les producteurs qui énumèrent la sous-liste. */
function idsDeLaSousListe(lire: LectureDIds, type: TypeEntite, sousListe: SousListe): readonly string[] {
  const site = `idsDeLaSousListe('${type}')`;
  if (typeof sousListe === 'string') return [...idsDesignes(lire, cleDeSousListe(lire, type, sousListe, site), site)];
  return [...idsDesignes(lire, espaceDe(type), site)].filter((id) => refusDuMarqueur(lire, type, sousListe, site, id) === null);
}

/** Ids admis de `type`, lus par `lire` — l'ensemble que juge `idDe(type)`. */
const idsDe = (lire: LectureDIds, type: TypeEntite): ReadonlySet<string> => idsDesignes(lire, espaceDe(type), `idsDe('${type}')`);

/** Ids admis de `type` à la lecture courante. */
const idsCourants = (type: TypeEntite): ReadonlySet<string> => idsDe(lectureCourante(), type);

type LecturesDeCatalogue<T extends TypeEntite> = {
  readonly ids: () => ReadonlySet<string>;
  readonly refus: (id: string, sousListe?: SousListe) => string | null;
  readonly refusDeLEntree: (sousListe: SousListe, entree: { readonly id: string }) => string | null;
  readonly porteLeMarqueur: (marqueur: MarqueurDe<T>) => (id: string) => boolean;
};

type LecturesDeSpecialisations = {
  readonly refus: (id: string, spec: string) => RefusDeSpec | null;
  readonly message: (id: string, spec: string, refus: RefusDeSpec, admetChoix: boolean) => string;
  readonly estSpecialisable: (id: string) => boolean;
  /** L'entrée exige-t-elle une spécialisation, désignée ou au choix ? LDB 09 l.36-40, l.250 */
  readonly exigeUneSpecialisation: (id: string) => boolean;
  readonly specAuCatalogue: (id: string, spec: string) => boolean;
  readonly marqueurDeLaForme: (id: string, spec: string) => FormeDeMarqueur | undefined;
  readonly specDe: (id: string) => z.ZodType<string>;
};

type LecturesDeLaSpecialisation = {
  readonly refus: (spec: string) => RefusDeSpec | null;
  readonly message: (spec: string, refus: RefusDeSpec, admetChoix: boolean) => string;
  readonly entreeOuverte: () => boolean;
};

export type LecturesDuRaffinement = {
  readonly catalogue: <T extends TypeEntite>(type: T, site?: string) => LecturesDeCatalogue<T>;
  /** Déclare les espaces de `lus` (un type d'entité, ou un document du `Catalogue` qu'aucun type ne désigne), et rend
   *  l'accès PARESSEUX au catalogue jugé (`catalogueDeLaFenetre`). */
  readonly catalogueLu: (...lus: readonly (TypeEntite | DocumentDuCatalogue)[]) => () => Catalogue;
  readonly specialisations: (type: TypeEntite) => LecturesDeSpecialisations;
  readonly specialisation: (type: TypeEntite, id: string) => LecturesDeLaSpecialisation;
};

/** Un document du `Catalogue` par sa clé de fichier, inscrite telle quelle au registre (`lireCleDEspace`). */
type DocumentDuCatalogue = Extract<keyof Catalogue, `${string}.json`>;

/** Aucun `TypeEntite` ne finit par `.json`. */
const estDocumentDuCatalogue = (lu: TypeEntite | DocumentDuCatalogue): lu is DocumentDuCatalogue => lu.endsWith('.json');

type SpecialisationsLues = { readonly espace: string; readonly id?: string };
type DependancesDuRaffinement = {
  readonly espaces: readonly string[];
  readonly specialisations: readonly SpecialisationsLues[];
};

const DEPENDANCES_PAR_RAFFINEMENT = new WeakMap<object, DependancesDuRaffinement>();

/** Les lectures d'ids et de spécialisations à la lecture courante, sous le catalogue de la fenêtre. */
const lecturesCourantes = (): LecturesDesIds => lecturesDesIds(lectureCourante(), catalogueDeLaFenetre());

/** Un contrôle de schéma et les lectures des catalogues qu'il construit. */
export function raffinementDeCatalogue<V = unknown>(
  construire: (lire: LecturesDuRaffinement) => (valeur: V, ctx: z.RefinementCtx) => void,
): z.core.$ZodCheck<V> {
  const espaces = new Set<string>();
  const specialisations: SpecialisationsLues[] = [];
  const juger = construire({
    catalogue: (type, site = `raffinementDeCatalogue('${type}')`) => {
      espaces.add(espaceDe(type));
      return {
        ids: () => idsCourants(type),
        refus: (id, sousListe) => refusDe(lectureCourante(), type, sousListe, site, id),
        refusDeLEntree: (sousListe, entree) => refusDeLEntree(lectureCourante(), type, sousListe, entree),
        porteLeMarqueur: (marqueur) => {
          DESIGNATIONS.add(cleDuMarqueur(type, marqueur));
          return (id) => porteLeMarqueur(type, marqueur, id, catalogueDeLaFenetre());
        },
      };
    },
    catalogueLu: (...lus) => {
      for (const lu of lus) espaces.add(estDocumentDuCatalogue(lu) ? lu : espaceDe(lu));
      return catalogueDeLaFenetre;
    },
    specialisations: (type) => {
      const espace = espaceDe(type);
      espaces.add(espace);
      specialisations.push({ espace });
      return {
        refus: (id, spec) => lecturesCourantes().refusDeSpec(type, id, spec),
        message: (id, spec, refus, admetChoix) => messageDeRefusDeSpec(type, id, spec, refus, admetChoix, catalogueDeLaFenetre()),
        estSpecialisable: (id) => lecturesCourantes().estSpecialisable(type, id),
        exigeUneSpecialisation: (id) => lecturesCourantes().estSpecialisable(type, id) && !admiseSansSpecialisation(type, id, catalogueDeLaFenetre()),
        specAuCatalogue: (id, spec) => lecturesCourantes().specAuCatalogue(type, id, spec),
        marqueurDeLaForme: (id, spec) => marqueurDeLaForme(type, id, spec, catalogueDeLaFenetre()),
        specDe: (id) => specDe(type, id),
      };
    },
    specialisation: (type, id) => {
      const espace = espaceDe(type);
      espaces.add(espace);
      specialisations.push({ espace, id });
      return {
        refus: (spec) => lecturesCourantes().refusDeSpec(type, id, spec),
        message: (spec, refus, admetChoix) => messageDeRefusDeSpec(type, id, spec, refus, admetChoix, catalogueDeLaFenetre()),
        entreeOuverte: () => entreeOuverte(type, id, catalogueDeLaFenetre()),
      };
    },
  });
  const controle = z.superRefine<V>((valeur, ctx) => (jugeLeCatalogue() ? juger(valeur, ctx) : undefined));
  DEPENDANCES_PAR_RAFFINEMENT.set(controle, { espaces: [...espaces], specialisations });
  return controle;
}

/** Pose un raffinement de catalogue sur un nœud en conservant le type de ce dernier. */
export function affinerAvecCatalogues<S extends z.ZodType>(
  schema: S,
  construire: (lire: LecturesDuRaffinement) => (valeur: z.output<S>, ctx: z.RefinementCtx) => void,
): S {
  return schema.check(raffinementDeCatalogue(construire));
}

/** Les catalogues directs et les univers de spécialisations lus par ce contrôle. */
export function dependancesDuRaffinement(controle: unknown): DependancesDuRaffinement | undefined {
  return typeof controle === 'object' && controle !== null ? DEPENDANCES_PAR_RAFFINEMENT.get(controle) : undefined;
}

const AUCUN_ID: ReadonlySet<string> = new Set();

/** Catalogue de spécialisations d'UNE entrée, lu par `lire` (vide = l'entrée n'en déclare aucune, ou `id` n'est aucune
 *  entrée de `type`) : l'espace de ses `specs` (`<espace>#[<id>].specs`), l'univers de sa `specsSource` compris
 *  (`lectureDeLEspace`). */
function catalogueSpecs(lire: LectureDIds, type: TypeEntite, id: string): readonly string[] {
  return lire(espaceDe(type))?.has(id) ? [...(lire(cleDesSpecs(espaceDe(type), id)) ?? AUCUN_ID)] : [];
}

/** La spécialisation `spec` DÉSIGNE-t-elle une entrée du catalogue de l'entrée `id` de `type`
 *  (`catalogueSpecs`) ? Appartenance seule — la résolution d'un id en libellé, le parse inverse d'un
 *  libellé, une garde « la spéc imprimée est au catalogue » ; l'ADMISSION se juge par `refusDeSpec`,
 *  qui la lit. */
const specAuCatalogue = (lire: LectureDIds, type: TypeEntite, id: string, spec: string): boolean => catalogueSpecs(lire, type, id).includes(spec);

/**
 * L'entrée porte-t-elle des Spécialisations ? La DONNÉE le dit, par un catalogue NON VIDE — `specs[]`
 * inline ou univers d'une `specsSource` —, ou par le marqueur `specsOpen` d'une entrée OUVERTE de `cat`
 * (`entreeOuverte`), dont la spécialisation peut être un texte libre sans catalogue (l'Aspect d'un
 * Trait, `LDB 85 l.81-83`). Sinon, ni `spec` ni `choix` n'ont de sens : la réf est un `ref(type)` nu.
 * Pour les Compétences, ce catalogue est celui des Compétences Groupées (`LDB 09 l.36`) ; pour les
 * autres types, c'est une déclaration du catalogue app-owned, sans équivalent au livre.
 */
const estSpecialisable = (lire: LectureDIds, cat: Catalogue, type: TypeEntite, id: string): boolean =>
  catalogueSpecs(lire, type, id).length > 0 || entreeOuverte(type, id, cat);

/** Les lectures d'ids et de spécialisations sous la lecture `lire` et le catalogue `cat`. */
export interface LecturesDesIds {
  readonly idsDeLEspace: LectureDIds;
  readonly idsDe: (type: TypeEntite) => ReadonlySet<string>;
  readonly idsDeLaSousListe: (type: TypeEntite, sousListe: SousListe) => readonly string[];
  readonly refusDeLEntree: (type: TypeEntite, sousListe: SousListe, entree: { readonly id: string }) => string | null;
  readonly catalogueSpecs: (type: TypeEntite, id: string) => readonly string[];
  readonly specAuCatalogue: (type: TypeEntite, id: string, spec: string) => boolean;
  readonly estSpecialisable: (type: TypeEntite, id: string) => boolean;
  readonly refusDeSpec: (type: TypeEntite, id: string, spec: string) => RefusDeSpec | null;
}

/** Les lectures liées, mémoïsées par la lecture puis par le catalogue. */
const lecturesParLecture = memoParIdentite((lire: LectureDIds) =>
  memoParIdentite((cat: Catalogue): LecturesDesIds => ({
    idsDeLEspace: lire,
    idsDe: (type) => idsDe(lire, type),
    idsDeLaSousListe: (type, sousListe) => idsDeLaSousListe(lire, type, sousListe),
    refusDeLEntree: (type, sousListe, entree) => refusDeLEntree(lire, type, sousListe, entree),
    catalogueSpecs: (type, id) => catalogueSpecs(lire, type, id),
    specAuCatalogue: (type, id, spec) => specAuCatalogue(lire, type, id, spec),
    estSpecialisable: (type, id) => estSpecialisable(lire, cat, type, id),
    refusDeSpec: (type, id, spec) => refusDeSpec(lire, cat, type, id, spec),
  })));

/** Les lectures d'ids et de spécialisations sous la lecture `lire` et le catalogue `cat` (#5070), les entrées lues sur
 *  `cat` (`schemas/catalogue/marqueurs.ts`) : la porte de `schemas/catalogue/ids.ts`. */
export const lecturesDesIds = (lire: LectureDIds, cat: Catalogue): LecturesDesIds => lecturesParLecture(lire)(cat);

/** Refus d'un id qu'aucune entrée du catalogue de `type` ne porte : l'espace, et le registre d'un
 *  vocabulaire d'art (`REGISTRE_DU_VOCABULAIRE_D_ART`). */
export function refMorte(type: TypeEntite, id: string): string {
  const espace = espaceDe(type);
  const art = vocabulaireDuFichier(espace);
  const registre = art === undefined ? undefined : REGISTRE_DU_VOCABULAIRE_D_ART[art];
  return `« ${id} » est absent du catalogue des ${TYPES[type].catalogue} (${registre === undefined ? espace : `${espace}, registre ${registre}`}).`;
}

/** Refus d'un id qu'aucune entrée de la collection d'une portée locale ne porte. */
export const refMorteLocale = (portee: PorteeLocale, id: string): string =>
  `« ${id} » est absent du catalogue des ${portee.catalogue} (collection « ${portee.collection} » du document).`;

/**
 * Clé du repère dans les `params` d'une issue : privée au module, donc infalsifiable par un autre
 * émetteur. Le repère porte le type d'entité validé.
 */
const REPERE: unique symbol = Symbol('repère de parse de mesure');

/** Clé du repère de NŒUD D'OP : même régime que `REPERE`, émis par `marquerOpAtteinte`. */
const REPERE_OP: unique symbol = Symbol('repère de nœud d’op');

/** Un `mesureDuParse` est-il en cours ? Le temps SYNCHRONE de l'appel, qui seul l'écrit, et jamais ailleurs : aucun export n'expose l'état. */
let parseDeMesure = false;

/** Ce qu'une feuille `idDe` déclare : le type référencé, sa sous-liste, `portee` (un id absent de l'espace
 *  n'est pas une référence du type : l'objet qui ouvre la portée le juge contre sa collection), et
 *  `repereDuPorteur` (la feuille n'émet pas son repère au parse de mesure : son porteur l'émet, `recordDIds`). */
export interface FeuilleDId {
  readonly type: TypeEntite;
  readonly sousListe?: SousListe;
  readonly portee?: PorteeLocale;
  readonly repereDuPorteur?: true;
}

/** Ce qu'une feuille `specDe` déclare : l'entrée (`type`, `id`) dont elle porte la spécialisation. */
export interface FeuilleDeSpec {
  readonly type: TypeEntite;
  readonly id: string;
}

/** La déclaration (`FeuilleDeSpec`) d'une feuille construite par `specDe` ou `specFermeeDe`, `undefined` si le nœud
 *  n'en est pas une : la porte du registre des feuilles de spécialisation (`interne/feuillesDeSpec.ts`). */
export const declarationDeFeuilleDeSpec = (noeud: unknown): FeuilleDeSpec | undefined => declarationDeSpecLue(noeud);

/** La déclaration (`FeuilleDId`) d'une feuille construite par `idDe`, `undefined` si le nœud n'en est pas une :
 *  la porte du registre des feuilles (`interne/feuilles.ts`), que lit la garde du masquage (`parse-de-mesure.test.ts`). */
export const declarationDeFeuilleDId = (noeud: unknown): FeuilleDId | undefined => declarationLue(noeud);

/** Le nœud est-il une référence emboîtée `{ id }` (`objetDeRef`) ? */
export const estRefEmboitee = (noeud: unknown): boolean => produitDe(noeud)?.fabrique === 'objetDeRef';

/** Le type référencé par une feuille construite par `idDe`, `undefined` si le nœud n'en est pas une. */
export const typeDeFeuilleDId = (noeud: unknown): TypeEntite | undefined => typeLu(noeud);

/** Le nœud est-il une feuille construite par `idDe` ? */
export const estFeuilleDId = (noeud: unknown): boolean => feuilleLue(noeud);

/** Les espaces que les feuilles `idDe` et les `lire.catalogue(…).porteLeMarqueur` construits désignent : une clé d'espace
 *  (`SousListeMarquee` comprise), ou `<espace>\0<valeur>` pour une sous-liste nommée, marquée ou discriminée — la cible que
 *  `espaces-contrat.test.ts` exige à l'INDEX DES IDS. */
const DESIGNATIONS = new Set<string>();

/** Chaque désignation construite, en clé d'espace (la valeur nommée résolue par `cleDeSousListe`). */
export function espacesDesignes(lire: LectureDIds): string[] {
  return [...DESIGNATIONS].map((d) => {
    const [espace, valeur] = d.split('\u0000');
    if (valeur === undefined) return espace;
    const type = (Object.keys(TYPES) as TypeEntite[]).find((t) => espaceDe(t) === espace)!;
    return cleDeSousListe(lire, type, valeur, `idDe('${type}', '${valeur}')`);
  });
}

/**
 * Schéma d'un id NU de `type` : refiné contre le catalogue jugé, typé `Id<type, sousListe>` à la sortie, l'union générée de son espace. C'est la
 * FEUILLE porteuse de la référence, et la SEULE vérification d'un id contre le catalogue sous
 * `src/data/schemas` : au parse de mesure (`mesureDuParse`), chaque validation réussie y émet un
 * REPÈRE, que le volet SLOTS de `docs/structures-donnees.md` lit comme le côté DÉCLARÉ.
 *
 * La liste admise se LIT À CHAQUE VALIDATION, sur le catalogue de la fenêtre du jugement (`sousLeCatalogue`) : les
 * schémas, eux, se construisent UNE fois au chargement du module, et une lecture faite à la construction rendrait une
 * entité créée au Compendium invalide pour toute donnée qui la référence. La construction ne lit aucun catalogue : un
 * espace désigné et absent LÈVE au parse, et `espaces-contrat.test.ts` exige la cible de chaque désignation
 * (`espacesDesignes`).
 *
 * `portee` : un id ABSENT de l'espace désigne une entrée de la collection de la PORTÉE LOCALE `portee`
 * (objets de la campagne, `OBJETS_DU_PROJET`) : l'objet qui l'ouvre (`ouvrirPortees`) le juge et en émet le
 * repère local ; hors de tout ouvreur, la feuille l'admet sans le juger. Un id PRÉSENT reste jugé par la
 * sous-liste et n'émet que le repère du type.
 *
 * `nue` : la sortie reste un `string` ouvert — la réf que le moteur et ses appelants construisent
 * nue partout (`SourceRef.book`, `grammaire/valeurs/source.ts`). Le jugement au parse est le même.
 */
export function idDe<T extends TypeEntite>(type: T, sousListe: SousListe | undefined, options: { readonly portee?: PorteeLocale; readonly nue: true }): z.ZodType<string, string>;
export function idDe<T extends TypeEntite, S extends SousListe | undefined = undefined>(type: T, sousListe?: S, options?: { readonly portee?: PorteeLocale }): z.ZodType<Id<T, S>, string>;
export function idDe<T extends TypeEntite, S extends SousListe | undefined = undefined>(type: T, sousListe?: S, options?: { readonly portee?: PorteeLocale; readonly nue?: true }): z.ZodType<Id<T, S>, string> {
  return feuilleDId(type, sousListe, options?.portee, true);
}

/** L'id d'une entrée du type `T` là où sa propre collection le déclare : une chaîne au type de son vocabulaire. */
export const idPropre = <T extends TypeEntite>(_type: T) => z.string() as unknown as z.ZodType<Id<T>, string>;

/** Le site d'une feuille d'id, tel que l'écrit son appel : il désigne son espace (`idsDesignes`). */
function siteDeFeuille(type: TypeEntite, sousListe: SousListe | undefined, portee: PorteeLocale | undefined): string {
  return (sousListe === undefined
    ? `idDe('${type}'`
    : typeof sousListe === 'string'
      ? `idDe('${type}', '${sousListe}'`
      : `idDe('${type}', { horsMarqueurs: [${sousListe.horsMarqueurs.map((m) => `'${m}'`).join(', ')}] }`) + (portee ? `, { portee: '${portee.collection}' })` : ')');
}

/** Le corps de `idDe`. `avecRepere` : la feuille émet son repère au parse de mesure ; sans repère, le
 *  porteur l'émet lui-même (`recordDIds`, dont la clé ne doit porter aucune issue pour que zod en parse
 *  la valeur). */
function feuilleDId<T extends TypeEntite, S extends SousListe | undefined>(type: T, sousListe: S | undefined, portee: PorteeLocale | undefined, avecRepere: boolean): z.ZodType<Id<T, S>, string> {
  const site = siteDeFeuille(type, sousListe, portee);
  const verifier = (refuser: (id: string) => string | null) => (v: string, ctx: z.RefinementCtx) => {
    if (portee && !lecteurCourant(espaceDe(type), site).has(v)) return;
    const refus = refuser(v);
    if (refus === null) {
      if (parseDeMesure && avecRepere) ctx.addIssue({ code: 'custom', message: `repère de ${site}`, params: { [REPERE]: type }, continue: true });
      return;
    }
    ctx.addIssue({ code: 'custom', message: refus });
  };
  const chaine = z.string();
  const controlee = sousListe === undefined
    ? chaine.superRefine(verifier((id) => refusDe(lectureCourante(), type, sousListe, site, id)))
    : affinerAvecCatalogues(chaine, (lire) => {
      const catalogue = lire.catalogue(type, site);
      return verifier((id) => catalogue.refus(id, sousListe));
    });
  const feuille = controlee.transform((v) => v as Id<T, S>);
  const declaration: FeuilleDId = { type, ...(sousListe === undefined ? {} : { sousListe }), ...(portee === undefined ? {} : { portee }) };
  declarerFeuilleDId(feuille, avecRepere ? declaration : { ...declaration, repereDuPorteur: true });
  if (typeof sousListe === 'string') DESIGNATIONS.add(`${espaceDe(type)}\u0000${sousListe}`);
  else {
    DESIGNATIONS.add(espaceDe(type));
    for (const m of sousListe?.horsMarqueurs ?? []) DESIGNATIONS.add(cleDuMarqueur(type, m));
  }
  return feuille;
}

/**
 * Marque le nœud en cours de validation comme un NŒUD D'OP ATTEINT par le parse (`gameOpSchema`,
 * `grammaire/mecanique/opsRecursives.ts`), AVANT le jugement de son payload. Le repère compte aussi les opérations refusées. Hors du
 * parse de mesure, l'appel ne fait rien : le parse normal n'y gagne aucun chemin.
 */
export function marquerOpAtteinte(ctx: z.RefinementCtx): void {
  if (parseDeMesure) ctx.addIssue({ code: 'custom', message: 'repère de nœud d’op', params: { [REPERE_OP]: true }, continue: true });
}

/**
 * Jugement d'une référence LOCALE `id`, au `path` de sa feuille sous l'objet qui ouvre sa portée
 * (`ouvrirPortees`) : `refus`, son refus (`refusDeLaRefLocale`) s'il n'est celui d'aucune entrée de la collection ; au
 * parse de mesure, un id admis émet son repère. `parCle` : l'id est la CLÉ d'un record,
 * dernier segment de `path`, et le repère part en `invalid_key` comme celui de `recordDIds`.
 */
export function jugerRefLocale(ctx: z.RefinementCtx, path: readonly (string | number)[], portee: PorteeLocale, id: string, refus: string | undefined, parCle = false): void {
  if (refus !== undefined) ctx.addIssue({ code: 'custom', path: [...path], message: refus });
  else if (!parseDeMesure) return;
  else if (parCle) {
    const repere: z.core.$ZodIssueCustom = { code: 'custom', path: [], message: `repère de ref(${cibleLocale(portee)})`, params: { [REPERE]: cibleLocale(portee) } };
    ctx.addIssue({ code: 'invalid_key', origin: 'record', path: [...path], input: id, issues: [repere], continue: true });
  } else ctx.addIssue({ code: 'custom', path: [...path], message: `repère de ref(${cibleLocale(portee)})`, params: { [REPERE]: cibleLocale(portee) }, continue: true });
}

/** Une référence validée au parse de mesure, par `idDe` ou par l'objet qui ouvre sa portée locale : son
 *  path de DONNÉE et sa cible. `parCle` : la valeur validée est la CLÉ d'un record (dernier segment du path),
 *  pas la valeur qu'elle pose. */
export interface RepereDeMesure {
  readonly path: readonly PropertyKey[];
  readonly type: CibleDeReference;
  readonly parCle: boolean;
}

/** Une issue zod telle que `mesureDuParse` la lit. */
type IssueLue = {
  readonly code: string;
  readonly path: readonly PropertyKey[];
  readonly message: string;
  readonly params?: { readonly [REPERE]?: CibleDeReference; readonly [REPERE_OP]?: true };
  readonly errors?: readonly (readonly IssueLue[])[];
  readonly issues?: readonly IssueLue[];
};

const typeDuRepere = (issue: IssueLue): CibleDeReference | undefined => issue.params?.[REPERE];
const estRepereDOp = (issue: IssueLue): boolean => issue.params?.[REPERE_OP] === true;

/** La FAMILLE du repère que portent les `params` d'une issue — `reference` (`idDe`, `jugerRefLocale`) ou `op`
 *  (`marquerOpAtteinte`) —, `undefined` hors repère. Seule lecture des clés de repère hors de ce module :
 *  la garde du masquage (`parse-de-mesure.test.ts`) instrumente les deux familles. */
export function familleDuRepere(params: unknown): 'reference' | 'op' | undefined {
  const issue = { code: 'custom', path: [], message: '', params } as IssueLue;
  if (params === undefined || params === null) return undefined;
  if (typeDuRepere(issue) !== undefined) return 'reference';
  return estRepereDOp(issue) ? 'op' : undefined;
}

/** L'issue n'est-elle faite QUE de repères (union dont une branche l'est, clé/élément dont toutes les issues le sont) ? */
const estPropre = (issue: IssueLue): boolean =>
  typeDuRepere(issue) !== undefined ||
  estRepereDOp(issue) ||
  (issue.code === 'invalid_union' && (issue.errors ?? []).some((b) => b.length > 0 && b.every(estPropre))) ||
  ((issue.code === 'invalid_key' || issue.code === 'invalid_element') && (issue.issues ?? []).length > 0 && issue.issues!.every(estPropre));

/** L'issue `issue` est-elle une FAUTE, et non un repère du parse de mesure (`estPropre`) ? */
export const estUneFaute = (issue: unknown): boolean => !estPropre(issue as IssueLue);

/**
 * Retrouve la sortie d'une charge qui ne rend que des repères. Les ouvreurs doivent encore parcourir
 * cette valeur pour juger ses références locales. Seul le parse de mesure rejoue la charge validée.
 */
export function relireChargeSansReperes<S extends z.ZodType>(
  schema: S,
  entree: unknown,
  issues: readonly z.core.$ZodIssue[],
): z.ZodSafeParseResult<z.output<S>> | undefined {
  if (!parseDeMesure || issues.length === 0 || issues.some(estUneFaute)) return undefined;
  const precedent = parseDeMesure;
  parseDeMesure = false;
  try {
    return schema.safeParse(entree);
  } finally {
    parseDeMesure = precedent;
  }
}

/** Ce que rend le parse de mesure : les références validées par `idDe` et le path de DONNÉE de chaque
 *  nœud d'op que `gameOpSchema` a validé (`marquerOpAtteinte`). */
export interface MesureDuParse {
  readonly reperes: readonly RepereDeMesure[];
  readonly ops: readonly (readonly PropertyKey[])[];
}

type Recueil = { reperes: RepereDeMesure[]; ops: (readonly PropertyKey[])[] };

function recueillir(issues: readonly IssueLue[], prefixe: readonly PropertyKey[], parCle: boolean, out: Recueil): void {
  for (const issue of issues) {
    const path = [...prefixe, ...issue.path];
    const type = typeDuRepere(issue);
    if (type !== undefined) {
      out.reperes.push({ path, type, parCle });
      continue;
    }
    if (estRepereDOp(issue)) {
      out.ops.push(path);
      continue;
    }
    // La PREMIÈRE branche propre est celle que le parse normal choisit : la première sans issue.
    const branche = issue.code === 'invalid_union' ? issue.errors?.find((b) => b.length > 0 && b.every(estPropre)) : undefined;
    if (branche) recueillir(branche, path, parCle, out);
    else if (issue.code === 'invalid_key' && estPropre(issue)) recueillir(issue.issues!, path, true, out);
    else if (issue.code === 'invalid_element' && estPropre(issue)) recueillir(issue.issues!, path, parCle, out);
    else
      throw new Error(
        `parse de mesure : issue « ${issue.code} » à « ${path.map(String).join('.') || '(racine)'} » (${issue.message}) — ni repère, ni union, clé ou élément fait de repères : le document est invalide au parse normal.`,
      );
  }
}

/**
 * PARSE DE MESURE d'une donnée par son schéma RÉEL : les références que `idDe` y valide et les nœuds
 * d'op que `gameOpSchema` y valide, chacun à son path de DONNÉE. La fenêtre est bornée par construction : `parseDeMesure`
 * n'est posé que pendant l'appel SYNCHRONE à `safeParse` (zod lève sur tout nœud async), et le
 * `finally` le rend à sa valeur précédente, y compris quand le recueil lève. Les seuls parses exécutés
 * dans cette fenêtre sont ceux que ce `safeParse` imbrique (payload d'une op,
 * `grammaire/mecanique/opsRecursives.ts › gameOpSchema`).
 * La donnée doit être VALIDE au parse normal, et c'est ce parse, exécuté HORS de la fenêtre de mesure,
 * qui en juge : dans la fenêtre, un repère fait avorter le `pipe` qui le porte, et un raffinement posé
 * EN SORTIE (`.transform`, `.pipe`) ne s'y exécute pas. Un échec du parse normal LÈVE en nommant sa
 * première issue ; dans la fenêtre, une issue qui n'est pas un repère LÈVE aussi.
 */
export function mesureDuParse(schema: z.ZodType, donnee: unknown): MesureDuParse {
  const precedent = parseDeMesure;
  try {
    const normal = schema.safeParse(donnee);
    if (!normal.success) {
      const [premiere] = normal.error.issues;
      throw new Error(
        `parse de mesure : la donnée est invalide au parse normal — issue « ${premiere.code} » à « ${premiere.path.map(String).join('.') || '(racine)'} » (${premiere.message}).`,
      );
    }
    parseDeMesure = true;
    const resultat = schema.safeParse(donnee);
    const out: Recueil = { reperes: [], ops: [] };
    if (!resultat.success) recueillir(resultat.error.issues as unknown as readonly IssueLue[], [], false, out);
    return out;
  } finally {
    parseDeMesure = precedent;
  }
}

/** Les seules références de `mesureDuParse`. */
export function reperesDuParse(schema: z.ZodType, donnee: unknown): readonly RepereDeMesure[] {
  return mesureDuParse(schema, donnee).reperes;
}

/**
 * Liste d'ids nus de `type` — SEULE graphie de « liste de références » de la grammaire (un
 * `z.array(idDe(...))` écrit au site en serait une seconde, sur le ticket même qui chasse les
 * divergences de forme). `min` borne la liste quand le porteur EXIGE au moins une référence :
 * `ShipCrewHit.crewTarget.stations` vise au moins une présence, une liste vide ne désignant
 * personne. `sousListe` restreint chaque référence comme `idDe` (`merchants.json › curated` lit
 * `INSTANCIABLE_PAR_ID`). Le retour n'est PAS érasé en `z.ZodType` — sinon `.min()` ne survivrait pas à
 * l'appel, et le site le réécrirait à la main. Sur une PORTÉE LOCALE, des ids d'entrées de sa collection.
 */
export function refs<K extends string>(portee: PorteeLocale<K>): z.ZodArray<z.ZodType<K, string>>;
export function refs<T extends TypeEntite, S extends SousListe | undefined = undefined>(type: T, opts?: { min?: number; sousListe?: S }): z.ZodArray<z.ZodType<Id<T, S>, string>>;
export function refs(cible: TypeEntite | PorteeLocale, opts?: { min?: number; sousListe?: SousListe }) {
  const liste = z.array(typeof cible === 'string' ? idDe(cible, opts?.sousListe) : feuilleLocale(cible));
  return opts?.min === undefined ? liste : liste.min(opts.min);
}

/** Record PARTIEL keyé par les ids de `type` (aucune donnée n'y couvre tout l'espace) : une clé refusée porte le message de sa feuille `idDe`, qui nomme le
 *  catalogue, jamais la « clé invalide » générique de zod. `sousListe` restreint chaque clé comme `idDe`.
 *  Au parse de mesure, la clé n'émet pas son repère (zod ne parserait plus la valeur) : le record le pose
 *  sur chaque clé, en `invalid_key`, après le parse de la valeur. `portee` : comme `idDe`, une clé absente de l'espace
 *  désigne une entrée de la portée locale, sans repère. */
export function recordDIds<T extends TypeEntite, V extends z.ZodType, S extends SousListe | undefined = undefined>(type: T, valeur: V, sousListe?: S, options?: { readonly portee?: PorteeLocale }) {
  const portee = options?.portee;
  const site = siteDeFeuille(type, sousListe, portee);
  return z
    .partialRecord(feuilleDId(type, sousListe, portee, false), valeur, { error: (iss) => (iss as { issues?: readonly { message: string }[] }).issues?.[0]?.message })
    .superRefine((v, ctx) => {
      if (!parseDeMesure) return;
      for (const cle of Object.keys(v)) {
        if (portee && !lecteurCourant(espaceDe(type), site).has(cle)) continue;
        const repere: z.core.$ZodIssueCustom = { code: 'custom', path: [], message: `repère de recordDIds('${type}')`, params: { [REPERE]: type } };
        ctx.addIssue({ code: 'invalid_key', origin: 'record', path: [cle], input: cle, issues: [repere], continue: true });
      }
    });
}

/** Méta du champ `id` de toute référence construite ici. */
const META_ID = { label: "identifiant", texte: { regime: 'technique', usage: 'ids stables du registre de références' } } as const;

/** L'objet CONCRET d'une référence `{ id, …extra }` dont `feuille` porte l'`id`, nommé par `metas` : le
 *  corps unique de `ref` et des branches de `refTypee`, qui composent son nœud sans l'éraser.
 *  `extraDuPorteur` : la part d'`extra` que l'appelant a passée, sans les clés que la fabrique pose elle-même. */
function objetDeRef<F extends z.ZodType, E extends Record<string, z.ZodType>>(
  feuille: F,
  extra: E,
  metas: Readonly<Record<string, MetaChamp>>,
  role: 'ref' | 'refTypee',
  extraDuPorteur: Readonly<Record<string, z.ZodType>>,
) {
  return marquerProduit(nommerChamps(z.strictObject({ id: feuille, ...extra }), { id: META_ID, ...metas } as MetaDesChamps<{ id: z.ZodType } & E>), 'objetDeRef', role, extraDuPorteur);
}

/** La feuille d'une référence LOCALE : une chaîne, que juge l'objet qui ouvre sa portée (`ouvrirPortees`), sortie au type
 *  des ids de sa portée. */
function feuilleLocale<K extends string>(portee: PorteeLocale<K>): z.ZodType<K, string> {
  const feuille = z.string();
  FEUILLES_LOCALES.set(feuille, portee);
  return feuille as z.ZodType<string, string> as z.ZodType<K, string>;
}

/** Les feuilles locales OUVERTES (`idDActeur`). */
const FEUILLES_OUVERTES = new WeakSet<object>();

/** `noeud` est une feuille locale OUVERTE (`idDActeur`) : un id absent de la collection de sa portée y est admis. */
export const estFeuilleOuverte = (noeud: unknown): boolean => typeof noeud === 'object' && noeud !== null && FEUILLES_OUVERTES.has(noeud);

/** L'id nu d'un ACTEUR : une entrée de la portée `portee`, que l'objet qui l'ouvre rend parmi ses sites
 *  (`sitesDeLaPortee`), ou un acteur hors du document, un héros du groupe, admis sans refus. #5403 */
export function idDActeur(portee: PorteeLocale): z.ZodType<string, string> {
  const feuille = feuilleLocale(portee);
  FEUILLES_OUVERTES.add(feuille);
  return feuille;
}

/** Feuille `idDe(type)` qui admet en plus des valeurs réservées (`ouReserve`, `grammaire/valeurs/plages.ts`). */
type FeuilleOuReservee<T extends TypeEntite> = z.ZodUnion<readonly [z.ZodType<Id<T>, string>, z.ZodLiteral<string> | z.ZodEnum<Readonly<Record<string, string>>>]>;

/** Référence `{ id }` de `type`, composée FERMÉE avec les champs propres au porteur (`extra`) ; sans
 *  `extra`, la sous-liste se nomme seule (`ref('material', undefined, 'objet')`) et la sortie reste `{ id }`.
 *  Sur une PORTÉE LOCALE, `{ id }` d'une entrée de sa collection. Sur une feuille `ouReserve(idDe(type), …)`,
 *  `{ id }` d'une entrée du catalogue ou d'une valeur réservée. Sur une feuille `idDe(type, …, { portee, nue })`,
 *  `{ id }` d'une entrée du catalogue ou de la collection de sa portée. */
export function ref<K extends string>(portee: PorteeLocale<K>): ReturnType<typeof objetDeRef<z.ZodType<K, string>, Record<never, never>>>;
export function ref<T extends TypeEntite>(feuille: FeuilleOuReservee<T>): ReturnType<typeof objetDeRef<FeuilleOuReservee<T>, Record<never, never>>>;
export function ref<F extends z.ZodType<string, string>>(feuille: F): ReturnType<typeof objetDeRef<F, Record<never, never>>>;
export function ref<F extends z.ZodType<string, string>, E extends Record<string, z.ZodType>>(feuille: F, extra: E): ReturnType<typeof objetDeRef<F, E>>;
export function ref<T extends TypeEntite, S extends SousListe | undefined = undefined>(type: T, extra?: undefined, sousListe?: S): ReturnType<typeof objetDeRef<z.ZodType<Id<T, S>, string>, Record<never, never>>>;
export function ref<T extends TypeEntite, E extends Record<string, z.ZodType>, S extends SousListe | undefined = undefined>(type: T, extra: E, sousListe?: S): ReturnType<typeof objetDeRef<z.ZodType<Id<T, S>, string>, E>>;
export function ref(cible: TypeEntite | PorteeLocale | FeuilleOuReservee<TypeEntite> | z.ZodType<string, string>, extra?: Record<string, z.ZodType>, sousListe?: SousListe) {
  const extraDuPorteur = extra ?? {};
  const feuille = typeof cible === 'string' ? idDe(cible, sousListe) : '_zod' in cible ? cible : feuilleLocale(cible);
  return objetDeRef(feuille, extraDuPorteur, metasExtra(extra), 'ref', extraDuPorteur);
}

/** FORME de sortie d'une référence TYPÉE (`refTypee`) : l'id, et la valeur de `type` qui nomme l'espace où il résout. */
export interface RefTypee<T extends string = TypeEntite> {
  readonly id: string;
  readonly type: T;
}

/** `RefTypee` et les champs que le porteur lui ajoute (`extra`) ; sans `extra`, `RefTypee` seul. */
export type RefTypeeAvec<V extends string, E extends Record<string, z.ZodType>> = [keyof E] extends [never] ? RefTypee<V> : RefTypee<V> & z.output<z.ZodObject<E>>;

/** L'espace que NOMME une valeur de `type` hors de `TYPES` : un type et la sous-liste de son espace
 *  (`idDe(type, sousListe)`, patron `material`). */
export interface SousListeNommee {
  readonly type: TypeEntite;
  readonly sousListe: SousListe;
}

/** Ce que NOMME une valeur de `type` d'un nœud `refTypee` : la déclaration de la feuille `idDe` de sa
 *  branche (type et sous-liste), et cette feuille, que lit un sélecteur (`refusDuNoeud`). */
export interface BrancheDeRefTypee extends FeuilleDId {
  readonly feuille: z.ZodType;
}

/** Ce qu'un nœud `refTypee` déclare : les valeurs de `type` qu'il admet, dans l'ordre du vocabulaire, le
 *  nom d'auteur de chacune (`valeursDe` du vocabulaire), et la branche que chacune nomme. */
export interface DeclarationDeRefTypee {
  readonly types: readonly string[];
  readonly libelles: Readonly<Record<string, string>>;
  readonly branches: Readonly<Record<string, BrancheDeRefTypee>>;
}

/** Les nœuds construits par `refTypee`, avec leur déclaration — ce que lit un sélecteur
 *  (`declarationDeRefTypee`), patron du registre des feuilles `idDe` (`interne/feuilles.ts`). */
const REFS_TYPEES = new WeakMap<object, DeclarationDeRefTypee>();

/** La déclaration d'un nœud construit par `refTypee`, `undefined` si le nœud n'en est pas un. */
export const declarationDeRefTypee = (noeud: unknown): DeclarationDeRefTypee | undefined =>
  typeof noeud === 'object' && noeud !== null ? REFS_TYPEES.get(noeud) : undefined;

/**
 * Référence POLYMORPHE `{ id, type }` : `type` NOMME l'espace où l'id résout, parmi les valeurs du
 * vocabulaire `types` (un `enumNomme`). Une valeur qui est un `TypeEntite` nomme son espace ; toute autre
 * nomme la sous-liste d'un espace que `sousListes` lui associe (`SousListeNommee`). UNION DISCRIMINÉE fermée
 * des `{ id: idDe(type, sousListe), type: valeur }` — chaque branche est l'objet de `ref` —, patron `sceneEntitySchema`
 * (`defs-scenes/scene.ts`) : le littéral DISCRIMINE la branche, `types` en NOMME la valeur. Le type ne
 * se déduit jamais de l'id : un même id vit dans plusieurs espaces. `extra` : les champs propres au
 * porteur, composés dans chaque branche comme ceux de `ref`.
 */
export function refTypee<V extends string, E extends Record<string, z.ZodType> = Record<never, never>>(
  types: z.ZodEnum<{ [K in V]: K }>,
  ...reste: [Exclude<V, TypeEntite>] extends [never]
    ? [sousListes?: Record<never, never>, extra?: E]
    : [sousListes: { readonly [K in Exclude<V, TypeEntite>]: SousListeNommee }, extra?: E]
): z.ZodType<RefTypeeAvec<V, E>> {
  const admis = types.options as readonly V[];
  const nommees: Readonly<Record<string, SousListeNommee>> = reste[0] ?? {};
  const extra: Readonly<Record<string, z.ZodType>> = reste[1] ?? {};
  const inconnues = Object.keys(nommees).filter((v) => !(admis as readonly string[]).includes(v) || Object.prototype.hasOwnProperty.call(TYPES, v));
  if (inconnues.length) throw new Error(`refTypee : la sous-liste nommée ${inconnues.map((v) => `« ${v} »`).join(', ')} n'est pas une valeur du vocabulaire hors des types.`);
  const cibleDe = (v: V): { readonly type: TypeEntite; readonly sousListe?: SousListe } => {
    if (Object.prototype.hasOwnProperty.call(nommees, v)) return nommees[v];
    if (Object.prototype.hasOwnProperty.call(TYPES, v)) return { type: v as TypeEntite };
    throw new Error(`refTypee : « ${v} » n'est ni un type de la grammaire (\`TYPES\`) ni une sous-liste nommée.`);
  };
  const branches = admis.map((v) => {
    const cible = cibleDe(v);
    const objet = objetDeRef(idDe(cible.type, cible.sousListe), { ...extra, type: z.literal(v).pipe(types) }, { ...metasExtra(extra), type: { label: 'type de la référence' } }, 'refTypee', extra);
    return { v, cible, objet };
  });
  const [premiere, ...autres] = branches.map((b) => b.objet);
  const nomDe = ({ type, sousListe }: { readonly type: TypeEntite; readonly sousListe?: SousListe }) =>
    typeof sousListe === 'string' ? `${TYPES[type].catalogue}, sous-liste « ${sousListe} »` : TYPES[type].catalogue;
  const refus = `type de référence absent ou inconnu — admis : ${branches.map((b) => `« ${b.v} » (${nomDe(b.cible)})`).join(', ')}.`;
  const noeud = z.discriminatedUnion('type', [premiere, ...autres], { error: (iss) => (iss.code === 'invalid_union' ? refus : undefined) }) as unknown as z.ZodType<RefTypeeAvec<V, E>>;
  REFS_TYPEES.set(noeud, {
    types: admis,
    libelles: valeursDe(types) ?? {},
    branches: Object.fromEntries(branches.map((b) => [b.v, { ...b.cible, feuille: b.objet.shape.id }])),
  });
  return noeud;
}

/** Un texte que le joueur écrit (un nom, une motivation) : jamais un id, que `DESIGNATIONS` (`src/noyau/designations.ts`)
 *  désigne. */
export type TexteLibre = string;

/** FORME de sortie d'un nœud de référence à spécialisation — DÉCLARÉE (et non inferée) : les `extra`
 *  du porteur n'y figurent pas, un site qui les lit redéclare son type. Sans cette déclaration, tout schéma RÉCURSIF annoté qui compose une réf
 *  (`flowSchema: ZodType<Flow<EffectOp>>`) perdrait sa forme et cesserait de typer son arbre.
 *  `RefDesignee` : la forme d'un porteur qui DÉSIGNE (régime `specSeule`) ; `RefASpecialisation` :
 *  celle d'un porteur d'EMPLACEMENT, qui admet aussi `choix`. */
export interface RefDesignee<I extends string = string> {
  id: I;
  /** Un id du catalogue de l'entrée, ou, pour une entrée ouverte, un texte libre (`entreeOuverte`, LDB 09 l.40). */
  spec?: TexteLibre;
}
export interface RefASpecialisation extends RefDesignee { choix?: true | string[] | 'toutes' }

/** La référence `ref` couvre-t-elle l'entrée `cible` du même id ? Sans `spec`, toutes ses
 *  Spécialisations ; avec `spec`, la sienne seule. LDB 09 l.44. PUR. */
export function refCouvre(ref: { readonly id: string; readonly spec?: string | undefined }, cible: { readonly id?: string | undefined; readonly spec?: string | undefined }): boolean {
  return ref.id === cible.id && (ref.spec == null || ref.spec === cible.spec);
}

/** Deux Spécialisations désignent-elles la MÊME instance d'une entrée ? Absente et vide se confondent.
 *  LDB 09 l.44 ; LDB 10 l.17. PUR. */
export function memeSpecialisation(a: string | undefined, b: string | undefined): boolean {
  return (a ?? '') === (b ?? '');
}

/**
 * Le littéral que le livre imprime à la place d'une spécialisation — Compétence : `LDB 09 l.40` ;
 * Talent : `LDB 10 l.17`. Ce n'est pas une
 * spécialisation, c'est un EMPLACEMENT non désigné — la grammaire l'écrit `choix`. Refusé AU SCHÉMA
 * (et non par un seul contrat de dataset) : le verrou couvre du même geste `src/data` et `src/scenes`,
 * y compris les entrées OUVERTES (`entreeOuverte`) que le catalogue ne filtre pas.
 */
const SENTINELLE_DE_SPEC = /^au[\s-]+choix$/i;

/** Pourquoi une spécialisation est refusée (`refusDeSpec`). */
export type RefusDeSpec = 'nonSpecialisable' | 'sentinelle' | 'marqueur' | 'horsCatalogue' | 'libelle';

/**
 * La spécialisation `spec` de l'entrée `id` de `type`, lue par `lire` sous `cat`, est-elle ADMISE, et sinon pourquoi — prédicat
 * UNIQUE de la validité d'une spécialisation, lu par le nœud à spécialisation ci-dessous, par `specDe`,
 * par la couverture d'un emplacement (`slotCovers`, `engine/careerSlots.ts`) et par la référence de
 * Talent (`talentRefSchema`, `grammaire/reference.ts`). `LDB 09 l.40`, `LDB 08 l.140`.
 * `nonSpecialisable` (ni catalogue ni entrée ouverte),
 * `sentinelle` (un emplacement non désigné), `marqueur` (la forme d'un champ que l'entrée déclare par
 * un marqueur, `marqueurDeLaForme`), `horsCatalogue` (entrée FERMÉE, spec absente de son catalogue),
 * `libelle` (entrée OUVERTE, spec égale — aux marques, à la casse et aux blancs de bord près, `norm`, `src/lib/normalize.ts` —
 * au LIBELLÉ d'une spécialisation de son catalogue, qui se désigne par son id), ou `null` (admise).
 */
function refusDeSpec(lire: LectureDIds, cat: Catalogue, type: TypeEntite, id: string, spec: string): RefusDeSpec | null {
  if (SENTINELLE_DE_SPEC.test(spec)) return 'sentinelle';
  if (!estSpecialisable(lire, cat, type, id)) return 'nonSpecialisable';
  if (marqueurDeLaForme(type, id, spec, cat)) return 'marqueur';
  if (specAuCatalogue(lire, type, id, spec)) return null;
  if (!entreeOuverte(type, id, cat)) return 'horsCatalogue';
  if (catalogueSpecs(lire, type, id).length === 0) return null;
  const saisie = norm(spec);
  return [...(lire(cleDesLibelles(cleDesSpecs(espaceDe(type), id))) ?? AUCUN_ID)].some((l) => norm(l) === saisie) ? 'libelle' : null;
}

/** Message UNIQUE d'un refus de `refusDeSpec` sous `cat` : le nœud à spécialisation, `specDe` et `talentRefSchema`
 *  le lisent. `admetChoix` : le porteur admet l'emplacement `choix`, que le refus `sentinelle` désigne alors. */
function messageDeRefusDeSpec(type: TypeEntite, id: string, spec: string, refus: RefusDeSpec, admetChoix: boolean, cat: Catalogue): string {
  const catalogue = TYPES[type].catalogue;
  const espace = espaceDe(type);
  switch (refus) {
    case 'nonSpecialisable':
      if (specPoseeEnJeu(type, id, cat)) return `La spécialisation de « ${id} » (catalogue des ${catalogue}, ${espace}) désigne un lieu de la carte du monde : elle se pose en jeu, à la naissance de l'objet, jamais dans la donnée.`;
      return `« ${id} » ne déclare aucune spécialisation au catalogue des ${catalogue} (${espace}) — « spec » et « choix » ne s'y appliquent pas.`;
    case 'sentinelle':
      return `« ${spec} » n'est pas une spécialisation mais un EMPLACEMENT non désigné de « ${id} » (catalogue des ${catalogue}, ${espace}) — ${admetChoix ? "s'écrit « choix »" : 'ce champ DÉSIGNE une spécialisation'}.`;
    case 'marqueur': {
      const forme = marqueurDeLaForme(type, id, spec, cat);
      return `« ${spec} » est ${forme?.nature} de « ${id} » (catalogue des ${catalogue}, ${espace}) — il s'écrit en « ${forme?.champ} », jamais en spécialisation.`;
    }
    case 'horsCatalogue':
      return `« ${spec} » est absente des spécialisations de « ${id} » au catalogue des ${catalogue} (${espace}).`;
    case 'libelle':
      return `« ${spec} » est le LIBELLÉ d'une spécialisation de « ${id} » (catalogue des ${catalogue}, ${espace}) — une spécialisation se désigne par son id.`;
  }
}

/**
 * Spécialisation NUE de l'entrée `id` de `type`, que le porteur fixe par sa règle (`id` CONSTANT,
 * la donnée ne porte que la Spécialisation) : validée par `refusDeSpec`, ses trois refus nommés.
 */
export function specDe(type: TypeEntite, id: string): z.ZodType<string> {
  return feuilleDeSpec(type, id, false);
}

/** La feuille de spécialisation de l'entrée `id` de `type`, déclarée (`declarerFeuilleDeSpec`) : `refusDeSpec`, plus,
 *  `fermee`, le refus d'une entrée OUVERTE. Une seule feuille porte les deux raffinements, puisque `.superRefine` clone
 *  le nœud que le registre déclare. */
function feuilleDeSpec(type: TypeEntite, id: string, fermee: boolean): z.ZodType<string> {
  const feuille = affinerAvecCatalogues(z.string().min(1), (lire) => {
    const specialisation = lire.specialisation(type, id);
    return (spec, ctx) => {
      const refus = specialisation.refus(spec);
      if (refus) ctx.addIssue({ code: 'custom', message: specialisation.message(spec, refus, false) });
      if (fermee && specialisation.entreeOuverte()) ctx.addIssue({ code: 'custom', message: `« ${id} » est une entrée OUVERTE du catalogue des ${TYPES[type].catalogue} (${espaceDe(type)}) : sa spécialisation n'est pas une union close.` });
    };
  });
  return declarerFeuilleDeSpec(feuille, { type, id });
}

/** Union GÉNÉRÉE des spécialisations de l'entrée `I` de `T` : l'espace `<espace>#[<id>].specs`
 *  (`cleDesSpecs`) de l'INDEX DES IDS. */
export type SpecId<T extends TypeEntite, I extends string> = IdsParEspace[`${(typeof TYPES)[T]['espace']}#[${I}].specs` & keyof IdsParEspace];

/** Fichier dont la catégorie Codex a un espace d'ids à l'INDEX DES IDS. */
type FichierAEspace = keyof CategorieCodexDuFichier & keyof IdsParEspace;

/** RENVOI Codex écrit en littéral de code : pour chaque fichier de `CATEGORIE_CODEX_DU_FICHIER` qui a un
 *  espace, sa catégorie et un id de l'union générée de cet espace — un id hors catalogue ne compile pas. */
export type RenvoiCodex = { [F in FichierAEspace]: { readonly category: CategorieCodexDuFichier[F]; readonly id: IdsParEspace[F] } }[FichierAEspace];

/** Renvoi vers une catégorie Codex SANS espace d'ids : son id n'est pas une union générée. */
export type RenvoiCodexSansEspace = { readonly category: Exclude<CategorieCodexDuFichier[keyof CategorieCodexDuFichier], RenvoiCodex['category']>; readonly id: string };

/**
 * Spécialisation NUE d'une entrée FERMÉE, que le porteur fixe par sa règle : `specDe`, plus le refus
 * d'une entrée OUVERTE, dont la spécialisation n'est pas une union close. La sortie est typée par
 * l'union générée de son catalogue (`SpecId`) : un littéral de code hors catalogue ne compile pas.
 */
export function specFermeeDe<T extends TypeEntite, const I extends string>(type: T, id: I): z.ZodType<SpecId<T, I>>;
export function specFermeeDe(type: TypeEntite, id: string): z.ZodType<string> {
  return feuilleDeSpec(type, id, true);
}

/**
 * RÉGIME d'une référence à spécialisation — ce que le PORTEUR admet :
 *  - `specOuChoix` : exactement un de `spec` / `choix` (`specRef`, option d'un `pick`) ;
 *  - `specSeule` : `{ id }` ou `{ id, spec }` — un porteur qui DÉSIGNE ; `choix` non déclaré (défaut de
 *    `refOuSpec`) ;
 *  - `specOuChoixFacultatifs` : `{ id, spec }` ou `{ id, choix }`, `{ id }` pour la seule entrée qui se tient sans
 *    spécialisation (`exigeUneSpecialisation`) — un porteur d'EMPLACEMENT ;
 *  - `question` : `{ id }` (toute spécialisation), `{ id, spec }` ou `{ id, choix }` — une Condition.
 */
export type RegimeDeSpec = 'specOuChoix' | 'specSeule' | 'specOuChoixFacultatifs' | 'question';

/** Régime qu'un PORTEUR déclare pour une référence dont la spécialisation est facultative (`refOuSpec`). */
export type RegimeDePorteur = Exclude<RegimeDeSpec, 'specOuChoix' | 'question'>;

/** Ce qu'un nœud à spécialisation (`specRef`, `refOuSpec`) déclare : le type de l'entrée que désigne
 *  son `id` (feuille, ou feuille réservée d'`ouReserve`), son régime et les clés propres au porteur ; `undefined` hors d'un tel nœud. Un clone à
 *  enfants identiques se lit comme son original (`produitDe`). */
export function declarationDeRefASpecialisation(noeud: unknown): { type: TypeEntite; regime: RegimeDeSpec; extra: readonly string[] } | undefined {
  const produit = produitDe(noeud);
  if (produit?.fabrique !== 'noeudASpecialisation') return undefined;
  const id = enfantsDe(noeud).find((e) => e.cle === 'id')?.noeud;
  const type = [id, ...(id ? enfantsDe(id).map((e) => e.noeud) : [])].map(typeDeFeuilleDId).find((t) => t);
  return type && { type, regime: produit.role as RegimeDeSpec, extra: Object.keys(produit.clesDExtra) };
}

/** La spécialisation que désigne une référence. */
export const specDesigneeSchema = z.string().min(1);
/** L'emplacement de spécialisation qu'une référence laisse au choix. */
const specAuChoix = z.union([nommerNoeud(z.literal(true), { label: 'spécialisation au choix' }), nommerNoeud(z.array(z.string().min(1)), { label: 'spécialisation parmi' }), nommerNoeud(z.literal('toutes'), { label: 'toutes les spécialisations' })]);

/** Nœud `{ id, spec?, choix?, …extra }` + validation de la spécialisation, au `regime` du porteur. */
function noeudASpecialisation<T extends TypeEntite>(
  type: T,
  extra: Record<string, z.ZodType> | undefined,
  regime: RegimeDeSpec,
  feuille: z.ZodType<string, string> = idDe(type),
): z.ZodType<RefASpecialisation> & z.core.$ZodTypeDiscriminable {
  const espace = espaceDe(type);
  const catalogue = TYPES[type].catalogue;
  const unRegime = (id: unknown): string =>
    `« ${String(id)} » : une spécialisation se désigne par « spec » OU par « choix », exactement un des deux (catalogue des ${catalogue}).`;
  const admetChoix = regime !== 'specSeule';
  const choixRefuse = (input: unknown, cles: readonly PropertyKey[]): string => {
    const autres = cles.filter((k) => k !== 'choix').map((k) => `« ${String(k)} »`);
    return `« ${String((input as { id?: unknown } | null)?.id)} » : ce champ DÉSIGNE une spécialisation — « choix » (emplacement non désigné) n'y est pas admis, seul « spec » l'est (catalogue des ${catalogue}, ${espace}).`
      + (autres.length ? ` Clés non reconnues aussi : ${autres.join(', ')}.` : '');
  };
  const champs = {
    id: feuille,
    spec: specDesigneeSchema.optional(),
    choix: specAuChoix.optional(),
    ...((extra ?? {}) as Record<string, z.ZodType>),
  };
  const { choix: _choix, ...designe } = champs;
  const metas = { id: META_ID, spec: { label: "spécialisation", texte: { regime: 'designation' as const } }, choix: { label: "choix", texte: { regime: 'designation' as const } }, ...metasExtra(extra) };
  const { choix: _metaChoix, ...metasDesignees } = metas;
  const controle = raffinementDeCatalogue<z.output<z.ZodObject<typeof champs>>>((lire) => {
    const specs = lire.specialisations(type);
    return (v, ctx) => {
      const aSpec = v.spec != null;
      const aChoix = v.choix != null;
      if (!aSpec && !aChoix) {
        if (regime === 'specOuChoix' || (regime === 'specOuChoixFacultatifs' && specs.exigeUneSpecialisation(String(v.id)))) ctx.addIssue({ code: 'custom', message: unRegime(v.id) });
        return;
      }
      if (!specs.estSpecialisable(String(v.id))) {
        ctx.addIssue({ code: 'custom', message: specs.message(String(v.id), '', 'nonSpecialisable', admetChoix) });
        return;
      }
      if (aSpec && aChoix) {
        ctx.addIssue({ code: 'custom', message: unRegime(v.id) });
        return;
      }
      const candidats = aSpec ? [v.spec as string] : Array.isArray(v.choix) ? (v.choix as string[]) : [];
      const refus = candidats.map((c) => [c, specs.refus(String(v.id), c)] as const);
      // Une sentinelle masque le reste : l'auteur a écrit un emplacement là où il désignait.
      const sentinelle = refus.some(([, r]) => r === 'sentinelle');
      for (const [c, r] of refus) {
        if (r === null || (sentinelle && r !== 'sentinelle')) continue;
        ctx.addIssue({ code: 'custom', path: [aSpec ? 'spec' : 'choix'], message: specs.message(String(v.id), c, r, admetChoix) });
      }
    };
  });
  return marquerProduit(nommerChamps(z.strictObject(admetChoix ? champs : (designe as typeof champs), {
    error: (iss) => (iss.code === 'unrecognized_keys' && iss.keys.includes('choix') ? choixRefuse(iss.input, iss.keys) : undefined),
  }).check(controle), admetChoix ? metas : (metasDesignees as typeof metas)), 'noeudASpecialisation', regime, extra);
}

/**
 * Référence À SPÉCIALISATION : `{ id, spec }` XOR `{ id, choix: true | [ids] | 'toutes' }` — exactement UN des
 * deux régimes (une réf sans spécialisation est un `ref(type)` nu, ou un `refOuSpec(type)` quand le
 * site accepte les deux). L'entrée VISÉE doit d'abord être spécialisable, c'est-à-dire déclarer un
 * catalogue de specs (`estSpecialisable`) ; `spec`/`choix` sont ensuite validés contre ce catalogue
 * quand l'entrée est FERMÉE (`entreeOuverte`).
 */
export function specRef<T extends TypeEntite, E extends Record<string, z.ZodType> = Record<never, never>>(
  type: T,
  extra?: E,
): z.ZodType<RefASpecialisation> {
  return noeudASpecialisation(type, extra, 'specOuChoix');
}

/** Ce que la charge utile `extra` d'une référence ajoute à sa forme, à la sortie du parse ; rien sans elle. */
type ExtraDe<E extends Record<string, z.ZodType>> = [keyof E] extends [never] ? unknown : z.output<z.ZodObject<E>>;

/**
 * Référence dont la spécialisation est FACULTATIVE : `{ id }` (aucune spécialisation visée) OU
 * `{ id, spec }` — et `{ id, choix }` pour un porteur d'EMPLACEMENT ou une Condition, aux régimes
 * `specOuChoixFacultatifs` et `question`. MÊME nœud que `specRef`, seul le régime change — donc UN
 * seul nœud par site (jamais une union de deux graphies du même emplacement) : c'est la forme à
 * écrire dès qu'une donnée désigne une entrée « toute spécialisation comprise » aussi bien qu'une spécialisation précise.
 * `feuille` : la feuille d'id du porteur qui désigne aussi hors du catalogue de `type` (un objet de la campagne).
 */
export function refOuSpec<T extends TypeEntite, E extends Record<string, z.ZodType> = Record<never, never>>(
  type: T,
  extra?: E,
): z.ZodType<RefDesignee & ExtraDe<E>> & z.core.$ZodTypeDiscriminable;
export function refOuSpec<T extends TypeEntite>(
  type: T,
  extra: undefined,
  regime: 'specSeule',
  feuille: z.ZodType<string, string>,
): z.ZodType<RefDesignee> & z.core.$ZodTypeDiscriminable;
export function refOuSpec<T extends TypeEntite, E extends Record<string, z.ZodType> = Record<never, never>>(
  type: T,
  extra: E | undefined,
  regime: 'specOuChoixFacultatifs',
): z.ZodType<RefASpecialisation & ExtraDe<E>> & z.core.$ZodTypeDiscriminable;
export function refOuSpec<T extends TypeEntite, E extends Record<string, z.ZodType> = Record<never, never>>(
  type: T,
  extra: E | undefined,
  regime: RegimeDePorteur | 'question',
): z.ZodType<RefASpecialisation & ExtraDe<E>> & z.core.$ZodTypeDiscriminable;
export function refOuSpec<T extends TypeEntite, E extends Record<string, z.ZodType> = Record<never, never>>(
  type: T,
  extra?: E,
  regime: RegimeDePorteur | 'question' = 'specSeule',
  feuille?: z.ZodType<string, string>,
): z.ZodType<RefASpecialisation> & z.core.$ZodTypeDiscriminable {
  return noeudASpecialisation(type, extra, regime, feuille);
}

/** Une issue zod, et, d'une union, celles de chacune de ses branches. */
interface IssueDeParse { readonly code: string; readonly message: string; readonly errors?: readonly (readonly IssueDeParse[])[] }

/** Une issue de FORME : la valeur n'a pas la silhouette de la branche (type, clé, ou valeur d'un littéral ou d'une
 *  énumération) ; d'une union, aucune de ses branches n'a la sienne. */
const estDeForme = (issue: IssueDeParse): boolean =>
  ['invalid_type', 'unrecognized_keys', 'invalid_value'].includes(issue.code) || (issue.code === 'invalid_union' && (issue.errors ?? []).every((b) => b.some(estDeForme)));

/** La valeur `valeur` a-t-elle la forme du nœud `noeud` : son parse, sous la fenêtre de forme (chaque id admis, aucun
 *  raffinement de catalogue), n'y lève aucune issue de forme (`estDeForme`). */
export const aLaFormeDe = (noeud: unknown, valeur: unknown): boolean =>
  sousLaFenetre(FENETRE_DE_FORME, () => !((noeud as z.ZodType).safeParse(valeur).error?.issues as readonly IssueDeParse[] | undefined)?.some(estDeForme));

/**
 * UNION DE FORMES — union dont les branches se distinguent par leur silhouette (`{ id }`, `{ id, spec }`,
 * `{ pick, of }`…). Une valeur refusée par toutes l'est par le message de la PREMIÈRE branche dont elle a
 * la forme (aucune issue de type ni de clé) — celui d'`idDe` nomme l'id et son catalogue —, jamais par
 * l'« Entrée invalide » générique d'une union.
 */
export function unionDeFormes<const B extends readonly [z.ZodType, ...z.ZodType[]]>(branches: B): z.ZodUnion<B> {
  return z.union(branches, { error: messageDeFormes });
}

/** Le message d'une union de formes (`unionDeFormes`), pour l'union qui garde le type de ses branches. */
export function messageDeFormes(iss: z.core.$ZodRawIssue): string | undefined {
  const parBranche = (iss as IssueDeParse).errors ?? [];
  return parBranche.find((b) => b.length > 0 && !b.some(estDeForme))?.[0]?.message;
}

/**
 * Choix « n parmi » : `{ pick, of: [...] }` (liste énumérée) ou `{ pick, table }` (tirage sur une
 * table d100).
 *
 * Une entrée de `of` est l'UNION des trois façons de désigner une option : référence nue `ref(type)`,
 * référence à spécialisation `specRef(type)` (`{id, spec}` XOR `{id, choix}`, validée contre le pool
 * de l'entrée À TRAVERS l'`of`), ou un `pick` IMBRIQUÉ (`parmi`).
 *
 * `optionsDuPorteur` ouvre l'`of` aux formes que le PORTEUR admet en plus des trois ci-dessus —
 * même composition FERMÉE que l'`extra` de `ref()`/`specRef()` : le porteur déclare ce qu'il
 * accepte, la fabrique ne connaît aucun cas particulier (cf. `avancement.ts`, `tirageSurTable`).
 */
export function pick<T extends TypeEntite, O = never>(type: T, optionsDuPorteur: readonly z.ZodType<O>[] = []): z.ZodType<Parmi<number, O | RefASpecialisation>> {
  return parmi<O | RefASpecialisation, number>([nommerNoeud(ref(type), { label: 'référence' }), specRef(type), ...optionsDuPorteur], nombreDeTirages());
}

/**
 * Le nœud `{ pick, of }` : `pick` est le nœud `nombre` que le porteur admet, une entrée de `of` est l'une des
 * `options` ou un `{ pick, of }` IMBRIQUÉ — la récursion se referme sur le nœud LUI-MÊME. Le seul constructeur du
 * nœud ; il n'ajoute aucune option (cf. `pick`, `formesDeDotation` de `reference.ts`).
 */
export function parmi<O, N extends number>(options: readonly z.ZodType<O>[], nombre: z.ZodType<N>): z.ZodType<Parmi<N, O>> {
  const option: z.ZodType<O | Parmi<N, O>> = z.lazy(() => unionDeFormes([noeud, ...options]));
  const noeud: z.ZodType<Parmi<N, O>> = marquerProduit(nommerChamps(z.strictObject({ pick: nombre, of: listeSansCle(z.array(option).min(1)) }), { pick: { label: "sélection" }, of: { label: "contenu" } }), 'pick', 'of');
  return noeud;
}

/** FORME de sortie d'un nœud `{ pick, of }` (`parmi`) — DÉCLARÉE, même raison que `RefASpecialisation` : `N`, le
 *  nombre que le porteur admet ; une option est une forme `O` ou un `{ pick, of }` imbriqué. */
export interface Parmi<N extends number, O> { pick: N; of: (O | Parmi<N, O>)[] }

/** Le nombre `n` d'un « n parmi » ou d'un tirage. */
const nombreDeTirages = (): z.ZodNumber => z.number().int().positive();

/**
 * Tirage sur table : `{ pick, table }` — `pick` tirages sur la table que désigne `table`, le nœud de
 * référence que le PORTEUR déclare.
 */
export function tirageSurTable<T>(table: z.ZodType<T>): z.ZodType<{ pick: number; table: T }> {
  return marquerProduit(nommerChamps(z.strictObject({ pick: nombreDeTirages(), table }), { pick: { label: "sélection" }, table: { label: "table" } }), 'pick', 'table', { table });
}

