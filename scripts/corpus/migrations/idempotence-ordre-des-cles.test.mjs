/**
 * MORSURE — une migration DATÉE n'écrit que ce qu'elle POSSÈDE (#1657) : famille 1 du banc
 * `scripts/migrations/lib/idempotence-ordre-des-cles.test.mjs`.
 *
 *  1. NO-OP SUR CORPUS RENVERSÉ : `src/data` ENTIER est recopié dans un dépôt jetable, clés
 *     renversées document par document, puis TOUTES les migrations datées y sont rejouées une à une.
 *     Exigé : zéro réécriture (octet ET horodatage), et sortie 0 partout.
 *
 *  2. LA RETOUCHE RESTE : un champ que la migration a posé, réécrit depuis dans la donnée, passe le rejeu sans
 *     réécriture ; et la forme qui se l'approprie, `if (x !== v) x = v`, est refusée au texte de toute migration
 *     datée (#7303). Une migration écrit la valeur qu'elle REMPLACE (`if (x === ancienne) x = v`) ou un champ absent.
 *
 * CE QUE LE RENVERSEMENT PRÉSERVE : la TÊTE d'enveloppe, jamais la queue. Sur une entrée de racine
 * tableau, `id` reste en tête (l'invariant que les vagues 9 à 12 posent et vérifient) ; sur une
 * racine OBJET, c'est le préfixe de clés d'enveloppe (`CLES_ENVELOPPE`, dérivé de
 * `src/data/schemas/grammaire/document.ts`) qui reste en place — le défaire mesurerait la violation
 * d'un invariant que les migrations POSSÈDENT au lieu de l'ordre des AUTRES clés.
 */
import { strict as assert } from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { analyserCorpus, typescript } from '../../guards/lib/dialecte.mjs'
import { ANTIDATE, copieDuCorpus, efface, joue, lireDans, pose, rienTouche } from '../../migrations/lib/joue.mjs'
import { DATEES, MIGRATIONS, RACINE } from '../../test/lib/bancIdempotence.mjs'
import { estObjet } from '../../../src/lib/objet.mjs'

/** Les clés d'ENVELOPPE, dérivées du texte de la grammaire — jamais recopiées ici. */
const CLES_ENVELOPPE = (() => {
  const grammaire = fs.readFileSync(path.join(RACINE, 'src/data/schemas/grammaire/document.ts'), 'utf8');
  const m = /export const CLES_ENVELOPPE = \[([^\]]*)\]/.exec(grammaire);
  assert.ok(m, 'CLES_ENVELOPPE introuvable dans `src/data/schemas/grammaire/document.ts`');
  return m[1].split(',').map((s) => s.trim().replace(/^'|'$/gu, '')).filter(Boolean);
})();

/** Une ENTRÉE aux clés renversées, `id` maintenu en tête (cf. en-tête). */
const renverseEntree = (e) => (estObjet(e)
  ? Object.fromEntries([['id', e.id], ...Object.entries(e).filter(([k]) => k !== 'id').reverse()]) : e);

/** Une RACINE OBJET aux clés renversées, son préfixe d'enveloppe maintenu en place (cf. en-tête). */
const renverseRacine = (doc) => {
  const cles = Object.keys(doc);
  let tete = 0;
  while (tete < cles.length && CLES_ENVELOPPE.includes(cles[tete])) tete++;
  return Object.fromEntries([
    ...cles.slice(0, tete).map((k) => [k, doc[k]]),
    ...cles.slice(tete).map((k) => [k, doc[k]]).reverse(),
  ]);
};

/** Le document, même contenu, AUTRE sérialisation. Ce qui n'est ni entrée ni racine à `id` passe. */
const renverse = (doc) => {
  if (Array.isArray(doc)) return doc.map(renverseEntree);
  if (estObjet(doc) && typeof doc.id === 'string') return renverseRacine(doc);
  return doc;
};

// --- 1. NO-OP SUR LE CORPUS ENTIER, CLÉS RENVERSÉES ---------------------------------------------

