// Mécanique de graphe d'imports PARTAGÉE : le
// lecteur de sites et liaisons de module (`sitesDeModule`, sur l'arbre syntaxique), la résolution d'un
// spécificateur vers un fichier source réel (`resolveImport`, `arcsDe`) et la marche transitive depuis
// un jeu de modules racines (`clotureDImports`, bornée par le prédicat de l'appelant ; `closureOf` la
// borne à `src/`). Jamais un 2ᵉ parseur d'imports. Module ESM pur (node nu).

import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { analyserCorpus, EXTENSIONS_DE_SCRIPT, typescript } from './dialecte.mjs';
import { cheminAbsent, correspondGlob, listerArbre } from './lister.mjs';
import { estFichierVitest } from './fichierVitest.mjs';
import { exigerLaPorte } from './serrureDesProjets.mjs';
import { METHODES_VITEST, OBJETS_VITEST } from './arcsDImport.mjs';
import { createRequire } from 'node:module';
import { URL as NodeURL, fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);

/** Chemin d'un script reconnu par le dialecte du dépôt. */
export const estModule = (chemin) => EXTENSIONS_DE_SCRIPT.some((ext) => chemin.endsWith(ext));

/** Les pathspecs git des modules de code sous `dossier`. @param {string} dossier */
export const pathspecsDeModules = (dossier) => EXTENSIONS_DE_SCRIPT.map((ext) => `${dossier}/*${ext}`);

/** Les modules par programme TypeScript (`analyserCorpus`) : pic mesuré de 589 Mo à 64, OOM à 128 (#2586). */
export const LOT_D_ANALYSE = 64;

/** Les modules `entrees` (`{ rel, text }`) analysés (`analyserCorpus`) par lots de `tailleLot`, un module par
 *  chemin et par lot ; chaque rendu porte l'entrée d'origine sous `fichier`. */
export function* analyserEnLots(entrees, tailleLot = LOT_D_ANALYSE) {
  const restes = [...entrees];
  while (restes.length) {
    const vus = new Set();
    const lot = [];
    for (let i = 0; i < restes.length && lot.length < tailleLot;)
      if (vus.has(restes[i].rel)) i += 1;
      else { vus.add(restes[i].rel); lot.push(...restes.splice(i, 1)); }
    yield* analyserCorpus(lot);
  }
}

/** `createRequire(…)` ou `module.createRequire(…)`. */
const estCreateRequire = (ts, n) => !!n && ts.isCallExpression(n) &&
  ((ts.isIdentifier(n.expression) && n.expression.text === 'createRequire') ||
    (ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'createRequire'));

/** `require('…')`, `module.require('…')`, `createRequire(…)('…')` ou `module.createRequire(…)('…')` : l'appelé
 *  d'une acquisition CommonJS. */
const estRequire = (ts, appele) =>
  (ts.isIdentifier(appele) && appele.text === 'require') ||
  (ts.isPropertyAccessExpression(appele) && ts.isIdentifier(appele.expression) &&
    appele.expression.text === 'module' && appele.name.text === 'require') ||
  estCreateRequire(ts, appele);

/** `vi.importActual('…')`, `vi.mock('…')`… (`OBJETS_VITEST`, `METHODES_VITEST`, `arcsDImport.mjs`) : l'appelé d'une
 *  acquisition de Vitest. */
const estChargeurVitest = (ts, appele) => ts.isPropertyAccessExpression(appele) && ts.isIdentifier(appele.expression) &&
  OBJETS_VITEST.has(appele.expression.text) && METHODES_VITEST.has(appele.name.text);

/** Le module de tsx qui fournit `tsImport` (tsx, « tsImport() ») : l'appel d'une liaison `tsImport` qu'il fournit est
 *  une acquisition dynamique. */
const API_DE_TSX = 'tsx/esm/api';

/** `import('<spec>')`, sous `await` ou non. */
const estImportLitteralDe = (ts, n, spec) => {
  const appel = n && ts.isAwaitExpression(n) ? n.expression : n;
  return !!appel && ts.isCallExpression(appel) && appel.expression.kind === ts.SyntaxKind.ImportKeyword &&
    !!appel.arguments[0] && ts.isStringLiteralLikeNode(appel.arguments[0]) && appel.arguments[0].text === spec;
};

/** Les enveloppes qui rendent leur opérande : une référence enveloppée reste la même valeur. */
const enveloppe = (ts, p, e) => ts.isParenthesizedExpression(p) || ts.isAsExpression(p) || ts.isNonNullExpression(p) ||
  ts.isSatisfiesExpression(p) || ts.isTypeAssertion(p) || (ts.isConditionalExpression(p) && p.condition !== e) ||
  (ts.isBinaryExpression(p) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.CommaToken].includes(p.operatorToken.kind) && (p.right === e || p.operatorToken.kind !== ts.SyntaxKind.CommaToken));

/** Les opérateurs d'affectation qui posent leur membre droit dans leur membre gauche. */
const affecte = (ts, p) => [ts.SyntaxKind.EqualsToken, ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.AmpersandAmpersandEqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken].includes(p.operatorToken.kind);

/** La référence `n` à un CHARGEUR (parents `parents`) le fait-elle fuir hors d'un appel que la lecture suit : appelée
 *  sous une enveloppe, ou valeur d'une liaison, d'une affectation, d'un argument, d'un élément, d'un champ, d'un retour,
 *  ou receveur de `call`, `apply`, `bind` ? */
