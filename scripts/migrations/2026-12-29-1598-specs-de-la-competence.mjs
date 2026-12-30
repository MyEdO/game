#!/usr/bin/env node
/**
 * MIGRATION (#1598) — un Talent qui se joue à la spécialisation d'une Compétence tire sa liste de cette Compétence :
 *   `talents.json`  `specs: [...]`  devient  `specsSource`   Artiste → `arts` (LDB 10 l.68), Maître artisan → `metiers`
 *                   (LDB 10 l.739), Savant → `savoirs` (LDB 10 l.1057), Travailleur qualifié → `metiers` (LDB 11 l.130)
 *   `skills.json`   reçoit les spécialisations que seul le Talent portait et qu’une Carrière ou une espèce demande :
 *                   Métier (Fermiers), Savoir (Alchimie, Forteresses et routes naines, Terrain du Moot)
 * « Art de la guerre » n'est désignée par aucune donnée : Savoir la porte sous `guerre`.
 *
 * ENTRÉES :
 *   - `src/data/talents.json`
 *   - `src/data/skills.json`
 *
 * REJOUABLE : plus aucun `specs` sur ces Talents → rien. FAIL-FAST : une spécialisation de Talent que sa Compétence ne
 * porte pas et que ce script ne nomme pas arrête tout, avant écriture.
 *
 *   node scripts/migrations/2026-12-29-1598-specs-de-la-competence.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const lire = (nom) => JSON.parse(readFileSync(new URL(`../../src/data/${nom}`, import.meta.url), 'utf8'));
const ecrire = (nom, donnee) => writeFileSync(new URL(`../../src/data/${nom}`, import.meta.url), serializeDataset(donnee));

const SOURCES = { artiste: ['art', 'arts'], 'maitre-artisan': ['metier', 'metiers'], savant: ['savoir', 'savoirs'], 'travailleur-qualifie': ['metier', 'metiers'] };
const VERSEES = {
  metier: [{ id: 'fermiers', label: 'Fermiers', source: { book: 'archives-de-l-empire-1', page: 32, note: 'ADE I 15 l.238' } }],
  savoir: [
    { id: 'alchimie', label: 'Alchimie', source: { book: 'vents-de-la-magie', page: 36, note: 'VDM 15 l.55' } },
    { id: 'forteresses-et-routes-naines', label: 'Forteresses et routes naines', source: { book: 'archives-de-l-empire-1', page: 90, note: 'ADE I 40 l.173' } },
    { id: 'terrain-du-moot', label: 'Terrain du Moot', source: { book: 'archives-de-l-empire-1', page: 89, note: 'ADE I 40 l.116' } },
  ],
};
/** Portée par le seul Talent, et désignée par aucune donnée. */
const SANS_USAGE = ['art-de-la-guerre'];

const talents = lire('talents.json');
const skills = lire('skills.json');
const vises = talents.filter((t) => SOURCES[t.id] && t.specs);
if (!vises.length) {
  console.log('Rien à migrer.');
  process.exit(0);
}
const specsDe = (id) => [...skills.find((s) => s.id === id).specs, ...(VERSEES[id] ?? [])];
const arrets = vises.flatMap((t) => t.specs
  .filter((s) => !SANS_USAGE.includes(s.id) && !specsDe(SOURCES[t.id][0]).some((x) => x.id === s.id))
  .map((s) => `${t.id} › ${s.id} : absente de « ${SOURCES[t.id][0]} »`));
if (arrets.length) {
  console.error(`ARRÊT — aucune écriture :\n${arrets.join('\n')}`);
  process.exit(1);
}
ecrire('skills.json', skills.map((s) => (VERSEES[s.id] ? { ...s, specs: specsDe(s.id) } : s)));
ecrire('talents.json', talents.map((t) => (vises.includes(t)
  ? Object.fromEntries(Object.entries(t).map(([k, v]) => (k === 'specs' ? ['specsSource', SOURCES[t.id][1]] : [k, v])))
  : t)));
console.log(`${vises.length} Talents lisent la liste de leur Compétence.`);
