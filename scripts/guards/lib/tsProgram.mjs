import path from 'node:path';
import { ChildProcess } from 'node:child_process';
import { createRequire } from 'node:module';
import { exigerLaPorte } from './serrureDesProjets.mjs';

const require = createRequire(import.meta.url);
// Clôture statique chargeable sous un Node refusé : scripts/node-requis.mjs (#1801).
const { tableTotale } = await import('../../../src/lib/tableTotale.ts');
const norm = (p) => p.replaceAll('\\', '/');
export const VIRTUAL_ROOT = path.resolve(path.sep, 'repo-virtuel');
const OPTIONS_VIRTUELLES = { target: 'es2020', module: 'esnext', moduleResolution: 'bundler', strict: true, noEmit: true, skipLibCheck: true, types: [] };

export function libererSessions(sessions, erreursInitiales = []) {
  const possedees = new Set(Array.from(sessions));
  const erreurs = [...erreursInitiales];
  for (const session of possedees) {
    try { session.dispose(); }
    catch (erreur) { erreurs.push(erreur); }
  }
  if (erreurs.length === 1) throw erreurs[0];
  if (erreurs.length > 1) throw new AggregateError(erreurs, 'Échecs de libération des sessions natives', { cause: erreurs[0] });
}

const QUESTIONS_PURES = ['getTypeAtLocation', 'getSymbolAtLocation', 'getPropertyOfType', 'getTypeOfSymbolAtLocation', 'getPropertiesOfType', 'getAliasedSymbol', 'getIndexInfosOfType', 'isTupleType', 'isArrayType', 'getTypeArguments', 'getTypeFromTypeNode'];

function checkerMemoise(natif) {
  const tables = new Map(QUESTIONS_PURES.map(question => [question, new Map()]));
  const memoisees = tableTotale(QUESTIONS_PURES, question => (...args) => {
    let table = tables.get(question);
    if (Array.isArray(args[0])) {
      if (args.length !== 1) return natif[question](...args);
      if (!table.has(1)) table.set(1, new Map());
      const parNoeud = table.get(1);
      const manquants = [...new Set(args[0])].filter(n => !parNoeud.has(n));
      if (manquants.length) natif[question](manquants).forEach((reponse, i) => parNoeud.set(manquants[i], reponse));
      return args[0].map(n => parNoeud.get(n));
    }
    for (const cle of [args.length, ...args.slice(0, -1)]) {
      if (!table.has(cle)) table.set(cle, new Map());
      table = table.get(cle);
    }
    const derniere = args.at(-1);
    if (table.has(derniere)) return table.get(derniere);
    const reponse = natif[question](...args);
    table.set(derniere, reponse);
    return reponse;
  });
  const proprietes = proprietesParTable(natif, memoisees);
  const checker = new Proxy(natif, {
    get: (cible, cle) => {
      if (cle === 'getPropertyOfType') return proprietes.getPropertyOfType;
      if (Object.hasOwn(memoisees, cle)) return memoisees[cle];
      const valeur = Reflect.get(cible, cle);
      return typeof valeur === 'function' ? valeur.bind(cible) : valeur;
    },
  });
  return { checker, vider: () => { for (const table of tables.values()) table.clear(); proprietes.vider(); } };
}

const INTERFACES_AUGMENTANTES = ['Object', 'Function', 'CallableFunction', 'NewableFunction'];

/** `getPropertyOfType` lu dans la table `getPropertiesOfType` du type, une question par type : la propriété du nom,
 *  sinon, pour le nom d'un membre d'une interface globale de `INTERFACES_AUGMENTANTES`, la question native
 *  (`getPropertyOfTypeEx`, typescript-go `internal/checker/checker.go`). Une union, une intersection, un type
 *  instanciable, un espace de noms de module ou un nom en `__` (échappé par le vérificateur) vont à la question native. */
