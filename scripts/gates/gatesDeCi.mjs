// LECTEUR UNIQUE DE `.github/workflows/ci.yml` (#1776). Module FEUILLE : il n'importe que Node.
//
// `ci.yml` EST la porte — une gate neuve y est un step, et rien d'autre ne la récite. Ce module rend
// ce que le fichier DIT, à trois lecteurs : `scripts/gates/toutes.mjs` (le rejeu local),
// `scripts/gates/ecrivainsAtteints.mjs` (la table écrit/lu) et `scripts/ops/ruleset-main.mjs` (les
// checks requis du ruleset, par `contextesRequis`).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Commande EXACTE du step final « Arbre inchangé » de `ci.yml` et `canari.yml` — le filet des
 *  écrivains par nature : l'arbre du runner reste le commit. */
export const COMMANDE_ARBRE_INCHANGE = 'git status --porcelain && test -z "$(git status --porcelain)"'

/** Commande EXACTE du step `python-3d` de `ci.yml` (#3145) : la version de CPython de la chaîne 3D, lue à sa seule source
 *  (`PYTHON`, scripts/personnage-3d/environnement.mjs), en output du step pour `actions/setup-python`. */
export const COMMANDE_VERSION_PYTHON_3D =
  `node --input-type=module -e "import { PYTHON } from './scripts/personnage-3d/environnement.mjs'; console.log('version=' + PYTHON)" >> "$GITHUB_OUTPUT"`

/** Commande EXACTE du step des jobs `migrations` et `roguelite-recette` de `ci.yml` (#5037, #7142) qui dépose les GLB
 *  épinglés (`recupererModeles`, hotes/godot/asset/release.ts) que `personnage-3d:tests` et
 *  `atelier-des-villes:construire` lisent. */
export const COMMANDE_RECUPERER_MODELES = 'node hotes/godot/asset/recuperer-modeles.mjs'

/** Commande EXACTE du step de `ci.yml` qui installe le rendu logiciel de `godot:rendus` (#3951) : l'écran virtuel, le
 *  rendu logiciel d'OpenGL (llvmpipe) et de Vulkan (lavapipe), et les bibliothèques X11 que Godot ouvre. */
export const COMMANDE_RENDU_LOGICIEL =
  'sudo apt-get update && sudo apt-get install -y --no-install-recommends xvfb libgl1-mesa-dri mesa-vulkan-drivers libxcursor1 libxinerama1 libxrandr2 libxi6'

/** Commande EXACTE du step de `ci.yml` qui installe le navigateur épinglé de `roguelite:recette` (#5010), de `malepierre:recette` et de `lustrie:recette` : le Chromium que
 *  le Playwright des devDependencies nomme (`EPINGLE`, scripts/recette/navigateur.mjs). */
export const COMMANDE_NAVIGATEUR_EPINGLE = 'npx playwright install chromium'

/** Commande EXACTE du step du job `suite` de `ci.yml` (#5037 L2) : la zone du push et ses essais écartés (`outputs.zone` et
 *  `outputs.ecartes` du prologue, `scripts/gates/sauteesDuPush.mjs`) posés dans l'environnement des steps suivants, où `scripts/test/run.mjs` les lit. */
export const COMMANDE_ZONE_DU_PUSH =
  'printf "WFRP_TEST_ZONE=%s\\nWFRP_TEST_ECARTES=%s\\n" "${{ steps.prologue.outputs.zone }}" "${{ steps.prologue.outputs.ecartes }}" >> "$GITHUB_ENV"'

/**
 * Steps de `ci.yml` qui ne sont PAS une gate locale, chacun avec sa raison. La liste est exhaustive
 * et EXACTE (ligne pour ligne) : c'est elle qui rend le classement fail-CLOSED — un step d'une autre
 * forme fait LEVER `gatesDeCi`, au lieu d'être ignoré en silence.
 */
