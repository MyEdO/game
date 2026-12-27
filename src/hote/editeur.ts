/**
 * L'ÉDITEUR DE CARTE À L'ÉCRAN D'UN HÔTE (#3508) : ses zones et leurs éléments (`elements.ts`), lus de la session
 * d'édition du noyau (`SessionDEdition`). Les outils, les options de l'outil actif (pinceau, terrains, hauteurs, sorte
 * et structure d'une arête, étage rejoint et plan d'une volée, engin d'un emplacement de siège, type et cap d'un navire), les couches
 * de la vue de la scène, ponts de ses navires compris, l'historique, la presse,
 * l'enregistrement au dépôt, la case pointée et la sélection, la logique de la scène, l'inspecteur de l'entité, de l'entrée, de la zone, du dialogue ou de l'arête sélectionnée et le
 * calque de référence du plan ouvert ; chaque geste porte le geste d'édition qu'il joue (`{ edition }`), prêt à envoyer. Ce que le
 * pointeur trace sur la carte en cours de geste, le tracé de la volée, l'arête sélectionnée, les zones de la couche et la poignée de la
 * sélection, vont à la surcouche (`surcoucheDeLEdition`),
 * que l'hôte pose sur le monde, et le calque du plan ouvert, à l'affichage du calque (`calqueAffiche`), avec la planche
 * qu'il garde (`cheminDeLaPlanche`) et ce qu'il garde des calques (`memoireDesCalques`).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import { villesParentesDe } from '../data/schemas/grammaire/region';
import { GENRES_DU_TERRAIN, LISTES_DU_TERRAIN, type ListeDuTerrain } from '../data/schemas/grammaire/terrain';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { environnementDeSceneSchema } from '../data/schemas/grammaire/valeurs';
import { libelleDAuteur, refLabel as libelleDeRefAuCatalogue } from '../data/schemas/catalogue/libelles';
import { VERROUS_AU_PLUS, verrouSchema } from '../data/schemas/grammaire/arete';
import { choixDeLaFeuilleDId } from '../data/schemas/catalogue/choix';
import { carriereOuverteA } from '../data/schemas/catalogue/carrieresAleatoires';
import { levelsForCareer, premierNiveau } from '../data/schemas/catalogue/porteurs';
import { matieresDuCatalogue } from '../data/schemas/catalogue/matieres';
import {
  calqueOuvert,
  emplacementOuvert,
  calquesAStocker,
  coinsDuCalque,
  planDuCalque,
  CADRE,
  type CalqueDeReference,
  type CalquesStockes,
  type EmplacementDuCalque,
  type EmplacementSur,
  type SorteDeRepere,
  capsDeLaPose,
  entiteDeLaSelection,
  fautesDeLEntite,
  ficheDePersonnage,
  fichesDePersonnage,
  nomDEntite,
  presetDuNarratif,
  assoirALaPlace,
  idDuCorps,
  labelEmplacement,
  lightTones,
  lumiereAllumee,
  seatSlotsOf,
  type SeatOccupant,
  DIFFICULTE_PAR_DEFAUT,
  DIFFICULTY_NAMES,
  libelleDeDifficulte,
  FACES_D_ARETE,
  FIRE_ARCS,
  HAUTEURS,
  PINCEAUX,
  planDeLaVolee,
  areteDessinee,
  heightAt,
  libelleDeStructure,
  porteAuteur,
  idDeLaSceneEditee,
  projetEdite,
  sceneEditee,
  secretAuteur,
  verrousAuteur,
  type Verrou,
  segmentDeLaSelection,
  apparencesCrenelables,
  structuresDeLArete,
  terrainIds,
  tileAt,
  ACTIONS_D_ARCHITECTURE,
  avertissementsDeLaSession,
  cadreDeLaSession,
  BORNES_DE_LA_TROUPE,
  casesDuDefaut,
  PLAN_DEFECT_FAMILIES,
  versLaFautive,
  AMBIANCES,
  ENVIRONNEMENTS,
  QUALITES_DE_REPOS,
  PARTS_RELIEF,
  lightLevels,
  reposDeScene,
  sceneMetresPerTile,
  dansLaZoneJouable,
  entiteFootTiles,
  ficheEditee,
  footprintN,
  tientDebout,
  PENTE_TOIT_DEG,
  PROFILS_DE_TOIT,
  COTES_D_EGOUT,
  toitureEffective,
  BORNES_D_OUVERTURE,
  buildingsMeta,
  corpsActif,
  DEFAUTS_D_OUVERTURE,
  FACADE_APPEARANCE_IDS,
  SORTES_D_OUVERTURE,
  OUVRAGES,
  refusDOuvrage,
  selRect,
  effectZoneRect,
  isRoomZone,
  poigneeDeLaSelection,
  sameSel,
  sceneZoneTiles,
  type AreteDessinee,
  type BrouillonDArete,
  type Difficulty,
  type GesteDEdition,
  type PatchDArete,
  type PatchDEntite,
  type PatchDeScene,
  type PatchDeZone,
  type RectDeCases,
  type Scene,
  type Sel,
  type SessionDEdition,
  type WallPaint,
  ZONE_VARIANTS,
  ECRITURES_DES_PORTEURS,
  FORMULAIRES,
  accesDe,
  retraitOffert,
  retraitsDuPorteur,
  porteurDeLaSel,
  porteurDuProjet,
  porteursDuProjet,
  idDuPorteur,
  SOUS_ENTREES,
  refusDeRetrait,
  type DonneeDuPorteur,
  type SorteDePorteur,
  formulaireDe,
  refusDeLaValeur,
  refusDuRenommage,
  refusDuTirage,
  tirageOffert,
  rangeesImposables,
  editer,
  memoByRef,
  allMusicDefs,
  apparencesDeLOuverture,
  ciblesDAncreDeBataille,
  groupesDuLieu,
  seMetEnUsage,
  objetsDeLInventaire,
  objetDuNarratif,
  objetsInstanciablesDuProjet,
  candidatsDuSlot,
  interditALEspece,
  carriereActuelle,
  designationsDeCarriere,
  dotationsDuPnj,
  emplacementsDeDotation,
  estEmplacementRacine,
  ficheDuCombattant,
  libelleDeLEmplacement,
  libelleDeLaValeur,
  parcoursDe,
  parcoursRetouche,
  refusDuParcours,
  texteDeLaFaute,
  parseRefKey,
  prisParLesAutres,
  refKey,
  skillSlots,
  sousEmplacementActif,
  talentsDuParcours,
  porteurDuProfil,
  valeursDeLEmplacement,
  type EmplacementDeDotation,
  type ParcoursDeCarriere,
  listesDeSorts,
  sortsImprimes,
  aLEchelleDesPonts,
  CAPS_DES_PONTS,
  typesDeNavire,
  vueDeLaScene,
  OUTILS_DE_LA_CARTE,
  MOTIFS_DES_OUTILS,
  outilDuDecor,
  estOutilDuDecor,
  estDeNature,
  type OutilDuDecor,
  choixDuNoeud,
  OUTILS_DU_PLAN_DU_LIEU,
  UNITES_DU_PLAN_DE_CARTE,
  LARGEUR_DU_SYMBOLE,
  lieuDuNoeud,
  planDuCadre,
  tailleEcrite,
  DECOR_DU_PLAN_VIDE,
  EMPRISE_ENTIERE,
  surligneDeLaRegion,
  surligneDuDecor,
  orienterRoute,
  refusDeForme,
  FORMES_D_ETAT,
  type FormeDEtatKind,
  planDuLieuOuvert,
  nomDuPoi,
  couchagesAuChoix,
  couchagesDeLaScene,
  couchagesDeLEtablissement,
  type ChangementDeCouchage,
  placeServices,
  typesDEtablissement,
  type OutilDeLaCarte,
  type OutilDuPlanDuLieu,
  type PlanDeLaCarte,
  idsDuBatiment,
  integritesDeLieu,
  type SorteDeDocument,
  sourceDeLaGraine,
  procedureDeLaVoie,
} from '../noyau/index';
import { pluriel, t, type MsgKey } from '../i18n';
import { libelleDuStatut } from '../noyau/index';
import { coupeAuMot } from '../lib/coupeAuMot.mjs';
import { garanti } from '../lib/garanti';
import { memeJsonCanonique } from '../lib/jsonCanonique.mjs';
import { auChemin, estObjet } from '../lib/objet.mjs';
import {
  attenteDuChoix,
  bouton,
  choix,
  ligne,
  type Bouton,
  type Choix,
  type EsquisseDuPlan,
  type Formulaire,
  type Ligne,
  type Plan,
  type Saisie,
} from './elements';
import { planDeLaCarte } from './ecran';
import { dessine, elementsDuFormulaireTire, refusDeValeurDit, valeurDuFormulaire, type EcrivainDuFormulaire } from './formulaire';
import { memoParIdentiteEtDeps } from '../lib/memoParIdentite';
import { tableTotale } from '../lib/tableTotale';
import { ErreurDeGeste, valider } from './partie';
import { apparenceDuCombattant, cleDeLaCase, terrainDeLaScene, type TerrainEnVue } from './projection';

/**
 * L'éditeur de carte (#3508) est un état du pont, qu'aucune partie ne touche : la session d'édition du noyau
 * (`SessionDEdition`, `src/noyau/edition/session.ts` : l'historique du projet ouvert et de sa scène éditée, l'outil, la
 * couche, le pinceau, la sélection, le geste du pointeur en cours, l’entité copiée et les calques de référence), que
 * chaque geste fait avancer (`editer`, du même module).
 *
 * `{ ouvrir }` ouvre la première scène de la campagne à l'outil de sélection, sur la couche 0, et remplace la session
 * ouverte : sans `projet`, celui que le jeu embarque, qui ne s'enregistre pas ; avec lui, le texte du projet que sert
 * le dépôt (`GET depot/<id>`, ci-dessus), passé par la porte (`projetDuDepot`), qui s'y enregistre ; avec `calques`, le
 * texte des calques que l'hôte gardait pour cette campagne (`CalquesStockes`, `src/noyau/edition/calque.ts`), retirés
 * s'ils ne sont pas du format courant (`FORMAT_CALQUES`) ou pas du JSON ; avec `manifeste`, le texte de l'index des
 * chapitres du `Source/` que sert le poste (`GET source/manifest.json`, `Manifeste`, `src/data/schemas/source/chapitres.ts`).
 *
 * Un geste d'édition est soit un geste du pointeur, `{ geste: 'appui' | 'glisse' | 'relache', point: { case: { x, y },
 * f: { x, y } } }` (la case touchée en entiers, le point de la carte touché en cases continues, une case centrée sur
 * l'entier : `PointDeCarte`, `src/noyau/edition/pointeur.ts` ; un geste d'entité vise la case du point, `caseDe(f)`,
 * pas celle du triangle touché ; l'outil décor pose toujours, au point, parmi ce que la case porte déjà (`poseAuPoint`,
 * `src/noyau/sceneEdit.ts` : la case, le calage dans le jeu libre de son empreinte, aimanté au centre et aux bords, et
 * le décor dont le dessus porte le point) ; un décor glissé se pose de même au point, au relâché aussi, et emporte ce
 * qui est posé sur lui ; la sélection et la gomme désignent, parmi les entités de la case, celle dont l'ancre est la
 * plus proche du point ; sans entité, la sélection désigne le navire dont les ponts posent la case sur la couche
 * éditée (`provenanceDesNavires`), sans glissé ; l'outil navire pose son navire sur la case), soit l'issue de
 * l'écriture d'un enregistrement en cours, `{ geste: 'enregistrement', reussi }`, soit celle du chargement d'une
 * planche en cours, `{ geste: 'chargement', image }`, `image` nulle si l'auteur renonce ou `{ largeur, hauteur }` en
 * pixels entiers positifs, soit celle du chargement du chapitre attendu, `{ geste: 'chapitre', book, ch, texte }`,
 * `texte` le Markdown que sert `GET source/<book>/<ch>.md` ou `null` s'il n'a pas pu se charger, soit le geste
 * `{ edition }` que porte un bouton des zones de l'éditeur, égal en profondeur.
 *
 * Le formulaire de l'inspecteur qui nomme l'entité, l'entrée, le déclencheur, le dialogue, la zone d'effet ou le corps sélectionné,
 * ou la scène sans sélection, se joue `{ type: 'nommer', args }` (`gesteDuFormulaire`, `src/hote/editeur.ts`), en `{
 * geste: 'nommer', nom }`, `nom` absent s'il est laissé vide : l'entité reprend alors le nom de sa fiche, l'entrée, le
 * déclencheur, le dialogue et la zone restent tels quels, comme sous un nom déjà pris ; celui qui change l'identifiant de la zone
 * d'effet sélectionnée, ou de la scène sans sélection, se joue `{ type: 'identifier', args }`, en `{ geste:
 * 'identifier', id }` (`renameEffectZone`, `renameScene`), refusé comme un nom vide ou déjà pris ; celui qui change
 * l'identifiant d'une action authorée du décor sélectionné, `{ type: 'identifier', args: [action, id] }`, en `{ geste:
 * 'identifier', id, element: action }` (`offresRenommees`), ou d'un nœud du dialogue sélectionné, `{ type:
 * 'identifier', args: [noeud, id] }`, en `{ geste: 'identifier', id, element: noeud }`, ou d'une réponse d'un de ses
 * nœuds, adressée par lui, `{ type: 'identifier', args: [noeud, reponse, id] }`, en `{ geste: 'identifier', id, element:
 * reponse, parent: noeud }` (`elementDuDialogueRenomme`), refusé de même, le refus du dialogue dit ;
 * ou d'une emprise de la scène sans sélection, `{ type: 'identifier', args: [emprise, id] }`, d'un de ses bâtiments,
 * `args: ['batiments', batiment, id]`, d'un local, d'une pièce ou d'un passage de celui-ci, `args: [batiment, element,
 * id]`, de ses quais, `args: ['quais', quai, id]`, de ses pontons, `args: ['pontons', ponton, id]`, ou d'un tracé
 * de son terrain, `args: [liste, trace, id]`, `liste` de `LISTES_DU_TERRAIN`
 * (`elementDeLaSceneRenomme`), refusé de même ;
 * celui qui nomme une entrée sélectionnée du narratif lui donne cet identifiant, propagé aux scènes, à la carte et au
 * narratif sur un seul cran (`renommeAuProjet`), et celui d'un écart change son entrée vers une entrée libre ; celui qui
 * change l'identifiant d'un stade de l'indice ou d'une valeur de l'état sélectionné, `{ type: 'identifier', args:
 * [element, id] }`, le propage de même ; un identifiant vide ou déjà porté s'y refuse en `regle`, avec sa raison
 * (`refusDuRenommage`) ; la scène renommée
 * l'est hors de l'historique, chaque cran portant son nouvel identifiant, et ses calques la suivent ; celui qui décrit
 * la scène se joue `{ type: 'decrire', args }`, en `{ geste: 'scene', patch: { scalaires: { desc } } }`, la description
 * retirée si elle est laissée vide ; celui qui ajoute un drapeau de départ se joue `{ type: 'drapeau', args }`, en `{
 * geste: 'scene', patch: { drapeaux: { [nom]: true } } }`, refusé en `validation` sur un nom vide ;
 *
 * celui qui pose une troupe du personnage sélectionné se joue `{ type: 'troupe', args: [nombre] }`, en `{ geste:
 * 'troupe', nombre }`, refusé en `validation` hors d'un entier de `BORNES_DE_LA_TROUPE` : `nombre` copies
 * (`poserUneTroupe`, `src/noyau/sceneEdit.ts`), chacune d'un id neuf, sur la case la plus proche de l'original, sur sa
 * couche, où toute son empreinte tient debout, joignable à pied depuis lui (`tientDebout`), hors des cases d'une autre
 * entité ou d'une copie posée ; ses Caractéristiques tirées au hasard (`combat.randomChars`, LDB 77 l.109), seedées sur
 * son id ; son inventaire, son parcours de carrière, son apparence et son embuscade hérités, et chaque rencontre de
 * l'original au même titre, sans la monture qu'il chevauche ; moins de copies quand la couche manque de cases, la
 * session telle quelle sans aucune ; l'original reste sélectionné, la troupe entière sur un seul cran de l'historique.
 *
 * `{ geste: 'tirer', generateur, etablissement?, des? }` fait du personnage sélectionné le PNJ que tire ce générateur du
 * catalogue de la session (`avecLePnj`, `src/noyau/generateur.ts`), ou de l'établissement `etablissement` du lieu
 * sélectionné celui qu'il tire (`etablissementTire`), les dés `des` de ses étapes imposés ; `{ geste: 'relancer', etape,
 * etablissement? }` rejette le dé de cette seule étape de son tirage, et `{ geste: 'figer', etablissement? }` ôte ce tirage
 * et garde le reste, chacun sur un cran de l'historique ; les dés se sèment de la cible, du générateur et des dés en place.
 * Le formulaire `{ type: 'tirer', args: [etablissement?, generateur, des] }` impose la rangée de certaines étapes, une
 * étape `null` ou absente laissée au hasard, refusé en `validation` hors de ce qu'il offre. Un tirage qui ne s'admet pas se
 * refuse en `regle`, avec sa raison (`refusDuTirage`). MyEdO/game#7489
 *
 * Un formulaire tiré du schéma (`formulaireDe`, `src/noyau/sceneEditLecture.ts`, décrit par `inferFields`) se joue `{
 * type: 'valeur', args: [porteur, chemin, valeur?] }`, en `{ geste: 'valeur', porteur, chemin, valeur }`
 * (`gesteDuFormulaire`), refusé en `validation` si aucun formulaire des zones ne porte ce porteur et ce chemin, ni
 * aucune valeur d'un de leurs choix ce geste même ; `porteur` est `{ sorte, id }`, une sorte de porteur de formulaire
 * (`SorteDePorteur`, `src/noyau/sceneEditLecture.ts`) et son identifiant, et `chemin` les clés du champ depuis lui, le
 * rang entier d'un élément de liste et la clé d'une entrée de record compris. Sa saisie d'un texte est optionnelle là où le
 * retrait du champ s'écrit (`retraitOffert`) : laissée vide, `valeur` part absente.
 *
 * Le geste, joué par un bouton ou par ce formulaire, n'écrit que ce que le formulaire offre (`avecLaValeur`) : sous un
 * champ que son porteur offre (`FORMULAIRES`, `cheminOffert`), le rang d'un élément d'une liste présente, la variante
 * courante d'une union comprise, une clé d'un record présent qu'il porte, ou qu'il offre (l'une de celles que le
 * contexte de son porteur y pose, sinon une qu'admet sa clé), une clé déclarée d'un objet présent ou de la variante
 * courante d'une union, jamais son discriminant, que tient le choix de la variante, ni une clé `id` qui n'est pas une
 * référence de catalogue ; et l'un des choix admis que le contexte de son porteur y pose (`choixDuChamp`), ou, sans
 * eux, une valeur de la sorte du champ : l'une de ses valeurs pour un choix (`choixDuNoeud`), la valeur neuve d'un
 * objet (`valeurNeuveDe`), l'une de ses variantes à choisir pour une union (`variantesAChoisir`), ou ce qu'admet sa
 * variante courante, union ou liste, au rang qui suit le dernier élément d'une liste sa valeur neuve, sinon ce que le
 * schéma du champ parse ; `valeur` absente retire le champ si son absence est admise, si c'est l'entrée d'un record
 * ou l'élément d'une liste, qui en part, sinon, à
 * travers les clés des objets qui le portent tant qu'aucun ne porte d'autre donnée exigée présente (un champ dont
 * l'absence n'est pas admise, hors du discriminant que tient le choix de sa variante), le plus proche dont l'absence
 * est admise, entier, ses champs facultatifs avec lui ; sinon le champ est requis, et le geste refusé ; une liste
 * vidée part si la sienne l'est, et l'objet que ce retrait vide part avec lui, de proche en proche.
 *
 * L'entité s'écrit par sa porte (`editEntity`), et l'écriture qui lui fait enfreindre une règle qu'elle n'enfreignait
 * pas (`refusDeLEntite`, `src/data/schemas/defs-scenes/scene.ts` ; `TypeNonNomme`) est refusée, la règle dite ; une
 * entité déjà fautive reste éditable. Sinon le pont refuse le geste en `regle`, sa raison dite (`refusDeLaValeurDit`,
 * `src/hote/editeur.ts`) : le champ que le formulaire n'offre pas, une valeur hors de sa sorte, un JSON illisible,
 * arrivé `null`, là où le champ ne l'admet pas, le champ requis dont la valeur est absente, ou la règle que l'entité
 * écrite enfreint ; la session reste telle quelle. Le schéma entier ne se vérifie qu'à l'enregistrement, à l'essai et
 * dans la validation : un objet ajouté vide y est une erreur jusqu'à ce qu'on le complète.
 *
 * La réponse porte la vue de l'éditeur : `zones` (`zonesDeLEditeur`, `src/hote/editeur.ts`), les zones de l'éditeur,
 * dans l'ordre où chacune montre ses éléments :
 * @contrat Éditeur
 */
