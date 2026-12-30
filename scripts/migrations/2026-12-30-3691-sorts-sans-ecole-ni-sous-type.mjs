#!/usr/bin/env node
/**
 * MIGRATION (#3691) — un Sort ne porte plus de libellé de rangement :
 *   `spells.json`  `ecole`    → retiré : `famille` et `isRitual` le disent
 *   `spells.json`  `subType`  → `dieu: { id }` quand il nomme un dieu de `gods.json` ; retiré quand il redit le Domaine du
 *                  Sort, ou la magie skaven (`groups.json` `pettySpells`, `domains.json` `extraSpells`)
 *
 * ENTRÉES :
 *   - `src/data/spells.json`
 *   - `src/data/gods.json`
 *   - `src/data/domains.json`
 *
 * REJOUABLE : plus aucun `ecole` ni `subType` → rien. FAIL-FAST : un sous-type sans dieu ni Domaine arrête tout, avant écriture.
 *
 *   node scripts/migrations/2026-12-30-3691-sorts-sans-ecole-ni-sous-type.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const lire = (nom) => JSON.parse(readFileSync(new URL(`../../src/data/${nom}`, import.meta.url), 'utf8'));

const sorts = lire('spells.json');
if (!sorts.some((s) => 'ecole' in s || 'subType' in s)) {
  console.log('Rien à migrer.');
  process.exit(0);
}
const dieux = new Map(lire('gods.json').map((d) => [d.label, d.id]));
const domaines = new Map(lire('domains.json').map((d) => [d.id, d.label]));
const SKAVENS = new Set(['Skaven', 'Arcanes skaven']);

const erreurs = [];
const migres = sorts.map(({ ecole: _ecole, subType, ...sort }) => {
  if (!subType || SKAVENS.has(subType)) return sort;
  const domaine = sort.domain && domaines.get(sort.domain.id);
  if (domaine && subType.startsWith(domaine)) return sort;
  const dieu = dieux.get(subType);
  if (dieu) return { ...sort, dieu: { id: dieu } };
  erreurs.push(`${sort.id} : sous-type « ${subType} » sans dieu ni Domaine`);
  return sort;
});
if (erreurs.length) {
  console.error(erreurs.join('\n'));
  process.exit(1);
}
writeFileSync(new URL('../../src/data/spells.json', import.meta.url), serializeDataset(migres));
console.log(`${sorts.length} sorts sans école ni sous-type, ${migres.filter((s) => s.dieu).length} au nom d’un dieu.`);
