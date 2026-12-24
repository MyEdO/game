import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { brasDeLaMain, type HitLocation } from './localisations';
import { findTableEntry } from './tables';
import { MAINS, type BodyShape, type Combatant } from './types';

/** LDB « Point d'Impact des Créatures » p.312. */
export function hitLocationByShape(reversed: number, shape: BodyShape = 'humanoide', cat: Catalogue = catalogueDuProcessus()): HitLocation {
  const { shapes } = garanti(cat['localisation.json']?.personnage, 'personnage', 'table de localisation');
  return findTableEntry(shapes[shape] ?? shapes.humanoide, reversed).loc;
}

/** Les bras que `c` porte encore, dans l'ordre des mains : ceux de sa forme, sans ceux qu'il a perdus. CRB 038 l.160 ; #6164 */
export function brasPresents(c: Combatant, cat: Catalogue): HitLocation[] {
  const { shapes } = garanti(cat['localisation.json']?.personnage, 'personnage', 'table de localisation');
  const forme = shapes[c.bodyShape ?? 'humanoide'] ?? shapes.humanoide;
  return MAINS.map(brasDeLaMain).filter((loc) => forme.some((e) => e.loc === loc)
    && !c.traumas?.some((t) => t.location === loc && t.partieDuBras === 'bras'));
}
