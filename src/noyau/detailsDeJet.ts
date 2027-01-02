/** Un jet en vue et ses conséquences, en données. */
import { type IssuesDuJet } from '../data/schemas/catalogue/enjeux';
import { type MarchandageEnVue } from './marchandageEnVue';
import { type GenreDeDepot } from '../engine/apprentissage';
import type { FlowKey } from './flowVerbs';
import { type RollBreakdown } from '../engine/modeDeCombat';
import type {
  BodyShape,
  CauseDuDeces,
  CharKey,
  ConditionId,
  Difficulty,
  HitLocation,
  LigneDeDR,
  LigneDeSource,
  ModLine,
} from '../engine/types';
import type { Status } from '../engine/money';
import type { UniteDElan } from '../engine/elan';
import { type VerdictDuJet } from '../engine/paliersDeTest';
import type { TestJete } from './bus';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { SequencePotOutcome } from '../engine/sequenceVocab';
import type { Designe, RecapTone, SourceDuFait } from '../engine/journal';
import {
  type ChampDeReserve,
  type ConnaissanceDObjet,
  type DureeDuFait,
  type FaitApplique,
  type FaitDeChargement,
  type FaitDAcquis,
  type FaitDeDesignation,
  type FaitDeJauge,
  type FaitDeNiveauDeCarriere,
  type IssueDeMaladie,
  type IssueDObjet,
  type QualitesApprises,
  type MitigationDesBlessures,
  type ObjetTenu,
  type OpAppliquee,
  type PrixDuNegoce,
  type RaisonDEquipage,
  type FaitDeChute,
  type FaitDeMartyr,
  type EtapeDeConvalescence,
  type FaitDuPret,
} from '../engine/faits';
import type { SensDuPrix } from '../engine/bargain';
import { type CodexTarget } from '../engine/ruleRefs';
import type { RaisonDeLEntree, RaisonDuRetrait } from '../engine/raisonsDePresence';
import { type SeuilDeSauvegarde } from '../engine/traits/dispatch';
import { type DiceSpec } from '../engine/dice';

export interface DeDuTest {
  d100: number;
  /** Le dé écarté d'un Test jeté deux fois (`CibleMesuree.deEcarte`). VDM 45 l.187 */
  ecarte?: number;
  dr: number | null;
  reussi: boolean;
  verdict: VerdictDuJet;
  /** Le palier Stupéfiant du Tableau des Résultats (`palierDuJet`), publié avec le DR d'un Test. LDB 12 l.104-114, l.127 */
  stupefiant?: true;
  forcee?: true;
  /** Réussi sans que le dé compte (`TestResult.sansDe`). */
  sansDe?: true;
  /** Le jet est critique : une Incantation Critique (`incantationCritique`) ou une Focalisation critique
   *  (`TablesDuJeu.critiques`). LDB 46 l.26-32, l.139 */
  critique?: true;
}

export type ReferenceDeJet =
  | ({ genre: 'competence' } & RefDesignee)
  | { genre: 'caracteristique'; id: CharKey }
  | { genre: 'table'; id: string }
  | { genre: 'puissance' };

/** Le sort qu'un Test d'incantation lance (#4830) : le contexte de sa ligne, la `reference` restant la Compétence testée. */
export type ReferenceDeSort = { genre: 'sort'; id: string };

export type EtatDeLigneDeJet = 'aJouer' | 'masque' | 'revele';

export interface CompositionDeJet {
  base: number | null;
  difficulty?: Difficulty;
  difficultyCombined?: number;
  difficultyParts?: ModLine[];
  clamped?: number;
}

/** Ce qui motive un Test : l'activité du voyage ou le rôle tenu à bord, `essentiel` à son Test d'équipage. MDG 72 l.9-15 */
export interface PosteDeLigne { nom: string; essentiel?: true; enjeux?: Readonly<IssuesDuJet> }

/** Ce que mesure un dé nu : l'unité de son total, ou le seuil auquel il se confronte. */
export interface MesureDUnDe { unite?: string; seuil?: SeuilDeSauvegarde }