export interface ZonesDeLEditeur {
  /** Le document ouvert, avec le nom du projet en détail. */
  'editeur.titre': Ligne[];
  /**
   * les scènes du projet en liste, l'éditée pressée, chacune jouant `{ geste: 'scenes', quoi: 'aller', id }` ;
   * « Nouvelle scène », vide, d'identifiant `scene-<n>` libre, en fin de projet (`addProjectScene`), « Dupliquer la
   * scène », l'éditée copiée en fin de projet (`duplicateProjectScene`), et « Retirer la scène », refusé pour la seule
   * scène du projet, sa suivante sinon sa précédente éditée (`deleteProjectScene`) : `{ geste: 'scenes', quoi:
   * 'ajouter' | 'dupliquer' | 'retirer' }`, chacun sur un cran de l'historique du projet, qu'aller à une scène ne pose
   * ni ne vide ; la scène éditée change ainsi, à l'outil de sélection, sur la couche 0
   */
  'editeur.scenes': (Choix | Bouton)[];
  /**
   * un choix des outils : sélection, terrain, hauteur, murs, volée, crénelage, décor, personnage, navire, emplacement
   * de siège, départ des héros, entrée, architecture, zone, gomme ; l'actif pressé ; le navire refusé, la raison dite,
   * dans une scène qui n'est pas à l'échelle des ponts (`aLEchelleDesPonts`), et le personnage sous un catalogue sans
   * fiche (`refusDuPersonnage`), sa référence `null` faute d'outil personnage en main. Sur la carte du monde ouverte, ceux de
   * son plan (`OUTILS_DE_LA_CARTE`) : `outil/select`, l'appui sur un lieu le sélectionne et son glissé le déplace
   * (`majLieu`, borné, un cran pour le glissé), sur une route la sélectionne ; `outil/lieu`, l'appui sur le fond pose
   * un lieu neuf au point (`ajouterLieu`), sélectionné ; `outil/chemin`, l'appui sur un lieu tire une route que le
   * relâché sur un autre lieu pose (`lierLieux`), sélectionnée ; à la sélection encore, l'appui sur une pose du décor,
   * un sommet du contour d'une zone ou d'une région ou un point d'un tracé le sélectionne et son glissé le déplace
   * (`deplacerPose`, `deplacerSommet`, `deplacerSommetDeRegion`, `deplacerPoint`, un cran pour le glissé), sur un tracé,
   * dans une zone ou dans le contour d'une région la sélectionne ;
   * `outil/motif`, l'appui pose une pose neuve du motif de l'outil (`ajouterPose`), sélectionnée ; `outil/etendue`,
   * chaque appui ajoute un sommet au contour esquissé, l'appui sur son premier sommet le ferme en zone neuve
   * (`ajouterZone`) dès trois sommets ; `outil/trace`, chaque appui ajoute un point au tracé esquissé, l'appui sur son
   * dernier point le finit en tracé neuf (`ajouterTrace`) dès deux points ; `outil/region`, comme `outil/etendue`, ferme
   * le contour esquissé en région neuve (`regionNeuve`), que la zone Logique liste ; l'élément neuf sélectionné, et changer
   * d'outil abandonne l'esquisse. Le plan d'un lieu ouvert (`lieu/plan` de l'inspecteur),
   * ceux de ce plan (`OUTILS_DU_PLAN_DU_LIEU`) : `outil/select`, l'appui sur un point d'intérêt le désigne et son glissé
   * le déplace (`deplacerPoi`, borné, un cran pour le glissé) ; `outil/epingler`, l'appui sur le fond pose un point
   * d'intérêt neuf au point (`poiNeuf`), menant à la première scène du projet dont il prend le nom, désigné
   */
  'editeur.outils': Choix[];
  /**
   * les options de l'outil actif : la taille du pinceau, le rectangle du terrain, chaque terrain en liste, chaque
   * hauteur de `HAUTEURS` ; au crénelage, en liste, chaque apparence à parapet (`apparencesCrenelables`) : l'appui
   * sur une arête y pose une façade couronnée de l'apparence choisie, par le geste façade de l'architecture ; la gomme,
   * qui efface la chose de sa case, n'en a aucune, ni le départ ni l'entrée ; au décor, chaque décor du catalogue
   * (`props`) en liste ; au personnage, chaque fiche du bestiaire qui a des Blessures, les profils standard en tête
   * (`fichesDePersonnage`), en liste ; à l'emplacement de
   * siège, chaque engin (`siegeEngines`) en liste ; au navire, chaque type de navire à ponts (`typesDeNavire`) en
   * liste, refusé comme l'outil, et son cap parmi les quatre cardinaux (`CAPS_DES_PONTS`) : l'appui pose le navire
   * choisi à ce cap, sur la case appuyée et la couche éditée, et le sélectionne (`poserUnNavire`) ; aux murs, la
   * sorte d'arête posée, cloison, porte ou l'une des deux diagonales, et, pour une cloison ou une porte, son matériau
   * en liste, « Par défaut » ou chaque structure qu'elle peut porter (`structuresDeLArete`) ; à la volée, l'étage
   * qu'elle rejoint, chaque couche de la vue, son tracé en cases, ses cotes quand son plan tient (`planDeLaVolee`,
   * `planStairFlight`), sinon, une case tracée, la raison du plan en
   * clair, « Poser la volée », refusé avec la raison du plan, et « Effacer le tracé », refusé sans case ; la retenue
   * pressée ; à l'architecture, le corps actif parmi ceux de la scène (`corpsActif` : celui de la sélection, sinon le
   * premier ; `{ geste: 'corps', id }` le sélectionne et édite la couche de son premier étage), l'action du clic
   * (`ACTIONS_D_ARCHITECTURE`), sélectionner dans le corps actif, poser une façade sur l'arête appuyée ou tirer au
   * rectangle une exclusion de toiture du corps actif sur la couche éditée, ces deux-là refusées sans corps et suivies
   * du retour à la sélection, et chaque ouvrage à bâtir (`OUVRAGES`, `{ geste: 'batir', ouvrage }`) : un corps ou une
   * partie de l'étage de la couche éditée sur la dernière case appuyée, l'étage au-dessus du corps actif, qui devient
   * la couche éditée, une masse de toiture sur la dernière case appuyée, chacun refusé avec sa raison
   * (`refusDOuvrage` : sans corps, sans étage du corps sur la couche, sans case appuyée sur la couche) et sélectionné
   * une fois bâti ; à la zone, la sorte de zone que le rectangle tiré pose, pièce, déclencheur, repos, piège ou zone
   * jouable (`validerRectangle`) ; à la zone jouable, le rectangle posé, plafonné à la grille (`setZoneJouable`), puis
   * « Toute la carte », pressé sans zone, qui la retire : `{ geste: 'scene', patch: { zoneJouable: null } }` ; à
   * l'emprise d'une zone d'effet, armée de son inspecteur, ajouter ou retirer les cases que le pinceau couvre
   * (`paintEffectZone`), et la terminer ; à un outil du décor de la carte (`OUTILS_DU_DECOR`), chaque motif qu'il pose
   * (`MOTIFS_DES_OUTILS`) en liste, le sien pressé
   */
  'editeur.options': (Choix | Ligne | Bouton)[];
  /**
   * un choix des couches de la vue de la scène, celles que posent les ponts de ses navires comprises (`vueDeLaScene`),
   * l'éditée pressée ; ajouter une couche au-dessus de la plus haute ; retirer la couche éditée, refusé au rez et sur
   * une couche que seuls les ponts d'un navire posent
   */
  'editeur.couches': (Choix | Bouton)[];
  /**
   * annuler, rétablir, refusés sans cran : chaque cran est le projet édité et sa scène montrée, qu'annuler ou rétablir
   * rend, à l'outil de sélection et sur la couche 0 quand elle change ; changer de scène ne vide pas l'historique
   */
  'editeur.historique': Bouton[];
  /**
   * copier l'entité sélectionnée et la dupliquer sur la case libre la plus proche de sa couche, en préférant la voisine
   * au sud-est si elle est libre. Ces gestes exigent une sélection et la duplication est sans effet faute de place.
   * Coller la copie sur la dernière case appuyée, sur la couche éditée, exige une copie et une case de cette couche.
   */
  'editeur.presse': Bouton[];
  /**
   * enregistrer, refusé hors du dépôt, pendant un enregistrement en cours, et sur les scènes que le dépôt porte déjà ;
   * chaque document que le menu ouvre, `document/<document>` (`DOCUMENTS_DU_MENU`), l'ouvert pressé,
   * `{ geste: 'document', document }` ;
   * « Tester la scène », `{ geste: 'tester' }`, refusé si l'hôte ne sert pas l'essai (`SessionDEdition.tester`).
   * Le pont soumet le projet à jour à `essaiDeLaScene`, qui rend sa raison de refus ou le lancement du projet
   * (`essai: true`) avec la scène éditée à l'entrée,
   * les autres scènes, sa carte et son narratif, joué par le groupe vitrine (`groupeVitrine`), qu'ouvre `demarrer {
   * essai: true }` ; la session reste telle quelle
   */
  'editeur.fichier': Bouton[];
  /**
   * la dernière case appuyée : sa couche, son terrain, sa hauteur, lus sur la vue ; puis
   * l'arête sélectionnée : sa case, son côté, sa couche, porte, fenêtre ou mur, et son matériau ; ou l'entité
   * sélectionnée, sa sorte, son nom (`nomDEntite`, sinon sa sorte), sa case et sa couche ; ou l'entrée sélectionnée,
   * son nom, sa case et sa couche ; ou la zone, la partie ou la masse de toiture sélectionnée, sa sorte, son nom, son
   * rectangle et sa couche
   */
  'editeur.pointee': Ligne[];
  /**
   * la logique du document ouvert : pour chaque sorte de porteur qui s'y liste (`FORMULAIRES`, `logique`) et vit
   * dans ce document (le déclencheur, le dialogue, la rencontre de la scène ; le lieu, la route, la pose, la zone et le
   * tracé du décor de la carte du monde ; une entrée de chaque registre créable du narratif, sous la clé du registre (`RegistreCreable`), et l'écart,
   * `ecart`), la ligne `logique/<sorte>` qui compte ses porteurs, puis,
   * s'il en a, chacun en liste par son identifiant (l'entrée de fiche d'un écart), pressé s'il est sélectionné, qui joue
   * `{ geste: 'selectionner', porteur: { sorte, id } }` ; puis, quand sa sorte se crée (`creer`,
   * `ECRITURES_DES_PORTEURS`), « Ajouter », `{ geste: 'ajouter', sorte }`, qui pose un porteur neuf et le sélectionne
   * (le dialogue : `addDialogue` ; la rencontre : `addEncounter` ; le lieu, au centre de la carte : `ajouterLieu` ;
   * l'entrée du narratif, le corps neuf de son registre sous un identifiant frais : `ajouteEntree`), refusé avec sa
   * raison (`refusDeCreer` : l'indice sans affaire) ; de la sorte qui se crée avec un identifiant offert (`avecs`), à
   * la place, la liste `logique/<sorte>/ajouter` de ses identifiants offerts, absente sans eux, chacun le bouton
   * `logique/<sorte>/ajouter/<identifiant>`, `{ geste: 'ajouter', sorte, avec }` : de la route, « Relier à <lieu> »,
   * chaque lieu que le lieu sélectionné rejoint par une route neuve (`lierLieux`) ; de l'écart, « Écarter <entrée> »,
   * chaque entrée des fiches commitées qu'aucun écart n'écarte
   */
  'editeur.logique': (Choix | Ligne | Bouton)[];
  /**
   * l'inspecteur de la sélection ; sans elle, celui de la scène : le formulaire qui la nomme, celui qui change son
   * identifiant, celui qui la décrit, une réglette par bord, ouest, est, nord et sud, qui y ajoute ou retire une colonne
   * ou une rangée de cases (au moins 5, `resizeGrid`, la scène suivant son bord ouest ou nord par `decalage`), les
   * entrées de fiche qu'elle couvre comme celles d'une zone, de même ses groupes de lieu parmi ceux du schéma
   * (`groupesDuLieu`), son ambiance (`AMBIANCES`), son échelle en mètres par case à la réglette (au moins 1), sa
   * lumière ambiante en liste, automatique ou l'une de `lightLevels`, son nord à la réglette au pas de 15° ou vers le
   * haut du plan, son environnement (`ENVIRONNEMENTS`), son temps (`weather.json › conditions`) et sa visibilité
   * (`sea-weather.json › visibilites`) en liste, chacun non spécifié ou l'un des siens, son Intégrité en liste, sans ou
   * l'un des paliers des règles qui en ont (`regles.json › integrite`), sa musique d'ambiance et de
   * combat en liste, chacune automatique, silence ou l'une du catalogue
   * (`allMusicDefs`), le formulaire tiré du schéma de son porteur singulier (`{ sorte: 'scene', id }`), son message de
   * départ (`startMessage`), son texte en `saisieMultiligne`, vidé le retirant avec sa provenance, puis son état
   * magique (`magie`), retiré avec son dernier champ, la matière de chaque partie de relief (`PARTS_RELIEF`) en liste parmi `matieresDe('relief')`,
   * sa toiture par défaut, couverture en liste, pente et comble à la réglette, son repos sur place, ses lieux et sa
   * qualité (`QUALITES_DE_REPOS`), et, quand la scène offre l'auberge (`couchagesDeLaScene`),
   * `scene/repos/couchage/<couchage>/retirer` par couchage qu'elle vend puis `scene/repos/couchage/ajouter`, en liste,
   * `scene/repos/couchage/ajouter/<couchage>` par couchage qu'elle ne vend pas (`boutonsDesCouchages`), et, dès qu'elle déclare ses
   * couchages, auberge ou non, `scene/repos/couchages/retirer`, qui les retire, ceux du catalogue revenant,
   * ses drapeaux de départ, chacun pressé s'il est vrai, que sa pression bascule, puis en liste, à
   * retirer, et le formulaire qui en ajoute un, vrai, puis ses ancres de bataille : de chacune sa Scène de Round en
   * liste (`ciblesDAncreDeBataille`), sa case, la poser à la case pointée, refusé sans case pointée, la retirer, puis
   * en liste chaque Scène de Round à ancrer.
   *
   * Chaque bouton joue `{ geste: 'scene', patch }` (`PatchDeScene`), `patch` portant `scalaires` (`desc`, `ambiance`,
   * `weather`, `couvre`, `groups`, `metresPerTile`, `deplacement`, `ambientLight`, `environment`, `null` retirant le champ),
   * `dimensions` (`{ w, h, decalage? }`), `nord` (`null` : vers le haut du plan), `relief`, `toiture`,
   * `repos` (`lieux`, `qualite`, `couchage` : `{ ajouter }` ou `{ retirer }`, `couchages: null`), `drapeaux`
   * (`null` retirant le drapeau), `musique` (`{ piste, id }`, `id` `null` : silence, absent : automatique) ou `stations` (`{ ajouter }`, `{ rang, sceneId?, pos? }`
   * ou `{ retirer }`, refusé à un rang absent). `zoneJouable: null` (option de l'outil zone jouable) retire la zone jouable.
   *
   * D'une entité : le formulaire qui la nomme, prérempli de son nom d'auteur ; le type d'un décor ou la fiche d'un
   * personnage du bestiaire, en liste ; son cap parmi ceux que son type admet (`capsOfferts` : les cardinaux d'un
   * décor volumique ou d'un navire à ponts) ; sa couche ;
   *
   * d'un décor, sa lumière, allumée ou éteinte, son rayon à la réglette (−/+, au pas de 1 m, refusé sous 1 m) et son
   * ton en liste, celui du type ou chaque ton de `lightTones`, puis, si son type porte des places (`seatSlotsOf`), son
   * assise et chaque place en liste, tenue par personne, par un personnage de la scène ou par un emplacement du groupe
   * (`labelEmplacement`), chaque occupant refusé avec la raison d'`assoirALaPlace` ; pour chacune de ses actions
   * authorées, le formulaire qui change son identifiant, `{ type: 'identifier', args: [action, id] }`, l'action
   * désignée par son identifiant en vigueur, refusé vide ou déjà porté par une autre action du décor
   * (`offresRenommees`) ; puis le formulaire tiré du schéma de son type, ses actions (`usable.actions`), chacune
   * neuve sous le premier identifiant libre (`actionNeuve`), écrite champ par champ, son identifiant excepté ;
   *
   * d'un emplacement de siège, l'engin de son poste en liste, son arc, omni ou l'un des quatre, ses servants parmi les
   * personnages de la scène et, parmi eux, le chef de pièce ; d'un emplacement ou d'une coque, son équipage exposé ;
   *
   * d'un personnage, son inventaire d'auteur (`inventaire`, chaque objet du projet par son id, vrai s'il est
   * porté) : chaque objet sur sa ligne `inventaire/<id>`, nommé du catalogue, « Porté » pour un objet qui se porte
   * (`seMetEnUsage`), pressé s'il l'est, que sa pression bascule en ôtant les pièces qu'il chevauche (`inventaireApres`,
   * `equipConflicts`), et « Retirer », ou une ligne qui dit qu'il n'en a aucun, puis, en liste, chaque objet du
   * catalogue et du narratif (`objetsInstanciablesDuProjet`) qu'il n'a pas, à ajouter, non porté ;
   *
   * d'un personnage d'une fiche du bestiaire sans profil d'auteur ni préréglage, son parcours de carrière
   * (EDO 11 l.17-21, `porterAuParcours`) : chaque carrière portée, la dernière l'actuelle, ses Niveaux en boutons
   * `carriere/<carrière>/niveau/<n>`, l'atteint pressé, et « Retirer », la carrière actuelle retirée avec ses dotations
   * choisies ; pour chaque Niveau atteint, en liste, chaque Talent qu'il offre (`talentsDuParcours` : ses emplacements,
   * et ce qu'ajoute un Talent désigné à un Niveau antérieur), pressé s'il est désigné ; chaque emplacement de
   * Compétence « Au choix » des Niveaux atteints, en liste, « Tiré » ou chaque Compétence qu'il admet et qu'un autre
   * emplacement ne tient pas (`prisParLesAutres`) ; en liste, chaque carrière qu'il ne porte pas, à ajouter à son premier Niveau
   * comme l'actuelle, les dotations choisies retirées, refusé avec la raison s'il porte une tenue d'auteur ; chaque
   * dotation au choix des Niveaux atteints de la carrière actuelle (`dotationsDuPnj`, `emplacementsDeDotation`), d'id
   * `carriere/dotation/<adresse>`, « Tiré » ou chacune de ses valeurs (`valeursDeLEmplacement`), la branche choisie
   * suivie de ses propres choix ;
   *
   * d'un personnage porteur d'une fiche, son entité de son schéma (`ficheEditee`), son profil porté
   * (`ficheDuCombattant`) : d'un PNJ de carrière, le Niveau atteint et son Statut, puis ses Caractéristiques et ses
   * Blessures, ses Compétences, ses Talents et ses possessions, chacun sur sa ligne `profil/<clé>`, puis ses mentions,
   * une ligne `profil/mentions/<nature>` par nature ;
   *
   * d'un personnage qui a une fiche, ses sorts (#3715), lus sur elle : ceux que son profil imprime, sur la ligne
   * `sorts/imprimes` ; sinon, s'il a une liste qu'ouvrent ses Talents ou Traits de lanceur (`listesDeSorts`), ses sorts
   * au combat, choisis et tirés (`sortsDuPnj`), sur la ligne `sorts/connus`, les sorts choisis s'écrivant au formulaire
   * tiré du schéma ;
   *
   * puis chaque rencontre de la scène, enrôlé, ennemi ou allié, et piloté par l'IA s'il est allié, et l'enrôler dans
   * une rencontre neuve ;
   *
   * le formulaire qui en pose une troupe, `{ type: 'troupe', args: [nombre] }`, sa saisie `saisieNombre` de 2 à 30
   * copies (`BORNES_DE_LA_TROUPE`) ;
   *
   * d'un personnage encore, `tirage/tirer/<générateur>` pour chaque générateur du catalogue à sortie « PNJ », suivi, s'il a
   * des étapes à rangées imposables, du formulaire `tirage/imposer/<générateur>` ; s'il porte un tirage, `tirage/figer`, et,
   * si son générateur est au catalogue et que chaque étape qu'il tire a son dé, par étape tirée sa rangée sur la ligne
   * `tirage/etape/<étape>`, suivie de `tirage/etape/<étape>/relancer` ;
   *
   * de toute entité, les entrées de fiche qu'elle couvre, comme celles d'une zone, sous `entite/couvre` ;
   *
   * d'un personnage, le formulaire tiré du schéma de son type (`formulaireDe('entite', …)`), comme celui d'une zone
   * d'effet, dans sa scène et le narratif du projet (`cadreDeLaSession`) : son preset (`presetId`) s'il en porte un ou si le narratif en déclare ;
   * son dialogue (`dialogueId`) s'il en porte un ou si sa scène en déclare ; de son
   * rôle au combat (`combat`) ses options, ses Compétences, le tirage de ses Caractéristiques, son embuscade et, s'il en
   * porte ou si sa fiche ouvre une liste de sorts sans imprimer les siens, ses sorts choisis (`combat.spells`) ; son
   * profil personnalisé (`statblock`), champ par champ ; puis sa contrepartie d'amateur des arts (`amateur`), son
   * marchand (`merchant`), son jeu de taverne (`tavernGame`), sa veille des malades (`veilleLesMalades`), son
   * importance (`important`), son apparence (`appearance`), sans tenue pour un PNJ de carrière, ses couleurs par
   * emplacement de palette, son animation (`anim`) et, d'une coque, son véhicule (`vehicule`), ses Améliorations
   * (`upgrades`), ses postes (`postes`) et, d'un aéronef ou d'un véhicule qui plonge, son altitude (`altitude`), et, d'un membre d'équipage, sa station (`station`),
   * au contexte de sa fiche (`choixDuChamp`) : un preset, chacun de ceux que le narratif déclare, par son nom (toute référence narrative
   * offre les entrées du registre qu'elle désigne, `entreesNarratives`) ; un dialogue, chacun de ceux que sa scène
   * déclare (`dialoguesDeLaScene`) ; un poste neuf ou la pièce d'un poste, chaque engin de siège (`siegeEngines`), un
   * servant, chaque personnage de la scène sans coque hors des autres servants de la coque, une munition du coffre,
   * chacune que charge sa pièce (`chargeLArme`), sa munition choisie, chacune de son coffre ; le profil absent, « Ajouter » choisit un profil
   * neuf au nom du personnage (`emptyStatblock`) ou la copie de sa créature du Bestiaire (`statblockDeLaCreature`) ;
   * l'identifiant d'une option offre tous les Traits (LDB 76 l.11), les Facultatifs de la fiche puis les Traits standard
   * en tête (LDB 76 l.35), et une option, le Trait ou une note « swap » de la fiche posée entière, que le formulaire
   * édite ensuite ; un sort choisi, chaque sort d'une liste qu'ouvre sa fiche hors des autres choisis, refusé avec sa
   * raison au-delà d'un quota du livre (`refusDesSortsChoisis`) ; l'apparence de ses objets, chacune de ses armes qui
   * admet une autre apparence que sa forme, enrôlé s'il est membre d'une rencontre, puis l'une de ces apparences ; la
   * supprimer.
   *
   * Chaque bouton joue `{ geste: 'entite', patch }`, `patch` portant `ref`, `facing`, `z`, `light` (`null` l'éteint),
   * `assise`, `objet` (l'intention sur un objet de l'inventaire, `{ porter }`, `{ retirer }` ou `{ ajouter }`,
   * appliquée par `inventaireApres`, `src/engine/items.ts`, l'inventaire vidé retiré), `parcours` (le parcours entier,
   * `parcoursRetouche`, sans carrière le retirant), `crewIds` ou `couvre` (`null` : aucune) ; ou, du formulaire tiré du schéma, `{ geste: 'valeur', porteur:
   * { sorte: 'entite', id }, chemin, valeur? }` ; `{ geste: 'place', place, occupant }` (`occupant` nul libère la
   * place) ; `{ geste: 'poste', patch }`, `patch` portant `engin`, `arc` (`null` : omni) ou `servants`, le chef en
   * tête ; ou `{ geste: 'membre', patch: { rencontre, enrole?, camp?, ia? } }`, `rencontre` nulle pour une rencontre
   * neuve.
   *
   * D'une entrée : le formulaire qui la renomme, sa couche (`{ geste: 'entree', z }`), la supprimer.
   *
   * D'un dialogue : le formulaire qui le renomme, de son identifiant (`renameDialogue`) ; pour chacun de ses nœuds, la
   * ligne `dialogue/noeud/<id>`, « ▶ » devant le nœud de départ, son identifiant, l'extrait de sa réplique et les nœuds
   * où mènent ses réponses (« → n2, n3 »), puis le formulaire qui change son identifiant, `{ type: 'identifier', args:
   * [noeud, id] }`, refusé vide ou déjà porté par un autre nœud, et, de chacune de ses réponses, le formulaire
   * `identifier/choix/<noeud>/<reponse>` qui change son identifiant, `{ type: 'identifier', args: [noeud, reponse, id] }`,
   * refusé vide ou déjà porté par une autre réponse du nœud, chaque refus dit (`elementDuDialogueRenomme`,
   * `refusDuRenommage`) ; le formulaire tiré du schéma
   * (`formulaireDe('dialogue', …)`) de son nœud de départ, de ses nœuds, chacun sous la ligne qui porte son identifiant,
   * et des entrées qu'il couvre ; le supprimer, `{ geste: 'supprimer' }`, refusé avec sa raison tant qu'une référence le
   * désigne (`refusDeRetrait`, `removeDialogue`).
   *
   * D'une rencontre : le formulaire qui la renomme, de son identifiant (`renameEncounter`), propagé à l'embuscade de
   * chaque route de la carte du monde qui la lance (`rencontreRenommee`) ; la ligne `rencontre/membres`
   * qui compte ses membres, enrôlés à l'inspecteur du personnage (`{ geste: 'membre' }`), puis, pour chacun, la ligne
   * `rencontre/membre/<entité>`, le nom de son entité, son côté et s'il est une monture ; le formulaire tiré du schéma
   * (`formulaireDe('rencontre', …)`) de ses circonstances, de sa fin (la cible d'un objectif `woundsThreshold` parmi
   * ses membres), des entrées qu'elle couvre, et de chaque membre sa monture et celle qu'il chevauche, parmi les
   * montures, la liste des membres sans « Retirer », « Monter » ni « Ajouter » ; la supprimer, refusé avec sa raison
   * comme un dialogue, ou tant qu'une embuscade de route la lance, la route dite (`removeEncounter`, `embuscadesDeLaRencontre`).
   *
   * La carte du monde ouverte, sans sélection : `identifier`, le formulaire qui change son identifiant, refusé comme
   * celui d'une scène ; le formulaire tiré du schéma de son porteur singulier (`{ sorte: 'carte',
   * id }`), puis celui des réglages du projet (`{ sorte: 'projet', id: 'projet' }`), ses axes actifs parmi ceux du
   * catalogue, absents valant le socle, puis `carte/retirer`, « Retirer du projet », `{ geste: 'supprimer' }`, qui retire
   * la carte du projet sur un cran et rouvre la scène. D'un lieu : `lieu/plan`, « Plan du lieu », pressé quand son plan
   * est ouvert, qui l'ouvre ou le ferme (`{ geste: 'planDuLieu', lieu }`, `lieu` nul pour le fermer) ; le plan ouvert
   * est celui du lieu sélectionné, que « Annuler » et « Rétablir » gardent tant qu'il est au cran rendu, et sélectionner
   * autre chose le ferme ; son plan ouvert,
   * `lieu/poi/retirer`, « Retirer le point d'intérêt » désigné au plan, refusé sans lui (`{ geste: 'retirerPoi' }`) ;
   * la cible du point désigné, `lieu/poi/cible`, en liste, `lieu/poi/cible/scene/<id>` ou
   * `lieu/poi/cible/service/<id>`, la courante pressée (`{ geste: 'ciblerPoi', cible }`) ;
   * `lieu/etablissements`, le compte de ses établissements ; de chacun, `lieu/etablissement/<id>`, son nom et son
   * type, et `lieu/etablissement/<id>/retirer`, refusé tant qu'un point d'intérêt le vise (`{ geste: 'supprimer',
   * element }`), et, d'un établissement d'hébergement, `lieu/etablissement/<id>/couchage/<couchage>/retirer` par
   * couchage qu'il vend (`{ geste: 'retirerCouchage', etablissement, couchage }`) puis
   * `lieu/etablissement/<id>/couchage/ajouter`, en liste, `lieu/etablissement/<id>/couchage/ajouter/<couchage>` par
   * couchage qu'il ne vend pas (`{ geste: 'ajouterCouchage', etablissement, couchage }`,
   * `couchagesDeLEtablissement`) ; de chacun encore, sous `lieu/etablissement/<id>/tirage`, les éléments du tirage
   * d'un personnage, pour chaque générateur à sortie « Établissement » de sa sorte ; `lieu/etablissement/ajouter`, en
   * liste, `lieu/etablissement/ajouter/<type>` par type du catalogue
   * (`{ geste: 'ajouterEtablissement', kind }`) ;
   * son formulaire tiré du schéma, sa position et la position de ses points d'intérêt exceptées, qui se glissent au
   * plan, ses établissements par leur nom et leur repos ; le supprimer, ses routes avec lui.
   * D'une route : son sens, `route/sens/deux` ou `route/sens/<lieu>`, le courant pressé,
   * chacun refusé quand une autre route de la paire l'offre déjà, `{ geste: 'sens', depuis }` (`depuis` nul : les deux
   * sens, `orienterRoute`) ; son formulaire tiré du schéma ; la supprimer.
   *
   * Le narratif ouvert, sans sélection : le formulaire tiré du schéma de son porteur singulier (`{ sorte: 'narratif',
   * id: 'narratif' }`), son ouverture. D'une entrée d'un registre créable du narratif : le formulaire qui
   * la renomme, de son identifiant ; d'un état, sa forme, `etat/forme/<forme>` pour chacune de `FORMES_D_ETAT`, la
   * courante pressée, `{ geste: 'forme', kind }`, qui pose la forme neuve (`formeNeuve`), refusé avec sa raison tant
   * qu'une référence le désigne ou qu'il porte une identité (`refusDeForme`) ; d'un indice, pour chacun de ses stades,
   * d'un état énuméré, pour chacune de ses valeurs, et d'un état héros, pour chacun des repères de son identité
   * (`SOUS_ENTREES`), le formulaire `identifier/<stade|etape|valeur|repere>/<id>` qui change son identifiant, `{ type:
   * 'identifier', args: [element, id] }`, propagé au projet et, d'un repère, à chaque ligne de l'identité, et
   * `<stade|valeur|repere>/<id>/supprimer`, `{ geste: 'supprimer', element }`, refusé avec sa raison (la dernière
   * sous-entrée, une sous-entrée qu'une référence désigne, un repère dont une valeur est saisie) ; le formulaire
   * tiré du schéma de chacun de ses champs, son identifiant excepté, les champs de ses sous-entrées par rang, sans
   * l'identifiant ni le raccourcissement de leur liste, la sous-entrée neuve, d'identifiant frais, ajoutée au rang neuf
   * de sa liste (ses renvois, parmi les autres indices ; l'identité neuve d'un état héros, puis ses ancres, le fragment de
   * ses repères, et de chaque ligne, son espèce, son sexe et ses valeurs sans leur repère ; chaque ligne neuve, d'une
   * espèce et d'un sexe libres ; l'apparence des objets d'un PNJ, parmi les armes de son profil), chaque écriture
   * réécrite par la règle de son registre (le stade couplé à son document, l'identité couverte) ; de ses retraits
   * déclarés (l'identité d'un état héros, chacune de ses lignes), `valeur/<chemin>/retirer`, qui le retire entier ;
   * la supprimer, refusé avec sa raison tant qu'une référence la désigne (`refusDeRetrait`, `retireDuProjet`). D'un
   * écart : le formulaire qui change son entrée, son champ `nommer/nom` au choix parmi la sienne et les entrées libres ;
   * son motif ; le supprimer.
   *
   * D'une zone : la poignée qui la redimensionne ; d'un déclencheur, le formulaire qui le renomme ; d'une zone d'effet,
   * le formulaire qui la nomme et celui qui change son identifiant, sa nature (non déclarée, intérieur ou extérieur),
   * sa forme (rectangle ou disque), son emprise au pinceau et l'aire rendue entière, refusée sans découpe, si elle
   * coupe la ligne de vue, si elle barre le passage à tous ; sa couche ; d'un déclencheur, s'il ne joue qu'une fois ;
   * d'un déclencheur ou d'une zone d'effet, les entrées de fiche qu'il couvre (`couvre`), chacune sur sa ligne, son
   * texte coupé au mot, puis en liste, à retirer, ou une ligne qui dit qu'il n'en couvre aucune, puis, en liste, chaque
   * entrée des fiches que l'hôte sert qu'il ne couvre pas (`SessionDEdition.entreesDeFiche`), à couvrir ;
   *
   * d'une zone d'effet encore, le formulaire tiré du schéma de son Test de traversée (`crossTest`), de ses effets à
   * la traversée (`onCross`), du sens où elle les joue (`franchit`), à chaque Round (`perRound`), de qui elle concerne (`qui`)
   * et, quand elle barre le passage, du sens où elle le fait (`barriere.deuxSens`), du Test qui la franchit et de ce que
   * joue sa réussite (`barriere.test`, `barriere.reussite`), d'un déclencheur, celui de sa condition d'entrée (`when`)
   * et de son flux (`flow`), chaque élément d'id `valeur/<chemin>`, un élément de liste sous le rang de son chemin : un objet
   * présent, sa ligne titre, ses champs, puis « Retirer » si son absence est admise ; absent, « Ajouter », qui pose sa
   * valeur neuve (ses seuls champs requis), ou le choix de l'objet parmi ceux que son contexte pose, absent s'il n'en
   * pose aucun ;
   *
   * une union dont chaque variante est nommée (`unionDuNoeud`, `src/noyau/codex/editFields.ts` : une Condition, une op,
   * toute union discriminée, ou qui se lit à la présence de son discriminant, ou sans discriminant, à la forme de ses
   * branches, comme une formule, son nombre et chacune de ses formes), le choix de sa variante, d'id `valeur/<chemin>/<discriminant>`
   * (`valeur/<chemin>/forme` sans discriminant), chaque variante posant sa valeur neuve (`variantesAChoisir`,
   * `src/noyau/valeursNeuves.ts` : `recast` pour une Condition, qui enveloppe la courante sous ET, OU, NON ; `newOp`
   * pour une op), la courante pressée, précédées de « Aucune » si son absence est admise, puis les champs de la
   * variante courante, sans son discriminant, ou le choix de sa propre union sous le même chemin ;
   *
   * d'une variante hors objet, la saisie de sa valeur (le nombre d'une formule, au pas de 1 s'il est entier) ; un objet
   * d'une union sans variantes nommées, sa ligne titre et les champs de la branche qu'il dessine (`formeAuPoint`) ;
   *
   * une liste présente, sa ligne titre, puis chaque élément, ses éléments, « Retirer » (`{ geste: 'valeur' }` sans
   * valeur à son rang) et, hors du premier, « Monter » (`{ geste: 'monter' }` à son rang, qui le passe avant le
   * précédent), enfin « Ajouter », qui pose un élément neuf au rang neuf, ou, d'un élément à choix, le choix de
   * l'élément parmi ceux que son contexte y pose, chacun de ces boutons n'écrivant que l'élément à son rang, et
   * absente, « Ajouter » seul ; une liste que son porteur n'écrit pas entière, sa ligne titre et les éléments de
   * chaque élément seuls, puis `valeur/<chemin>/ajouter`, l'élément neuf que son contexte pose au rang neuf, écrit à ce
   * rang, de plusieurs leur liste, chacun `valeur/<chemin>/ajouter/<k>` ; l'élément d'une liste à clé, la clé à son
   * libellé ;
   *
   * un choix, une énumération, un booléen, un littéral ou une référence au catalogue de son type, sa sous-liste
   * comprise, chaque option jouée d'un bouton, en liste au-delà de `CHOIX_EN_BOUTONS`, et en liste quel que soit son
   * compte le choix d'une référence, au catalogue ou locale (`designeDesEntrees`), précédées de « Aucune » si son
   * absence est admise ;
   *
   * un nombre, un texte, ou du JSON pour une union sans variantes nommées, un dictionnaire ou tout autre nœud, un
   * formulaire de verbe `valeur`, ses deux saisies posées (`fixe`) le porteur et le chemin, puis sa saisie
   * (`saisieNombre`, au pas de 1 s'il est entier, `saisieTexte`, `saisieJson`), un texte ou un JSON laissé vide
   * retirant le champ, et « Retirer » pour un nombre présent dont l'absence est admise ;
   *
   * d'une zone de repos, chacun de ses lieux (auberge, chez soi, camper) et sa qualité (`QUALITES_DE_REPOS`) ; la supprimer, un
   * déclencheur refusé avec sa raison comme un dialogue.
   *
   * Chaque bouton joue `{ geste: 'zone', patch }` (`patchZone`, `src/noyau/sceneEdit.ts`), `patch` portant `z`, `once`,
   * `lieux`, `qualite`, `presentation` (`null` : non déclarée), `forme`, `pleine`, `blocksLoS`, `barriere` ou `couvre`
   * (`null` : aucune), ou, du formulaire tiré du schéma, `{ geste: 'valeur', porteur, chemin, valeur? }`.
   *
   * D'un corps : le formulaire qui le nomme, son type de bâtiment en liste, sans type ou chaque type de
   * `buildingsMeta`, son nombre d'étages ; sa toiture : celle qui s'applique (`toitureEffective`), puis son profil en
   * liste, qui suit la portée ou l'un de `PROFILS_DE_TOIT`, le côté d'égout bas d'un appentis, à déclarer ou l'un de
   * `COTES_D_EGOUT`, sa pente (au pas de 5°, entre `PENTE_TOIT_DEG`) et son comble (au pas d'un étage, au moins un) à la
   * réglette, chacun avec « Suit », et sa couverture en liste, qui suit ou l'une de `matieresCouvrantes` ; chacune de
   * ses exclusions de toiture, à retirer ;
   *
   * d'un étage : sa couche, les pièces de sa couche qu'il révèle, chacune pressée si elle l'est ;
   *
   * d'une façade : son apparence en liste (`FACADE_APPEARANCE_IDS`), son étage parmi ceux du corps, chacune de ses
   * ouvertures (sa sorte en liste, `SORTES_D_OUVERTURE` ; sa position et sa largeur le long de l'arête à la réglette,
   * au pas de 5 %, entre `BORNES_D_OUVERTURE`, ou le défaut du rendu, `DEFAUTS_D_OUVERTURE` ; son apparence en liste,
   * le défaut ou l'une du catalogue de sa sorte (`apparencesDeLOuverture`) ; la retirer), en ajouter une, refusé sans
   * arête, et les pièces de son étage qu'elle révèle ;
   *
   * d'une partie ou d'une masse de toiture : la poignée qui la redimensionne ; d'une masse, son étage sommet parmi ceux
   * du corps, ses niveaux à la réglette (au moins un), son profil, l'axe de son faîtage (long axe, X ou Y), le côté
   * d'égout bas d'un appentis, sa pente à la réglette et sa couverture ; chacun se supprime, l'étage sauf le dernier du
   * corps.
   *
   * Chaque bouton joue `{ geste: 'architecture', patch }`, `patch` portant `style` (`null` : sans type), `pieces`,
   * `apparence`, `z`, `toiture` (les champs de l'intention de toiture, `null` : suit), `retirerExclusion` (le rang de
   * l'exclusion) ou `masse` (`levels`, `profile`, `pitchDeg`, `material`, `ridge` et `eaveSide`, `null` : le long axe,
   * à déclarer) ; ou `{ geste: 'baie', id, patch }`, `id` nul pour en ajouter une, `patch` nul pour la retirer, sinon
   * portant `sorte`, `position`, `largeur` ou `apparence` (`null` : le défaut).
   *
   * D'une arête : cloison ou porte ; d'une porte, fermée au départ, refusé sur une porte secrète, et secrète, sa
   * difficulté de Perception et sa face découvrable ; d'une cloison, fenêtre, volets clos, franchissable, la hauteur
   * d'allège et la chute suspendue, chacune à la réglette (−/+, au pas de 0,1 m et de 0,5 m) ; son matériau, son
   * apparence, son escalade, d'une paroi sa difficulté et le talent Grimpeur ; la supprimer.
   *
   * Chaque bouton joue `{ geste: 'arete', patch?, brouillon? }`, `null` retirant un champ ; ce que le schéma exige sans
   * défaut, la difficulté et la face d'une porte secrète, l'allège d'une croisée franchissable, attend au brouillon de
   * la session, dit en alerte, jusqu'à s'écrire entier
   */
  'editeur.inspecteur': (Choix | Ligne | Bouton | Formulaire)[];
  /**
   * la validation de la scène éditée, celles du projet relues avec elle, la carte du monde et le narratif compris
   * (`avertissementsDeLaSession`, `validateScene`) : le compte de ses erreurs et avertissements, ou ce qu'elle contrôle
   * sans défaut ; puis chacun, au plus vingt, en ligne `validation/<rang>`, erreur ou avertissement, suivi de « Y aller »
   * s'il désigne un fautif (`versLaFautive` : un défaut de plan, un ouvrage d'architecture, ou un porteur de formulaire,
   * une entité, un déclencheur, un lieu de la carte, une entrée du narratif), qui joue `{ geste: 'avertissement', rang }`
   * : sa couche éditée, un défaut de plan suivi à l'outil de sélection, sa zone d'effet sélectionnée s'il en vise une,
   * l'ouvrage sélectionné à l'outil d'architecture, le porteur sélectionné à l'outil de sélection, son document ouvert ;
   * puis le nombre des autres
   */
  'editeur.validation': (Ligne | Bouton)[];
  /**
   * le calque de référence du plan ouvert, la couche éditée de la scène ou la carte du monde hors du plan d'un lieu
   * (`emplacementOuvert`) : son plan ; pendant un chargement, la planche à choisir ; sans calque,
   * « Charger une planche… » ; pendant le calage, l'étape à cliquer, un point de l'image ou son nœud, et
   * « Annuler le calage » ; sinon visible, au-dessus ou en dessous, l'opacité à la réglette (−/+, au pas de 10 %),
   * l'échelle de son calage (en pixels par case sur une scène, en part de la largeur de la carte couverte par l'image
   * sur la carte), la rotation que le calage déduit, « Caler par deux points », refusé au
   * calque caché, « Remplacer la planche… » et « Retirer le calque » ; des calques gardés d'un autre format, retirés à
   * l'ouverture, dits en alerte
   */
  'editeur.calque': (Choix | Ligne | Bouton)[];
  /**
   * la carte du monde ouverte (`{ geste: 'document', document: 'carte' }`) : son plan `carte/plan`, un `Plan` dont
   * chaque point est un lieu à sa position exacte (`MapPlace.pos` ÷ `UNITES_DU_PLAN_DE_CARTE`, dans le cadre 0..1),
   * le lieu sélectionné en `alerte`, et chaque trait une route, la sélectionnée en `reussite` ; pendant qu'une route
   * se tire à l'outil Chemin, le point `brouillon/route`, sans nom, au bout du pointeur et le trait `brouillon/route`
   * qui l'y mène depuis son lieu de départ, en `reussite` ; son `cadre`, celui de la carte (`CADRE`) que l'hôte
   * garde à l'échelle uniforme, montré entier (`EMPRISE_ENTIERE`), chaque nom sous son lieu ; son `decor` (`decorDuPlan`) ; pendant qu'un contour ou un
   * tracé s'esquisse à un outil du décor, son `esquisse` (`EsquisseDuPlan`). Les gestes du pointeur sur ce plan
   * (`{ geste: appui | glisse | relache, point }`) portent `point.f`, le point du cadre multiplié par
   * les `unites` du `Plan` (`UNITES_DU_PLAN_DE_CARTE`), et `point.case`, sa partie entière (`PointDeCarte`) ; vide sur
   * un autre document.
   * Le plan d'un lieu ouvert (`{ geste: 'planDuLieu', lieu }`) le remplace et reçoit le pointeur, aux mêmes `unites` :
   * `lieu/plan`, un `Plan` sans trait dont chaque point est un point d'intérêt du lieu à sa position (`PlacePoi.pos` ÷
   * `UNITES_DU_PLAN_DE_CARTE`), le désigné en `alerte`, de `cadre` nul : il remplit sa place
   */
  'editeur.carte': Plan[];
}

/** Ce que l'éditeur repère sur la carte de la couche éditée : une entité (sa sorte, `kind`) ou une entrée, son id, sa
 *  case, son nom, et si elle est sélectionnée. */
export interface RepereDeLEdition {
  sorte: 'prop' | 'personnage' | 'heroStart' | 'entree';
  id: string;
  x: number;
  y: number;
  z: number;
  nom: string;
  choisi: boolean;
}

/** Les sortes de zone de l'éditeur : un déclencheur, une zone de repos, une pièce (`isRoomZone`), toute autre zone
 *  d'effet, une partie ou une masse de toiture d'un corps. */
export type SorteDeZone = 'declencheur' | 'repos' | 'piece' | 'zone' | 'partie' | 'masse';

/** Une zone de la couche éditée sur la carte, ou le défaut de plan suivi depuis la validation : sa sorte, son nom, ses
 *  cases et si elle est sélectionnée. */
export interface ZoneDeLEdition {
  sorte: SorteDeZone | 'defaut';
  nom: string;
  cases: { x: number; y: number; z: number }[];
  choisi: boolean;
}

/** Les cases que le geste en cours trace sur la carte, chacune sur sa couche : le rectangle tiré, ou les cases que le
 *  pinceau a couvertes, que le monde ne montre qu'au relâché, puis le tracé de la volée ; l'arête sélectionnée, sur
 *  la couche éditée ; les repères et les zones de cette couche ; la case de la poignée qui redimensionne la sélection
 *  (`poigneeDeLaSelection`), `null` sans elle. */
