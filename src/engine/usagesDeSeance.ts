/**
 * Registre des usages par séance qu'un porteur a pris de ses capacités, une clé `refKey` par entité et spécialisation.
 * Seul lieu qui les compte ; `restoreFortune` (engine/fortune) les remet à l'ouverture d'une séance.
 * LDB 10 l.1016-1020 ; CRB 021 l.514, l.652, l.740
 */
import { refKey } from './careerSlots';
import type { RefDesignee } from '../data/schemas/grammaire/ref';

/** Le porteur d'un registre d'usages : un combattant, ou la part de lui que lisent ses Talents. */
export interface PorteurDUsages {
  usagesDeSeance?: Record<string, number>;
}

/** Le nombre d'usages de l'entité `de` que `c` a pris cette séance. */
export const usagesDeSeancePris = (c: PorteurDUsages, de: RefDesignee): number => c.usagesDeSeance?.[refKey(de.id, de.spec)] ?? 0;

/** Compte un usage de l'entité `de` à `c`, muté. */
export function prendreLUsageDeSeance(c: PorteurDUsages, de: RefDesignee): void {
  c.usagesDeSeance = { ...c.usagesDeSeance, [refKey(de.id, de.spec)]: usagesDeSeancePris(c, de) + 1 };
}
