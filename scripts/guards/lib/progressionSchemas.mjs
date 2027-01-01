// Comparateur du SCHÉMA DE PROGRESSION (#905, #5362) : joint chaque table de schéma du `Source/` au
// `characteristics` de chaque niveau de `careerLevels.json`. Le schéma imprimé (LDB 07 l.41) marque chaque
// Caractéristique du niveau de Carrière qui l'ouvre ; sa FORME au `Source/` est définie par
// `scripts/raw/lib/schema-de-progression.mjs`, que ce module consomme (`estSchemaDeProgression`,
// `defautDeSchema`, `lireEnTetes`, `niveauDeCellule`) sans en rien redéfinir. Les tables se lisent par le
// parseur (`parseChapitre`, `tablesOf`, `src/data/schemas/source/decoupe/tables-de-section.ts`) sur les chapitres que sert le
// lecteur reçu (`chapitresDuLecteur`, `scripts/source/lieux.mjs`) : celui du disque par défaut, celui de la porte
// du Source sous test (`violationsDuLecteur`, `scripts/source/porteDuSource.mjs`).
//
// LIVRES : tout livre extrait du registre (`books.json`, `estLivreExtrait`) dont un chapitre porte une
// table de schéma — la liste se MESURE à chaque exécution (`livres`), aucun livre n'est nommé ici (#1825).
//
// CE QUE `src/data/refs-migrated.test.ts` NE VOIT PAS : il ne contrôle que la CARDINALITÉ (3/1/1/1) et la
// DISJONCTION des `characteristics` d'une Carrière. Une PERMUTATION entre deux niveaux satisfait les deux
// (`tueur`, LDB folio 76, niveaux 3 et 4 intervertis). Ce module compare l'AFFECTATION marque ->
// Caractéristique, niveau par niveau, et refuse nommément une table hors de sa forme canonique (`horsForme`).
//
// JOINTURE : par TITRE imprimé, dans le livre des NIVEAUX de la Carrière (celui qui imprime son Schéma),
// sous son `label`, son `labelF`, la `quote` de son emplacement `alsoIn` dans ce livre, ou, si aucun schéma du
// livre n'imprime ces noms, le titre de la section qu'adresse son `descRef` dans ce livre, ou de la première qui
// l'englobe, qu'un seul schéma imprime (`titreDeLaProse`, le titre imprimé d'une Carrière d'un livre VO au label FR ;
// HEPG glisse un sous-titre d'espèce entre le nom de la Carrière et sa prose). Les titres d'une table sont sa bannière, sa section, les sections du même chapitre au folio de la table, et la Carrière
// que nomme sa légende imprimée (`titresDeTable`), comparés à l'égalité après `normTitle` ; une table dont le folio
// titre plusieurs Carrières revient à la seule que nomme sa légende (VDM `83` l.206, l.238) ; deux tables
// qui réclament la même Carrière sont départagées par le titre imprimé, qui prime la légende. Le folio
// n'est pas un support de jointure : un `source.page` faux apparierait deux Carrières entre elles (#1640).
// Il est CONFRONTÉ : `folioEcarts` (folio déclaré par
// `careers.json` contre folio de la table au `Source/`) compte dans le code de sortie du CLI
// `scripts/data/check-progression-schemas.mjs`. Le témoin PDF du folio de la table est
// `scripts/raw/reparer-schemas-de-progression.mjs --check`.
//
// RAPPORTÉ, JAMAIS TU : une table qu'aucune Carrière de la donnée ne réclame (`bandesHorsDonnee` : exemples
// pédagogiques, Carrières d'un livre sans donnée de Carrière) ; une table que deux Carrières
// réclament (`ambigus`) ; une Carrière que deux tables réclament (`doublons`) ; une Carrière qu'aucune table
// ne couvre, par livre (`nonCouvertes`).
//
// CARRIÈRE ADAPTÉE : un livre qui dit « uses the Thief Career with the following adjustments » (DSLF 027 l.9) n'imprime
// aucun schéma. Une Carrière sans table qui se prend à la place d'une Carrière couverte (`aLaPlaceDe`) suit la table de
// celle-ci ; ce qui s'en écarte est l'ajustement du livre, rendu niveau par niveau (`ajustements`).
//
// ANGLE MORT : l'ORDRE des Caractéristiques à l'intérieur d'un niveau — le schéma imprimé est un jeu de
// cases cochées, la comparaison porte sur des ENSEMBLES.