export interface SurcoucheDeLEdition {
  cases: { x: number; y: number; z: number }[];
  arete: AreteDessinee | null;
  reperes: RepereDeLEdition[];
  zones: ZoneDeLEdition[];
  poignee: { x: number; y: number; z: number } | null;
  /** Les cases du bord de la zone jouable sur la couche éditée (`contourDeLaZoneJouable`) ; aucune sans elle. */
  zoneJouable: { x: number; y: number; z: number }[];
}

/**
 * Le calque du plan ouvert tel que l'hôte le pose (`calqueAffiche`), par la sorte de ce plan (`sur`) : le chemin de sa
 * planche chez l'hôte (`image`, `cheminDeLaPlanche`), ses quatre coins (`coins`) dans l'ordre haut-gauche, haut-droit,
 * bas-droit, bas-gauche de l'image (`coinsDuCalque`), son opacité de 0 à 1 (`opacite`), et s'il passe au-dessus du plan
 * construit (`dessus`).
 * @contrat Éditeur
 */
export type CalqueAffiche =
  /** sur la couche éditée de la scène, posé sur le monde : ses coins en cases continues, `plan` la hauteur la plus
   *  fréquente des cases de sa couche en mètres (`planDuCalque`) ; planche `calques/<projet>/<scène>/<couche>` */
  | { sur: 'scene'; image: string; coins: { x: number; y: number }[]; plan: number; opacite: number; dessus: boolean }
  /** sur le plan de la carte du monde (`editeur.carte`), posé sur ce plan : ses coins en fractions (0..1) de son cadre,
   *  aux mêmes axes que ses points ; planche `calques/<projet>/carte` */
  | { sur: 'carte'; image: string; coins: { x: number; y: number }[]; opacite: number; dessus: boolean };

/** Les sortes d'arête que pose l'outil murs. */
const PEINTURES: readonly WallPaint[] = ['wall', 'door', 'diagBack', 'diagFwd'];

/** Un bouton qui joue le geste d'édition `edition`. */
const boutonDEdition = (id: string, libelle: string, edition: GesteDEdition, presse = false, refus: string | null = null): Bouton => bouton(id, libelle, { edition }, presse, refus);

/** Les options de la volée de la session `s` : l'étage qu'elle rejoint, son tracé, ses cotes si son plan tient, sinon,
 *  une case tracée, la raison du plan, en clair ; la poser (refusée avec cette raison) et effacer son tracé. */
function optionsDeLaVolee(s: SessionDEdition, toZ: number): (Choix | Ligne | Bouton)[] {
  const plan = planDeLaVolee(s)!;
  const etages = couchesDeLaVue(s)
    .map((z) => boutonDEdition(`etage/${z}`, t('ecran.editeur.couche', { z }), { geste: 'outil', outil: { mode: 'escalier', toZ: z } }, toZ === z));
  const arrondi = (m: number) => Math.round(m * 100) / 100;
  return [
    choix('etages', t('ecran.editeur.volee.etage'), etages),
    ligne('trace', t('ecran.editeur.volee.trace', { n: s.volee.length, s: pluriel(s.volee.length) })),
    ...(plan.ok ? [ligne('plan', t('ecran.editeur.volee.cotes', { de: arrondi(plan.from), a: arrondi(plan.to), cotes: plan.steps.map((p) => arrondi(p.height)).join(' · ') }))]
      : s.volee.length ? [ligne('plan', plan.reason)] : []),
    boutonDEdition('volee/poser', t('ecran.editeur.volee.poser'), { geste: 'poserVolee' }, false, plan.ok ? null : plan.reason),
    boutonDEdition('volee/effacer', t('ecran.editeur.volee.effacer'), { geste: 'effacerVolee' }, false, s.volee.length ? null : t('ecran.editeur.volee.vide')),
  ];
}

/** Les options de la zone jouable de `scene` : son rectangle, s'il est posé, et le bouton qui la retire (« Toute la
 *  carte », `PatchDeScene.zoneJouable`), pressé quand toute la carte se joue ; puis la lisière semée au-delà
 *  (`PatchDeScene.lisiere`) : aucune, ou chacune du catalogue. MyEdO/game#6459 */
function optionsDeLaZoneJouable(scene: Scene, cat: Catalogue): (Choix | Ligne | Bouton)[] {
  const zone = scene.zoneJouable;
  return [
    ...(zone ? [ligne('zone/jouable', t('ecran.editeur.zone.jouable.rect', { ...zone }))] : []),
    boutonDEdition('zone/jouable/toute', t('ecran.editeur.zone.jouable.toute'), { geste: 'scene', patch: { zoneJouable: null } }, !zone),
    choix('lisiere', t('ecran.editeur.lisiere'), [
      boutonDEdition('lisiere/aucune', t('ecran.editeur.lisiere.aucune'), { geste: 'scene', patch: { lisiere: null } }, !scene.lisiere),
      ...collectionDuCatalogue('lisieres', cat).map((l) => boutonDEdition(`lisiere/${l.id}`, libelleDAuteur(l, cat), { geste: 'scene', patch: { lisiere: l.id } }, scene.lisiere?.id === l.id)),
    ], 'liste'),
  ];
}

/** Les options de l'outil actif : la taille du pinceau (et le rectangle du terrain), puis les terrains, les hauteurs ou
 *  l'apparence à parapet du crénelage ; la sorte et le matériau d'une arête ; la volée ; la sorte de
 *  zone à tracer, et pour la zone jouable ses options (`optionsDeLaZoneJouable`) ; le sens du pinceau d'emprise et sa
 *  fin ; le type et le cap du navire à poser ; le motif d'un outil du décor de la carte (`MOTIFS_DES_OUTILS`). La gomme n'en a aucune : elle efface la chose de la case. */
function options(s: SessionDEdition): (Choix | Ligne | Bouton)[] {
  const outil = s.outil;
  if (outil.mode === 'selection' || outil.mode === 'gomme' || outil.mode === 'entree' || outil.mode === 'lieu' || outil.mode === 'chemin' || outil.mode === 'epingler' || outil.mode === 'region' || (outil.mode === 'entite' && outil.kind === 'heroStart')) return [];
  if (estOutilDuDecor(outil)) {
    return [choix('motifs', t('ecran.editeur.motifs'), choixDuNoeud(MOTIFS_DES_OUTILS[outil.mode], s.catalogue)!.map(({ valeur, libelle }) =>
      boutonDEdition(`motif/${String(valeur)}`, libelle, { geste: 'outil', outil: { mode: outil.mode, motif: valeur } as OutilDuDecor }, outil.motif === valeur)), 'liste')];
  }
  if (outil.mode === 'escalier') return optionsDeLaVolee(s, outil.toZ);
  if (outil.mode === 'zone') {
    const zones = choix('zones', t('ecran.editeur.zones'),
      ZONE_VARIANTS.map((zone) => boutonDEdition(`zone/${zone}`, t(`ecran.editeur.zone.${zone}`), { geste: 'outil', outil: { mode: 'zone', zone } }, outil.zone === zone)));
    return outil.zone === 'jouable' ? [zones, ...optionsDeLaZoneJouable(sceneEditee(s), s.catalogue)] : [zones];
  }
  if (outil.mode === 'architecture') return optionsDArchitecture(s, outil.action);
  if (outil.mode === 'crenelage') {
    return [choix('parapets', t('ecran.editeur.crenelage'), apparencesCrenelables(s.catalogue).map((st) =>
      boutonDEdition(`crenelage/${st.id}`, st.label, { geste: 'outil', outil: { mode: 'crenelage', apparence: st.id } }, outil.apparence === st.id)), 'liste')];
  }
  if (outil.mode === 'casesDeZone') return [...emprise(outil.zoneId, outil), boutonDEdition('emprise/finir', t('ecran.editeur.zone.emprise.finir'), { geste: 'outil', outil: { mode: 'selection' } })];
  if (outil.mode === 'emplacement') {
    return [choix('engins', t('ecran.editeur.engins'),
      collectionDuCatalogue('siegeEngines', s.catalogue).map((e) => boutonDEdition(`engin/${e.id}`, libelleDAuteur(e, s.catalogue), { geste: 'outil', outil: { mode: 'emplacement', trappingId: e.id } }, outil.trappingId === e.id)), 'liste')];
  }
  if (outil.mode === 'navire') {
    const scene = sceneEditee(s);
    return [
      choix('navires', t('ecran.editeur.navires'), typesDeNavire(s.catalogue).map(({ id, label }) =>
        boutonDEdition(`navire/${id}`, label, { geste: 'outil', outil: { ...outil, ref: id } }, outil.ref === id, refusDuNavire(scene))), 'liste'),
      choix('navire/cap', t('ecran.editeur.entite.cap'), CAPS_DES_PONTS.map((cap) =>
        boutonDEdition(`navire/cap/${cap}`, t(`ecran.editeur.cap.${cap}`), { geste: 'outil', outil: { ...outil, cap } }, outil.cap === cap))),
    ];
  }
  if (outil.mode === 'entite') {
    const kind = outil.kind;
    const offerts = kind === 'prop' ? collectionDuCatalogue('props', s.catalogue) : fichesDePersonnage(s.catalogue);
    return [choix(kind === 'prop' ? 'decors' : 'fiches', t(kind === 'prop' ? 'ecran.editeur.decors' : 'ecran.editeur.fiches'),
      offerts.map((o) => boutonDEdition(`${kind}/${o.id}`, o.label, { geste: 'outil', outil: { mode: 'entite', kind, ref: o.id } }, outil.ref === o.id)), 'liste')];
  }
  const pinceaux = PINCEAUX.map((n) => boutonDEdition(`pinceau/${n}`, t('ecran.editeur.pinceau.taille', { n }), { geste: 'pinceau', taille: n }, s.pinceau === n && !s.rectangle));
  if (outil.mode === 'terrain') {
    const rectangle = boutonDEdition('pinceau/rectangle', t('ecran.editeur.pinceau.rectangle'), { geste: 'rectangle', actif: !s.rectangle }, s.rectangle);
    const terrains = collectionDuCatalogue('terrains', s.catalogue).map(({ id, label }) => boutonDEdition(`terrain/${id}`, label, { geste: 'outil', outil: { mode: 'terrain', terrain: id } }, outil.terrain === id));
    return [choix('pinceau', t('ecran.editeur.pinceau'), [...pinceaux, rectangle]), choix('terrains', t('ecran.editeur.terrains'), terrains, 'liste')];
  }
  if (outil.mode === 'arete') {
    const peintures = PEINTURES.map((paint) => boutonDEdition(`arete/${paint}`, t(`ecran.editeur.arete.${paint}`), { geste: 'outil', outil: { mode: 'arete', paint } }, outil.paint === paint));
    const posables = structuresDeLArete(outil.paint, s.catalogue);
    if (!posables.length) return [choix('aretes', t('ecran.editeur.aretes'), peintures)];
    const structuresDeLOutil = [
      boutonDEdition('structure/defaut', t('ecran.editeur.structure.defaut'), { geste: 'outil', outil: { mode: 'arete', paint: outil.paint } }, outil.structure === undefined),
      ...posables.map((st) => boutonDEdition(`structure/${st.id}`, st.label, { geste: 'outil', outil: { mode: 'arete', paint: outil.paint, structure: st.id } }, outil.structure === st.id)),
    ];
    return [choix('aretes', t('ecran.editeur.aretes'), peintures), choix('structures', t('ecran.editeur.structures'), structuresDeLOutil, 'liste')];
  }
  const hauteurs = HAUTEURS.map((h) => boutonDEdition(`hauteur/${h.cle}`, `${t(`ecran.editeur.hauteur.${h.cle}`)} (${h.metres} m)`, { geste: 'outil', outil: { mode: 'hauteur', metres: h.metres } }, outil.metres === h.metres));
  return [choix('pinceau', t('ecran.editeur.pinceau'), pinceaux), choix('hauteurs', t('ecran.editeur.hauteurs'), hauteurs)];
}

/** La ligne de l'arête sélectionnée de la session `s` : sa case, son côté, sa couche, sa sorte et sa structure. */
function ligneDeLArete(s: SessionDEdition): Ligne[] {
  const seg = segmentDeLaSelection(sceneEditee(s), s.sel);
  if (!seg) return [];
  const sorte = porteAuteur(seg) ? 'porte' : seg.window ? 'fenetre' : 'mur';
  const structure = libelleDeStructure(seg.structure, s.catalogue) ?? t('ecran.editeur.structure.defaut');
  return [ligne('arete', t('ecran.editeur.areteChoisie', { x: seg.x, y: seg.y, cote: seg.side, z: seg.z ?? 0, sorte: t(`ecran.editeur.sorte.${sorte}`), structure }))];
}

/** Le nom de l'entité `ent` de la scène éditée de `s` : celui que l'auteur lui donne, celui de sa fiche
 *  (`nomDEntite`), ou sa sorte. */
const nomALEcran = (s: SessionDEdition, ent: Scene['entities'][number]): string =>
  nomDEntite(ent, presetDuNarratif(projetEdite(s).narratif), sourceDeLaGraine, s.catalogue) ?? t(`ecran.editeur.entite.${ent.kind}`);

/** L'entrée sélectionnée de la session `s` : son nom et sa case, `undefined` hors d'une entrée sélectionnée. */
function entreeDeLaSelection(s: SessionDEdition): { nom: string; x: number; y: number; z: number } | undefined {
  const pos = s.sel?.type === 'entry' ? sceneEditee(s).entryPoints?.[s.sel.id] : undefined;
  return pos && s.sel?.type === 'entry' ? { nom: s.sel.id, x: pos.x, y: pos.y, z: pos.z ?? 0 } : undefined;
}

/** Les options de l'outil d'architecture de la session `s`, à l'action `action` : le corps actif parmi ceux de la
 *  scène, sélectionner ou poser une façade (refusée sans corps), et chaque ouvrage à bâtir, refusé avec sa raison. */
function optionsDArchitecture(s: SessionDEdition, action: (typeof ACTIONS_D_ARCHITECTURE)[number]): (Choix | Bouton)[] {
  const corps = sceneEditee(s).architecture ?? [];
  const actif = corpsActif(s);
  return [
    ...(corps.length ? [choix('corps', t('ecran.editeur.corps'), corps.map((c) => boutonDEdition(`corps/${c.id}`, c.label ?? c.id, { geste: 'corps', id: c.id }, c.id === actif?.id)))] : []),
    choix('architecture/action', t('ecran.editeur.architecture.action'), ACTIONS_D_ARCHITECTURE.map((a) =>
      boutonDEdition(`architecture/${a}`, t(`ecran.editeur.architecture.${a}`), { geste: 'outil', outil: { mode: 'architecture', action: a } }, action === a, a === 'selection' || actif ? null : t('ecran.editeur.ouvrage.refus.sansCorps')))),
    ...OUVRAGES.map((o) => {
      const refus = refusDOuvrage(s, o);
      return boutonDEdition(`batir/${o}`, t(`ecran.editeur.ouvrage.${o}`), { geste: 'batir', ouvrage: o }, false, refus && t(`ecran.editeur.ouvrage.refus.${refus}`));
    }),
  ];
}

/** La ligne de l'entité, de l'entrée ou de la zone sélectionnée de la session `s` : sa sorte, son nom, sa case (le
 *  rectangle d'une zone) et sa couche. */
function ligneDeLaSelection(s: SessionDEdition): Ligne[] {
  const ent = entiteDeLaSelection(sceneEditee(s), s.sel);
  if (ent) return [ligne('entite', t('ecran.editeur.entite', { sorte: t(`ecran.editeur.entite.${ent.kind}`), nom: nomALEcran(s, ent), x: ent.pos.x, y: ent.pos.y, z: ent.z ?? 0 }))];
  const entree = entreeDeLaSelection(s);
  if (entree) return [ligne('entree', t('ecran.editeur.entree', entree))];
  const zone = [...zonesLues(sceneEditee(s)), ...ouvragesLus(s)].find((z) => sameSel(z.sel, s.sel));
  return zone ? [ligne('zone', t('ecran.editeur.zone.choisie', { sorte: t(`ecran.editeur.zone.sorte.${zone.sorte}`), nom: zone.nom, ...zone.rect, z: zone.z }))] : [];
}

/** Le formulaire qui nomme la sélection de la session `s` (`{ geste: 'nommer', nom }`), son champ prérempli de `nom`,
 *  vide sans nom d'auteur ; ou, les noms `noms` donnés, son choix parmi eux, `nom` pressé. */
const formulaireDuNom = (nom: string | undefined, optionnel: boolean, noms?: readonly string[]): Formulaire => ({
  type: 'formulaire', id: 'nommer', libelle: t('ecran.editeur.entite.nommer'), verbe: 'nommer', focus: false, refus: null,
  champs: [noms
    ? { type: 'saisieChoix', id: 'nommer/nom', ton: 'neutre', nom: 'nom', optionnel, libelle: t('ecran.editeur.entite.nom'), attente: attenteDuChoix(t('ecran.editeur.entite.nom')), valeurs: noms.map((n) => ({ libelle: n, valeur: n, presse: n === nom, refus: null })) }
    : { type: 'saisieTexte', id: 'nommer/nom', ton: 'neutre', nom: 'nom', optionnel, libelle: t('ecran.editeur.entite.nom'), valeur: nom ?? '' }],
});

/** Le formulaire de verbe `verbe`, à un champ texte `nom` prérempli de `valeur`. */
const formulaireAUnChamp = (verbe: string, libelle: string, nom: string, intitule: string, valeur: string, optionnel: boolean): Formulaire => ({
  type: 'formulaire', id: verbe, libelle, verbe, focus: false, refus: null,
  champs: [{ type: 'saisieTexte', id: `${verbe}/${nom}`, ton: 'neutre', nom, optionnel, libelle: intitule, valeur }],
});

/** Le formulaire qui pose une troupe du personnage sélectionné (`{ type: 'troupe', args: [nombre] }`), son nombre de
 *  copies entre `BORNES_DE_LA_TROUPE`. */
const formulaireDeLaTroupe = (): Formulaire => ({
  type: 'formulaire', id: 'troupe', libelle: t('ecran.editeur.troupe'), verbe: 'troupe', focus: false, refus: null,
  champs: [{ type: 'saisieNombre', id: 'troupe/nombre', ton: 'neutre', nom: 'nombre', optionnel: false, libelle: t('ecran.editeur.troupe.nombre'), valeur: BORNES_DE_LA_TROUPE.min, ...BORNES_DE_LA_TROUPE, pas: 1 }],
});

/** Le libellé de la rangée que l'étape `etape` tire dans `rangees`, lu à la collection de sa table. */
function libelleDeLaRangeeTiree({ id, tirage }: EntreeDuDataset<'generateurs'>['etapes'][number], rangees: Readonly<Record<string, string>>, cat: Catalogue): string {
  const rangee = rangees[id];
  if (tirage.sur === 'carrieres') return garanti(entreeDe('careers', rangee, cat), rangee, 'carrière tirée').label;
  const table = tirage.sur === 'table' ? tirage.table : tirage.tables[rangees[tirage.etape.id]];
  if (table.type === 'especesAleatoires') return garanti(entreeDe('species', rangee, cat), rangee, 'espèce tirée').label;
  return entreeDe('effectTables', table.id, cat)?.entries.find((r) => r.id === rangee)?.label ?? rangee;
}

/** Le formulaire qui tire du générateur `gen` en imposant la rangée de certaines étapes (`{ type: 'tirer', args:
 *  [etablissement?, generateur, des] }`), sous l'id `id` : le générateur et l'établissement `etablissement` posés, puis,
 *  par étape à rangées imposables (`rangeesImposables`), laissée au hasard ou choisie, son dé ; aucun sans une telle étape. */
function formulaireDuTirage(id: string, gen: EntreeDuDataset<'generateurs'>, etablissement: string | undefined, cat: Catalogue): Formulaire[] {
  const champs = gen.etapes.flatMap((e): Saisie[] => {
    const rangees = rangeesImposables(e, cat);
    return rangees.length ? [{
      type: 'saisieChoix', id: `${id}/des/${e.id}`, ton: 'neutre', nom: e.id, optionnel: true, libelle: e.label, attente: attenteDuChoix(e.label),
      valeurs: [
        { libelle: t('ecran.editeur.tirage.auHasard'), valeur: null, presse: true, refus: null },
        ...rangees.map((r) => ({ libelle: libelleDeLaRangeeTiree(e, { [e.id]: r.id }, cat), valeur: r.de, presse: false, refus: null })),
      ],
    }] : [];
  });
  return champs.length ? [{
    type: 'formulaire', id, libelle: t('ecran.editeur.tirage.imposer', { generateur: gen.label }), verbe: 'tirer', focus: false, refus: null,
    champs: [
      ...(etablissement === undefined ? [] : [{ type: 'fixe' as const, id: `${id}/etablissement`, nom: 'etablissement', optionnel: false, valeur: etablissement }]),
      { type: 'fixe', id: `${id}/generateur`, nom: 'generateur', optionnel: false, valeur: gen.id },
      { type: 'saisieObjet', id: `${id}/des`, ton: 'neutre', nom: 'des', optionnel: false, libelle: t('ecran.editeur.tirage.des'), champs },
    ],
  }] : [];
}

/** Le tirage de la session `s` sous l'id `prefixe` (`tirageOffert`), celui du personnage sélectionné ou de l'établissement
 *  `etablissement` du lieu sélectionné : le tirer de chaque générateur qui convient, toutes ses étapes au hasard ou
 *  certaines imposées (`formulaireDuTirage`) ; s'il porte un tirage, chaque rangée tirée et la relancer, s'il se relit,
 *  et le figer. */
function elementsDuTirage(s: SessionDEdition, prefixe: string, etablissement?: string): (Ligne | Bouton | Formulaire)[] {
  const offert = tirageOffert(s, etablissement);
  if (!offert) return [];
  const { generateurs, tirage, lu } = offert;
  const cible = etablissement === undefined ? {} : { etablissement };
  return [
    ...generateurs.flatMap((g) => [
      boutonDEdition(`${prefixe}/tirer/${g.id}`, t('ecran.editeur.tirage.tirer', { generateur: g.label }), { geste: 'tirer', generateur: g.id, ...cible }),
      ...formulaireDuTirage(`${prefixe}/imposer/${g.id}`, g, etablissement, s.catalogue),
    ]),
    ...(lu ? lu.gen.etapes.filter((e) => lu.rangees[e.id] !== undefined).flatMap((e) => [
      ligne(`${prefixe}/etape/${e.id}`, t('ecran.editeur.tirage.etape', { etape: e.label, rangee: libelleDeLaRangeeTiree(e, lu.rangees, s.catalogue) })),
      boutonDEdition(`${prefixe}/etape/${e.id}/relancer`, t('ecran.editeur.tirage.relancer', { etape: e.label }), { geste: 'relancer', etape: e.id, ...cible }),
    ]) : []),
    ...(tirage ? [boutonDEdition(`${prefixe}/figer`, t('ecran.editeur.tirage.figer'), { geste: 'figer', ...cible })] : []),
  ];
}

/** Le formulaire qui change l'identifiant `id` de la sélection, ou du porteur singulier du document ouvert sans elle. */
const formulaireDeLIdentifiant = (id: string): Formulaire =>
  formulaireAUnChamp('identifier', t('ecran.editeur.identifier'), 'id', t('ecran.editeur.identifiant'), id, false);

/** Le formulaire qui change l'identifiant de chaque élément d'identifiant `ids` de la sous-collection `famille` du porteur
 *  sélectionné (`renommerElement`), l'élément désigné par son identifiant en vigueur, précédé de son parent `parent`
 *  quand sa clé n'est unique que dans lui (la réponse, dans son nœud ; le quai ou le ponton, dans sa liste), chacun en saisie fixe, son champ prérempli de
 *  lui, libellé `libelle`. */
const identifiantsDesElements = (famille: 'action' | 'offre' | 'siege' | 'noeud' | 'choix' | 'stade' | 'etape' | 'valeur' | 'repere' | 'emprise' | 'batiment' | 'quai' | 'ponton' | (typeof GENRES_DU_TERRAIN)[ListeDuTerrain], ids: readonly string[], libelle: (id: string) => string, parent?: string): Formulaire[] => ids.map((el) => {
  const id = `identifier/${famille}/${parent === undefined ? '' : `${parent}/`}${el}`;
  return {
    type: 'formulaire', id, libelle: libelle(el), verbe: 'identifier', focus: false, refus: null,
    champs: [
      ...(parent === undefined ? [] : [{ type: 'fixe' as const, id: `${id}/parent`, nom: 'parent', optionnel: false, valeur: parent }]),
      { type: 'fixe', id: `${id}/${famille}`, nom: famille, optionnel: false, valeur: el },
      { type: 'saisieTexte', id: `${id}/id`, ton: 'neutre', nom: 'id', optionnel: false, libelle: t('ecran.editeur.identifiant'), valeur: el },
    ],
  };
});

/** Le formulaire qui change l'identifiant de chaque action authorée du décor `ent` (`identifiantsDesElements`). */
const identifiantsDesActions = (ent: Scene['entities'][number]): Formulaire[] =>
  identifiantsDesElements('action', (ent.usable?.actions ?? []).map((a) => a.id), (id) => t('ecran.editeur.action.identifier', { id }));

/** Par entrée des fiches que l'hôte sert à la session `s`, son texte coupé au mot. */
const courtDesEntrees = (s: SessionDEdition): ReadonlyMap<string, string> =>
  new Map(s.entreesDeFiche.map((e) => [e.id, coupeAuMot(e.libelle, 70)]));

/** La liste d'ids `poses` à l'id `id`, tirés du catalogue `catalogue` (le texte de chaque id), dite par les textes
 *  `ecran.editeur.<famille>.*` : une ligne par id posé, son texte, ou la ligne qui dit qu'il n'y en a aucun ; la liste
 *  des ids posés, chacun retiré à son choix ; la liste des ids du catalogue qui ne le sont pas, chacun ajouté à son
 *  choix ; chaque article joue `jeu` des ids posés après lui, `null` pour aucun. */
function listeDIds(id: string, famille: 'zone.couvre' | 'scene.groupes', poses: readonly string[] = [], catalogue: ReadonlyMap<string, string>, jeu: (ids: string[] | null) => GesteDEdition): (Choix | Ligne)[] {
  const reste = (sans: string) => poses.filter((e) => e !== sans);
  return [
    ...(poses.length
      ? [
        ...poses.map((e) => ligne(`${id}/${e}`, t(`ecran.editeur.${famille}.entree`, { id: e, texte: catalogue.get(e) ?? t(`ecran.editeur.${famille}.introuvable`) }))),
        choix(`${id}/retirer`, t(`ecran.editeur.${famille}.retirer`), poses.map((e) => boutonDEdition(`${id}/retirer/${e}`, e, jeu(reste(e).length ? reste(e) : null), false)), 'liste'),
      ]
      : [ligne(id, t(`ecran.editeur.${famille}.aucune`))]),
    choix(`${id}/ajouter`, t(`ecran.editeur.${famille}.ajouter`), [...catalogue].filter(([e]) => !poses.includes(e)).map(([e, texte]) =>
      boutonDEdition(`${id}/ajouter/${e}`, `${e} — ${texte}`, jeu([...poses, e]), false)), 'liste'),
  ];
}

/** Les entrées de fiche couvertes (`couvre`), à l'id `id` (`listeDIds`), parmi les entrées des fiches que l'hôte sert
 *  à la session `s`. */
const couverture = (s: SessionDEdition, id: string, couvre: readonly string[] | undefined, jeu: (couvre: string[] | null) => GesteDEdition): (Choix | Ligne)[] =>
  listeDIds(id, 'zone.couvre', couvre, courtDesEntrees(s), jeu);

/** Pourquoi l'outil ne pose pas de navire dans `scene` : elle n'est pas à l'échelle des ponts
 *  (`aLEchelleDesPonts`) ; `null` s'il s'y pose. */
const refusDuNavire = (scene: Scene): string | null =>
  aLEchelleDesPonts(scene) ? null : t('ecran.editeur.navire.echelle', { m: sceneMetresPerTile(scene) });

/** Pourquoi l'outil ne pose pas de personnage sous le catalogue de la session `s` : il ne porte aucune fiche
 *  (`fichesDePersonnage`) ; `null` s'il en porte. */
const refusDuPersonnage = (s: SessionDEdition): string | null =>
  fichesDePersonnage(s.catalogue).length ? null : t('ecran.editeur.personnage.sansFiche');

/** Les couches de la vue de la scène éditée de `s` (`vueDeLaScene`), dans l'ordre. */
const couchesDeLaVue = (s: SessionDEdition): number[] => vueDeLaScene(s).layers.map((l) => l.z).sort((a, b) => a - b);

/** La rangée des couches de la vue de la scène éditée de `s`, la couche `z` pressée, chacune jouant `jeu`. */
const choixDeLaCouche = (s: SessionDEdition, id: string, z: number, jeu: (z: number) => GesteDEdition): Choix =>
  choix(id, t('ecran.editeur.entite.couche'), couchesDeLaVue(s)
    .map((c) => boutonDEdition(`${id}/${c}`, t('ecran.editeur.couche', { z: c }), jeu(c), c === z)));

/** L'inspecteur de l'entité sélectionnée de la session `s` : son nom ; le type d'un décor, la fiche d'un personnage du
 *  bestiaire ; son cap parmi ceux que son type admet (`capsDeLaPose`) ; sa couche ; la lumière, les places et l'identifiant
 *  de chaque action d'un décor ;
 *  le poste d'un emplacement de siège et l'équipage exposé d'une coque ; l'inventaire d'un personnage, son parcours de carrière, son
 *  profil porté, ses sorts, ses rencontres, le formulaire qui en pose une troupe, et son tirage ; les entrées de fiche qu'elle
 *  couvre ; le formulaire tiré du schéma de son type (`formulaireDe`) ; la supprimer. */
function inspecteurDEntite(s: SessionDEdition, ent: Scene['entities'][number], branches?: readonly string[]): (Choix | Ligne | Bouton | Formulaire)[] {
  const fiches = fichesDePersonnage(s.catalogue);
  const types = ent.kind === 'prop' ? collectionDuCatalogue('props', s.catalogue) : fiches.some((f) => f.id === ent.creature?.id) ? fiches : [];
  const scene = sceneEditee(s);
  const pose = capsDeLaPose(scene, ent, s.catalogue);
  const caps = pose.caps.map(({ cap: c, refus }) => boutonDEdition(
    `entite/cap/${c}`, t(`ecran.editeur.cap.${c}`), { geste: 'entite', patch: { facing: c } }, c === pose.tenu, refus,
  ));
  return [
    formulaireDuNom(ent.label, true),
    ...(types.length ? [choix('entite/type', t(ent.kind === 'prop' ? 'ecran.editeur.entite.type' : 'ecran.editeur.entite.fiche'),
      types.map((o) => boutonDEdition(`entite/type/${o.id}`, o.label, { geste: 'entite', patch: { ref: o.id } }, idDuCorps(ent) === o.id)), 'liste')] : []),
    choix('entite/cap', t('ecran.editeur.entite.cap'), caps),
    choixDeLaCouche(s, 'entite/couche', ent.z ?? 0, (z) => ({ geste: 'entite', patch: { z } })),
    ...(ent.kind === 'prop' ? [...lumiere(ent, s.catalogue), ...places(s, ent), ...identifiantsDesActions(ent)] : []),
    ...(ent.postes?.length ? poste(s, ent, ent.postes[0]) : []),
    ...(ent.postes?.length || ent.vehicule
      ? equipe(s, ent, 'equipage', ent.crewIds ?? [], (crewIds) => ({ geste: 'entite', patch: { crewIds } }))
      : []),
    ...(ent.kind === 'personnage' ? [...inventaire(s, ent), ...carrieres(s, ent), ...profilDeLEntite(s, ent), ...sorts(s, ent), ...rencontres(s, ent), formulaireDeLaTroupe(), ...elementsDuTirage(s, 'tirage')] : []),
    ...couverture(s, 'entite/couvre', ent.couvre, (couvre) => ({ geste: 'entite', patch: { couvre } })),
    ...formulaireDuPorteur(s, { sorte: 'entite', id: ent.id }, ent, branches),
    retirerLEntite(),
  ];
}

/** Le pas du rayon d'une lumière, en mètres, et son plancher (`light.radiusM`). */
const PAS_DE_RAYON = 1;

/** La lumière du décor `ent` : l'allumer ou l'éteindre ; allumée, son rayon et son ton. */
function lumiere(ent: Scene['entities'][number], cat: Catalogue): (Choix | Ligne | Bouton)[] {
  const l = lumiereAllumee(ent, cat);
  const allumer = boutonDEdition('lumiere', t('ecran.editeur.lumiere'), { geste: 'entite', patch: { light: ent.light ? null : l } }, !!ent.light);
  if (!ent.light) return [allumer];
  const heritee = ent.light.radiusM === undefined ? null : { radiusM: ent.light.radiusM };
  const rayon = (r: number) => ({ geste: 'entite' as const, patch: { light: { ...l, radiusM: r } } });
  return [
    allumer,
    ligne('lumiere/rayon', t('ecran.editeur.lumiere.rayon', { m: l.radiusM })),
    boutonDEdition('lumiere/moins', t('ecran.editeur.lumiere.moins'), rayon(l.radiusM - PAS_DE_RAYON), false, l.radiusM - PAS_DE_RAYON < PAS_DE_RAYON ? t('ecran.editeur.lumiere.plancher') : null),
    boutonDEdition('lumiere/plus', t('ecran.editeur.lumiere.plus'), rayon(l.radiusM + PAS_DE_RAYON)),
    choix('lumiere/ton', t('ecran.editeur.lumiere.ton'), [
      boutonDEdition('lumiere/ton/herite', t('ecran.editeur.lumiere.ton.herite'), { geste: 'entite', patch: { light: heritee } }, l.tone === undefined),
      ...lightTones.map((ton) => boutonDEdition(`lumiere/ton/${ton.id}`, ton.label, { geste: 'entite', patch: { light: { ...ent.light, tone: ton.id } } }, l.tone === ton.id)),
    ], 'liste'),
  ];
}

