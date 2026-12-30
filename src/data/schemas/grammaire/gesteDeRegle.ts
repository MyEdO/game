/** Un geste que tout combattant peut jouer à son Tour tant que `when` tient là où il se tient (`gestesAuGreDe`, `src/noyau/visee.ts`) ;
 *  sans `cout`, il prend l'Action. CRB 027 l.31 ; LDB 13 l.53 */
import { z } from 'zod';
import { conditionSchema } from './mecanique/conditions';
import { flowSchema } from './mecanique/opsRecursives';
import { coutDuGesteOffertSchema } from './mecanique/valeursDOp';
import { nommerChamps } from './meta';

export const gesteDeRegleSchema = nommerChamps(z.strictObject({ when: conditionSchema, cout: coutDuGesteOffertSchema.optional(), flow: flowSchema }), {
  when: { label: 'Quand', hint: 'La Condition sous laquelle le geste s’offre' },
  cout: { label: 'Coût', hint: 'Ce que le geste prend du Tour ; vide : l’Action' },
  flow: { label: 'Déroulé' },
});
