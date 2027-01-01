import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { FabriqueDId } from '../engine/fabriqueDId';
import { inventaireDesDotations, panoplierChaqueArme, recomputeLoadout } from '../engine/items/armesDuPorteur';
import { contexteDeNaissanceDObjet } from '../engine/items/naissance';
import { sePorteAReception } from '../engine/items/port';
import { rangerLesObjets } from '../engine/items/reception';
import { type DotationResolue } from '../engine/items/dotations';
import { ecrireLesGrimoires } from '../engine/grimoire';
import { poserLesSetsPermis } from '../engine/magic';
import { nomDe } from '../engine/nom';
import type { Combatant, ItemInstance } from '../engine/types';
import { applyEquip } from './progressionDuHeros';

/** Remet les objets choisis à un héros, les contenants d'abord, puis ce que la dotation y range. Les objets rendus sont les
 *  nouvelles instances de son inventaire final ; `aPorter`, celles qui se portent et que la dotation ne range pas. CRB 018 l.25 */
export function recevoirLesObjetsDuCatalogue(
  heros: Combatant,
  dotations: readonly DotationResolue[],
  idNeuf: FabriqueDId,
  cat: Catalogue = catalogueDuProcessus(),
): { heros: Combatant; objets: ItemInstance[]; aPorter: ItemInstance[] } {
  const acquis = inventaireDesDotations(dotations, idNeuf, contexteDeNaissanceDObjet(heros, cat), undefined, cat, heros);
  if (!acquis.length) return { heros, objets: [], aPorter: [] };

  const porteur = structuredClone(heros);
  const rang = (o: ItemInstance): number => (o.container ? 0 : o.inside ? 1 : 2);
  rangerLesObjets(porteur, acquis.map((objet) => ({ ...objet, equipped: false })).sort((a, b) => rang(a) - rang(b)), cat);
  ecrireLesGrimoires(porteur, cat);
  const ranges = new Map(acquis.map((objet) => [objet.uid, objet.inside !== undefined]));
  const objets = (porteur.items ?? []).filter((objet) => ranges.has(objet.uid));
  return { heros: porteur, objets, aPorter: objets.filter((objet) => sePorteAReception(objet) && !ranges.get(objet.uid)) };
}

/** Remet les objets choisis à un héros hors partie (`recevoirLesObjetsDuCatalogue`) et lui fait porter ceux qui se
 *  portent (`applyEquip`), son équipement actif recalculé. CRB 018 l.25 */
export function remettreEtPorter(heros: Combatant, dotations: readonly DotationResolue[], idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const remise = recevoirLesObjetsDuCatalogue(heros, dotations, idNeuf, cat);
  return remise.objets.length ? porterSesObjets(remise.heros, remise.aPorter, cat) : remise.heros;
}

/** `porteur`, qui les a déjà, se sert d'`objets` : il porte ce qui se porte, et chaque arme a son set. MyEdO/game#5215 */
export function seServirDe(porteur: Combatant, objets: readonly ItemInstance[], cat: Catalogue): Combatant {
  const arme = structuredClone(porteur);
  poserLesSetsPermis(arme, panoplierChaqueArme, cat);
  return porterSesObjets(arme, objets.filter((i) => sePorteAReception(i)), cat);
}

/** `porteur`, qui les a déjà, porte `objets` (`applyEquip`), son équipement actif recalculé. Mute `porteur`. */
function porterSesObjets(porteur: Combatant, objets: readonly ItemInstance[], cat: Catalogue): Combatant {
  for (const i of objets) applyEquip({ items: porteur.items ?? [], loadouts: porteur.loadouts }, i.uid, true, { id: porteur.id, nom: nomDe(porteur) }, cat);
  recomputeLoadout(porteur, cat);
  return porteur;
}