/** Les personnages de la scène éditée de `s` hors de l'entité `ent`. */
const personnagesHors = (s: SessionDEdition, ent: Scene['entities'][number]) =>
  sceneEditee(s).entities.filter((e) => e.kind === 'personnage' && e.id !== ent.id);

/** Le libellé de chaque équipe d'une entité, et sa consigne sans personnage à y mettre. */
const EQUIPES = {
  equipage: ['ecran.editeur.equipage', 'ecran.editeur.equipage.aucun'],
  'poste/servants': ['ecran.editeur.poste.servants', 'ecran.editeur.poste.servants.aucun'],
} as const;

/** L'équipe `ids` de l'entité `ent` de la session `s` sous l'id `id` : chaque personnage de la scène hors d'elle, pressé
 *  s'il en est, qui l'y ajoute à la fin ou l'en retire (`jeu`) ; sans personnage, la consigne d'en poser. */
function equipe(s: SessionDEdition, ent: Scene['entities'][number], id: keyof typeof EQUIPES, ids: readonly string[], jeu: (ids: string[]) => GesteDEdition): (Choix | Ligne)[] {
  const candidats = personnagesHors(s, ent);
  const [libelle, aucun] = EQUIPES[id];
  if (!candidats.length) return [ligne(id, t(aucun))];
  return [choix(id, t(libelle), candidats.map((c) => {
    const a = ids.includes(c.id);
    return boutonDEdition(`${id}/${c.id}`, nomALEcran(s, c), jeu(a ? ids.filter((i) => i !== c.id) : [...ids, c.id]), a);
  }))];
}

/** Les clés d'un occupant de place, sa nature en tête. */
const cleDeLOccupant = (o: SeatOccupant): string => (o.kind === 'groupe' ? `heros-${o.rang}` : o.entityId.id);

/** Le rang le plus haut qu'assied une place de `scene`, 0 sans emplacement du groupe assis. */
const rangLePlusHaut = (scene: Scene): number =>
  Math.max(0, ...Object.values(scene.seatAssignments ?? {}).flatMap((tenues) => Object.values(tenues).map((o) => (o?.kind === 'groupe' ? o.rang : 0))));

/** L'assise du décor `ent` de la session `s` : l'ouvrir au jeu ; chacune des places que son type porte, tenue par
 *  personne, par un personnage de la scène ou par un emplacement du groupe, chaque occupant refusé avec sa raison. Les
 *  emplacements offerts vont de « Héros 1 » au rang qui suit le plus haut que la scène assied : le document ne connaît
 *  pas le jeu qui le jouera (#5250). */
function places(s: SessionDEdition, ent: Scene['entities'][number]): (Choix | Bouton)[] {
  const scene = sceneEditee(s);
  const slots = seatSlotsOf(scene, ent.id, s.catalogue);
  if (!slots.length) return [];
  const tenues = scene.seatAssignments?.[ent.id] ?? {};
  const occupants: { occupant: SeatOccupant; nom: string }[] = [
    ...scene.entities.filter((e) => e.kind === 'personnage').map((e) => ({ occupant: { kind: 'entite' as const, entityId: { id: e.id } }, nom: nomALEcran(s, e) })),
    ...Array.from({ length: rangLePlusHaut(scene) + 1 }, (_, i) => ({ occupant: { kind: 'groupe' as const, rang: i + 1 }, nom: labelEmplacement(i + 1) })),
  ];
  return [
    boutonDEdition('assise', t('ecran.editeur.assise'), { geste: 'entite', patch: { assise: !ent.usable?.assise } }, !!ent.usable?.assise),
    ...slots.map(({ slotId }) => {
      const tenant = tenues[slotId];
      const id = `place/${slotId}`;
      return choix(id, t('ecran.editeur.place', { place: slotId }), [
        boutonDEdition(`${id}/personne`, t('ecran.editeur.place.personne'), { geste: 'place', place: slotId, occupant: null }, !tenant),
        ...occupants.map(({ occupant, nom }) => {
          const tient = !!tenant && cleDeLOccupant(tenant) === cleDeLOccupant(occupant);
          const res = tient ? null : assoirALaPlace(scene, ent.id, slotId, occupant, s.catalogue);
          return boutonDEdition(`${id}/${cleDeLOccupant(occupant)}`, nom, { geste: 'place', place: slotId, occupant }, tient,
            res && !res.ok ? t(`ecran.editeur.place.refus.${res.reason}`) : null);
        }),
      ], 'liste');
    }),
  ];
}

/** Le poste de l'emplacement de siège `ent` de la session `s` : son engin, son arc (omni ou l'un des quatre), ses
 *  servants, et parmi eux le chef de pièce, en tête. */
function poste(s: SessionDEdition, ent: Scene['entities'][number], p: NonNullable<Scene['entities'][number]['postes']>[number]): (Choix | Ligne)[] {
  const servants = p.crewIds ?? [];
  const parId = new Map(sceneEditee(s).entities.map((e) => [e.id, e]));
  const nom = (id: string) => { const e = parId.get(id); return e ? nomALEcran(s, e) : id; };
  return [
    choix('poste/engin', t('ecran.editeur.poste.engin'), collectionDuCatalogue('siegeEngines', s.catalogue).map((e) => boutonDEdition(`poste/engin/${e.id}`, libelleDAuteur(e, s.catalogue), { geste: 'poste', patch: { engin: e.id } }, p.engin.id === e.id)), 'liste'),
    choix('poste/arc', t('ecran.editeur.poste.arc'), [
      boutonDEdition('poste/arc/omni', t('ecran.editeur.poste.arc.omni'), { geste: 'poste', patch: { arc: null } }, !p.side),
      ...FIRE_ARCS.map((a) => boutonDEdition(`poste/arc/${a}`, t(`ecran.editeur.poste.arc.${a}`), { geste: 'poste', patch: { arc: a } }, p.side === a)),
    ]),
    ...equipe(s, ent, 'poste/servants', servants, (ids) => ({ geste: 'poste', patch: { servants: ids } })),
    ...(servants.length ? [choix('poste/chef', t('ecran.editeur.poste.chef'), servants.map((id) =>
      boutonDEdition(`poste/chef/${id}`, nom(id), { geste: 'poste', patch: { servants: [id, ...servants.filter((i) => i !== id)] } }, servants[0] === id)))] : []),
  ];
}

/** L'inventaire du personnage `ent` : chaque objet, par son id, à retirer et, s'il se porte (`seMetEnUsage`), porté ou
 *  non ; ou la ligne qui dit qu'il n'en a aucun ; puis, en liste, chaque objet du projet (`objetsInstanciablesDuProjet`)
 *  qu'il n'a pas, à y ajouter. Chaque bouton écrit son intention sur l'objet (`inventaireApres`). */
function inventaire(s: SessionDEdition, ent: Scene['entities'][number]): (Choix | Ligne)[] {
  const { narratif } = projetEdite(s);
  const objets = ent.inventaire ?? {};
  const resolveTrapping = objetDuNarratif(narratif, s.catalogue);
  const instances = new Map(objetsDeLInventaire(objets, String, undefined, resolveTrapping, undefined, s.catalogue).map((objet) => [objet.uid, objet]));
  const ids = Object.keys(objets);
  const ecrire = (objet: NonNullable<PatchDEntite['objet']>): GesteDEdition => ({ geste: 'entite', patch: { objet } });
  return [
    ...(ids.length
      ? ids.map((trappingId) => {
        const objet = instances.get(trappingId);
        const id = `inventaire/${trappingId}`;
        return choix(id, objet?.label ?? resolveTrapping(trappingId)?.label ?? trappingId, [
          ...(objet && seMetEnUsage(objet, resolveTrapping, s.catalogue) ? [boutonDEdition(`${id}/porte`, t('ecran.editeur.inventaire.porte'), ecrire({ porter: trappingId }), objet.equipped)] : []),
          boutonDEdition(`${id}/retirer`, t('ecran.editeur.inventaire.retirer'), ecrire({ retirer: trappingId })),
        ]);
      })
      : [ligne('inventaire', t('ecran.editeur.inventaire.aucun'))]),
    choix('inventaire/ajouter', t('ecran.editeur.inventaire.ajouter'),
      objetsInstanciablesDuProjet(narratif, s.catalogue).filter((tr) => !(tr.id in objets)).map((tr) => boutonDEdition(`inventaire/ajouter/${tr.id}`, tr.label, ecrire({ ajouter: tr.id }))), 'liste'),
  ];
}

/** Le parcours de carrière du personnage `ent`, s'il part d'une fiche du catalogue de la session `s`
 *  (`ficheDePersonnage`, EDO 11 l.19), au porteur de son profil : chaque carrière, la dernière actuelle, à son Niveau
 *  ou à retirer ; les Talents choisis de chacun de ses Niveaux atteints ; la Compétence de chacun de ses emplacements à
 *  choix ; une carrière à ajouter, qui devient l'actuelle, parmi celles qu'ouvre l'espèce de naissance de la fiche quand elle
 *  en a une (`carriereOuverteA`, ADE3 68 l.5), qui n'offre ni Compétence ni Talent interdit à cette espèce (`interditALEspece`) ; chaque emplacement de dotation de l'actuelle, l'emplacement
 *  de la branche choisie dessous. Ce que l'auteur ne choisit pas se tire au spawn (« Tiré »).
 *  Chaque bouton écrit le parcours entier, retouché (`parcoursRetouche`) ; fermé, celui qui laisserait une carrière avant
 *  le rang de celle qu'elle prolonge (`refusDuParcours`, #7492). */
function carrieres(s: SessionDEdition, ent: Scene['entities'][number]): (Choix | Ligne | Bouton)[] {
  const cat = s.catalogue;
  const fiche = ficheDePersonnage(ent.creature?.id, cat);
  if (ent.statblock || ent.presetId || !fiche) return [];
  const p: ParcoursDeCarriere = parcoursDe(ent) ?? { carrieres: {} };
  const porteur = porteurDuProfil(fiche, cat);
  const espece = entreeDe('species', fiche.especeDeNaissance?.id, cat);
  const permis = (quoi: 'skill' | 'talent') => (k: string): boolean => !interditALEspece({ species: espece?.id }, quoi, parseRefKey(k), cat);
  const ecrire = (q: ParcoursDeCarriere): GesteDEdition => ({ geste: 'entite', patch: { parcours: parcoursRetouche(q, porteur, cat) } });
  const actuelle = carriereActuelle(p);
  const refusDeTenue = ent.appearance?.tenue ? t('ecran.editeur.carriere.tenue') : null;
  const tiree = (id: string, choisi: boolean, jeu: GesteDEdition) => boutonDEdition(`${id}/tiree`, t('ecran.editeur.carriere.tiree'), jeu, choisi);
  const parTalents = talentsDuParcours(p, cat).niveaux;
  const refusDuRang = (carrieres: ParcoursDeCarriere['carrieres']): string | null => {
    const faute = refusDuParcours({ carrieres }, porteur, cat);
    const nom = (id: string) => entreeDe('careers', id, cat)?.label ?? id;
    return faute?.motif === 'parcoursCarriereAProlonger' ? texteDeLaFaute({ ...faute, carriere: nom(faute.carriere), prolongee: nom(faute.prolongee) }) : null;
  };
  const etapes = Object.entries(p.carrieres).flatMap(([id, niveau]) => {
    const levels = levelsForCareer(id, cat);
    const cle = `carriere/${id}`;
    const talents = p.talentsDeCarriere?.[id] ?? [];
    const competences = p.competencesDeCarriere?.[id] ?? [];
    const slots = skillSlots(levels, niveau, cat);
    const { designations } = designationsDeCarriere(levels, niveau, competences, cat);
    const sans = <T>(table: Readonly<Record<string, T>> | undefined, cle: string) => Object.fromEntries(Object.entries(table ?? {}).filter(([c]) => c !== cle));
    return [
      choix(cle, t(id === actuelle?.id ? 'ecran.editeur.carriere.actuelle' : 'ecran.editeur.carriere', { carriere: entreeDe('careers', id, cat)!.label }), [
        ...levels.map((l) => {
          const carrieres = { ...p.carrieres, [id]: l.level };
          return boutonDEdition(`${cle}/niveau/${l.level}`, t('ecran.editeur.carriere.niveau', { n: l.level, niveau: l.label }), ecrire({ ...p, carrieres }), l.level === niveau, refusDuRang(carrieres));
        }),
        boutonDEdition(`${cle}/retirer`, t('ecran.editeur.carriere.retirer'), ecrire({ ...p, carrieres: sans(p.carrieres, id), ...(id === actuelle?.id ? { dotationsDeCarriere: undefined } : {}) }), false, refusDuRang(sans(p.carrieres, id))),
      ]),
      ...parTalents[id].map(({ niveau: n, offerts }) => choix(`${cle}/talents/${n}`, t('ecran.editeur.carriere.talents', { n }), offerts.filter(permis('talent')).map((k) => {
          const pris = talents.some((r) => refKey(r.id, r.spec) === k);
          const autres = talents.filter((r) => refKey(r.id, r.spec) !== k);
          return boutonDEdition(`${cle}/talents/${n}/${k}`, libelleDeRefAuCatalogue('talents', parseRefKey(k), undefined, cat), ecrire({ ...p, talentsDeCarriere: { ...p.talentsDeCarriere, [id]: pris ? autres : [...talents, parseRefKey(k)] } }), pris);
      }), 'liste')),
      ...slots.filter((sl) => sl.needsChoice).map((sl) => {
        const designee = designations[sl.key];
        const pris = prisParLesAutres(sl, slots, designations);
        const i = competences.findIndex((r) => refKey(r.id, r.spec) === designee);
        const autres = competences.filter((_, j) => j !== i);
        const poser = (refs: typeof competences) => ecrire({ ...p, competencesDeCarriere: { ...p.competencesDeCarriere, [id]: refs } });
        const id_ = `${cle}/competence/${sl.key}`;
        return choix(id_, sl.entry, [
          tiree(id_, !designee, poser(autres)),
          ...candidatsDuSlot(sl, cat).filter(permis('skill')).filter((k) => k === designee || !pris.has(k)).map((k) => boutonDEdition(`${id_}/${k}`, libelleDeRefAuCatalogue('skills', parseRefKey(k), undefined, cat), poser([...autres, parseRefKey(k)]), k === designee)),
        ], 'liste');
      }),
    ];
  });
  const choisis = p.dotationsDeCarriere ?? {};
  const dotation = (e: EmplacementDeDotation): Choix[] => {
    const v = choisis[e.adresse];
    const sous = sousEmplacementActif(e, choisis);
    const id = `carriere/dotation/${e.adresse}`;
    const poser = (x?: number | string) => ecrire({ ...p, dotationsDeCarriere: { ...Object.fromEntries(Object.entries(choisis).filter(([a]) => a !== e.adresse)), ...(x === undefined ? {} : { [e.adresse]: x }) } });
    return [choix(id, libelleDeLEmplacement(e, cat), [
      tiree(id, v === undefined, poser()),
      ...valeursDeLEmplacement(e, porteur, cat).map((x) => boutonDEdition(`${id}/${x}`, libelleDeLaValeur(e, x, cat), poser(x), v === x)),
    ], 'liste'), ...(sous ? dotation(sous) : [])];
  };
  return [
    ...etapes,
    choix('carriere/ajouter', t('ecran.editeur.carriere.ajouter'), collectionDuCatalogue('careers', cat).filter((c) => !(c.id in p.carrieres) && (!espece || carriereOuverteA(c, espece, cat)))
      .map((c) => {
        const carrieres = { ...p.carrieres, [c.id]: garanti(premierNiveau(c.id, cat), c.id, 'premier niveau de la carrière').level };
        return boutonDEdition(`carriere/ajouter/${c.id}`, c.label, ecrire({ ...p, carrieres, dotationsDeCarriere: undefined }), false, refusDeTenue ?? (c.prolonge ? refusDuRang(carrieres) : null));
      }), 'liste'),
    ...(actuelle ? emplacementsDeDotation(dotationsDuPnj(actuelle.id, actuelle.niveau, cat)).filter(estEmplacementRacine).flatMap(dotation) : []),
  ];
}

/** Le profil porté du personnage `ent` de la session `s`, s'il porte une fiche (`ficheEditee`, `ficheDuCombattant`) : d'un
 *  PNJ de carrière, ou créé façon PJ (`heros.carrieres`, #5704), le Niveau atteint de sa carrière actuelle et son Statut ; ses Caractéristiques et ses Blessures, ses
 *  Compétences à la valeur de leur Test, ses Talents, ses possessions et ses mentions, une ligne par nature. */
function profilDeLEntite(s: SessionDEdition, ent: Scene['entities'][number]): Ligne[] {
  const scene = sceneEditee(s);
  const porte = ficheEditee(ent, projetEdite(s).narratif, s.catalogue);
  const fiche = porte && ficheDuCombattant(porte, (id) => {
    const e = scene.entities.find((x) => x.id === id);
    return e && nomALEcran(s, e);
  }, s.catalogue);
  if (!fiche) return [];
  const actuelle = carriereActuelle(ent.heros ?? parcoursDe(ent) ?? { carrieres: {} });
  const niveau = actuelle && levelsForCareer(actuelle.id, s.catalogue).find((l) => l.level === actuelle.niveau);
  const liste = (cle: 'competences' | 'talents' | 'possessions', elements: string[]) => ligne(`profil/${cle}`, t(`ecran.editeur.profil.${cle}`, { liste: elements.join(', ') || t('ecran.editeur.profil.aucun') }));
  return [
    ...(niveau ? [ligne('profil/statut', t('ecran.editeur.profil.statut', { niveau: niveau.label, statut: libelleDuStatut(niveau.status) }))] : []),
    ligne('profil/caracteristiques', t('ecran.editeur.profil.caracteristiques', { liste: fiche.caracteristiques.map((c) => `${c.abrege} ${c.valeur}`).join(' · '), blessures: fiche.blessures[1] })),
    liste('competences', fiche.competences.map((c) => `${c.libelle} ${c.valeur}`)),
    liste('talents', fiche.talents.map((x) => (x.fois > 1 ? `${x.libelle} ×${x.fois}` : x.libelle))),
    liste('possessions', fiche.possessions.map((x) => (x.nombre > 1 ? `${x.libelle} (${x.nombre})` : x.libelle))),
    ...fiche.mentions.map((m) => ligne(`profil/mentions/${m.nature}`, t('ecran.editeur.profil.mentions', { nature: m.titre, liste: m.mentions.map((x) => (x.nombre > 1 ? `${x.libelle} (${x.nombre})` : x.libelle)).join(', ') }))),
  ];
}

/** Les sorts du personnage `ent` de la session `s`, lus sur sa fiche (`ficheEditee`), s'il en a une : ceux que son profil
 *  imprime ; sinon, s'il a une liste de sorts (`listesDeSorts`), ses sorts au combat, choisis et tirés (`sortsDuPnj`).
 *  Les sorts choisis s'écrivent au formulaire tiré du schéma (`formulaireDe`). */
function sorts(s: SessionDEdition, ent: Scene['entities'][number]): Ligne[] {
  const fiche = ficheEditee(ent, projetEdite(s).narratif, s.catalogue);
  if (!fiche) return [];
  const liste = (ids: readonly string[]) => ids.map((id) => entreeDe('spells', id, s.catalogue)?.label ?? id).join(', ') || t('ecran.editeur.profil.aucun');
  const imprimes = sortsImprimes(fiche.porteurDeFiche, s.catalogue);
  if (imprimes) return [ligne('sorts/imprimes', t('ecran.editeur.sorts.imprimes', { liste: liste(imprimes) }))];
  return listesDeSorts(fiche, s.catalogue).length ? [ligne('sorts/connus', t('ecran.editeur.sorts.connus', { liste: liste(fiche.spells ?? []) }))] : [];
}

export const retirerLEntite = (libelle = t('ecran.editeur.inspecteur.supprimer')) =>
  boutonDEdition('entite/supprimer', libelle, { geste: 'supprimer' });

/** Le pion choisi de la rencontre `combat` : son nom, son camp, le retirer de la scène. MyEdO/game#6787, MyEdO/game#7507 */
export function inspecteurDuPion(s: SessionDEdition, combat: string | null): ZonesDeLEditeur['editeur.inspecteur'] {
  const pion = pionsDuPlacement(s, combat).find((p) => p.choisi);
  if (!pion) return [];
  const camp = (cle: 'ennemi' | 'allie', libelle: string, presse: boolean) =>
    boutonDEdition(`pion/${cle}`, libelle, { geste: 'membre', patch: { rencontre: combat, camp: cle } }, presse);
  return [
    ligne('pion', pion.nom),
    choix('pion/camp', t('ecran.editeur.placement.camp'), [
      camp('ennemi', t('ecran.editeur.placement.adversaire'), pion.camp === 'ennemi'), camp('allie', t('ecran.editeur.rencontre.allie'), pion.camp === 'heros'),
    ]),
    retirerLEntite(t('ecran.editeur.inspecteur.retirer')),
  ];
}

/** Les rencontres du personnage `ent` de la session `s` : dans chacune, enrôlé ou non, ennemi ou allié, piloté par l'IA
 *  s'il est allié ; l'enrôler dans une rencontre neuve. */
export function rencontres(s: SessionDEdition, ent: Scene['entities'][number]): (Choix | Bouton)[] {
  return [
    ...sceneEditee(s).encounters.map((enc) => {
      const m = enc.members?.find((mm) => mm.entityId.id === ent.id);
      const membre = (patch: Omit<Extract<GesteDEdition, { geste: 'membre' }>['patch'], 'rencontre'>): GesteDEdition => ({ geste: 'membre', patch: { rencontre: enc.id, ...patch } });
      const id = `rencontre/${enc.id}`;
      return choix(id, t('ecran.editeur.rencontre', { id: enc.id }), [
        boutonDEdition(`${id}/enrole`, t('ecran.editeur.rencontre.enrole'), membre({ enrole: !m }), !!m),
        ...(m ? [
          boutonDEdition(`${id}/ennemi`, t('ecran.editeur.rencontre.ennemi'), membre({ camp: 'ennemi' }), m.side !== 'allie'),
          boutonDEdition(`${id}/allie`, t('ecran.editeur.rencontre.allie'), membre({ camp: 'allie' }), m.side === 'allie'),
        ] : []),
        ...(m?.side === 'allie' ? [boutonDEdition(`${id}/ia`, t('ecran.editeur.rencontre.ia'), membre({ ia: !m.ai }), !!m.ai)] : []),
      ]);
    }),
    boutonDEdition('rencontre/neuve', t('ecran.editeur.rencontre.neuve'), { geste: 'membre', patch: { rencontre: null, enrole: true } }),
  ];
}

/** L'inspecteur de l'entrée sélectionnée de la session `s` : son nom, sa couche ; la supprimer. */
function inspecteurDEntree(s: SessionDEdition, entree: { nom: string; z: number }): (Choix | Bouton | Formulaire)[] {
  return [
    formulaireDuNom(entree.nom, false),
    choixDeLaCouche(s, 'entree/couche', entree.z, (z) => ({ geste: 'entree', z })),
    boutonDEdition('entree/supprimer', t('ecran.editeur.inspecteur.supprimer'), { geste: 'supprimer' }),
  ];
}

/** Les lieux de repos qu'une scène ou une zone de repos offre. */
const LIEUX = ['auberge', 'maison', 'camp'] as const;


/** Les cases du rectangle `r`, ligne à ligne. */
const casesDuRect = (r: RectDeCases): { x: number; y: number }[] =>
  Array.from({ length: r.w * r.h }, (_, i) => ({ x: r.x + (i % r.w), y: r.y + Math.floor(i / r.w) }));

/** Une zone de la scène telle que l'éditeur la lit : sa sélection, sa sorte, son nom (l'id d'un déclencheur, le
 *  libellé d'une zone d'effet), son rectangle, sa couche et ses cases (`sceneZoneTiles` d'une zone d'effet). */
interface ZoneLue {
  sel: Sel;
  sorte: SorteDeZone;
  nom: string;
  rect: RectDeCases;
  z: number;
  cases: { x: number; y: number }[];
}

/** Les zones de la scène `scene` : ses déclencheurs, ses zones de repos, puis ses zones d'effet. */
function zonesLues(scene: Scene): ZoneLue[] {
  return [
    ...scene.triggers.map((tr) => ({ sel: { type: 'trigger' as const, id: tr.id }, sorte: 'declencheur' as const, nom: tr.id, rect: tr.rect, z: tr.rect.z ?? 0, cases: casesDuRect(tr.rect) })),
    ...(scene.restZones ?? []).map((r, idx) => ({
      sel: { type: 'restZone' as const, idx }, sorte: 'repos' as const, nom: t('ecran.editeur.zone.sorte.repos'), rect: r.rect, z: r.rect.z ?? 0, cases: casesDuRect(r.rect),
    })),
    ...(scene.effectZones ?? []).map((ez) => ({
      sel: { type: 'effectZone' as const, id: ez.id }, sorte: isRoomZone(ez) ? 'piece' as const : 'zone' as const, nom: ez.label, rect: effectZoneRect(ez.area), z: ez.z ?? 0, cases: sceneZoneTiles(ez),
    })),
  ];
}

/** Les ouvrages du corps actif de la session `s` sur sa carte : les parties de chaque étage, puis ses masses de toiture
 *  posées à la main (une masse dérivée se règle sur le corps). */
function ouvragesLus(s: SessionDEdition): ZoneLue[] {
  const corps = corpsActif(s);
  if (!corps) return [];
  return [
    ...corps.storeys.flatMap((e) => e.parts.map((p) => ({ sel: { type: 'architecturePart' as const, bodyId: corps.id, storeyId: e.id, id: p.id }, sorte: 'partie' as const, nom: p.id, rect: p.foot, z: e.z, cases: casesDuRect(p.foot) }))),
    ...corps.masses.filter((m) => !m.derived).map((m) => {
      const sel = { type: 'roofSection' as const, bodyId: corps.id, id: m.id };
      return { sel, sorte: 'masse' as const, nom: m.id, rect: selRect(sceneEditee(s), sel)!, z: m.z, cases: m.footprint.flatMap(casesDuRect) };
    }),
  ];
}

/** Les pièces de la couche `z` qu'un étage ou une façade révèle (`roomZoneIds`). */
const piecesDeLaCouche = (scene: Scene, z: number) => (scene.effectZones ?? []).filter((zone) => isRoomZone(zone) && (zone.z ?? 0) === z);

/** L'inspecteur de la sélection d'architecture de la session `s`, vide hors d'elle. D'un corps : son nom, son type de
 *  bâtiment, son nombre d'étages ; d'un étage : sa couche, les pièces qu'il révèle ; d'une partie, la poignée qui la
 *  redimensionne ; chacun se supprime, l'étage sauf le dernier du corps. */
function inspecteurDArchitecture(s: SessionDEdition): (Choix | Ligne | Bouton | Formulaire)[] {
  const scene = sceneEditee(s);
  const sel = s.sel;
  const corps = corpsActif(s);
  const supprimer = (refus: string | null = null) => boutonDEdition('architecture/supprimer', t('ecran.editeur.inspecteur.supprimer'), { geste: 'supprimer' }, false, refus);
  if (sel?.type === 'architectureBody' && corps) {
    const styles = Object.values(buildingsMeta(s.catalogue));
    return [
      formulaireDuNom(corps.label, true),
      choix('corps/style', t('ecran.editeur.corps.style'), [
        boutonDEdition('corps/style/aucun', t('ecran.editeur.corps.style.aucun'), { geste: 'architecture', patch: { style: null } }, corps.style === undefined),
        ...styles.map((m) => boutonDEdition(`corps/style/${m.id}`, m.label, { geste: 'architecture', patch: { style: { id: m.id } } }, corps.style?.id === m.id)),
      ], 'liste'),
      ligne('corps/etages', t('ecran.editeur.corps.etages', { n: corps.storeys.length, s: pluriel(corps.storeys.length) })),
      ...toitureDuCorps(scene, corps, s.catalogue),
      supprimer(),
    ];
  }
  if (sel?.type === 'architectureStorey' && corps) {
    const etage = corps.storeys.find((e) => e.id === sel.id)!;
    const pieces = piecesDeLaCouche(scene, etage.z);
    const basculer = (id: string) => (etage.roomZoneIds.includes(id) ? etage.roomZoneIds.filter((p) => p !== id) : [...etage.roomZoneIds, id]);
    return [
      ligne('etage', t('ecran.editeur.etage', { id: etage.id, z: etage.z })),
      pieces.length
        ? choix('etage/pieces', t('ecran.editeur.pieces'), pieces.map((p) => boutonDEdition(`etage/pieces/${p.id}`, p.label, { geste: 'architecture', patch: { pieces: basculer(p.id) } }, etage.roomZoneIds.includes(p.id))))
        : ligne('etage/pieces', t('ecran.editeur.pieces.aucune')),
      supprimer(corps.storeys.length > 1 ? null : t('ecran.editeur.etage.dernier')),
    ];
  }
  if (sel?.type === 'facadeSection' && corps) return [...inspecteurDeFacade(scene, corps, corps.facades.find((f) => f.id === sel.id)!, s.catalogue), supprimer()];
  if (sel?.type === 'roofSection' && corps) return [ligne('architecture/poignee', t('ecran.editeur.zone.poignee')), ...reglagesDeLaMasse(corps, corps.masses.find((m) => m.id === sel.id)!, s.catalogue), supprimer()];
  if (sel?.type === 'architecturePart') return [ligne('architecture/poignee', t('ecran.editeur.zone.poignee')), supprimer()];
  return [];
}

/** Les pas des réglettes de la pente d'un toit, en degrés, du comble d'un corps et des niveaux d'une masse. */
const PAS_DE_PENTE: Pas = { pas: 5, unite: '°', ...PENTE_TOIT_DEG };
const PAS_D_ETAGE: Pas = { pas: 1, unite: '', min: 1, max: Infinity };

type Corps = NonNullable<ReturnType<typeof corpsActif>>;
type Toiture = NonNullable<Extract<GesteDEdition, { geste: 'architecture' }>['patch']['toiture']>;
type ReglageDeMasse = NonNullable<Extract<GesteDEdition, { geste: 'architecture' }>['patch']['masse']>;

/** Le pas d'une réglette, l'unité qu'affichent ses boutons (le pas multiplié par `facteur`), et ses bornes. */
interface Pas { pas: number; unite: string; facteur?: number; min: number; max: number }

/** Une réglette `id` : sa ligne `texte`, moins et plus au pas `p` depuis `v` (au centième), chacun jouant `jeu` de la
 *  valeur visée, refusés à la borne, et, si `defaut` est donné, son bouton `libelle`, qui joue `jeu`, pressé quand la
 *  valeur est le défaut. */
function reglette(id: string, texte: string, v: number, p: Pas, jeu: (v: number) => GesteDEdition, defaut?: { libelle: string; jeu: GesteDEdition; presse: boolean }): (Ligne | Bouton)[] {
  const vers = (sens: number) => Math.min(p.max, Math.max(p.min, Math.round((v + sens * p.pas) * 100) / 100));
  const affiche = { pas: Math.round(p.pas * (p.facteur ?? 1) * 100) / 100, unite: p.unite };
  return [
    ligne(id, texte),
    boutonDEdition(`${id}/moins`, t('ecran.editeur.reglette.moins', affiche), jeu(vers(-1)), false, v <= p.min ? t('ecran.editeur.reglette.auMinimum') : null),
    boutonDEdition(`${id}/plus`, t('ecran.editeur.reglette.plus', affiche), jeu(vers(1)), false, v >= p.max ? t('ecran.editeur.reglette.auMaximum') : null),
    ...(defaut ? [boutonDEdition(`${id}/defaut`, defaut.libelle, defaut.jeu, defaut.presse)] : []),
  ];
}

/** Le choix du côté d'égout bas d'un appentis : à déclarer (`null`), ou chacun des côtés du schéma (`eaveSideSchema`). */
const choixDEgout = (id: string, cote: string | undefined, jeu: (c: (typeof COTES_D_EGOUT)[number] | null) => GesteDEdition): Choix =>
  choix(id, t('ecran.editeur.toiture.egout'), [null, ...COTES_D_EGOUT].map((c) => boutonDEdition(`${id}/${c ?? 'aucun'}`, t(`ecran.editeur.toiture.egout.${c ?? 'aucun'}`), jeu(c), (cote ?? null) === c)));

/** La couverture `material` : le bouton qui la fait suivre, s'il est donné (pressé sans couverture), puis chaque matière
 *  couvrante. */
const choixDeCouverture = (id: string, material: { id: string } | undefined, jeu: (m: { id: string }) => GesteDEdition, suit: GesteDEdition | null, cat: Catalogue): Choix =>
  choix(id, t('ecran.editeur.toiture.couverture'), [
    ...(suit ? [boutonDEdition(`${id}/suit`, t('ecran.editeur.toiture.suit'), suit, material === undefined)] : []),
    ...matieresDuCatalogue('roof', cat).filter((m) => m.couverture).map((m) => boutonDEdition(`${id}/${m.id}`, m.label, jeu({ id: m.id }), material?.id === m.id)),
  ], 'liste');

