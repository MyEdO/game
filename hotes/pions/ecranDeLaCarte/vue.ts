/** La vue sur la carte du monde : son dessin au cran, son glisser et son zoom. */
import { piedsDesPions, pointDeLaCompagnie, resteDuTrajet } from '../../../src/hote/projection';
import { ajusterLaScene } from '../../kit/ecran';
import { reposerLesRondsDuZoom } from '../../kit/kit';
import { bornerLaVue, dessinerLaCarte, dessinerLeSol, viewBoxDeLaVue, type VueDeLaCarte } from '../carte';
import { dessinerLesCompagnies } from '../compagnies';
import { compagnieChoisie, filtrer, zoom } from './hud';
import type { CarteOuverte } from './modele';
import { apercuDeLaCompagnie, apercuDuLieu, boite } from './panneaux';

/** La durée d'un glissement de la vue, et celle du pas d'un pion au tour, en millisecondes. */
const GLISSEMENT = 260;
const PAS_DES_PIONS = 900;

const svg = (s: CarteOuverte) => s.fond.querySelector<SVGSVGElement>('svg.carte-du-monde')!;

/** Les deux `<svg>` de la carte, le sol puis les lieux, qui montrent la même `viewBox`, et le plan qui les porte, que
 *  le glisser transforme d'un bloc. */
const couches = (s: CarteOuverte) => s.fond.querySelectorAll<SVGSVGElement>('.plan-de-la-carte > svg');

const plan = (s: CarteOuverte) => s.fond.querySelector<HTMLElement>('.plan-de-la-carte')!;

/** L'échelle des noms : celle qui donne à une ligne sous un nom le corps que la boîte du plan lui tient
 *  (`Plan.ecran.corps`), aux pixels que le fond donne à une unité du cadre (`xMidYMid slice`, le corps de la ligne
 *  divisé par le zoom du cran comme la fenêtre) ; jamais au-delà de 1, le nom gardant alors sa place dans la carte. */
export const echelleDuFond = (s: CarteOuverte) => {
  const { ecran: b, emprise: e, cadre, corps } = s.m.monde;
  const [W, H] = [s.fond.clientWidth, s.fond.clientHeight];
  if (!W || !H) return 1;
  return Math.min(1, b.corps / (corps * cadre.w * Math.max(W / (e.largeur * cadre.w), H / (e.hauteur * cadre.h))));
};

const calque = (s: CarteOuverte) => dessinerLesCompagnies(s.m.monde, s.vue.niveau, s.echelle, {
  apercu: (c) => apercuDeLaCompagnie(s.m.monde, c), choisie: compagnieChoisie(s), emblemes: s.m.motifs.emblemes,
  rencontres: s.m.rencontres,
});

/** Redessine les lieux au cran de la vue, sous la `viewBox` de la carte ; `avecLeSol` : le sol aussi, s'il a changé
 *  (le modèle relu). */
export const poserLaCarte = (s: CarteOuverte, avecLeSol = false) => {
  const ancienne = s.fond.querySelector('svg.carte-du-monde');
  const viewBox = ancienne?.getAttribute('viewBox') ?? viewBoxDeLaVue(s.m.monde, s.vue);
  const neuf = avecLeSol ? dessinerLeSol(s.m.monde, s.m.motifs) : s.sol;
  s.echelle = echelleDuFond(s);
  const auCran = dessinerLaCarte(s.m.monde, s.m.motifs, s.vue, { apercuDuLieu: (l) => apercuDuLieu(s.m.monde, l), calque: calque(s), echelle: s.echelle, choisi: s.choix && 'lieu' in s.choix ? s.choix.lieu : null });
  if (neuf !== s.sol || !ancienne) s.fond.innerHTML = `<div class="plan-de-la-carte">${neuf}${auCran}</div>`;
  else if (auCran !== s.lieux) ancienne.outerHTML = auCran;
  [s.sol, s.lieux] = [neuf, auCran];
  for (const c of couches(s)) c.setAttribute('viewBox', viewBox);
  poserLeSuivi(s);
};

