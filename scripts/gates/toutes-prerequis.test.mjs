/** Les prérequis des gates, et `--gates`. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { fichierDeSortie, prerequisAbsents, principal } from './toutes.mjs'
import { ECRIT_LU } from './ecrit-lu.mjs'
import { depotDeGates, LENTE, MACHINE_A_LANES, ROUGE } from './toutes.testkit.mjs'

/**
 * PRÉREQUIS (#1708 geste 2) : une gate dont le prérequis manque ne mesure rien — `server:typecheck`
 * sans `server/node_modules` rend un TS2688 brut, qui ne nomme ni le dossier absent ni la commande
 * qui le pose. Le dépôt jetable porte une gate qui écrit un TÉMOIN HORS de l'arbre : sa présence dit
 * si elle a été spawnée, et l'arbre reste propre dans les deux cas.
 */
function depotATemoin() {
  const hors = mkdtempSync(join(tmpdir(), 'gates-prerequis-'))
  const temoin = join(hors, 'temoin.txt')
  const { racine, git } = depotDeGates([
    {
      nom: 'serveur',
      corps: `import { writeFileSync } from 'node:fs'\nwriteFileSync(${JSON.stringify(temoin)}, 'jouee')\n`,
    },
  ])
  return { racine, git, hors, temoin }
}

// `argv` vient du CORPS du test : un littéral de module qui nomme un fichier serait une entrée de
// stock nominatif de plus (scripts/guards/lib/stocksNominatifs.mjs) — ici c'est une donnée de cas.
const jouerAvecPrerequis = (racine, prerequis, lignes, argv) =>
  principal({
    racine,
    argv,
    machine: MACHINE_A_LANES,
    journal: (t) => lignes.push(t),
    ecritLu: { serveur: { ecrit: [], lit: ['deps/'], prerequis } },
  })

test('un PRÉREQUIS absent rend un ROUGE qui NOMME le chemin et la commande qui le pose — sans rien jouer', async () => {
  const { racine, hors, temoin } = depotATemoin()
  try {
    const lignes = []
    const code = await jouerAvecPrerequis(racine, [{ chemin: 'deps/absent', pose: 'cmd qui pose' }], lignes, ['node', 'toutes.mjs'])
    const sortie = lignes.join('')
    assert.match(sortie, /prérequis absent : `deps\/absent` \(le pose : `cmd qui pose`\)/)
    assert.equal(existsSync(temoin), false, 'la gate a été SPAWNÉE : son erreur brute aurait remplacé le refus')
    assert.match(sortie, /\[gates\] serveur — ROUGE \(exit 1\)/)
    assert.equal(code, 1, 'un prérequis absent est un ROUGE')
    // Le fichier de sortie porte le même refus : c'est lui que le résumé imprime en queue.
    const fichier = join(racine, 'node_modules', '.cache', 'gates', fichierDeSortie('serveur', process.pid))
    assert.match(readFileSync(fichier, 'utf8'), /`deps\/absent` \(le pose : `cmd qui pose`\)/)
  } finally {
    rmSync(racine, { recursive: true, force: true })
    rmSync(hors, { recursive: true, force: true })
  }
})

