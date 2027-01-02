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
import { type CategorieCodexDuFichier } from '../_cles-de-dataset.generated';
import { marquerProduit, produitDe } from './interne/produits';
import { declarationDeFeuilleDId as declarationLue, declarerFeuilleDId, estFeuilleDId as feuilleLue, typeDeFeuilleDId as typeLu } from './interne/feuilles';
import { declarationDeFeuilleDeSpec as declarationDeSpecLue, declarerFeuilleDeSpec } from './interne/feuillesDeSpec';
import { defDe, enfantsDe } from './descente';
import { type FiltreDEspace } from './cle-d-espace';
import { affinerAvecCatalogues, raffinementDeCatalogue } from './raffinement';
import { cleDuMarqueur, DESIGNATIONS, lecteurCourant, lectureCourante, refusDe, type SousListe } from './lectures-d-ids';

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
  // EDOC 041 l.8-89
  monture: { espace: 'montures.json', catalogue: 'profils de monture' },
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
  // LDB 47 l.97 ; RM 48 l.179
  etatDObjet: { espace: 'etats-d-objet.json', catalogue: 'états d’un objet' },
  quality: { espace: 'qualities.json', catalogue: 'qualités' },
  characteristic: { espace: 'characteristics.json', catalogue: 'caractéristiques' },
  // MDG 67 l.11-35, l.55-78 : le péril d'une op `perilDeMer` et l'évitement d'une op `navireMod` résolvent AU PARSE.
  riverPeril: { espace: 'river-perils.json#perils', catalogue: 'périls fluviaux' },
  seaHazard: { espace: 'sea-perils.json#hazards', catalogue: 'périls en mer' },
  fallHeightTable: { espace: 'tables-de-coque.json#[navire].tablesDeChute', catalogue: 'tables de hauteur de chute' },
  // EDOC 043 l.22-39 : la séquelle d'une monte (`Possession.mountInjuries`) et l'op `sequelleDeMonte` résolvent AU PARSE.
  incidentDeMonte: { espace: 'tables.json#[incidents-monte].entries', catalogue: 'incidents de monte' },
  // EDOC 044 l.78-83 ; SWC 05 l.91-95, l.169-174 : le problème qu'une op `subirUnProbleme` ou un Critique de coque nomme.
  problemeDeVehicule: { espace: 'tables.json#[problemes-vehicule].entries', catalogue: 'problèmes de véhicule' },
  // DSLF 096 l.13-18
  rangeeDIntegrite: { espace: 'tables.json#[integrite].entries', catalogue: 'intégrités' },
  tourbillon: { espace: 'sea-perils.json#tourbillons', catalogue: 'tourbillons' },
  detroit: { espace: 'sea-perils.json#detroits', catalogue: 'Détroits' },
  // MDG 63 l.11, l.28-83 : les axes d'un ciel écrit (`cielEcritSchema`) résolvent AU PARSE.
  precipitation: { espace: 'weather.json#precipitations', catalogue: 'précipitations' },
  visibilite: { espace: 'weather.json#visibilites', catalogue: 'visibilités' },
  forceDeVent: { espace: 'weather.json#vents', catalogue: 'forces de vent' },
  // EDOC 052 l.7-14 : le temps qu'il fait en un lieu (`Scene.meteo`).
  weatherCondition: { espace: 'weather.json#conditions', catalogue: 'conditions météo' },
  // MDG 63 l.43-65 ; EDOC 052 l.41 : la température d'un ciel et d'une condition de météo.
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
  // Salzenmund 69 l.37-42, Salzenmund 71 l.73-79 ; MyEdO/game#7473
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
  // MyEdO/game#8127
  metierDeMaison: { espace: 'metiers-de-maison.json', catalogue: 'métiers de maison' },
  trainDeVie: { espace: 'trains-de-vie.json', catalogue: 'trains de vie' },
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
  // ADE3 79 l.7-15 ; MyEdO/game#5966
  petitProdige: { espace: 'petits-prodiges.json', catalogue: 'petits prodiges' },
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
  facade: { espace: 'vocabulaire:facades', catalogue: 'façades composées' },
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

export const cibleLocale = (portee: PorteeLocale): CibleDeReference => `local:${portee.collection}`;

/** Les feuilles construites par `ref(portee)`, avec leur portée. */
export const FEUILLES_LOCALES = new WeakMap<object, PorteeLocale>();

/** La portée d'une feuille construite par `ref(portee)`, `undefined` si le nœud n'en est pas une. */
export const porteeDeLaFeuille = (noeud: unknown): PorteeLocale | undefined =>
  typeof noeud === 'object' && noeud !== null ? FEUILLES_LOCALES.get(noeud) : undefined;

/** Clé de l'espace qui fait autorité sur les ids d'un type. */
export function espaceDe(type: TypeEntite): string {
  return TYPES[type].espace;
}

/**
 * Clé du repère dans les `params` d'une issue : privée au module, donc infalsifiable par un autre
 * émetteur. Le repère porte le type d'entité validé.
 */
const REPERE: unique symbol = Symbol('repère de parse de mesure');

/** Clé du repère de NŒUD D'OP : même régime que `REPERE`, émis par `marquerOpAtteinte`. */
const REPERE_OP: unique symbol = Symbol('repère de nœud d’op');

/** Un `mesureDuParse` est-il en cours ? Le temps SYNCHRONE de l'appel, qui seul l'écrit, et jamais ailleurs : aucun export n'expose l'état. */
let parseDeMesure = false;

