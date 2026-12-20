/**
 * ÉCRAN MARCHÉ TERRESTRE / FLUVIAL (Mort sur le Reik Compagnon ch.11 « Règles du commerce ») — le PENDANT
 * TERRESTRE de `portFlow` (commerce maritime, MDG 15). Même SHAPE « acheter bas / transporter / revendre »
 * orchestrée côté noyau contre le moteur PUR `engine/landCargo` (déjà testé) ; SEULES les formules du RAW MSRC
 * diffèrent du maritime (disponibilité en 2 temps, qualité secrète du Vin, Demande/Mise à prix, bradage à ½) →
 * elles vivent dans `landCargo.ts`, ce flux ne fait que les jouer.
 *
 * Le tronc commun des cargaisons vit dans `engine/cargo.ts` ; la cargaison terrestre se charge sur un porteur du
 * groupe (`bulkCarriers`, #327). Marchandage : MSRC 13 l.127, l.158 (`negoceDeCargaison`).
 */
import type { IdDeLieu } from '../lib/idDeLieu';
import { battleRng } from './battleRng';
import { commerceDuLieu, lieuDuGroupe, marcheDuLieu, visiblePlaces } from './worldMap';
import { testValue } from '../engine/skills';
import { estJete } from '../engine/tests';
import { rollMerchantOpposition } from '../engine/seaVoyage';
import type { Combatant } from '../engine/types';
import type { Applique } from '../engine/faits';
import { type RNG } from '../engine/dice';
import { ouvrirEtal } from './etalLotFlow';
import { chainStep } from './enchainerEtape';
import { openPartyTest, openWorldTest, ouvrirLEtape } from './rollSeam';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';
import {
  appliqueDuChoixDeNegoce,
  marchandeurDuGroupe,
  appliqueDuMarchandageDeVente,
  etapeDAchat,
  etapeDeConclusion,
  etapeDeLaMoitie,
  etapeDeMarchandage,
  entreesDuNegoce,
  issueDuNegoce,
  issueFigee,
  ligneDuPrixTelQuel,
  oppositionDuMarchand,
  porteurDuChoix,
  prixDeCargaisonLocale,
  refusDuNegoce,
  sansMarchander,
  sansMarchandeur,
  type PrixAu,
  type DecisionDuNegoce,
  type IssueConclue,
  type IssueDuNegoce,
} from './negoceDeCargaison';
import type { CascadeStep, CascadeStepMeta } from './pendings';
import { garanti } from '../lib/garanti';
import { fromBrass, formatMoney, PA_PER_CO, toBrass, type Money } from '../engine/money';
import {
  payFromGroup, distributeCredit, bourseCouvre, conditionCtxDe, refusDuMontant, debitsDesPorteurs, faitsDuMouvement, mouvementDeLaBourseDuGroupe,
  perHead, porteursDeLaCotisation,
} from './bourseFlow';
import {
  type LandMarketProfile, rollFindMerchant, rollCargoQuantity, rollRandomLandCargo, landCargoBasePrice,
  sellDemandTarget, sellOfferPct, landDumpingPct, rollMerchantSkill, partialSurchargePct, minCargoEnc,
  wineEvalDifficulty, wineEvalReveal, rollTradeRumour, gossipRule,
  type TradeRumour, tradeRumourMult, type QualiteSecreteDuVin,
} from '../engine/landCargo';
import { type CargoLot, type CargoCarrier, cargoTotalEnc, findCargoById, loadCargo, carrierCanLoad, carrierFreeEnc, transferCargo } from '../engine/cargo';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDeLaCollection, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { bulkCarriers, faitsDeCargaison, lotDeCargaison, persistCarriersCargo, planDuTransfertDemande } from './carriers';
import type { IdDeCargaison, IdDePorteurDeCargaison } from './designations';

import { refuserGeste } from './refusVisible';
import type { Jeu } from './etat';
import { appraiseRefus, remiseMaximaleDeMarchandage } from './merchantFlow';
import { currentSeason } from '../engine/travelStages';
import { dayIndex } from '../engine/clock';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { entreeDeRefus, ligneDeTexte, type EntreeDuJournal, type RaisonDuRefus } from '../engine/journal';
import { humanizeRefus } from './codex/humanize';
import { dataLabel } from '../data/schemas/dataLabel';
import type { PlayerText } from '../i18n/playerText';

/** Une offre d'achat générée à l'étape (l.36-42) — Enc disponible + prix de base NOTÉ en CO par point d'Enc
 *  (`landCargoBasePrice` ; le Vin fige sa qualité secrète / son prix ICI, l.93-104). `wine` : cargaison à
 *  qualité incertaine. */
export interface LandOffer {
  cargoId: string;
  label: string;
  enc: number;
  basePrice: number;
  wine: boolean;
  qualiteSecreteDuVin?: QualiteSecreteDuVin;
  /** Vin évalué (l.95) : le rang révélé (`wineEvalReveal`) dans `qualiteSecreteDuVin.libelles`, et `fiable` : le Test
   *  d'Évaluation a réussi. Absent tant que le lot n'a pas été évalué. */
  vinEvalue?: { rang: number; fiable: boolean };
  /** L'issue du Marchandage d'achat de l'offre, conclu ou refusé : un rachat se fait à son prix, sans remarchander.
   *  Absente tant que l'offre n'a pas été marchandée. CRB 028 l.182 */
  marchandage?: IssueConclue;
}

/** État MARCHÉ TERRESTRE ouvert (généré une fois à l'arrivée — les d100 de disponibilité ne se re-tirent pas
 *  par rendu, comme l'écran Port). La rumeur commerciale n'est PAS ici : elle vit sur le board persistant
 *  `store.tradeRumours` (MSRC 13 l.180 : elle vise un AUTRE Lieu), relue au carnet (`carnetEnVue`). */
export interface LandMarketState {
  placeId: IdDeLieu;
  label: string;
  market: LandMarketProfile;
  offers: LandOffer[];
  /** Réplique de halle de l'hôte (surcharge de lieu `market.hostLine`, sinon défaut partagé du catalogue
   *  `lieux-services.json` id `marche`) — rendue par le bandeau `SpeakerBanner`. */
  hostLine?: string;
  /** Bande d'ambiance (surcharge de lieu `market.backdrop`, sinon défaut du catalogue) — slot `backdrop`
   *  du `ScreenShell`. */
  backdrop?: string;
  /** L'achat en composition (`fenetreChoisir('marcheDeTerre', …)`). */
  achat?: import('./cargaison').BrouillonDAchat;
}

