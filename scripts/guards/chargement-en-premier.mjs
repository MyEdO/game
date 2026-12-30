// GATE `noyau:chargement` (#3058) : chaque module des zones du noyau, du moteur, de la donnée et des feuilles qu'il
// compose, de ses hôtes et des scénarios qu'ils chargent (`ZONES`) se charge EN PREMIER, dans un graphe de modules
// neuf, sans erreur d'ordre d'initialisation. Un hôte ou un outil entre dans le noyau par n'importe quel module ; un
// cycle d'import qui lit une liaison non évaluée y casse son chargement.
//
// Chargeur : le module runner de Vite (`runnerImport`), celui de chaque hôte réel — hôte texte
// (`scripts/hote-texte.mjs`), modèles 3D (`hotes/godot/asset/charger.mjs`), Vitest, app web.
// Limite : sous Vite, une CONSTANTE lue avant son évaluation se lit `undefined` (un calcul sur elle rend `NaN`), sans
// erreur ; cette classe ne lève que sous l'ESM de Node, et cette garde ne l'attrape pas.
//
// Pourquoi une garde, et non la structure : le noyau porte une composante d'import cyclique de 46 modules (et une de
// 4), mesurée le 2026-10-28, où vivent `rollFlowFactory` et `rollFlowSpecs`. La fabrique y entre par trois arêtes
// (`combatOrParty`, `rollSeam`, `corruptionFlow`) ; extraire `touchActors` et `surfaceOf` dans des feuilles laisse la
// composante à 46, et seule la sortie de `gainCorruption` (la Corruption entière : mutation, cascade, seuil) la ramène
// à 45, sans en sortir `rollFlowSpecs`. Aucun découpage local ne rend le cycle incompilable.
//
// Absolue : aucun module n'en est exempté. Tous se chargent d'abord dans un graphe commun, chaque cycle par
// chacun de ses membres (`modulesSeuls`, #5041) ; ceux qui y échouent, et sous `--tous`, joué par le canari, tous, se
// chargent chacun dans un graphe neuf, qui fait foi. Les modules de test (`*.test.*`, `*.testkit.*`) sont hors de son champ par
// leur nature de fichier. Des travailleurs en parallèle chargent chacun un LOT de modules
// (`scripts/guards/lib/chargementDUnModule.mjs`), chaque lot BORNÉ (`spawnBorne`) : un module qui pend est nommé, le
// reste de son lot repart. Rend 1 dès qu'un module échoue.
import '../node-requis.mjs'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { COUCHES, dossierDe } from './lib/couches.mjs'
import { TRAVAIL } from './lib/git/reperes.mjs'
import { depotDe } from './lib/gitPorte.mjs'
import { listerImage } from './lib/git/images.mjs'
import { porteDeTousLesProjets } from './lib/porteDesProjets.mjs'
import { spawnBorne } from './lib/processusBorne.mjs'
import { MARQUE_DES_SEULS, MARQUE_DE_VERDICT } from './lib/chargementDUnModule.mjs'
import { estFichierVitest, estKitDeTest } from './lib/fichierVitest.mjs'
import { estModule } from './lib/importGraph.mjs'

/** Les zones dont chaque module se charge en premier : celles de `COUCHES` (couches.mjs) qui survivent à la bascule
 *  (`survit`), hors des fichiers posés à même `src/` (`racine`). */
export const ZONES = Object.freeze(Object.keys(COUCHES).filter((z) => z !== 'racine' && COUCHES[z].survit === true))

/** Modules par lot d'un travailleur : chaque lot paie son serveur Vite et la transformation de son graphe (#5037). */
const TAILLE_DE_LOT = 40

/** Borne d'un lot : son démarrage (serveur Vite, premier graphe transformé), puis chaque module. */
const bornesDuLot = (n) => 90_000 + 20_000 * n

/** Borne du chargement d'ensemble (`modulesSeuls`) : démarrage, puis chaque module dans un graphe commun. */
const borneDEnsemble = (n) => 90_000 + 250 * n

const TRAVAILLEUR = fileURLToPath(new URL('./lib/chargementDUnModule.mjs', import.meta.url))

/** Le worker charge tous les scripts des zones de `src`. Hors de `src`, un affichage mêle
 *  ses modules TypeScript à des pilotes CLI et des maquettes JavaScript exécutés dans
 *  leur propre environnement. Seuls ses modules TypeScript sont des entrées de ce worker.
 *  Instruments, kits et déclarations sont hors du chargement. */
export const estModuleACharger = (rel) =>
  (rel.startsWith('src/') ? estModule(rel) : /\.(m?ts|tsx)$/.test(rel))
  && !/\.d\.[cm]?ts$/.test(rel) && !estFichierVitest(rel) && !estKitDeTest(rel)

/** Les modules de la zone `zone` (`dossierDe`, couches.mjs) sous `racine`, suivis ou non encore indexés, triés. */
export const modulesDeZone = (racine, zone) =>
  listerImage(depotDe(racine, { porte: porteDeTousLesProjets }), TRAVAIL, dossierDe(zone)).filter(estModuleACharger).sort()

