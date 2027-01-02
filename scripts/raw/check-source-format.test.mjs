// Test de la garde `check-source-format` (node --test, joué par `npm run test:raw`). Les
// familles MORDENT — d'abord sur des dossiers SYNTHÉTIQUES (le détecteur est PUR, un site par
// fichier fautif), puis sur de VRAIS dossiers fabriqués sous `os.tmpdir()` (le chemin disque : listing,
// lecture, chemin POSIX) —, la clé de site ne porte aucune position, et le stock COMMITTÉ est le
// point fixe de sa régénération (`texteRegenere`) sur les écarts mesurés sur l'arbre, dans les deux
// sens. L'arbre se mesure par la porte du Source (`violationsDesDossiers`), seule lectrice de `Source/`.
import { tableTotale } from '../../src/lib/tableTotale.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  sitesDuDossier,
  scanAll,
  dossiersFR,
  formeDeLigne1,
  estNomDeSignet,
  comptesDeTables,
  balisesResiduelles,
  liensDIndex,
  regenerations,
  ecartsAuGrain,
  rougesAuSite,
  titresSoudesDuDossier,
  titresDeNiveauDuDossier,
  mesureDuDossier,
  mesureAll,
  exemptionsOrphelines,
  FAMILLES,
  ROUGES,
  STOCK_PATH,
  PREFIXES_FR,
  SOURCE_FORMAT,
  ecartDuStock,
  sansFolioDuDossier,
} from './check-source-format.mjs'
import { violationsDesDossiers } from '../source/porteDuSource.mjs'
import {
  comptesParFamille, ecartDeRegeneration, entreesRegenerees, lireEntreesDeSite, texteDeStock, texteEnPlace,
  texteRegenere,
} from '../guards/lib/stockDeSites.mjs'
import { gabaritTitreDe, livreExtraitDe, livresATitres, livresDecoupes, nomsDeLaListe, ongletsDe } from './_lib.mjs'
import { mobilierDuDossier } from './lib/mobilier.mjs'
import { sitesImperatifSoude } from '../guards/lib/imperatifSoude.mjs'
import { variantesDe } from '../guards/lib/typographie.mjs'
import { nomPdf } from '../guards/lib/pdfHorsCouture.mjs'
import { cleDeSite, naissanceDu, remedeDeNaissance, sitesEnEntrees } from '../guards/lib/stock.mjs'
import { estSeparateur } from '../../src/data/schemas/source/decoupe/table.ts'
import { ligne1DePlage, titreDuFichier } from '../../src/data/schemas/source/decoupe/chapitre.ts'

/** La MESURE de chaque dossier FR du corpus (`mesureDuDossier`), lue une fois par la porte du Source. */
let mesure
const mesureParDossier = () => (mesure ??= violationsDesDossiers(mesureDuDossier))
const mesureDuCorpus = () => mesureParDossier().map((v) => v.violation)
/** Les sites des familles à stock de l'arbre. */
const sitesDeLArbre = () => mesureDuCorpus().filter((s) => FAMILLES.includes(s.famille))
/** Les rouges d'une famille sans stock (`ROUGES`) sur l'arbre. */
const rougesDeLArbre = (famille) => mesureDuCorpus().filter((s) => s.famille === famille)

const DIR = 'Source/Livre'
/** Le dossier `Source/` d'un livre extrait, par son id stable, en séparateurs `/`. */
const dossierDe = (id) => livreExtraitDe(id).dir.split('\\').join('/')
const familles = (fichiers) => sitesDuDossier(DIR, fichiers).map((s) => s.famille).sort()

/** Un chapitre au format CANONIQUE : ligne 1 `*Pages PDF a-b*`, ancre INLINE, table séparée, et il
 *  OUVRE sur le titre que son NOM déclare (famille `ouverture`). */
const chapitreCanonique = (nom = '01 - Chapitre.md', folio = 3) => ({
  nom,
  texte: [
    ligne1DePlage(folio + 3, folio + 5),
    '',
    `<span id="page-${folio + 2}-0" data-folio="${folio}"></span># **${titreDuFichier(nom).toUpperCase()}**`,
    '',
    '| Lancer | Effet |',
    '| --- | --- |',
    '| 01-10 | Rien |',
    '',
  ].join('\n'),
})

const indexVivant = (cibles) => ({
  nom: '00 - Index.md',
  texte: ['# Index', '', ...cibles.map((c) => `- [x](<${c}>) — folio 3`)].join('\n'),
})

/** La liste de découpe d'un dossier de fixture : ce qui rend la famille `sans-decoupe` MUETTE — un
 *  livre dont le grain est DÉCLARÉ se juge par confrontation, jamais par stock. */
const listePour = (noms) => noms.map((n) => ({ titre: titreDuFichier(n), ouverture: titreDuFichier(n).toUpperCase(), page: 6, pageFin: 8 }))
/** Les sites d'un livre à deux écarts de familles différentes. */
const sitesDUnLivreFautif = () => sitesDuDossier(DIR, [{ nom: '01 - _GoBack.md', texte: '*Folio 3+*\n\n<span id="page-5-0" data-folio="3"></span>x\n' }], listePour(['01 - _GoBack.md']))

test('un dossier au FORMAT canonique ne rend AUCUN écart', () => {
  const fichiers = [chapitreCanonique(), indexVivant(['01 - Chapitre.md'])]
  assert.deepEqual(sitesDuDossier(DIR, fichiers, listePour(['01 - Chapitre.md'])), [])
})

test('ligne1-hors-format : `*Folio N+*` et `# Titre` sont NOMMÉS, la tranche d’UNE page est canonique', () => {
  assert.equal(formeDeLigne1('*Pages PDF 10-23*'), null)
  // Un chapitre d'UNE page rend `*Pages PDF 304*` (LDB `66 - Nourriture, boisson et hebergement.md` l.1) : canonique aussi.
  assert.equal(formeDeLigne1('*Pages PDF 304*'), null)
  assert.equal(ligne1DePlage(304, 304), '*Pages PDF 304*')
  assert.equal(formeDeLigne1('*Folio 3+*'), '*Folio N+*')
  assert.equal(formeDeLigne1('# CRÉDITS'), '# Titre')
  assert.equal(formeDeLigne1(''), '(ligne vide)')
  assert.equal(formeDeLigne1('Du texte nu'), 'autre')

  const scan = { nom: '01 - Credits.md', texte: '*Folio 3+*\n\n# CRÉDITS\n' }
  const sites = sitesDuDossier(DIR, [scan, { ...scan, nom: '02 - Suite.md' }])
  const l1 = sites.filter((s) => s.famille === 'ligne1-hors-format')
  assert.deepEqual(l1.map((s) => [s.fichier, s.ref]), [[`${DIR}/01 - Credits.md`, '*Folio N+*'], [`${DIR}/02 - Suite.md`, '*Folio N+*']], 'un site par FICHIER, sa forme')
})

test('sans-folio : un chapitre sans aucune ancre `data-folio` est compté ; l’index ne l’est jamais', () => {
  const sansAncre = { nom: '01 - X.md', texte: '*Pages PDF 6-8*\n\n# X\n' }
  const sites = sitesDuDossier(DIR, [sansAncre, indexVivant(['01 - X.md'])])
  assert.deepEqual(
    sites.filter((s) => s.famille === 'sans-folio').map((s) => s.ref),
    ['aucune ancre data-folio'],
  )
  // L'index lui-même n'a pas d'ancre et ne compte pas : sinon TOUT dossier serait hors format.
  assert.deepEqual(sitesDuDossier(DIR, [chapitreCanonique(), indexVivant([])])
    .filter((s) => s.famille === 'sans-folio'), [])
})