const log = (get: Get, _set: Set, lines: EntreeDuJournal[]) => {
  if (lines.length) get().ecrireAuJournal(lines);
};

/** Lieu de commerce terrestre courant (place de la carte dont la scène EST la scène courante + `market`), son profil à la
 *  Taille et à la Richesse en jeu du lieu (`marcheDuLieu`). */
export function currentMarket(get: Get): { placeId: IdDeLieu; label: string; market: LandMarketProfile } | null {
  const place = lieuDuGroupe(get());
  const market = place && marcheDuLieu(place, conditionCtxDe(get()));
  if (!market) return null;
  return { placeId: place.id, label: place.label, market };
}

/** Génère les offres d'ACHAT à l'arrivée (MSRC 13 l.22-42) : disponibilité en 2 temps — d'abord une CHANCE de
 *  trouver un marchand ((Taille+Richesse)×10 %, `rollFindMerchant`), puis la TAILLE de chaque cargaison
 *  (`rollCargoQuantity`). Un Emplacement « Commerce » ajoute une cargaison ALÉATOIRE de la table saisonnière. */
export function ouvrirLeMarche(get: Get, set: Set): void {
  const refus = refusDuMarche(get());
  if (refus) return void refuserGeste(get, set, refus);
  ouvrirEtal(get, set, 'land', `Halle — ${garanti(currentMarket(get), 'marche', 'marché du lieu').label}`);
}

/** Refus de `ouvrirLeMarche` : le lieu où se tient le groupe n'a pas de marché (`MapPlace.market`), ou ne commerce pas
 *  avec l'extérieur (`commerceDuLieu`) ; `null` : il s'ouvre. PUR. Lustria 86 l.52, l.74 */
export function refusDuMarche(s: Jeu): string | null {
  const ici = lieuDuGroupe(s);
  if (!ici?.market) return t('lieu.sansMarche');
  return commerceDuLieu(ici, conditionCtxDe(s)) ? null : t('lieu.sansCommerce', { lieu: ici.label });
}

/** Le GÉNÉRATEUR de la halle : tout son aléa vient du `rng` reçu, et chaque dé DIT ce qu'il décide
 *  (`phase`) — c'est ce qui le rend posable dans la fenêtre de lot (#1426), sans rien changer d'autre. */
function genererHalle(get: Get, set: Set, rng: RNG, phase: (label: string) => void): void {
  const cur = currentMarket(get);
  if (!cur) return;
  const { catalogue: cat, gameTime } = get();
  const season = currentSeason(gameTime, cat);
  const { market } = cur;
  phase('Marchand présent');
  const find = rollFindMerchant(market, rng, cat);
  const offers: LandOffer[] = [];
  const addOffer = (cargoId: string) => {
    const cargo = findCargoById(cargoId, cat);
    if (!cargo || offers.some((o) => o.cargoId === cargoId)) return;
    phase(`Quantité — ${cargo.label}`);
    const { enc } = rollCargoQuantity(market, rng);
    if (enc <= 0) return;
    phase(`Prix de base — ${cargo.label}`);
    const prix = landCargoBasePrice(cargo, season, market, rng, cat);
    offers.push({ cargoId, label: cargo.label, enc, ...prix, wine: !!prix.qualiteSecreteDuVin });
  };
  // Marchandises LOCALES (colonne Produits) : un marqueur de l'Index (`echangeable: false`) n'est pas
  // résolu par `findCargoById`, donc il n'ouvre aucune offre.
  if (find.localFound) for (const id of market.produits.filter((p) => findCargoById(p, cat))) addOffer(id);
  // « Commerce » (l.32-34) : une cargaison ALÉATOIRE de la table saisonnière en plus.
  if (find.randomFound) { phase('Cargaison de Commerce'); addOffer(rollRandomLandCargo(season, rng, cat).id); }
  // Identité de HALLE (#371) : hôte + décor. Défaut partagé au catalogue `marche` (`lieux-services.json`),
  // surchargé PAR LIEU par le profil de marché — la halle a un visage et une voix comme le marchand.
  const marcheDef = entreeDeLaCollection(cat['lieux-services.json'] ?? [], 'marche', cat);
  const hostLine = market.hostLine ?? marcheDef?.hostLine;
  const backdrop = (market.backdrop ?? marcheDef?.backdrop)?.id;
  set({ landMarket: { placeId: cur.placeId, label: cur.label, market: structuredClone(market), offers, hostLine, backdrop } }); // #2097
}

/** Ce qui SUIT l'étal : le Test de Ragot des rumeurs commerciales. Il ne s'ouvre qu'une fois l'étal
 *  arrêté (sinon sa modale se disputerait la place avec la fenêtre de lot). */
function apresHalle(get: Get, set: Set): void {
  const cur = currentMarket(get);
  if (!cur) return;
  // MSRC 13 l.176-180 ; l'« index géographique du Reikland » (l.180) = les Lieux de la carte porteurs d'un `market`.
  const cat = get().catalogue;
  openPartyTest(get, set, {
    skill: { id: 'ragot' }, sansSoutien: true,
    actionLabel: t('lm.rumeurCommerciale'),
    difficulty: gossipRule(cat).difficulty,
    stake: combatStakeRef(LAND_GOSSIP_KIND, undefined, cat),
  }, LAND_GOSSIP_KIND, { lieu: cur.placeId });
}

const LAND_GOSSIP_KIND = 'marche-rumeur';

/** Génère une RUMEUR CROSS-LIEU (MSRC 13 l.180) : tire un AUTRE Lieu à `market` de la carte que la compagnie du groupe
 *  connaît (`visiblePlaces`), puis une rumeur (Tableau des rumeurs) désignant les biens qui s'y vendent au double. Ajoutée
 *  au board persistant `store.tradeRumours`, portée par la compagnie du groupe (`TradeRumour.porteur`), dédupliquée par
 *  porteur : même Lieu + mêmes biens ne s'empile pas. MSRC 13 l.180 ; MyEdO/game#7023.
 *  EXPORTÉ : générateur commercial UNIQUE, réutilisé tel quel par le Ragot d'auberge du hub de ville
 *  (#352, `innFlow.ts`) — zéro prose de rumeur dupliquée. */
