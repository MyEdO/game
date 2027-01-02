// RACINES BALAYÉES d'un dépôt (#2400) : les fichiers et dossiers que LISENT ses modules, par évaluation
// INTERPROCÉDURALE des appels.
//   · Cas de base, les LECTURES : les primitives du système de fichiers (`PRIMITIVES`) et les portes git
//     qui listent ou lisent une image (`PORTES_GIT`). Un fichier lu est une racine exacte, un dossier
//     listé une racine sélectionnée par ancêtre.
//   · RELAIS : une fonction de premier niveau dont un PARAMÈTRE alimente la racine d'une lecture. Chacun
//     de ses sites d'appel, dans n'importe quel module, est évalué avec ses arguments (`lecturesDe`).
//   · VALEUR DE RETOUR : l'appel d'une fonction du dépôt s'évalue sur ses `return`, paramètres liés ; un
//     objet rendu s'évalue champ par champ (déstructuration, accès de propriété, défaut d'un champ
//     absent) ; `map`/`flatMap` rendent les valeurs de leur rappel (`PROJECTIONS`) ; une boucle `for…of`,
//     déstructurée ou non, parcourt les valeurs de son tableau ; le champ absent d'un objet étalé se lit
//     dans ses étalements, l'argument absent prend le défaut de son paramètre. L'appel de la primitive du
//     dossier git (`DOSSIER_GIT`) vaut `<racine>/.git`, sans évaluer ses retours.
//   · Une liaison RÉAFFECTÉE vaut sa valeur initiale et le membre droit de chaque `=` (`??=`, `||=`, `&&=`)
//     qui la vise ; une réaffectation illisible rend `<nom> réaffectée`, un membre droit qui revient à la
//     liaison `<nom> réaffectée en récurrence`.
// L'arbre syntaxique se lit une fois par module (`lectureDeModule`, sérialisable, mémoïsable) ;
// l'évaluation attend la résolution des imports (`evaluateurDuDepot`), et `tracer` rend les REQUÊTES dont
// elle dépend (`requeteDe`). Ce qui ne se lit pas ainsi n'est pas deviné : il rend `{ non: raison }`, et
// son site sort au rapport de l'appelant.
// ACQUISITIONS (#3058 B2) : l'argument d'une acquisition calculée se lit à part, en forme FERMÉE (`valeursDAcquisition`) :
// une liste blanche de formes, sans les transparences des lectures, et tout le reste en `non`.
// Le contrat d'acquisition de `rendreCible` (#3400) s'évalue au site d'appel, sur ses cibles et le registre du cliché.
// Il produit des dépendances du consommateur, sans élargir la règle du mur de clôture.
import { posix } from 'node:path'
import { clesCanoniques } from './clesCanoniques.mjs'
import { correspondGlob } from './lister.mjs'
import {
  ancrer,
  borne,
  concatener,
  couverture,
  estSegmentTemporaire,
  joindre,
  parentExterne,
  prefixeDeMotif,
  racineFinale,
  requeteDe,
  sansProvenanceTemporaire,
  sansProvenanceTemporaireDe,
  VALEUR_INDEFINIE,
  VALEUR_NULLE,
} from './racines/chemins.mjs'
import { COUPE, DOSSIER_GIT, GLOBS, MODULES_DE_TEST, PORTES_GIT, PROFONDEUR_D_APPELS, REENTREES } from './racines/expressions.mjs'

/** Préfiltre des consommateurs de la primitive de rendu. La liaison au contrat se vérifie dans le noyau. */
export const APPEL_D_ACQUISITION = /\brendreCible\b/

/**
 * L'ÉVALUATEUR OUVERT du dépôt, celui d'`evaluer` : les racines lues par chaque site, relais et valeurs de retour
 * résolus d'un module à l'autre, clés textuelles, preuves booléennes mémoïsées.
 * Chaque question posée à `acces` est une REQUÊTE (`requeteDe`) : `tracer` rend celles d'une évaluation,
 * mémos internes compris — son résultat ne dépend que de leurs réponses.
 * @param {{ lecture: (f: string) => Lecture | null, cible: (f: string, spec: string) => string | null, peutLire?: (f: string) => boolean }} acces
 *   `lecture` : la lecture d'un module (null s'il est illisible) ; `cible` : le module qu'un spécificateur désigne ;
 *   `peutLire` : le module peut-il porter un relais (un module sans lecture ni relais appelé n'en porte aucun).
 */
export function evaluateurDuDepot({ lecture, cible, peutLire = () => true }) {
  return construireEvaluateur({ lecture, cible, peutLire }, false)
}

/** Les évaluations d'expression qui ne reçoivent pas le contexte de l'expression : l'expression et l'évaluateur
 *  (`valeurs`) seulement. Seule source de « l'évaluation lit son contexte » : `valeurs` y aiguille, la clé d'un
 *  argument (`clesDeLEvaluateur`) n'en porte pas le contexte. */
const EVALUATIONS_SANS_CONTEXTE = Object.freeze({
  lie: (e, valeurs) => valeurs(e.de, e.ctx),
  booleen: (e) => [{ booleen: e.v }],
  scalaire: (e) => [{ scalaire: e.v }],
  native: (e) => [{ native: e.nom }],
  lit: (e) => [{ texte: e.v }],
  chemin: (e) => [borne(posix.normalize(e.v || '.'))],
  espace: (e) => [{ espace: e.racine, cheminExterne: e.chemin }],
  couverture: (e) => [couverture(e.origine, e.raison)],
  tmpdir: () => [{ ...couverture('node:os#tmpdir', 'répertoire temporaire dépendant de l’environnement'), sousTmpdir: 'base' }],
  non: (e) => [{ non: e.raison }],
  transforme: (e) => [{ non: e.raison }],
})

/** Le contexte que reçoit une évaluation paresseuse (éléments, collections, chaîne, aplatissement, déstructuration)
 *  d'une expression sans contexte (`EVALUATIONS_SANS_CONTEXTE`) : tout accès lève `CONTEXTE_HORS_CLE`, car la clé de
 *  l'argument qui la porte n'en tient pas (`clesDeLEvaluateur`). */
const CONTEXTE_HORS_CLE = new Proxy({}, new Proxy({}, { get: () => () => { throw new Error('CONTEXTE_HORS_CLE') } }))
/** L'évaluation paresseuse `evaluer(e, ctx, ...)`, contexte retiré quand `e` s'évalue sans contexte : même source que
 *  la clé d'argument et `valeurs`. */
const paresseuse = (evaluer, retirer = sansProvenanceTemporaireDe) => {
  const parcourir = (e, ctx, ...reste) => e.k === 'sansProvenanceTemporaire'
    ? parcourir(e.de, ctx, ...reste).map(retirer)
    : evaluer(e, Object.hasOwn(EVALUATIONS_SANS_CONTEXTE, e.k) ? CONTEXTE_HORS_CLE : ctx, ...reste)
  return parcourir
}

/** Les clés canoniques de l'évaluateur du régime `ferme` (`clesCanoniques`) : la forme d'un argument porte son contexte
 *  sauf si son expression a une évaluation sans contexte (`EVALUATIONS_SANS_CONTEXTE`). */
export const clesDeLEvaluateur = (ferme) => clesCanoniques({ ferme, litSonContexte: (e) => !Object.hasOwn(EVALUATIONS_SANS_CONTEXTE, e?.k) })

/** L'évaluateur du régime `ferme` : noyau fermé d'un lot (`evaluerLotDuDepot`), clés structurelles, preuves booléennes
 *  recalculées ; sinon l'évaluateur ouvert (`evaluateurDuDepot`). */
