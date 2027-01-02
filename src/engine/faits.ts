/**
 * LES FAITS APPLIQUÉS (#4574 lot 3) — ce qu'une op a RÉELLEMENT fait à sa cible, en données : ids stables,
 * nombres signés, détail typé, jamais de texte composé ni de nom. Une application (`Applique`) est la liste ordonnée
 * de ses entrées du journal, faits et lignes mêlés ; l'hôte rédige un fait (`redigerLEntree`, `src/hote/journal.ts`).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { EssaiDArmure } from '../data/schemas/grammaire/valeurs/armure';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import type { GenreDeDepot } from './apprentissage';
import type { SensDuPrix } from './bargain';
import { refKey } from './careerSlots';
import type { UniteDElan } from './elan';
import type { ChampsDesReserves } from './modeleDeProgression';
import type { Designe, EntreeDuJournal, SourceDuFait } from './journal';
import type { Money, Status } from './money';
import { nomDe } from './nom';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { campOf, type Camp } from './relations';
import type { CodexTarget } from './ruleRefs';
import type {
  BodyShape,
  CauseDuDeces,
  CharKey,
  Combatant,
  ConditionId,
  HitLocation,
  ItemInstance,
  ObjetOuvre,
  EffectSource,
} from './types';
import type { RaisonDeLEntree, RaisonDuRetrait } from './raisonsDePresence';

/** La durée d'un fait posé (État, effet) : Rounds, horloge (minutes), annonce d'une pose récurrente (pions par
 *  Round), la rencontre, ou un nombre de Pénitences achevées. */
export type DureeDuFait = { rounds: number } | { minutes: number } | { parRound: number } | { rencontre: true } | { penitences: number };

/** Atténuation d'une perte de Blessures hors coup d'arme : `sans`, ou ce que la perte a déduit. */
export type MitigationDesBlessures = 'sans' | { pa: 'touches' | 'ignores'; be: 'deduit' | 'ignore' };

interface FaitSurUneCible {
  /** Id du combattant qui subit le fait. */
  cible: string;
  /** Camp de la cible au moment du fait (`campOf`). */
  camp: Camp;
}

/** Blessures perdues ou regagnées. */
export interface FaitDeBlessures extends FaitSurUneCible {
  genre: 'blessures';
  /** − Blessures perdues, + (ou 0) Blessures regagnées. */
  valeur: number;
  /** Atténuation d'une perte hors coup d'arme ; absente sur un coup d'arme, qui l'a déjà comptée. */
  mitigation?: MitigationDesBlessures;
  /** Regagnées par drain. */
  vol?: true;
}

/** Avantage gagné, complété ou dépensé. */
export interface FaitDAvantage extends FaitSurUneCible {
  genre: 'avantage';
  /** L'unité de l'élan du cœur de la partie (`faitDElan`). */
  unite: UniteDElan;
  /** Variation signée. */
  valeur: number;
  /** Avantage après le fait. */
  total: number;
  /** Porté à `total` plutôt qu'incrémenté. */
  complete?: true;
}

/** Pions d'un État posés ou retirés. */
export interface FaitDEtat extends FaitSurUneCible {
  genre: 'etat';
  /** Id de l'État. */
  id: ConditionId;
  /** Variation signée du compte de pions ; 0 pour l'annonce d'une pose récurrente. */
  valeur: number;
  /** Durée de la pose ; d'un État porté, celle de son porteur. */
  duree?: DureeDuFait;
  /** État porté par un effet ; `src` : ce qui le porte. */
  porte?: { src?: CodexTarget };
  /** Retiré par l'acte de soin qui lève son verrou. */
  verrouLeve?: true;
  /** Tout l'État retiré. */
  tous?: true;
}

/** Corruption gagnée, retirée ou écartée. */
export type FaitDeCorruption = FaitSurUneCible & { genre: 'corruption' } & (
  /** `valeur` signée (0 : un retrait sans rien à retirer), `total` : Corruption après le fait. */
  | { valeur: number; total: number }
  /** Gain écarté par une protection : rien n'est appliqué. */
  | { valeur: 0; contre: 'protection' }
);

/** Argent reçu ou perdu. */
export interface FaitDArgent extends FaitSurUneCible {
  genre: 'argent';
  /** Variation signée, en sous de cuivre. */
  valeur: number;
  /** Part de la bourse perdue, en pourcentage, quand la perte en est une part (LDB 22 l.36). */
  pct?: number;
}

/** Un point de Standing perçu gagné ou perdu : au train de vie, aux Revenus ou aux devoirs du rang. LDB 08 l.97 */
export interface FaitDeStanding extends FaitSurUneCible {
  genre: 'standing';
  /** +1 : semaine tenue ou Revenus, point regagné ; −1 : semaine manquée ou devoirs négligés, point perdu. */
  valeur: 1 | -1;
  /** Le Statut perçu après le fait (`actorStatus`). */
  statut: Status;
  /** Les Revenus qui le rendent (LDB 08 l.110-118), ou les devoirs du rang négligés qui le coûtent (CRB 048 l.19-25). */
  raison?: 'revenus' | 'chargesDuPouvoir';
}

/** Un Niveau de carrière perdu, sans PX : `niveau`, celui d'arrivée ; `raison`, ce qui le coûte. LDB 23 l.33 ;
 *  CRB 048 l.19-25 ; LDB 23 l.139 */
export interface FaitDeNiveauDeCarriere extends FaitSurUneCible {
  genre: 'niveauDeCarriere';
  valeur: -1;
  niveau: number;
  raison: 'sansRevenus' | 'chargesDuPouvoir' | 'parjure';
}

/** Une semaine de train de vie manquée. LDB 08 l.97 */
export interface FaitDeTrainDeVie extends FaitSurUneCible {
  genre: 'trainDeVie';
  /** Le manque de la semaine, en sous de cuivre, négatif : ce qu'il a manqué à la dépense pour tenir son rang. */
  valeur: number;
}

/** Pourquoi un employé quitte sa compagnie : impayé, ou sa Conscience professionnelle, escroc ou attaché à sa région.
 *  LDB 75 l.5 ; AA 74 l.197, l.201 */
export type CauseDuDepart = 'impaye' | 'escroc' | 'voyage';

/** Les gages d'un membre engagé à gages, ou la solde de l'équipage d'un navire : payés, ou impayés, ou le départ du membre
 *  (`depart`). LDB 75 l.5 ; MDG 74 l.13 ; MyEdO/game#5222 */
export interface FaitDeGages extends FaitSurUneCible {
  genre: 'gages';
  /** Ce qui a été payé, en sous de cuivre ; 0 quand rien ne l'est. */
  valeur: number;
  depart?: CauseDuDepart;
}

/** Ce que `cible` fait du prêt que lui a consenti `creancier` : `valeur` sous de cuivre empruntés, rendus (`reste` encore dû), payés en
 *  intérêt ou manqués (`impayes` depuis que le prêt court), ou l'intérêt suivant multiplié par `valeur`. ADE3 07 l.13-29 */
