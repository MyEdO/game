/**
 * Migration #5892 L1a — les tables de création lues par race entrent dans le document de leur race (`names.json`).
 *
 * LDB 05 l.596-787, l.709-711, l.726-728, l.744-754, l.758-768 ; NADJ 15 l.57, l.80, l.86-92, l.98-104, l.112 ;
 * ADE II 02 l.278, l.286-297, l.305-311, l.315, l.327 ; LDB 05 l.594-699 ; NADJ 15 l.63-72 ; ADE II 02 l.334-382.
 *
 * Chaque document de race reçoit `age` et `taille` (`{ dice, source }`, le dé de sa colonne de `details.json`) et
 * `eyes` et `hairs` (`{ source, entries }`, ses rangées : l'id de la rangée du tableau, la couleur de sa colonne en
 * libellé, sa fourchette propre à la race ou celle du tableau, `choixLibre` quand la colonne laisse choisir).
 * `details.json` perd `age` et `taille` ; sa `source` couvre ses textes du LDB et ses `alsoIn` citent la prose des
 * suppléments qu'il porte. `eyes.json` et `hairs.json` ne gardent que leur enveloppe et le dé du tableau, en
 * sous-tirage `tirage`. Les ids de rangée sont gardés : les `ReferenceDeCouleur { id, colonne }`
 * persistées restent valides.
 *
 * Chaque document de race reçoit aussi la provenance de ses listes de noms, à sa racine : la `source` du livre
 * qui les imprime, ou la raison `maison` d'une banque choisie par l'application.
 *
 * Entrées : src/data/names.json (src/data/races.json depuis 2026-12-04-5892-race-entite.mjs), src/data/details.json, src/data/eyes.json, src/data/hairs.json (lues et écrites).
 *
 * Rejouée sur l'arbre migré : no-op byte-identique, sortie 0. ARRÊT nominatif (sortie 1), AUCUNE écriture : un
 * fichier non canonique, un état à moitié migré, une race sans colonne, une colonne sans race, un `alsoIn` inattendu,
 * une race sans provenance de noms connue, des documents de race dont une partie seulement porte la sienne.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));

const LDB = 'livre-de-base';
const NADJ = 'nuits-agitees-et-dures-journees';
const ADE2 = 'archives-de-l-empire-2';
const RACES_DU_LDB = ['humain', 'halfling', 'nain', 'haut-elfe', 'elfe-sylvain'];

/** La `source` de chaque sous-table, par race. */
const SOURCES = {
  age: { ldb: { book: LDB, page: 39, note: 'LDB 05 l.709-711' }, gnome: { book: NADJ, page: 89, note: 'NADJ 15 l.80' }, ogre: { book: ADE2, page: 21, note: 'ADE II 02 l.278' } },
  taille: { ldb: { book: LDB, page: 39, note: 'LDB 05 l.726-728' }, gnome: { book: NADJ, page: 89, note: 'NADJ 15 l.112' }, ogre: { book: ADE2, page: 21, note: 'ADE II 02 l.315' } },
  eyes: { ldb: { book: LDB, page: 40, note: 'LDB 05 l.744-754' }, gnome: { book: NADJ, page: 89, note: 'NADJ 15 l.86-92' }, ogre: { book: ADE2, page: 21, note: 'ADE II 02 l.286-297' } },
  hairs: {
    ldb: { book: LDB, page: 40, note: 'LDB 05 l.758-768' },
    gnome: { book: NADJ, page: 89, note: 'NADJ 15 l.98-104 ; la couleur « Bond doré » (rangée « auburn ») est le verbatim source, coquille probable conservée (règle 5)' },
    ogre: { book: ADE2, page: 21, note: 'ADE II 02 l.305-311' },
  },
};
const sourceDe = (table, race) => SOURCES[table][RACES_DU_LDB.includes(race) ? 'ldb' : race];

/** La note de `eyes.json` et de `hairs.json` : la colonne du dé du tableau. */
const NOTES_DU_DE = {
  'eyes.json': 'LDB 05 l.744',
  'hairs.json': 'LDB 05 l.758',
};

/** Les `alsoIn` de `details.json` à l'entrée : les quatre passages de l'âge et de la taille du gnome et de l'ogre. */
const ALSO_IN_DE_L_AGE_ET_DE_LA_TAILLE = ['NADJ 15 l.80', 'NADJ 15 l.112', 'ADE II 02 l.278', 'ADE II 02 l.315'];

/** La `source` de `details.json` : ses textes du LDB, du Nom aux Ambitions. */
const SOURCE_DES_DETAILS = { book: LDB, page: 37, note: 'LDB 05 l.596-787' };

