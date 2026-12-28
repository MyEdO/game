import type { SessionProgramme } from './tsProgram.mjs';

export function ciblesDeCatalogue(root: string, session: SessionProgramme, files: string[], definitions?: readonly { file: string; schema: unknown }[]): {
  cibles: { type: string; home: string; cles: string[]; files: string[] }[];
  sorties: { file: string; raison: string }[];
};
