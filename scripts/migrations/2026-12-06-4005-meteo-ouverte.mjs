/**
 * Migration #4005 — la Météo d'Étape se lit au-delà de 100, et la Rencontre « Très mauvais temps » porte sa conséquence.
 *
 * GESTES :
 *  - `weather.json`, chaque saison : sa DERNIÈRE rangée s'ouvre en haut (`max: 100` → `max: null`). EDOC 08 l.52-59, l.230
 *  - `rencontres-edoc.json`, table `dangereuses` : `tres-mauvais-temps` reçoit sa `consequence`, l'op du groupe
 *    `meteoDuProchainJet` à +40. EDOC 08 l.230
 *
 * ENTRÉES : écrites — `src/data/weather.json`, `src/data/rencontres-edoc.json`.
 * FORME D'AVANT SEULE (`porteLaTranche`) : une rangée de Météo n'est migrée que dernière de sa saison et à sa fourchette
 * exacte ; la Rencontre, sous son id et à sa table exacts, sans `consequence`. Une rangée absente, déjà migrée ou
 * révisée passe sans faute.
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
const RENCONTRES = 'src/data/rencontres-edoc.json';
const DERNIERES_RANGEES = [
  { saison: 'printemps', min: 96, weather: 'neige' },
  { saison: 'ete', min: 96, weather: 'pluie-diluvienne' },
  { saison: 'automne', min: 99, weather: 'neige' },
  { saison: 'hiver', min: 91, weather: 'blizzard' },
];
const CONSEQUENCE = { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'meteoDuProchainJet', mod: 40 }] } };

const lire = (rel) => {
  const texte = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  return { rel, texte, doc: JSON.parse(texte) };
};
const fichiers = [lire(METEO), lire(RENCONTRES)];
const fautes = fichiers.filter(({ doc, texte }) => serializeDataset(doc) !== texte).map(({ rel }) => `${rel} : formatage non canonique`);
if (fautes.length) {
  console.error(`ARRÊT — rien n'est écrit :\n${fautes.join('\n')}`);
  process.exit(1);
}
const [meteo, rencontres] = fichiers;

const bandes = DERNIERES_RANGEES.flatMap(({ saison, min, weather }) => {
  const derniere = meteo.doc.seasons?.find((s) => s.id === saison)?.entries?.at(-1);
  return porteLaTranche(derniere, { min, max: 100, weather }) ? [derniere] : [];
});
const rangees = (rencontres.doc.tables?.dangereuses ?? []).filter((r) => porteLaTranche(r, { id: 'tres-mauvais-temps', consequence: undefined }));

for (const bande of bandes) bande.max = null;
for (const rangee of rangees) rangee.consequence = structuredClone(CONSEQUENCE);
for (const { rel, texte, doc } of fichiers) {
  const apres = serializeDataset(doc);
  if (apres !== texte) fs.writeFileSync(path.join(ROOT, rel), apres);
}
console.log(`migration 4005 météo ouverte : ${bandes.length + rangees.length} geste(s).`);
