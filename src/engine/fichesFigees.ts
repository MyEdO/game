import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Ce que les lectures en cours ont déjà collecté de chaque fiche figée, par catalogue. */
const figees = new Map<object, { cat?: Catalogue; collectes: Map<string, readonly unknown[]> }>();

/** `lire`, pendant quoi rien n'écrit sur les `fiches` : chaque collecte qui passe par `collecteDeLaFiche` ne s'y fait qu'une fois. */
export function surFichesFigees<T>(fiches: readonly object[], lire: () => T): T {
  const neuves = fiches.filter((c) => !figees.has(c));
  for (const c of neuves) figees.set(c, { collectes: new Map() });
  try { return lire(); } finally { for (const c of neuves) figees.delete(c); }
}

/** La collecte `nom` de la fiche `c`, en une liste neuve : celle déjà faite tant que `c` est figée (`surFichesFigees`), sinon `collecter`. */
export function collecteDeLaFiche<T>(c: object, nom: string, cat: Catalogue, collecter: () => T[]): T[] {
  const figee = figees.get(c);
  if (!figee) return collecter();
  if (figee.cat !== cat) { figee.cat = cat; figee.collectes.clear(); }
  if (!figee.collectes.has(nom)) figee.collectes.set(nom, collecter());
  return [...figee.collectes.get(nom) as readonly T[]];
}
