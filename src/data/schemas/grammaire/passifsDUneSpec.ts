/** LES PASSIFS D'UNE SPÉCIALISATION (MyEdO/game#7492) : ce que joue le seul porteur de l'une d'elles. HEPG 19 l.25, l.27 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { mecaniqueDe, passifsDe } from './mecanique/opsRecursives';
import { nommerChamps } from './meta';

/** Les passifs que portent les seules `specs` nommées de leur porteur. */
export const passifsDUneSpecSchema = structureDuDomaine(nommerChamps(z.strictObject({ specs: z.array(z.string().min(1)).min(1), passive: passifsDe(mecaniqueDe({}).gameOp) }), {
  specs: { label: 'Spécialisations' }, passive: { label: 'Effets passifs' },
}), { raison: 'les passifs propres à une spécialisation : seul un Talent à spécialisations les déclare', ticket: 7492 });
