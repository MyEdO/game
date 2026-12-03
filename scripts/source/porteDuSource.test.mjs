// La porte du Source (#5573) sous armement : ses sept lecteurs lisent la zone, une lecture directe de la passerelle
// est refusée, et le mémo de la passerelle ne rend pas sans passe un chapitre que la porte a lu. Chaque cas se joue
// dans un enfant armé (`ARMEMENT_DU_SOURCE`, collant au processus qui l'a vu).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { ARMEMENT_DU_SOURCE } from '../guards/lib/serrureDesProjets.mjs'

const DEPOT = fileURLToPath(new URL('../../', import.meta.url))
const url = (rel) => JSON.stringify(new URL(rel, import.meta.url).href)
const PSYCHOLOGIE = fileURLToPath(new URL('../../src/data/psychology.json', import.meta.url))

/** Joue `corps` (module ESM) dans un enfant, armé ou non, cwd au dépôt ; rend sa sortie JSON. */
function enfant(corps, arme) {
  const { [ARMEMENT_DU_SOURCE]: _, ...env } = process.env
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', corps], {
    cwd: DEPOT, encoding: 'utf8', env: arme ? { ...env, [ARMEMENT_DU_SOURCE]: '1' } : env,
  })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}
const armé = (corps) => enfant(corps, true)

const PORTE = `const porte = await import(${url('./porteDuSource.mjs')})`
const LECTEUR = `const lecteur = await import(${url('./lecteur-fs.mjs')})`
/** Le refus de `appel`, ou `null` s'il lit. */
const REFUS = `const refus = (appel) => { try { appel(); return null } catch (e) { return String(e.message) } }`
const ADRESSE = `const { readFileSync } = await import('node:fs')
  const { book, ch } = JSON.parse(readFileSync(${JSON.stringify(PSYCHOLOGIE)}, 'utf8')).find((e) => e.descRef).descRef`

test('violationsDuCorpus lit chaque chapitre sous armement et attache son identité à chaque violation', () => {
  const vu = armé(`${PORTE}
    const violations = porte.violationsDuCorpus(({ texte, parse }) => (typeof texte === 'string' && parse ? ['vu'] : ['illisible']))
    console.log(JSON.stringify({ illisibles: violations.filter((v) => v.violation !== 'vu').length, livres: violations.some((v) => typeof v.livre === 'string' && typeof v.chapitre === 'string') }))`)
  assert.deepEqual(vu, { illisibles: 0, livres: true })
})

test('violationsDesDossiers passe à l’invariant chaque dossier FR, registre et hors registre, relatif au dépôt, avec le texte de ses .md', () => {
  const vu = armé(`${PORTE}
    const { BOOKS } = await import(${url('../raw/_lib.mjs')})
    const enregistres = BOOKS.map(([, dir]) => dir.split(String.fromCharCode(92)).join('/'))
    const recus = porte.violationsDesDossiers((dossier, fichiers) => [{ dossier, fichiers: fichiers.map((f) => f.fichier), textes: fichiers.every((f) => typeof f.texte === 'string') }])
    const dossiers = recus.map((v) => v.dossier)
    const horsRegistre = dossiers.filter((d) => !enregistres.includes(d))
    const corpus = porte.violationsDuCorpus(() => ['vu']).filter((v) => 'dossier' in v)
    console.log(JSON.stringify({
      attache: recus.every((v) => v.dossier === v.violation.dossier),
      relatifs: dossiers.every((d) => d.startsWith('Source/')),
      ordonnes: dossiers.join('|') === [...new Set(dossiers)].sort().join('|'),
      md: recus.every((v) => v.violation.fichiers.length > 0 && v.violation.fichiers.every((f) => f.endsWith('.md')) && v.violation.textes),
      registre: enregistres.every((d) => dossiers.includes(d)),
      horsRegistre: horsRegistre.length > 0,
      corpus: [...new Set(corpus.map((v) => v.dossier))].join('|') === horsRegistre.join('|'),
    }))`)
  assert.deepEqual(vu, { attache: true, relatifs: true, ordonnes: true, md: true, registre: true, horsRegistre: true, corpus: true })
})

test('violationsDesAdresses résout chaque adresse du dépôt sous armement', () => {
  const vu = armé(`${PORTE}
    console.log(JSON.stringify(porte.violationsDesAdresses(({ prose, erreur }) => (erreur ? [erreur] : prose.etat === 'resolue' ? [] : [prose.etat]))))`)
  assert.deepEqual(vu, [])
})

