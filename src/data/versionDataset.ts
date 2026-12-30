/**
 * VERSION DES DATASETS (#1692) — le témoin d'ÉDITION porté par le SEAM de mutation, et rien d'autre.
 *
 * `src/data/overrides.ts` remplace le CONTENU d'un dataset sans jamais réassigner son binding
 * (`arr.splice(0, arr.length, …)`) : l'identité du tableau ne dit donc RIEN d'une édition, et tout
 * index construit une fois à l'import sert l'ancien monde jusqu'au rechargement de la page. Ce module
 * porte le compteur qu'un lecteur indexé consulte pour savoir si son index est encore juste.
 *
 * Il est une FEUILLE : aucun import exécutable (le type des clés, `CleDeDataset`, s'efface à la
 * compilation). C'est ce qui le rend consommable par `src/data/index.ts`, que le seam ne peut pas
 * atteindre (`overrides.ts` importe `./index` : y poser le compteur fermerait le cycle et le lirait
 * en TDZ).
 */
import type { CleDeDataset } from './schemas/_cles-de-dataset.generated';

/** Le compteur d'UN dataset, dans une CELLULE que le mémo capture UNE fois : une lecture chaude est
 *  une lecture de champ, jamais une recherche par chaîne dans une `Map`. `seed` : sa version à la dernière pose de son
 *  contenu livré. */
type Cellule = { v: number; seed: number };

const VERSIONS = new Map<string, Cellule>();

function cellule(cle: CleDeDataset): Cellule {
  let c = VERSIONS.get(cle);
  if (!c) VERSIONS.set(cle, (c = { v: 0, seed: 0 }));
  return c;
}

/** Version courante d'un dataset — 0 tant qu'aucune édition n'a eu lieu, +1 par écriture au seam. */
export function versionDuDataset(cle: CleDeDataset): number {
  return VERSIONS.get(cle)?.v ?? 0;
}

/** Écritures au seam, toutes clés confondues : la somme des compteurs, tenue à l'écriture. */
let ecritures = 0;
/** Combien de datasets ne portent pas leur contenu livré. */
let edites = 0;

/** Version de TOUS les datasets à la fois : la somme de leurs compteurs, qui croît strictement à chaque
 *  écriture au seam sur n'importe quelle clé (`bumperDataset` n'incrémente jamais que d'un). Le témoin
 *  d'une valeur dérivée d'un document qui référence le catalogue ENTIER — le verdict de schéma d'une
 *  scène (`noyau/validateScene.ts`), la marche (`noyau/monde/path.ts`, `noyau/monde/sceneRules.ts`) : une
 *  lecture de champ, posable sur un chemin chaud. */
export function versionDesDatasets(): number {
  return ecritures;
}

/** Marque un dataset comme ÉDITÉ — appelée par le seam d'écriture (`setDataset`/`setObjectDataset`/
 *  `resetData`), jamais par un lecteur. Tout index mémoïsé sur cette clé se reconstruira à sa
 *  prochaine lecture. */
export function bumperDataset(cle: CleDeDataset): void {
  const c = cellule(cle);
  if (c.v === c.seed) edites += 1;
  c.v += 1;
  ecritures += 1;
}

/** Écritures des RÈGLES MAISON (`engine/policy.ts`) : comptées sur `reglesOptionnelles`, sans écrire aucun document. */
let ecrituresDeRegles = 0;

/** Marque les règles maison comme changées : un bump de `reglesOptionnelles` hors de la bibliothèque. */
export function bumperLesRegles(): void {
  const auSeed = datasetAuSeed('reglesOptionnelles');
  ecrituresDeRegles += 1;
  bumperDataset('reglesOptionnelles');
  if (auSeed) marquerAuSeed('reglesOptionnelles');
}

/** Version des DOCUMENTS de la bibliothèque : les écritures au seam, hors celles des règles maison. */
export function versionDeLaBibliotheque(): number {
  return ecritures - ecrituresDeRegles;
}

/** Marque un dataset comme revenu à son contenu livré. */
export function marquerAuSeed(cle: CleDeDataset): void {
  const c = cellule(cle);
  if (c.v !== c.seed) edites -= 1;
  c.seed = c.v;
}

