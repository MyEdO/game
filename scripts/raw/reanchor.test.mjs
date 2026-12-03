// Test du GATE `reanchor.mjs` (#434 défaut 1 — « une réf verte peut pointer sur le mauvais texte »,
// node --test). Le cas réel (`e0cf886a` → `c54ba899`) : une réf `ZI 13 l.954` pointait sur un texte
// hors-sujet, quand le vrai passage vivait en `ZI 2 l.68` — `reanchor.mjs` l'avait dans son rapport
// (LOW + « texte trouvé en ZI 2 l.68 ») mais ne bloquait rien. Lancé par `npm run test:raw`.
import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { ecartDuVolet } from '../guards/lib/stock.mjs'
import { ecartDeRegeneration, texteEnPlace } from '../guards/lib/stockDeSites.mjs'
import {
  buildIndex,
  chapitreDuParagraphe,
  chapitresDeLaSection,
  citantDeHead,
  citationsEnTete,
  classifyQuote,
  continuations,
  LIGNE_MODIFIEE,
  regenerations,
  porterSite,
  remapperLesCitants,
  remapperRef,
  rendre,
  scan,
  sitesLow,
  RAWDIR,
} from './reanchor.mjs'
import { avecAtlasFixture } from './atlasFixture.mjs'
import { BOOKS } from './_lib.mjs'
import { livresForges } from './lib/livreForge.testkit.mjs'
import { violationsDuLecteur } from '../source/porteDuSource.mjs'

// La fiche vit SOUS un cœur : un Atlas est PARTITIONNÉ, et la couture refuse une page de règles
// posée à sa racine. Fabrique PARTAGÉE avec les autres bancs de lecteurs (`atlasFixture.mjs`).
const withTempRawDir = (content, fn) =>
  avecAtlasFixture({ 'fixture.md': content }, (dir, coeur) => fn(dir, `${coeur}/fixture.md`), { prefixe: 'reanchor-' })
/** Source de catalogues d'un Atlas de fixture : aucun (`pagesDeLAtlasRendues`). */
const AUCUN_CATALOGUE = () => new Map()

// Le CORPUS FORGÉ que lisent les balayages du banc (`scan`, option `lecteur`, #5573) : sous `tmpdir`, le dossier de chaque
// livre cité porte ses chapitres de fixture, lignes de remplissage et phrases forgées posées à leur ligne. Aucune prose
// du Source n'y est recopiée. Il se forge par `livresForges` (`lib/livreForge.testkit.mjs`) et se lit à son lecteur, un paramètre, jamais une passe.
const PHRASE = 'Une phrase forgée pour le banc du ré-ancrage, assez longue pour ancrer.'
const CC = 'Seconde phrase forgée du banc, citée au tiret cadratin dans sa fiche.'
const MONTE = 'Troisième phrase forgée du banc, citée en italique derrière un titre gras'
const HEMO = 'Quatrième phrase forgée du banc, présente dans deux livres à la fois.'
const POURSUITE = 'Titre forgé de la poursuite'
/** Un chapitre de `n` lignes de remplissage, chaque phrase de `phrases` posée à sa ligne (1-based). */
const chapitreForge = (n, phrases = {}) => `${Array.from({ length: n }, (_, i) => phrases[i + 1] ?? `Ligne de remplissage ${i + 1}.`).join('\n')}\n`
/** Les trois livres du banc, pris aux premiers livres extraits du registre (`BOOKS`) : sigle cité et dossier forgé. */
const [[LIVRE, DIR_LIVRE], [TIERS, DIR_TIERS], [AUTRE, DIR_AUTRE]] = BOOKS
/** Les fichiers d'un livre forgé : chaque chapitre `ch` en `<ch> - Forge.md`. */
const chapitresForges = (chapitres) => Object.fromEntries(Object.entries(chapitres).map(([ch, texte]) => [`${ch} - Forge.md`, texte]))
const { lecteur: LECTEUR_DU_CORPUS, effacer: effacerLeCorpus } = livresForges({
  [DIR_LIVRE]: chapitresForges({
    '05': chapitreForge(15, { 12: CC }), '07': chapitreForge(12, { 9: PHRASE }), '14': chapitreForge(25, { 20: MONTE }),
    '15': chapitreForge(12, { 10: POURSUITE }), '16': chapitreForge(35, { 30: HEMO }),
  }),
  [DIR_AUTRE]: chapitresForges({ '07': chapitreForge(15, { 11: HEMO }) }),
  [DIR_TIERS]: chapitresForges({ '075': chapitreForge(46) }),
})
after(effacerLeCorpus)
/** Les options d’un balayage de banc : aucun catalogue, le lecteur du corpus forgé. */
const BANC = { catalogues: AUCUN_CATALOGUE, lecteur: LECTEUR_DU_CORPUS }

// ---------- classifyQuote (pur, fixtures synthétiques — reproduit la FORME du bug réel) ----------

test('citation absente ici mais présente dans un AUTRE chapitre → LOW, réf trouvée pointée en réponse (cas réel ZI 13→ZI 2)', () => {
  // « chapitre 13 » ne contient PAS le texte cité (topic Fouissement hors-sujet, comme le vrai bug).
  const li13 = buildIndex(['Introduction du chapitre.', '**DR nécessaires :** 18', 'Suite sans rapport.'])
  // « chapitre 2 » contient le VRAI texte, à la ligne 68 dans le cas réel — ici une ligne connue de la fixture.
  const _li2 = buildIndex(['pad', 'Cette créature peut se déplacer en creusant un tunnel dans le sol meuble.'])
  const findCross = () => ({ label: 'ZI 2 l.68' })   // simule crossChapter() ayant trouvé l'unique occurrence
  const r = classifyQuote(li13, 954, 'Cette créature peut se déplacer en creusant un tunnel dans le sol meuble.', findCross)
  assert.equal(r.status, 'LOW')
  assert.match(r.reason, /texte trouvé en ZI 2 l\.68/)
})

test('citation absente ici et nulle part ailleurs → LOW, "aucune occurrence"', () => {
  const li = buildIndex(['Rien à voir avec la citation cherchée.'])
  const r = classifyQuote(li, 1, 'Une phrase suffisamment longue pour être une ancre verbatim valide.', () => null)
  assert.equal(r.status, 'LOW')
  assert.equal(r.reason, 'aucune occurrence')
})

