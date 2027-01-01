/**
 * LES CHOIX D'UNE FENÊTRE (#3369) : ce qu'une fenêtre qui n'est pas un flux de jet fait choisir — l'issue du Sauvetage
 * par le Destin, la cible du couple monté, la paie du Conseil, le patient de l'infirmerie… Un choix se joue par un seul
 * verbe, `fenetreChoisir(fenetre, axe, valeur)` (`VerbeDeChoix`) : `ChoixDesFenetres` déclare, par fenêtre, chaque axe
 * et la FORME de sa valeur, `CHOIX_DES_FENETRES` son effet (`EffetDuChoix`) et le siège qui le joue. Le générateur des
 * verbes (`scripts/docs/lib/verbesDeLaPartie.mjs`) lit `ChoixDesFenetres` comme `ReglagesDuJet`, et les hôtes du noyau
 * contrôlent la valeur contre sa forme (`CHOIX`, `src/hote/verbes.generated.ts`). Les valeurs que l'état ouvre et le
 * corps de chaque axe vivent à `choixDeFenetre.ts` (`OUVERTS_DU_CHOIX`, `CorpsDesChoix`). Un flux de jet se règle par
 * `jetRegler` (`ReglagesDuJet`) : aucune clé n'a les deux.
 */
import type { FateSaveOption } from '../engine/fortune';
import type {
  IdDActivite,
  IdDActiviteEnMer,
  IdDAleaDeBataille,
  IdDArticle,
  IdDArticleAAcheter,
  IdDeChoixDePaie,
  IdDeCombattantPromouvable,
  IdDeCreatureADepecer,
  IdDeHeros,
  IdDeMembre,
  IdDePatient,
  IdDeLigneDeButin,
  IdDeRangee,
  IdDeLigneDeRepartition,
  IdDActeDeSoin,
  IdDePlaieDeLOperation,
  IdDeQualiteDArtisanat,
  IdDeReponseDeDialogue,
  IdDeChantier,
  IdDEntrainement,
  IdDOptionDOuvrage,
  IdDeTalentAApprendre,
  IdDeSort,
  IdDeSortAApprendre,
  IdDeTireurRapide,
  IdDuPredecesseur,
  IdDeTraitPsyPorte,
  IdDeTravail,
  IdDObjet,
  IdDObjetDuCatalogue,
  IdDeSorteDEtablissement,
  IdDeNiveauDeCarriere,
  IdDeDieu,
  IdDeCreancier,
  IdDeCompetenceDAtelier,
  IdDeSourceDeRevenu,
  IdDuCoupleMonte,
  IdDePosteDeBataille,
  IdDeSceneDeBataille,
  IdDeGesteDeCreation,
  CleDEtablissement,
  IdDOffreDeCargaison,
  IdDePorteurDeCargaison,
  IdDeCargaison,
  IdDePointDInteret,
  IdDeCouchage,
  IdDePossession,
  IdDuNavire,
  IdDeDisciplineDeDressage,
  IdDeCompagnie,
  IdDePossessionDuCatalogue,
  IdDAffiche,
  IdDeRumeurACeder,
  IdDeCandidat,
  IdDeModeDuDepart,
  IdDePreparatif,
  IdDeSorteDeContact,
  CleDeCible,
  IdDeGroupe,
  IdDeTalent,
} from './designations';
import type { SensDuStatut } from '../engine/social';
import type { RefusDeLaDette } from '../engine/dettes';
import type { RestFood } from './restFlow';
import type { ModeDeMarche } from './merchantFlow';
import type { FlowKey } from './flowVerbs';
import type { CleDeRegistre } from './modalArbiter';
import type { EffetDuChoix, PorteeDuReglage } from './reglagesDuJet';
import type { Reglage } from './reglages';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Jeu } from './etat';
import type { TexteLibre } from '../data/schemas/grammaire/ref';

