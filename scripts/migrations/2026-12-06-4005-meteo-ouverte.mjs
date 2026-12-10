/**
 * Migration #4005 — la Météo d'Étape se lit au-delà de 100.
 *
 * GESTE : `weather.json`, chaque saison : sa DERNIÈRE rangée s'ouvre en haut (`max: 100` → `max: null`). EDOC 08 l.52-59,
 * l.230
 *
 * ENTRÉE : écrite — `src/data/weather.json`.
 * FORME D'AVANT SEULE (`porteLaTranche`) : une rangée de Météo n'est migrée que dernière de sa saison et à sa fourchette
 * exacte. Une rangée absente, déjà migrée ou révisée passe sans faute.
 * FAIL-FAST — avant toute écriture, sortie 1 : un fichier hors de son formatage.
 * IDEMPOTENT : rejouée sur l'état final, aucun geste n'est à faire et rien ne s'écrit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { porteLaTranche } from './lib/formeDAvant.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const METEO = 'src/data/weather.json';
const DERNIERES_RANGEES = [
  { saison: 'printemps', min: 96, weather: 'neige' },
  { saison: 'ete', min: 96, weather: 'pluie-diluvienne' },
  { saison: 'automne', min: 99, weather: 'neige' },
  { saison: 'hiver', min: 91, weather: 'blizzard' },
];

const lire = (rel) => {
  const texte = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  return { rel, texte, doc: JSON.parse(texte) };
};
const fichiers = [lire(METEO)];
const fautes = fichiers.filter(({ doc, texte }) => serializeDataset(doc) !== texte).map(({ rel }) => `${rel} : formatage non canonique`);
if (fautes.length) {
  console.error(`ARRÊT — rien n'est écrit :\n${fautes.join('\n')}`);
  process.exit(1);
}
const [meteo] = fichiers;

const bandes = DERNIERES_RANGEES.flatMap(({ saison, min, weather }) => {
  const derniere = meteo.doc.seasons?.find((s) => s.id === saison)?.entries?.at(-1);
  return porteLaTranche(derniere, { min, max: 100, weather }) ? [derniere] : [];
});

for (const bande of bandes) bande.max = null;
for (const { rel, texte, doc } of fichiers) {
  const apres = serializeDataset(doc);
  if (apres !== texte) fs.writeFileSync(path.join(ROOT, rel), apres);
}
console.log(`migration 4005 météo ouverte : ${bandes.length} geste(s).`);
