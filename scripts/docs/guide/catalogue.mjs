// Les entrées nommées et les tables du Compendium, en fiches courtes pour la table de jeu.
// `catalogue.json` dit quelles catégories servent et où elles se rangent ; `vf.json` porte en français la règle d'une entrée que
// le dépôt n'a qu'en VO, ou que le livre de base de la 5e réécrit sans que le dépôt ait sa prose : sans elle, la page ne se construit
// pas. Une page seule dit que ce livre garde l'entrée de la 4e telle quelle ; une entrée de la 4e que `vf.json` ne place à aucune page
// n'existe pas en 5e.
import { alternationDe } from '../../../src/lib/regex.ts'
import { tableTotale } from '../../../src/lib/tableTotale.ts'
import { livreDuSigle, REGISTRE_LIVRES } from '../../raw/_lib.mjs'
import { echappe, enPistoles, jetDe, phrase, tableATirer, tableHtml } from './html.mjs'
import { LIVRE_DE_COEUR } from './fiches.mjs'
import { sansPages } from './renvois-de-page.mjs'
import { convertiEn5e, motsAnglais, resteEnAnglais } from './traduction.mjs'

const EDITIONS = Object.keys(LIVRE_DE_COEUR)
const COEURS = tableTotale(EDITIONS, (e) => LIVRE_DE_COEUR[e].abbr)
const SIGLES_DES_COEURS = new Set(Object.values(COEURS))
const AUTRE_COEUR = tableTotale(EDITIONS, (e) => Object.values(COEURS).find((s) => s !== COEURS[e]))
/** Un livre sans folio n'en est pas un : l'atelier l'a dérivé d'un autre. */
const DE_L_ATELIER = new Set(REGISTRE_LIVRES.filter((b) => b.sansFolio).map((b) => b.abbr))
const EN_VO = new Set(REGISTRE_LIVRES.filter((b) => b.langue === 'VO').map((b) => b.abbr))

/** Ce que l'écran du jeu montre pour lui-même. */
const META_DU_JEU = new Set(['Type', 'Classe', 'Règle requise', 'Origine VO', 'Tours (maison)', 'Aide à la chasse', 'Niveau max', 'Post-incantation', 'Impact différé'])
/** Ce que la 4e règle par des niveaux ou des Dégâts, et que le texte de la 5e dit autrement. */
const META_DE_LA_4E = new Set(['Max', 'Test', 'Bonus d’incantation', "Bonus d'incantation", 'Projectile'])
/** Une section qui redit en mécanique ce que la prose dit déjà. */
const REDITE_DE_LA_PROSE = /^(Effets?\b|Modificateurs? |Si le jet|Coup à l|Conséquence|Dégâts|Test imbriqué|Riders|Cycle|Issues par|Tests? |Règle$|Valeurs chiffrées|Dépenses|Traumatismes engendrés$|Offres$|Rituel$|Cible$|Lecture du Sort$|Surmenage magique$|Persistance$|Perte d’une Localisation$|Avant les Revenus$|Suite des Revenus$|À l’échéance$|À la mort du malade$|aggravation$)|(?:si le jet échoue|quoi que donne le jet)$/

/** Ce que la prose d'une rangée de table donne déjà. */
const DEJA_DIT = /^(Jets?( d’Amputation)?|Quand|Létal)$/
/** Une rangée qui ne sert qu'à l'écran : un repli, une pastille, une note de l'atelier. */
const RANGEES_DU_JEU = new Set(['fold', 'couleur', 'nb'])
/** Les sections longues d'une Race, qu'on n'ouvre qu'au moment de les remplir. */
const REPLIEES = new Set(['Carrières accessibles', 'Âge, taille & apparence'])

