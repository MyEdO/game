/**
 * #6643 — une seule forme d'un Test au choix : son sujet, puis ses autres voies (`ou`), chacune sans Difficulté quand elle a celle du Test.
 *
 *   `activities.json` `tests: [A, B]`, ses variantes            `test: { …A, ou: [B] }`
 *   `activities.json` `tests: [A, B, C]`, `combined: true`      `test: { …A, ou: [B] }`, `combined: C`. ADE II 28 l.19, l.46
 *   `spells.json` `impactDiffere.tests`                         `test`
 *   op `testDAgir` `tests`                                      `test`
 *   `regles.json` `effondrement.degagement.voies`               `test`
 *   `regles.json` `courseComplexe.relancer: [A, B]`             `{ …A, ou: [B] }`
 *   `methodes-d-intrigue.json` `tactiques[].tests`              `test`
 *
 * ENTRÉES : les documents JSON de `src/data/`, de `projets/` et des textes d'ops qu'une migration passée pose. IDEMPOTENT : une forme déjà neuve reste ; FAIL-FAST avant toute
 * écriture sur un formatage non canonique.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));

/** Les Tests `liste` en un seul, ses voies sans la Difficulté qu'elles partagent avec lui. */
const enUnTest = ([premier, ...autres]) => ({
  ...premier,
  ...(autres.length ? { ou: autres.map(({ difficulty, ...sujet }) => ({ ...sujet, ...(difficulty === premier.difficulty ? {} : { difficulty }) })) } : {}),
});

/** `o`, sa clé `cle` remplacée sur place par les `champs`. */
const enPlace = (o, cle, champs) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => (k === cle ? Object.entries(champs) : [[k, v]])));

const estUneActivite = (o) => o.type === 'activities' && Array.isArray(o.tests);
function activite(o) {
  const { tests } = o;
  if (o.combined !== true) return enPlace(o, 'tests', { test: enUnTest(tests) });
  const { ou: [commun] } = enUnTest([tests[0], tests.at(-1)]);
  return enPlace(enPlace(o, 'tests', { test: enUnTest(tests.slice(0, -1)) }), 'combined', { combined: commun });
}

/** L'objet `o` à la forme neuve, ses enfants déjà réécrits. */
function reecrire(o) {
  if (o.type === 'activities') {
    const variants = o.variants?.map((v) => (Array.isArray(v.tests) ? enPlace(v, 'tests', { test: enUnTest(v.tests) }) : v));
    const neuve = variants ? enPlace(o, 'variants', { variants }) : o;
    return estUneActivite(neuve) ? activite(neuve) : neuve;
  }
  if (o.op === 'testDAgir' && Array.isArray(o.tests)) return enPlace(o, 'tests', { test: enUnTest(o.tests) });
  if (Array.isArray(o.impactDiffere?.tests)) return { ...o, impactDiffere: enPlace(o.impactDiffere, 'tests', { test: enUnTest(o.impactDiffere.tests) }) };
  if (Array.isArray(o.degagement?.voies)) return { ...o, degagement: enPlace(o.degagement, 'voies', { test: enUnTest(o.degagement.voies) }) };
  if (Array.isArray(o.relancer)) return enPlace(o, 'relancer', { relancer: enUnTest(o.relancer) });
  if (Array.isArray(o.tactiques) && o.complexites) return { ...o, tactiques: o.tactiques.map((t) => (Array.isArray(t.tests) ? enPlace(t, 'tests', { test: enUnTest(t.tests) }) : t)) };
  return o;
}
const partout = (v) => (Array.isArray(v) ? v.map(partout)
  : v && typeof v === 'object' ? reecrire(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, partout(x)]))) : v);

const fichiers = ['src/data', 'projets', 'scripts/migrations/entrees'].filter((dossier) => fs.existsSync(`${RACINE}${dossier}`))
  .flatMap((dossier) => fs.readdirSync(`${RACINE}${dossier}`, { recursive: true }).filter((f) => f.endsWith('.json')).map((f) => `${dossier}/${f}`));
/** Le format d'un dataset, celui du livre d'un projet, et celui des entrées d'une migration. */
const FORMATS = [serializeDataset, ...[1, 2].map((retrait) => (doc) => `${JSON.stringify(doc, null, retrait)}\n`)];
const ecrits = [];
for (const fichier of fichiers) {
  const texte = fs.readFileSync(`${RACINE}${fichier}`, 'utf8'), avant = JSON.parse(texte), neuf = partout(avant);
  if (JSON.stringify(neuf) === JSON.stringify(avant)) continue;
  const format = FORMATS.find((f) => f(avant) === texte);
  if (!format) throw new Error(`${fichier} : formatage non canonique`);
  ecrits.push([fichier, format(neuf)]);
}
for (const [fichier, neuf] of ecrits) { fs.writeFileSync(`${RACINE}${fichier}`, neuf); console.log(`ÉCRIT — ${fichier}`); }
if (!ecrits.length) console.log('RIEN À FAIRE — tous les Tests au choix sont à la forme neuve.');
