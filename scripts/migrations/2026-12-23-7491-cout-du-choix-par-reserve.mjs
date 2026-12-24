/**
 * Migration #7491 — le coût d'un nœud `choix` dit la réserve qu'il débite : `coutEnAvantage: N` devient
 * `cout: { en: 'avantage', points: N }`, à la même place. La manœuvre et l'op `grantFreeAttack` gardent leur
 * `coutEnAvantage`.
 *
 *   fichier            nœud                             avant                       après
 *   `qualities.json`   « Renverser » (Déstabilisante)   `coutEnAvantage: 2`         `cout: { en: 'avantage', points: 2 }`
 *   `qualities.json`   « Ouvrir la plaie » (Taillade)   `coutEnAvantage: $indice`   `cout: { en: 'avantage', points: $indice }`
 *
 * Entrée : src/data/qualities.json (écrite). `MIGRATION_QUALITIES` substitue son chemin (preuve sur copie).
 *
 * Un fichier hors de son formatage (`serializeDataset`), ou un nœud portant les deux clés : ARRÊT nominatif (exit 1),
 * AUCUNE écriture. Rejouée sur l'arbre migré : no-op byte-identique.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const chemin = process.env.MIGRATION_QUALITIES ?? join(ROOT, 'src/data/qualities.json');

const brut = readFileSync(chemin, 'utf8');
const doc = JSON.parse(brut);
const arrets = [];
let gestes = 0;

const migrer = (v) => {
  if (Array.isArray(v)) return v.map(migrer);
  if (!v || typeof v !== 'object') return v;
  const choix = v.kind === 'choix' && 'coutEnAvantage' in v;
  if (choix && 'cout' in v) arrets.push(`qualities.json › choix « ${v.invite} » : \`coutEnAvantage\` et \`cout\` ensemble`);
  if (choix) gestes += 1;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => (choix && k === 'coutEnAvantage' ? ['cout', { en: 'avantage', points: x }] : [k, migrer(x)])));
};

if (brut !== serializeDataset(doc)) arrets.push('qualities.json : forme non canonique');
const sortie = migrer(doc);

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
if (gestes) writeFileSync(chemin, serializeDataset(sortie), 'utf8');
console.log(`migration 7491 (coût d’un choix par réserve) : ${gestes} geste(s).`);
