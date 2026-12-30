import type * as ts from 'typescript/ast';
import type { Checker } from 'typescript/sync';
import type { FichierLu } from './liaisonsDuProgramme.mjs';
import type { Construction } from './sondeDeVie.mjs';

/** Construction DÉCLARÉE : sa mécanique et son périmètre, lu par `sAppliqueA` (`sourceCorpus.mjs`). */
export interface ConstructionGardee extends Construction {
  readonly foyer?: string | readonly string[];
  readonly domaine?: (rel: string) => boolean;
}

export interface Trouvaille {
  line: number;
  /** Le `nom` de la déclaration. */
  construction: string;
  detail: string;
}

export const SCHEMAS_DU_CANON: Readonly<Record<string, readonly string[]>>;
export function estTableTotale(valeur: ts.Expression): boolean;
export const FORMES_DE_RECOPIE: readonly string[];
export function recopieDeCanon(p: {
  nom: string;
  membres: readonly string[];
  complet?: boolean;
  formes?: readonly string[];
}): Construction & { readonly indice: (texte: string) => boolean };
export const FORMULE_DE_CHEBYSHEV: Construction;
export const ECHAPPEUR_DE_LITTERAL: Construction;
export const COUVERTURE_DE_SPEC: Construction;
export const IDENTITE_D_INSTANCE: Construction;
export const CONSTRUCTION_DE_PROGRAMME: Construction;
export const ECRITURE_DE_STOCK_JSON: Construction;
export const SONDE_D_EXISTENCE: Construction;
export const PREDICAT_D_OBJET: Construction;
export const LECTURE_AU_CHEMIN: Construction;
export const CONSTRUCTION_DE_TABLE_TOTALE: Construction;
export const ECRITURE_DU_SIGNE: Construction;
export function constructionDeFragment(p: {
  nom: string;
  natures: readonly string[];
  designation: readonly string[];
  designationLiee?: readonly string[];
  constructeurs: Readonly<Record<string, readonly string[]>>;
}): Construction & { readonly indice: (texte: string) => boolean };
export function lectureBruteDeCollection(p: {
  nom: string;
  liaisons: readonly { readonly module: string; readonly exporte: string }[];
  json: string;
  seam: { readonly module: string; readonly fonctions: readonly string[] };
  dataset: string;
}): Construction & { readonly indice: (texte: string) => boolean };
export function appelReserve(p: {
  nom: string;
  fonctions: Readonly<Record<string, readonly string[]>>;
}): Construction & { readonly indice: (texte: string) => boolean };
export function comparaisonDAppel(p: {
  nom: string;
  fonctions: Readonly<Record<string, readonly string[]>>;
}): Construction & { readonly indice: (texte: string) => boolean };
export function scanConstructionsReservees(fichier: FichierLu, constructions: readonly ConstructionGardee[], sourceFile?: ts.SourceFile, checker?: Checker): Trouvaille[];
export function constructionsReserveesDuCorpus(
  corpus: readonly FichierLu[],
  constructions: Parameters<typeof scanConstructionsReservees>[1],
): readonly ({ rel: string } & Trouvaille)[];
