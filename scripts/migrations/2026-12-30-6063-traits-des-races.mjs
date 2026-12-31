#!/usr/bin/env node
/**
 * MIGRATION (#6063) — `raceAppearance.json` : la taille de la tête des petits peuples et les traits que tire chaque membre
 * d'une race de gens (cheveux, teints, coiffures) ; `materials.json` : leurs couleurs au nuancier.
 *
 * ENTRÉES : les valeurs que dessinait le pion, à l'identique, dans l'ordre du tirage.
 * REJOUABLE : une race qui porte `traits` et une couleur déjà au nuancier restent telles. FAIL-FAST : une race absente
 * arrête tout, avant écriture.
 *
 *   node scripts/migrations/2026-12-30-6063-traits-des-races.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const chemin = (fichier) => new URL(`../../src/data/${fichier}`, import.meta.url);
const lire = (fichier) => JSON.parse(readFileSync(chemin(fichier), 'utf8'));

const COULEURS = [
  ['cheveux-brun-noir', 'Cheveux brun-noir', '#2a2019'],
  ['cheveux-noisette', 'Cheveux noisette', '#8a6a3c'],
  ['cheveux-acajou', 'Cheveux acajou', '#7c3f1f'],
  ['cheveux-brun-chaud', 'Cheveux brun chaud', '#4a3626'],
  ['cheveux-poivre-et-sel', 'Cheveux poivre et sel', '#8d8478'],
  ['peau-doree', 'Peau dorée', '#c99778'],
  ['peau-rosee', 'Peau rosée', '#e2b79c'],
  ['peau-tannee', 'Peau tannée', '#b98663'],
];
const dites = (prefixe) => COULEURS.flatMap(([id]) => (id.startsWith(prefixe) ? [id] : []));
const tirees = (ids) => ids.map((id) => (id ? { coiffure: { id } } : {}));
const teintes = { cheveux: dites('cheveux-'), teints: dites('peau-') };
const RACES = {
  humain: { traits: { ...teintes, coiffures: {
    M: tirees([null, 'cheveux-en-bataille', 'queue-de-cheval', 'barbe-courte', 'cheveux-au-bol', 'bouc', 'cheveux-longs', 'favoris', 'crane-rase', 'moustache', 'tonsure', 'cheveux-en-bataille']),
    F: tirees(['cheveux-longs', 'cheveux-nattes', 'chignon', 'cheveux-courts-de-femme', null, 'cheveux-boucles', 'queue-de-cheval']),
  } } },
  nain: { tailleDeLaTete: 1.1, traits: { ...teintes, coiffures: { M: tirees(['barbe-tressee', 'barbe-fourchue', 'barbe-en-cascade']), F: tirees(['nattes-naines', 'chignon-tresse']) } } },
  halfling: { tailleDeLaTete: 1.28, traits: teintes },
  gnome: { tailleDeLaTete: 1.1, traits: teintes },
};

const races = lire('raceAppearance.json');
const absentes = Object.keys(RACES).filter((id) => !races.some((r) => r.id === id));
if (absentes.length) {
  console.error(`ARRÊT — aucune écriture : race de rendu absente : ${absentes.join(', ')}`);
  process.exit(1);
}
const aPoser = races.filter((r) => RACES[r.id] && !r.traits);
const matieres = lire('materials.json');
const neuves = COULEURS.filter(([id]) => !matieres.some((m) => m.id === id)).map(([id, label, couleur]) => ({ id, type: 'materials', label, domain: 'couleur', couleur }));
if (neuves.length) writeFileSync(chemin('materials.json'), serializeDataset([...matieres, ...neuves]));
if (aPoser.length) writeFileSync(chemin('raceAppearance.json'), serializeDataset(races.map((r) => (aPoser.includes(r) ? { ...r, ...RACES[r.id] } : r))));
console.log(`${neuves.length} couleur(s) au nuancier, ${aPoser.length} race(s) à traits.`);
