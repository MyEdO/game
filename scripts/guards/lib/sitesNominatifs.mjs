/** Où un module nomme un fichier : les entrées nominatives d'un porteur de stock. */
import { createHash } from 'node:crypto'
import { estSuiteVitest, SUFFIXE_SUITE } from './fichierVitest.mjs'
import { parUnitesDeCode } from './lister.mjs'
import { analyserCorpus, ast, typescript } from './dialecte.mjs'
import { contexteImports, estAppelDeclare } from './liaisonsDuProgramme.mjs'

/** Fichiers susceptibles de porter un stock nominatif. Une BASELINE de COMPTE
 *  (`scripts/raw/*-baseline.json`, `scripts/guards/*.json`) n'y entre que pour ses CLÉS — limite
 *  écrite en tête de ce module ; les deux motifs restent, une baseline de compte pouvant renaître. */
const PORTEURS = [
  // Les SUITES des deux racines : une racine COMPOSÉE avec le suffixe de suite du prédicat partagé
  // (`fichierVitest.mjs`). Un BANC en est absent à dessein : son index FIGÉ est le témoin qu'il
  // compare au vivant, pas un stock nominatif à migrer.
  new RegExp(String.raw`^src\/.+` + SUFFIXE_SUITE + '$'),
  /^scripts\/guards\/lib\/.+\.mjs$/,
  new RegExp(String.raw`^scripts\/.+` + SUFFIXE_SUITE + '$'),
  /^scripts\/hooks\/[^/]+\.json$/,
  /^scripts\/raw\/[^/]+-stock\.json$/,
  /^scripts\/raw\/[^/]+-baseline\.json$/,
  /^scripts\/guards\/[^/]+\.json$/,
  /^scripts\/guards\/lib\/[^/]+\.json$/,
];

/** Chemin de dépôt : une racine suivie, puis tout sauf des espaces. */
const CHEMIN = String.raw`(?:src|scripts|docs|projets)\/[^'"\`\s]+`;
/** Chemin d'un CHAPITRE EXTRAIT : la racine `Source/` puis un `.md` dont le nom porte des ESPACES
 *  (`"Source/Warhammer v4 - Livre de base version corrigee/08 - Statut.md"`). Racine des
 *  stocks dont chaque entrée nomme un chapitre extrait (les deux stocks des ancres sans contenu,
 *  #1727 T2) : les dossiers de `Source/` et les fichiers-chapitre portent des espaces par
 *  nature, et `CHEMIN`/`NOM_NU` les excluent tous deux — sans cette racine, ces stocks resteraient hors
 *  de vue des deux portes. BORNES : la chaîne COMMENCE par `Source/` et FINIT par `.md`, ESPACES et
 *  APOSTROPHE ASCII admis au milieu (sept répertoires de `Source/` en portent une : « Les archives
 *  de l'Empire volume 1 », « Aldorf la Couronne de l'Empire », « 1.0 L'ennemi dans l'Ombre
 *  Compagnon »…) ; aucune quote DOUBLE ni backtick au milieu. Une prose citée à espaces sans
 *  extension, ou un `Source/` sans `.md`, n'en est pas une.
 *  SUR-COMPTAGE DIT : une phrase entière qui commencerait par `Source/` et s'achèverait sur un `.md`
 *  compte pour une entrée — la porte majore, elle n'aveugle pas (même sens que les autres écarts
 *  listés en tête). */
const CHEMIN_SOURCE = String.raw`Source\/[^"\`]+\.md`;
/** Le même chapitre là où une quote SIMPLE peut le FERMER — dans `JETON`, qui lit le TEXTE SOURCE
 *  d'un littéral. Y admettre l'apostrophe ferait franchir la quote fermante à la classe de
 *  caractères (`log('Source/x', 'y.md')` deviendrait un jeton) : la borne reste ici l'apostrophe
 *  exclue, et le chapitre à apostrophe se lit par la branche à quote DOUBLE ou backtick de `JETON`,
 *  la seule graphie qu'un stock JSON emploie. */
