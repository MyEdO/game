import type { z } from 'zod';
import type { DeDeTable } from '../../../engine/tables';
import type { HitLocation } from '../../../engine/types';
import type { EntreeVivante } from '../datasets';
import type * as critiquesDef from '../defs/combat/criticals';
import { deDeTirageDe } from '../rangees';
import type { Catalogue } from './catalogue';

export type CritDoc = EntreeVivante<Catalogue[typeof critiquesDef.file][number]>;
export type JeuDeCritique = CritDoc['jeu'];
export type CritTableKey = CritDoc['localisation'];
/** LDB 18 l.53, l.62 ; AA 45 l.19, AA 46 l.13. */
export type CritEntry = CritDoc['entries'][number];
export type CritEscalation = z.output<typeof critiquesDef.critEscalationSchema>;

/** LDB 76 l.21. */
export function critTableKeyFor(location: HitLocation): CritTableKey {
  if (location === 'tete' || location === 'corps') return location;
  if (location === 'jambeG' || location === 'jambeD') return 'jambe';
  return 'bras';
}

export function indiceDeCritique(jeu: JeuDeCritique, key: CritTableKey, docs: readonly CritDoc[]): number {
  const indice = docs.findIndex((doc) => doc.jeu === jeu && doc.localisation === key);
  if (indice === -1) throw new Error(`critiqueDoc : aucun tableau « ${jeu} » pour la Localisation « ${key} » dans criticals.json.`);
  return indice;
}

export function critiqueDoc(jeu: JeuDeCritique, key: CritTableKey, cat: Catalogue): CritDoc {
  const docs = cat['criticals.json'] ?? [];
  return docs[indiceDeCritique(jeu, key, docs)];
}

/** LDB 18 l.53 ; AA 45 l.11. */
export function critiqueDie(jeu: JeuDeCritique, key: CritTableKey, cat: Catalogue): DeDeTable {
  const { id } = critiqueDoc(jeu, key, cat);
  return deDeTirageDe<typeof critiquesDef>(cat['criticals.json'] ?? [], id);
}
