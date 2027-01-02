/** Les mesures d'un pion posé au plateau, lues sur son élément. */
import type { Fenetre } from './champDegage';
import type { Coup, Pas } from '../../src/hote/combat';
import { actionDeLEntite, libelleDeLaSource } from '../../src/hote/desAuJournal';
import { redigerLEntree } from '../../src/hote/journal';
import type { CombattantProjete } from '../../src/hote/formesDeLaProjection';
import { estJoue } from './figurant';
import { courir, DU_GISANT, EN_FACE, regardDe } from './figurants';
import { buste, teteDeLaFigurine } from './figures';
import { coucher, gisant, seCouche } from './pionCouche';
import {
  JAUGE_AU_DESSUS,
  PIED_DU_PION,
  TETE,
  type Plateau,
  type SolDuCombat,
  type placeDuPion,
} from './plateau';
import type { DuCoup, DuGeste, Effet, Trajet } from './tempsDesEffets';
import { type Point } from '../kit/animation/trace';

/** Un pion du plateau : un combattant projeté posé sur une case (`CombattantProjete`), gisant s'il est hors de combat
 *  (`gisant`). */
export interface PionDuPlateau extends Pick<CombattantProjete, 'portee' | 'forme' | 'vue'> {
  id: string;
  label: string;
  camp: CombattantProjete['camp'];
  sien?: NonNullable<CombattantProjete['banniere']>['camp'];
  chevrons: CombattantProjete['chevrons'];
  pv: number;
  max: number;
  x: number;
  y: number;
  z: number;
  hors: boolean;
  /** Sa figure est couchée (`seCouche`). */
  couche: boolean;
}

/** Les pions d'un pas : chaque combattant posé, sauf la monture que son cavalier chevauche encore. */
export const pionsDu = (p: Pick<Pas, 'plateau'>): CombattantProjete[] => p.plateau.filter((c) => c.pos && !p.plateau.some((r) => r.id === c.cavalier && !r.horsCombat));

/** Les pions du plateau d'un pas, du camp des héros ou de leurs adversaires. */
export function pionsDuPlateau(p: Pas): PionDuPlateau[] {
  return pionsDu(p).map((c) => ({
    id: c.id, label: c.nom, camp: c.camp, sien: c.banniere?.camp, chevrons: c.chevrons, pv: Math.max(0, c.pb[0]), max: c.pb[1],
    x: c.pos![0], y: c.pos![1], z: c.pos![2], hors: gisant(c), couche: seCouche(c, p.marques[c.id]), portee: c.portee, forme: c.forme, vue: c.vue,
  }));
}

/** Les bustes déjà dessinés, et combien on en garde. */
const BUSTES = new Map<string, string>(), BUSTES_GARDES = 64;
/** Le buste du pion `q`, dessiné une fois tant qu'il porte et montre la même chose. */
export function busteDuPion(q: PionDuPlateau): string {
  const cle = JSON.stringify([q.camp, q.forme, q.vue, q.portee]), garde = BUSTES.get(cle) ?? buste(q, q.camp);
  if (BUSTES.size >= BUSTES_GARDES) BUSTES.clear();
  BUSTES.set(cle, garde);
  return garde;
}

/** L'actif du pas `p` et sa case. */
export const placeDeLActif = (p: Pas | null): string => `${p?.actif}@${p?.plateau.find((c) => c.id === p.actif)?.pos}`;
/** La hauteur d'un mètre sur le plateau, celle de la cloche d'un vol ; la cloche la plus basse de ce qu'on lance de la main ou de la fronde, en part de son chemin : il passe au-dessus des autres. */
export const PIXELS_PAR_METRE = 30, HAUTE_CLOCHE = 0.42;
/** La cloche du vol `trajet`, au moins celle de ce qui se `lance` à cette distance. */
export const clocheDe = (trajet: Trajet, lance: number): number => Math.max(trajet.hauteurM * PIXELS_PAR_METRE, HAUTE_CLOCHE * lance);

