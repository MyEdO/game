/** L’étal d’un marchand : offre, prix, panier et répartition. */
import { passifsPosesSur } from '../engine/suspension';
import { nomDe } from '../engine/nom';
import type { Jeu } from './etat';
import { Combatant, ItemInstance, type TestIds } from '../engine/types';
import { itemFromTrappingRef, prixDeFicheDeLObjet, objetDuTrapping } from '../engine/items/gabarit';
import { groupesDe } from '../engine/groups';
import { effetActif, finDEffet, removeActiveEffects } from '../engine/conditions';
import { EFFET_DU_RABAIS_D_INTERMEDE } from '../engine/effetsActifs';
import { tailleALaNaissance, versionDeLObjet, versionnable, type SizeCategory } from '../engine/size';
import { bargainBuyFactor, variationDuNegoce, type BargainOutcome, type TermesDuNegoce, MARCHANDAGE } from '../engine/bargain';
import { getTestPolicy } from '../engine/testPolicy';
import { type Applique } from '../engine/faits';
import { prixDeLaFiche, saitForger } from '../engine/qualities/craftEconomy';
import type { RuleValue } from '../engine/policy';
import type { SceneEntity } from './monde/scene';
import { peutTenter } from '../engine/skills';
import { hasBargainBonus } from '../engine/combatFeatures/dispatch';
import { availabilitySearchBonus, quantiteEnStock, type EchecDeDisponibilite, type StockLine } from '../engine/disponibilite';
import { type Settlement } from '../data/schemas/grammaire/valeurs/enums';
import { t } from '../i18n';
import { add as moneyAdd, fromBrass, toBrass, type Money } from '../engine/money';
import {
  membresDeLaCotisation,
  porteursDeLaCotisation,
  cotisationDeLaCompagnie,
  tresorierDeLaCompagnie,
  refusDeBourse,
  refusDesPorteurs,
  type Cotisation,
} from './bourseFlow';
import { refusDEquiperLHomme, sansRaison } from './lieutenants';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { idDObjet, trappingsEnVente } from '../data/schemas/catalogue/objets';
import { parseRefKey } from '../engine/careerSlots';
import { catalogEntryOf, cleDeLUnite, clesDeLObjet, type UniteVendue } from '../engine/articles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { TrappingData } from '../data/schemas/trappings.types';
import type { MerchantArchetypeDef } from '../data/schemas/merchants.types';
import { startCascade } from './cascade';
import { choiceStep } from './rollSeam';
import { entiteDuMarchand } from './preneurDeLEtal';
import { testeurPrevu } from './jetDeGroupe';
import { tenuParUnHumain } from './sieges';
import { ecrireActeur, actorIn } from './monde/combatants';
import { articleACommander, composantsACommander, orderBlockOf } from '../engine/activities';
import { prixDeLaCommande } from './verdictsDInterlude/inventions';
import { garanti } from '../lib/garanti';
import { paysDuLieu } from './paysDuLieu';
import { lieuDuGroupe, placeServiceMerchantId, regionDe, auNouveauMonde, ouSeTient, type Region } from './worldMap';
import { facteurDuPrixDesAliments, refusDuPrixDesAliments } from './opsDIntermede';
import type { Get, PatchDeFlux, Set } from './flowTypes';
import type { IdDArticle, IdDArticleAAcheter, IdDeCompagnie, IdDeHeros, IdDeLigneDeRepartition, IdDeMembre } from './designations';
import { acheteurDe, auStatutDe, refusAuDessusDuStatut } from './tenirLesComptes';
import { compagnieParId, compagnieQuiTientLeNoeud, designeLaCompagnie, effectifDeLaCompagnie, membreParId, membresDebout } from './compagnies';
import { noeudsDuLieu, tenantDe } from '../engine/factions';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import { campDuJet, type Designe, type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { MERCHANT_GUILD_CHOICE } from './genresDuMarchand';
import type { OffreDuMarchand } from './offreDuMarchand';
import {
  qualitesDeLOffre,
  sousLOffre,
  venduNonIdentifie,
  prixAuCoffre,
  type PrixAuCoffre,
} from './offreDuMarchand';
import { refusDeTirerDuCoffre } from './coffre';
import { rayonDeLEtal } from './raretesDeLEtal';
import { type CascadeStepMeta } from './pendings/metaDEtape';

/** Une ligne du stock : la clé de son article (`IdDArticle`), sa quantité. */
export type LigneDeStock = { id: IdDArticle; qty: number; defautTu?: string; defaut?: string };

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
  /** Les conditions de vente du marchand, de son archétype ou de sa surcharge de scène. HEPG 09 l.5, l.101-118 */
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
  caisse?: number; // ce que l'étal tient pour payer ce qu'on lui vend, en sous de cuivre ; absent : sans limite (`caisseAuReassort`). LDB 59 l.54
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

/** Le nom d'une ligne de la répartition : son objet, ou l'unité de son catalogue. */
export const libelleDeLaRepartition = (d: LigneDeRepartition, cat: Catalogue = catalogueDuProcessus()): string => ('item' in d ? d.item.label : garanti(catalogEntryOf(cleDeLUnite(d.unit), cat), d.unit.id, 'unité répartie').label);

/** Stock PERSISTANT par marchand (la déplétion survit aux visites ; réassort par l'horloge, #T3). */
export interface StockPersiste {
  stock: LigneDeStock[];
  caisse?: MerchantState['caisse'];
  rolledAt: number;
  echecs?: EchecDeDisponibilite[];
  bargainLocked?: boolean;
  /** Le jugement porté sur chaque article du rayon (`jugementAuMarche.ts`) : reconnu, ou le jour du Test manqué. AA 68 l.5 ; LDB 60 l.42 */
  jugements?: Partial<Record<IdDArticle, 'reconnu' | number>>;
  /** La dernière recherche active (`marchand.chercher`) : son heure et la compagnie qui y a passé sa journée. MyEdO/game#7875 ; MyEdO/game#5685 */
  recherche?: { heure: number; compagnie: IdDeCompagnie };
  /** Ce que cette recherche a mis en rayon et qui n'y était pas. MyEdO/game#7875 */
  arrivages?: IdDArticle[];
}

export type MerchantStocks = Record<string, StockPersiste>;

/** Prix listé d'un objet en sous de cuivre (`prixDeLaFiche` au facteur 1) — la référence du seuil « Tenir les comptes »
 *  ET du Troc (avant majoration/Marchandage). 0 si prix non chiffré. */
export const listedBrassOf = (t: Parameters<typeof prixDeLaFiche>[0], cat: Catalogue): number => {
  const prix = prixDeLaFiche(t, 1, cat);
  return prix ? toBrass(prix) : 0;
};

/** Prix listé en sous de cuivre du bien de fiche `t` à la spécialisation `spec`, au prix qu'elle lui fixe
 *  (`prixDeFicheDeLObjet`). CRB 097 l.15-17 */
export const prixListeDuBien = (t: TrappingData, spec: string | undefined, cat: Catalogue): number =>
  listedBrassOf({ price: prixDeFicheDeLObjet({ spec }, t, cat), qualities: t.qualities }, cat);

/** La fiche d'objet de l'article `cle` (`IdDArticle`), `undefined` pour une unité. */
export const ficheDeLArticle = (cle: IdDArticle, cat: Catalogue): TrappingData | undefined => entreeDe('trappings', parseRefKey(cle).id, cat);

/** L'objet que fait naître l'achat de l'article `cle` (`IdDArticle`) : son objet du catalogue à sa spécialisation, au prix
 *  qu'elle lui fixe (`itemFromTrappingRef`), avec le Défaut `defaut`. CRB 097 l.15-17 ; LDB 60 l.42 */
export function objetDeLArticle(cle: IdDArticle, idNeuf: Parameters<typeof itemFromTrappingRef>[1], contexte: Parameters<typeof itemFromTrappingRef>[3], offre: OffreDuMarchand | undefined, cat: Catalogue, defaut?: string): ItemInstance | null {
  const { id, spec } = parseRefKey(cle);
  const objet = idDObjet(id, cat);
  const qualities = [...qualitesDeLOffre(ficheDeLArticle(id, cat), offre, cat), ...(defaut === undefined ? [] : [{ id: garanti(entreeDe('qualities', defaut, cat), defaut, 'Défaut de l’article').id }])];
  const item = objet ? itemFromTrappingRef({ id: objet, ...(spec ? { spec } : {}), ...(qualities.length ? { qualities } : {}) }, idNeuf, undefined, contexte, cat) : null;
  return item && venduNonIdentifie(cle, offre) ? { ...item, identified: false, magicKnown: true } : item;
}

/** La ligne de l'article `id` au stock de l'échoppe `m`. */
const ligneDuStock = (m: Pick<MerchantState, 'stock'>, id: IdDArticle): LigneDeStock | undefined => m.stock.find((l) => l.id === id);

/** Le Défaut que le groupe a reconnu à l'article `id` de l'échoppe `m` ; `undefined` : aucun. LDB 60 l.42 */
export const defautAvoue = (m: Pick<MerchantState, 'stock'>, id: IdDArticle): string | undefined => ligneDuStock(m, id)?.defaut;

/** Le Défaut que porte l'article `id` de l'échoppe `m`, reconnu ou non. LDB 60 l.42 */
export const defautPorte = (m: Pick<MerchantState, 'stock'>, id: IdDArticle): string | undefined => defautAvoue(m, id) ?? ligneDuStock(m, id)?.defautTu;

// LDB 59 l.7-11 ; LDB 60 l.34-38
export function marketRule(ent: SceneEntity | undefined, key: 'guild' | 'marketMode' | 'tenirComptes', cat: Catalogue): RuleValue {
  const override = ent?.merchant?.[key];
  if (override !== undefined) return override;
  const ruleId = key === 'guild' ? 'marche-guildes' : key === 'marketMode' ? 'marche-mode' : 'marche-tenir-comptes';
  return regle(ruleId, cat);
}

/** Le marché de `ent` se passe-t-il de Marchandage ? LDB 59 l.7 */
export function sansMarchandage(ent: SceneEntity | undefined, cat: Catalogue): boolean {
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
  const sansLeDroit = (h: Combatant): { heros: Combatant; dit: Applique } => {
    const heros = structuredClone(h);
    const portes: Applique = [];
    const echus = removeActiveEffects(heros, (e) => e.effectId === EFFET_DU_RABAIS_D_INTERMEDE, portes, cat);
    return { heros, dit: [...echus.map((e) => finDEffet(heros, e)), ...portes] };
  };
  for (const id of ids) recueil.push(...sansLeDroit(garanti(actorIn(s, id), id, 'titulaire du rabais')).dit);
  return ecrireActeur(s, ids, (h) => sansLeDroit(h).heros);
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
export const positionDuMarche = (s: Jeu, compagnie: IdDeCompagnie) => ({ region: regionDe(s.worldMap, ouSeTient(s, compagnie)), lieu: lieuDuGroupe(s, compagnie)?.id });

/** Une visite de l'étal lue par la cotation d'un bien : l'état et la visite `m`. */
export interface CotationDeLaVisite { s: Jeu; m: MerchantState }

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
 *  négociateur ; `termes` : ceux du négoce, à défaut ceux du commerce (`variationDuNegoce`). Plancher des devis de cargaison avant le jet (MSRC 40 l.122 ; MDG 81 l.29). */
export function remiseMaximaleDeMarchandage(party: Combatant[], cat: Catalogue = catalogueDuProcessus(), termes?: TermesDuNegoce): number {
  const gagne = { winner: 'attaquant', netSL: getTestPolicy(cat).paliers.stupefiant } as const;
  return Math.max(0, ...party.filter((h) => peutTenter(h, MARCHANDAGE, cat)).map((h) => -variationDuNegoce(gagne, 'achat', { joueur: hasBargainBonus(h, cat), marchand: false }, termes)));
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

/** La fiche `f` de l'article `id` telle que l'offre du marchand `m` la vend (`sousLOffre`), avec le Défaut qu'on lui a reconnu. LDB 60 l.42 */
export function sousSonOffre<F extends Parameters<typeof sousLOffre>[1]>(m: Pick<MerchantState, 'offre' | 'stock'>, id: IdDArticle, f: F, cat: Catalogue): F {
  const offerte = sousLOffre(id, f, m.offre, cat), defaut = defautAvoue(m, id);
  const avoue = defaut === undefined ? undefined : entreeDe('qualities', defaut, cat);
  return avoue ? { ...offerte, qualities: [...(offerte.qualities ?? []), { id: avoue.id }] } : offerte;
}

/** La fiche de l'article `id` du rayon de `m` (`sousSonOffre`). */
export function ficheDuRayon(m: MerchantState, id: string, cat: Catalogue) {
  const fiche = catalogEntryOf(id, cat);
  return fiche && sousSonOffre(m, id, fiche, cat);
}

/** La Taille de la version de l'article `id` faite pour le héros `heros` (`tailleALaNaissance`) ; aucune hors objet. */
export const tailleDeLArticle = (id: string, heros: Pick<Combatant, 'size'> | undefined, cat: Catalogue): SizeCategory | undefined => {
  const t = ficheDeLArticle(id, cat);
  return t && tailleALaNaissance(versionnable(t), heros?.size, cat);
};

/** Le facteur de prix de la version de Taille `taille` de l'article `id` ; 1 hors objet. ADE II 12 l.106 ; CRB 087 l.56 */
export const facteurDeLaTaille = (id: string, taille: SizeCategory | undefined, cat: Catalogue): number => {
  const t = ficheDeLArticle(id, cat);
  return (t && versionDeLObjet(taille, versionnable(t), cat)?.prix) ?? 1;
}

/** Celui dont l'achat du `contexte` lit le Statut (`acheteurDe`) ; `undefined` hors de « Tenir les comptes ». LDB 59 l.9-11 */
export const acheteurAuStatut = (contexte: ContexteDAchat, cat: Catalogue): Combatant | undefined => (marketRule(contexte.ent, 'tenirComptes', cat) ? acheteurDe(contexte, cat) : undefined);

/** Le prix ordinaire de l'article et, si elle s'applique, la réduction d'une seule unité. CRB 047 l.41 */
function tarifsDeLigne(m: MerchantState, id: string, contexte: ContexteDAchat, offrirLeRabais: boolean, cat: Catalogue, destinataire?: Combatant) {
  const { ent, party, facteurRegional, rabaisDIntermede } = contexte;
  const facteur = facteurRegional?.(id) ?? 1;
  // La version de Taille du destinataire, à défaut celui de la répartition. #4091
  const facteurDeTaille = facteurDeLaTaille(id, tailleDeLArticle(id, destinataire ?? party[0], cat), cat);
  const acheteur = acheteurAuStatut(contexte, cat);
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
export const destinataireDe = ({ receveurs }: ContexteDAchat, c: ArticleDuPanier, rang: number): Combatant | undefined => receveurs.find((h) => h.id === c.pour?.[rang]);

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
  const refusDesComptes = refusAuDessusDuStatut(acheteurAuStatut(contexte, cat), auDessusDuStatut, !!m.bargainBuy?.won || sansMarchandage(contexte.ent, cat));
  const refus: RaisonDuRefus | null = !lignes.length ? { motif: 'panierVide' } : refusDuPrix ?? refusDesComptes ?? refusDeLaBourse ?? refusDeLaReserve(contexte, coffre) ?? refusDeLaContrepartie(contexte.contrepartie, total);
  const rabaisApplique = !refus && lignes.some((l) => l.uniteEnRabais) ? rabaisDIntermede : undefined;
  return { lignes, total, coffre, refus, ...(rabaisApplique ? { rabaisApplique } : {}), ...(auDessusDuStatut ? { auDessusDuStatut } : {}) };
}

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
export function titulairesPourLeMarche(s: Jeu, m: MerchantState, cat: Catalogue): Combatant[] {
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

/** Ce que vend l'étal `m`, à son rayon et à ses exclusions (`vendLeTrapping`). */
export function vendALEtal(m: MerchantState, { ent }: Pick<ContexteDAchat, 'ent'>, cat: Catalogue): (t: TrappingData) => boolean {
  const arch = garanti(entreeDe('merchants', m.archetype, cat), m.archetype, 'archétype du marchand');
  const rayon = rayonDeLEtal(ent, arch);
  return (t) => vendLeTrapping(arch, rayon, t);
}

/** Les armes, armures et munitions qu'un étal de campagne fabrique au lieu de les tenir, chacune au nom du destinataire. LDB 23 l.176-182 ; CRB 048 l.78-84 ; MyEdO/game#7875 */
export function lignesSurCommande(s: Jeu, m: MerchantState, contexte: ContexteDAchat, { total: totalDuPanier }: DuDuPanier, cat: Catalogue, seul?: IdDArticle): LigneDAchat[] {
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
export const lignesDeLEtal = (m: MerchantState, contexte: ContexteDAchat, du: DuDuPanier, cat: Catalogue, seul?: IdDArticle): LigneDAchat[] =>
  m.stock.filter(({ id }) => seul === undefined || id === seul).map((ligne) => ligneDAchat(m, contexte, du, ligne, cat));

/** Les lignes `lignes` de l'étal `m`, sans ce que la faction de sa compagnie n'achète pas (`nAchetePas`). MyEdO/game#5215 */
export function sansLInterdit(s: Jeu, m: MerchantState, lignes: readonly LigneDAchat[], cat: Catalogue): LigneDAchat[] {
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

export function ajouterAuPanier(get: Get, set: Set, id: IdDArticleAAcheter): void {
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
export const enMoins = ({ pour, ...c }: ArticleDuPanier): ArticleDuPanier => ({ ...c, qty: c.qty - 1, ...(pour ? { pour: pour.slice(0, c.qty - 1) } : {}) });

export function lireLeRecoursDeGuilde(s: Jeu, meta: CascadeStepMeta | undefined, cat: Catalogue) {
  if (!meta) return null;
  const { entityId, rolledAt, articleId, availability, seuilDeRelance } = meta;
  const m = s.merchant;
  if (!m || m.entityId !== entityId) return null;
  if (articleId === undefined || seuilDeRelance === undefined || availability === undefined) return null;
  const stock = s.merchantStocks[m.entityId];
  if (!stock || stock.rolledAt !== rolledAt || stock.stock.some(({ id }) => id === articleId)) return null;
  const article = catalogEntryOf(articleId, cat);
  if (!article) return null;
  return { m, stock, articleId, article, availability, seuilDeRelance, meta } as const;
}

export function stockApresRecours(set: Set, recours: NonNullable<ReturnType<typeof lireLeRecoursDeGuilde>>, base: number) {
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
export function partyAvailabilityBonus(party: Combatant[], gossipDay = false): number {
  const coherent = party.some((h) => COHERENT_AVAILABILITY_CAREERS.has(h.career ?? ''));
  const deLEntreprise = Math.max(0, ...party.flatMap((h) => passifsPosesSur(h).flatMap((o) => (o.op === 'disponibilite' ? [o.mod] : []))));
  return availabilitySearchBonus({ coherentCareer: coherent, gossipDay }) + deLEntreprise;
}

/** L'entrée d'un tirage de Disponibilité réussi (LDB 59 l.50) — à une table sans MJ dont les dés tombent en silence
 *  (`desDuMJMontres`), le journal est sa seule surface. Le tirage n'est pas un Test de Compétence : c'est l'ARTICLE qui nomme la ligne. */
export function entreeDeDisponibilite(l: StockLine): EntreeDuJournal {
  return { sorte: 'jet', camp: campDuJet(null, { libelle: dataLabel(l.label) }, l.test!), reussi: true, contexte: { id: 'disponibilite', quantite: l.qty } };
}
/** Un étal d'archétype `arch` vend-il le trapping `t` : ceux de son `rayon`, sinon ceux de ses catégories, jamais un `exclus`. */
export const vendLeTrapping = (arch: MerchantArchetypeDef, { rayon, exclus }: { rayon?: readonly string[]; exclus?: readonly string[] }, t: TrappingData): boolean =>
  !exclus?.some((id) => id === t.id) && (rayon ? rayon.some((id) => id === t.id)
    : (!arch.categorie.categories || arch.categorie.categories.includes(t.categorie)) && (!arch.categorie.subTypes || (t.subType !== null && arch.categorie.subTypes.some((id) => id === t.subType?.id))));

/** L'étal d'archétype `archetype` vend-il des vivres ? MyEdO/game#5602 */
export function vendDesVivres(archetype: string, cat: Catalogue): boolean {
  const arch = garanti(entreeDe('merchants', archetype, cat), archetype, 'archétype du marchand');
  return trappingsEnVente(cat).some((t) => t.capabilities?.isRations && vendLeTrapping(arch, arch, t));
}

/** Refus de la réplique `item` par le marchand de la visite `m`, dont l'archétype vend ce genre d'objet ; `null` sinon.
 *  VDM 33 l.270-276 */
export function refusDeLaReplique(item: ItemInstance | undefined, t: TrappingData, m: Pick<MerchantState, 'archetype'>, cat: Catalogue): RaisonDuRefus | null {
  const arch = item?.replique && entreeDe('merchants', m.archetype, cat);
  return arch && vendLeTrapping(arch, {}, t) ? { motif: 'repliqueReconnue', objet: dataLabel(t.label) } : null;
}

/** Le réassort de l'échoppe `entityId` que visite la compagnie `compagnie`, à ses taux et à l'instant `now` ; `recherche` : au bout
 *  d'une journée de recherche ; `gossipDay` : son Test est réussi. LDB 59 l.50 */
export interface ReassortATirer extends Pick<MerchantState, 'entityId' | 'compagnie' | 'archetype' | 'settlement' | 'resaleRate' | 'backdrop'> {
  buyMarkup: number; now: number; restockPeriod: number; recherche: boolean; gossipDay: boolean;
}

/** Ce qui refuse un Test de Ragot au marché de l'échoppe `m` : un marché sans Test de Disponibilité (LDB 59 l.15) ;
 *  `null` : il se tente. */
export function refusDuRagotAuMarche(s: Pick<Jeu, 'scene'>, m: MerchantState, cat: Catalogue): RaisonDuRefus | null {
  const marketMode = marketRule(s.scene?.entities.find((e) => e.id === m.entityId), 'marketMode', cat) as string;
  return marketMode === 'sans-disponibilite' || marketMode === 'simplifie' ? { motif: 'rechercheSansDisponibilite' } : null;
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
export function refusDeLaContrepartie(contrepartie: ReturnType<typeof contrepartieDeLEtal>, montant: Money, insolvable = false): RaisonDuRefus | null {
  return contrepartie && (!contrepartie.receveur || insolvable) ? { motif: 'contrepartieInsolvable', compagnie: dataLabel(contrepartie.compagnie.nom), montant } : null;
}