/** Un titre ou un en-tête de l'écran du jeu, dit à la table. */
const EN_CLAIR = {
  'Effet mécanique': 'Effet', 'Modificateurs passifs': 'Effet permanent', 'Modificateurs passifs, à chaque niveau': 'Effet permanent, à chaque niveau',
  'Effets déclenchés': 'Quand ça arrive', 'Manœuvres conférées': 'Attaque', 'Qualités conférées': 'Atouts et Défauts donnés', 'Trait conféré': 'Trait donné',
  'Récolte (Précieuses Entrailles)': 'Ce qu’on tire de sa dépouille', 'Récolte (1 Enc)': 'Dépouille, 1 Enc', 'Coût Av': 'Avantage dépensé', 'Coût Momentum': 'Coût', Épargne: 'N’atteint pas',
}
const enClair = (titre) => EN_CLAIR[titre] ?? titre
/** Au-delà, une liste de spécialisations redit une autre liste du guide. */
const TROP_DE_NOMS = 40

const cleDe = (categorie, id) => `${categorie}/${id}`
/** Un texte sans ses renvois de livre ni la note de l'atelier. */
const RENVOI_AU_LIVRE = new RegExp(`\\s*\\((?:5e|ADE|Lustrie|${alternationDe(REGISTRE_LIVRES.flatMap((l) => l.abbr ?? []))})\\b[^)]*\\)`, 'g')
export const nu = (texte) => texte.replace(/ — arbitrage maison.*/s, '').replace(RENVOI_AU_LIVRE, '').trim()
/** Une quantité comme on la dit à la table : « +le Bonus d’Agilité DR » donne autant de DR, une « ZdE » est une zone d'effet. */
const quantiteEnClair = (texte) => texte
  .replace(/\+(l[ae] (?:Bonus|Capacité|Force|Endurance|Initiative|Agilité|Dextérité|Intelligence|Sociabilité)\b.*?) (DR|PA)\b/g, (_, mesure, quoi) => `autant de ${quoi} que ${mesure}`)
  .replace(/ \(terrains : ([^)]*)\)/g, ' ($1)').replace(/^ZdE,? /, "Zone d'effet, ").replace(/^Special$/, 'Spécial').replace(/\bBFM\b/g, 'Bonus de Force Mentale')
  .replace(/^(Gratuite) \(coût .*\)$/, '$1').replace(/\b(\d+) ([\p{L}]+)\(s\)/gu, (_, n, mot) => `${n} ${mot}${Number(n) > 1 ? 's' : ''}`)
/** La valeur d'un fait, `label` son titre : un prix « 3/4 » s'écrit en pistoles et en sous, une foule « 45000 » avec ses milliers. */
export const faitEnClair = (label, dite) => {
  const valeur = quantiteEnClair(dite)
  if (label === 'Spécialisations' && valeur.split(', ').length > TROP_DE_NOMS) return `${valeur.split(', ').slice(0, 6).join(', ')}…`
  if (label === 'Coût Momentum') return 'l’Élan'
  if (/^(?:Prix|Coût|Valeur)/.test(label)) return nu(valeur).replace(/(\d+)\/(\d+)/g, (_, pistoles, sous) => `${enPistoles(pistoles)} ${sous} sous`).replace(/(\d) sc\b/g, '$1 sous')
  return /^(?:Population|Garnison|Milice)/.test(label) ? nu(valeur).replace(/\d(?=(?:\d{3})+\b)/g, '$& ') : nu(valeur)
}

