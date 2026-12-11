// Les constructions web du kit commun (`hotes/kit`), par vite. `construireUnePage` construit la page web d'un projet
// pour le navigateur, sous `sortie` : `noyau.js` (la façade du noyau du projet, et tout module du dépôt qu'elle tire, une
// seule fois avec ses états de module), `jeu.js` (l'entrée de la page), qui en importe la façade et ces modules par
// `./noyau.js`, la page `index.html`, sa feuille `jeu.css` (les `feuilles` recollées dans l'ordre de la cascade), le kit
// commun (`hotes/kit` : `kit.css`, les feuilles qu'il importe, dont sa tête `jetons.css`, et ses polices, sous
// `polices/`) et la page de recette `recette.html`, la page enveloppée en document complet (`enveloppe`). Lu par
// l'exception `outillage` de la ligne de `COUCHES` du projet. #5582
// `construireLePaquetDuKit` construit le paquet du kit d'une page chargée par `<script>` hors module (`file://`), qui
// publie les exports de son entrée sous `globalThis.Kit`. #5236
import { build } from 'vite';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Le kit commun que toute page de projet lit à côté d'elle. */
const KIT = join(dirname(fileURLToPath(import.meta.url)), '../../hotes/kit');

/** Les options de vite communes aux constructions du kit, depuis le dossier `racine`. */
const options = (racine) => ({ root: racine, configFile: false, publicDir: false, logLevel: 'warn' });
/** Les options de sortie communes : un paquet minifié pour le navigateur, qui laisse le reste de son dossier. */
const SORTIE = { emptyOutDir: false, target: 'es2022', minify: true, reportCompressedSize: false };

/**
 * La page du projet de dossier `racine` sous `sortie`, depuis son `index.html`. `facade` (la façade du noyau, absente
 * d'une page sans noyau), `entree` (le module de la page) et chacune des `feuilles` sont relatifs à `racine`.
 * @param {{ racine: string, sortie: string, facade?: string, entree: string, feuilles: readonly string[] }} projet
 */
export async function construireUnePage({ racine, sortie, facade, entree, feuilles }) {
  mkdirSync(sortie, { recursive: true });
  // Un seul paquet aux deux entrées, dont la façade exporte de plus ce que la page tire du dépôt avec elle. #5547
  await build({
    ...options(racine),
    plugins: [pointDEntree(resolve(racine, entree))],
    build: {
      lib: { entry: { ...(facade && { noyau: join(racine, facade) }), jeu: join(racine, entree) }, formats: ['es'], fileName: (_format, nom) => `${nom}.js` },
      rolldownOptions: { preserveEntrySignatures: 'allow-extension' },
      outDir: sortie,
      ...SORTIE,
    },
  });
  writeFileSync(join(sortie, 'jeu.css'), feuilles.map((f) => readFileSync(join(racine, f), 'utf8')).join('\n'));
  const html = readFileSync(join(racine, 'index.html'), 'utf8');
  writeFileSync(join(sortie, 'index.html'), html);
  const kit = readFileSync(join(KIT, 'kit.css'), 'utf8');
  for (const feuille of ['kit.css', ...[...kit.matchAll(/@import url\(([^)]+)\)/g)].map(([, url]) => url)]) copyFileSync(join(KIT, feuille), join(sortie, feuille));
  cpSync(join(KIT, 'polices'), join(sortie, 'polices'), { recursive: true });
  // La page de recette : la page enveloppée, jamais publiée.
  writeFileSync(join(sortie, 'recette.html'), enveloppe(html));
}

/**
 * Le greffon qui fait du seul module `entree` (chemin absolu) le point d'entrée de la page : `import.meta.main` y vaut
 * vrai, et faux dans tout module qu'elle tire, la page d'un autre projet comprise. MyEdO/game#6695
 * @param {string} entree
 * @returns {import('vite').Plugin}
 */
const pointDEntree = (entree) => ({
  name: 'point-d-entree',
  transform: (code, id) => (code.includes('import.meta.main') ? code.replaceAll('import.meta.main', String(id.split('?')[0] === entree)) : undefined),
});

/**
 * Le document complet d'une page `html`, enveloppée comme l'hôte des artefacts l'enveloppe.
 * @param {string} html
 */
export const enveloppe = (html) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${html}</body></html>`;

/**
 * Le paquet du module `entree` en `fichier` (chemins absolus), un script qui publie ses exports sous `globalThis.Kit`.
 * Construit à part puis renommé sur `fichier` : des constructions de front ne laissent jamais un paquet à moitié écrit.
 * @param {string} entree
 * @param {string} fichier
 */
export async function construireLePaquetDuKit(entree, fichier) {
  mkdirSync(dirname(fichier), { recursive: true });
  const atelier = mkdtempSync(join(dirname(fichier), '.paquet-'));
  try {
    await build({
      ...options(dirname(entree)),
      // Le paquet ne garde de la façade du noyau que ce que son entrée réexporte (`ICON_DEFS`). #5236
      build: { lib: { entry: entree, formats: ['iife'], name: 'Kit', fileName: () => 'kit.js' }, outDir: atelier, ...SORTIE, rollupOptions: { treeshake: { moduleSideEffects: false } } },
    });
    renameSync(join(atelier, 'kit.js'), fichier);
  } finally {
    rmSync(atelier, { recursive: true, force: true });
  }
}