export const CI_SEULEMENT = {
  'node scripts/guards/ouvertures-des-projets.mjs': 'lit l’état des tickets GitHub avec le jeton de la CI',
  'npm --prefix server ci': 'install serveur — posée une fois localement par `npm install`',
  [COMMANDE_ARBRE_INCHANGE]:
    'le lanceur local juge le même invariant par `photoArbre` (scripts/gates/toutes.mjs)',
  [COMMANDE_VERSION_PYTHON_3D]:
    'prépare `actions/setup-python` sur le runner — localement, `environnement.mjs` cherche lui-même cette version parmi ' +
    'ses `CANDIDATS`',
  [COMMANDE_RECUPERER_MODELES]:
    'dépose sur le runner du job `migrations` les GLB épinglés que `personnage-3d:tests` lit dans le cache des modèles, et les textures épinglées du projet, ' +
    'et sur celui du job `roguelite-recette` les GLB que `atelier-des-villes:construire` et `ubersreik:construire` copient du projet — ' +
    'localement, `godot:sonde` les y dépose avant eux dans la lane `types`',
  [COMMANDE_RENDU_LOGICIEL]:
    'installe sur le runner l’écran virtuel et le rendu logiciel que `godot:rendus` demande — localement, un poste à ' +
    'écran rend sur sa carte graphique, et un conteneur les installe une fois',
  [COMMANDE_ZONE_DU_PUSH]:
    'pose la zone du push et ses essais écartés dans l’environnement de la tranche — localement, les variables absentes jouent la suite entière',
  [COMMANDE_NAVIGATEUR_EPINGLE]:
    'installe sur le runner le Chromium épinglé de `roguelite:recette`, de `malepierre:recette` et de `lustrie:recette` — localement, `lancerLeNavigateurEpingle` refuse ' +
    'tout autre navigateur et nomme celui qu’il attend',
}

/** Le job de `ci.yml` qui joue la course de BRANCHE seule (#3412, en tête de `ci.yml`). */
export const JOB_DE_BRANCHE = 'branche'

/** Le job matrice de `ci.yml` que `suite.yml` joue aussi, sous les mêmes noms de check, sur la tête d'une PR
 *  hors brouillon (#5041, en tête de `suite.yml`). */
export const JOB_DE_LA_SUITE = 'suite'

/** Condition d'événement EXACTE de niveau JOB (`if:`) d'un job de `ci.yml`, par course (#3412, #5041) : la
 *  course d'essai (`workflow_dispatch`, en tête de `ci.yml`) joue celles de branche et de file, sans la suite ; hors de sa course, le job est sauté sans prendre de runner et rend « Success ». Garde :
 *  `scripts/ops/ruleset-main.test.mjs`. */
export const SI_DE_COURSE = Object.freeze({
  branche: "${{ github.event_name != 'merge_group' }}",
  file: "${{ github.event_name != 'push' }}",
  suite: "${{ github.event_name == 'merge_group' }}",
})

/** La course (clé de `SI_DE_COURSE`) du job `job` de `ci.yml`. PURE. */
export const courseDuJob = (job) => job === JOB_DE_BRANCHE ? 'branche' : job === JOB_DE_LA_SUITE ? 'suite' : 'file'

/**
 * Jobs de `ci.yml` dont les steps ne se rejouent PAS localement, avec leur raison. Nominatif : un
 * job neuf est rejoué tant qu'il n'est pas nommé ici.
 */
export const JOBS_HORS_REJEU_LOCAL = {
  [JOB_DE_BRANCHE]:
    'la course de branche rejoue un SOUS-ENSEMBLE des gates de la course de file : `typecheck`, `deps:unused` et ' +
    '`livraison:plage` sont déjà des gates de la lane `types`, `raw:check-code-refs` et `test:raw` des gates de la lane `docs`, `test:corpus` une gate de ' +
    'la lane `corpus`, `raw:reconcile` un générateur de `docs:build`, `migrations:replay` un step écarté (`STEPS_HORS_REJEU_LOCAL`), et `test:perimetre` est le geste local de l’agent',
}

/**
 * Steps de `ci.yml`, par commande EXACTE, qui ne se rejouent PAS localement, avec leur raison : les autres steps de
 * leur job se rejouent. Nominatif : un step neuf est rejoué tant qu'il n'est pas nommé ici.
 */
export const STEPS_HORS_REJEU_LOCAL = {
  'npm run migrations:replay':
    'rejeu EN PLACE des migrations : le jouer sur un arbre de travail réécrit src/data et src/scenes ' +
    'et rend un verdict faux (#1613) — localement, il se joue sur un EXPORT de la tête, ' +
    '`npm run migrations:replay:head`',
  'npm run migrations:replay:croissance':
    'sans argument, il juge l’arbre git de `HEAD`, pas l’arbre de travail que le rejeu local juge — localement, ' +
    '`npm run migrations:replay:croissance -- --arbre`',
}

