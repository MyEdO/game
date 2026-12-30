/** Un libellé comparé à un littéral : à un champ, à une regex, au résultat d'un appel. */
import { ast } from './dialecte.mjs';
import { parUnitesDeCode } from './lister.mjs';
import { Scopes, bindingNames, unwrap, isEntryLiteral, EQUALITY_OPS } from './registryIdBranch.mjs';
import { ts } from './facesDAffichage.mjs';

/** Champs d'AFFICHAGE d'une entité : `label` ET `name` (#598 — `Weapon.name`/`ItemInstance.name`/
 *  `Combatant.name` sont des libellés). ⚠ `name` est AMBIGU dans ce dépôt : `ConditionInstance.name`
 *  et l'instance de maladie portent un **id** sous ce nom (dette #598, résorbée par le renommage
 *  `name`→`id`) — d'où le baseline nommé côté test, JAMAIS un élargissement aveugle. */
export const DISPLAY_FIELD = '(?:label|name)';

// ── Libellés HORS du champ `label` (#142 LOT 7) ─────────────────────────────────────────────────
// Les règles ci-dessus ne voient un libellé que s'il est porté par un champ nommé `label`/`name`.
// Le dépôt en porte ailleurs : `reach` (« Très longue »), `loc` (« Tête »), `tier` (« Bronze »),
// `availability` (« Exotique »), `statut` (« réfuté »)… — c'est par `reach` que `weapon.reach ===
// 'Très longue'` a vécu dans `src/engine` sans qu'aucune garde ne le voie. Le critère ne porte donc
// plus sur le NOM du champ mais sur la FORME du LITTÉRAL comparé : un id de ce dépôt est un slug
// ASCII minuscule (`tres-longue`, `disc`, `melee`) ; une majuscule initiale, un accent ou une espace
// signent un texte destiné à l'œil humain, donc multilangue, donc interdit en logique.

/** Champs d'un nœud/événement DOM dont le vocabulaire est une norme W3C (`KeyboardEvent.key`/`.code`
 *  — `'Enter'`, `'ArrowLeft'`, `'KeyE'` ; `Element.tagName` — `'INPUT'`), pas de la donnée d'entité :
 *  aucune traduction ne les change, aucun id ne peut les remplacer. MESURÉ sur
 *  src/engine+state+gameIso+ui : 40 des 47 comparaisons à littéral de libellé du rendu/UI sont ces
 *  trois champs, AUCUNE n'est de la donnée de jeu — même mesure et même verdict que `ID_NAME_RX` de
 *  `registryIdBranch.mjs`, qui a écarté `key`/`code` pour la même raison. */
const DOM_VOCAB_FIELDS = new Set(['key', 'code', 'tagName']);

/** Le littéral est-il un TEXTE D'AFFICHAGE plutôt qu'un id ? Les ids de ce dépôt sont des slugs
 *  ASCII minuscules (`tres-longue`, `mains-nues`, `disc`) — la convention est tenue par les
 *  registres et par `slugId`. Une MAJUSCULE INITIALE, un ACCENT ou une ESPACE ne peuvent donc pas
 *  appartenir à un id : c'est du libellé. Le critère est structurel (forme du texte), pas une liste.
 *  Deux formes de CODE échappent au critère, par leur forme aussi : le NOM d'un type d'erreur
 *  (`'AbortError'` de `DOMException.name`, `fsPersist.ts` — un identifiant en casse de chameau fini
 *  par `Error`, vocabulaire des normes ECMAScript/WebIDL), et un jeton de grammaire entre accolades
 *  (`'{clé}'`, segment de chemin de `src/data/schemas/grammaire/descente.ts`). Toute AUTRE casse de
 *  chameau reste un libellé candidat : `'InfMoyenne'` (`HarvestSize`) en est un.
 *  @param {string} text @returns {boolean} */
export function isLabelLiteral(text) {
  if (text.length < 2) return false;
  if (/^[A-Z][A-Za-z]*Error$/.test(text) || /^\{[^{}\s]+\}$/.test(text)) return false;
  return /^\p{Lu}/u.test(text) || /[À-ɏ]/.test(text) || /\s/.test(text);
}