type DonneesDeLigne =
  | { genre: 'test'; qui: string | null; poste?: PosteDeLigne; test: string; cible: number | null; jet: DeDuTest | null; sort?: ReferenceDeSort; mods?: ModLine[]; modsDR?: LigneDeDR[]; composition?: CompositionDeJet; seuil?: RollBreakdown['seuil']; /** Les sources d'Avantage et de Désavantage que porte la cible. CRB 024 l.50-54 */ sources?: readonly LigneDeSource[] }
  | { genre: 'table'; qui: string | null; table: string; jet: { d100: number; effectif: number; /** Ce que dit la rangée, ou la fiche de Codex qui porte sa prose (`ditDeLaRangee`). */ ligne: string | CodexTarget; issueDuPot?: SequencePotOutcome } | null }
  | ({ genre: 'de'; qui: string | null; de: string; des?: DiceSpec; jet: { naturel: number; total: number } | null } & MesureDUnDe);

/**
 * Le détail d'une conséquence de genre `blessures`.
 */
export interface DetailDeBlessures {
  /** Atténuation d'une perte hors coup d'arme : `sans`, ou ce que la perte a déduit (`pa`, `be`). */
  mitigation?: MitigationDesBlessures;
  /** Regagnées par drain. */
  vol?: true;
}

/**
 * Le détail d'une conséquence de genre `avantage`.
 */
export interface DetailDAvantage {
  /** Avantage après le fait. */
  total: number;
  /** L'unité de l'élan : `avantage` au cœur 4e, `momentum` au cœur 5e. */
  unite: UniteDElan;
  /** Porté à `total` plutôt qu'incrémenté. */
  complete?: true;
}

/**
 * Le détail d'une conséquence de genre `etat`.
 */
export interface DetailDEtat {
  /** Id de l'État. */
  id: ConditionId;
  /** Durée de la pose : `rounds`, `minutes`, ou annonce `parRound` (pions par Round) ; d'un État porté, celle de son porteur. */
  duree?: DureeDuFait;
  /** État porté par un effet ; `src` : ce qui le porte. */
  porte?: { src?: CodexTarget };
  /** Retiré par l'acte de soin qui lève son verrou. */
  verrouLeve?: true;
  /** Tout l'État retiré. */
  tous?: true;
}

/**
 * Le détail d'une conséquence de genre `corruption`.
 */
export interface DetailDeCorruption {
  /** Corruption après le fait ; absent d'un gain écarté. */
  total?: number;
  /** Ce qui a écarté le gain : `protection`. */
  contre?: 'protection';
}

/**
 * Le détail d'une conséquence de genre `reserve` : la réserve de Points, par le champ qu'elle écrit.
 */
export interface DetailDeReserve {
  /** Le champ écrit : `fate`, `fortune`, `resolve`, `resilience` ou `fortuneDeBase`. CRB 116 l.35 */
  champ: ChampDeReserve;
  /** Le champ après le fait. */
  total: number;
  /** Durée d'un octroi temporaire. */
  duree?: DureeDuFait;
}

/**
 * Le détail d'une conséquence de genre `teinte`.
 */
export interface DetailDeTeinte {
  /** La couleur prise, au nuancier. */
  couleur: { id: string };
}

/**
 * Le détail d'une conséquence de genre `peche`.
 */
export interface DetailDePeche {
  /** Péché après le fait. */
  total: number;
}

/**
 * Le détail d'une conséquence de genre `argent` : la part de la bourse perdue, quand la perte en est une part.
 */
export interface DetailDArgent {
  /** La part perdue, en pourcentage (LDB 22 l.36). */
  pct?: number;
}

/**
 * Le détail d'une conséquence de genre `prix`.
 */
export interface DetailDePrix {
  /** Le prix d'un `achat` ou d'une `vente`. */
  sens: SensDuPrix;
  /** Le prix avant Marchandage et le prix conclu ; absent d'un Marchandage sans prix unique (le marchand). */
  prix?: PrixDuNegoce;
}

/**
 * Le détail d'une conséquence de genre `objet`.
 */
