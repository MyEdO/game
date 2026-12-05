/**
 * Migration #5998 — le livre du projet Malepierre (`projets/malepierre/livre.json`) devient le livre fan
 * *Peuples du bestiaire* de la base commune : tout jeu qui pose la règle optionnelle `creation-peuples-du-bestiaire`
 * offre ses espèces à la création. Clem, 2026-12-05 : « On devrait partager des livres entre projets quand plusieurs s
 * en servent. Ca revient à créer non livre fanmade et ça ne sera pas le premier ». Fiche
 * `user-arbitrage-peuples-du-bestiaire`.
 *
 * GESTES, joués une seule fois :
 *  1. `books.json` : le livre `peuples-du-bestiaire`, rayon `Contenu fan`, sans `dir` ni `pdf`, `sansFolio` ;
 *  2. `reglesOptionnelles.json` : la règle `creation-peuples-du-bestiaire` (LDB 77 l.110 / CRB 102 l.19), défaut
 *     `false`, après `creation-ogre-jouable` ;
 *  3. chaque document des datasets du livre est recopié à la fin de son dataset de la base, ids inchangés :
 *     `source.book` passe au livre fan, la prose (`label`, `maison`, `source.note`) cesse de nommer le projet
 *     (`NEUTRE`), chaque Tableau des Races aléatoires prend l'id neutre `races-<jeu>-peuples-du-bestiaire` (aucune
 *     donnée ni aucun code ne le cite : la table se choisit par son jeu de races), et chaque espèce de `species.json` prend `gatedByRule` vers la règle, après `refCareer` ;
 *  4. `projets/malepierre/livre.json` est SUPPRIMÉ.
 *
 * ENTRÉES : lu puis SUPPRIMÉ — `projets/malepierre/livre.json` ; écrits — `src/data/books.json`,
 * `reglesOptionnelles.json`, `races.json`, `mutation-nature.json`, `species.json`, `carrieres-aleatoires.json`,
 * `especesCrb.json`, `especes-aleatoires.json`.
 *
 * MARQUEUR D'IDEMPOTENCE : l'existence de `livre.json` ; absent = rejeu, aucune écriture, sortie 0. ARRÊT nominatif
 * (sortie 1), AUCUNE écriture : un dataset de la base non canonique, un dataset du livre sans fichier de base, un id du
 * livre déjà pris dans son dataset, le livre ou la règle déjà présents, un document qui nomme encore le projet.
 */
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { tableTotale } from '../../src/lib/tableTotale.ts';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const LIVRE = join(RACINE, 'projets/malepierre/livre.json');
const DATA = join(RACINE, 'src/data');
const ANCIEN = 'livre-de-malepierre';
const ID_DU_LIVRE = 'peuples-du-bestiaire';
const ID_DE_LA_REGLE = 'creation-peuples-du-bestiaire';

const LIVRE_FAN = {
  id: ID_DU_LIVRE,
  type: 'books',
  label: 'Peuples du bestiaire',
  abbr: 'PDB',
  language: 'VF',
  folder: 'Contenu fan',
  sansFolio: true,
};

const REGLE = {
  id: ID_DE_LA_REGLE,
  type: 'reglesOptionnelles',
  label: 'Peuples du bestiaire jouables',
  ref: 'LDB 77 l.110 / CRB 102 l.19',
  source: { book: 'livre-de-base', page: 314 },
  group: 'Création',
  kind: 'flag',
  default: false,
  hint: 'Ajoute les espèces du livre Peuples du bestiaire (gobelins, orcs, goules, gors, ungors, skavens) comme espèces jouables, en 4e comme en 5e : le Tableau des Races aléatoires devient celui qui les porte et elles apparaissent dans la grille de sélection. Désactivé par défaut.',
};

