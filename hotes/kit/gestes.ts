/**
 * Les gestes du pointeur sur une surface qu'on glisse et qu'on rapproche (MyEdO/game#5858, #6549) : un appui qui va
 * au-delà de `SEUIL_DU_GLISSER` pixels glisse la surface, et le clic qui le clôt ne passe pas ; la molette, cumulée en
 * crans de `CRAN_DE_LA_MOLETTE`, la rapproche ou l'éloigne autour du pointeur. L'écran de la carte du monde
 * (`hotes/pions/ecranDeLaCarte.ts`) et celui du combat (`hotes/pions/ecranDeCombat.ts`) les écoutent.
 */

/** Le déplacement du pointeur, en pixels, au-delà duquel un appui glisse au lieu de cliquer. */
const SEUIL_DU_GLISSER = 5;
/** Ce que la molette doit cumuler pour changer de cran. */
const CRAN_DE_LA_MOLETTE = 60;

/** Écoute sur `el` les gestes du pointeur : `glisser(dx, dy)` à chaque déplacement d'un appui devenu glisser, les pixels
 *  parcourus depuis le précédent ; `zoomer(pas, point)` à chaque cran de molette, 1 pour rapprocher, -1 pour éloigner,
 *  autour du point `point` de l'écran. Tant qu'il glisse, `el` tient le pointeur et porte la classe `glisse` ; le clic
 *  qui clôt un glisser s'arrête à `el`. */
export function reconnaitreLesGestes(el: HTMLElement, { glisser, zoomer }: {
  glisser: (dx: number, dy: number) => void;
  zoomer: (pas: 1 | -1, point: { x: number; y: number }) => void;
}): void {
  let appui: { x: number; y: number; glisse: boolean } | null = null;
  let molette = 0;
  el.addEventListener('pointerdown', (e) => {
    appui = { x: e.clientX, y: e.clientY, glisse: false };
  });
  el.addEventListener('pointermove', (e) => {
    if (!appui) return;
    if (!appui.glisse && Math.hypot(e.clientX - appui.x, e.clientY - appui.y) < SEUIL_DU_GLISSER) return;
    if (!appui.glisse) {
      el.setPointerCapture?.(e.pointerId);
      el.classList.add('glisse');
      appui.glisse = true;
    }
    glisser(e.clientX - appui.x, e.clientY - appui.y);
    appui.x = e.clientX;
    appui.y = e.clientY;
  });
  const lacher = () => {
    el.classList.remove('glisse');
    setTimeout(() => { appui = null; });
  };
  el.addEventListener('pointerup', lacher);
  el.addEventListener('pointercancel', lacher);
  el.addEventListener('click', (e) => {
    if (appui?.glisse) e.stopPropagation();
  }, true);
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    molette += e.deltaY;
    if (Math.abs(molette) < CRAN_DE_LA_MOLETTE) return;
    const pas = molette < 0 ? 1 : -1;
    molette = 0;
    zoomer(pas, { x: e.clientX, y: e.clientY });
  }, { passive: false });
}
