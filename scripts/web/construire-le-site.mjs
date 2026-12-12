// Construit le site des pages web du dépôt sous `dist/site/` (ignoré par git), que `.github/workflows/pages.yml`
// publie sur GitHub Pages : l'accueil (`accueil/`, par `construireUnePlanche`) à la racine, et chaque page de `PAGES`
// (`accueil/accueil.ts`), construite par son script (`construire`) sous `dist/<dossier>/`, sous `<dossier>/`. Chaque page
// y part en document complet (`enveloppe`), sans sa page de recette. Les sons d'effet du registre vont une fois sous
// `sons/`, que le lecteur du kit lit à côté de chaque page (`hotes/kit/sons.ts`, `deposerLesSons`). #5804 #5971 #5792
// Usage : node scripts/web/construire-le-site.mjs
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePlanche, enveloppe } from './construire-une-page.mjs';
import { PAGES } from './accueil/accueil.ts';
import { chargerAssets } from '../../hotes/godot/asset/charger.mjs';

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

/**
 * Dépose sous `sortie` chaque fichier des sons d'effet du registre (`sonsDEffet`, musique exclue), pris au dossier des
 * sons du projet Godot, où la voie des fichiers épinglés les dépose, tirés de la Release des modèles et vérifiés par
 * leur SHA-256 (`recupererEpingles`).
 * @param {string} sortie
 */
export async function deposerLesSons(sortie) {
  const { recupererEpingles, DOSSIER_DES_SONS, sonsDEffet } = await chargerAssets([
    "export { recupererEpingles, DOSSIER_DES_SONS } from '/hotes/godot/asset/epingles.ts';",
    "export { sonsDEffet } from '/src/data/schemas/sons/registre.ts';",
  ]);
  await recupererEpingles({ dossiers: [DOSSIER_DES_SONS] });
  mkdirSync(sortie, { recursive: true });
  for (const fichier of new Set(sonsDEffet.flatMap((d) => d.files))) copyFileSync(join(DOSSIER_DES_SONS, fichier), join(sortie, fichier));
}

if (import.meta.main) {
  rmSync(SORTIE, { recursive: true, force: true });
  await construireUnePlanche({ racine: join(ICI, 'accueil'), sortie: SORTIE, entree: 'accueil.ts', feuilles: ['../../../hotes/kit/page.css', 'accueil.css'] });
  publierLaPage(SORTIE);
  await deposerLesSons(join(SORTIE, 'sons'));
  for (const { dossier, construire } of PAGES) {
    execFileSync(process.execPath, [join(DEPOT, construire)], { stdio: 'inherit' });
    cpSync(join(DEPOT, 'dist', dossier), join(SORTIE, dossier), { recursive: true });
    publierLaPage(join(SORTIE, dossier));
    if (dossier === 'roguelite') publierLaPage(join(SORTIE, dossier, 'grisefosse'));
  }
}