const fuit = (ts, parents, n) => {
  let e = n;
  let p = parents.get(e);
  while (p && enveloppe(ts, p, e)) { e = p; p = parents.get(e); }
  if (!p) return false;
  if (ts.isCallExpression(p) || ts.isNewExpression(p)) return p.expression !== e || e !== n;
  if (ts.isPropertyAccessExpression(p)) return p.expression === e && ['call', 'apply', 'bind'].includes(p.name.text);
  if (ts.isElementAccessExpression(p)) return p.expression === e;
  if (ts.isVariableDeclaration(p) || ts.isPropertyAssignment(p) || ts.isPropertyDeclaration(p) || ts.isParameterDeclaration(p) || ts.isBindingElement(p)) return p.initializer === e;
  if (ts.isBinaryExpression(p)) return p.right === e && affecte(ts, p);
  return ts.isShorthandPropertyAssignment(p) || ts.isArrayLiteralExpression(p) || ts.isSpreadElement(p) || ts.isSpreadAssignment(p) ||
    ts.isReturnStatement(p) || ts.isExportAssignment(p) || ts.isYieldExpression(p) || ts.isAwaitExpression(p) || (ts.isArrowFunction(p) && p.body === e);
};

/**
 * Sites de module, liaisons et rôles lus dans un seul parcours AST. Le source texte est parsé par
 * `analyserCorpus`, avec diagnostics séparés ; un SourceFile fourni est réutilisé sans reparsage,
 * avec contrôle des seuls diagnostics fournis. Sans diagnostics, sa syntaxe n'est pas validée ici. Les positions
 * utilisent cet arbre explicitement, y compris sans parents. Un nom synthétique porte position:null. L'appel d'une liaison
 * `tsImport` de `tsx/esm/api` est une acquisition dynamique ; un chargeur que la lecture ne suit pas (`createRequire`
 * renommé ou déstructuré, liaison de chargeur qui fuit, `vi` renommé, atteint par un espace, déstructuré ou qui fuit) rend un
 * site `chargeur`, de nature `nonSuivi`, sans acquisition.
 * @param {string} fichier
 * @param {string | import('typescript/ast').SourceFile} source
 * @param {readonly import('typescript/sync').Diagnostic[]} [diagnostics] diagnostics de l'arbre fourni
 * @param {import('typescript/sync').Checker} [checker] session vivante de l'arbre fourni, pour lier les références à Vitest
 */
