/**
 * ÉCRAN MARCHÉ TERRESTRE / FLUVIAL (Mort sur le Reik Compagnon ch.11 « Règles du commerce ») — le PENDANT
 * TERRESTRE de `portFlow` (commerce maritime, MDG 81). Même SHAPE « acheter bas / transporter / revendre »
 * orchestrée côté noyau contre le moteur PUR `engine/landCargo` (déjà testé) ; SEULES les formules du RAW MSRC
 * diffèrent du maritime (disponibilité en 2 temps, qualité secrète du Vin, Demande/Mise à prix, bradage à ½) →
 * elles vivent dans `landCargo.ts`, ce flux ne fait que les jouer.
 *
 * Le tronc commun des cargaisons vit dans `engine/cargo.ts` ; la cargaison terrestre se charge sur un porteur du
 * groupe (`bulkCarriers`, #327). Marchandage : MSRC 40 l.124, l.154 (`negoceDeCargaison`).
 *
 * La contrebande est une cargaison à termes propres (`contrebande.json`) : l'offre trouvée sous le manteau
 * (`chercherLaContrebande`) et le lot illicite au lieu (`natureAuLieu`) passent par les mêmes devis, décisions et étapes.
 * Salzenmund 71 ; MyEdO/game#7473
 */
import type { IdDeLieu } from '../lib/idDeLieu';
import {
  commerceDuLieu,
  lieuDuGroupe,
  marcheDuLieu,
  marcheEcrit,
  placeById,
} from './worldMap';
import type { ConditionCtx } from '../engine/flowCore';
import { catalogueDu } from '../engine/catalogueDu';
import { peutTenter, refusPersonneNePeutTenter, testValue } from '../engine/skills';
import { estJete, type TestResult } from '../engine/tests';
import type { Combatant } from '../engine/types';
import type { Applique } from '../engine/faits';
import { DE_CENT } from '../engine/dice';
import { deDeLaTableTiree, findTableEntry } from '../engine/tables';
import { natureAuLieu } from '../engine/contrebande';
import type { TestDesigne } from '../engine/skills';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { ouvrirEtal, ouvrirLeLot, rangerLEtal, type ContextesDeLot, type EtatDeLEtal, type RenduDuLot, type TirerAuLot } from './etalLotFlow';
import { confierLaSuite, sequenceEnAttente } from './effets/suites';
import { controlerALEntree } from './controleDeCargaison';
import { chainStep } from './enchainerEtape';
import { composeRollLabel, monoStep, openPartyTest, openWorldTest, ouvrirLEtape, testeurPrevu } from './rollSeam';
import { compteurDeSequence } from './cascade';
import { ecrireAuLieu } from './etatsDesLieux';
import type { BuiltCascadeStep } from './stepBrand';
import type { PlayerText } from '../i18n/playerText';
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
  jetDeLOpposant,
  entreesDuPrixTelQuel,
  oppositionDuMarchand,
  ouvrirLeChoixDeNegoce,
  encPayable,
  porteurDuChoix,
  prixDeCargaisonLocale,
  prixDeVenteLocal,
  refusDuNegoce,
  sansMarchander,
  sourceDeVente,
  sansMarchandeur,
  type PrixAu,
  type TermesDeBradage,
  type DecisionDuNegoce,
  type IssueConclue,
  type IssueDuNegoce,
} from './negoceDeCargaison';
import type { CascadeStep } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/etape';
import type { OpposedFreeze } from './pendings/gels';
import { garanti } from '../lib/garanti';
import { auSou, enCo, PA_PER_CO, toBrass, type Money } from '../engine/money';
import {
  payFromGroup,
  conditionCtxDe,
  refusDuMontant,
  partsDeLaDepense,
  reglerLaPart,
  faitsDuMouvement,
  partsDeLaVente,
  encaisserLaVente,
  porteursDeLaCotisation,
  cotisationDeLaCompagnie,
} from './bourseFlow';
import {
  type LandMarketProfile,
  availabilityPct,
  hasCommerce,
  rangeeDeRumeur,
  tradeRumourApplies,
  rollCargoQuantity,
  rollRandomLandCargo,
  landCargoBasePrice,
  sellDemandTarget,
  sellOfferPct,
  landDumpingPct,
  rollMerchantSkill,
  partialSurchargePct,
  minCargoEnc,
  wineEvalDifficulty,
  wineEvalReveal,
  gossipRule,
  type RumeurDePrix,
  tradeRumourMult,
  type QualiteSecreteDuVin,
} from '../engine/landCargo';
import { demasqueLeFaux } from '../engine/fauxEtMorts';
import { isOutOfAction } from '../engine/conditions';
import {
  type CargoDef,
  type CargoLot,
  type CargoCarrier,
  cargoTotalEnc,
  findCargoById,
  loadCargo,
  carrierCanLoad,
  carrierFreeEnc,
  transferCargo,
} from '../engine/cargo';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDeLaCollection, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { bulkCarriers, faitsDeCargaison, lotDeCargaison, persistCarriersCargo, planDuTransfertDemande, vueDuMarche } from './carriers';
import type { IdDeCargaison, IdDeCompagnie, IdDePorteurDeCargaison } from './designations';

import { refuserGeste } from './refusVisible';
import { refermer } from './stateFields';
import { rumeursDePrix } from './rumeurs';
import { entendreUneRumeurDePrix } from './rumeursDeCommerce';
import type { Jeu } from './etat';
import { avecSigne } from '../lib/avecSigne';
import type { TermesDuNegoce } from '../engine/bargain';
import { appraiseRefus, remiseMaximaleDeMarchandage } from './merchantFlow';
import { currentSeason, type Season } from '../engine/saisons';
import { dayIndex, joursParSemaine } from '../engine/clock';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { entreeDeRefus, type EntreeDuJournal, type RaisonDuRefus } from '../engine/journal';
import { dataLabel } from '../data/schemas/dataLabel';
import { entrepris } from './gardesDuTest';

/** Une offre d'achat générée à l'étape (MSRC 40 l.35-41) — Enc disponible + prix de base NOTÉ en CO par point d'Enc
 *  (`landCargoBasePrice` ; le Vin fige sa qualité secrète / son prix ICI, MSRC 40 l.91-102). `wine` : cargaison à
 *  qualité incertaine. `id` désigne l'offre dans toute la halle : sa cargaison, précédée de son statut sous le manteau ;
 *  `statut` et `nature` : ceux d'une offre de contrebande ; `stockDe` : l'offre dont elle remplace la marchandise et dont
 *  elle partage la quantité. Salzenmund 71 l.71-81 ; AA 22 l.88 */
