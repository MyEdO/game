/**
 * Schéma de `artefacts.json` — les genres d'artefact magique et ce que coûte leur création (MyEdO/game#738).
 * Désignés par `ref('artefact')` depuis les capacités magiques (`qualities.json`, `artefacts`) ; le genre d'un objet du
 * catalogue se lit par `genreDArtefactDe` (`src/engine/qualities/craftEconomy.ts`). ADE II 04 l.25-36
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { coutDArtefactSchema } from '../grammaire/creationDArtefact';

export const file = 'artefacts.json';
export const famille = 'entite';

const doc = document(
  'artefacts',
  famille,
  {
    cout: coutDArtefactSchema.optional(),
    semaines: z.number().int().positive().optional(),
    unites: z.number().int().min(2).optional(),
  },
  {
    cout: { label: 'Coût de fabrication', hint: 'Le prix de l’objet ou le NI du Sort, multiplié ; absent, aucun tarif' },
    semaines: { label: 'Temps de création (semaines)', hint: 'Absent, aucun délai imprimé' },
    unites: { label: 'Unités', hint: 'Les unités que produit une création ; absent, une seule' },
  },
  {
    codex: { keys: ['artefacts'] },
    edit: { dataset: 'artefacts' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
