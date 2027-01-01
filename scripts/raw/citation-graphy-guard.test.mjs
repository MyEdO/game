// Test du garde `citation-graphy-guard` (node --test) : chaque classe est éprouvée sur des formes
// NUES en arbre temporaire, les faux positifs plausibles (dates, ids composés) n'accrochent pas, et
// le VRAI dépôt est confronté aux classes à zéro et au stock des familles cliquetées.
// Lancé par `npm run test:raw`.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  scanGraphyViolations,
  scanDocsRawViolations,
  scanImplProseViolations,
  BOOK_NO_CHAPTER_RE,
  scanChDotViolations,
  scanBareFolioViolations,
  scanBookNoChapterSrcViolations,
  scanUnknownAbbrViolations,
  scanChapterBoundaryFolioViolations,
  scanFolioSrcViolations,
  scanMultiFolioSplitViolations,
  STOCK_PATH,
  scanTout,
  detecteChapitresCites,
  chapitresMalEcrits,
  cliquets,
  FAMILLES_CLIQUETEES,
  regenerations,
  scanSansSigleViolations,
} from './citation-graphy-guard.mjs'
import { CHAMPS_DE_CLE, CHAMPS_D_ECHEANCE } from '../guards/lib/stock.mjs'
import { ecartDeRegeneration, lireEntreesDeSite, texteEnPlace, texteRegenere } from '../guards/lib/stockDeSites.mjs'
import { BOOKS, allAbbrAlternation, chapterBoundaryRisk, siglesDeCoeur } from './_lib.mjs'
import { avecAtlasFixture, foliosForges } from './atlasFixture.mjs'
import { avecLivresForges } from './lib/livreForge.testkit.mjs'
import { gitDe } from '../test/gitDeBanc.mjs'
import { violationsDuLecteur } from '../source/porteDuSource.mjs'

// Des sigles RÉELS, pris au registre par leur RÉGIME (livre de cœur) — jamais recopiés : la classe se
// juge sur ce que la graphie VOIT, pas sur l'identité d'un livre. Résolveur PARTAGÉ avec les autres
// bancs (`siglesDeCoeur`, _lib.mjs) : il nomme sa cause quand le registre ne porte aucun cœur, et il
// les rend TOUS — juger le seul premier laisserait le cœur N+1 hors de la couverture du banc.
const SIGLES_COEUR = siglesDeCoeur()

// Géométrie de folios de BANC (`foliosForges`, lue par `avecLivresForges`), jamais celle du `Source/` du jour : 255 clôt le
// ch.48 et le ch.49 s'ouvre sur 256 (folio en fin de chapitre, classe i) ; 301 et 303 vivent au ch.65,
// le ch.64 ne porte que 300 (multi-folio à cheval, classe h) ; 338 et 343 vivent au même ch.85.
const FOLIOS_DE_BANC = { 48: [254, 255], 49: [256, 257], 64: [300], 65: [301, 303], 85: [338, 343] }
/** Ce que `juger` rend du VRAI dépôt, ses folios lus dans la porte du Source (`violationsDuLecteur`, `porteDuSource.mjs`). */
const auDepot = (juger) => violationsDuLecteur((lecteur) => [juger(lecteur)])[0]
const avecFolios = (fn) => avecLivresForges(foliosForges('LDB', FOLIOS_DE_BANC), fn)

function withTempSrcDir(content, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'graphy-guard-'))
  mkdirSync(join(dir, 'src'), { recursive: true })
  const file = join(dir, 'src', 'fixture.ts')
  writeFileSync(file, content, 'utf8')
  try { fn(join(dir, 'src')) } finally { rmSync(dir, { recursive: true, force: true }) }
}

test('graphie chapitre-relative simple (18-Traumatisme l.417) → détectée', () => {
  withTempSrcDir('// Faim (18-Traumatisme l.417-422) : sans nourriture ni boisson…\n', (srcDir) => {
    const v = scanGraphyViolations(srcDir)
    assert.equal(v.length, 1)
    assert.equal(v[0].row, 1)
    assert.match(v[0].text, /18-Traumatisme l\.417/)
  })
})

test('graphie abrégée (15-Dépl l.87) → détectée', () => {
  withTempSrcDir('// Sacrifier l\'Avantage (LDB 15-Dépl l.87)\n', (srcDir) => {
    const v = scanGraphyViolations(srcDir)
    assert.equal(v.length, 1)
  })
})

test('forme canonique LDB NN l.X (sans nom de chapitre) → silence', () => {
  withTempSrcDir('// Faim (LDB 18 l.337-343) : sans nourriture ni boisson…\n', (srcDir) => {
    const v = scanGraphyViolations(srcDir)
    assert.equal(v.length, 0)
  })
})

test('faux positif évité : une date ISO ne matche pas (chiffres des deux côtés du tiret)', () => {
  withTempSrcDir('// Décision utilisateur 2026-07-15 : reformulé après audit — l.42 mentionné ailleurs.\n', (srcDir) => {
    const v = scanGraphyViolations(srcDir)
    assert.equal(v.length, 0)
  })
})

test('faux positif évité : un id composé (ticket-42, variant-15) ne matche pas sans " l.<n>" collé', () => {
  withTempSrcDir("// Voir ticket-42 et variant-15 pour le contexte ; l.10 est une réf isolée sans lien.\n", (srcDir) => {
    const v = scanGraphyViolations(srcDir)
    assert.equal(v.length, 0)
  })
})

