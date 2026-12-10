// JSON CANONIQUE (#3080) — module PUR qui n'importe qu'un `.mjs` (patron de `src/lib/ordre.mjs` : un `.mjs` entre
// dans la clôture statique de `npm run gates`, qui ne porte aucun module TypeScript).

import { estObjet } from './objet.mjs'

/** Le JSON d'une valeur, clés TRIÉES à chaque niveau (ordre des unités de code, celui de `.sort()`), une clé
 *  de valeur `undefined` omise et un élément `undefined` de liste rendu `null`, comme par `JSON.stringify` :
 *  deux valeurs égales en profondeur ont le même texte, quel que soit l'ordre d'insertion de leurs clés.
 *  @type {(valeur: unknown) => string} */
export const jsonCanonique = (valeur) =>
  Array.isArray(valeur)
    ? `[${valeur.map((element) => (element === undefined ? 'null' : jsonCanonique(element))).join(',')}]`
    : valeur !== null && typeof valeur === 'object'
      ? `{${Object.keys(valeur).sort().filter((cle) => valeur[cle] !== undefined).map((cle) => `${JSON.stringify(cle)}:${jsonCanonique(valeur[cle])}`).join(',')}}`
      : JSON.stringify(valeur)

/** `jsonCanonique(a) === jsonCanonique(b)`, sans construire les textes (#6574) : un sous-arbre identique (`===`) est
 *  égal sans être parcouru.
 *  @type {(a: unknown, b: unknown) => boolean} */
export const memeJsonCanonique = (a, b) => {
  if (a === b) return true
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || (a.length !== b.length && a.length + b.length !== 1)) return false
    // Un élément de texte VIDE (trou, fonction, symbole, que `.join` rend `''`) ; `[x]` vide a le texte de `[]`, dont
    // le rang 0 absent se lit comme un trou.
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const ea = a[i]
      const eb = b[i]
      const videA = ea === undefined ? !(i in a) : typeof ea === 'function' || typeof ea === 'symbol'
      const videB = eb === undefined ? !(i in b) : typeof eb === 'function' || typeof eb === 'symbol'
      if (videA !== videB || (!videA && !memeJsonCanonique(ea ?? null, eb ?? null))) return false
    }
    return true
  }
  if (a !== null && typeof a === 'object') {
    if (!estObjet(b)) return false
    let cles = 0
    for (const cle of Object.keys(a)) {
      if (a[cle] === undefined) continue
      cles++
      if (b[cle] === undefined || !Object.prototype.propertyIsEnumerable.call(b, cle) || !memeJsonCanonique(a[cle], b[cle])) return false
    }
    for (const cle of Object.keys(b)) if (b[cle] !== undefined) cles--
    return cles === 0
  }
  if ((b !== null && typeof b === 'object') || typeof a === 'string' || typeof b === 'string') return false
  return JSON.stringify(a) === JSON.stringify(b)
}
