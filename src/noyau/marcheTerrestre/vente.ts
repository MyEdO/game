/** La vente d'une cargaison à la halle : l'acheteur, le charme, le marchandage, la braderie. */
import type { IdDeLieu } from '../../lib/idDeLieu';
import { marcheDuLieu, placeById } from '../worldMap';
import type { ConditionCtx } from '../../engine/conditionsDuFlux';
import type { Combatant } from '../../engine/types';
import type { Applique } from '../../engine/faits';
import { natureAuLieu } from '../../engine/contrebande';
import type { TestDesigne } from '../../engine/skills';
import { ouvrirLeLot, type EtatDeLEtal, type RenduDuLot, type TirerAuLot } from '../etalLotFlow';
import { composeRollLabel } from '../libellesDeJet';
import { monoStep, openWorldTest } from '../rollSeam';
import { testeurPrevu } from '../jetDeGroupe';
import { compteurDeSequence } from '../sequenceOuverte';
import type { BuiltCascadeStep } from '../stepBrand';
import { t } from '../../i18n';
import {
  marchandeurDuGroupe,
  etapeDeConclusion,
  etapeDeMarchandage,
  issueDuNegoce,
  entreesDuPrixTelQuel,
  oppositionDuMarchand,
  ouvrirLeChoixDeNegoce,
  prixDeCargaisonLocale,
  refusDuNegoce,
  sansMarchander,
  sansMarchandeur,
  type PrixAu,
  type TermesDeBradage,
  type DecisionDuNegoce,
  type IssueConclue,
  type IssueDuNegoce,
  prixDeVenteLocal,
  sourceDeVente,
} from '../negoceDeCargaison';
import type { CascadeStep } from '../pendings/cascade';
import { garanti } from '../../lib/garanti';
import { toBrass, type Money, enCo } from '../../engine/money';
import { distributeCredit, faitsDuMouvement, mouvementDeLaBourseDuGroupe, partsDuGain } from '../bourseFlow';
import {
  availabilityPct,
  tradeRumourApplies,
  sellDemandTarget,
  sellOfferPct,
  landDumpingPct,
  type RumeurDePrix,
  tradeRumourMult,
} from '../../engine/landCargo';
import { type CargoLot, type CargoCarrier, cargoTotalEnc, findCargoById } from '../../engine/cargo';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { faitsDeCargaison, lotDeCargaison, persistCarriersCargo, vueDuMarche } from '../carriers';
import type { IdDeCargaison } from '../designations';
import { refuserGeste } from '../refusVisible';
import { rumeursDePrix } from '../rumeurs';
import type { Jeu } from '../etat';
import { dayIndex, joursParSemaine } from '../../engine/clock';
import type { Get, Set } from '../flowTypes';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { SourceDuFait } from '../../engine/journal';
import { enjeuDuMarchandage, type LandMarketState, log, opposantDeRencontre } from './etat';
import { LAND_BUY_BARGAIN_KIND, LAND_SELL_BARGAIN_KIND, LAND_SELL_BUYER_KIND, LAND_SELL_CHARM_KIND, LAND_SELL_CONCLUSION_KIND } from './genres';
import { achatDeLEtape, termesDAchatALaHalle } from './achat';
import { type CascadeStepMeta } from '../pendings/metaDEtape';

/**
 * VENTE d'un lot du convoi (MSRC 40 l.128-154) : trouver un acheteur (Demande = Taille×10, +30 si
 * Commerce), Mise à prix (% du prix de base par Richesse), Marchandage opposé facultatif. Un échec laisse le
 * meneur proposer la MOITIÉ DU LOT (`etapeDeLaMoitie`) — la Demande visée, elle, ne bouge pas (MSRC 40 l.140).
 * La conclusion (`etapeDeConclusion`) marchande, retire le lot vendu et crédite la bourse, ou se refuse (MSRC 40 l.152).
 *
 * Le dé d'acheteur est un dé de MONDE routé par la porte (`openWorldTest`, porteur `WORLD_STEP_OWNER`) — MÊME
 * chemin que son jumeau maritime (`portFlow.openPortSellBuyerStep`) : le siège qui possède le monde
 * le POSE quand l'option « Dés fixés » est active, et le voit passer sinon.
 */