function proprietesParTable(natif, memoisees) {
  const { SymbolFlags, TypeFlags } = require('typescript/unstable/sync');
  const tables = new Map();
  let augmentes;
  const membresAugmentants = () => augmentes ??= new Set(INTERFACES_AUGMENTANTES.flatMap((nom) => {
    const symbole = natif.resolveName(nom, SymbolFlags.Type, undefined, false);
    return symbole ? memoisees.getPropertiesOfType(natif.getDeclaredTypeOfSymbol(symbole)).map((p) => p.name) : [];
  }));
  const tableDe = (type) => {
    if (!tables.has(type)) {
      const native = type.flags & (TypeFlags.UnionOrIntersection | TypeFlags.Instantiable) || (type.flags & TypeFlags.Object && type.getSymbol()?.flags & SymbolFlags.ValueModule);
      tables.set(type, native ? null : new Map(memoisees.getPropertiesOfType(type).map((p) => [p.name, p])));
    }
    return tables.get(type);
  };
  return {
    getPropertyOfType: (type, nom) => {
      const table = nom.startsWith('__') ? null : tableDe(type);
      if (!table) return memoisees.getPropertyOfType(type, nom);
      return table.get(nom) ?? (membresAugmentants().has(nom) ? memoisees.getPropertyOfType(type, nom) : undefined);
    },
    vider: () => { tables.clear(); augmentes = undefined; },
  };
}

/** Les membres d'une union ou d'une intersection : chaque `getTypes()` est un aller-retour vers `tsc --api`, que le
 *  client ne met pas en cache (`typescript/dist/api/sync/api.js`, `fetchTypes` sans poignées) ; un type est un objet
 *  stable de sa session, ses membres se lisent donc une fois. */
const membres = new WeakMap();
export const membresDe = (type) => membres.get(type) ?? membres.set(type, type.getTypes()).get(type);

/** Les `tsc --api` des sessions ouvertes, arrêtés par SIGKILL à la sortie du processus avant le SIGTERM de
 *  `liveChildren` (son relais `exit` dans `typescript/dist/api/syncChannel.js`), #2753. */
const COMPILATEURS_OUVERTS = new Set();
process.prependListener('exit', () => { for (const enfant of COMPILATEURS_OUVERTS) enfant.kill('SIGKILL'); });

/** Le `tsc --api` d'une `API` : l'interne `api.client.channel.child` de `typescript/unstable/sync`, épinglé (#2753). */
function compilateurDe(api) {
  const enfant = api?.client?.channel?.child;
  if (!(enfant instanceof ChildProcess)) throw new Error('typescript/unstable/sync : api.client.channel.child n’est plus le ChildProcess de tsc --api, arrêt par SIGKILL à réépingler (#2753)');
  return enfant;
}

function ouvrir(root, fs, configurer, choisirProjet = (snapshot, plan) => snapshot.getProject(plan.openProjects[0])) {
  const { API } = require('typescript/unstable/sync');
  let api = new API({ cwd: root, fs });
  let enfant;
  let snapshot;
  let memo;
  const dispose = () => {
    if (!api) return;
    const courant = api;
    const capture = snapshot;
    const compilateur = enfant;
    api = undefined;
    enfant = undefined;
    snapshot = undefined;
    memo?.vider();
    memo = undefined;
    libererSessions([
      { dispose: () => capture?.dispose() },
      { dispose: () => courant.clearSourceFileCache() },
      { dispose: () => { COMPILATEURS_OUVERTS.delete(compilateur); compilateur?.kill('SIGKILL'); } },
      { dispose: () => courant.close() },
    ]);
  };
  try {
    enfant = compilateurDe(api);
    COMPILATEURS_OUVERTS.add(enfant);
    const plan = configurer(api);
    snapshot = api.updateSnapshot(plan);
    const projet = choisirProjet(snapshot, plan);
    if (!projet) throw new Error(`Programme TypeScript introuvable : ${(plan.openProjects ?? plan.openFiles).join(', ')}`);
    memo = checkerMemoise(projet.checker);
    return { program: projet.program, checker: memo.checker, dispose };
  } catch (error) { libererSessions([{ dispose }], [error]); }
}

/** Ouvre un projet d'analyse qui hérite du tsconfig du dépôt et surcharge ses options localement. `porte` : la passe de la
 *  porte des projets (`porteDesProjets.mjs`, #5037) qu'exige une racine ou un module du programme sous `projets/` de ce
 *  dépôt. */
export function repoProgram(root, choisirRootNames, recouvrement = {}, compilerOptions = {}, { porte } = {}) {
  const key = norm(path.resolve(root));
  const config = `${key}/tsconfig.json`;
  const temporaire = `${key}/tsconfig.analyse-virtuelle.json`;
  const files = new Map(Object.entries(recouvrement).map(([rel, text]) => [norm(path.resolve(key, rel)), text]));
  const fs = {
    readFile: name => files.get(norm(name)),
    fileExists: name => files.has(norm(name)) ? true : undefined,
  };
  const session = ouvrir(key, fs, api => {
    const parsed = api.parseConfigFile(config);
    files.set(temporaire, JSON.stringify({
      extends: './tsconfig.json',
      compilerOptions: { ...compilerOptions, noEmit: true },
      files: choisirRootNames(parsed.fileNames, key),
      include: [],
      references: [],
    }));
    return { openProjects: [temporaire] };
  });
  // Les racines sont des modules du programme : un seul relevé refuse l'une comme l'autre.
  try {
    for (const module of session.program.getSourceFileNames()) exigerLaPorte(path.resolve(module), porte, 'repoProgram');
  } catch (erreur) { libererSessions([session], [erreur]); }
  return session;
}

