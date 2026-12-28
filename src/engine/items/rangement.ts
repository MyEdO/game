import type { Combatant, ItemInstance } from '../types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import { encDeLObjet } from '../qualities/dispatch';
import type { InventaireDAuteur } from '../../data/schemas/defs-scenes/scene';
import { objetsDeLInventaire, equipConflicts } from './armesDuPorteur';
import { trappingDuCatalogue } from './naissance';
import { auPort, estPorte } from './gabarit';

/** Remplissage actuel d'un contenant (LDB 64) : somme de l'Enc des objets rangés DEDANS (`inside === containerUid`). PUR. */
export function containerFillEnc(c: Pick<Combatant, 'items'>, containerUid: string, cat: Catalogue = catalogueDuProcessus()): number {
  return (c.items ?? [])
    .filter((i) => i.inside === containerUid)
    .reduce((s, i) => s + encDeLObjet(i, cat), 0);
}

/** Peut-on ranger `it` dans le contenant `containerUid` (LDB 64) ? Le contenant existe et a une capacité ;
 *  `it` n'est ni le contenant lui-même ni un contenant (pas d'imbrication) ; le Contenu restant suffit. PUR. */
export function canStow(c: Pick<Combatant, 'items'>, it: ItemInstance, containerUid: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  const container = (c.items ?? []).find((i) => i.uid === containerUid);
  const capacity = container?.container?.capacity;
  if (capacity == null || container?.horsDuMonde) return false;
  if (it.uid === containerUid || it.container) return false; // pas d'auto-rangement ni d'imbrication de sacs
  return containerFillEnc(c, containerUid, cat) + encDeLObjet(it, cat) <= capacity;
}

/** Ce que l'auteur fait d'un objet de l'inventaire d'un personnage de scène : porter ou ôter l'objet posé, le retirer,
 *  ajouter un objet du catalogue. #3684 */
export type IntentionDObjet = { porter: string } | { retirer: string } | { ajouter: string };

/** L'inventaire d'auteur `inventaire` après l'intention `objet` : l'objet ajouté, non porté ; retiré ; ou porté s'il ne
 *  l'était pas, en ôtant ceux qui sont en conflit de port avec lui (`equipConflicts`), ôté sinon. #3684 */
export function inventaireApres(
  inventaire: InventaireDAuteur,
  objet: IntentionDObjet,
  resolveTrapping: TrappingResolver | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): InventaireDAuteur {
  if ('ajouter' in objet) return { ...inventaire, [objet.ajouter]: false };
  if ('retirer' in objet) return Object.fromEntries(Object.entries(inventaire).filter(([id]) => id !== objet.retirer));
  const instances = objetsDeLInventaire(inventaire, String, undefined, resolveTrapping ?? trappingDuCatalogue(cat), undefined, cat);
  const porte = instances.find((o) => o.uid === objet.porter);
  if (!porte) return inventaire;
  const otes = new Set(porte.equipped ? [] : equipConflicts({ items: instances }, porte, cat).map((o) => o.uid));
  return Object.fromEntries(Object.entries(inventaire).map(([id, p]) => [id, auPort(p, id === objet.porter ? !estPorte(p) : estPorte(p) && !otes.has(id))]));
}

/** Rangement PAR DÉFAUT d'un objet nouvellement acquis (#204, retour playtest) : uid du contenant avec le
 *  PLUS de place LIBRE (capacité − `containerFillEnc`) parmi ceux où `canStow(c, it, uid)` l'autorise —
 *  `canStow` écarte déjà l'auto-rangement/l'imbrication, donc un objet qui EST lui-même un contenant ne
 *  reçoit jamais de cible. `null` = aucun contenant compatible → `it` reste porté/en vrac. Départage
 *  déterministe : premier contenant rencontré (ordre de `c.items`) à égalité de place libre. PUR. */
export function defaultContainerFor(c: Combatant, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): string | null {
  let best: string | null = null;
  let bestFree = -Infinity;
  for (const cand of c.items ?? []) {
    if (!cand.container) continue;
    if (!canStow(c, it, cand.uid, cat)) continue;
    const free = cand.container.capacity - containerFillEnc(c, cand.uid, cat);
    if (free > bestFree) { bestFree = free; best = cand.uid; }
  }
  return best;
}
