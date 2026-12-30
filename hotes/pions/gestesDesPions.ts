/**
 * LES GESTES DES PIONS que le studio ne joue pas, et ce que chacun montre d'un coup : sa fente, son animation, son état, ses textes.
 * MyEdO/game#7981
 */
import type { Pas } from '../../src/hote/combat';
import type { CombattantProjete } from '../../src/hote/projection';
import { mouvementReduit } from '../kit/effets';
import type { Point } from '../kit/animation/trace';
import { tenir } from './figurants';
import type { placeDuPion } from './plateau';

/** L'élan d'une fente, à rebours du coup, avant sa détente vers le contact, et son retour en garde après lui. */
const ELAN_MS = 130, RETOUR_MS = 260;
/** La fente de `el` dans le sens `[ux, uy]` : l'élan à rebours, la détente jusqu'au plus fort de la pose au contact, à `contactMs`, le
 *  retour en garde ; aucune sous mouvement réduit. */
export function fendre(el: Element, [ux, uy]: Point, contactMs: number, vitesse: number): void {
  if (mouvementReduit()) return;
  const duree = contactMs + RETOUR_MS;
  const pose = (d: number, s: number) => `translate(${ux * d}px, ${uy * d}px) scale(${s})`;
  el.animate([
    { offset: 0, transform: 'none', easing: 'ease-out' },
    { offset: ELAN_MS / duree, transform: pose(-8, 0.97), easing: 'cubic-bezier(.6, 0, .9, .5)' },
    { offset: contactMs / duree, transform: pose(26, 1.06), easing: 'ease-out' },
    { offset: 1, transform: 'none' },
  ], { duration: duree / vitesse });
}

/** Joue une animation de pion : efface les autres, la pose, la retire à sa fin. */
export function animer(el: HTMLElement, classe: 'tire' | 'frappe' | 'esquive') {
  el.classList.remove('tire', 'frappe', 'esquive');
  void el.offsetWidth;
  el.classList.add(classe);
  el.addEventListener('animationend', () => el.classList.remove(classe), { once: true });
}

/** Un pion couché : sa figure tourne de `angle` degrés autour de son pied, vers l'arrière de son camp, puis recule de
 *  `recul` px et se lève de `levee` px (`.couche .corps`, `pions.css`). */
const GISANT = { angle: 84, recul: 28, levee: 6 };
/** La pose couchée d'une figure tournée vers `sens` (1 : vers la droite), sa transformation CSS. */
const poseGisante = (sens: number) => `translate(${-sens * GISANT.recul}px, ${-GISANT.levee}px) rotate(${sens * GISANT.angle}deg)`;
/** Le point `[x, y]` d'une figure (repère de son pied) une fois couchée vers `sens` (`poseGisante`). */
export const coucher = ([x, y]: Point, sens: number): Point => {
  const a = (sens * GISANT.angle * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a) - sens * GISANT.recul, x * Math.sin(a) + y * Math.cos(a) - GISANT.levee];
};

/** Le pion gît-il, éteint : resté dans la rencontre (pas `sorti`), il est hors de combat (`horsDAction`). */
export const gisant = (c: CombattantProjete): boolean => !c.sorti && c.horsDAction;

/** La figure du pion est-elle couchée : resté dans la rencontre (pas `sorti`), il gît ou il porte une marque qui couche
 *  son porteur (`MarqueDEtat.couche`) ? */
export const seCouche = (c: CombattantProjete, marques: Pas['marques'][string] = []): boolean => !c.sorti && (gisant(c) || marques.some((m) => m.couche));

/** Les pions de `pions` qui se tiennent devant `el` et le cachent, sauf `de`. */
export function devant(pions: HTMLElement, el: HTMLElement, de: HTMLElement | null): HTMLElement[] {
  const echelle = (q: HTMLElement) => Number(q.style.getPropertyValue('--s')) || 1, s = echelle(el), [x, y] = [Number(el.dataset.px), Number(el.dataset.py)];
  return [...pions.querySelectorAll<HTMLElement>(':scope > .pion')].filter((q) => q !== el && q !== de && Math.abs(Number(q.dataset.px) - x) < 42 * Math.max(s, echelle(q)) && Number(q.dataset.py) > y && Number(q.dataset.py) - y < 90 * s);
}

