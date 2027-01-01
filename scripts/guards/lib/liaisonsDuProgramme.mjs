/** D'où vient un nom dans un programme : ses déclarations, sa liaison importée, son origine. */
import * as ts from 'typescript/ast';
import { resolve, relative } from 'node:path';
import { analyserCorpus, avecAnalyse } from './dialecte.mjs';
import { RACINE } from './bindingsVivants.mjs';
import { resolveImport, sitesDeModule, liaisonsDe } from './importGraph.mjs';

/** @param {ts.SourceFile} sf @param {ts.Node} n @returns {number} ligne 1-based */
export const lineOf = (sf, n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

/** @param {ts.SourceFile} sf @returns {import('./liaisonsDuProgramme.mjs').ContexteImports} */
export function contexteImports(sf, verificateur) {
  let sites;
  let liaisons;
  let index;
  const absent = [];
  const modules = new Map();
  const declarations = new Map();
  const origines = new Map();
  const lireLiaisons = () => liaisons ??= liaisonsDe(sf.fileName, sf);
  const contexte = {
    get source() { return sf; },
    sites: () => sites ??= sitesDeModule(sf.fileName, sf),
    liaisons: lireLiaisons,
    liaisonsDuNom: (nom) => {
      if (!index) {
        index = new Map();
        for (const l of lireLiaisons()) {
          if (l.genre !== 'import' || !l.niveauModule || l.spec === null || !['nommee', 'defaut', 'espace'].includes(l.forme)) continue;
          const nomLocal = l.local.nom;
          if (!index.has(nomLocal)) index.set(nomLocal, []);
          index.get(nomLocal).push(l);
        }
      }
      return index.get(nom) ?? absent;
    },
    declarationsDuScope: (scope) => {
      if (!declarations.has(scope)) declarations.set(scope, declarationsDe(scope));
      return declarations.get(scope);
    },
    origine: (identifiant) => {
      if (!origines.has(identifiant)) origines.set(identifiant, origineCalculee(identifiant, sf, contexte));
      return origines.get(identifiant);
    },
    checker: () => {
      if (!verificateur) throw new TypeError('Vérificateur natif emprunté absent du contexte d’import');
      return verificateur;
    },
    module: (spec) => {
      if (!modules.has(spec)) {
        let module = moduleDe(spec, sf);
        if (!module && verificateur && spec.startsWith('.')) {
          const declaration = sf.statements.find(n => ts.isImportDeclaration(n) && ts.isStringLiteral(n.moduleSpecifier) && n.moduleSpecifier.text === spec);
          const proprietaire = declaration && verificateur.getSymbolAtLocation(declaration.moduleSpecifier)?.declarations?.map(d => d.resolve()).find(d => ts.isSourceFile(d));
          if (proprietaire) module = relative(RACINE, proprietaire.fileName).split('\\').join('/');
        }
        modules.set(spec, module);
      }
      return modules.get(spec);
    },
  };
  return contexte;
}

/** Les déclarations et affectations de chaque nom d'une portée, en pré-ordre, sans descendre dans une
 *  portée imbriquée ; une fonction ou classe nommée `N` tait `N` dans son corps.
 * @param {ts.Node} scope @returns {Map<string, import('./liaisonsDuProgramme.mjs').EvenementDeNom[]>} */
function declarationsDe(scope) {
  const parNom = new Map();
  const noter = (nom, evenement, exclus) => {
    if (exclus.has(nom)) return;
    if (!parNom.has(nom)) parNom.set(nom, []);
    parNom.get(nom).push(evenement);
  };
  const marcher = (n, exclus) => {
    if ((ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n)) && n.name) {
      noter(n.name.text, { genre: 'declaration', noeud: n }, exclus);
      if (n !== scope && ts.isFunctionLikeDeclaration(n)) return;
      exclus = new Set(exclus).add(n.name.text);
    } else if (n !== scope && (ts.isFunctionLikeDeclaration(n) || ts.isBlock(n))) return;
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(n.left)) noter(n.left.text, { genre: 'affectation', fin: n.end, droite: n.right }, exclus);
    if (ts.isVariableDeclaration(n)) {
      if (ts.isIdentifier(n.name)) noter(n.name.text, { genre: 'declaration', noeud: n }, exclus);
      else if (ts.isObjectBindingPattern(n.name)) {
        const vus = new Set();
        for (const element of n.name.elements) {
          if (!ts.isIdentifier(element.name) || vus.has(element.name.text)) continue;
          vus.add(element.name.text);
          noter(element.name.text, { genre: 'declaration', noeud: n, membre: (element.propertyName ?? element.name).text }, exclus);
        }
      }
    }
    n.forEachChild(m => marcher(m, exclus));
  };
  marcher(scope, new Set());
  return parNom;
}

