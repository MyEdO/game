/**
 * Accidents de Conduite d'attelage EN SCÈNE — LDB 09 l.140-149, table `driving-mishap.json` (dé `die`).
 *
 * DISTINCT des « Problèmes de véhicule » de VOYAGE (`data/problemes-vehicule.json`, EDOC) : deux axes
 * RAW et deux tables sources. PUR : RNG injecté ; ne mute rien.
 */
import { RNG, d10, rollDice } from './dice';
import { findTableEntry } from './tables';
import { deDeTirageDe, rangeesDe, type RangeeDe } from '../data/schemas/rangees';
import type * as accidents from '../data/schemas/defs/driving-mishap';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';

/** Entrée du Tableau des accidents de Conduite d'attelage. */
type MishapEntry = RangeeDe<typeof accidents>;
export type DrivingMishapOutcome = MishapEntry['outcome'];
/** Tirage sur le Tableau des accidents de Conduite d'attelage (LDB 09 l.142) du catalogue `cat`. Renvoie l'entrée + le dé. */
export function rollDrivingMishap(rng: RNG, cat: Catalogue = catalogueDuProcessus()): { roll: number; entry: MishapEntry } {
  const tableau = garanti(cat['driving-mishap.json'], 'driving-mishap.json', 'document driving-mishap.json');
  const roll = rollDice(deDeTirageDe<typeof accidents>(tableau), rng);
  return { roll, entry: findTableEntry(rangeesDe<typeof accidents>(tableau), roll) };
}

/** Un véhicule ACCIDENTÉ (Essieu cassé 9-10, ou Roue brisée sur un 2-roues) inflige-t-il les Dégâts ?
 *  `twoWheeler` = un véhicule à deux roues (Roue brisée → Accidenté automatique, l.146). */
export function mishapCausesCrash(outcome: DrivingMishapOutcome, twoWheeler = false): boolean {
  return outcome === 'crash' || (outcome === 'wheel' && twoWheeler);
}

/** Dégâts d'ACCIDENT à UN occupant (LDB 09 l.149) : 2d10 réduits par le Bonus d'Endurance ET les PA,
 *  min 0 — « sauf si le véhicule roulait doucement » (à la discrétion : `slow` annule les Dégâts). Pur. */
export function drivingAccidentDamage(be: number, pa: number, rng: RNG, slow = false): number {
  if (slow) return 0;
  return Math.max(0, d10(rng) + d10(rng) - be - pa);
}
