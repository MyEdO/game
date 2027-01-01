// Sort de la donnée d'une page (`src/data/*.json`, livre de sa `composition.json`) ses longs textes et ses dessins, et du paquet de sa campagne
// (`<id>-projet.json`) ses scènes, sa carte et son narratif, du document d'une ville ses secteurs, en un fichier par module de donnée à côté du code, que `complement/completer.ts` remet à leur place : le premier écran ne les attend pas. #7810
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const COMPLETER = fileURLToPath(new URL('complement/completer.ts', import.meta.url));

/** Au-delà de ce nombre de caractères, un texte part au complément. */
const LONG = 40;
/** Ce que la donnée dit d'elle-même, de toute longueur, part au complément : l'adresse au livre, la justification. */
const JUSTIFICATIONS = new Set(['alsoIn', 'descRef', 'maison', 'note', 'provenanceDesMilieux']);
/** Ce que la page ne lit qu'en dessinant un décor, en habillant ou en nommant un personnage, en jouant une issue, en tirant sur une table ou en bâtissant une fiche, de toute longueur, part au complément. */
const A_LA_DEMANDE = new Set(['consequence', 'primitives', 'pieces', 'variantesPieces', 'couleurs', 'maleFirstNames', 'femaleFirstNames', 'lastNames', 'effects', 'flow', 'ops', 'skills', 'traits', 'trappings', 'entries', 'talents', 'optionals', 'surincantation']);
/** Ce qui nomme une entrée reste, de toute longueur : l'ouverture de la page le lit. */
const NOMS = new Set(['id', 'label']);
/** Une lame de la garde-robe reste entière : l'écran titre peint l'épée de la partie neuve (`navigation/nouvelle-partie`, `hotes/pions/objetsPeints.ts`). */
const seLitAuTitre = (o) => o.port === 'lame';
/** Les rangées d'une table de Critiques restent : l'ouverture de la page les indexe. */
const INDEXEE = 'criticals';
/** Sous ce nombre de caractères sortis, un dataset reste entier : une demande de plus coûterait davantage. */
const PEU = 8_000;
/** Ce que la donnée porte à la place d'une valeur sortie, le seul poids qu'elle y laisse. */
export const MARQUE = '\x7f';
/** Un dataset de la base de jeu. */
const DATASET = /\/src\/data\/[^/]+\.json$/;
/** La composition d'un projet, dont le livre s'ajoute aux datasets de la base. */
const COMPOSITION = /\/projets\/[^/]+\/composition\.json$/;
/** Les documents dont l'ouverture de la page ne lit que l'identité, et ce qu'ils portent de plus : le paquet d'une campagne livrée (`campagneDuPaquet`) et une ville. */
export const CORPS = [
  { document: /-projet\.json$/, cles: new Set(['scenes', 'worldMap', 'narratif']) },
  { document: /\/src\/scenes\/villes\/[^/]+\.json$/, cles: new Set(['secteurs']) },
];
const corpsDe = (id) => CORPS.find(({ document }) => document.test(id))?.cles;

/** Vide `donnee` de ses longs textes, de ses `JUSTIFICATIONS` et de ce qui se lit `A_LA_DEMANDE`, une `MARQUE` à leur place ; rend leurs
 *  valeurs, dans l'ordre où `completer` relit les marques : celles d'un objet ou d'une liste, puis celles de ses enfants. Un objet hors de
 *  toute liste reste entier : la composition d'un catalogue le recopie en le lisant (`composer`). */
export function sortir(donnee) {
  const valeurs = [];
  const visiter = (o, enListe) => {
    const cles = enListe && !seLitAuTitre(o) ? Object.keys(o).filter((k) => o[k] !== null && (JUSTIFICATIONS.has(k) || (A_LA_DEMANDE.has(k) && !(k === 'entries' && o.type === INDEXEE)) || (typeof o[k] === 'string' && !NOMS.has(k) && o[k].length > LONG))) : [];
    for (const cle of cles) {
      valeurs.push(o[cle]);
      o[cle] = MARQUE;
    }
    for (const v of Object.values(o)) if (v && typeof v === 'object') visiter(v, enListe || Array.isArray(o));
  };
  visiter(donnee, false);
  return valeurs;
}

/** `sortir` d'un document dont le `corps` part entier, sous les clés qu'il nomme. */
export function sortirLeCorps(document, corps) {
  const cles = Object.keys(document).filter((cle) => corps.has(cle));
  const valeurs = cles.map((cle) => document[cle]);
  for (const cle of cles) document[cle] = MARQUE;
  return valeurs;
}

/** Les greffons, à la suite de `proseSource` : le premier vide la donnée avant que vite n'en fasse un module, le second
 *  y remet les valeurs. @returns {import('vite').Plugin[]} */
