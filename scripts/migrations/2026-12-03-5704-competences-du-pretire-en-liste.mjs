/**
 * Migration #5704 — les Compétences d'un prétiré (`src/data/pregens.json › skills`) passent du record `id → augmentations
 * | { spé → augmentations }` à la liste de références désignées `[{ id, spec?, advances }]` (`refOuSpec('skill')`,
 * `src/data/schemas/grammaire/ficheDeHeros.ts`), la forme des Talents de la même fiche.
 *
 * POURQUOI : les Compétences prennent la forme de liste de références désignées des Talents de la même fiche, que
 * l'éditeur écrit par la même grammaire (`refOuSpec`) ; le record ouvrait des cases par spécialisation, des chemins que
 * la garde d'éditabilité des champs de scène tenait pour orphelins.
 *
 * ENTRÉES : `src/data/pregens.json` (lu et écrit), seule donnée lue.
 *
 *   avant                                  après
 *   `{ "esquive": 3 }`                     `[{ "id": "esquive", "advances": 3 }]`
 *   `{ "metier": { "cuisinier": 5 } }`     `[{ "id": "metier", "spec": "cuisinier", "advances": 5 }]`
 *
 * L'ordre des Compétences est celui du record, chaque spécialisation à sa place.
 * CARDINAL ASSERTÉ : `CARDINAL` prétirés au premier passage. Une valeur ni nombre ni record de nombres, un fichier hors de
 * son formatage (`serializeDataset`) : ARRÊT nominatif (exit 1), AUCUNE écriture.
 * IDEMPOTENT : un `skills` déjà en liste est laissé intact ; rejouée sur l'arbre migré, 0 geste, rien ne s'écrit, sortie 0.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { estObjet } from '../../src/lib/objet.mjs';

const CIBLE = fileURLToPath(new URL('../../src/data/pregens.json', import.meta.url));

/** Prétirés à migrer au premier passage, mesurés le 2026-12-03. */
const CARDINAL = 15;

const estAugmentation = (n) => Number.isInteger(n) && n >= 0;

const brut = readFileSync(CIBLE, 'utf8');
const doc = JSON.parse(brut);
const arrets = [];
if (brut !== serializeDataset(doc)) arrets.push('pregens.json : formatage non canonique');
let gestes = 0;
for (const p of doc) {
  if (Array.isArray(p.skills)) continue;
  if (!estObjet(p.skills)) { arrets.push(`${p.id} › skills : ni liste ni record`); continue; }
  const liste = [];
  for (const [id, a] of Object.entries(p.skills)) {
    if (estAugmentation(a)) liste.push({ id, advances: a });
    else if (estObjet(a) && Object.values(a).every(estAugmentation)) for (const [spec, advances] of Object.entries(a)) liste.push({ id, spec, advances });
    else arrets.push(`${p.id} › skills.${id} : ${JSON.stringify(a)} ni augmentations ni augmentations par spécialisation`);
  }
  p.skills = liste;
  gestes += 1;
}
if (gestes && gestes !== CARDINAL) arrets.push(`pregens.json : ${gestes} prétiré(s), ${CARDINAL} attendu(s)`);

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
if (gestes) writeFileSync(CIBLE, serializeDataset(doc), 'utf8');
console.log(`migration 5704 (Compétences du prétiré en liste) : ${gestes} prétiré(s).`);
