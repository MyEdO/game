// Une migration DATÉE jouée dans un DÉPÔT JETABLE : elle y est COPIÉE, puis lancée dans son propre
// processus. Une migration lit sa racine depuis `import.meta.url` — c'est l'emplacement de la copie
// qui la fait travailler sur le dépôt jetable, jamais sur l'arbre réel.
// Source UNIQUE des outils des bancs de migration : fabrication du dépôt (`depot`, `copieDuCorpus`), écriture
// dans le dépôt (`pose`, seule écriture d'un banc dans le dépôt jetable), témoin d'écriture (`ANTIDATE`, `rienTouche`, `crees`), refus d'avant-écriture (`refuse`), lecture de
// l'arbre (`lireArbre`) et du dépôt (`lireDans`). Les formes canoniques d'un document vivent dans
// `croissance.mjs` (`FORMES`, `serialise`).
import { strict as assert } from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { clotureDImports } from '../../guards/lib/importGraph.mjs';
import { porteDeTousLesProjets } from '../../guards/lib/porteDesProjets.mjs';
import { envDeRendu, exigerLaPorte } from '../../guards/lib/serrureDesProjets.mjs';

const MIGRATIONS = fileURLToPath(new URL('../', import.meta.url));
const RACINE = fileURLToPath(new URL('../../../', import.meta.url));

/** Horodatage ANTIDATÉ de tout fichier posé : une écriture, même à contenu égal, le remonte — le
 *  témoin est déterministe là où l'octet seul ne dit rien (granularité de `mtime` sous Windows). */
export const ANTIDATE = new Date('2000-01-01T00:00:00Z');

/** Le texte d'un fichier de l'ARBRE réel, par chemin relatif à sa racine. */
export const lireArbre = (rel) => fs.readFileSync(path.join(RACINE, rel), 'utf8');

/** Le texte d'un fichier du dépôt jetable `racine`. */
export const lireDans = (racine, rel) => fs.readFileSync(path.join(racine, rel), 'utf8');

/** `texte` posé à `rel` dans le dépôt jetable `racine`, antidaté. Une racine hors de `os.tmpdir()` est refusée :
 *  l'arbre réel n'est jamais écrit par un banc. */
export function pose(racine, rel, texte) {
  const relRacine = path.relative(os.tmpdir(), racine);
  if (!relRacine || relRacine.startsWith('..') || path.isAbsolute(relRacine)) throw new Error(`pose : ${racine} n'est pas un dépôt jetable de os.tmpdir()`);
  const cible = path.join(racine, rel);
  fs.mkdirSync(path.dirname(cible), { recursive: true });
  fs.writeFileSync(cible, texte, 'utf8');
  fs.utimesSync(cible, ANTIDATE, ANTIDATE);
}

/**
 * Dépôt jetable sous `os.tmpdir()` : les chemins `copies` de l'arbre (fichiers ou dossiers) y sont
 * COPIÉS, puis `fichiers` (`{ <rel>: texte }`) y est posé par-dessus, antidaté. REND
 * `{ racine, avant }` — `avant` : la table des textes posés, référence du témoin.
 */
export function depot(fichiers, copies = []) {
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'migr-'));
  for (const rel of copies) fs.cpSync(path.join(RACINE, rel), path.join(racine, rel), { recursive: true });
  const avant = new Map();
  for (const [rel, texte] of Object.entries(fichiers)) {
    pose(racine, rel, texte);
    avant.set(rel, texte);
  }
  return { racine, avant };
}

/**
 * Ce que le dépôt jetable doit porter pour qu'une migration échoue sur son CONTRAT et jamais sur une
 * absence de dépôt. COPIE PURE : aucun lien. `Source/` n'en est pas : il se FORGE (`CHAPITRE_FORGE`, `COMPETENCES_FORGEES`).
 * Les defs d'un registre TS d'art (`src/data/schemas/fonds/defs`, sous `src/data`) sont le catalogue que lit une migration
 * vers son type (#2968 P-art).
 */
const CORPUS = ['src/data', 'src/scenes', 'projets', 'scripts', 'src/lib/ordre.mjs', 'src/lib/coupeAuMot.mjs', 'src/lib/jsonCanonique.mjs', 'src/lib/objet.mjs', 'src/lib/normalize.ts', 'src/lib/regex.ts', 'src/lib/tableTotale.ts', 'docs/raw'];

/** Le `Source/` FORGÉ du dépôt jetable (#5573, design B2, option (ii)) : sous chaque `dir` du registre (`books.json`),
 *  un chapitre inventé, et le chapitre nommé de `2026-08-23-specs-statbloc-hors-pool.mjs`, dix listes inventées de
 *  Spécialisations. Aucune prose du Source n'y est recopiée. */
const CHAPITRE_FORGE = '01 - Forge.md';
const COMPETENCES_FORGEES = {
  rel: 'Source/Warhammer v4 - Livre de base version corrigee/09 - Competences.md',
  texte: [...'ABCDEFGHIJ'].map((l) => `**Forge ${l} (CC)** *de base*\n\n**Spécialisations :** Forgée ${l}, Inventée ${l}\n`).join('\n'),
};

