/**
 * LA SESSION D'ÉDITION D'UNE CARTE (#3508), sans hôte : l'historique du projet ouvert et de sa scène éditée, l'outil, la
 * couche, le pinceau, la sélection, le geste du pointeur en cours, le tracé d'une volée, le brouillon de l'arête
 * sélectionnée, l'entité copiée, l'enregistrement au dépôt et les calques de référence, et le seul réducteur qui les fait avancer
 * (`editer`) sur une union fermée de gestes. Chaque geste délègue au pointeur (`./pointeur`), à l'historique
 * (`./historique`), aux écrivains de `../sceneEdit` (dont l'écriture bornée du formulaire tiré du schéma), à la volée
 * (`../stairFlight`), au calque (`./calque`) et à la pose d'un navire (`../planDeNavire`) ; aucun n'écrit de règle de
 * scène. Ce qu'elle montre est la vue de la scène éditée, ses navires posés par leurs ponts (`vueDeLaScene`).
 */
import type { Id } from '../../data/schemas/grammaire/ref';
import type {
  ArchitectureBody,
  ArchitectureStorey,
  BuildingMass,
  FacadeFeature,
  RoofDefaults,
  Scene,
  SceneEntity,
  SceneStationAnchor,
  WallSecret,
  WallSeg,
} from '../monde/scene';
import { type ReliefDefaults, type SceneRoofDefaults } from '../../data/schemas/defs-scenes/architecture';
import { type IntentionDObjet } from '../../engine/items/rangement';
import { type GesteDeTirage } from '../generateur';
import type { Dir4, Dir8 } from '../../geometry/dir8';
import type { FireArc } from '../../engine/types';
import type { CampDeLaRencontre } from '../../engine/relations';
import type { ParcoursDeCarriere } from '../../engine/pnjDeCarriere';
import type { SeatOccupant } from '../monde/seating';
import { type ScalairesDeScene } from '../sceneEdit/racine';
import { avecLaValeurDuPorteur, type EcritureDuPorteur, type PatchDeZone } from '../sceneEdit/porteurs';
import { type ProjectScenes } from '../sceneEdit/projet';
import { ECRITURES_DES_PORTEURS } from '../sceneEdit/registres';
import { type Pt } from '../sceneEdit/toitures';
import {
  DOCUMENTS,
  type CadreDuPorteur,
  type DonneeDuPorteur,
  type ProjetDEdition,
  type Sel,
  type SorteDeDocument,
  type SorteDePorteur,
  type Tool,
  type DocumentDuProjet,
} from '../sceneEditLecture';
import { FORMULAIRES, accesDe, porteurDeLaPortee, porteurDuProjet } from '../porteursDuProjet';
import { type EcritureDeValeur, type Segment } from './formulaire';
import { planStairFlight, type StairFlightPlan } from '../stairFlight';
import { sceneEnJeu } from '../lisiere';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { memeJsonCanonique } from '../../lib/jsonCanonique.mjs';
import { sceneSchema } from '../../data/schemas/defs-scenes/scene';
import { choixDuNoeud, elementDuNoeud, type ValeurDuChoix } from '../codex/editFields';
import { type QualiteDeRepos } from '../../data/schemas/grammaire/valeurs/enums';
import { architectureSelectionForWarning, validateScene } from '../validateScene';
import type { Warning } from '../validateScene/avis';
import { memoByDeps } from '../../lib/memoParIdentite';
import { versionDesDatasets } from '../../data/versionDataset';
import { planFocusAt, planFocusTiles } from '../planDefects';
import { historiqueDe, poser, type Historique } from './historique';
import { type GesteEnCours, type OutilDuDecor, type PointDeCarte } from './pointeur';
import { majLieu, type ChangementDeCouchage, type PatchDeLieu } from '../worldMapEdit';
import type { FormeDEtatKind } from '../../data/schemas/defs-scenes/formes-d-etat';
import { type MapPlace, type CouchageDAuberge } from '../worldMap';
import type { IdDeRegion } from '../../lib/idDeLieu';
import type { CalibProgress } from './calage';
import type { Manifeste } from '../../data/schemas/source/chapitres';
import type { EntreeNommee } from '../../data/schemas/source/dossier';
import { sourceServie, type SourceServie } from './adresseDeProse';
import { calquesLus, repereDu, SANS_CALQUE, type CalqueDeReference, type CalquesDuProjet, type EmplacementDuCalque, type ReglageDuCalque } from './calque';

/** Les tailles du pinceau, en cases de côté. */
export const PINCEAUX = [1, 3, 5] as const;

/** Ce que fait le clic de l'outil d'architecture : sélectionner dans le corps actif (`corpsActif`), poser une façade
 *  sur l'arête appuyée, ou tirer une exclusion de toiture du corps actif sur la couche éditée. */
export const ACTIONS_D_ARCHITECTURE = ['selection', 'facade', 'exclusion'] as const;
export type ActionDArchitecture = (typeof ACTIONS_D_ARCHITECTURE)[number];

/** Les outils que l'éditeur offre, dont le crénelage, qui pose au clic une façade couronnée de l'apparence à parapet
 *  `apparence` (`apparencesCrenelables`) par le geste façade de l'architecture, celui qui pose un navire du type `ref`
 *  au cap `cap` (`poserUnNavire`), ceux
 *  du plan de la carte du monde qui posent un lieu, tirent une route, posent le décor à leur motif et tracent une région
 *  (`OUTILS_DE_LA_CARTE`, `OutilDuDecor`), et celui du plan d'un lieu
 *  qui pose un point d'intérêt (`OUTILS_DU_PLAN_DU_LIEU`). */
