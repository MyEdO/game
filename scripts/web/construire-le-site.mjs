// Construit le site des pages web du dépôt sous `dist/site/` (ignoré par git), que `.github/workflows/pages.yml`
// publie sur GitHub Pages : l'accueil (`accueil/`, par `construireUnePlanche`) à la racine, et chaque page de `PAGES`
// (`accueil/accueil.ts`) à script (`construire`), construite par lui sous `dist/<dossier>/`, sous `<dossier>/`. Les sons du registre vont une fois sous
// `sons/`, que le lecteur du kit lit à côté de chaque page (`hotes/kit/sons.ts`, `deposerLesSons`), et l'image de chaque
// plateau de combat une fois sous `images-des-plateaux/` (`deposerLesPlateaux`, par le navigateur épinglé) ; la ville
// d'Ubersreik y reçoit le relevé de son bâti (`releves-du-bati.mjs`) ; ce que plusieurs pages portent va une fois sous `communs/`
// (`communs.mjs`), où ses textures se compressent (`textures-compressees.mjs`), et le poids du site se dit à la fin, dossier par
// dossier. #5804 #5971 #5792 #7374 #8044
// Usage : node scripts/web/construire-le-site.mjs
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePlanche, deposerLesEpingles } from './construire-une-page.mjs';
import { chargerAssets } from '../../hotes/godot/asset/charger.mjs';
import { lancerSousLesPolices } from '../recette/navigateur.mjs';
import { lireLesPaquets } from '../source/projetLivre.mjs';
import { peserLeSite, rangerLesCommuns } from './communs.mjs';

const ICI = dirname(fileURLToPath(import.meta.url));
const DEPOT = join(ICI, '../..');
/** Le dossier du site. */
const SORTIE = join(DEPOT, 'dist/site');
/** Ce que pèse au plus (Mo) un site de GitHub Pages, selon sa documentation. */
const POIDS_PERMIS_MO = 1000;

/**
 * Dépose sous `sortie` chaque fichier des sons du registre (`SOUND_DEFS`), musiques comprises, pris au dossier
 * épinglé des sons du dépôt (`deposerLesEpingles`).
 * @param {string} sortie
 */
export async function deposerLesSons(sortie) {
  const { recupererEpingles, DOSSIER_DES_SONS: dossier, SOUND_DEFS } = await chargerAssets([
    "export { recupererEpingles, DOSSIER_DES_SONS } from '/hotes/godot/asset/epingles.ts';",
    "export { SOUND_DEFS } from '/src/data/schemas/sons/_registry.generated.ts';",
  ]);
  await deposerLesEpingles({ dossier, fichiers: new Set(SOUND_DEFS.flatMap((d) => d.files)), sortie, recupererEpingles });
}

/** Les plateaux photographiés à la fois. */
const PAGES_DE_FRONT = 4;

/**
 * Dépose dans le site `site`, sous `DOSSIER_DES_IMAGES`, l'image de chaque plateau de combat des projets
 * (`imagesDesPlateaux`), à deux pixels par pixel de sa carte.
 * @param {string} site
 */
export async function deposerLesPlateaux(site) {
  const { imagesDesPlateaux, DOSSIER_DES_IMAGES, plateauxDesProjets } = await chargerAssets([
    "export { imagesDesPlateaux, DOSSIER_DES_IMAGES } from '/hotes/pions/plateaux.ts';",
    "export { plateauxDesProjets } from '/src/hote/plateauxDesProjets.ts';",
  ]);
  const images = imagesDesPlateaux(plateauxDesProjets(lireLesPaquets())).values();
  const sortie = join(site, DOSSIER_DES_IMAGES);
  mkdirSync(sortie, { recursive: true });
  const navigateur = await lancerSousLesPolices();
  try {
    await Promise.all(Array.from({ length: PAGES_DE_FRONT }, async () => {
      const page = await navigateur.newPage({ deviceScaleFactor: 2 });
      for (const { fichier, dessiner } of images) {
        await page.setContent(`<body style="margin:0">${dessiner()}`);
        const { width, height } = await page.locator('svg.plateau-sol').boundingBox();
        await page.screenshot({ path: join(sortie, fichier), type: 'jpeg', quality: 82, clip: { x: 0, y: 0, width: Math.floor(width), height: Math.floor(height) } });
      }
    }));
  } finally {
    await navigateur.close();
  }
}

if (import.meta.main) {
  rmSync(SORTIE, { recursive: true, force: true });
  await construireUnePlanche({ racine: join(ICI, 'accueil'), sortie: SORTIE, entree: 'accueil.ts', feuilles: ['../../../hotes/kit/page.css', '../../../hotes/kit/piecesDeScene.css', '../../../hotes/kit/plancheDeScene.css', 'accueil.css'] });
  await deposerLesSons(join(SORTIE, 'sons'));
  await deposerLesPlateaux(SORTIE);
  const { PAGES } = await chargerAssets(["export { PAGES } from '/scripts/web/accueil/accueil.ts';"]);
  for (const { dossier, construire } of PAGES) {
    execFileSync(process.execPath, [join(DEPOT, construire)], { stdio: 'inherit' });
    cpSync(join(DEPOT, 'dist', dossier), join(SORTIE, dossier), { recursive: true });
  }
  execFileSync(process.execPath, [join(ICI, 'releves-du-bati.mjs'), join(SORTIE, 'ubersreik'), join(DEPOT, 'projets/ubersreik')], { stdio: 'inherit' });
  rangerLesCommuns(SORTIE);
  execFileSync(process.execPath, [join(ICI, 'textures-compressees.mjs'), join(SORTIE, 'communs/textures')], { stdio: 'inherit' });
  const enMo = (octets) => Math.round(octets / 1e6), poids = peserLeSite(SORTIE), total = enMo(poids.reduce((somme, [, octets]) => somme + octets, 0));
  console.log(poids.map(([dossier, octets]) => `${String(enMo(octets)).padStart(6)} Mo  ${dossier}`).join('\n'));
  console.log(`${total > POIDS_PERMIS_MO ? '::warning title=Site trop lourd::' : ''}Le site pèse ${total} Mo, ${POIDS_PERMIS_MO} au plus sur GitHub Pages.`);
}
