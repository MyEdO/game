import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Ce que les lectures en cours tiennent d'une fiche figée, par catalogue : ses collectes, et ses mesures face à une autre. */
interface FicheFigee { cat?: Catalogue; collectes: Map<string, readonly unknown[]>; mesures: Map<FicheFigee, Map<string, unknown>> }
const figees = new Map<object, FicheFigee>();

/** `lire`, pendant quoi rien n'écrit sur les `fiches` : chaque collecte qui passe par `collecteDeLaFiche` ne s'y fait qu'une fois. */
export function surFichesFigees<T>(fiches: readonly object[], lire: () => T): T {
  const neuves = fiches.filter((c) => !figees.has(c));
  for (const c of neuves) figees.set(c, { collectes: new Map(), mesures: new Map() });
  try { return lire(); } finally { for (const c of neuves) figees.delete(c); }
}

/** La fiche `c` vient d'être écrite : les lectures en cours ne tiennent plus rien d'elle. */
export function relireLaFiche(c: object): void {
  const ecrite = figees.get(c);
  if (!ecrite) return;
  ecrite.collectes.clear();
  for (const { mesures } of figees.values()) if (mesures === ecrite.mesures) mesures.clear(); else mesures.delete(ecrite);
}

/** Ce que les lectures en cours tiennent de la fiche `c` sous `cat` ; `undefined` si elle n'est pas figée. */
function figeeSous(c: object, cat: Catalogue): FicheFigee | undefined {
  const figee = figees.get(c);
  if (figee && figee.cat !== cat) { figee.cat = cat; figee.collectes.clear(); figee.mesures.clear(); }
  return figee;
}

/** La mesure de la fiche `a` face à la fiche `b`, que `lu` achève de nommer : celle déjà faite tant que les deux sont figées
 *  (`surFichesFigees`), sinon `mesurer`. */
export function mesureDesFiches<T>(a: object, b: object, lu: readonly unknown[], cat: Catalogue, mesurer: () => T): T {
  const deA = figeeSous(a, cat), deB = figeeSous(b, cat);
  if (!deA || !deB) return mesurer();
  const face = deA.mesures.get(deB) ?? deA.mesures.set(deB, new Map()).get(deB)!;
  const cle = JSON.stringify(lu);
  if (!face.has(cle)) face.set(cle, mesurer());
  return face.get(cle) as T;
}

/** La collecte `nom` de la fiche `c`, en une liste neuve : celle déjà faite tant que `c` est figée (`surFichesFigees`), sinon `collecter`. */
export function collecteDeLaFiche<T>(c: object, nom: string, cat: Catalogue, collecter: () => T[]): T[] {
  const figee = figeeSous(c, cat);
  if (!figee) return collecter();
  if (!figee.collectes.has(nom)) figee.collectes.set(nom, collecter());
  return [...figee.collectes.get(nom) as readonly T[]];
}
