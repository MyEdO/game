/** Dispersion — LDB 14 l.142-151, table `dispersion.json` du catalogue (dé `die`). PUR : RNG et catalogue injectés. */
import { RNG, d10, rollDice } from './dice';
import { chebyshev } from './grid';
import { findTableEntry } from './tables';
import { deDeTirageDe, rangeesDe } from '../data/schemas/rangees';
import type * as dispersion from '../data/schemas/defs/dispersion';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';

export interface Pt {
  x: number;
  y: number;
}

/**
 * Tuile d'atterrissage d'une Dispersion (LDB 14 l.142-151). `from` = lanceur, `to` = cible,
 * `metresPerTile` = échelle de la scène ; `bounds` borne à la carte, sans bornes plancher 0.
 */
export function scatter(from: Pt, to: Pt, rng: RNG, metresPerTile: number, bounds: { w: number; h: number } | undefined, cat: Catalogue = catalogueDuProcessus()): Pt {
  const clamp = (p: Pt): Pt => ({
    x: Math.max(0, bounds ? Math.min(bounds.w - 1, p.x) : p.x),
    y: Math.max(0, bounds ? Math.min(bounds.h - 1, p.y) : p.y),
  });
  const diagramme = garanti(cat['dispersion.json'], 'dispersion.json', 'document dispersion.json');
  const rangee = findTableEntry(rangeesDe<typeof dispersion>(diagramme), rollDice(deDeTirageDe<typeof dispersion>(diagramme), rng));
  const origine = rangee.depuis === 'lanceur' ? from : to;
  if (rangee.dx === 0 && rangee.dy === 0) return clamp({ x: origine.x, y: origine.y });
  const halfM = (chebyshev(from, to) * metresPerTile) / 2;
  const distM = Math.min(d10(rng) + d10(rng), halfM);
  const distTiles = Math.max(0, Math.round(distM / metresPerTile));
  return clamp({ x: origine.x + rangee.dx * distTiles, y: origine.y + rangee.dy * distTiles });
}
