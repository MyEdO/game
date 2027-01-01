/**
 * Migration #5277 lot L2a — le Tableau des Événements (LDB 22) rejoint la famille canonique des tables d'effets
 * (`src/data/tables.json`, schéma `src/data/schemas/defs/regles/tables.ts`) : `src/data/interludeEvents.json` disparaît.
 *
 * Chaque rangée garde son `id` stable, sa fourchette et son `label` ; sa prose recopiée (`desc`) cède la place à
 * l'adresse du passage au livre (`descRef`, section de la rangée dans `Source/…/22 - Evenements.md`), et son
 * vocabulaire `fx` à des `GameOp` (`OPS`, ci-dessous), une op par effet chiffré du texte.
 *
 * Entrées : `src/data/interludeEvents.json`, `src/data/tables.json`, `Source/` (chapitre 22 du LDB).
 * FAIL-FAST : une rangée sans ops déclarées, ou une adresse qui ne résout pas, arrête tout (exit 1), sans écriture.
 * Sans le fichier historique, rien ne se migre, même si la table a été retirée du corpus depuis.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs';
import { estErreur, fragmentBlocs, unitesDeLAdresse } from '../../src/data/schemas/source/decoupe/chapitre.ts';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SOURCE = join(ROOT, 'src/data/interludeEvents.json');
const CIBLE = join(ROOT, 'src/data/tables.json');
const ID = 'tableau-des-evenements';

/** Les ops de chaque rangée, au texte du LDB 22 (ligne citée). Une rangée sans effet chiffré joué porte `[]`. */
const OPS = {
  'allie-inculpe': [],
  'encheres-esoteriques': [],
  trahison: [],
  imprevu: [],
  'eh-tu-as-renverse-ma-pinte': [],
  'repression-du-crime': [{ op: 'revenusInterdits', classes: ['roublards'], groupe: true }], // l.32
  'le-prevot-arrive': [{ op: 'perteDeBourse', pct: 30, groupe: true }], // l.36
  'fausse-monnaie': [{ op: 'revenusDIntermede', pct: -20, groupe: true }, { op: 'depotsDIntermede', pct: -20, groupe: true }], // l.40
  'profits-abondants': [{ op: 'revenusDIntermede', pct: 50, classes: ['riverains'], groupe: true }], // l.44
  'un-homme-averti-en-vaut-deux': [{ op: 'attrMod', attr: 'fortune', mod: 1, pourLaProchaineAventure: true }], // l.48
  festivites: [{ op: 'activitesDIntermede', delta: -1 }], // l.52
  'meteo-defavorable': [],
  'meteo-radieuse': [],
  'mauvaise-recolte': [{ op: 'revenusInterdits', classes: ['ruraux'], groupe: true }], // l.64
  'maladie-pernicieuse': [{ op: 'exposeDisease', disease: { id: 'flux-sanglant' } }], // l.68
  'complications-monstrueuses': [{ op: 'revenusInterdits', groupe: true }], // l.72
  'l-etreinte-de-morr': [],
  'nouvelle-lune': [{ op: 'revenusDIntermede', pct: 20, classes: ['roublards'], groupe: true }], // l.83
  'vieilles-dettes': [{ op: 'activitesDIntermede', delta: -1 }], // l.87
  'opportunite-de-passage': [{ op: 'revenusDIntermede', pct: 50, classes: ['citadins', 'ruraux'], groupe: true }], // l.91
  'paix-et-serenite': [],
  colporteur: [],
  'animal-domestique-malade': [],
  'mise-a-sac': [{ op: 'planquePillee' }], // l.107
  emeutes: [{ op: 'revenusInterdits', classes: ['courtisans'], groupe: true }, { op: 'failliteBancaire' }], // l.111
  kleptomane: [{ op: 'perteDeBourse', pct: 50 }], // l.115
  'soupconne-d-heresie': [],
  suspect: [{ op: 'activitesDIntermede', delta: -1, groupe: true }, { op: 'revenusInterdits', classes: ['roublards'], groupe: true }], // l.123
  'rien-a-signaler': [],
  'consideration-inattendue': [],
  'mercenaires-particuliers': [],
};

/** La section du chapitre 22 qui porte la rangée : son titre commence par sa fourchette (`01–03`, `98–00`). */
const deux = (n) => String(n % 100).padStart(2, '0');
const sectionDe = (rangee) => `${deux(rangee.min)}-${deux(rangee.max)}-${rangee.id}`;

const tables = JSON.parse(readFileSync(CIBLE, 'utf8'));
if (!existsSync(SOURCE)) {
  console.log('interludeEvents.json : source historique absente, rien à écrire');
  process.exit(0);
}
const doc = JSON.parse(readFileSync(SOURCE, 'utf8'));
const chapitre = LECTEUR_DU_DISQUE.lire(doc.source.book, '22');
if (!chapitre) throw new Error(`${ID} : chapitre 22 de ${doc.source.book} introuvable`);
const erreurs = [];
const entries = doc.entries.map((r) => {
  const ops = OPS[r.id];
  if (!ops) erreurs.push(`${r.id} : aucune op déclarée`);
  const descRef = { book: doc.source.book, ch: '22', parts: [fragmentBlocs(chapitre, { sec: sectionDe(r), secOcc: 1, b0: 0, b1: 0 })] };
  const unites = unitesDeLAdresse(chapitre, descRef);
  if (estErreur(unites)) erreurs.push(`${r.id} : ${unites.error} ${unites.detail}`);
  return { id: r.id, min: r.min, max: r.max, label: r.label, descRef, ops: ops ?? [] };
});
if (erreurs.length) { console.error(erreurs.join('\n')); process.exit(1); }
tables.push({ id: ID, type: 'tables', label: doc.label, source: doc.source, die: doc.die, entries });
writeFileSync(CIBLE, serializeDataset(tables));
rmSync(SOURCE);
console.log(`${ID} : ${entries.length} rangées migrées`);