/** Les verdicts `{ module, echec }` que rend la sortie d'un travailleur, dans leur ordre. */
export const verdictsDe = (sortie) => sortie.split(/\r?\n/)
  .filter((l) => l.startsWith(MARQUE_DE_VERDICT))
  .map((l) => JSON.parse(l.slice(MARQUE_DE_VERDICT.length)))

/** La ligne qui nomme la panne d'un travailleur, hors des verdicts qu'il a rendus : la première qui COMMENCE par une
 *  erreur nommée (`TypeError: …`), sinon la dernière ligne non vide. */
export function erreurDe(sortie) {
  const lignes = sortie.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith(MARQUE_DE_VERDICT.trim()))
  return lignes.find((l) => /^(Uncaught )?([A-Z]\w*)?(Error|Exception)( \[\w+\])?: /.test(l)) ?? lignes.at(-1) ?? '(aucune sortie)'
}

/**
 * Charge chaque module de `modules` (relatifs à `racine`) EN PREMIER, par lots bornés, `parallele` à la fois.
 * @returns {Promise<Array<{ module: string, erreur: string, pile: string[] }>>}
 *   les modules en échec, dans l'ordre de `modules`
 */
export async function chargerEnPremier(racine, modules, { parallele = availableParallelism(), tailleDeLot = TAILLE_DE_LOT, borne = bornesDuLot } = {}) {
  const dossier = mkdtempSync(join(tmpdir(), 'chargement-en-premier-'))
  const lots = []
  for (let i = 0; i < modules.length; i += tailleDeLot) lots.push(modules.slice(i, i + tailleDeLot))
  const echecs = new Map()
  let numero = 0
  const fil = async () => {
    for (let lot = lots.shift(); lot; lot = lots.shift()) {
      const limiteMs = borne(lot.length)
      const r = await spawnBorne({ argv: [TRAVAILLEUR, racine, ...lot], fichier: join(dossier, `lot-${numero++}.txt`), limiteMs, cwd: racine })
      const rendus = verdictsDe(r.sortie)
      for (const { module, echec } of rendus) if (echec) echecs.set(module, echec)
      if (rendus.length === lot.length) {
        // Une panne après le dernier verdict (rejet tardif, exception d'un minuteur) : portée par le dernier module du lot.
        const dernier = lot.at(-1)
        if (r.code !== 0 && !echecs.has(dernier))
          echecs.set(dernier, { erreur: `travailleur en panne après le dernier verdict de son lot de ${lot.length} (code ${r.code}) : ${erreurDe(r.sortie)}`, pile: [] })
        continue
      }
      const [pendu, ...reste] = lot.slice(rendus.length)
      const cause = r.expiree ? `ne rend pas son verdict en ${limiteMs} ms (lot de ${lot.length})` : `travailleur en panne (code ${r.code}) : ${erreurDe(r.sortie)}`
      echecs.set(pendu, { erreur: cause, pile: [] })
      if (reste.length) lots.push(reste)
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.max(1, Math.min(parallele, lots.length)) }, fil))
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
  return modules.filter((m) => echecs.has(m)).map((module) => ({ module, ...echecs.get(module) }))
}

/** Les modules qui échouent au chargement d'ensemble de `modules` (`aChargerSeuls`), à rejuger seuls. Un ensemble qui
 *  pend ou tombe ne dit pas quel module en répond : tous se rejugent. */
export async function modulesSeuls(racine, modules, { borne = borneDEnsemble } = {}) {
  const dossier = mkdtempSync(join(tmpdir(), 'chargement-d-ensemble-'))
  try {
    const liste = join(dossier, 'modules.json')
    writeFileSync(liste, JSON.stringify(modules))
    const r = await spawnBorne({ argv: [TRAVAILLEUR, '--ensemble', racine, liste], fichier: join(dossier, 'sortie.txt'), limiteMs: borne(modules.length), cwd: racine })
    const ligne = r.code === 0 && r.sortie.split(/\r?\n/).find((l) => l.startsWith(MARQUE_DES_SEULS))
    return ligne ? JSON.parse(ligne.slice(MARQUE_DES_SEULS.length)) : modules
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
}

/** Le rapport d'un module en échec : son erreur, puis ses lignes de pile. */
export const rapportDe = ({ module, erreur, pile }) => `  ${module} : ${erreur}\n${pile.map((l) => `      ${l}\n`).join('')}`

if (import.meta.main) {
  const racine = process.cwd()
  const modules = [...new Set(ZONES.flatMap((z) => modulesDeZone(racine, z)))]
  const t0 = Date.now()
  const seuls = process.argv.includes('--tous') ? modules : await modulesSeuls(racine, modules)
  const echecs = await chargerEnPremier(racine, seuls)
  const bilan = `${modules.length} modules (${ZONES.map(dossierDe).join(', ')}), ${seuls.length} rejugé(s) seul(s), ${echecs.length} échec(s), ${((Date.now() - t0) / 1000).toFixed(1)} s`
  if (echecs.length === 0) {
    process.stdout.write(`[noyau:chargement] ${bilan}\n`)
  } else {
    process.stderr.write(`[noyau:chargement] ${bilan}\n${echecs.map(rapportDe).join('')}`)
    process.exit(1)
  }
}