test('un PRÉREQUIS absent ne fait sauter AUCUNE gate — ni sa lane, ni les autres', async () => {
  // #1772 : le refus de prérequis est un ROUGE comme un autre. Il ne concerne que la gate qui LIT ce
  // chemin — `prerequisAbsents` est appelé PAR GATE (toutes.mjs, `jouerUneFois`) — donc les autres
  // lisent le même arbre propre et leur verdict est JUSTE. Les faire sauter coûtait un passage entier.
  // `serveur` (prérequis absent) et `suivante` dans la MÊME lane ; `voisine` dans une AUTRE.
  const { racine } = depotDeGates([
    { nom: 'serveur', job: 'a', corps: "console.log('jamais spawnée')\nprocess.exit(0)\n" },
    { nom: 'suivante', job: 'a', corps: LENTE },
    { nom: 'voisine', job: 'b', corps: ROUGE('la voisine a son propre rouge', 9) },
  ])
  try {
    const lignes = []
    const code = await principal({
      racine,
      machine: MACHINE_A_LANES,
      argv: ['node', 'toutes.mjs'],
      journal: (t) => lignes.push(t),
      ecritLu: {
        serveur: { ecrit: [], lit: ['deps/'], prerequis: [{ chemin: 'deps/absent', pose: 'cmd qui pose' }] },
        suivante: { ecrit: [], lit: ['src/'] },
        voisine: { ecrit: [], lit: ['src/'] },
      },
    })
    const sortie = lignes.join('')
    assert.equal(code, 1)
    // Le refus NOMME encore le chemin et la commande : le sujet du test « un PRÉREQUIS absent rend un
    // ROUGE qui NOMME le chemin et la commande qui le pose » est intact.
    assert.match(sortie, /prérequis absent : `deps\/absent` \(le pose : `cmd qui pose`\)/)
    assert.match(sortie, /\[gates\] serveur — ROUGE \(exit 1\) — /)
    assert.match(sortie, /\[gates\] suivante — vert \(exit 0\) — /, 'la MÊME lane continue après un refus de prérequis')
    assert.match(sortie, /\[gates\] voisine — ROUGE \(exit 9\) — /, 'une AUTRE lane rend son verdict réel')
    assert.match(sortie, /la voisine a son propre rouge/, 'les DEUX rouges sont rendus par un seul run')
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('un PRÉREQUIS présent ne change RIEN : la gate est jouée et rend son verdict réel', async () => {
  const { racine, git, hors, temoin } = depotATemoin()
  try {
    mkdirSync(join(racine, 'deps', 'present'), { recursive: true })
    writeFileSync(join(racine, 'deps', 'present', 'marqueur.txt'), 'posé\n')
    git('add', '-A')
    git('commit', '-qm', 'prérequis posé')
    const lignes = []
    const code = await jouerAvecPrerequis(racine, [{ chemin: 'deps/present', pose: 'cmd qui pose' }], lignes, ['node', 'toutes.mjs'])
    const sortie = lignes.join('')
    assert.equal(code, 0, 'un prérequis présent ne coûte aucun verdict')
    assert.match(sortie, /\[gates\] serveur — vert \(exit 0\)/)
    assert.doesNotMatch(sortie, /prérequis absent/)
    assert.equal(readFileSync(temoin, 'utf8'), 'jouee', 'la gate n’a pas été jouée')
  } finally {
    rmSync(racine, { recursive: true, force: true })
    rmSync(hors, { recursive: true, force: true })
  }
})

/** Un prérequis est un chemin RELATIF à la racine, et la gate qui l'exige le LIT (sinon il ne la
 *  concerne pas) — chaque entrée porte aussi la commande qui le pose, sans quoi le refus est muet. */
const incoherencesDePrerequis = (ecritLu) => {
  const refus = []
  for (const [nom, e] of Object.entries(ecritLu))
    for (const p of e.prerequis ?? []) {
      if (!p.chemin || isAbsolute(p.chemin) || p.chemin.startsWith('..'))
        refus.push(`${nom} : « ${p.chemin} » n’est pas un chemin relatif à la racine`)
      else if (!(e.lit ?? []).some((lu) => p.chemin.startsWith(lu)))
        refus.push(`${nom} : exige « ${p.chemin} » sans déclarer le LIRE — le prérequis ne la concerne pas`)
      if (!p.pose) refus.push(`${nom} : « ${p.chemin} » est exigé sans dire la commande qui le pose`)
    }
  return refus
}

test('tout PRÉREQUIS de la table est relatif, posé par une commande, et LU par sa gate', () => {
  assert.deepEqual(incoherencesDePrerequis(ECRIT_LU), [])
  const exiges = Object.values(ECRIT_LU).flatMap((e) => e.prerequis ?? [])
  assert.ok(exiges.length, 'aucun prérequis déclaré : ce contrat ne mesure plus rien')
  assert.deepEqual(
    ECRIT_LU['server:typecheck'].prerequis,
    [{ chemin: 'server/node_modules', pose: 'npm --prefix server ci' }],
    'le sous-projet serveur a ses propres dépendances (step `npm --prefix server ci` de .github/workflows/ci.yml)',
  )
  // Le détecteur VOIT : un chemin absolu, un chemin hors des lectures, une pose absente.
  assert.match(
    incoherencesDePrerequis({ g: { lit: ['server/'], prerequis: [{ chemin: join(tmpdir(), 'x'), pose: 'c' }] } }).join('\n'),
    /n’est pas un chemin relatif/,
  )
  assert.match(
    incoherencesDePrerequis({ g: { lit: ['server/'], prerequis: [{ chemin: 'autre/dep', pose: 'c' }] } }).join('\n'),
    /sans déclarer le LIRE/,
  )
  assert.match(
    incoherencesDePrerequis({ g: { lit: ['server/'], prerequis: [{ chemin: 'server/node_modules' }] } }).join('\n'),
    /sans dire la commande qui le pose/,
  )
})

test('`prerequisAbsents` ne rend que ce qui MANQUE sous la racine', () => {
  const base = mkdtempSync(join(tmpdir(), 'gates-prereq-unite-'))
  try {
    const entree = { lit: ['server/'], prerequis: [{ chemin: 'server/node_modules', pose: 'npm --prefix server ci' }] }
    assert.deepEqual(prerequisAbsents(entree, base), entree.prerequis)
    mkdirSync(join(base, 'server', 'node_modules'), { recursive: true })
    assert.deepEqual(prerequisAbsents(entree, base), [])
    assert.deepEqual(prerequisAbsents({ lit: [] }, base), [], 'une gate sans prérequis n’en a aucun d’absent')
    assert.deepEqual(prerequisAbsents(undefined, base), [], 'une gate hors table ne fait pas lever le lanceur')
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

// ── `--gates a,b` : rejouer le rouge d'un run CI sans repayer les vingt autres (#1776) ──────────

const lanceParGates = async (racine, argv, lignes) =>
  principal({
    racine,
    argv,
    machine: MACHINE_A_LANES,
    journal: (t) => lignes.push(t),
    ecritLu: { alpha: { ecrit: [], lit: ['src/'] }, beta: { ecrit: [], lit: ['src/'] } },
  })

test('--gates ne joue QUE les gates nommées, et le dit avec le total', async () => {
  const { racine } = depotDeGates([
    { nom: 'alpha', corps: "console.log('alpha')\n" },
    { nom: 'beta', corps: "console.log('beta')\n" },
  ])
  const lignes = []
  const ecouteursAvant = ['SIGINT', 'SIGTERM'].map((signal) => process.listeners(signal))
  const verifierEcouteurs = () => {
    for (const [i, signal] of ['SIGINT', 'SIGTERM'].entries()) assert.deepEqual(process.listeners(signal), ecouteursAvant[i], signal)
  }
  try {
    const code = await lanceParGates(racine, ['node', 'toutes.mjs', '--gates', 'beta', '--serie'], lignes)
    const sortie = lignes.join('')
    assert.equal(code, 0, sortie)
    assert.match(sortie, /1 gate\(s\) lues dans ci\.yml \(sur 2\)/)
    assert.match(sortie, /\[gates\] beta — vert \(exit 0\)/)
    assert.doesNotMatch(sortie, /\[gates\] alpha —/, 'une gate non nommée ne se joue ni ne se résume')
    verifierEcouteurs()
    assert.equal(await lanceParGates(racine, ['node', 'toutes.mjs', '--gates', 'beta', '--serie'], []), 0)
    verifierEcouteurs()
    const journalException = []
    try {
      await assert.rejects(principal({
        racine, argv: ['node', 'toutes.mjs', '--gates', 'beta', '--serie'], machine: MACHINE_A_LANES,
        ecritLu: { alpha: { ecrit: [], lit: ['src/'] }, beta: { ecrit: [], lit: ['src/'] } },
        journal: (texte) => { journalException.push(texte); if (texte.includes('[gates] beta — vert')) throw new Error('journal interrompu') },
      }), /journal interrompu/)
    } catch (erreur) {
      erreur.message += '\n' + journalException.join('')
      throw erreur
    }
    verifierEcouteurs()
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('--gates sur un nom que ci.yml ne porte PAS est un REFUS nommé, jamais un run vide', async () => {
  const { racine } = depotDeGates([
    { nom: 'alpha', corps: '\n' },
    { nom: 'beta', corps: '\n' },
  ])
  const lignes = []
  try {
    const code = await lanceParGates(racine, ['node', 'toutes.mjs', '--gates', 'beta,gamma'], lignes)
    const sortie = lignes.join('')
    assert.equal(code, 1, 'une faute de frappe qui jouerait zéro gate en s’annonçant verte est le pire verdict')
    assert.match(sortie, /REFUS — ci\.yml ne porte aucune gate nommée gamma/)
    assert.match(sortie, /gates lisibles : alpha, beta/)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('sans --gates, TOUTES les gates de ci.yml sont à jouer', async () => {
  const { racine } = depotDeGates([
    { nom: 'alpha', corps: '\n' },
    { nom: 'beta', corps: '\n' },
  ])
  const lignes = []
  try {
    await lanceParGates(racine, ['node', 'toutes.mjs', '--liste'], lignes)
    const sortie = lignes.join('')
    assert.match(sortie, /2 gate\(s\) lues dans ci\.yml\n/, 'sans restriction, aucun « (sur N) »')
    assert.match(sortie, /\[gates\] lane a \(job de ci\.yml\) : alpha, beta\n/, '`--liste` montre les lanes DÉRIVÉES des jobs')
    assert.match(sortie, /\[gates\] alpha — à jouer : npm run alpha/)
    assert.match(sortie, /\[gates\] beta — à jouer : npm run beta/)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})
