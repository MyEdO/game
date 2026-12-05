// Construit le site des pages web du dépôt sous `dist/site/` (ignoré par git), que `.github/workflows/pages.yml`
// publie sur GitHub Pages : l'accueil (`accueil/`, par `construireUnePage`) à la racine, et chaque page de `PAGES`
// (`accueil/accueil.ts`), construite par son script (`construire`) sous `dist/<dossier>/`, sous `<dossier>/`. Chaque page
// y part en document complet (`enveloppe`), sans sa page de recette. #5804 #5971
// Usage : node scripts/web/construire-le-site.mjs
import { execFileSync } from 'node:child_process';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePage, enveloppe } from './construire-une-page.mjs';
import { PAGES } from './accueil/accueil.ts';

const ICI = dirname(fileURLToPath(import.meta.url));
const DEPOT = join(ICI, '../..');
/** Le dossier du site. */
const SORTIE = join(DEPOT, 'dist/site');

/**
 * La page construite sous `dossier` telle qu'elle se publie : son `index.html` en document complet, sans `recette.html`.
 * @param {string} dossier
 */
export function publierLaPage(dossier) {
  rmSync(join(dossier, 'recette.html'));
  writeFileSync(join(dossier, 'index.html'), enveloppe(readFileSync(join(dossier, 'index.html'), 'utf8')));
}

if (import.meta.main) {
  rmSync(SORTIE, { recursive: true, force: true });
  await construireUnePage({ racine: join(ICI, 'accueil'), sortie: SORTIE, entree: 'accueil.ts', feuilles: ['../../../hotes/kit/page.css', 'accueil.css'] });
  publierLaPage(SORTIE);
  for (const { dossier, construire } of PAGES) {
    execFileSync(process.execPath, [join(DEPOT, construire)], { stdio: 'inherit' });
    cpSync(join(DEPOT, 'dist', dossier), join(SORTIE, dossier), { recursive: true });
    publierLaPage(join(SORTIE, dossier));
  }
}
