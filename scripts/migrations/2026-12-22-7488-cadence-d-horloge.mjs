/**
 * Migration #7488 — l'effet déclenché quotidien passe à la cadence d'horloge (`onHorloge`, période `tousLes`).
 *
 *   fichier            avant                       après                                              source
 *   `mutations.json`   `trigger: "onDayStart"`     `trigger: "onHorloge", tousLes: { "jours": 1 }`    EDOC 12 l.217
 *
 * Entrée : src/data/mutations.json (écrite). `MIGRATION_MUTATIONS` substitue son chemin (preuve sur copie).
 *
 * Un fichier hors de son formatage (`serializeDataset`), ou un effet `onDayStart` qui porte déjà une période : ARRÊT
 * nominatif (exit 1), AUCUNE écriture. Rejouée sur l'arbre migré : no-op byte-identique.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const chemin = process.env.MIGRATION_MUTATIONS ?? join(ROOT, 'src/data/mutations.json');

const brut = readFileSync(chemin, 'utf8');
const doc = JSON.parse(brut);
const arrets = [];
let gestes = 0;

if (brut !== serializeDataset(doc)) arrets.push('mutations.json : forme non canonique');
const migre = doc.map((m) => (!m.effects ? m : {
  ...m,
  effects: m.effects.map((e) => {
    if (e.trigger !== 'onDayStart') return e;
    if ('tousLes' in e) arrets.push(`mutations.json › ${m.id} : effet quotidien déjà périodique`);
    gestes += 1;
    const { trigger: _, ...reste } = e;
    return { trigger: 'onHorloge', tousLes: { jours: 1 }, ...reste };
  }),
}));

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
if (gestes) writeFileSync(chemin, serializeDataset(migre), 'utf8');
console.log(`migration 7488 (cadence d’horloge) : ${gestes} geste(s).`);
