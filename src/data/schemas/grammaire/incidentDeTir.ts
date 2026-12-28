/** L'Incident de Tir, par cœur. LDB 14 l.34 ; CRB 036 l.102-113 ; et les tirs perdus d'une Salve. AA 10 l.277 */
import { z } from 'zod';
import { tableTiree } from './document';
import { metaDesChamps, nommerChamps } from './meta';
import { diceSpecSchema } from './valeurs/des';
import { enumNomme } from './valeurs/enums';
import { plageSchema } from './valeurs/plages';
import { sourceRefSchema } from './valeurs/source';
import { difficultySchema } from './valeurs/difficulte';
import { structureDuDomaine } from './interne/domaine';

const explosionSchema = nommerChamps(z.strictObject({ dr: z.number().int() }), { dr: { label: 'DR de la touche' } });

/** Une issue de l'Incident de Tir tiré sur sa table : l'arme explose, touchant à ce DR, ou ne part pas ; `degagement` se
 *  jette en Actions de recharge, `longFeu` est la chance que le coup parte encore. CRB 036 l.108-113 ; DPG 27 l.14-18 */
const issueDIncidentSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(),
  ...plageSchema.shape,
  label: z.string(),
  explosion: explosionSchema.optional(),
  degagement: diceSpecSchema.optional(),
  longFeu: z.number().int().min(1).max(99).optional(),
  source: sourceRefSchema,
}), {
  ...metaDesChamps(plageSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  explosion: { label: 'Explosion', hint: 'L’arme explose au Bras principal du tireur ; absent, elle ne part pas' },
  degagement: { label: 'Dégagement', hint: 'Actions pour dégager et recharger l’arme, à la place de sa Recharge ; absent, sa Recharge' },
  longFeu: { label: 'Long feu', hint: 'Chance sur 100 que l’arme reste chargée et tire au Round suivant ; absent, le coup est perdu' },
  source: { label: 'source' },
}), {
  raison: 'la rangée de la table de l’Incident de Tir, que seul le Tableau des Oups ! compose', ticket: 7371,
});

/** Une issue de l'incident qu'une munition de siège cause : `minuterie` se jette en Rounds où le coup reste coincé dans sa
 *  pièce ; à son terme il repart, ou éclate dans son tube quand l'issue porte une `explosion`. DPG 30 l.161-167 */
const issueDIncidentDeMunitionSchema = nommerChamps(z.strictObject({
  ...issueDIncidentSchema.shape,
  minuterie: diceSpecSchema.optional(),
}), {
  ...metaDesChamps(issueDIncidentSchema, { exigees: true }),
  explosion: { label: 'Explosion', hint: 'L’arme explose ; avec une minuterie, à son terme, sur ce qui la porte' },
  minuterie: { label: 'Minuterie', hint: 'Rounds où la munition reste coincée dans la pièce, qui ne tire ni ne se recharge ; absent, la pièce se recharge' },
});

/** Les ratés propres à une munition, à la place de l'Incident de Tir du cœur et de l'arme. DPG 27 l.11 ; DPG 30 l.159-167 */
export const incidentDeMunitionSchema = nommerChamps(z.strictObject({
  jets: z.literal('doubles'),
  table: tableTiree(issueDIncidentDeMunitionSchema),
}), {
  jets: { label: 'Jets de Maladresse', hint: 'Les échecs du Test de tir qui font tirer la table' },
  table: { label: 'Table des ratés' },
});

/** Ce qui fait l'Incident de Tir : les jets de Maladresse qui le causent, et la table où il se tire. Sans table, le jet de
 *  la Maladresse le résout. LDB 14 l.34 ; CRB 036 l.102 ; DPG 24 l.9 */
export const incidentDeTirSchema = structureDuDomaine(nommerChamps(z.strictObject({
  jets: z.union([enumNomme({ pairs: 'les pairs', doubles: 'les doubles' }), z.array(z.number().int().min(1).max(100)).min(1)]),
  table: tableTiree(issueDIncidentSchema).optional(),
  equipeAuHasard: z.literal(true).optional(),
}), {
  jets: { label: 'Jets de Maladresse', hint: 'Les résultats du d100 qui font l’Incident : les pairs, les doubles, ou une liste' },
  table: { label: 'Table de l’Incident', hint: 'Absente : l’arme explose, le dé des unités du jet pour DR' },
  equipeAuHasard: { label: 'Équipe touchée au hasard', hint: 'L’arme d’équipe qui explose touche chacun de ses servants à une Localisation tirée, et non au Bras principal' },
}), {
  raison: 'l’Incident de Tir d’un cœur, que seul le Tableau des Oups ! compose', ticket: 7371,
});

/** Un tir perdu d'une Salve : sa distance au hasard, en mètres, et la Difficulté de l'Esquive de qui est sur son trajet. AA 10 l.277 ; EW 19 l.102 */
export const tirPerduSchema = structureDuDomaine(nommerChamps(z.strictObject({ distance: diceSpecSchema, esquive: difficultySchema }), {
  distance: { label: 'distance', hint: 'En mètres' },
  esquive: { label: 'difficulté de l’Esquive' },
}), { raison: 'le tir perdu d’une Salve, que seule la table des Incidents de Tir par Salve compose', ticket: 7491 });
