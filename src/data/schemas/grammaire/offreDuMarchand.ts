/** Les conditions de vente d'un marchand, à son archétype (`defs/merchants.ts`) et à sa surcharge de scène
 *  (`defs-scenes/scene.ts`). HEPG 09 l.5, l.103-120 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { listeCle } from './collection-cle';
import { listeSansCle } from './liste-sans-cle';
import { qualityRefSchema } from './reference';
import { ref, refs } from './ref';
import { INSTANCIABLE_PAR_ID } from './sousListes';
import { availabilitySchema, moneySchema } from './valeurs';
import { trappingCategorieSchema } from '../defs/trappings';

/** Les objets vendus tels quels : une catégorie, un groupe ou un objet suffit. */
export const objetsVendusTelsQuelsSchema = nommerChamps(z.strictObject({
  categories: z.array(trappingCategorieSchema).min(1).optional(),
  subTypes: refs('weaponGroup', { min: 1 }).optional(),
  objets: refs('trapping', { min: 1, sousListe: INSTANCIABLE_PAR_ID }).optional(),
}), { categories: { label: 'catégories' }, subTypes: { label: 'groupes d’objets' }, objets: { label: 'objets' } });

/** Qualités de Fabrication que porte au moins tout objet vendu, hors des objets de `sauf`. HEPG 09 l.5 */
export const qualitesMinimalesSchema = nommerChamps(z.strictObject({
  qualites: listeSansCle(z.array(qualityRefSchema).min(1)),
  sauf: objetsVendusTelsQuelsSchema.optional(),
}), { qualites: { label: 'qualités' }, sauf: { label: 'sauf', hint: 'Les catégories, les groupes et les objets vendus tels quels' } });

/** Prix et Disponibilité d'un objet chez ce marchand, à la place de ceux de sa fiche. HEPG 09 l.103-120 */
export const tarifSchema = nommerChamps(z.strictObject({
  objet: ref('trapping', undefined, INSTANCIABLE_PAR_ID),
  price: moneySchema,
  availability: availabilitySchema,
}), { objet: { label: 'objet' }, price: { label: 'prix' }, availability: { label: 'disponibilité' } });

/** Les tarifs propres d'un marchand, un par objet. */
export const tarifsSchema = listeCle(tarifSchema, { nom: 'objet', de: (x) => x.objet.id });

/** Objets que ce marchand ne vend jamais. HEPG 09 l.105 */
export const exclusSchema = refs('trapping', { min: 1, sousListe: INSTANCIABLE_PAR_ID });