export interface DetailDObjet {
  /** L'objet : `armure` (la Localisation qu'elle protège), ou l'objet tenu (son `id` stable et son `nom` à la naissance du
   *  fait). */
  objet: { armure: HitLocation } | { id: string; nom: string };
  /** La silhouette du porteur de la pièce d'armure, qui nomme sa Localisation. */
  forme?: BodyShape;
  /** `menacee` : la Localisation où la pièce risque de perdre un PA. ADE3 27 l.21 */
  lieu?: HitLocation;
  /** Ce que la conséquence en fait : `usee`, `brisee`, `lachee`, `perdue` (pièce montée passée par-dessus bord), `intacte` (Incassable), `sauvee`
   *  (Sauvegarde Solide tenue sur son dé), `imperdable` (sauvée sans dé), `menacee` (un dé va dire si elle s'use), `bloquee` ou
   *  `debloquee` (son mécanisme), `reparee` (objet tenu remis en état) ou `ajustee` (l'armure à son porteur) ; ou ce que la cible en apprend (`ConnaissanceDObjet`). */
  issue: IssueDObjet | 'menacee' | 'reparee' | 'ajustee' | ConnaissanceDObjet['issue'];
  /** `identifiee` : la magie de l'objet connue avec lui. */
  magie?: true;
  /** `evaluee` : l'estimation en sous de cuivre, absente pour un objet sans prix de catalogue. LDB 59 l.41 */
  estimation?: { min: number; max: number };
  /** `meprise` : les Particularités soupçonnées à tort. ADE II 21 l.51-52 */
  soupcons?: readonly { id: string }[];
  /** `identifiee`, `reconnues`, `magique` : les Qualités découvertes. ADE II 21 l.47-52 ; LDB 10 l.334 */
  apprises?: QualitesApprises;
  /** `evaluee` : l'objet reste non identifié. LDB 59 l.41 */
  inconnu?: true;
}

/**
 * Le détail d'une conséquence de genre `effet`.
 */
export type DetailDEffet =
  /** Une op appliquée : montants résolus, sans durée ni échelle de DR. */
  | {
    /** L'op appliquée. */
    op: OpAppliquee;
    /** Durée de la pose, quand elle est bornée. */
    duree?: DureeDuFait;
    /** L'arme que l'op vise : celle qu'elle enchante, ou celle qu'elle invoque. */
    arme?: ObjetTenu;
    /** Le lieu que l'op vise : son id et son nom à la naissance du fait (le port d'une commission). */
    lieu?: Designe;
    /** L'individu envers qui le Trait psychologique accordé est tenu. ADE II 31 l.5, ADE II 32 l.5 ; VDM 63 l.78 */
    envers?: Designe;
  }
  /** Un effet actif posé hors de toute op (valeur 1, `duree`), qui prend fin (−1) ou est prolongé (0, `duree`).
   *  LDB 17 l.59-61 ; LDB 47 l.309 */
  | {
    /** L'effet, nommé comme sa pastille : son libellé et l'entité qui l'a posé. */
    effetActif: SourceDuFait;
    /** La durée de la pose, ou de la prolongation. */
    duree?: Exclude<DureeDuFait, { parRound: number }>;
  };

/**
 * Le détail d'une conséquence de genre `possession`.
 */
export interface DetailDePossession {
  /** Le bien entré ou sorti : `trapping` (son id au catalogue), `custom` (le nom de son profil personnalisé), ou
   *  `possession` (l'uid de la Possession du registre). */
  objet: { trapping: string } | { custom: string } | { possession: { id: string } };
  /** Les unités du même objet que la cible détient après le fait, quand le fait les dit (vivres d'une cale). */
  total?: number;
}

/**
 * Le détail d'une conséquence de genre `standing`.
 */
export interface DetailDeStanding {
  /** Le Statut perçu après le fait. */
  statut: Status;
  /** `revenus` : les Revenus ont rétabli le Standing ; `chargesDuPouvoir` : les devoirs du rang négligés l'ont coûté. */
  raison?: 'revenus' | 'chargesDuPouvoir';
}

/**
 * Le détail d'une conséquence de genre `gages`.
 */
