/**
 * Migration #7491 — une rangée de Problème de véhicule dit ses victimes : `occupantOps` devient
 * `victimes: [{ crewTarget: { occupants: 'tous' }, ops }]`, la forme du coup d'un Critique de coque (`shipCrewHit`,
 * `src/data/schemas/grammaire/mecanique.ts`). EDOC 044 l.93, l.105.
 *
 * ENTRÉES :
 *   - `src/data/problemes-vehicule.json`  (SEUL écrit)
 *
 * Une rangée qui porte `occupantOps` et `victimes`, ou un document à écrire hors de son formatage : ARRÊT nominatif
 * (exit 1), AUCUNE écriture. IDEMPOTENT : une rangée sans `occupantOps` n'est pas un geste.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FICHIER = 'src/data/problemes-vehicule.json';

const chemin = join(ROOT, FICHIER);
if (!existsSync(chemin)) {
  console.log(`${FICHIER} : no-op (fichier absent)`);
  process.exit(0);
}
const brut = readFileSync(chemin, 'utf8');
const doc = JSON.parse(brut);
const canonique = brut === serializeDataset(doc);
const arrets = [];
let gestes = 0;
doc.entries = doc.entries.map(({ occupantOps, ...rangee }) => {
  if (!occupantOps) return rangee;
  if (rangee.victimes) arrets.push(`${FICHIER} › ${rangee.id} : « occupantOps » et « victimes » ensemble`);
  gestes += 1;
  return { ...rangee, victimes: [{ crewTarget: { occupants: 'tous' }, ops: occupantOps }] };
});
if (gestes && !canonique) arrets.push(`${FICHIER} : forme non canonique`);

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
if (gestes) writeFileSync(chemin, serializeDataset(doc), 'utf8');
console.log(`migration 7491 (victimes des problèmes de véhicule) : ${gestes} geste(s).`);
