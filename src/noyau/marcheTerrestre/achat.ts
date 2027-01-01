/** L'achat d'une cargaison à la halle : son devis, sa décision, son marchandage. */
import type { Applique } from '../../engine/faits';
import { ouvrirLeLot, type EtatDeLEtal, type RenduDuLot, type TirerAuLot } from '../etalLotFlow';
import { ouvrirLEtape } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import { t } from '../../i18n';
import {
  marchandeurDuGroupe,
  etapeDAchat,
  etapeDeMarchandage,
  entreesDuNegoce,
  issueDuNegoce,
  entreesDuPrixTelQuel,
  oppositionDuMarchand,
  ouvrirLeChoixDeNegoce,
  prixDeCargaisonLocale,
  refusDuNegoce,
  sansMarchander,
  sansMarchandeur,
  type PrixAu,
  type DecisionDuNegoce,
  type IssueDuNegoce,
} from '../negoceDeCargaison';
import type { CascadeStep } from '../pendings/cascade';
import type { CascadeStepMeta } from '../pendings/etape';
import { garanti } from '../../lib/garanti';
import { fromBrass, PA_PER_CO, toBrass, type Money } from '../../engine/money';
import { payFromGroup, refusDuMontant, debitsDesPorteurs, faitsDuMouvement, porteursDeLaCotisation, cotisationDeLaCompagnie } from '../bourseFlow';
import { minCargoEnc } from '../../engine/landCargo';
import { type CargoCarrier, cargoTotalEnc, loadCargo, carrierCanLoad, carrierFreeEnc } from '../../engine/cargo';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { bulkCarriers, faitsDeCargaison, persistCarriersCargo, vueDuMarche } from '../carriers';
import type { IdDePorteurDeCargaison } from '../designations';
import { refuserGeste } from '../refusVisible';
import type { Jeu } from '../etat';
import { remiseMaximaleDeMarchandage } from '../etalDuMarchand';
import { dayIndex } from '../../engine/clock';
import type { Get, Set } from '../flowTypes';
import { entreeDeRefus, type SourceDuFait } from '../../engine/journal';
import { type RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { dataLabel } from '../../data/schemas/dataLabel';
import { enjeuDuMarchandage, type LandMarketState, type LandOffer, log, opposantDeRencontre, prixDuLotDeCargaison, statutDeContrebande } from './etat';
import { LAND_BUY_BARGAIN_KIND, LAND_BUY_CHOICE_KIND } from './genres';

/** Les termes de l'achat de `enc` de l'offre `offre` : ceux du commerce, ou d'une offre de contrebande le coût de son statut,
 *  les termes de son Marchandage (`termes`), et `sansMarchandage` quand son statut n'en admet pas. PUR. MSRC 40 l.124-128 ;
 *  Salzenmund 71 l.71-81 */
export function termesDAchatALaHalle(s: Jeu, offre: LandOffer, enc: number, cat: Catalogue) {
  const local = prixDeCargaisonLocale(s, s.landMarket?.placeId, offre.cargoId, cat);
  const statut = offre.statut === undefined ? undefined : statutDeContrebande(offre.statut, cat);
  const partiel = enc < offre.enc;
  const demande = offre.basePrice * ((statut?.coutPct ?? 100) / 100) * local.facteur;
  const prixGoldAu = (pct: number) => prixDuLotDeCargaison(enc, demande, partiel, pct, cat);
  return {
    partiel, prixGoldAu, refus: local.refus,
    termes: statut && cat['contrebande.json'].marchandage.achat, sansMarchandage: statut?.sansMarchandage === true,
  };
}

/** Devis d'achat d'un lot : `enc` retenu (défaut : l'offre entière dans la place libre du porteur),
 *  estimation AVANT Marchandage (après, au Marchandage consigné de l'offre), PLANCHER au meilleur Marchandage possible du groupe
 *  (`remiseMaximaleDeMarchandage`), au prix demandé sans Marchandage, et refus (`null` : le geste passe au Marchandage). Une bourse sous le
 *  plancher refuse avant le jet ; entre le plancher et le prix, elle se juge après le jet. */
export type DevisDAchatDeCargaison = { enc: number; partiel: boolean; estimationGold: number; plancherGold: number } & (
  | { refus: null; offre: LandOffer; porteur: CargoCarrier }
  | { refus: RaisonDuRefus; offre?: LandOffer; porteur?: CargoCarrier }
);

/** SOURCE UNIQUE du verdict d'achat de cargaison terrestre : `acheterALaHalle` l'applique, l'écran du marché
 *  le lit. PUR. */
export function devisDAchatDeCargaison(s: Jeu, porteurId: IdDePorteurDeCargaison, offreId: string, enc?: number, cat: Catalogue = catalogueDuProcessus()): DevisDAchatDeCargaison {
  const offre = s.landMarket?.offers.find((o) => o.id === offreId);
  if (!offre) return { enc: 0, partiel: false, estimationGold: 0, plancherGold: 0, refus: { motif: 'offreRetiree' } };
  const porteur = bulkCarriers(vueDuMarche(s), cat).find((c) => c.id === porteurId);
  const libre = porteur ? carrierFreeEnc(porteur) : 0;
  const want = Math.max(0, Math.min(Math.floor(enc ?? Math.min(offre.enc, libre || offre.enc)), offre.enc));
  const { partiel, prixGoldAu, refus, termes, sansMarchandage } = termesDAchatALaHalle(s, offre, want, cat);
  // Une offre déjà marchandée se rachète à son issue consignée, sans remarchander. CRB 028 l.182
  const consigne = offre.marchandage?.pct;
  const plancherGold = prixGoldAu(consigne ?? (sansMarchandage ? 0 : -remiseMaximaleDeMarchandage(vueDuMarche(s).party, cat, termes)));
  const base = { enc: want, partiel, estimationGold: prixGoldAu(consigne ?? 0), plancherGold, offre, porteur };
  if (want <= 0) return { ...base, refus: { motif: 'rienAAcheter' } };
  const min = minCargoEnc(cat);
  if (want < min) return { ...base, refus: { motif: 'lotMinimal', min } };
  if (!porteur) return { ...base, refus: { motif: 'sansPorteur' } };
  if (!carrierCanLoad(porteur, want)) return { ...base, refus: { motif: 'contenance', porteur: dataLabel(porteur.label), libre, capacite: porteur.capacity } };
  if (refus) return { ...base, refus: refus.raison };
  const plancher = fromBrass(plancherGold * PA_PER_CO);
  if (refusDuMontant(vueDuMarche(s), plancher)) return { ...base, refus: { motif: 'bourseSousPlancher', plancher } };
  return { ...base, porteur, refus: null };
}

/** L'achat qu'une étape de Marchandage d'achat porte (`meta`), ou que le chemin sans marchandeur conclut. */
export interface AchatALaHalle { porteurId: string; offreId: string; want: number }

export const achatDeLEtape = (step: Pick<CascadeStep, 'meta'>): AchatALaHalle => ({
  porteurId: String(step.meta?.porteurId ?? ''), offreId: String(step.meta?.offreId ?? ''), want: Number(step.meta?.want ?? 0),
});

/** Le dénouement de l'ACHAT au Marchandage `issue`, lu sur l'état : l'offre, le porteur désigné (plafond DUR #327) et
 *  la bourse relus, le prix `prixDuLotDeCargaison`. SOURCE UNIQUE de l'annonce, de l'applier `LAND_BUY_BARGAIN_KIND`
 *  et du chemin sans marchandeur. MSRC 40 l.124-128. PUR. */
export function decisionDAchatALaHalle(s: Jeu, a: AchatALaHalle, issue: IssueDuNegoce, cat: Catalogue): DecisionDuNegoce<{ source: SourceDuFait; st: LandMarketState; offre: LandOffer; porteur: CargoCarrier; prix: Money }> {
  const st = s.landMarket;
  const offre = st?.offers.find((o) => o.id === a.offreId);
  const porteur = bulkCarriers(vueDuMarche(s), cat).find((c) => c.id === a.porteurId);
  if (!st || !offre || !porteur) return refusDuNegoce([]);
  const { prixGoldAu, refus: refusDuPrix } = termesDAchatALaHalle(s, offre, a.want, cat);
  const prixAu: PrixAu = (pct) => fromBrass(prixGoldAu(pct) * PA_PER_CO);
  const prix = prixAu(issue.pct);
  const refus: RaisonDuRefus | null = a.want > offre.enc ? { motif: 'offreRetiree' }
    : !carrierCanLoad(porteur, a.want) ? { motif: 'contenance', porteur: dataLabel(porteur.label), libre: carrierFreeEnc(porteur), capacite: porteur.capacity } : null;
  if (refus) return refusDuNegoce([entreeDeRefus(refus)]);
  if (refusDuPrix) return refusDuNegoce([refusDuPrix.entree]);
  const refusDeLaBourse = refusDuMontant(vueDuMarche(s), prix);
  if (refusDeLaBourse) return refusDuNegoce([...entreesDuPrixTelQuel(issue), entreeDeRefus(refusDeLaBourse), ...entreesDuNegoce(issue, 'achat', prixAu)]);
  const source = { libelle: t('port.actionBuy') };
  return { refus: false, st, offre, porteur, prix, source, applique: [
    ...entreesDuPrixTelQuel(issue),
    ...faitsDeCargaison(vueDuMarche(s), porteur.id, [{ cargoId: offre.cargoId, enc: a.want }], cargoTotalEnc(porteur.cargo) + a.want, source),
    ...faitsDuMouvement(s, debitsDesPorteurs(porteursDeLaCotisation(vueDuMarche(s)), toBrass(prix)), -1, source),
    ...entreesDuNegoce(issue, 'achat', prixAu),
  ] };
}

/** L'issue de l'étape de Marchandage d'achat jetée `step`, aux termes de son offre. */
export function issueDAchatALaHalle(s: Jeu, step: CascadeStep, cat: Catalogue): IssueDuNegoce {
  const { offreId, want } = achatDeLEtape(step);
  const offre = s.landMarket?.offers.find((o) => o.id === offreId);
  return issueDuNegoce(s, step, 'achat', false, cat, offre && termesDAchatALaHalle(s, offre, want, cat).termes);
}

/** Conclut l'ACHAT décidé par `decisionDAchatALaHalle` : débité au groupe, CHARGÉ sur le porteur désigné avec son lieu, son
 *  jour et son prix d'achat, offre épuisée. MSRC 40 l.126-128, l.140 ; Salzenmund 71 l.59 */
export function conclureLAchatALaHalle(get: Get, set: Set, a: AchatALaHalle, issue: IssueDuNegoce): Applique {
  const d = decisionDAchatALaHalle(get(), a, issue, get().catalogue);
  if (d.refus) return d.applique;
  const { st, offre, porteur } = d;
  const { carrier: loaded } = loadCargo(porteur, {
    uid: get().forgerUnId('it'), cargoId: offre.cargoId, enc: a.want, basePriceGold: offre.basePrice,
    ...(offre.nature === undefined ? {} : { nature: offre.nature }),
    achat: { lieu: st.placeId, jour: dayIndex(get().gameTime), prixGold: toBrass(d.prix) / PA_PER_CO / a.want }, passe: st.placeId,
  });
  payFromGroup(get, set, d.prix, { motif: 'cargaison', source: d.source }, cotisationDeLaCompagnie(get(), vueDuMarche(get()).compagnieDuGroupe));
  set({
    ...persistCarriersCargo(get(), [{ carrierId: porteur.id, cargo: loaded.cargo }]),
    landMarket: { ...st, offers: st.offers.map((o) => o.id === a.offreId ? { ...o, enc: o.enc - a.want } : o).filter((o) => o.enc > 0) },
  });
  return d.applique;
}

/** L'étape de Marchandage d'achat sur la transaction et l'opposition `meta` ; annulée, rien n'est acheté. MSRC 40 l.124 */
export function marchandageDAchatALaHalle(s: Jeu, meta: CascadeStepMeta, cat: Catalogue): BuiltCascadeStep {
  const { offreId, want } = achatDeLEtape({ meta });
  const offre = garanti(s.landMarket?.offers.find((o) => o.id === offreId), offreId, 'offre à marchander');
  return etapeDeMarchandage(vueDuMarche(s), vueDuMarche(s).party, LAND_BUY_BARGAIN_KIND, t('port.actionBuy'),
    enjeuDuMarchandage(LAND_BUY_BARGAIN_KIND, 'contrebande-achat-marchandage', termesDAchatALaHalle(s, offre, want, cat).termes, cat), meta, {}, cat);
}

/** ACHAT d'une cargaison : refus de `devisDAchatDeCargaison`, puis Marchandage opposé contre le marchand, sa valeur
 *  et son jet figés à l'ouverture (MSRC 40 l.124-126). Le marchandeur marchande ou achète au prix plein (`etapeDAchat`) ;
 *  une bourse qui ne couvre pas le prix plein marchande d'office. Sans marchandeur dans le groupe, l'achat se conclut au
 *  prix du devis, comme sous un statut sans Marchandage (Salzenmund 71 l.81), et une offre déjà marchandée (`marchandage`), à son prix consigné, sans
 *  remarchander (CRB 028 l.182). */
export function acheterALaHalle(get: Get, set: Set, porteurId: IdDePorteurDeCargaison, offreId: string, enc: number): void {
  const cat = get().catalogue;
  const devis = devisDAchatDeCargaison(get(), porteurId, offreId, enc, cat);
  if (devis.refus) { refuserGeste(get, set, devis.refus); return; }
  const achat: AchatALaHalle = { porteurId, offreId, want: devis.enc };
  const best = marchandeurDuGroupe(vueDuMarche(get()).party, cat);
  const consignee = devis.offre.marchandage ?? (termesDAchatALaHalle(get(), devis.offre, devis.enc, cat).sansMarchandage ? { pct: 0 } : undefined);
  if (!best || consignee) {
    log(get, set, conclureLAchatALaHalle(get, set, achat, consignee ? { pct: consignee.pct, negociateur: null } : sansMarchandeur()));
    return;
  }
  ouvrirLeLot(get, set, { cible: 'achatALaHalle', ...achat }, t('cargo.leMarchand'));
}

/** Les dés du marchand d'un achat à la halle, puis le choix du marchandeur, ou le Marchandage d'office d'une bourse qui ne
 *  couvre pas le prix plein. MSRC 40 l.124-126 */
export function genererLAchat(s: EtatDeLEtal, { porteurId, offreId, want }: AchatALaHalle, tirer: TirerAuLot): RenduDuLot {
  const { catalogue: cat } = s;
  const { label, jet } = opposantDeRencontre(t('cargo.leMarchand'), tirer, cat);
  const achat: AchatALaHalle = { porteurId, offreId, want };
  return { poser: (get, set) => {
    const best = garanti(marchandeurDuGroupe(vueDuMarche(get()).party, cat), offreId, 'marchandeur de l’achat');
    const meta = { ...achat, opposed: oppositionDuMarchand(jet, label) };
    const plein = decisionDAchatALaHalle(get(), achat, sansMarchander(best), cat);
    if (plein.refus) ouvrirLEtape(get, set, marchandageDAchatALaHalle(get(), meta, cat), t('port.actionBuy'));
    else ouvrirLeChoixDeNegoce(get, set, etapeDAchat(LAND_BUY_CHOICE_KIND, best, meta, plein), t('port.actionBuy'));
  } };
}
