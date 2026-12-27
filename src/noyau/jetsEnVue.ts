/**
 * LES JETS EN VUE — ce que la fenêtre qui tient la main (`fenetreDuJeu`) montre de ses jets : par ligne, qui
 * jette, le Test (ou la table, ou le dé nu), la cible, le d100, le DR et le verdict ; pour un Test opposé, la
 * ligne gagnante et le DR net. Lecteur PUR, partagé par l'écran web (libellés de ligne, graphie du dé nu et du
 * seuil) et par tout hôte qui lit la partie sans écran.
 *
 * Une ligne sépare la cible annoncée, le résultat du dé et son état de présentation. Le calendrier de révélation
 * `netOwnership.jetFigeRevele` sur `JET_FIGE` gouverne les faits du dé figé et de l'opposition (#990).
 */
import { categorieDeLEntreeDeLEnjeu, interpolerLEnjeu, type IssuesDuJet } from '../data/schemas/catalogue/enjeux';
import type { Jeu } from './etat';
import { roundSansTest, soinAEngager } from './acteDeSoin';
import { marchandageEnVue, type MarchandageEnVue } from './marchandageEnVue';
import { activityById, type GenreDeDepot } from '../engine/activities';
import { soinSansTest, type HealMode, type TestDeSoin } from '../engine/healing';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { FlowKey } from './flowVerbs';
import type { HostJet } from './slotsDeJet';
import type {
  BatchParticipant, CascadeRoll, IssueOpposee, CascadeStep, PendingCastOpposition, PendingDefense,
  ShipManeuverParticipant,
} from './pendings';
import { crewRoleValue } from '../engine/crewMorale';
import { ligneDuRole, manoeuvreSansTest } from './shipManeuver';
import { fleeBackstab, fleeTouche } from './pendings';
import {
  attackTestOf,
  defenseTestOf,
  type AttackResult,
  type RollBreakdown,
  type RollMask,
} from '../engine/combat';
import type {
  BodyShape,
  CauseDuDeces,
  CharKey,
  Combatant,
  ConditionId,
  ContexteDeTest,
  Difficulty,
  HitLocation,
  LigneDeDR,
  LigneDeSource,
  ModLine,
  RaisonDeLEntree,
  RaisonDuRetrait,
  Weapon,
} from '../engine/types';
import { CHAR_LABELS, locationLabel, sommeDesModificateursDR } from '../engine/types';
import { hitLocationByShape } from '../engine/localisationDuCoup';
import { garanti } from '../lib/garanti';
import type { Status } from '../engine/money';
import type { UniteDElan } from '../engine/elan';
import type { TestNomme } from '../engine/reglesChiffrees';
import { getTestPolicy } from '../engine/testPolicy';
import {
  avecModificateur,
  avecSource,
  cibleDe,
  cibleDuTest,
  clampTarget,
  estJete,
  evaluateTest,
  hydrateTR,
  type EchecSansJet,
  type CeQueTeste,
  type JetDeTest,
  type OpposedResult,
  type OrigineDuJet,
  palierDuJet,
  probabiliteDeReussite,
  seuilDeReussite,
  seuilModule,
  type TestResult,
  reverseRoll,
  bumpSL,
  sommeDesDRComptes,
  cibleBrute,
  cibleMesuree,
  type CibleMesuree,
  verdictNaturel,
  type CadreDuTest,
  type VerdictDuJet,
} from '../engine/tests';
import type { TestJete } from './bus';
import {
  castInfo,
  castTestOf,
  incantationCritique,
  type SpellLike,
} from '../engine/magic';
import { formatDice, totalDuDe } from '../engine/dice';
import {
  formatWardSave,
  signeDuSeuil,
  type SeuilDeSauvegarde,
} from '../engine/traits/dispatch';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { accorder, t } from '../i18n';
import { MODAL_DEFS, type ModalDef } from './modalArbiter';
import { attackWeaponOf } from './combat/arme';
import { contreSortAttendu } from './combat/contreSort';
import { effectiveSpellOf } from './combat/surincantation';
import { faitsPrevusDeLaRangee } from './combat/finDeCombat';
import { faitsPrevusDuCritique } from './combat/critique';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { FENETRE_DU_JET, fenetreDuJeu } from './combatAuto';
import { faitsAnnonces, resoudreOppositionDeCascade, secondReadOf, stepOpposedFreeze, tableStepDef } from './cascade';
import { tablesPosees } from './tablesPosees';
import { opposedAttackerLabel, stepPrecision } from './rollSeam';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { SupportDetail } from '../engine/skills';
import { FLOWS, ligneDuTestNomme, parryWeaponOf } from './rollFlowSpecs';
import { cibleDeLaRangee, porteurDeLaRangee, rangeesDuRoundCourant } from './progresEtendu';
import { JET_FIGE, jetFigeRevele } from './netOwnership';
import { estLeMJ } from './sieges';
import { tonDuFait } from './recapLine';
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
  type MitigationDesBlessures,
  type ObjetTenu,
  type OpAppliquee,
  type PrixDuNegoce,
  type RaisonDEquipage,
  type FaitDeChute,
  type FaitDeMartyr,
  type EtapeDeConvalescence,
} from '../engine/faits';
import type { SensDuPrix } from '../engine/bargain';
import { faitDuGainDeCorruption, gainDeLExposition } from './corruptionFlow';
import { actorIn, porteurParId } from './monde/combatants';
import { ventsAnnonces } from './combatOrParty';
import { RULE_REF, type CodexTarget } from '../engine/ruleRefs';
import { nomEnVue, porteurEnVue } from './visionDuGroupe';
import { drDuPorteur } from '../engine/apportsDeLaFiche';
import { designeDuSujet, drDeLaDifficulte } from './ligneDeJet';
import { partieDuPorteur, porteurDuJet } from './soldeDuJet';
import type { MenaceId } from '../engine/menace';
import { mancheOpposeeDeTaverneEnVue } from './tavernFlow';
import { fenetreDAttaque } from './fenetreDAttaque';
import { fenetreDeDefense } from './fenetreDeDefense';
import { fenetreDIncantation } from './fenetreDIncantation';

export interface DeDuTest {
  d100: number;
  /** Le dé écarté d'un Test jeté deux fois (`CibleMesuree.deEcarte`). VDM 07 l.422 */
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
   *  (`TablesDuJeu.critiques`). LDB 46 l.26-32, l.136 */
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

type DonneesDeLigne =
  | { genre: 'test'; qui: string | null; poste?: { nom: string; enjeux?: Readonly<IssuesDuJet> }; test: string; cible: number | null; jet: DeDuTest | null; sort?: ReferenceDeSort; mods?: ModLine[]; modsDR?: LigneDeDR[]; composition?: CompositionDeJet; seuil?: RollBreakdown['seuil']; /** Les sources d'Avantage et de Désavantage que porte la cible. CRB 024 l.50-54 */ sources?: readonly LigneDeSource[] }
  | { genre: 'table'; qui: string | null; table: string; jet: { d100: number; effectif: number; ligne: string } | null }
  | { genre: 'de'; qui: string | null; de: string; jet: { naturel: number; total: number; lecture: string } | null };

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `blessures`.
 */
export interface DetailDeBlessures {
  /** Atténuation d'une perte hors coup d'arme : `sans`, ou ce que la perte a déduit (`pa`, `be`). */
  mitigation?: MitigationDesBlessures;
  /** Regagnées par drain. */
  vol?: true;
}

/**
 * @contrat Vue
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
 * @contrat Vue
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
 * @contrat Vue
 * Le détail d'une conséquence de genre `corruption`.
 */
export interface DetailDeCorruption {
  /** Corruption après le fait ; absent d'un gain écarté. */
  total?: number;
  /** Ce qui a écarté le gain : `protection`. */
  contre?: 'protection';
}

/**
 * @contrat Vue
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
 * @contrat Vue
 * Le détail d'une conséquence de genre `peche`.
 */
export interface DetailDePeche {
  /** Péché après le fait. */
  total: number;
}

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `argent` : la part de la bourse perdue, quand la perte en est une part.
 */
export interface DetailDArgent {
  /** La part perdue, en pourcentage (LDB 22 l.36). */
  pct?: number;
}

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `prix`.
 */
export interface DetailDePrix {
  /** Le prix d'un `achat` ou d'une `vente`. */
  sens: SensDuPrix;
  /** Le prix avant Marchandage et le prix conclu ; absent d'un Marchandage sans prix unique (le marchand). */
  prix?: PrixDuNegoce;
}

/**
 * @contrat Vue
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
  /** `meprise` : les Particularités soupçonnées à tort. ADE II 04 l.51-52 */
  soupcons?: readonly { id: string }[];
}

/**
 * @contrat Vue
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
    /** L'individu envers qui le Trait psychologique accordé est tenu. ADE II 09 l.9, l.15 ; VDM 10 l.327 */
    envers?: Designe;
  }
  /** Un effet actif qui prend fin (valeur −1) ou est prolongé (valeur 0, `duree`). LDB 47 l.311 */
  | {
    /** L'effet, nommé comme sa pastille : son libellé et l'entité qui l'a posé. */
    effetActif: SourceDuFait;
    /** La prolongation. */
    duree?: { rounds: number };
  };

