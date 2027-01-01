/** Les portées qu'un geste de l'auteur atteint, d'appel en appel. */
import { SymbolFlags } from 'typescript/sync';
import path from 'node:path';
import * as ts from 'typescript/ast';
import { estFichierVitest, estKitDeTest } from './fichierVitest.mjs';
import { dossierDe, porteeDeGarde } from './couches.mjs';

/** `rel` (relatif à la racine, séparateurs quelconques) est-il sous le dossier `dossier` ? */
export const sous = (dossier) => (rel) => norm(rel).startsWith(`${dossier}/`);

/** La zone du modèle de vue commun des hôtes, dérivée de `COUCHES` (`porteeDeGarde`, qui lève si elle quitte la table ou
 *  cesse de survivre à la bascule). */
const [DOSSIER_HOTE] = porteeDeGarde(['hote']);

/** Les points d'entrée de l'éditeur de campagne, que tout hôte appelle, les seules racines de la fermeture d'appels : les
 *  zones qui offrent les gestes à l'auteur, le geste que son jeu porte, et le verbe qui le joue. */
const ENTREES_DE_L_AUTEUR = [
  { fichier: `${DOSSIER_HOTE}/editeur/vues.ts`, fonction: 'zonesDeLEditeur' },
  { fichier: `${DOSSIER_HOTE}/editeur/gestes.ts`, fonction: 'gesteDuJeuDeLEdition' },
  { fichier: `${dossierDe('noyau')}/edition/gestes.ts`, fonction: 'editer' },
];

/** Le chemin d'écriture de l'AUTEUR : le modèle de vue commun des hôtes (`src/hote/`), les modules
 *  d'édition du noyau (`src/noyau/*Edit*.ts`, `src/noyau/sceneEdit/`), la session,
 *  le pointeur et l'historique de l'éditeur (`src/noyau/edition/`, #3508).
 *  Une écriture qui y vit ne crédite QUE si sa fonction porteuse est ATTEINTE par une
 *  chaîne d'appels partant d'`ENTREES_DE_L_AUTEUR`. Une définition, fût-elle exportée, testée et ré-exportée par l'éditeur, ne
 *  crédite rien : `Scene.flags` ← `setSceneFlags`, exportée, testée et appelée par AUCUN geste d'édition, est
 *  précisément le défaut de #841 — le travail s'arrête à la porte de l'éditeur. */
const AUTHOR_PATH = [
  sous(DOSSIER_HOTE),
  (rel) => path.posix.dirname(norm(rel)) === dossierDe('noyau') && /Edit[^/]*\.ts$/.test(rel),
  sous(`${dossierDe('noyau')}/sceneEdit`),
  sous(`${dossierDe('noyau')}/edition`),
];
export const isAuthorPath = (rel) => AUTHOR_PATH.some((dans) => dans(rel));
export const isTestFile = (rel) => estFichierVitest(rel) || estKitDeTest(rel);

export const norm = (p) => p.replace(/\\/g, '/');

/** Le fichier `fichier` (relatif à `root`) du programme. */
export function fichierSource(program, root, fichier) {
  const want = norm(path.resolve(root, fichier));
  const nom = program.program.getSourceFileNames().find((file) => norm(file) === want);
  return nom && program.program.getSourceFile(nom);
}

/** Nœud CANONIQUE d'une déclaration appelable : `export const f = () => …` déclare la fonction sur
 *  son initialiseur, jamais sur la variable. */
const calleeNode = (decl) =>
  ts.isVariableDeclaration(decl) &&
  decl.initializer &&
  (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer))
    ? decl.initializer
    : decl;

/** Portées d'EXÉCUTION d'un nœud : chaque fonction qui l'englobe (une fonction imbriquée s'exécute
 *  dans la portée de sa porteuse — un callback de `map` appartient à la fonction qui le passe), ou
 *  le corps du module quand il n'y en a aucune. */
export const owningScopes = (node) => {
  const out = [];
  for (let n = node.parent; n; n = n.parent) if (ts.isFunctionLikeDeclaration(n)) out.push(n);
  return out.length > 0 ? out : [node.getSourceFile()];
};

