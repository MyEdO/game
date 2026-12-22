/** L'Incident de Tir, par cœur. LDB 14 l.34 ; CRB 036 l.102-113 */
import { z } from 'zod';
import { tableTiree } from './document';
import { metaDesChamps, nommerChamps } from './meta';
import { plageSchema, sourceRefSchema } from './valeurs';
import { structureDuDomaine } from './interne/domaine';

const explosionSchema = structureDuDomaine(nommerChamps(z.strictObject({ dr: z.number().int() }), { dr: { label: 'DR de la touche' } }), {
  raison: 'la touche d’une arme qui explose, que seule l’issue d’un Incident de Tir compose', ticket: 7371,
});

/** Une issue de l'Incident de Tir tiré sur sa table : l'arme explose, touchant à ce DR, ou ne part pas. CRB 036 l.108-113 */
const issueDIncidentSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(),
  ...plageSchema.shape,
  label: z.string(),
  explosion: explosionSchema.optional(),
  source: sourceRefSchema,
}), {
  ...metaDesChamps(plageSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  explosion: { label: 'Explosion', hint: 'L’arme explose au Bras principal du tireur ; absent, elle ne part pas' },
  source: { label: 'source' },
}), {
  raison: 'la rangée de la table de l’Incident de Tir, que seul le Tableau des Oups ! compose', ticket: 7371,
});

/** Ce qui fait l'Incident de Tir : les jets de Maladresse qui le causent, et la table où il se tire. Sans table, le jet de
 *  la Maladresse le résout. LDB 14 l.34 ; CRB 036 l.102 */
export const incidentDeTirSchema = structureDuDomaine(nommerChamps(z.strictObject({
  jets: z.union([z.literal('pairs'), z.array(z.number().int().min(1).max(100)).min(1)]),
  table: tableTiree(issueDIncidentSchema).optional(),
}), {
  jets: { label: 'Jets de Maladresse', hint: 'Les résultats du d100 qui font l’Incident : les pairs, ou une liste' },
  table: { label: 'Table de l’Incident', hint: 'Absente : l’arme explose, le dé des unités du jet pour DR' },
}), {
  raison: 'l’Incident de Tir d’un cœur, que seul le Tableau des Oups ! compose', ticket: 7371,
});
