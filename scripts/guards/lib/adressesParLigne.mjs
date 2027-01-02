/** Une adresse par numéro de ligne : la clé, l'exemption, l'ancre comparée. */
import * as ts from 'typescript/ast';
import { estAppelDeclare, sansEnveloppe } from './liaisonsDuProgramme.mjs';

// Clôture statique chargeable sous un Node refusé : scripts/node-requis.mjs (#1801).
export const { echapperRegex } = await import('../../../src/lib/regex.ts');

/** Nom d'une clé de propriété (identifiant, chaîne, clé calculée littérale). `null` si dynamique.
 * @param {ts.PropertyName | undefined} name @returns {string | null} */
export function keyName(name) {
  if (!name) return null;
  if (ts.isIdentifier(name) || ts.isStringLiteral(name)) return name.text;
  if (ts.isComputedPropertyName(name) && ts.isStringLiteralLikeNode(name.expression)) return name.expression.text;
  return null;
}

/** L'appel `<récepteur>.<méthode>(…)` : son récepteur et ses arguments, ou `null` si `n` n'est pas un
 *  appel de cette méthode. @param {ts.Node} n @param {string} methode
 * @returns {{ recepteur: ts.Expression, args: ts.NodeArray<ts.Expression> } | null} */
export function appelDeMethode(n, methode) {
  if (!ts.isCallExpression(n) || !ts.isPropertyAccessExpression(n.expression) || n.expression.name.text !== methode) return null;
  return { recepteur: n.expression.expression, args: n.arguments };
}

export const EGALITES_SEULES = [ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken];

/** Les opérandes d'une chaîne `a <op> b <op> …` (`||` par défaut), à plat. @param {ts.Expression} e
 *  @param {ts.SyntaxKind} [op] @returns {ts.Expression[]} */
export function operandesOu(e, op = ts.SyntaxKind.BarBarToken) {
  const x = sansEnveloppe(e);
  return ts.isBinaryExpression(x) && x.operatorToken.kind === op ? [...operandesOu(x.left, op), ...operandesOu(x.right, op)] : [x];
}

/** `n` est-il un MAILLON d'une chaîne `op` englobante (parenthèses traversées) ? La chaîne se juge à sa
 *  racine, une fois. @param {ts.Node} n @param {ts.SyntaxKind} op @returns {boolean} */
export function maillonDeChaine(n, op) {
  let p = n.parent;
  while (p && ts.isParenthesizedExpression(p)) p = p.parent;
  return !!p && ts.isBinaryExpression(p) && p.operatorToken.kind === op;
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
 * @returns {import('./sondeDeVie.mjs').Construction & { indice: (texte: string) => boolean }}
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
export const mots = (noms) => `\\b(?:${[...noms].join('|')})\\b`;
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
