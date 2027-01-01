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

/** Rangement PAR DÉFAUT de l'objet acquis `it` (#204) : l'uid du contenant au PLUS de place libre (capacité moins
 *  `containerFillEnc`) parmi ceux où `canStow` l'autorise, du plus grand à égalité et pour un objet d'Encombrement nul, du
 *  premier de `c.items` ensuite ; `null` si aucun ne le reçoit. PUR. */
export function defaultContainerFor(c: Combatant, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): string | null {
  const recoivent = (c.items ?? []).flatMap(({ uid, container }) => (container && canStow(c, it, uid, cat)
    ? [{ uid, capacite: container.capacity, libre: it.enc ? container.capacity - containerFillEnc(c, uid, cat) : 0 }] : []));
  return recoivent.sort((a, b) => b.libre - a.libre || b.capacite - a.capacite)[0]?.uid ?? null;
}
