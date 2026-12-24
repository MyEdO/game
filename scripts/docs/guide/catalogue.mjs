// Les entrées nommées et les tables du Compendium, en fiches courtes pour la table de jeu.
// `catalogue.json` dit quelles catégories servent et où elles se rangent ; `vf.json` porte en français la règle d'une entrée que
// le dépôt n'a qu'en VO, ou que le livre de base de la 5e réécrit sans que le dépôt ait sa prose.
import { tableTotale } from '../../../src/lib/tableTotale.ts'
import { livreDuSigle, REGISTRE_LIVRES } from '../../raw/_lib.mjs'
import { echappe, enPistoles, jetDe, phrase, tableATirer, tableHtml } from './html.mjs'
import { LIVRE_DE_COEUR } from './fiches.mjs'
import { convertiEn5e, motsAnglais, traducteurDe } from './traduction.mjs'

const EDITIONS = Object.keys(LIVRE_DE_COEUR)
const COEURS = tableTotale(EDITIONS, (e) => LIVRE_DE_COEUR[e].abbr)
const SIGLES_DES_COEURS = new Set(Object.values(COEURS))
const AUTRE_COEUR = tableTotale(EDITIONS, (e) => Object.values(COEURS).find((s) => s !== COEURS[e]))
/** Un livre sans folio n'en est pas un : l'atelier l'a dérivé d'un autre. */
const DE_L_ATELIER = new Set(REGISTRE_LIVRES.filter((b) => b.sansFolio).map((b) => b.abbr))
const EN_VO = new Set(REGISTRE_LIVRES.filter((b) => b.language === 'VO').map((b) => b.abbr))

/** Ce que l'écran du jeu montre pour lui-même. */
const META_DU_JEU = new Set(['Type', 'Classe', 'Règle requise', 'Origine VO', 'Tours (maison)', 'Aide à la chasse', 'Niveau max', 'Post-incantation'])
/** Une section qui redit en mécanique ce que la prose dit déjà. */
const REDITE_DE_LA_PROSE = /^(Effets?\b|Modificateurs? |Si le jet|Coup à l|Conséquence|Dégâts|Test imbriqué|Riders|Cycle|Issues par|Tests? |Règle$|Valeurs chiffrées|Dépenses|Traumatismes engendrés$)|(?:si le jet échoue|quoi que donne le jet)$/

/** Ce que la prose d'une rangée de table donne déjà. */
const DEJA_DIT = /^(Jets?( d’Amputation)?|Quand|Létal)$/
/** Une rangée qui ne sert qu'à l'écran : un repli, une pastille, une note de l'atelier. */
const RANGEES_DU_JEU = new Set(['fold', 'couleur', 'nb'])
/** Les sections longues d'une Race, qu'on n'ouvre qu'au moment de les remplir. */
const REPLIEES = new Set(['Carrières accessibles', 'Âge, taille & apparence'])

const cleDe = (categorie, id) => `${categorie}/${id}`
/** Un texte sans ses renvois de livre ni la note de l'atelier. */
export const nu = (texte) => texte.replace(/ — arbitrage maison.*/s, '').replace(/\s*\((?:5e|AA|ADE ?\w*|EDOC|VDM|MDG|LDB|CRB|Lustrie)[^)]*\)/g, '').trim()
/** La valeur d'un fait, `label` son titre : un prix « 3/4 » s'écrit en pistoles et en sous, une foule « 45000 » avec ses milliers. */
export const faitEnClair = (label, valeur) => {
  if (/^(?:Prix|Coût|Valeur)/.test(label)) return nu(valeur).replace(/(\d+)\/(\d+)/g, (_, pistoles, sous) => `${enPistoles(pistoles)} ${sous} sous`).replace(/(\d) sc\b/g, '$1 sous')
  return /^(?:Population|Garnison|Milice)/.test(label) ? nu(valeur).replace(/\d(?=(?:\d{3})+\b)/g, '$& ') : nu(valeur)
}

