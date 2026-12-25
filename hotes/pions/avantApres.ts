/**
 * La planche avant/après des pions et des décors (#6428, `avant-apres/index.html`, construite par
 * `avant-apres/construire.mjs`) : chaque pion de la galerie (`sectionsDeLaGalerie`) et chaque décor du catalogue sur sa
 * case (`decorsDeLaGalerie`), l'avant découpé de la capture de `main` à `AVANT.commit` (`avant/`, une case par id
 * dans l'ordre de `index.json`), l'après dessiné par le plateau et les figures d'aujourd'hui dans une case de même taille.
 */
import { decorsDeLaGalerie, sectionsDeLaGalerie, type DecorDeLaGalerie, type SectionDeLaGalerie } from '../../src/hote/galerieDesPions';
import { aDessiner, dessinerALApproche } from '../kit/aLApproche';
import { cadre, esc, poserLesTextures } from '../kit/kit';
import { glose, rubrique, titre } from '../kit/textes';
import AVANT from './avant-apres/avant/index.json';
import { DEGRADES_DES_FIGURINES, figurine } from './figures';
import { dessinerLePlateau } from './plateau';

/** Une planche de la capture d'avant : la taille de ses cases, ses colonnes et l'id de chaque case, dans l'ordre. */
type PlancheDAvant = typeof AVANT.pions;

/** La case d'avant de `cle` dans la `planche` (`pions` ou `decors`), découpée de son image ; absente de la capture : une
 *  glose. */
function avant(nom: 'pions' | 'decors', planche: PlancheDAvant, cle: string): string {
  const i = planche.ids.indexOf(cle);
  if (i < 0) return `<div class="case-d-avant ${nom}">${glose({ texte: `Absent à ${AVANT.commit}`, variante: 'avertissement' })}</div>`;
  const [x, y] = [(i % planche.colonnes) * planche.largeur, Math.floor(i / planche.colonnes) * planche.hauteur];
  return `<div class="case-d-avant ${nom}" style="background-position:${-x}px ${-y}px"></div>`;
}

/** Une carte : son avant, son après dessiné à l'approche, son libellé et son id. */
const carte = (cle: string, libelle: string, avantDe: string, apres: () => string, nom: 'pions' | 'decors') =>
  `<figure class="carte-avant-apres" data-cle="${esc(cle)}"><div class="paire">${avantDe}<div class="case-d-apres ${nom}" ${aDessiner(apres)}></div></div>`
  + `<figcaption>${esc(libelle)}<code>${esc(cle)}</code></figcaption></figure>`;

/** La section `s` de la galerie en cartes avant/après. */
const sectionDePions = (s: SectionDeLaGalerie) => cadre(s.groupes.map((g) => `${rubrique({ texte: esc(g.titre), note: String(g.pions.length) })}<div class="cartes">${g.pions.map((p) =>
  carte(`${s.id}:${p.id}`, p.libelle, avant('pions', AVANT.pions, `${s.id}:${p.id}`), () => p.apparence ? figurine(p.apparence, s.camp) : glose({ texte: 'Aucun pion', variante: 'avertissement' }), 'pions')).join('')}</div>`).join(''),
{ ruban: s.titre, classe: 'section-avant-apres', attrs: `data-section="${s.id}"` });

/** Les `decors` en cartes avant/après, chacun sur sa case. */
const sectionDeDecors = (decors: readonly DecorDeLaGalerie[]) => cadre(`<div class="cartes">${decors.map((d) =>
  carte(d.id, d.libelle, avant('decors', AVANT.decors, d.id), () => dessinerLePlateau(d.terrain).svg, 'decors')).join('')}</div>`,
{ ruban: 'Décors sur leur case', classe: 'section-avant-apres', attrs: 'data-section="decors"' });

/** La planche des `sections` de pions et des `decors`. */
const planche = (sections: readonly SectionDeLaGalerie[], decors: readonly DecorDeLaGalerie[]): string =>
  `${titre({ texte: 'Pions et décors, avant et après', ecran: true })}${glose({ texte: `À gauche, la capture de main à ${AVANT.commit} ; à droite, le dessin d’aujourd’hui, à la même taille.` })}`
  + DEGRADES_DES_FIGURINES + sections.map(sectionDePions).join('') + sectionDeDecors(decors);

/** Monte la planche dans `racine`. */
export function monterLaPlanche(racine: HTMLElement, sections: readonly SectionDeLaGalerie[], decors: readonly DecorDeLaGalerie[]): void {
  racine.innerHTML = planche(sections, decors);
  dessinerALApproche(racine);
}

if (import.meta.main) {
  poserLesTextures();
  monterLaPlanche(document.getElementById('planche')!, sectionsDeLaGalerie(), decorsDeLaGalerie());
}