export type OutilDeLEditeur =
  | Extract<Tool, { mode: 'selection' | 'terrain' | 'hauteur' | 'arete' | 'escalier' | 'entite' | 'emplacement' | 'entree' | 'zone' | 'casesDeZone' | 'gomme' }>
  | { mode: 'architecture'; action: ActionDArchitecture }
  | { mode: 'crenelage'; apparence: string }
  | { mode: 'navire'; ref: string; cap: Dir4 }
  | { mode: 'lieu' }
  | { mode: 'chemin' }
  | OutilDuDecor
  | { mode: 'region' }
  | { mode: 'epingler' };

/** Ce que bâtit l'outil d'architecture : un corps ou une partie sur la case pointée, l'étage au-dessus du corps actif,
 *  une masse de toiture sur la case pointée. */
export const OUVRAGES = ['corps', 'etage', 'partie', 'masse'] as const;
export type Ouvrage = (typeof OUVRAGES)[number];

/** Ce que l'inspecteur de la scène écrit, sans sélection : ses champs scalaires (`null` retire le champ), sa grille,
 *  son nord (`null` : vers le haut du plan), les matières de son relief, sa toiture par défaut, son repos sur place
 *  (lieux offerts, sa qualité (`QUALITES_DE_REPOS`), un couchage de son auberge ajouté ou retiré (`couchagesDeLaScene`,
 *  `couchagesChanges`, refusée sans auberge ou sans objet), ses couchages déclarés retirés, ceux du catalogue revenant
 *  (`couchages: null`, sans objet sans couchages déclarés)), ses drapeaux de départ (`null` retire le drapeau) ; une piste de sa musique
 *  (`setSceneMusic` : `id` absent, la piste du contexte ; `null`, le silence) ; ses ancres de bataille, une ajoutée vers la Scène de
 *  Round `ajouter`, celle de rang `rang` patchée, ou celle de rang `retirer` retirée ; sa zone jouable retirée (`null` : toute
 *  la carte se joue, `setZoneJouable`). */
export interface PatchDeScene {
  scalaires?: { [K in keyof ScalairesDeScene]?: ScalairesDeScene[K] | null };
  /** `decalage` : où la case (0,0) de l'ancienne grille se pose dans la nouvelle, la scène et ses calques suivant (`resizeGrid`). */
  dimensions?: { w: number; h: number; decalage?: { x: number; y: number } };
  nord?: number | null;
  relief?: Partial<ReliefDefaults>;
  toiture?: Partial<SceneRoofDefaults>;
  repos?: { lieux?: PatchDeZone['lieux']; qualite?: QualiteDeRepos; couchage?: ChangementDeCouchage; couchages?: null };
  drapeaux?: Record<string, boolean | null>;
  musique?: { piste: keyof NonNullable<Scene['music']>; id?: string | null };
  stations?: { ajouter: string } | { rang: number; sceneId?: string; pos?: SceneStationAnchor['pos'] } | { retirer: number };
  zoneJouable?: null;
  /** La lisière semée hors de la zone jouable (`setLisiere`), `null` : aucune. MyEdO/game#6459 */
  lisiere?: Id<'lisiere'> | null;
}

/** Les groupes que le lieu déclare (`Scene.groupes`), chacun sa valeur et son libellé (`choixDuNoeud`). */
export const groupesDuLieu = (cat: Catalogue = catalogueDuProcessus()): readonly ValeurDuChoix[] => choixDuNoeud(elementDuNoeud(sceneSchema.shape.groupes), cat)!;

/** La validation du projet (`validateScene`), sous le catalogue de la session et datée par la version des datasets
 *  qu'elle lit (`versionDesDatasets`), comme le mémo de schéma de `validateScene.ts`. */
const validationDuProjet = memoByDeps<Warning[]>();

/** Les portées des avertissements qui concernent le projet hors de toute scène : la carte du monde et le narratif. */
const PORTEES_DU_PROJET: readonly Warning['scope'][] = ['worldMap', 'narratif'];

/** Les avertissements de la validation (`validateScene`) qui concernent la scène éditée de la session `s`, ceux de la
 *  carte du monde et du narratif compris. */
export function avertissementsDeLaSession(s: SessionDEdition): Warning[] {
  const { scenes, worldMap, narratif } = projetEdite(s);
  return validationDuProjet([versionDesDatasets(), s.catalogue, ...scenes, worldMap, narratif], () => validateScene(scenes, worldMap, narratif, s.catalogue))
    .filter((w) => w.sceneId === idDeLaSceneEditee(s) || PORTEES_DU_PROJET.includes(w.scope));
}

/** Le porteur de formulaire du projet de la session `s` que désigne l'avertissement `w` (`porteurDeLaPortee`). */
export const porteurDeLAvertissement = (s: SessionDEdition, w: Warning) => porteurDeLaPortee(w.scope, w.refId, projetEdite(s), idDeLaSceneEditee(s));

/** L'avertissement `w` de la session `s` désigne-t-il un fautif que l'éditeur sélectionne : un défaut de plan, un ouvrage
 *  d'architecture, un point d'entrée ou une ancre de bataille (`Warning.fautif`), ou un porteur de formulaire de son
 *  projet (`porteurDeLAvertissement`) ? Les autres se corrigent ailleurs. */