test('#5224 sans-folio : un chapitre réduit à sa ligne 1 n’est pas jugé ; un chapitre à contenu sans ancre l’est', () => {
  const sansFolio = (fichiers) => sitesDuDossier(DIR, fichiers).filter((s) => s.famille === 'sans-folio').map((s) => s.fichier)
  const couverture = { nom: '01 - Cover.md', texte: '*Pages PDF 1*\n\n\n' }
  const contenu = { nom: '02 - X.md', texte: '*Pages PDF 2-4*\n\n## X\n' }
  assert.deepEqual(sansFolio([couverture, indexVivant(['01 - Cover.md'])]), [])
  assert.deepEqual(sansFolio([couverture, contenu, indexVivant(['01 - Cover.md', '02 - X.md'])]), [`${DIR}/02 - X.md`])
})

test('#3884 sans-folio : un livre qui DÉCLARE n’imprimer aucun folio se tait ; non déclaré, il est jugé', () => {
  const fichiers = [{ nom: '01 - X.md', texte: '*Pages PDF 1-4*\n\n## X\n' }, indexVivant(['01 - X.md'])]
  const liste = listePour(['01 - X.md'])
  const sansFolio = (declare) => sitesDuDossier(DIR, fichiers, liste, declare).filter((s) => s.famille === 'sans-folio').map((s) => s.fichier)
  assert.deepEqual(sansFolio(true), [])
  assert.deepEqual(sansFolio(false), [`${DIR}/01 - X.md`])
})

test('#3884 sansFolioDuDossier : la déclaration se lit à la liste de découpe du livre servi par le dossier', () => {
  assert.equal(sansFolioDuDossier(dossierDe('pretires-du-pouvoir-derriere-le-trone')), true)
  assert.equal(sansFolioDuDossier(dossierDe('core-rulebook-5e')), false, 'liste sans `sansFolio`')
  assert.equal(sansFolioDuDossier(dossierDe('pretires-du-pouvoir-derriere-le-trone'), undefined, []), false, 'livre sans liste')
})

test('ancre-seule : une ancre SEULE sur sa ligne est un écart, la même INLINE ne l’est pas', () => {
  const seule = {
    nom: '01 - X.md',
    texte: '*Pages PDF 6-8*\n\n<span id="page-5-0" data-folio="3"></span>\nDu texte.\n',
  }
  const sites = sitesDuDossier(DIR, [seule])
  assert.deepEqual(sites.filter((s) => s.famille === 'ancre-seule').map((s) => [s.ref, s.nombre]), [['ancre(s) seule(s)', 1]])
  // Forme canonique : l'ancre PRÉFIXE le paragraphe qu'elle ouvre.
  assert.deepEqual(
    sitesDuDossier(DIR, [{ ...seule, texte: seule.texte.replace('</span>\n', '</span>') }])
      .filter((s) => s.famille === 'ancre-seule'),
    [],
  )
})

test('#5520 ancre-seule : une ancre SANS `data-folio` seule sur sa ligne est un écart, la même INLINE ne l’est pas', () => {
  const nue = {
    nom: '01 - X.md',
    texte: '*Pages PDF 6-8*\n\n<span id="page-5-0" data-folio="3"></span>Du texte.\n\n<span id="page-6-0"></span>\n',
  }
  assert.deepEqual(
    sitesDuDossier(DIR, [nue]).filter((s) => s.famille === 'ancre-seule').map((s) => [s.ref, s.nombre]),
    [['ancre(s) seule(s)', 1]],
  )
  assert.deepEqual(
    sitesDuDossier(DIR, [{ ...nue, texte: nue.texte.replace('<span id="page-6-0"></span>\n', '<span id="page-6-0"></span>Suite.\n') }])
      .filter((s) => s.famille === 'ancre-seule'),
    [],
  )
})

test('nom-de-signet : un titre de fichier qui est un signet Word est NOMMÉ, fichier par fichier', () => {
  assert.ok(estNomDeSignet('_GoBack'))
  assert.ok(estNomDeSignet('_gjdgxs'))
  assert.ok(estNomDeSignet('Sans titre'))
  assert.ok(!estNomDeSignet('Combat'))

  const sites = sitesDuDossier(DIR, [
    { ...chapitreCanonique(), nom: '01 - _GoBack.md' },
    { ...chapitreCanonique(), nom: '02 - Combat.md' },
  ])
  assert.deepEqual(
    sites.filter((s) => s.famille === 'nom-de-signet').map((s) => s.ref),
    ['_GoBack'],
  )
})

test('html-residuel : `<sup>` est compté UNE fois par élément ; `<br>` et les ancres ne le sont pas', () => {
  assert.deepEqual([...balisesResiduelles('a<sup>1</sup> b<sup>2</sup>')], [['sup', 2]])
  assert.deepEqual([...balisesResiduelles('a<br>b<br/>c')], [])
  assert.deepEqual([...balisesResiduelles('<span id="page-5-0" data-folio="3"></span>texte')], [])
  // Une ancre SANS `data-folio` (le cas AU1) reste hors de cette famille : `sans-folio` la nomme.
  assert.deepEqual([...balisesResiduelles('<span id="page-5-0"></span>texte')], [])

  const sites = sitesDuDossier(DIR, [{ nom: '01 - X.md', texte: '*Pages PDF 6-8*\n\n<span id="page-5-0" data-folio="3"></span>a<sup>1</sup>\n' }])
  assert.deepEqual(sites.filter((s) => s.famille === 'html-residuel').map((s) => [s.ref, s.nombre]), [['<sup>', 1]])
})

/* ─── GRAIN (#1739) : le dossier CONFRONTÉ à la liste de découpe du livre ─────────────────────
 * La liste est la DÉCLARATION, le dossier est le FAIT. Le prédicat d'ouverture vit au feuillet pur
 * `lib/titres.mjs` et sert AUSSI à la coupe : ce qui se juge ici, c'est la CONFRONTATION.
 * ───────────────────────────────────────────────────────────────────────────────────────────── */

const chapitreDe = (nom, titre) => ({ nom, texte: `*Pages PDF 6-8*\n\n<span id="page-5-0" data-folio="3"></span>${titre}\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n` })
const indexDe = (noms) => ({ nom: '00 - Index.md', texte: `# Index\n\n${noms.map((n) => `- [x](<${n}>) — p.6-8`).join('\n')}\n` })
/** Les écarts au grain d'un dossier d'UN fichier, sa ligne 1 et son index au format attendu. */
const grain = (nom, titre, ouverture) =>
  ecartsAuGrain(DIR, [chapitreDe(nom, titre), indexDe([nom])],
    [{ titre: nom.replace(/^\d+ - |\.md$/g, ''), ouverture, page: 6, pageFin: 8 }]).map((s) => s.ref)

