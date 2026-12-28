// Scan des CONSTRUCTIONS RÉSERVÉES (#1440, #2007) — TypeScript compiler API, jamais une regex de
// ligne (une recopie multi-ligne échappe à tout motif de ligne) et jamais un scan par NOM (une copie
// s'appelle rarement comme le canon). UN scan, `scanConstructionsReservees(fichier, constructions)` :
// une déclaration gardée hors de son foyer, reconnue sur chaque nœud par son prédicat `reconnait`,
// après son `indice` (le coupe-circuit qui évite le parse quand elle ne peut pas apparaître dans le
// texte) ; une trouvaille par ligne et par construction. `constructionsReserveesDuCorpus` en est la
// lecture sur un corpus.
// Une déclaration porte un `foyer` et un `domaine`, que lit `sAppliqueA` (`sourceCorpus.mjs`) : le
// scan ne cherche une construction que dans un fichier où elle s'applique, et ne prend aucune autre
// exemption. Ce module exporte la MÉCANIQUE, sans foyer ; le consommateur la déclare en y joignant son
// foyer (`{ ...FORMULE_DE_CHEBYSHEV, foyer: 'src/engine/grid.ts' }`) :
//  - les constructions génériques `FORMULE_DE_CHEBYSHEV`, `ECHAPPEUR_DE_LITTERAL`,
//    `COUVERTURE_DE_SPEC`, `IDENTITE_D_INSTANCE`, `CONSTRUCTION_DE_PROGRAMME`, `ECRITURE_DE_STOCK_JSON`,
//    `SONDE_D_EXISTENCE`, `PREDICAT_D_OBJET`, `LECTURE_AU_CHEMIN`, `VIE_SUR_PID_LU` et
//    `CONSTRUCTION_DE_TABLE_TOTALE`, `ECRITURE_DU_SIGNE`, `EXEMPTION_PAR_LIGNE` et `COMPARATEUR_D_ANCRE_EN_LIGNE` ;
//  - six fabriques : `recopieDeCanon` (un canon, ses membres, six formes de recopie, paramètres
//    `complet` et `formes`, la forme `membres de type` lisant un type littéral comme une `interface`),
//    `cleEnLigne` (la clé d'un site de stock écrite en ligne), `lectureBruteDeCollection` (la
//    lecture d’une collection hors de sa vue canonique),
//    `comparaisonDAppel` (le rendu d'une fonction déclarée comparé en ligne), `constructionDeFragment`
//    (un fragment d'adresse bâti hors de ses constructeurs) et `appelReserve` (une fonction déclarée
//    appelée hors de son foyer) ;
//  - `estAppelDeclare`, la reconnaissance d'un appel à une fonction déclarée par son module, sur la
//    liaison `liaisonImportee` et la table `tableDesExports` ;
//  - `estTableTotale`, la reconnaissance d'une table totale déclarée, que lit aussi
//    `registryIdBranch.mjs`.
// Le parse est `ast` (`dialecte.mjs`). Ce scan est l'hôte des constructions réservées que ses
// appelants déclarent ; les verrous de lint du même concept sont #2019.
import * as ts from 'typescript/ast';
import { resolve, relative } from 'node:path';
import { analyserCorpus, avecAnalyse } from './dialecte.mjs';
import { sAppliqueA } from './sourceCorpus.mjs';
import { RACINE } from './bindingsVivants.mjs';
import { resolveImport, sitesDeModule, liaisonsDe } from './importGraph.mjs';
// Clôture statique chargeable sous un Node refusé : scripts/node-requis.mjs (#1801).
const { echapperRegex } = await import('../../../src/lib/regex.ts');

