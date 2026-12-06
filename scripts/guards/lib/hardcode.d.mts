export interface Finding {
  line: number;
  detail: string;
}

export const PORTEE_HARDCODE: readonly string[];
export function stripComments(src: string): string;
export const TRAIT_TALENT_RX: RegExp;
export const NAME_CALL_RX: RegExp;
export function nameCallHasLiteralArg(line: string): boolean;
export const PER_ETAT_RX: RegExp;
export const EXCLUDE_RX: RegExp;
export const MACHINERY_RX: RegExp;
export function scanHardcode(relPath: string, contenu: string): Finding[];
export function countHardcode(relPath: string, contenu: string): number;