export function sitesDeModule(fichier, source, diagnostics, checker) {
  if (typeof source === 'string') {
    for (const analyse of analyserCorpus([{ rel: fichier, text: source }]))
      return sitesDeModule(fichier, analyse.sourceFile, analyse.diagnostics, analyse.checker);
  }
  const ts = typescript();
  const arbre = source;
  const texte = arbre.text;
  const [faute] = diagnostics ?? [];
  if (faute) {
    const ligne = arbre.getLineAndCharacterOfPosition(faute.pos).line + 1;
    throw new Error(`sitesDeModule : ${fichier} ne se parse pas, ligne ${ligne} : ${faute.text}`);
  }
  const litteral = (n) => (n && ts.isStringLiteralLikeNode(n) ? n.text : null);
  const position = (noeud) => {
    const debut = noeud.getStart(arbre);
    return { noeud, debut, fin: noeud.getEnd(), ligne: arbre.getLineAndCharacterOfPosition(debut).line + 1 };
  };
  const nom = (noeud) => noeud ? { nom: noeud.text ?? noeud.getText(arbre), position: position(noeud) } : null;
  const synthetique = (nom) => ({ nom, position: null });
  const etoile = (noeud) => {
    let token = ts.getTokenAtPosition(arbre, noeud.getStart(arbre));
    while (token && token.getStart(arbre) < noeud.end) {
      if (token.kind === ts.SyntaxKind.AsteriskToken) return nom(token);
      token = ts.findNextToken(token, noeud, arbre);
    }
    return null;
  };
  const liaison = (forme, typeSeul, local, importe, exporte) => ({ forme, typeSeul: !!typeSeul, local, importe, exporte });
  const tetes = new Set(arbre.statements);
  const vus = [];
  /** Les liaisons `createRequire(…)` et `tsImport` du fichier, les appels d'un identifiant qui en est peut-être une, et
   *  les références d'un identifiant qui en est peut-être une (`fuit`). */
  const requireurs = new Set();
  const tsImporteurs = new Set();
  const liaisonsVitest = new Map();
  const appelsDIdentifiant = [];
  const references = [];
  const parents = new Map();
  const ajouter = (noeud, genre, nature, acquisition, spec, clause = false, liaisons = []) => {
    const p = position(noeud);
    vus.push({ genre, nature, acquisition, spec, clause, niveauModule: tetes.has(noeud), ...p, texte: texte.slice(p.debut, p.fin), liaisons });
  };
  /** Un CHARGEUR que la lecture ne suit pas : sa valeur sort de la forme d'un appel lu (`fuit`), ou il est lié sous
   *  une forme qu'aucune liaison ne lit (renommé, déstructuré, atteint par un espace). */
  const nonSuivi = (noeud) => ajouter(noeud, 'chargeur', 'nonSuivi', false, null);
  /** La clé d'un élément de motif ou d'import (`{ cle: local }`, `{ cle }`). */
  const cleDe = (e) => (e.propertyName ?? e.name)?.text;
  const visiter = (n) => {
    if (ts.isImportDeclaration(n)) {
      const clause = n.importClause;
      const liaisons = [];
      if (clause?.name) liaisons.push(liaison('defaut', clause.isTypeOnly, nom(clause.name), synthetique('default'), null));
      const noms = clause?.namedBindings;
      const deVitest = litteral(n.moduleSpecifier) === 'vitest' && !clause?.isTypeOnly;
      if (noms && ts.isNamespaceImport(noms)) {
        liaisons.push(liaison('espace', clause.isTypeOnly, nom(noms.name), etoile(noms), null));
        if (deVitest) liaisonsVitest.set(noms.name.text, { position: noms.pos, espace: true });
      } else if (noms) for (const e of noms.elements) {
        liaisons.push(liaison('nommee', clause.isTypeOnly || e.isTypeOnly, nom(e.name), nom(e.propertyName ?? e.name), null));
        if (cleDe(e) === 'createRequire' && e.name.text !== 'createRequire') nonSuivi(e);
        if (cleDe(e) === 'tsImport' && litteral(n.moduleSpecifier) === API_DE_TSX) tsImporteurs.add(e.name.text);
        if (deVitest && !e.isTypeOnly && OBJETS_VITEST.has(cleDe(e))) {
          if (e.name.text !== cleDe(e)) nonSuivi(e);
          else liaisonsVitest.set(e.name.text, { position: e.pos, espace: false });
        }
      }
      ajouter(n, 'import', clause?.isTypeOnly ? 'type' : 'statique', true, litteral(n.moduleSpecifier), !!clause, liaisons);
    } else if (ts.isExportDeclaration(n)) {
      const acquisition = !!n.moduleSpecifier;
      const clause = n.exportClause;
      const liaisons = [];
      if (!clause) {
        const role = etoile(n);
        liaisons.push(liaison('etoile', n.isTypeOnly, null, role, role));
      } else if (ts.isNamespaceExport(clause))
        liaisons.push(liaison('espace', n.isTypeOnly, null, etoile(clause), nom(clause.name)));
      else for (const e of clause.elements) {
        const origine = nom(e.propertyName ?? e.name);
        liaisons.push(liaison('nommee', n.isTypeOnly || e.isTypeOnly, acquisition ? null : origine, acquisition ? origine : null, nom(e.name)));
      }
      ajouter(n, 'export', n.isTypeOnly ? 'type' : 'statique', acquisition, acquisition ? litteral(n.moduleSpecifier) : null, !!clause, liaisons);
    } else if (ts.isImportEqualsDeclaration(n)) {
      const externe = ts.isExternalModuleReference(n.moduleReference);
      const importe = externe ? synthetique('*') : nom(n.moduleReference);
      const exporte = n.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ? nom(n.name) : null;
      ajouter(n, 'importEquals', n.isTypeOnly ? 'type' : externe ? 'require' : 'statique', externe,
        externe ? litteral(n.moduleReference.expression) : null, true,
        [liaison('equals', n.isTypeOnly, nom(n.name), importe, exporte)]);
    } else if (ts.isImportTypeNode(n)) {
      const spec = ts.isLiteralTypeNode(n.argument) ? litteral(n.argument.literal) : null;
      ajouter(n, 'importType', 'type', true, spec);
    } else if (ts.isCallExpression(n)) {
      const [premier] = n.arguments;
      const spec = litteral(premier);
      if (n.expression.kind === ts.SyntaxKind.ImportKeyword) ajouter(n, 'appel', 'dynamique', true, spec);
      else if (estRequire(ts, n.expression)) ajouter(n, 'appel', 'require', true, spec);
      else if (estChargeurVitest(ts, n.expression) && premier && !(ts.isCallExpression(premier) && premier.expression.kind === ts.SyntaxKind.ImportKeyword))
        ajouter(n, 'appel', 'dynamique', true, spec);
      else if (ts.isIdentifier(n.expression) && premier) appelsDIdentifiant.push({ n, nom: n.expression.text, spec });
    } else if (ts.isIdentifier(n)) {
      if (n.text === 'createRequire') ajouter(n, 'fournisseur', 'require', false, null);
      references.push(n);
    } else if (ts.isPropertyAccessExpression(n)) {
      const cle = n.name.text;
      if (cle === 'tsImport' || (['require', 'createRequire'].includes(cle) && fuit(ts, parents, n)) || (METHODES_VITEST.has(cle) && ts.isPropertyAccessExpression(n.expression) && OBJETS_VITEST.has(n.expression.name.text))
        || (METHODES_VITEST.has(cle) && ts.isIdentifier(n.expression) && OBJETS_VITEST.has(n.expression.text) && fuit(ts, parents, n))) nonSuivi(n);
    } else if (ts.isElementAccessExpression(n) && ts.isIdentifier(n.expression) && OBJETS_VITEST.has(n.expression.text)) nonSuivi(n);
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && estCreateRequire(ts, n.initializer)) requireurs.add(n.name.text);
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(n.left) && estCreateRequire(ts, n.right)) requireurs.add(n.left.text);
    if (ts.isVariableDeclaration(n) && ts.isObjectBindingPattern(n.name)) {
      const tsx = estImportLitteralDe(ts, n.initializer, API_DE_TSX);
      const vitest = !!n.initializer && ts.isIdentifier(n.initializer) && OBJETS_VITEST.has(n.initializer.text);
      for (const e of n.name.elements) {
        const cle = cleDe(e);
        if (cle === 'tsImport' && tsx && ts.isIdentifier(e.name)) tsImporteurs.add(e.name.text);
        else if (cle === 'tsImport' || (cle === 'createRequire' && e.name.text !== 'createRequire') || (vitest && METHODES_VITEST.has(cle))) nonSuivi(e);
      }
    }
    n.forEachChild((enfant) => { parents.set(enfant, n); visiter(enfant); });
  };
  visiter(arbre);
  /** Un identifiant qui désigne un chargeur : `require`, `createRequire`, ou une de leurs liaisons. */
  const chargeurs = new Set(['require', 'createRequire', ...requireurs, ...tsImporteurs]);
  for (const n of references) {
    if (chargeurs.has(n.text) && fuit(ts, parents, n)) nonSuivi(n);
    const vitest = liaisonsVitest.get(n.text);
    if (!vitest || !checker) continue;
    const parent = parents.get(n);
    const membreVitest = vitest.espace && ts.isPropertyAccessExpression(parent)
      && parent.expression === n && OBJETS_VITEST.has(parent.name.text);
    const objet = membreVitest ? parent : n;
    const exporte = ts.isExportSpecifier(parent) && (parent.propertyName ?? parent.name) === n
      && !parent.isTypeOnly && !parents.get(parents.get(parent)).isTypeOnly;
    if (!exporte && !fuit(ts, parents, objet)) continue;
    const emploi = parents.get(objet);
    if (objet === n && !vitest.espace && ts.isElementAccessExpression(emploi)) continue;
    if (ts.isVariableDeclaration(emploi) && ts.isObjectBindingPattern(emploi.name)) {
      const membresDuChargeur = membreVitest ? METHODES_VITEST : vitest.espace ? OBJETS_VITEST : null;
      if (!emploi.name.elements.some((e) => e.dotDotDotToken || membresDuChargeur?.has(cleDe(e)))) continue;
    }
    const symbole = exporte ? checker.getExportSpecifierLocalTargetSymbol(parent)
      : ts.isShorthandPropertyAssignment(parent) ? checker.getShorthandAssignmentValueSymbol(parent)
        : checker.getSymbolAtLocation(n);
    const declaration = symbole?.declarations?.[0]?.resolve();
    if (declaration?.pos === vitest.position) nonSuivi(objet);
  }
  for (const { n, nom, spec } of appelsDIdentifiant) {
    if (requireurs.has(nom)) ajouter(n, 'appel', 'require', true, spec);
    else if (tsImporteurs.has(nom)) ajouter(n, 'appel', 'dynamique', true, spec);
  }
  return vus.sort((a, b) => a.debut - b.debut);
}

