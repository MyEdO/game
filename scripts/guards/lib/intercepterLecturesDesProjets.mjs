// LA SERRURE DES LECTURES BRUTES (#5037, #5573) : sous les tests, une lecture `node:fs` d'une zone gardée de CE dépôt
// (`zonesCouvertes`, `serrureDesProjets.mjs`) lève le refus de la serrure, sauf si la pile l'admet (ses modules hors de
// node, de `node_modules` et de ce module). Pour `projets/` : le module qui lit est une passerelle (il importe la
// serrure et exige la passe lui-même), un module de la pile atteint la porte par sa clôture d'imports statiques
// (`porteDesProjets.mjs` : tout test qui l'importe aussi), ou un module de la pile est du projet lu. Pour `Source/`,
// armée : le module qui lit est une des passerelles du Source, nommées, jamais une clôture d'imports. Une pile sans
// module du dépôt dont le site le plus proche est un chargeur de modules (`estUnChargeur`, `serrureDesProjets.mjs` :
// node, Vite) lit un module de son graphe : `projets/` l'admet, `Source/` jamais, que nul module n'importe. Toute autre
// pile sans module du dépôt (rappel d'une bibliothèque, minuterie, promesse) se juge sur celle de la lecture d'ORIGINE,
// que la portée asynchrone de chaque lecture enveloppée porte à ses rappels ; sans origine, rien ne l'admet.
// Les lectures gardées dérivent de l'inventaire `SANS_ECRITURE_FS` (`operationsFs.mjs`), chemin en argument 0.
// Installé une fois par processus : par le setup Vitest (`vitest.config.ts`) et, sous `--import`, par l'environnement
// du contrôle des écritures (`environnementDuControle`, `controleEcritures.mjs`), que tout enfant node hérite.
import { AsyncLocalStorage } from 'node:async_hooks'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SANS_ECRITURE_FS } from './operationsFs.mjs'
import { DEPOT, pileDeLaLecture, refuserLaLecture, zonesCouvertes } from './serrureDesProjets.mjs'

const ICI = fileURLToPath(import.meta.url)
const SERRURE = join(dirname(ICI), 'serrureDesProjets.mjs')
const PORTE = join(dirname(ICI), 'porteDesProjets.mjs')
const lireLeTexte = fs.readFileSync
const statuer = fs.statSync
const MARQUE = Symbol.for('wfrp.tests.lecturesDesProjets')
/** Les passerelles du Source : le module qui lit, quand il est l'une d'elles, a jugé la lecture lui-même. */
const PASSERELLES_DU_SOURCE = [join(dirname(ICI), 'lister.mjs'), join(dirname(ICI), 'photoArbre.mjs'), join(dirname(ICI), '..', '..', 'source', 'lecteur-fs.mjs')]
/** Le module `module` (un site de pile, quel que soit le chargeur) est-il une passerelle du Source ? */
const estPasserelleDuSource = (module) => PASSERELLES_DU_SOURCE.some((passerelle) => relative(passerelle, module) === '')

/** Les membres de `SANS_ECRITURE_FS` sans chemin à lire : un descripteur ou une classe sans chemin. */
const SANS_CHEMIN = new Set(['close', 'fdatasync', 'fstat', 'fsync', 'read', 'readv', 'Dir', 'Dirent', 'Stats', '_toUnixTimestamp'])
/** Les ORACLES d'existence et de métadonnées de `SANS_ECRITURE_FS`, hors de la classe des lectures (#5573) : les
 *  juger coûterait un `realpath` à chaque appel du chemin le plus chaud de node. */
const ORACLES = new Set(['access', 'exists', 'lstat', 'readlink', 'realpath', 'stat', 'statfs', 'unwatchFile', 'watchFile'])
/** Les lectures gardées, par nom sans `Sync` : chaque lecture de `SANS_ECRITURE_FS`, et les opérations
 *  d'`OPERATIONS_FS` qui lisent aussi leur argument 0 (ouverture, source d'une copie ou d'un lien dur). */
const LECTURES = Object.freeze([...[...SANS_ECRITURE_FS].filter((nom) => !SANS_CHEMIN.has(nom) && !ORACLES.has(nom)), 'open', 'copyFile', 'cp', 'link'])
/** La lecture `nom` (sans `Sync`) d'arguments `args` descend-elle RÉCURSIVEMENT, donc lit une zone depuis un ancêtre ? */
const recursive = (nom, args) => nom === 'glob' || nom === 'cp' || (['readdir', 'opendir', 'watch'].includes(nom) && args[1]?.recursive === true)

