/** LES PASSIFS D'UNE SPÉCIALISATION (MyEdO/game#7492) : ce que joue le seul porteur de l'une d'elles. HEPG 19 l.25, l.27 */
import { z } from 'zod';
import { mecaniqueDe, passifsDe } from './mecanique/declarationsRecursives';
import { nommerChamps } from './meta';

/** Les passifs que portent les seules `specs` nommées de leur porteur. */
export const passifsDUneSpecSchema = nommerChamps(z.strictObject({ specs: z.array(z.string().min(1)).min(1), passive: passifsDe(mecaniqueDe({}).gameOp) }), {
  specs: { label: 'Spécialisations' }, passive: { label: 'Effets passifs' },
});
