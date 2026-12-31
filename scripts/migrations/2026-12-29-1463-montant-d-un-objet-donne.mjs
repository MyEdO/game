/**
 * Migration #1463 — la valeur qu'un op `giveTrapping` donne à son objet s'écrit en `montant`, sa formule en sous de
 * cuivre, comme celle de l'op `money`, au lieu d'un `price` à trois formules.
 *
 * ENTRÉES :
 *   - `src/data/activities.json`
 *   - `src/data/tables.json`
 *
 * Sortie 1 nominative à la première panne. IDEMPOTENT : un op qui porte `montant` reste tel quel.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const FICHIERS = ['src/data/activities.json', 'src/data/tables.json'];
const SOUS = { gold: 240, silver: 12, brass: 1 };

/** Les trois formules de `price` en une, en sous. */
export function enSous(price) {
  const tirees = Object.entries(price).filter(([, v]) => typeof v !== 'number');
  const fixe = Object.entries(price).reduce((n, [piece, v]) => (typeof v === 'number' ? n + v * SOUS[piece] : n), 0);
  const termes = [...tirees.map(([piece, of]) => (SOUS[piece] === 1 ? of : { times: { of, facteur: SOUS[piece] } })), ...(fixe || !tirees.length ? [fixe] : [])];
  return termes.length === 1 ? termes[0] : { sum: termes };
}

/** `valeur`, chaque op `giveTrapping` à `price` réécrit. */
export function migrer(valeur) {
  if (Array.isArray(valeur)) return valeur.map(migrer);
  if (valeur === null || typeof valeur !== 'object') return valeur;
  const don = valeur.op === 'giveTrapping' && valeur.price;
  return Object.fromEntries(Object.entries(valeur).map(([cle, v]) => (don && cle === 'price' ? ['montant', { brass: enSous(v) }] : [cle, migrer(v)])));
}

if (import.meta.main) {
  for (const rel of FICHIERS) {
    const chemin = fileURLToPath(new URL(`../../${rel}`, import.meta.url));
    const brut = readFileSync(chemin, 'utf8');
    const doc = JSON.parse(brut);
    if (brut !== serializeDataset(doc)) {
      console.error(`ARRÊT — ${rel} : forme non canonique, AUCUNE écriture`);
      process.exit(1);
    }
    const neuf = serializeDataset(migrer(doc));
    if (neuf !== brut) writeFileSync(chemin, neuf, 'utf8');
    console.log(`${rel} — ${neuf === brut ? 'inchangé' : 'migré'}`);
  }
}
