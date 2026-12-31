/**
 * CE QUE LE CHAMP DE BATAILLE LAISSE VOIR sous le chrome du combat, ce qu'en prennent la main, l'ordre des tours, la Chronique et la fenêtre d'un jet, et comment il glisse d'une place à l'autre.
 */
import { TH, TW } from '../../src/geometry/iso';
import { adoucie } from '../kit/peinture';
import type { Point } from '../kit/effets';
import { ouvertureDuPlateau, TETE } from './plateau';

/** La droite du champ `champ` que couvre la fenêtre d'un jet posée au bord de l'écran. */
function droiteCouverte(champ: HTMLElement, scene: Element | null): number {
  const cadre = champ.getBoundingClientRect(), panneau = scene?.querySelector<HTMLElement>('.main .gs-fenetre > .gs-panneau')?.getBoundingClientRect();
  return panneau && panneau.width && panneau.left > cadre.left + cadre.width / 2 ? Math.max(0, cadre.right - panneau.left) : 0;
}

/** La même, ou la colonne qu'y tient la Chronique. */
export function droitePrise(champ: HTMLElement, scene: Element | null): number {
  const cadre = champ.getBoundingClientRect(), journal = scene?.querySelector<HTMLElement>('#journal')?.getBoundingClientRect();
  return Math.max(droiteCouverte(champ, scene), journal && journal.width && journal.width < cadre.width / 3 && journal.left > cadre.left + cadre.width / 2 && journal.bottom > cadre.top + cadre.height / 3 ? cadre.right - journal.left : 0);
}

/** Le bas du champ `champ` que la main laisse voir, depuis son haut : au-dessus d'elle quand elle est au pied de l'écran,
 *  sinon de sa barre ou de sa fenêtre, tout entier quand celle-ci en tient la droite (`droiteCouverte`). */
export function basDegage(champ: HTMLElement, scene: Element | null): number {
  if (droiteCouverte(champ, scene)) return champ.clientHeight;
  const cadre = champ.getBoundingClientRect();
  const rect = (s: string) => scene?.querySelector<HTMLElement>(s)?.getBoundingClientRect();
  const main = rect(':is(.main, .attente-du-tour):has(#barre, #jet)'), barre = rect(':is(.main, .attente-du-tour) :is(#barre, #jet, .gs-fenetre > .gs-panneau)');
  return champ.clientHeight - (main && main.top > cadre.top ? cadre.bottom - main.top : barre?.height ?? 0);
}

/** La gauche du champ `champ` que l'ordre des tours couvre, quand il en tient la colonne. */
export function gaucheCouverte(champ: HTMLElement, scene: Element | null): number {
  const cadre = champ.getBoundingClientRect(), ordre = scene?.querySelector<HTMLElement>('#ordre')?.getBoundingClientRect();
  return ordre && ordre.width && ordre.width < Math.min(ordre.height, cadre.width / 2) ? Math.max(0, ordre.right - cadre.left) : 0;
}

/** Le `champ` qui défile et le `cadre` du plateau qu'il montre, à l'échelle `k`, son `coin` haut gauche au repère du plateau. */
export interface Fenetre { champ: HTMLElement; cadre: HTMLElement; scene: Element | null; k: number; coin: { x: number; y: number } }
/** Où défile le champ pour montrer les pieds `pieds` au milieu de ce que la main en laisse voir : l'ensemble s'il y tient, à une demi-case de ses bords,
 *  sinon les premiers ; `null` sans largeur. */
