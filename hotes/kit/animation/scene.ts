/**
 * UNE SCÈNE JOUÉE : une cinématique ou un dialogue, en un seul dessin au fil du temps, et ses mots. Elle se peint
 * sur un `CalqueDEffets`, se met en pause, se reprend de n'importe quel instant et se passe. Sous mouvement réduit, elle
 * montre son image `fixe`. MyEdO/game#7981
 */
import { suivre, type Repere } from './temps';
import type { Point } from './trace';
import { calqueDEffets, densiteDeLEcran, mouvementReduit, type CalqueDEffets } from '../effets';

/** Ce que voit la caméra, en pixels de la page. */
export interface Cadre { largeur: number; hauteur: number }
/** Des mots montrés de l'instant `de` à l'instant `a` : un titre en grand au bas de l'image, ou, dits de quelqu'un, une plaque
 *  au-dessus de lui, au point `sur` du cadre. */
export interface Mots { de: number; a: number; texte: string; sur?: (ms: number, cadre: Cadre) => Point }
export interface Scene {
  dureeMs: number;
  /** L'instant qu'elle montre sous mouvement réduit. */
  fixe: number;
  mots: readonly Mots[];
  /** Peint tout le `cadre` à l'instant `ms`. */
  peindre(ctx: CanvasRenderingContext2D, ms: number, cadre: Cadre): void;
}

/** Les proportions de l'écran pour lesquelles une scène se compose, et la part de sa largeur que garde un écran plus étroit. */
const PROPORTIONS = 16 / 9, PART_ETROITE = 0.62;
/** Ce que la caméra montre d'une scène, en unités de la scène. */
export interface Vue { x: number; y: number; largeur: number; hauteur: number }
/** Le point (`x`, `y`) de la scène au milieu du cadre, `large` unités de large sur un écran de 16:9 ; un écran plus étroit en
 *  montre au moins `PART_ETROITE`, et plus de hauteur. */
function vueDe({ largeur, hauteur }: Cadre, [x, y, large]: readonly number[]): Vue {
  const k = Math.min(Math.max(hauteur * PROPORTIONS, largeur) / large, largeur / (large * PART_ETROITE));
  return { x: x - largeur / 2 / k, y: y - hauteur / 2 / k, largeur: largeur / k, hauteur: hauteur / k };
}
/** Pose la `camera` sur le `cadre`. Rend ce qu'elle voit. */
export function cadrer(ctx: CanvasRenderingContext2D, cadre: Cadre, camera: readonly number[]): Vue {
  const vue = vueDe(cadre, camera), k = cadre.largeur / vue.largeur;
  ctx.scale(k, k);
  ctx.translate(-vue.x, -vue.y);
  return vue;
}
/** Où le point (`x`, `y`) de la scène tombe dans le `cadre`, sous la `camera`. */
export function auCadre(cadre: Cadre, camera: readonly number[], [x, y]: Point): Point {
  const vue = vueDe(cadre, camera), k = cadre.largeur / vue.largeur;
  return [(x - vue.x) * k, (y - vue.y) * k];
}

export interface SceneJouee {
  readonly ms: number;
  readonly enPause: boolean;
  jouer(): void;
  pause(): void;
  /** Va à l'instant `ms`, sans changer si elle joue. */
  aller(ms: number): void;
  retirer(): void;
}