export interface FaitDuPret extends FaitSurUneCible {
  genre: 'pret';
  geste: 'emprunte' | 'rembourse' | 'interetPaye' | 'interetManque' | 'interetMajore';
  valeur: number;
  creancier: string;
  reste?: number;
  impayes?: number;
}

/** La note d'un membre de la réserve logé à un établissement payant : son couchage ou sa pitance payés de sa bourse, ou
 *  impayés et il quitte l'établissement. LDB 66 l.12-16 ; MyEdO/game#5906 */
export interface FaitDeLogement extends FaitSurUneCible {
  genre: 'logement';
  /** Ce qu'il a payé, en sous de cuivre, négatif ; 0 quand il part impayé. */
  valeur: number;
  /** Ce que la note paie. */
  prise: 'couchage' | 'pitance';
  depart?: true;
}

/** Un combattant de plus (+1, `entreeEnPresence`) ou de moins, vivant (−1, `sortirDeLaRencontre`), à la rencontre, par sa
 *  `raison`. LDB 17 l.31 ; LDB 47 l.29 ; #215 ; #237 */
export type FaitDePresence = FaitSurUneCible & { genre: 'presence' } & (
  | { valeur: 1; raison: RaisonDeLEntree }
  | { valeur: -1; raison: RaisonDuRetrait }
);

/** Une mort constatée (`constaterDeces`). LDB 18 l.34 ; CRB 038 l.92 */
export interface FaitDeMort extends FaitSurUneCible {
  genre: 'mort';
  cause: CauseDuDeces['genre'];
  /** Un combattant de moins. */
  valeur: -1;
}

/** Une mort annoncée que suspend un effet porté (`mortSuspendue`) : rien ne change. ISS 14 l.31 */
export interface FaitDeMortSuspendue extends FaitSurUneCible {
  genre: 'mortSuspendue';
  cause: CauseDuDeces['genre'];
  valeur: 0;
}

/** Le champ qu'écrit une réserve de Points : Chance et Destin tels quels, la Détermination et la perte de Résilience par
 *  le modèle de l'édition (`ChampsDesReserves`). CRB 116 l.35 */
export type ChampDeReserve = 'fate' | 'fortune' | ChampsDesReserves['determination' | 'resilience' | 'perteDeResilience'];

/** Une réserve de Points qui varie, par le champ qu'elle écrit. LDB 17 ; CRB 116 l.35 */
export interface FaitDeReserve extends FaitSurUneCible {
  genre: 'reserve';
  champ: ChampDeReserve;
  /** Variation signée réelle. */
  valeur: number;
  /** Le champ après le fait. */
  total: number;
  /** Durée d'un octroi temporaire (`gainResource.temporary`). */
  duree?: DureeDuFait;
  /** Points dépensés de ceux que `fortuneCorruptrice.points` accordait. LDB 46 l.75 */
  corrupteurs?: number;
}

/** L'apparence qui prend une couleur du nuancier (op `teinter`). EDO 21 l.28 */
export interface FaitDeTeinte extends FaitSurUneCible {
  genre: 'teinte';
  valeur: 0;
  couleur: { id: string };
}

/** Points de Péché gagnés ou retirés. LDB 40 l.25, l.46, l.50 */
export interface FaitDePeche extends FaitSurUneCible {
  genre: 'peche';
  /** Variation signée réelle. */
  valeur: number;
  /** Péché après le fait. */
  total: number;
}

/** Un score du navire qui varie : une de ses jauges, son niveau de Salissures, le DR que des
 *  saboteurs retirent à ses Tests d'équipage. MDG 74 l.11-13 ; MDG 79 l.5-46 ; MDG 62 l.38 ; MDG 72 l.40-42 */
export interface FaitDeJauge extends FaitSurUneCible {
  genre: 'jauge';
  /** Une jauge du catalogue (`jauges`), ou les Salissures, le sabotage, l'altitude (en pieds) et l'autonomie (en minutes) par leur clé. */
  jauge: Designe | 'salissures' | 'sabotage' | 'altitude' | 'autonomie';
  /** Variation signée du fait, jamais 0 : celle d'un facteur au recalcul est la sienne, avant les bornes de la jauge. */
  valeur: number;
  /** La jauge après le fait, bornée. */
  total: number;
  /** Le facteur de la jauge qui a joué. */
  facteur?: Designe;
  /** Le palier de la jauge atteint, quand le fait en change. */
  bande?: Designe;
}

/** L'eau ou la cargaison d'un porteur qui varie. MDG 76 l.9 ; MDG 78 l.33-36, MDG 79 l.169 ; #327 */
export interface FaitDeChargement extends FaitSurUneCible {
  genre: 'chargement';
  contenu: 'eauDouce' | 'cargaison';
  /** La cargaison (`cargoes`) touchée ; absent pour l'eau. */
  objet?: Designe;
  /** La Possession qui porte le chargement, quand la cible est son propriétaire (charrette, bête). */
  porteur?: Designe;
  /** Variation signée : litres (eau), Enc (cargaison) ; jamais 0. */
  valeur: number;
  /** Le stock du même contenu sur le porteur après le fait. */
  total: number;
}

/** Pourquoi l'effectif de l'équipage, ou un de ses registres, varie. */
export type RaisonDEquipage = 'perte' | 'mort' | 'desertion' | 'tribut' | 'recrue' | 'recueilli' | 'engage' | 'congedie' | 'ajustement';

/** L'effectif de l'équipage d'un navire, ou un de ses registres, qui varie. MDG 54 l.21 ; MDG 77 l.11-20 */
export interface FaitDEquipage extends FaitSurUneCible {
  genre: 'equipage';
  raison: RaisonDEquipage;
  /** Marins entrés (+) ou sortis (−) ; pour `engage`, les recueillis passés à la paie normale. */
  valeur: number;
  /** Espaces d'Équipage occupés à bord après le fait, héros compris, comptés contre `nominal`. MDG 54 l.21-37 */
  effectif: number;
  /** La Caractéristique Équipage du navire. */
  nominal: number;
  /** Le rôle, quand le fait en vise un. */
  role?: Designe;
  /** Solde hebdomadaire de l'équipage après le fait, sous de cuivre (embauche, congé). */
  solde?: number;
  /** Minute de `gameTime` où des recueillis sans solde rejoignent l'équipage payé ; absente, le prochain port. MDG 79 l.81 */
  jusqua?: number;
}

/** Une Amélioration navale (`navalTraits`) installée sur le navire. MDG 56 l.5 */
export interface FaitDAmelioration extends FaitSurUneCible {
  genre: 'amelioration';
  /** L'Amélioration installée, entrée de `navalTraits`. */
  amelioration: Designe;
  /** Unités installées (`value` du trait installé) ; 1 sans valeur. */
  valeur: number;
}

