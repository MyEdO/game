/**
 * Actions MARCHAND (#2, LDB 59/60) — module à part du store, même patron
 * `(get, set)` que combat/ : ouverture/réassort, panier, achat/vente/réparation, Marchandage
 * (Test opposé), Évaluation.
 */
import type { FragmentDeTables } from './tablesPosees';
import type { Cloture } from './pendings/cloture';
import { jouerLesClotures } from './effets/suites';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { objetsAuMonde } from '../engine/capabilities';
import { nomDe } from '../engine/nom';
import type { Jeu } from './etat';
import { Combatant, ItemInstance } from '../engine/types';
import { contexteDeNaissanceDObjet, trappingDuCatalogue, ficheDObjetPorte, objetDuDestinataire } from '../engine/items/naissance';
import { prixDeFicheDeLObjet } from '../engine/items/gabarit';
import { modeleSu, telQueSu } from '../engine/items/connaissance';
import {
  lotsDeLObjet,
  prixListeDeLObjet,
  partRestante,
  retirerLesUnites,
  unitesDeLObjet,
} from '../engine/items/inventaire';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { refusDOter } from '../engine/items/mecanisme';
import { itemLabel } from '../engine/items/don';
import { facteurDePrixDeLObjet, type SizeCategory } from '../engine/size';
import { bargainSellFactor, facteurDeVenteSansMarchandage } from '../engine/bargain';
import { entreeDeFait, faitDePossession, type Applique } from '../engine/faits';
import { matieresEmployees, prixDeLaFiche, shiftAvailability, estFaconne, qualitesAuChoix } from '../engine/qualities/craftEconomy';
import type { SceneEntity } from './monde/scene';
import { peutTenter, refusPersonneNePeutTenter } from '../engine/skills';
import { accueilDuGroupe, refusDInteragir, refusDesEvites } from './accueil';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { enfreint } from './infraction';
import {
  rollStock,
  fullStock,
  disponibiliteDecalee,
  priceAfterHalvings,
  isTradable,
  outOfTradeReason,
  disponibiliteEnSaison,
  type EchecDeDisponibilite,
  type LancerDuStock,
  type CatalogItem,
  type StockLine,
} from '../engine/disponibilite';
import { BANDAGES } from '../engine/healing';
import { t } from '../i18n';
 // `msg` : alias local — `t` est aussi le nom d'un trapping résolu dans ce flux
import { bourseOf } from '../engine/bourse';
import { valeurDInstance } from '../engine/harvest';
import { add as moneyAdd, fromBrass, toBrass, type Money } from '../engine/money';
import {
  payFromGroup,
  membresDeLaCotisation,
  cotisationDeLaCompagnie,
  creditBourse,
  partagerLeGain,
  tresorierDeLaCompagnie,
  refusDuMontant,
  conditionCtxDe,
  debitBourse,
} from './bourseFlow';
import { receveurDuLot, refusDEquiperLHomme, refusDePrendreALHomme, tientSaBourse } from './lieutenants';
import { MINUTES_PER_DAY, dayIndex } from '../engine/clock';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { trappingsEnVente, qualityInstance } from '../data/schemas/catalogue/objets';
import { parseRefKey, refKey } from '../engine/careerSlots';
import { catalogEntryOf, clesDeLObjet, unitIdsOfKind } from '../engine/articles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { TrappingData } from '../data/schemas/trappings.types';
import type { MerchantArchetypeDef } from '../data/schemas/merchants.types';
import { openPartyTest } from './rollSeam';
import { acheteurDeLEtal, facteurDePreference } from './preneurDeLEtal';
import { stepDetail } from './libellesDeJet';
import { ecrireActeur } from './monde/combatants';
import { tenirSiMieux } from './affairesDesMorts';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { ecrireLeGrimoire, jetsDeLIdentite } from '../engine/grimoire';
import { desDuMJMontres, ouvrirLeLot, tirerALaGraine, type EtatDeLEtal, type RenduDuLot, type TirerAuLot } from './etalLotFlow';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { colonneDeDisponibiliteDuMarchand, lieuDeLaScene, lieuDuGroupe, placeServiceMerchantId, tailleDuLieu, type MapPlace, regionsDe } from './worldMap';
import { echoppesAchetables, echoppesDuLieu, refusDeLOffreDuService, refusDuService, type Echoppe, type EchoppeAchetable } from './lieuFlow';
import { facteurDuPrixDesAliments, modificateursDuMarche, refusDuPrixDesAliments } from './opsDIntermede';
import { livrerLUnite, refusDeLUniteAuLieu, unitesAVendre, type UniteAVendre } from './commerceDesUnites';
import { refuserGeste } from './refusVisible';
import { fenetreDuJeu } from './combatAuto';

import type { Get, Set } from './flowTypes';
import type { IdDArticle, IdDeCompagnie } from './designations';
import type { SelectionDuJeu } from './monde/planDuNiveau';
import type { IdDeLieu } from '../lib/idDeLieu';
import { partDuCours } from './coursDesBiens';
import { acheteurDe, avecLAchatDuJour } from './tenirLesComptes';
import { ecrireLesPorteurs, porteurDeLObjet, patchDeLaRemise } from './monde/carrier';
import {
  avecLaPosition,
  compagnieDeLaPlace,
  designeLaCompagnie,
  effectifDeLaCompagnie,
  membreParId,
  placeDuHeros,
  compagnieParId,
} from './compagnies';
import { estIncessible, semaineCourante } from '../engine/gages';
import { receleurDuHeros, type Receleur } from './adhesions';
import { entreeDeGeste, entreeDeRefus, type Designe, type EntreeDuJournal, type SourceDuFait } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import {
  acheteurAuStatut,
  type ArticleDuPanier,
  contexteDAchat,
  type ContexteDAchat,
  contrepartieDeLEtal,
  type CotationDeLaVisite,
  destinataireDe,
  devisDuPanier,
  entreeDeDisponibilite,
  facteurDeLaTaille,
  libelleDeLaRepartition,
  type LigneDAchat,
  type LigneDeRepartition,
  type LigneDeStock,
  lignesDeLEtal,
  marketRule,
  type MerchantState,
  type ModeDeMarche,
  objetDeLArticle,
  partyAvailabilityBonus,
  positionDuMarche,
  prixDeLigne,
  RAGOT_AU_MARCHE,
  type ReassortATirer,
  refusDeLaContrepartie,
  refusDeLaReplique,
  refusDuRagotAuMarche,
  sansRabaisDIntermede,
  tailleDeLArticle,
  vendLeTrapping,
  porteursDeLaVisite,
  sansLInterdit,
  lignesSurCommande,
  ficheDeLArticle,
  defautPorte,
  listedBrassOf,
  type StockPersiste,
} from './etalDuMarchand';
import { MERCHANT_RAGOT_KIND } from './genresDuMarchand';
import { currentSeason } from '../engine/saisons';
import { offreDuMarchand, sousLOffre, lotDeLAchat } from './offreDuMarchand';
import { raretesTirees, rayonDeLEtal } from './raretesDeLEtal';
import { changerLeCoffre, direLeCoffre } from './coffre';
import { caisseAuReassort, mouvoirLaCaisse, refusDeLaCaisse } from './caisseDuMarchand';

/** La graine des dés d'un réassort : l'échoppe, sa période, et la journée de recherche, qui fait un autre tirage de la même
 *  période. */
export function graineDuReassort({ entityId, now, restockPeriod, gossipDay }: ReassortATirer): string {
  return `${entityId}:${restockPeriod === 0 ? now : Math.floor(now / restockPeriod)}:${gossipDay ? 'g' : ''}`;
}

/** Le stock frais du réassort `r`, ses dés à `tirer`, que seul le MJ lit, avec le bonus de Disponibilité du groupe (Carrière
 *  cohérente, journée de recherche). PUR. LDB 59 l.15-50 */
