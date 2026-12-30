// Les fichiers que lisent les scanners de réfs du CODE (AGENTS.md règle 1) : UNE marche, DEUX
// populations nommées. Le triage `audit-refs-chapitre.mjs` balaie les CITANTS, puis l'Atlas.
// - CITANTS : tout fichier qui peut porter une réf `<ABRÉV> <chap> l.<ligne>`. Sa FORME
//   (`citation-graphy-guard.mjs`), ses BORNES (`check-code-refs.mjs`), sa ligne non aveugle
//   (`rawRefIntegrity.mjs`) se vérifient partout où elle s'écrit, sa présence à l'Atlas
//   (`reconcile.mjs`) dans le code : une réf qu'aucun scanner ne lit pourrit en silence au premier réancrage.
// - IMPLÉMENTANTS : les citants dont une réf dit « ce code implémente ce passage » — ce que rend le
//   champ `**Implémente :**` (`build-implemente.mjs`). Une feuille `.css` ou un script `.mts`/`.mjs`
//   cite le passage qu'il habille ou outille, il ne l'implémente pas.
// Deux jeux de RACINES, déclarés ici : `RACINES_CITANTES` (forme, bornes, ligne non aveugle) et
// `RACINES_DU_CODE` (présence à l'Atlas, champ `Implémente`). Une fiche de dossier de chapitre
// (`projets/<projet>/dossiers/`, #2290) cite le livre et n'implémente rien : citante, hors du code.
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { EXTENSIONS_DE_SCRIPT } from '../../guards/lib/dialecte.mjs'
import { depotDe } from '../../guards/lib/gitPorte.mjs'
import { nonSuivisIgnoresDe } from '../../guards/lib/git/images.mjs'
import { racineSurDisque } from '../../guards/lib/git/reperes.mjs'
import { listerArbre, listerEntrees } from '../../guards/lib/lister.mjs'
import { porteDeTousLesProjets } from '../../guards/lib/porteDesProjets.mjs'

/** Les fiches de dossier de chapitre commitées (#2290, #4936) : `projets/<projet>/dossiers/<ABBR>/<NN>.json`, trouvées par leur
 *  EMPLACEMENT. `dossiersDesProjets` en rend les dossiers, lus par `scripts/raw/lib/dossiers.mjs`. */
export const DOSSIERS_DES_PROJETS = Object.freeze({ racine: 'projets', dossier: 'dossiers' })

/** Le chemin `chemin` (relatif à la racine du dépôt, séparateur `/`) est-il sous le dossier des fiches d'un projet ? */
const sousLesFiches = (chemin) => {
  const [racine, , dossier] = chemin.split('/')
  return racine === DOSSIERS_DES_PROJETS.racine && dossier === DOSSIERS_DES_PROJETS.dossier
}

/** Les dossiers `<sousDossier>` des projets sous `racine` (le répertoire courant par défaut), relatifs à elle : chaque
 *  `projets/<projet>/<sousDossier>` présent, en ordre total. Par défaut, les dossiers de fiches. */
export function dossiersDesProjets(racine = '.', sousDossier = DOSSIERS_DES_PROJETS.dossier) {
  const projets = join(racine, DOSSIERS_DES_PROJETS.racine)
  return listerEntrees(projets, { absent: 'vide', porte: porteDeTousLesProjets }).entrees
    .filter((e) => e.nature === 'directory' && existsSync(join(projets, e.nom, sousDossier)))
    .map((e) => `${DOSSIERS_DES_PROJETS.racine}/${e.nom}/${sousDossier}`)
}

export const EXTS_CITANTES = [...EXTENSIONS_DE_SCRIPT, '.json', '.css', '.md', '.py']
/** `indexCode` (`build-implemente.mjs`) indexe les symboles TS/TSX et les références de folio des documents JSON. */
export const EXTS_IMPLEMENTANTES = ['.ts', '.tsx', '.json']