export const versLaFautive = (s: SessionDEdition, w: Warning): boolean =>
  !!w.plan || !!w.fautif || !!architectureSelectionForWarning(w) || porteurDeLAvertissement(s, w) !== undefined;

/** Les cases du défaut de plan que suit la session `s`, tant que la validation le relève ; aucune sinon. */
export function casesDuDefaut(s: SessionDEdition): { x: number; y: number; z: number }[] {
  const at = planFocusAt(avertissementsDeLaSession(s), s.defaut);
  return at ? planFocusTiles(at) : [];
}

/** Les scènes du projet de la session `s` autour de la scène éditée. */
export function scenesEnProjet(s: SessionDEdition): ProjectScenes {
  const { scenes } = projetEdite(s);
  const rang = scenes.findIndex((sc) => sc.id === idDeLaSceneEditee(s));
  return { avant: scenes.slice(0, rang), scene: scenes[rang], apres: scenes.slice(rang + 1) };
}

/** Les crans de l'historique `h`, passés, présent et futurs. */
export const cransDe = (h: Historique<CranDEdition>): CranDEdition[] => [...h.passe, h.present, ...h.futur];

/** Les racines de chaque cran de l'historique `h`, ses scènes et sa carte du monde, d'un même espace d'identifiants
 *  (`validateScene` range les fautes de la carte sous le sien) : un identifiant neuf de scène n'en reprend aucun,
 *  qu'annuler ou rétablir ramènerait. */
export const racinesDeLHistorique = (h: Historique<CranDEdition>): Pick<Scene, 'id'>[] =>
  cransDe(h).flatMap((c) => [...c.projet.scenes, ...(c.projet.worldMap ? [c.projet.worldMap] : [])]);

/** Le document de sorte `document` du projet édité (`DOCUMENTS`). */
export const documentDe = (document: SorteDeDocument) => DOCUMENTS[document] as unknown as DocumentDuProjet<unknown>;

/** Ce que l'inspecteur écrit sur le corps, l'étage, la façade ou la masse de toiture sélectionnée : le type de bâtiment
 *  du corps (`null` : sans type), un champ de sa toiture (`null` : le champ suit), l'exclusion de toiture qu'il retire ;
 *  les pièces que révèle l'étage ou la façade, l'apparence de la façade ; l'étage de la façade ou de la masse ; un
 *  champ de la masse (`null` : le champ se retire). */
export interface PatchDArchitecture {
  style?: ArchitectureBody['style'] | null;
  toiture?: { [K in keyof RoofDefaults]?: RoofDefaults[K] | null };
  retirerExclusion?: number;
  pieces?: string[];
  apparence?: string;
  z?: number;
  masse?: { niveaux?: number; profilDuToit?: BuildingMass['profilDuToit']; pitchDeg?: number; material?: BuildingMass['material']; ridge?: 'x' | 'y' | null; eaveSide?: BuildingMass['eaveSide'] | null };
}

/** Ce que l'inspecteur écrit sur une ouverture de la façade sélectionnée : sa sorte, sa position et sa largeur le long
 *  de l'arête, son apparence (`apparencesDeLOuverture`) (`null` : le défaut du rendu). */
export interface PatchDOuverture {
  sorte?: FacadeFeature['kind'];
  position?: number | null;
  largeur?: number | null;
  apparence?: string | null;
}

/** Ce que l'inspecteur écrit sur l'arête sélectionnée (`patchWall`) : chaque champ posé, `null` le retire. */
export type PatchDArete = { [K in Exclude<keyof WallSeg, 'x' | 'y' | 'side' | 'z'>]?: WallSeg[K] | null };

/** Ce que l'inspecteur écrit sur l'entité sélectionnée : son type (décor ou fiche), son cap, sa couche ; la lumière
 *  d'un décor (`null` l'éteint), son assise ; un objet de l'inventaire d'un personnage (`inventaireApres`), son
 *  parcours de carrière ; l'équipage exposé à bord ; les entrées de fiche qu'elle couvre (`null` : aucune). */
export interface PatchDEntite {
  ref?: string;
  facing?: Dir8;
  z?: number;
  light?: NonNullable<SceneEntity['light']> | null;
  assise?: boolean;
  objet?: IntentionDObjet;
  /** Le parcours de carrière entier ; sans carrière, il est retiré. */
  parcours?: ParcoursDeCarriere;
  crewIds?: string[];
  couvre?: string[] | null;
}

/** Ce que l'inspecteur écrit sur le poste d'un emplacement de siège : son engin, son arc (`null` : omni), ses servants,
 *  le chef de pièce en tête. */
export interface PatchDePoste {
  engin?: string;
  arc?: FireArc | null;
  servants?: string[];
}

/** Ce que l'inspecteur écrit sur l'appartenance du personnage sélectionné à la rencontre `rencontre` (`null` : une
 *  rencontre neuve) : enrôlé ou non, son camp, son pilotage par l'IA s'il est allié. */
export interface PatchDeMembre {
  rencontre: string | null;
  enrole?: boolean;
  camp?: CampDeLaRencontre;
  ia?: boolean;
}

/** Ce que l'arête sélectionnée attend de l'auteur avant de s'écrire entière (`wallSegSchema`) : la porte secrète
 *  sans sa difficulté ou sa face, la croisée franchissable sans son allège. La scène reste valide, l'état incomplet
 *  est nommé ici. */
export interface BrouillonDArete {
  secret?: Partial<WallSecret>;
  crossable?: true;
}

