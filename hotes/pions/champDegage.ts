/**
 * CE QUE LE CHAMP DE BATAILLE LAISSE VOIR sous le chrome du combat, ce qu'en prennent la main, l'ordre des tours, la Chronique et la fenêtre d'un jet, et comment il glisse d'une place à l'autre.
 */
import { TH, TW } from '../../src/geometry/iso';
import { adoucie } from '../kit/peinture';
import type { zoomDuChamp } from '../kit/gestes';
import { ouvertureDuPlateau, PLUS_PRES, TETE, type SolDuCombat } from './plateau';
import { type Point } from '../kit/animation/trace';
import { ECHELLE_DES_FIGURINES } from './piecesDuPlateau';

/** La droite du champ `champ` que couvre la fenêtre d'un jet posée au bord de l'écran. */
export function droiteCouverte(champ: HTMLElement, scene: Element | null): number {
  const cadre = champ.getBoundingClientRect(), panneau = scene?.querySelector<HTMLElement>('.main .gs-fenetre > .gs-panneau')?.getBoundingClientRect();
  return panneau && panneau.width && panneau.left > cadre.left + cadre.width / 2 ? Math.max(0, cadre.right - panneau.left) : 0;
}

/** La même, ou la colonne qu'y tient la Chronique. */
function droitePrise(champ: HTMLElement, scene: Element | null): number {
  const cadre = champ.getBoundingClientRect(), journal = scene?.querySelector<HTMLElement>('#journal')?.getBoundingClientRect();
  return Math.max(droiteCouverte(champ, scene), journal && journal.width && journal.width < cadre.width / 3 && journal.left > cadre.left + cadre.width / 2 && journal.bottom > cadre.top + cadre.height / 3 ? cadre.right - journal.left : 0);
}

/** Le bas du champ `champ` que la main laisse voir, depuis son haut : au-dessus d'elle quand elle est au pied de l'écran,
 *  sinon de sa barre ou de sa fenêtre, tout entier quand celle-ci en tient la droite (`droiteCouverte`). */
export function basDegage(champ: HTMLElement, scene: Element | null): number {
  if (droiteCouverte(champ, scene)) return champ.clientHeight;
  const cadre = champ.getBoundingClientRect();
  const mains = [...(scene?.querySelectorAll('.main, .attente-du-tour') ?? [])];
  const rect = (piece: string) => mains.map((m) => m.querySelector(piece)).find((e) => e !== null);
  const main = rect('[data-piece="socle"], #jet')?.closest(':is(.main, .attente-du-tour)')?.getBoundingClientRect(), barre = rect('[data-piece="socle"], #jet, .gs-fenetre > .gs-panneau')?.getBoundingClientRect();
  const pose = main && main.top > cadre.top ? main : barre;
  return pose?.height ? pose.top - cadre.top : champ.clientHeight;
}

/** La gauche du champ `champ` que l'ordre des tours couvre, quand il en tient la colonne. */
export function gaucheCouverte(champ: HTMLElement, scene: Element | null): number {
  const cadre = champ.getBoundingClientRect(), ordre = scene?.querySelector<HTMLElement>('.scene-fixe #ordre')?.getBoundingClientRect();
  return ordre && ordre.width && ordre.width < Math.min(ordre.height, cadre.width / 2) ? Math.max(0, ordre.right - cadre.left) : 0;
}

