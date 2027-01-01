/** Variantes de modèle activées par la saison ou les améliorations montées. */
const GENRES_SELON = ['avec', 'sans'] as const;
export const NOEUD_SELON = new RegExp(`^(${GENRES_SELON.join('|')})-(.+)$`);
export const noeudSelon = (genre: (typeof GENRES_SELON)[number], cle: string): string => `${genre}-${cle}`;

/** Un nœud conditionnel est masqué dans tout le modèle, pièces montées comprises. */
export function noeudsCachesSelon(manifestes: readonly unknown[], actives: readonly string[]): string[] {
  const cles = new Set(manifestes.flatMap((m) => Object.keys((m as { selon?: object }).selon ?? {})));
  return [...cles].map((cle) => noeudSelon(actives.includes(cle) ? 'sans' : 'avec', cle));
}

/** Teintes de la saison active, par emplacement de palette. */
export function paletteSelon(manifeste: unknown, saison: string | null): Record<string, string> {
  if (saison === null) return {};
  const { selon } = manifeste as { selon?: Record<string, { palette?: Record<string, string> }> };
  return { ...selon?.[saison]?.palette };
}

/** Clé du catalogue pour un assemblage de bestiaire propre à une fiche du corps. */
export const modeleDuProfil = (corps: string, profil: string, tetes?: number): string =>
  `${corps}--profil--${profil}${tetes === undefined ? '' : `--tetes-${tetes}`}`;
