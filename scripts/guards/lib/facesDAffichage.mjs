/** Les faces d'affichage d'un module, et ce qui les lit comme une identité. */
import { ast, analyserCorpus } from './dialecte.mjs';
import * as tsModule from 'typescript/ast';
import { Scopes, bindingNames, unwrap, EQUALITY_OPS } from './registryIdBranch.mjs';

// Liaison LOCALE de l'API du compilateur — même FAIT mesuré qu'en tête de `sceneMutation.mjs`
// (2026-08-23) : sous Vitest, un `ts.x` de visiteur AST se relit sur l'objet d'import de vite-node.
export const ts = tsModule;

/** `node` porte-t-il le modificateur `export` ? @param {ts.Node} node */
export function isExported(node) {
  return (node.modifiers ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
}

// ── FACE D'AFFICHAGE en position d'IDENTITÉ (#1988 §7) ─────────────────────────────────────────────
// Une « face d'affichage » est une fonction exportée de `src/` dont le retour DÉCLARÉ est `PlayerText`
// ou sa marque `NomDeDonnee` (`src/i18n/playerText.ts`) : ce qu'elle rend est montré au joueur, et change avec la langue. Critère
// de TYPE, jamais une liste de noms ni un fichier d'origine : `t()` (`i18n/index.ts`), les faces de
// `data/**` et toute face N+1 déclarée ailleurs sont collectées par l'AST.
//
// (b) Un appel de face d'affichage — ou l'ALIAS qui en tient le résultat (`const k = f()`, `let k; k =
//     f()`, `const b = k`), ou une méthode qui en GARDE le texte (`f().toLowerCase()`, `.trim()`,
//     `.normalize()`, `String(f())`) — en position d'IDENTITÉ ou de PRÉDICAT est refusé : clé calculée
//     (`{ [f()]: … }`), index (`x[f()]`), opérande de `===`/`!==`/`==`/`!=`, opérande gauche de `in`,
//     discriminant de `switch`, premier argument de `includes`/`indexOf`/`lastIndexOf`/`has`/`get`/
//     `set`/`delete`, receveur de `includes`/`startsWith`/`endsWith`/`match`/`search`, argument de
//     `RegExp#test`, première case d'une paire `[f(), …]` d'un `new Map(…)`/`Object.fromEntries(…)`.
//     HORS DU VOLET : l'attribut JSX `key=` — identité de RENDU React (réconciliation d'une liste), pas
//     logique métier : aucun comportement n'en dépend.
// (c) Une fonction exportée de `src/data/**` qui lit `.label` et rend `string` — DÉCLARÉ, ou INFÉRÉ faute
//     de type de retour — est refusée : la face d'affichage neuve naît `PlayerText`, donc visible de (b) ;
//     un export qui rend autre chose (id, entrée) le DÉCLARE.
// (d) Dans le corps d'une fonction de `src/data/index.ts` au retour `PlayerText` (exportée ou non : un
//     assembleur privé comme `ouListe` compose le même texte), un littéral chaîne, une
//     tête ou un morceau de gabarit d'au moins deux lettres qui PRODUIT du texte est refusé : un liant
//     de composition vit au catalogue (`src/i18n/messages/fr/`). Ne produisent pas de texte : un
//     argument d'appel (clé de `t()`, catégorie de `refLabel`, id), hors les méthodes qui ASSEMBLENT
//     du texte (`join`, `concat`, `padStart`, `padEnd`, `replace`, `dataLabel`) ; un opérande de
//     comparaison ou de `in` ; une clé d'index.
// Coutures légitimes AU SITE par `RATCHET_EXCEPTIONS`.
//
// CE QUE CE SCAN NE VOIT PAS (faux négatifs assumés) :
//  - une face passée par un `map` puis rangée en collection : `new Set(xs.map(face))` — la face y est
//    une RÉFÉRENCE de fonction, jamais un appel, et le `Set` n'est pas une position d'identité suivie ;
//  - une face rangée dans une PROPRIÉTÉ d'objet puis relue (`o.k = face(x)` … `m[o.k]`) : seuls les
//    identifiants locaux sont suivis comme alias ;
//  - un alias par GABARIT (`const k = \`${face(x)}\``) : un gabarit fabrique un texte neuf, il n'est
//    pas suivi comme la face ;
//  - un tri ou une comparaison par `localeCompare` (`face(a).localeCompare(face(b))`) : ORDONNER par le
//    texte n'est pas une position d'identité du volet ;
//  - pour (c), une fonction exportée par une clause séparée (`export { f }`) ou par `export default` :
//    `fonctionsExportees` ne lit que le modificateur `export` posé sur la déclaration.

/** Les types de texte montré au joueur : `PlayerText` et sa marque de nom `NomDeDonnee` (`src/i18n/playerText.ts`). */
const TYPES_D_AFFICHAGE = new Set(['PlayerText', 'NomDeDonnee']);

/** Le type déclaré nomme-t-il un type d'affichage (nu ou dans une union) ? @param {ts.TypeNode=} t */
function declarePlayerText(t) {
  if (!t) return false;
  if (ts.isUnionTypeNode(t)) return t.types.some(declarePlayerText);
  return ts.isTypeReferenceNode(t) && ts.isIdentifier(t.typeName) && TYPES_D_AFFICHAGE.has(t.typeName.text);
}

/** Le type déclaré est-il `string` (nu ou dans une union) ? @param {ts.TypeNode=} t */
function declareString(t) {
  if (!t) return false;
  if (ts.isUnionTypeNode(t)) return t.types.some(declareString);
  return t.kind === ts.SyntaxKind.StringKeyword;
}

/** Les fonctions de PREMIER NIVEAU d'un fichier — EXPORTÉES seules par défaut —, avec leur type de
 *  retour déclaré et leur corps.
 *  @param {ts.SourceFile} sf @param {boolean} [privees] inclure les fonctions non exportées
 *  @returns {{ nom: string, type: ts.TypeNode | undefined, corps: ts.Node | undefined, noeud: ts.Node }[]} */
function fonctionsExportees(sf, privees = false) {
  const out = [];
  sf.forEachChild((n) => {
    if (ts.isFunctionDeclaration(n) && n.name && (privees || isExported(n))) out.push({ nom: n.name.text, type: n.type, corps: n.body, noeud: n });
    if (ts.isVariableStatement(n) && (privees || isExported(n))) {
      for (const d of n.declarationList.declarations) {
        if (!ts.isIdentifier(d.name) || !d.initializer) continue;
        const init = unwrap(d.initializer);
        if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) out.push({ nom: d.name.text, type: init.type, corps: init.body, noeud: d });
      }
    }
  });
  return out;
}

