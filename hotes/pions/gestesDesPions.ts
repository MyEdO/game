/**
 * LES GESTES DES PIONS que le studio ne joue pas, et ce que chacun montre d'un coup : sa fente, son animation, son état, ses textes.
 * MyEdO/game#7981
 */
import type { Pas } from '../../src/hote/combat';
import type { CombattantProjete } from '../../src/hote/projection';
import { mouvementReduit, type Dessin } from '../kit/effets';
import type { Point } from '../kit/animation/trace';
import { leLongDeLArme, tenir } from './figurants';
import { PIED_DU_PION as PIED, type placeDuPion, type SolDuCombat } from './plateau';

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

/** La part de sa hauteur que doit couvrir qui cache un autre. */
const CACHE = 0.42;
/** La demi-largeur d'un buste, aux unités de la figurine. */
const SON_BUSTE = 18;
/** Jusqu'où l'on cache un corps debout, et un corps étendu. */
const DEBOUT = 34, ETENDU = 56;
/** Les pions de `pions` qui se tiennent devant `el` et le cachent, de leur corps ou de leur arme, sauf `de`. */
export function devant(pions: HTMLElement, el: HTMLElement, de: HTMLElement | null): HTMLElement[] {
  const echelle = (q: HTMLElement) => Number(q.style.getPropertyValue('--s')) || 1, s = echelle(el), [x, y] = [Number(el.dataset.px), Number(el.dataset.py)], haut = (q: HTMLElement) => (parseFloat(q.style.getPropertyValue('--haut')) || 106) * echelle(q), lui = haut(el);
  const barre = (q: HTMLElement) => leLongDeLArme(q).some(([X, Y]) => Math.abs(Number(q.dataset.px) + X * echelle(q) - x) < SON_BUSTE * s && Math.abs(y - Number(q.dataset.py) - Y * echelle(q) - lui / 2) < lui / 2);
  const couvre = (q: HTMLElement) => Math.abs(Number(q.dataset.px) - x) < (el.matches('.couche') ? ETENDU : DEBOUT) * Math.max(s, echelle(q)) && y - Math.max(y - lui, Number(q.dataset.py) - haut(q)) > CACHE * lui;
  return [...pions.querySelectorAll<HTMLElement>(':scope > .pion')].filter((q) => q !== el && q !== de && Number(q.dataset.py) > y && (couvre(q) || barre(q)));
}

/** Ceux qui cachent le coup de `de` à `vers`. */
export const quiCachent = (pions: HTMLElement, de: HTMLElement | null, vers: HTMLElement): HTMLElement[] => [...devant(pions, vers, de), ...(de ? devant(pions, de, vers) : [])];

/** Fait passer `de` par-dessus `vers`, devant lui, le temps que son arme s'y abatte (`ms`). */
export function surplomber(de: HTMLElement, vers: HTMLElement, ms: number): void {
  const rang = Number(vers.style.zIndex) + 1;
  if (Number(de.style.zIndex) < rang) de.animate([{ zIndex: rang }, { zIndex: rang }], { duration: ms });
}

