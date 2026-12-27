import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { conditionSchema } from './mecanique/conditions';
import { nommerChamps } from './meta';
import { ref, refs } from './ref';
import { sommeSchema } from './reference';

/** Le métier illégal que donne un Talent. LDB 10 l.287-300 ; DPG 20 l.53 */
export const metierIllegalSchema = structureDuDomaine(nommerChamps(z.strictObject({
  revenus: z.array(sommeSchema).min(1),
  entreSoi: refs('groupe', { min: 1 }),
  levePar: ref('talent'),
  auChoixChezLesSiens: structureDuDomaine(nommerChamps(z.strictObject({
    regle: ref('regleOptionnelle'),
    race: ref('race'),
    quand: conditionSchema,
    aupresDe: refs('groupe', { min: 1 }),
  }), {
    regle: { label: 'règle optionnelle requise' }, race: { label: 'race du porteur' }, quand: { label: 'lieu où il s’en garde' }, aupresDe: { label: 'public devant qui il s’en garde' },
  }), { raison: 'la réserve d’une race chez les siens, que seul ce métier déclare', ticket: 7493 }),
}), {
  revenus: { label: 'Revenus en plus', hint: 'Par Niveau de carrière et par fois où le Talent est pris ; au-delà du dernier, le dernier' },
  entreSoi: { label: 'Entre soi', hint: 'Devant ces groupes, le Statut du porteur se compte sans perte' },
  levePar: { label: 'Talent qui rend le Statut perdu' },
  auChoixChezLesSiens: { label: 'Sans effet chez les siens' },
}), { raison: 'le métier illégal d’un Talent : ses Revenus en plus et le Statut qu’il coûte', ticket: 7493 });