/** Un cran de l'historique de l'éditeur : le projet édité et la scène qu'il montre. #3606 */
export interface CranDEdition {
  projet: ProjetDEdition;
  sceneId: string;
  /** Le décalage que ce cran a donné aux calques de la scène `sceneId` en l'agrandissant par l'ouest ou le nord :
   *  l'annuler le leur retire, le rétablir le leur rend. */
  decalage?: { sceneId: string; x: number; y: number };
}

export interface SessionDEdition {
  /** Le projet ouvert et sa scène éditée : le présent de l'historique (`projetEdite`, `sceneEditee`). */
  historique: Historique<CranDEdition>;
  /** Le document du projet ouvert à l'édition (`DOCUMENTS`) : sans sélection, son porteur singulier s'édite. */
  document: SorteDeDocument;
  outil: OutilDeLEditeur;
  z: number;
  pinceau: (typeof PINCEAUX)[number];
  rectangle: boolean;
  sel: Sel;
  geste: GesteEnCours | null;
  /** Le tracé de la volée de l'outil Volée, sur la couche `z` : les cases que le pointeur a basculées, dans l'ordre. */
  volee: readonly Pt[];
  /** Le brouillon de l'arête sélectionnée ; une autre sélection le lève. */
  brouillon: BrouillonDArete | null;
  /** La dernière case qu'un appui a visée, sur la couche `z` de cet appui. */
  pointee: (Pt & { z: number }) | null;
  /** L'entité copiée, ou la dernière entité donnée à coller, que coller pose sur la case pointée ; `null` avant. */
  presse: SceneEntity | null;
  /** Le dépôt d'où le projet s'est ouvert : le projet tel qu'il le porte, et celui qu'un enregistrement en cours lui
   *  écrit. `null` : le projet vient du jeu, il ne s'enregistre pas. */
  depot: { enregistre: ProjetDEdition; enCours: ProjetDEdition | null } | null;
  /** L'hôte sait lancer l'essai de la scène éditée. MyEdO/game#6789 */
  tester: boolean;
  /** Le plateau reste fixe, seuls ses personnages sont à placer et à enrôler. MyEdO/game#6787 */
  placementDePersonnages: boolean;
  /** Les calques de référence du projet, par scène et par couche, et celui de sa carte du monde, hors de l'historique. */
  calques: CalquesDuProjet;
  /** Le calage du calque du plan ouvert (`emplacementOuvert`) : `idle` hors du calage. */
  calage: CalibProgress;
  /** Le défaut de plan suivi depuis la validation (`planDefectKey`), `null` sans lui. */
  defaut: string | null;
  /** L'emplacement du calque dont l'hôte charge la planche, celui du plan ouvert à la demande, `null` sans chargement
   *  en cours : son issue pose le calque neuf à cet emplacement, au cadre de son repère, quel que soit le plan ouvert. */
  chargement: EmplacementDuCalque | null;
  /** Le `Source/` que l'hôte sert : son index, les chapitres chargés et celui qu'il charge (`SourceServie`). */
  source: SourceServie;
  /** Les entrées des fiches de dossier que l'hôte sert, que l'écart du narratif écarte et que `couvre` désigne ; vides
   *  s'il n'en sert aucune, l'écart n'en offrant alors aucune. */
  entreesDeFiche: readonly EntreeNommee[];
  /** Le catalogue que l'hôte sert, sous lequel la session juge chaque geste, sa validation et sa porte du projet ;
   *  l'hôte le remplace à chaque écriture confirmée du Compendium. */
  catalogue: Catalogue;
  /** Les calques que l'hôte gardait étaient d'un autre format, retirés à l'ouverture. */
  ecartes: boolean;
  /** Le plan du lieu sélectionné de la carte du monde, ouvert : le pointeur y va (`planDuLieuOuvert`), et `poi` y est le
   *  point d'intérêt désigné, `null` sans lui ; `null` : le pointeur va au plan du document ouvert. Son lieu est la
   *  sélection, `editer` le ferme quand elle n'en désigne plus aucun (`avecSonPlanDuLieu`). */
  planDuLieu: { poi: string | null } | null;
  /** Le cadre de la carte du monde que montre l'éditeur (`planDuCadre`) : `null`, le monde ; sinon l'id d'une ville à plan
   *  (`Region.plan`), où le pointeur touche et où l'auteur pose. Hors de l'historique, il suit sa ville renommée, remis
   *  au monde quand elle disparaît ou perd son plan ; une sélection que ce cadre ne montre pas y pose le cadre de son
   *  porteur (`avecSonCadre`). MyEdO/game#4277 */
  cadreMontre: IdDeRegion | null;
}

