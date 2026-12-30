/**
 * LE BILLET d'un passage payant — EDO 09 l.67 (billet d'auteur : forfait par place, payé une fois,
 * d'avance, marchandable) et LDB 51 l.178 (billet IMPLICITE d'une route sans billet d'auteur : classe × km).
 *
 * UNE offre par départ (`offreDePassage`), lue par l'écran de départ (`WorldMapView`) ET par le débit
 * (`travelFlow.partirEnVoyage`) : l'estimation et le paiement appellent la même fonction de prix
 * (`engine/travel.transportCost`). Le billet payé vit dans `billetEnMain` jusqu'à son dernier tronçon ;
 * l'issue de son Marchandage dans `marchandagesDeBillet` (un Test par billet).
 */
import type { IdDeLieu } from '../lib/idDeLieu';
import { nomDe } from '../engine/nom';
import type { Get, Set } from './flowTypes';
import { cleDeBillet, lieuDuGroupe, type MapRoute, type RouteBillet, type WorldMap } from './worldMap';
import { otherEnd } from './routesDuPlan';
import { billetImplicite, type TarifDePassage, type TravelMode } from '../engine/travel';
import type { BargainOutcome } from '../engine/bargain';
import { t } from '../i18n';
import { skillBaseValue } from '../engine/skills';
import { entreeDeRefus } from '../engine/journal';
import { sansLesHais } from './accueil';
import { ouvrirMarchandage, refusSansNegociateur } from './inspectionDeLEtal';
import { vendeurAuPreset } from './monde/sceneNpc';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';

/** Le billet payé que le groupe tient en main : ses routes restantes, dans l'ordre du trajet. */
export interface BilletEnMain {
  routeId: string;
  vehicule: string;
  classeId: string;
  routesRestantes: string[];
}

/** Le passage offert au départ d'une route : déjà COUVERT par le billet en main, ou à ACHETER. */
export type OffreDePassage =
  | { couvert: true; arriveeId: IdDeLieu; /** Classe payée. */ classeId: string }
  | {
      couvert: false;
      tarif: TarifDePassage;
      /** Lieu d'arrivée de la dernière route couverte, et la distance cumulée. */
      arriveeId: IdDeLieu;
      km: number;
      /** Routes couvertes APRÈS celle du départ. */
      suite: string[];
      /** Lieu de départ du billet. */
      depuis: string;
      cle: string;
      /** PNJ vendeur d'un billet marchandable. */
      vendeurPresetId?: string;
      /** Issue du Marchandage d'un billet d'AUTEUR (EDO 09 l.67). */
      issue?: BargainOutcome;
    };

/** Le billet d'auteur de `route` en `vehicule`, s'il part de `departId`. */
export function billetDAuteur(route: MapRoute, vehicule: string, departId: IdDeLieu): RouteBillet | undefined {
  const b = route.billets?.[vehicule];
  return b && (route.from ?? b.depuis)?.id === departId ? b : undefined;
}

/** Lieu d'arrivée et distance du parcours de `routeIds` depuis `departId`. */
function parcours(map: WorldMap, departId: IdDeLieu, routeIds: readonly string[]): { arriveeId: IdDeLieu; km: number } {
  let ici = departId;
  let km = 0;
  for (const id of routeIds) {
    const r = map.routes.find((x) => x.id === id);
    if (!r) break;
    km += r.km;
    ici = otherEnd(r, ici);
  }
  return { arriveeId: ici, km };
}

/** Le billet en main couvre-t-il ce départ ? */
function couvre(billet: BilletEnMain | null, routeId: string, mode: TravelMode): boolean {
  return !!billet && billet.vehicule === mode && billet.routesRestantes[0] === routeId;
}

/** Le billet en main APRÈS un départ sur `routeId` en `mode` : consommé d'un tronçon s'il le couvre
 *  (effacé au dernier), abandonné sinon. */
export function billetApresDepart(billet: BilletEnMain | null, routeId: string, mode: TravelMode): BilletEnMain | null {
  if (!billet || !couvre(billet, routeId, mode)) return null;
  const routesRestantes = billet.routesRestantes.slice(1);
  return routesRestantes.length ? { ...billet, routesRestantes } : null;
}

/** L'offre de passage payant au départ de `route` depuis `departId` en `mode` ; `null` si `mode` n'est
 *  pas un passage payant. */
export function offreDePassage(
  map: WorldMap,
  route: MapRoute,
  mode: TravelMode,
  departId: IdDeLieu,
  billet: BilletEnMain | null,
  marchandages: Readonly<Record<string, BargainOutcome>>,
): OffreDePassage | null {
  if (couvre(billet, route.id, mode)) return { couvert: true, arriveeId: parcours(map, departId, billet!.routesRestantes).arriveeId, classeId: billet!.classeId };
  const auteur = billetDAuteur(route, mode, departId);
  const tarif: TarifDePassage | null = auteur ? { price: auteur.price, paliers: auteur.marchandage?.paliers } : billetImplicite(route.km, mode);
  if (!tarif) return null;
  const suite = [...(auteur?.suite ?? [])]; // copie : le billet en main ne partage rien avec la carte (#2097)
  const cle = cleDeBillet(route.id, mode, departId);
  return {
    couvert: false,
    tarif,
    ...parcours(map, departId, [route.id, ...suite]),
    suite,
    depuis: departId,
    cle,
    ...(auteur?.marchandage ? { vendeurPresetId: auteur.marchandage.presetId } : {}),
    ...(auteur && marchandages[cle] ? { issue: marchandages[cle] } : {}),
  };
}

/** L'offre de passage du lieu courant, sur `routeId` en `vehicule`, lue dans l'état. */
function offreIci(get: Get, routeId: string, vehicule: string): OffreDePassage | null {
  const { worldMap, billetEnMain, marchandagesDeBillet } = get();
  const ici = lieuDuGroupe(get());
  const route = worldMap?.routes.find((r) => r.id === routeId);
  return worldMap && ici && route ? offreDePassage(worldMap, route, vehicule, ici.id, billetEnMain, marchandagesDeBillet) : null;
}

/** « Marchander » le billet (EDO 09 l.67) : Test opposé contre le vendeur du preset, UN par billet. */
export function marchanderLeBillet(get: Get, set: Set, routeId: string, vehicule: string): void {
  if (get().battle || get().pendingCascade) return;
  const offre = offreIci(get, routeId, vehicule);
  if (!offre || offre.couvert || !offre.vendeurPresetId || offre.issue) return;
  const s = get();
  const vendeur = vendeurAuPreset(s, offre.vendeurPresetId);
  if (!vendeur) return;
  const negociateurs = sansLesHais(s, vendeur, s.party);
  const refus = refusSansNegociateur(negociateurs, s.catalogue);
  if (refus) return void s.ecrireAuJournal(entreeDeRefus(refus));
  ouvrirMarchandage(
    get, set, { kind: 'billet', routeId, vehicule, depuis: offre.depuis, vendeur: offre.vendeurPresetId, titre: t('out.bargainTitreBillet') },
    { label: nomDe(vendeur), valeur: skillBaseValue(vendeur, { skill: { id: 'marchandage' } }) }, negociateurs,
  );
}

export function creerActionsDuBillet(get: Get, set: Set) {
  return {
    marchanderLeBillet: (routeId, vehicule) => marchanderLeBillet(get, set, routeId, vehicule),
  } satisfies FabriqueDuNoyau;
}