/** Le cadre de vue de la mini-carte, à la vue. */
const poserLeCadreDeVue = (s: CarteOuverte) => {
  const [x, y, l, h] = boite(viewBoxDeLaVue(s.m.monde, s.vue));
  const r = s.hud.querySelector('.cadre-de-vue');
  if (r) for (const [a, v] of [['x', x], ['y', y], ['width', l], ['height', h]] as const) r.setAttribute(a, String(v));
};

/** L'échelle (pixels par unité du cadre) et le décalage, en pixels, de la `viewBox` `b` dans le fond, qu'elle couvre
 *  (`xMidYMid slice`). */
export const ecranDe = (s: CarteOuverte, b: number[]) => {
  const [W, H] = [s.fond.clientWidth, s.fond.clientHeight];
  const e = Math.max(W / b[2], H / b[3]);
  return { e, dx: (W - b[2] * e) / 2, dy: (H - b[3] * e) / 2 };
};

/** La `viewBox` posée sur la carte. */
export const boiteDeLaCarte = (s: CarteOuverte) => boite(svg(s).getAttribute('viewBox')!);

/** La hauteur où la carte montre la compagnie suivie (`--pied-suivi`, `fenetresDeScene.css`) : une fenêtre ouverte en bas ne la pousse pas
 *  hors de l'écran. */
const poserLeSuivi = (s: CarteOuverte) => {
  const suivie = s.m.monde.compagnies.find((c) => c.id === s.suivie);
  if (!suivie || !s.fond.clientHeight) return s.fond.style.removeProperty('--pied-suivi');
  const b = boiteDeLaCarte(s), { e, dy } = ecranDe(s, b);
  return s.fond.style.setProperty('--pied-suivi', `${Math.round(dy + (pointDeLaCompagnie(s.m.monde, suivie).y * s.m.monde.cadre.h - b[1]) * e)}px`);
};

/** La transformation CSS qui montre la `viewBox` `a` avec le dessin de la `viewBox` `b` : le compositeur seul la
 *  joue, sans redessiner la carte. */
const transformation = (s: CarteOuverte, a: number[], b: number[]) => {
  const [A, B] = [ecranDe(s, a), ecranDe(s, b)];
  const k = A.e / B.e;
  return `translate(${A.dx - k * B.dx + A.e * (b[0] - a[0])}px, ${A.dy - k * B.dy + A.e * (b[1] - a[1])}px) scale(${k})`;
};

/** Transforme le plan de la carte par `t`, en `transition`. */
const transformer = (s: CarteOuverte, t: string, transition = 'none') => {
  const p = plan(s);
  p.style.transition = transition;
  p.style.transform = t;
};

/** Montre la vue `v` sans redessiner la carte (au glisser) : la carte garde sa `viewBox`, transformée. */
export const montrer = (s: CarteOuverte, v: VueDeLaCarte) => {
  s.vue = bornerLaVue(s.m.monde, v);
  transformer(s, transformation(s, boite(viewBoxDeLaVue(s.m.monde, s.vue)), boiteDeLaCarte(s)));
  poserLeCadreDeVue(s);
};

/** Pose la `viewBox` de la vue, sans transformation. */
export const fixer = (s: CarteOuverte) => {
  const v = viewBoxDeLaVue(s.m.monde, s.vue);
  for (const c of couches(s)) c.setAttribute('viewBox', v);
  poserLeSuivi(s);
  transformer(s, '');
};

/** Pose la `viewBox` de la vue et glisse de la fenêtre `de` à elle, en `GLISSEMENT` ms, par une transformation que le
 *  compositeur joue ; sans mouvement quand l'écran le refuse. */