/** Un geste de l'éditeur : choisir l'outil, la taille du pinceau, le rectangle du pinceau de terrain, la couche
 *  éditée ; ajouter une couche au-dessus de la plus haute, retirer la couche éditée ; appuyer, glisser, relâcher
 *  sur un point de la carte ; poser la volée tracée, effacer son tracé ; écrire sur l'arête sélectionnée, ou poser
 *  son brouillon ; écrire sur l'entité sélectionnée, le poste de l'emplacement de siège sélectionné, une place du décor
 *  sélectionné ou l'appartenance du personnage sélectionné à une rencontre ; écrire sur la zone sélectionnée, ou sur la scène ;
 *  sélectionner le porteur de formulaire `porteur` (`selDuPorteur`) ; en ajouter un neuf de sorte `sorte`, par la table
 *  d'écriture de sa sorte (`ECRITURES_DES_PORTEURS`, `creer`), depuis la sélection, avec l'identifiant `avec` que sa
 *  table offre (`avecs`), sélectionné ; orienter la route sélectionnée depuis l'une de ses extrémités, ou dans les deux
 *  sens (`null`, `orienterRoute`) ; donner à l'état sélectionné du narratif la forme neuve `kind` (`formeChangee`) ; ouvrir le plan du lieu `lieu` de la carte du monde ouverte, sélectionné, ou le fermer (`null`, `planDuLieu`) ; montrer de la
 *  carte du monde ouverte le cadre `cadre` (`null` : le monde ; sinon une ville à plan), sans cran, la ville ouverte
 *  sélectionnée, ou au retour vers un cadre qui la contient la ville quittée (`cadreMontre`) ; donner à la région sélectionnée, sans plan, un
 *  plan, par la table de sa sorte, son symbole au centre de la carte que l'écriture reprojette (`reprojeter`) ; retirer le point
 *  d'intérêt désigné sur ce plan (`retirerPoi`), ou le faire viser la scène `scene` ou le service `service` du lieu (`ciblerPoi`) ; ajouter au lieu
 *  sélectionné un établissement du type `kind` (`typesDEtablissement`, `etablissementAjoute`), faire vendre à son établissement
 *  d'hébergement `etablissement` le couchage du livre `couchage` ou le lui retirer (`couchageAjoute`, `couchageRetire`) ; ouvrir le document `document` du projet (`ouvrirLeDocument`) ; écrire
 *  une valeur au chemin `chemin` du formulaire du porteur `porteur` (`formulaireDe`, `undefined`
 *  retire le champ, ou l'objet ou l'élément d'un retrait déclaré, `retraitsDuPorteur`), y monter l'élément de liste au chemin `chemin` avant le précédent (`avecLElementMonte`), ou y resceller l'adresse de prose au chemin `chemin` après relecture (`avecLAdresseRescellee`) ; nommer l'entité, l'entrée, le
 *  déclencheur, le dialogue, la rencontre, la zone d'effet ou le corps sélectionné, ou sans sélection le porteur singulier du
 *  document ouvert qui se nomme (`gestesDuSingulier`, la scène) (`nom` absent : l'entité
 *  reprend le nom de sa fiche ; le déclencheur, le dialogue et la rencontre y prennent leur identifiant, par la table de leur
 *  sorte, `renommer`) ;
 *  changer l'identifiant de la zone d'effet sélectionnée, de l'élément `element` de la sous-collection à clé du porteur
 *  sélectionné (l'action d'un décor, le nœud d'un dialogue, par la table, `renommerElement`), adressé par son parent
 *  `parent` quand sa clé n'est unique que dans lui (la réponse d'un nœud), ou sans sélection du
 *  porteur singulier du document ouvert qui s'identifie (`gestesDuSingulier`, la scène) ; éditer une autre scène du projet, en ajouter une vide, dupliquer
 *  ou retirer l'éditée ; changer la couche de l'entrée sélectionnée ; copier l'entité sélectionnée, coller
 *  sur la case pointée la copie ou l'entité `entite` donnée (`pasteEntity`), la dupliquer ; poser une troupe de `nombre` copies du personnage sélectionné (`poserUneTroupe`,
 *  `nombre` entre `BORNES_DE_LA_TROUPE`) ; faire du personnage sélectionné, ou de l'établissement
 *  `etablissement` du lieu sélectionné, ce que tire le générateur `generateur`, les dés `des` de ses étapes imposés, relancer
 *  l'étape `etape` de son tirage (`sessionApresTirage`), ou le figer : la cible perd son tirage et garde le reste ; supprimer la sélection, par la table de sa sorte s'il y a lieu (`projetSansLePorteur`),
 *  ou l'élément `element` de la sous-collection à clé du porteur sélectionné (le stade d'un indice, la valeur d'un état,
 *  par la table, `retirerElement`),
 *  sans elle le porteur singulier du document ouvert qui se retire (la carte du monde), la scène redevenant ouverte ; annuler, rétablir ; enregistrer au dépôt, puis l'issue de cette écriture ;
 *  mettre la scène à l'essai, que l'hôte joue (`essaiDeLaScene`), la session telle quelle ;
 *  demander la planche du calque du plan ouvert (`emplacementOuvert`), puis l'issue de son chargement, l'image lue ou
 *  rien ; régler ce calque, le caler, le retirer ; l'issue du chargement du chapitre attendu, son texte ou rien. */