function rangeeHtml(r, lien, dire) {
  if (r.t === 'ref') return `${lien(r)}${r.badge ? ` <b>${echappe(r.badge)}</b>` : ''}`
  if (r.t === 'kv' && r.v === '—') return echappe(r.k)
  if (r.t === 'kv') return `${echappe(r.k)} : <b>${phrase(dire(faitEnClair(r.k, r.v), r.k))}</b>`
  return r.t === 'chip' ? `${echappe(r.label)}${r.badge ? ` <b>${echappe(r.badge)}</b>` : ''}` : phrase(dire(quantiteEnClair(nu(r.text))))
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

const titreDeSection = (titre) => `<h4>${echappe(enClair(titre))}</h4>`
/** Dans une rangée de table, « Effet immédiat » va de soi. */
const titreDeRangee = (titre) => (/^(Effet|Conséquences?$)/.test(titre) ? '' : `<p><b>${echappe(enClair(titre))}</b></p>`)

/** Une table écrite « 4–5 · Titre » puis ses effets, sous-titre par sous-titre. */
function rangeesSousTitrees(sections, lien, dire) {
  const rangees = []
  for (const r of sections.flatMap((s) => s.rows)) {
    const [, jet, titre] = (r.t === 'sub' && /^(\S+)(?: · (.*))?$/.exec(r.label)) || []
    if (jet && jetDe(jet)) rangees.push([jet, titre ? phrase(nu(titre)) : '', []])
    else if (rangees.length && r.t !== 'fold') rangees.at(-1)[2].push(rangeeHtml(r, lien, dire))
  }
  return rangees.map(([jet, titre, textes]) => [jet, (titre && titre !== textes[0] ? `<b>${titre}</b>` : '') + textes.map((x) => sansSonTitre(`<div class="li">${x}</div>`, titre)).join('')])
}

const profilHtml = (profil) => `<table class="profil"><tr>${profil.map((c) => `<th>${echappe(c.label)}</th>`).join('')}</tr><tr>${profil.map((c) => `<td>${echappe(c.value)}</td>`).join('')}</tr></table>`

const proseHtml = (md) => sansPages(md).split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).map((b) => {
  if (b.startsWith('|')) return tableHtml(b)
  if (b.startsWith('#')) return `<h4>${phrase(b.replace(/^#+ /, ''))}</h4>`
  const lignes = b.split('\n'), puces = lignes.findIndex((l) => /^[-*] /.test(l))
  if (puces < 0 || !lignes.slice(puces).every((l) => /^[-*] /.test(l))) return `<p>${phrase(b)}</p>`
  return `${puces ? `<p>${phrase(lignes.slice(0, puces).join('\n'))}</p>` : ''}${lignes.slice(puces).map((l) => `<div class="li">${phrase(l.slice(2).replace(/^(\**)•\s*/, '$1'))}</div>`).join('')}`
}).join('')

/** Un texte français du dépôt suit les règles de la 4e, même quand la 5e reprend l'entrée. */
const enEdition = (edition) => (edition === '5e' ? convertiEn5e : (md) => md)

const estDuCoeur = (livre) => SIGLES_DES_COEURS.has(livre?.book)
/** Le livre où se lit une entrée sous une édition : le sien, ou celui de la 5e qui la réécrit. */
const livreDe = (vf, cle, e, edition) => {
  const { page } = vf(cle, e, edition)
  return page ? { book: COEURS[edition], page } : e.source
}

/** Une entrée sans les noms dits perdus. */
const sansSesNoms = (e, perdu) => (e.sections ? { ...e, sections: e.sections.map((s) => ({ ...s, rows: s.rows.filter((r) => r.t !== 'ref' || !perdu(r)) })) } : e)

const elide = (md) => md.replace(/\bde (?=[AEIOUÉ])/g, "d'")

/** Un texte dont une table range plusieurs entrées ne garde, dans la fiche de l'une, que sa rangée : ses colonnes en faits, en tête.
 *  `ailleurs` : les titres que la fiche dit déjà. PURE. */
export function saRangee(md, nom, ailleurs = []) {
  const faits = []
  const reste = md.replace(/(?:^\|.*(?:\n|$))+/gm, (table) => {
    const [titres, , ...corps] = table.trim().split('\n').map((l) => l.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim()))
    const sienne = corps.length > 1 && corps.find(([premiere]) => plat(nu(premiere)) === plat(nom))
    if (!sienne) return table
    faits.push(...titres.slice(1).flatMap((t, i) => (sienne[i + 1] && !ailleurs.includes(nu(t)) ? [`**${nu(t)} :** ${sienne[i + 1]}`] : [])))
    return ''
  })
  return faits.length ? [...faits, reste.replace(/ ?Le tableau (?:suivant|ci-dessous)[^.]*\./g, '')].join('\n\n') : md
}

