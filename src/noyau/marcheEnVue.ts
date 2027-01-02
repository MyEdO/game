/**
 * LE MARCHÉ EN VUE (#3534, #4574) — ce qu'un hôte montre du marché de cargaison qui tient la main, au port (MDG 78-81)
 * ou à la halle (MSRC 40), par la formule de sa fenêtre (`FORMULES_DES_MARCHES`) : la bourse du groupe ; chaque offre, son Enc
 * disponible, son prix de base par Enc, la qualité du vin évalué ou son évaluation (`evaluerLeVin`), et le choix qui en
 * compose l'achat (`fenetreChoisir(fenetre, 'offre', …)`), son estimation ; chaque porteur de vrac du groupe, sa place
 * libre, et chacun de ses lots, sa vente et son bradage (les choix `vendre` et `jeter`) et son transfert vers un porteur
 * co-localisé (`deplacerLaCargaison`, `planDeTransfert`). Le porteur, l'Enc et la conclusion de l'achat en composition
 * sont les réglages de la fenêtre (`OUVERTS_DU_CHOIX`). Prix en `Money`, ids de cargaison. Lecteur PUR, lu par la
 * projection des hôtes (`hote/projection.ts`).
 */
import type { RaisonDuRefus } from '../engine/journal';
import type { Jeu } from './etat';
import type { GesteDuNoyau, GesteFermable } from './actionsDuNoyau';
import { bourseOf } from '../engine/bourse';
import { enCo, fromBrass, PA_PER_CO, type Money } from '../engine/money';
import { carrierFreeEnc, findCargoById, nomDeLaCargaison, type CargoCarrier, type CargoLot } from '../engine/cargo';
import { nomDe } from '../engine/nom';
import { marchandeurPrevu } from './negoceDeCargaison';
import { availabilityPct } from '../engine/landCargo';
import type { DRDesCampsALAchat } from '../engine/seaVoyage';
import { natureAuLieu, natureIllicite } from '../engine/contrebande';
import { placeById } from './worldMap';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { IconId } from '../data/schemas/icons';
import { bulkCarriers, couvertureDe, estCouverte, planDeTransfert, vueDuMarche } from './carriers';
import {
  FORMULES_DES_MARCHES,
  achatDeLOffre,
  devisDeLAchat,
  type DevisDeVente,
  type FenetreDuMarche,
  type FormuleDeMarche,
  type VariationDeLAchat,
} from './cargaison';
import { partsDeLaDepense, partsDeLaVente, porteursDeLaCotisation, bourseDeLaCotisation, type MotifDePartage } from './bourseFlow';
import { refusDeChercherLaContrebande, refusDEvaluerLeVin } from './landMarketFlow';
import { fenetreDuJeu } from './combatAuto';
import { VERBE_DE_CHOIX, type AxeDe } from './choixDesFenetres';
import { garanti } from '../lib/garanti';

/** Un porteur nommé et sa place : l'Enc libre sur sa Contenance ; l'icône de sa coque, absente d'une bête. */
export interface PorteurEnVue { id: string; nom: string; libre: number; capacite: number; icone?: IconId }

/** L'achat d'une offre : son geste en compose l'achat (`offre`) ; `compose` : l'achat en composition est le sien ;
 *  l'estimation avant Marchandage de son achat ; `surcharge` : il fait entrer la cale en surcharge (MDG 54 l.71-76). */
export interface AchatEnVue { geste: GesteDuNoyau; compose: boolean; enc: number; estimation: Money; surcharge: boolean; refus: RaisonDuRefus | null }

/** Une offre du marché : son id, son nom, la nature de sa contrebande (`null` : légale), son Enc disponible, son prix de base par Enc, la qualité révélée
 *  de son vin évalué (`LandOffer.vinEvalue` : son rang au barème du tirage et son nom ; `fiable` : le Test d'Évaluation
 *  a réussi), son surplus, l'évaluation d'un vin qui ne l'est pas, et son achat. */
export interface OffreEnVue {
  id: string; nom: string; nature: string | null; icone?: IconId; dispo: number; prixParEnc: Money;
  qualite: { rang: number; nom: string; fiable: boolean } | null;
  surplus: boolean;
  evaluer: GesteFermable | null;
  acheter: AchatEnVue;
}