export const arbre = (rel, contenu) => ast({ rel: rel, text: contenu });
export const ligneDe = (sf, node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

/** Les FACES D'AFFICHAGE d'un corpus : nom → fichier déclarant (le premier rencontré).
 *  @param {FichierLu[]} fichiers @returns {Map<string, string>} */
export function collectFacesDAffichage(fichiers) {
  const faces = new Map();
  for (const { fichier: { rel }, sourceFile } of analyserCorpus(fichiers.filter(({ text }) => /PlayerText|NomDeDonnee/.test(text)))) {
    for (const f of fonctionsExportees(sourceFile)) if (declarePlayerText(f.type) && !faces.has(f.nom)) faces.set(f.nom, rel);
  }
  return faces;
}

/** Méthodes dont le premier argument est une CLÉ (appartenance, recherche, lecture/écriture de collection). */
const METHODES_DE_CLE = new Set(['includes', 'indexOf', 'lastIndexOf', 'has', 'get', 'set', 'delete']);
/** Méthodes de chaîne dont le RECEVEUR est jugé : un prédicat sur le texte. */
const PREDICATS_DE_TEXTE = new Set(['includes', 'startsWith', 'endsWith', 'match', 'search']);
/** Méthodes de chaîne qui GARDENT le texte (casse, blancs, forme Unicode) : leur résultat reste la face. */
const GARDENT_LE_TEXTE = new Set(['toLowerCase', 'toUpperCase', 'toLocaleLowerCase', 'toLocaleUpperCase', 'trim', 'trimStart', 'trimEnd', 'normalize']);
const ALIAS_DE_FACE = 'alias-de-face:';
const FACE_IMPORTEE = 'face:';
const LOCAL = 'local';

/** `f() === undefined`, `null != k` : un test de PRÉSENCE du texte, pas son texte en identité.
 *  @param {ts.BinaryExpression} n */
function testeLaPresence(n) {
  const absent = (/** @type {ts.Expression} */ e) => e.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(e) && e.text === 'undefined');
  return absent(unwrap(n.left)) || absent(unwrap(n.right));
}

