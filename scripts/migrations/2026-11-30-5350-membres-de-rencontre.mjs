/**
 * #5350 — le membre d'une rencontre désigne son personnage de la scène par `ref(PERSONNAGES_DE_LA_SCENE)` (#1468).
 *
 * Entrées : projets/jeu-de-role/campagnes/arene/arene-projet.json, projets/jeu-de-role/campagnes/barge-du-sel/barge-du-sel-projet.json,
 * projets/jeu-de-role/campagnes/loup-et-saumure/loup-et-saumure-projet.json et src/scenes/fixtures/paquet-de-test.json (lus et écrits).
 */
import { fileURLToPath } from 'node:url';
import { migrerLesIdsNus } from './lib/idNuEnRef.mjs';

const racine = fileURLToPath(new URL('../../', import.meta.url));
const membres = { objet: true, cles: { 'scenes[].encounters[].members[].entityId': { collection: 'entities', ouvreur: 'scenes[]' } } };

migrerLesIdsNus({
  racine,
  lot: '5350 membres de rencontre',
  catalogues: {},
  porteurs: {
    'projets/jeu-de-role/campagnes/arene/arene-projet.json': membres,
    'projets/jeu-de-role/campagnes/barge-du-sel/barge-du-sel-projet.json': membres,
    'projets/jeu-de-role/campagnes/loup-et-saumure/loup-et-saumure-projet.json': membres,
    'src/scenes/fixtures/paquet-de-test.json': membres,
  },
  parPorteur: {
    'arene-projet.json › scenes[].encounters[].members[].entityId': 116,
    'barge-du-sel-projet.json › scenes[].encounters[].members[].entityId': 7,
    'loup-et-saumure-projet.json › scenes[].encounters[].members[].entityId': 18,
    'paquet-de-test.json › scenes[].encounters[].members[].entityId': 3,
  },
  cardinal: 144,
});