/** Le transfert d'un lot : les porteurs co-localisés qui le reçoivent, l'Enc qui passe au premier et sa borne ; son
 *  geste porte le lot, le premier porteur et cet Enc. */
export interface TransfertEnVue extends GesteFermable { vers: PorteurEnVue[]; enc: number; max: number }

/** Un lot de vrac : son uid, l'id de sa cargaison, son nom, ce qui le rend illicite ici (`null` : licite) et si ses papiers le
 *  couvrent (`enRegle`), ce que son porteur, s'il est illicite, a d'illicite et de licite et si ceci cache cela (`couverture`), son Enc, son prix de base par Enc et en tout, sa vente, ce qu'en reçoit chaque héros, son bradage,
 *  son transfert. */
export interface LotEnVue { uid: string; cargo: string; nom: string; nature: string | null; enRegle: boolean; couverture: { illicite: number; licite: number; cachee: boolean } | null; icone?: IconId; enc: number; prixParEnc: Money; prixDeBase: Money; devis: (DevisDeVente & { parts: PartDuGroupe[] }) | null; vendre: GesteFermable; brader: GesteFermable; deplacer: TransfertEnVue }

/** La part d'un héros du groupe dans une dépense ou une vente commune, et ce que tient sa bourse. */
export interface PartDuGroupe { heros: string; nom: string; part: Money; bourse: Money }

/** Ce que paie un achat : son prix de base, chaque variation et ce qu'elle y ajoute, la part de chaque héros du groupe et ce
 *  que tient sa bourse. */
export interface CompteDeLAchat {
  offre: string; porteur: string; enc: number;
  base: Money;
  variations: (VariationDeLAchat & { montant: Money; signe: 1 | -1 })[];
  total: Money;
  /** les DR que chaque camp ajoute à son Marchandage, le vendeur d'un lot partagé, l'acheteur d'un Surplus. MDG 81 l.33-35 */
  drDesCamps?: DRDesCampsALAchat;
  parts: PartDuGroupe[];
}

/** La production habituelle et la demande du lieu sont distinctes des lots réellement en vente
 *  à cette visite. Les porteurs qui peuvent charger ici restent visibles même à vide. */
export interface MarcheEnVue {
  lieu: string;
  production: string[];
  demande: string[];
  chanceDeMarchand: number | null;
  /** La recherche de contrebande à la halle (`chercherLaContrebande`) ; `null` au port. */
  milieu: GesteFermable | null;
  marchandage: { heros: string; nom: string; valeur: number } | null;
  bourse: Money;
  porteurs: PorteurEnVue[];
  offres: OffreEnVue[];
  /** le compte de l'achat en composition, `null` sans lui. */
  achat: CompteDeLAchat | null;
  cargaison: (PorteurEnVue & { lots: LotEnVue[] })[];
}

/** Le choix `axe` du marché `fenetre`, à la valeur `valeur`. */
const choix = (fenetre: FenetreDuMarche, axe: AxeDe<FenetreDuMarche>, valeur: string): GesteDuNoyau => ({ verbe: VERBE_DE_CHOIX, args: [fenetre, axe, valeur] });

/** Ce que chaque héros du groupe paie de `montant` pour la dépense `depense` (`partsDeLaDepense`), ou en reçoit de la vente (`partsDeLaVente`), et ce
 *  que tient sa bourse. */
export function partsDuGroupe(s: Jeu, montant: Money, depense: MotifDePartage): PartDuGroupe[] {
  const porteurs = porteursDeLaCotisation(s), parts = depense === 'vente' ? partsDeLaVente(s, montant) : partsDeLaDepense(s, porteurs, montant, depense);
  return porteurs.map((h) => ({ heros: h.id, nom: nomDe(h), part: parts[h.id] ?? fromBrass(0), bourse: bourseOf(h) }));
}