export function generateTradeRumour(get: Get, set: Set, currentPlaceId: IdDeLieu | null, rng: import('../engine/dice').RNG): void {
  const { worldMap: map, catalogue: cat, compagnieDuGroupe: porteur } = get();
  const targets = (map ? visiblePlaces(map, conditionCtxDe(get())) : []).filter((p) => p.market && p.id !== currentPlaceId);
  if (targets.length === 0) return; // pas d'autre Lieu de commerce connu → aucune rumeur à raccrocher
  const target = targets[rng.int(0, targets.length - 1)];
  const row = rollTradeRumour(rng, cat);
  const board = get().tradeRumours ?? [];
  if (board.some((r) => r.porteur === porteur && r.placeId === target.id && r.biens.join(',') === row.biens.join(','))) return; // doublon
  const rumour: TradeRumour = {
    porteur,
    placeId: target.id,
    biens: row.biens,
    mult: 2, // l.180 : « le double du prix de base »
    text: row.desc,
    heardDay: dayIndex(get().gameTime),
  };
  set({ tradeRumours: [...board, rumour] });
  const biensTxt = rumour.biens.map((id) => findCargoById(id, cat)?.label ?? id).join(', ');
  log(get, set, [ligneDeTexte(t('lm.rumeur', { biens: biensTxt, lieu: target.label }))]); // MSRC 13 l.180
}

/** Refus d'évaluer le lot `cargoId` (MSRC 13 l.95) : hors de la halle, offre absente, lot qui n'est pas du vin, vin déjà évalué, personne qui puisse tenter l'Évaluation (`appraiseRefus`) ; `null` sinon.
 *  Tombe dans `evaluerLeVin`, lu par l'écran du marché. */
export function refusDEvaluerLeVin(s: Pick<Jeu, 'landMarket' | 'party'>, cargoId: string, cat: Catalogue = catalogueDuProcessus()): string | null {
  if (!s.landMarket) return t('lm.horsDeLaHalle');
  const offre = s.landMarket.offers.find((o) => o.cargoId === cargoId);
  if (!offre) return t('lm.offreAbsente');
  if (!offre.wine) return t('lm.pasDuVin', { label: offre.label });
  if (offre.vinEvalue) return t('lm.vinEvalue', { label: offre.label });
  return appraiseRefus(s.party, cat);
}

/** ÉVALUATION de la qualité secrète d'un lot de Vin/Eau-de-vie proposé (MSRC 13 l.95) : le Test d'Évaluation du
 *  meneur (`wineEvalDifficulty`), dont l'application pose le rang révélé (`wineEvalReveal`, `LandOffer.vinEvalue`). */
export function evaluerLeVin(get: Get, set: Set, cargoId: string): void {
  const cat = get().catalogue;
  const refus = refusDEvaluerLeVin(get(), cargoId, cat);
  if (refus) { refuserGeste(get, set, refus); return; }
  const offer = garanti(get().landMarket?.offers.find((o) => o.cargoId === cargoId), cargoId, 'vin à évaluer');
  openPartyTest(get, set, {
    skill: { id: 'evaluation' }, sansSoutien: true,
    actionLabel: t('lm.evaluer', { offre: offer.label }),
    difficulty: (evaluateur) => wineEvalDifficulty(testValue(evaluateur, { skill: { id: 'resistance-a-l-alcool' } }, undefined, cat), cat),
    stake: combatStakeRef(LAND_WINE_EVAL_KIND, undefined, cat),
  }, LAND_WINE_EVAL_KIND, { cargoId });
}

const LAND_WINE_EVAL_KIND = 'marche-evaluation-vin';

/** TRANSFERT de cargaison entre deux porteurs CO-LOCALISÉS (#327, décision 8) — route par `transferCargo`
 *  du tronc (jamais une 2ᵉ arithmétique) puis RE-PERSISTE les deux porteurs. Le refus du plan
 *  (`planDuTransfertDemande`) tombe avant toute écriture. */
export function deplacerLaCargaison(get: Get, set: Set, lotId: IdDeCargaison, toId: IdDePorteurDeCargaison, enc: number): void {
  const s = get();
  const plan = planDuTransfertDemande(bulkCarriers(s, s.catalogue), lotId, toId, enc);
  if (plan.refus !== null) { refuserGeste(get, set, plan.refus); return; }
  const { from, to, lot } = plan;
  const res = transferCargo(from, to, lotId, plan.enc, s.forgerUnId);
  set(persistCarriersCargo(s, [{ carrierId: from.id, cargo: res.from.cargo }, { carrierId: to.id, cargo: res.to.cargo }]));
  const source = { libelle: t('lm.sourceTransfert') };
  log(get, set, [
    ...faitsDeCargaison(get(), from.id, [{ cargoId: lot.cargoId, enc: -res.moved }], cargoTotalEnc(res.from.cargo), source),
    ...faitsDeCargaison(get(), to.id, [{ cargoId: lot.cargoId, enc: res.moved }], cargoTotalEnc(res.to.cargo), source),
  ]);
}

/** Pourquoi un lot ne s'achète pas, avant le Marchandage (MSRC 13 l.131 ; EDOC 7). */
export type RefusDAchatDeCargaison =
  | { motif: 'offre-absente' }
  | { motif: 'rien' }
  | { motif: 'lot-minimal'; min: number }
  | { motif: 'sans-porteur' }
  | { motif: 'contenance'; porteur: PlayerText; libre: number; capacite: number }
  | { motif: 'bourse'; plancher: number }
  | { motif: 'prix-regional'; raison: string };

/** Libellé d'un refus d'achat de cargaison. */
export function raisonDuRefusDAchatDeCargaison(refus: RefusDAchatDeCargaison): string {
  switch (refus.motif) {
    case 'offre-absente': return humanizeRefus({ motif: 'offreRetiree' });
    case 'rien': return t('lm.rienAAcheter');
    case 'lot-minimal': return t('lm.lotMinimal', { min: refus.min });
    case 'sans-porteur': return t('lm.sansPorteur');
    case 'contenance': return humanizeRefus(refus);
    case 'bourse': return t('cargo.bourseSousPlancher', { plancher: formatMoney(fromBrass(refus.plancher * PA_PER_CO)) });
    case 'prix-regional': return refus.raison;
  }
}

/** Prix d'un lot en CO, arrondi au sou : `basePrice` en CO par point d'Enc, majoré pour un lot `partiel`
 *  (MSRC 13 l.131), puis `pct`, l'effet du Marchandage (MSRC 13 l.127). */
