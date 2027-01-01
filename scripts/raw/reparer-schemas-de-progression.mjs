// RÉPARATION des SCHÉMAS DE PROGRESSION d'un livre extrait (#5362) : pose au `Source/` les marqueurs de
// niveau de Carrière que le PDF imprime (LDB 07 l.41) et que l'extraction a perdus — les icônes des
// Niveaux 2 à 5 n'ont aucun caractère, le `h` du Niveau 1 tombe parfois hors de sa table. Elle ne
// relève rien elle-même : elle LANCE le relevé `releve-schemas-de-progression.py <id>` (précédent :
// `anchor-fill.mjs`, qui lance `lib/pdf-lignes.py`), et écrit ce qu'il rend, à quatre sortes de sites :
//  — TABLES : chaque bande relevée s'apparie à sa table du `.md` (folio roulant de sa première ligne,
//    puis ordre de lecture ; le titre de Carrière, second témoin, est rendu s'il manque dans les lignes
//    qui précèdent la table) ; la table se réécrit à la forme canonique du parseur
//    (`scripts/raw/lib/schema-de-progression.mjs#lignesDeSchema`), le `h` hors table d'une
//    extraction (AA `39` l.21 à `5170b8afbb^`) rejoint sa cellule ;
//  — TRACES : une bande sans table dont le `.md` n'a gardé que la rangée d'en-têtes, à plat ou en table
//    déformée, avec ou sans ses `h` : la trace qui suit le titre de la Carrière de la bande
//    devient sa table (`poserTraces`) ; une Carrière entière versée dans cette table se déplie en paragraphes ;
//  — TITRES DE NIVEAU : chaque titre relevé reçoit le glyphe de son niveau, à la forme canonique de
//    `lib/titres-de-niveau.mjs` ;
//  — PROSE : le glyphe (`h`/`H` imprimé, ou celui du niveau de l'icône) se pose entre les mots imprimés
//    juste avant et juste après lui.
// Règle utilisateur, verbatim (2026-09-20) : « Il est interdit de réécrire le texte. On peut réparer
// le texte s'il est tronqué/mélangé car l'extraction n'est pas parfaite. »
// REFUS, chacun nommé, qui laisse son site tel quel sans retenir les autres (exit 1) : un appariement manquant
// ou ambigu (la table peut être celle d'une Carrière voisine sans titre au `.md`), un titre du `.md` qui porte un
// glyphe de niveau sans titre relevé, un échec du relevé (toute sa page est retenue), une table qui ne tient pas dans
// ses lignes, un site de prose introuvable. REFUS D'ÉCRIRE un fichier : un MULTI-ENSEMBLE DE MOTS qui change hors des
// glyphes de niveau, une ligne hors site changée, un nombre de lignes changé hors des traces.
//
// Usage : node scripts/raw/reparer-schemas-de-progression.mjs <clé du livre> [--releve <json>] [--apply | --check]
// `--releve` rejoue un relevé enregistré (`releve-schemas-de-progression.py <clé> --sortie <json>`), par exemple celui
// d'un interpréteur qui a PyMuPDF.
// Sans option, rend ce qu'il ferait. `--check` (PDF requis) : exit 1 si le `.md` ne dit pas déjà ce que
// le PDF imprime — c'est aussi le témoin PDF du folio d'ancre d'une table (#1640). Idempotent.
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { livreExtraitDe } from './_lib.mjs'
import { lireDossier } from './check-source-format.mjs'
import { formeCanonique, lireTitreDeNiveau, lireTitreEnGras } from './lib/titres-de-niveau.mjs'
import { ecartDeMots, motsDe } from './reparer-mobilier.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'
import { cellulesDe, estSeparateur } from '../../src/data/schemas/source/decoupe/table.ts'
import { estLigneDeTable, stripSpans } from '../../src/data/schemas/source/decoupe/bloc.ts'
import { foliosRoulants } from '../../src/data/schemas/source/ancre-vide.ts'
import {
  EN_TETES_DE_SCHEMA, lireEnTetes, glypheDe, lignesDeSchema, tablesDeSchema,
} from './lib/schema-de-progression.mjs'
import { GLYPHES_DE_NIVEAU, MARQUES_DE_NIVEAU_1 } from '../../src/data/schemas/source/glyphes-de-niveau.ts'

