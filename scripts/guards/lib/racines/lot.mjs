/** Un LOT de questions à l'évaluateur fermé (`../racinesBalayees.mjs`) : son domaine validé, ses réponses. */
import { estObjet } from '../../../../src/lib/objet.mjs'
import { estModuleDuLot, lectureOuNull, lecturesCertifiees } from './encodage.mjs'
import { construireEvaluateur } from '../racinesBalayees.mjs'

/** `v` est-il un tableau NU : un `Array` dont les seules clés propres sont `length` et ses indices (ni méthode, ni
 *  itérateur, ni clé symbole propres) ? @param {unknown} v @returns {v is unknown[]} */
const estTableauNu = (v) => Array.isArray(v) && Reflect.ownKeys(v).every((cle) => cle === 'length' ||
  typeof cle === 'string' && Number.isInteger(Number(cle)) && String(Number(cle)) === cle && Number(cle) >= 0 && Number(cle) < v.length)

/**
 * La valeur PROPRE `objet[cle]`, lue une seule fois par son descripteur (`undefined` si absente) ; un accesseur lève
 * `SNAPSHOT_ACCESSEUR:<chemin>`.
 * @param {object} objet @param {PropertyKey} cle @param {string} chemin @returns {unknown}
 */
const valeurPropre = (objet, cle, chemin) => {
  const descripteur = Reflect.getOwnPropertyDescriptor(objet, cle)
  if (descripteur && !('value' in descripteur)) throw new Error(`SNAPSHOT_ACCESSEUR:${chemin}`)
  return descripteur?.value
}

/** La nature `v` dans un message : sa valeur pour une primitive (`String`, qui ne lève sur aucune), son `typeof` pour
 *  un objet, dont aucune méthode n'est appelée. @param {unknown} v */
const natureAffichee = (v) => v !== null && (typeof v === 'object' || typeof v === 'function') ? typeof v : String(v)

/**
 * La COPIE validée du DOMAINE d'un lot hors lectures, seule chose que consomme le noyau fermé : chaque élément lu une
 * fois par son descripteur propre (`valeurPropre`, un accesseur lève `SNAPSHOT_ACCESSEUR:<chemin>`), jamais par une
 * méthode ni un itérateur des entrées ; chaque tableau est NU (`estTableauNu`), sinon il lève l'erreur `*_NON_TABLEAU`
 * ou `*_NON_TRIPLET` de sa place. Refus par forme : `resolutions` (`SNAPSHOT_RESOLUTIONS_NON_TABLEAU`,
 * `SNAPSHOT_RESOLUTION_NON_TRIPLET:<i>`, `SNAPSHOT_RESOLUTION_HORS_DOMAINE:<i>`, `SNAPSHOT_RESOLUTION_DUPLIQUEE:<[f, spec]>`),
 * `lecteurs` (`SNAPSHOT_LECTEURS_NON_TABLEAU`, `SNAPSHOT_LECTEUR_HORS_DOMAINE:<i>`, `SNAPSHOT_LECTEUR_DUPLIQUE:<f>`),
 * `questions` (`SNAPSHOT_QUESTIONS_NON_TABLEAU`, `SNAPSHOT_QUESTION_NON_OBJET:<i>`, `SNAPSHOT_QUESTION_CLES:<i>` dont
 * toute clé symbole, `SNAPSHOT_NATURE_INVALIDE:<nature>` (`natureAffichee`), `SNAPSHOT_QUESTION_F_HORS_DOMAINE:<i>`).
 * Un module est une chaîne non vide (`estModuleDuLot`).
 * @param {unknown} resolutions @param {unknown} lecteurs @param {unknown} questions
 * @returns {{ resolutions: [string, string, string | null][], lecteurs: string[], questions: { nature: 'sitesDe' | 'relaisExportes' | 'acquisitionsDe', f: string }[] }}
 */
