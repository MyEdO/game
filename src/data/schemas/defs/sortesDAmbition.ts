/**
 * Schéma de `sortesDAmbition.json` — les SORTES D'AMBITION : portée par un héros ou par le groupe (`portee`), et, sous
 * chaque cœur de règles qui la connaît, sa place et ce qu'elle rapporte (`coeurs`). La place se lit sous le cœur de la
 * partie (`emplacementsDAmbition`), la récompense sous l'édition du héros payé (`sousLeCoeurDe`).
 * LDB 05 l.793-841 ; CRB 017 l.13-25, l.68-70 ; DPG 22 l.7-67 ; MyEdO/game#7318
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
    coeurs: z.partialRecord(coeurSchema, ambitionDUnCoeurSchema),
  },
  {
    portee: { label: 'Portée par' },
    coeurs: { label: 'Sous chaque édition' },
  },
  {
    codex: { keys: ['sortesDAmbition'] },
    edit: { dataset: 'sortesDAmbition' },
  },
  {
    exiges: ['source'],
    affinerEntree: (entree) => entree.superRefine((s: { portee?: string; coeurs?: Partial<Record<string, { places?: { auDela?: number } }>> }, ctx) => {
      const coeurs = Object.entries(s.coeurs ?? {});
      if (!coeurs.length) ctx.addIssue({ code: 'custom', path: ['coeurs'], message: 'aucune édition : une sorte d’Ambition en connaît au moins une.' });
      for (const [coeur, { places } = {}] of coeurs)
        if (s.portee === 'groupe' && places?.auDela !== undefined) ctx.addIssue({ code: 'custom', path: ['coeurs', coeur, 'places', 'auDela'], message: 'Le groupe n’a pas de Points de Chance : seul un héros en prend au-delà.' });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
