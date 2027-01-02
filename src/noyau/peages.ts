/**
 * LES PÉAGES D'UN TRAJET (MyEdO/game#7624) : les postes d'une route (`MapRoute.peage`), les écluses d'un fleuve
 * (`MapRoute.ecluses`) et l'octroi des villes à ses deux bouts (`MapPlace.octroi`), aux tarifs du réseau routier
 * (`reseau-routier.json`). Lu par le devis du trajet (`devisDeTrajet`). EDOC 059 l.7-9 ; EDOC 027 l.7 ; MSRC 23 l.7-13
 */
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { tenantDe } from '../engine/factions';
import { betesDuHeros } from '../engine/mountTravel';
import type { TravelMode } from '../engine/travel';
import type { Combatant } from '../engine/types';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Jeu } from './etat';
import { otherEnd } from './routesDuPlan';
import { kmDeLaRoute } from './mesureDesRoutes';
import {
  placeById,
  villeDuLieu,
  type MapRoute,
  type WorldMap,
  routeEnMer,
} from './worldMap';

const milieu = (min = 0, max = min): number => (min + max) / 2;

/** Les jambes qui passent la barrière : celles des `marcheurs`, hors en selle, et celles de leurs bêtes. EDOC 059 l.9 */
function jambesDe(marcheurs: readonly Combatant[], possessions: Jeu['possessions'], mode: TravelMode): number {
  const betes = marcheurs.reduce((n, h) => n + betesDuHeros(h, possessions).length, 0);
  return 4 * betes + (mode === 'monture' ? 0 : 2 * marcheurs.length);
}

/** Les postes de péage de la route `route` : un tous les espacements moyens de sa sorte (`MapRoute.peage`), plus ses
 *  écluses ; sans espacement, ses seules écluses, ou l'unique barrière qu'on y passe ; aucun en mer. Valeur maison entre les bornes du livre. EDOC 059 l.7 ; MSRC 23 l.13 ; MSR 40 l.5 */
function postesDeLaRoute(carte: WorldMap | null, route: MapRoute, cat: Catalogue): number {
  const poste = route.peage && entreeDe('reseauRoutier', route.peage.id, cat);
  if (!poste || routeEnMer(route, cat)) return 0;
  if (poste.espacementKmMin === undefined) return route.ecluses ?? 1;
  return Math.round(kmDeLaRoute(carte, route) / milieu(poste.espacementKmMin, poste.espacementKmMax)) + (route.ecluses ?? 0);
}

/** Ce que le trajet des `voyageurs` par `route` depuis `de` en `mode` coûte de péages et d'octrois, en sous de cuivre :
 *  chaque poste (`postes`, `postesDeLaRoute`) au tarif moyen par jambe (`jambesDe`), ou de la coque `coque` qui navigue, à l'unité et au mètre (`tarifDeLaCoque`),
 *  compris dans le billet d'un `passage` ; et, à l'entrée comme à la sortie, l'octroi de chaque bout qui en lève
 *  un (`octrois`), quand l'autre bout n'est pas de la même ville (`villeDuLieu`) : de la coque `coque` qui navigue, et par jambe quand une autre faction que la `faction` des voyageurs le tient (`tenantDe`). PUR.
 *  Valeur maison entre les bornes du livre. EDOC 059 l.7-9 ; EDOC 027 l.7 ; MDG 10 l.21 ; MSRC 23 l.9-13 ; MSR 40 l.5 */
export function peagesDuTrajet(
  s: Pick<Jeu, 'worldMap' | 'tenants' | 'possessions'> & Parameters<typeof catalogueDu>[0], route: MapRoute, de: IdDeLieu, mode: TravelMode,
  { voyageurs, coque, passage, faction }: { voyageurs: readonly Combatant[]; coque: Pick<Combatant, 'creatureId'> | null; passage: boolean; faction: string | undefined },
): { postes: number; octrois: number } {
  const cat = catalogueDu(s);
  const vers = otherEnd(route, de);
  const jambes = jambesDe(voyageurs, s.possessions, mode);
  const poste = route.peage && entreeDe('reseauRoutier', route.peage.id, cat);
  const bateau = entreeDe('vehicles', coque?.creatureId, cat);
  const metres = bateau?.voies.find((v) => v.voie.id === route.voie?.id)?.longueurM ?? bateau?.ship?.longueurM ?? 0;
  const tarifDeLaCoque = (droit: typeof poste): number => (coque ? (droit?.tarifBrassParBateau ?? 0) + (droit?.tarifBrassParMetre ?? 0) * metres : 0);
  const parPoste = !poste || passage ? 0
    : coque ? tarifDeLaCoque(poste)
      : milieu(poste.tarifBrassMin, poste.tarifBrassMax) * jambes;
  const ville = villeDuLieu(s.worldMap, de);
  const dansSaVille = ville !== undefined && ville === villeDuLieu(s.worldMap, vers);
  const octrois = dansSaVille ? [] : [de, vers].flatMap((lieu) => {
    const octroi = placeById(s.worldMap!, lieu)?.octroi;
    const tenant = tenantDe(s, { lieu });
    const droit = octroi && entreeDe('reseauRoutier', octroi.id, cat);
    const chezSoi = faction !== undefined && tenant && 'faction' in tenant && tenant.faction.id === faction;
    return tarifDeLaCoque(droit) + (chezSoi ? 0 : milieu(droit?.tarifBrassMin, droit?.tarifBrassMax) * jambes);
  });
  return {
    postes: Math.ceil(parPoste * postesDeLaRoute(s.worldMap, route, cat)),
    octrois: Math.ceil(octrois.reduce((n, o) => n + o, 0)),
  };
}