test('les migrations DATÉES sont NO-OP sur `src/data` ENTIER aux clés renversées', (t) => {
  const racine = copieDuCorpus();
  t.after(() => efface(racine));

  const data = path.join(racine, 'src/data');
  const jsons = fs.readdirSync(data).filter((f) => f.endsWith('.json'));
  // Plancher du corpus (#1686 : les catalogues de matières fusionnent en `materials.json`).
  assert.ok(jsons.length >= 119, `corpus de ${jsons.length} document(s) — la copie n'a pas pris \`src/data\``);

  /** Le corpus RENVERSÉ, posé et gardé en référence : toute divergence ultérieure est une écriture. */
  const avant = new Map();
  for (const f of jsons) {
    const texte = `${JSON.stringify(renverse(JSON.parse(fs.readFileSync(path.join(data, f), 'utf8'))), null, 2)}`;
    pose(racine, path.join('src/data', f), texte);
    avant.set(f, texte);
  }

  const fautes = [];
  for (const migration of DATEES) {
    const r = joue(racine, migration);
    if (r.code !== 0) {
      const queue = `${r.stdout}${r.stderr}`.trim().split(/\r?\n/).slice(-4).join(' / ');
      fautes.push(`${migration} : sortie ${r.code} — ${queue}`);
    }
    const touches = jsons.filter((f) => fs.statSync(path.join(data, f)).mtimeMs !== ANTIDATE.getTime());
    for (const f of touches) {
      const octets = fs.readFileSync(path.join(data, f), 'utf8') === avant.get(f) ? 'octet IDENTIQUE' : 'octet DIVERGENT';
      fautes.push(`${migration} : ${f} RÉÉCRIT alors que rien n’a changé (${octets})`);
      pose(racine, path.join('src/data', f), avant.get(f));
    }
  }

  for (const f of jsons) {
    if (fs.readFileSync(path.join(data, f), 'utf8') !== avant.get(f)) fautes.push(`${f} : corpus ALTÉRÉ à l’issue du rejeu`);
  }
  assert.deepEqual(fautes, [], `${fautes.length} faute(s) sur ${DATEES.length} migration(s) :\n  ${fautes.join('\n  ')}`);
});

// --- 2. LA RETOUCHE RESTE -----------------------------------------------------------------------

/** Les conjoints d'une condition (`a && b && c`), parenthèses levées. */
const conjoints = (ts, n) => {
  if (ts.isParenthesizedExpression(n)) return conjoints(ts, n.expression);
  if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return [...conjoints(ts, n.left), ...conjoints(ts, n.right)];
  return [n];
};

/** Les sites `if (x !== v) x = v` (ou `x !== v && (x = v)`, opérandes dans un ordre ou l'autre) de chaque fichier,
 *  `<rel>:<ligne> <x>`. Est permis le site qui tient sa valeur de l'ancienne : un conjoint borne `x` par une égalité, ou
 *  `v` est une variable du bloc calculée depuis `x`. */
function appropriations(fichiers) {
  const ts = typescript();
  const { ExclamationEqualsEqualsToken, ExclamationEqualsToken, EqualsEqualsEqualsToken, EqualsEqualsToken, EqualsToken, AmpersandAmpersandToken } = ts.SyntaxKind;
  const sites = [];
  for (const { fichier, sourceFile } of analyserCorpus(fichiers)) {
    const texteDe = (n) => n.getText(sourceFile);
    const affecte = (n, x, v) => (ts.isBinaryExpression(n) && n.operatorToken.kind === EqualsToken && texteDe(n.left) === x && texteDe(n.right) === v)
      || Boolean(n.forEachChild((enfant) => affecte(enfant, x, v) || undefined));
    /** Les variables des blocs ouverts, `{ nom, valeur }`, la plus proche en dernier. */
    const variables = [];
    const calculeeDepuis = (v, x) => variables.findLast(({ nom }) => nom === v)?.valeur.includes(x) ?? false;
    const juger = (condition, geste) => {
      const comparaisons = conjoints(ts, condition).filter(ts.isBinaryExpression);
      const bornes = new Set(comparaisons.filter((c) => [EqualsEqualsEqualsToken, EqualsEqualsToken].includes(c.operatorToken.kind)).flatMap((c) => [texteDe(c.left), texteDe(c.right)]));
      for (const c of comparaisons) {
        if (![ExclamationEqualsEqualsToken, ExclamationEqualsToken].includes(c.operatorToken.kind)) continue;
        const [a, b] = [texteDe(c.left), texteDe(c.right)];
        const x = affecte(geste, a, b) ? a : affecte(geste, b, a) ? b : null;
        if (x !== null && !bornes.has(x) && !calculeeDepuis(x === a ? b : a, x)) sites.push(`${fichier.rel}:${sourceFile.getLineAndCharacterOfPosition(c.getStart(sourceFile)).line + 1} ${x}`);
      }
    };
    const visiter = (n) => {
      if (ts.isIfStatement(n)) juger(n.expression, n.thenStatement);
      else if (ts.isBinaryExpression(n) && n.operatorToken.kind === AmpersandAmpersandToken) juger(n.left, n.right);
      if (ts.isVariableDeclaration(n) && n.initializer) variables.push({ nom: texteDe(n.name), valeur: texteDe(n.initializer) });
      const ouvertes = variables.length;
      n.forEachChild(visiter);
      if (ts.isBlock(n)) variables.length = ouvertes;
    };
    visiter(sourceFile);
  }
  return sites;
}

