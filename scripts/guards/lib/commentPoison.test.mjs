import { test } from 'node:test'
import assert from 'node:assert/strict'
import { codeSeul, extractComments, scanTombstones } from './commentPoison.mjs'

const textes = (src, rel) => extractComments(src, rel).map((c) => c.text)

test('#6274 : les commentaires qui suivent un gabarit imbriqué, et ceux de sa substitution, sont extraits', () => {
  assert.deepEqual(textes('const a = `x${ok ? `it\'s ${b}` : ``}y`; // un\n/* deux */\nconst c = 1; // trois', 'x.mjs'), ['// un', '/* deux */', '// trois'])
  assert.deepEqual(textes('const a = `x${/* dedans */ `${b}`}`;\n// après', 'x.ts'), ['/* dedans */', '// après'])
  assert.deepEqual(scanTombstones('scripts/x.mjs', 'const a = `${`it\'s`}`;\n// ancien' + 'nement dans foo.mjs').map((x) => x.line), [2])
})

test('chaîne, gabarit, littéral de regex et texte JSX ne portent aucun commentaire', () => {
  assert.deepEqual(textes('const a = "// a", b = `/* b */ ${1} // b`, r = /\\/\\/ "/; // vrai', 'x.ts'), ['// vrai'])
  assert.deepEqual(textes('const e = <a>http://x.y</a>; // vrai', 'x.tsx'), ['// vrai'])
})

test('sans chemin, le source se lit en TSX puis en TS ; l’extension fixe le dialecte sinon', () => {
  assert.deepEqual(textes('const e = <F a={x} />; // tsx'), ['// tsx'])
  assert.deepEqual(textes('const e = <T>x; // ts'), ['// ts'])
  assert.deepEqual(textes('return /x/.test(s); // hors fonction', 'x.js'), ['// hors fonction'])
})

test('un source que l’analyseur abandonne LÈVE, son chemin et sa ligne nommés', () => {
  assert.throws(() => extractComments('// vu\nconst a = ; // perdu', 'scripts/x.mjs'), /NON LUS, scripts\/x\.mjs .*\(ligne 2\)/)
  assert.throws(() => extractComments('// vu\nconst a = ; // perdu'), /NON LUS/)
  assert.throws(() => extractComments('\n#!/usr/bin/env node\nf(); // perdu', 'scripts/x.mjs'), /NON LUS/)
})

test('les spans sont ordonnés, sans recouvrement, et `codeSeul` garde longueur et lignes', () => {
  const src = '#!/usr/bin/env node\n// é un\n  // deux\nconst a = `${`it\'s`}`; /* trois\n suite */ f(); // quatre\n// cinq'
  const vus = extractComments(src, 'x.mjs')
  assert.deepEqual(vus.map((c) => c.line), [2, 4, 5])
  for (const [i, c] of vus.entries()) assert.ok(c.start < c.end && (i === 0 || vus[i - 1].end <= c.start))
  assert.equal(codeSeul(src), src.replace('// é un\n  // deux', '       \n         ').replace('/* trois\n suite */', '        \n         ').replace('// quatre\n// cinq', '         \n       '))
})