function tirerLeReassort(s: EtatDeLEtal, r: ReassortATirer, tirer: TirerAuLot): { stock: LigneDeStock[]; tested: StockLine[]; echecs: EchecDeDisponibilite[] } {
  const { entityId, compagnie, settlement, now, gossipDay } = r;
  const cat = s.catalogue;
  const arch = garanti(entreeDe('merchants', r.archetype, cat), r.archetype, 'archétype du marchand');
  const ent = marchandDeLaScene(s, entityId);
  const party = membresDeLaCotisation(s, cotisationDeLaCompagnie(s, compagnie, ent?.merchant?.portee));
  const guild = !!marketRule(ent, 'guild', cat);
  const marketMode = marketRule(ent, 'marketMode', cat) as string;
  const { rayon, exclus } = rayonDeLEtal(ent, arch);
  const offre = offreDuMarchand(ent, arch);
  const saison = currentSeason(now, cat);
  const lieu = lieuDuGroupe(s, compagnie)?.id;
  const regions = lieu ? regionsDe(s.worldMap, { lieu }) : [];
  const articles: CatalogItem[] = trappingsEnVente(cat)
    .filter((t) => vendLeTrapping(arch, { rayon, exclus }, t))
    .flatMap((t): CatalogItem[] => {
      const { availability } = sousLOffre(t.id, t, { tarifs: offre.tarifs }, cat);
      const base: CatalogItem['availability'] = isTradable(availability) && !t.horsCommerce ? disponibiliteEnSaison(availability, t.saisons, saison) : null;
      const av = guild && base ? shiftAvailability(base, { qualities: t.qualities }, { guild: true }, cat) : base;
      return clesDeLObjet(t, cat, regions).map((cle) => {
        const article = garanti(catalogEntryOf(cle, cat), cle, 'article du rayon');
        // Sans prix, aucun tirage au rayon.
        return { id: cle, label: article.label, availability: article.price ? av : null, deRoute: t.capabilities?.isRations === true || t.id === BANDAGES, faconne: estFaconne(t, cat) };
      });
    });
  // Unités vendues (#619 Lot A) — DÉRIVÉES des catégories `arch.unitKinds` (`unitIdsOfKind`, jamais une
  // liste d'ids en dur), MÊME catalogue/tirage que les trappings (aucune 2e sommation de stock) ; la
  // Guilde (crafting) ne les concerne pas.
  const unitCat: CatalogItem[] = (rayon ? [] : arch.unitKinds ?? []).flatMap((kind) => unitIdsOfKind(kind, cat)).flatMap((id) => {
    const entry = catalogEntryOf(id, cat);
    if (!entry?.unit || refusDeLUniteAuLieu(s, id, compagnie)) return [];
    return [{ id, label: entry.label, availability: entry.availability }];
  });
  const routesFavorables = modificateursDuMarche(s, positionDuMarche(s, compagnie)).some((effet) => effet.disponibiliteNonExotique);
  const fullCat = [...articles, ...unitCat].map((article) => {
    const av = article.availability;
    if (!routesFavorables || av === null || av === 'exotique') return article;
    return { ...article, availability: disponibiliteDecalee(av, -1) };
  });
  const dispoBonus = partyAvailabilityBonus(party, cat, gossipDay);
  const lancer: LancerDuStock = (spec, article, quoi) =>
    tirer({ id: `${quoi}-${article.id}`, label: t(quoi === 'quantite' ? 'mf.de.quantite' : 'mf.de.disponibilite', { article: article.label }), spec, auMJ: true });
  // Le stock garanti nomme des objets : chacun garantit l'article de chacune de ses spécialisations.
  const garantis = rayon ?? arch.curated;
  const curated = garantis && fullCat.map((a) => a.id).filter((cle) => garantis.includes(parseRefKey(cle).id));
  const { stock, echecs } = marketMode === 'sans-disponibilite' || marketMode === 'simplifie'
    ? { stock: fullStock(fullCat, settlement, lancer, curated, cat), echecs: [] }
    : rollStock(fullCat, settlement, lancer, curated, dispoBonus, cat, guild ? 0 : regle('marche-defectueux-part', cat) as number);
  const defautTire = ({ id, label }: StockLine): string => {
    const defauts = qualitesAuChoix('defaut', { qualities: ficheDeLArticle(id, cat)?.qualities?.map(qualityInstance) ?? [] }, cat);
    return garanti(defauts[tirer({ id: `defaut-${id}`, label: t('mf.de.defaut', { article: label }), spec: { n: 1, sides: defauts.length }, auMJ: true }) - 1], id, 'Défaut tiré');
  };
  const faction = compagnieParId(s, compagnie)?.faction;
  const raretes = raretesTirees(arch, entreeDe('factions', faction, cat)?.raretesEnPlus ?? 0, tirer, cat).map((id): LigneDeStock => ({ id, qty: 1 }));
  const betes = (arch.betes ?? []).map((id): LigneDeStock => ({ id, qty: 1 }));
  return { stock: [...stock.map((l) => ({ id: l.id, qty: l.qty, ...(l.defectueux ? { defautTu: defautTire(l) } : {}) })), ...raretes, ...betes], tested: stock.filter((l) => l.test), echecs };
}

/** Ce que le stock `apres` a en rayon et que `avant` n'y avait pas. PUR. */
const arrivagesDe = (avant: readonly LigneDeStock[], apres: readonly LigneDeStock[]): IdDArticle[] => {
  const enRayon = new Set(avant.filter((l) => l.qty > 0).map((l) => l.id));
  return apres.filter((l) => l.qty > 0 && !enRayon.has(l.id)).map((l) => l.id);
};

/** Le réassort tiré : persisté, on peut de nouveau y marchander ; la visite en cours de l'échoppe repart panier vide sur son
 *  stock, sinon elle s'ouvre. */
export function genererLeReassort(s: EtatDeLEtal, r: ReassortATirer, tirer: TirerAuLot): RenduDuLot {
  const { stock, tested, echecs } = tirerLeReassort(s, r, tirer);
  const { entityId, compagnie, archetype, settlement, resaleRate, buyMarkup, backdrop, now } = r;
  const caisse = caisseDuRayon(stock, s.catalogue);
  const offre = offreDuMarchand(marchandDeLaScene(s, entityId), garanti(entreeDe('merchants', archetype, s.catalogue), archetype, 'archétype du marchand'));
  return { poser: (get, set) => {
    if (tested.length && get().net.gmSeat == null && !desDuMJMontres(get())) get().ecrireAuJournal(tested.map(entreeDeDisponibilite));
    set(({ merchant, merchantStocks }) => ({
      merchantStocks: { ...merchantStocks, [entityId]: {
        stock, caisse, rolledAt: now, echecs, bargainLocked: false, recherche: merchantStocks[entityId]?.recherche,
        ...(r.recherche ? { arrivages: arrivagesDe(merchantStocks[entityId]?.stock ?? [], stock) } : {}),
      } },
      merchant: merchant?.entityId === entityId
        ? { ...merchant, stock, caisse, cart: [], bargainBuy: null, bargainSell: null, bargainLocked: false }
        : { ...visiteDeLEchoppe(entityId, compagnie, archetype, { settlement, resaleRate, buyMarkup, offre }, { stock, caisse }), backdrop },
    }));
  } };
}

/** Fait tomber les dés du réassort `r`, au siège MJ s'il y en a un. */
function reassortir(get: Get, set: Set, r: ReassortATirer): void {
  const arch = garanti(entreeDe('merchants', r.archetype, get().catalogue), r.archetype, 'archétype du marchand');
  ouvrirLeLot(get, set, { cible: 'reassort', ...r }, stepDetail(t('step.reassort'), dataLabel(arch.label)));
}

/** Ouverture PARTAGÉE d'une visite marchande (#369) — `ent` est l'override d'ENTITÉ de scène (PNJ posé
 *  dans une scène) quand il existe ; un marchand de LIEU (`ouvrirLaBoutique`, catalogue `lieux-services.json`)
 *  n'en porte aucun et joue les défauts d'archétype nus. `lieu` est le lieu où il se tient, d'où se dérive sa
 *  colonne de Disponibilité (`colonneDeDisponibiliteDuMarchand`). SOURCE UNIQUE du calcul d'ouverture, réutilisée
 *  par les deux entrées — aucune n'est un fork de l'autre. */
function openMerchantByArchetype(get: Get, set: Set, entityId: string, compagnie: IdDeCompagnie, archetype: string, lieu: MapPlace | undefined, ent?: SceneEntity, backdrop?: string): void {
  const etat = get();
  if (etat.interlude && (etat.interlude.phase !== 'achats' || fenetreDuJeu(etat)?.cle !== 'interlude'))
    return void refuserGeste(get, set, { motif: 'horsDesAchatsDInterlude' }); // LDB 23 l.15 ; CRB 044 l.23
  const arch = garanti(entreeDe('merchants', archetype, etat.catalogue), archetype, 'archétype du marchand');
  const { settlement, resaleRate, buyMarkup, offre, restockPeriod, now, prev } = stockDeLEchoppe(etat, entityId, arch, lieu, ent);
  if (!prev) return reassortir(get, set, { entityId, compagnie, archetype, settlement, resaleRate, buyMarkup, backdrop, now, restockPeriod, recherche: false, gossipDay: false });
  set({ merchant: { ...visiteDeLEchoppe(entityId, compagnie, archetype, { settlement, resaleRate, buyMarkup, offre }, prev), backdrop, bargainLocked: prev.bargainLocked ?? false } });
}

/** Ce que l'étal garni de `stock` tient en caisse (`caisseAuReassort`), chaque article à son prix listé. */
const caisseDuRayon = (stock: readonly LigneDeStock[], cat: Catalogue) => caisseAuReassort(stock, (id) => { const fiche = catalogEntryOf(id, cat); return fiche ? listedBrassOf(fiche, cat) : 0; }, cat);

/** La visite de l'échoppe `entityId` par la compagnie `compagnie`, à ses taux, son stock et sa caisse, panier vide. */
function visiteDeLEchoppe(
  entityId: string, compagnie: IdDeCompagnie, archetype: string, taux: Pick<MerchantState, 'settlement' | 'resaleRate' | 'buyMarkup' | 'offre'>, { stock, caisse }: Pick<StockPersiste, 'stock' | 'caisse'>,
): MerchantState {
  return { entityId, compagnie, archetype, ...taux, stock, caisse, cart: [], bargainLocked: false };
}

/** Ce que l'ouverture de l'échoppe `entityId` lit de son archétype `arch`, de son entité `ent` et du lieu `lieu` où elle
 *  se tient (sa colonne de Disponibilité à sa Taille en jeu, `colonneDeDisponibiliteDuMarchand`) : ses taux, sa période de réassort, et
 *  son stock persisté s'il n'est pas échu (`prev`, absent : un stock frais se tire). */
