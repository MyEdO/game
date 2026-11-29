/**
 * LECTURES d'ids et de spécialisations sous un CATALOGUE passé (#5070, `docs/plans/2026-11-25-composition-d-un-jeu.md`
 * § 5.1, point 2) : les lectures de `lecturesDesIds` (`grammaire/ref.ts`) sous la lecture des ids de `cat`
 * (`lecteurDe`, `references.ts`). Un module de `schemas/{grammaire,defs,defs-scenes}` lit par `lire.*` ou `marqueurs.ts`.
 */
import type { Catalogue } from './catalogue';
import { lecteurDe } from './references';
import { lecturesDesIds, type RefusDeSpec, type SousListe, type TypeEntite } from '../grammaire/ref';

/** Les lectures liées à `cat`. */
const sous = (cat: Catalogue) => lecturesDesIds(lecteurDe(cat), cat);

/** Les ids de l'espace `cle` de `cat`, `undefined` si aucun espace ne porte cette clé. */
export const idsDeLEspaceSous = (cle: string, cat: Catalogue): ReadonlySet<string> | undefined => sous(cat).idsDeLEspace(cle);

/** Ids admis de `type` sous `cat` — l'ensemble que juge `idDe(type)`. */
export const idsDe = (type: TypeEntite, cat: Catalogue): ReadonlySet<string> => sous(cat).idsDe(type);

/** Les ids ADMIS par `idDe(type, sousListe)` sous `cat`, dans l'ordre de la donnée. */
export const idsDeLaSousListe = (type: TypeEntite, sousListe: SousListe, cat: Catalogue): readonly string[] => sous(cat).idsDeLaSousListe(type, sousListe);

/** Le refus de la sous-liste `sousListe` de `type`, jugé sur l'ENTRÉE résolue sous `cat`, `null` si elle l'admet. */
export const refusDeLEntree = (type: TypeEntite, sousListe: SousListe, entree: { readonly id: string }, cat: Catalogue): string | null =>
  sous(cat).refusDeLEntree(type, sousListe, entree);

/** Le catalogue de spécialisations de l'entrée `id` de `type` sous `cat`. */
export const catalogueSpecs = (type: TypeEntite, id: string, cat: Catalogue): readonly string[] => sous(cat).catalogueSpecs(type, id);

/** La spécialisation `spec` désigne-t-elle une entrée du catalogue de l'entrée `id` de `type` sous `cat` ? */
export const specAuCatalogue = (type: TypeEntite, id: string, spec: string, cat: Catalogue): boolean => sous(cat).specAuCatalogue(type, id, spec);

/** L'entrée `id` de `type` porte-t-elle des Spécialisations sous `cat` ? */
export const estSpecialisable = (type: TypeEntite, id: string, cat: Catalogue): boolean => sous(cat).estSpecialisable(type, id);

/** Le refus de la spécialisation `spec` de l'entrée `id` de `type` sous `cat`, `null` si elle est admise. */
export const refusDeSpec = (type: TypeEntite, id: string, spec: string, cat: Catalogue): RefusDeSpec | null => sous(cat).refusDeSpec(type, id, spec);