/** Jusqu'à quand s'efface chaque pion qui en cache un autre. */
const retraits = new WeakMap<HTMLElement, number>();
/** Les `pions` s'effacent pendant `ms` millisecondes ; `plusTard` les rend. */
export function seRetirer(pions: readonly HTMLElement[], ms: number, plusTard: (faire: () => void, ms: number) => void): void {
  const fin = performance.now() + ms;
  for (const q of pions) { q.classList.add('en-retrait'); retraits.set(q, Math.max(fin, retraits.get(q) ?? 0)); }
  plusTard(() => { for (const q of pions) if (retraits.get(q)! <= fin) q.classList.remove('en-retrait'); }, ms);
}
/** Le pion `el` s'écarte de `ecart`, aux pixels du plateau, devant plus gros que lui, et reprend sa place en `ms` millisecondes. */
export function ecarter(el: HTMLElement, [dx, dy]: Point, ms: number): void {
  const la = { translate: `${dx}px ${dy}px`, easing: 'ease-in-out' };
  el.animate([{ translate: '0 0', easing: 'ease-out' }, { ...la, offset: 0.28 }, { ...la, offset: 0.55 }, { translate: '0 0' }], { duration: ms });
}
/** La figure de `el` se dresse et grandit d'un élan, comme on menace, `ms` millisecondes. */
export function seDresser(el: HTMLElement, ms: number): void {
  for (const f of el.querySelectorAll<HTMLElement>(':scope > :is(.figurine, .figurant)')) f.animate([{ scale: '1' }, { scale: '1.04 .96', offset: 0.2 }, { scale: '1.1 1.14', offset: 0.36 }, { scale: '1.1 1.12', offset: 0.75 }, { scale: '1' }], { duration: ms, easing: 'ease-out' });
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
  if (!el.querySelector('.pv-fig')) {
    const jauge = document.createElement('span');
    jauge.className = 'pv-fig';
    jauge.append(document.createElement('i'));
    el.append(jauge);
  }
  remplirLaJauge(el, partDeVie(c.pb));
}
/** La part des Blessures qui restent, de 0 à 100. */
const partDeVie = ([reste, sur]: readonly [number, number]): number => (100 * Math.max(0, reste)) / Math.max(1, sur);
const remplirLaJauge = (el: HTMLElement, part: number): void => { el.querySelector<HTMLElement>('.pv-fig > i')!.style.width = `${part}%`; };
/** La jauge du pion `el` perd ce qu'un coup vient de lui prendre, ce qui lui `reste` avant les suivants. */
export function entamer(el: HTMLElement, reste: readonly [number, number] | null): void {
  const jauge = el.querySelector<HTMLElement>('.pv-fig > i');
  if (reste && jauge) remplirLaJauge(el, Math.min(parseFloat(jauge.style.width), partDeVie(reste)));
}

/** Fait monter `texte` de la place `sur`, un pion ou celle qu'il aurait, par-dessus tous les pions et sous les textes qui en montent
 *  encore, ou de `ou`, du pied de ce pion ; rend de quoi le retirer. */
export function flotterSur(pions: HTMLElement, sur: HTMLElement | ReturnType<typeof placeDuPion>, texte: string, genre: string, couleur: string, ou: Point | null = null): () => void {
  const [gauche, haut, echelle] = sur instanceof HTMLElement ? [sur.style.left, sur.style.top, sur.style.getPropertyValue('--s')] : [`${sur.gauche}px`, `${sur.haut}px`, String(sur.echelle)];
  let repere = [...pions.querySelectorAll<HTMLElement>(':scope > .repere')].find((r) => r.style.left === gauche && r.style.top === haut);
  if (!repere) {
    repere = document.createElement('div');
    repere.className = 'repere';
    if (sur instanceof HTMLElement) { repere.dataset.de = sur.dataset.id; repere.style.setProperty('--haut', sur.style.getPropertyValue('--haut')); }
    repere.style.left = gauche;
    repere.style.top = haut;
    repere.style.setProperty('--s', echelle);
    pions.append(repere);
  }
  const f = document.createElement('span'), pris = new Set([...repere.children].map((x) => Number((x as HTMLElement).dataset.rang)));
  let rang = 0;
  while (pris.has(rang)) rang++;
  f.className = `flottant ${genre}${/\d/.test(texte) ? ' chiffres' : ''}${!ou && sur instanceof HTMLElement && sur.matches('.couche') ? ' au-sol' : ''}`;
  f.dataset.rang = String(rang);
  f.textContent = texte;
  f.style.marginTop = `${rang * -1.05}em`;
  if (couleur) f.style.color = couleur;
  if (ou) Object.assign(f.style, { left: `${PIED[0] + ou[0]}px`, top: `${PIED[1] + ou[1]}px` });
  repere.append(f);
  return () => { f.remove(); if (!repere.childElementCount) repere.remove(); };
}

/** Les textes qui montent encore des `pions`, ou de `celui` d'entre eux, s'effacent en `ms` millisecondes. */
export function taire(pions: HTMLElement, ms: number, celui = ''): void {
  for (const f of pions.querySelectorAll<HTMLElement>(`.repere${celui} > .flottant:not(.tu)`)) { f.classList.add('tu'); f.animate?.([{ opacity: 0 }], { duration: ms, fill: 'forwards' }); }
}
/** Combien de textes montent du pion `el`, de `pions`. */
export const flottantsSur = (pions: HTMLElement, el: HTMLElement): number => pions.querySelectorAll(`.repere[data-de="${CSS.escape(el.dataset.id!)}"] > .flottant:not(.tu)`).length;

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

