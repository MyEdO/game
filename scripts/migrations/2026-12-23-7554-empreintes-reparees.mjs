/**
 * Migration #7554 — l'adresse de prose dont le passage était mal extrait reçoit l'empreinte du passage réparé
 * (LDB 08 l.847). Seul `sum` est réécrit.
 *
 * ENTRÉES :
 *   - les documents de `DOCUMENTS`  (les SEULS écrits)
 *   - `Source/**`                   (les chapitres adressés)
 *
 * `EMPREINTES` : empreinte d'avant → empreinte d'après, relevée par `scripts/source/reparer-adresses.mjs` le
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
const DOCUMENTS = ['src/data/careers.json'];
const EMPREINTES = new Map([
  ['518fe1f59482452e', '1f5ac2269498aabf'],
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
console.log(`migration 7554 (empreintes réparées) : ${gestes} geste(s).`);