/** La toiture du corps `corps` : celle qui s'applique, puis chaque champ de son intention, profil, côté d'égout d'un
 *  appentis, pente, comble et couverture, chacun réglé ou suivant (`toitureEffective`) ; ses exclusions, chacune à
 *  retirer. */
function toitureDuCorps(scene: Scene, corps: Corps, cat: Catalogue): (Choix | Ligne | Bouton)[] {
  const effective = toitureEffective(scene, corps, cat);
  const rd = corps.roofDefaults;
  const sur = (toiture: Toiture): GesteDEdition => ({ geste: 'architecture', patch: { toiture } });
  const couverture = matieresDuCatalogue('roof', cat).find((m) => m.couverture && m.id === effective.material.id)?.label ?? effective.material.id;
  return [
    ligne('toiture', t('ecran.editeur.toiture', { couverture, pente: effective.penteReference, comble: effective.riseMaxStoreys })),
    choix('toiture/profil', t('ecran.editeur.toiture.profil'), [
      boutonDEdition('toiture/profil/suit', t('ecran.editeur.toiture.suitLaPortee'), sur({ profile: null }), rd?.profile === undefined),
      ...PROFILS_DE_TOIT.map(([p, libelle]) => boutonDEdition(`toiture/profil/${p}`, libelle, sur({ profile: p }), rd?.profile === p)),
    ], 'liste'),
    ...(effective.profile === 'shed' ? [choixDEgout('toiture/egout', rd?.eaveSide, (c) => sur({ eaveSide: c }))] : []),
    ...reglette('toiture/pente', t('ecran.editeur.toiture.pente', { v: rd?.pitchDeg ?? effective.penteReference }), rd?.pitchDeg ?? effective.penteReference, PAS_DE_PENTE,
      (v) => sur({ pitchDeg: v }), { libelle: t('ecran.editeur.toiture.suit'), jeu: sur({ pitchDeg: null }), presse: rd?.pitchDeg === undefined }),
    ...reglette('toiture/comble', t('ecran.editeur.toiture.comble', { v: effective.riseMaxStoreys }), effective.riseMaxStoreys, PAS_D_ETAGE,
      (v) => sur({ riseMaxStoreys: v }), { libelle: t('ecran.editeur.toiture.suit'), jeu: sur({ riseMaxStoreys: null }), presse: rd?.riseMaxStoreys === undefined }),
    choixDeCouverture('toiture/couverture', rd?.material, (m) => sur({ material: m }), sur({ material: null }), cat),
    ...(corps.roofExclusions ?? []).flatMap((ex, i) => [
      ligne(`toiture/exclusion/${i}`, t('ecran.editeur.toiture.exclusion', { ...ex.rect, z: ex.z })),
      boutonDEdition(`toiture/exclusion/${i}/retirer`, t('ecran.editeur.toiture.exclusion.retirer'), { geste: 'architecture', patch: { retirerExclusion: i } }),
    ]),
  ];
}

/** Les réglages de la masse de toiture `masse` du corps `corps` : son étage sommet, ses niveaux, son profil, l'axe de
 *  son faîtage, le côté d'égout d'un appentis, sa pente et sa couverture. */
function reglagesDeLaMasse(corps: Corps, masse: Corps['masses'][number], cat: Catalogue): (Choix | Ligne | Bouton)[] {
  const sur = (m: ReglageDeMasse): GesteDEdition => ({ geste: 'architecture', patch: { masse: m } });
  return [
    choix('masse/couche', t('ecran.editeur.masse.sommet'), corps.storeys.map((e) => e.z).sort((a, b) => a - b)
      .map((z) => boutonDEdition(`masse/couche/${z}`, t('ecran.editeur.couche', { z }), { geste: 'architecture', patch: { z } }, masse.z === z))),
    ...reglette('masse/niveaux', t('ecran.editeur.masse.niveaux', { v: masse.levels }), masse.levels, PAS_D_ETAGE, (v) => sur({ levels: v })),
    choix('masse/profil', t('ecran.editeur.toiture.profil'), PROFILS_DE_TOIT.map(([p, libelle]) => boutonDEdition(`masse/profil/${p}`, libelle, sur({ profile: p }), masse.profile === p)), 'liste'),
    choix('masse/faitage', t('ecran.editeur.masse.faitage'), ([null, 'x', 'y'] as const).map((a) => boutonDEdition(`masse/faitage/${a ?? 'auto'}`, t(`ecran.editeur.masse.faitage.${a ?? 'auto'}`), sur({ ridge: a }), (masse.ridge ?? null) === a))),
    ...(masse.profile === 'shed' ? [choixDEgout('masse/egout', masse.eaveSide, (c) => sur({ eaveSide: c }))] : []),
    ...reglette('masse/pente', t('ecran.editeur.toiture.pente', { v: masse.pitchDeg }), masse.pitchDeg, PAS_DE_PENTE, (v) => sur({ pitchDeg: v })),
    choixDeCouverture('masse/couverture', masse.material, (m) => sur({ material: m }), null, cat),
  ];
}

/** Le pas des réglettes de position et de largeur d'une ouverture, en fraction de l'arête, affiché en pourcents. */
const PAS_D_OUVERTURE = 0.05;

/** L'inspecteur de la façade `facade` du corps `corps` : son apparence en liste, son étage parmi ceux du corps, chacune
 *  de ses ouvertures (sa sorte ; sa position et sa largeur à la réglette, ou le défaut du rendu ; son apparence en
 *  liste, le défaut du rendu ou l'une de celles que sa sorte nomme, `apparencesDeLOuverture` ; la retirer), en ajouter
 *  une (refusé sans arête), les pièces de son étage qu'elle révèle. */
function inspecteurDeFacade(scene: Scene, corps: NonNullable<ReturnType<typeof corpsActif>>, facade: NonNullable<ReturnType<typeof corpsActif>>['facades'][number], cat: Catalogue): (Choix | Ligne | Bouton)[] {
  const sur = (patch: Extract<GesteDEdition, { geste: 'architecture' }>['patch']): GesteDEdition => ({ geste: 'architecture', patch });
  const pieces = piecesDeLaCouche(scene, facade.z);
  const revelees = facade.roomZoneIds ?? [];
  const basculer = (id: string) => (revelees.includes(id) ? revelees.filter((p) => p !== id) : [...revelees, id]);
  const ouvertures = (facade.features ?? []).flatMap((o) => {
    const id = `baie/${o.id}`;
    const jeu = (patch: Extract<GesteDEdition, { geste: 'baie' }>['patch']): GesteDEdition => ({ geste: 'baie', id: o.id, patch });
    const regler = (cle: 'offset' | 'width', champ: 'position' | 'largeur') => {
      const v = o[cle] ?? DEFAUTS_D_OUVERTURE[cle];
      const texte = t(`ecran.editeur.baie.${champ}`, { v: Math.round(v * 100) }) + (o[cle] === undefined ? ` ${t('ecran.editeur.baie.defaut')}` : '');
      return reglette(`${id}/${champ}`, texte, v, { pas: PAS_D_OUVERTURE, unite: ' %', facteur: 100, ...BORNES_D_OUVERTURE[cle] }, (x) => jeu({ [champ]: x }),
        { libelle: t('ecran.editeur.baie.auDefaut'), jeu: jeu({ [champ]: null }), presse: o[cle] === undefined });
    };
    return [
      choix(`${id}/sorte`, t('ecran.editeur.baie', { id: o.id }), SORTES_D_OUVERTURE.map(([k, libelle]) => boutonDEdition(`${id}/sorte/${k}`, libelle, jeu({ sorte: k }), o.kind === k)), 'liste'),
      ...regler('offset', 'position'),
      ...regler('width', 'largeur'),
      choix(`${id}/apparence`, t('ecran.editeur.baie.apparence'), [
        boutonDEdition(`${id}/apparence/defaut`, t('ecran.editeur.baie.auDefaut'), jeu({ apparence: null }), o.appearance === undefined),
        ...apparencesDeLOuverture(o.kind, cat).map((a) => boutonDEdition(`${id}/apparence/${a.id}`, a.label, jeu({ apparence: a.id }), o.appearance === a.id)),
      ], 'liste'),
      boutonDEdition(`${id}/retirer`, t('ecran.editeur.baie.retirer'), jeu(null)),
    ];
  });
  return [
    choix('facade/apparence', t('ecran.editeur.facade.apparence'), [
      ...FACADE_APPEARANCE_IDS.map((a) => boutonDEdition(`facade/apparence/${a}`, a, sur({ apparence: a }), facade.appearance === a)),
      ...apparencesCrenelables(cat).map((a) => boutonDEdition(`facade/apparence/${a.id}`, a.label, sur({ apparence: a.id }), facade.appearance === a.id)),
    ], 'liste'),
    choix('facade/couche', t('ecran.editeur.entite.couche'), corps.storeys.map((e) => e.z).sort((a, b) => a - b).map((z) => boutonDEdition(`facade/couche/${z}`, t('ecran.editeur.couche', { z }), sur({ z }), facade.z === z))),
    ...ouvertures,
    boutonDEdition('baie/ajouter', t('ecran.editeur.baie.ajouter'), { geste: 'baie', id: null, patch: null }, false, facade.edges[0] ? null : t('ecran.editeur.baie.sansArete')),
    pieces.length
      ? choix('facade/pieces', t('ecran.editeur.pieces'), pieces.map((p) => boutonDEdition(`facade/pieces/${p.id}`, p.label, sur({ pieces: basculer(p.id) }), revelees.includes(p.id))))
      : ligne('facade/pieces', t('ecran.editeur.pieces.aucune')),
  ];
}

/** L'emprise au pinceau de la zone d'effet `zoneId` : y ajouter des cases, en retirer (l'outil d'emprise armé dans ce
 *  sens, pressé). */
function emprise(zoneId: string, outil: SessionDEdition['outil']): Choix[] {
  const sens = outil.mode === 'casesDeZone' && outil.zoneId === zoneId ? outil.paint : null;
  return [choix('emprise', t('ecran.editeur.zone.emprise'), (['add', 'remove'] as const).map((paint) =>
    boutonDEdition(`emprise/${paint}`, t(`ecran.editeur.zone.emprise.${paint}`), { geste: 'outil', outil: { mode: 'casesDeZone', zoneId, paint } }, sens === paint)))];
}

/** Le porteur des valeurs qu'écrit un formulaire tiré du schéma (`{ geste: 'valeur' }`). */
type PorteurDeValeur = Extract<GesteDEdition, { geste: 'valeur' }>['porteur'];

/** L'écrivain du porteur `porteur` (`EcrivainDuFormulaire`) : chaque geste de ses boutons se joue en geste d'édition. */
const ecrivainDe = (porteur: PorteurDeValeur, branches?: readonly string[]): EcrivainDuFormulaire<PorteurDeValeur> => ({ porteur, emballe: (edition) => ({ edition }), ...(branches ? { branches } : {}) });

/** Les éléments du formulaire tiré du schéma (`formulaireDe`) du porteur `porteur`, de donnée `donnee`, dans le cadre de
 *  la session `s` (`elementsDuFormulaireTire`), sa saisie de texte optionnelle là où le retrait de son champ s'écrit
 *  (`retraitOffert`), après ses retraits déclarés (`retraitsDuPorteur`). */
function formulaireDuPorteur<S extends SorteDePorteur>(s: SessionDEdition, porteur: { sorte: S; id: string }, donnee: DonneeDuPorteur[S], branches?: readonly string[]): (Choix | Ligne | Bouton | Formulaire)[] {
  const cadre = cadreDeLaSession(s);
  return elementsDuFormulaireTire(ecrivainDe(porteur, branches), formulaireDe(porteur.sorte, donnee, cadre), donnee, retraitOffert(porteur.sorte, donnee, cadre), retraitsDuPorteur(porteur.sorte, donnee));
}

/** L'inspecteur de la zone sélectionnée `zone` de la session `s` : la poignée qui la redimensionne ; d'un déclencheur,
 *  son nom ; d'une zone d'effet, son nom, son identifiant, sa nature, sa forme, son emprise au pinceau et toute son aire
 *  rendue, si elle coupe la ligne de vue, si elle barre le passage, les entrées de fiche qu'elle couvre, et le formulaire
 *  tiré du schéma de son Test de traversée et de ses effets à la traversée et à chaque Round (`formulaireDe`) ; sa couche ;
 *  d'un déclencheur, s'il ne joue qu'une fois, les entrées de fiche qu'il couvre et le formulaire tiré du schéma de sa
 *  condition d'entrée et de son flux ; d'une zone de repos, ses lieux et
 *  sa qualité ; la supprimer. */
function inspecteurDeZone(s: SessionDEdition, zone: ZoneLue, branches?: readonly string[]): (Choix | Ligne | Bouton | Formulaire)[] {
  const scene = sceneEditee(s);
  const sur = (patch: PatchDeZone): GesteDEdition => ({ geste: 'zone', patch });
  const sel = zone.sel;
  const propre: (Choix | Ligne | Bouton | Formulaire)[] = [];
  if (sel?.type === 'effectZone') {
    const ez = scene.effectZones!.find((z) => z.id === sel.id)!;
    propre.push(
      formulaireDuNom(ez.label, false),
      formulaireDeLIdentifiant(ez.id),
      choix('zone/nature', t('ecran.editeur.zone.nature'), ([null, 'interior', 'exterior'] as const).map((n) =>
        boutonDEdition(`zone/nature/${n ?? 'aucune'}`, t(`ecran.editeur.zone.nature.${n ?? 'aucune'}`), sur({ presentation: n }), (ez.presentation ?? null) === n))),
      choix('zone/forme', t('ecran.editeur.zone.forme'), (['rect', 'disc'] as const).map((f) =>
        boutonDEdition(`zone/forme/${f}`, t(`ecran.editeur.zone.forme.${f}`), sur({ forme: f }), ez.area.kind === f))),
      ...emprise(ez.id, s.outil),
      boutonDEdition('zone/pleine', t('ecran.editeur.zone.emprise.pleine'), sur({ pleine: true }), false, ez.tiles ? null : t('ecran.editeur.zone.emprise.dejaPleine')),
      boutonDEdition('zone/blocksLoS', t('ecran.editeur.zone.blocksLoS'), sur({ blocksLoS: !ez.blocksLoS }), !!ez.blocksLoS),
      boutonDEdition('zone/barriere', t('ecran.editeur.zone.barriere'), sur({ barriere: !ez.barriere }), !!ez.barriere),
      ...couverture(s, 'zone/couvre', ez.couvre, (couvre) => sur({ couvre })),
      ...formulaireDuPorteur(s, { sorte: 'zone', id: ez.id }, ez, branches),
    );
  }
  propre.push(choixDeLaCouche(s, 'zone/couche', zone.z, (z) => sur({ z })));
  if (sel?.type === 'trigger') {
    const declencheur = scene.triggers.find((tr) => tr.id === sel.id)!;
    return [ligne('zone/poignee', t('ecran.editeur.zone.poignee')), ...inspecteurDuPorteur(s, 'zone', { sorte: 'declencheur', id: declencheur.id }, [
      ...propre,
      boutonDEdition('zone/uneFois', t('ecran.editeur.zone.uneFois'), sur({ once: !declencheur.once }), !!declencheur.once),
      ...couverture(s, 'zone/couvre', declencheur.couvre, (couvre) => sur({ couvre })),
    ], true, branches)];
  }
  if (sel?.type === 'restZone') {
    const repos = scene.restZones![sel.idx];
    propre.push(
      choix('zone/lieux', t('ecran.editeur.zone.lieux'), LIEUX.map((l) => boutonDEdition(`zone/lieux/${l}`, t(`ecran.editeur.zone.lieu.${l}`), sur({ lieux: { [l]: !repos.places[l] } }), !!repos.places[l]))),
      choix('zone/qualite', t('ecran.editeur.zone.qualite'), QUALITES_DE_REPOS.map(([q, libelle]) => boutonDEdition(`zone/qualite/${q}`, libelle, sur({ qualite: q }), (repos.quality ?? 'normale') === q))),
    );
  }
  return [ligne('zone/poignee', t('ecran.editeur.zone.poignee')), ...propre, boutonDEdition('zone/supprimer', t('ecran.editeur.inspecteur.supprimer'), { geste: 'supprimer' })];
}

/** Pourquoi rien ne se colle dans la session `s` : la case pointée n'est pas sur la couche éditée ; `null` si elle l'est. */
const refusHorsCouche = (s: SessionDEdition): string | null => (s.pointee?.z !== s.z ? t('ecran.editeur.coller.horsCouche') : null);

/** Dupliquer l'entité sélectionnée de la session `s`, refusé de `sansChoix` sans elle. */
const dupliquer = (s: SessionDEdition, sansChoix: string): Bouton =>
  boutonDEdition('dupliquer', t('ecran.editeur.dupliquer'), { geste: 'dupliquer' }, false, entiteDeLaSelection(sceneEditee(s), s.sel) ? null : sansChoix);

/** Copier l'entité sélectionnée de la session `s`, la coller sur la case pointée, la dupliquer. */
function presse(s: SessionDEdition): Bouton[] {
  const choisie = entiteDeLaSelection(sceneEditee(s), s.sel) ? null : t('ecran.editeur.presse.aucune');
  const coller = !s.presse ? t('ecran.editeur.coller.vide') : refusHorsCouche(s);
  return [
    boutonDEdition('copier', t('ecran.editeur.copier'), { geste: 'copier' }, false, choisie),
    boutonDEdition('coller', t('ecran.editeur.coller'), { geste: 'coller' }, false, coller),
    dupliquer(s, t('ecran.editeur.presse.aucune')),
  ];
}

/** Le pas des réglettes de l'allège et de la chute suspendue, en mètres, et leur plancher (`wallSegSchema`). */
const PAS_D_ALLEGE = 0.1;
const PAS_DE_SUSPENSION = 0.5;
const arrondi = (m: number) => Math.round(m * 100) / 100;

/** Le geste d'inspecteur qui écrit `patch` sur l'arête sélectionnée et, s'il est donné, pose le brouillon `brouillon`. */
const surLArete = (patch: PatchDArete | null, brouillon?: BrouillonDArete | null): GesteDEdition =>
  ({ geste: 'arete', ...(patch ? { patch } : {}), ...(brouillon !== undefined ? { brouillon } : {}) });

/** Les verrous `verrous` de la porte sélectionnée : de chacun, son genre, sa qualité hors d'une corde, d'une serrure sa clé
 *  parmi les objets du projet et si elle est magique, le retirer ; en ajouter un, une serrure de porte classique. */
function verrousDeLInspecteur(s: SessionDEdition, verrous: readonly Verrou[]): (Choix | Bouton)[] {
  const ecrire = (suite: readonly Verrou[]) => surLArete({ verrous: suite.length ? [...suite] : null, ...(suite.length ? { closed: true } : {}) });
  const { genre: genres, qualite: qualites } = verrouSchema.shape;
  const objets = objetsInstanciablesDuProjet(projetEdite(s).narratif, s.catalogue);
  return [
    ...verrous.flatMap((v, rang) => {
      const id = `arete/verrou/${rang}`;
      const avec = (suite: Verrou) => ecrire(verrous.map((x, i) => (i === rang ? suite : x)));
      const { qualite = 'classique', cle, genre: _genre, ...reste } = v;
      return [
        choix(`${id}/genre`, t('ecran.editeur.inspecteur.verrou', { n: rang + 1 }), [
          ...genres.options.map((g) => boutonDEdition(`${id}/genre/${g}`, libelleDeValeur(genres, g),
            avec({ ...reste, genre: g, ...(g === 'corde' ? {} : { qualite }), ...(g === 'serrure' && cle ? { cle } : {}) }), v.genre === g)),
          boutonDEdition(`${id}/magique`, t('ecran.editeur.inspecteur.verrou.magique'), avec(v.magique ? sansMagie(v) : { ...v, magique: true }), !!v.magique),
          boutonDEdition(`${id}/retirer`, t('ecran.editeur.inspecteur.verrou.retirer'), ecrire(verrous.filter((_, i) => i !== rang))),
        ]),
        ...(v.genre === 'corde' ? [] : [choix(`${id}/qualite`, t('ecran.editeur.inspecteur.verrou.qualite'),
          qualites.unwrap().options.map((q) => boutonDEdition(`${id}/qualite/${q}`, libelleDeValeur(qualites.unwrap(), q), avec({ ...v, qualite: q }), v.qualite === q)))]),
        ...(v.genre === 'serrure' ? [choix(`${id}/cle`, t('ecran.editeur.inspecteur.verrou.cle'), [
          boutonDEdition(`${id}/cle/aucune`, t('ecran.editeur.inspecteur.verrou.cle.aucune'), avec(sansCle(v)), !cle),
          ...objets.map((o) => boutonDEdition(`${id}/cle/${o.id}`, o.label, avec({ ...v, cle: { id: o.id } }), cle?.id === o.id)),
        ], 'liste')] : []),
      ];
    }),
    ...(verrous.length < VERROUS_AU_PLUS ? [boutonDEdition('arete/verrou/ajouter', t('ecran.editeur.inspecteur.verrou.ajouter'), ecrire([...verrous, { genre: 'serrure', qualite: 'classique' }]))] : []),
  ];
}
const sansCle = ({ cle: _cle, ...reste }: Verrou): Verrou => reste;
const sansMagie = ({ magique: _magique, ...reste }: Verrou): Verrou => reste;

/** L'inspecteur de l'arête sélectionnée de la session `s` (vide sans elle) : cloison ou porte ; d'une porte, fermée au
 *  départ et secrète, la difficulté de Perception et la face d'où elle se découvre, et ses verrous ; d'une cloison, fenêtre, volets
 *  clos ; d'une fenêtre ou d'une cloison à Structure, franchissable, la hauteur d'allège et la chute suspendue ; son matériau, son apparence, son escalade (échelle,
 *  paroi : difficulté, Grimpeur requis) ; la supprimer. Ce que le schéma exige sans valeur par défaut (la difficulté et
 *  la face d'une porte secrète, l'allège d'une croisée franchissable) attend au brouillon de la session, dit en alerte. */
function inspecteurDArete(s: SessionDEdition): (Choix | Ligne | Bouton)[] {
  const seg = segmentDeLaSelection(sceneEditee(s), s.sel);
  if (!seg) return [];
  const brouillon = s.brouillon ?? {};
  const avec = (b: BrouillonDArete) => (Object.keys(b).length ? b : null);
  const sans = <K extends keyof BrouillonDArete>(...cles: K[]) => avec(Object.fromEntries(Object.entries(brouillon).filter(([k]) => !cles.includes(k as K))));
  const bascule = (id: 'fermee' | 'secrete' | 'fenetre' | 'volets' | 'franchissable' | 'grimpeur', presse: boolean, jeu: GesteDEdition, refus: string | null = null) => boutonDEdition(`arete/${id}`, t(`ecran.editeur.inspecteur.${id}`), jeu, presse, refus);
  const porte = porteAuteur(seg);
  const elements: (Choix | Ligne | Bouton)[] = [
    choix('arete/sorte', t('ecran.editeur.inspecteur.sorte'), [
      boutonDEdition('arete/cloison', t('ecran.editeur.arete.wall'), surLArete({ door: null, closed: null }), !porte),
      boutonDEdition('arete/porte', t('ecran.editeur.arete.door'), surLArete({ door: true, window: null, shuttered: null, crossable: null, allege: null, suspendu: null }, sans('crossable')), porte),
    ]),
  ];
  if (porte) {
    const secret = secretAuteur(seg) ?? brouillon.secret;
    elements.push(
      bascule('fermee', !!seg.closed, surLArete({ closed: seg.closed ? null : true }), secretAuteur(seg) ? t('ecran.editeur.inspecteur.fermee.secrete') : null),
      bascule('secrete', !!secret, secret ? surLArete(secretAuteur(seg) ? { secret: null } : null, sans('secret')) : surLArete(null, { ...brouillon, secret: {} })),
    );
    if (secret) {
      const choisir = (v: Partial<NonNullable<BrouillonDArete['secret']>>) => {
        const suite = { ...secret, ...v };
        return suite.difficulty && suite.face
          ? surLArete({ secret: { difficulty: suite.difficulty, face: suite.face }, closed: true }, sans('secret'))
          : surLArete(null, { ...brouillon, secret: suite });
      };
      elements.push(
        choix('arete/perception', t('ecran.editeur.inspecteur.perception'), (Object.keys(DIFFICULTY_NAMES) as Difficulty[])
          .map((d) => boutonDEdition(`arete/perception/${d}`, libelleDeDifficulte(d, coeurDeLaPartie(catalogueDuProcessus())), choisir({ difficulty: d }), secret.difficulty === d)), 'liste'),
        choix('arete/face', t('ecran.editeur.inspecteur.face'), FACES_D_ARETE.map(([f, libelle]) => boutonDEdition(`arete/face/${f}`, libelle, choisir({ face: f }), secret.face === f))),
        ...(secret.difficulty && secret.face ? [] : [ligne('arete/secreteIncomplete', t('ecran.editeur.inspecteur.secrete.incomplete'), 'alerte')]),
      );
    }
    elements.push(...verrousDeLInspecteur(s, verrousAuteur(seg)));
  } else {
    elements.push(bascule('fenetre', !!seg.window, seg.window ? surLArete({ window: null }, seg.structure ? undefined : sans('crossable')) : surLArete({ window: true })));
    if (seg.window) elements.push(bascule('volets', !!seg.shuttered, surLArete({ shuttered: seg.shuttered ? null : true })));
    if (seg.window || seg.structure) {
      const franchissable = !!(seg.crossable || brouillon.crossable);
      elements.push(
        bascule('franchissable', franchissable, franchissable ? surLArete(seg.crossable ? { crossable: null } : null, sans('crossable')) : surLArete(null, { ...brouillon, crossable: true })),
      );
      if (franchissable) {
        const allege = seg.allege;
        const poserLAllege = (m: number) => surLArete({ crossable: true, allege: arrondi(Math.max(0, m)) }, sans('crossable'));
        elements.push(
          allege === undefined
            ? ligne('arete/allege', t('ecran.editeur.inspecteur.allege.manquante'), 'alerte')
            : ligne('arete/allege', t('ecran.editeur.inspecteur.allege', { m: String(allege) })),
          boutonDEdition('arete/allege/moins', t('ecran.editeur.inspecteur.moins', { pas: PAS_D_ALLEGE }), poserLAllege((allege ?? 0) - PAS_D_ALLEGE), false, allege ? null : t('ecran.editeur.inspecteur.auPlancher')),
          boutonDEdition('arete/allege/plus', t('ecran.editeur.inspecteur.plus', { pas: PAS_D_ALLEGE }), poserLAllege((allege ?? 0) + PAS_D_ALLEGE)),
        );
      }
      if (seg.crossable) {
        const suspendu = seg.suspendu;
        const poserLaChute = (m: number) => surLArete({ suspendu: arrondi(Math.max(PAS_DE_SUSPENSION, m)) });
        elements.push(
          ligne('arete/suspendu', suspendu === undefined ? t('ecran.editeur.inspecteur.suspendu.aucune') : t('ecran.editeur.inspecteur.suspendu', { m: String(suspendu) })),
          boutonDEdition('arete/suspendu/aucune', t('ecran.editeur.inspecteur.aucune'), surLArete({ suspendu: null }), false, suspendu === undefined ? t('ecran.editeur.inspecteur.suspendu.aucune') : null),
          boutonDEdition('arete/suspendu/moins', t('ecran.editeur.inspecteur.moins', { pas: PAS_DE_SUSPENSION }), poserLaChute((suspendu ?? 0) - PAS_DE_SUSPENSION), false, suspendu !== undefined && suspendu > PAS_DE_SUSPENSION ? null : t('ecran.editeur.inspecteur.auPlancher')),
          boutonDEdition('arete/suspendu/plus', t('ecran.editeur.inspecteur.plus', { pas: PAS_DE_SUSPENSION }), poserLaChute(suspendu === undefined ? PAS_DE_SUSPENSION : suspendu + PAS_DE_SUSPENSION)),
        );
      }
    }
  }
  const climb = seg.climb;
  elements.push(
    choix('arete/structure', t('ecran.editeur.structures'), [
      boutonDEdition('arete/structure/defaut', t('ecran.editeur.structure.defaut'), surLArete({ structure: null }), seg.structure === undefined),
      ...structuresDeLArete(porte ? 'door' : 'wall', s.catalogue).map((st) => boutonDEdition(`arete/structure/${st.id}`, st.label, surLArete({ structure: st.id }), seg.structure === st.id)),
    ], 'liste'),
    choix('arete/apparence', t('ecran.editeur.inspecteur.apparence'), [
      boutonDEdition('arete/apparence/derivee', t('ecran.editeur.inspecteur.apparence.derivee'), surLArete({ appearance: null }), seg.appearance === undefined),
      ...(s.catalogue['structureAppearance.json'] ?? []).map((a) => boutonDEdition(`arete/apparence/${a.id}`, a.label, surLArete({ appearance: a.id }), seg.appearance === a.id)),
    ], 'liste'),
    choix('arete/escalade', t('ecran.editeur.inspecteur.escalade'), [
      boutonDEdition('arete/escalade/non', t('ecran.editeur.inspecteur.escalade.non'), surLArete({ climb: null }), !climb),
      boutonDEdition('arete/escalade/echelle', t('ecran.editeur.inspecteur.escalade.echelle'), surLArete({ climb: { kind: 'ladder' } }), climb?.kind === 'ladder'),
      boutonDEdition('arete/escalade/paroi', t('ecran.editeur.inspecteur.escalade.paroi'), surLArete({ climb: { ...(climb?.kind === 'surface' ? climb : {}), kind: 'surface' } }), climb?.kind === 'surface'),
    ]),
  );
  if (climb?.kind === 'surface') {
    elements.push(
      choix('arete/escalade/difficulte', t('ecran.editeur.inspecteur.escalade.difficulte'), (Object.keys(DIFFICULTY_NAMES) as Difficulty[])
        .map((d) => boutonDEdition(`arete/escalade/difficulte/${d}`, libelleDeDifficulte(d, coeurDeLaPartie(catalogueDuProcessus())), surLArete({ climb: { ...climb, difficulty: d } }), (climb.difficulty ?? DIFFICULTE_PAR_DEFAUT) === d)), 'liste'),
      bascule('grimpeur', !!climb.requiresGrimpeur, surLArete({ climb: { kind: 'surface', ...(climb.difficulty ? { difficulty: climb.difficulty } : {}), ...(climb.requiresGrimpeur ? {} : { requiresGrimpeur: true }) } })),
    );
  }
  elements.push(boutonDEdition('arete/supprimer', t('ecran.editeur.inspecteur.supprimer'), { geste: 'supprimer' }));
  return elements;
}

/** La zone Logique de la session `s` : pour chaque sorte de porteur qui s'y liste (`FORMULAIRES`, `logique`) et vit dans
 *  le document ouvert (`accesDe`), le compte de ses porteurs, chacun en liste sous son identifiant (`idDuPorteur`), pressé
 *  s'il est sélectionné, qui le sélectionne ; quand sa sorte se crée par la table (`ECRITURES_DES_PORTEURS`, `creer`),
 *  « Ajouter », refusé avec la raison que la table dit (`refusDeCreer`), ou, de la sorte qui se crée avec l'identifiant
 *  qu'offre la sélection (`avecs`), la liste de ses identifiants offerts, d'id `logique/<sorte>/ajouter`, chacun un bouton
 *  `logique/<sorte>/ajouter/<identifiant>`, absente sans eux. #3606 décision 7 */
function logique(s: SessionDEdition): (Choix | Ligne | Bouton)[] {
  const choisi = porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s));
  const projet = projetEdite(s);
  const sceneId = idDeLaSceneEditee(s);
  return (Object.keys(FORMULAIRES) as SorteDePorteur[]).filter((sorte) => FORMULAIRES[sorte].logique && accesDe(sorte).document === s.document).flatMap((sorte) => {
    const acces = accesDe(sorte);
    const ids = porteursDuProjet(acces, projet, sceneId).map((d) => idDuPorteur(acces, d, sceneId));
    const texte = (suffixe: string) => `ecran.editeur.logique.${sorte}${suffixe}` as MsgKey;
    const { creer, refusDeCreer, avecs } = ECRITURES_DES_PORTEURS[sorte];
    const offerts = avecs?.(projet, sceneId, s.sel, s.entreesDeFiche) ?? [];
    const ajouts = !creer ? []
      : avecs ? (offerts.length ? [choix(`logique/${sorte}/ajouter`, t(texte('.avecs')), offerts.map((avec) => boutonDEdition(`logique/${sorte}/ajouter/${avec}`, t(texte('.avec'), { avec }), { geste: 'ajouter', sorte, avec })), 'liste')] : [])
        : [boutonDEdition(`logique/${sorte}/ajouter`, t(texte('.ajouter')), { geste: 'ajouter', sorte }, false, refusDeCreer?.(projet, sceneId, s.sel, s.catalogue) ?? null)];
    return [
      ligne(`logique/${sorte}`, t(texte(''), { n: ids.length })),
      ...(ids.length ? [choix(`logique/${sorte}/liste`, t(texte('.choisir')), ids.map((id) =>
        boutonDEdition(`logique/${sorte}/${id}`, id, { geste: 'selectionner', porteur: { sorte, id } }, choisi?.sorte === sorte && choisi.id === id)), 'liste')] : []),
      ...ajouts,
    ];
  });
}

