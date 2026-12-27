import type { ManeuverMeasure } from '../../data';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { sizeCategorySchema } from '../../data/schemas/grammaire/valeurs/profil';
import { CHAR_LABELS } from '../../engine/types';

/** Portée/Souffle d'une manœuvre (`ManeuverMeasure`, mètres = bonus(carac) + plus) → prose FR DÉRIVÉE
 *  de la structure (comme `formatSpellRange`) : « (Bonus de Endurance) m », « (Bonus de Endurance) + 20 m »,
 *  « 20 m », la Caractéristique entière et l'ajout propre à une Taille compris. Affichage seul (le combat résout en mètres via `measureMeters`). */
export function formatManeuverMeasure(m: ManeuverMeasure): string {
  const bonus = m.bonusOf ? `(Bonus de ${CHAR_LABELS[m.bonusOf]})` : null;
  const base = [bonus, m.charOf ? CHAR_LABELS[m.charOf] : null].filter(Boolean);
  const metres = (plus: number | undefined): string => `${[...base, ...(plus ? [plus] : [])].join(' + ') || '0'} m`;
  return [metres(m.plus), ...Object.entries(m.parTaille ?? {}).map(([taille, plus]) => `${libelleDeValeur(sizeCategorySchema, taille)} : ${metres(plus)}`)].join(' ; ');
}
