import type { PlayerText } from '../../i18n/playerText';
import type { HitLocation, Weapon, Combatant, EffectSource } from '../../engine/types';
import type { Condition } from '../../engine/flowCore';
import type { EntreeDuJournal, SourceDuFait } from '../../engine/journal';
import type { JetPourToucher } from '../../engine/items/armure';
import type { PartDeZone } from '../monde/zones';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { SortDeLIllusion } from '../../engine/ops/contexte';
import type { AttackResult, DerivationDeTouche } from '../../engine/modeDeCombat';
import type { CauseCoupCritique, CriticalResolved, OrigineCritique } from '../../engine/critical';
import type { IssueDeTest } from '../../engine/issueDeTest';
import type { CastResult } from '../../engine/magic';
import type { MissileResult } from '../../engine/testDeMagie';
import type { SuiteDeCorruption } from '../../engine/corruption';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { SuiteDeCoup, ToucheDeProjectile } from './coup';

// Psychologie de COMBAT (Peur/Terreur/Traits ciblés, LDB 21) : passes de DÉBUT et de FIN de Round —
//  étapes `kind:'psychologieDeCombat'` (cf. CascadeStep.psychologieDeCombat). LDB 21 l.9, l.25
/** CHARGE d'une étape d'AFFICHAGE de cascade (`CascadeStep.reveal`) : un jet SUBI / sur table /
 *  d'entretien dont le résultat (graine fixe) est montré au joueur après coup — il MONTRE le dé puis
 *  acquitte (pas de Chance). Le `kind` route le RENDU. */
export interface RevealEntry {
  kind: 'incantationImparfaite' | 'critique' | 'round' | 'mutation' | 'effet' | 'entreeEnScene';
  title: PlayerText;
  dice?: number; // d100/d10 à afficher (le jet), si pertinent
  lines: EntreeDuJournal[]; // détail (résultat, effets)
  /** Entrée de zone : la scène dont `lines` porte le `startMessage` (#2206). */
  sceneId?: string;
  /** Combattant CONCERNÉ par la révélation (victime du critique, lanceur de la Colère…) → portrait
   *  + nom dans la modale (« on sait toujours à qui ça s'applique »). Absent pour les entretiens de Round. */
  subjectId?: string;
  /** Auteur du coup (Coup Critique « infligé PAR ») → portrait + nom dans la modale (qui → arme → cible). */
  actorId?: string;
  /** Arme employée (Coup Critique). */
  weapon?: string;
  /** D'où naît la Blessure critique révélée (`estUnCoupCritique`) : titre, Seconde main (LDB 10 l.763-769). */
  origine?: OrigineCritique;
}
/** Ce qu'un porteur lié (`liesParLaCorruption`) doit à la source `origine` à l'instant `moment` : les Expositions qu'il en a
 *  subies lui-même et les Tests qu'il a joués, les siens comme ceux de ses liés. ADE3 70 l.45 */
export interface ExpositionDUnLie {
  porteurId: string;
  origine: string;
  moment: string;
  subies: number;
  tests: number;
}
/** Ce que la source d'un Test de Corruption impose et que ses étapes gardent, exposition → seuil → mutation (`CascadeStepMeta.corruption`). LDB 19 l.29-70 */
export interface CorruptionDue extends SuiteDeCorruption {
  /** Le nom de ce qui expose (`SourceDExposition.origine`). */
  origine?: string;
  /** Les Points en plus que coûte un échec (op `corruptionExposure.surEchec`). Salzenmund 24 l.28 */
  surEchec?: number;
  /** La mutation qu'impose l'échec du Test de seuil (op `corruptionExposure.mutation`). SYL 35 l.97 */
  mutation?: Id<'mutation'>;
}
/** L'illusion d'une Blessure critique, son Sort compris. RM 48 l.403-405 */
export type IllusionDeCritique = NonNullable<Extract<GameOp, { op: 'blessureCritique' }>['illusoire']> & { sort: SortDeLIllusion };

/** Ce que la règle qui impose une Blessure critique en dit. AA 85 l.58 ; AA 83 l.87 ; RM 48 l.403-405 */
export type CritiqueVoulu = Pick<DeviationCtx, 'severite' | 'entree' | 'sansFracture'> & { illusion?: IllusionDeCritique };

