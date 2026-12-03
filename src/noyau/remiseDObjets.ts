import type { FabriqueDId } from '../engine/fabriqueDId';
import { inventaireDesDotations, contexteDeNaissanceDObjet, isWearable, recevoirLObjet, recomputeLoadout, type DotationResolue } from '../engine/items';
import { nomDe } from '../engine/nom';
import type { Combatant, ItemInstance } from '../engine/types';
import { applyEquip } from './partyFlow';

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

/** Remet les objets choisis à un héros hors partie (`recevoirLesObjetsDuCatalogue`) et lui fait porter ceux qui se
 *  portent (`applyEquip`), son équipement actif recalculé. CRB 018 l.25 */
export function remettreEtPorter(heros: Combatant, dotations: readonly DotationResolue[], idNeuf: FabriqueDId): Combatant {
  const remise = recevoirLesObjetsDuCatalogue(heros, dotations, idNeuf);
  const porteur = remise.heros;
  if (!remise.objets.length) return porteur;
  for (const i of remise.objets) {
    if (isWearable(i)) applyEquip({ items: porteur.items ?? [], loadouts: porteur.loadouts }, i.uid, true, nomDe(porteur));
  }
  recomputeLoadout(porteur);
  return porteur;
}
