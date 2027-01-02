// `construireUnePage` (construire-une-page.mjs) : un module que la page et la façade tirent toutes deux n'existe qu'une
// fois dans la page construite, son état de module compris ; seul le module d'entrée de la page en est le point
// d'entrée (`import.meta.main`) ; la page est un document complet, en mode standard et en UTF-8. #5547 ;
// MyEdO/game#6695, MyEdO/game#5742
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { CORPS, MARQUE, sansAidesDAtelier, sortir, sortirLeCorps } from './complements.mjs'
import { maisonsServies } from './maisons-servies.mjs'
import { construireUnePage, construireUnePlanche, deposerLesRessourcesDImmersion } from './construire-une-page.mjs'
import { clotureDImports } from '../guards/lib/importGraph.mjs'
import { cheminDuDepot, fichiersAdresses } from '../source/adresses.mjs'
import { auChemin } from '../../src/lib/objet.mjs'

/** Les pas du `chemin` qu'`adressesDuDepot` rend (`a.b[0].c`). */
const pasDuChemin = (chemin) => chemin.split(/\.|\[(\d+)\]/).filter(Boolean)

test('la page et la façade lisent le même état d’un module qu’elles tirent toutes deux', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'construire-une-page-'))
  try {
    writeFileSync(join(racine, 'commun.ts'), 'let n = 0;\nexport const compter = (): number => ++n;\n')
    writeFileSync(join(racine, 'facade.ts'), "export { compter as compterParLaFacade } from './commun';\n")
    writeFileSync(join(racine, 'page.ts'), "import { compter } from './commun';\nimport { compterParLaFacade } from './facade';\nexport const compte = (): number[] => [compter(), compterParLaFacade()];\n")
    const sortie = join(racine, 'dist')
    await construireUnePage({ racine, sortie, facade: 'facade.ts', entree: 'page.ts', titre: 'A & <B>', theme: 'campagne' })
    const html = readFileSync(join(sortie, 'index.html'), 'utf8')
    assert.ok(html.includes('<title>A &amp; &lt;B&gt;</title>'))
    assert.match(html, /^<!doctype html><html lang="fr"><head><meta charset="utf-8">/)
    assert.deepEqual([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), ['kit.css', 'pions.css', 'noyau.js'])
    const styles = readFileSync(join(sortie, 'pions.css'), 'utf8')
    assert.match(styles, /\.page-de-campagne/)
    assert.doesNotMatch(styles, /\.interlude \.ecran-plein\.lieu/, 'l’ancien kit reste aux pages qui sont à lui')
    const { compte } = await import(pathToFileURL(join(sortie, 'jeu.js')).href)
    assert.deepEqual(compte(), [1, 2])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('une page construite ne porte aucune aide d’atelier des schémas, et garde le reste du module', () => {
  const { transform } = sansAidesDAtelier()
  const source = `export const m = { a: { label: 'A', hint: 'l’aide, \\'dite\\'' }, b: { hint: "seule", label: 'B' }, c: { hint: z.string() } };`
  assert.equal(transform(source, '/x/src/data/schemas/defs/m.ts').code, `export const m = { a: { label: 'A',  }, b: {  label: 'B' }, c: { hint: z.string() } };`)
  assert.equal(transform(source, '/x/src/hote/m.ts'), undefined)
})

test('seul le module d’entrée de la page démarre, pas la page d’un autre projet qu’il tire', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'construire-une-page-'))
  try {
    writeFileSync(join(racine, 'autre.ts'), "export const demarres: string[] = [];\nif (import.meta.main) demarres.push('autre');\n")
    writeFileSync(join(racine, 'page.ts'), "import { demarres } from './autre';\nif (import.meta.main) demarres.push('page');\nexport { demarres };\n")
    writeFileSync(join(racine, 'index.html'), '<script type="module" src="jeu.js"></script>\n')
    writeFileSync(join(racine, 'page.css'), '')
    const sortie = join(racine, 'dist')
    await construireUnePlanche({ racine, sortie, entree: 'page.ts', feuilles: ['page.css'] })
    const { demarres } = await import(pathToFileURL(join(sortie, 'jeu.js')).href)
    assert.deepEqual(demarres, ['page'])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('la page sert la prose adressée de la donnée qu’elle tire, chaque adresse matérialisée en `desc`', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'construire-une-page-'))
  try {
    const [{ fichier, adresses }] = fichiersAdresses(['src/data']).sort((a, b) => statSync(cheminDuDepot(a.fichier)).size - statSync(cheminDuDepot(b.fichier)).size)
    writeFileSync(join(racine, 'page.ts'), `export { default as donnee } from ${JSON.stringify(cheminDuDepot(fichier))};\n`)
    writeFileSync(join(racine, 'facade.ts'), 'export const facade = true;\n')
    const sortie = join(racine, 'dist')
    await construireUnePage({ racine, sortie, facade: 'facade.ts', entree: 'page.ts', titre: 'Prose', theme: 'compendium' })
    const { donnee } = await import(pathToFileURL(join(sortie, 'jeu.js')).href)
    const sansProse = adresses.filter(({ chemin }) => typeof auChemin(donnee, [...pasDuChemin(chemin), 'desc']) !== 'string').map(({ id }) => id)
    assert.deepEqual(sansProse, [], `${fichier} : prose adressée absente de la page`)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('les longs textes et les dessins de la donnée sortent du paquet, et se lisent à leur place (#7810)', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'construire-une-page-'))
  try {
    const source = cheminDuDepot('src/data/garde-robe.json')
    writeFileSync(join(racine, 'page.ts'), `export { default as donnee } from ${JSON.stringify(source)};\n`)
    writeFileSync(join(racine, 'facade.ts'), 'export const facade = true;\n')
    const sortie = join(racine, 'dist')
    await construireUnePage({ racine, sortie, facade: 'facade.ts', entree: 'page.ts', titre: 'Dessins', theme: 'compendium' })
    const attendue = JSON.parse(readFileSync(source, 'utf8'))
    const dessins = attendue.flatMap((e) => (e.svg ? [e.svg] : []))
    assert.ok(dessins.length > 50)
    const paquet = ['noyau.js', 'jeu.js'].map((f) => readFileSync(join(sortie, f), 'utf8')).join('')
    assert.deepEqual(dessins.filter((svg) => svg.length > 160 && paquet.includes(JSON.stringify(svg).slice(1, 80))), [])
    const { donnee } = await import(pathToFileURL(join(sortie, 'jeu.js')).href)
    assert.deepEqual(Object.keys(donnee[0]), Object.keys(attendue[0]))
    assert.deepEqual(donnee, attendue)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

for (const [quoi, donnee, sorti] of [['les solides d’un décor', 'src/data/props.json', 'center'], ['les longs textes du livre d’un projet', 'projets/malepierre/composition.json', 'Il a marchandé son âme']]) test(`${quoi} sortent du paquet, et se lisent à leur place (#7810)`, async () => {
  const racine = mkdtempSync(join(tmpdir(), 'construire-une-page-'))
  try {
    const source = cheminDuDepot(donnee)
    writeFileSync(join(racine, 'page.ts'), `export { default as donnee } from ${JSON.stringify(source)};\n`)
    writeFileSync(join(racine, 'facade.ts'), 'export const facade = true;\n')
    const sortie = join(racine, 'dist')
    await construireUnePage({ racine, sortie, facade: 'facade.ts', entree: 'page.ts', titre: 'Décors', theme: 'compendium' })
    assert.ok(!readFileSync(join(sortie, 'noyau.js'), 'utf8').concat(readFileSync(join(sortie, 'jeu.js'), 'utf8')).includes(sorti))
    const page = await import(pathToFileURL(join(sortie, 'jeu.js')).href)
    assert.deepEqual(page.donnee, JSON.parse(readFileSync(source, 'utf8')))
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('une entrée à variantes sort ses longs textes, ceux de ses variantes et ses dessins ; un champ que la variante retire reste nul (#7810)', () => {
  const dessin = '<svg>'.padEnd(200, 'x')
  const phrase = 'mot '.repeat(40)
  const donnee = [{ id: 'baliste', desc: phrase, vues: { S: dessin }, variants: [{ when: { coeur: '5e' }, desc: phrase.toUpperCase(), note: null }] }]
  assert.deepEqual(sortir(donnee), [phrase, dessin, phrase.toUpperCase()])
  assert.deepEqual(donnee, [{ id: 'baliste', desc: MARQUE, vues: { S: MARQUE }, variants: [{ when: { coeur: '5e' }, desc: MARQUE, note: null }] }])
})

test('le volume d’un décor et les listes de noms d’une race sortent, si courts soient-ils (#7810)', () => {
  assert.deepEqual(sortir([{ id: 'banc', volume: { primitives: [{ kind: 'box' }], capIdentite: 'S' } }, { id: 'humain', lastNames: ['Voss'] }]),
    [[{ kind: 'box' }], ['Voss']])
})

test('une lame de la garde-robe garde son dessin, une hache sort le sien (#6442)', () => {
  const svg = '<svg>'.padEnd(200, 'x')
  const donnee = [{ id: 'epee', port: 'lame', svg }, { id: 'hache', port: 'haste', svg }]
  assert.deepEqual(sortir(donnee), [svg])
  assert.deepEqual(donnee.map((o) => o.svg), [svg, MARQUE])
})

test('le corps d’un paquet de campagne sort dans l’ordre de ses clés, son identité reste (#5004)', () => {
  const paquet = { narratif: { objectifs: ['but'] }, id: 'arene', scenes: ['cour'], label: 'L’Arène', worldMap: { places: ['bourg'] } }
  assert.deepEqual(sortirLeCorps(paquet, CORPS[0].cles), [{ objectifs: ['but'] }, ['cour'], { places: ['bourg'] }])
  assert.deepEqual(paquet, { narratif: MARQUE, id: 'arene', scenes: MARQUE, label: 'L’Arène', worldMap: MARQUE })
})

test('les secteurs d’une ville sortent du paquet, et se lisent à leur place (#8044)', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'construire-une-page-'))
  try {
    const source = cheminDuDepot('src/scenes/villes/batiments-du-reikland.json')
    writeFileSync(join(racine, 'page.ts'), `export { default as ville } from ${JSON.stringify(source)};\n`)
    writeFileSync(join(racine, 'facade.ts'), 'export const facade = true;\n')
    const sortie = join(racine, 'dist')
    await construireUnePage({ racine, sortie, facade: 'facade.ts', entree: 'page.ts', titre: 'Ville', theme: 'campagne' })
    assert.ok(!readFileSync(join(sortie, 'noyau.js'), 'utf8').concat(readFileSync(join(sortie, 'jeu.js'), 'utf8')).includes('emprises'))
    const { ville } = await import(pathToFileURL(join(sortie, 'jeu.js')).href)
    assert.deepEqual(ville, JSON.parse(readFileSync(source, 'utf8')))
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('une page dont l’entrée attend un paquet trop lourd ne se construit pas (#7810)', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'construire-une-page-'))
  try {
    writeFileSync(join(racine, 'lourd.ts'), `export const lourd = ${JSON.stringify(randomBytes(5_000_000).toString('base64'))};\n`)
    writeFileSync(join(racine, 'page.ts'), "export { lourd } from './lourd';\n")
    writeFileSync(join(racine, 'index.html'), '')
    writeFileSync(join(racine, 'page.css'), '')
    const page = { racine, sortie: join(racine, 'dist'), entree: 'page.ts', feuilles: ['page.css'] }
    await assert.rejects(construireUnePlanche(page), /octets sous gzip à télécharger avant le premier écran/)
    writeFileSync(join(racine, 'page.ts'), "export const ouvrir = () => import('./lourd');\n")
    await construireUnePlanche(page)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('toute page qui porte l’écran de combat porte les feuilles du menu qu’il ouvre', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'construire-une-page-'))
  try {
    for (const f of ['page.ts', 'facade.ts']) writeFileSync(join(racine, f), 'export const rien = true;\n')
    for (const theme of ['campagne', 'compendium', 'atelier', 'edition', 'aventure']) {
      const sortie = join(racine, theme)
      await construireUnePage({ racine, sortie, facade: 'facade.ts', entree: 'page.ts', titre: theme, theme })
      const styles = readFileSync(join(sortie, 'pions.css'), 'utf8')
      const portees = ['pions/pions.css', 'kit/pauseDeScene.css', 'kit/accueilDeScene.css'].filter((f) => styles.includes(readFileSync(cheminDuDepot(`hotes/${f}`), 'utf8').trim()))
      assert.equal(portees.length, 3, `${theme} : ${portees.join(', ')}`)
    }
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('le projet choisit un thème du kit sans fournir de chemin de feuille', async () => {
  for (const theme of ['../page.css', 'constructor', '__proto__']) {
    await assert.rejects(construireUnePage({ theme }), /Thème de page inconnu/)
  }
})

test('une feuille de l’ancien kit se refuse à une page neuve du dépôt, par son thème ou nommée dans une planche', async () => {
  const sortie = join(tmpdir(), 'construire-une-page-refusee')
  for (const theme of ['edition', 'aventure']) {
    for (const [racine, entree] of [['projets/malepierre', 'page.ts'], ['scripts/recette', 'etats-de-malepierre.ts']])
      await assert.rejects(construireUnePage({ racine: cheminDuDepot(racine), sortie, entree, titre: theme, theme }), /ancien kit/)
  }
  await assert.rejects(construireUnePlanche({ racine: cheminDuDepot('hotes/pions/galerie'), sortie, entree: '../galerie.ts', feuilles: ['../../ancien/ronds.css'] }), /ancien kit/)
})

test('une feuille aux accolades mal fermées se refuse, celles d’un commentaire n’y comptent pas', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'accolades-'))
  try {
    writeFileSync(join(racine, 'page.ts'), 'export const page = true')
    writeFileSync(join(racine, 'index.html'), '<p></p>')
    const page = { racine, sortie: join(racine, 'dist'), entree: 'page.ts', feuilles: ['page.css'] }
    writeFileSync(join(racine, 'page.css'), 'body { color: red;\n.a { color: blue; }')
    await assert.rejects(construireUnePlanche(page), /Accolades mal fermées/)
    writeFileSync(join(racine, 'page.css'), '/* { */ body { color: red; }')
    await construireUnePlanche(page)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('un module de la page ne peut pas réintroduire de feuille ou de document par Vite', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'habillage-'))
  try {
    writeFileSync(join(racine, 'facade.ts'), 'export const n = 1')
    writeFileSync(join(racine, 'page.ts'), "import './commun'")
    writeFileSync(join(racine, 'local.css'), 'body { color: red }')
    writeFileSync(join(racine, 'local.html'), '<article></article>')
    for (const fichier of ['local.css', 'local.html?raw']) {
      writeFileSync(join(racine, 'commun.ts'), `import './${fichier}'`)
      await assert.rejects(construireUnePage({
        racine, sortie: join(racine, 'dist'), facade: 'facade.ts', entree: 'page.ts', titre: 'Test', theme: 'compendium',
      }), /Habillage réservé au kit/)
    }
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('le thème de l’Atelier porte l’encadré du PNJ et le papier', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'atelier-'))
  try {
    writeFileSync(join(racine, 'page.ts'), 'export const page = true')
    writeFileSync(join(racine, 'facade.ts'), 'export const facade = true')
    const sortie = join(racine, 'dist')
    await construireUnePage({ racine, sortie, facade: 'facade.ts', entree: 'page.ts', titre: 'Atelier', theme: 'atelier' })
    const css = readFileSync(join(sortie, 'pions.css'), 'utf8')
    assert.match(css, /@page paysage/)
    assert.match(css, /\[data-primitive=.?encadreImprime.?\]/)
    assert.match(css, /\[data-theme-du-kit="clair"\]/)
    assert.ok(readFileSync(join(sortie, 'polices/alegreya-sc-latin-700-normal.woff2')).length)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

/** Une ville temporaire d'un seul habitant, dont l'index déclare `modele` et la provenance épingle `odo.glb`, absent. */
function villeDUnHabitant(modele) {
  const racine = mkdtempSync(join(tmpdir(), 'habitants-'))
  const habitants = join(racine, 'releve/habitants')
  mkdirSync(habitants, { recursive: true })
  writeFileSync(join(racine, 'releve/habitants.json'), JSON.stringify([{ id: 'odo', modele: 'odo' }]))
  writeFileSync(join(habitants, 'index.json'), JSON.stringify({ modeles: [{ id: 'odo', fichier: 'odo.glb', ...modele }] }))
  writeFileSync(join(habitants, 'provenance.json'), JSON.stringify({ 'odo.glb': { sha256: '0'.repeat(64) } }))
  return racine
}

test('la construction normale sert les habitants : un modèle absent de l’arbre se demande à sa Release', async (t) => {
  const source = villeDUnHabitant({ redistribution: true })
  const demandes = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    demandes.push(String(url))
    return new Response(null, { status: 404 })
  })
  try {
    await assert.rejects(deposerLesRessourcesDImmersion(join(source, 'dist'), [{ source, base: 'ville' }]), /odo\.glb .*absent de la Release modeles-3d-0/)
    assert.equal(demandes.length, 1)
    assert.match(demandes[0], /\/modeles-3d-0\/0{64}\.glb$/)
  } finally {
    rmSync(source, { recursive: true, force: true })
  }
})

test('un habitant dont l’index ne porte pas `redistribution: true` fait échouer la construction', async () => {
  for (const modele of [{}, { redistribution: false }, { redistribution: 'true' }]) {
    const source = villeDUnHabitant(modele)
    try {
      await assert.rejects(deposerLesRessourcesDImmersion(join(source, 'dist'), [{ source, base: 'ville' }]), /Modèle d’habitant sans droit de redistribution : odo/)
    } finally {
      rmSync(source, { recursive: true, force: true })
    }
  }
})

test('le fil de fond du bâti se charge sans aucune donnée de règles : chaque fil la garderait en mémoire (#7374)', () => {
  const modules = [...clotureDImports(['hotes/immersion/filDuBati.ts'], { racine: fileURLToPath(new URL('../..', import.meta.url)), typesEffaces: true })]
  assert.ok(modules.includes('src/noyau/monde/bati/maison.ts'))
  assert.deepEqual(modules.filter((m) => (m.startsWith('src/data/') && m.endsWith('.json')) || m === 'src/data/catalogueDuProcessus.ts' || m === 'src/data/index.ts'), [])
})

function importsHorsImmersion(fil) {
  const modules = [...clotureDImports([fil], { racine: fileURLToPath(new URL('../..', import.meta.url)), typesEffaces: true })]
  return modules.filter((m) => !m.startsWith('hotes/immersion/'))
}

test('le fil des dessins servis ne charge du noyau que leur lecture et leurs normales (#7374)', () => {
  assert.deepEqual(importsHorsImmersion('hotes/immersion/filDesDessins.ts'), ['src/noyau/monde/bati/dessinsServis.ts', 'hotes/kit/filDeTravail.ts', 'src/noyau/monde/bati/normalesDuLot.ts'])
})

test('le fil du sol ne charge hors de l’immersion que la géométrie du contour (#7374)', () => {
  assert.deepEqual(importsHorsImmersion('hotes/immersion/filDuSol.ts'), ['hotes/kit/filDeTravail.ts', 'src/geometry/contour.ts'])
})

test('les maisons d’un projet se dessinent à la construction, et un projet sans maison n’en porte aucune', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'maisons-servies-')), deposes = []
  const servir = (scenes) => {
    writeFileSync(join(racine, 'essai-projet.json'), JSON.stringify({ scenes }))
    return maisonsServies(racine).transform.call({ emitFile: (f) => { deposes.push(f); return 'ref' } }, '', '/hotes/pions/maisonsServies.json')
  }
  try {
    assert.equal(await servir([{ id: 'nue' }]), undefined)
    assert.deepEqual(deposes, [])
    const { scenes } = JSON.parse(readFileSync('projets/malepierre/malepierre-projet.json', 'utf8'))
    const rue = scenes.find((s) => s.emprises?.length)
    const { code } = await servir([rue])
    assert.match(code, /ROLLUP_FILE_URL_ref/)
    const [maisons] = JSON.parse(deposes[0].source)
    assert.ok(Object.keys(maisons).length > 0 && Object.keys(maisons).length <= rue.emprises.length)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})