/**
 * (b) Appels de face d'affichage en position d'identité dans un fichier. Portée suivie : un nom de face
 * redéclaré localement (paramètre `t` d'un prédicat, variable homonyme) n'est plus la face ; un import
 * RENOMMÉ (`import { t as tr }`) l'est encore.
 * @param {string} relPath @param {string} contenu @param {ReadonlyMap<string, string>} faces
 * @returns {{ line: number, detail: string, rule: 'face-affichage-identite', face: string }[]}
 */
export function scanFaceDAffichageIdentite(relPath, contenu, faces, sourceFile) {
  const sf = sourceFile ?? arbre(relPath, contenu);
  const lines = contenu.split('\n');
  const findings = [];
  const seen = new Set();
  const scopes = new Scopes();
  for (const st of sf.statements) {
    const liaisons = ts.isImportDeclaration(st) ? st.importClause?.namedBindings : undefined;
    if (!liaisons || !ts.isNamedImports(liaisons)) continue;
    for (const s of liaisons.elements) {
      const origine = (s.propertyName ?? s.name).text;
      if (faces.has(origine)) scopes.declare(s.name.text, FACE_IMPORTEE + origine);
    }
  }
  const faceAppelee = (node) => {
    const n = unwrap(node);
    if (!ts.isCallExpression(n) || !ts.isIdentifier(n.expression)) return undefined;
    const nom = n.expression.text;
    const k = scopes.kindOf(nom);
    if (k === undefined) return faces.has(nom) ? nom : undefined;
    return k.startsWith(FACE_IMPORTEE) ? k.slice(FACE_IMPORTEE.length) : undefined;
  };
  const faceTenue = (node) => {
    let n = unwrap(node);
    for (;;) {
      if (!ts.isCallExpression(n)) break;
      const e = unwrap(n.expression);
      if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name) && GARDENT_LE_TEXTE.has(e.name.text)) n = unwrap(e.expression);
      else if (ts.isIdentifier(e) && e.text === 'String' && n.arguments.length === 1) n = unwrap(n.arguments[0]);
      else break;
    }
    if (ts.isIdentifier(n)) {
      const k = scopes.kindOf(n.text);
      return k && k.startsWith(ALIAS_DE_FACE) ? k.slice(ALIAS_DE_FACE.length) : undefined;
    }
    return faceAppelee(n);
  };
  /** La paire est-elle une entrée d'une TABLE construite (`new Map(…)`, `Object.fromEntries(…)`) ? */
  const entreeDeTable = (paire) => {
    for (let p = paire.parent; p && !ts.isSourceFile(p); p = p.parent) {
      if (ts.isNewExpression(p) && ts.isIdentifier(p.expression) && p.expression.text === 'Map') return true;
      if (ts.isCallExpression(p)) {
        const e = unwrap(p.expression);
        if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === 'Object' && e.name.text === 'fromEntries') return true;
      }
    }
    return false;
  };
  const report = (node, face) => {
    const line = ligneDe(sf, node);
    if (seen.has(line)) return;
    seen.add(line);
    findings.push({ line, detail: (lines[line - 1] || '').trim(), rule: 'face-affichage-identite', face });
  };
  const declarer = (list) => {
    for (const d of list.declarations) {
      const face = d.initializer && ts.isIdentifier(d.name) ? faceTenue(d.initializer) : undefined;
      if (face) scopes.declare(d.name.text, ALIAS_DE_FACE + face);
      else for (const n of bindingNames(d.name)) scopes.declare(n, LOCAL);
    }
  };
  const visit = (node) => {
    if (ts.isFunctionLikeDeclaration(node)) {
      if (ts.isFunctionDeclaration(node) && node.name) scopes.declare(node.name.text, LOCAL);
      scopes.push();
      for (const p of node.parameters) for (const n of bindingNames(p.name)) scopes.declare(n, LOCAL);
      node.forEachChild(visit);
      scopes.pop();
      return;
    }
    if (ts.isBlock(node) || ts.isCaseBlock(node) || ts.isModuleBlock(node) || ts.isForStatement(node)
      || ts.isForOfStatement(node) || ts.isForInStatement(node) || ts.isCatchClause(node)) {
      scopes.push();
      if (ts.isCatchClause(node) && node.variableDeclaration) for (const n of bindingNames(node.variableDeclaration.name)) scopes.declare(n, LOCAL);
      node.forEachChild(visit);
      scopes.pop();
      return;
    }
    if (ts.isVariableDeclarationList(node)) declarer(node);
    if (ts.isComputedPropertyName(node)) { const f = faceTenue(node.expression); if (f) report(node, f); }
    if (ts.isElementAccessExpression(node)) { const f = faceTenue(node.argumentExpression); if (f) report(node, f); }
    if (ts.isBinaryExpression(node) && EQUALITY_OPS.has(node.operatorToken.kind) && !testeLaPresence(node)) {
      const f = faceTenue(node.left) ?? faceTenue(node.right);
      if (f) report(node, f);
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.InKeyword) { const f = faceTenue(node.left); if (f) report(node, f); }
    if (ts.isSwitchStatement(node)) { const f = faceTenue(node.expression); if (f) report(node, f); }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(node.left)) {
      const f = faceTenue(node.right);
      scopes.assign(node.left.text, f ? ALIAS_DE_FACE + f : LOCAL);
    }
    if (ts.isCallExpression(node)) {
      const callee = unwrap(node.expression);
      if (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.name)) {
        const m = callee.name.text;
        const f = (node.arguments.length > 0 && (METHODES_DE_CLE.has(m) || m === 'test') ? faceTenue(node.arguments[0]) : undefined)
          ?? (PREDICATS_DE_TEXTE.has(m) ? faceTenue(callee.expression) : undefined);
        if (f) report(node, f);
      }
    }
    if (ts.isArrayLiteralExpression(node) && node.elements.length >= 2) {
      const f = faceTenue(node.elements[0]);
      if (f && entreeDeTable(node)) report(node, f);
    }
    node.forEachChild(visit);
  };
  sf.forEachChild(visit);
  return findings;
}