test('citation juste à la ligne citée → OK, silencieux', () => {
  const li = buildIndex(['avant', 'Une phrase suffisamment longue pour être une ancre verbatim valide.', 'après'])
  const r = classifyQuote(li, 2, 'Une phrase suffisamment longue pour être une ancre verbatim valide.', () => null)
  assert.equal(r.status, 'OK')
})

test('citation présente mais à une AUTRE ligne du MÊME chapitre → DRIFT (réparable --apply)', () => {
  const li = buildIndex(['avant', 'Une phrase suffisamment longue pour être une ancre verbatim valide.', 'après'])
  const r = classifyQuote(li, 3, 'Une phrase suffisamment longue pour être une ancre verbatim valide.', () => null)
  assert.equal(r.status, 'DRIFT')
  assert.equal(r.foundStart, 2)
})

test('citation dupliquée (occurrences multiples) → MEDIUM, jamais auto-résolu', () => {
  const li = buildIndex([
    'Une phrase suffisamment longue pour être une ancre verbatim valide.',
    'x',
    'Une phrase suffisamment longue pour être une ancre verbatim valide.',
  ])
  const r = classifyQuote(li, 1, 'Une phrase suffisamment longue pour être une ancre verbatim valide.', () => null)
  assert.equal(r.status, 'MEDIUM')
  assert.deepEqual(r.candidates, [1, 3])
})

// ---------- scan() bout en bout (docs/raw temporaire + chapitre `7` forgé du premier livre, patron check-refs.test.mjs) ----------

test('scan() : citation juste → silencieuse (pas de ligne LOW, pas dans lowRows)', () => {
  const md = `Une note.\n> « ${PHRASE} »\n> \`${LIVRE} 7 l.9\`\n`
  withTempRawDir(md, (dir) => {
    const r = scan(dir, { ...BANC })
    assert.equal(r.tally.OK, 1)
    assert.equal(r.tally.LOW, 0)
    assert.equal(r.lowRows.length, 0)
  })
})

test('scan() : citation introuvable dans le chapitre cité → LOW, alimente lowRows (unité du cliquet)', () => {
  const md = `Une note.\n> « Une phrase qui n'existe nulle part dans ce chapitre source. »\n> \`${LIVRE} 7 l.9\`\n`
  withTempRawDir(md, (dir, relatif) => {
    const r = scan(dir, { ...BANC })
    assert.equal(r.tally.LOW, 1)
    assert.equal(r.lowRows.length, 1)
    assert.equal(basename(r.lowRows[0].fichier), 'fixture.md', 'le site NOMME la fiche où la réf est lue')
    assert.equal(r.lowRows[0].fichier, `${dir.split('\\').join('/')}/${relatif}`, 'chemin de la fiche depuis la racine du balayage, CŒUR COMPRIS, en séparateurs /')
    assert.equal(r.lowRows[0].full, `${LIVRE} 7 l.9`, 'et la RÉF CITÉE telle qu’écrite')
    assert.deepEqual(sitesLow(r.lowRows), [{ fichier: r.lowRows[0].fichier, ref: `${LIVRE} 7 l.9` }])
  })
})

test('scan() : citation présente mais à une autre ligne du chapitre cité → DRIFT (réparable, jamais silencieux)', () => {
  const md = `Une note.\n> « ${PHRASE} »\n> \`${LIVRE} 7 l.3\`\n`
  withTempRawDir(md, (dir) => {
    const r = scan(dir, { ...BANC })
    assert.equal(r.tally.DRIFT, 1)
    assert.equal(r.tally.OK, 0)
  })
})

// ---------- cliquet NOMINATIF (mêmes primitives que check-code-refs.mjs / citation-graphy-guard.mjs) ----------

test('écart : un site ❌ LOW hors du stock est NEUF, une entrée sans site est SOLDÉE, les deux nommés', () => {
  const { neuves, perimees } = ecartDuVolet({
    sites: sitesLow([{ fichier: 'docs/raw/4e/bestiaire.md', full: 'ZI 13 l.954' }]),
    stock: [{ fichier: 'docs/raw/4e/magie.md', ref: `${LIVRE} 6 l.5`, occurrence: 1 }],
    ou: 'reanchor-low-stock.json',
  })
  assert.equal(neuves.length, 1)
  assert.match(neuves[0], /docs\/raw\/[\w-]+\/bestiaire\.md :: ZI 13 l\.954 :: 1 — site NEUF/)
  assert.match(neuves[0], /CLIQUET:/)
  assert.equal(perimees.length, 1)
  assert.match(perimees[0], /docs\/raw\/[\w-]+\/magie\.md/)
  assert.match(perimees[0], /entrée SOLDÉE/)
})

test('écart : deux sites de la MÊME réf dans la MÊME fiche se distinguent par leur OCCURRENCE', () => {
  const sites = sitesLow([
    { fichier: 'docs/raw/4e/bestiaire.md', full: 'ZI 13 l.954' },
    { fichier: 'docs/raw/4e/bestiaire.md', full: 'ZI 13 l.954' },
  ])
  const stock = [
    { fichier: 'docs/raw/4e/bestiaire.md', ref: 'ZI 13 l.954', occurrence: 1 },
    { fichier: 'docs/raw/4e/bestiaire.md', ref: 'ZI 13 l.954', occurrence: 2 },
  ]
  const couvert = ecartDuVolet({ sites, stock, ou: 'reanchor-low-stock.json' })
  assert.deepEqual([couvert.neuves, couvert.perimees], [[], []], 'deux entrées d’occurrences distinctes couvrent les deux sites')
  const { neuves } = ecartDuVolet({ sites, stock: stock.slice(0, 1), ou: 'reanchor-low-stock.json' })
  assert.equal(neuves.length, 1, 'le second site n’est pas couvert par l’entrée du premier')
})

// ---------- auto-cohérence sur le VRAI Atlas (le cliquet vaut pour de vrai, pas seulement en fixture) ----------

