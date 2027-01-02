/**
 * ÉCRAN MARCHÉ TERRESTRE / FLUVIAL (Mort sur le Reik Compagnon ch.11 « Règles du commerce ») — le PENDANT
 * TERRESTRE de `portFlow` (commerce maritime, MDG 81). Même SHAPE « acheter bas / transporter / revendre »
 * orchestrée côté noyau contre le moteur PUR `engine/landCargo` (déjà testé) ; SEULES les formules du RAW MSRC
 * diffèrent du maritime (disponibilité en 2 temps, qualité secrète du Vin, Demande/Mise à prix, bradage à ½) →
 * elles vivent dans `landCargo.ts`, ce flux ne fait que les jouer.
 *
 * Le tronc commun des cargaisons vit dans `engine/cargo.ts` ; la cargaison terrestre se charge sur un porteur du
 * groupe (`bulkCarriers`, #327). Marchandage : MSRC 40 l.122, l.152 (`negoceDeCargaison`).
 *
 * La contrebande est une cargaison à termes propres (`contrebande.json`) : l'offre trouvée sous le manteau
 * (`chercherLaContrebande`) et le lot illicite au lieu (`natureAuLieu`) passent par les mêmes devis, décisions et étapes.
 * Salzenmund 71 ; MyEdO/game#7473
 */
import { entrepris } from './gardesDuTest';
import type { IdDeLieu } from '../lib/idDeLieu';
import { commerceDuLieu, lieuDuGroupe, marcheDuLieu, marcheEcrit } from './worldMap';
import { catalogueDu } from '../engine/catalogueDu';
import { peutTenter, refusPersonneNePeutTenter, testValue } from '../engine/skills';
import { estJete } from '../engine/tests';
import type { Combatant } from '../engine/types';
import type { Applique } from '../engine/faits';
import { DE_CENT } from '../engine/dice';
import { deDeLaTableTiree, findTableEntry } from '../engine/tables';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { ouvrirEtal, ouvrirLeLot, rangerLEtal, type ContextesDeLot, type EtatDeLEtal, type RenduDuLot, type TirerAuLot } from './etalLotFlow';
import { confierLaSuite, sequenceEnAttente } from './effets/suites';
import { controlerALEntree } from './controleDeCargaison';
import { chainStep } from './enchainerEtape';
import { openPartyTest } from './rollSeam';
import { ecrireAuLieu } from './etatsDesLieux';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';
import {
  appliqueDuChoixDeNegoce,
  marchandeurDuGroupe,
  appliqueDuMarchandageDeVente,
  etapeDeLaMoitie,
  issueFigee,
  oppositionDuMarchand,
  ouvrirLeChoixDeNegoce,
  porteurDuChoix,
  sansMarchander,
} from './negoceDeCargaison';
import { garanti } from '../lib/garanti';
import { conditionCtxDe, reglerLaPart } from './bourseFlow';
import {
  type LandMarketProfile,
  availabilityPct,
  hasCommerce,
  rangeeDeRumeur,
  rollCargoQuantity,
  rollRandomLandCargo,
  landCargoBasePrice,
  wineEvalDifficulty,
  wineEvalReveal,
  gossipRule,
} from '../engine/landCargo';
import { demasqueLeFaux } from '../engine/fauxEtMorts';
import { isOutOfAction } from '../engine/poseDesEtats';
import { type CargoDef, cargoTotalEnc, findCargoById, transferCargo } from '../engine/cargo';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDeLaCollection, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { bulkCarriers, faitsDeCargaison, lotDeCargaison, persistCarriersCargo, planDuTransfertDemande, vueDuMarche } from './carriers';
import type { IdDeCargaison, IdDeCompagnie, IdDePorteurDeCargaison, IdDOffreDeCargaison, IdDeHeros } from './designations';