/** Le `champ` qui défile et le `cadre` du plateau qu'il montre, à l'échelle `k`, son `coin` haut gauche au repère du plateau. */
export interface Fenetre { champ: HTMLElement; cadre: HTMLElement; k: number; coin: { x: number; y: number }; libre: Libre }
/** Ce que la main, l'ordre et la Chronique laissent voir du champ, depuis son coin haut gauche. */
interface Libre { gauche: number; droite: number; bas: number }
/** Ce que la scène laisse voir du champ `champ` à cet instant ; rien d'un champ sans largeur. */
export const libreDuChamp = (champ: HTMLElement, scene: Element | null): Libre => (champ.clientWidth ? { gauche: gaucheCouverte(champ, scene), droite: champ.clientWidth - droitePrise(champ, scene), bas: basDegage(champ, scene) } : { gauche: 0, droite: 0, bas: 0 });
/** L'emprise des pieds `pieds` tient-elle dans ce que la main laisse voir du champ, à une demi-case de ses bords ? */
export function tientAuChamp({ k, libre: { gauche, droite, bas } }: Fenetre, pieds: readonly Point[]): boolean {
  const { emprise: e } = ouvertureDuPlateau(pieds, { largeur: droite - gauche, hauteur: bas });
  return (e.largeur - TW) * k <= droite - gauche && (e.hauteur - TH) * k <= bas;
}
/** Où défile le champ pour montrer les pieds `pieds` au milieu de ce que la main en laisse voir : l'ensemble s'il y tient (`tientAuChamp`),
 *  sinon les premiers ; `null` sans largeur. */
export function defilementPour(f: Fenetre, pieds: readonly Point[]): { left: number; top: number } | null {
  const { champ, cadre, k, coin, libre: { gauche: couverte, droite, bas: hauteur } } = f, largeur = droite - couverte;
  if (!champ.clientWidth) return null;
  const { emprise: e } = ouvertureDuPlateau(pieds, { largeur, hauteur });
  if (pieds.length > 1 && !tientAuChamp(f, pieds)) return defilementPour(f, pieds.slice(0, -1));
  return { left: cadre.offsetLeft + (e.x + e.largeur / 2 - coin.x) * k - couverte - largeur / 2, top: cadre.offsetTop + (e.y + e.hauteur / 2 - coin.y) * k - hauteur / 2 };
}
/** Où va la vue qui glisse, `null` quand elle est posée : un autre glissement la remplace. */
let enRoute: { left: number; top: number } | null = null;
/** Le milieu de la figurine de ce pied est-il dans ce que la main laisse voir du champ, à `marge` de ses bords, en part de lui, là où va la vue, ou à cette place ? */
export function seVoit({ champ, cadre, k, coin, libre: { gauche: couverte, droite, bas } }: Fenetre, [px, py]: Point, marge: number, { left, top }: { left: number; top: number } = enRoute ?? { left: champ.scrollLeft, top: champ.scrollTop }): boolean {
  const gauche = cadre.offsetLeft + (px - coin.x) * k - left, haut = cadre.offsetTop + (py - TETE / 2 - coin.y) * k - top, [dx, dy] = [marge * (droite - couverte), marge * bas];
  return gauche >= couverte + dx && gauche <= droite - dx && haut >= dy && haut <= bas - dy;
}
/** De quoi tenir en vue qui court, quand la vue le devance : une place du champ, ramenée où sa figurine reste à `marge` de ses bords, en reprenant progressivement la marge qui manque au départ. */
export function tenirEnVue({ champ, cadre, k, coin, libre: { gauche: couverte, droite, bas } }: Fenetre, marge: number, depart: Point): (la: { left: number; top: number }, pied: Point, reprise?: number) => { left: number; top: number } {
  const au = ([px, py]: Point): Point => [cadre.offsetLeft + (px - coin.x) * k, cadre.offsetTop + (py - TETE / 2 - coin.y) * k], [x0, y0] = au(depart);
  const x = x0 - champ.scrollLeft, y = y0 - champ.scrollTop;
  return ({ left, top }, pied, reprise = 0) => {
    const borner = (vise: number, position: number, depart: number, de: number, a: number) => {
      const m = marge * (a - de), manque = 1 - reprise;
      const g = de + m - Math.max(0, de + m - depart) * manque, d = a - m + Math.max(0, depart - a + m) * manque;
      return Math.max(position - d, Math.min(position - g, vise));
    };
    const [px, py] = au(pied);
    return { left: borner(left, px, x, couverte, droite), top: borner(top, py, y, 0, bas) };
  };
}
/** Où défile le champ pour montrer ensemble les pieds `garde` et `vers` s'ils y tiennent, à `serre` de ses bords ; sinon au plus près de `vers` sans que `garde` le quitte, à `marge` d'eux. */
export function auBordDuChamp(f: Fenetre, garde: Point, vers: Point, marge: number, serre: number): { left: number; top: number } | null {
  const eux = defilementPour(f, [garde, vers]), de = defilementPour(f, [garde]), a = defilementPour(f, [vers]);
  if (!eux || !de || !a || [garde, vers].every((p) => seVoit(f, p, serre, eux))) return eux;
  const aLaPart = (k: number) => ({ left: de.left + (a.left - de.left) * k, top: de.top + (a.top - de.top) * k });
  return aLaPart([1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1].find((k) => seVoit(f, garde, marge, aLaPart(k))) ?? 0);
}

