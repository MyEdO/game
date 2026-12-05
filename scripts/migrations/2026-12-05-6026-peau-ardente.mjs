/**
 * Migration #6026 — Peau ardente (EDOC 12 l.78) reçoit son effet déclenché `onHitTaken`.
 *
 * FORME D'AVANT : l'entrée `peau-ardente` de `mutations.json` sans `effects`, la règle redite dans `note`.
 * FORME D'APRÈS : un effet `onHitTaken` à `attackType: 'melee'` fait jeter à l'attaquant (`victime`) un Test d'Athlétisme
 * Intermédiaire, et son échec lui pose 1 État En flammes ; `maison` porte la lecture « toute touche de corps à corps » et
 * la Difficulté, que le livre n'indique pas ; `note` ne garde que la note 3 (EDOC 12 l.147).
 *
 * ENTRÉE : écrite — `src/data/mutations.json`.
 * FORME D'AVANT SEULE : une entrée absente ou qui porte déjà `effects` est laissée telle quelle, sortie 0 sans écriture.
 * FAIL-FAST — avant toute écriture, sortie 1 : le fichier hors de son formatage ; une entrée de forme d'avant qui porte déjà
 * une raison `maison`.
 * IDEMPOTENT : rejouée sur l'état final, aucun geste n'est à faire et rien ne s'écrit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const REL = 'src/data/mutations.json';
const ID = 'peau-ardente';

const EFFETS = [{
  trigger: 'onHitTaken',
  on: 'victime',
  attackType: 'melee',
  flow: {
    kind: 'test',
    test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire', label: 'Peau ardente' },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'en-flammes' }, value: 1 }] } },
  },
}];
const MAISON = 'Lecture maison : « vous touchent physiquement » = toute touche de corps à corps (`attackType: \'melee\'`) ; '
  + 'Difficulté Intermédiaire, le livre n’en indique aucune (EDOC 12 l.78), #6026.';
const NOTE = 'Note 3 : ne peut pas être dissimulée.';

const avant = fs.readFileSync(path.join(ROOT, REL), 'utf8');
if (serializeDataset(JSON.parse(avant)) !== avant) {
  console.error(`ARRÊT — rien n'est écrit : ${REL} : formatage non canonique`);
  process.exit(1);
}
const doc = JSON.parse(avant);
const entree = doc.find((e) => e.id === ID);
if (!entree || entree.effects !== undefined) {
  console.log(`migration 6026 peau ardente : 0 geste(s).`);
  process.exit(0);
}
if (entree.maison !== undefined) {
  console.error(`ARRÊT — rien n'est écrit : ${REL} › ${ID} : raison maison déjà posée`);
  process.exit(1);
}
const copie = {};
for (const [k, v] of Object.entries(entree)) {
  if (k === 'note') { copie.note = NOTE; copie.effects = EFFETS; continue; }
  if (k === 'source') copie.maison = MAISON;
  copie[k] = v;
}
for (const k of Object.keys(entree)) delete entree[k];
Object.assign(entree, copie);
fs.writeFileSync(path.join(ROOT, REL), serializeDataset(doc));
console.log(`migration 6026 peau ardente : 1 geste(s).`);
