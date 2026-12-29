/** Réunir deux documents de l'atelier sans rien perdre : ce qu'un fichier importé apporte, ou ce qu'un autre onglet a
 *  gardé depuis la dernière lecture. MyEdO/game#7794 */
import { jsonCanonique } from '../../src/lib/jsonCanonique.mjs';
import { numerote } from '../../src/lib/numerote';
import { aLIdentifiant, memePersonne } from './atelier';
import type { PnjGarde, RencontreGardee } from './mesPnj';
import { sansNumero } from './rencontres';

/** Une sorte d'éléments du document : la clé qui en nomme un, l'élément sous une autre clé, et une clé libre pour lui. */
interface Sorte<T> { cle: (x: T) => string; sous: (x: T, cle: string) => T; libre: (cle: string, prises: ReadonlySet<string>) => string }

const PNJ: Sorte<PnjGarde> = {
  cle: (p) => p.entite.id,
  sous: (p, id) => ({ ...p, entite: id ? aLIdentifiant(memePersonne(p.entite), id) : { ...p.entite, id, individu: undefined } }),
  libre(_id, prises) {
    let n = 1;
    while (prises.has(`pnj-${n}`)) n += 1;
    return `pnj-${n}`;
  },
};
const RENCONTRE: Sorte<RencontreGardee> = {
  cle: (r) => r.nom,
  sous: (r, nom) => ({ ...r, nom }),
  libre: (nom, prises) => numerote(sansNumero(nom), prises, 2),
};

/** Une liste réunie, et ce qui y est entré : l'élément, et la clé `de` qu'il portait. */
interface Reunie<T> { liste: T[]; entres: { element: T; de: string }[] }

/** `mien` où entre ce que `autre` a changé depuis `base` : un élément changé d'un seul côté suit ce côté, disparition
 *  comprise ; changé des deux, le mien reste et l'autre entre sous une clé libre, sauf si le mien le porte déjà. */
function reunirLaListe<T>({ cle, sous, libre }: Sorte<T>, base: readonly T[], mien: readonly T[], autre: readonly T[]): Reunie<T> {
  const texte = (x: T) => jsonCanonique(sous(x, ''));
  const [deBase, miens, autres] = [base, mien, autre].map((l) => new Map(l.map((x) => [cle(x), texte(x)])));
  const parCle = new Map(autre.map((x) => [cle(x), x]));
  const inchange = (k: string) => miens.get(k) === deBase.get(k);
  const tenus = mien.flatMap((x) => {
    const k = cle(x);
    return !inchange(k) || miens.get(k) === autres.get(k) ? [x] : parCle.has(k) ? [parCle.get(k)!] : [];
  });
  const prises = new Set([...tenus.map(cle), ...autres.keys()]);
  const textes = new Set(tenus.map(texte));
  const entres = autre.flatMap((x) => {
    const [k, t] = [cle(x), autres.get(cle(x))!];
    if (t === deBase.get(k) || t === miens.get(k) || (miens.has(k) && inchange(k))) return [];
    if (!miens.has(k)) return [{ element: x, de: k }];
    if (textes.has(t)) return [];
    const neuve = libre(k, prises);
    prises.add(neuve);
    return [{ element: sous(x, neuve), de: k }];
  });
  return { liste: [...tenus, ...entres.map((x) => x.element)], entres };
}

/** Les PNJ et les rencontres d'un document. */
export interface Contenu { pnj: readonly PnjGarde[]; rencontres: readonly RencontreGardee[] }

/** Le document `mien` où entre ce que `autre` a changé depuis `base` (`reunirLaListe`) ; `base` absente, tout ce que
 *  `autre` porte est neuf. */
export const reunir = (mien: Contenu, autre: Contenu, base: Contenu = { pnj: [], rencontres: [] }): { pnj: Reunie<PnjGarde>; rencontres: Reunie<RencontreGardee> } => ({
  pnj: reunirLaListe(PNJ, base.pnj, mien.pnj, autre.pnj),
  rencontres: reunirLaListe(RENCONTRE, base.rencontres, mien.rencontres, autre.rencontres),
});