/**
 * Marque le nœud en cours de validation comme un NŒUD D'OP ATTEINT par le parse (`gameOpSchema`,
 * `grammaire/mecanique/declarationsRecursives.ts`), AVANT le jugement de son payload. Le repère compte aussi les opérations refusées. Hors du
 * parse de mesure, l'appel ne fait rien : le parse normal n'y gagne aucun chemin.
 */
export function marquerOpAtteinte(ctx: z.RefinementCtx): void {
  if (parseDeMesure) ctx.addIssue({ code: 'custom', message: 'repère de nœud d’op', params: { [REPERE_OP]: true }, continue: true });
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
 *  la garde du masquage (`parse-de-mesure.test.ts`) instrumente les deux familles.
 * @internal
 */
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
 * `grammaire/mecanique/declarationsRecursives.ts › gameOpSchema`).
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

/** Les contrôles de `recordDIds`, qui ne jugent rien : ils posent les repères du parse de mesure (`mesureDuParse`). */
const CONTROLES_DE_MESURE = new WeakSet<object>();

/** Le contrôle `controle` d'un nœud ne fait-il que poser les repères du parse de mesure (`recordDIds`) ? */
export const estControleDeMesure = (controle: unknown): boolean => CONTROLES_DE_MESURE.has(controle as object);

/** Record PARTIEL keyé par les ids de `type` (aucune donnée n'y couvre tout l'espace) : une clé refusée porte le message de sa feuille `idDe`, qui nomme le
 *  catalogue, jamais la « clé invalide » générique de zod. `sousListe` restreint chaque clé comme `idDe`.
 *  Au parse de mesure, la clé n'émet pas son repère (zod ne parserait plus la valeur) : le record le pose
 *  sur chaque clé, en `invalid_key`, après le parse de la valeur. `portee` : comme `idDe`, une clé absente de l'espace
 *  désigne une entrée de la portée locale, sans repère. */
export function recordDIds<T extends TypeEntite, V extends z.ZodType, S extends SousListe | undefined = undefined>(type: T, valeur: V, sousListe?: S, options?: { readonly portee?: PorteeLocale }) {
  const portee = options?.portee;
  const site = siteDeFeuille(type, sousListe, portee);
  const record = z
    .partialRecord(feuilleDId(type, sousListe, portee, false), valeur, { error: (iss) => (iss as { issues?: readonly { message: string }[] }).issues?.[0]?.message })
    .superRefine((v, ctx) => {
      if (!parseDeMesure) return;
      for (const cle of Object.keys(v)) {
        if (portee && !lecteurCourant(espaceDe(type), site).has(cle)) continue;
        const repere: z.core.$ZodIssueCustom = { code: 'custom', path: [], message: `repère de recordDIds('${type}')`, params: { [REPERE]: type } };
        ctx.addIssue({ code: 'invalid_key', origin: 'record', path: [cle], input: cle, issues: [repere], continue: true });
      }
    });
  for (const controle of defDe(record)!.checks!) CONTROLES_DE_MESURE.add(controle as object);
  return record;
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

/** La déclaration d'un nœud construit par `refTypee`, `undefined` si le nœud n'en est pas un. @internal */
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
export interface RefASpecialisation extends RefDesignee { choix?: ChoixDeSpec }
/** Ce qu'un emplacement laisse à choisir : tout le pool (`true`), une liste, un groupe que l'entrée nomme (`groupesDeSpecs`),
 *  ou chacune (`'toutes'`). LDB 08 l.140 ; LDB 09 l.40 */
export type ChoixDeSpec = true | string[] | { groupe: string } | 'toutes';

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
const specAuChoix = z.union([nommerNoeud(z.literal(true), { label: 'spécialisation au choix' }), nommerNoeud(z.array(z.string().min(1)), { label: 'spécialisation parmi' }), nommerNoeud(nommerChamps(z.strictObject({ groupe: z.string().min(1) }), { groupe: { label: 'groupe', texte: { regime: 'technique' as const } } }), { label: 'spécialisation d’un groupe' }), nommerNoeud(z.literal('toutes'), { label: 'toutes les spécialisations' })]);

/** Nœud `{ id, spec?, choix?, …extra }` + validation de la spécialisation, au `regime` du porteur. */
function noeudASpecialisation<T extends TypeEntite>(
  type: T,
  extra: Record<string, z.ZodType> | undefined,
  regime: RegimeDeSpec,
  feuille: z.ZodType<string, string> = idDe(type),
  specReservee?: string,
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
      if (aChoix && typeof v.choix === 'object' && 'groupe' in v.choix) {
        const { groupe } = v.choix;
        const groupes = specs.groupes(String(v.id));
        if (!groupes.includes(groupe)) ctx.addIssue({ code: 'custom', path: ['choix', 'groupe'], message: `« ${groupe} » n'est aucun groupe de spécialisations de « ${String(v.id)} » (${groupes.join(', ') || 'elle n’en déclare aucun'}).` });
        return;
      }
      const candidats = aSpec ? [v.spec as string].filter((c) => c !== specReservee) : Array.isArray(v.choix) ? (v.choix as string[]) : [];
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
 * Référence À SPÉCIALISATION : `{ id, spec }` XOR `{ id, choix }` (`ChoixDeSpec`) — exactement UN des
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
 * `specReservee` : le mot qu'il admet à la place d'une spécialisation, interprété à l'application (`ouReserve`).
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
  specReservee?: string,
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
  specReservee?: string,
): z.ZodType<RefASpecialisation> & z.core.$ZodTypeDiscriminable {
  return noeudASpecialisation(type, extra, regime, feuille, specReservee);
}