/** Le verbe qui choisit dans une fenêtre (`ActionsDuNoyau.fenetreChoisir`). */
export const VERBE_DE_CHOIX = 'fenetreChoisir' as const satisfies keyof VerbeDeChoix;

/** Les choix de chaque fenêtre qui en a, et la forme de leur valeur. */
export interface ChoixDesFenetres {
  destin: {
    /** LDB 17 l.29-32 ; `accepter` : le héros meurt. */
    issue: FateSaveOption | 'accepter';
  };
  cibleDeMonture: {
    /** LDB 14 l.179 */
    cible: IdDuCoupleMonte;
  };
  conseil: {
    paie: IdDeChoixDePaie;
  };
  relacheATerre: {
    /** MDG 79 l.164 */
    accorder: boolean;
  };
  infirmerie: {
    patient: IdDePatient;
    /** L'acte que « Soigner » ouvrira (`acteDeLInfirmerie`). */
    acte: IdDActeDeSoin;
    abandon: true;
    /** La Blessure Critique que l'opération à venir vise (`plaiesDeLOperation`). */
    plaie: IdDePlaieDeLOperation;
  };
  dialogue: {
    /** Une réponse visible du nœud courant (`reponsesDuNoeud`) ; décision de groupe, #1262. */
    reponse: IdDeReponseDeDialogue;
  };
  designationHeros: {
    /** EDO 16 l.17 */
    heros: IdDeHeros;
  };
  activitesEnMer: {
    /** MDG 80 l.5 ; `null` : aucune Activité. */
    activite: IdDActiviteEnMer | null;
    /** MDG 80 l.13 */
    investir: number;
    /** MDG 80 l.29 */
    cacher: number;
  };
  marchand: {
    /** Une unité au panier d’achat ou une recherche auprès de la Guilde pour cet article. */
    ajouterAuPanier: IdDArticleAAcheter;
    /** L'article du rayon dont un membre juge le dressage ou la fabrication. AA 68 l.5 ; LDB 60 l.42 */
    jugerLArticle: IdDArticle;
    /** Une unité de l'article ôtée du panier d'achat. */
    oterDuPanier: IdDArticle;
    /** L'article retiré du panier d'achat. */
    retirerDuPanier: IdDArticle;
    viderLePanier: true;
    /** L'objet ou l'unité au panier de vente. MyEdO/game#7899 */
    ajouterALaVente: IdDObjet | IdDePossession | IdDuNavire;
    /** L'objet ou l'unité retiré du panier de vente. */
    retirerDeLaVente: IdDObjet | IdDePossession | IdDuNavire;
    viderLaVente: true;
    /** LDB 59 l.60 */
    baisserLePrix: IdDObjet;
    /** LDB 59 l.60 */
    releverLePrix: IdDObjet;
    /** L'achat payé que prend le héros de la rangée. */
    repartition: IdDeLigneDeRepartition;
    /** Pour qui se prend le prochain article ; `null` : la répartition le dira. MyEdO/game#7875 */
    destinataire: IdDeMembre | null;
    /** Le membre dont la bourse paie le panier ; `null` : la cotisation du groupe. */
    payeur: IdDeMembre | null;
    /** Titulaire du rabais de l'intermède et article auquel il s'applique. CRB 047 l.41 */
    beneficiaireDuRabais: IdDeMembre | null;
    articleAuRabais: IdDArticle | null;
    /** Le panier d'achat se paie. */
    payer: true;
    /** Le panier de vente se vend (LDB 59 l.52). */
    vendre: true;
    /** Le marché négocié de ce côté (LDB 59 l.43). */
    refuser: ModeDeMarche;
    /** LDB 59 l.43 */
    marchander: ModeDeMarche;
    /** LDB 59 l.50 */
    chercher: true;
    /** Le travail d'un artisan, par sa clé (`objetsAReparer`, `merchantFlow.ts`). LDB 63 l.62, LDB 62 l.133 ; ADE3 22 l.27 */
    reparer: IdDeTravail;
    /** Un exemplaire du bien cédé, chez son porteur (LDB 59 l.64). */
    trocCeder: IdDObjet;
    trocRecevoir: IdDArticle;
    /** Les exemplaires acquis. */
    trocQuantite: number;
    /** LDB 59 l.64-76 */
    troquer: true;
    /** L'ouvrage que le forgeron fait magique ; `null` : un autre sera choisi. ADE II 21 l.79-85 ; MyEdO/game#7875 */
    pieceOuvrage: IdDObjetDuCatalogue | null;
    /** Une capacité magique donnée à la pièce, ou reprise si elle l'a. ADE II 21 l.25-36 */
    pieceCapacite: IdDeQualiteDArtisanat;
    /** Le Sort que porte la pièce. ADE II 21 l.398 */
    pieceSort: IdDeSort;
    /** Le Groupe que vise la pièce. ADE II 21 l.466 */
    pieceGroupe: IdDeGroupe;
    /** La pièce composée se commande. ADE II 21 l.79-83 */
    commanderLaPiece: true;
  };
  butin: {
    /** La ligne du butin que prend le héros de la rangée. */
    ligne: IdDeLigneDeButin;
  };
  victoire: {
    /** La ligne du butin que prend le héros de la rangée. */
    ligne: IdDeLigneDeButin;
    /** ZI 41-50 : la créature vaincue que le groupe dépèce. */
    depecer: IdDeCreatureADepecer;
  };
  repos: {
    /** LDB 66 */
    couchage: IdDeCouchage;
    /** LDB 66 */
    pitance: RestFood;
  };
  debutDuRound: {
    /** LDB 17 l.25, LDB 62 l.296-298 : le combattant qui agit en premier ce Round. */
    promouvoir: IdDeCombattantPromouvable;
    /** LDB 17 l.25, LDB 62 l.298 : le combattant après qui joue le dernier héros placé. */
    agirApres: IdDuPredecesseur;
    /** LDB 11 l.97-103 : le tireur dont le Tir rapide est armé ; `null` : aucun. */
    viser: IdDeTireurRapide | null;
  };
  interlude: {
    /** LDB 23 l.5 : l'Activité que compose le héros de la rangée. */
    activite: IdDActivite;
    /** LDB 23 l.64-70 */
    talent: IdDeTalentAApprendre;
    /** LDB 23 l.130-134 */
    entrainement: IdDEntrainement;
    /** LDB 23 l.72-76 : l'ouvrage d'Artisanat à engager ; CRB 048 l.163 : l'invention ; VDM 75 l.255 : la spécialisation de l'objet que donne l'Activité. */
    ouvrage: IdDObjetDuCatalogue;
    /** LDB 23 l.93 : un Atout ou un Défaut que vise l'ouvrage. */
    ajouterLaQualite: IdDeQualiteDArtisanat;
    /** LDB 23 l.93 */
    retirerLaQualite: IdDeQualiteDArtisanat;
    /** LDB 23 l.100 ; CRB 048 l.127 : l'ouvrage à poursuivre, ou un nouveau. */
    chantier: IdDeChantier;
    /** LDB 23 l.100 : l'ouvrage que le héros abandonne. */
    abandonner: IdDeChantier;
    /** LSS 42 l.17-41, l.55-73 : une option de l'ouvrage à commencer. */
    ajouterLOption: IdDOptionDOuvrage;
    retirerLOption: IdDOptionDOuvrage;
    /** L'arme à maîtriser ou l'artefact à étudier. */
    objet: IdDObjet | IdDeTravail;
    /** Le sort à mémoriser. */
    sort: IdDeSortAApprendre;
    /** ADE II 21 l.466 ; DPG 34 l.53, l.295 : le Groupe que vise l'artefact à créer, ou la rune à graver. */
    groupe: IdDeGroupe;
    /** DPG 34 l.271 : la phrase que retient la rune à graver. */
    phrase: TexteLibre;
    /** Le Trait psychologique à éliminer. */
    traitPsychologique: IdDeTraitPsyPorte;
    /** LDB 23 l.128 ; CRB 048 l.49 */
    animal: IdDePossession;
    discipline: IdDeDisciplineDeDressage;
    /** Lustria 88 l.39-41 : la structure que bâtit l'Activité. */
    batiment: IdDeSorteDEtablissement;
    contact: IdDeSorteDeContact;
    /** LDB 23 l.213, l.238 : la personne, le lieu ou la faction que désigne l'Activité. */
    cible: CleDeCible;
    /** DSLF 040 l.37 : le héros dont l'Activité change le Statut. */
    vise: IdDeHeros;
    /** DSLF 040 l.37 : relever son Statut, ou le rabaisser. */
    sens: SensDuStatut;
    /** DSLF 040 l.29 : le Niveau de Carrière de l'identité d'emprunt. */
    identite: IdDeNiveauDeCarriere | null;
    /** CRB 021 l.149, l.236, l.576 : le Talent auquel l'Activité recourt (`null` : aucun). */
    parTalent: IdDeTalent | null;
    /** #6733 : la divinité de la structure que bâtit l'Activité. */
    dieu: IdDeDieu;
    /** Lustria 86 l.82 : la Bénédiction de la structure que bâtit l'Activité. */
    benediction: IdDeSort;
    /** Lustria 88 l.27 ; DSLF 061 l.11 : l'établissement que vise l'Activité. */
    etablissement: CleDEtablissement;
    /** Lustria 88 l.33 ; ADE3 69 l.7-11 : le bateau que construit l'Activité, ou l'animal qu'elle cherche. */
    possession: IdDePossessionDuCatalogue;
    /** Lustria 88 l.33, l.76 : le Timber pris au lieu, ou la mise de l'expédition en couronnes d'or ; ADE3 07 l.15 : la
     *  dette remboursée, en sous de cuivre. */
    montant: number;
    /** ADE3 06 l.22, l.24 : l'associé dont la composition règle l'apport. */
    associe: IdDeHeros;
    /** ADE II 21 l.98 ; ZI 46 : la pièce de créature versée à la séance de l'artefact (`null` : aucune). */
    ingredient: IdDObjet | null;
    /** ADE3 06 l.24 ; ADE3 08 l.7 : l'apport de l'associé, en sous de cuivre. */
    apport: number;
    /** ADE3 06 l.24 ; ADE3 07 l.7 : le créancier qui prête le reste du coût. */
    creancier: IdDeCreancier;
    /** ADE3 11 l.19 : la Compétence que sert l'atelier de l'Entreprise fondée. */
    competence: IdDeCompetenceDAtelier;
    /** ADE3 07 l.23, l.29 : les investisseurs de l'Entreprise, ou le héros qui a un prêt, paient l'intérêt à la clôture (`aucun`), le refusent
     *  (`interet`) ou renient la dette (`dette`). */
    refus: RefusDeLaDette | 'aucun';
    /** ADE3 06 l.40, l.46 : la Source de revenu de l'Entreprise par laquelle le héros prend ses Revenus (`null` : sa
     *  carrière), ou celle que relève au choix le niveau de l'Entreprise qu'il développe. */
    source: IdDeSourceDeRevenu | null;
    /** LDB 23 l.5 : l'Activité composée se pratique. */
    pratiquer: true;
  };
  batailleDeMasse: {
    /** ADE II 29 l.7-9 : la Scène de la situation que les PJ engagent. */
    scene: IdDeSceneDeBataille;
    /** ADE II 29 l.11 */
    engager: true;
    /** ADE II 29 l.13 */
    rallier: true;
    /** ADE II 28 l.25, ADE II 29 l.7-9 : le poste où se poste le héros de la rangée. */
    ajouterAuPoste: IdDePosteDeBataille;
    /** Le poste que quitte le héros de la rangée. */
    retirerDuPoste: IdDePosteDeBataille;
    /** ADE II 29 l.200 : la ligne de la table choisie ; `null` : le dé la tire. */
    alea: IdDAleaDeBataille | null;
  };
  preparatifs: {
    /** Ce qui manque d'un préparatif, ou de tous, acheté aux étals du lieu. MyEdO/game#5602 */
    acheter: IdDePreparatif;
    /** Comment le groupe prend la route : à pied, un passage à payer, son bateau. MyEdO/game#6516 */
    mode: IdDeModeDuDepart;
    /** L'argent gardé au cas où, en sous de cuivre. MyEdO/game#5602 */
    epargne: number;
    /** Le poste de la route que nul ne tient, à pourvoir, ou `null` : le matériel. MyEdO/game#5602 */
    poste: IdDActivite | null;
    /** Qui l'on engage à ce poste, à gages. LDB 75 l.5 ; MyEdO/game#5602 */
    engager: IdDeCandidat;
    /** Les gages que l'affiche offre, en sous de cuivre par semaine. MyEdO/game#5602 */
    paie: number;
    /** L'affiche posée, ou retirée. EDO 09 l.127-141 ; MyEdO/game#5602 */
    epingler: boolean;
  };
  port: ChoixDuMarche;
  marcheDeTerre: ChoixDuMarche;
  ecranDuLieu: {
    /** Le point d'intérêt du plan du lieu où entrer (`entreesDuLieu`). */
    entrer: IdDePointDInteret;
    /** La compagnie à jouer : elle devient la compagnie du groupe (`jouerLaCompagnie`). */
    jouer: IdDeCompagnie;
    /** La compagnie avec laquelle le groupe part (`rejoindreLaCompagnie`). */
    rejoindre: IdDeCompagnie;
    /** L'affiche d'une compagnie à laquelle le groupe répond (`repondreALAffiche`). MyEdO/game#5602 */
    engager: IdDAffiche;
    /** L'affiche que propose une compagnie au groupe, déclinée (`declinerLaProposition`). MyEdO/game#7781 */
    refuser: IdDAffiche;
    /** Le groupe se dit prêt à partir à gages, ou ne l'est plus (`seDirePret`). MyEdO/game#7781 */
    offrir: boolean;
    /** La compagnie du lieu à qui le groupe achète la rumeur qu'elle lui vend (`acheterLaRumeur`). MyEdO/game#7128 */
    acheterLaRumeur: IdDeCompagnie;
    /** La compagnie du lieu à qui un héros la paie d'une Faveur mineure (`payerDUneFaveur`). MyEdO/game#7128 */
    payerDUneFaveur: IdDeCompagnie;
    /** La rumeur du groupe cédée à une compagnie du lieu (`cederLaRumeur`). MyEdO/game#7128 */
    cederLaRumeur: IdDeRumeurACeder;
    /** La compagnie que le groupe quitte (`quitterLaCompagnie`). */
    quitter: IdDeCompagnie;
  };
  creation: {
    /** Un geste offert du brouillon en cours (`gestesOfferts`). #6048 */
    jouer: IdDeGesteDeCreation;
    /** Nom libre du héros. LDB 06 l.385-452 */
    renommer: TexteLibre;
  };
}

