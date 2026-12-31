/**
 * Schéma de `astres.json` : les astres d'où un objet magique tire sa puissance (MyEdO/game#738). Désignés par
 * `ref('astre')` et par la source de spécialisations `astres` ; lus par la Condition `astreVisible`. ADE II 21 l.167
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';

export const file = 'astres.json';
export const famille = 'entite';

const doc = document(
  'astres',
  famille,
  {
    /** Lu par `isNight` (`src/engine/clock.ts`). */
    deNuit: z.boolean(),
  },
  {
    deNuit: { label: 'Visible la nuit', hint: 'Coché, l’astre se voit la nuit ; sinon, le jour' },
  },
  {
    codex: { keys: ['astres'] },
    edit: { dataset: 'astres' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
