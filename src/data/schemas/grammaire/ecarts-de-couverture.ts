// Feuillet PUR, sans import : Node nu le charge (`scripts/raw/check-source-tables.mjs`).

/**
 * COUVERTURE d'une suite de fourchettes `{min, max}` — invariant PARTAGÉ des tables que
 * `findTableEntry` (`src/engine/tables.ts`) lit : le domaine est couvert EXACTEMENT une fois, sans
 * trou ni chevauchement, chaque borne haute un ENTIER. Rend la liste des écarts (vide = conforme), à verser dans le refus NOMINATIF
 * de la def appelante.
 *
 * ORDRE INERTE : les fourchettes sont triées par `min` avant mesure — les deux bornes étant
 * authorées, réordonner les rangées au Codex ne change RIEN au tirage, et ne doit donc rien refuser.
 * `jusqua: 'ouverte'` = la dernière fourchette n'a PAS de plafond (`max: null`, cf. la bande
 * « 71 et + », LDB 07 l.70) ; sinon la borne haute exacte est exigée. `depuis: 'ouverte'` = la
 * première n'a PAS de plancher (`min: null`, « 50 ou moins », MDG 74 l.68) ; sinon la borne basse
 * exacte est exigée.
 */
export function ecartsDeCouverture<F extends { min?: number | null; max?: number | null }>(
  fourchettes: readonly F[],
  depuis: number | 'ouverte',
  jusqua: number | 'ouverte',
  nom: (f: F) => string,
): string[] {
  if (!fourchettes.length) return ['aucune fourchette'];
  const ecarts: string[] = [];
  const plancher = (f: F) => f.min ?? Number.NEGATIVE_INFINITY;
  const triees = [...fourchettes].sort((a, b) => plancher(a) - plancher(b));
  let attendu = depuis === 'ouverte' ? Number.NEGATIVE_INFINITY : depuis;
  for (const [i, f] of triees.entries()) {
    if (i === 0 && depuis === 'ouverte') {
      if (f.min !== null) ecarts.push(`${nom(f)} est la PREMIÈRE et porte un plancher (${f.min}) : sa borne basse reste OUVERTE (\`min: null\`)`);
    } else if (f.min !== attendu) ecarts.push(`${nom(f)} commence à ${f.min} au lieu de ${attendu}`);
    if (i === triees.length - 1 && jusqua === 'ouverte') {
      if (f.max !== null) ecarts.push(`${nom(f)} est la DERNIÈRE et porte un plafond (${f.max}) : sa borne haute reste OUVERTE (\`max: null\`)`);
      return ecarts;
    }
    if (typeof f.max !== 'number') {
      ecarts.push(`${nom(f)} n'a pas de borne haute`);
      return ecarts;
    }
    if (typeof f.min === 'number' && f.max < f.min) ecarts.push(`${nom(f)} finit (${f.max}) avant de commencer (${f.min})`);
    if (!Number.isInteger(f.max)) ecarts.push(`${nom(f)} finit à ${f.max}, qui n'est pas un entier`);
    attendu = f.max + 1;
  }
  if (jusqua !== 'ouverte' && attendu !== jusqua + 1) {
    ecarts.push(`la dernière fourchette s'arrête à ${attendu - 1} au lieu de ${jusqua}`);
  }
  return ecarts;
}