/** Nom de propriété (identifiant, littéral de chaîne, ou clé calculée) — ou null si indéchiffrable. */
function propName(name) {
  if (ts.isIdentifier(name) || ts.isPrivateIdentifier(name)) return name.text;
  if (ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text;
  return null;
}

/** L'expression LIT-ELLE un champ d'entité (hors champs d'événement DOM) ? `w.reach`, `it.loc`,
 *  `a.b.statut` — le nom du champ n'est PAS un critère d'inclusion (c'est précisément le trou qu'on
 *  ferme) ; il ne sert qu'à écarter les deux champs d'événement DOM. */
function readsEntityField(node) {
  const n = unwrap(node);
  if (!ts.isPropertyAccessExpression(n) || !ts.isIdentifier(n.name)) return false;
  return !DOM_VOCAB_FIELDS.has(n.name.text);
}

/** Valeur de champ TENUE PAR UNE VARIABLE (`const band = w.reach;` puis `band === 'Très longue'`) —
 *  le troisième angle mort déclaré par l'en-tête de `scanLabelLogic` (scan ligne à ligne). La
 *  mécanique de suivi d'alias est celle de `registryIdBranch.mjs` (`Scopes`/`bindingNames`/`unwrap`,
 *  qui suit déjà `const k = def.id`), IMPORTÉE et non recopiée. */
const FIELD_HOLDER = 'field-holder';

/** L'expression est-elle une valeur de champ d'entité, directement ou par alias ? */
function holdsFieldValue(node, scopes) {
  const n = unwrap(node);
  if (ts.isIdentifier(n)) return scopes.kindOf(n.text) === FIELD_HOLDER;
  return readsEntityField(n);
}

/** Table de LIBELLÉS : au moins deux clés, chacune à majuscule initiale ou portant un accent
 *  ou une espace, avec au moins une clé de plusieurs points de code. Les tables indexées par
 *  caractères seuls servent notamment à la normalisation du texte.
 *  Le signal exige un accent ou une espace sur au moins une clé pour écarter les espaces de noms
 *  ASCII comme `{ Bronze: 0, Argent: 1 }`. Un identifiant TypeScript peut lui-même porter un
 *  accent : ce critère décrit la forme de la clé. */
function isLabelKeyedRecord(node) {
  const n = unwrap(node);
  if (!ts.isObjectLiteralExpression(n) || n.properties.length < 2) return false;
  const names = [];
  for (const p of n.properties) {
    if (!ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p)) return false;
    if (!p.name || ts.isComputedPropertyName(p.name)) return false;
    const name = propName(p.name);
    if (name == null) return false;
    names.push(name);
  }
  return names.every((s) => /^\p{Lu}/u.test(s) || /[À-ɏ]/.test(s) || /\s/.test(s))
    && names.some((s) => /[À-ɏ]/.test(s) || /\s/.test(s))
    && names.some((s) => [...s].length > 1);
}

/** Méthodes qui prennent une DÉCISION sur un texte via une expression régulière (le résultat pilote
 *  un `if`/un `find`/un aiguillage). `replace`/`split` en sont écartés : ce sont des transformations
 *  de texte, pas une reconnaissance d'entité. */
const REGEX_DECIDING_METHODS = new Set(['test', 'exec', 'match', 'matchAll', 'search']);

/** Le motif d'une regex littérale contient-il un MOT de LIBELLÉ (majuscule initiale ou accent) ?
 *  Les classes de caractères (`[A-Z]`, `[À-ɏ]`) et les échappements (`\\S`, `\\p{Lu}`) sont retirés
 *  avant l'extraction : ce sont des critères de FORME, pas des mots du vocabulaire de jeu.
 *  @param {string} rxText texte SOURCE de la regex, délimiteurs et drapeaux compris @returns {boolean} */
