import type { Compagnie, Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { IdDeCompagnie } from '../designations';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { Id } from '../../data/schemas/grammaire/ref';
import { estDesert } from '../../engine/croissances';
import { noeudsDuLieu, relationsDe, tenantDe, ennemies } from '../../engine/factions';
import type { Partie } from '../../engine/factions';
import { enLitige, prendrait } from '../pretentions';
import { estDUnJoueur, estUnePlaceDeLaCompagnie, tenantDeLaCompagnie, effectifDeLaCompagnie, enLice, membresDebout } from '../compagnies';
import { placeById } from '../worldMap';
import { garanti } from '../../lib/garanti';
import { gardeDuLieu, tenantEnPersonne } from '../garde';
import { enTreve } from '../camps';
import { seBattent } from '../hostilites';

export const aUnMembreVivant = (s: Jeu, id: IdDeCompagnie): boolean => effectifDeLaCompagnie(s, id).some((h) => !h.dead);
/** La compagnie `id` a-t-elle un membre debout (`membresDebout`). MyEdO/game#6081 */
export const aUnMembreDebout = (s: Jeu, id: IdDeCompagnie): boolean => membresDebout(s, id).length > 0;

/** Le lieu `lieu` porte-t-il une place de la compagnie `c` : l'un de ses nœuds (`noeudsDuLieu`,
 *  `estUnePlaceDeLaCompagnie`). Lu par le but `defendre` (`CANDIDATS`). PUR. MyEdO/game#7129 */
export const aSaPlaceAuLieu = (s: Jeu, c: Compagnie, lieu: IdDeLieu): boolean =>
  noeudsDuLieu(garanti(placeById(s.worldMap!, lieu), lieu, 'lieu candidat')).some((ref) => estUnePlaceDeLaCompagnie(s, c, ref));

/** Le rang, parmi les camps `camps`, de celui qui tient le lieu `lieu` : le camp de sa garde (`Compagnie.garde`), sinon celui de son tenant (`tenantDeLaCompagnie`), sinon le seul
 *  dont une compagnie y a sa place (`aSaPlaceAuLieu`) ; `undefined` : personne ne le tient contre tous les autres. PUR. MyEdO/game#7566 ; MyEdO/game#5210 */
export function campDeLaPlace(s: Jeu, camps: readonly (readonly Compagnie[])[], lieu: IdDeLieu): number | undefined {
  const tenant = tenantDe(s, { lieu });
  const criteres = [(c: Compagnie) => c.garde === true, (c: Compagnie) => tenantDeLaCompagnie(s, tenant, c), (c: Compagnie) => aSaPlaceAuLieu(s, c, lieu)];
  return criteres.map((tient) => camps.flatMap((camp, i) => (camp.some(tient) ? [i] : []))).find((rangs) => rangs.length === 1)?.[0];
}

/** Les compagnies qui se tiennent au lieu `lieu` pour le prendre : en lice (`enLice`), hors celle qui y mène une
 *  expédition (`Compagnie.pilotage.expedition`), ou qui en prendrait un autre (`prendrait`). MyEdO/game#7014 */
export const preneusesAuLieu = (s: Jeu, lieu: IdDeLieu): Compagnie[] =>
  s.compagnies.filter((c) => c.position?.lieu === lieu && enLice(s, c) && c.pilotage?.expedition?.site !== lieu && prendrait(c, lieu));

/** La partie qui tient le lieu `lieu` (`tenantDe`), une faction ou une compagnie qui s'y tient ; `undefined` : nul. PUR. */
export function tenanteDuLieu(s: Jeu, lieu: IdDeLieu): Partie | undefined {
  const tenant = tenantDe(s, { lieu });
  return tenant !== null && 'faction' in tenant ? { faction: tenant.faction.id } : s.compagnies.find((c) => tenantEnPersonne(s, lieu, c));
}

/** Le lieu `lieu` est-il hostile à la faction `faction` : tenu par une faction ou une compagnie qui lui est ennemie (`tenanteDuLieu`,
 *  `ennemis`), ou elle est en litige (`enLitige`) avec la compagnie qui le tient ou une qui s'y tient. Seule lecture de l'hostilité d'un
 *  lieu, avec `seBattent` pour deux parties ; la place d'une compagnie est `estUnePlaceDeLaCompagnie`. PUR.
 *  MyEdO/game#6501 ; MyEdO/game#7129 ; MyEdO/game#7191 */
export function hostileAuLieu(s: Jeu & Partial<CatalogueDeLaPartie>, faction: Id<'faction'>, lieu: IdDeLieu): boolean {
  const tenante = tenanteDuLieu(s, lieu);
  if (tenante !== undefined && ennemies(relationsDe(s), { faction }, tenante)) return true;
  const presentes = s.compagnies.filter((c) => c.position?.lieu === lieu || c.id === tenante?.id);
  if (!presentes.length) return false;
  const litige = enLitige(s);
  return presentes.some((c) => litige({ faction }, c.id, { lieu }));
}

/** Le lieu `lieu` est-il en répit au monde `s` : pendant les premiers tours du jeu (`ReglageDuTour.repit`), la bande d'un joueur s'y tient, ou sa
 *  faction le tient. PUR. MyEdO/game#5215 */
export function enRepit(s: Jeu, lieu: IdDeLieu): boolean {
  if (s.tourDeCampagne!.numero > (s.reglageDuTour?.repit?.tours ?? 0)) return false;
  const tenant = tenantDe(s, { lieu });
  return s.compagnies.some((c) => estDUnJoueur(c) && (c.position?.lieu === lieu || (tenant !== null && 'faction' in tenant && tenant.faction.id === c.faction)));
}

/** Le lieu `lieu` est-il hostile à la faction `faction` (`hostileAuLieu`) ; sans faction, aucun ne l'est. Lu par l'abri
 *  du vaincu (`ordreDeLIA`), le relais des vivres (`relais`) et le logement d'une compagnie (`logementDuLieu`). MyEdO/game#6081,
 *  MyEdO/game#6364, MyEdO/game#6501, MyEdO/game#7616 */
export const tenuParUnHostile = (s: Jeu & Partial<CatalogueDeLaPartie>, faction: Id<'faction'> | undefined, lieu: IdDeLieu): boolean =>
  faction !== undefined && hostileAuLieu(s, faction, lieu);

/** Le lieu `lieu` est-il à prendre pour la faction `faction` : sans tenant (`tenantDe`), ou à un autre et hostile à elle
 *  (`hostileAuLieu`), et aucune compagnie d'une autre faction avec qui elle ne se bat pas à ce lieu (`seBattent`) ne
 *  s'y tient pour le prendre (`preneusesAuLieu`), ni aucune garde avec qui elle ne se bat pas ne le défend (`gardeDuLieu`) ;
 *  sans faction, tout lieu l'est ; un camp en trêve (`enTreve`) ou un lieu sans habitants (`estDesert`), jamais. Lu par le but `conquerir` (`CANDIDATS`) et la prise sans combat
 *  (`prendreLesLieuxSansCombat`). MyEdO/game#5958, MyEdO/game#7014, MyEdO/game#6501, MyEdO/game#7191, MyEdO/game#7672 */
export function aPrendre(s: Jeu & Partial<CatalogueDeLaPartie>, faction: Id<'faction'> | undefined, lieu: IdDeLieu): boolean {
  const place = s.worldMap && placeById(s.worldMap, lieu);
  if (enTreve(s, lieu) || (place && estDesert(place))) return false;
  if (faction === undefined) return true;
  const battent = seBattent(s);
  const garde = gardeDuLieu(s, lieu);
  const tenant = tenantDe(s, { lieu });
  if (tenant !== null && (('faction' in tenant && tenant.faction.id === faction) || !hostileAuLieu(s, faction, lieu))) return false;
  return (!garde || battent({ faction }, garde, { lieu }))
    && preneusesAuLieu(s, lieu).every((c) => c.faction === undefined || c.faction === faction || battent({ faction }, c, { lieu }));
}
