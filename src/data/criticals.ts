import type { HitLocation } from '../engine/types';
import type { FlowTestNode } from '../engine/flowCore';
import criticalsJson from './criticals.json';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import {
  critTableKeyFor, critiqueDie as critiqueDieSousCatalogue, critiqueDoc as critiqueDocSousCatalogue,
  type CritDoc, type CritEntry, type CritTableKey, type JeuDeCritique,
} from './schemas/catalogue/criticals';
import { datasetDe } from './schemas/datasets';
import type { DeDeTable } from '../engine/tables';
import type * as critiquesDef from './schemas/defs/criticals';

export { critTableKeyFor };
export type { CritDoc, CritEntry, CritTableKey, JeuDeCritique };
export type { CritEscalation } from './schemas/catalogue/criticals';

export type CritTestNode = FlowTestNode;
export type CritTable = CritEntry[];

export const CRITIQUE_DOCS: CritDoc[] = datasetDe<typeof critiquesDef>(criticalsJson);

export function critiqueEntries(docId: string): CritTable {
  const doc = CRITIQUE_DOCS.find((d) => d.id === docId);
  if (!doc) {
    throw new Error(`critiqueEntries : tableau « ${docId} » absent de criticals.json (ids : ${CRITIQUE_DOCS.map((d) => d.id).join(', ')}).`);
  }
  return doc.entries;
}

export function critiqueDoc(jeu: JeuDeCritique, key: CritTableKey): CritDoc {
  return critiqueDocSousCatalogue(jeu, key, catalogueDuProcessus());
}

export function critiqueDie(jeu: JeuDeCritique, key: CritTableKey): DeDeTable {
  return critiqueDieSousCatalogue(jeu, key, catalogueDuProcessus());
}

export function critiqueTable(jeu: JeuDeCritique, location: HitLocation): CritTable {
  return critiqueDoc(jeu, critTableKeyFor(location)).entries;
}
