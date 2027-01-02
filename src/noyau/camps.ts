/**
 * LE CAMP D'UNE BANDE (`ReglageDuTour.depuisLeCamp`, MyEdO/game#7875) : le lieu où elle vit, d'où elle sort chaque tour et où elle
 * rentre à sa clôture ; les lieux à sa portée, ceux qui l'accueillent, et la trêve des camps. L'ordre et le retour sont au tour
 * (`noyau/tourDeCampagne/`), la vue à `noyau/vueDesBandes.ts`.
 */
import { lieuxParDistance } from './mesureDesRoutes';
import { tenantDe } from '../engine/factions';
import type { ConditionCtx } from '../engine/conditionsDuFlux';
import type { IdDeLieu } from '../lib/idDeLieu';
import { tenantDeLaCompagnie } from './compagnies';
import type { Compagnie, Jeu } from './etat';
import { otherEnd, routesConnues, routesFrom } from './routesDuPlan';
import { placeById, type MapPlace } from './worldMap';

/** Le camp de la compagnie `c` : le sien, sinon le lieu où elle se tient ; `undefined` sans `ReglageDuTour.depuisLeCamp`. PUR. */
export const campDe = (s: Pick<Jeu, 'reglageDuTour'>, c: Pick<Compagnie, 'camp' | 'position'>): IdDeLieu | undefined =>
  (s.reglageDuTour?.depuisLeCamp ? c.camp ?? c.position?.lieu : undefined);

/** La compagnie `c` passe-t-elle à son camp le tour en cours : elle s'y tient, sur un ordre qui n'est pas d'en sortir. PUR. MyEdO/game#5215 */
export function passeLeTourAuCamp(s: Pick<Jeu, 'reglageDuTour' | 'tourDeCampagne'>, c: Compagnie): boolean {
  const camp = campDe(s, c), ordre = s.tourDeCampagne?.ordres[c.id];
  return camp !== undefined && camp === c.position?.lieu && ordre !== undefined && ordre.verbe !== 'sortir' && ordre.verbe !== 'camper';
}

/** Le lieu `p` est-il de ceux où l'on sort : il porte un site à fouiller. PUR. */
export const seParcourt = (p: Pick<MapPlace, 'site'>): boolean => p.site !== undefined;

/** Le lieu `p` accueille-t-il le camp de la compagnie `c` (`MapPlace.heberge`). PUR. */
export const accueille = (p: Pick<MapPlace, 'heberge'>, c: Pick<Compagnie, 'faction'>): boolean =>
  c.faction !== undefined && !!p.heberge?.includes(c.faction);

/** Les lieux que tient la compagnie `c` (`tenantDeLaCompagnie`), dans l'ordre de la carte. PUR. */
export const lieuxTenus = (s: Jeu, c: Pick<Compagnie, 'id' | 'faction'>): MapPlace[] =>
  (s.worldMap?.places ?? []).filter(({ id: lieu }) => tenantDeLaCompagnie(s, tenantDe(s, { lieu }), c));

/** Les lieux où la compagnie `c` est chez elle, celui où elle se tient à part : son camp et ceux qu'elle tient ; aucun sans
 *  `ReglageDuTour.depuisLeCamp`. PUR. MyEdO/game#7875 */
export function lieuxChezSoi(s: Jeu, c: Compagnie): MapPlace[] {
  const camp = campDe(s, c);
  if (camp === undefined || !s.worldMap) return [];
  const siens = new Set([camp, ...lieuxTenus(s, c).map((p) => p.id)]);
  return s.worldMap.places.filter((p) => p.id !== c.position?.lieu && siens.has(p.id));
}

/** Les lieux à portée de la compagnie `c`, son camp à part, dans l'ordre de la carte : ceux qu'elle tient, et les voisins de son camp
 *  et de ceux-là par les routes que connaît l'acteur du contexte `ctx` (`routesConnues`), sans lui par toutes ; aucun sans
 *  `ReglageDuTour.depuisLeCamp`. PUR. MyEdO/game#7875 */
export function lieuxAPortee(s: Jeu, c: Compagnie, ctx?: ConditionCtx): MapPlace[] {
  const camp = campDe(s, c);
  const carte = s.worldMap;
  if (camp === undefined || !carte) return [];
  const tenus = lieuxTenus(s, c).map((p) => p.id);
  const portee = new Set([camp, ...tenus].flatMap((lieu) => [lieu, ...(ctx ? routesConnues(carte, lieu, ctx) : routesFrom(carte, lieu)).map((r) => otherEnd(r, lieu))]));
  return carte.places.filter((p) => p.id !== camp && portee.has(p.id));
}

/** Le lieu `p` est-il le repaire perdu de la compagnie `c` : il accueille son camp, on se le dispute, et elle ne le tient pas. PUR. MyEdO/game#7875 */
export const estPerdu = (s: Jeu, c: Compagnie, p: MapPlace): boolean => seParcourt(p) && accueille(p, c) && !lieuxTenus(s, c).some((x) => x.id === p.id);

/** Où la compagnie `c` se replie, son camp voulu en `lieu` : le camp en trêve le plus proche qui l'accueille, si `lieu` est son repaire perdu (`estPerdu`) ;
 *  `undefined` : elle ne se replie pas. PUR. MyEdO/game#7875 */
export function repliDe(s: Jeu, c: Compagnie, lieu: IdDeLieu): IdDeLieu | undefined {
  const carte = s.worldMap, repaire = carte && placeById(carte, lieu);
  if (!repaire || !estPerdu(s, c, repaire)) return undefined;
  return lieuxParDistance(carte, lieu).find((l) => { const p = placeById(carte, l); return p && enTreve(s, l) && accueille(p, c); });
}

/** Le lieu `lieu` est-il un camp en trêve : il accueille des bandes sans être de ceux qui se disputent (`seParcourt`). PUR. */
export function enTreve(s: Pick<Jeu, 'reglageDuTour' | 'worldMap'>, lieu: IdDeLieu): boolean {
  const place = s.reglageDuTour?.depuisLeCamp && s.worldMap ? placeById(s.worldMap, lieu) : undefined;
  return place?.heberge !== undefined && !seParcourt(place);
}