/**
 * Jobs de `ci.yml` qui ne sont PAS une lane du rejeu local : leurs gates se rejouent dans la lane d'un
 * AUTRE job (`lanesDeCi`, scripts/gates/toutes.mjs), avec leur raison. Nominatif : un job absent d'ici
 * est sa propre lane, et `PLAFOND_LANES` refuse le job de trop.
 */
export const LANE_LOCALE_DE_JOB = {
  'types-hooks': {
    lane: 'types',
    raison:
      '`test:hooks` (issuecomment-5924305772 de #2178) a son job pour raccourcir le ' +
      'chemin critique de la CI ; le rejeu local tient `PLAFOND_LANES` lanes, et `types` le porte',
  },
  godot: {
    lane: 'types',
    raison:
      '`godot:sonde`, `godot:web` et `godot:coop` ont leur job pour raccourcir le chemin critique de la CI (#3412) ; le ' +
      'rejeu local tient `PLAFOND_LANES` lanes, et `types` les porte',
  },
  migrations: {
    lane: 'types',
    raison:
      '`personnage-3d:tests` (#3145) suit le rejeu des migrations sur son runner pour raccourcir le chemin critique de la ' +
      'CI (#5037) ; le rejeu local tient `PLAFOND_LANES` lanes, et `types` le porte, après `godot:sonde`, qui remplit le ' +
      'cache des modèles qu’il lit',
  },
  'godot-rendus': {
    lane: 'types',
    raison:
      '`godot:rendus` (#3951) a son job pour raccourcir le chemin critique de la CI (#3412) ; le rejeu local tient ' +
      '`PLAFOND_LANES` lanes, et `types` le porte',
  },
  'jeu-de-role-recette': {
    lane: 'types',
    raison:
      '`jeu-de-role:construire` et `jeu-de-role:recette` (#4936) ont leur job pour raccourcir le chemin critique de la ' +
      'CI (#5037) ; le rejeu local tient `PLAFOND_LANES` lanes, et `types` les porte',
  },
  'godot-recette': {
    lane: 'types',
    raison:
      '`godot:recette` (#3945) a son job pour raccourcir le chemin critique de la CI (#3412) ; le rejeu local tient ' +
      '`PLAFOND_LANES` lanes, et `types` le porte',
  },
  'roguelite-recette': {
    lane: 'types',
    raison:
      '`roguelite:construire` et `roguelite:recette` (#4929) ont leur job pour raccourcir le chemin critique de la CI ' +
      '(#5037), et `chroniques:construire` (#5584), `malepierre:construire` (#5205) et sa recette, `atelier-pnj:construire` (#5705), `ubersreik:construire` (#5994) et `atelier-des-villes:construire` (#7142) y partagent la construction commune d’une page ; le rejeu local tient ' +
      '`PLAFOND_LANES` lanes, et `types` les porte',
  },
  'lustrie-recette': {
    lane: 'types',
    raison:
      '`lustrie:construire` et `lustrie:recette` (#7006) ont leur job pour raccourcir le chemin critique de la CI ' +
      '(#5037) ; le rejeu local tient `PLAFOND_LANES` lanes, et `types` les porte',
  },
  corpus: {
    lane: 'types',
    raison:
      '`test:corpus` et `mods:check` ont leur job pour raccourcir le chemin critique de la CI (#3412) ; le rejeu local ' +
      'tient `PLAFOND_LANES` lanes, et `types` les porte',
  },
  'docs-tests': {
    lane: 'docs',
    raison:
      '`test:docs` a son job pour raccourcir le chemin critique de la CI (#2178), et il porte ' +
      '`test:corpus-isole`, `test:ops` et `test:runner` pour répartir la durée de la course de file entre les jobs ' +
      '(#3412) ; le rejeu local tient `PLAFOND_LANES` lanes, et `docs` les porte',
  },
}

/** Nom de gate d'une commande de step : `npm test` → `test`, `npm run <x>` → `<x>`, sinon `null`. */
export function nomDeGate(commande) {
  if (/^npm test$/.test(commande)) return 'test'
  const script = /^npm run ([A-Za-z0-9:_.-]+)$/.exec(commande)
  return script ? script[1] : null
}

