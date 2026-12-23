/**
 * Migration #7548 — un effet que le livre place à un moment du Round s'y joue, avec le DR du lancer qui l'a créé.
 *
 * GESTE : `perRound` d'une op `zone` passe d'une liste d'ops à un Flow joué sur l'occupant ; six Sorts et l'attribut du
 * Domaine des Cieux prennent la forme de `APRES`.
 * VDM 10 l.278, l.494, l.518 ; VDM 11 l.262-280 ; VDM 15 l.315 ; LDB 48 l.106, l.286 ; PDTC 27 l.255.
 *
 * ENTRÉES : `src/data/spells.json`, `src/data/domains.json`.
 *
 * GARDE D'ENTRÉE : un fichier hors de son formatage, ou une entrée ni à sa forme d'avant ni à celle d'après : ARRÊT
 * nominatif (exit 1), AUCUNE écriture. IDEMPOTENT : rejouée sur l'arbre migré, 0 geste, rien ne s'écrit.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const lire = (nom) => {
  const chemin = join(ROOT, 'src/data', nom);
  const brut = readFileSync(chemin, 'utf8');
  return { nom, chemin, brut, doc: JSON.parse(brut), gestes: 0 };
};
const sorts = lire('spells.json');
const domaines = lire('domains.json');

const ops = (on, ...liste) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const suite = (...etapes) => ({ kind: 'sequence', etapes });
const test = (t, echec) => ({ kind: 'test', test: { ...t, menace: 'magie' }, reussite: suite(), echec });
const etat = (id, plus = {}) => ({ op: 'condition', id: { id }, ...plus });
const PAR_DR = { perSL: { every: 1, amount: 1, de: 'incantation' } };
const BFM = { bonusOf: 'force-mentale' };
const DEUX_BFM = { sum: [BFM, BFM] };
const degats = (amount, plus = {}) => ({ op: 'wounds', amount, ...plus, ignoreTB: false, ignoreAP: false });
const EMPETRE = { kind: 'compare', subject: { who: 'target', condition: 'empetre' }, op: '>=', value: 1 };
const palier = (dr) => ({ cond: { kind: 'slThreshold', op: '>=', value: dr, de: 'incantation' }, crans: -dr });
const mur = (degatsDuMur) => suite(ops('caster', {
  op: 'zone', shape: 'wall', lengthMeters: BFM, lengthPerSL: { every: 2, metersFormula: BFM, de: 'option' },
  onCross: [degatsDuMur, etat('en-flammes')],
}));

/** La forme d'après de chaque Sort, lue de son entrée. */
const APRES = {
  'blizzard-ardent-d-ygethmor': () => ({
    maison: 'Moment des Dégâts et du Test : la fin de chaque Round, dès celui du lancer, comme les zones voisines (LDB 48 l.100 ; VDM 10 l.481 ; VDM 15 l.353). Valeur maison révisable (#7548).',
    effects: suite(
      ops('caster', { op: 'zone', shape: 'disc', perRound: suite(
        ops('target', degats(8, PAR_DR)),
        test({ skill: { id: 'athletisme' }, difficulty: 'intermediaire' }, ops('target', etat('a-terre'))),
      ) }),
      ops('caster',
        { op: 'narrative', text: "Blizzard ardent d'Ygethmor : Les objets inflammables et les éléments du terrain dans la zone ont 25 % de chance de prendre feu à chaque tour." },
        { op: 'narrative', text: "Blizzard ardent d'Ygethmor : Seule une couverture totale permet de se protéger des effets du blizzard ardent." }),
    ),
  }),
  'sang-bouillant': () => ({
    effects: suite(test({ skill: { id: 'resistance' }, difficulty: 'complexe' }, suite(ops('target',
      etat('aveugle', { value: 2 }),
      { op: 'effetsDeclenches', jusquALaFinDuTourDuPorteur: true, effects: [
        { trigger: 'onTurnStart', on: 'soi', flow: ops('target', { ...degats(10, PAR_DR), ignoreAP: true }) },
      ] },
      { op: 'narrative', text: 'Sang bouillant : Une cible tuée par ce Sort explose en un jet de sang brûlant, qui inflige un *Projectile magique* de Dégât +1 à quiconque se trouve dans un rayon de 2 mètres.' },
    )))),
  }),
  'bourbier-d-abattement': () => ({
    maison: 'Moment du Test de Calme : la fin de chaque Round, dès celui du lancer, comme les Tests des États (LDB 16 l.76, l.127). Valeur maison révisable (#7548).',
    effects: suite(ops('target',
      etat('empetre', { valuePerSL: { every: 2, amount: 1, de: 'option' }, escapeStrength: { charOf: 'intelligence' } }),
      { op: 'effetsDeclenches', effet: 'bourbier-d-abattement', jusquADissipation: true, effects: [
        { trigger: 'onRoundEnd', on: 'soi', flow: test({ skill: { id: 'calme' }, difficulty: 'accessible', gate: EMPETRE }, ops('target', etat('extenue'))) },
        { trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'si', condition: { kind: 'not', of: EMPETRE }, alors: ops('target', { op: 'leverLEffetDurable', effet: 'bourbier-d-abattement' }) } },
      ] },
    )),
  }),
  'mur-de-feu': (s) => ({
    effects: mur(degats(DEUX_BFM, PAR_DR)),
    variants: s.variants.map((v) => (v.when.rule === 'magie-vdm-incantation' ? { ...v, effects: mur(degats(DEUX_BFM)) } : v)),
  }),
  'fouet-de-slaanesh': () => ({
    maison: 'Localisation tirée au d100 (LDB 13 l.137-145), que le livre tait. Valeur maison révisable (#7548).',
    effects: suite(
      ops('target', { ...degats(5), localisationAuHasard: true }),
      test({ characteristic: 'force-mentale', difficulty: 'intermediaire', difficultyBy: [3, 2, 1].map(palier) }, ops('target', etat('sonne'))),
    ),
  }),
  'bete-indomptee': (s) => ({ effects: tirerAChaqueRound(s.effects) }),
};