/** Le compte de l'achat que le marché `formule` compose, `null` sans lui. */
function compteDeLAchat(s: Jeu, formule: FormuleDeMarche, cat: Catalogue): CompteDeLAchat | null {
  const achat = formule.brouillon(s);
  const offre = achat && formule.offres(s).find((o) => o.id === achat.offre);
  if (!achat || !offre) return null;
  const { enc, estimationGold, variations, drDesCamps } = devisDeLAchat(s, formule, achat, cat);
  const sous = (gold: number) => Math.round(gold * PA_PER_CO);
  const total = sous(estimationGold), base = sous(enc * offre.basePrice);
  // Le dernier pas rejoint le total du devis, que son seul arrondi juge.
  let atteint = base;
  const pas = variations.map((v, k) => {
    const vers = k === variations.length - 1 ? total : Math.round(atteint * (1 + v.pourcent / 100));
    const ecart = vers - atteint;
    atteint = vers;
    return { ...v, montant: fromBrass(Math.abs(ecart)), signe: ecart < 0 ? -1 as const : 1 as const };
  });
  return {
    ...achat, enc, base: fromBrass(base), variations: pas, total: fromBrass(total), ...(drDesCamps ? { drDesCamps } : {}),
    parts: partsDuGroupe(vueDuMarche(s), fromBrass(total), 'cargaison'),
  };
}

/** Le marché de cargaison qui tient la main (`fenetreDuJeu`) ; `null` : aucun ne la tient. PUR. */
export function marcheEnVue(s: Jeu, cat: Catalogue = catalogueDuProcessus()): MarcheEnVue | null {
  const cle = fenetreDuJeu(s)?.cle;
  return cle === 'port' || cle === 'marcheDeTerre' ? marcheOuvert(s, cle, cat) : null;
}

/** Ce que traite une étape de négoce : l'offre qu'elle achète ou le lot qu'elle vend. */
type ObjetDuNegoce = { offre: string } | { lot: string };

/** Le marché resté ouvert sous la séquence qui tient la main (le Marchandage, la recherche d'un acheteur, une rumeur), et ce
 *  que traite son étape courante, l'achat qu'elle engage recomposé ; `null` sans marché ouvert dessous. PUR. */
export function marcheSousLaSequence(s: Jeu, cat: Catalogue = catalogueDuProcessus()): { cle: FenetreDuMarche; marche: MarcheEnVue; objet: ObjetDuNegoce | null } | null {
  const pc = s.pendingCascade;
  const cle = s.port ? 'port' as const : s.landMarket ? 'marcheDeTerre' as const : null;
  if (!pc || !cle) return null;
  const { cargoId, offreId = cargoId, want, porteurId, lotId } = pc.participants[pc.cursor]?.meta ?? {};
  const achat = typeof offreId === 'string' && typeof want === 'number'
    ? { offre: offreId, porteur: String(porteurId ?? ''), enc: want } : undefined;
  const compose = !achat ? s : s.port ? { ...s, port: { ...s.port, achat } } : { ...s, landMarket: s.landMarket && { ...s.landMarket, achat } };
  return { cle, marche: marcheOuvert(compose, cle, cat), objet: typeof lotId === 'string' ? { lot: lotId } : typeof offreId === 'string' ? { offre: offreId } : null };
}

