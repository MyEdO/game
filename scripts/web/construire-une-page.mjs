// Les constructions web du kit commun (`hotes/kit`), par vite, et leurs options communes à toute construction du dépôt
// (`optionsDeVite`, `SORTIE_DE_VITE`, lues aussi par le pont de Godot). `construireUnePage` construit la page web d'un projet
// pour le navigateur, sous `sortie` : `noyau.js` (la façade du noyau du projet, et tout module du dépôt qu'elle tire, une
// seule fois avec ses états de module), `jeu.js` (l'entrée de la page), qui en importe la façade et ces modules par
// `./noyau.js`, la page `index.html`, sa feuille `pions.css` (les feuilles du thème recollées dans l'ordre de la cascade), le kit
// commun (`hotes/kit` : `kit.css`, les feuilles qu'il importe, dont sa tête `jetons.css`, et ses polices, sous
// `polices/`) et la page de recette `recette.html`, la page enveloppée en document complet (`enveloppe`). Lu par
// l'exception `outillage` de la ligne de `COUCHES` du projet. #5582
// `construireLePaquetDuKit` construit le paquet du kit d'une page chargée par `<script>` hors module (`file://`), qui
// publie les exports de son entrée sous `globalThis.Kit`. #5236
import { build } from 'vite';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Le kit commun que toute page de projet lit à côté d'elle. */
const KIT = join(dirname(fileURLToPath(import.meta.url)), '../../hotes/kit');

/** Les options de vite de toute construction du dépôt, depuis le dossier `racine`, sans configuration de projet ni
 *  dossier public : les pages du kit et le pont de Godot (`hotes/godot/construire.mjs`). MyEdO/game#5192 */
export const optionsDeVite = (racine) => ({ root: racine, configFile: false, publicDir: false, logLevel: 'warn' });
/** La sortie de toute construction du dépôt : elle laisse le reste de son dossier, sans mesure de compression. */
export const SORTIE_DE_VITE = { emptyOutDir: false, reportCompressedSize: false };
/** La sortie d'une page : un paquet minifié pour le navigateur. */
const SORTIE = { ...SORTIE_DE_VITE, target: 'es2022', minify: true };

/** Les feuilles dans l'ordre de la cascade. Seul l'hôte choisit leurs chemins. */
const page = 'page.css';
const pions = '../pions/pions.css';
const cadres = [page, 'ecran.css', pions, 'tour.css'];
const edition = ['barreDEdition.css', 'voletsDEdition.css', 'inspecteurDEdition.css', '../pions/sceneDEdition.css', '../pions/carteDEdition.css'];
const atelier = [...cadres, ...edition, '../pions/plateaux/plateaux.css', 'themes/atelier.css', 'themes/atelier/encadre.css', 'themes/atelier/impression.css'];
const gestion = [...cadres, 'lieu.css', 'nuit.css', 'route.css', 'arrivee.css', 'bord.css', 'dossier.css', 'commerce.css', 'port.css', 'cote.css', 'colonie.css', 'themes/gestion.css'];
const THEMES = {
  edition: [...cadres, ...edition],
  campagne: [...gestion, '../pions/pageDeCampagne.css'],
  gestion,
  atelier,
  'atelier-classique': [...atelier, 'themes/atelier/classique.css'],
  aventure: [page, pions, 'tour.css', 'themes/aventure/base.css', 'ecran.css', 'themes/aventure/ecran.css', 'themes/aventure/pieces.css',
    'fiche.css', 'themes/aventure/fiche.css', 'themes/aventure/services.css', 'themes/aventure/lieux.css'],
};

/** La page d'un projet, sa façade et son entrée relatives à sa racine.
 * @param {{ racine: string, sortie: string, facade: string, entree: string, titre: string, theme: keyof typeof THEMES, sousPage?: boolean }} projet
 */