/** Les `alsoIn` de `details.json` à la sortie : chaque texte d'un supplément qu'il porte, sa prose pour `quote`. */
const ALSO_IN_DES_DETAILS = [
  { book: NADJ, page: 88, note: 'NADJ 15 l.57', quote: "Les gnomes ont généralement un prénom et un nom de clan, même si ceux qui sont intégrés dans d'autres cultures peuvent se conformer aux pratiques locales en la matière." },
  { book: NADJ, page: 89, note: 'NADJ 15 l.80', quote: "La durée de vie naturelle des gnomes est d'environ 500 ans, bien que peu atteignent cet âge." },
  { book: NADJ, page: 89, note: 'NADJ 15 l.112', quote: 'Les gnomes mesurent en moyenne 1,15 m, ce qui les rend à peine plus grands que les halflings, mais un peu plus petits que la plupart des nains.' },
  { book: ADE2, page: 21, note: 'ADE II 02 l.278', quote: "Bien que l'espérance de vie naturelle des ogres soit d'environ 120 ans, très peu d'entre eux meurent de vieillesse." },
  { book: ADE2, page: 21, note: 'ADE II 02 l.315', quote: "En moyenne, les ogres mâles mesurent plus de 2,75 m et les femelles sont à peine plus petites. Il convient de préciser que culturellement, la taille ne signifie pas grand-chose pour un ogre. C'est le poids qui compte : plus il est lourd, mieux c'est." },
  { book: ADE2, page: 21, note: 'ADE II 02 l.327', quote: "De nombreux ogres impériaux portent des noms propres à l'Empire, qu'ils ont adoptés des noms typiques de l'Empire." },
];

const CHAMPS_DE_RACE = ['age', 'taille', 'eyes', 'hairs'];
/** Le nom que `2026-12-27-1463-un-nom-par-notion-reste.mjs` donne à ces champs. */
const NOM_SUIVANT = { eyes: 'yeux', hairs: 'cheveux' };

/** La provenance des listes de noms de chaque race : `source` ou `maison`, jamais les deux. */
const PROVENANCE_DES_NOMS = {
  humain: { maison: 'Listes de prénoms et de noms de famille choisies par l’application ; le livre n’en imprime que des exemples (LDB 05 l.594-607).' },
  halfling: { maison: 'Listes de prénoms et de noms de clan choisies par l’application ; le livre n’en imprime que des exemples (LDB 05 l.683-699).' },
  'haut-elfe': { maison: 'Listes de prénoms et d’épithètes choisies par l’application ; le livre propose un générateur et des exemples (LDB 05 l.647-679).' },
  'elfe-sylvain': { maison: 'Listes de prénoms et d’épithètes choisies par l’application ; le livre propose un générateur et des exemples (LDB 05 l.647-679).' },
  nain: { maison: 'Listes de prénoms choisies par l’application, le livre n’en imprimant que des exemples (LDB 05 l.613-619) ; suffixes patronymiques du livre (LDB 05 l.621-631).' },
  gnome: { source: { book: NADJ, page: 88, note: 'NADJ 15 l.63-72' } },
  ogre: { source: { book: ADE2, page: 22, note: 'ADE II 02 l.334-382' } },
};
const porteSaProvenance = (r) => Object.hasOwn(r, 'source') || Object.hasOwn(r, 'maison');

/** Les documents de race, chacun à la provenance de ses noms posée après son libellé ; `null` si tous la portent. */
function provenancesPosees(races) {
  const portees = races.filter(porteSaProvenance).length;
  if (portees === races.length) return null;
  exiger(portees === 0, 'état à moitié migré : une partie seulement des documents de race porte la provenance de ses noms');
  return races.map(({ id, type, label, ...reste }) => {
    exiger(PROVENANCE_DES_NOMS[id], `names.json › ${id} : aucune provenance de noms connue`);
    return { id, type, label, ...PROVENANCE_DES_NOMS[id], ...reste };
  });
}

function exiger(condition, message) {
  if (!condition) throw new Error(message);
}

function lire(fichier) {
  const chemin = join(RACINE, 'src/data', fichier);
  const brut = readFileSync(chemin, 'utf8');
  const doc = JSON.parse(brut);
  exiger(serializeDataset(doc) === brut, `${fichier} : forme non canonique`);
  return { fichier, chemin, brut, doc };
}

