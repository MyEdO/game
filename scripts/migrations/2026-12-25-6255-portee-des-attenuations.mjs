/**
 * Migration #6255 — une op `mitigateIncoming` dit ce contre quoi elle joue par une seule portée, `contre`.
 *
 * GESTE, sur chaque op `mitigateIncoming` : `unlessKeyword: 'magic'` devient `contre: { magique: false }`, `contre: 'distanceOuSort'`
 * devient `contre: { provenance: 'distanceOuSort' }`, `typeDeDegats` devient `contre: { types: [id] }`.
 * LDB 85 l.134 ; DPG 34 l.149, l.201.
 *
 * ENTRÉES : `src/data/{qualities,spells,traits,trappings}.json`.
 *
 * GARDE D'ENTRÉE : un fichier hors de son formatage : ARRÊT nominatif (exit 1), AUCUNE écriture.
 * IDEMPOTENT : rejouée sur l'arbre migré, 0 geste, rien ne s'écrit.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const lus = ['qualities', 'spells', 'traits', 'trappings'].map((nom) => {
  const chemin = fileURLToPath(new URL(`../../src/data/${nom}.json`, import.meta.url));
  const brut = readFileSync(chemin, 'utf8');
  return { nom, chemin, brut, doc: JSON.parse(brut) };
});
const arrets = lus.filter(({ brut, doc }) => brut !== serializeDataset(doc)).map(({ nom }) => `${nom}.json : formatage non canonique`);
if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
let gestes = 0;

/** L'atténuation `op` à sa forme d'après. */
function apres({ unlessKeyword, contre, typeDeDegats, ...op }) {
  const portee = {
    ...(typeDeDegats ? { types: [typeDeDegats.id] } : {}), ...(unlessKeyword ? { magique: false } : {}),
    ...(typeof contre === 'string' ? { provenance: contre } : contre ?? {}),
  };
  return Object.keys(portee).length ? { ...op, contre: portee } : op;
}

function migrer(noeud) {
  if (Array.isArray(noeud)) return noeud.map(migrer);
  if (noeud === null || typeof noeud !== 'object') return noeud;
  if (noeud.op !== 'mitigateIncoming') return Object.fromEntries(Object.entries(noeud).map(([k, v]) => [k, migrer(v)]));
  if (!('unlessKeyword' in noeud || 'typeDeDegats' in noeud || typeof noeud.contre === 'string')) return noeud;
  gestes += 1;
  return apres(noeud);
}

for (const { chemin, doc } of lus) {
  const avant = gestes;
  const migre = migrer(doc);
  if (gestes > avant) writeFileSync(chemin, serializeDataset(migre), 'utf8');
}
console.log(`migration 6255 (portée des atténuations) : ${gestes} op(s).`);