/** `import.meta.glob(…)`. */
const estGlob = (ts, n) => ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'glob' &&
  ts.isMetaProperty(n.expression.expression) && n.expression.expression.keywordToken === ts.SyntaxKind.ImportKeyword;

/** Les motifs d'un appel `import.meta.glob(…)` (`estGlob`) : une chaîne ou un tableau de chaînes, `null` sinon. */
const motifsDe = (ts, n) => {
  const [premier] = n.arguments;
  const elements = premier && ts.isArrayLiteralExpression(premier) ? [...premier.elements] : premier ? [premier] : [];
  return elements.length && elements.every((e) => ts.isStringLiteralLikeNode(e)) ? elements.map((e) => e.text) : null;
};

export const liaisonsDe = (fichier, source, diagnostics) => sitesDeModule(fichier, source, diagnostics)
  .flatMap(({ liaisons, ...site }) => liaisons.map((liaison) => ({ ...site, ...liaison })));

export const chargementsDe = (fichier, source, diagnostics) => sitesDeModule(fichier, source, diagnostics)
  .filter(({ acquisition, genre }) => acquisition || genre === 'fournisseur');

/** `texte` recopié hors du source dont il est une tranche : une tranche de V8 (`SlicedString`) retient son source entier. */
const detache = (texte) => Buffer.from(texte).toString();

/** Les acquisitions à spécificateur littéral de `sites` (`sitesDeModule`), détachées de leur source. */
const litterauxDe = (sites) => sites
  .filter(({ acquisition, spec }) => acquisition && spec !== null)
  .map(({ spec, nature, ligne, debut, fin, texte }) => ({ spec: detache(spec), nature, ligne, debut, fin, texte: detache(texte) }));

export const specificateursDe = (fichier, source, diagnostics) => litterauxDe(sitesDeModule(fichier, source, diagnostics));

/**
 * Les motifs LITTÉRAUX des appels `import.meta.glob(…)` d'un arbre (Vite, « Glob Import ») : une chaîne
 * ou un tableau de chaînes, `!` d'exclusion compris. Un argument calculé n'est pas un motif : il ne rend
 * rien.
 * @param {import('typescript/ast').SourceFile} arbre
 * @returns {{ motifs: string[], ligne: number }[]}
 */
export function globsDe(arbre) {
  const ts = typescript();
  const vus = [];
  const visiter = (n) => {
    const motifs = ts.isCallExpression(n) && estGlob(ts, n) ? motifsDe(ts, n) : null;
    if (motifs) vus.push({ motifs, ligne: arbre.getLineAndCharacterOfPosition(n.getStart(arbre)).line + 1 });
    n.forEachChild(visiter);
  };
  visiter(arbre);
  return vus;
}

/** Le `tsconfig.json` d'un dépôt, à sa racine. */
export const CHEMIN_TSCONFIG = 'tsconfig.json';

