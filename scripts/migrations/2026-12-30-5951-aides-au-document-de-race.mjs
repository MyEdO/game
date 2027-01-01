#!/usr/bin/env node
/**
 * MIGRATION (#5951) — les textes d'aide propres à une race passent à son document :
 *   `details.json`  `texts.<nom|age|taille>.bySpecies.<race>`  → `races.json`  `aides.<nom|age|taille>`
 *   `details.json`  `texts.taille.all`                         → `texts.taille` ; `texts.nom` et `texts.age`, vides, sortent
 *   `details.json`  `alsoIn[]`, un livre par race              → `races.json`  `alsoIn[]` de la race que ce livre décrit,
 *                   et la source de `details.json` à `alsoIn[]` de chaque autre race aidée
 *
 * ENTRÉES :
 *   - `src/data/details.json`
 *   - `src/data/races.json`
 *
 * REJOUABLE : plus aucun `bySpecies` → rien. FAIL-FAST : une race absente ou un texte commun perdu arrête tout, avant écriture.
 *
 *   node scripts/migrations/2026-12-30-5951-aides-au-document-de-race.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const lire = (nom) => JSON.parse(readFileSync(new URL(`../../src/data/${nom}`, import.meta.url), 'utf8'));
const ecrire = (nom, donnee) => writeFileSync(new URL(`../../src/data/${nom}`, import.meta.url), serializeDataset(donnee));

/** Le livre qui imprime les textes d'une race, quand ce n'est pas celui de `details.json`. */
const LIVRE_DE_LA_RACE = { gnome: 'nuits-agitees-et-dures-journees', ogre: 'archives-de-l-empire-2' };

const details = lire('details.json');
const races = lire('races.json');
const textes = Object.entries(details.texts).filter(([, t]) => t?.bySpecies);
if (!textes.length) {
  console.log('Rien à migrer.');
  process.exit(0);
}
const aidees = [...new Set(textes.flatMap(([, t]) => Object.keys(t.bySpecies)))];
const alsoIn = details.alsoIn ?? [];
const erreurs = [
  ...aidees.filter((id) => !races.some((r) => r.id === id)).map((id) => `race absente : ${id}`),
  ...textes.filter(([champ, t]) => champ !== 'taille' && t.all).map(([champ]) => `texte commun à « ${champ} »`),
  ...alsoIn.filter((a) => !Object.values(LIVRE_DE_LA_RACE).includes(a.book)).map((a) => `livre sans race : ${a.book}`),
];
if (erreurs.length) {
  console.error(`ARRÊT — aucune écriture : ${erreurs.join(', ')}`);
  process.exit(1);
}
const { alsoIn: _, texts, ...reste } = details;
ecrire('races.json', races.map((race) => {
  if (!aidees.includes(race.id)) return race;
  const livre = LIVRE_DE_LA_RACE[race.id];
  return {
    ...race,
    aides: Object.fromEntries(textes.flatMap(([champ, t]) => (t.bySpecies[race.id] ? [[champ, t.bySpecies[race.id]]] : []))),
    alsoIn: [...(race.alsoIn ?? []), ...(livre ? alsoIn.filter((a) => a.book === livre) : [details.source])],
  };
}));
ecrire('details.json', { ...reste, texts: { taille: texts.taille.all } });
console.log(`${aidees.length} races portent leurs textes d'aide.`);
