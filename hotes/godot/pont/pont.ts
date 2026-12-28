/**
 * LE PONT DE L'HÔTE GODOT (#2928, contrat `CONTRAT.md`) : le transport JSON entre Godot et le noyau. Une méthode reçoit
 * au plus une chaîne JSON et rend toujours une chaîne JSON, `{ ok: true, … }` ou `{ ok: false, erreur }` ; elle ne lève
 * jamais. Le pont ne porte aucune règle : un geste passe par le module commun des hôtes (`src/hote/`), la vue est faite
 * des lecteurs du noyau, les jetons programmés sont tenus par numéro et rejoués quand Godot les rend. Le panneau que
 * l'écran tient ouvert, un seul à la fois (la fiche d'un combattant en statbloc, la création d'un héros), est un état
 * du pont, que les méthodes `fiche` et `creation` posent, jamais de la partie ; seul
 * l'engagement du héros créé la touche, et l'Effet de scène qui demande un héros neuf
 * (`demandeUnHeros`) ouvre la création comme « Nouveau héros ». Les modèles servis (`modeles`) sont un état du pont
 * aussi, que l'atelier et le combat lisent : chaque combattant dessiné se compose sur la base comme une composition de
 * l'atelier (`composerSurLaBase`).
 */
/**
 * @contrat En-tête
 * v8 (#2928, #2948, #3086, #3253, #3508).
 *
 * Godot est un hôte du noyau, au même titre que l'hôte texte (`hotes/texte/`) : il envoie des gestes et lit une vue
 * faite des lecteurs du noyau. Le pont (`pont.ts`) ne porte aucune règle ; il passe par le module commun des hôtes
 * (`src/hote/`). Ticket : #2928. Les tests `*.hors-store.test.ts` de ce dossier vérifient ce contrat.
 */
