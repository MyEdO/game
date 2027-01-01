/** Un geste que tout combattant peut jouer à son Tour tant que `when` tient là où il se tient (`gestesAuGreDe`, `src/noyau/visee.ts`) ;
 *  sans `cout`, il prend l'Action. `refus` : pourquoi il est fermé ; `rangeDAvance` : sa place dans la barre. CRB 027 l.31 ; LDB 13 l.53 ; MyEdO/game#7778 */
import { z } from 'zod';
import { META_DE_L_ACCES, refusSelon } from './acces';
import { conditionSchema } from './mecanique/conditions';
import { coutDuGesteOffertSchema } from './mecanique/valeursDOp';
import { nommerChamps } from './meta';
import { flowSchema } from './mecanique/declarationsRecursives';
import { rangeDAvanceSchema } from './rangeDAvance';

export const gesteDeRegleSchema = nommerChamps(z.strictObject({
  when: conditionSchema, refus: refusSelon(conditionSchema), cout: coutDuGesteOffertSchema.optional(), rangeDAvance: rangeDAvanceSchema.optional(), flow: flowSchema,
}), {
  when: { label: 'Quand', hint: 'La Condition sous laquelle le geste s’offre' },
  refus: META_DE_L_ACCES.refus,
  cout: { label: 'Coût', hint: 'Ce que le geste prend du Tour ; vide : l’Action' },
  rangeDAvance: { label: 'Rangé d’avance', hint: 'Il prend d’avance une place dans la barre de combat' },
  flow: { label: 'Déroulé' },
});
