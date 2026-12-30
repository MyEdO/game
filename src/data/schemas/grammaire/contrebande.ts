/**
 * LA CONTREBANDE (MyEdO/game#7473, plan `docs/plans/2026-12-23-contrebande.md`) : les nœuds de `contrebande.json`, et le
 * trafic qu'un marché de la carte déclare de même forme (`landMarketProfileSchema`). Salzenmund 69 l.35 ; Salzenmund 71 l.43
 */
import { z } from 'zod';
import { tableTiree } from './document';
import { structureDuDomaine } from './interne/domaine';
import { listeSansCle } from './liste-sans-cle';
import { metaDesChamps, nommerChamps } from './meta';
import { ref, refs } from './ref';
import { difficultySchema } from './valeurs/difficulte';
import { plageSchema } from './valeurs/plages';
import { sourceRefSchema } from './valeurs/source';

const ADMISSION = { raison: 'le barème de la contrebande : seul `contrebande.json` le déclare', ticket: 7473 };

/** Des cargaisons illicites, au moins une, chacune à la nature de son délit. */
const cargaisonsIllicitesSchema = listeSansCle(z.array(nommerChamps(z.strictObject({
  cargo: ref('cargo', undefined, 'terre'),
  nature: ref('natureDeContrebande'),
}), { cargo: { label: 'cargaison' }, nature: { label: 'nature' } })).min(1));

/** Les cargaisons d'un statut : l'offre d'une rumeur, le trafic d'un lieu. */
export const traficSchema = nommerChamps(z.strictObject({
  statut: ref('statutDeContrebande'),
  cargaisons: cargaisonsIllicitesSchema,
}), { statut: { label: 'statut' }, cargaisons: { label: 'cargaisons' } });

/** Une nature d'illicite et la Difficulté qu'elle donne à la Subornation. Salzenmund 69 l.37-42 */
export const natureDeContrebandeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  difficulty: difficultySchema,
  source: sourceRefSchema,
}), { id: { label: 'identifiant' }, label: { label: 'libellé' }, difficulty: { label: 'Difficulté' }, source: { label: 'source' } }), ADMISSION);

/** Les chances de trouver une cargaison ou un acheteur, et le Test de Ragot qui les cherche. Salzenmund 71 l.13, l.43, l.57 */
export const rechercheDeContrebandeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  facteur: z.number(),
  bonusDeCommerce: z.number(),
  ragot: difficultySchema,
  source: sourceRefSchema,
}), {
  facteur: { label: 'multiplicateur de Taille + Richesse' },
  bonusDeCommerce: { label: 'bonus de Commerce' },
  ragot: { label: 'Difficulté du Ragot' },
  source: { label: 'source' },
}), ADMISSION);

/** Le tirage d'un statut et de ses cargaisons. Salzenmund 71 l.71-81 */
export const generateurDeContrebandeSchema = structureDuDomaine(tableTiree(
  structureDuDomaine(nommerChamps(z.strictObject({
    id: z.string().min(1),
    ...plageSchema.shape,
    label: z.string().min(1),
    coutPct: z.number(),
    sansMarchandage: z.literal(true).optional(),
    cargaisons: cargaisonsIllicitesSchema,
  }), {
    id: { label: 'identifiant' },
    ...metaDesChamps(plageSchema, { exigees: true }),
    label: { label: 'libellé' },
    coutPct: { label: 'coût (% du prix de base)' },
    sansMarchandage: { label: 'sans Marchandage' },
    cargaisons: { label: 'cargaisons' },
  }), ADMISSION),
  { champs: { source: sourceRefSchema }, meta: { source: { label: 'source' } } },
  {},
), ADMISSION);

/** La variation du prix, en points de pourcentage signés, à une issue du Marchandage ; `pctNegociateur` la remplace pour qui
 *  porte le Talent Négociateur. */
const issueDuMarchandageSchema = structureDuDomaine(nommerChamps(z.strictObject({
  pct: z.number(),
  pctNegociateur: z.number().optional(),
}), { pct: { label: 'variation (%)' }, pctNegociateur: { label: 'variation du Négociateur (%)' } }), ADMISSION);

/** Les issues du Marchandage du groupe dans un sens du prix. */
const issuesDuMarchandageSchema = structureDuDomaine(nommerChamps(z.strictObject({
  gagne: issueDuMarchandageSchema,
  perdu: issueDuMarchandageSchema,
  source: sourceRefSchema,
}), { gagne: { label: 'gagné' }, perdu: { label: 'perdu' }, source: { label: 'source' } }), ADMISSION);

/** Les termes du Marchandage par sens du prix (`SensDuPrix`, `src/engine/bargain.ts`). Salzenmund 71 l.59, l.81 */
export const marchandageDeContrebandeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  achat: issuesDuMarchandageSchema,
  vente: issuesDuMarchandageSchema,
}), { achat: { label: 'achat' }, vente: { label: 'vente' } }), ADMISSION);

/** Le Test de Charme qui précède le Marchandage de vente : `dr` gagné à sa réussite, perdu à son échec. Salzenmund 71 l.59 */
export const charmeDeContrebandeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  difficulty: difficultySchema,
  dr: z.number().int().min(1),
  source: sourceRefSchema,
}), { difficulty: { label: 'Difficulté' }, dr: { label: 'DR gagné ou perdu' }, source: { label: 'source' } }), ADMISSION);

/** Les rumeurs du milieu et le Test de Ragot qui les ouvre : chacune demande des biens, ou en offre. Salzenmund 71 l.98-113 */
export const rumeursDeContrebandeSchema = structureDuDomaine(tableTiree(
  structureDuDomaine(nommerChamps(z.strictObject({
    id: z.string().min(1),
    ...plageSchema.shape,
    label: z.string().min(1),
    demande: refs('cargo', { min: 1, sousListe: 'terre' }).optional(),
    offre: traficSchema.optional(),
  }).superRefine((rumeur, ctx) => {
    if (!rumeur.demande && !rumeur.offre) ctx.addIssue({ code: 'custom', path: ['demande'], message: 'une rumeur dit une demande, une offre, ou les deux.' });
  }), {
    id: { label: 'identifiant' },
    ...metaDesChamps(plageSchema, { exigees: true }),
    label: { label: 'libellé' },
    demande: { label: 'demande' },
    offre: { label: 'offre' },
  }), ADMISSION),
  { champs: { ragot: difficultySchema, source: sourceRefSchema }, meta: { ragot: { label: 'Difficulté du Ragot' }, source: { label: 'source' } } },
), ADMISSION);
