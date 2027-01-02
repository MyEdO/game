/**
 * LES GESTES DES PIONS que le studio ne joue pas, et ce que chacun montre d'un coup : sa fente, son animation, son état, ses textes.
 * MyEdO/game#7981
 */
import type { Pas } from '../../src/hote/combat';
import type { CombattantProjete } from '../../src/hote/formesDeLaProjection';
import { mouvementReduit } from '../kit/effets';
import type { Point } from '../kit/animation/trace';
import { baisserLaGarde, leLongDeLArme, regardDe, seCamper, tenir } from './figurants';
import { gisant, poseGisante, seCouche } from './pionCouche';
import { aCote, coeurDe, echelleDe, milieuDe, piedDe, piedEnRoute } from './mesuresDesPions';
import { PIED_DU_PION as PIED, type placeDuPion } from './plateau';
import { type Dessin } from '../kit/encre';

/** L'élan d'une fente, à rebours du coup, avant sa détente vers le contact, et son retour en garde après lui. */
export const ELAN_MS = 130, RETOUR_MS = 260;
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

const reactions = new WeakMap<HTMLElement, Animation>();
/** Joue une animation de pion : efface les autres, la pose, la retire à sa fin. */
export function animer(el: HTMLElement, classe: 'tire' | 'frappe' | 'esquive') {
  el.classList.remove('tire', 'frappe', 'esquive');
  void el.offsetWidth;
  el.classList.add(classe);
  const nom = classe === 'tire' ? 'recul' : classe === 'frappe' && el.matches('.en-jeu, .couche') ? 'frappe-au-sol' : classe;
  const reaction = el.getAnimations({ subtree: true }).find((a) => 'animationName' in a && a.animationName === nom);
  if (!reaction) { el.classList.remove(classe); return; }
  reactions.set(el, reaction);
  const retirer = () => {
    if (reactions.get(el) !== reaction) return;
    reactions.delete(el);
    el.classList.remove(classe);
  };
  void reaction.finished.then(retirer, retirer);
}

/** La part de sa hauteur que doit couvrir qui cache un autre. */
const CACHE = 0.42;
/** La demi-largeur d'un buste, aux unités de la figurine. */
const SON_BUSTE = 18;
/** Jusqu'où l'on cache un corps debout, et un corps étendu. */
const DEBOUT = 34, ETENDU = 56;
/** Les pions de `pions` qui se tiennent devant `el`, chacun sur son `pied`, et le cachent, de leur corps ou de leur arme, sauf `de`. */
export function devant(pions: HTMLElement, el: HTMLElement, de: HTMLElement | null, pied: (q: HTMLElement) => Point = piedDe): HTMLElement[] {
  const echelle = (q: HTMLElement) => Number(q.style.getPropertyValue('--s')) || 1, s = echelle(el), [x, y] = pied(el), haut = (q: HTMLElement) => (parseFloat(q.style.getPropertyValue('--haut')) || 106) * echelle(q), lui = haut(el);
  const barre = (q: HTMLElement) => { const [u, v] = pied(q); return leLongDeLArme(q).some(([X, Y]) => Math.abs(u + X * echelle(q) - x) < SON_BUSTE * s && Math.abs(y - v - Y * echelle(q) - lui / 2) < lui / 2); };
  const couvre = (q: HTMLElement) => { const [u, v] = pied(q); return v > y && Math.abs(u - x) < (el.matches('.couche') ? ETENDU : DEBOUT) * Math.max(s, echelle(q)) && y - Math.max(y - lui, v - haut(q)) > CACHE * lui; };
  return [...pions.querySelectorAll<HTMLElement>(':scope > .pion')].filter((q) => q !== el && q !== de && (couvre(q) || (pied(q)[1] > y && barre(q))));
}

