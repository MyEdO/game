/**
 * LE COMMERCE DE CARGAISON (#3371, #3612) : les choix des deux marchés de cargaison, le port (MDG 81, `portFlow.ts`) et
 * la halle (MSRC 40, `landMarketFlow.ts`), chacun sa fenêtre (`port`, `marcheDeTerre`, `SURFACES_HORS_PENDING` de
 * `modalArbiter.ts`) et sa formule. Un achat se compose en brouillon tenu par le marché (`BrouillonDAchat`) : l'offre,
 * le porteur qui la charge, l'Enc, puis se conclut ; un lot se vend ou se brade par son `uid` (`CargoLot`). La formule
 * dit aussi ce qu'un hôte en lit : les porteurs qui chargent un achat, le devis d'une offre, ce qui ferme la vente et le
 * bradage d'un lot (`marcheEnVue`).
 */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeCargaison, IdDePorteurDeCargaison, IdDOffreDeCargaison } from './designations';
import type { CorpsDesChoix } from './choixDesFenetres';
import {
  acheterAuPort,
  devisDAchatEnPort,
  devisDeVenteAuPort,
  jeterAuPort,
  refusDeBradageEnPort,
  refusDeVenteAuPort,
  vendreAuPort,
  type PortOffer,
} from './portFlow';
import { acheterALaHalle, devisDAchatDeCargaison } from './marcheTerrestre/achat';
import { devisDeVenteALaHalle, jeterALaHalle, refusDeBradageALaHalle, refusDeVenteALaHalle, vendreALaHalle } from './marcheTerrestre/vente';
import { type LandOffer } from './marcheTerrestre/etat';
import { bulkCarriers, naviresAuPort, primaryCargoCarrier, vueDuMarche } from './carriers';
import { prixDeCargaisonLocale } from './negoceDeCargaison';
import { partialSurchargePct } from '../engine/landCargo';
import { drDesCampsALAchat, type DRDesCampsALAchat } from '../engine/seaVoyage';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { CargoCarrier, CargoLot } from '../engine/cargo';
import type { Money } from '../engine/money';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { refermer } from './stateFields';

/** Ce qui fait varier le prix de base d'un achat : le prix régional des aliments, le lot partagé (MSRC 40 l.126), la remise de
 *  l'offre, le Marchandage déjà consigné. */
export type VariationDeLAchat = { genre: 'region' | 'partage' | 'remise' | 'consigne'; pourcent: number };

/** Le devis d'achat d'une offre, avant Marchandage : l'Enc retenu et sa borne, l'estimation en CO et ce qui la fait varier du
 *  prix de base, dans leur ordre, l'entrée en surcharge (MDG 54 l.71-76), le refus, les DR que le vendeur ajoute à son
 *  Marchandage (MDG 81 l.29-35). */
export interface DevisDeCargaison { enc: number; max: number; estimationGold: number; variations: VariationDeLAchat[]; surcharge: boolean; refus: RaisonDuRefus | null; drDesCamps?: DRDesCampsALAchat }

/** L'achat en composition au marché ouvert : l'offre, le porteur qui la charge, l'Enc acheté. */
export interface BrouillonDAchat { offre: IdDOffreDeCargaison; porteur: IdDePorteurDeCargaison; enc: number }

/** Estimation pour le lot entier. L'acheteur, à la cible `cible` (`null` : connu d'une rumeur), et les variations du
 *  Marchandage restent à jouer ; les prix sont nets de la taxe `taxePct` de la ville (MDG 10 l.21). */
export interface DevisDeVente { cible: number | null; ragot: boolean; estimation: Money; taxePct: number; braderie: Money | null }

/** Les variations non nulles parmi `pourcents`. */
const variationsDe = (pourcents: [genre: VariationDeLAchat['genre'], pourcent: number | undefined][]): VariationDeLAchat[] =>
  pourcents.flatMap(([genre, pourcent]) => (pourcent ? [{ genre, pourcent }] : []));
/** La variation du prix d'un aliment au lieu `lieu`, en pourcents. */
const pourcentRegional = (s: Jeu, lieu: IdDeLieu | undefined, cargoId: string | undefined, cat: Catalogue): number =>
  (cargoId === undefined ? 0 : Math.round((prixDeCargaisonLocale(s, lieu, cargoId, cat).facteur - 1) * 100));