/** L'inspecteur du porteur de formulaire `porteur` de la session `s`, ses éléments d'id `<prefixe>/…` : le formulaire
 *  qui le nomme, de son identifiant, quand sa sorte se renomme par la table (`ECRITURES_DES_PORTEURS`, `renommer`), au
 *  choix parmi le sien et ceux qu'elle offre à la création (`avecs`) quand elle en offre ; ses
 *  éléments `propres` ; le formulaire tiré du schéma de sa sorte (`formulaireDe`) ; le supprimer, refusé avec la raison
 *  du retrait (`refusDeRetrait`) quand sa sorte se retire par la table et que le retrait du porteur est demandé. #3606 */
function inspecteurDuPorteur(
  s: SessionDEdition,
  prefixe: string,
  porteur: { sorte: SorteDePorteur; id: string },
  propres: (Choix | Ligne | Bouton | Formulaire)[],
  avecRetrait = true,
  branches?: readonly string[],
): (Choix | Ligne | Bouton | Formulaire)[] {
  const donnee = porteurDuProjet(accesDe(porteur.sorte), projetEdite(s), idDeLaSceneEditee(s), porteur.id)!.donnee;
  const { renommer, retirer, avecs } = ECRITURES_DES_PORTEURS[porteur.sorte];
  const retrait = avecRetrait && dessine(branches, `${prefixe}/supprimer`)
    ? [boutonDEdition(`${prefixe}/supprimer`, t('ecran.editeur.inspecteur.supprimer'), { geste: 'supprimer' }, false, retirer ? refusDeRetrait(s) : null)]
    : [];
  const noms = avecs && [porteur.id, ...avecs(projetEdite(s), idDeLaSceneEditee(s), s.sel, s.entreesDeFiche)];
  return [
    ...(renommer ? [formulaireDuNom(porteur.id, false, noms)] : []),
    ...propres,
    ...formulaireDuPorteur(s, porteur, donnee, branches),
    ...retrait,
  ];
}

/** Le plus long extrait de la réplique d'un nœud que l'inspecteur du dialogue montre, en caractères (`coupeAuMot`). */
const LONGUEUR_DE_L_EXTRAIT = 60;

/** Les éléments propres du dialogue `dlg` : pour chacun de ses nœuds, sa ligne, le marqueur du départ, son
 *  identifiant, l'extrait de sa réplique et les nœuds où mènent ses réponses, puis le formulaire qui change son
 *  identifiant et celui de chacune de ses réponses, adressée par lui (`identifiantsDesElements`). #3606 #4234 */
function noeudsDuDialogue(_s: SessionDEdition, dlg: DonneeDuPorteur['dialogue']): (Choix | Ligne | Bouton | Formulaire)[] {
  return dlg.nodes.flatMap((n) => {
    const vers = n.choices.flatMap((c) => (c.next ? [c.next.id] : []));
    const texte = [
      `${n.id === dlg.start.id ? '▶ ' : ''}${n.id}`,
      ...(typeof n.desc === 'string' && n.desc ? [`« ${coupeAuMot(n.desc, LONGUEUR_DE_L_EXTRAIT)} »`] : []),
      ...(vers.length ? [`→ ${vers.join(', ')}`] : []),
    ].join(' — ');
    return [
      ligne(`dialogue/noeud/${n.id}`, texte),
      ...identifiantsDesElements('noeud', [n.id], (id) => t('ecran.editeur.noeud.identifier', { id })),
      ...identifiantsDesElements('choix', n.choices.map((c) => c.id), (id) => t('ecran.editeur.choix.identifier', { id }), n.id),
    ];
  });
}

/** Les éléments propres de la rencontre `enc` de la session `s` : la ligne qui compte ses membres, enrôlés à
 *  l'inspecteur du personnage (`rencontres`), puis, pour chacun, le nom de son entité (`nomALEcran`), son côté, et s'il
 *  est une monture. #3606 */
function membresDeLaRencontre(s: SessionDEdition, enc: DonneeDuPorteur['rencontre']): Ligne[] {
  const entites = sceneEditee(s).entities;
  const membres = enc.members ?? [];
  return [
    ligne('rencontre/membres', t('ecran.editeur.rencontre.membres', { n: membres.length })),
    ...membres.map((m) => {
      const ent = entites.find((e) => e.id === m.entityId.id);
      const valeurs = { nom: ent ? nomALEcran(s, ent) : m.entityId.id, cote: t(`ecran.editeur.rencontre.${m.side === 'allie' ? 'allie' : 'ennemi'}`) };
      return ligne(`rencontre/membre/${m.entityId.id}`, t(m.mount ? 'ecran.editeur.rencontre.membre.monture' : 'ecran.editeur.rencontre.membre', valeurs));
    }),
  ];
}

/** Les éléments propres de la route `route` de la session `s` : son sens, dans les deux sens ou depuis l'une de ses
 *  extrémités, le courant pressé, chacun refusé quand une autre route de la paire l'offre déjà (`orienterRoute`), qui
 *  joue `{ geste: 'sens', depuis }`. #3606 */
function sensDeLaRoute(s: SessionDEdition, route: DonneeDuPorteur['route']): Choix[] {
  const carte = projetEdite(s).worldMap!;
  const nom = (id: string) => carte.places.find((p) => p.id === id)?.label ?? id;
  const sens = [null, route.a.id, route.b.id].map((depuis) => {
    const courant = (route.from?.id ?? null) === depuis;
    const refus = !courant && orienterRoute(carte, route.id, depuis) === carte ? t('ecran.editeur.route.sens.pris') : null;
    return boutonDEdition(`route/sens/${depuis ?? 'deux'}`, depuis === null ? t('ecran.editeur.route.sens.deux') : t('ecran.editeur.route.sens.depuis', { lieu: nom(depuis) }), { geste: 'sens', depuis }, courant, refus);
  });
  return [choix('route/sens', t('ecran.editeur.route.sens'), sens)];
}

/** Les boutons des couchages d'auberge `couchages` d'un hébergement sous l'id `prefixe` (`couchagesAuChoix`) : `<prefixe>/couchage/<couchage>/retirer`
 *  par couchage qu'il vend, puis `<prefixe>/couchage/ajouter`, en liste, `<prefixe>/couchage/ajouter/<couchage>` par couchage qu'il ne vend
 *  pas, chacun jouant `geste(changement)` : ceux d'un établissement de lieu (`propresDuLieu`) et ceux de la scène
 *  (`inspecteurDeScene`). #4277 #5149 */
function boutonsDesCouchages(prefixe: string, couchages: ReturnType<typeof couchagesAuChoix>, geste: (c: ChangementDeCouchage) => GesteDEdition): (Choix | Bouton)[] {
  const aAjouter = couchages.filter((o) => !o.vendu);
  return [
    ...couchages.filter((o) => o.vendu).map((o) => boutonDEdition(`${prefixe}/couchage/${o.id}/retirer`, t('ecran.editeur.couchage.retirer', { couchage: o.libelle }), geste({ retirer: o.id }))),
    ...(aAjouter.length ? [choix(`${prefixe}/couchage/ajouter`, t('ecran.editeur.couchage.ajouter'), aAjouter.map((o) => boutonDEdition(`${prefixe}/couchage/ajouter/${o.id}`, o.libelle, geste({ ajouter: o.id }))), 'liste')] : []),
  ];
}

/** Les éléments propres du lieu `lieu` de la session `s` : « Plan du lieu », pressé quand son plan est ouvert, qui
 *  l'ouvre ou le ferme (`{ geste: 'planDuLieu', lieu }`) ; son plan ouvert, « Retirer le point d'intérêt » désigné,
 *  refusé sans lui (`{ geste: 'retirerPoi' }`), et la cible de ce point, chaque scène du projet et chaque service résolu
 *  du lieu (`placeServices`), la courante pressée (`{ geste: 'ciblerPoi', cible }`) ; ses établissements (`MapPlace.services`),
 *  chacun nommé avec son type, le bouton qui le retire, refusé avec sa raison (`{ geste: 'supprimer', element }`,
 *  `refusDeRetrait`), et, s'il héberge, chaque couchage qu'il vend, à retirer, et le choix de celui à ajouter
 *  (`couchagesDeLEtablissement`), son tirage (`elementsDuTirage`), et le formulaire qui change l'identifiant de chacune de ses offres, adressée par lui
 *  (`identifiantsDesElements`), chaque siège de son gouvernement, puis un bouton par type d'établissement (`typesDEtablissement`, `{ geste: 'ajouterEtablissement',
 *  kind }`). #3606 #4277 #5476 */
function propresDuLieu(s: SessionDEdition, lieu: DonneeDuPorteur['lieu']): (Choix | Ligne | Bouton | Formulaire)[] {
  const plan = planDuLieuOuvert(s);
  const ouvert = plan?.lieu.id === lieu.id;
  const services = placeServices(lieu, undefined, s.catalogue);
  const poi = ouvert && plan.poi ? lieu.poi?.find((p) => p.id === plan.poi) : undefined;
  const etablissements = lieu.services ?? [];
  const types = typesDEtablissement(s.catalogue);
  const nomDuType = (kind: string) => types.find((sv) => sv.id === kind)?.label ?? kind;
  return [
    boutonDEdition('lieu/plan', t('ecran.editeur.lieu.plan'), { geste: 'planDuLieu', lieu: ouvert ? null : lieu.id }, ouvert),
    ...(ouvert ? [boutonDEdition('lieu/poi/retirer', t('ecran.editeur.lieu.poi.retirer'), { geste: 'retirerPoi' }, false, plan.poi ? null : t('ecran.editeur.lieu.poi.aucun'))] : []),
    ...(poi ? [choix('lieu/poi/cible', t('ecran.editeur.lieu.poi.cible'), [
      ...projetEdite(s).scenes.map((sc) => boutonDEdition(`lieu/poi/cible/scene/${sc.id}`, t('ecran.editeur.lieu.poi.cible.scene', { nom: sc.label || sc.id }), { geste: 'ciblerPoi', cible: { scene: sc.id } }, poi.sceneId?.id === sc.id)),
      ...services.map((sv) => boutonDEdition(`lieu/poi/cible/service/${sv.id}`, t('ecran.editeur.lieu.poi.cible.service', { nom: sv.label }), { geste: 'ciblerPoi', cible: { service: sv.id } }, poi.service?.id === sv.id)),
    ], 'liste')] : []),
    ligne('lieu/etablissements', t('ecran.editeur.lieu.etablissements', { n: etablissements.length })),
    ...etablissements.flatMap((e) => {
      const nom = services.find((sv) => sv.id === e.id)?.label ?? e.id;
      return [
        ligne(`lieu/etablissement/${e.id}`, t('ecran.editeur.lieu.etablissement', { nom, type: nomDuType(e.kind.id) })),
        boutonDEdition(`lieu/etablissement/${e.id}/retirer`, t('ecran.editeur.lieu.etablissement.retirer', { nom }), { geste: 'supprimer', element: e.id }, false, refusDeRetrait(s, e.id)),
        ...boutonsDesCouchages(`lieu/etablissement/${e.id}`, couchagesDeLEtablissement(lieu, e.id, s.catalogue) ?? [], (c) => ('ajouter' in c ? { geste: 'ajouterCouchage', etablissement: e.id, couchage: c.ajouter } : { geste: 'retirerCouchage', etablissement: e.id, couchage: c.retirer })),
        ...elementsDuTirage(s, `lieu/etablissement/${e.id}/tirage`, e.id),
        ...identifiantsDesElements('offre', (e.offres ?? []).map((o) => o.id), (id) => t('ecran.editeur.offre.identifier', { id }), e.id),
      ];
    }),
    ...identifiantsDesElements('siege', (lieu.gouvernement?.sieges ?? []).map((x) => x.id), (id) => t('ecran.editeur.siege.identifier', { id })),
    choix('lieu/etablissement/ajouter', t('ecran.editeur.lieu.etablissement.ajouter'), types.map((sv) => boutonDEdition(`lieu/etablissement/ajouter/${sv.id}`, sv.label, { geste: 'ajouterEtablissement', kind: sv.id })), 'liste'),
  ];
}

/** Les éléments propres d'une entrée du registre `registre` du narratif à sous-entrées (`SOUS_ENTREES`), de donnée
 *  `donnee`, dans la session `s` : pour chacune de ses familles dont la sous-collection est présente, de chacune de ses
 *  sous-entrées, le formulaire qui change son identifiant (`identifiantsDesElements`, `renommerElement`) et le bouton
 *  qui la retire (`{ geste: 'supprimer', element }`), refusé avec sa raison (`refusDeRetrait`) ; la sous-entrée neuve
 *  s'ajoute au formulaire de sa sous-collection (`ajoutAuRangNeuf`). #3606 B8 */
function sousEntreesDuRegistre<R extends keyof typeof SOUS_ENTREES>(registre: R) {
  return (s: SessionDEdition, donnee: DonneeDuPorteur[R]): (Choix | Ligne | Bouton | Formulaire)[] => SOUS_ENTREES[registre]!.flatMap(({ chemin, famille }) => {
    const texte = (suffixe: string) => `ecran.editeur.sousEntree.${famille}.${suffixe}` as MsgKey;
    const elements = auChemin(donnee, chemin) as readonly { id: string }[] | undefined;
    if (!elements) return [];
    return [
      ...elements.flatMap(({ id }) => [
        ...identifiantsDesElements(famille, [id], (el) => t(texte('identifier'), { id: el })),
        boutonDEdition(`${famille}/${id}/supprimer`, t(texte('supprimer'), { id }), { geste: 'supprimer', element: id }, false, refusDeRetrait(s, id)),
      ]),
    ];
  });
}

/** Les éléments propres d'un état du narratif `etat` de la session `s` : sa forme, chacune de `FORMES_D_ETAT`, la
 *  courante pressée, chacune refusée avec la raison qui refuse de la changer (`refusDeForme`), qui joue `{ geste:
 *  'forme', kind }` ; puis ses sous-entrées (`sousEntreesDuRegistre`). #3606 */
function propresDeLEtat(s: SessionDEdition, etat: DonneeDuPorteur['etats']): (Choix | Ligne | Bouton | Formulaire)[] {
  const refus = refusDeForme(projetEdite(s), etat.id, s.catalogue) ?? null;
  const formes = (Object.keys(FORMES_D_ETAT) as FormeDEtatKind[]).map((kind) => {
    const courante = etat.forme.kind === kind;
    return boutonDEdition(`etat/forme/${kind}`, FORMES_D_ETAT[kind].label, { geste: 'forme', kind }, courante, courante ? null : refus);
  });
  return [choix('etat/forme', t('ecran.editeur.etat.forme'), formes), ...sousEntreesDuRegistre('etats')(s, etat)];
}

/** Les éléments propres d'une région `region` de la carte, dans la session `s` : à plan, « Ouvrir le plan » qui montre
 *  son cadre, ou ce cadre montré, pressé, « Revenir à » son cadre parent (`villesParentesDe`, la carte au monde), qui le montre
 *  (`{ geste: 'cadreMontre', cadre }`), et « Retirer le plan », qui dit jeter son décor (son retrait déclaré) ; sans
 *  plan, « Donner un plan » (`{ geste: 'donnerUnPlan' }`) ; son contour, tracé à l'outil region et glissé à la sélection, qu'il retire (son
 *  retrait déclaré, `retraitsDuPorteur`), ou dit absent. MyEdO/game#5490 MyEdO/game#4277 */
function propresDeLaRegion(s: SessionDEdition, region: DonneeDuPorteur['region']): (Choix | Ligne | Bouton | Formulaire)[] {
  const carte = projetEdite(s).worldMap!;
  const ouvert = s.cadreMontre === region.id;
  const [parent] = villesParentesDe(carte.regions ?? [], region);
  const plan = region.plan
    ? [ouvert
      ? boutonDEdition('region/plan', t('ecran.editeur.region.plan.revenir', { nom: parent?.label ?? (carte.label || carte.id) }), { geste: 'cadreMontre', cadre: parent?.id ?? null }, true)
      : boutonDEdition('region/plan', t('ecran.editeur.region.plan.ouvrir'), { geste: 'cadreMontre', cadre: region.id }, false),
    boutonDEdition('region/plan/retirer', t('ecran.editeur.region.plan.retirer'), { geste: 'valeur', porteur: { sorte: 'region', id: region.id }, chemin: ['plan'] })]
    : [boutonDEdition('region/plan/donner', t('ecran.editeur.region.plan.donner'), { geste: 'donnerUnPlan' })];
  if (!region.contour) return [...plan, ligne('region/contour', t('ecran.editeur.region.sansContour'))];
  return [...plan, boutonDEdition('region/contour/retirer', t('ecran.editeur.region.contour.retirer'), { geste: 'valeur', porteur: { sorte: 'region', id: region.id }, chemin: ['contour'] })];
}

/** Les éléments propres de l'inspecteur d'un porteur qui se liste à la zone Logique (`FORMULAIRES`, `logique`), par
 *  sorte : les nœuds d'un dialogue (`noeudsDuDialogue`), les membres d'une rencontre (`membresDeLaRencontre`), le sens
 *  d'une route (`sensDeLaRoute`), le plan et les établissements d'un lieu (`propresDuLieu`), les sous-entrées d'une entrée du narratif
 *  qui en déclare (`sousEntreesDuRegistre`), la forme d'un état et ses sous-entrées (`propresDeLEtat`), la graine d'une
 *  zone semée du décor, en lecture, le plan et le contour d'une région (`propresDeLaRegion`) ; sans entrée, aucun. Un déclencheur, une zone de la carte, s'inspecte comme
 *  elle (`inspecteurDeZone`). */
const PROPRES_DE_LA_LOGIQUE: { readonly [S in SorteDePorteur]?: (s: SessionDEdition, donnee: DonneeDuPorteur[S]) => (Choix | Ligne | Bouton | Formulaire)[] } = {
  etendue: (_s, zone) => (estDeNature(zone.motif, 'seme') ? [ligne('etendue/graine', t('ecran.editeur.decor.graine', { graine: zone.graine }))] : []),
  region: propresDeLaRegion,
  dialogue: noeudsDuDialogue,
  rencontre: membresDeLaRencontre,
  route: sensDeLaRoute,
  lieu: propresDuLieu,
  ...tableTotale(Object.keys(SOUS_ENTREES) as (keyof typeof SOUS_ENTREES)[], (registre) => sousEntreesDuRegistre(registre)),
  etats: propresDeLEtat,
};

/** L'inspecteur du porteur de sorte `sorte` et de donnée `donnee` de la session `s` qui se liste à la zone Logique
 *  (`inspecteurDuPorteur`, ses éléments d'id `<sorte>/…`), ses éléments propres (`PROPRES_DE_LA_LOGIQUE`). */
function inspecteurDeLaLogique<S extends SorteDePorteur>(
  s: SessionDEdition,
  sorte: S,
  donnee: DonneeDuPorteur[S],
  avecRetrait: boolean,
  branches?: readonly string[],
): (Choix | Ligne | Bouton | Formulaire)[] {
  const propres: ((s: SessionDEdition, donnee: DonneeDuPorteur[S]) => (Choix | Ligne | Bouton | Formulaire)[]) | undefined = PROPRES_DE_LA_LOGIQUE[sorte];
  return inspecteurDuPorteur(s, sorte, { sorte, id: idDuPorteur(accesDe(sorte), donnee, idDeLaSceneEditee(s)) }, propres?.(s, donnee) ?? [], avecRetrait, branches);
}

/** Les documents dont l'inspecteur de la carte du monde, sans sélection, montre le porteur singulier : la carte, puis le
 *  projet (ses axes actifs), que l'éditeur règle sur l'écran de la carte (#409). */
const DOCUMENTS_DE_L_INSPECTEUR_DE_LA_CARTE = ['carte', 'projet'] as const;

/** L'inspecteur de la carte du monde ouverte de la session `s`, sans sélection : le formulaire qui change son
 *  identifiant (`formulaireDeLIdentifiant`), puis le formulaire tiré du schéma du porteur singulier de chacun de ses
 *  documents (`DOCUMENTS_DE_L_INSPECTEUR_DE_LA_CARTE`, `porteurDeLaSel`). */
const inspecteurDeLaCarte = (s: SessionDEdition, branches?: readonly string[]): (Choix | Ligne | Bouton | Formulaire)[] => [
  formulaireDeLIdentifiant(projetEdite(s).worldMap!.id),
  ...DOCUMENTS_DE_L_INSPECTEUR_DE_LA_CARTE.flatMap((document) => {
    const porteur = porteurDeLaSel(null, document, idDeLaSceneEditee(s))!;
    return formulaireDuPorteur(s, porteur, porteurDuProjet(accesDe(porteur.sorte), projetEdite(s), idDeLaSceneEditee(s), porteur.id)!.donnee, branches);
  }),
];

/** L'inspecteur de la sélection de la session `s` (`editeur.inspecteur`) : de l'entité, de l'entrée, de la zone, d'un
 *  autre porteur de formulaire du projet (`inspecteurDeLaLogique`), d'un ouvrage d'architecture ou de l'arête
 *  sélectionnée ; sans elle, celui du porteur singulier du document ouvert (`porteurDeLaSel`), le sien propre quand
 *  sa sorte en a un (`propres` : de la scène, `inspecteurDeScene` ; de la carte du monde, `inspecteurDeLaCarte`), sinon
 *  son formulaire tiré du schéma (`formulaireDuPorteur`), puis, quand sa sorte se retire par la table (la carte du
 *  monde), le bouton qui le retire du projet, refusé avec sa raison (`refusDeRetrait`) ; rien sans lui. Chaque
 *  inspecteur propre s'appelle par son nom dans la table : la fermeture d'appels de la garde #841 le suit depuis
 *  `editer`. `retraitDuPorteurLogique` inclut le bouton de retrait du porteur entier dans l'inspecteur de la zone Logique ;
 *  `branches` ne rend que les éléments sous ces préfixes d'id (`dessine`). */
export function inspecteurDeLaSession(
  s: SessionDEdition,
  { retraitDuPorteurLogique = true, branches }: { retraitDuPorteurLogique?: boolean; branches?: readonly string[] } = {},
): (Choix | Ligne | Bouton | Formulaire)[] {
  const scene = sceneEditee(s);
  const ent = entiteDeLaSelection(scene, s.sel);
  const entree = entreeDeLaSelection(s);
  const zone = zonesLues(scene).find((z) => sameSel(z.sel, s.sel));
  const porteur = porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s));
  const donnee = porteur && porteurDuProjet(accesDe(porteur.sorte), projetEdite(s), idDeLaSceneEditee(s), porteur.id)?.donnee;
  if (ent) return inspecteurDEntite(s, ent, branches);
  if (entree) return inspecteurDEntree(s, entree);
  if (zone) return inspecteurDeZone(s, zone, branches);
  if (s.sel && porteur && donnee) return inspecteurDeLaLogique(s, porteur.sorte, donnee, retraitDuPorteurLogique, branches);
  const architecture = inspecteurDArchitecture(s);
  if (architecture.length) return architecture;
  if (s.sel) return inspecteurDArete(s);
  if (!porteur || !donnee) return [];
  const retrait = ECRITURES_DES_PORTEURS[porteur.sorte].retirer && dessine(branches, `${porteur.sorte}/retirer`)
    ? [boutonDEdition(`${porteur.sorte}/retirer`, t('ecran.editeur.singulier.retirer'), { geste: 'supprimer' }, false, refusDeRetrait(s))] : [];
  const propres: { readonly [S in SorteDePorteur]?: () => (Choix | Ligne | Bouton | Formulaire)[] } = { scene: () => inspecteurDeScene(s, branches), carte: () => inspecteurDeLaCarte(s, branches) };
  return [...(propres[porteur.sorte]?.() ?? formulaireDuPorteur(s, porteur, donnee, branches)), ...retrait];
}

/** Les pas des réglettes de la grille, en cases, de l'échelle, en mètres par case, et du nord, en degrés. */
const PAS_DE_GRILLE: Pas = { pas: 1, unite: '', min: 5, max: Infinity };
const PAS_D_ECHELLE: Pas = { pas: 1, unite: ' m', min: 1, max: Infinity };
const PAS_DU_NORD: Pas = { pas: 15, unite: '°', min: 0, max: 345 };

/** Le plafond de la scène `scene`, si elle dit son Intégrité : déjà tombé ou non. LSS 38 l.102-104 */
const effondrementDeLaScene = ({ integrite }: Scene): Bouton[] => {
  if (!integrite) return [];
  const { effondre, ...debout } = integrite;
  const sur: PatchDeScene = { scalaires: { integrite: effondre ? debout : { ...debout, effondre: true } } };
  return [boutonDEdition('scene/effondre', t('ecran.editeur.scene.effondre'), { geste: 'scene', patch: sur }, !!effondre)];
};

/** Les pistes de la musique de la scène `scene`, chacune en liste : automatique, le silence ou chaque piste du
 *  registre (`allMusicDefs`), la courante pressée. */
const musiqueDeLaScene = (scene: Scene): Choix[] => (['ambient', 'combat'] as const).map((piste) => {
  const v = scene.music?.[piste];
  const sur = (id?: string | null): GesteDEdition => ({ geste: 'scene', patch: { musique: { piste, ...(id === undefined ? {} : { id }) } } });
  return choix(`scene/musique/${piste}`, t(`ecran.editeur.scene.musique.${piste}`), [
    boutonDEdition(`scene/musique/${piste}/auto`, t('ecran.editeur.scene.musique.auto'), sur(), v === undefined),
    boutonDEdition(`scene/musique/${piste}/silence`, t('ecran.editeur.scene.musique.silence'), sur(null), v === null),
    ...allMusicDefs().map((d) => boutonDEdition(`scene/musique/${piste}/${d.id}`, d.id, sur(d.id), v === d.id)),
  ], 'liste');
});

/** Les ancres de bataille de la scène éditée de la session `s` : la ligne qui dit qu'elle n'en a aucune, ou de chacune
 *  sa Scène de Round en liste (`ciblesDAncreDeBataille`), sa case, la poser à la case pointée (refusé sans case
 *  pointée), la retirer ; puis en liste, chaque Scène de Round à ancrer. */
function ancresDeBataille(s: SessionDEdition): (Choix | Ligne | Bouton)[] {
  const stations = sceneEditee(s).stations ?? [];
  const cibles = ciblesDAncreDeBataille(s.catalogue);
  const sur = (p: NonNullable<PatchDeScene['stations']>): GesteDEdition => ({ geste: 'scene', patch: { stations: p } });
  const p = s.pointee;
  return [
    ligne('scene/stations', t(stations.length ? 'ecran.editeur.scene.stations' : 'ecran.editeur.scene.stations.aucune')),
    ...stations.flatMap((st, rang) => {
      const id = `scene/stations/${rang}`;
      const n = rang + 1;
      return [
        choix(id, t('ecran.editeur.scene.station', { rang: n }), cibles.map((c) => boutonDEdition(`${id}/${c.id}`, c.label, sur({ rang, sceneId: c.id }), st.sceneId === c.id)), 'liste'),
        ligne(`${id}/position`, t('ecran.editeur.scene.station.position', { rang: n, x: st.pos.x, y: st.pos.y, z: st.pos.z ?? 0 })),
        boutonDEdition(`${id}/pointee`, t('ecran.editeur.scene.station.pointee', { rang: n }), sur({ rang, pos: p ? { x: p.x, y: p.y, ...(p.z ? { z: p.z } : {}) } : st.pos }), false, p ? null : t('ecran.editeur.scene.station.sansCase')),
        boutonDEdition(`${id}/retirer`, t('ecran.editeur.scene.station.retirer', { rang: n }), sur({ retirer: rang })),
      ];
    }),
    choix('scene/stations/ajouter', t('ecran.editeur.scene.stations.ajouter'), cibles.map((c) => boutonDEdition(`scene/stations/ajouter/${c.id}`, c.label, sur({ ajouter: c.id }))), 'liste'),
  ];
}

/** L'inspecteur de la scène éditée de la session `s`, sans sélection : le formulaire qui la nomme, celui qui la décrit ;
 *  sa grille, largeur et hauteur à la réglette ; les entrées de fiche qu'elle couvre ; les groupes du lieu
 *  (`groupesDuLieu`) ; son ambiance, son échelle, son déplacement (par cases ou libre), sa lumière ambiante, son nord, son environnement, son temps, sa visibilité et son Intégrité ; sa
 *  musique ; le formulaire tiré du schéma de son porteur singulier (`formulaireDe`), son message de départ et ses emprises ; de
 *  chacune de ses emprises, le formulaire qui change son identifiant (`identifiantsDesElements`) et le bouton qui la retire ; de
 *  chacun de ses bâtiments, de ses quais, de ses pontons et de ses tracés du terrain, celui qui change son identifiant ; la matière de chaque partie de son relief ; sa toiture par
 *  défaut ; son repos sur place, et, s'il offre l'auberge, ses couchages (`boutonsDesCouchages`), ses couchages déclarés à retirer ;
 *  ses drapeaux de départ, et le
 *  formulaire qui en ajoute un ; ses ancres de bataille. */
