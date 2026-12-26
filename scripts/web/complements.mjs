// Sort de la donnée d'une page (`src/data/*.json`) ses longs textes et ses dessins, en un fichier par dataset à côté du
// paquet, que `complement/completer.ts` remet à leur place, et l'index des ids, qui répète les siens : le premier écran
// ne les attend pas. #7810
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const COMPLETER = fileURLToPath(new URL('complement/completer.ts', import.meta.url));

/** Au-delà de ce nombre de caractères, un texte part au complément. */
const LONG = 50;
/** Ce que la donnée dit d'elle-même, de toute longueur, part au complément : l'adresse au livre, la justification. */
const JUSTIFICATIONS = new Set(['descRef', 'maison', 'note']);
/** Ce qui nomme une entrée reste, de toute longueur : l'ouverture de la page le lit. */
const NOMS = new Set(['id', 'label']);
/** Sous ce nombre de caractères sortis, un dataset reste entier : une demande de plus coûterait davantage. */
const PEU = 8_000;
/** Un dataset de la base de jeu. */
const DATASET = /\/src\/data\/[^/]+\.json$/;
/** L'index des ids de la base de jeu, que le régime vivant devance dans une page (`src/data/lecturesDuProcessus.ts`). */
const INDEX_DES_IDS = fileURLToPath(new URL('../../src/data/_ids.generated.ts', import.meta.url));

/** Vide `donnee` de ses longs textes et de ses `JUSTIFICATIONS` ; rend leurs places et leurs valeurs, dans l'ordre. Ce que
 *  la composition d'un catalogue recopie (`composer`) reste en place : les champs d'un objet hors de toute liste, ceux d'une
 *  entrée à variantes (`remplacerLesChamps`) et ses variantes. */
export function sortir(donnee) {
  const places = [], valeurs = [];
  const visiter = (o, chemin, enListe) => {
    const recopiee = Object.hasOwn(o, 'variants');
    const cles = enListe && !recopiee && !Array.isArray(o) ? Object.keys(o).filter((k) => JUSTIFICATIONS.has(k) || (typeof o[k] === 'string' && !NOMS.has(k) && o[k].length > LONG)) : [];
    for (const cle of cles) {
      valeurs.push(o[cle]);
      o[cle] = 0;
    }
    if (cles.length) places.push([chemin, cles]);
    for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object' && !(recopiee && k === 'variants')) visiter(v, [...chemin, Array.isArray(o) ? Number(k) : k], enListe || Array.isArray(o));
  };
  visiter(donnee, [], false);
  return { places, valeurs };
}

/** Les greffons, à la suite de `proseSource` : le premier vide la donnée avant que vite n'en fasse un module, le second
 *  y remet les places. @returns {import('vite').Plugin[]} */
export function complements() {
  const sortis = new Map();
  return [{
    name: 'complements-sortir',
    enforce: 'pre',
    transform(code, id) {
      if (!DATASET.test(id)) return undefined;
      const donnee = JSON.parse(code);
      const { places, valeurs } = sortir(donnee);
      const source = JSON.stringify(valeurs);
      if (source.length < PEU) return undefined;
      sortis.set(id, { places, fichier: this.emitFile({ type: 'asset', name: basename(id), source }) });
      return { code: JSON.stringify(donnee), map: null };
    },
  }, {
    name: 'complements-index-des-ids',
    enforce: 'pre',
    async transform(_code, id) {
      if (id !== INDEX_DES_IDS) return undefined;
      const { IDS_PAR_ESPACE } = await import('../../src/data/_ids.generated.ts');
      const cles = Object.keys(IDS_PAR_ESPACE);
      const fichier = this.emitFile({ type: 'asset', name: 'ids.json', source: JSON.stringify(Object.values(IDS_PAR_ESPACE)) });
      return {
        code: `import { completer } from ${JSON.stringify(COMPLETER)};\nexport const IDS_PAR_ESPACE = /* @__PURE__ */ completer({}, [[[], ${JSON.stringify(cles)}]], import.meta.ROLLUP_FILE_URL_${fichier});`,
        map: null,
      };
    },
  }, {
    name: 'complements-remettre',
    enforce: 'post',
    transform(code, id) {
      const sorti = sortis.get(id);
      if (!sorti) return undefined;
      const donnee = code.replace(/^export default /, 'const donnee = ');
      if (donnee === code) this.error(`Module de donnée inattendu : ${code.slice(0, 80)}`);
      return { code: `import { completer } from ${JSON.stringify(COMPLETER)};\n${donnee}\nexport default /* @__PURE__ */ completer(donnee, JSON.parse(${JSON.stringify(JSON.stringify(sorti.places))}), import.meta.ROLLUP_FILE_URL_${sorti.fichier});`, map: null };
    },
  }];
}
