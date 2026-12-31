/**
 * LE NÉGOCE DES COMPAGNIES DE L'IA (MyEdO/game#7625) : une compagnie au but `commercer` qui a où charger achète une
 * cargaison à la halle d'un lieu quand elle la revend plus cher ailleurs, ses passages et ses péages payés, et la porte où
 * elle se vend le mieux. Elle joue par les verbes du joueur, aux règles de la halle (`landMarketFlow.ts`).
 */
import { carrierFreeEnc, findCargoById, type CargoCarrier, type CargoLot } from '../engine/cargo';
import { dayIndex } from '../engine/clock';
import { minCargoEnc, offreAttendue, partialSurchargePct } from '../engine/landCargo';
import { PA_PER_CO, toBrass } from '../engine/money';
import { currentSeason } from '../engine/travelStages';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import { conditionCtxDe, bourseDeLaCotisation } from './bourseFlow';
import { jouerPourLIA } from './piloteDeCascade';
import { suitLaRoute } from './bateauDuVoyage';
import { bulkCarriers } from './carriers';
import { vueDeLaCompagnie } from './compagnies';
import { lotsDe } from './convoi';
import type { IdDeCompagnie } from './designations';
import type { Jeu } from './etat';
import type { Get } from './flowTypes';
import { devisDAchatDeCargaison } from './marcheTerrestre/achat';
import { venteAttendue } from './marcheTerrestre/vente';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { marcheDuLieu, placeById, type MapRoute } from './worldMap';

/** Le chemin d'un lieu à un autre : ses routes, et ce qu'il coûte en sous de cuivre, ses passages et ses péages au devis du joueur. */
export type CheminDuNegoce = (depuis: IdDeLieu, vers: IdDeLieu) => { cout: number; routes: readonly MapRoute[] };

/** Un porteur et les lots qu'il tient, ou qu'il tiendrait. */
type Charge = Pick<CargoCarrier, 'id' | 'cargo'>;

/** Les porteurs de vrac que la compagnie `id` a là où elle se tient (`bulkCarriers`). PUR. */
const porteursDe = (s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie): CargoCarrier[] => bulkCarriers(vueDeLaCompagnie(s, id), s.catalogue);

/** Les porteurs `charges` prennent-ils toutes les `routes` : un bateau ne va que sur l'eau (`suitLaRoute`). PUR. */
const suivent = (s: Jeu & CatalogueDeLaPartie, charges: readonly Charge[], routes: readonly MapRoute[]): boolean => charges.every(({ id }) => {
  const p = s.possessions.find((x) => x.uid === id);
  return p?.nature !== 'navire' || routes.every((r) => suitLaRoute(p.vehicleId, r, s.catalogue));
});

/** Une vente à venir : le lieu, et ce qu'elle rapporte une fois sa route payée, en sous de cuivre. */
interface VenteAuLoin { vers: IdDeLieu; net: number }

const SUR_PLACE: ReturnType<CheminDuNegoce> = { cout: 0, routes: [] };

/** La meilleure vente des lots des porteurs `charges` de la compagnie `id`, tenus au lieu `depuis`, parmi les `lieux` où ils vont (`suivent`) : au plus haut produit
 *  net pesé par la chance d'y trouver acheteur (`venteAttendue`) ; `undefined` : aucun ne couvre `cout`, ce que les lots coûtent encore, et la
 *  route. PUR. MSRC 40 l.142-152 */
function meilleureVente(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, charges: readonly Charge[], depuis: IdDeLieu, lieux: readonly IdDeLieu[], chemin: CheminDuNegoce, cout = 0): VenteAuLoin | undefined {
  const vue = vueDeLaCompagnie(s, id), ctx = conditionCtxDe(vue);
  return lieux.flatMap((vers): (VenteAuLoin & { espere: number })[] => {
    const ventes = charges.flatMap((c) => c.cargo).flatMap((l) => venteAttendue(vue, ctx, vers, l, s.catalogue) ?? []);
    const brut = ventes.reduce((n, v) => n + v.prix, 0) - cout;
    if (brut <= 0) return [];
    const { cout: route, routes } = vers === depuis ? SUR_PLACE : chemin(depuis, vers);
    if (!suivent(s, charges, routes)) return [];
    const net = brut - route;
    return net > 0 ? [{ vers, net, espere: ventes.reduce((n, v) => n + v.prix * v.chance / 100, 0) - route }] : [];
  }).sort((a, b) => b.espere - a.espere)[0];
}

/** Le lot de `enc` points de la cargaison `cargoId`, à `basePriceGold` CO le point, acheté au lieu `lieu` ce jour. */
const lotAchete = (s: Jeu, lieu: IdDeLieu, cargoId: string, enc: number, basePriceGold: number): CargoLot =>
  ({ uid: '', cargoId, enc, basePriceGold, achat: { lieu, jour: dayIndex(s.gameTime), prixGold: basePriceGold } });

/** Le porteur le plus libre de la compagnie `id`, s'il charge le lot minimal (`minCargoEnc`). PUR. MSRC 40 l.128 */
function chargeur(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie): CargoCarrier | undefined {
  const [libre] = porteursDe(s, id).sort((a, b) => carrierFreeEnc(b) - carrierFreeEnc(a));
  return libre && carrierFreeEnc(libre) >= minCargoEnc(s.catalogue) ? libre : undefined;
}