export function sourceALExecution(fichier, texte, { racine = '.' } = {}) {
  if (!/\.[cm]?tsx?$/.test(fichier)) return texte;
  const { transformSync } = require('rolldown/utils');
  const config = resolve(racine, CHEMIN_TSCONFIG);
  const resultat = transformSync(resolve(racine, fichier), texte, { tsconfig: existsSync(config) ? config : false });
  if (resultat.errors.length) throw new Error(`sourceALExecution : ${fichier} : ${resultat.errors.map(e => e.message).join('; ')}`);
  return resultat.code;
}

/**
 * Les ALIAS de chemin que déclare le texte d'un `tsconfig.json` (`compilerOptions.paths`, forme
 * `<clé>/*` → `<cible>/*`), cibles posées sous `racine` via `baseUrl` : la même source que le
 * compilateur et que `vite.config.ts` (`resolve.alias`). `null` (fichier absent de l'arbre) = aucun.
 * @param {string | null} texte @param {string} racine @returns {{ prefixe: string, vers: string }[]}
 */
export function aliasDe(texte, racine) {
  if (texte === null) return [];
  const { compilerOptions: { baseUrl = '.', paths = {} } = {} } = JSON.parse(texte);
  const base = resolve(racine, baseUrl).split('\\').join('/');
  return Object.entries(paths)
    .filter(([cle, [cible] = []]) => cle.endsWith('/*') && cible?.endsWith('/*'))
    .map(([cle, [cible]]) => ({ prefixe: cle.slice(0, -1), vers: `${resolve(base, cible.slice(0, -1)).split('\\').join('/')}/` }));
}

/** Les alias du dépôt dont `racine` est la racine sur le DISQUE (`aliasDe` sur son `tsconfig.json`),
 *  lus une fois par racine. */
const aliasParRacine = new Map();
export const aliasDuDepot = (racine = '.') => {
  const abs = resolve(racine);
  if (!aliasParRacine.has(abs)) {
    const chemin = resolve(abs, CHEMIN_TSCONFIG);
    aliasParRacine.set(abs, aliasDe(existsSync(chemin) ? readFileSync(chemin, 'utf8') : null, abs));
  }
  return aliasParRacine.get(abs);
};

// Ordre d'essai d'un import sans extension, d'abord en fichier puis en index de dossier.
const EXTENSIONS_D_ESSAI = ['.ts', '.tsx', '.mts', '.cts', '.mjs', '.cjs', '.js'];

/** Source TypeScript d'un spécificateur à extension JS émise : `./x.mjs` désigne `x.mts` quand
 *  `x.mjs` n'existe pas (TypeScript, `moduleResolution: "bundler"`, Handbook « Modules Reference »,
 *  extension substitution) — la forme de `src/**` vers `scripts/docs/lib/*.mts`. */
const EXTS_TS_DE = { '.js': ['.ts', '.tsx'], '.mjs': ['.mts'], '.cjs': ['.cts'] };
const fichierExiste = (chemin) => {
  try {
    return statSync(chemin).isFile();
  } catch {
    return false;
  }
};

/**
 * Résout un spécificateur d'import RELATIF (`./foo`, `../bar`) vers un fichier source réel :
 * spécificateur portant DÉJÀ son extension (`./x.mjs`, `./data.json` — la forme des 109 imports de
 * `src/**` vers les libs de garde) ou, absent, sa source TypeScript (`EXTS_TS_DE`), sinon extension
 * déduite d'`EXTENSIONS_D_ESSAI`, sinon repli `index.*`. Un spécificateur qui commence par un ALIAS (`alias`, `@/…`)
 * se résout sous sa cible ; sous `racine`, un spécificateur `/…` part de la racine (Vite, comme `cibleLexicale` de
 * `interneLint.mjs`) ; un paquet npm rend `null` (hors périmètre).
 * `existe` (chemin absolu POSIX → présent ?) et `alias` disent quel ARBRE fait foi : le disque du
 * répertoire courant par défaut, la liste de fichiers et le `tsconfig.json` d'une ref pour qui juge un
 * autre arbre que l'arbre de travail (#1806).
 * @param {string} fromFile @param {string} spec @param {(abs: string) => boolean} [existe]
 * @param {readonly { prefixe: string, vers: string }[]} [alias] @param {Arc['nature']} [nature] @param {string} [racine]
 * @returns {string|null}
 */
export function resolveImport(fromFile, spec, existe = fichierExiste, alias = aliasDuDepot(), nature = 'statique', racine) {
  const depuisLaRacine = racine !== undefined && spec.startsWith('/');
  const a = spec.startsWith('.') ? null : depuisLaRacine ? { prefixe: '/', vers: `${resolve(racine).split(sep).join('/')}/` } : alias.find(({ prefixe }) => spec.startsWith(prefixe));
  if (!spec.startsWith('.') && !a) return null;
  const base = (nature === 'require'
    ? a ? `${a.vers}${spec.slice(a.prefixe.length)}` : resolve(dirname(fromFile), spec)
    : resolve(fileURLToPath(new NodeURL(a ? pathToFileURL(a.vers).href + spec.slice(a.prefixe.length) : spec, pathToFileURL(fromFile))))).split('\\').join('/');
  if (/\.[^./]+$/.test(base)) {
    if (existe(base)) return base;
    const [, radical, ext] = /^(.*)(\.[^./]+)$/.exec(base);
    const source = (EXTS_TS_DE[ext] ?? []).map((e) => radical + e).find((f) => existe(f));
    if (source) return source;
  }
  for (const ext of EXTENSIONS_D_ESSAI) if (existe(base + ext)) return base + ext;
  for (const ext of EXTENSIONS_D_ESSAI) if (existe(`${base}/index${ext}`)) return `${base}/index${ext}`;
  return null;
}

