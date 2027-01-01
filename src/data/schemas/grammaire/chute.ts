/** Les Dégâts d'une chute, par cœur. LDB 15 l.80, l.84 ; CRB 037 l.45 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref } from './ref';
import { diceSpecSchema } from './valeurs/des';
import { flowSchema } from './mecanique/declarationsRecursives';
import { noeudTestFixe } from './mecanique/tests';
import { opsExecutees } from './mecanique/opsExecutees';

/** Ce que subit un tombant dont les Blessures dépassent le Bonus d'Endurance : une conséquence certaine (`ops`) ou un
 *  Test (`test`). LDB 15 l.84 ; CRB 037 l.45 */
const auDelaDuBESchema = nommerChamps(z.strictObject({
  ops: opsExecutees().optional(),
  test: noeudTestFixe(flowSchema).optional(),
}).superRefine((v, ctx) => {
  if (!v.ops === !v.test) ctx.addIssue({ code: 'custom', message: 'exactement un de `ops` ou `test`.' });
}), { ops: { label: 'Conséquence certaine' }, test: { label: 'Test' } });

/** Les Dégâts d’une chute. */
export const degatsDeChuteSchema = nommerChamps(z.strictObject({
  parMetre: z.number().int().positive(),
  de: diceSpecSchema.optional(),
  typeDeDegats: ref('damageType'),
  auDelaDuBE: auDelaDuBESchema,
}), {
  parMetre: { label: 'Dégâts par mètre' },
  de: { label: 'Dé ajouté' },
  typeDeDegats: { label: 'Type de Dégâts' },
  auDelaDuBE: { label: 'Blessures au-delà du Bonus d’Endurance' },
});