test('plusieurs fichiers, tous les CITANTS scannés (`EXTS_CITANTES`, fichiersCitants.mjs)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'graphy-guard-multi-'))
  mkdirSync(join(dir, 'src', 'sub'), { recursive: true })
  writeFileSync(join(dir, 'src', 'a.ts'), '// 07-Carrières l.45\n', 'utf8')
  writeFileSync(join(dir, 'src', 'sub', 'b.tsx'), '// 09-Compétences l.226\n', 'utf8')
  writeFileSync(join(dir, 'src', 'sub', 'c.json'), '{"note": "20-Maladies l.145"}\n', 'utf8')
  writeFileSync(join(dir, 'src', 'sub', 'e.mts'), '// 18-Traumatisme l.60\n', 'utf8')
  writeFileSync(join(dir, 'src', 'f.css'), '/* 14-Tests l.198 */\n', 'utf8')
  writeFileSync(join(dir, 'src', 'g.md'), '20-Maladies l.12\n', 'utf8')
  writeFileSync(join(dir, 'src', 'd.snap'), '// 20-Maladies l.999 (extension hors périmètre, ignorée)\n', 'utf8')
  try {
    const v = scanGraphyViolations(join(dir, 'src'))
    assert.equal(v.length, 6)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('node_modules, ignoré de git, non lu', () => {
  const dir = mkdtempSync(join(tmpdir(), 'graphy-guard-nm-'))
  mkdirSync(join(dir, 'src', 'node_modules'), { recursive: true })
  writeFileSync(join(dir, '.gitignore'), 'node_modules/\n', 'utf8')
  gitDe(dir)('init', '-q')
  writeFileSync(join(dir, 'src', 'node_modules', 'x.ts'), '// 18-Traumatisme l.417\n', 'utf8')
  try {
    const v = scanGraphyViolations(join(dir, 'src'))
    assert.equal(v.length, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// --- scans docs/raw (#434) : réf de livre sans chapitre (b) ; séparateur étranger au suffixe (k), deux corpus ---
// Les pages vivent SOUS un cœur : un Atlas est PARTITIONNÉ, et la couture refuse une page de règles
// posée à sa racine. Fabrique PARTAGÉE avec les autres bancs de lecteurs (`atlasFixture.mjs`).
const withTempRawDir = (files, fn) => avecAtlasFixture(files, (dir) => fn(dir), { prefixe: 'graphy-docs-' })

/** Réf de FIXTURE : `spec(s, 18, '417-422')` → « <s> 18 l.417-422 » (patron `spec` de `_lib.test.mjs`).
 *  SPÉCIMEN CONSTRUIT, jamais écrit en graphie canonique : ce fichier est lui-même balayé par les
 *  gardes de réf du dépôt, qui ne distinguent pas un spécimen de test d'une citation vivante. */
const spec = (sigle, ch, tail) => [sigle, String(ch), `l.${tail}`].join(' ')

// (k) #4397 : une ligne par graphie, la même dans les deux corpus. Le contrat est la liste EXACTE des séparateurs
// relevés : ce que `SUFFIXE_DE_LIGNE` lit (`/`, `-`), la réf d'un autre chapitre, une valeur après `:` et le `l.N`
// d'un fichier de code qui précède la réf de livre restent silencieux.
const lignesSeparateurs = (sigle) => [
  `Liste à virgule (${spec(sigle, 2, '651,710')})`,                        // 1  relevé
  `Liste à virgule espacée (${spec(sigle, 4, '91, 93, 95')})`,             // 2  relevé, une fois
  `Plage en demi-cadratin (${spec(sigle, 18, '417–422')})`,                // 3  relevé
  `Plage en cadratin (${spec(sigle, 18, '417—422')})`,                     // 4  relevé
  `Continuation nue (${spec(sigle, 5, '459')}, l.463,470)`,                // 5  relevé sur la continuation
  `Compacte et plage (${spec(sigle, 2, '651/710')}, ${spec(sigle, 18, '417-422')})`, // 6  silence
  `Autre chapitre (${spec(sigle, 85, '374')}, 16 l.7)`,                    // 7  silence
  `Valeur (${spec(sigle, 74, '43')} : 10 m)`,                              // 8  silence
  `\`creation.ts l.31, 62\` — ${spec(sigle, 4, '91')}`,                    // 9  silence
].join('\n') + '\n'
const SEPARATEURS_RELEVES = [[1, 'l.651,7'], [2, 'l.91, 9'], [3, 'l.417–4'], [4, 'l.417—4'], [5, 'l.463,4']]

test('(k) séparateur étranger au suffixe : relevé EXACTEMENT, citants et fiches', () => {
  for (const sigle of SIGLES_COEUR) {
    withTempSrcAndRawDir({ 'x.ts': lignesSeparateurs(sigle).replace(/^/gm, '// ') }, { 'combat.md': lignesSeparateurs(sigle) }, (srcDir, rawDir) => {
      const releves = scanTout(srcDir, ['.ts'], rawDir).separateurEtranger.map((v) => [v.fichier.split('/').pop(), v.row, v.ref])
      const attendu = (fichier) => SEPARATEURS_RELEVES.map(([row, ref]) => [fichier, row, ref])
      assert.deepEqual(releves, [...attendu('x.ts'), ...attendu('combat.md')], `livre de cœur ${sigle}`)
    })
  }
})

// (l) #4397 : une réf tient sur UNE ligne. Le contrat est la liste EXACTE des coupures relevées, sous marque de
// commentaire, de liste, ou nue ; une réf entière, un chapitre suivi d'autre chose que `l.N` et un nombre qui n'est
// pas un chapitre de livre restent silencieux.
const lignesCoupees = (sigle) => [
  `Coupée nue ${sigle} 08`,              // 1  relevé
  'l.258 suite',                         // 2
  `Coupée en commentaire (${sigle} ch.5`, // 3  relevé
  '// l.12)',                            // 4
  `Coupée en liste ${sigle} 12`,         // 5  relevé
  '- l.28-30',                           // 6
  `Entière (${spec(sigle, 4, '91')})`,   // 7  silence
  `Chapitre puis prose ${sigle} 08`,     // 8  silence
  'la ligne suivante',                   // 9
  'Un nombre nu 08',                     // 10 silence
  'l.3 ne suit aucun livre',             // 11
  `Coupée après le sigle ${sigle}`,      // 12 relevé
  ' * 62 l.270',                         // 13
  `Coupée avant ch. ${sigle}`,           // 14 relevé
  '// ch.13 l.471-473',                  // 15
  `Coupée en folio ${sigle} 09`,         // 16 relevé
  'p.12',                                // 17
  `Sigle puis prose ${sigle}`,           // 18 silence
  '62 pistoles',                         // 19
  `Après l. ${sigle} 12 l.`,             // 20 relevé
  '40 suite',                            // 21
  `Après p. ${sigle} 12 p.`,             // 22 relevé
  '40 suite',                            // 23
  `Après ch. ${sigle} ch.`,              // 24 relevé
  '12 l.40',                             // 25
  `Plage pendante ${sigle} 12 l.40-`,    // 26 relevé
  '45 suite',                            // 27
  `Liste pendante ${sigle} 12 l.40/`,    // 28 relevé
  '45 suite',                            // 29
  `Point pendant ${sigle} 12 l.40+`,     // 30 relevé
  '45 suite',                            // 31
  `Marque /** ${sigle}`,                 // 32 relevé
  '/** 12 l.40',                         // 33
  `Marque /// ${sigle}`,                 // 34 relevé
  '/// 12 l.40',                         // 35
  `Citation ${sigle}`,                   // 36 relevé
  '> 12 l.40',                           // 37
  `Cellule ${sigle}`,                    // 38 relevé
  '| 12 l.40 |',                         // 39
  `Numérotée ${sigle}`,                  // 40 relevé
  '2. 12 l.40',                          // 41
  `Entière puis tiret ${sigle} 12 l.40`, // 42 silence
  '-45 points',                          // 43
  `Entière puis barre ${sigle} 12 l.40`, // 44 silence
  '/45 suite',                           // 45
  `Livre nommé ${sigle}`,                // 46 silence
  '- 12 lances, l.5 du tableau',         // 47
].join('\n') + '\n'

test('(l) réf coupée par un saut de ligne : relevée EXACTEMENT, citants et fiches', () => {
  for (const sigle of SIGLES_COEUR) {
    withTempSrcAndRawDir({ 'x.ts': lignesCoupees(sigle) }, { 'combat.md': lignesCoupees(sigle) }, (srcDir, rawDir) => {
      const releves = scanTout(srcDir, ['.ts'], rawDir).refCoupee.map((v) => [v.fichier.split('/').pop(), v.row, v.ref])
      const attendu = (fichier) => [[fichier, 1, `${sigle} 08`], [fichier, 3, `${sigle} ch.5`], [fichier, 5, `${sigle} 12`], [fichier, 12, sigle], [fichier, 14, sigle], [fichier, 16, `${sigle} 09`],
        [fichier, 20, `${sigle} 12 l.`], [fichier, 22, `${sigle} 12 p.`], [fichier, 24, `${sigle} ch.`], [fichier, 26, `${sigle} 12 l.40-`],
        [fichier, 28, `${sigle} 12 l.40/`], [fichier, 30, `${sigle} 12 l.40+`], ...[32, 34, 36, 38, 40].map((n) => [fichier, n, sigle])]
      assert.deepEqual(releves, [...attendu('x.ts'), ...attendu('combat.md')], `livre de cœur ${sigle}`)
    })
  }
})

// (m) #3129 : une réf nomme son livre par son sigle. Le contrat est la liste EXACTE des réfs relevées ; une continuation
// `l.N`, un sigle interpolé, un champ entier et un titre VO déclaré au registre restent silencieux.
const lignesSansSigle = (sigle) => [
  `Seule (${spec('', 17, '33').trim()})`,                                   // 1  relevé
  `Continuation (${spec(sigle, 2, '65')} ; ${spec('', 85, '299').trim()})`, // 2  relevé
  `Titre d'un livre du registre (${spec('Middenheim', 39, '18-20')})`,       // 3  relevé
  `Zéro de tête (${spec('ch.', '09', '4')})`,                               // 4  relevé
  `Entière (${spec(sigle, 4, '91')}, l.95)`,                                // 5  silence
  `Interpolée (${spec('${livre}', 13, '6')})`,                              // 6  silence
  `{ ref: '${spec('', '029', '11').trim()}' }`,                              // 7  silence
  `Titre VO déclaré au registre (${spec('Enemy in Shadows Companion', '07', '3')})`, // 8  silence
].join('\n') + '\n'

test('(m) réf sans le sigle de son livre : relevée EXACTEMENT chez les citants', () => {
  for (const sigle of SIGLES_COEUR) {
    withTempSrcDir(lignesSansSigle(sigle), (srcDir) => {
      assert.deepEqual(scanSansSigleViolations(srcDir).map((v) => [v.row, v.ref]),
        [[1, spec('', 17, '33')], [2, spec('', 85, '299')], [3, spec('', 39, '18-20')], [4, spec('', '09', '4')]].map(([row, ref]) => [row, ref.trim()]), `livre de cœur ${sigle}`)
    })
  }
})

test('(m) le VRAI dépôt ne porte aucune réf sans sigle', () => {
  assert.deepEqual(scanSansSigleViolations().map((v) => `${v.fichier}:${v.row} ${v.ref}`), [])
})

test('docs/raw (b) : réf de livre SANS chapitre (AA l.4395, ADE II l.653) → détectée ; avec chapitre → silence', () => {
  withTempRawDir({
    'a.md': 'Art (Écriture) (AA l.3574)\n',
    'b.md': 'ogres : Langue Magick (ADE II l.653)\n',
    'ok.md': 'forme canonique `AA 13 l.3574` et `MSRC 16 l.104-118`\n',
  }, (raw) => {
    const v = scanDocsRawViolations(raw).filter((x) => x.kind === 'book-no-chapter')
    assert.equal(v.length, 2)
    assert.deepEqual(v.map((x) => x.fichier.split('/').pop()).sort(), ['a.md', 'b.md'])
  })
})

test('docs/raw (b) : TOUT livre de CŒUR est DANS la classe, au même titre ; EDO/EDOC & MSR/MSRC désambiguïsés', () => {
  const desambigues = ['EDOC l.101', 'EDO l.5', 'MSRC l.71', 'MSR l.9']
  withTempRawDir({
    'x.md': [...SIGLES_COEUR.map((s) => `${s} l.162`), ...desambigues].join('\n') + '\n',
  }, (raw) => {
    const kinds = scanDocsRawViolations(raw).filter((x) => x.kind === 'book-no-chapter').map((x) => x.text)
    assert.equal(kinds.length, SIGLES_COEUR.length + desambigues.length)
    for (const s of SIGLES_COEUR) assert.ok(kinds.some((t) => t.startsWith(`${s} l.162`)), `le livre de cœur ${s} échappe à la classe`)
  })
})

test('docs/raw (c) : nom de fichier de chapitre en backticks (`08 - Titre.md` l.89) → détecté ; réf nue → silence', () => {
  withTempRawDir({
    'a.md': '**Source :** ADE II `08 - Le theatre de la guerre.md` l.89-131.\n',
    'b.md': '**Source :** ADE II `09 - Annexe I.md` l.32-33.\n',
    'ok.md': 'forme canonique `ADE II 8 l.89-131`.\n',
  }, (raw) => {
    const v = scanDocsRawViolations(raw).filter((x) => x.kind === 'backtick-file')
    assert.equal(v.length, 2)
    assert.deepEqual(v.map((x) => x.fichier.split('/').pop()).sort(), ['a.md', 'b.md'])
  })
})

// COMPORTEMENT, jamais la formule : un test qui ré-écrit l'expression construisant la regex est une
// tautologie (il passe même si les deux côtés sont faux). On assert ce que la classe VOIT.
test('docs/raw (b) : la classe voit TOUT livre de cœur, un sigle PRÉFIXE d’un autre, et un sigle À ESPACE', () => {
  const vu = (s) => [...s.matchAll(BOOK_NO_CHAPTER_RE())].map((m) => m[1])
  for (const s of SIGLES_COEUR) {
    assert.deepEqual(vu(`${s} l.162`), [s])                           // un livre de cœur, comme les autres
    assert.equal(allAbbrAlternation().split('|').includes(s), true)
  }
  assert.deepEqual(vu('EDOC l.101'), ['EDOC'])                        // pas 'EDO' (tri par longueur)
  assert.deepEqual(vu('MSRC l.71'), ['MSRC'])                         // pas 'MSR'
  assert.deepEqual(vu('ADE II l.653'), ['ADE II'])                    // sigle à espace
  assert.deepEqual(vu('LDB 16 l.13'), [])                             // chapitre PRÉSENT → hors classe
  assert.deepEqual(vu('ADE2 l.65'), [])                               // graphie inconnue → invisible
})

test('docs/raw (b) : identité stricte (#585 lot B) — MDG canonique détecté, anciennes graphies ADEII/Midd invisibles (hors alternation)', () => {
  withTempRawDir({
    'mdg.md': 'Requins-taureaux (MDG l.812)\n',
    'adeii.md': 'ogres : Langue Magick (ADEII l.653)\n',
    'midd.md': 'Loup Blanc (Midd l.3)\n',
  }, (raw) => {
    const v = scanDocsRawViolations(raw).filter((x) => x.kind === 'book-no-chapter')
    assert.deepEqual(v.map((x) => x.fichier.split('/').pop()).sort(), ['mdg.md'])
  })
})

test('docs/raw : rapports (coverage/reconciliation/reanchor) et épreuves exclus des scans', () => {
  withTempRawDir({
    'coverage.md': 'AA l.4395\n',
    'reconciliation.md': 'AA l.4395\n',
    'reanchor.md': 'AA l.4395\n',
    'epreuve-x.md': 'AA l.4395\n',
    'combat.md': 'AA l.4395\n',
  }, (raw) => {
    const v = scanDocsRawViolations(raw)
    assert.equal(v.length, 1)
    assert.equal(v[0].fichier.split('/').pop(), 'combat.md')
  })
})

// --- scan (d) : prose d'état d'implémentation hors bloc de champ généré `**Implémente**` ---
test('docs/raw (d) singulier : « n\'est pas implémenté » / « non implémentée » hors champ → détecté', () => {
  withTempRawDir({
    'a.md': '## Sujet\n\nCe passage n\'est pas implémenté dans le moteur.\n',
    'b.md': '## Autre\n\nLa table n\'est pas encore implémentée côté code.\n',
  }, (raw) => {
    const v = scanImplProseViolations(raw)
    assert.equal(v.length, 2)
    assert.deepEqual(v.map((x) => x.fichier.split('/').pop()).sort(), ['a.md', 'b.md'])
  })
})

test('docs/raw (d) PLURIEL : « ne sont pas implémentés » (graphie qui échappait au regex historique) → détecté', () => {
  withTempRawDir({ 'a.md': '## Sujet\n\nCes effets ne sont pas implémentés.\n' }, (raw) => {
    assert.equal(scanImplProseViolations(raw).length, 1)
  })
})

test('docs/raw (d) : « non câblé / pas encore câblés » → détecté', () => {
  withTempRawDir({
    'a.md': '## X\n\nLe déclencheur est non câblé.\n',
    'b.md': '## Y\n\nCes triggers sont pas encore câblés.\n',
  }, (raw) => {
    assert.equal(scanImplProseViolations(raw).length, 2)
  })
})

test('docs/raw (d) : ligne DANS le bloc de champ généré `**Implémente**` → ignorée', () => {
  withTempRawDir({
    'a.md': '## Sujet\n\n**Implémente :** (non implémenté)\n- dette : #123\n\nProse RAW sans état.\n',
  }, (raw) => {
    assert.equal(scanImplProseViolations(raw).length, 0)
  })
})

test('docs/raw (d) : prose d\'état APRÈS la fin du bloc de champ (ligne vide) → détectée', () => {
  withTempRawDir({
    'a.md': '## Sujet\n\n**Implémente :** (non implémenté)\n\nCette règle n\'est pas implémentée par ailleurs.\n',
  }, (raw) => {
    const v = scanImplProseViolations(raw)
    assert.equal(v.length, 1)
    assert.match(v[0].text, /n'est pas implémentée/)
  })
})

test('docs/raw (d) : 00-index.md exclu (sa ligne de garde décrit le marqueur)', () => {
  withTempRawDir({
    '00-index.md': 'Le champ vaut `(non implémenté)` sinon — description du marqueur.\n',
    'combat.md': '## X\n\nCe passage n\'est pas implémenté.\n',
  }, (raw) => {
    const v = scanImplProseViolations(raw)
    assert.equal(v.length, 1)
    assert.equal(v[0].fichier.split('/').pop(), 'combat.md')
  })
})

test('docs/raw (d) : rapports (coverage/reconciliation/reanchor) et épreuves exclus', () => {
  withTempRawDir({
    'coverage.md': 'X n\'est pas implémenté\n',
    'reconciliation.md': 'X n\'est pas implémenté\n',
    'reanchor.md': 'X n\'est pas implémenté\n',
    'epreuve-x.md': 'X n\'est pas implémenté\n',
    'combat.md': '## S\n\nX n\'est pas implémenté\n',
  }, (raw) => {
    const v = scanImplProseViolations(raw)
    assert.equal(v.length, 1)
    assert.equal(v[0].fichier.split('/').pop(), 'combat.md')
  })
})

test('non-régression : le VRAI docs/raw/ du repo est à ZÉRO prose d\'état d\'implémentation (#487 suite, lot 1)', () => {
  const v = auDepot((lecteur) => scanImplProseViolations(undefined, lecteur))
  assert.deepEqual(
    v.map((x) => `${x.fichier}:${x.row}`),
    [],
    `prose(s) d'état d'implémentation survivante(s) :\n${v.map((x) => `  ${x.fichier}:${x.row}  ${x.text}`).join('\n')}`,
  )
})

test('non-régression : le VRAI docs/raw/ du repo est à ZÉRO graphie de fiche (#434 défaut 10)', () => {
  const v = auDepot((lecteur) => scanDocsRawViolations(undefined, lecteur))
  assert.deepEqual(
    v.map((x) => `${x.fichier}:${x.row}`),
    [],
    `graphie(s) de fiche survivante(s) :\n${v.map((x) => `  ${x.fichier}:${x.row}  [${x.kind}]  ${x.text}`).join('\n')}`,
  )
})

test('non-régression : le VRAI src/ du repo est à ZÉRO graphie chapitre-relative (#487 lot 1+2)', () => {
  const v = scanGraphyViolations()
  assert.deepEqual(
    v.map((x) => `${x.fichier}:${x.row}`),
    [],
    `graphie(s) chapitre-relative(s) survivante(s) :\n${v.map((x) => `  ${x.fichier}:${x.row}  ${x.text}`).join('\n')}`,
  )
})

// Le scan (g) — abréviation INCONNUE — était éprouvé sur FIXTURE seulement : sa « zéro tolérance »
// ne s'exerçait sur aucun fichier réel, et une graphie morte (`NADAJ`, 101 occurrences, #1279 Sf)
// a vécu des mois sans qu'aucune exécution ne la voie. Le VRAI `src/` entre donc au garde, comme
// les autres familles ci-dessus : pas de baseline — une abréviation hors `books.json` est une
// citation qui ne mène nulle part.
test('non-régression : le VRAI src/ du repo est à ZÉRO abréviation INCONNUE (#585 lot A, câblé #1279 Sf)', () => {
  const v = auDepot((lecteur) => scanUnknownAbbrViolations(undefined, undefined, undefined, lecteur))
  assert.deepEqual(
    v.map((x) => `${x.fichier}:${x.row} [${x.abbr}]`),
    [],
    `abréviation(s) hors books.json :\n${v.map((x) => `  ${x.fichier}:${x.row}  [${x.abbr}]  ${x.text}`).join('\n')}`,
  )
})


// --- (#585) scan (e) : ch. cosmétique ---
function withTempSrcAndRawDir(srcFiles, rawFiles, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'graphy-585-'))
  mkdirSync(join(dir, 'src'), { recursive: true })
  for (const [name, content] of Object.entries(srcFiles)) writeFileSync(join(dir, 'src', name), content, 'utf8')
  try {
    return withTempRawDir(rawFiles, (rawDir) => fn(join(dir, 'src'), rawDir))
  } finally { rmSync(dir, { recursive: true, force: true }) }
}

test('(e) ch. cosmétique : détecté en src (LDB ch.6) et en docs/raw (AA ch.7), forme sans ch. silencieuse', () => {
  withTempSrcAndRawDir(
    { 'x.ts': '// LDB ch.6 l.2 : forme déviante\n// LDB 6 l.2 : forme canonique, silence\n' },
    { 'combat.md': 'AA ch.7 l.4 déviant\nAA 7 l.4 canonique, silence\n' },
    (srcDir, rawDir) => {
      const v = scanChDotViolations(srcDir, ['.ts', '.tsx', '.json'], rawDir)
      assert.equal(v.length, 2)
      assert.deepEqual(v.map((x) => x.row).sort(), [1, 1])
    },
  )
})

test('(e) ch. cosmétique : rapports générés (coverage/reconciliation/reanchor) exclus des docs/raw', () => {
  withTempSrcAndRawDir({}, { 'coverage.md': 'AA ch.7 l.4\n' }, (srcDir, rawDir) => {
    assert.equal(scanChDotViolations(srcDir, ['.ts', '.tsx', '.json'], rawDir).length, 0)
  })
})

// --- portée des classes (f)/(h)/(i) : les fiches seules ; en `src/**`, la classe (j) voit toute réf au folio ---
test('(f)/(h)/(i) : un arbre src/ portant un folio nu, un multi-folio et un folio en fin de chapitre ne nourrit que (j)', () => {
  withTempSrcAndRawDir(
    { 'x.ts': '// Amphibie (LDB p.338) : folio nu\n// Mauvais œil (LDB 48 p.255) : folio en fin de chapitre\n// Outre à eau (LDB 64 p.301/303) : multi-folio à cheval\n' },
    {},
    (srcDir, rawDir) => avecFolios((lecteur) => {
      const passe = scanTout(srcDir, ['.ts', '.tsx', '.json'], rawDir, lecteur)
      assert.deepEqual(passe.bareFolio, [])
      assert.deepEqual(passe.chapterBoundaryFolio, [])
      assert.deepEqual(passe.multiFolioSplit, [])
      assert.deepEqual(passe.folioSrc.map((v) => v.ref), ['LDB p.338', 'LDB 48 p.255', 'LDB 64 p.301/303'])
    }),
  )
})

// --- (#585) scan (b) étendu à src ---
test('(b) étendu à src : réf de livre SANS chapitre détectée en .ts, forme avec chapitre silencieuse', () => {
  withTempSrcAndRawDir(
    { 'x.ts': '// EDOC l.172 : règle libre\n// EDOC 8 l.172 : forme canonique, silence\n' },
    {},
    (srcDir, rawDir) => {
      const v = scanBookNoChapterSrcViolations(srcDir, ['.ts', '.tsx', '.json'], rawDir)
      assert.equal(v.length, 1)
      assert.equal(v[0].row, 1)
    },
  )
})

// --- (#454 DoD) scans (b)/(f) étendus à docs/raw : la garde était auparavant AVEUGLE à ces fiches ---
test('(#454) (f) folio nu : détecté dans docs/raw (toute ligne, pas seulement commentaire/champ "ref"), forme chapitrée silencieuse', () => {
  withTempSrcAndRawDir(
    {},
    { 'combat.md': '**Source :** LDB p.339\n', 'ok.md': '**Source :** LDB 85 l.90\n' },
    (srcDir, rawDir) => {
      const v = scanBareFolioViolations(rawDir)
      assert.equal(v.length, 1)
      assert.equal(v[0].fichier.endsWith('combat.md'), true)
    },
  )
})

test('(#454) (f) folio nu : rapports générés (coverage/reconciliation/reanchor) et épreuves exclus de docs/raw', () => {
  withTempSrcAndRawDir({}, { 'coverage.md': 'LDB p.339\n' }, (srcDir, rawDir) => {
    assert.equal(scanBareFolioViolations(rawDir).length, 0)
  })
})

test('(#454) (b) étendu à docs/raw : réf de livre SANS chapitre détectée, forme avec chapitre silencieuse', () => {
  withTempSrcAndRawDir(
    {},
    { 'combat.md': 'EDOC l.172 : règle libre\n', 'ok.md': 'EDOC 8 l.172 : forme canonique, silence\n' },
    (srcDir, rawDir) => {
      const v = scanBookNoChapterSrcViolations(srcDir, ['.ts', '.tsx', '.json'], rawDir)
      assert.equal(v.length, 1)
      assert.equal(v[0].fichier.endsWith('combat.md'), true)
    },
  )
})

// --- (#585) scan (g) : abréviation INCONNUE (zéro tolérance, pas de baseline) ---
test('(g) abréviation inconnue : détectée nominativement, abréviation connue (LDB) silencieuse', () => {
  withTempSrcAndRawDir(
    { 'x.ts': '// RAW 16 l.105 : abréviation inventée\n// LDB 16 l.105 : abréviation connue, silence\n' },
    {},
    (srcDir, rawDir) => {
      const v = scanUnknownAbbrViolations(srcDir, ['.ts', '.tsx', '.json'], rawDir)
      assert.equal(v.length, 1)
      assert.equal(v[0].abbr, 'RAW')
    },
  )
})

test('(g) une fiche qui écrit un livre par son titre devant `NN l.X` est refusée ; un mot courant, un sigle et un livre sans sigle passent (#5089)', () => {
  const titre = BOOKS.find(([sigle]) => sigle === 'MCLB')[1].split('/')[1].split(' - ')[1].split(' ')[0]
  withTempSrcAndRawDir(
    {},
    { 'combat.md': `${titre} 5 l.10\nBout portant 14 l.40, voir 12 l.3, d'${siglesDeCoeur()[0]} 14 l.4, Winds of Magic 07 l.30\n` },
    (srcDir, rawDir) => {
      const v = scanUnknownAbbrViolations(srcDir, ['.ts'], rawDir)
      assert.deepEqual(v.map((x) => [x.row, x.abbr]), [[1, titre]])
    },
  )
})

test('(m) chapitre : le numéro écrit est celui du nom de fichier (#5097)', () => {
  const sigle = siglesDeCoeur()[0]
  const cites = detecteChapitresCites(`${sigle} 5 l.10, ${sigle} 05 l.10, ${sigle} 999 l.1`)
  assert.deepEqual(auDepot((lecteur) => chapitresMalEcrits(cites, lecteur)), [{ ref: `${sigle} 5`, attendu: '05' }])
})

test('non-régression : le dépôt écrit tout chapitre comme son fichier (#5097)', () => {
  assert.deepEqual(auDepot((lecteur) => chapitresMalEcrits(scanTout(undefined, undefined, undefined, lecteur).chapitreCite, lecteur)).map((x) => `${x.fichier}:${x.row} [${x.ref} → ${x.attendu}]`), [])
})

test('(g) abréviation inconnue : ancienne graphie ADEII (tout capitales) EST désormais une inconnue (identité stricte, #585 lot B) ; "Midd" reste hors format (casse mixte, invisible d\'UNKNOWN_ABBR_RE)', () => {
  withTempSrcAndRawDir(
    { 'x.ts': '// ADEII 5 l.10, Midd 3 l.4 : anciennes graphies, plus tolérées\n' },
    {},
    (srcDir, rawDir) => {
      const v = scanUnknownAbbrViolations(srcDir, ['.ts', '.tsx', '.json'], rawDir)
      assert.equal(v.length, 1)
      assert.deepEqual(v.map((x) => x.abbr), ['ADEII'])
    },
  )
})

// --- (#522 juge adversarial) scan (h) : multi-folios d'une fiche à cheval sur un AUTRE chapitre ---
test('(h) multi-folio en fiche : LDB 64 p.301/303 (folios hors du chapitre 64) → détecté', () => {
  withTempSrcAndRawDir({}, { 'combat.md': "**Source :** Contenant d'eau (Outre à eau/Seau, LDB 64 p.301/303)\n" }, (srcDir, rawDir) => avecFolios((lecteur) => {
    const v = scanMultiFolioSplitViolations(rawDir, lecteur)
    assert.equal(v.length, 1)
    assert.equal(v[0].row, 1)
    assert.equal(v[0].fichier.endsWith('combat.md'), true)
    // 301 et 303 résolvent au ch.65 du banc, pas au chapitre ÉCRIT (64) : tous deux fautifs.
    assert.deepEqual(v[0].folios, [{ folio: 301, ch: 65 }, { folio: 303, ch: 65 }])
  }))
})

test('(h) multi-folio en fiche : LDB 85 p.338-343 (même chapitre 85) → silence', () => {
  withTempSrcAndRawDir({}, { 'combat.md': '**Source :** Registre des Traits de créature (LDB 85 p.338-343)\n' }, (srcDir, rawDir) => avecFolios((lecteur) => {
    assert.deepEqual(scanMultiFolioSplitViolations(rawDir, lecteur), [])
  }))
})

test('(h) multi-folio : rapports générés (coverage/reconciliation/reanchor) et épreuves exclus des fiches', () => {
  withTempSrcAndRawDir({}, { 'coverage.md': 'LDB 64 p.301/303\n', 'epreuve-x.md': 'LDB 64 p.301/303\n' }, (srcDir, rawDir) => avecFolios((lecteur) => {
    assert.deepEqual(scanMultiFolioSplitViolations(rawDir, lecteur), [])
  }))
})

test('non-régression : le VRAI docs/raw/ du repo est à ZÉRO multi-folio à cheval sur un autre chapitre (#522)', () => {
  const v = auDepot((lecteur) => scanMultiFolioSplitViolations(undefined, lecteur))
  assert.deepEqual(
    v.map((x) => `${x.fichier}:${x.row}`),
    [],
    `multi-folio(s) fautif(s) survivant(s) :\n${v.map((x) => `  ${x.fichier}:${x.row}  ${JSON.stringify(x.folios)}  ${x.text}`).join('\n')}`,
  )
})

// --- (#454 juge adversarial) scan (i) : folio simple en fin de chapitre (AVERTISSEMENT cliqueté) ---
test('(i) chapterBoundaryRisk (pur, fixture synthétique) : dernier folio de N + N+1 ouvre sur X → risque', () => {
  const map = new Map([
    [10, [{ ch: 1, lo: 1, hi: 5 }]],
    [11, [{ ch: 1, lo: 6, hi: 10 }, { ch: 2, lo: 11, hi: 20 }]], // ch2 s'ouvre AUSSI sur 11 (même folio, contenu à cheval)
  ])
  assert.equal(chapterBoundaryRisk(map, 1, 11), true)
})

test('(i) chapterBoundaryRisk (pur) : N+1 ouvre sur X+1 (cas prouvé LDB 48→49 p.255→256) → risque', () => {
  const map = new Map([
    [10, [{ ch: 1, lo: 1, hi: 5 }]],
    [11, [{ ch: 1, lo: 6, hi: 10 }]],  // dernier folio du ch1 = 11
    [12, [{ ch: 2, lo: 11, hi: 20 }]], // ch2 s'ouvre sur 12 = X+1
  ])
  assert.equal(chapterBoundaryRisk(map, 1, 11), true)
})

test('(i) chapterBoundaryRisk (pur) : folio milieu de chapitre (pas le dernier) → pas de risque', () => {
  const map = new Map([
    [10, [{ ch: 1, lo: 1, hi: 5 }]],
    [11, [{ ch: 1, lo: 6, hi: 10 }]],
    [12, [{ ch: 2, lo: 11, hi: 20 }]],
  ])
  assert.equal(chapterBoundaryRisk(map, 1, 10), false)
})

test('(i) chapterBoundaryRisk (pur) : dernier folio de N mais N+1 s\'ouvre loin (X+5) → pas de risque', () => {
  const map = new Map([
    [10, [{ ch: 1, lo: 1, hi: 5 }]],
    [11, [{ ch: 1, lo: 6, hi: 10 }]],
    [16, [{ ch: 2, lo: 11, hi: 20 }]],
  ])
  assert.equal(chapterBoundaryRisk(map, 1, 11), false)
})

test('(i) scan : LDB 48 p.255 (dernier folio du ch.48, le ch.49 s\'ouvre sur 256) → détecté ; LDB 49 p.256 (premier folio du ch.49) → silence', () => {
  withTempSrcAndRawDir(
    {},
    { 'combat.md': 'Mauvais œil (LDB 48 p.255) forme fautive\nMauvais œil (LDB 49 p.256) forme corrigée\n' },
    (srcDir, rawDir) => avecFolios((lecteur) => {
      const v = scanChapterBoundaryFolioViolations(rawDir, lecteur)
      assert.equal(v.length, 1)
      assert.equal(v[0].row, 1)
      assert.equal(v[0].abbr, 'LDB')
      assert.equal(v[0].ch, 48)
      assert.equal(v[0].folio, 255)
    }),
  )
})

test('(i) scan : chaque fiche scannée est jugée à part (fautive détectée, corrigée silencieuse)', () => {
  withTempSrcAndRawDir(
    {},
    { 'combat.md': 'Mauvais œil (LDB 48 p.255) forme fautive\n', 'ok.md': 'Mauvais œil (LDB 49 p.256) forme corrigée\n' },
    (srcDir, rawDir) => avecFolios((lecteur) => {
      const v = scanChapterBoundaryFolioViolations(rawDir, lecteur)
      assert.equal(v.length, 1)
      assert.equal(v[0].fichier.endsWith('combat.md'), true)
    }),
  )
})

test('(i) scan : un folio suivi d\'un autre (LDB 48 p.255/256) n\'est pas un folio simple → silence', () => {
  withTempSrcAndRawDir(
    {},
    { 'combat.md': 'LDB 48 p.255/256 : suffixe multi-folio, jamais compté ici\n' },
    (srcDir, rawDir) => avecFolios((lecteur) => {
      assert.equal(scanChapterBoundaryFolioViolations(rawDir, lecteur).length, 0)
    }),
  )
})

test('(i) scan : un multi-folio (LDB 48 p.2550/2551) ne se relit pas tronqué en folio simple p.255 → silence', () => {
  withTempSrcAndRawDir(
    {},
    { 'combat.md': 'LDB 48 p.2550/2551 : le retour arrière lirait p.255\n' },
    (srcDir, rawDir) => avecFolios((lecteur) => {
      assert.deepEqual(scanChapterBoundaryFolioViolations(rawDir, lecteur), [])
    }),
  )
})

test('(#5573) la passe des fiches se juge PAR LECTEUR : le même Atlas, lu à deux géométries de folios, rend deux verdicts', () => {
  withTempSrcAndRawDir({}, { 'combat.md': 'Mauvais œil (LDB 48 p.255) forme fautive\n' }, (srcDir, rawDir) => {
    avecFolios((lecteur) => assert.equal(scanChapterBoundaryFolioViolations(rawDir, lecteur).length, 1))
    // 255 n'y clôt plus le ch.48 : aucun risque de fin de chapitre.
    avecLivresForges(foliosForges('LDB', { 48: [255, 256], 49: [257] }), (lecteur) => assert.deepEqual(scanChapterBoundaryFolioViolations(rawDir, lecteur), []))
  })
})

// --- (#585) stock NOMINATIF par SITE, cliqueté dans les deux sens (patron check-code-refs.mjs) ---
// Le verdict se lit par `cliquets`, la couture même de `main()` : une table recopiée ici ferait un
// cliquet muet dès qu'une famille s'ajoute à la garde.

test('stock ABSENT → tolérance ZÉRO : la régénération est au point fixe, et le VRAI repo ne porte aucun site cliqueté', () => {
  const passe = auDepot((lecteur) => scanTout(undefined, undefined, undefined, lecteur))
  for (const r of regenerations(passe)) assert.equal(ecartDeRegeneration(r, texteEnPlace(r.chemin)), null)
  const { neuves, perimees } = cliquets(passe, lireEntreesDeSite(STOCK_PATH))
  assert.deepEqual(neuves, [], `site(s) NEUF(s) :\n${neuves.join('\n')}`)
  assert.deepEqual(perimees, [], `entrée(s) SOLDÉE(s) :\n${perimees.join('\n')}`)
})

test('un site neuf sans `lot` est refusé ; différé par `--lot`, il écrit le stock sous le quoi de la garde', () => {
  const [r] = regenerations({ ...auDepot((lecteur) => scanTout(undefined, undefined, undefined, lecteur)), folioSrc: [{ fichier: 'src/neuf.ts', ref: 'LDB p.1' }] })
  const { refus } = texteRegenere(r, { enPlace: null, lot: null, date: null })
  assert.match(refus ?? '', /src\/neuf\.ts/)
  const { texte } = texteRegenere(r, { enPlace: null, lot: '#1', date: '2026-01-01' })
  assert.equal(JSON.parse(texte).quoi, r.horsCollections)
})

test('chaque entrée de graphy-stock.json nomme sa famille, son fichier, sa réf et son échéance', () => {
  const familles = new Set(FAMILLES_CLIQUETEES.map(({ famille }) => famille))
  for (const e of lireEntreesDeSite(STOCK_PATH)) {
    assert.equal(familles.has(e.famille), true, `famille inconnue de la garde : ${e.famille}`)
    for (const champ of [...CHAMPS_DE_CLE, ...CHAMPS_D_ECHEANCE]) {
      assert.ok(e[champ] !== undefined && e[champ] !== '', `entrée sans ${champ} : ${JSON.stringify(e)} — sans lot ni date, une ligne de stock est un régime, pas un cliquet`)
    }
  }
})

// --- (#1898) classe (j) : réf au FOLIO en `src/**`, TOUTE ligne, cliquet nominatif ---
// Formes NUES, arbre temporaire : la classe se juge sur ce qu'elle voit, jamais sur l'arbre du jour.
const FOLIO_SRC = {
  'tete.ts': '// Coup de grâce (LDB 47 p.244)\n',
  'fin.ts': 'const x = 1 // LDB 47 p.244\n',
  'titre.test.ts': "it('coup de grâce (LDB 47 p.244)', () => {})\n",
  'chaine.tsx': "const label = 'Coup de grâce (LDB 47 p.244)'\n",
  'champ.json': '{ "note": "Coup de grâce, LDB 47 p.244" }\n',
  'sans-chapitre.ts': 'const y = 2 // ACE p.220\n',
}

test('(j) réf au folio : commentaire de tête, de fin de ligne, titre de test, chaîne affichée, champ JSON, réf sans chapitre → une par site', () => {
  withTempSrcAndRawDir(FOLIO_SRC, {}, (srcDir) => {
    const v = scanFolioSrcViolations(srcDir)
    assert.deepEqual(
      v.map((x) => `${x.fichier.split('/').pop()}:${x.row} ${x.ref}`).sort(),
      [
        'chaine.tsx:1 LDB 47 p.244',
        'champ.json:1 LDB 47 p.244',
        'fin.ts:1 LDB 47 p.244',
        'sans-chapitre.ts:1 ACE p.220',
        'tete.ts:1 LDB 47 p.244',
        'titre.test.ts:1 LDB 47 p.244',
      ],
    )
  })
})

test('(j) réf au folio : une réf à la LIGNE n\'est pas une violation', () => {
  withTempSrcAndRawDir(
    { 'ok.ts': `const z = 3 // ${spec('LDB', 47, '120-125')}\nit('coup (${spec('ACE', 9, '14')})', () => {})\n` },
    {},
    (srcDir) => assert.deepEqual(scanFolioSrcViolations(srcDir), []),
  )
})

const entreeFolio = (fichier, ref) => ({ famille: 'folioSrc', fichier, ref, occurrence: 1, lot: '#1898', date: '2026-09-23' })

test('(j) cliquet : un site DU stock ne fait pas échouer, un site NEUF et une entrée SOLDÉE font échouer', () => {
  withTempSrcAndRawDir({ 'fin.ts': 'const x = 1 // LDB 47 p.244\n' }, {}, (srcDir, rawDir) => {
    const passe = scanTout(srcDir, ['.ts', '.tsx', '.json'], rawDir)
    const fichier = passe.folioSrc[0].fichier

    const couvert = cliquets(passe, [entreeFolio(fichier, 'LDB 47 p.244')])
    assert.deepEqual([couvert.neuves, couvert.perimees], [[], []])

    const neuf = cliquets(passe, [])
    assert.equal(neuf.neuves.length, 1)
    assert.match(neuf.neuves[0], /LDB 47 p\.244 :: 1 — site NEUF/)

    const solde = cliquets(passe, [entreeFolio(fichier, 'LDB 47 p.244'), entreeFolio(fichier, 'ACE p.220')])
    assert.deepEqual(solde.neuves, [])
    assert.equal(solde.perimees.length, 1)
    assert.match(solde.perimees[0], /ACE p\.220 :: 1 — entrée SOLDÉE/)
  })
})

// --- (#925) la PASSE UNIQUE nourrit les treize classes : un corpus jouet portant UNE ligne fautive
// par famille, UN seul `scanTout`, chaque détecteur voit la sienne. Un détecteur débranché de la
// passe rougit ici en nommant sa classe (le rapport du garde, lui, resterait muet sur elle).
const JOUET_SRC = [
  '// 18-Traumatisme l.417 : graphie chapitre-relative',                 // 1  graphy
  '// LDB ch.6 l.2 : ch. cosmétique',                                    // 2  chDot
  '// EDOC l.172 : réf de livre sans chapitre',                          // 3  bookNoChapterSrc
  '// RAW 16 l.105 : abréviation inconnue',                              // 4  unknownAbbr
  'const x = 1 // Amphibie (LDB p.338) : réf au folio',                  // 5  folioSrc
  `// ${spec('LDB', 2, '651,710')} : séparateur étranger`,               // 6  separateurEtranger
  '// réf coupée LDB 12',                                                // 7  refCoupee
  '// l.28 : sur la ligne suivante',                                     // 8
  `// ${spec('Middenheim', 39, '18')} : livre nommé par son titre`,      // 9  sansSigle
].join('\n') + '\n'
const jouetFiche = (sigle) => [
  `Faim (${spec(sigle, 18, '417–422')}) plage à tiret cadratin`,           // 1  separateurEtranger
  'ogres : Langue Magick (ADE II l.653)',                                // 2  docsRaw book-no-chapter + bookNoChapterSrc
  '**Source :** ADE II `08 - Le theatre de la guerre.md` l.89-131.',      // 3  docsRaw backtick-file
  "Ce passage n'est pas implémenté.",                                    // 4  implProse
  'Voir RAW 16 l.105 : abréviation inconnue en fiche',                    // 5  unknownAbbr
  '**Source :** LDB p.339',                                              // 6  bareFolio
  'Mauvais œil (LDB 48 p.255) : folio en fin de chapitre',               // 7  chapterBoundaryFolio
  'Outre à eau (LDB 64 p.301/303) : multi-folio à cheval',               // 8  multiFolioSplit
].join('\n') + '\n'

test('(#925) passe UNIQUE : une ligne fautive par classe, un seul scanTout, chaque classe est nourrie', () => {
  for (const sigle of SIGLES_COEUR) {
    withTempSrcAndRawDir({ 'x.ts': JOUET_SRC }, { 'combat.md': jouetFiche(sigle) }, (srcDir, rawDir) => avecFolios((lecteur) => {
    const passe = scanTout(srcDir, ['.ts', '.tsx', '.json'], rawDir, lecteur)
    const sites = (famille) => passe[famille].map((v) => `${v.fichier.split('/').pop()}:${v.row}`)
    const attendu = {
      graphy: ['x.ts:1'],
      chDot: ['x.ts:2'],
      bookNoChapterSrc: ['x.ts:3', 'combat.md:2'], // les DEUX corpus de la même passe
      unknownAbbr: ['x.ts:4', 'combat.md:5'], // les DEUX corpus de la même passe
      folioSrc: ['x.ts:5'],
      bareFolio: ['combat.md:6'],
      chapterBoundaryFolio: ['combat.md:7'],
      multiFolioSplit: ['combat.md:8'],
      separateurEtranger: ['x.ts:6', 'combat.md:1'], // les DEUX corpus de la même passe
      refCoupee: ['x.ts:7'],
      sansSigle: ['x.ts:9'],
      docsRaw: ['combat.md:2', 'combat.md:3'],
      implProse: ['combat.md:4'],
    }
    for (const [famille, sitesAttendus] of Object.entries(attendu)) {
      assert.deepEqual(sites(famille), sitesAttendus, `classe ${famille} : la passe unique ne la nourrit pas comme attendu`)
    }
    assert.deepEqual(passe.docsRaw.map((v) => v.kind), ['book-no-chapter', 'backtick-file'])
    assert.equal(passe.unknownAbbr[0].abbr, 'RAW')
    assert.equal(passe.folioSrc[0].ref, 'LDB p.338')
    assert.deepEqual(passe.multiFolioSplit[0].folios.map((f) => f.folio), [301, 303])
    assert.deepEqual(
      [passe.chapterBoundaryFolio[0].abbr, passe.chapterBoundaryFolio[0].ch, passe.chapterBoundaryFolio[0].folio],
      ['LDB', 48, 255],
    )
    }))
  }
})

test('(#925) ce que rend une passe est GELÉ : un appelant ne peut pas écrire dans le mémo', () => {
  for (const sigle of SIGLES_COEUR) {
    withTempSrcAndRawDir({ 'x.ts': JOUET_SRC }, { 'combat.md': jouetFiche(sigle) }, (srcDir, rawDir) => {
      const exts = ['.ts', '.tsx', '.json']
      const premier = scanGraphyViolations(srcDir, exts)
      assert.equal(Object.isFrozen(premier), true)
      assert.throws(() => premier.push({ fichier: 'x.ts', row: 99, text: 'intrus' }), TypeError)
      const second = scanGraphyViolations(srcDir, exts)
      assert.deepEqual(second.map((v) => `${v.row}`), premier.map((v) => `${v.row}`))
      avecFolios((lecteur) => assert.equal(Object.isFrozen(scanTout(srcDir, exts, rawDir, lecteur).chDot), true))
    })
  }
})
