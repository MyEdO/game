// Construit la page web d'un projet pour le navigateur, sous `sortie` : `noyau.js` (la façade du noyau du projet, et tout
// module du dépôt qu'elle tire, une seule fois avec ses états de module), `jeu.js` (l'entrée de la page), qui en importe
// la façade et ces modules par `./noyau.js`, la page `index.html`, sa feuille `jeu.css` (les `feuilles` recollées dans
// l'ordre de la cascade), le kit commun (`hotes/kit` : `kit.css` et ses polices, sous `polices/`) et la page de recette
// `recette.html`. Lu par l'exception `outillage` de la ligne de `COUCHES` du projet. #5582
import { build } from 'vite';
import { copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Le kit commun que toute page de projet lit à côté d'elle. */
const KIT = join(dirname(fileURLToPath(import.meta.url)), '../../hotes/kit');

/**
 * La page du projet de dossier `racine` sous `sortie`, depuis son `index.html`. `facade` (la façade du noyau), `entree` (le
 * module de la page) et chacune des `feuilles` sont relatifs à `racine`.
 * @param {{ racine: string, sortie: string, facade: string, entree: string, feuilles: readonly string[] }} projet
 */
export async function construireUnePage({ racine, sortie, facade, entree, feuilles }) {
  mkdirSync(sortie, { recursive: true });
  // Un seul paquet aux deux entrées, dont la façade exporte de plus ce que la page tire du dépôt avec elle. #5547
  await build({
    root: racine,
    configFile: false,
    publicDir: false,
    logLevel: 'warn',
    // La page est le point d'entrée de son module (`import.meta.main`).
    define: { 'import.meta.main': 'true' },
    build: {
      lib: { entry: { noyau: join(racine, facade), jeu: join(racine, entree) }, formats: ['es'], fileName: (_format, nom) => `${nom}.js` },
      rolldownOptions: { preserveEntrySignatures: 'allow-extension' },
      outDir: sortie,
      emptyOutDir: false,
      target: 'es2022',
      minify: true,
      reportCompressedSize: false,
    },
  });
  writeFileSync(join(sortie, 'jeu.css'), feuilles.map((f) => readFileSync(join(racine, f), 'utf8')).join('\n'));
  const html = readFileSync(join(racine, 'index.html'), 'utf8');
  writeFileSync(join(sortie, 'index.html'), html);
  copyFileSync(join(KIT, 'kit.css'), join(sortie, 'kit.css'));
  cpSync(join(KIT, 'polices'), join(sortie, 'polices'), { recursive: true });
  // La page de recette : la page enveloppée comme l'hôte des artefacts l'enveloppe, jamais publiée.
  writeFileSync(join(sortie, 'recette.html'), `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${html}</body></html>`);
}
