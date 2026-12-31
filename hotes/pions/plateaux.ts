/**
 * La page des plateaux de combat des projets (#6458, `plateaux/index.html`, construite par `plateaux/construire.mjs`) :
 * chaque projet dans son cadre, chaque scène sur sa carte, son libellé, son id, sa description, les lieux et les routes
 * de la carte du projet qui y entrent, et l'image de son plateau, fabriquée avec le site (`imagesDesPlateaux`) : un
 * plateau dessiné tient des milliers d'éléments, et une page qui en aligne épuise la mémoire d'un téléphone ; une
 * recherche filtre par libellé ou id. En mode « désigner », chaque carte ne montre que son dessin, son nom et sa
 * description, et se presse pour désigner son plateau à la page qui la monte (MyEdO/game#6549, MyEdO/game#7507).
 */
import { plateauxDesProjets, terrainDuPlateau, type PaquetLu, type PlateauDuProjet, type ProjetDesPlateaux } from '../../src/hote/plateauxDesProjets';
import { cadre, esc, plaque, poserLesTextures } from '../kit/kit';
import { champ, motsDuFiltre, pourLeFiltre } from '../kit/saisies';
import { glose, rubrique, titre } from '../kit/textes';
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

/** Le compte des `noms` sous `libelle`, et les premiers d'entre eux. */
const entrees = (libelle: string, noms: readonly string[]) =>
  glose({ texte: esc(`${libelle} (${noms.length})${noms.length ? ` : ${noms.slice(0, NOMS_MONTRES).join(', ')}${noms.length > NOMS_MONTRES ? '…' : ''}` : ''}`), secondaire: true });

/** La carte du plateau d'une scène du projet `projet` : son dessin, son nom, sa description ; puis « Choisir » si la page
 *  `designe`, sinon son id, ses lieux et ses routes. */
function carte({ scene, lieux, routes }: PlateauDuProjet, projet: string, designe: boolean): string {
  const nom = scene.label ?? scene.id;
  const desc = scene.desc ? glose({ texte: esc(scene.desc) }) : '';
  return `<figure class="plateau-de-projet" data-projet="${esc(projet)}" data-scene="${esc(scene.id)}" data-cherche="${esc(pourLeFiltre(`${nom} ${designe ? scene.desc ?? '' : scene.id}`))}"${designe ? ' data-designer' : ''}>`
    + `<img class="vue" src="../${DOSSIER_DES_IMAGES}/${esc(fichierDeLImage(projet, scene.id))}" alt="" loading="lazy" decoding="async"><figcaption>${designe ? `<b>${esc(nom)}</b>${desc}${plaque('Choisir', `aria-label="Choisir ${esc(nom)}"`, { taille: 'petite' })}`
      : `${esc(nom)}<code>${esc(scene.id)}</code>${desc}${entrees('Lieux', lieux)}${entrees('Routes', routes)}`}</figcaption></figure>`;
}

/** La page des `projets` : chaque projet dans son cadre, sous son libellé, et le compte de ses scènes ; chaque carte se
 *  choisit si la page `designe`. */
export const pageDesPlateaux = (projets: readonly ProjetDesPlateaux[], designe = false): string =>
  `${titre({ texte: 'Plateaux de combat', ecran: true })}${champ('Chercher', 'data-recherche', { attente: designe ? 'un marché, une cave, un pont…' : 'libellé ou id' })}<p data-aucun hidden>Aucun plateau ne porte ces mots.</p>`
  + projets.map((p) => cadre(`${rubrique({ texte: designe ? 'Terrains' : 'Scènes', note: String(p.plateaux.length) })}<div class="plateaux-de-projet">${p.plateaux.map((s) => carte(s, p.id, designe)).join('')}</div>`,
    { ruban: esc(p.libelle), classe: 'projet-des-plateaux', attrs: `data-projet="${esc(p.id)}"` })).join('');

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
  racine.innerHTML = pageDesPlateaux(montres, designer !== undefined);
  const plateaux = new Map(projets.flatMap((p) => p.plateaux.map((s) => [`${p.id}/${s.scene.id}`, s] as const)));
  racine.querySelector<HTMLInputElement>('[data-recherche]')!.addEventListener('input', (ev) => {
    const mots = motsDuFiltre((ev.target as HTMLInputElement).value);
    let trouves = 0;
    for (const projet of racine.querySelectorAll<HTMLElement>('.projet-des-plateaux')) {
      const cartes = [...projet.querySelectorAll<HTMLElement>('[data-cherche]')];
      for (const el of cartes) el.hidden = !mots.every((m) => el.dataset.cherche!.includes(m));
      const montrees = cartes.filter((el) => !el.hidden).length;
      projet.hidden = !montrees;
      projet.querySelector('.rub > *')!.textContent = String(montrees);
      trouves += montrees;
    }
    racine.querySelector<HTMLElement>('[data-aucun]')!.hidden = trouves > 0;
  });
  if (!designer) return;
  racine.addEventListener('click', (ev) => {
    const figure = (ev.target as Element).closest<HTMLElement>('[data-designer]');
    if (figure) designer(plateaux.get(`${figure.dataset.projet}/${figure.dataset.scene}`)!);
  });
}

if (import.meta.main) {
  poserLesTextures();
  const paquets = await (await fetch('paquets.json')).json() as PaquetLu[];
  monterLesPlateaux(document.getElementById('plateaux')!, plateauxDesProjets(paquets));
}
