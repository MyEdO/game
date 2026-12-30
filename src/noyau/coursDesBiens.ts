/** Les biens à cours : ce que paie leur marché selon les unités vendues dans la semaine. MyEdO/game#5215 */
import { semaineCourante } from '../engine/gages';
import { unitesDeLObjet } from '../engine/items/inventaire';
import { ficheDObjetPorte } from '../engine/items/naissance';
import type { TrappingData, TrappingResolver } from '../data/schemas/trappings.types';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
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
  const rang = (ventesDeLaSemaine(s, m.compagnie)[cours.marche] ?? 0) + (exemplairesParMarche(s, avant, m.compagnie, resolveTrapping)[cours.marche] ?? 0);
  return Array.from({ length: unites }, (_, i) => cours.parts[Math.min(rang + i, cours.parts.length - 1)]).reduce((n, part) => n + part, 0) / unites;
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
  const vendues = Object.entries(exemplairesParMarche(s, uids, id, resolveTrapping));
  if (!vendues.length) return undefined;
  const avant = ventesDeLaSemaine(s, id);
  return { semaine: semaineCourante(s), nombres: { ...avant, ...Object.fromEntries(vendues.map(([marche, n]) => [marche, (avant[marche] ?? 0) + n])) } };
}
