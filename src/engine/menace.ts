/**
 * Les Menaces qu'un Test peut nommer (`menace`), posées par le site du Test ou en donnée (`FlowTest.menace`), comparées par
 * id à la spécialisation du Talent Résistance (Menace). LDB 10 l.1012-1016
 */
import type { SpecId } from '../data/schemas/grammaire/ref';

/** Id de spec de l'entrée `resistance` de `talents.json` : le tag `menace` d'un Test, lu en donnée par
 *  `menaceSchema` (`data/schemas/grammaire/mecanique/tests.ts`). Un littéral de code hors catalogue ne compile pas. */
export type MenaceId = SpecId<'talent', 'resistance'>;