export function prixDuLotDeCargaison(enc: number, basePrice: number, partiel: boolean, pct: number, cat: Catalogue = catalogueDuProcessus()): number {
  return Math.max(0, Math.round(enc * basePrice * (1 + (partiel ? partialSurchargePct(cat) : 0) / 100) * (1 + pct / 100) * PA_PER_CO)) / PA_PER_CO;
}

function termesDAchatALaHalle(s: Jeu, offre: LandOffer, enc: number, cat: Catalogue) {
  const local = prixDeCargaisonLocale(s, s.landMarket?.placeId, offre.cargoId, cat);
  const partiel = enc < offre.enc;
  const prixGoldAu = (pct: number) => prixDuLotDeCargaison(enc, offre.basePrice * local.facteur, partiel, pct, cat);
  return { partiel, prixGoldAu, refus: local.refus };
}

/** Devis d'achat d'un lot : `enc` retenu (défaut : l'offre entière dans la place libre du porteur),
 *  estimation AVANT Marchandage (après, au Marchandage consigné de l'offre), PLANCHER au meilleur Marchandage possible du groupe
 *  (`remiseMaximaleDeMarchandage`), et refus (`null` : le geste passe au Marchandage). Une bourse sous le
 *  plancher refuse avant le jet ; entre le plancher et le prix, elle se juge après le jet. */
export type DevisDAchatDeCargaison = { enc: number; partiel: boolean; estimationGold: number; plancherGold: number } & (
  | { refus: null; offre: LandOffer; porteur: CargoCarrier }
  | { refus: RefusDAchatDeCargaison; offre?: LandOffer; porteur?: CargoCarrier }
);

/** SOURCE UNIQUE du verdict d'achat de cargaison terrestre : `acheterALaHalle` l'applique, l'écran du marché
 *  le lit. PUR. */
export function devisDAchatDeCargaison(s: Jeu, porteurId: IdDePorteurDeCargaison, cargoId: string, enc?: number, cat: Catalogue = catalogueDuProcessus()): DevisDAchatDeCargaison {
  const offre = s.landMarket?.offers.find((o) => o.cargoId === cargoId);
  if (!offre) return { enc: 0, partiel: false, estimationGold: 0, plancherGold: 0, refus: { motif: 'offre-absente' } };
  const porteur = bulkCarriers(s, cat).find((c) => c.id === porteurId);
  const libre = porteur ? carrierFreeEnc(porteur) : 0;
  const want = Math.max(0, Math.min(Math.floor(enc ?? Math.min(offre.enc, libre || offre.enc)), offre.enc));
  const { partiel, prixGoldAu, refus } = termesDAchatALaHalle(s, offre, want, cat);
  // Une offre déjà marchandée se rachète à son issue consignée, sans remarchander. CRB 028 l.182
  const consigne = offre.marchandage?.pct;
  const plancherGold = prixGoldAu(consigne ?? -remiseMaximaleDeMarchandage(s.party, cat));
  const base = { enc: want, partiel, estimationGold: prixGoldAu(consigne ?? 0), plancherGold, offre, porteur };
  if (want <= 0) return { ...base, refus: { motif: 'rien' } };
  const min = minCargoEnc(cat);
  if (want < min) return { ...base, refus: { motif: 'lot-minimal', min } };
  if (!porteur) return { ...base, refus: { motif: 'sans-porteur' } };
  if (!carrierCanLoad(porteur, want)) return { ...base, refus: { motif: 'contenance', porteur: dataLabel(porteur.label), libre, capacite: porteur.capacity } };
  if (refus) return { ...base, refus: { motif: 'prix-regional', raison: refus.raison } };
  if (!bourseCouvre(s.party, fromBrass(plancherGold * PA_PER_CO))) return { ...base, refus: { motif: 'bourse', plancher: plancherGold } };
  return { ...base, porteur, refus: null };
}

/** L'achat qu'une étape de Marchandage d'achat porte (`meta`), ou que le chemin sans marchandeur conclut. */
interface AchatALaHalle { porteurId: string; cargoId: string; want: number }

const achatDeLEtape = (step: CascadeStep): AchatALaHalle => ({
  porteurId: String(step.meta?.porteurId ?? ''), cargoId: String(step.meta?.cargoId ?? ''), want: Number(step.meta?.want ?? 0),
});

/** Le dénouement de l'ACHAT au Marchandage `issue`, lu sur l'état : l'offre, le porteur désigné (plafond DUR #327) et
 *  la bourse relus, le prix `prixDuLotDeCargaison`. SOURCE UNIQUE de l'annonce, de l'applier `LAND_BUY_BARGAIN_KIND`
 *  et du chemin sans marchandeur. MSRC 13 l.127-131. PUR. */
function decisionDAchatALaHalle(s: Jeu, a: AchatALaHalle, issue: IssueDuNegoce, cat: Catalogue): DecisionDuNegoce<{ st: LandMarketState; offre: LandOffer; porteur: CargoCarrier; prix: Money }> {
  const st = s.landMarket;
  const offre = st?.offers.find((o) => o.cargoId === a.cargoId);
  const porteur = bulkCarriers(s, cat).find((c) => c.id === a.porteurId);
  if (!st || !offre || !porteur) return refusDuNegoce([]);
  const { prixGoldAu, refus: refusDuPrix } = termesDAchatALaHalle(s, offre, a.want, cat);
  const prixAu: PrixAu = (pct) => fromBrass(prixGoldAu(pct) * PA_PER_CO);
  const prix = prixAu(issue.pct);
  const refus: RaisonDuRefus | null = a.want > offre.enc ? { motif: 'offreRetiree' }
    : !carrierCanLoad(porteur, a.want) ? { motif: 'contenance', porteur: dataLabel(porteur.label), libre: carrierFreeEnc(porteur), capacite: porteur.capacity } : null;
  if (refus) return refusDuNegoce([entreeDeRefus(refus)]);
  if (refusDuPrix) return refusDuNegoce([refusDuPrix.entree]);
  const refusDeLaBourse = refusDuMontant(s, prix);
  if (refusDeLaBourse) return refusDuNegoce([...ligneDuPrixTelQuel(issue), entreeDeRefus(refusDeLaBourse), ...entreesDuNegoce(issue, 'achat', prixAu)]);
  const source = { libelle: t('port.actionBuy') };
  return { refus: false, st, offre, porteur, prix, applique: [
    ...ligneDuPrixTelQuel(issue),
    ...faitsDeCargaison(s, porteur.id, [{ cargoId: a.cargoId, enc: a.want }], cargoTotalEnc(porteur.cargo) + a.want, source),
    ...faitsDuMouvement(s, debitsDesPorteurs(porteursDeLaCotisation(s), toBrass(prix)), -1, source),
    ...entreesDuNegoce(issue, 'achat', prixAu),
  ] };
}

