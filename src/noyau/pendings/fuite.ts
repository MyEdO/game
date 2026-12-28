import type { EffectSource } from '../../engine/types';
import type { LaissezPasser } from '../../engine/actesReconnus';
import type { Pt } from '../monde/path';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { OpsCtxGele } from '../../engine/ops/contexte';
import type { AttaqueDue } from './attaque';
import type { FreeAttackFreeze } from './gels';
import type { Suite } from './cloture';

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
  offre: Pick<AttaqueDue, 'freeManeuverId' | 'weaponUid' | 'coutPaye'> & { reach?: number; forceMelee?: boolean };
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
