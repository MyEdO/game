/**
 * Migration #4005 — la Rencontre « Monture en fuite » porte sa conséquence.
 *
 * GESTE : `rencontres-edoc.json`, table `dangereuses` : `monture-en-fuite` reçoit sa `consequence` — une bête en selle
 * d'un héros vivant s'enfuit (`montureEnFuite`) ; chaque héros qui le souhaite part la chercher, prend un Exténué et fait le
 * Test d'Exposition que la nuit lui impose (`testDExposition`), et la retrouve (`montureRetrouvee`) ; sans volontaire, elle
 * est perdue (`monturePerdue`). EDOC 08 l.233
 *
 * ENTRÉES : écrite — `src/data/rencontres-edoc.json`.
 * FORME D'AVANT SEULE (`porteLaTranche`) : la Rencontre n'est migrée que sous son id et à sa table d'avant, sans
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
const CONSEQUENCE = {
  kind: 'sequence',
  etapes: [
    { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'montureEnFuite' }] } },
    {
      kind: 'effet',
      effet: {
        type: 'ops',
        on: { volontaires: 'Récupérer la bête égarée' },
        ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }, { op: 'testDExposition' }, { op: 'montureRetrouvee' }],
      },
    },
    { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'monturePerdue' }] } },
  ],
};

const texte = fs.readFileSync(path.join(ROOT, REL), 'utf8');
const doc = JSON.parse(texte);
if (serializeDataset(doc) !== texte) {
  console.error(`ARRÊT — rien n'est écrit :\n${REL} : formatage non canonique`);
  process.exit(1);
}
const rangees = (doc.tables?.dangereuses ?? []).filter((r) => porteLaTranche(r, { id: 'monture-en-fuite', consequence: undefined }));
for (const rangee of rangees) rangee.consequence = structuredClone(CONSEQUENCE);
const apres = serializeDataset(doc);
if (apres !== texte) fs.writeFileSync(path.join(ROOT, REL), apres);
console.log(`migration 4005 monture en fuite : ${rangees.length} geste(s).`);
