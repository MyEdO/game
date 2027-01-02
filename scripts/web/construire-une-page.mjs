// Les constructions web du kit commun (`hotes/kit`), par vite, sur les options de `options-de-vite.mjs`.
// `construireUnePage` construit la page web d'un projet pour le navigateur, sous `sortie` : `noyau.js` (la façade du noyau du projet, et tout module du dépôt qu'elle tire, une
// seule fois avec ses états de module), `jeu.js` (l'entrée de la page), qui en importe la façade et ces modules par
// `./noyau.js`, les longs textes et les dessins de la donnée sous `complements/` (`complements.mjs`), la page `index.html` en document complet (`enveloppe`), sa feuille `pions.css` (les feuilles du thème
// recollées dans l'ordre de la cascade) et le kit commun (`hotes/kit` : `kit.css`, les feuilles qu'il importe, dont sa
// tête `jetons.css`, et ses polices, sous `polices/`). Lu par l'exception `outillage` de la ligne de `COUCHES` du
// projet. #5582, MyEdO/game#5742
// `construireLePaquetDuKit` construit le paquet du kit d'une page chargée par `<script>` hors module (`file://`), qui
// publie les exports de son entrée sous `globalThis.Kit`. #5236
// `deposerLesEpingles` dépose à côté d'une page des fichiers d'un dossier épinglé du dépôt ; `deposerLesTextures`,
// les textures et leur `provenance.json`.
import { execFileSync } from 'node:child_process';
import { build } from 'vite';
import { copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { optionsDeVite, SORTIE_DE_VITE } from './options-de-vite.mjs';
import { declarationsDeVille } from './declarationsDeVille.mjs';
import { complements, sansAidesDAtelier, transcodeur } from './complements.mjs';
import { deposerLesFilms } from './films.mjs';
import { maisonsServies } from './maisons-servies.mjs';
import { proseSource } from '../source/prose-source-plugin.mjs';
import { assetsDuListage, chargerAssets } from '../../hotes/godot/asset/charger.mjs';
import { DOSSIER_DES_MODELES, LISTAGE, listage } from '../../hotes/godot/listage.mjs';
import { PROJETS_A_L_ANCIEN_KIT } from '../guards/lib/couches.mjs';
import { DOSSIER_DES_TEXTURES as dossier } from '../../hotes/godot/asset/dossierDeProduction.ts';

/** Le kit commun que toute page de projet lit à côté d'elle. */
const DEPOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const KIT = join(DEPOT, 'hotes/kit');

/** La sortie d'une page : un paquet minifié pour le navigateur. */
const SORTIE = { ...SORTIE_DE_VITE, target: 'es2022', minify: true };

/** Ce que pèse au plus, sous gzip, le code que l'entrée d'une page attend pour démarrer. #7810 */
const POIDS_DU_DEMARRAGE = 4_500_000;

/** Les feuilles qu'importe `feuille`, dans leur ordre. */
const importees = (feuille) => [...readFileSync(feuille, 'utf8').matchAll(/@import url\(([^)]+)\)/g)].map(([, url]) => url);