/** Ceux qui se tiennent autour de `el`, derrière lui, et couvrent ce qui s'élève de son corps à terre ; pas ceux de `sauf`. */
export const auDessusDuCorps = (pions: HTMLElement, el: HTMLElement, sauf: HTMLElement | null): HTMLElement[] => {
  const s = Number(el.style.getPropertyValue('--s')) || 1, [x, y] = [Number(el.dataset.px), Number(el.dataset.py)];
  return [...pions.querySelectorAll<HTMLElement>(':scope > .pion')].filter((q) => q !== el && q !== sauf && Number(q.dataset.py) <= y && y - Number(q.dataset.py) < 2 * ETENDU * s && Math.abs(Number(q.dataset.px) - x) < 1.6 * ETENDU * s);
};
/** Ceux qui cachent le coup de `de` à `vers`, ou ce qu'il ouvre `la` où il touche. */
export function quiCachent(pions: HTMLElement, de: HTMLElement | null, vers: HTMLElement, [x, y]: Point): HTMLElement[] {
  const [u, v] = de ? piedDe(de) : [x, y];
  const proche = de && Math.hypot(u - x, v - y) < 2 * ETENDU * echelleDe(de);
  const approche: Point | null = proche ? [(u + x) / 2, (v - coeurDe(de) * echelleDe(de) + y) / 2] : null;
  const surLui = [...pions.querySelectorAll<HTMLElement>(':scope > .pion')].filter((q) => {
    if (q === de || q === vers) return false;
    const s = echelleDe(q), [px, py] = piedDe(q), haut = (parseFloat(q.style.getPropertyValue('--haut')) || 106) * s;
    const couvre = ([a, b]: Point) => Math.abs(px - a) < DEBOUT * s && b < py && b > py - haut;
    return (py > Number(vers.dataset.py) && couvre([x, y])) || (approche && couvre(approche));
  });
  return [...new Set([...devant(pions, vers, de), ...(de ? devant(pions, de, vers) : []), ...surLui])];
}

/** Fait passer `de` par-dessus `vers`, devant lui, le temps que son arme s'y abatte (`ms`). */
export function surplomber(de: HTMLElement, vers: HTMLElement, ms: number): void {
  const rang = Number(vers.style.zIndex) + 1;
  if (Number(de.style.zIndex) < rang) de.animate([{ zIndex: rang }, { zIndex: rang }], { duration: ms });
}

/** Un acteur passé devant un témoin ne plaque pas son socle sur son visage. */
function effacerLeSocle(el: HTMLElement, ms: number): void {
  for (const sol of el.querySelectorAll('.figurine > :is(.halo, g:has(> .socle))')) sol.animate([{ opacity: 0 }, { opacity: 0 }], { duration: ms });
}

/** Le témoin se penche du côté libre, derrière les acteurs ; son socle reste à son pied. */
function laisserVoir(temoins: Iterable<HTMLElement>, acteurs: HTMLElement[], duree?: number): void {
  if (!acteurs.length) return;
  const { milieu: [x] } = milieuDe(acteurs), rang = Math.min(...acteurs.map((q) => Number(q.style.zIndex))) - 1;
  for (const q of temoins) {
    const cote = piedDe(q)[0] <= x ? -1 : 1;
    if (duree && acteurs.length > 1 && !q.matches('.en-vedette, .actif, .cible, .en-marche')) baisserLaGarde(q, duree, cote);
    q.style.setProperty('--cote-retrait', String(cote));
    q.style.setProperty('--rang-retrait', String(Math.min(Number(q.style.zIndex), rang)));
  }
}

