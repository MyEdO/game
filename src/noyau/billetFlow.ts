/**
 * LE BILLET d'un passage payant — EDO 09 l.65 (billet d'auteur : forfait par place, payé une fois,
 * d'avance, marchandable) et LDB 51 l.178 (billet IMPLICITE d'une route sans billet d'auteur : classe × km).
 *
 * UNE offre par départ (`offreDePassage`), lue par l'écran de départ (`WorldMapView`) ET par le débit
 * (`travelFlow.partirEnVoyage`) : l'estimation et le paiement appellent la même fonction de prix
 * (`engine/travel.transportCost`). Le billet payé vit chez la compagnie qui l'a pris (`Compagnie.billet`), celle du groupe
 * comprise, jusqu'à son dernier tronçon ; l'issue de son Marchandage aussi (`Compagnie.marchandagesDeBillet`, un Test par
 * billet et par compagnie). MyEdO/game#6406
 */
import { kmDeLaRoute } from './mesureDesRoutes';
import type { DevisDeTrajet } from './devisDeTrajet';
import type { IdDeLieu } from '../lib/idDeLieu';
import { nomDe } from '../engine/nom';
import type { Get, Set } from './flowTypes';
import type { Compagnie, Jeu } from './etat';
import type { IdDeCompagnie, IdDeRoute, IdDeModeDeVoyage } from './designations';
import { cleDeBillet, lieuDuGroupe, type MapRoute, type RouteBillet, type WorldMap } from './worldMap';
import { otherEnd } from './routesDuPlan';
import { billetImplicite, type TarifDePassage, type TravelMode } from '../engine/travel';
import { MARCHANDAGE, type BargainOutcome } from '../engine/bargain';
import { t } from '../i18n';
import { skillBaseValue } from '../engine/skills';
import { entreeDeGeste, entreeDeRefus } from '../engine/journal';
import { garanti } from '../lib/garanti';
import { payFromGroup } from './bourseFlow';
import { avecLaCompagnie, compagnieParId, designeLaCompagnie, effectifDesVoyageurs, type VoyageursDuTrajet } from './compagnies';
import { sansLesHais } from './accueil';
import { ouvrirMarchandage, refusSansNegociateur } from './inspectionDeLEtal';
import { vendeurAuPreset } from './monde/sceneNpc';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { GestesDe } from './classesDesActions';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Le billet payé qu'une compagnie tient en main : ses routes restantes, dans l'ordre du trajet. */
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
      /** Issue du Marchandage d'un billet d'AUTEUR (EDO 09 l.65). */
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
    km += kmDeLaRoute(map, r);
    ici = otherEnd(r, ici);
  }
  return { arriveeId: ici, km };
}

/** Le billet en main couvre-t-il ce départ ? */
function couvre(billet: BilletEnMain | undefined, routeId: string, mode: TravelMode): billet is BilletEnMain {
  return !!billet && billet.vehicule === mode && billet.routesRestantes[0] === routeId;
}

/** Le billet en main après un départ sur `routeId` en `mode` à l'offre `offre`, à la classe `classeId` d'un achat : celui qu'on
 *  tient, d'un tronçon de moins, ou celui qu'on achète, pour ses routes suivantes ; `undefined` : plus aucun tronçon payé. */
export function billetApresDepart(billet: BilletEnMain | undefined, offre: OffreDePassage | null, routeId: string, mode: TravelMode, classeId: string): BilletEnMain | undefined {
  if (!offre) return undefined;
  const apres = offre.couvert ? { ...billet!, routesRestantes: billet!.routesRestantes.slice(1) } : { routeId, vehicule: mode, classeId, routesRestantes: offre.suite };
  return apres.routesRestantes.length ? apres : undefined;
}

/** Ce que coûtent, en sous de cuivre, les passages d'un chemin dont chaque tronçon se devise seul : celui que couvre le billet
 *  pris plus tôt sur ce chemin ne coûte rien. PUR. MyEdO/game#6406 */
export function prixDesPassages(chemin: readonly { route: Pick<MapRoute, 'id'>; mode: TravelMode; passage: number; billet?: BilletEnMain }[]): number {
  let total = 0;
  let enMain: BilletEnMain | undefined;
  for (const { route, mode, passage, billet } of chemin) {
    if (couvre(enMain, route.id, mode)) enMain = { ...enMain, routesRestantes: enMain.routesRestantes.slice(1) };
    else {
      total += passage;
      enMain = billet;
    }
  }
  return total;
}

/** L'offre de passage payant au départ de `route` depuis `departId` en `mode`, au billet en main et aux Marchandages de la
 *  compagnie qui part ; `null` si `mode` n'est pas un passage payant. */