/** Clés de step INERTES pour une gate locale : elles ne changent ni la commande ni son contexte. */
export const CLES_DE_STEP_INERTES = ['name', 'if', 'id']

const cheminCi = ({ cwd = process.cwd(), fichier } = {}) =>
  fichier ?? join(cwd, '.github', 'workflows', 'ci.yml')

/** Lignes de `ci.yml` : le `texte` fourni (une autre révision que l'arbre, lue par l'appelant), sinon
 *  le fichier sur disque. */
const lignesCi = ({ cwd, fichier, texte } = {}) => (texte ?? texteDeCi({ cwd, fichier })).split(/\r?\n/)

/** Texte de `ci.yml` sur disque. */
const texteDeCi = ({ cwd, fichier } = {}) => readFileSync(cheminCi({ cwd, fichier }), 'utf8')

/**
 * Plafond de durée de CHAQUE job de `ci.yml`, en minutes — la clé `timeout-minutes` de niveau JOB,
 * jamais de step. #2178
 * Sans plafond, un job bloqué tient son runner jusqu'au défaut de GitHub (360 min).
 */
export const TIMEOUT_JOB_MINUTES = 30

/**
 * Steps de `ci.yml`, dans l'ordre du fichier. Un scalaire de bloc (`run: |`) est réduit à ses lignes
 * jointes par ` ; ` — une forme, donc, qui doit être classée comme les autres au lieu de disparaître.
 * `cles` porte les AUTRES clés du step (`working-directory`, `env`, `shell`…) : une gate locale ne
 * les reproduit pas, donc leur présence doit LEVER plutôt que créditer la commande racine.
 * `si` rend la VALEUR de la clé `if` (ou `null`) — c'est la DÉCISION que `ci.yml` écrit sur le step,
 * celle que la garde du classement confronte à la MESURE `lit` (scripts/gates/classerPush.test.mjs) ;
 * `if` reste dans `cles`, où il est INERTE pour le rejeu local.
 * REND `[{ job, commande, cles, si }]`.
 */
export function stepsCi({ cwd = process.cwd(), fichier } = {}) {
  const lignes = lignesCi({ cwd, fichier })
  const steps = []
  let job = null
  let courant = null
  const poser = () => {
    if (courant && courant.commande !== null) steps.push(courant)
    courant = null
  }
  for (let i = 0; i < lignes.length; i += 1) {
    const ligne = lignes[i]
    const entete = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(ligne)
    if (entete) {
      poser()
      job = entete[1]
      continue
    }
    if (/^\s*-\s/.test(ligne)) poser()
    const cle = /^\s*-?\s*([A-Za-z][A-Za-z0-9_-]*):\s*(.*?)\s*$/.exec(ligne)
    if (!cle) continue
    const [, nomCle, valeur] = cle
    if (!courant) courant = { job, commande: null, cles: [], si: null }
    if (nomCle !== 'run') {
      courant.cles.push(nomCle)
      if (nomCle === 'if') courant.si = valeur
      continue
    }
    if (!/^[|>]/.test(valeur)) {
      courant.commande = valeur
      continue
    }
    const blanc = /^\s*/.exec(ligne)[0]
    const corps = []
    for (let j = i + 1; j < lignes.length; j += 1) {
      if (lignes[j].trim() === '') continue
      if (/^\s*/.exec(lignes[j])[0].length <= blanc.length) break
      corps.push(lignes[j].trim())
      i = j
    }
    courant.commande = corps.join(' ; ')
  }
  poser()
  return steps
}

/**
 * Gates de `.github/workflows/ci.yml`, DANS L'ORDRE DU FICHIER, hors `JOBS_HORS_REJEU_LOCAL` et
 * `STEPS_HORS_REJEU_LOCAL`. Aucun
 * nom n'est recopié ici : un step ajouté à la CI devient rejouable localement sans qu'on touche au
 * lanceur. Un step qui n'est ni `npm test`/`npm run <x>` ni une entrée de `CI_SEULEMENT`, ou qui
 * porte une clé non inerte, LÈVE : le classement est une décision, pas un silence.
 * `si` est la condition `if` écrite sur le step, telle quelle — la porte du classement du push la lit.
 * Une gate présente dans DEUX jobs LÈVE : `job` est son groupe, et une gate n'en a qu'un. La lane locale
 * de ce groupe est le job lui-même, ou celle que `LANE_LOCALE_DE_JOB` lui donne (`lanesDeCi`,
 * scripts/gates/toutes.mjs).
 * REND `[{ nom, commande, job, si }]`.
 */
