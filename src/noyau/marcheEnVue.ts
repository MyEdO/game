/**
 * LE MARCHÉ EN VUE (#3534, #4574) — ce qu'un hôte montre du marché de cargaison qui tient la main, au port (MDG 15)
 * ou à la halle (MSRC 13), par la formule de sa fenêtre (`FORMULES_DES_MARCHES`) : la bourse du groupe ; chaque offre, son Enc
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
import { fromBrass, PA_PER_CO, type Money } from '../engine/money';
import { carrierFreeEnc, findCargoById, type CargoCarrier } from '../engine/cargo';
import { nomDe } from '../engine/nom';
import { marchandeurDuGroupe } from './negoceDeCargaison';
import { availabilityPct } from '../engine/landCargo';
import { natureAuLieu, natureIllicite } from '../engine/contrebande';
import { placeById } from './worldMap';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { bulkCarriers, planDeTransfert } from './carriers';
import { FORMULES_DES_MARCHES, achatDeLOffre, devisDeLAchat, type DevisDeVente, type FenetreDuMarche } from './cargaison';
import { totalDesBourses } from './bourseFlow';
import { refusDeChercherLaContrebande, refusDEvaluerLeVin } from './landMarketFlow';
import { fenetreDuJeu } from './combatAuto';
import { VERBE_DE_CHOIX, type AxeDe } from './choixDesFenetres';
import { garanti } from '../lib/garanti';

/** Un porteur nommé et sa place : l'Enc libre sur sa Contenance. */
export interface PorteurEnVue { id: string; nom: string; libre: number; capacite: number }

/** L'achat d'une offre : son geste en compose l'achat (`offre`) ; `compose` : l'achat en composition est le sien ;
 *  l'estimation avant Marchandage de son achat ; `surcharge` : il fait entrer la cale en surcharge (MDG 12 l.70-75). */
export interface AchatEnVue { geste: GesteDuNoyau; compose: boolean; enc: number; estimation: Money; surcharge: boolean; refus: RaisonDuRefus | null }

/** Une offre du marché : son id, son nom, la nature de sa contrebande (`null` : légale), son Enc disponible, son prix de base par Enc, la qualité révélée
 *  de son vin évalué (`LandOffer.vinEvalue` : son rang au barème du tirage et son nom ; `fiable` : le Test d'Évaluation
 *  a réussi), l'évaluation d'un vin qui ne l'est pas, et son achat. */
export interface OffreEnVue {
  id: string; nom: string; nature: string | null; dispo: number; prixParEnc: Money;
  qualite: { rang: number; nom: string; fiable: boolean } | null;
  evaluer: GesteFermable | null;
  acheter: AchatEnVue;
}

/** Le transfert d'un lot : les porteurs co-localisés qui le reçoivent, l'Enc qui passe au premier et sa borne ; son
 *  geste porte le lot, le premier porteur et cet Enc. */
export interface TransfertEnVue extends GesteFermable { vers: PorteurEnVue[]; enc: number; max: number }

/** Un lot de vrac : son uid, l'id de sa cargaison, son nom, ce qui le rend illicite ici (`null` : licite) et si ses papiers le
 *  couvrent (`enRegle`), son Enc, son prix de base par Enc, sa vente, son bradage,
 *  son transfert. */
export interface LotEnVue { uid: string; cargo: string; nom: string; nature: string | null; enRegle: boolean; enc: number; prixParEnc: Money; devis: DevisDeVente | null; vendre: GesteFermable; brader: GesteFermable; deplacer: TransfertEnVue }

/** La production habituelle et la demande du lieu sont distinctes des lots réellement en vente
 *  à cette visite. Les porteurs qui peuvent charger ici restent visibles même à vide. */
export interface MarcheEnVue {
  lieu: string;
  production: string[];
  demande: string[];
  chanceDeMarchand: number | null;
  /** La recherche de contrebande à la halle (`chercherLaContrebande`) ; `null` au port. */
  milieu: GesteFermable | null;
  marchandage: { nom: string; valeur: number } | null;
  bourse: Money;
  porteurs: PorteurEnVue[];
  offres: OffreEnVue[];
  cargaison: (PorteurEnVue & { lots: LotEnVue[] })[];
}