/** L'échelle d'un pion sur le plateau. */
export const echelleDe = (el: HTMLElement) => Number(el.style.getPropertyValue('--s')) || 1;
/** Le pied d'un pion sur le plateau. */
export const piedDe = (el: HTMLElement): Point => [Number(el.dataset.px), Number(el.dataset.py)];
/** Le pied d'un pion là où l'écran le montre, en route d'un point à l'autre de sa marche (`suivreLeChemin`). */
export const piedEnRoute = (el: HTMLElement): Point => { const { left, top } = getComputedStyle(el); return [parseFloat(left) + PIED_DU_PION[0], parseFloat(top) + PIED_DU_PION[1]]; };
/** L'échelle des effets peints sur un pion d'échelle `s` : à la mesure de sa figurine. */
export const aLaMesure = (s: number) => 1.8 * s;
/** La hauteur du pion `el`, sa jauge comprise. */
export const hautDe = (el: HTMLElement): number => parseFloat(el.style.getPropertyValue('--haut'));
/** La hauteur du cœur de la figure du pion `el`, aux unités de la figurine ; celle où un visuel posé à un pied se peint (`VISUELS`). */
export const coeurDe = (el: HTMLElement): number => (el.matches('.couche') ? 12 : (hautDe(el) - JAUGE_AU_DESSUS) / 2), COEUR = 48;
/** De combien la figure `vers` est à l'écart de la figure `de`, aux unités de la figurine. */
export const ecartDe = (de: HTMLElement, vers: HTMLElement): Point => { const [[x0, y0], [x1, y1]] = [piedDe(de), piedDe(vers)], k = echelleDe(de); return [(x1 - x0) / k, (y1 - y0) / k]; };
/** `de` se tient assez à côté de `vers` pour que, passé devant, son corps ne le cache pas ; un bien plus gros que lui, plus loin. */
export const aCote = (de: HTMLElement, vers: HTMLElement): boolean => Math.abs(ecartDe(de, vers)[0]) > (echelleDe(de) < 1.25 * echelleDe(vers) ? 1 : 1.5) * EN_FACE;
/** Le milieu du corps à terre du pion `el`. */
export function surLeGisant(el: HTMLElement): Point {
  const [x, y] = piedDe(el), s = echelleDe(el);
  return [x - regardDe(el) * DU_GISANT[0] * s, y - DU_GISANT[1] * s];
}
/** De combien le corps de `vers`, debout sur son pied ou étendu à côté, est à l'écart de la figure `de` quand elle a le pied en `[px, py]`, aux unités de la figurine. */
export const corpsDe = (de: HTMLElement, vers: HTMLElement, [px, py]: Point): Point => [((vers.matches('.couche') ? surLeGisant(vers) : piedDe(vers))[0] - px) / echelleDe(de), (piedDe(vers)[1] - py) / echelleDe(de)];
/** La bouche d'une arme à feu mise en joue, du pied de qui la tient, devant lui, au pied où se peint son éclair. */
export const AU_CANON: Point = [38, -8];
/** Le pied et la tête de la figure d'un pion dans sa boîte, couchés avec elle (`coucher`) : là où se posent les marques
 *  de ses États. */
export function piedEtTete(q: PionDuPlateau): { pied: Point; tete: Point } {
  const sens = q.camp === 'groupe' ? 1 : -1;
  const [pied, tete] = ([[0, 0], teteDeLaFigurine(q, q.camp)] as Point[]).map((pt) => (q.couche ? coucher(pt, sens) : pt));
  return { pied: [PIED_DU_PION[0] + pied[0], PIED_DU_PION[1] + pied[1]], tete: [PIED_DU_PION[0] + tete[0], PIED_DU_PION[1] + tete[1]] };
}
/** Ce qui reste de Blessures à la cible du coup `e`, sur ce qu'elle en a, quand d'autres coups du `pas` lui en prendront encore ; `null` sinon. */
export function resteApres({ effets, coups, plateau }: Pas, e: DuCoup): [reste: number, sur: number] | null {
  const siens = effets.filter((a): a is DuCoup => a.quoi === 'coup' && a.vers === e.vers), pris = coups.filter((c) => c.vers === e.vers), rang = siens.findIndex((a) => a.flottants === e.flottants), lui = plateau.find(({ id }) => id === e.vers);
  return lui && pris.length === siens.length && rang < siens.length - 1 ? [lui.pb[0] + pris.slice(rang + 1).reduce((n, c) => n + c.blessures, 0), lui.pb[1]] : null;
}
/** La graine stable des marques d'un pion, tirée de son id. */
export const grainePar = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** Le haut de la figure du pion `el`, aux unités d'une figurine de taille d'homme : ce dont monte ou descend ce qui se pose au-dessus d'elle, ou sous son socle quand elle gît. */
export const auDessusDe = (el: HTMLElement): number => (el.matches('.couche') ? -138 : Math.max(-28, hautDe(el) - 92));
/** Le déplacement de la cible au contact, à l'opposé de l'attaquant : repoussée par une touche, dérobée sinon. */
export const REACTION_PX: Record<DuCoup['issue'], number> = { touche: 6, critique: 12, pare: 9, manque: 9 };
/** Le sens du coup de la figure `de` sur la figure `vers` (unitaire, nul sans attaquant en vue), que la cible reçoit
 *  pour réagir à l'opposé de l'attaquant, selon l'`issue`. */