/**
 * @contrat Vue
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
 * @contrat Vue
 * Le détail d'une conséquence de genre `standing`.
 */
export interface DetailDeStanding {
  /** Le Statut perçu après le fait. */
  statut: Status;
  /** `revenus` : les Revenus ont rétabli le Standing ; `chargesDuPouvoir` : les devoirs du rang négligés l'ont coûté. */
  raison?: 'revenus' | 'chargesDuPouvoir';
}

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `gages`.
 */
export interface DetailDeGages {
  /** Présent si le membre part : `impaye`, `escroc` ou, attaché à sa région, au `voyage` de sa compagnie. */
  depart?: 'impaye' | 'escroc' | 'voyage';
}

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `logement`.
 */
export interface DetailDeLogement {
  /** Ce que la note paie : `couchage` ou `pitance`. */
  prise: 'couchage' | 'pitance';
  /** Présent si le membre part impayé. */
  depart?: true;
}

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `psychologie`.
 */
export type DetailDePsychologie =
  /** L'identifiant de l'état psychologique. */
  | { id: string }
  /** Le trauma subi. LDB 21 l.95 */
  | { trauma: 'cauchemars' };

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `privation`.
 */
export interface DetailDePrivation {
  /** Ce qui manque : `faim`, `soif`, l'abri du `froid` ou de la `chaleur`, ou l'`air`. */
  besoin: 'faim' | 'soif' | 'froid' | 'chaleur' | 'air';
  /** Une aggravation, dont la conséquence de genre `blessures` qui la suit dit les Blessures retirées. */
  aggrave?: true;
  /** Le souffle qui reste, en secondes. LDB 18 l.346 */
  souffle?: number;
  /** Les Rounds avant la mort par suffocation. LDB 18 l.346 */
  roundsAvantMort?: number;
}

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `sequelle`. LDB 18 l.192-285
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
  /** L'étape de sa convalescence, `jours` ôtés et `reste` à courir. LDB 18 l.204, l.222, l.231 */
  convalescence?: { etape: EtapeDeConvalescence['etape']; jours?: number; reste?: number; crb?: true };
}

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `maladie` ou `dureeDeMaladie`. LDB 20 l.10-14 ; EDOC 08 l.122
 */
export interface DetailDeMaladie {
  /** L'id de la maladie (`maladies.json`). */
  id: string;
  /** Genre `maladie` : ce qui lui arrive, `contractee`, `declaree`, `gangrene`, `guerie`, `aggravee` ou `muee`. LDB 20 l.10-14 */
  issue?: IssueDeMaladie['issue'];
  /** Les échecs cumulés d'une Gangrène. LDB 20 l.176 */
  echecs?: number;
  /** La Localisation perdue à la Gangrène. LDB 20 l.176 */
  perdue?: true;
  /** L'id de la maladie qui la remplace, aggravée ou muée (`maladies.json`). LDB 20 l.200 ; EDOC 08 l.122 */
  vers?: string;
}

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `mutation`. LDB 19 l.76 ; EDOC 13 l.276
 */
export interface DetailDeMutation {
  /** L'id de la mutation (`mutations.json`). */
  id: string;
  /** La durée d'une mutation temporaire. */
  duree?: DureeDuFait;
}

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `monture`. LDB 14 l.179 ; AA 09 l.124
 */
export interface DetailDeMonture {
  /** La monture : son id de combattant et son nom à la naissance du fait. */
  monture: Designe;
}

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `ivresse` : un Test de Résistance à l'alcool raté (`total`), la rangée du Tableau
 * d'Ivresse tirée (`ivre`), ou le délai du dessoûlage (`duree`). LDB 09 l.475, l.485 ; CRB 028 l.212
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
 * @contrat Vue
 * Le détail d'une conséquence de genre `mort`. LDB 18 l.34 ; CRB 038 l.92
 */
export interface DetailDeMort {
  /** La cause de la mort : `coup`, `agonie`, `hemorragie`, `maladie`, `effet`, `noyade`, `suffocation`, `bannissement` ou `dissolution`. */
  cause: CauseDuDeces['genre'];
}

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `presence`. LDB 17 l.31 ; LDB 47 l.29 ; #215 ; #237
 */
export interface DetailDePresence {
  /** La raison de l'entrée dans la rencontre (`valeur` +1) : `invocation`, `reconstitution`, `renfort`, `assailli` ou `rejoint` ; de la
   *  sortie (`valeur` −1) : `reddition`, `prise`, `destin`, `naufrage`, `firstBlood`, `repousse`, `fuite`,
   *  `finDInvocation`, `damnation`, `retourABord`, `poursuite` ou `perche`. */
  raison: RaisonDeLEntree | RaisonDuRetrait;
}

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `jauge`. MDG 14 l.141-143 ; MDG 15 l.83-125 ; MDG 13 l.148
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
 * @contrat Vue
 * Le détail d'une conséquence de genre `chargement`. MDG 14 l.242 ; MDG 15 l.33-36, l.250 ; #327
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
 * @contrat Vue
 * Le détail d'une conséquence de genre `amelioration`. MDG 12 l.199
 */
export interface DetailDAmelioration {
  /** L'Amélioration installée : son id (`navalTraits`) et son libellé à la naissance du fait. */
  amelioration: Designe;
}

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `designation`. LDB 09 l.34-44 ; LDB 46 l.113 ; VDM 10 l.327
 */
export interface DetailDeDesignation {
  /** Ce que la cible désigne : l'option d'un emplacement de carrière (`creneau`, sa Compétence ou son Talent), le Sort
   *  qu'un composant sert (`composant`, l'objet et son Sort), ou la personne envers qui un effet est tenu (`personne`). */
  designe: FaitDeDesignation['designe'];
}

/**
 * @contrat Vue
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
 * @contrat Vue
 * Le détail d'une conséquence de genre `equipage`. MDG 12 l.21 ; MDG 14 l.293-302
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
 * @contrat Vue
 * Le détail d'une conséquence de genre `chute`. LDB 15 l.80 ; MDG 13 l.684
 */
export interface DetailDeChute {
  /** La table de hauteur de chute d'où vient la hauteur (`tables-de-coque.json › tablesDeChute`), absente pour une hauteur
   *  donnée en mètres. */
  table?: FaitDeChute['table'];
}

/**
 * @contrat Vue
 * Le détail d'une conséquence de genre `martyr`. LDB 43 l.107 ; CRB 067 l.288
 */
export interface DetailDeMartyr {
  /** Le nom de qui reçoit les Dégâts à la place de la cible. */
  pretre: FaitDeMartyr['pretre'];
}

/**
 * @contrat Vue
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
  /** Genre `prix`. */
  | DetailDePrix
  /** Genre `objet`. */
  | DetailDObjet
  /** Genre `standing`. */
  | DetailDeStanding
  /** Genre `niveauDeCarriere`. LDB 23 l.33, l.141 ; CRB 048 l.19-25 */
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
  /** Genre `logement`. */
  | DetailDeLogement
  /** Genre `ouvrage`. CRB 048 l.163-169 ; LDB 23 l.76 */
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
  /** Genre `depot`. LDB 23 l.164-172 ; CRB 048 l.59, l.64 ; ACE 12 l.45-65 */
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
 * @contrat Vue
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
  /** Les conséquences de ce jet : prévues tant que sa fenêtre attend sa validation, appliquées ensuite ; un seul
   *  résolveur les donne. Absentes s'il n'en publie aucune. */
  consequences?: ConsequenceEnVue[];
};
/** Une ligne telle que son lecteur la pose, avant ce que le groupe en voit : une ligne masquée garde son Test jeté
 *  (`jete`), que le groupe ne voit pas encore. */