/** Un coup lourd soulève la figure de `el` de `haut`, la chasse de `recul`, aux pixels du plateau, et la laisse retomber puis reprendre sa place, `ms` millisecondes. */
export function soulever(el: HTMLElement, ms: number, haut: number, recul: number): void {
  for (const f of el.querySelectorAll<HTMLElement>(':scope > :is(.figurine, .figurant)')) f.animate([[0, 0], [1, -1], [1, 0], [0.35, -0.3], [0, 0]].map(([x, y], i) => ({ translate: `${x * recul}px ${y * haut}px`, offset: [0, 0.2, 0.45, 0.75, 1][i], easing: i % 2 ? 'ease-in' : 'ease-out' })), { duration: ms });
}

/** Le trait `vol` reste planté en `el` après son arrivée, et le suit quand un coup le soulève. */
export const planter = (vol: Dessin, el: HTMLElement): Dessin => ({
  dureeMs: 560,
  peindre(ctx, ms) {
    const figure = el.querySelector(':scope > .figurant'), [x, y = 0] = (figure ? getComputedStyle(figure).translate : '').split(' ').map((v) => parseFloat(v) || 0);
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha = Math.min(1, (560 - ms) / 120);
    vol.peindre(ctx, vol.dureeMs);
    ctx.restore();
  },
});

/** La figurine du pion `el` prend, le temps de `dessin`, la teinte que lui donne son `filtre`. */
export const teindre = (el: HTMLElement, { dureeMs, filtre }: Dessin, vitesse: number) => { if (filtre) for (const f of el.querySelectorAll<HTMLElement>(':scope > :is(.figurine, .figurant)')) f.animate([...filtre], { duration: dureeMs / vitesse }); };

/** Chaque navire du plateau `apres` du conteneur `conteneur` que le plateau `avant` dessinait ailleurs au même dessin
 *  (`TerrainEnVue.coques`, son `centre`) : chacun de ses éléments (`data-navire`) reposé d'un coup à son ancienne
 *  place, puis glissé à la nouvelle (`.glisse`, `pions.css`), comme les pions ; un navire qui a viré change de dessin et
 *  se pose à son arrivée. Rien ne glisse sous `prefers-reduced-motion`. */
export function glisserLesNavires(conteneur: HTMLElement, avant: SolDuCombat, apres: SolDuCombat): void {
  if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  for (const coque of apres.terrain.coques) {
    const ancienne = avant.terrain.coques.find((c) => c.id === coque.id);
    if (!ancienne || ancienne.dessin.svg !== coque.dessin.svg || ancienne.dessin.miroir !== coque.dessin.miroir) continue;
    const [[ax, ay], [bx, by]] = [apres.pied(...ancienne.centre, 1), apres.pied(...coque.centre, 1)];
    if (ax === bx && ay === by) continue;
    const elements = conteneur.querySelectorAll<SVGGElement>(`:scope > .plateau-sol [data-navire="${CSS.escape(coque.id)}"]`);
    for (const g of elements) g.style.transform = `translate(${+(ax - bx).toFixed(2)}px, ${+(ay - by).toFixed(2)}px)`;
    void conteneur.getBoundingClientRect();
    requestAnimationFrame(() => {
      for (const g of elements) {
        g.classList.add('glisse');
        g.style.transform = '';
        g.addEventListener('transitionend', () => g.classList.remove('glisse'), { once: true });
      }
    });
  }
}

/** Arrête sur image les animations du `plateau`, pas celles des textes, ni un fondu, qui repartirait de zéro ; les rend. */
export function figer(plateau: HTMLElement): Animation[] {
  const prises = plateau.getAnimations({ subtree: true }).filter((a) => a.playState === 'running' && !('transitionProperty' in a) && !(a.effect as KeyframeEffect).target?.matches('.flottant'));
  prises.forEach((a) => a.pause());
  return prises;
}
/** Relance les animations `figees` ; arrêtée à son terme, l'une d'elles rejouerait tout. */
export function relancer(figees: Animation[]): void {
  for (const a of figees.splice(0)) if (a.playState === 'paused') { if (Number(a.currentTime) < Number(a.effect!.getComputedTiming().endTime)) a.play(); else a.finish(); }
}
