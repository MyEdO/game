import type { Echeance, EntreeDeSite, Site } from './stock.mjs';
import type { RegenerationDeStock } from './stockDeSites.mjs';
import type { LecteurDesFolios } from '../../source/lieux.mjs';

export interface BlindRef extends Site {
  row: number;
  abbr: string;
  nn: string;
  lo: number;
  hi: number;
}

/** Un site cité, collecté sans lire le Source : sa réf, le livre extrait qu'elle cite (`book`, id du registre) et son
 *  contexte porteur. */
export interface SiteCite extends BlindRef {
  book: string;
  contexte: string;
}

/** Le lecteur de lignes d'un chapitre cité (`<ABRÉV>`, `NN`) : ses lignes, ou `null` s'il est introuvable. */
export type LignesDe = (abbr: string, nn: string) => string[] | null;

export const WINDOW: number;
export const MIN_WORD_LEN: number;
export const STEM_LEN: number;
export const SELF_FILES: string[];
export const STOCK_NOM: string;
export const STOCK_PATH: URL;

export function chapterFile(abbr: string, nn: string, range?: { from: string; to?: string }):
  { path: string; file: string; dir: string; text?: string; lo?: number; hi?: number } | null;
export function readText(path: string): string;
export function alternationDuRegistre(): string;
export const REGISTRE_LIVRES: { id: string; abbr?: string; dir?: string; language?: string }[];
type LivreDuRegistre = (typeof REGISTRE_LIVRES)[number];
export { estLivreExtrait } from '../../../src/data/schemas/source/livre-extrait.ts';
export function livreExtraitDe(id: string, registre?: LivreDuRegistre[]): (LivreDuRegistre & { abbr: string; dir: string }) | null;
export function sigleDe(id: string, registre?: LivreDuRegistre[]): string | null;

export function significantWords(text: string, minLen?: number): Set<string>;
export function sharesSignificantWord(a: string, b: string, minLen?: number): boolean;
export function windowText(lines: string[], lo: number, hi: number, w?: number): string;
export function isBlindRef(
  chapterLines: string[], lo: number, hi: number, contextText: string, w?: number, minLen?: number,
): boolean;
export function refsInLine(ln: string): Generator<{ abbr: string; nn: string; lo: number; hi: number; ref: string }>;
export function isExcludedSrc(rel: string): boolean;
export function sitesCites(racines?: string | readonly string[]): SiteCite[];
export function aveuglesParmi(sites: readonly SiteCite[], lignesDe: LignesDe): BlindRef[];
export function scanBlindRefs(racines?: string | readonly string[], lecteur?: LecteurDesFolios): BlindRef[];
export function sitesAveugles(blind: BlindRef[]): Site[];
export function ecartDesRefsAveugles(
  blind: BlindRef[], stock: (EntreeDeSite & Partial<Echeance>)[],
): { neuves: string[]; perimees: string[] };
export { ecartDuVolet } from './stock.mjs';
export function lireEntreesDeSite(path: URL | string): (EntreeDeSite & Partial<Echeance>)[];
export function regenerations(blind?: BlindRef[]): RegenerationDeStock[];