/** La table du comportement, tirée au lancer, l'est à chaque début de Round jusqu'à dissipation ; la Peur vaut son Round. */
function tirerAChaqueRound(noeud) {
  if (Array.isArray(noeud)) return noeud.map(tirerAChaqueRound);
  if (noeud === null || typeof noeud !== 'object' || noeud.op === 'effetsDeclenches') return noeud;
  if (noeud.op === 'rollTable') {
    const entries = noeud.entries.map((r) => ({ ...r, ops: r.ops.map((o) => (o.op === 'grantTrait' ? { ...o, durationRounds: 1 } : o)) }));
    return { op: 'effetsDeclenches', jusquADissipation: true, effects: [{ trigger: 'onRoundStart', on: 'soi', flow: ops('target', { ...noeud, entries }) }] };
  }
  return Object.fromEntries(Object.entries(noeud).map(([k, v]) => [k, tirerAChaqueRound(v)]));
}

/** Empreinte de la forme d'avant de chaque Sort. */
const AVANT = {
  'blizzard-ardent-d-ygethmor': (s) => s.effects.etapes[1]?.kind === 'test',
  'sang-bouillant': (s) => /"op":"perRound"/.test(JSON.stringify(s.effects)),
  'bourbier-d-abattement': (s) => s.effects.etapes[1]?.kind === 'test',
  'mur-de-feu': (s) => isDeepStrictEqual(s.effects.etapes[0].effet.ops[0].onCross[0].amount, BFM),
  'fouet-de-slaanesh': (s) => s.effects.etapes[1]?.test.difficultyBy.length === 5,
  'bete-indomptee': (s) => !/"op":"effetsDeclenches"/.test(JSON.stringify(s.effects)),
};

const arrets = [];
for (const f of [sorts, domaines]) if (f.brut !== serializeDataset(f.doc)) arrets.push(`${f.nom} : formatage non canonique`);

for (const [id, forme] of Object.entries(APRES)) {
  const s = sorts.doc.find((e) => e.id === id);
  if (!s) continue; // retiré du corpus depuis : rien à migrer (#3080)
  const apres = forme(s);
  if (Object.entries(apres).every(([k, v]) => isDeepStrictEqual(s[k], v))) continue;
  if (!AVANT[id](s)) { arrets.push(`${id} : ni la forme d'avant ni celle d'après`); continue; }
  Object.assign(s, apres);
  sorts.gestes += 1;
}

/** Les ops `zone` de `noeud` dont `perRound` est encore une liste d'ops. */
function* zonesAuRound(noeud) {
  if (noeud === null || typeof noeud !== 'object') return;
  if (noeud.op === 'zone' && Array.isArray(noeud.perRound)) yield noeud;
  for (const v of Object.values(noeud)) yield* zonesAuRound(v);
}
for (const zone of zonesAuRound(sorts.doc)) {
  zone.perRound = ops('target', ...zone.perRound);
  sorts.gestes += 1;
}

const arc = (plus) => ops('target', { ...degats(DEUX_BFM, plus), bypassArmour: 'metal' });
const ARC_DES_CIEUX = { kind: 'si', condition: { kind: 'regle', regle: { id: 'magie-vdm-incantation' }, valeur: true }, alors: arc(), sinon: arc(PAR_DR) };
const cieux = domaines.doc.find((d) => d.id === 'cieux');
if (cieux) {
  const [rider] = cieux.effects;
  if (!isDeepStrictEqual(rider.flow.alors, ARC_DES_CIEUX)) {
    if (!isDeepStrictEqual(rider.flow.alors, ops('target', { ...degats(BFM), bypassArmour: 'metal' }))) arrets.push("cieux : ni la forme d'avant ni celle d'après");
    else { rider.flow.alors = ARC_DES_CIEUX; domaines.gestes += 1; }
  }
}

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
for (const f of [sorts, domaines]) {
  if (f.gestes) writeFileSync(f.chemin, serializeDataset(f.doc));
  console.log(`${f.nom} : ${f.gestes} geste(s)`);
}
