/**
 * Migration #4005 — chaque table de voyage a sa rangée : la rangée de Rencontre admet la seule issue `fullRecovery`.
 *
 * GESTE : `rencontres-edoc.json`, le champ `stageOutcome` sort des trois rangées `temps-libre` (`extraActivity`, EDOC 08
 * l.195), `raccourci` (`skipStage`, l.197) et `tres-mauvais-temps` (`worsenWeather`, l.230).
 *
 * ENTRÉES : écrite — `src/data/rencontres-edoc.json`.
 * FORME D'AVANT SEULE (`porteLaTranche`) : une rangée n'est migrée que sous son id et à sa table exacts, son
 * `stageOutcome` à sa valeur d'avant ; une rangée absente, déjà sans `stageOutcome` ou révisée passe sans faute.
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
const AVANT = [
  { table: 'positives', id: 'temps-libre', issue: 'extraActivity' },
  { table: 'positives', id: 'raccourci', issue: 'skipStage' },
  { table: 'dangereuses', id: 'tres-mauvais-temps', issue: 'worsenWeather' },
];

const texte = fs.readFileSync(path.join(ROOT, REL), 'utf8');
const doc = JSON.parse(texte);
const fautes = [];
if (serializeDataset(doc) !== texte) fautes.push(`${REL} : formatage non canonique`);
const aMigrer = AVANT.flatMap(({ table, id, issue }) => (doc.tables?.[table] ?? []).filter((r) => porteLaTranche(r, { id, stageOutcome: issue })));

if (fautes.length) {
  console.error(`ARRÊT — rien n'est écrit :\n${fautes.join('\n')}`);
  process.exit(1);
}
for (const rangee of aMigrer) delete rangee.stageOutcome;
const apres = serializeDataset(doc);
if (apres !== texte) fs.writeFileSync(path.join(ROOT, REL), apres);
console.log(`migration 4005 rangées de voyage : ${aMigrer.length} geste(s).`);