/** Conclut l'ACHAT décidé par `decisionDAchatALaHalle` : débité au groupe, CHARGÉ sur le porteur désigné, offre
 *  épuisée. MSRC 13 l.129-131 */
function conclureLAchatALaHalle(get: Get, set: Set, a: AchatALaHalle, issue: IssueDuNegoce): Applique {
  const d = decisionDAchatALaHalle(get(), a, issue, get().catalogue);
  if (d.refus) return d.applique;
  const { st, offre, porteur } = d;
  const { carrier: loaded } = loadCargo(porteur, { uid: get().forgerUnId('it'), cargoId: a.cargoId, enc: a.want, basePriceGold: offre.basePrice });
  payFromGroup(get, set, d.prix, { motif: 'cargaison' });
  set({
    ...persistCarriersCargo(get(), [{ carrierId: porteur.id, cargo: loaded.cargo }]),
    landMarket: { ...st, offers: st.offers.map((o) => o.cargoId === a.cargoId ? { ...o, enc: o.enc - a.want } : o).filter((o) => o.enc > 0) },
  });
  return d.applique;
}

/** L'étape de Marchandage d'achat sur la transaction et l'opposition `meta` ; annulée, rien n'est acheté. MSRC 13 l.127 */
const marchandageDAchatALaHalle = (s: Jeu, meta: CascadeStepMeta, cat: Catalogue) =>
  etapeDeMarchandage(s, s.party, LAND_BUY_BARGAIN_KIND, t('port.actionBuy'), combatStakeRef(LAND_BUY_BARGAIN_KIND, undefined, cat), meta, {}, cat);

/** ACHAT d'une cargaison : refus de `devisDAchatDeCargaison`, puis Marchandage opposé contre le marchand, sa valeur
 *  et son jet figés à l'ouverture (MSRC 13 l.127-129). Le marchandeur marchande ou achète au prix plein (`etapeDAchat`) ;
 *  une bourse qui ne couvre pas le prix plein marchande d'office. Sans marchandeur dans le groupe, l'achat se conclut au
 *  prix du devis, et une offre déjà marchandée (`marchandage`), à son prix consigné, sans
 *  remarchander (CRB 028 l.182). */
export function acheterALaHalle(get: Get, set: Set, porteurId: IdDePorteurDeCargaison, cargoId: string, enc: number): void {
  const cat = get().catalogue;
  const devis = devisDAchatDeCargaison(get(), porteurId, cargoId, enc, cat);
  if (devis.refus) { refuserGeste(get, set, raisonDuRefusDAchatDeCargaison(devis.refus)); return; }
  const achat: AchatALaHalle = { porteurId, cargoId, want: devis.enc };
  const rng = battleRng();
  const best = marchandeurDuGroupe(get().party, cat);
  const merchant = rollMerchantSkill(rng, cat); // MSRC 13 l.129
  const consignee = get().landMarket?.offers.find((o) => o.cargoId === cargoId)?.marchandage;
  if (!best || consignee) {
    log(get, set, conclureLAchatALaHalle(get, set, achat, consignee ? { pct: consignee.pct, negociateur: null } : sansMarchandeur(t('cargo.sansMarchandeurPrixPlein'))));
    return;
  }
  const meta = { ...achat, opposed: oppositionDuMarchand(rollMerchantOpposition(merchant, rng), t('cargo.leMarchand')) };
  const plein = decisionDAchatALaHalle(get(), achat, sansMarchander(best.actor, t('cargo.sansMarchanderPrixPlein')), cat);
  ouvrirLEtape(get, set, plein.refus ? marchandageDAchatALaHalle(get(), meta, cat)
    : etapeDAchat(LAND_BUY_CHOICE_KIND, best.actor, meta, plein), t('port.actionBuy'));
}

const LAND_BUY_CHOICE_KIND = 'halle-achat-choix';
const LAND_BUY_BARGAIN_KIND = 'halle-achat-marchandage';

/**
 * VENTE d'un lot du convoi (MSRC 13 l.133-160) : trouver un acheteur (Demande = Taille×10, +30 si
 * Commerce), Mise à prix (% du prix de base par Richesse), Marchandage opposé facultatif. Un échec laisse le
 * meneur proposer la MOITIÉ DU LOT (`etapeDeLaMoitie`) — la Demande visée, elle, ne bouge pas (MSRC 13 l.146).
 * La conclusion (`etapeDeConclusion`) marchande, retire le lot vendu et crédite la bourse, ou se refuse (l.158).
 *
 * Le dé d'acheteur est un dé de MONDE routé par la porte (`openWorldTest`, porteur `WORLD_STEP_OWNER`) — MÊME
 * chemin que son jumeau maritime (`portFlow.openPortSellBuyerStep`) : le siège qui possède le monde
 * le POSE quand l'option « Dés fixés » est active, et le voit passer sinon.
 */
export function refusDeVenteALaHalle(s: Jeu, cargoId: string, cat: Catalogue = catalogueDuProcessus()): string | null {
  return s.landMarket ? prixDeCargaisonLocale(s, s.landMarket.placeId, cargoId, cat).refus?.raison ?? null : null;
}

export function vendreALaHalle(get: Get, set: Set, lotId: IdDeCargaison): void {
  const s = get();
  const tenu = lotDeCargaison(s, lotId, s.catalogue);
  if (!s.landMarket || !tenu) return;
  const refus = refusDeVenteALaHalle(s, tenu.lot.cargoId, s.catalogue);
  if (refus) { refuserGeste(get, set, refus); return; }
  openLandSellBuyerStep(get, set, lotId, tenu.lot.enc, true, 1);
}

/** 1. Trouver un acheteur (dé de MONDE, MSRC 13 l.146) : cible = la Demande du Lieu. Échec sur la 1ʳᵉ
 *  tentative → le meneur propose la MOITIÉ du lot (`etapeDeLaMoitie`), 2ᵉ tentative, MÊME cible (`attempt:2`), ou
 *  renonce. */