test('grain : les TROIS lectures d’une ligne de titre ouvrent — entière, gras, reste hors gras', () => {
  // Le cas CANONIQUE : le titre, en capitales, en gras.
  assert.deepEqual(grain('01 - Combat.md', '# **COMBAT**', 'COMBAT'), [])
  // Sans gras (planche en double page du CRB 5e, `# MAKING A TEST`) : la ligne ENTIÈRE.
  assert.deepEqual(grain('01 - Combat.md', '# Combat', 'COMBAT'), [])
  // Typographie et niveau de `#` : ni l'un ni l'autre ne décide.
  assert.deepEqual(grain("01 - Ungrakk's Brayherd.md", '##### **UNGRAKK’S  BRAYHERD**', "UNGRAKK'S BRAYHERD"), [])
  // MOBILIER de gouttière (onglet au chiffre romain du chapitre) : hors du GRAS.
  assert.deepEqual(grain('01 - Poisons.md', '# **POISONS** V', 'POISONS'), [])
  // Ornements de fer des deux côtés du gras (CRB 5e `# • **CONSUMER GUIDE** •`).
  assert.deepEqual(grain('01 - Consumer Guide.md', '# • **CONSUMER GUIDE** •', 'CONSUMER GUIDE'), [])
  // Le RESTE hors gras : le mobilier est en gras, le titre ne l'est pas.
  assert.deepEqual(grain('01 - Consumer Guide.md', '# **XI** CONSUMER GUIDE', 'CONSUMER GUIDE'), [])
  // `<sup>` déballé avant lecture (icône de rang en tête de titre).
  assert.deepEqual(grain('01 - Hante.md', '#### <sup>h</sup> **HANTE**', 'HANTE'), [])
})

test('grain : les MORSURES — un titre voisin n’ouvre rien, le mobilier ne se rogne pas', () => {
  // `APPENDIX III` n'ouvre pas `APPENDIX I` : c'est une SUITE de mots, jamais un préfixe.
  assert.deepEqual(grain('01 - Appendix I.md', '# **APPENDIX III** I', 'APPENDIX I'),
    ["n'ouvre pas sur « APPENDIX I » (l.1 de titre « # **APPENDIX III** I »)"])
  // `SKILLS AND TALENTS` n'ouvre pas `SKILLS`.
  assert.deepEqual(grain('01 - Skills.md', '# **SKILLS AND TALENTS**', 'SKILLS'),
    ["n'ouvre pas sur « SKILLS » (l.1 de titre « # **SKILLS AND TALENTS** »)"])
  // Un fichier sans AUCUNE ligne de titre, là où la liste en déclare une, est NOMMÉ.
  assert.deepEqual(
    ecartsAuGrain(DIR, [{ nom: '01 - Combat.md', texte: '*Pages PDF 6-8*\n\n**UNE ACCROCHE**\n' }, indexDe(['01 - Combat.md'])],
      [{ titre: 'Combat', ouverture: 'COMBAT', page: 6, pageFin: 8 }]).map((s) => s.ref),
    ["n'ouvre pas sur « COMBAT » (aucune ligne de titre)"],
  )
  // Une entrée SANS `ouverture` (couverture, planche) n'a rien à ouvrir.
  assert.deepEqual(
    ecartsAuGrain(DIR, [{ nom: '01 - Cover.md', texte: '*Pages PDF 6-8*\n\n**UNE ACCROCHE**\n' }, indexDe(['01 - Cover.md'])],
      [{ titre: 'Cover', page: 6, pageFin: 8 }]),
    [],
  )
})

test('grain : la LIGNE 1, les NOMS et l’INDEX se confrontent à la liste — rien ne se calcule', () => {
  // La plage est COPIÉE de la liste : une ligne 1 qui en diffère est NOMMÉE, avec l'attendu.
  assert.deepEqual(
    ecartsAuGrain(DIR, [chapitreDe('01 - Combat.md', '# **COMBAT**'), indexDe(['01 - Combat.md'])],
      [{ titre: 'Combat', ouverture: 'COMBAT', page: 6, pageFin: 9 }]).map((s) => s.ref),
    ['ligne 1 « *Pages PDF 6-8* » pour *Pages PDF 6-9*'],
  )
  // Un fichier DÉCLARÉ et absent, un fichier SERVI et non déclaré : les deux sens sont rouges.
  const deux = ecartsAuGrain(DIR, [chapitreDe('01 - Combat.md', '# **COMBAT**'), indexDe(['01 - Combat.md'])],
    [{ titre: 'Magie', ouverture: 'MAGIE', page: 6, pageFin: 8 }])
  assert.deepEqual(deux.map((s) => s.ref), [
    'déclaré par la liste de découpe, ABSENT du dossier',
    'servi, ABSENT de la liste de découpe',
    '1 lien(s) pour 1 fichier(s) déclaré(s), ou hors ordre',
  ])
  // L'index doit lister les fichiers DÉCLARÉS, dans l'ORDRE de la liste.
  assert.deepEqual(
    ecartsAuGrain(DIR, [chapitreDe('01 - Combat.md', '# **COMBAT**'), indexDe([])],
      [{ titre: 'Combat', ouverture: 'COMBAT', page: 6, pageFin: 8 }]).map((s) => s.ref),
    ['0 lien(s) pour 1 fichier(s) déclaré(s), ou hors ordre'],
  )
})

test('sans-decoupe : un livre SANS liste de découpe rend un site par chapitre', () => {
  const fichiers = [chapitreDe('01 - A.md', '# **A**'), chapitreDe('02 - B.md', '# **B**')]
  const sites = sitesDuDossier(DIR, fichiers).filter((s) => s.famille === 'sans-decoupe')
  assert.deepEqual(sites.map((s) => [s.fichier, s.ref]), [[`${DIR}/01 - A.md`, 'grain non déclaré'], [`${DIR}/02 - B.md`, 'grain non déclaré']])
  // Avec une liste, la famille se TAIT : le grain se juge par confrontation, pas par stock.
  const liste = [{ titre: 'A', ouverture: 'A', page: 6, pageFin: 8 }, { titre: 'B', ouverture: 'B', page: 6, pageFin: 8 }]
  assert.deepEqual(sitesDuDossier(DIR, fichiers, liste).filter((s) => s.famille === 'sans-decoupe'), [])
})

test('index-mort : un lien relatif vers un fichier ABSENT est un écart ; un lien externe ne l’est pas', () => {
  assert.deepEqual(liensDIndex('- [x](<01 - X.md>)\n- [y](02%20-%20Y.md)\n- [z](https://x)\n'), [
    '01 - X.md', '02 - Y.md',
  ])
  const chap = chapitreCanonique('01 - X.md')
  const sites = sitesDuDossier(DIR, [chap, indexVivant(['01 - X.md', '17 - _GoBack.md'])])
  assert.deepEqual(sites.filter((s) => s.famille === 'index-mort').map((s) => [s.ref, s.nombre]), [['lien(s) mort(s)', 1]])
})

test('table-sans-separateur : un bloc de table sans ligne `|---|` est compté, sur le total des tables', () => {
  assert.ok(estSeparateur('| --- | --- |'))
  assert.ok(estSeparateur('|--|--|--|'))
  assert.ok(!estSeparateur('| 01-10 | Rien |'))
  assert.deepEqual(comptesDeTables('| A | B |\n| --- | --- |\n| 1 | 2 |\n'), { total: 1, sansSeparateur: 0 })
  assert.deepEqual(comptesDeTables('| A | B |\n| 1 | 2 |\n'), { total: 1, sansSeparateur: 1 })
  // Une ancre qui OUVRE la ligne de table n'empêche pas de la voir (le cas `span-colle` de #1384).
  assert.deepEqual(
    comptesDeTables('<span id="page-5-0" data-folio="3"></span>| A | B |\n| --- | --- |\n'),
    { total: 1, sansSeparateur: 0 },
  )
  const sites = sitesDuDossier(DIR, [{ nom: '01 - X.md', texte: '*Pages PDF 6-8*\n\n<span id="page-5-0" data-folio="3"></span>a\n\n| A | B |\n| 1 | 2 |\n' }])
  assert.deepEqual(sites.filter((s) => s.famille === 'table-sans-separateur').map((s) => [s.ref, s.nombre]), [['table(s) sans séparateur', 1]])
})

