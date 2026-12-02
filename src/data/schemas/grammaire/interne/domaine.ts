// CLASSEMENT DU DÉTECTEUR (#2969) : ce module voyage avec le détecteur de la porte des comptes (`scripts/guards/lib/corpusDesComptes.mts`).
import type { z } from 'zod';

/**
 * STRUCTURE DU DOMAINE (MyEdO/game#5630) — un nœud de la grammaire qu'un seul def compose par construction (le décor
 * d'une carte), ADMIS au nœud par la mesure des structures locales (`scripts/guards/lib/structuresLocales.mts`, classe
 * `A`) : il dit pourquoi il est propre à son def (`raison`) et le ticket qui l'a admis.
 *
 * L'écrivain `structureDuDomaine` vit sous `interne/` : seule la grammaire marque (mur `murs/interne`), un def ne peut
 * pas admettre sa structure locale. Le lecteur est `admissionAuDomaine` (`grammaire/structuresDuDomaine.ts`) ; le test
 * `structures-du-domaine.test.ts` exige que chaque nœud marqué soit composé par exactement un def.
 */
export interface AdmissionAuDomaine {
  readonly raison: string;
  readonly ticket: number;
}

const ADMIS = new WeakMap<object, AdmissionAuDomaine>();

/** Admet `noeud`, de la grammaire, composé par un seul def, et le rend. */
export function structureDuDomaine<N extends z.ZodType>(noeud: N, admission: AdmissionAuDomaine): N {
  ADMIS.set(noeud, admission);
  return noeud;
}

/** L'admission de `noeud` (`structureDuDomaine`), ou `undefined`. */
export const admissionDe = (noeud: unknown): AdmissionAuDomaine | undefined =>
  typeof noeud === 'object' && noeud !== null ? ADMIS.get(noeud) : undefined;