function validerDomaineDuLot(resolutions, lecteurs, questions) {
  if (!estTableauNu(resolutions)) throw new Error('SNAPSHOT_RESOLUTIONS_NON_TABLEAU')
  /** @type {[string, string, string | null][]} */
  const copieResolutions = []
  const specs = new Set()
  for (let i = 0, n = resolutions.length; i < n; i++) {
    const resolution = valeurPropre(resolutions, i, `resolutions[${i}]`)
    if (!estTableauNu(resolution) || resolution.length !== 3) throw new Error(`SNAPSHOT_RESOLUTION_NON_TRIPLET:${i}`)
    const [f, spec, cible] = [0, 1, 2].map((j) => valeurPropre(resolution, j, `resolutions[${i}][${j}]`))
    if (!estModuleDuLot(f) || !estModuleDuLot(spec) || !(cible === null || estModuleDuLot(cible))) throw new Error(`SNAPSHOT_RESOLUTION_HORS_DOMAINE:${i}`)
    const cle = JSON.stringify([f, spec])
    if (specs.has(cle)) throw new Error(`SNAPSHOT_RESOLUTION_DUPLIQUEE:${cle}`)
    specs.add(cle)
    copieResolutions.push([/** @type {string} */ (f), /** @type {string} */ (spec), /** @type {string | null} */ (cible)])
  }
  if (!estTableauNu(lecteurs)) throw new Error('SNAPSHOT_LECTEURS_NON_TABLEAU')
  /** @type {string[]} */
  const copieLecteurs = []
  const vus = new Set()
  for (let i = 0, n = lecteurs.length; i < n; i++) {
    const lecteur = valeurPropre(lecteurs, i, `lecteurs[${i}]`)
    if (!estModuleDuLot(lecteur)) throw new Error(`SNAPSHOT_LECTEUR_HORS_DOMAINE:${i}`)
    if (vus.has(lecteur)) throw new Error(`SNAPSHOT_LECTEUR_DUPLIQUE:${lecteur}`)
    vus.add(lecteur)
    copieLecteurs.push(/** @type {string} */ (lecteur))
  }
  if (!estTableauNu(questions)) throw new Error('SNAPSHOT_QUESTIONS_NON_TABLEAU')
  /** @type {{ nature: 'sitesDe' | 'relaisExportes' | 'acquisitionsDe', f: string }[]} */
  const copieQuestions = []
  for (let i = 0, n = questions.length; i < n; i++) {
    const question = valeurPropre(questions, i, `questions[${i}]`)
    if (!estObjet(question)) throw new Error(`SNAPSHOT_QUESTION_NON_OBJET:${i}`)
    const cles = Reflect.ownKeys(question)
    if (cles.some((cle) => typeof cle !== 'string') || cles.sort().join() !== 'f,nature') throw new Error(`SNAPSHOT_QUESTION_CLES:${i}`)
    const nature = valeurPropre(question, 'nature', `questions[${i}].nature`)
    const f = valeurPropre(question, 'f', `questions[${i}].f`)
    if (nature !== 'sitesDe' && nature !== 'relaisExportes' && nature !== 'acquisitionsDe') throw new Error(`SNAPSHOT_NATURE_INVALIDE:${natureAffichee(nature)}`)
    if (!estModuleDuLot(f)) throw new Error(`SNAPSHOT_QUESTION_F_HORS_DOMAINE:${i}`)
    copieQuestions.push({ nature, f: /** @type {string} */ (f) })
  }
  return { resolutions: copieResolutions, lecteurs: copieLecteurs, questions: copieQuestions }
}

/** Les calculs de retour qu'un noyau fermé mémoïse avant qu'`evaluerLotDuDepot` en ouvre un neuf à la question suivante :
 *  ses mémos ne se libèrent qu'avec lui, et il n'est borné ni par les questions du lot ni par leur coût. */
export const RETOURS_PAR_NOYAU = 10_000

/**
 * L'évaluation d'un LOT, sans accès au disque, par un noyau fermé NEUF : `lectures` = les `[module, lecture]`
 * (`certifierLecture`), `resolutions` = les `[module, spécificateur, cible]`, `lecteurs` = les modules qui peuvent porter
 * un relais, `questions` = les `{ nature: 'sitesDe' | 'relaisExportes' | 'acquisitionsDe', f }`. Rend `{ nature, f, resultat, requetes }` par
 * question, détachés du noyau par leur JSON : le résultat sort du noyau sérialisé, et le rendu le reparse. `lectures`
 * se valide comme le reste du domaine (`validerDomaineDuLot`) : tableau NU, sinon `SNAPSHOT_LECTURES_NON_TABLEAU`, lu
 * entrée par entrée à son indice d'entrée `<i>` par son descripteur propre (`valeurPropre`) ; chaque entrée est une
 * paire NUE, sinon `SNAPSHOT_LECTURE_NON_PAIRE:<i>`, dont le module est du domaine (`estModuleDuLot`), sinon
 * `SNAPSHOT_LECTURE_MODULE_HORS_DOMAINE:<i>`, et la lecture, témoin d'illisibilité compris, certifiée
 * (`certifierLecture`), sinon `SNAPSHOT_LECTURE_NON_CERTIFIEE:<module>`, pour son module, sinon
 * `SNAPSHOT_LECTURE_D_UN_AUTRE_MODULE:<module>:<certifié>` ; un module déjà lu lève `SNAPSHOT_LECTURE_DUPLIQUEE:<module>`.
 * Le noyau lit un témoin `null`. Il ne consomme du lot que ces lectures validées et la copie validée de
 * `validerDomaineDuLot`. Une lecture, une cible ou un `peutLire` absent du lot lève `SNAPSHOT_QUESTION_ABSENTE`,
 * enveloppé en `QUESTION_DU_LOT:<nature>:<f>`. `stade(nom, module)` observe le budget du lot : son noyau (`'noyau'`,
 * un par lot, partagé par ses questions, et un neuf passé `retoursParNoyau` calculs de retour), chaque prédicat booléen (`'prédicat'`) et chaque calcul de retour (`'retour'`).
 * @param {{ lectures: [string, Lecture | LectureIllisible][], resolutions: [string, string, string | null][], lecteurs: string[], questions: { nature: string, f: string }[] }} lot
 * @param {(nom: string, module: string | null) => void} [stade]
 * @returns {{ nature: string, f: string, resultat: unknown, requetes: string[] }[]}
 */