/** @param {ts.SourceFile} sf @param {import('./liaisonsDuProgramme.mjs').ContexteImports} contexte */
function exigerContexte(sf, contexte) {
  if (!contexte || contexte.source !== sf) throw new TypeError('contexte d’import absent ou lié à un autre SourceFile');
}

export function origineConstruction(expression, sf, contexte, vus = new Set()) {
  const e = sansEnveloppe(expression);
  if (vus.has(e)) return null;
  vus.add(e);
  if (ts.isAwaitExpression(e)) return origineConstruction(e.expression, sf, contexte, vus);
  if (ts.isCallExpression(e) && e.arguments[0] && ts.isStringLiteral(e.arguments[0])) {
    const appele = e.expression;
    if ((ts.isIdentifier(appele) && appele.text === 'require') || appele.kind === ts.SyntaxKind.ImportKeyword)
      return { spec: e.arguments[0].text, nom: '*' };
  }
  if (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) {
    const base = origineConstruction(e.expression, sf, contexte, vus);
    const nom = ts.isPropertyAccessExpression(e) ? e.name.text : e.argumentExpression && ts.isStringLiteral(e.argumentExpression) ? e.argumentExpression.text : null;
    return base && ['*', 'default'].includes(base.nom) && nom ? { spec: base.spec, nom } : null;
  }
  if (!ts.isIdentifier(e)) return null;
  for (let scope = e.parent; scope; scope = scope.parent) {
    if (!(ts.isBlock(scope) || ts.isSourceFile(scope) || ts.isFunctionLikeDeclaration(scope))) continue;
    if (scope.parameters?.some(p => ts.isIdentifier(p.name) && p.name.text === e.text)) return null;
    if (ts.isFunctionLikeDeclaration(scope) && scope.name?.text === e.text) return null;
    let declaration;
    let membre;
    let affectation;
    for (const evenement of contexte.declarationsDuScope(scope).get(e.text) ?? []) {
      if (evenement.genre === 'affectation') {
        if (evenement.fin <= e.pos) affectation = evenement.droite;
        continue;
      }
      declaration = evenement.noeud;
      if (evenement.membre !== undefined) membre = evenement.membre;
    }
    if (declaration) {
      const valeur = affectation ?? declaration.initializer;
      const origine = valeur && origineConstruction(valeur, sf, contexte, vus);
      return origine && membre ? { spec: origine.spec, nom: membre } : origine ?? null;
    }
  }
  return liaisonImportee(e, sf, contexte);
}

/** Expression privée de ses parenthèses, casts et `satisfies`. @param {ts.Expression} e @returns {ts.Expression} */
export function sansEnveloppe(e) {
  while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression(e) || ts.isTypeAssertion(e) || ts.isNonNullExpression(e)) e = e.expression;
  return e;
}

/** L'import de tête de `sf` qui lie le nom LOCAL `identifiant` : son spécificateur, non résolu, et le
 *  nom qu'il importe (`'default'`, `'*'`, ou le nom exporté).
 * @param {string} identifiant @param {ts.SourceFile} sf
 * @param {import('./liaisonsDuProgramme.mjs').ContexteImports} contexte @returns {{ spec: string, nom: string } | null} */
function liaisonDe(identifiant, sf, contexte) {
  exigerContexte(sf, contexte);
  const l = contexte.liaisonsDuNom(identifiant)[0];
  return l ? { spec: l.spec, nom: l.importe.nom } : null;
}

/** @param {ts.Identifier} occurrence @param {ts.SourceFile} sf
 * @param {import('./liaisonsDuProgramme.mjs').ContexteImports} contexte
 * @returns {{ spec: string, nom: string } | null} */
export function liaisonImportee(occurrence, sf, contexte) {
  exigerContexte(sf, contexte);
  const candidats = contexte.liaisonsDuNom(occurrence.text);
  if (!candidats.length) return null;
  const checker = contexte.checker();
  const symbole = checker.getSymbolAtLocation(occurrence);
  if (!symbole) return null;
  return liaisonDuSymbole(candidats, checker, symbole);
}

/** @param {ReturnType<typeof liaisonsDe>} candidats
 *  @param {ReturnType<import('./liaisonsDuProgramme.mjs').ContexteImports['checker']>} checker
 *  @param {NonNullable<ReturnType<typeof checker.getSymbolAtLocation>>} symbole */