export type GesteDEdition =
  | { geste: 'outil'; outil: OutilDeLEditeur }
  | { geste: 'pinceau'; taille: (typeof PINCEAUX)[number] }
  | { geste: 'rectangle'; actif: boolean }
  | { geste: 'couche'; z: number }
  | { geste: 'ajouterCouche' }
  | { geste: 'retirerCouche' }
  | { geste: 'appui' | 'glisse' | 'relache'; point: PointDeCarte }
  | { geste: 'poserVolee' }
  | { geste: 'arete'; patch?: PatchDArete; brouillon?: BrouillonDArete | null }
  | { geste: 'entite'; patch: PatchDEntite }
  | { geste: 'poste'; patch: PatchDePoste }
  | { geste: 'place'; place: string; occupant: SeatOccupant | null }
  | { geste: 'membre'; patch: PatchDeMembre }
  | { geste: 'zone'; patch: PatchDeZone }
  | { geste: 'selectionner'; porteur: { sorte: SorteDePorteur; id: string } }
  | { geste: 'ajouter'; sorte: SorteDePorteur; avec?: string }
  | { geste: 'sens'; depuis: string | null }
  | { geste: 'forme'; kind: FormeDEtatKind }
  | { geste: 'planDuLieu'; lieu: string | null }
  | { geste: 'cadreMontre'; cadre: IdDeRegion | null }
  | { geste: 'donnerUnPlan' }
  | { geste: 'retirerPoi' }
  | { geste: 'ciblerPoi'; cible: { scene: string } | { service: string } }
  | { geste: 'ajouterEtablissement'; kind: string }
  | { geste: 'ajouterCouchage' | 'retirerCouchage'; etablissement: string; couchage: CouchageDAuberge['id'] }
  | { geste: 'document'; document: SorteDeDocument }
  | { geste: 'valeur'; porteur: { sorte: SorteDePorteur; id: string }; chemin: Segment[]; valeur?: unknown }
  | { geste: 'monter'; porteur: { sorte: SorteDePorteur; id: string }; chemin: Segment[] }
  | { geste: 'resceller'; porteur: { sorte: SorteDePorteur; id: string }; chemin: Segment[] }
  | { geste: 'corps'; id: string }
  | { geste: 'batir'; ouvrage: Ouvrage }
  | { geste: 'architecture'; patch: PatchDArchitecture }
  | { geste: 'baie'; id: string | null; patch: PatchDOuverture | null }
  | { geste: 'scene'; patch: PatchDeScene }
  | { geste: 'avertissement'; rang: number }
  | { geste: 'scenes'; quoi: 'aller'; id: string }
  | { geste: 'scenes'; quoi: 'ajouter' | 'dupliquer' | 'retirer' }
  | { geste: 'nommer'; nom?: string }
  | { geste: 'identifier'; id: string; element?: string; parent?: string }
  | { geste: 'entree'; z: number }
  | { geste: 'copier' }
  | { geste: 'coller'; entite?: SceneEntity }
  | { geste: 'dupliquer' }
  | { geste: 'troupe'; nombre: number }
  | GesteDeTirage
  | { geste: 'figer'; etablissement?: string }
  | { geste: 'supprimer'; element?: string }
  | { geste: 'effacerVolee' }
  | { geste: 'annuler' }
  | { geste: 'retablir' }
  | { geste: 'enregistrer' }
  | { geste: 'tester' }
  | { geste: 'enregistrement'; reussi: boolean }
  | { geste: 'planche' }
  | { geste: 'chargement'; image: { largeur: number; hauteur: number } | null }
  | { geste: 'calque'; reglage: ReglageDuCalque }
  | { geste: 'caler'; actif: boolean }
  | { geste: 'retirerCalque' }
  | { geste: 'chapitre'; book: string; ch: string; texte: string | null };

/** Le projet édité : le présent de l'historique. */
export const projetEdite = (s: SessionDEdition): ProjetDEdition => s.historique.present.projet;

/** L'id de la scène éditée du projet. */
export const idDeLaSceneEditee = (s: SessionDEdition): string => s.historique.present.sceneId;

/** La scène que montre le cran `c`. */
export const sceneDuCran = (c: CranDEdition): Scene => c.projet.scenes.find((sc) => sc.id === c.sceneId)!;

/** La scène éditée : celle qui s'écrit. */
export const sceneEditee = (s: SessionDEdition): Scene => sceneDuCran(s.historique.present);

/** La vue de la scène éditée de la session `s`, comme en jeu (`sceneEnJeu`) : ses navires posés par leurs ponts, sa
 *  lisière semée. L'hôte la montre, le pointeur y vise les ponts, ses couches sont celles qu'on édite ; les écritures
 *  vont à la scène éditée, qui ne porte de chaque navire que son entité et de sa lisière que son type. */
export const vueDeLaScene = (s: SessionDEdition): Scene => sceneEnJeu(sceneEditee(s), s.catalogue);

/** Le lieu sélectionné de la carte du monde de la session `s` ; `undefined` sans lui. */
export const lieuDeLaSelection = (s: SessionDEdition): MapPlace | undefined =>
  s.sel?.type === FORMULAIRES.lieu.sel ? projetEdite(s).worldMap?.places.find((p) => p.id === (s.sel as { id: string }).id) : undefined;

/** La session `s` où le lieu sélectionné (`lieuDeLaSelection`) reçoit le patch `patch(lieu)` (`majLieu`), telle quelle sans
 *  lieu sélectionné, quand `patch` refuse (`undefined`) ou ne change rien (`ecrireSurLesPorteurs`). */
export function avecLeLieuPatche(s: SessionDEdition, patch: (lieu: MapPlace) => PatchDeLieu | undefined): SessionDEdition {
  const carte = projetEdite(s).worldMap;
  const lieu = lieuDeLaSelection(s);
  const patche = lieu && patch(lieu);
  return carte && lieu && patche ? ecrireSurLesPorteurs(s, 'lieu', DOCUMENTS.carte.ecrire(projetEdite(s), idDeLaSceneEditee(s), majLieu(carte, lieu.id, patche))) : s;
}

/** La session qui édite la première scène du projet `projet`, à l'outil de sélection, sur la couche 0 ; `duDepot` :
 *  le projet est celui que le dépôt porte, où il s'enregistre ; `tester`, l'hôte sert l'essai de la scène ;
 *  `placementDePersonnages`, seuls les gestes de placement sont ouverts ;
 *  `gardes`, les calques que l'hôte gardait pour lui (`calquesLus`), retirés s'ils sont d'un autre format ;
 *  `manifeste`, l'index des chapitres du `Source/` que l'hôte sert, sans aucun chapitre chargé ;
 *  `entreesDeFiche`, les entrées des fiches de dossier que l'hôte sert ; `catalogue`, le catalogue que l'hôte sert. */
