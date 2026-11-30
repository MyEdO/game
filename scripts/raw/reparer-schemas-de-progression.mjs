// RÉPARATION des SCHÉMAS DE PROGRESSION d'un livre extrait (#5362) : pose au `Source/` les marqueurs de
// niveau de Carrière que le PDF imprime (LDB 07 l.41) et que l'extraction a perdus — les icônes des
// Niveaux 2, 3 et 4 n'ont aucun caractère, le `h` du Niveau 1 tombe parfois hors de sa table. Elle ne
// relève rien elle-même : elle LANCE le relevé `releve-schemas-de-progression.py <id>` (précédent :
// `anchor-fill.mjs`, qui lance `lib/pdf-lignes.py`), et écrit ce qu'il rend, à trois sortes de sites :
//  — TABLES : chaque bande relevée s'apparie à sa table du `.md` (folio roulant de sa première ligne,
//    puis ordre de lecture ; le titre de Carrière, second témoin, est rendu s'il manque dans les lignes
//    qui précèdent la table) ; la table se réécrit à la forme canonique du parseur
//    (`scripts/raw/lib/schema-de-progression.mjs#lignesDeSchema`), le `h` hors table d'une
//    extraction (AA `06` l.430) rejoint sa cellule ;
//  — TITRES DE NIVEAU : chaque titre relevé reçoit le glyphe de son niveau, à la forme canonique de
//    `lib/titres-de-niveau.mjs` ; un titre du `.md` que le PDF n'imprime précédé d'aucune icône (exemple
//    CRB `018` l.53) est laissé et nommé ;
//  — PROSE : le glyphe se pose entre les mots imprimés juste avant et juste après l'icône.
// Règle utilisateur, verbatim (2026-09-20) : « Il est interdit de réécrire le texte. On peut réparer
// le texte s'il est tronqué/mélangé car l'extraction n'est pas parfaite. »
// REFUS D'ÉCRIRE : un appariement manquant ou ambigu, un échec du relevé, une table qui ne tient pas
// dans ses lignes, un site de prose introuvable ; et, par fichier, un MULTI-ENSEMBLE DE MOTS qui
// change hors des glyphes de niveau, une ligne hors site changée, un nombre de lignes changé.
//
// Usage : node scripts/raw/reparer-schemas-de-progression.mjs <id du livre> [--apply | --check]
// Sans option, rend ce qu'il ferait. `--check` (PDF requis) : exit 1 si le `.md` ne dit pas déjà ce que
// le PDF imprime — c'est aussi le témoin PDF du folio d'ancre d'une table (#1640). Idempotent.
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { livreExtraitDe } from './_lib.mjs'
import { lireDossier } from './check-source-format.mjs'
import { formeCanonique, lireTitreDeNiveau, lireTitreEnGras } from './lib/titres-de-niveau.mjs'
import { ecartDeMots, motsDe } from './reparer-mobilier.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'
import { parseTable, stripSpans } from '../../src/data/schemas/source/decoupe.ts'
import { foliosRoulants } from '../../src/data/schemas/source/ancre-vide.ts'
import {
  EN_TETES_DE_SCHEMA, GLYPHES_DE_NIVEAU, estSchemaDeProgression, lireEnTetes, glypheDe, lignesDeSchema,
} from './lib/schema-de-progression.mjs'

const RELEVE = fileURLToPath(new URL('./releve-schemas-de-progression.py', import.meta.url))
const PYTHON = process.platform === 'win32' ? 'python' : 'python3'

/** Ordre des colonnes du relevé (`COLS` de `releve-schemas-de-progression.py`). */
const COLS = ['CC', 'CT', 'F', 'E', 'I', 'Ag', 'Dex', 'Int', 'FM', 'Soc']
/** Lignes de texte, au-dessus d'une table, où son titre de Carrière se cherche. */
const FENETRE_DE_TITRE = 40

