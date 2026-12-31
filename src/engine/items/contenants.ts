/** Ce que tiennent les contenants d'un porteur, et les mains qu'ils lui prennent. LDB 64 ; CRB 088 l.23-41 */
import type { Combatant } from '../types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { encDeLObjet } from '../qualities/dispatch';

/** Remplissage actuel d'un contenant (LDB 64) : somme de l'Enc des objets rangés DEDANS (`inside === containerUid`). PUR. */
export function containerFillEnc(c: Pick<Combatant, 'items'>, containerUid: string, cat: Catalogue = catalogueDuProcessus()): number {
  return (c.items ?? [])
    .filter((i) => i.inside === containerUid)
    .reduce((s, i) => s + encDeLObjet(i, cat), 0);
}

/** Les mains de `c` que prennent ses contenants garnis (`contenantSchema.mains`, `mainsPlein` une fois pleins), aucune d'un
 *  contenant vide. LDB 64 l.32-36 ; CRB 088 l.35-37 */
export function mainsDesContenants(c: Pick<Combatant, 'items'>, cat: Catalogue): number {
  return (c.items ?? []).reduce((n, i) => {
    if (!i.container?.mains || i.horsDuMonde || i.destroyed || !c.items!.some((o) => o.inside === i.uid)) return n;
    return n + (i.container.mainsPlein && containerFillEnc(c, i.uid, cat) >= i.container.capacity ? i.container.mainsPlein : i.container.mains);
  }, 0);
}