export function vendreALaHalle(get: Get, set: Set, lotId: IdDeCargaison): void {
  const s = get();
  const tenu = lotDeCargaison(vueDuMarche(s), lotId, s.catalogue);
  if (!s.landMarket || !tenu) return;
  const refus = refusDeVenteALaHalle(s, tenu.lot, s.catalogue);
  if (refus) { refuserGeste(get, set, refus); return; }
  if (acheteurConnu(s, s.landMarket, tenu.lot, s.catalogue)) ouvrirLeMarchandageDeVente(get, set, lotId, tenu.lot.enc);
  else openLandSellBuyerStep(get, set, lotId, tenu.lot.enc, true, 1);
}

/** Refus de vendre le lot `lot` à la halle : le refus du prix local, le lieu où il fut acheté ou proposé sans vente, avant une
 *  semaine ; `null` sinon. Tombe dans `vendreALaHalle`, lu par l'écran. MSRC 40 l.138, l.140 */
export function refusDeVenteALaHalle(s: Jeu, lot: CargoLot, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const st = s.landMarket;
  if (!st) return null;
  const attente = (motif: 'venteAuLieuDAchat' | 'venteSansAcheteur', depuis: { lieu: IdDeLieu; jour: number } | undefined): RaisonDuRefus | null => {
    const jour = (depuis?.jour ?? 0) + joursParSemaine(cat);
    return depuis?.lieu === st.placeId && dayIndex(s.gameTime) < jour ? { motif, cargaison: { id: lot.cargoId }, jour } : null;
  };
  return prixDeCargaisonLocale(s, st.placeId, lot.cargoId, cat).refus?.raison
    ?? attente('venteAuLieuDAchat', lot.achat) ?? attente('venteSansAcheteur', lot.refus);
}

/** Le lot `lot` est-il illicite à la halle `st`, papiers compris (`natureAuLieu`) ? */
const illiciteALaHalle = (st: LandMarketState, lot: CargoLot, cat: Catalogue): boolean => natureAuLieu(lot, st.market.trafic, cat) !== undefined;

/** La rumeur du milieu dont le lot illicite `lot` trouve l'acheteur à la halle `st` ; `undefined` : il se cherche. PUR.
 *  Salzenmund 71 l.55, l.98-113 */
const acheteurConnu = (s: Jeu, st: LandMarketState, lot: CargoLot, cat: Catalogue): RumeurDePrix | undefined =>
  (illiciteALaHalle(st, lot, cat) ? rumeursDePrix(s).find((r) => tradeRumourApplies(r, vueDuMarche(s).compagnieDuGroupe, st.placeId, lot.cargoId, 'contrebande.json')) : undefined);

/** La cible du d100 qui cherche l'acheteur du lot `lot` à la halle `st`. PUR. MSRC 40 l.140 ; Salzenmund 71 l.57 */
const cibleDeLAcheteur = (st: LandMarketState, lot: CargoLot, cat: Catalogue): number =>
  (illiciteALaHalle(st, lot, cat) ? availabilityPct(st.market, cat, cat['contrebande.json'].recherche) : sellDemandTarget(st.market, cat));

/** Pose sur le lot `lotId` le refus d'une recherche close sans vente à la halle ouverte, ce jour. MSRC 40 l.140 */
export function poserLeRefus(get: Get, set: Set, lotId: IdDeCargaison): void {
  const s = get();
  const st = s.landMarket;
  const tenu = lotDeCargaison(vueDuMarche(s), lotId, s.catalogue);
  if (!st || !tenu) return;
  const refus = { lieu: st.placeId, jour: dayIndex(s.gameTime) };
  set(persistCarriersCargo(s, [{ carrierId: tenu.porteur.id, cargo: tenu.porteur.cargo.map((l) => (l.uid === lotId ? { ...l, refus } : l)) }]));
}

/** 1. Trouver un acheteur (dé de MONDE, MSRC 40 l.140) : cible = `cibleDeLAcheteur`. Échec sur la 1ʳᵉ
 *  tentative → le meneur propose la MOITIÉ du lot (`etapeDeLaMoitie`), 2ᵉ tentative, MÊME cible (`attempt:2`), ou
 *  renonce. */