export function construireUnePage({ racine, sortie, facade, entree, titre, theme, sousPage = false }) {
  if (!Object.hasOwn(THEMES, theme)) throw new Error(`Thème de page inconnu : ${theme}`);
  const id = basename(racine);
  if (!/^[a-zA-Z0-9-]+$/.test(id)) throw new Error(`Identifiant de page invalide : ${id}`);
  const pleinEcran = theme === 'aventure';
  const chargement = '<span role="status">Le noyau de règles se charge…</span>';
  const corps = pleinEcran
    ? `<div id="jeu"${sousPage ? ' data-sous-page' : ''}><p id="chargement">${chargement}</p></div>
<div id="combat" hidden></div>
<div id="toast" role="status" hidden></div>`
    : `<main id="${id}" data-theme="${theme}"${sousPage ? ' data-sous-page' : ''}><p>${chargement}</p></main>`;
  const html = `<title>${titre.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</title>
${pleinEcran ? '<meta name="claude:viewport-fit-sides" content="cover">\n' : ''}<link rel="stylesheet" href="kit.css">
<link rel="stylesheet" href="pions.css">
${corps}
<template id="echec-du-demarrage">
  <main class="echec-du-demarrage" role="alert">
    <h1>Impossible d’ouvrir la partie</h1>
    <p>Le chargement a échoué. Vérifiez votre connexion puis réessayez.</p>
    <button type="button" class="plaque laiton armee"><div>Réessayer</div></button>
  </main>
</template>
<script type="module">
  try {
    await import('./jeu.js');
  } catch (erreur) {
    console.error(erreur);
    const avis = document.getElementById('echec-du-demarrage').content;
    const reprise = avis.querySelector('button');
    reprise.addEventListener('click', () => location.reload());
    document.body.replaceChildren(avis);
    reprise.focus();
  }
</script>
`;
  return construire({ racine, sortie, facade, entree }, html, 'pions.css', THEMES[theme].map((f) => join(KIT, f)), [habillageDuKit]);
}

/** Les planches de l'hôte et l'accueil du site fournissent leur propre document. */
export function construireUnePlanche({ racine, sortie, entree, feuilles }) {
  return construire({ racine, sortie, entree }, readFileSync(join(racine, 'index.html'), 'utf8'), 'jeu.css', feuilles.map((f) => join(racine, f)));
}

/** Le projet ne peut pas réintroduire sa feuille ou sa page par un import Vite, y compris via un module
 * intermédiaire ou une requête `?raw`. Les planches restent indépendantes. @type {import('vite').Plugin} */
const habillageDuKit = {
  name: 'habillage-du-kit',
  enforce: 'pre',
  load(id) {
    if (/\.(?:html?|css|less|s[ac]ss|styl(?:us)?|pcss|postcss)$/i.test(id.split('?')[0])) {
      this.error(`Habillage réservé au kit, choisir un thème au lieu d’importer ${id}`);
    }
  },
};

async function construire({ racine, sortie, facade, entree }, html, feuilleDePage, feuilles, greffons = []) {
  mkdirSync(sortie, { recursive: true });
  // Un seul paquet aux deux entrées, dont la façade exporte de plus ce que la page tire du dépôt avec elle. #5547
  await build({
    ...optionsDeVite(racine),
    plugins: [pointDEntree(resolve(racine, entree)), ...greffons],
    build: {
      lib: { entry: { ...(facade && { noyau: join(racine, facade) }), jeu: join(racine, entree) }, formats: ['es'], fileName: (_format, nom) => `${nom}.js` },
      rolldownOptions: { preserveEntrySignatures: 'allow-extension' },
      outDir: sortie,
      ...SORTIE,
    },
  });
  writeFileSync(join(sortie, feuilleDePage), feuilles.map((f) => readFileSync(f, 'utf8')).join('\n'));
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
      ...optionsDeVite(dirname(entree)),
      // Le paquet ne garde de la façade du noyau que ce que son entrée réexporte (`ICON_DEFS`). #5236
      build: { lib: { entry: entree, formats: ['iife'], name: 'Kit', fileName: () => 'kit.js' }, outDir: atelier, ...SORTIE, rollupOptions: { treeshake: { moduleSideEffects: false } } },
    });
    renameSync(join(atelier, 'kit.js'), fichier);
  } finally {
    rmSync(atelier, { recursive: true, force: true });
  }
}