function rangeeHtml(r, lien, dire) {
  if (r.t === 'ref') return `${lien(r)}${r.badge ? ` <b>${echappe(r.badge)}</b>` : ''}`
  if (r.t === 'kv' && r.v === '—') return echappe(r.k)
  if (r.t === 'kv') return `${echappe(r.k)} : <b>${phrase(dire(faitEnClair(r.k, r.v)))}</b>`
  return r.t === 'chip' ? `${echappe(r.label)}${r.badge ? ` <b>${echappe(r.badge)}</b>` : ''}` : phrase(dire(nu(r.text)))
}

/** Les rangées d'une section : une ligne de texte par rangée, ou les noms à la suite, chaque sous-titre devant les siens. */
function sectionHtml({ title, layout, rows }, lien, dire, titreDe = titreDeSection) {
  if (rows.length && rows.every((r) => r.kref?.category === 'characteristics')) return `${titreDe(nu(title))}${profilHtml(rows.map((r) => ({ label: r.k, value: nu(r.v).replace(/\s*\(.*\)$/, '') })))}`
  const groupes = [{ nom: '', rangees: [] }]
  for (const r of rows) {
    if (RANGEES_DU_JEU.has(r.t)) continue
    if (r.t === 'sub') groupes.push({ nom: r.label, rangees: [] })
    else groupes.at(-1).rangees.push(rangeeHtml(r, lien, dire))
  }
  const pleins = groupes.filter((g) => g.rangees.length)
  if (!pleins.length) return ''
  const alaSuite = layout === 'chips' || rows.every((r) => r.t === 'ref')
  const corps = pleins.map(({ nom, rangees }) => (alaSuite
    ? `<p>${nom ? `<b>${echappe(nom)} :</b> ` : ''}${rangees.join(', ')}</p>`
    : `${nom ? `<p><b>${echappe(nom)}</b></p>` : ''}${rangees.map((h) => `<div class="li">${h}</div>`).join('')}`)).join('')
  return REPLIEES.has(title) ? `<details class="pli"><summary>${echappe(title)}</summary>${corps}</details>` : `${titreDe(nu(title))}${corps}`
}

const titreDeSection = (titre) => `<h4>${echappe(titre)}</h4>`
/** Dans une rangée de table, « Effet immédiat » va de soi. */
const titreDeRangee = (titre) => (/^(Effet|Conséquences?$)/.test(titre) ? '' : `<p><b>${echappe(titre)}</b></p>`)

/** Une table écrite « 4–5 · Titre » puis ses effets, sous-titre par sous-titre. */
function rangeesSousTitrees(sections, lien, dire) {
  const rangees = []
  for (const r of sections.flatMap((s) => s.rows)) {
    const [, jet, titre] = (r.t === 'sub' && /^(\S+)(?: · (.*))?$/.exec(r.label)) || []
    if (jet && jetDe(jet)) rangees.push([jet, titre ? phrase(nu(titre)) : '', []])
    else if (rangees.length && r.t !== 'fold') rangees.at(-1)[2].push(rangeeHtml(r, lien, dire))
  }
  return rangees.map(([jet, titre, textes]) => [jet, (titre && titre !== textes[0] ? `<b>${titre}</b>` : '') + textes.map((x) => `<div class="li">${x}</div>`).join('')])
}

const profilHtml = (profil) => `<table class="profil"><tr>${profil.map((c) => `<th>${echappe(c.label)}</th>`).join('')}</tr><tr>${profil.map((c) => `<td>${echappe(c.value)}</td>`).join('')}</tr></table>`

const proseHtml = (md) => md.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).map((b) => {
  if (b.startsWith('|')) return tableHtml(b)
  if (b.startsWith('#')) return `<h4>${phrase(b.replace(/^#+ /, ''))}</h4>`
  const lignes = b.split('\n')
  return lignes.every((l) => /^[-*] /.test(l)) ? lignes.map((l) => `<div class="li">${phrase(l.slice(2).replace(/^(\**)•\s*/, '$1'))}</div>`).join('') : `<p>${phrase(b)}</p>`
}).join('')

/** Un texte français du dépôt suit les règles de la 4e, même quand la 5e reprend l'entrée. */
const enEdition = (edition) => (edition === '5e' ? convertiEn5e : (md) => md)