export function gatesDeCi({ cwd = process.cwd(), fichier } = {}) {
  const gates = []
  const vus = new Map()
  for (const { job, commande, cles, si } of stepsCi({ cwd, fichier })) {
    if (job in JOBS_HORS_REJEU_LOCAL || commande in STEPS_HORS_REJEU_LOCAL) continue
    const nom = nomDeGate(commande)
    const parasites = cles.filter((c) => !CLES_DE_STEP_INERTES.includes(c))
    if (nom && parasites.length)
      throw new Error(
        `step non classé : ${commande} — il porte ${parasites.join(', ')}, que « npm run ${nom} » ne ` +
          'reproduit pas ; donne-lui un script de package.json qui le porte, ou classe-le en CI_SEULEMENT',
      )
    if (!nom) {
      if (commande in CI_SEULEMENT) continue
      throw new Error(
        `step non classé : ${commande} — ajoute-le à package.json comme script (« npm run <x> ») ou à ` +
          'CI_SEULEMENT (scripts/gates/gatesDeCi.mjs) avec sa raison',
      )
    }
    if (vus.has(nom))
      throw new Error(
        `gate ${nom} jouée par deux jobs de ci.yml (${vus.get(nom)} ET ${job}) — une gate appartient à UN groupe : ` +
          'retire-la de l’un des deux',
      )
    vus.set(nom, job)
    gates.push({ nom, commande, job, si })
  }
  return gates
}

/**
 * Jobs de `ci.yml`, dans l'ordre du fichier, avec leurs clés de NIVEAU JOB (`if`, `needs`,
 * `timeout-minutes`…) et leur valeur sur la ligne telle quelle (`''` pour un bloc). `texte` lit une
 * autre révision que l'arbre (le ruleset lit celle du tronc, scripts/ops/ruleset-main.mjs). `texte`
 * du bloc : les lignes du job sous son en-tête, que `stepsDu` (scripts/gates/workflowsDuDepot.mjs)
 * découpe en steps.
 * REND `[{ job, cles: { [cle]: valeur }, texte }]`.
 */
