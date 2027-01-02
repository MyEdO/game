/** Les biens à cours : ce que paie leur marché selon les unités vendues dans la semaine. MyEdO/game#5215 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import { catalogueDu } from '../engine/catalogueDu';
import { semaineCourante } from '../engine/gages';
import { unitesDeLObjet } from '../engine/items/inventaire';
import { ficheDObjetPorte } from '../engine/items/naissance';
import { toBrass } from '../engine/money';
import type { TrappingData, TrappingResolver } from '../data/schemas/trappings.types';
import { compagnieParId, effectifDeLaCompagnie, passifsDeLaBande } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { MerchantState } from './etalDuMarchand';

/** Le marché à cours de la fiche `t` (`TrappingData.valeurDeRevente`) ; `undefined` : elle se vend sans cours. */
const coursDeLaFiche = (t: TrappingData | undefined) => (typeof t?.valeurDeRevente === 'object' ? t.valeurDeRevente.cours : undefined);

/** Les unités à cours que portent les membres de la compagnie de la visite `m`, parmi les objets `uids`, par marché. */
function exemplairesParMarche(s: Jeu, uids: ReadonlySet<string>, compagnie: IdDeCompagnie, resolveTrapping: TrappingResolver): Record<string, number> {
  const nombres: Record<string, number> = {};
  for (const it of effectifDeLaCompagnie(s, compagnie).flatMap((h) => h.items ?? [])) {
    const cours = uids.has(it.uid) ? coursDeLaFiche(ficheDObjetPorte(it, resolveTrapping)) : undefined;
    if (cours) nombres[cours.marche] = (nombres[cours.marche] ?? 0) + unitesDeLObjet(it);
  }
  return nombres;
}

/** Les unités que la compagnie `id` a vendues cette semaine, par marché (`Compagnie.ventes`). */
function ventesDeLaSemaine(s: Jeu, id: IdDeCompagnie): Readonly<Record<string, number>> {
  const ventes = compagnieParId(s, id)?.ventes;
  return ventes?.semaine === semaineCourante(s) ? ventes.nombres : {};
}

/** Le pourcentage de leur valeur que paie l'étal de la visite `m` pour `unites` de l'objet `uid` de fiche `t` : la moyenne
 *  de celui de chacune, son cours au rang que lui donnent les unités vendues par la compagnie cette semaine, celles du
 *  panier de vente avant lui, tout le panier s'il n'y est pas, et celles du lot avant elle ; cent pour une fiche sans
 *  cours. MyEdO/game#5215 ; MyEdO/game#5571 */
export function partDuCours(s: Jeu, m: Pick<MerchantState, 'compagnie' | 'sellCart'>, t: TrappingData | undefined, uid: string, unites: number, resolveTrapping: TrappingResolver): number {
  const cours = coursDeLaFiche(t);
  if (!cours) return 100;
  const panier = (m.sellCart ?? []).map((c) => c.uid);
  const avant = new Set(panier.includes(uid) ? panier.slice(0, panier.indexOf(uid)) : panier);
  return partAuRang(cours, (ventesDeLaSemaine(s, m.compagnie)[cours.marche] ?? 0) + (exemplairesParMarche(s, avant, m.compagnie, resolveTrapping)[cours.marche] ?? 0), unites) * majorationDuCours(s, m.compagnie) / 100;
}

/** Ce que le marché d'un bien à cours paie à la compagnie `id`, pour cent de son cours (op passive `coursMajore`). PUR. */
const majorationDuCours = (s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie): number =>
  passifsDeLaBande(s, id, 'coursMajore').reduce((n, { pct }) => n + pct, 100);

/** La part de leur valeur que paie le marché `cours` pour `unites`, la première vendue au rang `rang` de la semaine. PUR. */
const partAuRang = ({ parts }: NonNullable<ReturnType<typeof coursDeLaFiche>>, rang: number, unites: number): number =>
  Array.from({ length: unites }, (_, i) => parts[Math.min(rang + i, parts.length - 1)]).reduce((n, part) => n + part, 0) / unites;

/** Ce que rapportent, en sous, `n` exemplaires de `objet` que la compagnie `id` vend de son coffre : au cours de leur marché, sans lui à leur prix ; `null` : sans prix. PUR. */
export function prixDesExemplaires(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie, objet: Id<'trapping'>, n: number): number | null {
  const t = entreeDe('trappings', objet, catalogueDu(s)), cours = coursDeLaFiche(t);
  if (!t?.price || typeof t.price !== 'object') return null;
  return Math.round(toBrass(t.price) * n * (cours ? partAuRang(cours, ventesDeLaSemaine(s, id)[cours.marche] ?? 0, n) * majorationDuCours(s, id) / 100 : 100) / 100);
}

/** Le cours du prochain exemplaire de chaque marché dont la compagnie de la visite `m` porte un objet : cet objet, le
 *  premier hors du panier de vente s'il en reste, et la part de sa valeur (`partDuCours`). PUR. MyEdO/game#5215 */
export function coursDuProchain(s: Jeu, m: Pick<MerchantState, 'compagnie' | 'sellCart'>, resolveTrapping: TrappingResolver): { marche: string; objet: string; part: number }[] {
  const auPanier = new Set((m.sellCart ?? []).map((c) => c.uid));
  const parMarche = new Map<string, { marche: string; objet: string; part: number }>();
  for (const it of effectifDeLaCompagnie(s, m.compagnie).flatMap((h) => h.items ?? [])) {
    const t = ficheDObjetPorte(it, resolveTrapping);
    const cours = auPanier.has(it.uid) ? undefined : coursDeLaFiche(t);
    if (cours && !parMarche.has(cours.marche)) parMarche.set(cours.marche, { marche: cours.marche, objet: it.label, part: partDuCours(s, m, t, it.uid, 1, resolveTrapping) });
  }
  return [...parMarche.values()];
}

/** Les ventes de la semaine de la compagnie `id`, les unités à cours des objets `uids` comprises ; `undefined` : aucune. */
export function ventesAvec(s: Jeu, id: IdDeCompagnie, uids: ReadonlySet<string>, resolveTrapping: TrappingResolver): Compagnie['ventes'] {
  return ventesPlus(s, id, exemplairesParMarche(s, uids, id, resolveTrapping));
}

/** Celles où `n` exemplaires de `objet` sortis de son coffre sont compris ; `undefined` : il n'est pas à cours. */
export function ventesDuCoffre(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie, objet: Id<'trapping'>, n: number): Compagnie['ventes'] {
  const cours = coursDeLaFiche(entreeDe('trappings', objet, catalogueDu(s)));
  return ventesPlus(s, id, cours ? { [cours.marche]: n } : {});
}

/** Les ventes de la semaine de la compagnie `id`, les unités `nombres` par marché comprises. */
function ventesPlus(s: Jeu, id: IdDeCompagnie, nombres: Readonly<Record<string, number>>): Compagnie['ventes'] {
  const vendues = Object.entries(nombres);
  if (!vendues.length) return undefined;
  const avant = ventesDeLaSemaine(s, id);
  return { semaine: semaineCourante(s), nombres: { ...avant, ...Object.fromEntries(vendues.map(([marche, n]) => [marche, (avant[marche] ?? 0) + n])) } };
}
