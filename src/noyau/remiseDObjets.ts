import type { FabriqueDId } from '../engine/fabriqueDId';
import { inventaireDesDotations, contexteDeNaissanceDObjet, recevoirLObjet, type DotationResolue } from '../engine/items';
import type { Combatant, ItemInstance } from '../engine/types';

/** Remet les objets choisis à un héros. Les objets rendus sont les nouvelles instances de son inventaire final.
 *  CRB 018 l.25 */
export function recevoirLesObjetsDuCatalogue(
  heros: Combatant,
  dotations: readonly DotationResolue[],
  idNeuf: FabriqueDId,
): { heros: Combatant; objets: ItemInstance[] } {
  const acquis = inventaireDesDotations(dotations, idNeuf, contexteDeNaissanceDObjet(heros));
  if (!acquis.length) return { heros, objets: [] };

  const porteur = structuredClone(heros);
  for (const objet of acquis) recevoirLObjet(porteur, { ...objet, equipped: false });
  const uids = new Set(acquis.map((objet) => objet.uid));
  return { heros: porteur, objets: (porteur.items ?? []).filter((objet) => uids.has(objet.uid)) };
}