export function construireEvaluateur({ lecture: lectureDe, cible: cibleDe, peutLire: peutLireDe, stade = () => {} }, ferme) {
  stade('noyau', null)
  const { cleCanonique, cleDesArgs, cleDe, texteDeCle, composerCle, uniques, formesDesArguments } = clesDeLEvaluateur(ferme)
  /** Les requêtes de chaque évaluation tracée en cours, la plus interne au sommet. */
  const traces = []
  const noter = (requete) => { if (traces.length) traces[traces.length - 1].add(requete) }
  const fusionner = (requetes) => { if (traces.length) for (const r of requetes) traces[traces.length - 1].add(r) }
  const tracer = (faire) => {
    const requetes = new Set()
    traces.push(requetes)
    try { return { resultat: faire(), requetes } } finally {
      traces.pop()
      fusionner(requetes)
    }
  }
  const requetesDeLecture = new Map()
  const observationsDePreuve = []
  const clesDesReponses = new WeakMap()
  const cleDeReponse = (reponse) => cleCanonique(({ referenceDe }) => referenceDe(reponse), reponse,
    reponse && typeof reponse === 'object' ? clesDesReponses : null, 'strict')
  const observerReponse = (nature, args, reponse) => {
    if (!observationsDePreuve.length) return reponse
    const cle = cleDeReponse(reponse)
    for (const observation of observationsDePreuve) {
      if (cle === null) observation.inerte = false
      observation.reponses.push({ nature, args, cle })
    }
    return reponse
  }
  const lecture = (f) => {
    noter(requetesDeLecture.get(f) ?? requetesDeLecture.set(f, requeteDe('lecture', f)).get(f))
    const lu = lectureDe(f)
    return observerReponse('lecture', [f], lu)
  }
  const cible = (f, spec) => { noter(requeteDe('cible', f, spec)); return observerReponse('cible', [f, spec], cibleDe(f, spec)) }
  const peutLire = (f) => { noter(requeteDe('peutLire', f)); return observerReponse('peutLire', [f], peutLireDe(f)) }
  const pile = []
  const porteesDAppel = []
  const libres = new Map()
  const lies = new Map()
  const libresDePortee = new Map()
  /** Les relais en cours d'évaluation (`estRelais`). */
  const enCours = new Set()
  /** Les PORTÉES de mémoïsation ouvertes (`memoisable`) : `hauteur` = la pile à l'ouverture ; `dependante` =
   *  le calcul a lu un appel EN COURS sous cette hauteur, son résultat dépend donc de qui l'appelle. */
  const portees = []
  /** Le calcul en cours a lu l'appel de la pile à l'indice `i` : toute portée ouverte au-dessus en dépend. */
  const dependre = (i) => { for (const p of portees) if (p.hauteur > i) p.dependante = true }
  /** `faire()`, et s'il se mémoïse : aucun résultat calculé pendant un cycle ouvert sous lui ne se garde. */
  const memoisable = (faire) => {
    const portee = { hauteur: pile.length, dependante: false }
    portees.push(portee)
    try { return { resultat: faire(), stable: !portee.dependante } } finally { portees.pop() }
  }
  const relais = new Map()
  const atteintes = new Map()

  const importe = (f, spec, nom, registre, vus = new Set()) => {
    const g = cible(f, spec)
    if (!g) return [{ non: `import ${spec} non résolu` }]
    const cle = `${g}#${nom}`
    if (vus.has(cle)) return [{ non: `cycle de constantes ${cle}` }]
    vus.add(cle)
    const lu = lecture(g)
    if (!lu) return [{ non: `module ${g} illisible` }]
    if (Object.hasOwn(lu.exports, nom)) return valeurs(lu.exports[nom], { f: g, env: null, registre })
    for (const s of lu.etoiles) {
      const h = cible(g, s)
      const vu = h && lecture(h)
      if (vu && (Object.hasOwn(vu.exports, nom) || vu.etoiles.length)) return importe(g, s, nom, registre, vus)
    }
    return [{ non: `${nom} non exporté par ${g}` }]
  }

  const preuvesBooleennes = new Map()
  const clesDesEntreesBooleennes = new WeakMap()
  const booleenDe = (e, ctx) => {
    const calculer = () => {
      stade('prédicat', ctx.f)
      const vs = valeurs(e, { ...ctx, preuveBooleenne: true })
      return vs.length && vs.every((v) => 'booleen' in v && v.booleen === vs[0].booleen) ? vs[0].booleen : null
    }
    if (ferme || porteesDAppel.length) return calculer()
    const entree = { e, ctx, pile: [...pile] }
    const cle = cleCanonique(({ referenceDe }) => referenceDe(entree), entree, clesDesEntreesBooleennes, 'cellules')
    if (cle === null) return calculer()
    const deja = preuvesBooleennes.get(cle)
    if (deja && deja.reponses.every(({ nature, args, cle: avant }) => {
      const reponse = nature === 'lecture' ? lecture(...args) : nature === 'cible' ? cible(...args) : peutLire(...args)
      return cleDeReponse(reponse) === avant
    }) && cleCanonique(({ referenceDe }) => referenceDe(entree), entree, clesDesEntreesBooleennes, 'cellules') === cle) {
      fusionner(deja.requetes)
      return deja.resultat
    }
    const observation = { inerte: true, reponses: [] }
    observationsDePreuve.push(observation)
    let preuve
    try { preuve = tracer(() => memoisable(calculer)) } finally { observationsDePreuve.pop() }
    const { resultat: { resultat, stable }, requetes } = preuve
    if (stable && observation.inerte && (typeof resultat === 'boolean' || resultat === null) &&
      cleCanonique(({ referenceDe }) => referenceDe(entree), entree, clesDesEntreesBooleennes, 'cellules') === cle)
      preuvesBooleennes.set(cle, { resultat, requetes, reponses: observation.reponses })
    return resultat
  }
  const gardePossible = (e, ctx) => {
    const b = booleenDe(e.condition, ctx)
    return b === null || b === e.attendu
  }
  const expressionsLiees = (selectionner, e, ctx) => selectionner(e, ctx).map((de) => ({ k: 'lie', de, ctx }))
  const collectionsDAppel = (e, ctx, selectionner) => {
    const args = e.args.map((a) => argumentDe(a, ctx))
    const selection = (r, contexte) => expressionsLiees(selectionner, r, contexte)
    return valeurs(e.cible, ctx).flatMap((c) => {
      const rendus = 'fn' in c ? retour(c.fn, args, selection) : 'lambda' in c ? rendusDeLambda(c, e.texte, args, selection) : [e]
      return rendus.map((r) => 'non' in r ? { k: 'non', raison: r.non } : r)
    })
  }
  const collectionsDeChamp = (e, ctx, selectionner) => valeurs(e.de, ctx).flatMap((o) => {
    if ('objet' in o && Object.hasOwn(o.objet, e.nom)) return expressionsLiees(selectionner, o.objet[e.nom], o.ctx)
    if ('objet' in o && o.etales) return o.etales.flatMap((de) => collectionsDeChamp({ ...e, de }, o.ctx, selectionner))
    if (('objet' in o || 'absent' in o) && e.defaut) return selectionner(e.defaut, ctx)
    return [{ k: 'non', raison: 'non' in o ? o.non : `collection propriété ${e.texte}` }]
  })
  const formeLiee = (e, ctx) => {
    if (e.k !== 'param' && e.k !== 'paramLambda') return null
    let env = ctx.env
    while (env && env.fn !== e.fn) env = env.parent
    if (!env?.args) return null
    const fonctions = e.k === 'paramLambda' ? null : lecture(ctx.f)?.fonctions
    const decl = e.k === 'paramLambda' ? env.params?.[e.index] : fonctions && Object.hasOwn(fonctions, e.fn) ? fonctions[e.fn]?.params[e.index] : null
    if (decl?.reste) return { e: { k: 'liste', v: env.args.slice(e.index).map((a) => {
      const forme = formesDesArguments.get(a)
      return forme ? { k: 'lie', de: forme.e, ctx: forme.ctx } : { k: 'non', raison: 'forme d’argument restant indéterminée' }
    }) }, ctx }
    const forme = formesDesArguments.get(env.args[e.index])
    if (forme) return forme
    return decl?.defaut ? { e: decl.defaut, ctx: { ...ctx, env } } : null
  }
  const collectionsOpaquesDe = paresseuse((de, ctx) => {
    const forme = formeLiee(de, ctx)
    return forme ? expressionsLiees(collectionsOpaquesDe, forme.e, forme.ctx)
    : de.k === 'collection' || de.k === 'repertoire' ? []
    : de.k === 'aplatir' ? []
    : de.k === 'liste' ? de.v.flatMap((x) => x.k === 'etale' ? collectionsOpaquesDe(x.de, ctx) : [])
    : de.k === 'lie' ? expressionsLiees(collectionsOpaquesDe, de.de, de.ctx)
    : de.k === 'appel' ? collectionsDAppel(de, ctx, collectionsOpaquesDe)
    : de.k === 'champ' ? collectionsDeChamp(de, ctx, collectionsOpaquesDe)
    : de.k === 'garde' ? (gardePossible(de, ctx) ? collectionsOpaquesDe(de.de, ctx) : [])
    : de.k === 'union' ? de.v.flatMap((x) => collectionsOpaquesDe(x, ctx))
    : de.k === 'projection' ? collectionsOpaquesDe(de.de, ctx)
    : [de]
  }, sansProvenanceTemporaire)
  const elementsDe = paresseuse((de, ctx) => {
    const forme = formeLiee(de, ctx)
    return forme ? expressionsLiees(elementsDe, forme.e, forme.ctx)
    : de.k === 'collection' ? [de.element]
    : de.k === 'repertoire' ? elementsDe(repertoireDe(de, ctx), ctx)
    : de.k === 'aplatir' ? aplatirDe(de, ctx)
    : de.k === 'liste' ? de.v.flatMap((x) => x.k === 'etale' ? elementsDe(x.de, ctx) : [x])
    : de.k === 'lie' ? expressionsLiees(elementsDe, de.de, de.ctx)
    : de.k === 'appel' ? collectionsDAppel(de, ctx, elementsDe)
    : de.k === 'champ' ? collectionsDeChamp(de, ctx, elementsDe)
    : de.k === 'garde' ? (gardePossible(de, ctx) ? elementsDe(de.de, ctx) : [])
    : de.k === 'union' ? de.v.flatMap((x) => elementsDe(x, ctx))
    : de.k === 'projection' ? (elementsDe(de.de, ctx).length ? [...(de.aplatie ? de.v.flatMap((x) => elementsDe(x, ctx)) : de.v), ...collectionsOpaquesDe(de.de, ctx)] : [])
    : [de]
  }, sansProvenanceTemporaire)
  const aplatirDe = (e, ctx) => {
    const profondeur = valeurs(e.profondeur, ctx)
    if (profondeur.length !== 1 || profondeur[0].scalaire !== '1') return [{ k: 'non', raison: 'profondeur flat non prouvée' }]
    const descendre = paresseuse((de, c) => {
      const forme = formeLiee(de, c)
      if (forme) return expressionsLiees(descendre, forme.e, forme.ctx)
      if (de.k === 'lie') return expressionsLiees(descendre, de.de, de.ctx)
      if (de.k === 'union') return de.v.some((x) => x.k === 'non' && /réaffectée/.test(x.raison)) ? [{ k: 'non', raison: 'méthode flat mutée' }] : de.v.flatMap((x) => descendre(x, c))
      if (de.k === 'appel') return collectionsDAppel(de, c, (x, contexte) => descendre(x, contexte))
      if (de.k === 'liste' || de.k === 'collection') return elementsDe(de, c).flatMap((x) => niveau(x, c))
      return [{ k: 'non', raison: 'receveur flat non prouvé' }]
    }, sansProvenanceTemporaire)
    const niveau = paresseuse((de, c) => {
      const forme = formeLiee(de, c)
      if (forme) return expressionsLiees(niveau, forme.e, forme.ctx)
      if (de.k === 'lie') return expressionsLiees(niveau, de.de, de.ctx)
      if (de.k === 'union') return de.v.flatMap((x) => niveau(x, c))
      if (de.k === 'appel') return collectionsDAppel(de, c, niveau)
      return de.k === 'liste' || de.k === 'collection' ? elementsDe(de, c) : [de]
    }, sansProvenanceTemporaire)
    return descendre(e.de, ctx)
  }
  const repertoireDe = (e, ctx) => {
    let types = false
    if (e.options) {
      const vs = valeurs(e.options, ctx)
      if (vs.length !== 1) return { k: 'non', raison: 'options readdirSync indéterminées' }
      const o = vs[0]
      if ('texte' in o) {
        if (o.texte === 'buffer') return { k: 'non', raison: 'noms readdirSync Buffer' }
      } else if ('objet' in o) {
        const lire = (nom) => Object.hasOwn(o.objet, nom) ? valeurs(o.objet[nom], o.ctx) : [{ absent: true }]
        const enc = lire('encoding')
        if (enc.some((x) => x.texte === 'buffer')) return { k: 'non', raison: 'noms readdirSync Buffer' }
        if (enc.some((x) => !('texte' in x) && !('absent' in x))) return { k: 'non', raison: 'encodage readdirSync indéterminé' }
        const wt = lire('withFileTypes')
        if (wt.some((x) => !('booleen' in x) && !('absent' in x)) || o.etales?.length) return { k: 'non', raison: 'options readdirSync indéterminées' }
        types = wt.some((x) => x.booleen === true)
      } else return { k: 'non', raison: 'options readdirSync indéterminées' }
    }
    const nom = { k: 'fragment', de: e.de }
    return { k: 'collection', element: types ? { k: 'objet', v: { name: nom }, partiel: true } : nom }
  }
  const basesDuDepot = (depots, origine) => depots.flatMap((d) => {
    if ('poignee' in d && d.options.length) return [couverture(origine, 'options de poignée sans hôte prouvé')]
    return ('poignee' in d ? d.poignee : [d]).map((base) => {
      const b = 'texte' in base ? ancrer(base.texte) : base
      return 'chemin' in b && !b.chemin ? b : couverture(origine, 'dépôt sans racine prouvée')
    })
  })
  const argumentDe = (e, ctx) => {
    const vs = valeurs(e, ctx).map((v) => 'objet' in v ? { ...v, preuveDirecte: e.objetDirect === true && e.k === 'objet' && !e.etales?.length } : v)
    formesDesArguments.set(vs, formeLiee(e, ctx) ?? { e, ctx })
    return vs
  }
  const argumentDElement = (e, ctx) => e.k === 'lie' ? argumentDElement(e.de, e.ctx)
    : e.k === 'liste' ? [{ non: 'élément de rappel non scalaire' }] : argumentDe(e, ctx)
  const chaineDe = paresseuse((e, ctx) => {
    const forme = formeLiee(e, ctx)
    if (forme) return chaineDe(forme.e, forme.ctx)
    if (e.k === 'appel') return valeurs(e.cible, ctx).flatMap((c) => 'fn' in c ? retour(c.fn, e.args.map((a) => argumentDe(a, ctx)), chaineDe)
      : 'lambda' in c ? rendusDeLambda(c, e.texte, e.args.map((a) => argumentDe(a, ctx)), chaineDe) : [{ non: `appel ${e.texte}` }])
    if (e.k === 'champ') return collectionsDeChamp(e, ctx, (de) => [de]).flatMap((de) => chaineDe(de, ctx))
    return e.k === 'liste' || e.k === 'objet' ? [{ non: 'conversion String non scalaire' }]
    : e.k === 'lie' ? chaineDe(e.de, e.ctx)
    : e.k === 'garde' ? (gardePossible(e, ctx) ? chaineDe(e.de, ctx) : [])
    : e.k === 'union' ? uniques(e.v.flatMap((x) => chaineDe(x, ctx)))
    : e.k === 'elementItere' ? uniques(elementsDe(e.de, ctx).flatMap((x) => chaineDe(x, ctx)))
    : valeurs(e, ctx).map((v) => 'texte' in v || 'chemin' in v || 'espace' in v || 'fragment' in v || 'couvertureCorpusEntier' in v ? v
      : 'booleen' in v ? { texte: String(v.booleen) } : 'scalaire' in v ? { texte: v.scalaire }
        : 'non' in v ? [VALEUR_NULLE, VALEUR_INDEFINIE].includes(v.non) ? { non: 'conversion String de valeur nulle' } : v
          : 'relais' in v ? v : { non: 'conversion String non scalaire' })
  })

  const estIndefini = (v) => 'absent' in v || ('non' in v && v.non === VALEUR_INDEFINIE)
  const estNul = (v) => 'non' in v && (v.non === VALEUR_NULLE || v.non === VALEUR_INDEFINIE)

  /** Le dernier étalement qui porte le champ l'emporte. */
  const valeursDuChamp = (o, e, ctx) => {
    if (ctx.preuveBooleenne && 'objet' in o && !o.preuveDirecte) return [{ non: `option ${e.texte} indécidable` }]
    const defaut = () => e.defaut ? valeurs(e.defaut, ctx) : [{ absent: true }]
    if ('absent' in o) return defaut()
    if (!('objet' in o)) return 'non' in o || 'relais' in o || 'hors' in o ? [o] : [{ non: `propriété ${e.texte}` }]

    const propre = Object.hasOwn(o.objet, e.nom)
    const debut = propre && o.debutDesEtales && Object.hasOwn(o.debutDesEtales, e.nom) ? o.debutDesEtales[e.nom] : 0
    const nombre = o.etales?.length ?? 0
    const champInitial = () => propre ? valeurs(o.objet[e.nom], o.ctx)
      : o.ferme || o.partiel ? [{ non: `propriété ${e.texte}` }] : defaut()
    if (debut === nombre) return champInitial()

    const resultats = []
    const champ = { k: 'champ', nom: e.nom, texte: e.texte }
    for (let i = nombre - 1; i >= debut; i--) {
      const etale = valeurs(o.etales[i], o.ctx).flatMap((v) => estNul(v) ? [{ absent: true }] : valeursDuChamp(v, champ, o.ctx))
      resultats.push(...etale.filter((v) => !('absent' in v)))
      if (etale.length && !etale.some((v) => 'absent' in v || ('non' in v && !estNul(v)) || 'relais' in v || 'hors' in v))
        return uniques(resultats)
    }
    return uniques([...resultats, ...champInitial()])
  }

  /** Évalue `e` dans le module `ctx.f`, paramètres de `ctx.env.fn` liés à `ctx.env.args` (null : relais). */
  function valeurs(e, ctx) {
    const k = e.k
    if (Object.hasOwn(EVALUATIONS_SANS_CONTEXTE, k)) return EVALUATIONS_SANS_CONTEXTE[k](e, valeurs)
    if (ctx.registre === 'table') {
      if (e.registreGele) return valeurs(e.registreGele, { ...ctx, registre: 'champ' })
      if (k !== 'importe') return [{ non: 'registre d’acquisition non gelé' }]
    }
    switch (k) {
      case 'negation': {
        const b = booleenDe(e.de, ctx)
        return b === null ? [{ non: 'booléen indécidable' }] : [{ booleen: !b }]
      }
      case 'garde': return gardePossible(e, ctx) ? valeurs(e.de, ctx) : []
      case 'chaine': return chaineDe(e.de, ctx)
      case 'sansProvenanceTemporaire': return valeurs(e.de, ctx).map(sansProvenanceTemporaireDe)
      case 'temporaire': return valeurs(e.prefixe, ctx).map((v) => {
        if (v.sousTmpdir === 'prefixe' && e.chaine) return { ...v, sousTmpdir: 'dossier' }
        if ('sousTmpdir' in v) return sansProvenanceTemporaireDe(v)
        if ('espace' in v) return { ...v, cheminExterne: posix.dirname(v.cheminExterne || '.') }
        const prefixe = 'texte' in v ? ancrer(v.texte) : v
        return 'chemin' in prefixe ? couverture(`corpus:${prefixe.chemin || '.'}`, 'suffixe aléatoire mkdtempSync') : prefixe
      })
      case 'fragment': return valeurs(e.de, ctx).map((base) => ({ fragment: 'texte' in base ? ancrer(base.texte) : base }))
      case 'collection': return valeurs(e.element, ctx)
      case 'reste': return ctx.env?.args?.slice(e.index).flat() ?? [{ non: 'arguments restants inconnus' }]
      case 'repertoire': return valeurs(repertoireDe(e, ctx), ctx)
      case 'aplatir': return uniques(aplatirDe(e, ctx).flatMap((de) => valeurs(de, ctx)))
      case 'portee': {
        const courant = porteesDAppel.findLast((p) => p.libre || p.nom === e.nom)
        if (courant?.libre) return [{ relais: `portée ${e.nom}` }]
        const repli = () => valeurs(e.repli, ctx)
        return courant ? courant.valeurs.flatMap((v) => {
          if ('absent' in v || ('non' in v && [VALEUR_NULLE, VALEUR_INDEFINIE].includes(v.non)) || ('texte' in v && !v.texte) ||
            ('booleen' in v && !v.booleen) || ('scalaire' in v && Number(v.scalaire) === 0)) return repli()
          return [v]
        }) : repli()
      }
      case 'poignee': return [{ poignee: argumentDe(e.de, ctx), options: ctx.env?.args?.slice(1) ?? [], origine: e.origine }]
      case 'racineGit': return valeurs(e.de, ctx).map((v) => couverture(e.origine, `racine contenant le dépôt : ${texteDeCle(cleDe(v))}`))
      case 'imageGit': {
        const args = ctx.env?.args
        const depots = args?.[e.porte.depot] ?? [{ non: 'dépôt inconnu' }]
        const image = args?.[1] ?? [{ non: 'image inconnue' }]
        const chemins = e.porte.chemins === 'reste' ? args?.slice(e.porte.depuis).flat() ?? [] : args?.[e.porte.depuis] ?? []
        return basesDuDepot(depots, e.origine).flatMap((b) => {
          if (!('chemin' in b)) return [b]
          if (image.some((x) => !('texte' in x))) return [couverture(e.origine, 'image indéterminée')]
          const cs = chemins.length ? chemins : [{ texte: '' }]
          return cs.map((c) => 'texte' in c && 'chemin' in ancrer(c.texte) && !/[*?[:]/.test(c.texte) ? { chemin: prefixeDeMotif(c.texte), sous: `image Git : ${image.map((v) => texteDeCle(cleDe(v))).join(',')}` } : couverture(e.origine, `pathspec indéterminé : ${texteDeCle(cleDe(c))}`))
        })
      }
      case 'liste': case 'union': return uniques(e.v.flatMap((x) => valeurs(x, ctx)))
      case 'projection': return uniques(e.v.flatMap((x) => valeurs(x, ctx)))
      case 'etale': return valeurs(e.de, ctx)
      case 'elementItere': return uniques(elementsDe(e.de, ctx).flatMap((x) => valeurs(x, ctx)))
      case 'projectionRappel': {
        const rappels = valeurs(e.cible, ctx)
        const rendu = elementsDe(e.de, ctx).flatMap((x) => rappels.flatMap((c) => 'native' in c && c.native === 'String' ? chaineDe(x, ctx)
          : 'fn' in c ? retour(c.fn, [argumentDElement(x, ctx)])
            : 'lambda' in c ? rendusDeLambda(c, e.texte, [argumentDElement(x, ctx)]) : [{ non: `rappel ${e.texte} non résolu` }]))
        return uniques([...rendu, ...collectionsOpaquesDe(e.de, ctx).flatMap((x) => valeurs(x, ctx))])
      }
      case 'valeursObjetAcquisition': return ctx.registre === 'champ'
        ? valeurs(e.de, ctx).flatMap((v) => 'objet' in v && !v.etales?.length
          ? Object.values(v.objet).flatMap((de) => valeurs(de, v.ctx)) : [{ non: e.raison }])
        : [{ non: e.raison }]
      case 'importe': return importe(ctx.f, e.spec, e.nom, ctx.registre)
      case 'fn': return [{ fn: { f: ctx.f, id: e.id } }]
      case 'lambda': {
        const lexique = lecture(ctx.f)?.lambdas
        const definition = lexique && Object.hasOwn(lexique, e.id) ? lexique[e.id] : null
        return definition ? [{ lambda: definition, ctx }] : [{ non: `fonction anonyme ${e.id} absente` }]
      }
      case 'objet': return [{ objet: e.v, ctx, preuveDirecte: e.objetDirect === true && !e.etales?.length, ...(e.etales ? { etales: e.etales, debutDesEtales: e.debutDesEtales } : {}), ...(e.ferme ? { ferme: true } : {}), ...(e.partiel ? { partiel: true } : {}) }]
      case 'paramLambda': {
        let env = ctx.env
        while (env && env.fn !== e.fn) env = env.parent
        if (!env?.args) return [{ non: `paramètre ${e.nom}` }]
        const arg = env.args[e.index]
        const decl = env.params?.[e.index]
        if (decl?.reste) return env.args.slice(e.index).flat()
        return (arg ?? (decl?.defaut ? valeurs(decl.defaut, { ...ctx, env }) : [{ non: `paramètre ${e.nom}` }])).map((v) => e.mute && 'objet' in v ? { ...v, preuveDirecte: false } : v)
      }
      case 'param': {
        let env = ctx.env
        while (env && env.fn !== e.fn) env = env.parent
        if (!env) return [{ non: `paramètre ${e.nom}` }]
        if (env !== ctx.env) return valeurs(e, { ...ctx, env })
        if (!ctx.env.args) return [{ relais: `${ctx.f}#${e.fn}` }]
        const fonctions = lecture(ctx.f)?.fonctions
        const decl = fonctions && Object.hasOwn(fonctions, e.fn) ? fonctions[e.fn]?.params[e.index] : null
        if (decl?.reste) return ctx.env.args.slice(e.index).flat()
        const defaut = () => decl?.defaut ? valeurs(decl.defaut, ctx) : [{ absent: true }]
        const arg = ctx.env.args[e.index]
        return uniques((arg ? arg.flatMap((v) => estIndefini(v) && decl?.defaut ? defaut() : [v]) : defaut()).map((v) => e.mute && 'objet' in v ? { ...v, preuveDirecte: false } : v))
      }
      case 'indice': {
        const selectionner = paresseuse((de, contexte) => formeLiee(de, contexte) ? selectionner(formeLiee(de, contexte).e, formeLiee(de, contexte).ctx)
          : de.k === 'appel' ? valeurs(de.cible, contexte).flatMap((c) => 'fn' in c ? retour(c.fn, de.args.map((a) => argumentDe(a, contexte)), selectionner) : [{ non: `déstructuration de tableau ${e.texte}` }])
          : de.k === 'liste' ? (de.v[e.nom] && !(de.v[e.nom].k === 'non' && de.v[e.nom].raison === 'forme OmittedExpression') ? valeurs(de.v[e.nom], contexte) : e.defaut ? valeurs(e.defaut, contexte) : [{ absent: true }])
          : de.k === 'lie' ? selectionner(de.de, de.ctx)
          : de.k === 'union' ? uniques(de.v.flatMap((x) => selectionner(x, contexte)))
          : de.k === 'garde' ? (gardePossible(de, contexte) ? selectionner(de.de, contexte) : [])
          : de.k === 'elementItere' ? uniques(elementsDe(de.de, contexte).flatMap((x) => selectionner(x, contexte)))
          : [{ non: `déstructuration de tableau ${e.texte}` }])
        return selectionner(e.de, ctx)
      }
      case 'champ': return valeurs(e.de, ctx).flatMap((o) => valeursDuChamp(o, e, ctx))
      case 'appel': {
        const args = e.args.map((a) => argumentDe(a, ctx))
        return valeurs(e.cible, ctx).flatMap((c) => 'fn' in c && `${c.fn.f}#${c.fn.id}` === DOSSIER_GIT
          ? (e.args[0] ? valeurs({ k: 'join', v: [e.args[0], { k: 'lit', v: '.git' }] }, ctx) : [{ non: 'argument absent' }])
          : 'fn' in c ? retour(c.fn, args) : 'lambda' in c ? rendusDeLambda(c, e.texte, args)
          : 'relais' in c ? [c] : [{ non: `appel ${e.texte}` }])
      }
      case 'dir': return valeurs(e.v, ctx).map((v) => 'espace' in v ? parentExterne(v) : 'chemin' in v
        ? borne(posix.dirname(v.chemin || '.')) : 'texte' in v ? { texte: posix.dirname(v.texte) } : sansProvenanceTemporaireDe(v))
      case 'join': case 'resolve': case 'concat': {
        const lier = e.k === 'concat' ? concatener : (a, s) => joindre(a, s, e.k === 'resolve')
        let acc = [{ texte: '' }]
        for (const [index, partie] of e.v.entries()) {
          const suite = valeurs(partie, ctx)
          const absente = suite.find((x) => 'absent' in x)
          const presente = suite.some((x) => !('absent' in x))
          const vus = new Map()
          const baseTemporaire = e.jointureNative && index === 0 && suite.every((x) => x.sousTmpdir === 'base')
          for (const a of acc) {
            if ('couvertureCorpusEntier' in a || suite.some((x) => 'couvertureCorpusEntier' in x)) {
              for (const x of suite) {
                if (baseTemporaire) vus.set(cleDe(x), x)
                else if (e.jointureNative && index === 1 && a.sousTmpdir === 'base' && estSegmentTemporaire(x.texte)) {
                  const v = { ...a, sousTmpdir: 'prefixe' }
                  vus.set(cleDe(v), v)
                } else for (const origine of [a, x]) {
                  if (!['couvertureCorpusEntier', 'non', 'relais', 'absent'].some((k) => k in origine)) continue
                  const v = sansProvenanceTemporaireDe(origine)
                  vus.set(cleDe(v), v)
                }
              }
              continue
            }
            if (['relais', 'non', 'absent'].some((k) => k in a)) {
              if (presente) vus.set(cleDe(a), a)
              if (absente) vus.set(cleDe(absente), absente)
              continue
            }
            for (const x of suite) {
              const v = lier(a, x)
              vus.set(cleDe(v), v)
            }
          }
          acc = [...vus.values()]
        }
        return acc
      }
      default: return [{ non: `expression ${e.k}` }]
    }
  }

  const contexteDeLambda = ({ lambda, ctx }, args) => ({ f: ctx.f, env: { fn: lambda.id, args, params: lambda.params, parent: ctx.env } })
  /** Les valeurs rendues par une fonction ANONYME (`lambda`), évaluées dans le contexte qui l'a définie : ses
   *  variables capturées s'y lient ; ses propres paramètres se lient à `args`. */
  const rendusDeLambda = (c, texte, args, transformer = valeurs) => sousPile(`retour ${c.ctx.f}#${c.lambda.id}`, args, c.ctx.env?.fn ?? c.lambda.id, () => c.lambda.retours.length
    ? uniques(c.lambda.retours.flatMap((x) => transformer(x, contexteDeLambda(c, args)))) : [{ non: `appel ${texte} sans retour` }])
  const lecturesDeLambda = (c, args) => sousPile(`lambda ${c.ctx.f}#${c.lambda.id}`, args, c.lambda.id, () => uniques(c.lambda.sites.flatMap((site) => lecturesDuSite(c.ctx.f, site, contexteDeLambda(c, args).env))))

  const coupeNommee = (non) => [{ non }]

  /** Borne la pile d'appels de la fonction `fonction` (`<nature> <module>#<nom>`) aux arguments `args`. Un appel
   *  déjà en cours AUX MÊMES arguments, une `REENTREES`+1-ième ré-entrée à d'autres arguments et la profondeur
   *  rendent un `non` nommé. Chacun dépend de la pile qui l'a vu (`dependre`). Un cycle se nomme par ses fonctions, triées : il porte le même nom quel
   *  que soit l'appel par lequel on y entre. */
  const sousPile = (fonction, args, nom, faire, surCoupe = coupeNommee) => {
    let cle = ferme ? undefined : composerCle(fonction, '(', cleDesArgs(args), ')')
    const portee = porteesDAppel.at(-1)
    const enCoursAuxMemes = pile.findIndex((p) => {
      if (p.portee !== portee) return false
      if (!ferme) return p.cle === cle
      if (p.fonction !== fonction) return false
      cle ??= composerCle(fonction, '(', cleDesArgs(args), ')')
      p.cle ??= composerCle(p.fonction, '(', cleDesArgs(p.args), ')')
      return p.cle === cle
    })
    const cycle = (depuis) => {
      dependre(depuis)
      return surCoupe(`cycle d'appels ${[...new Set(pile.slice(depuis).map((p) => p.nom))].sort().join(', ')}`)
    }
    if (enCoursAuxMemes >= 0) return cycle(enCoursAuxMemes)
    if (pile.filter((p) => p.fonction === fonction).length > REENTREES) return cycle(pile.findIndex((p) => p.fonction === fonction))
    if (pile.length >= PROFONDEUR_D_APPELS) {
      dependre(0)
      return surCoupe(`profondeur d'appels > ${PROFONDEUR_D_APPELS} (${nom})`)
    }
    pile.push(ferme ? { fonction, cle, nom, args, portee } : { fonction, cle, nom, portee })
    try { return faire() } finally { pile.pop() }
  }

  const retoursRacines = new Map()
  const retoursSousCadre = new WeakMap()
  const retour = (fn, args, transformer = valeurs) => sousPile(`retour ${fn.f}#${fn.id}`, args, fn.id, () => {
    if (!ferme || porteesDAppel.length) return calculerRetour(fn, args, transformer)
    const parent = pile.at(-2)
    let magasin = retoursRacines
    if (parent) {
      if (!retoursSousCadre.has(parent)) retoursSousCadre.set(parent, new Map())
      magasin = retoursSousCadre.get(parent)
    }
    const fonction = `${fn.f}#${fn.id}`
    if (!magasin.has(fonction)) magasin.set(fonction, new WeakMap())
    const transformeurs = magasin.get(fonction)
    if (!transformeurs.has(transformer)) transformeurs.set(transformer, new Map())
    const memo = transformeurs.get(transformer)
    const cle = cleDesArgs(args)
    const dejaRetour = memo.get(cle)
    if (dejaRetour) {
      fusionner(dejaRetour.requetes)
      return dejaRetour.rendu
    }
    const { resultat: { resultat: rendu, stable }, requetes } = tracer(() => memoisable(() => calculerRetour(fn, args, transformer)))
    if (stable) memo.set(cle, { rendu, requetes })
    return rendu
  })
  const calculerRetour = (fn, args, transformer) => {
    stade('retour', fn.f)
    const fonctions = lecture(fn.f)?.fonctions
    const decl = fonctions && Object.hasOwn(fonctions, fn.id) ? fonctions[fn.id] : null
    if (!decl) return [{ non: `fonction ${fn.id} illisible` }]
    if (decl.contrat?.retour) return transformer(decl.contrat.retour, { f: fn.f, env: { fn: fn.id, args } })
    if (decl.contrat?.namespace) {
      const rendu = { k: 'espace', racine: `${fn.f}#${fn.id}:${decl.contrat.namespace}`, chemin: '' }
      return decl.contrat.champ ? transformer({ k: 'objet', v: { [decl.contrat.champ]: rendu } }, { f: fn.f, env: null }) : transformer(rendu, { f: fn.f, env: null })
    }
    if (!decl.retours.length) return [{ non: `${fn.id} sans retour` }]
    return decl.retours.flatMap((r) => transformer(r, { f: fn.f, env: { fn: fn.id, args } }))
  }

  /** Les racines lues par la fonction `fn`, paramètres liés à `args` ; `args` null : marqueurs `relais`. */
  const lecturesDe = (fn, args) => {
    const portee = porteesDAppel.at(-1)
    const memo = !portee ? (args ? lies : libres) : portee.libre ? libresDePortee : null
    const cle = memo && composerCle(`${fn.f}#${fn.id}`, cleDesArgs(args))
    const deja = memo?.get(cle)
    if (deja) {
      fusionner(deja.requetes)
      return deja.rendu
    }
    const { resultat: { resultat: rendu, stable }, requetes } = tracer(() => memoisable(() => sousPile(`lectures ${fn.f}#${fn.id}`, args, fn.id, () => {
      const lu = lecture(fn.f)
      if (!lu) return [{ non: `module ${fn.f} illisible` }]
      const contrat = Object.hasOwn(lu.fonctions, fn.id) ? lu.fonctions[fn.id]?.contrat : null
      if (contrat?.lectures === 'corpus') return [couverture(`${fn.f}#${fn.id}`, 'résumé de lecture déclaré à la source')]
      const sites = lu.sites.filter((s) => s.dans === fn.id).flatMap((s) => lecturesDuSite(fn.f, s, { fn: fn.id, args }))
      return uniques(contrat?.portee ? [...sites, ...lecturesSousPortee(fn, args, contrat.portee)] : sites)
    }, (raison) => args && !portee && atteintLecture(fn, 'fichier')
      ? [couverture(`${fn.f}#${fn.id}`, raison)] : coupeNommee(raison))))
    if (stable && memo) memo.set(cle, { rendu, requetes })
    return rendu
  }

  // #2001
  const atteintLecture = (fn, mode = 'lecture') => {
    const modeRappel = mode === 'opaque' || mode === 'parametre'
    const prefixe = mode === 'lecture' ? '' : `${mode}:`
    const cle = prefixe + `${fn.f}#${fn.id}`
    const deja = atteintes.get(cle)
    if (deja) {
      fusionner(deja.requetes)
      return deja.oui
    }
    const { resultat: graphe, requetes } = tracer(() => {
      const sommets = new Map()
      const aLire = []
      const sommetDe = (cible) => {
        const identite = prefixe + `${cible.f}#${cible.id}`
        if (!sommets.has(identite)) {
          sommets.set(identite, { fn: cible, parents: new Set(), oui: false })
          aLire.push(identite)
        }
        return identite
      }
      sommetDe(fn)
      for (let i = 0; i < aLire.length; i++) {
        const identite = aLire[i]
        const sommet = sommets.get(identite)
        if (!peutLire(sommet.fn.f)) continue
        const lu = lecture(sommet.fn.f)
        if (!lu || !Object.hasOwn(lu.fonctions, sommet.fn.id) || !lu.fonctions[sommet.fn.id]) {
          sommet.oui = mode !== 'fichier'
          continue
        }
        const declaration = lu.fonctions[sommet.fn.id]
        const contrat = declaration.contrat
        const terminal = mode === 'opaque' ? declaration.rappelOpaque && !contrat?.portee
          : mode === 'lecture' && (contrat?.lectures === 'corpus' || contrat?.portee)
        if (terminal) {
          sommet.oui = true
          continue
        }
        for (const site of lu.sites.filter((s) => s.dans === sommet.fn.id)) {
          if (mode === 'parametre' && site.cible?.k === 'param') { sommet.oui = true; continue }
          if (modeRappel && !site.transmetRappel) continue
          if (site.lecture) {
            if (mode !== 'fichier' || site.lecture === 'fichier' || site.lecture === 'dossierPropre') sommet.oui = true
            continue
          }
          if (site.cible.k === 'importe' && MODULES_DE_TEST.has(site.cible.spec)) continue
          const cibles = valeurs(site.cible, { f: sommet.fn.f, env: null })
          if ((mode === 'lecture' || mode === 'opaque') && site.cible.k !== 'param' && (!cibles.length || cibles.some((c) => !('fn' in c))))
            sommet.oui = true
          for (const cible of cibles.filter((c) => 'fn' in c)) sommets.get(sommetDe(cible.fn)).parents.add(identite)
        }
      }
      const positives = [...sommets].filter(([, sommet]) => sommet.oui).map(([identite]) => identite)
      for (let i = 0; i < positives.length; i++) {
        for (const parent of sommets.get(positives[i]).parents) {
          const sommet = sommets.get(parent)
          if (sommet.oui) continue
          sommet.oui = true
          positives.push(parent)
        }
      }
      return sommets
    })
    for (const [identite, sommet] of graphe) atteintes.set(identite, { oui: sommet.oui, requetes })
    return atteintes.get(cle).oui
  }

  /** La fonction est-elle un RELAIS : un de ses paramètres alimente-t-il une lecture ? Une fonction déjà en
   *  cours d'évaluation est supposée relais : ses lectures liées s'évaluent, et une boucle s'y nomme (`sousPile`).
   *  Une lecture COUPÉE (`COUPE`) ne tranche pas : supposée relais, la coupe se nomme au site qui l'appelle. Toute
   *  coupe répute relais : un « non » n'est jamais l'effet de la pile qui l'a vu, et la réponse se mémoïse. */
  const estRelais = (fn) => {
    const cle = `${fn.f}#${fn.id}`
    const fonctions = lecture(fn.f)?.fonctions
    if (fonctions && Object.hasOwn(fonctions, fn.id) && (fonctions[fn.id]?.contrat?.lectures === 'corpus' || fonctions[fn.id]?.contrat?.portee)) return true
    if (!atteintLecture(fn)) return false
    const deja = relais.get(cle)
    if (deja) {
      fusionner(deja.requetes)
      return deja.oui
    }
    if (enCours.has(cle)) return true
    enCours.add(cle)
    porteesDAppel.push({ libre: true })
    try {
      const { resultat: oui, requetes } = tracer(() => lecturesDe(fn, null).some((v) => 'relais' in v || ('non' in v && COUPE.test(v.non))))
      relais.set(cle, { oui, requetes })
      return oui
    } finally {
      porteesDAppel.pop()
      enCours.delete(cle)
    }
  }

  const declarationDe = (fn) => {
    const fonctions = lecture(fn.f)?.fonctions
    return fonctions && Object.hasOwn(fonctions, fn.id) ? fonctions[fn.id] : null
  }

  const rappelNommeOpaque = (fn) => atteintLecture(fn, 'opaque')

  const appelOpaque = (f, site, env) => {
    if (site.lecture) return false
    const cibles = valeurs(site.cible, { f, env })
    return !cibles.length || cibles.some((c) => 'fn' in c ? rappelNommeOpaque(c.fn) : !('lambda' in c || 'native' in c))
  }

  const lecturesDuRappel = (callbacks, opaque) => {
    if (!callbacks.length) return [opaque]
    return callbacks.flatMap((c) => {
      if ('relais' in c) return [c]
      if ('fn' in c) {
        const sites = lecturesDe(c.fn, [])
        return rappelNommeOpaque(c.fn) ? [...sites, opaque] : sites
      }
      if (!('lambda' in c)) return [opaque]
      const env = contexteDeLambda(c, []).env
      const f = c.ctx.f
      return sousPile(`rappel ${f}#${c.lambda.id}`, [], c.lambda.id, () =>
        (c.lambda.sitesDePortee ?? c.lambda.sites).flatMap((site) => {
          if (site.rappel) return lecturesDuRappel(valeurs(site.rappel, { f, env }), opaque)
          const sites = lecturesDuSite(f, site, env)
          return appelOpaque(f, site, env) ? [...sites, opaque] : sites
        }))
    })
  }

  /** Les lectures du rappel portent la valeur dynamique fournie par le poseur. */
  const lecturesSousPortee = (fn, args, { nom, valeur, rappel }) => {
    const origine = `${fn.f}#${fn.id}`
    if (!args) return [{ relais: origine }]
    const opaque = couverture(origine, 'rappel de portée indéterminé')
    const callbacks = args[rappel] ?? []
    porteesDAppel.push({ nom, valeurs: args[valeur] ?? [{ absent: true }], opaque })
    try {
      const lues = lecturesDuRappel(callbacks, opaque)
      return uniques(lues.map((v) => 'non' in v && COUPE.test(v.non) ? couverture(origine, v.non) : v))
    } finally {
      porteesDAppel.pop()
    }
  }

  const defautPossible = (arg) => !arg || arg.some((v) => 'absent' in v || 'relais' in v ||
    ('non' in v && v.non !== VALEUR_NULLE))

  /** Les racines d'un site : la lecture elle-même, ou celles du relais appelé avec ses arguments. */
  function lecturesDuSite(f, site, env) {
    const fonctions = env && lecture(f)?.fonctions
    if (fonctions && Object.hasOwn(fonctions, env.fn) && fonctions[env.fn]?.contrat?.lectures === 'corpus') return [couverture(`${f}#${env.fn}`, 'résumé de lecture déclaré à la source')]
    const ctx = { f, env }
    if (site.defaut !== undefined && !defautPossible(env?.args?.[site.defaut])) return []
    if (site.captures?.some(({ cible, index }) => {
      const cibles = valeurs(cible, ctx)
      return cibles.length && cibles.every((c) => 'fn' in c && declarationDe(c.fn)?.contrat?.portee?.rappel === index)
    })) return []
    const arg = (i) => site.args[i] ? valeurs(site.args[i], ctx) : [{ chemin: '' }]
    if (site.lecture) {
      if (site.lecture === 'dossierPropre') return arg(0).map((v) => {
        if (v.sousTmpdir === 'dossier') return { hors: true }
        const racine = racineFinale(v)
        return 'chemin' in racine || 'relais' in racine ? racine
          : couverture(`${f}#${env?.fn ?? site.appel}`, racine.non ?? 'dossier propre indéterminé')
      })
      // L’identité suit le chemin lexical initial. Une valeur physique opaque reste couverte si une lecture la consomme.
      if (site.lecture === 'identite' || site.lecture === 'fichier') return arg(0).flatMap((v) => {
        if ('relais' in v || (site.lecture === 'fichier' && 'couvertureCorpusEntier' in v)) return [v]
        const chemin = 'texte' in v ? ancrer(v.texte) : v
        if ('chemin' in chemin && chemin.chemin) return [{ identite: chemin.chemin }]
        return site.lecture === 'fichier' ? [couverture(`${f}#${env?.fn ?? site.appel}`, chemin.non ?? 'fichier indéterminé')] : []
      })
      const porte = PORTES_GIT[site.lecture]
      if (porte) {
        const chemins = porte.chemins === 'reste'
          ? (site.args.length > porte.depuis ? site.args.slice(porte.depuis).flatMap((a) => valeurs(a, ctx)) : [{ texte: '' }])
          : (site.args[porte.depuis] ? valeurs(site.args[porte.depuis], ctx) : [{ non: 'chemins absents' }])
        const depots = basesDuDepot(arg(porte.depot), `${f}#${site.lecture}`)
        return finir(depots.flatMap((d) => 'chemin' in d ? chemins.map((c) => 'texte' in c && !('chemin' in ancrer(c.texte)) ? couverture(`${f}#${site.lecture}`, 'pathspec hors borne') : joindre(d, c)) : [d]))
      }
      if (!site.args[0]) return [{ non: 'argument absent' }]
      if (!GLOBS.has(site.lecture)) return finir(arg(0))
      const cwd = site.args[1]
        ? valeurs({ k: 'champ', de: site.args[1], nom: 'cwd', texte: 'cwd' }, ctx).map((v) => 'absent' in v ? { chemin: '' } : v)
        : [{ chemin: '' }]
      return finir(cwd.flatMap((c) => arg(0).map((m) => 'texte' in m ? joindre(c, { texte: prefixeDeMotif(m.texte) }) : m)))
    }
    const cibles = valeurs(site.cible, ctx)
    const portee = porteesDAppel.findLast((p) => !p.libre)
    const appelDeParametre = site.cible.k === 'param'
    const opaques = portee && appelDeParametre && (!cibles.length || cibles.some((c) => 'non' in c && !estNul(c)))
      ? [portee.opaque] : []
    if (appelDeParametre && !cibles.some((c) => 'lambda' in c || (portee && 'fn' in c))) return opaques
    const relaisNomme = (fn) => estRelais(fn) || (portee && atteintLecture(fn, 'parametre'))
    const lecteur = (c) => 'lambda' in c
      ? c.lambda.sites.some((s) => s.lecture || valeurs(s.cible, c.ctx).some((v) => 'fn' in v && atteintLecture(v.fn)))
      : portee && 'fn' in c && atteintLecture(c.fn)
    // Sans relais appelé, seul un rappel lecteur ouvre l'appel : ses autres arguments ne s'évaluent pas. MyEdO/game#5686
    if (!cibles.some((c) => 'lambda' in c || 'relais' in c || ('fn' in c && relaisNomme(c.fn))) &&
      !site.args.some((a) => (['lambda', 'param', 'paramLambda'].includes(a.k) || (portee && ['fn', 'importe'].includes(a.k))) && argumentDe(a, ctx).some(lecteur))) return opaques
    const args = site.args.map((a) => argumentDe(a, ctx))
    const callbackLecteur = args.flat().some(lecteur)
    const lectures = cibles.flatMap((c) => 'fn' in c ? (relaisNomme(c.fn) || callbackLecteur ? finir(lecturesDe(c.fn, args)) : [])
      : 'lambda' in c ? finir(lecturesDeLambda(c, args)) : 'relais' in c ? [c] : [])
    return opaques.length ? [...opaques, ...lectures] : lectures
  }

  const finir = (vals) => uniques(vals).filter((v) => !('absent' in v))
    .map(racineFinale)

  const evaluerSite = (f, site) => {
    const vals = finir(lecturesDuSite(f, site, site.dans ? { fn: site.dans, args: null } : null))
    if (!vals.length) return null
    return { ligne: site.ligne, appel: site.appel, relais: vals.some((v) => 'relais' in v), valeurs: vals.filter((v) => !('relais' in v)) }
  }

  /** Les entrées du registre se lisent dans l'image, dans l'ordre de sélection d'un générateur. */
  const registres = new Map()
  const registreDe = (fn, expression) => {
    const cle = `${fn.f}#${fn.id}`
    if (!registres.has(cle)) registres.set(cle, tracer(() => valeurs(expression, { f: fn.f, env: null, registre: 'table' })
      .map((entree) => {
        if (!('objet' in entree) || entree.etales?.length || !Object.hasOwn(entree.objet, 'script') || !Object.hasOwn(entree.objet, 'targets')) return null
        const script = valeurs(entree.objet.script, entree.ctx)
        const motifs = valeurs(entree.objet.targets, entree.ctx).filter((v) => !('absent' in v))
        return script.length === 1 && 'texte' in script[0] && motifs.every((m) => 'texte' in m)
          ? { script: script[0].texte, motifs: motifs.map((m) => m.texte) } : null
      })))
    const { resultat, requetes } = registres.get(cle)
    fusionner(requetes)
    return resultat
  }
  const scriptDe = (cible, registre) => {
    for (const entree of registre) {
      if (!entree) return null
      if (entree.motifs.some((motif) => correspondGlob(cible, motif))) return entree.script
    }
    return null
  }

  return {
    ...(ferme ? { siteDe: (f, index) => evaluerSite(f, lecture(f).sites[index]) } : {}),
    /** Les sites de lecture d'un module et leurs racines ; un site RELAIS (racine liée à un paramètre de
     *  sa fonction) rend `relais: true`, ses racines se lisent chez ses appelants. */
    sitesDe(f) {
      const lu = lecture(f)
      if (!lu) return []
      const rendus = []
      for (const site of lu.sites) {
        const rendu = evaluerSite(f, site)
        if (rendu) rendus.push(rendu)
      }
      return rendus
    },
    /** Les acquisitions prouvées au site qui choisit une cible, avant le chargeur commun. */
    acquisitionsDe(f) {
      const lu = lecture(f)
      if (!lu) return []
      const rendus = []
      for (const site of lu.sites) {
        if (site.cible?.k !== 'importe' || !APPEL_D_ACQUISITION.test(site.cible.nom)) continue
        const ctx = { f, env: site.dans ? { fn: site.dans, args: null } : null }
        for (const val of valeurs(site.cible, ctx)) {
          if (!('fn' in val)) continue
          const { fn } = val
          const fonctions = lecture(fn.f)?.fonctions
          const acquisition = fonctions && Object.hasOwn(fonctions, fn.id) && fonctions[fn.id].contrat?.acquisition
          if (!acquisition || !site.args[acquisition.argument]) continue
          const cibles = valeurs(site.args[acquisition.argument], ctx).filter((v) => !('absent' in v))
          if (!cibles.length || cibles.some((v) => !('texte' in v))) continue
          const registre = registreDe(fn, acquisition.registre)
          for (const { texte } of cibles) {
            const script = scriptDe(texte, registre)
            if (script) rendus.push({ script, ligne: site.ligne })
          }
        }
      }
      return rendus
    },
    /** Les noms exportés de `f` qui désignent un relais. */
    relaisExportes(f) {
      const lu = lecture(f)
      if (!lu) return []
      return Object.entries(lu.exports).filter(([, e]) => (e.k === 'fn' || e.k === 'importe') &&
        valeurs(e, { f, env: null }).some((v) => 'fn' in v && estRelais(v.fn))).map(([nom]) => nom)
    },
    valeurs,
    /** `faire()` et les requêtes qu'il a posées (`requeteDe`). */
    tracer,
  }
}

/**
 * La valeur d'une racine (`Expr`) sans module ni import : chemins POSIX relatifs au dépôt, lieu HORS du
 * dépôt (`{ hors: true }`), ou `{ non: raison }`. Une chaîne nue est relative à la racine du dépôt.
 * @param {Expr} e
 * @param {{ lambdas?: Lecture['lambdas'] }} [options]
 * @returns {Valeur[]}
 */
export function evaluer(e, { lambdas } = {}) {
  const lu = lambdas ? { lambdas, fonctions: {}, exports: {}, sites: [], etoiles: [] } : null
  return evaluateurDuDepot({ lecture: () => lu, cible: () => null }).valeurs(e, { f: '', env: null })
    .filter((v) => !('absent' in v)).map(racineFinale)
}