export function liaisonDuSymbole(candidats, checker, symbole, typesEffaces = false) {
  const l = candidats.find((l) => (!typesEffaces || !l.typeSeul)
    && checker.getSymbolAtLocation(l.local.position.noeud) === symbole);
  return l ? { spec: l.spec, nom: l.importe.nom } : null;
}

/** La liaison d'import d'un APPELÉ (`liaisonImportee`) : un identifiant, ou `x.f` sur un `x` dont
 *  l'import est l'un des `espaces` (`'*'`, `'default'`) — `nom` est alors le membre `f`.
 * @param {ts.Expression} e @param {ts.SourceFile} sf @param {readonly string[]} espaces
 * @param {import('./liaisonsDuProgramme.mjs').ContexteImports} contexte
 * @returns {{ spec: string, nom: string } | null} */
function liaisonDAppele(e, sf, espaces, contexte) {
  if (ts.isIdentifier(e)) return liaisonImportee(e, sf, contexte);
  if (!ts.isPropertyAccessExpression(e) || !ts.isIdentifier(e.expression)) return null;
  const l = liaisonImportee(e.expression, sf, contexte);
  return l && espaces.includes(l.nom) ? { spec: l.spec, nom: e.name.text } : null;
}

/** Le module, relatif à la racine, qu'un spécificateur de `sf` désigne (`resolveImport`), ou `null`.
 * @param {string} spec @param {ts.SourceFile} sf @returns {string | null} */
function moduleDe(spec, sf) {
  const abs = resolveImport(resolve(RACINE, sf.fileName), spec);
  return abs ? relative(RACINE, abs).split('\\').join('/') : null;
}

/**
 * LIAISON d'un nom local à son origine importée : parmi les `import` de tête du fichier, celui qui lie
 * `identifiant` — spécificateur nommé renommé ou non (`nom` : le nom EXPORTÉ), `import type` et
 * spécificateur `type` compris, espace de noms (`nom` : `'*'`) ou import par défaut (`nom` :
 * `'default'`) —, son spécificateur résolu par `resolveImport` depuis la RACINE du dépôt (le chemin
 * relatif que porte `sf.fileName`), jamais depuis le répertoire courant.
 * @param {string} identifiant @param {ts.SourceFile} sf
 * @param {import('./liaisonsDuProgramme.mjs').ContexteImports} contexte
 * @returns {{ module: string, nom: string } | null} `module` relatif à la racine, séparateurs `/`,
 *   extension comprise ; `null` pour un nom qu'aucun import de tête ne lie, ou dont le spécificateur
 *   ne se résout pas (paquet, alias `@/`, fichier absent).
 */
export function origineImportee(identifiant, sf, contexte) {
  exigerContexte(sf, contexte);
  return contexte.origine(identifiant);
}