/** Ce que la cible désigne, sans rien acquérir : l'option d'un emplacement de carrière au choix, le Sort qu'un composant à
 *  lier sert, celui qu'elle copie dans un grimoire, le Domaine d'un objet de sorcier, la personne envers qui un effet est tenu, ou le nom que prend un navire. LDB 09 l.34-44 ; CRB 045 l.25 ; LDB 46 l.116 ; VDM 72 l.19 ; VDM 63 l.78 ; VDM 76 l.30-31 */
export interface FaitDeDesignation extends FaitSurUneCible {
  genre: 'designation';
  valeur: 0;
  designe:
    | { quoi: 'creneau'; competence: RefDesignee }
    | { quoi: 'creneau'; talent: RefDesignee }
    | { quoi: 'composant'; objet: ObjetTenu; sort: { id: string } }
    | { quoi: 'copie'; objet: ObjetTenu; sort: { id: string } }
    | { quoi: 'domaine'; objet: ObjetTenu; domaine: { id: string } }
    | { quoi: 'personne'; personne: Designe }
    | { quoi: 'nom'; nom: PlayerText };
}

/** Ce qu'un achat de progression acquiert : une Augmentation de Caractéristique ou de Compétence, un Talent ou l'abandon
 *  d'un Talent, un Sort (la remise de PX qu'il a reçue, ou inclus au Talent sans PX), un rang de rééducation de la main secondaire, la maîtrise
 *  d'une arme, un Niveau de carrière (son libellé à la naissance du fait) ou un palier d'entraînement d'une prothèse.
 *  LDB 07 l.91-148 ; LDB 09 l.40-44 ; LDB 46 l.14-20 ; ACE 93 l.55 ; LDB 18 l.261 ; CRB 021 l.171 ; CRB 038 l.280 ; LDB 73 l.19, l.23 */
export type Acquis =
  | { quoi: 'caracteristique'; caracteristique: { id: CharKey } }
  | { quoi: 'competence'; competence: RefDesignee }
  | { quoi: 'talent'; talent: RefDesignee; sortsOfferts?: number }
  | { quoi: 'talentQuitte'; talent: RefDesignee; sortsPerdus?: number }
  | { quoi: 'sort'; sort: RefDesignee; remise?: number; inclus?: true }
  | { quoi: 'prodige'; prodige: RefDesignee }
  | { quoi: 'main' }
  | { quoi: 'maitrise'; objet: ObjetTenu }
  | { quoi: 'carriere'; carriere: Designe; niveau: number }
  /** Le Niveau reconnu en jeu, à prendre (`passagesOuverts`). MyEdO/game#7827 */
  | { quoi: 'passage'; carriere: Designe; niveau: number }
  | { quoi: 'palier'; objet: ObjetTenu; palier: PlayerText };

/** Une progression acquise par la cible, hors de sa carrière quand `horsCarriere`. */
export interface FaitDAcquis extends FaitSurUneCible {
  genre: 'acquis';
  valeur: 1;
  acquis: Acquis;
  horsCarriere?: true;
}

/** Points d'Expérience reçus ou perdus. */
export interface FaitDePx extends FaitSurUneCible {
  genre: 'px';
  /** Variation signée. */
  valeur: number;
}

/** Un champ qui admet un nombre ET une formule devient le nombre résolu ; un nombre parmi des littéraux (`ArmourBypass`)
 *  n'est pas une formule. */
type Resolue<O> = { [K in keyof O]: number extends O[K] ? (Exclude<O[K], number | string | undefined> extends never ? O[K] : number) : O[K] };
/** Les champs qu'une pose consomme : sa durée et ses échelles de DR. */
type ChampsConsommes<O> = Extract<keyof O, `duration${string}` | 'parDR' | `${string}ParDR`>;
/** Le constructeur d'escale garde la formule de sa durée, tirée à chaque travail (MDG 79 l.173), l'état posé à un lieu la sienne en unités de calendrier, l'atténuation celle de son montant,
 *  lue à l'issue du Test que chaque coup appelle (VDM 69 l.50), la foule comptée celle du nombre de chaque exemplaire (TT 11 l.88). */
type Appliquee<O> = O extends { op: 'constructeurDEscale' | 'poserLEtatDuLieu' | 'mitigateIncoming' | 'fouleComptee' } ? O : Resolue<Omit<O, ChampsConsommes<O>>> & { [K in ChampsConsommes<O>]?: never };

/** Une op telle qu'`applyOps` l'a APPLIQUÉE : formules résolues en nombres, durée consommée (portée par le fait),
 *  échelle de DR consommée. */
export type OpAppliquee = GameOp extends infer O ? (O extends unknown ? Appliquee<O> : never) : never;

/** Les ops dont un effet posé se consomme ou se lève (`FaitDEffet` à `valeur` −1). */
export type OpLevable = Extract<OpAppliquee, { op: 'grantTrait' | 'effetDurable' | 'maladresseIgnoree' | 'premierCoupAmorti' | 'reportDesBlessures' | 'loseTurn' | 'commission' }>;

/** Une op posée sur la cible (`valeur` 1) ou un effet consommé, levé (`valeur` −1), dont l'entrée dit l'origine par la
 *  source de son lot (`sourceDuLot`) ; ou un effet actif posé hors de toute op (1), qui prend fin (−1) ou est prolongé (0),
 *  nommé dans le fait. */
export type FaitDEffet = FaitSurUneCible & {
  genre: 'effet';
  /** Durée de la pose, quand elle est bornée. */
  duree?: DureeDuFait;
  /** Ce que l'op vise chez son porteur : l'arme qu'elle enchante ou invoque, ou le Sort qu'elle lui ôte. */
  arme?: ObjetTenu;
  /** Le lieu que l'op vise : le port d'une commission. MDG 79 l.179 */
  lieu?: Designe;
  /** L'individu envers qui le Trait psychologique accordé est tenu (`enversDeLaCible`). ADE II 31 l.5, ADE II 32 l.5 ; VDM 63 l.78 */
  envers?: Designe;
} & (
  | { op: OpAppliquee; valeur: 1 }
  | { op: OpLevable; valeur: -1 }
  /** Un effet actif ou un contrecoup d'incantation qui prend fin (échu, dissipé, interrompu, mis à l'abri, purgé), nommé
   *  comme sa pastille : son libellé et l'entité qui l'a posé (`sourceDuLot`) ; `demeure` quand un autre effet de la
   *  même entité tient encore. */
  | { effetActif: SourceDuFait; valeur: -1; demeure?: true; duree?: never }
  /** Le même, posé hors de toute op (`debutDEffet`). LDB 17 l.59-61 */
  | { effetActif: SourceDuFait; valeur: 1; duree: Exclude<DureeDuFait, { parRound: number }> }
  /** Le même, prolongé de `duree`. LDB 47 l.309 ; LRCC 23 l.107 */
  | { effetActif: SourceDuFait; valeur: 0; duree: { rounds: number } }
);

