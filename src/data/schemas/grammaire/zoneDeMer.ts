import { z } from 'zod';
import { listeCle } from './collection-cle';
import { structureDuDomaine } from './interne/domaine';
import { conditionSchema, porteurDeTestFixe, testFixeSchema } from './mecanique';
import { metaDesChamps, nommerChamps } from './meta';
import { ref, refs } from './ref';
import { maisonSchema, plageOuverteSchema, sourceRefSchema, tirageSchema } from './valeurs';

const ADMISSION = { raison: 'une zone de mer : seule la navigation maritime la compose', ticket: 7494 };

const repere = { ...plageOuverteSchema.shape, label: z.string().min(1), source: sourceRefSchema };
const META_DU_REPERE = {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  label: { label: 'Libellé' },
  source: { label: 'Source' },
  outcome: { label: 'Issue' },
};

/** Un Test combiné que joue le navigateur avant de toucher un modificateur. SWC 02 l.43 */
const prealableSchema = structureDuDomaine(nommerChamps(porteurDeTestFixe(z.strictObject({ test: testFixeSchema, second: ref('skill') }), 'skill', 'difficulty'), {
  test: { label: 'Test' },
  second: { label: 'Compétence combinée' },
}), ADMISSION);

/** SWC 02 l.53-55 */
const modificateurSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string().min(1),
  dr: z.number().int(),
  si: conditionSchema,
  prealable: prealableSchema.optional(),
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  dr: { label: 'DR' },
  si: { label: 'Condition du navigateur' },
  prealable: { label: 'Test combiné préalable' },
}), ADMISSION);

/** SWC 02 l.63-67 */
const repereSchema = z.discriminatedUnion('outcome', [
  structureDuDomaine(nommerChamps(z.strictObject({ ...repere, outcome: z.literal('avance'), diviseur: z.number().min(1) }), { ...META_DU_REPERE, diviseur: { label: 'Diviseur du trajet restant' } }), ADMISSION),
  structureDuDomaine(nommerChamps(z.strictObject({ ...repere, outcome: z.literal('traverse') }), META_DU_REPERE), ADMISSION),
  structureDuDomaine(nommerChamps(z.strictObject({ ...repere, outcome: z.literal('attente'), heures: tirageSchema }), { ...META_DU_REPERE, heures: { label: 'Heures d’attente avant un nouveau Test' } }), ADMISSION),
  structureDuDomaine(nommerChamps(z.strictObject({ ...repere, outcome: z.literal('derive'), milles: tirageSchema }), { ...META_DU_REPERE, milles: { label: 'Milles d’écart à la sortie de la zone' } }), ADMISSION),
  structureDuDomaine(nommerChamps(z.strictObject({ ...repere, outcome: z.literal('demi-tour') }), META_DU_REPERE), ADMISSION),
]);

/** Une zone de mer à sa propre table de Repères. SWC 02 l.35-67 */
export const zoneDeMerSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string().min(1),
  ports: refs('navalPort', { min: 1 }),
  largeur: z.number().int().min(1),
  modificateurs: listeCle(modificateurSchema, 'id'),
  reperes: z.array(repereSchema),
  source: sourceRefSchema,
  maison: maisonSchema.optional(),
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  ports: { label: 'Ports derrière la zone' },
  largeur: { label: 'Largeur (milles)' },
  modificateurs: { label: 'Modificateurs' },
  reperes: { label: 'Repères' },
  source: { label: 'Source' },
  maison: { label: 'Arbitrage maison' },
}), ADMISSION);
