// LIEUX d'un texte dans son livre et PREUVE d'une adresse figée, par la relation de texte (`aligner`,
// `src/data/schemas/source/decoupe/chapitre.ts`) : un foyer, lu par `judge` (`derive-decoupes.mjs`, raison d'un ECHEC) et par
// les migrations qui adressent une prose (`scripts/migrations/lib/adressesFigees.mjs`). Le Source se lit par un LECTEUR
// reçu (`LecteurDeLivres`) : celui du disque (`lecteur-fs.mjs`, `lecteurDuDisque`) par défaut, celui que la porte bâtit
// sous test (`violationsDesLivres`, `violationsDuLecteur`, `porteDuSource.mjs`), ou un corpus forgé (`corpusForge.testkit.ts`).
import { chapitresDe, lireChapitre, textesDuLivre } from './lecteur-fs.mjs'
import { RACINE_DEPOT } from './adresses.mjs'
import {
  adresseDe,
  estErreur,
  fichierDuChapitre,
  filDuChapitre,
  fragmentBlocs,
  intervalleDe,
  ouDeLAdresse,
  resoudreAdresse,
  unitesDe,
  unitesDeLAdresse,
  unitesDuBloc,
} from '../../src/data/schemas/source/decoupe/chapitre.ts'
import { aligner, estDeContenu, unitesDuTexte } from '../../src/data/schemas/source/decoupe/unites.ts'
import { tablesOf } from '../../src/data/schemas/source/decoupe/tables-de-section.ts'

/**
 * L'accès au Source d'un module qui le lit : le chapitre parsé d'une adresse (`resoudre.mjs`), ou `null`, et les
 * chapitres d'un livre, dans leur graphie de fichier et dans l'ordre.
 * @typedef {{ lire: (bookId: string, ch: string) => import('../../src/data/schemas/source/decoupe/bloc.ts').ChapitreParse | null,
 *   chapitres: (bookId: string) => string[] }} LecteurDeLivres
 */
/** Le lecteur complet : les chapitres parsés, et le TEXTE brut de chaque `.md` d'un livre, sommaire compris, dans l'ordre du listage.
 * @typedef {LecteurDeLivres & { textes: (bookId: string) => { fichier: string, texte: string }[] }} LecteurDesFolios
 */

/** Le lecteur du disque (`lecteur-fs.mjs`) sous `racine`, où se résout le `dir` d'un livre : celle du dépôt en
 *  production, un corpus de fixture sous banc (#5573, un paramètre, jamais une passe). Il rend aussi le texte brut de
 *  chaque `.md` du dossier d'un livre (`textes`, `textesDuLivre`).
 *  @param {string} [racine] @returns {LecteurDesFolios} */
export const lecteurDuDisque = (racine = RACINE_DEPOT) => Object.freeze({
  lire: (bookId, ch) => lireChapitre(bookId, ch, undefined, racine),
  chapitres: (bookId) => chapitresDe(bookId, undefined, racine),
  textes: (bookId) => textesDuLivre(bookId, undefined, racine),
})

/** Le lecteur du disque à la racine du dépôt : le lecteur par défaut de la production. */
export const LECTEUR_DU_DISQUE = lecteurDuDisque()

/** Les chapitres du livre `bookId` au lecteur `lecteur`, dans l'ordre des chapitres : le nom de base de leur fichier
 *  (`fichierDuChapitre` sur les noms de `textes`), leur texte et leur parse — la forme que la porte remet à un invariant
 *  de livre (`ChapitreDuLivre`, `porteDuSource.mjs`).
 *  @param {string} bookId @param {LecteurDesFolios} [lecteur]
 *  @returns {{ fichier: string, texte: string, parse: import('../../src/data/schemas/source/decoupe/bloc.ts').ChapitreParse }[]} */
export function chapitresDuLecteur(bookId, lecteur = LECTEUR_DU_DISQUE) {
  const textes = lecteur.textes(bookId)
  const fichiers = textes.map((t) => t.fichier)
  return lecteur.chapitres(bookId).map((ch) => {
    const fichier = /** @type {string} */ (fichierDuChapitre(fichiers, ch))
    return {
      fichier,
      texte: /** @type {{ texte: string }} */ (textes.find((t) => t.fichier === fichier)).texte,
      parse: /** @type {import('../../src/data/schemas/source/decoupe/bloc.ts').ChapitreParse} */ (lecteur.lire(bookId, ch)),
    }
  })
}