/** La fiche d'une entrée sous une édition, en HTML ; `enAnglais` reçoit la clé de celle qui n'a pas son texte français. */
function ficheHtml(cle, e, edition, { lien, vf, titreDe, enAnglais }) {
  const { texte: enVF, faits: faitsEnVF } = vf(cle, e, edition)
  const recrite = Boolean(enVF) && estDuCoeur(livreDe(vf, cle, e, edition))
  const dire = recrite ? (md) => md : enEdition(edition)
  const prose = saRangee(enVF ?? e.desc ?? '', e.label, e.sections?.map((s) => s.title))
  const sections = [...(e.sections ?? []), ...(e.tabs ?? []).flatMap((o) => o.sections)]
    .filter((s) => !s.inverse && faitsEnVF?.[s.title] !== null && !(prose && REDITE_DE_LA_PROSE.test(s.title)))
  if (EN_VO.has(e.source?.book) && ((enVF === undefined && resteEnAnglais(prose)) || sections.some((s) => s.rows.some((r) => r.t === 'text' && motsAnglais(r.text))))) enAnglais.add(cle)
  const chiffree = Boolean(e.statblock) || sections.length > 2
  const texte = prose ? proseHtml(dire(prose)) : ''
  const faits = (e.meta ?? []).filter((m) => !META_DU_JEU.has(m.label) && faitsEnVF?.[m.label] !== null && !(recrite && META_DE_LA_4E.has(m.label)) && !(/^Coût (?:Av|Momentum)$/.test(m.label) && m.value === '0'))
  // un objet dont nos données ne savent que l'encombrement n'a rien à dire
  if (!texte && !sections.length && !e.statblock && faits.every((m) => m.label === 'Enc')) return ''
  return [
    faits.length ? `<div class="faits">${faits.map((m) => `<span>${echappe(enClair(m.label))} <b>${phrase(dire(elide(faitEnClair(m.label, faitsEnVF?.[m.label] ?? m.value)), m.label))}</b></span>`).join('')}</div>` : '',
    e.statblock ? profilHtml(e.statblock.profile) : '',
    e.statblock?.traits.length ? sectionHtml({ title: 'Traits', layout: 'chips', rows: e.statblock.traits }, lien, dire) : '',
    chiffree ? '' : texte,
    sections.map((s) => sectionHtml(s, lien, dire, titreDe)).join(''),
    chiffree && texte ? `<details class="pli"><summary>Description</summary>${texte}</details>` : '',
  ].join('')
}

const originesDe = (races) => races.map((r) => /\((.*)\)$/.exec(r.label)?.[1] ?? 'ceux du livre de base')
/** Des origines, où « Altdorf — Docks » et ses voisines font « Altdorf », « Sarl Norse » et les siennes « Norse », si toutes celles du peuple y sont. */
function enFamilles(origines, duPeuple) {
  const familleDe = (o) => /^(.*) — /.exec(o)?.[1] ?? o.split(' ').at(-1)
  return [...new Set(origines.map((o) => {
    const siens = duPeuple.filter((x) => familleDe(x) === familleDe(o))
    return siens.length > 1 && siens.every((x) => origines.includes(x)) ? familleDe(o) : o
  }))].join(', ')
}

/** Les races qui accèdent à une carrière, une fois par peuple : entier, ou dit par le plus court de ses origines admises et de ses exclues.
 *  `accedants` les ids de celles qui y accèdent, `races` toutes les Races `{ id, label, group }`, `peuples` ceux des héros ; aucun d'eux
 *  n'y accède : les autres, par leur nom. PURE. */
export function racesEnClair(accedants, races, peuples) {
  const admis = new Set(accedants)
  const parPeuple = peuples.flatMap((peuple) => {
    const siennes = races.filter((r) => r.group === peuple)
    const [dedans, dehors] = [true, false].map((oui) => originesDe(siennes.filter((r) => admis.has(r.id) === oui)))
    if (!dedans.length) return []
    if (!dehors.length) return [peuple]
    const [mot, origines] = dehors.length < dedans.length ? ['sauf', dehors] : ['seulement', dedans]
    return [`${peuple} (${mot} ${enFamilles(origines, originesDe(siennes))})`]
  })
  return (parPeuple.length ? parPeuple : races.filter((r) => admis.has(r.id)).map((r) => r.label)).join(', ')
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
  const perte = e.desc && (e.sections ?? []).flatMap((s) => s.rows).find((r) => r.category === 'characteristics' && /Blessure/.test(r.show))
  return perte && !/Blessures? (?:de moins|en moins)|(?:perd|perds|perdez|subi[ts]?|subissez) [^.]*Blessure/i.test(corps) ? ` <small>${echappe(perte.show)}</small>` : ''
}
export const plat = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Le jeu range parfois une même règle à la fois en Talent, en Trait et en attaque : la fiche de gauche redit celles de droite. */
const REDIT = { traits: ['talents'], maneuvers: ['talents', 'traits'] }
/** Une entrée dont le texte est celui d'une fiche déjà rangée ailleurs. */
const estRedite = (compendium, categorie, edition) => {
  const dits = new Set((REDIT[categorie] ?? []).flatMap((c) => (compendium[edition][c] ?? []).map((e) => e.desc)))
  return (e) => Boolean(e.desc) && dits.has(e.desc)
}