export function orienterLeCoup(de: HTMLElement | null, vers: HTMLElement, issue: DuCoup['issue']): Point {
  const [[x0, y0], [x1, y1]] = [de ? piedDe(de) : piedDe(vers), piedDe(vers)];
  const n = Math.hypot(x1 - x0, y1 - y0) || 1;
  const sens: Point = [(x1 - x0) / n, (y1 - y0) / n];
  vers.style.setProperty('--ux', String(sens[0]));
  vers.style.setProperty('--uy', String(sens[1]));
  vers.style.setProperty('--reaction', `${REACTION_PX[issue]}px`);
  return sens;
}

/** Le milieu des pieds des `pions`, et celui d'entre eux qui monte le plus haut. */
export function milieuDe(pions: readonly HTMLElement[]): { milieu: Point; au: HTMLElement } {
  const pieds = pions.map(piedDe), moyen = (i: 0 | 1) => pieds.reduce((s, p) => s + p[i], 0) / pieds.length, milieu: Point = [moyen(0), moyen(1)], ecart = (q: HTMLElement) => Math.abs(piedDe(q)[0] - milieu[0]);
  return { milieu, au: pions.reduce((a, b) => (ecart(b) < ecart(a) ? b : a)) };
}
/** Ce qui sépare le pion `id` d'un autre ou d'un point `de`, en parts de ce qui sépare celui-ci du milieu des `pris` ; un seul chemin quand l'un d'eux n'est pas en vue. */
export function partDuChemin(id: string, de: string | Point | undefined, pris: readonly string[], figureDe: (id: string) => HTMLElement | null): number {
  const lui = figureDe(id), source = typeof de === 'string' ? figureDe(de) : null, ou = typeof de === 'string' ? source && piedDe(source) : de, eux = pris.flatMap((q) => figureDe(q) ?? []);
  if (!lui || !ou || !eux.length) return 1;
  const loin = ([x, y]: Point) => Math.hypot(x - ou[0], y - ou[1]);
  return loin(piedDe(lui)) / (loin(milieuDe(eux).milieu) || 1);
}
/** Les pieds des adversaires debout de `de` parmi les `pions`, du plus proche au plus loin, ceux que l'on montre avec lui quand il rugit sur eux. */
export function adversairesDe(de: HTMLElement, pions: Iterable<HTMLElement>): Point[] {
  const [x, y] = piedDe(de), loin = (p: Point) => Math.hypot(p[0] - x, p[1] - y);
  return [...pions].filter((q) => q.matches('.camp-ennemis') !== de.matches('.camp-ennemis') && !q.matches('.couche, .sorti')).map(piedDe).sort((a, b) => loin(a) - loin(b)).slice(0, FACE_A_LUI);
}
const FACE_A_LUI = 6;
/** Où porte l'effet `e` et d'où il part, `null` pour celui qui ne porte sur personne ; un geste, sur qui il vise, tous ceux qu'il prend `ensemble`, et qui le cause. */
export function impactDe(e: Effet, figureDe: (id: string) => HTMLElement | null, centre: Plateau['centre'], tous: readonly string[] = []): Point[] | null {
  if (e.quoi !== 'coup' && e.quoi !== 'incantation' && e.quoi !== 'zone' && e.quoi !== 'geste') return null;
  const pied = (id: string | null): Point[] => { const figure = id === null ? null : figureDe(id); return figure ? [piedDe(figure)] : []; };
  const sur = e.quoi === 'zone' ? [centre(e.centre.x, e.centre.y, 1, e.centre.z ?? 0), ...tous.flatMap(pied)] : e.quoi === 'geste' ? [e.de, e.vers, ...tous.slice(1), e.cause].flatMap(pied) : [e.vers, ...tous.slice(1)].flatMap(pied);
  return sur.length ? e.quoi === 'geste' ? sur : [...sur, ...pied(e.de)] : null;
}
/** Ce qu'occupe un mot au-dessus d'un pion ou sous son socle, aux unités de la figurine : sa demi-largeur, sa hauteur, celle où il se peint, et de combien il descend pour passer sous le socle. */
const MOT = { demi: 28, haut: 18, au: 100, sousLeSocle: -138 } as const;
/** De combien monte un mot sur le pion `el` (`auDessusDe`) : sous son socle quand il s'écrirait, au-dessus, sur l'un des `autres`, et que la place y est libre. */
export function hautDuMot(el: HTMLElement, autres: Iterable<HTMLElement>, sort = false): number {
  const [x, pied] = piedDe(el), s = echelleDe(el), voisins = [...autres].filter((q) => q !== el), dessus = auDessusDe(el);
  const couvre = (au: number) => voisins.some((q) => { const [X, Y] = piedDe(q), k = echelleDe(q), y = pied - (MOT.au + au) * s; return Math.abs(X - x) < (sort ? 80 : MOT.demi) * s + 24 * k && y > Y - (hautDe(q) + (sort ? 32 : 0)) * k && y - MOT.haut * s < Y + 12 * k; });
  if (sort) {
    for (let h = dessus + 28; h <= dessus + 148; h += 20) if (!couvre(h)) return h;
  }
  return couvre(dessus) && !couvre(MOT.sousLeSocle) ? MOT.sousLeSocle : dessus;
}
/** Ce qui sépare deux textes d'un même pion. */
const UNE_LIGNE = 24;
const MONTEE = 34, AU_DESSUS = 30;
export const hauteurDuChiffre = (el: HTMLElement) => (hautDe(el) + AU_DESSUS + MONTEE) * echelleDe(el);
/** Où naît le chiffre qui monte du pion `el`, ou le mot large de deux `demi`, de son pied, aux unités de la figurine : au-dessus de lui, sous lui quand il est couché, ou du premier côté où il ne s'écrit sur aucun des `autres`, ni sur les textes qui en partent déjà (`dits`). */
export function placeDuChiffre(el: HTMLElement, autres: Iterable<HTMLElement>, dits: readonly Point[] = [], demi = 20, vue?: Fenetre, etat = false): Point {
  const [x, pied] = piedDe(el), s = echelleDe(el), couche = el.matches('.couche'), haut = hautDe(el), voisins = [...autres].filter((q) => q !== el);
  const libre = voisins.reduce((sens, q) => {
    const [u, v] = piedDe(q);
    return sens + (Math.abs(v - pied) < haut * s ? (u - x) / (1 + (u - x) ** 2 + (v - pied) ** 2) : 0);
  }, 0) > 0 ? -1 : 1;
  const ecart = Math.max(54, haut * 0.54) + demi;
  const flancs: Point[] = [libre, -libre].flatMap((sens) => [-38, -66, -94].map((dy): Point => [sens * ecart, dy]));
  const places: readonly Point[] = etat && (couche || haut > 140) ? [...flancs, [0, 20], [0, 48]] : couche ? [[0, 18], [-46, 4], [46, 4], [-30, 26], [30, 26], [0, 44], [0, 66], [0, 78], [0, -30], [0, -50]] : [[0, -haut - AU_DESSUS], [36 * libre, -haut * 0.82], [-36 * libre, -haut * 0.82], [36 * libre, -haut * 0.3], [-36 * libre, -haut * 0.3], [0, 18]];
  const ecrit = ([dx, dy]: Point) => voisins.filter((q) => { const [X, Y] = piedDe(q), k = echelleDe(q), h = q.matches('.couche') ? 24 : hautDe(q); return Math.abs(X - x - dx * s) < demi * s + 20 * k && pied + (dy + 26) * s > Y - h * k && pied + (dy - 8) * s < Y + 6 * k; }).length + 9 * dits.filter(([X, Y]) => Math.abs(X - dx) < demi + 20 && Math.abs(Y - dy) < UNE_LIGNE).length;
  const lisibles = vue?.champ.clientWidth ? places.filter(([dx, dy]) => {
    const { cadre, coin, k, champ, libre } = vue;
    const px = cadre.offsetLeft + (x + dx * s - coin.x) * k - champ.scrollLeft;
    const py = cadre.offsetTop + (pied + dy * s - coin.y) * k - champ.scrollTop;
    return px - demi * s * k >= libre.gauche && px + demi * s * k <= libre.droite && py >= MONTEE * s * k && py + 30 * s * k <= libre.bas;
  }) : [];
  return (lisibles.length ? lisibles : places).reduce((mieux, p) => (ecrit(p) < ecrit(mieux) ? p : mieux));
}
/** Ce que la vue montre de `el` qui enrage, le pied en `pied` : lui, et de la place au-dessus de sa tête. */
export const deSesPiedsASaRage = (el: HTMLElement, [x, y]: Point): Point[] => [[x, y], [x, Math.min(y, y + TETE / 2 - (hautDe(el) + 10) * echelleDe(el))]];
/** Ceux que frôle au passage un bien plus grand qu'eux, `el`, le long de `chemin`, ses pieds d'une case à l'autre : à quel rang du chemin, de quel côté il vient, et de combien ils doivent s'écarter de sa route pour qu'il passe. */
export function bouscules(el: HTMLElement, chemin: readonly Point[], autres: Iterable<HTMLElement>): { q: HTMLElement; i: number; dx: number; ecart: Point }[] {
  const s = echelleDe(el);
  return [...autres].flatMap((q) => {
    const k = echelleDe(q), [X, Y] = piedDe(q), loin = chemin.map(([x, y]) => Math.hypot(x - X, 2 * (y - Y))), i = loin.indexOf(Math.min(...loin));
    if (q === el || s <= 1.25 * k || q.matches('.couche, .sorti') || i <= 0 || i >= chemin.length - 1 || loin[i] >= 30 * (s + k)) return [];
    /** Au sol, où un cercle est rond : le travers de la route, du côté où il se tient déjà, sinon derrière. */
    const [[ax, ay], [bx, by]] = [chemin[i - 1], chemin[i + 1]], l = Math.hypot(bx - ax, 2 * (by - ay)) || 1, travers: Point = [(2 * (ay - by)) / l, (bx - ax) / l], cote = (X - chemin[i][0]) * travers[0] + 2 * (Y - chemin[i][1]) * travers[1];
    const sens = Math.abs(cote) > 1 ? Math.sign(cote) : travers[1] > 0 ? -1 : 1, d = 30 * (s + k) - Math.abs(cote);
    return [{ q, i, dx: chemin[i][0] - X || -1, ecart: [sens * travers[0] * d, (sens * travers[1] * d) / 2] }];
  });
}
/** Ce que l'écran de combat annonce d'un coup d'arme porté sur une figure de son propre camp (`Coup.allie`), `null` pour tout autre
 *  coup : le fait (`flash`, s'il touche), et pour ruban la ligne rédigée de ce coup, seule à en dire la cause (tir
 *  dévié…). */
