/**
 * Migration #6026 — la matière d'une arme, au vocabulaire de la matière d'armure (`matiereDArmureSchema`).
 *
 * GESTES :
 *  1. `weaponGroups.json` : le champ `material` d'un Groupe d'armure devient `matiere` (un concept, un terme).
 *  2. `trappings.json` : `matiere: 'metal'` sur les armes de mêlée métalliques de `METAL`. LDB 48 l.134 ; AA 08 l.120,
 *     l.128, l.153, l.228, l.234, l.268, l.351 ; le reste est une valeur maison. Aucune donnée sur les armes de tir ni
 *     les projectiles.
 *  3. `creatures.json` : sur le Trait `arme` d'une fiche de `ARMES_DE_METAL`, `matiere: 'metal'` et sa raison `maison` ;
 *     sur celui d'une fiche de `ATTAQUES_DE_CORPS`, `natural: true` (LDB 85 l.33).
 *
 * ENTRÉES : écrites — `src/data/weaponGroups.json`, `src/data/trappings.json`, `src/data/creatures.json`.
 * FORME D'AVANT SEULE : un Groupe sans `material`, une arme qui porte déjà une `matiere`, un Trait `arme` qui porte
 * déjà `matiere`, `natural` ou un objet du catalogue, ou une entrée absente, sont laissés tels quels.
 * FAIL-FAST — avant toute écriture, sortie 1 : un fichier hors de son formatage ; un Groupe qui porte à la fois
 * `material` et `matiere`.
 * IDEMPOTENT : rejouée sur l'état final, aucun geste n'est à faire et rien ne s'écrit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const F = { groupes: 'src/data/weaponGroups.json', trappings: 'src/data/trappings.json', creatures: 'src/data/creatures.json' };

const fautes = [];
const docs = new Map();
for (const rel of Object.values(F)) {
  const texte = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const doc = JSON.parse(texte);
  if (serializeDataset(doc) !== texte) fautes.push(`${rel} : formatage non canonique`);
  docs.set(rel, { doc, avant: texte });
}
const doc = (rel) => docs.get(rel).doc;
let gestes = 0;

// 1. Groupes d'armure.
for (const g of doc(F.groupes)) {
  if (!('material' in g)) continue;
  if ('matiere' in g) { fautes.push(`weaponGroups.json › ${g.id} : « material » et « matiere »`); continue; }
  const copie = Object.entries(g).map(([k, v]) => (k === 'material' ? ['matiere', v] : [k, v]));
  for (const k of Object.keys(g)) delete g[k];
  Object.assign(g, Object.fromEntries(copie));
  gestes++;
}

// 2. Armes de mêlée métalliques.
const METAL = [
  // LDB 48 l.134
  'dague', 'arme-simple', 'lance', 'epee-batarde', 'epee-de-cour', 'fleuret', 'rapiere', 'dague-ballock', 'main-gauche',
  // AA 08 l.153, l.228, l.234, l.268, l.351
  'pique-d-armes', 'coup-de-poing', 'gantelet-verrouille', 'fleau', 'fleau-d-armes', 'zweihander', 'zweihander-flamberge',
  // maison : lame, pointe ou tête de métal
  'hallebarde', 'pique', 'couteau', 'cimeterre', 'lance-de-cavalerie', 'demi-lance-de-cavalerie', 'marteau-a-bec-de-corbin',
  'grande-hache', 'marteau-de-guerre', 'pioche-a-deux-mains', 'brise-epee', 'sabre', 'gaffe-2', 'gantelet-a-pointes',
  'griffe-de-tigre', 'ahlspiess', 'attrape-coquin', 'hache-d-armes', 'pertuisane-fauchard', 'serpe-de-guerre',
  'malelame-a-deux-mains', 'malelame-a-une-main', 'griffes-de-poing', 'dague-funeste', 'lame-a-poignee-en-bois-de-cerf',
  'surin-de-l-aigle', 'silence', 'dague-voleuse-de-chance', 'epee-de-retenue', 'hache-de-fureur-incessante', 'arme-caudale',
  'dague-coup-de-poing', 'lame-de-corruption', 'lame-de-nurglitch', 'lame-malemaudite', 'epee-de-peste', 'lame-du-dragon',
  'lames-rouges', 'epee-de-distorsion', 'poing-de-fer', 'boulet', 'encensoir-de-la-peste', 'fleau-d-attention-non-sollicitee',
  'dechireur-de-sociabilite', 'poings-d-ignominie', 'drakesmalice',
];
const trappings = new Map(doc(F.trappings).map((t) => [t.id, t]));
for (const id of METAL) {
  const t = trappings.get(id);
  if (!t || t.categorie !== 'melee' || t.matiere !== undefined) continue;
  t.matiere = 'metal';
  gestes++;
}

// 3. Traits `arme` du bestiaire, hors catalogue.
const ARME_MANUFACTUREE = 'Arme manufacturée : lame, pointe ou tête de métal (LDB 48 l.134 ; LRCC 23 l.245), #6026.';
const ARMES_DE_METAL = [
  'humain', 'nain', 'halfling', 'elfe-haut-et-sylvain', 'bella-la-noire', 'pol-dankels', 'squelette', 'vampire', 'gor',
  'minotaure', 'ungor', 'cultiste', 'guerrier-du-chaos', 'orc', 'gobelin', 'guerrier-des-clans', 'vermine-de-choc',
  'choses-du-bois-mort', 'prototype-du-clan-skryre', 'enfant-d-ulric', 'jaego-roth', 'long-drong-silver',
  'pretres-de-la-peste', 'tirailleurs', 'seigneurs-de-guerre', 'doppelgangers', 'zoats', 'verminarque-du-rat-cornu',
  'acolytes-kairic', 'armure-animee', 'adalbert-knopp-inzel', 'leonard-ecuyer', 'garde-noir-de-morr',
  'chasseur-de-primes-dslf', 'brunner',
];
const ATTAQUES_DE_CORPS = [
  'araignee-geante', 'cheval', 'chien', 'loup', 'ours', 'pigeon', 'rat-geant', 'sanglier', 'serpent', 'basilic',
  'bete-des-marais', 'demigriffon', 'dragon', 'griffon', 'hyppogriffe', 'hydre', 'jabberslythe', 'manticore', 'pegase',
  'squig-des-cavernes', 'vouivre', 'chauve-souris-vampire-varghulf', 'loup-funeste', 'destrier-cheval-de-guerre-lourd',
  'loup-blanc', 'chien-de-trait', 'cheval-de-trait', 'cheval-de-trait-lourd', 'boeuf', 'cheval-de-monte',
  'cheval-de-guerre-leger', 'mule', 'ane', 'poney', 'blaireau', 'coatl', 'terradons', 'abominations-de-malefosse',
  'chauves-souris-ordinaire', 'chauve-souris-geantes', 'tortues-dragon', 'elementaire-monstrueuse', 'elementaire-enorme',
  'elementaire-grande', 'elementaire-moyenne', 'elementaire-petite', 'scarabees-geants', 'scorpions-geants',
  'hiboux-ordinaire', 'hiboux-geants', 'palourde-des-sables', 'renard', 'loutre', 'lapin', 'corneille', 'ecureuil',
  'hermine', 'nuees', 'coursiers-demoniaques', 'betes-de-slaanesh', 'castors-geants', 'cauchemars', 'requins', 'vautours',
  'dragons-zombies', 'serpents-d-anomoq', 'ambull',
];
const aMelee = new Set(doc(F.trappings).filter((t) => t.categorie === 'melee').map((t) => t.id));
const creatures = new Map(doc(F.creatures).map((c) => [c.id, c]));
const traitsArme = (id) => (creatures.get(id)?.traits ?? [])
  .filter((t) => t.id === 'arme' && t.matiere === undefined && t.natural === undefined && !aMelee.has(t.arg));
for (const id of ARMES_DE_METAL) {
  for (const t of traitsArme(id)) {
    if (t.maison !== undefined) { fautes.push(`creatures.json › ${id} : Trait « arme » déjà à raison maison`); continue; }
    t.matiere = 'metal';
    t.maison = ARME_MANUFACTUREE;
    gestes++;
  }
}
for (const id of ATTAQUES_DE_CORPS) {
  for (const t of traitsArme(id)) {
    if (t.shape !== undefined) { fautes.push(`creatures.json › ${id} : Trait « arme » à forme`); continue; }
    t.natural = true;
    gestes++;
  }
}

if (fautes.length) {
  console.error(`ARRÊT — rien n'est écrit :\n${fautes.join('\n')}`);
  process.exit(1);
}
for (const [rel, { doc: d, avant }] of docs) {
  const apres = serializeDataset(d);
  if (apres !== avant) fs.writeFileSync(path.join(ROOT, rel), apres);
}
console.log(`migration 6026 matière des armes : ${gestes} geste(s).`);
