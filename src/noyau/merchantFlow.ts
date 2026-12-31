/**
 * Actions MARCHAND (#2, LDB 59/60) — module à part du store, même patron
 * `(get, set)` que combat/ : ouverture/réassort, panier, achat/vente/réparation, Marchandage
 * (Test opposé), Évaluation.
 */
import { passifsPosesSur } from '../engine/suspension';
import { objetsAuMonde } from '../engine/capabilities';
import { nomDe } from '../engine/nom';
import type { Jeu } from './etat';
import { Combatant, DIFFICULTE_PAR_DEFAUT, ItemInstance, type Difficulty, type TestIds } from '../engine/types';
import { essaiPour } from '../engine/items/charge';
import { contexteDeNaissanceDObjet, trappingDuCatalogue, ficheDObjetPorte, objetDuDestinataire } from '../engine/items/naissance';
import { itemFromTrappingRef, prixDeFicheDeLObjet, objetTenu, objetDuTrapping, kindOf, unitesDuLot } from '../engine/items/gabarit';
import { detecterLObjet, exclureLaMagie, jaugerLObjet, modeleSu, porteUneAura, resteAApprendre, telQueSu } from '../engine/items/connaissance';
import { avecObjet } from '../engine/items/reception';
import {
  lotsDeLObjet,
  objetsPris,
  prisesDesObjets,
  prixListeDeLObjet,
  partRestante,
  retirerLesUnites,
  unitesDeLObjet,
  unitesDuTrapping,
} from '../engine/items/inventaire';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { refusDOter } from '../engine/items/mecanisme';
import { itemLabel } from '../engine/items/don';
import { groupesDe } from '../engine/groups';
import { effetActif, finDEffet, removeActiveEffects } from '../engine/conditions';
import { EFFET_DU_RABAIS_D_INTERMEDE } from '../engine/effetsActifs';
import { cleDuTravail, degatsSubis, isRepairable, itemRepairCostBrass, remettreEnEtat } from '../engine/repair';
import { facteurDePrixALaNaissance, facteurDePrixDeLObjet, tailleALaNaissance, versionDeLObjet, versionnable, type SizeCategory } from '../engine/size';
import { isHeld } from '../engine/weaponLoad';
import {
  bargainBuyFactor, bargainSellFactor, FACTEUR_DE_VENTE_SANS_MARCHANDAGE, issueDuMarchandage, variationDuMarchandage, variationDuNegoce, type BargainOutcome, type TermesDuNegoce,
} from '../engine/bargain';
import { estJete } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import {
  entreeDeFait,
  faitDArgent,
  faitDeConnaissance,
  faitDObjet,
  faitDePossession,
  faitDePrix,
  objetPossede,
  quiSApprennent,
  type Applique,
  type ConnaissanceDObjet,
  type ObjetPossede,
  type ObjetTenu,
} from '../engine/faits';
import { matieresEmployees, prixDeLaFiche, saitForger, shiftAvailability } from '../engine/qualities/craftEconomy';
import type { RuleValue } from '../engine/policy';
import type { SceneEntity } from './monde/scene';
import { modificateursSociauxPsy, peutTenter, refusPersonneNePeutTenter } from '../engine/skills';
import { testDeRegle } from '../engine/reglesChiffrees';
import { sourceCombattant } from '../engine/psychology';
import { accueilDuGroupe, refusDInteragir, sansLesHais } from './accueil';
import { ficheDuPnjDeScene, vendeurAuPreset } from './monde/sceneNpc';
import { hasBargainBonus } from '../engine/combatFeatures/dispatch';
import { appraiseEstimate } from '../engine/appraisal';
import { hasTalent } from '../engine/magic';
import { enfreint } from './infraction';
import {
  rollStock,
  fullStock,
  availabilitySearchBonus,
  baseDuStock,
  barterRatio,
  disponibiliteDecalee,
  priceAfterHalvings,
  isTradable,
  estDisponibiliteTestee,
  outOfTradeReason,
  quantiteEnStock,
  disponibiliteEnSaison,
  type EchecDeDisponibilite,
  type LancerDuStock,
  type CatalogItem,
  type StockLine,
} from '../engine/disponibilite';
import { BANDAGES } from '../engine/healing';
import { currentSeason } from '../engine/travelStages';
import { difficultySchema } from '../data/schemas/grammaire/valeurs/difficulte';
import { type Settlement } from '../data/schemas/grammaire/valeurs/enums';
import type { ActiveEffect, Availability } from '../engine/types';
import { effetAgit, effetsAgissants } from '../engine/suspension';
import { touchActors } from './combatOrParty';
import { t, t as msg } from '../i18n';
 // `msg` : alias local — `t` est aussi le nom d'un trapping résolu dans ce flux