export function defilementPour(f: Fenetre, pieds: readonly Point[]): { left: number; top: number } | null {
  const { champ, cadre, scene, k, coin } = f;
  if (!champ.clientWidth) return null;
  const hauteur = basDegage(champ, scene), couverte = gaucheCouverte(champ, scene), largeur = champ.clientWidth - couverte - droitePrise(champ, scene), { emprise: e } = ouvertureDuPlateau(pieds, { largeur, hauteur });
  if (pieds.length > 1 && ((e.largeur - TW) * k > largeur || (e.hauteur - TH) * k > hauteur)) return defilementPour(f, pieds.slice(0, -1));
  return { left: cadre.offsetLeft + (e.x + e.largeur / 2 - coin.x) * k - couverte - largeur / 2, top: cadre.offsetTop + (e.y + e.hauteur / 2 - coin.y) * k - hauteur / 2 };
}
/** Où va la vue qui glisse, `null` quand elle est posée : un autre glissement la remplace. */
let enRoute: { left: number; top: number } | null = null;
/** Le milieu de la figurine de ce pied est-il dans ce que la main laisse voir du champ, à `marge` de ses bords, en part de lui, là où va la vue, ou à cette place ? */
export function seVoit({ champ, cadre, scene, k, coin }: Fenetre, [px, py]: Point, marge: number, { left, top }: { left: number; top: number } = enRoute ?? { left: champ.scrollLeft, top: champ.scrollTop }): boolean {
  const couverte = gaucheCouverte(champ, scene), droite = champ.clientWidth - droitePrise(champ, scene), bas = basDegage(champ, scene);
  const gauche = cadre.offsetLeft + (px - coin.x) * k - left, haut = cadre.offsetTop + (py - TETE / 2 - coin.y) * k - top, [dx, dy] = [marge * (droite - couverte), marge * bas];
  return gauche >= couverte + dx && gauche <= droite - dx && haut >= dy && haut <= bas - dy;
}
/** De quoi tenir en vue qui court, quand la vue le devance : une place du champ, ramenée où sa figurine reste à `marge` de ses bords, ou à ce qu'il en a au départ. */
export function tenirEnVue({ champ, cadre, scene, k, coin }: Fenetre, marge: number, depart: Point): (la: { left: number; top: number }, pied: Point) => { left: number; top: number } {
  const couverte = gaucheCouverte(champ, scene), droite = champ.clientWidth - droitePrise(champ, scene), bas = basDegage(champ, scene);
  const au = ([px, py]: Point): Point => [cadre.offsetLeft + (px - coin.x) * k, cadre.offsetTop + (py - TETE / 2 - coin.y) * k], [x0, y0] = au(depart);
  const bords = (place: number, de: number, a: number): Point => { const m = marge * (a - de); return [Math.min(de + m, place), Math.max(a - m, place)]; };
  const [g, d] = bords(x0 - champ.scrollLeft, couverte, droite), [h, b] = bords(y0 - champ.scrollTop, 0, bas);
  return ({ left, top }, pied) => { const [x, y] = au(pied); return { left: Math.max(x - d, Math.min(x - g, left)), top: Math.max(y - b, Math.min(y - h, top)) }; };
}
/** Où défile le champ pour montrer ensemble les pieds `garde` et `vers` s'ils y tiennent, à `serre` de ses bords ; sinon au plus près de `vers` sans que `garde` le quitte, à `marge` d'eux. */
export function auBordDuChamp(f: Fenetre, garde: Point, vers: Point, marge: number, serre: number): { left: number; top: number } | null {
  const eux = defilementPour(f, [garde, vers]), de = defilementPour(f, [garde]), a = defilementPour(f, [vers]);
  if (!eux || !de || !a || [garde, vers].every((p) => seVoit(f, p, serre, eux))) return eux;
  const aLaPart = (k: number) => ({ left: de.left + (a.left - de.left) * k, top: de.top + (a.top - de.top) * k });
  return aLaPart([1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1].find((k) => seVoit(f, garde, marge, aLaPart(k))) ?? 0);
}

/** Au-delà de tant de pixels, la vue part ailleurs. */
const AILLEURS_PX = 90;
/** Arrête la vue où elle est. */
export function arreterLaVue(): void { enRoute = null; }
/** Le `champ` glisse jusqu'à `la` en `ms` millisecondes, ou s'y pose sans elles ; `quitter` quand il part ailleurs. */
export function glisserVers(champ: HTMLElement, la: { left: number; top: number }, ms: number, quitter: () => void): void {
  const debut = performance.now(), borne = (x: number, max: number) => Math.max(0, Math.min(max, x));
  const de = { left: champ.scrollLeft, top: champ.scrollTop }, a = { left: borne(la.left, champ.scrollWidth - champ.clientWidth), top: borne(la.top, champ.scrollHeight - champ.clientHeight) };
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