export function hasLabelWordRegex(rxText) {
  const body = rxText.replace(/^\//, '').replace(/\/[a-z]*$/, '');
  const stripped = body.replace(/\\[a-zA-Z](\{[^}]*\})?/g, ' ').replace(/\[[^\]]*\]/g, ' ');
  for (const m of stripped.matchAll(/\p{L}[\p{L}\p{M}'’-]+/gu)) if (isLabelLiteral(m[0])) return true;
  return false;
}

/** Valeur DÉRIVÉE d'un champ de donnée : une variable dont l'initialiseur LIT un champ quelque part
 *  (`const t = (c.traits ?? []).map(f).find(g) ?? ''`), ou le paramètre d'un callback passé à une
 *  méthode appelée SUR une telle expression (`c.traits.find((s) => …)`). C'est la maille par laquelle
 *  la prose formatée d'une entité redevient une décision. */
const FIELD_DERIVED = 'field-derived';

/** L'expression LIT-ELLE un champ d'entité quelque part dans son sous-arbre ? Le NOM appelé d'une
 *  méthode (`xs.map`) n'en est pas un — seuls le receveur et les arguments sont visités. */
function containsEntityFieldRead(node) {
  let found = false;
  const walk = (n) => {
    if (found || !n) return;
    if (ts.isCallExpression(n)) {
      walk(ts.isPropertyAccessExpression(n.expression) ? n.expression.expression : n.expression);
      n.arguments.forEach(walk);
      return;
    }
    if (readsEntityField(n)) { found = true; return; }
    n.forEachChild(walk);
  };
  walk(node);
  return found;
}

/** L'expression tient-elle une valeur de champ, directement, par alias, ou DÉRIVÉE ? */
function holdsOrDerivesFieldValue(node, scopes) {
  const n = unwrap(node);
  if (ts.isIdentifier(n)) return scopes.kindOf(n.text) === FIELD_HOLDER || scopes.kindOf(n.text) === FIELD_DERIVED;
  return containsEntityFieldRead(n);
}

/** La regex littérale de cet appel, s'il en applique une à un texte : `/^Taille/.test(x)` (receveur)
 *  ou `x.match(/Monstrueuse/)` (argument). Renvoie `{ rx, subject }` ou null. */
function regexDecisionOf(node) {
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return null;
  if (!ts.isIdentifier(node.expression.name) || !REGEX_DECIDING_METHODS.has(node.expression.name.text)) return null;
  const recv = unwrap(node.expression.expression);
  if (ts.isRegularExpressionLiteral(recv)) return node.arguments.length === 1 ? { rx: recv, subject: node.arguments[0] } : null;
  const arg = node.arguments.length === 1 ? unwrap(node.arguments[0]) : null;
  if (arg && ts.isRegularExpressionLiteral(arg)) return { rx: arg, subject: recv };
  return null;
}

/** Déclare DÉRIVÉS les paramètres d'un callback passé à une méthode appelée sur une expression qui
 *  lit un champ de donnée (`(c.traits ?? []).map(f).find((s) => …)`) : `s` porte alors du texte
 *  d'entité. @param {import('typescript/ast').SignatureDeclaration} fn */
function declareDerivedParams(fn, scopes) {
  const call = fn.parent;
  if (!call || !ts.isCallExpression(call) || !call.arguments.includes(fn)) return;
  if (!ts.isPropertyAccessExpression(call.expression)) return;
  if (!containsEntityFieldRead(call.expression.expression)) return;
  for (const p of fn.parameters) for (const n of bindingNames(p.name)) scopes.declare(n, FIELD_DERIVED);
}

/**
 * Scan STRUCTUREL (AST) des libellés portés par un champ AUTRE que `label`/`name`. Quatre formes :
 *  - `label-literal`  : `w.reach === 'Très longue'`, `t.availability !== 'Exotique'` — égalité entre
 *                       une valeur de champ (ou son alias) et un littéral de LIBELLÉ ;
 *  - `label-switch`   : `switch (w.reach) { case 'Très longue': … }` — même aiguillage, en `switch` ;
 *  - `label-record`   : `const T = { Tête: […], Bras: […] }` — table indexée par des libellés ;
 *  - `label-regex`    : `/^Taille/.test(t)`, `t.match(/Monstrueuse/)` — regex littérale portant un MOT
 *                       de libellé, appliquée à une valeur dérivée d'un champ de donnée (la prose
 *                       formatée d'une entité re-parseée : `harvestSizeOf`, #1318 V6).
 *
 * FRONTIÈRE (par FORME, aucune liste de noms) — ne lèvent PAS : un discriminant d'union en slug
 * ASCII (`area.kind === 'disc'`, `w.type === 'melee'`), une comparaison à une VARIABLE
 * (`a.reach === b.reach`), un champ d'ÉVÉNEMENT DOM (`e.key === 'Enter'`), le RENDU d'un libellé
 * (`{item.label}`) — seule une DÉCISION prise sur le texte est visée.
 *
 * ANGLE DÉCLARÉ de `label-regex` : le critère est le MOT du motif, pas son domaine — une regex de
 * CONVENTION DE CODE portant un mot capitalisé (`/Data$/` sur un nom de type, `/^Taille/` sur un
 * identifiant TS) mord au même titre qu'une regex de vocabulaire de jeu, dès lors que son sujet dérive
 * d'un champ. `scripts/**` n'étant pas scanné par ce volet, aucun site n'est concerné aujourd'hui ; le
 * jour où l'un se présente, il se REFORMULE (comparer un id).
 *
 * CE QUE CE SCAN NE VOIT PAS (faux négatifs assumés, mesurés) : un libellé tenu par un PARAMÈTRE de
 * fonction (`function q(av: Availability) { if (av === 'Commune') … }`) — la provenance du texte
 * n'est pas lisible sans vérificateur de types ; un libellé ENTIÈREMENT en slug ASCII minuscule
 * (aucun n'existe : un libellé français porte accent, majuscule ou espace) ; un prédicat qui n'est
 * pas une égalité (`.startsWith('Très')`).
 * @param {string} relPath @param {string} contenu
 * @returns {{ line: number, detail: string, rule: 'label-literal' | 'label-switch' | 'label-record' | 'label-regex' }[]}
 */
export function scanLabelLiteralCompare(relPath, contenu, sourceFile) {
  const sf = sourceFile ?? ast({ rel: relPath, text: contenu });
  const lines = contenu.split('\n');
  const findings = [];
  const seen = new Set();
  const scopes = new Scopes();

  const report = (node, rule) => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    const key = `${line}:${rule}`;
    if (seen.has(key)) return;
    seen.add(key);
    findings.push({ line, detail: (lines[line - 1] || '').trim(), rule });
  };

  const visit = (node) => {
    if (ts.isFunctionLikeDeclaration(node) || ts.isBlock(node) || ts.isCaseBlock(node) || ts.isModuleBlock(node)) {
      scopes.push();
      if (ts.isFunctionLikeDeclaration(node)) declareDerivedParams(node, scopes);
      node.forEachChild(visit);
      scopes.pop();
      return;
    }
    if (ts.isVariableDeclarationList(node)) {
      for (const d of node.declarations) {
        const holder = !!d.initializer && holdsFieldValue(d.initializer, scopes);
        const derived = !holder && !!d.initializer && containsEntityFieldRead(d.initializer);
        for (const n of bindingNames(d.name)) scopes.declare(n, holder ? FIELD_HOLDER : derived ? FIELD_DERIVED : 'value');
        if (d.initializer && isLabelKeyedRecord(d.initializer)) report(d, 'label-record');
      }
    }
    if (ts.isBinaryExpression(node) && EQUALITY_OPS.has(node.operatorToken.kind)) {
      const l = unwrap(node.left);
      const r = unwrap(node.right);
      if ((holdsFieldValue(l, scopes) && isEntryLiteral(r) && isLabelLiteral(r.text))
        || (holdsFieldValue(r, scopes) && isEntryLiteral(l) && isLabelLiteral(l.text))) report(node, 'label-literal');
    }
    if (ts.isSwitchStatement(node) && holdsFieldValue(node.expression, scopes)
      && node.caseBlock.clauses.some((c) => ts.isCaseClause(c) && isEntryLiteral(unwrap(c.expression)) && isLabelLiteral(unwrap(c.expression).text))) {
      report(node, 'label-switch');
    }
    const rxUse = regexDecisionOf(node);
    if (rxUse && hasLabelWordRegex(rxUse.rx.getText(sf)) && holdsOrDerivesFieldValue(rxUse.subject, scopes)) {
      report(node, 'label-regex');
    }
    node.forEachChild(visit);
  };

  sf.forEachChild(visit);
  findings.sort((a, b) => a.line - b.line || parUnitesDeCode(a.rule, b.rule));
  return findings;
}

/**
 * Le RETOUR D'UN APPEL comparé à un LITTÉRAL FR — `rangeBandName(d, r, m) === 'Bout portant'`
 * (`engine/combat.ts`, décision de l'Esquive à Bout Portant) : le sujet n'est ni un champ (`x.label`,
 * `scanLabelLiteralCompare`) ni une variable qui en dérive, donc AUCUN des scans ci-dessus ne le
 * voyait — mesuré sur la ligne isolée, `scanLabelLogic` et `scanLabelLiteralCompare` rendent `[]`.
 * Critère STRUCTUREL : égalité dont un côté est un APPEL et l'autre un littéral de FORME libellé
 * (`isLabelLiteral` : majuscule initiale, accent, ou espace) — le pendant par id existe toujours
 * (ici `rangeBandId(...) === 'bout-portant'`).
 * CE QUE CE SCAN NE VOIT PAS : l'appel dont le retour est d'abord posé dans une variable puis comparé
 * (aucun lien de flot ici) ; et il ne juge PAS le retour d'un `t(...)`/`String(...)` (formatage), qui
 * reste une comparaison de texte fabriqué — cf. `FORMATTING_CALLS`.
 * @param {string} relPath @param {string} contenu
 * @returns {{ line: number, detail: string, rule: 'label-call-literal' }[]}
 */
const FORMATTING_CALLS = new Set(['String', 't', 'JSON']);
export function scanCallResultLiteralCompare(relPath, contenu, sourceFile) {
  const sf = sourceFile ?? ast({ rel: relPath, text: contenu });
 const lines = contenu.split('\n');
 const findings = [];
 const seen = new Set();
 const calleeName = (call) => {
  const e = unwrap(call.expression);
  if (ts.isIdentifier(e)) return e.text;
  if (ts.isPropertyAccessExpression(e)) return ts.isIdentifier(e.expression) ? e.expression.text : null;
  return null;
};
 const visit = (node) => {
  if (ts.isBinaryExpression(node) && EQUALITY_OPS.has(node.operatorToken.kind)) {
   const l = unwrap(node.left);
   const r = unwrap(node.right);
   const paire = ts.isCallExpression(l) && isEntryLiteral(r) && isLabelLiteral(r.text) ? l
    : ts.isCallExpression(r) && isEntryLiteral(l) && isLabelLiteral(l.text) ? r
    : null;
   if (paire && !FORMATTING_CALLS.has(calleeName(paire))) {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    if (!seen.has(line)) {
     seen.add(line);
     findings.push({ line, detail: (lines[line - 1] || '').trim(), rule: 'label-call-literal' });
    }
   }
  }
  node.forEachChild(visit);
 };
 sf.forEachChild(visit);
 findings.sort((a, b) => a.line - b.line);
 return findings;
}

// ── Index CONSTRUIT sur un champ d'AFFICHAGE, hors de la couture de chargement (#909) ────────────
// `scanLabelLogic` ne juge que l'INTERROGATION d'une collection par `.label` : la REMPLIR depuis du
// texte y est tolérée (contre-épreuve `NAME_TO_GROUP[norm(t.label)] = …`), la conversion label→id
// étant licite — mais à UN endroit : « Seule couture tolérée : la conversion label→id au CHARGEMENT
// des données, dans `src/data/index.ts` uniquement » (AGENTS.md § Pour TOUT agent). Partout
// ailleurs dans `src/`, la même construction est donc la faute, et elle était MUETTE : le
// `Record` `QUALITY_DESC` (`engine/qualities/describe.ts`) a vécu keyé par LIBELLÉ, bâti par
// `Object.fromEntries(… .map((q) => [q.label, q.desc]))` puis LU via une variable
// (`QUALITY_DESC[key]`) — hors de portée d'un scan syntaxique (cf. LIMITE CONNUE de `scanLabelLogic`).
// La CONSTRUCTION est la seule moitié structurellement visible : c'est elle qu'on vise.
export const DISPLAY_FIELD_NAME_RX = new RegExp('^' + DISPLAY_FIELD + '$');