/** Les choix d'un marché de cargaison (MDG 81 l.13-92, MSRC 40 l.126-156) : l'achat en composition (`cargaison.ts`),
 *  sa conclusion, la vente et le bradage d'un lot. */
export interface ChoixDuMarche {
  /** L'offre dont l'achat se compose. */
  offre: IdDOffreDeCargaison;
  /** Le porteur qui charge l'achat. */
  porteur: IdDePorteurDeCargaison;
  /** L'Enc acheté. */
  encombrement: number;
  acheter: true;
  vendre: IdDeCargaison;
  jeter: IdDeCargaison;
}

/** Une fenêtre qui a des choix. */
export type FenetreAChoix = keyof ChoixDesFenetres;
/** Un axe de la fenêtre `F`. */
export type AxeDe<F extends FenetreAChoix> = keyof ChoixDesFenetres[F] & string;
/** Un axe de n'importe quelle fenêtre. */
export type AxeDuChoix = { [F in FenetreAChoix]: AxeDe<F> }[FenetreAChoix];

/** Une fenêtre à choix est une clé de registre (`MODAL_DEFS`, `HORS_MODAL`, `SURFACES_HORS_PENDING`), et aucune n'est un
 *  flux de jet, qui se règle par `jetRegler`. */
type _ClesDeRegistre = [Exclude<FenetreAChoix, CleDeRegistre>] extends [never] ? true : ['choix d’une fenêtre hors registre', Exclude<FenetreAChoix, CleDeRegistre>];
type _HorsDesFlux = [Extract<FenetreAChoix, FlowKey>] extends [never] ? true : ['choix d’un flux de jet : jetRegler', Extract<FenetreAChoix, FlowKey>];
const _domainesDisjoints: [_ClesDeRegistre, _HorsDesFlux] = [true, true];
void _domainesDisjoints;

