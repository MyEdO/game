import type { EffectSource } from '../../engine/types';
import type { LaissezPasser } from '../../engine/actesReconnus';
import type { RaisonDuRefus } from '../../engine/journal';
import type { Pt } from '../monde/path';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { OpsCtxGele } from '../../engine/ops';
import type { TestResult, JetPose } from '../../engine/tests';
import type { AttackResult } from '../../engine/combat';
import type { RollParticipant } from '../rollFlowFactory';
import type { TestNomme } from '../../engine/reglesChiffrees';
import type { IssueOpposee, PendingAttack } from './attaque';
import type { FreeAttackFreeze } from './gels';
import type { Suite } from './cloture';

/** Désengagement en attente (LDB 15 l.43-68) : un MENU de choix (phase 'choix') —
 *  Sacrifier l'Avantage / Esquiver / Fuir / Renoncer — puis le Test d'Esquive (phase 'esquive'). */
export interface PendingDisengage {
  moverId: string; // héros qui se désengage (actif)
  foeId: string; // adversaire de référence (meilleure CC) pour l'Esquive et la Fuite
  canSacrifice: boolean; // option « Utiliser l'Avantage » ouverte (`peutSacrifierLAvantage`)
  /** Raison qui ferme l'Esquive (`refusDEsquiveDeDesengagement`, `noyau/combat/desengagement.ts`). Absente = ouverte. */
  refusEsquive?: RaisonDuRefus;
  /** Fuite ouverte (`peutFuir`, LDB 15 l.61). Absente = ouverte. */
  canFuir?: boolean;
  /** Ce qui admet le coup dans le dos que l'adversaire de la Fuite porte (`trancherLeCoupDeLaFuite`). LDB 15 l.63 */
  coup?: LaissezPasser;
  /** Représentation (Acrobaties) offerte au lieu de l'Esquive (`acrobatiesOffertes`). CRB 035 l.49 */
  acrobaties?: true;
  /** Le Test se fait en Représentation (Acrobaties), réglé `jetRegler('desengagement', 'acrobaties', …)`. CRB 035 l.49 */
  parAcrobaties?: true;
  phase: 'choix' | 'esquive' | 'fuir'; // 'choix' = menu ; 'esquive' = Test d'Esquive ; 'fuir' = coup dans le dos SUBI + Test `fuite` influençable
  atk: TestResult | null; // Esquive : jet de Corps à corps du foe, tombé avec elle puis figé (jamais relancé)
  def: TestResult | null; // Esquive : jet d'Esquive du mover
  result: IssueOpposee | null; // 'egalite' = égalité parfaite du Test opposé → statu quo
  /** « Fuir » (l.63-66) : les DEUX jets de la fuite, en slots du flux MULTI hétérogène `flee` —
   *  le coup dans le dos du FRAPPEUR (`backstab`) puis le Test de la fiche `fuite` du FUYARD (`touche`). Chaque
   *  slot porte son propre cycle d'influence et son `interactive` (le contrôleur de SON acteur).
   *  `jetValider('fuite')` applique le tout (attaque canonique + Brisé + libération/Course). */
  fuir?: { participants: FleeSlot[] };
  /** Le lanceur qui a payé la relance de `atk` (`PendingBase.relanceImposee`). LDB 48 l.197 */
  relanceImposee?: string;
  /** Relance par Chance de l'Esquive déjà effectuée (1 max/Test, LDB 12 l.40). */
  rerolled?: boolean;
}

/** Slot « coup dans le dos » (LDB 15 l.63) : attaque de Corps à corps NON opposée du FRAPPEUR,
 *  +20 (dos tourné). `result` = l'`AttackResult` COMPLET (Critique, localisation, Dégâts, Avantage,
 *  Frappe Mortelle) — appliqué par l'applicateur canonique d'attaque. */
export interface FleeBackstabSlot extends RollParticipant {
  kind: 'backstab';
  result: AttackResult | null;
}
/** Slot du Test de la fiche `fuite` du FUYARD (LDB 15 l.66). */
export interface FleeToucheSlot extends RollParticipant {
  kind: 'touche';
  /** Test de la fiche `fuite`, posé à l'ouverture (`testDeRegle`). */
  test: TestNomme;
  jet: JetPose | null;
}
export type FleeSlot = FleeBackstabSlot | FleeToucheSlot;

/** Une Charge de cavalerie de choc en cours (`combat/chargeDeChoc.ts`) : d'où le couple s'est élancé, ce qu'il lui reste de
 *  chemin et de Mouvement (`portee`, celui de l'élan), les créatures qu'il a passées, et celle qui frappe avant d'encaisser
 *  (`riposteDe`). `offre` : l'attaque de l'approche et ce qu'elle a coûté. AA 09 l.86-90 */
export interface ChargeDeChoc {
  chargeurId: string;
  cibleId: string;
  depart: Pt;
  chemin: Pt[];
  portee: number;
  budget: number;
  passees: string[];
  offre: Pick<PendingAttack, 'freeManeuverId' | 'weaponUid' | 'coutPaye'> & { reach?: number; forceMelee?: boolean };
  riposteDe?: string;
  /** Ce qui admet son renversement. LDB 40 l.25-31 */
  passe?: LaissezPasser;
}
/** Une file de frappes accordées en cours (`combat/gratuites.poursuivreLesFrappes`) : celles qui restent à jouer, dans l'ordre, et
 *  la suite que joue sa fin. Chaque frappe porte son frappeur, les corps entre lesquels il choisit, la clé d'imputation
 *  (`freeAttacksThisRound`), le Flow qui l'accorde, son entité `source` et le Test de l'auteur qu'elle peut lire ; `prendLAction` : ce qui
 *  prend l'Action de son frappeur, qui la porte ou la garde ; `arretSansCible` : sa cible
 *  hors jeu, la file s'arrête là, sans sa fin ; `apresLeCoup` : elle suit la manœuvre de son frappeur. JSON-sérialisable : elle voyage dans sa clôture. CRB 035 l.57 ; #7491 */
export interface FileDeFrappes {
  frappes: { frappeurId: string; cibles: string[]; cle: string; label: string; flow: Flow; jetDeLAuteur?: OpsCtxGele['jetDeLAuteur']; source?: OpsCtxGele['source']; prendLAction?: EffectSource; arretSansCible?: true; designee?: true; apresLeCoup?: FreeAttackFreeze['apresLeCoup'] }[];
  fin: Suite;
}

/** Slot du coup dans le dos de la phase 'fuir' (undefined hors de cette phase). */
export function fleeBackstab(pd: PendingDisengage): FleeBackstabSlot | undefined {
  return pd.fuir?.participants.find((s): s is FleeBackstabSlot => s.kind === 'backstab');
}
/** Slot du Test `fuite` du fuyard (retiré une fois le coup dans le dos résolu sans Blessure). */
export function fleeTouche(pd: PendingDisengage): FleeToucheSlot | undefined {
  return pd.fuir?.participants.find((s): s is FleeToucheSlot => s.kind === 'touche');
}
/** Le Test `fuite` est-il dû ? LDB 15 l.66 : seulement si le coup dans le dos a fait perdre des PB. */
export function fleeToucheDu(pd: PendingDisengage): boolean {
  const r = fleeBackstab(pd)?.result;
  return !!r?.hit && (r.woundsLost ?? 0) > 0;
}
