import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { HitLocation } from './localisations';
import { findTableEntry } from './tables';
import type { BodyShape } from './types';

const tablesDuCorps = (cat: Catalogue) => garanti(cat['localisation.json']?.personnage, 'personnage', 'table de localisation');

/** La forme dont un corps de forme `shape` lit la table : la sienne si elle en a une, ouverte par sa règle optionnelle, sinon celle
 *  de l'humanoïde. LDB 76 l.15-29 ; AA 09 l.92-106 */
export function formeDeLocalisation(shape: BodyShape, cat: Catalogue): BodyShape {
  const { shapes, formesOptionnelles } = tablesDuCorps(cat);
  const regle = formesOptionnelles?.[shape];
  return shapes[shape] && (!regle || regleActive(regle.id, cat)) ? shape : 'humanoide';
}

/** LDB « Point d'Impact des Créatures » p.312. */
export function hitLocationByShape(reversed: number, shape: BodyShape = 'humanoide', cat: Catalogue = catalogueDuProcessus()): HitLocation {
  return findTableEntry(tablesDuCorps(cat).shapes[formeDeLocalisation(shape, cat)], reversed).loc;
}