/** Les feuilles dans l'ordre de la cascade. Seul l'hôte choisit leurs chemins. */
const page = 'page.css';
const pions = '../pions/pions.css';
const enScene = ['piecesDeScene.css', 'grandeScene.css', 'pauseDeScene.css', 'accueilDeScene.css', 'vitrineDeScene.css'];
const plateau = [page, 'ecran.css', pions, 'tour.css'];
const monde = ['paysage.css', ...enScene, 'compendiumDeScene.css', 'devantLaScene.css', 'routeDeScene.css', 'carteDuMondeDeScene.css', 'comptoirDeScene.css'];
const partie = [...monde, 'citeDeScene.css', 'guide.css', 'guideDeVille.css', 'niveauDeScene.css', 'fenetresDeScene.css', 'combatDeScene.css', '../pions/ecranDeLaCarte.css', '../pions/pageDeCampagne.css', '../pions/immersion/immersion.css'];
/** L'ancien kit (`hotes/ancien`) : ses pièces, puis ce que chaque page restée à lui en ajoute, lus avant les écrans en scène qu'elle porte. */
const ancien = (...feuilles) => feuilles.map((f) => `../ancien/${f}.css`);
const pieces = importees(join(KIT, '../ancien/ancien.css')).map((f) => `../ancien/${f}`);
const cadres = [...pieces, page, ...ancien('page'), 'ecran.css', ...ancien('ecran'), pions, ...ancien('pions'), 'tour.css', ...ancien('tour')];
const THEMES = {
  campagne: [...plateau, ...partie],
  compendium: [...plateau, ...monde],
  atelier: [...plateau, '../pions/sceneDEdition.css', 'paysage.css', ...enScene, 'plancheDeScene.css', '../pions/plateaux/plateaux.css', 'devantLaScene.css', 'fenetresDeScene.css', 'combatDeScene.css', 'rencontreDeScene.css', 'personnageDeScene.css', 'themes/atelier.css', '../pions/ficheDePnj.css', 'themes/atelier/impression.css'],
  'atelier-de-ville': [page, 'ecran.css', ...enScene, '../pions/immersion/immersion.css', '../pions/immersion/atelierEmprises.css'],
};
/** Les thèmes des pages restées à l'ancien kit. */
const THEMES_ANCIENS = {
  edition: [...cadres, ...partie, ...ancien('barreDEdition', 'voletsDEdition', 'inspecteurDEdition'), '../pions/sceneDEdition.css', ...ancien('carteDEdition')],
  aventure: [...pieces, page, ...ancien('page'), pions, ...ancien('pions'), 'tour.css', ...ancien('tour', 'themes/aventure/base'), 'ecran.css', ...ancien('ecran', 'themes/aventure/ecran', 'themes/aventure/pieces',
    'fiche', 'themes/aventure/fiche', 'themes/aventure/services', 'themes/aventure/lieux'), ...enScene],
};

/** Les entrées qui prennent encore une feuille de l'ancien kit : l'éditeur, les projets restés à lui, et la recette de l'éditeur. */
const A_L_ANCIEN_KIT = [...PROJETS_A_L_ANCIEN_KIT.map((d) => `${d}/`), 'scripts/web/editeur.ts', 'scripts/recette/editeur-campagne.ts'];

/** Refuse une feuille de l'ancien kit à toute autre entrée du dépôt.
 * @param {string} entree le chemin absolu de l'entrée
 * @param {string[]} feuilles les chemins absolus des feuilles de la page */
function refuserLAncienKit(entree, feuilles) {
  const chemin = relative(DEPOT, entree).replaceAll('\\', '/');
  const ancienne = feuilles.map((f) => relative(DEPOT, f).replaceAll('\\', '/')).find((f) => f.startsWith('hotes/ancien/'));
  if (ancienne && !chemin.startsWith('..') && !A_L_ANCIEN_KIT.some((d) => chemin.startsWith(d)))
    throw new Error(`${ancienne} est de l’ancien kit, fermé aux pages neuves : ${chemin} prend un thème parmi ${Object.keys(THEMES).join(', ')}`);
}

/** La page d'un projet, sa façade et son entrée relatives à sa racine, ses `films` déposés à côté d'elle (`deposerLesFilms`).
 * @param {{ racine: string, sortie: string, facade: string, entree: string, titre: string, theme: keyof typeof THEMES | keyof typeof THEMES_ANCIENS, films?: { dossier: string, ids: readonly string[] }, greffons?: import('vite').Plugin[] }} projet
 */
