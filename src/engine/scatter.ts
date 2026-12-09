/** Dispersion — LDB 14 l.142-151, table `dispersion.json` du catalogue (dé `die`). PUR : dés reçus, catalogue injecté. */
import { chebyshev } from './grid';
import { findTableEntry, type DeDeTable } from './tables';
import { deDeTirageDe, rangeesDe } from '../data/schemas/rangees';
import type { RangeeDe } from '../data/schemas/rangees';
import type * as dispersion from '../data/schemas/defs/dispersion';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';

export interface Pt {
  x: number;
  y: number;
}

export type RangeeDeDispersion = RangeeDe<typeof dispersion>;

/** Le dé de direction du diagramme de Dispersion. LDB 14 l.144 */
export function deDeDispersion(cat: Catalogue = catalogueDuProcessus()): DeDeTable {
  return deDeTirageDe<typeof dispersion>(garanti(cat['dispersion.json'], 'dispersion.json', 'document dispersion.json'));
}

/** La rangée du diagramme que désigne le dé de direction `direction`. LDB 14 l.144-151 */
export function rangeeDeDispersion(direction: number, cat: Catalogue = catalogueDuProcessus()): RangeeDeDispersion {
  return findTableEntry(rangeesDe<typeof dispersion>(garanti(cat['dispersion.json'], 'dispersion.json', 'document dispersion.json')), direction);
}

/** La rangée décale-t-elle l'objet, donc demande-t-elle un dé de distance. LDB 14 l.151 */
export const rangeeADistance = (r: Pick<RangeeDeDispersion, 'dx' | 'dy'>): boolean => r.dx !== 0 || r.dy !== 0;

/** La demi-distance en mètres entre `from` et `to`, plafond de la distance d'une arme de jet. LDB 14 l.151 */
export const demiDistance = (from: Pt, to: Pt, metresPerTile: number): number => (chebyshev(from, to) * metresPerTile) / 2;

/**
 * Case d'arrivée d'une Dispersion (LDB 14 l.142-151) sur les dés tombés : la rangée du dé `direction`, décalée de
 * `distanceM` mètres (déjà bornés par l'appelant) depuis le lanceur `from` ou la cible `to`, convertis en cases de
 * `metresPerTile` ; `bounds` borne à la carte, sans bornes plancher 0.
 */
export function scatter(from: Pt, to: Pt, direction: number, distanceM: number, metresPerTile: number, bounds: { w: number; h: number } | undefined, cat: Catalogue = catalogueDuProcessus()): Pt {
  const clamp = (p: Pt): Pt => ({
    x: Math.max(0, bounds ? Math.min(bounds.w - 1, p.x) : p.x),
    y: Math.max(0, bounds ? Math.min(bounds.h - 1, p.y) : p.y),
  });
  const rangee = rangeeDeDispersion(direction, cat);
  const origine = rangee.depuis === 'lanceur' ? from : to;
  if (!rangeeADistance(rangee)) return clamp({ x: origine.x, y: origine.y });
  const distTiles = Math.max(0, Math.round(distanceM / metresPerTile));
  return clamp({ x: origine.x + rangee.dx * distTiles, y: origine.y + rangee.dy * distTiles });
}
