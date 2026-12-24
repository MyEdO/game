/** La nage : où elle se joue, ce qu'elle remplace, et le sauvetage de qui se noie. LDB 09 l.372-376 ; CRB 032 l.45-49 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { porteurDeTestFixe, testFixeSchema } from './mecanique';
import { nommerChamps } from './meta';
import { ref, refs } from './ref';
import { maisonSchema } from './valeurs';

const DE_LA_NAGE = { raison: 'la nage, que seule sa règle compose', ticket: 6977 } as const;

/** Un Test du sauvetage. CRB 032 l.49 */
const testDuSauvetageSchema = structureDuDomaine(nommerChamps(porteurDeTestFixe(z.strictObject({
  test: testFixeSchema,
  maison: maisonSchema.optional(),
}), 'difficulty'), { test: { label: 'Test' }, maison: { label: 'Valeur maison' } }), DE_LA_NAGE);

const sauvetageSchema = structureDuDomaine(nommerChamps(z.strictObject({
  calme: testDuSauvetageSchema,
  sauver: testDuSauvetageSchema,
  resister: testDuSauvetageSchema,
}), {
  calme: { label: 'Calme de la victime', hint: 'Raté, le sauvetage s’oppose à sa Force' },
  sauver: { label: 'Sauvetage', hint: 'Le Test du sauveteur' },
  resister: { label: 'Résistance de la victime', hint: 'Ce que le sauvetage doit vaincre quand elle se débat' },
}), DE_LA_NAGE);

export const nageSchema = structureDuDomaine(nommerChamps(z.strictObject({
  competence: ref('skill'),
  remplace: refs('skill', { min: 1 }),
  eauxProfondes: refs('terrain', { min: 1 }),
  coutDuPas: z.number().int().min(2),
  sauvetage: sauvetageSchema.optional(),
}), {
  competence: { label: 'Compétence de nage', hint: 'Une Augmentation tient à flot ; sans elle, on se noie' },
  remplace: { label: 'Compétences remplacées', hint: 'Dans l’eau, la nage se teste à leur place' },
  eauxProfondes: { label: 'Eaux profondes', hint: 'Les terrains où l’on nage' },
  coutDuPas: { label: 'Coût du pas', hint: 'Les cases de Mouvement que coûte une case d’eau' },
  sauvetage: { label: 'Sauvetage', hint: 'Absent, le livre n’en règle aucun' },
}), DE_LA_NAGE);