/** Le pied qui centre les deux figurines et la montée du chiffre. Si le tir déborde, on garde
 *  l’auteur à la visée et on rejoint la cible pendant le vol. */
export function cadreDuTir(f: Fenetre, de: Point, vers: Point, hautDuChiffre: number, enVol: boolean, hauteurAuteur = TETE): { pieds: readonly Point[]; vise: boolean } | null {
  const { k, libre: { gauche, droite, bas } } = f;
  const haut = vers[1] - Math.max(TETE, hautDuChiffre), sommet = Math.min(de[1] - Math.max(TETE, hauteurAuteur), haut), pied = Math.max(de[1], vers[1]);
  const tient = (Math.abs(vers[0] - de[0]) + TW) * k <= droite - gauche && (pied - sommet + TH) * k <= bas;
  const aLAbri = ([x, y]: Point, h: number) => seVoit(f, [x, y - h + TETE / 2], 0.12) && seVoit(f, [x, y + TETE / 2], 0.18);
  if (tient && (enVol || (aLAbri(de, Math.max(TETE, hauteurAuteur)) && aLAbri(vers, vers[1] - haut)))) return null;
  if (!tient && !enVol) return { pieds: [de, vers], vise: true };
  const x = tient ? (de[0] + vers[0]) / 2 : vers[0];
  const y = tient ? sommet + pied : haut + vers[1];
  return { pieds: [[x, (y + TETE) / 2]], vise: false };
}

/** Au-delà de tant de pixels, la vue part ailleurs. */
const AILLEURS_PX = 90;
/** Arrête la vue où elle est. */
export function arreterLaVue(): void { enRoute = null; }
/** Le `champ` glisse jusqu'à `la` en `ms` millisecondes, ou s'y pose sans elles ; `quitter` quand il part ailleurs. */
export function glisserVers(champ: HTMLElement, la: { left: number; top: number }, ms: number, quitter: () => void): void {
  const debut = performance.now(), borne = (x: number, max: number) => Math.max(0, Math.min(max, x));
  const de = { left: champ.scrollLeft, top: champ.scrollTop }, a = { left: borne(la.left, champ.scrollWidth - champ.clientWidth), top: borne(la.top, champ.scrollHeight - champ.clientHeight) };
  if (ms && enRoute && Math.hypot(a.left - enRoute.left, a.top - enRoute.top) < 2) return;
  enRoute = ms ? a : null;
  if (!ms) { champ.scrollTo({ ...la, behavior: 'instant' }); return; }
  if (Math.hypot(a.left - de.left, a.top - de.top) > AILLEURS_PX) quitter();
  const image = () => {
    if (enRoute !== a) return;
    if (!champ.isConnected) return arreterLaVue();
    const u = Math.min(1, (performance.now() - debut) / ms), k = adoucie(u);
    champ.scrollTo({ left: de.left + (a.left - de.left) * k, top: de.top + (a.top - de.top) * k, behavior: 'instant' });
    if (u < 1) requestAnimationFrame(image); else enRoute = null;
  };
  image();
}

