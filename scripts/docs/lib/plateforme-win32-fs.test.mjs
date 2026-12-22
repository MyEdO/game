import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { serverFS } from 'typescript/fs'
import { fsSousWin32 } from './plateforme-win32-fs.mjs'

const callbacks = ['readFile', 'fileExists', 'directoryExists', 'getAccessibleEntries', 'realpath', 'stat']
const lecteur = 'C' + ':'
function racineDuBanc() { return '/depot' }
export const CONTRATS_DE_DERIVATION = [{ fonction: racineDuBanc, namespace: '/depot' }]
const windows = lecteur + racineDuBanc().replace(/\//g, '\\') + '\\src\\é.ts'
const posix = `${racineDuBanc()}/src/é.ts`

for (const nom of callbacks) {
  test(`${nom} : le disque reçoit le chemin POSIX du chemin Windows`, () => {
    const appels = []
    const valeur = nom === 'realpath' ? '/depot/cible/é.ts' : { temoin: nom }
    const adapte = fsSousWin32({ [nom]: (chemin) => { appels.push(chemin); return valeur } })
    assert.deepEqual(adapte[nom](windows), nom === 'realpath' ? lecteur + '\\depot\\cible\\é.ts' : valeur)
    assert.deepEqual(appels, [posix])
  })

  test(`${nom} : une exception du disque reste visible`, () => {
    const erreur = new Error(`disque ${nom}`)
    assert.throws(() => fsSousWin32({ [nom]: () => { throw erreur } })[nom](windows), (e) => e === erreur)
  })
}

test('readFile et stat du disque par défaut : un chemin absent vaut `undefined`', () => {
  const adapte = fsSousWin32()
  for (const nom of ['readFile', 'stat']) assert.equal(adapte[nom](lecteur + '/absent/é.ts'), undefined)
})

const corps = 'é😀\r\n'
const le = (texte) => Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(texte, 'utf16le')])
const be = (texte) => Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from(texte, 'utf16le').swap16()])
// microsoft/typescript-go@2bd066d87f5bafd315be9f40889d0a60b9e58e0b internal/vfs/internal/internal.go decodeBytes
for (const [nom, octets, attendu] of [
  ['vide', Buffer.alloc(0), ''],
  ['UTF8 sans BOM', Buffer.from(corps, 'utf8'), corps],
  ['UTF8 BOM', Buffer.from(`\uFEFF${corps}`, 'utf8'), corps],
  ['UTF8 second BOM', Buffer.from(`\uFEFF\uFEFF${corps}`, 'utf8'), `\uFEFF${corps}`],
  ['UTF16LE BOM', le(corps), corps],
  ['UTF16BE BOM', be(corps), corps],
  ['UTF16LE second BOM', le(`\uFEFF${corps}`), `\uFEFF${corps}`],
  ['UTF16BE second BOM', be(`\uFEFF${corps}`), `\uFEFF${corps}`],
  ['UTF16LE octet impair', Buffer.from([0xff, 0xfe, 0x61, 0, 0xff]), 'a'],
  ['UTF16BE octet impair', Buffer.from([0xfe, 0xff, 0, 0x61, 0xff]), 'a'],
  ['UTF16LE surrogates isolés', Buffer.from([0xff, 0xfe, 0, 0xd8, 0x61, 0, 0, 0xdc]), '\uFFFDa\uFFFD'],
  ['UTF16BE surrogates isolés', Buffer.from([0xfe, 0xff, 0xd8, 0, 0, 0x61, 0xdc, 0]), '\uFFFDa\uFFFD'],
]) {
  test(`readFile disque par défaut : ${nom}`, () => {
    const racine = mkdtempSync(path.join(tmpdir(), 'plateforme-win32-decodage-'))
    try {
      const fichier = path.join(racine, 'fixture.ts')
      writeFileSync(fichier, octets)
      assert.equal(fsSousWin32().readFile(path.relative(process.cwd(), fichier)), attendu)
    } finally {
      rmSync(racine, { recursive: true, force: true })
    }
  })
}

test('realpath : retour disque Windows, relatif inchangé', () => {
  for (const [lue, attendu] of [['/cible/x', lecteur + '\\cible\\x'], ['relatif/x', 'relatif/x']]) {
    assert.equal(fsSousWin32({ realpath: () => lue }).realpath(windows), attendu)
  }
})

test('une écriture ou une suppression est une erreur du serveur', () => {
  const adapte = fsSousWin32()
  assert.equal(adapte.writeFile, serverFS.error)
  assert.equal(adapte.removeFile, serverFS.error)
})

test('les séparateurs Windows sont convertis pour le disque', () => {
  for (const [entree, attendu] of [[lecteur + posix, posix], [windows, posix], ['src\\é.ts', 'src/é.ts'], [posix, posix]]) {
    const appels = []
    const adapte = fsSousWin32({ readFile: (nom) => { appels.push(nom); return '' } })
    assert.equal(adapte.readFile(entree), '')
    assert.deepEqual(appels, [attendu])
  }
})
