import { garanti } from '../../../lib/garanti';
import { file as fichierDesIncidentsDeSalve } from '../defs/combat/artillery-misfire';
import { file as fichierDesCritiques } from '../defs/combat/criticals';
import { file as fichierDEmpoignade } from '../defs/combat/grapple';
import { file as fichierDesCritiquesDeStructure } from '../defs/combat/structure-criticals';
import type { Catalogue } from './catalogue';

/** LDB 14 l.157-167 ; CRB 036 l.223-229 */
export function reglesDEmpoignade(cat: Catalogue) {
  return garanti(cat[fichierDEmpoignade], 'empoignade', 'procédure d’Empoignade');
}

/** LDB 18 l.53-62 ; CRB 038 l.45-53 ; AA 45 l.15 */
export const documentsDesCritiques = (cat: Catalogue) => cat[fichierDesCritiques] ?? [];

/** AA 77 l.24-35 */
export const documentDesCritiquesDeStructure = (cat: Catalogue) => cat[fichierDesCritiquesDeStructure];

/** AA 79 l.38-51 */
export const porteLesIncidentsDeSalve = (cat: Catalogue): boolean => !!cat[fichierDesIncidentsDeSalve];