/** Le chemin absolu d'un argument de chemin de `node:fs`, `null` pour un descripteur ou un handle. */
function cheminDe(p) {
  if (typeof p === 'string') return resolve(p)
  if (Buffer.isBuffer(p)) return resolve(p.toString())
  if (p instanceof URL && p.protocol === 'file:') return fileURLToPath(p)
  return null
}

/** Le préfixe sans joker d'un motif de `glob` : ses segments jusqu'au premier qui porte un caractère de motif. */
const prefixeDuMotif = (motif) => {
  const segments = motif.split(/[\\/]/)
  const joker = segments.findIndex((segment) => /[*?[\]{}()!+@]/.test(segment))
  return segments.slice(0, joker < 0 ? segments.length : joker).join('/')
}

/** Les chemins absolus que la lecture `nom` (sans `Sync`) d'arguments `args` lit : l'argument 0, ou, pour `glob`, le
 *  préfixe sans joker de chaque motif sous son `cwd`. */
function cheminsDe(nom, args) {
  if (nom !== 'glob') return [cheminDe(args[0])].filter((abs) => abs !== null)
  const cwd = cheminDe(args[1]?.cwd) ?? process.cwd()
  return [args[0]].flat().filter((motif) => typeof motif === 'string').map((motif) => resolve(cwd, prefixeDuMotif(motif)))
}

/** Les spécificateurs STATIQUES d'un texte de module : `import … from`, `export … from`, `} from` d'un import sur
 *  plusieurs lignes, `import '…'`, chacun en tête de ligne. */
