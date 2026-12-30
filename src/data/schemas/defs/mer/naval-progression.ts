import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
import { META_PROSE, proseAdressable } from '../../grammaire/prose';
/** MDG 61 l.32-39 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { ecartsDeCouverture } from '../../grammaire/ecarts-de-couverture';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { plageOuverteSchema } from '../../grammaire/valeurs/plages';
import { sourceRefSchema } from '../../grammaire/valeurs/source';

/** MDG 61 l.32-39 */
export const progressionModeSchema = enumNomme({
  plus2: 'Progression maximale (M+2)',
  plus1: 'Bonne progression (M+1)',
  normal: 'Progression normale (M)',
  minus1: 'Progression lente (M−1)',
  half: 'Lutte pour avancer (M÷2)',
});

export const file = 'naval-progression.json';
export const famille = 'config';

/** Une bande de DR du Test de Navigation. `mode` observés : les 5 issues RAW (MDG 61 l.32-39). */
export const rangee = nommerChamps(proseAdressable(z.strictObject({
  ...plageOuverteSchema.shape,
  /** id STABLE = `mode` (déjà une clé fermée à 5 valeurs) — identité d'entrée pour le Codex (#422). */
  id: z.string(),
  mode: progressionModeSchema,
  source: sourceRefSchema,
}), { type: 'naval-progression', exigeProse: true }), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  id: { label: 'Identifiant' },
  mode: { label: 'Mode' },
  ...META_PROSE,
  source: { label: 'Source' },
});

const doc = document(
  'naval-progression',
  famille,
  {},
  {},
  {
    edit: { niche: { categories: { navalProgression: 'entries' } } },
  },
  {
    rangee,
    // MDG 61 l.35, l.39 ; patron `structure-criticals.ts`.
    affinerDataset: (dataset) =>
      dataset.superRefine((v, ctx) => {
        const bandes = (v as { entries?: { id?: string; min?: number | null; max?: number | null }[] }).entries ?? [];
        const ecarts = ecartsDeCouverture(bandes, 'ouverte', 'ouverte', (b) => `la bande « ${b.id} »`);
        if (ecarts.length) {
          ctx.addIssue({
            code: 'custom',
            path: ['entries'],
            message: `naval-progression.json : les bandes ne couvrent pas les DR du Test de Navigation d'un seul tenant — ${ecarts.join(' ; ')}.`,
          });
        }
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const exposition = doc.exposition;
