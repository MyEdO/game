import type { LecteurDesFolios } from '../../source/lieux.mjs';

export interface LineCitation {
  abbr: string;
  chapter: number;
  line: number;
}

export interface CitedEntry {
  file: string;
  id: string;
  book: string;
  page: number;
  cite: string;
}

export interface AlignViolation {
  key: string;
  file: string;
  id: string;
  cite: string;
  page: number;
  folio: number | string;
}

export type FolioReason = 'ok' | 'span-a-trou' | 'queue-trouee' | 'sans-ancre' | 'chapitre-absent';

export interface IgnoredEntry {
  key: string;
  file: string;
  id: string;
  cite: string;
  page: number;
  reason: FolioReason | 'hors-forme';
}

/** Une entrée d'un livre extrait dont rien ne prouve la page. */
export interface UnprovenEntry {
  key: string;
  book: string;
  page: number;
}

export interface AlignReport {
  scanned: number;
  violations: AlignViolation[];
  ignored: IgnoredEntry[];
}

export const SIGLE_DE_CITATION: string;
export function citationsALaLigne(texte: unknown): (LineCitation & { index: number })[];
export function parseLineCitation(cite: unknown): LineCitation | null;
export function refsALaLigne(note: unknown): string[];
export function folioAnchors(lines: string[]): number[];
export function anchorsAt(lines: string[]): { folio: number; line: number; pdf?: number }[];
export function plageALaLigne(lines: string[], plage: { page: number; pageFin: number }, line: number): { page: number; pageFin: number };
export function folioGoverningWhy(
  chapterLines: (ch: number) => string[] | null,
  chapter: number,
  line: number,
): { folio: number | null; reason: FolioReason; plage?: { page: number; pageFin: number } };
export function folioGoverning(
  chapterLines: (ch: number) => string[] | null,
  chapter: number,
  line: number,
): number | null;
export function citedEntries(data: unknown, file: string): CitedEntry[];
export function recopierLesFolios(
  data: unknown,
  file: string,
  folioDe: (entree: Omit<CitedEntry, 'cite'> & { cite: string | null }) => number | undefined,
): number;
export function citeSonLivre(texte: unknown, abbr: string): boolean;
export function entreesSansPreuve(
  data: unknown,
  file: string,
  abbrOf: (bookId: string) => string | null | undefined,
): UnprovenEntry[];
export function auditAlignment(
  entries: CitedEntry[],
  abbrOf: (bookId: string) => string | undefined,
  chapterLines: (abbr: string, ch: number) => string[] | null,
): AlignReport;
export function makeChapterReader(
  books: { id: string; abbr: string; dir?: string }[],
  lecteur?: LecteurDesFolios,
): (abbr: string, ch: number) => string[] | null;
export function auditDataDir(dataDir: string, lecteur?: LecteurDesFolios): AlignReport & { sansPreuve: UnprovenEntry[] };
