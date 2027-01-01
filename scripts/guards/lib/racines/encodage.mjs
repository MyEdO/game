/** L'ENCODAGE d'une lecture de module (`expressions.mjs`) en une chaîne relue et certifiée. */
import { types } from 'node:util'
import { gelerLaConstante } from '../../../../src/lib/gelerProfond.ts'

/** Le format de l'IR de lecture, vérifié au décodage. */
const FORMAT_LECTURE = 'lecture-ir-1'
const LIMITE_LECTURE = 64 * 1024 * 1024

/**
 * L'IR JSON de `racine` (une lecture de `lectureDeModule`, ou toute valeur du domaine JSON) : un `pool` de nœuds
 * partagés par forme (`[0, primitive]`, `[1, références]`, `[2, [clé, référence][]]`), chaque référence vers un nœud
 * antérieur. Lève `IR_DOMAINE_JSON` hors du domaine (accesseur, proxy, prototype, `toJSON`), `IR_CYCLE` sur un cycle.
 * @param {unknown} racine @returns {string}
 */
export function encoderLecture(racine) {
  if (Object.hasOwn(Object.prototype, 'toJSON') || Object.hasOwn(Array.prototype, 'toJSON')) throw new Error('IR_DOMAINE_JSON')
  const pool = []
  const primitives = new Map()
  const formes = new Map()
  const identites = new WeakMap()
  const actifs = new WeakSet()
  const indexer = (cle, noeud, table) => {
    let reference = table.get(cle)
    if (reference === undefined) { reference = pool.length; table.set(cle, reference); pool.push(noeud) }
    return reference
  }
  const primitive = (v) => {
    if (v !== null && typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean' && v !== undefined) throw new Error('IR_DOMAINE_JSON')
    const p = v === undefined || (typeof v === 'number' && !Number.isFinite(v)) ? null : v
    return indexer(p, [0, p], primitives)
  }
  /** Le cadre d'un objet du domaine JSON : ses valeurs à encoder, dans l'ordre de ses entrées. */
  const ouvrir = (v) => {
    if (types.isProxy(v)) throw new Error('IR_DOMAINE_JSON')
    if (actifs.has(v)) throw new Error('IR_CYCLE')
    const tableau = Array.isArray(v)
    if (!tableau) { const prototype = Object.getPrototypeOf(v); if (prototype !== Object.prototype && prototype !== null) throw new Error('IR_DOMAINE_JSON') }
    const cles = []
    const valeurs = []
    if (tableau) {
      const proprietes = Object.getOwnPropertyDescriptors(v)
      for (const p of Object.values(proprietes)) if (!Object.hasOwn(p, 'value')) throw new Error('IR_DOMAINE_JSON')
      if (Object.hasOwn(proprietes, 'toJSON')) throw new Error('IR_DOMAINE_JSON')
      for (let i = 0; i < v.length; i++) valeurs.push(proprietes[i]?.value)
    } else for (const k of Object.getOwnPropertyNames(v)) {
      const p = Object.getOwnPropertyDescriptor(v, k)
      if (!Object.hasOwn(p, 'value') || (k === 'toJSON' && !p.enumerable)) throw new Error('IR_DOMAINE_JSON')
      if (p.enumerable && p.value !== undefined) { cles.push(k); valeurs.push(p.value) }
    }
    actifs.add(v)
    return { v, tableau, cles, valeurs, references: [] }
  }
  const fermer = (cadre) => {
    const { v, tableau, cles, references } = cadre
    let reference
    if (tableau) reference = indexer(`a${references.join(',')}`, [1, references], formes)
    else {
      let cle = 'o'
      for (let i = 0; i < cles.length; i++) cle += `${i ? ',' : ''}${JSON.stringify(cles[i])}:${references[i]}`
      reference = indexer(cle, [2, cles.map((k, i) => [k, references[i]])], formes)
    }
    identites.set(v, reference)
    actifs.delete(v)
    return reference
  }
  if (racine === null || typeof racine !== 'object') return JSON.stringify({ format: FORMAT_LECTURE, racine: primitive(racine), pool })
  const pile = [ouvrir(racine)]
  let resultat
  while (pile.length) {
    const cadre = pile[pile.length - 1]
    if (cadre.references.length < cadre.valeurs.length) {
      const x = cadre.valeurs[cadre.references.length]
      if (x === null || typeof x !== 'object') cadre.references.push(primitive(x))
      else if (identites.has(x)) cadre.references.push(identites.get(x))
      else pile.push(ouvrir(x))
      continue
    }
    pile.pop()
    const reference = fermer(cadre)
    if (pile.length) pile[pile.length - 1].references.push(reference)
    else resultat = reference
  }
  return JSON.stringify({ format: FORMAT_LECTURE, racine: resultat, pool })
}

function analyserLecture(texte, limite) {
  if (typeof texte !== 'string') throw new Error('IR_TEXTE_ATTENDU')
  if (Buffer.byteLength(texte) > limite) throw new Error(`IR_POOL_HORS_BORNE:${limite}`)
  let lecture
  try { lecture = JSON.parse(texte) } catch (e) { throw new Error('IR_JSON_INVALIDE', { cause: e }) }
  if (!lecture || lecture.format !== FORMAT_LECTURE || !Array.isArray(lecture.pool) ||
    !Number.isSafeInteger(lecture.racine) || lecture.racine < 0 || lecture.racine >= lecture.pool.length) throw new Error('IR_FORMAT_INVALIDE')
  const tailles = []
  const addition = (a, b) => Math.min(limite + 1, a + b)
  for (const [i, noeud] of lecture.pool.entries()) {
    if (!Array.isArray(noeud) || noeud.length !== 2) throw new Error(`IR_NOEUD_INVALIDE:${i}`)
    const [type, contenu] = noeud
    const reference = (r) => {
      if (!Number.isSafeInteger(r) || r < 0 || r >= i) throw new Error(`IR_REFERENCE_INVALIDE:${i}:${r}`)
      return tailles[r]
    }
    let taille = 2
    if (type === 0) {
      if (contenu !== null && !['string', 'number', 'boolean'].includes(typeof contenu) || typeof contenu === 'number' && !Number.isFinite(contenu)) throw new Error(`IR_PRIMITIVE_INVALIDE:${i}`)
      taille = Buffer.byteLength(JSON.stringify(contenu))
    } else if (type === 1 && Array.isArray(contenu)) {
      for (const [j, r] of contenu.entries()) taille = addition(taille, reference(r) + (j ? 1 : 0))
    } else if (type === 2 && Array.isArray(contenu)) {
      const cles = new Set()
      for (const [j, paire] of contenu.entries()) {
        if (!Array.isArray(paire) || paire.length !== 2 || typeof paire[0] !== 'string' || cles.has(paire[0])) throw new Error(`IR_PROPRIETE_INVALIDE:${i}`)
        cles.add(paire[0])
        taille = addition(taille, Buffer.byteLength(JSON.stringify(paire[0])) + 1 + reference(paire[1]) + (j ? 1 : 0))
      }
    } else throw new Error(`IR_NOEUD_INVALIDE:${i}`)
    tailles.push(Math.min(limite + 1, taille))
  }
  return { lecture, taille: tailles[lecture.racine] }
}

/**
 * La taille en octets du JSON DÉVELOPPÉ de l'IR `lecture` (`encoderLecture`), plafonnée à `limite + 1`, sans le développer.
 * Lève `IR_POOL_HORS_BORNE` si l'IR dépasse `limite`, et un `IR_*` nommé sur une IR mal formée.
 * @param {string} lecture @param {number} [limite] @returns {number}
 */
export function mesureLecture(lecture, limite = LIMITE_LECTURE) {
  return analyserLecture(lecture, limite).taille
}

/**
 * La valeur de l'IR `lecture` (`encoderLecture`), nœuds partagés rendus par identité. Lève comme `mesureLecture`, et
 * `IR_JSON_DEVELOPPE_HORS_BORNE` si le JSON développé dépasse `limite`.
 * @param {string} lecture @param {number} [limite] @returns {unknown}
 */
export function decoderLecture(lecture, limite = LIMITE_LECTURE) {
  const analyse = analyserLecture(lecture, limite)
  if (analyse.taille > limite) throw new Error(`IR_JSON_DEVELOPPE_HORS_BORNE:${limite}`)
  const valeurs = []
  for (const [type, contenu] of analyse.lecture.pool) {
    if (type === 0) valeurs.push(contenu)
    else if (type === 1) valeurs.push(contenu.map((r) => valeurs[r]))
    else {
      const objet = {}
      for (const [k, r] of contenu) Object.defineProperty(objet, k, { value: valeurs[r], enumerable: true, writable: true, configurable: true })
      valeurs.push(objet)
    }
  }
  return valeurs[analyse.lecture.racine]
}

/** @typedef {Record<string, unknown> & { k: string }} Expr */
/** @typedef {{ chemin: string, sous?: string } | { identite: string } | { hors: true } | { non: string }} Valeur */
/** @typedef {ReturnType<typeof lectureDeModule>} Lecture */

/** @typedef {Readonly<Record<string, never>>} LectureIllisible */

/** Les lectures CERTIFIÉES par `certifierLecture`, chacune liée au module certifié : les seules qu'accepte le noyau
 *  fermé d'`evaluerLotDuDepot`, et sous ce module seulement. */
export const lecturesCertifiees = new WeakMap()

/** Les TÉMOINS d'illisibilité que rend `certifierLecture` pour un module illisible : certifiés comme toute lecture,
 *  lus `null` par le noyau fermé. */
const lecturesIllisibles = new WeakSet()

/** Un module du lot : une chaîne non vide. @param {unknown} v @returns {v is string} */
export const estModuleDuLot = (v) => typeof v === 'string' && v !== ''

/** `lu`, ou `null` si c'est un témoin d'illisibilité (`certifierLecture`). @param {unknown} lu */
export const lectureOuNull = (lu) => lecturesIllisibles.has(/** @type {object} */ (lu)) ? null : /** @type {Lecture | null} */ (lu)

/**
 * La lecture CERTIFIÉE du module `module` depuis son IR `pool` (`encoderLecture`) : décodée (`decoderLecture`), sans
 * nœud `lie`, gelée en profondeur. Pour un module illisible (`pool` = `null`), un TÉMOIN gelé sans clé, certifié et lié
 * à `module` comme une lecture, que le noyau fermé d'`evaluerLotDuDepot` lit `null`. Lève comme
 * `decoderLecture`, `SNAPSHOT_IR_NON_PRODUCTEUR:<module>` sur un nœud `lie` et `SNAPSHOT_LECTURE_NON_OBJET:<module>` sur
 * une racine qui n'est pas un objet ; un `module` hors domaine (`estModuleDuLot`) lève
 * `SNAPSHOT_CERTIFICATION_MODULE_HORS_DOMAINE`. `stade('décodage', module)` observe chaque décodage.
 * @param {string} module @param {string | null} pool @param {(nom: string, module: string | null) => void} [stade]
 * @returns {Lecture | LectureIllisible}
 */
export function certifierLecture(module, pool, stade = () => {}) {
  if (!estModuleDuLot(module)) throw new Error('SNAPSHOT_CERTIFICATION_MODULE_HORS_DOMAINE')
  if (pool === null) {
    const temoin = /** @type {LectureIllisible} */ (Object.freeze(Object.create(null)))
    lecturesIllisibles.add(temoin)
    lecturesCertifiees.set(temoin, module)
    return temoin
  }
  stade('décodage', module)
  const lu = decoderLecture(pool)
  if (!lu || typeof lu !== 'object') throw new Error(`SNAPSHOT_LECTURE_NON_OBJET:${module}`)
  const vus = new WeakSet()
  const visiter = (v) => {
    if (!v || typeof v !== 'object' || vus.has(v)) return
    vus.add(v)
    if (v.k === 'lie') throw new Error(`SNAPSHOT_IR_NON_PRODUCTEUR:${module}`)
    for (const enfant of Object.values(v)) visiter(enfant)
  }
  visiter(lu)
  gelerLaConstante(lu)
  lecturesCertifiees.set(lu, module)
  return /** @type {Lecture} */ (lu)
}