export interface DetailDeGages {
  /** Présent si le membre part : `impaye`, `escroc` ou, attaché à sa région, au `voyage` de sa compagnie. */
  depart?: 'impaye' | 'escroc' | 'voyage';
}

/**
 * Le détail d'une conséquence de genre `pret`. ADE3 07 l.13-29
 */
export interface DetailDePret {
  /** Le geste du prêt : l'emprunt, le remboursement, l'intérêt payé, manqué, ou majoré. */
  geste: FaitDuPret['geste'];
  creancier: string;
  /** Ce qui reste dû, après un remboursement. */
  reste?: number;
  /** Les intérêts impayés, après un intérêt manqué. */
  impayes?: number;
}

/**
 * Le détail d'une conséquence de genre `logement`.
 */
export interface DetailDeLogement {
  /** Ce que la note paie : `couchage` ou `pitance`. */
  prise: 'couchage' | 'pitance';
  /** Présent si le membre part impayé. */
  depart?: true;
}

/**
 * Le détail d'une conséquence de genre `psychologie`.
 */
export type DetailDePsychologie =
  /** L'identifiant de l'état psychologique. */
  | { id: string }
  /** Le trauma subi. LDB 21 l.95 */
  | { trauma: 'cauchemars' };

/**
 * Le détail d'une conséquence de genre `privation`.
 */
export interface DetailDePrivation {
  /** Ce qui manque : `faim`, `soif`, l'abri du `froid` ou de la `chaleur`, ou l'`air`. */
  besoin: 'faim' | 'soif' | 'froid' | 'chaleur' | 'air';
  /** Une aggravation, dont la conséquence de genre `blessures` qui la suit dit les Blessures retirées. */
  aggrave?: true;
  /** Le souffle qui reste, en secondes. LDB 18 l.344 */
  souffle?: number;
  /** Les Rounds avant la mort par suffocation. LDB 18 l.344 */
  roundsAvantMort?: number;
}

/**
 * Le détail d'une conséquence de genre `sequelle`. LDB 18 l.190-283
 */
export interface DetailDeSequelle {
  /** Les fiches de Traumatisme posées, guéries ou en convalescence, dans leur ordre, et leurs unités ; `marque` : le libellé
   *  d'une séquelle de critique sans fiche. */
  fiches: readonly ({ fiche: string; unites: number } | { marque: string })[];
  /** La Localisation de la séquelle. */
  localisation: HitLocation;
  /** La silhouette du porteur, qui nomme la Localisation. */
  forme?: BodyShape;
  /** L'escalade qui la pose : `nombre` unités de la fiche `de` atteintes. */
  cumul?: { nombre: number; de: string };
  /** L'étape de sa convalescence, `jours` ôtés et `reste` à courir. LDB 18 l.202, l.220, l.229 */
  convalescence?: { etape: EtapeDeConvalescence['etape']; jours?: number; reste?: number; crb?: true };
}

/**
 * Le détail d'une conséquence de genre `maladie` ou `dureeDeMaladie`. LDB 20 l.10-14 ; EDOC 052 l.73
 */
export interface DetailDeMaladie {
  /** L'id de la maladie (`maladies.json`). */
  id: string;
  /** Genre `maladie` : ce qui lui arrive, `contractee`, `declaree`, `gangrene`, `guerie`, `aggravee` ou `muee`. LDB 20 l.10-14 */
  issue?: IssueDeMaladie['issue'];
  /** Les échecs cumulés d'une Gangrène. LDB 20 l.170 */
  echecs?: number;
  /** La Localisation perdue à la Gangrène. LDB 20 l.170 */
  perdue?: true;
  /** L'id de la maladie qui la remplace, aggravée ou muée (`maladies.json`). LDB 20 l.194 ; EDOC 052 l.73 */
  vers?: string;
}

/**
 * Le détail d'une conséquence de genre `mutation`. LDB 19 l.76 ; EDOC 103 l.15
 */
export interface DetailDeMutation {
  /** L'id de la mutation (`mutations.json`). */
  id: string;
  /** La durée d'une mutation temporaire. */
  duree?: DureeDuFait;
}

/**
 * Le détail d'une conséquence de genre `monture`. LDB 14 l.177 ; AA 69 l.19
 */
