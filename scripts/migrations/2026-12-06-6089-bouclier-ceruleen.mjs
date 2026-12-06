/**
 * Migration #6089 — Bouclier céruléen (LDB 48 l.134 ; VDM 07 l.268) : ses deux clauses deviennent des ops.
 *
 * FORME D'AVANT : l'entrée `bouclier-ceruleen` de `spells.json` ne porte que deux ops `narrative` qui redisent le texte ;
 * sa variante VDM n'a pas d'`effects`.
 * FORME D'APRÈS : l'op `ap` « +DR PA contre le corps à corps » (`attackType: 'melee'`), puis l'op `effetsDeclenches` qui pose
 * pour la durée du sort un effet `onAttacked` de mêlée : sous la Condition « arme adverse de métal », l'attaquant (`victime`)
 * subit le Bonus de Force Mentale du lanceur en Dégâts, réduits par son Bonus d'Endurance et les PA du membre qui frappe (LDB), par son seul
 * Bonus d'Endurance (variante VDM, qui reçoit ses propres `effects`) ; `maison` porte la lecture « corps à corps ».
 *
 * ENTRÉE : écrite — `src/data/spells.json`.
 * FORME D'AVANT SEULE : une entrée absente ou sans op `narrative` est laissée telle quelle, sortie 0 sans écriture.
 * FAIL-FAST — avant toute écriture, sortie 1 : le fichier hors de son formatage ; une entrée de forme d'avant qui porte déjà
 * une raison `maison` ou des `effects` de variante.
 * IDEMPOTENT : rejouée sur l'état final, aucun geste n'est à faire et rien ne s'écrit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const REL = 'src/data/spells.json';
const ID = 'bouclier-ceruleen';

/** Les effets du sort, la riposte étant réduite par les PA (`ignoreAP: false`) ou non. */
const effets = (ignoreAP) => ({
  kind: 'sequence',
  etapes: [{
    kind: 'effet',
    effet: {
      type: 'ops',
      on: 'target',
      ops: [
        { op: 'ap', amount: { sl: true }, attackType: 'melee' },
        {
          op: 'effetsDeclenches',
          effects: [{
            trigger: 'onAttacked',
            on: 'victime',
            attackType: 'melee',
            flow: {
              kind: 'si',
              condition: { kind: 'armeAdverse', is: 'metal' },
              alors: {
                kind: 'effet',
                effet: {
                  type: 'ops',
                  on: 'target',
                  ops: [{ op: 'wounds', amount: { bonusOf: 'force-mentale' }, ignoreTB: false, ...(ignoreAP ? { ignoreAP: true } : { ignoreAP: false, apFrom: 'membreAttaquant' }) }],
                },
              },
            },
          }],
        },
      ],
    },
  }],
});
const MAISON = 'Lecture maison : « attaqué par une arme en métal » = toute attaque de corps à corps d’une arme de métal, '
  + 'touchée ou non ; un tir ne déclenche rien (LDB 48 l.134). Là où les PA réduisent la riposte, ils se lisent au membre '
  + 'qui frappe, comme pour Malebouclier (LRCC 23 l.245) et le même sort en 5e (CRB 071 l.229), #6089.';

const avant = fs.readFileSync(path.join(ROOT, REL), 'utf8');
if (serializeDataset(JSON.parse(avant)) !== avant) {
  console.error(`ARRÊT — rien n'est écrit : ${REL} : formatage non canonique`);
  process.exit(1);
}
const doc = JSON.parse(avant);
const entree = doc.find((e) => e.id === ID);
const ops = entree?.effects?.etapes?.[0]?.effet?.ops;
if (!Array.isArray(ops) || !ops.some((o) => o.op === 'narrative')) {
  console.log('migration 6089 bouclier-ceruleen : 0 geste(s).');
  process.exit(0);
}
const variante = entree.variants?.find((v) => v.source?.book === 'vents-de-la-magie');
if (entree.maison !== undefined || !variante || variante.effects !== undefined) {
  console.error(`ARRÊT — rien n'est écrit : ${REL} › ${ID} : raison maison ou effets de variante déjà posés, ou variante VDM absente`);
  process.exit(1);
}
entree.effects = effets(false);
variante.effects = effets(true);
const copie = {};
for (const [k, v] of Object.entries(entree)) {
  if (k === 'source') copie.maison = MAISON;
  copie[k] = v;
}
for (const k of Object.keys(entree)) delete entree[k];
Object.assign(entree, copie);
fs.writeFileSync(path.join(ROOT, REL), serializeDataset(doc));
console.log('migration 6089 bouclier-ceruleen : 1 geste(s).');