test('le NOMBRE d’occurrences d’un site est HORS CLÉ : une réparation partielle garde l’identité de l’entrée', () => {
  const texte = (n) => `*Pages PDF 6-8*\n\n<span id="page-5-0" data-folio="3"></span>a${'<sup>1</sup>'.repeat(n)}\n`
  const entree = (n) => sitesEnEntrees(sitesDuDossier(DIR, [{ nom: '01 - X.md', texte: texte(n) }]).filter((s) => s.famille === 'html-residuel'))[0]
  assert.deepEqual([entree(3).nombre, entree(2).nombre], [3, 2])
  assert.equal(cleDeSite(entree(3)), cleDeSite(entree(2)))
})

test('largeur-de-numero : une largeur PAR DOSSIER, celle du plus grand numéro', () => {
  const chap = (nom) => ({ ...chapitreCanonique(), nom })
  const largeurs = (noms) => sitesDuDossier(DIR, noms.map(chap)).filter((s) => s.famille === 'largeur-de-numero')
  // Deux chiffres tant que le livre tient sous 100 — aucun livre du corpus ne bouge.
  assert.deepEqual(largeurs(['07 - A.md', '21 - B.md']), [])
  // Passé la centaine, la largeur du dossier devient TROIS, pour tous ses fichiers.
  assert.deepEqual(largeurs(['099 - A.md', '100 - B.md']), [])
  assert.deepEqual(largeurs(['99 - A.md', '100 - B.md']).map((s) => s.ref), ['hors largeur 3'])
  assert.deepEqual(largeurs(['07 - A.md', '100 - B.md']).map((s) => s.ref), ['hors largeur 3'])
  // Un site par fichier hors largeur.
  assert.deepEqual(largeurs(['07 - A.md', '08 - B.md', '100 - C.md']).map((s) => s.fichier), ['Source/Livre/07 - A.md', 'Source/Livre/08 - B.md'])
  // `00 - Index.md` n'est pas un chapitre : il ne porte ni largeur ni écart.
  assert.deepEqual(largeurs(['07 - A.md', '21 - B.md']).concat(
    sitesDuDossier(DIR, [chap('07 - A.md'), indexVivant(['07 - A.md'])]).filter((s) => s.famille === 'largeur-de-numero'),
  ), [])
})

// --- Le chemin DISQUE, sur de VRAIS dossiers jetables (aucune écriture dans l'arbre) ---

/** Fabrique un dossier de livre sous `os.tmpdir()`. @returns {string} son chemin */
function dossierJetable(nom, fichiers) {
  const racine = mkdtempSync(join(tmpdir(), 'wfrp-format-'))
  const dir = join(racine, nom)
  mkdirSync(dir, { recursive: true })
  for (const { nom: f, texte } of fichiers) writeFileSync(join(dir, f), texte, 'utf8')
  return { racine, dir }
}

test('DISQUE : un dossier au format ne rend rien ; un dossier « scan/folio », un signet et un index mort mordent', () => {
  const conforme = dossierJetable('Warhammer v4 - Conforme', [
    chapitreCanonique('01 - Chapitre.md'),
    indexVivant(['01 - Chapitre.md']),
  ])
  try {
    // Un dossier au FORMAT, mais qu'aucune liste de découpe ne déclare : son GRAIN reste inconnu,
    // et c'est là le seul écart qu'il porte.
    assert.deepEqual(scanAll([conforme.dir]).map((s) => `${s.famille} ${s.ref}`), ['sans-decoupe grain non déclaré'])
  } finally { rmSync(conforme.racine, { recursive: true, force: true }) }

  const casse = dossierJetable('WH - V4 - Scan', [
    { nom: '01 - Credits.md', texte: '*Folio 3+*\n\n<span id="page-5-0" data-folio="3"></span>\nDu texte.\n' },
    { nom: '02 - _GoBack.md', texte: '*Folio 4+*\n\n<span id="page-6-0" data-folio="4"></span>\nAutre.\n' },
    indexVivant(['01 - Credits.md', '17 - _GoBack.md']),
  ])
  try {
    const sites = scanAll([casse.dir])
    assert.deepEqual(sites.map((s) => s.famille), [
      'ligne1-hors-format', 'ligne1-hors-format', 'ancre-seule', 'ancre-seule', 'nom-de-signet', 'index-mort', 'sans-decoupe', 'sans-decoupe',
    ])
    assert.deepEqual(sites.map((s) => s.ref), [
      '*Folio N+*', '*Folio N+*', 'ancre(s) seule(s)', 'ancre(s) seule(s)', '_GoBack', 'lien(s) mort(s)', 'grain non déclaré', 'grain non déclaré',
    ])
    // Le `fichier` nomme le chapitre fautif lui-même (l'index pour `index-mort`) : sans `.md`,
    // l'entrée serait invisible aux portes de croissance (stocksNominatifs.mjs).
    assert.deepEqual(sites.map((s) => s.fichier.split('/').pop()), [
      '01 - Credits.md', '02 - _GoBack.md', '01 - Credits.md', '02 - _GoBack.md', '02 - _GoBack.md', '00 - Index.md', '01 - Credits.md', '02 - _GoBack.md',
    ])
    for (const s of sites) {
      assert.ok(!s.fichier.includes('\\'), `chemin POSIX attendu : ${s.fichier}`)
      assert.match(s.fichier, /\.md$/, `le stock doit nommer un fichier : ${s.fichier}`)
    }
  } finally { rmSync(casse.racine, { recursive: true, force: true }) }
})