function stockDeLEchoppe(etat: EtatDeLEtal, entityId: string, arch: MerchantArchetypeDef, lieu: MapPlace | undefined, ent: SceneEntity | undefined) {
  const settlement = garanti(colonneDeDisponibiliteDuMarchand(ent?.merchant?.settlement, lieu && tailleDuLieu(lieu, conditionCtxDe(etat)), etat.catalogue), entityId, 'colonne de Disponibilité du marchand');
  const resaleRate = ent?.merchant?.resaleRate ?? arch.resaleRate;
  const buyMarkup = ent?.merchant?.buyMarkup ?? arch.buyMarkup ?? 1; // majoration d’achat (1 = prix listé ; >1 = vend plus cher)
  const restockPeriod = (ent?.merchant?.restockDays ?? arch.restockDays ?? 1) * MINUTES_PER_DAY; // réassort (#T3)
  const now = etat.gameTime;
  const persiste = etat.merchantStocks[entityId];
  // Re-stock dans le temps (#T3) : on conserve le stock DÉPLÉTÉ entre visites ; on ne re-tire un stock
  // FRAIS (nouvelle Disponibilité) que si `restockPeriod` s'est écoulé depuis le dernier tirage.
  // Règles optionnelles « Marché » (LDB 59/60) : Guildes d'Artisans (Atouts/Défauts inversent la
  // Disponibilité) ; système simplifié (pas de Test de Disponibilité) ; cf. `marche-guildes`/`marche-mode`.
  const reassortImmediat = restockPeriod === 0 && marketRule(ent, 'marketMode', etat.catalogue) === 'sans-disponibilite';
  const echu = !persiste || reassortImmediat || (now > persiste.rolledAt && now - persiste.rolledAt >= restockPeriod);
  return { settlement, resaleRate, buyMarkup, offre: offreDuMarchand(ent, arch), restockPeriod, now, prev: echu ? undefined : persiste };
}

/** L'entité marchande `entityId` de la scène, `undefined` si la scène n'en porte pas. */
const marchandDeLaScene = (s: Pick<Jeu, 'scene'>, entityId: string) => s.scene?.entities.find((e) => e.id === entityId && e.merchant);

/** Pourquoi la boutique de l'entité `entityId` ne s'ouvre pas : la scène n'a pas ce marchand, ou il refuse d'interagir avec
 *  chaque héros présent (`refusDInteragir`) ; `null` sinon. PUR. LDB 21 l.39 */
export const refusDuMarchand = (s: Parameters<typeof refusDInteragir>[0], entityId: string): RaisonDuRefus | null =>
  (marchandDeLaScene(s, entityId) ? refusDInteragir(s, entityId) : { motif: 'marchandAbsent', id: entityId });

/** La fiche du marchand de l'échoppe `m`, s'il est un personnage de la scène. */
export const ficheDuMarchand = (s: Jeu, m: MerchantState): Combatant | undefined => ficheDuPnjDeScene(s, m.entityId, accueilDuGroupe(s));

export function ouvrirLeMarchand(get: Get, set: Set, entityId: string): void {
  const ent = marchandDeLaScene(get(), entityId);
  if (!ent?.merchant) return;
  openMerchantByArchetype(get, set, entityId, get().compagnieDuGroupe, ent.merchant.merchantArchetype.id, lieuDeLaScene(get().worldMap, get().scene?.id), ent);
}

/** Marchand de LIEU (#369) — ouvre le système marchand EXISTANT pour l'échoppe `echoppeId` du lieu où se tient la
 *  compagnie `compagnie`, par défaut celle du groupe (`echoppesDuLieu`, forgeron du hub de ville…) : même
 *  `openMerchantByArchetype`, keyé sur l'id virtuel `placeServiceMerchantId` (stock persistant propre au lieu+service).
 *  Extension du général, pas un fork. MyEdO/game#5214 */
export function ouvrirLaBoutique(get: Get, set: Set, echoppeId: string, compagnie: IdDeCompagnie = get().compagnieDuGroupe): void {
  const refus = refusDeLaBoutique(get(), echoppeId, compagnie);
  if (refus) return void refuserGeste(get, set, refus);
  const ici = garanti(lieuDuGroupe(get(), compagnie), compagnie, 'lieu de la boutique');
  const svc = garanti(echoppesDuLieu(get(), compagnie).find((x) => x.id === echoppeId), echoppeId, 'échoppe du lieu');
  openMerchantByArchetype(get, set, placeServiceMerchantId({ lieu: ici.id, etablissement: svc.id }), compagnie, svc.merchantArchetype, ici, undefined, svc.backdrop);
}

/** Refus de `ouvrirLaBoutique` : la compagnie `compagnie` à aucun lieu, l'échoppe `echoppeId` absente de son lieu
 *  (`echoppesDuLieu`) ou fermée (`refusDuService`), ou ses membres que tous évitent (`refusDesEvites`, VDM 78 l.117) ; `null` : la boutique s'ouvre. PUR. MyEdO/game#5214 */
export function refusDeLaBoutique(s: Jeu & Partial<CatalogueDeLaPartie>, echoppeId: string, compagnie: IdDeCompagnie = s.compagnieDuGroupe): RaisonDuRefus | null {
  if (!lieuDuGroupe(s, compagnie)) return { motif: 'horsDesLieux' };
  const svc = echoppesDuLieu(s, compagnie).find((x) => x.id === echoppeId);
  return svc ? refusDuService(s, svc, compagnie) ?? refusDesEvites(effectifDeLaCompagnie(s, compagnie), dataLabel(svc.label), catalogueDu(s)) : { motif: 'etablissementInconnu', id: echoppeId };
}

/** Les lignes d'achat en stock (`lignesDAchat`, quantité non nulle) de chaque échoppe ouverte et achetable (`echoppesAchetables`) du lieu où se tient la compagnie du héros `heroId` (`placeDuHeros`), sa visite par cette compagnie au stock en vigueur, persisté s'il n'est
 *  pas échu, sinon à celui que son réassort tirera (`tirerALaGraine`), le héros payeur ; aucune hors de tout lieu. PUR.
 *  MyEdO/game#5214 ; MyEdO/game#5601 */
export function lignesDuLieu(s: EtatDeLEtal, heroId: string): LigneDAchat[] {
  const compagnie = compagnieDeLaPlace(s, garanti(placeDuHeros(s, heroId), heroId, 'héros placé'));
  return visitesDuLieu(s, compagnie).flatMap(({ visite }) => lignesEnStock(s, { ...visite, payeur: heroId }));
}

/** Les lignes d'achat de la visite `visite` que son étal porte encore. PUR. */
function lignesEnStock(s: EtatDeLEtal, visite: MerchantState): LigneDAchat[] {
  const contexte = contexteDAchat(s, visite, s.catalogue);
  return lignesDeLEtal(visite, contexte, devisDuPanier(visite, contexte, s.catalogue), s.catalogue).filter((l) => l.qty > 0);
}

/** Chaque échoppe ouverte et achetable (`echoppesAchetables`) du lieu où se tient la compagnie `compagnie`, et sa visite sans
 *  l'ouvrir (`visiteDUneEchoppeDuLieu`). PUR. */
function visitesDuLieu(s: EtatDeLEtal, compagnie: IdDeCompagnie): (EchoppeAchetable & { visite: MerchantState })[] {
  const ici = lieuDuGroupe(s, compagnie);
  return ici ? echoppesAchetables(s, compagnie).filter(({ echoppe }) => refusDuService(s, echoppe, compagnie) === null).flatMap((x) => {
    const visite = visiteDUneEchoppeDuLieu(s, ici, x.echoppe, compagnie);
    return visite ? [{ ...x, visite }] : [];
  }) : [];
}

/** Un étal du lieu : son échoppe, l'offre qui l'ouvre, et ses lignes en stock pour la cotisation de la compagnie. */
export interface EtalDuLieu extends EchoppeAchetable { lignes: LigneDAchat[] }

/** Les étals du lieu où la compagnie `compagnie` peut acheter (`visitesDuLieu`, `refusDeLOffreDuService`), lus sans les
 *  ouvrir. PUR. MyEdO/game#5602 */
export const etalsDuLieu = (s: EtatDeLEtal, compagnie: IdDeCompagnie): EtalDuLieu[] =>
  visitesDuLieu(s, compagnie).filter(({ echoppe, offre }) => refusDeLOffreDuService(s, echoppe.id, offre.id, compagnie) === null)
    .map(({ echoppe, offre, visite }) => ({ echoppe, offre, lignes: lignesEnStock(s, visite) }));

/** La visite de l'échoppe `svc` du lieu `ici` par la compagnie `compagnie`, sans l'ouvrir : au stock en vigueur, persisté s'il n'est pas échu, sinon à
 *  celui que son réassort tirera (`tirerALaGraine`) ; aucune d'un archétype inconnu. PUR. MyEdO/game#5214 ; MyEdO/game#7016 */
