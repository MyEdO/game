/**
 * Migration #7590 — les adresses de prose dont le passage portait une puce lue « 0 » reçoivent l'empreinte du passage
 * réparé (`scripts/raw/reparer-puces.mjs`, `scripts/raw/corriger-livre.mjs`). Seul `sum` est réécrit.
 *
 * ENTRÉES :
 *   - les documents de `DOCUMENTS`  (les SEULS écrits)
 *   - `Source/**`                   (les chapitres adressés)
 *
 * `EMPREINTES` : empreinte d'avant → empreinte d'après, relevées par `scripts/source/reparer-adresses.mjs` le
 * 2026-12-23. L'empreinte d'après est RECALCULÉE sur le livre ; une divergence, ou un document hors de son formatage :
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
const DOCUMENTS = ['activities', 'etats', 'maladies', 'regles', 'trappings'].map((nom) => `src/data/${nom}.json`);
const EMPREINTES = new Map([
  ['54344813e0bcbb86', '87e83f5b19877cfe'],
  ['d592ad781d260b59', 'edd2db38154181b1'],
  ['826173cf466f3b04', '68b2b34fe4e4024c'],
  ['24b1e0111a360296', '0d9a2a09c1a2a06e'],
  ['0ca4e989a4979f4a', 'b28f3659dc46ff42'],
  ['a79272f86385f5bf', 'abdbdb00c55e9b67'],
  ['880ca8804f7c0583', '2a797dfa3d30a789'],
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
console.log(`migration 7590 (empreintes sans puce) : ${gestes} geste(s).`);
