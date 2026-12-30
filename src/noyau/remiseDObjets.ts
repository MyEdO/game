import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { FabriqueDId } from '../engine/fabriqueDId';
import { inventaireDesDotations, recomputeLoadout } from '../engine/items/armesDuPorteur';
import { contexteDeNaissanceDObjet } from '../engine/items/naissance';
import { sePorteAReception } from '../engine/items/port';
import { rangerLesObjets } from '../engine/items/reception';
import { type DotationResolue } from '../engine/items/dotations';
import { ecrireLesGrimoires } from '../engine/grimoire';
import { nomDe } from '../engine/nom';
import type { Combatant, ItemInstance } from '../engine/types';
import { applyEquip } from './progressionDuHeros';

/** Remet les objets choisis à un héros. Les objets rendus sont les nouvelles instances de son inventaire final.
 *  CRB 018 l.25 */
export function recevoirLesObjetsDuCatalogue(
  heros: Combatant,
  dotations: readonly DotationResolue[],
  idNeuf: FabriqueDId,
  cat: Catalogue = catalogueDuProcessus(),
): { heros: Combatant; objets: ItemInstance[] } {
  const acquis = inventaireDesDotations(dotations, idNeuf, contexteDeNaissanceDObjet(heros, cat), undefined, cat);
  if (!acquis.length) return { heros, objets: [] };

  const porteur = structuredClone(heros);
  rangerLesObjets(porteur, acquis.map((objet) => ({ ...objet, equipped: false })), cat);
  ecrireLesGrimoires(porteur, cat);
  const uids = new Set(acquis.map((objet) => objet.uid));
  return { heros: porteur, objets: (porteur.items ?? []).filter((objet) => uids.has(objet.uid)) };
}

/** Remet les objets choisis à un héros hors partie (`recevoirLesObjetsDuCatalogue`) et lui fait porter ceux qui se
 *  portent (`applyEquip`), son équipement actif recalculé. CRB 018 l.25 */
export function remettreEtPorter(heros: Combatant, dotations: readonly DotationResolue[], idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const remise = recevoirLesObjetsDuCatalogue(heros, dotations, idNeuf, cat);
  const porteur = remise.heros;
  if (!remise.objets.length) return porteur;
  for (const i of remise.objets) {
    if (sePorteAReception(i)) applyEquip({ items: porteur.items ?? [], loadouts: porteur.loadouts }, i.uid, true, { id: porteur.id, nom: nomDe(porteur) }, cat);
  }
  recomputeLoadout(porteur, cat);
  return porteur;
}