const estDuCoeur = (livre) => SIGLES_DES_COEURS.has(livre?.book)
/** Le livre où se lit une entrée sous une édition : le sien, ou celui de la 5e qui la réécrit. */
const livreDe = (vf, cle, e, edition) => {
  const { page } = vf(cle, e, edition)
  return page ? { book: COEURS[edition], page } : e.source
}

const elide = (md) => md.replace(/\bde (?=[AEIOUÉ])/g, "d'")

/** La fiche d'une entrée sous une édition, en HTML. */
function ficheHtml(cle, e, edition, { lien, vf, titreDe, enFrancais }) {
  const { texte: enVF, faits: faitsEnVF } = vf(cle, e, edition)
  const dire = enVF && estDuCoeur(livreDe(vf, cle, e, edition)) ? (md) => md : enEdition(edition)
  const prose = enVF ?? e.desc ?? ''
  const anglais = !enVF && EN_VO.has(e.source?.book) && motsAnglais(prose) > 0
  const lue = anglais ? '' : prose
  const sections = [...(e.sections ?? []), ...(e.tabs ?? []).flatMap((o) => o.sections)]
    .filter((s) => !s.inverse && !(lue && REDITE_DE_LA_PROSE.test(s.title)))
  const chiffree = Boolean(e.statblock) || sections.length > 2
  const texte = lue ? proseHtml(dire(lue)) : ''
  const faits = (e.meta ?? []).filter((m) => !META_DU_JEU.has(m.label))
  return [
    faits.length ? `<div class="faits">${faits.map((m) => `<span>${echappe(m.label)} <b>${phrase(dire(elide(faitsEnVF?.[m.label] ?? faitEnClair(m.label, m.value))))}</b></span>`).join('')}</div>` : '',
    e.statblock ? profilHtml(e.statblock.profile) : '',
    e.statblock?.traits.length ? sectionHtml({ title: 'Traits', layout: 'chips', rows: e.statblock.traits }, lien, dire) : '',
    chiffree ? '' : texte,
    sections.map((s) => sectionHtml(s, lien, dire, titreDe)).join(''),
    chiffree && texte ? `<details class="pli"><summary>Description</summary>${texte}</details>` : '',
    anglais ? `<details class="pli"><summary>Texte du livre, en anglais</summary>${proseHtml(enFrancais(prose))}</details>` : '',
  ].join('')
}

/** Le texte d'une rangée sans le titre par lequel il commence : « Voleurs ! : les Personnages… ». PURE. */
export function sansSonTitre(html, titre) {
  const mots = echappe(titre).replace(/[\s!?.:]+$/, '').split(/\s+/).map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]")).join('\\s+')
  const lu = new RegExp(`^(<p>|<div class="li">)(<b>)?(?:«\\s*)?${mots}(?:\\s*[!?])?(?:\\s*»)?(</b>)?\\s*(?:[.:—]|(?<=[!?]))(</b>)?\\s*(\\S.*)$`, 'isu').exec(html)
  if (!lu || Boolean(lu[2]) !== Boolean(lu[3] ?? lu[4])) return html
  return `${lu[1]}${lu[5][0].toUpperCase()}${lu[5].slice(1)}`
}
/** Les Blessures qu'une rangée retire dans une colonne à part, que son texte ne redit pas. */
function blessuresDe(e, corps) {
  const perte = e.desc && (e.sections ?? []).flatMap((s) => s.rows).find((r) => r.category === 'characteristics' && r.id === 'blessure')
  return perte && !/Blessures? (?:de moins|en moins)|(?:perd|perds|perdez|subi[ts]?|subissez) [^.]*Blessure/i.test(corps) ? ` <small>${echappe(perte.show)}</small>` : ''
}
export const plat = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Les entrées d'une catégorie qui valent sous une édition : le livre de base de l'autre édition cède à son jumeau, ou se tait en 4e. */
export function entreesDe(compendium, categorie, edition) {
  const toutes = (compendium[edition][categorie] ?? []).filter((e) => !(edition === '4e' && e.source?.book === AUTRE_COEUR['4e']) && !DE_L_ATELIER.has(e.source?.book))
  const duCoeur = new Set(toutes.filter((e) => e.source?.book === COEURS[edition]).map((e) => plat(e.label)))
  return toutes.filter((e) => e.source?.book !== AUTRE_COEUR[edition] || !duCoeur.has(plat(e.label)))
}

