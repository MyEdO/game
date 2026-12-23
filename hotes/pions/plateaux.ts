/**
 * La page des plateaux de combat des projets (#6458, `plateaux/index.html`, construite par `plateaux/construire.mjs`) :
 * chaque projet dans son cadre, chaque scène sur sa carte, son libellé, son id, sa description, les lieux et les routes
 * de la carte du projet qui y entrent, et son plateau (`dessinerLePlateau`), dessiné quand la carte paraît à l'écran ;
 * une recherche filtre par libellé ou id. En mode « désigner », chaque carte ne montre que son dessin, son nom et sa
 * description, et se presse pour désigner son plateau à la page qui la monte (MyEdO/game#6549, MyEdO/game#7507).
 */
import { terrainDeLaScene } from '../../src/hote/projection';
import { plateauxDesProjets, type PaquetLu, type PlateauDuProjet, type ProjetDesPlateaux } from '../../src/hote/plateauxDesProjets';
import { cadre, esc, plaque, poserLesTextures } from '../kit/kit';
import { champ } from '../kit/saisies';
import { glose, rubrique, titre } from '../kit/textes';
import { dessinerLePlateau, poserALEchelle } from './plateau';

/** La largeur d'un plateau sur sa carte, en pixels. */
const LARGEUR_DU_PLATEAU = 420;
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
  return `<figure class="plateau-de-projet" data-projet="${esc(projet)}" data-scene="${esc(scene.id)}" data-cherche="${esc(`${nom} ${designe ? scene.desc ?? '' : scene.id}`.toLowerCase())}"${designe ? ' data-designer' : ''}>`
    + `<div class="vue" data-vue></div><figcaption>${designe ? `<b>${esc(nom)}</b>${desc}${plaque('Choisir', `aria-label="Choisir ${esc(nom)}"`, { taille: 'petite' })}`
      : `${esc(nom)}<code>${esc(scene.id)}</code>${desc}${entrees('Lieux', lieux)}${entrees('Routes', routes)}`}</figcaption></figure>`;
}

/** La page des `projets` : chaque projet dans son cadre, sous son libellé, et le compte de ses scènes ; chaque carte se
 *  choisit si la page `designe`. */
export const pageDesPlateaux = (projets: readonly ProjetDesPlateaux[], designe = false): string =>
  `${titre({ texte: 'Plateaux de combat', ecran: true })}${champ('Chercher', 'data-recherche', { attente: designe ? 'un marché, une cave, un pont…' : 'libellé ou id' })}`
  + projets.map((p) => cadre(`${rubrique({ texte: designe ? 'Terrains' : 'Scènes', note: String(p.plateaux.length) })}<div class="plateaux-de-projet">${p.plateaux.map((s) => carte(s, p.id, designe)).join('')}</div>`,
    { ruban: esc(p.libelle), classe: 'projet-des-plateaux', attrs: `data-projet="${esc(p.id)}"` })).join('');

/** Dessine dans `vue` le plateau de `scene`, cadré à la largeur d'une carte. */
function dessiner(vue: HTMLElement, { scene }: PlateauDuProjet): void {
  const plateau = dessinerLePlateau(terrainDeLaScene(scene));
  // les découpes d'un plateau portent sa case pour id : la page, qui en montre plusieurs, y met aussi la scène
  vue.innerHTML = `<div class="plateau">${plateau.svg.replace(/plateau-pente-/g, `plateau-pente-${scene.id}-`)}</div>`;
  poserALEchelle(vue, vue.querySelector<HTMLElement>('.plateau')!, plateau.cadrage, LARGEUR_DU_PLATEAU / plateau.cadrage.largeur);
}

/** Monte dans `racine` la page des `projets`, sa recherche, et le dessin de chaque plateau quand sa carte paraît ; en
 *  mode « désigner », presser une carte passe son plateau à `designer`. */
export function monterLesPlateaux(racine: HTMLElement, projets: readonly ProjetDesPlateaux[], designer?: (plateau: PlateauDuProjet) => void): void {
  racine.innerHTML = pageDesPlateaux(projets, designer !== undefined);
  const plateaux = new Map(projets.flatMap((p) => p.plateaux.map((s) => [`${p.id}/${s.scene.id}`, s] as const)));
  const observateur = new IntersectionObserver((vues) => {
    for (const { isIntersecting, target } of vues) {
      if (!isIntersecting) continue;
      observateur.unobserve(target);
      const figure = target.closest<HTMLElement>('[data-scene]')!;
      dessiner(target as HTMLElement, plateaux.get(`${figure.dataset.projet}/${figure.dataset.scene}`)!);
    }
  }, { rootMargin: '400px' });
  racine.querySelectorAll('[data-vue]').forEach((vue) => observateur.observe(vue));
  racine.querySelector<HTMLInputElement>('[data-recherche]')!.addEventListener('input', (ev) => {
    const cherche = (ev.target as HTMLInputElement).value.trim().toLowerCase();
    racine.querySelectorAll<HTMLElement>('[data-cherche]').forEach((el) => { el.hidden = !el.dataset.cherche!.includes(cherche); });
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