/** La Localisation qu'une Blessure critique frappe. */
export interface FaitDeLocalisation extends FaitSurUneCible {
  genre: 'localisation';
  /** La Localisation frappée. */
  valeur: HitLocation;
}

/** Le prix d'un négoce marchandé. */
export interface PrixDuNegoce {
  /** Le prix avant Marchandage. */
  de: Money;
  /** Le prix conclu. */
  vers: Money;
}

/** Un prix marchandé. */
export interface FaitDePrix extends FaitSurUneCible {
  genre: 'prix';
  /** Variation signée du prix, en points de pourcentage. */
  valeur: number;
  /** Le prix d'un achat ou d'une vente. */
  sens: SensDuPrix;
  /** Le prix avant Marchandage et le prix conclu ; absent quand le Marchandage ne porte sur aucun prix unique (le
   *  marchand). */
  prix?: PrixDuNegoce;
}

/** Ce qu'un fait a fait d'un objet : `usee` (un point perdu), `brisee` (inutilisable), `lachee` (tombée des mains),
 *  `bloquee` et `debloquee` (son mécanisme ne s'ouvre plus, ou de nouveau), `perdue` (pièce montée passée par-dessus bord), `intacte` (Incassable),
 *  `epargnee` (premier Dégât du jour ignoré, ADE II 21 l.347), `sauvee` (Sauvegarde Solide tenue sur son dé), `imperdable` (sauvée sans dé). */
export type IssueDObjet = 'usee' | 'brisee' | 'lachee' | 'perdue' | 'intacte' | 'epargnee' | 'sauvee' | 'imperdable' | 'bloquee' | 'debloquee';

/** L'objet tenu (arme, outil) d'un fait d'objet : son id stable et son libellé à la naissance du fait (`objetTenu`). */
export interface ObjetTenu {
  id: string;
  nom: PlayerText;
}

/** Les Qualités (`qualities.json`) qu'un héros découvre d'un objet. */
export type QualitesApprises = readonly [QualiteApprise, ...QualiteApprise[]];
type QualiteApprise = { id: string; arg?: string };

/** Les Qualités `apprises` d'un fait de connaissance, absentes sans aucune. */
export const quiSApprennent = (apprises: readonly QualiteApprise[]): { apprises?: QualitesApprises } => {
  const [premiere, ...autres] = apprises.map(({ id, arg }): QualiteApprise => (arg === undefined ? { id } : { id, arg }));
  return premiere ? { apprises: [premiere, ...autres] } : {};
};

/** Ce qu'un héros apprend d'un objet. ADE II 21 l.43-52 ; ACE 93 l.29-42 ; LDB 10 l.334 ; LDB 59 l.41 ;
 *  ADE3 22 l.13-33 ; AA 68 l.5 */
export type ConnaissanceDObjet =
  /** Objet identifié ; `magie` : `magicKnown` posé avec lui ; `apprises` : ses Particularités découvertes, quand d'autres ont pu échapper. */
  | { issue: 'identifiee'; valeur: 1; magie?: true; apprises?: QualitesApprises }
  /** L'objet reste non identifié, ses Particularités évidentes se reconnaissent. ADE II 21 l.49-52 */
  | { issue: 'reconnues'; valeur: 1; apprises: QualitesApprises }
  /** Fabrication de l'objet reconnue par l'Évaluation, `inconnu` quand il reste non identifié ; `estimation` en sous de cuivre, absente pour un objet sans prix de catalogue. */
  | { issue: 'evaluee'; valeur: 1; inconnu?: true; estimation?: { min: number; max: number } }
  /** `magicKnown` posé, l'objet reste non identifié ; `apprises` : ses règles spéciales découvertes. */
  | { issue: 'magique'; valeur: 1; apprises?: QualitesApprises }
  | { issue: 'sansAura'; valeur: 0 }
  /** Les Traits Dressé (`traits.json`) d'une bête. AA 68 l.5 */
  | { issue: 'dressageJuge'; valeur: 1; dressages: readonly { id: string }[] }
  /** La fabrication d'un objet au rayon et son Défaut (`qualities.json`), s'il en porte un. LDB 60 l.42 */
  | { issue: 'factureJugee'; valeur: 1; defauts: readonly { id: string }[] }
  /** `soupcons` : les Particularités (`qualities.json`) ajoutées à `suspectedQualities`. ADE II 21 l.50-52 */
  | { issue: 'meprise'; valeur: 0; soupcons?: readonly [{ id: string }, ...{ id: string }[]] }
  /** L'armure faite pour un autre qu'il a essayée. ADE3 22 l.13-33 */
  | { issue: EssaiDArmure; valeur: 0 };

/** Ce qu'un fait a fait d'une pièce d'armure à une Localisation, ou d'un objet tenu ; ou ce que sa cible en apprend.
 *  LDB 63 l.19, l.21, l.62 ; LDB 62 l.133, l.278 ; LDB 60 l.30, l.50 ; ADE II 21 l.45-52 ; ACE 93 l.29-42 ; LDB 10 l.334 ;
 *  LDB 59 l.41 */
export type FaitDObjet = FaitSurUneCible & { genre: 'objet' } & (
  /** `forme` : la silhouette du porteur, qui nomme sa Localisation. `valeur` −1 : un point d'arme ou de PA perdu, ou
   *  l'objet brisé ou perdu ; 0 sinon. */
  | { objet: { armure: HitLocation }; forme?: BodyShape; issue: 'usee' | 'brisee' | 'epargnee' | 'intacte'; valeur: -1 | 0 }
  | { objet: ObjetTenu; issue: IssueDObjet; valeur: -1 | 0 }
  /** La pièce d'uid `objet.uid` qu'un dé menace d'un PA perdu à `lieu`. ADE3 27 l.21 */
  | { objet: ObjetTenu & { uid: string }; lieu: HitLocation; issue: 'menacee'; valeur: 0 }
  /** L'objet remis en état chez un artisan ; `pa`, les points que sa cible lui a rendus elle-même. ADE3 24 l.11-24 ; CRB 031 l.17 */
  | { objet: ObjetTenu; issue: 'reparee'; valeur: 1; pa?: number }
  /** L'armure ajustée à la cible chez un artisan ; `pa`, les PA d'ouvrage que la cible a faits elle-même, `reste`, ceux qui
   *  restent à faire, et `pour`, le compagnon à qui elle l'ajuste. ADE3 22 l.27 */
  | { objet: ObjetTenu; issue: 'ajustee'; valeur: 1; pa?: number; reste?: number; pour?: PlayerText }
  /** Ce que la cible apprend de l'objet. */
  | ({ objet: ObjetTenu } & ConnaissanceDObjet));

/** Le fait d'objet `f` porte-t-il sur une pièce d'armure ? */
export const surUnePieceDArmure = (f: FaitDObjet): f is Extract<FaitDObjet, { objet: { armure: HitLocation } }> => 'armure' in f.objet;

