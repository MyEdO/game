/** Schéma de `voies-de-deplacement.json` — ce qui porte un trajet et une coque : LDB 51 l.178-189 ; MSRC 07 l.11-17,
 *  l.48-94 ; MDG 13 l.9-24, l.568-582, l.656-756. */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { decorDeVoieSchema } from '../grammaire/deplacement';
import { enumNomme } from '../grammaire/valeurs';

export const file = 'voies-de-deplacement.json';
export const famille = 'entite';

/** Le flux de voyage qui joue une voie. */
export const procedureDeVoieSchema = enumNomme({ route: 'Voyage par la route', fleuve: 'Navigation fluviale', mer: 'Navigation maritime', air: 'Navigation aérienne' });

const doc = document(
  'voies-de-deplacement',
  famille,
  {
    procedure: procedureDeVoieSchema,
    /** MDG 13 l.568-582 ; MSRC 07 l.48-58 */
    locationTable: z.enum(['navire', 'navire-fluvial']).optional(),
    /** MDG 13 l.656-756 ; MSRC 07 l.72-94 */
    criticalTable: z.enum(['ship-criticals', 'river-criticals']).optional(),
    decor: decorDeVoieSchema,
  },
  {
    procedure: { label: 'Procédure', hint: 'Le voyage que joue une route de cette voie' },
    locationTable: { label: 'Table de Localisation', hint: 'Où porte un coup sur une coque de cette voie' },
    criticalTable: { label: 'Table de Critiques', hint: 'Les Blessures critiques d’une coque de cette voie' },
    decor: { label: 'Décor', hint: 'Le paysage d’un trajet sur cette voie' },
  },
  {
    codex: { keys: ['voiesDeDeplacement'] },
    edit: { dataset: 'voiesDeDeplacement' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
