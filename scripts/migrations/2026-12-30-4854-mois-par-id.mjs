#!/usr/bin/env node
/**
 * MIGRATION (#4854) — le calendrier désigne un mois par son id, jamais par sa position dans `calendarMonths` :
 *   `weather.json`              `saisons[].debut.mois`   index → id
 *   `calendarIntercalary.json`  `afterMonth`             index → id, absent avant le premier mois (-1)
 *
 * ENTRÉES :
 *   - `src/data/calendarMonths.json`
 *   - `src/data/calendarIntercalary.json`
 *   - `src/data/weather.json`
 *
 * REJOUABLE : plus aucun mois en nombre → rien. FAIL-FAST : un index hors du calendrier arrête tout, avant écriture.
 *
 *   node scripts/migrations/2026-12-30-4854-mois-par-id.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const lire = (nom) => JSON.parse(readFileSync(new URL(`../../src/data/${nom}`, import.meta.url), 'utf8'));
const ecrire = (nom, donnee) => writeFileSync(new URL(`../../src/data/${nom}`, import.meta.url), serializeDataset(donnee));

const mois = lire('calendarMonths.json').map((m) => m.id);
const intercalaires = lire('calendarIntercalary.json');
const meteo = lire('weather.json');

const indexes = [
  ...intercalaires.flatMap((i) => (typeof i.afterMonth === 'number' && i.afterMonth !== -1 ? [i.afterMonth] : [])),
  ...meteo.saisons.flatMap((s) => (typeof s.debut?.mois === 'number' ? [s.debut.mois] : [])),
];
const horsCalendrier = indexes.filter((i) => !mois[i]);
if (horsCalendrier.length) {
  console.error(`ARRÊT — aucune écriture : index hors du calendrier ${horsCalendrier.join(', ')}`);
  process.exit(1);
}
if (!indexes.length) {
  console.log('Rien à migrer.');
  process.exit(0);
}
const parId = (valeur) => (typeof valeur === 'number' ? mois[valeur] : valeur);
ecrire('calendarIntercalary.json', intercalaires.map((i) => Object.fromEntries(Object.entries(i)
  .filter(([cle, valeur]) => !(cle === 'afterMonth' && valeur === -1))
  .map(([cle, valeur]) => [cle, cle === 'afterMonth' ? parId(valeur) : valeur]))));
ecrire('weather.json', { ...meteo, saisons: meteo.saisons.map((s) => (s.debut ? { ...s, debut: { ...s.debut, mois: parId(s.debut.mois) } } : s)) });
console.log(`${indexes.length} mois désignés par leur id.`);