export interface DetailDeMonture {
  /** La monture : son id de combattant et son nom à la naissance du fait. */
  monture: Designe;
}

/**
 * Le détail d'une conséquence de genre `ivresse` : un Test de Résistance à l'alcool raté (`total`), la rangée du Tableau
 * d'Ivresse tirée (`ivre`), ou le délai du dessoûlage (`duree`). LDB 09 l.473, l.483 ; CRB 028 l.212
 */
export interface DetailDIvresse {
  /** Les Tests de Résistance à l'alcool ratés après le fait. */
  total?: number;
  /** L'id de la rangée du Tableau d'Ivresse tirée (`drunkenness.json`). */
  ivre?: string;
  /** Le délai au bout duquel l'ivresse se dissipe. */
  duree?: { minutes: number };
}

/**
 * Le détail d'une conséquence de genre `mort`. LDB 18 l.34 ; CRB 038 l.92
 */
export interface DetailDeMort {
  /** La cause de la mort : `coup`, `agonie`, `hemorragie`, `maladie`, `effet`, `noyade`, `suffocation`, `bannissement` ou `dissolution`. */
  cause: CauseDuDeces['genre'];
}

/**
 * Le détail d'une conséquence de genre `presence`. LDB 17 l.31 ; LDB 47 l.29 ; #215 ; #237
 */
export interface DetailDePresence {
  /** La raison de l'entrée dans la rencontre (`valeur` +1) : `invocation`, `reconstitution`, `abordage`, `renfort`, `assailli` ou `rejoint` ; de la
   *  sortie (`valeur` −1) : `reddition`, `prise`, `destin`, `naufrage`, `firstBlood`, `repousse`, `fuite`,
   *  `finDInvocation`, `damnation`, `retourABord`, `poursuite`, `perche` ou `parDessusBord`. */
  raison: RaisonDeLEntree | RaisonDuRetrait;
}

/**
 * Le détail d'une conséquence de genre `jauge`. MDG 74 l.11-13 ; MDG 79 l.5-46 ; MDG 62 l.38
 */
export interface DetailDeJauge {
  /** Le score du navire : une jauge du catalogue, id et libellé, ou `salissures`, `sabotage`. */
  jauge: FaitDeJauge['jauge'];
  /** La jauge après le fait. */
  total: number;
  /** Le facteur qui a joué : son id et son libellé à la naissance du fait. */
  facteur?: Designe;
  /** Le palier de la jauge atteint, quand le fait en change. */
  bande?: Designe;
}

/**
 * Le détail d'une conséquence de genre `chargement`. MDG 76 l.9 ; MDG 78 l.33-36, MDG 79 l.169 ; #327
 */
export interface DetailDeChargement {
  /** Le contenu qui varie : `eauDouce` (litres) ou `cargaison` (Enc). */
  contenu: FaitDeChargement['contenu'];
  /** La cargaison touchée : son id et son libellé à la naissance du fait ; absente pour l'eau. */
  objet?: Designe;
  /** La Possession qui porte le chargement, quand la cible est son propriétaire. */
  porteur?: Designe;
  /** Le stock du même contenu sur le porteur après le fait. */
  total: number;
}

/**
 * Le détail d'une conséquence de genre `amelioration`. MDG 56 l.5
 */
export interface DetailDAmelioration {
  /** L'Amélioration installée : son id (`navalTraits`) et son libellé à la naissance du fait. */
  amelioration: Designe;
}

/**
 * Le détail d'une conséquence de genre `designation`. LDB 09 l.34-44 ; LDB 46 l.116 ; VDM 63 l.78
 */
export interface DetailDeDesignation {
  /** Ce que la cible désigne : l'option d'un emplacement de carrière (`creneau`, sa Compétence ou son Talent), le Sort
   *  qu'un composant sert (`composant`, l'objet et son Sort), ou la personne envers qui un effet est tenu (`personne`). */
  designe: FaitDeDesignation['designe'];
}

/**
 * Le détail d'une conséquence de genre `acquis`. LDB 07 l.91-148 ; LDB 46 l.14-20 ; CRB 038 l.280 ; LDB 73 l.19, l.23
 */