export function offreDePassage(
  map: WorldMap,
  route: MapRoute,
  mode: TravelMode,
  departId: IdDeLieu,
  { billet, marchandagesDeBillet: marchandages = {} }: Pick<Compagnie, 'billet' | 'marchandagesDeBillet'> = {}, cat: Catalogue = catalogueDuProcessus()
): OffreDePassage | null {
  if (couvre(billet, route.id, mode)) return { couvert: true, arriveeId: parcours(map, departId, billet.routesRestantes).arriveeId, classeId: billet.classeId };
  const auteur = billetDAuteur(route, mode, departId);
  const tarif: TarifDePassage | null = auteur ? { price: auteur.price, paliers: auteur.marchandage?.paliers } : billetImplicite(kmDeLaRoute(map, route), mode, cat);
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

/** L'offre de passage de la compagnie `id` au lieu où elle se tient, sur `routeId` en `vehicule`, lue dans l'état. */
function offreDe(s: Jeu, id: IdDeCompagnie, routeId: string, vehicule: string, cat: Catalogue = catalogueDuProcessus()): OffreDePassage | null {
  const { worldMap } = s;
  const ici = lieuDuGroupe(s, id);
  const route = worldMap?.routes.find((r) => r.id === routeId);
  return worldMap && ici && route ? offreDePassage(worldMap, route, vehicule, ici.id, compagnieParId(s, id), cat) : null;
}

/** Les `voyageurs` partent au passage `passage` de leur devis (`devisDeTrajet`) : leur billet présenté s'il couvre la route ; sinon
 *  le prix payé d'avance de leur cotisation (`payFromGroup`), un fait d'argent au journal par porteur débité ; leur compagnie
 *  garde en main ce qu'il en reste, ou rien. EDO 09 l.65 ; LDB 51 l.178 ; MyEdO/game#6406 */
export function prendreLePassage(get: Get, set: Set, voyageurs: VoyageursDuTrajet, mode: TravelMode, passage: DevisDeTrajet['passage']): void {
  const groupe = voyageurs === 'groupe';
  const id = groupe ? get().compagnieDuGroupe : voyageurs.compagnie;
  if (passage?.offre?.couvert) get().ecrireAuJournal(entreeDeGeste(groupe ? null : designeLaCompagnie(get(), id), { verbe: 'presenterLeBillet', mode }));
  if (passage?.cost) {
    get().ecrireAuJournal(garanti(payFromGroup(get, set, passage.cost, { motif: 'passage', source: { libelle: t('tour.journal.passage') } }, groupe ? undefined : voyageurs), id, 'passage payable (`refusDuTrajet`)').faits);
  }
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, ({ billet: _parti, ...c }) => (passage?.billet ? { ...c, billet: passage.billet } : c)) }));
}

/** « Marchander » le billet (EDO 09 l.65) d'une compagnie, par défaut celle du groupe, au lieu où elle se tient : Test opposé
 *  de ses membres contre le vendeur du preset, UN par billet. MyEdO/game#6406 */
export function marchanderLeBillet(get: Get, set: Set, routeId: string, vehicule: string, compagnie: IdDeCompagnie = get().compagnieDuGroupe): void {
  if (get().battle || get().pendingCascade) return;
  const s = get();
  const offre = offreDe(s, compagnie, routeId, vehicule, s.catalogue);
  if (!offre || offre.couvert || !offre.vendeurPresetId || offre.issue) return;
  const vendeur = vendeurAuPreset(s, offre.vendeurPresetId);
  if (!vendeur) return;
  const negociateurs = sansLesHais(s, vendeur, effectifDesVoyageurs(s, compagnie === s.compagnieDuGroupe ? 'groupe' : { compagnie }));
  const refus = refusSansNegociateur(negociateurs, s.catalogue);
  if (refus) return void s.ecrireAuJournal(entreeDeRefus(refus));
  ouvrirMarchandage(
    get, set, { kind: 'billet', compagnie, routeId, vehicule, depuis: offre.depuis, vendeur: offre.vendeurPresetId, titre: t('out.bargainTitreBillet') },
    { label: nomDe(vendeur), valeur: skillBaseValue(vendeur, MARCHANDAGE, s.catalogue) }, negociateurs,
  );
}

/** Les actions que `creerActionsDuBillet` joue. */
export interface ActionsDuBillet {
  /** « Marchander » le billet de `routeId` en `modeDeVoyage` depuis le lieu courant (`billetFlow`). */
  marchanderLeBillet: (routeId: IdDeRoute, modeDeVoyage: IdDeModeDeVoyage, compagnie?: IdDeCompagnie) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  marchanderLeBillet: { classe: 'monde', sujets: [2] },
} as const satisfies GestesDe<ActionsDuBillet>;

export function creerActionsDuBillet(get: Get, set: Set) {
  return {
    marchanderLeBillet: (routeId, vehicule, compagnie) => marchanderLeBillet(get, set, routeId, vehicule, compagnie),
  } satisfies FabriqueDuNoyau;
}