/** @param {ts.SourceFile} sf @param {ts.Node} n @returns {number} ligne 1-based */
const lineOf = (sf, n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;

/** @param {ts.SourceFile} sf @returns {import('./canonUnique.mjs').ContexteImports} */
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
 * @param {ts.Node} scope @returns {Map<string, import('./canonUnique.mjs').EvenementDeNom[]>} */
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

/** @param {ts.SourceFile} sf @param {import('./canonUnique.mjs').ContexteImports} contexte */
function exigerContexte(sf, contexte) {
  if (!contexte || contexte.source !== sf) throw new TypeError('contexte d’import absent ou lié à un autre SourceFile');
}

/** Nom d'une clé de propriété (identifiant, chaîne, clé calculée littérale). `null` si dynamique.
 * @param {ts.PropertyName | undefined} name @returns {string | null} */
function keyName(name) {
  if (!name) return null;
  if (ts.isIdentifier(name) || ts.isStringLiteral(name)) return name.text;
  if (ts.isComputedPropertyName(name) && ts.isStringLiteralLikeNode(name.expression)) return name.expression.text;
  return null;
}

/** Texte d'un type littéral de chaîne (`'a'` dans une union) ; `null` sinon.
 * @param {ts.TypeNode} t @returns {string | null} */
const litType = (t) => (ts.isLiteralTypeNode(t) && ts.isStringLiteralLikeNode(t.literal) ? t.literal.text : null);

/** SCHÉMAS DÉRIVÉS du canon, par module qui les exporte : les seuls récepteurs dont un
 *  `.extract(…)`/`.exclude(…)` SÉLECTIONNE dans le canon (leurs options SONT le tuple, cf.
 *  `src/data/schemas/grammaire/valeurs/`). Un `.extract` posé sur n'importe quel autre objet ne
 *  prouve rien — il ne blanchit donc rien.
 * @type {Readonly<Record<string, readonly string[]>>} */
export const SCHEMAS_DU_CANON = Object.freeze({
  'src/data/schemas/grammaire/valeurs/enums.ts': ['availabilitySchema'],
  'src/data/schemas/grammaire/valeurs/enjeu.ts': ['stakeFormSchema'],
  'src/data/schemas/grammaire/valeurs/recolte.ts': ['harvestRaritySchema'],
});

/** Le tableau est-il l'argument d'un `.extract(…)`/`.exclude(…)` posé sur un schéma DU canon ? zod
 *  type cet argument par les options du récepteur : sur un schéma du canon, un palier renommé ne
 *  compile plus. Le récepteur est donc vérifié par sa LIAISON (`liaisonImportee`, import renommé
 *  compris) à un export de `SCHEMAS_DU_CANON` — sinon n'importe quel `truc.extract(['Commune',
 *  'Rare'])`, ou un homonyme local du schéma, se blanchirait tout seul.
 *  HORS DE PORTÉE (vus comme recopie) : le schéma lu dans son module déclarant, par un espace de noms
 *  (`v.availabilitySchema`) ou par un alias de valeur local.
 * @param {ts.ArrayLiteralExpression} n @param {ts.SourceFile} sf
 * @param {import('./canonUnique.mjs').ContexteImports} contexte @returns {boolean} */
function estSelectionDerivee(n, sf, contexte) {
  const p = n.parent;
  if (!p || !ts.isCallExpression(p) || p.arguments[0] !== n) return false;
  const cible = p.expression;
  if (!ts.isPropertyAccessExpression(cible)) return false;
  if (cible.name.text !== 'extract' && cible.name.text !== 'exclude') return false;
  // Récepteur : le schéma nu, ou une chaîne de dérivations qui en part (`x.extract([…]).optional()`).
  let recepteur = cible.expression;
  for (;;) {
    if (ts.isCallExpression(recepteur)) { recepteur = recepteur.expression; continue; }
    if (ts.isPropertyAccessExpression(recepteur)) { recepteur = recepteur.expression; continue; }
    break;
  }
  if (!ts.isIdentifier(recepteur)) return false;
  const origine = liaisonImportee(recepteur, sf, contexte);
  const module = origine && contexte.module(origine.spec);
  return !!module && (SCHEMAS_DU_CANON[module] ?? []).includes(origine.nom);
}

/** Clés OUVERTES d'un `Record` : celles dont le compilateur n'exige aucune complétude. */
const CLES_OUVERTES = new Set([ts.SyntaxKind.StringKeyword, ts.SyntaxKind.NumberKeyword, ts.SyntaxKind.SymbolKeyword, ts.SyntaxKind.AnyKeyword, ts.SyntaxKind.UnknownKeyword]);

/** @param {ts.TypeNode} t @returns {boolean} */
function estCleOuverte(t) {
  if (CLES_OUVERTES.has(t.kind)) return true;
  if (ts.isUnionTypeNode(t)) return t.types.some(estCleOuverte);
  if (ts.isParenthesizedTypeNode(t)) return estCleOuverte(t.type);
  if (ts.isTemplateLiteralTypeNode(t)) return t.templateSpans.some((s) => estCleOuverte(s.type));
  return false;
}

/** `Record<K, …>`, ou le type mappé `{ [M in K]: … }` sans remappage de clé (`as`), à clé `K` FERMÉE.
 *  @param {ts.TypeNode | undefined} t @returns {boolean} */
function estRecordACleFermee(t) {
  while (t && ts.isTypeReferenceNode(t) && ts.isIdentifier(t.typeName) && ['Partial', 'Readonly', 'Required'].includes(t.typeName.text) && t.typeArguments?.length === 1) t = t.typeArguments[0];
  if (t && ts.isMappedTypeNode(t)) return !t.nameType && !!t.typeParameter.constraint && !estCleOuverte(t.typeParameter.constraint);
  if (!t || !ts.isTypeReferenceNode(t) || !ts.isIdentifier(t.typeName) || t.typeName.text !== 'Record' || t.typeArguments?.length !== 2) return false;
  return !estCleOuverte(t.typeArguments[0]);
}

/**
 * TABLE TOTALE DÉCLARÉE : l'expression d'une table (un objet littéral, ou le nom qui en tient un)
 * dont le type déclaré — remonté par les parenthèses et `as const` : le type du `satisfies` qui
 * l'enveloppe, sinon l'annotation de la variable, de la propriété ou du paramètre dont elle est la
 * valeur — est, passé `Partial`, `Readonly` et `Required`, un `Record` ou un type mappé à clé FERMÉE : toute clé sauf
 * `string`, `number`, `symbol`, `any` et `unknown`, et sauf une union ou un gabarit qui en contient
 * une. Ce ne sont pas des membres re-tapés mais les clés d'une table que le COMPILATEUR exige
 * complètes (aucune exhaustivité exigée d'une clé ouverte). Une assertion (`{…} as Record<…>`) ne
 * vérifie pas les clés manquantes et n'en fait pas une.
 * Angle mort : un `Record<Alias, …>` dont `Alias` vaut `string` passe ici sans que le compilateur
 * exige ses clés ; le voir demande un checker de types, pas un AST.
 * @param {ts.Expression} valeur @returns {boolean}
 */
export function estTableTotale(valeur) {
  let n = valeur;
  while (n.parent && (ts.isParenthesizedExpression(n.parent) || (ts.isAsExpression(n.parent) && ts.isTypeReferenceNode(n.parent.type) && ts.isIdentifier(n.parent.type.typeName) && n.parent.type.typeName.text === 'const'))) n = n.parent;
  const p = n.parent;
  if (!p) return false;
  if (ts.isSatisfiesExpression(p)) return estRecordACleFermee(p.type);
  if ((ts.isVariableDeclaration(p) || ts.isPropertySignatureDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isParameterDeclaration(p)) && p.type) return estRecordACleFermee(p.type);
  return false;
}

const LOGIQUES = new Set([ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken]);
const EGALITES = new Set([
  ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken,
]);

/** Chaîne de comparaisons `a === 'x' || a === 'y'` : les littéraux comparés par ÉGALITÉ dans tout le
 *  sous-arbre `||`/`&&`. Le nœud n'est traité qu'en TÊTE de chaîne (son parent n'est pas `||`/`&&`).
 * @param {ts.BinaryExpression} n @returns {string[] | null} */
function litterauxDeChaine(n) {
  if (!LOGIQUES.has(n.operatorToken.kind)) return null;
  const p = n.parent;
  if (p && ts.isBinaryExpression(p) && LOGIQUES.has(p.operatorToken.kind)) return null;
  const vus = [];
  /** @param {ts.Node} x */
  const walk = (x) => {
    if (ts.isBinaryExpression(x) && EGALITES.has(x.operatorToken.kind)) {
      for (const cote of [x.left, x.right]) if (ts.isStringLiteralLikeNode(cote)) vus.push(cote.text);
    }
    x.forEachChild(walk);
  };
  walk(n);
  return vus;
}

/** Les six formes SYNTAXIQUES d'une recopie de canon, lues sur un nœud : le nom de la forme et les
 *  membres qu'il reproduit, ou `null` si le nœud n'est d'aucune. Deux formes que le compilateur borne
 *  n'en sont pas : la sélection zod `.extract` sur un schéma du canon (`estSelectionDerivee`) et la
 *  table totale déclarée (`estTableTotale`).
 * @param {ts.Node} n @param {ts.SourceFile} sf
 * @param {import('./canonUnique.mjs').ContexteImports} contexte @returns {{ forme: string, membres: (string | null)[] } | null} */
function formeDeRecopie(n, sf, contexte) {
  if (ts.isArrayLiteralExpression(n)) {
    return estSelectionDerivee(n, sf, contexte) ? null : { forme: 'tableau', membres: n.elements.filter(ts.isStringLiteralLikeNode).map((e) => e.text) };
  }
  if (ts.isUnionTypeNode(n)) return { forme: 'union de types', membres: n.types.map(litType) };
  if (ts.isObjectLiteralExpression(n)) {
    return estTableTotale(n) ? null : { forme: 'clés d’objet', membres: n.properties.map((p) => keyName(p.name)) };
  }
  if (ts.isTypeLiteralNode(n) || ts.isInterfaceDeclaration(n)) return { forme: 'membres de type', membres: n.members.map((m) => keyName(m.name)) };
  if (ts.isCaseBlock(n)) {
    return { forme: 'case d’un switch', membres: n.clauses.flatMap((c) => (ts.isCaseClause(c) && ts.isStringLiteralLikeNode(c.expression) ? [c.expression.text] : [])) };
  }
  if (ts.isBinaryExpression(n)) {
    const lits = litterauxDeChaine(n);
    return lits ? { forme: 'chaîne de comparaisons', membres: lits } : null;
  }
  return null;
}

/** Les noms des six formes de recopie que lit `recopieDeCanon`. @type {readonly string[]} */
export const FORMES_DE_RECOPIE = Object.freeze(['tableau', 'union de types', 'clés d’objet', 'membres de type', 'case d’un switch', 'chaîne de comparaisons']);

/**
 * Mécanique de la RECOPIE d'un tuple canon, construction réservée : un nœud d'une forme retenue qui
 * reproduit au moins deux membres DISTINCTS du canon (TOUS sous `complet`) — divergente ou non, c'est
 * la duplication qui est la faute. La déclaration y joint son foyer.
 * @param {{ nom: string, membres: readonly string[], complet?: boolean, formes?: readonly string[] }} p
 *   `nom` celui du canon ; `formes` un sous-ensemble de `FORMES_DE_RECOPIE` (une forme inconnue lève).
 * @returns {import('./canonUnique.mjs').Construction & { indice: (texte: string) => boolean }}
 */
export function recopieDeCanon({ nom, membres, complet = false, formes = FORMES_DE_RECOPIE }) {
  const inconnues = formes.filter((f) => !FORMES_DE_RECOPIE.includes(f));
  if (inconnues.length) throw new Error(`recopieDeCanon(${nom}) : forme(s) inconnue(s) ${inconnues.join(', ')} (attendu : ${FORMES_DE_RECOPIE.join(', ')})`);
  const canon = new Set(membres);
  const retenues = new Set(formes);
  const present = (texte, m) => texte.includes(`'${m}'`) || texte.includes(`"${m}"`) || new RegExp(`(^|[^\\w$.'"])${m}\\s*[:?]`, 'm').test(texte);
  return {
    nom,
    indice: (texte) => [...canon].filter((m) => present(texte, m)).length >= 2,
    reconnait: (noeud, sf, contexte) => {
      const lue = formeDeRecopie(noeud, sf, contexte);
      if (!lue || !retenues.has(lue.forme)) return null;
      const communs = [...new Set(lue.membres.filter((m) => m != null))].filter((m) => canon.has(m));
      if (communs.length < 2 || (complet && communs.length < canon.size)) return null;
      return `${nom} recopiée en ${lue.forme} (${communs.map((m) => `'${m}'`).join(', ')})`;
    },
  };
}

/** Axes touchés par un côté de soustraction : nom de propriété (`p.x`) ou identifiant nu (`x`).
 * @param {ts.Node} n @returns {Set<string>} */
function axes(n) {
  const out = new Set();
  /** @param {ts.Node} x */
  const walk = (x) => {
    if (ts.isPropertyAccessExpression(x)) out.add(x.name.text);
    else if (ts.isIdentifier(x)) out.add(x.text);
    x.forEachChild(walk);
  };
  walk(n);
  return out;
}

/** SCALAIRES NOMMÉS PAR L'AXE : `x1 - x0`, `xa - xb` — la soustraction de deux identifiants dont les
 *  noms commencent par la MÊME lettre d'axe (`x`/`y`) mesure bien cet axe, sans point ni `.x`. Les
 *  DEUX opérandes sont exigés (un seul suffixé laisserait passer `yaw - x0`).
 * @param {ts.Node} arg @returns {string | null} */
function axeDeScalaires(arg) {
  if (!ts.isBinaryExpression(arg) || arg.operatorToken.kind !== ts.SyntaxKind.MinusToken) return null;
  const lettre = (e) => (ts.isIdentifier(e) ? (/^([xy])[0-9A-Za-z_$]*$/.exec(e.text)?.[1] ?? null) : null);
  const g = lettre(arg.left), d = lettre(arg.right);
  return g && g === d ? g : null;
}

/** `Math.abs(<quoi que ce soit>)` → les axes portés par l'argument. La soustraction n'est PAS exigée :
 *  l'écart est souvent PRÉ-CALCULÉ (`Math.abs(dx)`, `Math.abs(delta.x)`, boucle d'anneau) et c'est la
 *  même mesure. `null` si ce n'est pas un `Math.abs(…)` à un argument.
 * @param {ts.Expression} n @returns {Set<string> | null} */
function absDelta(n) {
  if (!ts.isCallExpression(n) || n.arguments.length !== 1) return null;
  const f = n.expression;
  if (!ts.isPropertyAccessExpression(f) || f.name.text !== 'abs' || !ts.isIdentifier(f.expression) || f.expression.text !== 'Math') return null;
  const arg = n.arguments[0];
  const out = axes(arg);
  const scalaire = axeDeScalaires(arg);
  if (scalaire) out.add(scalaire);
  return out;
}

/** Les DEUX arguments d'un `Math.max` portent-ils les deux axes du plan, l'un chacun ? Trois
 *  vocabulaires reconnus, et trois seulement : les composantes `.x`/`.y` (points, deltas d'objet), les
 *  écarts nommés `dx`/`dy` (boucles d'anneau, supercover) et les scalaires nommés par l'axe
 *  (`x1 - x0`, cf. `axeDeScalaires`). `z` n'en fait pas partie : une distance verticale n'est pas la
 *  métrique de la grille.
 * @param {Set<string>} a @param {Set<string>} b @returns {boolean} */
const paireDAxes = (a, b) => [['x', 'y'], ['dx', 'dy']].some(([u, v]) => (a.has(u) && b.has(v)) || (a.has(v) && b.has(u)));

/**
 * La FORMULE de la distance de Chebyshev recopiée en ligne : `Math.max(Math.abs(a.x - b.x),
 * Math.abs(a.y - b.y))`, ses commutations (ordre des axes, ordre des opérandes, opérandes nus ou
 * propriétés) ET sa forme à écarts PRÉ-CALCULÉS (`Math.max(Math.abs(dx), Math.abs(dy))`, où la
 * soustraction a eu lieu plus haut — la mesure est la même). Le NOM n'entre pas dans la
 * reconnaissance : `cheb`, `dist`, ou aucun nom du tout, c'est la même recopie du canon `chebyshev`.
 */
export const FORMULE_DE_CHEBYSHEV = Object.freeze({
  nom: 'FORMULE_DE_CHEBYSHEV',
  indice: (texte) => texte.includes('Math.abs'),
  /** @param {ts.Node} n @returns {string | null} */
  reconnait: (n) => {
    if (!ts.isCallExpression(n) || n.arguments.length !== 2) return null;
    const f = n.expression;
    if (!ts.isPropertyAccessExpression(f) || f.name.text !== 'max' || !ts.isIdentifier(f.expression) || f.expression.text !== 'Math') return null;
    const a = absDelta(n.arguments[0]);
    const b = absDelta(n.arguments[1]);
    return a && b && paireDAxes(a, b) ? 'formule de Chebyshev recopiée inline' : null;
  },
});

/** L'appel `<récepteur>.<méthode>(…)` : son récepteur et ses arguments, ou `null` si `n` n'est pas un
 *  appel de cette méthode. @param {ts.Node} n @param {string} methode
 * @returns {{ recepteur: ts.Expression, args: ts.NodeArray<ts.Expression> } | null} */
function appelDeMethode(n, methode) {
  if (!ts.isCallExpression(n) || !ts.isPropertyAccessExpression(n.expression) || n.expression.name.text !== methode) return null;
  return { recepteur: n.expression.expression, args: n.arguments };
}

/** L'ÉCHAPPEUR du guillemet simple d'un littéral JS écrit à la main : un appel `.replace(/'/g, "\\'")`
 *  (#2007). `JSON.stringify` d'une chaîne n'en est pas un : son échappement est celui de la plateforme. */
export const ECHAPPEUR_DE_LITTERAL = Object.freeze({
  nom: 'ECHAPPEUR_DE_LITTERAL',
  indice: (texte) => texte.includes('.replace(') && texte.includes("/'/"),
  /** @param {ts.Node} n @returns {string | null} */
  reconnait: (n) => {
    const appel = appelDeMethode(n, 'replace');
    if (!appel) return null;
    const [motif, remplacement] = appel.args;
    if (!motif || !ts.isRegularExpressionLiteral(motif) || !/^\/'\/[a-z]*g[a-z]*$/.test(motif.text)) return null;
    return remplacement && ts.isStringLiteralLikeNode(remplacement) && remplacement.text === "\\'" ? 'échappeur de littéral JS recopié (`litteralJs`)' : null;
  },
});

/** L'opérande `X` d'un test de nullité de `X` : `X == null`, `X === undefined` (et commutés), `!X`.
 *  @param {ts.Expression} e @returns {ts.Expression | null} */
function testeLeVide(e) {
  const x = sansEnveloppe(e);
  if (ts.isPrefixUnaryExpression(x) && x.operator === ts.SyntaxKind.ExclamationToken) return sansEnveloppe(x.operand);
  if (!ts.isBinaryExpression(x) || ![ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken].includes(x.operatorToken.kind)) return null;
  const vide = (o) => o.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(o) && o.text === 'undefined');
  return vide(x.right) ? sansEnveloppe(x.left) : vide(x.left) ? sansEnveloppe(x.right) : null;
}

/** L'opérande `X` d'un test de PRÉSENCE de `X` : `X` nu, `!!X`, `X != null`, `X !== undefined` (et commutés).
 *  @param {ts.Expression} e @returns {ts.Expression | null} */
function testeLePlein(e) {
  const x = sansEnveloppe(e);
  if (ts.isPrefixUnaryExpression(x) && x.operator === ts.SyntaxKind.ExclamationToken) {
    const y = sansEnveloppe(x.operand);
    return ts.isPrefixUnaryExpression(y) && y.operator === ts.SyntaxKind.ExclamationToken ? sansEnveloppe(y.operand) : null;
  }
  if (!ts.isBinaryExpression(x) || !INEGALITES.includes(x.operatorToken.kind)) return x;
  const vide = (o) => o.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(o) && o.text === 'undefined');
  return vide(x.right) ? sansEnveloppe(x.left) : vide(x.left) ? sansEnveloppe(x.right) : null;
}

