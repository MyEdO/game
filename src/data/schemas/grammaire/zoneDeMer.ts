import { z } from 'zod';
import { listeCle } from './collection-cle';
import { structureDuDomaine } from './interne/domaine';
import { conditionSchema } from './mecanique/conditions';
import { porteurDeTestFixe, testFixeSchema } from './mecanique/tests';
import { metaDesChamps, nommerChamps, nommerNoeud } from './meta';
import { META_PROSE, proseAdressable } from './prose';
import { ref, refs } from './ref';
import { maisonSchema, sourceRefSchema } from './valeurs/source';
import { plageOuverteSchema } from './valeurs/plages';
import { tirageSchema } from './valeurs/des';

const ADMISSION = { raison: 'une zone de mer : seule la navigation maritime la compose', ticket: 7494 };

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
  when: conditionSchema,
  prealable: prealableSchema.optional(),
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  dr: { label: 'DR' },
  when: { label: 'Condition du navigateur' },
  prealable: { label: 'Test combiné préalable' },
}), ADMISSION);

const META_DE_L_ISSUE = { outcome: { label: 'Issue' } };

/** SWC 02 l.63-67 */
const issueSchema = z.discriminatedUnion('outcome', [
  structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({ outcome: z.literal('avance'), diviseur: z.number().min(1) }), { ...META_DE_L_ISSUE, diviseur: { label: 'Diviseur du trajet restant' } }), { label: 'Avance' }), ADMISSION),
  structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({ outcome: z.literal('traverse') }), META_DE_L_ISSUE), { label: 'Traversée' }), ADMISSION),
  structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({ outcome: z.literal('attente'), heures: tirageSchema }), { ...META_DE_L_ISSUE, heures: { label: 'Heures d’attente avant un nouveau Test' } }), { label: 'Attente' }), ADMISSION),
  structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({ outcome: z.literal('derive'), milles: tirageSchema }), { ...META_DE_L_ISSUE, milles: { label: 'Milles d’écart à la sortie de la zone' } }), { label: 'Dérive' }), ADMISSION),
  structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({ outcome: z.literal('demi-tour') }), META_DE_L_ISSUE), { label: 'Demi-tour' }), ADMISSION),
]);

const repereSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...plageOuverteSchema.shape,
  label: z.string().min(1),
  issue: issueSchema,
  source: sourceRefSchema,
}), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  label: { label: 'Libellé' },
  issue: { label: 'Issue' },
  source: { label: 'Source' },
}), ADMISSION);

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

/** Un palier de Salissures de la coque, ses pénalités et son coût de nettoyage. MDG 13 l.148 */
export const palierDeSalissuresSchema = structureDuDomaine(nommerChamps(proseAdressable(z.strictObject({
  niveau: z.number(),
  manDR: z.number(),
  mMod: z.number(),
  navDR: z.number(),
  repairPctOfBase: z.number(),
  source: sourceRefSchema,
}), { type: 'sea-navigation', exigeProse: true }), {
  niveau: { label: 'Niveau' },
  manDR: { label: 'DR de manœuvre' },
  mMod: { label: 'Modificateur de Mouvement' },
  navDR: { label: 'DR de Navigation' },
  repairPctOfBase: { label: 'Coût de réparation (% du prix de base)' },
  ...META_PROSE,
  source: { label: 'Source' },
}), { raison: 'les Salissures d’une coque : seule la navigation maritime les compose', ticket: 1463 });