type LigneLue = DonneesDeLigne & { id?: string; objet?: string; porteur?: string; masque?: boolean; reference?: ReferenceDeJet | null; faits?: FaitApplique[]; jete?: TestJete;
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

type JetLuEnVue = Omit<JetEnVue, 'lignes'> & { lignes: LigneLue[] };

function testFixeDeCompetence(ref: RefDesignee, libelle: (cat: Catalogue) => string = (cat) => refLabel('skills', ref, undefined, cat)) {
  return { libelle, reference: { genre: 'competence', ...ref } as const };
}

function testFixeDeCaracteristique(id: CharKey) {
  return { libelle: () => CHAR_LABELS[id], reference: { genre: 'caracteristique', id } as const };
}

const TESTS_FIXES = {
  'corps-a-corps': testFixeDeCompetence({ id: 'corps-a-corps' }),
  'dans-le-dos': testFixeDeCompetence({ id: 'corps-a-corps' }, (cat) => stepPrecision(refLabel('skills', { id: 'corps-a-corps' }, undefined, cat), t('casc.dansLeDos'))),
  esquive: testFixeDeCompetence({ id: 'esquive' }),
  chant: testFixeDeCompetence({ id: 'divertissement', spec: 'chant' }),
  guerison: testFixeDeCompetence({ id: 'guerison' }),
  'soin-aux-animaux': testFixeDeCompetence({ id: 'soin-aux-animaux' }),
  'metier-empoisonneur': testFixeDeCompetence({ id: 'metier', spec: 'empoisonneur' }),
  projectiles: testFixeDeCompetence({ id: 'projectiles' }),
  bagarre: testFixeDeCompetence({ id: 'corps-a-corps', spec: 'bagarre' }, () => 'Bagarre'),
  force: testFixeDeCaracteristique('force'),
  'force-mentale': testFixeDeCaracteristique('force-mentale'),
  dexterite: testFixeDeCaracteristique('dexterite'),
  initiative: testFixeDeCaracteristique('initiative'),
} as const;
export type TestFixe = keyof typeof TESTS_FIXES;

/** Le libellé de ligne d'un Test fixé par la situation. */
export const libelleDeTest = (cle: TestFixe, cat: Catalogue = catalogueDuProcessus()): string => TESTS_FIXES[cle].libelle(cat);

/** CRB 042 l.57 ; MSRC 04 l.23 */
export const libelleDuSoin = (test: TestDeSoin, cat: Catalogue, roll: number | null = null, mode?: HealMode): string =>
  (soinSansTest(test, cat, roll, mode) ? t(mode === 'remede' ? 'heal.remedeSansTest' : 'heal.bandageSeul') : libelleDeTest(test, cat));

/** Le libellé de ligne d'un Test que nomme une règle (`TestNomme`) : sa Compétence. */
const libelleDuTestNomme = (test: Pick<TestNomme, 'skill'>, cat: Catalogue): string => refLabel('skills', test.skill, undefined, cat);

/** Le libellé de ligne du Test d'un `pendingTest` : la Compétence affichée, à défaut le libellé de l'ouvreur. */
export const libelleDuTestDeScene = (pt: { skill?: string; label: string }): string => pt.skill ?? pt.label;

/** Ce que nomme la ligne du Test d'incantation du `sort` d'id `spellId` : la Compétence testée (`castInfo`), et le sort. LDB 40 l.13 ; LDB 46 l.22-24 */
const referencesDIncantation = (sort: SpellLike | undefined, spellId: string): { reference: ReferenceDeJet | null; sort: ReferenceDeSort } =>
  ({ reference: sort ? referenceDeCompetence(castInfo(sort).skill) : null, sort: { genre: 'sort', id: spellId } });

/** Le libellé de ligne d'une opposition de cible à une incantation. */
export const libelleDOppositionDeSort = (pcs: Pick<PendingCastOpposition, 'test'>, cat: Catalogue = catalogueDuProcessus()): string => testSkillLabel(pcs.test, cat);

/** Le libellé de ligne d'une rangée de Test d'équipage : le rôle tenu, étoilé s'il est essentiel. */
export function libelleDeRole(part: { roleId: string; essential?: boolean }, cat: Catalogue = catalogueDuProcessus()): string {
  const role = entreeDe('crewRoles', part.roleId, cat);
  return role ? `${role.label}${part.essential ? ' ★' : ''}` : '';
}

/** Le libellé de ligne d'une rangée-participant : la Compétence qu'elle déclare (aucune : `undefined`, la
 *  rangée garde le sien). */
export const libelleDeRangee = (part: { skill?: RefDesignee }, cat: Catalogue = catalogueDuProcessus()): string | undefined =>
  part.skill ? refLabel('skills', part.skill, undefined, cat) : undefined;

/** Le libellé de ligne du jet FIGÉ d'un Test opposé d'étape : l'adversaire, et ce qu'il teste. */
export function libelleDuJetFige(opp: NonNullable<Parameters<typeof opposedAttackerLabel>[0]> & { attackerName: string }, cat: Catalogue = catalogueDuProcessus()): string {
  const teste = opposedAttackerLabel(opp, cat);
  return teste ? `${opp.attackerName} — ${teste}` : opp.attackerName;
}

/** Le libellé de ligne de l'attaque FIGÉE d'une Défense : l'arme d'une attaque gratuite de créature (#1858), sinon
 *  l'Attaque. */
export const libelleDeLAttaqueFigee = (pd: Pick<PendingDefense, 'suite' | 'weapon'>): string =>
  (pd.suite.mode === 'machine' && pd.suite.coup.manoeuvre ? pd.weapon.label : t('jet.attaque'));

/** Le jet d'attaque figé tel qu'il se lit avant la réponse de la Défense. */
export function lectureDeLAttaqueFigee(pd: Pick<PendingDefense, 'atk' | 'atkCompo'>, cat: Catalogue) {
  const modsDR = pd.atkCompo?.modsDR;
  return { jet: bumpSL(pd.atk, sommeDesDRComptes(pd.atk, modsDR), getTestPolicy(cat)), modsDR };
}

/** La graphie du seuil d'un dé (#1508). */
export const libelleDuSeuil = (seuil: SeuilDeSauvegarde, cat: Catalogue = catalogueDuProcessus()): string =>
  `${formatWardSave(seuil, cat)}${seuil.dome ? t('cf.sauvegardeDuDome') : ''}`;

/** Ce qui se tire d'un dé nu, et ses dés (« Hauteur de chute (2d10) »). */
export const libelleDuDe = (s: CascadeStep): string => `${s.label ?? ''} (${s.de ? formatDice(s.de.spec) : ''})`.trim();

/** Le total d'un dé nu, dans la lecture de l'étape : avec son unité, ou confronté à son seuil. */
export function lectureDuTotal(de: { unite?: string; seuil?: SeuilDeSauvegarde }, total: number, cat: Catalogue = catalogueDuProcessus()): string {
  if (de.seuil) return `${total} ${signeDuSeuil(de.seuil, total)} ${libelleDuSeuil(de.seuil, cat)}`;
  return de.unite ? accorder(`${total} ${de.unite}`) : String(total);
}

/** Le nom de la rencontre que lit l'étape à table `s`, une fois son dé tombé : celui de sa rangée. MyEdO/game#7827 */
function rencontreTiree({ table }: CascadeStep, cat: Catalogue): string | undefined {
  const tiree = table?.result && entreeDe('effectTables', table.tableId, cat);
  return tiree && tiree.nature === 'rencontre' ? tiree.entries.find(({ id }) => id === table.result!.id)?.label : undefined;
}

/** Le nom de la table d'une étape à table, celui que sa définition porte. */
export const libelleDeTable = (s: CascadeStep, cat: Catalogue = catalogueDuProcessus()): string | undefined => (s.table ? tableStepDef(s.table.tableId, cat)?.label : undefined);

type JetLu = ({ roll: number; sl?: number; success?: boolean } & Partial<CibleMesuree>) | null | undefined;
type ReglagesDeLigne = {
  id?: string;
  reference?: ReferenceDeJet | null;
  sort?: ReferenceDeSort;
  masque?: RollMask;
  composition?: CompositionDeJet;
  seuil?: RollBreakdown['seuil'];
  mods?: ModLine[];
  modsDR?: LigneDeDR[];
  sources?: readonly LigneDeSource[];
  /** Le Soutien du Test, dont la source d'Avantage nomme les aidants. CRB 024 l.144 */
  support?: SupportDetail;
  forcee?: boolean;
  critique?: boolean;
};

const referenceDeCompetence = (ref: RefDesignee): ReferenceDeJet => ({ genre: 'competence', ...ref });

/** Ce qu'un Test teste : la Puissance d'une armée, sa Compétence, à défaut sa Caractéristique. */
export function referenceDuSujet(sujet: CeQueTeste | { skill?: RefDesignee; characteristic?: CharKey } | undefined): ReferenceDeJet | null {
  if (sujet && 'puissance' in sujet) return { genre: 'puissance' };
  if (sujet?.skill) return referenceDeCompetence(sujet.skill);
  return sujet?.characteristic ? { genre: 'caracteristique', id: sujet.characteristic } : null;
}

/** La cible qu'une ligne annonce avant le jet : sa valeur bornée et les modificateurs de DR qu'elle compte. */
type CibleAnnoncee = { target?: number; drComptes?: number } | null | undefined;

/** La ligne du Test `test` de `qui` : sa `cible` est le plus haut dé qui réussit (`seuilDeReussite`), ses sources sont celles du jet posé `r`, la porte des jets comprise (`jeterLeDe`),
 *  à défaut celles qu'annonce `options` avant le jet. CRB 024 l.50-54 */
function ligne(qui: string | null | undefined, test: string, r: JetLu, annonce: CibleAnnoncee, options: ReglagesDeLigne = {}, cat: Catalogue): LigneLue {
  const { id, reference, sort, masque, composition, seuil, mods, modsDR, forcee, critique } = options;
  const aide = options.support?.avantage?.[0].cause;
  const sources = (r?.sources ?? options.sources)?.map((x) => (x.cause === aide ? { ...x, by: options.support!.ids.map((qui) => ({ id: qui })) } : x));
  const c = r?.target ?? annonce?.target ?? null;
  const drComptes = r?.drComptes ?? (modsDR ? sommeDesModificateursDR(modsDR) : annonce?.drComptes) ?? 0;
  const seuilDuDe = c === null ? null : seuilDeReussite({ target: c, drComptes }, getTestPolicy(cat), cat);
  const reussi = r?.success ?? (r != null && c != null && evaluateTest(r.roll, cibleBrute({ ...r, target: c }), undefined, getTestPolicy(cat)).success);
  const dr = r ? r.sl ?? 0 : null;
  return {
    genre: 'test', id, qui: qui ?? null, test, reference, ...(sort ? { sort } : {}),
    cible: masque ? null : seuilDuDe,
    ...(!r && c !== null ? { annonce: { target: c, drComptes } } : {}),
    jet: r && masque !== 'roll' ? {
      d100: r.roll, ...(r.deEcarte ? { ecarte: r.deEcarte } : {}), dr, reussi, verdict: reussi ? 'reussite' : 'echec',
      ...(dr !== null && !seuil && palierDuJet(dr, r.roll, cat) === 'stupefiant' ? { stupefiant: true } : {}),
      ...(forcee ? { forcee: true } : {}),
      ...(r.sansDe ? { sansDe: true } : {}),
      ...(critique ? { critique: true } : {}),
    } : null,
    ...(r && masque === 'roll' ? { masque: true, ...(reference ? { jete: { porteur: qui ?? null, reference, issue: { roll: r.roll, cible: seuilDuDe, dr: r.sl ?? 0, reussi }, ...(forcee ? { forcee: true as const } : {}) } } : {}) } : {}),
    ...(!masque && composition ? { composition } : {}),
    ...(!masque && seuil ? { seuil } : {}),
    ...(!masque && mods?.length ? { mods } : {}),
    ...(!masque && modsDR?.length ? { modsDR } : {}),
    ...(!masque && sources?.length ? { sources } : {}),
  };
}

type TestEnVue = { teste?: CeQueTeste; contexte?: ContexteDeTest; psych?: string; domaine?: string; menace?: MenaceId; combat?: true; cadreDuTest?: CadreDuTest; composeSonDR?: true };

/** Les DR que la fiche de `qui` ajoute à son Test `x` (`drDuPorteur`). */
function partsDuPorteur(s: Jeu & Partial<CatalogueDeLaPartie>, qui: string | null | undefined, x: TestEnVue, cat: Catalogue): ReturnType<typeof drDuPorteur> {
  const c = porteurDuJet(s, { porteur: qui ?? null });
  const jet = x.teste && !('puissance' in x.teste) ? { ...x, teste: x.teste, cadre: x.cadreDuTest } : null;
  return c && jet ? drDuPorteur(c, jet, !!x.combat, partieDuPorteur(s, c, jet), cat) : { toute: [], reussite: [] };
}

/** Les DR que la fiche de `qui` a ajoutés à la réussite `r` de son Test `x`, tant qu'elle les donne encore. LDB 10 l.19 */
function surLaReussite(s: Jeu & Partial<CatalogueDeLaPartie>, qui: string, x: TestEnVue, r: ({ roll: number } & CibleMesuree) | null, cat: Catalogue): LigneDeDR[] {
  if (!r?.drDeReussite || !verdictNaturel(r)) return [];
  const parts = partsDuPorteur(s, qui, x, cat).reussite;
  return sommeDesModificateursDR(parts) === r.drDeReussite ? parts : [];
}

/** Ce qui pèse sur le DR du Test `x` de `qui`, chaque part nommée : sa Difficulté au cœur qui la compte au DR, ses modificateurs
 *  déclarés (`modsDR`), puis ceux de toute issue de la fiche du porteur (`drDuPorteur`) ; le jet posé `r` en garde la
 *  somme (`drDeSequelle`), seule dite quand le porteur a changé depuis. CRB 024 l.58-63 ; CRB 042 l.13 ; MyEdO/game#7024 */
function surLeDR(
  s: Jeu & Partial<CatalogueDeLaPartie>, qui: string | null | undefined,
  x: TestEnVue & { difficulty?: Difficulty; modsDR?: LigneDeDR[] },
  r: Pick<TestResult, 'drDeSequelle'> | null, cat: Catalogue,
): LigneDeDR[] {
  const duPorteur = partsDuPorteur(s, qui, x, cat).toute;
  const compte = r ? r.drDeSequelle ?? 0 : null;
  return [
    ...drDeLaDifficulte(x.difficulty, cat),
    ...(x.modsDR ?? []),
    ...(compte === null || compte === sommeDesModificateursDR(duPorteur) ? duPorteur : compte === 0 ? [] : [{ label: t('jet.duPorteur'), dr: compte, famille: 'jet' as const, ref: RULE_REF['difficulte-et-modificateurs-du-personnage'] }]),
  ];
}

function ligneFixe(qui: string | null | undefined, cle: TestFixe, r: JetLu, annonce: CibleAnnoncee, options: ReglagesDeLigne | undefined, cat: Catalogue): LigneLue {
  return ligne(qui, libelleDeTest(cle, cat), r, annonce, { reference: TESTS_FIXES[cle].reference, ...options }, cat);
}

function compositionDuJet(d: CompositionDeJet): CompositionDeJet {
  return { base: d.base, difficulty: d.difficulty, difficultyCombined: d.difficultyCombined,
    difficultyParts: d.difficultyParts, clamped: d.clamped };
}

function referenceDeLAttaque(attaquant: Combatant | undefined, arme: Weapon | undefined, cat: Catalogue): ReferenceDeJet | null {
  return attaquant && arme ? referenceDuSujet(attackTestOf(attaquant, arme, arme.type === 'distance' ? 'distance' : 'melee', { cat })) : null;
}

const ligneDuDetail = (id: 'attaquant' | 'defenseur', qui: string, d: RollBreakdown, reference: ReferenceDeJet | null, cat: Catalogue): LigneLue =>
  ligne(qui, d.label, d, undefined, { id, reference, mods: d.mods,
    modsDR: d.modsDR, composition: compositionDuJet(d), seuil: d.seuil }, cat);

const jete = <T extends object>(r: T | EchecSansJet | null | undefined): T | null => (estJete(r) ? r : null);

/** Une étape est un Test étendu quand elle, ou l'une de ses rangées, porte sa valeur cible. LDB 12 l.174 */
const estEtendue = (step: CascadeStep): boolean => step.extendedDrTarget != null || !!step.participants?.some((p) => p.extendedDrTarget != null);

function sorteDe(flux: FlowKey, lignes: LigneLue[], oppose: OppositionEnVue | null): SorteDeJet {
  if (oppose) return 'oppose';
  if (flux === 'testEtendu') return 'etendu';
  if (lignes.every((l) => l.genre === 'de')) return 'de';
  if (lignes.every((l) => l.genre === 'table')) return 'table';
  return lignes.length > 1 ? 'multiple' : 'simple';
}

const vue = (flux: FlowKey, lignes: LigneLue[], oppose: OppositionEnVue | null = null, modsDR?: LigneDeDR[], sorte = sorteDe(flux, lignes, oppose)): JetLuEnVue =>
  ({ flux, sorte, lignes, oppose, ...(modsDR?.length ? { modsDR } : {}) });

const oppositionEnVue = (o: Pick<OpposedResult, 'winner' | 'netSL'>): OppositionEnVue =>
  ({ gagnante: o.winner === 'egalite' ? null : o.winner === 'attaquant' ? 0 : 1, drNet: o.netSL });

const drNet = (a: JetLu, b: JetLu): number => Math.abs((a?.sl ?? 0) - (b?.sl ?? 0));

/** Test opposé binaire (`opposedBinaryFlow`) : le jet figé du foe d'abord, celui de l'acteur ensuite. `revele` : le
 *  verdict du calendrier sur le jet figé (`jetFigeRevele`). */
function opposeBinaire(
  flux: FlowKey,
  foe: { qui: string; test: TestFixe | Pick<TestNomme, 'skill'>; r: JetLu },
  acteur: { qui: string; test: TestFixe | Pick<TestNomme, 'skill'>; r: JetLu },
  issue: IssueOpposee | null,
  revele: boolean,
  cat: Catalogue,
): JetLuEnVue {
  const ligneDuTest = (qui: string, test: TestFixe | Pick<TestNomme, 'skill'>, r: JetLu, cible: null | undefined, options: ReglagesDeLigne | undefined): LigneLue =>
    (typeof test === 'string' ? ligneFixe(qui, test, r, cible, options, cat) : ligne(qui, libelleDuTestNomme(test, cat), r, cible, { reference: referenceDuSujet(test), ...options }, cat));
  const lignes = [ligneDuTest(foe.qui, foe.test, foe.r, null, { masque: revele ? undefined : 'roll' }), ligneDuTest(acteur.qui, acteur.test, acteur.r, undefined, undefined)];
  const oppose = revele && acteur.r && foe.r && issue ? { gagnante: issue === 'egalite' ? null : issue === 'reussite' ? 1 : 0, drNet: drNet(foe.r, acteur.r) } : null;
  return vue(flux, lignes, oppose, undefined, 'oppose');
}

/** La cible qu'annonce, avant le jet, le lecteur de ligne que le résolveur jette (`ligneDuTestNomme`)
 *  sur l'acteur `id` ; `null` sans lui. */
function cibleDuLecteur(s: Jeu, id: string, lire: (c: Combatant) => CibleAnnoncee): CibleAnnoncee {
  const c = porteurParId(s, id);
  return c ? lire(c) : null;
}

/** La rangée d'un rôle tenu au Test d'équipage, sa ligne annoncée avant le dé. MDG 14 l.13 */
function rangeeDEquipage(s: Jeu, p: ShipManeuverParticipant, cat: Catalogue): LigneLue {
  const marin = porteurParId(s, p.id);
  const annonce = marin && ligneDuRole(marin, p, cat);
  const role = entreeDe('crewRoles', p.roleId, cat);
  const skill = marin && role ? crewRoleValue(marin, role, p.navigation, p.sense, cat).used : undefined;
  const x = { modsDR: annonce?.modsDR, contexte: p.contexte, ...(skill ? { teste: { skill } } : {}) };
  const r = jete(p.result);
  return ligne(p.id, libelleDeRole(p, cat), r, annonce, { mods: annonce?.mods, modsDR: [...surLeDR(s, p.id, x, r, cat), ...surLaReussite(s, p.id, x, r, cat)] }, cat);
}

/** Le Test opposé d'un coup tranché : la ligne 0 (l'attaquant) gagne quand le coup touche ; `null` sans jet de
 *  défense. Lu par `lireCoup` et par la fenêtre d'attaque (`fenetreDAttaque`). */
export function oppositionDuCoup(res: AttackResult): OppositionEnVue | null {
  return res.defenderDetail ? { gagnante: res.advantageTo === 'attaquant' ? 0 : res.advantageTo === 'defenseur' ? 1 : null, drNet: res.netSL } : null;
}

/** Coup d'attaque : la ligne de l'attaquant, qui porte les faits du coup (`faits`), celle du défenseur au Test opposé. */
function lireCoup(flux: FlowKey, de: string, contre: string, res: AttackResult, attaque: ReferenceDeJet | null, defense: ReferenceDeJet | null, faits: FaitApplique[] = [], cat: Catalogue): JetLuEnVue | null {
  if (!res.attackerDetail) return null;
  const lignes: LigneLue[] = [{ ...ligneDuDetail('attaquant', de, res.attackerDetail, attaque, cat), ...(faits.length ? { faits } : {}) }];
  if (res.defenderDetail) lignes.push(ligneDuDetail('defenseur', contre, res.defenderDetail, defense, cat));
  const oppose = lignes.some((l) => l.masque || (l.genre === 'test' && l.jet?.dr === null)) ? null : oppositionDuCoup(res);
  return vue(flux, lignes, oppose, undefined, res.defenderDetail ? 'oppose' : 'simple');
}

/** Les rangées d'un flux multi dont le dé est jeté ou à jeter (une rangée refusée n'a pas de dé). */
function rangees<P extends { id: string; result?: unknown; refus?: unknown }>(parts: readonly P[], lire: (p: P) => LigneLue | LigneLue[]): LigneLue[] {
  return parts.filter((p) => p.refus == null).flatMap(lire);
}

/**
 * LE LECTEUR DE CHAQUE FLUX DE JET (`FLOW_VERBS`) — table TOTALE : un flux neuf déclare comment ses jets se lisent.
 * `null` : son pending est fermé.
 */
const LECTEURS: Record<FlowKey, (s: Jeu & Partial<CatalogueDeLaPartie>, cat: Catalogue) => JetLuEnVue | null> = {
  attaque: (s, cat) => {
    const pa = s.pendingAttack;
    if (!pa) return null;
    const attaquant = actorIn(s, pa.attackerId);
    const cible = actorIn(s, pa.targetId);
    const arme = s.battle && attaquant && cible
      ? attackWeaponOf(objetDuNarratif(s.campaignNarratif, cat), s.scene, s.battle, attaquant, cible, pa, cat)
      : pa.weapon;
    const referenceAttaque = referenceDeLAttaque(attaquant, arme, cat);
    if (pa.result) {
      const mode = pa.result.defenderDetail?.mode;
      const test = cible && mode ? defenseTestOf(cible, mode, pa.result.parryWeapon, pa.result.defenderDetail?.competenceSubstituee, cat) : undefined;
      return lireCoup('attaque', pa.attackerId, pa.result.opposant ?? pa.targetId, pa.result, referenceAttaque, referenceDuSujet(test), fenetreDAttaque(s)?.issue?.faits, cat);
    }
    const annonce = fenetreDAttaque(s);
    if (!annonce?.jet || !('pending' in annonce.jet)) return null;
    const attaque = annonce.jet.pending;
    const lignes = [ligne(pa.attackerId, attaque.label, null, attaque, {
      id: 'attaquant', reference: referenceAttaque, mods: attaque.mods, modsDR: attaque.modsDR, sources: attaque.sources,
      composition: compositionDuJet(attaque),
    }, cat)];
    const defense = annonce.defense;
    if (defense && 'pending' in defense) lignes.push(ligne(defense.pending.opposant ?? pa.targetId, defense.pending.label, null, null, {
      id: 'defenseur', reference: referenceDuSujet(defense.pending.test), mods: defense.pending.mods, modsDR: defense.pending.modsDR, sources: defense.pending.sources, composition: compositionDuJet({ ...defense.pending, base: null }),
    }, cat));
    return vue('attaque', lignes, null, undefined, defense ? 'oppose' : 'simple');
  },
  defense: (s, cat) => {
    const pd = s.pendingDefense;
    if (!pd) return null;
    const attaquant = actorIn(s, pd.attackerId);
    const defenseur = actorIn(s, pd.defenderId);
    const referenceAttaque = referenceDeLAttaque(attaquant, pd.weapon, cat);
    const test = defenseur && defenseTestOf(defenseur, pd.result?.defenderDetail?.mode ?? pd.mode,
      pd.result?.parryWeapon ?? parryWeaponOf(defenseur, pd, cat), pd.competenceSubstituee, cat);
    const referenceDefense = referenceDuSujet(test || undefined);
    if (pd.result) return lireCoup('defense', pd.attackerId, pd.defenderId, pd.result, referenceAttaque, referenceDefense, fenetreDeDefense(s)?.issue?.faits, cat);
    const revele = jetFigeRevele(s, JET_FIGE.defense(pd));
    const attaque = lectureDeLAttaqueFigee(pd, cat);
    const lignes = [ligne(pd.attackerId, libelleDeLAttaqueFigee(pd), attaque.jet, undefined, { id: 'attaquant', reference: referenceAttaque, masque: revele ? undefined : 'roll', modsDR: attaque.modsDR }, cat)];
    const annonce = fenetreDeDefense(s);
    if (annonce?.jet) {
      lignes.push(ligne(pd.defenderId, annonce.test, null, annonce.jet, {
        id: 'defenseur', reference: referenceDefense, mods: annonce.jet.mods, modsDR: annonce.jet.modsDR, sources: annonce.jet.sources, composition: compositionDuJet(annonce.jet),
      }, cat));
    }
    return vue('defense', lignes, null, undefined, annonce?.renonce ? 'simple' : 'oppose');
  },
  incantation: (s, cat) => {
    const pc = s.pendingCast;
    if (!pc) return null;
    const r = pc.result;
    const revele = jetFigeRevele(s, JET_FIGE.incantation(s, pc, contreSortAttendu(s, pc)));
    const fenetre = fenetreDIncantation(s);
    if (!fenetre) return null;
    const sort = effectiveSpellOf(pc, actorIn(s, pc.casterId), cat);
    if (!fenetre.ligne) {
      if (!pc.missile) return vue('incantation', []);
      const forme = garanti(actorIn(s, pc.targetId), pc.targetId, 'cible du Projectile').bodyShape;
      const effectif = r && reverseRoll(r.roll);
      return vue('incantation', [{ genre: 'table', qui: pc.casterId, table: t('step.localisation'),
        jet: r && effectif ? { d100: r.roll, effectif, ligne: locationLabel(hitLocationByShape(effectif, forme, cat), forme) } : null }]);
    }
    const annonce = !r || revele ? fenetre.ligne : undefined;
    return vue('incantation', [ligne(pc.casterId, fenetre.ligne.label, r && { ...castTestOf(r, cat), sl: r.slPropre ?? r.sl }, annonce, {
      masque: revele ? undefined : 'roll',
      critique: !!r && !!sort && incantationCritique(r, sort, cat),
      ...referencesDIncantation(sort, pc.spellId),
      mods: annonce?.mods,
      sources: annonce?.sources,
      modsDR: annonce && [...drDeLaDifficulte(annonce.difficulty, cat), ...(annonce.modsDR ?? [])],
      composition: annonce ? compositionDuJet(annonce) : undefined,
    }, cat)]);
  },
  opposition: (s, cat) => {
    const pcs = s.pendingCastOpposition;
    if (!pcs) return null;
    const lignes = rangees(pcs.participants, (p) => ligne(p.id, libelleDOppositionDeSort(pcs, cat), p.result?.oppose, p.ligne, { reference: referenceDuSujet(pcs.test), mods: p.ligne.mods }, cat));
    return vue('opposition', lignes, null, undefined, 'oppose');
  },
  testEtendu: (s, cat) => {
    const p = s.pendingExtendedTest;
    const rangees = p ? rangeesDuRoundCourant(p) : [];
    if (!p || !rangees.length) return null;
    return vue('testEtendu', rangees.map((r) => {
      const annonce = clampTarget(cibleDeLaRangee(p, r), getTestPolicy(cat));
      return ligne(porteurDeLaRangee(p, r), p.skillLabel, r.result && { ...r.result, target: annonce.target }, annonce, { id: r.id, reference: referenceDuSujet(p) }, cat);
    }));
  },
  cascade: (s, cat) => {
    const cur = etapeCourante(s);
    return cur && !cur.jet && !cur.participants && !cur.table && !cur.de ? lireEtape(s, cur, true, cat)[0] ?? null : null;
  },
  cascadeTirage: (s, cat) => {
    const cur = etapeCourante(s);
    return cur && !cur.jet && (cur.table || cur.de) ? lireEtape(s, cur, true, cat)[0] ?? null : null;
  },
  cascadeEnBande: (s, cat) => {
    const cur = etapeCourante(s);
    if (!cur?.participants) return null;
    const lectures = lireEtape(s, cur, true, cat);
    if (lectures.length === 1) return lectures[0];
    return vue('cascadeEnBande', lectures.flatMap((v) => v.lignes), null, cur.meta?.aggregateDRMods, 'oppose');
  },
  etalLot: (s) => s.pendingEtalLot && vue('etalLot', s.pendingEtalLot.participants.map((r) => ({
    genre: 'de', id: r.id, qui: null, de: r.label, jet: r.auMJ && s.net.gmSeat != null && !estLeMJ(s) ? null : { naturel: r.value, total: totalDuDe(r.spec, r.value), lecture: String(totalDuDe(r.spec, r.value)) },
  }))),
  enfoncerLaPorte: (s, cat) => s.pendingForceDoor && vue('enfoncerLaPorte', rangees(s.pendingForceDoor.participants, (p) => ligneFixe(p.id, 'bagarre', p.result, undefined, undefined, cat))),
  desengagement: (s, cat) => {
    const pd = s.pendingDisengage;
    if (!pd || pd.phase !== 'esquive') return null;
    return opposeBinaire('desengagement', { qui: pd.foeId, test: 'corps-a-corps', r: pd.atk }, { qui: pd.moverId, test: 'esquive', r: pd.def }, pd.result, jetFigeRevele(s, JET_FIGE.desengagement(pd)), cat);
  },
  fuite: (s, cat) => {
    const pd = s.pendingDisengage;
    if (!pd?.fuir) return null;
    const dos = fleeBackstab(pd);
    const touche = fleeTouche(pd);
    const lignes: LigneLue[] = [
      ...(dos ? [ligneFixe(dos.id, 'dans-le-dos', dos.result?.attackerDetail, undefined, undefined, cat)] : []),
      ...(touche ? [ligne(touche.id, libelleDuTestNomme(touche.test, cat), touche.jet, cibleDuLecteur(s, touche.id, (c) => ligneDuTestNomme(c, touche.test, cat)), { reference: referenceDuSujet(touche.test) }, cat)] : []),
    ];
    return vue('fuite', lignes);
  },
  soins: (s, cat) => {
    const p = s.pendingHeal;
    const attente = p && (soinSansTest(p.test, cat, p.roll, p.mode) || soinAEngager(p) ? libelleDuSoin(p.test, cat, p.roll, p.mode)
      : roundSansTest(s, p) ? t('heal.traitementSansTest') : null);
    if (p && attente) return vue('soins', [ligne(p.healerId, attente, null, null, {}, cat)]);
    return p && vue('soins', [ligneFixe(p.healerId, p.test, p.roll != null ? { ...cibleMesuree(p), roll: p.roll, sl: p.sl, success: p.success } : null, p, undefined, cat)]);
  },
  chirurgie: (s, cat) => {
    const p = s.pendingSurgery;
    return p && vue('chirurgie', [ligneFixe(p.healerId, p.test ?? 'guerison', p.roll != null
      ? { ...cibleMesuree(p), roll: p.roll, sl: p.sl, success: p.success } : null, p, undefined, cat)],
    null, undefined, p.drCible == null ? 'simple' : 'etendu');
  },
  corruption: (s, cat) => {
    const p = s.pendingCorruption;
    if (!p) return null;
    const hero = porteurParId(s, p.heroId);
    const gain = gainDeLExposition(p, cat);
    const fait = hero && gain > 0 ? faitDuGainDeCorruption(s, hero, gain, cat) : null;
    const libelle = refLabel('skills', p.test.skill, undefined, cat);
    const cible = cibleDuLecteur(s, p.heroId, (c) => ligneDuTestNomme(c, p.test, cat));
    return vue('corruption', [{ ...ligne(p.heroId, libelle, p.roll != null ? { ...cibleMesuree({ ...p, target: p.target ?? 0 }), roll: p.roll, sl: p.sl, success: p.success } : null, cible, { reference: referenceDuSujet(p.test) }, cat),
      ...(fait ? { faits: [fait] } : {}) }]);
  },
  test: (s, cat) => {
    const p = s.pendingTest;
    return p && vue('test', [ligne(p.actorId, libelleDuTestDeScene(p), p.roll != null ? { ...cibleMesuree(p), roll: p.roll, sl: p.sl, success: p.success } : null, p, { reference: referenceDuSujet(p.sujet), mods: p.mods, modsDR: surLeDR(s, p.actorId, { ...p, teste: designeDuSujet(p.sujet) }, p.roll != null ? p : null, cat), sources: p.sources, support: p.support }, cat)]);
  },
  activite: (s, cat) => {
    const pa = s.pendingActivity;
    return pa && vue('activite', [ligne(pa.heroId, pa.skillLabel, pa.roll != null ? { ...cibleMesuree(pa), roll: pa.roll, sl: pa.sl, success: pa.success } : null, pa.ligne,
      { reference: referenceDuSujet(pa.teste), mods: pa.ligne.mods, modsDR: surLeDR(s, pa.heroId, { ...pa, modsDR: pa.ligne.modsDR }, pa.roll != null ? pa : null, cat) }, cat)]);
  },
  chansonDeMarin: (s, cat) => s.pendingShanty && vue('chansonDeMarin', [ligneFixe(s.pendingShanty.singerId, 'chant', s.pendingShanty.result, undefined, undefined, cat)]),
  manoeuvreDuNavire: (s, cat) => s.pendingShipManeuver && vue('manoeuvreDuNavire', rangees(manoeuvreSansTest(s) ? [] : s.pendingShipManeuver.participants, (p) => rangeeDEquipage(s, p, cat))),
  tirDeBatterie: (s, cat) => {
    const p = s.pendingShipBattery;
    return p && vue('tirDeBatterie', rangees(p.participants, (r) => rangeeDEquipage(s, r, cat)), null, p.modsDR);
  },
};

/** Les flux qu'une étape-JET de cascade héberge, dans l'ordre de sa fenêtre : le sien, puis ceux des fenêtres qu'elle
 *  ouvre en son sein (`FENETRE_DU_JET`). */
const fluxDeLEtape = (jet: HostJet): readonly FlowKey[] => {
  const { flux, reactives = [] } = FENETRE_DU_JET[jet];
  return [flux, ...reactives.map((r) => r.flux)];
};

function etapeCourante(s: Jeu): CascadeStep | undefined {
  const p = s.pendingCascade;
  return p ? p.participants[p.cursor] : undefined;
}

/** Les faits d'une étape : ceux qu'elle a appliqués (`step.faits`), sinon, tant qu'elle attend sa validation, ceux que
 *  son annonce prévoit (`faitsAnnonces`). Deux prévisions n'en sont pas, faute d'être ce que « Continuer » applique sans
 *  dé : la fenêtre de Déviation prévoit la Blessure critique de l'option « Subir » quel que soit le choix posé
 *  (`faitsPrevusDuCritique`) ; la Maladresse tirée, ce que son application pose sans dé (`faitsPrevusDeLOups`), quand
 *  d'autres Oups en tirent un. Un fait stocké est un fait appliqué. */
export function faitsDeLEtape(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep): FaitApplique[] {
  if (step.faits || step.committed) return step.faits ?? [];
  if (step.deviation && step.options) return faitsPrevusDuCritique(s, step.deviation);
  return faitsAnnonces(s, step, catalogueDu(s));
}

/** Les faits qu'une étape publie : aucun tant que le jet figé d'une étape opposée n'est pas révélé
 *  (`jetFigeRevele`). */
function faitsPublies(s: Jeu, step: CascadeStep, faits: FaitApplique[] | undefined): { faits?: FaitApplique[] } {
  if (!faits?.length) return {};
  const masquee = !!step.meta?.opposed && !!stepOpposedFreeze(step) && !jetFigeRevele(s, JET_FIGE.cascade(step));
  return masquee ? {} : { faits };
}

function posteDeLEtape(ref: CascadeStep['stake'], cat: Catalogue) {
  if (!ref || !('key' in ref)) return undefined;
  if (ref.key.dataset === 'activite') return posteDeLActivite(ref.key.kind, cat);
  if (!ref.key.entryId || categorieDeLEntreeDeLEnjeu(ref.key, cat) !== 'psychologies') return undefined;
  const psy = entreeDe('psychologies', ref.key.entryId, cat);
  if (!psy?.stake || typeof psy.stake === 'string') return undefined;
  return { nom: psy.label, enjeux: psy.stake.map((issue) => ({
    ...issue, effet: interpolerLEnjeu(ref, issue.effet) ?? issue.effet,
  })) };
}

/** Le poste de l'Activité `id` et ses enjeux ; au `gibier` visé, il le nomme, et sa réussite est une prise. DSLF 121 l.15 */
function posteDeLActivite(id: string, cat: Catalogue, gibier?: string) {
  const activite = activityById(id, cat);
  if (!activite) return undefined;
  const enjeu = activite.stake;
  const enjeux = typeof enjeu === 'string' ? [{ genre: 'regle' as const, titre: '', effet: enjeu }] : enjeu;
  const vise = gibier === undefined ? undefined : entreeDe('trappings', gibier, cat);
  if (!vise?.gibier) return { nom: activite.label, enjeux };
  const { jours } = vise.gibier;
  return {
    nom: t('tp.postePrecise', { activite: activite.label, precision: vise.label }),
    enjeux: enjeux?.map((e) => (e.genre === 'reussite' ? { ...e, effet: t('tp.enjeuDePrise', { gibier: vise.label, jours }) } : e)),
  };
}

/** Les lignes d'une rangée de bande (`BatchParticipant`), avec les faits que son étape publie : appliqués, sinon, tant
 *  que sa bande attend sa validation, prévus (`faitsPrevusDeLaRangee`). Un Test combiné y ajoute sa seconde lecture
 *  (`secondReadOf`). LDB 12 l.206 */
function ligneDeBande(s: Jeu, step: CascadeStep, part: BatchParticipant, cat: Catalogue): LigneLue[] {
  const r = jete(part.result);
  const libelle = libelleDeRangee(part.teste, cat) ?? (porteurEnVue(s, part.id) ? part.label : undefined) ?? nomEnVue(s, part.id);
  const faits = part.faits ?? (step.committed ? undefined : faitsPrevusDeLaRangee(s, step, part));
  // L'activité qui motive le test est celle de cette rangée, y compris en activité supplémentaire.
  const visible = porteurEnVue(s, part.id);
  const activite = visible && typeof part.meta?.activityId === 'string' ? posteDeLActivite(part.meta.activityId, cat, typeof part.meta.gibier === 'string' ? part.meta.gibier : undefined) : undefined;
  const role = visible && part.roleId ? libelleDeRole({ roleId: part.roleId, essential: part.essential }, cat) : '';
  const poste = activite ?? (role ? { nom: role } : undefined);
  return [{ ...(poste ? { poste } : {}), ...(part.porteurDuMonde ? { porteur: part.porteurDuMonde } : {}),
    ...ligne(part.id, libelle ?? '', r, part, { reference: referenceDuSujet(part.teste), mods: part.mods, modsDR: surLeDR(s, part.id, part, r, cat), sources: cibleMesuree(part).sources, support: part.support, forcee: part.forcee }, cat), ...faitsPublies(s, step, faits) },
    ...(part.second ? [ligne(part.id, part.second.label, secondReadOf(part.second, r) ?? null, part.second, { reference: referenceDuSujet(part.second.teste), forcee: part.forcee }, cat)] : [])];
}

/** Le jet FIGÉ d'une étape opposée (`meta.opposed`) face à une réponse (sa ligne, puis celle de sa seconde lecture),
 *  révélé selon le calendrier (`jetFigeRevele`). */
function opposeDEtape(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep, [reponse, ...seconde]: LigneLue[], r: CascadeRoll | null, base: number | undefined, cat: Catalogue): JetLuEnVue {
  const flux = step.participants ? 'cascadeEnBande' : 'cascade';
  const opp = step.meta?.opposed;
  const fige = stepOpposedFreeze(step);
  if (!opp || !fige) return vue(flux, [reponse, ...seconde], null, undefined, estEtendue(step) ? 'etendu' : undefined);
  const revele = jetFigeRevele(s, JET_FIGE.cascade(step));
  const auteur = opp.attackerId && !porteurEnVue(s, opp.attackerId)
    ? { ...opp, attackerName: nomEnVue(s, opp.attackerId) ?? '' }
    : opp;
  const adversaire = ligne(opp.attackerId, libelleDuJetFige(auteur, cat), opp.aT, undefined, { id: 'adversaire', masque: revele ? opp.masque : 'roll', reference: referenceDuSujet(opp.test), modsDR: opp.modsDR }, cat);
  const jetDeReponse = reponse.genre === 'test' && reponse.jet;
  const naturel = r && jetDeReponse && jetPropre(r, true, jetDeReponse.forcee, cat);
  const test = naturel && hydrateTR({ ...naturel, base });
  const opposition = revele && test && !jetDeReponse.forcee ? oppositionEnVue(resoudreOppositionDeCascade(test, fige, base)) : null;
  const duel = vue(flux, [adversaire, reponse, ...seconde], opposition, undefined, estEtendue(step) ? 'etendu' : 'oppose');
  if (s.pendingCascade?.participants[s.pendingCascade.cursor] === step && !step.participants) {
    const marchandage = marchandageEnVue(s, step, revele && !!r, cat);
    if (marchandage) duel.marchandage = marchandage;
  }
  return duel;
}

function jetPropre(r: CascadeRoll | null, oppose: boolean, forcee: boolean | undefined, cat: Catalogue): CascadeRoll | null {
  return r && oppose ? { ...r, success: verdictNaturel(forcee ? { ...r, forcee: true } : r, getTestPolicy(cat)) } : r;
}

/** L'étape `step` telle qu'elle s'annonce avant son dé : sans les Vents Tourbillonnants que son porteur n'a pas perçus.
 *  LDB 46 l.181 */
function etapeAnnoncee(s: Jeu, step: CascadeStep, cat: Catalogue): CascadeStep {
  const vents = step.mods?.find((m) => m.ref?.category === 'ventsTourbillonnants');
  const lanceur = porteurParId(s, step.actorId ?? '');
  const sort = entreeDe('spells', String(step.meta?.sort), cat);
  if (!vents || step.result || step.target == null || (lanceur && sort && ventsAnnonces(s.battle?.windsOfMagic, lanceur, sort, false))) return step;
  const cible = avecModificateur(cibleDe({ ...step, target: step.target }), -vents.value);
  return { ...step, mods: step.mods!.filter((m) => m !== vents), ...cibleMesuree(clampTarget(cible, getTestPolicy(cat), cat)) };
}

/** Étape de cascade non hôte, courante puis au bilan. */
function lireEtape(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep, courante: boolean, cat: Catalogue): JetLuEnVue[] {
  if (step.participants) {
    if (step.meta?.opposed) return step.participants.filter((p) => p.refus == null).map((p) => opposeDEtape(s, step,
      ligneDeBande(s, step, { ...p, result: jetPropre(jete(p.result), true, p.forcee, cat) }, cat), jete(p.result), p.base, cat));
    const lignes = rangees(step.participants, (p) => ligneDeBande(s, step, p, cat));
    const taverne = mancheOpposeeDeTaverneEnVue(s, step, cat);
    const issue = taverne?.issue;
    const gagnant = issue?.gagnant === 'joueur' ? taverne?.joueurId : issue?.gagnant === 'adversaire' ? taverne?.adversaireId : null;
    const indexGagnant = lignes.findIndex((l) => l.qui === gagnant);
    const opposition = issue ? { gagnante: indexGagnant >= 0 ? indexGagnant : null, drNet: issue.drNet } : null;
    const sorte = estEtendue(step) ? 'etendu' : taverne ? 'oppose' : 'multiple';
    return [vue('cascadeEnBande', lignes, opposition, step.meta?.aggregateDRMods, sorte)];
  }
  if (step.refus != null) return [];
  if (step.target != null) {
    const r = jete(step.result);
    const annoncee = etapeAnnoncee(s, step, cat);
    const poste = step.actorId && porteurEnVue(s, step.actorId) ? posteDeLEtape(step.stake, cat) : undefined;
    const reponse = [{ ...(poste ? { poste } : {}), ...(step.porteurDuMonde ? { porteur: step.porteurDuMonde } : {}), ...ligne(step.actorId, step.rollLabel, jetPropre(r, !!step.meta?.opposed, step.forcee, cat), annoncee, { reference: referenceDuSujet(step.teste), ...(step.evaluation === 'seuil' ? { seuil: step.verdict } : {}), mods: annoncee.mods, modsDR: surLeDR(s, step.actorId, step, r, cat), sources: cibleMesuree(step).sources, support: step.support, forcee: step.forcee, critique: !!r && tablesPosees().critiques[step.kind]?.(s, step, cat) }, cat), ...faitsPublies(s, step, faitsDeLEtape(s, step)) },
      ...(step.second ? [ligne(step.actorId, step.second.label, secondReadOf(step.second, r) ?? null, step.second, { reference: referenceDuSujet(step.second.teste), forcee: step.forcee }, cat)] : [])];
    return [courante || step.meta?.opposed ? opposeDEtape(s, step, reponse, r, step.base, cat) : vue('cascade', reponse, null, undefined, estEtendue(step) ? 'etendu' : undefined)];
  }
  if (step.table) {
    const r = step.table.auMJ && !estLeMJ(s) ? null : step.table.result;
    const reference = { genre: 'table', id: step.table.tableId } as const;
    return [vue('cascadeTirage', [{ genre: 'table', qui: step.actorId ?? null, table: rencontreTiree(step, cat) ?? libelleDeTable(step, cat) ?? step.label ?? step.id,
      reference, jet: r ? { d100: r.roll, effectif: r.die, ligne: r.lines[0] ?? '' } : null, ...faitsPublies(s, step, faitsDeLEtape(s, step)) }])];
  }
  if (step.de) {
    const r = step.de.auMJ && !estLeMJ(s) ? null : step.de.result;
    return [vue('cascadeTirage', [{ genre: 'de', qui: step.actorId ?? null, de: libelleDuDe(step), jet: r ? { naturel: r.roll, total: r.total, lecture: lectureDuTotal(step.de, r.total, cat) } : null,
      ...faitsPublies(s, step, faitsDeLEtape(s, step)) }])];
  }
  return [];
}

/** Les conséquences de l'étape `step` quand elle ne porte aucune ligne de jet (`lireEtape`), par la même porte que les
 *  rangées (`faitsPublies`) : une étape sans jet les publie sur elle-même. */
export function consequencesDeLEtape(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep): ConsequenceEnVue[] {
  if (step.jet || lireEtape(s, step, true, catalogueDu(s)).length) return [];
  return (faitsPublies(s, step, faitsDeLEtape(s, step)).faits ?? []).map((f) => consequenceEnVue(s, f));
}

function jetsDeLaCascade(s: Jeu & Partial<CatalogueDeLaPartie>, cat: Catalogue): JetLuEnVue[] {
  const p = s.pendingCascade;
  if (!p) return [];
  if (p.cursor >= p.participants.length) return p.participants.filter((st) => !st.jet).flatMap((st) => lireEtape(s, st, false, cat).map((j) => ({
    ...j, lignes: j.lignes.map((l) => (l.genre === 'test' && st.label && st.label !== l.test ? { ...l, objet: st.label } : l)),
  })));
  const cur = p.participants[p.cursor];
  if (!cur) return [];
  if (!cur.jet) return lireEtape(s, cur, true, cat);
  return fluxDeLEtape(cur.jet).flatMap((f) => {
    const v = LECTEURS[f](s, cat);
    return v ? [v] : [];
  });
}

/** Les flux qu'une fenêtre déclare rendre (`ModalDef.flux`). */
function fluxDeLaFenetre(cle: string): readonly FlowKey[] {
  return (MODAL_DEFS as readonly ModalDef[]).find((d) => d.key === cle)?.flux ?? [];
}

/** Un fait appliqué tel que le groupe le voit : son porteur hors de vue n'est pas nommé, le ton suit son camp. */
function consequenceEnVue(s: Jeu, f: FaitApplique): ConsequenceEnVue {
  const { cible, camp: _camp, genre, valeur, ...detail } = f;
  const horsDeVue = !porteurEnVue(s, cible);
  return {
    genre, valeur, qui: horsDeVue ? null : cible, ...(horsDeVue ? { porteurHorsDeVue: true } : {}), ton: tonDuFait(f),
    ...(Object.keys(detail).length ? { detail } : {}),
  };
}

/** La ligne `m` d'un jet, chacun de ceux qui l'octroient (`by`) nommé tel que le groupe le connaît (`nomEnVue`). */
const auteursNommes = <M extends Pick<ModLine, 'by'>>(s: Jeu, m: M): M =>
  (m.by ? { ...m, by: m.by.map((a) => ({ ...a, label: a.label ?? (a.id === undefined ? undefined : nomEnVue(s, a.id) ?? undefined) })) } : m);

/** Le libellé de la ligne `m` d'un jet en vue, suivi de ceux qui l'octroient (`ModLine.by`), un nom que plusieurs portent dit
 *  une fois : « Soutien (Rex) ». */
export function libelleDeLaLigne(m: Pick<ModLine, 'label' | 'by'>): string {
  const noms = [...new Set((m.by ?? []).flatMap((a) => a.label ?? []))];
  return noms.length ? t('ecran.jet.octroyePar', { libelle: m.label, noms: noms.join(', ') }) : m.label;
}

/** LES JETS EN VUE de la fenêtre qui tient la main (`fenetreDuJeu`), dans l'ordre où elle les range, chacun avec au
 *  moins une ligne. Vide : aucune fenêtre, ou une fenêtre sans jet. */
export function jetsEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): JetEnVue[] {
  return jetsLus(s).filter((j) => j.lignes.length).map((lu) => ({ ...lu, lignes: lignesSousLesPrises(s, lu) })).map((j) => ({
    ...j,
    lignes: j.lignes.map(({ id, masque, reference, faits, jete: _jete, annonce: _annonce, ...l }, i): LigneDeJet => {
      const porteurHorsDeVue = l.qui !== null && !porteurEnVue(s, l.qui);
      const qui = porteurHorsDeVue ? null : l.qui;
      const quiUnique = qui && j.lignes.filter((r) => r.qui === qui).length === 1 ? qui : null;
      return {
        ...l, ...(l.genre === 'test' && l.mods ? { mods: l.mods.map((m) => auteursNommes(s, m)) } : {}), ...(l.genre === 'test' && l.sources ? { sources: l.sources.map((m) => auteursNommes(s, m)) } : {}),
        qui, id: id ?? quiUnique ?? `${j.flux}/${i}`, reference: reference ?? null, etat: masque ? 'masque' : l.jet ? 'revele' : 'aJouer',
        ...(porteurHorsDeVue ? { porteurHorsDeVue: true } : {}),
        ...(faits?.length ? { consequences: faits.map((f) => consequenceEnVue(s, f)) } : {}),
      };
    }),
  }));
}