/** Un bien d'un propriétaire, tel que le fait le nomme à sa naissance : un objet du catalogue ou de la campagne, un objet
 *  personnalisé, ou une Possession du registre (bête, serviteur, véhicule, navire). LDB 57 l.11, l.23, l.27 */
export type ObjetPossede = { trapping: string; nom: PlayerText } | { custom: PlayerText } | { possession: Designe };

/** Un bien entré dans les biens de la cible (+) ou sorti (−). LDB 57 l.9 ; LDB 59 l.54 */
export interface FaitDePossession extends FaitSurUneCible {
  genre: 'possession';
  objet: ObjetPossede;
  /** Le nombre d'unités entrées (+) ou sorties (−) ; jamais 0. */
  valeur: number;
  /** Le nombre d'unités du même objet que la cible détient après le fait (les vivres d'une cale). */
  total?: number;
}

/** Une affliction psychologique où la cible tombe (`valeur` 1) ou dont elle sort (`valeur` −1), ou le trauma qu'elle
 *  subit. LDB 21 l.9, l.95 */
export type FaitDePsychologie = FaitSurUneCible & { genre: 'psychologie' } & (
  /** Id de l'état psychologique. */
  | { id: string; valeur: 1 | -1 }
  | { trauma: 'cauchemars'; valeur: 1 }
);

/** Ce qu'une privation fait à sa cible : elle y tombe ou s'y aggrave (`valeur` 1), ou en sort (`valeur` −1). */
export type IssueDePrivation =
  /** Elle y tombe. */
  | { valeur: 1 }
  /** Elle s'y aggrave : ses Dégâts, que retire le fait de Blessures qui la suit. LDB 18 l.338, l.340 */
  | { valeur: 1; aggrave: true }
  /** Elle en sort. */
  | { valeur: -1 };

/** Une privation de nourriture (`faim`) ou d'eau (`soif`), une Exposition au froid ou à la chaleur, une privation d'air.
 *  LDB 18 l.324-344 ; CRB 037 l.57-59 */
export type FaitDePrivation = FaitSurUneCible & { genre: 'privation' } & (
  | ({
    besoin: 'faim' | 'soif';
    /** CRB 037 l.65-67 : le premier échec impose le Désavantage, le passage à zéro atteint le profil. */
    desavantage?: true;
    endurancePerdue?: number;
    joursAvantMort?: number;
  } & IssueDePrivation)
  /** `aggrave` : le second échec ; `heuresAvantMort` : ce qui reste avant la mort sans protection. LDB 18 l.328, l.332 ;
   *  CRB 037 l.57-59, l.63 */
  | ({ besoin: 'froid' | 'chaleur' } & ({ valeur: 1; aggrave?: true; desavantage?: true } | { valeur: 0; heuresAvantMort: number }))
  /** Privé d'air (`valeur` 1), le souffle qui reste en secondes, ou les Rounds avant la mort. LDB 18 l.342-344 */
  | ({ besoin: 'air' } & ({ valeur: 1 } | { valeur: 0; souffle: number } | { valeur: 0; roundsAvantMort: number })));

/** Une fiche de Traumatisme (`traumas.json`) posée, et ses unités (LDB 18 l.245, l.279). */
export interface FicheDeSequelle {
  fiche: string;
  unites: number;
}

/** La séquelle d'un critique sans fiche de Traumatisme, par son libellé en donnée : membre désactivé, plaie qui se
 *  rouvre (`criticals.json`). LDB 18 l.114, l.120, l.179 */
export interface MarqueDeCritique {
  marque: string;
}

/** Ce qui arrive à la convalescence d'une séquelle portée, en jours. */
export type EtapeDeConvalescence =
  /** LDB 18 l.229 ; `crb`, CRB 038 l.240 */
  | { etape: 'remission'; crb?: true }
  /** LDB 18 l.202 */
  | { etape: 'reduite' }
  /** LDB 18 l.220 */
  | { etape: 'raccourcie'; jours: number; reste: number }
  /** LDB 18 l.229 */
  | { etape: 'diagnostiquee'; reste: number }
  /** LDB 18 l.220 */
  | { etape: 'soinManque' };

/** Une pose : `fiches`, dans leur ordre, `valeur` leur nombre ; `cumul`, l'escalade : `nombre` unités de la fiche `de`
 *  atteintes. LDB 18 l.249, l.271, l.275 */
export interface PoseDeSequelle {
  fiches: readonly [FicheDeSequelle, ...FicheDeSequelle[]];
  valeur: number;
  cumul?: { nombre: number; de: string };
}

/** Les séquelles posées, guéries ou en convalescence, à une Localisation. LDB 18 l.190-283 */
export type FaitDeSequelle = FaitSurUneCible & {
  genre: 'sequelle';
  localisation: HitLocation;
  /** La silhouette de la cible, qui nomme sa Localisation. */
  forme?: BodyShape;
} & (
  | PoseDeSequelle
  | { fiches: readonly [FicheDeSequelle | MarqueDeCritique]; valeur: -1 }
  | { fiches: readonly [FicheDeSequelle | MarqueDeCritique]; valeur: 0; convalescence: EtapeDeConvalescence });

/** Ce qui arrive à une maladie portée ; `vers`, id de la maladie qui la remplace (`maladies.json`). */
export type IssueDeMaladie =
  /** LDB 20 l.10-14 */
  | { issue: 'contractee'; valeur: 1 }
  /** LDB 20 l.12-14 */
  | { issue: 'declaree'; valeur: 1 }
  /** LDB 20 l.170 ; CRB 039 l.181 */
  | { issue: 'perteLocalisee'; valeur: 1; echecs: number; localisation: HitLocation; perdue?: true }
  /** LDB 20 l.13 */
  | { issue: 'guerie'; valeur: -1 }
  /** CRB 039 l.67 */
  | { issue: 'resiste'; valeur: 1 }
  /** CRB 039 l.153 */
  | { issue: 'incisee'; valeur: -1; symptome: string }
  /** LDB 20 l.194 ; EDOC 052 l.73 */
  | { issue: 'aggravee' | 'muee'; valeur: 1; vers: string };

/** Une maladie et son issue. LDB 20 l.10-14 */
export type FaitDeMaladie = FaitSurUneCible & {
  genre: 'maladie';
  /** Id de la maladie (`maladies.json`). */
  id: string;
} & IssueDeMaladie;

/** Une mutation acquise. LDB 19 l.76 ; EDOC 103 l.15 */
export interface FaitDeMutation extends FaitSurUneCible {
  genre: 'mutation';
  /** Id de la mutation (`mutations.json`). */
  id: string;
  /** Les Localisations qu'elle a tirées (`localisationsDeLaMutation`). LDB 19 l.124, l.131 */
  lieux?: HitLocation[];
  forme?: BodyShape;
  valeur: 1;
  /** Durée d'une mutation temporaire (op `rollMutation` à durée). */
  duree?: DureeDuFait;
}

