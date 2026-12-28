/** Le dépôt que le poste sert à une page (`hotes/godot/servir.mjs --depot`) : ce qui s'y lit, et ce qui s'y écrit. MyEdO/game#5004 */

/** Le JSON que le poste rend à `chemin` ; lève s'il n'en rend pas. */
export async function lireAuDepot<T>(chemin: string): Promise<T> {
  const r = await fetch(chemin);
  if (!r.ok) throw new Error(`${chemin} introuvable (${r.status}) : la page n’est pas servie sur un dépôt.`);
  return await r.json() as T;
}

/** Écrit `texte` à `chemin` ; rend pourquoi il ne s'écrit pas, `null` s'il s'écrit. */
export async function ecrireAuDepot(chemin: string, texte: string, entetes: Record<string, string> = {}): Promise<string | null> {
  try {
    const r = await fetch(chemin, { method: 'PUT', body: texte, headers: entetes });
    return r.ok ? null : await r.text() || `${chemin} ne s’est pas écrit (${r.status}).`;
  } catch {
    return `${chemin} ne s’est pas écrit : le poste ne répond pas.`;
  }
}

/** Le texte du chapitre `ch` du livre `book` ; `null` s'il ne se lit pas. */
export async function chapitreAuDepot(book: string, ch: string): Promise<string | null> {
  const r = await fetch(`source/${book}/${ch}.md`);
  return r.ok ? r.text() : null;
}

/** L'index des chapitres du `Source/` du dépôt. */
export const INDEX_DU_SOURCE = 'source/manifest.json';