function inspecteurDeScene(s: SessionDEdition, branches?: readonly string[]): (Choix | Ligne | Bouton | Formulaire)[] {
  const scene = sceneEditee(s);
  const sur = (patch: PatchDeScene): GesteDEdition => ({ geste: 'scene', patch });
  const scalaire = (patch: NonNullable<PatchDeScene['scalaires']>) => sur({ scalaires: patch });
  const { w, h } = scene.dimensions;
  const echelle = sceneMetresPerTile(scene);
  const toit = scene.roofDefaults;
  const repos = reposDeScene(scene);
  const aubergeDeScene = couchagesDeLaScene(scene, s.catalogue);
  const nonDit = t('ecran.editeur.scene.nonDit');
  return [
    formulaireDuNom(scene.label, false),
    formulaireDeLIdentifiant(scene.id),
    formulaireAUnChamp('decrire', t('ecran.editeur.scene.decrire'), 'desc', t('ecran.editeur.scene.description'), scene.desc ?? '', true),
    ...reglette('scene/bord/ouest', t('ecran.editeur.scene.bord.ouest', { v: w }), w, PAS_DE_GRILLE, (v) => sur({ dimensions: { w: v, h, decalage: { x: v - w, y: 0 } } })),
    ...reglette('scene/bord/est', t('ecran.editeur.scene.bord.est', { v: w }), w, PAS_DE_GRILLE, (v) => sur({ dimensions: { w: v, h } })),
    ...reglette('scene/bord/nord', t('ecran.editeur.scene.bord.nord', { v: h }), h, PAS_DE_GRILLE, (v) => sur({ dimensions: { w, h: v, decalage: { x: 0, y: v - h } } })),
    ...reglette('scene/bord/sud', t('ecran.editeur.scene.bord.sud', { v: h }), h, PAS_DE_GRILLE, (v) => sur({ dimensions: { w, h: v } })),
    ...couverture(s, 'scene/couvre', scene.couvre, (couvre) => scalaire({ couvre })),
    ...listeDIds('scene/groupes', 'scene.groupes', scene.groups, new Map(groupesDuLieu(s.catalogue).map((g) => [String(g.valeur), g.libelle])), (groups) => scalaire({ groups })),
    choix('scene/ambiance', t('ecran.editeur.scene.ambiance'), AMBIANCES.map((a) => boutonDEdition(`scene/ambiance/${a}`, t(`ecran.editeur.scene.ambiance.${a}`), scalaire({ ambiance: a }), (scene.ambiance ?? 'exterieur') === a))),
    ...reglette('scene/echelle', t('ecran.editeur.scene.echelle', { v: echelle }), echelle, PAS_D_ECHELLE, (v) => scalaire({ metresPerTile: v })),
    choix('scene/deplacement', t('ecran.editeur.scene.deplacement'), [
      boutonDEdition('scene/deplacement/cases', t('ecran.editeur.scene.deplacement.cases'), scalaire({ deplacement: null }), scene.deplacement === undefined),
      boutonDEdition('scene/deplacement/libre', t('ecran.editeur.scene.deplacement.libre'), scalaire({ deplacement: 'libre' }), scene.deplacement === 'libre'),
    ]),
    choix('scene/lumiere', t('ecran.editeur.scene.lumiere'), [
      boutonDEdition('scene/lumiere/auto', t('ecran.editeur.scene.lumiere.auto'), scalaire({ ambientLight: null }), scene.ambientLight === undefined),
      ...lightLevels.map((l) => boutonDEdition(`scene/lumiere/${l.id}`, l.label, scalaire({ ambientLight: l.id }), scene.ambientLight === l.id)),
    ], 'liste'),
    ...reglette('scene/nord', scene.northDeg === undefined ? t('ecran.editeur.scene.nord.haut') : t('ecran.editeur.scene.nord', { v: scene.northDeg }), scene.northDeg ?? 0, PAS_DU_NORD,
      (v) => sur({ nord: v }), { libelle: t('ecran.editeur.scene.nord.defaut'), jeu: sur({ nord: null }), presse: scene.northDeg === undefined }),
    choix('scene/environnement', t('ecran.editeur.scene.environnement'), [null, ...ENVIRONNEMENTS].map((e) =>
      boutonDEdition(`scene/environnement/${e ?? 'aucun'}`, e ? libelleDeValeur(environnementDeSceneSchema, e) : nonDit, scalaire({ environment: e }), (scene.environment ?? null) === e))),
    choix('scene/meteo', t('ecran.editeur.scene.meteo'), [
      boutonDEdition('scene/meteo/aucune', nonDit, scalaire({ weather: null }), scene.weather === undefined),
      ...collectionDuCatalogue('weatherConditions', s.catalogue).map((m) => boutonDEdition(`scene/meteo/${m.id}`, m.label, scalaire({ weather: { id: m.id as Id<'weatherCondition'> } }), scene.weather?.id === m.id)),
    ], 'liste'),
    choix('scene/visibilite', t('ecran.editeur.scene.visibilite'), [
      boutonDEdition('scene/visibilite/aucune', nonDit, scalaire({ visibilite: null }), scene.visibilite === undefined),
      ...choixDeLaFeuilleDId({ type: 'visibilite' }, s.catalogue).map((v) => boutonDEdition(`scene/visibilite/${v.id}`, v.label, scalaire({ visibilite: { id: v.id } }), scene.visibilite?.id === v.id)),
    ], 'liste'),
    choix('scene/integrite', t('ecran.editeur.scene.integrite'), [
      boutonDEdition('scene/integrite/aucune', nonDit, scalaire({ integrite: null }), scene.integrite === undefined),
      ...integritesDeLieu(s.catalogue, scene.integrite).map(({ integrite, palier, tenu }) => boutonDEdition(`scene/integrite/${integrite.regle.id}/${palier.id}`, palier.label, scalaire({ integrite }), tenu)),
    ], 'liste'),
    ...effondrementDeLaScene(scene),
    ...musiqueDeLaScene(scene),
    ...formulaireDuPorteur(s, { sorte: 'scene', id: scene.id }, scene, branches),
    ...(scene.emprises ?? []).flatMap(({ id }) => [
      ...identifiantsDesElements('emprise', [id], (el) => t('ecran.editeur.emprise.identifier', { id: el })),
      boutonDEdition(`emprise/${id}/supprimer`, t('ecran.editeur.emprise.supprimer', { id }), { geste: 'supprimer', element: id }, false, refusDeRetrait(s, id)),
    ]),
    ...identifiantsDesElements('batiment', (scene.batiments ?? []).map((b) => b.id), (id) => t('ecran.editeur.batiment.identifier', { id }), 'batiments'),
    ...(scene.batiments ?? []).flatMap((b) => identifiantsDesElements('batiment', idsDuBatiment(b), (id) => t('ecran.editeur.batiment.element.identifier', { id, batiment: b.id }), b.id)),
    ...identifiantsDesElements('quai', (scene.quais ?? []).map((q) => q.id), (id) => t('ecran.editeur.quai.identifier', { id }), 'quais'),
    ...identifiantsDesElements('ponton', (scene.pontons ?? []).map((p) => p.id), (id) => t('ecran.editeur.ponton.identifier', { id }), 'pontons'),
    ...LISTES_DU_TERRAIN.flatMap((liste) => identifiantsDesElements(GENRES_DU_TERRAIN[liste], (scene[liste] ?? []).map((c) => c.id), (id) => t(`ecran.editeur.${GENRES_DU_TERRAIN[liste]}.identifier`, { id }), liste)),
    ...PARTS_RELIEF.map((part) => choix(`scene/relief/${part}`, t(`ecran.editeur.scene.relief.${part}`), matieresDuCatalogue('relief', s.catalogue).map((m) => {
      const matiere: Scene['reliefDefaults'][typeof part] = { id: m.id };
      return boutonDEdition(`scene/relief/${part}/${m.id}`, m.label, sur({ relief: { [part]: matiere } }), scene.reliefDefaults[part].id === m.id);
    }), 'liste')),
    ligne('scene/toiture', t('ecran.editeur.scene.toiture')),
    choixDeCouverture('scene/toiture/couverture', toit.material, (m) => sur({ toiture: { material: m } }), null, s.catalogue),
    ...reglette('scene/toiture/pente', t('ecran.editeur.toiture.pente', { v: toit.pitchDeg }), toit.pitchDeg, PAS_DE_PENTE, (v) => sur({ toiture: { pitchDeg: v } })),
    ...reglette('scene/toiture/comble', t('ecran.editeur.toiture.comble', { v: toit.riseMaxStoreys }), toit.riseMaxStoreys, PAS_D_ETAGE, (v) => sur({ toiture: { riseMaxStoreys: v } })),
    choix('scene/repos', t('ecran.editeur.scene.repos'), LIEUX.map((l) => boutonDEdition(`scene/repos/${l}`, t(`ecran.editeur.zone.lieu.${l}`), sur({ repos: { lieux: { [l]: !repos[l] } } }), !!repos[l]))),
    choix('scene/repos/qualite', t('ecran.editeur.zone.qualite'), QUALITES_DE_REPOS.map(([q, libelle]) => boutonDEdition(`scene/repos/qualite/${q}`, libelle, sur({ repos: { qualite: q } }), (repos.quality ?? 'normale') === q))),
    ...(aubergeDeScene ? boutonsDesCouchages('scene/repos', couchagesAuChoix(aubergeDeScene, s.catalogue), (couchage) => sur({ repos: { couchage } })) : []),
    ...(scene.rest?.couchages === undefined ? [] : [boutonDEdition('scene/repos/couchages/retirer', t('ecran.editeur.couchage.retirerDeclarees'), sur({ repos: { couchages: null } }))]),
    ...(Object.keys(scene.flags).length ? [
      choix('scene/drapeau', t('ecran.editeur.scene.drapeaux'), Object.entries(scene.flags).map(([cle, valeur]) => boutonDEdition(`scene/drapeau/${cle}`, cle, sur({ drapeaux: { [cle]: !valeur } }), valeur))),
      choix('scene/drapeau/retirer', t('ecran.editeur.scene.drapeau.retirer'), Object.keys(scene.flags).map((cle) => boutonDEdition(`scene/drapeau/retirer/${cle}`, cle, sur({ drapeaux: { [cle]: null } }))), 'liste'),
    ] : []),
    formulaireAUnChamp('drapeau', t('ecran.editeur.scene.drapeau.ajouter'), 'cle', t('ecran.editeur.scene.drapeau.cle'), '', false),
    ...ancresDeBataille(s),
  ];
}

/** Le pas de la réglette d'opacité du calque. */
const PAS_D_OPACITE = 0.1;

/** Ce que l'éditeur montre du calque d'un plan de sorte `K` : la tête de sa zone ; l'invite sans calque ; l'étape du
 *  calage à cliquer ; l'échelle de son calage ; le segment du chemin de sa planche, sous le projet ; et le calque tel
 *  que l'hôte le pose (`CalqueAffiche`), sa planche `image`. */
interface AffichageDuCalque<K extends SorteDeRepere> {
  tete(e: EmplacementSur<K>): string;
  aucun: MsgKey;
  etapes: { readonly [E in 'image1' | 'tile1' | 'image2' | 'tile2']: MsgKey };
  echelle(c: CalqueDeReference): string;
  segment(e: EmplacementSur<K>): string;
  affiche(s: SessionDEdition, e: EmplacementSur<K>, c: CalqueDeReference, image: string): CalqueAffiche;
}

/** Ce que l'éditeur montre du calque, par sorte de plan. La scène : sa couche, l'échelle en pixels par case, ses coins
 *  en cases continues sur son plan en mètres. La carte du monde : la part de sa largeur que couvre l'image, ses coins en
 *  fractions de son cadre (`CADRE`). */
const AFFICHAGES_DU_CALQUE: { readonly [K in SorteDeRepere]: AffichageDuCalque<K> } = {
  scene: {
    tete: ({ z }) => t('ecran.editeur.calque', { z }),
    aucun: 'ecran.editeur.calque.aucun',
    etapes: { image1: 'ecran.editeur.calque.calage.image1', tile1: 'ecran.editeur.calque.calage.tile1', image2: 'ecran.editeur.calque.calage.image2', tile2: 'ecran.editeur.calque.calage.tile2' },
    echelle: (c) => t('ecran.editeur.calque.echelle', { px: arrondi(1 / c.calage.scale) }),
    segment: ({ sceneId, z }) => `${sceneId}/${z}`,
    affiche: (s, { z }, c, image) => ({ sur: 'scene', image, coins: coinsDuCalque(c), plan: planDuCalque(sceneEditee(s), z), opacite: c.opacite, dessus: c.dessus }),
  },
  carte: {
    tete: () => t('ecran.editeur.calque.carte'),
    aucun: 'ecran.editeur.calque.carte.aucun',
    etapes: { image1: 'ecran.editeur.calque.carte.image1', tile1: 'ecran.editeur.calque.carte.tile1', image2: 'ecran.editeur.calque.carte.image2', tile2: 'ecran.editeur.calque.carte.tile2' },
    echelle: (c) => t('ecran.editeur.calque.carte.echelle', { pourcent: arrondi((100 * c.largeur * c.calage.scale) / CADRE.w) }),
    segment: () => 'carte',
    affiche: (_s, _e, c, image) => ({ sur: 'carte', image, coins: coinsDuCalque(c).map((p) => ({ x: p.x / CADRE.w, y: p.y / CADRE.h })), opacite: c.opacite, dessus: c.dessus }),
  },
};

/** Ce que l'éditeur montre du calque à l'emplacement `e` (`AFFICHAGES_DU_CALQUE`). */
const affichageDu = <K extends SorteDeRepere>(e: EmplacementSur<K>): AffichageDuCalque<K> => AFFICHAGES_DU_CALQUE[e.sur];

/** Le calque de référence du plan ouvert de la session `s` (`emplacementOuvert`), rien sans lui : sa tête ; la
 *  planche qui se charge, ou, sans calque, de quoi en charger une ; pendant le calage, l'étape à cliquer et l'abandon ;
 *  sinon, visible, au-dessus ou en dessous, l'opacité à la réglette, l'échelle de son calage, la rotation que le calage
 *  déduit, le calage (refusé au calque caché), remplacer la planche, retirer le calque. Des calques d'un autre format
 *  retirés à l'ouverture se disent en alerte. */
function zoneDuCalque(s: SessionDEdition): (Choix | Ligne | Bouton)[] {
  const e = emplacementOuvert(s);
  if (!e) return [];
  const affichage = affichageDu(e);
  const tete = [ligne('calque', affichage.tete(e)), ...(s.ecartes ? [ligne('calque/ecartes', t('ecran.editeur.calque.ecartes'), 'alerte')] : [])];
  if (s.chargement) return [...tete, ligne('calque/chargement', t('ecran.editeur.calque.chargement'))];
  const calque = calqueOuvert(s);
  const charger = boutonDEdition('calque/charger', t(calque ? 'ecran.editeur.calque.remplacer' : 'ecran.editeur.calque.charger'), { geste: 'planche' });
  if (!calque) return [...tete, ligne('calque/aucun', t(affichage.aucun)), charger];
  if (s.calage.step !== 'idle') {
    return [...tete, ligne('calque/calage', t(affichage.etapes[s.calage.step])), boutonDEdition('calque/calage/annuler', t('ecran.editeur.calque.calage.annuler'), { geste: 'caler', actif: false })];
  }
  const regler = (reglage: { opacite?: number; visible?: boolean; dessus?: boolean; rotation?: boolean }): GesteDEdition => ({ geste: 'calque', reglage });
  const pas = Math.round(PAS_D_OPACITE * 100);
  return [
    ...tete,
    boutonDEdition('calque/visible', t('ecran.editeur.calque.visible'), regler({ visible: !calque.visible }), calque.visible),
    choix('calque/position', t('ecran.editeur.calque.position'), [
      boutonDEdition('calque/dessus', t('ecran.editeur.calque.dessus'), regler({ dessus: true }), calque.dessus),
      boutonDEdition('calque/dessous', t('ecran.editeur.calque.dessous'), regler({ dessus: false }), !calque.dessus),
    ]),
    ligne('calque/opacite', t('ecran.editeur.calque.opacite', { pourcent: Math.round(calque.opacite * 100) })),
    boutonDEdition('calque/opacite/moins', t('ecran.editeur.calque.moins', { pas }), regler({ opacite: arrondi(Math.max(0, calque.opacite - PAS_D_OPACITE)) }), false, calque.opacite > 0 ? null : t('ecran.editeur.inspecteur.auPlancher')),
    boutonDEdition('calque/opacite/plus', t('ecran.editeur.calque.plus', { pas }), regler({ opacite: arrondi(Math.min(1, calque.opacite + PAS_D_OPACITE)) }), false, calque.opacite < 1 ? null : t('ecran.editeur.calque.auMaximum')),
    ligne('calque/echelle', affichage.echelle(calque)),
    boutonDEdition('calque/rotation', t('ecran.editeur.calque.rotation'), regler({ rotation: !calque.rotation }), calque.rotation),
    boutonDEdition('calque/caler', t('ecran.editeur.calque.caler'), { geste: 'caler', actif: true }, false, calque.visible ? null : t('ecran.editeur.calque.caler.cache')),
    charger,
    boutonDEdition('calque/retirer', t('ecran.editeur.calque.retirer'), { geste: 'retirerCalque' }),
  ];
}

/** Les calques que l'hôte garde, lus de leur texte `texte` ; `null`, que la session tient pour d'un autre format, s'il
 *  n'est pas du JSON. */
export function calquesGardes(texte: string): unknown {
  try {
    return JSON.parse(texte);
  } catch {
    return null;
  }
}

/** La planche que l'hôte garde pour le calque à l'emplacement `e` du projet `projetId`. */
export const cheminDeLaPlanche = (projetId: string, e: EmplacementDuCalque): string => `calques/${projetId}/${affichageDu(e).segment(e)}`;

/** Le calque du plan ouvert de la session `s` à poser, `null` sans lui ou caché. */
export function calqueAffiche(s: SessionDEdition): CalqueAffiche | null {
  const e = emplacementOuvert(s);
  const c = calqueOuvert(s);
  return e && c?.visible ? affichageDu(e).affiche(s, e, c, cheminDeLaPlanche(projetEdite(s).id, e)) : null;
}

/** Ce que l'hôte garde des calques après le geste qui mène de `avant` (`null` : l'ouverture) à `apres` : `null` s'ils
 *  n'ont pas changé ; sinon leur forme stockée, les planches des calques retirés, à oublier, celle de la carte du monde
 *  comprise, et celles de la scène renommée, à déplacer sous son nouvel identifiant. À l'ouverture, ils ne changent que
 *  retirés d'un autre format. */
export function memoireDesCalques(avant: SessionDEdition | null, apres: SessionDEdition): { calques: CalquesStockes; oublier: string[]; deplacer: { de: string; vers: string }[] } | null {
  if (avant ? apres.calques === avant.calques : !apres.ecartes) return null;
  const ici = idDeLaSceneEditee(apres);
  const la = avant && idDeLaSceneEditee(avant);
  const projetId = projetEdite(apres).id;
  const [scenesAvant, scenesApres] = [avant?.calques.scenes ?? {}, apres.calques.scenes];
  const siens = avant && la !== ici && !scenesAvant[ici] ? scenesAvant[la!] : undefined;
  const renommee = siens && scenesApres[ici] === siens ? la : null;
  const couche = (sceneId: string, z: string): EmplacementDuCalque => ({ sur: 'scene', sceneId, z: Number(z) });
  const oublier = [
    ...Object.entries(scenesAvant).filter(([sceneId]) => sceneId !== renommee).flatMap(([sceneId, couches]) =>
      Object.keys(couches).filter((z) => !scenesApres[sceneId]?.[z]).map((z) => cheminDeLaPlanche(projetId, couche(sceneId, z)))),
    ...(avant?.calques.carte && !apres.calques.carte ? [cheminDeLaPlanche(projetId, { sur: 'carte' })] : []),
  ];
  const deplacer = renommee ? Object.keys(siens!).map((z) => ({ de: cheminDeLaPlanche(projetId, couche(renommee, z)), vers: cheminDeLaPlanche(projetId, couche(ici, z)) })) : [];
  return { calques: calquesAStocker(apres.calques), oublier, deplacer };
}

/** L'emplacement suit le renommage de sa scène pendant le choix de l'image. */
export const plancheEnAttente = (s: SessionDEdition) =>
  s.chargement && cheminDeLaPlanche(projetEdite(s).id, s.chargement);

/** Le calque visible, la mémoire modifiée et la demande de fichier à l'entrée en chargement seulement.
 *  Le pont et l'éditeur sur plateau jouent la même transition. MyEdO/game#6789 */
export function suiteDesCalques(avant: SessionDEdition | null, apres: SessionDEdition) {
  const memoire = memoireDesCalques(avant, apres);
  const image = !avant?.chargement && plancheEnAttente(apres);
  return {
    calque: calqueAffiche(apres),
    ...(image ? { planche: { image } } : {}),
    ...(memoire ? { memoire } : {}),
  };
}

/** Les scènes du projet de la session `s` : chacune en liste, l'éditée pressée, qui s'édite à sa pression ; en ajouter
 *  une vide, dupliquer l'éditée, la retirer, refusé pour la seule scène du projet. */
function scenesDuProjet(s: SessionDEdition): (Choix | Bouton)[] {
  const { scenes } = projetEdite(s);
  const ici = idDeLaSceneEditee(s);
  return [
    choix('scenes', t('ecran.editeur.scenes', { n: scenes.length }), scenes.map((sc) => boutonDEdition(`scenes/${sc.id}`, sc.label || sc.id, { geste: 'scenes', quoi: 'aller', id: sc.id }, sc.id === ici)), 'liste'),
    boutonDEdition('scenes/ajouter', t('ecran.editeur.scenes.ajouter'), { geste: 'scenes', quoi: 'ajouter' }),
    boutonDEdition('scenes/dupliquer', t('ecran.editeur.scenes.dupliquer'), { geste: 'scenes', quoi: 'dupliquer' }),
    boutonDEdition('scenes/retirer', t('ecran.editeur.scenes.retirer'), { geste: 'scenes', quoi: 'retirer' }, false, scenes.length > 1 ? null : t('ecran.editeur.scenes.seule')),
  ];
}

/** Pourquoi la session `s` ne s'enregistre pas : son projet vient du jeu, un enregistrement est en cours, ou son
 *  projet édité est celui que le dépôt porte. */
function refusDEnregistrer(s: SessionDEdition): string | null {
  if (!s.depot) return t('ecran.editeur.enregistrer.horsDuDepot');
  if (s.depot.enCours) return t('ecran.editeur.enregistrer.enCours');
  return projetEdite(s) === s.depot.enregistre ? t('ecran.editeur.rien.enregistrer') : null;
}

/**
 * @contrat Éditeur
 * La réponse porte `zones`, ci-dessus, et `couche`, la couche éditée. `surcouche.cases` porte les cases `{ x, y, z }`
 * que trace le geste en cours (`surcoucheDeLEdition`) : le rectangle tiré, ou les cases que le pinceau a couvertes,
 * puis le tracé de la volée, dont chaque case appuyée ou glissée bascule ; `surcouche.arete`, l'arête sélectionnée
 * (`areteDessinee`), `null` sans elle ; `surcouche.zones`, chaque zone de la couche éditée, déclencheurs, zones de
 * repos puis zones d'effet, `{ sorte, nom, cases, choisi }` (`declencheur`, `repos`, `piece` (`isRoomZone`) ou `zone` ;
 * son nom, l'id d'un déclencheur ou le libellé d'une zone d'effet ; ses cases `{ x, y, z }`, l'emprise d'une zone
 * d'effet (`sceneZoneTiles`) ; et si elle est sélectionnée), puis, à l'outil d'architecture, chaque partie du corps
 * actif et chacune de ses masses de toiture posées à la main (`partie`, `masse`, nommées de leur id), puis le défaut de
 * plan suivi, tant que la validation le relève (`defaut`, « Défaut », ses cases sur la couche éditée, `casesDuDefaut`,
 * choisi) ; `surcouche.poignee`, la case `{ x, y, z }` du coin sud-est du rectangle de la sélection sur la couche
 * éditée (`poigneeDeLaSelection`), `null` sans elle : l'appui de la sélection sur elle redimensionne la sélection au
 * glissé (`resizeSel`) ; `surcouche.zoneJouable`, les cases `{ x, y, z }` du bord de la zone jouable sur la couche
 * éditée, aucune sans elle ; `surcouche.reperes`, chaque entité puis chaque entrée de la couche éditée, `{ sorte, id, x, y,
 * z, nom, choisi }` (plusieurs peuvent tenir dans une case : deux décors calés, un objet posé sur une table ; l'hôte y
 * montre la plaque de la sélection et joint leurs noms) (`prop`, `personnage`, `heroStart` ou `entree`, son nom comme à
 * `editeur.pointee`, et si elle est sélectionnée). `aretes` porte les arêtes de la couche éditée hors des ponts des
 * navires (`aretesDeLaCouche`, chacune comme la méthode `aretes` la sert), `cotesDeMarches` les côtés des cases de
 * marches de la couche éditée (`cotesDeMarchesDeLaCouche`, chacun comme la méthode `aretes` le sert), rendues avec
 * `monde`, comme `coques`, les coques de la scène sous la forme de `corps.coques`, et `decors`, ses décors servis sous celle de `corps.decors` (section « Corps
 * d'un combattant »). `monde` porte le manifeste du volume du monde de
 * la vue de la scène éditée, les ponts de ses navires posés (`vueDeLaScene`), comme `monde.monde` (section « Monde ») ;
 * `morceaux`, source `edition`, en sert la géométrie. `retrait` porte le masque des couches au-dessus de la couche
 * éditée (`retraitDuMonde(scene, z)`, section « Monde »). Tous deux ne sont rendus qu'à l'ouverture, et sans geste en
 * cours quand la scène ou la couche a changé depuis le dernier rendu : jamais pendant un glissé, dont la surcouche
 * tient lieu. Le
 * geste « Enregistrer » rend `depot: { id, texte }`, le texte du projet édité (`projetEdite`), passé par la porte, en
 * forme dépôt (`texteAEnregistrer`) ; l'enregistrement est en cours jusqu'à son issue, et le projet écrit n'est tenu
 * pour enregistré qu'à l'issue réussie, qui oublie les calques des scènes retirées.
 *
 * Le calque de référence (#830, #5630) est une planche posée sur le plan édité pour la décalquer, un par couche de
 * chaque scène et un pour la carte du monde : une aide d'auteur que l'hôte garde chez lui, jamais une donnée du projet.
 * `calque` porte celui du plan ouvert, `null` sans lui, caché ou sur le plan d'un lieu (`CalqueAffiche`, ci-dessus).
 * Le geste « Charger une planche… » rend `planche: { image }`, le chemin où l'hôte écrit l'image que l'auteur choisit
 * (`cheminDeLaPlanche`), celui du plan ouvert à la demande ; le chargement est en cours jusqu'à son issue, qui pose le
 * calque neuf sur ce plan, même quitté entre-temps : l'image entière dans son cadre, sans déformation, son coin
 * haut-gauche au coin de la case 0, 0 d'une scène ou au coin haut-gauche de la carte, à 60 %. Pendant le calage, l'appui
 * du plan ouvert cale le calque au point touché (`caler`, `src/noyau/edition/calque.ts` ; `advanceCalibration`,
 * `src/noyau/edition/calage.ts`), le glissé et le relâché n'ouvrent aucun geste : deux points de l'image, chacun suivi
 * de son nœud, le coin de case le plus proche du point touché sur une scène, le point touché sur la carte ; au second
 * nœud, la similitude qui les y envoie, à angle nul sans la rotation, isotrope dans le cadre de la carte (`CADRE`).
 * Changer de couche, de document ou ouvrir le plan d'un lieu l'abandonne. Chaque geste qui change les calques rend
 * `memoire: { calques, oublier, deplacer }` (`memoireDesCalques`) : tous les calques de la campagne dans la forme que
 * l'hôte garde (`{ version, scenes, carte }`), les chemins des planches des calques retirés, et ceux des planches de la
 * scène renommée, `{ de, vers }`, le chemin quitté et le chemin pris ; l'ouverture le rend aussi quand elle a retiré
 * des calques d'un autre format.
 */
/** Les zones propres à la scène ouverte de la session `s`. Le terrain s'ouvre sur le premier terrain, ou garde celui de
 *  l'outil ; le navire, sur le premier type et le premier cap. Les couches et la case pointée se lisent sur la vue de
 *  la scène (`vueDeLaScene`), ses navires posés par leurs ponts. */
function zonesDeLaScene(s: SessionDEdition): Partial<ZonesDeLEditeur> {
  const scene = sceneEditee(s);
  const terrain = s.outil.mode === 'terrain' ? s.outil.terrain : terrainIds(s.catalogue)[0];
  const outil = s.outil;
  const kindDeLOutil = (kind: 'prop' | 'personnage') => (outil.mode === 'entite' && outil.kind === kind ? outil.ref : undefined);
  const etages = couchesDeLaVue(s);
  const navires = typesDeNavire(s.catalogue);
  const typeDeNavire = (outil.mode === 'navire' ? navires.find(({ id }) => id === outil.ref) : undefined) ?? navires[0];
  const navire = typeDeNavire && { ref: typeDeNavire.id, cap: outil.mode === 'navire' ? outil.cap : CAPS_DES_PONTS[0] };
  const decor = kindDeLOutil('prop') ?? collectionDuCatalogue('props', s.catalogue)[0]?.id;
  const engin = outil.mode === 'emplacement' ? outil.trappingId : collectionDuCatalogue('siegeEngines', s.catalogue)[0]?.id;
  const fiche = kindDeLOutil('personnage') ?? fichesDePersonnage(s.catalogue)[0]?.id ?? null;
  const parapet = outil.mode === 'crenelage' ? outil.apparence : apparencesCrenelables(s.catalogue)[0]?.id;
  const outils = [
    boutonDEdition('outil/select', t('ecran.editeur.outil.select'), { geste: 'outil', outil: { mode: 'selection' } }, s.outil.mode === 'selection'),
    ...(terrain ? [boutonDEdition('outil/tile', t('ecran.editeur.outil.tile'), { geste: 'outil', outil: { mode: 'terrain', terrain } }, s.outil.mode === 'terrain')] : []),
    boutonDEdition('outil/height', t('ecran.editeur.outil.height'), { geste: 'outil', outil: { mode: 'hauteur', metres: HAUTEURS[0].metres } }, s.outil.mode === 'hauteur'),
    boutonDEdition('outil/wall', t('ecran.editeur.outil.wall'), { geste: 'outil', outil: { mode: 'arete', paint: 'wall' } }, s.outil.mode === 'arete'),
    boutonDEdition('outil/stair', t('ecran.editeur.outil.stair'), { geste: 'outil', outil: { mode: 'escalier', toZ: etages.find((z) => z > s.z) ?? s.z } }, s.outil.mode === 'escalier'),
    ...(parapet ? [boutonDEdition('outil/crenellated', t('ecran.editeur.outil.crenellated'), { geste: 'outil', outil: { mode: 'crenelage', apparence: parapet } }, s.outil.mode === 'crenelage')] : []),
    ...(decor ? [boutonDEdition('outil/prop', t('ecran.editeur.outil.prop'), { geste: 'outil', outil: { mode: 'entite', kind: 'prop', ref: decor } }, kindDeLOutil('prop') !== undefined)] : []),
    boutonDEdition('outil/personnage', t('ecran.editeur.outil.personnage'), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: fiche } }, kindDeLOutil('personnage') !== undefined, refusDuPersonnage(s)),
    ...(navire ? [boutonDEdition('outil/navire', t('ecran.editeur.outil.navire'), { geste: 'outil', outil: { mode: 'navire', ...navire } }, outil.mode === 'navire', refusDuNavire(scene))] : []),
    ...(engin ? [boutonDEdition('outil/emplacement', t('ecran.editeur.outil.emplacement'), { geste: 'outil', outil: { mode: 'emplacement', trappingId: engin } }, outil.mode === 'emplacement')] : []),
    boutonDEdition('outil/heroStart', t('ecran.editeur.outil.heroStart'), { geste: 'outil', outil: { mode: 'entite', kind: 'heroStart' } }, s.outil.mode === 'entite' && s.outil.kind === 'heroStart'),
    boutonDEdition('outil/entry', t('ecran.editeur.outil.entry'), { geste: 'outil', outil: { mode: 'entree' } }, s.outil.mode === 'entree'),
    boutonDEdition('outil/architecture', t('ecran.editeur.outil.architecture'), { geste: 'outil', outil: { mode: 'architecture', action: 'selection' } }, outil.mode === 'architecture'),
    boutonDEdition('outil/zone', t('ecran.editeur.outil.zone'), { geste: 'outil', outil: { mode: 'zone', zone: outil.mode === 'zone' ? outil.zone : ZONE_VARIANTS[0] } }, outil.mode === 'zone'),
    boutonDEdition('outil/erase', t('ecran.editeur.outil.erase'), { geste: 'outil', outil: { mode: 'gomme' } }, s.outil.mode === 'gomme'),
  ];
  const couches = etages.map((z) => boutonDEdition(`couche/${z}`, t('ecran.editeur.couche', { z }), { geste: 'couche', z }, s.z === z));
  const p = s.pointee;
  const vue = vueDeLaScene(s);
  const terrainPointe = p ? tileAt(vue, p.x, p.y, p.z, s.catalogue) : '';
  return {
    'editeur.titre': [ligne('scene', scene.label || scene.id)],
    'editeur.scenes': scenesDuProjet(s),
    'editeur.outils': [choix('outils', t('ecran.editeur.outils'), outils)],
    'editeur.options': options(s),
    'editeur.couches': [
      choix('couches', t('ecran.editeur.couches'), couches),
      boutonDEdition('couche/ajouter', t('ecran.editeur.couche.ajouter'), { geste: 'ajouterCouche' }),
      boutonDEdition('couche/retirer', t('ecran.editeur.couche.retirer'), { geste: 'retirerCouche' }, false,
        s.z === 0 ? t('ecran.editeur.couche.rez') : scene.layers.some((l) => l.z === s.z) ? null : t('ecran.editeur.couche.ponts')),
    ],
    'editeur.presse': presse(s),
    'editeur.pointee': [
      ...(p ? [ligne('pointee', t('ecran.editeur.pointee', { x: p.x, y: p.y, z: p.z, terrain: entreeDe('terrains', terrainPointe || undefined, s.catalogue)?.label ?? terrainPointe, hauteur: heightAt(vue, p.x, p.y, p.z) }))] : []),
      ...ligneDeLArete(s),
      ...ligneDeLaSelection(s),
    ],
    'editeur.calque': zoneDuCalque(s),
  };
}

/** Les libellés des outils de la carte du monde (`OUTILS_DE_LA_CARTE`) et du plan d'un lieu (`OUTILS_DU_PLAN_DU_LIEU`),
 *  sous `ecran.editeur.outil.`. */
const LIBELLES_DES_OUTILS_DE_LA_CARTE: { readonly [O in OutilDeLaCarte | OutilDuPlanDuLieu]: string } = {
  selection: 'select', lieu: 'lieu', chemin: 'chemin', motif: 'motif', etendue: 'etendue', trace: 'trace', region: 'region', epingler: 'epingler',
};

/** L'outil de mode `mode` de la carte du monde ou du plan d'un lieu que pose son bouton : un outil du décor garde le
 *  motif de l'outil actif s'il est le même, sinon prend son premier (`outilDuDecor`). */
const outilDuBouton = (s: SessionDEdition, mode: OutilDeLaCarte | OutilDuPlanDuLieu): SessionDEdition['outil'] => {
  const outil = { mode };
  if (!estOutilDuDecor(outil)) return outil as Exclude<SessionDEdition['outil'], OutilDuDecor>;
  return s.outil.mode === outil.mode ? s.outil : outilDuDecor(outil.mode);
};

/** L'esquisse de l'outil du décor ou de l'outil region de la session `s` (`EsquisseDuPlan`) : son outil, son motif
 *  (aucun pour une région) et ses points, en fractions du plan ; `null` sans esquisse. */
function esquisseDeLaSession(s: SessionDEdition): EsquisseDuPlan | null {
  const { geste, outil } = s;
  if (geste?.sorte !== 'esquisse' || (outil.mode !== 'etendue' && outil.mode !== 'trace' && outil.mode !== 'region')) return null;
  return { outil: outil.mode, motif: outil.mode === 'region' ? null : outil.motif, points: geste.points.map((p) => ({ x: p.x / UNITES_DU_PLAN_DE_CARTE, y: p.y / UNITES_DU_PLAN_DE_CARTE })) };
}

/** Le surlignage de l'élément du décor ou de la région de la carte ouverte de la session `s` que sa sélection désigne
 *  (`surligneDuDecor`, `surligneDeLaRegion`) : la région, ou le porteur de la carte à son chemin, quel que soit le décor
 *  qui le porte (`porteurDeLaSel`, `porteurDuProjet`) ; `null` sans lui. */
function surligneDeLaSession(s: SessionDEdition): string | null {
  const porteur = s.sel ? porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s)) : undefined;
  if (porteur?.sorte === 'region') return surligneDeLaRegion(projetEdite(s).worldMap!, porteur.id) ?? null;
  const lu = porteur && accesDe(porteur.sorte).document === 'carte' ? porteurDuProjet(accesDe(porteur.sorte), projetEdite(s), idDeLaSceneEditee(s), porteur.id) : undefined;
  return (lu && surligneDuDecor(lu.chemin, lu.donnee)) ?? null;
}

/** Le brouillon de la route tirée sur le plan de la carte : l'id de son bout et de son trait. */
const BROUILLON_DE_ROUTE = 'brouillon/route';

