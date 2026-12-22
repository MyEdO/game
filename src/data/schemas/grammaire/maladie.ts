/**
 * Le DÉLAI d'une maladie : dés et unité de son Incubation, de sa Durée et de sa prolongation à la ré-exposition ; la Durée
 * admet aussi « jusqu'au traitement » ; l'épreuve qu'elle tire au dé. LDB 20 l.10-14 ; MSR 08 l.74 ; EDOC 08 l.122.
 *
 * Structure du domaine (`structureDuDomaine`) : le document des maladies seul la compose.
 */
import { z } from 'zod';
import { metaDesChamps, nommerChamps, nommerNoeud } from './meta';
import { diceSpecSchema, ecartsDuDeDeLaTable, enumNomme, plageEntiereSchema } from './valeurs';
import { tableTiree } from './document';
import { ref, refs } from './ref';
import { porteurDeTestFixe, testFixeSchema } from './mecanique';
import { structureDuDomaine } from './interne/domaine';

/** Délai d'une maladie, en dés et unité. LDB 20 l.10-14 */
export const delaiDeMaladieSchema = structureDuDomaine(nommerChamps(z.strictObject({
  dice: diceSpecSchema,
  unit: enumNomme({ weeks: 'Semaines', days: 'Jours', hours: 'Heures', minutes: 'Minutes' }),
}), { dice: { label: 'dés' }, unit: { label: 'unité' } }), {
  raison: 'le délai d’une maladie, que seul le document des maladies compose', ticket: 6280,
});

/** Durée d'une maladie : un délai, ou jusqu'à son traitement. MSR 08 l.74 ; LDB 20 l.13 */
export const dureeDeMaladieSchema = z.union([
  delaiDeMaladieSchema,
  nommerNoeud(enumNomme({ jusquAuTraitement: 'jusqu’au traitement' }), { label: 'jusqu’au traitement' }),
]);

/** Une phase de la suite d'une maladie : sa durée et ses symptômes. Lustria 79 l.17-19 */
export const phaseDeMaladieSchema = structureDuDomaine(nommerChamps(z.strictObject({
  duree: delaiDeMaladieSchema,
  symptoms: refs('symptome', { min: 1 }),
}), { duree: { label: 'durée' }, symptoms: { label: 'symptômes' } }), {
  raison: 'la phase d’une maladie à symptômes successifs, que seul le document des maladies compose', ticket: 5480,
});

/** Une rangée de l'épreuve tirée d'une maladie : sa fourchette au dé et le Test qu'elle impose. Lustria 79 l.115-122 */
const rangeeDEpreuveSchema = structureDuDomaine(nommerChamps(porteurDeTestFixe(z.strictObject({
  ...plageEntiereSchema.shape,
  test: testFixeSchema,
}), 'skill', 'difficulty'), { ...metaDesChamps(plageEntiereSchema, { exigees: true }), test: { label: 'Test' } }), {
  raison: 'la rangée de l’épreuve tirée d’une maladie, que seul le document des maladies compose', ticket: 6612,
});

/** L'épreuve qu'une maladie tire au dé à chaque Test, ses rangées couvrant le dé. Lustria 79 l.111-126 */
export const epreuveTireeSchema = tableTiree(rangeeDEpreuveSchema).superRefine((table, ctx) => {
  const ecarts = ecartsDuDeDeLaTable(table, table.entries, (r) => `la rangée ${r.min}-${r.max}`);
  if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['entries'], message: `Les rangées ne couvrent pas le dé d’un seul tenant : ${ecarts.join(' ; ')}.` });
});

/** L'incision d'un symptôme : la maladie que contracte le patient quand le Test de Guérison du chirurgien échoue, et le Test
 *  quotidien du patient incisé, dont l'échec rend le symptôme. CRB 039 l.153 */
export const incisionSchema = structureDuDomaine(nommerChamps(porteurDeTestFixe(z.strictObject({
  test: testFixeSchema,
  contracteSiRate: ref('maladie'),
}), 'skill', 'difficulty'), {
  test: { label: 'Test quotidien après l’incision', hint: 'Raté, le symptôme revient' },
  contracteSiRate: { label: 'Maladie d’une incision ratée' },
}), {
  raison: 'l’incision des Bubons, que seul le document des symptômes compose', ticket: 7370,
});
