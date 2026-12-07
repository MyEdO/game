// Types des planches et de leurs étalons : mêmes signatures que planches.mjs.

export function deposerLesPlanches(sortie: string, planches: { nom: string; parametres: { scenario: string }; communes: unknown }[]): void;

export function etalonsSansPlanche(fichiers: string[], noms: string[]): string[];

export const VUE_DE_BASE: Readonly<{ largeur: number; hauteur: number }>;

export const MAQUETTES: string;
/** Les maquettes validées par Clément : par état rendu, date, empreinte et lien de l'accord (#6286). */
export const MAQUETTES_VALIDEES: string;
/** L'empreinte SHA-256 d'un PNG. */
export function empreinte(png: Buffer): string;
/** Les états validés dont le rendu manque ou diffère de l'empreinte validée. */
export function ecartsAuxValidees(validees: Record<string, { empreinte: string }>, empreinteDe: (nom: string) => string | undefined): string[];

export function coteACote(nom: string, capture: Buffer, maquettes: Record<string, { chemin: string; sha256: string; facteur: number; date: string }>): { image: Buffer } | { avis: string } | null;