/** Les chances, en pour cent, du Test en attente de la ligne `l`, ses sources d'Avantage et de Désavantage comptées ;
 *  `null` sans cible, ou le dé tombé. CRB 024 l.50-54 */
export function chancesDeLaLigne(l: Pick<Extract<LigneDeJet, { genre: 'test' }>, 'cible' | 'jet' | 'sources'>, cat: Catalogue): number | null {
  if (l.cible === null || l.jet) return null;
  const policy = getTestPolicy(cat);
  return Math.round(100 * probabiliteDeReussite((l.sources ?? []).reduce(avecSource, cibleDuTest(l.cible, 'intermediaire', 0, policy)), policy, cat));
}

/** Les lignes du jet `j`, celle où son porteur a pris une source avant le dé montrée telle que ce dé la comptera
 *  (`prisesEnAttente`) : ses malus levés, le bonus joué, l'Avantage de sa Chance, chaque source dite. CRB 021 l.652 ; CRB 025 l.9 ;
 *  PDTC 27 l.363 */
function lignesSousLesPrises(s: Jeu & Partial<CatalogueDeLaPartie>, j: JetLuEnVue): LigneLue[] {
  const vues = new Set<string>();
  return j.lignes.map((l) => {
    if (l.genre !== 'test' || l.jet || l.masque || l.qui === null || !l.annonce || vues.has(l.qui)) return l;
    vues.add(l.qui);
    const prises = FLOWS[j.flux].prisesEnAttente(() => s, l.id ?? l.qui);
    if (prises?.porteur !== l.qui || !prises.sources.length) return l;
    const cat = catalogueDu(s);
    const policy = getTestPolicy(cat);
    const { target, drComptes } = l.annonce;
    const cible = prises.sources.reduce(avecSource, cibleDuTest(target - (l.composition?.clamped ?? 0), 'intermediaire', 0, policy, drComptes));
    return { ...l, cible: seuilModule(cible, { solde: 0, dr: 0 }, policy, cat), sources: [...(l.sources ?? []), ...prises.sources] };
  });
}

