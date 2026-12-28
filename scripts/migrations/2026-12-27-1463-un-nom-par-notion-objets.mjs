/**
 * Migration #1463, deuxième lot — les notions d'un objet et d'un personnage n'ont qu'un nom de champ : `qualities`, `quality`,
 * `damage`, `reach`, `range`, `price`, `symptom`, `disease`, `sex`, `shape`, `appearance`, `carriere`, `race`, `species`,
 * `statut`, `cargo`, `groupes`, `role`, `label`.
 *
 * GESTE : chaque clé de `REGLES`, à toute profondeur, prend le nom gardé, à son rang. Un homonyme prend le nom de sa propre
 * notion : la qualité d'un repos (`qualiteDuRepos`), l'objet dont une arme accordée tient (`objet`), la perte de Blessures qui
 * compte pour des Dégâts (`enDegats`). Une espèce que la donnée lit à la race (`races.json`) dit `race` ou `races`.
 *
 * ENTRÉES : `documentsDe` (`lib/renommage.mjs`).
 * CARDINAL ASSERTÉ par clé, IDEMPOTENT, FAIL-FAST avant toute écriture (`jouerLeRenommage`).
 */
import { fileURLToPath } from 'node:url';
import { jouerLeRenommage } from './lib/renommage.mjs';

const op = (nom) => (porteur) => porteur.op === nom;
const type = (nom) => (porteur) => porteur.type === nom;
const sous = (...cles) => (_, chemin) => cles.includes(chemin.at(-1));
const jeu = (nom) => (_, __, rel) => rel === `src/data/${nom}.json`;

const REGLES = [
  { cle: 'qualites', nom: 'qualities' },
  { cle: 'qualite', nom: 'quality', ou: sous('valeurs', 'biens', 'baisseDIndice') },
  { cle: 'qualite', nom: 'quality', ou: op('reparerUnObjet') },
  { cle: 'quality', nom: 'qualiteDuRepos', ou: sous('rest') },
  { cle: 'degats', nom: 'enDegats', ou: op('wounds') },
  { cle: 'degats', nom: 'damage', ou: (porteur, chemin) => porteur.op !== 'wounds' && chemin.at(-1) !== 'win' },
  { cle: 'allonge', nom: 'reach' },
  { cle: 'portee', nom: 'range', ou: (_, chemin) => ['breathAttack', 'armeDeJet', 'distraire'].includes(chemin.at(-1)) || chemin.slice(-2).join('.') === 'qui.auChoix' },
  { cle: 'prix', nom: 'price' },
  { cle: 'cout', nom: 'price', ou: (_, chemin, rel) => rel === 'src/data/lieux-services.json' && chemin.at(-1) === 'niveaux' },
  { cle: 'symptomId', nom: 'symptom' },
  { cle: 'maladie', nom: 'disease', ou: sous('risque', 'lassitude') },
  { cle: 'sexe', nom: 'sex' },
  { cle: 'forme', nom: 'shape', ou: jeu('apparences') },
  { cle: 'apparence', nom: 'appearance' },
  { cle: 'form', nom: 'objet', ou: op('grantWeapon') },
  { cle: 'career', nom: 'carriere', ou: type('careerLevels') },
  { cle: 'espece', nom: 'race' },
  { cle: 'especes', nom: 'races', ou: (porteur, chemin) => porteur.type === 'factions' || chemin.at(-2) === 'factions' },
  { cle: 'especes', nom: 'species' },
  { cle: 'status', nom: 'statut', ou: jeu('careerLevels') },
  { cle: 'cargaison', nom: 'cargo' },
  { cle: 'fret', nom: 'cargo' },
  { cle: 'groups', nom: 'groupes' },
  { cle: 'libelle', nom: 'label', ou: sous('retireParSoins') },
  { cle: 'roleId', nom: 'role' },
];

const CARDINAL = {
  'qualites→qualities': 208, 'fret→cargo': 8, 'prix→price': 255, 'qualite→quality': 17, 'forme→shape': 9,
  'especes→species': 9, 'career→carriere': 846, 'status→statut': 869, 'apparence→appearance': 26, 'cargaison→cargo': 24,
  'allonge→reach': 15, 'degats→enDegats': 57, 'degats→damage': 36, 'libelle→label': 9, 'espece→race': 27, 'sexe→sex': 28, 'maladie→disease': 22,
  'cout→price': 58, 'quality→qualiteDuRepos': 1, 'symptomId→symptom': 149, 'portee→range': 11, 'form→objet': 9,
  'groups→groupes': 3, 'especes→races': 8, 'roleId→role': 9,
};

jouerLeRenommage({ racine: fileURLToPath(new URL('../../', import.meta.url)), titre: 'migration 1463, les objets et les personnages', regles: REGLES, cardinal: CARDINAL });
