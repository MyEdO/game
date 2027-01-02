/**
 * Migration #7619 — sept adresses de prose suivent le découpage qui ne soude plus une ligne à intitulé au paragraphe de
 * la page suivante (`recollable`, `src/data/schemas/source/decoupe/chapitre.ts`). Seuls les rangs `b0` et `b1` sont réécrits.
 *
 * ENTRÉES :
 *   - les documents de `RANGS`  (les SEULS écrits)
 *   - `Source/**`               (les chapitres adressés)
 *
 * TABLE FIGÉE, mesurée le 2026-12-23 : document → id → rangs d'après. Ils doivent rendre l'empreinte `sum` que l'adresse
 * porte déjà, donc le même texte ; un écart, ou un document à écrire hors de son formatage : ARRÊT nominatif (exit 1),
 * AUCUNE écriture. IDEMPOTENT : une adresse déjà à ses rangs d'après n'est pas un geste, une entrée absente non plus.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { empreinteDe } from '../../src/data/schemas/source/decoupe/chapitre.ts';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { lireChapitre } from '../source/lecteur-fs.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const RANGS = {
  'src/data/careers.json': {
    espion: { b0: 1, b1: 5 },
    'espion-5e': { b0: 1, b1: 5 },
    'chevalier-du-loup-blanc': { b0: 1, b1: 2 },
  },
  'src/data/creatures.json': { 'molosse-du-chaos-a-trois-tetes': { b0: 3, b1: 4 } },
  'src/data/spells.json': { 'maitre-de-la-bete': { b0: 3, b1: 4 } },
  'src/data/talents.json': { 'frappe-assommante': { b0: 1, b1: 2 }, 'lecture-rapide': { b0: 2, b1: 3 } },
};

const arrets = [];
let gestes = 0;
const sorties = Object.entries(RANGS).map(([fichier, cibles]) => {
  const chemin = join(ROOT, fichier);
  const brut = readFileSync(chemin, 'utf8');
  const doc = JSON.parse(brut);
  const canonique = brut === serializeDataset(doc);
  let poses = 0;
  for (const { id, descRef } of doc) {
    const rangs = cibles[id];
    const part = descRef?.parts[0];
    if (!rangs || !part || (part.b0 === rangs.b0 && part.b1 === rangs.b1)) continue;
    const chapitre = lireChapitre(descRef.book, descRef.ch);
    const lue = chapitre && empreinteDe(chapitre, { ...part, ...rangs });
    if (lue !== part.sum) arrets.push(`${fichier} › ${id} : le livre rend ${JSON.stringify(lue)}, attendu ${part.sum}`);
    Object.assign(part, rangs);
    poses += 1;
  }
  if (poses && !canonique) arrets.push(`${fichier} : forme non canonique`);
  gestes += poses;
  return { chemin, brut, texte: poses ? serializeDataset(doc) : brut };
});

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
for (const { chemin, brut, texte } of sorties) if (texte !== brut) writeFileSync(chemin, texte, 'utf8');
console.log(`migration 7619 (rangs des blocs) : ${gestes} geste(s).`);
