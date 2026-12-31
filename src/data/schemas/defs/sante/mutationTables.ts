/** LDB 19 ; CRB 043 ; EDOC 079-084 */
import type { z } from 'zod';
import { document } from '../../grammaire/document';
import { couvertureDuDeParDocument, rangeeDeMutationSchema } from '../../grammaire/valeurs/plages';
import type { DiceSpec } from '../../../../engine/dice';

export const file = 'mutationTables.json';
export const famille = 'entite';

export const rangee = rangeeDeMutationSchema;

const doc = document(
  'mutationTables',
  famille,
  {},
  {},
  {
    codex: { keys: ['mutationTables'] },
    edit: { dataset: 'mutationTables' },
  },
  {
    rangee,
    deDeTirage: true,
    variantes: ['source', 'entries'],
    affinerDataset: couvertureDuDeParDocument<{ id: string; die: DiceSpec; entries: z.output<typeof rangee>[] }>(file, (r) => `la rangée « ${r.id} »`),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const cles = doc.cles;
export const VARIANT_RESOLVED_FIELDS = doc.variantes;

export const exposition = doc.exposition;