export function openLandSellBuyerStep(get: Get, set: Set, lotId: IdDeCargaison, sellEnc: number, allowHalfRetry: boolean, attempt: 1 | 2): void {
  const s = get();
  const st = s.landMarket;
  const lot = lotDeCargaison(vueDuMarche(s), lotId, s.catalogue)?.lot;
  if (!st || !lot) return;
  openWorldTest(get, set, {
    actionLabel: t('port.buyerSearch'),
    cible: cibleDeLAcheteur(st, lot, s.catalogue),
    verdict: { reussite: t('seuil.acheteurTrouve'), echec: t('seuil.aucunAcheteur') },
  }, LAND_SELL_BUYER_KIND, { lotId, sellEnc, retryHalf: allowHalfRetry, attempt });
}

/** La vente qu'une étape de Marchandage de vente ou de conclusion porte (`meta`). */
export interface VenteALaHalle { lotId: IdDeCargaison; sellEnc: number }

export const venteDeLEtape = (step: Pick<CascadeStep, 'meta'>): VenteALaHalle => ({ lotId: step.meta?.lotId ?? '', sellEnc: step.meta?.sellEnc ?? 0 });

/** Les termes de la vente `v` du lot `lot` à la halle `st` : le prix à la variation `pct` du Marchandage (MSRC 40 l.152) d'une
 *  offre par point d'Enc. Licite, la Mise à prix (MSRC 40 l.142-150) et la rumeur du board que la compagnie du groupe a entendue et qui
 *  vise ce Lieu et ce bien (MSRC 40 l.174). Illicite, le prix de base à l'acheteur connu, le prix payé à l'acheteur de rencontre, à
 *  défaut le prix de base, aux `termes` de la contrebande (Salzenmund 71 l.59, l.81), hors de la taxe de la ville (`prixDeVenteLocal`). PUR. */
function termesDeVenteALaHalle(s: Jeu, st: LandMarketState, v: VenteALaHalle, lot: CargoLot, cat: Catalogue) {
  const illicite = illiciteALaHalle(st, lot, cat);
  const { facteur, taxePct, refus } = illicite ? { ...prixDeCargaisonLocale(s, st.placeId, lot.cargoId, cat), taxePct: 0 } : prixDeVenteLocal(s, st.placeId, lot.cargoId, cat);
  const connu = acheteurConnu(s, st, lot, cat);
  const base = lot.basePriceGold * facteur;
  const offre = !illicite ? base * (sellOfferPct(st.market, cat) / 100) * tradeRumourMult(rumeursDePrix(s), vueDuMarche(s).compagnieDuGroupe, st.placeId, lot.cargoId)
    : connu ? base * connu.mult : lot.achat?.prixGold ?? base;
  const prixAu: PrixAu = (pct) => enCo(v.sellEnc * offre * (1 + pct / 100));
  return { prixAu, taxePct, refus, termes: illicite ? cat['contrebande.json'].marchandage.vente : undefined };
}

/** Les termes de la vente marchandée `v`, sa halle ouverte et son lot tenu. */
function termesDeLaVente(s: Jeu, v: VenteALaHalle, cat: Catalogue) {
  const st = garanti(s.landMarket, v.lotId, 'halle de la vente marchandée');
  return termesDeVenteALaHalle(s, st, v, garanti(lotDeCargaison(vueDuMarche(s), v.lotId, cat), v.lotId, 'lot de la vente marchandée').lot, cat);
}

/** L'issue et le prix de la vente que porte l'étape de Marchandage jetée `step`. */
export function negoceDeVenteALaHalle(s: Jeu, step: CascadeStep, cat: Catalogue): { issue: IssueDuNegoce; prixAu: PrixAu } {
  const { prixAu, termes } = termesDeLaVente(s, venteDeLEtape(step), cat);
  return { issue: issueDuNegoce(s, step, 'vente', false, cat, termes), prixAu };
}

/** Le dénouement de la VENTE au Marchandage `issue`, lu sur l'état : le lot relu, ses termes (`termesDeVenteALaHalle`).
 *  SOURCE UNIQUE de l'étape de conclusion, qui l'affiche, et de son application. Le prix fait par le Marchandage est un
 *  fait de son étape (`appliqueDuMarchandageDeVente`). PUR. */