export function ouvrirLEdition(projet: ProjetDEdition, { duDepot, tester = false, placementDePersonnages = false, gardes, manifeste = null, entreesDeFiche = [] }: { duDepot: boolean; tester?: boolean; placementDePersonnages?: boolean; gardes?: unknown; manifeste?: Manifeste | null; entreesDeFiche?: readonly EntreeNommee[] }, catalogue: Catalogue = catalogueDuProcessus()): SessionDEdition {
  const calques = gardes === undefined ? SANS_CALQUE : calquesLus(gardes);
  return {
    historique: historiqueDe({ projet, sceneId: projet.scenes[0].id }), document: 'scene', outil: { mode: 'selection' }, z: 0, pinceau: 1, rectangle: false, sel: null, geste: null, volee: [], brouillon: null, pointee: null, presse: null,
    tester, placementDePersonnages, depot: duDepot ? { enregistre: projet, enCours: null } : null,
    calques: calques ?? SANS_CALQUE, calage: { step: 'idle' }, chargement: null, ecartes: calques === null, defaut: null,
    source: sourceServie(manifeste), entreesDeFiche, catalogue, planDuLieu: null, cadreMontre: null,
  };
}

/** L'emplacement du calque du plan ouvert de la session `s`, par document : la couche éditée de la scène éditée, la
 *  carte du monde ; `undefined` sur un autre document, et quand le plan d'un lieu est ouvert (`planDuLieuOuvert`). La
 *  table vit dans la fonction : la fermeture d'appels de la garde #841 la suit depuis `editer`. */
export function emplacementOuvert(s: SessionDEdition): EmplacementDuCalque | undefined {
  if (planDuLieuOuvert(s)) return undefined;
  const emplacements: { readonly [K in SorteDeDocument]?: () => EmplacementDuCalque } = {
    scene: () => ({ sur: 'scene', sceneId: idDeLaSceneEditee(s), z: s.z }),
    carte: () => ({ sur: 'carte' }),
  };
  return emplacements[s.document]?.();
}

/** Le calque du plan ouvert de la session `s` (`emplacementOuvert`), `undefined` sans lui. */
export function calqueOuvert(s: SessionDEdition): CalqueDeReference | undefined {
  const e = emplacementOuvert(s);
  return e && repereDu(e).calque(s.calques, e);
}

/** Le plan de la volée tracée de la session `s` vers l'étage de son outil, lu sur la vue (`planStairFlight`,
 *  `vueDeLaScene`) : jusqu'au pont d'un navire aussi ; refusé sur une couche que seuls les ponts d'un navire posent, où
 *  la volée ne s'écrirait pas ; `null` hors de l'outil Volée. */
export function planDeLaVolee(s: SessionDEdition): StairFlightPlan | null {
  if (s.outil.mode !== 'escalier') return null;
  if (!sceneEditee(s).layers.some((l) => l.z === s.z)) return { ok: false, reason: `couche z${s.z} des seuls ponts d'un navire : la volée ne s'y écrit pas` };
  return planStairFlight(vueDeLaScene(s), s.volee, s.z, s.outil.toZ, s.catalogue);
}

/** Le corps de la sélection d'architecture `sel`, `undefined` hors d'elle. */
const corpsDeLaSelection = (sel: Sel): string | undefined => {
  if (sel?.type === 'architectureBody') return sel.id;
  return sel?.type === 'architectureStorey' || sel?.type === 'architecturePart' || sel?.type === 'facadeSection' || sel?.type === 'roofSection' ? sel.bodyId : undefined;
};

/** Le corps actif de la session `s` : celui de la sélection, sinon le premier de la scène ; `null` sans corps. */
export function corpsActif(s: SessionDEdition): ArchitectureBody | null {
  const corps = sceneEditee(s).architecture ?? [];
  const id = corpsDeLaSelection(s.sel);
  return corps.find((c) => c.id === id) ?? corps[0] ?? null;
}

/** L'étage du corps actif de la session `s` sur sa couche éditée, `null` sans lui. */
export const etageActif = (s: SessionDEdition): ArchitectureStorey | null => corpsActif(s)?.storeys.find((e) => e.z === s.z) ?? null;

/** Pourquoi l'outil d'architecture de la session `s` ne bâtit pas `ouvrage`, `null` s'il le bâtit. */
export function refusDOuvrage(s: SessionDEdition, ouvrage: Ouvrage): 'sansCorps' | 'sansEtage' | 'sansCase' | null {
  if (ouvrage !== 'corps' && !corpsActif(s)) return 'sansCorps';
  if ((ouvrage === 'partie' || ouvrage === 'masse') && !etageActif(s)) return 'sansEtage';
  return ouvrage !== 'etage' && s.pointee?.z !== s.z ? 'sansCase' : null;
}

/** Le plan du lieu ouvert de la session `s` (`SessionDEdition.planDuLieu`) : son lieu, la sélection, au projet, et son
 *  point d'intérêt désigné, s'il est à ce lieu ; `undefined` s'il n'est pas ouvert ou que la sélection ne désigne aucun
 *  lieu de la carte. */