function visiteDUneEchoppeDuLieu(s: EtatDeLEtal, ici: MapPlace, svc: Echoppe, compagnie: IdDeCompagnie): MerchantState | undefined {
  const arch = entreeDe('merchants', svc.merchantArchetype, s.catalogue);
  if (!arch) return undefined;
  const entityId = placeServiceMerchantId({ lieu: ici.id, etablissement: svc.id });
  const { settlement, resaleRate, buyMarkup, offre, restockPeriod, now, prev } = stockDeLEchoppe(s, entityId, arch, ici, undefined);
  const reassort: ReassortATirer = { entityId, compagnie, archetype: svc.merchantArchetype, settlement, resaleRate, buyMarkup, now, restockPeriod, gossipDay: false, recherche: false };
  const frais = prev ? [] : tirerLeReassort(s, reassort, tirerALaGraine(graineDuReassort(reassort))).stock;
  return visiteDeLEchoppe(entityId, compagnie, svc.merchantArchetype, { settlement, resaleRate, buyMarkup, offre }, prev ?? { stock: frais, caisse: caisseDuRayon(frais, s.catalogue) });
}

/** Une échoppe d'un lieu et ce qu'elle vend à une compagnie des articles demandés ; `ouverte` : la compagnie qui s'y tiendrait y entre. */
export interface EtalDAilleurs { echoppe: Echoppe; ouverte: boolean; lignes: LigneDAchat[] }

/** Ce que la compagnie `compagnie` trouverait des objets `ids` au lieu `lieu` si elle s'y tenait : à chaque échoppe qui vend, ouverte ou non
 *  (`refusDuService`), les lignes de son étal en stock (`visiteDUneEchoppeDuLieu`), sinon celles qu'elle fabrique (`lignesSurCommande`), hors ce que
 *  sa faction n'achète pas. PUR. MyEdO/game#5215 */
export function etalsDAilleurs(s: EtatDeLEtal, compagnie: IdDeCompagnie, lieu: IdDeLieu, ids: ReadonlySet<string>): EtalDAilleurs[] {
  const la = { ...s, ...avecLaPosition(s, { lieu }, compagnie) }, ici = lieuDuGroupe(la, compagnie);
  const demandes = (id: string) => ids.has(parseRefKey(id).id);
  return !ici ? [] : echoppesAchetables(la, compagnie).flatMap(({ echoppe }) => {
    const visite = visiteDUneEchoppeDuLieu(la, ici, echoppe, compagnie);
    if (!visite) return [];
    const contexte = contexteDAchat(la, visite, s.catalogue), du = devisDuPanier(visite, contexte, s.catalogue);
    const tenues = lignesDeLEtal({ ...visite, stock: visite.stock.filter((l) => l.qty > 0 && demandes(l.id)) }, contexte, du, s.catalogue);
    const absents = [...ids].filter((id) => !tenues.some((l) => parseRefKey(l.id).id === id));
    const lignes = sansLInterdit(la, visite, [...tenues, ...absents.flatMap((id) => lignesSurCommande(la, visite, contexte, du, s.catalogue, id as IdDArticle))], s.catalogue);
    return lignes.length ? [{ echoppe, ouverte: refusDuService(la, echoppe, compagnie) === null, lignes }] : [];
  });
}

/** L'étal du lieu `lieu` qui prend des prises que portent les membres de la compagnie `compagnie` (objets à
 *  `valeurDeRevente`), et celles qu'il prend : parmi ses échoppes ouvertes à la compagnie qui s'y tiendrait
 *  (`echoppesDuLieu`, `refusDuService`), chacune prend celles sans refus par gain du devis de vente (`devisDeVente`) décroissant, tant que
 *  le laisse sans refus le devis des précédentes et d'elle. La première à contrepartie (`contrepartieDeLEtal`), sinon la première ; valeur d'adaptation du but `commercer` : une compagnie acheteuse passe avant un marchand de scène. `undefined` : aucune prise, ou aucun étal n'en prend. Lu par le but
 *  `commercer` et par sa vente, qui vend exactement ces prises. PUR. Lustria 85 l.7 ; MyEdO/game#7016 ; MyEdO/game#7129 */
export function acheteurDesPrises(s: EtatDeLEtal, compagnie: IdDeCompagnie, lieu: IdDeLieu): { etal: Echoppe; aContrepartie: boolean; lots: { uid: string; heroId: string }[] } | undefined {
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, s.catalogue);
  const lots = effectifDeLaCompagnie(s, compagnie).flatMap((h) => objetsAuMonde(h).filter((it) => ficheDObjetPorte(it, resolveTrapping)?.valeurDeRevente).map((it) => ({ uid: it.uid, heroId: h.id })));
  const la = { ...s, ...avecLaPosition(s, { lieu }, compagnie) };
  const ici = lieuDuGroupe(la, compagnie);
  if (!lots.length || !ici) return undefined;
  type Preneur = NonNullable<ReturnType<typeof acheteurDesPrises>>;
  const preneurs = echoppesDuLieu(la, compagnie).filter((svc) => refusDuService(la, svc, compagnie) === null).flatMap((svc): Preneur[] => {
    const visite = visiteDUneEchoppeDuLieu(la, ici, svc, compagnie);
    if (!visite) return [];
    const contrepartie = contrepartieDeLEtal(la, visite);
    const devisDe = (panier: typeof lots) => devisDeVente({ ...visite, sellCart: panier }, la, resolveTrapping, s.catalogue);
    let prises: typeof lots = [];
    for (const l of devisDe(lots).lignes.filter((x) => x.refus === null).sort((a, b) => toBrass(b.gain) - toBrass(a.gain))) {
      const avec = [...prises, { uid: l.it.uid, heroId: l.hero.id }];
      if (devisDe(avec).refus === null) prises = avec;
    }
    return prises.length ? [{ etal: svc, aContrepartie: !!contrepartie, lots: prises }] : [];
  });
  return preneurs.find((p) => p.aContrepartie) ?? preneurs[0];
}

/** Ce que valent, en sous de cuivre, les prises que portent les membres de la compagnie `compagnie` (objets à `valeurDeRevente`), au prix de leur
 *  premier acheteur (`valeurNette`). PUR. MyEdO/game#7026 */
export function valeurDesPrises(s: Pick<EtatDeLEtal, 'campaignNarratif' | 'catalogue'> & Parameters<typeof effectifDeLaCompagnie>[0], compagnie: IdDeCompagnie): number {
  const fiche = (it: ItemInstance) => ficheDObjetPorte(it, objetDuNarratif(s.campaignNarratif, s.catalogue));
  return effectifDeLaCompagnie(s, compagnie).flatMap(objetsAuMonde).reduce((n, it) => {
    const net = fiche(it)?.valeurDeRevente && valeurNette(it, fiche(it), s.catalogue);
    return net ? n + toBrass(net) : n;
  }, 0);
}

/** Ceux des lieux `lieux` où la compagnie `compagnie` vendrait ses prises (`acheteurDesPrises`) : ceux d'une compagnie acheteuse, qui paie de sa bourse et garde l'objet à
 *  son étal, sinon ceux d'un marchand de scène. Valeur d'adaptation. PUR. MyEdO/game#7129 ; MyEdO/game#8005 */
export function debouchesDesPrises(s: EtatDeLEtal, compagnie: IdDeCompagnie, lieux: readonly IdDeLieu[]): IdDeLieu[] {
  const preneurs = lieux.flatMap((lieu) => {
    const vente = acheteurDesPrises(s, compagnie, lieu);
    return vente ? [{ lieu, aContrepartie: vente.aContrepartie }] : [];
  });
  const aContrepartie = preneurs.filter((p) => p.aContrepartie);
  return (aContrepartie.length ? aContrepartie : preneurs).map((p) => p.lieu);
}

/** Ce que le héros `heroId` peut acheter au lieu où se tient sa compagnie : tout achat qui n'est pas un objet, et chaque
 *  objet qu'une ligne du lieu lui offre sans refus (`lignesDuLieu`), lues au premier objet demandé, hors la
 *  Caractéristique qu'un commandement de son dieu lui interdit (`enfreint`). PUR. LDB 40 l.25-31 ;
 *  MyEdO/game#5214 ; MyEdO/game#5601 ; MyEdO/game#5906 */
export function selectionDuLieu(s: EtatDeLEtal, heroId: string): SelectionDuJeu {
  let offres: string[] | undefined;
  const heros = membreParId(s, heroId);
  return (achat) => achat.genre === 'carac' ? !heros || !enfreint(heros, [{ trigger: 'onAugmentation', caracteristique: achat.id }], s.gameTime, s.catalogue)
    : achat.genre !== 'objet' || (offres ??= lignesDuLieu(s, heroId).filter((l) => l.refus === null).map((l) => l.id)).includes(achat.ref.id);
}

/** Continuation PARTAGÉE (jet réussi/raté OU absence de candidat au Ragot) : la journée passée (LDB 59 l.50), dont l'horloge
 *  suit celle du groupe seul, puis le réassort (`reassortir`). MyEdO/game#5685 */
export function finalizeSearchAvailability(get: Get, set: Set, entityId: string, restockPeriod: number, gossipDay: boolean): void {
  const recherche = { heure: get().gameTime, compagnie: garanti(get().merchant, entityId, 'échoppe ouverte').compagnie };
  jouerLesClotures(get, set, [
    ...(recherche.compagnie === get().compagnieDuGroupe ? [{ verbe: 'avancerHorloge', minutes: MINUTES_PER_DAY } as const] : []),
    { verbe: 'reassortirApresLaRecherche', entityId, restockPeriod, gossipDay, recherche },
  ]);
}