import {
  CLIC_DU_CHAMP,
  coeurDeLaPartie,
  estUnPointDeReprise,
  nommerLesRetraits,
  pointDeRepriseAGarder,
  refusDeSauvegarde,
  memesRegles,
  snapshotSave,
  unpackHouseRules,
  partieEnCours,
  herosPlaces,
  refusDeLancer,
  campagneDuJeu,
  lancementDuProjet,
  paquetDuJeu,
  cataloguesDeComposition,
  DESIGNATIONS,
  enTeteDuPorteur,
  editer,
  compendium,
  transactionDemandee,
  type SessionDuCompendium,
  type Catalogue,
  herosDuRosterOfferts,
  ouvrirLEdition,
  projetDuDepot,
  essaiDeLaScene,
  texteAEnregistrer,
  vueDeLaScene,
  FIRE_ARCS,
  ficheDEntite,
  libelleDuBord,
  lireApparenceDAuteur,
  lireComposition,
  lireSurchargesDEmblemes,
  siegeEngines,
  vehiculeDuCombattant,
  type FireArc,
  lumiereDeLaScene,
  porteeDuCombattant,
  type JeuDuNoyau,
  effetsDeLAppel,
  vitrineDesEffets,
  type Effet,
  type VitrineDesEffets,
  PREFERENCES,
  type PrefValue,
  meteoDuRegard,
  meteoDuLieu,
  aretesDeLaCouche,
  aretesDeLaScene,
  cotesDeMarchesDeLaCouche,
  cotesDeMarchesDeLaScene,
  piecesDeToitDeLaScene,
  type PieceDeToitPosee,
  type AreteDessinee,
  type CoteDeMarches,
  type EntreesDeLaPartie,
  coquesDeLaScene,
  estPoseParSesPonts,
  stationsDuNavire,
  type EmprisesDesCases,
  type CoqueDeLaScene,
  type StationDeNavire,
  casesDuGroupe,
  masqueDuRegard,
  plateauDeLaScene,
  regardDuJeu,
  REGARDS,
  type Regard,
  porteeDeComposition,
  presetDeComposition,
  couronnesDuMonde,
  retraitDuMonde,
  toitsDuMonde,
  volumeDuMonde,
  echantillonDessine,
  famillesDEchantillons,
  posesDesDecors,
  provenanceDesNavires,
  sceneDEchantillon,
  currentSeason,
  seasonLabel,
  type PoseDeDecor,
  type EchantillonDessine,
  type FamilleDEchantillons,
  type Composition,
  type GesteDEdition,
  type Scene,
  type SessionDEdition,
  type LectureAuSchema,
  type LigneDuJournal,
  type LumiereDeLaScene,
  type ProjectDoc,
  type Partie,
  type Programme,
  type ResultatDeLAppel,
  type VehiculeDuCombattant,
  type EmblemeResolu,
  planDeLaCouche,
  type OeilDuPlan,
  musiqueDeLaPartie,
  type MusiqueDeLaPartie,
  zonesQuiDurentEnVue,
  type ZoneQuiDure,
  type MarqueDEtat,
  type MeteoDuRegard,
  type MorceauDuMonde,
  type NappeDuMonde,
  type PlateauDeLaScene,
  type RetraitDuMonde,
  type VolumeDuMonde,
  cleDeLaVision,
  coquesEnVue,
  porteurEnVue,
  visionDuMonde,
  type VisionDuMonde,
  projetEdite,
  entreesDesFiches,
  paquetDisqueDuJeu,
  type Livre,
  humanizeRefus,
  sourceDeLaGraine,
} from '../../../src/noyau/index';
import {
  ErreurDeGeste,
  entreesDuJeu,
  nouvellesEntrees,
  ouvrirAuGroupe,
  ouvrirLeLancement,
  rouvrirLaSauvegarde,
  valider,
  type CategorieDErreur,
  type PartieAuGroupe,
} from '../../../src/hote/partie';
import { nouvelEntete, ouvrirLaPartie } from '../../../src/hote/partieDeTest';
import { envoyerLIntention, jouerLIntentionRecue } from '../../../src/hote/geste';
import {
  casesAtteignables,
  casesDesCiblesDe,
  champDuClic,
  marquesEnVue,
  occupantsEnVue,
  PROJECTION_SANS_BORNE,
  projeter,
  type CaseAtteignable,
  type Projection,
} from '../../../src/hote/projection';
import { estObjet } from '../../../src/lib/objet.mjs';
import { fenetreADessiner } from '../../../src/hote/gestes';
import { lignesDuJournal, zonesDeLEcran, type ZonesDeLaSuite } from '../../../src/hote/ecran/ensemble';
import { type ZonesDeLEcran } from '../../../src/hote/ecran/zones';
import { zonesDeLaFiche } from '../../../src/hote/fiche';
import { nu } from '../../../src/hote/ficheDePnj';
import {
  ameliorationsMontables,
  ameliorationsMontees,
  emblemeMonte,
  modelesDeLAtelier,
  noeudsCaches,
  paletteSelon,
  postesEnVigueur,
  postesMontes,
  type AmeliorationMontee,
  type ModelesDeLAtelier,
  type PosteMonte,
} from './atelier';
import { composerSurLaBase, type CompositionSurLaBase } from './composition';
import { estListeDeChaines } from '../asset/attache';
import { SAISONS, type Saison } from '../asset/element';
import type { TableDeClips } from '../asset/clips';
import {
  ligne,
  type Appel,
  type GesteDuRoster,
  type Ligne,
  type PanneauDeLHote,
  resume,
  type Apercu,
} from '../../../src/hote/elements';
import { boutonDeLaCreation } from '../../../src/hote/creation';
import { lignesSuivantes, panneauApres, panneauDesEvenements, type HoteDuPanneau, type PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { calquesGardes, suiteDesCalques } from '../../../src/hote/editeur/calques';
import { estLIssueDUnChapitre, gesteDuJeuDeLEdition, surcoucheDeLEdition } from '../../../src/hote/editeur/gestes';
import { zonesDeLEditeur } from '../../../src/hote/editeur/vues';
import {
  compendiumOuvert,
  confirmerLaTransaction,
  estLIssueDUneTransaction,
  fermetureDuCompendium,
  gesteDesZones,
  jouerAuCompendium,
  jouerLaTransaction,
  refusDuCompendiumDit,
  zonesDuCompendium,
} from '../../../src/hote/compendium';
import { hash32 } from '../../../src/lib/hash';
import { catalogueDeLaPartie, type ContenuDUnJeu } from '../../../src/hote/contenu';
import { zonesDesScenarios } from '../../../src/hote/scenarios';
import {
  AUTO_SLOT,
  MESSAGE_DU_REFUS,
  SAVE_SLOTS,
  ecrireLaSauvegarde,
  lireLaSauvegarde,
  nomDEmplacement,
  zonesDesSauvegardes,
  type AnySlot,
  type SaveSlot,
} from '../../../src/hote/sauvegardes';
import { graineDEntropie } from '../../../src/hote/entropie';
import { boutonDuRoster, coeurARouvrir } from '../../../src/hote/groupe';
import { zonesDeLAccueil } from '../../../src/hote/accueil';
import { chargerLesPreferences } from '../../../src/hote/preferences';
import { jouerUnReglage, zonesDesReglages } from '../../../src/hote/reglages';
import { lireUnGesteDuSalon, zonesDuSalon, type OuvertureDuSalon } from '../../../src/hote/salon';
import { creerLeSalon, type PortsDuSalon } from '../../../src/hote/coop/salon';
import type { SocketLike } from '../../../src/hote/coop/relay';
import { reglesDuStockage } from '../../../src/hote/reglesMaison';
import { composerLeJeu } from '../../../src/hote/catalogue';
import {
  fichierDuHeros,
  importerAuRoster,
  mettreAJourLeRoster,
  retirerDuRoster,
  rosterAMontrer,
  type RosterDuJeu,
  type RosterMontre,
} from '../../../src/hote/roster';
import { ecouterLesErreurs, type ErreurDePage } from '../../../src/lib/tracesDePage';
import { garanti } from '../../../src/lib/garanti';
import { libelleDeLaSource, texteDeLaMarque } from '../../../src/hote/journal';
import type { PlayerText } from '../../../src/i18n/playerText';
import type { Stockage } from '../../../src/lib/stockage';
import { t } from '../../../src/i18n';
import { enOctets } from './octets';

/** Le roster du jeu montré vide : la partie en cours, ou avant sa première lecture. */
const ROSTER_VIDE: RosterMontre = { heros: [], avis: null };

/** La catégorie d'une erreur du pont : celle d'un geste, ou `interne` pour une levée qu'aucun contrôle n'attendait. */
export type CategorieDuPont = CategorieDErreur | 'interne';

/** Une réponse du pont, avant sa mise en JSON. */
type Reponse = ({ ok: true } & Record<string, unknown>) | { ok: false; erreur: { categorie: CategorieDuPont; message: string } };

/** Le réseau que l'hôte donne au pont : les ports du salon (`PortsDuSalon`, `src/hote/coop/salon.ts`) qui ne sont
 *  pas ceux de la partie. */
export type ReseauDuPont = Pick<PortsDuSalon, 'relais' | 'fetch' | 'socket' | 'minuterie' | 'compression' | 'stockage'>;

/** Une erreur de la page (`error`, `unhandledrejection`) ou du réseau, relevée entre deux appels de `erreursGlobales`. */
type ErreurGlobale = Omit<ErreurDePage, 'pile'>;

/**
 * @contrat Corps d'un combattant
 * Les corps du combat (`VueDuPont.corps`). La vue compose chaque combattant dessiné (`combat.voisins.liste` en combat,
 * `exploration.heros` hors combat) sur la base servie par le dernier `modeles`, par `composerSurLaBase`
 * (`composition.ts`), comme `composer` compose une composition à l'atelier : les modèles servis sont un état du pont,
 * que l'atelier et le combat lisent, et aucun index de combat ne double celui de l'atelier (`corpsDe`, `pont.ts`).
 * `modeles` s'appelle avant ou après `demarrer` ; chaque vue suivante compose sur le dernier.
 */
export interface CorpsDuCombat {
  /**
   * `[sans-modeles]` avant tout `modeles` ; `[base-ambigue]` quand le dernier `modeles` sert zéro ou plusieurs bases
   * (le message les compte et les nomme) ; `null` sinon. Avec un refus, chaque combattant vaut `null`.
   */
  refus: string | null;
  /**
   * Par id de combattant dessiné (`combat.voisins.liste`, sinon `exploration.heros`), puis de héros placé qu'elle ne
   * dessine pas (`herosPlaces` : le groupe et toute réserve, candidats compris), que son portrait montre (`Portrait`,
   * `src/hote/elements.ts`, résolu par `combattantDeLEcran`) : `null` pour un combattant sans
   * portée ; sinon sa composition sur la base (`CompositionSurLaBase`, section « Composition d'un personnage ») et
   * `base`, l'id de cette base. Sa portée se compose sur la base par `composerSurLaBase` ; sous refus, il vaut `null`.
   */
  combattants: Record<string, (CompositionSurLaBase & { base: string }) | null>;
  /**
   * Par id de combattant dessiné : pour un combattant dessiné qui est un véhicule ou un engin, hors d'une coque de
   * `coques`, (`vehicule` de sa projection) dont le dernier `modeles` sert un élément `vehicule` de même `definition`
   * (`vehicules` de sa réponse, section « Atelier 3D »), son corps (`corpsDuVehicule`, `pont.ts`, que `vehicule`
   * compose aussi pour l'atelier) (`CorpsDuVehicule`, `CombattantProjete.vehicule`). Un véhicule n'a pas de base :
   * `refus` ne le touche pas (#2987). Une ligne de grappin y a de même le corps du décor de sa `creature`
   * (`corpsDeLObjet`, #6616), que l'hôte tourne vers son `lanceur`, une corde tendue entre eux.
   */
  vehicules: Record<string, CorpsDuVehicule>;
  /**
   * pour chaque coque que la scène porte et qui se montre par le monde, que le groupe voit (`coquesEnVue`,
   * `src/noyau/visionDuGroupe.ts` : un navire dont elle pose les ponts, #3686, ou une coque terrestre, #4471, en vue) et
   * dont le dernier `modeles` sert un élément `vehicule` de même `definition`, par l'id de son entité : sa pose
   * (`CoqueServie`).
   */
  coques: Record<string, CoqueServie>;
  /**
   * par type de décor (`props.json`) posé dans la scène dont le dernier `modeles` sert un élément `decor` de même
   * `cle.prop` (`decors` de sa réponse, section « Atelier 3D ») : ce modèle et ses poses, en la saison de l'horloge du
   * jeu (`currentSeason`), l'éditeur en aucune (`DecorServi`). Le pont choisit ensemble ces modèles et les surfaces
   * que le noyau compile pour leur seule prise. Un décor sans modèle reste peint par le volume.
   */
  decors: Record<string, DecorServi>;
}

/**
 * @contrat Corps d'un combattant
 * Un décor de la scène servi par son modèle (#4335), à la place des surfaces du volume qu'il pose.
 */
export interface DecorServi {
  /** l'id de son élément `decor` (`ModelesDeLAtelier.decors`). */
  element: string;
  /** chaque pose de ce décor dans la scène (`posesDesDecors`, section « Monde »), dans l'ordre du volume. */
  poses: PoseDeDecorServie[];
  /**
   * par emplacement de palette, la couleur de la saison du décor
   * (`selon.<saison>.palette` de son manifeste, `paletteSelon`) ; `{}` sans saison.
   */
  palette: Record<string, string>;
  /**
   * les noms des nœuds à cacher (`noeudsCaches`, `atelier.ts`) : pour chaque saison que nomme le
   * `selon` de son manifeste, `sans-<saison>` si c'est la sienne, `avec-<saison>` sinon.
   */
  caches: string[];
}

/**
 * @contrat Corps d'un combattant
 * Une pose d'un décor servi (`PoseDeDecor`, section « Monde »), et le navire qui la porte.
 */
export interface PoseDeDecorServie extends PoseDeDecor {
  /**
   * l'id de l'entité du navire posé par ses ponts qui emporte son entité (`provenanceDesNavires`), absent pour un décor
   * qu'aucun navire n'emporte : elle suit le glissement de sa coque (`MontageDesModeles`).
   */
  navire?: string;
}

/**
 * @contrat Atelier 3D
 * Une saison où montrer un échantillon dont un décor servi change selon la saison (#4335).
 */
export interface SaisonOfferte {
  /** l'id de la saison (`SAISONS`). */
  id: Saison;
  /** son libellé, celui de sa donnée (`seasonLabel`). */
  libelle: string;
}

/**
 * @contrat Corps d'un combattant
 * Une coque de la scène servie (#3686, #4471) : son corps et où se pose l'origine de son modèle (`CoqueDeLaScene`) ;
 * navire posé par ses ponts, où se tient l'occupant de chaque case de ses ponts que son modèle rogne
 * (`stationsDuNavire`, des `cases` du manifeste de son élément, #3767) et la mer que borde sa coque.
 */
export interface CoqueServie {
  /**
   * le corps de son véhicule (`corpsDuVehicule`, comme `vehicules[id]`, du véhicule de sa fiche,
   * `vehiculeDuCombattant`, à son cap, `taille` `reelle`).
   */
  corps: CorpsDuVehicule;
  /**
   * le point de la scène, en cases continues (la case centrée sur l'entier), sous l'origine de son modèle, à la
   * hauteur 0 de la scène : pour un navire, le centre de l'emprise de ses ponts, le repère du plan de ses ponts étant
   * celui du modèle (`pontsDeLaFiche.ts`) ; pour une coque terrestre, le centre de son empreinte.
   */
  centre: CoqueDeLaScene['centre'];
  /**
   * pour chaque case de ses ponts que son modèle rogne (`cases` du manifeste de l'élément, l'emprise libre de
   * chacune, #3767), la case et son étage (`x`, `y`, `z`) et `point`, le centre de cette emprise, en cases continues
   * (`stationsDuNavire`) : l'occupant de la case s'y tient (`Monde.lieu`, que pose `Monde.poser_les_stations`), à sa
   * place au centre de toute autre case. Navire posé par ses ponts seulement.
   */
  stations?: StationDeNavire[];
  /**
   * la clé `flottaison` des surfaces de la mer que borde sa coque (section « Monde »), l'id de son entité. Navire posé
   * par ses ponts seulement.
   */
  flottaison?: string;
}

/**
 * @contrat Corps d'un combattant
 * Le corps d'un véhicule servi (#2987), que le combat (`corpsDe`) et l'atelier (`vehicule`) composent tous deux
 * (`corpsDuVehicule`).
 */
export interface CorpsDuVehicule {
  /** l'id de cet élément, l'élément `vehicule` qui dessine sa fiche (`ModelesDeLAtelier.vehicules`). */
  element: string;
  /** le côté N des N×N cases qu'il couvre depuis sa case (coin nord-ouest). */
  empreinte: number;
  /** celle de sa projection. */
  taille: VehiculeDuCombattant['taille'];
  /** celui de sa projection. */
  cap: VehiculeDuCombattant['cap'];
  /** celle de sa projection (`VehiculeDuCombattant.palette`, résolue au noyau), vide sans couleur. */
  palette: Record<string, string>;
  /**
   * celui de sa projection si cet élément porte une surface `blason` (`emblemeMonte`, `atelier.ts`, la règle des
   * entrées de `montes`), absent sinon.
   */
  embleme?: EmblemeResolu;
  /**
   * les pièces montées à ses postes (`postesMontes`, `atelier.ts`) : chaque pièce de `postes` de sa projection dont le
   * dernier `modeles` sert un élément `vehicule` de même `definition`, à la position de son bord qui suit celles des
   * pièces précédentes de ce bord dans ses postes en vigueur (`postesEnVigueur`, `atelier.ts`) : `postes` du manifeste
   * de l'élément du véhicule (section « Atelier 3D »), chaque bord que nomme `selon.<amelioration>.postes` d'une
   * Amélioration de `ameliorations` de sa projection remplacé par les siens (MDG 12 l.364, Sabord), si ces postes
   * l'offrent ; chacune y porte `element`, l'id de son élément, `bord`, `position` et `palette`, celle du véhicule où
   * la palette de sa `teinte` colore (`findTeinteById`).
   */
  postes: PosteMonte[];
  /**
   * les pièces de ses Améliorations (`ameliorationsMontees`, `atelier.ts`) : pour chaque Amélioration de
   * `ameliorations` de sa projection dont le dernier `modeles` sert un élément `amelioration` de même
   * `cle.amelioration`, selon le `montage` de cet élément, une pièce à chacune des positions de `ancrages` de cette
   * Amélioration dans le manifeste du véhicule, ou une pièce à chaque position de `selon.<amelioration>.postes` de ce
   * manifeste, qui porte `poste` : son `bord`, `montre`, `ouvert` si une pièce de `postes` y est montée, `ferme` sinon,
   * et `cache`, l'autre (`ETATS_AU_POSTE`, `asset/element.ts`) ; chacune y porte `element` et `position`.
   */
  ameliorations: AmeliorationMontee[];
  /**
   * les noms des nœuds à cacher (`noeudsCaches`, `atelier.ts`) : pour chaque Amélioration que nomme le `selon` du
   * manifeste du véhicule ou celui d'une pièce de `ameliorations`, `sans-<amelioration>` si elle est dans
   * `ameliorations` de sa projection, `avec-<amelioration>` sinon (`noeudSelon`, `asset/element.ts`).
   */
  caches: string[];
  /** la table rôle → clip de cet élément (`clips` de son manifeste, `{}` sans clips). */
  clips: TableDeClips;
}

/**
 * @contrat Corps d'un combattant
 * Chaque combattant (`combat.actif`, `combat.voisins.liste` et `exploration.heros`) porte `vehicule`
 * (`vehiculeDuCombattant`, `src/noyau/apparence/combattant.ts`) : `null`, sauf pour une coque de `vehicles.json` ou un
 * engin de `siege-engines.json` (`findFicheDeVehicule`), qui y porte `definition`, l'id de sa fiche,
 * `empreinte`, le côté de son empreinte (`footprintN`), `taille`, `reelle` pour un engin, `empreinte` pour une coque,
 * dont la taille réelle à terre est le plateau de son pont (arbitrage du 2026-11-08, #2987), `cap`, son cap (`facing`
 * de l'état, `N` sans cap, comme au combat), `palette`, la couleur `#rrggbb` de chaque emplacement que colorent les couleurs de son apparence
 * d'auteur (`paletteDesCouleurs`), `postes`, la pièce de
 * chacun de ses postes à un bord (`postes` du combattant, MDG 12), dans leur ordre : `definition`, l'id de sa fiche
 * (`trappingId` de la pièce), `bord` (`FIRE_ARCS`) et `teinte`, celle de la pièce (`teinteDeLObjet`), `ameliorations`,
 * les ids des Améliorations de sa coque, celles de sa fiche puis celles installées (`hullNavalTraits`), sans ses Traits
 * (`kind` de `naval-traits.json`), et `embleme`, son emblème (`emblemeDe`, comme celui d'une portée ci-dessous), absent
 * sans emblème. Il porte aussi `portee`, ce qu'il porte (`porteeDuCombattant`, `src/noyau/apparence/combattant.ts`) :
 * une portée de composition, `null` quand son espèce n'a aucune race de rendu (la race d'apparence d'une espèce
 * jouable, `refChar`, sinon l'espèce si elle est une race de `raceAppearance.json`). Elle porte la tête de sa race ;
 * ses armes tenues, chacune à sa main (`prise`), puis rangées, chacune par ses apparences candidates
 * (`apparencesCandidates`), la première et, si elle est une variante, sa racine, sans les attaques naturelles ni les mains nues ; les
 * objets équipés qui revêtent des pièces (`piecesDeLObjet`) ; son armure : ses armures équipées, chacune par ses
 * localisations (`locs`), sinon les pièces que le profil de son porteur décrit par son Trait Armure
 * (`decritLeTraitArmure`, #6487), chacune par les localisations et le Groupe d'armure de son trapping, sinon, si son
 * armure de statbloc est portée (`armurePortee` de son apparence d'auteur, sinon de sa créature, #774 ; sans
 * déclaration, quand la matière lue de son Trait Armure n'est pas la peau), un objet par Groupe d'armure atteint,
 * couvrant les localisations dont les PA ont ce Groupe pour palier (`seuil` le plus haut atteint), de la `couche` la
 * plus haute à la plus basse ; chaque objet par le seul assembleur d'objet (`porteesDesObjets`), à sa teinte (`teinte` de l'arme ou de
 * l'objet, à défaut celle de son Groupe d'armure) ; puis la tenue et la coiffure de sa carrière et de son culte
 * (`tenueDeLaCarriere`, #3456, #5408), hors les pièces que masque la tenue (`sansLesPiecesMasquees`). Une pièce n'y est
 * portée qu'une fois, par le premier qui la revêt (sa pièce racine). Le couvre-chef de la tenue cède devant un objet de tête ou une armure portée à la tête.
 * Les mains s'attribuent en un seul lieu (`armesDuCombattant`,
 * `src/noyau/equipementDessine.ts`) : les mains explicites du set passent avant les armes sans main du statbloc, qui
 * prennent `main` puis `secondaire` ; un bouclier demande `secondaire` ; une arme à deux mains réserve les deux mains ; une attaque
 * naturelle ou les mains nues n'en réservent aucune ; le surplus est rangé, après les objets des sets non tenus, sans modifier les armes
 * persistées ni leurs règles de combat. Son emblème est celui de son apparence d'auteur (`EntityAppearance.embleme`,
 * une référence `{ id }` à un emblème de la garde-robe, que le schéma refuse inconnue ou d'une autre catégorie), sinon
 * celui de sa créature (`emblemeDe`). Son sexe est celui de son apparence, `M` par défaut : le corps neutre de la base,
 * clé `feminin` à 0. Sa `palette`, absente si aucune couleur ne colore un emplacement, est la couleur `#rrggbb`
 * de chaque emplacement que colorent les couleurs de sa race de rendu (`raceAppearance.json › couleurs`, une couleur
 * du nuancier par emplacement de palette, `couleursSchema`), chacune remplacée par celle de sa tenue, puis de sa
 * créature et de son apparence d'auteur (`EntityAppearance.couleurs`), résolues une fois au noyau
 * (`paletteDesCouleurs`). Une surface prend la palette de la teinte de l'objet qui l'apporte, sinon cette palette,
 * sinon garde la matière du modèle.
 */
/** Le corps du véhicule `vehicule` (`vehiculeDuCombattant`) sur les modèles servis `servis`, `null` si aucun élément
 *  `vehicule` de sa fiche n'est servi. Le combat (`corpsDe`) et l'atelier (`vehicule`) le composent tous deux ici. */
function corpsDuVehicule(vehicule: VehiculeDuCombattant, servis: { manifestes: Record<string, unknown>; modeles: ModelesDeLAtelier }): CorpsDuVehicule | null {
  const element = servis.modeles.vehicules[vehicule.definition];
  if (!element) return null;
  const palette = { ...vehicule.palette };
  const manifeste = servis.manifestes[element];
  const postes = postesMontes(manifeste, vehicule.ameliorations, vehicule.postes, servis.modeles.vehicules, palette);
  const ameliorations = ameliorationsMontees(manifeste, vehicule.ameliorations, postes, servis.modeles.ameliorations, servis.manifestes);
  const caches = noeudsCaches(manifeste, vehicule.ameliorations, ameliorations, servis.manifestes);
  const clips = estObjet(manifeste) && estObjet(manifeste.clips) ? manifeste.clips as TableDeClips : {};
  return { element, empreinte: vehicule.empreinte, taille: vehicule.taille, cap: vehicule.cap, palette, ...emblemeMonte(vehicule.embleme, manifeste), postes, ameliorations, caches, clips };
}

/** Le corps de l'objet `creature` en combat, sans portée (une ligne de grappin, `grappins.ts`) : l'élément `decor` servi à son
 *  id, sur sa case, tel que bâti ; `null` si aucun n'est servi. MyEdO/game#6616 */
const corpsDeLObjet = (creature: string, servis: { modeles: ModelesDeLAtelier }): CorpsDuVehicule | null => {
  const element = servis.modeles.decors[creature];
  return element ? { element, empreinte: 1, taille: 'reelle', cap: 'S', palette: {}, postes: [], ameliorations: [], caches: [], clips: {} } : null;
};

/** Une place d'un bord du véhicule de l'atelier : son bord, son rang parmi les places de ce bord (compté de 0), son libellé
 *  (`libelleDuBord`, puis le rang compté de 1) et la fiche de la pièce qui s'y monte (`null` : aucune). */
export interface PlaceDuVehicule {
  bord: FireArc;
  rang: number;
  label: string;
  piece: string | null;
}

/** Le véhicule de l'atelier (`vehicule`) : son corps, les places de ses bords dans ses postes en vigueur
 *  (`postesEnVigueur`), dans l'ordre de `FIRE_ARCS`, les fiches servies qui se montent à un poste, ses Améliorations, et
 *  celles qu'il peut monter (`montables`, `ameliorationsMontables`). */
export interface VehiculeDeLAtelier {
  vehicule: CorpsDuVehicule;
  places: PlaceDuVehicule[];
  pieces: string[];
  ameliorations: readonly string[];
  montables: string[];
}

/**
 * @contrat Vue
 * La vue : ce que rend `vue`, et la `vue` de chaque `Suite`.
 */
export interface VueDuPont {
  /**
   * la projection commune aux hôtes (`projeter`, `src/hote/projection.ts`), sans borne : Godot reçoit chaque liste
   * entière. Ses champs sont des données, jamais du texte mis en forme. Elle porte notamment `fenetre`
   * (`fenetreDuJeu` : la clé de la fenêtre qui tient la main, son propriétaire, ses gestes, `fermes` (chaque geste que
   * son flux de jet ferme maintenant, par sa clé, avec sa raison typée, `fermeturesDeLaFenetre`), l'id de
   * la rangée que ses gestes désignent), `jets` (`jetsEnVue`), et `combat`, avec `barre` (`etatDeLaBarre` :
   * `{ forme, raison }`), `offres` (`offresDeLActif`), `cibles` (`validTargets`), `apercu` (`battle.preview` :
   * `{ genre, cible, case, chemin, cout, couvert }`, `chemin` : chaque case que couvre en route le corps qui se déplace)
   * et `voisins` (les combattants en vue, chacun avec ses États `{ id, valeur }`) ; hors
   * combat, `gestes` (`gestesDExploration`, avec ou sans scène) et, sur une scène, `exploration`, avec `groupe` (la case
   * du groupe) et `etage` (sa couche, `null` sur une scène d'une seule couche), `heros` (chaque héros projeté comme un
   * combattant, à la case et la couche du groupe) et `entites` (celles que le groupe connaît, `entiteConnue`, hors des
   * coques qui se montrent par le monde, `seMontreParLeMonde`). Une position projetée (`pos` d'un combattant ou d'une entité, `case` de l'aperçu) est
   * `[x, y, z]`, la case et sa couche ; le plateau pose chacun, sa surbrillance comprise, sur le sol de sa couche
   * (`hauteurs`).
   */
  projection: Projection;
  /** les corps de ses combattants (`corpsDe`, `pont.ts`) : section « Corps d'un combattant ». */
  corps: CorpsDuCombat;
  /**
   * nomme la forme de la fenêtre qui tient la main (`FenetreADessiner.disposition`, `src/hote/gestes.ts`) : sa clé, ou
   * `<clé>/<jet>` pour l'étape d'un jet (`cascade/attaque` pour la fenêtre d'attaque) ; `null` sans fenêtre. L'hôte
   * n'écrit aucune clé de fenêtre : il cherche la scène qu'elle nomme.
   */
  disposition: string | null;
  /**
   * l'écran en éléments (`src/hote/elements.ts`), une liste par zone, dans l'ordre où la zone les montre
   * (`zonesDeLEcran`, `src/hote/ecran/ensemble.ts`), chacune sous sa clé de `ZonesDeLEcran`.
   */
  zones: ZonesDeLEcran;
  /**
   * liste les cases que le champ peint au tour de l'actif (`casesAtteignables`, `porteesDuTour`), celles où se pose sa
   * zone en pose (`casesDeLaPose`), et rien hors de ce tour.
   */
  cases: CaseAtteignable[];
  /**
   * le plateau de la scène (`plateauDeLaScene`, `src/noyau/monde/aretes.ts`) ; `null` sans scène. Sa `cleDuMonde`
   * inclut aussi la révision d'un index de décors dans le pont vivant. Un repli local garde la même clé.
   */
  plateau: PlateauDeLaScene | null;
  /**
   * la lumière de la scène (`lumiereDeLaScene`, `src/noyau/lumiereDeLaScene.ts`) : section « Lumière » ; `null` sans
   * scène.
   */
  lumiere: LumiereDeLaScene | null;
  /**
   * la musique que la partie joue (`musiqueDeLaPartie`, `src/noyau/musiqueDeLaPartie.ts`) : section « Musique » ;
   * `null` au silence.
   */
  musique: MusiqueDeLaPartie | null;
  /**
   * les zones qui durent sur le plateau (`zonesQuiDurentEnVue`, `src/noyau/effetsDeLAppel.ts`), chacune dessinée tant
   * qu'elle dure et nommée par sa `cle` d'une vue à l'autre (#3834) ;
   * chacune réduite à ses cases que le groupe voit (`caseDeZoneEnVue`), absente sans aucune (#3950) ;
   * une zone qui coupe la vue se montre entière dès que le groupe en voit le bord.
   */
  zonesQuiDurent: ZoneQuiDure[];
  /**
   * par id d'un combattant dessiné, ses marques durables (`marquesEnVue`, `src/hote/projection.ts`), dans leur ordre,
   * chacune servie avec son texte (`MarqueServie`) : son entité, la teinte, le visuel et le son en boucle de chacune
   * (#3834, #5876).
   */
  marques: Record<string, MarqueServie[]>;
  /**
   * nomme le verbe du clic du champ (`CLIC_DU_CHAMP`, `src/noyau/actionsDuNoyau.ts` ; la barre de l'actif ouverte, ou
   * en exploration sans fenêtre), qui prend la case cliquée, `{ x, y }` au rez, `{ x, y, z }` à la couche `z` (`Pt`),
   * puis, en combat, le combattant qui s'y tient : `{ type: champ, args: [case, occupant] }`, ou `[case]` sur une case
   * libre et hors combat, où il mène le groupe à la case ; `null` quand la barre de l'actif n'est ni ouverte ni tenue par
   * sa zone en pose, ou qu'une fenêtre tient la main hors combat : le champ ne se clique pas.
   */
  champ: typeof CLIC_DU_CHAMP | null;
  /**
   * donne, par case et couche `"x,y,z"`, l'id de l'occupant. En combat, le clic du champ désigne tout combattant
   * posé, hors de combat exclus, hors de vue compris. Pendant la désignation d'une personne par Colérique
   * (`personneChoisie`), seuls les occupants en vue figurent ici. En exploration, la case porte le PNJ connu qui a
   * une fiche : le clic droit ouvre son statbloc, le clic du champ désigne la case.
   */
  occupants: Record<string, string>;
  /**
   * donne, par id, la case `[x, y, z]` de chaque cible du combat :
   * celles de `combat.cibles` et celle de l'aperçu (`combat.apercu.cible`).
   * En vue ou non, lue à `battle.combatants`. Pendant `personneChoisie`, l'aperçu d'une cible hors de vue
   * ne se projette pas. Vide hors combat.
   */
  casesDesCibles: Record<string, [number, number, number]>;
  /**
   * la clé de la vision du groupe (`cleDeLaVision`, `src/noyau/visionDuGroupe.ts`).
   * `null` sans scène.
   * À son changement, Godot rappelle `vision`.
   */
  vision: string | null;
}

/**
 * @contrat Suite
 * Ce que la partie a produit depuis la `Suite` précédente, dont le plateau anime le journal.
 * Tout résultat que la partie rend au pont et qui porte un événement ou une ligne entre à sa file ; chaque `Suite`
 * relève d'abord la partie (ce que le réseau a écrit hors appel), puis prend la file entière : rien ne sort deux fois.
 * Limites :
 * - ce qu'un appel en erreur avait produit sort à la `Suite` suivante, lu sur l'état de cette `Suite` : ses effets
 *   s'y placent, son point de reprise s'y juge (`pointDeRepriseAGarder`), un héros neuf demandé y ouvre la création
 *   par-dessus un panneau ouvert entre-temps et le son d'un geste refusé à un siège sort avec une `Suite` sans rapport ;
 * - un jeton programmé par un appel en erreur attend la `Suite` suivante ;
 * - une réponse `interne` levée pendant la construction d'une `Suite` perd ce que cette `Suite` devait porter, jetons
 *   numérotés compris, restes de la file compris ; un reste dont le rendu lève fait donc répondre `interne` à l'appel
 *   suivant qui rend une `Suite`, une fois : la file est vide après lui.
 */
export interface Suite {
  /** la vue d'après (section « Vue »). */
  vue: VueDuPont;
  /**
   * Les jetons que la partie a programmés, chacun numéroté dans l'ordre d'arrivée (`tenueDesJetons`,
   * `src/hote/partie.ts`). `apresDeplacement` donne les identifiants des combattants dont le déplacement visible
   * de cet appel précède le `delai` en millisecondes. Dans une suite qui réunit plusieurs appels, seul le dernier
   * déplacement visible de chaque combattant est attendu par son appel. L'hôte qui présente ces déplacements
   * attend la fin ou l'abandon des parcours qu'il a démarrés. Il arme ensuite le minuteur et appelle
   * `reprendre { jeton: id }` une fois. Sans déplacement présenté, le délai court dès la pose de la suite. En coop,
   * seule la partie de l'hôte programme la suite du tour.
   */
  programmes: Programme[];
  /**
   * les lignes que la partie a écrites, `{ de: 'journal', entree, heure }` ou `{ de: 'combat', evenement, heure }`
   * (`LigneDuJournal`, `src/noyau/partie.ts`, `heure` le temps de jeu où elle s'écrit). Une entrée (`EntreeDuJournal`,
   * `src/engine/journal.ts`, l'`entree` d'un `evenement` comprise) est une donnée, que le pont rédige pour la zone
   * (`redigerLEntree`, `src/hote/journal.ts`).
   */
  journal: LigneDuJournal[];
  /**
   * ce que la `Suite` ajoute à l'écran (`ZonesDeLaSuite`) : sous `journal.lignes`, les lignes du journal en éléments
   * (`lignesDuJournal`, `src/hote/ecran/ensemble.ts`), chacune son id (`journal/<n>`, numérotée à la suite de la partie, le début
   * d'un round sous `journal/round/<n>`) ; une ligne par événement, les sous-lignes d'un événement à son `detail`,
   * montré au survol ; son ton dit ce qu'il pèse (le début d'un round en `alerte`, un Critique ou une mort en `echec`
   * sur un héros, en `reussite` sur un adversaire) ; un événement sans texte n'en écrit aucune. Chaque jour de jeu s'ouvre sur sa date
   * (`journal/jour/<jour>`, en `alerte` : « Festag · 30 Jahrdrung 2512 CI »), avant la première ligne écrite ce
   * jour-là, le premier jour de la partie compris. Les avis de l'hôte sur la partie suivent ces lignes, sans date :
   * une sauvegarde élaguée au chargement, la session du salon (siège fermé, lien perdu, fin par le relais ou par l'hôte),
   * chacun une ligne `avis/<n>` en ton neutre, `n` unique sur la vie du pont. Godot les ajoute à la zone de même source.
   */
  zones: ZonesDeLaSuite;
  /**
   * ce que la partie donne à voir et à entendre, dans l'ordre où elle l'a joué (`effetsDeLAppel`,
   * `src/noyau/effetsDeLAppel.ts` : section « Effets »).
   */
  effets: EffetServi[];
}

/**
 * Un effet tel que le pont le sert : un `geste` y porte le nom de son entité (`libelle`), que le pont compose depuis la
 * donnée (`libelleDeLaSource`), le texte de son cartouche.
 * @contrat Effets
 */
export type EffetServi =
  /** tout effet autre qu'un geste, tel que le noyau le rend */
  | Exclude<Effet, { quoi: 'geste' }>
  /** un geste, avec le nom de son entité (`libelle`) */
  | (Extract<Effet, { quoi: 'geste' }> & { libelle: PlayerText });

/**
 * Une marque durable telle que le pont la sert : la marque (`MarqueDEtat`) et son `texte`, que le pont compose depuis la
 * donnée de son entité (`texteDeLaMarque`).
 * @contrat Effets
 */
export interface MarqueServie extends MarqueDEtat {
  /** le nom de son entité, suivi de sa valeur au-delà d'un ; d'une perte, la perte et sa cause (« Tour perdu (Stupide) »). */
  texte: PlayerText;
}

/** La marque `m` telle que le pont la sert (`MarqueServie`). */
const servirLaMarque = (m: MarqueDEtat): MarqueServie => ({ ...m, texte: texteDeLaMarque(m) });

/** Le remplaçant de la réponse en JSON : un élément à `detail` nul qui porte un aperçu reçoit pour détail, que Godot montre
 *  au survol (`projet/scripts/bulle.gd`), le résumé du texte nu de son aperçu (`nu`, `resume`), sa seule source. */
export const bulleDeLApercu = (_cle: string, v: unknown): unknown => {
  if (!v || typeof v !== 'object' || !('apercu' in v) || !('detail' in v) || v.detail) return v;
  const detail = resume(nu((v.apercu as Apercu | undefined)?.texte ?? ''));
  return detail ? { ...v, detail } : v;
};

/** L'effet `e` tel que le pont le sert (`EffetServi`). */
const servir = (e: Effet): EffetServi => (e.quoi === 'geste' ? { ...e, libelle: libelleDeLaSource({ entite: e.entite }) } : e);

/**
 * @contrat Monde
 * Ce qui nomme un morceau du volume ou une nappe dans un manifeste.
 */
interface EmpreinteDuMonde {
  /** Sa clé (`MorceauDuMonde.cle`, `NappeDuMonde.cle`). */
  cle: string;
  /** L'empreinte de son contenu : Godot garde le nœud posé tant qu'elle ne bouge pas. */
  empreinte: string;
}

/**
 * @contrat Monde
 * Le manifeste du volume du monde (`VolumeDuMonde`), sans géométrie : Godot demande à `morceaux` ceux dont
 * l'empreinte a bougé.
 */
interface ManifesteDuVolume {
  /** L'échelle de la scène, en mètres par case (`VolumeDuMonde.metresParCase`). */
  metresParCase: number;
  /** La hauteur (m) de la surface de chaque case, par couche (`VolumeDuMonde.hauteurs`). */
  hauteurs: VolumeDuMonde['hauteurs'];
  /** La source et la révision à rendre à `retablirDecors` si un modèle de décor échoue à la pose. */
  secoursDecors?: SecoursDecors;
  /** Chaque morceau du volume, sa clé et son empreinte, dans l'ordre du volume. */
  morceaux: EmpreinteDuMonde[];
}

/** La source d'un monde que le pont a publié. */
type SourceDuMonde = 'partie' | 'edition' | 'atelier';

/**
 * @contrat Monde
 * L'identité du monde publié que `retablirDecors` répare.
 */
interface SecoursDecors {
  /** Le monde du jeu (`partie`), de l'éditeur (`edition`) ou de l'échantillon (`atelier`). */
  source: SourceDuMonde;
  /** Le numéro de sa publication, valable pour tous ses replis. */
  revision: number;
}

/** Les modèles indexés ensemble par un appel de `modeles`. */
interface ModelesServis {
  manifestes: Record<string, unknown>;
  modeles: ModelesDeLAtelier;
  revision: number;
  indisponibles: Set<string>;
}

/** La sélection du pont, par identifiant de type de décor posé. */
interface SelectionDeDecors {
  index: ModelesServis | null;
  servies: ReadonlySet<string>;
}

/** Le dernier monde rendu à une source, avec la sélection dont il a reçu la géométrie. */
interface MondePublie {
  scene: Scene;
  catalogue: Catalogue;
  selection: SelectionDeDecors;
  secours?: SecoursDecors;
}

const sansDecorsServis: ReadonlySet<string> = new Set();

const memeSelection = (a: SelectionDeDecors, b: SelectionDeDecors): boolean =>
  a.index === b.index && a.servies.size === b.servies.size && [...a.servies].every((id) => b.servies.has(id));

const secoursDe = (publication: MondePublie): Pick<ManifesteDuVolume, 'secoursDecors'> =>
  publication.secours && publication.selection.servies.size ? { secoursDecors: publication.secours } : {};

/** Le manifeste du volume publié. */
const manifesteDe = ({ metresParCase, hauteurs, morceaux }: VolumeDuMonde, publication: MondePublie): ManifesteDuVolume =>
  ({ metresParCase, hauteurs, morceaux: empreintesDe(morceaux), ...secoursDe(publication) });

/** La clé et l'empreinte de chacun de `contenus`. */
const empreintesDe = (contenus: readonly EmpreinteDuMonde[]): EmpreinteDuMonde[] => contenus.map(({ cle, empreinte }) => ({ cle, empreinte }));

/** Ceux de `contenus()` dont la clé est dans `cles`, dans l'ordre de `contenus()` ; `contenus` n'est pas appelé si
 *  `cles` est vide. */
const parCles = <T extends EmpreinteDuMonde>(contenus: () => readonly T[], cles: readonly string[]): T[] => {
  if (!cles.length) return [];
  const voulues = new Set(cles);
  return contenus().filter(({ cle }) => voulues.has(cle));
};

/** Les géométries de `apres` dont l'empreinte diffère de celle par clé dans `avant`. */
function geometriesChangees<T extends EmpreinteDuMonde>(avant: readonly T[], apres: readonly T[]): T[] {
  const empreintes = new Map(avant.map(({ cle, empreinte }) => [cle, empreinte]));
  return apres.filter(({ cle, empreinte }) => empreintes.get(cle) !== empreinte);
}

/**
 * @contrat Monde
 * La réponse de `monde` : le manifeste du volume du monde de la scène en cours, de ses nappes de toit, de ses
 * couronnes crénelées, et sa météo sous le regard de la partie.
 */
export interface MondeDuPont {
  /** le manifeste du volume du monde de la scène en cours (`ManifesteDuVolume`), `null` sans scène. */
  monde: ManifesteDuVolume | null;
  /** la clé (`nappeKey`) et l'empreinte de chaque nappe de toit (`toitsDuMonde`), une par masse de bâtiment. */
  toits: EmpreinteDuMonde[];
  /**
   * la clé (`edgeKey`) et l'empreinte de chaque couronne crénelée (`couronnesDuMonde`), une par mur fortifié debout de
   * chaque couche : celle d'un mur abattu quitte la liste, celles de ses voisins changent d'empreinte.
   */
  couronnes: EmpreinteDuMonde[];
  /**
   * La météo (`meteoDuRegard`, `src/noyau/monde/meteo.ts`, `MeteoDuRegard`) est celle que le lieu montre
   * (`meteoDuLieu`, `fxDuLieu` : aucune en intérieur ni pour un temps hors de `ambiance.json › iso.weather` et une
   * visibilité hors de `iso.visibilite`), sous le regard de la partie. Ce qui tombe (`pluie`, `null` sans `precip`
   * en donnée et au plateau, où une particule vue dans l'axe de sa chute n'est qu'un point) ne tombe qu'au-dessus
   * des bandes de cases à ciel ouvert (`openSkyRuns`, la vérité d'abri
   * `shelterField`) : une averse par bande (`averses` : la boîte d'où partent ses particules, centre et demi-étendues
   * en mètres au plafond de la donnée au-dessus du sol le plus haut, et leur nombre, la densité de la donnée par m² de
   * sol, `MAX_PRECIP` au plus pour la scène), le sens unitaire de la chute vent compris et sa vitesse (m/s), la taille
   * d'une particule (m), le temps qu'elle met à tomber jusqu'au sol le plus bas (s), sa teinte et son opacité. Les
   * nappes de brume (`nappes`, en tactique seulement : vues d'en haut, elles s'empileraient en voile, et l'immersion
   * resserre la brume de profondeur, section « Lumière ») sont plates, une par couche de la donnée, au-dessus du sol le
   * plus bas et des seules bandes à ciel ouvert, celles du temps puis celles de la visibilité : leurs triangles en
   * mètres, leur teinte, leur opacité. Le temps et la visibilité du lieu entrent dans `plateau.cleDuMonde`.
   */
  meteo: MeteoDuRegard | null;
}

/**
 * @contrat Monde
 * La réponse de `morceaux` : la géométrie de chaque clé demandée, une clé absente de la scène omise. Les surfaces
 * `priseSeulement` gardent leurs positions et leurs cases, les normales et couleurs étant réservées au dessin.
 * Les ornements servis sur une nappe de toit reposent sur leur modèle. Les planches et échantillons obtenus par
 * `creerPontFige` gardent l'intégralité des recettes pour le repli local de Godot.
 * Par `appeler`, ses tableaux en nombres.
 * Par `appelerEnOctets`, l'en-tête d'`enOctets` (`EnteteDesMorceaux`, `pont/octets.ts`) : ses tableaux en bornes, sans
 * ses UV (`uv`), que Godot ne lit pas.
 */
export interface MorceauxDuPont {
  /** les morceaux du volume demandés (`MorceauDuMonde`). */
  volume: MorceauDuMonde[];
  /**
   * les nappes de toit demandées (`NappeDuMonde`) : leurs pans de couverture (matière `roof--<id>`) et leurs pignons,
   * de la matière du mur qu'ils prolongent (`structure--<id>`, `closureAppearance`).
   */
  toits: NappeDuMonde[];
  /**
   * les couronnes crénelées demandées (`NappeDuMonde`), posées au sommet de la face pleine du mur dressé à leur pied
   * (`couronnesDesParcours`, `piedDeLArete`), chacune la part sur son arête de la couronne de son parcours.
   */
  couronnes: NappeDuMonde[];
}

/** La partie `partie` dont chaque résultat rendu passe d'abord à `verser` : tout résultat entre à la file au moment où
 *  il est rendu. Un instantané reçu recompose d'abord son catalogue sous les règles maison de l'hôte qu'il porte, si
 *  elles diffèrent des siennes. */
const enFile = (partie: Partie, verser: (resultat: ResultatDeLAppel) => ResultatDeLAppel): Partie => ({
  etat: partie.etat,
  reprojeterLEquipement: partie.reprojeterLEquipement,
  tirerUnBrouillon: partie.tirerUnBrouillon,
  leverLeBrouillon: partie.leverLeBrouillon,
  leverLeTirage: partie.leverLeTirage,
  leverUneRecrue: partie.leverUneRecrue,
  leverLeDeDuPlan: partie.leverLeDeDuPlan,
  recomposer: partie.recomposer,
  reprendreLaCadence: () => verser(partie.reprendreLaCadence()),
  envoyer: (intention) => verser(partie.envoyer(intention)),
  lancer: (lancement) => verser(partie.lancer(lancement)),
  entrer: (entree) => verser(partie.entrer(entree)),
  poserLeGroupe: (lieu) => verser(partie.poserLeGroupe(lieu)),
  jouerLeFlowDeScene: (entree) => verser(partie.jouerLeFlowDeScene(entree)),
  installerLeReserviste: (id, logement) => verser(partie.installerLeReserviste(id, logement)),
  transfererLeReservisteSurPlace: (id, compagnie) => verser(partie.transfererLeReservisteSurPlace(id, compagnie)),
  renvoyerLesHeros: (ids, portee) => verser(partie.renvoyerLesHeros(ids, portee)),
  remettreLesDotations: (remises) => verser(partie.remettreLesDotations(remises)),
  rendreLaRencontre: (rapport) => verser(partie.rendreLaRencontre(rapport)),
  envoyerLaBande: (compagnie) => {
    const envoi = partie.envoyerLaBande(compagnie);
    verser(envoi);
    return envoi;
  },
  rendreLaBande: (save) => verser(partie.rendreLaBande(save)),
  reprendre: (jeton) => verser(partie.reprendre(jeton)),
  abonner: partie.abonner,
  relever: () => verser(partie.relever()),
  recevoir: (instantane) => {
    const { rules = {}, coeur } = unpackHouseRules(instantane);
    const { catalogue } = partie.etat();
    const { composition } = catalogue;
    if (!memesRegles(rules, composition.regles) || coeur !== coeurDeLaPartie(catalogue)) partie.recomposer(composerLeJeu({ ...composition, regles: rules, coeur }));
    const { neuve, autreScene, ...resultat } = partie.recevoir(instantane);
    return { ...verser(resultat), neuve, autreScene };
  },
  fermer: partie.fermer,
});

/** Les clés de l'entrée d'un geste : celles d'une suite, ou celles d'un verbe (`Geste`). */
const clesDuGeste = (e: Record<string, unknown>): readonly string[] => ('suite' in e ? ['suite'] : ['type', 'args', 'siege']);

/** La valeur de `lu`, le champ `champ` de l'entrée de `methode` lu par le noyau ; refusée en `validation`, chaque faute à
 *  son chemin. */
function valeurLue<T>(methode: string, champ: string, lu: LectureAuSchema<T>): T {
  if (lu.ok) return lu.valeur;
  throw new ErreurDeGeste('validation', `${methode} : ${champ}, ${lu.fautes.map(({ chemin, message }) => `${chemin.join('.') || '(racine)'} : ${message}`).join(' ; ')}`);
}

/** La composition `brut` de `methode`, lue par le noyau sous `cat` (`lireComposition`). */
const compositionDe = (methode: string, brut: unknown, cat: Catalogue): Composition => valeurLue(methode, 'composition', lireComposition(brut, cat));

/** L'entrée d'une méthode : l'objet JSON de `json` (aucune entrée, ou `null` : `{}`), dont chaque clé est l'une de ses
 *  `cles`. */
function entreeDe(methode: string, json: string | null | undefined, cles: readonly string[] | ((e: Record<string, unknown>) => readonly string[])): Record<string, unknown> {
  if (json == null) return {};
  let entree: unknown;
  try {
    entree = JSON.parse(json);
  } catch {
    throw new ErreurDeGeste('validation', `${methode} : entrée JSON illisible`);
  }
  valider(estObjet(entree), `${methode} : l’entrée est un objet JSON`);
  const e = entree as Record<string, unknown>;
  const admises = typeof cles === 'function' ? cles(e) : cles;
  const enTrop = Object.keys(e).filter((k) => !admises.includes(k));
  valider(!enTrop.length, `${methode} : ${enTrop.join(', ')} hors de l’entrée (${admises.length ? `clés : ${admises.join(', ')}` : 'aucune clé'})`);
  return e;
}

/** Le projet de la campagne `id` que porte `texte`, le texte que le dépôt sert (`servir.mjs`, `depot/<id>`) : du JSON,
 *  que la porte prouve sous le catalogue `cat` (`projetDuDepot`), de cet `id`. */
function projetServi(id: string, texte: unknown, cat: Catalogue): ProjectDoc {
  valider(typeof texte === 'string', 'editer : projet, le texte du projet que sert le dépôt');
  let lu: unknown;
  try {
    lu = JSON.parse(texte as string);
  } catch {
    throw new ErreurDeGeste('validation', 'editer : projet, JSON illisible');
  }
  const passe = projetDuDepot(lu, cat);
  if (!passe.ok) throw new ErreurDeGeste('validation', `editer : ${passe.refus}`);
  valider(passe.valeur.id === id, `editer : projet, le projet ${passe.valeur.id} au lieu de ${id}`);
  return passe.valeur;
}

/** L'index des chapitres du `Source/` que porte `texte`, le texte que sert le poste (`servir.mjs`, `source/manifest.json`) :
 *  du JSON, par livre son sigle et ses chapitres, chacun sa graphie et son titre. */
function manifesteServi(texte: unknown): NonNullable<SessionDEdition['source']['manifeste']> {
  valider(typeof texte === 'string', 'manifeste, le texte de l’index des chapitres que sert le poste');
  let lu: unknown;
  try {
    lu = JSON.parse(texte as string);
  } catch {
    throw new ErreurDeGeste('validation', 'manifeste, JSON illisible');
  }
  const chapitre = (c: unknown) => estObjet(c) && typeof c.ch === 'string' && typeof c.titre === 'string';
  const livre = (l: unknown) => estObjet(l) && typeof l.abbr === 'string' && Array.isArray(l.chapitres) && l.chapitres.every(chapitre);
  valider(estObjet(lu) && Object.values(lu).every(livre), 'manifeste, par livre { abbr, chapitres: { ch, titre }[] }');
  return lu as NonNullable<SessionDEdition['source']['manifeste']>;
}

/** Le pont des planches et recettes figées sur le contenu `contenu` du jeu, avec la géométrie de chaque décor
 *  disponible localement. */
export function creerPontFige(contenu: ContenuDUnJeu<Livre>) {
  return creerPont(null, null, contenu, false);
}

/** Le pont sur le stockage `stockage` de son hôte (`null` : aucun, rien ne se sauvegarde), sur son réseau `reseau`
 *  (`null` : aucun, aucun salon) et sur le contenu `contenu` que le jeu lui remet, ses campagnes et ses scénarios de
 *  test joués avec le catalogue commun (`catalogueDeLaPartie`, qui lève sur un id remis déjà au catalogue) : ses
 *  méthodes, chacune appelée par `appeler`. */
export function creerPont(stockage: Stockage | null, reseau: ReseauDuPont | null, contenu: ContenuDUnJeu<Livre>, secoursDesDecors = true) {
  const catalogue = catalogueDeLaPartie(contenu.scenarios);
  const { campagnes } = contenu;
  /** Les entrées des fiches de dossier que le jeu remet, servies à la session d'édition que le pont ouvre. */
  const entreesServies = entreesDesFiches(contenu.dossiers);
  /** Les préférences du joueur reposées depuis le stockage. */
  const reposerLesReglages = (): void => {
    chargerLesPreferences(stockage);
  };
  reposerLesReglages();
  /** Les règles maison du joueur, lues au stockage, écrites par les réglages : celles des parties qu'il ouvre ou
   *  rejoint. Sans stockage, elles restent pour la session. */
  let regles = reglesDuStockage(stockage);
  /** Une partie que le pont tient (`tenir`) ; `miroir` : celle d'un invité assis, reflet de la partie de l'hôte ;
   *  `avis` : les avis de l'hôte sur elle (sauvegarde élaguée, session du salon), que sa prochaine `Suite` ou sa
   *  clôture dit. */
  type Tenue = PartieDeLHote & {
    file: ResultatDeLAppel[];
    refusRecus: string[];
    avis: string[];
    refusPrioritaire: boolean;
    aDire: boolean;
    miroir: boolean;
    pas: number;
    panneau: PanneauDeLHote;
    roster: RosterMontre;
    regard: Regard;
  };
  let ouverte: Tenue | null = null;
  /** La partie que le pont tient pendant qu'il rejoint un salon, avant que son joueur soit assis (méthode `salon`). */
  let jonction: Tenue | null = null;
  /** Les lignes des miroirs clos que `nouvelles` dira (`quittee`), le rang de la suivante et le jour dit
   *  (`lignesDuJournal`), `null` sans clôture à dire. */
  let quittee: { lignes: ZonesDeLaSuite['journal.lignes']; rang: number; jour: number | null } | null = null;
  /** Le rang du prochain avis (`lignesDesAvis`), unique sur toutes les parties du pont et `quittee` : un avis n'est pas
   *  une entrée du journal, il ne compte pas au rang des lignes du journal (`PartieDeLHote.lignes`, `quittee.rang`). */
  let rangDesAvis = 0;
  /** Le roster du jeu du pont dans son stockage, `null` sans stockage (MyEdO/game#5218). */
  const rosterDuJeu: RosterDuJeu | null = stockage && { stockage, jeu: contenu };
  /** Le service `persisterLeHeros` du pont, celui de toutes ses parties : le héros déjà au roster du jeu y est mis à
   *  jour, sous le catalogue de la partie (#3041). */
  const persisterLeHeros: EntreesDeLaPartie['persisterLeHeros'] = (hero, cat) => mettreAJourLeRoster(rosterDuJeu, cat, hero);
  /** Le numéro du premier jeton de la prochaine partie : celui qui suit le dernier de la partie quittée (`quitter`). */
  let premierJeton = 0;
  const erreurs: ErreurGlobale[] = [];
  /** La levée `erreur` du réseau, hors d'un appel de Godot, dite à `erreurs` ; ne lève pas. */
  const dire = (erreur: unknown): void => {
    erreurs.push({ message: erreur instanceof Error ? erreur.message : String(erreur), source: 'reseau' });
  };
  /** `f`, dont la levée est dite (`dire`). */
  const enrobee = <A extends unknown[]>(f: (...a: A) => void) => (...a: A): void => {
    try {
      f(...a);
    } catch (erreur) {
      dire(erreur);
    }
  };
  /** L'écouteur `f` enrobé, `null` sans lui. */
  const ecouteurEnrobe = <A extends unknown[]>(f: ((...a: A) => void) | null) => f && enrobee(f);
  /** La socket `ws` du réseau, dont chaque écouteur posé est enrobé ; `bufferedAmount` relu, `send` et `close` délégués. */
  const socketEnrobee = (ws: SocketLike): SocketLike => ({
    send: (data) => ws.send(data),
    close: (code, reason) => ws.close(code, reason),
    get bufferedAmount() { return ws.bufferedAmount; },
    get onopen() { return ws.onopen; },
    set onopen(f: SocketLike['onopen']) { ws.onopen = ecouteurEnrobe(f); },
    get onmessage() { return ws.onmessage; },
    set onmessage(f: SocketLike['onmessage']) { ws.onmessage = ecouteurEnrobe(f); },
    get onclose() { return ws.onclose; },
    set onclose(f: SocketLike['onclose']) { ws.onclose = ecouteurEnrobe(f); },
    get onerror() { return ws.onerror; },
    set onerror(f: SocketLike['onerror']) { ws.onerror = ecouteurEnrobe(f); },
  });
  /** Le salon du pont, sur les ports de `reseau` enrobés et sur la partie ouverte ; aucun sans réseau. */
  const salon = reseau && creerLeSalon({
    ...reseau,
    socket: (url) => socketEnrobee(reseau.socket(url)),
    minuterie: { programmer: (suite, delai) => reseau.minuterie.programmer(enrobee(suite), delai) },
    panne: dire,
    abonner: (ecouteur) => demarree().partie.abonner(ecouteur),
  });
  /** L'ouverture du salon que le pont tient, hors de la partie. */
  let ouverture: OuvertureDuSalon = null;
  /** Pose l'ouverture `o`, et lève le drapeau de la partie ouverte. */
  const poserLOuverture = (o: OuvertureDuSalon): void => {
    ouverture = o;
    if (ouverte) ouverte.aDire = true;
  };
  /** Les manifestes et les modèles du dernier `modeles`, que `composer` et les corps de la vue lisent. */
  let modeles: ModelesServis | null = null;
  /** Les mondes rendus et leur révision, tenue par source le temps d'une publication et de ses replis. */
  const mondesPublies: Partial<Record<SourceDuMonde, MondePublie>> = {};
  let revisionDuMonde = 0;
  /** La session de l'éditeur de carte (`editer`) et la couche du dernier monde qu'elle a rendu. */
  let edition: { session: SessionDEdition; coucheRendue: number } | null = null;
  /** La session du Compendium (`compendium`), `null` avant qu'il s'ouvre. */
  let codex: SessionDuCompendium | null = null;
  /** La transaction du Compendium jouée sur sa bibliothèque candidate, dont l'hôte n'a pas rendu l'issue de l'écriture
   *  disque ; elle survit à la réouverture du Compendium. */
  let enAttente: Extract<ReturnType<typeof jouerLaTransaction>, { ok: true }> | null = null;
  /** Le catalogue que le pont sert : celui de la partie qu'il tient, sinon celui de l'hôte sous la composition du contenu
   *  et les règles du joueur. */
  const catalogueDuPont = (): Catalogue => (ouverte ?? jonction)?.partie.etat().catalogue ?? composerLeJeu({ ...contenu.composition, regles });
  /** Remet le catalogue que le pont sert (`catalogueDuPont`) aux sessions de l'éditeur et du Compendium. */
  const remettreLesSessions = (): void => {
    const cat = catalogueDuPont();
    if (codex) codex = { ...codex, catalogue: cat };
    if (edition) edition = { ...edition, session: { ...edition.session, catalogue: cat } };
  };
  /** Recompose le catalogue de la partie tenue sous sa composition, puis remet le catalogue du pont aux sessions
   *  (`remettreLesSessions`), après qu'une écriture du Compendium a remplacé la bibliothèque de l'hôte. */
  const remettre = (): void => {
    const tenue = (ouverte ?? jonction)?.partie;
    tenue?.recomposer(composerLeJeu(tenue.etat().catalogue.composition));
    remettreLesSessions();
  };
  /** Ce qui construit le lancement de la dernière scène mise à l'essai par l'éditeur, que `demarrer { essai }` ouvre. */
  let essai: Parameters<typeof ouvrirLeLancement>[2] | null = null;

  const demarree = () => {
    if (!ouverte) throw new ErreurDeGeste('validation', 'aucune partie : demarrer ou ouvrir d’abord');
    return ouverte;
  };

  /** Refuse `methode`, qui ouvre une partie, quand une partie est ouverte ou qu'un salon se rejoint. */
  const sansPartie = (methode: string): void => {
    valider(!ouverte, `${methode} : une partie est ouverte ; quitter d’abord`);
    valider(!jonction, `${methode} : un salon se rejoint ; quitter le salon d’abord`);
  };

  /** Par id de son entité, chaque coque `coques` de `scene` dont un élément `vehicule` est servi (`CoqueServie`), un
   *  navire posé par ses ponts avec ses stations et sa flottaison : le jeu celles que le groupe voit (`coquesEnVue`),
   *  l'éditeur toutes (`coquesDeLaScene`). */
  const coquesServies = (scene: Scene, coques: readonly CoqueDeLaScene[]): Record<string, CoqueServie> => Object.fromEntries(coques.flatMap(({ id, vehicule, centre }) => {
    const corps = modeles && corpsDuVehicule(vehicule, modeles);
    if (!modeles || !corps) return [];
    if (!estPoseParSesPonts(scene, id)) return [[id, { corps, centre }]];
    const manifeste = modeles.manifestes[corps.element];
    const emprises = estObjet(manifeste) && estObjet(manifeste.cases) ? manifeste.cases as EmprisesDesCases : {};
    return [[id, { corps, centre, stations: stationsDuNavire(scene, id, emprises), flottaison: id }]];
  }));

  /** Les types de décor posés que sert l'index courant, lus aussi par le volume et les nappes. */
  const selectionDe = (scene: Scene, cat: Catalogue): SelectionDeDecors => {
    const index = modeles;
    if (!index || !Object.keys(index.modeles.decors).length) return { index, servies: sansDecorsServis };
    const servies = new Set<string>();
    for (const { prop } of posesDesDecors(scene, cat)) {
      if (Object.prototype.hasOwnProperty.call(index.modeles.decors, prop) && !index.indisponibles.has(prop)) servies.add(prop);
    }
    return { index, servies };
  };

  /** Les décors réservés à la prise quand l'hôte sait demander leur recette à nouveau. */
  const decorsDePrise = (selection: SelectionDeDecors): ReadonlySet<string> | undefined =>
    secoursDesDecors ? selection.servies : undefined;

  /** Retient la scène et la sélection effectivement publiées, pour les demandes de géométrie et le secours. */
  const publierLeMonde = (source: SourceDuMonde, scene: Scene, selection: SelectionDeDecors, catalogue: Catalogue): MondePublie => {
    const avant = mondesPublies[source];
    if (avant?.scene === scene && avant.catalogue === catalogue && memeSelection(avant.selection, selection)) return avant;
    const secours = secoursDesDecors ? { source, revision: ++revisionDuMonde } : undefined;
    return (mondesPublies[source] = { scene, catalogue, selection, secours });
  };

  /** Par type de décor sélectionné, le modèle et ses poses (`posesDesDecors`), en la saison `saison`
   *  (`null` : aucune, le modèle tel que bâti). */
  const decorsServis = (scene: Scene, { index, servies }: SelectionDeDecors, saison: Saison | null, cat: Catalogue): Record<string, DecorServi> => {
    const servis: Record<string, DecorServi> = Object.create(null);
    if (!index || !servies.size) return servis;
    const { entites } = provenanceDesNavires(scene, cat);
    for (const pose of posesDesDecors(scene, cat)) {
      if (!servies.has(pose.prop)) continue;
      const element = index.modeles.decors[pose.prop];
      const manifeste = index.manifestes[element];
      const navire = pose.entId === undefined ? undefined : entites.get(pose.entId);
      (servis[pose.prop] ??= { element, poses: [], palette: paletteSelon(manifeste, saison), caches: noeudsCaches(manifeste, saison ? [saison] : [], [], {}) }).poses.push(navire ? { ...pose, navire } : pose);
    }
    return servis;
  };

  /** Chaque saison de `SAISONS`, à son libellé, dès que le `selon` d'un décor de `decors` en nomme une ; aucune sinon. */
  const saisonsOffertes = (decors: Record<string, DecorServi>, index: ModelesServis | null): SaisonOfferte[] =>
    index && Object.values(decors).some(({ element }) => Object.keys((index.manifestes[element] as { selon?: object }).selon ?? {}).length)
      ? SAISONS.map((id) => ({ id, libelle: seasonLabel(id) }))
      : [];

  /** Les corps des combattants dessinés de `projection`, puis des héros placés de `etat` (`herosPlaces` : le groupe et
   *  toute réserve, ce que `combattantDeLEcran` résout hors des dessinés) qu'elle ne dessine pas, chacun
   *  sa portée composée sur l'unique base servie, leurs véhicules servis, hors des coques que la scène montre par le
   *  monde, et ces coques servies. */
  const corpsDe = (projection: Projection, etat: JeuDuNoyau, selection: SelectionDeDecors | null): CorpsDuCombat => {
    const { scene } = etat;
    const dessines = projection.combat?.voisins.liste ?? projection.exploration?.heros ?? [];
    const portees = [
      ...dessines.map(({ id, portee }) => ({ id, portee })),
      ...herosPlaces(etat).filter((h) => !dessines.some((d) => d.id === h.id)).map((h) => ({ id: h.id, portee: porteeDuCombattant(h, etat.catalogue) })),
    ];
    const coques = scene ? coquesDeLaScene(scene, etat.catalogue) : [];
    const bases = modeles?.modeles.bases ?? [];
    const refus = !modeles
      ? '[sans-modeles] aucun modeles appelé'
      : bases.length !== 1 ? `[base-ambigue] ${bases.length} base(s) servie(s)${bases.length ? ` (${bases.map((b) => b.id).join(', ')})` : ''}, une attendue` : null;
    const base = refus === null ? bases[0] : null;
    return {
      refus,
      combattants: Object.fromEntries(portees.map(({ id, portee }) => [id, base && portee ? { base: base.id, ...composerSurLaBase(base, modeles!.manifestes, portee) } : null])),
      vehicules: Object.fromEntries(dessines.flatMap(({ id, vehicule, creature, portee }) => {
        const corps = modeles && (vehicule ? !coques.some((n) => n.id === id) && corpsDuVehicule(vehicule, modeles) : creature && !portee && corpsDeLObjet(creature, modeles));
        return corps ? [[id, corps]] : [];
      })),
      coques: scene ? coquesServies(scene, coquesEnVue(etat, scene)) : {},
      decors: scene && selection ? decorsServis(scene, selection, currentSeason(etat.gameTime, etat.catalogue), etat.catalogue) : {},
    };
  };

  const vueDe = (o: Tenue): VueDuPont => {
    const etat = o.partie.etat();
    const projection = projeter(etat, o.pas, o.lignes, PROJECTION_SANS_BORNE);
    const combat = projection.combat;
    const fenetre = fenetreADessiner(etat);
    const regard = regardDuJeu(o.regard, !!etat.battle);
    const selection = etat.scene ? selectionDe(etat.scene, etat.catalogue) : null;
    const plateau = etat.scene ? plateauDeLaScene(etat.scene, meteoDuLieu(etat), casesDuGroupe(etat), regard, etat.catalogue) : null;
    const index = selection?.index;
    const cleDesDecors = secoursDesDecors && index && Object.keys(index.modeles.decors).length
      ? index.revision.toString(36) : null;
    return {
      projection,
      corps: corpsDe(projection, etat, selection),
      disposition: fenetre?.disposition ?? null,
      zones: zonesDeLEcran(etat, projection, fenetre, o.panneau, o.roster, campagnes),
      cases: casesAtteignables(etat),
      plateau: plateau && cleDesDecors ? { ...plateau, cleDuMonde: `${plateau.cleDuMonde}/${cleDesDecors}` } : plateau,
      lumiere: etat.scene ? lumiereDeLaScene({ ...etat, scene: etat.scene }, regard, etat.catalogue) : null,
      musique: musiqueDeLaPartie(etat),
      zonesQuiDurent: zonesQuiDurentEnVue(etat),
      marques: Object.fromEntries(Object.entries(marquesEnVue(etat, combat?.voisins.liste ?? projection.exploration?.heros ?? [], etat.catalogue)).map(([id, marques]) => [id, marques.map(servirLaMarque)])),
      champ: champDuClic(etat, projection),
      occupants: occupantsEnVue(etat, projection),
      casesDesCibles: casesDesCiblesDe(etat, combat),
      vision: etat.scene ? cleDeLaVision({ ...etat, scene: etat.scene }) : null,
    };
  };

  /**
   * @contrat Méthodes
   * La fiche est un état du pont, jamais de la partie : aucun verbe ne l'ouvre ni ne la ferme. Elle reste ouverte, à sa
   * possession choisie, tant qu'aucun `fiche` ne la change, la partie avançant. Sans son porteur ou si celui-ci
   * est hors de vue, ses zones sont vides. Les gestes d'une possession sont des verbes de la partie, joués par
   * `jouer` ; une possession donnée ou consommée quitte la fiche.
   */
  /**
   * @contrat Méthodes
   * La création d'un héros est à la partie (`Jeu.creation`, #6048 : le brouillon en cours, une création à la fois, que
   * seul le siège qui l'ouvre joue) ; sa page ouverte est un état du pont (`CreationOuverte`). `{ geste: 'ouvrir' }`
   * l'ouvre sur le prochain brouillon de la partie (`ouvrirLaCreation`), à engager au roster sous un id de l'entropie
   * du pont, ou reprend celle que le siège a en cours, à sa première page, montrée quand la création arrive (chez un
   * invité, l'ouverture part à l'hôte), et ferme la fiche (`PanneauDeLHote`, `src/hote/elements.ts` : la fiche ou la
   * création, une seule à la fois) ; refusée avec sa raison quand un autre siège crée ou que le groupe n'accueille
   * aucun héros nouveau (`refusDOuvrirLaCreation`). `{ geste: 'ouvrir', args: [heroId] }`, « Modifier » sur la carte du
   * héros (`groupe.heros`), l'ouvre sur ce héros, au brouillon exact de son entrée de roster, sinon à celui que son héros
   * rend (`draftFromHero`), à engager en sa place sous cette entrée ; refusée quand une création est en cours, que le
   * héros est d'un autre siège ou que la partie est en cours. Un appel dont le noyau émet `heros_a_creer` (l'Effet de scène `openCharacterCreator`) l'ouvre de même,
   * sauf si une création est déjà montrée ou en cours chez un autre siège ; ouvrir la fiche ne l'abandonne pas. Chaque
   * geste se joue tel qu'un bouton de l'écran l'offre (égal en profondeur), et ce bouton refusé se refuse avec sa
   * raison : `{ geste: 'page' }` va à une page (`pagesDeCreation`), la suivante tant que la page ouverte ne se quitte
   * pas (`refusDeLaPage`) ; un geste du brouillon (`GesteDuBrouillon`, surface du noyau) le change par la fenêtre de la
   * création (`fenetreChoisir('creation', 'jouer', cle)`), chaque tirage par la porte des jets, son résultat dit
   * seulement après le geste ; `{ geste: 'engager' }`, à la dernière page, écrit l'entrée du héros au
   * roster du jeu (`engagerLeHeros`, `src/hote/roster.ts`), puis l'engage au groupe (`fenetreValider('creation')`), où
   * le noyau bâtit le héros et crédite sa Richesse de départ, et ferme la création ; `null` l'abandonne
   * (`fenetreFermer('creation')`).
   */
  /** Le pont en hôte du panneau de `o` (`panneauApres`) : chaque appel joué compte un pas, ses jetons programmés par
   *  la file ; l'engagement écrit au roster du jeu du pont. */
  const hoteDe = (o: Tenue): HoteDuPanneau => ({ apresLAppel: () => { o.pas++; }, roster: rosterDuJeu });

  /** La partie `o` écrite à l'emplacement `slot` du stockage, datée de l'heure réelle, les règles maison de son catalogue
   *  comprises ; si sa relecture la confirme. */
  const sauver = (o: Tenue, slot: AnySlot): boolean => ecrireLaSauvegarde(stockage, contenu, slot, snapshotSave(o.partie.etat(), new Date().toISOString()));

  /** Le point de reprise de `o` gardé à l'emplacement automatique, quand le noyau le dit à garder
   *  (`pointDeRepriseAGarder`). */
  const garderLePointDeReprise = (o: Tenue): void => {
    const etat = o.partie.etat();
    if (pointDeRepriseAGarder(etat)) sauver(o, AUTO_SLOT);
  };

  /** Les avis de `o`, vidés, en lignes `avis/<n>` à la suite des précédentes. */
  const lignesDesAvis = (o: Tenue): Ligne[] => o.avis.splice(0).map((texte) => ligne(`avis/${rangDesAvis++}`, texte));
  /** Le rappel `aviser` du salon pour la partie `o` : l'avis attend la prochaine `Suite`. */
  const aviserA = (o: Tenue) => (texte: string): void => {
    o.avis.push(texte);
    o.aDire = true;
  };

  /** La suite de tout ce que la file de `o` tient, la partie relevée d'abord, qu'elle vide, le drapeau `aDire`
   *  baissé : ses jetons numérotés résultat par résultat, ses
   *  événements et son journal joints dans l'ordre de la file ; un héros neuf demandé (`demandeUnHeros`) ouvre la
   *  création, sauf déjà ouverte ou refusée, l'appel d'ouverture joint à la suite ; un point de reprise posé
   *  (`estUnPointDeReprise`, surface du noyau) se garde (`garderLePointDeReprise`). Seul constructeur d'une `Suite`. */
  const suite = (o: Tenue): Suite => {
    o.partie.relever();
    const resultats = o.file.splice(0);
    o.panneau = panneauDesEvenements(o, o.panneau, resultats.flatMap((r) => r.evenements), hoteDe(o));
    resultats.push(...o.file.splice(0));
    const jetonsParAppel = resultats.map((r) => o.jetons.programmes(r));
    const evenements = resultats.flatMap((r) => r.evenements);
    const journal = resultats.flatMap((r) => r.journal);
    if (evenements.some(estUnPointDeReprise)) garderLePointDeReprise(o);
    const zones = { 'journal.lignes': [...lignesSuivantes(o, journal), ...lignesDesAvis(o)] };
    const etat = o.partie.etat();
    const effetsParAppel = resultats.map((r) => effetsDeLAppel(etat, r.evenements));
    const appelDuDernierDeplacement = new Map<string, number>();
    effetsParAppel.forEach((effets, i) => {
      for (const e of effets) if (e.quoi === 'deplacement') appelDuDernierDeplacement.set(e.qui, i);
    });
    const programmes = jetonsParAppel.flatMap((jetons, i) => jetons.map(({ id, delai, apresDeplacement }) => {
      const visibles = apresDeplacement?.filter((qui) => appelDuDernierDeplacement.get(qui) === i);
      return { id, delai, ...(visibles?.length ? { apresDeplacement: visibles } : {}) };
    }));
    const rendue = { vue: vueDe(o), programmes, journal, zones, effets: effetsParAppel.flat().map(servir) };
    o.aDire = false;
    o.refusPrioritaire = o.refusRecus.length > 0;
    return rendue;
  };

  /** La partie `o` fermée, ni ouverte ni en jonction : le numéro du prochain jeton gardé. */
  const fermerLaPartie = (o: Tenue): void => {
    premierJeton = o.jetons.suivant();
    o.partie.fermer();
    if (ouverte === o) {
      ouverte = null;
      delete mondesPublies.partie;
    }
    if (jonction === o) jonction = null;
  };

  /** La clôture du miroir ou de la jonction `o`, son salon quitté : la partie fermée (`fermerLaPartie`), les réglages
   *  du joueur reposés ; dite (`dite`), la partie relevée d'abord, ce que sa file tenait en lignes du journal
   *  (`lignesDuJournal`) puis ses avis (`lignesDesAvis`) s'ajoutent à `quittee`, à la suite de ses lignes pendantes. Rien
   *  ne se sauvegarde. */
  const clore = (o: Tenue, dite: boolean): void => {
    if (dite) {
      o.partie.relever();
      const journal = o.file.splice(0).flatMap((r) => r.journal);
      const avant = quittee ?? { lignes: [], rang: o.lignes, jour: o.jour };
      const { lignes, jour } = lignesDuJournal(o.partie.etat(), avant.rang, journal, avant.jour);
      quittee = { lignes: [...avant.lignes, ...lignes, ...lignesDesAvis(o)], rang: avant.rang + journal.length, jour };
    }
    fermerLaPartie(o);
    reposerLesReglages();
  };

  /**
   * @contrat Méthodes
   * Le roster du jeu, les héros que le joueur y a créés, vit dans le stockage du pont sous l'id du jeu, traverse ses
   * parties et se lit sous le catalogue de la partie ; un jeu ne voit jamais le roster d'un autre. Tant
   * que le groupe de la partie se compose, le pont le montre (zones `groupe.roster` et `groupe.avis`), relu du
   * stockage à l'ouverture de la partie et après chaque geste qui l'écrit ; ce que son chargement retire se dit
   * jusqu'au lancement. En partie, le héros du roster que le noyau persiste (`persisterLeHeros`) y est mis à jour.
   */
  /** Le roster que `o` montre, relu du stockage tant que son groupe se compose ; aucun, la partie en cours. */
  const relireLeRoster = (o: Tenue): Tenue => {
    const etat = o.partie.etat();
    o.roster = partieEnCours(etat) ? ROSTER_VIDE : rosterAMontrer(rosterDuJeu, etat.catalogue, o.roster.avis);
    return o;
  };

  /** La graine des dés d'une partie du jeu : celle de l'entrée `e`, sinon tirée de l'entropie de l'hôte. */
  const graineDUnePartieDuJeu = (e: Record<string, unknown>): number => (e.graine as number | undefined) ?? graineDEntropie();
  /** La partie `o` devenue celle du pont : son pas, son journal, son panneau et son regard à
   *  leur départ ; sa file tient son lancement, quand elle en a un, puis chaque résultat que sa partie (`enFile`) ou la
   *  reprise d'un jeton rend et qui porte un événement ou une ligne ; son drapeau `aDire` se lève à chaque écriture de
   *  son état. L'appelant la pose (`ouverte`, `jonction`). */
  const tenir = (o: PartieAuGroupe & { lancement?: ResultatDeLAppel }): Tenue => {
    const file: ResultatDeLAppel[] = o.lancement ? [o.lancement] : [];
    const verser = (resultat: ResultatDeLAppel): ResultatDeLAppel => {
      if (resultat.evenements.length || resultat.journal.length) file.push(resultat);
      return resultat;
    };
    const jetons = { ...o.jetons, reprendre: (id: number) => verser(o.jetons.reprendre(id)) };
    const tenue: Tenue = {
      partie: enFile(o.partie, verser), jetons, file, refusRecus: [], avis: [], refusPrioritaire: false, aDire: false, miroir: false,
      pas: 0, lignes: 0, jour: null, panneau: null, roster: ROSTER_VIDE, regard: 'tactique',
    };
    tenue.partie.abonner(() => { tenue.aDire = true; });
    return relireLeRoster(tenue);
  };
  /** La partie du jeu ouverte au groupe à la graine `graine` sous le cœur de règles `coeur` (absent : celui du jeu), les
   *  réglages reposés : celle du pont. */
  const ouvrirLaPartieDuJeu = (graine: number, coeur: unknown): Tenue => {
    reposerLesReglages();
    return (ouverte = tenir(ouvrirAuGroupe(entreesDuJeu(graine, regles, coeur), contenu, persisterLeHeros, premierJeton)));
  };

  const methodes: Record<string, (json?: string | null) => object> = {
    /**
     * aucune
     *
     * @returns `{ zones }` : la zone de l'accueil (`ZonesDeLAccueil`, `src/hote/accueil.ts`), les entrées de l'hôte
     * avant toute partie.
     */
    accueil(json) {
      entreeDe('accueil', json, []);
      return { zones: zonesDeLAccueil(stockage, contenu) };
    },
    /**
     * `{ scenario, graine? }` : l'id d'un scénario de test du catalogue de la partie (le catalogue commun et les
     * scénarios que le jeu remet à `creerPont`), la graine des dés (entier, 1 par défaut) ; ou
     * `{ essai: true, graine? }` : la dernière scène que l'éditeur a mise à l'essai (section « Éditeur »), refusé sans
     * elle
     *
     * @returns une `Suite` : le lancement du scénario, ou de l'essai
     */
    demarrer(json) {
      const e = entreeDe('demarrer', json, (e) => ('essai' in e ? ['essai', 'graine'] : ['scenario', 'graine']));
      sansPartie('demarrer');
      if ('essai' in e) {
        valider(e.essai === true && essai, 'demarrer : essai, aucune scène mise à l’essai par editer');
        const entrees = nouvellesEntrees({ graine: e.graine as number | undefined, regles });
        const o = ouvrirLeLancement(entrees, contenu, essai!, persisterLeHeros, premierJeton);
        return suite((ouverte = tenir(o)));
      }
      valider(typeof e.scenario === 'string', 'demarrer : scenario, l’id d’un scénario de test');
      const entete = nouvelEntete(catalogue, e.scenario as string, { graine: e.graine as number | undefined });
      const o = ouvrirLaPartie(catalogue, contenu, entete, persisterLeHeros, premierJeton);
      return suite((ouverte = tenir(o)));
    },
    /**
     * `{ graine?, coeur? }` : la graine des dés (entier ; sans elle, tirée de l'entropie de l'hôte, `graineDEntropie`) ;
     * le cœur de règles de la partie (`'4e'` ou `'5e'`, `coeurSchema` ; sans lui, celui du jeu)
     *
     * @returns une `Suite` : la partie ouverte au groupe, sans scène ni lancement. Son groupe se
     * compose par les verbes du noyau que portent les zones `groupe.pretires` et `groupe.heros` (`jouer`), par le
     * roster du jeu (`roster`) et par la création d'un héros (`creation`) ; `lancer` la lance. Elle s'ouvre aux
     * règles maison, à la cadence et aux dés fixés en vigueur (`reglages`), sous le cœur demandé. Refusé quand une partie
     * est ouverte ; refusé (`validation`) sur un cœur que `coeurSchema` refuse.
     */
    ouvrir(json) {
      const e = entreeDe('ouvrir', json, ['graine', 'coeur']);
      sansPartie('ouvrir');
      return suite(ouvrirLaPartieDuJeu(graineDUnePartieDuJeu(e), e.coeur));
    },
    /**
     * `{ coeur }` : le cœur de règles (`'4e'` ou `'5e'`), le `jeu` d'une valeur de la zone `groupe.coeur`
     *
     * @returns une `Suite` : la partie fermée, sa création en cours avec elle, puis rouverte au groupe à la même graine
     * sous ce cœur, comme `ouvrir` l'ouvre ; le cœur qu'elle a déjà la laisse telle quelle. Refusé (`validation`) sans
     * partie ouverte ou sur une valeur que l'écran n'offre pas (la partie en cours ne l'offre plus) ; refusé (`regle`)
     * avec la raison de la valeur refusée (salon ouvert, compagnie du groupe qui a un membre).
     */
    coeur(json) {
      const o = demarree();
      const e = entreeDe('coeur', json, ['coeur']);
      const demande = coeurARouvrir(o.partie.etat(), e.coeur);
      if (!demande) return suite(o);
      if ('refus' in demande) throw new ErreurDeGeste('regle', demande.refus);
      fermerLaPartie(o);
      return suite(ouvrirLaPartieDuJeu(demande.graine, e.coeur));
    },
    /**
     * `{ lancer }` : l'id d'une campagne que le jeu remet à `creerPont`, le `jeu` d'un bouton de la zone
     * `groupe.campagnes`
     *
     * @returns une `Suite` : le lancement de la campagne (`campagneDuJeu`) par le groupe composé (`lancementDuProjet`),
     * sur la séquence unique du lancement, à sa scène d'entrée, sous l'identité de son document. Refusé (`validation`) sans
     * partie ouverte, sur un id qui n'est celui d'aucune campagne du jeu, ou quand la partie est déjà en cours
     * (`partieEnCours`, surface du noyau) ; refusé (`regle`) avec la raison du noyau quand le groupe ne se lance pas
     * (`refusDeLancer`).
     */
    lancer(json) {
      const o = demarree();
      const e = entreeDe('lancer', json, ['lancer']);
      const campagne = campagnes.find((c) => c.id === e.lancer);
      valider(campagne, `lancer : lancer, l’id d’une campagne du jeu (${campagnes.map((c) => c.id).join(', ')})`);
      const etat = o.partie.etat();
      valider(!partieEnCours(etat), 'lancer : la partie est déjà en cours ; quitter, puis ouvrir, pour en lancer une autre');
      const refus = refusDeLancer(etat);
      if (refus) throw new ErreurDeGeste('regle', humanizeRefus(refus, etat.catalogue));
      const lancee = campagneDuJeu(campagne!);
      o.partie.lancer(lancementDuProjet(lancee, etat.party, lancee.startSceneId, lancee.projet));
      o.pas++;
      return suite(o);
    },
    /**
     * aucune (le `jeu` `{ quitter: true }` du bouton de la zone `partie.gestes` la désigne à l'hôte)
     *
     * @returns rien : la partie ouverte est fermée, son point de reprise gardé à l'emplacement automatique quand le
     * noyau le dit à garder (`pointDeRepriseAGarder` : une campagne lancée, hors combat), ses jetons en attente perdus
     * (un jeton rendu après elle se refuse, `jeton inconnu`, aucun numéro ne resservant sous ce pont), ce que sa file
     * tenait encore perdu avec eux (section « Suite ») ; `ouvrir`,
     * `charger` ou `demarrer` en ouvre une autre. Les modèles servis, la carte ouverte par `editer` et la scène mise à
     * l'essai restent. Son salon est quitté (méthode `salon`) avant qu'elle ne se ferme. Le miroir d'un invité se ferme
     * sans point de reprise, ses réglages reposés, sans `quittee`. Refusé sans partie ouverte.
     */
    quitter(json) {
      entreeDe('quitter', json, []);
      const o = demarree();
      if (!o.miroir) garderLePointDeReprise(o);
      if (salon) {
        poserLOuverture(null);
        salon.quitter(o.partie.etat);
      }
      if (o.miroir) clore(o, false);
      else fermerLaPartie(o);
      return {};
    },
    /**
     * aucune
     *
     * @returns `{ zones }` : les zones des sauvegardes (`ZonesDesSauvegardes`, `src/hote/sauvegardes.ts`), avec ou sans
     * partie ouverte : chaque emplacement du stockage de l'hôte, l'automatique d'abord, « Charger » sur ceux qui
     * portent une sauvegarde, « Sauvegarder » sur les emplacements manuels quand une partie est ouverte. Une
     * sauvegarde d'un autre format ou illisible est retirée du stockage à cette lecture, et dite une fois
     * (`sauvegardes.avis`)
     */
    sauvegardes(json) {
      entreeDe('sauvegardes', json, []);
      return { zones: zonesDesSauvegardes(stockage, contenu, ouverte?.partie.etat() ?? null) };
    },
    /**
     * `{ sauvegarder }` : un emplacement manuel (1, 2 ou 3), le `jeu` d'un bouton de la zone `sauvegardes.emplacements`
     *
     * @returns `{ zones }` : les zones des sauvegardes relues, la partie ouverte écrite à l'emplacement (son état de
     * jeu et ses règles maison, `snapshotSave`, surface du noyau). Refusé (`validation`) sans partie ouverte ou sur un
     * autre emplacement ; refusé (`regle`) avec la raison du noyau (`refusDeSauvegarde` : en combat, siège
     * invité), ou quand le stockage ne garde pas l'écriture (absent, plein).
     */
    sauvegarder(json) {
      const o = demarree();
      const e = entreeDe('sauvegarder', json, ['sauvegarder']);
      valider(SAVE_SLOTS.includes(e.sauvegarder as SaveSlot), `sauvegarder : sauvegarder, un emplacement manuel (${SAVE_SLOTS.join(', ')})`);
      const etat = o.partie.etat();
      const refus = refusDeSauvegarde(etat);
      if (refus) throw new ErreurDeGeste('regle', t(MESSAGE_DU_REFUS[refus]));
      if (!sauver(o, e.sauvegarder as SaveSlot)) throw new ErreurDeGeste('regle', t('store.saveKo'));
      return { zones: zonesDesSauvegardes(stockage, contenu, etat) };
    },
    /**
     * `{ charger }` : un emplacement (`auto`, 1, 2 ou 3), le `jeu` d'un bouton de la zone `sauvegardes.emplacements`
     *
     * @returns une `Suite`, la partie ouverte sur la sauvegarde de l'emplacement (`chargerLaSave`, surface du
     * noyau), son catalogue composé sous ses règles maison, ses dés repris où la sauvegarde les a laissés ; ce que
     * cette version du jeu ne connaît plus et que le chargement a retiré se dit en avis, la ligne `avis/<n>` qui
     * termine `zones['journal.lignes']`. Refusé (`validation`)
     * quand une partie est ouverte, sur un emplacement inconnu, vide, ou dont la sauvegarde est d'un autre format
     * ou illisible (retirée du stockage).
     */
    charger(json) {
      const e = entreeDe('charger', json, ['charger']);
      sansPartie('charger');
      const slot = [AUTO_SLOT, ...SAVE_SLOTS].find((s) => s === e.charger);
      valider(slot !== undefined, `charger : charger, un emplacement (${[AUTO_SLOT, ...SAVE_SLOTS].join(', ')})`);
      const save = lireLaSauvegarde(stockage, contenu, slot!);
      valider(save, `charger : ${nomDEmplacement(slot!)}, ${t('saveload.error.load')}`);
      reposerLesReglages();
      const { retraits, ...rouverte } = rouvrirLaSauvegarde(save!, contenu, persisterLeHeros, premierJeton);
      const o = (ouverte = tenir(rouverte));
      if (retraits) o.avis.push(t('saveload.elague', { liste: nommerLesRetraits(retraits) }));
      return suite(o);
    },
    /**
     * aucune
     *
     * @returns `{ zones: { 'scenarios.sections' } }` : le choix d'un scénario de test (`zonesDesScenarios`,
     * `src/hote/scenarios.ts`), avant ou après `demarrer` : une entité par section du catalogue (`SCENARIO_SECTIONS`)
     * qui en range un, chacun de ses scénarios en entité, son titre au nom, ce qu'il vérifie, son groupe et le bouton
     * qui le démarre, dont le `jeu` `{ scenario }` porte l'id que `demarrer` reçoit
     */
    scenarios(json) {
      entreeDe('scenarios', json, []);
      return { zones: zonesDesScenarios(catalogue) };
    },
    /**
     * aucune
     *
     * @returns `{ vue }`
     */
    vue(json) {
      entreeDe('vue', json, []);
      return { vue: vueDe(demarree()) };
    },
    /**
     * aucune
     *
     * @returns `{ monde, toits, couronnes, meteo }` (`MondeDuPont`) : le manifeste du volume du monde de la scène en
     * cours (section « Monde »), `null` sans scène, les clés et empreintes de ses nappes de toit et de ses couronnes
     * crénelées, vides sans scène, et la météo que le regard montre (`meteoDuRegard`), `null` sans scène ou sans météo
     * à montrer ; à rappeler quand la scène ou `plateau.cleDuMonde` change
     */
    monde(json): MondeDuPont {
      entreeDe('monde', json, []);
      const o = demarree();
      const etat = o.partie.etat();
      const scene = etat.scene;
      if (!scene) {
        delete mondesPublies.partie;
        return { monde: null, toits: [], couronnes: [], meteo: null };
      }
      const selection = selectionDe(scene, etat.catalogue);
      const prises = decorsDePrise(selection);
      const volume = volumeDuMonde(scene, prises, etat.catalogue);
      const toits = empreintesDe(toitsDuMonde(scene, prises, etat.catalogue));
      const couronnes = empreintesDe(couronnesDuMonde(scene, etat.catalogue));
      return { monde: manifesteDe(volume, publierLeMonde('partie', scene, selection, etat.catalogue)), toits, couronnes, meteo: meteoDuRegard(scene, meteoDuLieu(etat), regardDuJeu(o.regard, !!etat.battle), etat.catalogue) };
    },
    /**
     * `{ source, volume, toits, couronnes }` : `partie` (la scène de la partie) ou `edition` (celle du dernier
     * manifeste que `editer` a rendu, ses navires posés), puis les clés demandées des morceaux du volume, des nappes de
     * toit et des couronnes crénelées. La sélection est celle publiée pour cette scène, ou la sélection courante
     * sans publication.
     *
     * @returns `{ volume, toits, couronnes }` (`MorceauxDuPont`) : la géométrie de chaque clé demandée, dans l'ordre du
     * manifeste, une clé absente de la scène omise ; une liste de clés vide rend un tableau vide sans rien calculer ;
     * refusé sans scène de la partie (`partie`) ou sans carte ouverte (`edition`).
     * Par `appelerEnOctets`, l'en-tête d'`enOctets` : chaque tableau en `[debut, fin]` dans `octets()`.
     */
    morceaux(json): MorceauxDuPont {
      const e = entreeDe('morceaux', json, ['source', 'volume', 'toits', 'couronnes']);
      valider(e.source === 'partie' || e.source === 'edition', 'morceaux : source, partie ou edition');
      for (const champ of ['volume', 'toits', 'couronnes']) valider(estListeDeChaines(e[champ]), `morceaux : ${champ}, une liste de clés`);
      const publication = mondesPublies[e.source as 'partie' | 'edition'];
      const partie = e.source === 'partie' ? demarree().partie.etat() : undefined;
      const courante = e.source === 'partie' ? partie?.scene : publication?.scene;
      if (e.source === 'edition') valider(courante, 'morceaux : aucune carte ouverte, editer { ouvrir } d’abord');
      valider(courante, 'morceaux : aucune scène');
      const publiee = publication?.scene.id === courante!.id ? publication : undefined;
      const scene = publiee?.scene ?? courante!;
      const cat = publiee?.catalogue ?? partie?.catalogue ?? catalogueDuPont();
      let selection = publiee?.selection;
      const selectionDemandee = (): ReadonlySet<string> | undefined => decorsDePrise(selection ??= selectionDe(scene, cat));
      return {
        volume: parCles(() => volumeDuMonde(scene, selectionDemandee(), cat).morceaux, e.volume as string[]),
        toits: parCles(() => toitsDuMonde(scene, selectionDemandee(), cat), e.toits as string[]),
        couronnes: parCles(() => couronnesDuMonde(scene, cat), e.couronnes as string[]),
      };
    },
    /**
     * `{ source, revision, prop }` : `monde.secoursDecors` de la dernière publication de `partie`, `edition` ou
     * `atelier`, et l'id du type de décor que Godot n'a pas pu poser. Une révision périmée se refuse.
     *
     * @returns `{ volume, toits }` : les géométries dont l'empreinte a changé en rétablissant les surfaces de ce type,
     * avec les mêmes prises de collision. L'éditeur ne pose que le volume. La révision reste valide pour les autres
     * types de cette publication. Un type déjà rétabli ou non servi rend deux listes vides. Le modèle reste indisponible
     * pour les publications suivantes jusqu'à `modeles`.
     */
    retablirDecors(json): Pick<MorceauxDuPont, 'volume' | 'toits'> {
      const e = entreeDe('retablirDecors', json, ['source', 'revision', 'prop']);
      valider(e.source === 'partie' || e.source === 'edition' || e.source === 'atelier', 'retablirDecors : source, partie, edition ou atelier');
      valider(Number.isSafeInteger(e.revision), 'retablirDecors : revision, le numéro du monde publié');
      valider(typeof e.prop === 'string', 'retablirDecors : prop, l’id du type de décor');
      const publication = mondesPublies[e.source as SourceDuMonde];
      valider(publication?.secours?.revision === e.revision, 'retablirDecors : révision périmée');
      const { scene, selection, catalogue } = publication!;
      const { index, servies } = selection;
      const prop = e.prop as string;
      if (!index || !servies.has(prop)) return { volume: [], toits: [] };
      const retablies = new Set(servies);
      retablies.delete(prop);
      const volume = geometriesChangees(volumeDuMonde(scene, servies, catalogue).morceaux, volumeDuMonde(scene, retablies, catalogue).morceaux);
      const toits = e.source === 'edition' ? [] : geometriesChangees(toitsDuMonde(scene, servies, catalogue), toitsDuMonde(scene, retablies, catalogue));
      index.indisponibles.add(prop);
      publication!.selection = { index, servies: retablies };
      return { volume, toits };
    },
    /**
     * aucune
     *
     * @returns `{ masque, largeur, rangees }` (`RetraitDuMonde`, section « Monde ») : ce que le regard de la partie
     * retire du volume du monde pour le groupe (`masqueDuRegard`, section « Vue ») ; refusé sans scène ; à rappeler
     * quand `plateau.cleDuRetrait` change
     */
    retrait(json): RetraitDuMonde {
      entreeDe('retrait', json, []);
      const o = demarree();
      const etat = o.partie.etat();
      valider(etat.scene, 'retrait : aucune scène');
      return masqueDuRegard(etat.scene!, casesDuGroupe(etat), regardDuJeu(o.regard, !!etat.battle), etat.catalogue);
    },
    /**
     * aucune
     *
     * @returns `{ masque, largeur, rangees, rangeesParPlan, teintes }` (`VisionDuMonde`, section « Monde ») : ce que
     * le groupe connaît de chaque case de la scène (`visionDuMonde`) ; refusé sans scène ; à rappeler quand
     * `vue.vision` change
     */
    vision(json): VisionDuMonde {
      entreeDe('vision', json, []);
      const etat = demarree().partie.etat();
      valider(etat.scene, 'vision : aucune scène');
      return visionDuMonde({ ...etat, scene: etat.scene! });
    },
    /**
     * aucune
     *
     * @returns `{ aretes }` : les arêtes de toutes les couches de la scène en cours hors des ponts de ses navires, que
     * la marche garde et que le modèle du navire montre (`aretesDeLaScene`, `src/noyau/monde/aretes.ts`), vides sans
     * scène ; à rappeler quand `plateau.cleDesAretes` change. Chacune (`areteDessinee`) : `{ cle, cases, milieu, sens,
     * pied, piece, position, famille, palette, hauteurM, bloc }`, sa clé `edgeKey`, les cases `{ x, y, z }` qu'elle
     * sépare, dans la carte, à sa couche (`casesDeFace`, une ou deux : celle dont elle borde un côté, puis sa voisine),
     * son milieu et le sens où elle court, en coins de grille (`wallEnds`), celui de son ouverture, son dehors
     * (`outwardSide`, `src/noyau/monde/volume/ornements.ts` ; pour une échelle, la plus basse des cases qu'elle sépare),
     * s'il en a un, à `(-sens.y, sens.x)` ; la hauteur en
     * mètres d'où elle se dresse, celle de la plus basse des deux cases qu'elle sépare (`piedDeLArete`,
     * `src/noyau/monde/scene.ts`) ; sa pièce : une porte en jeu fermée ou ouverte, la brèche d'une structure abattue,
     * une fenêtre aux volets ouverts ou clos, sinon un mur ; sa place dans son ouverture, la suite d'arêtes alignées
     * bout à bout de même couche, même nature (porte en jeu, porte de ville) et même apparence : `seule`, ou à son bout
     * -X (`gauche`), entre ses bouts (`milieu`), à son bout +X (`droite`), X le long de son sens ; la famille du kit de
     * son apparence (`kit` de `structureAppearance.json`, l'apparence étant celle du mur de la façade authorée qui
     * régit l'arête, sinon celle du segment : `apparenceDArete`, `src/noyau/monde/facades/`), celle du mur qui prolonge
     * son ouverture pour une porte en jeu, `null` pour une apparence hors du catalogue ; par emplacement de palette, la
     * couleur `#rrggbb` de sa partie de mur dans cette apparence, celles du mur (`corps`, `bois`, `joint`, `gravats`)
     * dans celle du mur qui la porte (`paletteDeLApparence`, `src/noyau/monde/aretes.ts`), `{}` hors du catalogue ; la
     * hauteur de son mur en mètres, `wallHeightM` sinon un étage, le dénivelé des cases qu'elle sépare pour une échelle ;
     * son bloc `<z>/<bx>/<by>`, celui de sa case à sa couche (`blocDeLaCase`, `src/noyau/monde/volume/volume.ts`).
     * Suivent celles des pans libres des emprises de la scène (`aretesDesEmprises`, `src/noyau/monde/volume/emprises.ts`),
     * une par travée non masquée et par étage (une travée masquée ne porte pas d'arête) : sa clé
     * `emprise|<id>|<côté>|<travée>|<étage>`, les cases de la carte à un demi-mètre de part et d'autre de son milieu (au
     * plus deux, la case de son dehors d'abord), son milieu et son sens en cases continues, son dehors à
     * `(-sens.y, sens.x)`, le pied et la hauteur de son étage, sa pièce (au rez, la porte fermée reportée à la travée la
     * plus proche du milieu qui ne recouvre aucune voisine ; sinon une fenêtre ou un mur), `seule`, la famille du kit
     * et la palette de l'apparence de son étage, le bloc de la case de son dehors, et `surLaMasse` : `{ emplacements,
     * aLaHauteurDuModele }`, les emplacements de palette de la pièce que pose un hôte sur la face de masse, reculée pour
     * que le parement de son kit tombe au plan de son milieu, à la hauteur de son modèle pour une porte.
     * `{ cotesDeMarches }` : les côtés des cases de marches de la scène (`cotesDeMarchesDeLaScene`,
     * `src/noyau/monde/cotesDeMarches.ts`), vides sans scène, sous la même clé de relecture. Chacun : `{ cle, case,
     * cote, classe, pieces, entree, sortie, famille, position, cases, milieu, sens, pied, bloc }`, sa clé
     * `marches|x,y,z|côté`, sa case `{ x, y, z }`, son côté (`N`, `E`, `S`, `O`), de travers à l'axe où monte la case ;
     * sa classe, `rejointe` (une voisine rejointe à pied, plus basse ou égale, à au plus `STEP_MAX_M` sous chaque bout
     * du bord) ou `vide` (une falaise, une case absente, une voisine plus basse), et ses pièces (`limon`, puis `rampe`
     * pour le vide, `Noyau.PieceDEscalier`) ; les cotes en mètres du bord du dessus de la case à son premier bout
     * (`entree`) et à son second (`sortie`) dans son sens, que partage la case voisine sur l'axe ; la famille du kit
     * d'escalier de son terrain (`kitDEscalier` de `terrains.json`) ; la place de sa rampe dans la suite des côtés à
     * rampe bout à bout de même côté de case, de même couche et de même famille (`Noyau.Position`), rangée dans leur
     * sens : `gauche` au premier, dont le bout -X de la pièce, X le long du sens, est l'`entree`, `droite` au dernier,
     * dont le bout +X est la `sortie`, `milieu` entre eux, `seule` pour une rampe sans voisine et pour un côté sans
     * rampe ; l'hôte pose chaque pièce au nœud `<pièce>--<position>` de son kit s'il en est un, sinon `<pièce>` ;
     * comme une arête, les cases qu'il
     * sépare (la sienne, puis sa voisine), son milieu et son sens, son dehors, vers la voisine, à `(-sens.y, sens.x)`,
     * son pied, la cote de son milieu, et le bloc de sa case.
     * `{ piecesDeToit }` : `PieceDeToitPosee[]` (`piecesDeToitDeLaScene`), vides sans scène, sous la même clé de relecture
     */
    aretes(json): { aretes: AreteDessinee[]; cotesDeMarches: CoteDeMarches[]; piecesDeToit: PieceDeToitPosee[] } {
      entreeDe('aretes', json, []);
      const { scene, catalogue } = demarree().partie.etat();
      return {
        aretes: scene ? aretesDeLaScene(scene, catalogue) : [],
        cotesDeMarches: scene ? cotesDeMarchesDeLaScene(scene, catalogue) : [],
        piecesDeToit: scene ? piecesDeToitDeLaScene(scene, catalogue) : [],
      };
    },
    /**
     * un geste : `{ type, args?, siege? }` (un verbe de la partie, ses arguments, le siège qui le joue ; une offre se
     * joue par le verbe qu'elle déclare, `jeu` de son bouton) ou `{ suite }` (les verbes `{ type, args? }` d'un geste
     * d'exploration, joués dans l'ordre tant qu'aucune fenêtre ne tient la main)
     *
     * @returns une `Suite` ; pour `suite`, les jetons, le journal et les effets de chaque verbe joué, dans l'ordre
     */
    jouer(json) {
      const o = demarree();
      const e = entreeDe('jouer', json, clesDuGeste);
      if ('suite' in e) valider(Array.isArray(e.suite) && e.suite.length > 0 && e.suite.every(estObjet), 'jouer : suite, une liste non vide de verbes { type, args }');
      o.panneau = panneauApres(o, e as unknown as Appel | { suite: Appel[] }, o.panneau, hoteDe(o));
      return suite(o);
    },
    /**
     * `{ z?, oeil? }` : une couche de la scène (celle de `oeil`, sinon celle du groupe, sans elle) et l'œil d'une
     * caméra, `{ case: [x, y, z], lacet }` (la case et l'azimut, en degrés au compas, de la caméra que rend
     * `wfrpCadrer`, section « Écran publié »)
     *
     * @returns `{ plan }` : le plan de la couche en texte (`planDeLaCouche`, `src/noyau/monde/sceneToAscii.ts`), la
     * grille box-drawing de `sceneToAscii` (`GRAMMAIRE_ASCII`, `src/data/schemas/grammaire/carte-ascii.ts`), ponts
     * des navires compris, chaque case qui porte une marque sous elle (`MARQUES_DU_PLAN` : l'œil au cap le plus proche
     * de son azimut, s'il est sur la couche, les héros du groupe, les autres personnages en vue, les décors à leur case
     * d'ancrage), puis la légende des glyphes que ses cases montrent ; refusé hors scène ou hors de ses couches. La
     * partie n'en change pas.
     */
    plan(json) {
      const o = demarree();
      const e = entreeDe('plan', json, ['z', 'oeil']);
      const etat = o.partie.etat();
      const scene = etat.scene;
      valider(scene, 'plan : aucune scène');
      const lu = e.oeil as { case?: unknown; lacet?: unknown } | undefined;
      valider(lu === undefined || (estObjet(lu) && Object.keys(lu).every((k) => k === 'case' || k === 'lacet') && Array.isArray(lu.case) && lu.case.length === 3
        && lu.case.every(Number.isInteger) && typeof lu.lacet === 'number'), 'plan : oeil, { case: [x, y, z] entiers, lacet } en degrés (0 au nord, 90 à l’est)');
      const oeil: OeilDuPlan | null = lu ? { x: (lu.case as number[])[0], y: (lu.case as number[])[1], z: (lu.case as number[])[2], azimut: lu.lacet as number } : null;
      const z = e.z ?? oeil?.z ?? casesDuGroupe(etat)[0]?.z ?? 0;
      const couches = scene!.layers.map((l) => l.z);
      valider(couches.includes(z as number), `plan : z, l’une des couches de la scène (${couches.join(', ')})`);
      return { plan: planDeLaCouche({ ...etat, scene: scene! }, z as number, oeil) };
    },
    /**
     * `{ regard }` : `tactique`, `plateau` ou `immersion` (`REGARDS`, `src/noyau/monde/aretes.ts`)
     *
     * @returns une `Suite` : la vue, son plateau sous ce regard (section « Vue »,
     * `plateau.regard`), gardé jusqu'au prochain `regarder` ; `tactique` à l'ouverture de la partie
     */
    regarder(json) {
      const o = demarree();
      const e = entreeDe('regarder', json, ['regard']);
      valider(REGARDS.includes(e.regard as Regard), `regarder : regard, l’un de ${REGARDS.join(', ')}`);
      o.regard = e.regard as Regard;
      return suite(o);
    },
    /**
     * `{ fiche }` : la fiche que l'écran montre, `{ porteur, objet?, nombre? }` (l'id d'un porteur à fiche, `enTeteDuPorteur`,
     * en vue : un héros du groupe, sa bête, un combattant de la bataille ou un PNJ connu de la scène en exploration, hors
     * engins de siège, et la chose ouverte au volet, l'`objet` que porte le geste de sa puce ou de son bouton : une possession, une Faveur, un bien, une
     * Compétence, un Talent, un sort, une case du profil, une couche d'armure, la carrière ; `nombre`, les unités de la
     * possession que son bouton « Combien » retient), ou `null` pour la fermer.
     * Le noyau donne le même statbloc (`zonesDeLaFiche`).
     *
     * @returns une `Suite` : la vue, la fiche posée ; la partie n'est pas touchée
     */
    fiche(json) {
      const o = demarree();
      const e = entreeDe('fiche', json, ['fiche']);
      const f = e.fiche as Record<string, unknown> | null | undefined;
      const etat = o.partie.etat();
      const porteur = estObjet(f) && typeof f.porteur === 'string' && enTeteDuPorteur(etat, f.porteur) ? f.porteur : null;
      valider(porteur === null || porteurEnVue(etat, porteur), `fiche : porteur, ${t('vision.ficheHorsDeVue')}`);
      if (f !== null && (porteur === null || !Object.keys(f!).every((k) => k === 'porteur' || k === 'objet' || k === 'nombre'))) {
        const { IdDeCombattant, IdDePossession, IdDEntiteDeScene } = DESIGNATIONS;
        const porteurs = [...new Set([IdDeCombattant, IdDePossession, IdDEntiteDeScene].flatMap((d) => d.lire(etat)))].filter((id) => enTeteDuPorteur(etat, id) && porteurEnVue(etat, id));
        throw new ErreurDeGeste('validation', `fiche : fiche, null ou { porteur, objet?, nombre? } : l’id d’un porteur à fiche (${porteurs.join(', ')})`);
      }
      const fiche = f ? { porteur: f.porteur as string, ...(f.objet === undefined ? {} : { objet: f.objet as string }), ...(f.nombre === undefined ? {} : { nombre: f.nombre as number }) } : null;
      valider(fiche?.nombre === undefined || (Number.isInteger(fiche.nombre) && fiche.nombre > 0), 'fiche : nombre, un entier d’au moins 1');
      valider(fiche?.objet === undefined || zonesDeLaFiche(etat, fiche)['fiche.objet'].length > 0, 'fiche : objet, une chose que la fiche ouvre (le jeu de sa puce ou de son bouton)');
      o.panneau = panneauApres(o, { fiche }, o.panneau, hoteDe(o));
      return suite(o);
    },
    /**
     * `{ creation }` : un geste de la création d'un héros (`GesteDeLaCreation`, `src/hote/elements.ts`), celui que
     * porte un bouton de l'écran, ou `null` pour l'abandonner
     *
     * @returns une `Suite` : la page posée ; l'ouverture, un geste du brouillon et l'abandon joués sur la création en
     * cours de la partie ; à l'engagement, celle de la validation qui engage le brouillon au groupe, où le noyau bâtit
     * le héros, son entrée écrite au roster
     */
    creation(json) {
      const o = demarree();
      const e = entreeDe('creation', json, ['creation']);
      const b = boutonDeLaCreation(vueDe(o).zones, e.creation);
      valider(b, 'creation : creation, un geste de la création que l’écran offre (`{ creation }` d’un bouton des zones groupe.gestes, groupe.heros et creation.*)');
      if (b!.refus) throw new ErreurDeGeste('regle', b!.refus);
      const g = b!.jeu.creation;
      o.panneau = panneauApres(o, { creation: g }, o.panneau, hoteDe(o));
      return suite(g?.geste === 'engager' ? relireLeRoster(o) : o);
    },
    /**
     * `{ roster }` : un geste sur le roster du jeu (`GesteDuRoster`, `src/hote/elements.ts`), celui que porte un
     * bouton des zones `groupe.roster` et `groupe.import`, ou `{ importe }`, le texte du fichier que le joueur a choisi
     * (`null` s'il renonce), tant que l'écran offre l'import
     *
     * @returns une `Suite` : `{ recruter }`, celle de l'intention qui recrute au groupe le héros de l'entrée, que le
     * noyau rebâtit de son brouillon sous l'id que le roster garde ; les autres, la partie n'étant pas touchée.
     * `{ retirer }` : l'entrée retirée du roster. `{ exporter }` : la suite porte `fichier: { nom, texte }`, le
     * fichier d'export du héros, que l'hôte remet au joueur. `{ importer }` : la suite porte `choix: true`, l'hôte
     * fait choisir un fichier au joueur et en rend le texte par `{ importe }`.
     * `{ importe }` : le héros du fichier entre au roster, en place de l'entrée du même héros ; un fichier refusé, ou
     * ce que le jeu ne connaît plus et retire du héros, se dit en `groupe.avis`. Un bouton refusé se refuse avec sa
     * raison.
     */
    roster(json) {
      const o = demarree();
      const e = entreeDe('roster', json, ['roster']);
      const zones = vueDe(o).zones;
      const g = e.roster as GesteDuRoster;
      if (estObjet(g) && 'importe' in g) {
        valider((g.importe === null || typeof g.importe === 'string') && Object.keys(g).length === 1 && boutonDuRoster(zones, { importer: true }), 'roster : importe, le texte du fichier choisi ou null, tant que l’écran offre l’import');
        if (g.importe === null) return suite(o);
        const cat = o.partie.etat().catalogue;
        const importe = importerAuRoster(rosterDuJeu, cat, g.importe);
        o.roster = rosterAMontrer(rosterDuJeu, cat, 'refus' in importe ? importe.refus : importe.avis);
        return suite(o);
      }
      const b = boutonDuRoster(zones, g);
      valider(b, 'roster : roster, un geste du roster que l’écran offre (`{ roster }` d’un bouton des zones groupe.roster et groupe.import)');
      if (b!.refus) throw new ErreurDeGeste('regle', b!.refus);
      if ('importer' in g) return { ...suite(o), choix: true };
      if ('exporter' in g) {
        const fichier = garanti(fichierDuHeros(rosterDuJeu, o.partie.etat().catalogue, g.exporter), g.exporter, 'héros du roster');
        return { ...suite(o), fichier };
      }
      if ('retirer' in g) {
        retirerDuRoster(rosterDuJeu, o.partie.etat().catalogue, g.retirer);
        return suite(relireLeRoster(o));
      }
      const offert = garanti(herosDuRosterOfferts(o.partie.etat(), o.roster.heros).find((h) => h.id === g.recruter), g.recruter, 'héros du roster');
      envoyerLIntention(o.partie, offert.recrutement);
      o.pas++;
      return suite(o);
    },
    /**
     * `{ jeton }` : le numéro d'un jeton programmé
     *
     * @returns une `Suite` qui porte la reprise du jeton
     */
    reprendre(json) {
      const o = demarree();
      const e = entreeDe('reprendre', json, ['jeton']);
      valider(Number.isInteger(e.jeton), 'reprendre : jeton, le numéro d’un jeton programmé');
      o.jetons.reprendre(e.jeton as number);
      return suite(o);
    },
    /**
     * `{ manifestes, osDesRigides }` : un objet id de modèle → manifeste et un objet id de modèle → liste d'os, ceux du
     * listage (`GET modeles/listage.json`, section « Atelier 3D »)
     *
     * @returns `{ bases, fichiers, refus, rapport, surfaces, libelles, secondesPrises, couches, emblemes, vehicules,
     * ameliorations, decors, aretes, escaliers }` : les modèles de l'atelier (`modelesDeLAtelier`, `atelier.ts`), retenus comme
     * état du pont, que lisent `composer`, le corps de chaque combattant et la sélection des décors. Chaque appel
     * rétablit la disponibilité des modèles écartés par `retablirDecors`. Avant ou après `demarrer`.
     */
    modeles(json) {
      const e = entreeDe('modeles', json, ['manifestes', 'osDesRigides']);
      valider(estObjet(e.manifestes), 'modeles : manifestes, un objet id de modèle → manifeste');
      valider(estObjet(e.osDesRigides) && Object.values(e.osDesRigides).every(estListeDeChaines), 'modeles : osDesRigides, un objet id de modèle → os de ses meshes rigides');
      const manifestes = e.manifestes as Record<string, unknown>;
      modeles = {
        manifestes,
        modeles: modelesDeLAtelier(manifestes, e.osDesRigides as Record<string, string[]>),
        revision: (modeles?.revision ?? 0) + 1,
        indisponibles: new Set(),
      };
      return modeles.modeles;
    },
    /**
     * `{ base, composition, emblemes? }` : l'id d'une base servie par le dernier `modeles`, une composition (section
     * « Composition d'un personnage »)
     *
     * @returns `{ montes, manquants, rapport, gabarit, morphes, materiaux, reliefs, palette }` (`composerSurLaBase`,
     * `composition.ts`, qui compose aussi le corps de chaque combattant) ; refusé avant tout `modeles`, sur une base
     * qu'il n'a pas servie, sur une composition que `lireComposition` refuse, et sur des surcharges `emblemes` que
     * `lireSurchargesDEmblemes` refuse (table de lignes vers `{ id }` d’un emblème connu ou `null`)
     */
    composer(json) {
      const e = entreeDe('composer', json, ['base', 'composition', 'emblemes']);
      valider(modeles !== null, 'composer : aucun modèle, appeler modeles d’abord');
      const base = modeles!.modeles.bases.find((b) => b.id === e.base);
      valider(base !== undefined, `composer : base, l’id d’une base servie par modeles (${modeles!.modeles.bases.map((b) => b.id).join(', ') || 'aucune'})`);
      const cat = catalogueDuPont();
      const emblemes = valeurLue('composer', 'emblemes', lireSurchargesDEmblemes(e.emblemes === undefined ? {} : e.emblemes, cat));
      return composerSurLaBase(base!, modeles!.manifestes, porteeDeComposition(compositionDe('composer', e.composition, cat), cat), emblemes);
    },
    /**
     * `{ definition, postes?, ameliorations?, couleurs?, embleme? }` : la fiche d'un véhicule ou d'un engin dont le
     * dernier `modeles` sert un élément `vehicule` (une clé de `vehicules` de sa réponse), les pièces de ses postes
     * (`{ definition, bord }`, chacune une fiche d’engin de `siege-engines.json`, à un
     * bord de `FIRE_ARCS`, dans l'ordre de leurs places), ses Améliorations installées (des clés de `ameliorations` de
     * la réponse de `modeles`) et son apparence (`couleurs` et `embleme`, lues par `lireApparenceDAuteur`, surface du
     * noyau : le schéma de l'apparence d'auteur)
     *
     * @returns `{ vehicule, places, pieces, ameliorations, montables }` (section « Atelier 3D ») : le corps du véhicule
     * que le noyau bâtit de cette entité (`ficheDEntite`, puis `vehiculeDuCombattant`, comme la vue d'un combattant),
     * composé par `corpsDuVehicule` (`pont.ts`) comme `vehicules[id]` de la vue (section « Corps d'un combattant »), au
     * cap `N` ; refusé avant tout `modeles`, sur une fiche, une pièce, un bord ou une Amélioration hors de ces listes
     * (le message les nomme), et sur une apparence que le schéma refuse
     */
    vehicule(json): VehiculeDeLAtelier {
      const e = entreeDe('vehicule', json, ['definition', 'postes', 'ameliorations', 'couleurs', 'embleme']);
      valider(modeles !== null, 'vehicule : aucun modèle, appeler modeles d’abord');
      const servis = modeles!;
      const fiches = Object.keys(servis.modeles.vehicules);
      valider(typeof e.definition === 'string' && fiches.includes(e.definition), `vehicule : definition, la fiche d’un véhicule servi par modeles (${fiches.join(', ') || 'aucune'})`);
      const pieces = fiches.filter((d) => siegeEngines().some((t) => t.id === d));
      const postes = e.postes ?? [];
      valider(Array.isArray(postes) && postes.every((p) => estObjet(p) && Object.keys(p).sort().join() === 'bord,definition' && pieces.includes(p.definition as string) && FIRE_ARCS.includes(p.bord as FireArc)),
        `vehicule : postes, une liste de { definition, bord } : une pièce servie (${pieces.join(', ') || 'aucune'}) à un bord (${FIRE_ARCS.join(', ')})`);
      const offertes = Object.keys(servis.modeles.ameliorations);
      const ameliorations = e.ameliorations ?? [];
      valider(estListeDeChaines(ameliorations) && ameliorations.every((a) => offertes.includes(a)), `vehicule : ameliorations, une liste d’Améliorations servies par modeles (${offertes.join(', ') || 'aucune'})`);
      const cat = catalogueDuPont();
      const appearance = valeurLue('vehicule', 'apparence', lireApparenceDAuteur(Object.fromEntries(Object.entries({ couleurs: e.couleurs, embleme: e.embleme }).filter(([, v]) => v !== undefined)), cat));
      const definition = e.definition as string;
      const fiche = ficheDEntite({
        id: 'atelier', kind: 'personnage', ...(pieces.includes(definition) ? { engin: { id: definition } } : { vehicule: { id: definition } }), pos: { x: 0, y: 0 }, appearance,
        postes: (postes as { definition: string; bord: FireArc }[]).map(({ definition, bord }) => ({ engin: { id: definition }, side: bord })),
        upgrades: (ameliorations as string[]).map((id) => ({ id })),
      }, () => undefined, sourceDeLaGraine);
      const vehicule = vehiculeDuCombattant(fiche, undefined, cat)!;
      const manifeste = servis.manifestes[servis.modeles.vehicules[vehicule.definition]];
      const enVigueur = postesEnVigueur(manifeste, vehicule.ameliorations) ?? {};
      return {
        vehicule: corpsDuVehicule(vehicule, servis)!,
        places: FIRE_ARCS.flatMap((bord) => {
          const montees = vehicule.postes.filter((p) => p.bord === bord);
          return (enVigueur[bord] ?? []).map((_, rang) => ({ bord, rang, label: `${libelleDuBord(bord)} ${rang + 1}`, piece: montees[rang]?.definition ?? null }));
        }),
        pieces,
        ameliorations: vehicule.ameliorations,
        montables: ameliorationsMontables(manifeste, offertes),
      };
    },
    /**
     * aucune
     *
     * @returns les choix de chaque champ d'une composition, ses axes, le nuancier, et les presets avec leur composition
     * (`cataloguesDeComposition`, surface du noyau)
     */
    catalogues(json) {
      entreeDe('catalogues', json, []);
      return cataloguesDeComposition(catalogueDuPont());
    },
    /**
     * aucune
     *
     * @returns `{ de, vers, distanceM, metresParCase, armes, sorts, manoeuvres, souffles, sons, flottants, musiques,
     * lumieres, attaques, zonesQuiDurent, marques, meteos, deplacement, allures, gestes }` : la vitrine des effets que le
     * jeu joue (`vitrineDesEffets`, surface du noyau, section « Effets »), chaque geste servi avec son `libelle`
     * (`EffetServi`), chaque marque avec son texte (`MarqueServie`) ; avant ou après `demarrer`
     */
    vitrine(json): Omit<VitrineDesEffets, 'gestes' | 'marques'> & { gestes: { id: string; label: string; effet: EffetServi }[]; marques: { id: string; label: string; marque: MarqueServie }[] } {
      entreeDe('vitrine', json, []);
      const v = vitrineDesEffets(catalogueDuPont());
      return { ...v, gestes: v.gestes.map((g) => ({ ...g, effet: servir(g.effet) })), marques: v.marques.map((m) => ({ ...m, marque: servirLaMarque(m.marque) })) };
    },
    /**
     * aucune
     *
     * @returns `{ preferences }` : la valeur effective de chaque préférence de confort, par id (`PREFERENCES`, surface
     * du noyau), dont `volume-<canal>` pour chaque canal du mixage ; avant ou après `demarrer`
     */
    preferences(json): { preferences: Record<string, PrefValue> } {
      entreeDe('preferences', json, []);
      return { preferences: Object.fromEntries(PREFERENCES.map((p) => [p.id, p.get()])) };
    },
    /**
     * aucune, ou `{ type, args }` : un geste des réglages, le `jeu` d'une valeur ou le formulaire d'une zone des
     * réglages : `{ type: 'preference', args: [id, valeur] }` règle une préférence de confort,
     * `{ type: 'regle', args: [id, valeur] }` surcharge une règle maison, `{ type: 'retablir', args: [id] }` la remet à
     * son défaut
     *
     * @returns `{ zones }` : les zones des réglages (`ZonesDesReglages`, `src/hote/reglages.ts`), avec ou sans partie
     * ouverte, le geste joué et persisté au stockage de l'hôte d'abord. Les préférences et les règles maison du
     * stockage sont lues à la création du pont, les préférences reposées par `ouvrir` et `charger`. Une règle maison
     * réglée vaut pour les parties que le pont ouvre ensuite et se compose dans le catalogue de la partie ouverte ; la
     * zone des règles montre celles de la partie ouverte, sinon celles du joueur. Refusé (`validation`) sur un geste, un id ou une valeur que la
     * table des préférences ou le registre des règles refuse ; refusé (`regle`) avec la raison du noyau quand un
     * combat verrouille les règles maison (`reglesMaisonMutables`).
     */
    reglages(json) {
      const e = entreeDe('reglages', json, (e) => ('type' in e ? ['type', 'args'] : []));
      if ('type' in e) {
        // La reprise de la cadence entre à la file par la partie du pont (`enFile`), comme tout résultat qu'elle rend.
        ({ regles } = jouerUnReglage(stockage, regles, { type: e.type, args: e.args }, ouverte?.partie ?? null));
        remettreLesSessions();
      }
      return { zones: zonesDesReglages(stockage, regles, ouverte?.partie.etat() ?? null) };
    },
    /**
     * aucune, ou un geste que les zones du salon offrent (`ZonesDuSalon`, `src/hote/salon.ts`) : le formulaire
     * `{ type: 'heberger', args: [nom] }`, le formulaire `{ type: 'rejoindre', args: [code, nom] }`, le `jeu`
     * `{ salon: 'quitter' }` de « Quitter le salon », ou le `jeu` `{ type, args }` d'une valeur de `salon.sieges`
     *
     * @returns `{ zones }` : les zones du salon d'après le geste, avec ou sans partie ouverte. Le geste se lit dans les
     * zones d'avant lui (`lireUnGesteDuSalon`) : héberger pose l'ouverture en cours, qui finit quand la room répond,
     * en session ou sur le texte de son échec ; quitter achève la session ou l'ouverture ; une valeur de siège joue
     * son intention comme `jouer`. Rejoindre, sans partie, pose l'ouverture en cours et tient une partie neuve sans
     * l'ouvrir (la jonction : `jouer` et les autres méthodes de jeu répondent « aucune partie », `ouvrir`, `charger`
     * et `demarrer` se refusent) ; assis, elle devient la partie ouverte, le miroir de celle de l'hôte, que nourrit
     * chaque instantané reçu, qui compose son catalogue sous les règles maison de l'hôte. Toute fin d'un miroir ou
     * d'une jonction (son échec, quitter le salon, la session finie
     * par le réseau, `quitter`) ferme sa partie sans rien sauvegarder ni garder de point de reprise, et repose les
     * préférences du joueur. Ce que le réseau change ensuite se lit par `nouvelles` ; Godot relit `salon` après
     * chaque `Suite`. Un message illisible du réseau est ignoré sans être dit. Refusé (`validation`) sur un geste que
     * les zones n'offrent pas ou que la lecture ne connaît pas (`{ salon: <booléen> }`, qui ouvre ou ferme le panneau
     * de l'hôte), ou des arguments mal formés ; refusé (`regle`) avec le refus du formulaire offert (sans
     * réseau, sans partie). Un refus n'écrit ni l'état ni l'ouverture.
     */
    salon(json) {
      const e = entreeDe('salon', json, (e) => ('salon' in e ? ['salon'] : ['type', 'args']));
      const zones = () => zonesDuSalon(ouverte?.partie.etat() ?? null, ouverture, salon !== null);
      if (json == null) return { zones: zones() };
      const geste = lireUnGesteDuSalon(zones(), e);
      const leSalon = garanti(salon, 'salon', 'salon du pont');
      if (geste.sorte === 'rejoindre') {
        reposerLesReglages();
        const entrees = entreesDuJeu(graineDEntropie(), regles);
        const j = (jonction = tenir(ouvrirAuGroupe(entrees, contenu, persisterLeHeros, premierJeton)));
        const enCours: OuvertureDuSalon = { enCours: 'rejoindre' };
        poserLOuverture(enCours);
        void leSalon.rejoindre(
          j.partie.etat, (data) => { j.partie.recevoir(data); }, geste.code, geste.nom, aviserA(j), (texte) => { j.refusRecus.push(texte); },
        ).then((issue) => {
          if (ouverture !== enCours) return;
          poserLOuverture(null);
          if (issue === null) {
            jonction = null;
            j.miroir = true;
            j.aDire = true;
            ouverte = j;
            return;
          }
          j.avis.push(issue);
          clore(j, true);
        });
        return { zones: zones() };
      }
      if (geste.sorte === 'quitter' && jonction) {
        const j = jonction;
        poserLOuverture(null);
        leSalon.quitter(j.partie.etat);
        clore(j, true);
        return { zones: zones() };
      }
      const o = demarree();
      if (geste.sorte === 'siege') o.panneau = panneauApres(o, geste.intention, o.panneau, hoteDe(o));
      else if (geste.sorte === 'quitter') {
        poserLOuverture(null);
        leSalon.quitter(o.partie.etat);
        if (o.miroir) clore(o, true);
      } else {
        const enCours: OuvertureDuSalon = { enCours: 'heberger' };
        poserLOuverture(enCours);
        void leSalon.heberger(
          o.partie.etat, (action, args, siege) => jouerLIntentionRecue(o.partie, action, args, siege), geste.nom,
          aviserA(o),
        ).then((issue) => {
          if (ouverture === enCours) poserLOuverture(issue === null ? null : { echec: issue });
        });
      }
      return { zones: zones() };
    },
    /**
     * aucune
     *
     * @returns `{ quittee: { lignes } }` d'abord, une fois, quand un miroir ou une jonction a fini depuis le
     * précédent `nouvelles` hors de `quitter` : les lignes du journal (section « Suite ») que chacun n'avait pas dites,
     * puis ses avis (`avis/<n>`), dont la raison de sa fin, ajoutées dans l'ordre des fins ; sinon une `Suite` quand
     * la partie ouverte a quelque chose à dire depuis la précédente : un résultat à sa file, ce que le réseau a écrit
     * hors appel (relevé), un avis du salon, une écriture de son état sans événement ni ligne (une présence),
     * l'ouverture du salon posée. Un refus `regle`
     * adressé par l'hôte à cet invité se dit une fois et dans son ordre d'arrivée. Quand les deux attendent, une
     * `Suite` passe d'abord, puis le refus à la relève suivante, même si un nouvel instantané est arrivé.
     * Sinon `{ rien: true }`, comme sans partie ouverte. Godot l'appelle sur la minuterie du panneau du salon, tant que les
     * zones de `salon` offrent « Quitter le salon », et après chaque geste de `salon`.
     */
    nouvelles(json) {
      entreeDe('nouvelles', json, []);
      if (quittee) {
        const { lignes } = quittee;
        quittee = null;
        return { quittee: { lignes } };
      }
      if (!ouverte) return { rien: true };
      const o = ouverte;
      o.partie.relever();
      if (!o.refusPrioritaire && (o.aDire || o.file.length)) return suite(o);
      const refus = o.refusRecus.shift();
      if (refus !== undefined) {
        o.refusPrioritaire = false;
        throw new ErreurDeGeste('regle', refus);
      }
      return { rien: true };
    },
    /**
     * aucune
     *
     * @returns `{ familles: { id, libelle, entrees: { id, libelle }[] }[] }` : chaque famille de ce que le jeu dessine
     * en 3D hors des modèles servis, `decor`, `sol`, `relief`, `toit` et `mur`, et chacune de ses entrées, au libellé de
     * sa donnée, dans l'ordre des libellés (`famillesDEchantillons`, surface du noyau, section « Atelier 3D ») ; avant
     * ou après `demarrer`
     */
    echantillons(json): { familles: FamilleDEchantillons[] } {
      entreeDe('echantillons', json, []);
      return { familles: famillesDEchantillons(catalogueDuPont()) };
    },
    /**
     * `{ famille, id, saison? }` : l'id d'une famille de `echantillons`, celui d'une de ses entrées, et l'id d'une
     * saison (`SAISONS`), sans quoi aucune : le modèle tel que bâti
     *
     * @returns `{ monde, aretes, cotesDeMarches, piecesDeToit, toits, couronnes, decors, saisons }` : la scène
     * d'échantillon que le noyau bâtit pour cette entrée (`sceneDEchantillon`), dessinée comme le monde de la partie
     * (`echantillonDessine`, surface du noyau, section « Atelier 3D ») : son volume (section « Monde »), les arêtes de son
     * plateau au regard `immersion`, ses côtés de marches et ses pièces de toit (`aretes`, section « Vue »), ses nappes de toit, ses
     * couronnes debout (sa brèche n'en porte aucune), ses décors servis en cette saison, comme `corps.decors` de la vue (section « Corps
     * d'un combattant »), et chaque saison si le `selon` de l'un d'eux en nomme une (`SaisonOfferte`) ; refusé sur
     * une famille hors de `echantillons` (le message les nomme), sur une entrée hors de sa famille (le message nomme
     * la famille) et sur une saison inconnue (le message les nomme) ; avant ou après `demarrer`
     */
    echantillon(json): EchantillonDessine & { monde: Pick<ManifesteDuVolume, 'secoursDecors'>; decors: Record<string, DecorServi>; saisons: SaisonOfferte[] } {
      const e = entreeDe('echantillon', json, ['famille', 'id', 'saison']);
      const cat = catalogueDuPont();
      const familles = famillesDEchantillons(cat);
      const famille = familles.find((f) => f.id === e.famille);
      valider(famille !== undefined, `echantillon : famille, l’id d’une famille d’échantillons (${familles.map((f) => f.id).join(', ')})`);
      valider(famille!.entrees.some((entree) => entree.id === e.id), `echantillon : id, l’id d’une entrée de la famille ${famille!.id}`);
      valider(e.saison === undefined || SAISONS.includes(e.saison as Saison), `echantillon : saison, l’une de ${SAISONS.join(', ')}`);
      const scene = sceneDEchantillon(famille!.id, e.id as string, cat);
      const selection = selectionDe(scene, cat);
      const decors = decorsServis(scene, selection, (e.saison as Saison | undefined) ?? null, cat);
      const dessine = echantillonDessine(scene, decorsDePrise(selection), cat);
      const publication = publierLeMonde('atelier', scene, selection, cat);
      return { ...dessine, monde: { ...dessine.monde, ...secoursDe(publication) }, decors, saisons: saisonsOffertes(decors, selection.index) };
    },
    /**
     * `{ composition, preset? }` : une composition (section « Composition d'un personnage ») et l'id d'un preset de
     * `catalogues` dont l'entrée reprend l'enveloppe
     *
     * @returns `{ entree, verdict }` (`presetDeComposition`, surface du noyau) ; refusé sur une composition que
     * `lireComposition` refuse, et sur un `preset` inconnu
     */
    presetDeComposition(json) {
      const e = entreeDe('presetDeComposition', json, ['composition', 'preset']);
      const cat = catalogueDuPont();
      const composition = compositionDe('presetDeComposition', e.composition, cat);
      valider(e.preset === undefined || typeof e.preset === 'string', 'presetDeComposition : preset, l’id d’un preset de catalogues');
      const rendu = presetDeComposition(composition, e.preset as string | undefined, cat);
      if (!rendu.ok) throw new ErreurDeGeste('validation', `presetDeComposition : preset, l’id d’un preset de catalogues (${rendu.presets.join(', ')})`);
      return rendu;
    },
    /**
     * aucune
     *
     * @returns `{ campagnes }` : l'id de chaque campagne que le jeu remet à `creerPont`, dans son ordre ; l'éditeur
     * ouvre la première sans paramètre `campagne` ni projet manuscrit servi (section « Éditeur »)
     */
    campagnes(json) {
      entreeDe('campagnes', json, []);
      return { campagnes: campagnes.map((c) => c.id) };
    },
    /**
     * `{ ouvrir, projet?, calques?, manifeste? }` : l'id d'une campagne que le jeu remet à `creerPont`, le texte de
     * son projet que sert le dépôt, celui des calques que l'hôte garde, et celui de l'index des chapitres du
     * `Source/` que sert le poste ; ou `{ edition }` : un geste d'édition (`GesteDEdition`,
     * `src/noyau/edition/session.ts`), un geste du pointeur sur le plan du document ouvert (la case et le point de la
     * scène ; sur la carte du monde, le point du cadre du plan `editeur.carte` multiplié par ses `unites`, sa
     * case la partie entière), l'issue d'un enregistrement, d'un chargement de planche ou
     * de celui du chapitre attendu (refusée en `validation` hors d'une attente, ou d'un autre chapitre), ou celui que
     * porte un bouton des zones de l'éditeur, un qui l'offre sans refus d'abord ; ou `{ type: 'nommer' | 'identifier' |
     * 'decrire' | 'drapeau', args }` : le formulaire de l'inspecteur
     * qui nomme la sélection ou la scène, `args` le nom saisi ou rien, qui change l'identifiant de la zone d'effet
     * sélectionnée, `args` l'identifiant saisi, ou celui d'un élément du porteur sélectionné (l'action d'un décor, le
     * nœud d'un dialogue), `args` l'élément puis l'identifiant saisi, ou celui de la réponse d'un nœud, `args` le nœud,
     * la réponse puis l'identifiant saisi, qui décrit la scène, `args` la description ou rien, ou qui ajoute un
     * drapeau de départ, `args` son nom ; ou `{ type: 'valeur', args: [porteur, chemin, valeur?] }` : un formulaire
     * tiré du schéma, ses deux saisies posées égales en profondeur à celles d'un formulaire des zones, `valeur` absente
     * pour retirer le champ, ou, d'un retrait déclaré de son porteur, l'objet ou l'élément entier (section « Éditeur »)
     *
     * @returns `{ vue: { zones, couche }, surcouche, calque, monde?, retrait?, aretes?, cotesDeMarches?, coques?,
     * decors?, depot?, essai?, planche?, chapitre?, memoire? }` (section « Éditeur »), `chapitre` le `{ book, ch }` du
     * chapitre que la session se met à attendre, que l'hôte charge (`GET source/<book>/<ch>.md`) puis rend en `{ edition: { geste: 'chapitre', book,
     * ch, texte } }` ; un bouton refusé se refuse en `regle`, avec sa raison (supprimer une rencontre que lance une
     * embuscade de route de la carte du monde), comme un formulaire refusé et un enregistrement que la porte refuse ;
     * nommer une rencontre que lance une embuscade de route la renomme aussi à cette embuscade ; ouvrir la carte du
     * monde du menu Fichier (`{ geste: 'document' }`) la crée vide au projet qui n'en a pas ; nommer une entrée du
     * narratif, ou identifier sa sous-entrée, le nœud d'un dialogue ou la réponse d'un nœud, d'un identifiant vide ou
     * déjà porté se refuse en `regle`, avec sa raison
     * (`refusDuRenommage`), et le renommage retenu se propage aux scènes et à la carte, sur un seul cran ; changer la forme
     * d'un état du narratif (`{ geste: 'forme', kind }`) qu'une référence désigne ou qui porte une identité se refuse en
     * `regle`, avec sa raison (`refusDeForme`) ; la carte ouverte, le
     * pointeur la sélectionne, glisse un lieu, en pose un à l'outil Lieu et tire une route à l'outil Chemin, et les zones
     * propres à la scène se vident ; le plan d'un lieu ouvert (`lieu/plan`), le pointeur y désigne, glisse et épingle
     * ses points d'intérêt au point du cadre de ce plan, aux mêmes unités
     */
    editer(json) {
      const e = entreeDe('editer', json, (e) => ('ouvrir' in e ? ['ouvrir', 'projet', 'calques', 'manifeste'] : 'type' in e ? ['type', 'args'] : ['edition']));
      const avant = 'ouvrir' in e ? null : edition?.session ?? null;
      let session: SessionDEdition;
      let depot: { id: string; texte: string } | null = null;
      if ('ouvrir' in e) {
        const campagne = campagnes.find((c) => c.id === e.ouvrir);
        valider(campagne !== undefined, `editer : ouvrir, l’id d’une campagne du jeu (${campagnes.map((c) => c.id).join(', ')})`);
        valider(e.calques === undefined || typeof e.calques === 'string', 'editer : calques, le texte des calques que l’hôte garde');
        const gardes = e.calques === undefined ? undefined : calquesGardes(e.calques as string);
        const manifeste = e.manifeste === undefined ? null : manifesteServi(e.manifeste);
        const servis = { gardes, manifeste, entreesDeFiche: entreesServies, tester: true };
        const catalogue = catalogueDuPont();
        session = e.projet === undefined ? ouvrirLEdition(paquetDuJeu(campagne!), { ...servis, duDepot: false }, catalogue) : ouvrirLEdition(projetServi(campagne!.id, e.projet, catalogue), { ...servis, duDepot: true }, catalogue);
      } else {
        valider(edition !== null, 'editer : aucune carte ouverte, editer { ouvrir } d’abord');
        const s = edition!.session;
        const geste = gesteDuJeuDeLEdition(s, e);
        if (geste.geste === 'enregistrer') {
          const passe = texteAEnregistrer(s);
          if (!passe.ok) throw new ErreurDeGeste('regle', passe.refus);
          depot = { id: projetEdite(s).id, texte: passe.valeur };
        }
        if (geste.geste === 'tester') {
          const lance = essaiDeLaScene(s);
          if (!lance.ok) throw new ErreurDeGeste('regle', lance.refus);
          essai = lance.valeur;
        }
        session = editer(s, geste);
      }
      const vue = vueDeLaScene(session);
      const publiee = mondesPublies.edition;
      const selection = session.geste === null ? selectionDe(vue, session.catalogue) : null;
      const neuf = selection && (!edition || !publiee || 'ouvrir' in e || vue !== publiee.scene
        || session.z !== edition.coucheRendue || session.catalogue !== publiee.catalogue || !memeSelection(publiee.selection, selection));
      edition = { session, coucheRendue: neuf ? session.z : edition!.coucheRendue };
      const attendu = session.source.chapitreEnAttente;
      const demande = attendu && (attendu.book !== avant?.source.chapitreEnAttente?.book || attendu.ch !== avant.source.chapitreEnAttente.ch) ? attendu : null;
      return {
        vue: { zones: zonesDeLEditeur(session), couche: session.z },
        surcouche: surcoucheDeLEdition(session),
        ...suiteDesCalques(avant, session),
        ...(neuf ? {
          monde: manifesteDe(volumeDuMonde(vue, decorsDePrise(selection), session.catalogue), publierLeMonde('edition', vue, selection, session.catalogue)),
          retrait: retraitDuMonde(vue, session.z, undefined, session.catalogue),
          aretes: aretesDeLaCouche(vue, session.z, session.catalogue),
          cotesDeMarches: cotesDeMarchesDeLaCouche(vue, session.z, session.catalogue),
          coques: coquesServies(vue, coquesDeLaScene(vue, session.catalogue)),
          decors: decorsServis(vue, selection, null, session.catalogue),
        } : {}),
        ...(depot ? { depot } : {}),
        ...('edition' in e && (e.edition as GesteDEdition).geste === 'tester' ? { essai: true } : {}),
        ...(demande ? { chapitre: demande } : {}),
      };
    },
    /**
     * `{ ouvrir: true, manifeste?, categorie?, id?, instance? }` : le texte de l'index des chapitres du `Source/` que sert
     * le poste, et l'entrée où le Compendium s'ouvre, son instance (« 8 Tentacules +8 »), sur les paquets des campagnes
     * que le jeu remet à `creerPont` ; ou `{ compendium }` : le geste
     * du Compendium (`GesteDuCompendium`, `src/noyau/codex/session.ts`) que porte un bouton des zones `compendium.*`, un
     * qui l'offre sans refus d'abord, l'issue de l'écriture au dépôt (`{ geste: 'enregistrement', reussi, refus? }`,
     * refusée en `validation` sans transaction en attente) ou celle du chapitre attendu ; ou `{ type: 'recherche' |
     * 'identifier' | 'enTete' | 'valeur', args }` : un formulaire des zones (section « Compendium »)
     *
     * @returns `{ zones, chapitre?, donnees? }` : les zones `compendium.*`, dont `compendium.gestes` pour fermer le panneau.
     * `chapitre` le `{ book, ch }` que la session
     * se met à attendre, que l'hôte charge puis rend en `{ compendium: { geste: 'chapitre', book, ch, texte } }` ;
     * `donnees` le `{ fichier, texte, avant }` qu'« Enregistrer » ou « Supprimer » vient de juger sur une bibliothèque
     * candidate, `avant` l'empreinte (`hash32`) du texte du fichier d'avant, que l'hôte écrit au dépôt
     * (`PUT donnees/<fichier>`) puis dont il rend l'issue : réussie, l'écriture est confirmée (`confirmerLaTransaction`)
     * et le catalogue de l'hôte remis au Compendium, à l'éditeur et à la partie tenue ; échouée, rien ne change. L'issue
     * vaut pour la transaction en attente, même après une réouverture du Compendium, qu'elle ne change pas alors ; une
     * transaction se refuse en `validation` tant qu'une autre attend son issue. Un bouton ou un formulaire refusé se
     * refuse en `regle`, avec sa raison, comme une transaction que la donnée refuse
     */
    compendium(json) {
      const e = entreeDe('compendium', json, (e) => ('ouvrir' in e ? ['ouvrir', 'manifeste', 'categorie', 'id', 'instance'] : 'type' in e ? ['type', 'args'] : ['compendium']));
      const avant = 'ouvrir' in e ? null : codex;
      let donnees: { fichier: string; texte: string; avant: number } | null = null;
      if ('ouvrir' in e) {
        valider(e.ouvrir === true, 'compendium : ouvrir, true');
        const cible = e.categorie === undefined && e.id === undefined ? undefined : e;
        valider(cible === undefined || (typeof cible.categorie === 'string' && typeof cible.id === 'string' && (cible.instance === undefined || typeof cible.instance === 'string')), 'compendium : categorie et id, l’entrée où il s’ouvre, instance son libellé montré');
        const manifeste = e.manifeste === undefined ? null : manifesteServi(e.manifeste);
        const paquets = campagnes.map((c) => ({ fichier: c.fichier, projet: paquetDisqueDuJeu(c) }));
        codex = compendiumOuvert(manifeste, paquets, cible && { categorie: cible.categorie as string, id: cible.id as string, ...(cible.instance === undefined ? {} : { instance: cible.instance as string }) }, catalogueDuPont(), null);
      } else {
        valider(codex !== null, 'compendium : aucun Compendium ouvert, compendium { ouvrir } d’abord');
        const s = codex!;
        const z = zonesDuCompendium(s);
        let geste;
        let confirmee = false;
        if (!('type' in e) && estLIssueDUneTransaction(e.compendium)) {
          valider(enAttente, 'compendium : aucun enregistrement ni suppression en cours');
          if (e.compendium.reussi) confirmerLaTransaction(enAttente!);
          confirmee = e.compendium.reussi;
          enAttente = null;
          geste = e.compendium;
        } else if (!('type' in e) && estLIssueDUnChapitre(e.compendium)) {
          const { book, ch } = e.compendium;
          valider(s.source.chapitreEnAttente?.book === book && s.source.chapitreEnAttente.ch === ch, `compendium : chapitre, ${book} ch.${ch} n’est pas le chapitre attendu`);
          geste = e.compendium;
        } else {
          geste = gesteDesZones(z, s, e as Appel | { compendium: unknown });
        }
        const absorbee = geste.geste === 'enregistrement' && !transactionDemandee(s);
        let suite = absorbee ? s : jouerAuCompendium(s, geste);
        if (transactionDemandee(suite) && !transactionDemandee(s)) {
          valider(!enAttente, 'compendium : une écriture au dépôt attend son issue');
          const issue = jouerLaTransaction(suite);
          if (!issue.ok) {
            suite = compendium(suite, { geste: 'enregistrement', reussi: false, refus: issue.erreurs.join(' ; ') });
            codex = suite;
            throw new ErreurDeGeste('regle', refusDuCompendiumDit(suite.refus!));
          }
          donnees = { fichier: issue.fichier, texte: issue.texte, avant: hash32(issue.avant) };
          enAttente = issue;
        }
        codex = suite;
        if (confirmee) remettre();
      }
      const attendu = codex!.source.chapitreEnAttente;
      const demande = attendu && (attendu.book !== avant?.source.chapitreEnAttente?.book || attendu.ch !== avant.source.chapitreEnAttente.ch) ? attendu : null;
      return {
        zones: { ...zonesDuCompendium(codex!), 'compendium.gestes': fermetureDuCompendium('compendium/fermer') },
        ...(demande ? { chapitre: demande } : {}),
        ...(donnees ? { donnees } : {}),
      };
    },
    /**
     * aucune
     *
     * @returns `{ erreurs: { message, source }[] }` : les événements `error` et `unhandledrejection` de la page, et
     * les levées du réseau hors d'un appel (un écouteur de la socket, une suite de sa minuterie, une panne du salon),
     * depuis le dernier relevé, puis vidés ; `source` vaut `fichier:ligne`, `unhandledrejection`, `reseau` ou `null`
     */
    erreursGlobales(json) {
      entreeDe('erreursGlobales', json, []);
      return { erreurs: erreurs.splice(0) };
    },
  };

  ecouterLesErreurs(({ message, source }) => { erreurs.push({ message, source }); });

  /**
   * @contrat Transport
   * - `wfrpPont.appeler(methode, entree?)` est la porte des outils (tests, vues figées, `recette.mjs`) ; Godot
   *   appelle `appelerEnOctets`, hors du choix d'un fichier sur le disque du joueur
   *   (`wfrpPont.choisirUnFichier(accepte, rendre)` : la planche d'un calque, section « Éditeur », le fichier d'export
   *   d'un héros, méthode `roster`), qui lit le document de la page et `FileReader` à son appel seulement, hors de
   *   l'exécution de la construction. `methode` est le nom d'une méthode ; `entree` est une chaîne JSON qui encode un
   *   objet, ou rien (absente ou `null`) pour une méthode sans entrée. Elle rend toujours une chaîne JSON.
   * - La réponse vaut `{ "ok": true, … }` ou `{ "ok": false, "erreur": { "categorie", "message" } }`. `appeler` ne lève
   *   jamais.
   * - Une clé de l'entrée que la méthode ne lit pas se refuse.
   * - `wfrpPont.appelerEnOctets(methode, entree?)` est la porte des transports de Godot.
   * - Elle rend la chaîne d'`appeler`, sauf pour une réponse réussie de `morceaux`.
   * - Celle-ci est l'en-tête d'`enOctets` (`pont/octets.ts`) : ses tableaux en bornes, `octets` sa longueur.
   * - `wfrpPont.octets()` rend un `ArrayBuffer`, les octets de la dernière réponse d'`appelerEnOctets`.
   * - Il vaut `null` quand elle n'en porte pas : autre méthode, ou refus.
   */
  /**
   * @contrat Erreurs
   * - `validation` : méthode inconnue (le message nomme les méthodes) ; fiche qui n'est ni `null` ni
   *   `{ porteur, objet?, nombre? }` d'un héros, d'un combattant en vue ou d'un PNJ connu de la scène en exploration (le
   *   message nomme les porteurs admis), ou dont l'`objet` n'est pas l'`uid` d'une possession de la fiche (le message
   *   les nomme) ; geste de la création qu'aucun bouton de l'écran n'offre ; entrée illisible, qui n'est pas un objet, ou avec une clé hors
   *   contrat ; aucune partie avant `demarrer` ou `ouvrir`, ou après la fin d'une session d'invité (`nouvelles` en
   *   donne la raison, `quittee`) ; `demarrer`, `ouvrir` ou `charger` sur une partie ouverte ou pendant une jonction ; `lancer`
   *   d'une campagne qui n'est pas du jeu (le message nomme les ids), ou sur une partie déjà en cours ; scénario
   *   inconnu, graine non entière ; verbe
   *   inconnu (le message nomme les gestes de la fenêtre qui tient la main et les voisins de nom) ; argument de forme
   *   fausse, en trop ou manquant, id que l'état ne désigne pas ; verbe qui lève ; intention hors de l'allowlist d'un
   *   siège ; jeton inconnu ou déjà repris ; `composer` avant tout `modeles`, ou sur une base qu'il n'a pas servie ;
   *   composition de `composer` ou de `presetDeComposition` absente ou hors de son schéma (`lireComposition`, le
   *   message porte le chemin de chaque faute, `(racine)` pour la composition entière) ; surcharges `emblemes` de
   *   `composer` hors de leur schéma (`lireSurchargesDEmblemes`, même forme de message) ; `preset` de
   *   `presetDeComposition` qui n'est l'id d'aucun preset de `catalogues` (le message nomme les ids) ; `editer` sur une
   *   campagne qui n'est pas du jeu (le message nomme les ids), d'un `projet` servi illisible, d'un autre id ou que la
   *   porte refuse, avant toute carte ouverte, d'un geste qui n'est ni un geste du pointeur bien formé, ni l'issue d'un
   *   enregistrement en cours, ni celui d'un bouton des zones de l'éditeur, ni un formulaire que portent les zones de
   *   l'éditeur, saisi de ses arguments (`gesteDuFormulaire`) ; `morceaux` d'une source hors de `partie` et `edition`,
   *   dont `volume`, `toits` ou `couronnes` n'est pas une liste de clés, de source `edition` avant toute carte ouverte,
   *   ou sans scène ; `retrait` ou `vision` sans scène ; fiche d'un combattant hors de la vue du groupe
   *   (`porteurEnVue`, la raison en mots du joueur)
   * - `permission` : intention d'un siège qui ne tient pas la main
   * - `regle` : campagne que le groupe ne lance pas (`refusDeLancer`, sa raison : groupe vide, siège invité à
   *   pourvoir) ; geste de la création refusé (sa raison : la page qui ne se quitte pas, l'engagement que la partie
   *   refuse) ; verbe de la barre refusé par le refus de son geste (`refusDuGeste`, sa raison) : barre non ouverte,
   *   aucune entrée pertinente qui déclare ce geste, argument qui ne désigne aucun candidat de l'entrée, entrée fermée
   *   par ses gates ; valeur d'un formulaire tiré du schéma que la session d'édition n'écrit pas (sa raison, section
   *   « Éditeur ») ; en combat, verbe de classe `monde` hors du siège du monde, chez l'hôte verbe de classe `invité` ou de
   *   jet que sa route refuse au siège local, et chez un invité verbe de classe `hôte` ou intention qui porte un siège
   *   (`refusDeLIntention`, sa raison) ; en combat comme hors combat, `regle` porte la raison du refus (`refuserGeste`)
   * - `interne` : levée qu'aucun contrôle n'attendait
   *
   * Les trois premières catégories sont celles du module commun (`CategorieDErreur`, `src/hote/partie.ts`) ; le texte
   * de chaque message vient de lui ou du noyau.
   */
  /** La réponse de la méthode `methode` sur l'entrée `json`, jamais une levée. */
  function repondre(methode: string, json?: string | null): Reponse {
    try {
      const faire = Object.prototype.hasOwnProperty.call(methodes, methode) ? methodes[methode] : null;
      if (!faire) throw new ErreurDeGeste('validation', `méthode inconnue : ${String(methode)} (méthodes : ${Object.keys(methodes).join(', ')})`);
      if (ouverte?.miroir && ouverte.partie.etat().net.mode !== 'invite') clore(ouverte, true);
      return { ok: true, ...faire(json) };
    } catch (erreur) {
      return erreur instanceof ErreurDeGeste
        ? { ok: false, erreur: { categorie: erreur.categorie, message: erreur.message } }
        : { ok: false, erreur: { categorie: 'interne', message: erreur instanceof Error ? erreur.message : String(erreur) } };
    }
  }

  /** Appelle la méthode `methode` sur l'entrée `json` : la réponse en JSON, jamais une levée. */
  function appeler(methode: string, json?: string | null): string {
    return JSON.stringify(repondre(methode, json), bulleDeLApercu);
  }

  /** Les octets de la dernière réponse d'`appelerEnOctets`, `null` sans octets. */
  let tenus: ArrayBuffer | null = null;

  /** Appelle comme `appeler` ; une réponse réussie de `morceaux` rend l'en-tête d'`enOctets` et tient ses octets. */
  function appelerEnOctets(methode: string, json?: string | null): string {
    const reponse = repondre(methode, json);
    tenus = null;
    if (methode !== 'morceaux' || !reponse.ok) return JSON.stringify(reponse, bulleDeLApercu);
    const { entete, octets } = enOctets(reponse as unknown as MorceauxDuPont);
    tenus = octets;
    return JSON.stringify({ ok: true, ...entete } satisfies Reponse);
  }

  /** Les octets de la dernière réponse d'`appelerEnOctets`, `null` si elle n'en porte pas. */
  function octets(): ArrayBuffer | null {
    return tenus;
  }

  /**
   * @contrat Méthodes
   * Le pont tient une partie à la fois, comme le noyau n'en tient qu'une par processus : `demarrer` (un scénario de
   * test, l'essai de l'éditeur), `ouvrir` (une partie au groupe, que `lancer` lance sur une campagne du jeu) ou
   * `charger` (une sauvegarde) l'ouvre, `quitter` la ferme, et une autre s'ouvre ensuite sous le même pont, sans
   * recharger la page. La file des résultats (section « Suite ») est celle de la partie : elle s'ouvre et se ferme
   * avec elle. Un `demarrer`, un `ouvrir` ou un `charger` refusé n'ouvre rien. Les sauvegardes vivent dans le
   * stockage que l'hôte donne au pont (`creerPont`) : celui de la page (`localStorage`), un fichier pour le pont du
   * processus. Les campagnes et les scénarios de test d'un jeu sont ceux que son point d'entrée remet au pont
   * (`creerPont`, `ContenuDUnJeu`), les scénarios joués avec le catalogue commun.
   */
  return { appeler, appelerEnOctets, octets };
}

/** Le pont que la page expose à Godot. */
export type Pont = ReturnType<typeof creerPont>;
