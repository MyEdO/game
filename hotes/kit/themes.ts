/**
 * LES THÈMES DU KIT (MyEdO/game#7507) : la matière de toutes ses primitives, au choix du joueur. `bois`, le bois et le
 * parchemin des jeux, est celle des feuilles du kit ; `clair`, `sombre`, `nuit`, la nuit et la voile rouge de la grande scène (`piecesDeScene.css`), et `malepierre`, l'aubergine, l'os et
 * le laiton que veine la malepierre, sont les palettes de la matière unie (`themes/uni.css`), nommées à la racine du document
 * (`data-theme-du-kit`) : les mises en page (`data-theme`) n'en savent rien.
 */
export const THEMES_DU_KIT = { clair: 'Clair', sombre: 'Sombre', nuit: 'Nuit', malepierre: 'Malepierre', bois: 'Bois' } as const;
export type ThemeDuKit = keyof typeof THEMES_DU_KIT;

export function poserLeTheme(theme: ThemeDuKit): void {
  if (theme === 'bois') delete document.documentElement.dataset.themeDuKit;
  else document.documentElement.dataset.themeDuKit = theme;
}
/** Le thème posé. */
export const themePose = (): ThemeDuKit => (document.documentElement.dataset.themeDuKit as ThemeDuKit | undefined) ?? 'bois';