export function evaluerLotDuDepot({ lectures, resolutions: resolutionsDuLot, lecteurs: lecteursDuLot, questions: questionsDuLot }, stade = () => {}, retoursParNoyau = RETOURS_PAR_NOYAU) {
  /** @type {Map<string, Lecture | null>} */
  const lus = new Map()
  if (!estTableauNu(lectures)) throw new Error('SNAPSHOT_LECTURES_NON_TABLEAU')
  for (let i = 0, n = lectures.length; i < n; i++) {
    const entree = valeurPropre(lectures, i, `lectures[${i}]`)
    if (!estTableauNu(entree) || entree.length !== 2) throw new Error(`SNAPSHOT_LECTURE_NON_PAIRE:${i}`)
    const [module, lu] = [0, 1].map((j) => valeurPropre(entree, j, `lectures[${i}][${j}]`))
    if (!estModuleDuLot(module)) throw new Error(`SNAPSHOT_LECTURE_MODULE_HORS_DOMAINE:${i}`)
    if (!lecturesCertifiees.has(/** @type {object} */ (lu))) throw new Error(`SNAPSHOT_LECTURE_NON_CERTIFIEE:${module}`)
    const certifie = lecturesCertifiees.get(/** @type {object} */ (lu))
    if (certifie !== module) throw new Error(`SNAPSHOT_LECTURE_D_UN_AUTRE_MODULE:${module}:${certifie}`)
    if (lus.has(module)) throw new Error(`SNAPSHOT_LECTURE_DUPLIQUEE:${module}`)
    lus.set(module, lectureOuNull(lu))
  }
  const { resolutions, lecteurs, questions } = validerDomaineDuLot(resolutionsDuLot, lecteursDuLot, questionsDuLot)
  const cibles = new Map(resolutions.map(([f, spec, cible]) => [JSON.stringify([f, spec]), cible]))
  const lisibles = new Set(lecteurs)
  const exiger = (table, cle, nature) => {
    if (!table.has(cle)) throw new Error(`SNAPSHOT_QUESTION_ABSENTE:${nature}:${cle}`)
    return table.get(cle)
  }
  const rendus = []
  const lire = (module) => exiger(lus, module, 'lecture')
  let retours = 0
  const noyauNeuf = () => {
    retours = 0
    return construireEvaluateur({
      lecture: lire,
      cible: (module, spec) => exiger(cibles, JSON.stringify([module, spec]), 'cible'),
      peutLire: (module) => { exiger(lus, module, 'peutLire'); return lisibles.has(module) },
      stade: (nom, module) => {
        if (nom === 'retour') retours++
        stade(nom, module)
      },
    }, true)
  }
  let evaluateur = noyauNeuf()
  for (const { nature, f } of questions) {
    try {
      if (retours > retoursParNoyau) evaluateur = noyauNeuf()
      const calculer = (index) => {
        const { resultat, requetes } = evaluateur.tracer(() => index === undefined ? evaluateur[nature](f) : evaluateur.siteDe(f, index))
        return { resultat: JSON.stringify(resultat), requetes: [...requetes] }
      }
      const lu = nature === 'sitesDe' ? lire(f) : null
      const requetes = new Set()
      const sites = []
      let resultat
      if (lu?.sites.length) {
        for (let index = 0; index < lu.sites.length; index++) {
          const rendu = calculer(index)
          if (rendu.resultat !== 'null') sites.push(rendu.resultat)
          for (const requete of rendu.requetes) requetes.add(requete)
        }
        resultat = `[${sites.join(',')}]`
      } else {
        const rendu = calculer()
        resultat = rendu.resultat
        for (const requete of rendu.requetes) requetes.add(requete)
      }
      rendus.push({ nature, f, resultat: JSON.parse(resultat), requetes: [...requetes] })
    } catch (erreur) { throw new Error(`QUESTION_DU_LOT:${nature}:${f}:${erreur.message}`, { cause: erreur }) }
  }
  return rendus
}