/** Les lieux où la compagnie `id` a une affaire de cargaison parmi les `lieux` : chargée, celui de sa `meilleureVente` ;
 *  sinon, avec où charger, ceux où son porteur va (`suivent`) et dont la halle vend, au dé moyen et sans surcoût de lot partiel, un produit du lieu que sa bourse
 *  paie et qu'elle revend ailleurs plus cher, ses deux routes payées ; l'offre tirée sur place dit si l'affaire se fait. PUR. MSRC 40 l.23-41, l.142-152 ; MyEdO/game#7625 */
export function lieuxDuNegoce(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, depuis: IdDeLieu, lieux: readonly IdDeLieu[], chemin: CheminDuNegoce): IdDeLieu[] {
  const cat = s.catalogue;
  const charges = porteursDe(s, id).filter((c) => c.cargo.length);
  if (charges.length) return [meilleureVente(s, id, charges, depuis, lieux, chemin)?.vers ?? []].flat();
  const porteur = chargeur(s, id);
  if (!porteur) return [];
  const bourse = toBrass(bourseDeLaCotisation(vueDeLaCompagnie(s, id)));
  const saison = currentSeason(s.gameTime, cat);
  const ctx = conditionCtxDe(s);
  return lieux.filter((lieu) => {
    const place = placeById(s.worldMap!, lieu);
    const marche = place && marcheDuLieu(place, ctx);
    const { cout: route, routes } = lieu === depuis ? SUR_PLACE : chemin(depuis, lieu);
    return suivent(s, [porteur], routes) && marche?.produits.some((produit) => {
      const cargo = findCargoById(produit, cat);
      if (!cargo) return false;
      const { enc: offerte, basePrice } = offreAttendue(cargo, saison, marche, cat);
      const enc = Math.min(carrierFreeEnc(porteur), offerte, Math.floor(bourse / (basePrice * PA_PER_CO)));
      const achat = Math.round(enc * basePrice * PA_PER_CO);
      return enc >= minCargoEnc(cat) && meilleureVente(s, id, [{ id: porteur.id, cargo: [lotAchete(s, lieu, cargo.id, enc, basePrice)] }], lieu, lieux, chemin, achat + route) !== undefined;
    });
  });
}

/** L'achat que la compagnie `id` fait à la halle ouverte : l'offre qu'elle revend le mieux au-dessus de son prix, à
 *  l'Encombrement que son porteur et sa bourse admettent ; `undefined` : aucune. PUR. MSRC 40 l.124-128 */
function achatALaHalle(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, lieux: readonly IdDeLieu[], chemin: CheminDuNegoce): { offre: string; porteur: string; enc: number } | undefined {
  const halle = s.landMarket;
  const porteur = chargeur(s, id);
  if (!halle || !porteur) return undefined;
  const bourse = toBrass(bourseDeLaCotisation(vueDeLaCompagnie(s, id)));
  return halle.offers.flatMap((o) => {
    const entier = devisDAchatDeCargaison(s, porteur.id, o.id, undefined, s.catalogue);
    const abordable = Math.floor(bourse / (o.basePrice * PA_PER_CO * (1 + partialSurchargePct(s.catalogue) / 100)));
    const devis = Math.round(entier.estimationGold * PA_PER_CO) > bourse ? devisDAchatDeCargaison(s, porteur.id, o.id, Math.min(entier.enc, abordable), s.catalogue) : entier;
    if (devis.refus) return [];
    const vente = meilleureVente(s, id, [{ id: porteur.id, cargo: [lotAchete(s, halle.placeId, o.cargoId, devis.enc, o.basePrice)] }], halle.placeId, lieux, chemin, Math.round(devis.estimationGold * PA_PER_CO));
    return vente ? [{ offre: o.id, porteur: porteur.id, enc: devis.enc, net: vente.net }] : [];
  }).sort((a, b) => b.net - a.net)[0];
}

/** La compagnie `id` fait ses affaires à la halle de son lieu, par les verbes du joueur : elle y vend ses lots, puis achète ce
 *  qu'elle revendra (`achatALaHalle`). Un geste de l'IA (`jouerPourLIA`) par affaire, qui rend ses Tests avant la
 *  suivante. MSRC 40 l.21-156 ; MyEdO/game#7625 */
export function negocier(get: Get, id: IdDeCompagnie, lieux: readonly IdDeLieu[], chemin: CheminDuNegoce): void {
  const geste = (affaire: (actions: ActionsDuNoyau) => void) => jouerPourLIA(get, WORLD_STEP_OWNER, affaire);
  geste((actions) => actions.ouvrirLeMarche(id));
  for (const { uid } of lotsDe(get(), id, get().catalogue, true)) geste((actions) => actions.fenetreChoisir('marcheDeTerre', 'vendre', uid));
  const achat = achatALaHalle(get(), id, lieux, chemin);
  if (achat) {
    geste((actions) => {
      actions.fenetreChoisir('marcheDeTerre', 'offre', achat.offre);
      actions.fenetreChoisir('marcheDeTerre', 'porteur', achat.porteur);
      actions.fenetreChoisir('marcheDeTerre', 'encombrement', achat.enc);
      actions.fenetreChoisir('marcheDeTerre', 'acheter', true);
    });
  }
  if (get().landMarket) geste((actions) => actions.fenetreFermer('marcheDeTerre'));
}
