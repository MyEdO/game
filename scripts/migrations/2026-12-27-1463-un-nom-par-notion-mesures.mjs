/**
 * Migration #1463, troisième lot — les mesures n'ont qu'un nom de champ, leur unité comprise : `radiusM`, `rangeM`, `longueurM`,
 * `largeurM`, `hauteurM`, `metres`, `heures`, `jours`, `semaines`, `duration`, `unite`, `facteur`, `niveau`, `size`, `couleur`.
 *
 * GESTE : chaque clé de `REGLES`, à toute profondeur, prend le nom gardé, à son rang. Un homonyme prend le nom de sa propre
 * notion : la vente à l'unité (`uniteVendue`), la paie en multiple de la solde (`foisLaSolde`).
 *
 * ENTRÉES : `documentsDe` (`lib/renommage.mjs`).
 * CARDINAL ASSERTÉ par clé, IDEMPOTENT, FAIL-FAST avant toute écriture (`jouerLeRenommage`).
 */
import { fileURLToPath } from 'node:url';
import { jouerLeRenommage } from './lib/renommage.mjs';

const op = (nom) => (porteur) => porteur.op === nom;
const sous = (...cles) => (_, chemin) => cles.includes(chemin.at(-1));
const jeu = (nom) => (_, __, rel) => rel === `src/data/${nom}.json`;
const batis = (_, __, rel) => rel === 'src/data/modeles-de-batiment.json' || rel.startsWith('src/scenes/villes/');

const REGLES = [
  { cle: 'radiusMeters', nom: 'radiusM' },
  { cle: 'rayonMeters', nom: 'radiusM' },
  { cle: 'rayonM', nom: 'radiusM' },
  { cle: 'radiusInnerMeters', nom: 'radiusInnerM' },
  { cle: 'rayon', nom: 'radiusM', ou: (_, __, rel) => !['src/data/merchants.json', 'projets/malepierre/composition.json'].includes(rel) },
  { cle: 'radius', nom: 'radiusM', ou: op('castWard') },
  { cle: 'voisinageMeters', nom: 'voisinageM' },
  { cle: 'hopMeters', nom: 'hopM' },
  { cle: 'rangeMeters', nom: 'rangeM' },
  { cle: 'porteeM', nom: 'rangeM' },
  { cle: 'meters', nom: 'metres' },
  { cle: 'lengthM', nom: 'longueurM' },
  { cle: 'lengthMeters', nom: 'longueurM' },
  { cle: 'widthM', nom: 'largeurM' },
  { cle: 'wM', nom: 'largeurM' },
  { cle: 'hM', nom: 'hauteurM', ou: sous('layers', 'courses') },
  { cle: 'largeur', nom: 'longueurM', ou: (porteur) => porteur.type === 'partiesDuChantier' },
  { cle: 'largeur', nom: 'largeurM', ou: batis },
  { cle: 'largeur', nom: 'largeurM', ou: (porteur) => porteur.kind === 'area' },
  { cle: 'hauteur', nom: 'hauteurM', ou: batis },
  { cle: 'hours', nom: 'heures' },
  { cle: 'days', nom: 'jours' },
  { cle: 'weeks', nom: 'semaines' },
  { cle: 'month', nom: 'mois' },
  { cle: 'day', nom: 'jour' },
  { cle: 'duree', nom: 'duration' },
  { cle: 'unit', nom: 'uniteVendue', ou: jeu('merchantFamilies') },
  { cle: 'unit', nom: 'unite' },
  { cle: 'factor', nom: 'facteur' },
  { cle: 'mult', nom: 'facteur' },
  { cle: 'multiplicateur', nom: 'facteur' },
  { cle: 'mul', nom: 'foisLaSolde' },
  { cle: 'level', nom: 'niveau' },
  { cle: 'levels', nom: 'niveaux' },
  { cle: 'taille', nom: 'size', ou: jeu('structures') },
  { cle: 'tailles', nom: 'sizes' },
  { cle: 'color', nom: 'couleur' },
];

const CARDINAL = {
  'level→niveau': 957, 'factor→facteur': 320, 'widthM→largeurM': 7, 'lengthM→longueurM': 79, 'color→couleur': 221,
  'hM→hauteurM': 44, 'levels→niveaux': 267, 'rayon→radiusM': 13, 'rayonMeters→radiusM': 2, 'days→jours': 23,
  'multiplicateur→facteur': 1, 'mul→foisLaSolde': 4, 'radiusMeters→radiusM': 133, 'duree→duration': 72, 'unit→unite': 706,
  'meters→metres': 305, 'unit→uniteVendue': 1, 'weeks→semaines': 4, 'largeur→largeurM': 1601, 'hauteur→hauteurM': 1789,
  'porteeM→rangeM': 8, 'hours→heures': 40, 'tailles→sizes': 5, 'rayonM→radiusM': 311, 'voisinageMeters→voisinageM': 1,
  'hopMeters→hopM': 5, 'lengthMeters→longueurM': 17, 'rangeMeters→rangeM': 48, 'radius→radiusM': 2, 'wM→largeurM': 9,
  'taille→size': 19, 'mult→facteur': 11, 'radiusInnerMeters→radiusInnerM': 2, 'month→mois': 6, 'day→jour': 6,
};

jouerLeRenommage({ racine: fileURLToPath(new URL('../../', import.meta.url)), titre: 'migration 1463, les mesures', regles: REGLES, cardinal: CARDINAL });
