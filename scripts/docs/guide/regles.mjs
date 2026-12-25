// La partie « Règle » d'une fiche de l'Atlas : le chapitre qu'un joueur lit, en français, au format validé ici, puis rendu pour
// la page. Chaque passage finit par ses réfs : elles seules donnent son édition, son supplément et ses pages.
//   #### Rubrique › Titre, ou #### Titre
//   Un paragraphe, une puce ou une étape numérotée. (LDB 14 l.179, LDB 14 l.180) <!-- id: charge -->
//   Une table, puis ses réfs seules à la ligne suivante, après un blanc, où « = » est une valeur de nos données (`donnees.mjs`), comme dans « **Miracles :** = » ; ou « Table : AA 09 l.100-105 », lue au livre ; ou
//   « Table : effectTables/evenements-d-entreprise », lue au Compendium.
// Balises de fin : `id` nomme un passage, `remplace` dit ceux qu'un supplément réécrit, `avec` le livre sans lequel il ne se lit pas, `jet` les jets d'une
// table à tirer où il vaut, `option` le nom de la règle que son livre dit optionnelle (sur un titre, elle vaut pour toute la partie), `4e` ou `5e` la seule édition où il vaut, `4e et 5e` une règle
// du livre 4e que les suppléments lus en 5e demandent encore.

import { livreDuSigle, texteDuChapitre } from '../../raw/_lib.mjs'
import { LIVRE_DE_COEUR, pageDe, refsDe } from './fiches.mjs'
import { jetDe, tableATirer } from './html.mjs'
import { convertiEn5e, motsAnglais, rangeesEn5e } from './traduction.mjs'

const EDITIONS = ['4e', '5e']
const REF = String.raw`\p{Lu}[\p{L}\d]*(?: \p{Lu}+)? \d+ l\.\d+(?:-\d+)?`
const FIN = new RegExp(String.raw`^(?<texte>.*?)\s*\((?<refs>${REF}(?:, ${REF})*)\)(?<balises>(?:\s*<!--[^>]*-->)*)$`, 'su')
const TABLE_DU_LIVRE = new RegExp(String.raw`^Table : (?<ref>${REF})(?<balises>(?:\s*<!--[^>]*-->)*)$`, 'u')
const DU_COMPENDIUM = /^Table : (?<fiche>[a-zA-Z]+\/[a-zA-Z0-9-]+)(?<balises>(?:\s*<!--[^>]*-->)*)$/
const BALISE = /<!-- (?:(id|remplace|jet): ([a-z0-9 -]+)|(option): ([^>]+?)|avec: (?<avec>[A-Z0-9]+)|(?<seulement>[45]e|4e et 5e)) -->/g

const coeurDe = (sigle) => livreDuSigle(sigle)?.coeur ?? null

function balisesDe(texte, ou) {
  const lues = [...texte.matchAll(BALISE)]
  if (texte.replace(BALISE, '').trim()) throw new Error(`${ou} : balise inconnue, ${texte.trim()}`)
  const de = (nom) => lues.find((m) => m[1] === nom)?.[2]
  return { option: lues.find((m) => m[3])?.[4], id: de('id'), remplace: de('remplace')?.split(' '), jets: de('jet')?.split(' ').map((j) => j.split('-').map(Number)), avec: lues.find((m) => m.groups.avec)?.groups.avec, seulement: lues.find((m) => m.groups.seulement)?.groups.seulement.split(' et ') }
}

/** Où un passage s'applique : ses éditions, son supplément, ses pages. */
function provenance({ refs, seulement }, ou, lecteur) {
  const lues = refsDe(refs)
  const supplements = [...new Set(lues.map((r) => r.sigle).filter((s) => !coeurDe(s)))]
  if (supplements.length > 1 || (supplements.length && lues.some((r) => coeurDe(r.sigle)))) throw new Error(`${ou} : un passage vient d'un supplément ou des livres de base, pas des deux`)
  const editions = seulement ?? (supplements.length ? EDITIONS : EDITIONS.filter((e) => lues.some((r) => coeurDe(r.sigle) === e)))
  const pages = lues.map(({ sigle, ch, ligne }) => {
    const page = pageDe(sigle, ch, ligne, lecteur)
    if (!page) throw new Error(`${ou} : la réf ${sigle} ${ch} l.${ligne} n'a pas de page`)
    return [coeurDe(sigle) ?? sigle, page]
  })
  return { editions, livre: supplements[0] ?? 0, en4e: supplements.length > 0 || lues.some((r) => coeurDe(r.sigle) === '4e'), pages }
}

const cellules = (ligne) => ligne.slice(ligne.indexOf('|') + 1).replace(/\|\s*$/, '').split(/(?<!\\)\|/).map((c) => c.replace(/<br>/g, ' ').replace(/\s+/g, ' ').trim())
const rangeesDe = (lignes) => lignes.filter((l) => l.includes('|') && !/^\|?[\s:|-]+$/.test(l)).map(cellules)
  .map((r) => r.slice(0, r.findLastIndex(Boolean) + 1))

