// Construit le site des pages web du dépôt sous `dist/site/` (ignoré par git), que `.github/workflows/pages.yml`
// publie sur GitHub Pages : l'accueil (`accueil/`, par `construireUnePlanche`) à la racine, et chaque page de `PAGES`
// (`accueil/accueil.ts`), construite par son script (`construire`) sous `dist/<dossier>/`, sous `<dossier>/`. Les sons d'effet du registre vont une fois sous
// `sons/`, que le lecteur du kit lit à côté de chaque page (`hotes/kit/sons.ts`, `deposerLesSons`) ; la ville d'Ubersreik
// y reçoit le relevé de son bâti (`releves-du-bati.mjs`). #5804 #5971 #5792 #7374
// Usage : node scripts/web/construire-le-site.mjs
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePlanche, deposerLesEpingles } from './construire-une-page.mjs';
import { PAGES } from './accueil/accueil.ts';
import { chargerAssets } from '../../hotes/godot/asset/charger.mjs';

const ICI = dirname(fileURLToPath(import.meta.url));
const DEPOT = join(ICI, '../..');
/** Le dossier du site. */
const SORTIE = join(DEPOT, 'dist/site');

/**
 * Dépose sous `sortie` chaque fichier des sons d'effet du registre (`sonsDEffet`, musique exclue), pris au dossier
 * épinglé des sons du projet Godot (`deposerLesEpingles`).
 * @param {string} sortie
 */
export async function deposerLesSons(sortie) {
  const { recupererEpingles, DOSSIER_DES_SONS: dossier, sonsDEffet } = await chargerAssets([
    "export { recupererEpingles, DOSSIER_DES_SONS } from '/hotes/godot/asset/epingles.ts';",
    "export { sonsDEffet } from '/src/data/schemas/sons/registre.ts';",
  ]);
  await deposerLesEpingles({ dossier, fichiers: new Set(sonsDEffet.flatMap((d) => d.files)), sortie, recupererEpingles });
}

if (import.meta.main) {
  rmSync(SORTIE, { recursive: true, force: true });
  await construireUnePlanche({ racine: join(ICI, 'accueil'), sortie: SORTIE, entree: 'accueil.ts', feuilles: ['../../../hotes/kit/page.css', 'accueil.css'] });
  await deposerLesSons(join(SORTIE, 'sons'));
  for (const { dossier, construire } of PAGES) {
    execFileSync(process.execPath, [join(DEPOT, construire)], { stdio: 'inherit' });
    cpSync(join(DEPOT, 'dist', dossier), join(SORTIE, dossier), { recursive: true });
  }
  execFileSync(process.execPath, [join(ICI, 'releves-du-bati.mjs'), join(SORTIE, 'ubersreik'), join(DEPOT, 'projets/ubersreik')], { stdio: 'inherit' });
}