test('materialiserLeDocument matérialise un document de prose sous armement, et refuse un texte qui n’est pas le sien', () => {
  const vu = armé(`${PORTE}
    const { readFileSync } = await import('node:fs')
    ${REFUS}
    const chemin = ${JSON.stringify(PSYCHOLOGIE)}
    console.log(JSON.stringify({ materialises: porte.materialiserLeDocument(chemin, { attendu: readFileSync(chemin, 'utf8') }).materialises > 0,
      autre: refus(() => porte.materialiserLeDocument(chemin, { attendu: '[]' })) }))`)
  assert.equal(vu.materialises, true)
  assert.match(vu.autre, /n'est pas celui du disque/)
})

test('violationsDesLivres passe à l’invariant les chapitres d’un livre cité et ses citations, et attache le livre', () => {
  const vu = armé(`${PORTE}
    ${ADRESSE}
    ${REFUS}
    const juge = (chapitres, cites) => [chapitres.length > 0 && chapitres.every((c) => typeof c.texte === 'string' && c.parse && c.fichier.endsWith('.md')) ? cites.map((c) => c.marque) : 'illisible']
    console.log(JSON.stringify({ cite: porte.violationsDesLivres(juge, { cites: [{ book, marque: 'a' }, { book, marque: 'b' }] }),
      inconnu: refus(() => porte.violationsDesLivres(juge, { cites: [{ book: 'livre-absent' }] })), book }))`)
  assert.deepEqual(vu.cite, [{ livre: vu.book, violation: ['a', 'b'] }])
  assert.match(vu.inconnu, /livre « livre-absent » cité, mais pas extrait/)
})

test('violationsDesLivres passe à l’invariant le lecteur en mémoire de son livre, qui résout un ch comme le disque', () => {
  const vu = armé(`${PORTE}
    ${ADRESSE}
    const juge = (chapitres, _cites, lecteur) => {
      const chs = lecteur.chapitres(book)
      return [{
        ordre: chs.length === chapitres.length && chs.every((ch, i) => lecteur.lire(book, ch) === chapitres[i].parse),
        graphie: lecteur.lire(book, String(Number(ch))) !== null && lecteur.lire(book, String(Number(ch))) === lecteur.lire(book, ch),
        autre: lecteur.lire('livre-absent', ch) === null && lecteur.chapitres('livre-absent').length === 0,
      }]
    }
    console.log(JSON.stringify(porte.violationsDesLivres(juge, { cites: [{ book }] }).map((v) => v.violation)))`)
  assert.deepEqual(vu, [{ ordre: true, graphie: true, autre: true }])
})

test('violationsDesLivres passe au lecteur le texte de chaque .md du livre, sommaire compris, celui des chapitres inchangé', () => {
  const vu = armé(`${PORTE}
    ${ADRESSE}
    const juge = (chapitres, _cites, lecteur) => {
      const textes = lecteur.textes(book)
      const parFichier = new Map(textes.map((t) => [t.fichier, t.texte]))
      return [{
        horsChapitre: textes.map((t) => t.fichier).filter((f) => !chapitres.some((c) => c.fichier === f)),
        memesTextes: chapitres.every((c) => parFichier.get(c.fichier) === c.texte),
        ordre: textes.map((t) => t.fichier).join('|') === textes.map((t) => t.fichier).sort().join('|'),
        autre: lecteur.textes('livre-absent').length === 0,
      }]
    }
    console.log(JSON.stringify(porte.violationsDesLivres(juge, { cites: [{ book }] }).map((v) => v.violation)))`)
  assert.deepEqual(vu, [{ horsChapitre: ['00 - Index.md'], memesTextes: true, ordre: true, autre: true }])
})

for (const arme of [false, true]) {
  test(`violationsDesLivres lève sur un domaine vide, ${arme ? 'armé' : 'désarmé'} : des \`cites\` qui ne désignent aucun livre`, () => {
    const vu = enfant(`${PORTE}
      ${REFUS}
      console.log(JSON.stringify(refus(() => porte.violationsDesLivres(() => [], { cites: [] }))))`, arme)
    assert.equal(vu, 'violationsDesLivres : domaine vide — aucun livre jugé (livres cités par `cites`)')
  })

  test(`violationsDuLecteur lève sur un domaine vide, ${arme ? 'armé' : 'désarmé'} : des \`cites\` qui ne désignent aucun livre`, () => {
    const vu = enfant(`${PORTE}
      ${REFUS}
      console.log(JSON.stringify(refus(() => porte.violationsDuLecteur(() => [], { cites: [] }))))`, arme)
    assert.equal(vu, 'violationsDuLecteur : domaine vide — aucun livre jugé (livres cités par `cites`)')
  })
}

/** Deux livres extraits : celui d'une adresse de prose, et un autre. */
const DEUX_LIVRES = `${ADRESSE}
  const { REGISTRE_LIVRES, estLivreExtrait } = await import(${url('../raw/_lib.mjs')})
  const autre = REGISTRE_LIVRES.filter(estLivreExtrait).map(({ id }) => id).find((id) => id !== book)`

test('violationsDuLecteur juge UNE fois l’invariant au lecteur de plusieurs livres, chacun lu comme au lecteur d’un livre, tout autre absent', () => {
  const vu = armé(`${PORTE}
    ${DEUX_LIVRES}
    ${REFUS}
    let appels = 0
    const juge = (lecteur) => {
      appels += 1
      const lu = (b) => lecteur.chapitres(b).length > 0 && lecteur.lire(b, lecteur.chapitres(b)[0]) !== null && lecteur.textes(b).length > 0
      return [{ deux: lu(book) && lu(autre), memeLivre: lecteur.lire(book, ch) !== null,
        hors: lecteur.lire('livre-absent', ch) === null && lecteur.chapitres('livre-absent').length === 0 && lecteur.textes('livre-absent').length === 0 }]
    }
    const tous = porte.violationsDuLecteur((lecteur) => (lecteur.chapitres(autre).length > 0 && lecteur.chapitres(book).length > 0 ? [] : ['illisible']))
    console.log(JSON.stringify({ violations: porte.violationsDuLecteur(juge, { cites: [{ book }, { book: autre }] }), appels, tous,
      restreint: porte.violationsDuLecteur((lecteur) => (lecteur.chapitres(autre).length === 0 ? [] : ['hors domaine lu']), { cites: [{ book }] }),
      inconnu: refus(() => porte.violationsDuLecteur(juge, { cites: [{ book }, { book: 'livre-absent' }] })) }))`)
  assert.deepEqual(vu.violations, [{ deux: true, memeLivre: true, hors: true }])
  assert.equal(vu.appels, 1)
  assert.deepEqual([vu.tous, vu.restreint], [[], []])
  assert.match(vu.inconnu, /^violationsDuLecteur : livre « livre-absent » cité, mais pas extrait \(books\.json\)$/)
})

test('un lecteur de la porte lu APRÈS le retour de son invariant lève, qu’il ait rendu ou levé', () => {
  const vu = armé(`${PORTE}
    ${DEUX_LIVRES}
    ${REFUS}
    const fuites = []
    const fuir = (lecteur) => { fuites.push(lecteur); return [] }
    porte.violationsDesLivres((_c, _d, lecteur) => fuir(lecteur), { cites: [{ book }] })
    porte.violationsDuLecteur(fuir, { cites: [{ book }, { book: autre }] })
    refus(() => porte.violationsDuLecteur((lecteur) => { fuites.push(lecteur); throw new Error('invariant levé') }, { cites: [{ book }] }))
    console.log(JSON.stringify(fuites.map((lecteur) => ({
      lire: refus(() => lecteur.lire(book, ch)), chapitres: refus(() => lecteur.chapitres(book)), textes: refus(() => lecteur.textes(book)) }))))`)
  assert.equal(vu.length, 3)
  for (const fuite of vu) {
    for (const [nom, refus] of Object.entries(fuite)) assert.match(String(refus), new RegExp(`lecteur lu après le retour de son invariant \\(${nom}\\)`), nom)
  }
})

test('violationsDesLivres sans citation juge chaque livre extrait de books.json', () => {
  const vu = armé(`${PORTE}
    const { REGISTRE_LIVRES, estLivreExtrait } = await import(${url('../raw/_lib.mjs')})
    const livres = porte.violationsDesLivres((chapitres, cites) => (cites.length === 0 ? [chapitres.length] : [])).map((v) => v.livre)
    console.log(JSON.stringify({ livres, extraits: REGISTRE_LIVRES.filter(estLivreExtrait).map(({ id }) => id) }))`)
  assert.deepEqual(vu.livres, vu.extraits)
})

test('violationsDesAdresses passe à l’invariant la graphie du ch et le fichier de chapitre résolu', () => {
  const vu = armé(`${PORTE}
    const formes = porte.violationsDesAdresses(({ adresse, resolu }) => [
      resolu.ch !== String(adresse.ref.ch) || !(resolu.fichier === null || resolu.fichier.endsWith('.md')) ? 'mal-formee' : resolu.fichier ? 'fichier' : 'aucun'])
    console.log(JSON.stringify([...new Set(formes.map((v) => v.violation))]))`)
  assert.ok(!vu.includes('mal-formee'), JSON.stringify(vu))
  assert.ok(vu.includes('fichier'), JSON.stringify(vu))
})

test('materialiserLeDocument n’ouvre le Source qu’aux documents livrés du dépôt : un homonyme hors du dépôt lit sans passe', () => {
  const vu = armé(`${PORTE}
    const { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const { tmpdir } = await import('node:os')
    ${REFUS}
    const racine = mkdtempSync(join(tmpdir(), 'porte-5573-'))
    try {
      for (const d of ['src/data', 'projets/x']) mkdirSync(join(racine, d), { recursive: true })
      cpSync(${JSON.stringify(PSYCHOLOGIE)}, join(racine, 'src/data/psychology.json'))
      cpSync(${JSON.stringify(PSYCHOLOGIE)}, join(racine, 'projets/x/x-projet.json'))
      writeFileSync(join(racine, 'export.json'), JSON.stringify({ id: 'sans-adresse' }))
      console.log(JSON.stringify({ donnee: refus(() => porte.materialiserLeDocument(join(racine, 'src/data/psychology.json'))),
        projet: refus(() => porte.materialiserLeDocument(join(racine, 'projets/x/x-projet.json'))),
        export: porte.materialiserLeDocument(join(racine, 'export.json')).racine }))
    } finally { rmSync(racine, { recursive: true, force: true }) }`)
  assert.match(vu.donnee, /couvre Source\/ sans passe/)
  assert.match(vu.projet, /couvre Source\/ sans passe/)
  assert.deepEqual(vu.export, { id: 'sans-adresse' })
})

test('violationDuDocument rend null pour un document qui se résout, et le code et le nœud de celui qui ne se résout pas', () => {
  const vu = armé(`${PORTE}
    const { readFileSync } = await import('node:fs')
    const entree = JSON.parse(readFileSync(${JSON.stringify(PSYCHOLOGIE)}, 'utf8')).find((e) => e.descRef)
    const egaree = { ...entree, descRef: { ...entree.descRef, parts: entree.descRef.parts.map((p) => ({ ...p, sec: 'section-absente' })) } }
    const cible = ${JSON.stringify(PSYCHOLOGIE)}
    console.log(JSON.stringify({ resolu: porte.violationDuDocument({ entree }, cible), egare: porte.violationDuDocument({ entree: egaree }, cible) }))`)
  assert.deepEqual(vu, { resolu: null, egare: 'section-inconnue : entree' })
})

test('lireChapitre sans passe est refusé sous armement', () => {
  const vu = armé(`${LECTEUR}
    ${ADRESSE}
    ${REFUS}
    console.log(JSON.stringify(refus(() => lecteur.lireChapitre(book, ch))))`)
  assert.match(vu, /lireChapitre : .* couvre Source\/ sans passe/)
})

test('un chapitre lu par la porte ne se relit pas sans passe par le mémo de la passerelle', () => {
  const vu = armé(`${PORTE}
    ${LECTEUR}
    ${ADRESSE}
    ${REFUS}
    porte.materialiserLeDocument(${JSON.stringify(PSYCHOLOGIE)})
    console.log(JSON.stringify({ lire: refus(() => lecteur.lireChapitre(book, ch)), chemin: refus(() => lecteur.cheminChapitre(book, ch)) }))`)
  assert.match(vu.lire, /lireChapitre : .* couvre Source\/ sans passe/)
  assert.match(vu.chemin, /cheminChapitre : .* couvre Source\/ sans passe/)
})