const SPANS = /<span[^>]*>\s*<\/span>/g
const LIGNE_DE_TABLE = (l) => stripSpans(l).trim().startsWith('|')
const H_HORS_TABLE = /^(?:[hH]\s*){1,3}$/
const GLYPHES = new Set(['h', 'H', ...Object.values(GLYPHES_DE_NIVEAU)])
/** SCHÉMA EN PROSE : les dix en-têtes en gras, les marqueurs rescapés, puis le paragraphe voisin, soudés
 *  sur une ligne (LDB `07` l.13, l'exemple du folio 46). Seul site qui AJOUTE des lignes. */
const EN_PROSE = new RegExp(`^((?:<span[^>]*>\\s*</span>)*)\\*\\*(${EN_TETES_DE_SCHEMA.map((e) => e.join(' ')).join('|')})\\*\\*\\s*((?:[${[...GLYPHES].join('')}]\\s+)*)(.*\\S)\\s*$`)

/** Clé de comparaison d'un texte : lettres et chiffres, sans accent ni casse. PURE. */
export const cleDe = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '')

/** Le relevé d'un livre : `{ bandes, titresDeNiveau, prose, echecs }`. LÈVE si le relevé ne s'exécute pas. */
export function lancerReleve(id) {
  const r = spawnSync(PYTHON, ['-B', RELEVE, id], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (r.status !== 0 && r.status !== 1) throw new Error(`relevé ${id} : exit ${r.status}\n${r.stderr}`)
  const [livre] = JSON.parse(r.stdout)
  return livre
}

/**
 * Les SCHÉMAS d'un texte, en forme ou cassés (`estSchemaDeProgression`), dans l'ordre du fichier, avec le
 * folio roulant de leur première ligne (`depart` : celui qui court à la fin du fichier précédent). PURE.
 * Un DÉBORD d'en-tête (`lireEnTetes`) porte la ligne de prose qu'il prolonge (`ligneDeProseInachevee`).
 * @returns {{ debut: number, fin: number, horsTable: number | null, ancres: string, banniere?: string, enTetes: readonly string[], debord?: string, prose?: number | null, folio: number | null, avant: string[] }[]}
 */
export function schemasDuTexte(texte, depart = null) {
  const lignes = texte.split('\n')
  const folios = foliosRoulants(lignes)
  const out = []
  for (let i = 0; i < lignes.length; i += 1) {
    const enProse = EN_PROSE.exec(lignes[i])
    if (enProse) {
      const [, ancres, tete, , reste] = enProse
      const enTetes = EN_TETES_DE_SCHEMA.find((e) => e.join(' ') === tete)
      out.push({ debut: i, fin: i, horsTable: null, ancres, enTetes, reste, folio: folios[i] ?? depart, avant: lignes.slice(Math.max(0, i - FENETRE_DE_TITRE), i) })
      continue
    }
    if (!LIGNE_DE_TABLE(lignes[i])) continue
    let fin = i
    while (fin + 1 < lignes.length && LIGNE_DE_TABLE(lignes[fin + 1])) fin += 1
    const bloc = lignes.slice(i, fin + 1)
    const table = parseTable(bloc.map(stripSpans).join('\n'))
    if (table && estSchemaDeProgression(table)) {
      const { enTetes, debord } = [table.headers, ...table.rows].map(lireEnTetes).find(Boolean)
      let suivante = fin + 1
      while (suivante < lignes.length && stripSpans(lignes[suivante]).trim() === '' && suivante <= fin + 2) suivante += 1
      const horsTable = suivante < lignes.length && H_HORS_TABLE.test(stripSpans(lignes[suivante]).trim()) ? suivante : null
      const ancres = bloc.map((l) => (l.match(SPANS) ?? []).join('')).join('')
      out.push({
        debut: i,
        fin,
        horsTable,
        ancres,
        ...(table.titre == null ? {} : { banniere: table.titre }),
        enTetes,
        ...(debord.length ? { debord: debord.join(' '), prose: ligneDeProseInachevee(lignes, i, fin, folios) } : {}),
        folio: folios[i] ?? depart,
        avant: lignes.slice(Math.max(0, i - FENETRE_DE_TITRE), i),
      })
    }
    i = fin
  }
  return out
}

/** Ponctuation qui CLÔT une phrase : une ligne qui s'y achève n'attend aucun débord. */
const CLOT = /[.!?»:;…]\**$/

/** Ligne de PARAGRAPHE : ouverte sur une lettre, d'au moins une phrase de long (une entrée de liste de
 *  compétences, `Perception de la Magie`, n'en est pas une). */
const PARAGRAPHE = /^\p{L}.{79,}$/u

/**
 * Index de la ligne de prose que prolonge le débord d'une table `debut`..`fin`, ou `null` : la dernière
 * ligne de prose avant elle si elle reste inachevée (ADE I `07` l.136), sinon le premier paragraphe
 * inachevé qui la suit sur le même folio (ADE II `02` l.1045 : la colonne voisine de la table). PURE.
 */
function ligneDeProseInachevee(lignes, debut, fin, folios) {
  for (let k = debut - 1; k >= 0; k -= 1) {
    const l = stripSpans(lignes[k]).trim()
    if (l === '' || /^#{1,6}\s/.test(l) || /^\*\*[^*]+\*\*$/.test(l)) continue
    if (!CLOT.test(l)) return k
    break
  }
  for (let k = fin + 1; k < lignes.length && folios[k] === folios[debut]; k += 1) {
    const l = stripSpans(lignes[k]).trim()
    if (PARAGRAPHE.test(l) && !CLOT.test(l)) return k
  }
  return null
}

/** Dernier folio roulant d'un texte, ou `depart`. PURE. */
const folioFinal = (texte, depart) => foliosRoulants(texte.split('\n')).findLast((f) => f != null) ?? depart

/**
 * Appariement des BANDES relevées aux SCHÉMAS du `.md`, folio par folio dans l'ordre de lecture. PURE.
 * @param {{ folio: number | null, titre: string | null, colonnes: Record<string, unknown> }[]} bandes
 * @param {{ fichier: string, f: number, schema: ReturnType<typeof schemasDuTexte>[number] }[]} schemas
 * @returns {{ paires: { bande: object, fichier: string, f: number, schema: object, temoin: boolean }[], refus: string[] }}
 */
export function apparierBandes(bandes, schemas) {
  const refus = []
  const parFolio = (xs, folio) => xs.filter((x) => x.folio === folio)
  const folios = [...new Set([...bandes.map((b) => b.folio), ...schemas.map((s) => s.schema.folio)])]
  const paires = []
  for (const folio of folios) {
    const bs = parFolio(bandes, folio)
    const ss = schemas.filter((s) => s.schema.folio === folio)
    if (bs.length !== ss.length) {
      refus.push(`folio ${folio} : ${bs.length} bande(s) relevée(s) [${bs.map((b) => b.titre).join(', ')}] pour ${ss.length} table(s) au .md [${ss.map((s) => `${s.fichier}:${s.schema.debut + 1}`).join(', ')}]`)
      continue
    }
    bs.forEach((bande, k) => {
      const { fichier, f, schema } = ss[k]
      const titre = cleDe(bande.titre)
      const temoin = !titre || [...schema.avant, schema.banniere ?? ''].some((l) => cleDe(l).includes(titre))
      paires.push({ bande, fichier, f, schema, temoin })
    })
  }
  return { paires, refus }
}

/**
 * Appariement des TITRES DE NIVEAU relevés à ceux du `.md`, dans l'ordre du livre, le texte du titre pour
 * témoin : un titre du `.md` sans titre relevé au même texte est SAUTÉ (sans icône imprimée). PURE.
 * @param {{ texte: string, niveau: number }[]} releves
 * @param {{ fichier: string, ligne: number, titre: string }[]} titres
 */
export function apparierTitres(releves, titres) {
  const paires = []
  const sautes = []
  let j = 0
  for (const r of releves) {
    const cle = cleDe(r.texte)
    const k = titres.findIndex((t, i) => i >= j && cleDe(t.titre) === cle)
    if (k < 0) return { paires, sautes, refus: [`titre relevé « ${r.texte} » (niveau ${r.niveau}, folio ${r.folio}) introuvable au .md après ${titres[j - 1] ? `${titres[j - 1].fichier}:${titres[j - 1].ligne}` : 'le début du livre'}`] }
    sautes.push(...titres.slice(j, k))
    paires.push({ releve: r, titre: titres[k] })
    j = k + 1
  }
  sautes.push(...titres.slice(j))
  return { paires, sautes, refus: [] }
}

const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Motif d'un mot imprimé : apostrophe droite ou typographique indifférente. */
const motif = (mot) => echapper(mot).replace(/['’]/g, "['’]")

/**
 * Pose des glyphes de PROSE : chaque entrée relevée, dans l'ordre de lecture, se cherche après la
 * précédente sur les lignes de son folio — `avant`, un blanc, `apres` — et le glyphe s'y insère. Une
 * entrée dont le glyphe est déjà posé est vérifiée, jamais doublée. Mute `lignesParFichier`. PURE au
 * sens du disque.
 * @returns {{ sites: { fichier: string, ligne: number }[], refus: string[] }}
 */
export function poserProse(entrees, fichiers, lignesParFichier, foliosParFichier) {
  const sites = []
  const refus = []
  let curseur = { f: 0, l: 0, c: 0 }
  for (const e of entrees) {
    const glyphe = GLYPHES_DE_NIVEAU[e.niveau]
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${motif(e.avant)}(\\s*)(?:([②③④])\\s*)?(?=${motif(e.apres)})`, 'gu')
    let trouve = null
    for (let f = curseur.f; f < fichiers.length && !trouve; f += 1) {
      const lignes = lignesParFichier[f]
      for (let l = f === curseur.f ? curseur.l : 0; l < lignes.length && !trouve; l += 1) {
        if (foliosParFichier[f][l] !== e.folio) continue
        re.lastIndex = f === curseur.f && l === curseur.l ? curseur.c : 0
        const m = re.exec(lignes[l])
        if (m) trouve = { f, l, m }
      }
    }
    if (!trouve) {
      refus.push(`prose : « ${e.avant} [niveau ${e.niveau}] ${e.apres} » introuvable au folio ${e.folio}`)
      continue
    }
    const { f, l, m } = trouve
    if (m[2] != null && m[2] !== glyphe) {
      refus.push(`prose : ${fichiers[f]}:${l + 1} porte ${m[2]} où le PDF imprime le niveau ${e.niveau}`)
      continue
    }
    const fin = m.index + m[0].length
    const avant = m[0].slice(0, m[0].length - m[0].slice(m[0].search(/\s*(?:[②③④]\s*)?$/u)).length)
    const pose = `${avant} ${glyphe}${/^[\p{L}\p{N}]/u.test(e.apres) ? ' ' : ''}`
    if (pose !== m[0]) {
      lignesParFichier[f][l] = remplacer(lignesParFichier[f][l], m.index, fin, pose)
      sites.push({ fichier: fichiers[f], ligne: l + 1 })
    }
    curseur = { f, l, c: m.index + pose.length }
  }
  return { sites, refus }
}

/** Remplace `[debut, fin)` d'une ligne. PURE. */
const remplacer = (ligne, debut, fin, par) => ligne.slice(0, debut) + par + ligne.slice(fin)

const BALISE = /<[^>]+>/g
/** Multi-ensemble des mots d'un texte, balises HTML (`<br>`, `<sup>`, `<span>`) et glyphes de niveau exclus. PURE. */
const motsHorsGlyphes = (texte) => new Map([...motsDe(texte.replace(BALISE, ' '))].filter(([m]) => !GLYPHES.has(m)))

/** Le verdict de fidélité d'un fichier réparé : `null`, ou ce qui cloche. PURE. `apres` = ses lignes
 *  d'avant réécrites, une ligne de schéma en prose dépliée en plusieurs (`\n`) comptant pour une.
 *  Mots : multi-ensemble égal aux glyphes près. Lignes : même nombre, hors sites l'après est l'avant. */
export function infidelite(avant, apres, lignesDeSites) {
  const { retires, ajoutes } = ecartDeMots(motsHorsGlyphes(avant), motsHorsGlyphes(apres.join('\n')))
  const dit = (m) => [...m].map(([k, n]) => `${k}×${n}`).join(' ')
  if (ajoutes.size) return `mots AJOUTÉS : ${dit(ajoutes)}`
  if (retires.size) return `mots RETIRÉS : ${dit(retires)}`
  const a = avant.split('\n')
  const b = apres
  if (a.length !== b.length) return `${a.length} ligne(s) avant, ${b.length} après`
  const i = a.findIndex((l, k) => l !== b[k] && !lignesDeSites.has(k + 1))
  return i < 0 ? null : `l.${i + 1} hors site changée : « ${a[i].slice(0, 60)} »`
}

/**
 * La RÉPARATION d'un livre sur son relevé — PURE : `fichiers` = `[{ nom, texte }]` dans l'ordre du livre.
 * @returns {{ ecrits: { nom: string, texte: string, sites: number[] }[], refus: string[], notes: string[], comptes: object }}
 */
export function reparerLivre(fichiers, releve) {
  const refus = releve.echecs.map((e) => `relevé : page PDF ${e.page} folio ${e.folio} y=${e.y} : ${e.motif} ${JSON.stringify(e.candidats)}`)
  const notes = []
  const lignesParFichier = fichiers.map((f) => f.texte.split('\n'))
  const foliosParFichier = []
  const schemas = []
  const titres = []
  let depart = null
  fichiers.forEach(({ nom, texte }, f) => {
    const folios = foliosRoulants(lignesParFichier[f])
    let courant = depart
    foliosParFichier.push(folios.map((x) => (courant = x ?? courant)))
    for (const schema of schemasDuTexte(texte, depart)) schemas.push({ fichier: nom, f, schema })
    lignesParFichier[f].forEach((l, i) => {
      const deNiveau = lireTitreDeNiveau(l)
      const lu = deNiveau ?? lireTitreEnGras(l)
      if (lu) titres.push({ fichier: nom, f, ligne: i + 1, titre: lu.titre, lu, deNiveau: deNiveau != null })
    })
    depart = folioFinal(texte, depart)
  })
  const sitesParFichier = fichiers.map(() => new Set())

  const tables = apparierBandes(releve.bandes, schemas)
  refus.push(...tables.refus)
  for (const { bande, fichier, f, schema, temoin } of tables.paires) {
    if (!temoin) notes.push(`témoin de titre muet : « ${bande.titre} » absent des ${FENETRE_DE_TITRE} lignes au-dessus de ${fichier}:${schema.debut + 1} (folio ${bande.folio})`)
    const marques = COLS.map((c) => bande.colonnes[c])
    const neuves = lignesDeSchema({ banniere: schema.banniere, enTetes: schema.enTetes, marques })
    if (schema.reste != null) {
      lignesParFichier[f][schema.debut] = [schema.ancres + neuves[0], ...neuves.slice(1), '', schema.reste].join('\n')
      sitesParFichier[f].add(schema.debut + 1)
      continue
    }
    const place = schema.fin - schema.debut + 1
    if (neuves.length > place) {
      refus.push(`${fichier}:${schema.debut + 1} : la forme canonique prend ${neuves.length} lignes, la table en a ${place}`)
      continue
    }
    if (schema.debord != null) {
      const k = schema.prose
      if (k == null) {
        refus.push(`${fichier}:${schema.debut + 1} : débord d'en-tête « ${schema.debord} » sans ligne de prose inachevée autour de la table`)
        continue
      }
      lignesParFichier[f][k] = `${lignesParFichier[f][k].trimEnd()} ${schema.debord}`
      sitesParFichier[f].add(k + 1)
    }
    neuves[0] = schema.ancres + neuves[0]
    while (neuves.length < place) neuves.push('')
    neuves.forEach((l, k) => {
      if (lignesParFichier[f][schema.debut + k] === l) return
      lignesParFichier[f][schema.debut + k] = l
      sitesParFichier[f].add(schema.debut + k + 1)
    })
    if (schema.horsTable != null) {
      const vieille = lignesParFichier[f][schema.horsTable]
      lignesParFichier[f][schema.horsTable] = (vieille.match(SPANS) ?? []).join('')
      sitesParFichier[f].add(schema.horsTable + 1)
    }
  }

  const appariement = apparierTitres(releve.titresDeNiveau, titres)
  refus.push(...appariement.refus)
  for (const t of appariement.sautes.filter((s) => s.deNiveau)) notes.push(`titre sans icône imprimée, laissé tel quel : ${t.fichier}:${t.ligne} ${t.titre}`)
  for (const { releve: r, titre: t } of appariement.paires) {
    const glyphe = r.niveau === 1 ? r.glyphe : glypheDe(r.niveau)
    const [ligne, ...suite] = formeCanonique({ ...t.lu, glyphe })
    if (suite.length) {
      refus.push(`${t.fichier}:${t.ligne} : titre soudé — geste node scripts/raw/reparer-titres-de-niveau.mjs d'abord`)
      continue
    }
    if (lignesParFichier[t.f][t.ligne - 1] === ligne) continue
    lignesParFichier[t.f][t.ligne - 1] = ligne
    sitesParFichier[t.f].add(t.ligne)
  }

  const prose = poserProse(releve.prose, fichiers.map((f) => f.nom), lignesParFichier, foliosParFichier)
  refus.push(...prose.refus)
  for (const s of prose.sites) sitesParFichier[fichiers.findIndex((f) => f.nom === s.fichier)].add(s.ligne)

  const ecrits = []
  fichiers.forEach(({ nom, texte: avant }, f) => {
    const texte = lignesParFichier[f].join('\n')
    if (texte === avant) return
    const faute = infidelite(avant, lignesParFichier[f], sitesParFichier[f])
    if (faute) refus.push(`${nom} : ${faute}`)
    else ecrits.push({ nom, texte, sites: [...sitesParFichier[f]].sort((a, b) => a - b), ajoutees: texte.split('\n').length - lignesParFichier[f].length })
  })
  const comptes = { bandes: releve.bandes.length, tables: schemas.length, titres: appariement.paires.length, prose: prose.sites.length }
  return { ecrits, refus, notes, comptes }
}

function main() {
  const [id, ...args] = process.argv.slice(2)
  if (!id) { console.error('usage : node scripts/raw/reparer-schemas-de-progression.mjs <id du livre> [--apply | --check]'); process.exitCode = 2; return }
  const livre = livreExtraitDe(id)
  if (!livre) { console.error(`reparer-schemas-de-progression : aucun livre extrait d'id « ${id} » au registre`); process.exitCode = 2; return }
  const dir = String(livre.dir).split('\\').join('/').replace(/\/$/, '')
  const apply = args.includes('--apply')
  const check = args.includes('--check')
  const { ecrits, refus, notes, comptes } = reparerLivre(lireDossier(dir), lancerReleve(id))
  for (const n of notes) console.log(`NOTE ${n}`)
  for (const e of ecrits) console.log(`${dir}/${e.nom} : ${e.sites.length} ligne(s) — l.${e.sites.join(', l.')}${e.ajoutees ? ` — ${e.ajoutees} ligne(s) AJOUTÉE(S) : les références décalent, chaîne de docs/ajouter-un-livre-source.md §7 avant le commit` : ''}`)
  for (const r of refus) console.log(`REFUS ${r}`)
  const bilan = `${id} : ${comptes.bandes} bande(s) relevée(s), ${comptes.tables} table(s) de schéma au .md, ${comptes.titres} titre(s) de niveau apparié(s), ${ecrits.length} fichier(s) à écrire`
  if (refus.length) { console.log(`${bilan} — rien n'est écrit : ${refus.length} refus.`); process.exitCode = 1; return }
  if (check) {
    console.log(ecrits.length ? `${bilan} — le .md ne dit pas ce que le PDF imprime (geste : node scripts/raw/reparer-schemas-de-progression.mjs ${id} --apply)` : `${bilan} — OK, le .md dit ce que le PDF imprime.`)
    if (ecrits.length) process.exitCode = 1
    return
  }
  if (!apply) { console.log(`${bilan} — --apply pour écrire`); return }
  for (const e of ecrits) writeFileSync(`${dir}/${e.nom}`, e.texte)
  console.log(`${bilan} — écrits.`)
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