/** Les rangées d'une table du livre. */
function tableDuLivre(ref, lecteur) {
  const [, sigle, ch, debut, fin] = /^(.+) (\d+) l\.(\d+)-(\d+)$/.exec(ref)
  return rangeesDe(texteDuChapitre(sigle, ch, lecteur).texte.split('\n').slice(Number(debut) - 1, Number(fin)))
}

/** Le titre d'une colonne de jets : « 1d100 », « Jet », « Lancer », « Résultat ». */
const SE_TIRE = /\d*d\d+|^(?:Jet|Lancer|Résultat)?$/i

/** @typedef {(texte: string) => string} Phrase */
/** @typedef {import('../../source/lieux.mjs').LecteurDesFolios} Lecteur */
/** @typedef {{ table: (rangees: string[][], edition: string, livre: string, ou: string) => string[][], noms: (texte: string, edition: string, livre: string, ou: string) => string }} Donnees */
/** @param {string[][]} rangees @param {Phrase} phrase */
function tableHtml(rangees, phrase) {
  const html = rangees.map(([jet, ...suite]) => [jet, ...suite.map(phrase)])
  const sansTitre = jetDe(rangees[0][0]) ? html : html.slice(1)
  const aTirer = sansTitre.length >= 10 && (sansTitre === html || SE_TIRE.test(rangees[0][0])) && tableATirer(sansTitre, sansTitre === html ? [] : html[0])
  if (aTirer) return aTirer
  const largeur = Math.max(...html.map((r) => r.length))
  return `<div class="tw${jetDe(sansTitre[0][0]) ? ' de' : ''}"><table>${html.map(([jet, ...suite], i) => {
    const c = sansTitre !== html && !i ? 'th' : 'td'
    return `<tr>${[phrase(jet), ...suite, ...Array(largeur - 1 - suite.length).fill('')].map((x) => `<${c}>${x}</${c}>`).join('')}</tr>`
  }).join('')}</table></div>`
}

/** Les morceaux d'une partie « Règle » : un paragraphe, une puce, une étape ou une table, chacun seul. */
const morceaux = (md) => md.split(/\n\s*\n/).flatMap((b) => (/^\s*\|/.test(b) ? [b] : b.split(/\n(?=(?:- |\d+\. ))/))).map((b) => b.trim()).filter(Boolean)

/** Une partie « Règle » lue : `[{ rubrique, titre, passages }]`, chaque passage avec son texte ou ses rangées, ses réfs et ses balises.
 *  @param {string} md @param {string} ou @param {Lecteur} lecteur */
export function chapitreDe(md, ou, lecteur) {
  const parties = []
  let table = null
  for (const morceau of morceaux(md)) {
    const titre = /^#### (?:(.+?) › )?(.+?)(?<balises>\s*<!--[^>]*-->)?$/.exec(morceau)
    if (titre) { parties.push({ rubrique: titre[1] ?? '', titre: titre[2], option: balisesDe(titre.groups.balises ?? '', ou).option, passages: [] }); continue }
    const la = parties.at(-1)
    if (!la) throw new Error(`${ou} : la règle commence par un titre « #### », pas par « ${morceau.slice(0, 60)} »`)
    const lieu = `${ou} › ${la.titre} › ${la.passages.length + 1}`
    if (table && morceau.startsWith('|')) throw new Error(`${lieu} : une table suit une autre sans ses réfs`)
    if (morceau.startsWith('|')) { table = rangeesDe(morceau.split('\n')); continue }
    const duCompendium = DU_COMPENDIUM.exec(morceau)?.groups
    if (duCompendium) { la.passages.push({ fiche: duCompendium.fiche, ...balisesDe(duCompendium.balises, lieu) }); continue }
    const duLivre = TABLE_DU_LIVRE.exec(morceau)
    if (duLivre) { la.passages.push({ rangees: tableDuLivre(duLivre.groups.ref, lecteur), duLivre: true, refs: duLivre.groups.ref, ...balisesDe(duLivre.groups.balises, lieu) }); continue }
    if (morceau.includes('\n')) throw new Error(`${lieu} : une ligne vide sépare deux passages, « ${morceau.split('\n')[1].slice(0, 80)} »`)
    const fin = FIN.exec(morceau)
    if (!fin) throw new Error(`${lieu} : le passage ne finit pas par ses réfs, « ${morceau.slice(-80)} »`)
    const { texte, refs, balises } = fin.groups
    if (Boolean(table) !== !texte) throw new Error(`${lieu} : ${table ? 'une table est suivie de ses réfs seules' : 'des réfs sans texte'}`)
    if (motsAnglais(texte) > 1) throw new Error(`${lieu} : le passage est en anglais, « ${texte.slice(0, 80)} »`)
    const [, puce, etape, corps] = /^(?:(-) |(\d+)\. )?(.*)$/s.exec(texte)
    la.passages.push({ ...(table ? { rangees: table } : { texte: corps, genre: puce ? 'puce' : etape ? 'etape' : 'texte', suite: etape > 1 }), refs, ...balisesDe(balises, lieu) })
    table = null
  }
  if (table) throw new Error(`${ou} : une table finit sans ses réfs`)
  return parties.map(({ option, passages, ...partie }) => ({ ...partie, passages: passages.map((p) => ({ ...p, option: p.option ?? option })) }))
}