/** Mémo par lecteur PUIS par livre : chaque chapitre, ses blocs au fil (`BlocDuFil`), leurs unités et la longueur de
 *  leur contenu hors habillage. Un livre lu par un lecteur ne se sert jamais à un autre. */
const _blocsDuLivre = new WeakMap()

/** Les blocs d'un livre entier, chapitre par chapitre, dans l'ordre du fil. @param {string} livre @param {LecteurDeLivres} lecteur */
function blocsDuLivre(livre, lecteur) {
  if (!_blocsDuLivre.has(lecteur)) _blocsDuLivre.set(lecteur, new Map())
  const memo = _blocsDuLivre.get(lecteur)
  if (!memo.has(livre)) {
    const chapitres = []
    for (const ch of lecteur.chapitres(livre)) {
      const chapitre = lecteur.lire(livre, ch)
      if (!chapitre) continue
      const blocs = filDuChapitre(chapitre).flatMap((el) => {
        if (el.kind !== 'bloc') return []
        const unites = unitesDuBloc(chapitre.sections.find((s) => s.slug === el.sec && s.occ === el.secOcc), el.idx)
        const longueur = unites.filter((u) => estDeContenu(u) && !u.habillage).reduce((n, u) => n + u.norm.length, 0)
        return [{ bloc: { sec: el.sec, secOcc: el.secOcc, idx: el.idx }, unites, longueur }]
      })
      chapitres.push({ ch, chapitre, blocs })
    }
    memo.set(livre, chapitres)
  }
  return memo.get(livre)
}

/**
 * Les LIEUX d'une desc dans son livre : les suites de blocs contigus au fil (titres intermédiaires
 * compris) dont le rendu la contient (`aligner`) et dont aucune suite plus courte ne la contient — un
 * bloc qui la contient seul est un lieu. Une suite ne s'allonge que tant que ses blocs intérieurs, que
 * la desc couvre entiers hors habillage, ne sont pas plus longs qu'elle.
 * @param {string} livre @param {string} desc @param {LecteurDeLivres} [lecteur]
 * @returns {{ ch: string, depart: { sec: string, secOcc: number, idx: number }, fin: { sec: string, secOcc: number, idx: number }, blocs: number }[]}
 */
export function lieuxDe(livre, desc, lecteur = LECTEUR_DU_DISQUE) {
  const texte = unitesDuTexte(desc)
  const longueur = texte.filter(estDeContenu).reduce((n, u) => n + u.norm.length, 0)
  const lieux = []
  for (const { ch, chapitre, blocs } of blocsDuLivre(livre, lecteur)) {
    const contient = (a, z) => {
      if (a === z) return aligner(texte, blocs[a].unites) !== null
      const unites = unitesDe(chapitre, intervalleDe(chapitre, blocs[a].bloc, blocs[z].bloc))
      return !estErreur(unites) && aligner(texte, unites.unites) !== null
    }
    for (let a = 0; a < blocs.length; a++) {
      let interieur = 0
      for (let z = a; z < blocs.length; z++) {
        if (contient(a, z)) {
          if (z === a || !contient(a + 1, z)) lieux.push({ ch, depart: blocs[a].bloc, fin: blocs[z].bloc, blocs: z - a + 1 })
          break
        }
        if (z > a) interieur += blocs[z].longueur
        if (interieur > longueur) break
      }
    }
  }
  return lieux
}

/** La plus petite unité adressable qui contient un lieu : l'intervalle de ses blocs, ouvert par le tableau
 *  ENTIER (`adresseDe`, légende comprise) quand son premier bloc est une table. */
export function plusPetiteUnite(livre, ch, chapitre, { depart, fin }) {
  const section = chapitre.sections.find((s) => s.slug === depart.sec && s.occ === depart.secOcc)
  const table = tablesOf(section).find((t) => t.block === section.blocks[depart.idx])
  return table
    ? adresseDe({ book: livre, ch }, chapitre, { section, table, fin })
    : { book: livre, ch, parts: [intervalleDe(chapitre, depart, fin)] }
}