export async function construireUnePage({ racine, sortie, facade, entree, titre, theme, films, greffons = [] }) {
  const aLAncien = Object.hasOwn(THEMES_ANCIENS, theme);
  if (!aLAncien && !Object.hasOwn(THEMES, theme)) throw new Error(`Thème de page inconnu : ${theme}`);
  const id = basename(racine);
  if (!/^[a-zA-Z0-9-]+$/.test(id)) throw new Error(`Identifiant de page invalide : ${id}`);
  const pleinEcran = theme === 'aventure';
  const chargement = '<span role="status">Le noyau de règles se charge…</span>';
  const corps = pleinEcran
    ? `<div id="jeu"><p id="chargement">${chargement}</p></div>
<div id="combat" hidden></div>
<div id="toast" role="status" hidden></div>`
    : `<main id="${id}" data-theme="${theme}"${films ? ` data-films="${films.ids.join(' ')}"` : ''}><p>${chargement}</p></main>`;
  const html = `<title>${titre.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</title>
${pleinEcran ? '<meta name="claude:viewport-fit-sides" content="cover">\n' : ''}<link rel="stylesheet" href="kit.css">
<link rel="stylesheet" href="pions.css">${facade ? '\n<link rel="modulepreload" href="noyau.js">' : ''}
${corps}
<template id="echec-du-demarrage">
  <main class="echec-du-demarrage gs-chrome gs-devant" role="alert">
    <h1>Impossible d’ouvrir la partie</h1>
    <p>Le chargement a échoué. Vérifiez votre connexion puis réessayez.</p>
    <button type="button" class="gs-appel"><span>Réessayer</span></button>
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
  await construire({ racine, sortie, facade, entree }, html, 'pions.css', [...(aLAncien ? THEMES_ANCIENS : THEMES)[theme], 'themes/uni.css', ...(aLAncien ? ancien('themes/uni') : [])].map((f) => join(KIT, f)), [habillageDuKit, ...greffons]);
  if (films) deposerLesFilms({ ...films, sortie });
}

/** Les planches de l'hôte et l'accueil du site fournissent leur propre document. */
export function construireUnePlanche({ racine, sortie, entree, feuilles }) {
  return construire({ racine, sortie, entree }, readFileSync(join(racine, 'index.html'), 'utf8'), 'jeu.css', feuilles.map((f) => join(racine, f)));
}

/**
 * Dépose sous `sortie` les `fichiers` du dossier épinglé `dossier` du dépôt (`hotes/godot/asset/epingles.ts`),
 * où `recupererEpingles` les dépose, tirés du cache ou de la Release des modèles et vérifiés par leur SHA-256.
 * @param {{ dossier: string, fichiers: Iterable<string>, sortie: string, recupererEpingles: (o: { dossiers: string[] }) => Promise<void> }} depot
 */
export async function deposerLesEpingles({ dossier, fichiers, sortie, recupererEpingles }) {
  await recupererEpingles({ dossiers: [dossier] });
  mkdirSync(sortie, { recursive: true });
  for (const fichier of fichiers) copyFileSync(join(dossier, fichier), join(sortie, fichier));
}

/**
 * Dépose sous `sortie` chaque texture épinglée du dépôt et sa `provenance.json`, dont les clés disent à la page
 * quelles textures existent (`deposerLesEpingles`).
 * @param {string} sortie
 */
export async function deposerLesTextures(sortie) {
  const { recupererEpingles, fichiersEpingles } = await chargerAssets([
    "export { recupererEpingles, fichiersEpingles } from '/hotes/godot/asset/epingles.ts';",
  ]);
  const fichiers = ['provenance.json', ...fichiersEpingles(dossier).map((e) => e.fichier)];
  await deposerLesEpingles({ dossier, fichiers, sortie, recupererEpingles });
}

/** Le peuplement de la ville `document` (`src/scenes/peuplements/`), qu'elle en ait un ou non. */
export const peuplementDe = (document) => join(DEPOT, 'src/scenes/peuplements', `${document}.json`);
/** Vrai d'une ville qui a son peuplement : elle a des habitants. */
export const estPeuplee = (document) => existsSync(peuplementDe(document));

export function villesDImmersion(projet) {
  const projets = join(KIT, '../../projets'), documents = join(KIT, '../../src/scenes/villes');
  const scenarios = new Set(), bases = new Set(), declares = new Set();
  const identifiant = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]+$/.test(id);
  function lire(document, base, source, attendu, fichier = document + '.json') {
    if (!identifiant(document) || (source && !identifiant(attendu)))
      throw new Error(`Identifiant de scénario ou de document invalide dans ${fichier}`);
    if (typeof base !== 'string' || !base.split('/').every(identifiant))
      throw new Error(`Chemin relatif de ville invalide dans ${fichier}`);
    const geometrie = join(documents, document + '.json');
    const ville = JSON.parse(readFileSync(geometrie, 'utf8'));
    const scenario = ville.scene?.id;
    if (ville.id !== document || !identifiant(scenario) || (source && scenario !== attendu) || typeof ville.label !== 'string' || !ville.label.trim())
      throw new Error(`Identité du document ${geometrie} incompatible avec ${fichier}.`);
    if (scenarios.has(scenario) || (!source && existsSync(join(KIT, '../pions/immersion/vues', scenario + '.json'))))
      throw new Error(`Scénario d’immersion déjà déclaré : ${scenario}`);
    if ([...bases].some((b) => b === base || base.startsWith(b + '/') || b.startsWith(base + '/')))
      throw new Error(`Destination partagée par plusieurs villes : ${base}`);
    scenarios.add(scenario);
    bases.add(base);
    declares.add(document);
    return { scenario, document, source, base, geometrie, label: ville.label };
  }
  const villes = declarationsDeVille(projets, projet).map(({ source, fichier, scenario, ville, document }) =>
    lire(document, ville, source, scenario, fichier));
  if (!projet) {
    const fichiers = readdirSync(documents, { withFileTypes: true })
      .filter((d) => d.isFile() && d.name.endsWith('.json')).map((d) => d.name).sort();
    for (const fichier of fichiers) {
      const document = basename(fichier, '.json');
      if (!declares.has(document)) villes.push(lire(document, 'villes/' + document));
    }
  }
  return villes;
}

export function deposerLesVillesDImmersion(sortie, villes = villesDImmersion()) {
  const chemins = Object.create(null);
  for (const { scenario, document, source, base, geometrie, label } of villes) {
    const destination = join(sortie, base);
    mkdirSync(destination, { recursive: true });
    writeFileSync(join(destination, 'ville.json'), JSON.stringify(JSON.parse(readFileSync(geometrie, 'utf8'))));
    chemins[scenario] = { base, label, releve: !!source, document };
  }
  mkdirSync(join(sortie, 'vues'), { recursive: true });
  writeFileSync(join(sortie, 'vues/villes.json'), JSON.stringify(chemins));
}

/** Le premier projet de ville qui livre des modèles d'habitants : une ville sans projet y prend les siens. */
const projetAuxModeles = () => declarationsDeVille(join(DEPOT, 'projets')).find(({ source }) => existsSync(join(source, 'releve/habitants/index.json')))?.source;

/** Prépare ce que la ville sert de ses habitants : ses fiches et leurs modèles ; sans projet, tous les modèles dès qu'elle a un peuplement. */
async function preparerLesHabitants({ source, document }, cible) {
  const dossier = join(cible, 'habitants');
  const existant = lstatSync(dossier, { throwIfNoEntry: false });
  const fiches = source && join(source, 'releve/habitants.json');
  const texte = fiches && existsSync(fiches) ? readFileSync(fiches, 'utf8') : '[]\n';
  const population = JSON.parse(texte);
  if (!Array.isArray(population)) throw new Error(`Population invalide : ${fiches}`);
  const modelesDe = source ?? (estPeuplee(document) ? projetAuxModeles() : undefined);
  const origine = modelesDe && join(modelesDe, 'releve/habitants'), lireLeCatalogue = () => JSON.parse(readFileSync(join(origine, 'index.json'), 'utf8'));
  const demandes = new Set(source ? population.map((fiche) => fiche.modele) : origine ? lireLeCatalogue().modeles.map(({ id }) => id) : []);
  const fichiers = new Set();
  let index;
  if (demandes.size) {
    const catalogue = lireLeCatalogue();
    const modeles = catalogue.modeles.filter(({ id }) => demandes.has(id));
    for (const { id, fichier, redistribution } of modeles) {
      if (typeof id !== 'string' || !id || !demandes.delete(id)) throw new Error(`Modèle d’habitant invalide ou dupliqué : ${id}`);
      if (redistribution !== true) throw new Error(`Modèle d’habitant sans droit de redistribution : ${id}`);
      if (typeof fichier !== 'string' || !/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.glb$/.test(fichier)) {
        throw new Error(`Fichier de modèle d’habitant invalide : ${fichier}`);
      }
      fichiers.add(fichier);
    }
    if (demandes.size) throw new Error(`Modèles d’habitants absents du catalogue de ${modelesDe} : ${[...demandes].join(', ')}`);
    const { recupererEpingles } = await chargerAssets(["export { recupererEpingles } from '/hotes/godot/asset/epingles.ts';"]);
    await recupererEpingles({ dossiers: [origine] });
    index = { ...catalogue, modeles };
  }
  if (existant) {
    if (!existant.isDirectory()) throw new Error(`Destination des habitants invalide : ${dossier}`);
    const orphelins = readdirSync(dossier, { withFileTypes: true })
      .filter((f) => !f.isFile() || !(fichiers.has(f.name) || (index && f.name === 'index.json')));
    if (orphelins.length) throw new Error(`Fichiers d’habitants orphelins dans ${dossier} : ${orphelins.map((f) => f.name).join(', ')}`);
  }
  return () => {
    if (source) writeFileSync(join(cible, 'habitants.json'), texte);
    if (!index) return;
    mkdirSync(dossier, { recursive: true });
    for (const fichier of fichiers) copyFileSync(join(origine, fichier), join(dossier, fichier));
    writeFileSync(join(dossier, 'index.json'), JSON.stringify(index, null, 2) + '\n');
  };
}

/** Les textures, les vues et les modèles pour une visite sur serveur statique. Le plan du relevé (`atelier.json › url`)
 *  n'est déposé qu'avec un plan local (`planLocal`) : sans lui, le relevé déposé ne nomme aucun plan, et la sortie
 *  n'en porte aucun. */
export async function deposerLesRessourcesDImmersion(sortie, villes = [], planLocal) {
  const habitants = new Map();
  for (const ville of villes) habitants.set(ville.base, await preparerLesHabitants(ville, join(sortie, ville.base, 'releve')));
  await deposerLesTextures(join(sortie, 'textures'));
  const vues = join(KIT, '../pions/immersion/vues');
  cpSync(vues, join(sortie, 'vues'), { recursive: true, filter: (source) => source === vues || source.endsWith('.json') });
  deposerLesVillesDImmersion(sortie, villes);
  const vehicules = new Set(JSON.parse(readFileSync(join(KIT, '../../src/data/props.json'), 'utf8')).flatMap((p) => p.vehicule?.id ?? []));
  for (const { source, base } of villes) {
    const destination = join(sortie, base);
    const cible = join(destination, 'releve');
    if (!source) {
      rmSync(cible, { recursive: true, force: true });
      habitants.get(base)();
      continue;
    }
    const releve = resolve(source, 'releve');
    for (const fichier of ['adresses.json', 'panoramas.json']) copyFileSync(join(source, fichier), join(destination, fichier));
    rmSync(cible, { recursive: true, force: true });
    cpSync(releve, cible, {
      recursive: true,
      filter: (chemin) => chemin !== join(releve, 'habitants') && chemin !== join(releve, 'habitants.json'),
    });
    habitants.get(base)();
    const atelier = join(cible, 'atelier.json');
    if (!planLocal) {
      rmSync(join(destination, 'plan-local.png'), { force: true });
      if (existsSync(atelier)) {
        const releveSansPlan = JSON.parse(readFileSync(atelier, 'utf8'));
        delete releveSansPlan.url;
        writeFileSync(atelier, JSON.stringify(releveSansPlan));
      }
    }
    const flotte = join(releve, 'vehicules.json');
    if (existsSync(flotte)) for (const { definition } of JSON.parse(readFileSync(flotte, 'utf8'))) vehicules.add(definition);
  }
  if (planLocal) {
    const cibles = villes.filter(({ source, base }) => {
      if (!source) return false;
      const atelier = join(source, 'releve/atelier.json');
      if (!existsSync(atelier)) return false;
      const { url } = JSON.parse(readFileSync(atelier, 'utf8'));
      return url === `./${base}/plan-local.png` || url === `${base}/plan-local.png`;
    });
    if (cibles.length !== 1) throw new Error(`Le plan local doit correspondre à un seul atelier de ville, trouvé : ${cibles.length}.`);
    copyFileSync(planLocal, join(sortie, cibles[0].base, 'plan-local.png'));
  }
  await deposerLesModelesDImmersion(sortie, vehicules);
}

/** Les corps de créatures, kits d’arête et décors rigides, tirés du cache ou de la Release des modèles, avec le listage de leurs GLB. */
export async function deposerLesModelesDImmersion(sortie, vehicules = new Set()) {
  const { recupererModeles } = await chargerAssets([]);
  await recupererModeles({ dossier: DOSSIER_DES_MODELES });
  const { estBase, fichiersDuModele } = await assetsDuListage();
  const servi = await listage(DOSSIER_DES_MODELES);
  const modeles = Object.entries(servi.manifestes).filter(([, m]) => (estBase(m) && !m.gabarit)
    || (m.categorie === 'arete' && m.cle.kit)
    || (m.categorie === 'decor' && m.cle.prop && m.liaison?.mode === 'rigide')
    || (m.categorie === 'vehicule' && vehicules.has(m.cle.definition) && m.liaison?.mode === 'rigide'));
  for (const definition of vehicules) {
    if (!modeles.some(([, m]) => m.categorie === 'vehicule' && m.cle.definition === definition)) throw new Error(`Véhicule indisponible : ${definition}`);
  }
  const erreurs = servi.erreurs.filter((e) => e.startsWith('arete--') || e.startsWith(DOSSIER_DES_MODELES));
  if (!modeles.some(([, m]) => m.categorie === 'arete') || erreurs.length) throw new Error(`Kits d’arête indisponibles : ${erreurs.join('\n')}`);
  const cible = join(sortie, 'modeles');
  mkdirSync(cible, { recursive: true });
  for (const [id] of modeles) {
    const { glb } = fichiersDuModele(id);
    copyFileSync(join(DOSSIER_DES_MODELES, glb), join(cible, glb));
  }
  const osDesRigides = Object.fromEntries(modeles.map(([id]) => [id, servi.osDesRigides[id]]));
  writeFileSync(join(cible, LISTAGE), JSON.stringify({ manifestes: Object.fromEntries(modeles), osDesRigides, erreurs }));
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

/** Le texte de la feuille `f`. Une accolade non fermée y emboîterait toutes les feuilles collées après elle, sans erreur au navigateur.
 * @param {string} f */
function lireLaFeuille(f) {
  const texte = readFileSync(f, 'utf8'), regles = texte.replace(/\/\*[\s\S]*?\*\//g, '');
  if (regles.split('{').length !== regles.split('}').length) throw new Error(`Accolades mal fermées dans ${relative(DEPOT, f)}`);
  return texte;
}

async function construire({ racine, sortie, facade, entree }, html, feuilleDePage, feuilles, greffons = []) {
  refuserLAncienKit(resolve(racine, entree), feuilles);
  const styles = feuilles.map(lireLaFeuille).join('\n');
  mkdirSync(sortie, { recursive: true });
  // Un seul paquet aux deux entrées, dont la façade exporte de plus ce que la page tire du dépôt avec elle. #5547
  const [{ output }] = await build({
    ...optionsDeVite(racine),
    base: './',
    plugins: [proseSource(), maisonsServies(racine), ...complements(), sansAidesDAtelier(), transcodeur(), pointDEntree(resolve(racine, entree)), ...greffons],
    // Un fil de fond ne garde du dépôt que ce que son module emploie. #7374
    worker: { format: 'es', plugins: () => [proseSource()], rolldownOptions: { treeshake: { moduleSideEffects: false } } },
    build: {
      lib: { entry: { ...(facade && { noyau: join(racine, facade) }), jeu: join(racine, entree) }, formats: ['es'], fileName: (_format, nom) => `${nom}.js` },
      rolldownOptions: { preserveEntrySignatures: 'allow-extension', output: { minify: true, assetFileNames: 'complements/[name]-[hash][extname]' } },
      outDir: sortie,
      ...SORTIE,
    },
  });
  peserLeDemarrage(output, sortie);
  writeFileSync(join(sortie, feuilleDePage), styles);
  writeFileSync(join(sortie, 'index.html'), enveloppe(html));
  for (const feuille of ['kit.css', ...importees(join(KIT, 'kit.css'))]) copyFileSync(join(KIT, feuille), join(sortie, feuille));
  cpSync(join(KIT, 'polices'), join(sortie, 'polices'), { recursive: true });
}

/** Refuse un paquet dont l'entrée attend, avec tout ce qu'elle importe d'emblée, plus de `POIDS_DU_DEMARRAGE`. #7810
 * @param {import('vite').Rolldown.RolldownOutput['output']} output
 * @param {string} sortie */
function peserLeDemarrage(output, sortie) {
  const morceaux = new Map(output.filter((o) => o.type === 'chunk').map((o) => [o.fileName, o]));
  const attendus = new Set(['jeu.js']);
  for (const nom of attendus) for (const importe of morceaux.get(nom).imports) if (morceaux.has(importe)) attendus.add(importe);
  const poids = [...attendus].map((nom) => [nom, gzipSync(morceaux.get(nom).code).length]);
  const total = poids.reduce((somme, [, n]) => somme + n, 0);
  if (total <= POIDS_DU_DEMARRAGE) return;
  throw new Error(`${sortie} : ${total} octets sous gzip à télécharger avant le premier écran, ${POIDS_DU_DEMARRAGE} au plus (${poids.map(([nom, n]) => `${nom} ${n}`).join(', ')}). `
    + 'Un dessin ou un texte se range dans une liste de `src/data`, que `complements.mjs` sort du paquet ; un module qu’un seul écran emploie se charge par `import()`.');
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
 * Le document complet d'une page `html` : rendu en mode standard, lu en UTF-8, à la largeur de l'appareil, sa version
 * (`versionDuDepot`) à sa tête.
 * MyEdO/game#5742
 * @param {string} html
 */
const enveloppe = (html) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="version" content="${versionDuDepot()}"></head><body>${html}</body></html>`;

/** La version que porte une page construite : le commit du dépôt, qu'un signalement nomme. MyEdO/game#7765 */
const versionDuDepot = () => execFileSync('git', ['rev-parse', 'HEAD'], { cwd: KIT, encoding: 'utf8' }).trim();