/** Ce dataset porte-t-il son contenu livré ? */
export const datasetAuSeed = (cle: CleDeDataset): boolean => {
  const c = cellule(cle);
  return c.v === c.seed;
};

/** La bibliothèque porte-t-elle partout son contenu livré ? */
export const bibliothequeAuSeed = (): boolean => edites === 0;

/**
 * Mémo d'une valeur DÉRIVÉE d'un dataset, invalidé par sa version — le NOYAU partagé de tout index
 * vivant (`indexParId`/`indexParChamp`, `src/data/index.ts`) et de toute vue dérivée (`TRAITS`,
 * `siegeEngines`, `defsGlobaux`). Le calcul est PARESSEUX : rien ne se construit à
 * l'import, la première lecture paie.
 */
export function memoParVersion<T>(cle: CleDeDataset | readonly CleDeDataset[], calcul: () => T): () => T {
  const cellules = (typeof cle === 'string' ? [cle] : cle).map(cellule);
  // Le témoin est un NOMBRE, jamais une chaîne fabriquée à la lecture : `bumperDataset` n'INCRÉMENTE
  // (jamais de remise à zéro), donc la SOMME des versions croît strictement à chaque écriture sur
  // l'une quelconque des clés — aucune collision possible, et le chemin chaud n'alloue rien.
  const somme = (): number => {
    let v = 0;
    for (let i = 0; i < cellules.length; i++) v += cellules[i].v;
    return v;
  };
  let version = -1;
  let valeur: T;
  return () => {
    const v = somme();
    if (v !== version) {
      valeur = calcul();
      version = v;
    }
    return valeur;
  };
}

/** Une entrée d'un dataset sans `variants` : l'entrée d'un dataset à variantes (`options.variantes`) se lit effective,
 *  sous un catalogue (`entreeDe`), jamais par un index de sa base. */
type SansVariantes<T> = [T] extends [{ readonly variants?: infer V }] ? (unknown extends V ? unknown : never) : unknown;

/**
 * INDEX VIVANT par un CHAMP quelconque (libellé, libellé minuscule, Vent, manœuvre octroyée…) : rend
 * l'ACCESSEUR, jamais la `Map` — l'index se reconstruit tout seul à la première lecture qui suit une
 * écriture au seam. `entrees` est le binding VIVANT du dataset (muté en place, identité stable) ;
 * une clef `undefined` écarte l'entrée de l'index (filtre porté par la clef, jamais par un
 * `entrees.filter(…)` qui figerait un tableau).
 */
export function indexParChamp<T, K>(
  cle: CleDeDataset,
  entrees: readonly T[] & SansVariantes<T>,
  clef: (e: T) => K | undefined,
): (k: K | null | undefined) => T | undefined {
  const index = memoParVersion(cle, () => {
    const m = new Map<K, T>();
    for (const e of entrees) {
      const c = clef(e);
      if (c !== undefined) m.set(c, e);
    }
    return m;
  });
  return (k) => (k == null ? undefined : index().get(k));
}

/** Index par `id` de chaque binding de dataset : UN par tableau, quel que soit le lecteur. */
const INDEX_PAR_ID = new WeakMap<readonly unknown[], { cle: CleDeDataset; index: (id: string | null | undefined) => unknown }>();

/** INDEX VIVANT par `id` STABLE — la forme de très loin la plus fréquente d'`indexParChamp`. Partagé
 *  par binding : deux lecteurs du même dataset (finder `findXById`, porte `entreeDeCategorie`) lisent
 *  le MÊME index. */
export function indexParId<T extends { id: string }>(
  cle: CleDeDataset,
  entrees: readonly T[] & SansVariantes<T>,
): (id: string | null | undefined) => T | undefined {
  let lu = INDEX_PAR_ID.get(entrees);
  if (!lu) INDEX_PAR_ID.set(entrees, (lu = { cle, index: indexParChamp(cle, entrees, (e) => e.id) }));
  else if (lu.cle !== cle) throw new Error(`indexParId : le binding de « ${lu.cle} » est relu sous la clé « ${cle} »`);
  return lu.index as (id: string | null | undefined) => T | undefined;
}
