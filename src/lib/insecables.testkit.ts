/** Ce qu’un test lit d’un texte posé à la page, que le kit rend insécable (`poserLesInsecables`, `hotes/kit/textes.ts`). */

/** `texte`, ses espaces insécables lues en espaces. */
export const sansInsecables = (texte: string): string => texte.replace(/\u00a0|&nbsp;/g, ' ');
/** Le texte montré par `el`, ses espaces insécables lues en espaces. */
export const texteDe = (el: Element | null | undefined): string | undefined => el?.textContent === undefined ? undefined : sansInsecables(el.textContent ?? '');