function jetsLus(s: Jeu & Partial<CatalogueDeLaPartie>): JetLuEnVue[] {
  const fenetre = fenetreDuJeu(s);
  if (!fenetre) return [];
  const cat = catalogueDu(s);
  return fenetre.cle === 'cascade' ? jetsDeLaCascade(s, cat) : fluxDeLaFenetre(fenetre.cle).flatMap((f) => {
    const v = LECTEURS[f](s, cat);
    return v ? [v] : [];
  });
}

/** La charge du Test jeté `jet`, d'issue `r` (#4848), avant ce que le groupe en voit (`testJeteEnVue`). */
export function chargeDuJet(jet: JetDeTest, r: TestResult, origine: OrigineDuJet): TestJete {
  return {
    porteur: jet.porteur,
    reference: referenceDuSujet(jet.teste)!,
    issue: { roll: r.roll, cible: seuilDeReussite(r), dr: r.sl, reussi: r.success },
    ...origine,
  };
}

/** Les Tests jetés que `s` masque au groupe (jets figés), dans l'ordre de leurs lignes : une partie ouverte sur `s` les
 *  retient jusqu'à l'appel qui les révèle (`creerPartie`). */
export function testsJetesMasques(s: Jeu & Partial<CatalogueDeLaPartie>): TestJete[] {
  return jetsLus(s).flatMap((j) => j.lignes.flatMap((l) => (l.jete ? [l.jete] : [])));
}

/** Le Test jeté `jet` tel que le groupe le voit en `s` (#4848), `null` tant qu'une ligne ouverte de son porteur en masque
 *  le dé (jet figé). Un porteur hors de vue sort `null` ; une valeur que la ligne masque (marchand) sort masquée. */
export function testJeteEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, jet: TestJete): TestJete | null {
  const masquante = jetsLus(s).flatMap((j) => j.lignes)
    .find((l) => l.genre === 'test' && l.qui === jet.porteur && (l.masque || l.jet?.dr === null));
  if (masquante?.masque) return null;
  const porteur = jet.porteur !== null && !porteurEnVue(s, jet.porteur) ? null : jet.porteur;
  return { ...jet, porteur, ...(masquante ? { issue: { ...jet.issue, cible: null, dr: null } } : {}) };
}