export function planDuLieuOuvert(s: SessionDEdition): { lieu: MapPlace; poi: string | null } | undefined {
  const { planDuLieu: plan, sel } = s;
  const lieu = plan && sel && 'id' in sel && sel.type === FORMULAIRES.lieu.sel ? projetEdite(s).worldMap?.places.find((p) => p.id === sel.id) : undefined;
  return lieu ? { lieu, poi: lieu.poi?.some((x) => x.id === plan!.poi) ? plan!.poi : null } : undefined;
}

/** L'historique de la session `s` où la scène éditée devient `scene`, à sa place dans le projet (`DOCUMENTS`, `scene`),
 *  sur un cran neuf (`cran`) ou à la place du présent : les autres scènes, la carte du monde et le narratif gardent leur
 *  identité. */
export function avecLaScene(s: SessionDEdition, scene: Scene, cran: boolean): Historique<CranDEdition> {
  const { projet, sceneId } = s.historique.present;
  return poser(s.historique, { projet: DOCUMENTS.scene.ecrire(projet, sceneId, scene), sceneId }, cran);
}

/** Le projet `projet` écrit sur un cran neuf, sa scène montrée gardée, la sélection et son brouillon levés, ou `sel`
 *  sélectionnée. */
export const ecrireLeProjet = (s: SessionDEdition, projet: ProjetDEdition, sel: Sel = null): SessionDEdition =>
  ({ ...s, historique: poser(s.historique, { projet, sceneId: idDeLaSceneEditee(s) }, true), sel, brouillon: null });

/** La scène `scene` écrite sur un cran neuf, la sélection et son brouillon levés, ou `sel` sélectionnée. */
export const ecrire = (s: SessionDEdition, scene: Scene, sel: Sel = null): SessionDEdition => ({ ...s, historique: avecLaScene(s, scene, true), sel, brouillon: null });

/** La session `s` où la scène `scene` s'écrit sur un cran neuf si ce que `lire` y lit de la sélection change : sinon,
 *  `s` telle quelle. La sélection reste. */
export function ecrireSurLaSelection<T>(s: SessionDEdition, scene: Scene, lire: (sc: Scene) => T): SessionDEdition {
  return memeJsonCanonique(lire(scene), lire(sceneEditee(s))) ? s : { ...s, historique: avecLaScene(s, scene, true) };
}

/** Le cadre où vit un porteur de formulaire de la session `s` : sa scène éditée, son projet, le `Source/` et le
 *  catalogue que l'hôte sert. */
export const cadreDeLaSession = (s: SessionDEdition): CadreDuPorteur => ({ scene: sceneEditee(s), projet: projetEdite(s), source: s.source, catalogue: s.catalogue });

/** Ce qu'un geste écrit au formulaire d'un porteur, dans le cadre `cadre` : sa donnée écrite, ou son refus. */
type EcritureAuFormulaire = <S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], cadre: CadreDuPorteur) => EcritureDeValeur<DonneeDuPorteur[S]>;

/** Le projet édité de la session `s` où `ecriture` écrit au formulaire du porteur `porteur`, dans son cadre
 *  (`cadreDeLaSession`), par la table d'écriture de sa sorte (`ECRITURES_DES_PORTEURS`) sous son catalogue ; ou son refus, un porteur absent
 *  du projet (`porteurDuProjet`) n'offrant aucun chemin. */
export function projetAvecLaDonnee<S extends SorteDePorteur>(s: SessionDEdition, porteur: { sorte: S; id: string }, ecriture: EcritureAuFormulaire): EcritureDeValeur<ProjetDEdition> {
  const projet = projetEdite(s);
  const sceneId = idDeLaSceneEditee(s);
  const avant = porteurDuProjet(accesDe(porteur.sorte), projet, sceneId, porteur.id)?.donnee;
  if (!avant) return { ok: false, refus: 'nonOffert' };
  const ecrite = ecriture(porteur.sorte, avant, cadreDeLaSession(s));
  const table: EcritureDuPorteur<DonneeDuPorteur[S]> = ECRITURES_DES_PORTEURS[porteur.sorte];
  return ecrite.ok ? table.ecrire(projet, sceneId, avant, ecrite.valeur, s.catalogue) : ecrite;
}

/** La session `s` où le projet `projet`, qu'une écriture au porteur de sorte `sorte` rend, s'écrit sur un cran neuf si
 *  le document de ce porteur (`accesDe`, `DOCUMENTS`), là où la scène montrée l'est, y change : sinon, `s` telle quelle.
 *  La sélection reste. */
export function ecrireSurLesPorteurs(s: SessionDEdition, sorte: SorteDePorteur, projet: ProjetDEdition): SessionDEdition {
  const document = (p: ProjetDEdition) => documentDe(accesDe(sorte).document).lire(p, idDeLaSceneEditee(s)) ?? null;
  return memeJsonCanonique(document(projet), document(projetEdite(s))) ? s : ecrireLeProjet(s, projet, s.sel);
}

/** Le projet édité de la session `s` où le geste `g` écrit sa valeur au formulaire de son porteur
 *  (`avecLaValeurDuPorteur`, `projetAvecLaDonnee`), ou son refus. */
export const projetAvecLaValeur = (s: SessionDEdition, g: Extract<GesteDEdition, { geste: 'valeur' }>): EcritureDeValeur<ProjetDEdition> =>
  projetAvecLaDonnee(s, g.porteur, (sorte, donnee, cadre) => avecLaValeurDuPorteur(sorte, donnee, g.chemin, g.valeur, cadre));