/** Les entrées d'une catégorie qui valent sous une édition, sans redite : le livre de base de l'autre édition cède à son jumeau, ou se tait en 4e. */
export function entreesDe(compendium, categorie, edition) {
  const redite = estRedite(compendium, categorie, edition)
  const toutes = (compendium[edition][categorie] ?? []).filter((e) => !redite(e) && !(edition === '4e' && e.source?.book === AUTRE_COEUR['4e']) && !DE_L_ATELIER.has(e.source?.book))
  const duCoeur = new Set(toutes.filter((e) => e.source?.book === COEURS[edition]).map((e) => plat(e.label)))
  return toutes.filter((e) => e.source?.book !== AUTRE_COEUR[edition] || !duCoeur.has(plat(e.label)))
}

/** Les listes du catalogue : `[titre, nom, [[clé, nom, sous-titre, livre, page, html 4e, html 5e, groupe, livre et page en 5e s'ils
 *  diffèrent], …], lue]`, « lue » quand les sujets du guide en disent déjà les fiches ; l'html à 1 s'il est celui de la 4e, à 0 si l'entrée n'existe pas sous l'édition.
 *  D'une liste de tables déjà « lue », seules restent les `citees` d'un sujet : les autres,
 *  il les dit à sa façon. Une table qui porte le nom d'une fiche la finit, ou celle que dit « finit ». PURE. */