/** Le marché de cargaison ouvert `cle`. PUR. */
function marcheOuvert(s: Jeu, cle: FenetreDuMarche, cat: Catalogue): MarcheEnVue {
  const formule = FORMULES_DES_MARCHES[cle];
  const iconeDuPorteur = (id: string): IconId | undefined => {
    const possession = s.possessions.find((x) => x.uid === id);
    const coque = s.vessel?.uid === id ? s.vessel.vehicleId : possession && 'vehicleId' in possession ? possession.vehicleId : undefined;
    return coque === undefined ? undefined : entreeDe('vehicles', coque, cat)?.icon;
  };
  const enVue = (c: CargoCarrier): PorteurEnVue => {
    const icone = iconeDuPorteur(c.id);
    return { id: c.id, nom: c.label, libre: carrierFreeEnc(c), capacite: c.capacity, ...(icone ? { icone } : {}) };
  };
  const iconeDe = (cargoId: string) => {
    const icone = findCargoById(cargoId, cat)?.icon;
    return icone ? { icone } : {};
  };
  const compose = formule.brouillon(s)?.offre;
  const tous = bulkCarriers(s, cat);
  const candidat = marchandeurPrevu(s.party, cat);
  const local = garanti(cle === 'port' ? s.port : s.landMarket, cle, 'marché ouvert');
  const marchandises = (ids: string[]) => [...new Set(ids)].flatMap((id) => {
    const cargo = findCargoById(id, cat);
    return cargo ? [cargo.label] : [];
  });
  const trafic = 'market' in local ? local.market.trafic : s.worldMap ? placeById(s.worldMap, local.placeId)?.market?.trafic : undefined;
  const natureDuLot = (l: CargoLot) => natureIllicite(l, trafic, cat);
  const nature = (id: string | undefined) => (id === undefined ? null
    : garanti(cat['contrebande.json'].natures.find((n) => n.id === id), id, 'nature de contrebande').label);
  const achat = (id: string): AchatEnVue => {
    const devis = devisDeLAchat(s, formule, achatDeLOffre(s, formule, id, cat), cat);
    return {
      geste: choix(cle, 'offre', id), compose: compose === id,
      enc: devis.enc, estimation: enCo(devis.estimationGold), surcharge: devis.surcharge, refus: devis.refus,
    };
  };
  return {
    lieu: local.label,
    marchandage: candidat ? { heros: candidat.id, nom: nomDe(garanti(s.party.find((h) => h.id === candidat.id), candidat.id, 'marchandeur attendu')), valeur: candidat.value } : null,
    production: marchandises('port' in local ? [...local.port.production, ...Object.keys(local.port.surplus ?? {})] : local.market.produits),
    demande: marchandises('port' in local ? Object.keys(local.port.demande ?? {}) : local.market.demande ?? []),
    chanceDeMarchand: 'market' in local ? availabilityPct(local.market, cat) : null,
    milieu: 'market' in local ? { geste: { verbe: 'chercherLaContrebande', args: [] }, refus: refusDeChercherLaContrebande(s, cat) } : null,
    porteurs: formule.porteurs(s, cat).map(enVue),
    bourse: bourseDeLaCotisation(s),
    offres: formule.offres(s).map((o): OffreEnVue => ({
      id: o.id, nom: o.label, nature: nature(o.nature), ...iconeDe(o.cargoId), dispo: o.enc, prixParEnc: enCo(o.basePrice),
      qualite: o.vinEvalue ? { ...o.vinEvalue, nom: garanti(o.qualiteSecreteDuVin, o.cargoId, 'qualité secrète du vin').libelles[o.vinEvalue.rang] } : null,
      surplus: !!o.surplus,
      evaluer: o.wine && !o.vinEvalue ? { geste: { verbe: 'evaluerLeVin', args: [o.id] }, refus: refusDEvaluerLeVin(s, o.id, cat) } : null,
      acheter: achat(o.id),
    })),
    achat: compteDeLAchat(s, formule, cat),
    cargaison: tous.filter((c) => c.cargo.length > 0).map((c) => ({
      ...enVue(c),
      lots: c.cargo.map((l): LotEnVue => {
        const illicite = natureDuLot(l) !== undefined;
        const couverture = couvertureDe(c.cargo, natureDuLot);
        const vente = formule.refusDuPorteur(s, c.id);
        const plan = planDeTransfert(tous, { fromId: c.id, lotId: l.uid });
        const devis = vente ? null : formule.devisDeVente(s, l, cat);
        return {
          uid: l.uid, cargo: l.cargoId, nom: nomDeLaCargaison(l.cargoId, cat), nature: nature(natureAuLieu(l, trafic, cat)),
          enRegle: natureAuLieu(l, trafic, cat) !== undefined && !illicite, couverture: illicite ? { ...couverture, cachee: estCouverte(couverture) } : null, ...iconeDe(l.cargoId), enc: l.enc, prixParEnc: enCo(l.basePriceGold), prixDeBase: enCo(l.basePriceGold * l.enc),
          devis: devis && { ...devis, parts: partsDuGroupe(vueDuMarche(s), devis.estimation, 'vente') },
          vendre: { geste: choix(cle, 'vendre', l.uid), refus: vente ?? formule.refusDeVente(s, l, cat) },
          brader: { geste: choix(cle, 'jeter', l.uid), refus: vente ?? formule.refusDeBradage(s, l, cat) },
          deplacer: {
            geste: { verbe: 'deplacerLaCargaison', args: [l.uid, plan.to?.id ?? '', plan.enc] }, refus: plan.refus,
            vers: plan.dests.map(enVue), enc: plan.enc, max: plan.maxEnc,
          },
        };
      }),
    })),
  };
}
