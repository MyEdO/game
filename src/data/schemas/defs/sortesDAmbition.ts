/**
 * Schéma de `sortesDAmbition.json` — les SORTES D'AMBITION : portée par un héros ou par le groupe (`portee`), et, sous
 * chaque cœur de règles, sa place et ce qu'elle rapporte (`coeurs`). La place se lit sous le cœur de la partie
 * (`emplacementsDAmbition`), la récompense sous l'édition du héros payé (`payerLAmbition`).
 * LDB 05 l.793-841 ; CRB 017 l.13-25, l.68-70 ; MyEdO/game#7318
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { ambitionDUnCoeurSchema } from '../grammaire/ambition';
import { coeurSchema, enumNomme } from '../grammaire/valeurs';

export const file = 'sortesDAmbition.json';
export const famille = 'entite';

const doc = document(
  'sortesDAmbition',
  famille,
  {
    portee: enumNomme({ heros: 'Un héros', groupe: 'Le groupe' }),
    coeurs: z.record(coeurSchema, ambitionDUnCoeurSchema),
  },
  {
    portee: { label: 'Portée par' },
    coeurs: { label: 'Sous chaque édition' },
  },
  {
    codex: { keys: ['sortesDAmbition'] },
    edit: { dataset: 'sortesDAmbition' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
