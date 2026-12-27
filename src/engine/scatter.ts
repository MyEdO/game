/** Dispersion — LDB 14 l.142-151, table `dispersion.json` du catalogue (dé `die`). PUR : dés reçus, catalogue injecté. */
import { distanceEntre, enUnites } from './grid';
import { estContinue, type Echelle } from '../geometry/grid';
import { findTableEntry, type DeDeTable } from './tables';
import { deDeTirageDe, rangeesDe } from '../data/schemas/rangees';
import type { RangeeDe } from '../data/schemas/rangees';
import type * as dispersion from '../data/schemas/defs/combat/dispersion';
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
export const demiDistance = (from: Pt, to: Pt, echelle: Echelle): number => (distanceEntre(echelle, from, to) * (estContinue(echelle) ? echelle.metresParUnite : echelle)) / 2;

/** Les bornes d'une Dispersion : la carte, dont le coin (`x`, `y`) est l'origine s'il n'est pas dit. */
type Bornes = Partial<Pt> & { w: number; h: number };

/**
 * Point d'arrivée d'une Dispersion (LDB 14 l.142-151) sur les dés tombés : la rangée du dé `direction`, décalée de
 * `distanceM` mètres (déjà bornés par l'appelant) depuis le lanceur `from` ou la cible `to`, à l'échelle `echelle` ;
 * `bounds` borne à la carte, sans bornes plancher 0 sur une grille.
 */
export function scatter(from: Pt, to: Pt, direction: number, distanceM: number, echelle: Echelle, bounds: Bornes | undefined, cat: Catalogue = catalogueDuProcessus()): Pt {
  const clamp = (p: Pt): Pt => {
    if (!bounds) return estContinue(echelle) ? p : { x: Math.max(0, p.x), y: Math.max(0, p.y) };
    const { x = 0, y = 0, w, h } = bounds;
    const derniere = estContinue(echelle) ? 0 : 1;
    return { x: Math.max(x, Math.min(x + w - derniere, p.x)), y: Math.max(y, Math.min(y + h - derniere, p.y)) };
  };
  const rangee = rangeeDeDispersion(direction, cat);
  const origine = rangee.depuis === 'lanceur' ? from : to;
  if (!rangeeADistance(rangee)) return clamp({ x: origine.x, y: origine.y });
  const distance = enUnites(distanceM, echelle, (n) => Math.max(0, Math.round(n))) / distanceEntre(echelle, { x: 0, y: 0 }, { x: rangee.dx, y: rangee.dy });
  return clamp({ x: origine.x + rangee.dx * distance, y: origine.y + rangee.dy * distance });
}