/** @typedef {{ spec: string, nature: 'statique' | 'dynamique' | 'type' | 'require', ligne: number, debut: number, fin: number, texte: string, cible: string }} Arc */

/**
 * Les ARCS d'un module : ses spécificateurs (`specificateursDe`) résolus (`resolveImport`) contre
 * l'arbre que disent `existe` et `alias` (le disque et les alias du répertoire courant par défaut). Un
 * spécificateur qui ne se résout pas (paquet npm, fichier absent) ne fait pas d'arc.
 * @param {string} abs chemin absolu du module @param {string | import('typescript/ast').SourceFile} texte
 * @param {{ existe?: (abs: string) => boolean, alias?: readonly { prefixe: string, vers: string }[], diagnostics?: readonly import('typescript/sync').Diagnostic[] }} [options]
 * @returns {Arc[]}
 */
export function arcsDe(abs, texte, { existe = fichierExiste, alias = aliasDuDepot(), diagnostics } = {}) {
  const arcs = [];
  for (const site of specificateursDe(abs, texte, diagnostics)) {
    const cible = resolveImport(abs, site.spec, existe, alias, site.nature);
    if (cible) arcs.push({ ...site, cible });
  }
  return arcs;
}

/** Natures qu'écarte `dynamiques: false` : ce que le chargement ne lie pas avant d'évaluer. */
const NON_LIEES = new Set(['dynamique', 'require']);

/** Le régime sous lequel chaque cache de marche a été rempli : `typesEffaces` et la racine dont les
 *  alias résolvent. Un cache n'est valable que sous son régime. */
const regimeDesCaches = new WeakMap();
/** L'ensemble de fichiers (`arbre`) contre lequel chaque cache de marche a été rempli. */
const arbreDesCaches = new WeakMap();

/**
 * MARCHE du graphe d'imports RELATIFS depuis un jeu de modules racines : résolution + parcours
 * transitif, sans borne. La borne est un PRÉDICAT de l'appelant (`retenir`, appliqué aux ENFANTS —
 * les racines entrent toujours) : un seul hôte, aucune branche par type d'appelant.
 * `racine` : le dépôt dont la marche rend les membres, en chemins POSIX RELATIFS à elle (le répertoire
 * courant par défaut) ; ses racines relatives s'y résolvent, ses alias (`aliasDuDepot`) y sont lus. Un
 * membre HORS de `racine` lève une erreur qui nomme son importeur et son spécificateur.
 * `cache` (module absolu -> enfants résolus) est PARTAGEABLE entre plusieurs marches d'un MÊME appelant :
 * il porte les arcs NON filtrés (`Arc`, nature comprise) : il reste valable quels que soient le prédicat et
 * `dynamiques`, filtrés pendant la marche. Par défaut le cache naît et meurt avec l'appel : aucun état
 * ne survit entre deux marches indépendantes.
 * `typesEffaces` marche les arcs d'EXÉCUTION seuls (cf. `sourceALExecution`) : c'est ce que demande un
 * appelant qui suit un EFFET DE MODULE plutôt qu'une dépendance de typage. Le cache porte les arcs
 * SOUS CE RÉGIME et sous les alias de `racine` : réutilisé sous un autre, il LÈVE.
 * `dynamiques: false` marche la clôture STATIQUE, celle qu'ESM charge et lie avant d'évaluer quoi
 * que ce soit (ECMA-262, Cyclic Module Records : `Link` avant `Evaluate`) : ni `import('…')` ni
 * `require` n'y entrent.
 * `arbre` dit l'ENSEMBLE de fichiers contre lequel la marche résout et lit, le disque de `racine` par
 * défaut : `existe` (chemin absolu POSIX → membre ?), `lire` (chemins absolus → texte, `null` = illisible)
 * et `fichiers` (chemins absolus POSIX de l'ensemble). Avec `fichiers`, un motif d'`import.meta.glob`
 * (`globsDe`) fait un arc `glob` vers chaque membre qu'il vise (`correspondGlob`) ; sans, il n'en fait aucun.
 * `specificateurs` mémoïse les spécificateurs NON RÉSOLUS d'un texte brut, sous le régime de la marche (`lire(abs, texte)` → sites
 * ou `undefined`, `ecrire(abs, texte, sites)`) : la résolution, elle, dépend de l'ensemble et se refait.
 * `analyser(entrees, tailleLot)` analyse les modules à lire (`analyserEnLots` par défaut).
 * `surSites(abs, sites, arbre)` reçoit les sites de chaque module analysé (`sitesDeModule`), ceux que la marche ne suit
 * pas compris (paquet, spécificateur calculé, chargeur non suivi), et son arbre syntaxique ; un module mémoïsé
 * (`specificateurs`) ne le rappelle pas.
 * `porte` : la passe de la porte des projets (`porteDesProjets.mjs`, #5037) qu'exige une racine ou un module atteint sous
 * `projets/` de ce dépôt, vérifiée avant le mémo (`cache`).
 * @param {string[]} roots
 * @param {{ racine?: string, retenir?: (abs: string) => boolean, cache?: Map<string, Arc[]|null>, typesEffaces?: boolean, dynamiques?: boolean, surSites?: (abs: string, sites: ReturnType<typeof sitesDeModule>, arbre: import('typescript/ast').SourceFile) => void,
 *   arbre?: { existe: (abs: string) => boolean, lire: (abss: string[]) => Map<string, string | null>, fichiers?: readonly string[] },
 *   tailleLot?: number, analyser?: typeof analyserEnLots, specificateurs?: { lire: (abs: string, texte: string) => SiteNonResolu[] | undefined, ecrire: (abs: string, texte: string, sites: SiteNonResolu[]) => void }, porte?: object }} [options]
 * @returns {Set<string>} chemins POSIX relatifs à `racine`
 */