function openLandSellBuyerStep(get: Get, set: Set, lotId: IdDeCargaison, sellEnc: number, allowHalfRetry: boolean, attempt: 1 | 2): void {
  const s = get();
  const st = s.landMarket;
  if (!st || !lotDeCargaison(s, lotId, s.catalogue)) return;
  openWorldTest(get, set, {
    actionLabel: t('port.buyerSearch'),
    cible: sellDemandTarget(st.market, s.catalogue),
    verdict: { reussite: t('seuil.acheteurTrouve'), echec: t('seuil.aucunAcheteur') },
  }, LAND_SELL_BUYER_KIND, { lotId, sellEnc, retryHalf: allowHalfRetry, attempt });
}

const LAND_SELL_BUYER_KIND = 'acheteurATerre';
const LAND_SELL_HALF_KIND = 'halle-vente-moitie';

/** La vente qu'une étape de Marchandage de vente ou de conclusion porte (`meta`). */
interface VenteALaHalle { lotId: IdDeCargaison; sellEnc: number }

const venteDeLEtape = (step: Pick<CascadeStep, 'meta'>): VenteALaHalle => ({ lotId: String(step.meta?.lotId ?? ''), sellEnc: Number(step.meta?.sellEnc ?? 0) });

/** Les termes de la vente `v` du lot `lot` à la halle `st` : la Mise à prix (MSRC 13 l.148-156), la rumeur du board
 *  que la compagnie du groupe, qui vend, a entendue et qui vise ce Lieu et ce bien (l.180), et le prix à la variation `pct` du Marchandage (l.158). PUR. */
function termesDeVenteALaHalle(s: Jeu, st: LandMarketState, v: VenteALaHalle, lot: CargoLot, cat: Catalogue) {
  const offerPct = sellOfferPct(st.market, cat);
  const rumourMult = tradeRumourMult(s.tradeRumours ?? [], s.compagnieDuGroupe, st.placeId, lot.cargoId);
  const { facteur, refus } = prixDeCargaisonLocale(s, st.placeId, lot.cargoId, cat);
  const prixAu: PrixAu = (pct) => fromBrass(Math.max(0, Math.round(v.sellEnc * lot.basePriceGold * (offerPct / 100) * (1 + pct / 100) * rumourMult * facteur * PA_PER_CO)));
  return { offerPct, rumourMult, prixAu, refus };
}

/** Le prix de la vente que l'étape de Marchandage `step` porte, sa halle ouverte et son lot tenu. */
function prixDuMarchandageDeVenteALaHalle(s: Jeu, step: CascadeStep, cat: Catalogue): PrixAu {
  const v = venteDeLEtape(step);
  const st = garanti(s.landMarket, v.lotId, 'halle de la vente marchandée');
  return termesDeVenteALaHalle(s, st, v, garanti(lotDeCargaison(s, v.lotId, cat), v.lotId, 'lot de la vente marchandée').lot, cat).prixAu;
}

/** Le dénouement de la VENTE au Marchandage `issue`, lu sur l'état : le lot relu, ses termes (`termesDeVenteALaHalle`).
 *  SOURCE UNIQUE de l'étape de conclusion, qui l'affiche, et de son application. Le prix fait par le Marchandage est un
 *  fait de son étape (`appliqueDuMarchandageDeVente`). PUR. */
function decisionDeVenteALaHalle(s: Jeu, v: VenteALaHalle, issue: IssueConclue, cat: Catalogue): DecisionDuNegoce<{ porteur: CargoCarrier; lot: CargoLot; prix: Money; credits: Record<string, Money> }> {
  const st = s.landMarket;
  const tenu = lotDeCargaison(s, v.lotId, cat);
  if (!st || !tenu) return refusDuNegoce([]);
  const { porteur, lot } = tenu;
  const { prixAu, refus } = termesDeVenteALaHalle(s, st, v, lot, cat);
  if (refus) return refusDuNegoce([refus.entree]);
  const prix = prixAu(issue.pct);
  const credits = perHead(s.party, prix);
  const source = { libelle: t('port.actionSell') };
  return { refus: false, porteur, lot, prix, credits, applique: [
    ...ligneDuPrixTelQuel(issue),
    ...faitsDeCargaison(s, porteur.id, [{ cargoId: lot.cargoId, enc: -v.sellEnc }], cargoTotalEnc(porteur.cargo) - v.sellEnc, source),
    ...faitsDuMouvement(s, credits, 1, source),
  ] };
}

/** Conclut la VENTE décidée par `decisionDeVenteALaHalle` : retire le lot (ou la fraction vendue) du porteur, crédite
 *  les bourses par tête. MSRC 13 l.133-160 */
function conclureLaVenteALaHalle(get: Get, set: Set, v: VenteALaHalle, issue: IssueConclue): Applique {
  const d = decisionDeVenteALaHalle(get(), v, issue, get().catalogue);
  if (d.refus) return d.applique;
  const { porteur, lot } = d;
  const lots = porteur.cargo;
  const newCargo = v.sellEnc >= lot.enc ? lots.filter((l) => l.uid !== v.lotId) : lots.map((l) => l.uid === v.lotId ? { ...l, enc: l.enc - v.sellEnc } : l);
  distributeCredit(get, set, d.prix, d.credits);
  set(persistCarriersCargo(get(), [{ carrierId: porteur.id, cargo: newCargo }]));
  return d.applique;
}

/** L'étape de conclusion de la vente `v` à l'issue `issue`, lue sur l'état ; avec l'`opposition` du Marchandage pas
 *  encore joué, elle le propose. MSRC 13 l.158 */
const conclusionDeVenteALaHalle = (s: Jeu, v: VenteALaHalle, issue: IssueDuNegoce, opposition: CascadeStepMeta | undefined, cat: Catalogue) =>
  etapeDeConclusion(s, LAND_SELL_CONCLUSION_KIND, { ...v }, issue, decisionDeVenteALaHalle(s, v, issue, cat), opposition);

/** L'étape de Marchandage de vente sur la transaction et l'opposition `meta` ; annulée, la conclusion à la Mise à prix,
 *  au marchandeur `porteur`, la remplace. MSRC 13 l.158 */
const marchandageDeVenteALaHalle = (s: Jeu, meta: CascadeStepMeta, porteur: Combatant, cat: Catalogue) =>
  etapeDeMarchandage(s, s.party, LAND_SELL_BARGAIN_KIND, t('port.actionSell'), combatStakeRef(LAND_SELL_BARGAIN_KIND, undefined, cat), meta, {
    remplacement: [conclusionDeVenteALaHalle(s, venteDeLEtape({ meta }), sansMarchander(porteur, t('cargo.sansMarchanderMiseAPrix')), undefined, cat)],
  }, cat);