export interface DetailDAcquis {
  /** Ce que la progression acquiert : une Augmentation de Caractéristique ou de Compétence, un Talent (`talentQuitte` : un Talent
   *  dont elle se défait), un Sort, la main secondaire, un Niveau de carrière ou un palier d'entraînement d'une prothèse. */
  acquis: FaitDAcquis['acquis'];
  /** Acquise hors de la carrière de la cible. */
  horsCarriere?: true;
}

/**
 * Le détail d'une conséquence de genre `equipage`. MDG 54 l.21 ; MDG 77 l.11-20
 */
export interface DetailDEquipage {
  /** Pourquoi l'effectif varie : `perte`, `mort`, `desertion`, `tribut`, `recrue`, `recueilli`, `engage`, `congedie` ou
   *  `ajustement`. */
  raison: RaisonDEquipage;
  /** Effectif présent après le fait. */
  effectif: number;
  /** La Caractéristique Équipage du navire. */
  nominal: number;
  /** Le rôle visé : son id et son libellé à la naissance du fait. */
  role?: Designe;
  /** Solde hebdomadaire de l'équipage après le fait, sous de cuivre. */
  solde?: number;
}

/**
 * Le détail d'une conséquence de genre `chute`. LDB 15 l.80 ; MDG 70 l.33
 */
export interface DetailDeChute {
  /** La table de hauteur de chute d'où vient la hauteur (`tables-de-coque.json › tablesDeChute`), absente pour une hauteur
   *  donnée en mètres. */
  table?: FaitDeChute['table'];
}

/**
 * Le détail d'une conséquence de genre `martyr`. LDB 43 l.107 ; CRB 067 l.288
 */
export interface DetailDeMartyr {
  /** Le nom de qui reçoit les Dégâts à la place de la cible. */
  pretre: FaitDeMartyr['pretre'];
}

/**
 * Le détail propre au genre d'une conséquence (`ConsequenceEnVue.detail`, #4574) ; le train de vie et l'Aide Médicale
 * n'en portent aucun.
 */
export type DetailDeConsequence =
  /** Genre `argent`. */
  | DetailDArgent
  /** Genre `blessures`. */
  | DetailDeBlessures
  /** Genre `avantage`. */
  | DetailDAvantage
  /** Genre `etat`. */
  | DetailDEtat
  /** Genre `corruption`. */
  | DetailDeCorruption
  /** Genre `reserve`. */
  | DetailDeReserve
  /** Genre `peche`. */
  | DetailDePeche
  /** Genre `teinte`. */
  | DetailDeTeinte
  /** Genre `prix`. */
  | DetailDePrix
  /** Genre `objet`. */
  | DetailDObjet
  /** Genre `standing`. */
  | DetailDeStanding
  /** Genre `niveauDeCarriere`. LDB 23 l.33, l.139 ; CRB 048 l.19-25 */
  | {
    /** Le Niveau de carrière d'arrivée. */
    niveau: number;
    /** Ce qui le coûte : `sansRevenus`, `chargesDuPouvoir` ou `parjure`. */
    raison: FaitDeNiveauDeCarriere['raison'];
  }
  /** Genre `possession`. */
  | DetailDePossession
  /** Genre `gages`. */
  | DetailDeGages
  /** Genre `pret`. */
  | DetailDePret
  /** Genre `logement`. */
  | DetailDeLogement
  /** Genre `ouvrage`. CRB 048 l.163-169 ; LDB 23 l.74 */
  | {
    /** L'objet que l'ouvrage produit ; absent, l'Activité du travail qu'il mène. */
    ouvrage?: { id: string };
    activite?: { id: string };
    /** `plan` : le plan de l'invention, achevé (`valeur` 1) ou manqué (−1) ; `engage` : l'Artisanat installé ; `commence` : le
     *  travail commencé ; `abandonne` : l'un ou l'autre abandonné ; `perdu` : l'Artisanat perdu inachevé. */
    etape: Extract<FaitApplique, { genre: 'ouvrage' }>['etape'];
    /** Le bonus de DR à la Construction, quand le plan est achevé. */
    bonus?: number;
    /** Les DR à atteindre au Test étendu de l'ouvrage installé ou commencé. */
    dr?: number;
    /** La Compétence Métier de l'ouvrage installé. */
    metier?: RefDesignee;
  }
  /** Genre `depot`. LDB 23 l.162-170 ; CRB 048 l.59, l.64 ; ACE 93 l.45-65 */
  | {
    /** Le genre du dépôt : `investir`, `planque` ou `mecenat`. */
    depot: GenreDeDepot;
    /** Les sous de cuivre déposés. */
    montant: number;
    /** L'Indice d'intérêts d'un placement (`investir`). */
    indice?: number;
  }
  /** Genre `effet`. */
  | DetailDEffet
  /** Genre `psychologie`. */
  | DetailDePsychologie
  /** Genre `privation`. */
  | DetailDePrivation
  /** Genre `sequelle`. */
  | DetailDeSequelle
  /** Genres `maladie` et `dureeDeMaladie`. */
  | DetailDeMaladie
  /** Genre `mutation`. */
  | DetailDeMutation
  /** Genre `monture`. */
  | DetailDeMonture
  /** Genre `ivresse`. */
  | DetailDIvresse
  /** Genre `mort`. */
  | DetailDeMort
  /** Genre `presence`. */
  | DetailDePresence
  /** Genre `jauge`. */
  | DetailDeJauge
  /** Genre `equipage`. */
  | DetailDEquipage
  /** Genre `chargement`. */
  | DetailDeChargement
  /** Genre `amelioration`. */
  | DetailDAmelioration
  /** Genre `designation`. */
  | DetailDeDesignation
  /** Genre `chute`. */
  | DetailDeChute
  /** Genre `martyr`. */
  | DetailDeMartyr
  /** Genre `acquis`. */
  | DetailDAcquis;