/** La déclaration d'un choix : son effet, sa portée (`fenetre`, ou `rangee` : le choix d'un héros de la fenêtre, que
 *  désigne `pid`), et le siège qui le joue (`monde` : le siège du monde, `worldSeat` ; `proprietaire` : le siège du propriétaire de la
 *  fenêtre, `'*'` : tout siège, ou, sur une rangée, celui de son héros ; `porteurDeLaValeur` : le siège du combattant
 *  lu sur la valeur, `netOwnership`). */
export interface DeclarationDuChoix {
  effet: EffetDuChoix;
  portee: PorteeDuReglage;
  qui: 'monde' | 'proprietaire';
  porteurDeLaValeur?: (s: Pick<Jeu, 'preemptAiming' | 'pendingRoundStart'>, valeur: unknown) => string | undefined;
}

const clot = { effet: 'clot', portee: 'fenetre', qui: 'proprietaire' } as const;
const clotParLeMonde = { effet: 'clot', portee: 'fenetre', qui: 'monde' } as const;
const reprenable = { effet: 'reprenable', portee: 'fenetre', qui: 'proprietaire' } as const;
const duHeros = { effet: 'reprenable', portee: 'rangee', qui: 'proprietaire' } as const;
const reprenableParLeMonde = { effet: 'reprenable', portee: 'fenetre', qui: 'monde' } as const;
const fige = { effet: 'fige', portee: 'fenetre', qui: 'proprietaire' } as const;
const figeParLeMonde = { effet: 'fige', portee: 'fenetre', qui: 'monde' } as const;
const duHerosParLeMonde = { effet: 'reprenable', portee: 'rangee', qui: 'monde' } as const;
const figeDuHeros = { effet: 'fige', portee: 'rangee', qui: 'proprietaire' } as const;
const marche = { offre: reprenableParLeMonde, porteur: reprenableParLeMonde, encombrement: reprenableParLeMonde, acheter: figeParLeMonde, vendre: figeParLeMonde, jeter: figeParLeMonde } as const;

