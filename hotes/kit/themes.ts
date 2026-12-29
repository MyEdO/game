/**
 * LES THÈMES DU KIT (MyEdO/game#7507) : la matière de toutes ses primitives, au choix du joueur. `bois`, le bois et le
 * parchemin des jeux, est celle des feuilles du kit. Les autres sont les palettes de la matière unie (`themes/uni.css`) et de la
 * grande scène (`piecesDeScene.css`), nommées à la racine du document (`data-theme-du-kit`), dont les mises en page
 * (`data-theme`) ne savent rien : `clair` et `sombre`, sans époque ; `empire`, le chêne, la cire rouge et le laiton du Vieux
 * Monde ; `lustrie`, la nuit du large et la voile rouge ; `malepierre`, l'aubergine, l'os et le laiton que veine la malepierre.
 */
export const THEMES_DU_KIT = { clair: 'Clair', sombre: 'Sombre', empire: 'Vieux Monde', lustrie: 'Lustrie', malepierre: 'Malepierre', bois: 'Bois' } as const;
export type ThemeDuKit = keyof typeof THEMES_DU_KIT;

export function poserLeTheme(theme: ThemeDuKit): void {
  if (theme === 'bois') delete document.documentElement.dataset.themeDuKit;
  else document.documentElement.dataset.themeDuKit = theme;
}
/** Le thème posé. */
export const themePose = (): ThemeDuKit => (document.documentElement.dataset.themeDuKit as ThemeDuKit | undefined) ?? 'bois';
