/**
 * DEVANT LES PIONS (#5217) : ce qui se dresse devant une figurine repasse sur elle à demi, sans couvrir sa jauge.
 */
import type { CombattantProjete } from '../../src/hote/formesDeLaProjection';
import { TH, TW } from '../../src/geometry/iso';
import { poserLeDessin } from '../kit/pose';
import { CADRE, empriseDeLaFigurine, hauteurDeLaFigurine } from './figures';
import { auxIdsPropres, type SolDuCombat } from './plateau';

/** Ce que le cadre d'une figurine descend sous son pied. */
const CADRE_SOUS_LE_PIED = CADRE.hauteur + CADRE.y;
/** La place de la jauge d'un pion et de sa marque d'actif au-dessus de sa tête (`.pv-fig`, `pions.css`), en unités de la figurine. */
const JAUGE = { demi: 21, dessus: 42, dessous: 6 };

/** Les cadres posés devant les pions (`poserCeQuiCache`), par pion, et le dessin de chacun. */
const devantures = new WeakMap<HTMLElement, { cadre: SVGSVGElement; dessin: string; appuis: Map<SVGGElement, SVGEllipseElement> }>();

/** Un seul masque par pan, une trouée par socle. Le sol, ses ombres et ses motifs restent ceux du plateau. */
function degagerLePied(pan: SVGGElement): SVGEllipseElement {
  const plateau = pan.ownerSVGElement!;
  const defs = plateau.querySelector(':scope > defs')!;
  const id = `${pan.id}-appui`;
  let masque = defs.querySelector(`#${id}`);
  if (!masque) {
    masque = document.createElementNS('http://www.w3.org/2000/svg', 'mask');
    masque.id = id;
    const [x, y, largeur, hauteur] = plateau.getAttribute('viewBox')!.split(' ').map(Number);
    poserLeDessin(masque, `<radialGradient id="${id}-fondu"><stop offset=".58" stop-opacity=".94"/><stop offset="1" stop-opacity="0"/></radialGradient><rect x="${x}" y="${y}" width="${largeur}" height="${hauteur}" fill="white"/>`);
    defs.append(masque);
    pan.setAttribute('mask', `url(#${id})`);
  }
  const trouee = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
  trouee.setAttribute('fill', `url(#${id}-fondu)`);
  masque.append(trouee);
  return trouee;
}

function refermer(pan: SVGGElement, trouee: SVGEllipseElement): void {
  const masque = trouee.parentElement!;
  trouee.remove();
  if (!masque.querySelector('ellipse')) {
    pan.removeAttribute('mask');
    masque.remove();
  }
}

/** Retire le cadre posé devant le pion `el`. */
export function retirerCeQuiCache(el: HTMLElement): void {
  const avant = devantures.get(el);
  avant?.cadre.remove();
  avant?.appuis.forEach((trouee, pan) => refermer(pan, trouee));
  devantures.delete(el);
}

/** Repasse sur le pion `el` du calque `calque`, posé sur `sol` à la case `pos`, ce qui s'y dresse devant lui
 *  (`SolDuCombat.devant`), à demi, à peine s'il est `actif` (`.devant`, `pions.css`), sans couvrir sa jauge ni sa marque d'actif. */
export function poserCeQuiCache(calque: HTMLElement, sol: SolDuCombat, el: HTMLElement, c: CombattantProjete, echelle: number, cle: string, actif: boolean): void {
  const [x, y, z] = c.pos!;
  const { largeur, hauteur } = empriseDeLaFigurine(c);
  const [px, py] = [Number(el.dataset.px), Number(el.dataset.py)];
  const enBas = CADRE_SOUS_LE_PIED * echelle;
  const boite = { x: px - (largeur * echelle) / 2, y: py + enBas - hauteur * echelle, largeur: largeur * echelle, hauteur: hauteur * echelle };
  const pans = new Set<SVGGElement>();
  const rx = Math.max(1.45 * TW, 58 * echelle), ry = Math.max(2.5 * TH, 48 * echelle), cy = py + TH / 2;
  const dessin = sol.devant?.(x, y, c.empreinte, z, boite, {
    x: px - rx, y: cy - ry, largeur: 2 * rx, hauteur: 2 * ry,
    degager(id) {
      const pan = calque.parentElement?.querySelector<SVGGElement>(auxIdsPropres(`#${id}`, cle));
      if (pan) pans.add(pan);
    },
  }) ?? '';
  const avant = devantures.get(el);
  if (!dessin && !pans.size) {
    retirerCeQuiCache(el);
    return;
  }
  const cadre = avant?.cadre ?? document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  if (!avant) {
    cadre.classList.add('devant');
    cadre.setAttribute('aria-hidden', 'true');
    calque.append(cadre);
  }
  if (avant?.dessin !== dessin) poserLeDessin(cadre, auxIdsPropres(dessin, cle));
  cadre.classList.toggle('de-l-actif', actif);
  const appuis = avant?.appuis ?? new Map<SVGGElement, SVGEllipseElement>();
  for (const [pan, trouee] of appuis) if (!pans.has(pan)) {
    refermer(pan, trouee);
    appuis.delete(pan);
  }
  for (const pan of pans) {
    const trouee = appuis.get(pan) ?? degagerLePied(pan);
    appuis.set(pan, trouee);
    trouee.setAttribute('cx', String(px));
    trouee.setAttribute('cy', String(cy));
    trouee.setAttribute('rx', String(rx));
    trouee.setAttribute('ry', String(ry));
  }
  devantures.set(el, { cadre, dessin, appuis });
  cadre.setAttribute('viewBox', `${boite.x} ${boite.y} ${boite.largeur} ${boite.hauteur}`);
  const tete = (hauteur - CADRE_SOUS_LE_PIED - hauteurDeLaFigurine(c)) * echelle;
  const [g, d] = [boite.largeur / 2 - JAUGE.demi * echelle, boite.largeur / 2 + JAUGE.demi * echelle];
  const [h, b] = [tete - JAUGE.dessus * echelle, tete - JAUGE.dessous * echelle];
  Object.assign(cadre.style, {
    left: `${boite.x}px`, top: `${boite.y}px`, width: `${boite.largeur}px`, height: `${boite.hauteur}px`, zIndex: el.style.zIndex,
    clipPath: `path(evenodd, "M0,0H${boite.largeur}V${boite.hauteur}H0ZM${g},${h}H${d}V${b}H${g}Z")`,
  });
}
