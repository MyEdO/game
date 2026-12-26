/**
 * Migration #6255 — une op `summon` dit ce qui retient sa créature par une seule forme, `laisse`.
 *
 * GESTE, sur chaque op `summon` : `cercle: { diametre, sursis }` devient `laisse: { metres: la moitié du diamètre, autour: 'arrivee',
 * sursis }`. RM 48 l.435.
 *
 * ENTRÉES : `src/data/tables.json`.
 *
 * GARDE D'ENTRÉE : un fichier hors de son formatage : ARRÊT nominatif (exit 1), AUCUNE écriture.
 * IDEMPOTENT : rejouée sur l'arbre migré, 0 geste, rien ne s'écrit.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const CIBLE = fileURLToPath(new URL('../../src/data/tables.json', import.meta.url));
const brut = readFileSync(CIBLE, 'utf8');
const doc = JSON.parse(brut);
if (brut !== serializeDataset(doc)) {
  console.error('ARRÊT : tables.json : formatage non canonique, AUCUNE écriture.');
  process.exit(1);
}
let gestes = 0;

function migrer(noeud) {
  if (Array.isArray(noeud)) return noeud.map(migrer);
  if (noeud === null || typeof noeud !== 'object') return noeud;
  const invoque = noeud.op === 'summon' && noeud.cercle;
  if (invoque) gestes += 1;
  return Object.fromEntries(Object.entries(noeud).map(([k, v]) => (invoque && k === 'cercle'
    ? ['laisse', { metres: { times: { of: v.diametre, factor: 0.5 } }, autour: 'arrivee', sursis: v.sursis }] : [k, migrer(v)])));
}

const migre = migrer(doc);
if (gestes) writeFileSync(CIBLE, serializeDataset(migre), 'utf8');
console.log(`migration 6255 (laisses) : ${gestes} invocation(s).`);