const STATIQUES = /^\s*(?:(?:import|export)\b[^\n]*?\bfrom|\}\s*from|import)\s*(['"])([^'"\n]+)\1/gm

/** Le fichier qu'un spécificateur relatif ou `@/` (`src/`) de `depuis` désigne, `null` pour un paquet ou un absent. */
function resoudreSpec(depuis, spec) {
  const base = spec.startsWith('@/') ? join(DEPOT, 'src', spec.slice(2)) : spec.startsWith('.') ? resolve(dirname(depuis), spec) : null
  if (base === null) return null
  const candidats = [base, base.replace(/\.js$/, '.ts'), ...['.ts', '.mts', '.mjs', '.js', '.tsx'].map((ext) => base + ext), ...['index.ts', 'index.mjs', 'index.js'].map((nom) => join(base, nom))]
  return candidats.find((c) => statuer(c, { throwIfNoEntry: false })?.isFile()) ?? null
}

/** Les cibles des spécificateurs statiques du module `module`. */
function importsDe(module) {
  let texte = ''
  try { texte = lireLeTexte(module, 'utf8') } catch { /* module sans texte sur le disque (`-e`, REPL) : il n'importe rien */ }
  return [...texte.matchAll(STATIQUES)].map(([, , spec]) => resoudreSpec(module, spec)).filter((cible) => cible !== null)
}

/** Le module `fichier` est-il une PASSERELLE, qui importe la serrure ? */
const importeLaSerrure = (fichier) => importsDe(fichier).includes(SERRURE)

/** La clôture d'imports statiques de `fichier` atteint-elle la porte ? Mémoïsé par fichier. @type {Map<string, boolean>} */
const LECTEURS = new Map()
function atteintLaPorte(fichier) {
  if (!LECTEURS.has(fichier)) {
    const vus = new Set([fichier])
    const aVoir = [fichier]
    let atteint = false
    while (aVoir.length && !atteint) {
      for (const cible of importsDe(aVoir.pop())) {
        if (vus.has(cible)) continue
        atteint = cible === PORTE
        if (atteint) break
        vus.add(cible)
        aVoir.push(cible)
      }
    }
    LECTEURS.set(fichier, atteint)
  }
  return LECTEURS.get(fichier)
}

/** Le dossier `<zone>/<p>` (réel) qui contient `abs`, `null` hors d'un dossier de la zone. */
function projetDe(dossier, abs) {
  const rel = relative(dossier, abs)
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return null
  return join(dossier, rel.split(/[\\/]/)[0])
}

/** Les modules de la lecture d'origine des rappels de la portée asynchrone courante. @type {AsyncLocalStorage<string[]>} */
const ORIGINE = new AsyncLocalStorage()

/** Les modules qui portent une lecture de pile `pile` (`pileDeLaLecture`) : les siens ; sans module du dépôt, aucun
 *  sous un chargeur de modules, sinon ceux de la lecture d'origine, aucun sans origine. */
const porteurs = (pile) => (pile.modules.length || pile.chargeur ? pile.modules : (ORIGINE.getStore() ?? []))

/** Refuse la lecture `nom` de `abs` quand, pour une zone qu'elle couvre, rien ne l'admet parmi les modules qui la
 *  portent (`porteurs` de la pile que rend `pile()`). `projets/` : ni le module qui lit (le plus proche) s'il est une
 *  passerelle, ni un module qui atteint la porte ou qui est du projet lu ; sans module, le chargeur de modules seul.
 *  `Source/` : seul le module qui lit, s'il est une passerelle du Source. Une passerelle plus loin dans la pile n'admet
 *  pas : elle n'a pas jugé la lecture d'un rappel qu'elle fait. Le refus nomme le module qui lit. */
function verifier(nom, membre, abs, args, pile) {
  const lieux = zonesCouvertes(abs, { ancetres: recursive(nom, args) })
  if (!lieux.length) return
  const lue = pile()
  const modules = porteurs(lue)
  const admet = ({ zone, reel }) => {
    if (!modules.length) return lue.chargeur && zone.nom !== 'Source'
    if (zone.nom === 'Source') return estPasserelleDuSource(modules[0])
    const projet = projetDe(zone.dossier, reel)
    return importeLaSerrure(modules[0]) || modules.some((m) => (projet !== null && projetDe(zone.dossier, m) === projet) || atteintLaPorte(m))
  }
  const refuse = lieux.find((lieu) => !admet(lieu))
  if (refuse) refuserLaLecture(refuse, `lecture brute ${membre} par ${modules.length ? relative(DEPOT, modules[0]).split(/[\\/]/).join('/') : lue.chargeur ? 'le chargeur de modules' : 'une pile sans module du dépôt'}`)
}

/** Juge chaque chemin que lit l'appel du membre `membre` de la lecture `nom` (sans `Sync`), d'arguments `args`. */
function juger(nom, membre, args, pile) {
  for (const abs of cheminsDe(nom, args)) verifier(nom, membre, abs, args, pile)
}

/** L'enveloppe du membre `membre`, `original`, de la lecture `nom` (sans `Sync`) : le refus lève, rejette (fonction asynchrone de
 *  `fs.promises`) ou échoue à la première itération (générateur asynchrone). Un membre qui poursuit en asynchrone
 *  (`fs.promises`, rappel, flux) capte sa pile à l'appel et, s'il y a des modules du dépôt, s'exécute dans leur portée
 *  d'origine (`ORIGINE`) ; une variante `Sync` ne la capte que pour juger une zone. Elle porte les propriétés de
 *  l'original (`realpath.native`, `promisify.custom`, `prototype`). */
function envelopper(original, nom, membre, promesse) {
  const generateur = original[Symbol.toStringTag] === 'AsyncGeneratorFunction'
  const asynchrone = promesse || !membre.endsWith('Sync')
  /** `appel()` dans la portée d'origine des modules de `pile`, s'il y en a. */
  const poursuivre = (pile, appel) => (pile?.modules.length ? ORIGINE.run(pile.modules, appel) : appel())
  const garde = promesse ? function (...args) {
    const pile = pileDeLaLecture(garde, ICI)
    try {
      juger(nom, membre, args, () => pile)
    } catch (refus) {
      return generateur ? (async function* () { yield* await Promise.reject(refus) })() : Promise.reject(refus)
    }
    return poursuivre(pile, () => original.apply(this, args))
  } : function (...args) {
    let pile = asynchrone ? pileDeLaLecture(garde, ICI) : null
    juger(nom, membre, args, () => (pile ??= pileDeLaLecture(garde, ICI)))
    return poursuivre(asynchrone ? pile : null, () => (new.target ? Reflect.construct(original, args, new.target) : original.apply(this, args)))
  }
  for (const cle of Reflect.ownKeys(original)) Object.defineProperty(garde, cle, Object.getOwnPropertyDescriptor(original, cle))
  return garde
}

/** Enveloppe les lectures de `fs` (variante `Sync` comprise) et de `fs.promises` ; idempotente par processus. */
export function installerLaSerrureDesLectures() {
  if (globalThis[MARQUE]) return
  globalThis[MARQUE] = true
  for (const [objet, promesse] of [[fs, false], [fs.promises, true]]) {
    for (const nom of LECTURES) {
      for (const membre of promesse ? [nom] : [nom, `${nom}Sync`]) {
        const original = objet[membre]
        if (typeof original !== 'function') continue
        Object.defineProperty(objet, membre, { value: envelopper(original, nom, membre, promesse), writable: true, enumerable: true, configurable: true })
      }
    }
  }
  syncBuiltinESMExports()
}

installerLaSerrureDesLectures()