/** La déclaration de chaque choix, table TOTALE sur `ChoixDesFenetres`. */
export const CHOIX_DES_FENETRES = {
  destin: { issue: clot },
  cibleDeMonture: { cible: clot },
  conseil: { paie: clotParLeMonde },
  relacheATerre: { accorder: clotParLeMonde },
  infirmerie: { patient: reprenable, acte: reprenable, abandon: clot, plaie: reprenable },
  dialogue: { reponse: clotParLeMonde },
  designationHeros: { heros: clot },
  activitesEnMer: { activite: duHeros, investir: duHeros, cacher: duHeros },
  // Le panier, son payeur, la vente et le troc se composent au siège du propriétaire de l'échoppe, le siège du monde (#3059) ;
  // ce qui touche la bourse, le stock ou les possessions est au siège du monde.
  marchand: {
    ajouterAuPanier: reprenable, oterDuPanier: reprenable, retirerDuPanier: reprenable, viderLePanier: reprenable,
    ajouterALaVente: reprenable, retirerDeLaVente: reprenable, viderLaVente: reprenable,
    baisserLePrix: reprenable, releverLePrix: reprenable, repartition: duHerosParLeMonde,
    beneficiaireDuRabais: reprenable, articleAuRabais: reprenable,
    destinataire: reprenable, payeur: reprenable, jugerLArticle: figeParLeMonde, payer: figeParLeMonde, vendre: figeParLeMonde, refuser: figeParLeMonde, marchander: figeParLeMonde, chercher: figeParLeMonde, reparer: figeParLeMonde,
    trocCeder: reprenable, trocRecevoir: reprenable, trocQuantite: reprenable, troquer: figeParLeMonde,
    pieceOuvrage: reprenable, pieceCapacite: reprenable, pieceSort: reprenable, pieceGroupe: reprenable, commanderLaPiece: figeParLeMonde,
  },
  butin: { ligne: duHerosParLeMonde },
  victoire: { ligne: duHeros, depecer: figeParLeMonde },
  repos: { couchage: duHeros, pitance: duHeros },
  // La Chance dépensée et la déclaration sont celles du combattant que la valeur nomme ; renoncer, celle du tireur armé.
  debutDuRound: {
    promouvoir: { ...fige, porteurDeLaValeur: (_s, valeur) => (typeof valeur === 'string' ? valeur : undefined) },
    agirApres: { ...reprenable, porteurDeLaValeur: (s) => s.pendingRoundStart?.places?.slice(-1)[0] },
    viser: { ...reprenable, porteurDeLaValeur: (s, valeur) => (typeof valeur === 'string' ? valeur : s.preemptAiming ?? undefined) },
  },
  // Chaque héros compose son Activité et la pratique, à son siège.
  interlude: {
    activite: duHeros, talent: duHeros, entrainement: duHeros, ouvrage: duHeros, ajouterLaQualite: duHeros, retirerLaQualite: duHeros,
    chantier: duHeros, abandonner: duHeros, ajouterLOption: duHeros, retirerLOption: duHeros,
    objet: duHeros, sort: duHeros, groupe: duHeros, phrase: duHeros, traitPsychologique: duHeros, animal: duHeros, discipline: duHeros, batiment: duHeros, contact: duHeros, cible: duHeros, vise: duHeros, sens: duHeros, identite: duHeros, parTalent: duHeros, dieu: duHeros, benediction: duHeros, etablissement: duHeros, possession: duHeros, montant: duHeros,
    associe: duHeros, ingredient: duHeros, apport: duHeros, creancier: duHeros, competence: duHeros, refus: duHeros, source: duHeros, pratiquer: figeDuHeros,
  },
  batailleDeMasse: { scene: figeParLeMonde, engager: figeParLeMonde, rallier: figeParLeMonde, ajouterAuPoste: duHerosParLeMonde, retirerDuPoste: duHerosParLeMonde, alea: figeParLeMonde },
  // La bourse, la cale et les porteurs du groupe sont au siège du monde.
  port: marche,
  marcheDeTerre: marche,
  preparatifs: { acheter: figeParLeMonde, mode: reprenableParLeMonde, epargne: reprenableParLeMonde, poste: reprenableParLeMonde, engager: figeParLeMonde, paie: reprenableParLeMonde, epingler: reprenableParLeMonde },
  ecranDuLieu: { entrer: clotParLeMonde, jouer: reprenableParLeMonde, rejoindre: reprenableParLeMonde, engager: reprenableParLeMonde, refuser: reprenableParLeMonde, offrir: reprenableParLeMonde, quitter: reprenableParLeMonde, acheterLaRumeur: figeParLeMonde, payerDUneFaveur: figeDuHeros, cederLaRumeur: figeParLeMonde },
  creation: { jouer: reprenable, renommer: reprenable },
} as const satisfies { [F in FenetreAChoix]: { [A in AxeDe<F>]: DeclarationDuChoix } };