export interface LandOffer {
  id: string;
  stockDe?: string;
  cargoId: string;
  statut?: string;
  nature?: string;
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
 *  `store.rumeurs` (MSRC 40 l.176 : elle vise un AUTRE Lieu), relue au carnet (`carnetEnVue`). */
export interface LandMarketState {
  /** La compagnie qui s'y tient ; absente : celle du groupe. MyEdO/game#7625 */
  compagnie?: IdDeCompagnie;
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

/** Le lieu de commerce terrestre où se tient la compagnie `compagnie`, celle du groupe par défaut (`lieuDuGroupe`), son profil à la
 *  Taille et à la Richesse en jeu du lieu (`marcheDuLieu`). */
export function currentMarket(get: () => EtatDeLEtal, compagnie: IdDeCompagnie = get().compagnieDuGroupe): { placeId: IdDeLieu; label: string; market: LandMarketProfile } | null {
  const place = lieuDuGroupe(get(), compagnie);
  const market = place && marcheDuLieu(place, conditionCtxDe(get()));
  if (!market) return null;
  return { placeId: place.id, label: place.label, market };
}

/** Génère les offres d'ACHAT à l'arrivée (MSRC 40 l.21-41) : disponibilité en 2 temps — d'abord une CHANCE de
 *  trouver un marchand ((Taille+Richesse)×10 %, `availabilityPct`), puis la TAILLE de chaque cargaison
 *  (`rollCargoQuantity`). Un Emplacement « Commerce » ajoute une cargaison ALÉATOIRE de la table saisonnière. L'étal
 *  s'ouvre une fois clos le contrôle des lots repris sur place (`controlerALEntree`). La compagnie `compagnie`, celle du
 *  groupe par défaut, s'y tient. */
export function ouvrirLeMarche(get: Get, set: Set, compagnie: IdDeCompagnie = get().compagnieDuGroupe): void {
  const refus = refusDuMarche(get(), compagnie);
  if (refus) return void refuserGeste(get, set, refus);
  if (compagnie === get().compagnieDuGroupe && controlerALEntree(get, set, [{ verbe: 'ouvrirLeMarche' }])) return;
  const { placeId, label } = garanti(currentMarket(get, compagnie), 'marche', 'marché du lieu');
  ouvrirEtal(get, set, { cible: 'land', compagnie }, placeId, t('lm.halle', { lieu: label }));
}

/** Refus de `ouvrirLeMarche` : le lieu où se tient la compagnie `compagnie` n'a pas de marché (`MapPlace.market`), ou ne commerce pas
 *  avec l'extérieur (`commerceDuLieu`) ; `null` : il s'ouvre. PUR. Lustria 86 l.52, l.74 */
export function refusDuMarche(s: Jeu & Partial<CatalogueDeLaPartie>, compagnie: IdDeCompagnie = s.compagnieDuGroupe): RaisonDuRefus | null {
  const ici = lieuDuGroupe(s, compagnie);
  if (!ici || !marcheEcrit(ici, catalogueDu(s))) return { motif: 'sansMarche' };
  return commerceDuLieu(ici, conditionCtxDe(s)) ? null : { motif: 'sansCommerce', qui: dataLabel(ici.label) };
}

/** L'offre `id` de `enc` Enc de la cargaison `cargo`, à son prix de base. MSRC 40 l.78-102 */
function offreAuPrix(id: string, cargo: CargoDef, enc: number, season: Season, market: LandMarketProfile, tirer: TirerAuLot, cat: Catalogue): LandOffer {
  const prix = landCargoBasePrice(cargo, season, market, (spec) => tirer({ id: `prix-${id}`, label: t('lm.de.prix', { cargaison: cargo.label }), spec, ...(cargo.wine ? { auMJ: true } : {}) }), cat);
  return { id, cargoId: cargo.id, label: cargo.label, enc, ...prix, wine: !!prix.qualiteSecreteDuVin };
}

/** L'offre `id` de la cargaison `cargo` : sa quantité puis son prix de base, dont le dé, pour un vin, est celui de sa qualité
 *  secrète et n'est lu que du MJ ; `null` sans quantité. MSRC 40 l.35-41, l.78-102 */
function tirerLOffre(id: string, cargo: CargoDef, season: Season, market: LandMarketProfile, tirer: TirerAuLot, cat: Catalogue): LandOffer | null {
  const { enc } = rollCargoQuantity(market, (spec) => tirer({ id: `quantite-${id}`, label: t('lm.de.quantite', { cargaison: cargo.label }), spec }));
  return enc <= 0 ? null : offreAuPrix(id, cargo, enc, season, market, tirer, cat);
}

/** Le GÉNÉRATEUR de la halle. MSRC 40 l.21-41 */
function genererHalle(s: EtatDeLEtal, { compagnie }: ContextesDeLot['land'], tirer: TirerAuLot): RenduDuLot | null {
  const cur = currentMarket(() => s, compagnie);
  if (!cur) return null;
  const { catalogue: cat, gameTime } = s;
  const season = currentSeason(gameTime, cat);
  const { market } = cur;
  const seuil = availabilityPct(market, cat);
  const local = tirer({ id: 'marchand', label: t('lm.de.marchand', { seuil }), spec: DE_CENT }) <= seuil;
  const dePassage = hasCommerce(market, cat) && tirer({ id: 'marchand-de-commerce', label: t('lm.de.marchandDeCommerce', { seuil }), spec: DE_CENT }) <= seuil;
  // Un marqueur de l'Index (`echangeable: false`) n'est pas résolu par `findCargoById`, donc il n'ouvre aucune offre.
  const marchandises = (ids: readonly string[]) => ids.flatMap((id) => findCargoById(id, cat) ?? []);
  const cargaisons = new Map(marchandises(local ? market.produits : []).map((cargo) => [cargo.id, cargo] as const));
  if (dePassage) {
    const cargo = rollRandomLandCargo(season, (spec) => tirer({ id: 'commerce', label: t('lm.de.commerce'), spec }), cat);
    cargaisons.set(cargo.id, cargo);
  }
  const offers = [...cargaisons.values()].flatMap((cargo) => {
    const offre = tirerLOffre(cargo.id, cargo, season, market, tirer, cat);
    if (!offre) return [];
    // AA 22 l.88
    return [offre, ...marchandises(cargo.remplacants ?? []).filter((r) => !cargaisons.has(r.id)).map((r) => ({
      ...offreAuPrix(r.id, r, offre.enc, season, market, tirer, cat), stockDe: offre.id, label: t('lm.remplacant', { cargaison: r.label, remplacee: cargo.label }),
    }))];
  });
  // Identité de HALLE (#371) : hôte + décor. Défaut partagé au catalogue `marche` (`lieux-services.json`),
  // surchargé PAR LIEU par le profil de marché — la halle a un visage et une voix comme le marchand.
  const marcheDef = entreeDeLaCollection(cat['lieux-services.json'] ?? [], 'marche', cat);
  const hostLine = market.hostLine ?? marcheDef?.hostLine;
  const backdrop = (market.backdrop ?? marcheDef?.backdrop)?.id;
  return { offres: offers, poser: (get, set) => {
    set({ landMarket: { compagnie, placeId: cur.placeId, label: cur.label, market: structuredClone(market), offers, hostLine, backdrop } }); // #2097
    apresHalle(get, set, compagnie);
  } };
}

/** Ce qui SUIT l'étal : le Test de Ragot des rumeurs commerciales. Il ne s'ouvre qu'une fois l'étal
 *  arrêté (sinon sa modale se disputerait la place avec la fenêtre de lot). */
function apresHalle(get: Get, set: Set, compagnie: IdDeCompagnie): void {
  const cur = currentMarket(get, compagnie);
  if (!cur) return;
  // MSRC 40 l.172-176 ; l'« index géographique » (l.176) = les Lieux de la carte porteurs d'un `market`.
  const cat = get().catalogue;
  openPartyTest(get, set, {
    skill: { id: 'ragot' }, sansSoutien: true, membres: vueDuMarche(get()).party,
    actionLabel: t('lm.rumeurCommerciale'),
    difficulty: gossipRule(cat).difficulty,
    stake: combatStakeRef(LAND_GOSSIP_KIND, undefined, cat),
  }, LAND_GOSSIP_KIND, { lieu: cur.placeId });
}

const LAND_GOSSIP_KIND = 'marche-rumeur';

const RAGOT: RefDesignee = { id: 'ragot' };
const MILIEU_SEARCH_KIND = 'contrebande-recherche';
const MILIEU_GOSSIP_KIND = 'contrebande-rumeur';

/** Pourquoi le groupe ne cherche pas de contrebande : hors de la halle, une recherche déjà faite ici ce jour, ou personne qui
 *  puisse tenter le Ragot ; `null` : il cherche. Tombe dans `chercherLaContrebande`, lu par l'écran. MyEdO/game#7473 */
export function refusDeChercherLaContrebande(s: Pick<Jeu, 'landMarket' | 'party' | 'recherchesDuMilieu' | 'gameTime'>, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (!s.landMarket) return { motif: 'horsDeLaHalle' };
  if (s.recherchesDuMilieu[s.landMarket.placeId] === dayIndex(s.gameTime)) return { motif: 'milieuDejaCherche' };
  return s.party.some((h) => peutTenter(h, { skill: RAGOT }, cat)) ? null : refusPersonneNePeutTenter({ skill: RAGOT });
}

/** CHERCHER sous le manteau à la halle ouverte : le Test de Ragot du groupe, dont la réussite ouvre l'étal du milieu
 *  (`genererLeMilieu`). Salzenmund 71 l.13 */
export function chercherLaContrebande(get: Get, set: Set): void {
  const cat = get().catalogue;
  const refus = refusDeChercherLaContrebande(get(), cat);
  if (refus) return void refuserGeste(get, set, refus);
  openPartyTest(get, set, {
    skill: RAGOT, sansSoutien: true,
    actionLabel: t('lm.chercher'),
    difficulty: cat['contrebande.json'].recherche.ragot,
    stake: combatStakeRef(MILIEU_SEARCH_KIND, undefined, cat),
  }, MILIEU_SEARCH_KIND, { lieu: garanti(get().landMarket, MILIEU_SEARCH_KIND, 'halle de la recherche').placeId });
}

/** La rumeur du milieu que la compagnie du groupe a entendue et qui offre une cargaison à la halle `st`. Salzenmund 71 l.98-113 */
const rumeurDOffre = (s: Jeu, st: LandMarketState): RumeurDePrix | undefined =>
  rumeursDePrix(s).find((r) => r.table === 'contrebande.json' && r.sens === 'offre' && r.porteur === s.compagnieDuGroupe && r.placeId === st.placeId);

/** Le statut `id` du générateur de contrebande. Salzenmund 71 l.71-81 */
const statutDeContrebande = (id: string, cat: Catalogue) =>
  garanti(cat['contrebande.json'].generateur.entries.find((e) => e.id === id), id, 'statut de contrebande');

/** Le statut de la cargaison trouvée sous le manteau et les cargaisons où la tirer : ceux de la rumeur d'offre du lieu, sinon
 *  un d100 de présence, un statut du générateur, et les cargaisons que le lieu déclare sous ce statut, à défaut celles du
 *  générateur ; `null` : rien à vendre. Salzenmund 71 l.43, l.47, l.71-81 */
function tirerLeStatut(s: Jeu, st: LandMarketState, tirer: TirerAuLot, cat: Catalogue) {
  const { recherche, generateur } = cat['contrebande.json'];
  const rumeur = rumeurDOffre(s, st);
  if (rumeur) {
    const offre = garanti(rangeeDeRumeur(rumeur.rangee, 'contrebande.json', cat)?.offre, rumeur.rangee, 'offre de la rumeur du milieu');
    return { statut: statutDeContrebande(offre.statut.id, cat), cargaisons: offre.cargaisons };
  }
  const seuil = availabilityPct(st.market, cat, recherche);
  if (tirer({ id: 'presence', label: t('lm.de.presence', { seuil }), spec: DE_CENT }) > seuil) return null;
  const statut = findTableEntry(generateur.entries, tirer({ id: 'statut', label: t('lm.de.statut'), spec: deDeLaTableTiree(generateur) }));
  const duLieu = (st.market.trafic ?? []).filter((x) => x.statut.id === statut.id).flatMap((x) => x.cargaisons);
  return { statut, cargaisons: duLieu.length ? duLieu : statut.cargaisons };
}

/** Le GÉNÉRATEUR de l'étal du milieu : l'offre de contrebande de la recherche remplace la précédente parmi celles de la halle.
 *  Salzenmund 71 l.43, l.71-81 */
function genererLeMilieu(s: EtatDeLEtal, _lot: object, tirer: TirerAuLot): RenduDuLot | null {
  const st = s.landMarket;
  if (!st) return null;
  const cat = s.catalogue;
  const tire = tirerLeStatut(s, st, tirer, cat);
  const offres = tire ? [tire].flatMap(({ statut, cargaisons }): LandOffer[] => {
    const rang = cargaisons.length > 1 ? tirer({ id: 'cargaison', label: t('lm.de.cargaison', { statut: statut.label }), spec: { n: 1, sides: cargaisons.length } }) : 1;
    const { cargo: cargaison, nature } = cargaisons[rang - 1];
    const cargo = garanti(findCargoById(cargaison.id, cat), cargaison.id, 'cargaison de contrebande');
    const offre = tirerLOffre(`${statut.id}:${cargo.id}`, cargo, currentSeason(s.gameTime, cat), st.market, tirer, cat);
    return offre ? [{ ...offre, statut: statut.id, nature: nature.id }] : [];
  }) : [];
  return { offres, poser: (get, set) => {
    set({ landMarket: { ...st, offers: [...st.offers.filter((o) => o.statut === undefined), ...offres] } });
    apresLeMilieu(get, set);
  } };
}

/** Ce qui SUIT l'étal du milieu : la rumeur d'offre qu'il vient de servir s'éteint, puis le Test de Ragot des rumeurs du
 *  milieu. Salzenmund 71 l.98-113 */
function apresLeMilieu(get: Get, set: Set): void {
  const s = get();
  const st = s.landMarket;
  if (!st) return;
  const servie = rumeurDOffre(s, st);
  if (servie) set({ rumeurs: s.rumeurs.filter((r) => r !== servie) });
  openPartyTest(get, set, {
    skill: RAGOT, sansSoutien: true,
    actionLabel: t('lm.rumeurDuMilieu'),
    difficulty: s.catalogue['contrebande.json'].rumeurs.ragot,
    stake: combatStakeRef(MILIEU_GOSSIP_KIND, undefined, s.catalogue),
  }, MILIEU_GOSSIP_KIND, { lieu: st.placeId });
}

/** Refus d'évaluer l'offre `offreId` (MSRC 40 l.93) : hors de la halle, offre absente, lot qui n'est pas du vin, vin déjà évalué, personne qui puisse tenter l'Évaluation (`appraiseRefus`) ; `null` sinon.
 *  Tombe dans `evaluerLeVin`, lu par l'écran du marché. */
export function refusDEvaluerLeVin(s: Pick<Jeu, 'landMarket' | 'party'>, offreId: string, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (!s.landMarket) return { motif: 'horsDeLaHalle' };
  const offre = s.landMarket.offers.find((o) => o.id === offreId);
  if (!offre) return { motif: 'offreRetiree' };
  if (!offre.wine) return { motif: 'pasDuVin', offre: dataLabel(offre.label) };
  if (offre.vinEvalue) return { motif: 'vinEvalue', offre: dataLabel(offre.label) };
  return s.party.some((h) => !isOutOfAction(h, cat) && demasqueLeFaux(h, cat)) ? null : appraiseRefus(s.party, cat);
}

/** Pose au lot proposé `offreId` le rang jugé par `evaluateur`, et son constat au journal. MSRC 40 l.93 */
function jugerLeVin(get: Get, set: Set, offreId: string, evaluateur: Combatant, rang: number, fiable: boolean): Applique {
  const st = garanti(get().landMarket, offreId, 'halle du vin évalué');
  const offer = garanti(st.offers.find((o) => o.id === offreId), offreId, 'vin à évaluer');
  set({ landMarket: { ...st, offers: st.offers.map((o) => (o.id === offreId ? { ...o, vinEvalue: { rang, fiable } } : o)) } });
  const { libelles } = garanti(offer.qualiteSecreteDuVin, offreId, 'qualité secrète du vin');
  return [{ sorte: 'qualiteJugee', evaluateur: nomDe(evaluateur), lot: dataLabel(offer.label), qualite: dataLabel(libelles[rang]) }];
}

/** ÉVALUATION de la qualité secrète d'un lot de Vin/Eau-de-vie proposé (MSRC 40 l.93) : le Test d'Évaluation du
 *  meneur (`wineEvalDifficulty`), dont l'application pose le rang révélé (`wineEvalReveal`, `LandOffer.vinEvalue`) ;
 *  sans Test, le vrai rang, à qui reconnaît le faux (`demasqueLeFaux`). DPG 34 l.189 */
export function evaluerLeVin(get: Get, set: Set, offreId: string): void {
  const cat = get().catalogue;
  const refus = refusDEvaluerLeVin(get(), offreId, cat);
  if (refus) { refuserGeste(get, set, refus); return; }
  const offer = garanti(get().landMarket?.offers.find((o) => o.id === offreId), offreId, 'vin à évaluer');
  const devin = get().party.find((h) => !isOutOfAction(h, cat) && demasqueLeFaux(h, cat));
  if (devin) {
    log(get, set, jugerLeVin(get, set, offreId, devin, garanti(offer.qualiteSecreteDuVin, offreId, 'qualité secrète du vin').rang, true));
    return;
  }
  openPartyTest(get, set, {
    skill: { id: 'evaluation' }, sansSoutien: true,
    actionLabel: t('lm.evaluer', { offre: offer.label }),
    difficulty: (evaluateur) => wineEvalDifficulty(testValue(evaluateur, { skill: { id: 'resistance-a-l-alcool' } }, undefined, cat), cat),
    stake: combatStakeRef(LAND_WINE_EVAL_KIND, undefined, cat),
  }, LAND_WINE_EVAL_KIND, { offreId });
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

/** Prix d'un lot en CO, arrondi au sou : `basePrice` en CO par point d'Enc, majoré pour un lot `partiel`
 *  (MSRC 40 l.128), puis `pct`, l'effet du Marchandage (MSRC 40 l.124). */
export function prixDuLotDeCargaison(enc: number, basePrice: number, partiel: boolean, pct: number, cat: Catalogue = catalogueDuProcessus()): number {
  return auSou(enc * basePrice * (1 + (partiel ? partialSurchargePct(cat) : 0) / 100) * (1 + pct / 100));
}

/** Les termes de l'achat de l'offre `offre`, le prix de `enc` compris : ceux du commerce, ou d'une offre de contrebande le coût de son statut,
 *  les termes de son Marchandage (`termes`), et `sansMarchandage` quand son statut n'en admet pas. PUR. MSRC 40 l.124-128 ;
 *  Salzenmund 71 l.71-81 */
function termesDAchatALaHalle(s: Jeu, offre: LandOffer, cat: Catalogue) {
  const local = prixDeCargaisonLocale(s, s.landMarket?.placeId, offre.cargoId, cat);
  const statut = offre.statut === undefined ? undefined : statutDeContrebande(offre.statut, cat);
  const demande = offre.basePrice * ((statut?.coutPct ?? 100) / 100) * local.facteur;
  const prixGoldAu = (enc: number, pct: number) => prixDuLotDeCargaison(enc, demande, enc < offre.enc, pct, cat);
  return {
    prixGoldAu, refus: local.refus,
    termes: statut && cat['contrebande.json'].marchandage.achat, sansMarchandage: statut?.sansMarchandage === true,
  };
}

/** Devis d'achat d'un lot : `enc` retenu (défaut : ce que la bourse paie, `encPayable`, de l'offre dans la place libre du porteur),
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
  const { prixGoldAu, refus, termes, sansMarchandage } = termesDAchatALaHalle(s, offre, cat);
  // Une offre déjà marchandée se rachète à son issue consignée, sans remarchander. CRB 028 l.182
  const consigne = offre.marchandage?.pct;
  const min = minCargoEnc(cat);
  const voulu = enc ?? encPayable(vueDuMarche(s), min, Math.min(offre.enc, libre || offre.enc), (n) => enCo(prixGoldAu(n, consigne ?? 0)));
  const want = Math.max(0, Math.min(Math.floor(voulu), offre.enc));
  const plancherGold = prixGoldAu(want, consigne ?? (sansMarchandage ? 0 : -remiseMaximaleDeMarchandage(vueDuMarche(s).party, cat, termes)));
  const base = { enc: want, partiel: want < offre.enc, estimationGold: prixGoldAu(want, consigne ?? 0), plancherGold, offre, porteur };
  if (want <= 0) return { ...base, refus: { motif: 'rienAAcheter' } };
  if (want < min) return { ...base, refus: { motif: 'lotMinimal', min } };
  if (!porteur) return { ...base, refus: { motif: 'sansPorteur' } };
  if (!carrierCanLoad(porteur, want)) return { ...base, refus: { motif: 'contenance', porteur: dataLabel(porteur.label), libre, capacite: porteur.capacity } };
  if (refus) return { ...base, refus: refus.raison };
  const plancher = enCo(plancherGold);
  if (refusDuMontant(vueDuMarche(s), plancher)) return { ...base, refus: { motif: 'bourseSousPlancher', plancher } };
  return { ...base, porteur, refus: null };
}

/** L'achat qu'une étape de Marchandage d'achat porte (`meta`), ou que le chemin sans marchandeur conclut. */
export interface AchatALaHalle { porteurId: string; offreId: string; want: number }

const achatDeLEtape = (step: Pick<CascadeStep, 'meta'>): AchatALaHalle => ({
  porteurId: String(step.meta?.porteurId ?? ''), offreId: String(step.meta?.offreId ?? ''), want: Number(step.meta?.want ?? 0),
});

/** Le dénouement de l'ACHAT au Marchandage `issue`, lu sur l'état : l'offre, le porteur désigné (plafond DUR #327) et
 *  la bourse relus, le prix `prixDuLotDeCargaison`. SOURCE UNIQUE de l'annonce, de l'applier `LAND_BUY_BARGAIN_KIND`
 *  et du chemin sans marchandeur. MSRC 40 l.124-128. PUR. */
function decisionDAchatALaHalle(s: Jeu, a: AchatALaHalle, issue: IssueDuNegoce, cat: Catalogue): DecisionDuNegoce<{ st: LandMarketState; offre: LandOffer; porteur: CargoCarrier; prix: Money }> {
  const st = s.landMarket;
  const offre = st?.offers.find((o) => o.id === a.offreId);
  const porteur = bulkCarriers(vueDuMarche(s), cat).find((c) => c.id === a.porteurId);
  if (!st || !offre || !porteur) return refusDuNegoce([]);
  const { prixGoldAu, refus: refusDuPrix } = termesDAchatALaHalle(s, offre, cat);
  const prixAu: PrixAu = (pct) => enCo(prixGoldAu(a.want, pct));
  const prix = prixAu(issue.pct);
  const refus: RaisonDuRefus | null = a.want > offre.enc ? { motif: 'offreRetiree' }
    : !carrierCanLoad(porteur, a.want) ? { motif: 'contenance', porteur: dataLabel(porteur.label), libre: carrierFreeEnc(porteur), capacite: porteur.capacity } : null;
  if (refus) return refusDuNegoce([entreeDeRefus(refus)]);
  if (refusDuPrix) return refusDuNegoce([refusDuPrix.entree]);
  const refusDeLaBourse = refusDuMontant(vueDuMarche(s), prix);
  if (refusDeLaBourse) return refusDuNegoce([...entreesDuPrixTelQuel(issue), entreeDeRefus(refusDeLaBourse), ...entreesDuNegoce(issue, 'achat', prixAu)]);
  const source = { libelle: t('port.actionBuy') };
  return { refus: false, st, offre, porteur, prix, applique: [
    ...entreesDuPrixTelQuel(issue),
    ...faitsDeCargaison(vueDuMarche(s), porteur.id, [{ cargoId: offre.cargoId, enc: a.want }], cargoTotalEnc(porteur.cargo) + a.want, source),
    ...faitsDuMouvement(s, partsDeLaDepense(s, porteursDeLaCotisation(vueDuMarche(s)), prix, 'cargaison'), -1, source),
    ...entreesDuNegoce(issue, 'achat', prixAu),
  ] };
}

/** L'issue de l'étape de Marchandage d'achat jetée `step`, aux termes de son offre. */
function issueDAchatALaHalle(s: Jeu, step: CascadeStep, cat: Catalogue): IssueDuNegoce {
  const { offreId } = achatDeLEtape(step);
  const offre = s.landMarket?.offers.find((o) => o.id === offreId);
  return issueDuNegoce(s, step, 'achat', false, cat, offre && termesDAchatALaHalle(s, offre, cat).termes);
}

/** L'offre dont `o` partage la quantité, elle-même sans remplacée. AA 22 l.88 */
const stockDe = (o: LandOffer): string => o.stockDe ?? o.id;

/** Conclut l'ACHAT décidé par `decisionDAchatALaHalle` : débité au groupe, CHARGÉ sur le porteur désigné avec son lieu, son
 *  jour et son prix d'achat, offre épuisée. MSRC 40 l.126-128, l.140 ; Salzenmund 71 l.59 */
function conclureLAchatALaHalle(get: Get, set: Set, a: AchatALaHalle, issue: IssueDuNegoce): Applique {
  const d = decisionDAchatALaHalle(get(), a, issue, get().catalogue);
  if (d.refus) return d.applique;
  const { st, offre, porteur } = d;
  const { carrier: loaded } = loadCargo(porteur, {
    uid: get().forgerUnId('it'), cargoId: offre.cargoId, enc: a.want, basePriceGold: offre.basePrice,
    ...(offre.nature === undefined ? {} : { nature: offre.nature }),
    achat: { lieu: st.placeId, jour: dayIndex(get().gameTime), prixGold: toBrass(d.prix) / PA_PER_CO / a.want }, passe: st.placeId,
  });
  payFromGroup(get, set, d.prix, { motif: 'cargaison' }, cotisationDeLaCompagnie(get(), vueDuMarche(get()).compagnieDuGroupe));
  set({
    ...persistCarriersCargo(get(), [{ carrierId: porteur.id, cargo: loaded.cargo }]),
    landMarket: { ...st, offers: st.offers.map((o) => stockDe(o) === stockDe(offre) ? { ...o, enc: o.enc - a.want } : o).filter((o) => o.enc > 0) },
  });
  return d.applique;
}

/** L'enjeu du Marchandage à la halle, au genre `kind` : celui du commerce, ou celui de la contrebande, `illicite`, à ses
 *  `termes`. MSRC 40 l.124, l.154 ; Salzenmund 71 l.59, l.81 */
function enjeuDuMarchandage(kind: typeof LAND_BUY_BARGAIN_KIND | typeof LAND_SELL_BARGAIN_KIND, illicite: 'contrebande-achat-marchandage' | 'contrebande-vente-marchandage', termes: TermesDuNegoce | undefined, cat: Catalogue) {
  if (!termes) return combatStakeRef(kind, undefined, cat);
  const { gagne, perdu } = termes;
  return combatStakeRef(illicite, { values: {
    gagne: avecSigne(gagne.pct), gagneNegociateur: avecSigne(gagne.pctNegociateur ?? gagne.pct),
    perdu: avecSigne(perdu.pct), perduNegociateur: avecSigne(perdu.pctNegociateur ?? perdu.pct),
  } }, cat);
}

/** L'étape de Marchandage d'achat sur la transaction et l'opposition `meta` ; annulée, rien n'est acheté. MSRC 40 l.124 */
function marchandageDAchatALaHalle(s: Jeu, meta: CascadeStepMeta, cat: Catalogue): BuiltCascadeStep {
  const { offreId } = achatDeLEtape({ meta });
  const offre = garanti(s.landMarket?.offers.find((o) => o.id === offreId), offreId, 'offre à marchander');
  return etapeDeMarchandage(vueDuMarche(s), vueDuMarche(s).party, LAND_BUY_BARGAIN_KIND, t('port.actionBuy'),
    enjeuDuMarchandage(LAND_BUY_BARGAIN_KIND, 'contrebande-achat-marchandage', termesDAchatALaHalle(s, offre, cat).termes, cat), meta, {}, cat);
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
  const consignee = devis.offre.marchandage ?? (termesDAchatALaHalle(get(), devis.offre, cat).sansMarchandage ? { pct: 0 } : undefined);
  if (!best || consignee) {
    log(get, set, conclureLAchatALaHalle(get, set, achat, consignee ? { pct: consignee.pct, negociateur: null } : sansMarchandeur()));
    return;
  }
  ouvrirLeLot(get, set, { cible: 'achatALaHalle', ...achat }, t('cargo.leMarchand'));
}

/** Le marchand de rencontre, nommé `label`, sa valeur de Marchandage au lot, et son jet. MSRC 40 l.126 */
function opposantDeRencontre(label: PlayerText, tirer: TirerAuLot, cat: Catalogue): { label: PlayerText; jet: TestResult } {
  const valeur = rollMerchantSkill((spec) => tirer({ id: 'competence', label: t('cargo.de.competence'), spec, auMJ: true }), cat);
  return { label, jet: jetDeLOpposant({ label, valeur }, tirer, cat) };
}

/** Les dés du marchand d'un achat à la halle, puis le choix du marchandeur, ou le Marchandage d'office d'une bourse qui ne
 *  couvre pas le prix plein. MSRC 40 l.124-126 */
function genererLAchat(s: EtatDeLEtal, { porteurId, offreId, want }: AchatALaHalle, tirer: TirerAuLot): RenduDuLot {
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

const LAND_BUY_CHOICE_KIND = 'halle-achat-choix';
const LAND_BUY_BARGAIN_KIND = 'halle-achat-marchandage';

/**
 * VENTE d'un lot du convoi (MSRC 40 l.130-156) : trouver un acheteur (Demande = Taille×10, +30 si
 * Commerce), Mise à prix (% du prix de base par Richesse), Marchandage opposé facultatif. Un échec laisse le
 * meneur proposer la MOITIÉ DU LOT (`etapeDeLaMoitie`) — la Demande visée, elle, ne bouge pas (MSRC 40 l.142).
 * La conclusion (`etapeDeConclusion`) marchande, retire le lot vendu et crédite la bourse, ou se refuse (MSRC 40 l.154).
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
 *  semaine ; `null` sinon. Tombe dans `vendreALaHalle`, lu par l'écran. MSRC 40 l.140, l.142 */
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

/** La cible du d100 qui cherche l'acheteur du lot `lot` à la halle `st`. PUR. MSRC 40 l.142 ; Salzenmund 71 l.57 */
const cibleDeLAcheteur = (st: LandMarketState, lot: CargoLot, cat: Catalogue): number =>
  (illiciteALaHalle(st, lot, cat) ? availabilityPct(st.market, cat, cat['contrebande.json'].recherche) : sellDemandTarget(st.market, cat));

/** Pose sur le lot `lotId` le refus d'une recherche close sans vente à la halle ouverte, ce jour. MSRC 40 l.142 */
function poserLeRefus(get: Get, set: Set, lotId: IdDeCargaison): void {
  const s = get();
  const st = s.landMarket;
  const tenu = lotDeCargaison(vueDuMarche(s), lotId, s.catalogue);
  if (!st || !tenu) return;
  const refus = { lieu: st.placeId, jour: dayIndex(s.gameTime) };
  set(persistCarriersCargo(s, [{ carrierId: tenu.porteur.id, cargo: tenu.porteur.cargo.map((l) => (l.uid === lotId ? { ...l, refus } : l)) }]));
}

/** 1. Trouver un acheteur (dé de MONDE, MSRC 40 l.142) : cible = `cibleDeLAcheteur`. Échec sur la 1ʳᵉ
 *  tentative → le meneur propose la MOITIÉ du lot (`etapeDeLaMoitie`), 2ᵉ tentative, MÊME cible (`attempt:2`), ou
 *  renonce. */
function openLandSellBuyerStep(get: Get, set: Set, lotId: IdDeCargaison, sellEnc: number, allowHalfRetry: boolean, attempt: 1 | 2): void {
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

const LAND_SELL_BUYER_KIND = 'acheteurATerre';
const LAND_SELL_HALF_KIND = 'halle-vente-moitie';

/** La vente qu'une étape de Marchandage de vente ou de conclusion porte (`meta`). */
export interface VenteALaHalle { lotId: IdDeCargaison; sellEnc: number }

const venteDeLEtape = (step: Pick<CascadeStep, 'meta'>): VenteALaHalle => ({ lotId: String(step.meta?.lotId ?? ''), sellEnc: Number(step.meta?.sellEnc ?? 0) });

/** Les termes de la vente `v` du lot `lot` à la halle `st` : le prix à la variation `pct` du Marchandage (MSRC 40 l.154) d'une
 *  offre par point d'Enc. Licite, la Mise à prix (MSRC 40 l.144-152) et la rumeur du board que la compagnie du groupe a entendue et qui
 *  vise ce Lieu et ce bien (MSRC 40 l.176). Illicite, le prix de base à l'acheteur connu, le prix payé à l'acheteur de rencontre, à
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
function negoceDeVenteALaHalle(s: Jeu, step: CascadeStep, cat: Catalogue): { issue: IssueDuNegoce; prixAu: PrixAu } {
  const { prixAu, termes } = termesDeLaVente(s, venteDeLEtape(step), cat);
  return { issue: issueDuNegoce(s, step, 'vente', false, cat, termes), prixAu };
}

/** Le dénouement de la VENTE au Marchandage `issue`, lu sur l'état : le lot relu, ses termes (`termesDeVenteALaHalle`).
 *  SOURCE UNIQUE de l'étape de conclusion, qui l'affiche, et de son application. Le prix fait par le Marchandage est un
 *  fait de son étape (`appliqueDuMarchandageDeVente`). PUR. */
function decisionDeVenteALaHalle(s: Jeu, v: VenteALaHalle, issue: IssueConclue, cat: Catalogue): DecisionDuNegoce<{ porteur: CargoCarrier; lot: CargoLot; prix: Money; credits: Record<string, Money>; connu: RumeurDePrix | undefined }> {
  const st = s.landMarket;
  const tenu = lotDeCargaison(vueDuMarche(s), v.lotId, cat);
  if (!st || !tenu) return refusDuNegoce([]);
  const { porteur, lot } = tenu;
  const { prixAu, taxePct, refus } = termesDeVenteALaHalle(s, st, v, lot, cat);
  if (refus) return refusDuNegoce([refus.entree]);
  const prix = prixAu(issue.pct);
  const credits = partsDeLaVente(vueDuMarche(s), prix);
  const source = sourceDeVente(t('port.actionSell'), taxePct);
  return { refus: false, porteur, lot, prix, credits, connu: acheteurConnu(s, st, lot, cat), applique: [
    ...entreesDuPrixTelQuel(issue),
    ...faitsDeCargaison(vueDuMarche(s), porteur.id, [{ cargoId: lot.cargoId, enc: -v.sellEnc }], cargoTotalEnc(porteur.cargo) - v.sellEnc, source),
    ...faitsDuMouvement(s, credits, 1, source),
  ] };
}

/** Conclut la VENTE décidée par `decisionDeVenteALaHalle` : retire le lot (ou la fraction vendue) du porteur, crédite
 *  les bourses (`partsDeLaVente`), éteint la rumeur de l'acheteur connu. MSRC 40 l.130-156 */
function conclureLaVenteALaHalle(get: Get, set: Set, v: VenteALaHalle, issue: IssueConclue): Applique {
  const d = decisionDeVenteALaHalle(get(), v, issue, get().catalogue);
  if (d.refus) return d.applique;
  const { porteur, lot, connu } = d;
  const lots = porteur.cargo;
  const newCargo = v.sellEnc >= lot.enc ? lots.filter((l) => l.uid !== v.lotId) : lots.map((l) => l.uid === v.lotId ? { ...l, enc: l.enc - v.sellEnc } : l);
  encaisserLaVente(get, set, d.prix, d.credits);
  set(persistCarriersCargo(get(), [{ carrierId: porteur.id, cargo: newCargo }]));
  if (connu) set({ rumeurs: get().rumeurs.filter((r) => r !== connu) });
  return d.applique;
}

/** L'étape de conclusion de la vente `v` à l'issue `issue`, lue sur l'état ; avec l'`opposition` du Marchandage pas
 *  encore joué, elle le propose, et pour un lot illicite le Test de Charme qui le précède. MSRC 40 l.154 ; Salzenmund 71 l.59 */
function conclusionDeVenteALaHalle(s: Jeu, v: VenteALaHalle, issue: IssueDuNegoce, opposition: CascadeStepMeta | undefined, cat: Catalogue): BuiltCascadeStep {
  const lot = lotDeCargaison(vueDuMarche(s), v.lotId, cat)?.lot;
  const charme = !!s.landMarket && !!lot && illiciteALaHalle(s.landMarket, lot, cat) && !!testeurPrevu({ membres: vueDuMarche(s).party }, CHARME, cat);
  return etapeDeConclusion(s, LAND_SELL_CONCLUSION_KIND, { ...v }, issue, decisionDeVenteALaHalle(s, v, issue, cat), opposition, charme);
}

/** L'étape de Marchandage de vente sur la transaction et l'opposition `meta` ; annulée, la conclusion à la Mise à prix,
 *  au marchandeur `porteur`, la remplace. MSRC 40 l.154 */
function marchandageDeVenteALaHalle(s: Jeu, meta: CascadeStepMeta, porteur: Combatant, cat: Catalogue): BuiltCascadeStep {
  const v = venteDeLEtape({ meta });
  return etapeDeMarchandage(vueDuMarche(s), vueDuMarche(s).party, LAND_SELL_BARGAIN_KIND, t('port.actionSell'),
    enjeuDuMarchandage(LAND_SELL_BARGAIN_KIND, 'contrebande-vente-marchandage', termesDeLaVente(s, v, cat).termes, cat), meta, {
      remplacement: [conclusionDeVenteALaHalle(s, v, sansMarchander(porteur), undefined, cat)],
    }, cat);
}

/** L'étape de Charme qui précède le Marchandage de la vente d'un lot illicite ; son `meta` garde la transaction et, sous
 *  `acheteur`, l'opposition du Marchandage qui suit. Salzenmund 71 l.59 */
function charmeDeVenteALaHalle(s: Jeu, { opposed, ...transaction }: CascadeStepMeta, cat: Catalogue): BuiltCascadeStep {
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
 *  l'acheteur, sa valeur et son jet figés à l'ouverture (MSRC 40 l.126, l.154). Sans marchandeur dans le groupe, la
 *  conclusion s'ouvre à la Mise à prix, sans Marchandage. */
function ouvrirLeMarchandageDeVente(get: Get, set: Set, lotId: IdDeCargaison, sellEnc: number): void {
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

/** Les dés de l'acheteur d'une vente à la halle, puis sa conclusion à la Mise à prix. MSRC 40 l.126, l.154 */
function genererLaVente(s: EtatDeLEtal, { lotId, sellEnc }: VenteALaHalle, tirer: TirerAuLot): RenduDuLot {
  const { catalogue: cat } = s;
  const { label, jet } = opposantDeRencontre(t('cargo.lAcheteur'), tirer, cat);
  return { poser: (get, set) => {
    const best = garanti(marchandeurDuGroupe(vueDuMarche(get()).party, cat), lotId, 'marchandeur de la vente');
    ouvrirLeChoixDeNegoce(get, set, conclusionDeVenteALaHalle(get(), { lotId, sellEnc }, sansMarchander(best), { opposed: oppositionDuMarchand(jet, label) }, cat), t('cargo.conclusionDeVente'));
  } };
}

const LAND_SELL_BARGAIN_KIND = 'halle-vente-marchandage';
const LAND_SELL_CONCLUSION_KIND = 'halle-vente-conclusion';
const LAND_SELL_CHARM_KIND = 'contrebande-charme';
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
 *  MSRC 40 l.156) ; `null` sinon. Tombe dans `jeterALaHalle`, lu par l'écran. */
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

/** Mise à prix de tout le lot, avant le dé d'acheteur et l'opposition. MSRC 40 l.142-156 */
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
 *  cuivre, sans Marchandage, et la chance sur cent d'y trouver acheteur, sous le contexte `ctx` de `s` (`conditionCtxDe`) ; `null` où il ne se vend pas. PUR. MSRC 40 l.142-152 ; MyEdO/game#7625 */
export function venteAttendue(s: Jeu, ctx: ConditionCtx, lieu: IdDeLieu, lot: CargoLot, cat: Catalogue): { prix: number; chance: number } | null {
  const place = placeById(s.worldMap!, lieu);
  const market = place && marcheDuLieu(place, ctx);
  if (!market) return null;
  const st: LandMarketState = { placeId: lieu, label: place.label, market, offers: [] };
  const la = { ...s, landMarket: st };
  if (refusDeVenteALaHalle(la, lot, cat)) return null;
  return { prix: toBrass(termesDeVenteALaHalle(la, st, { lotId: lot.uid, sellEnc: lot.enc }, lot, cat).prixAu(0)), chance: Math.min(100, cibleDeLAcheteur(st, lot, cat)) };
}

/** BRADER un lot invendable (MSRC 40 l.156) : la MOITIÉ du prix de base, dans un Lieu ayant le Commerce en Produits —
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
  // MSRC 40 l.156
  const credits = partsDeLaVente(vueDuMarche(s), prix);
  encaisserLaVente(get, set, prix, credits);
  const reste = porteur.cargo.filter((l) => l.uid !== lotId);
  set(persistCarriersCargo(get(), [{ carrierId: porteur.id, cargo: reste }]));
  const source = sourceDeVente(t('ecran.marche.braderie'), termes.taxePct);
  log(get, set, [
    ...faitsDeCargaison(get(), porteur.id, [{ cargoId: lot.cargoId, enc: -lot.enc }], cargoTotalEnc(reste), source),
    ...faitsDuMouvement(get(), credits, 1, source),
  ]);
}

export function sortiesDuMarcheTerrestre(get: Get, set: Set) {
  return { marcheDeTerre: () => { const { landMarket } = get(); set({ landMarket: null, ...refermer('partsReglees'), ...(landMarket && { etalsDuJour: rangerLEtal(get(), { cible: 'land', etal: { ...landMarket, achat: undefined } }) }) }); } } satisfies Partial<SortiesDeFenetre>;
}

export function creerActionsDuMarcheTerrestre(get: Get, set: Set) {
  return {
    ouvrirLeMarche: (compagnie) => ouvrirLeMarche(get, set, compagnie),
    chercherLaContrebande: () => chercherLaContrebande(get, set),
    deplacerLaCargaison: (lotId, toId, enc) => deplacerLaCargaison(get, set, lotId, toId, enc),
    evaluerLeVin: (offreId) => evaluerLeVin(get, set, offreId),
    reglerLaPart: (depense, heros, part) => reglerLaPart(get, set, depense, heros, part),
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  LAND_GOSSIP_KIND, LAND_WINE_EVAL_KIND, LAND_SELL_BUYER_KIND, LAND_SELL_HALF_KIND, LAND_BUY_CHOICE_KIND, LAND_BUY_BARGAIN_KIND,
  LAND_SELL_BARGAIN_KIND, LAND_SELL_CONCLUSION_KIND, LAND_SELL_CHARM_KIND, MILIEU_SEARCH_KIND, MILIEU_GOSSIP_KIND,
] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [LAND_GOSSIP_KIND]: entrepris((get, set, step, hero) => {
      if (!step.result?.success || !hero) return {};
      return { applique: entendreUneRumeurDePrix(get, set, { auteur: hero, porteur: vueDuMarche(get()).compagnieDuGroupe }, garanti(step.meta?.lieu, step.id, 'Lieu de la rumeur commerciale')) };
    }),
    [MILIEU_SEARCH_KIND]: entrepris((get, set, step) => {
      if (!step.result) return {};
      const lieu: IdDeLieu = garanti(step.meta?.lieu, step.id, 'lieu de la recherche');
      ecrireAuLieu(get, set, 'recherchesDuMilieu', lieu, () => dayIndex(get().gameTime));
      const st = get().landMarket;
      if (step.result.success && st) chainStep(get, () => ouvrirLeLot(get, set, { cible: 'milieu' }, t('lm.etalDuMilieu', { lieu: st.label })));
      return {};
    }),
    [MILIEU_GOSSIP_KIND]: entrepris((get, set, step, hero) => {
      if (!step.result?.success || !hero) return {};
      return { applique: entendreUneRumeurDePrix(get, set, { auteur: hero, porteur: vueDuMarche(get()).compagnieDuGroupe }, garanti(step.meta?.lieu, step.id, 'Lieu de la rumeur du milieu'), 'contrebande.json') };
    }),
    [LAND_WINE_EVAL_KIND]: entrepris((get, set, step, actor) => {
      if (!step.result) return {};
      const offreId = String(step.meta?.offreId ?? '');
      const offer = get().landMarket?.offers.find((o) => o.id === offreId);
      if (!offer) return {};
      const { success, sl } = step.result;
      const rang = wineEvalReveal(garanti(offer.qualiteSecreteDuVin, offreId, 'qualité secrète du vin'), success, sl);
      return { applique: jugerLeVin(get, set, offreId, garanti(actor, step.actorId, 'évaluation du vin'), rang, success) };
    }),
    [LAND_SELL_BUYER_KIND]: (get, set, step) => {
      if (!step.result) return {};
      const lotId = String(step.meta?.lotId ?? '');
      const sellEnc = Number(step.meta?.sellEnc ?? 0);
      const retryHalf = !!step.meta?.retryHalf;
      const attempt = Number(step.meta?.attempt ?? 1);
      const s = get();
      const st = s.landMarket;
      const lot = lotDeCargaison(vueDuMarche(s), lotId, s.catalogue)?.lot;
      if (!st || !lot) return {};
      if (step.result.success) {
        chainStep(get, () => ouvrirLeMarchandageDeVente(get, set, lotId, sellEnc));
        return {};
      }
      if (attempt === 1 && retryHalf) {
        chainStep(get, () => ouvrirLeChoixDeNegoce(get, set, etapeDeLaMoitie(vueDuMarche(get()), LAND_SELL_HALF_KIND, lotId, Math.max(1, Math.floor(lot.enc / 2))), t('port.buyerSearch')));
      } else poserLeRefus(get, set, lotId);
      return {};
    },
    [LAND_SELL_HALF_KIND]: (get, set, step) => {
      if (step.chosen === 'moitie') chainStep(get, () => openLandSellBuyerStep(get, set, String(step.meta?.lotId ?? ''), Number(step.meta?.sellEnc ?? 0), false, 2));
      else poserLeRefus(get, set, String(step.meta?.lotId ?? ''));
      return {};
    },
    [LAND_BUY_CHOICE_KIND]: (get, set, step) => appliqueDuChoixDeNegoce(step, 'acheter',
      () => conclureLAchatALaHalle(get, set, achatDeLEtape(step), sansMarchander(porteurDuChoix(get(), step))),
      (meta) => marchandageDAchatALaHalle(get(), meta, get().catalogue)),
    [LAND_BUY_BARGAIN_KIND]: entrepris((get, set, step) => {
      if (!estJete(step.result)) return {};
      const a = achatDeLEtape(step);
      const issue = issueDAchatALaHalle(get(), step, get().catalogue);
      const applique = step.chosen === 'conclure' ? conclureLAchatALaHalle(get, set, a, issue) : [];
      const st = get().landMarket;
      if (st) set({ landMarket: { ...st, offers: st.offers.map((o) => (o.id === a.offreId ? { ...o, marchandage: { pct: issue.pct } } : o)) } });
      return { applique };
    }),
    [LAND_SELL_BARGAIN_KIND]: entrepris((get, set, step) => {
      if (!estJete(step.result)) return {};
      if (step.chosen !== 'conclure') {
        poserLeRefus(get, set, venteDeLEtape(step).lotId);
        return {};
      }
      const s = get();
      const { issue, prixAu } = negoceDeVenteALaHalle(s, step, s.catalogue);
      const prix = appliqueDuMarchandageDeVente(issue, prixAu);
      return { applique: [...prix, ...conclureLaVenteALaHalle(get, set, venteDeLEtape(step), issue)] };
    }),
    [LAND_SELL_CONCLUSION_KIND]: (get, set, step) => {
      if (step.chosen === 'renoncer') poserLeRefus(get, set, venteDeLEtape(step).lotId);
      return appliqueDuChoixDeNegoce(step, 'conclure',
        () => conclureLaVenteALaHalle(get, set, venteDeLEtape(step), issueFigee(step)),
        (meta) => marchandageDeVenteALaHalle(get(), meta, porteurDuChoix(get(), step), get().catalogue),
        (meta) => charmeDeVenteALaHalle(get(), meta, get().catalogue));
    },
    [LAND_SELL_CHARM_KIND]: entrepris((get, _set, step) => {
      if (!step.result) return {};
      const s = get();
      const { dr } = s.catalogue['contrebande.json'].charme;
      const { acheteur, ...transaction } = step.meta ?? {};
      const { aT, attackerName } = garanti(acheteur as OpposedFreeze | undefined, step.id, 'opposition figée de l’acheteur');
      const marchandeur = garanti(marchandeurDuGroupe(vueDuMarche(s).party, s.catalogue), step.id, 'marchandeur de la vente');
      return { insert: [marchandageDeVenteALaHalle(s, { ...transaction, opposed: oppositionDuMarchand(aT, attackerName, step.result.success ? dr : -dr) }, marchandeur, s.catalogue)] };
    }),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  annonces: {
    [LAND_BUY_BARGAIN_KIND]: (s, step, cat: Catalogue) => decisionDAchatALaHalle(s, achatDeLEtape(step), issueDAchatALaHalle(s, step, cat), cat).applique,
    [LAND_SELL_BARGAIN_KIND]: (s, step, cat: Catalogue) => {
      const { issue, prixAu } = negoceDeVenteALaHalle(s, step, cat);
      return [...appliqueDuMarchandageDeVente(issue, prixAu), ...decisionDeVenteALaHalle(s, venteDeLEtape(step), issue, cat).applique];
    },
  } satisfies PartDeTable<'annonces', readonly [typeof LAND_BUY_BARGAIN_KIND, typeof LAND_SELL_BARGAIN_KIND]>,
  generateursDEtal: {
    land: { gen: genererHalle },
    milieu: { gen: genererLeMilieu },
    achatALaHalle: { gen: genererLAchat },
    venteALaHalle: { gen: genererLaVente },
  },
  clotures: {
    /** L'étal après le contrôle — verbe de CLÔTURE (#1508) : tant qu'une séquence attend, il s'y confie. MyEdO/game#7473 */
    ouvrirLeMarche: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : ouvrirLeMarche(get, set)),
  },
} satisfies FragmentDeTables;
