// Sort de la donnée d'une page (`src/data/*.json`, livre de sa `composition.json`) ses longs textes et ses dessins, et du paquet de sa campagne
// (`<id>-projet.json`) ses scènes, sa carte et son narratif, du document d'une ville ses secteurs, en un fichier par module de donnée à côté du code, que `complement/completer.ts` remet à leur place : le premier écran ne les attend pas. #7810
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const COMPLETER = fileURLToPath(new URL('complement/completer.ts', import.meta.url));

/** Au-delà de ce nombre de caractères, un texte part au complément. */
const LONG = 40;
/** Ce que la donnée dit d'elle-même, de toute longueur, part au complément : l'adresse au livre, la justification. */
const JUSTIFICATIONS = new Set(['alsoIn', 'descRef', 'maison', 'note', 'provenanceDesMilieux']);
/** Ce que la page ne lit qu'en dessinant un décor, en habillant ou en nommant un personnage ou en jouant une issue, de toute longueur, part au complément. */
const A_LA_DEMANDE = new Set(['consequence', 'primitives', 'pieces', 'variantesPieces', 'couleurs', 'maleFirstNames', 'femaleFirstNames', 'lastNames']);
/** Ce qui nomme une entrée reste, de toute longueur : l'ouverture de la page le lit. */
const NOMS = new Set(['id', 'label']);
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
    const cles = enListe ? Object.keys(o).filter((k) => o[k] !== null && (JUSTIFICATIONS.has(k) || A_LA_DEMANDE.has(k) || (typeof o[k] === 'string' && !NOMS.has(k) && o[k].length > LONG))) : [];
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
