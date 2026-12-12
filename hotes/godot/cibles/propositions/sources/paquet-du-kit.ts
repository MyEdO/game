// L'entrée du paquet du kit commun (`hotes/kit`) que `rendu.html` charge avant `gestes.js`, publié sous
// `globalThis.Kit` (`construireLePaquetDuKit`, `scripts/web/construire-une-page.mjs`), et le catalogue d'icônes dont les
// maquettes tirent leurs pictogrammes (`ICON_DEFS`). #5236
export * from '../../../../kit/bustes';
export { CADRES, PLACES, fenetreDuBas, issueAuxPlaces, rondDeFin } from '../../../../kit/ecran';
export * from '../../../../kit/figures';
export { monterLeGabarit } from '../../../../kit/gabarits';
export * from '../../../../kit/kit';
export * from '../../../../kit/listes';
export * from '../../../../kit/marques';
export * from '../../../../kit/pages';
export * from '../../../../kit/planche';
export * from '../../../../kit/saisies';
export * from '../../../../kit/survols';
export * from '../../../../kit/textes';
export { planDeVille } from '../../../../kit/ville';
export { ICON_DEFS } from '../../../../../src/noyau';
export { avecSigne } from '../../../../../src/lib/avecSigne';
