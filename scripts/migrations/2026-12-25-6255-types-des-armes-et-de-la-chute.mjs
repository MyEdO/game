/**
 * Migration #6255 — une chute, une arme contondante et une hache disent le Type de leurs Dégâts.
 *
 * GESTE, une entrée ou un champ absent se pose, un champ présent demeure : les Types `chute`, `contondant` et `hache` de
 * `damage-types.json`, chacun avec son premier porteur ; `degatsDeChute.typeDeDegats` de la règle `chute`, variante comprise ; `typesDeDegats` des armes ci-dessous,
 * valeur maison (une arme à lame n'écrase pas). LDB 15 l.80 ; CRB 037 l.45 ; VDM 06 l.315, l.484.
 *
 * ENTRÉES : `src/data/{damage-types,regles,trappings}.json`.
 *
 * GARDE D'ENTRÉE : un fichier hors de son formatage : ARRÊT nominatif (exit 1), AUCUNE écriture. Une entrée retirée depuis se passe.
 * IDEMPOTENT : rejouée sur l'arbre migré, 0 geste, rien ne s'écrit.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const TYPES = [
  { id: 'chute', type: 'damage-types', label: 'Chute', source: { book: 'livre-de-base', page: 166, note: 'LDB 15 l.80' } },
  { id: 'contondant', type: 'damage-types', label: 'Contondant', source: { book: 'vents-de-la-magie', page: 87, note: 'VDM 06 l.315' } },
  { id: 'hache', type: 'damage-types', label: 'Hache', source: { book: 'vents-de-la-magie', page: 89, note: 'VDM 06 l.484' } },
];
const ARMES = {
  contondant: [
    'baton-de-combat', 'massue', 'marteau-a-bec-de-corbin', 'marteau-de-guerre', 'marteau-nain', 'grand-marteau-nain', 'fleau', 'fleau-a-grain', 'fleau-d-armes',
    'matraque-2', 'boulet', 'encensoir-de-la-peste', 'fleau-encensoir', 'massue-ogre', 'grande-massue-ogre', 'massue-d-obsinite', 'masse-cloutee-d-obsinite',
    'massue-brise-tibias', 'baton-enchante', 'baton-de-corruption', 'baton-de-lileath', 'fleau-d-attention-non-sollicitee', 'ghal-maraz', 'ghal-maraz-regenere',
    'imitation-de-ghal-maraz',
  ],
  hache: [
    'grande-hache', 'hache-a-barbe', 'hache-de-tueur', 'hache-naine', 'grande-hache-naine', 'hache-a-engrenages', 'hache-d-armes', 'hache-de-lancer',
    'hache-de-lancer-naine', 'hache-de-fureur-incessante', 'hache-marteau-de-skoll',
  ],
};

const arrets = [];
const lire = (nom) => {
  const chemin = fileURLToPath(new URL(`../../src/data/${nom}.json`, import.meta.url));
  const brut = readFileSync(chemin, 'utf8');
  const doc = JSON.parse(brut);
  if (brut !== serializeDataset(doc)) arrets.push(`${nom}.json : formatage non canonique`);
  return { chemin, brut, doc };
};
const [types, regles, armes] = ['damage-types', 'regles', 'trappings'].map(lire);

const employes = new Set();
const chute = regles.doc.find((r) => r.id === 'chute');
for (const porteur of chute ? [chute, ...(chute.variants ?? [])] : []) {
  if (!porteur.degatsDeChute || porteur.degatsDeChute.typeDeDegats) continue;
  porteur.degatsDeChute.typeDeDegats = { id: 'chute' };
  employes.add('chute');
}
for (const [type, ids] of Object.entries(ARMES)) for (const id of ids) {
  const arme = armes.doc.find((t) => t.id === id);
  if (!arme || arme.typesDeDegats) continue;
  arme.typesDeDegats = [type];
  employes.add(type);
}
types.doc.push(...TYPES.filter((t) => employes.has(t.id) && !types.doc.some((x) => x.id === t.id)));
if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
const ecrits = [types, regles, armes].filter(({ chemin, brut, doc }) => {
  const suite = serializeDataset(doc);
  if (suite !== brut) writeFileSync(chemin, suite, 'utf8');
  return suite !== brut;
});
console.log(`migration 6255 (types des armes et de la chute) : ${ecrits.length} fichier(s).`);
