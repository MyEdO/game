import type { HitLocation, Weapon, LigneDeModificateur } from '../../engine/types';
import type { TestResult } from '../../engine/tests';
import type { AttackComposition } from '../../engine/modificateursDAttaque';
import type { AttackResult, DefenseMode, LignesDeDefense, NouvelleLocalisation, AttackOptions } from '../../engine/modeDeCombat';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import type { ReactionDeBouclier } from './test';
import type { SuiteDeDefense } from './coup';
import type { PendingBase } from '../fluxDeJet/contrat';

/** LA DÉFENSE DUE à un coup, que porte l'étape qui la joue (`CascadeStepMeta.defense`) : le jet d'attaque figé (`atk`), la
 *  réaction choisie avant le dé, et ce que le coup fera une fois opposé (`suite`). Le jet du défenseur est celui de
 *  l'étape. LDB 13 l.123 */
export interface DefenseDue {
  attackerId: string;
  defenderId: string; // qui jette la défense
  /** Le véhicule que le coup touche, quand `defenderId` s'oppose à sa place (`quiDefend`). DPG 28 l.23 ; EW 19 l.116 */
  cibleId?: string;
  weapon: Weapon; // arme de l'attaquant, figée
  location: HitLocation | null; // Localisation visée
  atk: TestResult; // jet d'attaque figé, sans les DR qui ne comptent qu'au Test opposé (`atkCompo.modsDR`)
  mode: DefenseMode; // réaction choisie (défaut = bestDefenseMode) ; 'substituee' = une autre Compétence (mêlée)
  /** Arme de parade choisie (uid d'ItemInstance) ; absent = `defaultParryWeapon`. */
  parryWeaponUid?: string;
  /** La Compétence substituée à Corps à corps (`mode: 'substituee'`), figée à l'ouverture ou au choix de l'option ; sa valeur
   *  se relit au jet (`defenseSubOf`). LDB 09 l.105, l.207, l.287 ; CRB 021 l.262 ; DPG 28 l.23 */
  competenceSubstituee?: RefDesignee;
  /** Modes de réaction OFFERTS : contre un tir (LDB 14 l.40/44, 62 l.305 :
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
   *  (AA 45 l.37-39) ; `dmgProxy` = ce qui change les Dégâts sans toucher au jet (`dmgProxyDuCoup`, LDB 14 l.181 ; CRB 115 l.220). */
  env?: LigneDeModificateur[];
  withhold?: boolean;
  dmgProxy?: AttackOptions['dmgProxy'];
  /** Difficulté FIGÉE du jet d'attaque (#1153 L4), jeté avec un contexte (flanc, dos, distance) que l'étape ne rejoue pas. */
  atkCompo?: AttackComposition;
  /** La même, du jet de défense : son étape la monte (`etapeDeDefense`), un ajout d'un seul usage y reste quand le dé l'a pris. LDB 12 l.40 */
  defCompo?: AttackComposition;
  /** Lignes de contexte de la défense, par mode (`defenseEnv`), FIGÉES à l'ouverture de l'étape : son jet se monte
   *  avec elles. LDB 14 l.79, l.182 ; CRB 024 l.31 */
  defenseEnv: LignesDeDefense;
  /** Nouvelle Localisation du jet d'attaque piloté (`openSurfacedDefense`). LDB 18 l.53 ; AA 45 l.11 */
  critLocation?: NouvelleLocalisation;
  /** Le défenseur renonce à s'opposer : aucun jet, il compte sans défense (`coupSansOpposition`). CRB 036 l.187 */
  renonce?: true;
  /** Rien n'oppose le coup, montré avant d'être porté : l'étape n'a pas de dé (`ouvrirLaRelanceDuCoup`). LDB 48 l.195 */
  sansOpposition?: true;
  /** Réaction de Porte-Bouclier (variante AA 86 l.79) déclarée par le défenseur pour CETTE défense au
   *  Bouclier : 'degats' = causer des Dégâts « comme s'il s'agissait de son Action » ; 'repousser' = repousser
   *  l'attaquant de 2 m et se désengager. Appliquée à l'Appliquer (`applyShieldReaction`), coût débité alors. */
  shieldReaction?: ReactionDeBouclier;
  /** Riposte (LDB 10 l.1033) : `false` = refusée ; absente = déclarée. */
  riposte?: boolean;
  /** CE QUE LA FERMETURE JOUERA (#1858) : déclaré par le producteur qui ouvre la fenêtre, jamais patché
   *  après coup ni deviné à la fermeture. */
  suite: SuiteDeDefense;
}

/** La défense qui tient la main, son étape lue : ce qu'elle doit, son jet (`def`), l'issue du coup qu'il oppose, et ce que ses
 *  influences y ont fait. DÉRIVÉE de l'étape (`defenseDeLEtape`), jamais rangée. */
export interface DefenseEnCours extends DefenseDue, Pick<PendingBase, 'relanceImposee' | 'rerolled' | 'forcee' | 'fixed'> {
  /** L'étape qui la joue : le `pid` de ses gestes. */
  etapeId: string;
  /** Le jet du défenseur ; `null` tant qu'il n'est pas tombé, ou sans jet. */
  def: TestResult | null;
  /** L'issue du coup ; `null` tant que le dé du défenseur est dû. */
  result: AttackResult | null;
}
