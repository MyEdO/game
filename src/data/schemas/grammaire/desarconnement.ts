/** Ce qui fait tomber un cavalier de sa monture, et de quelle hauteur. AA 09 l.114, l.124, l.128-130, l.136 */
import { z } from 'zod';
import { TESTS_DE_REGLE } from '../../../engine/ruleRefs';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { ref } from './ref';
import { enumNomme } from './valeurs/enums';
import { sizeCategorySchema } from './valeurs/profil';

const [cavalierSurpris, cavalierSonne, montureSurprise, montureEmpetree, sAccrocher] = TESTS_DE_REGLE['tomber-d-une-monture'];

/** Un État qui, subi par l'un des deux corps du couple, fait tomber le cavalier : d'office, ou à l'échec du Test `test` de la
 *  même fiche ; `montureAuTrait` borne la cause aux montures qui portent ce Trait, `saufPartage` l'écarte quand l'autre
 *  corps porte le même État. */
const causeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  subiPar: enumNomme({ cavalier: 'le cavalier', monture: 'la monture' }),
  etat: ref('etat'),
  test: enumNomme({
    [cavalierSurpris]: 'Cavalier Surpris', [cavalierSonne]: 'Cavalier Sonné', [montureSurprise]: 'Monture Surprise', [montureEmpetree]: 'Monture Empêtrée',
  }).optional(),
  montureAuTrait: ref('trait').optional(),
  saufPartage: z.literal(true).optional(),
}), {
  subiPar: { label: 'Subi par' },
  etat: { label: 'État' },
  test: { label: 'Test pour rester en selle', hint: 'Absent : le cavalier tombe d’office' },
  montureAuTrait: { label: 'Monture au Trait', hint: 'La cause ne vaut que si la monture porte ce Trait' },
  saufPartage: { label: 'Sauf État partagé', hint: 'La cause ne vaut pas quand l’autre corps du couple porte le même État' },
}), { raison: 'un État qui fait tomber le cavalier de sa monture, que seule la fiche de cette chute compose', ticket: 6388 });

/** L'État dont la source retient le cavalier, et le Test qui le fait compter à la Taille de sa monture. AA 09 l.134 */
const accrocheSchema = structureDuDomaine(nommerChamps(z.strictObject({
  etat: ref('etat'),
  test: enumNomme({ [sAccrocher]: 'S’accrocher à sa monture' }),
}), {
  etat: { label: 'État qui retient' },
  test: { label: 'Test pour s’accrocher' },
}), { raison: 'le cavalier retenu qui s’accroche à sa monture, que seule la fiche de la chute compose', ticket: 6388 });

export const desarconnementSchema = structureDuDomaine(nommerChamps(z.strictObject({
  metres: z.number().positive(),
  auDelaDe: sizeCategorySchema,
  metresParCran: z.number().nonnegative(),
  causes: z.array(causeSchema).min(1),
  accroche: accrocheSchema,
}), {
  metres: { label: 'Hauteur de la chute (m)' },
  auDelaDe: { label: 'Taille de référence', hint: 'La Taille de monture au-delà de laquelle chaque cran élève la chute' },
  metresParCran: { label: 'Mètres par cran de Taille' },
  causes: { label: 'Causes' },
  accroche: { label: 'S’accrocher', hint: 'À la réussite, le cavalier retenu oppose sa Force à la Taille de sa monture' },
}), { raison: 'la chute du cavalier désarçonné, que seule sa fiche compose', ticket: 6388 });