export function virtualProgram(files, options = {}) {
  const root = norm(VIRTUAL_ROOT);
  const config = `${root}/tsconfig.analyse-virtuelle.json`;
  const sources = Object.fromEntries(Object.entries(files).map(([rel, text]) => [norm(path.resolve(root, rel)), text]));
  if (Object.hasOwn(sources, config)) throw new Error(`Fichier réservé à la configuration native : ${config}`);
  const compilerOptions = { ...OPTIONS_VIRTUELLES, ...options };
  sources[config] = JSON.stringify({ compilerOptions, files: Object.keys(sources) });
  const nativePackage = require.resolve(`@typescript/typescript-${process.platform}-${process.arch}/package.json`);
  const libDir = `${norm(path.join(path.dirname(nativePackage), 'lib'))}/`;
  const dansLesLibs = name => !compilerOptions.noLib && (norm(name) === libDir.slice(0, -1) || norm(name).startsWith(libDir));
  return ouvrir(root, fichiersVirtuels(sources, dansLesLibs), () => ({ openProjects: [config] }));
}

function fichiersVirtuels(sources, dansLesLibs = () => false) {
  const { createVirtualFileSystem } = require('typescript/unstable/fs');
  const fs = createVirtualFileSystem(sources);
  const read = fs.readFile;
  const existe = fs.fileExists;
  const dossier = fs.directoryExists;
  const entrees = fs.getAccessibleEntries;
  fs.readFile = name => read(name) ?? (dansLesLibs(name) && name.endsWith('.d.ts') ? undefined : null);
  fs.fileExists = name => existe(name) || (dansLesLibs(name) && name.endsWith('.d.ts') ? undefined : false);
  fs.directoryExists = name => dossier(name) || (dansLesLibs(name) ? undefined : false);
  fs.getAccessibleEntries = name => entrees(name) ?? (dansLesLibs(name) ? undefined : { files: [], directories: [] });
  return fs;
}

export function syntaxProgram(files) {
  const root = norm(path.resolve(VIRTUAL_ROOT, '__analyse_syntaxique__')).replace(/^([A-Za-z]):/, (_, drive) => `${drive.toLowerCase()}:`);
  const config = `${root}/tsconfig.json`;
  const entree = `${root}/racine.ts`;
  const sources = Object.fromEntries(Object.entries(files).map(([rel, text]) => [norm(path.resolve(VIRTUAL_ROOT, rel)), text]));
  for (const reserve of [config, entree]) {
    const collision = Object.keys(sources).find(nom => nom.toLowerCase() === reserve.toLowerCase());
    if (collision !== undefined) throw new Error(`Fichier réservé à l’analyse syntaxique native : ${collision}`);
  }
  const corpus = Object.keys(sources);
  const references = corpus.map(nom => {
    if (/[\r\n\u2028\u2029]/u.test(nom) || (nom.includes('"') && nom.includes("'"))) {
      throw new Error(`Chemin non représentable dans une référence syntaxique native : ${nom}`);
    }
    const guillemet = nom.includes('"') ? "'" : '"';
    return `/// <reference path=${guillemet}${nom}${guillemet} />`;
  });
  sources[entree] = references.join('\n');
  sources[config] = JSON.stringify({
    compilerOptions: { ...OPTIONS_VIRTUELLES, noLib: true, noResolve: true, moduleDetection: 'force', allowJs: true, resolveJsonModule: true, jsx: 'preserve' },
    files: Object.keys(sources),
  });
  return ouvrir(root, fichiersVirtuels(sources), () => ({ openProjects: [config], openFiles: [entree] }), (snapshot) => {
    const configure = snapshot.getProject(config);
    const tenus = new Set(configure?.program.getSourceFileNames());
    const hors = corpus.filter(nom => !tenus.has(nom));
    if (hors.length) throw new Error(`Corpus hors de la configuration d’analyse syntaxique : ${hors.join(', ')}`);
    return configure;
  });
}