/** Les racines du CODE, le commun et les projets (#4936) : lues par `reconcile.mjs` et `build-implemente.mjs`. */
export const RACINES_DU_CODE = Object.freeze(['src', 'projets'])
/** L'OUTILLAGE : il cite le livre là où il le règle ou le décrit (#4397). */
const OUTILLAGE = 'scripts'
/** Les dossiers HORS des citants (#4397) : l'Atlas (`docs/raw`, lu par `reanchor.mjs` `scan` et les passes de fiches
 *  des gardes), les archives DATÉES (`docs/plans`, `docs/superpowers`, `docs/retours`, `.claude/soldes`), les archives
 *  figées de l'outillage (migrations jouées, sondes datées) et son banc (`scripts/test`) : leurs réfs sont une donnée
 *  datée ou de banc, jamais une citation vivante. */
const HORS_CITANTS = Object.freeze([
  'docs/raw', 'docs/plans', 'docs/superpowers', 'docs/retours', '.claude/soldes',
  `${OUTILLAGE}/migrations`, `${OUTILLAGE}/ops/sondes`, `${OUTILLAGE}/test`,
])
/** Les BANCS de l'outillage : tout dossier `fixtures/` et tout fichier `*.test.*` sous `scripts/`. */
const BANC_DE_L_OUTILLAGE = new RegExp(`^${OUTILLAGE}/(?:.+/)?(?:fixtures(?:/|$)|[^/]+\\.test\\.[^/]+$)`)
/** Le chemin `chemin` (séparateur `/`) est-il hors des citants : dossier exclu ou banc de l'outillage ? */
const horsDesCitants = (chemin) =>
  HORS_CITANTS.some((a) => chemin === a || chemin.startsWith(`${a}/`)) || BANC_DE_L_OUTILLAGE.test(chemin)

/** Les chemins que git IGNORE sous `dir`, relatifs à lui, un dossier ignoré sous son seul nom (`nonSuivisIgnoresDe`) :
 *  cache, doc généré, sortie, `node_modules` — un ignoré n'est pas un citant (#4397). Hors dépôt, aucun motif ne
 *  s'applique. */
const ignoresSous = (dir) =>
  racineSurDisque(dir) === null ? new Set() : nonSuivisIgnoresDe(depotDe(dir, { porte: porteDeTousLesProjets }))

/** Les racines CITANTES : le code, l'hôte (`hotes`), l'outillage, la documentation (`docs`), les consignes des agents
 *  (`.claude`, `.agents`) et la configuration du lint (`oxlint.config.mjs`), hors `HORS_CITANTS`, bancs et ignorés de
 *  git, plus les dossiers de fiches des projets (#2290). Lues par `check-code-refs.mjs`, `citation-graphy-guard.mjs`,
 *  `rawRefIntegrity.mjs`, `audit-refs-chapitre.mjs` et `reanchor.mjs --remap`. */
export const RACINES_CITANTES = Object.freeze([
  ...RACINES_DU_CODE, 'hotes', OUTILLAGE, 'docs', '.claude', '.agents', 'oxlint.config.mjs', ...dossiersDesProjets(),
])

/** Fichiers de `racines` (un dossier, un fichier ou une liste) aux extensions `exts`, ignorés de git (`ignoresSous`)
 *  et `horsDesCitants` exclus, racine par racine en ORDRE TOTAL (`listerArbre`) : l'ordre départage deux puces de même
 *  (livre, chapitre) au rendu du champ `Implémente` (#1244). Un dossier de fiches n'est lu que comme racine nommée
 *  (`dossiersDesProjets`), jamais en descendant d'une racine du code : une fiche n'est ni lue deux fois, ni du code. */
export function fichiersCitants(racines, exts = EXTS_CITANTES) {
  const posix = (dir, rel) => join(dir, rel).split('\\').join('/')
  return [racines].flat().flatMap((dir) => {
    if (existsSync(dir) && statSync(dir).isFile()) return exts.some((x) => dir.endsWith(x)) ? [dir] : []
    const ignores = ignoresSous(dir)
    return listerArbre(dir, {
      descendre: (rel) => !ignores.has(rel) && !horsDesCitants(posix(dir, rel)) && (sousLesFiches(dir) || !sousLesFiches(posix(dir, rel))),
      filtre: (rel) => !ignores.has(rel) && exts.some((x) => rel.endsWith(x)) && !horsDesCitants(posix(dir, rel)),
      porte: porteDeTousLesProjets,
    }).map((rel) => join(dir, rel))
  })
}
