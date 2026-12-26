/**
 * Migration #6255 — une op `zone` dit qui elle concerne, ce que son bord arrête et ce que sa traversée joue par les formes communes.
 *
 * GESTE, sur chaque op `zone` des Sorts : `gate` devient la Condition `qui` ; `barrier: true` devient `barriere: {}` ; `onCross`,
 * une liste d'ops, devient un Flow joué sur l'occupant, à l'échec de `crossTest` quand elle en portait un.
 * LDB 48 l.286, l.387-393, l.749 ; EDOC 13 l.325.
 *
 * ENTRÉES : `src/data/spells.json`.
 *
 * GARDE D'ENTRÉE : un fichier hors de son formatage, ou un `gate` inconnu : ARRÊT nominatif (exit 1), AUCUNE écriture.
 * IDEMPOTENT : rejouée sur l'arbre migré, 0 geste, rien ne s'écrit.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const CIBLE = fileURLToPath(new URL('../../src/data/spells.json', import.meta.url));
const brut = readFileSync(CIBLE, 'utf8');
const doc = JSON.parse(brut);
const arrets = brut === serializeDataset(doc) ? [] : ['spells.json : formatage non canonique'];
let gestes = 0;

const QUI = {
  profane: { kind: 'profane', who: 'target' },
  vivant: { kind: 'has', who: 'target', what: 'group', ref: { id: 'vivant' } },
};
const surLOccupant = (ops) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });
const traversee = (ops, test) => (test ? { kind: 'test', test, reussite: { kind: 'sequence', etapes: [] }, echec: surLOccupant(ops) } : surLOccupant(ops));

/** `zone` à sa forme d'après, chaque champ à sa place. */
function apres(zone) {
  if (zone.gate !== undefined && !QUI[zone.gate]) arrets.push(`gate « ${zone.gate} » inconnu`);
  return Object.fromEntries(Object.entries(zone).flatMap(([k, v]) => {
    if (k === 'crossTest') return [];
    if (k === 'barrier') return [['barriere', {}]];
    if (k === 'gate') return [['qui', QUI[v]]];
    return [[k, k === 'onCross' && Array.isArray(v) ? traversee(v, zone.crossTest) : v]];
  }));
}

function migrer(noeud) {
  if (Array.isArray(noeud)) return noeud.map(migrer);
  if (noeud === null || typeof noeud !== 'object') return noeud;
  const copie = Object.fromEntries(Object.entries(noeud).map(([k, v]) => [k, migrer(v)]));
  if (copie.op !== 'zone' || !(Array.isArray(copie.onCross) || ['gate', 'barrier', 'crossTest'].some((k) => k in copie))) return copie;
  gestes += 1;
  return apres(copie);
}

const migre = migrer(doc);
if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
if (gestes) writeFileSync(CIBLE, serializeDataset(migre), 'utf8');
console.log(`migration 6255 (zones) : ${gestes} zone(s).`);
