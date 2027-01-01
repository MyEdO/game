// LE CORPUS DES PROJETS DE CAMPAGNE LIVRÉS — `projets/**/<x>-projet.json`, déclaré UNE fois (#4936).
//
// Gardes, tests et générateurs de docs lisent « les projets livrés » ICI, jamais dans une liste tenue à
// la main : une liste manque le projet suivant en silence. Le DESCRIPTEUR (dossier + suffixe + récursivité) est composé tel quel par les racines de
// documents de prose (`RACINES_PROSE`, `proseInline.mjs`) ; `cheminsDesProjetsLivres` en rend les chemins relatifs au
// dépôt, dans l'ordre total de `lister.mjs`, le corpus qu'une suite du jeu passe aux mesures à paquets en paramètre
// (`listerDocuments`, `scripts/docs/lib/structures-scan.mts`), et `listerProjetsLivres` les mêmes relatifs au dossier du
// corpus. Il passe la porte des projets (`porteDesProjets.mjs`, #5037) sous la passe de tous les projets.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cheminsDuCorpus } from './lister.mjs';
import { porteDeTousLesProjets } from './porteDesProjets.mjs';

/** Racine du dépôt, déduite de l'emplacement de ce module (`scripts/guards/lib`). */
const RACINE_DEPOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

/** Le corpus, en descripteur entier : dossier (relatif à la racine du dépôt), suffixe, récursivité. */
export const PROJETS_LIVRES = Object.freeze({ dossier: 'projets', suffixe: '-projet.json', recursif: true });

/** Les compositions des projets, voisines de leurs paquets : ce qu'un projet change à la base, et son livre. MyEdO/game#5215 */
export const COMPOSITIONS_DES_PROJETS = Object.freeze({ dossier: 'projets', suffixe: '/composition.json', recursif: true });

/** Le projet livré `rel` (relatif au dossier du corpus, tel que `listerProjetsLivres` le rend) est-il MANUSCRIT : aucun
 *  générateur n'est son voisin (`generate.mjs` dans son dossier), l'éditeur l'écrit (`hotes/godot/servir.mjs`,
 *  `depot/`) ; sinon il est l'artefact de son générateur. */
export const estManuscrit = (rel, racine = RACINE_DEPOT) =>
  !existsSync(path.join(dossierDesProjetsLivres(racine), path.dirname(rel), 'generate.mjs'));

/** Dossier ABSOLU du corpus sous `racine` (le dépôt par défaut). */
export function dossierDesProjetsLivres(racine = RACINE_DEPOT) {
  return path.join(racine, PROJETS_LIVRES.dossier);
}

/** Les projets livrés en chemins RELATIFS à `racine` (`projets/jeu-de-role/campagnes/arene/arene-projet.json`), séparateur
 *  `/`, triés par unités de code ; le corpus que les suites du jeu passent aux gardes et aux mesures. Un dossier absent
 *  LÈVE : un corpus vide ne passe jamais pour un corpus propre.
 *  @param {string} [racine] racine du dépôt (le dépôt par défaut). @returns {string[]} */
export const cheminsDesProjetsLivres = (racine = RACINE_DEPOT) => cheminsDuCorpus(PROJETS_LIVRES, racine, { porte: porteDeTousLesProjets });

/** Les mêmes chemins, RELATIFS au dossier du corpus (`jeu-de-role/campagnes/arene/arene-projet.json`).
 *  @param {string} [racine] racine du dépôt (le dépôt par défaut). @returns {string[]} */
export const listerProjetsLivres = (racine = RACINE_DEPOT) =>
  cheminsDesProjetsLivres(racine).map((rel) => rel.slice(PROJETS_LIVRES.dossier.length + 1));

/** La composition sous laquelle la porte juge le paquet de chemin `paquet` : le livre et les modifications du fichier voisin
 *  du paquet (`composition.json`), vide sans ce fichier. MyEdO/game#5215 ; MyEdO/game#8116
 *  @param {string} paquet @returns {import('../../../src/data/schemas/catalogue/composition').CompositionDuProjet} */
export function lireLaComposition(paquet) {
  const fichier = path.join(path.dirname(paquet), 'composition.json');
  return existsSync(fichier) ? JSON.parse(readFileSync(fichier, 'utf8')) : {};
}
