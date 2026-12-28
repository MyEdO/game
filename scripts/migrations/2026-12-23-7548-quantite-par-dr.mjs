/**
 * Migration #7548 #6198 — la quantité qu'un effet gagne par DR s'écrit d'une seule forme, et le surplus d'un Sort se répartit
 * entre les cibles que son lanceur désigne.
 *
 * GESTE : `{ every, metersFormula | radiusFormula, de? }` devient `{ every, formule, de? }` ; quatre Sorts prennent la forme
 * de `APRES`.
 * VDM 06 l.427 ; VDM 09 l.340 ; Lustria 78 l.77, l.105 ; LDB 47 l.17, l.479, l.519.
 *
 * ENTRÉES : `src/data/spells.json`, `src/data/tables.json`.
 *
 * GARDE D'ENTRÉE : un fichier hors de son formatage, ou un Sort ni à sa forme d'avant ni à celle d'après : ARRÊT nominatif
 * (exit 1), AUCUNE écriture. IDEMPOTENT : rejouée sur l'arbre migré, 0 geste, rien ne s'écrit.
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
const tables = lire('tables.json');

const ANCIENS = ['metersFormula', 'radiusFormula'];

/** Renomme en place, à son rang, le champ d'une quantité par DR ; compte les gestes. */
function renommer(noeud, f) {
  if (noeud === null || typeof noeud !== 'object') return;
  const ancien = ANCIENS.find((k) => k in noeud);
  if (ancien) {
    const paires = Object.entries(noeud).map(([k, v]) => [k === ancien ? 'formule' : k, v]);
    for (const k of Object.keys(noeud)) delete noeud[k];
    Object.assign(noeud, Object.fromEntries(paires));
    f.gestes += 1;
  }
  for (const v of Object.values(noeud)) renommer(v, f);
}

const ops = (on, ...liste) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const suite = (...etapes) => ({ kind: 'sequence', etapes });
const repartition = (every, de, plus) => ({ kind: 'repartition', parDR: { every, formule: 1, de }, ...plus });
const cible = (what, id) => ({ kind: 'has', who: 'target', what, ref: { id } });
const PEAU_VERTE_ALLIEE = { kind: 'all', of: [{ kind: 'relation', who: 'target', is: 'allie' }, cible('group', 'orcs-et-gobelins')] };
const lit = (noeud, motif) => motif.test(JSON.stringify(noeud));

/** Les effets d'après de chaque Sort, lus de son entrée. */
const APRES = {
  geyser: (s) => {
    const [touche] = s.effects.etapes;
    return suite(
      ops('target', ...touche.effet.ops.filter((o) => o.id?.id !== 'sonne')),
      repartition(2, 'option', { effects: ops('target', { op: 'condition', id: { id: 'sonne' } }) }),
      s.effects.etapes.at(-1),
    );
  },
  'destin-de-bjuna': (s) => suite(...s.effects.etapes.slice(0, 2), repartition(2, 'option', {
    distinctes: true,
    effects: { kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'intermediaire', menace: 'magie' }, reussite: suite(), echec: ops('target', { op: 'suffocate' }) },
  })),
  'mork-sauve-nous': () => repartition(1, 'incantation', {
    parmi: PEAU_VERTE_ALLIEE,
    effects: {
      kind: 'si', condition: cible('trait', 'protection'),
      alors: ops('target', { op: 'indiceMod', trait: { id: 'protection' }, amount: -1, min: 7 }),
      sinon: ops('target', { op: 'grantTrait', trait: { id: 'protection', value: 10 } }),
    },
  }),
  'cognez-les-les-gars': () => repartition(1, 'incantation', { parmi: PEAU_VERTE_ALLIEE, effects: ops('target', { op: 'gainAdvantage', amount: 1 }) }),
};

/** Empreinte de la forme d'avant de chaque Sort. */
const AVANT = {
  geyser: (s) => lit(s.effects.etapes[0], /"value(PerSL|ParDR)"/),
  'destin-de-bjuna': (s) => s.effects.etapes[2]?.kind === 'si',
  'mork-sauve-nous': (s) => lit(s.effects, /"op":"narrative"/),
  'cognez-les-les-gars': (s) => lit(s.effects, /"op":"narrative"/),
};

const arrets = [];
for (const f of [sorts, tables]) if (f.brut !== serializeDataset(f.doc)) arrets.push(`${f.nom} : formatage non canonique`);

for (const [id, forme] of Object.entries(APRES)) {
  const s = sorts.doc.find((e) => e.id === id);
  if (!s) continue; // retiré du corpus depuis : rien à migrer (#3080)
  const effects = forme(s);
  if (isDeepStrictEqual(s.effects, effects)) continue;
  if (!AVANT[id](s)) { arrets.push(`${id} : ni la forme d'avant ni celle d'après`); continue; }
  s.effects = effects;
  sorts.gestes += 1;
}
for (const f of [sorts, tables]) renommer(f.doc, f);

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
for (const f of [sorts, tables]) {
  if (f.gestes) writeFileSync(f.chemin, serializeDataset(f.doc));
  console.log(`${f.nom} : ${f.gestes} geste(s)`);
}
