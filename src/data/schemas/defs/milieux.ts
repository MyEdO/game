/**
 * Schéma de `milieux.json` — les milieux où poussent herbes et ingrédients, et que déclare une région de la carte
 * (MyEdO/game#5491, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.8) : VDM 12 l.147, MSRC 04 l.30-51.
 * `parent` dit l'inclusion : un milieu demandé est trouvé dans un milieu qui l'est, ou dont un parent l'est (`trouveDans`).
 */
import { document } from '../grammaire/document';
import { ref } from '../grammaire/ref';

export const file = 'milieux.json';
export const famille = 'entite';

const doc = document(
  'milieux',
  famille,
  {
    parent: ref('milieu').optional(),
  },
  {
    parent: { label: 'Milieu parent', inverseCodex: true, hint: 'Le milieu plus large qui contient celui-ci : une herbe de ce parent s’y trouve aussi' },
  },
  {
    codex: { keys: ['milieux'] },
    edit: { dataset: 'milieux' },
  },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
