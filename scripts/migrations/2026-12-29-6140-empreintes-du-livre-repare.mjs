/**
 * Migration #6140 — les adresses de prose dont le passage a été réparé au livre (`scripts/raw/reparer-puces.mjs`)
 * reçoivent l'empreinte du passage réparé. Seul `sum` est réécrit.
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
import { empreinteDe } from '../../src/data/schemas/source/decoupe.ts';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { adressesDuDepot } from '../source/adresses.mjs';
import { lireChapitre } from '../source/lecteur-fs.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DOCUMENTS = ['regles'].map((nom) => `src/data/${nom}.json`);
const EMPREINTES = new Map([
  ['37df1a9cb0147e1d', '522afddc1f7b0fa5'],
  ['e71471fa83a2bba1', '4846a819ef66dad2'],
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