/** La fenêtre `fenetre` (une donnée de frontière) a-t-elle des choix ? */
export const estFenetreAChoix = (fenetre: unknown): fenetre is FenetreAChoix => typeof fenetre === 'string' && Object.prototype.hasOwnProperty.call(CHOIX_DES_FENETRES, fenetre);

/** L'axe `axe` (une donnée de frontière) est-il un choix de la fenêtre `fenetre` ? */
export const estAxeDe = (fenetre: FenetreAChoix, axe: unknown): axe is AxeDuChoix =>
  typeof axe === 'string' && Object.prototype.hasOwnProperty.call(CHOIX_DES_FENETRES[fenetre], axe);

/** La déclaration du choix `axe` de la fenêtre `fenetre` ; `null` : la fenêtre ne le déclare pas. */
export function declarationDuChoixNomme(fenetre: CleDeRegistre, axe: AxeDuChoix): DeclarationDuChoix | null {
  if (!estFenetreAChoix(fenetre) || !estAxeDe(fenetre, axe)) return null;
  const table: Readonly<Record<string, DeclarationDuChoix>> = CHOIX_DES_FENETRES[fenetre];
  return table[axe];
}

/** La déclaration du choix `axe` de la fenêtre `fenetre`, deux données de frontière (`declarationDuChoixNomme`) ;
 *  `null` : la fenêtre ne le déclare pas. */
