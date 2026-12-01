import type { HitLocation } from '../engine/types';
import type { FlowTestNode } from '../engine/flowCore';
import criticalsJson from './criticals.json';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import {
  indiceDeCritique, critiqueDie as critiqueDieSousCatalogue,
  type CritDoc, type CritTableKey, type JeuDeCritique,
} from './schemas/catalogue/criticals';
import { datasetDe } from './schemas/datasets';
import type { DeDeTable } from '../engine/tables';
import type * as critiquesDef from './schemas/defs/criticals';
import type { critEscalationSchema } from './schemas/defs/criticals';
import type { z } from 'zod';

export type { CritDoc, CritTableKey, JeuDeCritique };

/** LDB 18 l.53, l.62 ; AA 07 l.40, l.79. */
export type CritEntry = CritDoc['entries'][number];
export type CritTestNode = FlowTestNode;
export type CritEscalation = z.output<typeof critEscalationSchema>;
export type CritTable = CritEntry[];

export const CRITIQUE_DOCS: CritDoc[] = datasetDe<typeof critiquesDef>(criticalsJson);

export function critiqueEntries(docId: string): CritTable {
  const doc = CRITIQUE_DOCS.find((d) => d.id === docId);
  if (!doc) {
    throw new Error(`critiqueEntries : tableau « ${docId} » absent de criticals.json (ids : ${CRITIQUE_DOCS.map((d) => d.id).join(', ')}).`);
  }
  return doc.entries;
}

/** LDB 76 l.21. */
export function critTableKeyFor(location: HitLocation): CritTableKey {
  if (location === 'tete' || location === 'corps') return location;
  if (location === 'jambeG' || location === 'jambeD') return 'jambe';
  return 'bras';
}

export function critiqueDoc(jeu: JeuDeCritique, key: CritTableKey): CritDoc {
  return CRITIQUE_DOCS[indiceDeCritique(jeu, key, CRITIQUE_DOCS)];
}

export function critiqueDie(jeu: JeuDeCritique, key: CritTableKey): DeDeTable {
  return critiqueDieSousCatalogue(jeu, key, catalogueDuProcessus());
}

export function critiqueTable(jeu: JeuDeCritique, location: HitLocation): CritTable {
  return critiqueDoc(jeu, critTableKeyFor(location)).entries;
}
