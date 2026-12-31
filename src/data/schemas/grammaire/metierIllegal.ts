import { z } from 'zod';
import { conditionSchema } from './mecanique/conditions';
import { nommerChamps } from './meta';
import { ref, refs } from './ref';
import { sommeSchema } from './reference';

/** Le métier illégal que donne un Talent. LDB 10 l.285-298 ; DPG 20 l.53 */
export const metierIllegalSchema = nommerChamps(z.strictObject({
  revenus: z.array(sommeSchema).min(1),
  entreSoi: refs('groupe', { min: 1 }),
  levePar: ref('talent'),
  auChoixChezLesSiens: nommerChamps(z.strictObject({
    rule: ref('regleOptionnelle'),
    race: ref('race'),
    when: conditionSchema,
    aupresDe: refs('groupe', { min: 1 }),
  }), {
    rule: { label: 'règle optionnelle requise' }, race: { label: 'race du porteur' }, when: { label: 'lieu où il s’en garde' }, aupresDe: { label: 'public devant qui il s’en garde' },
  }),
}), {
  revenus: { label: 'Revenus en plus', hint: 'Par Niveau de carrière et par fois où le Talent est pris ; au-delà du dernier, le dernier' },
  entreSoi: { label: 'Entre soi', hint: 'Devant ces groupes, le Statut du porteur se compte sans perte' },
  levePar: { label: 'Talent qui rend le Statut perdu' },
  auChoixChezLesSiens: { label: 'Sans effet chez les siens' },
});