const CHEMIN_SOURCE_SIMPLE = String.raw`Source\/[^'"\`]+\.md`;
/** Nom de fichier NU, extension de code ou de donnée : la clé `'criticals.json'` du registre
 *  `AUTO_RESOLUS` (src/noyau/flowtest-derived-stake.hors-store.test.ts) est une entrée de stock au même titre
 *  qu'un chemin — l'exiger complet laisserait passer le cas FONDATEUR de cette porte. */
const NOM_NU = String.raw`[\w.-]+\.(?:ts|tsx|mjs|mts|json|md|css)`;
/** Le suffixe toléré DANS la chaîne d'un jeton : `:ligne`/`:symbole`, et balise commentée
 *  (`'src/noyau/X.test.ts // div'`). */
const SUFFIXE_JETON = String.raw`(?::[\w.|:-]+)?(?:\s+\/\/\s*[^'"\`]*)?`;
/** Un jeton d'entrée entre quotes, DEUX branches — la quote fermante décide de ce que le chemin
 *  peut porter : toute quote admet un chemin sans espace ni apostrophe ; la quote DOUBLE et le
 *  backtick admettent en plus un chapitre de `Source/` à apostrophe. Sans espace dans le chemin —
 *  hors `CHEMIN_SOURCE`, seule racine à espaces : une PROSE qui cite un chemin au milieu d'une
 *  phrase entre quotes n'est pas une entrée. */
const JETON = String.raw`(?:['"\`](?:${CHEMIN}|${NOM_NU}|${CHEMIN_SOURCE_SIMPLE})${SUFFIXE_JETON}['"\`]|["\`]${CHEMIN_SOURCE}${SUFFIXE_JETON}["\`])`;
/** Le MÊME jeton, sur le TEXTE d'un littéral de chaîne déjà déquoté par l'AST. */
const NOMME = new RegExp(String.raw`^(?:${CHEMIN}|${NOM_NU}|${CHEMIN_SOURCE})${SUFFIXE_JETON}$`);

/** Le même jeton, resserré sur ce qui nomme un FICHIER : un chemin qui porte une EXTENSION (suivie
 *  au besoin de `:ligne`/`:symbole`), ou un nom de fichier nu. `'src/noyau'`, `'src/noyau/monde'`,
 *  `'scripts/migrations'` n'en sont pas : ce sont des RACINES de scan. Ce motif ne sert QU'À décider
 *  si un littéral en position d'ARGUMENT reste un porteur — partout ailleurs, `NOMME` fait foi. */
const CHEMIN_FICHIER = String.raw`(?:src|scripts|docs|projets)\/[^'"\`\s]*\.(?:ts|tsx|mjs|mts|json|md|css)`;
const NOMME_FICHIER = new RegExp(String.raw`^(?:${CHEMIN_FICHIER}|${NOM_NU}|${CHEMIN_SOURCE})${SUFFIXE_JETON}$`);

/**
 * Une ENTRÉE littérale de stock, DEUX formes — la ligne entière fait foi dans les deux cas :
 *   · le jeton OUVRE la ligne : élément de liste/Set (`'src/x.test.ts',`), propriété d'objet
 *     (`'criticals.json': 'raison',`), ou tuple dont il est la clé (`['src/x.ts', { n: 32, … }],`) ;
 *   · le jeton FERME un tuple crocheté (`['CritEscalation', 'onRepeat', 'src/x.ts:ligne'],`) —
 *     forme réelle des stocks de sites de ce dépôt, que la première ne voit pas.
 */
const ENTREE_EN_TETE = new RegExp(String.raw`^\s*\[?\s*${JETON}\s*(?:[,:][^\n]*)?$`);
const ENTREE_EN_QUEUE = new RegExp(String.raw`^\s*\[[^\n]*${JETON}\s*\][,;]?\s*(?:\/\/[^\n]*)?$`);

/** Le premier fichier qu'une ligne d'entrée NOMME, entre quotes, sans son suffixe `:ligne`/`:symbole`. */
const FICHIER_NOMME = new RegExp(String.raw`['"\`]((?:${CHEMIN}|${NOM_NU}|${CHEMIN_SOURCE})(?=${SUFFIXE_JETON}['"\`]))`);

