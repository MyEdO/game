/**
 * Schéma de `sea-shanties.json` — Chansons de marin (MDG 39-47), `SeaShantyData`
 * (`src/data/index.ts`). `crewOps`/`captainOps` = `GameOp[]` (même vocabulaire que
 * traits/qualités).
 */
import { document } from '../../grammaire/document';
import { refuserLesDes } from '../../grammaire/mecanique/valeursDOp';
import { opsExecutees } from '../../grammaire/mecanique/opsExecutees';

export const file = 'sea-shanties.json';
export const famille = 'entite';

const doc = document(
  'sea-shanties',
  famille,
  {
    crewOps: opsExecutees().optional(),
    captainOps: opsExecutees().optional(),
  },
  {
    crewOps: { label: 'Effets sur l’équipage', hint: 'Effets mécaniques appliqués à l’équipage tant que la chanson est entonnée' },
    captainOps: { label: 'Effets sur les figures d’autorité', hint: 'Effets mécaniques appliqués au capitaine et aux autres officiers du bord tant que la chanson est entonnée' },
  },
  {
    codex: { keys: ['seaShanties'] },
    edit: { dataset: 'seaShanties' },
  },
  {
    exiges: ['desc', 'source'],
    affinerEntree: (entree) => entree.superRefine((v, ctx) => {
      const chanson = v as { crewOps?: unknown[]; captainOps?: unknown[] };
      refuserLesDes(chanson.crewOps, ctx, 'crewOps');
      refuserLesDes(chanson.captainOps, ctx, 'captainOps');
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
