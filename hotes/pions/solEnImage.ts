/**
 * LE SOL D'UNE SCÈNE EN IMAGE (MyEdO/game#7827) : le dessin du plateau, ses milliers de tracés et ses filtres, peint une fois
 * sur une toile que la vue déplace et agrandit sans le redessiner. La page n'en porte que la toile.
 */
import type { Boite } from '../kit/effets';
import { imageDuPlateau, type Plateau } from './plateau';

/** Ce que la toile compte de pixels au plus, sur un écran qui se touche et sur un autre : la mémoire d'un téléphone, et la limite
 *  d'une toile de Safari. */
const PIXELS_AU_PLUS = { doigt: 7e6, souris: 12e6 };

/** Le liseré de la zone jouable, propre au combat. */
const LISERE = /<path class="lisere"[^>]*\/>/;

/** Ce que pèse au plus le texte d'un morceau peint d'un coup : la page qu'un navigateur monte pour peindre un `<svg>` pèse cent
 *  fois ce texte, et celle d'un sol entier passe la mémoire d'un téléphone. */
const TEXTE_AU_PLUS = 160_000;

/** Le `<svg>` `svg` en morceaux à peindre l'un sur l'autre, chacun avec les seules définitions qu'il emploie. */
export function* morceauxDuSol(svg: string): Generator<string> {
  const racine = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
  const enTexte = (el: Element) => new XMLSerializer().serializeToString(el);
  const nommes = new Map([...racine.querySelectorAll('[id]')].map((el) => [el.id, el]));
  const ecrites = new Map<string, string>();
  const definir = (texte: string, prises: Set<string>): void => {
    for (const [, id] of texte.matchAll(/(?:url\(#|href="#)([^)"]+)/g)) {
      const el = nommes.get(id);
      if (!el || prises.has(id)) continue;
      prises.add(id);
      if (!ecrites.has(id)) ecrites.set(id, enTexte(el));
      definir(ecrites.get(id)!, prises);
    }
  };
  const tete = svg.slice(0, svg.indexOf('>') + 1);
  let corps = '', prises = new Set<string>();
  const clore = () => `${tete}<defs>${[...prises].map((id) => ecrites.get(id)).join('')}</defs>${corps}</svg>`;
  for (const el of racine.children) {
    if (el.localName === 'defs') continue;
    const texte = enTexte(el);
    if (corps && corps.length + texte.length > TEXTE_AU_PLUS) {
      yield clore();
      [corps, prises] = ['', new Set()];
    }
    corps += texte;
    definir(texte, prises);
  }
  yield clore();
}

/** Peint l'image du `<svg>` `svg` sur toute la toile de `trait`. */
async function peindre(trait: CanvasRenderingContext2D, svg: string): Promise<void> {
  const image = new Image();
  const adresse = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    image.src = adresse;
    await image.decode();
    trait.drawImage(image, 0, 0, trait.canvas.width, trait.canvas.height);
  } finally {
    image.src = '';
    URL.revokeObjectURL(adresse);
  }
}

/** Une toile de `largeur` × `hauteur` pixels où se peint ce que `boite` couvre du plateau `plateau`. */
async function toileDuSol(plateau: Plateau, boite: Boite, largeur: number, hauteur: number): Promise<HTMLCanvasElement> {
  const toile = Object.assign(document.createElement('canvas'), { width: largeur, height: hauteur });
  const trait = toile.getContext('2d');
  if (!trait) throw new Error('aucune toile à dessiner');
  for (const morceau of morceauxDuSol(imageDuPlateau(plateau, boite, largeur, hauteur).replace(LISERE, ''))) await peindre(trait, morceau);
  return toile;
}

/** Ce que l'image d'un lieu en montre, en cotes du plateau, autour de la case regardée, et sa taille en pixels. */
const VUE_D_UN_LIEU = { largeur: 640, hauteur: 520, pixels: 320 };

/** L'image du plateau `plateau` autour du point (px, py), à une adresse que la page montre où elle veut. MyEdO/game#7875 */
export async function lieuEnImage(plateau: Plateau, [px, py]: readonly [number, number]): Promise<string> {
  const { largeur, hauteur, pixels } = VUE_D_UN_LIEU;
  const toile = await toileDuSol(plateau, { x: px - largeur / 2, y: py - 0.62 * hauteur, largeur, hauteur }, pixels, Math.round((pixels * hauteur) / largeur));
  const adresse = toile.toDataURL('image/webp', 0.8);
  retirerLeSolEnImage(toile);
  return adresse;
}

/** La toile du plateau `plateau`, à `echelle` pixels par cote au plus, à sa place dans son repère. */
export async function solEnImage(plateau: Plateau, echelle: number): Promise<HTMLCanvasElement> {
  const { x, y, largeur, hauteur } = plateau.boite;
  const k = Math.min(echelle, Math.sqrt(PIXELS_AU_PLUS[matchMedia('(pointer: coarse)').matches ? 'doigt' : 'souris'] / (largeur * hauteur)));
  const toile = await toileDuSol(plateau, plateau.boite, Math.round(largeur * k), Math.round(hauteur * k));
  toile.className = 'sol-en-image';
  Object.assign(toile.style, { left: `${x}px`, top: `${y}px`, width: `${largeur}px`, height: `${hauteur}px` });
  return toile;
}

/** Le dessin du plateau `plateau`, pour le navigateur qui n'en peint pas l'image. */
export const solEnDessin = ({ svg }: Plateau): Element =>
  document.importNode(new DOMParser().parseFromString(svg, 'text/html').body.children[0], true);

/** Retire la toile `toile` et rend sa mémoire sur-le-champ : Safari la garde tant qu'elle a une taille. */
export function retirerLeSolEnImage(toile: HTMLCanvasElement): void {
  toile.remove();
  Object.assign(toile, { width: 0, height: 0 });
}