const RELEVE = fileURLToPath(new URL('./releve-schemas-de-progression.py', import.meta.url))
const PYTHON = process.platform === 'win32' ? 'python' : 'python3'

/** Ordre des colonnes du relevé (`COLS` de `releve-schemas-de-progression.py`). */
const COLS = ['CC', 'CT', 'F', 'E', 'I', 'Ag', 'Dex', 'Int', 'FM', 'Soc']
/** Lignes de texte, au-dessus d'une table, où son titre de Carrière se cherche. */
const FENETRE_DE_TITRE = 40

const SPANS = /<span[^>]*>\s*<\/span>/g
const H_HORS_TABLE = /^(?:[hH]\s*){1,3}$/
/** Les dix en-têtes à plat et les glyphes de niveau que l'extraction a gardés derrière eux ; suivis d'un chiffre, ils
 *  sont ceux d'un profil. */
const EN_TETES_A_PLAT = new RegExp(`(?<![\\p{L}\\p{N}])(${EN_TETES_DE_SCHEMA.map((e) => e.join('\\s+')).join('|')})(?![\\p{L}\\p{N}])(?!\\**\\s*[+–—-]?\\d)\\**(?:\\s+[hH](?=\\s|$))*`, 'u')
/** La LÉGENDE imprimée d'un schéma : ce que porte la ligne des en-têtes devant eux. */
const LEGENDE = /advance scheme$|^sch[ée]ma de progression/iu
const GLYPHES = new Set([...MARQUES_DE_NIVEAU_1, ...Object.values(GLYPHES_DE_NIVEAU)])

/** Clé de comparaison d'un texte : lettres et chiffres, sans accent ni casse. PURE. */
export const cleDe = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '')

/** Le relevé d'un livre : `{ bandes, titresDeNiveau, prose, echecs }`, lu dans `fichier` (ce que le relevé a écrit
 *  par `--sortie`) ou, sans lui, exécuté. LÈVE si le fichier ne relève pas ce livre, ou si le relevé ne s'exécute pas. */
export function lancerReleve(id, fichier = null) {
  if (fichier == null) return lireReleve(id, spawnSync(PYTHON, ['-B', RELEVE, id], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }))
  const releve = JSON.parse(readFileSync(fichier, 'utf8')).find((l) => l.livre === id)
  if (!releve) throw new Error(`relevé ${id} : ${fichier} ne porte pas ce livre`)
  return releve
}

/** Le relevé que rend une exécution du relevé : exit 0, ou 1 (échecs nommés), avec le JSON sur la sortie
 *  standard. LÈVE sinon, en nommant le livre et ce que le relevé a dit — un PDF introuvable (`pdf-de.mjs`
 *  nomme le chemin tenté) sort en exit 1 sans JSON. PURE. */
export function lireReleve(id, { status, stdout, stderr }) {
  if ((status === 0 || status === 1) && stdout?.trim()) return JSON.parse(stdout)[0]
  throw new Error(`relevé ${id} : exit ${status}, aucun relevé rendu — ${String(stderr ?? '').trim()}`)
}

/**
 * Les SCHÉMAS d'un texte, en forme ou cassés (`tablesDeSchema`), dans l'ordre du fichier, avec le
 * folio roulant de leur première ligne (`depart` : celui qui court à la fin du fichier précédent). PURE.
 * Un DÉBORD d'en-tête (`lireEnTetes`) porte la ligne de prose qu'il prolonge (`ligneDeProseInachevee`).
 * @returns {{ debut: number, fin: number, horsTable: number | null, ancres: string, banniere?: string, enTetes: readonly string[], debord?: string, prose?: number | null, folio: number | null, avant: string[] }[]}
 */
