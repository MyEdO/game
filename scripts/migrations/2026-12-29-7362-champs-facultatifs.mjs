/**
 * Migration #7362 — un champ que l'entrée exige ne se retire plus par `null` dans une variante. Trois champs sans valeur
 * deviennent facultatifs : `talents.test`, `encumbranceTiers.movePenalty`, `encumbranceTiers.agilityFloor` ; leur `null`
 * quitte l'entrée de base, celui d'une variante reste le retrait. Le Rocher du CRB, sans Disponibilité imprimée, est `ND`.
 *
 * ENTRÉES : `src/data/talents.json`, `src/data/encumbranceTiers.json`, `src/data/trappings.json` (les SEULS écrits).
 *
 * IDEMPOTENT : sans `null` de base ni Rocher à `null`, rien n'est écrit.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FACULTATIFS = { talents: ['test'], encumbranceTiers: ['movePenalty', 'agilityFloor'] };

/** Écrit `dataset` après `geste` sur ses entrées, `geste` rendant le nombre d'écritures. */
function migrer(dataset, geste) {
  const fichier = join(ROOT, `src/data/${dataset}.json`);
  const entrees = JSON.parse(readFileSync(fichier, 'utf8'));
  const gestes = geste(entrees);
  if (gestes) writeFileSync(fichier, serializeDataset(entrees));
  console.log(`${dataset} : ${gestes} geste(s)`);
}

for (const [dataset, champs] of Object.entries(FACULTATIFS)) migrer(dataset, (entrees) => {
  let n = 0;
  for (const e of entrees) for (const champ of champs) if (e[champ] === null) { delete e[champ]; n += 1; }
  return n;
});
migrer('trappings', (entrees) => {
  const sansClasse = (entrees.find((e) => e.id === 'rocher')?.variants ?? []).filter((v) => v.availability === null);
  for (const v of sansClasse) v.availability = 'ND';
  return sansClasse.length;
});