/** Une sévérité tirée deux fois : au choix, au choix entre le jet et ses chiffres inversés, ou imposée au plus bas.
 *  `choisit` : l'invocateur de l'effet qui la double, au lieu de l'attaquant. LDB 41 l.170 */
export interface GardeDeSeverite { mode: 'auChoix' | 'auPlusBas' | 'inversible'; choisit?: string }

/** Contexte d'un Critique (qui l'inflige + l'arme/sort en libellé) — modale enrichie + garde de sa sévérité.
 *  Forme identique au `ctx` d'`applyCriticalToTarget` : source UNIQUE du type. */
export interface DeviationCtx {
  attackerId?: string;
  attackerKind?: Combatant['camp'];
  weapon?: string;
  /** Arme RÉELLE de l'attaquant (≠ `weapon`, son libellé d'affichage) — permet au bus d'émettre `onCrit`
   *  d'un Critique OPPOSÉ / dévié avec les Atouts d'arme du porteur (Taillade → Hémorragique, #316). */
  weaponObj?: Weapon;
  /** Le Sort dont l'Incantation critique inflige la Blessure. LDB 46 l.30 */
  sourceSpellId?: string;
  /** La garde de la sévérité tirée deux fois (`combat/arme.gardeDuCritique`) ; absente, un seul jet.
   *  LDB 41 l.170 ; AA 86 l.57 ; CRB 086 l.304 */
  critTwice?: GardeDeSeverite;
  /** Ce que la règle qui impose la Blessure, ou l'arme qui l'inflige, ajoute au jet du Tableau des Critiques.
   *  AA 85 l.58 ; ADE II 21 l.147 */
  severite?: number;
  /** La Blessure que la règle nomme, sans jet. AA 83 l.87 */
  entree?: string;
  /** La Blessure ne brise aucun os. PDTC 27 l.113 */
  sansFracture?: true;
  /** Le coup qui porte le Critique, pour le marin d'un Critique de coque à l'Équipage (MDG 68 l.20). */
  coup?: CoupDeTouche;
  /** Le sort lancé qui frappe, cause de la mort que la Blessure donne. VDM 63 l.267 */
  source?: EffectSource;
  /** Les Blessures du coup, que lit l'après d'un Critique. #316 */
  woundsDealt?: number;
  /** L'emplacement de coque que frappe la perte hors d'un coup d'où naît le Critique. DPG 30 l.151 */
  emplacement?: DerivationDeTouche['emplacement'];
  /** Les Types des Dégâts de la perte hors d'un coup d'où naît la Blessure. LDB 85 l.298 ; CRB 115 l.202 */
  typesDesDegats?: readonly string[];
}

/** La décision prise sur UNE Blessure critique d'un coup, au rang de son append (#1426 ; LDB 63 l.30) :
 *  `crit` = la Blessure tirée à sa fenêtre ; `deviation` = la voie tranchée ; `auto` = tranchée par
 *  l'automate (`tenuParUnHumain` faux), sa révélation reste due ; `etape` = l'étape de la fenêtre qui l'a tranchée,
 *  qui reçoit les faits de la Blessure quand la reprise les applique (#4574). */
export interface DecisionDeCritique {
  crit?: CriticalResolved;
  deviation?: 'devier' | 'subir';
  auto?: true;
  etape?: string;
}

/** LE COUP qu'une fenêtre de Blessure critique suspend, et que sa reprise RÉ-ENTRE avec les décisions
 *  tranchées (#1426 ; #1595 c.6220635824) — union discriminée par `mode` :
 *  - `melee` : un coup d'arme, `res`/`weapon` figés → la reprise rejoue `applyAttackResult` (son
 *    « tail » décision-indépendant — riposte/triggers/ammo… — tourne ainsi une seule fois) ;
 *  - `projectile` : une touche de Projectile magique → la reprise rejoue son application ;
 *  - `sansJet` : une touche sans jet propre (`ToucheSansJet`) → la reprise ré-entre son seul pipeline
 *    (MDG 68 l.20 ; LDB 63 l.30). */
export type CoupSuspendu =
  | CoupDeTouche
  | {
      mode: 'sansJet';
      sansJet: ToucheSansJet;
      weapon?: never;
      res?: never;
      suite?: never;
      touche?: never;
    };