/** Pose le haut du champ sous l'ordre des tours de la scène fixe quand il tient la largeur de l'écran, en haut de l'écran sous un
 *  `recit`, sans bouger ce que le champ montre. */
export function poserLeChampSousLOrdre(champ: HTMLElement, scene: Element | null, recit: boolean): void {
  const cadre = champ.parentElement!.getBoundingClientRect();
  const rect = (s: string) => scene?.querySelector<HTMLElement>(s)?.getBoundingClientRect();
  const ordre = rect('.scene-fixe #ordre'), chrome = rect('.chrome-du-combat');
  const haut = ordre && chrome && !recit && ordre.width > cadre.width / 2 ? Math.max(0, Math.round(Math.min(ordre.bottom, chrome.bottom) - cadre.top)) : 0;
  const avant = champ.offsetTop;
  if (haut === avant) return;
  champ.style.top = `${haut}px`;
  champ.scrollTop += haut - avant;
}

/** Cadre le plateau `plateau` dans son cadre `cadrePlateau` au zoom `zoom` de son champ : à l'échelle de son ouverture
 *  dans le champ (`ouvertureDuPlateau`), fois le cran du joueur, et le champ défile jusqu'au milieu de l'emprise des
 *  pions, dans la part que la main (`basDegage`) et l'ordre (`gaucheCouverte`) laissent voir ; quand elle n'y tient pas, jusqu'au milieu de celle du groupe,
 *  ou de ceux du groupe qui y tiennent autour de celui que le joueur place (`.en-main`), sinon du premier. */
export function cadrerLePlateau(cadrePlateau: HTMLElement, { cadrage: { x, y }, recul }: SolDuCombat, zoom: ReturnType<typeof zoomDuChamp>, scene: Element | null): void {
  const champ = cadrePlateau.parentElement!, gauche = gaucheCouverte(champ, scene);
  const entier = { largeur: champ.clientWidth - gauche, hauteur: champ.clientHeight }, vu = { ...entier, hauteur: basDegage(champ, scene) }, bornes = { loin: recul.ouverture / ECHELLE_DES_FIGURINES, pres: PLUS_PRES };
  const pieds = (pions: string) => [...cadrePlateau.querySelectorAll<HTMLElement>(`.pions > ${pions}`)].map((el): Point => [Number(el.dataset.px), Number(el.dataset.py)]);
  const tous = ouvertureDuPlateau(pieds('.pion'), entier, bornes), groupe = pieds('.pion.camp-groupe');
  const k = zoom.cadrer(tous.k);
  const tient = tous.emprise.largeur * k <= vu.largeur && tous.emprise.hauteur * k <= vu.hauteur;
  const [centre] = [...pieds('.pion.camp-groupe.en-main'), ...groupe], ecart = ([px, py]: Point): number => Math.hypot(px - centre[0], py - centre[1]);
  const proches = [...groupe].sort((a, b) => ecart(a) - ecart(b));
  const reste = (n: number): ReturnType<typeof ouvertureDuPlateau> => {
    const vue = ouvertureDuPlateau(proches.slice(0, n), vu, bornes);
    return n > 1 && (vue.emprise.largeur * k > vu.largeur || vue.emprise.hauteur * k > vu.hauteur) ? reste(n - 1) : vue;
  };
  const { emprise } = tient || !groupe.length ? tous : reste(proches.length);
  champ.scrollLeft = cadrePlateau.offsetLeft + (emprise.x + emprise.largeur / 2 - x) * k - gauche - vu.largeur / 2;
  champ.scrollTop = cadrePlateau.offsetTop + (emprise.y + emprise.hauteur / 2 - y) * k - vu.hauteur / 2;
}
