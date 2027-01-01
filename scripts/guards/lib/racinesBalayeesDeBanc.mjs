// Le dépôt en mémoire et l'évaluateur que les bancs de `racinesBalayees` partagent.
import assert from 'node:assert/strict'
import { posix } from 'node:path'
import { writeFileSync, rmSync } from 'node:fs'
import { instanceDeDepot } from './depotGabarit.mjs'
import { balayagesNonResolus, perimetreDuDepot } from '../../test/perimetre.mjs'
import { analyserTexte } from './dialecte.mjs'
import { certifierLecture, encoderLecture } from './racines/encodage.mjs'
import { clesDeLEvaluateur, evaluateurDuDepot } from './racinesBalayees.mjs'
import { evaluerLotDuDepot } from './racines/lot.mjs'
import { lectureDeModule } from './racines/expressions.mjs'

export const tableauCreux = () => Object.assign(Array(2), { 1: 1 })

/** Le lot `entree`, ses IR (`encoderLecture`) certifiées, évalué par le noyau fermé ; `stade` observe son budget. */
export const evaluerLot = (entree, stade) =>
  evaluerLotDuDepot({ ...entree, lectures: entree.lectures.map(([f, pool]) => [f, certifierLecture(f, pool)]) }, stade)

export const lire = (rel, text) => lectureDeModule(rel, analyserTexte({ rel, text }).sourceFile)

/** Un module lecteur : `readdirSync`, `existsSync`, `join` et `dirname` importés. */
export const ENTETE = "import { readdirSync, existsSync } from 'node:fs'\nimport { join, dirname } from 'node:path'\n"

/** Le dépôt en mémoire `modules` : chaque lecture analysée une fois, les spécificateurs relatifs résolus par chemin. */
export const depotDe = (modules) => {
  const lectures = new Map()
  return {
    lecture: (f) => Object.hasOwn(modules, f) ? (lectures.get(f) ?? lectures.set(f, lire(f, modules[f])).get(f)) : null,
    cible: (f, spec) => {
      const g = posix.join(posix.dirname(f), spec)
      return spec.startsWith('.') && Object.hasOwn(modules, g) ? g : null
    },
  }
}

/** L'évaluateur ouvert (`evaluer`) du dépôt en mémoire `modules`. */
export const evaluateurDe = (modules) => evaluateurDuDepot(depotDe(modules))

/** L'évaluateur ouvert dont tout module se lit `lecture`, sans aucun spécificateur résolu. */
export const evaluateurDeLecture = (lecture = null) => evaluateurDuDepot({ lecture: () => lecture, cible: () => null })

/** Les clés de l'évaluateur du régime `ferme` (`evaluerLotDuDepot`), sinon de l'évaluateur ouvert (`evaluateurDuDepot`),
 *  telles que l'évaluateur les construit (`clesDeLEvaluateur`) ; l'ouvert ajoute `cle(x, mode, memo)`, la clé de `x` au
 *  mode `mode`. */
export const clesDuDepot = (ferme = false) => {
  const cles = clesDeLEvaluateur(ferme)
  return ferme ? cles : { ...cles, cle: (x, mode, memo = null) => cles.cleCanonique(({ referenceDe }) => referenceDe(x), x, memo, mode) }
}

/** Les `questions` sur les `modules` (chemin → texte) lus par `depot`, par les deux régimes de production, égaux résultats
 *  et requêtes : le noyau fermé d'un lot (`evaluerLotDuDepot`, `deriverPerimetre`) et l'évaluateur ouvert (`evaluer`) qui
 *  les pose dans l'ordre. Rend le lot. */
