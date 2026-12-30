/** L'Incident de Tir, par cœur. LDB 14 l.34 ; CRB 036 l.102-113 ; les tirs perdus d'une Salve. AA 10 l.277 ; et les ratés propres à une
 *  arme. LRCC 21 l.137-203 */
import { z } from 'zod';
import { tableTiree } from './document';
import { metaDesChamps, nommerChamps } from './meta';
import { diceSpecSchema } from './valeurs/des';
import { enumNomme } from './valeurs/enums';
import { plageSchema } from './valeurs/plages';
import { sourceRefSchema } from './valeurs/source';
import { difficultySchema } from './valeurs/difficulte';
import { structureDuDomaine } from './interne/domaine';
import { flowSchema } from './mecanique/opsRecursives';

const explosionSchema = structureDuDomaine(nommerChamps(z.strictObject({ dr: z.number().int() }), { dr: { label: 'DR de la touche' } }), {
  raison: 'l’explosion de l’Incident de Tir d’un cœur, que seul le Tableau des Oups ! compose', ticket: 7371,
});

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

/** Ce qu'un raté répand autour du tireur : le Flow que subit quiconque se tient à `metres` de lui, au-delà de `auDelaDe`, lui
 *  compris. LRCC 21 l.139, l.201-202 */
const souffleDuRateSchema = nommerChamps(z.strictObject({
  metres: z.number().positive(),
  auDelaDe: z.number().positive().optional(),
  flow: flowSchema,
}), {
  metres: { label: 'rayon', hint: 'En mètres autour du tireur' },
  auDelaDe: { label: 'au-delà de', hint: 'La couronne commence à cette distance ; absent, au tireur, qui le subit' },
  flow: { label: 'effet' },
});

/** Où finit le projectile d'un tir raté : à `distance` mètres de sa cible, à gauche ou à droite quand il est `lateral`, sinon aux
 *  pieds du tireur ; `intact`, il ne se brise pas. LRCC 21 l.138, l.173-177 */
const chuteDuRateSchema = nommerChamps(z.strictObject({
  distance: diceSpecSchema.optional(),
  lateral: z.literal(true).optional(),
  intact: z.literal(true).optional(),
}), {
  distance: { label: 'distance', hint: 'En mètres, depuis la cible ; absente, aux pieds du tireur' },
  lateral: { label: 'à gauche ou à droite', hint: 'Une chance sur deux pour chaque côté, au lieu du diagramme de Dispersion' },
  intact: { label: 'intact', hint: 'Il ne se brise pas et reste au sol' },
});

/** L'arme qui chauffe : ses Dégâts montent de `damage`, et elle éclate au bout de `emplois` Rounds où elle sert encore, comme la rangée de sa table qui
 *  explose. LRC 073 l.51 */
const surchauffeSchema = nommerChamps(z.strictObject({ damage: z.number().int().positive(), emplois: z.number().int().positive() }), {
  damage: { label: 'Dégâts en plus' },
  emplois: { label: 'Rounds d’emploi avant d’exploser' },
});

/** Une issue des ratés propres à une arme ou à sa munition : `minuterie` se jette en Rounds où le coup reste coincé dans sa
 *  pièce ; à son terme il repart, ou éclate dans son tube quand l'issue porte une `explosion`. DPG 30 l.161-167 ;
 *  LRCC 21 l.137-139, l.173-177, l.189, l.201-203 ; LRC 073 l.54-58 */
const issueDeRateSchema = nommerChamps(z.strictObject({
  ...issueDIncidentSchema.shape,
  explosion: nommerChamps(z.strictObject({
    dr: z.union([z.number().int(), z.literal('unites')]),
    radiusM: z.number().positive().optional(),
  }), {
    dr: { label: 'DR de la touche', hint: 'Un nombre, ou le dé des unités du Test de tir' },
    radiusM: { label: 'Rayon', hint: 'En mètres autour du tireur ; absent, elle ne touche que ceux qui servent l’arme' },
  }).optional(),
  minuterie: diceSpecSchema.optional(),
  oups: z.literal(true).optional(),
  detruite: z.literal(true).optional(),
  resteChargee: z.literal(true).optional(),
  toucheAffaiblie: z.number().int().optional(),
  souffles: z.array(souffleDuRateSchema).min(1).optional(),
  chute: chuteDuRateSchema.optional(),
  surchauffe: surchauffeSchema.optional(),
}), {
  ...metaDesChamps(issueDIncidentSchema, { exigees: true }),
  explosion: { label: 'Explosion', hint: 'L’arme explose ; avec une minuterie, à son terme, sur ce qui la porte' },
  minuterie: { label: 'Minuterie', hint: 'Rounds où la munition reste coincée dans la pièce, qui ne tire ni ne se recharge ; absent, la pièce se recharge' },
  oups: { label: 'Tableau des Oups !', hint: 'La Maladresse se tire sur le Tableau des Oups !' },
  detruite: { label: 'Arme détruite' },
  resteChargee: { label: 'Reste chargée', hint: 'Le coup ne part pas et pourra partir au Round suivant' },
  toucheAffaiblie: { label: 'Touche affaiblie', hint: 'La cible est touchée à ces Dégâts, sans Explosion' },
  souffles: { label: 'Autour du tireur' },
  chute: { label: 'Chute du projectile' },
  surchauffe: { label: 'Surchauffe' },
});

/** Les ratés propres à une arme ou à sa munition, à la place de l'Incident de Tir du cœur. DPG 27 l.11 ; DPG 30 l.159-167 ; LRCC 21 l.163,
 *  l.167, l.189, l.195 ; LRC 073 l.45 */
export const ratesPropresSchema = nommerChamps(z.strictObject({
  jets: enumNomme({ doubles: 'les doubles', maladresses: 'toute Maladresse', rates: 'tout tir qui manque sa cible' }),
  table: tableTiree(issueDeRateSchema),
}), {
  jets: { label: 'Jets', hint: 'Les échecs du Test de tir qui font tirer la table' },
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