export function decisionDeVenteALaHalle(s: Jeu, v: VenteALaHalle, issue: IssueConclue, cat: Catalogue): DecisionDuNegoce<{ source: SourceDuFait; porteur: CargoCarrier; lot: CargoLot; prix: Money; credits: Record<string, Money>; connu: RumeurDePrix | undefined }> {
  const st = s.landMarket;
  const tenu = lotDeCargaison(vueDuMarche(s), v.lotId, cat);
  if (!st || !tenu) return refusDuNegoce([]);
  const { porteur, lot } = tenu;
  const { prixAu, taxePct, refus } = termesDeVenteALaHalle(s, st, v, lot, cat);
  if (refus) return refusDuNegoce([refus.entree]);
  const prix = prixAu(issue.pct);
  const credits = partsDuGain(vueDuMarche(s), prix);
  const source = sourceDeVente(t('port.actionSell'), taxePct);
  return { refus: false, porteur, lot, prix, credits, source, connu: acheteurConnu(s, st, lot, cat), applique: [
    ...entreesDuPrixTelQuel(issue),
    ...faitsDeCargaison(vueDuMarche(s), porteur.id, [{ cargoId: lot.cargoId, enc: -v.sellEnc }], cargoTotalEnc(porteur.cargo) - v.sellEnc, source),
    ...faitsDuMouvement(s, credits, 1, source),
  ] };
}

/** Conclut la VENTE décidée par `decisionDeVenteALaHalle` : retire le lot (ou la fraction vendue) du porteur, crédite
 *  les bourses par tête, éteint la rumeur de l'acheteur connu. MSRC 40 l.128-154 */
export function conclureLaVenteALaHalle(get: Get, set: Set, v: VenteALaHalle, issue: IssueConclue): Applique {
  const d = decisionDeVenteALaHalle(get(), v, issue, get().catalogue);
  if (d.refus) return d.applique;
  const { porteur, lot, connu } = d;
  const lots = porteur.cargo;
  const newCargo = v.sellEnc >= lot.enc ? lots.filter((l) => l.uid !== v.lotId) : lots.map((l) => l.uid === v.lotId ? { ...l, enc: l.enc - v.sellEnc } : l);
  distributeCredit(get, set, d.prix, d.source, d.credits);
  set(persistCarriersCargo(get(), [{ carrierId: porteur.id, cargo: newCargo }]));
  if (connu) set({ rumeurs: get().rumeurs.filter((r) => r !== connu) });
  return d.applique;
}

/** L'étape de conclusion de la vente `v` à l'issue `issue`, lue sur l'état ; avec l'`opposition` du Marchandage pas
 *  encore joué, elle le propose, et pour un lot illicite le Test de Charme qui le précède. MSRC 40 l.152 ; Salzenmund 71 l.59 */
function conclusionDeVenteALaHalle(s: Jeu, v: VenteALaHalle, issue: IssueDuNegoce, opposition: CascadeStepMeta | undefined, cat: Catalogue): BuiltCascadeStep {
  const lot = lotDeCargaison(vueDuMarche(s), v.lotId, cat)?.lot;
  const charme = !!s.landMarket && !!lot && illiciteALaHalle(s.landMarket, lot, cat) && !!testeurPrevu({ membres: vueDuMarche(s).party }, CHARME, cat);
  return etapeDeConclusion(s, LAND_SELL_CONCLUSION_KIND, { ...v }, issue, decisionDeVenteALaHalle(s, v, issue, cat), opposition, charme, cat);
}

/** L'étape de Marchandage de vente sur la transaction et l'opposition `meta` ; annulée, la conclusion à la Mise à prix,
 *  au marchandeur `porteur`, la remplace. MSRC 40 l.152 */
export function marchandageDeVenteALaHalle(s: Jeu, meta: CascadeStepMeta, porteur: Combatant, cat: Catalogue): BuiltCascadeStep {
  const v = venteDeLEtape({ meta });
  return etapeDeMarchandage(vueDuMarche(s), vueDuMarche(s).party, LAND_SELL_BARGAIN_KIND, t('port.actionSell'),
    enjeuDuMarchandage(LAND_SELL_BARGAIN_KIND, 'contrebande-vente-marchandage', termesDeLaVente(s, v, cat).termes, cat), meta, {
      remplacement: [conclusionDeVenteALaHalle(s, v, sansMarchander(porteur), undefined, cat)],
    }, cat);
}

/** L'étape de Charme qui précède le Marchandage de la vente d'un lot illicite ; son `meta` garde la transaction et, sous
 *  `acheteur`, l'opposition du Marchandage qui suit. Salzenmund 71 l.59 */
