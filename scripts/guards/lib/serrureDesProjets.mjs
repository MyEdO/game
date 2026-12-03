// LA SERRURE DES ZONES DE LECTURE DU DÉPÔT : les passerelles de lecture du dépôt (`lister.mjs`, `sourceCorpus.mjs`)
// la consultent AVANT tout mémo, et refusent un chemin d'une zone gardée de CE dépôt que ne couvre aucune passe ; une
// lecture récursive d'un de ses ancêtres l'EXCLUT (`exigerLaPorte`).
// - `projets/` (#5037), gardé partout : une passe ne se frappe que par un sceau que la serrure ne remet qu'à son
//   module, APPELANT RÉEL lu sur la pile : la porte (`porteDesProjets.mjs`, `sceauDeLaPorte`), dont « qui lit les
//   projets » est la clôture d'imports qui l'atteint (`clotureDImports`, `importGraph.mjs`), et la photo de l'arbre
//   (`photoArbre.mjs`, `sceauDeLaPhoto`), qui lit l'arbre ENTIER, `Source/` compris, et garde sa passe privée : la porte importée, chacun
//   de ses importeurs lirait les projets. Les passerelles importent la serrure, jamais la porte.
// - `Source/` (#5573), gardé sous test seulement (`ARMEMENT_DU_SOURCE`, lu au chargement et à chaque jugement, COLLANT :
//   un hôte qui l'arme après avoir chargé la serrure, `vitest.config.ts`, arme aussi son propre processus, et le vider
//   ensuite ne le désarme pas). Seules l'ouvrent la passe du sceau que la serrure ne remet qu'au module de sa porte
//   (`scripts/source/porteDuSource.mjs`), qui ne l'exporte pas, et la passe privée de la photo de l'arbre
//   (`sceauDeLaPhoto`, l'arbre ENTIER) ; aucune clôture d'imports ne l'admet.
// Une zone se juge sur le chemin RÉEL (`realpath`, liens et jonctions résolus), sans casse sous win32 ; un chemin qui
// reste sous deux séparateurs après `realpath` (partage `\\hote\C$`, `\\?\UNC\`), hors tube, se juge par IDENTITÉ
// (`dev:ino`) de ses ancêtres à la racine de la zone.
// Hors de la barre, évasions délibérées déclarées : falsification de builtins ou d'`Error` dans le processus, avant ou
// après le chargement (`path.relative` et `syncBuiltinESMExports`, accesseur sur `Error.prepareStackTrace`,
// `Error.captureStackTrace` remplacé avant le chargement), `vm.runInThisContext` à `filename`, `process.binding('fs')`,
// enfant à environnement vidé, enfant à la zone `Source/` désarmée (`envDeRendu`, de destination le rendu d'un générateur de `GENERATORS` ou un vérificateur
// `NON_GENERATOR_CHECKS` de `scripts/docs/build-all.mjs`, lancé par build-all, par `registry-gen` (`vitest.config.ts`) ou par
// un banc de rendu (`manual-docs-ratchet.test.mjs`, `rendre-cible.test.mjs`, dont l'enfant joue un corps écrit par le banc,
// `scripts/raw/lib/rendreDesarme.testkit.mjs`), ou une migration datée jouée dans un dépôt jetable au `Source/` forgé,
// `joue`, `scripts/migrations/lib/joue.mjs`), binaire hors node, `Worker` à `eval: true`. Résidus déclarés : une lecture faite dans une
// ressource asynchrone de longue vie (minuterie, file, émetteur) se juge pour le module qui l'a CRÉÉE ; une copie native
// récursive à `dereference` à travers un alias posé hors zone (`fs.cpSync`) copie sans jugement.
import { realpathSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, isAbsolute, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI_FICHIER = fileURLToPath(import.meta.url);
const ICI = dirname(ICI_FICHIER);
/** La racine de CE dépôt : la serrure ne garde que ses zones. */
export const DEPOT = join(ICI, '..', '..', '..');

/** La variable d'environnement qui arme la zone `Source/` : `'1'`. */
export const ARMEMENT_DU_SOURCE = 'WFRP_TESTS_ZONE_SOURCE';

/** L'environnement d'un enfant qui REND un générateur : `env`, la zone `Source/` désarmée. Un rendu lit le Source réel
 *  en production ; il n'est pas un test qui fige une valeur du Source (#5573). */
export const envDeRendu = (env = process.env) => ({ ...env, [ARMEMENT_DU_SOURCE]: '' });

// Capturés au chargement : `syncBuiltinESMExports` relie les imports nommés de `node:fs` aux enveloppes de
// l'intercepteur, et `Error.captureStackTrace` se remplace par une affectation.
const realpath = realpathSync.native;
const stat = statSync;
const capturer = Error.captureStackTrace;

/** Les sites de la pile au-dessus de l'appel de `fonction`, du plus proche au plus lointain. */
function sitesDeLaPile(fonction) {
  const limite = Error.stackTraceLimit;
  const preparer = Error.prepareStackTrace;
  Error.stackTraceLimit = Infinity;
  Error.prepareStackTrace = (_e, sites) => sites;
  try {
    const pile = {};
    capturer(pile, fonction);
    return pile.stack;
  } finally {
    Error.prepareStackTrace = preparer;
    Error.stackTraceLimit = limite;
  }
}

/** Le fichier d'un site de pile, sans requête ni schéma `file:`, aux séparateurs de la plateforme (Vitest nomme ses
 *  sites `C:/…`), `null` hors d'un fichier. */
function fichierDuSite(site) {
  const nom = site?.getFileName();
  if (!nom || nom.startsWith('node:')) return null;
  const sansRequete = nom.replace(/[?#].*$/, '');
  if (sansRequete.startsWith('file:')) return fileURLToPath(sansRequete);
  return sansRequete.startsWith(sep) || /^[A-Za-z]:[\\/]/.test(sansRequete) ? normalize(sansRequete) : null;
}

/** Le fichier qui EXÉCUTE la serrure : le sien, ou celui d'un paquet qui l'embarque (le chargeur de configuration de
 *  Vite, `node_modules/.vite-temp/`, dont les sites de pile portent le nom du paquet). */
function cadreDeLAppelant() {
  return sitesDeLaPile(cadreDeLAppelant)[0];
}
const FICHIER_EXECUTE = fichierDuSite(cadreDeLAppelant());

/** Le dossier du paquet `vite` que résout CE dépôt, `null` sans lui (une copie de la serrure hors du dépôt). */
const VITE = (() => {
  try {
    return dirname(createRequire(join(DEPOT, 'package.json')).resolve('vite/package.json'));
  } catch {
    return null;
  }
})();

/** Le site `site` est-il un CHARGEUR DE MODULES, qui lit le texte d'un module de son graphe : celui de node
 *  (`node:internal/modules/`), ou celui de Vite, `loadAndTransform`, qui lit le module qu'aucun greffon ne charge
 *  (`pluginContainer.load`) pour `ssrLoadModule`, son module runner et `runnerImport`. Nominatif : aucune marque
 *  structurelle ne distingue la lecture d'un chargeur, que Vite fait hors de toute chaîne d'attentes de l'appelant. */
function estUnChargeur(site) {
  if (site?.getFileName()?.startsWith('node:internal/modules/')) return true;
  const fichier = VITE !== null && site?.getFunctionName() === 'loadAndTransform' ? fichierDuSite(site) : null;
  if (fichier === null) return false;
  const rel = relative(VITE, fichier);
  return !rel.startsWith('..') && !isAbsolute(rel);
}

/** La pile au-dessus de l'appel de `fonction` : ses `modules`, du plus proche au plus lointain (ses fichiers hors de
 *  node, de `node_modules` et de `exclu`), et si son site le plus proche est d'un `chargeur` de modules
 *  (`estUnChargeur`). */
export function pileDeLaLecture(fonction, exclu) {
  const sites = sitesDeLaPile(fonction);
  const fichiers = sites.map(fichierDuSite);
  return {
    modules: [...new Set(fichiers.filter((f) => f && f !== exclu && !f.split(/[\\/]/).includes('node_modules')))],
    chargeur: estUnChargeur(sites[0]),
  };
}

const ABSENT = new Set(['ENOENT', 'ENOTDIR', 'ENAMETOOLONG']);
/** Un tube ou une boîte aux lettres de l'espace des périphériques win32 : le résoudre s'y CONNECTE. */
const TUBE = /^[\\/]{2}\.[\\/](?:pipe|mailslot)[\\/]/i;
/** Un chemin sous deux séparateurs : partage réseau ou espace de noms win32. */
const DEUX_SEPARATEURS = /^[\\/]{2}/;
/** Le chemin réel de `abs` (absolu) ; un absent se résout par son plus proche ancêtre présent ; un tube reste tel quel. */
function cheminReel(abs) {
  if (TUBE.test(abs)) return abs;
  try {
    return realpath(abs);
  } catch (erreur) {
    if (!ABSENT.has(erreur?.code)) return abs;
    const parent = dirname(abs);
    return parent === abs ? abs : join(cheminReel(parent), basename(abs));
  }
}
const plier = process.platform === 'win32' ? (chemin) => chemin.toLowerCase() : (chemin) => chemin;
const DEPOT_REEL = cheminReel(DEPOT);

/** L'identité `dev:ino` de `chemin`, `null` s'il est illisible. */
function identite(chemin) {
  try {
    const { dev, ino } = stat(chemin, { bigint: true });
    return `${dev}:${ino}`;
  } catch {
    return null;
  }
}

/** Le chemin `dossier` sous chacun de ses ancêtres présents, par identité (`dev:ino`), calculé une fois ; `null` si le
 *  dossier est absent : `racine` son identité, `ancetres` l'identité de chacun (lui compris) vers son chemin.
 *  @type {Map<string, { racine: string, ancetres: Map<string, string> } | null>} */
const IDENTITES = new Map();
function identitesDesAncetres(dossier) {
  if (!IDENTITES.has(dossier)) {
    const racine = identite(dossier);
    let ancetres = null;
    if (racine !== null) {
      ancetres = new Map([[racine, dossier]]);
      for (let chemin = dossier, parent = dirname(chemin); parent !== chemin; chemin = parent, parent = dirname(chemin)) {
        const id = identite(parent);
        if (id !== null) ancetres.set(id, parent);
      }
    }
    IDENTITES.set(dossier, ancetres === null ? null : { racine, ancetres });
  }
  return IDENTITES.get(dossier);
}

/** Le chemin LOCAL de `reel` sous la zone `dossier`, jugé par identité : le premier de ses ancêtres (lui compris, un
 *  absent par son plus proche ancêtre présent) qui EST la zone ; sous `ancetres`, `reel` présent qui contient la zone.
 *  `null` hors de la zone. */
function parIdentite(reel, dossier, ancetres) {
  const zone = identitesDesAncetres(dossier);
  if (zone === null) return null;
  const queue = [];
  for (let chemin = reel; ; chemin = dirname(chemin)) {
    const id = identite(chemin);
    if (id === zone.racine) return join(dossier, ...queue);
    if (ancetres && queue.length === 0 && id !== null && zone.ancetres.has(id)) return zone.ancetres.get(id);
    if (dirname(chemin) === chemin) return null;
    queue.unshift(basename(chemin));
  }
}

/** Le chemin réel `reel` sous la zone `dossier`, jugé par nom ; `null` hors de la zone. */
function parNom(reel, dossier, ancetres) {
  const lu = plier(reel);
  const zone = plier(dossier);
  const contenant = lu.endsWith(sep) ? lu : lu + sep;
  return lu === zone || lu.startsWith(zone + sep) || (ancetres && zone.startsWith(contenant)) ? reel : null;
}

/** Les passes des projets : `{ lit: 'tous' } | { lit: 'projet', projet }`. @type {WeakSet<object>} */
const PASSES_DES_PROJETS = new WeakSet();
const PORTE_DES_PROJETS = join(ICI, 'porteDesProjets.mjs');
const PHOTO_DE_L_ARBRE = join(ICI, 'photoArbre.mjs');
/** Les passes du Source : `{ lit: 'source' }` de sa porte, `{ lit: 'tous' }` de la photo. @type {WeakSet<object>} */
const PASSES_DU_SOURCE = new WeakSet();
const PORTE_DU_SOURCE = join(ICI, '..', '..', 'source', 'porteDuSource.mjs');

/** Le sceau dont chaque passe entre dans chacun des ensembles `passes`, remis par `nom` au seul module `porte`, appelant
 *  RÉEL (le site de pile qui appelle `fonction`), ou, la serrure embarquée dans un paquet, le paquet même ; un argument
 *  n'y est pas lu. */
function remettreLeSceau(fonction, nom, porte, passes) {
  const appelant = fichierDuSite(sitesDeLaPile(fonction)[0]);
  const embarquee = FICHIER_EXECUTE !== ICI_FICHIER && appelant === FICHIER_EXECUTE;
  if (!embarquee && (appelant === null || relative(porte, appelant) !== '')) {
    throw new Error(`${nom} : le sceau ne se remet qu'à ${relative(DEPOT, porte)}, pas à ${appelant ?? 'un appelant hors module'}`);
  }
  return (lecture) => {
    const passe = Object.freeze({ ...lecture });
    for (const ensemble of passes) ensemble.add(passe);
    return passe;
  };
}

/** Le sceau des passes des projets, remis au seul module de la porte des projets (`remettreLeSceau`). */
export function sceauDeLaPorte() {
  return remettreLeSceau(sceauDeLaPorte, 'sceauDeLaPorte', PORTE_DES_PROJETS, [PASSES_DES_PROJETS]);
}

/** Le sceau des passes de l'arbre ENTIER, projets et Source, remis au seul module de la photo de l'arbre
 *  (`remettreLeSceau`). */
export function sceauDeLaPhoto() {
  return remettreLeSceau(sceauDeLaPhoto, 'sceauDeLaPhoto', PHOTO_DE_L_ARBRE, [PASSES_DES_PROJETS, PASSES_DU_SOURCE]);
}

/** Le sceau des passes du Source, remis au seul module de la porte du Source (`remettreLeSceau`). */
export function sceauDuSource() {
  return remettreLeSceau(sceauDuSource, 'sceauDuSource', PORTE_DU_SOURCE, [PASSES_DU_SOURCE]);
}

/** La passe `porte` admet-elle la lecture du chemin `rel` (POSIX, depuis le dépôt) sous `projets/` ? */
function admetUnProjet(porte, rel) {
  if (!PASSES_DES_PROJETS.has(porte)) return false;
  if (porte.lit === 'tous') return true;
  const dossier = plier(`projets/${porte.projet}`);
  const lu = plier(rel);
  return lu === dossier || lu.startsWith(`${dossier}/`);
}

let sourceArme = false;
/** La zone `Source/` est-elle armée ? Collant : une fois `'1'` vu, elle le reste dans ce processus. */
const sourceEstArme = () => (sourceArme ||= process.env[ARMEMENT_DU_SOURCE] === '1');
sourceEstArme();

/** Les zones gardées : leur nom (dossier de la racine), leur chemin réel, si elle est armée, leur juge de passe et la
 *  porte qu'un refus désigne. */
const ZONES = Object.freeze([
  { nom: 'projets', armee: () => true, guide: 'un lecteur de projet passe par la porte (scripts/guards/lib/porteDesProjets.mjs, #5037)', admet: admetUnProjet },
  { nom: 'Source', armee: sourceEstArme, guide: 'un lecteur du Source passe par sa porte (scripts/source/porteDuSource.mjs, #5573)', admet: (porte) => PASSES_DU_SOURCE.has(porte) },
].map((zone) => Object.freeze({ ...zone, dossier: join(DEPOT_REEL, zone.nom) })));

/**
 * Les zones gardées que couvre `abs` : il est la zone ou un chemin sous elle (`dedans`), ou, sous `ancetres`, un de
 * ses ancêtres (une lecture récursive qui y descendra), et `sous` est alors le chemin POSIX de la zone depuis lui. Le
 * prédicat UNIQUE des passerelles et de la serrure des lectures brutes. `reel` est le chemin local qui la couvre.
 * @param {string} abs @param {{ ancetres?: boolean }} [options]
 * @returns {({ zone: { nom: string, dossier: string }, reel: string } & ({ dedans: true } | { dedans: false, sous: string }))[]}
 */
export function zonesCouvertes(abs, { ancetres = false } = {}) {
  const reel = cheminReel(resolve(abs));
  const juger = DEUX_SEPARATEURS.test(reel) && !TUBE.test(reel) ? parIdentite : parNom;
  const lieux = [];
  for (const zone of ZONES) {
    if (!zone.armee()) continue;
    const local = juger(reel, zone.dossier, ancetres);
    if (local === null) continue;
    const lu = plier(local);
    const dossier = plier(zone.dossier);
    lieux.push(lu === dossier || lu.startsWith(dossier + sep) ? { zone, reel: local, dedans: true }
      : { zone, reel: local, dedans: false, sous: relative(local, zone.dossier).split(sep).join('/') });
  }
  return lieux;
}

/** Le chemin réel `reel` relatif au dépôt, en POSIX. */
const relDuDepot = (reel) => relative(DEPOT_REEL, reel).split(sep).join('/');

/** Le refus de la serrure, seule erreur que reconnaît `estRefusDeLaPorte`. */
class RefusDeLaPorte extends Error {}

/** L'erreur `erreur` est-elle un refus de la serrure ? Un lecteur qui se replie sur un refus le reconnaît ainsi,
 *  jamais par son message. */
export const estRefusDeLaPorte = (erreur) => erreur instanceof RefusDeLaPorte;

/** Lève le refus de la lecture `lieu` (`zonesCouvertes`) par `passerelle`. */
export function refuserLaLecture({ zone, reel }, passerelle) {
  throw new RefusDeLaPorte(`${passerelle} : « ${relDuDepot(reel) || '.'} » couvre ${zone.nom}/ sans passe qui l'admette — ${zone.guide}`);
}

/**
 * Refuse que `passerelle` lise `abs` (absolu) sans passe qui l'admette, pour chaque zone qu'il est ou qu'il contient
 * (`zonesCouvertes`, `dedans`) ; sous `ancetres`, rend les zones dont il est un ancêtre et que la passe n'admet pas
 * entières : la lecture récursive les EXCLUT (`sous`).
 * @param {string} abs @param {object | undefined} porte @param {string} passerelle
 * @param {{ ancetres?: boolean }} [options]
 * @returns {{ zone: { nom: string, dossier: string }, reel: string, dedans: false, sous: string }[]}
 */
export function exigerLaPorte(abs, porte, passerelle, options = {}) {
  const exclues = [];
  for (const lieu of zonesCouvertes(abs, options)) {
    if (lieu.zone.admet(porte, relDuDepot(lieu.dedans ? lieu.reel : lieu.zone.dossier))) continue;
    if (lieu.dedans) refuserLaLecture(lieu, passerelle);
    exclues.push(lieu);
  }
  return exclues;
}
