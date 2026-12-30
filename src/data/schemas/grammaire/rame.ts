/** Le Mouvement que gagne une embarcation dont on force la rame. CRB 032 l.69 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref } from './ref';

export const mouvementForceSchema = nommerChamps(z.strictObject({
  reussite: z.number().int().positive(),
  stupefiante: z.number().int().positive(),
  etat: ref('etat'),
}), {
  reussite: { label: 'À la réussite', hint: 'Les points de Mouvement gagnés' },
  stupefiante: { label: 'À la Réussite Stupéfiante', hint: 'Les points de Mouvement gagnés, à la place des précédents' },
  etat: { label: 'État du rameur', hint: 'Réussi ou non, le Test le lui laisse' },
});
