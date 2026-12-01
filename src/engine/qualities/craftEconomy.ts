import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { ClasseDeQualite } from '../../data/schemas/grammaire/reference';
import { resolveQualities, type QualityCarrier } from './dispatch';
import { AVAILABILITIES, type Availability } from '../types';

const craftDefs = (c: QualityCarrier | undefined, cat: Catalogue) =>
  resolveQualities(c, cat).filter((r) => r.data?.subType === 'objet');

/** LDB 60 l.11, l.30-32 */
export function craftAtoutCount(c: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return craftDefs(c, cat).filter((r) => r.data?.polarite === 'atout').reduce((n, r) => n + (r.data?.indice ? (r.indice ?? 1) : 1), 0);
}
/** LDB 60 l.42 */
export function craftDefautCount(c: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return craftDefs(c, cat).filter((r) => r.data?.polarite === 'defaut').length;
}

/** LDB 60 l.11, l.42 */
export function craftPriceFactor(c: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return 2 ** craftAtoutCount(c, cat) * 0.5 ** craftDefautCount(c, cat);
}

/** LDB 60 l.18, l.62 */
export function craftEncDelta(c: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return resolveQualities(c, cat).reduce((s, r) => s + (r.caps?.encDelta ?? 0), 0);
}

/** LDB 60 l.11, l.36-38, l.42-44 */
export function shiftAvailability(
  base: Availability,
  c: QualityCarrier | undefined,
  opts: { guild?: boolean } = {},
  cat: Catalogue = catalogueDuProcessus(),
): Availability {
  const atouts = craftAtoutCount(c, cat);
  const defauts = craftDefautCount(c, cat);
  let idx = AVAILABILITIES.indexOf(base);
  if (idx < 0) return base;
  if (opts.guild) {
    idx += Math.max(0, atouts - 1);
    idx -= defauts;
  } else {
    idx += atouts;
    if (base !== 'exotique') idx -= defauts;
  }
  return AVAILABILITIES[Math.max(0, Math.min(AVAILABILITIES.length - 1, idx))];
}

/** Le nombre minimal d'Atouts de Fabrication d'une Possession de la classe `classe` et d'Encombrement `enc`.
 *  LDB 60 l.7 ; LDB 60 l.11 */
export function atoutsMinimaux(classe: 'qualite'): number;
export function atoutsMinimaux(classe: ClasseDeQualite, enc: number): number;
export function atoutsMinimaux(classe: ClasseDeQualite, enc = 0): number {
  return classe === 'haute' ? enc + 1 : 1;
}
