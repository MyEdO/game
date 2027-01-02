/** Ce que tiennent les contenants d'un porteur, et les mains qu'ils lui prennent. LDB 64 ; CRB 088 l.23-41 */
import type { Combatant, ItemInstance } from '../types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { encDeLObjet } from '../qualities/dispatch';
import { REACH_IDS, reachRankOf } from './arme';

/** Remplissage actuel d'un contenant (LDB 64) : somme de l'Enc des objets rangés DEDANS (`inside === containerUid`). PUR. */
export function containerFillEnc(c: Pick<Combatant, 'items'>, containerUid: string, cat: Catalogue = catalogueDuProcessus()): number {
  return (c.items ?? [])
    .filter((i) => i.inside === containerUid)
    .reduce((s, i) => s + encDeLObjet(i, cat), 0);
}

/** `it` est-il trop long pour un contenant ? Valeur maison : une arme tenue à deux mains, ou d'Allonge Longue et plus. LDB 64 l.5 */
const tropLong = (it: ItemInstance): boolean => it.hands === 2 || (reachRankOf(it.reach) ?? 0) >= REACH_IDS.indexOf('longue');

/** Peut-on ranger `it` dans le contenant `containerUid` (LDB 64) ? Le contenant existe et a une capacité ;
 *  `it` n'est ni le contenant lui-même ni un contenant (pas d'imbrication), ni trop long (`tropLong`) ; le Contenu restant suffit. PUR. */
export function canStow(c: Pick<Combatant, 'items'>, it: ItemInstance, containerUid: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  const container = (c.items ?? []).find((i) => i.uid === containerUid);
  const capacity = container?.container?.capacity;
  if (capacity == null || container?.horsDuMonde) return false;
  if (it.uid === containerUid || it.container || tropLong(it)) return false; // pas d'auto-rangement ni d'imbrication de sacs
  return containerFillEnc(c, containerUid, cat) + encDeLObjet(it, cat) <= capacity;
}

/** Les mains de `c` que prennent ses contenants garnis (`contenantSchema.mains`, `mainsPlein` une fois pleins), aucune d'un
 *  contenant vide. LDB 64 l.32-36 ; CRB 088 l.35-37 */
export function mainsDesContenants(c: Pick<Combatant, 'items'>, cat: Catalogue): number {
  return (c.items ?? []).reduce((n, i) => {
    if (!i.container?.mains || i.horsDuMonde || i.destroyed || !c.items!.some((o) => o.inside === i.uid)) return n;
    return n + (i.container.mainsPlein && containerFillEnc(c, i.uid, cat) >= i.container.capacity ? i.container.mainsPlein : i.container.mains);
  }, 0);
}