/** Les offres, les porteurs, le brouillon d'achat et les corps d'une formule de marché. */
export interface FormuleDeMarche {
  offres: (s: Pick<Jeu, 'port' | 'landMarket'>) => readonly ({ id: IdDOffreDeCargaison; cargoId: string; label: string; enc: number; basePrice: number } & Partial<Pick<LandOffer, 'nature' | 'wine' | 'qualiteSecreteDuVin' | 'vinEvalue'> & Pick<PortOffer, 'surplus'>>)[];
  /** Les porteurs qui chargent un achat et dont les lots se vendent ici. */
  porteurs: (s: Jeu, cat: Catalogue) => CargoCarrier[];
  devisDeVente: (s: Jeu, lot: CargoLot, cat: Catalogue) => DevisDeVente;
  devis: (s: Jeu, porteurId: IdDePorteurDeCargaison, offreId: IdDOffreDeCargaison, enc: number | undefined, cat: Catalogue) => DevisDeCargaison;
  /** Pourquoi le porteur `porteurId` ne charge pas d'achat ici, et pourquoi ses lots ne s'y vendent ni ne s'y bradent
   *  (`null` : il charge et vend). */
  refusDuPorteur: (s: Jeu, porteurId: string) => RaisonDuRefus | null;
  refusDeVente: (s: Jeu, lot: CargoLot, cat: Catalogue) => RaisonDuRefus | null;
  refusDeBradage: (s: Jeu, lot: CargoLot, cat: Catalogue) => RaisonDuRefus | null;
  /** L'achat en composition ; `undefined` : aucun. */
  brouillon: (s: Pick<Jeu, 'port' | 'landMarket'>) => BrouillonDAchat | undefined;
  /** Pose (ou retire, `undefined`) l'achat en composition. */
  poser: (get: Get, set: Set, achat: BrouillonDAchat | undefined) => void;
  acheter: (get: Get, set: Set, porteurId: IdDePorteurDeCargaison, offreId: IdDOffreDeCargaison, enc: number) => void;
  vendre: (get: Get, set: Set, lotId: IdDeCargaison) => void;
  jeter: (get: Get, set: Set, lotId: IdDeCargaison) => void;
}

/** L'état `etat` d'un marché, sans son brouillon d'achat, puis avec `achat`. */
const avecLAchat = <E extends { achat?: BrouillonDAchat }>(etat: E, achat: BrouillonDAchat | undefined): E => {
  const { achat: _ancien, ...reste } = etat;
  return (achat ? { ...reste, achat } : reste) as E;
};

/** Le porteur `id` commerce-t-il au port ? */
const auPort = (s: Jeu, id: string): boolean => naviresAuPort(s).some((n) => n.uid === id);

/** MDG 81 l.13, l.19 */
const PORT: FormuleDeMarche = {
  offres: (s) => (s.port?.offers ?? []).map((o) => ({ ...o, id: o.cargoId })),
  porteurs: (s, cat) => bulkCarriers(s, cat).filter((c) => auPort(s, c.id)),
  devis: (s, porteurId, cargoId, enc, cat) => {
    const { offre, ...d } = devisDAchatEnPort(s, porteurId, cargoId, enc);
    return { ...d, ...(offre ? { drDesCamps: drDesCampsALAchat(d.enc < offre.enc, offre.surplus, cat) } : {}), variations: variationsDe([['region', pourcentRegional(s, s.port?.placeId, cargoId, cat)], ['remise', -(offre?.remisePct ?? 0)], ['consigne', offre?.marchandage?.pct]]) };
  },
  refusDuPorteur: (s, porteurId) => (auPort(s, porteurId) ? null : { motif: 'horsDuNavire' }),
  devisDeVente: devisDeVenteAuPort,
  refusDeVente: refusDeVenteAuPort,
  refusDeBradage: refusDeBradageEnPort,
  brouillon: (s) => s.port?.achat,
  poser: (get, set, achat) => set({ port: avecLAchat(garanti(get().port, 'port', 'port ouvert'), achat) }),
  acheter: acheterAuPort, vendre: vendreAuPort, jeter: jeterAuPort,
};
const HALLE: FormuleDeMarche = {
  offres: (s) => s.landMarket?.offers ?? [],
  porteurs: (s, cat) => bulkCarriers(vueDuMarche(s), cat),
  devis: (s, porteurId, offreId, enc, cat) => {
    const d = devisDAchatDeCargaison(s, porteurId, offreId, enc, cat);
    return { enc: d.enc, max: d.offre?.enc ?? 0, estimationGold: d.estimationGold, surcharge: false,
      variations: variationsDe([['region', pourcentRegional(s, s.landMarket?.placeId, d.offre?.cargoId, cat)], ['partage', d.partiel ? partialSurchargePct(cat) : 0], ['consigne', d.offre?.marchandage?.pct]]),
      refus: d.refus };
  },
  refusDuPorteur: () => null,
  devisDeVente: (...a) => devisDeVenteALaHalle(...a),
  refusDeVente: (...a) => refusDeVenteALaHalle(...a),
  refusDeBradage: (...a) => refusDeBradageALaHalle(...a),
  brouillon: (s) => s.landMarket?.achat,
  poser: (get, set, achat) => set({ landMarket: avecLAchat(garanti(get().landMarket, 'halle', 'halle ouverte'), achat) }),
  acheter: (...a) => acheterALaHalle(...a), vendre: (...a) => vendreALaHalle(...a), jeter: (...a) => jeterALaHalle(...a),
};