import { bourseOf } from '../engine/bourse';
import { valeurDInstance } from '../engine/harvest';
import { add as moneyAdd, fromBrass, toBrass, type Money } from '../engine/money';
import {
  payWithAllocation,
  payFromGroup,
  membresDeLaCotisation,
  partsDuGain,
  porteursDeLaCotisation,
  cotisationDeLaCompagnie,
  soloPayer,
  faitsDuMouvement,
  creditBourse,
  encaisserLePaiement,
  partagerLeGain,
  tresorierDeLaCompagnie,
  payerUnHerosDeLaCompagnie,
  refusDeBourse,
  refusDesPorteurs,
  refusDuMontant,
  conditionCtxDe,
  type Cotisation,
} from './bourseFlow';
import { receveurDuLot, refusDEquiperLHomme, refusDePrendreALHomme, sansRaison, tientSaBourse, type LotAPrendre } from './lieutenants';
import { changerLeCoffre, direLeCoffre, refusDeTirerDuCoffre } from './coffre';
import { piloteIAAgit } from './netOwnership';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import { combatStakeRef, derivedStake, stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { idDObjet, trappingsEnVente } from '../data/schemas/catalogue/objets';
import { parseRefKey, refKey } from '../engine/careerSlots';
import { catalogEntryOf, cleDeLUnite, clesDeLObjet, unitIdsOfKind, type UniteVendue } from '../engine/articles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { TrappingData } from '../data/schemas/trappings.types';
import type { QualityRef } from '../data/schemas/grammaire/reference';
import type { MerchantArchetypeDef } from '../data/schemas/merchants.types';
import { oppositionDeLEtape, startCascade } from './cascade';
import {
  choiceStep,
  composeRollLabel,
  dieStep,
  idDansLaSequence,
  monoStep,
  openPartyTest,
  ouvrirLEtape,
  participantsDuJet,
  stepDetail,
  testeurPrevu,
  worldStep,
} from './rollSeam';
import { acheteurDeLEtal, entiteDuMarchand, facteurDePreference } from './preneurDeLEtal';
import type { BuiltCascadeStep } from './stepBrand';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { designeGaranti } from './ligneDeJet';
import { tenuParUnHumain } from './sieges';
import { ecrireActeur, porteurParId } from './monde/combatants';
import { articleACommander, composantsACommander, orderBlockOf } from '../engine/activities';
import { prixDeLaCommande } from './verdictsDInterlude/inventions';
import { tenirSiMieux } from './affairesDesMorts';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import type { CascadeRoll, CascadeStep } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/etape';
import type { ContrepartieDeMarchandage, OpposantDeMarchandage } from './pendings/test';
import type { LootGear } from './pendings/butin';
import { ligneApprise, objetsDeLaLigne } from './effets/butin';
import { etapeDeMarchandage, jetDeLOpposant, marchandeurDuGroupe, oppositionDuMarchand, oppositionEnvers, VAINQUEUR_DU_GROUPE } from './negoceDeCargaison';
import { ecrireLeGrimoire, jetsDeLIdentite } from '../engine/grimoire';
import { desDuMJMontres, ouvrirLeLot, tirerALaGraine, type ContextesDeLot, type EtatDeLEtal, type RenduDuLot, type TirerAuLot } from './etalLotFlow';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { paysDuLieu } from './paysDuLieu';
import {
  cleDeBillet,
  colonneDeDisponibiliteDuMarchand,
  lieuDeLaScene,
  lieuDuGroupe,
  placeServiceMerchantId,
  regionDe,
  auNouveauMonde,
  ouSeTient,
  tailleDuLieu,
  type MapPlace,
  type Region,
} from './worldMap';
import { echoppesAchetables, echoppesDuLieu, refusDeLOffreDuService, refusDuService, type Echoppe, type EchoppeAchetable } from './lieuFlow';
import { coutDesMateriaux, facteurDuPrixDesAliments, modificateursDuMarche, refusDuPrixDesAliments, type EtatDuMarche } from './opsDIntermede';
import { traitsDeDressage } from '../engine/possession';
import { cederLesUnites, livrerLUnite, refusDeLUniteAuLieu, unitesAVendre, type UniteAVendre } from './commerceDesUnites';
import { refuserGeste } from './refusVisible';
import { fenetreDuJeu } from './combatAuto';

import type { Get, PatchDeFlux, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import type { CorpsDesChoix } from './choixDesFenetres';
import type {
  IdDArticle,
  IdDArticleAAcheter,
  IdDeCompagnie,
  IdDeHeros,
  IdDeLigneDeButin,
  IdDeLigneDeRepartition,
  IdDeMembre,
  IdDeTravail,
  IdDObjet,
} from './designations';
import type { SelectionDuJeu } from './monde/planDuNiveau';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { refusDInventaire, refuseSi } from './verrousDeFiche';
import { partDuCours, ventesAvec } from './coursDesBiens';
import { acheteurDe, auStatutDe, avecLAchatDuJour, difficulteAuDessusDuStatut, refusAuDessusDuStatut } from './tenirLesComptes';
import { ecrireLesPorteurs, ecrireLExemplaire, exemplairesDuHeros, mettreAPart, patchDuTransfert, porteurDeLObjet, refusDuHerosPorteur } from './monde/carrier';
import {
  avecLaPosition,
  compagnieDeLaPlace,
  avecLaCompagnie,
  compagnieParId,
  compagnieQuiTientLeNoeud,
  designeLaCompagnie,
  effectifDeLaCompagnie,
  membreParId,
  membresDebout,
  placeDuHeros,
} from './compagnies';
import { noeudsDuLieu, tenantDe } from '../engine/factions';
import { estIncessible, francTireur, semaineCourante } from '../engine/gages';
import { noterLeRecel, receleurDuHeros, type Receleur } from './adhesions';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import { subirLEnergieEtrangere } from './combat/contrecoupDuSort';
import {
  campDuJet,
  entreeDeCompte,
  entreeDeGeste,
  entreeDeRefus,
  type Designe,
  type EntreeDuJournal,
  type RaisonDuRefus,
  type SourceDuFait,
} from '../engine/journal';

/** Une ligne du stock : la clé de son article (`IdDArticle`) et sa quantité. */
type LigneDeStock = { id: IdDArticle; qty: number };

/** Ce qu'un marchand change à la fiche des objets qu'il vend. HEPG 09 l.5, l.103-120 */
export type OffreDuMarchand = Pick<NonNullable<SceneEntity['merchant']>, 'qualitesMinimales' | 'tarifs'>;

/** Les conditions de vente en vigueur : la surcharge de l'entité `ent`, sinon l'archétype `arch`. */
const offreDuMarchand = (ent: SceneEntity | undefined, arch: MerchantArchetypeDef): OffreDuMarchand => ({
  qualitesMinimales: structuredClone(ent?.merchant?.qualitesMinimales ?? arch.qualitesMinimales),
  tarifs: structuredClone(ent?.merchant?.tarifs ?? arch.tarifs),
});

/** Les qualités que l'objet `t` prend de l'offre `offre` : celles qu'il ne porte pas. HEPG 09 l.5 */
const qualitesDeLOffre = (t: TrappingData | undefined, offre: OffreDuMarchand | undefined, cat: Catalogue): QualityRef[] => {
  const q = offre?.qualitesMinimales;
  if (!t || !q || t.service) return [];
  if (q.saufCategories?.includes(t.categorie) || q.saufSubTypes?.some((id) => id === t.subType?.id) || q.saufObjets?.some((id) => id === t.id)) return [];
  return q.qualities.flatMap((m) => {
    const id = entreeDe('qualities', m.id, cat)?.id;
    return id === undefined || t.qualities?.some((x) => x.id === id) ? [] : [{ ...m, id }];
  });
};

/** La fiche ou l'entrée de catalogue `f` de l'article `cle` sous l'offre `offre` : son tarif propre et ses qualités
 *  minimales. HEPG 09 l.5, l.103-120 */
export function sousLOffre<F extends { price: Partial<Money> | 'ND' | null; availability: Availability | 'ND' | null; qualities?: QualityRef[] }>(
  cle: IdDArticle, f: F, offre: OffreDuMarchand | undefined, cat: Catalogue,
): F {
  if (!offre) return f;
  const { id } = parseRefKey(cle);
  const tarif = offre.tarifs?.find((x) => x.objet.id === id);
  const qualites = qualitesDeLOffre(ficheDeLArticle(id, cat), offre, cat);
  return { ...f, ...(tarif ? { price: tarif.price, availability: tarif.availability } : {}), ...(qualites.length ? { qualities: [...(f.qualities ?? []), ...qualites] } : {}) };
}

/** Ce que la réserve de la bande donne pour l'article `cle` sous l'offre `offre` (`tarifSchema.coffre`) ; `undefined` : rien. MyEdO/game#5215 */
export interface PrixAuCoffre { objet: { id: Id<'trapping'> }; count: number }
export const prixAuCoffre = (cle: IdDArticle, offre: OffreDuMarchand | undefined): PrixAuCoffre | undefined =>
  offre?.tarifs?.find((x) => x.objet.id === parseRefKey(cle).id)?.coffre as PrixAuCoffre | undefined;

/** Une ligne du panier : ses unités, les destinataires `pour` des premières, et `commande` : elle se fabrique au lieu de se prendre à l'étal. */
export interface ArticleDuPanier { id: IdDArticle; qty: number; pour?: IdDeMembre[]; commande?: true }

/** Boutique OUVERTE (état de la visite en cours). Le stock persistant vit dans `merchantStocks`. */
export interface MerchantState {
  entityId: string;
  /** La compagnie qui visite l'échoppe, posée par l'ouverture : ses porteurs paient, reçoivent et cotisent
   *  (`porteursDeLaVisite`). MyEdO/game#5214 */
  compagnie: IdDeCompagnie;
  archetype: string;
  settlement: Settlement;
  resaleRate: number;
  buyMarkup?: number;
  /** Les conditions de vente du marchand, de son archétype ou de sa surcharge de scène. HEPG 09 l.5, l.103-120 */
  offre?: OffreDuMarchand;
  /** Bande d'ambiance de l'écran (id du registre des fonds de l'hôte) — provient de la donnée du service
   *  de lieu qui ouvre la visite (`lieux-services.json`, ex. `forge` pour le forgeron, #369) ; absente
   *  pour un marchand de scène sans décor seedé. Rendue dans le slot `backdrop` du `ScreenShell`. */
  backdrop?: string;
  /** Le héros dont la bourse paie le panier (`marchand.payeur`) ; absent : la cotisation du groupe (`payFromGroup`). */
  payeur?: IdDeMembre;
  /** Sélection dans cette visite. Le droit au rabais reste l'effet du bénéficiaire. CRB 047 l.41 */
  selectionRabais?: { beneficiaireId: IdDeMembre; articleId?: IdDArticle };
  /** Stock & panier keyés par la clé d'article (`IdDArticle`) — le libellé est résolu à l'affichage. */
  stock: LigneDeStock[];
  bargainBuy?: BargainOutcome | null;
  bargainSell?: BargainOutcome | null;
  /** Botch (« rater de beaucoup », LDB 59 l.43) : le marchand se méfie — plus de marchandage cette visite. */
  soured?: boolean;
  /** Pour qui se prend le prochain article (`marchand.destinataire`) ; absent : la répartition le dira. MyEdO/game#7875 */
  destinataire?: IdDeMembre;
  cart: ArticleDuPanier[];
  /** Panier de VENTE (#22b) : instances d'objets sélectionnées chez leur porteur, vendues d'un coup
   *  (`vendreLeLot`) — parité avec le panier d'achat. Une instance est unique (pas de quantité). */
  sellCart?: { uid: string; heroId: string }[];
  /** « Baisse des prix » (LDB 59 l.60) : par instance vendue, nombre de fois où le vendeur divise son
   *  prix par deux pour trouver un acheteur (chaque division monte la Disponibilité d'un cran). */
  sellHalvings?: Record<string, number>;
  /** Répartition post-achat (#760) : objet de sac (`item`) OU unité achetable (`unit`) —
   *  discrimination par la présence du champ, jamais un `kind` redondant. */
  pendingDistribution?: LigneDeRepartition[] | null;
  bargainLocked: boolean;
  bargainPaid?: boolean;
  bargainSellUsed?: boolean;
  /** Le Troc en composition (LDB 59 l.64-76), conclu par le choix `marchand.troquer`. */
  troc?: BrouillonDeTroc | null;
}

/** Le côté d'un marché négocié : l'achat ou la vente (LDB 59 l.43). */
export type ModeDeMarche = 'achat' | 'vente';
export const MODES_DE_MARCHE = ['achat', 'vente'] as const satisfies readonly ModeDeMarche[];

/** Le Troc vide : rien de cédé, rien de reçu. */
export const BROUILLON_DE_TROC_VIDE: BrouillonDeTroc = Object.freeze({ cede: null, recu: null, quantite: 1 });

/** Un Troc en composition : le bien cédé (son porteur et sa clé d'article, `IdDArticle`), l'article acquis et sa quantité. */
export interface BrouillonDeTroc {
  cede: { heroId: IdDeMembre; article: IdDArticle } | null;
  recu: IdDArticle | null;
  quantite: number;
}

/** Ce qu'un objet acheté a payé : le facteur de sa ligne hors Taille (facteur régional, rabais d'intermède) et la Taille
 *  de la version payée (`tailleALaNaissance` de son destinataire). ADE II 12 l.106 ; CRB 087 l.56 ; #4091 */
export interface PrixPaye { facteur: number; taille?: SizeCategory }

/** Une ligne de la répartition des achats payés, désignée par son `uid` : un objet né sans propriétaire, fait à la Taille
 *  et au Domaine de qui le reçoit à la remise (`objetDuDestinataire`), ou une unité. */
export type LigneDeRepartition = { uid: IdDeLigneDeRepartition; heroId: IdDeHeros } & ({ item: ItemInstance; prix: PrixPaye } | { unit: UniteVendue });

/** Le lot que juge la remise de l'achat `d` (`refusDEquiperLHomme`) sous l'offre `offre` : la réserve de la bande l'a payé, ou non. MyEdO/game#5215 */
export const lotDeLAchat = ({ item }: { item: ItemInstance }, offre: OffreDuMarchand | undefined): LotAPrendre =>
  [{ kind: item.kind, ...(item.trappingId !== undefined && prixAuCoffre(item.trappingId, offre) ? { duCoffre: true as const } : {}) }];

/** Le nom d'une ligne de la répartition : son objet, ou l'unité de son catalogue. */
export const libelleDeLaRepartition = (d: LigneDeRepartition, cat: Catalogue = catalogueDuProcessus()): string => ('item' in d ? d.item.label : garanti(catalogEntryOf(cleDeLUnite(d.unit), cat), d.unit.id, 'unité répartie').label);

/** Stock PERSISTANT par marchand (la déplétion survit aux visites ; réassort par l'horloge, #T3). */
interface StockPersiste {
  stock: LigneDeStock[];
  rolledAt: number;
  echecs?: EchecDeDisponibilite[];
  bargainLocked?: boolean;
  /** Le jugement porté sur chaque bête du rayon : son dressage reconnu, ou le jour du Test manqué. AA 68 l.5 */
  dressages?: Partial<Record<IdDArticle, 'reconnu' | number>>;
  /** La semaine de la dernière recherche active (`marchand.chercher`). MyEdO/game#7875 */
  rechercheLe?: number;
  /** Ce que cette recherche a mis en rayon et qui n'y était pas. MyEdO/game#7875 */
  arrivages?: IdDArticle[];
}

export type MerchantStocks = Record<string, StockPersiste>;

/** Prix listé d'un objet en sous de cuivre (`prixDeLaFiche` au facteur 1) — la référence du seuil « Tenir les comptes »
 *  ET du Troc (avant majoration/Marchandage). 0 si prix non chiffré. */
const listedBrassOf = (t: Parameters<typeof prixDeLaFiche>[0], cat: Catalogue): number => {
  const prix = prixDeLaFiche(t, 1, cat);
  return prix ? toBrass(prix) : 0;
};

/** Prix listé en sous de cuivre du bien de fiche `t` à la spécialisation `spec`, au prix qu'elle lui fixe
 *  (`prixDeFicheDeLObjet`). CRB 097 l.15-17 */
const prixListeDuBien = (t: TrappingData, spec: string | undefined, cat: Catalogue): number =>
  listedBrassOf({ price: prixDeFicheDeLObjet({ spec }, t, cat), qualities: t.qualities }, cat);

/** La fiche d'objet de l'article `cle` (`IdDArticle`), `undefined` pour une unité. */
export const ficheDeLArticle = (cle: IdDArticle, cat: Catalogue): TrappingData | undefined => entreeDe('trappings', parseRefKey(cle).id, cat);

/** L'article `cle` se vend-il « magique, non identifié » sous l'offre `offre`. ADE II 21 l.43-52 */
export const venduNonIdentifie = (cle: IdDArticle, offre: OffreDuMarchand | undefined): boolean =>
  !!offre?.tarifs?.some((x) => x.objet.id === parseRefKey(cle).id && x.nonIdentifie);

/** L'objet que fait naître l'achat de l'article `cle` (`IdDArticle`) : son objet du catalogue à sa spécialisation, au prix
 *  qu'elle lui fixe (`itemFromTrappingRef`). CRB 097 l.15-17 */
export function objetDeLArticle(cle: IdDArticle, idNeuf: Parameters<typeof itemFromTrappingRef>[1], contexte: Parameters<typeof itemFromTrappingRef>[3], offre: OffreDuMarchand | undefined, cat: Catalogue): ItemInstance | null {
  const { id, spec } = parseRefKey(cle);
  const objet = idDObjet(id, cat);
  const qualities = qualitesDeLOffre(ficheDeLArticle(id, cat), offre, cat);
  const item = objet ? itemFromTrappingRef({ id: objet, ...(spec ? { spec } : {}), ...(qualities.length ? { qualities } : {}) }, idNeuf, undefined, contexte, cat) : null;
  return item && venduNonIdentifie(cle, offre) ? { ...item, identified: false, magicKnown: true } : item;
}

// LDB 59 l.7-11 ; LDB 60 l.34-38
function marketRule(ent: SceneEntity | undefined, key: 'guild' | 'marketMode' | 'tenirComptes', cat: Catalogue): RuleValue {
  const override = ent?.merchant?.[key];
  if (override !== undefined) return override;
  const ruleId = key === 'guild' ? 'marche-guildes' : key === 'marketMode' ? 'marche-mode' : 'marche-tenir-comptes';
  return regle(ruleId, cat);
}

/** Le marché de `ent` se passe-t-il de Marchandage ? LDB 59 l.7 */
function sansMarchandage(ent: SceneEntity | undefined, cat: Catalogue): boolean {
  const mode = marketRule(ent, 'marketMode', cat);
  return mode === 'sans-marchandage' || mode === 'simplifie';
}

/** CRB 047 l.41 */
interface RabaisDIntermede {
  beneficiaireId: IdDeMembre;
  articleId: IdDArticle;
}

/** Ce que juge un verdict d'achat : le marchand, le groupe, la bourse et son payeur (`null` : la cotisation),
 *  ainsi que les conditions de cet achat. CRB 046 l.57, l.89 ; CRB 047 l.41 */
export interface ContexteDAchat {
  ent: SceneEntity | undefined;
  party: Combatant[];
  /** Ceux de `party` dont la bourse paie (`porteursDeLaCotisation`). */
  porteurs: Combatant[];
  /** Qui reçoit les achats : qui cotise, et sous un tour de campagne tout l'effectif de la compagnie du groupe, qui se tient au même lieu. MyEdO/game#5602 */
  receveurs: Combatant[];
  payeur: Combatant | null;
  /** Qui cotise à la visite (`cotisationDeLaCompagnie`). */
  cotisation: Cotisation | undefined;
  /** La compagnie qui visite : sa réserve paie ce qui se vend contre elle (`tarifSchema.coffre`). MyEdO/game#5215 */
  visiteuse: ReturnType<typeof compagnieParId>;
  /** Ce qui empêche de remettre à `h` ce que l'argent paie (`refusDEquiperLHomme`). MyEdO/game#7875 */
  refusDeRemettre: (h: Combatant) => RaisonDuRefus | null;
  /** Facteur de prix en vigueur pour cet article. */
  facteurRegional?: (articleId: string) => number;
  refusAliments?: RaisonDuRefus;
  /** La compagnie qui tient l'étal en contrepartie et son receveur (`contrepartieDeLEtal`) ; absente : un marchand de
   *  scène. MyEdO/game#7016 */
  contrepartie?: NonNullable<ReturnType<typeof contrepartieDeLEtal>>;
  /** Bénéficiaire et article choisis pour le rabais. */
  rabaisDIntermede?: RabaisDIntermede;
}

/** Titulaires, parmi les porteurs de la visite `m` (`porteursDeLaVisite`), d'un rabais utilisable à ce stade de
 *  l'intermède. CRB 044 l.23 ; CRB 047 l.41 ; MyEdO/game#5214 */
export function titulairesDuRabaisDIntermede(s: Jeu, m: MerchantState): Combatant[] {
  if (s.interlude?.phase !== 'achats') return [];
  return porteursDeLaVisite(s, m).filter((h) => !h.dead && effetActif(h, EFFET_DU_RABAIS_D_INTERMEDE));
}

/** Retire le droit des héros qui viennent de l'employer ou de quitter la période des achats ; ce que dit le retrait va
 *  dans `recueil`. */
export function sansRabaisDIntermede(s: Jeu, ids: readonly string[], recueil: Applique, cat: Catalogue = catalogueDuProcessus()): PatchDeFlux {
  if (!ids.length) return {};
  return ecrireActeur(s, ids, (h) => {
    const heros = structuredClone(h);
    const portes: Applique = [];
    const echus = removeActiveEffects(heros, (e) => e.effectId === EFFET_DU_RABAIS_D_INTERMEDE, portes, cat);
    recueil.push(...echus.map((e) => finDEffet(heros, e)), ...portes);
    return heros;
  });
}

function beneficiaireDuRabais(s: Jeu, m: MerchantState): Combatant | undefined {
  return m.selectionRabais && titulairesDuRabaisDIntermede(s, m).find((h) => h.id === m.selectionRabais?.beneficiaireId);
}

/** Les porteurs de la visite `m` : les membres de la cotisation de sa compagnie (`cotisationDeLaCompagnie`), à la portée du
 *  marchand. Le lecteur des acteurs de l'étal pendant la visite ; ses objets (vente, Troc, réparation) se lisent sur
 *  l'effectif de la compagnie (`effectifDeLaCompagnie`). MyEdO/game#5214 */
export function porteursDeLaVisite(s: Jeu, m: MerchantState): Combatant[] {
  return membresDeLaCotisation(s, cotisationDeLaCompagnie(s, m.compagnie, entiteDuMarchand(s, m)?.merchant?.portee));
}

/** La position du marché de l'étal que visite la compagnie `compagnie` : la région où elle se tient (`ouSeTient`,
 *  `regionDe`). MyEdO/game#5214 ; MyEdO/game#5490 */
const positionDuMarche = (s: Jeu, compagnie: IdDeCompagnie) => ({ region: regionDe(s.worldMap, ouSeTient(s, compagnie)), lieu: lieuDuGroupe(s, compagnie)?.id });

/** Une visite de l'étal lue par la cotation d'un bien : l'état et la visite `m`. */
interface CotationDeLaVisite { s: Jeu; m: MerchantState }

/** Le facteur des prix d'achat au marché de la région `region` : la majoration de la règle `nouveau-monde-prix` au Nouveau
 *  Monde (`auNouveauMonde`), 1 ailleurs. Lustria 88 l.9 */
function facteurDuNouveauMonde(s: Jeu, region: Region | undefined, cat: Catalogue): number {
  return auNouveauMonde(s.worldMap, region) ? 1 + regle('nouveau-monde-prix', cat) / 100 : 1;
}

export function contexteDAchat(s: Jeu, m: MerchantState, cat: Catalogue = catalogueDuProcessus()): ContexteDAchat {
  const ent = entiteDuMarchand(s, m);
  const cotisation = cotisationDeLaCompagnie(s, m.compagnie, ent?.merchant?.portee);
  const party = membresDeLaCotisation(s, cotisation);
  const payeur = m.payeur === undefined ? null : garanti(membreParId(s, m.payeur), m.payeur, 'payeur du panier');
  const beneficiaire = beneficiaireDuRabais(s, m);
  const articleId = m.selectionRabais?.articleId;
  const position = positionDuMarche(s, m.compagnie);
  const facteurAliments = facteurDuPrixDesAliments(s, position);
  const lieu = ouSeTient(s, m.compagnie);
  const facteurDuMonde = facteurDuNouveauMonde(s, position.region, cat) * (1 + (lieu && 'lieu' in lieu ? paysDuLieu(s, lieu.lieu).price : 0) / 100);
  const refusAliments = refusDuPrixDesAliments(s, position);
  const contrepartie = contrepartieDeLEtal(s, m);
  return {
    ent, party, porteurs: porteursDeLaCotisation(s, cotisation), payeur, cotisation, visiteuse: compagnieParId(s, m.compagnie), refusDeRemettre: (h) => refusDEquiperLHomme(s, h),
    receveurs: cotisation === undefined && s.tourDeCampagne ? effectifDeLaCompagnie(s, m.compagnie) : party,
    ...(facteurAliments === 1 && facteurDuMonde === 1 ? {} : { facteurRegional: (id: string) => facteurDuMonde * (ficheDeLArticle(id, cat)?.aliment ? facteurAliments : 1) }),
    ...(refusAliments ? { refusAliments } : {}),
    ...(contrepartie ? { contrepartie } : {}),
    ...(beneficiaire && articleId ? { rabaisDIntermede: { beneficiaireId: beneficiaire.id, articleId } } : {}),
  };
}

/** Les membres de la visite `m` à qui peut aller ce que paie l'argent : ceux qui ne s'équipent pas seuls (`refusDEquiperLHomme`), hors qui est sans raison
 *  (`sansRaison`). MyEdO/game#7875 ; MyEdO/game#5215 */
export const destinatairesPayes = (s: Jeu, m: MerchantState, cat: Catalogue): Combatant[] => receveursEnVie(s, m, cat).filter((h) => !refusDEquiperLHomme(s, h));
const receveursEnVie = (s: Jeu, m: MerchantState, cat: Catalogue): Combatant[] => contexteDAchat(s, m, cat).receveurs.filter((h) => !h.dead && !sansRaison(h, cat));

/** Les membres qu'un achat au marchand `m` peut nommer d'avance (`marchand.destinataire`) : tous pour ce que paie la réserve de la bande (`prixAuCoffre`), l'article
 *  `article` ou, sans lui, un de l'étal ; sinon ceux de l'argent (`destinatairesPayes`). MyEdO/game#7875 ; MyEdO/game#5215 */
export const destinatairesDesAchats = (s: Jeu, m: MerchantState, cat: Catalogue, article?: IdDArticle): Combatant[] =>
  ((article === undefined ? m.stock.map((l) => l.id) : [article]).some((id) => prixAuCoffre(id, m.offre)) ? receveursEnVie : destinatairesPayes)(s, m, cat);

/** Refus du héros `hero` de payer seul le total `total` du panier : la raison affichée, ou `null`. Verdict UNIQUE du
 *  payeur, lu par le devis (`devisDuPanier`) et par les valeurs du choix `marchand.payeur`. */
export const refusDuPayeur = (hero: Combatant, total: Money): RaisonDuRefus | null => refusDeBourse(hero, total, (qui, cout) => ({ motif: 'bourseDuPayeurInsuffisante', qui, cout }));

/** Refus de la bourse d'un achat de payer `montant` : celui de son payeur (`refusDuPayeur`), sinon celui des porteurs de
 *  sa cotisation (`refusDesPorteurs`). */
export const refusDeLaBourseDAchat = ({ payeur, porteurs }: ContexteDAchat, montant: Money): RaisonDuRefus | null =>
  payeur ? refusDuPayeur(payeur, montant) : refusDesPorteurs(porteurs, montant);

/** Remise MAXIMALE qu'un Marchandage d'achat peut obtenir au négociateur du groupe le mieux doté, en % :
 *  Succès Stupéfiant et Négociateur compris (LDB 59 l.43 ; LDB 10 l.814). 0 sans
 *  négociateur ; `termes` : ceux du négoce, à défaut ceux du commerce (`variationDuNegoce`). Plancher des devis de cargaison avant le jet (MSRC 40 l.124 ; MDG 81 l.29). */
export function remiseMaximaleDeMarchandage(party: Combatant[], cat: Catalogue = catalogueDuProcessus(), termes?: TermesDuNegoce): number {
  const gagne = { winner: 'attaquant', netSL: getTestPolicy(cat).paliers.stupefiant } as const;
  return Math.max(0, ...party.filter((h) => peutTenter(h, { skill: { id: 'marchandage' } }, cat)).map((h) => -variationDuNegoce(gagne, 'achat', { joueur: hasBargainBonus(h, cat), marchand: false }, termes)));
}

/** Prix d'achat UNITAIRE de l'article `id` du catalogue (`catalogEntryOf`) au facteur `facteur` (la majoration d'achat
 *  `buyMarkup`, Marchandage compris pour `prixDeLigne`) : `prixDeLaFiche`. `null` : article hors catalogue ou prix « ND ».
 *  PUR. */
export function prixDAchat(id: string, facteur = 1, cat: Catalogue = catalogueDuProcessus()): Money | null {
  const entry = catalogEntryOf(id, cat);
  return entry ? prixDeLaFiche(entry, facteur, cat) : null;
}

/** Prix d'achat UNITAIRE d'une ligne de stock : `prixDeLaFiche` avec la majoration du marchand, le Marchandage
 *  d'achat (LDB 59 l.43), les conditions de l'achat et le facteur de la version de Taille achetée (`facteurDeTaille`).
 *  Gratuit sous « Tenir les comptes » au Statut de l'`acheteur` (`acheteurDe`, LDB 59 l.9-11), au prix de cette version. CRB 046 l.57, l.89 ; CRB 047 l.41 ;
 *  ADE II 12 l.106 ; CRB 087 l.56 */
export function prixDeLigne(m: MerchantState, id: string, ent: SceneEntity | undefined, acheteur: Combatant | undefined, facteur = 1, facteurDeTaille = 1, cat: Catalogue = catalogueDuProcessus()): Money | null {
  const entry = ficheDuRayon(m, id, cat);
  if (!entry?.price) return null;
  if (marketRule(ent, 'tenirComptes', cat) && auStatutDe(acheteur, listedBrassOf(entry, cat) * facteurDeTaille, cat)) return fromBrass(0);
  return prixDeLaFiche(entry, facteur * facteurDeTaille * (m.buyMarkup ?? 1) * (m.bargainBuy ? bargainBuyFactor(m.bargainBuy) : 1), cat);
}

/** La fiche de l'article `id` telle que l'offre du marchand `m` la vend (`sousLOffre`). */
function ficheDuRayon(m: MerchantState, id: string, cat: Catalogue) {
  const fiche = catalogEntryOf(id, cat);
  return fiche && sousLOffre(id, fiche, m.offre, cat);
}

/** La Taille de la version de l'article `id` faite pour le héros `heros` (`tailleALaNaissance`) ; aucune hors objet. */
const tailleDeLArticle = (id: string, heros: Pick<Combatant, 'size'> | undefined, cat: Catalogue): SizeCategory | undefined => {
  const t = ficheDeLArticle(id, cat);
  return t && tailleALaNaissance(versionnable(t), heros?.size, cat);
};

/** Le facteur de prix de la version de Taille `taille` de l'article `id` ; 1 hors objet. ADE II 12 l.106 ; CRB 087 l.56 */
const facteurDeLaTaille = (id: string, taille: SizeCategory | undefined, cat: Catalogue): number => {
  const t = ficheDeLArticle(id, cat);
  return (t && versionDeLObjet(taille, versionnable(t), cat)?.prix) ?? 1;
}

/** Le prix ordinaire de l'article et, si elle s'applique, la réduction d'une seule unité. CRB 047 l.41 */
function tarifsDeLigne(m: MerchantState, id: string, contexte: ContexteDAchat, offrirLeRabais: boolean, cat: Catalogue, destinataire?: Combatant) {
  const { ent, party, facteurRegional, rabaisDIntermede } = contexte;
  const facteur = facteurRegional?.(id) ?? 1;
  // La version de Taille du destinataire, à défaut celui de la répartition. #4091
  const facteurDeTaille = facteurDeLaTaille(id, tailleDeLArticle(id, destinataire ?? party[0], cat), cat);
  const acheteur = acheteurDe(contexte, cat);
  const unitaire = prixDeLigne(m, id, ent, acheteur, facteur, facteurDeTaille, cat);
  if (!offrirLeRabais || rabaisDIntermede?.articleId !== id || !unitaire || !toBrass(unitaire)) {
    return { unitaire };
  }
  const uniteEnRabais = prixDeLigne(m, id, ent, acheteur, facteur * 0.5, facteurDeTaille, cat);
  if (!uniteEnRabais) return { unitaire };
  const reduit = toBrass(uniteEnRabais);
  return reduit > 0 && reduit < toBrass(unitaire) ? { unitaire, uniteEnRabais } : { unitaire };
}

/** Les articles offerts dont la cotation admet le rabais du bénéficiaire choisi, avant leur ajout au panier.
 *  CRB 047 l.41 */
export function articlesAuRabaisDIntermede(s: Jeu, m: MerchantState, cat: Catalogue = catalogueDuProcessus()): string[] {
  const beneficiaire = beneficiaireDuRabais(s, m);
  if (!beneficiaire) return [];
  const contexte = contexteDAchat(s, m, cat);
  return lignesDAchat(s, m, cat)
    .filter((ligne) => ligne.qty > 0 || ligne.demandeALaGuilde)
    .filter(({ id }) => tarifsDeLigne(m, id, {
      ...contexte, rabaisDIntermede: { beneficiaireId: beneficiaire.id, articleId: id },
    }, true, cat).uniteEnRabais)
    .map(({ id }) => id);
}

/** Une ligne du panier d'achat chiffrée par `prixDeLigne`. */
function alimentPayant(id: string, prix: Money | null, cat: Catalogue): boolean {
  return !!prix && toBrass(prix) > 0 && !!ficheDeLArticle(id, cat)?.aliment;
}

/** Le destinataire de l'unité `rang` de l'article `c` du panier, `undefined` tant que rien ne le nomme. */
const destinataireDe = ({ receveurs }: ContexteDAchat, c: ArticleDuPanier, rang: number): Combatant | undefined => receveurs.find((h) => h.id === c.pour?.[rang]);

export interface LigneDuPanier { id: string; qty: number; unitaire: Money | null; sousTotal: Money | null; uniteEnRabais?: Money; coffre?: PrixAuCoffre }
/** `coffre` : ce que la réserve de la bande donne en tout, par objet ; `rabaisApplique` désigne le rabais retenu dans un devis payable ; `auDessusDuStatut` compte, sous « Tenir les comptes », les unités
 *  au-dessus du Statut de l'acheteur. LDB 59 l.11 */
export interface DevisDuPanier { lignes: LigneDuPanier[]; total: Money; coffre: PrixAuCoffre[]; refus: RaisonDuRefus | null; rabaisApplique?: RabaisDIntermede; auDessusDuStatut?: number }

/** Ce que doit la réserve `dus`, plus `prix`, par objet. */
const ajouterAuDu = (dus: readonly PrixAuCoffre[], prix: PrixAuCoffre | undefined): PrixAuCoffre[] =>
  !prix ? [...dus] : [...dus.filter((d) => d.objet.id !== prix.objet.id), { ...prix, count: prix.count + (dus.find((d) => d.objet.id === prix.objet.id)?.count ?? 0) }];

/** Ce qui empêche la réserve de la compagnie qui visite de donner `dus` ; `null` : elle le peut. */
const refusDeLaReserve = ({ visiteuse }: ContexteDAchat, dus: readonly PrixAuCoffre[]): RaisonDuRefus | null =>
  dus.map(({ objet, count }) => refusDeTirerDuCoffre(visiteuse, objet.id, count)).find((r) => r !== null) ?? null;

/** Devis du panier d'achat contre la bourse qui paie (`ContexteDAchat`) — SOURCE UNIQUE du total payé par
 *  `payerLesAchats` et affiché par l'écran. */
export function devisDuPanier(m: MerchantState, contexte: ContexteDAchat, cat: Catalogue = catalogueDuProcessus()): DevisDuPanier {
  const { rabaisDIntermede } = contexte;
  const panier = m.cart ?? [];
  const indexDuRabais = rabaisDIntermede
    ? panier.findIndex(({ id, qty }) => id === rabaisDIntermede.articleId && qty > 0)
    : -1;
  const tarifsDuPanier = panier.map((c, index) => Array.from({ length: c.qty }, (_, rang) => {
    const destinataire = destinataireDe(contexte, c, rang);
    return c.commande ? { unitaire: fromBrass(prixDeLaCommande(garanti(destinataire, c.id, 'commanditaire'), c.id, cat)), uniteEnRabais: undefined }
      : tarifsDeLigne(m, c.id, contexte, index === indexDuRabais && rang === 0, cat, destinataire);
  }));
  const lignes = panier.map((c, index): LigneDuPanier => {
    const tarifs = tarifsDuPanier[index];
    const [{ unitaire, uniteEnRabais }] = tarifs;
    const sousTotal = unitaire && fromBrass(tarifs.reduce((n, x) => n + toBrass(x.uniteEnRabais ?? x.unitaire ?? unitaire), 0));
    const coffre = prixAuCoffre(c.id, m.offre);
    return { id: c.id, qty: c.qty, unitaire, sousTotal, ...(uniteEnRabais ? { uniteEnRabais } : {}), ...(coffre ? { coffre: { ...coffre, count: coffre.count * c.qty } } : {}) };
  });
  const coffre = lignes.reduce<PrixAuCoffre[]>((dus, l) => ajouterAuDu(dus, l.coffre), []);
  const total = fromBrass(lignes.reduce((s, l) => s + (l.sousTotal ? toBrass(l.sousTotal) : 0), 0));
  const refusDeLaBourse = refusDeLaBourseDAchat(contexte, total);
  const refusDuPrix = contexte.refusAliments && lignes.some(({ id, qty, unitaire }) => qty > 0 && alimentPayant(id, unitaire, cat))
    ? contexte.refusAliments : null;
  const auDessusDuStatut = marketRule(contexte.ent, 'tenirComptes', cat)
    ? panier.flatMap((c, i) => (c.commande ? [] : tarifsDuPanier[i])).filter(({ unitaire }) => unitaire && toBrass(unitaire) > 0).length : 0;
  const refusDesComptes = refusAuDessusDuStatut(acheteurDe(contexte, cat), auDessusDuStatut, !!m.bargainBuy?.won || sansMarchandage(contexte.ent, cat));
  const refus: RaisonDuRefus | null = !lignes.length ? { motif: 'panierVide' } : refusDuPrix ?? refusDesComptes ?? refusDeLaBourse ?? refusDeLaReserve(contexte, coffre) ?? refusDeLaContrepartie(contexte.contrepartie, total);
  const rabaisApplique = !refus && lignes.some((l) => l.uniteEnRabais) ? rabaisDIntermede : undefined;
  return { lignes, total, coffre, refus, ...(rabaisApplique ? { rabaisApplique } : {}), ...(auDessusDuStatut ? { auDessusDuStatut } : {}) };
}

const MERCHANT_GUILD_CHOICE = 'marchand-contact-choix';
const MERCHANT_GUILD_GOSSIP = 'marchand-contact-ragot';
const MERCHANT_GUILD_AVAILABILITY = 'marchand-contact-relance';
const MERCHANT_GUILD_QUANTITY = 'marchand-contact-quantite';
export const RAGOT_AU_MARCHE = { skill: { id: 'ragot' }, characteristic: 'sociabilite' } satisfies TestIds;

interface DemandeALaGuilde {
  echec: EchecDeDisponibilite;
  rolledAt: number;
  /** Le héros qui décide de consulter la Guilde ; le Test de Ragot, lui, se désigne parmi les titulaires. */
  heroId: string;
}

/** Une ligne de l'étal ouverte au geste d'achat : l'article, son nom, son prix, ce que le panier en tient, ce qui refuse
 *  de l'y ajouter (`null` : rien) et son recours de Guilde. */
export interface LigneDAchat extends LigneDeStock {
  nom: string;
  prix: Money | null;
  /** Ce que la réserve de la bande donne pour un exemplaire. MyEdO/game#5215 */
  coffre?: PrixAuCoffre;
  auPanier: number;
  refus: RaisonDuRefus | null;
  demandeALaGuilde?: DemandeALaGuilde;
  /** Il se fabrique pour le destinataire nommé : jamais en rayon, ou épuisé. LDB 23 l.176-182 ; MyEdO/game#7875 */
  surCommande?: 'jamaisEnRayon' | 'epuise';
}

// LDB 68 l.25, l.46-48
function titulairesPourLeMarche(s: Jeu, m: MerchantState, cat: Catalogue): Combatant[] {
  if (!regle('marche-membres-de-guildes', cat) || refusDuRagotAuMarche(s, m, cat)) return [];
  const licences = entiteDuMarchand(s, m)?.merchant?.licencesDeGuilde
    ?? entreeDe('merchants', m.archetype, cat)?.licencesDeGuilde
    ?? [];
  const licencesIdentifiees = licences.filter(({ id }) => {
    const licence: TrappingData | undefined = entreeDe('trappings', id, cat);
    return licence?.licenceDeGuilde;
  });
  return porteursDeLaVisite(s, m).filter((hero) => tenuParUnHumain(s, hero.id) && licencesIdentifiees.some(({ id }) => objetDuTrapping(hero, id)));
}

/** Ce que doit déjà le panier : son total, et ce qu'il prend à la réserve. */
type DuDuPanier = Pick<DevisDuPanier, 'total' | 'coffre'>;

function ligneDAchat(m: MerchantState, contexte: ContexteDAchat, { total: totalDuPanier, coffre: duDuPanier }: DuDuPanier, ligne: LigneDeStock, cat: Catalogue, demandeALaGuilde?: DemandeALaGuilde): LigneDAchat {
  const { id, qty } = ligne;
  const auPanier = m.cart.find((c) => c.id === id)?.qty ?? 0;
  const destinataire = contexte.receveurs.find((h) => h.id === m.destinataire);
  const { unitaire, uniteEnRabais } = tarifsDeLigne(m, id, contexte, auPanier === 0, cat, destinataire);
  const prix = uniteEnRabais ?? unitaire, coffre = prixAuCoffre(id, m.offre);
  const nom = garanti(catalogEntryOf(id, cat), id, 'article du rayon').label;
  const refusDuPrix = contexte.refusAliments && alimentPayant(id, prix, cat) ? contexte.refusAliments : null;
  const refus: RaisonDuRefus | null = m.bargainBuy != null ? { motif: 'panierFige' }
    : !demandeALaGuilde && auPanier >= qty ? { motif: 'stockEpuise', objet: dataLabel(nom) }
    : !prix ? { motif: 'sansPrix', objet: dataLabel(nom) }
    : refusDuPrix ?? (demandeALaGuilde ? null : refusDeLaBourseDAchat(contexte, moneyAdd(totalDuPanier, prix)) ?? refusDeLaReserve(contexte, ajouterAuDu(duDuPanier, coffre)))
      ?? (coffre || !destinataire ? null : contexte.refusDeRemettre(destinataire));
  return { ...ligne, nom, prix, ...(coffre ? { coffre } : {}), auPanier, refus, demandeALaGuilde };
}

/** Les lignes qu'ouvre un recours de Guilde, parmi les articles absents de l'étal. LDB 68 l.46-48 */
function lignesDeGuilde(s: Jeu, m: MerchantState, contexte: ContexteDAchat, du: DuDuPanier, cat: Catalogue): LigneDAchat[] {
  const persiste = s.merchantStocks[m.entityId];
  if (!persiste?.echecs?.length || s.pendingCascade) return [];
  const hero = testeurPrevu({ membres: titulairesPourLeMarche(s, m, cat), sansSoutien: true }, RAGOT_AU_MARCHE, cat);
  if (!hero) return [];
  const dejaEnStock = new Set(m.stock.map(({ id }) => id));
  return persiste.echecs.filter((echec) => !dejaEnStock.has(echec.id) && catalogEntryOf(echec.id, cat))
    .map((echec) => ligneDAchat(m, contexte, du, { id: echec.id, qty: 0 }, cat, { echec, rolledAt: persiste.rolledAt, heroId: hero.id }));
}

/** Refus d'une commande de plus à l'échoppe `m`, au nom de `h` : personne de nommé, ou une commande que sa semaine doit encore solder. MyEdO/game#7875 */
export function refusDuCommanditaire(s: Pick<Jeu, 'pendingOrders'>, m: MerchantState, h: Combatant | undefined): RaisonDuRefus | null {
  if (!h) return { motif: 'commandeSansNom' };
  const due = s.pendingOrders.some((o) => (o.genre === 'commande' || o.genre === 'ouvrage') && o.heroId === h.id && o.aSolder);
  return due || m.cart.some((c) => c.commande && c.pour?.includes(h.id)) ? { motif: 'commandeDejaPassee', qui: nomDe(h) } : null;
}

/** Le rayon et les exclusions de l'étal de l'entité `ent`, d'archétype `arch` : ses raretés ne s'y vendent qu'à leur tirage. */
const rayonDeLEtal = (ent: SceneEntity | undefined, arch: MerchantArchetypeDef) => ({
  rayon: ent?.merchant?.rayon ?? arch.rayon,
  exclus: [...(ent?.merchant?.exclus ?? arch.exclus ?? []), ...(arch.raretes ?? []).flatMap((r) => r.parmi)],
});

/** L'article `id` est-il une des raretés que tire l'étal `m`. MyEdO/game#5215 */
export const estUneRarete = (m: Pick<MerchantState, 'archetype'>, id: IdDArticle, cat: Catalogue): boolean =>
  !!entreeDe('merchants', m.archetype, cat)?.raretes?.some((r) => r.parmi.some((x) => x === parseRefKey(id).id));

/** Ce que vend l'étal `m`, à son rayon et à ses exclusions (`vendLeTrapping`). */
export function vendALEtal(m: MerchantState, { ent }: Pick<ContexteDAchat, 'ent'>, cat: Catalogue): (t: TrappingData) => boolean {
  const arch = garanti(entreeDe('merchants', m.archetype, cat), m.archetype, 'archétype du marchand');
  const rayon = rayonDeLEtal(ent, arch);
  return (t) => vendLeTrapping(arch, rayon, t);
}

/** Les armes, armures et munitions qu'un étal de campagne fabrique au lieu de les tenir, chacune au nom du destinataire. LDB 23 l.176-182 ; CRB 048 l.78-84 ; MyEdO/game#7875 */
function lignesSurCommande(s: Jeu, m: MerchantState, contexte: ContexteDAchat, { total: totalDuPanier }: DuDuPanier, cat: Catalogue, seul?: IdDArticle): LigneDAchat[] {
  if (!regle('commande-au-comptoir', cat) || s.interlude) return [];
  const vend = vendALEtal(m, contexte, cat);
  const forgeron = contexte.contrepartie?.receveur ? groupesDe(contexte.contrepartie.receveur, cat) : [];
  const enRayon = new Set(m.stock.filter(({ qty }) => qty > 0).map(({ id }) => id));
  const destinataire = contexte.receveurs.find((h) => h.id === m.destinataire);
  const [premier] = destinataire ? [destinataire] : contexte.receveurs;
  return premier === undefined ? [] : trappingsEnVente(cat)
    .filter((t) => t.categorie !== 'trapping' && (seul === undefined || parseRefKey(seul).id === t.id) && !prixAuCoffre(t.id, m.offre) && !composantsACommander(t).length && vend(t) && saitForger(forgeron, t.qualities, cat))
    .flatMap((t) => clesDeLObjet(t, cat).flatMap((id): LigneDAchat[] => {
      const article = !enRayon.has(id) && articleACommander(id, cat);
      const bloc = article && orderBlockOf(article);
      if (!article || (bloc !== null && bloc !== 'stock-ordinaire')) return [];
      const prix = fromBrass(prixDeLaCommande(premier, id, cat));
      const refus: RaisonDuRefus | null = m.bargainBuy != null ? { motif: 'panierFige' }
        : refusDuCommanditaire(s, m, destinataire) ?? refusDeLaBourseDAchat(contexte, moneyAdd(totalDuPanier, prix));
      return [{ id, qty: 0, nom: article.label, prix, auPanier: m.cart.find((c) => c.id === id)?.qty ?? 0, refus, surCommande: bloc === null ? 'jamaisEnRayon' : 'epuise' }];
    }));
}

/** Les lignes que tient l'étal ; `seul` : la ligne de ce seul article. */
const lignesDeLEtal = (m: MerchantState, contexte: ContexteDAchat, du: DuDuPanier, cat: Catalogue, seul?: IdDArticle): LigneDAchat[] =>
  m.stock.filter(({ id }) => seul === undefined || id === seul).map((ligne) => ligneDAchat(m, contexte, du, ligne, cat));

/** Les lignes `lignes` de l'étal `m`, sans ce que la faction de sa compagnie n'achète pas (`nAchetePas`). MyEdO/game#5215 */
function sansLInterdit(s: Jeu, m: MerchantState, lignes: readonly LigneDAchat[], cat: Catalogue): LigneDAchat[] {
  const interdits = new Set<string>(entreeDe('factions', compagnieParId(s, m.compagnie)?.faction, cat)?.nAchetePas);
  return lignes.filter(({ id }) => !interdits.has(parseRefKey(id).id));
}

/** Lignes de l'étal ouvertes au geste d'achat, puis celles qu'il cherche à la Guilde ou fabrique, sans ce que la faction de la compagnie
 *  n'achète pas (`nAchetePas`) ; `seul` : la ligne de ce seul article. */
export function lignesDAchat(s: Jeu, m: MerchantState, cat: Catalogue = catalogueDuProcessus(), seul?: IdDArticle): LigneDAchat[] {
  const contexte = contexteDAchat(s, m, cat);
  const du = devisDuPanier(m, contexte, cat);
  const cherchees = lignesDeGuilde(s, m, contexte, du, cat);
  const commandes = lignesSurCommande(s, m, contexte, du, cat, seul).filter(({ id }) => !cherchees.some((l) => l.id === id));
  const ailleurs = new Set(commandes.map(({ id }) => id));
  return sansLInterdit(s, m, [...lignesDeLEtal(m, contexte, du, cat, seul).filter(({ id }) => !ailleurs.has(id)), ...cherchees, ...commandes], cat);
}

// LDB 68 l.48
function ouvrirLeChoixDeGuilde(get: Get, set: Set, m: MerchantState, ligne: LigneDAchat, demande: DemandeALaGuilde): void {
  const { echec, rolledAt, heroId } = demande;
  const { entityId } = m;
  const step = choiceStep({
    id: `${MERCHANT_GUILD_CHOICE}:${entityId}:${rolledAt}:${echec.id}`,
    kind: MERCHANT_GUILD_CHOICE,
    label: t('mf.guildeDisponibiliteRatee', { article: ligne.nom }),
    actorId: heroId,
    options: [
      { key: 'consulter', label: t('mf.guildeConsulter') },
      { key: 'renoncer', label: t('mf.guildeRenoncer') },
    ],
    meta: { entityId, rolledAt, articleId: echec.id, availability: echec.availability, seuilDeRelance: echec.target },
  });
  if (!step) return;
  const stock = get().merchantStocks[entityId];
  set((s) => ({
    merchantStocks: {
      ...s.merchantStocks,
      [entityId]: { ...stock, echecs: stock.echecs?.filter(({ id }) => id !== echec.id) },
    },
  }));
  startCascade(get, set, { title: t('mf.guildeTitre'), purpose: 'test', steps: [step] });
}

function ajouterAuPanier(get: Get, set: Set, id: IdDArticleAAcheter): void {
  const s = get();
  const m = garanti(s.merchant, 'marchand', 'échoppe ouverte');
  const ligne = lignesDAchat(s, m, s.catalogue).find((article) => article.id === id);
  if (!ligne || ligne.refus) return;
  if (ligne.demandeALaGuilde) {
    ouvrirLeChoixDeGuilde(get, set, m, ligne, ligne.demandeALaGuilde);
    return;
  }
  const enPlus = (c: ArticleDuPanier): ArticleDuPanier => ({ ...c, qty: c.qty + 1, ...(m.destinataire === undefined ? {} : { pour: [...(c.pour ?? []), m.destinataire] }) });
  const cart = ligne.auPanier > 0
    ? m.cart.map((c) => (c.id === id ? enPlus(c) : c))
    : [...m.cart, enPlus({ id, qty: 0, ...(ligne.surCommande ? { commande: true } : {}) })];
  set({ merchant: { ...m, cart } });
}

/** L'article `c` du panier, une unité ôtée. */
const enMoins = ({ pour, ...c }: ArticleDuPanier): ArticleDuPanier => ({ ...c, qty: c.qty - 1, ...(pour ? { pour: pour.slice(0, c.qty - 1) } : {}) });

function lireLeRecoursDeGuilde(s: Jeu, meta: CascadeStepMeta | undefined, cat: Catalogue) {
  if (!meta) return null;
  const { entityId, rolledAt, articleId, availability, seuilDeRelance } = meta;
  const m = s.merchant;
  if (!m || m.entityId !== entityId) return null;
  if (typeof articleId !== 'string' || typeof seuilDeRelance !== 'number' || !estDisponibiliteTestee(availability)) return null;
  const stock = s.merchantStocks[m.entityId];
  if (!stock || stock.rolledAt !== rolledAt || stock.stock.some(({ id }) => id === articleId)) return null;
  const article = catalogEntryOf(articleId, cat);
  if (!article) return null;
  return { m, stock, articleId, article, availability, seuilDeRelance, meta } as const;
}

function stockApresRecours(set: Set, recours: NonNullable<ReturnType<typeof lireLeRecoursDeGuilde>>, base: number) {
  const { m, stock, articleId, availability } = recours;
  const qty = quantiteEnStock(availability, base);
  const lignes = [...m.stock, { id: articleId, qty }];
  set((s) => ({
    merchant: { ...m, stock: lignes },
    merchantStocks: { ...s.merchantStocks, [m.entityId]: { ...stock, stock: lignes } },
  }));
  return { applique: [] };
}

/** Carrières « cohérentes » pour la recherche de Disponibilité (LDB 59 l.50) — ids STABLES, pas des
 *  libellés (`Combatant.career` porte l'id de la Carrière). */
const COHERENT_AVAILABILITY_CAREERS = new Set(['marchand', 'receleur']);
/** Bonus de recherche de Disponibilité du groupe (LDB 59 l.50) : Carrière cohérente et journée de recherche
 *  active (`gossipDay`), plafonné par `availabilitySearchBonus`, puis le meilleur modificateur que l'un de ses membres y
 *  apporte (op passive `disponibilite` ; ADE3 16 l.19). Renvoie le % à ajouter aux Tests de
 *  Disponibilité du stock. */
function partyAvailabilityBonus(party: Combatant[], gossipDay = false): number {
  const coherent = party.some((h) => COHERENT_AVAILABILITY_CAREERS.has(h.career ?? ''));
  const deLEntreprise = Math.max(0, ...party.flatMap((h) => passifsPosesSur(h).flatMap((o) => (o.op === 'disponibilite' ? [o.mod] : []))));
  return availabilitySearchBonus({ coherentCareer: coherent, gossipDay }) + deLEntreprise;
}

/** L'entrée d'un tirage de Disponibilité réussi (LDB 59 l.50) — à une table sans MJ dont les dés tombent en silence
 *  (`desDuMJMontres`), le journal est sa seule surface. Le tirage n'est pas un Test de Compétence : c'est l'ARTICLE qui nomme la ligne. */
function entreeDeDisponibilite(l: StockLine): EntreeDuJournal {
  return { sorte: 'jet', camp: campDuJet(null, { libelle: dataLabel(l.label) }, l.test!), reussi: true, contexte: { id: 'disponibilite', quantite: l.qty } };
}
/** Un étal d'archétype `arch` vend-il le trapping `t` : ceux de son `rayon`, sinon ceux de ses catégories, jamais un `exclus`. */
const vendLeTrapping = (arch: MerchantArchetypeDef, { rayon, exclus }: { rayon?: readonly string[]; exclus?: readonly string[] }, t: TrappingData): boolean =>
  !exclus?.some((id) => id === t.id) && (rayon ? rayon.some((id) => id === t.id)
    : (!arch.categorie.categories || arch.categorie.categories.includes(t.categorie)) && (!arch.categorie.subTypes || (t.subType !== null && arch.categorie.subTypes.some((id) => id === t.subType?.id))));

/** L'étal d'archétype `archetype` vend-il des vivres ? MyEdO/game#5602 */
export function vendDesVivres(archetype: string, cat: Catalogue): boolean {
  const arch = garanti(entreeDe('merchants', archetype, cat), archetype, 'archétype du marchand');
  return trappingsEnVente(cat).some((t) => t.capabilities?.isRations && vendLeTrapping(arch, arch, t));
}

/** Refus de la réplique `item` par le marchand de la visite `m`, dont l'archétype vend ce genre d'objet ; `null` sinon.
 *  VDM 33 l.270-276 */
function refusDeLaReplique(item: ItemInstance | undefined, t: TrappingData, m: Pick<MerchantState, 'archetype'>, cat: Catalogue): RaisonDuRefus | null {
  const arch = item?.replique && entreeDe('merchants', m.archetype, cat);
  return arch && vendLeTrapping(arch, {}, t) ? { motif: 'repliqueReconnue', objet: dataLabel(t.label) } : null;
}

/** Le réassort de l'échoppe `entityId` que visite la compagnie `compagnie`, à ses taux et à l'instant `now` ; `recherche` : au bout
 *  d'une journée de recherche ; `gossipDay` : son Test est réussi. LDB 59 l.50 */
export interface ReassortATirer extends Pick<MerchantState, 'entityId' | 'compagnie' | 'archetype' | 'settlement' | 'resaleRate' | 'backdrop'> {
  buyMarkup: number; now: number; restockPeriod: number; recherche: boolean; gossipDay: boolean;
}

/** La graine des dés d'un réassort : l'échoppe, sa période, et la journée de recherche, qui fait un autre tirage de la même
 *  période. */
const graineDuReassort = ({ entityId, now, restockPeriod, gossipDay }: ReassortATirer): string =>
  `${entityId}:${restockPeriod === 0 ? now : Math.floor(now / restockPeriod)}:${gossipDay ? 'g' : ''}`;

/** Les raretés qu'expose un réassort de l'archétype `arch`, `enPlus` de plus à chaque tirage : des objets distincts, chacun à une seule de ses
 *  spécialisations. MyEdO/game#5215 */
function raretesTirees({ raretes = [] }: MerchantArchetypeDef, enPlus: number, tirer: TirerAuLot, cat: Catalogue): IdDArticle[] {
  return raretes.flatMap(({ count, parmi }, n) => {
    const un = <T,>(liste: readonly T[], de: string): number => (liste.length === 1 ? 0 : tirer({ id: `rarete-${n}-${de}`, label: t('mf.de.rarete'), spec: { n: 1, sides: liste.length }, auMJ: true }) - 1);
    const restantes = [...parmi];
    return Array.from({ length: Math.min(count + enPlus, parmi.length) }, (_, rang) => {
      const [id] = restantes.splice(un(restantes, `${rang}`), 1);
      const cles = clesDeLObjet(garanti(entreeDe('trappings', id, cat), id, 'rareté du rayon'), cat);
      return cles[un(cles, `${rang}-sorte`)];
    });
  });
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
  const articles: CatalogItem[] = trappingsEnVente(cat)
    .filter((t) => vendLeTrapping(arch, { rayon, exclus }, t))
    .flatMap((t): CatalogItem[] => {
      const { availability } = sousLOffre(t.id, t, { tarifs: offre.tarifs }, cat);
      const base: CatalogItem['availability'] = isTradable(availability) && !t.horsCommerce ? disponibiliteEnSaison(availability, t.saisons, saison) : null;
      const av = guild && base ? shiftAvailability(base, { qualities: t.qualities }, { guild: true }, cat) : base;
      return clesDeLObjet(t, cat).map((cle) => {
        const article = garanti(catalogEntryOf(cle, cat), cle, 'article du rayon');
        // Sans prix, aucun tirage au rayon.
        return { id: cle, label: article.label, availability: article.price ? av : null, deRoute: t.capabilities?.isRations === true || t.id === BANDAGES };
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
  const dispoBonus = partyAvailabilityBonus(party, gossipDay);
  const lancer: LancerDuStock = (spec, article, quoi) =>
    tirer({ id: `${quoi}-${article.id}`, label: t(quoi === 'quantite' ? 'mf.de.quantite' : 'mf.de.disponibilite', { article: article.label }), spec, auMJ: true });
  // Le stock garanti nomme des objets : chacun garantit l'article de chacune de ses spécialisations.
  const garantis = rayon ?? arch.curated;
  const curated = garantis && fullCat.map((a) => a.id).filter((cle) => garantis.includes(parseRefKey(cle).id));
  const { stock, echecs } = marketMode === 'sans-disponibilite' || marketMode === 'simplifie'
    ? { stock: fullStock(fullCat, settlement, lancer, curated, cat), echecs: [] }
    : rollStock(fullCat, settlement, lancer, curated, dispoBonus, cat);
  const faction = compagnieParId(s, compagnie)?.faction;
  const raretes = raretesTirees(arch, entreeDe('factions', faction, cat)?.raretesEnPlus ?? 0, tirer, cat).map((id): LigneDeStock => ({ id, qty: 1 }));
  const betes = (arch.betes ?? []).map((id): LigneDeStock => ({ id, qty: 1 }));
  return { stock: [...stock.map(({ id, qty }) => ({ id, qty })), ...raretes, ...betes], tested: stock.filter((l) => l.test), echecs };
}

/** Ce que le stock `apres` a en rayon et que `avant` n'y avait pas. PUR. */
const arrivagesDe = (avant: readonly LigneDeStock[], apres: readonly LigneDeStock[]): IdDArticle[] => {
  const enRayon = new Set(avant.filter((l) => l.qty > 0).map((l) => l.id));
  return apres.filter((l) => l.qty > 0 && !enRayon.has(l.id)).map((l) => l.id);
};

/** Le réassort tiré : persisté, on peut de nouveau y marchander ; la visite en cours de l'échoppe repart panier vide sur son
 *  stock, sinon elle s'ouvre. */
function genererLeReassort(s: EtatDeLEtal, r: ReassortATirer, tirer: TirerAuLot): RenduDuLot {
  const { stock, tested, echecs } = tirerLeReassort(s, r, tirer);
  const { entityId, compagnie, archetype, settlement, resaleRate, buyMarkup, backdrop, now } = r;
  const offre = offreDuMarchand(marchandDeLaScene(s, entityId), garanti(entreeDe('merchants', archetype, s.catalogue), archetype, 'archétype du marchand'));
  return { poser: (get, set) => {
    if (tested.length && get().net.gmSeat == null && !desDuMJMontres(get())) get().ecrireAuJournal(tested.map(entreeDeDisponibilite));
    set(({ merchant, merchantStocks }) => ({
      merchantStocks: { ...merchantStocks, [entityId]: {
        stock, rolledAt: now, echecs, bargainLocked: false, rechercheLe: merchantStocks[entityId]?.rechercheLe,
        ...(r.recherche ? { arrivages: arrivagesDe(merchantStocks[entityId]?.stock ?? [], stock) } : {}),
      } },
      merchant: merchant?.entityId === entityId
        ? { ...merchant, stock, cart: [], bargainBuy: null, bargainSell: null, bargainLocked: false }
        : { ...visiteDeLEchoppe(entityId, compagnie, archetype, { settlement, resaleRate, buyMarkup, offre }, stock), backdrop },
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
  set({ merchant: { ...visiteDeLEchoppe(entityId, compagnie, archetype, { settlement, resaleRate, buyMarkup, offre }, prev.stock), backdrop, bargainLocked: prev.bargainLocked ?? false } });
}

/** La visite de l'échoppe `entityId` par la compagnie `compagnie`, à ses taux et au stock `stock`, panier vide. */
function visiteDeLEchoppe(
  entityId: string, compagnie: IdDeCompagnie, archetype: string, taux: Pick<MerchantState, 'settlement' | 'resaleRate' | 'buyMarkup' | 'offre'>, stock: LigneDeStock[],
): MerchantState {
  return { entityId, compagnie, archetype, ...taux, stock, cart: [], bargainLocked: false };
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
const ficheDuMarchand = (s: Jeu, m: MerchantState): Combatant | undefined => ficheDuPnjDeScene(s, m.entityId, accueilDuGroupe(s));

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
 *  (`echoppesDuLieu`) ou fermée (`refusDuService`) ; `null` : la boutique s'ouvre. PUR. MyEdO/game#5214 */
export function refusDeLaBoutique(s: Jeu, echoppeId: string, compagnie: IdDeCompagnie = s.compagnieDuGroupe): RaisonDuRefus | null {
  if (!lieuDuGroupe(s, compagnie)) return { motif: 'horsDesLieux' };
  const svc = echoppesDuLieu(s, compagnie).find((x) => x.id === echoppeId);
  return svc ? refusDuService(s, svc, compagnie) : { motif: 'etablissementInconnu', id: echoppeId };
}

/** Les lignes d'achat en stock (`lignesDAchat`, quantité non nulle) de chaque échoppe ouverte et achetable (`echoppesAchetables`)
 *  du lieu où se tient la compagnie du héros `heroId` (`placeDuHeros`), sa visite par cette compagnie au stock en vigueur, persisté s'il n'est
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

/** La visite de l'échoppe `svc` du lieu `ici` par la compagnie `compagnie`, sans l'ouvrir : au stock en vigueur, persisté
 *  s'il n'est pas échu, sinon à celui que son réassort tirera (`tirerALaGraine`) ; aucune d'un archétype inconnu. PUR. MyEdO/game#5214 ;
 *  MyEdO/game#7016 */
function visiteDUneEchoppeDuLieu(s: EtatDeLEtal, ici: MapPlace, svc: Echoppe, compagnie: IdDeCompagnie): MerchantState | undefined {
  const arch = entreeDe('merchants', svc.merchantArchetype, s.catalogue);
  if (!arch) return undefined;
  const entityId = placeServiceMerchantId({ lieu: ici.id, etablissement: svc.id });
  const { settlement, resaleRate, buyMarkup, offre, restockPeriod, now, prev } = stockDeLEchoppe(s, entityId, arch, ici, undefined);
  const reassort: ReassortATirer = { entityId, compagnie, archetype: svc.merchantArchetype, settlement, resaleRate, buyMarkup, now, restockPeriod, gossipDay: false, recherche: false };
  const stock = prev?.stock ?? tirerLeReassort(s, reassort, tirerALaGraine(graineDuReassort(reassort))).stock;
  return visiteDeLEchoppe(entityId, compagnie, svc.merchantArchetype, { settlement, resaleRate, buyMarkup, offre }, stock);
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
 *  (`echoppesDuLieu`, `refusDuService`), un marchand de scène les prend toutes si leur devis de vente (`devisDeVente`) est
 *  sans refus ; une contrepartie (`contrepartieDeLEtal`), celles sans refus par gain du devis décroissant, chacune que
 *  laisse sans refus le devis des précédentes et d'elle, les autres sautées. La première à contrepartie, sinon la première ; valeur d'adaptation du but `commercer` : une compagnie
 *  acheteuse passe avant un marchand de scène. `undefined` : aucune prise, ou aucun étal n'en prend. Lu par le but
 *  `commercer` et par sa vente, qui vend exactement ces prises. PUR. Lustria 85 l.7 ; MyEdO/game#7016 ; MyEdO/game#7129 */
export function acheteurDesPrises(s: EtatDeLEtal, compagnie: IdDeCompagnie, lieu: IdDeLieu): { etal: Echoppe; lots: { uid: string; heroId: string }[] } | undefined {
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, s.catalogue);
  const lots = effectifDeLaCompagnie(s, compagnie).flatMap((h) => objetsAuMonde(h).filter((it) => ficheDObjetPorte(it, resolveTrapping)?.valeurDeRevente).map((it) => ({ uid: it.uid, heroId: h.id })));
  const la = { ...s, ...avecLaPosition(s, { lieu }, compagnie) };
  const ici = lieuDuGroupe(la, compagnie);
  if (!lots.length || !ici) return undefined;
  type Preneur = { etal: Echoppe; aContrepartie: boolean; lots: typeof lots };
  const preneurs = echoppesDuLieu(la, compagnie).filter((svc) => refusDuService(la, svc, compagnie) === null).flatMap((svc): Preneur[] => {
    const visite = visiteDUneEchoppeDuLieu(la, ici, svc, compagnie);
    if (!visite) return [];
    const contrepartie = contrepartieDeLEtal(la, visite);
    const devisDe = (panier: typeof lots) => devisDeVente({ ...visite, sellCart: panier }, la, resolveTrapping, s.catalogue);
    const devis = devisDe(lots);
    if (!contrepartie) return devis.refus === null && devis.lignes.every((l) => l.refus === null) ? [{ etal: svc, aContrepartie: false, lots }] : [];
    let prises: typeof lots = [];
    for (const l of devis.lignes.filter((x) => x.refus === null).sort((a, b) => toBrass(b.gain) - toBrass(a.gain))) {
      const avec = [...prises, { uid: l.it.uid, heroId: l.hero.id }];
      if (devisDe(avec).refus === null) prises = avec;
    }
    return prises.length ? [{ etal: svc, aContrepartie: true, lots: prises }] : [];
  });
  const preneur = preneurs.find((p) => p.aContrepartie) ?? preneurs[0];
  return preneur && { etal: preneur.etal, lots: preneur.lots };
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

/** Kind d'étape de cascade du Test de Ragot de recherche active (#273) : le jet passe par la porte
 *  canonique `openPartyTest` — la surface se dérive des PORTEURS réels du jet, la
 *  fenêtre est influençable (Chance/Résilience) et le siège MJ la voit ; la continuation (avance de la
 *  journée + réassort visible/inline) vit ICI, keyée par `kind`. */
const MERCHANT_RAGOT_KIND = 'marchand-ragot';
export const MERCHANT_BARGAIN_KIND = 'marchand-marchandage';
const MERCHANT_APPRAISE_KIND = 'marchand-evaluation';
const MERCHANT_DRESSAGE_KIND = 'marchand-dressage';
const MERCHANT_INSPECTION_KIND = 'marchand-inspection';

/** Continuation PARTAGÉE (jet réussi/raté OU absence de candidat au Ragot) : avance la journée (« journée
 *  entière », LDB 59 l.50), puis le réassort (`reassortir`). */
function finalizeSearchAvailability(get: Get, set: Set, entityId: string, restockPeriod: number, gossipDay: boolean): void {
  const rechercheLe = semaineCourante(get());
  get().avancerLeTemps(MINUTES_PER_DAY); // « journée entière » — l'horloge cascade normalement (#T3)
  const { gameTime: now, merchant: m } = get();
  if (!m || m.entityId !== entityId) return;
  const { compagnie, archetype, settlement, resaleRate, buyMarkup = 1, backdrop } = m;
  set((s) => ({ merchantStocks: { ...s.merchantStocks, [entityId]: { ...s.merchantStocks[entityId], rechercheLe } } }));
  reassortir(get, set, { entityId, compagnie, archetype, settlement, resaleRate, buyMarkup, backdrop, now, restockPeriod, recherche: true, gossipDay });
}

/** Recherche active de Disponibilité (LDB 59 l.50) : « passe une journée entière à effectuer des achats et
 *  des Tests de Ragot ». Le groupe consacre UNE JOURNÉE (avance l'horloge) et jette un Test de Ragot ; sur
 *  un succès, un RÉASSORT FRAIS est tiré avec +10 % (cumulable avec la Carrière cohérente jusqu'au plafond
 *  +20 % du RAW). Sur un échec, la journée est perdue (réassort normal, sans le bonus de recherche). */
function chercherLaDisponibilite(get: Get, set: Set): void {
  const { party, catalogue: cat } = get();
  const m = garanti(get().merchant, 'marchand', 'échoppe ouverte');
  const ent = get().scene?.entities.find((e) => e.id === m.entityId);
  const arch = garanti(entreeDe('merchants', m.archetype, cat), m.archetype, 'recherche de Disponibilité');
  const restockPeriod = (ent?.merchant?.restockDays ?? arch.restockDays ?? 1) * MINUTES_PER_DAY;
  // Test de Ragot du groupe (Soutien LDB 12) — Intermédiaire (+0), le RAW ne chiffre pas la difficulté.
  if (!party.some((h) => peutTenter(h, RAGOT_AU_MARCHE, cat))) {
    get().ecrireAuJournal(entreeDeRefus(refusPersonneNePeutTenter({ skill: { id: 'ragot' } })));
    finalizeSearchAvailability(get, set, m.entityId, restockPeriod, false);
    return;
  }
  openPartyTest(get, set, {
    ...RAGOT_AU_MARCHE,
    actionLabel: t('mf.rechercheActive'),
    difficulty: 'intermediaire',
    stake: combatStakeRef(MERCHANT_RAGOT_KIND, undefined, cat),
  }, MERCHANT_RAGOT_KIND, { entityId: m.entityId, restockPeriod });
}

/** Ce qui refuse un Test de Ragot au marché de l'échoppe `m` : un marché sans Test de Disponibilité (LDB 59 l.15) ;
 *  `null` : il se tente. */
function refusDuRagotAuMarche(s: Pick<Jeu, 'scene'>, m: MerchantState, cat: Catalogue): RaisonDuRefus | null {
  const marketMode = marketRule(s.scene?.entities.find((e) => e.id === m.entityId), 'marketMode', cat) as string;
  return marketMode === 'sans-disponibilite' || marketMode === 'simplifie' ? { motif: 'rechercheSansDisponibilite' } : null;
}

/** Ce qui refuse la recherche active de Disponibilité dans l'échoppe `m` : une compagnie hors du groupe, dont le Test
 *  de Ragot (`openPartyTest`) ne se jette pas, une recherche déjà faite dans la semaine d'un tour de campagne, ou un marché sans
 *  Test de Disponibilité (`refusDuRagotAuMarche`) ; `null` : elle se tente. MyEdO/game#5214 ; MyEdO/game#7875 */
export function refusDeRecherche(s: Pick<Jeu, 'scene' | 'compagnieDuGroupe' | 'tourDeCampagne' | 'merchantStocks' | 'gameTime'>, m: MerchantState, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (m.compagnie !== s.compagnieDuGroupe) return { motif: 'rechercheHorsDuGroupe' };
  return s.tourDeCampagne && s.merchantStocks[m.entityId]?.rechercheLe === semaineCourante(s) ? { motif: 'rechercheDejaFaite' } : refusDuRagotAuMarche(s, m, cat);
}

/** Qui marchande à l'échoppe `m` : le groupe (`null`), ou la compagnie de la visite. */
const quiMarchande = (s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe'>, m: MerchantState): Designe | null =>
  (m.compagnie === s.compagnieDuGroupe ? null : designeLaCompagnie(s, m.compagnie));

/** Quitte le marchand : un marché négocié non honoré verrouille la négociation jusqu'au réassort. */
function quitterLeMarchand(get: Get, set: Set): void {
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

function refuserLeMarche(get: Get, set: Set, mode: ModeDeMarche): void {
  const m = garanti(get().merchant, 'marchand', 'échoppe ouverte');
  // Refuser une négociation → annule ce côté + VERROU PARTAGÉ (plus de marchandage achat NI vente jusqu'au réassort).
  const patch = mode === 'achat' ? { cart: [], bargainBuy: null, selectionRabais: undefined } : { bargainSell: null };
  set((s) => ({
    merchant: { ...s.merchant!, ...patch, bargainLocked: true },
    merchantStocks: { ...s.merchantStocks, [m.entityId]: { ...s.merchantStocks[m.entityId], bargainLocked: true } },
  }));
  get().ecrireAuJournal(entreeDeGeste(quiMarchande(get(), m), { verbe: 'refuserLeMarche' }));
}

/** Prend `montant` à qui paie à l'échoppe `m`, son payeur (`payeur`) seul ou la cotisation ; rend ce que chacun a donné, `null` s'ils ne l'ont pas. */
function debiterLAchat(get: Get, set: Set, m: MerchantState, { cotisation }: ContexteDAchat, montant: Money): Record<string, Money> | null {
  if (m.payeur === undefined) return payFromGroup(get, set, montant, { motif: 'achat' }, cotisation);
  const seul = soloPayer(m.payeur, montant);
  return payWithAllocation(get, set, { debits: seul, motif: 'achat' }) ? seul : null;
}

/** Paie `montant` à l'échoppe `m` (`debiterLAchat`), qui en garde sa marge (`encaisserALEtal`), et le dit au journal sous `source` ; `false` sans de quoi le payer. */
export function payerALEchoppe(get: Get, set: Set, m: MerchantState, contexte: ContexteDAchat, montant: Money, source: SourceDuFait): boolean {
  const debits = debiterLAchat(get, set, m, contexte, montant);
  if (debits) get().ecrireAuJournal(encaisserALEtal(get, set, contexte.contrepartie, debits, margeDeLEtal(m, montant), source));
  return debits !== null;
}

function payerLesAchats(get: Get, set: Set): void {
  const s = get();
  const cat = s.catalogue;
  const m = garanti(s.merchant, 'marchand', 'échoppe ouverte');
  const cart = m.cart ?? [];
  const contexte = contexteDAchat(s, m, cat);
  const devis = devisDuPanier(m, contexte, cat);
  const total = devis.total;
  const debits = devis.refus ? null : debiterLAchat(get, set, m, contexte, total);
  if (!debits) { refuserGeste(get, set, garanti(devis.refus, m.entityId, 'refus du panier impayé')); return; }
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
        const it = objetDeLArticle(c.id, s.forgerUnId, undefined, m.offre, cat);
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
    ...encaisserALEtal(get, set, contexte.contrepartie, debits, margeDeLEtal(m, total), { libelle: t('mf.achat') }), ...rabais, ...duJour,
    ...commandes.map(({ id, hero }): EntreeDuJournal => ({ sorte: 'differe', echeance: 'prochainInterlude', fait: faitDePossession(hero, { trapping: parseRefKey(id).id, nom: dataLabel(garanti(catalogEntryOf(id, cat), id, 'article commandé').label) }, 1), nom: nomDe(hero) })),
  ]);
  if (cart.every((c) => c.pour?.length === c.qty) && distribution.length === staged.length) remettreTout(get, set, distribution);
  else remettreAQuiPeut(get, set);
}

/** Range les `achats` chez leurs destinataires nommés, et porte ou prend en main ce qui leur sert (`tenirSiMieux`). MyEdO/game#7875 */
function remettreTout(get: Get, set: Set, achats: readonly LigneDeRepartition[]): void {
  if (!achats.length || !repartirLesAchats(get, set)) return;
  for (const d of achats) if ('item' in d) tenirSiMieux(get(), get, d.heroId, d.item.uid);
}

/** Les `debits` d'un marché encaissés (`encaisserLePaiement`), `montant` au receveur de la contrepartie `contrepartie` de l'étal, qui le
 *  partage entre les siens (`partagerLeGain`) ; rend les faits d'argent. MyEdO/game#7016 ; MyEdO/game#7875 */
function encaisserALEtal(get: Get, set: Set, contrepartie: ReturnType<typeof contrepartieDeLEtal>, debits: Record<string, Money>, montant: Money, source: SourceDuFait): EntreeDuJournal[] {
  const receveur = contrepartie?.receveur;
  const faits = encaisserLePaiement(get, set, debits, receveur && { id: receveur.id, montant }, source);
  return receveur ? [...faits, ...partagerLeGain(get, set, receveur.id, toBrass(bourseOf(receveur)))] : faits;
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
  const reprise = !receveur ? {} : regle('solde-des-hommes-de-main', get().catalogue)
    ? payFromGroup(get, set, marge, { motif: 'achat' }, cotisationDeLaCompagnie(get(), garanti(contexte.contrepartie, m.entityId, 'contrepartie de l’étal').compagnie.id))
    : payWithAllocation(get, set, { debits: soloPayer(receveur.id, marge), motif: 'achat' }) ? soloPayer(receveur.id, marge) : null;
  if (!reprise) {
    return !refuserGeste(get, set, { motif: 'ecartDeTailleIrremboursable', objet: dataLabel(label), cout: montant });
  }
  const rembourse = tientSaBourse(get(), garanti(membreParId(get(), heroId), heroId, 'destinataire de l’achat')) ? m.payeur ?? tresorierDeLaCompagnie(get(), m.compagnie)?.id ?? heroId : heroId;
  creditBourse(get, set, rembourse, montant);
  get().ecrireAuJournal([
    ...faitsDuMouvement(get(), reprise, -1, source),
    ...faitsDuMouvement(get(), { [rembourse]: montant }, 1, source),
  ]);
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
    toBrass(prixDeLigne(m, id, contexte.ent, acheteurDe(contexte, cat), d.prix.facteur, facteurDeLaTaille(id, version, cat), cat) ?? fromBrass(0));
  if (!reglerLEcartDeTaille(get, set, m, contexte, heroId, prix(taille) - prix(d.prix.taille), d.item.label)) return null;
  return { ...d, heroId, prix: { facteur: d.prix.facteur, ...(taille ? { taille } : {}) } };
}

/** Donne la ligne d'achat `uid` au héros `heroId` (`ligneReaffectee`) ; `false` quand l'écart de Taille est refusé. */
function reaffecterLAchat(get: Get, set: Set, uid: string, heroId: string): boolean {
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
function repartirLesAchats(get: Get, set: Set): boolean {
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
  set((s) => {
    const mm = s.merchant; if (!mm) return {};
    const byHero: Record<string, ItemInstance[]> = {};
    for (const d of dist) { if ('item' in d) (byHero[d.heroId] ??= []).push(objetDuDestinataire(d.item, contexteDeNaissanceDObjet(garanti(membreParId(s, d.heroId), d.heroId, 'destinataire de l’achat'), cat), resoudre, cat)); }
    const ecrit = ecrireActeur(s, Object.keys(byHero), (h) =>
      byHero[h.id]!.reduce((porteur, it) => avecObjet(porteur, { ...it, equipped: false }, cat), h)); // #204 : rangement par défaut
    return { ...ecrit, merchant: { ...mm, pendingDistribution: null } };
  });
  const recus = new Map<string, { heroId: string; objet: ObjetPossede; n: number }>();
  const lecons: EntreeDuJournal[] = [];
  for (const d of dist) {
    if ('item' in d) {
      const cle = JSON.stringify([d.heroId, d.item.trappingId ?? d.item.label, d.item.spec]);
      const recu = recus.get(cle);
      if (recu) recu.n += unitesDeLObjet(d.item);
      else recus.set(cle, { heroId: d.heroId, objet: objetPossede(d.item, cat), n: unitesDeLObjet(d.item) });
      continue;
    }
    const { uid, appris } = livrerLUnite(get, set, d.unit, d.heroId, 'sequence');
    lecons.push(...appris);
    recus.set(uid, { heroId: d.heroId, objet: { possession: { id: uid, nom: libelleDeLaRepartition(d, cat) } }, n: 1 });
  }
  for (const { heroId, objet, n } of recus.values()) {
    const heros = garanti(membreParId(get(), heroId), heroId, 'receveur d’un achat');
    get().ecrireAuJournal(entreeDeFait(heros, faitDePossession(heros, objet, n), { libelle: t('mf.achat') }));
  }
  for (const e of lecons) get().ecrireAuJournal(e);
  return true;
}

function facteurDuBien(trapping: TrappingData | undefined, visite?: CotationDeLaVisite): number {
  return trapping?.aliment && visite ? facteurDuPrixDesAliments(visite.s, positionDuMarche(visite.s, visite.m.compagnie)) : 1;
}

function refusDeLaCotationAlimentaire(trapping: TrappingData | undefined, prix: number, visite?: CotationDeLaVisite): RaisonDuRefus | null {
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
const facteurFeint = (item: ItemInstance, { gameTime, merchant }: Pick<Jeu, 'gameTime' | 'merchant'>): number =>
  (item.prixFeint && (item.prixFeint.jusquA ?? Infinity) > gameTime && !(merchant && item.prixFeint.inspecte?.[merchant.entityId]) ? item.prixFeint.facteur : 1);

/** Ce que le receleur du héros `heroId` (`receleurDuHeros`) écoule de ses objets `objets`, dans leur ordre, à l'étal de la
 *  visite `m` : ce receleur et la valeur de chaque objet pris, par `uid`. Un objet passe s'il se vend au
 *  marché sans être coté d'avance (`valeurNette`) et si sa valeur tient dans le reste du mois ; aucun quand un Marchandage de
 *  vente rend déjà autant (`FACTEUR_DU_RECELEUR`) ou à l'étal d'une contrepartie. PUR. DSLF 066 l.31-35 ; DSLF 040 l.11 */
function recelDuHeros(s: Jeu, m: MerchantState, heroId: string, objets: readonly ItemInstance[], resolveTrapping: TrappingResolver, cat: Catalogue): { receleur: Receleur; valeurs: ReadonlyMap<string, number> } | undefined {
  const { monde } = conditionCtxDe({ ...s, catalogue: cat }, m.compagnie);
  if (monde?.lieuEvalue === undefined || facteurDeVente(m) >= FACTEUR_DU_RECELEUR || contrepartieDeLEtal(s, m)) return undefined;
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
const objetsAuLot = (s: Jeu, m: MerchantState, heroId: string): ItemInstance[] =>
  (m.sellCart ?? []).flatMap((c) => (c.heroId === heroId ? membreParId(s, heroId)?.items?.find((i) => i.uid === c.uid) ?? [] : []));

/** Le receleur de son porteur écoulerait-il l'objet `item`, avec ce qu'il a déjà au panier de vente (`recelDuHeros`) ? */
function recele(s: Jeu, m: MerchantState, item: ItemInstance, resolveTrapping: TrappingResolver, cat: Catalogue): boolean {
  const heroId = porteurDeLObjet(s, item.uid);
  if (heroId === undefined) return false;
  const lot = objetsAuLot(s, m, heroId);
  return !!recelDuHeros(s, m, heroId, lot.some((i) => i.uid === item.uid) ? lot : [...lot, item], resolveTrapping, cat)?.valeurs.has(item.uid);
}

/** Le facteur du prix de vente de la visite `m` : son Marchandage de vente, ou la vente sans lui. LDB 59 l.54 */
const facteurDeVente = (m: MerchantState): number => (m.bargainSell ? bargainSellFactor(m.bargainSell) : FACTEUR_DE_VENTE_SANS_MARCHANDAGE);
/** Le facteur du prix de vente que donne un receleur : celui d'un Marchandage de vente gagné. DSLF 040 l.11 */
const FACTEUR_DU_RECELEUR = 1;

/** Gain de revente d'un objet, ses unités comprises (catalogue × qualité × resaleRate × facteur de Marchandage), à la valeur que l'acheteur lui voit (`facteurFeint`). SOURCE UNIQUE
 *  du prix de vente — partagée par `vendreLeLot` ET l'aperçu UI (pas de formule dupliquée).
 *  Facteur : la préférence de l'étal (`facteurDePreference`), puis `facteurDeVente`, ou celui du receleur de son porteur quand il l'écoule (`recele`) ; un objet à cours, à la
 *  part de son rang (`partDuCours`). */
export function sellGain(item: ItemInstance, m: MerchantState, resolveTrapping: TrappingResolver, s?: Jeu, cat: Catalogue = catalogueDuProcessus()): Money {
  const t = item.nomTu === undefined ? ficheDObjetPorte(item, resolveTrapping) : undefined;
  const facteurRegional = facteurDuBien(t, s && { s, m }) * (s ? facteurFeint(item, s) : 1) * facteurDePreference(s, m, t, cat);
  const sellFactor = s && recele(s, m, item, resolveTrapping, cat) ? FACTEUR_DU_RECELEUR : facteurDeVente(m);
  // LDB 59 l.60
  const halve = (b: number) => priceAfterHalvings(b, m.sellHalvings?.[item.uid] ?? 0);
  // Objet PRÉ-VALUÉ (pièces de monstre récoltées, ZI Précieuses Entrailles) : sa valeur de marché est
  // déjà nette (rareté × dangerosité × Taille, à l'état de la pièce) → revendu en DIRECT, sans le taux de revente
  // catalogue. Le Marchandage de vente joue quand même (×1 sans Marchandage, ×plus si gagné).
  const valeur = valeurNette(item, t, cat);
  if (valeur) return fromBrass(halve(Math.round((toBrass(valeur) * (s ? partDuCours(s, m, t, item.uid, unitesDeLObjet(item), resolveTrapping) : 100)) / 100 * facteurRegional * (sellFactor / FACTEUR_DE_VENTE_SANS_MARCHANDAGE))));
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

/** Le plus de divisions par deux du prix de vente d'une instance (LDB 59 l.60). */
export const BAISSES_DE_PRIX_MAX = 4;

// ── Troc (LDB 59 l.64-76) ───────────────────────────────────────────────────────────────────────
/** Refus de TROC d'un trapping, avec sa RAISON (null = trocable). LDB 59 l.66 : « comparez la
 *  Disponibilité des objets échangés avec celle des objets en cours d'acquisition » — sans Disponibilité,
 *  la comparaison n'a pas de terme et le RATIO n'existe pas. */
function barterRefusal(t: TrappingData | undefined): RaisonDuRefus | null {
  if (!t) return null;
  return isTradable(t.availability) ? null : outOfTradeReason(t.label);
}

export function refusDuBienDeTroc(trapping: TrappingData | undefined, visite: CotationDeLaVisite, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const horsCommerce = barterRefusal(trapping);
  if (horsCommerce) return { motif: 'barterRefused', raison: horsCommerce };
  return trapping ? refusDeLaCotationAlimentaire(trapping, listedBrassOf(trapping, cat), visite) : null;
}

export interface BarterQuote {
  ratio: { give: number; get: number };
  giveAv: Availability;
  getAv: Availability;
  /** Unités du bien donné requises pour acquérir `getCount` lots de l'autre bien : ses unités vendues une à une, ou au
   *  paquet (`unitesDuLot`). LDB 62 l.113 */
  giveCount: number;
}

/** Le facteur de prix de la version de Taille de chaque bien du Troc : celle des exemplaires cédés, celle où naît l'objet
 *  acquis chez le héros qui troque. ADE II 12 l.106 ; CRB 087 l.56 ; #4091 */
export interface FacteursDeTailleDuTroc { donne: number; recu: number }

/** La spécialisation de chaque bien du Troc, qui en fixe le prix (`prixListeDuBien`). CRB 097 l.15-17 */
export interface SpecsDuTroc { donne?: string; recu?: string }

/** Les crans dont se décale la Disponibilité de chaque bien du Troc (`cransDuTroc`). ADE3 34 l.47 */
export interface CransDuTroc { donne: number; recu: number }

/** Les effets `disponibiliteAuTroc` que porte la compagnie de la visite `m` et que le Troc `opts` emploie, un par sens au plus : celui
 *  qui vise déjà l'article, sinon le premier qui n'en vise aucun. ADE3 34 l.47 */
function effetsDuTroc(s: Jeu, m: Pick<MerchantState, 'compagnie'>, opts: Pick<DemandeDeTroc, 'giveArticle' | 'getStockId'>): { effet: Required<Pick<ActiveEffect, 'disponibiliteAuTroc'>>; article: IdDArticle }[] {
  const portes = effectifDeLaCompagnie(s, m.compagnie).flatMap((h) => effetsAgissants(h).flatMap((e) => (e.disponibiliteAuTroc ? [e as typeof e & Required<Pick<ActiveEffect, 'disponibiliteAuTroc'>>] : [])));
  return ([[-1, opts.getStockId], [1, opts.giveArticle]] as const).flatMap(([crans, article]) => {
    const duSens = portes.filter((e) => e.disponibiliteAuTroc.crans === crans);
    const effet = duSens.find((e) => e.disponibiliteAuTroc.article === article) ?? duSens.find((e) => e.disponibiliteAuTroc.article === undefined);
    return effet ? [{ effet, article }] : [];
  });
}

/** Les crans que ces effets donnent à chaque bien du Troc `opts`. ADE3 34 l.47 */
const cransDuTroc = (s: Jeu, m: Pick<MerchantState, 'compagnie'>, opts: Pick<DemandeDeTroc, 'giveArticle' | 'getStockId'>): CransDuTroc =>
  effetsDuTroc(s, m, opts).reduce((crans, { effet: { disponibiliteAuTroc: { crans: n } } }) => (n < 0 ? { ...crans, recu: n } : { ...crans, donne: n }), { donne: 0, recu: 0 });

/** Devis de Troc (LDB 59 l.64-76) : combien d'unités du bien DONNÉ contre `getCount` unités
 *  du bien ACQUIS. Constitue « deux lots de valeur approximativement équivalente » (prix
 *  listés à la version de Taille de chaque bien `sizes`, au prix qu'il paraît valoir, l.66) puis applique le RATIO de rareté (`barterRatio`) des
 *  Disponibilités décalées de `crans`. null si un
 *  prix manque OU si l'un des deux biens est hors du commerce ordinaire (`barterRefusal`). */
export function barterQuote(
  giveT: TrappingData | undefined, getT: TrappingData | undefined, getCount: number, visite?: CotationDeLaVisite, cat: Catalogue = catalogueDuProcessus(),
  tailles: FacteursDeTailleDuTroc = { donne: 1, recu: 1 }, specs: SpecsDuTroc = {}, crans: CransDuTroc = { donne: 0, recu: 0 },
): BarterQuote | null {
  if (!giveT || !getT) return null;
  const givePrice = prixListeDuBien(giveT, specs.donne, cat) * tailles.donne * facteurDuBien(giveT, visite);
  const getPrice = prixListeDuBien(getT, specs.recu, cat) * tailles.recu * facteurDuBien(getT, visite);
  if (givePrice <= 0 || getPrice <= 0) return null;
  if (!isTradable(giveT.availability) || !isTradable(getT.availability)) return null;
  const giveAv = disponibiliteDecalee(giveT.availability, crans.donne), getAv = disponibiliteDecalee(getT.availability, crans.recu);
  const ratio = barterRatio(giveAv, getAv, cat);
  const giveValue = getCount * getPrice * (ratio.give / ratio.get);
  return { ratio, giveAv, getAv, giveCount: Math.max(1, Math.ceil((giveValue * unitesDuLot(giveT)) / givePrice)) };
}

/** La clé d'article (`IdDArticle`) d'un objet du catalogue porté, que le groupe y reconnaît (`modeleSu`) : son objet et sa
 *  spécialisation (`refKey`). */
function articleDeLObjet(i: ItemInstance): IdDArticle | undefined {
  const id = modeleSu(i);
  return id === undefined ? undefined : refKey(id, i.spec);
}

/** L'objet `i` de `hero` se cède-t-il au Troc : ni détruit, ni porté ni tenu (`isHeld`), ni l'équipement d'un franc-tireur (`estIncessible`) ? */
const cedable = (hero: Combatant, i: ItemInstance, cat: Catalogue): boolean => !i.destroyed && !isHeld(hero, i) && !i.propreAuFranc && !estIncessible(hero, i, cat);

/** Les unités de l'article `article` que `hero` cède au Troc, jusqu'à `n`, par uid d'objet : prises à ses cédables
 *  (`exemplairesCedables`). MyEdO/game#5571 */
function unitesCedees(hero: Combatant, article: IdDArticle, n: number, s: Pick<Jeu, 'gameTime' | 'merchant'>, cat: Catalogue): Record<string, number> {
  const cedables = new Set(exemplairesCedables(hero, article, s, cat));
  return prisesDesObjets([hero], (i) => cedables.has(i), n)[hero.id] ?? {};
}

/** Exemplaires CÉDABLES (`cedable`) au Troc de l'article `article` (`IdDArticle`) chez un héros : de la Taille du premier, dont le prix est
 *  celui de sa version (ADE II 12 l.106), et du prix qu'il paraît valoir (`facteurFeint`), le plus élevé d'abord ; les répliques à part, après. */
function exemplairesCedables(hero: Combatant, article: IdDArticle, s: Pick<Jeu, 'gameTime' | 'merchant'>, cat: Catalogue): ItemInstance[] {
  const feint = (i: ItemInstance): number => facteurFeint(i, s);
  const tous = objetsAuMonde(hero).filter((i) => articleDeLObjet(i) === article && cedable(hero, i, cat)).sort((a, b) => Number(!!a.replique) - Number(!!b.replique) || feint(b) - feint(a));
  return tous.filter((i) => i.sizeFor === tous[0].sizeFor && feint(i) === feint(tous[0]) && i.replique === tous[0].replique);
}

/** L'exemplaire de l'article `article` que `hero` cède au Troc (choix `marchand.trocCeder`) : le premier des
 *  cédables. */
export function exemplaireCede(hero: Combatant, article: IdDArticle, s: Pick<Jeu, 'gameTime' | 'merchant'>, cat: Catalogue = catalogueDuProcessus()): IdDObjet {
  return garanti(exemplairesCedables(hero, article, s, cat)[0], article, 'exemplaire cédable').uid;
}

/** Un bien cédable au Troc : un article (`IdDArticle`) chez un héros, avec ses unités, et ce qui refuse de le céder
 *  (hors du commerce ordinaire, ou sans prix listé chiffré). */
export interface OptionDeTroc { heroId: string; article: IdDArticle; label: string; count: number; refus: RaisonDuRefus | null }

/** Biens cédables au Troc (LDB 59 l.64-76) par (membre de la compagnie de la visite `m`, trapping), hors la bourse — SOURCE UNIQUE de
 *  l'écran de Troc et du choix `marchand.trocCeder`. MyEdO/game#5251 ; MyEdO/game#5214 */
export function optionsDeTroc(s: Jeu, m: MerchantState, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus()): OptionDeTroc[] {
  const out: OptionDeTroc[] = [];
  for (const h of effectifDeLaCompagnie(s, m.compagnie)) {
    const articles = new Set((h.items ?? []).flatMap((it) => {
      const article = !it.money && cedable(h, it, cat) ? articleDeLObjet(it) : undefined;
      return article ? [article] : [];
    }));
    for (const article of articles) {
      const { id, spec } = parseRefKey(article);
      const trapping = resolveTrapping(id);
      if (!trapping) continue;
      const cedables = exemplairesCedables(h, article, s, cat);
      const refus = (cedables[0] && refusDePrendreALHomme(s, h, [cedables[0]])) ?? refusDuBienDeTroc(trapping, { s, m }, cat) ?? refusDeLaReplique(cedables[0], trapping, m, cat) ?? (prixListeDuBien(trapping, spec, cat) * (cedables[0] ? facteurFeint(cedables[0], s) : 1) > 0 ? null : { motif: 'trocSansPrix' });
      const label = spec ? refLabel('trappings', { id, spec }, undefined, cat) : trapping.label;
      out.push({ heroId: h.id, article, label, count: unitesDuTrapping([{ items: cedables }], undefined), refus });
    }
  }
  return out;
}

export type DemandeDeTroc = { giveHeroId: string; giveArticle: IdDArticle; getStockId: string; getCount?: number };
/** Devis d'un Troc : `refus` = la raison affichée, `null` quand le devis existe et que le Troc passe. */
export type DevisDeTroc = ({ refus: null; quote: BarterQuote } | { refus: RaisonDuRefus; quote: BarterQuote | null }) & { getCount: number; max: number };

/** Devis d'un Troc (LDB 59 l.64-76) — son refus tombe dans `troquerLesObjets`, lu par l'écran. */
export function devisDeTroc(
  m: MerchantState, s: Jeu, opts: DemandeDeTroc, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus(),
): DevisDeTroc {
  const getCount = Math.max(1, Math.floor(opts.getCount ?? 1));
  const cede = parseRefKey(opts.giveArticle);
  const donne = resolveTrapping(cede.id);
  const ficheRecue = ficheDeLArticle(opts.getStockId, cat);
  const recu = ficheRecue && sousLOffre(opts.getStockId, ficheRecue, m.offre, cat);
  const specs = { donne: cede.spec, recu: parseRefKey(opts.getStockId).spec };
  const hero = placeDuHeros(s, opts.giveHeroId) && membreParId(s, opts.giveHeroId);
  const cedables = hero ? exemplairesCedables(hero, opts.giveArticle, s, cat) : [];
  const refused = (hero && cedables[0] ? refusDePrendreALHomme(s, hero, [cedables[0]]) : null) ?? (hero && recu ? refusDEquiperLHomme(s, hero, [{ kind: kindOf(recu.categorie) }]) : null) ?? refusDuBienDeTroc(donne, { s, m }, cat) ?? refusDuBienDeTroc(recu, { s, m }, cat);
  const tailles = { donne: cedables[0] ? facteurDePrixDeLObjet(cedables[0], cat) * facteurFeint(cedables[0], s) : 1, recu: recu ? facteurDePrixALaNaissance(recu, hero?.size, cat) : 1 };
  const quote = refused ? null : barterQuote(donne, recu, getCount, { s, m }, cat, tailles, specs, cransDuTroc(s, m, opts));
  const stockQty = m.stock.find((l) => l.id === opts.getStockId)?.qty ?? 0;
  const valeurCedee = donne && quote ? lotsDeLObjet({ qty: quote.giveCount }, donne) * tailles.donne * prixListeDuBien(donne, cede.spec, cat) : 0;
  const dispo = unitesDuTrapping([{ items: cedables }], undefined);
  const label = donne ? (cede.spec ? refLabel('trappings', cede, undefined, cat) : donne.label) : opts.giveArticle;
  const refus = refused ?? (donne && refusDeLaReplique(cedables[0], donne, m, cat)) ?? (!quote ? { motif: 'trocSansPrix' }
    : dispo < quote.giveCount ? { motif: 'trocExige', n: quote.giveCount, objet: dataLabel(label), dispo }
    : stockQty < getCount ? { motif: 'trocSansStock' }
    : refusDeLaContrepartie(contrepartieDeLEtal(s, m), fromBrass(Math.round(valeurCedee))));
  const max = Math.max(1, stockQty); // borne de la quantité acquise : le stock du marchand, plancher 1
  return refus == null && quote ? { refus: null, quote, getCount, max } : { refus: refus ?? { motif: 'trocSansPrix' }, quote, getCount, max };
}

/** La demande du Troc composé dans l'échoppe `m` ; `null` : le bien cédé ou l'article acquis manque. */
export function demandeDuTroc(m: MerchantState): DemandeDeTroc | null {
  const b = m.troc;
  return b?.cede && b.recu ? { giveHeroId: b.cede.heroId, giveArticle: b.cede.article, getStockId: b.recu, getCount: b.quantite } : null;
}

/** Exécute le Troc composé (LDB 59 l.64) : le héros cédant donne les unités du devis (`devisDeTroc`), SANS argent,
 *  contre les exemplaires acquis du stock, puis le brouillon se vide. Le choix `marchand.troquer` n'est admis que sur un
 *  devis sans refus. */
function troquerLesObjets(get: Get, set: Set): void {
  const s = get();
  const cat = s.catalogue;
  const m = garanti(s.merchant, 'marchand', 'échoppe ouverte');
  const opts = garanti(demandeDuTroc(m), m.entityId, 'troc composé');
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  const v = devisDeTroc(m, s, opts, resolveTrapping, cat);
  const quote = garanti(v.quote, opts.getStockId, 'devis du troc');
  const { getCount } = v;
  const hero = garanti(membreParId(s, opts.giveHeroId), opts.giveHeroId, 'troc — héros cédant');
  const cedes = unitesCedees(hero, opts.giveArticle, quote.giveCount, s, cat);
  const contexte = contexteDeNaissanceDObjet(hero, cat);
  const acquis = Array.from({ length: getCount }, () => objetDeLArticle(opts.getStockId, s.forgerUnId, contexte, m.offre, cat)).filter((i) => i !== null).map((i) => ecrireLeGrimoire(i, jetsDeLIdentite(i.uid), cat));
  const newStock = m.stock.map((l) => (l.id === opts.getStockId ? { ...l, qty: l.qty - getCount } : l));
  const source = { libelle: t('mf.troc') };
  const faits: Applique = [];
  const receveur = contrepartieDeLEtal(s, m)?.receveur;
  if (receveur) {
    const parts = Object.fromEntries(Object.entries(cedes).map(([uid, n]) => [mettreAPart(get, set, hero.id, uid, n), n]));
    const { patch, faits: transfert } = patchDuTransfert(get(), objetsPris(garanti(membreParId(get(), hero.id), hero.id, 'troc — héros cédant'), parts).map((i) => ({ de: hero.id, vers: receveur.id, lot: [i] })), cat, source);
    set(patch);
    faits.push(...transfert);
  }
  const cedant: Combatant = structuredClone(garanti(membreParId(get(), hero.id), hero.id, 'troc — héros cédant'));
  if (!receveur) retirerLesUnites(cedant, cedes, faits, source, cat); // biens cédés
  const preneur = acquis.reduce((porteur, objet) => avecObjet(porteur, objet, cat), cedant); // biens acquis
  if (acquis.length) faits.push(entreeDeFait(preneur, faitDePossession(preneur, objetPossede(acquis[0], cat), acquis.reduce((u, i) => u + unitesDeLObjet(i), 0)), source));
  for (const { effet, article } of effetsDuTroc(get(), m, opts)) effet.disponibiliteAuTroc.article = article;
  set(touchActors(get()));
  set((s) => {
    const eid = s.merchant!.entityId;
    const persisted = s.merchantStocks[eid];
    return {
      ...ecrireLesPorteurs(s, { [opts.giveHeroId]: () => structuredClone(preneur.items ?? []) }, cat),
      merchant: { ...s.merchant!, stock: newStock, troc: null },
      merchantStocks: { ...s.merchantStocks, [eid]: { ...persisted, stock: newStock, rolledAt: persisted?.rolledAt ?? s.gameTime } },
    };
  });
  get().ecrireAuJournal(faits);
}

/** Le héros qui porte l'objet `uid` (`porteurDeLObjet`), lu à sa place (`membreParId`, MyEdO/game#5251), et cet objet ;
 *  `undefined` hors des héros. */
function objetDUnMembre(s: Jeu, uid: string): { heros: Combatant; item: ItemInstance } | undefined {
  const id = porteurDeLObjet(s, uid);
  const heros = id !== undefined && placeDuHeros(s, id) ? membreParId(s, id) : undefined;
  const item = heros?.items?.find((i) => i.uid === uid);
  return heros && item ? { heros, item } : undefined;
}

/** Retire de leurs porteurs les instances vendues `vendues` (`retirerLesUnites`), dit dans `a`, sous `source`, le fait de
 *  possession de chaque vendeur, et rend le patch qui écrit leurs objets (`ecrireLesPorteurs`). */
function removeSold(s: Jeu, vendues: readonly LigneDeVente[], a: Applique, source: SourceDuFait, cat: Catalogue): ReturnType<typeof ecrireLesPorteurs> {
  return ecrireLesPorteurs(s, tableTotale([...new Set(vendues.map((l) => l.hero.id))], (id) => {
    const vendeur: Combatant = structuredClone(garanti(membreParId(s, id), id, 'vendeur'));
    retirerLesUnites(vendeur, Object.fromEntries(vendues.filter((l) => l.hero.id === id).map((l) => [l.it.uid, unitesDeLObjet(l.it)])), a, source, cat);
    return () => structuredClone(vendeur.items ?? []);
  }), cat);
}

/** La compagnie qui tient en contrepartie l'étal de la visite `m` (`placeServiceMerchantId`), face à la compagnie qui le
 *  visite (`m.compagnie`), et son receveur : celle qui tient l'étal (`compagnieQuiTientLeNoeud`), sauf la compagnie qui
 *  visite ou, d'un tenant faction, quand la compagnie qui visite en est ; aucune d'un marchand de scène. Le receveur est le
 *  héros tenant debout, sinon qui touche pour elle (`tresorierDeLaCompagnie`) ; `undefined` : personne n'est debout. Lue
 *  par la vente, l'achat, le Troc et la réparation. PUR. Lustria 85 l.7 ; LDB 59 l.54 ; MyEdO/game#7016 ; MyEdO/game#7022 */
export function contrepartieDeLEtal(s: Jeu, m: Pick<MerchantState, 'entityId' | 'compagnie'>): { compagnie: Designe; receveur: Combatant | undefined } | undefined {
  const etal = (s.worldMap?.places ?? []).flatMap(noeudsDuLieu)
    .filter((ref): ref is Required<RefDeLieu> => ref.etablissement !== undefined).find((ref) => placeServiceMerchantId(ref) === m.entityId);
  const tenant = etal ? tenantDe(s, etal) : null;
  const compagnie = etal && compagnieQuiTientLeNoeud(s, etal);
  if (!tenant || compagnie === undefined || compagnie === m.compagnie
    || ('faction' in tenant && compagnieParId(s, m.compagnie)?.faction === tenant.faction.id)) return undefined;
  const debout = membresDebout(s, compagnie);
  return { compagnie: designeLaCompagnie(s, compagnie), receveur: debout.find((h) => 'heros' in tenant && h.id === tenant.heros.id) ?? (debout.length ? tresorierDeLaCompagnie(s, compagnie) : undefined) };
}

/** Le refus d'un marché de `montant` à l'étal de la contrepartie `contrepartie` (`contrepartieDeLEtal`) : personne de
 *  debout pour recevoir, ou, `insolvable`, sa bourse ne le paie pas ; `null` : il se conclut. MyEdO/game#7016 */
function refusDeLaContrepartie(contrepartie: ReturnType<typeof contrepartieDeLEtal>, montant: Money, insolvable = false): RaisonDuRefus | null {
  return contrepartie && (!contrepartie.receveur || insolvable) ? { motif: 'contrepartieInsolvable', compagnie: dataLabel(contrepartie.compagnie.nom), montant } : null;
}

/** Les unités de la compagnie de la visite `m` que son étal reprend (`unitesAVendre`), au marché conclu (`facteurDeVente`). PUR. */
export const unitesDeLEtal = (s: Jeu, m: MerchantState, cat: Catalogue): UniteAVendre[] => unitesAVendre(s, m, effectifDeLaCompagnie(s, m.compagnie), facteurDeVente(m), cat);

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
      ? refusDeLaContrepartie(contrepartie, total, !!contrepartie && refusDuMontant(s, total, cotisationDeLaCompagnie(s, contrepartie.compagnie.id)) !== null)
      : (lignes.find((l) => sellRefusal(l.it, resolveTrapping, undefined, cat) === null) ?? unites[0])?.refus ?? { motif: 'rienAVendre' },
  };
}

/** L'inspection que le marchand de la visite fait d'un objet au prix feint (`prixFeint.reperage`) que le `geste` lui cède : la
 *  première, s'il a le Talent requis. ISS 13 l.39 */
function etapeDInspection(s: Jeu & CatalogueDeLaPartie, geste: 'vente' | 'troc'): BuiltCascadeStep | undefined {
  const { merchant: m, catalogue: cat } = s;
  const marchand = m && ficheDuMarchand(s, m);
  if (!marchand) return undefined;
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  const troc = geste === 'troc' ? demandeDuTroc(m) : null;
  const cedant = troc && membreParId(s, troc.giveHeroId);
  const cedes = geste === 'vente' ? devisDeVente(m, s, resolveTrapping, cat).lignes.flatMap((l) => (l.refus ? [] : [l.it]))
    : troc && cedant ? objetsPris(cedant, unitesCedees(cedant, troc.giveArticle, devisDeTroc(m, s, troc, resolveTrapping, cat).quote?.giveCount ?? 0, s, cat)) : [];
  const feint = cedes.find(({ prixFeint: p }) => p?.reperage && (p.jusquA ?? Infinity) > s.gameTime && p.inspecte?.[m.entityId] === undefined
    && (!p.reperage.talent || hasTalent(marchand, p.reperage.talent.id, cat)));
  const reperage = feint?.prixFeint?.reperage;
  if (!feint || !reperage) return undefined;
  const { skill, characteristic, difficulty } = reperage;
  return monoStep({
    id: `${MERCHANT_INSPECTION_KIND}-${m.entityId}-${feint.uid}`, kind: MERCHANT_INSPECTION_KIND,
    label: composeRollLabel(undefined, feint.label, { skill, characteristic }, cat),
    actor: marchand, ligne: { test: designeGaranti({ skill, characteristic }, marchand.id) }, difficulty,
    stake: stakeRef('flux', 'marchand-inspecter', undefined, cat), meta: { aEvaluer: feint.uid, mode: geste },
  }, cat);
}

/** Le marchand de la visite inspecte-t-il d'abord ce que le `geste` lui cède ? Son Test ouvert conclut le geste, ou l'arrête. */
function inspecterDAbord(get: Get, set: Set, geste: 'vente' | 'troc'): boolean {
  const step = etapeDInspection(get(), geste);
  if (step) ouvrirLEtape(get, set, step, t('mf.inspection'));
  return !!step;
}

/** Conclut la vente du panier (parité achat/`payerLesAchats`) : crédite le devis `devisDeVente` au porteur de chaque objet, ou en parts à la compagnie (`partsDuGain`) pour ce que porte un franc-tireur, et pour tout sous la règle `solde-des-hommes-de-main`, honore la négociation
 *  de vente, et compte à chaque porteur ce que son receleur a écoulé (`recelDuHeros`), à la compagnie ses exemplaires à cours (`Compagnie.ventes`). À l'étal d'une contrepartie (`contrepartieDeLEtal`), elle paie chaque gain de sa cotisation
 *  (`payerUnHerosDeLaCompagnie`), puis chaque instance vendue, seule, passe à son receveur (`patchDuTransfert`) ; sinon les
 *  objets sortent de leurs porteurs. MyEdO/game#7016 */
function vendreLeLot(get: Get, set: Set): void {
  const s = get();
  const cat = s.catalogue;
  const m = garanti(s.merchant, 'marchand', 'échoppe ouverte');
  const devis = devisDeVente(m, s, objetDuNarratif(s.campaignNarratif, cat), cat);
  const vendues = devis.lignes.filter((l) => !l.refus);
  const gainByHero: Record<string, Money> = {};
  const enCommun = regle('solde-des-hommes-de-main', cat);
  const unites = devis.unites.filter((u) => !u.refus);
  for (const l of [...vendues, ...unites]) {
    const parts = enCommun || francTireur(l.hero, cat) ? partsDuGain(s, l.gain, cotisationDeLaCompagnie(s, m.compagnie, entiteDuMarchand(s, m)?.merchant?.portee)) : { [l.hero.id]: l.gain };
    for (const [heroId, part] of Object.entries(parts)) if (toBrass(part) > 0) gainByHero[heroId] = moneyAdd(gainByHero[heroId] ?? fromBrass(0), part);
  }
  const source = { libelle: t('mf.vente') };
  const faits: Applique = [];
  const contrepartie = contrepartieDeLEtal(s, m);
  for (const heroId of new Set(vendues.map((l) => l.hero.id))) {
    const recel = recelDuHeros(s, m, heroId, objetsAuLot(s, m, heroId), objetDuNarratif(s.campaignNarratif, cat), cat);
    const brass = [...recel?.valeurs.values() ?? []].reduce((n, v) => n + v, 0);
    if (recel && brass > 0) noterLeRecel(get, set, recel.receleur, heroId, brass);
  }
  const ventes = ventesAvec(s, m.compagnie, new Set(vendues.map((l) => l.it.uid)), objetDuNarratif(s.campaignNarratif, cat));
  if (ventes) set((e) => ({ compagnies: avecLaCompagnie(e.compagnies, m.compagnie, (c) => ({ ...c, ventes })) }));
  if (!contrepartie) {
    const retrait = removeSold(get(), vendues, faits, source, cat);
    set((e) => ({ merchant: e.merchant ? { ...e.merchant, sellCart: [], bargainSellUsed: true } : e.merchant, ...retrait }));
  }
  faits.push(...cederLesUnites(get, set, unites, contrepartie?.receveur, source));
  for (const [heroId, g] of Object.entries(gainByHero)) {
    if (contrepartie) {
      const debits = garanti(payerUnHerosDeLaCompagnie(get, set, contrepartie.compagnie.id, heroId, g, 'achat'), heroId, 'vente payée (`devisDeVente`)');
      faits.push(...faitsDuMouvement(get(), debits, -1, source));
    } else creditBourse(get, set, heroId, g);
    const vendeur = garanti(membreParId(get(), heroId), heroId, 'vendeur');
    faits.push(entreeDeFait(vendeur, faitDArgent(vendeur, toBrass(g)), source));
  }
  if (contrepartie) {
    const receveur = garanti(contrepartie.receveur, contrepartie.compagnie.id, 'receveur de la vente (`devisDeVente`)');
    const { patch, faits: transfert } = patchDuTransfert(get(), vendues.map((l) => ({ de: l.hero.id, vers: receveur.id, lot: [l.it] })), cat, source);
    set((e) => ({ merchant: e.merchant ? { ...e.merchant, sellCart: [], bargainSellUsed: true } : e.merchant, ...patch }));
    faits.push(...transfert);
  }
  get().ecrireAuJournal(faits);
}

/** Coût de réparation d'un objet endommagé (LDB 63 l.62 ; LDB 62 l.133), ou de l'ajustement d'une armure au héros `pour`
 *  (ADE3 22 l.27), au prix des matériaux du lieu (LSS 41 l.101) — SOURCE UNIQUE lue par `reparerLObjet` et l'écran du
 *  marchand. */
export function coutDeReparation(s: EtatDuMarche, item: ItemInstance, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus(), pour?: Combatant): Money {
  const fiche = ficheDObjetPorte(item, resolveTrapping) ?? catalogEntryOf(item.trappingId ?? '', cat);
  const su = telQueSu(item);
  return fromBrass(coutDesMateriaux(s, itemRepairCostBrass(item, fiche && item.nomTu === undefined ? listedBrassOf(fiche, cat) * facteurDePrixDeLObjet(su, cat) : 0, cat, pour)));
}

/** Qui paie le travail d'un artisan pour l'objet de `hero` à l'étal de la visite `m` : lui, ou la cotisation de sa compagnie s'il tient sa
 *  bourse (`tientSaBourse`) et ne le commande pas lui-même (`piloteIAAgit`). MyEdO/game#7875 */
const cotisationDuTravail = (s: Jeu, m: Pick<MerchantState, 'compagnie'>, hero: Combatant): Cotisation | undefined =>
  (tientSaBourse(s, hero) && !piloteIAAgit(hero.id) ? cotisationDeLaCompagnie(s, m.compagnie) : { heros: hero.id });

/** Refus de réparer `item`, ou de l'ajuster au héros `pour`, aux frais de qui paie (`cotisationDuTravail`) : la raison affichée, ou `null`. Tombe dans
 *  `reparerLObjet`, lu par l'écran. */
export function refusDeReparation(s: Jeu, m: Pick<MerchantState, 'compagnie'>, hero: Combatant, item: ItemInstance, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus(), pour?: Combatant): RaisonDuRefus | null {
  return refusDuMontant(s, coutDeReparation(s, item, resolveTrapping, cat, pour), cotisationDuTravail(s, m, hero)) && { motif: pour ? 'bourseInsuffisantePourLAjustement' : 'bourseInsuffisantePourLaReparation', objet: dataLabel(item.label) };
}

/** Chaque travail d'un artisan pour un membre de la compagnie de la visite `m` (MyEdO/game#5251 ; MyEdO/game#5214), sous sa
 *  clé `cle` (`cleDuTravail`) : un objet abîmé à réparer, ses engins de siège compris (`exemplairesDuHeros`), une armure qui va mal à son porteur à lui ajuster (`pour`, `essaiPour`) ; avec ce
 *  qui le refuse : une arme réduite à l'état improvisé (`isRepairable`), le bien d'un homme de main (`refusDePrendreALHomme`), puis la bourse de son porteur
 *  (`refusDeReparation`). ADE3 22 l.27 */
export function objetsAReparer(s: Jeu, m: MerchantState, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus()): { cle: string; hero: Combatant; item: ItemInstance; pour?: Combatant; refus: RaisonDuRefus | null }[] {
  const contrepartie = contrepartieDeLEtal(s, m);
  const refusDuPrix = (hero: Combatant, item: ItemInstance, pour?: Combatant) =>
    refusDePrendreALHomme(s, hero, [item]) ?? refusDeReparation(s, m, hero, item, resolveTrapping, cat, pour) ?? refusDeLaContrepartie(contrepartie, coutDeReparation(s, item, resolveTrapping, cat, pour));
  return effectifDeLaCompagnie(s, m.compagnie).flatMap((hero) => exemplairesDuHeros(s, hero).flatMap((item) => [
    ...(degatsSubis(item) > 0 ? [{ cle: cleDuTravail(item.uid, false), hero, item, refus: isRepairable(item) ? refusDuPrix(hero, item) : { motif: 'irreparable' as const, objet: dataLabel(item.label) } }] : []),
    ...(essaiPour(item, hero, cat) === 'mal' ? [{ cle: cleDuTravail(item.uid, true), hero, item, pour: hero, refus: refusDuPrix(hero, item, hero) }] : []),
  ]));
}

/** Le travail `cle` d'un artisan (`objetsAReparer`) — armure (LDB 63 l.62 ; ADE3 22 l.27) OU arme (LDB 62 l.133), au coût
 *  `coutDeReparation`, aux frais de qui paie (`cotisationDuTravail`). Le choix `marchand.reparer` ne l'admet que sans refus. */
function reparerLObjet(get: Get, set: Set, cle: IdDeTravail): void {
  const s = get();
  const cat = s.catalogue;
  const etal = garanti(s.merchant, 'marchand', 'échoppe ouverte');
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  const { hero, item, pour } = garanti(objetsAReparer(s, etal, resolveTrapping, cat).find((o) => o.cle === cle), cle, 'travail de l’artisan');
  const cout = coutDeReparation(s, item, resolveTrapping, cat, pour);
  const debits = garanti(payFromGroup(get, set, cout, { motif: 'reparation' }, cotisationDuTravail(s, etal, hero)), cle, 'réparation payée (`objetsAReparer`)');
  const contrepartie = contrepartieDeLEtal(s, etal);
  set((s) => ecrireLExemplaire(s, hero.id, item.uid, (it) => remettreEnEtat(it, cat, undefined, pour), cat));
  const source = { libelle: t(pour ? 'mf.ajustement' : 'mf.reparation') };
  get().ecrireAuJournal([
    ...encaisserALEtal(get, set, contrepartie, debits, cout, source),
    entreeDeFait(hero, pour ? faitDObjet(hero, objetTenu(item), 'ajustee') : faitDObjet(hero, objetTenu(item), 'reparee')),
  ]);
}

/** Ouvre le Marchandage des négociateurs `negociateurs` contre l'`opposant`, dont le jet tombe au lot
 *  (`genererLeMarchandage`), pour la `contrepartie`. LDB 59 l.43 */
export function ouvrirMarchandage(get: Get, set: Set, contrepartie: ContrepartieDeMarchandage, opposant: OpposantDeMarchandage, negociateurs: Combatant[]): void {
  ouvrirLeLot(get, set, { cible: 'marchandage', contrepartie, opposant, negociateurs: negociateurs.map((h) => h.id) }, contrepartie.titre);
}

/** La Difficulté du Marchandage de l'échoppe ouverte : sous « Tenir les comptes », à l'achat, celle de l'article le plus cher du panier
 *  au-dessus du Statut de l'acheteur (`difficulteAuDessusDuStatut`). LDB 59 l.11 ; MyEdO/game#8017 */
function difficulteDuMarchandage(s: EtatDeLEtal, mode: ModeDeMarche | undefined): Difficulty {
  const { merchant: m, catalogue: cat } = s;
  if (!m || mode !== 'achat' || !marketRule(entiteDuMarchand(s, m), 'tenirComptes', cat)) return DIFFICULTE_PAR_DEFAUT;
  const contexte = contexteDAchat(s, m, cat);
  const acheteur = acheteurDe(contexte, cat);
  const prix = m.cart.filter((c) => !c.commande).flatMap((c) => Array.from({ length: c.qty }, (_, rang) => {
    const entry = ficheDuRayon(m, c.id, cat);
    return entry ? listedBrassOf(entry, cat) * facteurDeLaTaille(c.id, tailleDeLArticle(c.id, destinataireDe(contexte, c, rang) ?? contexte.party[0], cat), cat) : 0;
  }));
  return acheteur ? difficulteAuDessusDuStatut(acheteur, Math.max(0, ...prix), cat) : DIFFICULTE_PAR_DEFAUT;
}

/** Le jet de l'opposant, puis l'étape de Marchandage (`etapeDeMarchandage`) des négociateurs, soutenus par le groupe, porte
 *  UNIQUE des deux contreparties (marchand, billet). La fiche du marchand ou du vendeur lui vaut ses Psychologies envers celui qui marchande
 *  (`OpposedFreeze.selonLeJeteur`). LDB 59 l.43 ; LDB 12 l.187-200 ; EDO 09 l.67 ; LDB 21 l.19, l.39 */
function genererLeMarchandage(s: EtatDeLEtal, { contrepartie, opposant, negociateurs }: ContextesDeLot['marchandage'], tirer: TirerAuLot): RenduDuLot {
  const cat = s.catalogue;
  const { titre, ...c } = contrepartie;
  const membresDe = (etat: Jeu) => negociateurs.map((id) => garanti(porteurParId(etat, id), id, 'négociateur'));
  const membres = membresDe(s);
  const pnj = c.kind === 'billet' ? (c.vendeur === undefined ? undefined : vendeurAuPreset(s, c.vendeur)) : s.merchant ? ficheDuMarchand(s, s.merchant) : undefined;
  const marchandeur = pnj && marchandeurDuGroupe(membres, cat);
  const envers = (de: Combatant, h: Combatant) => modificateursSociauxPsy(de, sourceCombattant(h), cat);
  const jet = jetDeLOpposant(opposant, tirer, cat, pnj && marchandeur && envers(pnj, marchandeur));
  const selonLeJeteur = pnj && Object.fromEntries(membres.map((h) => [h.id, h === marchandeur ? jet : oppositionEnvers(jet, opposant.valeur, envers(pnj, h), cat)]));
  const meta = {
    ...(c.kind === 'marchand' ? { mode: c.mode } : { routeId: c.routeId, vehicule: c.vehicule, depuis: c.depuis }),
    opposed: { ...oppositionDuMarchand(jet, opposant.label), ...(selonLeJeteur ? { selonLeJeteur } : {}) },
  };
  return { poser: (get, set) => {
    const la = get();
    ouvrirLEtape(get, set, etapeDeMarchandage(la, membresDe(la), MERCHANT_BARGAIN_KIND, titre, combatStakeRef(MERCHANT_BARGAIN_KIND, undefined, la.catalogue), meta, {}, la.catalogue, sansLesHais(la, pnj, la.party), difficulteDuMarchandage(la, c.kind === 'marchand' ? c.mode : undefined), pnj), titre);
  } };
}

/** Le refus d'un Marchandage qu'aucun des `membres` ne peut tenter ; `null` sinon. LDB 59 l.43 */
export const refusSansNegociateur = (membres: readonly Combatant[], cat: Catalogue): RaisonDuRefus | null =>
  (membres.some((h) => peutTenter(h, { skill: { id: 'marchandage' }, characteristic: 'sociabilite' }, cat)) ? null : { motif: 'sansNegociateur' });

/**
 * Raison du refus de Marchandage pour le `mode` demandé, ou `null` si le Test peut être lancé.
 * LDB 59 l.7, l.43
 */
export function refusDeMarchandage(s: Jeu, m: MerchantState, mode: ModeDeMarche, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (sansMarchandage(entiteDuMarchand(s, m), cat)) return { motif: 'marchandageOte' };
  if (m.soured) return { motif: 'marchandMefiant' };
  if (m.bargainLocked) return { motif: 'marchandageVerrouille' };
  if (mode === 'achat' ? m.bargainBuy : m.bargainSell) return { motif: 'dejaMarchande' };
  return refusSansNegociateur(sansLesHais(s, ficheDuMarchand(s, m), porteursDeLaVisite(s, m)), cat);
}

function marchanderLePrix(get: Get, set: Set, mode: ModeDeMarche): void {
  const s = get();
  const { merchant, catalogue: cat } = s;
  const m = garanti(merchant, 'marchand', 'échoppe ouverte');
  const arch = garanti(entreeDe('merchants', m.archetype, cat), m.archetype, 'marchandage');
  const pnj = ficheDuMarchand(s, m);
  ouvrirMarchandage(get, set, { kind: 'marchand', mode, titre: msg(mode === 'achat' ? 'out.bargainTitreAchat' : 'out.bargainTitreVente') }, { label: dataLabel(arch.label), valeur: arch.bargainSkill }, sansLesHais(s, pnj, porteursDeLaVisite(s, m)));
}

/** Ce que fait le Marchandage jeté `step`, le groupe défendant contre le jet figé de l'opposant (`VAINQUEUR_DU_GROUPE`) :
 *  son issue, que sa contrepartie fige ; la méfiance du marchand qui l'emporte de beaucoup ; et ce qu'il écrit, que sa
 *  fenêtre annonce avant la validation et que son application journalise : le prix que la variation fait aux prix du
 *  marchand (`bargainBuyFactor`, `bargainSellFactor`), aucun pour un billet, qui lit son palier (`prixParPassager`), ni
 *  pour une variation nulle, puis la méfiance. LDB 59 l.43, l.54 ; LDB 12 l.160 */
export function prixDuMarchandage(s: Jeu, step: CascadeStep, cat: Catalogue = catalogueDuProcessus()): { issue: BargainOutcome; mefiance: boolean; applique: Applique } {
  const jet = garanti(estJete(step.result) ? step.result : undefined, step.id, 'jet du Marchandage');
  const opp = garanti(oppositionDeLEtape(step, jet), step.id, 'opposition figée du Marchandage');
  const joueur = garanti(step.actorId ? porteurParId(s, step.actorId) : undefined, step.actorId, 'marchandeur');
  const issue = issueDuMarchandage({ attackerWins: VAINQUEUR_DU_GROUPE[opp.winner] === 'attaquant', netSL: opp.netSL }, hasBargainBonus(joueur, cat));
  const mode: ModeDeMarche | null = step.meta?.routeId !== undefined ? null : step.meta?.mode === 'vente' ? 'vente' : 'achat';
  // LDB 59 l.43 ; ADE3 34 l.19
  const mefiance = !!mode && !issue.won && !effetAgit(joueur, 'bonne-impression') && issue.drNet >= getTestPolicy(cat).paliers.stupefiant;
  const variation = mode ? variationDuMarchandage(issue, mode) : 0;
  return { issue, mefiance, applique: [
    ...(mode && variation ? [entreeDeFait(joueur, faitDePrix(joueur, variation, mode))] : []),
    ...(mefiance ? [{ sorte: 'mefiance' as const, marchand: garanti(step.meta?.opposed, step.id, 'opposant du Marchandage').attackerName }] : []),
  ] };
}

/** L'application du Marchandage jeté `step` : son issue figée sur sa contrepartie, les prix de la visite du marchand et
 *  sa méfiance, ou le billet (`marchandagesDeBillet`, EDO 09 l.67), et ce que `prixDuMarchandage` écrit. « Refuser le
 *  marché » (`step.chosen`) consomme le Marchandage : le billet garde son prix sans rabais, l'échoppe refuse le marché
 *  de ce côté (`refuserLeMarche`). LDB 59 l.43 ; CRB 028 l.182 */
function acquitterLeMarchandage(get: Get, set: Set, step: CascadeStep): Applique {
  const { issue, mefiance, applique } = prixDuMarchandage(get(), step, get().catalogue);
  const meta = step.meta ?? {};
  const refuse = step.chosen === 'refuser';
  if (meta.routeId !== undefined) {
    const cle = cleDeBillet(String(meta.routeId), String(meta.vehicule), String(meta.depuis));
    set((s) => ({ marchandagesDeBillet: { ...s.marchandagesDeBillet, [cle]: refuse ? issueDuMarchandage(null, false) : issue } }));
    return refuse ? [] : applique;
  }
  const mode: ModeDeMarche = meta.mode === 'vente' ? 'vente' : 'achat';
  set((s) => ({ merchant: s.merchant ? { ...s.merchant, ...(mode === 'vente' ? { bargainSell: issue } : { bargainBuy: issue }), soured: s.merchant.soured || mefiance } : s.merchant }));
  if (!refuse) return applique;
  refuserLeMarche(get, set, mode);
  return applique.filter((e) => 'sorte' in e && e.sorte === 'mefiance');
}

/** Talent « Détection d'artefact », id stable — LDB 10 l.334. */
const DETECT_TALENT = 'detection-d-artefact';

/** Compétence testée par CHAQUE mode de l'étape Évaluation/Détection, par id STABLE — SOURCE UNIQUE de ses refus et
 *  de son étape (`openAppraise`). Détection : Talent « Détection d'artefact » (`LDB 10 l.334`). Les Caractéristiques
 *  associées sont celles de `skills.json`. */
export const APPRAISE_SKILL = {
  evaluation: { skill: { id: 'evaluation' }, characteristic: 'intelligence' },
  detection: { skill: { id: 'intuition' }, characteristic: 'initiative' },
} as const satisfies Record<string, TestIds>;

/** Un mode de l'évaluation (`APPRAISE_SKILL`) : l'Évaluation (LDB 59 l.41) ou la Détection d'artefact (LDB 10 l.334). */
export type ModeDEvaluation = keyof typeof APPRAISE_SKILL;
/** Le mode d'`evaluerLObjet` appelé sans mode. */
export const MODE_D_EVALUATION_PAR_DEFAUT = 'evaluation' satisfies ModeDEvaluation;

/** Les porteurs du Talent dans `party` sans tentative de la Détection de `cible`, qui seuls touchent l'objet.
 *  LDB 10 l.334 */
const sansDetection = (party: readonly Combatant[], cible: CibleDeDetection, cat: Catalogue): Combatant[] =>
  party.filter((h) => hasTalent(h, DETECT_TALENT, cat) && !cible.detectTriedBy?.includes(h.id));

/** Ce que la Détection lit de sa cible (objet porté ou ligne de butin) : qui l'a déjà tentée. */
interface CibleDeDetection { label?: string; detectTriedBy?: readonly string[] }

/** Détection : le refus nomme le Talent, pas la Compétence — LDB 10 l.334. */
const appraiseNobody = (mode: ModeDEvaluation, cat: Catalogue): RaisonDuRefus => refusPersonneNePeutTenter(
  mode === 'detection' ? { action: refLabel('talents', { id: DETECT_TALENT }, undefined, cat) } : { skill: APPRAISE_SKILL[mode].skill });

/** Refus NOMMÉ d'une Évaluation que personne ne peut tenter (LDB 09 l.30) ; `null` sinon. Le geste de l'UI en dérive. */
export function appraiseRefus(party: Combatant[], cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return party.some((h) => peutTenter(h, APPRAISE_SKILL.evaluation, cat)) ? null : appraiseNobody('evaluation', cat);
}

/** Refus de la Détection d'artefact de `cible` : personne n'a le Talent, ou chacun de ses porteurs l'a déjà tentée
 *  sur elle ; `null` sinon. LDB 10 l.334 */
export function refusDeDetection(
  party: Combatant[], cible: CibleDeDetection & { label: string }, cat: Catalogue = catalogueDuProcessus(),
): RaisonDuRefus | null {
  const peut = (h: Combatant) => peutTenter(h, APPRAISE_SKILL.detection, cat);
  if (!sansDetection(party, {}, cat).some(peut)) return appraiseNobody('detection', cat);
  return sansDetection(party, cible, cat).some(peut) ? null : { motif: 'detectionDejaTentee', objet: dataLabel(cible.label) };
}

/** Ouvre l'Évaluation ou la Détection d'artefact de `aEvaluer` (`cibleAEvaluer`), objet d'inventaire ou ligne de butin
 *  encore en fenêtre : une étape de groupe, que le groupe tente à l'Évaluation, et les porteurs du Talent qui ne l'ont
 *  pas tentée à la Détection. LDB 59 l.41 ; LDB 10 l.334 ; LDB 12 l.187-200 */
function openAppraise(get: Get, set: Set, aEvaluer: IdDObjet | IdDeLigneDeButin, mode: ModeDEvaluation, cible: CibleDEvaluation): void {
  const { party, catalogue: cat } = get();
  const step = monoStep({
    id: idDansLaSequence(get, MERCHANT_APPRAISE_KIND, 'test'),
    kind: MERCHANT_APPRAISE_KIND,
    label: composeRollLabel(undefined, cible.label, APPRAISE_SKILL[mode], cat),
    groupe: { membres: mode === 'detection' ? sansDetection(party, cible, cat) : party },
    test: APPRAISE_SKILL[mode], ...(mode === 'detection' ? { contexte: 'artefactMagique' as const } : {}),
    difficulty: 'intermediaire',
    stake: stakeRef('flux', mode === 'detection' ? 'evaluation-detecter' : 'evaluation-evaluer', undefined, cat),
    meta: { aEvaluer, mode },
  }, cat);
  ouvrirLEtape(get, set, garanti(step, aEvaluer, 'étape d’évaluation (`refusDEvaluation`)'), dataLabel(cible.label));
}

/** Ce qu'évalue `evaluerLObjet` : l'objet qu'un héros porte (`objetDUnMembre`), sinon la ligne d'un butin encore en fenêtre
 *  (`butin` puis `victoire`) ; sa cible ouverte (`openAppraise`) et ce que lisent ses refus. `null` : l'uid ne désigne ni
 *  l'un ni l'autre. */
function cibleAEvaluer(s: Jeu & CatalogueDeLaPartie, uid: string, cat: Catalogue): { target: Parameters<typeof patchAppraiseTarget>[2]; cible: CibleDEvaluation; objet: ItemInstance } | null {
  const item = objetDUnMembre(s, uid)?.item;
  if (item) return { target: { itemUid: uid }, cible: { ...item, label: itemLabel(item, cat) }, objet: item };
  for (const scope of ['butin', 'victoire'] as const) {
    const ligne = ligneDuButin(s, scope, uid);
    if (ligne) return { target: { gear: { scope, uid } }, cible: cibleDeLaLigne(ligne), objet: objetsDeLaLigne(s, ligne)[0] };
  }
  return null;
}

/** Ce que lit le refus d'une Évaluation : le nom de la cible, la Détection déjà tentée et le jour de l'Évaluation
 *  manquée. */
type CibleDEvaluation = CibleDeDetection & { label: string; appraiseTriedDay?: number };

/** La cible d'Évaluation d'une ligne de butin : l'objet que son lot transfère, sinon son Effet d'origine, sous le nom de
 *  la ligne. */
export const cibleDeLaLigne = (g: LootGear): CibleDEvaluation => ({ ...(g.transfert ? g.transfert.lot[0] : g.effect), label: g.label });

/** Les jours qui restent, au jour `jour`, avant de retenter l'Évaluation manquée de `cible` (règle maison
 *  `marche-evaluation-delai-jours`) ; 0 : elle se retente. */
const joursAvantDeRetenter = (cible: Pick<CibleDEvaluation, 'appraiseTriedDay'>, jour: number, cat: Catalogue): number =>
  (cible.appraiseTriedDay === undefined ? 0 : Math.max(0, cible.appraiseTriedDay + Number(regle('marche-evaluation-delai-jours', cat)) - jour));

/** Refus de l'Évaluation (`evaluation`) ou de la Détection d'artefact (`detection`) de `cible` au jour `jour` : manquée trop
 *  récemment (règle maison `marche-evaluation-delai-jours`), personne ne peut la tenter (LDB 09 l.30), ou chaque
 *  détecteur l'a déjà tentée (LDB 10 l.334) ; `null` sinon. Le verbe et la fenêtre du butin le lisent. */
export function refusDEvaluation(
  party: Combatant[], cible: CibleDEvaluation, mode: ModeDEvaluation, jour: number, cat: Catalogue = catalogueDuProcessus(),
): RaisonDuRefus | null {
  if (mode === 'detection') return refusDeDetection(party, cible, cat);
  const jours = joursAvantDeRetenter(cible, jour, cat);
  return jours > 0 ? { motif: 'evaluationARetenter', objet: dataLabel(cible.label), jours } : appraiseRefus(party, cat);
}

/** Évaluation (LDB 59 l.41) ou Détection d'artefact (LDB 10 l.334) d'un objet porté par un héros, ou d'une ligne de
 *  butin ENCORE en fenêtre, révélée avant de choisir qui l'emporte. Chaque refus est dit. */
export function evaluerLObjet(get: Get, set: Set, aEvaluer: IdDObjet | IdDeLigneDeButin, mode: ModeDEvaluation = MODE_D_EVALUATION_PAR_DEFAUT): void {
  if (porteurDeLObjet(get(), aEvaluer) && (refuseSi(get, set, (s) => refusDInventaire(s)) || refuseSi(get, set, (s) => refusDuHerosPorteur(s, aEvaluer)))) return;
  const cat = get().catalogue;
  const cible = cibleAEvaluer(get(), aEvaluer, cat);
  if (!cible) return void refuserGeste(get, set, { motif: 'objetSansPorteur' });
  if (refuseSi(get, set, (s) => refusDEvaluation(s.party, cible.cible, mode, dayIndex(s.gameTime), cat))) return;
  openAppraise(get, set, aEvaluer, mode, cible.cible);
}

/** La ligne `uid` du butin `scope` encore en fenêtre. */
const ligneDuButin = (s: Jeu, scope: 'butin' | 'victoire', uid: string) => (scope === 'butin' ? s.pendingLoot : s.pendingVictory)?.gear?.find((g) => g.uid === uid);

/** Patch la cible de l'Évaluation/Détection — objet porté par un héros (`objetDUnMembre`) ou ligne de butin en fenêtre. */
function patchAppraiseTarget(get: Get, set: Set, pa: { itemUid?: string; gear?: { scope: 'butin' | 'victoire'; uid: IdDeLigneDeButin } },
  { detecteur, apprendre = () => {}, ...patch }: { apprendre?: (it: ItemInstance) => void; magicKnown?: boolean; detecteur?: readonly string[]; appraiseTriedDay?: number }): void {
  /** La Détection tentée par chaque participant de `detecteur` s'ajoute à la liste de sa cible. LDB 10 l.334 */
  const avecDetecteur = (cible: { detectTriedBy?: string[] }) => (detecteur ? { detectTriedBy: [...(cible.detectTriedBy ?? []), ...detecteur] } : {});
  if (pa.gear) {
    const key = pa.gear.scope === 'butin' ? 'pendingLoot' : 'pendingVictory';
    const { uid } = pa.gear;
    set((s) => {
      const bucket = s[key];
      if (!bucket?.gear?.some((g) => g.uid === uid)) return {};
      const gear = bucket.gear.map((g) => {
        if (g.uid !== uid) return g;
        if (g.transfert) {
          const [objet, ...contenu] = g.transfert.lot;
          const tete = { ...objet, ...patch, ...avecDetecteur(objet) };
          apprendre(tete);
          return { ...g, label: itemLabel(tete, get().catalogue), transfert: { ...g.transfert, lot: [tete, ...contenu] } };
        }
        return ligneApprise({ ...s, catalogue: get().catalogue }, { ...g, effect: { ...g.effect, ...patch, ...avecDetecteur(g.effect) } }, apprendre);
      });
      return { [key]: { ...bucket, gear } } as PatchDeFlux;
    });
    return;
  }
  const porteur = pa.itemUid === undefined ? undefined : objetDUnMembre(get(), pa.itemUid)?.heros;
  if (!porteur) return;
  set((s) => ecrireLExemplaire(s, porteur.id, pa.itemUid!, (it) => {
    Object.assign(it, patch, avecDetecteur(it));
    apprendre(it);
  }, get().catalogue));
}

/** L'application de l'Évaluation jetée `step` (LDB 59 l.41) ou de la Détection d'artefact (LDB 10 l.334) sur sa cible
 *  `evaluee` : ce qu'elle écrit, et ce que le jeteur en apprend. */
function acquitterLEvaluation(get: Get, set: Set, step: CascadeStep & { result: CascadeRoll }, { target, objet }: NonNullable<ReturnType<typeof cibleAEvaluer>>): Applique {
  const cat = get().catalogue;
  const fiche = ficheDObjetPorte(objet, objetDuNarratif(get().campaignNarratif, cat));
  const qui = garanti(step.actorId ? membreParId(get(), step.actorId) : undefined, step.actorId, 'jeteur de l’Évaluation');
  const su = structuredClone(objet);
  const apprend = (x: ConnaissanceDObjet): Applique => [entreeDeFait(qui, faitDeConnaissance(qui, objetTenu(su), x))];
  const { success, sl } = step.result;
  const etrangere = success ? [] : subirLEnergieEtrangere(get, set, qui, [fiche?.energie?.id]);
  if (step.meta?.mode === 'detection') {
    const detecteur = participantsDuJet(step);
    if (!success) {
      patchAppraiseTarget(get, set, target, { detecteur });
      return etrangere;
    }
    if (!porteUneAura(objet, cat)) {
      patchAppraiseTarget(get, set, target, { detecteur, apprendre: exclureLaMagie });
      return apprend({ issue: 'sansAura', valeur: 0 });
    }
    const detecter = (it: ItemInstance) => detecterLObjet(it, sl, cat); // LDB 10 l.334
    patchAppraiseTarget(get, set, target, { detecteur, magicKnown: true, apprendre: detecter });
    detecter(su);
    return apprend(resteAApprendre(su) ? { issue: 'magique', valeur: 1, ...quiSApprennent(su.qualities.filter((q, i) => objet.qualities[i].tue && !q.tue)) } : { issue: 'identifiee', valeur: 1, magie: true });
  }
  const evalueLe = { appraiseTriedDay: dayIndex(get().gameTime) };
  if (!success) {
    // LDB 12 l.94
    if (sl < 0) patchAppraiseTarget(get, set, target, evalueLe);
    return etrangere;
  }
  const jauger = (it: ItemInstance) => jaugerLObjet(it, cat);
  jauger(su);
  const inconnu = su.identified === false;
  patchAppraiseTarget(get, set, target, { apprendre: jauger, ...(inconnu ? evalueLe : {}) });
  if (inconnu) return apprend({ issue: 'evaluee', valeur: 1, inconnu: true });
  const truePriceBrass = fiche ? listedBrassOf(fiche, cat) * facteurDePrixDeLObjet(objet, cat) : 0;
  if (truePriceBrass <= 0) return apprend({ issue: 'evaluee', valeur: 1 });
  return apprend({ issue: 'evaluee', valeur: 1, estimation: appraiseEstimate((fiche?.availability ?? null) as Parameters<typeof appraiseEstimate>[0], truePriceBrass) });
}

/** Les bêtes au rayon de l'échoppe `m`. AA 68 l.5 */
export const betesDuRayon = (m: MerchantState, cat: Catalogue): IdDArticle[] =>
  m.stock.filter((l) => l.qty > 0 && catalogEntryOf(l.id, cat)?.unit?.kind === 'bete').map((l) => l.id);

/** La créature de l'article `id`, une bête du rayon. */
export const beteDeLArticle = (id: IdDArticle, cat: Catalogue) => {
  const bete = garanti(catalogEntryOf(id, cat)?.unit, id, 'bête du rayon');
  return garanti(entreeDe('creatures', bete.id, cat), id, 'fiche de la bête');
};

/** Les Traits Dressé de la bête `id` du rayon : ceux de sa fiche, et ceux que la vente lui a appris (`purchase.dresse`). AA 68 l.5 */
export function dressagesDe(id: IdDArticle, cat: Catalogue): { id: string }[] {
  const { traits, purchase } = beteDeLArticle(id, cat);
  return traitsDeDressage([...new Set([...(traits ?? []).map((x) => x.id), ...(purchase?.dresse ?? [])])], cat).map((id) => ({ id }));
}

/** Les Traits Dressé que le groupe a reconnus à la bête `id` de l'échoppe `m` ; `null` : personne ne les a jugés. AA 68 l.5 */
export const dressagesReconnus = (s: Pick<Jeu, 'merchantStocks'>, m: MerchantState, id: IdDArticle, cat: Catalogue): { id: string }[] | null =>
  (s.merchantStocks[m.entityId]?.dressages?.[id] === 'reconnu' ? dressagesDe(id, cat) : null);

/** Le Test de `juger-le-dressage`, à la Spécialisation de la bête `id`. AA 68 l.5 ; LDB 09 l.200-204 */
function testDuDressage(id: IdDArticle, cat: Catalogue) {
  const spec = beteDeLArticle(id, cat).specialisationDeDressage;
  const test = testDeRegle('juger-le-dressage', 'juger', cat);
  return { ...test, skill: { ...garanti(test.skill, 'juger-le-dressage', 'Compétence du jugement'), ...(spec ? { spec } : {}) } };
}

/** Refus de juger le dressage de la bête `id` au rayon de `m` : reconnu, manqué trop récemment (règle maison
 *  `marche-evaluation-delai-jours`), ou personne ne peut le tenter ; `null` sinon. AA 68 l.5 ; LDB 09 l.30 */
export function refusDeJugerLeDressage(s: Jeu, m: MerchantState, id: IdDArticle, cat: Catalogue): RaisonDuRefus | null {
  const objet = dataLabel(garanti(catalogEntryOf(id, cat), id, 'bête du rayon').label);
  const deja = s.merchantStocks[m.entityId]?.dressages?.[id];
  if (deja === 'reconnu') return { motif: 'dressageJuge', objet };
  const jours = joursAvantDeRetenter({ appraiseTriedDay: deja }, dayIndex(s.gameTime), cat);
  if (jours > 0) return { motif: 'evaluationARetenter', objet, jours };
  const { skill } = testDuDressage(id, cat);
  return porteursDeLaVisite(s, m).some((h) => peutTenter(h, { skill }, cat)) ? null : refusPersonneNePeutTenter({ skill });
}

/** Ouvre le Test de Dressage que la compagnie de la visite tente sur la bête `id` du rayon. AA 68 l.5 ; LDB 12 l.187-200 */
function jugerLeDressage(get: Get, set: Set, id: IdDArticle): void {
  const s = get(), cat = s.catalogue;
  const m = garanti(s.merchant, 'marchand', 'échoppe ouverte');
  const { label, difficulty, skill } = testDuDressage(id, cat);
  const titre = stepDetail(dataLabel(label), dataLabel(garanti(catalogEntryOf(id, cat), id, 'bête du rayon').label));
  const step = monoStep({
    id: idDansLaSequence(get, MERCHANT_DRESSAGE_KIND, 'test'), kind: MERCHANT_DRESSAGE_KIND, label: titre,
    groupe: { membres: porteursDeLaVisite(s, m) }, test: { skill }, difficulty,
    stake: derivedStake({ kind: 'regle', id: 'juger-le-dressage' }, cat), meta: { bete: id, entityId: m.entityId },
  }, cat);
  ouvrirLEtape(get, set, garanti(step, id, 'étape du dressage jugé (`refusDeJugerLeDressage`)'), titre);
}

/** L'application du dressage jugé `step` : reconnu, ou manqué ce jour. AA 68 l.5 ; LDB 12 l.94 */
function acquitterLeJugement(get: Get, set: Set, step: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const id = String(step.meta?.bete), echoppe = String(step.meta?.entityId);
  const { success, sl } = step.result;
  if (!success && sl >= 0) return [];
  set((s) => ({ merchantStocks: { ...s.merchantStocks, [echoppe]: { ...s.merchantStocks[echoppe], dressages: { ...s.merchantStocks[echoppe]?.dressages, [id]: success ? 'reconnu' as const : dayIndex(s.gameTime) } } } }));
  if (!success) return [];
  const qui = garanti(step.actorId ? membreParId(get(), step.actorId) : undefined, step.actorId, 'jeteur du dressage jugé');
  const bete: ObjetTenu = { id, nom: dataLabel(garanti(catalogEntryOf(id, cat), id, 'bête jugée').label) };
  return [entreeDeFait(qui, faitDeConnaissance(qui, bete, { issue: 'dressageJuge', valeur: 1, dressages: dressagesDe(id, cat) }))];
}

export function creerActionsDuMarchand(get: Get, set: Set) {
  return {
    ouvrirLeMarchand: (entityId) => ouvrirLeMarchand(get, set, entityId),
    ouvrirLaBoutique: (echoppeId, compagnie) => ouvrirLaBoutique(get, set, echoppeId, compagnie),
    evaluerLObjet: (aEvaluer, mode) => evaluerLObjet(get, set, aEvaluer, mode),
  } satisfies FabriqueDuNoyau;
}

/** Les choix de l'échoppe (`CorpsDesChoix`) : `fenetreChoisir` les joue, parmi les valeurs que l'état ouvre
 *  (`OUVERTS_DU_CHOIX`). */
export function choixDuMarchand(get: Get, set: Set) {
  const ecrire = (patch: (m: MerchantState) => Partial<MerchantState>) => {
    const m = garanti(get().merchant, 'marchand', 'échoppe ouverte');
    set({ merchant: { ...m, ...patch(m) } });
  };
  const baisses = (uid: string, delta: number) => ecrire((m) => ({ sellHalvings: { ...m.sellHalvings, [uid]: (m.sellHalvings?.[uid] ?? 0) + delta } }));
  const troc = (patch: (b: BrouillonDeTroc) => Partial<BrouillonDeTroc>) => ecrire((m) => {
    const b = m.troc ?? BROUILLON_DE_TROC_VIDE;
    return { troc: { ...b, ...patch(b) } };
  });
  return {
    marchand: {
      ajouterAuPanier: (id) => ajouterAuPanier(get, set, id),
      oterDuPanier: (id) => ecrire((m) => ({ cart: m.cart.map((c) => (c.id === id ? enMoins(c) : c)).filter((c) => c.qty > 0) })),
      retirerDuPanier: (id) => ecrire((m) => ({ cart: m.cart.filter((c) => c.id !== id) })),
      viderLePanier: () => ecrire(() => ({ cart: [] })),
      ajouterALaVente: (uid) => ecrire((m) => ({ sellCart: [...(m.sellCart ?? []), { uid, heroId: garanti(porteurDeLObjet(get(), uid) ?? unitesDeLEtal(get(), m, get().catalogue).find(({ bien }) => bien.uid === uid)?.hero.id, uid, 'porteur du bien vendu') }] })),
      retirerDeLaVente: (uid) => ecrire((m) => ({ sellCart: (m.sellCart ?? []).filter((c) => c.uid !== uid) })),
      viderLaVente: () => ecrire(() => ({ sellCart: [] })),
      baisserLePrix: (uid) => baisses(uid, 1),
      releverLePrix: (uid) => baisses(uid, -1),
      repartition: (uid, heroId) => { reaffecterLAchat(get, set, uid, heroId); },
      destinataire: (heroId) => ecrire(() => ({ destinataire: heroId ?? undefined })),
      payeur: (heroId) => ecrire(() => ({ payeur: heroId ?? undefined })),
      beneficiaireDuRabais: (beneficiaireId) => ecrire(() => ({ selectionRabais: beneficiaireId ? { beneficiaireId } : undefined })),
      articleAuRabais: (articleId) => ecrire((m) => ({
        selectionRabais: m.selectionRabais && { ...m.selectionRabais, articleId: articleId ?? undefined },
      })),
      jugerLeDressage: (id) => jugerLeDressage(get, set, id),
      payer: () => payerLesAchats(get, set),
      vendre: () => { if (!inspecterDAbord(get, set, 'vente')) vendreLeLot(get, set); },
      refuser: (mode) => refuserLeMarche(get, set, mode),
      marchander: (mode) => marchanderLePrix(get, set, mode),
      chercher: () => chercherLaDisponibilite(get, set),
      reparer: (cle) => reparerLObjet(get, set, cle),
      trocCeder: (uid) => {
        const { heros: { id: heroId }, item } = garanti(objetDUnMembre(get(), uid), uid, 'bien cédé');
        const article = garanti(articleDeLObjet(item), uid, 'bien cédé du catalogue');
        troc(() => ({ cede: { heroId, article } }));
      },
      trocRecevoir: (id) => troc(() => ({ recu: id, quantite: 1 })),
      trocQuantite: (n) => troc(() => ({ quantite: n })),
      troquer: () => { if (!inspecterDAbord(get, set, 'troc')) troquerLesObjets(get, set); },
    },
  } satisfies Partial<CorpsDesChoix>;
}


export function sortiesDuMarchand(get: Get, set: Set) {
  return { marchand: () => quitterLeMarchand(get, set) } satisfies Partial<SortiesDeFenetre>;
}

export function validationsDuMarchand(get: Get, set: Set) {
  return { marchand: () => repartirLesAchats(get, set) } satisfies Partial<ValidationsDeFenetre>;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  MERCHANT_RAGOT_KIND, MERCHANT_BARGAIN_KIND, MERCHANT_APPRAISE_KIND, MERCHANT_DRESSAGE_KIND, MERCHANT_INSPECTION_KIND,
  MERCHANT_GUILD_CHOICE, MERCHANT_GUILD_GOSSIP, MERCHANT_GUILD_AVAILABILITY, MERCHANT_GUILD_QUANTITY,
] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [MERCHANT_GUILD_CHOICE]: (get, _set, step) => {
      if (step.chosen !== 'consulter') return {};
      const s = get();
      const cat = s.catalogue;
      const recours = lireLeRecoursDeGuilde(s, step.meta, cat);
      if (!recours) return {};
      const ragot = monoStep({
        id: `${step.id}:${MERCHANT_GUILD_GOSSIP}`,
        kind: MERCHANT_GUILD_GOSSIP,
        label: stepDetail(t('mf.guildeTitre'), dataLabel(recours.article.label)),
        groupe: { membres: titulairesPourLeMarche(s, recours.m, cat), sansSoutien: true }, test: RAGOT_AU_MARCHE,
        difficulty: difficultySchema.parse(regle('marche-ragot-de-guilde-difficulte', cat)),
        stake: combatStakeRef(MERCHANT_GUILD_GOSSIP, undefined, cat),
        meta: recours.meta,
      }, cat);
      return ragot ? { insert: [ragot] } : {};
    },
    [MERCHANT_GUILD_GOSSIP]: (get, _set, step) => {
      const recours = lireLeRecoursDeGuilde(get(), step.meta, get().catalogue);
      if (!recours || !step.result) return {};
      if (!step.result.success) return {};
      const relance = worldStep({
        id: `${step.id}:${MERCHANT_GUILD_AVAILABILITY}`,
        kind: MERCHANT_GUILD_AVAILABILITY, worldOwner: true,
        label: stepDetail(t('mf.guildeRelance'), dataLabel(recours.article.label)),
        cible: recours.seuilDeRelance,
        verdict: { reussite: t('mf.guildeArticleTrouve'), echec: t('mf.guildeArticleAbsent') },
        meta: recours.meta,
      });
      return { insert: [relance] };
    },
    [MERCHANT_GUILD_AVAILABILITY]: (get, set, step) => {
      const recours = lireLeRecoursDeGuilde(get(), step.meta, get().catalogue);
      if (!recours || !step.result?.success) return {};
      const base = baseDuStock(recours.m.settlement, get().catalogue);
      if (typeof base === 'number') return stockApresRecours(set, recours, base);
      const quantite = dieStep({
        id: `${step.id}:${MERCHANT_GUILD_QUANTITY}`,
        kind: MERCHANT_GUILD_QUANTITY,
        label: stepDetail(t('mf.guildeQuantite'), dataLabel(recours.article.label)),
        spec: base.dice,
        worldOwner: true,
        meta: recours.meta,
      });
      return quantite ? { insert: [quantite] } : {};
    },
    [MERCHANT_GUILD_QUANTITY]: (get, set, step) => {
      const recours = lireLeRecoursDeGuilde(get(), step.meta, get().catalogue);
      const base = step.de?.result?.total;
      return recours && base !== undefined ? stockApresRecours(set, recours, base) : {};
    },
    [MERCHANT_RAGOT_KIND]: (get, set, step, actor) => {
      if (!step.result) return {};
      const meta = step.meta ?? {};
      const entityId = String(meta.entityId ?? '');
      const m = get().merchant;
      if (!m || m.entityId !== entityId) return {}; // visite fermée entre-temps
      const gossipDay = step.result.success;
      finalizeSearchAvailability(get, set, entityId, Number(meta.restockPeriod ?? MINUTES_PER_DAY), gossipDay);
      if (!gossipDay) return {};
      const qui = garanti(actor, step.id, 'jeteur du Ragot réussi');
      return { applique: [entreeDeCompte({ flux: 'marche', quoi: 'disponibilite', par: { id: qui.id, nom: nomDe(qui) }, pct: availabilitySearchBonus({ gossipDay }) })] };
    },
    [MERCHANT_BARGAIN_KIND]: (get, set, step) => (estJete(step.result) ? { applique: acquitterLeMarchandage(get, set, step) } : {}),
    [MERCHANT_APPRAISE_KIND]: (get, set, step) => {
      const evaluee = cibleAEvaluer(get(), String(step.meta?.aEvaluer), get().catalogue);
      return estJete(step.result) && evaluee ? { applique: acquitterLEvaluation(get, set, { ...step, result: step.result }, evaluee) } : {};
    },
    [MERCHANT_INSPECTION_KIND]: (get, set, step) => {
      const { merchant } = get();
      const porte = objetDUnMembre(get(), String(step.meta?.aEvaluer));
      if (!merchant || !porte || !estJete(step.result)) return {};
      const { success } = step.result;
      set((s) => ecrireActeur(s, porte.heros.id, (h) => ({ ...h, items: h.items?.map((i) => (i.uid === porte.item.uid && i.prixFeint
        ? { ...i, prixFeint: { ...i.prixFeint, inspecte: { ...i.prixFeint.inspecte, [merchant.entityId]: success } } } : i)) })));
      if (success) return {};
      const suivante = etapeDInspection(get(), step.meta?.mode === 'troc' ? 'troc' : 'vente');
      if (suivante) return { insert: [suivante] };
      (step.meta?.mode === 'troc' ? troquerLesObjets : vendreLeLot)(get, set);
      return {};
    },
    [MERCHANT_DRESSAGE_KIND]: (get, set, step) => (estJete(step.result) ? { applique: acquitterLeJugement(get, set, { ...step, result: step.result }) } : {}),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  annonces: {
    [MERCHANT_BARGAIN_KIND]: (s, step, cat: Catalogue) => prixDuMarchandage(s, step, cat).applique,
  } satisfies PartDeTable<'annonces', readonly [typeof MERCHANT_BARGAIN_KIND]>,
  generateursDEtal: {
    reassort: { gen: genererLeReassort, graine: graineDuReassort },
    marchandage: { gen: genererLeMarchandage },
  },
} satisfies FragmentDeTables;
