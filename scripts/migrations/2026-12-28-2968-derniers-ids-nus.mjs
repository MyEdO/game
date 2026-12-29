/**
 * #2968 — les derniers ids nus du catalogue désignent leur entrée par `ref(type)` : la race ou l'espèce de bestiaire
 * d'une espèce et sa colonne de carrières, la colonne et la carrière d'une portion ou d'une variante, la race d'un tableau de
 * la nature des mutations, la Motivation d'un prétiré, le gabarit et l'option qu'un autre requiert.
 *
 * ENTRÉES : `src/data/{species,carrieres-aleatoires,mutation-nature,pregens,creatureTemplates}.json` (lus et écrits),
 * `src/data/{races,planDeBestiaire,careers,motivations}.json` (lus). CARDINAL ASSERTÉ, IDEMPOTENT, FAIL-FAST (`lib/idNuEnRef.mjs`).
 */
import { fileURLToPath } from 'node:url';
import { idsDe, migrerLesIdsNus } from './lib/idNuEnRef.mjs';

const racine = fileURLToPath(new URL('../../', import.meta.url));
const ids = (fichier) => idsDe(racine, `src/data/${fichier}.json`);

migrerLesIdsNus({
  racine,
  lot: '2968 derniers ids nus',
  catalogues: {
    apparence: new Set([...ids('races'), ...ids('planDeBestiaire')]),
    race: ids('races'),
    carrieresAleatoires: ids('carrieres-aleatoires'),
    career: ids('careers'),
    motivation: ids('motivations'),
    gabaritDeCreature: ids('creatureTemplates'),
  },
  porteurs: {
    'src/data/species.json': { cles: { refChar: 'apparence', refCareer: 'carrieresAleatoires', 'variants[].refCareer': 'carrieresAleatoires' } },
    'src/data/carrieres-aleatoires.json': { cles: { colonne: 'carrieresAleatoires', carriere: 'career' } },
    'src/data/mutation-nature.json': { cles: { race: 'race' } },
    'src/data/pregens.json': { cles: { motivation: 'motivation' } },
    'src/data/creatureTemplates.json': { cles: { requiert: 'gabaritDeCreature', 'options[].requiert': { collection: 'options' } } },
  },
  parPorteur: {
    'species.json › refChar': 71,
    'species.json › refCareer': 61,
    'species.json › variants[].refCareer': 3,
    'carrieres-aleatoires.json › colonne': 21,
    'carrieres-aleatoires.json › carriere': 11,
    'mutation-nature.json › race': 13,
    'pregens.json › motivation': 15,
    'creatureTemplates.json › requiert': 1,
    'creatureTemplates.json › options[].requiert': 4,
  },
  cardinal: 200,
});
