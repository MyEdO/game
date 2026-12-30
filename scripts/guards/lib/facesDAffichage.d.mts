import type { CorpusFile } from './sourceCorpus.mjs';

/** Finding de la garde de FACE D'AFFICHAGE (#1988 §7) — (b) identité, (c) face de donnée en `string`,
 *  (d) liant littéral. `face` : la fonction en cause. */
export interface FaceFinding {
  line: number;
  detail: string;
  rule: 'face-affichage-identite' | 'face-donnee-string' | 'liant-litteral-de-face';
  face: string;
}
export function collectFacesDAffichage(fichiers: readonly Pick<CorpusFile, 'rel' | 'text'>[]): Map<string, string>;
export function scanFaceDAffichageIdentite(relPath: string, contenu: string, faces: ReadonlyMap<string, string>): FaceFinding[];
export function scanFaceDeDonneeString(relPath: string, contenu: string): FaceFinding[];
export const COUTURE_DES_LIBELLES: readonly string[];
export function scanLiantsLitterauxDesFaces(relPath: string, contenu: string): FaceFinding[];