test('régime ZÉRO-TOLÉRANCE (#1898) : le VRAI Atlas n’a aucun site ❌ LOW, et reanchor-low-stock.json reste ABSENT', () => {
  // Le balayage se joue DANS la porte du Source, au lecteur de tous les livres extraits (`violationsDuLecteur`).
  const ZERO = ['DRIFT', 'MEDIUM', 'NO-SOURCE']
  const ecarts = violationsDuLecteur((lecteur) => {
    const r = scan(RAWDIR, { lecteur })
    return [
      // réf ❌ LOW : la citation est introuvable à la ligne annoncée.
      ...sitesLow(r.lowRows).map((x) => `LOW ${x.fichier} :: ${x.ref}`),
      ...regenerations(r.lowRows).flatMap((x) => {
        const ecart = ecartDeRegeneration(x, texteEnPlace(x.chemin))
        return ecart === null ? [] : [`régénération ${x.chemin} : ${JSON.stringify(ecart)}`]
      }),
      // #2199 : la citation à réf EN TÊTE se lit aussi — aucune dérive, aucune ambiguïté, aucune réf nue sans chapitre.
      ...ZERO.filter((statut) => r.tally[statut] !== 0).map((statut) => `${statut} : ${r.tally[statut]}`),
      ...r.sections.flatMap((x) => x.rows.filter((w) => ZERO.includes(w.status)).map((w) => `${x.file} ${w.full} ${w.status} ${w.detail}`)),
    ]
  })
  assert.deepEqual(ecarts, [])
})

// ---------- citation à réf EN TÊTE (#2199) : `> **Verbatim** (l.X) : « … »`, `LDB 59 l.43 : « … »` ----------

test('citationsEnTete : la réf qui PRÉCÈDE « : « » porte la citation, nue ou à sigle, en groupe ou avec libellé', () => {
  const vu = (l, suite) => citationsEnTete(l, suite).map((c) => [c.ecrit, c.abbr, c.ch, c.depart, c.citation.trim()])
  assert.deepEqual(vu('> **Verbatim** (l.24) : « Pour lancer un Sort. »'), [['l.24', null, null, 24, 'Pour lancer un Sort.']])
  assert.deepEqual(vu(`> Verbatim ${LIVRE} 59 l.43 : « Marchandage est couramment utilisé »`), [[`${LIVRE} 59 l.43`, LIVRE, '59', 43, 'Marchandage est couramment utilisé']])
  assert.deepEqual(vu(`> **Verbatim Sort** (\`${LIVRE} 47 l.15\`) : « Pour chaque +2 DR »`), [[`${LIVRE} 47 l.15`, LIVRE, '47', 15, 'Pour chaque +2 DR']])
  assert.deepEqual(vu('> **Verbatim** (l.160, l.162) : « Premier. » / « Second. »').map((c) => [c[3], c[4]]), [[160, 'Premier.'], [162, 'Second.']])
  assert.deepEqual(vu('> **Verbatim** *Silence* (l.349 → l.351) : « Début » … « fin. »').map((c) => [c[3], c[4]]), [[349, 'Début'], [351, 'fin.']])
  assert.deepEqual(vu('> **Verbatim** (l.205, *Bourbier vivant*) : « Tant qu’il est pris. »').map((c) => c[3]), [205])
  assert.deepEqual(vu('(`VDM 02 l.5`, l.7) : « Bien entendu »').map((c) => [c.slice(1, 4), c[4]].flat()), [['VDM', '02', 5, 'Bien entendu']])
  assert.deepEqual(vu(`> ${LIVRE} 61 l.4 : « Le nombre de Points`, ['> d’Encombrement est »']).map((c) => c[4]), ['Le nombre de Points d’Encombrement est'])
  assert.deepEqual(vu('(`EDO 12 l.81` : « \\| Wellentag \\| 1 \\| »)').map((c) => c[4]), ['| Wellentag | 1 |'], 'le `\\|` de cellule est le `|` cité')
  assert.deepEqual(vu(`- CC : ${LIVRE} 05 l.345 — « votre capacité »`).map((c) => [c[0], c[4]]), [[`${LIVRE} 05 l.345`, 'votre capacité']], 'lien au tiret cadratin')
  assert.deepEqual(vu(`- \`${AUTRE} 07 l.11\` – « Une fois tous »`).map((c) => c[0]), [`${AUTRE} 07 l.11`], 'lien au tiret demi-cadratin')
  assert.deepEqual(vu('**6. Esquive à cheval -20 (l.184).** *« Lorsque vous chevauchez »*').map((c) => [c[0], c[4]]), [['l.184', 'Lorsque vous chevauchez']], 'titre gras puis citation en italique')
})

test('citationsEnTete : faux positifs écartés par la FORME — deux-points sans citation, citation AVANT la réf, ligne Implémente', () => {
  assert.deepEqual(citationsEnTete('> **Ruleset** (`VDM 02 l.5-7`) : VDM 02 propose des règles'), [], 'deux-points suivis de prose')
  assert.deepEqual(citationsEnTete(`> « Texte cité » (${LIVRE} 6 l.5) : commentaire`), [], 'la réf SUIT la citation : chemin `extractQuote`')
  assert.deepEqual(citationsEnTete(`- \`${LIVRE} 46\` (l.5-9) → \`miscast-mineure\``), [], 'ligne Implémente')
})

test('chapitre d’une réf nue : la réf à sigle de son paragraphe, sinon l’en-tête « Sources RAW » de sa section', () => {
  const lignes = ['## A', '', `**Sources RAW :** \`${LIVRE} 46 l.5-9\` · \`${LIVRE} 13 l.110\``, '', 'Prose `MDG 13 l.354-420` puis', 'la suite (l.418 : « x »)', '', '> **Verbatim** (l.7) : « y »', '## B', '> **Verbatim** (l.9) : « z »']
  assert.deepEqual(chapitreDuParagraphe(lignes, 5, 10), { abbr: 'MDG', ch: '13' })
  assert.equal(chapitreDuParagraphe(lignes, 7, 3), null)
  assert.deepEqual(chapitresDeLaSection(lignes, 7), [{ abbr: LIVRE, ch: '46' }, { abbr: LIVRE, ch: '13' }])
  assert.deepEqual(chapitresDeLaSection(lignes, 9), [], 'le titre `##` ferme la remontée')
})

