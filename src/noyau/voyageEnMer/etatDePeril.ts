import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { hasCondition} from '../../engine/conditions';
import { hullShipSize } from '../../engine/coque';
import { RULE_REF } from '../../engine/ruleRefs';
import { findSeaHazard, penaliteDEmpetrement, type SeaHazardDef } from '../../engine/seaPerils';
import type { Combatant, LigneDeDR } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { sourceDeLEtat } from '../../engine/poseDesEtats';

/** Les États que les périls en mer laissent à la coque. MDG 67 l.9, l.21-27 */
export const ECHOUE = 'echoue';
export const EMPETRE_NAVIRE = 'empetre-navire';

/** Le péril que l'État `id` de la coque `coque` désigne ; `undefined` sans cet État. MDG 67 l.9, l.21-27 */
export function perilDeLEtat(coque: Combatant, id: typeof ECHOUE | typeof EMPETRE_NAVIRE, cat: Catalogue): SeaHazardDef | undefined {
  const perilId = hasCondition(coque, id, cat) ? sourceDeLEtat(coque, id) : null;
  return perilId === null ? undefined : garanti(findSeaHazard(perilId, cat), perilId, 'péril de l’État du navire');
}

/** Le péril où la coque `coque` est empêtrée et les pénalités de sa Taille ; `undefined` si elle ne l'est pas.
 *  MDG 67 l.23-25 */
export function empetrementDuNavire(coque: Combatant, cat: Catalogue): { peril: SeaHazardDef; penalite: { manDR: number; mMod: number } } | undefined {
  const peril = perilDeLEtat(coque, EMPETRE_NAVIRE, cat);
  return peril && { peril, penalite: penaliteDEmpetrement(peril, garanti(hullShipSize(coque, cat), coque.creatureId, 'Taille du navire empêtré')) };
}

/** Ce que l'empêtrement de `coque` retire au DR de tout Test de Manœuvre. MDG 67 l.23-25 */
export function drDeLEmpetrement(coque: Combatant, cat: Catalogue): LigneDeDR[] {
  const { peril, penalite } = empetrementDuNavire(coque, cat) ?? {};
  return peril && penalite?.manDR ? [{ label: peril.label, famille: 'jet', dr: penalite.manDR, ref: RULE_REF['echouer-en-mer'] }] : [];
}
