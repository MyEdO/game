/**
 * Les gestes du pointeur sur une surface qu'on glisse et qu'on rapproche (MyEdO/game#5858, #6549, #6789) : un appui d'un
 * bouton qui glisse, au-delà de `SEUIL_DU_GLISSER` pixels, glisse la surface, et le clic qui le clôt ne passe pas ; la
 * molette, cumulée en crans de `CRAN_DE_LA_MOLETTE`, la rapproche ou l'éloigne autour du pointeur, comme deux doigts qui
 * s'écartent ou se resserrent. Le zoom à crans d'un
 * champ qui défile (`zoomDuChamp`) garde sous le pointeur le point qu'il désigne. L'écran de la carte du monde
 * (`hotes/pions/ecranDeLaCarte.ts`) écoute les gestes ; celui du combat (`hotes/pions/ecranDeCombat.ts`) les écoute et
 * zoome son champ.
 */
import { reposerLesRondsDuZoom, rondsDuZoom } from './kit';

/** Le déplacement du pointeur, en pixels, au-delà duquel un appui glisse au lieu de cliquer. */
const SEUIL_DU_GLISSER = 5;
/** Ce que la molette doit cumuler pour changer de cran. */
const CRAN_DE_LA_MOLETTE = 60;
/** Ce que l'écart de deux doigts doit gagner, en proportion, pour changer de cran. */
const CRAN_DES_DOIGTS = 1.18;
/** Le rapport d'un cran du zoom. */
const RAPPORT_D_UN_CRAN = 1.25;

/** Écoute sur `el` les gestes du pointeur : `glisser(dx, dy)` à chaque déplacement d'un appui devenu glisser, les pixels
 *  parcourus depuis le précédent ; `zoomer(pas, point)` à chaque cran de molette ou des deux doigts, 1 pour rapprocher, -1 pour éloigner,
 *  autour du point `point` de l'écran. Seul un appui d'un des `boutons` (`PointerEvent.button`) glisse, tout bouton
 *  sans eux. `el` porte la classe `a-glisser` (`kit.css`), qui tient son curseur au repos de `--repos`. Tant qu'il glisse,
 *  `el` tient le pointeur et porte la classe `glisse` ; le clic qui clôt un glisser s'arrête à `el`. */
export function reconnaitreLesGestes(el: HTMLElement, { glisser, zoomer, boutons }: {
  glisser: (dx: number, dy: number) => void;
  zoomer: (pas: 1 | -1, point: { x: number; y: number }) => void;
  boutons?: readonly number[];
}): void {
  el.classList.add('a-glisser');
  let appui: { id: number; x: number; y: number; glisse: boolean } | null = null;
  let molette = 0;
  let retenirLeClic = false;
  const doigts = new Map<number, { x: number; y: number }>();
  let ecart = 0;
  const entreLesDoigts = () => {
    const [a, b] = [...doigts.values()];
    return { ecart: Math.hypot(a.x - b.x, a.y - b.y), milieu: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  };
  el.addEventListener('pointerdown', (e) => {
    retenirLeClic = false;
    if (e.pointerType === 'touch') doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (doigts.size >= 2) {
      ({ ecart } = entreLesDoigts());
      for (const id of doigts.keys()) el.setPointerCapture(id);
      if (appui) appui.glisse = true;
      return;
    }
    if (boutons && !boutons.includes(e.button)) {
      appui = null;
      return;
    }
    appui = { id: e.pointerId, x: e.clientX, y: e.clientY, glisse: false };
  });
  el.addEventListener('pointermove', (e) => {
    if (doigts.has(e.pointerId)) doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (doigts.size >= 2) {
      const { ecart: neuf, milieu } = entreLesDoigts();
      const pas = neuf > ecart * CRAN_DES_DOIGTS ? 1 : neuf * CRAN_DES_DOIGTS < ecart ? -1 : 0;
      if (!pas) return;
      ecart = neuf;
      return zoomer(pas, milieu);
    }
    if (!appui || appui.id !== e.pointerId) return;
    if (!appui.glisse && Math.hypot(e.clientX - appui.x, e.clientY - appui.y) < SEUIL_DU_GLISSER) return;
    if (!appui.glisse) {
      el.setPointerCapture(e.pointerId);
      el.classList.add('glisse');
      appui.glisse = true;
    }
    glisser(e.clientX - appui.x, e.clientY - appui.y);
    appui.x = e.clientX;
    appui.y = e.clientY;
  });
  const lacher = (e: PointerEvent) => {
    const pince = doigts.size >= 2;
    doigts.delete(e.pointerId);
    if (pince) {
      // Le doigt qui reste reprend le glisser d'où il est.
      const [[id, ou]] = doigts;
      appui = { id, ...ou, glisse: true };
      return;
    }
    if (!appui || appui.id !== e.pointerId) return;
    el.classList.remove('glisse');
    retenirLeClic = appui.glisse && e.type === 'pointerup';
    appui = null;
    if (retenirLeClic) setTimeout(() => { retenirLeClic = false; });
  };
  el.addEventListener('pointerup', lacher);
  el.addEventListener('pointercancel', lacher);
  el.addEventListener('click', (e) => {
    if (retenirLeClic || appui?.glisse) e.stopPropagation();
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

/** Le zoom à crans du champ `champ`, qui défile autour de son seul enfant, le cadre que `poser(k)` pose à l'échelle `k`.
 *  `cadrer(ouverture)` pose l'échelle d'ouverture fois le cran du joueur, entre les `bornes` (`loin` et `pres`), et le
 *  cran se rabat sur la borne atteinte. `zoomer(pas, point)` rapproche (`pas` 1) ou éloigne (-1) le cadre de
 *  `RAPPORT_D_UN_CRAN`, le point du cadre sous le point `point` de l'écran gardé sous lui ; sans point, celui du milieu
 *  du champ. Chaque pose remplace la pile des ronds du zoom sous le parent du champ (`.ronds-du-zoom`, retrouvée à chaque pose)
 *  par les ronds aux dessins `ronds`, chacun fermé à sa borne, à l'arrondi du cran près. */
export function zoomDuChamp(champ: HTMLElement, { bornes, poser, ronds }: {
  bornes: { readonly loin: number; readonly pres: number };
  poser: (k: number) => void;
  ronds: Parameters<typeof rondsDuZoom>[0];
}) {
  let cran = 1;
  let ouverture = 1;
  let k = 1;
  const borner = (v: number) => Math.min(bornes.pres, Math.max(bornes.loin, v));
  const cadrer = (o: number) => {
    ouverture = o;
    k = borner(o * cran);
    cran = k / o;
    poser(k);
    reposerLesRondsDuZoom(champ.parentElement!.querySelector('.ronds-du-zoom')!, rondsDuZoom(ronds, { rapprocher: k < bornes.pres * (1 - 1e-9), eloigner: k > bornes.loin * (1 + 1e-9) }));
    return k;
  };
  const zoomer = (pas: number, point?: { x: number; y: number }) => {
    const cadre = champ.firstElementChild!;
    const r = champ.getBoundingClientRect();
    const p = point ?? { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const avant = cadre.getBoundingClientRect();
    const k0 = k;
    cran *= borner(k * RAPPORT_D_UN_CRAN ** pas) / k;
    cadrer(ouverture);
    const apres = cadre.getBoundingClientRect();
    champ.scrollLeft += apres.left + ((p.x - avant.left) * k) / k0 - p.x;
    champ.scrollTop += apres.top + ((p.y - avant.top) * k) / k0 - p.y;
  };
  return { cadrer, zoomer };
}