/** 2. Une fois l'acheteur trouvé, la conclusion à la Mise à prix, qui propose le Marchandage opposé contre
 *  l'acheteur, sa valeur et son jet figés à l'ouverture (MSRC 13 l.129, l.158). Sans marchandeur dans le groupe, la
 *  conclusion s'ouvre à la Mise à prix, sans Marchandage. */
function ouvrirLeMarchandageDeVente(get: Get, set: Set, lotId: IdDeCargaison, sellEnc: number): void {
  const s = get();
  const cat = s.catalogue;
  if (!s.landMarket || !lotDeCargaison(s, lotId, cat)) return;
  const vente: VenteALaHalle = { lotId, sellEnc };
  const rng = battleRng();
  const best = marchandeurDuGroupe(get().party, cat);
  const merchant = rollMerchantSkill(rng, cat);
  if (!best) {
    ouvrirLEtape(get, set, conclusionDeVenteALaHalle(get(), vente, sansMarchandeur(t('lm.sansMarchandeurVente')), undefined, cat), t('cargo.conclusionDeVente'));
    return;
  }
  const opposition = { opposed: oppositionDuMarchand(rollMerchantOpposition(merchant, rng), t('cargo.lAcheteur')) };
  ouvrirLEtape(get, set, conclusionDeVenteALaHalle(get(), vente, sansMarchander(best.actor, t('cargo.sansMarchanderMiseAPrix')), opposition, cat), t('cargo.conclusionDeVente'));
}

const LAND_SELL_BARGAIN_KIND = 'halle-vente-marchandage';
const LAND_SELL_CONCLUSION_KIND = 'halle-vente-conclusion';

// Le devis du jet, y compris à la reprise sans sélection locale. Même barème que la décision.
export function devisMarchandeALaHalle(s: Jeu, step: CascadeStep, cat: Catalogue) {
  const st = s.landMarket;
  if (!st) return;
  if (step.kind === LAND_BUY_BARGAIN_KIND) {
    const { cargoId, want } = achatDeLEtape(step);
    const offre = st.offers.find((o) => o.cargoId === cargoId);
    if (!offre) return;
    const { prixGoldAu } = termesDAchatALaHalle(s, offre, want, cat);
    return { sens: 'achat' as const, lot: offre.label, enc: want, estimation: fromBrass(prixGoldAu(0) * PA_PER_CO) };
  }
  if (step.kind !== LAND_SELL_BARGAIN_KIND) return;
  const v = venteDeLEtape(step);
  const lot = lotDeCargaison(s, v.lotId, cat)?.lot;
  if (!lot) return;
  return { sens: 'vente' as const, lot: findCargoById(lot.cargoId, cat)?.label, enc: v.sellEnc, estimation: termesDeVenteALaHalle(s, st, v, lot, cat).prixAu(0) };
}

/** Refus de brader le lot `cargoId` à la halle ouverte : lieu sans Commerce en Produits (`landDumpingPct` nul,
 *  MSRC 13 l.160) ; `null` sinon. Tombe dans `jeterALaHalle`, lu par l'écran. */
function termesDeBradageALaHalle(s: Jeu, st: LandMarketState, cargoId: string, cat: Catalogue) {
  const pct = landDumpingPct(st.market, cat);
  const local = prixDeCargaisonLocale(s, st.placeId, cargoId, cat);
  return { pct, facteur: local.facteur,
    refus: pct == null ? t('lm.bradageRefuse', { label: findCargoById(cargoId, cat)?.label ?? cargoId }) : local.refus?.raison ?? null };
}

export function refusDeBradageALaHalle(s: Jeu, cargoId: string, cat: Catalogue = catalogueDuProcessus()): string | null {
  return s.landMarket ? termesDeBradageALaHalle(s, s.landMarket, cargoId, cat).refus : null;
}

const prixBradeALaHalle = (lot: CargoLot, pct: number, facteur: number) =>
  fromBrass(Math.max(0, Math.round(lot.enc * lot.basePriceGold * (pct / 100) * facteur * PA_PER_CO)));

/** Mise à prix de tout le lot, avant le dé d'acheteur et l'opposition. MSRC 13 l.146-160 */
export function devisDeVenteALaHalle(s: Jeu, lot: CargoLot, cat: Catalogue) {
  const st = garanti(s.landMarket, lot.uid, 'halle de la vente');
  const vente = termesDeVenteALaHalle(s, st, { lotId: lot.uid, sellEnc: lot.enc }, lot, cat);
  const bradage = termesDeBradageALaHalle(s, st, lot.cargoId, cat);
  return {
    cible: sellDemandTarget(st.market, cat), ragot: false,
    estimation: vente.prixAu(0),
    braderie: bradage.pct == null || bradage.refus ? null : prixBradeALaHalle(lot, bradage.pct, bradage.facteur),
  };
}

/** BRADER un lot invendable (l.160) : la MOITIÉ du prix de base, dans un Lieu ayant le Commerce en Produits —
 *  sinon refus. */
export function jeterALaHalle(get: Get, set: Set, lotId: IdDeCargaison): void {
  const s = get();
  const st = s.landMarket;
  const cat = s.catalogue;
  const tenu = lotDeCargaison(s, lotId, cat);
  if (!st || !tenu) return;
  const { porteur, lot } = tenu;
  const termes = termesDeBradageALaHalle(s, st, lot.cargoId, cat);
  if (termes.refus) { refuserGeste(get, set, termes.refus); return; }
  const pct = garanti(termes.pct, st.placeId, 'pourcentage de bradage');
  const prix = prixBradeALaHalle(lot, pct, termes.facteur);
  // MSRC 13 l.160
  const credits = mouvementDeLaBourseDuGroupe(get, set, toBrass(prix));
  const reste = porteur.cargo.filter((l) => l.uid !== lotId);
  set(persistCarriersCargo(get(), [{ carrierId: porteur.id, cargo: reste }]));
  const source = { libelle: t('ecran.marche.braderie') };
  log(get, set, [
    ...faitsDeCargaison(get(), porteur.id, [{ cargoId: lot.cargoId, enc: -lot.enc }], cargoTotalEnc(reste), source),
    ...faitsDuMouvement(get(), credits, 1, source),
  ]);
}