/**
 * Une conséquence d'un jet ou d'une étape (#4574) : ce qu'elle fait, en données. Le texte du journal en est la
 * lecture ; l'hôte compose son affichage depuis ces champs. Une rangée d'une étape opposée au jet figé masqué
 * (`jetFigeRevele` faux) n'en publie aucune.
 */
export interface ConsequenceEnVue {
  /** Le genre du fait : `blessures`, `avantage`, `etat`, `corruption`, `peche`, `reserve`, `argent`, `standing`,
   *  `niveauDeCarriere`, `trainDeVie`, `gages`, `logement`, `mort`, `retrait`, `localisation`, `prix`, `objet`, `possession`, `px`, `effet`,
   *  `ouvrage`, `depot`, `psychologie`, `privation`, `sequelle`, `maladie`, `mutation`, `monture`, `dureeDeMaladie`, `aideMedicale`, `ivresse`
   *  ou `chute`. */
  genre: FaitApplique['genre'];
  /** Un nombre signé (Blessures, Avantage, pions d'État, Points de Corruption, Points de Péché, Points d'une réserve, sous de cuivre, Point de Standing perçu,
   *  −1 d'un Niveau de carrière perdu, +1 d'un plan achevé ou d'un ouvrage installé et −1 d'un plan manqué, +1 d'un dépôt posé, 0 d'un
   *  dépôt retiré et −1 d'un dépôt perdu,
   *  manque d'une semaine de train de vie en sous de cuivre, gages payés en sous de cuivre, note d'un logement payée en
   *  sous de cuivre, négative, −1 d'un combattant qui meurt ou qui sort de la rencontre,
   *  points de pourcentage d'un prix, −1 d'un objet entamé, brisé ou perdu, +1 d'un objet réparé, nombre d'objets reçus,
   *  +1 d'une affliction psychologique où il tombe ou d'un trauma subi et −1 de celle dont il sort,
   *  +1 d'une privation où il tombe ou s'aggrave et −1 de celle dont il sort,
   *  +N fiches d'une pose de séquelles, −N fiches guéries et 0 d'une étape de convalescence, +1 d'une maladie contractée, +1 d'une mutation acquise,
   *  +1 d'un cavalier qui enfourche sa monture et −1 de celui qui la quitte, jours signés de la Durée d'une
   *  maladie allongée ou raccourcie, +1 d'une Aide Médicale reçue, +1 d'un Test de Résistance à l'alcool raté, −1 d'une
   *  ivresse dissipée, −1 d'un effet actif qui prend fin, 0 d'un effet prolongé, mètres d'une chute), ou l'id de ce que
   *  la conséquence désigne (`localisation` : l'id de la Localisation frappée). */
  valeur: number | HitLocation;
  /** L'id du combattant qui subit le fait, `null` s'il est hors de la vue du groupe. */
  qui: string | null;
  /** Présent quand le porteur du fait est hors de la vue du groupe. */
  porteurHorsDeVue?: true;
  /** Le ton vu du groupe : un gain du groupe ou une perte d'un hostile est une `reussite`, l'inverse un `echec` ; un
   *  fait sans variation ou sur un neutre est `neutre`. */
  ton: RecapTone;
  /** Le détail propre au genre (État et durée, atténuation, total, sens d'un prix), absent quand le genre n'en porte
   *  pas. */
  detail?: DetailDeConsequence;
}