/** Les listes du catalogue : `[titre, nom, [[clé, nom, sous-titre, livre, page, html 4e, html 5e, groupe, livre et page en 5e s'ils
 *  diffèrent], …], lue]`, « lue » quand les sujets du guide en disent déjà les fiches ; l'html à 1 s'il est celui de la 4e, à 0 si l'entrée n'existe pas sous l'édition ;
 *  `enFrancais` traduit la prose d'un livre en VO. PURE. */
export function listesDuCatalogue(compendium, listes, traduites = {}, enFrancais = traducteurDe()) {
  const groupeDe = (liste, e) => e.group ?? (liste.parSousTitre ? nu(e.sub ?? '') : '')
  /** Les entrées d'une catégorie qu'une liste retient : toutes, ou celles de ses « groupes ». */
  const retenues = (liste, categorie, edition) => entreesDe(compendium, categorie, edition).filter((e) => !liste.groupes || liste.groupes.some((g) => groupeDe(liste, e).startsWith(g)))
  const connues = new Set(EDITIONS.flatMap((ed) => listes.flatMap((l) => [
    ...(l.de ?? []).flatMap((c) => retenues(l, c, ed).map((e) => cleDe(c, e.id))), ...(l.en5e ? entreesDe(compendium, l.en5e, ed).map((e) => cleDe(l.en5e, e.id)) : []),
  ])))
  const perdues = Object.entries(traduites).flatMap(([c, textes]) => Object.keys(textes).filter((id) => !(compendium['5e'][c] ?? []).some((e) => e.id === id)).map((id) => cleDe(c, id)))
  if (perdues.length) throw new Error(`vf.json : entrée absente du Compendium, ${perdues.join(', ')}`)
  /** `{ nom, texte, page, faits }` de la règle écrite en français pour une entrée ; `page` quand c'est le livre de base de la 5e qui la réécrit,
   *  `faits` ce qu'il change à son en-tête, `{ Portée: … }`. */
  const vf = (cle, e, edition) => {
    const [categorie, id] = cle.split('/')
    const ecrite = [traduites[categorie]?.[id] ?? []].flat()
    const [nom, texte, page, faits] = ecrite.length > 1 ? ecrite : ['', ...ecrite]
    return edition === '5e' || EN_VO.has(e.source?.book) ? { nom, texte, page, faits } : {}
  }
  const lien = (r) => (connues.has(cleDe(r.category, r.id)) ? `<a href="#${cleDe(r.category, r.id)}">${echappe(r.show)}</a>` : echappe(r.show))
  const nomDe = (cle, e, edition) => nu(vf(cle, e, edition).nom || e.label)

  const rangee = (categorie, edition) => (e) => {
    const cle = cleDe(categorie, e.id)
    const nom = nomDe(cle, e, edition)
    const corps = ficheHtml(cle, { ...e, meta: (e.meta ?? []).filter((m) => !e.desc || !DEJA_DIT.test(m.label)) }, edition, { lien, vf, enFrancais, titreDe: titreDeRangee })
    if (!corps) return [e.sub ?? '', phrase(nom)]
    const dit = plat(corps.replace(/<[^>]*>/g, '')).trim()
    if (dit === plat(nom).trim() || (nom.length > 40 && dit.includes(plat(nom).slice(0, 40)))) return [e.sub ?? '', corps]
    return [e.sub ?? '', `<b>${phrase(nom)}</b>${blessuresDe(e, corps)}${sansSonTitre(corps, nom)}`]
  }

  const renvoi = (r, edition) => {
    const e = compendium[edition][r.category].find((x) => x.id === r.id)
    const texte = ficheHtml(cleDe(r.category, r.id), e, edition, { lien, vf, enFrancais, titreDe: titreDeRangee })
    return `<b>${lien(r)}</b>${texte.replace(/\b([Vv]oir) page (\d+)(?!\d| du )/g, `$1 ${livreDuSigle(e.source.book).label} p. $2`)}`
  }

  const tables = {
    /** Une catégorie dont chaque entrée est une rangée. */
    parCategorie: (nom, categorie, edition) => {
      const rangees = entreesDe(compendium, categorie, edition)
      const livre = rangees.find((e) => e.source)?.source
      const html = rangees.length && tableATirer(rangees.map(rangee(categorie, edition)))
      return html ? { cle: cleDe('table', categorie), nom, livre, html } : null
    },
    /** Une entrée qui est une table : ses rangées vivent dans une autre catégorie, ou renvoient à des entrées, dépliées pour la catégorie dite. */
    parEntree: ({ rangees, deplie }) => (e, edition) => {
      const siennes = rangees ? (compendium[edition][rangees] ?? []).filter((r) => r.group === e.label || r.group === `${e.label} (${e.source?.book})`) : []
      const refs = (e.sections ?? []).flatMap((s) => s.rows).filter((r) => r.t === 'ref' && r.badge)
      return tableATirer(siennes.length ? siennes.map(rangee(rangees, edition)) : refs.length ? refs.map((r) => [r.badge, r.category === deplie ? renvoi(r, edition) : lien(r)]) : rangeesSousTitrees(e.sections ?? [], lien, enEdition(edition)))
    },
  }

  const ranger = (fiches) => {
    const parCle = new Map()
    for (const [edition, f] of fiches) {
      const i = EDITIONS.indexOf(edition)
      const deja = parCle.get(f.cle) ?? [f.cle, f.nom, f.sous ?? '', f.livre?.book ?? '', f.livre?.page ?? 0, 0, 0, f.groupe ?? '']
      deja[5 + i] = i && deja[5] === f.html ? 1 : f.html
      if (deja[3] !== (f.livre?.book ?? '') || deja[4] !== (f.livre?.page ?? 0)) deja.push(f.livre.book, f.livre.page ?? 0)
      parCle.set(f.cle, deja)
    }
    return [...parCle.values()]
  }

  const fichesDe = (liste, edition) => {
    if (liste.tables) {
      return Object.entries(liste.tables).flatMap(([nom, categories]) => categories.flatMap((c) => {
        const f = entreesDe(compendium, c, edition).some((e) => e.source?.book !== AUTRE_COEUR[edition]) || !SIGLES_DES_COEURS.has(compendium[edition][c]?.[0]?.source?.book)
          ? tables.parCategorie(nom, c, edition) : null
        return f ? [f] : []
      }))
    }
    const de5e = edition === '5e' && liste.en5e ? entreesDe(compendium, liste.en5e, edition) : []
    const siennes = [...liste.de.flatMap((c) => retenues(liste, c, edition).map((e) => [c, e])).filter(([, e]) => !de5e.some((r) => r.id === e.id)), ...de5e.map((e) => [liste.en5e, e])]
      .filter(([, e]) => !liste.coeurDeSonEdition || e.source?.book !== AUTRE_COEUR[edition])
    return siennes.flatMap(([categorie, lue]) => {
      const cle = cleDe(categorie, lue.id)
      const e = edition === '5e' && liste.sans5e && !estDuCoeur(lue.source) ? { ...lue, meta: lue.meta?.filter((m) => !liste.sans5e.includes(m.label)) } : lue
      const html = liste.nom === 'Table' ? tables.parEntree(liste)(e, edition) ?? ficheHtml(cle, e, edition, { lien, vf, enFrancais }) : ficheHtml(cle, e, edition, { lien, vf, enFrancais })
      return html ? [{ cle, nom: nomDe(cle, e, edition), sous: liste.nom === 'Table' ? '' : nu(e.sub ?? ''), livre: livreDe(vf, cle, e, edition), html, groupe: groupeDe(liste, e) }] : []
    })
  }

  return listes.map((liste) => [liste.titre, liste.nom, ranger(EDITIONS.flatMap((ed) => fichesDe(liste, ed).map((f) => [ed, f]))), Boolean(liste.lue)])
}