export function schemasDuTexte(texte, depart = null) {
  const lignes = texte.split('\n')
  const folios = foliosRoulants(lignes)
  return tablesDeSchema(texte).map(({ debut: i, fin, table }) => {
    const { enTetes, debord } = [table.headers, ...table.rows].map(lireEnTetes).find(Boolean)
    let suivante = fin + 1
    while (suivante < lignes.length && stripSpans(lignes[suivante]).trim() === '' && suivante <= fin + 2) suivante += 1
    const horsTable = suivante < lignes.length && H_HORS_TABLE.test(stripSpans(lignes[suivante]).trim()) ? suivante : null
    const ancres = lignes.slice(i, fin + 1).map((l) => (l.match(SPANS) ?? []).join('')).join('')
    return {
      debut: i,
      fin,
      horsTable,
      ancres,
      ...(table.titre == null ? {} : { banniere: table.titre }),
      enTetes,
      ...(debord.length ? { debord: debord.join(' '), prose: ligneDeProseInachevee(lignes, i, fin, folios) } : {}),
      folio: folios[i] ?? depart,
      avant: lignes.slice(Math.max(0, i - FENETRE_DE_TITRE), i),
    }
  })
}

/** Ponctuation qui CLÔT une phrase : une ligne qui s'y achève n'attend aucun débord. */
const CLOT = /[.!?»:;…]\**$/

/** Ligne de PARAGRAPHE : ouverte sur une lettre, d'au moins une phrase de long (une entrée de liste de
 *  compétences, `Perception de la Magie`, n'en est pas une). */
const PARAGRAPHE = /^\p{L}.{79,}$/u

/**
 * Index de la ligne de prose que prolonge le débord d'une table `debut`..`fin`, ou `null` : la dernière
 * ligne de prose avant elle si elle reste inachevée (ADE I `40` l.134), sinon le premier paragraphe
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

/** Les SCHÉMAS d'un livre (`schemasDuTexte`), chacun avec son fichier ; le folio court d'un fichier au suivant. PURE. */
function schemasDuLivre(fichiers) {
  let depart = null
  return fichiers.flatMap(({ nom, texte }, f) => {
    const ici = schemasDuTexte(texte, depart).map((schema) => ({ fichier: nom, f, schema }))
    depart = folioFinal(texte, depart)
    return ici
  })
}

/** Une rangée d'une Carrière versée en table, rendue à la forme de ses voisines : titre de niveau, intertitre,
 *  rubrique en gras ; `null` si elle prolonge la rangée d'avant. PURE. */
function paragrapheDeRangee(texte, titresReleves) {
  const nu = texte.replace(/^[hH]\s+/, '')
  if (titresReleves.has(cleDe(nu))) return formeCanonique({ ancres: '', glyphe: null, titre: nu, suite: null })[0]
  if (/^Career Path$/i.test(texte)) return `#### **${texte}**`
  const rubrique = /^(Skills|Talents|Trappings):(.*)$/s.exec(texte)
  return rubrique ? `**${rubrique[1]}:**${rubrique[2]}` : null
}

/**
 * Les TRACES de schéma d'un texte : une rangée d'en-têtes hors de toute table de schéma, à plat sur une ligne ou
 * dans une table déformée. Chacune dit les lignes `debut`..`fin` qu'elle occupe, sa légende (`banniere`), ce qui la
 * suit sur ses lignes (`reste`), et, au-dessus d'elle, les lignes du `.md` (`avant`) et leurs titres, du plus proche au
 * plus lointain. PURE.
 */