/** Ce qui rejoue une scène longue de `dureeMs` à la vitesse de `reperes` (1 : la sienne) : ses images et ses mots. */
export function ralentir(reperes: readonly Repere[], dureeMs: number): (scene: Scene) => Scene {
  /** L'instant de la scène à chaque centième de seconde de l'écran. */
  const instants = [0];
  while (instants[instants.length - 1] < dureeMs) { const ms = instants[instants.length - 1]; instants.push(ms + 10 * suivre(ms, reperes)[0]); }
  const deLaScene = (ms: number) => { const i = Math.min(instants.length - 1, Math.floor(ms / 10)), a = instants[i]; return Math.min(dureeMs, a + ((instants[i + 1] ?? a) - a) * (ms / 10 - i)); };
  const aLEcran = (ms: number) => { let [bas, haut] = [0, instants.length - 1]; while (haut - bas > 1) { const m = (bas + haut) >> 1; if (instants[m] <= ms) bas = m; else haut = m; } return 10 * (bas + Math.min(1, (ms - instants[bas]) / (instants[haut] - instants[bas] || 1))); };
  return ({ fixe, mots, peindre }) => ({
    dureeMs: aLEcran(dureeMs), fixe: aLEcran(fixe), peindre: (ctx, ms, cadre) => peindre(ctx, deLaScene(ms), cadre),
    mots: mots.map(({ de, a, texte, sur }) => ({ de: aLEcran(de), a: aLEcran(a), texte, ...(sur ? { sur: (ms, cadre) => sur(deLaScene(ms), cadre) } : {}) })),
  });
}

/** Joue `scene` dans `hote`, dès son début, ou quand on le lui demande si elle `attend` ; `auBout` : quand elle a fini, sur sa
 *  dernière image ; `chaqueImage` : à chaque instant montré. */
export function jouerLaScene(hote: HTMLElement, scene: Scene, { attend, auBout, chaqueImage }: { attend?: boolean; auBout?: () => void; chaqueImage?: (ms: number) => void } = {}): SceneJouee {
  hote.classList.add('scene-animee');
  hote.innerHTML = '<p class="mots" aria-live="polite"></p>';
  const mots = hote.querySelector<HTMLElement>('.mots')!;
  let calque: CalqueDEffets | undefined, oter = () => {}, ms = 0, enPause = true;
  const cadre = (): Cadre => ({ largeur: hote.clientWidth, hauteur: hote.clientHeight });
  const dire = () => {
    const dit = scene.mots.find((m) => ms >= m.de && ms < m.a);
    mots.classList.toggle('dits', !!dit);
    if (!dit) return;
    mots.classList.toggle('sur', !!dit.sur);
    if (mots.textContent !== dit.texte) mots.textContent = dit.texte;
    if (!dit.sur) { mots.removeAttribute('style'); return; }
    /** Sa plaque suit celui qu'elle nomme, sans sortir de l'image. */
    const { largeur, hauteur } = cadre(), [x, y] = dit.sur(ms, cadre()), demi = mots.offsetWidth / 2 + 8;
    mots.style.left = `${Math.max(demi, Math.min(largeur - demi, x))}px`; mots.style.top = `${Math.max(mots.offsetHeight + 16, Math.min(hauteur, y))}px`;
  };
  const peindre = (ctx: CanvasRenderingContext2D) => { scene.peindre(ctx, ms, cadre()); dire(); chaqueImage?.(ms); };
  /** Montre l'instant `ms`, joué ou arrêté. */
  const montrer = () => {
    oter();
    if (enPause) oter = calque!.poser({ dureeMs: Infinity, peindre }, true);
    else oter = calque!.poser({ dureeMs: scene.dureeMs, peindre(ctx, age) { ms = age; peindre(ctx); } }, false, {
      depuis: ms, auBout() { ms = scene.dureeMs; enPause = true; montrer(); auBout?.(); },
    });
  };
  const tailler = () => {
    const { largeur, hauteur } = cadre();
    calque?.toile.remove();
    calque = calqueDEffets(hote, { x: 0, y: 0, largeur, hauteur }, densiteDeLEcran(devicePixelRatio, largeur * hauteur));
    montrer();
  };
  const taille = new ResizeObserver(tailler);
  if (mouvementReduit()) ms = scene.fixe; else enPause = !!attend;
  taille.observe(hote);
  return {
    get ms() { return ms; },
    get enPause() { return enPause; },
    jouer() { if (ms >= scene.dureeMs) ms = 0; enPause = mouvementReduit(); montrer(); },
    pause() { enPause = true; montrer(); },
    aller(instant) { ms = Math.max(0, Math.min(scene.dureeMs, instant)); montrer(); },
    retirer() { taille.disconnect(); oter(); calque?.toile.remove(); hote.replaceChildren(); hote.classList.remove('scene-animee'); },
  };
}