export function blocsDeJobs({ cwd = process.cwd(), fichier, texte } = {}) {
  const lignes = lignesCi({ cwd, fichier, texte })
  const iJobs = lignes.findIndex((l) => /^jobs:\s*$/.test(l))
  if (iJobs === -1) throw new Error('ci.yml sans bloc `jobs:` — le ruleset ne peut pas nommer ses checks')
  const blocs = []
  for (const ligne of lignes.slice(iJobs + 1)) {
    if (/^[^\s#]/.test(ligne)) break
    const entete = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(ligne)
    if (entete) {
      blocs.push({ job: entete[1], cles: {}, lignes: [] })
      continue
    }
    const bloc = blocs.at(-1)
    if (!bloc) continue
    bloc.lignes.push(ligne)
    const cle = /^ {4}([A-Za-z][A-Za-z0-9_-]*):\s*(.*?)\s*$/.exec(ligne)
    if (cle) bloc.cles[cle[1]] = cle[2]
  }
  return blocs.map(({ job, cles, lignes: l }) => ({ job, cles, texte: l.join('\n') }))
}

/** Noms des jobs de `ci.yml`, dans l'ordre du fichier — jamais recopiés à la main : un job renommé
 *  change le nom de son check, et le ruleset doit suivre le fichier. */
export const jobsCi = (source = {}) => blocsDeJobs(source).map((b) => b.job)

/** Valeur d'un scalaire YAML d'une ligne, guillemets retirés. */
const scalaire = (v) => v.replace(/^(['"])(.*)\1$/, '$2')

/**
 * Matrice d'un bloc de job : `null` sans `strategy:`, sinon `{ cle, valeurs }`. Seule forme lue : une
 * clé, une liste en ligne, et `fail-fast: false` — sans lui, le premier rouge ANNULE les jobs sœurs
 * (`fail-fast` « defaults to `true` », section-using-a-build-matrix-for-your-jobs-failfast.md) et leurs
 * verdicts sont perdus. Toute autre forme LÈVE : le nom de ses checks ne serait pas lu.
 */
export function matriceDe({ job, texte }) {
  const lignes = texte.split('\n')
  const i = lignes.findIndex((l) => /^ {4}strategy:\s*$/.test(l))
  if (i === -1) return null
  const fin = lignes.findIndex((l, j) => j > i && /^ {0,4}\S/.test(l))
  const corps = lignes.slice(i + 1, fin === -1 ? undefined : fin).filter((l) => l.trim() && !/^\s*#/.test(l))
  const attendu = /^ {6}(fail-fast: false|matrix:)\s*$|^ {8}([A-Za-z][A-Za-z0-9_-]*): \[([^\]]*)\]\s*$/
  const formes = corps.map((l) => attendu.exec(l))
  const cles = formes.filter((m) => m?.[2])
  if (formes.some((m) => !m) || cles.length !== 1 || !corps.some((l) => /fail-fast: false/.test(l)) || !corps.some((l) => /^ {6}matrix:/.test(l)))
    throw new Error(
      `ci.yml / job ${job} : \`strategy\` hors de la forme lue (\`fail-fast: false\` + \`matrix:\` d'UNE clé à liste en ligne) — ` +
        'ses checks ne se nomment pas, ou une sœur rouge annulerait les autres',
    )
  const [, , cle, liste] = cles[0]
  return { cle, valeurs: liste.split(',').map((v) => scalaire(v.trim())).filter(Boolean) }
}

/**
 * Contextes de check d'UN job : son `name:` (à défaut son id), déplié sur sa matrice. Un check-run de
 * workflow porte le nom du job (« The name format is `<job name>` », troubleshooting-rules.md,
 * section « Troubleshooting required status checks »), et `jobs.<job_id>.name` lit les contextes
 * `matrix` et `strategy` (contexts.md, section « Context availability »). Seules expressions évaluées :
 * `${{ matrix.<clé> }}` et `${{ strategy.job-total }}` (1 hors matrice) ; un job matrice dont le
 * `name:` ne porte pas `${{ matrix.<clé> }}` LÈVE — le nom que GitHub lui donnerait alors n'est pas
 * documenté.
 */
export function contextesDuJob(bloc) {
  const nom = bloc.cles.name === undefined ? bloc.job : scalaire(bloc.cles.name)
  const matrice = matriceDe(bloc)
  const evaluer = (valeur) => {
    const rendu = nom
      .replaceAll(`\${{ matrix.${matrice?.cle} }}`, valeur)
      .replaceAll('${{ strategy.job-total }}', String(matrice?.valeurs.length ?? 1))
    if (rendu.includes('${{'))
      throw new Error(`ci.yml / job ${bloc.job} : expression non évaluée dans \`name: ${nom}\` — son check ne se nomme pas`)
    return rendu
  }
  if (!matrice) return [evaluer('')]
  if (!nom.includes(`\${{ matrix.${matrice.cle} }}`))
    throw new Error(`ci.yml / job ${bloc.job} : job matrice dont le \`name:\` ne porte pas \`\${{ matrix.${matrice.cle} }}\``)
  return matrice.valeurs.map(evaluer)
}

const SI_DES_COURSES = new Set(Object.values(SI_DE_COURSE))

/** Blocs des jobs de `ci.yml` à check REQUIS : SANS `needs:` de niveau job, et sans `if:` de niveau job autre
 *  qu'une condition de course (`SI_DE_COURSE` ; les citations GitHub vivent en tête de `jobs:` dans `ci.yml`)
 *  — de l'arbre (`cwd`/`fichier`) ou d'un `texte` lu ailleurs (`ciALaRef`, scripts/ops/ruleset-main.mjs). */
export const jobsRequis = (source = {}) =>
  blocsDeJobs(source).filter((b) => !('needs' in b.cles) && (b.cles.if === undefined || SI_DES_COURSES.has(b.cles.if)))

/** Contextes de check requis = les checks des `jobsRequis`, matrices dépliées (`contextesDuJob`). */
export const contextesRequis = (source = {}) => jobsRequis(source).flatMap(contextesDuJob)