/** Le DR réuni par un Test étendu, et celui qu'il doit réunir. LDB 12 l.174 */
export interface CumulEnVue { total: number; cible: number }

/** L'identité de rangée est locale au jet. Un résultat masqué ne porte aucune valeur du dé. */
export type LigneDeJet = DonneesDeLigne & {
  id: string;
  /** Au bilan d'une cascade, ce que son étape résolvait, quand son Test ne le dit pas. */
  objet?: string;
  /** Le nom de ce qui jette quand rien en jeu ne le porte (`CascadeStep.porteurDuMonde`) : `qui` est alors nul ou sans nom. */
  porteur?: string;
  etat: EtatDeLigneDeJet;
  reference: ReferenceDeJet | null;
  porteurHorsDeVue?: true;
  /** Le DR réuni avant ce jet d'un Test étendu, vers sa cible ; celui d'un cumul partagé se lit sur la première ligne. LDB 12 l.174 */
  cumul?: CumulEnVue;
  /** Les conséquences de ce jet : prévues tant que sa fenêtre attend sa validation, appliquées ensuite ; un seul
   *  résolveur les donne. Absentes s'il n'en publie aucune. */
  consequences?: ConsequenceEnVue[];
};
/** Une ligne telle que son lecteur la pose, avant ce que le groupe en voit : une ligne masquée garde son Test jeté
 *  (`jete`), que le groupe ne voit pas encore. */
export type LigneLue = DonneesDeLigne & { id?: string; objet?: string; porteur?: string; masque?: boolean; reference?: ReferenceDeJet | null; faits?: FaitApplique[]; jete?: TestJete; cumul?: CumulEnVue;
  /** L'étape dont elle est le jet, quand `id` ne la nomme pas (`lireEtape`). */
  slot?: string;
  /** La valeur bornée et les modificateurs de DR dont `cible` est le seuil, avant le jet. */
  annonce?: { target: number; drComptes: number } };

/** Test opposé tranché : l'index de la ligne gagnante (null pour une égalité) et le DR net du vainqueur. */
export interface OppositionEnVue { gagnante: number | null; drNet: number }

export type SorteDeJet = 'simple' | 'oppose' | 'etendu' | 'multiple' | 'table' | 'de';

/** Les jets d'UN flux de la fenêtre (ou d'une étape de cascade), dans l'ordre où la fenêtre les range. */
export interface JetEnVue {
  /** Le devis et les issues publiques du Marchandage. Aucun dé ni seuil du marchand. */
  marchandage?: MarchandageEnVue;
  flux: FlowKey;
  sorte: SorteDeJet;
  lignes: LigneDeJet[];
  /** Comparaison attestée. Un Test peut avoir été forcé sans marge d'opposition calculée. */
  oppose: OppositionEnVue | null;
  modsDR?: LigneDeDR[];
  /** Comparaisons d'un même jet figé avec plusieurs réponses, indexées par rangée de réponse. */
  comparaisons?: { reponse: number; gagnante: 'fige' | 'reponse' | null; drNet: number }[];
}
