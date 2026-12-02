// LES MARQUES D'ORIGINE du code des zones (#5509) : la liste que le mur `murs/marques` (`oxlint.config.mjs`)
// refuse au cast, DÉRIVÉE des déclarations — aucune liste écrite à la main.
// Une marque d'origine est un alias de type, une interface ou une classe dont un membre NON optionnel `[S]: …`
// (signature de propriété, ou propriété de classe) est indexé par un `const S: unique symbol` du même fichier,
// déclaré (`declare const`) ou initialisé (`= Symbol(…)`), à toute profondeur de son type.
import { analyserCorpus, typescript } from './dialecte.mjs';
import { RACINES_DES_ZONES } from './couches.mjs';
import { parUnitesDeCode } from './lister.mjs';
import { porteDeTousLesProjets } from './porteDesProjets.mjs';
import { readCorpus } from './sourceCorpus.mjs';

/** Les noms des symboles de marque d'un fichier : ses `const S: unique symbol` de premier niveau, déclarés ou
 *  initialisés (le type `unique symbol` n'annote qu'un `const`). */
function symbolesDeMarque(sf) {
  const ts = typescript();
  const unique = (type) => type && ts.isTypeOperatorNode(type) && type.operator === ts.SyntaxKind.UniqueKeyword;
  return new Set(sf.statements
    .filter((st) => ts.isVariableStatement(st))
    .flatMap((st) => st.declarationList.declarations)
    .filter((d) => ts.isIdentifier(d.name) && unique(d.type))
    .map((d) => d.name.text));
}

/** Le type `n` porte-t-il, à toute profondeur, un membre requis (signature ou propriété de classe) indexé par un symbole de `symboles` ? */
function porteLaMarque(n, symboles) {
  const ts = typescript();
  if ((ts.isPropertySignatureDeclaration(n) || ts.isPropertyDeclaration(n)) && n.postfixToken?.kind !== ts.SyntaxKind.QuestionToken && ts.isComputedPropertyName(n.name)
    && ts.isIdentifier(n.name.expression) && symboles.has(n.name.expression.text)) return true;
  return n.forEachChild((enfant) => porteLaMarque(enfant, symboles) || undefined) ?? false;
}

function marquesDeLArbre(sf) {
  const ts = typescript();
  const symboles = symbolesDeMarque(sf);
  if (symboles.size === 0) return [];
  return sf.statements
    .filter((st) => (ts.isTypeAliasDeclaration(st) || ts.isInterfaceDeclaration(st) || (ts.isClassDeclaration(st) && st.name)) && porteLaMarque(st, symboles))
    .map((st) => st.name.text);
}

/** Les marques d'origine que déclare le texte `texte` du fichier `nomDeFichier`, dans leur ordre de déclaration. */
export function marquesDuTexte(texte, nomDeFichier) {
  for (const { sourceFile } of analyserCorpus([{ rel: nomDeFichier, text: texte }])) return marquesDeLArbre(sourceFile);
  return [];
}

/** Les marques d'origine du code des zones (`RACINES_DES_ZONES`, hors tests et `.d.ts`), sans doublon, triées. */
export function marquesDOrigine() {
  const porteurs = readCorpus(RACINES_DES_ZONES, { exts: ['.ts', '.tsx'], porte: porteDeTousLesProjets })
    .filter((f) => f.text.includes('unique symbol'));
  const noms = new Set();
  for (const { sourceFile } of analyserCorpus(porteurs)) for (const nom of marquesDeLArbre(sourceFile)) noms.add(nom);
  return [...noms].sort(parUnitesDeCode);
}