export function sortiesDuMarcheTerrestre(_get: Get, set: Set) {
  return { marcheDeTerre: () => set({ landMarket: null }) } satisfies Partial<SortiesDeFenetre>;
}

export function creerActionsDuMarcheTerrestre(get: Get, set: Set) {
  return {
    ouvrirLeMarche: () => ouvrirLeMarche(get, set),
    deplacerLaCargaison: (lotId, toId, enc) => deplacerLaCargaison(get, set, lotId, toId, enc),
    evaluerLeVin: (cargoId) => evaluerLeVin(get, set, cargoId),
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  LAND_GOSSIP_KIND, LAND_WINE_EVAL_KIND, LAND_SELL_BUYER_KIND, LAND_SELL_HALF_KIND, LAND_BUY_CHOICE_KIND, LAND_BUY_BARGAIN_KIND,
  LAND_SELL_BARGAIN_KIND, LAND_SELL_CONCLUSION_KIND,
] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [LAND_GOSSIP_KIND]: (get, set, step) => {
      if (!step.result?.success) return {};
      generateTradeRumour(get, set, garanti(step.meta?.lieu, step.id, 'Lieu de la rumeur commerciale'), battleRng());
      return {};
    },
    [LAND_WINE_EVAL_KIND]: (get, set, step, actor) => {
      if (!step.result) return {};
      const cargoId = String(step.meta?.cargoId ?? '');
      const st = get().landMarket;
      const offer = st?.offers.find((o) => o.cargoId === cargoId);
      if (!st || !offer) return {};
      const { success, sl } = step.result;
      const qualite = garanti(offer.qualiteSecreteDuVin, cargoId, 'qualité secrète du vin');
      const rang = wineEvalReveal(qualite, success, sl);
      set({ landMarket: { ...st, offers: st.offers.map((o) => o.cargoId === cargoId ? { ...o, vinEvalue: { rang, fiable: success } } : o) } });
      return { applique: [{ sorte: 'qualiteJugee', evaluateur: nomDe(garanti(actor, step.actorId, 'évaluation du vin')), lot: dataLabel(offer.label), qualite: dataLabel(qualite.libelles[rang]) }] };
    },
    [LAND_SELL_BUYER_KIND]: (get, set, step) => {
      if (!step.result) return {};
      const lotId = String(step.meta?.lotId ?? '');
      const sellEnc = Number(step.meta?.sellEnc ?? 0);
      const retryHalf = !!step.meta?.retryHalf;
      const attempt = Number(step.meta?.attempt ?? 1);
      const s = get();
      const st = s.landMarket;
      const lot = lotDeCargaison(s, lotId, s.catalogue)?.lot;
      if (!st || !lot) return {};
      const label = findCargoById(lot.cargoId, s.catalogue)?.label ?? lot.cargoId;
      if (step.result.success) {
        chainStep(get, () => ouvrirLeMarchandageDeVente(get, set, lotId, sellEnc));
        return attempt === 2 ? { applique: [ligneDeTexte(t('lm.moitieTrouvePreneur', { label, enc: sellEnc }))] } : {};
      }
      if (attempt === 1 && retryHalf) {
        chainStep(get, () => ouvrirLEtape(get, set, etapeDeLaMoitie(get(), LAND_SELL_HALF_KIND, lotId, Math.max(1, Math.floor(lot.enc / 2))), t('port.buyerSearch')));
      }
      return {};
    },
    [LAND_SELL_HALF_KIND]: (get, set, step) => {
      if (step.chosen === 'moitie') chainStep(get, () => openLandSellBuyerStep(get, set, String(step.meta?.lotId ?? ''), Number(step.meta?.sellEnc ?? 0), false, 2));
      return {};
    },
    [LAND_BUY_CHOICE_KIND]: (get, set, step) => appliqueDuChoixDeNegoce(step, 'acheter',
      () => conclureLAchatALaHalle(get, set, achatDeLEtape(step), sansMarchander(porteurDuChoix(get(), step), t('cargo.sansMarchanderPrixPlein'))),
      (meta) => marchandageDAchatALaHalle(get(), meta, get().catalogue)),
    [LAND_BUY_BARGAIN_KIND]: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const a = achatDeLEtape(step);
      const issue = issueDuNegoce(get(), step, 'achat', false, get().catalogue);
      const applique = step.chosen === 'conclure' ? conclureLAchatALaHalle(get, set, a, issue) : [];
      const st = get().landMarket;
      if (st) set({ landMarket: { ...st, offers: st.offers.map((o) => (o.cargoId === a.cargoId ? { ...o, marchandage: { pct: issue.pct } } : o)) } });
      return { applique };
    },
    [LAND_SELL_BARGAIN_KIND]: (get, set, step) => {
      if (!estJete(step.result) || step.chosen !== 'conclure') return {};
      const s = get();
      const cat = s.catalogue;
      const issue = issueDuNegoce(s, step, 'vente', false, cat);
      const prix = appliqueDuMarchandageDeVente(issue, prixDuMarchandageDeVenteALaHalle(s, step, cat));
      return { applique: [...prix, ...conclureLaVenteALaHalle(get, set, venteDeLEtape(step), issue)] };
    },
    [LAND_SELL_CONCLUSION_KIND]: (get, set, step) => appliqueDuChoixDeNegoce(step, 'conclure',
      () => conclureLaVenteALaHalle(get, set, venteDeLEtape(step), issueFigee(step)),
      (meta) => marchandageDeVenteALaHalle(get(), meta, porteurDuChoix(get(), step), get().catalogue)),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  annonces: {
    [LAND_BUY_BARGAIN_KIND]: (s, step, cat: Catalogue) => decisionDAchatALaHalle(s, achatDeLEtape(step), issueDuNegoce(s, step, 'achat', false, cat), cat).applique,
    [LAND_SELL_BARGAIN_KIND]: (s, step, cat: Catalogue) => {
      const issue = issueDuNegoce(s, step, 'vente', false, cat);
      return [...appliqueDuMarchandageDeVente(issue, prixDuMarchandageDeVenteALaHalle(s, step, cat)), ...decisionDeVenteALaHalle(s, venteDeLEtape(step), issue, cat).applique];
    },
  } satisfies PartDeTable<'annonces', readonly [typeof LAND_BUY_BARGAIN_KIND, typeof LAND_SELL_BARGAIN_KIND]>,
  generateursDEtal: {
    land: { gen: genererHalle, apres: apresHalle },
  },
} satisfies FragmentDeTables;