export function clotureDImports(roots, { racine = '.', retenir, cache = new Map(), typesEffaces = false, dynamiques = true, arbre = ARBRE_DU_DISQUE, specificateurs, tailleLot = LOT_D_ANALYSE, analyser = analyserEnLots, surSites, porte } = {}) {
  if (!Number.isSafeInteger(tailleLot) || tailleLot <= 0) throw new Error(`clotureDImports : tailleLot positive entière attendue : ${tailleLot}`);
  const base = resolve(racine);
  const config = resolve(base, CHEMIN_TSCONFIG).split(sep).join('/');
  const alias = arbre === ARBRE_DU_DISQUE ? aliasDuDepot(base) : aliasDe(arbre.lire([config]).get(config) ?? null, base);
  const regime = `${typesEffaces ? 'typesEffaces' : 'typage'}, racine ${base}`;
  const deja = regimeDesCaches.get(cache);
  if (deja === undefined) regimeDesCaches.set(cache, regime);
  else if (deja !== regime) throw new Error(`clotureDImports : cache rempli sous le régime « ${deja} », réutilisé sous « ${regime} »`);
  if (!arbreDesCaches.has(cache)) arbreDesCaches.set(cache, arbre);
  else if (arbreDesCaches.get(cache) !== arbre) throw new Error('clotureDImports : cache rempli contre un autre ensemble de fichiers (`arbre`)');
  const relatif = (abs, importeur, spec) => {
    const rel = relative(base, abs);
    if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel))
      throw new Error(importeur
        ? `clotureDImports : ${importeur} importe « ${spec} », hors de la racine ${base}`
        : `clotureDImports : la racine de marche ${abs} est hors de la racine ${base}`);
    return rel.split(sep).join('/');
  };
  const existeResolu = arbre === ARBRE_DU_DISQUE ? fichierExiste : arbre.existe;
  const resoudre = (abs, sites) => sites.flatMap((site) => site.nature === 'glob'
    ? arcsDeGlob(abs, site, arbre.fichiers, base)
    : [resolveImport(abs, site.spec, existeResolu, alias, site.nature, base)].filter(Boolean).map((cible) => ({ ...site, cible })));
  const seen = new Set();
  let frontiere = roots.map(r => ({ abs: resolve(base, r).split(sep).join('/') }));
  while (frontiere.length) {
    const suivants = [];
    const aLire = [];
    const ajoutes = new Set();
    for (const { abs, importeur, spec } of frontiere) {
      relatif(abs, importeur, spec);
      exigerLaPorte(resolve(abs), porte, 'clotureDImports');
      if (seen.has(relatif(abs)) || cache.has(abs) || ajoutes.has(abs)) continue;
      ajoutes.add(abs);
      if (!arbre.existe(abs)) { cache.set(abs, null); continue; }
      if (!estModule(abs)) { cache.set(abs, []); continue; }
      aLire.push(abs);
    }
    const textes = aLire.length ? arbre.lire(aLire) : new Map();
    const aAnalyser = [];
    for (const abs of aLire) {
      const brut = textes.get(abs) ?? null;
      if (brut === null) { cache.set(abs, []); continue; }
      const memoises = specificateurs?.lire(abs, brut);
      if (memoises) { cache.set(abs, resoudre(abs, memoises)); continue; }
      aAnalyser.push({ rel: abs, text: typesEffaces ? sourceALExecution(abs, brut, { racine: base }) : brut, brut });
    }
    for (const { fichier, sourceFile, diagnostics, checker } of analyser(aAnalyser, tailleLot)) {
      const tous = sitesDeModule(fichier.rel, sourceFile, diagnostics, checker);
      surSites?.(fichier.rel, tous, sourceFile);
      const sites = [...litterauxDe(tous),
        ...globsDe(sourceFile).map(({ motifs, ligne }) => ({ spec: motifs.join(','), motifs, nature: 'glob', ligne }))];
      specificateurs?.ecrire(fichier.rel, fichier.brut, sites);
      cache.set(fichier.rel, resoudre(fichier.rel, sites));
    }
    for (const { abs, importeur, spec } of frontiere) {
      const rel = relatif(abs, importeur, spec);
      if (seen.has(rel)) continue;
      const enfants = cache.get(abs);
      if (enfants === null) continue;
      seen.add(rel);
      for (const e of enfants)
        if ((dynamiques || !NON_LIEES.has(e.nature)) && (!retenir || retenir(e.cible)))
          suivants.push({ abs: e.cible, importeur: rel, spec: e.spec });
    }
    frontiere = suivants;
  }
  return seen;
}

/** @typedef {Omit<Arc, 'cible' | 'nature'> & { nature: Arc['nature'] | 'glob', motifs?: string[] }} SiteNonResolu */

/** Les textes de `abss` (chemins absolus) sur le disque, `null` pour un absent ; toute autre erreur de lecture lève. */
const lireDuDisque = (abss) => new Map(abss.map((abs) => {
  try { return [abs, readFileSync(abs, 'utf8')]; } catch (erreur) {
    if (cheminAbsent(erreur)) return [abs, null];
    throw erreur;
  }
}));