import { readFileSync } from 'node:fs'
import { basename, join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { REGISTRE_LIVRES, estLivreExtrait } from '../../raw/_lib.mjs'
import { lireTitreDeNiveau } from '../../raw/lib/titres-de-niveau.mjs'
import { LECTEUR_DU_DISQUE, chapitresDuLecteur } from '../../source/lieux.mjs'
import { sectionDe } from '../../../src/data/schemas/source/decoupe/chapitre.ts'
import { tablesOf } from '../../../src/data/schemas/source/decoupe/tables-de-section.ts'
import {
  EN_TETES_DE_SCHEMA, defautDeSchema, estSchemaDeProgression, lireEnTetes, niveauDeCellule,
} from '../../raw/lib/schema-de-progression.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const DATA = join(ROOT, 'src', 'data')

/** Normalise un libellé pour le rapprochement titre imprimé <-> `label` de donnée : lettres et chiffres,
 *  sans accent ni casse (« Joueur d'épée » et « JOUEUR D’ÉPÉE »). @param {string} s @returns {string} */
export function normTitle(s) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

/** @param {string} f @returns {unknown} */
function readJson(f) {
  return JSON.parse(readFileSync(join(DATA, f), 'utf8'))
}

/** @type {string[] | null} */
let caracteristiques = null

/** La Caractéristique de chaque colonne du schéma, dans l'ordre de `EN_TETES_DE_SCHEMA` : l'en-tête VF
 *  (`EN_TETES_DE_SCHEMA[0]`) relié à son id par son abréviation (`characteristics.json`, champ `abr`). */
function caracteristiquesDesColonnes() {
  if (caracteristiques) return caracteristiques
  const lues = /** @type {{ id: string, abr: string }[]} */ (readJson('characteristics.json'))
  caracteristiques = EN_TETES_DE_SCHEMA[0].map((col) => {
    const c = lues.find((x) => x.abr === col)
    if (!c) throw new Error(`progressionSchemas : aucune Caractéristique d'abréviation « ${col} » dans characteristics.json`)
    return c.id
  })
  return caracteristiques
}

/** LÉGENDE imprimée d'un schéma : « Schéma de Progression de l'Agitateur » (VF, LDB `08` l.163), « Agitator
 *  Advance Scheme » (VO, CRB `018` l.163). */
const LEGENDES_DE_SCHEMA = [
  /^sch[ée]ma de progression\s+(?:(?:de la|de l['’]|d['’]|du|des|de)\s*)?(\S.*)$/iu,
  /^(\S.*?)\s+advance scheme$/iu,
]

/** La Carrière que nomme une légende de schéma, ou `null` pour tout autre titre ; balises HTML écartées
 *  (`<sup>`, LDB `08` l.3578). PURE. @param {string} titre @returns {string | null} */
export function carriereDeLegende(titre) {
  const nu = titre.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
  for (const motif of LEGENDES_DE_SCHEMA) {
    const m = motif.exec(nu)
    if (m) return m[1]
  }
  return null
}

/**
 * Les titres IMPRIMÉS d'une table — sa bannière ou sa légende, le titre de sa section, les titres des
 * sections de son chapitre ouvertes au folio de la table —, et ses LÉGENDES : la Carrière que nomme sa
 * bannière, sa section ou le bloc qui la précède s'il est une légende de schéma (`carriereDeLegende`)
 * (le bloc qui précède porte la bannière extraite en table distincte, ADE I `40` l.83). PURE.
 * @param {import('../../../src/data/schemas/source/decoupe/bloc.ts').Section[]} sections
 * @param {import('../../../src/data/schemas/source/decoupe/bloc.ts').Section} section la section de la table
 * @param {{ titre?: string }} table @param {import('../../../src/data/schemas/source/decoupe/bloc.ts').Bloc} block
 * @returns {{ titres: string[], legendes: string[] }}
 */
function titresDeTable(sections, section, table, block) {
  const lus = [table.titre, section.title, ...sections.filter((s) => s.folio === block.folio).map((s) => s.title)]
  const titres = [...new Set(lus.filter((t) => typeof t === 'string' && t !== ''))]
  const precedent = section.blocks[section.blocks.indexOf(block) - 1]?.md.replace(/[|*#-]/g, ' ') ?? ''
  const nommees = [table.titre, section.title, precedent].filter((t) => t != null).map(carriereDeLegende).filter((t) => t != null)
  return { titres, legendes: [...new Set(nommees)] }
}

/**
 * Les SCHÉMAS DE PROGRESSION d'un chapitre parsé : une entrée par table de schéma, sa place
 * (`fichier:ligne`, folio du bloc), ses titres, ses marqueurs par niveau, et son défaut de forme.
 * @param {import('../../../src/data/schemas/source/decoupe/bloc.ts').ChapitreParse} chapitre
 * @param {{ book: string, fichier: string }} lieu
 * @returns {import('./progressionSchemas.d.mts').SchemaDuSource[]}
 */
export function schemasDuChapitre(chapitre, { book, fichier }) {
  const colonnes = caracteristiquesDesColonnes()
  const out = []
  for (const section of chapitre.sections) {
    for (const { block, table } of tablesOf(section)) {
      if (!estSchemaDeProgression(table)) continue
      const defaut = defautDeSchema(table)
      /** @type {Record<string, { col: string, characteristic: string }[]>} */
      const lv = { 1: [], 2: [], 3: [], 4: [], 5: [] }
      if (defaut == null) {
        const enTetes = lireEnTetes(table.headers)?.enTetes ?? []
        table.rows[0].forEach((cellule, i) => {
          const n = niveauDeCellule(cellule)
          if (n == null) return
          lv[n].push({ col: enTetes[i], characteristic: colonnes[i] })
        })
      }
      out.push({
        book,
        page: block.folio,
        fichier,
        ligne: block.line,
        ...titresDeTable(chapitre.sections, section, table, block),
        lv,
        defaut,
      })
    }
  }
  return out
}

/** Les schémas lus, par lecteur : un lecteur n'en sert jamais un autre.
 *  @type {WeakMap<object, { livres: string[], schemas: import('./progressionSchemas.d.mts').SchemaDuSource[] }>} */
const lus = new WeakMap()

/** Les schémas de progression de tous les livres extraits du registre, lus au lecteur `lecteur` (`chapitresDuLecteur`),
 *  une fois par lecteur ; le fichier de chaque table, relatif au dépôt en séparateurs `/`, se compose du `dir` du registre.
 *  @param {Parameters<typeof chapitresDuLecteur>[1]} [lecteur] */
export function schemasDuSource(lecteur = LECTEUR_DU_DISQUE) {
  const memo = lus.get(lecteur)
  if (memo) return memo
  const schemas = []
  const livres = []
  for (const { id, dir } of REGISTRE_LIVRES.filter(estLivreExtrait)) {
    const duLivre = chapitresDuLecteur(id, lecteur).flatMap(({ parse, fichier }) =>
      schemasDuChapitre(parse, { book: id, fichier: join(dir, fichier).split('\\').join('/') }),
    )
    if (duLivre.length) livres.push(id)
    schemas.push(...duLivre)
  }
  const lu = { livres, schemas }
  lus.set(lecteur, lu)
  return lu
}

/** La section qu'adresse le `descRef` d'une Carrière, puis celles qui l'englobent, lues au `lecteur` ; vide sans `descRef`
 *  résolu. @param {any} career @param {Parameters<typeof chapitresDuLecteur>[1]} lecteur */
function ligneeDeLaProse({ descRef: ref }, lecteur) {
  const chapitre = ref && lecteur.lire(ref.book, ref.ch)
  const section = chapitre && sectionDe(chapitre, ref.parts[0])
  if (!chapitre || !section) return []
  const lignee = [section]
  for (let i = chapitre.sections.indexOf(section) - 1; i >= 0; i--)
    if (chapitre.sections[i].level < /** @type {typeof section} */ (lignee.at(-1)).level) lignee.push(chapitre.sections[i])
  return lignee
}

/** Le titre qui nomme la prose du `descRef` d'une Carrière dans le livre `book`, lu au `lecteur` : de sa section vers
 *  celles qui l'englobent, le premier que `schemasAuTitre` compte une seule fois ; à défaut celui de sa section, ou `undefined`.
 *  @param {any} career @param {string} book @param {Parameters<typeof chapitresDuLecteur>[1]} lecteur
 *  @param {(titre: string) => number} schemasAuTitre @returns {string | undefined} */
function titreDeLaProse(career, book, lecteur, schemasAuTitre) {
  if (career.descRef?.book !== book) return undefined
  const lignee = ligneeDeLaProse(career, lecteur)
  return (lignee.find((s) => schemasAuTitre(s.title) === 1) ?? lignee[0])?.title
}

/** Les noms sous lesquels un livre imprime une Carrière : ses libellés et la `quote` de l'`emplacement`, chacun aussi sans
 *  son qualifiant entre parenthèses. @param {any} career @param {{ quote?: string } | undefined} emplacement */
function nomsImprimes({ label, labelF }, emplacement) {
  const noms = [label, labelF, emplacement?.quote].filter((x) => typeof x === 'string')
  return [...noms, ...noms.map((l) => l.replace(/\s*\([^)]*\)/g, ''))]
}

/** L'emplacement d'une Carrière dans le livre `book` : son ancre `source`, ou un `alsoIn`.
 *  @param {any} career @param {string | undefined} book */
const emplacementAu = (career, book) => [career.source, ...(career.alsoIn ?? [])].find((e) => e?.book === book)

/**
 * Compare les schémas du `Source/` à `careerLevels.json`.
 * @param {{ schemas?: import('./progressionSchemas.d.mts').SchemaDuSource[], careers?: unknown, careerLevels?: unknown,
 *   lecteur?: Parameters<typeof chapitresDuLecteur>[1] }} [sources]
 *   Injection de test : par défaut, les tables du `Source/` et les fichiers de `src/data/` ; `lecteur` sert les tables
 *   (sans `schemas`) et la prose adressée des Carrières.
 * @returns {import('./progressionSchemas.d.mts').ProgressionAudit}
 */
export function auditProgressionSchemas(sources = {}) {
  const lecteur = sources.lecteur ?? LECTEUR_DU_DISQUE
  const duSource = sources.schemas ? null : schemasDuSource(lecteur)
  const schemas = sources.schemas ?? /** @type {NonNullable<typeof duSource>} */ (duSource).schemas
  const livres = sources.schemas ? [...new Set(schemas.map((s) => s.book))] : /** @type {NonNullable<typeof duSource>} */ (duSource).livres
  const careers = /** @type {any[]} */ (sources.careers ?? readJson('careers.json'))
  // Un niveau alternatif (`alternatifA`) n'est pas du Schéma de Progression de sa Carrière.
  const levels = /** @type {any[]} */ (sources.careerLevels ?? readJson('careerLevels.json')).filter((l) => !l.alternatifA)

  /** @type {Map<string, string>} livre qui imprime les niveaux, donc le Schéma, de chaque Carrière */
  const livreDesNiveaux = new Map()
  for (const l of levels) if (l.source?.book) livreDesNiveaux.set(l.carriere.id, l.source.book)

  /** @type {Map<string, number>} schémas qui impriment chaque titre ou légende, par livre */
  const titresImprimes = new Map()
  for (const s of schemas)
    for (const k of new Set([...s.titres, ...s.legendes].map((t) => `${s.book}::${normTitle(t)}`))) titresImprimes.set(k, (titresImprimes.get(k) ?? 0) + 1)

  /** @type {Map<string, any[]>} carrières par livre, indexées par titre normalisé */
  const byBookTitle = new Map()
  /** @type {Map<string, { page?: number }>} emplacement de chaque Carrière dans le livre de ses niveaux */
  const emplacementDe = new Map()
  for (const c of careers) {
    const book = livreDesNiveaux.get(c.id)
    // L'emplacement est l'ancre `source`, ou l'emplacement secondaire `alsoIn` du livre des niveaux (une
    // Carrière CRB ancre sa prose dans le livre de sa jumelle) : sa `quote` est le titre que la page imprime.
    const emplacement = emplacementAu(c, book)
    if (!book || !emplacement) continue
    emplacementDe.set(c.id, emplacement)
    // Le `label` porte parfois un qualifiant que la page n'imprime PAS dans son titre : la Mer des
    // Griffes titre « MARIN » folio 68 là où la donnée distingue « Marin (Côtier) » du Marin du LDB.
    // La clé étant portée par le LIVRE, indexer aussi la forme sans parenthèse ne crée pas de collision.
    const labels = nomsImprimes(c, emplacement)
    // La prose peut suivre le titre d'un NIVEAU, que d'autres Carrières impriment aussi (AA `13` l.16) : sa section
    // ne nomme la Carrière que si aucun schéma du livre n'imprime ses noms.
    const imprimee = labels.some((l) => titresImprimes.has(`${book}::${normTitle(l)}`))
    const prose = imprimee ? undefined : titreDeLaProse(c, book, lecteur, (t) => titresImprimes.get(`${book}::${normTitle(t)}`) ?? 0)
    for (const label of prose === undefined ? labels : [...labels, prose]) {
      const key = `${book}::${normTitle(label)}`
      const bucket = byBookTitle.get(key) ?? []
      if (!bucket.some((x) => x.id === c.id)) bucket.push(c)
      byBookTitle.set(key, bucket)
    }
  }

  /** @type {Map<string, any>} niveaux par `carriere`+`level` */
  const levelOf = new Map()
  for (const l of levels) levelOf.set(`${l.carriere.id}::${l.niveau}`, l)

  const violations = []
  const ambigus = []
  const bandesHorsDonnee = []
  const horsForme = []
  const folioEcarts = []
  /** @type {Map<string, import('./progressionSchemas.d.mts').SchemaDuSource[]>} tables appariées par Carrière */
  const tablesDe = new Map()
  const parLivre = {}

  /** @type {Map<string, import('./progressionSchemas.d.mts').SchemaDuSource[]>} tables qui réclament chaque Carrière */
  const reclamees = new Map()
  /** @type {Map<string, any>} */
  const careerDe = new Map()
  for (const s of schemas) {
    const lieu = { book: s.book, page: s.page, fichier: s.fichier, ligne: s.ligne, titres: [...new Set([...s.titres, ...s.legendes])] }
    if (s.defaut != null) {
      horsForme.push({ ...lieu, defaut: s.defaut })
      continue
    }
    /** Les Carrières que nomment `noms`. @param {string[]} noms @returns {any[]} */
    const nommeesPar = (noms) => noms.flatMap((t) => byBookTitle.get(`${s.book}::${normTitle(t)}`) ?? [])
    const parTitres = new Map(nommeesPar(s.titres).map((c) => [c.id, c]))
    const parLegendes = new Map(nommeesPar(s.legendes).map((c) => [c.id, c]))
    const toutes = new Map([...parTitres, ...parLegendes])
    const hits = toutes.size > 1 && parLegendes.size === 1 ? parLegendes : toutes
    if (hits.size === 0) {
      bandesHorsDonnee.push(lieu)
      continue
    }
    if (hits.size > 1) {
      ambigus.push({ ...lieu, candidats: [...hits.keys()] })
      continue
    }
    const [career] = hits.values()
    const parTitre = parTitres.has(career.id)
    careerDe.set(career.id, career)
    reclamees.set(career.id, [...(reclamees.get(career.id) ?? []), { s, parTitre, lieu }])
  }

  // Une Carrière que plusieurs tables réclament garde la seule qu'un titre IMPRIMÉ nomme ; celles que seule
  // une légende nomme sont hors donnée (l'exemple « Soldier Advance Scheme » d'Anatomy of a Career, CRB
  // `018` l.45, face au schéma du Soldier). Sinon le conflit est un `doublon`.
  const doublons = []
  for (const [id, ts] of reclamees) {
    const retenues = ts.length === 1 ? ts : ts.filter((t) => t.parTitre)
    if (retenues.length !== 1) {
      doublons.push({ career: id, tables: ts.map((t) => `${t.s.fichier}:${t.s.ligne}`) })
      continue
    }
    tablesDe.set(id, [retenues[0].s])
    for (const t of ts) if (t !== retenues[0]) bandesHorsDonnee.push(t.lieu)
  }

  for (const [id, [s]] of tablesDe) {
    const career = careerDe.get(id)
    parLivre[s.book] = (parLivre[s.book] ?? 0) + 1
    const page = emplacementDe.get(career.id)?.page
    if (page !== s.page) {
      folioEcarts.push({ career: career.id, book: s.book, declare: page ?? null, imprime: s.page })
    }
    for (const n of /** @type {const} */ ([1, 2, 3, 4, 5])) {
      const marques = s.lv[n]
      const source = marques.map((m) => m.characteristic).sort()
      const lvl = levelOf.get(`${career.id}::${n}`)
      if (lvl == null && marques.length === 0) continue // niveau que ni le schéma ni la donnée ne portent
      const json = lvl ? [...(lvl.characteristics ?? [])].sort() : null
      if (json != null && json.join('|') === source.join('|')) continue
      violations.push({
        career: career.id,
        book: s.book,
        level: n,
        page: s.page,
        fichier: s.fichier,
        ligne: s.ligne,
        motif: json == null ? 'niveau-absent-de-la-donnee' : 'affectation-divergente',
        json,
        source,
        marques,
      })
    }
  }

  /** Le schéma de la Carrière que `c`, sans schéma à elle, adapte (`aLaPlaceDe`). @param {any} c */
  const schemaAdapte = (c) => (tablesDe.has(c.id) ? undefined : tablesDe.get(c.aLaPlaceDe?.id)?.[0])

  // La prose d'une Carrière vit sous un titre à elle : il la nomme, il porte le nom que lui donne la légende de son
  // schéma, ou sa section enferme ce schéma et lui seul (« OWLER » enferme l'« Overland Smuggler », Salzenmund 72 l.3).
  // Un titre de niveau n'est le titre d'aucune Carrière. Une Carrière adaptée vit au paragraphe qui l'adapte, sous le titre
  // que son livre lui donne (« Nuns and Monks », DSLF 080 l.35).
  const sansTitre = []
  for (const c of careers) {
    const lignee = ligneeDeLaProse(c, lecteur)
    if (!lignee.length || schemaAdapte(c)) continue
    const { book, ch } = c.descRef
    const table = tablesDe.get(c.id)?.find((s) => s.book === book && basename(s.fichier).startsWith(`${ch} - `))
    const noms = new Set([...nomsImprimes(c, emplacementAu(c, book)), ...(table?.legendes ?? [])].map(normTitle))
    const duFichier = schemas.filter((s) => s.fichier === table?.fichier)
    const { sections } = /** @type {NonNullable<ReturnType<typeof lecteur.lire>>} */ (lecteur.lire(book, ch))
    /** @param {(typeof sections)[number]} section */
    const enfermeSonSchema = (section) => {
      const fin = sections.slice(sections.indexOf(section) + 1).find((s) => s.level <= section.level)?.line ?? Infinity
      const enfermes = duFichier.filter((s) => s.ligne > section.line && s.ligne < fin)
      return enfermes.length === 1 && enfermes[0] === table
    }
    const estSien = (s) => noms.has(normTitle(s.title)) || (s.title !== '' && !lireTitreDeNiveau(`**${s.title}**`) && enfermeSonSchema(s))
    if (!lignee.some(estSien)) sansTitre.push({ career: c.id, book, ch, ligne: lignee[0].line, titres: lignee.map((s) => s.title) })
  }

  /** @type {Record<string, string[]>} */
  const nonCouvertes = {}
  const ajustements = []
  let adaptees = 0
  for (const c of careers) {
    if (tablesDe.has(c.id)) continue
    const base = schemaAdapte(c)
    if (base) {
      adaptees++
      for (const n of /** @type {const} */ ([1, 2, 3, 4, 5])) {
        const source = base.lv[n].map((m) => m.characteristic)
        const json = levelOf.get(`${c.id}::${n}`)?.characteristics ?? []
        const [ote, mis] = [source.filter((x) => !json.includes(x)), json.filter((/** @type {string} */ x) => !source.includes(x))]
        if (ote.length || mis.length) ajustements.push({ career: c.id, base: c.aLaPlaceDe.id, level: n, ote, mis })
      }
      continue
    }
    const book = livreDesNiveaux.get(c.id) ?? c.source?.book ?? '(sans source)'
    ;(nonCouvertes[book] ??= []).push(c.id)
  }

  return {
    violations,
    ambigus,
    doublons,
    bandesHorsDonnee,
    horsForme,
    folioEcarts,
    sansTitre,
    nonCouvertes,
    adaptees,
    ajustements,
    parLivre,
    totalTables: schemas.length,
    totalCarrieres: careers.length,
    couvertes: tablesDe.size,
    livres,
  }
}

/** Rend un désaccord en une ligne DIAGNOSTIQUE : place de la table au `Source/`, folio, niveau, marqueurs
 *  lus, valeur JSON contre valeur du `Source/`.
 *  @param {import('./progressionSchemas.d.mts').ProgressionViolation} v @returns {string} */
export function formatViolation(v) {
  const marques = v.marques.map((m) => m.col).join(', ')
  return (
    `${v.career} niveau ${v.level} (${v.book} folio ${v.page}, ${v.fichier}:${v.ligne}) : ` +
    `JSON [${(v.json ?? []).join(', ') || '—'}] vs Source [${v.source.join(', ') || '—'}]` +
    (marques ? ` — colonnes marquées : ${marques}` : ' — aucune colonne marquée')
  )
}