/** `X` nommé `spec` (identifiant ou propriété), sinon `null`. @param {ts.Expression | null} x
 *  @returns {ts.Expression | null} */
const specNomme = (x) => (x && ((ts.isIdentifier(x) && x.text === 'spec') || (ts.isPropertyAccessExpression(x) && x.name.text === 'spec')) ? x : null);

const EGALITES_SEULES = [ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken];
const INEGALITES = [ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken];

/** `e` est-elle une comparaison `operateurs` (égalité par défaut) dont un opérande est `x` (même
 *  texte) ? @param {ts.Expression} e @param {ts.Expression} x @param {ts.SourceFile} sf
 *  @param {readonly ts.SyntaxKind[]} [operateurs] @returns {boolean} */
function egaliteAvec(e, x, sf, operateurs = EGALITES_SEULES) {
  const egalite = sansEnveloppe(e);
  if (!ts.isBinaryExpression(egalite) || !operateurs.includes(egalite.operatorToken.kind)) return false;
  const texte = x.getText(sf);
  const memeX = (o) => sansEnveloppe(o).getText(sf) === texte;
  return memeX(egalite.left) || memeX(egalite.right);
}

/** Les opérandes d'une chaîne `a <op> b <op> …` (`||` par défaut), à plat. @param {ts.Expression} e
 *  @param {ts.SyntaxKind} [op] @returns {ts.Expression[]} */
function operandesOu(e, op = ts.SyntaxKind.BarBarToken) {
  const x = sansEnveloppe(e);
  return ts.isBinaryExpression(x) && x.operatorToken.kind === op ? [...operandesOu(x.left, op), ...operandesOu(x.right, op)] : [x];
}

/** `n` est-il un MAILLON d'une chaîne `op` englobante (parenthèses traversées) ? La chaîne se juge à sa
 *  racine, une fois. @param {ts.Node} n @param {ts.SyntaxKind} op @returns {boolean} */
function maillonDeChaine(n, op) {
  let p = n.parent;
  while (p && ts.isParenthesizedExpression(p)) p = p.parent;
  return !!p && ts.isBinaryExpression(p) && p.operatorToken.kind === op;
}

/** La COUVERTURE de Spécialisation recopiée, où `X` se nomme `spec` — la convention qu'écrit `refCouvre`
 *  (`src/data/schemas/grammaire/ref.ts`) : la chaîne `X == null || … || X === Y` à N opérandes (formes
 *  `=== undefined`, `!X`, égalité commutée), sa forme NIÉE `X && … && Y !== X` (`X != null`,
 *  `X !== undefined`, `!!X`, `!=`), et le ternaire `X ? Y === X : true` (`X != null`, `X !== undefined`),
 *  `!X ? true : Y === X`, `X == null ? true : Y === X`. Une chaîne se compte une fois, à sa racine. */
export const COUVERTURE_DE_SPEC = Object.freeze({
  nom: 'COUVERTURE_DE_SPEC',
  indice: (texte) => /\bspec\b[^;=]*?[=!]=|[=!]=[^;=]*?\bspec\b/.test(texte),
  /** @param {ts.Node} n @param {ts.SourceFile} sf @returns {string | null} */
  reconnait: (n, sf) => {
    const verdict = 'couverture de Spécialisation recopiée (`refCouvre`)';
    if (ts.isConditionalExpression(n)) {
      const vrai = (e) => sansEnveloppe(e).kind === ts.SyntaxKind.TrueKeyword;
      const vide = specNomme(testeLeVide(n.condition));
      if (vide) return vrai(n.whenTrue) && egaliteAvec(n.whenFalse, vide, sf) ? verdict : null;
      const plein = specNomme(testeLePlein(n.condition));
      return plein && vrai(n.whenFalse) && egaliteAvec(n.whenTrue, plein, sf) ? verdict : null;
    }
    if (!ts.isBinaryExpression(n)) return null;
    const chaine = n.operatorToken.kind;
    if (chaine === ts.SyntaxKind.BarBarToken || chaine === ts.SyntaxKind.AmpersandAmpersandToken) {
      if (maillonDeChaine(n, chaine)) return null;
      const ou = chaine === ts.SyntaxKind.BarBarToken;
      const ops = operandesOu(n, chaine);
      return ops.some((o) => {
        const x = specNomme(ou ? testeLeVide(o) : testeLePlein(o));
        return x != null && ops.some((e) => e !== o && egaliteAvec(e, x, sf, ou ? EGALITES_SEULES : INEGALITES));
      }) ? verdict : null;
    }
    return null;
  },
});

/** L'IDENTITÉ d'instance recopiée, où `X` se nomme `spec` — la convention qu'écrit `memeSpecialisation`
 *  (`src/data/schemas/grammaire/ref.ts`) : `(X ?? '') === (Y ?? '')`, ou `!==`, `==`, `!=` ; chaque côté
 *  vide par défaut en `X ?? ''` ou `X || ''`, nu ou sous `String(…)`. */