/** Un chemin NOMMÉ ramené à son identité : sans suffixe `:ligne`/`:symbole`, extension comprise (#2223). */
export const cheminNormalise = (chemin) => chemin.replace(/:[\w.|:-]+$/, '');

/** L'extension finale d'un chemin (`.ts`, `.json`…), celle qui distingue `p` de `p.<ext>`. */
export const EXTENSION = /\.[^./]+$/;

/**
 * La CLÉ d'une entrée (#1806 D5″), SEULE fonction d'identité de la porte — voie image comme repli de
 * ligne : le fichier qu'elle nomme, normalisé (`cheminNormalise`), ou son texte entier quand aucun
 * littéral n'en nomme un. Une propriété de dictionnaire n'est l'identité que si son nom nomme lui-même
 * un fichier : c'est alors le premier littéral de la ligne.
 * @param {string} texte la ligne NOMMANTE de l'entrée @returns {string}
 */
export function fichierNommePar(texte) {
  const m = FICHIER_NOMME.exec(texte);
  return m ? cheminNormalise(m[1]) : texte;
}

/** Le fichier peut-il porter un stock ? */
export function estPorteurDeStock(chemin) {
  const rel = String(chemin ?? '').replace(/\\/g, '/');
  return PORTEURS.some((re) => re.test(rel));
}

/** La ligne (sans son marqueur de diff) est-elle une entrée littérale de stock ? REPLI de la porte :
 *  il ne se joue que sur un fichier dont l'IMAGE ne se lit pas, et juge la ligne pour elle seule. */
export function estEntreeNominative(ligne) {
  const l = String(ligne ?? '');
  return ENTREE_EN_TETE.test(l) || ENTREE_EN_QUEUE.test(l);
}

// ── Ce que porte une IMAGE de fichier, décidé par l'AST ──────────────────────────────────────────

/** Un arbre analysé, son compilateur et son texte. */
const imageDe = (sf) => ({ ts: typescript(), sf, texte: sf.text });

/**
 * Lignes (1-based) qui ne vivent PAS au niveau du module. Est LOCAL ce qui vit dans une fonction
 * passée en ARGUMENT d'un appel — le corps d'un `test(…)`, d'un `it(…)`, d'un `describe(…)`, d'un
 * `map(…)` : ce qu'on y écrit meurt avec l'appel. Est de MODULE tout le reste, y compris ce qu'une
 * simple enveloppe pourrait sembler cacher : une IIFE (`export const STOCK = (() => [ … ])()`), une
 * fonction ou une flèche DÉCLARÉE puis exportée (`export function stock() { return [ … ] }`).
 * Marquer toute FunctionLike rendait la règle contournable par trois enveloppes d'une ligne (mesuré
 * 2026-09-04) : un stock reste un stock, quelle que soit la façade qui le sert.
 */
function lignesLocales({ ts, sf, texte }) {
  const locales = new Set();
  const marquer = (node) => {
    const debut = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line;
    const fin = sf.getLineAndCharacterOfPosition(Math.min(node.end, texte.length)).line;
    for (let l = debut; l <= fin; l++) locales.add(l + 1);
  };
  const visiter = (node) => {
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      visiter(node.expression);
      for (const arg of node.arguments ?? []) {
        // Une fonction imbriquée est déjà couverte par l'englobante : la descente s'arrête là.
        if (ts.isFunctionLikeDeclaration(arg)) marquer(arg);
        else visiter(arg);
      }
      return;
    }
    node.forEachChild(visiter);
  };
  sf.forEachChild(visiter);
  return locales;
}

/**
 * Prédicat « cette ligne (1-based) de `source` est en PORTÉE DE MODULE », ou `null` si le dialecte
 * n'a pas d'AST ici. La portée se lit sur la STRUCTURE, jamais sur l'indentation.
 */
