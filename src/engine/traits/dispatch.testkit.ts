import { traitLisible } from './dispatch';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { isOptionalNote, type OptionalEntry } from '../statEntry';

/** LDB 76 l.45 */
export const optionalLabels = (list: OptionalEntry[] | undefined, cat: Catalogue = catalogueDuProcessus()): string[] =>
  (list ?? []).map((e) => isOptionalNote(e) ? e.label : traitLisible(e, undefined, cat));
