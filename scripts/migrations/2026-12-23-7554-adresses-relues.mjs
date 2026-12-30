/**
 * Migration #7554 — huit adresses de prose suivent leur passage rétabli d'après la page du livre : une citation, une
 * description ou une règle qui ouvre son propre bloc (LDB 08 l.490, LDB 11 l.206, VDM 04 l.375, VDM 09 l.416), un mot tel
 * qu'imprimé (MDG 16 l.411). Seuls les rangs `b0` et `b1` et l'empreinte `sum` du dernier passage sont réécrits.
 *
 * ENTRÉES :
 *   - les documents de `PASSAGES`  (les SEULS écrits)
 *   - `Source/**`                  (les chapitres adressés)
 *
 * TABLE FIGÉE, mesurée le 2026-12-23 : document → id → rangs et empreinte d'après. L'empreinte est RECALCULÉE sur le
 * livre ; un écart, ou un document à écrire hors de son formatage : ARRÊT nominatif (exit 1), AUCUNE écriture.
 * IDEMPOTENT : une adresse déjà à son empreinte et à ses rangs d'après n'est pas un geste, une entrée absente non plus.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { empreinteDe } from '../../src/data/schemas/source/decoupe/chapitre.ts';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { lireChapitre } from '../source/lecteur-fs.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PASSAGES = {
  'src/data/careers.json': {
    'mendiant-5e': { b0: 3, b1: 9, sum: 'c4eb20e90fa1251a' },
    milicien: { b0: 10, b1: 17, sum: 'd26b1c0575ce309a' },
    'milicien-5e': { b0: 10, b1: 17, sum: 'd26b1c0575ce309a' },
  },
  'src/data/creatures.json': { 'long-drong-silver': { b0: 5, b1: 6, sum: '019542142e77910d' } },
  'src/data/spells.json': {
    'edifice-illumine': { b0: 4, b1: 6, sum: 'bc54c60e83b5db29' },
    'membre-fletri': { b0: 4, b1: 5, sum: '926e53edb6ba57de' },
  },
  'src/data/talents.json': { 'voyageur-aguerri': { b0: 2, b1: 2, sum: '0e6d1878de295179' } },
  'src/data/trappings.json': { 'rhum-tord-boyaux': { b0: 6, b1: 6, sum: '32de8022519c46b7' } },
};

const arrets = [];
let gestes = 0;
const sorties = Object.entries(PASSAGES).map(([fichier, cibles]) => {
  const chemin = join(ROOT, fichier);
  const brut = readFileSync(chemin, 'utf8');
  const doc = JSON.parse(brut);
  const canonique = brut === serializeDataset(doc);
  let poses = 0;
  for (const { id, descRef } of doc) {
    const apres = cibles[id];
    const part = descRef?.parts.at(-1);
    if (!apres || !part || (part.b0 === apres.b0 && part.b1 === apres.b1 && part.sum === apres.sum)) continue;
    Object.assign(part, apres);
    const chapitre = lireChapitre(descRef.book, descRef.ch);
    const lue = chapitre && empreinteDe(chapitre, part);
    if (lue !== apres.sum) arrets.push(`${fichier} › ${id} : le livre rend ${JSON.stringify(lue)}, attendu ${apres.sum}`);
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
console.log(`migration 7554 (adresses relues) : ${gestes} geste(s).`);