export function porteeDeModule(source, chemin) {
  const sf = ast({ rel: String(chemin), text: String(source ?? '') }, { inconnu: 'refus' });
  if (!sf) return null;
  const locales = lignesLocales(imageDe(sf));
  return (ligne) => !locales.has(ligne);
}

/** Le littéral de chaîne du sous-arbre qui NOMME un fichier, ou `null`. Le NOM d'une propriété en
 *  fait partie : c'est elle que porte le registre `AUTO_RESOLUS` (`'criticals.json': …`). Rendre le
 *  NŒUD, et pas un booléen, donne à l'appelant la LIGNE où le fichier est nommé — celle qu'une
 *  entrée multiligne doit citer en exemple. */
function noeudQuiNomme(ts, node, motif = NOMME, ignorer = () => false) {
  let trouve = null;
  const visiter = (n) => {
    if (trouve || ignorer(n)) return;
    if (ts.isPropertyAssignment(n) && nomDePropriete(ts, n) === 'foyer') return;
    if (estCleDeLecture(ts, n)) return;
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      if (motif.test(n.text)) trouve = n;
      return;
    }
    // Gabarit à SUBSTITUTION (`` `src/${n}.test.ts` ``) : sa tête suffit à le nommer. La ligne, elle,
    // est bien vue par le REPLI — ne juger que les littéraux nus rendait l'image AVEUGLE là où la
    // lecture de secours voyait (mesuré : 2 entrées comptées par le repli, 0 par l'image).
    if (ts.isTemplateExpression(n)) {
      if (motif.test(n.head.text) || motif.test(texteDeGabarit(ts, n))) trouve = n;
      return;
    }
    n.forEachChild(visiter);
  };
  visiter(node);
  return trouve;
}

/** La clé d'un ACCÈS indexé (`base['species.json']`) LIT un document par son nom : elle ne déclare
 *  aucune entrée, où que l'accès soit écrit. #5144 */
function estCleDeLecture(ts, node) {
  return !!node.parent && ts.isElementAccessExpression(node.parent) && node.parent.argumentExpression === node;
}

/** Le sous-arbre nomme-t-il un fichier ? */
function nommeUnFichier(ts, node, motif = NOMME) {
  return noeudQuiNomme(ts, node, motif) !== null;
}

/** Le texte d'un gabarit, ses substitutions ÔTÉES (`` `src/${n}.test.ts` `` → `src/.test.ts`) : ce
 *  qui reste est ce que l'auteur a écrit en dur, et c'est là que vit le chemin. */