test('scan() : réf au tiret décalée → DRIFT ; `(l.X).** *« … »*` décalée, chapitre de section → 🟡 à trancher', () => {
  withTempRawDir(`## S\n\n- CC : ${LIVRE} 05 l.5 — « ${CC} »\n`, (dir) => {
    const r = scan(dir, { ...BANC })
    assert.deepEqual([r.tally.DRIFT, r.sections[0]?.rows[0]?.found], [1, 12])
  })
  withTempRawDir(`## S\n\nle Combat monté (${LIVRE} 14 l.15).\n\n**6. Esquive à cheval -20 (l.4).** *« ${MONTE} »*\n`, (dir) => {
    const r = scan(dir, { ...BANC })
    assert.deepEqual([r.tally.DRIFT, r.tally.MEDIUM, r.sections[0]?.rows[0]?.found], [0, 1, 20], 'chapitre déduit de la section : signalé, jamais réparé')
  })
})

test('scan() : un lien DÉDUIT ne se répare jamais seul — 🟡 à trancher, porte rouge, fiche INCHANGÉE après --apply', () => {
  const cas = {
    'FP-a : titre derrière une PLAGE de synthèse, lien par simple blanc': `## Poursuite\n\n- Étapes de la poursuite (${LIVRE} 15 l.4-8) « ${POURSUITE} » : différence de M = DR bonus.\n`,
    'FP-b : réf nue, chapitre pris à une AUTRE réf de la section': `## Hémorragie\n\nMise à jour d'Aux Armes (${AUTRE} 07 l.3).\n\nAu livre de base (l.30) « ${HEMO} »\n`,
  }
  for (const [nom, md] of Object.entries(cas)) {
    withTempRawDir(md, (dir, relatif) => {
      const r = scan(dir, { ...BANC })
      assert.deepEqual([r.tally.DRIFT, r.tally.MEDIUM], [0, 1], nom)
      scan(dir, { ...BANC, apply: true })
      assert.equal(readFileSync(join(dir, relatif), 'utf8'), md, `${nom} : --apply n’écrit rien`)
    })
  }
  withTempRawDir(`## Hémorragie\n\nMise à jour d'Aux Armes (${AUTRE} 07 l.3).\n\nAu livre de base (${LIVRE} 16 l.30) « ${HEMO} »\n`, (dir) => {
    assert.equal(scan(dir, { ...BANC }).tally.OK, 1, 'témoin : la réf à sigle explicite reste juste')
  })
})

test('scan() : `> **Verbatim** (l.X)` nue, chapitre lu à l’en-tête — juste → OK, décalée → DRIFT réécrite par --apply, sans chapitre → NO-SOURCE', () => {
  const juste = `## S\n\n**Sources RAW :** \`${LIVRE} 7 l.9\`\n\n> **Verbatim** (l.9) : « ${PHRASE} »\n`
  withTempRawDir(juste, (dir) => {
    const r = scan(dir, { ...BANC })
    assert.equal(r.tally.OK, 1)
    assert.equal(r.tally.DRIFT, 0)
  })
  withTempRawDir(juste.replace('(l.9)', '(l.3)'), (dir, relatif) => {
    const r = scan(dir, { ...BANC })
    assert.equal(r.tally.DRIFT, 1, 'la citation n’est pas à la ligne annoncée')
    scan(dir, { ...BANC, apply: true })
    assert.match(readFileSync(join(dir, relatif), 'utf8'), /\(l\.9\) : «/)
  })
  withTempRawDir(`## S\n\n> **Verbatim** (l.9) : « ${PHRASE} »\n`, (dir) => {
    assert.equal(scan(dir, { ...BANC }).tally['NO-SOURCE'], 1)
  })
})

// ---------- --remap : carte de lignes EXACTE (#1739), continuations nues comprises ----------
// La carte est INJECTÉE (`carteDe`) : aucun diff git n'est lu. Le chapitre `075` forgé du tiers livre ne sert
// qu'aux bornes (46 lignes) ; les réfs n'y portent aucune citation — ce sont des réfs de SYNTHÈSE.

test('continuations : un `l.N` nu hérite de la réf qui le PRÉCÈDE sur sa ligne, jamais au-delà d’une cellule de table', () => {
  assert.deepEqual(continuations(`- \`${TIERS} 075 l.24\`, \`l.26\` — texte`).map((c) => [c.abbr, c.ch, c.depart]), [[TIERS, '075', 26]])
  assert.deepEqual(continuations(`| \`${TIERS} 075 l.24\` | \`l.26\` |`), [], 'autre cellule : aucun hôte')
  assert.deepEqual(continuations('- `l.26` seul'), [], 'sans réf qui précède : pas une réf')
  assert.deepEqual(continuations(`(\`${TIERS} 024 l.7-9\`, \`l.29-31\`)`).map((c) => c.full), ['l.29-31'])
  assert.deepEqual(continuations(`// ${TIERS} 075 l.10, l.24/26`).map((c) => c.full), ['l.24/26'], 'forme compacte portée par la continuation')
})

test('continuations : la forme `/NN l.` change de chapitre ; tout autre chiffre dans l’écart rend le rattachement INCERTAIN', () => {
  const sites = (ligne) => continuations(ligne).map((c) => [c.ch, c.depart, c.suffix, c.candidats?.map(({ abbr, ch }) => `${abbr} ${ch}`)])
  assert.deepEqual(sites(`// ${LIVRE} 18 l.298/20 l.90/20 l.25/51`), [['20', 90, '', undefined], ['20', 25, '/51', undefined]])
  assert.deepEqual(sites(`(${LIVRE} 37 l.17 ; 14 l.3, l.9)`), [['37', 3, '', [`${LIVRE} 37`, `${LIVRE} 14`]], ['37', 9, '', [`${LIVRE} 37`, `${LIVRE} 14`]]], 'incertitude héritée')
  assert.deepEqual(sites('VDM 03 l.4 ; Winds of Magic 07 l.30'), [['03', 30, '', ['VDM 03', 'VDM 07']]])
  assert.deepEqual(sites(`${LIVRE} 10 l.17–18, l.704`), [['10', 704, '', [`${LIVRE} 10`]]])
  assert.deepEqual(sites(`${LIVRE} 77 l.23 Nain 30, l.45`), [['77', 45, '', [`${LIVRE} 77`]]])
})

