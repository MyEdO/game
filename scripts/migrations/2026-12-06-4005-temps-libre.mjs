/**
 * Migration #4005 — la Rencontre « Temps libre » porte sa conséquence.
 *
 * GESTE : `rencontres-edoc.json`, table `positives` : `temps-libre` reçoit sa `consequence`, l'op du groupe
 * `activiteDeVoyageSupplementaire`. EDOC 08 l.195
 *
 * ENTRÉES : écrite — `src/data/rencontres-edoc.json`.
 * FORME D'AVANT SEULE (`porteLaTranche`) : la Rencontre n'est migrée que sous son id et à sa table exacts, sans
 * `consequence`. Une rangée absente, déjà migrée ou révisée passe sans faute.
 * FAIL-FAST — avant toute écriture, sortie 1 : le fichier hors de son formatage.
 * IDEMPOTENT : rejouée sur l'état final, aucun geste n'est à faire et rien ne s'écrit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { porteLaTranche } from './lib/formeDAvant.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const REL = 'src/data/rencontres-edoc.json';
const CONSEQUENCE = { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'activiteDeVoyageSupplementaire' }] } };

const texte = fs.readFileSync(path.join(ROOT, REL), 'utf8');
const doc = JSON.parse(texte);
if (serializeDataset(doc) !== texte) {
  console.error(`ARRÊT — rien n'est écrit :\n${REL} : formatage non canonique`);
  process.exit(1);
}
const rangees = (doc.tables?.positives ?? []).filter((r) => porteLaTranche(r, { id: 'temps-libre', consequence: undefined }));
for (const rangee of rangees) rangee.consequence = structuredClone(CONSEQUENCE);
const apres = serializeDataset(doc);
if (apres !== texte) fs.writeFileSync(path.join(ROOT, REL), apres);
console.log(`migration 4005 temps libre : ${rangees.length} geste(s).`);
