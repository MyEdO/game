/**
 * Migration #5481 — le document `tables` (`src/data/schemas/defs/regles/tables.ts`) gagne le discriminant `kind` REQUIS :
 * `tiree` (une table tirée, qui porte son dé `die`) ou `parValeur` (une table lue par une valeur de l'état, sans dé).
 *
 *   fichier          entrée               avant              après                       source
 *   `tables.json`    toute table à `die`  `kind` absent      `kind: 'tiree'` après `type`  ADE3 07 l.27-29
 *
 * Entrée : src/data/tables.json (écrite). `MIGRATION_TABLES` substitue son chemin (preuve sur copie).
 *
 * Une table sans `die` ni `kind`, ou un fichier non canonique, est un ARRÊT nominatif (exit 1), AUCUNE écriture.
 * Rejouée sur l'arbre migré : no-op byte-identique.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const chemin = process.env.MIGRATION_TABLES ?? join(ROOT, 'src/data/tables.json');
const brut = readFileSync(chemin, 'utf8');
const tables = JSON.parse(brut);
const arrets = [];
const gestes = [];

if (brut !== serializeDataset(tables)) arrets.push('tables.json : forme non canonique');
const migrees = tables.map((table) => {
  if ('kind' in table) return table;
  if (table.die === undefined) {
    arrets.push(`tables.json › ${table.id} : ni \`kind\` ni \`die\``);
    return table;
  }
  gestes.push(table.id);
  return Object.fromEntries(Object.entries(table).flatMap(([k, v]) => (k === 'type' ? [[k, v], ['kind', 'tiree']] : [[k, v]])));
});

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
if (gestes.length) writeFileSync(chemin, serializeDataset(migrees), 'utf8');
console.log(`migration 5481 (\`kind: 'tiree'\` des tables à dé) : ${gestes.length} geste(s).`);