/** `origineImportee`, calculée hors du mémo du contexte. */
function origineCalculee(identifiant, sf, contexte) {
  const l = typeof identifiant === 'string' ? liaisonDe(identifiant, sf, contexte) : origineConstruction(identifiant, sf, contexte);
  const module = l && (contexte.module(l.spec) ?? (/^typescript\//.test(l.spec) ? l.spec : null));
  return module ? { module, nom: l.nom } : null;
}

const nomsParTable = new WeakMap();
/** Les noms exportés que liste la table `fonctions`, tous modules réunis.
 * @param {Readonly<Record<string, readonly string[]>>} fonctions @returns {ReadonlySet<string>} */
const nomsDeLaTable = (fonctions) =>
  nomsParTable.get(fonctions) ?? nomsParTable.set(fonctions, new Set(Object.values(fonctions).flat())).get(fonctions);

/**
 * APPEL à une fonction DÉCLARÉE par son module : un callee `f` lié par un import nommé (renommé ou
 * non ; le nom exporté fait foi) ou `ns.f` sur un `import * as ns`, dont l'origine est une clé de
 * `fonctions` qui liste ce nom exporté. Un homonyme local, une fonction d'un autre module ou une
 * liaison non importée ne comptent pas.
 * @param {ts.CallExpression} appel @param {ts.SourceFile} sf
 * @param {Readonly<Record<string, readonly string[]>>} fonctions `{ '<module relatif à la racine>': ['<nom exporté>', …] }`
 * @param {import('./liaisonsDuProgramme.mjs').ContexteImports} contexte
 * @returns {string | null} le nom exporté que l'appel lie, `null` s'il n'en lie aucun de la table.
 */
export function estAppelDeclare(appel, sf, fonctions, contexte) {
  exigerContexte(sf, contexte);
  const e = appel.expression;
  const attendus = nomsDeLaTable(fonctions);
  // Le symbole, un aller-retour au vérificateur, ne se demande qu'à un appel qui peut lier un nom de la table.
  if (!(ts.isIdentifier(e) ? contexte.liaisonsDuNom(e.text).some((l) => attendus.has(l.importe.nom))
    : ts.isPropertyAccessExpression(e) && attendus.has(e.name.text))) return null;
  const liaison = liaisonDAppele(e, sf, ['*'], contexte);
  const nom = liaison?.nom;
  if (!nom || !attendus.has(nom)) return null;
  const module = contexte.module(liaison.spec);
  return module && (fonctions[module] ?? []).includes(nom) ? nom : null;
}

export function sansDeclarationsDeMetadonnees(fichier, sourceFile, checker) {
  if (!/\bnommer(?:Champs|Noeud)\b/.test(fichier.text)) return fichier.text;
  return avecAnalyse(fichier, sourceFile, checker, (sf, checker) => {
    const contexte = contexteImports(sf, checker);
    const fonctions = { 'src/data/schemas/grammaire/meta.ts': ['nommerChamps', 'nommerNoeud'] };
    const plages = [];
    const declaratif = (n) => {
      if (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isSatisfiesExpression(n) || ts.isNonNullExpression(n)) return declaratif(n.expression);
      if (ts.isArrayLiteralExpression(n)) { for (const element of n.elements) declaratif(element); return; }
      if (!ts.isObjectLiteralExpression(n)) return;
      plages.push([n.getStart(sf), n.getStart(sf) + 1], [n.end - 1, n.end]);
      for (const propriete of n.properties) {
        if (!ts.isPropertyAssignment(propriete) || ts.isComputedPropertyName(propriete.name)) continue;
        plages.push([propriete.name.getStart(sf), propriete.name.end]);
        declaratif(propriete.initializer);
      }
    };
    const walk = (n) => {
      if (ts.isCallExpression(n)) {
        const nom = estAppelDeclare(n, sf, fonctions, contexte);
        if (nom) for (const argument of n.arguments.slice(1, nom === 'nommerChamps' ? 3 : 2)) declaratif(argument);
      }
      n.forEachChild(walk);
    };
    walk(sf);
    const morceaux = [];
    let lu = 0;
    for (const [debut, fin] of plages.sort((a, b) => a[0] - b[0])) {
      morceaux.push(fichier.text.slice(lu, debut), fichier.text.slice(debut, fin).replace(/[^\r\n]/g, ' '));
      lu = fin;
    }
    return morceaux.join('') + fichier.text.slice(lu);
  });
}

/**
 * TABLE DES EXPORTS de fichiers lus : `{ '<rel>': ['<nom exporté>', …] }`, les exports déclarés
 * (`export function f`, `export const f = (…) => …`) ou réexportés (`export { a, b as c } from '…'`,
 * sous le nom qu'ils exportent) dont le nom d'origine est dans `noms` ; un fichier sans tel export n'a
 * pas de clé. L'autre côté de la liaison d'`origineImportee` : aucun import n'y est lu.
 * Angle mort : une réexportation `export * from` n'y entre pas.
 * @param {readonly Pick<import('./sourceCorpus.mjs').CorpusFile, 'rel' | 'text'>[]} fichiers
 * @param {Iterable<string>} noms lu une fois
 * @returns {Record<string, string[]>}
 */
export function tableDesExports(fichiers, noms) {
  const retenus = new Set(noms);
  /** @type {Record<string, string[]>} */
  const table = {};
  const exporte = (n) => n.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  for (const { fichier, sourceFile: sf } of analyserCorpus(fichiers)) {
    const liaisons = liaisonsDe(sf.fileName, sf);
    const exportes = [];
    for (const st of sf.statements) {
      if (ts.isFunctionDeclaration(st) && st.name && exporte(st) && retenus.has(st.name.text)) exportes.push(st.name.text);
      if (ts.isVariableStatement(st) && exporte(st)) {
        for (const d of st.declarationList.declarations) {
          if (ts.isIdentifier(d.name) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer)) && retenus.has(d.name.text)) exportes.push(d.name.text);
        }
      }
      for (const l of liaisons) if (l.noeud === st && l.genre === 'export' && l.forme === 'nommee'
        && retenus.has((l.importe ?? l.local).nom)) exportes.push(l.exporte.nom);
    }
    if (exportes.length) table[fichier.rel] = exportes;
  }
  return table;
}