/** Le lien d'un cavalier à sa monture, posé (+1) ou défait (−1). LDB 14 l.177 ; AA 69 l.19 */
export interface FaitDeMonture extends FaitSurUneCible {
  genre: 'monture';
  /** La monture, son id de combattant et son nom à la naissance du fait. */
  monture: Designe;
  valeur: 1 | -1;
}

/** La Durée d'une maladie portée allongée (+) ou raccourcie (−) de `valeur` jours ; 0 : inchangée. EDOC 052 l.73 ;
 *  LDB 41 l.84 ; MSRC 10 l.91, l.141 ; LDB 20 l.194 */
export interface FaitDeDureeDeMaladie extends FaitSurUneCible {
  genre: 'dureeDeMaladie';
  /** Id de la maladie (`maladies.json`). */
  id: string;
  valeur: number;
}

/** L'Aide Médicale qu'attendaient les séquelles de la cible. LDB 18 l.303-309 ; AA 46 l.57, l.59 */
export interface FaitDAideMedicale extends FaitSurUneCible {
  genre: 'aideMedicale';
  valeur: 1;
}

/** Un Test de Résistance à l'alcool raté au cœur 4e (+1), un Ivre sans échec compté (0), ou le dessoûlage (−1), l'ivresse
 *  dissipée au bout de `duree`. LDB 09 l.473, l.483 ; CRB 028 l.212 ; CRB 031 l.89, l.98 */
export type FaitDIvresse = FaitSurUneCible & { genre: 'ivresse' } & (
  | {
    valeur: 1;
    /** Les Tests ratés après le fait. */
    total: number;
    /** Le malus d'ivresse de chaque Caractéristique après le fait. */
    malus: Partial<Record<CharKey, number>>;
    /** Id de la rangée du Tableau d'Ivresse tirée au seuil (`drunkenness.json`). */
    ivre?: string;
  }
  | {
    valeur: 0;
    /** Id de la rangée du Tableau d'Ivresse tirée (`drunkenness.json`). */
    ivre: string;
  }
  | { valeur: -1; duree: { minutes: number } });

/** Une chute de `valeur` mètres, lue sur la table de hauteur `table` quand elle en vient. LDB 15 l.80 ; MDG 70 l.33 */
export interface FaitDeChute extends FaitSurUneCible {
  genre: 'chute';
  /** Mètres. */
  valeur: number;
  /** La table de hauteur de chute (`tables-de-coque.json › tablesDeChute`). */
  table?: { id: string };
}

/** Un ouvrage qui fait un objet du catalogue (`ouvrage`) ou mène un travail (`activite`) : le plan d'une invention achevé
 *  (`valeur` 1, `bonus` de DR à sa Construction) ou manqué (−1), l'Artisanat installé, `dr` à atteindre au Test étendu de son
 *  `metier`, ou perdu avant d'être achevé (−1), le travail commencé, l'un ou l'autre abandonné (−1) ; `pose`, la Qualité qu'il pose sur l'objet. CRB 048 l.163-169 ;
 *  DPG 33 l.7 ; LDB 23 l.74 ; LSS 42 l.15-106 ; CRB 021 l.149 */
export type FaitDOuvrage = FaitSurUneCible & { genre: 'ouvrage' } & (
  | { ouvrage: Partial<ObjetOuvre> & Pick<ObjetOuvre, 'id'> & { pose?: RefDesignee } } & ({ etape: 'planifie'; valeur: 1; bonus: number } | { etape: 'planifie'; valeur: -1 } | { etape: 'engage'; valeur: 1; dr: number; metier: RefDesignee } | { etape: 'abandonne' | 'perdu'; valeur: -1 })
  | { activite: { id: string } } & ({ etape: 'commence'; valeur: 1; dr: number } | { etape: 'abandonne'; valeur: -1 })
);

/** Un dépôt de `montant` sous de cuivre posé (`valeur` 1), retiré (0) ou perdu (−1) ; un placement porte son `indice`
 *  d'intérêts, une planque dessinée sur une carte sa `decouverte`, le seuil où elle est trouvée. LDB 23 l.162-170 ;
 *  CRB 048 l.59, l.64 ; ACE 93 l.45-65 ; MDG 80 l.29 */
export type FaitDeDepot = FaitSurUneCible & { genre: 'depot'; montant: number; valeur: 1 | 0 | -1 }
  & ({ depot: 'investir'; indice: number } | { depot: 'planque'; decouverte?: number } | { depot: Exclude<GenreDeDepot, 'investir' | 'planque'> });

/** Le budget d'Activités de la période changé de `valeur`, signée. LDB 22 l.52 ; LDB 23 l.52-54 ; CRB 048 l.35 */
export interface FaitDActivites extends FaitSurUneCible {
  genre: 'activites';
  valeur: number;
}

/** Les Dégâts de la cible, que `pretre` reçoit à sa place. LDB 43 l.107 ; CRB 067 l.288 */
export interface FaitDeMartyr extends FaitSurUneCible {
  genre: 'martyr';
  pretre: PlayerText;
  valeur: 0;
}

/** Un fait que le journal dit par une phrase (`redigerLEntree`). */
export type FaitAvecLigne = FaitDeBlessures | FaitDAvantage | FaitDEtat | FaitDeCorruption | FaitDArgent | FaitDeStanding | FaitDeNiveauDeCarriere
  | FaitDeTrainDeVie | FaitDeGages | FaitDuPret | FaitDeLogement | FaitDeMort | FaitDeMortSuspendue | FaitDePresence | FaitDeReserve | FaitDePeche | FaitDeTeinte | FaitDePossession | FaitDePx | FaitDEffet | FaitDOuvrage | FaitDeDepot | FaitDePsychologie
  | FaitDeSequelle | FaitDePrivation | FaitDeMaladie | FaitDeMutation | FaitDeMonture | FaitDeDureeDeMaladie | FaitDAideMedicale | FaitDIvresse | FaitDObjet
  | FaitDeJauge | FaitDEquipage | FaitDeChargement | FaitDAmelioration | FaitDeDesignation | FaitDeChute | FaitDeMartyr | FaitDAcquis | FaitDActivites;

/** Un fait appliqué par le moteur, qu'il se dise au journal ou se lise en données seulement. */
export type FaitApplique = FaitAvecLigne | FaitDeLocalisation | FaitDePrix;

/** Un bien entré ou sorti : un objet ou de l'argent. */
export const estUnBien = (f: FaitApplique): f is FaitDePossession | FaitDArgent => f.genre === 'possession' || f.genre === 'argent';

/** Un bien entré : un objet reçu ou de l'argent gagné. */
export const estUnGain = (f: FaitApplique): f is FaitDePossession | FaitDArgent => estUnBien(f) && f.valeur > 0;

