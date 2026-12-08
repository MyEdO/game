/**
 * Schéma de `lisieres.json` — les lisières, décor du dehors qu'une scène déclare autour de sa zone jouable
 * (`Scene.lisiere`, MyEdO/game#6459) : les bords où il pousse et ses bandes, chacune semée de décors de `props.json`.
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { bandeDeLaLisiereSchema } from '../grammaire/lisiere';
import { enumNomme } from '../grammaire/valeurs';

export const file = 'lisieres.json';
export const famille = 'entite';

const doc = document(
  'lisieres',
  famille,
  {
    bords: z.array(enumNomme({ nord: 'Nord', sud: 'Sud', est: 'Est', ouest: 'Ouest' })).min(1),
    bandes: z.array(bandeDeLaLisiereSchema).min(1),
  },
  {
    bords: { label: 'Bords', hint: 'Les bords de la zone jouable au-delà desquels le décor pousse' },
    bandes: { label: 'Bandes' },
  },
  {
    codex: { keys: ['lisieres'] },
    edit: { dataset: 'lisieres' },
  },
  { exiges: ['maison'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
