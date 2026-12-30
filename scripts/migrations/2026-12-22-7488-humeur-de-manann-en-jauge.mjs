/**
 * Migration #7488 — l'Humeur de Manann passe au catalogue des jauges.
 *
 *   fichier             avant                                    après                                             source
 *   `jauges.json`       absent                                   la jauge `humeur-de-manann` et ses facteurs       MDG 15 l.85, l.97-124
 *   `sea-events.json`   `manann {base, portEventMod, factors}`   `humeur {jauge, modDePort, source}`               MDG 15 l.89, l.129
 *   tout document       `{op: 'manann', delta | facteur}`        `{op: 'jauge', jauge, delta | facteur}`           MDG 15 l.97-124
 *
 * Les trois facteurs de `SACRIFICES` reçoivent leur `groupe` (MDG 15 l.85).
 *
 * Entrées : les jeux de données `src/data/*.json`, le paquet de test `src/scenes/fixtures/paquet-de-test.json` et tous les
 * projets livrés `<x>-projet.json` sous `projets/` (`cheminsDesProjetsLivres`).
 *
 * Un document à migrer hors de son formatage, un facteur absent du catalogue, un sacrifice introuvable ou un `jauges.json`
 * déjà là : ARRÊT nominatif (exit 1), AUCUNE écriture. Rejouée sur l'arbre migré : no-op byte-identique.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { cheminsDesProjetsLivres } from '../guards/lib/projetsLivres.mjs';
import { documentOuVide } from './lib/documentOuVide.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CATALOGUE = 'src/data/jauges.json';
const EVENEMENTS = 'src/data/sea-events.json';
const HUMEUR = 'humeur-de-manann';
const SACRIFICES = ['grand-sacrifice', 'sacrifice-moyen', 'petit-sacrifice'];

const lire = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const canoniqueDeScene = (doc) => `${JSON.stringify(doc, null, 1)}\n`;
const documents = [
  ...readdirSync(join(ROOT, 'src/data')).filter((f) => f.endsWith('.json')).map((f) => ({ rel: `src/data/${f}`, canonique: serializeDataset })),
  ...['src/scenes/fixtures/paquet-de-test.json', ...cheminsDesProjetsLivres(ROOT)].map((rel) => ({ rel, canonique: canoniqueDeScene })),
];

const arrets = [];
const ecritures = [];
let gestes = 0;

const { manann } = JSON.parse(documentOuVide(join(ROOT, EVENEMENTS)));
let jauge;
if (manann) {
  if (existsSync(join(ROOT, CATALOGUE))) arrets.push(`${CATALOGUE} : déjà là, alors que ${EVENEMENTS} porte encore « manann »`);
  for (const id of SACRIFICES) if (!manann.factors.some((f) => f.id === id)) arrets.push(`${EVENEMENTS} › manann.factors : « ${id} » introuvable`);
  jauge = {
    id: HUMEUR,
    type: 'jauges',
    label: 'Humeur de Manann',
    porteur: 'navire',
    base: manann.base,
    uneFois: true,
    facteurs: manann.factors.map(({ id, label, effect, source }) => ({ id, label, effect, ...(SACRIFICES.includes(id) ? { groupe: 'sacrifice' } : {}), source })),
    maison: 'Les sacrifices ne sont pas cumulatifs (MDG 15 l.85) ; le livre ne dit pas lequel compte : le meilleur effet obtenu, seul.',
    source: { book: 'mer-des-griffes', page: 130, note: 'ch.15 « Longs voyages » — ÉVÉNEMENTS EN MER, total cumulé par navire (l.85).' },
  };
  ecritures.push([CATALOGUE, serializeDataset([jauge])]);
}
const facteurs = new Set((jauge ?? JSON.parse(lire(CATALOGUE)).find((j) => j.id === HUMEUR))?.facteurs.map((f) => f.id));

/** Le nœud `noeud` migré, au chemin `ou` : l'op `manann`, et la clé `manann` de la racine de `sea-events.json`. */
function migre(noeud, ou) {
  if (Array.isArray(noeud)) return noeud.map((e, i) => migre(e, `${ou}[${i}]`));
  if (typeof noeud !== 'object' || noeud === null) return noeud;
  if (noeud.op === 'manann') {
    const { op: _op, ...charge } = noeud;
    if (charge.facteur !== undefined && !facteurs.has(charge.facteur.id)) arrets.push(`${ou} : facteur « ${charge.facteur.id} » absent de la jauge`);
    gestes += 1;
    return { op: 'jauge', jauge: { id: HUMEUR }, ...charge };
  }
  return Object.fromEntries(Object.entries(noeud).map(([cle, v]) => {
    if (ou !== EVENEMENTS || cle !== 'manann') return [cle, migre(v, `${ou}.${cle}`)];
    gestes += 1;
    return ['humeur', { jauge: { id: HUMEUR }, modDePort: v.portEventMod, source: v.source }];
  }));
}

for (const { rel, canonique } of documents) {
  const brut = lire(rel);
  const doc = JSON.parse(brut);
  const avant = gestes;
  const neuf = migre(doc, rel);
  if (gestes === avant) continue;
  if (brut !== canonique(doc)) arrets.push(`${rel} : forme non canonique`);
  ecritures.push([rel, canonique(neuf)]);
}

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
for (const [rel, texte] of ecritures) writeFileSync(join(ROOT, rel), texte, 'utf8');
console.log(`migration 7488 (Humeur de Manann en jauge) : ${gestes} geste(s), ${ecritures.length} fichier(s).`);
