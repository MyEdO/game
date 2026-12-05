/**
 * Migration #6043 — la fin de durée devient l'op `atExpiry` : un effet actif de la durée du lanceur ou du consommable,
 * dont le Flow se joue à son expiration naturelle (`flowAtExpiry`), au lieu d'un `delayed { afterDuration }` programmé
 * à une échéance d'horloge calculée au lancer.
 *
 * GESTES :
 *  1. `spells.json`, `trappings.json` : chaque op `delayed` à `afterDuration: true` devient
 *     `{ op: 'atExpiry', flow: { kind: 'effet', effet: { type: 'ops', ops } } }`, mêmes ops (VDM 04 l.339 ;
 *     VDM 08 l.328, l.518 ; VDM 12 l.624).
 *  2. `trappings.json › bonnet-de-fou` : le Test de Résistance de la consommation passe dans le Flow d'expiration,
 *     après la perte de 1d10 PB (LDB 71 l.20).
 *  3. `spells.json › avatar-du-rat-cornu` : l'op `narrative` de fin de sort devient un `atExpiry` portant le Test de
 *     Résistance Intermédiaire, 1 État Exténué à l'échec (HCVM p.418).
 *
 * ENTRÉES : écrites — `src/data/spells.json`, `src/data/trappings.json`.
 * FORME D'AVANT SEULE : le geste 2 n'agit que sur la consommation à sa forme d'avant exacte, le geste 3 que sur l'op
 * `narrative` au texte exact ; une entrée déjà à la forme cible ou révisée est laissée telle quelle.
 * FAIL-FAST — avant toute écriture, sortie 1 : un fichier hors de son formatage.
 * IDEMPOTENT : rejouée sur l'état final, aucun geste n'est à faire et rien ne s'écrit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual as egal } from 'node:util';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const F = { spells: 'src/data/spells.json', trappings: 'src/data/trappings.json' };

const fautes = [];
const docs = new Map();
for (const rel of Object.values(F)) {
  const texte = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const doc = JSON.parse(texte);
  if (serializeDataset(doc) !== texte) fautes.push(`${rel} : formatage non canonique`);
  docs.set(rel, { doc, avant: texte });
}
let gestes = 0;

const feuille = (ops) => ({ kind: 'effet', effet: { type: 'ops', ops } });

/** Geste 1, en profondeur : toute liste d'ops où vit un `delayed { afterDuration }`. */
const migrerLesDiffereesDeFin = (v) => {
  if (Array.isArray(v)) {
    v.forEach((x, i) => {
      if (x && typeof x === 'object' && x.op === 'delayed' && x.afterDuration === true) {
        const { op: _op, afterDuration: _fin, ops, ...reste } = x;
        if (Object.keys(reste).length) { fautes.push(`delayed afterDuration à champs en plus : ${Object.keys(reste).join(', ')}`); return; }
        v[i] = { op: 'atExpiry', flow: feuille(ops) };
        gestes++;
      } else migrerLesDiffereesDeFin(x);
    });
  } else if (v && typeof v === 'object') for (const x of Object.values(v)) migrerLesDiffereesDeFin(x);
};

const entree = (rel, id) => docs.get(rel).doc.find((e) => e.id === id);

// 2. bonnet-de-fou — forme d'avant (après le geste 1, joué ensuite sur le reste).
const PERTE_DE_PB = { op: 'wounds', amount: { dice: { n: 1, sides: 10 } }, ignoreTB: true, ignoreAP: true };
const TEST_DU_BONNET = {
  kind: 'test',
  test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', exceptGroups: ['peau-verte'], label: 'Bonnet de fou' },
  reussite: { kind: 'sequence', etapes: [] },
  echec: feuille([{ op: 'contractDisease', disease: { id: 'infection-mineure' } }]),
};
const OPS_DU_BONNET = [
  { op: 'charMod', characteristic: 'force', mod: 10 },
  { op: 'attrMod', attr: 'wounds', mod: 4, auTotal: true },
  { op: 'grantTalent', talent: { id: 'frenesie' } },
];
const BONNET_AVANT = {
  kind: 'sequence',
  etapes: [feuille([...OPS_DU_BONNET, { op: 'delayed', afterDuration: true, ops: [PERTE_DE_PB] }]), TEST_DU_BONNET],
};
const bonnet = entree(F.trappings, 'bonnet-de-fou');
if (bonnet && egal(bonnet.consumable, BONNET_AVANT)) {
  bonnet.consumable = feuille([...OPS_DU_BONNET, { op: 'atExpiry', flow: { kind: 'sequence', etapes: [feuille([PERTE_DE_PB]), TEST_DU_BONNET] } }]);
  gestes++;
}

// 1. le reste des porteurs.
for (const { doc } of docs.values()) migrerLesDiffereesDeFin(doc);

// 3. avatar-du-rat-cornu.
const FIN_DE_L_AVATAR = { op: 'narrative', text: 'À la fin du sort, le sorcier effectue un Test de Résistance (+0) VS 1 État « Fatigue ».' };
const avatar = entree(F.spells, 'avatar-du-rat-cornu');
const opsDeLAvatar = avatar?.effects?.etapes?.[0]?.effet?.ops;
const i = opsDeLAvatar ? opsDeLAvatar.findIndex((o) => egal(o, FIN_DE_L_AVATAR)) : -1;
if (i >= 0) {
  opsDeLAvatar[i] = {
    op: 'atExpiry',
    flow: {
      kind: 'test',
      test: { skill: { id: 'resistance' }, difficulty: 'intermediaire' },
      reussite: { kind: 'sequence', etapes: [] },
      echec: feuille([{ op: 'condition', id: { id: 'extenue' } }]),
    },
  };
  gestes++;
}

if (fautes.length) {
  console.error(`ARRÊT — rien n'est écrit :\n${fautes.join('\n')}`);
  process.exit(1);
}
for (const [rel, { doc, avant }] of docs) {
  const apres = serializeDataset(doc);
  if (apres !== avant) fs.writeFileSync(path.join(ROOT, rel), apres);
}
console.log(`migration 6043 fin de durée à l'expiration : ${gestes} geste(s).`);