import { refuserGeste } from './refusVisible';
import { refermer } from './stateFields';
import { entendreUneRumeurDePrix } from './rumeursDeCommerce';
import type { Jeu } from './etat';
import { currentSeason, type Season } from '../engine/saisons';
import { appraiseRefus } from './inspectionDeLEtal';
import { dayIndex } from '../engine/clock';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { dataLabel } from '../data/schemas/dataLabel';
import {
  LAND_BUY_BARGAIN_KIND,
  LAND_BUY_CHOICE_KIND,
  LAND_SELL_BARGAIN_KIND,
  LAND_SELL_BUYER_KIND,
  LAND_SELL_CHARM_KIND,
  LAND_SELL_CONCLUSION_KIND,
  LAND_SELL_HALF_KIND,
} from './marcheTerrestre/genres';
import { type LandMarketState, type LandOffer, log, rumeurDOffre, statutDeContrebande } from './marcheTerrestre/etat';
import {
  charmeDeVenteALaHalle,
  conclureLaVenteALaHalle,
  decisionDeVenteALaHalle,
  genererLaVente,
  marchandageDeVenteALaHalle,
  negoceDeVenteALaHalle,
  openLandSellBuyerStep,
  ouvrirLeMarchandageDeVente,
  poserLeRefus,
  venteDeLEtape,
} from './marcheTerrestre/vente';
import {
  achatDeLEtape,
  conclureLAchatALaHalle,
  decisionDAchatALaHalle,
  genererLAchat,
  issueDAchatALaHalle,
  marchandageDAchatALaHalle,
} from './marcheTerrestre/achat';
import type { GestesDe } from './classesDesActions';

/** Le lieu de commerce terrestre où se tient la compagnie `compagnie`, celle du groupe par défaut (`lieuDuGroupe`), son profil à la
 *  Taille et à la Richesse en jeu du lieu (`marcheDuLieu`). */
export function currentMarket(get: () => EtatDeLEtal, compagnie: IdDeCompagnie = get().compagnieDuGroupe): { placeId: IdDeLieu; label: string; market: LandMarketProfile } | null {
  const place = lieuDuGroupe(get(), compagnie);
  const market = place && marcheDuLieu(place, conditionCtxDe(get()));
  if (!market) return null;
  return { placeId: place.id, label: place.label, market };
}

/** Génère les offres d'ACHAT à l'arrivée (MSRC 40 l.19-39) : disponibilité en 2 temps — d'abord une CHANCE de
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
 *  secrète et n'est lu que du MJ ; `null` sans quantité. MSRC 40 l.33-39, l.76-100 */
function tirerLOffre(id: string, cargo: CargoDef, season: Season, market: LandMarketProfile, tirer: TirerAuLot, cat: Catalogue): LandOffer | null {
  const { enc } = rollCargoQuantity(market, (spec) => tirer({ id: `quantite-${id}`, label: t('lm.de.quantite', { cargaison: cargo.label }), spec }));
  return enc <= 0 ? null : offreAuPrix(id, cargo, enc, season, market, tirer, cat);
}

/** Le GÉNÉRATEUR de la halle. MSRC 40 l.19-39 */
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
  // MSRC 40 l.170-174 ; l'« index géographique » (l.174) = les Lieux de la carte porteurs d'un `market`.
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

/** Refus d'évaluer l'offre `offreId` (MSRC 40 l.91) : hors de la halle, offre absente, lot qui n'est pas du vin, vin déjà évalué, personne qui puisse tenter l'Évaluation (`appraiseRefus`) ; `null` sinon.
 *  Tombe dans `evaluerLeVin`, lu par l'écran du marché. */
export function refusDEvaluerLeVin(s: Pick<Jeu, 'landMarket' | 'party'>, offreId: string, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (!s.landMarket) return { motif: 'horsDeLaHalle' };
  const offre = s.landMarket.offers.find((o) => o.id === offreId);
  if (!offre) return { motif: 'offreRetiree' };
  if (!offre.wine) return { motif: 'pasDuVin', offre: dataLabel(offre.label) };
  if (offre.vinEvalue) return { motif: 'vinEvalue', offre: dataLabel(offre.label) };
  return s.party.some((h) => !isOutOfAction(h, cat) && demasqueLeFaux(h, cat)) ? null : appraiseRefus(s.party, cat);
}

/** Pose au lot proposé `offreId` le rang jugé par `evaluateur`, et son constat au journal. MSRC 40 l.91 */
function jugerLeVin(get: Get, set: Set, offreId: string, evaluateur: Combatant, rang: number, fiable: boolean): Applique {
  const st = garanti(get().landMarket, offreId, 'halle du vin évalué');
  const offer = garanti(st.offers.find((o) => o.id === offreId), offreId, 'vin à évaluer');
  set({ landMarket: { ...st, offers: st.offers.map((o) => (o.id === offreId ? { ...o, vinEvalue: { rang, fiable } } : o)) } });
  const { libelles } = garanti(offer.qualiteSecreteDuVin, offreId, 'qualité secrète du vin');
  return [{ sorte: 'qualiteJugee', evaluateur: nomDe(evaluateur), lot: dataLabel(offer.label), qualite: dataLabel(libelles[rang]) }];
}