/** Déclarations visées par un appel — résolution de SYMBOLE, alias et ré-exports suivis. Jamais un
 *  rapprochement par NOM : un homonyme d'un autre module ne crée aucune arête. */
export function calleeDeclarations(checker, call) {
  let sym = checker.getSymbolAtLocation(call.expression);
  if (!sym) return [];
  if (sym.flags & SymbolFlags.Alias) {
    try {
      sym = checker.getAliasedSymbol(sym);
    } catch {
      return [];
    }
  }
  return (sym.declarations ?? []).map((d) => d.resolve()).map(calleeNode);
}

/**
 * Portées d'exécution ATTEIGNABLES par l'auteur, par fermeture transitive des appels depuis les zones de
 * l'éditeur et le verbe `editer` de la session d'édition (`ENTREES_DE_L_AUTEUR`). Le crédit d'un fichier d'`AUTHOR_PATH` en dépend : une
 * primitive que personne n'appelle n'est pas un chemin d'édition, c'est une définition.
 *
 * CE QUE CETTE FERMETURE NE VOIT PAS — donc autant de sources d'orphelins RAPPORTÉS à tort :
 *   - un appel INDIRECT (primitive rangée dans une table de dispatch, passée en callback, atteinte
 *     par `obj[k]()`) : aucun `CallExpression` ne nomme sa cible, aucune arête n'est bâtie ;
 *   - un appel depuis un fichier hors `AUTHOR_PATH` (moteur) que l'éditeur déclencherait ;
 *   - une écriture au CORPS DE MODULE d'un fichier d'`AUTHOR_PATH` (table de constantes, corps neuf par défaut) : elle
 *     ne crédite jamais, un défaut posé n'est pas un geste d'auteur ;
 *   - à l'inverse elle SUR-crédite : un callback jamais rappelé compte pour sa porteuse. La frontière mesurée est
 *     celle de ces entrées : tout ce qu'elles appellent.
 * Un module d'entrée présent au programme sans sa fonction lève : la racine ne se perd pas en silence.
 * @returns {Set<import('typescript/ast').Node>}
 */
export function auteurReachableScopes(checker, program, root) {
  const reachable = new Set();
  const queue = [];
  const seed = (n) => {
    if (n && !reachable.has(n)) {
      reachable.add(n);
      queue.push(n);
    }
  };
  for (const { fichier, fonction } of ENTREES_DE_L_AUTEUR) {
    const module = fichierSource(program, root, fichier);
    if (!module) continue;
    const entrees = [];
    const chercher = (n) => {
      if (ts.isFunctionDeclaration(n) && n.name?.text === fonction) entrees.push(n);
      n.forEachChild(chercher);
    };
    chercher(module);
    if (entrees.length !== 1) throw new Error(`${fichier} : ${entrees.length} fonction(s) \`${fonction}\`, l’entrée de l’auteur en attend une`);
    seed(entrees[0]);
  }

  // Fermeture depuis la graine : seuls les appels d'une portée atteinte sont résolus. Une portée d'exécution
  // (`owningScopes`) est une fonction, dont les appels sont tout le sous-arbre ; une autre cible (un `const` que
  // `calleeNode` ne déplie pas) n'en a aucun.
  for (let i = 0; i < queue.length; i++) {
    const portee = queue[i];
    const sf = portee.getSourceFile();
    const rel = path.relative(root, sf.fileName);
    if (!ts.isFunctionLikeDeclaration(portee) || sf.isDeclarationFile || rel.startsWith('..') || isTestFile(rel) || !isAuthorPath(rel)) continue;
    const appels = [];
    const walk = (node) => {
      if (ts.isCallExpression(node)) appels.push(node);
      node.forEachChild(walk);
    };
    walk(portee);
    checker.getSymbolAtLocation(appels.map((appel) => appel.expression)); // une seule question pour toute la portée, que `calleeDeclarations` relit
    for (const appel of appels) for (const to of calleeDeclarations(checker, appel)) seed(to);
  }
  return reachable;
}
