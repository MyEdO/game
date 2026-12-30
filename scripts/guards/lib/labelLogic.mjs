import { posix } from 'node:path';
import { ast, analyserCorpus, declarationQuiPorte } from './dialecte.mjs';
// Substrat AST PARTAGÉ (portées, alias, opérateurs d'égalité, littéralité) — SOURCE UNIQUE
// `registryIdBranch.mjs` : le suivi d'alias `const k = def.id` y existe déjà, on l'importe.
import { Scopes, bindingNames, unwrap } from './registryIdBranch.mjs';
import { estRetenu, readCorpus } from './sourceCorpus.mjs';
// Vue CODE des volets lexicaux (lignes et colonnes préservées) — `codeSeul.mjs`, #1790.
import { codeSeul } from './codeSeul.mjs';
import {
  arbre,
  collectFacesDAffichage,
  COUTURE_DES_LIBELLES,
  isExported,
  ligneDe,
  litLeLabel,
  scanFaceDAffichageIdentite,
  scanFaceDeDonneeString,
  scanLiantsLitterauxDesFaces,
  ts,
} from './facesDAffichage.mjs';
import { DISPLAY_FIELD, DISPLAY_FIELD_NAME_RX, scanCallResultLiteralCompare, scanLabelLiteralCompare } from './litterauxDeLabel.mjs';

/** @typedef {Pick<import('./sourceCorpus.mjs').CorpusFile, 'rel' | 'text'>} FichierLu */

/** Carte par label : constante hurlante `XXX_BY_LABEL`/`XXXBYLABEL`, ou fonction/variable `byLabel`. */
export const BY_LABEL_RX = /(BY_?LABEL|byLabel)/;

/** Comparaison D'ÉGALITÉ sur `.label`, dans un sens ou l'autre. Le membre en face de `.label` doit
 *  être un accès `mot(.mot)*` COLLÉ (pas d'appel/parenthèse/optional-chaining entre les deux) : ça
 *  exclut `find((x) => x.id === id)?.label` (extraction d'AFFICHAGE après un lookup PAR ID), qui
 *  n'est pas une comparaison mais une résolution de libellé légitime. Un `.label` sous `typeof`
 *  (`typeof p.label === 'string'`) compare le TYPE du champ, pas son texte : il n'est pas visé. */
export const LABEL_EQ_RX = /(?<!\btypeof\s+[\w.?]*)\.label\s*===|===\s*[\w.]+\.label\b/;

/** PRÉDICAT sur `.label` : `.label` comme ARGUMENT d'un `.test(`/`.exec(` (regex évaluée contre un
 *  label), ou comme RÉCEPTEUR d'une méthode de chaîne prédicative (`.label.startsWith(`/`.endsWith(`/
 *  `.match(`/`.includes(`/`.test(`/`.search(`/`.indexOf(`). Même défaut que `LABEL_EQ_RX` : logique
 *  qui distingue des cas par IDENTITÉ de libellé plutôt que par `id` stable. */