/** Pose sur `el` l'état de `c` au pas `pas` : debout, à terre ou sorti, et sa jauge de vie. */
export function poserLEtat(el: HTMLElement, c: CombattantProjete, pas: Pick<Pas, 'marques' | 'terrain'>, vitesse: number): void {
  const couche = seCouche(c, pas.marques[c.id]);
  el.classList.toggle('gisant', gisant(c));
  el.classList.toggle('couche', couche);
  el.style.setProperty('--gisant', poseGisante(c.camp === 'heros' ? 1 : -1));
  tenir(el, couche, vitesse);
  el.classList.toggle('sorti', c.sorti);
  el.classList.toggle('sans-blessures', c.pb[1] === 0 || (pas.terrain.parLeMonde.includes(c.id) && c.pb[0] === c.pb[1]));
  let jauge = el.querySelector<HTMLElement>('.pv-fig');
  if (!jauge) {
    jauge = document.createElement('span');
    jauge.className = 'pv-fig';
    jauge.append(document.createElement('i'));
    el.append(jauge);
  }
  jauge.querySelector('i')!.style.width = `${(100 * Math.max(0, c.pb[0])) / Math.max(1, c.pb[1])}%`;
}

/** Fait monter `texte` de la place `sur`, un pion ou celle qu'il aurait, par-dessus tous les pions et sous les textes qui en montent
 *  encore ; rend de quoi le retirer. */
export function flotterSur(pions: HTMLElement, sur: HTMLElement | ReturnType<typeof placeDuPion>, texte: string, genre: string, couleur: string): () => void {
  const [gauche, haut, echelle] = sur instanceof HTMLElement ? [sur.style.left, sur.style.top, sur.style.getPropertyValue('--s')] : [`${sur.gauche}px`, `${sur.haut}px`, String(sur.echelle)];
  let repere = [...pions.querySelectorAll<HTMLElement>(':scope > .repere')].find((r) => r.style.left === gauche && r.style.top === haut);
  if (!repere) {
    repere = document.createElement('div');
    repere.className = 'repere';
    if (sur instanceof HTMLElement) repere.dataset.de = sur.dataset.id;
    repere.style.left = gauche;
    repere.style.top = haut;
    repere.style.setProperty('--s', echelle);
    pions.append(repere);
  }
  const f = document.createElement('span'), pris = new Set([...repere.children].map((x) => Number((x as HTMLElement).dataset.rang)));
  let rang = 0;
  while (pris.has(rang)) rang++;
  f.className = `flottant ${genre}${/\d/.test(texte) ? ' chiffres' : ''}${sur instanceof HTMLElement && sur.matches('.couche') ? ' au-sol' : ''}`;
  f.dataset.rang = String(rang);
  f.textContent = texte;
  f.style.marginTop = `${rang * 1.05}em`;
  if (couleur) f.style.color = couleur;
  repere.append(f);
  return () => { f.remove(); if (!repere.childElementCount) repere.remove(); };
}

/** Combien de textes montent du pion `el`, de `pions`. */
export const flottantsSur = (pions: HTMLElement, el: HTMLElement): number => pions.querySelectorAll(`.repere[data-de="${CSS.escape(el.dataset.id!)}"] > .flottant`).length;

/** Quand finit le dernier texte de chaque pion, et de chaque plateau. */
const paroles = new WeakMap<HTMLElement, number>();
/** Un texte paraît sur `el`, un pion ou tous les siens, pendant `ms` millisecondes : les noms d'États lui laissent la place (`.dit`,
 *  `pions.css`). `plusTard` les rend. */
export function dire(el: HTMLElement, ms: number, plusTard: (faire: () => void, ms: number) => void): void {
  const fin = Math.max(performance.now() + ms, paroles.get(el) ?? 0);
  paroles.set(el, fin);
  el.classList.add('dit');
  plusTard(() => { if (paroles.get(el) === fin) el.classList.remove('dit'); }, fin - performance.now());
}
