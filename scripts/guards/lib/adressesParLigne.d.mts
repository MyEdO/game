import type { Construction } from './sondeDeVie.mjs';

export const EXEMPTION_PAR_LIGNE: Construction;
export const COMPARATEUR_D_ANCRE_EN_LIGNE: Construction;
export function cleEnLigne(p: {
  nom: string;
  champsDeGroupe: readonly string[];
  occurrence: string;
  separateur: string;
  separateurDeRemede: string;
  fonctionsDeCle: Readonly<Record<string, readonly string[]>>;
}): Construction & { readonly indice: (texte: string) => boolean };
