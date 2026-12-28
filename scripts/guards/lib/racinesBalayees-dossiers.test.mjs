// Les dossiers temporaires, le manifeste npm et le consommateur canonique.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { posix, join } from 'node:path'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { instanceDeDepot } from './depotGabarit.mjs'
import { balayagesNonResolus, perimetreDuDepot } from '../../test/perimetre.mjs'
import {
  lire,
  depotDe,
  sitesDesDeuxRegimes,
  racinesDe,
  evaluateurDe,
  surInstance,
  couvert,
  contratInvalideApresCacheChaud,
  CANON,
  depotDuConsommateur,
  retenuParChaqueTouche,
  couvertureTemporaire,
} from './racinesBalayeesDeBanc.mjs'

test('banc fs win32 : son contrat de namespace conserve les lectures dérivées', () => {
  const rel = 'scripts/docs/lib/plateforme-win32-fs.test.mjs'
  const texte = readFileSync(new URL('../../docs/lib/plateforme-win32-fs.test.mjs', import.meta.url), 'utf8')
  const modules = { [rel]: texte }
  const lecture = depotDe(modules).lecture(rel)
  assert.deepEqual(lecture.fonctions.racineDuBanc.contrat, { namespace: '/depot' })
  const sites = sitesDesDeuxRegimes(modules, rel).filter(([appel]) => appel === 'readFile')
  const couvert = (raison) => ({ chemin: '', sous: `couverture corpus entier : ${rel}#racineDuBanc:/depot — ${raison}` })
  const valeurs = sites.at(-1)?.[1]
  const attendues = [
    couvert('namespace externe recomposé'),
    couvert('descente dans namespace susceptible de lien'),
    { chemin: 'src/é.ts' },
  ]
  assert.equal(valeurs.length, attendues.length)
  assert.deepEqual(new Set(valeurs.map((v) => JSON.stringify(v))), new Set(attendues.map((v) => JSON.stringify(v))))
})

test('namespace borné : fragments recomposés, parent et sortie couvrent le corpus, cible readlink opaque', () => {
  const texte = "import {readdirSync} from 'node:fs';import {join,dirname} from 'node:path'\nexport function base() {return opaque()}\nexport const CONTRATS_DE_DERIVATION=[{fonction:base,namespace:'/proc'}]\nconst b=base()\nfor(const nom of readdirSync(b)) {readFileSync(join(b,nom,'stat'));readFileSync(nom)}\nreadFileSync(dirname(b))\nreadFileSync(join(b,'..','src'))\nreadFileSync(readlinkSync(join(b,'1/cwd')))"
  const rendu = racinesDe({ 'banc.mjs': texte }, 'banc.mjs')
  assert.deepEqual(rendu, [[{ hors: true }], [couvert('banc.mjs#base:/proc', 'descente par fragment de namespace susceptible de lien')], [{ non: 'fragment de répertoire sans sa base' }], [couvert('banc.mjs#base:/proc', 'parent du namespace externe')], [couvert('banc.mjs#base:/proc', 'sortie du namespace externe')], [{ non: 'appel readlinkSync' }]])
  for (const fichier of ['src/a.ts', 'scripts/x.mjs', 'Source/livre.md'])
    for (const indice of [3, 4]) assert.ok(fichier.startsWith(rendu[indice][0].chemin))
})

