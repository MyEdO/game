/**
 * Migration #6140 — les adresses de prose dont le passage a été réparé au livre (`scripts/raw/reparer-puces.mjs`,
 * `scripts/raw/reparer-tables-vides.mjs`) reçoivent l'empreinte du passage réparé. Seul `sum` est réécrit.
 *
 * ENTRÉES :
 *   - les documents de `DOCUMENTS`  (les SEULS écrits)
 *   - `Source/**`                   (les chapitres adressés)
 *
 * `EMPREINTES` : empreinte d'avant → empreinte d'après, relevées par `scripts/source/reparer-adresses.mjs` le
 * 2026-12-29. L'empreinte d'après est RECALCULÉE sur le livre ; une divergence, ou un document hors de son formatage :
 * ARRÊT nominatif (exit 1), AUCUNE écriture. IDEMPOTENT : une empreinte d'après n'est pas une clé.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { empreinteDe } from '../../src/data/schemas/source/decoupe/chapitre.ts';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { adressesDuDepot } from '../source/adresses.mjs';
import { lireChapitre } from '../source/lecteur-fs.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DOCUMENTS = ['activities', 'creatures', 'qualities', 'regles', 'spells', 'traits'].map((nom) => `src/data/${nom}.json`);
const EMPREINTES = new Map([
  ['37df1a9cb0147e1d', '522afddc1f7b0fa5'],
  ['e71471fa83a2bba1', '4846a819ef66dad2'],
  ['0ac039e4856e5351', '6af6fe58c664da17'],
  ['38e2b906af01fe0d', '506b26c3989dd366'],
  ['205c1e2c9f11401b', '420555394fdf7aa0'],
  ['f45392ccb0c8ca9d', 'c3a148e3f1900e98'],
  ['efe85f140db8b85f', 'cd9f56440dcafcb7'],
  ['274ba0789190a9a7', '05751e638b1c8334'],
  ['7074b027bf700e6c', '851ad9b7444d7acc'],
  ['ac11352b5f25ff6e', 'd924b43e57c4dfcf'],
  ['939405d539728eda', '9cc25a2e3704a89b'],
  ['960dfbffdd7fbb08', '7dcaf7fa9edc2497'],
  ['87d5e25ec45ed57b', '96d1185fe7b6968e'],
  ['f723ee7d9ae4cfb4', '80c2011d65c29186'],
  ['cb9b86a067398f95', '04f3a960a5dd51e5'],
  ['e4deb0244e57515d', 'c8899998f20a6073'],
  ['3fb89c8c58179da7', '0c3f5a912a54e17a'],
  ['5239baf344b5c976', 'a703280a92c3a121'],
  ['19ccf380bbd123c3', '00dbea5fd42c259a'],
]);

const arrets = [];
let gestes = 0;
for (const { fichier, id, ref } of adressesDuDepot(['src/data'], ROOT)) {
  for (const part of ref.parts) {
    const apres = EMPREINTES.get(part.sum);
    if (!apres) continue;
    if (!DOCUMENTS.includes(fichier)) arrets.push(`${fichier} › ${id} : document hors de la migration`);
    const chapitre = lireChapitre(ref.book, ref.ch);
    const lue = chapitre && empreinteDe(chapitre, part);
    if (lue !== apres) arrets.push(`${fichier} › ${id} : le livre rend ${JSON.stringify(lue)}, attendu ${apres}`);
    gestes += 1;
  }
}

const sorties = DOCUMENTS.map((fichier) => {
  const brut = readFileSync(join(ROOT, fichier), 'utf8');
  const doc = JSON.parse(brut, (cle, valeur) => (cle === 'sum' ? EMPREINTES.get(valeur) ?? valeur : valeur));
  if (brut !== serializeDataset(JSON.parse(brut))) arrets.push(`${fichier} : forme non canonique`);
  return { chemin: join(ROOT, fichier), brut, texte: serializeDataset(doc) };
});

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
for (const { chemin, brut, texte } of sorties) if (texte !== brut) writeFileSync(chemin, texte, 'utf8');
console.log(`migration 6140 (empreintes du livre réparé) : ${gestes} geste(s).`);
