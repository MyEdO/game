/**
 * Migration #5892 L1b — la race devient une entité à document : `names.json` devient `races.json`, et
 * chaque document y prend le type `races`, le nom de base de son dataset, et `individu`, le libellé singulier d'un
 * individu de sa race, repris à l'identique des clés `espece.individu.<id>` du catalogue de messages qui sortent.
 *
 * Chaque document est recopié tel quel, seuls son `type` et son `individu` changent : id, libellé, provenance,
 * noms et sous-tables passent à l'octet près. Les ids ne changent pas : `species.json › refChar`, les
 * `ReferenceDeCouleur { colonne }` et les autres références à une race restent valides.
 *
 * ENTRÉES : `src/data/names.json` (lu puis SUPPRIMÉ), `src/data/races.json` (écrit) — seuls documents lus et
 * écrits.
 *
 * MARQUEUR D'IDEMPOTENCE : l'existence des fichiers. `names.json` présent et pas de `races.json` = migration ;
 * `names.json` absent = rejeu, aucune écriture, sortie 0. ARRÊT nominatif (sortie 1), AUCUNE écriture : les deux
 * fichiers présents, un `names.json` non canonique, une racine qui n'est pas une liste, un document d'un autre type
 * que `names`, une race sans libellé d'individu dans `INDIVIDU`.
 */
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const AVANT = join(RACINE, 'src/data/names.json');
const APRES = join(RACINE, 'src/data/races.json');

/** Les valeurs des clés `espece.individu.<id>` de `src/i18n/messages/fr.ts` avant la migration. */
const INDIVIDU = {
  humain: 'Humain',
  halfling: 'Halfling',
  nain: 'Nain',
  gnome: 'Gnome',
  ogre: 'Ogre',
  'haut-elfe': 'Haut elfe',
  'elfe-sylvain': 'Elfe sylvain',
};

function arreter(message) {
  console.error(`Migration #5892 L1b, aucune écriture : ${message}`);
  process.exit(1);
}

if (!existsSync(AVANT)) {
  console.log('Migration #5892 L1b : no-op (names.json déjà renommé en races.json).');
  process.exit(0);
}
if (existsSync(APRES)) arreter('names.json et races.json coexistent');

const brut = readFileSync(AVANT, 'utf8');
const documents = JSON.parse(brut);
if (serializeDataset(documents) !== brut) arreter('names.json : forme non canonique');
if (!Array.isArray(documents)) arreter('names.json : la racine n\'est pas une liste de documents');
const etrangers = documents.filter((d) => d.type !== 'names').map((d) => d.id);
if (etrangers.length) arreter(`names.json : document(s) d'un autre type que « names » : ${etrangers.join(', ')}`);

const sansIndividu = documents.filter((d) => !Object.hasOwn(INDIVIDU, d.id)).map((d) => d.id);
if (sansIndividu.length) arreter(`names.json : race(s) sans libellé d'individu : ${sansIndividu.join(', ')}`);

writeFileSync(APRES, serializeDataset(documents.map(({ id, type: _type, label, ...reste }) => ({ id, type: 'races', label, individu: INDIVIDU[id], ...reste }))), 'utf8');
unlinkSync(AVANT);
console.log(`Migration #5892 L1b : names.json → races.json, ${documents.length} document(s) de type « races ».`);
