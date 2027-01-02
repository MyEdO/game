/** LES PLACES D'UNE VILLE : les points nommés, orientés, où l'on se tient pour faire quelque chose, quel que soit celui qui s'y tient. PUR. MyEdO/game#8163 */

/** Où l'on s'assied : à cheval ou sur un siège, à la hauteur `hautM` (m) du plancher. */
export interface Assise { sur: 'selle' | 'siege'; hautM: number }
/** Une place, au relevé (m), son `lacet` en degrés ; `adresse`, celle où elle se trouve ; `solM`, la cote (m) au-dessus de la rue d'un plancher à l'étage. */
export interface PlaceDeVille { id: string; adresse?: string; x: number; z: number; lacet: number; solM?: number; assise?: Assise }
export type PlacesDeVille = ReadonlyMap<string, PlaceDeVille>;

const CHAMPS: ReadonlySet<string> = new Set(['id', 'adresse', 'x', 'z', 'lacet', 'solM', 'assise'] satisfies (keyof PlaceDeVille)[]);

const estUneAssise = (valeur: unknown): valeur is Assise => typeof valeur === 'object' && valeur !== null && 'sur' in valeur && (valeur.sur === 'selle' || valeur.sur === 'siege')
  && 'hautM' in valeur && Number.isFinite(valeur.hautM);

/** Les places que sert la ville, par leur id ; lève ce qu'elles ont d'invalide. */
export function lireLesPlacesDeVille(brutes: readonly PlaceDeVille[], adresses: ReadonlyMap<string, unknown>): PlacesDeVille {
  const lues = new Map<string, PlaceDeVille>();
  for (const place of brutes) {
    const { id, adresse, x, z, lacet, solM, assise } = place;
    if (typeof id !== 'string' || !id || lues.has(id) || ![x, z, lacet].every(Number.isFinite) || Object.keys(place).some((champ) => !CHAMPS.has(champ))
      || (adresse !== undefined && !adresses.has(adresse)) || (solM !== undefined && !Number.isFinite(solM)) || (assise !== undefined && !estUneAssise(assise))) {
      throw new Error('Place invalide : ' + JSON.stringify(place));
    }
    lues.set(id, place);
  }
  return lues;
}