/** Le corps lit-il un champ `.label` ? @param {ts.Node | undefined} corps */
export function litLeLabel(corps) {
  let lu = false;
  const voir = (x) => {
    if (lu) return;
    if (ts.isPropertyAccessExpression(x) && ts.isIdentifier(x.name) && x.name.text === 'label') lu = true;
    x.forEachChild(voir);
  };
  if (corps) voir(corps);
  return lu;
}

/** (c) Exports de `src/data/**` qui lisent `.label` sans DÉCLARER un retour autre que `string`.
 *  @param {string} relPath @param {string} contenu
 *  @returns {{ line: number, detail: string, rule: 'face-donnee-string', face: string }[]} */
export function scanFaceDeDonneeString(relPath, contenu, sourceFile) {
  if (!relPath.startsWith('src/data/')) return [];
  const sf = sourceFile ?? arbre(relPath, contenu);
  const lines = contenu.split('\n');
  return fonctionsExportees(sf)
    .filter((f) => (!f.type || declareString(f.type)) && litLeLabel(f.corps))
    .map((f) => {
      const line = ligneDe(sf, f.noeud);
      return { line, detail: (lines[line - 1] || '').trim(), rule: 'face-donnee-string', face: f.nom };
    });
}

/** Méthodes et minteur qui ASSEMBLENT du texte : un littéral en argument EST un liant. */
const ASSEMBLEURS = new Set(['join', 'concat', 'padStart', 'padEnd', 'replace', 'dataLabel']);
const auMoinsDeuxLettres = (s) => (s.match(/\p{L}/gu) ?? []).length >= 2;

