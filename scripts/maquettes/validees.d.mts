/** Les maquettes validées par Clément : par état rendu, date, empreinte et lien de l'accord (#6286). */
export const MAQUETTES_VALIDEES: string;
/** L'empreinte SHA-256 d'un PNG. */
export function empreinte(png: Buffer): string;
/** Les états validés dont le rendu manque ou diffère de l'empreinte validée. */
export function ecartsAuxValidees(validees: Record<string, { empreinte: string }>, empreinteDe: (nom: string) => string | undefined): string[];