test('continuations : une SOURCE nommée dans l’écart (sigle, dossier `Source/`, VO) rend le rattachement INCERTAIN et entre aux candidats', () => {
  const candidats = (ligne) => continuations(ligne).map((c) => [c.depart, c.candidats?.map(({ abbr, ch }) => `${abbr} ${ch}`)])
  assert.deepEqual(candidats('MDG 12 l.432-433 / VO l.315-317'), [[315, ['MDG 12']]], 'la VO : l’hôte seul pour candidat')
  assert.deepEqual(candidats(`${LIVRE} 05 l.758-768 ; colonne gnome = NADJ (Nuits) « 15 - Le Peuple des Landes.md » l.99-104, puis l.105`),
    [[99, [`${LIVRE} 05`, 'NADJ 15']], [105, [`${LIVRE} 05`, 'NADJ 15']]], 'sigle suivi du numéro de son fichier, hérité par la suite de la ligne')
  assert.deepEqual(candidats(`${LIVRE} 18 l.30 ; Aux Armes (\`${DIR_AUTRE}/07 - MISES.md\` l.12)`), [[12, [`${LIVRE} 18`, `${AUTRE} 07`]]])
})


test('porterSite : un site INCERTAIN est rapporté si un chapitre candidat bouge sous lui, jamais réécrit ; laissé tel quel sinon', () => {
  const carteDe = (abbr, ch) => ch === '14' ? CARTE_FORGEE : ch === '37' ? (n) => ({ ligne: n }) : null
  const [incertain] = continuations(`(${LIVRE} 37 l.17 ; 14 l.3)`)
  assert.deepEqual(porterSite(incertain, carteDe), { raison: `rattachement incertain (${LIVRE} 37 ou ${LIVRE} 14)` })
  const [vo] = continuations('MDG 12 l.432-433 / VO l.315-317')
  assert.deepEqual(porterSite(vo, () => CARTE_FORGEE), { raison: 'rattachement incertain (MDG 12)' }, 'rapporté si MDG 12 bouge, jamais réécrit')
  assert.deepEqual(porterSite(vo, () => (n) => ({ ligne: n })), { change: false })
  const [immobile] = continuations('VDM 03 l.4 ; Winds of Magic 07 l.30')
  assert.deepEqual(porterSite(immobile, () => (n) => ({ ligne: n })), { change: false })
  const [multi] = continuations(`// ${LIVRE} 18 l.298/20 l.90`)
  assert.deepEqual(porterSite(multi, (abbr, ch) => ch === '20' ? CARTE_FORGEE : null), { texte: 'l.89', change: true })
})

// Carte forgée : l.24 → l.23 (une ligne ôtée avant), l.26 → l.25, l.30 supprimée, l.32 dans un hunk ambigu.
const CARTE_FORGEE = (n) => n === 30 ? { supprimee: true } : n === 32 ? { ambigue: true, candidates: [30, 31] } : { ligne: n - 1 }

test('--remap : réf directe ET continuation nue réécrites par la carte', () => {
  const md = `- \`${TIERS} 075 l.24\`, \`l.26\` — synthèse\n`
  withTempRawDir(md, (dir, relatif) => {
    const r = scan(dir, { ...BANC, remap: true, carteDe: () => CARTE_FORGEE })
    assert.deepEqual(r.nonRemappees, [])
    assert.equal(r.remappedTotal, 2)
    assert.equal(readFileSync(join(dir, relatif), 'utf8'), `- \`${TIERS} 075 l.23\`, \`l.25\` — synthèse\n`)
  })
})

test('--remap sur l’ATLAS : un suffixe mixte (plages et forme compacte) se porte numéro par numéro', () => {
  withTempRawDir(`- ${TIERS} 075 l.24-26/28-29 — synthèse\n`, (dir, relatif) => {
    const r = scan(dir, { ...BANC, remap: true, carteDe: () => CARTE_FORGEE })
    assert.deepEqual([r.nonRemappees, r.remappedTotal], [[], 1])
    assert.equal(readFileSync(join(dir, relatif), 'utf8'), `- ${TIERS} 075 l.23-25/27-28 — synthèse\n`)
  })
})

test('remapperRef : chaque numéro du suffixe est une ligne citée, plage, point ou forme compacte', () => {
  assert.deepEqual(remapperRef(CARTE_FORGEE, 24, '-26+28/29'), { texte: 'l.23-25+27/28', change: true })
  assert.deepEqual(remapperRef(CARTE_FORGEE, 24, '+30'), { raison: 'l.30 (ligne citée) : ligne supprimée' })
  assert.deepEqual(remapperRef(CARTE_FORGEE, 24, '-30'), { raison: 'l.30 (fin de plage) : ligne supprimée' })
})