export function charmeDeVenteALaHalle(s: Jeu, { opposed, ...transaction }: CascadeStepMeta, cat: Catalogue): BuiltCascadeStep {
  const { difficulty, dr } = cat['contrebande.json'].charme;
  return garanti(monoStep({
    id: `${LAND_SELL_CHARM_KIND}-${compteurDeSequence(s, 'test')}`,
    kind: LAND_SELL_CHARM_KIND,
    label: composeRollLabel(undefined, t('cargo.charmerLAcheteur'), CHARME, cat),
    groupe: { membres: vueDuMarche(s).party },
    test: CHARME,
    difficulty,
    stake: combatStakeRef(LAND_SELL_CHARM_KIND, { values: { dr } }, cat),
    meta: { ...transaction, acheteur: garanti(opposed, LAND_SELL_CHARM_KIND, 'opposition figée de l’acheteur') },
  }, cat), LAND_SELL_CHARM_KIND, 'étape de Charme');
}

/** 2. Une fois l'acheteur trouvé, la conclusion à la Mise à prix, qui propose le Marchandage opposé contre
 *  l'acheteur, sa valeur et son jet figés à l'ouverture (MSRC 40 l.124, l.152). Sans marchandeur dans le groupe, la
 *  conclusion s'ouvre à la Mise à prix, sans Marchandage. */
export function ouvrirLeMarchandageDeVente(get: Get, set: Set, lotId: IdDeCargaison, sellEnc: number): void {
  const s = get();
  const cat = s.catalogue;
  if (!s.landMarket || !lotDeCargaison(vueDuMarche(s), lotId, cat)) return;
  const vente: VenteALaHalle = { lotId, sellEnc };
  if (!marchandeurDuGroupe(vueDuMarche(get()).party, cat)) {
    ouvrirLeChoixDeNegoce(get, set, conclusionDeVenteALaHalle(get(), vente, sansMarchandeur(), undefined, cat), t('cargo.conclusionDeVente'));
    return;
  }
  ouvrirLeLot(get, set, { cible: 'venteALaHalle', ...vente }, t('cargo.lAcheteur'));
}

/** Les dés de l'acheteur d'une vente à la halle, puis sa conclusion à la Mise à prix. MSRC 40 l.124, l.152 */
export function genererLaVente(s: EtatDeLEtal, { lotId, sellEnc }: VenteALaHalle, tirer: TirerAuLot): RenduDuLot {
  const { catalogue: cat } = s;
  const { label, jet } = opposantDeRencontre(t('cargo.lAcheteur'), tirer, cat);
  return { poser: (get, set) => {
    const best = garanti(marchandeurDuGroupe(vueDuMarche(get()).party, cat), lotId, 'marchandeur de la vente');
    ouvrirLeChoixDeNegoce(get, set, conclusionDeVenteALaHalle(get(), { lotId, sellEnc }, sansMarchander(best), { opposed: oppositionDuMarchand(jet, label) }, cat), t('cargo.conclusionDeVente'));
  } };
}
const CHARME: TestDesigne = { skill: { id: 'charme' } };

// Le devis du jet, y compris à la reprise sans sélection locale. Même barème que la décision.
export function devisMarchandeALaHalle(s: Jeu, step: CascadeStep, cat: Catalogue) {
  const st = s.landMarket;
  if (!st) return;
  if (step.kind === LAND_BUY_BARGAIN_KIND) {
    const { offreId, want } = achatDeLEtape(step);
    const offre = st.offers.find((o) => o.id === offreId);
    if (!offre) return;
    const { prixGoldAu, termes } = termesDAchatALaHalle(s, offre, cat);
    return { sens: 'achat' as const, lot: offre.label, enc: want, estimation: enCo(prixGoldAu(want, 0)), termes };
  }
  if (step.kind !== LAND_SELL_BARGAIN_KIND) return;
  const v = venteDeLEtape(step);
  const lot = lotDeCargaison(vueDuMarche(s), v.lotId, cat)?.lot;
  if (!lot) return;
  const { prixAu, termes } = termesDeVenteALaHalle(s, st, v, lot, cat);
  return { sens: 'vente' as const, lot: findCargoById(lot.cargoId, cat)?.label, enc: v.sellEnc, estimation: prixAu(0), termes };
}

/** Termes et refus de bradage du lot `lot` à la halle ouverte : lot illicite ici, lieu sans Commerce en Produits (`landDumpingPct` nul,
 *  MSRC 40 l.154) ; `null` sinon. Tombe dans `jeterALaHalle`, lu par l'écran. */