/** Le littéral (ou gabarit) PRODUIT-il du texte, ou n'est-il qu'une clé, un id, un opérande ? @param {ts.Node} lit */
function produitDuTexte(lit) {
  let enfant = lit;
  for (let p = lit.parent; p; enfant = p, p = p.parent) {
    if (ts.isParenthesizedExpression(p) || ts.isTemplateSpan(p) || ts.isTemplateExpression(p)) continue;
    if (ts.isConditionalExpression(p)) {
      if (enfant === p.condition) return false;
      continue;
    }
    if (ts.isBinaryExpression(p)) {
      const op = p.operatorToken.kind;
      if (op === ts.SyntaxKind.PlusToken || op === ts.SyntaxKind.QuestionQuestionToken
        || op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.AmpersandAmpersandToken) continue;
      return false;
    }
    if (ts.isCallExpression(p)) {
      if (enfant === p.expression) return false;
      const callee = unwrap(p.expression);
      const nom = ts.isPropertyAccessExpression(callee) ? callee.name.text : ts.isIdentifier(callee) ? callee.text : '';
      return ASSEMBLEURS.has(nom);
    }
    if (ts.isElementAccessExpression(p) || ts.isCaseClause(p)) return false;
    if (ts.isPropertyAssignment(p) && enfant === p.name) return false;
    return true;
  }
  return true;
}

/** Les modules de la couture libellé → id de `src/data` : la façade et ceux qu'elle rend. */
export const COUTURE_DES_LIBELLES = ['src/data/index.ts', 'src/data/collections.ts', 'src/data/recherche.ts'];

/** (d) Liants littéraux dans le corps des fonctions au retour `PlayerText` de la
 *  couture (`COUTURE_DES_LIBELLES`) et de `src/data/schemas/catalogue/libelles.ts`.
 *  @param {string} relPath @param {string} contenu
 *  @returns {{ line: number, detail: string, rule: 'liant-litteral-de-face', face: string }[]} */
export function scanLiantsLitterauxDesFaces(relPath, contenu, sourceFile) {
  if (!COUTURE_DES_LIBELLES.includes(relPath) && relPath !== 'src/data/schemas/catalogue/libelles.ts') return [];
  const sf = sourceFile ?? arbre(relPath, contenu);
  const lines = contenu.split('\n');
  const findings = [];
  for (const f of fonctionsExportees(sf, true)) {
    if (!declarePlayerText(f.type) || !f.corps) continue;
    const voir = (x) => {
      const gabarit = ts.isTemplateHead(x) || ts.isTemplateMiddle(x) || ts.isTemplateTail(x);
      const texte = ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x) || gabarit ? x.text : undefined;
      if (texte !== undefined && auMoinsDeuxLettres(texte)) {
        const porteur = ts.isTemplateHead(x) ? x.parent : gabarit ? x.parent.parent : x;
        if (produitDuTexte(porteur)) {
          const line = ligneDe(sf, x);
          findings.push({ line, detail: (lines[line - 1] || '').trim(), rule: 'liant-litteral-de-face', face: f.nom });
        }
      }
      x.forEachChild(voir);
    };
    voir(f.corps);
  }
  return findings;
}