test('--remap sur le CODE : réfs, plages, points et continuations portés en place ; une ligne supprimée est RAPPORTÉE', () => {
  const racine = mkdtempSync(join(tmpdir(), 'reanchor-code-'))
  try {
    const fichier = join(racine, 'regle.ts')
    writeFileSync(fichier, `// ${TIERS} 075 l.24-26, l.28 ; ${TIERS} 075 l.25+29\nconst ref = '${TIERS} 075 l.30'\n`)
    const r = remapperLesCitants({ racines: [racine], carteDe: () => CARTE_FORGEE })
    assert.equal(r.remappees, 3)
    assert.deepEqual(r.nonRemappees.map((n) => [basename(n.doc), n.ligne, n.full, n.detail]), [['regle.ts', 2, `${TIERS} 075 l.30`, 'l.30 : ligne supprimée']])
    assert.equal(readFileSync(fichier, 'utf8'), `// ${TIERS} 075 l.23-25, l.27 ; ${TIERS} 075 l.24+28\nconst ref = '${TIERS} 075 l.30'\n`)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

// ---------- rejeu de --remap (#4397) : le citant modifié se juge contre son texte HEAD ----------

test('--remap rejoué : lignes voisines de même gabarit, table de réfs consécutives, ligne insérée sans réf — rien de réécrit ni de rapporté', () => {
  // Chaque cas : texte HEAD, geste posé à la main après le premier passage, texte porté attendu.
  const CAS_DE_REJEU = [
    ['voisines.ts', `// ${TIERS} 075 l.24\n// ${TIERS} 075 l.25\n`, (t) => t, `// ${TIERS} 075 l.23\n// ${TIERS} 075 l.24\n`],
    ['table.md', `| a | ${TIERS} 075 l.33 |\n| a | ${TIERS} 075 l.34 |\n| a | ${TIERS} 075 l.35 |\n`, (t) => t, `| a | ${TIERS} 075 l.32 |\n| a | ${TIERS} 075 l.33 |\n| a | ${TIERS} 075 l.34 |\n`],
    ['inseree.ts', `// ${TIERS} 075 l.24\nconst a = 1\n`, (t) => t.replace('\n', '\n// note neuve\n'), `// ${TIERS} 075 l.23\n// note neuve\nconst a = 1\n`],
  ]
  const racine = mkdtempSync(join(tmpdir(), 'reanchor-gabarit-'))
  try {
    for (const [nom, head] of CAS_DE_REJEU) writeFileSync(join(racine, nom), head)
    const heads = new Map(CAS_DE_REJEU.map(([nom, head]) => [nom, head]))
    const passer = (citantDe) => remapperLesCitants({ racines: [racine], carteDe: () => CARTE_FORGEE, citantDe })
    assert.deepEqual(passer(() => null), { remappees: 6, nonRemappees: [] })
    for (const [nom, , geste] of CAS_DE_REJEU) writeFileSync(join(racine, nom), geste(readFileSync(join(racine, nom), 'utf8')))
    assert.deepEqual(passer((doc) => citantDeHead(heads.get(basename(doc)))), { remappees: 0, nonRemappees: [] })
    assert.deepEqual(CAS_DE_REJEU.map(([nom]) => readFileSync(join(racine, nom), 'utf8')), CAS_DE_REJEU.map(([, , , porte]) => porte))
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('--remap rejoué : une réf RAPPORTÉE se rapporte de nouveau tant qu’elle n’est pas corrigée, corrigée à la main elle se tait, rien n’est réécrit — CODE et ATLAS', () => {
  const voisines = `// ${TIERS} 075 l.24\n// ${TIERS} 075 l.30\n// ${TIERS} 075 l.32\n`
  const mixte = `// ${TIERS} 075 l.24 et ${TIERS} 075 l.30\n`
  const heads = new Map([['voisines.ts', voisines], ['mixte.ts', mixte]])
  const racine = mkdtempSync(join(tmpdir(), 'reanchor-rapportee-'))
  try {
    for (const [nom, head] of heads) writeFileSync(join(racine, nom), head)
    const passer = (citantDe) => remapperLesCitants({ racines: [racine], carteDe: () => CARTE_FORGEE, citantDe })
    const resume = (p) => [p.remappees, p.nonRemappees.map((n) => [basename(n.doc), n.ligne, n.full])]
    const rapportees = [['mixte.ts', 1, `${TIERS} 075 l.30`], ['voisines.ts', 2, `${TIERS} 075 l.30`], ['voisines.ts', 3, `${TIERS} 075 l.32`]]
    assert.deepEqual(resume(passer(() => null)), [2, rapportees])
    const portes = [`// ${TIERS} 075 l.23\n// ${TIERS} 075 l.30\n// ${TIERS} 075 l.32\n`, `// ${TIERS} 075 l.23 et ${TIERS} 075 l.30\n`]
    const lire = () => ['voisines.ts', 'mixte.ts'].map((nom) => readFileSync(join(racine, nom), 'utf8'))
    const rejeu = () => passer((doc) => citantDeHead(heads.get(basename(doc))))
    assert.deepEqual(resume(rejeu()), [0, rapportees], 'rejeu sans geste : les mêmes réfs, rien de réécrit')
    assert.deepEqual(lire(), portes)
    const corriges = [portes[0].replace('l.30', 'l.29'), portes[1].replace('l.30', 'l.29')]
    writeFileSync(join(racine, 'voisines.ts'), corriges[0])
    writeFileSync(join(racine, 'mixte.ts'), corriges[1])
    assert.deepEqual(resume(rejeu()), [0, [['voisines.ts', 3, `${TIERS} 075 l.32`]]], 'rejeu après correction : la seule réf non corrigée')
    assert.deepEqual(lire(), corriges)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
  const page = voisines.replace(/\/\/ /g, '- ')
  withTempRawDir(page, (dir, relatif) => {
    const fichier = join(dir, relatif)
    const passer = (citantDe) => scan(dir, { ...BANC, remap: true, carteDe: () => CARTE_FORGEE, citantDe })
    const resume = (p) => [p.remappedTotal, p.nonRemappees.map((n) => [n.ligne, n.full])]
    assert.deepEqual(resume(passer(() => null)), [1, [[2, `${TIERS} 075 l.30`], [3, `${TIERS} 075 l.32`]]])
    const porte = `- ${TIERS} 075 l.23\n- ${TIERS} 075 l.30\n- ${TIERS} 075 l.32\n`
    assert.deepEqual([resume(passer(() => citantDeHead(page))), readFileSync(fichier, 'utf8')], [[0, [[2, `${TIERS} 075 l.30`], [3, `${TIERS} 075 l.32`]]], porte])
    const corrige = porte.replace('l.30', 'l.29')
    writeFileSync(fichier, corrige)
    assert.deepEqual([resume(passer(() => citantDeHead(page))), readFileSync(fichier, 'utf8')], [[0, [[3, `${TIERS} 075 l.32`]]], corrige])
  })
})

test('--remap rejoué sur un BLOC de lignes retouchées : seule une réf sans ambiguïté (restée celle de SA ligne HEAD de même rang, que la passe n’écrit nulle part sur le bloc) est rapportée — CODE et ATLAS', () => {
  const nonPortable = [`const x = 1\n// Charge : ${TIERS} 075 l.30\n// Fuite : ${TIERS} 075 l.33\nconst y = 2\n`, [[2, `${TIERS} 075 l.30`]]]
  // Passe 1 : l.34 → l.33, l.35 → l.34, la valeur ÉCRITE sur Fuite est la valeur HEAD de Charge.
  const portable = [`const x = 1\n// Charge : ${TIERS} 075 l.34\n// Fuite : ${TIERS} 075 l.35\nconst y = 2\n`, []]
  const serie = [`// Voir ${TIERS} 075 l.34\n// Voir ${TIERS} 075 l.35\n// Voir ${TIERS} 075 l.36\n`, []]
  const gestes = {
    'corrigée en la valeur HEAD de la voisine': [nonPortable, (t) => t.replace(`Charge : ${TIERS} 075 l.30`, `Charge : ${TIERS} 075 l.33`).replace('Fuite :', 'Fuite (voir) :'), []],
    'restée HEAD, prose retouchée': [nonPortable, (t) => t.replace('Charge :', 'Charge (revue) :').replace('Fuite :', 'Fuite (voir) :'), [[2, `${TIERS} 075 l.30`, LIGNE_MODIFIEE]]],
    'bloc agrandi, sans ligne alignée': [nonPortable, (t) => t.replace(`Charge : ${TIERS} 075 l.30`, `Charge (revue) : ${TIERS} 075 l.30\n// Note : ${TIERS} 075 l.33`).replace('Fuite :', 'Fuite (voir) :'), []],
    'A. lignes permutées, prose retouchée': [portable, (t) => t.replace(`// Charge : ${TIERS} 075 l.33\n// Fuite : ${TIERS} 075 l.34`, `// Fuite (voir) : ${TIERS} 075 l.34\n// Charge (voir) : ${TIERS} 075 l.33`), []],
    'B. 1re ligne remplacée, 2e retouchée en tête': [portable, (t) => t.replace(`// Charge : ${TIERS} 075 l.33\n// Fuite : ${TIERS} 075 l.34`, `// Fuite (voir) : ${TIERS} 075 l.34\n// Note neuve`), []],
    // Chaque ligne portée égale la ligne HEAD suivante : une retouche fait l'ÉGALITÉ d'images, alignée sur HEAD.
    'série décalée, 1re ligne retouchée': [serie, (t) => t.replace(`// Voir ${TIERS} 075 l.33`, `// Voir aussi ${TIERS} 075 l.33`), []],
  }
  const obtenus = {}, attendus = {}
  for (const [nom, [[head, passe1], geste, attendu]] of Object.entries(gestes)) {
    attendus[`CODE — ${nom}`] = attendus[`ATLAS — ${nom}`] = [0, attendu, true]
    const racine = mkdtempSync(join(tmpdir(), 'reanchor-bloc-'))
    try {
      const fichier = join(racine, 'regle.ts')
      writeFileSync(fichier, head)
      const passer = (citantDe) => remapperLesCitants({ racines: [racine], carteDe: () => CARTE_FORGEE, citantDe })
      assert.deepEqual(passer(() => null).nonRemappees.map((n) => [n.ligne, n.full]), passe1)
      const arbre = geste(readFileSync(fichier, 'utf8'))
      writeFileSync(fichier, arbre)
      const r = passer(() => citantDeHead(head))
      obtenus[`CODE — ${nom}`] = [r.remappees, r.nonRemappees.map((n) => [n.ligne, n.full, n.detail]), readFileSync(fichier, 'utf8') === arbre]
    } finally {
      rmSync(racine, { recursive: true, force: true })
    }
    const page = head.replace(/\/\/ /g, '- ')
    withTempRawDir(page, (dir, relatif) => {
      const fichier = join(dir, relatif)
      const passer = (citantDe) => scan(dir, { ...BANC, remap: true, carteDe: () => CARTE_FORGEE, citantDe })
      assert.deepEqual(passer(() => null).nonRemappees.map((n) => [n.ligne, n.full]), passe1)
      const arbre = geste(readFileSync(fichier, 'utf8').replace(/^- /gm, '// ')).replace(/^\/\/ /gm, '- ')
      writeFileSync(fichier, arbre)
      const r = passer(() => citantDeHead(page))
      obtenus[`ATLAS — ${nom}`] = [r.remappedTotal, r.nonRemappees.map((n) => [n.ligne, n.full, n.detail]), readFileSync(fichier, 'utf8') === arbre]
    })
  }
  assert.deepEqual(obtenus, attendus)
})

test('--remap : une retouche qui reproduit le texte HEAD d’une AUTRE ligne n’est jamais réécrite — sa réf corrigée se tait, la ligne intacte se porte', () => {
  const racine = mkdtempSync(join(tmpdir(), 'reanchor-retouche-'))
  try {
    writeFileSync(join(racine, 'regle.ts'), `// ${TIERS} 075 l.41\n// ${TIERS} 075 l.41\n`)
    const r = remapperLesCitants({ racines: [racine], carteDe: () => CARTE_FORGEE, citantDe: () => citantDeHead(`// ${TIERS} 075 l.40\n// ${TIERS} 075 l.41\n`) })
    assert.deepEqual([r.remappees, r.nonRemappees], [1, []])
    assert.equal(readFileSync(join(racine, 'regle.ts'), 'utf8'), `// ${TIERS} 075 l.41\n// ${TIERS} 075 l.40\n`)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('--remap : un citant qui apparie AUTANT de lignes à HEAD qu’à l’image portée ne tranche pas — rien n’est réécrit, la réf restée celle de HEAD est rapportée', () => {
  const racine = mkdtempSync(join(tmpdir(), 'reanchor-egalite-'))
  try {
    const arbre = `// ${TIERS} 075 l.24\n// ${TIERS} 075 l.23\n`
    writeFileSync(join(racine, 'regle.ts'), arbre)
    const r = remapperLesCitants({ racines: [racine], carteDe: () => CARTE_FORGEE, citantDe: () => citantDeHead(`// ${TIERS} 075 l.24\n// ${TIERS} 075 l.24\n`) })
    assert.deepEqual([r.remappees, r.nonRemappees.map((n) => [n.ligne, n.full, n.detail])], [0, [[1, `${TIERS} 075 l.24`, LIGNE_MODIFIEE]]])
    assert.equal(readFileSync(join(racine, 'regle.ts'), 'utf8'), arbre)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('--remap sur un citant modifié pas encore porté : ses lignes HEAD se portent, la ligne ajoutée reste', () => {
  const racine = mkdtempSync(join(tmpdir(), 'reanchor-avant-'))
  try {
    const head = `// ${TIERS} 075 l.24\n// ${TIERS} 075 l.25\n`
    writeFileSync(join(racine, 'regle.ts'), `${head}// note neuve\n`)
    const r = remapperLesCitants({ racines: [racine], carteDe: () => CARTE_FORGEE, citantDe: () => citantDeHead(head) })
    assert.deepEqual(r, { remappees: 2, nonRemappees: [] })
    assert.equal(readFileSync(join(racine, 'regle.ts'), 'utf8'), `// ${TIERS} 075 l.23\n// ${TIERS} 075 l.24\n// note neuve\n`)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('--remap rejoué sur le CODE : premier passage porté, rejeu sans réécriture ni rapport, ligne retouchée à la main RAPPORTÉE', () => {
  const racine = mkdtempSync(join(tmpdir(), 'reanchor-rejeu-'))
  try {
    const fichier = join(racine, 'regle.ts')
    const head = `// ${TIERS} 075 l.24-26, l.28\nconst ref = '${TIERS} 075 l.31'\n// ${TIERS} 075 l.40\n`
    const porte = `// ${TIERS} 075 l.23-25, l.27\nconst ref = '${TIERS} 075 l.30'\n// ${TIERS} 075 l.39\n`
    writeFileSync(fichier, head)
    const passer = (citantDe) => remapperLesCitants({ racines: [racine], carteDe: () => CARTE_FORGEE, citantDe })
    assert.deepEqual(passer(() => null), { remappees: 4, nonRemappees: [] })
    assert.equal(readFileSync(fichier, 'utf8'), porte)
    const rejeu = () => passer(() => citantDeHead(head))
    assert.deepEqual(rejeu(), { remappees: 0, nonRemappees: [] }, 'rejeu : rien de réécrit ni de rapporté')
    assert.equal(readFileSync(fichier, 'utf8'), porte)
    const retouche = porte.replace(`// ${TIERS} 075 l.39`, `// ${TIERS} 075 l.40, revue`)
    writeFileSync(fichier, retouche)
    const r = rejeu()
    assert.deepEqual([r.remappees, r.nonRemappees.map((n) => [basename(n.doc), n.ligne, n.full, n.detail])], [0, [['regle.ts', 3, `${TIERS} 075 l.40`, LIGNE_MODIFIEE]]])
    assert.equal(readFileSync(fichier, 'utf8'), retouche)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('--remap rejoué sur l’ATLAS : premier passage porté, rejeu sans réécriture ni rapport, ligne retouchée à la main RAPPORTÉE', () => {
  const head = `- \`${TIERS} 075 l.24\`, \`l.26\` — synthèse\n`
  const porte = `- \`${TIERS} 075 l.23\`, \`l.25\` — synthèse\n`
  withTempRawDir(head, (dir, relatif) => {
    const fichier = join(dir, relatif)
    const passer = (citantDe) => scan(dir, { ...BANC, remap: true, carteDe: () => CARTE_FORGEE, citantDe })
    assert.deepEqual([passer(() => null).remappedTotal, readFileSync(fichier, 'utf8')], [2, porte])
    const rejeu = () => passer(() => citantDeHead(head))
    const r = rejeu()
    assert.deepEqual([r.remappedTotal, r.nonRemappees, readFileSync(fichier, 'utf8')], [0, [], porte], 'rejeu : rien de réécrit ni de rapporté')
    writeFileSync(fichier, `- \`${TIERS} 075 l.24\`, \`l.25\` — synthèse revue\n`)
    const retouche = rejeu()
    assert.deepEqual([retouche.remappedTotal, retouche.nonRemappees.map((n) => [n.ligne, n.full, n.detail])], [0, [[1, `${TIERS} 075 l.24`, LIGNE_MODIFIEE]]])
    assert.equal(readFileSync(fichier, 'utf8'), `- \`${TIERS} 075 l.24\`, \`l.25\` — synthèse revue\n`)
  })
})

test('--apply et --remap modifient les fiches et signalent les références périmées du catalogue', () => {
  const md = `## S\n\n- CC : ${LIVRE} 05 l.5 — « ${CC} »\n\n- ${TIERS} 075 l.24 — synthèse\n`
  const nomCatalogue = 'catalogue-fixture.md'
  avecAtlasFixture({ 'fixture.md': md, [nomCatalogue]: md }, (dir, coeur) => {
    const catalogue = `${coeur}/${nomCatalogue}`
    const catalogues = () => new Map([[catalogue, md]])
    const r = scan(dir, { catalogues, lecteur: LECTEUR_DU_CORPUS, apply: true, remap: true, carteDe: () => CARTE_FORGEE })
    assert.deepEqual([r.tally.DRIFT, r.appliedTotal, r.remappedTotal], [2, 1, 1])
    assert.deepEqual(r.nonRemappees.map(({ doc, full }) => [basename(doc), full]), [[nomCatalogue, `${TIERS} 075 l.24`]])
    assert.equal(readFileSync(join(dir, coeur, 'fixture.md'), 'utf8'), md.replace('l.5 ', 'l.12 ').replace('l.24', 'l.23'))
    assert.equal(readFileSync(join(dir, catalogue), 'utf8'), md)
    const apres = scan(dir, { catalogues, lecteur: LECTEUR_DU_CORPUS })
    assert.equal(apres.tally.DRIFT, 1)
    const [rapport] = rendre(apres).values()
    assert.match(rapport, /DRIFT .*corriger les références de catalogue dans leur source/)
    assert.doesNotMatch(rapport, /--apply/)
  })
})

test('--remap : une réf vers une ligne SUPPRIMÉE ou AMBIGUË est RAPPORTÉE avec son site, jamais réécrite', () => {
  const md = `- \`${TIERS} 075 l.30\`, \`l.32\` — synthèse\n`
  withTempRawDir(md, (dir, relatif) => {
    const r = scan(dir, { ...BANC, remap: true, carteDe: () => CARTE_FORGEE })
    assert.deepEqual(r.nonRemappees.map((n) => [basename(n.doc), n.ligne, n.full, n.detail]), [
      ['fixture.md', 1, `${TIERS} 075 l.30`, 'l.30 : ligne supprimée'],
      ['fixture.md', 1, 'l.32', 'l.32 : hunk ambigu, candidates l.30/31'],
    ])
    assert.equal(r.remappedTotal, 0)
    assert.equal(readFileSync(join(dir, relatif), 'utf8'), md)
  })
})

test('--remap : une réf dont le chapitre n’a PAS de carte (absent de HEAD) est RAPPORTÉE, jamais passée sous silence', () => {
  const md = `- \`${TIERS} 075 l.24\`, \`l.26\` — synthèse\n`
  withTempRawDir(md, (dir, relatif) => {
    const r = scan(dir, { ...BANC, remap: true, carteDe: () => null })
    assert.deepEqual(r.nonRemappees.map((n) => [n.full, n.detail]), [
      [`${TIERS} 075 l.24`, 'chapitre absent de HEAD'],
      ['l.26', 'chapitre absent de HEAD'],
    ])
    assert.equal(readFileSync(join(dir, relatif), 'utf8'), md)
  })
})
