/**
 * LE SOL D'UNE SCÈNE EN IMAGE (MyEdO/game#7827) : le dessin du plateau, ses milliers de tracés et ses filtres, peint une fois
 * sur une toile que la vue déplace et agrandit sans le redessiner.
 */

/** Ce que la toile compte de pixels au plus : la mémoire d'un téléphone, sous la limite d'une toile de Safari. */
const PIXELS_AU_PLUS = 12e6;

/** La toile du dessin `sol`, à `echelle` pixels par cote du plateau au plus, à sa place dans le plateau. */
export async function solEnImage(sol: SVGSVGElement, echelle: number): Promise<HTMLCanvasElement> {
  const copie = sol.cloneNode(true) as SVGSVGElement;
  for (const el of copie.querySelectorAll('.lisere')) el.remove();
  const { width: { baseVal: { value: largeur } }, height: { baseVal: { value: hauteur } } } = sol;
  const k = Math.min(echelle, Math.sqrt(PIXELS_AU_PLUS / (largeur * hauteur)));
  const toile = Object.assign(document.createElement('canvas'), { className: 'sol-en-image', width: Math.round(largeur * k), height: Math.round(hauteur * k) });
  copie.setAttribute('width', String(toile.width));
  copie.setAttribute('height', String(toile.height));
  copie.removeAttribute('style');
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copie))}`;
  await image.decode();
  const trait = toile.getContext('2d');
  if (!trait) throw new Error('aucune toile à dessiner');
  trait.drawImage(image, 0, 0, toile.width, toile.height);
  Object.assign(toile.style, { left: sol.style.left, top: sol.style.top, width: `${largeur}px`, height: `${hauteur}px` });
  return toile;
}
