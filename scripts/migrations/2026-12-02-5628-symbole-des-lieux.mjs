/**
 * Migration #5628 — le symbole des lieux : le champ `MapPlace.icon` (une icône du registre `src/data/schemas/icons`)
 * devient `MapPlace.motif` (un motif du registre `src/data/schemas/motifs`), la surcharge du symbole que la Taille du lieu
 * donne (`motifDuLieu`, `src/noyau/carteEnVue.ts`). La valeur d'icône ne dit pas toujours la nature du lieu : chaque lieu
 * a sa valeur d'adaptation, tracée au ticket.
 *
 *   porteur                     avant                         après
 *   `worldMap.places[].icon`    un id d'icône (`TABLE`)       `motif` de la table, ou retiré (la Taille donne le symbole)
 *
 * ENTRÉES : écrites et lues — les quatre projets de `projets/jeu-de-role/campagnes/`.
 * CARDINAL ASSERTÉ : `PAR_PROJET` gestes au premier passage. Un lieu qui porte une `icon` absente de `TABLE` ou d'une
 * autre valeur, un fichier hors de son formatage : ARRÊT nominatif (exit 1), AUCUNE écriture. Rejouée sur l'arbre migré :
 * 0 geste, rien ne s'écrit, sortie 0.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const ARENE = 'projets/jeu-de-role/campagnes/arene/arene-projet.json';
const BARGE = 'projets/jeu-de-role/campagnes/barge-du-sel/barge-du-sel-projet.json';
const DILIGENCE = 'projets/jeu-de-role/campagnes/diligence/diligence-projet.json';
const LOUP = 'projets/jeu-de-role/campagnes/loup-et-saumure/loup-et-saumure-projet.json';

/** Par projet, par lieu : son icône avant, et son motif après (`null` : retiré). MyEdO/game#5628 */
const TABLE = {
  [ARENE]: {
    bourg: ['scenario/village', null],
    foret: ['scenario/hameau', 'vegetation/feuillu'],
    marais: ['scenario/piege', 'eau/marais'],
    village: ['journal/mort', 'lieu/ruine'],
  },
  [BARGE]: {
    'quai-du-sel': ['scenario/port', 'lieu/port'],
    'ilot-du-sel': ['scenario/port', 'lieu/port'],
  },
  [DILIGENCE]: {
    'la-diligence': ['scenario/hameau', 'lieu/auberge'],
    'route-principale': ['scenario/voyage', null],
    'auberge-des-sept-rayons': ['scenario/hameau', 'lieu/auberge'],
    altdorf: ['scenario/village', 'lieu/capitale'],
  },
  [LOUP]: {
    salzenmund: ['scenario/port', 'lieu/port'],
    erengrad: ['scenario/port', 'lieu/port'],
  },
};

/** Gestes du premier passage par projet, mesurés le 2026-12-02. */
const PAR_PROJET = { [ARENE]: 4, [BARGE]: 2, [DILIGENCE]: 4, [LOUP]: 2 };

const serialiser = (doc) => `${JSON.stringify(doc, null, 1)}\n`;

const arrets = [];
const aEcrire = [];
const gestesPar = {};
for (const rel of Object.keys(TABLE)) {
  const chemin = join(ROOT, rel);
  const brut = readFileSync(chemin, 'utf8');
  const doc = JSON.parse(brut);
  if (brut !== serialiser(doc)) { arrets.push(`${rel} : formatage non canonique`); continue; }
  let gestes = 0;
  for (const lieu of doc.worldMap?.places ?? []) {
    if (lieu.icon === undefined) continue;
    const entree = TABLE[rel][lieu.id];
    if (!entree || entree[0] !== lieu.icon) { arrets.push(`${rel} › ${lieu.id} : icône « ${lieu.icon} » hors de la table`); continue; }
    gestes += 1;
    const migre = Object.fromEntries(Object.entries(lieu).flatMap(([cle, v]) => (cle !== 'icon' ? [[cle, v]] : entree[1] === null ? [] : [['motif', entree[1]]])));
    for (const cle of Object.keys(lieu)) delete lieu[cle];
    Object.assign(lieu, migre);
  }
  const attendu = PAR_PROJET[rel];
  if (gestes && gestes !== attendu) arrets.push(`${rel} : ${gestes} geste(s), ${attendu} attendu(s)`);
  if (gestes) { gestesPar[rel] = gestes; aEcrire.push([chemin, serialiser(doc)]); }
}

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
for (const [chemin, sortie] of aEcrire) writeFileSync(chemin, sortie, 'utf8');
console.log(`migration 5628 (symbole des lieux) : ${Object.values(gestesPar).reduce((a, b) => a + b, 0)} geste(s) ${JSON.stringify(gestesPar)}.`);
