/**
 * Résolveur UNIQUE des CAPACITÉS d'objet (canal `capabilities`) — MÊME logique cross-source que
 * `traitCapability`/`diseaseHasCapability`/les caps de qualité : une règle que le moteur INTERROGE par
 * id (jamais par le nom FR de l'objet). Deux natures de lecture :
 *
 *  - `itemCapability(it, cap)` — par-OBJET, NON gaté sur le port : « cet objet EST une ration / un
 *    grimoire / une cape ». Trouver une ration dans le sac pour la manger, ou lire un grimoire, ne
 *    demande pas de le « porter » au sens armure.
 *
 *  - `hasCapability(c, cap)` — agrégat par-PERSONNAGE, CROSS-SOURCE et GATÉ sur le port pour les OBJETS :
 *    « le personnage A cette capacité ». Un objet ne compte que PORTÉ (`it.equipped`) ou TENU (`c.weapons`
 *    contient son uid) — le gantelet doit être tenu pour empêcher le lâcher, la cape PORTÉE pour protéger
 *    du froid. Réunit en plus les traits, les qualités des objets portés/tenus, et les maladies (la MÊME
 *    cap par nom). Point d'entrée unique : les nombreux call-sites internes de `traitCapability` restent
 *    intacts — `hasCapability` les RÉUTILISE, il ne les remplace pas.
 */
import type { Combatant, ItemInstance } from './types';
import type { ItemCapabilities } from '../data';
import { traitCapability } from './traits/dispatch';
import { resolveQualities } from './qualities/dispatch';
import { hasActiveCapability } from './disease';
import { isHeld } from './weaponLoad';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

export { isHeld } from './weaponLoad';

/** Une capacité d'objet qu'on a ou qu'on n'a pas. */
export type CapaciteDObjet = Exclude<keyof ItemCapabilities, 'drContreLeFroid' | 'placesDAbri' | 'accrocheAvec' | 'lisibleSousLeVent' | 'meche'>;

/** Les objets de `porteur` qui sont au monde : aucun que garde `ItemInstance.horsDuMonde`. VDM 51 l.246 */
export const objetsAuMonde = <T extends Pick<ItemInstance, 'horsDuMonde'>>(porteur: { readonly items?: readonly T[] } | undefined): T[] =>
  (porteur?.items ?? []).filter((it) => !it.horsDuMonde);

/** L'objet a-t-il la capacité `cap`, aucune hors du monde (`horsDuMonde`) ? #2967 ; VDM 51 l.246 */
export function itemCapability(it: Pick<ItemInstance, 'capabilities' | 'horsDuMonde'>, cap: CapaciteDObjet): boolean {
  return !it.horsDuMonde && it.capabilities?.[cap] === true;
}

/** `porteurs` ont-ils entre eux un objet qui accroche une paroi et celui qu'il lui faut (`accrocheAvec`) ? LDB 74 l.45 ; CRB 100 l.52 */
export function ontDeQuoiAccrocher(porteurs: readonly Combatant[]): boolean {
  const objets = porteurs.flatMap(objetsAuMonde);
  return objets.some(({ capabilities }) => !!capabilities?.accrocheAvec && objets.some((o) => o.trappingId === capabilities.accrocheAvec!.id));
}

/**
 * Agrégat par-PERSONNAGE CROSS-SOURCE de la capacité `cap`, GATÉ sur le port pour les objets :
 *  (a) objets PORTÉS/TENUS portant la cap (`itemCapability`) ;
 *  (b) traits du porteur (`traitCapability` — INCLUT les capacités octroyées par mutations/maladies, qui
 *      posent leurs Traits/États au porteur : pas de canal mutation séparé, il remonterait par les traits) ;
 *  (c) qualités des objets PORTÉS/TENUS (caps de `qualities/dispatch`) ;
 *  (d) maladies ACTIVES du porteur (`hasActiveCapability`).
 * Les ensembles de clés de chaque canal sont disjoints — un même nom de cap n'est servi que par sa source —
 * mais le résolveur est GÉNÉRIQUE par construction (une nouvelle cap d'un canal est lue sans code dédié).
 */
export function hasCapability(c: Combatant, cap: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  for (const it of c.items ?? []) {
    if (!isHeld(c, it)) continue;
    if (itemCapability(it, cap as CapaciteDObjet)) return true;
    if (resolveQualities(it, cat).some((r) => !!(r.caps as Record<string, unknown> | undefined)?.[cap])) return true;
  }
  if (traitCapability(c.traits, cap as never, cat)) return true;
  if (hasActiveCapability(c, cap as never, cat)) return true;
  return false;
}