export function complements() {
  const sortis = new Map();
  return [{
    name: 'complements-sortir',
    enforce: 'pre',
    transform(code, id) {
      const corps = corpsDe(id);
      if (!DATASET.test(id) && !COMPOSITION.test(id) && !corps) return undefined;
      const donnee = JSON.parse(code);
      const valeurs = corps ? sortirLeCorps(donnee, corps) : sortir(COMPOSITION.test(id) ? donnee.livre : donnee);
      const source = JSON.stringify(valeurs);
      if (source.length < PEU) return undefined;
      sortis.set(id, this.emitFile({ type: 'asset', name: basename(id), source }));
      return { code: JSON.stringify(donnee), map: null };
    },
  }, {
    name: 'complements-remettre',
    enforce: 'post',
    transform(code, id) {
      const fichier = sortis.get(id);
      if (!fichier) return undefined;
      const donnee = code.replace(/^export default /, 'const donnee = ');
      if (donnee === code) this.error(`Module de donnée inattendu : ${code.slice(0, 80)}`);
      return { code: `import { completer } from ${JSON.stringify(COMPLETER)};\n${donnee}\nexport default /* @__PURE__ */ completer(donnee, ${JSON.stringify(MARQUE)}, import.meta.ROLLUP_FILE_URL_${fichier});`, map: null };
    },
  }];
}

/** Un module de schéma. */
const SCHEMA = /\/src\/data\/schemas\/.*\.ts$/;
/** Une aide d'atelier d'un champ ou d'une valeur (`MetaChamp.hint`), écrite en toutes lettres. */
const AIDE = /\bhint: (?:'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"),?/g;
/** Le greffon qui retire des schémas leurs aides d'atelier, qu'aucune page ne lit. @returns {import('vite').Plugin} */
export const sansAidesDAtelier = () => ({
  name: 'sans-aides-d-atelier',
  enforce: 'pre',
  transform: (code, id) => (SCHEMA.test(id) ? { code: code.replace(AIDE, ''), map: null } : undefined),
});

/** Les fonctions que `basis_transcoder.js` (embind) assemble en texte, qu'une page sous politique de sécurité refuse d'évaluer : du début
 *  à la fin de leur assemblage, puis les mêmes écrites. L'une appelle le transcodeur, l'autre en reçoit les appels. */
const ASSEMBLEES = [{
  de: 'let[args,invokerFnBody]=createJsInvoker(', a: 'var invokerFn=newFunc(Function,args)(...closureArgs);',
  ecrite: `var premier=isClassMethodFunc?1:2;var invokerFn=function(...args){
if(args.length!==argCount-2)throwBindingError("function "+humanName+" called with "+args.length+" arguments, expected "+(argCount-2));
var destructors=needsDestructorStack?[]:null,recus=isClassMethodFunc?[this,...args]:args;
var passes=recus.map((recu,i)=>argTypes[i+premier]["toWireType"](destructors,recu)),rv=cppInvokerFunc(cppTargetFunc,...passes);
if(destructors)runDestructors(destructors);else passes.forEach((passe,i)=>argTypes[i+premier].destructorFunction?.(passe));
if(returns)return argTypes[0]["fromWireType"](rv)};`,
}, {
  de: 'var functionBody=`return function (obj, func, destructorsRef, args) {', a: 'var invokerFunction=newFunc(Function,params)(...args);',
  ecrite: `var invokerFunction=function(obj,func,destructorsRef,args){
var recus=types.map(type=>{var recu=type["readValueFromPointer"](args);args+=type["argPackAdvance"];return recu});
var rv=kind===1?new func(...recus):kind===0?func.call(obj,...recus):func.call(...recus);
if(!retType.isVoid)return emval_returnValue(retType,destructorsRef,rv)};`,
}];

/** Le transcodeur `source` sans évaluation de texte. */
export function sansEvaluation(source) {
  for (const { de, a, ecrite } of ASSEMBLEES) {
    const debut = source.indexOf(de), fin = source.indexOf(a, debut);
    if (debut < 0 || fin < 0) throw new Error(`basis_transcoder.js a changé, « ${de} » introuvable.`);
    source = source.slice(0, debut) + ecrite + source.slice(fin + a.length);
  }
  return source;
}

/** Les fichiers du transcodeur, dans three. */
const BASIS = fileURLToPath(new URL('../../node_modules/three/examples/jsm/libs/basis', import.meta.url));

/** Le greffon qui dépose à côté du code le transcodeur des textures compressées (`hotes/immersion/texturesCompressees.ts`), que seule une
 *  page qui en sert demande ; vite l'embarquerait dans le paquet. #7374 @returns {import('vite').Plugin} */
export const transcodeur = () => ({
  name: 'transcodeur',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('/three/examples/jsm/loaders/KTX2Loader.js')) return undefined;
    return { code: code.replaceAll(/new URL\( '\.\.\/libs\/basis\/([^']+)', import\.meta\.url \)\.toString\(\)/g, (_, name) => {
      const lu = readFileSync(join(BASIS, name)), source = name.endsWith('.js') ? sansEvaluation(lu.toString()) : lu;
      return `import.meta.ROLLUP_FILE_URL_${this.emitFile({ type: 'asset', name, source })}`;
    }), map: null };
  },
});
