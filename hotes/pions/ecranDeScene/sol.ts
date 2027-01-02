/** Le sol de la scène : son image, peinte une à la fois, et le décor d'un lieu où le groupe n'est pas. */
import { terrainDeLaScene } from '../../../src/hote/projection';
import { poserLePas } from '../animationDuCoup';
import type { Plateau, SolDuCombat } from '../plateau';
import { retirerLeSolEnImage, solEnDessin, solEnImage } from '../solEnImage';
import { zoom } from './cadrage';
import type { Decor, Etat, SceneMontee } from './scene';

/** Vrai d'un sol dessiné d'un `<svg>` : la ville vue de haut se peint elle-même. */
const estDessine = (sol: SolDuCombat): sol is Plateau => 'svg' in sol;

/** Peint le sol montré, celui de la scène `scene`, une image à la fois, et la pose à la place de la précédente ; celle d'une
 *  autre scène se retire d'abord, et le plateau attend la sienne. Un navigateur qui n'en peint pas reçoit le dessin. */
export const peindreLeSol = async (s: SceneMontee, scene: string) => {
  if (!('decode' in HTMLImageElement.prototype)) return;
  const quitter = () => {
    for (const toile of s.plateau.querySelectorAll<HTMLCanvasElement>(':scope > .sol-en-image')) retirerLeSolEnImage(toile);
    s.plateau.querySelector(':scope > .plateau-sol')?.remove();
  };
  if (scene !== s.scenePeinte) {
    quitter();
    s.champ.classList.add('se-peint');
    s.scenePeinte = scene;
  }
  if (s.sePeint) return;
  s.sePeint = true;
  while (s.peint !== s.sol) {
    const voulu = s.sol;
    if (!voulu || !estDessine(voulu)) break;
    const image = await solEnImage(voulu, zoom(s) * devicePixelRatio).catch(() => null);
    if (s.sol !== voulu) continue;
    quitter();
    s.plateau.prepend(image ?? solEnDessin(voulu));
    s.peint = voulu;
  }
  s.sePeint = false;
  s.champ.classList.remove('se-peint');
};

/** Pose le décor `decor` sans personne ni nom, la vue en son milieu. */
export const poserUnDecor = (s: SceneMontee, decor: Decor, catalogue: Etat['catalogue']): void => {
  if (s.horsScene?.decor !== decor || s.horsScene.catalogue !== catalogue) s.horsScene = { decor, catalogue, terrain: terrainDeLaScene(decor, catalogue) };
  const { terrain } = s.horsScene;
  s.parle = false;
  s.meneur = '';
  s.porteurs = new Map();
  s.marche?.arreter();
  s.figures = new Map();
  s.seuils = [];
  s.etiquettes = [];
  s.noms.replaceChildren();
  s.sorties.replaceChildren();
  s.sol = poserLePas(s.plateau, { plateau: [], marques: {}, terrain, actif: null }, { dessine: false });
  const { x, y, largeur, hauteur } = s.sol.cadrage;
  s.regard = [x + largeur / 2, y + hauteur / 2];
  s.champ.classList.add('tout-de-suite');
};
