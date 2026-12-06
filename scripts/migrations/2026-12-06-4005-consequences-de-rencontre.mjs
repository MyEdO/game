/**
 * Migration #4005 — la rangée de Rencontre porte sa conséquence en donnée (`consequence`, Flow de la famille de scène).
 *
 * GESTE : `rencontres-edoc.json`, table `dangereuses`, la `consequence` se pose sur `voyage-fatigant` (EDOC 08 l.225)
 * et `conditions-repugnantes` (EDOC 08 l.232).
 *
 * ENTRÉES : écrite — `src/data/rencontres-edoc.json`.
 * FORME D'AVANT SEULE (`porteLaTranche`) : une rangée n'est migrée que sous son id et à sa table exacts, sans
 * `consequence` ; une rangée absente, déjà porteuse d'une `consequence` ou révisée passe sans faute.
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
const GESTES = [
  {
    table: 'dangereuses',
    id: 'voyage-fatigant',
    consequence: {
      kind: 'test',
      test: { skill: { id: 'survie-en-exterieur' }, difficulty: 'accessible', stake: { key: { dataset: 'voyage', kind: 'etape-rencontre-voyage-fatigant', entryId: 'voyage-fatigant', entryCategory: 'rencontresDangereuses' } } },
      reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } },
    },
  },
  {
    table: 'dangereuses',
    id: 'conditions-repugnantes',
    consequence: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'exposeDisease', disease: { id: 'verole-du-tanneur' } }] } },
  },
];

const texte = fs.readFileSync(path.join(ROOT, REL), 'utf8');
const doc = JSON.parse(texte);
const fautes = [];
if (serializeDataset(doc) !== texte) fautes.push(`${REL} : formatage non canonique`);
const aMigrer = GESTES.flatMap(({ table, id, consequence }) =>
  (doc.tables?.[table] ?? []).filter((r) => porteLaTranche(r, { id, consequence: undefined })).map((rangee) => ({ rangee, consequence })));

if (fautes.length) {
  console.error(`ARRÊT — rien n'est écrit :\n${fautes.join('\n')}`);
  process.exit(1);
}
for (const { rangee, consequence } of aMigrer) rangee.consequence = structuredClone(consequence);
const apres = serializeDataset(doc);
if (apres !== texte) fs.writeFileSync(path.join(ROOT, REL), apres);
console.log(`migration 4005 conséquences de Rencontre : ${aMigrer.length} geste(s).`);
