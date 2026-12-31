/**
 * La page des plateaux de combat des projets (#6458, `plateaux/index.html`, construite par `plateaux/construire.mjs`) :
 * chaque projet dans sa section, chaque scène sur sa carte, son libellé, son id, sa description, les lieux et les routes
 * de la carte du projet qui y entrent, et l'image de son plateau, fabriquée avec le site (`imagesDesPlateaux`) : un
 * plateau dessiné tient des milliers d'éléments, et une page qui en aligne épuise la mémoire d'un téléphone ; une
 * recherche filtre par libellé ou id. En mode « désigner », chaque carte ne montre que son dessin, son nom et sa
 * description, et se presse pour désigner son plateau à la page qui la monte (MyEdO/game#6549, MyEdO/game#7507).
 */
import { plateauxDesProjets, terrainDuPlateau, type PaquetLu, type PlateauDuProjet, type ProjetDesPlateaux } from '../../src/hote/plateauxDesProjets';
import { esc } from '../kit/kit';
import { outilDeScene } from '../kit/piecesDeScene';
import { brancherLaRecherche, carteDeLaPlanche, chercherSurLaPlanche, legendeDeLaPlanche, plancheDeScene, sectionDeLaPlanche } from '../kit/plancheDeScene';
import { dessinerLePlateau, plateauCadre } from './plateau';

/** La largeur d'un plateau sur sa carte, en pixels. */
const LARGEUR_DU_PLATEAU = 420;
/** Le dossier des images des plateaux du site, à côté de celui de chaque page (`deposerLesPlateaux`,
 *  `scripts/web/construire-le-site.mjs`). */
export const DOSSIER_DES_IMAGES = 'images-des-plateaux';
/** Le nom de l'image du plateau de la scène `scene` du projet `projet`. */
const fichierDeLImage = (projet: string, scene: string) => `${projet}--${scene}.jpg`;
/** Les noms d'entrées montrés sur une carte, au plus. */
const NOMS_MONTRES = 3;

/** Ce qui se lit quand aucun plateau ne répond à la recherche. */
const AUCUN = 'Aucun plateau ne porte ces mots.';

/** Le compte des `noms` sous `libelle`, et les premiers d'entre eux. */
const entrees = (libelle: string, noms: readonly string[]) =>
  `<small>${esc(`${libelle} (${noms.length})${noms.length ? ` : ${noms.slice(0, NOMS_MONTRES).join(', ')}${noms.length > NOMS_MONTRES ? '…' : ''}` : ''}`)}</small>`;

/** La carte du plateau d'une scène du projet `projet` : son dessin, son nom, sa description ; puis « Choisir » si la page
 *  `designe`, sinon son id, ses lieux et ses routes. */
function carte({ scene, lieux, routes }: PlateauDuProjet, projet: string, designe: boolean): string {
  const nom = scene.label ?? scene.id;
  const desc = scene.desc ? `<p>${esc(scene.desc)}</p>` : '';
  return carteDeLaPlanche({
    classe: 'plateau-de-projet', cherche: `${nom} ${designe ? scene.desc ?? '' : scene.id}`, attrs: `data-projet="${esc(projet)}" data-scene="${esc(scene.id)}"${designe ? ' data-designer' : ''}`,
    dessin: `<img class="vue" src="../${DOSSIER_DES_IMAGES}/${esc(fichierDeLImage(projet, scene.id))}" alt="" loading="lazy" decoding="async">`,
    legende: designe ? `<b>${esc(nom)}</b>${desc}${outilDeScene({ nom: 'Choisir', attrs: `aria-label="Choisir ${esc(nom)}"` })}` : `${legendeDeLaPlanche(nom, scene.id)}${desc}${entrees('Lieux', lieux)}${entrees('Routes', routes)}`,
  });
}

/** Les `projets`, chacun dans sa section, ses scènes en cartes ; chacune se choisit si la page `designe`. */
const sections = (projets: readonly ProjetDesPlateaux[], designe: boolean): string => projets.map((p) =>
  sectionDeLaPlanche({ titre: p.libelle, attrs: `data-projet="${esc(p.id)}"`, groupes: [{ titre: designe ? 'Terrains' : 'Scènes', cartes: p.plateaux.map((s) => carte(s, p.id, designe)) }] })).join('');

/** Vrai si la scène n'est qu'un sol nu, une seule couche d'une seule tuile : une étape où l'on passe, pas un terrain. */
const solNu = ({ scene: { layers } }: PlateauDuProjet): boolean => layers.length === 1 && new Set(layers[0].tiles).size === 1;

/** Les images des plateaux des `projets`, à fabriquer pour le site : le nom de chacune et ce qui dessine son terrain
 *  (`terrainDuPlateau`), à la largeur d'une carte. */
export const imagesDesPlateaux = (projets: readonly ProjetDesPlateaux[]): { fichier: string; dessiner: () => string }[] =>
  projets.flatMap((p) => p.plateaux.map((s) => ({
    fichier: fichierDeLImage(p.id, s.scene.id),
    dessiner: () => {
      const plateau = dessinerLePlateau(terrainDuPlateau(s));
      return plateauCadre(plateau, LARGEUR_DU_PLATEAU / plateau.cadrage.largeur);
    },
  })));

/** Monte dans `racine` la page des `projets`, et sa recherche ; en mode « désigner », elle ne montre que de vrais terrains
 *  (`solNu`), et presser une carte passe son plateau à `designer`. */
export function monterLesPlateaux(racine: HTMLElement, projets: readonly ProjetDesPlateaux[], designer?: (plateau: PlateauDuProjet) => void): void {
  const montres = designer ? projets.map((p) => ({ ...p, plateaux: p.plateaux.filter((s) => !solNu(s)) })) : projets;
  racine.innerHTML = designer ? chercherSurLaPlanche('un marché, une cave, un pont…', AUCUN) + sections(montres, true)
    : plancheDeScene({ titre: 'Plateaux de combat', outils: chercherSurLaPlanche('Chercher un plateau', AUCUN), corps: sections(montres, false) });
  const plateaux = new Map(projets.flatMap((p) => p.plateaux.map((s) => [`${p.id}/${s.scene.id}`, s] as const)));
  brancherLaRecherche(racine);
  if (!designer) return;
  racine.addEventListener('click', (ev) => {
    const figure = (ev.target as Element).closest<HTMLElement>('[data-designer]');
    if (figure) designer(plateaux.get(`${figure.dataset.projet}/${figure.dataset.scene}`)!);
  });
}

if (import.meta.main) {
  const paquets = await (await fetch('paquets.json')).json() as PaquetLu[];
  monterLesPlateaux(document.getElementById('plateaux')!, plateauxDesProjets(paquets));
}
