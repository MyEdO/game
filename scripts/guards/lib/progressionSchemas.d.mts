import type { ChapitreParse } from '../../../src/data/schemas/source/decoupe/bloc.ts';

export interface ProgressionMark {
  /** En-tête imprimé de la colonne marquée. */
  col: string;
  characteristic: string;
}

/** Une table de schéma de progression lue au `Source/`. */
export interface SchemaDuSource {
  book: string;
  /** Folio imprimé à l'ancre de page de la table. */
  page: number | null;
  /** Chapitre au `Source/`, chemin relatif à la racine. */
  fichier: string;
  ligne: number;
  /** Titres imprimés : bannière ou légende, section, sections du même folio. */
  titres: string[];
  /** Carrières que nomment ses légendes de schéma. */
  legendes: string[];
  /** Marqueurs par niveau, vides si la table est hors de sa forme canonique. */
  lv: Record<1 | 2 | 3 | 4 | 5, ProgressionMark[]>;
  /** Défaut de forme (`defautDeSchema`), `null` pour une table canonique. */
  defaut: string | null;
}

/** Place d'une table au `Source/`. */
export interface LieuDeTable {
  book: string;
  page: number | null;
  fichier: string;
  ligne: number;
  titres: string[];
}

export interface ProgressionViolation {
  career: string;
  book: string;
  level: number;
  page: number | null;
  fichier: string;
  ligne: number;
  motif: 'affectation-divergente' | 'niveau-absent-de-la-donnee';
  /** `characteristics` du niveau dans `careerLevels.json`, trié ; `null` si le niveau manque. */
  json: string[] | null;
  /** Caractéristiques marquées au `Source/`, triées. */
  source: string[];
  marques: ProgressionMark[];
}

export interface ProgressionAmbiguity extends LieuDeTable {
  candidats: string[];
}

export interface ProgressionDoublon {
  career: string;
  /** `fichier:ligne` de chaque table qui réclame la Carrière. */
  tables: string[];
}

export interface ProgressionHorsForme extends LieuDeTable {
  defaut: string;
}

export interface ProgressionFolioGap {
  career: string;
  book: string;
  declare: number | null;
  imprime: number | null;
}

/** Un niveau d'une Carrière adaptée de `base`, et les Caractéristiques que son livre y retire et y met. */
export interface ProgressionAjustement {
  career: string;
  base: string;
  level: number;
  ote: string[];
  mis: string[];
}

/** Carrière dont la prose adressée n'est sous aucun titre qui la nomme. */
export interface ProgressionSansTitre {
  career: string;
  book: string;
  ch: string;
  /** Ligne de la section adressée. */
  ligne: number;
  /** Titres de la section adressée et de celles qui l'englobent. */
  titres: string[];
}

export interface ProgressionAudit {
  violations: ProgressionViolation[];
  ambigus: ProgressionAmbiguity[];
  doublons: ProgressionDoublon[];
  bandesHorsDonnee: LieuDeTable[];
  horsForme: ProgressionHorsForme[];
  folioEcarts: ProgressionFolioGap[];
  sansTitre: ProgressionSansTitre[];
  /** Carrières de `careers.json` qu'aucune table ne couvre, groupées par livre — l'ANGLE MORT. */
  nonCouvertes: Record<string, string[]>;
  /** Carrières sans table qui suivent celle de la Carrière qu'elles remplacent. */
  adaptees: number;
  ajustements: ProgressionAjustement[];
  /** Tables appariées à une Carrière, par livre. */
  parLivre: Record<string, number>;
  totalTables: number;
  totalCarrieres: number;
  couvertes: number;
  /** Livres extraits dont un chapitre porte une table de schéma. */
  livres: string[];
}

export function normTitle(s: string): string;
export function carriereDeLegende(titre: string): string | null;
export function schemasDuChapitre(
  chapitre: ChapitreParse,
  lieu: { book: string; fichier: string },
): SchemaDuSource[];
export function schemasDuSource(
  lecteur?: Parameters<typeof import('../../source/lieux.mjs').chapitresDuLecteur>[1],
): { livres: string[]; schemas: SchemaDuSource[] };
export function auditProgressionSchemas(sources?: {
  schemas?: SchemaDuSource[];
  careers?: unknown;
  careerLevels?: unknown;
  lecteur?: Parameters<typeof import('../../source/lieux.mjs').chapitresDuLecteur>[1];
}): ProgressionAudit;
export function formatViolation(v: ProgressionViolation): string;
