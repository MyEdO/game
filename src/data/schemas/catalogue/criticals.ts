import type { DeDeTable } from '../../../engine/tables';
import type { EntreeVivante } from '../datasets';
import type * as critiquesDef from '../defs/criticals';
import { deDeTirageDe } from '../rangees';
import type { Catalogue } from './catalogue';

export type CritDoc = EntreeVivante<Catalogue[typeof critiquesDef.file][number]>;
export type JeuDeCritique = CritDoc['jeu'];
export type CritTableKey = CritDoc['localisation'];

export function indiceDeCritique(jeu: JeuDeCritique, key: CritTableKey, docs: readonly CritDoc[]): number {
  const indice = docs.findIndex((d) => d.jeu === jeu && d.localisation === key);
  if (indice === -1) throw new Error(`critiqueDoc : aucun tableau « ${jeu} » pour la Localisation « ${key} » dans criticals.json.`);
  return indice;
}

/** LDB 18 l.53 ; AA 07 l.32. */
export function critiqueDie(jeu: JeuDeCritique, key: CritTableKey, cat: Catalogue): DeDeTable {
  const docs = cat['criticals.json'] ?? [];
  return deDeTirageDe<typeof critiquesDef>(docs, docs[indiceDeCritique(jeu, key, docs)].id);
}