export const declarationDuChoix = (fenetre: unknown, axe: unknown): DeclarationDuChoix | null =>
  (estFenetreAChoix(fenetre) && estAxeDe(fenetre, axe) ? declarationDuChoixNomme(fenetre, axe) : null);

/** Les axes de la fenêtre `cle`, dans leur ordre de déclaration ; aucun pour une fenêtre qui n'en a pas. */
export const axesDeLaFenetre = (cle: string): readonly AxeDuChoix[] => (estFenetreAChoix(cle) ? Object.keys(CHOIX_DES_FENETRES[cle]) as AxeDuChoix[] : []);

/** Le verbe qui choisit dans une fenêtre : l'axe `axe` de la fenêtre `fenetre` prend la valeur `valeur`, pour le héros
 *  `pid` d'un choix de rangée. */
export interface VerbeDeChoix {
  fenetreChoisir: (...args: ArgumentsDuChoix) => void;
}

/** Les arguments du verbe, union corrélée sur chaque axe : la valeur suit son axe jusque dans une intention
 *  (`Parameters<ActionsDuNoyau['fenetreChoisir']>`). */
export type ArgumentsDuChoix = {
  [F in FenetreAChoix]: { [A in AxeDe<F>]: [fenetre: F, axe: A, valeur: ChoixDesFenetres[F][A], pid?: IdDeRangee] }[AxeDe<F>];
}[FenetreAChoix];

/** Le corps de chaque choix, table TOTALE sur `ChoixDesFenetres` : il reçoit la valeur, que `fenetreChoisir` n'a admise
 *  que parmi les valeurs ouvertes de l'axe (`OuvertsDuChoix`), et le héros d'un choix de rangée. */
export type CorpsDesChoix = { readonly [F in FenetreAChoix]: { readonly [A in AxeDe<F>]: (valeur: ChoixDesFenetres[F][A], pid: IdDeRangee) => void } };

/** Les valeurs que l'état ouvre à chaque choix, table TOTALE sur `ChoixDesFenetres` : le réglage de l'argument
 *  `valeur` (son libellé, sa valeur courante, chaque valeur avec la raison qui la ferme, ou ses bornes), sur le héros
 *  `pid` d'un choix de rangée, que lisent le refus du verbe et les hôtes du noyau. Aucune valeur hors de ce réglage ne se
 *  joue. */
export type OuvertsDuChoix = { readonly [F in FenetreAChoix]: { readonly [A in AxeDe<F>]: (s: Jeu, pid: IdDeRangee | undefined, cat: Catalogue) => Reglage } };