/** ÉVALUATION de la qualité secrète d'un lot de Vin/Eau-de-vie proposé (MSRC 40 l.91) : le Test d'Évaluation du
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

export function sortiesDuMarcheTerrestre(get: Get, set: Set) {
  return { marcheDeTerre: () => { const { landMarket } = get(); set({ landMarket: null, ...refermer('partsReglees'), ...(landMarket && { etalsDuJour: rangerLEtal(get(), { cible: 'land', etal: { ...landMarket, achat: undefined } }) }) }); } } satisfies Partial<SortiesDeFenetre>;
}

/** Les actions que `creerActionsDuMarcheTerrestre` joue. */
export interface ActionsDuMarcheTerrestre {
  /** Ouvre l'écran Marché si le groupe est à un Lieu de commerce terrestre de la carte (`MapPlace.market`) ; ses
   *  achats, ventes et bradages sont ses choix (`fenetreChoisir('marcheDeTerre', …)`, comme au port, `cargaison.ts`). */
  ouvrirLeMarche: (compagnie?: IdDeCompagnie) => void;
  /** Cherche une cargaison de contrebande à la halle ouverte (Test de Ragot, Salzenmund 71 l.13), une fois par lieu et par
   *  jour ; le refus est dit (`refusDeChercherLaContrebande`, `landMarketFlow.ts`). */
  chercherLaContrebande: () => void;
  /** Transfère `enc` du lot `lotId` vers le porteur CO-LOCALISÉ `toId` (bête/véhicule/navire, #327). */
  deplacerLaCargaison: (lotId: IdDeCargaison, toId: IdDePorteurDeCargaison, enc: number) => void;
  /** Règle à `part` la part du héros `heros` dans le partage `depense` en vue : en sous de cuivre, au plus sa bourse, d'une dépense commune
   *  (`partsDeLaDepense`), en pour cent d'une vente (`partsDeLaVente`) ; un autre partage réglé s'oublie. MyEdO/game#3004 */
  reglerLaPart: (depense: import('./bourseFlow').MotifDePartage, heros: IdDeHeros, part: number) => void;
  /** Évalue la qualité secrète d'un lot de Vin proposé (Test d'Évaluation, MSRC 40 l.91) ; chaque refus est dit
   *  (`refusDEvaluerLeVin`, `landMarketFlow.ts`). */
  evaluerLeVin: (offreId: IdDOffreDeCargaison) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  ouvrirLeMarche: { classe: 'monde', sujets: [] },
  chercherLaContrebande: { classe: 'monde', sujets: [] },
  deplacerLaCargaison: { classe: 'monde', sujets: [1] },
  evaluerLeVin: { classe: 'monde', sujets: [] },
  reglerLaPart: { classe: 'invité', qui: 'herosArg1' },
} as const satisfies GestesDe<ActionsDuMarcheTerrestre>;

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
      const offreId = step.meta?.offreId ?? '';
      const offer = get().landMarket?.offers.find((o) => o.id === offreId);
      if (!offer) return {};
      const { success, sl } = step.result;
      const rang = wineEvalReveal(garanti(offer.qualiteSecreteDuVin, offreId, 'qualité secrète du vin'), success, sl);
      return { applique: jugerLeVin(get, set, offreId, garanti(actor, step.actorId, 'évaluation du vin'), rang, success) };
    }),
    [LAND_SELL_BUYER_KIND]: (get, set, step) => {
      if (!step.result) return {};
      const lotId = step.meta?.lotId ?? '';
      const sellEnc = step.meta?.sellEnc ?? 0;
      const retryHalf = !!step.meta?.retryHalf;
      const attempt = step.meta?.attempt ?? 1;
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
      if (step.chosen === 'moitie') chainStep(get, () => openLandSellBuyerStep(get, set, step.meta?.lotId ?? '', step.meta?.sellEnc ?? 0, false, 2));
      else poserLeRefus(get, set, step.meta?.lotId ?? '');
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
      const { aT, attackerName } = garanti(acheteur, step.id, 'opposition figée de l’acheteur');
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
    achatALaHalle: { gen: (...a) => genererLAchat(...a) },
    venteALaHalle: { gen: (...a) => genererLaVente(...a) },
  },
  clotures: {
    /** L'étal après le contrôle — verbe de CLÔTURE (#1508) : tant qu'une séquence attend, il s'y confie. MyEdO/game#7473 */
    ouvrirLeMarche: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : ouvrirLeMarche(get, set)),
  },
} satisfies FragmentDeTables;