/** Le coup suspendu qu'une reprise ré-entre : un coup d'arme y porte ce qui l'a admis (`SuiteDeCoup.passe`). */
export type CoupAReprendre = Exclude<CoupSuspendu, { mode: 'melee' }> | (Extract<CoupSuspendu, { mode: 'melee' }> & { suite: SuiteDeCoup });

/** Le coup d'une touche, arme ou Projectile magique. */
export type CoupDeTouche =
  | {
      mode: 'melee';
      weapon: Weapon;
      res: AttackResult;
      /** Ce que l'appelant fera APRÈS le coup (#1508) : la DÉVIATION est une fenêtre DE PLUS sur le même
       *  coup, et cette donnée porte jusqu'à la reprise d'après-déviation la chaîne de balayage en cours
       *  et l'Action d'une frappe gratuite. */
      suite?: SuiteDeCoup;
      touche?: never;
      sansJet?: never;
    }
  | {
      mode: 'projectile';
      /** La touche, ses Dégâts APRÈS le registre « après la touche » (sauvegardes, Martyr) : la reprise
       *  ne le rejoue pas. Ce que l'appelant fera APRÈS elle (son `rebond`) y voyage. */
      touche: ToucheDeProjectile;
      weapon?: never;
      res?: never;
      suite?: never;
      sansJet?: never;
    };

/** La touche que sa cible encaisse sans qu'un jet lui soit propre, calculée contre ELLE : le marin d'un Critique de coque
 *  à l'Équipage, la cible secondaire d'une aire, celle d'un Oups, d'un `weaponHit`, d'une Empoignade ; `attackerId` nul
 *  sans auteur. `source` : l'entité que le journal nomme. `onHit` : le jet et l'issue que lisent les effets de touche de
 *  son arme, dus à son application. Donnée SÉRIALISABLE, que sa reprise ré-entre. `critiqueSansTouche` : le seul Critique qu'elle
 *  inflige, celui d'un échange perdu ; `avantLeCoup` : l'instantané de sa cible avant l'échange, par sa clé dans
 *  `critiquesSuspendus` ; sans elle, il se prend à l'application. MDG 68 l.20 ; LDB 85 l.360-361 ; LDB 62 l.252 ;
 *  AA 49 l.17 ; LDB 14 l.3, l.30, l.34, l.161 ; LDB 17 l.32 ; MDG 56 l.155-158 */
export type ToucheSansJet = CoupDeTouche & {
  attackerId: string | null;
  targetId: string;
  source?: SourceDuFait;
  onHit?: { jet: JetPourToucher; issue?: IssueDeTest };
  critiqueSansTouche?: CritiqueSansTouche;
  avantLeCoup?: string;
};

/** Le coup que sa nouvelle Localisation à tirer suspend, avec les deux camps que sa reprise ré-entre.
 *  LDB 18 l.53 ; AA 45 l.11 */
export type CoupALocaliser = CoupAReprendre & { attackerId: string; targetId: string };

/** La Blessure critique sans touche que sa Localisation à tirer suspend. LDB 14 l.3 ; LDB 18 l.53 ; LDB 46 l.30 */
export interface CritiqueSansTouche {
  attackerId?: string;
  weapon?: string;
  weaponObj?: Weapon;
  /** Le sort lancé qui frappe. VDM 63 l.267 */
  source?: EffectSource;
  /** Le jet qui cause le Critique. LDB 63 l.76 */
  roll: number;
  cause: CauseCoupCritique;
}

/** Déviation Critique en attente (LDB 63 l.30) : une victime a subi une Blessure Critique — Coup
 *  Critique OU dépassement — à une localisation où elle porte de la PA ; elle choisit Dévier (sacrifie
 *  1 PA, ignore le Critique, subit les Blessures recalculées PA−1) ou Subir. Union discriminée par `mode` :
 *  le `CoupAReprendre` (`melee`, `projectile`), que la reprise ré-entre ; `self` : auto-contenu (Test
 *  opposé, Critique imposé, perte hors d'un coup), le résolveur applique directement déflexion vs Critique tiré, sans rejouer aucun coup.
 *  Le Critique PRÉ-TIRÉ (`crit`, graine figée) est affiché sur la modale ET appliqué tel quel sur Subir. */
