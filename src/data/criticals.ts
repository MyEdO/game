import type { FlowTestNode } from '../engine/flowCore';
import criticalsJson from './criticals.json';
import type { CritDoc } from './schemas/catalogue/criticals';
import { datasetDe } from './schemas/datasets';
import type * as critiquesDef from './schemas/defs/combat/criticals';

export type CritTestNode = FlowTestNode;

export const CRITIQUE_DOCS: CritDoc[] = datasetDe<typeof critiquesDef>(criticalsJson);

export function critiqueEntries(docId: string): CritDoc['entries'] {
  const doc = CRITIQUE_DOCS.find((d) => d.id === docId);
  if (!doc) {
    throw new Error(`critiqueEntries : tableau « ${docId} » absent de criticals.json (ids : ${CRITIQUE_DOCS.map((d) => d.id).join(', ')}).`);
  }
  return doc.entries;
}