export function annonceDuCoupSurUnAllie(c: Coup): { flash: string | null; ruban: string } | null {
  const ruban = c.coup && redigerLEntree(c.coup);
  if (!c.allie || c.genre === 'spell' || c.de === c.vers || !ruban) return null;
  return { flash: c.touche ? 'Touche un allié !' : null, ruban };
}
/** Ce qui emporte `de` contre `vers`, l'un des siens, au moment du `pas` : le geste d'une Psychologie qu'il porte. */
export function emporteContreLesSiens(de: string, vers: string, { plateau, marques }: Pick<Pas, 'plateau' | 'marques'>): DuGeste | null {
  const camp = (id: string) => plateau.find((c) => c.id === id)?.camp, mal = (marques[de] ?? []).find(({ id }) => id.kind === 'psychologie');
  return mal && de !== vers && camp(de) === camp(vers) ? { quoi: 'geste', de, entite: mal.id, couleur: mal.couleur, rendu: null, cause: null, vers: null } : null;
}
/** De combien un mot passe au-dessus de la jauge de qui harangue : son arme levée se voit. */
export const L_ARME_LEVEE = 34;
/** L'action de qui change d'armes. */
export const changeDArmes = (e: Effet): e is DuGeste => e.quoi === 'geste' && actionDeLEntite(e.entite)?.run === 'prendreLaPanoplie';
/** Le mot d'un geste : l'arme qu'il sort, ou le nom de son entité. */
export const motDuGeste = (e: DuGeste, pas: Pas): string => (changeDArmes(e) ? pas.plateau.find(({ id }) => id === e.de)?.portee?.portees.find(({ point }) => point === 'main')?.label : undefined) ?? libelleDeLaSource({ entite: e.entite });
/** Le moins qu'on fasse de chemin sur ses jambes pour céder sa place : deux pas qui se voient. */
const DEUX_PAS_M = 2.6;
/** Le pas de qui fait de la place à un autre. */
const PAS_DE_COTE_MS = 320, GLISSE_MS = 150;
/** Où un pion a le pied, et son rang de profondeur. */
type PlaceTenue = { pied: Point; rang: string };
/** Où sont les `figures`, avant que le pas suivant les pose. */
export const placesDe = (figures: Iterable<HTMLElement>): Map<HTMLElement, PlaceTenue> => new Map([...figures].map((el) => [el, { pied: piedDe(el), rang: el.style.zIndex }]));
/** Ceux des `places` que ce pas a posés ailleurs sans dire leur chemin, sauf ceux qu'il `mene`, y vont d'un pas, ou d'un glissement pour qui `part` aussitôt ailleurs, à l'instant `quand` de chacun, sur un sol à cases où un cercle est deux fois plus large que haut. */
export function laisserLaPlace(places: ReadonlyMap<HTMLElement, PlaceTenue>, mene: ReadonlySet<string>, part: string | null, { centre }: Pick<Plateau, 'centre'>, metresParCase: number, vitesse: number, quand: (bougent: ReadonlySet<string>) => (id: string) => number, plusTard: (ms: number, f: () => void) => void): void {
  const [[ax, ay], [bx, by]] = [centre(0, 0, 1, 0), centre(1, 0, 1, 0)], metre = Math.hypot(bx - ax, 2 * (by - ay)) / metresParCase;
  const bougent = [...places].flatMap(([el, { pied: [x, y], rang }]) => {
    const [X, Y] = piedDe(el), metres = Math.hypot(X - x, 2 * (Y - y)) / metre;
    return metres < 0.2 || mene.has(el.dataset.id!) || !estJoue(el) || !el.isConnected ? [] : [{ el, metres, rang, dx: X - x, dy: Y - y }];
  }), de = quand(new Set(bougent.map(({ el }) => el.dataset.id!)));
  for (const { el, metres, rang, dx, dy } of bougent) {
    const glisse = el.dataset.id === part, ms = glisse ? GLISSE_MS : PAS_DE_COTE_MS * Math.max(1, metres / 3), t0 = de(el.dataset.id!), { left, top, zIndex } = el.style;
    el.style.transition = 'none';
    el.animate([{ left: `${parseFloat(left) - dx}px`, top: `${parseFloat(top) - dy}px` }, { left, top }], { duration: ms / vitesse, delay: t0 / vitesse, easing: 'ease-in-out', fill: 'backwards' });
    /** Il passe devant un autre, ou derrière, à mi-chemin. */
    if (rang !== zIndex) el.animate([{ zIndex: rang }, { zIndex: rang }], { duration: ms / 2 / vitesse, delay: t0 / vitesse, fill: 'backwards' });
    if (!glisse) plusTard(t0, () => courir(el, [[ms, Math.max(DEUX_PAS_M, metres), dx]], 0, vitesse));
  }
}
/** Les figurines du calque des pions `calque`, par id de pion : ses enfants `.pion` (`poserLePas`). */
export const figuresDuCalque = (calque: HTMLElement): Map<string, HTMLElement> =>
  new Map([...calque.children].flatMap((el) => (el instanceof HTMLElement && el.classList.contains('pion') ? [[el.dataset.id!, el] as const] : [])));

/** Ce dont un pion hors du plan montré passe derrière les autres. */
const RANGS_DU_PLAN = 1e6;

/** Pose le pion `el` à sa `place`, à l'étage `z`. */
export function poserALaPlace(el: HTMLElement, place: ReturnType<typeof placeDuPion>, z: number): void {
  Object.assign(el.dataset, { px: String(place.px), py: String(place.py), rang: String(place.rang), z: String(z) });
  el.style.left = `${place.gauche}px`;
  el.style.top = `${place.haut}px`;
}

/** Estompe le pion `el` derrière les autres si la coupe ne montre pas son étage (`SolDuCombat.auPlan`), et le range à sa
 *  profondeur. */
export function poserAuPlan(sol: SolDuCombat, el: HTMLElement): void {
  const horsPlan = sol.auPlan?.(Number(el.dataset.z)) === false;
  el.classList.toggle('hors-plan', horsPlan);
  el.style.zIndex = String(Number(el.dataset.rang) - (horsPlan ? RANGS_DU_PLAN : 0));
}