export const parLesDeuxRegimes = (modules, questions, depot = depotDe(modules)) => {
  const resolutions = Object.entries(modules).flatMap(([g, texte]) => [...texte.matchAll(/from '([^']+)'/g)].map(([, spec]) => [g, spec, depot.cible(g, spec)]))
  const lot = evaluerLot({ lectures: Object.keys(modules).map((g) => [g, encoderLecture(depot.lecture(g))]), resolutions,
    lecteurs: Object.keys(modules), questions })
  const ev = evaluateurDuDepot({ ...depot, peutLire: (g) => Object.hasOwn(modules, g) })
  const trie = ({ resultat, requetes }) => ({ resultat, requetes: [...requetes].sort() })
  assert.deepEqual(questions.map(({ nature, f }) => trie(ev.tracer(() => ev[nature](f)))), lot.map(trie))
  return lot
}

/** Les sites de `f` par les deux régimes de production (`parLesDeuxRegimes`) : `[appel, valeurs]` par site non relais. */
export const sitesDesDeuxRegimes = (modules, f) =>
  parLesDeuxRegimes(modules, [{ nature: 'sitesDe', f }])[0].resultat.filter((s) => !s.relais).map((s) => [s.appel, s.valeurs])

/** Les racines de chaque site NON relais de `f`. */
export const racinesDe = (modules, f) => evaluateurDe(modules).sitesDe(f).filter((s) => !s.relais).map((s) => s.valeurs)

/** L'ORACLE d'une clé mémoïsée : le texte de la clé de `x` par une instance NEUVE, sans mémo, aux `formes` associées. */
export const cleFroide = (x, mode, formes = []) => {
  const neuves = clesDuDepot()
  for (const [objet, forme] of formes) neuves.formesDesArguments.set(objet, forme)
  return neuves.texteDeCle(neuves.cle(x, mode))
}

/** Le booléen que l'évaluateur prouve pour `e` : sa négation publique, renversée ; `null` si indécidable. */
export const booleenDe = (ev, e, ctx) => {
  const [rendu] = ev.valeurs({ k: 'negation', de: e }, ctx)
  return 'booleen' in rendu ? !rendu.booleen : null
}

export const couvert = (origine, raison) => ({ chemin: '', sous: `couverture corpus entier : ${origine} — ${raison}` })

export const couvertureTemporaire = couvert('node:os#tmpdir', 'répertoire temporaire dépendant de l’environnement')

/** Le corpus d'une instance du consommateur réel, que le banc doit couvrir. */
export const CORPUS_SRC = 'src/a.md'

export const CORPUS_SOURCE = 'Source/b.md'

/** Le banc et le module canonique d'une instance du consommateur réel. */
export const BANC = 'scripts/banc.test.mjs'

export const CANON = 'scripts/canon.mjs'

/** Les fichiers d'une instance du consommateur réel : `canon` en `CANON`, `banc` en `BANC`, le corpus à l'état initial. */
export const depotDuConsommateur = (canon, banc) => ({
  [CANON]: canon, [BANC]: banc, [CORPUS_SRC]: 'initial', [CORPUS_SOURCE]: 'initial', '.gitignore': 'node_modules/',
})

/** Le consommateur RÉEL sur une instance de `fichiers` : `corps(racine, sha)`, l'instance retirée ensuite. */
export async function surInstance(fichiers, corps) {
  const { racine, sha } = instanceDeDepot({ fichiers })
  try { await corps(racine, sha) } finally { rmSync(racine, { recursive: true, force: true }) }
}

/** Chaque touche de `CORPUS_SRC`, puis de `CORPUS_SOURCE`, retient `BANC` (`perimetreDuDepot`). */
export async function retenuParChaqueTouche(racine, sha) {
  for (const fichier of [CORPUS_SRC, CORPUS_SOURCE]) {
    writeFileSync(posix.join(racine, fichier), 'touché')
    assert.ok((await perimetreDuDepot(racine, { base: sha })).retenus.has(BANC), fichier)
    writeFileSync(posix.join(racine, fichier), 'initial')
  }
}

/** `CANON` réécrit en `invalide` APRÈS un cache chaud : le balayage froid nomme `attendu`, le chaud le rend à l'identique. */
export async function contratInvalideApresCacheChaud(racine, invalide, attendu) {
  assert.deepEqual((await balayagesNonResolus(racine)), [])
  writeFileSync(posix.join(racine, CANON), invalide)
  const froid = (await balayagesNonResolus(racine))
  assert.ok(froid.some((s) => s.fichier === attendu.fichier && s.raison === attendu.raison), JSON.stringify(froid))
  assert.deepEqual((await balayagesNonResolus(racine)), froid)
}