test('fragment direct de namespace : lecture descendante couvre le consommateur réel', async () => {
  const source = "import {join} from 'node:path';import {readdirSync,readFileSync} from 'node:fs';function base(){return opaque()};export const CONTRATS_DE_DERIVATION=[{fonction:base,namespace:'.git'}];const b=base();for(const nom of readdirSync(b)){readFileSync(join(b,nom))}"
  const racines = racinesDe({ 'scripts/banc.test.mjs': source }, 'scripts/banc.test.mjs')
  const { racine, sha } = instanceDeDepot({ fichiers: { 'scripts/banc.test.mjs': source, 'src/a.md': 'initial', '.gitignore': 'node_modules/' } })
  try {
    writeFileSync(posix.join(racine, 'src/a.md'), 'touché')
    assert.ok((await perimetreDuDepot(racine, { base: sha })).retenus.has('scripts/banc.test.mjs'))
    assert.deepEqual(racines[1], [couvert('scripts/banc.test.mjs#base:.git', 'descente par fragment de namespace susceptible de lien')])
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('composition : mkdtemp couvre son suffixe aléatoire, join et resolve diffèrent, extérieur ne masque pas inconnu', () => {
  const texte = "import {join,resolve} from 'node:path'\nimport {tmpdir} from 'node:os'\nimport {mkdtempSync} from 'node:fs'\nreadFileSync(mkdtempSync(join(process.cwd(),'fixture-')))\nreadFileSync(join('src','/data'))\nreadFileSync(resolve('src','/data'))\nreadFileSync(join(tmpdir(),inconnu()))\nreadFileSync(join(tmpdir(),'..','x'))\nreadFileSync(choix ? tmpdir() : inconnu())\nreadFileSync('/absolu/arbitraire')"
  assert.deepEqual(racinesDe({ 'banc.mjs': texte }, 'banc.mjs'), [
    [couvert('corpus:fixture-', 'suffixe aléatoire mkdtempSync')], [{ chemin: 'src/data' }], [{ non: 'chemin absolu /data' }],
    [couvertureTemporaire, { non: 'appel inconnu' }], [couvertureTemporaire],
    [couvertureTemporaire, { non: 'appel inconnu' }], [{ non: 'chemin absolu /absolu/arbitraire' }],
  ])
})

test('tmpdir et mkdtemp : identité builtin aliasée, homonymes locaux et étrangers', () => {
  assert.deepEqual(racinesDe({ 'banc.mjs': "import {tmpdir as lieu} from 'node:os';import {mkdtempSync as creer} from 'node:fs';readFileSync(creer(lieu()+'x-'))" }, 'banc.mjs'), [[couvertureTemporaire]])
  assert.deepEqual(racinesDe({ 'banc.mjs': "import * as os from 'node:os';import fsReel from 'node:fs';readFileSync(fsReel.mkdtempSync(os.tmpdir()+'x-'))" }, 'banc.mjs'), [[couvertureTemporaire]])
  assert.deepEqual(racinesDe({ 'banc.mjs': "function tmpdir(){return 'src'};function mkdtempSync(x){return 'Source'};readFileSync(tmpdir());readFileSync(mkdtempSync('x'))" }, 'banc.mjs'), [[{ chemin: 'src' }], [{ chemin: 'Source' }]])
  const modules = { 'autre.mjs': "export function tmpdir(){return 'src'};export function mkdtempSync(){return 'Source'}", 'banc.mjs': "import {tmpdir,mkdtempSync} from './autre.mjs';readFileSync(tmpdir());readFileSync(mkdtempSync())" }
  assert.deepEqual(racinesDe(modules, 'banc.mjs'), [[{ chemin: 'src' }], [{ chemin: 'Source' }]])
})

const lecteurDeDossierPropre = (extra = '') => `
  import { openSync, readdirSync, readFileSync } from 'node:fs'
  import { join } from 'node:path'
  export function lire(dossier) {
    for (const nom of readdirSync(dossier).sort()) {
      const chemin = join(dossier, nom)
      const fd = openSync(chemin, 'r')
      readFileSync(fd)
    }
    ${extra}
  }
  export const CONTRATS_DE_DERIVATION = [{ fonction: lire, lectures: { dossierPropre: 0 } }]
`

const ENTETE_DOSSIER_PROPRE = `
  import { lire } from './propre.mjs'
  import { tmpdir as repertoire } from 'node:os'
  import { join as joindre, dirname } from 'node:path'
  import { mkdtempSync as creer, readdirSync, readFileSync } from 'node:fs'
  function allocation(prefixe) { return creer(joindre(repertoire(), prefixe)) }
  const dossier = allocation('essai-')
`

test('dossier propre : allocation indirecte, racine de contenu, et transformations qui perdent la provenance', () => {
  const modules = { 'propre.mjs': lecteurDeDossierPropre(), 'banc.mjs': ENTETE_DOSSIER_PROPRE + `
    lire(dossier)
    lire('src/contenu')
    lire(dirname(dossier))
    lire(dossier.slice(0, 12))
    function frais() { return dossier }
    lire(String(frais().slice(1)))
    function freeze(x) { return 'src/gel' }
    function fileURLToPath(x) { return 'src/url' }
    lire(freeze(dossier))
    lire(fileURLToPath(dossier))
    lire(joindre(dossier, '..'))
    lire(allocation('../inconnu'))
    lire(creer(joindre(choix ? repertoire() : 'src', 'essai-')))
    lire(calculer())
    readdirSync(dossier)
    readFileSync(joindre(dossier, 'lien.jsonl'))
  ` }
  const attendus = [[{ hors: true }], [{ chemin: 'src/contenu' }],
    [couvertureTemporaire], [couvertureTemporaire], [couvertureTemporaire], [{ chemin: 'src/gel' }], [{ chemin: 'src/url' }],
    [couvertureTemporaire], [couvertureTemporaire], [couvertureTemporaire],
    [couvert('propre.mjs#lire', 'appel calculer')], [couvertureTemporaire], [couvertureTemporaire]]
  assert.deepEqual(racinesDe(modules, 'banc.mjs'), attendus)
  assert.deepEqual(sitesDesDeuxRegimes(modules, 'banc.mjs').map(([, valeurs]) => valeurs), attendus)
})

test('dossier propre : le listeur canonique tient par sa liaison d’import et demeure un relais', () => {
  const dossier = 'scripts/guards/lib/'
  const lecteur = lecteurDeDossierPropre("ordonner('src/contenu')")
    .replace('  export function lire(', "  import { listerDossier as ordonner } from './lister.mjs'\n  export function lire(")
    .replace('readdirSync(dossier).sort()', 'ordonner(dossier)')
  const listeur = "import { readdirSync } from 'node:fs'; export function listerDossier(dir) { return readdirSync(dir).sort() }"
  const modules = {
    [dossier + 'lister.mjs']: listeur,
    [dossier + 'propre.mjs']: lecteur,
    [dossier + 'banc.mjs']: ENTETE_DOSSIER_PROPRE + 'lire(dossier)',
  }
  assert.deepEqual(sitesDesDeuxRegimes(modules, dossier + 'banc.mjs'), [['lire', [{ hors: true }, { chemin: 'src/contenu' }]]])
  const homonyme = {
    ...modules,
    [dossier + 'propre.mjs']: lecteur.replace('./lister.mjs', './homonyme.mjs'),
    [dossier + 'homonyme.mjs']: listeur,
  }
  const [[, racines]] = sitesDesDeuxRegimes(homonyme, dossier + 'banc.mjs')
  assert.ok(racines.some((r) => r.sous === couvertureTemporaire.sous), JSON.stringify(racines))
  assert.ok(racines.every((r) => !r.hors), JSON.stringify(racines))
})

test('sonde d’identité : un alias constant du builtin conserve la dépendance au chemin', () => {
  const modules = { 'banc.mjs': `
    import { statSync } from 'node:fs'
    const inspecter = statSync
    function ancetre(dossier) {
      inspecter(dossier)
      return dossier
    }
    export const CONTRATS_DE_DERIVATION = [{ fonction: ancetre, identite: 0 }]
    ancetre('src/contenu')
  ` }
  assert.deepEqual(sitesDesDeuxRegimes(modules, 'banc.mjs'), [['ancetre', [{ identite: 'src/contenu' }]]])
})

test('dossier propre : chaque autre lecture garde sa racine, même via un descripteur distinct', () => {
  const modules = { 'propre.mjs': lecteurDeDossierPropre(`
    readFileSync('src/temoin.json')
    const autre = openSync('src/temoin-fd.json', 'r')
    readFileSync(autre)
    readdirSync(dossier, { recursive: true })
  `), 'banc.mjs': ENTETE_DOSSIER_PROPRE + 'lire(dossier)' }
  assert.deepEqual(racinesDe(modules, 'banc.mjs'), [
    [{ hors: true }, { chemin: 'src/temoin.json' }, { chemin: 'src/temoin-fd.json' }, couvertureTemporaire],
  ])
  const remplace = { ...modules, 'propre.mjs': modules['propre.mjs'].replace('for (const nom', "dossier = 'src/contenu'; for (const nom") }
  const [racines] = racinesDe(remplace, 'banc.mjs')
  assert.ok(racines.some(({ chemin }) => chemin === 'src/contenu'), JSON.stringify(racines))
  assert.ok(racines.every((v) => !v.hors), JSON.stringify(racines))
})

test('dossier propre : un contenu versionné et le module installé par le setup retiennent leur banc', async (t) => {
  const fichiers = {
    'scripts/propre.mjs': lecteurDeDossierPropre(),
    'scripts/contenu.test.mjs': "import { lire } from './propre.mjs'; lire('src/contenu')",
    'scripts/temporaire.test.mjs': ENTETE_DOSSIER_PROPRE + 'lire(dossier)',
    'scripts/setup.ts': ENTETE_DOSSIER_PROPRE + 'lire(dossier)',
    'vitest.config.ts': "export default { test: { setupFiles: ['scripts/setup.ts'] } }",
    'src/setup.test.ts': "import { test } from 'vitest'; test('setup', () => {})",
    'src/contenu/temoin.json': 'initial',
    '.gitignore': 'node_modules/',
  }
  const { racine, sha } = instanceDeDepot({ fichiers })
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  writeFileSync(join(racine, 'src/contenu/temoin.json'), 'modifié')
  const derive = () => perimetreDuDepot(racine, { base: sha })
  const contenu = (await derive()).retenus
  assert.ok(contenu.has('scripts/contenu.test.mjs'))
  assert.ok(!contenu.has('scripts/temporaire.test.mjs'))
  assert.ok(!contenu.has('src/setup.test.ts'))
  writeFileSync(join(racine, 'src/contenu/temoin.json'), fichiers['src/contenu/temoin.json'])
  writeFileSync(join(racine, 'scripts/propre.mjs'), lecteurDeDossierPropre("readFileSync('src/contenu/temoin.json')"))
  const script = await derive()
  assert.deepEqual(script.touches, ['scripts/propre.mjs'])
  assert.equal(script.retenus.get('scripts/temporaire.test.mjs')?.nature, 'import')
  assert.equal(script.retenus.get('src/setup.test.ts')?.nature, 'setup')
})

test('mkdtemp : le consommateur réel retient une lecture sous suffixe aléatoire', async () => {
  const { racine, sha } = instanceDeDepot({ fichiers: {
    'scripts/banc.test.mjs': "import {join} from 'node:path';import {mkdtempSync,readFileSync} from 'node:fs';const dir=mkdtempSync(join(process.cwd(),'fixture-'));readFileSync(join(dir,'x.md'))",
    'fixture-ABC/x.md': 'initial', '.gitignore': 'node_modules/',
  } })
  try {
    assert.deepEqual((await balayagesNonResolus(racine)), [])
    writeFileSync(posix.join(racine, 'fixture-ABC/x.md'), 'touché')
    assert.ok((await perimetreDuDepot(racine, { base: sha })).retenus.has('scripts/banc.test.mjs'))
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

// #2586
test('coupe de relais : une lecture de fichier exacte atteignable se replie au site coupé', () => {
  const modules = {
    'lectures.mjs': `
      import { readFileSync } from 'node:fs'
      function fichier(chemin) { readFileSync(chemin) }
      export function imbrique(chemin) {
        fichier(chemin)
        imbrique('sous/' + chemin)
      }
      export function autre(chemin) {
        readFileSync(chemin)
        autre('sous/' + chemin)
      }
      export function calcul(texte) { return calcul('sous/' + texte) }
      export const CONTRATS_DE_DERIVATION = [{ fonction: fichier, lectures: { chemin: 0 } }]
    `,
    'banc.mjs': `
      import { imbrique, autre, calcul } from './lectures.mjs'
      imbrique('package.json')
      autre('document.md')
      calcul('donnée')
    `,
  }
  assert.deepEqual(sitesDesDeuxRegimes(modules, 'banc.mjs'), [
    ['imbrique', [{ identite: 'package.json' }, { identite: 'sous/package.json' },
      couvert('lectures.mjs#imbrique', "cycle d'appels imbrique")]],
    ['autre', [{ chemin: 'document.md' }, { chemin: 'sous/document.md' }, { non: "cycle d'appels autre" }]],
  ])
})

// #2586
test('manifeste npm : la portée choisit le fichier lu, même absent, et respecte la table fournie', () => {
  const modules = {
    'portee.mjs': `
      export function sousRacineNpm(dir, fn) { return portee.run(dir || null, fn) }
      export function racineNpmCourante(repli = null) { return portee.getStore() ?? repli }
      export const CONTRATS_DE_DERIVATION = [
        { fonction: sousRacineNpm, portee: { nom: 'npm', valeur: 0, rappel: 1 } },
        { fonction: racineNpmCourante, retour: { type: 'portee', nom: 'npm', repli: 0 } },
      ]
    `,
    'shell.mjs': `
      import { readFileSync } from 'node:fs'
      import { resolve } from 'node:path'
      import { racineNpmCourante } from './portee.mjs'
      function lire(chemin) { return readFileSync(chemin, 'utf8') }
      function scriptsNpm(dir = racineNpmCourante(import.meta.dirname)) { return lire(resolve(dir, 'package.json')) }
      function scriptsDuFlux(scripts = scriptsNpm()) { return scripts }
      export function pipelinesDeJetons(commande, profondeur, { scripts } = {}) { return scriptsDuFlux(scripts) }
      export const CONTRATS_DE_DERIVATION = [{ fonction: lire, lectures: { chemin: 0 } }]
    `,
    'banc.mjs': `
      import { sousRacineNpm as sous } from './portee.mjs'
      import { pipelinesDeJetons as lancer } from './shell.mjs'
      lancer('npm run test', 0, {})
      sous('un', () => lancer('npm run test', 0, {}))
      sous('sous/absent', () => lancer('npm run test', 0, { scripts: undefined }))
      sous('fourni', () => lancer('npm run test', 0, { scripts: {} }))
      sous('nul', () => lancer('npm run test', 0, { scripts: null }))
      sous('extérieur', () => {
        sous('intérieur', () => lancer('npm run test', 0, {}))
        lancer('npm run test', 0, {})
      })
      sous(lieuInconnu(), () => lancer('npm run test', 0, {}))
      sous('scripts', () => garde.evaluer())
      sous('étalé', () => lancer('npm run test', 0, { scripts: {}, ...{ scripts: undefined } }))
      sous('écrasé', () => lancer('npm run test', 0, { scripts: undefined, ...{ scripts: {} } }))
      sous('opaque', () => lancer('npm run test', 0, { scripts: {}, ...garde.options }))
      function autre() { garde.evaluer() }
      function transmettre() { autre() }
      sous('nommé', transmettre)
      sous('nommé enveloppé', () => transmettre())
      sous('paramètre inutile', (_) => garde.evaluer())
      sous('homonyme', () => garde.map())
      sous('calculé', () => fabrique().evaluer())
      const injecte = { evaluer: lancer }
      sous('membre connu', () => injecte.evaluer('npm run test'))
      function passer(f) { f('npm run test') }
      sous('fonction liée', () => passer(lancer))
      sous('fonction indéterminée', () => passer(garde.evaluer))
      function passerEncore(f) { passer(f) }
      sous('fonction transmise', () => passerEncore(garde.evaluer))
      sous('itérateur', () => [1].map(() => lancer('npm run test')))
      sous('calcul pur', () => [1].map(n => n + 1))
    `,
  }
  const sites = sitesDesDeuxRegimes(modules, 'banc.mjs')
  const chemin = (identite) => ({ identite })
  assert.deepEqual(sites.slice(0, 4), [
    ['pipelinesDeJetons', [chemin('package.json')]],
    ['sousRacineNpm', [chemin('un/package.json')]],
    ['sousRacineNpm', [chemin('sous/absent/package.json')]],
    ['sousRacineNpm', [chemin('intérieur/package.json'), chemin('extérieur/package.json')]],
  ])
  const opaque = ['sousRacineNpm', [couvert('portee.mjs#sousRacineNpm', 'rappel de portée indéterminé')]]
  assert.deepEqual(sites.slice(4), [
    ['sousRacineNpm', [couvert('shell.mjs#lire', 'appel lieuInconnu')]],
    opaque,
    ['sousRacineNpm', [chemin('étalé/package.json')]],
    ['sousRacineNpm', [chemin('opaque/package.json')]],
    opaque,
    opaque,
    opaque,
    opaque,
    opaque,
    ['sousRacineNpm', [chemin('membre connu/package.json')]],
    ['sousRacineNpm', [chemin('fonction liée/package.json')]],
    opaque,
    opaque,
    ['sousRacineNpm', [chemin('itérateur/package.json')]],
  ])
})

test('contrat sérialisé : la source est une dépendance des réponses mises en cache', () => {
  const source = "export function lit(){readFileSync(inconnu())}\nexport const CONTRATS_DE_DERIVATION=[{fonction:lit,lectures:'corpus'}]"
  const modules = { 'canon.mjs': source, 'banc.mjs': "import {lit} from './canon.mjs'\nlit('x')" }
  const evaluateur = evaluateurDe(modules)
  const premier = evaluateur.tracer(() => evaluateur.sitesDe('banc.mjs'))
  const second = evaluateur.tracer(() => evaluateur.sitesDe('banc.mjs'))
  assert.ok(second.requetes.has(JSON.stringify(['lecture', 'canon.mjs'])))
  assert.deepEqual([...second.requetes].sort(), [...premier.requetes].sort())
  assert.equal(JSON.parse(JSON.stringify(lire('canon.mjs', source))).fonctions.lit.contrat.lectures, 'corpus')
  modules['canon.mjs'] = source.replace("lectures:'corpus'", "lectures:'invalide'")
  assert.notDeepEqual(evaluateurDe(modules).sitesDe('banc.mjs'), premier.resultat)
})

/** Le dépôt du consommateur canonique : `canon` (lecture déclarée `corpus`) et les fichiers de l'instance. */
const depotDuConsommateurCanonique = () => {
  const canon = "export function lit(){readFileSync(inconnu())}\nexport const CONTRATS_DE_DERIVATION=[{fonction:lit,lectures:'corpus'}]"
  return { canon, fichiers: depotDuConsommateur(canon, "import {lit} from './canon.mjs'\nlit('../inconnu')") }
}

// #2586
test('consommateur canonique : couverture de tous fichiers', () =>
  surInstance(depotDuConsommateurCanonique().fichiers, retenuParChaqueTouche))

// #2586
test('consommateur canonique : changement de contrat après cache chaud', () => {
  const { canon, fichiers } = depotDuConsommateurCanonique()
  return surInstance(fichiers, (racine) => contratInvalideApresCacheChaud(racine, canon.replace("lectures:'corpus'", "lectures:'invalide'"),
    { fichier: CANON, raison: 'appel inconnu' }))
})
