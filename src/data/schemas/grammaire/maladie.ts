/**
 * Le DÉLAI d'une maladie : dés et unité de son Incubation, de sa Durée et de sa prolongation à la ré-exposition ; la Durée
 * admet aussi « jusqu'au traitement ». LDB 20 l.10-14 ; MSR 08 l.74 ; EDOC 08 l.122.
 *
 * Structure du domaine (`structureDuDomaine`) : le document des maladies seul la compose.
 */
import { z } from 'zod';
import { nommerChamps, nommerNoeud } from './meta';
import { diceSpecSchema, enumNomme } from './valeurs';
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
