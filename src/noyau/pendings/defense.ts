import type { HitLocation, Weapon, LigneDeModificateur } from '../../engine/types';
import type { TestResult } from '../../engine/tests';
import type { AttackComposition, AttackResult, DefenseMode, LignesDeDefense, NouvelleLocalisation, AttackOptions } from '../../engine/combat';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import type { ReactionDeBouclier } from './test';
import type { SuiteDeDefense } from './coup';

/** Défense réactive : un ennemi (IA) a figé son jet d'attaque (`atk`) contre un héros ;
 *  le joueur choisit le mode, lance SA défense (`def`), peut la relancer (Chance = défense
 *  uniquement), puis applique. `atk` est figé et n'est JAMAIS relancé. Le tour de l'IA est
 *  suspendu tant que `pendingDefense` est non-null. */
export interface PendingDefense {
  attackerId: string; // ennemi
  defenderId: string; // qui jette la défense
  /** Le véhicule que le coup touche, quand `defenderId` s'oppose à sa place (`quiDefend`). DPG 28 l.23 ; EW 19 l.116 */
  cibleId?: string;
  weapon: Weapon; // arme active de l'attaquant, figée
  location: HitLocation | null; // visée par l'IA (absente tant qu'aucune localisation choisie → null)
  atk: TestResult; // jet d'attaque figé (rollMeleeAttacker)
  mode: DefenseMode; // réaction choisie (défaut = bestDefenseMode) ; 'substituee' = une autre Compétence (mêlée)
  /** Arme de parade choisie (uid d'ItemInstance) ; absent = `defaultParryWeapon`. */
  parryWeaponUid?: string;
  /** La Compétence substituée à Corps à corps (`mode: 'substituee'`), figée à l'ouverture ou au choix de l'option ; sa valeur
   *  se relit au jet (`defenseSubOf`). LDB 09 l.105, l.207, l.287 ; CRB 021 l.262 ; DPG 28 l.23 */
  competenceSubstituee?: RefDesignee;
  /** Modes de réaction AUTORISÉS — limite le segmented control de la modale : contre un tir (LDB 14 l.40/44, 62 l.307 :
   *  Esquive seule à Bout Portant, Parade seule avec bouclier Protectrice 2+), ou en mêlée pour un défenseur battu
   *  (CRB 021 l.63 : Esquive seule). Absent = Parade/Esquive libres. `distanceTiles` sert au breakdown Projectiles
   *  (finishRanged). */
  modes?: ('parade' | 'esquive')[];
  /** L'attaquant feinte : la défense se fait dans la Compétence substituée (`competenceSubstituee`), seule offerte.
   *  CRB 021 l.262 */
  feinte?: true;
  distanceTiles?: number;
  /** Contexte d'OPPOSITION de l'attaque figée, transporté À L'IDENTIQUE de l'appel inline
   *  (`resolveAttack` → `resolveMelee`/`finishMelee`) : sans lui, la MÊME attaque n'infligerait pas les
   *  mêmes Dégâts selon qu'elle traverse ou non la fenêtre.
   *  `env` = modificateurs de scène/situation du breakdown d'attaque ; `withhold` = « Retenir ses coups »
   *  (AA 07 l.59-61) ; `dmgProxy` = ce qui change les Dégâts sans toucher au jet (`dmgProxyDuCoup`, LDB 14 l.183 ; CRB 115 l.220). */
  env?: LigneDeModificateur[];
  withhold?: boolean;
  dmgProxy?: AttackOptions['dmgProxy'];
  /** Difficulté FIGÉE du jet d'attaque (#1153 L4) : le jet est roulé À L'OUVERTURE, avec un contexte
   *  (flanc/dos, distance) que la fenêtre ne rejoue pas — `flankRear` n'est même pas un champ du
   *  pending. Sans elle, la ligne d'attaque affichée après la défense annoncerait une autre
   *  Difficulté que celle qui a fait sa cible. */
  atkCompo?: AttackComposition;
  /** Lignes de contexte de la défense, par mode (`defenseEnv`), FIGÉES à l'ouverture de la fenêtre : toute influence
   *  (Chance, Résilience, dé choisi, inversion) rejoue la défense avec elles. LDB 14 l.79, l.184 ; CRB 024 l.31 */
  defenseEnv: LignesDeDefense;
  /** Nouvelle Localisation du jet d'attaque piloté (`openSurfacedDefense`). LDB 18 l.53 ; AA 07 l.32 */
  critLocation?: NouvelleLocalisation;
  def: TestResult | null; // null = pas encore défendu ; écrasé par Chance
  /** Le lanceur qui a payé la relance de `atk` (`PendingBase.relanceImposee`). LDB 48 l.197 */
  relanceImposee?: string;
  /** Le défenseur renonce à s'opposer : aucun jet, il compte sans défense (`coupSansOpposition`). CRB 036 l.187 */
  renonce?: true;
  result: AttackResult | null; // calculé par finishMelee après « Défendre »
  /** Relance par Chance déjà effectuée (1 max/Test, LDB 12 l.40). */
  rerolled?: boolean;
  /** Défense forcée par Résilience (LDB 17 l.68) → le joueur peut CHOISIR la valeur du dé. */
  forcee?: true;
  /** Dé FIXÉ par le joueur (option « Dés fixés », `PendingBase.fixed`). */
  fixed?: boolean;
  /** Réaction de Porte-Bouclier (variante AA 13 l.84) déclarée par le défenseur pour CETTE défense au
   *  Bouclier : 'degats' = causer des Dégâts « comme s'il s'agissait de son Action » ; 'repousser' = repousser
   *  l'attaquant de 2 m et se désengager. Appliquée à l'Appliquer (`applyShieldReaction`), coût débité alors. */
  shieldReaction?: ReactionDeBouclier;
  /** Riposte (LDB 10 l.1037) : `false` = refusée ; absente = déclarée. */
  riposte?: boolean;
  /** CE QUE LA FERMETURE JOUERA (#1858) : déclaré par le producteur qui ouvre la fenêtre, jamais patché
   *  après coup ni deviné à la fermeture. */
  suite: SuiteDeDefense;
}
