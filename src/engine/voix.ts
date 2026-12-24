/** LA VOIX d'un combattant : ce que lisent l'incantation, la Prière, le mot qui éveille un objet et les ordres. ZI 13 l.905 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { effetsAgissants } from './suspension';
import { passiveMods, passivePartLine } from './trauma';
import type { Combatant } from './types';

/** Le libellé de ce qui prive `c` de sa voix (op `sansVoix`, posée ou passive), `null` s'il parle. ZI 13 l.905 */
export function sansVoix(c: Combatant, cat: Catalogue): string | null {
  const effet = effetsAgissants(c).find((e) => e.sansVoix);
  if (effet) return effet.label;
  const passif = passiveMods(c, cat).find(({ op }) => op.op === 'sansVoix');
  return passif ? passivePartLine(passif, 0, cat).label : null;
}