test('#7303 : `if (x !== v) x = v` est vu sous ses formes ; la valeur remplacée nommée ne l’est pas', () => {
  const source = [
    'if (e.a !== V) e.a = V;',
    'if (e && e.a !== V) { e.a = V; n++; }',
    "if ('v' !== e['a']) e['a'] = 'v';",
    'e.a !== V && (e.a = V);',
    'for (const e of l) if (e.pool !== false) { n++; e.pool = false; }',
    'if (e.a === ANCIEN) e.a = V;',
    'if (e.a === undefined) e.a = V;',
    'if (e.a === ANCIEN && e.a !== V) e.a = V;',
    'if (e.a !== V) refus.push(e.a);',
    'if (e.a !== V) e.b = V;',
    '{ const w = TABLE[e.id]; if (e.a !== w) e.a = w; }',
    '{ const w = TABLE[e.a]; if (w !== undefined && w !== e.a) e.a = w; }',
  ].join('\n');
  assert.deepEqual(appropriations([{ rel: 'x.mjs', text: source }]), ['x.mjs:1 e.a', 'x.mjs:2 e.a', "x.mjs:3 e['a']", 'x.mjs:4 e.a', 'x.mjs:5 e.pool', 'x.mjs:11 e.a']);
});

test('#7303 : aucune migration DATÉE ne réécrit un champ dès qu’il diffère', () => {
  const sites = appropriations(DATEES.map((m) => ({ rel: `scripts/migrations/${m}`, text: fs.readFileSync(path.join(MIGRATIONS, m), 'utf8') })));
  assert.deepEqual(sites, [], `champ approprié : écrire la valeur REMPLACÉE (\`if (x === ancienne) x = v\`) ou un champ absent :\n  ${sites.join('\n  ')}`);
});

test('#7303 : un champ posé par une migration et retouché depuis passe son rejeu sans réécriture', (t) => {
  const racine = copieDuCorpus();
  t.after(() => efface(racine));
  const RETOUCHES = [
    ['2026-11-10-1652-chantier.mjs', 'src/data/sea-events.json', (d) => { d.portEvents.entries.find((e) => e.id === 'constructeur-de-navires-itinerant').maison = 'Texte retouché.'; }],
    ['2026-09-01-1463-gram-seuils-prix-offre.mjs', 'src/data/land-cargo.json', (d) => { d.vente.offreParRichesse[0].label = 'Retouché'; }],
    ['2026-08-23-specs-statbloc-hors-pool.mjs', 'src/data/skills.json', (d) => { d.find((e) => e.id === 'dressage').specs.find((e) => e.id === 'perroquet').pool = true; }],
  ];
  const fautes = [];
  for (const [migration, rel, retoucher] of RETOUCHES) {
    const doc = JSON.parse(lireDans(racine, rel));
    retoucher(doc);
    const texte = JSON.stringify(doc, null, 2);
    pose(racine, rel, texte);
    const r = joue(racine, migration);
    if (r.code !== 0) fautes.push(`${migration} : sortie ${r.code} — ${r.sortie.trim()}`);
    fautes.push(...rienTouche(racine, new Map([[rel, texte]])).map((f) => `${migration} : ${f}`));
  }
  assert.deepEqual(fautes, []);
});
