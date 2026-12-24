/**
 * Migration #5977 — les spécialisations de « Bon marcheur » passent à la liste des terrains d'élection.
 *
 *   fichier                      avant                                        après                                    source
 *   `terrains-d-election.json`   absent                                       un terrain par spécialisation            LDB 10 l.117
 *   `talents.json`               `bon-marcheur.specs: [{id, label, …}]`       `specsSource: 'terrainsDElection'`       LDB 10 l.117
 *
 * Ids, libellés et sources des spécialisations sont repris tels quels ; `pool: false` devient l'absence de `auChoix`. Les
 * `milieux` de chaque terrain sont posés ici ; `souterrains` s'y ajoute (CRB 112 l.49).
 *
 * Entrées : src/data/talents.json (lu et écrit), src/data/terrains-d-election.json (écrit).
 *
 * Une spécialisation sans milieux ici, ou un `terrains-d-election.json` déjà là : ARRÊT nominatif (exit 1), AUCUNE
 * écriture. Rejouée sur l'arbre migré : no-op.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TALENTS = join(ROOT, 'src/data/talents.json');
const TERRAINS = join(ROOT, 'src/data/terrains-d-election.json');
const MILIEUX = {
  littoral: ['regions-cotieres'],
  deserts: ['desert'],
  marecages: ['marais'],
  rocailleux: ['montagne', 'colline'],
  toundra: ['toundra'],
  'regions-boisees': ['foret', 'jungle'],
  montagnes: ['montagne'],
  plaine: ['prairie'],
  rural: ['village', 'route', 'prairie'],
  souterrains: ['souterrain', 'egouts'],
};
const MAISON = 'les milieux que couvre ce terrain : aucun livre ne les énumère, valeur maison révisable';
const terrain = (id, label, source, auChoix) => ({
  id, type: 'terrains-d-election', label, source, maison: MAISON,
  milieux: MILIEUX[id], ...(auChoix ? { auChoix: true } : {}),
});

const talents = JSON.parse(readFileSync(TALENTS, 'utf8'));
const talent = talents.find((t) => t.id === 'bon-marcheur');
if (!talent?.specs) {
  console.log('Rien à migrer.');
  process.exit(0);
}
const arrets = [
  ...(existsSync(TERRAINS) ? ['terrains-d-election.json : déjà là, alors que « bon-marcheur » porte encore ses spécialisations'] : []),
  ...talent.specs.filter((s) => !MILIEUX[s.id]).map((s) => `bon-marcheur › ${s.id} : aucun milieu déclaré ici`),
];
if (arrets.length) {
  console.error(`ARRÊT — aucune écriture :\n${arrets.join('\n')}`);
  process.exit(1);
}
const terrains = [
  ...talent.specs.map((s) => terrain(s.id, s.label, s.source ?? { ...talent.source, note: 'LDB 10 l.117' }, s.pool !== false)),
  terrain('souterrains', 'Souterrains', { book: 'core-rulebook-5e', page: 351, note: 'CRB 112 l.49' }, false),
];
const migres = talents.map((t) => {
  if (t !== talent) return t;
  return Object.fromEntries(Object.entries(t).map(([k, v]) => (k === 'specs' ? ['specsSource', 'terrainsDElection'] : [k, v])));
});
writeFileSync(TERRAINS, serializeDataset(terrains));
writeFileSync(TALENTS, serializeDataset(migres));
console.log(`${terrains.length} terrains d'élection écrits.`);
