/** Le saut au Mouvement. CRB 032 l.21-23, l.39 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { porteurDeTestFixe, testFixeSchema } from './mecanique/tests';
import { nommerChamps } from './meta';
import { maisonSchema } from './valeurs/source';
import { perSLSchema } from './valeurs/plages';

/** Le Test de qui retient le sauteur sur un échec à 0 DR. CRB 032 l.21 */
const rattrapageDuSautSchema = structureDuDomaine(nommerChamps(porteurDeTestFixe(z.strictObject({
  test: testFixeSchema,
  maison: maisonSchema,
}), 'difficulty'), { test: { label: 'Test' }, maison: { label: 'Valeur maison' } }), { raison: 'la chance de rattraper un sauteur, que seule la règle du saut compose', ticket: 6977 });

/** La distance d'un saut au Mouvement : le Mouvement en mètres à la réussite, `parDR` au-delà, jusqu'à `plafond` fois le
 *  Mouvement ; et les Mouvements qui changent sa Difficulté d'un cran. CRB 032 l.23, l.39 */
export const sautAuMouvementSchema = structureDuDomaine(nommerChamps(z.strictObject({
  parDR: perSLSchema,
  plafond: z.number().int().min(1),
  plusDurJusqua: z.number().int().nonnegative(),
  plusFacileDes: z.number().int().positive(),
  rattrapage: rattrapageDuSautSchema,
}), {
  parDR: { label: 'Par DR', hint: 'Les mètres que chaque DR ajoute au Mouvement' },
  plafond: { label: 'Plafond', hint: 'La plus longue distance, en Mouvements' },
  plusDurJusqua: { label: 'Plus difficile jusqu’à', hint: 'Le Mouvement jusqu’auquel le Test est plus difficile d’un cran' },
  plusFacileDes: { label: 'Plus facile dès', hint: 'Le Mouvement à partir duquel le Test est plus facile d’un cran' },
  rattrapage: { label: 'Rattrapage', hint: 'Le Test de qui retient le sauteur, sur un échec à 0 DR' },
}), { raison: 'la distance et la Difficulté du saut selon le Mouvement : seul le def des règles le compose', ticket: 6790 });
