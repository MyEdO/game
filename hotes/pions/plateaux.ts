/**
 * La page des plateaux de combat des projets (#6458, `plateaux/index.html`, construite par `plateaux/construire.mjs`) :
 * chaque projet dans son cadre, chaque scène sur sa carte, son libellé, son id, sa description, les lieux et les routes
 * de la carte du projet qui y entrent, et son plateau (`dessinerLePlateau`), dessiné quand la carte paraît à l'écran ;
 * une recherche filtre par libellé ou id.
 */
import { terrainDeLaScene } from '../../src/hote/projection';
import { plateauxDesProjets, type PaquetLu, type PlateauDuProjet, type ProjetDesPlateaux } from '../../src/hote/plateauxDesProjets';
import { cadre, esc, poserLesTextures } from '../kit/kit';
import { champ } from '../kit/saisies';
import { glose, rubrique, titre } from '../kit/textes';
import { dessinerLePlateau } from './plateau';

/** La largeur d'un plateau sur sa carte, en pixels. */
const LARGEUR_DU_PLATEAU = 420;
/** Les noms d'entrées montrés sur une carte, au plus. */
const NOMS_MONTRES = 3;

/** Le compte des `noms` sous `libelle`, et les premiers d'entre eux. */
const entrees = (libelle: string, noms: readonly string[]) =>
  glose({ texte: esc(`${libelle} (${noms.length})${noms.length ? ` : ${noms.slice(0, NOMS_MONTRES).join(', ')}${noms.length > NOMS_MONTRES ? '…' : ''}` : ''}`), secondaire: true });

const carte = ({ scene, lieux, routes }: PlateauDuProjet, projet: string) =>
  `<figure class="plateau-de-projet" data-projet="${esc(projet)}" data-scene="${esc(scene.id)}" data-cherche="${esc(`${scene.label ?? ''} ${scene.id}`.toLowerCase())}">`
  + `<div class="vue" data-vue></div><figcaption>${esc(scene.label ?? scene.id)}<code>${esc(scene.id)}</code>`
  + `${scene.desc ? glose({ texte: esc(scene.desc) }) : ''}${entrees('Lieux', lieux)}${entrees('Routes', routes)}</figcaption></figure>`;

/** La page des `projets` : chaque projet dans son cadre, sous son libellé, et le compte de ses scènes. */
export const pageDesPlateaux = (projets: readonly ProjetDesPlateaux[]): string =>
  `${titre({ texte: 'Plateaux de combat', ecran: true })}${champ('Chercher', 'data-recherche', { attente: 'libellé ou id' })}`
  + projets.map((p) => cadre(`${rubrique({ texte: 'Scènes', note: String(p.plateaux.length) })}<div class="plateaux-de-projet">${p.plateaux.map((s) => carte(s, p.id)).join('')}</div>`,
    { ruban: esc(p.libelle), classe: 'projet-des-plateaux', attrs: `data-projet="${esc(p.id)}"` })).join('');

/** Dessine dans `vue` le plateau de `scene`, cadré à la largeur d'une carte. */
function dessiner(vue: HTMLElement, { scene }: PlateauDuProjet): void {
  const plateau = dessinerLePlateau(terrainDeLaScene(scene));
  const { x, y, largeur, hauteur } = plateau.cadrage;
  const k = LARGEUR_DU_PLATEAU / largeur;
  vue.style.height = `${hauteur * k}px`;
  vue.innerHTML = `<div class="plateau" style="transform:scale(${k}) translate(${-x}px, ${-y}px)">${plateau.svg}</div>`;
}

/** Monte dans `racine` la page des `projets`, sa recherche, et le dessin de chaque plateau quand sa carte paraît. */
export function monterLesPlateaux(racine: HTMLElement, projets: readonly ProjetDesPlateaux[]): void {
  racine.innerHTML = pageDesPlateaux(projets);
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
}

if (import.meta.main) {
  poserLesTextures();
  const paquets = await (await fetch('paquets.json')).json() as PaquetLu[];
  monterLesPlateaux(document.getElementById('plateaux')!, plateauxDesProjets(paquets));
}
