/** Schéma de `localisations-de-coque.json` — où porte un coup sur une coque : MDG 13 l.571-584 ; MSRC 07 l.48-70. */
import { z } from 'zod';
import { document } from '../grammaire/document';

export const file = 'localisations-de-coque.json';
export const famille = 'entite';

const doc = document(
  'localisations-de-coque',
  famille,
  {
    /** MDG 13 l.584 ; MSRC 07 l.70 */
    frappeEquipage: z.literal(true).optional(),
  },
  {
    frappeEquipage: { label: 'Frappe l’équipage', hint: 'Le coup touche un marin exposé au lieu de la coque' },
  },
  {
    codex: { keys: ['localisationsDeCoque'] },
    edit: { dataset: 'localisationsDeCoque' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