function rangeesDeLaRace(table, race, fichier) {
  return table.entries.map((r) => {
    const label = r.color?.[race];
    exiger(typeof label === 'string' && label.length > 0, `${fichier} › ${r.id} : aucune couleur pour la race « ${race} »`);
    const plage = r.plageParRace?.[race] ?? { min: r.min, max: r.max };
    return { id: r.id, label, min: plage.min, max: plage.max, ...(r.choixLibrePour?.includes(race) ? { choixLibre: true } : {}) };
  });
}

function preparer() {
  const noms = lire(existsSync(join(RACINE, 'src/data/names.json')) ? 'names.json' : 'races.json');
  const details = lire('details.json');
  const tables = { eyes: lire('eyes.json'), hairs: lire('hairs.json') };
  exiger(Array.isArray(noms.doc), 'names.json : la racine n\'est pas une liste de documents');

  const migrees = noms.doc.filter((r) => CHAMPS_DE_RACE.every((c) => Object.hasOwn(r, c) || Object.hasOwn(r, NOM_SUIVANT[c] ?? c)));
  const anciennes = [Object.hasOwn(details.doc, 'age'), Object.hasOwn(details.doc, 'taille'), ...Object.values(tables).map((t) => Object.hasOwn(t.doc, 'entries'))];
  if (migrees.length === noms.doc.length && anciennes.every((a) => !a)) {
    const nomsAvecProvenance = provenancesPosees(noms.doc);
    return nomsAvecProvenance && [{ fichier: noms.fichier, chemin: noms.chemin, texte: serializeDataset(nomsAvecProvenance) }];
  }
  exiger(migrees.length === 0 && anciennes.every(Boolean), 'état à moitié migré : documents de race porteurs, ou tables encore porteuses, mais pas tous');

  const races = noms.doc.map((r) => r.id);
  for (const [nom, record] of [['details.json › age', details.doc.age], ['details.json › taille', details.doc.taille]]) {
    const cles = Object.keys(record);
    exiger(cles.length === races.length && races.every((race) => cles.includes(race)), `${nom} : les colonnes (${cles.join(', ')}) ne sont pas les races de names.json (${races.join(', ')})`);
  }
  for (const race of races) for (const table of CHAMPS_DE_RACE) exiger(sourceDe(table, race), `${table} › ${race} : aucune source connue`);
  const citesAlsoIn = (details.doc.alsoIn ?? []).map((a) => a.note);
  exiger(isDeepStrictEqual(citesAlsoIn, ALSO_IN_DE_L_AGE_ET_DE_LA_TAILLE), `details.json › alsoIn inattendu : ${citesAlsoIn.join(', ')}`);

  const nomsMigres = noms.doc.map((r) => ({
    ...r,
    age: { dice: details.doc.age[r.id], source: sourceDe('age', r.id) },
    taille: { dice: details.doc.taille[r.id], source: sourceDe('taille', r.id) },
    eyes: { source: sourceDe('eyes', r.id), entries: rangeesDeLaRace(tables.eyes.doc, r.id, 'eyes.json') },
    hairs: { source: sourceDe('hairs', r.id), entries: rangeesDeLaRace(tables.hairs.doc, r.id, 'hairs.json') },
  }));
  const { id, type, label, source: _source, alsoIn: _alsoIn, age: _age, taille: _taille, ...detailsPropres } = details.doc;
  const detailsMigres = { id, type, label, source: SOURCE_DES_DETAILS, alsoIn: ALSO_IN_DES_DETAILS, ...detailsPropres };
  const tablesMigrees = Object.values(tables).map(({ fichier, chemin, doc }) => {
    const { entries: _entries, die, source, ...enveloppe } = doc;
    return { fichier, chemin, texte: serializeDataset({ ...enveloppe, source: { ...source, note: NOTES_DU_DE[fichier] }, tirage: { die } }) };
  });
  return [
    { fichier: noms.fichier, chemin: noms.chemin, texte: serializeDataset(provenancesPosees(nomsMigres) ?? nomsMigres) },
    { fichier: details.fichier, chemin: details.chemin, texte: serializeDataset(detailsMigres) },
    ...tablesMigrees,
  ];
}

let ecritures;
try {
  ecritures = preparer();
} catch (e) {
  console.error(`Migration #5892 L1a, aucune écriture : ${e.message}`);
  process.exit(1);
}

for (const e of ecritures ?? []) writeFileSync(e.chemin, e.texte, 'utf8');
console.log(`Migration #5892 L1a : ${ecritures?.length ?? 0} document(s) réécrit(s)${ecritures ? ` (${ecritures.map((e) => e.fichier).join(', ')})` : ''}.`);