/** La formule de chaque fenêtre de marché. */
export const FORMULES_DES_MARCHES = { port: PORT, marcheDeTerre: HALLE } as const satisfies Record<string, FormuleDeMarche>;
/** Une fenêtre de marché de cargaison. */
export type FenetreDuMarche = keyof typeof FORMULES_DES_MARCHES;

/** La formule du marché ouvert, le port d'abord comme dans `SURFACES_HORS_PENDING` ; `null` sans marché. */
const formuleOuverte = (s: Pick<Jeu, 'port' | 'landMarket'>): FormuleDeMarche | null => (s.port ? PORT : s.landMarket ? HALLE : null);

/** Les offres du marché ouvert. */
export const offresDeCargaison = (s: Pick<Jeu, 'port' | 'landMarket'>): readonly { id: IdDOffreDeCargaison; label: string }[] =>
  formuleOuverte(s)?.offres(s) ?? [];

/** Les porteurs qui chargent un achat au marché `formule`, le porteur de défaut d'abord (`primaryCargoCarrier`). */
export function porteursDeLAchat(s: Jeu, formule: FormuleDeMarche, cat: Catalogue = catalogueDuProcessus()): CargoCarrier[] {
  const chargeurs = formule.porteurs(s, cat);
  const defaut = primaryCargoCarrier(vueDuMarche(s), cat);
  return [...chargeurs.filter((c) => c.id === defaut?.id), ...chargeurs.filter((c) => c.id !== defaut?.id)];
}

/** L'achat de l'offre `offreId` au marché `formule` : le brouillon s'il la compose, sinon son achat de défaut, sur le
 *  premier porteur qui la charge (`porteursDeLAchat`, à défaut le premier) et l'Enc que son devis retient. */
export function achatDeLOffre(
  s: Jeu, formule: FormuleDeMarche, offreId: IdDOffreDeCargaison, cat: Catalogue = catalogueDuProcessus(),
): BrouillonDAchat {
  const brouillon = formule.brouillon(s);
  if (brouillon?.offre === offreId) return brouillon;
  const porteurs = porteursDeLAchat(s, formule, cat);
  const porteur = (porteurs.find((p) => formule.devis(s, p.id, offreId, undefined, cat).refus === null) ?? porteurs[0])?.id ?? '';
  return { offre: offreId, porteur, enc: formule.devis(s, porteur, offreId, undefined, cat).enc };
}

/** Le devis de l'achat `achat` au marché `formule`. */
export const devisDeLAchat = (
  s: Jeu, formule: FormuleDeMarche, achat: BrouillonDAchat, cat: Catalogue = catalogueDuProcessus(),
): DevisDeCargaison => formule.devis(s, achat.porteur, achat.offre, achat.enc, cat);

/** Les choix de chaque marché : l'offre, le porteur et l'Enc de l'achat en composition, sa conclusion, la vente et le
 *  bradage d'un lot. */
export function choixDesMarches(get: Get, set: Set) {
  const choixDu = (fenetre: FenetreDuMarche) => {
    const f = FORMULES_DES_MARCHES[fenetre];
    const brouillon = (s: Jeu) => garanti(f.brouillon(s), fenetre, 'achat en composition');
    return {
      offre: (offreId: IdDOffreDeCargaison) => {
        const s = get();
        if (f.brouillon(s)?.offre !== offreId) set(refermer('partsReglees'));
        f.poser(get, set, achatDeLOffre(s, f, offreId, s.catalogue));
      },
      porteur: (porteur: IdDePorteurDeCargaison) => {
        const s = get();
        const achat = brouillon(s);
        f.poser(get, set, { ...achat, porteur, enc: f.devis(s, porteur, achat.offre, undefined, s.catalogue).enc });
      },
      encombrement: (enc: number) => f.poser(get, set, { ...brouillon(get()), enc }),
      acheter: () => {
        const achat = brouillon(get());
        f.poser(get, set, undefined);
        f.acheter(get, set, achat.porteur, achat.offre, achat.enc);
      },
      vendre: (lotId: IdDeCargaison) => f.vendre(get, set, lotId),
      jeter: (lotId: IdDeCargaison) => f.jeter(get, set, lotId),
    };
  };
  return { port: choixDu('port'), marcheDeTerre: choixDu('marcheDeTerre') } satisfies Partial<CorpsDesChoix>;
}
