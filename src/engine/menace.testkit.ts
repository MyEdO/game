import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/**
 * Les Menaces AUTHORÉES : les ids de SPEC de l'entrée `resistance` de `talents.json`, lus À
 * L'EXÉCUTION — SOURCE UNIQUE. LDB 10 l.1012-1016. Le tag `menace` est une CLÉ ÉTRANGÈRE vers cette
 * liste : jugé en donnée par `menaceSchema` (`data/schemas/grammaire/mecanique/tests.ts`), au code par son
 * type `MenaceId`.
 */
export function menaceIds(cat: Catalogue = catalogueDuProcessus()): string[] {
  return (entreeDe('talents', 'resistance', cat)?.specs ?? []).map((s) => s.id);
}
