/** Le troc au comptoir d'un marchand : ses offres, son devis et sa conclusion. */
import { objetsAuMonde } from '../engine/capabilities';
import { type Jeu } from './etat';
import { Combatant, ItemInstance, type ActiveEffect, type Availability } from '../engine/types';
import { contexteDeNaissanceDObjet } from '../engine/items/naissance';
import { kindOf, unitesDuLot } from '../engine/items/gabarit';
import { lotsDeLObjet, objetsPris, prisesDesObjets, retirerLesUnites, unitesDuTrapping } from '../engine/items/inventaire';
import { recevoirLesObjets } from '../engine/items/reception';
import { type TrappingResolver, type TrappingData } from '../data/schemas/trappings.types';
import { facteurDePrixALaNaissance, facteurDePrixDeLObjet } from '../engine/size';
import { isHeld } from '../engine/weaponLoad';
import { type Applique } from '../engine/faits';
import { barterRatio, disponibiliteDecalee, isTradable, outOfTradeReason } from '../engine/disponibilite';
import { effetsAgissants } from '../engine/suspension';
import { touchActors } from './combatOrParty';
import { t } from '../i18n/index';
import { fromBrass } from '../engine/money';
import { refusDEquiperLHomme, refusDePrendreALHomme } from './lieutenants';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { parseRefKey } from '../engine/careerSlots';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { ecrireLeGrimoire, jetsDeLIdentite } from '../engine/grimoire';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { type Get, type Set } from './flowTypes';
import { type IdDArticle, type IdDObjet } from './designations';
import { ecrireLesPorteurs, mettreAPart, patchDuTransfert } from './monde/carrier';
import { effectifDeLaCompagnie, membreParId, placeDuHeros } from './compagnies';
import { estIncessible } from '../engine/gages';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import {
  contrepartieDeLEtal,
  type CotationDeLaVisite,
  ficheDeLArticle,
  listedBrassOf,
  type MerchantState,
  objetDeLArticle,
  prixListeDuBien,
  refusDeLaContrepartie,
  refusDeLaReplique,
  sousSonOffre,
  defautPorte,
} from './etalDuMarchand';
import { facteurDuBien, refusDeLaCotationAlimentaire, facteurFeint, articleDeLObjet } from './merchantFlow';

/** Le plus de divisions par deux du prix de vente d'une instance (LDB 59 l.60). */
export const baissesDePrixMax = (cat: Catalogue): number => regle('marche-baisses-de-prix-max', cat);

// ── Troc (LDB 59 l.64-76) ───────────────────────────────────────────────────────────────────────
/** Refus de TROC d'un trapping, avec sa RAISON (null = trocable). LDB 59 l.66 : « comparez la
 *  Disponibilité des objets échangés avec celle des objets en cours d'acquisition » — sans Disponibilité,
 *  la comparaison n'a pas de terme et le RATIO n'existe pas. */
export function barterRefusal(t: TrappingData | undefined): RaisonDuRefus | null {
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
export function effetsDuTroc(s: Jeu, m: Pick<MerchantState, 'compagnie'>, opts: Pick<DemandeDeTroc, 'giveArticle' | 'getStockId'>): { effet: Required<Pick<ActiveEffect, 'disponibiliteAuTroc'>>; article: IdDArticle }[] {
  const portes = effectifDeLaCompagnie(s, m.compagnie).flatMap((h) => effetsAgissants(h).flatMap((e) => (e.disponibiliteAuTroc ? [e as typeof e & Required<Pick<ActiveEffect, 'disponibiliteAuTroc'>>] : [])));
  return ([[-1, opts.getStockId], [1, opts.giveArticle]] as const).flatMap(([crans, article]) => {
    const duSens = portes.filter((e) => e.disponibiliteAuTroc.crans === crans);
    const effet = duSens.find((e) => e.disponibiliteAuTroc.article === article) ?? duSens.find((e) => e.disponibiliteAuTroc.article === undefined);
    return effet ? [{ effet, article }] : [];
  });
}

/** Les crans que ces effets donnent à chaque bien du Troc `opts`. ADE3 34 l.47 */
export const cransDuTroc = (s: Jeu, m: Pick<MerchantState, 'compagnie'>, opts: Pick<DemandeDeTroc, 'giveArticle' | 'getStockId'>): CransDuTroc =>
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

/** L'objet `i` de `hero` se cède-t-il au Troc : ni détruit, ni porté ni tenu (`isHeld`), ni l'équipement d'un franc-tireur (`estIncessible`) ? */
export const cedable = (hero: Combatant, i: ItemInstance, cat: Catalogue): boolean => !i.destroyed && !isHeld(hero, i) && !i.propreAuFranc && !estIncessible(hero, i, cat);

/** Les unités de l'article `article` que `hero` cède au Troc, jusqu'à `n`, par uid d'objet : prises à ses cédables
 *  (`exemplairesCedables`). MyEdO/game#5571 */
export function unitesCedees(hero: Combatant, article: IdDArticle, n: number, s: Pick<Jeu, 'gameTime' | 'merchant'>, cat: Catalogue): Record<string, number> {
  const cedables = new Set(exemplairesCedables(hero, article, s, cat));
  return prisesDesObjets([hero], (i) => cedables.has(i), n)[hero.id] ?? {};
}

/** Exemplaires CÉDABLES (`cedable`) au Troc de l'article `article` (`IdDArticle`) chez un héros : de la Taille du premier, dont le prix est
 *  celui de sa version (ADE II 12 l.106), et du prix qu'il paraît valoir (`facteurFeint`), le plus élevé d'abord ; les répliques à part, après. */
export function exemplairesCedables(hero: Combatant, article: IdDArticle, s: Pick<Jeu, 'gameTime' | 'merchant'>, cat: Catalogue): ItemInstance[] {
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
  const recu = ficheRecue && sousSonOffre(m, opts.getStockId, ficheRecue, cat);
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
export function troquerLesObjets(get: Get, set: Set): void {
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
  const acquis = Array.from({ length: getCount }, () => objetDeLArticle(opts.getStockId, s.forgerUnId, contexte, m.offre, cat, defautPorte(m, opts.getStockId))).filter((i) => i !== null).map((i) => ecrireLeGrimoire(i, jetsDeLIdentite(i.uid), cat));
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
  recevoirLesObjets(cedant, acquis, faits, source, cat); // biens acquis
  for (const { effet, article } of effetsDuTroc(get(), m, opts)) effet.disponibiliteAuTroc.article = article;
  set(touchActors(get()));
  set((s) => {
    const eid = s.merchant!.entityId;
    const persisted = s.merchantStocks[eid];
    return {
      ...ecrireLesPorteurs(s, { [opts.giveHeroId]: () => structuredClone([...cedant.items ?? []]) }, cat),
      merchant: { ...s.merchant!, stock: newStock, troc: null },
      merchantStocks: { ...s.merchantStocks, [eid]: { ...persisted, stock: newStock, rolledAt: persisted?.rolledAt ?? s.gameTime } },
    };
  });
  get().ecrireAuJournal(faits);
}