/** Le réassort d'une échoppe, la journée de `recherche` passée ; rien si la visite s'est fermée. LDB 59 l.50 */
function reassortirApresLaRecherche(get: Get, set: Set, { entityId, restockPeriod, gossipDay, recherche }: Extract<Cloture, { verbe: 'reassortirApresLaRecherche' }>): void {
  const { gameTime: now, merchant: m } = get();
  if (!m || m.entityId !== entityId) return;
  const { compagnie, archetype, settlement, resaleRate, buyMarkup = 1, backdrop } = m;
  set((s) => ({ merchantStocks: { ...s.merchantStocks, [entityId]: { ...s.merchantStocks[entityId], recherche } } }));
  reassortir(get, set, { entityId, compagnie, archetype, settlement, resaleRate, buyMarkup, backdrop, now, restockPeriod, recherche: true, gossipDay });
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: { reassortirApresLaRecherche },
} satisfies FragmentDeTables;

/** Recherche active de Disponibilité (LDB 59 l.50) : « passe une journée entière à effectuer des achats et
 *  des Tests de Ragot ». La compagnie de la visite consacre UNE JOURNÉE et jette, par
 *  ses porteurs (`porteursDeLaVisite`), un Test de Ragot ; sur
 *  un succès, un RÉASSORT FRAIS est tiré avec +10 % (cumulable avec la Carrière cohérente jusqu'au plafond
 *  +20 % du RAW). Sur un échec, la journée est perdue (réassort normal, sans le bonus de recherche). */
export function chercherLaDisponibilite(get: Get, set: Set): void {
  const cat = get().catalogue;
  const m = garanti(get().merchant, 'marchand', 'échoppe ouverte');
  const membres = porteursDeLaVisite(get(), m);
  const ent = get().scene?.entities.find((e) => e.id === m.entityId);
  const arch = garanti(entreeDe('merchants', m.archetype, cat), m.archetype, 'recherche de Disponibilité');
  const restockPeriod = (ent?.merchant?.restockDays ?? arch.restockDays ?? 1) * MINUTES_PER_DAY;
  if (!membres.some((h) => peutTenter(h, RAGOT_AU_MARCHE, cat))) {
    get().ecrireAuJournal(entreeDeRefus(refusPersonneNePeutTenter({ skill: { id: 'ragot' } })));
    finalizeSearchAvailability(get, set, m.entityId, restockPeriod, false);
    return;
  }
  openPartyTest(get, set, {
    ...RAGOT_AU_MARCHE, membres,
    actionLabel: t('mf.rechercheActive'),
    difficulty: 'intermediaire',
    stake: combatStakeRef(MERCHANT_RAGOT_KIND, undefined, cat),
  }, MERCHANT_RAGOT_KIND, { entityId: m.entityId, restockPeriod });
}

/** Ce qui refuse la recherche active de Disponibilité dans l'échoppe `m` : au tour de campagne, une recherche déjà faite à
 *  cette échoppe dans la semaine ; hors du tour, la journée qu'une compagnie hors du groupe a déjà passée à chercher ; ou un
 *  marché sans Test de Disponibilité (`refusDuRagotAuMarche`) ; `null` : elle se tente. LDB 59 l.50 ; MyEdO/game#5685 ; MyEdO/game#7875 */
export function refusDeRecherche(s: Pick<Jeu, 'scene' | 'compagnieDuGroupe' | 'tourDeCampagne' | 'merchantStocks' | 'gameTime'>, m: MerchantState, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (s.tourDeCampagne) {
    const faite = s.merchantStocks[m.entityId]?.recherche;
    if (faite && semaineCourante({ gameTime: faite.heure, catalogue: cat }) === semaineCourante({ gameTime: s.gameTime, catalogue: cat })) return { motif: 'rechercheDejaFaite' };
  } else if (m.compagnie !== s.compagnieDuGroupe && Object.values(s.merchantStocks).some(({ recherche }) =>
    recherche?.compagnie === m.compagnie && dayIndex(recherche.heure) === dayIndex(s.gameTime))) return { motif: 'journeeDeRecherchePassee' };
  return refusDuRagotAuMarche(s, m, cat);
}