/** Un prix noté en CO. */
const enCo = (gold: number): Money => fromBrass(gold * PA_PER_CO);

/** Le choix `axe` du marché `fenetre`, à la valeur `valeur`. */
const choix = (fenetre: FenetreDuMarche, axe: AxeDe<FenetreDuMarche>, valeur: string): GesteDuNoyau => ({ verbe: VERBE_DE_CHOIX, args: [fenetre, axe, valeur] });

/** Le marché de cargaison qui tient la main (`fenetreDuJeu`) ; `null` : aucun ne la tient. PUR. */
export function marcheEnVue(s: Jeu, cat: Catalogue = catalogueDuProcessus()): MarcheEnVue | null {
  const cle = fenetreDuJeu(s)?.cle;
  if (cle !== 'port' && cle !== 'marcheDeTerre') return null;
  const formule = FORMULES_DES_MARCHES[cle];
  const enVue = (c: CargoCarrier): PorteurEnVue => ({ id: c.id, nom: c.label, libre: carrierFreeEnc(c), capacite: c.capacity });
  const compose = formule.brouillon(s)?.offre;
  const tous = bulkCarriers(s, cat);
  const candidat = marchandeurDuGroupe(s.party, cat);
  const local = garanti(cle === 'port' ? s.port : s.landMarket, cle, 'marché ouvert');
  const marchandises = (ids: string[]) => [...new Set(ids)].flatMap((id) => {
    const cargo = findCargoById(id, cat);
    return cargo ? [cargo.label] : [];
  });
  const trafic = 'market' in local ? local.market.trafic : s.worldMap ? placeById(s.worldMap, local.placeId)?.market?.trafic : undefined;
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
    marchandage: candidat ? { nom: nomDe(candidat.actor), valeur: candidat.value } : null,
    production: marchandises('port' in local ? [...local.port.production, ...Object.keys(local.port.surplus ?? {})] : local.market.produits),
    demande: marchandises('port' in local ? Object.keys(local.port.demande ?? {}) : local.market.demande ?? []),
    chanceDeMarchand: 'market' in local ? availabilityPct(local.market, cat) : null,
    milieu: 'market' in local ? { geste: { verbe: 'chercherLaContrebande', args: [] }, refus: refusDeChercherLaContrebande(s, cat) } : null,
    porteurs: formule.porteurs(s, cat).map(enVue),
    bourse: totalDesBourses(s.party),
    offres: formule.offres(s).map((o): OffreEnVue => ({
      id: o.id, nom: o.label, nature: nature(o.nature), dispo: o.enc, prixParEnc: enCo(o.basePrice),
      qualite: o.vinEvalue ? { ...o.vinEvalue, nom: garanti(o.qualiteSecreteDuVin, o.id, 'qualité secrète du vin').libelles[o.vinEvalue.rang] } : null,
      evaluer: o.wine && !o.vinEvalue ? { geste: { verbe: 'evaluerLeVin', args: [o.id] }, refus: refusDEvaluerLeVin(s, o.id, cat) } : null,
      acheter: achat(o.id),
    })),
    cargaison: tous.filter((c) => c.cargo.length > 0).map((c) => ({
      ...enVue(c),
      lots: c.cargo.map((l): LotEnVue => {
        const vente = formule.refusDuPorteur(s, c.id);
        const plan = planDeTransfert(tous, { fromId: c.id, lotId: l.uid });
        return {
          uid: l.uid, cargo: l.cargoId, nom: findCargoById(l.cargoId, cat)?.label ?? l.cargoId, nature: nature(natureAuLieu(l, trafic, cat)),
          enRegle: natureAuLieu(l, trafic, cat) !== undefined && natureIllicite(l, trafic, cat) === undefined, enc: l.enc, prixParEnc: enCo(l.basePriceGold),
          devis: vente ? null : formule.devisDeVente(s, l, cat),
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