export const IDENTITE_D_INSTANCE = Object.freeze({
  nom: 'IDENTITE_D_INSTANCE',
  indice: (texte) => /\bspec\b[^;=]*?(?:\?\?|\|\|)\s*(?:''|"")/.test(texte),
  /** @param {ts.Node} n @returns {string | null} */
  reconnait: (n) => {
    if (!ts.isBinaryExpression(n) || ![...EGALITES_SEULES, ...INEGALITES].includes(n.operatorToken.kind)) return null;
    /** L'opérande `X` de `X ?? ''`, `X || ''` ou `String(…)` de l'une d'elles, sinon `null`.
     *  @param {ts.Expression} e @returns {ts.Expression | null} */
    const videParDefaut = (e) => {
      const x = sansEnveloppe(e);
      if (ts.isCallExpression(x) && ts.isIdentifier(x.expression) && x.expression.text === 'String' && x.arguments.length === 1) return videParDefaut(x.arguments[0]);
      if (!ts.isBinaryExpression(x) || ![ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(x.operatorToken.kind)) return null;
      const defaut = sansEnveloppe(x.right);
      return ts.isStringLiteral(defaut) && defaut.text === '' ? sansEnveloppe(x.left) : null;
    };
    const a = videParDefaut(n.left);
    const b = videParDefaut(n.right);
    return a && b && (specNomme(a) || specNomme(b)) ? 'identité d’instance recopiée (`memeSpecialisation`)' : null;
  },
});

const FABRIQUE_DE_PROGRAMME = /^create(\w*Program|LanguageService)$/;

function origineConstruction(expression, sf, contexte, vus = new Set()) {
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

export const CONSTRUCTION_DE_PROGRAMME = Object.freeze({
  nom: 'CONSTRUCTION_DE_PROGRAMME',
  indice: texte => /typescript|create(\w*Program|LanguageService)/.test(texte),
  reconnait: (n, sf, contexte) => {
    if (!(ts.isCallExpression(n) || ts.isNewExpression(n))) return null;
    const l = origineConstruction(n.expression, sf, contexte);
    const native = /^typescript\/(sync|async)$/.test(l?.spec ?? '') && l.nom === 'API';
    const classique = l?.spec === 'typescript' && FABRIQUE_DE_PROGRAMME.test(l.nom);
    return native || classique ? `\`${l.nom}\` hors des fabriques (\`tsProgram.mjs\`)` : null;
  },
});

/** L'ÉCRITURE du format JSON des stocks de sites recopiée : un appel `JSON.stringify(<objet
 *  littéral>, …)` dont l'objet porte une propriété `entrees`, avec `quoi`, avec une propagation ou seule. */
export const ECRITURE_DE_STOCK_JSON = Object.freeze({
  nom: 'ECRITURE_DE_STOCK_JSON',
  indice: (texte) => texte.includes('JSON.stringify') && /\bentrees\b/.test(texte),
  /** @param {ts.Node} n @returns {string | null} */
  reconnait: (n) => {
    const appel = appelDeMethode(n, 'stringify');
    if (!appel || !ts.isIdentifier(appel.recepteur) || appel.recepteur.text !== 'JSON') return null;
    const objet = appel.args[0];
    if (!objet || !ts.isObjectLiteralExpression(objet)) return null;
    return objet.properties.some((p) => keyName(p.name) === 'entrees') ? 'écriture du format JSON des stocks recopiée (`texteDeStock`)' : null;
  },
});

/** La SONDE D'EXISTENCE d'un processus, un appel `kill(<pid>, 0)` — méthode `.kill` ou fonction `kill`,
 *  signal `0` ou `'0'` (kill(2), #2516). Son foyer : `estPidVivant`. */
export const SONDE_D_EXISTENCE = Object.freeze({
  nom: 'SONDE_D_EXISTENCE',
  indice: (texte) => /\bkill\b/.test(texte),
  /** @param {ts.Node} n @returns {string | null} */
  reconnait: (n) => {
    if (!ts.isCallExpression(n) || n.arguments.length < 2) return null;
    const appele = sansEnveloppe(n.expression);
    const nom = ts.isPropertyAccessExpression(appele) ? appele.name.text : ts.isIdentifier(appele) ? appele.text : null;
    if (nom !== 'kill') return null;
    const signal = sansEnveloppe(n.arguments[1]);
    const nul = (ts.isNumericLiteral(signal) && Number(signal.text) === 0) || (ts.isStringLiteral(signal) && signal.text === '0');
    return nul ? 'sonde d’existence de processus recopiée (`estPidVivant`)' : null;
  },
});

/** Le sujet `X` d'un `typeof X <op> 'object'` (commuté), `op` parmi `operateurs`, sinon `null`.
 *  @param {ts.Expression} e @param {readonly ts.SyntaxKind[]} operateurs @returns {ts.Expression | null} */
function sujetDeTypeofObjet(e, operateurs) {
  const x = sansEnveloppe(e);
  if (!ts.isBinaryExpression(x) || !operateurs.includes(x.operatorToken.kind)) return null;
  /** @param {ts.Expression} o */
  const objet = (o) => { const y = sansEnveloppe(o); return ts.isStringLiteralLikeNode(y) && y.text === 'object'; };
  /** @param {ts.Expression} o */
  const sujet = (o) => { const y = sansEnveloppe(o); return ts.isTypeOfExpression(y) ? sansEnveloppe(y.expression) : null; };
  return objet(x.right) ? sujet(x.left) : objet(x.left) ? sujet(x.right) : null;
}

/** Le sujet `X` d'un `Array.isArray(X)`, sinon `null`. @param {ts.Expression} e @returns {ts.Expression | null} */
function sujetDIsArray(e) {
  const x = sansEnveloppe(e);
  if (!ts.isCallExpression(x) || x.arguments.length !== 1) return null;
  const f = sansEnveloppe(x.expression);
  const estIsArray = ts.isPropertyAccessExpression(f) && f.name.text === 'isArray' && ts.isIdentifier(f.expression) && f.expression.text === 'Array';
  return estIsArray ? sansEnveloppe(x.arguments[0]) : null;
}

/** Le sujet `X` d'un `!Array.isArray(X)`, sinon `null`. @param {ts.Expression} e @returns {ts.Expression | null} */
function sujetDeNonTableau(e) {
  const x = sansEnveloppe(e);
  return ts.isPrefixUnaryExpression(x) && x.operator === ts.SyntaxKind.ExclamationToken ? sujetDIsArray(x.operand) : null;
}

/** L'opérande `X` d'un test de présence (`testeLePlein`) ou de `Boolean(X)`. @param {ts.Expression} e
 *  @returns {ts.Expression | null} */
function presenceDe(e) {
  const x = sansEnveloppe(e);
  const booleen = ts.isCallExpression(x) && x.arguments.length === 1 && ts.isIdentifier(x.expression) && x.expression.text === 'Boolean';
  return booleen ? sansEnveloppe(x.arguments[0]) : testeLePlein(x);
}

/** Le PRÉDICAT D'OBJET recopié (#3117) : une valeur objet, ni `null` ni tableau, dont le canon est `estObjet`
 *  (`src/lib/objet.mjs`). Une chaîne `&&` qui porte, sur le même sujet `X` (même texte), `typeof X === 'object'`,
 *  `!Array.isArray(X)` et un test de présence (`X`, `!!X`, `Boolean(X)`, `X != null`, `X !== null`) ; ou sa forme
 *  NIÉE, une chaîne `||` qui porte `typeof X !== 'object'`, `Array.isArray(X)` et un test du vide (`!X`,
 *  `X == null`, `X === null`) — opérandes commutés, dans tout ordre, parmi d'autres opérandes. Le NOM n'entre pas
 *  dans la reconnaissance : une déclaration renommée (`isPlainObject`) comme un test en ligne est la même recopie.
 *  Une chaîne se juge à sa racine, une fois. Angle mort : le prédicat réparti sur plusieurs instructions
 *  (`if (!X) …; if (typeof X !== 'object') …`). */
export const PREDICAT_D_OBJET = Object.freeze({
  nom: 'PREDICAT_D_OBJET',
  indice: (texte) => texte.includes('isArray') && texte.includes('object'),
  /** @param {ts.Node} n @param {ts.SourceFile} sf @returns {string | null} */
  reconnait: (n, sf) => {
    if (!ts.isBinaryExpression(n)) return null;
    const op = n.operatorToken.kind;
    if ((op !== ts.SyntaxKind.AmpersandAmpersandToken && op !== ts.SyntaxKind.BarBarToken) || maillonDeChaine(n, op)) return null;
    const nie = op === ts.SyntaxKind.BarBarToken;
    const operandes = operandesOu(n, op);
    /** @param {(e: ts.Expression) => ts.Expression | null} lire */
    const sujets = (lire) => new Set(operandes.map(lire).filter((x) => x !== null).map((x) => x.getText(sf)));
    const types = sujets((o) => sujetDeTypeofObjet(o, nie ? INEGALITES : EGALITES_SEULES));
    const tableaux = sujets(nie ? sujetDIsArray : sujetDeNonTableau);
    const tests = sujets(nie ? testeLeVide : presenceDe);
    const sujet = [...types].find((x) => tableaux.has(x) && tests.has(x));
    return sujet ? `prédicat d’objet recopié sur \`${sujet}\` (\`estObjet\`, src/lib/objet.mjs)` : null;
  },
});

/** La LECTURE AU CHEMIN recopiée, dont le canon est `auChemin` (`src/lib/objet.mjs`) : un appel `<chemin>.reduce(f, x)`
 *  dont la fonction `f`, à deux paramètres nommés, l'accumulé `v` et le pas `p`, rend `v[p]` ou `v?.[p]`, sous une
 *  conversion de type ou en une branche d'une conditionnelle (`rendusDe`). Le NOM n'entre pas dans la reconnaissance.
 *  Angle mort : la descente en boucle (`for (const p of chemin) v = v[p]`). */
export const LECTURE_AU_CHEMIN = Object.freeze({
  nom: 'LECTURE_AU_CHEMIN',
  indice: (texte) => texte.includes('reduce'),
  /** @param {ts.Node} n @returns {string | null} */
  reconnait: (n) => {
    if (!ts.isCallExpression(n) || n.arguments.length !== 2) return null;
    const appele = sansEnveloppe(n.expression);
    if (!ts.isPropertyAccessExpression(appele) || appele.name.text !== 'reduce') return null;
    const f = sansEnveloppe(n.arguments[0]);
    if (!(ts.isArrowFunction(f) || ts.isFunctionExpression(f)) || f.parameters.length !== 2) return null;
    const [v, p] = f.parameters.map((x) => (ts.isIdentifier(x.name) ? x.name.text : null));
    if (v === null || p === null) return null;
    /** @param {ts.Expression} e @returns {boolean} */
    const lit = (e) => {
      const x = sansEnveloppe(e);
      if (ts.isConditionalExpression(x)) return lit(x.whenTrue) || lit(x.whenFalse);
      if (!ts.isElementAccessExpression(x)) return false;
      const [objet, pas] = [sansEnveloppe(x.expression), sansEnveloppe(x.argumentExpression)];
      return ts.isIdentifier(objet) && objet.text === v && ts.isIdentifier(pas) && pas.text === p;
    };
    return rendusDe(f).some(lit) ? 'lecture au chemin recopiée (`auChemin`, src/lib/objet.mjs)' : null;
  },
});

const MODULE_DE_LA_SONDE = 'scripts/guards/lib/pid.mjs';
const NOM_DE_LA_SONDE = 'estPidVivant';

/** @typedef {{ nom: string | null, injectee: boolean }} OrigineDeSonde */
const VALEUR_SANS_SONDE = Object.freeze({ nom: null, injectee: false });

/** La racine et le chemin d'un accès statiquement nommé. @param {ts.Expression} valeur */
function accesNomme(valeur) {
  let racine = sansEnveloppe(valeur);
  const membres = [];
  while (ts.isPropertyAccessExpression(racine) || ts.isElementAccessExpression(racine)) {
    const nom = ts.isPropertyAccessExpression(racine) ? racine.name.text
      : ts.isStringLiteralLikeNode(racine.argumentExpression) ? racine.argumentExpression.text : null;
    if (nom === null) return null;
    membres.unshift(nom);
    racine = sansEnveloppe(racine.expression);
  }
  return { racine, membres };
}

const estPorteeDExecution = (n) => ts.isSourceFile(n) || ts.isFunctionLikeDeclaration(n)
  || ts.isClassDeclaration(n) || ts.isClassExpression(n);

/** @typedef {{ noeud: ts.BinaryExpression, portee: ts.Node, membres: string[] }} AffectationDeSonde */
/** @type {WeakMap<import('./canonUnique.mjs').ContexteImports, Map<object, AffectationDeSonde[]>>} */
const AFFECTATIONS_DE_SONDE = new WeakMap();

/** Indexe une fois les `=` locaux et les écritures dans un membre nommé, par symbole de leur racine. */
function affectationsDeSonde(sf, contexte, checker) {
  const indexe = AFFECTATIONS_DE_SONDE.get(contexte);
  if (indexe) return indexe;
  const parSymbole = new Map();
  const marcher = (n, portee) => {
    const ici = estPorteeDExecution(n) ? n : portee;
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      const acces = accesNomme(n.left);
      const symbole = acces && ts.isIdentifier(acces.racine) ? checker.getSymbolAtLocation(acces.racine) : null;
      if (symbole) {
        if (!parSymbole.has(symbole)) parSymbole.set(symbole, []);
        parSymbole.get(symbole).push({ noeud: n, portee: ici, membres: acces.membres });
      }
    }
    n.forEachChild((m) => marcher(m, ici));
  };
  marcher(sf, sf);
  for (const sites of parSymbole.values()) sites.sort((a, b) => b.noeud.end - a.noeud.end);
  AFFECTATIONS_DE_SONDE.set(contexte, parSymbole);
  return parSymbole;
}

/** Un bloc de suite ne rend pas l'écriture éventuelle. Une écriture sous un autre contrôle ou dans
 *  une portée d'exécution englobante laisse aussi la valeur précédente possible.
 *  @param {AffectationDeSonde} ecriture @param {ts.Node} portee @param {number} position */
function ecritureCertaine(ecriture, portee, position) {
  if (ecriture.portee !== portee) return false;
  for (let n = ecriture.noeud.parent; n; n = n.parent) {
    if (ts.isBlock(n) || ts.isSourceFile(n)) {
      if (n.pos <= position && position <= n.end) return true;
    } else if (!ts.isExpressionStatement(n) && !ts.isParenthesizedExpression(n)) return false;
  }
  return false;
}

/** Un chemin possible suffit à conserver la provenance. Sans sonde, la valeur doit être connue sur
 *  tous les chemins pour exclure le défaut d'une déstructuration.
 *  @param {OrigineDeSonde | null} a @param {OrigineDeSonde | null} b */
function reunirOrigines(a, b) {
  if (a?.nom === NOM_DE_LA_SONDE && !a.injectee) return a;
  if (b?.nom === NOM_DE_LA_SONDE && !b.injectee) return b;
  if (a?.nom === NOM_DE_LA_SONDE || a?.nom === '*') return a;
  if (b?.nom === NOM_DE_LA_SONDE || b?.nom === '*') return b;
  return a && b ? VALEUR_SANS_SONDE : null;
}

/** Remonte une valeur jusqu'à la sonde importée ou à son espace de noms. Une valeur présente et
 *  sûre diffère d'une valeur absente ou inconnue, pour laquelle un défaut déstructuré est possible.
 *  @param {ts.Expression} expression @param {ts.SourceFile} sf
 *  @param {import('./canonUnique.mjs').ContexteImports} contexte @param {number} [position] */
function origineDeSonde(expression, sf, contexte, position) {
  const checker = contexte.checker();
  const vus = new Set();
  /** @param {ts.Expression} valeur @param {string[]} membres @param {boolean} injectee
   *  @param {number} [avant] @returns {OrigineDeSonde | null} */
  function suivre(valeur, membres, injectee, avant) {
    if (vus.has(valeur)) return null;
    vus.add(valeur);
    try { return lire(valeur, membres, injectee, avant ?? valeur.getStart(sf)); }
    finally { vus.delete(valeur); }
  }

  /** @param {ts.Expression} valeur @param {string[]} chemin @param {boolean} injectee
   *  @param {number} avant @returns {OrigineDeSonde | null} */
  function lire(valeur, chemin, injectee, avant) {
    const acces = accesNomme(valeur);
    if (!acces) return null;
    const { racine: e } = acces;
    const membres = [...acces.membres, ...chemin];
    if (ts.isObjectLiteralExpression(e) && membres.length) {
      const [champ, ...suivants] = membres;
      const p = e.properties.findLast((p) => keyName(p.name) === champ);
      if (p && ts.isPropertyAssignment(p)) return suivre(p.initializer, suivants, injectee);
      if (p && ts.isShorthandPropertyAssignment(p)) return suivre(p.name, suivants, injectee);
      return p && ts.isMethodDeclaration(p) && !suivants.length ? VALEUR_SANS_SONDE : null;
    }
    if (!ts.isIdentifier(e)) return !membres.length && (ts.isArrowFunction(e) || ts.isFunctionExpression(e)
      || ts.isObjectLiteralExpression(e) || ts.isArrayLiteralExpression(e) || ts.isLiteralExpression(e)
      || [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(e.kind))
      ? VALEUR_SANS_SONDE : null;
    const symbole = ts.isExportSpecifier(e.parent) ? checker.getExportSpecifierLocalTargetSymbol(e.parent)
      : ts.isShorthandPropertyAssignment(e.parent) ? checker.getShorthandAssignmentValueSymbol(e.parent)
      : checker.getSymbolAtLocation(e);
    if (!symbole) return null;
    const liaison = liaisonDuSymbole(contexte.liaisonsDuNom(e.text), checker, symbole, true);
    if (liaison) {
      if (contexte.module(liaison.spec) !== MODULE_DE_LA_SONDE) return null;
      const nom = membres.length === 0 ? liaison.nom
        : membres.length === 1 && liaison.nom === '*' ? membres[0] : null;
      if (nom === NOM_DE_LA_SONDE || nom === '*') return { nom, injectee };
      return nom === 'estPidVivantDepuis' ? VALEUR_SANS_SONDE : null;
    }
    const d = symbole.declarations?.map((d) => d.resolve()).find((d) =>
      ts.isVariableDeclaration(d) || ts.isParameterDeclaration(d) || ts.isBindingElement(d));
    if (!d) return null;
    const portees = [];
    for (let p = e.parent; p; p = p.parent) if (estPorteeDExecution(p)) portees.push(p);
    let possible;
    const reunir = (origine) => possible === undefined ? origine : reunirOrigines(possible, origine);
    for (const ecriture of affectationsDeSonde(sf, contexte, checker).get(symbole) ?? []) {
      if (ecriture.noeud.end > avant || !portees.includes(ecriture.portee)
        || !ecriture.membres.every((membre, i) => membre === membres[i])) continue;
      const origine = suivre(ecriture.noeud.right, membres.slice(ecriture.membres.length), injectee);
      if (ecritureCertaine(ecriture, portees[0], avant)) return reunir(origine);
      possible = reunir(origine);
    }
    const liee = ts.isBindingElement(d) ? d.parent.parent : d;
    const parInjection = injectee || ts.isParameterDeclaration(liee);
    if (ts.isBindingElement(d) && ts.isObjectBindingPattern(d.parent)
      && (ts.isVariableDeclaration(liee) || ts.isParameterDeclaration(liee)) && liee.initializer) {
      const nom = keyName(d.propertyName ?? (ts.isIdentifier(d.name) ? d.name : undefined));
      const champ = nom !== null && !d.dotDotDotToken
        ? suivre(liee.initializer, [nom, ...membres], parInjection, d.getStart(sf)) : null;
      if (champ !== null) return reunir(champ);
    }
    return reunir(d.initializer ? suivre(d.initializer, membres, parInjection) : null);
  }
  return suivre(expression, [], false, position);
}

/** Nom réexporté de la sonde ou de l'espace qui la contient.
 *  @param {ts.Node} n @param {ts.SourceFile} sf @param {import('./canonUnique.mjs').ContexteImports} contexte */
function reexportDeSonde(n, sf, contexte) {
  /** @param {ts.Expression} expression @param {number} [position] */
  const contientLaSonde = (expression, position) => {
    const origine = origineDeSonde(expression, sf, contexte, position);
    return origine?.nom === NOM_DE_LA_SONDE || origine?.nom === '*';
  };
  if (ts.isExportDeclaration(n)) {
    for (const l of contexte.liaisons()) {
      if (l.noeud !== n || l.typeSeul) continue;
      if (l.spec !== null && contexte.module(l.spec) === MODULE_DE_LA_SONDE
        && (l.importe?.nom === NOM_DE_LA_SONDE || l.importe?.nom === '*')) return l.exporte?.nom;
      const local = l.local?.position?.noeud;
      if (local && ts.isIdentifier(local) && contientLaSonde(local, sf.end)) return l.exporte?.nom;
    }
  } else if (ts.isExportAssignment(n) && !n.isExportEquals && contientLaSonde(n.expression)) {
    return 'default';
  } else if (ts.isVariableStatement(n) && n.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) {
    for (const d of n.declarationList.declarations)
      if (ts.isIdentifier(d.name) && d.initializer && contientLaSonde(d.initializer)) return d.name.text;
  }
  return null;
}

/** La sonde d'existence seule est réservée à `pid.mjs`. La garde suit sa liaison dans les appels, les
 *  rappels et les exports. Un paramètre injecté peut transiter vers le jugement avec naissance (#2603 #2586). */
export const VIE_SUR_PID_LU = Object.freeze({
  nom: 'VIE_SUR_PID_LU',
  indice: (texte) => texte.includes(NOM_DE_LA_SONDE) || /\bpid(?:\.mjs)?['"?#]/.test(texte),
  /** @param {ts.Node} n @param {ts.SourceFile} sf @param {import('./canonUnique.mjs').ContexteImports} contexte @returns {string | null} */
  reconnait: (n, sf, contexte) => {
    const reexport = reexportDeSonde(n, sf, contexte);
    if (reexport) return `sonde d’existence du pid réexportée sous \`${reexport}\` (\`estPidVivantDepuis\`)`;
    if (!ts.isCallExpression(n)) return null;
    const juge = origineDeSonde(n.expression, sf, contexte);
    const coupee = juge?.nom === NOM_DE_LA_SONDE ? n.expression : n.arguments.find((a) => {
      const origine = origineDeSonde(a, sf, contexte);
      return origine?.nom === NOM_DE_LA_SONDE && !origine.injectee;
    });
    return coupee ? `vie jugée sur un pid sans sa naissance : \`${coupee.getText(sf)}\` dans \`${englobanteDe(n)}\` (\`estPidVivantDepuis\`)` : null;
  },
});

/** Expression privée de ses parenthèses, casts et `satisfies`. @param {ts.Expression} e @returns {ts.Expression} */
function sansEnveloppe(e) {
  while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression(e) || ts.isTypeAssertion(e) || ts.isNonNullExpression(e)) e = e.expression;
  return e;
}

/** Les expressions que rend une fonction : son corps expression, ou les `return` de son corps (hors
 *  fonctions imbriquées). @param {ts.ArrowFunction | ts.FunctionExpression} f @returns {ts.Expression[]} */
function rendusDe(f) {
  if (!ts.isBlock(f.body)) return [f.body];
  const out = [];
  /** @param {ts.Node} x */
  const walk = (x) => {
    if (ts.isFunctionLikeDeclaration(x)) return;
    if (ts.isReturnStatement(x) && x.expression) out.push(x.expression);
    x.forEachChild(walk);
  };
  f.body.forEachChild(walk);
  return out;
}

/** La TABLE TOTALE construite en ligne : `Object.fromEntries(<liste>.map(<fonction>))` dont la
 *  fonction, au premier paramètre identifiant `p`, rend `[p, …]` — la table keyée par les éléments
 *  d'une liste, que construit `tableTotale` (`src/lib/tableTotale.ts`). */
export const CONSTRUCTION_DE_TABLE_TOTALE = Object.freeze({
  nom: 'CONSTRUCTION_DE_TABLE_TOTALE',
  indice: (texte) => texte.includes('fromEntries'),
  /** @param {ts.Node} n @returns {string | null} */
  reconnait: (n) => {
    const appel = appelDeMethode(n, 'fromEntries');
    if (!appel || !ts.isIdentifier(appel.recepteur) || appel.recepteur.text !== 'Object' || appel.args.length !== 1) return null;
    const carte = appelDeMethode(sansEnveloppe(appel.args[0]), 'map');
    const f = carte?.args[0];
    if (!f || !(ts.isArrowFunction(f) || ts.isFunctionExpression(f))) return null;
    const p = f.parameters[0]?.name;
    if (!p || !ts.isIdentifier(p)) return null;
    const keyee = rendusDe(f).some((r) => {
      const paire = sansEnveloppe(r);
      if (!ts.isArrayLiteralExpression(paire) || paire.elements.length !== 2) return false;
      const cle = sansEnveloppe(paire.elements[0]);
      return ts.isIdentifier(cle) && cle.text === p.text;
    });
    return keyee ? 'table totale construite en ligne (`tableTotale`)' : null;
  },
});

/** Le signe `+` écrit seul, en tête d'un gabarit qui le colle à une valeur (`` `+${n}` ``) ou en tête d'une
 *  concaténation (`'+' + n`).
 * @param {ts.Expression} e @returns {boolean} */
const estSignePlus = (e) => {
  const x = sansEnveloppe(e);
  if (ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.PlusToken) return estSignePlus(x.left);
  return ((ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x)) && x.text === '+') || (ts.isTemplateExpression(x) && x.head.text === '+');
};
const COMPARAISONS_D_ORDRE = new Set([ts.SyntaxKind.GreaterThanToken, ts.SyntaxKind.GreaterThanEqualsToken, ts.SyntaxKind.LessThanToken, ts.SyntaxKind.LessThanEqualsToken]);
const CONNECTEURS = new Set([ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken]);

/** La condition porte-t-elle une comparaison d'ordre, seule, niée (`!`) ou sous un `&&` ou un `||` ?
 * @param {ts.Expression} e @returns {boolean} */
const porteUneComparaisonDOrdre = (e) => {
  const x = sansEnveloppe(e);
  if (ts.isPrefixUnaryExpression(x) && x.operator === ts.SyntaxKind.ExclamationToken) return porteUneComparaisonDOrdre(x.operand);
  if (!ts.isBinaryExpression(x)) return false;
  const op = x.operatorToken.kind;
  return CONNECTEURS.has(op) ? porteUneComparaisonDOrdre(x.left) || porteUneComparaisonDOrdre(x.right) : COMPARAISONS_D_ORDRE.has(op);
};

/** Le SIGNE d'un nombre écrit à la main (#2940) : une conditionnelle dont la condition porte une comparaison d'ordre et
 *  dont une branche est le `+` seul, collé à la valeur ou concaténé à elle, l'écriture que porte `avecSigne`
 *  (`src/lib/avecSigne.ts`). */
export const ECRITURE_DU_SIGNE = Object.freeze({
  nom: 'ECRITURE_DU_SIGNE',
  indice: (texte) => /['"`]\+/.test(texte),
  /** @param {ts.Node} n @returns {string | null} */
  reconnait: (n) => {
    if (!ts.isConditionalExpression(n) || !porteUneComparaisonDOrdre(n.condition)) return null;
    return estSignePlus(n.whenTrue) || estSignePlus(n.whenFalse) ? 'signe d’un nombre écrit à la main (`avecSigne`)' : null;
  },
});

/** La propriété `nom` d'un objet littéral, écrite `nom: …` ou `nom` seul.
 * @param {ts.ObjectLiteralExpression} o @param {string} nom @returns {ts.ObjectLiteralElementLike | undefined} */
const proprieteDe = (o, nom) =>
  o.properties.find((p) => (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && keyName(p.name) === nom);

/**
 * Mécanique de la CONSTRUCTION d'un fragment d'adresse de prose (#1887), construction réservée à ses
 * constructeurs. Trois formes d'objet littéral :
 *  - un `kind` qui vaut l'une des `natures` ;
 *  - une propagation qui pose `sum` en ligne ;
 *  - une propagation qui pose un champ de `designation` (ou de `designationLiee`, dans un fichier qui
 *    importe un module des `constructeurs`), hors argument direct d'un des `constructeurs`
 *    (`estAppelDeclare`) : la recopie qui change ce qu'un fragment désigne garde un `sum` périmé.
 * La déclaration y joint son foyer.
 * @param {{ nom: string, natures: readonly string[], designation: readonly string[],
 *   designationLiee?: readonly string[], constructeurs: Readonly<Record<string, readonly string[]>> }} p
 * @returns {import('./canonUnique.mjs').Construction & { indice: (texte: string) => boolean }}
 */
export function constructionDeFragment({ nom, natures, designation, designationLiee = [], constructeurs }) {
  const lesNatures = new Set(natures);
  const motif = (mots) => mots.map(echapperRegex).join('|');
  const indice = new RegExp(`\\bsum\\b|['"](?:${motif(natures)})['"]|\\b(?:${motif([...designation, ...designationLiee])})\\b`);
  const modules = new Set(Object.keys(constructeurs));
  const lie = (contexte) => contexte.sites().some((site) => site.genre === 'import' && site.niveauModule
    && site.spec !== null && modules.has(contexte.module(site.spec) ?? ''));
  /** L'objet est-il l'argument direct d'un appel à l'un des `constructeurs` ?
   * @param {ts.Node} o @param {ts.SourceFile} sf
   * @param {import('./canonUnique.mjs').ContexteImports} contexte */
  const argumentDeConstructeur = (o, sf, contexte) => {
    let p = o.parent;
    while (p && (ts.isParenthesizedExpression(p) || ts.isAsExpression(p) || ts.isSatisfiesExpression(p))) p = p.parent;
    return !!p && ts.isCallExpression(p) && estAppelDeclare(p, sf, constructeurs, contexte) != null;
  };
  return {
    nom,
    indice: (texte) => indice.test(texte),
    reconnait: (n, sf, contexte) => {
      if (!ts.isObjectLiteralExpression(n)) return null;
      const kind = proprieteDe(n, 'kind');
      const nature = kind && ts.isPropertyAssignment(kind) ? sansEnveloppe(kind.initializer) : null;
      if (nature && ts.isStringLiteralLikeNode(nature) && lesNatures.has(nature.text)) {
        return `${nom} : fragment « ${nature.text} » littéral`;
      }
      if (!n.properties.some(ts.isSpreadAssignment)) return null;
      if (proprieteDe(n, 'sum')) return `${nom} : empreinte \`sum\` posée en ligne sur une recopie`;
      const lus = designationLiee.length && lie(contexte) ? [...designation, ...designationLiee] : designation;
      const poses = lus.filter((c) => proprieteDe(n, c));
      return poses.length && !argumentDeConstructeur(n, sf, contexte) ? `${nom} : recopie qui pose ${poses.join(', ')} hors constructeur` : null;
    },
  };
}

/** L'import de tête de `sf` qui lie le nom LOCAL `identifiant` : son spécificateur, non résolu, et le
 *  nom qu'il importe (`'default'`, `'*'`, ou le nom exporté).
 * @param {string} identifiant @param {ts.SourceFile} sf
 * @param {import('./canonUnique.mjs').ContexteImports} contexte @returns {{ spec: string, nom: string } | null} */
function liaisonDe(identifiant, sf, contexte) {
  exigerContexte(sf, contexte);
  const l = contexte.liaisonsDuNom(identifiant)[0];
  return l ? { spec: l.spec, nom: l.importe.nom } : null;
}

/** @param {ts.Identifier} occurrence @param {ts.SourceFile} sf
 * @param {import('./canonUnique.mjs').ContexteImports} contexte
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
 *  @param {ReturnType<import('./canonUnique.mjs').ContexteImports['checker']>} checker
 *  @param {NonNullable<ReturnType<typeof checker.getSymbolAtLocation>>} symbole */
function liaisonDuSymbole(candidats, checker, symbole, typesEffaces = false) {
  const l = candidats.find((l) => (!typesEffaces || !l.typeSeul)
    && checker.getSymbolAtLocation(l.local.position.noeud) === symbole);
  return l ? { spec: l.spec, nom: l.importe.nom } : null;
}

/** La liaison d'import d'un APPELÉ (`liaisonImportee`) : un identifiant, ou `x.f` sur un `x` dont
 *  l'import est l'un des `espaces` (`'*'`, `'default'`) — `nom` est alors le membre `f`.
 * @param {ts.Expression} e @param {ts.SourceFile} sf @param {readonly string[]} espaces
 * @param {import('./canonUnique.mjs').ContexteImports} contexte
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
 * @param {import('./canonUnique.mjs').ContexteImports} contexte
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
 * @param {import('./canonUnique.mjs').ContexteImports} contexte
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

/** Le NOM d'une substitution : accès de propriété (`x.c`, `x!.c`), identifiant (`c`), ou partie
 *  gauche d'un `??`. @param {ts.Expression} e @returns {string | null} */
function nomDe(e) {
  while (ts.isNonNullExpression(e) || ts.isParenthesizedExpression(e) || ts.isAsExpression(e)) e = e.expression;
  if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) return nomDe(e.left);
  if (ts.isPropertyAccessExpression(e)) return e.name.text;
  if (ts.isIdentifier(e)) return e.text;
  return null;
}

/**
 * Mécanique de la CLÉ D'UN SITE DE STOCK ÉCRITE EN LIGNE, construction réservée. Le prédicat APLATIT
 * chaque littéral de chaîne, gabarit sans substitution et gabarit (une substitution devient `⟨nom⟩`,
 * le nom du champ qui la nomme — `x.c`, `x!.c`, `c`, `c ?? …` —, sinon `⟨?⟩`), et chaque tableau
 * littéral suivi de `.join(<separateur>)` (éléments aplatis joints par le séparateur). Un texte aplati
 * est un site s'il contient :
 *  - une « clé à occurrence » : `separateur`, puis plus loin `separateur` suivi d'un entier ou de
 *    `⟨occurrence⟩`, lui-même suivi de la fin du texte ou de `separateurDeRemede` ;
 *  - un « champ puis occurrence » : `⟨champ⟩` `separateur` `⟨occurrence⟩` ;
 *  - une « clé de groupe » : les champs de `champsDeGroupe`, nommés, dans leur ordre, joints par
 *    `separateur` ;
 *  - une « clé tronquée » avant l'occurrence : `separateur`, puis plus loin `separateur` en fin de
 *    texte.
 * Hors de l'aplatissement, une « clé calculée suivie de son remède » : dans un gabarit, une
 * substitution qui appelle l'une des `fonctionsDeCle` (`estAppelDeclare`), suivie d'un morceau
 * littéral qui commence par `separateurDeRemede`. L'indice est le séparateur, ou, pour cette dernière
 * règle, le séparateur de remède avec le nom d'une fonction de clé (le nom exporté est écrit dans
 * l'import, même renommé).
 * @param {{ nom: string, champsDeGroupe: readonly string[], occurrence: string, separateur: string,
 *   separateurDeRemede: string, fonctionsDeCle: Readonly<Record<string, readonly string[]>> }} p
 * @returns {import('./canonUnique.mjs').Construction & { indice: (texte: string) => boolean }}
 */
export function cleEnLigne({ nom, champsDeGroupe, occurrence, separateur, separateurDeRemede, fonctionsDeCle }) {
  const ph = (n) => `⟨${n}⟩`;
  const S = echapperRegex(separateur);
  const champs = [...champsDeGroupe, occurrence];
  /** @type {[string, RegExp][]} */
  const regles = [
    ['clé à occurrence', new RegExp(`${S}[^]*?${S}(\\d+|${echapperRegex(ph(occurrence))})(?=$|${echapperRegex(separateurDeRemede)})`)],
    ['champ puis occurrence', new RegExp(`(${champs.map((c) => echapperRegex(ph(c))).join('|')})${S}${echapperRegex(ph(occurrence))}`)],
    ['clé de groupe', new RegExp(champsDeGroupe.map((c) => echapperRegex(ph(c))).join(S))],
    ['clé tronquée', new RegExp(`${S}[^]*?${S}$`)],
  ];
  const nomsDeCle = Object.values(fonctionsDeCle).flat();
  /** @param {ts.Node} n @returns {string | null} */
  const aplati = (n) => {
    if (ts.isTemplateExpression(n)) return n.head.text + n.templateSpans.map((s) => ph(nomDe(s.expression) ?? '?') + s.literal.text).join('');
    if (ts.isStringLiteralLikeNode(n)) {
      return n.parent && (ts.isImportDeclaration(n.parent) || ts.isExportDeclaration(n.parent)) ? null : n.text;
    }
    const jointure = appelDeMethode(n, 'join');
    if (!jointure || !ts.isArrayLiteralExpression(jointure.recepteur)) return null;
    const sep = jointure.args[0];
    if (!sep || !ts.isStringLiteralLikeNode(sep) || sep.text !== separateur) return null;
    return jointure.recepteur.elements.map((e) => (ts.isStringLiteralLikeNode(e) ? e.text : ph(nomDe(e) ?? '?'))).join(separateur);
  };
  return {
    nom,
    indice: (texte) => texte.includes(separateur) || (texte.includes(separateurDeRemede) && nomsDeCle.some((f) => texte.includes(f))),
    reconnait: (n, sf, contexte) => {
      if (ts.isTemplateExpression(n)) {
        for (const span of n.templateSpans) {
          if (span.literal.text.startsWith(separateurDeRemede) && ts.isCallExpression(span.expression) && estAppelDeclare(span.expression, sf, fonctionsDeCle, contexte)) {
            return `${nom} : clé calculée suivie de son remède`;
          }
        }
      }
      const texte = aplati(n);
      if (texte == null) return null;
      const lues = regles.filter(([, rx]) => rx.test(texte)).map(([regle]) => regle);
      return lues.length ? `${nom} : ${lues.join(', ')} ${JSON.stringify(texte)}` : null;
    },
  };
}

const ADRESSE_PAR_LIGNE = /^(?:file:\/\/)?[^:\r\n]+\.[\p{L}0-9]+:\d+$/u;
const NOMS_DU_FICHIER = new Set(['fichier', 'file', 'chemin', 'path', 'rel', 'url']);
const NOMS_DE_POSITION = new Set(['ligne', 'line', 'row']);
const NOMS_DE_RAISON = new Set(['raison', 'reason', 'justification']);
const NOM_DE_POLITIQUE = /exempt|except|allowlist|allowed_?sites|whitelist|ratchet|(?:^|_)admis|stock/i;
/** Les textes sans lesquels `EXEMPTION_PAR_LIGNE` ne reconnaît rien : un littéral `….ext:N`, un gabarit
 *  qui finit par `:${position}` ou `:${N}`, une clé de position à valeur numérique, un nom de champ de
 *  fichier, un champ de raison ou un nom de politique. */
const mots = (noms) => `\\b(?:${[...noms].join('|')})\\b`;
const ADRESSE_LITTERALE = /\.[\p{L}0-9]+:\d+['"`]/u;
const ADRESSE_GABARIT = new RegExp(`:\\$\\{[^\`]*?${mots(NOMS_DE_POSITION)}[^\`]*?\\}\`|:\\$\\{[^\`}]*?\\d[^\`}]*\\}\``);
const POSITION_NUMERIQUE = new RegExp(`${mots(NOMS_DE_POSITION)}['"\\]]?\\s*:[\\s(]*(?:<[^>]*>[\\s(]*)*\\d`);
const MOT_DU_FICHIER = new RegExp(mots(NOMS_DU_FICHIER));
const CONTEXTE_D_EXEMPTION = new RegExp(`${mots(NOMS_DE_RAISON)}|${NOM_DE_POLITIQUE.source}`, 'i');

/** @param {ts.Node} n */
function estDansUnePolitiqueDeSites(n) {
  for (let p = n.parent; p && !ts.isFunctionLikeDeclaration(p); p = p.parent) {
    if (ts.isVariableDeclaration(p)) return ts.isIdentifier(p.name) && NOM_DE_POLITIQUE.test(p.name.text);
    if (ts.isPropertyAssignment(p) && NOM_DE_POLITIQUE.test(keyName(p.name) ?? '')) return true;
  }
  return false;
}

/** @param {ts.Expression} n */
function adresseParLigne(n) {
  const e = sansEnveloppe(n);
  if (ts.isStringLiteralLikeNode(e)) return ADRESSE_PAR_LIGNE.test(e.text);
  if (!ts.isTemplateExpression(e)) return false;
  const dernier = e.templateSpans[e.templateSpans.length - 1];
  const prefixe = e.templateSpans.length === 1 ? e.head.text : e.templateSpans[e.templateSpans.length - 2].literal.text;
  if (!dernier || dernier.literal.text !== '' || !prefixe.endsWith(':')) return false;
  if (!NOMS_DE_POSITION.has(nomDe(dernier.expression) ?? '') && !ts.isNumericLiteral(sansEnveloppe(dernier.expression))) return false;
  const avant = e.templateSpans[e.templateSpans.length - 2]?.expression;
  return ADRESSE_PAR_LIGNE.test(prefixe + '1') || (avant !== undefined && NOMS_DU_FICHIER.has(nomDe(avant) ?? ''));
}

/** Clé de site dans un dictionnaire, une liste d'exemptions ou un littéral d'entrées de Map.
 * @param {ts.Node} n @returns {ts.Node | undefined} */
function cleNumeriqueDeclaree(n) {
  if (ts.isPropertyAssignment(n) && (ADRESSE_PAR_LIGNE.test(keyName(n.name) ?? '')
    || (ts.isComputedPropertyName(n.name) && estDansUnePolitiqueDeSites(n) && adresseParLigne(n.name.expression)))) return n.name;
  if (ts.isArrayLiteralExpression(n) && estDansUnePolitiqueDeSites(n)) return n.elements.find(adresseParLigne);
  if (!ts.isNewExpression(n) || nomDe(n.expression) !== 'Map' || !n.arguments?.[0]) return undefined;
  const entrees = sansEnveloppe(n.arguments[0]);
  if (!ts.isArrayLiteralExpression(entrees)) return undefined;
  for (const entree of entrees.elements) {
    const paire = sansEnveloppe(entree);
    if (ts.isArrayLiteralExpression(paire) && paire.elements[0] && adresseParLigne(paire.elements[0])) return paire.elements[0];
  }
}

/** Un attendu littéral d'assertion, à travers ses conteneurs. L'appel au code testé coupe la montée.
 * @param {ts.Node} n */
function estAttenduLitteral(n) {
  for (let enfant = n, p = n.parent; p; enfant = p, p = p.parent) {
    if (ts.isCallExpression(p)) {
      const appel = p.expression;
      const nom = nomDe(appel);
      if (nom === 'deepEqual' || nom === 'deepStrictEqual' || nom === 'assertDeepEqual') return p.arguments[1] === enfant;
      if (!ts.isPropertyAccessExpression(appel) || (nom !== 'toEqual' && nom !== 'toStrictEqual')) return false;
      const recepteur = appel.expression;
      const expect = ts.isPropertyAccessExpression(recepteur) && recepteur.name.text === 'not' ? recepteur.expression : recepteur;
      return ts.isCallExpression(expect) && nomDe(expect.expression) === 'expect' && p.arguments[0] === enfant;
    }
    if (!ts.isArrayLiteralExpression(p) && !ts.isObjectLiteralExpression(p) && !ts.isPropertyAssignment(p)
      && !ts.isParenthesizedExpression(p) && !ts.isAsExpression(p) && !ts.isSatisfiesExpression(p)
      && !(ts.isNewExpression(p) && (nomDe(p.expression) === 'Map' || nomDe(p.expression) === 'Set'))) return false;
  }
  return false;
}

/**
 * Une exemption ou une couture ne se déclare pas par position : la clé d'un dictionnaire, l'entrée
 * d'une collection de politique, ou un objet porteur de fichier et de raison fait foi. La position
 * reste libre dans une sortie diagnostique ou l'attendu littéral d'une assertion de test.
 * Le prédicat ne remonte pas le flot d'une valeur calculée avant son inscription dans la table.
 */
export const EXEMPTION_PAR_LIGNE = Object.freeze({
  nom: 'exemption par numéro de ligne',
  indice: (texte) => ADRESSE_LITTERALE.test(texte)
    || (ADRESSE_GABARIT.test(texte) && (CONTEXTE_D_EXEMPTION.test(texte) || /\bMap\b/.test(texte)))
    || (POSITION_NUMERIQUE.test(texte) && MOT_DU_FICHIER.test(texte) && CONTEXTE_D_EXEMPTION.test(texte)),
  /** @param {ts.Node} n @param {ts.SourceFile} sf */
  reconnait: (n, sf) => {
    const cle = cleNumeriqueDeclaree(n);
    if (cle && !estAttenduLitteral(n)) return `clé de site \`${cle.getText(sf)}\` : employer une ancre de contenu ou de déclaration`;
    if (!ts.isObjectLiteralExpression(n) || estAttenduLitteral(n)) return null;
    const champs = new Map(n.properties.flatMap((p) => ts.isPropertyAssignment(p) ? [[keyName(p.name), p.initializer]] : []));
    if (![...champs.keys()].some((k) => NOMS_DE_RAISON.has(k)) && !estDansUnePolitiqueDeSites(n)) return null;
    const site = champs.get('site');
    if (site && adresseParLigne(site)) return `clé de site \`${site.getText(sf)}\` : employer une ancre de contenu ou de déclaration`;
    if (![...champs.keys()].some((k) => NOMS_DU_FICHIER.has(k))) return null;
    const position = [...champs].find(([k, v]) => NOMS_DE_POSITION.has(k) && ts.isNumericLiteral(sansEnveloppe(v)));
    return position ? `champ \`${position[0]}\` numérique dans une exemption : employer une ancre de contenu ou de déclaration` : null;
  },
});

const NOMS_D_ANCRE = new Set(['ancre', 'anchor', 'motif', 'pattern']);
/** L'accès `.nom` ou `['nom']` à l'un des `noms` : le texte que lit `porteurDuChamp`. @param {Iterable<string>} noms */
const accesAuChamp = (noms) => new RegExp(`\\.\\s*${mots(noms)}|\\[\\s*['"\`]${mots(noms)}['"\`]\\s*\\]`);
const ACCES_A_L_ANCRE = accesAuChamp(NOMS_D_ANCRE);
const ACCES_AU_FICHIER = accesAuChamp(NOMS_DU_FICHIER);

/** Porteur d'un champ d'entrée, à travers une éventuelle projection unaire.
 * @param {ts.Expression} e @param {ReadonlySet<string>} noms @param {ts.SourceFile} sf */
function porteurDuChamp(e, noms, sf) {
  const x = sansEnveloppe(e);
  if (ts.isCallExpression(x) && x.arguments.length === 1) return porteurDuChamp(x.arguments[0], noms, sf);
  if (ts.isPropertyAccessExpression(x) && noms.has(x.name.text)) return x.expression.getText(sf);
  if (ts.isElementAccessExpression(x) && ts.isStringLiteralLikeNode(x.argumentExpression) && noms.has(x.argumentExpression.text))
    return x.expression.getText(sf);
  return null;
}

/**
 * Recopie d'un comparateur d'exemption : la même entrée porte le fichier comparé et le motif testé.
 * Le prédicat suit les deux termes d'une conjonction et leurs projections unaires sur place.
 */
export const COMPARATEUR_D_ANCRE_EN_LIGNE = Object.freeze({
  nom: 'comparateur d’ancre recopié',
  indice: (texte) => texte.includes('&&') && texte.includes('==') && ACCES_A_L_ANCRE.test(texte) && ACCES_AU_FICHIER.test(texte),
  /** @param {ts.Node} n @param {ts.SourceFile} sf */
  reconnait: (n, sf) => {
    const et = ts.SyntaxKind.AmpersandAmpersandToken;
    if (!ts.isBinaryExpression(n) || n.operatorToken.kind !== et || maillonDeChaine(n, et)) return null;
    const termes = operandesOu(n, et);
    const egalites = termes.filter((t) => ts.isBinaryExpression(t) && EGALITES_SEULES.includes(t.operatorToken.kind));
    const porteurs = new Set(egalites.flatMap((t) => [t.left, t.right])
      .map((e) => porteurDuChamp(e, NOMS_DU_FICHIER, sf)).filter((p) => p !== null));
    if (!porteurs.size) return null;
    const appartient = (e) => porteurs.has(porteurDuChamp(e, NOMS_D_ANCRE, sf));
    const ancre = termes.some((t) => {
      const test = appelDeMethode(t, 'test');
      if (test && appartient(test.recepteur)) return true;
      const inclusion = appelDeMethode(t, 'includes');
      return inclusion?.args[0] && appartient(inclusion.args[0]);
    }) || egalites.some((t) => appartient(t.left) || appartient(t.right));
    return ancre ? 'fichier et ancre comparés en ligne : employer la primitive de stock' : null;
  },
});

/** La chaîne des déclarations NOMMÉES qui englobent `n` (fonction, méthode, variable liée à une
 *  fonction), de la plus externe à la plus interne, jointe par ` › ` ; `(module)` au niveau du fichier.
 *  @param {ts.Node} n @returns {string} */
export function englobanteDe(n) {
  const noms = [];
  for (let p = n.parent; p; p = p.parent) {
    if ((ts.isFunctionDeclaration(p) || ts.isMethodDeclaration(p)) && p.name) noms.unshift(p.name.getText());
    else if (ts.isVariableDeclaration(p) && ts.isIdentifier(p.name) && p.initializer && (ts.isArrowFunction(sansEnveloppe(p.initializer)) || ts.isFunctionExpression(sansEnveloppe(p.initializer))))
      noms.unshift(p.name.text);
  }
  return noms.length ? noms.join(' › ') : '(module)';
}

/**
 * L'APPEL RÉSERVÉ d'une fonction déclarée, construction réservée : hors du foyer que la déclaration
 * y joint, tout appel à l'une des `fonctions` (`estAppelDeclare`).
 * Angle mort : la fonction passée en valeur (`xs.map(f)`) ou liée à un autre nom avant l'appel, et
 * l'appel à travers un RÉEXPORT (`export { f } from '<foyer>'` dans un autre module, appelé depuis
 * un troisième) — `estAppelDeclare` ne lit que les modules clés de `fonctions`.
 * @param {{ nom: string, fonctions: Readonly<Record<string, readonly string[]>> }} p
 * @returns {import('./canonUnique.mjs').Construction & { indice: (texte: string) => boolean }}
 */
export function appelReserve({ nom, fonctions }) {
  const noms = Object.values(fonctions).flat();
  return {
    nom,
    indice: (texte) => noms.some((f) => texte.includes(f)),
    reconnait: (n, sf, contexte) => {
      if (!ts.isCallExpression(n)) return null;
      const appele = estAppelDeclare(n, sf, fonctions, contexte);
      if (!appele) return null;
      return `${nom} : \`${appele}\` appelé dans \`${englobanteDe(n)}\``;
    },
  };
}

/**
 * La LECTURE BRUTE d'une collection dont une VUE est le canon (#1988) : hors de son foyer, le code lit
 * la vue, jamais la collection. Formes reconnues :
 *  - une LIAISON à l'un des exports `liaisons` (`{ module, exporte }`, module relatif à la racine) :
 *    import nommé (renommé ou non, `import type` compris), `ns.<exporte>` sur un `import * as ns`,
 *    réexportation `export { <exporte> } from` ;
 *  - l'IMPORT d'un fichier dont le nom est `json` ;
 *  - un APPEL à l'une des `fonctions` du `seam` (`estAppelDeclare`) dont le premier argument est le
 *    littéral `dataset`, ou n'est pas un littéral de chaîne.
 * HORS DE PORTÉE : l'accès calculé (`ns['<exporte>']`), la
 * déstructuration d'un espace de noms, `import()` dynamique, `export * from`.
 * @param {{ nom: string, liaisons: readonly { module: string, exporte: string }[], json: string,
 *   seam: { module: string, fonctions: readonly string[] }, dataset: string }} p
 * @returns {import('./canonUnique.mjs').Construction & { indice: (texte: string) => boolean }}
 */
export function lectureBruteDeCollection({ nom, liaisons, json, seam, dataset }) {
  const exportes = new Set(liaisons.map((l) => l.exporte));
  const lie = (module, exporte) => liaisons.some((l) => l.module === module && l.exporte === exporte);
  const fonctions = { [seam.module]: seam.fonctions };
  return {
    nom,
    indice: (texte) => [...exportes, json, ...seam.fonctions].some((m) => texte.includes(m)),
    reconnait: (n, sf, contexte) => {
      const sites = contexte.sites();
      if (sites.some((s) => s.noeud === n && s.genre === 'import' && s.spec?.split('/').pop() === json))
        return `import de \`${json}\``;
      if (ts.isImportSpecifier(n)) {
        const l = contexte.liaisons().find((l) => l.genre === 'import' && l.forme === 'nommee'
          && l.niveauModule && l.local.position.noeud.parent === n);
        const module = l && contexte.module(l.spec);
        return module && lie(module, l.importe.nom) ? `\`${l.importe.nom}\` importé de \`${module}\`` : null;
      }
      if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && exportes.has(n.name.text)) {
        const o = liaisonImportee(n.expression, sf, contexte);
        const module = o && contexte.module(o.spec);
        return o?.nom === '*' && module && lie(module, n.name.text) ? `\`${n.expression.text}.${n.name.text}\` sur l'espace de noms de \`${module}\`` : null;
      }
      if (ts.isExportSpecifier(n)) {
        const l = contexte.liaisons().find((l) => l.genre === 'export' && l.forme === 'nommee'
          && l.spec !== null && l.exporte.position.noeud.parent === n);
        const module = l && contexte.module(l.spec);
        const exporte = l?.importe.nom;
        return module && lie(module, exporte) ? `\`${exporte}\` réexporté de \`${module}\`` : null;
      }
      if (!ts.isCallExpression(n)) return null;
      const appele = estAppelDeclare(n, sf, fonctions, contexte);
      if (!appele) return null;
      const arg = n.arguments[0] && sansEnveloppe(n.arguments[0]);
      const litteral = arg && ts.isStringLiteralLikeNode(arg);
      if (litteral && arg.text !== dataset) return null;
      const englobante = englobanteDe(n);
      return litteral ? `\`${appele}('${dataset}')\` dans \`${englobante}\`` : `\`${appele}\` à argument non littéral dans \`${englobante}\``;
    },
  };
}

/** Méthodes de chaîne qui COMPARENT leur récepteur à leur premier argument. */
const METHODES_DE_COMPARAISON = new Set(['includes', 'startsWith', 'endsWith', 'indexOf']);

/**
 * Mécanique de la COMPARAISON EN LIGNE du rendu d'une fonction déclarée, construction réservée : une
 * égalité (`===`, `!==`, `==`, `!=`) dont un opérande, ou un appel `.includes`/`.startsWith`/
 * `.endsWith`/`.indexOf` dont le récepteur ou le premier argument, est un appel à l'une des `fonctions`
 * (`estAppelDeclare` : liaison importée de son module déclaré, parenthèses et casts traversés). La
 * déclaration y joint le foyer où la comparaison est définie.
 * Angle mort : le rendu lié à un nom avant la comparaison (`const a = f(x); a === b`), et tout rendu
 * reçu par une liaison locale ou un paramètre — la reconnaissance ne suit aucun flot.
 * @param {{ nom: string, fonctions: Readonly<Record<string, readonly string[]>> }} p
 * @returns {import('./canonUnique.mjs').Construction & { indice: (texte: string) => boolean }}
 */
export function comparaisonDAppel({ nom, fonctions }) {
  const noms = Object.values(fonctions).flat();
  /** @param {ts.Expression | undefined} e @param {ts.SourceFile} sf
   * @param {import('./canonUnique.mjs').ContexteImports} contexte @returns {string | null} */
  const appele = (e, sf, contexte) => {
    const x = e && sansEnveloppe(e);
    return x && ts.isCallExpression(x) ? estAppelDeclare(x, sf, fonctions, contexte) : null;
  };
  return {
    nom,
    indice: (texte) => noms.some((f) => texte.includes(f)),
    reconnait: (n, sf, contexte) => {
      if (ts.isBinaryExpression(n) && EGALITES.has(n.operatorToken.kind)) {
        const f = appele(n.left, sf, contexte) ?? appele(n.right, sf, contexte);
        return f ? `${nom} : \`${f}(…)\` comparé par \`${n.operatorToken.getText(sf)}\`` : null;
      }
      if (!ts.isCallExpression(n) || !ts.isPropertyAccessExpression(n.expression)) return null;
      const methode = n.expression.name.text;
      if (!METHODES_DE_COMPARAISON.has(methode)) return null;
      const f = appele(n.expression.expression, sf, contexte) ?? appele(n.arguments[0], sf, contexte);
      return f ? `${nom} : \`${f}(…)\` comparé par \`.${methode}\`` : null;
    },
  };
}

/**
 * LE scan des constructions réservées d'un fichier. Retient les déclarations qui s'y appliquent
 * (`sAppliqueA` : hors de leur foyer, dans leur domaine) et dont l'indice, s'il existe, est vrai sur
 * son texte ; sans aucune, rend `[]` sans parser. Sinon parse le fichier (`ast`), parcourt ses nœuds
 * UNE fois et interroge sur chacun le prédicat de chaque construction retenue : une trouvaille par
 * ligne et par construction, la première du parcours. Les nœuds JSDoc ne sont lus que par les
 * constructions qui les demandent (`avecJSDoc`).
 * @param {Pick<import('./sourceCorpus.mjs').CorpusFile, 'rel' | 'text'>} fichier
 * @param {readonly import('./canonUnique.mjs').ConstructionGardee[]} constructions
 * @returns {{ line: number, construction: string, detail: string }[]}
 */
export function scanConstructionsReservees(fichier, constructions, sourceFile, checker) {
  const retenues = constructions.filter((c) => sAppliqueA(fichier, c) && (!c.indice || c.indice(fichier.text)));
  if (!retenues.length) return [];
  const retenuesDansJSDoc = retenues.filter((c) => c.avecJSDoc);
  return avecAnalyse(fichier, sourceFile, checker, (sf, checker) => {
    const contexte = contexteImports(sf, checker);
    /** @type {{ line: number, construction: string, detail: string }[]} */
    const trouvailles = [];
    const vues = new Set();
    /** @param {ts.Node} n */
    const walk = (n) => {
      const actives = ts.isJSDocNodeKind(n.kind) || (n.flags & ts.NodeFlags.JSDoc) ? retenuesDansJSDoc : retenues;
      if (!actives.length) return;
      for (const c of actives) {
        const detail = c.reconnait(n, sf, contexte);
        if (detail == null) continue;
        const line = lineOf(sf, n);
        const cle = `${line}|${c.nom}`;
        if (vues.has(cle)) continue;
        vues.add(cle);
        trouvailles.push({ line, construction: c.nom, detail });
      }
      n.forEachChild(walk);
    };
    walk(sf);
    return trouvailles;
  });
}

/**
 * Les constructions réservées d'un CORPUS : les trouvailles de `scanConstructionsReservees` de chaque
 * fichier, dans l'ordre du corpus puis du scan, chacune portant en tête le `rel` de son fichier.
 * @param {readonly Pick<import('./sourceCorpus.mjs').CorpusFile, 'rel' | 'text'>[]} corpus
 * @param {Parameters<typeof scanConstructionsReservees>[1]} constructions
 * @returns {readonly { rel: string, line: number, construction: string, detail: string }[]}
 */
export function constructionsReserveesDuCorpus(corpus, constructions) {
  const candidats = corpus.filter(fichier => constructions.some(c => sAppliqueA(fichier, c) && (!c.indice || c.indice(fichier.text))));
  const resultats = [];
  for (const { fichier, sourceFile, checker } of analyserCorpus(candidats))
    resultats.push(...scanConstructionsReservees(fichier, constructions, sourceFile, checker).map(t => ({ rel: fichier.rel, ...t })));
  return resultats;
}