/** Jusqu'à quand s'efface chaque pion qui en cache un autre. */
const retraits = new WeakMap<HTMLElement, number>();
/** Les `pions` s'effacent pendant `ms` millisecondes ; `plusTard` les rend. */
export function seRetirer(pions: readonly HTMLElement[], ms: number, plusTard: (faire: () => void, ms: number) => void, devantQui?: HTMLElement): void {
  const fin = performance.now() + ms;
  if (!pions.length) return;
  const acteurs = [...(pions[0].parentElement?.querySelectorAll<HTMLElement>(':scope > .pion.en-vedette') ?? [])];
  if (devantQui && !acteurs.includes(devantQui)) acteurs.push(devantQui);
  const temoins = new Set(pions);
  laisserVoir(temoins, acteurs, ms);
  for (const acteur of acteurs) {
    const [x, y] = piedEnRoute(acteur);
    if (pions.some((q) => {
      if (q.matches('.en-vedette') || q === acteur) return false;
      const [u, v] = piedEnRoute(q), s = echelleDe(q);
      return v > y && v - y < ((parseFloat(q.style.getPropertyValue('--haut')) || 106) + 10) * s && Math.abs(x - u) < SON_BUSTE * s + DEBOUT * echelleDe(acteur);
    })) effacerLeSocle(acteur, ms);
  }
  for (const q of temoins) if (!q.matches('.en-vedette')) {
    q.classList.add('en-retrait');
    retraits.set(q, Math.max(fin, retraits.get(q) ?? 0));
  }
  plusTard(() => { for (const q of pions) if (retraits.get(q)! <= fin) q.classList.remove('en-retrait'); }, ms);
}
/** Jusqu'à quand chaque pion tient la scène, et chaque plateau le fait. */
const scenes = new WeakMap<HTMLElement, number>();
/** Pendant `ms` millisecondes, `acteurs` tiennent la scène : le reste des `pions` passe dans l'ombre ; `plusTard` les rend. Quand l'un d'eux agit, le premier, ceux d'avant la quittent, sauf qui porte encore un texte. */
export function tenirLaScene(pions: HTMLElement, acteurs: readonly (HTMLElement | null)[], ms: number, plusTard: (faire: () => void, ms: number) => void): void {
  if (acteurs[0]) for (const q of pions.querySelectorAll<HTMLElement>(':scope > .pion.en-vedette')) if (!acteurs.includes(q) && !q.matches('.dit')) { q.classList.remove('en-vedette'); scenes.delete(q); }
  const [de, vers] = acteurs;
  if (de && vers && !de.matches('.couche') && !vers.matches('.couche')) {
    const [petit, grand] = echelleDe(de) < echelleDe(vers) ? [de, vers] : [vers, de];
    if (echelleDe(grand) > 1.25 * echelleDe(petit) && !aCote(grand, petit) && devant(pions, petit, null).includes(grand)) {
      const toile = grand.querySelector<HTMLElement>(':scope > .figurant');
      if (toile) {
        const [x, y] = piedDe(petit), [u, v] = piedDe(grand), s = echelleDe(grand), k = echelleDe(petit) / s;
        const h = (parseFloat(petit.style.getPropertyValue('--haut')) || 106) * k;
        const cx = PIED[0] - toile.offsetLeft + (x - u) / s, cy = PIED[1] - toile.offsetTop + (y - v) / s - h * 0.45;
        const maskImage = `radial-gradient(ellipse ${46 * k}px ${h * 0.72}px at ${cx}px ${cy}px, #0002 35%, #0006 67%, #000 100%)`;
        toile.animate([{ maskImage }, { maskImage }], { duration: ms });
      } else {
        surplomber(petit, grand, ms);
        effacerLeSocle(petit, ms);
      }
    }
  }
  const fin = performance.now() + ms, eux = [pions, ...acteurs.filter((q) => q !== null)];
  for (const q of eux) { q.classList.remove('en-retrait'); q.classList.add('en-vedette'); scenes.set(q, Math.max(fin, scenes.get(q) ?? 0)); }
  laisserVoir(pions.querySelectorAll<HTMLElement>(':scope > .pion.en-retrait'), eux.slice(1));
  plusTard(() => { for (const q of eux) if (scenes.get(q)! <= fin) q.classList.remove('en-vedette'); }, ms);
}
/** Le temps entre deux regards sur ce qui cache un pion. */
const GUETTE_MS = 120;
/** Pendant `ms` millisecondes, ceux qui cachent le pion `el` s'effacent, où qu'il en soit de son chemin et là où il va ; la scène qu'il tient dure autant. */
export function decouvrir(pions: HTMLElement, el: HTMLElement, ms: number, plusTard: (faire: () => void, ms: number) => void): void {
  const fin = performance.now() + ms;
  if (el.matches('.en-vedette')) tenirLaScene(pions, [null, ...pions.querySelectorAll<HTMLElement>(':scope > .pion.en-vedette')], ms, plusTard);
  const couvre = (q: HTMLElement) => !q.matches('.actif, .cible') || Math.abs(piedEnRoute(q)[0] - piedEnRoute(el)[0]) < 22 * echelleDe(q) + 4 * echelleDe(el);
  const guetter = () => {
    seRetirer([...devant(pions, el, null), ...devant(pions, el, null, piedEnRoute)].filter(couvre), 4 * GUETTE_MS, plusTard, el);
    if (performance.now() + GUETTE_MS < fin && el.isConnected) plusTard(guetter, GUETTE_MS);
  };
  guetter();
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

/** À combien de cases un ennemi est à portée de bras ; sous quelle part de ses Blessures on est gravement blessé. */
const A_PORTEE = 1, GRAVE = 100 / 3;
/** Ce qu'endure `c` au pas `pas` : ses ennemis à portée de bras, sa blessure grave, et de quel côté de l'écran le plus proche le menace (0 : du côté où il `regarde` déjà). */
function situationDe(c: CombattantProjete, { plateau }: Pick<Pas, 'plateau'>, regarde: number): { cernes: number; blesse: boolean; dx: number } {
  const [x, y] = c.pos!, face = c.camp !== 'neutre' ? plateau.filter((q) => q.pos && q.camp !== 'neutre' && q.camp !== c.camp && !q.sorti && !q.horsDAction) : [];
  const loin = (q: CombattantProjete) => { const [u, v] = q.pos!, ecart = (a: number, b: number) => Math.max(b - a - c.empreinte + 1, a - b - q.empreinte + 1, 0); return Math.max(ecart(x, u), ecart(y, v)); };
  /** À l'écran, un pas en `x` va à droite et un pas en `y` à gauche. */
  const cote = ({ pos }: CombattantProjete) => pos![0] - x - (pos![1] - y), pres = Math.min(...face.map(loin)), menaces = face.filter((q) => loin(q) === pres);
  return { cernes: Math.min(2, face.filter((q) => loin(q) <= A_PORTEE).length), blesse: c.pb[1] > 0 && partDeVie(c.pb) <= GRAVE, dx: menaces.some((q) => cote(q) * regarde >= 0) ? 0 : menaces.length ? cote(menaces[0]) : 0 };
}
/** Pose sur `el` l'état de `c` au pas `pas` : debout, à terre ou sorti, et sa jauge de vie. */
export function poserLEtat(el: HTMLElement, c: CombattantProjete, pas: Pick<Pas, 'marques' | 'plateau' | 'terrain'>, vitesse: number): void {
  const couche = seCouche(c, pas.marques[c.id]);
  el.classList.toggle('gisant', gisant(c));
  el.classList.toggle('couche', couche);
  el.style.setProperty('--gisant', poseGisante(c.camp === 'groupe' ? 1 : -1));
  tenir(el, couche, couche && !gisant(c), vitesse);
  const { dx, ...situation } = situationDe(c, pas, regardDe(el));
  seCamper(el, situation, dx, vitesse);
  el.classList.toggle('essouffle', situation.blesse);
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
  if (couleur) f.style.color = couleur;
  if (!ou) f.style.marginTop = `${rang * -1.4}em`;
  else Object.assign(f.style, { left: `${PIED[0] + ou[0]}px`, top: `${PIED[1] + ou[1]}px` });
  repere.append(f);
  return () => { f.remove(); if (!repere.childElementCount) repere.remove(); };
}

/** D'où partent les textes qui montent encore du pion `el`, de `pions`, de son pied, aux unités de la figurine. */
export const partentDe = (pions: HTMLElement, el: HTMLElement): Point[] => [...pions.querySelectorAll<HTMLElement>(`.repere[data-de="${CSS.escape(el.dataset.id!)}"] > .flottant:not(.tu)`)].filter((f) => f.style.top).map((f) => [parseFloat(f.style.left) - PIED[0], parseFloat(f.style.top) - PIED[1]]);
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

/** Un coup lourd soulève la figure de `el` de `haut`, la chasse de `recul`, aux pixels du plateau, et la laisse retomber puis reprendre sa place, `ms` millisecondes ; son socle tient sa case. */
export function soulever(el: HTMLElement, ms: number, haut: number, recul: number): void {
  for (const f of el.querySelectorAll<HTMLElement>(':scope > .figurant, :scope > .figurine > .corps')) f.animate([[0, 0], [1, -1], [1, 0], [0.35, -0.3], [0, 0]].map(([x, y], i) => ({ translate: `${x * recul}px ${y * haut}px`, offset: [0, 0.2, 0.45, 0.75, 1][i], easing: i % 2 ? 'ease-in' : 'ease-out' })), { duration: ms });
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
