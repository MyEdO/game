// Les films d'une page : chacun est une page (`<id>/index.html`, sa scène `#scene`, son bouton `#jouer`) d'un dossier hors du dépôt,
// déposée sous `films/<id>/`, qui part seule et dit sa fin à la page qui la montre (`hotes/pions/film.ts`). MyEdO/game#7875
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

/** Sans son titre ni ses commandes, le film part à l'ouverture et dit `{ film: 'fini' }` à qui l'ouvre. Muet (`#son` sans source), l'horloge le mène : `play` sur un son vide le tiendrait à zéro. */
const EN_JEU = `<style>#titre, #barre, #revoir { display: none !important } #toile { pointer-events: none }</style>
<script>{
  const scene = document.getElementById('scene');
  new MutationObserver(() => { if (scene.classList.contains('fini')) parent.postMessage({ film: 'fini' }, '*'); }).observe(scene, { attributes: true, attributeFilter: ['class'] });
  const son = document.getElementById('son');
  if (!son.getAttribute('src')) son.play = () => Promise.resolve();
  document.getElementById('jouer').click();
}</script>
</body>`;

/** Dépose sous `sortie` les films `ids` du dossier `dossier`, qui lisent leurs polices parmi celles de la page (`polices/`) quand elle les a. */
export function deposerLesFilms({ dossier, ids, sortie }) {
  for (const id of ids) {
    const film = join(sortie, 'films', id), page = join(film, 'index.html');
    const police = (fichier) => existsSync(join(sortie, 'polices', basename(fichier)));
    cpSync(join(dossier, id), film, { recursive: true, filter: (source) => !police(source) });
    const html = readFileSync(page, 'utf8');
    if (!html.includes('</body>')) throw new Error(`${join(dossier, id)} : page de film sans fin de corps`);
    writeFileSync(page, html.replace(/url\(([\w.-]+)\)/g, (url, fichier) => (police(fichier) ? `url(../../polices/${fichier})` : url)).replace('</body>', () => EN_JEU));
  }
}