export type PendingDeviation =
  | (CoupAReprendre & {
      attackerId: string;
      targetId: string; // victime du Critique (cible réelle, y compris un tir dévié)
      crit: CriticalResolved;
      /** Les Blessures critiques du coup déjà tranchées, avant celle-ci (#1595 c.6220635824). */
      decides: readonly DecisionDeCritique[];
      reveal: RevealEntry;
      resumeAfter: boolean;
    })
  | {
      mode: 'self';
      attackerId: string;
      targetId: string;
      location: HitLocation; // LDB 18 l.53, l.55
      crit: CriticalResolved;
      origine: OrigineCritique;
      overkill: number; // dépassement (LDB 18 l.17)
      reveal: RevealEntry;
      resumeAfter: boolean;
      ctx: DeviationCtx;
      illusion?: IllusionDeCritique;
    };

/** Le dé de SÉVÉRITÉ d'une Blessure critique, à tomber à son étape (#942 L4) : la charge, sérialisable (coop), que le pli
 *  de l'étape change en `PendingDeviation` sur le dé tombé. Même union : un `CoupAReprendre` que la reprise ré-entre, ou
 *  `self`, auto-contenu. */
export type PendingCritSeverity = {
  attackerId: string;
  targetId: string;
  location: HitLocation; // LDB 18 l.53, l.55
  overkill: number; // dépassement (LDB 18 l.17) — porté en `mod` par la déclaration
  origine: OrigineCritique;
  /** La garde de la sévérité double l'étape (`critTwice`, LDB 41 l.170) ; `severite` s'ajoute au jet (ADE II 21 l.147). */
  ctx: DeviationCtx;
} & (
  | (CoupAReprendre & {
      /** Les Blessures critiques du coup déjà tranchées, avant celle-ci (#1595 c.6220635824). */
      decides: readonly DecisionDeCritique[];
    })
  | { mode: 'self'; illusion?: IllusionDeCritique }
);
/** La Blessure critique dont la cible peut encore changer la garde avant son dé : l'étape `etapeId` qu'ouvrira sa réponse, sa Déviation
 *  `offerte` ou non. ADE3 84 l.11 */
export interface SeveriteAReposer { etapeId: string; offerte: boolean; severite: PendingCritSeverity }
/**
 * LE REBOND d'un Projectile « Attaques en chaîne » (op `chain`, `LDB 47 l.338`) en DONNÉE (#1508) : ce
 * que l'appelant fera APRÈS la touche, porté PAR la touche. Une fenêtre ouverte sur la cible (sauvegarde
 * `LDB 85 l.98`, Déviation Critique `LDB 63 l.30`) l'emporte dans sa charge, et c'est la reprise qui le
 * JOUE — sur les PB que cette fenêtre vient de fixer, jamais sur ceux d'avant elle.
 *
 * `res` est le jet ORIGINAL du lancement : chaque maillon RÉ-ÉVALUE ses Dégâts depuis lui
 * (`evaluateMissile`), jamais depuis le résultat déjà atténué de la cible précédente (Résistance à la
 * Magie, re-localisation d'un Critique). `prev` n'est pas un champ : c'est le `targetId` de la touche
 * qui porte ce rebond. `hopTiles`/`initialRange` sont en CASES (résolues à l'ouverture). Tout est
 * JSON-sérialisable : le rebond voyage sur l'étape.
 */
export interface RebondDeChaine {
  /** Cibles déjà touchées par ce lancement — « il rebondit sur une AUTRE cible ». */
  hitIds: string[];
  /** Rebonds DÉJÀ joués (0 pour la touche initiale). */
  bounce: number;
  maxBounces: number;
  hopTiles: number;
  initialRange: number | null;
  /** La ligne droite du lanceur à la première cible, que suit un Projectile qui traverse (`chain.enLigne`). LDB 48 l.43 */
  ligne?: PartDeZone[];
  /** Ce que la cible touchée doit vérifier pour que le Projectile la quitte. LDB 47 l.338 ; CRB 070 l.467 */
  when: Condition;
  /** Ce que chaque saut ajoute aux Dégâts du précédent. CRB 070 l.467 */
  degatsParSaut?: number;
  res: CastResult & Partial<MissileResult>;
}
