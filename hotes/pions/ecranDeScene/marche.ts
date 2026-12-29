/** La marche du groupe à l'écran, et la vue avec elle. */
import { PIED_DU_PION } from '../plateau';
import { viser } from './cadrage';
import type { Pas, SceneMontee } from './scene';

/** La marche du groupe à l'écran : ce que dure une case, une marche au plus court et au plus long, et ce que la vue met à
 *  rejoindre le meneur (ms). */
const MARCHE = { parCase: 165, auMoins: 260, auPlus: 2600, suivi: 190 };

export interface Marcheur { el: HTMLElement; pas: Pas[] }

/** Où en est la marche `pas` à la part `f` de sa durée : le point, et le rang du pas qui se fait. */
function pointDeLaMarche(pas: readonly Pas[], f: number): { ou: Pas; k: number } {
  const k = Math.min(pas.length - 2, Math.floor(f * (pas.length - 1))), part = f * (pas.length - 1) - k;
  const [a, b] = [pas[k], pas[k + 1]];
  return { ou: [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, part < 0.5 ? a[2] : b[2]], k };
}

/** Mène chaque marcheur le long de ses pas, le meneur en tête, la vue avec lui, puis joue `arriver`. */
export const marcher = (s: SceneMontee, marcheurs: readonly Marcheur[], attendue: boolean, arriver: () => void) => {
  const [{ pas }] = marcheurs;
  const duree = Math.min(MARCHE.auPlus, Math.max(MARCHE.auMoins, (pas.length - 1) * MARCHE.parCase));
  let image = 0, debut: number | null = null, avant = 0, k = 0;
  const poser = (f: number) => {
    for (const m of marcheurs) {
      const { ou } = pointDeLaMarche(m.pas, f);
      s.figures.set(m.el.dataset.id!, ou);
      Object.assign(m.el.style, { left: `${ou[0] - PIED_DU_PION[0]}px`, top: `${ou[1] - PIED_DU_PION[1]}px`, zIndex: String(ou[2]) });
    }
  };
  const cesser = () => {
    cancelAnimationFrame(image);
    s.champ.classList.remove('marche');
    s.sorties.classList.remove('marche');
    for (const { el } of marcheurs) el.classList.remove('marche');
    s.marche = null;
  };
  const finir = () => {
    const { puis } = s.marche!;
    poser(1);
    cesser();
    arriver();
    puis?.();
  };
  const avancer = (instant: number) => {
    debut ??= avant = instant;
    const f = (instant - debut) / duree;
    if (f >= 1) return finir();
    poser(f);
    ({ k } = pointDeLaMarche(pas, f));
    const [px, py] = s.figures.get(marcheurs[0].el.dataset.id!)!;
    const part = 1 - Math.exp((avant - instant) / MARCHE.suivi);
    s.regard = [s.regard[0] + (px - s.regard[0]) * part, s.regard[1] + (py - s.regard[1]) * part];
    avant = instant;
    viser(s);
    image = requestAnimationFrame(avancer);
  };
  for (const { el } of marcheurs) {
    el.style.transition = 'none';
    el.classList.add('marche');
  }
  s.champ.classList.add('marche');
  s.sorties.classList.add('marche');
  s.marche = { finir, attendue, puis: null, arreter: () => { cesser(); return pas.slice(k + 1); } };
  poser(0);
  image = requestAnimationFrame(avancer);
};
