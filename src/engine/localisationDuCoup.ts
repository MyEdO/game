import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { HitLocation } from './localisations';
import { findTableEntry } from './tables';
import type { BodyShape } from './types';

/** LDB « Point d'Impact des Créatures » p.312. */
export function hitLocationByShape(reversed: number, shape: BodyShape = 'humanoide', cat: Catalogue = catalogueDuProcessus()): HitLocation {
  const { shapes } = garanti(cat['localisation.json']?.personnage, 'personnage', 'table de localisation');
  return findTableEntry(shapes[shape] ?? shapes.humanoide, reversed).loc;
}