/** Le DISQUE comme ensemble de fichiers : le défaut de `clotureDImports`. */
const ARBRE_DU_DISQUE = Object.freeze({ existe: existsSync, lire: lireDuDisque });

/** Le DISQUE, borné aux `fichiers` (chemins absolus POSIX) : un motif d'`import.meta.glob` y fait ses arcs. */
export const arbreDuDisque = (fichiers) => Object.freeze({ existe: fichierExiste, lire: lireDuDisque, fichiers: Object.freeze([...fichiers]) });

/** Les arcs `glob` d'un module `abs` : chaque membre de `fichiers` que visent ses `motifs` (relatifs au
 *  module, ou à `base` sous `/`), moins ceux d'un motif `!`. Sans `fichiers`, aucun. */
function arcsDeGlob(abs, site, fichiers, base) {
  if (!fichiers) return [];
  const posix = base.split(sep).join('/');
  const absolu = (motif) => motif.startsWith('/') ? `${posix}${motif}` : resolve(dirname(abs), motif).split(sep).join('/');
  const inclus = site.motifs.filter((m) => !m.startsWith('!')).map(absolu);
  const exclus = site.motifs.filter((m) => m.startsWith('!')).map((m) => absolu(m.slice(1)));
  return fichiers
    .filter((f) => f !== abs && inclus.some((m) => correspondGlob(f, m)) && !exclus.some((m) => correspondGlob(f, m)))
    .map((cible) => ({ ...site, cible }));
}

/**
 * Le graphe INVERSE d'un cache de marche (`clotureDImports`, option `cache`) : chaque cible ↦ les arcs qui
 * l'atteignent, `importeur` compris. Chemins absolus POSIX, comme le cache.
 * @param {Map<string, Arc[] | null>} cache
 * @returns {Map<string, (Arc & { importeur: string })[]>}
 */
export function grapheInverse(cache) {
  const inverse = new Map();
  for (const [importeur, arcs] of cache)
    for (const arc of arcs ?? []) {
      if (!inverse.has(arc.cible)) inverse.set(arc.cible, []);
      inverse.get(arc.cible).push({ ...arc, importeur });
    }
  return inverse;
}

/**
 * Closure transitive des imports RELATIFS depuis un jeu de modules racines, bornée à `src/` : la
 * MARCHE ci-dessus, avec le prédicat `src/` posé ici, par l'appelant.
 * @param {string[]} roots des fichiers ; une racine finie par `/` vaut tous les modules de ce dossier
 * @param {{ racine?: string, cache?: Map<string, Arc[]|null> }} [options]
 * @returns {Set<string>} chemins POSIX relatifs à `racine`
 */
export function closureOf(roots, { racine, cache } = {}) {
  const fichiers = roots.flatMap((r) => (r.endsWith('/')
    ? listerArbre(resolve(racine ?? '.', r), { filtre: (f) => estModule(f) && !estFichierVitest(f) }).map((f) => `${r}${f}`)
    : r));
  return clotureDImports(fichiers, { racine, retenir: (abs) => abs.includes('/src/'), cache });
}

/**
 * Imports RELATIFS directs (non transitifs) d'un fichier — résolus vers des chemins POSIX
 * relatifs à la racine du repo, dédupliqués, `src/`-only. `racine` = le dépôt où `fromFile` (relatif)
 * se résout, le répertoire courant par défaut : un hook s'exécute ailleurs que dans l'arbre jugé.
 * `existe` et `alias` : l'arbre contre lequel résoudre (`resolveImport`) ; par défaut les alias du
 * disque de `racine` (`aliasDuDepot`).
 * @param {string} fromFile @param {string | import('typescript/ast').SourceFile} contenu
 * @param {{ racine?: string, existe?: (abs: string) => boolean, alias?: readonly { prefixe: string, vers: string }[], diagnostics?: readonly import('typescript/sync').Diagnostic[] }} [options]
 * @returns {string[]}
 */
export function directImportsOf(fromFile, contenu, { racine = '.', existe, alias = aliasDuDepot(racine), diagnostics } = {}) {
  const root = resolve(racine).split('\\').join('/');
  return importsDirectsDesSites(fromFile, specificateursDe(resolve(root, fromFile), contenu, diagnostics), { racine, existe, alias });
}

/**
 * Les cibles `src/` de `fromFile` (chemins POSIX relatifs à `racine`) que résolvent ses `sites` NON RÉSOLUS
 * (`specificateursDe`, ou leur mémo `SiteNonResolu`), sites `glob` écartés : le rendu de `directImportsOf`.
 * @param {string} fromFile @param {readonly { spec: string, nature: string }[]} sites
 * @param {{ racine?: string, existe?: (abs: string) => boolean, alias?: readonly { prefixe: string, vers: string }[] }} [options]
 * @returns {string[]}
 */
export function importsDirectsDesSites(fromFile, sites, { racine = '.', existe = fichierExiste, alias = aliasDuDepot(racine) } = {}) {
  const root = resolve(racine).split('\\').join('/');
  const abs = resolve(root, fromFile);
  const found = new Set();
  for (const site of sites) {
    if (site.nature === 'glob') continue;
    const cible = resolveImport(abs, site.spec, existe, alias, site.nature, root);
    if (cible && cible.startsWith(`${root}/`) && cible.includes('/src/')) found.add(cible.slice(root.length + 1));
  }
  return [...found];
}
