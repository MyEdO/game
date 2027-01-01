/** Dispersion — LDB 14 l.140-149, table `dispersion.json` du catalogue (dé `die`). PUR : dés reçus, catalogue injecté. */
import type { DiceSpec } from './dice';
import { distanceEntre, enUnites } from './grid';
import { estContinue, type Echelle } from '../geometry/grid';
import { findTableEntry, type DeDeTable } from './tables';
import { deDeTirageDe, rangeesDe } from '../data/schemas/rangees';
import type { RangeeDe } from '../data/schemas/rangees';
import type * as dispersion from '../data/schemas/defs/combat/dispersion';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';

/** Une case de la grille. */
export interface Pt {
  x: number;
  y: number;
}

/** Une rangée de la table de dispersion. */
export type RangeeDeDispersion = RangeeDe<typeof dispersion>;

/** Le dé de direction du diagramme de Dispersion. LDB 14 l.142 */
export function deDeDispersion(cat: Catalogue = catalogueDuProcessus()): DeDeTable {
  return deDeTirageDe<typeof dispersion>(garanti(cat['dispersion.json'], 'dispersion.json', 'document dispersion.json'));
}

/** Le dé de la distance, en mètres, où la Dispersion porte ce qui tombe. LDB 14 l.149 */
export const distanceDeDispersion = (cat: Catalogue): DiceSpec => garanti(cat['dispersion.json'], 'dispersion.json', 'document dispersion.json').distance;

const rangeesDuDiagramme = (cat: Catalogue): readonly RangeeDeDispersion[] =>
  rangeesDe<typeof dispersion>(garanti(cat['dispersion.json'], 'dispersion.json', 'document dispersion.json'));

/** La rangée du diagramme que désigne le dé de direction `direction`. LDB 14 l.142-149 */
export function rangeeDeDispersion(direction: number, cat: Catalogue = catalogueDuProcessus()): RangeeDeDispersion {
  return findTableEntry(rangeesDuDiagramme(cat), direction);
}

/** La rangée décale-t-elle l'objet, donc demande-t-elle un dé de distance. LDB 14 l.149 */
export const rangeeADistance = (r: Pick<RangeeDeDispersion, 'dx' | 'dy'>): boolean => r.dx !== 0 || r.dy !== 0;

/** La direction du diagramme qui laisse ce qui tombe aux pieds du lanceur. LDB 14 l.142-149 */
export const directionDuLanceur = (cat: Catalogue): number => garanti(rangeesDuDiagramme(cat).find((r) => r.depuis === 'lanceur'), 'dispersion.json', 'rangée du lanceur').min;

/** La direction du diagramme la plus proche de la gauche, ou de la droite, d'un tir de `from` vers `to`. LRCC 21 l.138 */
export function directionDuCote(from: Pt, to: Pt, cote: 'gauche' | 'droite', cat: Catalogue): number {
  const sens = cote === 'droite' ? 1 : -1;
  const [x, y] = [(from.y - to.y) * sens, (to.x - from.x) * sens];
  const accord = ({ dx, dy }: RangeeDeDispersion) => (dx * x + dy * y) / Math.hypot(dx, dy);
  return rangeesDuDiagramme(cat).filter(rangeeADistance).reduce((m, r) => (accord(r) > accord(m) ? r : m)).min;
}

/** La demi-distance en mètres entre `from` et `to`, plafond de la distance d'une arme de jet. LDB 14 l.149 */
export const demiDistance = (from: Pt, to: Pt, echelle: Echelle): number => (distanceEntre(echelle, from, to) * (estContinue(echelle) ? echelle.metresParUnite : echelle)) / 2;

/** Les bornes d'une Dispersion : la carte, dont le coin (`x`, `y`) est l'origine s'il n'est pas dit. */
type Bornes = Partial<Pt> & { w: number; h: number };

/**
 * Point d'arrivée d'une Dispersion (LDB 14 l.140-149) sur les dés tombés : la rangée du dé `direction`, décalée de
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