function texteDeGabarit(ts, node) {
  return [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join('');
}

/**
 * Le littéral est-il un PARAMÈTRE d'appel ? — un argument qui ne nomme AUCUN fichier. Alors ce n'est
 * pas un porteur : c'est une liste de RACINES que l'appelé consomme (`readCorpus(['src/noyau'])`), et
 * la compter faisait payer un cliquet à une marche d'arbre migrée.
 *
 * La position d'argument NE SUFFIT PAS à exempter : sinon `defineStock(['src/a.ts', 'src/b.ts'])`,
 * `registre([ … ])`, `Array.from([ … ])`, `[].concat([ … ])`, `table({ 'src/a.ts': 1 })` cachaient un
 * stock derrière UNE ligne — la classe que la règle refuse déjà nommément (« un stock reste un stock,
 * quelle que soit la façade qui le sert », `lignesLocales` ci-dessus ; sonde du juge de diff,
 * 2026-09-07 : sept façades à zéro entrée). Dès qu'un FICHIER est nommé dans l'argument, il reste
 * porteur, quelle que soit la façade — gel, construction, identité ou n'importe quel appelé.
 */
function estParametreDAppel(ts, node) {
  let argument = node;
  for (let parent = argument.parent; parent; parent = argument.parent) {
    if (ts.isCallExpression(parent)) {
      return (parent.arguments ?? []).includes(argument) && !nommeUnFichier(ts, argument, NOMME_FICHIER);
    }
    if (ts.isParenthesizedExpression(parent) || ts.isAsExpression(parent)
      || ts.isTypeAssertion(parent) || ts.isSatisfiesExpression(parent)
      || ts.isNonNullExpression(parent) || ts.isPropertyAssignment(parent)
      || ts.isObjectLiteralExpression(parent) || ts.isArrayLiteralExpression(parent)) argument = parent;
    else return false;
  }
  return false;
}

function estCheminScalaire(ts, node) {
  if (!ts.isArrayLiteralExpression(node)) return false;
  const acces = node.parent;
  const appel = acces?.parent;
  return !!acces && ts.isPropertyAccessExpression(acces) && acces.expression === node
    && acces.name.text === 'join' && !!appel && ts.isCallExpression(appel)
    && appel.expression === acces && appel.arguments.length === 1
    && ts.isStringLiteral(appel.arguments[0]) && ['/', '\\'].includes(appel.arguments[0].text)
    && node.elements.every(e => ts.isStringLiteral(e) || ts.isIdentifier(e) || ts.isNoSubstitutionTemplateLiteral(e));
}

function estDescripteurDeCorpus(ts, node) {
  if (!ts.isObjectLiteralExpression(node) || node.properties.length !== 3
    || !node.properties.every(ts.isPropertyAssignment)) return false;
  const champs = new Map(node.properties.map(p => [nomDePropriete(ts, p), p.initializer]));
  const dossier = champs.get('dossier');
  const suffixe = champs.get('suffixe');
  const recursif = champs.get('recursif');
  return champs.size === 3 && !!dossier && ts.isStringLiteral(dossier)
    && !NOMME_FICHIER.test(dossier.text) && !!suffixe && ts.isStringLiteral(suffixe)
    && /^[.-][^/\\]+$/.test(suffixe.text) && !!recursif
    && [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword].includes(recursif.kind);
}

export const sitesDesEntrees = new WeakMap();
function siteDeTest(ts, node) {
  if (!ts.isObjectLiteralExpression(node) || !node.properties.every(ts.isPropertyAssignment)) return null;
  const champs = new Map(node.properties.map(p => [nomDePropriete(ts, p), p.initializer]));
  const fichier = champs.get('fichier');
  const titre = champs.get('it');
  if (champs.size !== node.properties.length || champs.has(null) || !fichier || !titre
    || !ts.isStringLiteral(fichier) || !estSuiteVitest(fichier.text)
    || !ts.isStringLiteral(titre) || !titre.text.trim()) return null;
  const chemin = [];
  const declarations = [];
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isPropertyAssignment(p)) chemin.push(nomDePropriete(ts, p));
    if (ts.isVariableDeclaration(p)) declarations.push(p.name.getText());
    if (ts.isFunctionDeclaration(p)) {
      if (!p.name) return null;
      declarations.push(p.name.text);
    }
  }
  if (!declarations.length || chemin.includes(null)) return null;
  const proprietaire = declarations.reverse();
  const signature = n => {
    const enfants = [];
    n.forEachChild(c => enfants.push(signature(c)));
    return [n.kind, typeof n.text === 'string' ? n.text : null, enfants];
  };
  return { fichier: fichier.text, titre: titre.text,
    proprietaire: JSON.stringify([proprietaire, chemin.reverse()]),
    contenu: JSON.stringify(node.properties.filter(p => nomDePropriete(ts, p) !== 'fichier')
      .sort((a, b) => parUnitesDeCode(nomDePropriete(ts, a), nomDePropriete(ts, b))).map(signature)) };
}

/** Le NOM d'une propriété, tel qu'écrit, ou `null` s'il est calculé. */
function nomDePropriete(ts, prop) {
  const nom = prop.name;
  if (!nom) return null;
  if (ts.isStringLiteral(nom) || ts.isNoSubstitutionTemplateLiteral(nom) || ts.isIdentifier(nom)) return nom.text;
  return null;
}