/** Le plan de la carte du monde ouverte de la session `s` (`PlanDeLaCarte`) : sa projection au cadre montré
 *  (`cadreMontre`, `planDuCadre`) sur tous ses lieux et toutes ses routes, chaque lieu à sa Taille écrite (`tailleEcrite`), le lieu
 *  sélectionné « ici » sur chaque nœud qui le désigne (`lieuDuNoeud`), sa sortie comprise, la route sélectionnée « depuis ici », chaque tracé (`RouteDuPlan.trace`) et chaque position en
 *  fractions du plan (÷ `UNITES_DU_PLAN_DE_CARTE`), et la route tirée en cours, du nœud de son lieu de départ à son bout,
 *  tracée entre eux deux. MyEdO/game#7300 */
export function planDeLEdition(s: SessionDEdition): PlanDeLaCarte {
  const carte = projetEdite(s).worldMap!;
  const route = s.geste?.sorte === 'liaison' ? s.geste : null;
  const choisi = (type: 'place' | 'route', id: string) => s.sel?.type === type && s.sel.id === id;
  const { noeuds, routes, auPlan, decor } = planDuCadre(carte, s.cadreMontre, carte, tailleEcrite, s.catalogue);
  const auPlanDeLaCarte = (q: { x: number; y: number }) => ({ x: q.x / UNITES_DU_PLAN_DE_CARTE, y: q.y / UNITES_DU_PLAN_DE_CARTE });
  const depart = route && garanti(noeuds.find((n) => n.id === auPlan(route.depuis)), route.depuis, 'départ de la route tirée');
  return {
    lieux: [
      ...noeuds.map(({ l }) => ({ ...l, ici: choisi('place', lieuDuNoeud(l)) })),
      ...(route ? [{ id: BROUILLON_DE_ROUTE, nom: '', ...auPlanDeLaCarte(route.bout), ici: false }] : []),
    ],
    routes: [
      ...routes.map((r) => ({ ...r, trace: r.trace.map(auPlanDeLaCarte), depuisIci: choisi('route', r.route) })),
      ...(route && depart ? [{ route: BROUILLON_DE_ROUTE, de: depart.id, vers: BROUILLON_DE_ROUTE, trace: [depart.pos, route.bout].map(auPlanDeLaCarte), depuisIci: true }] : []),
    ],
    symbole: LARGEUR_DU_SYMBOLE,
    decor,
  };
}

/** Le plan du lieu ouvert `plan` (`planDuLieuOuvert`) en élément `lieu/plan` : chaque point d'intérêt du lieu, nommé
 *  (`nomDuPoi`), à sa position dans le cadre (`PlacePoi.pos` ÷ `UNITES_DU_PLAN_DE_CARTE`), le désigné en `alerte`, aux
 *  unités du pointeur, sans décor (`DECOR_DU_PLAN_VIDE`). */
const planDuLieu = ({ lieu, poi }: NonNullable<ReturnType<typeof planDuLieuOuvert>>, cat: SessionDEdition['catalogue']): Plan => {
  const services = placeServices(lieu, undefined, cat);
  return {
    type: 'plan', id: 'lieu/plan', traits: [], unites: UNITES_DU_PLAN_DE_CARTE, cadre: null, emprise: EMPRISE_ENTIERE, noms: null, ecran: null, niveaux: [1], pions: [], symbole: LARGEUR_DU_SYMBOLE, decor: DECOR_DU_PLAN_VIDE, esquisse: null, surligne: null,
    points: (lieu.poi ?? []).map((p) => ({ type: 'point', id: p.id, nom: nomDuPoi(p, services), x: p.pos.x / UNITES_DU_PLAN_DE_CARTE, y: p.pos.y / UNITES_DU_PLAN_DE_CARTE, ton: p.id === poi ? 'alerte' : 'neutre', elements: [] })),
  };
};

/** Les zones propres à la carte du monde ouverte de la session `s` : son nom, puis, le plan d'un lieu ouvert
 *  (`planDuLieuOuvert`), ses outils (`OUTILS_DU_PLAN_DU_LIEU`) et ce plan (`planDuLieu`), sinon ceux de la carte
 *  (`OUTILS_DE_LA_CARTE`, `outilDuBouton`) et son plan (`planDeLEdition`, `planDeLaCarte`), avec l'esquisse en cours
 *  (`esquisseDeLaSession`) et le surlignage de l'élément du décor sélectionné (`surligneDeLaSession`), l'outil actif pressé ; les options de l'outil (`options`) ; le plan, aux unités du pointeur
 *  (`UNITES_DU_PLAN_DE_CARTE`) ; le calque de référence de la carte, hors du plan d'un lieu (`zoneDuCalque`). */
function zonesDeLaCarte(s: SessionDEdition): Partial<ZonesDeLEditeur> {
  const carte = projetEdite(s).worldMap!;
  const plan = planDuLieuOuvert(s);
  const outils = (plan ? OUTILS_DU_PLAN_DU_LIEU : OUTILS_DE_LA_CARTE).map((mode) => boutonDEdition(`outil/${LIBELLES_DES_OUTILS_DE_LA_CARTE[mode]}`, t(`ecran.editeur.outil.${LIBELLES_DES_OUTILS_DE_LA_CARTE[mode]}` as MsgKey), { geste: 'outil', outil: outilDuBouton(s, mode) }, s.outil.mode === mode));
  return {
    'editeur.titre': [ligne('carte', carte.label || carte.id)],
    'editeur.outils': [choix('outils', t('ecran.editeur.outils'), outils)],
    'editeur.options': options(s),
    'editeur.carte': [plan ? planDuLieu(plan, s.catalogue) : { ...planDeLaCarte('carte/plan', planDeLEdition(s)), unites: UNITES_DU_PLAN_DE_CARTE, esquisse: esquisseDeLaSession(s), surligne: surligneDeLaSession(s) }],
    'editeur.calque': zoneDuCalque(s),
  };
}

/** Les zones propres au document ouvert, par document : la scène (`zonesDeLaScene`), la carte du monde
 *  (`zonesDeLaCarte`) ; le narratif et le projet, aucune. */
const ZONES_DES_DOCUMENTS: { readonly [K in SorteDeDocument]: (s: SessionDEdition) => Partial<ZonesDeLEditeur> } = {
  scene: zonesDeLaScene,
  carte: zonesDeLaCarte,
  narratif: () => ({}),
  projet: () => ({}),
};

/** Chaque zone de l'éditeur, vide : celles qu'un document ne montre pas le restent. */
const ZONES_VIDES: ZonesDeLEditeur = {
  'editeur.titre': [], 'editeur.scenes': [], 'editeur.outils': [], 'editeur.options': [], 'editeur.couches': [], 'editeur.historique': [], 'editeur.presse': [],
  'editeur.fichier': [], 'editeur.pointee': [], 'editeur.logique': [], 'editeur.inspecteur': [], 'editeur.validation': [], 'editeur.calque': [], 'editeur.carte': [],
};

const historique = (s: SessionDEdition): Bouton[] => [
  boutonDEdition('annuler', t('ecran.editeur.annuler'), { geste: 'annuler' }, false, s.historique.passe.length ? null : t('ecran.editeur.rien.annuler')),
  boutonDEdition('retablir', t('ecran.editeur.retablir'), { geste: 'retablir' }, false, s.historique.futur.length ? null : t('ecran.editeur.rien.retablir')),
];

/** Les repères du plan de travail, à la mesure du document ouvert. MyEdO/game#6789 */
export function reperesDuPlan(s: SessionDEdition) {
  if (s.document === 'scene') {
    const { northDeg, dimensions: { w, h }, entities } = sceneEditee(s);
    return { nord: northDeg ?? 0, taille: `${w} × ${h} cases · ${entities.length} entité${entities.length > 1 ? 's' : ''}` };
  }
  const carte = s.document === 'carte' && projetEdite(s).worldMap;
  if (!carte) return {};
  const { places, routes, label, id } = carte;
  return { titre: label || id, routes: routes.map((r) => ({ ...r, mer: procedureDeLaVoie(r.voie?.id) === 'mer' })), taille: `${places.length} lieu${places.length > 1 ? 'x' : ''} · ${routes.length} route${routes.length > 1 ? 's' : ''}` };
}

/** Les zones natives du placement ; le projet y ajoute le titre, la sortie et l'inspecteur du pion choisi. */
export function zonesDuPlacement(s: SessionDEdition): ZonesDeLEditeur {
  return {
    ...ZONES_VIDES, 'editeur.historique': historique(s), 'editeur.presse': [dupliquer(s, t('ecran.editeur.placement.aucun'))],
    'editeur.pointee': [ligne('aide', t('ecran.editeur.placement.aide'))],
  };
}

/** Un personnage de la rencontre à placer, tel que le combat le montre. */
export interface PionDuPlacement extends ReturnType<typeof apparenceDuCombattant> {
  id: string;
  nom: string;
  camp: 'heros' | 'ennemi';
  x: number;
  y: number;
  z: number;
  /** Le côté de son empreinte, en cases. */
  empreinte: number;
  choisi: boolean;
}

const figureDuPersonnage = memoParIdentiteEtDeps<Scene['entities'][number], Pick<PionDuPlacement, 'portee' | 'forme' | 'empreinte'> | undefined>(memoByRef);

/** Les membres de la rencontre `combat` de la session `s`, chacun à l'apparence de sa fiche (`ficheEditee`,
 *  `apparenceDuCombattant`) et à son camp. MyEdO/game#7507 */
export function pionsDuPlacement(s: SessionDEdition, combat: string | null): PionDuPlacement[] {
  const scene = sceneEditee(s);
  const { narratif } = projetEdite(s);
  return (scene.encounters.find((enc) => enc.id === combat)?.members ?? []).flatMap((m) => {
    const ent = scene.entities.find((e) => e.id === m.entityId.id);
    const figure = ent && figureDuPersonnage(ent, [narratif, s.catalogue], () => {
      const fiche = ficheEditee(ent, narratif, s.catalogue);
      return fiche && { ...apparenceDuCombattant(fiche, s.catalogue), empreinte: footprintN(fiche, s.catalogue) };
    });
    return figure ? [{
      ...figure, id: ent.id, nom: nomALEcran(s, ent), camp: m.side === 'allie' ? 'heros' as const : 'ennemi' as const,
      x: ent.pos.x, y: ent.pos.y, z: ent.z ?? 0, choisi: s.sel?.type === 'entity' && s.sel.id === ent.id,
    }] : [];
  });
}

/** Le personnage que glisse la session de placement `s` tient-il à la case `p` : toute son empreinte dans la zone
 *  jouable, debout (`tientDebout`), hors des autres personnages ? */
function tientALaCase(s: SessionDEdition, p: { x: number; y: number }): boolean {
  const scene = vueDeLaScene(s);
  const ent = entiteDeLaSelection(scene, s.sel);
  if (!ent) return true;
  const cases = (e: Scene['entities'][number]) => entiteFootTiles(e, sceneMetresPerTile(scene), s.catalogue);
  const tenues = new Set(scene.entities.filter((e) => e.id !== ent.id && e.kind === 'personnage' && (e.z ?? 0) === s.z).flatMap(cases).map((c) => cleDeLaCase(c.x, c.y, s.z)));
  const tient = tientDebout(scene, { ...p, z: s.z }, tenues, s.catalogue);
  return cases({ ...ent, pos: p }).every((c) => dansLaZoneJouable(scene, c.x, c.y) && tient(c.x, c.y));
}

/** Les zones de l'éditeur de la session `s` : l'historique, le menu Fichier, la logique, l'inspecteur et la validation,
 *  communs aux documents, puis celles du document ouvert (`ZONES_DES_DOCUMENTS`), les autres vides (`ZONES_VIDES`). */
export function zonesDeLEditeur(s: SessionDEdition): ZonesDeLEditeur {
  const document = ZONES_DES_DOCUMENTS[s.document](s);
  const projet = projetEdite(s);
  const nom = projet.label || projet.id;
  return {
    ...ZONES_VIDES,
    'editeur.historique': historique(s),
    'editeur.fichier': [
      boutonDEdition('enregistrer', t('ecran.editeur.enregistrer'), { geste: 'enregistrer' }, false, refusDEnregistrer(s)),
      boutonDEdition('tester', t('ecran.editeur.tester'), { geste: 'tester' }, false, s.tester ? null : t('ecran.editeur.tester.indisponible')),
      ...DOCUMENTS_DU_MENU.map((document) => boutonDEdition(`document/${document}`, t(`ecran.editeur.document.${document}`), { geste: 'document', document }, s.document === document)),
    ],
    'editeur.logique': logique(s),
    'editeur.inspecteur': inspecteurDeLaSession(s),
    'editeur.validation': validation(s),
    ...document,
    'editeur.titre': document['editeur.titre']?.map((l) => ({ ...l, detail: nom || null })) ?? [ligne('projet', nom)],
  };
}

/** Les documents que le menu Fichier ouvre (`{ geste: 'document' }`). #3606 */
const DOCUMENTS_DU_MENU = ['scene', 'carte', 'narratif', 'projet'] as const;

/** Les avertissements que la validation montre d'emblée ; au-delà, leur nombre. */
const AVERTISSEMENTS_MONTRES = 20;

/** La validation de la scène éditée de la session `s`, la carte du monde et le narratif compris
 *  (`avertissementsDeLaSession`) : sans défaut, ce qu'elle a contrôlé ; sinon leur décompte, puis chaque avertissement,
 *  son niveau et son message, et, s'il désigne un fautif (`versLaFautive`), le bouton qui y mène ; au-delà des
 *  premiers, le nombre des autres. */
function validation(s: SessionDEdition): (Ligne | Bouton)[] {
  const ws = avertissementsDeLaSession(s);
  if (!ws.length) return [ligne('validation', t('ecran.editeur.validation.aucun', { controle: [t('ecran.editeur.validation.logique'), t('ecran.editeur.validation.architecture'), ...PLAN_DEFECT_FAMILIES.map((f) => f.title)].join(' ; ') }))];
  const erreurs = ws.filter((w) => w.level === 'error').length;
  return [
    ligne('validation', t('ecran.editeur.validation', { erreurs, avertissements: ws.length - erreurs })),
    ...ws.slice(0, AVERTISSEMENTS_MONTRES).flatMap((w, rang) => [
      ligne(`validation/${rang}`, t(`ecran.editeur.validation.${w.level}`, { message: w.message })),
      ...(versLaFautive(s, w) ? [boutonDEdition(`validation/${rang}/aller`, t('ecran.editeur.validation.aller'), { geste: 'avertissement', rang })] : []),
    ]),
    ...(ws.length > AVERTISSEMENTS_MONTRES ? [ligne('validation/reste', t('ecran.editeur.validation.reste', { n: ws.length - AVERTISSEMENTS_MONTRES }))] : []),
  ];
}

/** Les repères de la couche éditée de la session `s` : ses entités, puis ses entrées. */
function reperes(s: SessionDEdition): RepereDeLEdition[] {
  const scene = sceneEditee(s);
  const choisi = (type: 'entity' | 'entry', id: string) => s.sel?.type === type && s.sel.id === id;
  return [
    ...scene.entities.filter((e) => (e.z ?? 0) === s.z)
      .map((e) => ({ sorte: e.kind, id: e.id, x: e.pos.x, y: e.pos.y, z: s.z, nom: nomALEcran(s, e), choisi: choisi('entity', e.id) })),
    ...Object.entries(scene.entryPoints ?? {}).filter(([, p]) => (p.z ?? 0) === s.z)
      .map(([id, p]) => ({ sorte: 'entree' as const, id, x: p.x, y: p.y, z: s.z, nom: id, choisi: choisi('entry', id) })),
  ];
}

/** La surcouche du geste en cours de la session `s`, sur sa couche éditée, ses repères, ses zones et la poignée de la
 *  sélection. */
export function surcoucheDeLEdition(s: SessionDEdition): SurcoucheDeLEdition {
  const scene = sceneEditee(s);
  const g = s.geste;
  const cases = g?.sorte === 'trait' ? g.trace : g?.sorte === 'rectangle' ? casesDuRect(g.rect) : [];
  const seg = segmentDeLaSelection(scene, s.sel);
  const poignee = poigneeDeLaSelection(scene, s.sel, s.z);
  const aLaCouche = (c: { x: number; y: number }) => ({ x: c.x, y: c.y, z: s.z });
  return {
    cases: [...cases, ...s.volee].map(aLaCouche),
    arete: seg ? areteDessinee(scene, seg, s.catalogue) : null,
    reperes: reperes(s),
    zones: [
      ...[...zonesLues(scene), ...(s.outil.mode === 'architecture' ? ouvragesLus(s) : [])].filter((z) => z.z === s.z).map((z) => ({ sorte: z.sorte, nom: z.nom, cases: z.cases.map(aLaCouche), choisi: sameSel(z.sel, s.sel) })),
      ...defautSuivi(s),
    ],
    poignee: poignee && aLaCouche(poignee),
    zoneJouable: contourDeLaZoneJouable(scene).map(aLaCouche),
  };
}

/** Les cases du bord du rectangle de la zone jouable de `scene` ; aucune sans elle (toute la carte se joue). #4392 */
function contourDeLaZoneJouable(scene: Scene): { x: number; y: number }[] {
  const r = scene.zoneJouable;
  return r ? casesDuRect(r).filter((c) => c.x === r.x || c.y === r.y || c.x === r.x + r.w - 1 || c.y === r.y + r.h - 1) : [];
}

/** Le défaut de plan que suit la session `s`, ses cases de la couche éditée, choisi ; aucun sans lui, ou corrigé. */
function defautSuivi(s: SessionDEdition): ZoneDeLEdition[] {
  const cases = casesDuDefaut(s).filter((c) => c.z === s.z);
  return cases.length ? [{ sorte: 'defaut', nom: t('ecran.editeur.validation.defaut'), cases, choisi: true }] : [];
}

/** Le bouton des zones `z`, toutes ou certaines, qui joue le geste d'édition `edition`, un qui l'offre sans refus
 *  d'abord ; `undefined` si aucun ne le joue. */
export function boutonDeLEdition(z: Partial<ZonesDeLEditeur>, edition: unknown): Bouton | undefined {
  const joue = { edition };
  const geste = estObjet(edition) ? edition.geste : undefined;
  const jouant = Object.values(z).flat().flatMap((e: Ligne | Choix | Bouton | Formulaire | Plan) => (e.type === 'bouton' ? [e] : e.type === 'choix' || e.type === 'liste' ? e.valeurs : []))
    .filter((b) => 'edition' in b.jeu && b.jeu.edition.geste === geste && memeJsonCanonique(b.jeu, joue));
  return jouant.find((b) => !b.refus) ?? jouant[0];
}

const estEntier = (v: unknown): v is number => Number.isInteger(v);
const estNombre = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Le geste du formulaire de l'inspecteur que portent les zones `z`, joué `{ type, args }` : celui qui nomme la
 *  sélection ou la scène (`formulaireDuNom`), `{ geste: 'nommer', nom }`, le nom saisi, absent s'il est laissé vide ;
 *  celui qui change l'identifiant de la scène, de la carte du monde ou de la zone d'effet (`formulaireDeLIdentifiant`), `{ geste: 'identifier', id }`, ou
 *  d'un élément d'un porteur, l'action d'un décor ou le nœud d'un dialogue (`identifiantsDesElements`), `{ geste: 'identifier',
 *  id, element }`, ou la réponse d'un nœud, `{ geste: 'identifier', id, element, parent }`, quand les saisies fixes d'un
 *  formulaire des zones sont exactement les arguments qui précèdent l'identifiant ; celui
 *  qui décrit la scène, sa description, retirée si elle est laissée vide ; celui qui ajoute un drapeau de départ à la
 *  scène, vrai ; celui qui pose une troupe du personnage sélectionné, `{ geste: 'troupe', nombre }`, un entier entre
 *  `BORNES_DE_LA_TROUPE` ; celui qui tire d'un générateur en imposant des étapes (`formulaireDuTirage`), `{ geste: 'tirer',
 *  generateur, etablissement?, des? }`, chaque dé l'un de ceux qu'offre son étape, une étape au hasard sans dé ; celui qui écrit une valeur d'un formulaire tiré du schéma (`valeurDuFormulaire`), `args` son porteur,
 *  son chemin et la valeur saisie, `{ geste: 'valeur', porteur, chemin, valeur }`, quand un formulaire des zones porte
 *  ce porteur et ce chemin, ou qu'une valeur d'un de leurs choix joue ce geste même ; `undefined` si les zones ne
 *  portent pas ce formulaire ou si `args` n'est pas ce qu'il saisit. */
export function gesteDuFormulaire(z: Pick<ZonesDeLEditeur, 'editeur.inspecteur'>, jeu: unknown): GesteDEdition | undefined {
  const verbes: readonly unknown[] = VERBES_DE_FORMULAIRE;
  if (!estObjet(jeu) || Object.keys(jeu).length !== 2 || !verbes.includes(jeu.type) || !Array.isArray(jeu.args)) return undefined;
  const formulaires = z['editeur.inspecteur'].filter((e): e is Formulaire => e.type === 'formulaire' && e.verbe === jeu.type);
  if (jeu.type === 'valeur') {
    const lu = valeurDuFormulaire(z['editeur.inspecteur'], jeu);
    return lu && { ...lu, porteur: lu.porteur as PorteurDeValeur };
  }
  if (jeu.type === 'identifier') {
    const designe = (jeu.args as unknown[]).slice(0, -1);
    const id: unknown = jeu.args[jeu.args.length - 1];
    const offert = formulaires.some((f) => memeJsonCanonique(f.champs.flatMap((c) => (c.type === 'fixe' ? [c.valeur] : [])), designe));
    if (!offert || typeof id !== 'string') return undefined;
    const [element, parent] = [...designe].reverse() as (string | undefined)[];
    return { geste: 'identifier', id, ...(element === undefined ? {} : { element }), ...(parent === undefined ? {} : { parent }) };
  }
  if (jeu.type === 'troupe') {
    const [nombre, ...reste] = jeu.args as unknown[];
    const borne = estEntier(nombre) && nombre >= BORNES_DE_LA_TROUPE.min && nombre <= BORNES_DE_LA_TROUPE.max;
    return formulaires.length && !reste.length && borne ? { geste: 'troupe', nombre } : undefined;
  }
  if (jeu.type === 'tirer') {
    const designe = (jeu.args as unknown[]).slice(0, -1);
    const des: unknown = jeu.args[jeu.args.length - 1];
    const offert = formulaires.find((f) => memeJsonCanonique(f.champs.flatMap((c) => (c.type === 'fixe' ? [c.valeur] : [])), designe));
    const saisies = offert?.champs.flatMap((c) => (c.type === 'saisieObjet' ? c.champs : []));
    if (!saisies || !estObjet(des)) return undefined;
    const offre = ([etape, de]: [string, unknown]) => saisies.some((c) => c.type === 'saisieChoix' && c.nom === etape && c.valeurs.some((v) => v.valeur === de));
    if (!Object.entries(des).every(offre)) return undefined;
    const imposes = Object.fromEntries(Object.entries(des as Record<string, number | null>).flatMap(([etape, de]) => (de === null ? [] : [[etape, de]])));
    const [generateur, etablissement] = [...designe].reverse() as [string, string?];
    return { geste: 'tirer', generateur, ...(etablissement === undefined ? {} : { etablissement }), ...(Object.keys(imposes).length ? { des: imposes } : {}) };
  }
  const [valeur, ...reste] = jeu.args as unknown[];
  const vide = valeur === undefined || valeur === null;
  const optionnel = jeu.type === 'nommer' || jeu.type === 'decrire';
  if (reste.length || !(typeof valeur === 'string' || (vide && optionnel))) return undefined;
  if (!formulaires.length) return undefined;
  const texte = typeof valeur === 'string' ? valeur : undefined;
  switch (jeu.type) {
    case 'decrire': return { geste: 'scene', patch: { scalaires: { desc: texte?.trim() || null } } };
    case 'drapeau': return texte?.trim() ? { geste: 'scene', patch: { drapeaux: { [texte.trim()]: true } } } : undefined;
    default: return { geste: 'nommer', ...(texte !== undefined ? { nom: texte } : {}) };
  }
}

/** Le refus du formulaire de verbe `verbe` de l'inspecteur que portent les zones `z` qui se refuse (`Formulaire.refus`,
 *  le nom d'un porteur que désigne la carte du monde) ; `null` sans lui. */
const refusDuFormulaire = (z: Pick<ZonesDeLEditeur, 'editeur.inspecteur'>, verbe: unknown): string | null =>
  z['editeur.inspecteur'].find((e): e is Formulaire => e.type === 'formulaire' && e.verbe === verbe && e.refus !== null)?.refus ?? null;

/** Pourquoi la session `s` n'écrit pas la valeur du geste `g` (`refusDeLaValeur`), dit à l'auteur (`refusDeValeurDit`) ;
 *  `null` si elle l'écrit. */
function refusDeLaValeurDit(s: SessionDEdition, g: Extract<GesteDEdition, { geste: 'valeur' }>): string | null {
  const refus = refusDeLaValeur(s, g);
  return refus === null ? null : refusDeValeurDit(refus, g.chemin);
}

/** Pourquoi la session `s` ne joue pas le tirage du geste `g` (`refusDuTirage`), dit à l'auteur ; `null` si elle le joue. */
function refusDuTirageDit(s: SessionDEdition, g: Parameters<typeof refusDuTirage>[1]): string | null {
  const refus = refusDuTirage(s, g);
  return refus === null ? null : refusDeValeurDit(refus, ['tirage']);
}

/** Les verbes des formulaires de l'inspecteur. */
export const VERBES_DE_FORMULAIRE = ['nommer', 'identifier', 'decrire', 'drapeau', 'valeur', 'troupe', 'tirer'] as const;

/** Si `g` est l'issue de l'écriture d'un enregistrement au dépôt : `{ geste: 'enregistrement', reussi }`, rien de plus. */
function estLIssueDUnEnregistrement(g: unknown): g is Extract<GesteDEdition, { geste: 'enregistrement' }> {
  return estObjet(g) && g.geste === 'enregistrement' && typeof g.reussi === 'boolean' && Object.keys(g).length === 2;
}

/** Si `g` est l'issue du chargement d'une planche : `{ geste: 'chargement', image }`, `image` nulle ou
 *  `{ largeur, hauteur }` en pixels entiers positifs, rien de plus. */
function estLIssueDUnChargement(g: unknown): g is Extract<GesteDEdition, { geste: 'chargement' }> {
  if (!estObjet(g) || g.geste !== 'chargement' || Object.keys(g).length !== 2 || !('image' in g)) return false;
  const { image } = g;
  return image === null || (estObjet(image) && Object.keys(image).length === 2 && [image.largeur, image.hauteur].every((n) => estEntier(n) && n > 0));
}

/** Si `g` est l'issue du chargement d'un chapitre du `Source/` : `{ geste: 'chapitre', book, ch, texte }`, son livre et
 *  son chapitre en chaînes, `texte` le Markdown du chapitre ou `null` s'il n'a pas pu se charger, rien de plus. */
export function estLIssueDUnChapitre(g: unknown): g is Extract<GesteDEdition, { geste: 'chapitre' }> {
  return estObjet(g) && g.geste === 'chapitre' && Object.keys(g).length === 4 && typeof g.book === 'string' && typeof g.ch === 'string'
    && 'texte' in g && (g.texte === null || typeof g.texte === 'string');
}

/** Si `g` est un geste du pointeur : `{ geste: 'appui' | 'glisse' | 'relache', point: { case: { x, y }, f: { x, y } } }`,
 *  la case en entiers, le point fractionnaire en nombres finis, rien de plus. */
function estUnGesteDuPointeur(g: unknown): g is Extract<GesteDEdition, { point: unknown }> {
  if (!estObjet(g) || !['appui', 'glisse', 'relache'].includes(g.geste as string) || Object.keys(g).length !== 2 || !estObjet(g.point)) return false;
  const { point } = g;
  if (Object.keys(point).length !== 2 || !estObjet(point.case) || !estObjet(point.f)) return false;
  const { case: c, f } = point;
  return Object.keys(c).length === 2 && estEntier(c.x) && estEntier(c.y) && Object.keys(f).length === 2 && estNombre(f.x) && estNombre(f.y);
}

/** Le geste d'édition que joue `jeu` sur la session `s`, le même pour tous les hôtes : `{ type, args }`, le formulaire de
 *  l'inspecteur (`gesteDuFormulaire`), refusé en `validation` s'il n'est pas celui des zones, en `regle` de son refus
 *  (`refusDuFormulaire`) ; ou `{ edition }` : l'issue d'un enregistrement, d'un chargement de planche ou du chapitre
 *  attendu, refusée en `validation` hors de leur attente, un geste du pointeur, l'entité `entite` venue d'ailleurs à
 *  coller (`{ geste: 'coller', entite }`), refusée en `regle` sans case pointée sur la couche (`refusHorsCouche`) ou de sa
 *  première faute (`fautesDeLEntite`, dite par `refusDeValeurDit`), ou le geste d'un bouton des zones
 *  (`boutonDeLEdition`), refusé en `validation` sans lui, en `regle` de son refus. Une valeur que la session n'écrit pas
 *  (`refusDeLaValeurDit`), un nom, un identifiant qu'elle ne donne pas (`refusDuRenommage`), un tirage qu'elle ne joue pas
 *  (`refusDuTirageDit`), ou, au placement, une case où le personnage glissé ne tient pas (`tientALaCase`) se refuse en `regle`. Les
 *  effets d'`enregistrer` et de `tester` restent à l'hôte qui les porte. #6548 */
export function gesteDuJeuDeLEdition(s: SessionDEdition, jeu: object): GesteDEdition {
  let geste: GesteDEdition;
  if ('type' in jeu) {
    const zones = zonesDeLEditeur(s);
    const nomme = gesteDuFormulaire(zones, jeu);
    valider(nomme, 'editer : un formulaire des zones editeur.*, { type: nommer | identifier | decrire | drapeau, args: [texte] }, { type: tirer, args: [etablissement?, generateur, des] } ou { type: valeur, args: [porteur, chemin, valeur?] }');
    const refuse = refusDuFormulaire(zones, jeu.type);
    if (refuse) throw new ErreurDeGeste('regle', refuse);
    geste = nomme!;
  } else {
    const edition = 'edition' in jeu ? jeu.edition : undefined;
    if (estLIssueDUnEnregistrement(edition)) valider(s.depot?.enCours, 'editer : aucun enregistrement en cours');
    else if (estLIssueDUnChargement(edition)) valider(s.chargement, 'editer : aucun chargement de planche en cours');
    else if (estLIssueDUnChapitre(edition)) {
      const { book, ch } = edition;
      valider(s.source.chapitreEnAttente?.book === book && s.source.chapitreEnAttente.ch === ch, `editer : chapitre, ${book} ch.${ch} n’est pas le chapitre attendu`);
    }
    else if (estObjet(edition) && edition.geste === 'coller' && 'entite' in edition && Object.keys(edition).length === 2) {
      const horsCouche = refusHorsCouche(s);
      if (horsCouche) throw new ErreurDeGeste('regle', horsCouche);
      const [faute] = fautesDeLEntite(edition.entite, s.catalogue);
      if (faute) throw new ErreurDeGeste('regle', refusDeValeurDit({ regle: faute.message }, faute.chemin));
    }
    else if (estUnGesteDuPointeur(edition)) {
      if (s.placementDePersonnages && edition.geste === 'glisse' && s.geste && !tientALaCase(s, edition.point.case)) throw new ErreurDeGeste('regle', t('ecran.editeur.placement.refus'));
    }
    else {
      const b = boutonDeLEdition(zonesDeLEditeur(s), edition);
      valider(b, 'editer : edition, un geste du pointeur ({ geste: appui | glisse | relache, point: { case: { x, y }, f: { x, y } } }, la case en entiers), l’issue d’un enregistrement ({ geste: enregistrement, reussi }), celle d’un chargement de planche ({ geste: chargement, image: { largeur, hauteur } | null }), celle du chapitre attendu ({ geste: chapitre, book, ch, texte: texte | null }) ou le geste `{ edition }` d’un bouton des zones editeur.*');
      if (b!.refus) throw new ErreurDeGeste('regle', b!.refus);
    }
    geste = edition as GesteDEdition;
  }
  const refus = geste.geste === 'valeur' ? refusDeLaValeurDit(s, geste) : geste.geste === 'nommer' || geste.geste === 'identifier' ? refusDuRenommage(s, geste) : geste.geste === 'tirer' || geste.geste === 'relancer' ? refusDuTirageDit(s, geste) : null;
  if (refus) throw new ErreurDeGeste('regle', refus);
  return geste;
}

/** La session `s` après le jeu `jeu` (`gesteDuJeuDeLEdition`, puis `editer`) : ce que joue un hôte sans effet propre à
 *  `enregistrer` ni à `tester`. #6548 */
export const jouerDansLEdition = (s: SessionDEdition, jeu: object): SessionDEdition => editer(s, gesteDuJeuDeLEdition(s, jeu));

/** Le terrain de la scène en jeu d'une session (`terrainDeLaScene`), une fois par scène et par catalogue. */
const terrainDeLaVue = memoParIdentiteEtDeps<Scene, TerrainEnVue>(memoByRef);

/** Le terrain de la scène éditée de la session `s`, telle qu'elle se joue (`vueDeLaScene`), tout en vue sous le catalogue
 *  de la session : le même objet tant que ni la scène ni le catalogue ne changent. #6548 */
export const terrainDeLEdition = (s: SessionDEdition, couche?: number): TerrainEnVue => {
  const scene = vueDeLaScene(s);
  return terrainDeLaVue(scene, [s.catalogue, couche], () => terrainDeLaScene(scene, s.catalogue, couche));
};
