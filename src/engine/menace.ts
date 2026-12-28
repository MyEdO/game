/**
 * Les Menaces qu'un Test peut nommer (`menace`), posées par le site du Test ou en donnée (`FlowTest.menace`), comparées par
 * id à la spécialisation du Talent Résistance (Menace). LDB 10 l.1016-1020
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { SpecId } from '../data/schemas/grammaire/ref';

/** Id de spec de l'entrée `resistance` de `talents.json` : le tag `menace` d'un Test, lu en donnée par
 *  `menaceSchema` (`data/schemas/grammaire/mecanique/tests.ts`). Un littéral de code hors catalogue ne compile pas. */
export type MenaceId = SpecId<'talent', 'resistance'>;

/**
 * Les Menaces AUTHORÉES : les ids de SPEC de l'entrée `resistance` de `talents.json`, lus À
 * L'EXÉCUTION — SOURCE UNIQUE. LDB 10 l.1016-1020. Le tag `menace` est une CLÉ ÉTRANGÈRE vers cette
 * liste : jugé en donnée par `menaceSchema` (`data/schemas/grammaire/mecanique/tests.ts`), au code par son
 * type `MenaceId`.
 */
export function menaceIds(cat: Catalogue = catalogueDuProcessus()): string[] {
  return (entreeDe('talents', 'resistance', cat)?.specs ?? []).map((s) => s.id);
}