export function importsDeType(ts, sf) {
  const noms = new Set();
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !st.importClause) continue;
    const clause = st.importClause;
    if (clause.isTypeOnly && clause.name) noms.add(clause.name.text);
    const liaisons = clause.namedBindings;
    if (liaisons && ts.isNamespaceImport(liaisons) && clause.isTypeOnly) noms.add(liaisons.name.text);
    if (liaisons && ts.isNamedImports(liaisons)) for (const el of liaisons.elements) {
      if (clause.isTypeOnly || el.isTypeOnly) noms.add(el.name.text);
    }
  }
  return noms;
}

const FOYER_DEPOT_JETABLE = 'scripts/guards/lib/depotGabarit.mjs';
const FABRIQUES_DE_DEPOT = { [FOYER_DEPOT_JETABLE]: ['instanceDeDepot', 'gabaritDeDepot'] };
/** Les fabriques de catalogue de test : leur argument 0 est un livre de fixture, clé par document. */
const FABRIQUES_DE_CATALOGUE = {
  'src/data/schemas/catalogue/catalogueDeTest.testkit.ts': ['catalogueDeTest'],
  'src/data/catalogueAvec.testkit.ts': ['catalogueAvec'],
};
const FOYERS_DE_FIXTURE = [FOYER_DEPOT_JETABLE, ...Object.keys(FABRIQUES_DE_CATALOGUE)].map((f) => f.split('/').pop().replace(/\.m?[jt]s$/, ''));

/**
 * Les ENTRÉES de stock d'une IMAGE de fichier, par ligne croissante — ou `null` si le dialecte n'a
 * pas d'AST ici (le REPLI de ligne juge alors seul). Voir la DÉFINITION en tête de module.
 * Deux entrées sur une même ligne n'en font qu'une (sous-comptage).
 *
 * Chaque entrée porte TROIS lignes : `ligne`, où elle vit (son premier caractère — l'accolade
 * ouvrante d'une entrée-objet JSON), `nomme`, celle du littéral qui NOMME le fichier, et `fin`, celle
 * de son dernier caractère. Les trois coïncident sur une entrée d'une seule ligne ; sur une entrée
 * multiligne, `ligne` à `fin` bornent son TEXTE (`entreesDeLImage`).
 *
 * Chaque entrée porte aussi sa `cle`, l'IDENTITÉ sous laquelle la porte la compte : `fichierNommePar`
 * de sa ligne nommante (#1806 D5″, #2223), pour une liste, un dictionnaire ou une `Map`.
 * @param {string} source @param {string} chemin
 * @returns {{ ligne: number, nomme: number, fin: number, cle: string }[] | null}
 */
export function entreesNominatives(source, chemin) {
  const image = { rel: String(chemin), text: String(source ?? '') };
  lireLesImages([image]);
  return entreesLues.get(cleDImage(image));
}

/** Les entrées des images déjà analysées par ce processus, par chemin et contenu : une plage relit la même image à chaque
 *  commit (#5041). Les entrées rendues ne se modifient pas. @type {Map<string, ReturnType<typeof entreesAnalysees>>} */
const entreesLues = new Map();

const cleDImage = ({ rel, text }) => `${rel}\0${createHash('sha256').update(text).digest('hex')}`;

/** Les `images` neuves analysées vers `entreesLues` en un seul programme : chaque programme lance un compilateur (#6639). */
export function lireLesImages(images) {
  const neuves = images.filter((image) => !entreesLues.has(cleDImage(image)));
  for (const { fichier, ...analyse } of analyserCorpus(neuves, { inconnu: 'refus' })) entreesLues.set(cleDImage(fichier), entreesAnalysees(fichier.rel, analyse));
  for (const image of neuves) if (!entreesLues.has(cleDImage(image))) entreesLues.set(cleDImage(image), null);
}

