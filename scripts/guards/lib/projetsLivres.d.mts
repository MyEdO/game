export const PROJETS_LIVRES: { readonly dossier: string; readonly suffixe: string; readonly recursif: boolean };
export const COMPOSITIONS_DES_PROJETS: typeof PROJETS_LIVRES;
export function estManuscrit(rel: string, racine?: string): boolean;
export function dossierDesProjetsLivres(racine?: string): string;
export function listerProjetsLivres(racine?: string): string[];
export function cheminsDesProjetsLivres(racine?: string): string[];
export function lireLeLivre(paquet: string): Readonly<Record<string, readonly unknown[]>>;
