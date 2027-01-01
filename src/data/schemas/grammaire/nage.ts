/** La nage : où elle se joue, ce qu'elle remplace, et le sauvetage de qui se noie. LDB 09 l.370-374 ; CRB 032 l.45-49 */
import { z } from 'zod';
import { porteurDeTestFixe, testFixeSchema } from './mecanique/tests';
import { nommerChamps } from './meta';
import { ref, refs } from './ref';
import { maisonSchema } from './valeurs/source';

/** Un Test du sauvetage. CRB 032 l.49 */
const testDuSauvetageSchema = nommerChamps(porteurDeTestFixe(z.strictObject({
  test: testFixeSchema,
  maison: maisonSchema.optional(),
}), 'difficulty'), { test: { label: 'Test' }, maison: { label: 'Valeur maison' } });

const sauvetageSchema = nommerChamps(z.strictObject({
  calme: testDuSauvetageSchema,
  sauver: testDuSauvetageSchema,
  resister: testDuSauvetageSchema,
}), {
  calme: { label: 'Calme de la victime', hint: 'Raté, le sauvetage s’oppose à sa Force' },
  sauver: { label: 'Sauvetage', hint: 'Le Test du sauveteur' },
  resister: { label: 'Résistance de la victime', hint: 'Ce que le sauvetage doit vaincre quand elle se débat' },
});

export const nageSchema = nommerChamps(z.strictObject({
  skill: ref('skill'),
  remplace: refs('skill', { min: 1 }),
  coutDuPas: z.number().int().min(2),
  sauvetage: sauvetageSchema.optional(),
}), {
  skill: { label: 'Compétence de nage', hint: 'Une Augmentation tient à flot ; sans elle, on se noie' },
  remplace: { label: 'Compétences remplacées', hint: 'Dans l’eau, la nage se teste à leur place' },
  coutDuPas: { label: 'Coût du pas', hint: 'Les cases de Mouvement que coûte une case d’eau' },
  sauvetage: { label: 'Sauvetage', hint: 'Absent, le livre n’en règle aucun' },
});
