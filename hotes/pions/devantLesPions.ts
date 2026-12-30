/**
 * DEVANT LES PIONS (#5217) : ce qui se dresse devant une figurine repasse sur elle à demi, sans couvrir sa jauge.
 */
import type { CombattantProjete } from '../../src/hote/formesDeLaProjection';
import { poserLeDessin } from '../kit/pose';
import { CADRE, empriseDeLaFigurine, hauteurDeLaFigurine } from './figures';
import { auxIdsPropres, type SolDuCombat } from './plateau';

/** Ce que le cadre d'une figurine descend sous son pied. */
const CADRE_SOUS_LE_PIED = CADRE.hauteur + CADRE.y;
/** La place de la jauge d'un pion et de sa marque d'actif au-dessus de sa tête (`.pv-fig`, `pions.css`), en unités de la figurine. */
const JAUGE = { demi: 21, dessus: 42, dessous: 6 };

/** Les cadres posés devant les pions (`poserCeQuiCache`), par pion, et le dessin de chacun. */
const devantures = new WeakMap<HTMLElement, { cadre: SVGSVGElement; dessin: string }>();

/** Retire le cadre posé devant le pion `el`. */
export function retirerCeQuiCache(el: HTMLElement): void {
  devantures.get(el)?.cadre.remove();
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
  const dessin = sol.devant?.(x, y, c.empreinte, z, boite) ?? '';
  const avant = devantures.get(el);
  if (!dessin) {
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
  devantures.set(el, { cadre, dessin });
  cadre.setAttribute('viewBox', `${boite.x} ${boite.y} ${boite.largeur} ${boite.hauteur}`);
  const tete = (hauteur - CADRE_SOUS_LE_PIED - hauteurDeLaFigurine(c)) * echelle;
  const [g, d] = [boite.largeur / 2 - JAUGE.demi * echelle, boite.largeur / 2 + JAUGE.demi * echelle];
  const [h, b] = [tete - JAUGE.dessus * echelle, tete - JAUGE.dessous * echelle];
  Object.assign(cadre.style, {
    left: `${boite.x}px`, top: `${boite.y}px`, width: `${boite.largeur}px`, height: `${boite.hauteur}px`, zIndex: el.style.zIndex,
    clipPath: `path(evenodd, "M0,0H${boite.largeur}V${boite.hauteur}H0ZM${g},${h}H${d}V${b}H${g}Z")`,
  });
}