export const LABEL_PREDICATE_RX = /\.test\([^)]*\.label\b|\.label\.(?:match|includes|startsWith|endsWith|test|search|indexOf)\(/;

// Espèce en RÉCEPTEUR : identifiant `species*` (`species`, `x.species`, `speciesId`), accès indexé
// `x['species']`, ou groupe parenthésé qui la contient (`(x.species ?? '')`, `String(x.species)`) —
// un appel `f({ species })` n'en est pas un.
const ESPECE = String.raw`(?:\bspecies\w*|\[\s*['"]species\w*['"]\s*\])`;
const RECEPTEUR_ESPECE = String.raw`(?:${ESPECE}|(?:(?<![\w$\])\]])|\bString)\([^()]*\bspecies[^()]*\))`;
const LITTERAUX = String.raw`(?:'[^']*'|"[^"]*")(?:\s*,\s*(?:'[^']*'|"[^"]*"))*\s*,?`;

/** PRÉDICAT de MOTIF sur une espèce : méthode de chaîne prédicative sur son récepteur (`!`/`?.`
 *  compris, après `split`/`toLowerCase`/`toUpperCase` éventuels), `.test(` d'une regex, liste
 *  LITTÉRALE d'ids qui la teste (`[…].includes`, `new Set([…]).has`), comparaison à un littéral (hors
 *  `typeof`). L'appartenance d'une espèce se lit dans sa DONNÉE (`grantGroups`, `groupsFor`), jamais
 *  dans la forme de son id ni de son libellé (#1897). Une liste NOMMÉE (`allowed.includes(x.species)`)
 *  et un prédicat sur un alias (`const s = species.toLowerCase()`) échappent : lexicalement
 *  indiscernables d'un lookup par id. */
export const SPECIES_PREDICATE_RX = new RegExp(
  [
    String.raw`${RECEPTEUR_ESPECE}\s*!?(?:\??\.(?:split|toLowerCase|toUpperCase)\([^()]*\))*\??\.(?:match|includes|startsWith|endsWith|test|search|indexOf)\(`,
    String.raw`\.test\([^)]*\bspecies`,
    String.raw`\[\s*${LITTERAUX}\s*\]\s*\.(?:includes|indexOf)\([^)]*\bspecies`,
    String.raw`new Set\(\s*\[\s*${LITTERAUX}\s*\]\s*\)\s*\.has\([^)]*\bspecies`,
    String.raw`(?<!\btypeof\s+[\w$.?]*)${ESPECE}\s*[!=]==?\s*['"]`,
    String.raw`['"]\s*[!=]==?\s*[\w$.?]*${ESPECE}`,
  ].join('|'),
);

/** Clé LITTÉRALE d'un accès indexé (`x['species']`), blanchie par `codeSeul`, restituée depuis la
 *  source aux mêmes colonnes : un nom de propriété est du CODE, le récepteur que lit
 *  `SPECIES_PREDICATE_RX`. @param {string} code ligne de `codeSeul` @param {string} source même ligne,
 *  brute @returns {string} */
function avecClesDAcces(code, source) {
  return code.replace(/\[\s*(['"]) *\1\s*\]/g, (m, _q, debut) => source.slice(debut, debut + m.length));
}

/** `switch` sur `.label` : un aiguillage par libellé est la même famille de logique-par-label qu'une
 *  carte `BY_LABEL`, juste écrite en `switch`. */
export const LABEL_SWITCH_RX = /switch\s*\([^)]*\.label\b/;

/** DÉRIVATION D'IDENTITÉ depuis un libellé (#637) : un argument de `slugId(…)` qui LIT un `.label`,
 *  quelle que soit la chaîne qui y mène — `slugId(x.label)`, `slugId(f(x)?.label ?? y)`,
 *  `slugId(a?.b.label)`, un gabarit. Re-dériver un `id` du `.label` (affichage multilangue) au runtime
 *  couple l'identité à la langue — une traduction change l'id, cassant lookups/références/sauvegardes.
 *  Vise `.label` SEULEMENT (pas `.name` : la conversion d'un fragment TEXTE saisi en éditeur —
 *  `slugId(p.name)` après parsing — est la couture label→id d'authoring tolérée). Lecture par l'AST
 *  (`litLeLabel`, le critère du volet (c) de la garde de face), jamais par une regex de ligne.
 *  @param {string} relPath @param {string} contenu @returns {Set<number>} lignes des appels fautifs */
function lignesDeSlugDepuisLabel(relPath, contenu, sourceFile) {
  const lignes = new Set();
  if (!contenu.includes('slugId')) return lignes;
  const sf = sourceFile ?? arbre(relPath, contenu);
  const voir = (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'slugId' && n.arguments.some(litLeLabel)) lignes.add(ligneDe(sf, n));
    n.forEachChild(voir);
  };
  voir(sf);
  return lignes;
}

/** Champ d'affichage interpolé dans un littéral de gabarit qui sert de **CLÉ** (`key: \`x:${w.name}\``).
 *  C'est la forme qui a laissé vivre `weapon:${weapon.name}` (#598) : la garde `.label` d'origine ne
 *  voyait ni `name`, ni la construction de clé par template. On ne vise QUE la construction d'identité
 *  (`key` en propriété ou en affectation) — les ~700 interpolations d'AFFICHAGE (`${c.name} touche…`)
 *  restent hors de portée, la lecture d'un libellé pour l'afficher étant précisément son usage légitime. */
export const DISPLAY_KEY_TEMPLATE_RX = new RegExp('\\bkey\\s*[:=]\\s*`[^`]*\\$\\{[^}]*\\.' + DISPLAY_FIELD + '\\b');

/** Champ d'affichage d'une entité en INDEX de LECTURE : `manualOpen[cl.name]`, `NAME_TO_GROUP[w.name]`.
 *  Le `[` doit suivre un réceptacle (identifiant/`)`/`]`) — un littéral de TABLEAU (`[v.id, v.label]`,
 *  paire d'un `Object.fromEntries`) n'est pas une indexation. */
const DISPLAY_INDEX_RX = new RegExp('[\\w)\\]]\\[[^\\]]*\\.' + DISPLAY_FIELD + '\\b[^\\]]*\\]');

/** …mais une ÉCRITURE d'index (`m[x.label] = v`, `acc[it.name] ??= …`) CONSTRUIT un index par texte —
 *  la conversion label→id tolérée (AGENTS.md) ; seule la LECTURE (une décision) est visée. */
const INDEX_WRITE_RX = /\]\s*(?:\?\?|\|\||&&|[-+*/%])?=[^=]/;

/** Méthodes d'INTERROGATION d'une collection — `set`/`add` en sont volontairement ABSENTS : REMPLIR un
 *  index depuis du texte est la couture tolérée ; INTERROGER une collection avec le libellé d'une entité
 *  qu'on tient (donc dont on a l'`id`) est la faute. */
const LOOKUP_CALL_RX = /\.(?:has|get|delete)\(/g;

/**
 * `.label`/`.name` d'une entité passé en CLÉ d'interrogation — `owned.has(x.label)`,
 * `idx.get(concreteLabel(e.label, s))` (#602). L'argument est délimité par COMPTAGE de parenthèses :
 * sans ça, `byId.get(id)?.label` (résolution d'un libellé APRÈS un lookup PAR ID — lecture d'affichage
 * légitime, ~50 sites) serait flaguée à tort.
 * @param {string} line @returns {boolean}
 */
export function hasDisplayLookupKey(line) {
  const FIELD_RX = new RegExp('\\.' + DISPLAY_FIELD + '\\b');
  for (const m of line.matchAll(LOOKUP_CALL_RX)) {
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    for (; i < line.length && depth > 0; i++) {
      if (line[i] === '(') depth++;
      else if (line[i] === ')') depth--;
    }
    if (FIELD_RX.test(line.slice(start, depth === 0 ? i - 1 : line.length))) return true;
  }
  return false;
}

/** Champ d'affichage comme CLÉ DE COLLECTION (#602) : interrogation `has`/`get`/`delete`, ou LECTURE
 *  d'index. @param {string} line @returns {boolean} */
export function hasDisplayCollectionKey(line) {
  return hasDisplayLookupKey(line) || (DISPLAY_INDEX_RX.test(line) && !INDEX_WRITE_RX.test(line));
}

/**
 * Scan complet d'un fichier source : toute logique par label — carte `BY_LABEL`/`byLabel`, comparaison
 * d'égalité sur `.label`, PRÉDICAT sur `.label` (regex/méthode de chaîne), `switch` sur `.label`, ou
 * champ d'AFFICHAGE (`label`/`name`) interpolé dans une CLÉ (`DISPLAY_KEY_TEMPLATE_RX`, #598), ou
 * champ d'affichage servant de CLÉ DE COLLECTION (`hasDisplayCollectionKey`, #602) — ligne par ligne,
 * sur la vue CODE (`codeSeul` : commentaires et contenu des chaînes blanchis) ; `detail` cite la ligne
 * SOURCE.
 *
 * Frontière de la règle #602 (doctrine, pas liste d'exceptions) : CONSTRUIRE un index depuis du texte
 * (`.set(x.label, …)`, `m[x.label] = …`) est la conversion label→id TOLÉRÉE ; INTERROGER une collection
 * (`has`/`get`/`delete`, lecture d'index) avec le libellé d'une entité qu'on tient — donc dont on a
 * l'`id` — est la faute. Une résolution de texte HUMAIN entrant (auto-liage de prose, import de
 * statbloc) se déclare par une fonction dont le paramètre EST du texte, et ne lit alors aucun `.label`.
 *
 * LIMITE CONNUE (heuristique volontairement précise plutôt qu'à faux positifs, cf. #142) : ce scan est
 * SYNTACTIQUE — il ne détecte que les sites où `.label` est TEXTUELLEMENT adjacent à l'opérateur/la
 * méthode incriminée. Un prédicat testé contre une VARIABLE qui *tient* un label sans que `.label`
 * apparaisse sur la même ligne (ex. `const lbl = x.label; regex.test(lbl)`) échappe au scan — à
 * détecter par revue de code, pas par cette garde mécanique.
 *
 * Chaque finding porte sa `rule` : `label-logic` (#142), `collection-key` (#602), `display-key` (#598).
 * @param {string} relPath @param {string} contenu
 * @returns {{ line: number, detail: string, rule: 'label-logic' | 'collection-key' | 'display-key' }[]}
 */
export function scanLabelLogic(relPath, contenu, sourceFile) {
  const findings = [];
  const source = contenu.split('\n');
  const slugDeLabel = lignesDeSlugDepuisLabel(relPath, contenu, sourceFile);
  codeSeul(contenu).split('\n').forEach((line, i) => {
    const detail = source[i].trim();
    const labelLogic =
      BY_LABEL_RX.test(line) ||
      LABEL_EQ_RX.test(line) ||
      LABEL_PREDICATE_RX.test(line) ||
      SPECIES_PREDICATE_RX.test(avecClesDAcces(line, source[i])) ||
      LABEL_SWITCH_RX.test(line) ||
      slugDeLabel.has(i + 1);
    // Une ligne qui viole les DEUX est rapportée sous `label-logic`, la règle la plus stricte.
    if (labelLogic) findings.push({ line: i + 1, detail, rule: 'label-logic' });
    else if (hasDisplayCollectionKey(line)) findings.push({ line: i + 1, detail, rule: 'collection-key' });
    else if (DISPLAY_KEY_TEMPLATE_RX.test(line)) findings.push({ line: i + 1, detail, rule: 'display-key' });
  });
  return findings;
}

/** Lignes des PAIRES `[x.label, …]` d'une construction de STRUCTURE : le tableau vit sous un appel
 *  `map`/`fromEntries` ou un `new Map`/`new Set`. Receveur d'une chaîne de méthodes, il n'est une clé
 *  que si le RÉSULTAT de la chaîne est l'élément 0 d'une paire de la construction
 *  (`[[x.label, x.kind].join(':'), x.id]`) — `[a.label, b.label].join(', ')`,
 *  `{ v: [r.label, suffixe].filter(Boolean).join(' ') }` sont des tableaux d'AFFICHAGE, aucune clé n'y
 *  naît. @param {string} relPath @param {string} contenu @returns {Set<number>} */
function lignesDePaireParLibelle(relPath, contenu, sourceFile) {
  const lignes = new Set();
  if (!/\.(?:label|name)\b/.test(contenu)) return lignes;
  const sf = sourceFile ?? arbre(relPath, contenu);
  const sousUneConstruction = (n) => {
    for (let p = n.parent; p && !ts.isSourceFile(p); p = p.parent) {
      if (ts.isNewExpression(p) && ts.isIdentifier(p.expression) && (p.expression.text === 'Map' || p.expression.text === 'Set')) return true;
      if (ts.isCallExpression(p)) {
        const e = unwrap(p.expression);
        if (ts.isPropertyAccessExpression(e) && (e.name.text === 'map' || e.name.text === 'fromEntries')) return true;
      }
    }
    return false;
  };
  /** Le résultat de la chaîne de méthodes dont `n` est le receveur (`n` lui-même s'il n'en est pas un). */
  const resultatDeChaine = (n) => {
    let cur = n;
    let chaine = false;
    for (;;) {
      const p = cur.parent;
      if (ts.isParenthesizedExpression(p) || ts.isAsExpression(p) || ts.isNonNullExpression(p)) cur = p;
      else if (ts.isPropertyAccessExpression(p) && p.expression === cur && ts.isCallExpression(p.parent) && p.parent.expression === p) {
        cur = p.parent;
        chaine = true;
      } else return chaine ? cur : n;
    }
  };
  const estPaire = (a) => ts.isArrayLiteralExpression(a) && a.elements.length >= 2;
  const voir = (n) => {
    if (estPaire(n)) {
      const cle = unwrap(n.elements[0]);
      const resultat = resultatDeChaine(n);
      const paire = resultat === n ? n : resultat.parent;
      const enCle = resultat === n || (estPaire(paire) && paire.elements[0] === resultat);
      if (enCle && ts.isPropertyAccessExpression(cle) && DISPLAY_FIELD_NAME_RX.test(cle.name.text) && sousUneConstruction(paire)) lignes.add(ligneDe(sf, n));
    }
    n.forEachChild(voir);
  };
  voir(sf);
  return lignes;
}
const LABEL_SET_RX = new RegExp('\\.set\\(\\s*[\\w.]+\\.' + DISPLAY_FIELD + '\\s*,');
const LABEL_INDEX_WRITE_RX = new RegExp('[\\w)\\]]\\[[^\\]]*\\.' + DISPLAY_FIELD + '\\b[^\\]]*\\]\\s*(?:\\?\\?|\\|\\||&&)?=[^=]');

/**
 * Sites qui CONSTRUISENT une structure keyée par un champ d'affichage : paire d'un `fromEntries`/
 * `Map`/tableau de paires (`[q.label, q.desc]`), `.set(x.label, …)`, écriture d'index
 * (`M[x.label] = …`). Hors des coutures de `RATCHET_EXCEPTIONS`, aucune construction label→id n'est
 * tolérée. La CLÉ doit être le champ d'affichage : `[v.id, v.label]` (libellé en VALEUR) n'est
 * pas visé, c'est la lecture légitime d'un libellé.
 * @param {string} relPath @param {string} contenu
 * @returns {{ line: number, detail: string, rule: 'label-keyed-index' }[]}
 */
export function scanLabelKeyedIndex(relPath, contenu, sourceFile) {
  const findings = [];
  const source = contenu.split('\n');
  const paires = lignesDePaireParLibelle(relPath, contenu, sourceFile);
  codeSeul(contenu).split('\n').forEach((line, i) => {
    if (paires.has(i + 1) || LABEL_SET_RX.test(line) || LABEL_INDEX_WRITE_RX.test(line)) {
      findings.push({ line: i + 1, detail: source[i].trim(), rule: 'label-keyed-index' });
    }
  });
  return findings;
}

/** Découpe une liste de PARAMÈTRES de déclaration sur les VIRGULES de premier niveau — profondeur
 *  `(){}[]`/générique `<>` comptée (types génériques `Map<string, T>` fréquents en signature),
 *  jamais une virgule à l'intérieur d'un objet/tableau/callback/liste de types imbriquée. Profondeur
 *  JAMAIS négative (clampée à 0) : un `>` SANS `<` ouvrant préalable — la flèche `=>` d'un paramètre
 *  typé callback (`(cb: () => void, id: string)`) en contient un — ne doit pas faire déraper le
 *  compteur pour le reste de la chaîne (sans quoi la virgule qui suit ne serait plus vue comme
 *  top-level, #142 LOT 6).
 *  @param {string} s @returns {string[]} */
function splitTopLevel(s) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(' || ch === '[' || ch === '{' || ch === '<') depth++;
    else if ((ch === ')' || ch === ']' || ch === '}' || ch === '>') && depth > 0) depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur.trim() !== '') out.push(cur);
  return out;
}

/** Découpe une liste d'ARGUMENTS d'appel sur les virgules de premier niveau — profondeur `(){}[]`
 *  SEULEMENT, `<`/`>` ignorés (contrairement à `splitTopLevel`) : un opérateur de comparaison parmi
 *  les arguments (`f(a < b, sb.label, d)`) ne doit pas être pris pour l'ouverture d'un générique et
 *  casser tout le découpage qui suit — un générique explicite en position d'ARGUMENT d'appel est
 *  rarissime dans ce dépôt ; l'ignorer ici est le compromis qui couvre le cas réel (#142 LOT 6).
 *  @param {string} s @returns {string[]} */
function splitCallArgs(s) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    else if (ch === ')' || ch === ']' || ch === '}') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur.trim() !== '') out.push(cur);
  return out;
}

/** Index de la parenthèse FERMANTE correspondant à celle ouverte en `openIdx` (inclus), par
 *  comptage de profondeur — gère callbacks/génériques/objets imbriqués dans une liste de
 *  paramètres ou d'arguments SANS troncature prématurée (contrairement à un `[^)]*` naïf, qui
 *  s'arrête à la première `)` rencontrée, même celle d'un callback interne).
 *  @param {string} s @param {number} openIdx @returns {number} index de la ')' fermante, ou -1. */
function matchClosingParen(s, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < s.length; i++) {
    if (s[i] === '(') depth++;
    else if (s[i] === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Convertit un INDEX dans `body` en numéro de ligne 1-based. @param {string} body
 *  @param {number} index @returns {number} */
function lineOf(body, index) {
  return body.slice(0, index).split('\n').length;
}

/** Un paramètre de déclaration nommé `id`, OU dont le nom se TERMINE par `Id` (`creatureId`,
 *  `entityId`, `refId`…) — un identifiant au même titre que `id` (#142 LOT 6) : la doctrine
 *  (AGENTS.md, IDs internes) ne réserve pas le suffixe au seul nom `id`. */
const ID_PARAM_RX = /^\s*(?:id|\w+Id)\s*(?::|$)/;

/** Mots-clés de contrôle/déclaration qui précèdent parfois `nom(` sans que `nom` soit une
 *  déclaration de méthode — exclus de la détection « méthode nue » de `findDeclarationHeads`
 *  (ils sont soit déjà couverts par la tête `function`, soit jamais des identifiants de fonction). */
const METHOD_HEAD_EXCLUDED = new Set([
  'if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'typeof', 'new', 'await', 'yield',
  'void', 'delete', 'in', 'of', 'async', 'do', 'else', 'try', 'with', 'class', 'const', 'let', 'var',
]);

/** Repère toutes les TÊTES de déclaration `nom(...)` d'un corps — fonction nommée (`function foo`,
 *  `async function foo`), const/let fléchée (`const foo = (...) =>`, `async`, générique `<T>`), et
 *  méthode de CLASSE ou d'OBJET LITTÉRAL (`foo(id: string) { … }`, raccourci sans `function`) —
 *  mécanique COMMUNE à `collectIdParamFunctions` et `collectDeclaredNames` (#142 LOT 6).
 *  Une tête « nue » (`nom(` sans mot-clé de déclaration devant) n'est retenue QUE si elle est
 *  suivie, après un type de retour éventuel, d'un `{` : c'est ce qui distingue une VRAIE
 *  déclaration (méthode/fonction, qui ouvre un CORPS) d'un simple APPEL — `foo(id);`, `if (foo(id))
 *  {` sont suivis d'un `;`/`)`, jamais directement d'un `{`.
 *  LIMITE ASSUMÉE : les signatures sans corps (méthodes d'`interface`/`type`, surcharges) sont hors
 *  de portée — elles ne fournissent aucun CODE dont le paramètre serait analysable de toute façon.
 *  @param {string} body @returns {{name: string, paramsInner: string}[]} */
function findDeclarationHeads(body) {
  const heads = [];
  const seenAt = new Set();
  const push = (name, openIdx) => {
    if (seenAt.has(openIdx)) return;
    const closeIdx = matchClosingParen(body, openIdx);
    if (closeIdx < 0) return;
    seenAt.add(openIdx);
    heads.push({ name, paramsInner: body.slice(openIdx + 1, closeIdx) });
  };

  const FN_HEAD_RX = /(?:function\s+(\w+)\s*(?:<[^>]*>)?\s*\(|(?:const|let)\s+(\w+)\s*=\s*(?:async\s+)?(?:<[^>]*>\s*)?\()/g;
  let m;
  while ((m = FN_HEAD_RX.exec(body))) {
    const name = m[1] || m[2];
    if (name) push(name, m.index + m[0].length - 1);
  }

  const METHOD_HEAD_RX = /(?<![.\w$])(\w+)\s*(?:<[^>]*>)?\s*\(/g;
  while ((m = METHOD_HEAD_RX.exec(body))) {
    const name = m[1];
    if (METHOD_HEAD_EXCLUDED.has(name) || seenAt.has(m.index + m[0].length - 1)) continue;
    const openIdx = m.index + m[0].length - 1;
    const closeIdx = matchClosingParen(body, openIdx);
    if (closeIdx < 0) continue;
    let j = closeIdx + 1;
    while (j < body.length && /\s/.test(body[j])) j++;
    if (body[j] === ':') {
      // type de retour éventuel — avance jusqu'au `{`/`;`/`=`/`,` de premier niveau qui suit. `{`
      // N'EST PAS compté comme ouvrant (contrairement à `(`/`[`/`<`) : c'est le marqueur d'ARRÊT
      // recherché (début du corps) — un type de retour EXCEPTIONNEL en littéral d'objet
      // (`(): { a: string } { … }`) reste géré correctement malgré tout, puisque ce `{` de type
      // fait alors, lui aussi, foi de « corps suit » (limite assumée, sans impact fonctionnel).
      j++;
      let depth = 0;
      while (j < body.length) {
        const c = body[j];
        if (c === '<' || c === '(' || c === '[') depth++;
        else if (c === '>' || c === ')' || c === ']') {
          if (depth === 0) break;
          depth--;
        } else if (depth === 0 && (c === '{' || c === ';' || c === '=' || c === ',')) break;
        j++;
      }
    }
    while (j < body.length && /\s/.test(body[j])) j++;
    if (body[j] !== '{') continue;
    push(name, openIdx);
  }
  return heads;
}

/** Déclarations de fonction (`function foo(...)`, `const foo = (...) =>`, méthode de classe/objet
 *  littéral) portant un paramètre `id`/`*Id` — collecte GLOBALE nom→index positionnel, cinquième
 *  forme du garde-fou #142 : une résolution PAR ID n'a pas besoin de s'appeler `*ById`
 *  (`bodyShapeOf(id: string)` en est un exemple réel, #142 LOT 5) — seul le PARAMÈTRE `id`/`*Id`
 *  fait foi, structurel, jamais un grep du nom de la fonction.
 * @param {string} contenu @returns {Map<string, number>} */
export function collectIdParamFunctions(contenu) {
  const body = codeSeul(contenu);
  const map = new Map();
  for (const { name, paramsInner } of findDeclarationHeads(body)) {
    if (map.has(name)) continue;
    const idx = splitTopLevel(paramsInner).findIndex((p) => ID_PARAM_RX.test(p));
    if (idx >= 0) map.set(name, idx);
  }
  return map;
}

/** Tous les NOMS de fonction déclarés dans un fichier (même mécanique de déclaration que
 *  `collectIdParamFunctions`, paramètre `id` ou pas) — sert à détecter le SHADOWING local d'un nom
 *  global court (`toggle`, `set`…) : un fichier qui déclare SA PROPRE fonction homonyme sans paramètre
 *  `id` masque, pour SES appels, l'entrée globale sans rapport d'un autre fichier (#142 LOT 5, faux
 *  positif constaté : `CharacterCreator.tsx` déclare sa PROPRE `toggle(label)` — son appel
 *  `toggle(s.label)` vise la locale, pas un homonyme à paramètre `id` d'un autre fichier).
 * @param {string} contenu @returns {Set<string>} */
export function collectDeclaredNames(contenu) {
  const body = codeSeul(contenu);
  const names = new Set();
  for (const { name } of findDeclarationHeads(body)) names.add(name);
  return names;
}

/** Méthode d'INTERROGATION de collection dont le nom court collisionne, MESURÉ sur src/engine+state+
 *  gameIso+ui (#142 LOT 6bis), avec des déclarations homonymes sans rapport ailleurs dans le corpus :
 *  `set` SEUL — désactiver toute la liste (blacklist vidée) produit 5 faux positifs sur le corpus réel,
 *  TOUS dus à `set` (`set((s) => …)` du store Zustand ×3, `teamOf.set(x.label, …)`/`m.set(all[i].label, …)`
 *  = Map ×2) ; aucun autre nom (`has`/`get`/`delete`/`add`/`push`/`toggle`…) n'en produit UN SEUL. Élargir
 *  au-delà de `set` AVEUGLE en retour de vraies déclarations à paramètre `id` (mesuré, LOT 6bis) :
 *  `crewedWeapon.ts has(#0)`, `devtools.ts find(#0)`, `validateScene.ts add(#2)`,
 *  `quadSkeleton.ts set(#0)`.
 *  `set` reste blacklisté malgré ce coût (`quadSkeleton.ts` aveuglé) car SANS information de TYPE, rien
 *  ne distingue structurellement `teamOf.set(x.label, …)` (Map, hors sujet) de `quadSkeleton.ts`
 *  `set(id)` (déclaration réelle) — même receveur inconnu. */
const COLLECTION_METHOD_NAMES = new Set(['set']);

/** L'argument (déjà découpé) désigne-t-il un `.label`, MODULO les enrobages qui ne changent pas
 *  l'IDENTITÉ de la valeur transportée : repli `??`/`||`, assertion de type `as …`, non-null `!`,
 *  coercion `String(...)`, interpolation SEULE dans un gabarit (`` `${x.label}` ``), ou chaînage
 *  d'une méthode de chaîne PURE sur `.label` (`.toLowerCase()`, `.trim()`…). L'ALIASING
 *  (`const n = x.label; f(n)`) et tout flux inter-variables ne sont PAS traités : une regex ne suit
 *  pas une variable à travers ses affectations — le faire semblant produirait de faux négatifs
 *  invisibles, pire qu'une limite assumée (#142 LOT 6).
 *  @param {string} arg @returns {boolean} */
function isLabelArg(arg) {
  let a = arg.trim();
  const fallback = a.match(/^([\s\S]+?)\s*(?:\?\?|\|\|)\s*[\s\S]+$/);
  if (fallback) a = fallback[1].trim();
  a = a.replace(/\s+as\s+[\w.<>[\], ]+$/, '').trim();
  a = a.replace(/!+$/, '').trim();
  const coerced = a.match(/^String\(\s*([\s\S]+?)\s*\)$/);
  if (coerced) a = coerced[1].trim();
  const tpl = a.match(/^`\$\{\s*([\s\S]+?)\s*\}`$/);
  if (tpl) a = tpl[1].trim();
  if (/\.label\s*$/.test(a)) return true;
  return /\.label\.(?:toLowerCase|toUpperCase|trim|trimStart|trimEnd|normalize)\(\s*\)\s*$/.test(a);
}

/**
 * `.label` passé en ARGUMENT, à la position du paramètre `id`, d'un appel à une fonction connue de
 * `idParamFns` (collectée par `collectIdParamFunctions` sur le CORPUS entier — déclaration et appel
 * peuvent vivre dans des fichiers différents). Le corps est scanné en ENTIER (pas ligne par ligne)
 * pour couvrir les appels MULTILIGNE ; l'argument est délimité par COMPTAGE de parenthèses
 * (`matchClosingParen`) puis découpé par `splitCallArgs`, robuste aux `<`/`>` de comparaison parmi
 * les arguments : `bodyShapeOf(sb.label)` matche (arg 0 = paramètre `id`, `.label` passé où une
 * résolution attend un id STABLE) ; `bodyShapeOf(creature.id)` ne matche pas (l'argument est `.id`,
 * pas `.label`). Couvre aussi les enrobages triviaux (`??`, `as`, `!`, template, `String(...)`,
 * méthode de chaîne pure — `isLabelArg`) et les appels de MÉTHODE dont le nom n'est pas une méthode
 * de collection connue (`COLLECTION_METHOD_NAMES` — `set` SEUL, mesuré #142 LOT 6bis).
 * Le rang du paramètre `id` n'est demandé à `idParamFns` que pour un appel dont un argument passe
 * `isLabelArg` (condition nécessaire d'un site) : un contexte PARESSEUX ne calcule que ces noms-là.
 * @param {string} relPath @param {string} contenu @param {RangsDuParametreId} idParamFns
 * @returns {{ line: number, detail: string, rule: 'label-as-id-arg' }[]}
 */
export function scanLabelAsIdArg(relPath, contenu, idParamFns) {
  const findings = [];
  if (!contenu.includes('.label')) return findings;
  const body = codeSeul(contenu);
  const lines = contenu.split('\n');
  // `(?:(\w+)\.)?` = receveur optionnel d'un appel de méthode (`teamOf.set(`, `helpers.bodyShapeOf(`) —
  // seul le nom de méthode (dernier segment) est confronté à `idParamFns`/`COLLECTION_METHOD_NAMES`.
  const CALL_RX = /(?<![.\w])(?:(\w+)\.)?(\w+)\s*\(/g;
  let m;
  while ((m = CALL_RX.exec(body))) {
    const fnName = m[2];
    // `COLLECTION_METHOD_NAMES` exclut AUSSI l'appel NU (sans receveur) : ces noms courts sont des
    // PARAMÈTRES ubiquitaires (le `set` de Zustand `(set, get) => ({...})`) que `collectDeclaredNames`
    // ne peut pas voir comme un SHADOWING (ce n'est pas une déclaration, c'est un paramètre de
    // closure) — une déclaration homonyme RÉELLE ailleurs dans le corpus (`const set = (id, x, z) =>
    // …` d'un helper, #142 LOT 6) collisionnerait sinon avec CHAQUE `set(...)` de tout le
    // store. Limite DOCUMENTÉE et mesurée : ces noms restent hors de portée, receveur ou pas.
    if (COLLECTION_METHOD_NAMES.has(fnName)) continue;
    const openIdx = m.index + m[0].length - 1;
    const closeIdx = matchClosingParen(body, openIdx);
    if (closeIdx < 0) continue;
    const args = splitCallArgs(body.slice(openIdx + 1, closeIdx));
    if (!args.some(isLabelArg)) continue;
    const idx = idParamFns.get(fnName);
    if (idx === undefined) continue;
    const arg = args[idx];
    if (arg && isLabelArg(arg)) {
      const line = lineOf(body, m.index);
      findings.push({ line, detail: (lines[line - 1] || '').trim(), rule: 'label-as-id-arg' });
    }
  }
  return findings;
}

/** Recherche nom → rang du paramètre `id` (une `Map` en est une). @typedef {{ get(nom: string): number | undefined }} RangsDuParametreId */

/** Rangs EFFECTIFS (locaux + globaux) pour un fichier donné : un nom global MASQUÉ par une
 *  déclaration homonyme LOCALE (shadowing, `collectDeclaredNames`) cède la place à la locale
 *  (#142 LOT 6bis). Les déclarations locales ne se lisent qu'à la première demande.
 *  @param {string} contenu @param {RangsDuParametreId} globalIdParamFns @returns {RangsDuParametreId} */
export function effectiveIdParamFns(contenu, globalIdParamFns) {
  let local;
  let localNames;
  return {
    get(nom) {
      local ??= collectIdParamFunctions(contenu);
      localNames ??= collectDeclaredNames(contenu);
      if (local.has(nom)) return local.get(nom);
      return localNames.has(nom) ? undefined : globalIdParamFns.get(nom);
    },
  };
}

/** Rangs du paramètre `id` sur un CORPUS, calculés À LA DEMANDE et mémoïsés : pour un nom, la
 *  PREMIÈRE déclaration dans l'ordre du corpus (`collectIdParamFunctions` du premier fichier qui le
 *  déclare avec un paramètre `id`). Un fichier dont le texte ne porte aucune TÊTE possible du nom —
 *  les trois formes de `findDeclarationHeads`, `function nom`, `const|let nom =`, `nom(` non précédé
 *  de `.`/mot — ne peut pas le déclarer : il n'est pas analysé (`x.includes(` n'en est pas une).
 *  @param {FichierLu[]} corpus @returns {RangsDuParametreId} */
function rangsDuCorpus(corpus) {
  const parFichier = new Map();
  const memo = new Map();
  return {
    get(nom) {
      if (memo.has(nom)) return memo.get(nom);
      const tete = new RegExp(`function\\s+${nom}\\b|(?:const|let)\\s+${nom}\\s*=|(?<![.\\w$])${nom}\\s*(?:<[^>]*>)?\\s*\\(`);
      let rang;
      for (let i = 0; i < corpus.length && rang === undefined; i++) {
        if (!corpus[i].text.includes(nom) || !tete.test(corpus[i].text)) continue;
        if (!parFichier.has(i)) parFichier.set(i, collectIdParamFunctions(corpus[i].text));
        rang = parFichier.get(i).get(nom);
      }
      memo.set(nom, rang);
      return rang;
    },
  };
}


/** Le CORPUS de la garde, tous volets confondus (lignes, face) — défini ICI seulement : tout
 *  `src/` selon le défaut de `readCorpus` (`sourceCorpus.mjs`), par son prédicat `estRetenu` :
 *  tous les dialectes de script, hors instruments Vitest, kits de test et déclarations `.d.ts`. Le statut d'un site ne dépend jamais de son dossier :
 *  couture légitime (`RATCHET_EXCEPTIONS`) ou faute. */
export const CORPUS_RACINE = 'src';

/** @param {string} rel chemin POSIX relatif à la racine du projet @returns {boolean} */
export function estDansLeCorpus(rel) {
  return rel.startsWith(`${CORPUS_RACINE}/`) && estRetenu(rel);
}

/** COUTURES LÉGITIMES — `fichier#déclaration#règle` (fichier relatif à `src/`, déclaration de PREMIER
 *  NIVEAU qui porte le site, `declarationQuiPorte`) → justification. Une clé désigne UN site : si
 *  plusieurs sites d'un fichier la portent, aucun n'est couture. N'y entrent que la couture
 *  de chargement et de saisie de `src/data` (`COUTURE_DES_LIBELLES`, #909) et les deux porteurs du format livre, la façade
 *  `src/data/refFormatLivre.ts` et la grammaire `src/data/schemas/catalogue/refFormatLivre.ts` ; chacune a son test de légitimité (`label-logic-guard.test.ts`,
 *  « coutures légitimes »), qui juge le SITE par la déclaration qui le porte. */
export const RATCHET_EXCEPTIONS = {
  'data/recherche.ts#qualityIdByLabel#face-donnee-string':
    "(c) `qualityIdByLabel` rend un ID, pas un texte : couture libellé→id d'AUTHORING (invariant 1, « aider " +
    'à la saisie »), déjà recensée comme résolveur par libellé (#909, `collectLabelEntityResolvers`).',
  'data/recherche.ts#skillIdByLabel#face-donnee-string':
    'Le libellé saisi de Compétence rend un id (#5079).',
  'data/recherche.ts#talentIdByLabel#face-donnee-string':
    'Le libellé saisi de Talent rend un id (#5079).',
  'data/schemas/catalogue/refFormatLivre.ts#saisieAuChoix#face-affichage-identite':
    '(b) Parseur de SAISIE « format livre » (invariant 1, « aider à la saisie »), même régime que `specIdOf` : la ' +
    'saisie « (Au choix) » se reconnaît au mot que l’affichage compose (`ref.motAuChoix`) ; elle rend `choix`.',
  'data/recherche.ts#specDeRefByLabel#face-affichage-identite':
    '(b) Parseur de SAISIE « format livre » de l’éditeur (invariant 1, « aider à la saisie ») : le texte ' +
    'saisi retrouve l’id de spécialisation dont le libellé affiché est ce texte ; il rend un id.',
  'data/refFormatLivre.ts#specIdOf#label-entity-resolver-call':
    'Le parseur résout la spécialisation saisie par `specDeRefByLabel` (#5079).',
  'data/refFormatLivre.ts#parseSkillRef#label-entity-resolver-call':
    'Parseur de SAISIE « format livre » : le nom de Compétence saisi retrouve son id (`skillIdByLabel`, #909).',
  'data/refFormatLivre.ts#parseTalentRef#label-entity-resolver-call':
    'Parseur de SAISIE « format livre » : le nom de Talent saisi retrouve son id (`talentIdByLabel`, #909).',
  'data/refFormatLivre.ts#idDeTraitSaisi#label-entity-resolver-call':
    'Parseur de SAISIE « format livre » : le nom de Trait saisi retrouve son id (`traitIdByLabel`, #909).',
  'data/refFormatLivre.ts#idDeQualiteSaisie#label-entity-resolver-call':
    'Parseur de SAISIE « format livre » : le nom de qualité saisi retrouve son id (`qualityIdByLabel`, #3691).',
  'data/refFormatLivre.ts#argDeTraitSaisi#label-entity-resolver-call':
    'Parseur de SAISIE « format livre » : l’argument saisi d’un Trait à registre retrouve son id (`specIdByLabel`, #909).',
  // Résolveurs par LIBELLÉ de la couture de chargement/saisie (#909) — chacun est reconnu par
  // `collectLabelEntityResolvers`, donc chacun de ses appels hors couture est une faute.
  'data/recherche.ts#skillIdByLabel#label-logic':
    '`skillIdByLabel` : résolveur libellé→id de la couture de saisie (statblocs de campagne, #909).',
  'data/recherche.ts#talentIdByLabel#label-logic':
    '`talentIdByLabel` : résolveur libellé→id de la couture de saisie (#909).',
  'data/recherche.ts#qualiteParSlugDeLabel#label-logic':
    '`qualiteParSlugDeLabel` : index du slug de libellé, lu par `qualityIdByLabel` SEUL (#909).',
  'data/recherche.ts#qualityIdByLabel#label-logic':
    '`qualityIdByLabel` : l’entrée CANONIQUE d’un libellé doublon est celle dont l’id est son slug (#909).',
};

/** La clé de couture d'un site (`RATCHET_EXCEPTIONS`).
 *  @param {{ rel: string, declaration: string, rule: string }} site @returns {string} */
export function ratchetShortKey(site) {
  return `${site.rel.replace(/^src\//, '')}#${site.declaration}#${site.rule}`;
}

// ── Résolution d'ENTITÉ depuis un LIBELLÉ, appelée hors de sa seule couture légitime (#909) ────────
// La comparaison `.label === label` d'un résolveur (`talentIdByLabel`, `qualityIdByLabel`…) vit DANS
// `src/data/recherche.ts`, où `RATCHET_EXCEPTIONS` la tolère, au site. Les scans ci-dessus ne voient
// QUE cette comparaison textuelle — pas le fait d'INVOQUER un tel résolveur hors de la couture, où
// le paramètre reçu est déjà, la plupart du temps, un id : y appeler `talentIdByLabel(x)` bascule quand
// même toute la résolution sur le texte d'affichage.
//
// Reconnaissance du résolveur — critères structurels, jamais une liste de noms :
//  1. déclaré et exporté dans la couture (`COUTURE_DES_LIBELLES`, seuls fichiers où la légitimité existe, doctrine
//     AGENTS.md — un résolveur par label ailleurs serait une AUTRE faute, hors périmètre #909) ;
//  2. il RÉSOUT par libellé, sous l'une des trois formes que porte ce fichier :
//     a. fonction/flèche dont le paramètre s'appelle EXACTEMENT `label` et dont le type de retour est
//        une entité de catalogue — `XxxData` (`SpellData`, `TalentData`…), convention des
//        interfaces app-owned ;
//     b. ALIAS d'un binding construit par `indexParChamp(cle, entrees, (e) => e.label…)` — l'index
//        vivant rend l'ENTRÉE elle-même, donc l'alias résout l'entité par son libellé exactement comme
//        (a) : un critère qui ne jugerait que la FORME SYNTAXIQUE (flèche avec corps) serait muet sur
//        ce résolveur, inchangé pour l'appelant.
//     c. fonction/flèche à paramètre `label` dont le NOM suit `…By…Label` (`traitIdByLabel`…) : la
//        conversion libellé→id est la même résolution, elle rend l'id au lieu de l'entrée (#1924).
// Critère de FORME plutôt qu'une liste de noms : une liste manque tout résolveur de même forme
// qu'elle ne nomme pas ; la forme retrouve le prochain sans toucher cette lib.
//
// CE QUE CE CRITÈRE NE VOIT PAS (faux négatifs assumés) :
//  - un paramètre nommé autrement que `label` pile (`labelText`, `lbl`, `name`) ;
//  - un retour hors `XxxData` sous un nom hors `…By…Label` ;
//  - un résolveur déclaré hors de la couture (hors périmètre par construction, cf. ci-dessus).

/** Le type est-il une TypeReference (traversant les unions) dont le nom se termine par `Data` —
 *  convention réelle des interfaces de catalogue app-owned de ce dépôt ? @param {ts.TypeNode=} t */
function isEntityDataType(t) {
  if (!t) return false;
  if (ts.isUnionTypeNode(t)) return t.types.some(isEntityDataType);
  return ts.isTypeReferenceNode(t) && ts.isIdentifier(t.typeName) && /Data$/.test(t.typeName.text);
}

/** L'initialiseur est-il un INDEX VIVANT keyé par le LIBELLÉ — `indexParChamp(cle, entrees, (e) =>
 *  e.label…)` (`src/data/versionDataset.ts`) ? Cet accesseur rend l'ENTRÉE de catalogue elle-même
 *  (`(k) => T | undefined`) : le binding qui le tient RÉSOUT une entité par son libellé, quelle que
 *  soit la forme sous laquelle un export le publie ensuite. La clef est lue par son CORPS (`d.label`,
 *  `t.label.toLowerCase()`, `norm(t.label)`, `slugId(q.label)`), pas par le nom du binding.
 *  @param {ts.Node} init */
function isLabelKeyedIndex(init) {
  const n = unwrap(init);
  if (!ts.isCallExpression(n) || !ts.isIdentifier(n.expression) || n.expression.text !== 'indexParChamp') return false;
  const clef = n.arguments[2];
  if (!clef || !(ts.isArrowFunction(clef) || ts.isFunctionExpression(clef))) return false;
  let litLeLabel = false;
  const voir = (x) => {
    if (ts.isPropertyAccessExpression(x) && ts.isIdentifier(x.name) && x.name.text === 'label') litLeLabel = true;
    x.forEachChild(voir);
  };
  voir(clef.body);
  return litLeLabel;
}

/** Les bindings qui TIENNENT une résolution par libellé : index keyé par label, ou ALIAS NU d'un tel
 *  binding — les déclarations étant en ordre, une chaîne d'alias suit (même mécanique d'héritage par
 *  alias que `nomsVivantsDuFichier`, `bindingsVivants.mjs`).
 *  @param {ts.SourceFile} sf @returns {Set<string>} */
function labelKeyedBindings(sf) {
  const noms = new Set();
  const visit = (node) => {
    if (ts.isVariableStatement(node)) {
      for (const d of node.declarationList.declarations) {
        if (!ts.isIdentifier(d.name) || !d.initializer) continue;
        const init = unwrap(d.initializer);
        if (isLabelKeyedIndex(init) || (ts.isIdentifier(init) && noms.has(init.text))) noms.add(d.name.text);
      }
    }
    node.forEachChild(visit);
  };
  sf.forEachChild(visit);
  return noms;
}

/**
 * Résolveurs d'entité par libellé déclarés dans un module de la couture (`COUTURE_DES_LIBELLES`) — fonction nommée exportée
 * (`export function findX(label: string): XData {…}`) ou const fléchée exportée
 * (`export const findX = (label: …): XData | undefined => …`), premier paramètre nommé `label`,
 * retour `XxxData` (cf. en-tête ci-dessus pour la doctrine du critère) — ou retour d'un IDENTIFIANT
 * (`traitIdByLabel(label): string`, nom en `…By…Label`, #1924 : la conversion libellé→id est la même
 * résolution, elle rend l'id au lieu de l'entrée) ; OU export qui ALIASE un
 * binding keyé par le libellé (`export const findX: … = xParLabel;`, où `xParLabel
 * = indexParChamp('x', entrees, (e) => e.label)`) — la résolution est la même, seule la forme
 * syntaxique diffère.
 * @param {string} contenu — contenu du module @returns {Set<string>}
 */
export function collectLabelEntityResolvers(contenu) {
  const sf = ast({ rel: 'index.ts', text: contenu });
  const names = new Set();
  const parLabel = labelKeyedBindings(sf);
  const hasLabelFirstParam = (params) => params.length >= 1 && ts.isIdentifier(params[0].name) && params[0].name.text === 'label';
  const resout = (nom, type) => isEntityDataType(type) || /By\w*Label$/.test(nom);
  const visit = (node) => {
    if (ts.isFunctionDeclaration(node) && node.name && isExported(node)
      && hasLabelFirstParam(node.parameters) && resout(node.name.text, node.type)) {
      names.add(node.name.text);
    }
    if (ts.isVariableStatement(node) && isExported(node)) {
      for (const d of node.declarationList.declarations) {
        if (!ts.isIdentifier(d.name)) continue;
        const init = d.initializer && unwrap(d.initializer);
        if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))
          && hasLabelFirstParam(init.parameters) && resout(d.name.text, init.type)) {
          names.add(d.name.text);
        }
        if (init && ts.isIdentifier(init) && parLabel.has(init.text)) names.add(d.name.text);
      }
    }
    node.forEachChild(visit);
  };
  sf.forEachChild(visit);
  return names;
}

function importeIndexDesDonnees(rel, spec) {
  const chemin = spec.startsWith('@/') ? posix.join('src', spec.slice(2))
    : spec.startsWith('.') ? posix.join(posix.dirname(rel), spec) : '';
  return /^src\/data(?:\/index(?:\.[jt]s)?|\/?)$/.test(chemin);
}

/**
 * @param {string} relPath @param {string} contenu @param {Set<string>} resolverNames
 * @returns {{ line: number, detail: string, rule: 'label-entity-resolver-call', fn: string }[]}
 */
export function scanLabelResolverCalls(relPath, contenu, resolverNames, sourceFile) {
  if (!resolverNames.size) return [];
  const sf = sourceFile ?? ast({ rel: relPath, text: contenu });
  const lines = contenu.split('\n');
  const findings = [];
  const scopes = new Scopes();
  const espace = Symbol('espace data');
  const masque = Symbol('liaison locale');
  let declarations;
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !st.importClause || st.importClause.isTypeOnly) continue;
    const noms = st.importClause.namedBindings;
    if (!noms || !importeIndexDesDonnees(relPath, st.moduleSpecifier.text)) continue;
    if (ts.isNamespaceImport(noms)) scopes.declare(noms.name.text, espace);
    else for (const e of noms.elements) {
      if (!e.isTypeOnly) scopes.declare(e.name.text, (e.propertyName ?? e.name).text);
    }
  }
  const masquer = (name) => {
    for (const nom of bindingNames(name)) scopes.declare(nom, masque);
  };
  const declarerLocaux = (statements) => {
    for (const st of statements) {
      if (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isEnumDeclaration(st)) {
        if (st.name) masquer(st.name);
      } else if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) masquer(d.name);
    }
  };
  const nomAppele = (expression) => {
    if (ts.isIdentifier(expression) && resolverNames.has(expression.text)) {
      declarations ??= collectDeclaredNames(contenu);
      if (!declarations.has(expression.text)) return expression.text;
    }
    const e = unwrap(expression);
    if (ts.isIdentifier(e)) return scopes.kindOf(e.text) ?? e.text;
    if (!ts.isPropertyAccessExpression(e) && !ts.isElementAccessExpression(e)) return;
    const objet = unwrap(e.expression);
    if (!ts.isIdentifier(objet) || scopes.kindOf(objet.text) !== espace) return;
    if (ts.isPropertyAccessExpression(e)) return e.name.text;
    if (ts.isStringLiteralLikeNode(e.argumentExpression)) return e.argumentExpression.text;
  };
  const visit = (node) => {
    const portee = ts.isBlock(node) || ts.isFunctionLikeDeclaration(node) || ts.isCatchClause(node)
      || ts.isCaseBlock(node) || ts.isForStatement(node) || ts.isForInStatement(node) || ts.isForOfStatement(node);
    if (portee) scopes.push();
    if (ts.isBlock(node)) declarerLocaux(node.statements);
    if (ts.isCaseBlock(node)) for (const c of node.clauses) declarerLocaux(c.statements);
    if (ts.isFunctionLikeDeclaration(node)) {
      if (ts.isFunctionExpression(node) && node.name) masquer(node.name);
      for (const p of node.parameters) masquer(p.name);
    }
    if (ts.isCatchClause(node) && node.variableDeclaration) masquer(node.variableDeclaration.name);
    if (ts.isVariableDeclarationList(node)) for (const d of node.declarations) masquer(d.name);
    if (ts.isCallExpression(node)) {
      const fn = nomAppele(node.expression);
      if (resolverNames.has(fn)) {
        const line = ligneDe(sf, node);
        findings.push({ line, detail: (lines[line - 1] || '').trim(), rule: 'label-entity-resolver-call', fn });
      }
    }
    node.forEachChild(visit);
    if (portee) scopes.pop();
  };
  declarerLocaux(sf.statements);
  sf.forEachChild(visit);
  return findings;
}

/** Le corpus de la garde, lu sur le disque : `readCorpus` de `src/` (sans instruments Vitest ni `.d.ts`,
 *  soit `estDansLeCorpus`) — la lecture du test et du hook au stylo.
 *  @returns {readonly FichierLu[]} */
export function corpusDeLaGarde() {
  return readCorpus([CORPUS_RACINE]);
}

/** Contexte INTER-FICHIERS de la garde, sur le corpus : rang du paramètre `id` par nom de fonction
 *  (`rangsDuCorpus`, à la demande), faces d'affichage (`collectFacesDAffichage`), résolveurs par
 *  libellé de la couture (`COUTURE_DES_LIBELLES`, `collectLabelEntityResolvers`).
 *  @param {readonly FichierLu[]} fichiers @returns {GardeContexte} */
export function contexteDeLaGarde(fichiers) {
  const corpus = fichiers.filter(({ rel }) => estDansLeCorpus(rel));
  return { idParamFns: rangsDuCorpus(corpus), faces: collectFacesDAffichage(corpus), resolveurs: new Set(corpus.filter(({ rel }) => COUTURE_DES_LIBELLES.includes(rel)).flatMap(({ text }) => [...collectLabelEntityResolvers(text)])) };
}

/** @typedef {{ idParamFns: RangsDuParametreId, faces: Map<string, string>, resolveurs: Set<string> }} GardeContexte */

/**
 * TOUS les volets de la garde sur UN fichier — la seule composition, appelée par le test (corpus
 * entier, `scanLabelLogicCorpus`) et par le hook au stylo (fichier écrit). Chaque site porte son
 * statut : `couture` (`RATCHET_EXCEPTIONS`, clé `ratchetShortKey` portée par UN site du fichier) ou `nu`. Hors corpus : aucun site.
 * @param {string} rel @param {string} text @param {GardeContexte} ctx
 * @returns {{ rel: string, line: number, detail: string, rule: string, declaration: string, statut: 'couture' | 'nu' }[]}
 */
export function scanLabelLogicFichier(rel, text, ctx, sourceFile) {
  if (!estDansLeCorpus(rel)) return [];
  sourceFile ??= ast({ rel, text });
  const sites = [
    ...scanLabelLogic(rel, text, sourceFile),
    ...scanLabelAsIdArg(rel, text, effectiveIdParamFns(text, ctx.idParamFns)),
    ...scanLabelLiteralCompare(rel, text, sourceFile),
    ...scanCallResultLiteralCompare(rel, text, sourceFile),
    ...scanLabelKeyedIndex(rel, text, sourceFile),
    ...scanLabelResolverCalls(rel, text, ctx.resolveurs, sourceFile),
    ...scanFaceDAffichageIdentite(rel, text, ctx.faces, sourceFile),
    ...scanFaceDeDonneeString(rel, text, sourceFile),
    ...scanLiantsLitterauxDesFaces(rel, text, sourceFile),
  ].map((f) => ({ rel, ...f, declaration: declarationQuiPorte(sourceFile, f.line) }));
  const porteurs = new Map();
  for (const s of sites) porteurs.set(ratchetShortKey(s), (porteurs.get(ratchetShortKey(s)) ?? 0) + 1);
  return sites.map((site) => {
    const cle = ratchetShortKey(site);
    const statut = cle in RATCHET_EXCEPTIONS && porteurs.get(cle) === 1 ? 'couture' : 'nu';
    return { ...site, statut };
  });
}

/** La garde sur un corpus : les fichiers balayés (ceux du corpus) et tous leurs sites.
 *  @param {FichierLu[]} fichiers */
export function scanLabelLogicCorpus(fichiers) {
  const corpus = fichiers.filter(({ rel }) => estDansLeCorpus(rel));
  const ctx = contexteDeLaGarde(corpus);
  const sites = [];
  for (const { fichier: { rel, text }, sourceFile } of analyserCorpus(corpus)) sites.push(...scanLabelLogicFichier(rel, text, ctx, sourceFile));
  return { fichiers: corpus.map(({ rel }) => rel), sites };
}
