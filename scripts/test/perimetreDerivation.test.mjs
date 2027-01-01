import { test, mock } from 'node:test'
import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import {
  bornerIR,
  depuisDTO,
  deriverDansLEnfant,
  deriverPerimetre,
  enDTO,
  LIMITE_IR,
  memosDeDerivation,
  produireDTO,
  signatureDeProducteur,
} from './perimetreDerivation.mjs'
import { derivationBornee, TAS_DERIVATION_MO } from './perimetre.mjs'
import { BACKOFFS_MS, attendreSync } from '../guards/lib/spawnResilient.mjs'
import { instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { encoderLecture } from '../guards/lib/racines/encodage.mjs'
import { evaluerLotDuDepot } from '../guards/lib/racines/lot.mjs'
import { analyserCorpus } from '../guards/lib/dialecte.mjs'
import { LOT_D_ANALYSE, analyserEnLots } from '../guards/lib/importGraph.mjs'
import { tableTotale } from '../../src/lib/tableTotale.ts'
import { gitDe } from './gitDeBanc.mjs'
import { deriveDe, dossierDe, fichiersMemos, images } from './perimetreDerivation.testkit.mjs'

/** La taille de lot des bancs de lots : un lot plein et un reste se forment sur une fixture de quelques modules. */
const LOT = 2

test('signature native : EOF, JSDoc, tokens complets, LF et texte JSX', () => {
  const signature = signatureDeProducteur
  const indices = Array.from({ length: 257 }, (_, i) => String(i))
  const cas = [
    ['vide.ts', ''], ['commentaire.ts', '/** @type {number} */'],
    ['fin.ts', 'const a=1;'], ['lf.ts', 'const a=1;\n'],
    ['doc.ts', '/** @type {number} */ const a=1;'],
    ['docs.ts', '/** tête */ const a=1; /** @type {number} */ const b=2; /** fin */'],
    ['doc-adjacent.ts', '/**doc*/const a=1;'],
    ['doc-expression.ts', 'const a=1;/**doc*/+a'],
    ['doc-final-lf.ts', 'const a=1;/**doc*/\n'],
    ['doc-final-commentaire.ts', 'const a=1;/**doc*//* fin */'],
    ['elements.ts', `const a=[${indices.join(',')}];`],
    ['proprietes.ts', `const a={${indices.map((i) => `p${i}:${i}`).join(',')}};`],
    ['instructions.ts', indices.map((i) => `const a${i}=${i};`).join('')],
    ['adjacent.ts', 'let a=1;a+++a;a--;-a;+a;!a;~a;'],
    ['trivia.ts', 'const /* autre */ a = 1;'],
    ['asi.ts', 'function f(){return\n/* commentaire */1}'],
    ['asi-commentaire.ts', 'function f(){return/*\n commentaire */1}'],
    ['retour.ts', 'function f(){return/* commentaire */1}'],
    ['throw.ts', 'function f(){throw /*\n*/ new Error()}'],
    ['throw-sans-lf.ts', 'function f(){throw /* */ new Error()}'],
    ['increment.ts', 'let a=1,b=2;a\n/* doc */++b'],
    ['increment-commentaire.ts', 'let a=1,b=2;a/*\n*/++b'],
    ['operateurs.js', 'const a=/x+/g; const b=6/2; const c=`a${1+`${2}`}b`; a?.test(c) && b!==0;'],
    ['operateurs-trivia.js', 'const a = /x+/g; const b = 6 / 2; const c = `a${1 + `${2}`}b`; a ?. test(c) && b !== 0;'],
    ['ponctuation.ts', 'const a=[1,2]; a[0]+=2;'],
    ['ponctuation-autre.ts', 'const a=[1,2]; a[0]-=2;'],
    ['directive.ts', '// @ts-nocheck\nconst a=1;'],
    ['reference.ts', '/// <reference path="a.ts" />\nconst a=1;'],
    ['shebang.js', '#!/usr/bin/env node\nconst a=1;'],
    ['jsx.jsx', 'const a=<div> a</div>;'], ['jsx-autre.jsx', 'const a=<div>a</div>;'],
    ['jsx-blanc.tsx', 'const a=<div> </div>;'], ['jsx-vide.tsx', 'const a=<div></div>;'],
  ]
  const resultats = new Map()
  for (const analyse of analyserCorpus(cas.map(([rel, text]) => ({ rel, text })))) {
    const resultat = signature(analyse.fichier.text, analyse)
    assert.equal(resultat.persistable, true, analyse.fichier.rel)
    resultats.set(analyse.fichier.rel, JSON.parse(resultat.signature))
  }
  const lexemes = (f) => resultats.get(f)[1].map(([, texte]) => texte)
  assert.deepEqual(lexemes('fin.ts'), ['const', 'a', '=', '1', ';'])
  assert.deepEqual(resultats.get('doc-adjacent.ts'), resultats.get('fin.ts'))
  assert.deepEqual(lexemes('doc-expression.ts'), ['const', 'a', '=', '1', ';', '+', 'a'])
  assert.deepEqual(resultats.get('doc-final-lf.ts'), resultats.get('lf.ts'))
  assert.deepEqual(resultats.get('doc-final-commentaire.ts'), resultats.get('fin.ts'))
  assert.deepEqual(lexemes('elements.ts'), ['const', 'a', '=', '[', ...indices.flatMap((i, n) => n ? [',', i] : [i]), ']', ';'])
  assert.deepEqual(lexemes('proprietes.ts'), ['const', 'a', '=', '{', ...indices.flatMap((i, n) => [...(n ? [','] : []), `p${i}`, ':', i]), '}', ';'])
  assert.deepEqual(lexemes('instructions.ts'), indices.flatMap((i) => ['const', `a${i}`, '=', i, ';']))
  assert.deepEqual(lexemes('adjacent.ts'), ['let', 'a', '=', '1', ';', 'a', '++', '+', 'a', ';', 'a', '--', ';', '-', 'a', ';', '+', 'a', ';', '!', 'a', ';', '~', 'a', ';'])
  assert.deepEqual(resultats.get('doc.ts'), resultats.get('fin.ts'))
  assert.deepEqual(resultats.get('trivia.ts'), resultats.get('fin.ts'))
  assert.deepEqual(lexemes('docs.ts'), ['const', 'a', '=', '1', ';', 'const', 'b', '=', '2', ';'])
  assert.deepEqual(resultats.get('vide.ts'), [[], [], false])
  assert.deepEqual(resultats.get('commentaire.ts'), [[], [], false])
  assert.notDeepEqual(resultats.get('lf.ts'), resultats.get('fin.ts'))
  assert.deepEqual(resultats.get('asi.ts'), resultats.get('asi-commentaire.ts'))
  assert.notDeepEqual(resultats.get('asi.ts'), resultats.get('retour.ts'))
  assert.notDeepEqual(resultats.get('throw.ts'), resultats.get('throw-sans-lf.ts'))
  assert.deepEqual(resultats.get('increment.ts'), resultats.get('increment-commentaire.ts'))
  assert.deepEqual(resultats.get('operateurs.js'), resultats.get('operateurs-trivia.js'))
  assert.deepEqual(lexemes('operateurs.js'), ['const', 'a', '=', '/x+/g', ';', 'const', 'b', '=', '6', '/', '2', ';', 'const', 'c', '=', '`a${', '1', '+', '`${', '2', '}`', '}b`', ';', 'a', '?.', 'test', '(', 'c', ')', '&&', 'b', '!==', '0', ';'])
  assert.notDeepEqual(resultats.get('ponctuation.ts'), resultats.get('ponctuation-autre.ts'))
  for (const f of ['directive.ts', 'reference.ts', 'shebang.js']) assert.equal(resultats.get(f)[0].length, 1, f)
  assert.notDeepEqual(resultats.get('jsx.jsx'), resultats.get('jsx-autre.jsx'))
  assert.ok(lexemes('jsx.jsx').includes(' a'))
  assert.notDeepEqual(resultats.get('jsx-blanc.tsx'), resultats.get('jsx-vide.tsx'))
  assert.ok(lexemes('jsx-blanc.tsx').includes(' '))
  for (const analyse of analyserCorpus([{ rel: 'invalide.ts', text: 'const =' }])) {
    assert.ok(analyse.diagnostics.length > 0)
    assert.deepEqual(signature(analyse.fichier.text, analyse), { signature: 'const =', persistable: false })
  }
})

test('sondes d’identité : changement au chemin ou de ses préfixes, et conservation des vraies lectures', (t) => {
  const racine = dossierDe(t)
  const ancetre = 'scripts/ancetre.test.mjs'
  const canon = 'scripts/canon.test.mjs'
  const memo = 'scripts/canon-memo.test.mjs'
  const controle = 'scripts/controle.test.mjs'
  const opaque = 'scripts/opaque.test.mjs'
  const lecteur = 'scripts/lecteur.test.mjs'
  const balayeur = 'scripts/balayeur.test.mjs'
  const testVitest = 'src/jeu.test.ts'
  const canonisation = 'scripts/docs/lib/chemin-mesure.mjs'
  const cible = 'donnees/actif/fiche.data'
  const alias = 'donnees/actif'
  const lu = 'donnees/lues/fiche.data'
  const modifier = (touche, operation = 'modifie') => {
    const fichiers = [...textes.keys(), 'donnees/compagnon.data', 'inventaire/connu.data', 'metier/connu.data']
    const avant = operation === 'ajout' ? fichiers : [...fichiers, touche]
    const post = operation === 'retrait' ? fichiers : [...fichiers, touche]
    return deriverPerimetre({
      racine, touches: [touche], avant: [...new Set(avant)], post: [...new Set(post)],
      lire: (fs) => new Map(fs.map((f) => [f, textes.get(f) ?? null])),
    }).retenus
  }
  const textes = new Map([
    [canonisation, readFileSync(new URL('../docs/lib/chemin-mesure.mjs', import.meta.url), 'utf8')],
    ['scripts/guards/lib/lister.mjs', `
      import { readdirSync } from 'node:fs'
      export const cheminAbsent = () => true
      export function listerDossier(dossier) { return readdirSync(dossier) }
    `],
    ['scripts/docs/lib/cache-fraicheur.mjs', "export const CACHE_FRAICHEUR = 'cache'"],
    [memo, `
      import { canoniserParDossier, memoireDeCanonisation } from './docs/lib/chemin-mesure.mjs'
      canoniserParDossier('donnees/compagnon.data', memoireDeCanonisation())
    `],
    [ancetre, `import { ancetreExistant } from './docs/lib/chemin-mesure.mjs'; ancetreExistant('${cible}')`],
    [canon, `import { canoniser } from './docs/lib/chemin-mesure.mjs'; canoniser('${cible}')`],
    [opaque, "import { canoniser } from './docs/lib/chemin-mesure.mjs'; canoniser(process.env.CIBLE)"],
    ['vitest.config.ts', "export default { test: { setupFiles: ['src/setup.ts'] } }"],
    ['src/setup.ts', "import { canoniser } from '../scripts/docs/lib/chemin-mesure.mjs'; canoniser(process.cwd())"],
    [testVitest, 'export {}'],
    [balayeur, "import { readdirSync } from 'node:fs'; readdirSync(process.cwd())"],
    [lecteur, `import { readFileSync } from 'node:fs'; import { canoniser } from './docs/lib/chemin-mesure.mjs'; readFileSync(canoniser('${lu}'))`],
    [controle, "import { controler } from './controle.mjs'; controler('donnees/autre.data')"],
    ['scripts/controle.mjs', `
      import fs from 'node:fs'
      export function controler(chemin) {
        const estFichier = fs.statSync('metier/connu.data').isFile()
        fs.readdirSync('inventaire')
        if (fs.existsSync('metier/drapeau.data') && estFichier) return null
        const special = 'metier/special.data'
        if (fs.existsSync(special)) return special
        const strict = 'metier/strict.data'
        try { fs.statSync(strict); return strict } catch {}
        if (fs.existsSync(chemin)) return chemin
        return null
      }
      export const CONTRATS_DE_DERIVATION = [{ fonction: controler, identite: 0 }]
    `],
  ])

  const solde = modifier('.claude/soldes/999.md', 'ajout')
  for (const seulSonde of [ancetre, canon, memo, opaque, testVitest]) assert.equal(solde.has(seulSonde), false, seulSonde)
  assert.equal(solde.get(balayeur)?.racine, '.', 'un vrai listage de la racine lit aussi le solde')
  assert.equal(solde.get(balayeur)?.identite, undefined)
  assert.equal(solde.get(lecteur)?.racine, '.', 'une lecture du chemin physique conserve son repli')
  const voisin = modifier('donnees/etranger.data', 'ajout').get(memo)
  assert.equal(voisin?.racine, 'donnees', 'le listage mémoïsé retient un nouveau voisin du chemin canonisé')
  assert.equal(voisin?.identite, undefined, 'la racine lue et la sonde du même préfixe restent distinctes')
  for (const banc of [ancetre, canon]) {
    assert.equal(modifier('donnees/etranger.data', 'ajout').has(banc), false, 'dossier déjà présent')
    for (const [touche, operation] of [[cible, 'ajout'], [alias, 'modifie'], ['donnees/actif/sibling.data', 'ajout'], ['donnees/actif/sibling.data', 'retrait']]) {
      const lien = modifier(touche, operation).get(banc)
      assert.deepEqual([lien?.racine, lien?.identite, lien?.touche], [cible, true, touche], banc)
    }
  }
  assert.equal(modifier(lu, 'ajout').has(lecteur), true)
  for (const [touche, operation] of [['inventaire/ajoute.data', 'ajout'], ['metier/connu.data', 'modifie'],
    ['metier/drapeau.data', 'ajout'], ['metier/special.data', 'ajout'], ['metier/strict.data', 'ajout']]) {
    const lien = modifier(touche, operation).get(controle)
    assert.equal(lien?.nature, 'racine balayée', touche)
    assert.equal(lien?.identite, undefined, touche)
  }
  assert.equal(modifier(canon).get(canon)?.nature, 'touché')
})

test('manifestes npm du shell : chaque portée suit ses candidats sans rattacher le setup au corpus', (t) => {
  const racine = dossierDe(t)
  const memos = memosDeDerivation(racine, 'manifestes-npm')
  const premier = 'scripts/lecture-npm-a.test.mjs'
  const second = 'scripts/lecture-npm-b.test.mjs'
  const explicite = 'scripts/lecture-npm-fournie.test.mjs'
  const opaque = 'scripts/lecture-npm-opaque.test.mjs'
  const vitest = 'src/jeu.test.ts'
  const manifesteA = 'ateliers/a/package.json'
  const manifesteB = 'ateliers/b/package.json'
  const imports = `
    import { fileURLToPath } from 'node:url'
    import { pipelinesDeJetons } from './guards/lib/commandeShell.mjs'
    import { sousRacineNpm } from './guards/lib/racineNpm.mjs'
  `
  const textes = new Map([
    ...['commandeShell.mjs', 'jetonsDeCommande.mjs', 'enrobeursDeCommande.mjs', 'fonctionsPowerShell.mjs', 'invocation.mjs', 'racineNpm.mjs']
      .map((f) => [`scripts/guards/lib/${f}`, readFileSync(new URL(`../guards/lib/${f}`, import.meta.url), 'utf8')]),
    ['vitest.config.ts', "export default { test: { setupFiles: ['src/setup.ts'] } }"],
    ['src/setup.ts', `
      import { versCheminNatif } from '../scripts/guards/lib/commandeShell.mjs'
      versCheminNatif('/c/arbre', 'win32', '/tmp')
    `],
    [vitest, 'export {}'],
    [premier, `${imports}
      const base = fileURLToPath(new URL('../ateliers/a', import.meta.url))
      sousRacineNpm(base, () => pipelinesDeJetons('sh -c "npm run jouer"'))
    `],
    [second, `${imports}
      const base = fileURLToPath(new URL('../ateliers/b', import.meta.url))
      sousRacineNpm(base, () => pipelinesDeJetons('npm run jouer', 0, { scripts: undefined }))
    `],
    [explicite, `${imports}
      const base = fileURLToPath(new URL('../ateliers/a', import.meta.url))
      sousRacineNpm(base, () => pipelinesDeJetons('npm run jouer', 0, { scripts: { jouer: 'echo fourni' } }))
      sousRacineNpm(process.env.CWD_NPM, () => pipelinesDeJetons('npm run jouer', 0, { scripts: null }))
    `],
    [opaque, `${imports}
      sousRacineNpm(process.env.CWD_NPM, () => pipelinesDeJetons('npm run jouer'))
    `],
    ['ateliers/b/existant.txt', 'témoin'],
  ])
  const mesurer = (touche, operation = 'modification', intacts = []) => {
    const stables = [...textes.keys(), ...intacts]
    return deriverPerimetre({
      racine,
      touches: [touche],
      avant: operation === 'ajout' ? stables : [...stables, touche],
      post: operation === 'retrait' ? stables : [...stables, touche],
      lire: (fs) => new Map(fs.map((f) => [f, textes.get(f) ?? null])),
      memos,
    }).retenus
  }
  const verifier = (retenus, attendus) => assert.deepEqual(
    [...retenus].map(([test, lien]) => [test, lien.racine]).sort(([a], [b]) => a.localeCompare(b)),
    attendus,
  )

  verifier(mesurer('.claude/soldes/temoin.md', 'ajout'), [[opaque, '.']])
  for (const operation of ['ajout', 'modification', 'retrait']) {
    const retenus = mesurer(manifesteA, operation)
    verifier(retenus, [[premier, manifesteA], [opaque, '.']])
    assert.equal(retenus.get(premier)?.touche, manifesteA, operation)
  }
  verifier(mesurer(manifesteB), [[second, manifesteB], [opaque, '.']])
  verifier(mesurer('ateliers/a/premier-descendant.txt', 'ajout'), [[premier, manifesteA], [opaque, '.']])
  verifier(mesurer('ateliers/a/voisin.md', 'ajout', [manifesteA]), [[opaque, '.']])
})

test('sondes d’identité : un lien versionné ou une jonction inchangée peut masquer la cible touchée', (t) => {
  const alias = 'donnees/alias'
  const jonction = 'donnees/jonction'
  const bancGit = 'scripts/git.test.mjs'
  const bancDisque = 'scripts/disque.test.mjs'
  const cible = 'cible/neuf.data'
  const fonction = `import { canoniser } from './docs/lib/chemin-mesure.mjs'; canoniser`
  const { racine } = instanceDeDepot({ fichiers: {
    '.gitignore': `/${jonction}\n`,
    [alias]: '../cible',
    'cible/temoin.data': 'témoin',
    'scripts/docs/lib/chemin-mesure.mjs': readFileSync(new URL('../docs/lib/chemin-mesure.mjs', import.meta.url), 'utf8'),
    'scripts/guards/lib/lister.mjs': 'export const cheminAbsent = () => true; export const listerDossier = () => []',
    'scripts/docs/lib/cache-fraicheur.mjs': "export const CACHE_FRAICHEUR = 'cache'",
    [bancGit]: `${fonction}('${alias}/neuf.data')`,
    [bancDisque]: `${fonction}('${jonction}/neuf.data')`,
  } })
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const git = gitDe(racine, { net: true })
  const blob = git('rev-parse', `HEAD:${alias}`)
  git('update-index', '--cacheinfo', `120000,${blob},${alias}`)
  git('commit', '-qm', 'Alias versionné')
  const base = git('rev-parse', 'HEAD')
  symlinkSync(join(racine, 'cible'), join(racine, jonction), 'junction')
  writeFileSync(join(racine, cible), 'ajout')
  git('add', '--', cible)
  git('commit', '-qm', 'Ajout sous la cible de l’alias')
  const tete = git('rev-parse', 'HEAD')
  const dossierDesMemos = join(dossierDe(t), 'memos')

  const commis = depuisDTO(produireDTO({ racine, base, tete, dossierDesMemos }))
  assert.deepEqual(commis.touches, [cible])
  assert.equal(commis.retenus.get(bancGit)?.identite, true)
  assert.equal(commis.retenus.get(bancGit)?.touche, cible)
  assert.equal(commis.retenus.has(bancDisque), false, 'le cliché Git ne lit pas la jonction du disque')

  writeFileSync(join(racine, cible), 'modification locale')
  const travail = depuisDTO(produireDTO({ racine, base: tete, dossierDesMemos }))
  assert.equal(travail.retenus.get(bancDisque)?.identite, true)
  assert.equal(travail.retenus.get(bancDisque)?.touche, cible)
})

test('acquisition déclarée : cible précise, clôture transitive et invalidation par un module importé (#3400)', (t) => {
  const racine = dossierDe(t)
  const appelant = 'scripts/lecteur.test.mjs'
  const origine = 'scripts/choix.mjs'
  const a = 'scripts/generateur-a.mjs'
  const b = 'scripts/generateur-b.mjs'
  const masque = 'scripts/generateur-masque.mjs'
  const descendant = 'scripts/descendant.mjs'
  const rendre = (registre) => `
    import { GENERATORS } from './${registre}'
    export function rendreCible(cible) { return cible }
    export const CONTRATS_DE_DERIVATION = [{ fonction: rendreCible, acquisition: { argument: 0, registre: GENERATORS } }]
  `
  const textes = new Map([
    [appelant, "import { rendreCible as rendre } from './rendu.mjs'; import { CIBLE } from './choix.mjs'; rendre(CIBLE)"],
    [origine, "export const CIBLE = 'cibles/a-choisi.txt'"],
    ['scripts/rendu.mjs', rendre('registre.mjs')],
    ['scripts/registre.mjs', `
      export const GENERATORS = Object.freeze([
        {script: '${a}', targets: ['cibles/a-*.txt']},
        {script: '${b}', targets: ['cibles/b.txt']},
        {script: '${masque}', targets: ['cibles/a-choisi.txt']},
        {script: '${descendant}', targets: ['cibles/descendant.txt']},
      ].map(Object.freeze))
    `],
    [a, "import { rendreCible } from './rendu.mjs'; rendreCible('cibles/descendant.txt')"],
    [b, 'export const b = 1'],
    [masque, 'export const masque = 1'],
    [descendant, 'export const descendant = 1'],
    ['scripts/homonyme.test.mjs', "import { rendreCible } from './homonyme.mjs'; rendreCible('cibles/a-choisi.txt')"],
    ['scripts/homonyme.mjs', 'export function rendreCible(cible) { return cible }'],
    ['scripts/inconnu.test.mjs', "import { rendreCible } from './rendu.mjs'; rendreCible(process.env.CIBLE)"],
    ['scripts/masque-catch.test.mjs', `
      import { rendreCible } from './rendu.mjs'
      try { throw () => '' } catch (rendreCible) { rendreCible('cibles/a-choisi.txt') }
    `],
    ['scripts/masque-registre.test.mjs', "import { rendreCible } from './rendu-masque.mjs'; rendreCible('cibles/a-choisi.txt')"],
    ['scripts/rendu-masque.mjs', rendre('registre-masque.mjs')],
    ['scripts/registre-masque.mjs', `
      class Object { static freeze() { return [] } }
      export const GENERATORS = Object.freeze([{script: '${a}', targets: ['cibles/a-choisi.txt']}].map(Object.freeze))
    `],
    ['scripts/masque-var.test.mjs', "import { rendreCible } from './rendu-var.mjs'; rendreCible('cibles/a-choisi.txt')"],
    ['scripts/rendu-var.mjs', rendre('registre-var.mjs')],
    ['scripts/registre-var.mjs', `
      if (true) { var Object = { freeze(x) { return Array.isArray(x) ? x.slice(1) : x } } }
      export const GENERATORS = Object.freeze([
        {script: '${a}', targets: ['cibles/a-choisi.txt']},
        {script: '${b}', targets: ['cibles/a-choisi.txt']},
      ].map(Object.freeze))
    `],
  ])
  const empreinte = () => createHash('sha256').update(textes.get(appelant)).digest('hex')
  const initiale = empreinte()
  const stades = []
  const mesurer = (touche) => deriverPerimetre({
    racine, touches: [touche], post: [...textes.keys()], avant: [],
    lire: (fs) => new Map(fs.map((f) => [f, textes.get(f) ?? null])),
    memos: memosDeDerivation(racine, 'acquisition'),
    stade: (stade) => stades.push(stade),
  })

  const froid = mesurer(a)
  assert.deepEqual([...froid.retenus.keys()], [appelant])
  assert.deepEqual(froid.retenus.get(appelant).chaine, [appelant, a])
  assert.ok(stades.includes('acquisitionsDe'))
  stades.length = 0
  const chaud = mesurer(a)
  assert.deepEqual(chaud, froid)
  assert.ok(!stades.includes('acquisitionsDe'), 'le mémo chaud porte aussi l’arc calculé')
  assert.equal(mesurer(b).retenus.size, 0)
  assert.equal(mesurer(masque).retenus.size, 0, 'le premier motif correspondant gagne')
  assert.deepEqual(mesurer(descendant).retenus.get(appelant).chaine, [appelant, a, descendant])

  textes.set(origine, "export const CIBLE = 'cibles/b.txt'")
  assert.equal(empreinte(), initiale)
  stades.length = 0
  assert.equal(mesurer(a).retenus.size, 0)
  assert.ok(stades.includes('acquisitionsDe'), 'seul le module qui donne l’argument a changé')
  const bascule = mesurer(b)
  assert.deepEqual([...bascule.retenus.keys()], [appelant])
  assert.deepEqual(bascule.retenus.get(appelant).chaine, [appelant, b])

  textes.set(origine, "export const CIBLE = 'cibles/a-choisi.txt'")
  stades.length = 0
  assert.deepEqual(mesurer(a), froid)
  assert.ok(!stades.includes('acquisitionsDe'), 'l’ancienne variante reste valable pour la même image')
})

test('lots privés : frontière supérieure à un lot, nouveaux lecteurs et variantes chaudes conservent les tests', (t) => {
  const racine = dossierDe(t)
  const lecteurs = Array.from({ length: LOT + 1 }, (_, i) => `scripts/lecteur${i}.mjs`)
  const textes = new Map([
    ...lecteurs.map((f) => [f, "import {readFileSync} from 'node:fs'; export function scanner(p){return readFileSync(p)}"]),
    ['scripts/relais.mjs', "import {scanner} from './lecteur0.mjs'; export function passer(p){return scanner(p)}"],
    ['scripts/a.test.mjs', lecteurs.map((f) => `import './${f.slice('scripts/'.length)}'`).join(';') + ";import {passer} from './relais.mjs'; passer('src/a.txt')"],
    ['src/a.txt', 'a'],
  ])
  const memos = memosDeDerivation(racine, 'test')
  const ecrits = []
  const evalues = []
  const entree = { racine, touches: ['src/a.txt'], post: [...textes.keys()], avant: [], tailleLot: LOT,
    lire: (fs) => new Map(fs.map((f) => [f, textes.get(f) ?? null])),
    memos: { ...memos, ecrire: (nom, cle, valeur) => { ecrits.push(nom); memos.ecrire(nom, cle, valeur) } },
    evaluerLot: (lot, stade) => {
      evalues.push(...lot.questions.filter(({ nature }) => nature === 'relaisExportes').map(({ f }) => f))
      return evaluerLotDuDepot(lot, stade)
    } }
  const froid = deriverPerimetre(entree)
  assert.equal(froid.retenus.get('scripts/a.test.mjs')?.nature, 'racine balayée')
  assert.deepEqual([...new Set(evalues)].sort(), [...lecteurs, 'scripts/relais.mjs', 'scripts/a.test.mjs'].sort(), 'chaque lecteur, au-delà d\'un lot, puis chaque relais devenu lecteur, tour après tour')
  const requetes = (memos.lire('evaluations', 'relaisExportes:scripts/relais.mjs') ?? []).flatMap((v) => v.requetes)
  assert.ok(requetes.some(([q, r]) => q === '["peutLire","scripts/lecteur0.mjs"]' && r === true))
  ecrits.length = 0
  const chaud = deriverPerimetre(entree)
  assert.deepEqual([...chaud.retenus], [...froid.retenus])
  assert.deepEqual(chaud.nonResolus, froid.nonResolus)
  assert.deepEqual(ecrits.filter((nom) => nom === 'evaluations' || nom === 'lectures'), [], 'variantes chaudes : ni lecture ni évaluation recalculée')
})

test('production fermée : clôture exacte par lot, lecteurs figés, deux lots et un reste de questions, hits sans noyau', (t) => {
  const N = 2 * LOT + 1
  const premiers = Array.from({ length: N }, (_, i) => `scripts/lecteur${i}.mjs`)
  const textes = new Map([
    ...premiers.map((f, i) => [f, `import {readFileSync} from 'node:fs'; import {base} from './dep${i}.mjs'; import './autre${i}.mjs'; export function scanner(p){return readFileSync(base+'/'+p)}`]),
    ...Array.from({ length: N }, (_, i) => [`scripts/dep${i}.mjs`, "export * from './reexport.mjs'; export * from './reexport.mjs'"]),
    ...Array.from({ length: N }, (_, i) => [`scripts/autre${i}.mjs`, "import './reexport.mjs'; export const autre=1"]),
    ['scripts/reexport.mjs', "export * from './constantes.mjs'; export * from './absent.mjs'"],
    ['scripts/constantes.mjs', "export const base='src'"],
    ['scripts/relais.mjs', "import {scanner} from './lecteur0.mjs'; export function passer(p){return scanner(p)}"],
    ['scripts/a.test.mjs', premiers.map((f) => `import './${f.slice('scripts/'.length)}'`).join(';') + ";import {passer} from './relais.mjs'; passer('a.txt')"],
    ['src/a.txt', 'a'],
  ])
  const lots = []
  const analyses = []
  const entree = { racine: dossierDe(t), touches: ['src/a.txt'], post: [...textes.keys()], avant: [], tailleLot: LOT,
    lire: (fs) => new Map(fs.map((f) => [f, textes.get(f) ?? null])) }
  const observee = {
    evaluerLot: (lot) => { lots.push({ lot, lecteurs: [...lot.lecteurs] }); return evaluerLotDuDepot(lot) },
    analyser: (entrees) => { const lus = [...entrees]; analyses.push(lus.map((e) => e.rel)); return analyserEnLots(lus) } }
  const memoire = () => {
    const entries = new Map()
    return { entries, lire: (famille, cle) => entries.get(`${famille}:${cle}`), ecrire: (famille, cle, v) => entries.set(`${famille}:${cle}`, v) }
  }
  const memosDuBanc = memoire()
  const visites = []
  const froid = deriverPerimetre({ ...entree, ...observee, memos: memosDuBanc, stade: (nom, f) => { if (nom === 'visite') visites.push(f) } })
  assert.ok(visites.includes('scripts/constantes.mjs'))
  assert.equal(new Set(visites).size, visites.length, 'une lecture se visite une fois par dérivation, pas une fois par lot')
  const tours = [premiers, ['scripts/relais.mjs'], ['scripts/a.test.mjs']]
  const tourDe = ({ nature, f }) => nature === 'sitesDe' ? tours.length - 1 : tours.findIndex((tour) => tour.includes(f))
  const vus = new Set()
  for (const { lot, lecteurs } of lots) {
    assert.deepEqual(lot.lecteurs, lecteurs, 'le lot garde les lecteurs reçus')
    const tour = Math.max(...lot.questions.map(tourDe))
    vus.add(tour)
    assert.deepEqual([...lot.lecteurs].sort(), tours.slice(0, tour + 1).flat().sort(), 'les lecteurs d\'un tour sont figés à son début')
  }
  assert.deepEqual([...vus].sort(), [0, 1, 2])
  assert.ok(lots.some(({ lot }) => lot.questions.length === LOT))
  assert.ok(lots.some(({ lot }) => lot.questions.length < LOT))
  const certifiees = new Map()
  for (const { lot } of lots) {
    assert.ok(lot.questions.length <= LOT)
    const lus = new Map(lot.lectures)
    assert.ok(lus.has('scripts/constantes.mjs'))
    assert.ok(lot.resolutions.some(([, spec, cible]) => spec === './absent.mjs' && cible === null))
    const fermeture = new Set(lot.questions.map(({ f }) => f))
    for (const f of fermeture) for (const [module, , cible] of lot.resolutions) if (module === f && cible !== null) fermeture.add(cible)
    assert.deepEqual([...lus.keys()].sort(), [...fermeture].sort(), 'clôture exacte du lot')
    for (const [f, lu] of lus) {
      assert.ok(lu === null || Object.isFrozen(lu), f)
      if (certifiees.has(f)) assert.equal(lu, certifiees.get(f), `une lecture certifiée une fois par dérivation : ${f}`)
      certifiees.set(f, lu)
    }
  }
  const prelus = analyses.flat()
  assert.equal(new Set(prelus).size, prelus.length, 'un module s\'analyse une fois par dérivation')
  assert.ok(analyses.some((vague) => vague.length > LOT), 'une vague se prélit entière, en lots pleins')
  for (const [cle, valeur] of memosDuBanc.entries) if (cle.startsWith('lectures:')) assert.equal(typeof valeur, 'string')
  const nombre = lots.length
  analyses.length = 0
  assert.deepEqual(deriverPerimetre({ ...entree, ...observee, memos: memosDuBanc }), froid)
  assert.equal(lots.length, nombre, 'hits sans noyau')
  assert.deepEqual(analyses.flat(), [], 'hits sans analyse')
})

test('pool physique : la limite paramétrée borne aussi le transport compact', () => {
  const pool = encoderLecture('x')
  const taille = Buffer.byteLength(pool)
  assert.equal(bornerIR('a.mjs', pool, taille), pool)
  assert.throws(() => bornerIR('a.mjs', pool, taille - 1), /pool IR.*limite/)
})

test('mémos : entête rejetée avant corps, compatible physiquement borné, compact atomique', (t) => {
  const d = dossierDe(t), f = join(d, 'lectures.v.json'), raisons = []
  for (const texte of ['{"memos":{"a":1},"version":"v"}', '{"version":"autre","memos":' + 'x'.repeat(10000), '{"version":'])
    {
      writeFileSync(f, texte)
      const m = memosDeDerivation(d, 'v', { limiteFamille: 100, diagnostic: (nom, raison) => raisons.push([nom, raison]) })
      assert.equal(m.lire('lectures', 'a'), undefined)
    }
  assert.equal(raisons.length, 3)
  writeFileSync(f, '{"version":"v","memos":{"a":"' + 'x'.repeat(10000) + '"}}')
  assert.throws(() => memosDeDerivation(d, 'v', { limiteFamille: 100 }).lire('lectures', 'a'), /famille.*limite 100/)
  const m = memosDeDerivation(d, 'v')
  rmSync(f)
  m.ecrire('lectures', 'a', { a: 1 })
  m.sauver()
  assert.equal(readFileSync(f, 'utf8'), '{"version":"v","memos":{"a":{"a":1}}}\n')
  const pool = encoderLecture({ texte: 'é"\\\n' })
  const rendu = JSON.stringify({ version: 'v', memos: { a: pool } }) + '\n'
  const borne = Buffer.byteLength(rendu)
  const exact = memosDeDerivation(d, 'v', { limiteFamille: borne })
  exact.ecrire('lectures', 'a', pool)
  exact.sauver()
  assert.equal(readFileSync(f, 'utf8'), rendu)
  assert.equal(memosDeDerivation(d, 'v', { limiteFamille: borne }).lire('lectures', 'a'), pool)
  rmSync(f)
  const trop = memosDeDerivation(d, 'v', { limiteFamille: borne - 1 })
  trop.ecrire('lectures', 'a', pool)
  assert.throws(() => trop.sauver(), /famille lectures.*limite/)
})

test('prune : HEAD et travail gardés, trois blobs devenus deux même famille non sale et chemin avec colon', (t) => {
  const d = dossierDe(t), rel = 'scripts/a:b.mjs'
  const travail = 'export const a = 2'
  const bytes = Buffer.from(travail)
  const sha = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex')
  for (const nom of ['lectures', 'declarations', 'liaisons']) {
    const f = join(d, nom + '.v.json')
    writeFileSync(f, JSON.stringify({ version: 'v', memos: { [rel + ':head']: [], [rel + ':' + sha]: [], [rel + ':ancien']: [] } }))
    const m = memosDeDerivation(d, 'v', { imagesVivantes: new Map([[rel, new Set(['head', sha])]]) })
    assert.deepEqual(m.lire(nom, rel + ':head'), [])
    m.elaguer()
    m.sauver()
    assert.deepEqual(Object.keys(JSON.parse(readFileSync(f)).memos), [rel + ':head', rel + ':' + sha])
    const fige = memosDeDerivation(d, 'v', { imagesVivantes: new Map([[rel, new Set(['head'])]]) })
    fige.lire(nom, rel + ':head')
    fige.elaguer()
    fige.sauver()
    assert.deepEqual(Object.keys(JSON.parse(readFileSync(f)).memos), [rel + ':head'])
  }
})

test('lecture seule : hit, miss et prune ne créent ni ne changent aucun fichier', (t) => {
  const d = dossierDe(t), f = join(d, 'lectures.v.json')
  const texte = '{"version":"v","memos":{"a:ancien":[]}}'
  writeFileSync(f, texte)
  const m = memosDeDerivation(d, 'v', { lectureSeule: true, imagesVivantes: new Map() })
  m.lire('lectures', 'a:ancien')
  m.ecrire('liaisons', 'a:neuf', [])
  m.elaguer()
  m.sauver()
  assert.equal(readFileSync(f, 'utf8'), texte)
  assert.equal(existsSync(join(d, 'liaisons.v.json')), false)
})

test('checkpoints bornés : purger avant écriture garde base, HEAD, travail et lectures encore non visitées', (t) => {
  const d = dossierDe(t), rel = 'scripts/a:b.mjs', futur = 'scripts/futur.mjs'
  const imagesVivantes = new Map([[rel, new Set(['base', 'head', 'travail'])], [futur, new Set(['courant'])]])
  const conserves = { [rel + ':base']: 'b'.repeat(100), [rel + ':head']: 'h'.repeat(100), [futur + ':courant']: 'f'.repeat(100) }
  const obsoletes = { ...conserves, [rel + ':obsolete']: 'x'.repeat(600) }
  const neuf = 't'.repeat(600)
  const octets = (memos) => Buffer.byteLength(JSON.stringify({ version: 'v', memos }) + '\n')
  const limiteFamille = Math.max(octets(obsoletes), octets({ ...conserves, [rel + ':travail']: neuf }))
  assert.ok(octets({ ...obsoletes, [rel + ':travail']: neuf }) > limiteFamille)
  for (const nom of ['lectures', 'declarations', 'liaisons']) {
    const f = join(d, nom + '.v.json')
    writeFileSync(f, JSON.stringify({ version: 'v', memos: obsoletes }) + '\n')
    const m = memosDeDerivation(d, 'v', { imagesVivantes, limiteFamille })
    m.ecrire(nom, rel + ':travail', neuf)
    m.sauver()
    assert.ok(statSync(f).size <= limiteFamille)
    const repris = memosDeDerivation(d, 'v', { imagesVivantes, limiteFamille })
    assert.equal(repris.lire(nom, rel + ':obsolete'), undefined)
    for (const [cle, valeur] of Object.entries({ ...conserves, [rel + ':travail']: neuf })) assert.equal(repris.lire(nom, cle), valeur)
    repris.elaguer()
    repris.sauver()
    assert.deepEqual(JSON.parse(readFileSync(f)).memos, { ...conserves, [rel + ':travail']: neuf })
    const avant = readFileSync(f, 'utf8')
    const seul = memosDeDerivation(d, 'v', { imagesVivantes: new Map(), limiteFamille, lectureSeule: true })
    assert.equal(seul.lire(nom, rel + ':base'), conserves[rel + ':base'])
    seul.ecrire(nom, rel + ':autre', neuf)
    seul.sauver()
    assert.equal(readFileSync(f, 'utf8'), avant)
  }
})

test('IR : erreur nomme module et limite', () => {
  let dag = { chaine: 'x'.repeat(100) }
  for (let i = 0; i < 10; i++) dag = [dag, dag]
  assert.throws(() => bornerIR('scripts/a.mjs', encoderLecture(dag), 1000), /IR de scripts\/a.mjs.*limite 1000/)
  assert.throws(() => bornerIR('scripts/a.mjs', {}), /IR_TEXTE_ATTENDU/)
})

test('IR sur lectures prélues, dépendance et lecteur, hit et miss : même borne nommée', (t) => {
  const limiteIR = 50_000
  const textes = new Map([
    ['scripts/a.test.mjs', "import { base } from './relais.mjs'; import { readFileSync } from 'node:fs'; readFileSync(base)"],
    ['scripts/relais.mjs', "export { base } from './profond.mjs'"],
    ['scripts/profond.mjs', `export const base = '${'x'.repeat(2 * limiteIR)}'`],
    ['src/a.json', '{}'],
  ])
  const entree = { racine: dossierDe(t), touches: ['src/a.json'], post: [...textes.keys()], avant: [], limiteIR,
    lire: (rels) => new Map(rels.map((r) => [r, textes.get(r) ?? null])) }
  const enorme = encoderLecture({ enorme: 'x'.repeat(2 * limiteIR) })
  const hitSur = (module) => ({ lire: (nom, cle) => nom === 'lectures' && cle.startsWith(`${module}:`) ? enorme : undefined, ecrire: () => {} })
  const lourd = new Map([...textes, ['scripts/a.test.mjs', `${textes.get('scripts/a.test.mjs')}; export const grand = '${'x'.repeat(2 * limiteIR)}'`], ['scripts/profond.mjs', "export const base = 'src'"]])
  for (const [mode, module, variante, dernierStade] of [
    ['dépendance, miss', 'scripts/profond.mjs', {}, ['prélire', 'scripts/profond.mjs']],
    ['dépendance, hit', 'scripts/profond.mjs', { memos: hitSur('scripts/profond.mjs') }],
    ['lecteur, miss', 'scripts/a.test.mjs', { lire: (rels) => new Map(rels.map((r) => [r, lourd.get(r) ?? null])) }, ['prélire', 'scripts/a.test.mjs']],
    ['lecteur, hit', 'scripts/a.test.mjs', { memos: hitSur('scripts/a.test.mjs') }],
  ]) {
    const stades = []
    assert.throws(() => deriverPerimetre({ ...entree, ...variante, stade: (nom, f) => stades.push([nom, f]) }), new RegExp(`IR de ${module.replaceAll('/', '\\/')}.*limite ${limiteIR}`), mode)
    if (dernierStade) assert.deepEqual(stades.at(-1), dernierStade, mode)
  }
})

test('défauts de production : LOT_D_ANALYSE questions par lot d\'évaluation, IR bornée à LIMITE_IR', (t) => {
  const lecteurs = Array.from({ length: LOT_D_ANALYSE + 1 }, (_, i) => `scripts/lecteur${i}.mjs`)
  const textes = new Map([
    ...lecteurs.map((f) => [f, "import {readFileSync} from 'node:fs'; readFileSync('src/a.txt')"]),
    ['scripts/a.test.mjs', lecteurs.map((f) => `import './${f.slice('scripts/'.length)}'`).join(';')],
    ['src/a.txt', 'a'],
  ])
  const entree = { racine: dossierDe(t), touches: ['src/a.txt'], post: [...textes.keys()], avant: [], lire: (fs) => new Map(fs.map((f) => [f, textes.get(f) ?? null])) }
  const specificateurs = new Map()
  const lots = []
  deriverPerimetre({ ...entree,
    memos: { lire: (nom, cle) => nom === 'specificateurs' ? specificateurs.get(cle) : undefined, ecrire: (nom, cle, v) => { if (nom === 'specificateurs') specificateurs.set(cle, v) } },
    evaluerLot: (lot) => {
      lots.push(lot.questions.length)
      return lot.questions.map(({ f }) => ({ f, resultat: [], requetes: [] }))
    } })
  assert.deepEqual(lots, [LOT_D_ANALYSE, 1, LOT_D_ANALYSE, 1], 'relaisExportes puis sitesDe, chacun en un lot plein et un reste')
  const pool = 'x'.repeat(LIMITE_IR + 1)
  assert.throws(() => deriverPerimetre({ ...entree, memos: { lire: (nom, cle) => nom === 'lectures' ? pool : nom === 'specificateurs' ? specificateurs.get(cle) : undefined, ecrire: () => {} } }),
    new RegExp(`perimetre : pool IR de scripts/lecteur\\d+\\.mjs > limite ${LIMITE_IR}$`))
})

test('frontière des relais : un testkit qui juge par Vitest et importe un relais n’évalue pas ses autres imports (MyEdO/game#5686)', (t) => {
  const textes = new Map(Object.entries({
    'scripts/source.mjs': "import { readFileSync } from 'node:fs'; export function chapitre(p) { return readFileSync(p, 'utf8') }",
    'src/formulaire.ts': 'export function formulaire(e: number): number { return e > 3 ? e : formulaire(e + 1) }',
    'src/session.ts': "import { formulaire } from './formulaire'; export function ouvrir(e: number) { return formulaire(e) }",
    'src/joue.testkit.ts': "import { expect } from 'vitest'; import { chapitre } from '../scripts/source.mjs'; import { ouvrir } from './session'; "
      + "const rejouer = (s: number, e: number) => s + e; export function joue(e: number) { expect(rejouer(ouvrir(e), e)).toBe(4) } export function montrer(p: string) { return chapitre(p) }",
    'src/a.test.ts': "import { joue, montrer } from './joue.testkit'; joue(1); montrer('Source/x.md')",
    'Source/x.md': 'x',
  }))
  const evalues = []
  const { retenus } = deriverPerimetre({ racine: dossierDe(t), touches: ['Source/x.md'], post: [...textes.keys()], avant: [],
    lire: (fs) => new Map(fs.map((f) => [f, textes.get(f) ?? null])),
    evaluerLot: (lot, stade) => evaluerLotDuDepot(lot, (nom, module) => { if (nom === 'retour') evalues.push(module); stade(nom, module) }) })
  assert.deepEqual([...retenus.keys()], ['src/a.test.ts'], 'le relais que le testkit rend retient son test')
  assert.deepEqual(evalues, [], 'ni la session ni son formulaire')
})

test('dérivation : lecteur et dépendance prélus, mémos passés par JSON froids puis chauds, blob changé relu', (t) => {
  const temoin = 'scripts/nouveau.test.mjs'
  const prelu = 'scripts/nouveau.mjs'
  const direct = 'scripts/profond.mjs'
  const modules = new Map([
    [temoin, "import { inédit } from './nouveau.mjs'; inédit(true)"],
    [prelu, "import { readFileSync } from 'node:fs'; import { chemin } from './relais.mjs'; export function inédit(flag) { if (flag) readFileSync(chemin) }"],
    ['scripts/relais.mjs', "export { chemin } from './profond.mjs'"],
    [direct, "export const chemin = 'src/a.json'"],
  ])
  const json = new Map()
  let hits = 0
  const memos = {
    lire(nature, cle) { if (nature === 'evaluations') return undefined; const bytes = json.get(nature + ':' + cle); if (bytes === undefined) return undefined; if (nature === 'lectures') hits++; return JSON.parse(bytes) },
    ecrire(nature, cle, lu) { json.set(nature + ':' + cle, JSON.stringify(lu)) },
  }
  const stades = []
  const analyses = []
  const lectures = () => tableTotale([prelu, direct], (m) => ({
    stades: stades.filter(([nom, f]) => f === m && nom === 'prélire').map(([nom]) => nom),
    analyses: analyses.filter((f) => f === m).length,
  }))
  const entree = { racine: dossierDe(t), touches: ['src/a.json'], post: [...modules.keys(), 'src/a.json'], avant: [], memos,
    lire: (rels) => new Map(rels.map((f) => [f, modules.get(f) ?? null])), stade: (nom, f) => { stades.push([nom, f]) },
    analyser: (entrees) => { const lus = [...entrees]; analyses.push(...lus.map((e) => e.rel)); return analyserEnLots(lus) } }
  const deriver = () => {
    stades.length = 0
    analyses.length = 0
    return deriverPerimetre(entree)
  }
  const relues = { [prelu]: { stades: ['prélire'], analyses: 1 }, [direct]: { stades: ['prélire'], analyses: 1 } }
  const froid = deriver()
  assert.ok(froid.retenus.has(temoin))
  assert.deepEqual(lectures(), relues, 'froid : chaque lecture analysée une fois, par la couture d\'analyse')
  const chaud = deriver()
  assert.deepEqual(chaud, froid)
  assert.ok(hits > 0, 'chaud : lectures servies par le mémo JSON')
  assert.deepEqual(lectures(), { [prelu]: { stades: [], analyses: 0 }, [direct]: { stades: [], analyses: 0 } }, 'chaud : aucune analyse')
  modules.set(prelu, `${modules.get(prelu)}; export const revision = 2`)
  modules.set(direct, modules.get(direct).replace('src/a.json', 'src/b.json'))
  const change = deriver()
  assert.deepEqual(lectures(), relues, 'blob changé : relu')
  assert.equal(change.retenus.has(temoin), false)
})

test('enfant : nettoyage seulement sous preuve de mort, diagnostics conservés sans clôture confirmée', async (t) => {
  const d = dossierDe(t)
  const mort = { etat: 'mort', erreurs: [] }
  const derive = deriveDe('scripts/a.test.mjs')
  for (const [code, expiree, arret, dto] of [[1, false, mort, enDTO(images, derive)], [0, true, mort, enDTO(images, derive)], [0, false, { etat: 'indetermine' }, enDTO(images, derive)], [0, false, null, enDTO(images, derive)], [0, false, mort, null], [0, false, mort, {}]]) {
    let temp
    const lancer = async ({ argv, fichier, limiteMs }) => {
      assert.equal(limiteMs, 420000)
      temp = dirname(fichier)
      writeFileSync(fichier, 'diagnostic')
      writeFileSync(argv.at(-1), '{"stade":"lecture","module":"scripts/feuille.mjs"}')
      if (dto) writeFileSync(argv.at(-2), JSON.stringify(dto))
      return { code, expiree, annulee: false, arret }
    }
    await assert.rejects(() => derivationBornee({ racine: d }, { lancer }), /perimetre :/)
    assert.equal(existsSync(temp), arret?.etat !== 'mort')
    rmSync(temp, { recursive: true, force: true })
  }
})

test('enfant : le marqueur, diagnostic seul, ne masque ni ne fabrique l’échec de la dérivation (#2586)', async (t) => {
  const d = dossierDe(t)
  const reussi = { code: 0, expiree: false, annulee: false, arret: { etat: 'mort', erreurs: [] } }
  const lancerAvec = (marqueur, sortie, vu = reussi) => async ({ argv }) => {
    if (marqueur !== null) writeFileSync(argv.at(-1), marqueur)
    if (sortie !== null) writeFileSync(argv.at(-2), sortie)
    return vu
  }
  const derive = deriveDe('scripts/a.test.mjs')
  assert.deepEqual(await derivationBornee({ racine: d }, { lancer: lancerAvec('{', JSON.stringify(enDTO(images, derive))) }), { ...images, ...derive }, 'enfant réussi : marqueur invalide sans effet')
  await assert.rejects(() => derivationBornee({ racine: d }, { lancer: lancerAvec('{"stade":"lec', null, { ...reussi, code: 1, sortie: 'TRACE-ENFANT' }) }),
    (e) => /^perimetre : dérivation échouée au stade illisible \(marqueur .*stade\.json : .+\), module —, durée \d+ ms, limite 420000 ms, code 1, arrêt mort\nTRACE-ENFANT$/.test(e.message) && e.cause instanceof SyntaxError)
  await assert.rejects(() => derivationBornee({ racine: d }, { lancer: lancerAvec('{', '{"tronqu') }),
    (e) => /^perimetre : DTO absent ou tronqué au stade illisible \(marqueur .*stade\.json : .+\), module —, durée/.test(e.message) && e.cause instanceof SyntaxError)
  await assert.rejects(() => derivationBornee({ racine: d }, { lancer: lancerAvec(null, '{"tronqu') }),
    (e) => /^perimetre : DTO absent ou tronqué au stade lancement, module —, durée/.test(e.message) && e.cause instanceof SyntaxError)
})

/** Un tiers qui tient `chemin` SANS PARTAGE (`FileShare None`, PowerShell) dès `<chemin>.pret`, jusqu'à `liberer`, au plus
 *  20 s ; le test `t` le libère et l'attend à sa fin, rouge compris. */
async function tenirSansPartage(t, chemin) {
  const [pret, libere, relache] = ['pret', 'libere', 'relache'].map((s) => `${chemin}.${s}`)
  const tiers = spawn('powershell', ['-NoProfile', '-NonInteractive', '-Command',
    `$f = [System.IO.File]::Open('${chemin}', 'Open', 'Read', 'None'); [System.IO.File]::WriteAllText('${pret}', '1'); $fin = (Get-Date).AddSeconds(20); while (-not (Test-Path -LiteralPath '${libere}') -and (Get-Date) -lt $fin) { Start-Sleep -Milliseconds 20 }; $f.Close(); [System.IO.File]::WriteAllText('${relache}', '1')`], { stdio: 'ignore' })
  const fin = new Promise((r) => tiers.on('exit', r))
  let libre = false
  const liberer = () => {
    if (libre) return
    libre = true
    writeFileSync(libere, '1')
    for (const echeance = Date.now() + 25_000; !existsSync(relache) && tiers.exitCode === null && Date.now() < echeance;) attendreSync(20)
  }
  t.after(async () => {
    liberer()
    await fin
  })
  for (const echeance = Date.now() + 15_000; !existsSync(pret); await new Promise((r) => setTimeout(r, 20)))
    if (Date.now() > echeance) throw new Error(`tiers non prêt sur ${chemin}`)
  return { liberer }
}

test('enfant : un marqueur tenu par un tiers se relit sous les paliers, tenu au-delà il est dit illisible, jamais « lancement » (#2586)', { skip: process.platform !== 'win32' && 'violation de partage propre à win32' }, async (t) => {
  const d = dossierDe(t)
  for (const [tenu, attendu] of [[false, /^perimetre : dérivation échouée au stade lecture, module scripts\/feuille\.mjs, durée/],
    [true, /^perimetre : dérivation échouée au stade illisible \(marqueur .*stade\.json : tenu par un tiers au-delà de 2000 \+ 5000 ms\), module —, durée/]]) {
    let tiers, temp
    const attentes = []
    const lancer = async ({ argv }) => {
      temp = dirname(argv.at(-1))
      writeFileSync(argv.at(-1), '{"stade":"lecture","module":"scripts/feuille.mjs"}\n')
      tiers = await tenirSansPartage(t, argv.at(-1))
      return { code: 1, expiree: false, annulee: false, arret: { etat: 'indetermine' }, sortie: 'TRACE-ENFANT' }
    }
    const attendre = (ms) => {
      attentes.push(ms)
      if (!tenu) tiers.liberer()
    }
    await assert.rejects(() => derivationBornee({ racine: d }, { lancer, attendre }), (e) => attendu.test(e.message) && e.message.endsWith('\nTRACE-ENFANT'))
    assert.deepEqual(attentes, tenu ? BACKOFFS_MS : BACKOFFS_MS.slice(0, 1))
    tiers.liberer()
    rmSync(temp, { recursive: true, force: true })
  }
})

test('enfant : le code de sortie est celui de la dérivation, la panne du marqueur s’imprime sans le changer (#2586)', (t) => {
  const d = dossierDe(t)
  const [entree, sortie, bloquant] = ['entree.json', 'sortie.json', 'bloquant'].map((f) => join(d, f))
  writeFileSync(entree, '{"racine":"r"}')
  writeFileSync(bloquant, '')
  const journal = []
  t.mock.method(console, 'error', (texte) => { journal.push(String(texte)) })
  const argv = [entree, sortie, join(bloquant, 'stade.json')]
  assert.equal(deriverDansLEnfant(argv, { produire: (e, stade) => { stade('images', null); return { lu: e } } }), 0)
  assert.deepEqual(JSON.parse(readFileSync(sortie, 'utf8')), { lu: { racine: 'r' } })
  assert.match(journal.join('\n'), /guetteur du marqueur de stade .* mort/)
  journal.length = 0
  assert.equal(deriverDansLEnfant(argv, { produire: (e, stade) => { stade('graphe', null); throw new Error('dérivation en échec') } }), 1)
  assert.match(journal.join('\n'), /dérivation en échec[^]*guetteur du marqueur de stade .* mort/)
})

test('enfant : lancement canonique positif et résultat reconstruit nettoient Temp', async (t) => {
  const d = dossierDe(t)
  const derive = deriveDe('scripts/a.test.mjs')
  let temp
  const lancer = async ({ argv, fichier }) => {
    temp = dirname(fichier)
    assert.ok(argv.includes(`--max-old-space-size=${TAS_DERIVATION_MO}`))
    writeFileSync(argv.at(-2), JSON.stringify(enDTO(images, derive)))
    return { code: 0, expiree: false, annulee: false, arret: { etat: 'mort', erreurs: [] } }
  }
  assert.deepEqual(await derivationBornee({ racine: d }, { lancer }), { ...images, ...derive })
  assert.equal(existsSync(temp), false)
})

test('checkpoints : interruption après lot entier conserve un lot de sites et versions coexistantes', (t) => {
  const racine = dossierDe(t)
  const chiffres = String(LOT).length
  const textes = new Map([
    ...Array.from({ length: LOT + 1 }, (_, i) => ['scripts/lecteur' + String(i).padStart(chiffres, '0') + '.mjs', "import {readFileSync} from 'node:fs'; readFileSync('src/a.txt')"]),
    ['scripts/a.test.mjs', Array.from({ length: LOT + 1 }, (_, i) => "import './lecteur" + String(i).padStart(chiffres, '0') + ".mjs'").join(';')],
    ['src/a.txt', 'a'],
  ])
  const version = 'a'.repeat(64)
  const memos = memosDeDerivation(racine, version)
  let sites = 0
  const cout = { ecritures: 0, octets: 0, jsonMs: 0 }
  const stringify = JSON.stringify
  const serialiser = mock.method(JSON, 'stringify', function (valeur, ...args) {
    const debut = performance.now()
    const texte = stringify.call(this, valeur, ...args)
    if (valeur?.version === version && valeur.memos) {
      cout.ecritures++
      cout.octets += Buffer.byteLength(texte)
      cout.jsonMs += performance.now() - debut
    }
    return texte
  })
  const entree = { racine, tailleLot: LOT, touches: ['src/a.txt'], post: [...textes.keys()], avant: [],
    lire: (fs) => new Map(fs.map((f) => [f, textes.get(f) ?? null])), memos,
    stade: (nature) => { if (nature === 'sitesDe' && ++sites === 2) throw new Error('interruption injectée après lot') } }
  try { assert.throws(() => deriverPerimetre(entree), /interruption injectée/) } finally { serialiser.mock.restore() }
  const fichier = join(racine, 'evaluations.' + version + '.json')
  const avant = readFileSync(fichier, 'utf8')
  const ecrits = Object.keys(JSON.parse(avant).memos)
  assert.equal(ecrits.filter((cle) => cle.startsWith('sitesDe:')).length, LOT)
  assert.equal(ecrits.filter((cle) => cle.startsWith('relaisExportes:')).length, LOT + 1)
  assert.ok(fichiersMemos(racine, 'specificateurs').length > 0)
  assert.ok(fichiersMemos(racine, 'lectures').length > 0)
  const autre = memosDeDerivation(racine, 'b'.repeat(64))
  autre.ecrire('evaluations', 'autre', [])
  autre.sauver()
  assert.equal(readFileSync(fichier, 'utf8'), avant)
  const repris = memosDeDerivation(racine, version)
  assert.ok(repris.lire('evaluations', `sitesDe:scripts/lecteur${'0'.repeat(chiffres)}.mjs`))
  const resultat = deriverPerimetre({ ...entree, memos: repris, stade: () => {} })
  assert.equal(resultat.retenus.get('scripts/a.test.mjs').nature, 'racine balayée')
  repris.sauver()
  assert.equal(Object.keys(JSON.parse(readFileSync(fichier, 'utf8')).memos).filter((cle) => cle.startsWith('sitesDe:')).length, LOT + 1)
  t.diagnostic(JSON.stringify({ checkpoints: cout }))
})
