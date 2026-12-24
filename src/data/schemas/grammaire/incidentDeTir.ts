/** L'Incident de Tir, d'un cœur ou d'une arme. LDB 14 l.34 ; CRB 036 l.102-113 ; DPG 27 l.9-18, l.58 */
import { z } from 'zod';
import { tableTiree } from './document';
import { metaDesChamps, nommerChamps } from './meta';
import { diceSpecSchema, enumNomme, plageSchema, sourceRefSchema } from './valeurs';

const explosionSchema = nommerChamps(z.strictObject({
  dr: z.union([z.number().int(), enumNomme({ maximum: 'Dégâts maximaux' })]),
  touche: enumNomme({ equipe: 'l’équipe de la pièce' }).optional(),
}), {
  dr: { label: 'DR de la touche', hint: 'Un DR fixe, ou les Dégâts maximaux de l’arme' },
  touche: { label: 'Qui est touché', hint: 'Absent : le Bras principal du tireur' },
});

/** Une issue de l'Incident de Tir tiré sur sa table. CRB 036 l.108-113 ; DPG 27 l.13-18 */
const issueDIncidentSchema = nommerChamps(z.strictObject({
  id: z.string(),
  ...plageSchema.shape,
  label: z.string(),
  explosion: explosionSchema.optional(),
  indisponible: diceSpecSchema.optional(),
  retard: z.number().int().min(1).max(100).optional(),
  source: sourceRefSchema,
}), {
  ...metaDesChamps(plageSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  explosion: { label: 'Explosion', hint: 'L’arme explose ; absent, elle ne part pas' },
  indisponible: { label: 'Rounds d’indisponibilité', hint: 'L’arme ne tire ni ne se recharge pendant ces Rounds, puis elle est rechargée' },
  retard: { label: 'Tir en retard (%)', hint: 'Chance que le coup parte au Round suivant' },
  source: { label: 'source' },
});

/** Ce qui fait l'Incident de Tir : les jets de Maladresse qui le causent, et la table où il se tire. Sans table, le jet de
 *  la Maladresse le résout. LDB 14 l.34 ; CRB 036 l.102 ; DPG 27 l.11, l.58 */
export const incidentDeTirSchema = nommerChamps(z.strictObject({
  jets: z.union([enumNomme({ pairs: 'les pairs', doubles: 'les doubles', doublesPairs: 'les doubles pairs' }), z.array(z.number().int().min(1).max(100)).min(1)]),
  table: tableTiree(issueDIncidentSchema).optional(),
}), {
  jets: { label: 'Jets de Maladresse', hint: 'Les résultats du d100 qui font l’Incident : les pairs, les doubles, les doubles pairs, ou une liste' },
  table: { label: 'Table de l’Incident', hint: 'Absente : celle du cœur ; sans elle non plus, l’arme explose, le dé des unités du jet pour DR' },
});
