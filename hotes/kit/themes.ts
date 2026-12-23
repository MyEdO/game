/**
 * LES THÈMES DU KIT (MyEdO/game#7507) : la matière de toutes ses primitives, au choix du joueur. `bois`, le bois et le
 * parchemin des jeux, est celle des feuilles du kit ; `clair`, le papier blanc de l'atelier (`themes/clair.css`). Le thème
 * se pose à la racine du document (`data-theme-du-kit`) : les mises en page (`data-theme`) n'en savent rien.
 */
export const THEMES_DU_KIT = { clair: 'Clair', bois: 'Bois et parchemin' } as const;
export type ThemeDuKit = keyof typeof THEMES_DU_KIT;

export function poserLeTheme(theme: ThemeDuKit): void {
  document.documentElement.dataset.themeDuKit = theme;
}
/** Le thème posé. */
export const themePose = (): ThemeDuKit => (document.documentElement.dataset.themeDuKit as ThemeDuKit | undefined) ?? 'bois';
