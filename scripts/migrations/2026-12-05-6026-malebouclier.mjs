/**
 * Migration #6026 — Malebouclier (LRCC 23 l.244) : la riposte de « toute créature qui vous touche » devient un effet déclenché.
 *
 * FORME D'AVANT : l'entrée `bouclier-hcvm` de `spells.json` porte, à côté de l'op `ap 5`, une op `narrative` qui redit la
 * riposte et n'inflige rien.
 * FORME D'APRÈS : l'op `narrative` devient l'op `effetsDeclenches`, qui pose pour la durée du sort un effet `onHitTaken` de
 * mêlée : sous la Condition « contact du corps OU arme adverse de métal », l'attaquant (`victime`) perd 5 + le Bonus de Force
 * Mentale du lanceur, PA lus au membre qui a porté l'attaque, PA de métal ignorés ; `maison` porte la lecture « corps à corps ;
 * arme de bois et tir exclus ».
 *
 * ENTRÉE : écrite — `src/data/spells.json`.
 * FORME D'AVANT SEULE : une entrée absente ou sans l'op `narrative` est laissée telle quelle, sortie 0 sans écriture.
 * FAIL-FAST — avant toute écriture, sortie 1 : le fichier hors de son formatage ; une entrée de forme d'avant qui porte déjà
 * une raison `maison`.
 * IDEMPOTENT : rejouée sur l'état final, aucun geste n'est à faire et rien ne s'écrit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const REL = 'src/data/spells.json';
const ID = 'bouclier-hcvm';

const RIPOSTE = {
  op: 'effetsDeclenches',
  effects: [{
    trigger: 'onHitTaken',
    on: 'victime',
    attackType: 'melee',
    flow: {
      kind: 'si',
      condition: { kind: 'any', of: [{ kind: 'armeAdverse', is: 'corps' }, { kind: 'armeAdverse', is: 'metal' }] },
      alors: {
        kind: 'effet',
        effet: {
          type: 'ops',
          on: 'target',
          ops: [{
            op: 'wounds', amount: { sum: [5, { bonusOf: 'force-mentale' }] }, ignoreTB: false, ignoreAP: false,
            bypassArmour: 'metal', apFrom: 'membreAttaquant',
          }],
        },
      },
    },
  }],
};
const MAISON = 'Lecture maison : « toute créature qui vous touche » = toute touche de corps à corps (`attackType: \'melee\'`) '
  + 'à mains nues, d’une arme naturelle ou d’une arme de métal tenue en main ; une arme de bois et un tir ne déclenchent rien '
  + '(LRCC 23 l.244), #6026.';

const avant = fs.readFileSync(path.join(ROOT, REL), 'utf8');
if (serializeDataset(JSON.parse(avant)) !== avant) {
  console.error(`ARRÊT — rien n'est écrit : ${REL} : formatage non canonique`);
  process.exit(1);
}
const doc = JSON.parse(avant);
const entree = doc.find((e) => e.id === ID);
const ops = entree?.effects?.etapes?.[0]?.effet?.ops;
const rang = Array.isArray(ops) ? ops.findIndex((o) => o.op === 'narrative') : -1;
if (rang < 0) {
  console.log(`migration 6026 malebouclier : 0 geste(s).`);
  process.exit(0);
}
if (entree.maison !== undefined) {
  console.error(`ARRÊT — rien n'est écrit : ${REL} › ${ID} : raison maison déjà posée`);
  process.exit(1);
}
ops[rang] = RIPOSTE;
const copie = {};
for (const [k, v] of Object.entries(entree)) {
  if (k === 'source') copie.maison = MAISON;
  copie[k] = v;
}
for (const k of Object.keys(entree)) delete entree[k];
Object.assign(entree, copie);
fs.writeFileSync(path.join(ROOT, REL), serializeDataset(doc));
console.log(`migration 6026 malebouclier : 1 geste(s).`);
