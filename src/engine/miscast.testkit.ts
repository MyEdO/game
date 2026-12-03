/** Les kits de test du tirage d'Incantation Imparfaite et de Colère des dieux : le dé se pose, comme au jeu. */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { miscastTableId, rollMiscast, type MiscastResult, type MiscastSeverity } from './miscast';

/** Le tirage du dé naturel `roll` posé sur la table de `severity` en vigueur dans `cat`. */
export function tirerAuDe(severity: MiscastSeverity, roll: number, cat: Catalogue = catalogueDuProcessus(), o: { peche?: number; domaine?: string } = {}): MiscastResult {
  return rollMiscast(severity, o.peche ?? 0, o.domaine, { tableId: miscastTableId(severity, cat), roll }, cat);
}