/** Les tournures de prose qui nommaient le projet, et leur forme neutre. */
const NEUTRE = [
  [/^Race de Malepierre, /, 'Race du livre Peuples du bestiaire (MyEdO/game#5998), '],
  [/^Espèce de Malepierre dérivée /, 'Espèce du livre Peuples du bestiaire (MyEdO/game#5998) dérivée '],
  [/chaque race de Malepierre /, 'chaque race du livre Peuples du bestiaire (MyEdO/game#5998) '],
  [/ — avec les races de Malepierre$/, ' — avec les Peuples du bestiaire'],
  [/^(colonne de carrières des [^ ]+) de Malepierre$/, '$1'],
];

function arreter(message) {
  console.error(`Migration #5998, aucune écriture : ${message}`);
  process.exit(1);
}

if (!existsSync(LIVRE)) {
  console.log('Migration #5998 : no-op (livre.json déjà versé à la base).');
  process.exit(0);
}

const livre = JSON.parse(readFileSync(LIVRE, 'utf8'));
const neutre = (texte) => NEUTRE.reduce((t, [re, par]) => t.replace(re, par), texte);

/** Le document `d` du livre, versé à la base. */
function verse(d, fichier) {
  const { source, maison, label, ...reste } = d;
  const out = { ...reste, label: neutre(label) };
  if (fichier === 'especes-aleatoires.json') out.id = d.id.replace(/-malepierre$/, `-${ID_DU_LIVRE}`);
  if (source) out.source = { ...source, book: source.book === ANCIEN ? ID_DU_LIVRE : source.book, ...(source.note ? { note: neutre(source.note) } : {}) };
  if (maison) out.maison = neutre(maison);
  const ordonne = tableTotale(Object.keys(d), (k) => out[k]);
  if (fichier !== 'species.json') return ordonne;
  return Object.fromEntries(Object.entries(ordonne).flatMap(([k, v]) => (k === 'refCareer' ? [[k, v], ['gatedByRule', { id: ID_DE_LA_REGLE }]] : [[k, v]])));
}

const ecritures = new Map();
const lireLaBase = (fichier) => {
  const chemin = join(DATA, fichier);
  if (!existsSync(chemin)) arreter(`${fichier} : aucun dataset de la base`);
  const brut = readFileSync(chemin, 'utf8');
  if (serializeDataset(JSON.parse(brut)) !== brut) arreter(`${fichier} : forme non canonique`);
  return JSON.parse(brut);
};

const books = lireLaBase('books.json');
if (books.some((b) => b.id === ID_DU_LIVRE)) arreter(`books.json : le livre ${ID_DU_LIVRE} existe déjà`);
ecritures.set('books.json', [...books, LIVRE_FAN]);

const regles = lireLaBase('reglesOptionnelles.json');
if (regles.some((r) => r.id === ID_DE_LA_REGLE)) arreter(`reglesOptionnelles.json : la règle ${ID_DE_LA_REGLE} existe déjà`);
const apres = regles.findIndex((r) => r.id === 'creation-ogre-jouable');
if (apres === -1) arreter('reglesOptionnelles.json : creation-ogre-jouable introuvable');
ecritures.set('reglesOptionnelles.json', [...regles.slice(0, apres + 1), REGLE, ...regles.slice(apres + 1)]);

for (const [fichier, documents] of Object.entries(livre)) {
  if (fichier === 'books.json') continue;
  const base = lireLaBase(fichier);
  const pris = new Set(base.map((d) => d.id));
  const verses = documents.map((d) => verse(d, fichier));
  for (const d of verses) {
    if (pris.has(d.id)) arreter(`${fichier} : l'id ${d.id} est déjà pris`);
    if (/malepierre/i.test(JSON.stringify(d))) arreter(`${fichier} › ${d.id} : le document nomme encore le projet`);
  }
  ecritures.set(fichier, [...base, ...verses]);
}

for (const [fichier, documents] of ecritures) writeFileSync(join(DATA, fichier), serializeDataset(documents), 'utf8');
unlinkSync(LIVRE);
console.log(`Migration #5998 : ${[...ecritures.keys()].join(', ')} écrits ; livre.json supprimé.`);