const GENRES = { texte: 0, puce: 1, etape: 2 }
/** Un passage pour la page : `h` par édition, `g` son genre, `s` une étape qui en suit une autre, `l` son supplément, `o` la règle optionnelle dont il est, `x` ce qu'il remplace, `a` le livre sans lequel il ne se lit pas, `j` ses jets, `p` ses pages. */
function passageDePage(passage, ou, phrase, lecteur, donnees) {
  const marques = { ...(passage.id && { id: passage.id }), ...(passage.remplace && { x: passage.remplace }), ...(passage.option && { o: passage.option }), ...(passage.avec && { a: livreDuSigle(passage.avec).abbr }) }
  if (passage.fiche) return { t: passage.fiche, ...marques, ...(passage.seulement && { e: Number.parseInt(passage.seulement[0], 10) }) }
  const { editions, livre, en4e, pages } = provenance(passage, ou, lecteur)
  const html = (edition) => {
    const converti = edition === '5e' && en4e, cite = livre || LIVRE_DE_COEUR[edition].abbr
    if (passage.rangees) {
      const rangees = passage.duLivre ? passage.rangees : donnees.table(passage.rangees, edition, cite, ou)
      return tableHtml(converti ? rangeesEn5e(rangees) : rangees, phrase)
    }
    const texte = donnees.noms(passage.texte, edition, cite, ou)
    return phrase(converti ? convertiEn5e(texte) : texte)
  }
  return {
    ...marques, ...(livre && { l: livre }), ...(passage.jets && { j: passage.jets.map(([de, a]) => (de === a ? `${de}` : `${de}–${a}`)).join(', ') }),
    g: passage.rangees ? 3 : passage.jets ? 4 : GENRES[passage.genre], ...(passage.suite && { s: 1 }),
    h: Object.fromEntries(editions.map((e) => [Number.parseInt(e, 10), html(e)])),
    p: pages,
  }
}

const DE_VENTE = /^(?:Prix|Enc\.?|Encombrement|Dispo(?:\.|nibilité))$/
/** Une chose a une seule ligne : un livre ne range pas deux fois les mêmes noms dans une partie, ni leur prix à part. */
function refuserLesDoublons(tables) {
  for (const [i, a] of tables.entries()) for (const b of tables.slice(i + 1)) {
    if (a.livre !== b.livre || (a.titre !== b.titre && ![a, b].some(({ colonnes }) => colonnes.every((c) => DE_VENTE.test(c))))) continue
    const communs = a.noms.filter((n) => b.noms.includes(n))
    if (communs.length >= 3 && communs.length >= 0.7 * Math.min(a.noms.length, b.noms.length)) throw new Error(`${b.ou} › ${b.titre} : la table redit les rangées de « ${a.titre} », ${communs.slice(0, 3).join(', ')} ; réunis-les en une seule`)
  }
}

/** Le chapitre d'un sujet : les parties « Règle » de ses fiches, réunies sous le même titre, puis sous la même rubrique.
 *  `donnees` lit ce que l'Atlas écrit « = ».
 *  @param {{ id: string, regle: string }[]} sections @param {Phrase} phrase @param {Lecteur} lecteur @param {Donnees} donnees */
export function blocsDuSujet(sections, phrase, lecteur, donnees) {
  const parTitre = new Map()
  const derniere = new Map()
  const tables = []
  for (const { id, regle } of sections) {
    for (const { rubrique, titre, passages } of chapitreDe(regle, id, lecteur)) {
      if (!parTitre.has(titre)) parTitre.set(titre, { g: rubrique, t: titre, r: [] })
      const partie = parTitre.get(titre)
      if (partie.g !== rubrique) throw new Error(`${id} : « ${titre} » est sous deux rubriques, « ${partie.g} » et « ${rubrique} »`)
      for (const { rangees, refs } of passages) if (rangees && !jetDe(rangees[1]?.[0] ?? '')) tables.push({ ou: id, titre, livre: refsDe(refs)[0].sigle, colonnes: rangees[0].slice(1), noms: rangees.slice(1).map(([nom]) => nom) })
      const neufs = passages.map((p, i) => passageDePage(p, `${id} › ${titre} › ${i + 1}`, phrase, lecteur, donnees))
      const autreEdition = !id.startsWith(derniere.get(titre) ?? id)
      derniere.set(titre, id.split('/')[0])
      partie.r.splice(autreEdition && !neufs[0].l ? partie.r.findLastIndex((p) => !p.l) + 1 : partie.r.length, 0, ...neufs)
    }
  }
  refuserLesDoublons(tables)
  return [...Map.groupBy(parTitre.values(), ({ g }) => g).values()].flat()
}
