import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import * as ts from 'typescript/ast'
import { libererCache } from '../../guards/lib/fieldConsumers.mjs'
import {
  loadSource,
  findAlias,
  aliasDoc,
  readUnionMembers,
  indexerConstantes,
  readZodUnionMembers,
  noyauZod,
  estOptionnel,
  proprietesZod,
} from './jsdocUnion.mjs'
import { fileExports } from './engineExports.mjs'
import { fileURLToPath } from 'node:url'
import { Snapshot } from 'typescript/sync'
import { espionner } from '../../guards/lib/apiTypeScript.testkit.mjs'

const RACINE = fileURLToPath(new URL('../../../', import.meta.url))

const ZOD = JSON.stringify('zod')

const DOSSIER_ZOD = dirname(fileURLToPath(import.meta.resolve('zod')))

const dossierTemporaire = (prefixe) => {
  const dossier = mkdtempSync(join(tmpdir(), prefixe))
  try {
    const rel = relative(RACINE, dossier).replaceAll('\\', '/')
    assert.ok(isAbsolute(rel) || rel === '..' || rel.startsWith('../'), dossier)
    const modules = join(dossier, 'node_modules')
    const lien = join(modules, 'zod')
    const relLien = relative(resolve(dossier), resolve(lien)).replaceAll('\\', '/')
    assert.ok(relLien && !isAbsolute(relLien) && relLien !== '..' && !relLien.startsWith('../'), lien)
    mkdirSync(modules)
    symlinkSync(DOSSIER_ZOD, lien, 'junction')
    return dossier
  } catch (erreur) {
    rmSync(dossier, { recursive: true, force: true })
    throw erreur
  }
}

