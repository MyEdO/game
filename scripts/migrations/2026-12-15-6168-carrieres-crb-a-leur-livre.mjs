/**
 * Migration #6168 — les 64 Carrières du livre de base 5e (`<id v4>-5e`, `src/data/careers.json`) tiennent leur édition
 * de leur livre : `source` au CRB (page et ligne du titre de la Carrière, CRB 018), le LDB en `alsoIn` (page et libellé
 * de la jumelle), `gatedByRule` retiré. `descRef` (prose VF, LDB 08) et `aLaPlaceDe` restent.
 *
 * POURQUOI : l'offre de carrières suit le cœur de la partie (`offertASonEdition`, #1816) ; sous cœur 5e, la Carrière du
 * CRB remplace sa jumelle LDB, sous cœur 4e la règle `carrieres-crb` l'ajoute (#4898).
 *
 * ENTRÉE DE CONVERSION : `scripts/migrations/entrees/2026-12-15-6168-carrieres-crb-a-leur-livre.json`, une décision par
 * Carrière : `{ id, avant, apres }`. `apres` porte les champs réécrits (`null` = champ retiré), `avant` l'empreinte
 * (`sha256`, 16 hex) de ces mêmes champs à leur forme d'avant (champ absent = `null`).
 *
 * GARDE D'ENTRÉE : un fichier hors de son formatage (`serializeDataset`), ou une Carrière qui n'est ni à sa forme d'avant
 * (empreinte) ni à celle d'après : ARRÊT nominatif (exit 1), AUCUNE écriture. Une Carrière retirée du corpus : rien à
 * migrer.
 * IDEMPOTENT : une Carrière déjà à sa forme d'après est laissée intacte ; rejouée sur l'arbre migré, 0 geste.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const CIBLE = fileURLToPath(new URL('../../src/data/careers.json', import.meta.url));
const ENTREE = fileURLToPath(new URL('./entrees/2026-12-15-6168-carrieres-crb-a-leur-livre.json', import.meta.url));

/** Empreinte des champs `cles` de `c`, dans l'ordre de `cles`. */
const empreinte = (c, cles) =>
  createHash('sha256').update(JSON.stringify(cles.map((k) => c[k] ?? null))).digest('hex').slice(0, 16);

const brut = readFileSync(CIBLE, 'utf8');
const doc = JSON.parse(brut);
const decisions = JSON.parse(readFileSync(ENTREE, 'utf8'));
const arrets = [];
if (brut !== serializeDataset(doc)) arrets.push('careers.json : formatage non canonique');
let gestes = 0;
for (const { id, avant, apres } of decisions) {
  const c = doc.find((e) => e.id === id);
  if (!c) continue;
  const cles = Object.keys(apres);
  if (cles.every((k) => isDeepStrictEqual(c[k] ?? null, apres[k]))) continue;
  if (empreinte(c, cles) !== avant) { arrets.push(`${id} : ni la forme d'avant ni celle d'après`); continue; }
  for (const k of cles) if (apres[k] === null) delete c[k]; else c[k] = apres[k];
  gestes += 1;
}

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
if (gestes) writeFileSync(CIBLE, serializeDataset(doc), 'utf8');
console.log(`migration 6168 (carrières du CRB à leur livre) : ${gestes} Carrière(s).`);