const glisser = (s: CarteOuverte, de: number[]) => {
  fixer(s);
  if (!s.fond.clientWidth || matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  transformer(s, transformation(s, de, boiteDeLaCarte(s)));
  void plan(s).getBoundingClientRect();
  transformer(s, '', `transform ${GLISSEMENT}ms cubic-bezier(.2, .7, .3, 1)`);
};

/** Passe au cran voisin `pas`, en gardant fixe le point `p` du plan : la carte se redessine au nouveau cran, et glisse
 *  de l'ancienne fenêtre à la nouvelle. */
export const zoomer = (s: CarteOuverte, pas: number, p = s.vue.centre) => {
  const niveau = Math.max(0, Math.min(s.m.monde.niveaux.length - 1, s.vue.niveau + pas));
  if (niveau === s.vue.niveau) return;
  const de = boite(viewBoxDeLaVue(s.m.monde, s.vue));
  const r = s.m.monde.niveaux[s.vue.niveau] / s.m.monde.niveaux[niveau];
  s.vue = bornerLaVue(s.m.monde, { niveau, centre: { x: p.x + (s.vue.centre.x - p.x) * r, y: p.y + (s.vue.centre.y - p.y) * r } });
  poserLaCarte(s);
  glisser(s, de);
  reposerLesRondsDuZoom(s.hud.querySelector('.ronds-du-zoom')!, zoom(s));
  filtrer(s);
  ajusterLaScene(720);
  poserLeCadreDeVue(s);
};

/** Rapproche la vue de la compagnie en marche `id`, au cran le plus proche où ce qui lui reste de route tient autour d'elle. */
export const rapprocherDeLaMarche = (s: CarteOuverte, id: string) => {
  const { monde } = s.m, compagnie = monde.compagnies.find((c) => c.id === id)!, centre = pointDeLaCompagnie(monde, compagnie);
  const loin = (axe: 'x' | 'y') => Math.max(0, ...resteDuTrajet(monde, compagnie).map((p) => Math.abs(p[axe] - centre[axe])));
  const tient = (z: number) => loin('x') <= monde.emprise.largeur / z / 3 && loin('y') <= monde.emprise.hauteur / z / 3;
  s.vue = bornerLaVue(monde, { niveau: Math.max(0, monde.niveaux.map(tient).lastIndexOf(true)), centre });
};

/** Centre la vue sur le point `p` du plan, glissée. */
export const centrer = (s: CarteOuverte, p: { x: number; y: number }) => {
  const de = boite(viewBoxDeLaVue(s.m.monde, s.vue));
  s.vue = bornerLaVue(s.m.monde, { ...s.vue, centre: p });
  glisser(s, de);
  poserLeCadreDeVue(s);
};

/** Le point du plan, en fractions, sous le pointeur `(x, y)` de l'écran : dans la mini-carte, ou dans la carte, à sa
 *  `viewBox`. */
export const sousLaMiniCarte = (s: CarteOuverte, x: number, y: number) => {
  const p = new DOMPoint(x, y).matrixTransform(s.hud.querySelector<SVGSVGElement>('svg.mini-carte-du-monde')!.getScreenCTM()!.inverse());
  return { x: p.x / s.m.monde.cadre.w, y: p.y / s.m.monde.cadre.h };
};

export const sousLePointeur = (s: CarteOuverte, x: number, y: number) => {
  const b = boiteDeLaCarte(s);
  const { e, dx, dy } = ecranDe(s, b);
  const r = s.fond.getBoundingClientRect();
  return { x: (b[0] + (x - r.left - dx) / e) / s.m.monde.cadre.w, y: (b[1] + (y - r.top - dy) / e) / s.m.monde.cadre.h };
};

export const montrerALImage = (s: CarteOuverte, v: VueDeLaCarte) => {
  if (!s.aMontrer) requestAnimationFrame(() => { if (s.aMontrer) montrer(s, s.aMontrer); s.aMontrer = null; });
  s.aMontrer = v;
};

/** Glisse chaque pion de son pied `avant` (au repère du cadre) à sa place. */
export const fairePasserLesPions = (s: CarteOuverte, avant: ReadonlyMap<string, { x: number; y: number }>) => {
  const apres = piedsDesPions(s.m.monde, s.vue.niveau, s.echelle);
  if (matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  for (const g of svg(s).querySelectorAll<SVGGElement>('.pion-de-compagnie')) {
    const a = avant.get(g.dataset.compagnie!);
    const b = apres.get(g.dataset.compagnie!)!;
    if (!a || (a.x === b.x && a.y === b.y)) continue;
    g.style.transition = 'none';
    g.style.transform = `translate(${a.x}px, ${a.y}px)`;
    void g.getBoundingClientRect();
    g.style.transition = `transform ${PAS_DES_PIONS}ms ease-in-out`;
    g.style.transform = `translate(${b.x}px, ${b.y}px)`;
    g.addEventListener('transitionend', () => { g.style.transition = ''; g.style.transform = ''; }, { once: true });
  }
};
