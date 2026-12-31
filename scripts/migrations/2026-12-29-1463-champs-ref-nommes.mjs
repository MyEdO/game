/**
 * Migration #1463 — un champ `ref` dit ce qu'il désigne : la citation d'une règle optionnelle s'écrit `citation`, la fiche
 * d'un port de la carte `navalPort`, emboîtée, et la citation d'un péril fluvial, que porte déjà sa `source`, disparaît.
 *
 * ENTRÉES :
 *   - `src/data/reglesOptionnelles.json`
 *   - `src/data/river-perils.json`
 *   - `projets/jeu-de-role/campagnes/loup-et-saumure/loup-et-saumure-projet.json`
 *   - `projets/lustrie/cote-de-lustrie-projet.json`
 *   - `projets/lustrie/skeggi-projet.json`
 *
 * Sortie 1 nominative à la première panne. IDEMPOTENT : un document sans `ref` nu reste tel quel.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FORME_DATA, FORME_PROJET, serialise } from './lib/croissance.mjs';

/** `objet`, sa clé `ref` réécrite par `en`, à sa place. */
const sansRef = (objet, en) => Object.fromEntries(Object.entries(objet).flatMap(([cle, v]) => (cle === 'ref' ? en(v) : [[cle, v]])));
const citer = (v) => [['citation', v]];

const regle = (r) => sansRef(r.variants ? { ...r, variants: r.variants.map((v) => sansRef(v, citer)) } : r, citer);
const lieu = (l) => (l.port ? { ...l, port: sansRef(l.port, (id) => [['navalPort', { id }]]) } : l);
const carte = (projet) => ({ ...projet, worldMap: { ...projet.worldMap, places: projet.worldMap.places.map(lieu) } });

const MIGRATIONS = {
  'src/data/reglesOptionnelles.json': (doc) => doc.map(regle),
  'src/data/river-perils.json': (doc) => ({ ...doc, perils: doc.perils.map((p) => sansRef(p, () => [])) }),
  'projets/jeu-de-role/campagnes/loup-et-saumure/loup-et-saumure-projet.json': carte,
  'projets/lustrie/cote-de-lustrie-projet.json': carte,
  'projets/lustrie/skeggi-projet.json': carte,
};

if (import.meta.main) {
  for (const [rel, migrer] of Object.entries(MIGRATIONS)) {
    const chemin = fileURLToPath(new URL(`../../${rel}`, import.meta.url));
    const brut = readFileSync(chemin, 'utf8');
    const doc = JSON.parse(brut);
    const forme = rel.startsWith('projets/') ? FORME_PROJET : FORME_DATA;
    if (brut !== serialise(doc, forme)) {
      console.error(`ARRÊT — ${rel} : forme non canonique, AUCUNE écriture`);
      process.exit(1);
    }
    const neuf = serialise(migrer(doc), forme);
    if (neuf !== brut) writeFileSync(chemin, neuf, 'utf8');
    console.log(`${rel} — ${neuf === brut ? 'inchangé' : 'migré'}`);
  }
}