test('DISQUE : le BALAYAGE voit les livres à `dir` ET les dossiers FR hors registre, chacun une fois', () => {
  const racine = mkdtempSync(join(tmpdir(), 'wfrp-balayage-')).split('\\').join('/')
  try {
    // Un dossier par préfixe FR, hors registre ; un livre enregistré hors préfixe ; une VO et un fichier, ignorés.
    const horsRegistre = PREFIXES_FR.map((p) => `${racine}/${p}Hors registre`)
    const enregistre = `${racine}/Livre enregistre`
    for (const d of [...horsRegistre, enregistre, `${racine}/Livre VO`]) mkdirSync(d)
    writeFileSync(`${racine}/${PREFIXES_FR[0]}fichier.md`, '# X\n')
    const books = [['ENR', enregistre], ['DOUBLE', horsRegistre[0]]]
    assert.deepEqual(dossiersFR(racine, books), [...horsRegistre, enregistre].sort())
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('un livre de `books.json` dont le dossier MANQUE lève — un corpus amputé rendrait un vert muet', () => {
  assert.throws(
    () => dossiersFR('Source', [['FANTOME', 'Source/Ce dossier n existe pas']]),
    /FANTOME/,
  )
})

// --- La MESURE d'un dossier lu, et le STOCK committé ---

test('mesureDuDossier : un dossier sans liste de découpe rend ses familles à stock et ses rouges, chacun nommé à sa famille', () => {
  const sites = mesureDuDossier(DIR, [
    { fichier: '01 - A.md', texte: '*Pages PDF 6-8*\n\n<span id="page-5-0" data-folio="3"></span>Suivezmoi.\n' },
    { fichier: '00 - Index.md', texte: '# Index\n\n- [a](<01 - A.md>)\n' },
  ])
  assert.deepEqual(sites.map((s) => [s.famille, s.fichier]), [
    ['sans-decoupe', `${DIR}/01 - A.md`],
    ['imperatif-soude', `${DIR}/01 - A.md`],
  ])
})

test('mesure de l’arbre : chaque site porte une famille connue, et le dossier que la porte lui attache', () => {
  const connues = [...FAMILLES, ...ROUGES.map((r) => r.famille)]
  const parDossier = mesureParDossier()
  for (const { dossier, violation } of parDossier) {
    assert.ok(connues.includes(violation.famille), JSON.stringify(violation))
    assert.ok(violation.fichier === dossier || violation.fichier.startsWith(`${dossier}/`), JSON.stringify({ dossier, violation }))
  }
})

test('stock COMMITTÉ : chaque écart mesuré y a son entrée, et aucune entrée n’est soldée', () => {
  const { neuves, perimees } = ecartDuStock(sitesDeLArbre(), lireEntreesDeSite(STOCK_PATH))
  assert.deepEqual(neuves, [], `écart(s) hors du stock :\n${neuves.join('\n')}`)
  assert.deepEqual(perimees, [], `entrée(s) SOLDÉE(s) à retirer :\n${perimees.join('\n')}`)
})

// AUCUN GÉNÉRATEUR SÉPARÉ : le fichier de stock EST le texte de sa régénération (`texteRegenere`),
// écrit par `npx tsx scripts/guards/lib/regenStock.mts scripts/raw/check-source-format.mjs`. Ce test le
// vérifie à l'octet, ORDRE compris, là où l'écart ci-dessus ne juge que les ensembles.
test('stock COMMITTÉ : le rendu EXACT et ORDONNÉ des écarts mesurés sur l’arbre', () => {
  for (const r of regenerations(sitesDeLArbre())) assert.equal(ecartDeRegeneration(r, texteEnPlace(r.chemin)), null)
})

// Le `quoi` ne dépend jamais de la mesure du run : deux soldes disjoints d'un même stock le laissent
// identique, et le pilote de fusion les fusionne sans conflit.
test('un solde laisse le quoi à l’octet', () => {
  const sites = sitesDUnLivreFautif()
  const [s0] = sites
  const reste = sites.filter((s) => s.famille !== s0.famille || s.fichier !== s0.fichier || s.ref !== s0.ref)
  assert.ok(reste.length < sites.length)
  const naissance = tableTotale(FAMILLES, () => 100)
  const [avant] = regenerations(sites, naissance)
  const enPlace = texteRegenere(avant, { enPlace: null, lot: '#1', date: '2030-01-01' }).texte
  const [r] = regenerations(reste, naissance)
  assert.equal(JSON.parse(texteRegenere(r, { enPlace, lot: null, date: null }).texte).quoi, JSON.parse(enPlace).quoi)
})

test('stock COMMITTÉ : chaque entrée nomme sa famille, son chapitre et sa référence', () => {
  const entrees = lireEntreesDeSite(STOCK_PATH)
  for (const e of entrees) {
    assert.ok(FAMILLES.includes(e.famille), `famille inconnue : ${JSON.stringify(e)}`)
    assert.match(e.fichier, /^Source\/[^\\]+\/[^\\]+\.md$/, `entrée sans chapitre nommé : ${JSON.stringify(e)}`)
    assert.ok(e.ref && e.occurrence >= 1, `entrée sans réf ni occurrence : ${JSON.stringify(e)}`)
  }
})

test('stock TRUQUÉ : une entrée retirée rend son site NEUF, une entrée sans écart est SOLDÉE', () => {
  const sites = sitesDUnLivreFautif()
  const stock = entreesRegenerees(sites, { lot: '#1', date: '2030-01-01' })
  const ecart = (s) => ecartDuStock(sites, s)
  const ampute = ecart(stock.slice(1))
  assert.equal(ampute.neuves.length, 1)
  assert.equal(ampute.neuves[0], remedeDeNaissance(SOURCE_FORMAT.cible)(cleDeSite(stock[0]), stock[0]), 'le site neuf NAÎT sous la porte des comptes')
  assert.doesNotMatch(ampute.neuves[0], /CLIQUET:/)
  assert.ok(ampute.neuves[0].includes(stock[0].fichier), `le rouge NOMME le chapitre : ${ampute.neuves[0]}`)
  assert.deepEqual(ampute.perimees, [])

  // Un livre RÉ-EXTRAIT : son écart disparaît, son entrée devient soldée et doit se retirer.
  const fantome = { ...stock[0], fichier: `${stock[0].fichier} (ré-extrait)` }
  const gonfle = ecart([...stock, fantome])
  assert.deepEqual(gonfle.neuves, [])
  assert.equal(gonfle.perimees.length, 1)
  assert.match(gonfle.perimees[0], /entrée SOLDÉE/)
})

test('l’écart est jugé FAMILLE PAR FAMILLE : le stock d’une famille ne solde pas les écarts d’une autre', () => {
  const sites = sitesDuDossier(DIR, [{ nom: '01 - _GoBack.md', texte: '*Folio 3+*\n\n<span id="page-5-0" data-folio="3"></span>x\n' }], listePour(['01 - _GoBack.md']))
  assert.equal(comptesParFamille(sites, FAMILLES)['ligne1-hors-format'], 1)
  assert.equal(comptesParFamille(sites, FAMILLES)['nom-de-signet'], 1)
  const partiel = entreesRegenerees(sites, { lot: 'x', date: 'y' }).filter((e) => e.famille === 'ligne1-hors-format')
  const { neuves, perimees } = ecartDuStock(sites, partiel)
  assert.equal(neuves.length, 1, 'la famille NON couverte reste neuve')
  assert.match(neuves[0], /^nom-de-signet ::/)
  assert.deepEqual(perimees, [], 'la famille couverte n’est pas déclarée soldée pour autant')
})

test('comptesParFamille nomme TOUTES les familles, même à zéro (une famille muette resterait invisible)', () => {
  assert.deepEqual(Object.keys(comptesParFamille([], FAMILLES)), FAMILLES)
  assert.deepEqual(Object.values(comptesParFamille([], FAMILLES)), FAMILLES.map(() => 0))
})

test('familles() n’est pas AVEUGLE : un dossier tout-défaut les rend TOUTES', () => {
  const fichiers = [
    { nom: '01 - _GoBack.md', texte: '# Titre\n\n| A | B |\n| 1 | 2 |\n\nx<sup>1</sup>\n' },
    { nom: '02 - X.md', texte: '*Folio 4+*\n\n<span id="page-6-0" data-folio="4"></span>\ny\n' },
    // Le chapitre 100 porte la largeur du dossier à TROIS : les deux autres sont alors hors largeur.
    { nom: '100 - Y.md', texte: '*Folio 5+*\n\n<span id="page-7-0" data-folio="5"></span>\nz\n' },
    indexVivant(['99 - Absent.md']),
  ]
  assert.deepEqual([...new Set(familles(fichiers))].sort(), [...FAMILLES].sort())
})

// SURVIE de l'échéance : régénérer pour ajouter UNE entrée ne redate pas les autres. La
// règle est `survieDeLecheance` (`scripts/guards/lib/stock.mjs`) ; ce test-ci tient son CÂBLAGE —
// `entreesRegenerees`, puis `texteRegenere`, qui est ce que la commande de régénération écrit.
test('`regenerations` CONSERVE les comptes « à la naissance » du stock en place (#1739)', () => {
  const sites = sitesDuDossier(DIR, [{ nom: '01 - _GoBack.md', texte: '*Folio 3+*\n\n<span id="page-5-0" data-folio="3"></span>x\n' }], listePour(['01 - _GoBack.md']))
  const naissance = tableTotale(FAMILLES, (_f, indice) => 100 + indice)
  const quoiDe = (n) => regenerations(sites, n)[0].horsCollections
  assert.deepEqual(naissanceDu(quoiDe(naissance), FAMILLES), naissance)
  assert.notDeepEqual(naissanceDu(quoiDe(null), FAMILLES), naissance)
})

test('`texteRegenere` CONSERVE l’échéance d’une entrée existante, à clé identique', () => {
  const sites = sitesDuDossier(DIR, [{ nom: '01 - _GoBack.md', texte: '*Folio 3+*\n\n<span id="page-5-0" data-folio="3"></span>x\n' }], listePour(['01 - _GoBack.md']))
  const ancien = entreesRegenerees(sites, { lot: '#1739 H-0', date: '2026-09-14' })
  const rendu = entreesRegenerees(sites, { lot: '#9999 Z', date: '2030-01-01', ancien })
  assert.deepEqual(rendu, ancien, 'une régénération ne rajeunit pas une entrée inchangée')
  const [r] = regenerations(sites, null)
  assert.ok(
    texteRegenere(r, { enPlace: texteDeStock('q', ancien), lot: '#9999 Z', date: '2030-01-01' }).texte.includes('"date": "2026-09-14"'),
    'le FICHIER écrit porte la date d’origine, pas celle du run',
  )

  // Une entrée NEUVE (aucune ancienne à sa clé) prend le lot et la date du run, l'autre garde les siens.
  const neuve = entreesRegenerees(sites, { lot: '#9999 Z', date: '2030-01-01', ancien: ancien.slice(0, 1) })
  assert.deepEqual(neuve.map((e) => [e.famille, e.lot, e.date]), [
    [ancien[0].famille, '#1739 H-0', '2026-09-14'],
    ['nom-de-signet', '#9999 Z', '2030-01-01'],
  ])
})

// La `preuve` est un champ HUMAIN : la survie la porte partout où elle existe, y compris sur ce
// stock-ci, dont aucune entrée n'en porte aujourd'hui.
test('survie : une `preuve` posée à la main sur une entrée de format lui survit', () => {
  const sites = sitesDuDossier(DIR, [{ nom: '01 - X.md', texte: '*Folio 3+*\n\n<span id="page-5-0" data-folio="3"></span>x\n' }])
  const ancien = entreesRegenerees(sites, { lot: '#1739 H-0', date: '2026-09-14' }).map((e) => ({ ...e, preuve: 'PDF p.9 : lu.' }))
  assert.deepEqual(entreesRegenerees(sites, { lot: '#9999 Z', date: '2030-01-01', ancien }), ancien)
})

// --- MOBILIER DE PAGE (#1739) : la famille `mobilier`, rouge nommé sans stock ---
// Le prédicat (sites, exemption au site, `jetons`) se juge à `lib/mobilier.test.mjs` ; ici, sa composition en rouges.

test('mobilier : l’arbre est VERT — aucun site hors exemption, toute exemption couvre ses `jetons` sites', () => {
  assert.ok(livresDecoupes().some((id) => ongletsDe(id) != null), 'aucun livre à onglets : la famille serait muette')
  assert.deepEqual(rougesDeLArbre('mobilier'), [])
})

test('mobilier : un chiffre d’onglet réinjecté rougit à sa ligne ; exempté, il se tait ; une exemption qui ne couvre rien rougit', () => {
  const liste = [{ titre: 'Combat', page: 4, pageFin: 5 }]
  const [nom] = nomsDeLaListe(liste)
  const texte = ['Du texte.', '', 'I', '', 'La fin du paragraphe I'].join('\n')
  const onglets = [{ chiffre: 'I', pages: [3, 7] }]
  const exemption = { fichier: `${DIR}/${nom}`, ancre: /^La fin du paragraphe/, jetons: 1, raison: 'banc' }
  const morte = { fichier: `${DIR}/${nom}`, ancre: /^aucune ligne ne porte ce texte$/, jetons: 1, raison: 'banc' }
  const rouges = (exemptions) => rougesAuSite(mobilierDuDossier(DIR, () => texte, liste, onglets, { exemptions }), exemptions).map((r) => [r.fichier, r.ref.split(' : ')[0]])
  assert.deepEqual(rouges([]), [[`${DIR}/${nom}`, 'l.3 romain-seul « I »'], [`${DIR}/${nom}`, 'l.5 mot « I »']])
  assert.deepEqual(rouges([exemption]), [[`${DIR}/${nom}`, 'l.3 romain-seul « I »']])
  assert.deepEqual(rouges([exemption, morte]), [[`${DIR}/${nom}`, 'l.3 romain-seul « I »'], [`${DIR}/${nom}`, `exemption qui couvre 0 site(s) pour 1 déclaré(s)`]])
})

test('exemptions : une exemption dont le fichier ne tombe dans AUCUN dossier mesuré rougit, à son fichier et à sa famille', () => {
  const dedans = { fichier: `${DIR}/01 - X.md`, ancre: /^dedans$/, jetons: 1, raison: 'banc' }
  const voisin = { fichier: `${DIR}-Voisin/01 - X.md`, ancre: /^voisin$/, jetons: 2, raison: 'banc' }
  const sans = { 'compose-soude': [], 'espace-ponctuation': [], 'espace-de-trop': [], 'paragraphe-coupe': [] }
  assert.deepEqual(exemptionsOrphelines([DIR], { ...sans, mobilier: [dedans, voisin] }), [{ famille: 'mobilier', fichier: voisin.fichier, ref: 'exemption qui couvre 0 site(s) pour 2 déclaré(s) : /^voisin$/' }])
  assert.deepEqual(mesureAll([], { ...sans, mobilier: [voisin] }), [{ famille: 'mobilier', fichier: voisin.fichier, ref: 'exemption qui couvre 0 site(s) pour 2 déclaré(s) : /^voisin$/' }])
  assert.deepEqual(exemptionsOrphelines([DIR], { ...sans, mobilier: [], 'compose-soude': [voisin] }), [{ famille: 'compose-soude', fichier: voisin.fichier, ref: 'exemption qui couvre 0 site(s) pour 2 déclaré(s) : /^voisin$/' }])
})

// --- TITRES SOUDÉS (#1739) : la famille `titre-soude`, rouge nommé sans stock ---

test('livresATitres : la seule liste des livres à gabarit de titre, chacun avec son gabarit', () => {
  const ids = livresATitres()
  assert.ok(ids.length, 'aucun livre à gabarit de titre : la famille serait muette')
  for (const id of ids) assert.ok(gabaritTitreDe(id), id)
})

test('titre-soude : l’arbre est VERT — aucun titre soudé ni titre à deux gras dans un livre à gabarit', () => {
  assert.deepEqual(rougesDeLArbre('titre-soude'), [])
})

test('titre-soude : un titre SOUDÉ à son corps ROUGIT, nommé à son fichier et à sa ligne', () => {
  const liste = [{ titre: 'Combat', page: 6, pageFin: 8 }, { titre: 'Magie', page: 9, pageFin: 9 }]
  const textes = { '01 - Combat.md': '*Pages PDF 6-8*\n\n# **Combat**\n\nLe texte qui suit.\n', '02 - Magie.md': '*Pages PDF 9*\n\n**Magie** Le texte qui suit.\n' }
  assert.deepEqual(titresSoudesDuDossier(DIR, (n) => textes[n], liste), [{ fichier: `${DIR}/02 - Magie.md`, ref: 'l.3 p5 : **Magie** Le texte qui suit.' }])
})

// --- TITRES DE NIVEAU DE CARRIÈRE (#5341) : la famille `titre-de-niveau`, rouge nommé sans stock ---
// Chaque forme relevée au corpus et le cycle de glyphes se jugent à `lib/titres-de-niveau.test.mjs` ; ici, leur
// composition au dossier.

test('titre-de-niveau : l’arbre est VERT — tout titre de niveau de tout dossier suivi est à sa forme canonique', () => {
  assert.deepEqual(rougesDeLArbre('titre-de-niveau'), [])
})

test('titre-de-niveau : un titre SOUDÉ à son étiquette rougit ; une ligne de table de profil ne rougit pas', () => {
  const fichiers = [{ nom: '01 - X.md', texte: ['**Pisteur – Argent 1 Compétences :** Chevaucher', '', '| MERCENAIRE EXPÉRIMENTÉ – ARGENT 3 |    |', '|---|---|'].join('\n') }]
  assert.deepEqual(titresDeNiveauDuDossier(DIR, fichiers, 3), [
    { fichier: `${DIR}/01 - X.md`, ref: 'l.1 hors forme : **Pisteur – Argent 1 Compétences :** Chevaucher' },
    { fichier: `${DIR}/01 - X.md`, ref: 'l.1 sans glyphe de niveau : **Pisteur – Argent 1 Compétences :** Chevaucher' },
  ])
})

/** Un cycle de quatre titres de niveau aux noms inventés. */
const CYCLE = ['#### h **Veilleur – Bronze 1**', '#### ② **Guetteur – Bronze 2**', '#### ③ **Vigie – Bronze 3**', '#### ④ **Sentinelle – Bronze 5**']

test('titre-de-niveau : le cycle h → ② → ③ → ④ d’un fichier ne rougit pas ; un glyphe manquant ou hors cycle rougit à sa ligne', () => {
  const dossier = (lignes) => titresDeNiveauDuDossier(DIR, [{ nom: '01 - X.md', texte: lignes.join('\n') }], 3)
  assert.deepEqual(dossier([...CYCLE, ...CYCLE]), [])
  assert.deepEqual(dossier([CYCLE[0], '#### **Guetteur – Bronze 2**', CYCLE[2], CYCLE[3]]), [{ fichier: `${DIR}/01 - X.md`, ref: 'l.2 sans glyphe de niveau : #### **Guetteur – Bronze 2**' }])
  assert.deepEqual(dossier([CYCLE[0], CYCLE[2], CYCLE[3]]), [{ fichier: `${DIR}/01 - X.md`, ref: 'l.2 niveau 3 où le cycle attend le niveau 2 : #### ③ **Vigie – Bronze 3**' }])
})

test('titre-de-niveau : un livre qui porte des titres de niveau rougit si son niveauDeSection est 4 ou plus', () => {
  const fichiers = [{ nom: '01 - X.md', texte: '#### h **Archer – Argent 3**' }]
  assert.deepEqual(titresDeNiveauDuDossier(DIR, fichiers, 3), [])
  assert.deepEqual(titresDeNiveauDuDossier(DIR, fichiers, 4), [{ fichier: DIR, ref: 'niveauDeSection 4 : un titre de niveau de carrière #### y ouvrirait une section' }])
  assert.deepEqual(titresDeNiveauDuDossier(DIR, [{ nom: '01 - X.md', texte: '#### **Archer**' }], 4), [])
})

// --- LIGNE DE CORPS PRISE POUR UN TITRE (#5382) : la famille `corps-en-titre`, rouge nommé sans stock ---

test('corps-en-titre : l’arbre est VERT — aucune marque de titre sur du corps', () => {
  assert.deepEqual(rougesDeLArbre('corps-en-titre'), [])
})

test('corps-en-titre : l’étiquette d’un champ et la suite d’une phrase rougissent ; un titre, un niveau et une date non', () => {
  const texte = [
    '# **Possessions :** arc et dix flèches', '#### <span id="page-3-0"></span>veste en cuir, chapeau',
    '#### h **Archer – Argent 3**', '#### **c. 300 CI**', '#### v. -50 CI', '## **Élimination**', '**Talents :** Obstiné',
  ].join('\n')
  const lus = (langue) => mesureDuDossier(DIR, [{ fichier: '01 - X.md', texte }], { mobilier: [], 'compose-soude': [], 'espace-ponctuation': [], 'espace-de-trop': [], 'paragraphe-coupe': [] }, [{ id: 'livre', abbr: 'LIV', dir: DIR, langue, pdf: nomPdf('Livre') }])
    .filter((s) => s.famille === 'corps-en-titre').map((s) => s.ref.split(' : ')[0])
  assert.deepEqual(lus('VF'), ['l.1 champ', 'l.2 suite'])
  assert.deepEqual(lus('VO'), ['l.1 champ'])
})

// --- PARAGRAPHE COUPÉ (#5395) : la famille `paragraphe-coupe`, rouge nommé sans stock ---

test('paragraphe-coupe : l’arbre est VERT — aucune phrase laissée en deux paragraphes hors exemption', () => {
  assert.deepEqual(rougesDeLArbre('paragraphe-coupe'), [])
})

test('paragraphe-coupe : une coupure rougit en VF comme en VO, une exemption JUSTE la couvre, une exemption sans site rougit', () => {
  const texte = '*Pages PDF 1*\n\nIl ouvre la porte\n\net salue les gens.'
  const refs = (exemptions, langue = 'VF') => mesureDuDossier(DIR, [{ fichier: '01 - X.md', texte }], { mobilier: [], 'compose-soude': [], 'espace-ponctuation': [], 'espace-de-trop': [], 'paragraphe-coupe': exemptions }, [{ id: 'livre', abbr: 'LIV', dir: DIR, langue, pdf: nomPdf('Livre') }])
    .filter((s) => s.famille === 'paragraphe-coupe').map((s) => s.ref)
  const exemption = (ancre) => ({ fichier: `${DIR}/01 - X.md`, ancre, jetons: 1, raison: 'PDF p.1 : lettre déchirée', date: '2026-12-31' })
  for (const langue of ['VF', 'VO']) assert.deepEqual(refs([], langue), ['l.3 suivie de « et salue les gens. » : Il ouvre la porte'])
  assert.deepEqual(refs([exemption(/^Il ouvre/)]), [])
  assert.equal(refs([exemption(/^et salue/)]).length, 2)
})

// --- TRAIT D'UNION VERBE-PRONOM (#1595) : la famille `imperatif-soude`, rouge nommé sans stock ---

test('imperatif-soude : l’arbre est VERT — aucun pronom soudé ni détaché de son verbe dans un dossier FR', () => {
  assert.deepEqual(rougesDeLArbre('imperatif-soude'), [])
})

test('imperatif-soude : un trait d’union RETIRÉ ou DÉTACHÉ rougit, nommé à sa ligne et à sa classe', () => {
  const rouges = mesureDuDossier(DIR, [{ fichier: '01 - X.md', texte: 'Du texte.\nRappelezvous le chemin.\nRappelez- vous le chemin.' }])
    .filter((s) => s.famille === 'imperatif-soude')
  assert.deepEqual(rouges.map((r) => [r.fichier, r.ref.split(' : ')[0]]), [
    [`${DIR}/01 - X.md`, 'l.2 soude « Rappelezvous »'],
    [`${DIR}/01 - X.md`, 'l.3 detache « Rappelez- vous »'],
  ])
})

test('imperatif-soude : le dossier d’un livre VO n’est pas jugé — `rendezvous` est un mot anglais (MyEdO/game#6016)', () => {
  const lus = [{ fichier: '01 - X.md', texte: 'As they get closer to the\nrendezvous, they gather.' }]
  const registre = (langue) => [{ id: 'livre', abbr: 'LIV', dir: DIR, langue, pdf: nomPdf('Livre') }]
  const rouges = (langue) => mesureDuDossier(DIR, lus, { mobilier: [], 'compose-soude': [], 'espace-ponctuation': [], 'espace-de-trop': [], 'paragraphe-coupe': [] }, registre(langue))
    .filter((s) => s.famille === 'imperatif-soude').map((s) => s.ref.split(' : ')[0])
  assert.deepEqual(rouges('VO'), [])
  assert.deepEqual(rouges('VF'), ['l.2 soude « rendezvous »'])
})

test('imperatif-soude : les mots du livre et le trait d’union présent ne sont pas des sites', () => {
  const texte = 'Rendez-vous chez le prêtre, assez vite. Allons-y ! Cela, celui-ci, un receleur. Le nez le trahit. Rappelez-vous.'
  assert.deepEqual(sitesImperatifSoude(texte), [])
  assert.deepEqual(sitesImperatifSoude('a\nSuivezmoi, allonsy.').map((s) => [s.ligne, s.classe, s.jeton]), [[2, 'soude', 'Suivezmoi'], [2, 'soude', 'allonsy']])
})

// --- TYPOGRAPHIE (#5526 #5536 #5557) : les familles `compose-soude`, `espace-ponctuation` et `espace-de-trop`, rouges nommés sans stock ---

const FICHIER_TYPO = `${DIR}/01 - X.md`
const lusTypo = [{ fichier: '01 - X.md', texte: 'Il le fit luimême, «Lors» de\nlui-même et lui-même.\nLentement , il part.' }]
/** Un registre d'un livre au dossier `DIR`, ses champs surchargés par `champs`. */
const registreTypo = (champs = {}) => [{ id: 'livre', abbr: 'LIV', dir: DIR, langue: 'VF', pdf: nomPdf('Livre'), ...champs }]
const exemptionTypo = (ancre, jetons) => ({ fichier: FICHIER_TYPO, ancre, jetons, raison: 'PDF p.3 : imprimé tel quel', date: '2026-12-02' })
/** Les rouges de la famille `famille` de la mesure du dossier `DIR` (`mesureDuDossier`), `{ fichier, ref }`. */
const rougesTypo = (famille, { compose = [], espace = [], deTrop = [], registre = registreTypo() } = {}) =>
  mesureDuDossier(DIR, lusTypo, { mobilier: [], 'compose-soude': compose, 'espace-ponctuation': espace, 'espace-de-trop': deTrop, 'paragraphe-coupe': [] }, registre)
    .filter((s) => s.famille === famille)
    .map(({ fichier, ref }) => ({ fichier, ref }))

test('typographie : un livre au registre, VF, à `pdf`, rougit chaque site nommé à sa ligne', () => {
  assert.deepEqual(rougesTypo('compose-soude'), [
    { fichier: FICHIER_TYPO, ref: 'l.1 pour « lui-même » « luimême » : Il le fit luimême, «Lors» de' },
  ])
  assert.deepEqual(rougesTypo('espace-ponctuation').map((r) => r.ref), [
    'l.1 c.19 « «L » : Il le fit luimême, «Lors» de',
    'l.1 c.24 « s» » : Il le fit luimême, «Lors» de',
  ])
  assert.deepEqual(rougesTypo('espace-de-trop').map((r) => r.ref), ['l.3 c.9 « t , » : Lentement , il part.'])
  assert.deepEqual(rougesTypo('espace-de-trop', { deTrop: [exemptionTypo(/^Lentement/, 1)] }), [])
})

test('typographie : une soudure seule dans son dossier se juge à la majoritaire du corpus, un mot à trait d’union jamais', () => {
  const corpus = variantesDe(['passe-temps, passe-temps, passetemps, plateforme, plateforme, plate-forme, sous-main, sousmain'])
  const lus = [{ fichier: '01 - X.md', texte: 'Un passetemps, une plateforme, une plate-forme, un sousmain.' }, { fichier: '02 - Y.md', texte: 'Une plateforme.' }]
  const refs = mesureDuDossier(DIR, lus, { mobilier: [], 'compose-soude': [], 'espace-ponctuation': [], 'espace-de-trop': [], 'paragraphe-coupe': [] }, registreTypo(), corpus)
    .filter((s) => s.famille === 'compose-soude').map((s) => s.ref.split(' : ')[0])
  assert.deepEqual(refs, ['l.1 pour « plateforme » « plate-forme »', 'l.1 pour « passe-temps » « passetemps »'])
})

test('typographie : un dossier VO, sans `pdf` ou hors registre n’est pas jugé', () => {
  for (const famille of ['compose-soude', 'espace-ponctuation', 'espace-de-trop']) {
    assert.deepEqual(rougesTypo(famille, { registre: registreTypo({ langue: 'VO' }) }), [])
    assert.deepEqual(rougesTypo(famille, { registre: registreTypo({ pdf: undefined }) }), [])
    assert.deepEqual(rougesTypo(famille, { registre: [] }), [])
  }
})

test('typographie : une exemption JUSTE couvre ses `jetons` sites de la ligne, une exemption FAUSSE rougit', () => {
  const juste = exemptionTypo(/^Il le fit/, 1)
  assert.deepEqual(rougesTypo('compose-soude', { compose: [juste] }), [])
  const fausse = exemptionTypo(/^Il le fit/, 2)
  assert.deepEqual(rougesTypo('compose-soude', { compose: [fausse] }), [
    { fichier: FICHIER_TYPO, ref: `exemption qui couvre 1 site(s) pour 2 déclaré(s) : ${fausse.ancre}` },
  ])
  const unSurDeux = exemptionTypo(/^Il le fit/, 1)
  assert.deepEqual(rougesTypo('espace-ponctuation', { espace: [unSurDeux] }).map((r) => r.ref), ['l.1 c.24 « s» » : Il le fit luimême, «Lors» de'])
  const morte = exemptionTypo(/^Aucune ligne/, 1)
  assert.deepEqual(rougesTypo('espace-ponctuation', { espace: [morte] }).map((r) => r.ref).at(-1), `exemption qui couvre 0 site(s) pour 1 déclaré(s) : ${morte.ancre}`)
})
