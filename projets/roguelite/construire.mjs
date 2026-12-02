// Construit l'hôte roguelite pour le navigateur, sous `dist/roguelite/` à la racine du dépôt (ignoré par git, hors de
// toute zone) : `noyau.js` (la façade du noyau, `src/noyau/`, et tout ce qu'elle tire du dépôt), `jeu.js` (l'interface
// et la boucle de jeu), qui importe la façade par `./noyau.js`, la page, sa feuille `jeu.css` (celle du kit dans une page,
// `hotes/kit/page.css`, et celle des pions comprises) et le kit commun (`hotes/kit` : `kit.css` et ses
// polices, sous `polices/`).
// Usage : npm run roguelite:construire
import { build } from 'vite';
import { copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
/** Le dossier de la construction, que la recette sert. */
export const SORTIE = join(ici, '../../dist/roguelite');

if (import.meta.main) await construire();

/** Les paquets, la page et ses feuilles, sous `SORTIE`. */
async function construire() {
  mkdirSync(SORTIE, { recursive: true });
  const facade = join(ici, 'src/noyau/index.ts');
  /** Le paquet ESM `fichier` de l'entrée `entree`, minifié pour le navigateur, sans configuration ni dossier public. */
  const paquet = (entree, fichier, options = {}) => build({
    root: ici,
    configFile: false,
    publicDir: false,
    logLevel: 'warn',
    ...options,
    build: {
      lib: { entry: entree, formats: ['es'], fileName: () => fichier },
      outDir: SORTIE,
      emptyOutDir: false,
      target: 'es2022',
      minify: true,
      reportCompressedSize: false,
    },
  });

  await paquet(facade, 'noyau.js');
  await paquet(join(ici, 'src/main.ts'), 'jeu.js', {
    // La page est le point d'entrée de `main.ts` (`import.meta.main`).
    define: { 'import.meta.main': 'true' },
    // La façade du noyau reste à `noyau.js`, que la page charge à côté.
    plugins: [{ name: 'facade-du-noyau', enforce: 'pre', async resolveId(source, importeur) {
      const vise = await this.resolve(source, importeur, { skipSelf: true });
      return vise?.id === facade ? { id: './noyau.js', external: true } : null;
    } }],
  });
  // La feuille du jeu : celle du kit dans une page (`hotes/kit/page.css`), celle des pions (`hotes/pions`, le plateau, le
  // rejeu et la bande), puis celle de chaque module de l'interface, à côté de lui, recollées dans l'ordre de la cascade.
  const FEUILLES = ['../../hotes/kit/page.css', '../../hotes/pions/pions.css', ...['base', 'ecran', 'pieces', 'fiche', 'services', 'lieux', 'rejeu'].map((f) => `src/ui/${f}.css`)];
  writeFileSync(join(SORTIE, 'jeu.css'), FEUILLES.map((f) => readFileSync(join(ici, f), 'utf8')).join('\n'));
  copyFileSync(join(ici, 'index.html'), join(SORTIE, 'index.html'));
  // Le kit commun, que la page lit à côté d'elle : sa feuille et ses polices, que la feuille appelle par `polices/`.
  const kit = join(ici, '../../hotes/kit');
  copyFileSync(join(kit, 'kit.css'), join(SORTIE, 'kit.css'));
  cpSync(join(kit, 'polices'), join(SORTIE, 'polices'), { recursive: true });
  // La page de recette (`recette/`) : la page enveloppée comme l'hôte des artefacts l'enveloppe, jamais publiée.
  writeFileSync(join(SORTIE, 'recette.html'), `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${readFileSync(join(ici, 'index.html'), 'utf8')}</body></html>`);
}
