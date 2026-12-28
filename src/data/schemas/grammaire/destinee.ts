/** LA DESTINÉE d'un Talent : la prédiction de la mort de son porteur. LDB 10 l.315 ; CRB 021 l.203 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { ref } from './ref';
import { enumNomme } from './valeurs/enums';

/** La table où se tire la prédiction, ce qu'une mort conforme laisse au prochain personnage du joueur (`succession`), et la
 *  Chance rendue aux alliés. LDB 10 l.315 ; CRB 021 l.203 */
export const destineeDuTalentSchema = structureDuDomaine(nommerChamps(z.strictObject({
  table: ref('table', undefined, 'tiree'),
  succession: enumNomme({ destin: 'Un Point de Destin', px: 'La moitié des PX gagnés' }),
  chanceDesAllies: z.literal(true).optional(),
}), {
  table: { label: 'Table des prédictions' },
  succession: { label: 'Laisse au prochain personnage' },
  chanceDesAllies: { label: 'Chance des alliés', hint: 'Une mort conforme rend toute leur Chance aux alliés' },
}), {
  raison: 'la prédiction de mort d’un Talent, et ce qu’une mort conforme rapporte au joueur et aux siens', ticket: 7495,
});
