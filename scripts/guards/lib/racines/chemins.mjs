/** Les CHEMINS qu'une évaluation compose : jointure, ancrage, couverture, requêtes. */
import { posix } from 'node:path'

/** La raison d'une VALEUR NULLE (`null`, l'identifiant global `undefined`) : elle ne désigne aucun chemin. */
export const VALEUR_NULLE = 'valeur nulle'
export const VALEUR_INDEFINIE = 'valeur indéfinie'

/** Une REQUÊTE de l'évaluateur, en texte : `lecture` d'un module, `cible` d'un spécificateur, `peutLire`. */
export const requeteDe = (...parties) => JSON.stringify(parties)

/** Les parties d'une requête (`requeteDe`). */
export const partiesDeRequete = (requete) => JSON.parse(requete)

/** Le préfixe sans métacaractère d'un motif de glob. */
export const prefixeDeMotif = (motif) => {
  const segments = motif.split('/')
  const i = segments.findIndex((s) => /[*?[{]/.test(s))
  return (i < 0 ? segments : segments.slice(0, i)).join('/')
}

export const ancrer = (texte) => /^([a-zA-Z]:)?[\\/]/.test(texte) ? { non: `chemin absolu ${texte}` } : borne(posix.normalize(texte.replace(/\\/g, '/')))
export const borne = (chemin) => {
  const net = chemin.replace(/\/+$/, '').replace(/^\.$/, '')
  return net === '..' || net.startsWith('../') ? { hors: true } : { chemin: net }
}

export function joindre(a, s, absoluRemplace = false) {
  if ('couvertureCorpusEntier' in a || 'couvertureCorpusEntier' in s) return 'couvertureCorpusEntier' in a ? a : s
  if ('poignee' in a || 'poignee' in s) return { non: 'poignée de dépôt non chemin' }
  if ('relais' in a || 'relais' in s) return 'relais' in a ? a : s
  if ('non' in a && 'espace' in s) return couverture(s.espace, a.non)
  if ('non' in s && 'espace' in a) return couverture(a.espace, s.non)
  if ('non' in a) return a
  if ('absent' in a || 'absent' in s) return 'absent' in a ? a : s
  if ('fragment' in s) {
    const base = 'texte' in a ? ancrer(a.texte) : a
    return JSON.stringify(s.fragment) === JSON.stringify(base) ? couverture('espace' in base ? base.espace : `corpus:${base.chemin || '.'}`, 'descente par fragment de namespace susceptible de lien') : { non: 'fragment de répertoire hors de sa base' }
  }
  if ('espace' in a) {
    if (!('texte' in s)) return couverture(a.espace, 'suffixe externe indéterminé')
    if (/^([a-zA-Z]:)?[\\/]/.test(s.texte)) return couverture(a.espace, `chemin absolu ${s.texte}`)
    const cheminExterne = posix.join(a.cheminExterne || '.', s.texte.replace(/\\/g, '/'))
    return cheminExterne === '..' || cheminExterne.startsWith('../') ? couverture(a.espace, 'sortie du namespace externe') : { ...a, cheminExterne }
  }
  if ('espace' in s) return 'texte' in a && !a.texte ? s : couverture(s.espace, 'namespace externe recomposé')
  if ('hors' in a || 'hors' in s) return { non: 'origine extérieure sans borne' }
  if ('non' in s) {
    const prefixe = 'chemin' in a ? a : a.texte ? ancrer(a.texte) : null
    return prefixe && 'chemin' in prefixe ? couverture(`corpus:${prefixe.chemin || '.'}`, s.non) : s
  }
  if (['fn', 'objet', 'lambda', 'booleen', 'scalaire', 'native'].some((k) => k in s)) return { non: 'racine non chemin' }
  if ('chemin' in s) return s
  if ('chemin' in a) return /^([a-zA-Z]:)?[\\/]/.test(s.texte) && absoluRemplace ? { non: `chemin absolu ${s.texte}` } : borne(posix.join(a.chemin || '.', s.texte.replace(/\\/g, '/')))
  return { texte: a.texte ? absoluRemplace && /^([a-zA-Z]:)?[\\/]/.test(s.texte) ? s.texte : posix.join(a.texte, s.texte) : s.texte }
}

export const parentExterne = (v) => v.cheminExterne && v.cheminExterne !== '.'
  ? { ...v, cheminExterne: posix.dirname(v.cheminExterne) } : couverture(v.espace, 'parent du namespace externe')

export const couverture = (origine, raison) => ({ couvertureCorpusEntier: { origine, raison } })

export const estSegmentTemporaire = (texte) => typeof texte === 'string' && /^[A-Za-z0-9_-]+$/.test(texte)
export const sansProvenanceTemporaire = (de) => de.k === 'sansProvenanceTemporaire' ? de : { k: 'sansProvenanceTemporaire', de }
export const sansProvenanceTemporaireDe = (v) => 'sousTmpdir' in v ? { couvertureCorpusEntier: v.couvertureCorpusEntier } : v

export const racineFinale = (v) => 'poignee' in v ? { non: 'poignée de dépôt non chemin' } : 'couvertureCorpusEntier' in v
  ? { chemin: '', sous: `couverture corpus entier : ${v.couvertureCorpusEntier.origine} — ${v.couvertureCorpusEntier.raison}` }
  : 'non' in v && v.non === VALEUR_INDEFINIE ? { non: VALEUR_NULLE }
    : 'espace' in v ? v.cheminExterne && v.cheminExterne !== '.' ? racineFinale(couverture(v.espace, 'descente dans namespace susceptible de lien')) : { hors: true }
    : 'fragment' in v ? { non: 'fragment de répertoire sans sa base' }
      : 'texte' in v ? ancrer(v.texte)
        : ['fn', 'objet', 'lambda', 'booleen', 'scalaire', 'native'].some((k) => k in v) ? { non: 'racine non chemin' } : v

/** Concaténation de gabarit : un chemin suivi d'un texte s'y joint, séparateur de tête retiré. */
export function concatener(a, s) {
  if (('chemin' in a || 'espace' in a) && 'texte' in s) return joindre(a, { texte: s.texte.replace(/^[\\/]+/, '') })
  if ('texte' in a && 'texte' in s) return { texte: a.texte + s.texte }
  if ('texte' in a && !a.texte) return s
  return joindre(a, s)
}
