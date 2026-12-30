// PORTE A POSTERIORI (node --test, sans réseau) — un STOCK NOMINATIF qui naît ou grandit dans la
// PLAGE POUSSÉE sans que le message de son commit le dise.
//
// La porte du commit (`scripts/git-hooks/porte-du-commit.mjs`) pose la même règle AU COMMIT, dans le
// hook git `commit-msg` : un commit fait hors de ce canal (autre machine, hook non installé) n'y passe pas.
// Cette mesure relit les commits une fois posés — même règle, mêmes libs (`stocksNominatifs.mjs`,
// `plageStock.mjs`), un seul endroit où elle est écrite. Lancée par `npm run test:hooks`.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { croissanceDesStocks } from '../guards/lib/stocksNominatifs.mjs'
import { entreesNominatives, estEntreeNominative, estPorteurDeStock, fichierNommePar } from '../guards/lib/sitesNominatifs.mjs'
import { croissancesNonCouvertes, cliquetsDuMessage, declarationsDuMessage, raisonDeRefus } from '../guards/lib/cliquetsDuMessage.mjs'
import { croissancesDeLaPlage, lectureDeLaPlage, raisonDeRefusDePlage, refusDeLaPlage, SHA_NUL } from '../guards/lib/plageStock.mjs'
import { SOUS_LA_PORTE } from '../guards/lib/occurrencesStock.mjs'
import { PORTEURS_SOUS_LA_PORTE } from '../guards/lib/porteursDesComptes.mjs'
import { instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { TRONC, estShaComplet } from '../guards/lib/git/reperes.mjs'
import { depotDe } from '../guards/lib/gitPorte.mjs'
import { estAncetre } from '../guards/lib/git/histoire.mjs'
import { refusDeGit } from '../guards/lib/git/verdict.mjs'
import { gitDe, gitDeLArbreReel } from '../test/gitDeBanc.mjs'
import { estObjet } from '../../src/lib/objet.mjs'
import { RACINE, REPLI } from './stocksNominatifs.testkit.mjs'

const git = gitDeLArbreReel(RACINE)

/** ARRÊT NOMMÉ sur un clone SUPERFICIEL : `git show HEAD` y rend un diff tronqué et la mesure
 *  dirait « rien à signaler » sur un commit qu'elle n'a pas lu (patron de
 *  `fermetures-sans-solde.test.mjs`). Jamais un `skip` vert. */
function exigerHistoireComplete() {
  assert.equal(
    git('rev-parse', '--is-shallow-repository').trim(), 'false',
    "dépôt SUPERFICIEL : cette mesure lit le DIFF du dernier commit — poser `fetch-depth: 0` sur le `actions/checkout` du job qui joue `test:hooks`.",
  )
}

/** Début de la plage à juger. En CI, l'événement de push le porte (`GITHUB_EVENT_PATH` → `before`) ;
 *  `origin/main` n'y a PAS de reflog, il ne peut donc pas servir de début. Sans événement lisible, le
 *  début reste nul : `croissancesDeLaPlage` n'exclut alors que le tronc ; sans tronc lisible, elle juge
 *  toute l'ascendance de HEAD et le DIT dans ses notes (jamais un silence). */
function debutDeLaPlage(env, lire) {
  if (!env.GITHUB_EVENT_PATH) return SHA_NUL
  try {
    const debut = String(JSON.parse(lire(env.GITHUB_EVENT_PATH, 'utf8'))?.before ?? '')
    return /^[0-9a-f]{40}$/.test(debut) && debut !== SHA_NUL ? debut : SHA_NUL
  } catch { return SHA_NUL }
}

/** La ref POUSSÉE : en CI `GITHUB_REF` (= `github.ref`, la ref que l'événement a poussée, celle que
 *  classe le step `classer` de `.github/actions/prologue/action.yml`) ; hors CI, la branche de HEAD. */
function refPoussee(env = process.env) {
  if (env.GITHUB_REF) return env.GITHUB_REF
  try { return git('symbolic-ref', '-q', 'HEAD').trim() } catch { return null }
}

function bornesDeLaPlage({ cwd, fin, env = process.env, lire = readFileSync }) {
  if (env.GITHUB_EVENT_NAME !== 'merge_group') {
    return { debut: debutDeLaPlage(env, lire), vers: refPoussee(env) }
  }

  const champ = 'Porte des stocks : base de file merge_group.base_sha'
  if (!env.GITHUB_EVENT_PATH) throw new Error(`${champ} illisible : GITHUB_EVENT_PATH absent.`)
  let debut
  try {
    debut = JSON.parse(lire(env.GITHUB_EVENT_PATH, 'utf8'))?.merge_group?.base_sha
  } catch (e) {
    throw new Error(`${champ} illisible : ${e.message}`, { cause: e })
  }
  if (typeof debut !== 'string' || !estShaComplet(debut) || /^0+$/.test(debut) || debut === fin) {
    throw new Error(`${champ} invalide : ${JSON.stringify(debut)}.`)
  }

  const ancetre = estAncetre(depotDe(cwd), debut, fin)
  if (!ancetre.disponible) throw new Error(`${champ} ${debut} illisible : ${refusDeGit(ancetre)}`)
  if ('absent' in ancetre) throw new Error(`${champ} ${debut} illisible : commit absent du dépôt.`)
  if (!ancetre.valeur) throw new Error(`${champ} ${debut} invalide : elle n’est pas ancêtre de ${fin}.`)
  return { debut, vers: TRONC.branche }
}

test('#3050 file : la plage commence sur l’entrée précédente encore hors du tronc', (t) => {
  const { racine, sha: socle } = instanceDeDepot()
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const gitDuBanc = gitDe(racine)
  gitDuBanc('update-ref', 'refs/remotes/origin/main', socle)
  const arbre = gitDuBanc('rev-parse', `${socle}^{tree}`).trim()
  const precedent = gitDuBanc('commit-tree', arbre, '-p', socle, '-m', 'premier chantier').trim()
  const base = gitDuBanc('commit-tree', arbre, '-p', socle, '-p', precedent, '-m', 'première entrée de file').trim()
  const chantier = gitDuBanc('commit-tree', arbre, '-p', socle, '-m', 'second chantier').trim()
  const fin = gitDuBanc('commit-tree', arbre, '-p', base, '-p', chantier, '-m', 'seconde entrée de file').trim()
  const lu = lectureDeLaPlage({
    cwd: racine,
    fin,
    ...bornesDeLaPlage({
      cwd: racine,
      fin,
      env: {
        GITHUB_EVENT_NAME: 'merge_group',
        GITHUB_EVENT_PATH: 'event.json',
        GITHUB_REF: 'refs/heads/gh-readonly-queue/main/pr-2',
      },
      lire: () => JSON.stringify({ merge_group: { base_sha: base } }),
    }),
  })
  assert.equal(lu.troncDesEres, base)
  assert.deepEqual(lu.commits.map(({ sha }) => sha), [chantier, fin])
  assert.equal(lu.commits.at(-1).fusion.tronc, 0)
})

test('#3050 file : un événement sans base lisible est refusé', () => {
  const fin = git('rev-parse', 'HEAD').trim()
  const env = { GITHUB_EVENT_NAME: 'merge_group', GITHUB_EVENT_PATH: 'event.json' }
  const bornes = (lire, environnement = env) => bornesDeLaPlage({ cwd: RACINE, fin, env: environnement, lire })
  assert.throws(() => bornes(() => '{}', { GITHUB_EVENT_NAME: 'merge_group' }), /base de file.*illisible.*GITHUB_EVENT_PATH/)
  assert.throws(() => bornes(() => '{'), /base de file.*illisible/)
  for (const base of [undefined, SHA_NUL, 'origin/main', fin]) {
    assert.throws(() => bornes(() => JSON.stringify({ merge_group: { base_sha: base } })), /base de file.*invalide/)
  }
  const inexistant = '1'.repeat(40)
  assert.throws(() => bornes(() => JSON.stringify({ merge_group: { base_sha: inexistant } })), /base de file.*illisible/)
})

test('#3050 plage hors file : un push garde before et la ref poussée, la lecture locale garde son repli', () => {
  const fin = git('rev-parse', 'HEAD').trim()
  const debut = '1'.repeat(40)
  const vers = 'refs/heads/chantier/3050'
  const env = { GITHUB_EVENT_NAME: 'push', GITHUB_EVENT_PATH: 'event.json', GITHUB_REF: vers }
  const bornes = (env, lire) => bornesDeLaPlage({ cwd: RACINE, fin, env, lire })
  assert.deepEqual(bornes(env, () => JSON.stringify({ before: debut })), { debut, vers })
  assert.deepEqual(bornes(env, () => '{'), { debut: SHA_NUL, vers })
  assert.equal(bornes({}, () => assert.fail('aucun événement local à lire')).debut, SHA_NUL)
})

// ── La règle, sur des diffs FABRIQUÉS (ce que la porte voit, et ce qu'elle ne voit pas) ──────────

/** Diff unifié minimal d'un fichier : `ajoutees`/`retirees` sont des lignes ENTIÈRES. */
const diffDe = (fichier, ajoutees = [], retirees = []) =>
  [
    `diff --git a/${fichier} b/${fichier}`,
    `--- a/${fichier}`,
    `+++ b/${fichier}`,
    '@@ -20,0 +21,1 @@',
    ...retirees.map((l) => `-${l}`),
    ...ajoutees.map((l) => `+${l}`),
  ].join('\n')

const ENTREE_A = "  'src/noyau/combatSlice.ts',"
const ENTREE_B = "  'src/hote/CampaignView.test.tsx // div',"
const ENTREE_CLE = "  'scripts/guards/lib/labelLogic.mjs': 'raison mesurée',"

test('périmètre — les porteurs de stock, et eux seuls', () => {
  assert.equal(estPorteurDeStock('src/noyau/flowtest-derived-stake.hors-store.test.ts'), true)
  assert.equal(estPorteurDeStock('scripts/guards/lib/manualDocsStock.mjs'), true)
  assert.equal(estPorteurDeStock('scripts/hooks/fermetures-sans-solde.test.mjs'), true)
  assert.equal(estPorteurDeStock('scripts/hooks/ecrans-ui.json'), true)
  assert.equal(estPorteurDeStock('scripts/raw/empty-folios-perdues-stock.json'), true, 'ancres sans contenu PERDUES : porteur par son motif `scripts/raw/*-stock.json` (#1727 T2)')
  assert.equal(estPorteurDeStock('scripts/raw/empty-folios-benignes-stock.json'), true, 'et son pendant bénin — DEUX fichiers, pour qu\'un reclassement soit une croissance nette (#1727 T2)')
  assert.equal(estPorteurDeStock('scripts/guards/raw-blind-refs-stock.json'), true, 'stock nominatif tenu hors du dossier `raw/` par `rawRefIntegrity.mjs`')
  assert.equal(estPorteurDeStock('src/noyau/combat/registre.ts'), false, 'un module de prod n\'est pas un stock')
  assert.equal(estPorteurDeStock('docs/architecture.md'), false)
})

/** Un JSON PORTE-T-IL un stock, lu sur sa STRUCTURE ? Deux formes, celles du dépôt : une racine
 *  d'objet dont TOUTE clé est un chemin de dépôt ; une liste d'entrées (`entrees`/`sites`/`trous`)
 *  dont au moins une nomme un `fichier`. Rien d'autre n'est réputé stock ici : la dérivation sert à
 *  NOMMER un porteur oublié, jamais à requalifier une donnée de jeu. */
function porteUnStockParSaForme(json) {
  const estChemin = (s) => /^(?:src|scripts|docs)\/[^\s]+\.(?:ts|tsx|mjs|mts|json|md|css)$/.test(s)
  if (!estObjet(json)) return false
  const cles = Object.keys(json)
  if (cles.length > 0 && cles.every(estChemin)) return true
  return ['entrees', 'sites', 'trous'].some((rubrique) => {
    const v = json[rubrique]
    const liste = Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []
    return liste.some((e) => e && typeof e === 'object' && typeof e.fichier === 'string')
  })
}

// NON-VACUITÉ DÉRIVÉE du périmètre : la liste `PORTEURS` est écrite à la main, et un stock neuf
// posé hors de ses motifs sort MUET des deux portes (#1711). Ce test confronte la liste à la FORME
// réelle des JSON suivis — un porteur oublié est nommé, avec le chemin à ajouter.
test('périmètre — tout JSON suivi dont la FORME est un stock tombe sous un motif de PORTEURS', () => {
  exigerHistoireComplete()
  const suivis = git('ls-files', '--cached', '--', '*.json').split('\n').map((l) => l.trim()).filter(Boolean)
  assert.ok(suivis.length > 0, 'aucun .json suivi listé — la dérivation jugerait vert par vacuité')
  const oublies = []
  let lus = 0
  for (const rel of suivis) {
    if (estPorteurDeStock(rel)) continue
    // `docs/.sources-lues.json` a la FORME d'un stock (clés = les générateurs, valeurs = ce qu'ils
    // lisent) et n'en est pas un : c'est un registre DÉRIVÉ, réécrit en entier à chaque
    // `docs:build` (`scripts/docs/lib/ecriture-derives.mjs`). Le rendre porteur ferait de chaque
    // régénération une croissance à déclarer — une dette ne se mesure pas sur un artefact généré.
    if (rel === 'docs/.sources-lues.json') continue
    let json
    try { json = JSON.parse(readFileSync(join(RACINE, rel), 'utf8')) } catch { continue }
    lus++
    if (porteUnStockParSaForme(json)) oublies.push(`${rel} — sa FORME est un stock nominatif, mais aucun motif de \`PORTEURS\` ne le couvre : les deux portes le laissent croître MUET.`)
  }
  assert.ok(lus > 0, 'aucun .json non porteur lu — la dérivation jugerait vert par vacuité')
  assert.deepEqual(oublies, [], oublies.join('\n'))
})

// ── BASELINES DE COMPTE (#1711 T1) : ce que le filet voit, et ce qu'il ne voit pas ───────────────

const BASELINE = 'scripts/guards/x-baseline.json'
/** Diff d'UN fichier, lignes ajoutées/retirées données telles quelles, avec le numéro de la
 *  première ligne touchée : les images réelles sont fournies à côté, c'est elles qui font foi. */
const diffAuxLignes = (fichier, debut, ajoutees, retirees = []) =>
  [
    `diff --git a/${fichier} b/${fichier}`, `--- a/${fichier}`, `+++ b/${fichier}`,
    `@@ -${debut},${retirees.length} +${debut},${ajoutees.length} @@`,
    ...retirees.map((l) => `-${l}`), ...ajoutees.map((l) => `+${l}`),
  ].join('\n')

test('baseline de compte — une CLÉ neuve est une croissance déclarable', () => {
  const avant = '{\n  "src/engine/ops.ts": 2,\n  "src/engine/combat.ts": 1\n}\n'
  const apres = '{\n  "src/engine/ops.ts": 2,\n  "src/x.ts": 3,\n  "src/engine/combat.ts": 1\n}\n'
  const r = croissanceDesStocks(
    diffAuxLignes(BASELINE, 3, ['  "src/x.ts": 3,']),
    { lirePostImage: () => apres, lirePreImage: () => avant },
  )
  assert.deepEqual(r.map((x) => x.fichier), [BASELINE], `${BASELINE} n'est plus vue comme porteuse : la clé neuve passe muette`)
  const [c] = r
  assert.deepEqual([c.ajoutees, c.retirees, c.net], [1, 0, 1])
  assert.deepEqual(c.exemples, ['"src/x.ts": 3'])
})

test('baseline de compte — LIMITE dite : un NOMBRE relevé est invisible', () => {
  const avant = '{\n  "src/engine/ops.ts": 2,\n  "src/engine/combat.ts": 1\n}\n'
  const apres = '{\n  "src/engine/ops.ts": 3,\n  "src/engine/combat.ts": 1\n}\n'
  const r = croissanceDesStocks(
    diffAuxLignes(BASELINE, 2, ['  "src/engine/ops.ts": 3,'], ['  "src/engine/ops.ts": 2,']),
    { lirePostImage: () => apres, lirePreImage: () => avant },
  )
  assert.deepEqual(
    r, [],
    'limite de (a) : un nombre relevé est invisible, seule la forme nominative le déclare',
  )
})

test('porteur — une entrée qui ne NOMME aucun fichier n est vue par AUCUNE porte', () => {
  // Chemin de FIXTURE : le motif `scripts/raw/*-baseline.json` reste un porteur (une baseline de
  // compte peut renaître), alors qu'aucun fichier suivi ne le porte plus — c'est la FORME de
  // l'entrée, pas le fichier, que ce banc mesure.
  const GEL = 'scripts/raw/gel-par-chapitre-baseline.json'
  const entree = '    { "chapitre": "LDB 8", "folio": 12 },'
  const avant = `{\n  "entrees": [\n${entree}\n    { "chapitre": "LDB 8", "folio": 14 }\n  ]\n}\n`
  const apres = `{\n  "entrees": [\n${entree}\n    { "chapitre": "LDB 8", "folio": 13 },\n    { "chapitre": "LDB 8", "folio": 14 }\n  ]\n}\n`
  assert.deepEqual(entreesNominatives(avant, GEL), [], 'un chapitre et un folio ne nomment aucun fichier')
  assert.deepEqual(
    croissanceDesStocks(diffAuxLignes(GEL, 4, ['    { "chapitre": "LDB 8", "folio": 13 },']),
      { lirePostImage: () => apres, lirePreImage: () => avant }),
    [],
    'un gel par CHAPITRE reste hors de vue des deux portes — il se rend déclarable en nommant son fichier',
  )
})

test('stock NOMINATIF de l Atlas RAW — une entrée ajoutée est une croissance déclarable, exemple cité', () => {
  const f = 'scripts/raw/empty-line-code-refs-stock.json'
  assert.equal(estPorteurDeStock(f), true)
  const entree = (ref) => [
    '    {',
    '      "fichier": "src/engine/ops.ts",',
    `      "ref": "${ref}",`,
    '      "occurrence": 1,',
    '      "lot": "#1711",',
    '      "date": "2026-09-12"',
    '    }',
  ]
  const enveloppe = (corps) => ['{', '  "quoi": "fixture",', '  "entrees": [', ...corps, '  ]', '}', ''].join('\n')
  const avant = enveloppe(entree('LDB 40 l.53'))
  const apres = enveloppe([...entree('LDB 40 l.53').map((l, i) => (i === 6 ? '    },' : l)), ...entree('LDB 13 l.184')])
  // L'entrée ajoutée VIT à la ligne 11 du post-image (enveloppe de 3 lignes + 7 lignes de la
  // première entrée) : le hunk part de là, sans quoi la porte lirait le diff à une autre hauteur que
  // l'image et citerait la ligne voisine.
  const [c] = croissanceDesStocks(
    diffAuxLignes(f, 11, entree('LDB 13 l.184'), []),
    { lirePostImage: () => apres, lirePreImage: () => avant },
  )
  assert.equal(c.fichier, f)
  assert.equal(c.net, 1, 'une entrée MULTILIGNE compte pour UNE : la porte voit l’ajout, jamais ses lignes internes')
  assert.equal(
    c.exemples[0], entree('LDB 13 l.184').map((l) => l.trim()).join(' '),
    'l’exemple cité est l’entrée ENTIÈRE — une accolade ouvrante n’apprend rien au lecteur du refus, la seule ligne `fichier` ne dit pas laquelle',
  )
})

// CAS B (#1727 T2) — un RECLASSEMENT entre deux classes de dette. La porte compte PAR FICHIER : sous
// UN seul toit (deux rubriques `perdues`/`benignes` d'un même JSON), retirer ici et ajouter là vaut
// net 0, et le compte des pages PERDUES baisse sans un mot. En DEUX fichiers, le receveur croît :
// c'est la porte EXISTANTE qui exige alors le `CLIQUET:`, sans une ligne de garde de plus.
test('CAS B — reclasser une entrée d’un stock vers un AUTRE est une croissance NETTE du receveur', () => {
  const source = 'scripts/raw/empty-folios-perdues-stock.json'
  const receveur = 'scripts/raw/empty-folios-benignes-stock.json'
  const entree = (folio) => [
    '    {',
    '      "fichier": "Source/WH - V4 - Le zoo imperial/05 - Amibe.md",',
    `      "ref": "ZI 5 folio ${folio}",`,
    '      "occurrence": 1,',
    '      "pdfChars": 2136',
    '    }',
  ]
  const enveloppe = (corps) => ['{', '  "quoi": "fixture",', '  "entrees": [', ...corps, '  ]', '}', ''].join('\n')
  const virgule = (lignes) => lignes.map((l, i) => (i === lignes.length - 1 ? '    },' : l))
  const images = {
    [source]: { avant: enveloppe([...virgule(entree(62)), ...entree(55)]), apres: enveloppe(entree(55)) },
    [receveur]: { avant: enveloppe(entree(58)), apres: enveloppe([...virgule(entree(58)), ...entree(62)]) },
  }
  const diff = [
    diffAuxLignes(source, 4, [], virgule(entree(62))),
    diffAuxLignes(receveur, 10, entree(62), []),
  ].join('\n')
  const r = croissanceDesStocks(diff, {
    lirePostImage: (f) => images[f]?.apres ?? null,
    lirePreImage: (f) => images[f]?.avant ?? null,
  })
  assert.deepEqual(r.map((c) => [c.fichier, c.net]), [[receveur, 1]],
    'le receveur croît de 1 — le fichier source, lui, décroît et ne se déclare pas')
  assert.equal(r[0].exemples[0], entree(62).map((l) => l.trim()).join(' '),
    'l’exemple cité est l’entrée reclassée')

  // Le MÊME geste sous UN seul toit : net 0, invisible — la raison d'être des DEUX fichiers.
  const seul = 'scripts/raw/empty-folios-stock.json'
  const unToit = (perdues, benignes) => ['{', '  "perdues": [', ...perdues, '  ],', '  "benignes": [', ...benignes, '  ]', '}', ''].join('\n')
  assert.deepEqual(
    croissanceDesStocks(
      [diffAuxLignes(seul, 3, [], virgule(entree(62))), diffAuxLignes(seul, 11, entree(62), [])].join('\n'),
      {
        lirePostImage: () => unToit(entree(55), [...virgule(entree(58)), ...entree(62)]),
        lirePreImage: () => unToit([...virgule(entree(62)), ...entree(55)], entree(58)),
      },
    ),
    [],
    'deux rubriques d’un même fichier : `-1` et `+1` sous le même toit, net 0 — le reclassement passerait muet',
  )
})

test('stock NOMINATIF de l Atlas RAW — une entrée qui nomme une FICHE (docs/raw) est vue elle aussi', () => {
  const f = 'scripts/raw/reanchor-low-stock.json'
  assert.equal(estPorteurDeStock(f), true)
  const entree = (fiche, ref) => [
    '    {',
    `      "fichier": "${fiche}",`,
    `      "ref": "${ref}",`,
    '      "occurrence": 1,',
    '      "lot": "#1711",',
    '      "date": "2026-09-12"',
    '    }',
  ]
  const enveloppe = (corps) => ['{', '  "quoi": "fixture",', '  "entrees": [', ...corps, '  ]', '}', ''].join('\n')
  const ajoutee = entree('docs/raw/4e/bestiaire.md', 'ZI 13 l.954')
  const avant = enveloppe(entree('docs/raw/4e/combat.md', 'LDB 46 l.12'))
  const apres = enveloppe([...entree('docs/raw/4e/combat.md', 'LDB 46 l.12').map((l, i) => (i === 6 ? '    },' : l)), ...ajoutee])
  const [c] = croissanceDesStocks(
    diffAuxLignes(f, 11, ajoutee, []),
    { lirePostImage: () => apres, lirePreImage: () => avant },
  )
  assert.equal(c.fichier, f)
  assert.equal(c.net, 1, 'une fiche de l’Atlas est un chemin de dépôt : la porte de plage compte l’entrée ajoutée')
  assert.equal(
    c.exemples[0], ajoutee.map((l) => l.trim()).join(' '),
    'l’exemple cité est l’entrée qui NOMME la fiche',
  )
})

// ── RACINE `Source/` : le chapitre EXTRAIT, nom à ESPACES (#1711 T4) ─────────────────────────────

// Trois chapitres, VRAIS chemins du dépôt, pris à trois familles de répertoires : sans apostrophe
// ASCII (LDB), et avec (ADE I, ACE — sept répertoires de `Source/` en portent une). Trois
// CONSTANTES de chaîne plutôt qu'un tableau : en portée de module, un tableau de chemins serait
// lui-même un stock nominatif de trois entrées — la règle que ce fichier mesure.
const CHAPITRE = 'Source/Warhammer v4 - Livre de base version corrigee/08 - Statut.md'
const CHAPITRE_ADE = "Source/Warhammer v4 - Les archives de l'Empire volume 1/01 - LES GRANDES PROVINCES.md"
const CHAPITRE_ACE = "Source/Warhammer v4 - Aldorf la Couronne de l'Empire/12 - Activites.md"

const casDuChapitre = (chapitre) => {
  test(`stock NOMINATIF de l Atlas RAW — l entrée qui nomme « ${chapitre.split('/')[1]} » est vue (espaces et apostrophe admis)`, () => {
    const f = 'scripts/raw/empty-folios-benignes-stock.json'
    assert.equal(estPorteurDeStock(f), true)
    const entree = (ref) => [
      '    {',
      `      "fichier": ${JSON.stringify(chapitre)},`,
      `      "ref": "${ref}",`,
      '      "occurrence": 1,',
      '      "lot": "#1711",',
      '      "date": "2026-09-12"',
      '    }',
    ]
    const enveloppe = (corps) => ['{', '  "quoi": "fixture",', '  "entrees": [', ...corps, '  ]', '}', ''].join('\n')
    const ajoutee = entree('LDB 8 folio 69')
    const avant = enveloppe(entree('LDB 8 folio 65'))
    const apres = enveloppe([...entree('LDB 8 folio 65').map((l, i) => (i === 6 ? '    },' : l)), ...ajoutee])
    assert.equal(
      entreesNominatives(apres, f).length, 2,
      'les deux entrées sont lues : un nom de chapitre à espaces — apostrophe ASCII comprise — nomme un fichier',
    )
    const [c] = croissanceDesStocks(
      diffAuxLignes(f, 11, ajoutee, []),
      { lirePostImage: () => apres, lirePreImage: () => avant },
    )
    assert.ok(c, `une ancre sans contenu ajoutée sous « ${chapitre} » doit être une croissance rendue`)
    assert.equal(c.fichier, f)
    assert.equal(c.net, 1, 'une ancre sans contenu déclarée est une entrée de plus, visible à la porte de plage')
    assert.equal(
      c.exemples[0], ajoutee.map((l) => l.trim()).join(' '),
      'l’exemple cité est l’entrée qui NOMME le chapitre',
    )
  })
}
casDuChapitre(CHAPITRE)
casDuChapitre(CHAPITRE_ADE)
casDuChapitre(CHAPITRE_ACE)

test('racine `Source/` — ce qui n en est PAS : prose à espaces, dossier sans `.md`, extension étrangère', () => {
  const f = 'scripts/raw/empty-folios-benignes-stock.json'
  const stock = (valeur) => ['{', '  "entrees": [', `    { "fichier": ${JSON.stringify(valeur)}, "occurrence": 1 }`, '  ]', '}', ''].join('\n')
  assert.equal(entreesNominatives(stock(CHAPITRE), f).length, 1, 'témoin : le chapitre extrait EST une entrée')
  for (const valeur of [
    'le chapitre du Statut dans Source',
    'Source/Warhammer v4 - Livre de base version corrigee',
    'Source/Warhammer v4 - Livre de base version corrigee/08 - Statut.pdf',
  ]) {
    assert.deepEqual(entreesNominatives(stock(valeur), f), [], `« ${valeur} » ne nomme aucun fichier`)
  }
})

// ── L'entrée MULTILIGNE qui ne CROÎT PAS : trois gestes qui valent `net 0` ──────────────────
//
// Sonde du juge de diff (2026-09-12) promue. Les témoins de CROISSANCE vivent plus haut (une entrée
// ajoutée → net 1, exemple nommant) ; ces trois-là tiennent l'autre bord — ce qu'une entrée-objet
// de sept lignes ne doit PAS rendre, là où un compte de lignes naïf verrait des croissances.
// Chaque cas ANCRE ses hunks : il affirme d'abord où `entreesNominatives` pose les entrées de chaque
// image, sans quoi un numéro de hunk faux rendrait un vert qui ne mesure rien.
const FOLIO = 'scripts/raw/empty-folios-benignes-stock.json'

const entreeFolio = (chapitre, ref, date = '2026-09-12') => [
  '    {',
  `      "fichier": ${JSON.stringify(chapitre)},`,
  `      "ref": "${ref}",`,
  '      "occurrence": 1,',
  '      "lot": "#1711",',
  `      "date": "${date}"`,
  '    }',
]
/** Les blocs mis bout à bout sous l'enveloppe du stock — virgule posée sur tous sauf le dernier. */
const stockFolio = (...blocs) => [
  '{', '  "quoi": "fixture",', '  "entrees": [',
  ...blocs.flatMap((b, i) => b.map((l, j) => (j === b.length - 1 && i < blocs.length - 1 ? `${l},` : l))),
  '  ]', '}', '',
].join('\n')
/** Le bloc tel qu'il s'écrit quand une autre entrée le SUIT. */
const suivi = (bloc) => bloc.map((l, j) => (j === bloc.length - 1 ? `${l},` : l))
/** Diff unifié à PLUSIEURS hunks : un déplacement s'écrit en deux (le retrait à sa hauteur du
 *  PRÉ-image, l'ajout à la sienne du POST-image). */
const diffHunks = (fichier, hunks) => [
  `diff --git a/${fichier} b/${fichier}`, `--- a/${fichier}`, `+++ b/${fichier}`,
  ...hunks.flatMap(({ pre, post, retirees = [], ajoutees = [] }) => [
    `@@ -${pre},${retirees.length} +${post},${ajoutees.length} @@`,
    ...retirees.map((l) => `-${l}`), ...ajoutees.map((l) => `+${l}`),
  ]),
].join('\n')
const lignesDEntree = (image) => entreesNominatives(image, FOLIO).map((e) => e.ligne)

test('entrée MULTILIGNE — une entrée DÉPLACÉE dans son stock ne rend RIEN', () => {
  const a = entreeFolio(CHAPITRE, 'LDB 8 folio 65')
  const b = entreeFolio(CHAPITRE_ACE, 'ACE 12 folio 3')
  const c = entreeFolio(CHAPITRE, 'LDB 8 folio 90')
  const avant = stockFolio(a, b, c)
  const apres = stockFolio(b, a, c)
  assert.deepEqual(lignesDEntree(avant), [4, 11, 18], 'ancrage : enveloppe de 3 lignes, puis trois entrées de 7')
  assert.deepEqual(lignesDEntree(apres), [4, 11, 18], 'ancrage : le déplacement laisse les mêmes hauteurs')
  const diff = diffHunks(FOLIO, [
    { pre: 4, post: 3, retirees: suivi(a) },
    { pre: 17, post: 11, ajoutees: suivi(a) },
  ])
  assert.deepEqual(
    croissanceDesStocks(diff, { lirePostImage: () => apres, lirePreImage: () => avant }), [],
    'une entrée retirée d’une hauteur et reposée à une autre est `+1/-1` : le stock ne CROÎT pas',
  )
})

test('entrée MULTILIGNE — un champ NON nommant modifié (la date) ne rend RIEN', () => {
  const a = entreeFolio(CHAPITRE, 'LDB 8 folio 65')
  const b = entreeFolio(CHAPITRE_ACE, 'ACE 12 folio 3')
  const avant = stockFolio(a, b)
  const apres = stockFolio(entreeFolio(CHAPITRE, 'LDB 8 folio 65', '2026-10-01'), b)
  assert.deepEqual(lignesDEntree(avant), [4, 11], 'ancrage : la première entrée vit à la ligne 4, sa date à la 9')
  assert.deepEqual(lignesDEntree(apres), [4, 11])
  const diff = diffHunks(FOLIO, [
    { pre: 9, post: 9, retirees: ['      "date": "2026-09-12"'], ajoutees: ['      "date": "2026-10-01"'] },
  ])
  assert.deepEqual(
    croissanceDesStocks(diff, { lirePostImage: () => apres, lirePreImage: () => avant }), [],
    'la date vit DANS une entrée sans en OUVRIR une : ni ajout ni retrait à compter (0/0)',
  )
})

// #2472
test('entrée MULTILIGNE — remplacer la ligne fichier échange une entrée à net nul', () => {
  const a = entreeFolio(CHAPITRE, 'LDB 8 folio 65')
  const b = entreeFolio(CHAPITRE_ACE, 'ACE 12 folio 3')
  const avant = stockFolio(a, b)
  const apres = stockFolio(entreeFolio(CHAPITRE_ACE, 'LDB 8 folio 65'), b)
  assert.deepEqual(lignesDEntree(avant), [4, 11], 'ancrage : la ligne NOMMANTE de la première entrée est la 5')
  assert.deepEqual(lignesDEntree(apres), [4, 11])
  const diff = diffHunks(FOLIO, [{
    pre: 5,
    post: 5,
    retirees: [`      "fichier": ${JSON.stringify(CHAPITRE)},`],
    ajoutees: [`      "fichier": ${JSON.stringify(CHAPITRE_ACE)},`],
  }])
  assert.deepEqual(
    croissanceDesStocks(diff, { lirePostImage: () => apres, lirePreImage: () => avant }).map((c) => [c.fichier, c.ajoutees, c.retirees, c.net]),
    [],
    'une entrée ajoutée moins une entrée retirée',
  )
})

test('entrée — élément de liste, clé d objet et balise commentée comptent', () => {
  assert.equal(estEntreeNominative(ENTREE_A), true)
  assert.equal(estEntreeNominative(ENTREE_B), true)
  assert.equal(estEntreeNominative(ENTREE_CLE), true)
  assert.equal(estEntreeNominative("  'src/hote/Tabs.tsx:42',"), true)
})

test('entrée — le cas FONDATEUR : une clé de registre en NOM DE FICHIER nu', () => {
  assert.equal(estEntreeNominative("  'criticals.json':"), true)
  assert.equal(estEntreeNominative("  'criticals.json': 'Blessures critiques (LDB 18) : le noeud est auto-résolu.',"), true)
})

test('entrée — tuple dont le fichier est la CLÉ ou la QUEUE', () => {
  assert.equal(estEntreeNominative("  ['src/noyau/combat/registre.ts', { n: 32, kind: 'mixte' }],"), true)
  assert.equal(estEntreeNominative("  ['CritEscalation', 'onRepeat', 'src/engine/critical.ts:325'],"), true)
})

test('entrée — un chemin cité en PROSE ou en commentaire n en est pas une', () => {
  assert.equal(estEntreeNominative("      `⛔ src/noyau/combatSlice.ts a grossi`,"), false)
  assert.equal(estEntreeNominative('  // src/noyau/combatSlice.ts reste à traiter'), false)
  assert.equal(estEntreeNominative("    'src/x.ts est absent de l index',"), false)
  assert.equal(estEntreeNominative("  const stock = ['src/a.ts', 'src/b.ts']"), false)
  assert.equal(estEntreeNominative("import { scanTombstones } from '../guards/lib/commentPoison.mjs'"), false)
})

test('croissance — un stock qui NAÎT est une croissance nette, avec ses exemples', () => {
  const [c] = croissanceDesStocks(diffDe('src/noyau/flowtest-derived-stake.hors-store.test.ts', [ENTREE_A, ENTREE_B]), REPLI)
  assert.equal(c.fichier, 'src/noyau/flowtest-derived-stake.hors-store.test.ts')
  assert.deepEqual([c.ajoutees, c.retirees, c.net], [2, 0, 2])
  assert.deepEqual(c.exemples, [ENTREE_A.trim(), ENTREE_B.trim()])
})

test('croissance — un stock qui décroît ou échange ses entrées ne dit rien', () => {
  const porteur = 'scripts/guards/lib/manualDocsStock.mjs'
  assert.deepEqual(croissanceDesStocks(diffDe(porteur, [], [ENTREE_A, ENTREE_B]), REPLI), [])
  assert.deepEqual(
    croissanceDesStocks(diffDe(porteur, [ENTREE_A], [ENTREE_B]), REPLI).map((c) => [c.fichier, c.ajoutees, c.retirees, c.net, c.exemples]),
    [],
    'B sort, A entre : net nul',
  )
  const renommages = new Map([['src/hote/CampaignView.test.tsx', 'src/noyau/combatSlice.ts']])
  assert.deepEqual(croissanceDesStocks(diffDe(porteur, [ENTREE_A], [ENTREE_B]), { ...REPLI, renommages }), [],
    'le fichier nommé a été RENOMMÉ par le commit : la clé du parent se reporte, le renommage pur coûte 0')
  assert.deepEqual(croissanceDesStocks(diffDe(porteur, [ENTREE_A, ENTREE_B], [ENTREE_B, ENTREE_A]), REPLI), [],
    'une entrée qui change de place sous la même clé ne grandit rien')
})

test('croissance par porteur : X +3 moins Q −3 donne zéro, X +3 seul exige un cliquet', () => {
  const F = 'scripts/guards/lib/cssCouchesStock.mjs'
  const e = (f, r) => `  { fichier: '${f}', ref: '${r}', occurrence: 1 },`
  const Q = 'src/hote/styles/ecran-q.css'
  const X = 'src/hote/styles/ecran-x.css'
  const refs = (sel) => [`${sel} :: color`, `${sel} :: border`, `${sel} :: font-size`]
  const qs = refs('.e').map((r) => e(Q, r))
  const xs = refs('.e').map((r) => e(X, r))
  const xs2 = refs('.f').map((r) => e(X, r))
  const tete = (lignes) => ['/** @type {import(\'./stock.mjs\').EntreeDeSite[]} */', 'export const CSS_IDENTITE_ECRAN_RATCHET = [', ...lignes, '];', ''].join('\n')
  const pre = tete([...qs, ...xs])
  const images = (post) => ({ lirePreImage: (f) => (f === F ? pre : null), lirePostImage: (f) => (f === F ? post : null) })
  const deplace = `diff --git a/${F} b/${F}\n--- a/${F}\n+++ b/${F}\n@@ -3,3 +2,0 @@\n${qs.map((l) => `-${l}`).join('\n')}\n@@ -8,0 +6,3 @@\n${xs2.map((l) => `+${l}`).join('\n')}\n`
  assert.deepEqual(croissancesNonCouvertes({ diff: deplace, message: 'refactor' }, images(tete([...xs, ...xs2]))), [])
  const seul = `diff --git a/${F} b/${F}\n--- a/${F}\n+++ b/${F}\n@@ -8,0 +9,3 @@\n${xs2.map((l) => `+${l}`).join('\n')}\n`
  assert.deepEqual(croissancesNonCouvertes({ diff: seul, message: 'refactor' }, images(tete([...qs, ...xs, ...xs2]))).map((c) => [c.fichier, c.net]), [[F, 3]],
    'témoin positif : X +3 sans sortie de Q, même compte')
})

test('fichierNommePar : la clé d’une entrée est le fichier qu’elle nomme, extension comprise, sans `:ligne`, `:symbole` ni balise', () => {
  assert.equal(fichierNommePar("  { fichier: 'src/hote/styles/x.css', ref: '.e :: color', occurrence: 1 },"), 'src/hote/styles/x.css')
  assert.equal(fichierNommePar("  ['CritEscalation', 'onRepeat', 'src/x.ts:325'],"), 'src/x.ts')
  assert.equal(fichierNommePar(ENTREE_B), 'src/hote/CampaignView.test.tsx')
  assert.equal(fichierNommePar("  'criticals.json': 'raison',"), 'criticals.json')
  assert.equal(fichierNommePar('  "Source/Warhammer v4 - Livre de base/08 - Statut.md",'), 'Source/Warhammer v4 - Livre de base/08 - Statut.md')
  assert.equal(fichierNommePar("  ['View', 'src/geometry/facing'],"), 'src/geometry/facing', 'sans extension écrite, aucune n’est ajoutée (#2223)')
  assert.equal(fichierNommePar('  { "chapitre": "LDB 8" },'), '  { "chapitre": "LDB 8" },', 'sans fichier nommé, le texte entier est la clé')
})

test('croissance — un diff qui n’est PAS une chaîne LÈVE, et un « 0 » ne peut plus mentir', () => {
  // Témoin POSITIF d'abord : sans lui, un `[]` prouverait autant que la lib cassée. Le même diff,
  // passé en OBJET (l'appel qu'un juge a fait le 2026-09-04), doit lever au lieu de rendre [].
  const diff = diffDe('src/noyau/flowtest-derived-stake.hors-store.test.ts', [ENTREE_A, ENTREE_B])
  assert.ok(croissanceDesStocks(diff, REPLI).length > 0, 'témoin positif muet : la mesure ne mesure rien')
  assert.throws(() => croissanceDesStocks({ diff }, REPLI), /POSITIONNELLE/)
  assert.throws(() => croissanceDesStocks(undefined, REPLI), /attend le diff en CHAÎNE/)
  assert.throws(() => croissanceDesStocks(null, REPLI), /attend le diff en CHAÎNE/)
})

test('croissance — hors fichier PORTEUR, la règle se tait', () => {
  assert.deepEqual(croissanceDesStocks(diffDe('src/noyau/combat/registre.ts', [ENTREE_A, ENTREE_B]), REPLI), [])
})

test('CLIQUET — le message couvre le fichier s il annonce le BON compte et un motif', () => {
  const diff = diffDe('src/noyau/flowtest-derived-stake.hors-store.test.ts', [ENTREE_A, ENTREE_B])
  const couvrant =
    'feat: lot\n\nCLIQUET: src/noyau/flowtest-derived-stake.hors-store.test.ts +2 — deux familles auto-résolues mesurées ce jour\n'
  assert.deepEqual(cliquetsDuMessage(couvrant).map((k) => k.n), [2])
  assert.deepEqual(croissancesNonCouvertes({ diff, message: couvrant }, REPLI), [])
})

test('déclarations — UN lecteur par mot-clé : `CLIQUET:` et `RECLASSEMENT:` ne se lisent jamais l’un pour l’autre', () => {
  const message = [
    'refactor: lot',
    '',
    'CLIQUET: scripts/x.test.mjs +2 — deux fixtures du test neuf, motif assez long',
    'RECLASSEMENT: src/hote/styles/console.css +255 — la console devient un organisme, refs #1806',
  ].join('\n')
  assert.deepEqual(cliquetsDuMessage(message).map((k) => [k.fichier, k.n]), [['scripts/x.test.mjs', 2]])
  assert.deepEqual(
    declarationsDuMessage(message, 'RECLASSEMENT').map((k) => [k.fichier, k.n]),
    [['src/hote/styles/console.css', 255]],
  )
  assert.deepEqual(declarationsDuMessage('RECLASSEMENT: a.css +1 — court', 'RECLASSEMENT'), [])
})

test('CLIQUET — un compte FAUX ou un motif de tampon ne couvre rien, et le refus le dit', () => {
  const diff = diffDe('src/noyau/flowtest-derived-stake.hors-store.test.ts', [ENTREE_A, ENTREE_B])
  const fauxCompte = 'CLIQUET: src/noyau/flowtest-derived-stake.hors-store.test.ts +1 — motif suffisamment long pour passer'
  const [c] = croissancesNonCouvertes({ diff, message: fauxCompte }, REPLI)
  assert.deepEqual([c.net, c.declare], [2, 1])
  assert.match(raisonDeRefus([c]), /annonce `\+1`, pas \+2/)
  const tampon = 'CLIQUET: src/noyau/flowtest-derived-stake.hors-store.test.ts +2 — besoin'
  assert.equal(croissancesNonCouvertes({ diff, message: tampon }, REPLI).length, 1)
  const autreFichier = 'CLIQUET: scripts/guards/lib/manualDocsStock.mjs +2 — un motif assez long mais pour un autre fichier'
  assert.equal(croissancesNonCouvertes({ diff, message: autreFichier }, REPLI).length, 1)
})

test('CLIQUET — deux lignes pour le MÊME fichier (`+999` puis le bon compte) → refus nommé : une déclaration par porteur', () => {
  const diff = diffDe('src/noyau/flowtest-derived-stake.hors-store.test.ts', [ENTREE_A, ENTREE_B])
  const double = [
    'CLIQUET: src/noyau/flowtest-derived-stake.hors-store.test.ts +999 — motif suffisamment long pour passer',
    'CLIQUET: src/noyau/flowtest-derived-stake.hors-store.test.ts +2 — motif suffisamment long pour passer',
  ].join('\n')
  const [c] = croissancesNonCouvertes({ diff, message: double }, REPLI)
  assert.deepEqual([c.net, c.declare, c.declarees], [2, 999, [999, 2]])
  assert.match(raisonDeRefus([c]), /2 lignes \(\+999, \+2\)/)
})

test('refus — nomme le fichier, le compte et jusqu à trois exemples', () => {
  const raison = raisonDeRefus(croissanceDesStocks(diffDe('scripts/guards/lib/manualDocsStock.mjs', [ENTREE_A, ENTREE_B, ENTREE_CLE, ENTREE_A]), REPLI))
  assert.match(raison, /STOCK NOMINATIF qui NAÎT ou GRANDIT/)
  assert.match(raison, /scripts\/guards\/lib\/manualDocsStock\.mjs : \+4 entrée\(s\) nette\(s\)/)
  assert.equal(raison.split(' · ').length, 3, 'trois exemples, pas la liste entière')
  assert.match(raison, /CLIQUET: <fichier> \+N/)
})

test('porte des comptes (#2705) — chaque porteur porte un volet de `SOUS_LA_PORTE`, et aucun `CLIQUET:` n’y admet une croissance', () => {
  for (const porteur of PORTEURS_SOUS_LA_PORTE) {
    assert.ok(SOUS_LA_PORTE.some((v) => v.porteur === porteur), `${porteur} : porteur sans volet sous la porte`)
    assert.equal(estPorteurDeStock(porteur), true, `${porteur} : porteur de stock`)
    const diff = diffDe(porteur, [ENTREE_A, ENTREE_B])
    const [c, ...reste] = croissancesNonCouvertes({ diff, message: `CLIQUET: ${porteur} +2 — deux sites mesurés ce jour, compte exact` }, REPLI)
    assert.deepEqual([c?.fichier, c?.net, c?.sousLaPorte, reste.length], [porteur, 2, true, 0], porteur)
    const raison = raisonDeRefus([c])
    assert.match(raison, /STOCK SOUS LA PORTE `comptes:plage` qui NAÎT ou GRANDIT/)
    assert.match(raison, /Migrer vers la forme cible ; la porte comptes:plage refuse toute hausse, aucun `CLIQUET:` ne l'admet/)
    assert.doesNotMatch(raison, /CLIQUET: <fichier> \+N/, 'le remède ne propose pas le CLIQUET')
  }
  const autre = 'scripts/guards/lib/manualDocsStock.mjs'
  assert.deepEqual(croissancesNonCouvertes({ diff: diffDe(autre, [ENTREE_A, ENTREE_B]), message: `CLIQUET: ${autre} +2 — deux sites mesurés ce jour, compte exact` }, REPLI), [],
    'hors de la porte, le CLIQUET au compte exact couvre')
})

// ── Les FENÊTRES : ce que la porte aveugle ratait, et ce qu'elle voit ─────────────────────────
//
// Chaque fenêtre est une FIXTURE (shas figés) réduite au plus petit intervalle qui porte ENCORE son
// événement : un `git show` par porteur et par commit, plus un parse AST de chaque image, se paie au
// commit. La fenêtre unique 2c11fdd9a..f0f9436f5 (27 commits) coûtait 66,5 s à elle seule ; les trois
// événements qu'elle portait vivent chacun dans UN commit, mesuré (#1679 L3b) :
//   · `02cc09c04` fait CROÎTRE `slotsStock` (335→336) pendant que `structuresStock` DÉCROÎT (1046→1045) :
//     les deux plus gros stocks du dépôt, comptés aux deux bornes, un rendu et l'autre pas ;
//   · `c8d3105ae` fait croître un registre à clés en NOM DE FICHIER (`AUTO_RESOLUS`) ;
//   · `a9b7edf17` fait croître un stock OBJET dont les valeurs sont des tableaux.
const FENETRE_STOCKS = { avant: '571f54287', apres: '02cc09c04' }
const FENETRE_REGISTRE = { debut: '2c11fdd9a', fin: 'c8d3105ae' }
const FENETRE_STOCK_OBJET = { debut: 'da3acf95c', fin: 'a9b7edf17' }
/** Une FENÊTRE mesure la porte ACTUELLE sur l'histoire : sa lecture va à `refusDeLaPlage`, jamais au
 *  juge de l'ère de ses commits (#2503). */
const refusDeLaFenetre = (fenetre) => refusDeLaPlage(lectureDeLaPlage({ cwd: RACINE, ...fenetre }))
const gitOuNull = (...args) => {
  try { return git(...args) } catch { return null }
}
const imagesDe = (avant, apres) => ({
  lirePostImage: (f) => gitOuNull('show', `${apres}:${f}`),
  lirePreImage: (f) => gitOuNull('show', `${avant}:${f}`),
})

test('fenêtre — les deux plus gros stocks du dépôt sont comptés à l’entrée comme à la sortie', () => {
  const compte = (sha, rel) => entreesNominatives(gitOuNull('show', `${sha}:${rel}`), rel).length
  const slots = 'scripts/guards/lib/slotsStock.mjs'
  const structures = 'scripts/guards/lib/structuresStock.mjs'
  assert.deepEqual([compte(FENETRE_STOCKS.avant, slots), compte(FENETRE_STOCKS.apres, slots)], [335, 336])
  assert.deepEqual([compte(FENETRE_STOCKS.avant, structures), compte(FENETRE_STOCKS.apres, structures)], [1046, 1045])

  const cumule = git('diff', '-U0', '--no-renames', `${FENETRE_STOCKS.avant}..${FENETRE_STOCKS.apres}`)
  const croissances = croissanceDesStocks(cumule, imagesDe(FENETRE_STOCKS.avant, FENETRE_STOCKS.apres))
  const parFichier = new Map(croissances.map((c) => [c.fichier, c]))
  assert.deepEqual(
    [parFichier.get(slots)?.ajoutees, parFichier.get(slots)?.retirees, parFichier.get(slots)?.net], [1, 0, 1],
    'la croissance NETTE de `slotsStock` sur la fenêtre est rendue',
  )
  assert.equal(parFichier.has(structures), false, '`structuresStock` DÉCROÎT sur la fenêtre : rien à rendre')
})

// `b5a083158` RÉORDONNE deux stocks de sites JSON (clés identiques avant et après : 997/997 et 23/23) ;
// compté en LIGNES du diff, le réordonnancement rendait `+20` et `+1` (#2223).
test('fenêtre — un stock JSON RÉORDONNÉ ne grandit pas : l’entrée se compte sur les images, jamais sur la ligne', () => {
  const stocks = ['scripts/raw/source-format-stock.json', 'scripts/raw/empty-folios-perdues-stock.json']
  const diff = git('diff', '-U0', '--no-renames', 'b5a083158^', 'b5a083158', '--', ...stocks)
  assert.ok(diff.length > 0, 'témoin : le commit touche bien les deux stocks')
  assert.deepEqual(croissanceDesStocks(diff, imagesDe('b5a083158^', 'b5a083158')), [])
})

test('fenêtre — les croissances non couvertes de la plage, par commit', (t) => {
  const refus = refusDeLaFenetre(FENETRE_REGISTRE)
  const vus = refus.map((r) => `${r.sha.slice(0, 9)} ${r.fichier} +${r.net}`)
  for (const v of vus) t.diagnostic(v)
  assert.ok(
    vus.includes('c8d3105ae src/state/flowtest-derived-stake.test.ts +2'),
    'la croissance du registre `AUTO_RESOLUS` (clés en NOM DE FICHIER) reste rendue',
  )
  // Le MÊME commit fait DÉCROÎTRE `structuresStock` (1047 → 1046, mesuré) : la plage le lit et ne le
  // refuse pas — c'est le contrôle négatif, sur le commit même qui porte le contrôle positif.
  assert.equal(
    refus.some((r) => r.fichier === 'scripts/guards/lib/structuresStock.mjs'), false,
    'un stock qui décroît sur la plage n’est jamais refusé',
  )
})

test('fenêtre — un stock OBJET dont les valeurs sont des tableaux est rendu, avec son déclaré', () => {
  const refus = refusDeLaFenetre(FENETRE_STOCK_OBJET)
  const ecrivains = refus.find((r) => r.fichier === 'scripts/gates/ecrivainsAtteints.test.mjs')
  assert.deepEqual(
    [ecrivains?.sha.slice(0, 9), ecrivains?.net, ecrivains?.declare], ['a9b7edf17', 63, 53],
    'un stock OBJET dont les valeurs sont des tableaux est rendu — la définition tableau-seul le perdait',
  )
})

// ── La mesure sur le dépôt RÉEL ───────────────────────────────────────────────────────────────────

test('CLIQUET stocks : la PLAGE POUSSÉE ne fait grossir aucun stock en silence', async (t) => {
  exigerHistoireComplete()
  const dossierDesMemos = mkdtempSync(join(tmpdir(), 'stocks-memos-'))
  t.after(() => rmSync(dossierDesMemos, { recursive: true, force: true }))
  const fin = git('rev-parse', 'HEAD').trim()
  const { refus, notes, commits, indisponible } = await croissancesDeLaPlage({
    cwd: RACINE, fin, ...bornesDeLaPlage({ cwd: RACINE, fin }), dossierDesMemos,
  })
  for (const n of notes) t.diagnostic(n)
  assert.equal(indisponible, null, indisponible)
  if (commits !== undefined) t.diagnostic(`${commits} commit(s) jugé(s)`)
  assert.deepEqual(
    refus.map((r) => `${r.sha.slice(0, 9)} ${r.fichier} +${r.net}`), [],
    raisonDeRefusDePlage(refus),
  )
})

// Une porte dont la voie précise voit MOINS que sa voie de secours se contourne en changeant de graphie.
test('portée — une entrée écrite en GABARIT à substitution est vue par l’IMAGE comme par le repli', () => {
  const f = 'scripts/guards/lib/xTemplate.mjs'
  const post = ["const n = 'a'", 'export const S = [', '  `src/${n}.test.ts`,', '  `src/${n}b.test.ts`,', ']'].join('\n')
  const pre = ["const n = 'a'", 'export const S = [', ']'].join('\n')
  const diff = [
    `--- a/${f}`, `+++ b/${f}`, '@@ -2,1 +2,3 @@', 'export const S = [',
    '+  `src/${n}.test.ts`,', '+  `src/${n}b.test.ts`,', ']',
  ].join('\n')
  const parImage = croissanceDesStocks(diff, { lirePostImage: () => `${post}\n`, lirePreImage: () => `${pre}\n` })
  const parRepli = croissanceDesStocks(diff, REPLI)
  assert.deepEqual(parImage.map((c) => [c.fichier, c.net]), [[f, 2]])
  assert.deepEqual(parImage.map((c) => c.net), parRepli.map((c) => c.net), 'l’image ne voit pas MOINS que le repli')
})