/** Les biens entrés de `faits` (`estUnGain`), sommés par cible et par objet, dans l'ordre où chacun est entré d'abord. */
export function gainsSommes(faits: readonly FaitApplique[]): (FaitDePossession | FaitDArgent)[] {
  const sommes = new Map<string, FaitDePossession | FaitDArgent>();
  for (const f of faits.filter(estUnGain)) {
    const cle = JSON.stringify([f.cible, f.genre === 'possession' ? f.objet : null]);
    sommes.set(cle, { ...f, valeur: f.valeur + (sommes.get(cle)?.valeur ?? 0) });
  }
  return [...sommes.values()];
}

/** Le fait d'objet `issue` sur la pièce d'armure à la Localisation `objet.armure` de `cible`, ou sur son objet tenu
 *  `objet`, à qui elle a rendu `pa` points ; une pièce d'armure ne se lâche pas. */
export function faitDObjet(cible: Pick<Combatant, 'id' | 'camp' | 'bodyShape'>, objet: { armure: HitLocation }, issue: 'usee' | 'brisee' | 'epargnee' | 'intacte'): FaitDObjet;
export function faitDObjet(cible: Pick<Combatant, 'id' | 'camp' | 'bodyShape'>, objet: ObjetTenu, issue: IssueDObjet): FaitDObjet;
export function faitDObjet(cible: Pick<Combatant, 'id' | 'camp' | 'bodyShape'>, objet: ObjetTenu, issue: 'reparee', pa?: number): FaitDObjet;
export function faitDObjet(cible: Pick<Combatant, 'id' | 'camp' | 'bodyShape'>, objet: ObjetTenu, issue: 'ajustee', pa?: number, suite?: { reste?: number; pour?: PlayerText }): FaitDObjet;
export function faitDObjet(cible: Pick<Combatant, 'id' | 'camp' | 'bodyShape'>, objet: { armure: HitLocation } | ObjetTenu, issue: IssueDObjet | 'reparee' | 'ajustee', pa?: number, suite: { reste?: number; pour?: PlayerText } = {}): FaitDObjet {
  const forme = 'armure' in objet && cible.bodyShape ? { forme: cible.bodyShape } : {};
  const valeur = issue === 'reparee' || issue === 'ajustee' ? 1 : issue === 'usee' || issue === 'brisee' || issue === 'perdue' ? -1 : 0;
  return { genre: 'objet', cible: cible.id, camp: campOf(cible), objet, ...forme, valeur, issue, ...(pa === undefined ? {} : { pa }), ...suite } as FaitDObjet;
}

/** Le fait de la pièce d'armure `objet` de `cible` qu'un dé menace à `lieu`. ADE3 27 l.21 */
export const faitDePieceMenacee = (cible: Pick<Combatant, 'id' | 'camp'>, objet: ObjetTenu & { uid: string }, lieu: HitLocation): FaitDObjet =>
  ({ genre: 'objet', cible: cible.id, camp: campOf(cible), objet, lieu, issue: 'menacee', valeur: 0 });

/** Le fait d'objet de ce que `cible` apprend de `objet`. */
export const faitDeConnaissance = (cible: Pick<Combatant, 'id' | 'camp'>, objet: ObjetTenu, appris: ConnaissanceDObjet): FaitDObjet =>
  ({ genre: 'objet', cible: cible.id, camp: campOf(cible), objet, ...appris });

/** Le fait de prix de `valeur` points de pourcentage (signée) dans le sens `sens`, marchandé par `cible`, du `prix`
 *  avant Marchandage au prix conclu s'il en porte un. */
export const faitDePrix = (cible: Pick<Combatant, 'id' | 'camp'>, valeur: number, sens: SensDuPrix, prix?: FaitDePrix['prix']): FaitDePrix =>
  ({ genre: 'prix', cible: cible.id, camp: campOf(cible), valeur, sens, ...(prix ? { prix } : {}) });

/** Le fait de possession de `valeur` unités (signée) du bien `objet` sur `cible`, qui en détient `total` après lui quand
 *  le fait le dit. */
export const faitDePossession = (cible: Pick<Combatant, 'id' | 'camp'>, objet: ObjetPossede, valeur: number, total?: number): FaitDePossession =>
  ({ genre: 'possession', cible: cible.id, camp: campOf(cible), objet, valeur, ...(total !== undefined ? { total } : {}) });

/** Le bien qu'est l'instance `it` : son trapping, sa spécialisation dite, ou son profil personnalisé, par son libellé à la
 *  naissance du fait. */
export const objetPossede = (it: Pick<ItemInstance, 'trappingId' | 'label' | 'spec' | 'nomTu'>, cat: Catalogue = catalogueDuProcessus()): ObjetPossede =>
  (it.trappingId && it.nomTu === undefined
    ? { trapping: it.trappingId, nom: it.spec ? refLabel('trappings', { id: it.trappingId, spec: it.spec }, it.label, cat) : dataLabel(it.label) }
    : { custom: dataLabel(it.label) });

/** Les faits `possession` des mouvements `biens` de `cible`, sous `source` : un par bien, son trapping et sa spécialisation, sinon son libellé, ses unités signées sommées. */
export function faitsParBien(cible: Combatant, biens: readonly { it: ItemInstance; n: number }[], source: SourceDuFait | undefined, cat: Catalogue): EntreeDuJournal[] {
  const parBien = new Map<string, { it: ItemInstance; n: number }>();
  for (const { it, n } of biens) {
    const cle = it.trappingId ? refKey(it.trappingId, it.spec) : it.label;
    parBien.set(cle, { it: parBien.get(cle)?.it ?? it, n: (parBien.get(cle)?.n ?? 0) + n });
  }
  return [...parBien.values()].map(({ it, n }) => entreeDeFait(cible, faitDePossession(cible, objetPossede(it, cat), n), source));
}

/** Le fait d'argent de `valeur` sous de cuivre (signée) sur `cible`. */
export const faitDArgent = (cible: Pick<Combatant, 'id' | 'camp'>, valeur: number): FaitDArgent =>
  ({ genre: 'argent', cible: cible.id, camp: campOf(cible), valeur });

/** Le fait de `valeur` PX (signée) reçus par `cible`. */
export const faitDePx = (cible: Pick<Combatant, 'id' | 'camp'>, valeur: number): FaitDePx => ({ genre: 'px', cible: cible.id, camp: campOf(cible), valeur });

/** Le fait de la progression `acquis` acquise par `cible`, hors de sa carrière quand `horsCarriere`. */
export const faitDAcquis = (cible: Pick<Combatant, 'id' | 'camp'>, acquis: Acquis, horsCarriere: boolean): FaitDAcquis =>
  ({ genre: 'acquis', cible: cible.id, camp: campOf(cible), valeur: 1, acquis, ...(horsCarriere ? { horsCarriere: true } : {}) });

/** Le fait de la chute de `metres` de `cible`, depuis la table de hauteur `table` quand elle en vient. */
export const faitDeChute = (cible: Pick<Combatant, 'id' | 'camp'>, metres: number, table?: { id: string }): FaitDeChute =>
  ({ genre: 'chute', cible: cible.id, camp: campOf(cible), valeur: metres, ...(table ? { table } : {}) });

