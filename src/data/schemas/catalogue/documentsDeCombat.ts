import { garanti } from '../../../lib/garanti';
import { file as fichierDesIncidentsDeSalve } from '../defs/artillery-misfire';
import { file as fichierDesCritiques } from '../defs/criticals';
import { file as fichierDEmpoignade } from '../defs/grapple';
import { file as fichierDesCritiquesDeStructure } from '../defs/structure-criticals';
import type { Catalogue } from './catalogue';

/** LDB 14 l.159-169 ; CRB 036 l.223-229 */
export function reglesDEmpoignade(cat: Catalogue) {
  return garanti(cat[fichierDEmpoignade], 'empoignade', 'procédure d’Empoignade');
}

/** LDB 18 l.53-62 ; CRB 038 l.45-53 */
export const tablesDesCritiquesDuLivreDeBase = (cat: Catalogue) =>
  (cat[fichierDesCritiques] ?? []).filter((doc) => doc.jeu !== 'aa');

/** AA 10 l.116-127 */
export const documentDesCritiquesDeStructure = (cat: Catalogue) => cat[fichierDesCritiquesDeStructure];

/** AA 10 l.264-277 */
export const porteLesIncidentsDeSalve = (cat: Catalogue): boolean => !!cat[fichierDesIncidentsDeSalve];