/** Dépôt jetable sous `os.tmpdir()` portant une COPIE du `CORPUS` de l'arbre et son `Source/` forgé. REND sa racine ;
 *  une fabrication qui lève (refus de la serrure, copie) l'efface avant de lever. */
export function copieDuCorpus() {
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'migr-corpus-'));
  try {
    for (const rel of CORPUS) {
      exigerLaPorte(path.join(RACINE, rel), porteDeTousLesProjets, 'copieDuCorpus', { ancetres: true });
      fs.cpSync(path.join(RACINE, rel), path.join(racine, rel), { recursive: true });
    }
    for (const { dir } of JSON.parse(lireDans(racine, 'src/data/books.json'))) if (dir) pose(racine, path.join(dir, CHAPITRE_FORGE), '# Chapitre forgé\n');
    pose(racine, COMPETENCES_FORGEES.rel, COMPETENCES_FORGEES.texte);
  } catch (erreur) {
    efface(racine);
    throw erreur;
  }
  return racine;
}

/** Le dépôt jetable, effacé : il ne porte que des COPIES, rien de l'arbre ne part avec. */
export const efface = (racine) => fs.rmSync(racine, { recursive: true, force: true });

/** Les fichiers posés sont INTACTS (présence, octet, horodatage). REND la liste des fautes. */
export function rienTouche(racine, avant) {
  const fautes = [];
  for (const [rel, texte] of avant) {
    const cible = path.join(racine, rel);
    if (!fs.existsSync(cible)) { fautes.push(`${rel} : SUPPRIMÉ`); continue; }
    if (fs.readFileSync(cible, 'utf8') !== texte) fautes.push(`${rel} : octet DIVERGENT`);
    if (fs.statSync(cible).mtimeMs !== ANTIDATE.getTime()) fautes.push(`${rel} : horodatage remonté (écriture)`);
  }
  return fautes;
}

/** Par racine de dépôt jetable, les dépendances statiques que `joue` y a copiées de l'arbre. */
const dependancesPosees = new Map();

/** Les entrées du dossier `dossier` (relatif à `racine`) qui ne sont ni au nombre des posés, ni une
 *  dépendance que `joue` y a copiée, ni le dossier qui en contient une. */
export function crees(racine, avant, dossier) {
  const poses = new Set([...avant.keys(), ...(dependancesPosees.get(racine) ?? [])]);
  return fs
    .readdirSync(path.join(racine, dossier))
    .map((f) => path.posix.join(dossier, f))
    .filter((rel) => !poses.has(rel) && ![...poses].some((pose) => pose.startsWith(`${rel}/`)))
    .map((rel) => `${rel} : fichier CRÉÉ`);
}

/** La migration jouée dans le dépôt jetable `racine`, copiée s'il ne la porte pas déjà.
 *  Ses dépendances statiques sont lues depuis l'arbre réel ; les fichiers déjà posés sont conservés. L'enfant est l'OUTIL
 *  joué, jamais un test : il lit le `Source/` forgé de sa copie au lecteur du disque, la zone `Source/` désarmée
 *  (`envDeRendu`, `serrureDesProjets.mjs`).
 *  REND `{ code, stdout, stderr, sortie }` — `sortie` : les deux flux mis bout à bout. */
export function joue(racine, migration) {
  const cible = path.join(racine, 'scripts/migrations', migration);
  if (!fs.existsSync(cible)) {
    fs.mkdirSync(path.dirname(cible), { recursive: true });
    fs.copyFileSync(path.join(MIGRATIONS, migration), cible);
  }
  for (const rel of clotureDImports([path.relative(racine, cible)], { racine: RACINE, dynamiques: false, typesEffaces: true })) {
    const destination = path.join(racine, rel);
    if (fs.existsSync(destination)) continue;
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(path.join(RACINE, rel), destination);
    if (!dependancesPosees.has(racine)) dependancesPosees.set(racine, new Set());
    dependancesPosees.get(racine).add(rel.split(path.sep).join('/'));
  }
  const r = spawnSync(process.execPath, [cible], { cwd: racine, env: envDeRendu(), encoding: 'utf8' });
  const stdout = r.stdout ?? '';
  const stderr = r.stderr ?? '';
  return { code: r.status, stdout, stderr, sortie: `${stdout}${stderr}` };
}

/** Un rouge d'AVANT-écriture : sur un dépôt portant `fichiers` (et les `copies` de l'arbre, cf.
 *  `depot`), `migration` sort 1, DEMANDE l'arbitrage, NOMME `message`, et ne touche aucun fichier posé. */
export function refuse(migration, fichiers, message, copies = []) {
  const d = depot(fichiers, copies);
  try {
    const { code, sortie } = joue(d.racine, migration);
    assert.equal(code, 1, `sortie ${code} — la migration devait ARRÊTER : ${sortie.slice(0, 1200)}`);
    assert.ok(sortie.includes('ARBITRAGE REQUIS'), `arrêt sans DEMANDER l’arbitrage : ${sortie.slice(0, 1200)}`);
    assert.ok(sortie.includes(message), `arrêt sans NOMMER « ${message} » : ${sortie.slice(0, 1200)}`);
    assert.deepEqual(rienTouche(d.racine, d.avant), [], 'la migration a écrit alors que l’arrêt précède toute écriture');
  } finally {
    efface(d.racine);
  }
}