/** Le fait des Dégâts de `cible` que `pretre` reçoit à sa place. */
export const faitDeMartyr = (cible: Pick<Combatant, 'id' | 'camp'>, pretre: Combatant): FaitDeMartyr =>
  ({ genre: 'martyr', cible: cible.id, camp: campOf(cible), pretre: nomDe(pretre), valeur: 0 });

/** Le fait de gages de `cible` : `valeur` sous de cuivre payés, ou son départ `depart`. */
export const faitDeGages = (cible: Pick<Combatant, 'id' | 'camp'>, valeur: number, depart?: CauseDuDepart): FaitDeGages =>
  ({ genre: 'gages', cible: cible.id, camp: campOf(cible), valeur, ...(depart ? { depart } : {}) });

/** Le fait du prêt de `cible`. */
export const faitDuPret = (cible: Pick<Combatant, 'id' | 'camp'>, pret: Pick<FaitDuPret, 'geste' | 'valeur' | 'creancier' | 'reste' | 'impayes'>): FaitDuPret =>
  ({ genre: 'pret', cible: cible.id, camp: campOf(cible), ...pret });

/** Le fait de jauge `jauge` de `cible` : `valeur` (signée, jamais 0) jusqu'à `total`, sous le `facteur` qui a joué et
 *  vers la `bande` atteinte. */
export const faitDeJauge = (cible: Pick<Combatant, 'id' | 'camp'>, jauge: FaitDeJauge['jauge'], valeur: number, total: number, detail: Pick<FaitDeJauge, 'facteur' | 'bande'> = {}): FaitDeJauge =>
  ({ genre: 'jauge', cible: cible.id, camp: campOf(cible), jauge, valeur, total, ...detail });

/** Le fait d'équipage de `cible` (la coque) pour la `raison` : `valeur` marins entrés (+) ou sortis (−), l'`effectif`
 *  à bord et `nominal` après le fait, le `role` visé et la `solde` hebdomadaire quand le fait les dit. */
export const faitDEquipage = (cible: Pick<Combatant, 'id' | 'camp'>, raison: RaisonDEquipage, valeur: number, effectif: number, nominal: number, detail: Pick<FaitDEquipage, 'role' | 'solde' | 'jusqua'> = {}): FaitDEquipage =>
  ({ genre: 'equipage', cible: cible.id, camp: campOf(cible), raison, valeur, effectif, nominal, ...detail });

/** Le fait de chargement `contenu` de `cible` : `valeur` (signée, jamais 0) jusqu'à `total`, sur la cargaison `objet` et
 *  la Possession `porteur` quand le fait les dit. */
export const faitDeChargement = (cible: Pick<Combatant, 'id' | 'camp'>, contenu: FaitDeChargement['contenu'], valeur: number, total: number, detail: Pick<FaitDeChargement, 'objet' | 'porteur'> = {}): FaitDeChargement =>
  ({ genre: 'chargement', cible: cible.id, camp: campOf(cible), contenu, ...detail, valeur, total });

/** Le fait de l'Amélioration `amelioration` (`navalTraits`) installée sur `cible` (la coque), en `valeur` unités. */
export const faitDAmelioration = (cible: Pick<Combatant, 'id' | 'camp'>, amelioration: Designe, valeur: number): FaitDAmelioration =>
  ({ genre: 'amelioration', cible: cible.id, camp: campOf(cible), amelioration, valeur });

/** Le fait de logement de `cible` pour la prise `prise` : `valeur` sous de cuivre (négative) payés, ou son départ impayé. */
export const faitDeLogement = (cible: Pick<Combatant, 'id' | 'camp'>, prise: FaitDeLogement['prise'], valeur: number, depart?: true): FaitDeLogement =>
  ({ genre: 'logement', cible: cible.id, camp: campOf(cible), valeur, prise, ...(depart ? { depart } : {}) });

/** Le fait de privation `issue` de `cible` pour le besoin `besoin`. */
export const faitDePrivation = (cible: Pick<Combatant, 'id' | 'camp'>, besoin: 'faim' | 'soif', issue: IssueDePrivation): Extract<FaitDePrivation, { besoin: 'faim' | 'soif' }> =>
  ({ genre: 'privation', cible: cible.id, camp: campOf(cible), besoin, ...issue });

/** La nature d'un effet dont la source n'a pas de libellé, dite par `nomDeSource`. */
export type NatureDEffet = 'effet' | 'metamorphose' | 'mutation' | 'contrecoup' | 'lumiere' | 'sequelle';

/** Le nom de la SOURCE d'un lot d'ops (`ActiveEffect.label`, journal) : son libellé, sinon la NATURE de
 *  l'effet posé — la taverne, le navire, les postes de voyage, l'entretien et les déclencheurs posent un
 *  `OpsCtx` sans libellé (#1906). Jamais « sort » pour une source qui n'en est pas un. */
export function nomDeSource(ctx: { label?: string } | undefined, nature: NatureDEffet = 'effet'): string {
  return ctx?.label ?? t(`op.nature.${nature}`);
}

/** Le résultat d'une application : ses entrées du journal, faits et lignes, dans leur ordre. */
export type Applique = EntreeDuJournal[];

/** Ce qui applique le lot d'ops de `ctx` : son entité source et son libellé, l'un ou l'autre, `undefined` sans l'un ni l'autre. */
export function sourceDuLot(ctx: { source?: EffectSource; label: string }): SourceDuFait;
export function sourceDuLot(ctx: { source?: EffectSource; label?: string }): SourceDuFait | undefined;
export function sourceDuLot(ctx: { source?: EffectSource; label?: string }): SourceDuFait | undefined {
  const libelle = ctx.label !== undefined ? { libelle: dataLabel(ctx.label) } : undefined;
  return ctx.source ? { entite: structuredClone(ctx.source), ...libelle } : libelle; // #2097
}

/** L'entrée du fait `f` sur `cible`, nommée comme le groupe la connaît (`nomDe`) ; `source`, ce qui applique son lot. */
export const entreeDeFait = (cible: Pick<Combatant, 'id' | 'label'>, f: FaitApplique, source?: SourceDuFait): EntreeDuJournal =>
  ({ sorte: 'fait', fait: f, nom: nomDe(cible), ...(source !== undefined ? { source } : {}) });

/** L'entrée de `c` dans la rencontre ouverte, pour `raison`, par `source` : le sort, le navire ou l'assaillant qui l'y met. */
export const entreeEnPresence = (c: Combatant, raison: RaisonDeLEntree, source?: SourceDuFait): EntreeDuJournal =>
  entreeDeFait(c, { genre: 'presence', cible: c.id, camp: campOf(c), raison, valeur: 1 }, source);

/** Les faits de l'application `a`, dans leur ordre. */
export const faitsDe = (a: readonly EntreeDuJournal[]): FaitApplique[] => a.flatMap((e) => (e.sorte === 'fait' ? [e.fait] : []));