test('readZodUnionMembers suit à son import un membre que l’index ne porte pas (constanteImportee)', () => {
  const dossier = dossierTemporaire('jsdoc-import-')
  try {
    writeFileSync(join(dossier, 'membres.ts'), `import { z } from ${ZOD};\n/** Rôle importé. */\nexport const importe = z.strictObject({ kind: z.literal('importe'), champ: z.number() });`)
    const chemin = join(dossier, 'union.ts')
    writeFileSync(chemin, `import { z } from ${ZOD};\nimport { importe } from './membres';\nexport const local = z.strictObject({ kind: z.literal('local') });\nexport const union = z.discriminatedUnion('kind', [local, importe]);`)
    assert.deepEqual(readZodUnionMembers(indexerConstantes([chemin]), 'union', 'kind', 'test').rows, [
      { name: 'local', fieldGroups: [[]], role: null },
      { name: 'importe', fieldGroups: [['champ']], role: 'Rôle importé.' },
    ])
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})

test('readZodUnionMembers déplie une liste étalée dans l’union, locale ou importée', () => {
  const dossier = dossierTemporaire('jsdoc-liste-')
  try {
    writeFileSync(join(dossier, 'membres.ts'), `import { z } from ${ZOD};\nexport const un = z.strictObject({ kind: z.literal('un'), champ: z.number() });\nexport const deux = z.strictObject({ kind: z.literal('deux') });\nexport const MEMBRES = [un, deux] as const;`)
    const chemin = join(dossier, 'union.ts')
    writeFileSync(chemin, `import { z } from ${ZOD};\nimport { MEMBRES } from './membres';\nexport const local = z.strictObject({ kind: z.literal('local') });\nexport const LOCAUX = [local];\nexport const union = z.discriminatedUnion('kind', [...LOCAUX, ...MEMBRES]);`)
    const { rows, rawCount } = readZodUnionMembers(indexerConstantes([chemin]), 'union', 'kind', 'test')
    assert.deepEqual([rows.map((r) => [r.name, r.fieldGroups[0]]), rawCount], [[['local', []], ['un', ['champ']], ['deux', []]], 3])
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})

test('compositions de prose canoniques : champs finaux adresse, folio et document par import, alias, namespace et réexport', () => {
  const dossier = dossierTemporaire('jsdoc-prose-')
  try {
    const chemin = join(dossier, 'schemas.ts')
    writeFileSync(join(dossier, 'barrel.ts'), "export { proseNommee as compose } from '@/data/schemas/grammaire/prose.ts';")
    const imports = [
      `import { z } from ${ZOD};`,
      "import { nommerChamps } from '@/data/schemas/grammaire/meta.ts';",
      "import { proseNommee, proseNommee as nommee } from '@/data/schemas/grammaire/prose.ts';",
      "import * as prose from '@/data/schemas/grammaire/prose.ts';",
      "import { compose } from './barrel.ts';",
    ].join('\n')
    const base = "nommerChamps(z.strictObject({ kind: z.literal('prose'), requis: z.number() }), { kind: { label: 'kind' }, requis: { label: 'requis' } })"
    for (const [cheminProse, champs] of [
      ['journal.desc', ['requis', 'desc?', 'descRef?', 'adapteDe?']],
      ['scenes[].startMessage.texte', ['requis', 'source?', 'adapteDe?', 'texte']],
      ['narratif.documents[].prose', ['requis', 'source?', 'prose']],
    ]) for (const appel of ['proseNommee', 'nommee', 'prose.proseNommee', 'compose']) {
      writeFileSync(chemin, `${imports}\n/** Rôle original. */\nexport const membre = ${appel}(${base}, '${cheminProse}');\nexport const union = z.discriminatedUnion('kind', [membre]);`)
      assert.deepEqual(readZodUnionMembers(indexerConstantes([chemin]), 'union', 'kind', 'test'), {
        rows: [{ name: 'prose', fieldGroups: [champs], role: 'Rôle original.' }], rawCount: 1,
      })
    }
    writeFileSync(chemin, `${imports}\nexport const membre = proseNommee(${base}, 'journal.desc').omit({requis:true}).extend({desc:z.string().default('Maison'), indefini:z.string().or(z.undefined()), facultatif:z.string().optional()});`)
    const index = indexerConstantes([chemin])
    const entree = index.get('membre')
    const sortie = proprietesZod(entree.decl.initializer, entree)
    assert.ok(!sortie.some(p => p.nom === 'requis'))
    assert.equal(sortie.find(p => p.nom === 'desc').optionnel, false)
    assert.equal(sortie.find(p => p.nom === 'indefini').optionnel, false)
    assert.equal(sortie.find(p => p.nom === 'facultatif').optionnel, true)
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})

test('composition : union finale refusée explicitement, homonyme et masque de portée opaques', () => {
  const dossier = dossierTemporaire('jsdoc-opaque-')
  const chemin = join(dossier, 'schemas.ts')
  const imports = `import {z} from ${ZOD}; import {proseNommee} from '@/data/schemas/grammaire/prose.ts';`
  const fermetures = espionner(Snapshot.prototype, 'dispose')
  try {
    writeFileSync(chemin, `${imports}\nexport const membre=proseNommee(z.strictObject({kind:z.literal('x')}),'journal.desc').or(z.strictObject({autre:z.number()}));`)
    assert.throws(() => indexerConstantes([chemin]), /sortie composée en union non représentable/)
    assert.equal(fermetures.mock.callCount(), 2)
    for (const sortie of ["'x'", "['x']", "['x', 1] as const"]) {
      writeFileSync(chemin, `${imports}\nexport const membre=proseNommee(z.strictObject({kind:z.literal('x')}),'journal.desc').transform(()=>${sortie});`)
      assert.throws(() => indexerConstantes([chemin]), /sortie composée non objet/)
    }
    for (const source of [
      `import {z} from ${ZOD}; const proseNommee=(s:any)=>s; export const membre=proseNommee(z.strictObject({kind:z.literal('x')}));`,
      `${imports}\nfunction f(proseNommee:(s:any)=>any){const membre=proseNommee(z.strictObject({kind:z.literal('x')}));return membre;} export const membre=f(s=>s);`,
    ]) {
      writeFileSync(chemin, source)
      const entree = indexerConstantes([chemin]).get('membre')
      assert.equal(entree.formesFinales?.size ?? 0, 0)
      assert.throws(() => proprietesZod(entree.decl.initializer, entree), /forme d'objet zod illisible/)
    }
  } finally { fermetures.mock.restore(); rmSync(dossier, { recursive: true, force: true }) }
})

test('préfiltre : un barrel nommé grammaire/meta.ts ne masque pas une composition canonique réexportée', () => {
  const dossier = dossierTemporaire('jsdoc-barrel-meta-')
  const chemin = join(dossier, 'schemas.ts')
  try {
    mkdirSync(join(dossier, 'grammaire'))
    writeFileSync(join(dossier, 'grammaire', 'meta.ts'), "export {proseNommee as nommerChamps} from '@/data/schemas/grammaire/prose.ts';")
    writeFileSync(chemin, `import {z} from ${ZOD}; import {nommerChamps} from './grammaire/meta.ts'; export const membre=nommerChamps(z.strictObject({kind:z.literal('x')}),'journal.desc'); export const union=z.discriminatedUnion('kind',[membre]);`)
    assert.deepEqual(readZodUnionMembers(indexerConstantes([chemin]), 'union', 'kind', 'test').rows[0].fieldGroups, [['desc?', 'descRef?', 'adapteDe?']])
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})

test('cleanup : propriétaires dédoublés, emprunt préservé, erreurs initiales et fermetures toutes observables', () => {
  for (const initiale of [new Error('analyse'), undefined, Symbol('analyse')]) {
    const fermetureA = new Error('fermeture A')
    const fermetureB = new Error('fermeture B')
    let fermeA = 0
    let fermeB = 0
    let empruntFerme = 0
    const a = { dispose() { fermeA++; throw fermetureA } }
    const b = { dispose() { fermeB++; throw fermetureB } }
    const emprunt = { dispose() { empruntFerme++ } }
    const cache = new Map([
      ['a', { sessionPropre: a }],
      ['alias-a', { sessionPropre: a }],
      ['b', { sessionPropre: b }],
      ['emprunt', { sessionPropre: null, session: emprunt }],
    ])
    let recue
    try { libererCache(cache, [initiale]) } catch (erreur) { recue = erreur }
    assert.ok(recue instanceof AggregateError)
    assert.deepEqual(recue.errors, [initiale, fermetureA, fermetureB])
    assert.equal(recue.cause, initiale)
    assert.deepEqual([fermeA, fermeB, empruntFerme, cache.size], [1, 1, 0, 0])
  }
})

test('BOM : rôles alias, membres et exports gardent leurs positions originales CRLF et Unicode', () => {
  const dossier = mkdtempSync(join(tmpdir(), 'jsdoc-native-'))
  try {
    for (const bom of ['', '\uFEFF']) {
      const chemin = join(dossier, bom ? 'bom.ts' : 'normal.ts')
      const original = bom + [
        '/** Union é😀. */',
        'export type Choix =',
        "/** Alpha é😀. */ { kind: 'a'; valeur: number } |",
        "/** Bêta é😀. */ { kind: 'b'; texte: string };",
        '/** Fonction é😀. */',
        'export function action() { return 1 }',
        "export const litteral = '\uFEFFé😀';",
      ].join('\r\n')
      writeFileSync(chemin, original)
      const { text, sf } = loadSource(chemin)
      assert.equal(text, original)
      assert.equal(sf.text, original)
      assert.equal(loadSource(chemin, sf).sf, sf)
      const alias = findAlias(sf, 'Choix', 'test', chemin)
      assert.equal(aliasDoc(text, alias, sf), 'Union é😀.')
      assert.deepEqual(readUnionMembers(sf, text, alias, 'kind', 'test'), {
        rows: [
          { name: 'a', fieldGroups: [['valeur']], role: 'Alpha é😀.' },
          { name: 'b', fieldGroups: [['texte']], role: 'Bêta é😀.' },
        ],
        rawCount: 2,
      })
      const exports = fileExports(chemin, sf)
      assert.equal(exports.find((e) => e.name === 'Choix').role, 'Union é😀.')
      assert.equal(exports.find((e) => e.name === 'action').role, 'Fonction é😀.')
      const fonction = sf.statements.find(ts.isFunctionDeclaration)
      assert.equal(original.slice(fonction.getStart(sf), fonction.getEnd()), fonction.getText(sf))
      const declaration = sf.statements.find(ts.isVariableStatement).declarationList.declarations[0]
      assert.equal(declaration.initializer.text, '\uFEFFé😀')
    }
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})

test('fileExports compte une fonction surchargée pour un export, au rôle de sa première signature', () => {
  const dossier = mkdtempSync(join(tmpdir(), 'jsdoc-surcharge-'))
  try {
    const chemin = join(dossier, 'module.ts')
    writeFileSync(chemin, '/** Double. */\nexport function f(x: string): string;\nexport function f(x: number): number;\nexport function f(x: any): any { return x }\nexport function g(): void {}')
    assert.deepEqual(fileExports(chemin), [
      { name: 'f', file: chemin, line: 2, role: 'Double.', kind: 'function' },
      { name: 'g', file: chemin, line: 5, role: null, kind: 'function' },
    ])
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})

test('cleanup zod : une erreur de lecture après résolution sémantique reste observable', () => {
  const dossier = mkdtempSync(join(tmpdir(), 'zod-native-'))
  try {
    const chemin = join(dossier, 'schemas.ts')
    writeFileSync(chemin, [
      'export const origine = z.object({ valeur: z.string() });',
      'const FAMILLE = { mauvais: origine };',
      'export const mauvais = FAMILLE.mauvais;',
      "export const choix = z.discriminatedUnion('kind', [mauvais]);",
    ].join('\n'))
    const index = indexerConstantes([chemin])
    assert.throws(() => readZodUnionMembers(index, 'choix', 'kind', 'test'), {
      message: "test — membre « mauvais » sans « kind: z.literal('…') »",
    })
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})

test('optionalité native : membres de union requis, optionnels et union avec undefined', () => {
  const dossier = mkdtempSync(join(tmpdir(), 'union-optional-native-'))
  try {
    const chemin = join(dossier, 'optional.ts')
    const original = "export type Choix = { kind: 'a'; requis: string; union: string | undefined; optionnel?: number; readonly lecture?: boolean } | { kind: 'b' }; export class Classe { certain!: string }"
    writeFileSync(chemin, original)
    const { sf, text } = loadSource(chemin)
    const alias = findAlias(sf, 'Choix', 'test', chemin)
    const membre = alias.type.types[0].members.find((p) => p.name.text === 'optionnel')
    assert.equal(membre.postfixToken.kind, ts.SyntaxKind.QuestionToken)
    assert.equal(sf.statements.find(ts.isClassDeclaration).members[0].postfixToken.kind, ts.SyntaxKind.ExclamationToken)
    assert.deepEqual(readUnionMembers(sf, text, alias, 'kind', 'test').rows[0].fieldGroups, [
      ['requis', 'union', 'optionnel?', 'lecture?'],
    ])
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})

test('décorateurs canoniques : formes, champs, optionalité et JSDoc préservés par imports nommés, renommés et namespace imbriqués', () => {
  const dossier = dossierTemporaire('jsdoc-decorateurs-')
  try {
    const chemin = join(dossier, 'schemas.ts')
    const imports = [
      "import { nommerChamps, nommerNoeud as nommer } from '@/data/schemas/grammaire/meta.ts';",
      "import * as meta from '@/data/schemas/grammaire/meta.ts';",
    ].join('\n')
    const forme = "z.strictObject({ kind: z.literal('journal'), /** Texte réel. */ texte: CHAMP, requis: z.number() })"
    const variantes = [
      forme.replace('CHAMP', 'z.string().optional()'),
      `nommerChamps(${forme.replace('CHAMP', "nommer(z.string().optional(), { label: 'Texte' })")}, z.strictObject({ faux: z.number() }))`,
      `meta.nommerNoeud(nommerChamps((${forme.replace('CHAMP', "meta.nommerNoeud(nommer(z.string().optional(), {}), {})")}), {}), {}).superRefine(() => {})`,
    ]
    for (const variante of variantes) {
      writeFileSync(chemin, `${imports}\n/** Journal réel. */\nexport const journal = ${variante};\nconst FAMILLE = { journal };\nexport const delegue = FAMILLE.journal;\nexport const choix = nommerChamps(z.discriminatedUnion('kind', [delegue]), {});`)
      const index = indexerConstantes([chemin])
      assert.deepEqual(readZodUnionMembers(index, 'choix', 'kind', 'test'), {
        rows: [{ name: 'journal', fieldGroups: [['texte?', 'requis']], role: 'Journal réel.' }], rawCount: 1,
      })
      const entree = index.get('journal')
      const objet = noyauZod(entree.decl.initializer, entree)
      assert.deepEqual(objet.arguments[0].properties.map(p => p.name.text), ['kind', 'texte', 'requis'])
      const texte = objet.arguments[0].properties[1]
      assert.equal(estOptionnel(texte.initializer, entree), true)
      assert.match(texte.getFullText(), /Texte réel\./)
    }
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})

test('décorateurs : homonyme local, import étranger et masque de portée restent opaques', () => {
  const dossier = dossierTemporaire('jsdoc-opaque-')
  try {
    const chemin = join(dossier, 'schemas.ts')
    writeFileSync(join(dossier, 'etranger.ts'), 'export function nommerChamps(x) { return x }')
    writeFileSync(chemin, [
      "import { nommerChamps as canon } from '@/data/schemas/grammaire/meta.ts';",
      "import { nommerChamps as etranger } from './etranger.ts';",
      'function nommerChamps(x) { return x }',
      'export const local = nommerChamps(z.object({ vrai: z.string() }), z.object({ faux: z.string() }));',
      'export const autre = etranger(z.object({ vrai: z.string() }), {});',
      'export const masque = (() => { const canon = x => x; return canon(z.object({ vrai: z.string() }), {}) });',
    ].join('\n'))
    const index = indexerConstantes([chemin])
    for (const nom of ['local', 'autre']) {
      const entree = index.get(nom)
      assert.equal(noyauZod(entree.decl.initializer, entree) === entree.decl.initializer, true, nom)
    }
    const entree = index.get('masque')
    const retour = entree.decl.initializer.expression.body.statements.find(ts.isReturnStatement).expression
    assert.equal(noyauZod(retour, entree) === retour, true, 'masque')
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})

test('la marque de produit de fabrique est un décorateur : la forme lue est celle du nœud marqué', () => {
  const dossier = dossierTemporaire('jsdoc-produit-')
  try {
    const chemin = join(dossier, 'schemas.ts')
    writeFileSync(chemin, [
      `import { z } from ${ZOD};`,
      "import { nommerChamps } from '@/data/schemas/grammaire/meta.ts';",
      "import { marquerProduit } from '@/data/schemas/grammaire/interne/produits.ts';",
      '/** Membre marqué. */',
      "export const membre = marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('x'), requis: z.number(), facultatif: z.string().optional() }), { kind: { label: 'kind' }, requis: { label: 'requis' }, facultatif: { label: 'facultatif' } }), 'fabrique', 'role');",
      "export const union = z.discriminatedUnion('kind', [membre]);",
    ].join('\n'))
    assert.deepEqual(readZodUnionMembers(indexerConstantes([chemin]), 'union', 'kind', 'test'), {
      rows: [{ name: 'x', fieldGroups: [['requis', 'facultatif?']], role: 'Membre marqué.' }], rawCount: 1,
    })
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})

test('preuve des décorateurs : coordonnées identiques dans un autre fichier ou texte restent opaques', () => {
  const dossier = dossierTemporaire('jsdoc-identite-')
  try {
    const chemin = join(dossier, 'original.ts')
    const autre = join(dossier, 'autre.ts')
    const texte = "import { nommerChamps } from '@/data/schemas/grammaire/meta.ts';\nexport const schema = nommerChamps(z.object({ x: z.string() }), { x: { label: 'Texte' } });"
    writeFileSync(chemin, texte)
    const entree = indexerConstantes([chemin]).get('schema')
    assert.equal(noyauZod(entree.decl.initializer, entree).expression.name.text, 'object')
    writeFileSync(autre, texte)
    const autreSf = loadSource(autre).sf
    const autreAppel = autreSf.statements.find(ts.isVariableStatement).declarationList.declarations[0].initializer
    assert.equal(autreAppel.pos, entree.decl.initializer.pos)
    assert.equal(autreAppel.end, entree.decl.initializer.end)
    assert.equal(noyauZod(autreAppel, entree) === autreAppel, true, 'autre fichier')
    writeFileSync(chemin, texte.replace('Texte', 'Autre'))
    const texteSf = loadSource(chemin).sf
    const texteAppel = texteSf.statements.find(ts.isVariableStatement).declarationList.declarations[0].initializer
    assert.equal(texteAppel.pos, entree.decl.initializer.pos)
    assert.equal(texteAppel.end, entree.decl.initializer.end)
    assert.equal(noyauZod(texteAppel, entree) === texteAppel, true, 'autre texte')
  } finally { rmSync(dossier, { recursive: true, force: true }) }
})