/** Qui marchande à l'échoppe `m` : le groupe (`null`), ou la compagnie de la visite. */
const quiMarchande = (s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe'>, m: MerchantState): Designe | null =>
  (m.compagnie === s.compagnieDuGroupe ? null : designeLaCompagnie(s, m.compagnie));

/** Quitte le marchand : un marché négocié non honoré verrouille la négociation jusqu'au réassort. */
export function quitterLeMarchand(get: Get, set: Set): void {
  const m = get().merchant;
  // Négocié mais NON honoré (achat non payé, OU vente sans rien vendre) → verrou partagé jusqu'au réassort.
  const renege = !!m && ((m.bargainBuy != null && !m.bargainPaid) || (m.bargainSell != null && !m.bargainSellUsed));
  if (m && renege) {
    set((s) => ({ merchantStocks: { ...s.merchantStocks, [m.entityId]: { ...s.merchantStocks[m.entityId], bargainLocked: true } } }));
    get().ecrireAuJournal(entreeDeGeste(quiMarchande(get(), m), { verbe: 'renierLeMarche' }));
  }
  if (repartirLesAchats(get, set)) set({ merchant: null });
}

/** Ce qui refuse de refuser le marché `mode` de l'échoppe `m` : aucun marché négocié de ce côté ; `null` : il se
 *  refuse. */
export function refusDeRefusDuMarche(m: MerchantState, mode: ModeDeMarche): RaisonDuRefus | null {
  return (mode === 'achat' ? m.bargainBuy : m.bargainSell) == null ? { motif: 'aucunMarcheARefuser' } : null;
}

export function refuserLeMarche(get: Get, set: Set, mode: ModeDeMarche): void {
  const m = garanti(get().merchant, 'marchand', 'échoppe ouverte');
  // Refuser une négociation → annule ce côté + VERROU PARTAGÉ (plus de marchandage achat NI vente jusqu'au réassort).
  const patch = mode === 'achat' ? { cart: [], bargainBuy: null, selectionRabais: undefined } : { bargainSell: null };
  set((s) => ({
    merchant: { ...s.merchant!, ...patch, bargainLocked: true },
    merchantStocks: { ...s.merchantStocks, [m.entityId]: { ...s.merchantStocks[m.entityId], bargainLocked: true } },
  }));
  get().ecrireAuJournal(entreeDeGeste(quiMarchande(get(), m), { verbe: 'refuserLeMarche' }));
}

/** Prend `montant` à qui paie à l'échoppe `m`, son payeur (`payeur`) seul ou la cotisation ; rend le fait de ce que chacun a donné, sous `source`, `null` s'ils ne l'ont pas. */
function debiterLAchat(get: Get, set: Set, m: MerchantState, { cotisation }: ContexteDAchat, montant: Money, source: SourceDuFait): EntreeDuJournal[] | null {
  const depense = { motif: 'achat', source } as const;
  return m.payeur === undefined ? payFromGroup(get, set, montant, depense, cotisation)?.faits ?? null : debitBourse(get, set, m.payeur, montant, depense);
}

/** Paie `montant` à l'échoppe `m` (`debiterLAchat`), qui en garde sa marge (`encaisserALEtal`), et le dit au journal sous `source` ; `false` sans de quoi le payer. */
export function payerALEchoppe(get: Get, set: Set, m: MerchantState, contexte: ContexteDAchat, montant: Money, source: SourceDuFait): boolean {
  const paye = debiterLAchat(get, set, m, contexte, montant, source);
  if (paye) get().ecrireAuJournal([...paye, ...encaisserALEtal(get, set, contexte.contrepartie, margeDeLEtal(m, montant), source)]);
  return paye !== null;
}

export function payerLesAchats(get: Get, set: Set): void {
  const s = get();
  const cat = s.catalogue;
  const m = garanti(s.merchant, 'marchand', 'échoppe ouverte');
  const cart = m.cart ?? [];
  const contexte = contexteDAchat(s, m, cat);
  const devis = devisDuPanier(m, contexte, cat);
  const total = devis.total;
  const source = { libelle: t('mf.achat') };
  const paye = devis.refus ? null : debiterLAchat(get, set, m, contexte, total, source);
  if (!paye) { refuserGeste(get, set, garanti(devis.refus, m.entityId, 'refus du panier impayé')); return; }
  for (const { objet, count } of devis.coffre) {
    changerLeCoffre(set, m.compagnie, objet.id, -count);
    direLeCoffre(get, m.compagnie, objet.id, -count);
  }
  // Crée les objets achetés (par UNITÉ) en attente de répartition + déplète le stock. Une ligne
  // UNITÉ (véhicule/créature-monture, #760) rejoint elle aussi `pendingDistribution` — le joueur
  // choisit le héros PROPRIÉTAIRE via le même écran de répartition que les objets de sac ;
  // `dest` (= party[0]) est l'affectation PAR DÉFAUT, réassignable.
  const dest = contexte.party[0]?.id ?? '';
  const pour = (c: ArticleDuPanier, rang: number) => destinataireDe(contexte, c, rang) ?? contexte.party[0];
  const staged: LigneDeRepartition[] = [];
  let newStock = m.stock;
  for (const c of cart.filter((x) => !x.commande)) {
    const entry = catalogEntryOf(c.id, cat);
    if (entry?.unit) {
      for (let i = 0; i < c.qty; i++) staged.push({ uid: get().forgerUnId('it'), unit: entry.unit, heroId: pour(c, i)?.id ?? dest });
    } else {
      const facteur = contexte.facteurRegional?.(c.id) ?? 1;
      for (let i = 0; i < c.qty; i++) {
        const it = objetDeLArticle(c.id, s.forgerUnId, undefined, m.offre, cat, defautPorte(m, c.id));
        const enRabais = i === 0 && devis.rabaisApplique?.articleId === c.id;
        const taille = tailleDeLArticle(c.id, pour(c, i), cat);
        if (it) staged.push({ uid: get().forgerUnId('it'), item: ecrireLeGrimoire(it, jetsDeLIdentite(it.uid), cat), prix: { facteur: enRabais ? facteur * 0.5 : facteur, ...(taille ? { taille } : {}) }, heroId: pour(c, i)?.id ?? dest });
      }
    }
    newStock = newStock.map((l) => (l.id === c.id ? { ...l, qty: Math.max(0, l.qty - c.qty) } : l));
  }
  const distribution = [...(m.pendingDistribution ?? []), ...staged];
  const commandes = cart.flatMap((c) => (c.commande ? Array.from({ length: c.qty }, (_, rang) => ({ id: c.id, hero: garanti(destinataireDe(contexte, c, rang), c.id, 'commanditaire') })) : []));
  const rabais: Applique = [];
  set((s) => {
    const eid = s.merchant!.entityId;
    const persisted = s.merchantStocks[eid];
    const beneficiaire = devis.rabaisApplique?.beneficiaireId;
    return {
      ...sansRabaisDIntermede(s, beneficiaire ? [beneficiaire] : [], rabais, cat),
      // bargainPaid : le marché est SCELLÉ (payé) → pas de blocage du Marchandage au départ.
      merchant: { ...s.merchant!, stock: newStock, cart: [], selectionRabais: undefined, pendingDistribution: distribution.length ? distribution : null, bargainPaid: true },
      merchantStocks: { ...s.merchantStocks, [eid]: { ...persisted, stock: newStock, rolledAt: persisted?.rolledAt ?? s.gameTime } },
      pendingOrders: [...s.pendingOrders, ...commandes.map(({ id, hero }) => ({ genre: 'commande' as const, heroId: hero.id, articleId: id, aSolder: 1 }))],
    };
  });
  const duJour: Applique = [];
  if (devis.auDessusDuStatut) set((s) => ecrireActeur(s, [garanti(acheteurDe(contexte, cat), m.entityId, 'acheteur au-dessus de son Statut').id], (h) => avecLAchatDuJour(h, s.gameTime, duJour, cat)));
  get().ecrireAuJournal([
    ...paye, ...encaisserALEtal(get, set, contexte.contrepartie, margeDeLEtal(m, total), source), ...rabais, ...duJour,
    ...commandes.map(({ id, hero }): EntreeDuJournal => ({ sorte: 'differe', echeance: 'prochainInterlude', fait: faitDePossession(hero, { trapping: parseRefKey(id).id, nom: dataLabel(garanti(catalogEntryOf(id, cat), id, 'article commandé').label) }, 1), nom: nomDe(hero) })),
  ]);
  if ((contexte.receveurs.length === 1 || cart.every((c) => c.pour?.length === c.qty)) && distribution.length === staged.length) remettreTout(get, set, distribution);
  else remettreAQuiPeut(get, set);
}

/** Range les `achats` chez leurs destinataires nommés, et porte ou prend en main ce qui leur sert (`tenirSiMieux`). MyEdO/game#7875 */
function remettreTout(get: Get, set: Set, achats: readonly LigneDeRepartition[]): void {
  if (!achats.length || !repartirLesAchats(get, set)) return;
  for (const d of achats) if ('item' in d) tenirSiMieux(get(), get, d.heroId, d.item.uid);
}

/** Le paiement `montant` d'un marché encaissé par le receveur de la contrepartie `contrepartie` de l'étal, qui le
 *  partage entre les siens (`partagerLeGain`) ; rend les faits d'argent. MyEdO/game#7016 ; MyEdO/game#7875 */
export function encaisserALEtal(get: Get, set: Set, contrepartie: ReturnType<typeof contrepartieDeLEtal>, montant: Money, source: SourceDuFait): EntreeDuJournal[] {
  if (!contrepartie) mouvoirLaCaisse(get, set, toBrass(montant));
  const receveur = contrepartie?.receveur;
  return receveur ? [...creditBourse(get, set, receveur.id, montant, source), ...partagerLeGain(get, set, receveur.id, toBrass(bourseOf(receveur)))] : [];
}

/** Ce que le tenant de l'étal garde de `montant`, le prix d'un article de son stock : le reste paie son fournisseur, à la
 *  part du prix dont l'étal paie ce qu'on lui vend (`MerchantState.resaleRate`). LDB 59 l.54 ; valeur d'adaptation
 *  MyEdO/game#7616 */
const margeDeLEtal = (m: MerchantState, montant: Money): Money => fromBrass(Math.max(0, Math.floor(toBrass(montant) * (1 - m.resaleRate))));

/** L'écart de prix `ecart` (en sous de cuivre) d'une ligne d'achat dont la version de Taille change avec son destinataire
 *  `heroId` : payé comme l'achat (`payeur` seul ou la cotisation), sa marge (`margeDeLEtal`) versée au receveur de la
 *  contrepartie ; ou rendu au destinataire, à qui l'a payé si
 *  le destinataire tient sa bourse (`tientSaBourse`), sa marge reprise au receveur. Refusé, et dit, quand il n'est pas payable. ADE II 12 l.106 ; CRB 087 l.56 ; #4091 */
function reglerLEcartDeTaille(get: Get, set: Set, m: MerchantState, contexte: ContexteDAchat, heroId: string, ecart: number, label: string): boolean {
  if (!ecart) return true;
  const montant = fromBrass(Math.abs(ecart));
  const marge = margeDeLEtal(m, montant);
  const receveur = contexte.contrepartie?.receveur;
  const source = { libelle: t('mf.ecartDeTaille', { label }) };
  if (ecart > 0) return payerALEchoppe(get, set, m, contexte, montant, source) || !refuserGeste(get, set, { motif: 'ecartDeTailleImpayable', objet: dataLabel(label), cout: montant });
  const depense = { motif: 'achat', source } as const;
  const reprise = !receveur ? [] : regle('solde-des-hommes-de-main', get().catalogue)
    ? payFromGroup(get, set, marge, depense, cotisationDeLaCompagnie(get(), garanti(contexte.contrepartie, m.entityId, 'contrepartie de l’étal').compagnie.id))?.faits
    : debitBourse(get, set, receveur.id, marge, depense);
  if (!reprise) {
    return !refuserGeste(get, set, { motif: 'ecartDeTailleIrremboursable', objet: dataLabel(label), cout: montant });
  }
  const rembourse = tientSaBourse(get(), garanti(membreParId(get(), heroId), heroId, 'destinataire de l’achat')) ? m.payeur ?? tresorierDeLaCompagnie(get(), m.compagnie)?.id ?? heroId : heroId;
  get().ecrireAuJournal([...reprise, ...creditBourse(get, set, rembourse, montant, source)]);
  return true;
}

/** La ligne `d` de la répartition donnée au héros `heroId` : un objet dont la version de Taille change avec son destinataire
 *  (`tailleALaNaissance`) règle l'écart de prix de sa ligne, par la même chaîne que le devis (`prixDeLigne`) ;
 *  `null` quand cet écart n'est pas payable. ADE II 12 l.106 ; CRB 087 l.56 ; #4091 */
function ligneReaffectee(get: Get, set: Set, d: LigneDeRepartition, heroId: string): LigneDeRepartition | null {
  if (!('item' in d) || !d.item.trappingId) return { ...d, heroId };
  const s = get();
  const cat = s.catalogue;
  const m = garanti(s.merchant, 'marchand', 'échoppe ouverte');
  const id = d.item.trappingId;
  const taille = tailleDeLArticle(id, membreParId(s, heroId), cat);
  if (taille === d.prix.taille) return { ...d, heroId };
  const contexte = contexteDAchat(s, m, cat);
  const prix = (version: SizeCategory | undefined) =>
    toBrass(prixDeLigne(m, id, contexte.ent, acheteurAuStatut(contexte, cat), d.prix.facteur, facteurDeLaTaille(id, version, cat), cat) ?? fromBrass(0));
  if (!reglerLEcartDeTaille(get, set, m, contexte, heroId, prix(taille) - prix(d.prix.taille), d.item.label)) return null;
  return { ...d, heroId, prix: { facteur: d.prix.facteur, ...(taille ? { taille } : {}) } };
}

/** Donne la ligne d'achat `uid` au héros `heroId` (`ligneReaffectee`) ; `false` quand l'écart de Taille est refusé. */
export function reaffecterLAchat(get: Get, set: Set, uid: string, heroId: string): boolean {
  const d = garanti(get().merchant?.pendingDistribution?.find((x) => x.uid === uid), uid, 'ligne de répartition');
  const nouvelle = ligneReaffectee(get, set, d, heroId);
  if (!nouvelle) return false;
  set((s) => ({ merchant: { ...s.merchant!, pendingDistribution: (s.merchant!.pendingDistribution ?? []).map((x) => (x.uid === uid ? nouvelle : x)) } }));
  return true;
}

/** Chaque achat payé que son destinataire ne reçoit pas (`refusDEquiperLHomme`) passe au premier qui le peut (`receveurDuLot`) ; faux quand un écart de
 *  Taille est refusé. MyEdO/game#7875 */
function remettreAQuiPeut(get: Get, set: Set): boolean {
  for (const d of get().merchant?.pendingDistribution ?? []) {
    const s = get();
    const destinataire = membreParId(s, d.heroId);
    if (!('item' in d) || !destinataire) continue;
    const m = garanti(s.merchant, 'marchand', 'échoppe ouverte'), lot = lotDeLAchat(d, m.offre);
    if (!refusDEquiperLHomme(s, destinataire, lot)) continue;
    const receveur = receveurDuLot(s, contexteDAchat(s, m, s.catalogue).receveurs, lot);
    if (receveur && receveur.id !== d.heroId && !reaffecterLAchat(get, set, d.uid, receveur.id)) return false;
  }
  return true;
}

/** Range chaque achat payé chez le héros que lui donne la répartition (`marchand.repartition`), sinon chez qui le peut (`remettreAQuiPeut`) : corps de la validation
 *  de l'échoppe (`fenetreValider('marchand')`), et du départ de l'échoppe, qui ne perd aucun achat payé. */
export function repartirLesAchats(get: Get, set: Set): boolean {
  const etat = get();
  const { merchant: m, catalogue: cat } = etat;
  const achats = m?.pendingDistribution;
  if (!m || !achats?.length) return true;
  const { party, cotisation } = contexteDAchat(etat, m, cat);
  const premier = party[0]?.id;
  if (cotisation !== undefined && !premier) {
    refuserGeste(get, set, { motif: 'repartitionSansMembre' });
    return false;
  }
  if (cotisation !== undefined && premier) {
    for (const d of achats) if (!party.some((h) => h.id === d.heroId) && !reaffecterLAchat(get, set, d.uid, premier)) return false;
  }
  if (!remettreAQuiPeut(get, set)) return false;
  const dist = garanti(get().merchant?.pendingDistribution, m.entityId, 'achats à répartir');
  const resoudre = trappingDuCatalogue(cat);
  const source = { libelle: t('mf.achat') };
  const receveur = (id: string) => garanti(membreParId(get(), id), id, 'receveur d’un achat');
  const parHeros: Record<string, ItemInstance[]> = {};
  for (const d of dist) {
    if ('item' in d) (parHeros[d.heroId] ??= []).push({ ...objetDuDestinataire(d.item, contexteDeNaissanceDObjet(receveur(d.heroId), cat), resoudre, cat), equipped: false });
  }
  const { patch, faits } = patchDeLaRemise(get(), parHeros, source, cat); // #204 : rangement par défaut
  set((s) => ({ ...patch, merchant: s.merchant && { ...s.merchant, pendingDistribution: null } }));
  const lecons: EntreeDuJournal[] = [];
  for (const d of dist) {
    if ('item' in d) continue;
    const { uid, appris } = livrerLUnite(get, set, d.unit, d.heroId, 'sequence');
    lecons.push(...appris);
    const heros = receveur(d.heroId);
    faits.push(entreeDeFait(heros, faitDePossession(heros, { possession: { id: uid, nom: libelleDeLaRepartition(d, cat) } }, 1), source));
  }
  get().ecrireAuJournal([...faits, ...lecons]);
  return true;
}

export function facteurDuBien(trapping: TrappingData | undefined, visite?: CotationDeLaVisite): number {
  return trapping?.aliment && visite ? facteurDuPrixDesAliments(visite.s, positionDuMarche(visite.s, visite.m.compagnie)) : 1;
}

export function refusDeLaCotationAlimentaire(trapping: TrappingData | undefined, prix: number, visite?: CotationDeLaVisite): RaisonDuRefus | null {
  return trapping?.aliment && prix > 0 && visite ? refusDuPrixDesAliments(visite.s, positionDuMarche(visite.s, visite.m.compagnie)) : null;
}

/**
 * Lustria 85 l.7, l.15-21 — le butin est coté au prix que paie le premier acheteur, pour ses lots (`lotsDeLObjet`).
 * Une estimation propre à l'instance prime sur cette cote.
 */
function valeurNette(item: ItemInstance, fiche: TrappingData | undefined, cat: Catalogue): Money | null {
  const propre = valeurDInstance(item, cat);
  if (propre) return toBrass(propre) > 0 ? propre : null;
  return fiche?.valeurDeRevente && fiche.price && typeof fiche.price === 'object' ? fromBrass(Math.round(toBrass(fiche.price) * lotsDeLObjet(item, fiche))) : null;
}

/** Le prix d'un objet du catalogue à sa qualité, telle que le groupe la connaît, et à sa version de Taille, pour ses lots
 *  (`lotsDeLObjet`), au facteur `facteur`, en sous de cuivre. */
const prixDeLObjetPorte = (porte: ItemInstance, fiche: TrappingData | undefined, facteur: number, cat: Catalogue): number => {
  const item = telQueSu(porte);
  if (!fiche) return 0;
  const facteurDesLots = facteur * lotsDeLObjet(item, fiche);
  const prix = prixDeLaFiche({ price: prixDeFicheDeLObjet(item, fiche, cat), qualities: item.qualities }, facteurDesLots * partRestante(item, cat) * facteurDePrixDeLObjet(item, cat), cat);
  return prix ? toBrass(prix) + Math.round(matieresEmployees(item, cat).reduce((n, m) => n + m.prix, 0) * facteurDesLots) : 0;
};

/** Ce que `item` paraît valoir à un acheteur sous l'état lu, en part de sa valeur (`ItemInstance.prixFeint`), sauf au
 *  marchand de la visite qui l'a reconnu. ISS 13 l.37-39 */
export const facteurFeint = (item: ItemInstance, { gameTime, merchant }: Pick<Jeu, 'gameTime' | 'merchant'>): number =>
  (item.prixFeint && (item.prixFeint.jusquA ?? Infinity) > gameTime && !(merchant && item.prixFeint.inspecte?.[merchant.entityId]) ? item.prixFeint.facteur : 1);

/** Ce que le receleur du héros `heroId` (`receleurDuHeros`) écoule de ses objets `objets`, dans leur ordre, à l'étal de la
 *  visite `m` : ce receleur et la valeur de chaque objet pris, par `uid`. Un objet passe s'il se vend au
 *  marché sans être coté d'avance (`valeurNette`) et si sa valeur tient dans le reste du mois ; aucun quand un Marchandage de
 *  vente rend déjà autant (`FACTEUR_DU_RECELEUR`) ou à l'étal d'une contrepartie. PUR. DSLF 066 l.31-35 ; DSLF 040 l.11 */
export function recelDuHeros(s: Jeu, m: MerchantState, heroId: string, objets: readonly ItemInstance[], resolveTrapping: TrappingResolver, cat: Catalogue): { receleur: Receleur; valeurs: ReadonlyMap<string, number> } | undefined {
  const { monde } = conditionCtxDe({ ...s, catalogue: cat }, m.compagnie);
  if (monde?.lieuEvalue === undefined || facteurDeVente(m, cat) >= FACTEUR_DU_RECELEUR || contrepartieDeLEtal(s, m)) return undefined;
  const trouve = receleurDuHeros({ ...s, catalogue: cat }, monde, heroId, monde.lieuEvalue);
  if (!trouve) return undefined;
  const valeurs = new Map<string, number>();
  let { reste } = trouve;
  for (const item of objets) {
    const fiche = ficheDObjetPorte(item, resolveTrapping);
    if (!fiche || valeurNette(item, fiche, cat) || sellRefusal(item, resolveTrapping, { s, m }, cat)) continue;
    const valeur = prixDeLObjetPorte(item, fiche, facteurDuBien(fiche, { s, m }) * facteurFeint(item, s), cat);
    if (valeur <= 0 || valeur > reste) continue;
    valeurs.set(item.uid, valeur);
    reste -= valeur;
  }
  return { receleur: trouve.receleur, valeurs };
}

/** Les objets du héros `heroId` au panier de vente de la visite `m`, dans leur ordre. */
export const objetsAuLot = (s: Jeu, m: MerchantState, heroId: string): ItemInstance[] =>
  (m.sellCart ?? []).flatMap((c) => (c.heroId === heroId ? membreParId(s, heroId)?.items?.find((i) => i.uid === c.uid) ?? [] : []));

/** Le receleur de son porteur écoulerait-il l'objet `item`, avec ce qu'il a déjà au panier de vente (`recelDuHeros`) ? */
function recele(s: Jeu, m: MerchantState, item: ItemInstance, resolveTrapping: TrappingResolver, cat: Catalogue): boolean {
  const heroId = porteurDeLObjet(s, item.uid);
  if (heroId === undefined) return false;
  const lot = objetsAuLot(s, m, heroId);
  return !!recelDuHeros(s, m, heroId, lot.some((i) => i.uid === item.uid) ? lot : [...lot, item], resolveTrapping, cat)?.valeurs.has(item.uid);
}

/** Le facteur du prix de vente de la visite `m` : son Marchandage de vente, ou la vente sans lui. LDB 59 l.54 */
const facteurDeVente = (m: MerchantState, cat: Catalogue): number => (m.bargainSell ? bargainSellFactor(m.bargainSell, cat) : facteurDeVenteSansMarchandage(cat));
/** Le facteur du prix de vente que donne un receleur : celui d'un Marchandage de vente gagné. DSLF 040 l.11 */
const FACTEUR_DU_RECELEUR = 1;

/** Gain de revente d'un objet, ses unités comprises (catalogue × qualité × resaleRate × facteur de Marchandage), à la valeur que l'acheteur lui voit (`facteurFeint`). SOURCE UNIQUE
 *  du prix de vente — partagée par `vendreLeLot` ET l'aperçu UI (pas de formule dupliquée).
 *  Facteur : la préférence de l'étal (`facteurDePreference`), puis `facteurDeVente`, ou celui du receleur de son porteur quand il l'écoule (`recele`) ; un objet à cours, à la
 *  part de son rang (`partDuCours`). */
export function sellGain(item: ItemInstance, m: MerchantState, resolveTrapping: TrappingResolver, s?: Jeu, cat: Catalogue = catalogueDuProcessus()): Money {
  const t = item.nomTu === undefined ? ficheDObjetPorte(item, resolveTrapping) : undefined;
  const facteurRegional = facteurDuBien(t, s && { s, m }) * (s ? facteurFeint(item, s) : 1) * facteurDePreference(s, m, t, cat);
  const sellFactor = s && recele(s, m, item, resolveTrapping, cat) ? FACTEUR_DU_RECELEUR : facteurDeVente(m, cat);
  // LDB 59 l.60
  const halve = (b: number) => priceAfterHalvings(b, m.sellHalvings?.[item.uid] ?? 0);
  // Objet PRÉ-VALUÉ (pièces de monstre récoltées, ZI Précieuses Entrailles) : sa valeur de marché est
  // déjà nette (rareté × dangerosité × Taille, à l'état de la pièce) → revendu en DIRECT, sans le taux de revente
  // catalogue. Le Marchandage de vente joue quand même (×1 sans Marchandage, ×plus si gagné).
  const valeur = valeurNette(item, t, cat);
  if (valeur) return fromBrass(halve(Math.round((toBrass(valeur) * (s ? partDuCours(s, m, t, item.uid, unitesDeLObjet(item), resolveTrapping) : 100)) / 100 * facteurRegional * (sellFactor / facteurDeVenteSansMarchandage(cat)))));
  return fromBrass(halve(prixDeLObjetPorte(item, t, facteurRegional * m.resaleRate * sellFactor, cat)));
}

/** Refus de VENTE d'une instance, avec sa RAISON (null = vendable). LDB 59 l.54 : « Vous vérifiez
 *  d'abord la Disponibilité pour un acheteur de la même façon que vous vérifiez un stock » — sans
 *  Disponibilité au catalogue, cette vérification n'a pas d'entrée et l'objet est hors commerce
 *  (`isTradable`) ; sans prix listé (`prixListeDeLObjet`), au catalogue ou hors de lui, il se refuse aussi (#4867). Se
 *  passe de Disponibilité l'objet PRÉ-VALUÉ (cote de la fiche ou `item.valeurDeMarche` : pièces de créature récoltées ZI, Carte marine
 *  MDG 80 l.27 « une carte qui peut être reproduite et vendue ») — elle porte sa propre valeur. Une pièce que son
 *  mécanisme retient ne se vend pas (`refusDOter`), ni l'équipement propre d'un franc-tireur
 *  (`ItemInstance.propreAuFranc`), ni un artefact que nul ne sait nommer (`ItemInstance.nomTu`), ni, à une visite, sa Bourse (`estIncessible`) ou le bien d'un homme de main (`refusDePrendreALHomme`). */
export function sellRefusal(item: ItemInstance, resolveTrapping: TrappingResolver, visite?: CotationDeLaVisite, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const retenu = refusDOter(item, cat);
  if (retenu) return retenu;
  const t = ficheDObjetPorte(item, resolveTrapping);
  const porteur = visite && effectifDeLaCompagnie(visite.s, visite.m.compagnie).find((h) => h.items?.some((i) => i.uid === item.uid));
  if (item.propreAuFranc || (porteur && estIncessible(porteur, item, cat))) return { motif: 'objetIncessible', objet: dataLabel(item.label) };
  const aLui = visite && porteur && refusDePrendreALHomme(visite.s, porteur, [item]);
  if (aLui) return aLui;
  if (item.nomTu !== undefined) return outOfTradeReason(item.label);
  if (visite && acheteurDeLEtal(visite.s, visite.m, cat)?.exclusif && facteurDePreference(visite.s, visite.m, t, cat) === 1) return { motif: 'preneurSansInteret', objet: dataLabel(itemLabel(item, cat)) };
  if (t && !valeurNette(item, t, cat) && !isTradable(t.availability)) return outOfTradeReason(t.label);
  const reconnue = visite && t && refusDeLaReplique(item, t, visite.m, cat);
  if (reconnue) return reconnue;
  const prix = prixListeDeLObjet(item, t, cat);
  if (prix <= 0) return { motif: 'sansPrix', objet: dataLabel(itemLabel(item, cat)) };
  return refusDeLaCotationAlimentaire(t, prix, visite);
}

/** La clé d'article (`IdDArticle`) d'un objet du catalogue porté, que le groupe y reconnaît (`modeleSu`) : son objet et sa
 *  spécialisation (`refKey`). */
export function articleDeLObjet(i: ItemInstance): IdDArticle | undefined {
  const id = modeleSu(i);
  return id === undefined ? undefined : refKey(id, i.spec);
}

/** Le héros qui porte l'objet `uid` (`porteurDeLObjet`), lu à sa place (`membreParId`, MyEdO/game#5251), et cet objet ;
 *  `undefined` hors des héros. */
export function objetDUnMembre(s: Jeu, uid: string): { heros: Combatant; item: ItemInstance } | undefined {
  const id = porteurDeLObjet(s, uid);
  const heros = id !== undefined && placeDuHeros(s, id) ? membreParId(s, id) : undefined;
  const item = heros?.items?.find((i) => i.uid === uid);
  return heros && item ? { heros, item } : undefined;
}

/** Retire de leurs porteurs les instances vendues `vendues` (`retirerLesUnites`), dit dans `a`, sous `source`, le fait de
 *  possession de chaque vendeur, et rend le patch qui écrit leurs objets (`ecrireLesPorteurs`). */
export function removeSold(s: Jeu, vendues: readonly LigneDeVente[], a: Applique, source: SourceDuFait, cat: Catalogue): ReturnType<typeof ecrireLesPorteurs> {
  return ecrireLesPorteurs(s, tableTotale([...new Set(vendues.map((l) => l.hero.id))], (id) => {
    const vendeur: Combatant = structuredClone(garanti(membreParId(s, id), id, 'vendeur'));
    retirerLesUnites(vendeur, Object.fromEntries(vendues.filter((l) => l.hero.id === id).map((l) => [l.it.uid, unitesDeLObjet(l.it)])), a, source, cat);
    return () => structuredClone(vendeur.items ?? []);
  }), cat);
}

/** Les unités de la compagnie de la visite `m` que son étal reprend (`unitesAVendre`), au marché conclu (`facteurDeVente`). PUR. */
export const unitesDeLEtal = (s: Jeu, m: MerchantState, cat: Catalogue): UniteAVendre[] => unitesAVendre(s, m, effectifDeLaCompagnie(s, m.compagnie), facteurDeVente(m, cat), cat);

/** Une instance du panier de vente chez son porteur, avec son gain (`sellGain`) et son refus (`sellRefusal`). */
export interface LigneDeVente { hero: Combatant; it: ItemInstance; gain: Money; refus: RaisonDuRefus | null }

/** Devis du panier de VENTE — SOURCE UNIQUE du total crédité par `vendreLeLot` et affiché par l'écran ;
 *  `total` ne compte que les lignes sans refus, `refus` dit qu'aucune ne se vend, ou que la contrepartie de l'étal
 *  (`contrepartieDeLEtal`) ne paie pas ce total de la cotisation qu'elle débite (`refusDuMontant`). MyEdO/game#7016 */
export function devisDeVente(
  m: MerchantState, s: Jeu, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus(),
): { lignes: LigneDeVente[]; unites: UniteAVendre[]; total: Money; refus: RaisonDuRefus | null } {
  const lignes = (m.sellCart ?? []).flatMap((c): LigneDeVente[] => {
    const hero = membreParId(s, c.heroId);
    const it = hero?.items?.find((i) => i.uid === c.uid);
    return hero && it ? [{ hero, it, gain: sellGain(it, m, resolveTrapping, s, cat), refus: sellRefusal(it, resolveTrapping, { s, m }, cat) }] : [];
  });
  const unites = unitesDeLEtal(s, m, cat).filter((u) => m.sellCart?.some((c) => c.uid === u.bien.uid));
  const total = [...lignes, ...unites].reduce((acc, l) => (l.refus ? acc : moneyAdd(acc, l.gain)), fromBrass(0));
  const contrepartie = contrepartieDeLEtal(s, m);
  return {
    lignes,
    unites,
    total,
    refus: [...lignes, ...unites].some((l) => !l.refus)
      ? (contrepartie ? null : refusDeLaCaisse(m, total)) ?? refusDeLaContrepartie(contrepartie, total, !!contrepartie && refusDuMontant(s, total, cotisationDeLaCompagnie(s, contrepartie.compagnie.id)) !== null)
      : (lignes.find((l) => sellRefusal(l.it, resolveTrapping, undefined, cat) === null) ?? unites[0])?.refus ?? { motif: 'rienAVendre' },
  };
}