/** @returns {{ ligne: number, nomme: number, fin: number, cle: string }[] | null} */
function entreesAnalysees(chemin, { sourceFile: sf, diagnostics, checker }) {
  if (!sf) return null;
  const img = imageDe(sf);
  const candidat = estSuiteVitest(chemin) && sf.statements.some(st => img.ts.isImportDeclaration(st)
    && FOYERS_DE_FIXTURE.some((foyer) => st.moduleSpecifier.text?.includes(foyer)));
  if (!candidat || diagnostics.length) return entreesDeLAnalyse(img);
  const contexte = contexteImports(sf, checker);
  const typesSeuls = importsDeType(img.ts, sf);
  const fichiersDeFixture = node => {
    const prop = node.parent;
    const options = prop?.parent;
    const appel = options?.parent;
    return !!prop && img.ts.isPropertyAssignment(prop) && prop.initializer === node
      && nomDePropriete(img.ts, prop) === 'fichiers' && !!options && img.ts.isObjectLiteralExpression(options)
      && !!appel && img.ts.isCallExpression(appel) && appel.arguments[0] === options
      && !typesSeuls.has((img.ts.isPropertyAccessExpression(appel.expression) ? appel.expression.expression : appel.expression).text)
      && estAppelDeclare(appel, sf, FABRIQUES_DE_DEPOT, contexte) !== null;
  };
  const livreDeFixture = node => {
    const livre = node.parent && img.ts.isAsExpression(node.parent) ? node.parent : node;
    const appel = livre.parent;
    return !!appel && img.ts.isCallExpression(appel) && appel.arguments[0] === livre
      && !typesSeuls.has((img.ts.isPropertyAccessExpression(appel.expression) ? appel.expression.expression : appel.expression).text)
      && estAppelDeclare(appel, sf, FABRIQUES_DE_CATALOGUE, contexte) !== null;
  };
  return entreesDeLAnalyse(img, (node) => fichiersDeFixture(node) || livreDeFixture(node));
}

function entreesDeLAnalyse(img, fichiersDeFixture = () => false) {
  const { ts, sf } = img;
  const locales = lignesLocales(img);
  const ligneDe = (node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
  const textes = sf.text.split('\n');
  /** @type {Map<number, { nomme: number, fin: number, cle: string }>} ligne de l'entrée → ligne nommante, dernière ligne, identité. */
  const lignes = new Map();
  const poser = (porteur, nommant) => {
    const ligne = ligneDe(porteur);
    const nomme = ligneDe(nommant);
    if (!lignes.has(ligne)) {
      const fin = sf.getLineAndCharacterOfPosition(porteur.getEnd()).line + 1;
      const entree = { nomme, fin, cle: fichierNommePar(textes[nomme - 1] ?? '') };
      const site = siteDeTest(ts, porteur);
      if (site) sitesDesEntrees.set(entree, site);
      lignes.set(ligne, entree);
    }
  };
  const litteral = (n) => n && (ts.isArrayLiteralExpression(n) || ts.isObjectLiteralExpression(n));
  const parcourir = (node) => {
    if (litteral(node) && (fichiersDeFixture(node) || estParametreDAppel(ts, node) || estCheminScalaire(ts, node) || estDescripteurDeCorpus(ts, node))) return;
    if (!litteral(node) || locales.has(ligneDe(node))) {
      node.forEachChild(parcourir);
      return;
    }
    if (ts.isArrayLiteralExpression(node)) {
      for (const element of node.elements) {
        const nommant = noeudQuiNomme(ts, element, NOMME, fichiersDeFixture);
        if (nommant) poser(element, nommant);
      }
      return;
    }
    for (const prop of node.properties) {
      const nom = nomDePropriete(ts, prop);
      if (nom === 'foyer') continue;
      if (nom !== null && NOMME.test(nom)) { poser(prop, prop.name ?? prop); continue; }
      if (litteral(prop.initializer)) { parcourir(prop.initializer); continue; }
      const nommant = noeudQuiNomme(ts, prop, NOMME, fichiersDeFixture);
      if (nommant) poser(prop, nommant);
    }
  };
  sf.forEachChild(parcourir);
  return [...lignes].sort((a, b) => a[0] - b[0]).map(([ligne, entree]) => copierSite(entree, { ligne, ...entree }));
}

export function copierSite(source, cible) {
  const site = sitesDesEntrees.get(source);
  if (site) sitesDesEntrees.set(cible, site);
  return cible;
}