export function listesDuCatalogue(compendium, listes, traduites = {}, citees = undefined) {
  const groupeDe = (liste, e) => e.group ?? (liste.parSousTitre ? nu(e.sub ?? '') : '')
  /** Pour une liste à « familles », la famille d'une entrée : celle qui la nomme, sinon celle de son groupe. */
  const familles = new Map(listes.filter((l) => l.familles).map((l) => {
    const rangs = (quoi) => new Map(Object.entries(l.familles).flatMap(([famille, f]) => f[quoi].map((x) => [x, famille])))
    const [parFiche, parGroupe] = [rangs('fiches'), rangs('groupes')]
    const toutes = l.de.flatMap((c) => EDITIONS.flatMap((ed) => entreesDe(compendium, c, ed)))
    const inconnues = [...toutes.filter((e) => !parFiche.has(e.id) && !parGroupe.has(e.group)).map((e) => `${e.id} (${e.group})`),
      ...[...parFiche.keys()].filter((id) => !toutes.some((e) => e.id === id)), ...[...parGroupe.keys()].filter((g) => !toutes.some((e) => e.group === g))]
    if (inconnues.length) throw new Error(`catalogue.json : « ${l.titre} », entrée sans famille ou famille sans entrée, ${[...new Set(inconnues)].join(', ')}`)
    return [l, (e) => parFiche.get(e.id) ?? parGroupe.get(e.group)]
  }))
  /** Le sous-titre d'une fiche : un niveau y dit de quel groupe, sauf si le nom le dit. */
  const sousDe = (liste, e) => (liste.nom === 'Table' ? '' : [familles.has(liste) && /^Niveau /.test(e.sub ?? '') && !plat(e.label).includes(plat(e.group)) ? echappe(e.group) : '', nu(e.sub ?? '')].filter(Boolean).join(', '))
  const perdues = Object.entries(traduites).flatMap(([c, textes]) => {
    const connus = new Set(EDITIONS.flatMap((ed) => (compendium[ed][c] ?? []).filter((e) => !estRedite(compendium, c, ed)(e)).map((e) => e.id)))
    return Object.keys(textes).filter((id) => !connus.has(id)).map((id) => cleDe(c, id))
  })
  if (perdues.length) throw new Error(`vf.json : entrée absente du Compendium, ou qui en redit une autre, ${perdues.join(', ')}`)
  /** `{ nom, texte, page, faits }` de la règle écrite en français pour une entrée ; `page` quand c'est le livre de base de la 5e qui la réécrit,
   *  `faits` ce qu'il change à son en-tête, `{ Portée: … }`, et `null` ce que son texte dit à la place d'un fait ou d'une section. */
  const vf = (cle, e, edition) => {
    const [categorie, id] = cle.split('/')
    const ecrite = traduites[categorie]?.[id]
    const [nom, texte, page, faits] = Array.isArray(ecrite) ? ecrite : typeof ecrite === 'number' ? ['', undefined, ecrite] : ['', ecrite]
    return edition === '5e' || EN_VO.has(e.source?.book) ? { nom, texte, page, faits } : {}
  }
  const vaut = (categorie, edition) => (e) => e.source?.book !== AUTRE_COEUR[edition] || Boolean(vf(cleDe(categorie, e.id), e, edition).page)
  /** Les entrées d'une catégorie qu'une liste retient : toutes, ou celles de ses « groupes ». */
  const retenues = (liste, categorie, edition) => entreesDe(compendium, categorie, edition)
    .filter((e) => vaut(categorie, edition)(e) && !(citees && liste.lue && liste.nom === 'Table' && !citees.has(cleDe(categorie, e.id))) && (!liste.groupes || liste.groupes.some((g) => groupeDe(liste, e).startsWith(g))))
  const connues = tableTotale(EDITIONS, (ed) => new Set(listes.flatMap((l) => [
    ...(l.de ?? []).flatMap((c) => retenues(l, c, ed).map((e) => cleDe(c, e.id))), ...(l.en5e ? entreesDe(compendium, l.en5e, ed).map((e) => cleDe(l.en5e, e.id)) : []),
  ])))
  const lienEn = (edition) => (r) => (connues[edition].has(cleDe(r.category, r.id)) ? `<a href="#${cleDe(r.category, r.id)}">${echappe(r.show)}</a>` : echappe(r.show))
  const redites = tableTotale(EDITIONS, (ed) => new Set(Object.keys(REDIT).flatMap((c) => (compendium[ed][c] ?? []).filter(estRedite(compendium, c, ed)).map((e) => cleDe(c, e.id)))))
  /** Un nom qui ne mène à rien : une redite, ou, pour une entrée du livre de base, ce que celui de la 5e n'a plus. */
  const perduEn = (edition, duCoeur) => (r) => redites[edition].has(cleDe(r.category, r.id))
    || (duCoeur && (compendium[edition][r.category] ?? []).some((e) => e.id === r.id && !vaut(r.category, edition)(e)))
  /** Une page seule garde le texte de la 4e, que l'entrée de la 5e n'a plus. */
  const gardee = (cle, e, edition) => {
    const [categorie, id] = cle.split('/')
    const { texte, page } = vf(cle, e, edition)
    return edition === '5e' && page && !texte ? { ...e, desc: compendium['4e'][categorie]?.find((x) => x.id === id)?.desc ?? e.desc } : e
  }
  const enAnglais = new Set()
  const fiche = (cle, e, edition, titreDe) => ficheHtml(cle, sansSesNoms(gardee(cle, e, edition), perduEn(edition, estDuCoeur(e.source))), edition, { lien: lienEn(edition), vf, enAnglais, titreDe })
  const nomDe = (cle, e, edition) => nu(vf(cle, e, edition).nom || e.label)

  const rangee = (categorie, edition) => (e) => {
    const cle = cleDe(categorie, e.id)
    const nom = nomDe(cle, e, edition)
    const corps = fiche(cle, { ...e, meta: (e.meta ?? []).filter((m) => !e.desc || !DEJA_DIT.test(m.label)) }, edition, titreDeRangee)
    if (!corps) return [e.sub ?? '', phrase(nom)]
    const dit = plat(corps.replace(/<[^>]*>/g, '')).trim()
    if (dit === plat(nom).trim() || (nom.length > 40 && dit.includes(plat(nom).slice(0, 40)))) return [e.sub ?? '', corps]
    return [e.sub ?? '', `<b>${phrase(nom)}</b>${blessuresDe(e, corps)}${sansSonTitre(corps, nom)}`]
  }

  const renvoi = (r, edition) => {
    const e = compendium[edition][r.category].find((x) => x.id === r.id)
    const texte = fiche(cleDe(r.category, r.id), e, edition, titreDeRangee)
    return `<b>${lienEn(edition)(r)}</b>${texte.replace(/\b([Vv]oir) page (\d+)(?!\d| du )/g, `$1 ${livreDuSigle(e.source.book).label} p. $2`)}`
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
      const siennes = rangees ? (compendium[edition][rangees] ?? []).filter((r) => (r.group === e.label && r.source?.book === e.source?.book) || r.group === `${e.label} (${e.source?.book})`) : []
      const refs = (e.sections ?? []).flatMap((s) => s.rows).filter((r) => r.t === 'ref' && r.badge)
      return tableATirer(siennes.length ? siennes.map(rangee(rangees, edition)) : refs.length && refs.every((r) => jetDe(r.badge)) ? refs.map((r) => [r.badge, r.category === deplie ? renvoi(r, edition) : lienEn(edition)(r)]) : rangeesSousTitrees(e.sections ?? [], lienEn(edition), enEdition(edition)))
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

  const peuples = listes.find((l) => l.en5e)?.groupes ?? []
  /** La ligne des races d'une carrière : celles que le jeu y admet, ou, si aucune n'y commence, ce que `races` en dit. */
  const lesRacesDe = (liste, e, edition) => {
    if (!liste.races) return ''
    const refs = [...(e.sections ?? []), ...(e.tabs ?? []).flatMap((o) => o.sections)].filter((s) => s.inverse === 'especes').flatMap((s) => s.rows)
    const dites = refs.length ? racesEnClair(refs.map((r) => r.id), compendium[edition].especes ?? [], peuples) : liste.races[e.id]
    if (!dites || (refs.length && liste.races[e.id])) throw new Error(`catalogue.json : « ${liste.titre} », ${dites ? `le jeu dit déjà quelles races accèdent à ${e.id}, retire-la de « races »` : `aucune race n'accède à ${e.id}, dis-la dans « races »`}`)
    return `<p><b>Races :</b> ${echappe(dites)}</p>`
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
    return siennes.flatMap(([categorie, lue]) => {
      const cle = cleDe(categorie, lue.id)
      const e = edition === '5e' && liste.sans5e && !estDuCoeur(lue.source) ? { ...lue, meta: lue.meta?.filter((m) => !liste.sans5e.includes(m.label)) } : lue
      const html = liste.nom === 'Table' ? tables.parEntree(liste)(e, edition) ?? fiche(cle, e, edition) : fiche(cle, e, edition)
      return html ? [{ cle, nom: nomDe(cle, e, edition), sous: sousDe(liste, e), livre: livreDe(vf, cle, e, edition), html: `${lesRacesDe(liste, e, edition)}${html}${(liste.nom !== 'Table' && (suites[edition].get(cle) ?? suites[edition].get(plat(e.label)))?.()) || ''}`, groupe: familles.get(liste)?.(e) ?? groupeDe(liste, e) }] : []
    })
  }

  const tablesDeFiche = (edition) => new Map(listes.filter((l) => l.nom === 'Table' && l.lue && l.de).flatMap((l) => l.de.flatMap((c) => entreesDe(compendium, c, edition).filter((e) => !citees?.has(cleDe(c, e.id))).map((e) => [l.finit?.[e.id] ?? plat(nu(e.label)), () => tables.parEntree(l)(e, edition)]))))
  const suites = tableTotale(EDITIONS, tablesDeFiche)

  const rangees = listes.map((liste) => [liste.titre, liste.nom, ranger(EDITIONS.flatMap((ed) => fichesDe(liste, ed).map((f) => [ed, f]))), Boolean(liste.lue)])
  if (enAnglais.size) throw new Error(`vf.json : entrée sans son texte français, ${[...enAnglais].join(', ')}`)
  return rangees
}
