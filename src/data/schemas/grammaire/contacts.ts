/**
 * LES CONTACTS (MyEdO/game#7420, plan `docs/plans/2026-12-22-guet-justice-prisons-contacts.md`) : les deux qualités d'un
 * Contact, que composent les ops des Contacts, la Condition `contact`, les sortes de Contact et la save. DSLF 052
 */
import type { z } from 'zod';
import { enumNomme } from './valeurs/enums';

/** La qualité du service d'un Contact, de la moindre à la meilleure (`engine/contacts.ts`). DSLF 052 l.11-18 */
export const serviceDuContactSchema = enumNomme({ execrable: 'Exécrable', mediocre: 'Médiocre', correct: 'Correct', superieur: 'Supérieur', excellent: 'Excellent' });
export type ServiceDuContact = z.output<typeof serviceDuContactSchema>;

/** La qualité de la relation d'un Contact au héros, de la moindre à la meilleure. DSLF 052 l.9-18 */
export const relationDuContactSchema = enumNomme({ froide: 'Froide', incertaine: 'Incertaine', moyenne: 'Moyenne', bonne: 'Bonne', solide: 'Solide' });
export type RelationDuContact = z.output<typeof relationDuContactSchema>;

/** Où part un Contact qui quitte sa ville : une autre ville où il se retrouve, hors de portée, ou la mort.
 *  DSLF 053 l.27-29 ; LDB 22 l.79 */
export const departDuContactSchema = enumNomme({ ailleurs: 'Établi dans une autre ville', perdu: 'Perdu de vue', mort: 'Mort' });
