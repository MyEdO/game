/**
 * Migration #6249 / #7548 — ce que le livre place « à la suite » d'un Sort se joue si ce Sort en est la cause.
 *
 * GESTE : cinq Sorts gagnent leurs `declenches` et perdent la `narrative` qui les disait ; l'effet durable du sixième
 * suit l'État dû à ce Sort (`APRES`).
 * EDOC 13 l.443, l.457, l.469, l.562 ; VDM 10 l.518 ; VDM 15 l.315.
 *
 * ENTRÉE : `src/data/spells.json`.
 *
 * GARDE D'ENTRÉE : un fichier hors de son formatage, ou une entrée ni à sa forme d'avant ni à celle d'après : ARRÊT
 * nominatif (exit 1), AUCUNE écriture. IDEMPOTENT : rejouée sur l'arbre migré, 0 geste, rien ne s'écrit.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const CIBLE = fileURLToPath(new URL('../../src/data/spells.json', import.meta.url));

const ops = (...liste) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } });
const suite = (...etapes) => ({ kind: 'sequence', etapes });
const si = (condition, alors, sinon) => ({ kind: 'si', condition, alors, ...(sinon ? { sinon } : {}) });
const etat = (id, plus = {}) => ({ op: 'condition', id: { id }, ...plus });
const test = (t, echec) => ({ kind: 'test', test: { ...t, menace: 'magie' }, reussite: suite(), echec });
const PAR_CE_SORT = { kind: 'parCeSort' };
const sousLEtat = (id) => ({ kind: 'parCeSort', etat: { id } });
const TAILLE_PETITE = { kind: 'compare', subject: { who: 'target', field: 'size' }, op: '>=', value: 2 };

const ET_SOUS_LES_FLAMMES = {
  maison: 'Horreurs du camp du lanceur, jouées par l’IA, sans durée. Valeur maison révisable (#6249).',
  causes: [PAR_CE_SORT, sousLEtat('en-flammes')],
};
const OU_SOUS_LES_FLAMMES = {
  maison: 'Horreurs du camp du lanceur, jouées par l’IA, sans durée ; elles sortent si la Cible est réduite à 0 Blessure par ce Sort, ou sous l’État En flammes dû à ce Sort. Valeur maison révisable (#6249).',
  causes: [{ kind: 'any', of: [PAR_CE_SORT, sousLEtat('en-flammes')] }],
};

/** Le feu qui laisse passer `count` `creature` sur un 9. EDOC 13 l.443, l.457, l.469, l.562 */
const feu = (creature, count, { maison, causes }) => ({
  maison,
  effects: suite(ops(etat('en-flammes'))),
  declenches: [{
    trigger: 'onZeroWounds', on: 'soi',
    flow: si({ kind: 'all', of: [TAILLE_PETITE, ...causes] }, ops({
      op: 'rollTable', die: { n: 1, sides: 10 }, entries: [
        { min: 1, max: 8, ops: [] },
        { min: 9, max: 9, ops: [{ op: 'summon', creature: { id: creature }, count, surLaCible: true, aiControlled: true }, { op: 'kill' }] },
        { min: 10, max: 10, ops: [] },
      ],
    })),
  }],
});
const FEU = { typeDeDegats: { id: 'feu' } };
const explosion = (plus = {}) => ops({ op: 'wounds', amount: { sum: [1, { bonusOf: 'force-mentale' }] }, ...plus, ignoreTB: false, ignoreAP: false, localisationAuHasard: true, ...FEU });

/** La forme d'après de chaque Sort. */
const APRES = {
  'feu-bleu-de-tzeentch': feu('horreur-bleue', 2, ET_SOUS_LES_FLAMMES),
  'feu-rose-de-tzeentch': feu('horreur-rose', 1, ET_SOUS_LES_FLAMMES),
  'tempete-de-feu-de-tzeentch': feu('horreur-rose', 2, OU_SOUS_LES_FLAMMES),
  'feu-spirituel': {
    effects: suite(test({ skill: { id: 'calme' }, difficulty: 'intermediaire' },
      ops({ op: 'corruption', amount: 1, perSL: { every: 2, amount: 1, de: 'option' }, natureDeLaMutation: 'mentale' }))),
    declenches: [{ trigger: 'onMutation', on: 'soi', flow: si(PAR_CE_SORT, ops(etat('en-flammes'))) }],
  },
  'sang-bouillant': {
    maison: 'Localisation de l’explosion tirée au d100 (LDB 13 l.137-145), que le livre tait. Valeur maison révisable (#6249).',
    effects: suite(test({ skill: { id: 'resistance' }, difficulty: 'complexe' }, suite(ops(
      etat('aveugle', { value: 2 }),
      { op: 'effetsDeclenches', jusquALaFinDuTourDuPorteur: true, effects: [
        { trigger: 'onTurnStart', on: 'soi', flow: ops({ op: 'wounds', amount: 10, perSL: { every: 1, amount: 1, de: 'incantation' }, ignoreTB: false, ignoreAP: true, ...FEU }) },
      ] },
    )))),
    declenches: [{
      trigger: 'onDeath', on: { near: 'soi', radiusMeters: 2 },
      flow: si(PAR_CE_SORT, si({ kind: 'regle', regle: { id: 'magie-vdm-incantation' }, valeur: true },
        explosion(), explosion({ perSL: { every: 1, amount: 1, de: 'incantation' } }))),
    }],
  },
  'bourbier-d-abattement': {
    effects: suite(ops(
      etat('empetre', { valuePerSL: { every: 2, amount: 1, de: 'option' }, escapeStrength: { charOf: 'intelligence' } }),
      { op: 'effetsDeclenches', effet: 'bourbier-d-abattement', sansEcheance: true, effects: [
        { trigger: 'onRoundEnd', on: 'soi', flow: test({ skill: { id: 'calme' }, difficulty: 'accessible', gate: sousLEtat('empetre') }, ops(etat('extenue'))) },
        { trigger: 'onRoundEnd', on: 'soi', flow: si({ kind: 'not', of: sousLEtat('empetre') }, ops({ op: 'leverLEffetDurable', effet: 'bourbier-d-abattement' })) },
      ] },
    )),
  },
};

/** La forme d'avant : la `narrative` que `declenches` remplace, ou l'État lu sans sa cause. */
const estAvant = (s) => s.declenches === undefined && /"op":"narrative"|"condition":"empetre"/.test(JSON.stringify(s.effects));

const brut = readFileSync(CIBLE, 'utf8');
const doc = JSON.parse(brut);
const arrets = brut === serializeDataset(doc) ? [] : ['spells.json : formatage non canonique'];
let gestes = 0;
for (const [id, apres] of Object.entries(APRES)) {
  const s = doc.find((e) => e.id === id);
  if (!s) continue; // retiré du corpus depuis : rien à migrer (#3080)
  if (Object.entries(apres).every(([k, v]) => isDeepStrictEqual(s[k], v))) continue;
  if (!estAvant(s)) { arrets.push(`${id} : ni la forme d'avant ni celle d'après`); continue; }
  Object.assign(s, apres);
  gestes += 1;
}
if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
if (gestes) writeFileSync(CIBLE, serializeDataset(doc));
console.log(`spells.json : ${gestes} geste(s)`);
