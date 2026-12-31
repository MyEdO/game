import type { AreteDessinee } from '../../noyau/index';
import type { Bouton, Choix, Formulaire, Ligne, Plan } from '../elements';

/**
 * L'éditeur de carte (#3508) est un état de l'hôte, qu'aucune partie ne touche : la session d'édition du noyau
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
 * `src/noyau/sceneEdit/entites.ts` : la case, le calage dans le jeu libre de son empreinte, aimanté au centre et aux bords, et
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
 * ou la scène sans sélection, se joue `{ type: 'nommer', args }` (`gesteDuFormulaire`, `src/hote/editeur/gestes.ts`), en `{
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
 * (`poserUneTroupe`, `src/noyau/sceneEdit/copies.ts`), chacune d'un id neuf, sur la case la plus proche de l'original, sur sa
 * couche, où toute son empreinte tient debout, joignable à pied depuis lui (`tientDebout`), hors des cases d'une autre
 * entité ou d'une copie posée ; ses Caractéristiques tirées au hasard (`combat.randomChars`, LDB 77 l.107), seedées sur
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
 * entité déjà fautive reste éditable. Sinon l'hôte refuse le geste en `regle`, sa raison dite (`refusDeLaValeurDit`,
 * `src/hote/editeur/gestes.ts`) : le champ que le formulaire n'offre pas, une valeur hors de sa sorte, un JSON illisible,
 * arrivé `null`, là où le champ ne l'admet pas, le champ requis dont la valeur est absente, ou la règle que l'entité
 * écrite enfreint ; la session reste telle quelle. Le schéma entier ne se vérifie qu'à l'enregistrement, à l'essai et
 * dans la validation : un objet ajouté vide y est une erreur jusqu'à ce qu'on le complète.
 *
 * La réponse porte la vue de l'éditeur : `zones` (`zonesDeLEditeur`, `src/hote/editeur/vues.ts`), les zones de l'éditeur,
 * dans l'ordre où chacune montre ses éléments :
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
   * relâché sur un autre lieu pose (`lierLieux`), sélectionnée, et sur une route y pose un point qu'il glisse
   * (`ajouterPassage`, `deplacerPassage`), retiré sur un bout ou un point voisin (`retirerPassage`) ; à la sélection encore, l'appui sur une pose du décor,
   * un sommet du contour d'une zone ou d'une région ou un point d'un tracé ou d'une route le sélectionne et son glissé le déplace
   * (`deplacerPose`, `deplacerSommet`, `deplacerSommetDeRegion`, `deplacerPoint`, `deplacerPassage`, un cran pour le glissé), sur un tracé,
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
   * L'hôte soumet le projet à jour à `essaiDeLaScene`, qui rend sa raison de refus ou le lancement du projet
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
   * haut du plan, son environnement (`ENVIRONNEMENTS`), chaque axe de son ciel (`AXES_DU_CIEL`) en liste, non
   * spécifié ou l'un de ses degrés, son Intégrité en liste, sans ou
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
   * retirer, et le formulaire qui en ajoute un, vrai.
   *
   * Chaque bouton joue `{ geste: 'scene', patch }` (`PatchDeScene`), `patch` portant `scalaires` (`desc`, `ambiance`,
   * `meteo`, `couvre`, `groups`, `metresPerTile`, `deplacement`, `ambientLight`, `environment`, `null` retirant le champ),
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
   * personnages de la scène et les emplacements du groupe et, parmi eux, le chef de pièce ; d'un emplacement ou d'une coque, son équipage exposé ;
   *
   * d'un personnage, son inventaire d'auteur (`inventaire`, chaque objet du projet par son id, vrai s'il est
   * porté) : chaque objet sur sa ligne `inventaire/<id>`, nommé du catalogue, « Porté » pour un objet qui se porte
   * (`seMetEnUsage`), pressé s'il l'est, que sa pression bascule en ôtant les pièces qu'il chevauche (`inventaireApres`,
   * `equipConflicts`), et « Retirer », ou une ligne qui dit qu'il n'en a aucun, puis, en liste, chaque objet du
   * catalogue et du narratif (`objetsInstanciablesDuProjet`) qu'il n'a pas, à ajouter, non porté ;
   *
   * d'un personnage d'une fiche du bestiaire sans profil d'auteur ni préréglage, son parcours de carrière
   * (EDO 79 l.13-17, `porterAuParcours`) : chaque carrière portée, la dernière l'actuelle, ses Niveaux en boutons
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
   * importance (`important`, `nemesis`), l'issue de sa Mort subite (`meurtSubitement`), son apparence (`appearance`), sans tenue pour un PNJ de carrière, ses couleurs par
   * emplacement de palette, son animation (`anim`) et, d'une coque, son véhicule (`vehicule`), ses Améliorations
   * (`upgrades`), ses postes (`postes`) et, d'un aéronef ou d'un véhicule qui plonge, son altitude (`altitude`), et, d'un membre d'équipage, sa station (`station`),
   * au contexte de sa fiche (`choixDuChamp`) : un preset, chacun de ceux que le narratif déclare, par son nom (toute référence narrative
   * offre les entrées du registre qu'elle désigne, `entreesNarratives`) ; un dialogue, chacun de ceux que sa scène
   * déclare (`dialoguesDeLaScene`) ; un poste neuf ou la pièce d'un poste, chaque engin de siège (`siegeEngines`), un
   * servant, chaque personnage de la scène sans coque et chaque emplacement du groupe, hors des autres servants de la coque, une munition du coffre,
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
   * appliquée par `inventaireApres`, `src/engine/items/rangement.ts`, l'inventaire vidé retiré), `parcours` (le parcours entier,
   * `parcoursRetouche`, sans carrière le retirant), `equipage` ou `couvre` (`null` : aucune) ; ou, du formulaire tiré du schéma, `{ geste: 'valeur', porteur:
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
   * joue sa réussite ou son échec (`barriere.test`, `barriere.reussite`, `barriere.echec`), d'un déclencheur, celui de sa condition d'entrée (`when`)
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
   * Chaque bouton joue `{ geste: 'zone', patch }` (`patchZone`, `src/noyau/sceneEdit/zonesDEffet.ts`), `patch` portant `z`, `once`,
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
   * l'exclusion) ou `masse` (`niveaux`, `profilDuToit`, `pitchDeg`, `material`, `ridge` et `eaveSide`, `null` : le long axe,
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
 */
export type CalqueAffiche =
  /** sur la couche éditée de la scène, posé sur le monde : ses coins en cases continues, `plan` la hauteur la plus
   *  fréquente des cases de sa couche en mètres (`planDuCalque`) ; planche `calques/<projet>/<scène>/<couche>` */
  | { sur: 'scene'; image: string; coins: { x: number; y: number }[]; plan: number; opacite: number; dessus: boolean }
  /** sur le plan de la carte du monde (`editeur.carte`), posé sur ce plan : ses coins en fractions (0..1) de son cadre,
   *  aux mêmes axes que ses points ; planche `calques/<projet>/carte` */
  | { sur: 'carte'; image: string; coins: { x: number; y: number }[]; opacite: number; dessus: boolean };
