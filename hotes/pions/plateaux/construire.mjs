// Construit la page des plateaux de combat des projets (`../plateaux.ts`) pour le navigateur, sous `dist/plateaux/` à la
// racine du dépôt (ignoré par git), par la construction commune d'une page (`scripts/web/construire-une-page.mjs`) : la
// page, sa feuille (celle du kit dans une page, `page.css`, puis celle des plateaux), et `paquets.json`, les paquets de
// projet lus sur disque (`lireLesPaquets`). #6458
// Usage : node hotes/pions/plateaux/construire.mjs
import { globSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireProjetLivre } from '../../../scripts/source/projetLivre.mjs';
import { construireUnePage } from '../../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));
const PROJETS = join(ici, '../../../projets');

/** Les paquets de projet `projets/<projet>/<x>-projet.json`, chacun sous son chemin relatif à `projets/`, triés.
 *  @returns {import('../../../src/hote/plateauxDesProjets').PaquetLu[]} */
export const lireLesPaquets = () => globSync('*/*-projet.json', { cwd: PROJETS }).map((f) => f.replaceAll('\\', '/')).sort()
  .map((fichier) => ({ fichier, paquet: /** @type {import('../../../src/hote/plateauxDesProjets').PaquetLu['paquet']} */ (lireProjetLivre(fichier)) }));

if (import.meta.main) {
  const sortie = join(ici, '../../../dist/plateaux');
  await construireUnePage({ racine: ici, sortie, entree: '../plateaux.ts', feuilles: ['../../kit/page.css', 'plateaux.css'] });
  writeFileSync(join(sortie, 'paquets.json'), JSON.stringify(lireLesPaquets()));
}
