/**
 * Schéma de `contrebande.json` — les règles de la contrebande (MyEdO/game#7473) : les natures d'illicite, la recherche
 * d'une cargaison ou d'un acheteur, le tirage du statut, les termes du Marchandage, les rumeurs. Ses natures et ses
 * statuts se désignent par `ref('natureDeContrebande')` et `ref('statutDeContrebande')`. Salzenmund 69 l.35-42 ;
 * Salzenmund 71 l.9-113
 */
import { z } from 'zod';
import { formatDice } from '../../../../engine/dice';
import { document } from '../../grammaire/document';
import { listeCle } from '../../grammaire/collection-cle';
import { ecartsDuDeDeLaTable } from '../../grammaire/valeurs/plages';
import {
  charmeDeContrebandeSchema,
  generateurDeContrebandeSchema,
  marchandageDeContrebandeSchema,
  natureDeContrebandeSchema,
  rechercheDeContrebandeSchema,
  rumeursDeContrebandeSchema,
} from '../../grammaire/contrebande';

export const file = 'contrebande.json';
export const famille = 'config';

const champs = {
  natures: listeCle(natureDeContrebandeSchema, 'id', { min: { taille: 1, message: 'la contrebande déclare au moins une nature.' }, espace: {} }),
  recherche: rechercheDeContrebandeSchema,
  generateur: generateurDeContrebandeSchema,
  marchandage: marchandageDeContrebandeSchema,
  charme: charmeDeContrebandeSchema,
  /** Salzenmund 71 l.81 */
  foisLePrixDesRumeurs: z.number().positive(),
  rumeurs: rumeursDeContrebandeSchema,
};

const doc = document(
  'contrebande',
  famille,
  champs,
  {
    natures: { label: 'Natures', hint: 'De la moindre à la pire, chacune à la Difficulté qu’elle donne à la Subornation' },
    recherche: { label: 'Recherche', hint: 'Les chances de trouver une cargaison ou un acheteur, et le Ragot qui les cherche' },
    generateur: { label: 'Statuts des cargaisons', hint: 'Le statut tiré, son coût et ses cargaisons' },
    marchandage: { label: 'Marchandage', hint: 'La variation du prix selon l’issue, à l’achat et à la vente' },
    charme: { label: 'Charme', hint: 'Le Test qui précède le Marchandage de vente' },
    foisLePrixDesRumeurs: { label: 'Prix d’une rumeur', hint: 'Ce que paie l’acheteur d’une rumeur, en fois le prix de base' },
    rumeurs: { label: 'Rumeurs', hint: 'Ce que le milieu demande ou offre' },
  },
  { codex: { keys: ['contrebande'] }, edit: { object: 'unique' } },
  {
    exiges: ['source'],
    affinerDataset: (dataset) => dataset.superRefine((v, ctx) => {
      const tables = v as Pick<z.output<z.ZodObject<typeof champs>>, 'generateur' | 'rumeurs'>;
      for (const cle of ['generateur', 'rumeurs'] as const) {
        const table = tables[cle];
        const ecarts = ecartsDuDeDeLaTable<{ id: string; min: number; max: number }>(table, table.entries, (r) => `la rangée « ${r.id} »`);
        if (ecarts.length) ctx.addIssue({ code: 'custom', path: [cle, 'entries'], message: `${file} › ${cle} : les rangées ne couvrent pas le ${formatDice(table.die)} d'un seul tenant — ${ecarts.join(' ; ')}.` });
      }
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