function tracesDuTexte(texte, titresReleves, depart) {
  const lignes = texte.split('\n')
  const folios = foliosRoulants(lignes)
  const prises = new Set(tablesDeSchema(texte).map((t) => t.debut))
  const out = []
  for (let i = 0; i < lignes.length; i += 1) {
    let fin = i
    const enTable = estLigneDeTable(lignes[i])
    while (enTable && fin + 1 < lignes.length && estLigneDeTable(lignes[fin + 1])) fin += 1
    const debut = i
    i = fin
    if (prises.has(debut)) continue
    const rangees = lignes.slice(debut, fin + 1).filter((l) => !enTable || !estSeparateur(l)).map((l) => (enTable ? cellulesDe(stripSpans(l)).filter(Boolean).join(' ') : stripSpans(l)))
    const plat = rangees.join('\n')
    const m = EN_TETES_A_PLAT.exec(plat)
    if (!m) continue
    const diese = /^\s*(#{1,6})\s/.exec(plat)?.[1] ?? '####'
    const legende = plat.slice(0, m.index).replace(/^\s*#{1,6}\s/, '').replace(/\*/g, '').trim()
    if (legende && !LEGENDE.test(legende)) continue
    let reste = plat.slice(m.index + m[0].length)
    if (enTable) {
      if (/^[^\n]*\S/.test(reste)) continue // la rangée des en-têtes porte un autre texte
      const paragraphes = []
      for (const r of reste.split('\n').filter(Boolean).flatMap((l) => l.split(/\s+(?=(?:Skills|Talents|Trappings):)/))) {
        const p = paragrapheDeRangee(r, titresReleves)
        if (p != null || !paragraphes.length) paragraphes.push(p ?? r)
        else paragraphes.push(`${paragraphes.pop()} ${r}`)
      }
      reste = paragraphes.join('\n\n')
    } else {
      if ((reste.match(/\*\*/g) ?? []).length % 2) continue // un gras court des en-têtes à la suite
      let suivante = fin + 1
      while (suivante < lignes.length && lignes[suivante].trim() === '') suivante += 1
      if (!reste.trim() && H_HORS_TABLE.test(lignes[suivante]?.trim() ?? '')) i = fin = suivante
    }
    const avant = lignes.slice(Math.max(0, debut - FENETRE_DE_TITRE), debut)
    const titres = avant.filter((l) => /^#{1,6}\s/.test(l)).map((l) => cleDe(stripSpans(l))).reverse()
    out.push({ debut, fin, banniere: legende && `${diese} **${legende}**`, enTetes: m[1].split(/\s+/), reste: reste.trim(), avant, titres, ancres: (lignes.slice(debut, fin + 1).join('').match(SPANS) ?? []).join(''), folio: folios[debut] ?? depart })
  }
  return out
}

/**
 * Pose la table des BANDES sans table à la place de leur trace (`tracesDuTexte`) : celle dont le premier titre
 * au-dessus qui nomme une Carrière relevée est la sienne. Deux traces, une trace ancrée à un autre folio, ou une trace
 * que `apparierBandes` ne distingue pas de celle d'une bande `confondables` au même folio : refus nommé. PURE.
 * @param {{ nom: string, texte: string }[]} fichiers @param {object[]} orphelines @param {object} releve
 * @param {Map<object, object[]>} confondables par bande, celles dont la table peut passer pour la sienne
 * @returns {{ textes: string[], poses: string[], refus: string[] }}
 */
function poserTraces(fichiers, orphelines, releve, confondables) {
  const poses = []
  const refus = []
  const carrieres = new Set(releve.bandes.map((b) => cleDe(b.titre)).filter(Boolean))
  const titresReleves = new Set(releve.titresDeNiveau.map((t) => cleDe(t.texte)))
  let depart = null
  const traces = orphelines.length === 0 ? [] : fichiers.flatMap(({ nom, texte }, f) => {
    const ici = tracesDuTexte(texte, titresReleves, depart).map((t) => ({ ...t, nom, f, carriere: t.titres.find((c) => carrieres.has(c)) }))
    depart = folioFinal(texte, depart)
    return ici
  })
  const lignesParFichier = fichiers.map((f) => f.texte.split('\n'))
  const retenues = []
  for (const bande of orphelines) {
    const siennes = traces.filter((t) => t.carriere === cleDe(bande.titre))
    const lieu = (t) => `${t.nom}:${t.debut + 1}`
    const homonymes = releve.bandes.filter((b) => cleDe(b.titre) === cleDe(bande.titre)).length
    if (!siennes.length) continue // l'appariement des bandes la nomme : aucune table à son folio
    if (siennes.length > 1 || homonymes > 1) refus.push(`trace de schéma « ${bande.titre} » (folio ${bande.folio}) : ${siennes.length} candidate(s) pour ${homonymes} bande(s) [${siennes.map(lieu).join(', ')}]`)
    else if (siennes[0].folio != null && siennes[0].folio !== bande.folio) refus.push(`trace de schéma « ${bande.titre} » (folio ${bande.folio}) : ${lieu(siennes[0])} est au folio ${siennes[0].folio}`)
    else {
      const [t] = siennes
      const autres = confondables.get(bande).filter((b) => t.folio == null || t.folio === b.folio)
      const parTitre = apparierBandes([bande], [{ fichier: t.nom, f: t.f, schema: { ...t, folio: null } }], new Map([[bande, autres]]))
      refus.push(...parTitre.refus)
      if (parTitre.paires.length) retenues.push({ ...t, bande })
    }
  }
  for (const t of retenues.sort((a, b) => b.debut - a.debut)) {
    const table = lignesDeSchema({ enTetes: t.enTetes, marques: COLS.map((c) => t.bande.colonnes[c]) })
    const lignes = lignesParFichier[t.f]
    const neuves = [
      ...(t.banniere ? [t.banniere, ''] : []),
      t.ancres + table[0], ...table.slice(1),
      ...(t.reste ? ['', ...t.reste.split('\n')] : []),
      ...(lignes[t.fin + 1]?.trim() ? [''] : []),
    ]
    const { retires, ajoutes } = ecartDeMots(motsHorsGlyphes(lignes.slice(t.debut, t.fin + 1).join('\n')), motsHorsGlyphes(neuves.join('\n')))
    if (retires.size || ajoutes.size) {
      refus.push(`trace de schéma ${t.nom}:${t.debut + 1} : mots retirés [${[...retires.keys()].join(' ')}], ajoutés [${[...ajoutes.keys()].join(' ')}]`)
      continue
    }
    lignes.splice(t.debut, t.fin - t.debut + 1, ...neuves)
    poses.push(`${t.nom}:${t.debut + 1} « ${t.bande.titre} »`)
  }
  return { textes: lignesParFichier.map((l) => l.join('\n')), poses: poses.sort(), refus }
}

/** Dernier folio roulant d'un texte, ou `depart`. PURE. */
const folioFinal = (texte, depart) => foliosRoulants(texte.split('\n')).findLast((f) => f != null) ?? depart

/**
 * Appariement des BANDES relevées aux SCHÉMAS du `.md`, folio par folio dans l'ordre de lecture ; un schéma
 * d'un `.md` sans ancre n'a pas de folio, il s'apparie par le titre de sa Carrière, le plus proche au-dessus de lui, et
 * se REFUSE s'il peut être celui d'une bande `confondables` : sa légende, en bannière ou juste au-dessus, ne nomme pas
 * cette Carrière. PURE.
 * @param {{ folio: number | null, titre: string | null, colonnes: Record<string, unknown> }[]} bandes
 * @param {{ fichier: string, f: number, schema: ReturnType<typeof schemasDuTexte>[number] }[]} schemas
 * @param {Map<object, object[]>} confondables par bande, celles dont la table peut passer pour la sienne
 * @returns {{ paires: { bande: object, fichier: string, f: number, schema: object, temoin: boolean }[], refus: string[] }}
 */
export function apparierBandes(bandes, schemas, confondables) {
  const refus = []
  const refusees = []
  const paires = []
  for (const s of schemas.filter((x) => x.schema.folio == null)) {
    const titres = s.schema.avant.filter((l) => /^#{1,6}\s/.test(l)).map((l) => cleDe(stripSpans(l)))
    const nommee = titres.findLast((t) => bandes.some((b) => cleDe(b.titre) === t))
    const siennes = bandes.filter((b) => nommee && cleDe(b.titre) === nommee)
    if (siennes.length !== 1 || paires.some((p) => p.bande === siennes[0])) continue
    const [bande] = siennes
    const legende = [...s.schema.avant, s.schema.banniere ?? ''].map((l) => stripSpans(l).replace(/[#*]/g, '').trim()).findLast(Boolean)
    const autres = LEGENDE.test(legende) && cleDe(legende).includes(nommee) ? [] : confondables.get(bande)
    if (autres.length) {
      refus.push(`schéma « ${bande.titre} » (folio ${bande.folio}) : ${s.fichier}:${s.schema.debut + 1} peut être celui de [${autres.map((b) => b.titre).join(', ')}], sans titre au .md`)
      refusees.push({ bande, schema: s.schema })
    } else paires.push({ bande, ...s, temoin: true })
  }
  bandes = bandes.filter((b) => ![...paires, ...refusees].some((p) => p.bande === b))
  schemas = schemas.filter((s) => ![...paires, ...refusees].some((p) => p.schema === s.schema))
  const parFolio = (xs, folio) => xs.filter((x) => x.folio === folio)
  const folios = [...new Set([...bandes.map((b) => b.folio), ...schemas.map((s) => s.schema.folio)])]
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
 * témoin, et le folio quand le `.md` en porte un : un titre du `.md` sans titre relevé au même texte est SAUTÉ, un titre
 * relevé absent du `.md` REFUSÉ. PURE.
 * @param {{ texte: string, niveau: number, folio: number }[]} releves
 * @param {{ fichier: string, ligne: number, folio: number | null, titre: string }[]} titres
 */
export function apparierTitres(releves, titres) {
  const paires = []
  const sautes = []
  const refus = []
  let j = 0
  for (const r of releves) {
    const cle = cleDe(r.texte)
    const k = titres.findIndex((t, i) => i >= j && cleDe(t.titre) === cle && (t.folio == null || t.folio === r.folio))
    if (k < 0) {
      refus.push(`titre relevé « ${r.texte} » (niveau ${r.niveau}, folio ${r.folio}) introuvable au .md après ${titres[j - 1] ? `${titres[j - 1].fichier}:${titres[j - 1].ligne}` : 'le début du livre'}`)
      continue
    }
    sautes.push(...titres.slice(j, k))
    paires.push({ releve: r, titre: titres[k] })
    j = k + 1
  }
  sautes.push(...titres.slice(j))
  return { paires, sautes, refus }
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
    const glyphe = e.niveau === 1 ? e.glyphe : glypheDe(e.niveau)
    const re = new RegExp(`(?<![\\p{L}\\p{N}])(${motif(e.avant)})\\s*(?:(${[...GLYPHES].join('|')})\\s*)?(?=${motif(e.apres)})`, 'gu')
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
    const pose = `${m[1]} ${glyphe}${/^[\p{L}\p{N}]/u.test(e.apres) ? ' ' : ''}`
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
 *  d'avant réécrites. Mots : multi-ensemble égal aux glyphes près. Lignes : même nombre, hors sites
 *  l'après est l'avant. */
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
export function reparerLivre(fichiersLus, releve) {
  const pagesRetenues = new Set(releve.echecs.map((e) => e.page))
  const titresAuMd = new Set(fichiersLus.flatMap((f) => f.texte.split('\n')).filter((l) => /^#{1,6}\s/.test(l)).map((l) => cleDe(stripSpans(l))))
  const sansTitre = releve.bandes.filter((b) => !titresAuMd.has(cleDe(b.titre)))
  // La table d'une bande sans titre au `.md` tombe sous le titre d'une bande d'avant elle, jamais au-delà du titre suivant.
  const confondables = new Map(releve.bandes.map((bande) => {
    const borne = Math.min(...releve.bandes.filter((b) => b.page > bande.page && !sansTitre.includes(b)).map((b) => b.page))
    return [bande, sansTitre.filter((b) => b !== bande && b.page >= bande.page && b.page <= borne)]
  }))
  const { paires: enTable } = apparierBandes(releve.bandes, schemasDuLivre(fichiersLus), confondables)
  const orphelines = releve.bandes.filter((b) => !pagesRetenues.has(b.page) && !enTable.some((p) => p.bande === b))
  const traces = poserTraces(fichiersLus, orphelines, releve, confondables)
  const fichiers = fichiersLus.map((f, i) => ({ nom: f.nom, texte: traces.textes[i] }))
  const refus = releve.echecs.map((e) => `relevé : page PDF ${e.page} folio ${e.folio} y=${e.y} : ${e.motif} ${JSON.stringify(e.candidats)}`)
  refus.push(...traces.refus)
  const notes = traces.poses.map((p) => `schéma posé sur sa trace : ${p}`)
  const lignesParFichier = fichiers.map((f) => f.texte.split('\n'))
  const foliosParFichier = []
  const schemas = schemasDuLivre(fichiers)
  const titres = []
  let depart = null
  fichiers.forEach(({ nom, texte }, f) => {
    const folios = foliosRoulants(lignesParFichier[f])
    let courant = depart
    foliosParFichier.push(folios.map((x) => (courant = x ?? courant)))
    lignesParFichier[f].forEach((l, i) => {
      const lu = lireTitreDeNiveau(l) ?? lireTitreEnGras(l)
      if (lu) titres.push({ fichier: nom, f, ligne: i + 1, folio: foliosParFichier[f][i], titre: lu.titre, lu })
    })
    depart = folioFinal(texte, depart)
  })
  const sitesParFichier = fichiers.map(() => new Set())

  const tables = apparierBandes(releve.bandes, schemas, confondables)
  refus.push(...tables.refus)
  for (const { bande, fichier, f, schema, temoin } of tables.paires) {
    if (pagesRetenues.has(bande.page)) continue
    if (!temoin) notes.push(`témoin de titre muet : « ${bande.titre} » absent des ${FENETRE_DE_TITRE} lignes au-dessus de ${fichier}:${schema.debut + 1} (folio ${bande.folio})`)
    const marques = COLS.map((c) => bande.colonnes[c])
    const neuves = lignesDeSchema({ banniere: schema.banniere, enTetes: schema.enTetes, marques })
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
  for (const t of appariement.sautes.filter((s) => s.lu.glyphe != null)) refus.push(`${t.fichier}:${t.ligne} : titre « ${t.titre} » au glyphe ${t.lu.glyphe} sans titre relevé`)
  for (const { releve: r, titre: t } of appariement.paires) {
    if (pagesRetenues.has(r.page)) continue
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

  const prose = poserProse(releve.prose.filter((p) => !pagesRetenues.has(p.page)), fichiers.map((f) => f.nom), lignesParFichier, foliosParFichier)
  refus.push(...prose.refus)
  for (const s of prose.sites) sitesParFichier[fichiers.findIndex((f) => f.nom === s.fichier)].add(s.ligne)

  const ecrits = []
  fichiers.forEach(({ nom, texte: avant }, f) => {
    const texte = lignesParFichier[f].join('\n')
    if (texte === fichiersLus[f].texte) return
    const faute = infidelite(avant, lignesParFichier[f], sitesParFichier[f])
    if (faute) refus.push(`${nom} : ${faute}`)
    else ecrits.push({ nom, texte, sites: [...sitesParFichier[f]].sort((a, b) => a - b) })
  })
  const comptes = { bandes: releve.bandes.length, tables: schemas.length, titres: appariement.paires.length, prose: prose.sites.length }
  return { ecrits, refus, notes, comptes }
}

function main() {
  const [id, ...args] = process.argv.slice(2)
  if (!id) { console.error('usage : node scripts/raw/reparer-schemas-de-progression.mjs <clé du livre> [--releve <json>] [--apply | --check]'); process.exitCode = 2; return }
  const livre = livreExtraitDe(id)
  if (!livre) { console.error(`reparer-schemas-de-progression : aucun livre extrait d'id « ${id} » au registre`); process.exitCode = 2; return }
  const dir = String(livre.dir).split('\\').join('/').replace(/\/$/, '')
  const apply = args.includes('--apply')
  const check = args.includes('--check')
  let releve
  try { releve = lancerReleve(id, args.includes('--releve') ? args[args.indexOf('--releve') + 1] ?? '' : null) } catch (e) { console.error(`ÉCHEC ${e.message}`); process.exitCode = 2; return }
  const { ecrits, refus, notes, comptes } = reparerLivre(lireDossier(dir), releve)
  for (const n of notes) console.log(`NOTE ${n}`)
  for (const e of ecrits) console.log(`${dir}/${e.nom} : ${e.sites.length} ligne(s)${e.sites.length ? ` — l.${e.sites.join(', l.')}` : ''} hors schéma posé`)
  for (const r of refus) console.log(`REFUS ${r}`)
  const bilan = `${id} : ${comptes.bandes} bande(s) relevée(s), ${comptes.tables} table(s) de schéma au .md, ${comptes.titres} titre(s) de niveau apparié(s), ${ecrits.length} fichier(s) à écrire`
  if (refus.length) process.exitCode = 1
  const refuses = refus.length ? `, ${refus.length} refus` : ''
  if (check) {
    console.log(ecrits.length || refus.length ? `${bilan}${refuses} — le .md ne dit pas ce que le PDF imprime (geste : node scripts/raw/reparer-schemas-de-progression.mjs ${id} --apply)` : `${bilan} — OK, le .md dit ce que le PDF imprime.`)
    if (ecrits.length) process.exitCode = 1
    return
  }
  if (!apply) { console.log(`${bilan}${refuses} — --apply pour écrire`); return }
  for (const e of ecrits) writeFileSync(`${dir}/${e.nom}`, e.texte)
  console.log(`${bilan}${refuses} — écrits.`)
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