/** Désignation d'un lieu. */
const ouDuLieu = ({ ch, depart, fin }) =>
  `${ch}:${depart.sec}#${depart.secOcc}:${depart.idx}${fin.sec === depart.sec && fin.secOcc === depart.secOcc && fin.idx === depart.idx ? '' : ` → ${fin.sec}#${fin.secOcc}:${fin.idx}`}`

/** Désignation d'une adresse figée. */
export const ouDeLaCible = ({ ch, sec, secOcc, b0, b1 }) => `ch.${ch} §${sec}#${secOcc} blocs ${b0}-${b1}`

/**
 * PROUVE l'adresse figée d'une entrée inline : `{ ref, preuve }`, ou `{ erreur }` nominative.
 *  - RÉSOLUTION : `resoudreAdresse` réussit ; `sum` est l'empreinte du rendu (`fragmentBlocs`) ;
 *  - CONTENANCE : `aligner` aligne la desc entière sur le rendu ; son `ajoute` est rendu en preuve de perte,
 *    et doit valoir l'`ajoute` CONSIGNÉ quand la cible en porte un ;
 *  - UNICITÉ : exactement UN lieu du livre contient la desc (`lieuxDe`), et l'adresse en est la plus petite
 *    unité (`plusPetiteUnite`).
 * @param {{ id: string, desc: string, source: { book: string } }} entree
 * @param {{ ch: string, sec: string, secOcc: number, b0: number, b1: number, ajoute?: object[] }} cible
 * @param {LecteurDeLivres} [lecteur]
 */
export function prouver(entree, cible, lecteur = LECTEUR_DU_DISQUE) {
  const livre = entree.source.book
  const ou = `${entree.id} → ${livre} ${ouDeLaCible(cible)}`
  const chapitre = lecteur.lire(livre, cible.ch)
  if (!chapitre) return { erreur: `${ou} : chapitre introuvable` }
  const ref = { book: livre, ch: cible.ch, parts: [fragmentBlocs(chapitre, cible)] }
  const resolu = resoudreAdresse(chapitre, ref)
  if (estErreur(resolu)) return { erreur: `${ou} : ne résout pas — ${resolu.error} : ${resolu.detail}` }

  const unites = unitesDeLAdresse(chapitre, ref)
  const texte = unitesDuTexte(entree.desc)
  const alignement = estErreur(unites) ? null : aligner(texte, unites.unites)
  if (!alignement) return { erreur: `${ou} : la desc n'est pas contenue dans le rendu de l'adresse` }
  if (cible.ajoute !== undefined && JSON.stringify(alignement.ajoute) !== JSON.stringify(cible.ajoute)) {
    return { erreur: `${ou} : l'ajoute prouvé ${JSON.stringify(alignement.ajoute)} n'est pas l'ajoute consigné` }
  }

  const lieux = lieuxDe(livre, entree.desc, lecteur)
  if (lieux.length !== 1) {
    return { erreur: `${ou} : ${lieux.length} lieux du livre contiennent la desc (${lieux.map(ouDuLieu).join(', ') || 'aucun'})` }
  }
  const [lieu] = lieux
  const attendue = lieu.ch === cible.ch ? plusPetiteUnite(livre, cible.ch, chapitre, lieu) : null
  if (!attendue || estErreur(attendue) || JSON.stringify(attendue) !== JSON.stringify(ref)) {
    const laquelle = attendue && !estErreur(attendue) ? ouDeLAdresse(attendue) : ouDuLieu(lieu)
    return { erreur: `${ou} : la plus petite unité qui contient la desc est ${laquelle}, pas l'adresse figée` }
  }
  return {
    ref,
    preuve: {
      unites: texte.length,
      ajoute: alignement.ajoute,
      ecartDeLongueurNormalisee: unites.unites.reduce((n, u) => n + u.norm.length, 0) - texte.reduce((n, u) => n + u.norm.length, 0),
      lieux: lieux.length,
    },
  }
}