function termesDeBradageALaHalle(s: Jeu, st: LandMarketState, lot: CargoLot, cat: Catalogue): TermesDeBradage {
  const { cargoId } = lot;
  const pct = landDumpingPct(st.market, cat);
  const local = prixDeVenteLocal(s, st.placeId, cargoId, cat);
  return { pct, facteur: local.facteur, taxePct: local.taxePct,
    refus: illiciteALaHalle(st, lot, cat) ? { motif: 'cargaisonIllicite', cargaison: { id: cargoId } }
      : pct == null ? { motif: 'bradageRefuse', cargaison: { id: cargoId } } : local.refus?.raison ?? null };
}

export function refusDeBradageALaHalle(s: Jeu, lot: CargoLot, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return s.landMarket ? termesDeBradageALaHalle(s, s.landMarket, lot, cat).refus : null;
}

const prixBradeALaHalle = (lot: CargoLot, pct: number, facteur: number) =>
  enCo(lot.enc * lot.basePriceGold * (pct / 100) * facteur);

/** Mise à prix de tout le lot, avant le dé d'acheteur et l'opposition. MSRC 40 l.140-154 */
export function devisDeVenteALaHalle(s: Jeu, lot: CargoLot, cat: Catalogue) {
  const st = garanti(s.landMarket, lot.uid, 'halle de la vente');
  const vente = termesDeVenteALaHalle(s, st, { lotId: lot.uid, sellEnc: lot.enc }, lot, cat);
  const bradage = termesDeBradageALaHalle(s, st, lot, cat);
  return {
    cible: acheteurConnu(s, st, lot, cat) ? null : cibleDeLAcheteur(st, lot, cat), ragot: false,
    estimation: vente.prixAu(0), taxePct: vente.taxePct,
    braderie: bradage.pct == null || bradage.refus ? null : prixBradeALaHalle(lot, bradage.pct, bradage.facteur),
  };
}

/** Ce que la compagnie du groupe de `s` attend de la vente du lot `lot` à la halle du lieu `lieu` : son prix en sous de
 *  cuivre, sans Marchandage, et la chance sur cent d'y trouver acheteur, sous le contexte `ctx` de `s` (`conditionCtxDe`) ; `null` où il ne se vend pas. PUR. MSRC 40 l.140-150 ; MyEdO/game#7625 */
export function venteAttendue(s: Jeu, ctx: ConditionCtx, lieu: IdDeLieu, lot: CargoLot, cat: Catalogue): { prix: number; chance: number } | null {
  const place = placeById(s.worldMap!, lieu);
  const market = place && marcheDuLieu(place, ctx);
  if (!market) return null;
  const st: LandMarketState = { placeId: lieu, label: place.label, market, offers: [] };
  const la = { ...s, landMarket: st };
  if (refusDeVenteALaHalle(la, lot, cat)) return null;
  return { prix: toBrass(termesDeVenteALaHalle(la, st, { lotId: lot.uid, sellEnc: lot.enc }, lot, cat).prixAu(0)), chance: Math.min(100, cibleDeLAcheteur(st, lot, cat)) };
}

/** BRADER un lot invendable (MSRC 40 l.154) : la MOITIÉ du prix de base, dans un Lieu ayant le Commerce en Produits —
 *  sinon refus. */
export function jeterALaHalle(get: Get, set: Set, lotId: IdDeCargaison): void {
  const s = get();
  const st = s.landMarket;
  const cat = s.catalogue;
  const tenu = lotDeCargaison(vueDuMarche(s), lotId, cat);
  if (!st || !tenu) return;
  const { porteur, lot } = tenu;
  const termes = termesDeBradageALaHalle(s, st, lot, cat);
  if (termes.refus) { refuserGeste(get, set, termes.refus); return; }
  const pct = garanti(termes.pct, st.placeId, 'pourcentage de bradage');
  const prix = prixBradeALaHalle(lot, pct, termes.facteur);
  // MSRC 40 l.154
  const source = sourceDeVente(t('ecran.marche.braderie'), termes.taxePct);
  const credits = mouvementDeLaBourseDuGroupe(get, set, toBrass(prix), source);
  const reste = porteur.cargo.filter((l) => l.uid !== lotId);
  set(persistCarriersCargo(get(), [{ carrierId: porteur.id, cargo: reste }]));
  log(get, set, [
    ...faitsDeCargaison(get(), porteur.id, [{ cargoId: lot.cargoId, enc: -lot.enc }], cargoTotalEnc(reste), source),
    ...credits,
  ]);
}
