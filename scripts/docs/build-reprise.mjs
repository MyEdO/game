/**
 * Génère docs/reprise-apres-pause.md — runbook de reprise à froid (nouvelle machine, clone frais).
 * La part FACTUELLE (scripts npm et leur contenu, `git config` posés par `postinstall`, hooks Git,
 * hooks de session déclarés dans `.claude/settings.json`, workflows GitHub et leurs déclencheurs,
 * motifs de `.gitignore`, seuil de partage de la suite) est DÉRIVÉE des fichiers réels, fail-fast
 * si l'un disparaît/est renommé ; la part ÉDITORIALE (pourquoi un non-versionné l'est, cadence
 * d'archivage, conseils de vérification) N'EST PAS dérivable — elle vit ICI, en dur, exactement
 * comme les préambules de `scripts/docs/build-sources-vf.mjs`.
 *
 * Patron retenu : « éditorial EN DUR dans le générateur » (build-sources-vf.mjs), et non
 * « éditorial en donnée » (build-donnees.mjs) — il n'existe aucun manifeste de reprise à froid, et
 * en fabriquer un pour six phrases de motivation créerait une source de vérité de plus.
 *
 * Le lanceur des dérivés applique le mode `--check` en CLI et depuis `build-all.mjs`.
 *
 *   node scripts/docs/build-reprise.mjs
 */
import { readFileSync, existsSync } from 'node:fs'
import { listerDossier } from '../guards/lib/lister.mjs'
import { modulesDeDefs } from '../gen-registry.mjs'
import { estModule } from '../guards/lib/importGraph.mjs'
import { lancerDepuisCLI } from './lib/ecriture-derives.mjs'
import { PLAFOND_PAQUET_NODE_MS, maxWorkersMono } from '../test/partition.mjs'
import { ECRIT_LU, lanesDeCi } from '../gates/toutes.mjs'
import { JOB_DE_BRANCHE, JOB_DE_LA_SUITE, gatesDeCi } from '../gates/gatesDeCi.mjs'
import { DEPOT } from '../guards/lib/ticketsGh.mjs'
import { ETATS as ETATS_PORTE, PORTE, WORKFLOWS as REGISTRE_WORKFLOWS, corpsRun, declencheursDe } from '../gates/workflowsDuDepot.mjs'
import { DOCUMENTAIRE, gatesSautables } from '../gates/classerPush.mjs'
import { REGEN_RECIPE } from '../guards/lib/npmLockHoisted.mjs'
import { SURFACE_CLAUDE, aplatirHooks } from '../agents/compat-core.mjs'
import { PLAFOND_RELANCES } from '../guards/lib/coursesCi.mjs'
import { DELAI_RELANCE_MS } from '../ops/reprendre-file.mjs'
import { DELAI_FILE_MS } from '../guards/lib/fusionPr.mjs'

const OUTIL = 'build-reprise'

function abandon(msg) {
  console.error(`${OUTIL} — ${msg}`)
  process.exit(1)
}

function chemin(p) {
  if (!existsSync(p)) abandon(`chemin « ${p} » introuvable (déplacé/supprimé ?)`)
  return p
}

/** Le corps rendu et les messages du lanceur, sans rien écrire. */
function rendu() {
  // ── Sources FACTUELLES ───────────────────────────────────────────────────────────────────────────

  const PKG = JSON.parse(readFileSync('package.json', 'utf8'))

  /** Contenu d'un script npm (fail-fast : un script renommé casse ici, pas dans le .md). */
  function script(nom) {
    const v = PKG.scripts?.[nom]
    if (!v) abandon(`script npm « ${nom} » absent de package.json (renommé/supprimé ?)`)
    return v
  }

  // Clés `git config` posées par `postinstall` — dédupliquées sur leur préfixe `<section>.<nom>`.
  const POSTINSTALL = script('postinstall')
  const CONTRAT_TYPESCRIPT = chemin('scripts/guards/contrat-typescript.mjs')
  const PATCH_TYPESCRIPT = chemin(`patches/typescript+${PKG.devDependencies.typescript}.patch`)
  const CYCLE_PATCH_TYPESCRIPT = chemin('patches/README.md')
  if (!POSTINSTALL.startsWith(`node ${CONTRAT_TYPESCRIPT} && `)) {
    abandon('`postinstall` ne vérifie plus le contrat TypeScript avant les réglages Git et les générateurs')
  }
  const CONFIGS = [...new Set([...POSTINSTALL.matchAll(/git config ([\w.-]+)/g)].map((m) => m[1]))]
  if (!CONFIGS.includes('core.hooksPath')) {
    abandon('`postinstall` ne pose plus `core.hooksPath` — le runbook de reprise repose dessus')
  }
  if (!/node scripts\/docs\/build-all\.mjs --code\b/.test(POSTINSTALL)) {
    abandon('`postinstall` ne produit plus les cibles de code (`build-all.mjs --code`) — le runbook de reprise repose dessus')
  }
  /** Pilotes de fusion posés par `postinstall` : nom → MODULE qui les sert. */
  const PILOTES_DE_FUSION = new Map(
    [...POSTINSTALL.matchAll(/git config merge\.([\w-]+)\.driver "node (\S+)/g)].map((m) => [m[1], m[2]]),
  )
  /** Les noms des pilotes servis par `module`. */
  const pilotesDe = (module) => [...PILOTES_DE_FUSION].filter(([, m]) => m === module).map(([nom]) => nom)
  /** Vrai si `c` est une clé `merge.<nom>.driver` ou `.name` d'un pilote servi par `module`. */
  const clePiloteDe = (module) => (c) => {
    const m = /^merge\.([\w-]+)\.(?:driver|name)$/.exec(c)
    return m !== null && PILOTES_DE_FUSION.get(m[1]) === module
  }

  // Hooks Git : les fichiers SANS extension sont ceux que git invoque par nom. La liste est DÉRIVÉE du
  // dossier — un hook posé ou retiré change le runbook sans qu'on touche à ce script. Ce qui est exigé,
  // c'est qu'il y en ait, et que `pre-commit` (le seul qui puisse REFUSER un commit) en soit.
  const HOOKS_GIT = listerDossier(chemin('scripts/git-hooks')).filter((f) => !f.includes('.'))
  if (!HOOKS_GIT.includes('pre-commit')) abandon('hook Git « pre-commit » absent de scripts/git-hooks/')

  // Hooks de session Claude Code déclarés dans `.claude/settings.json` (versionné).
  const HOOKS_SESSION = aplatirHooks(JSON.parse(readFileSync(chemin(SURFACE_CLAUDE), 'utf8')), SURFACE_CLAUDE)

  function hooksDeSession(evenement) {
    const hooks = HOOKS_SESSION.filter((h) => h.phase === evenement)
    if (!hooks.length) abandon(`${SURFACE_CLAUDE} ne déclare plus d'événement « ${evenement} »`)
    return hooks.map((h) => {
      if (!h.script) abandon(`hook « ${evenement} » sans script scripts/hooks/*.mjs : ${h.command}`)
      const script = `scripts/hooks/${h.script}`
      chemin(script)
      return { matcher: h.matcher || '(tous)', script, role: h.statusMessage ?? '' }
    })
  }

  /** Événements de session que la surface Claude déclare, dans l'ordre du fichier ; ces trois-là sont exigés
   *  (`hooksDeSession` abandonne sans eux). Son `SessionStart` porte la mise en
   *  conformité du conteneur distant (#1803) et le suivi de vague (#2132), pas le credo : celui-ci entre
   *  dans le contexte de Claude par l'IMPORT `@.claude/credo.md` en tête de CLAUDE.md, et seule la
   *  surface Codex — qui n'a pas d'import — l'INJECTE (`scripts/agents/compat-core.mjs`, `HOOKS_DE_SESSION`). */
  const EVENEMENTS = [...new Set(['SessionStart', 'PreToolUse', 'PostToolUse', ...HOOKS_SESSION.map((h) => h.phase)])]

  // Workflows GitHub Actions : nom, déclencheurs (`declencheursDe`), portes npm exécutées.

  /** Une invocation `npm` COMPLÈTE : sous-projet (`--prefix <dir>`) optionnel, verbe
   *  (`ci`/`install`/`test`/`audit`/`run <script>`), options longues comprises. */
  const NPM = /\bnpm\s+(?:--prefix\s+\S+\s+)?(?:ci|install|test|audit|run\s+[\w:-]+)(?:\s+--[\w-]+(?:=\S+)?)*/g

  /** Portes `npm` d'un workflow, dédupliquées dans l'ordre de première apparition. Fail-fast : une
   *  occurrence du mot `npm` que `NPM` ne capture pas est une forme inconnue — le compte mentirait. */
  function portesNpm(fichier, texte) {
    const portes = []
    for (const ligne of corpsRun(texte)) {
      const vues = [...ligne.matchAll(NPM)].map((m) => m[0].replace(/\s+/g, ' '))
      const mots = (ligne.match(/\bnpm\b/g) ?? []).length
      if (vues.length !== mots) {
        abandon(
          `.github/workflows/${fichier} : forme d'invocation npm non reconnue — « ${ligne} » (${mots} occurrence(s) de \`npm\`, ${vues.length} capturée(s)). Étendre le motif \`NPM\` de ce script plutôt que laisser le runbook sous-compter ses portes.`,
        )
      }
      for (const v of vues) if (!portes.includes(v)) portes.push(v)
    }
    return portes
  }

  const WORKFLOWS = listerDossier(chemin('.github/workflows')).filter((f) => f.endsWith('.yml')).map((f) => {
    const texte = readFileSync(`.github/workflows/${f}`, 'utf8')
    const nom = (texte.match(/^name:\s*(.+)$/m) ?? [])[1]
    if (!nom) abandon(`.github/workflows/${f} n'a pas de champ « name: »`)
    const declencheurs = declencheursDe(texte, `.github/workflows/${f}`)
    const crons = [...texte.matchAll(/cron:\s*'([^']+)'/g)].map((m) => m[1])
    const portes = portesNpm(f, texte)
    // Comment un rouge de CE workflow est-il vu ? Le registre le DÉCLARE, et sa garde le MESURE sur le
    // YAML (scripts/gates/workflowsDuDepot.mjs, scripts/gates/workflowsDuDepot.test.mjs, #1779).
    const etat = REGISTRE_WORKFLOWS[f]
    if (!etat) {
      abandon(
        `.github/workflows/${f} n'a pas d'entrée au registre des workflows (scripts/gates/workflowsDuDepot.mjs) : ` +
          `donne-lui son état (${Object.keys(ETATS_PORTE).join(', ')}) et sa raison.`,
      )
    }
    return { fichier: f, nom, declencheurs, crons, portes, etat: etat.etat, raison: etat.raison }
  })

  function workflow(fichier) {
    const w = WORKFLOWS.find((x) => x.fichier === fichier)
    if (!w) abandon(`.github/workflows/${fichier} introuvable (renommé/supprimé ?)`)
    return w
  }

  // Motifs de `.gitignore` — le tableau des non-versionnés est keyé dessus (fail-fast si un motif
  // disparaît : le runbook cesserait de décrire l'arbre réel).
  const IGNORES = readFileSync(chemin('.gitignore'), 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))

  function motif(m) {
    if (!IGNORES.includes(m)) abandon(`motif « ${m} » absent de .gitignore (le runbook le décrit encore)`)
    return m
  }

  const WORKERS = maxWorkersMono(Infinity)

  // Comptes d'inventaire du clone.
  const NB_GUARD_LIBS = listerDossier(chemin('scripts/guards/lib')).filter(estModule).length
  const NB_HOOKS_SESSION = listerDossier(chemin('scripts/hooks')).filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs')).length
  /** Scripts de `scripts/hooks/` que la surface Claude DÉCLARE. Le dossier en porte davantage : une
   *  lib importée par un hook n'est pas un hook, et un hook propre à Codex n'est déclaré que là-bas
   *  (`scripts/agents/compat-core.mjs`, `HOOKS_DE_SESSION`). Compter les FICHIERS en disant
   *  « déclarés » faisait mentir cet inventaire. */
  const NB_HOOKS_DECLARES = new Set(EVENEMENTS.flatMap((e) => hooksDeSession(e).map((h) => h.script))).size
  const NB_DEFS = modulesDeDefs(chemin('src/data/schemas/defs')).length
  const NB_DEFS_SCENES = listerDossier(chemin('src/data/schemas/defs-scenes')).filter((f) => f.endsWith('.ts')).length
  const NB_DATA_JSON = listerDossier(chemin('src/data')).filter((f) => f.endsWith('.json')).length
  const ART_REF = listerDossier(chemin('scripts/art-ref')).filter((f) => f.endsWith('.py'))

  const CANARI = workflow('canari.yml')
  const CI = workflow(PORTE)
  const DEPLOY = workflow('deploy.yml')

  const listeCode = (xs) => xs.map((x) => `\`${x}\``).join(', ')

  // ── Gates et livraison : DÉRIVÉ du code, jamais recopié ──────────────────────────────────────────
  // Le régime de livraison, le plan des gates et la recette du lock vivaient en prose dans CLAUDE.md,
  // donc ils y mentaient dès que le code bougeait. Ici, chaque fait a sa source exécutable :
  // `scripts/gates/toutes.mjs` (plan et options), `scripts/guards/lib/npmLockHoisted.mjs` (recette du
  // lock), `scripts/git-hooks/pre-push.mjs` (le régime), `.github/workflows/ci.yml` (les lanes, un job
  // par lane). Aucune MESURE de durée n'est reprise : chaque run du lanceur la remesure.

  const SRC_GATES = readFileSync(chemin('scripts/gates/toutes.mjs'), 'utf8')
  const SRC_PREPUSH = readFileSync(chemin('scripts/git-hooks/pre-push.mjs'), 'utf8')

  /** Options de `npm run gates`, DÉRIVÉES du lanceur : `argv.includes` (drapeau) ET `argv.indexOf`
   *  (option à valeur, comme `--gates a,b`) — ne lire que le premier en oubliait la moitié. */
  const OPTIONS_GATES = [...new Set(
    [...SRC_GATES.matchAll(/argv\.(?:includes|indexOf)\('(--[\w-]+)'\)/g)].map((m) => m[1]),
  )].sort()
  if (!OPTIONS_GATES.length) abandon('scripts/gates/toutes.mjs ne lit plus aucune option `--x` — le runbook en annonce')

  /** Variable qui borne la suite pendant les lanes (nommée par le lanceur lui-même). */
  const BORNE_SUITE = (SRC_GATES.match(/\bWFRP_[A-Z_]+COEURS\b/) ?? [])[0]
  if (!BORNE_SUITE) abandon('scripts/gates/toutes.mjs ne borne plus la suite par une variable `WFRP_*COEURS`')

  /** Nombre de refus que le hook `pre-push` NOMME — lu au hook, jamais recopié. */
  const NB_REFUS_PREPUSH = (SRC_PREPUSH.match(/^\/\/\s+\d\.\s/gm) ?? []).length
  if (!NB_REFUS_PREPUSH) abandon('scripts/git-hooks/pre-push.mjs ne numérote plus ses refus')

  /** Version de npm exigée pour régénérer le lock — lue DANS la recette, jamais écrite deux fois.
   *  Le module est aussi LU sur disque, pour que les sources mesurées du doc le couvrent. */
  readFileSync(chemin('scripts/guards/lib/npmLockHoisted.mjs'), 'utf8')
  const NPM_LOCK = (REGEN_RECIPE.match(/npm@[\d.]+/) ?? [])[0]
  if (!NPM_LOCK) abandon('REGEN_RECIPE (npmLockHoisted.mjs) ne nomme plus de version de npm')

  // Le classement du push (#1738) est DÉRIVÉ, jamais recopié : `lit` (ECRIT_LU) décide, la liste
  // `DOCUMENTAIRE` (classerPush.mjs) est la référence, et `ci.yml` porte la condition par step.
  const GATES_CI = gatesDeCi({ cwd: chemin('.') })
  const SAUTABLES = gatesSautables({ gates: GATES_CI, ecritLu: ECRIT_LU })
  const GATES_TOUJOURS = GATES_CI.filter((g) => !SAUTABLES.has(g.nom)).map((g) => g.nom)
  const NB_GATES_TOUJOURS = GATES_TOUJOURS.length
  const NB_GATES_SAUTABLES = SAUTABLES.size

  const LANES_CI = lanesDeCi(GATES_CI)
  const lignesLanes = LANES_CI.map((l) => `| \`${l.nom}\` | ${listeCode(l.gates)} |`).join('\n')
  const NB_GATES_CLASSEES = LANES_CI.reduce((n, l) => n + l.gates.length, 0)
  const NB_GATES_MESUREES = Object.keys(ECRIT_LU).length
  /** Écrivain = gate qui écrit à chaque run (`ecrit`) OU qui PEUT écrire, porte nommée (`ecritFerme`). */
  const NB_ECRIVAINS = Object.values(ECRIT_LU).filter(
    (v) => (v.ecrit ?? []).length || Object.keys(v.ecritFerme ?? {}).length,
  ).length

  // ── Rendu ────────────────────────────────────────────────────────────────────────────────────────

  /** Familles de mécanismes posés par `postinstall` : le PRÉDICAT est dérivé des clés `git config`
   *  réellement posées, le texte est ÉDITORIAL. Une clé sans famille déclarée casse ici, nominativement
   *  — plutôt qu'un compte en dur qui mentirait au premier réglage ajouté. */
  const FAMILLES_POSTINSTALL = [
    {
      porte: (c) => c === 'core.hooksPath',
      texte: () =>
        `\`core.hooksPath\` → \`scripts/git-hooks\` : les hooks ${listeCode(HOOKS_GIT)} ne tournent plus. Le
   \`pre-commit\` REFUSE au nom de l'intégrité (arbre imbriqué, lock npm amputé, fins de ligne) et
    AVERTIT sur la forme, que la CI refuse ; les tests du périmètre se jouent à la main
    (\`npm run test:perimetre\`). Avant le commit, \`npm run porte:essai\` rend à blanc les refus à
    venir. \`post-checkout\`,
    \`post-merge\` et \`post-rewrite\` lisent d'abord la plage Git reçue. \`post-commit\` traite les
    commits de fusion résolus manuellement, depuis l'ancien HEAD du reflog vers le nouveau HEAD ;
    un amend du seul message ne réinstalle rien. Un reflog absent impose la réparation conservatrice
    annoncée ; un commit ordinaire ne lance aucun équipement. Un lockfile modifié impose
    \`npm ci\` dans sa racine (racine ou \`server/\`) avant toute génération ; un échec nomme la
    réparation à rejouer et arrête les générations, sans annuler la fusion déjà effectuée. Les docs
    se régénèrent uniquement lorsque leur attestation est périmée. La passe \`--perimes\` consulte
    chaque certificat au rang du registre canonique, puis renouvelle sa vue après écriture : une
    sortie identique laisse son lecteur frais. L'attestation couvre aussi la clôture des imports des
    outils de génération, de mesure et de certification. La plage Git décide de l'équipement npm ;
    les sources, sondes, listings, sorties et outils mesurés décident des générations. Tous les modes
    d'écriture, code compris, mesurent et certifient ; une fusion déjà attestée ne rejoue
    aucun générateur lors du commit de fusion. Un commit ordinaire examine aussi l'attestation de
    l'arbre courant, sans équipement npm. Un arbre neuf conserve sa consigne d'équipement.
    Une préparation illisible ou une certification impossible arrête la passe en erreur avant
    le générateur suivant ; une source ou un outil changé pendant la passe invalide son attestation.
    Chaque étape annonce début, fin et durée. La fermeture des issues suit la PUBLICATION : job
   \`fermetures\` de
   \`.github/workflows/fermetures.yml\`, sur chaque push de \`main\` dont les checks requis sont verts, qui joue
   \`${script('ops:fermer')} --rattraper <before>..<sha>\` : la base recule jusqu'à la dernière course
   réussie de ce workflow (\`baseDeLaPlage\`, #2155).`,
    },
    {
      module: 'scripts/git-hooks/merge-stocks.mjs',
      texte: (module) =>
        `Le pilote de fusion des stocks de sites (${listeCode(pilotesDe(module))}), déclaré par
   \`.gitattributes\` et servi par \`${module}\` : fusion par groupe de site ; sans lui, deux soldes
   de groupes disjoints d'un même stock rouvrent un conflit. Le serveur (GitHub) n'exécute aucun pilote
   de fusion : une PR en conflit se reprend par le train (étape \`file\`, #2525). Tous les stocks se
   régénèrent par \`npm run stocks:regen\`, un seul par
   \`npx tsx scripts/guards/lib/regenStock.mts <module qui mesure>\`, jamais par \`docs:build\`.`,
    },
    {
      module: 'scripts/git-hooks/merge-imports.mjs',
      texte: (module) =>
        `Le pilote de fusion des imports (${listeCode(pilotesDe(module))}), déclaré par
   \`.gitattributes\` pour les modules de code et servi par \`${module}\` : un bloc en conflit fait
   seulement de déclarations \`import\` / \`export\` se fusionne par ensemble ; sans lui, deux
   chantiers qui ajoutent chacun un import au même endroit rouvrent un conflit à la fusion locale.`,
    },
    {
      module: 'scripts/git-hooks/merge-cles.mjs',
      texte: (module) =>
        `Le pilote de fusion des listes de mots (${listeCode(pilotesDe(module))}), déclaré par
   \`.gitattributes\` et servi par \`${module}\` : un bloc en conflit fait seulement d'entrées se
   fusionne par clé.`,
    },
  ].map((f) => ({ ...f, porte: f.porte ?? clePiloteDe(f.module) }))
  for (const c of CONFIGS) {
    if (!FAMILLES_POSTINSTALL.some((f) => f.porte(c))) {
      abandon(
        `clé \`git config ${c}\` posée par postinstall sans famille déclarée dans ce script — la classer dans \`FAMILLES_POSTINSTALL\` avant que le runbook n'annonce un compte faux`,
      )
    }
  }
  const FAMILLES = FAMILLES_POSTINSTALL.filter((f) => CONFIGS.some(f.porte))
  const lignesFamilles = FAMILLES.map((f, i) => `${i + 1}. ${f.texte(f.module)}`).join('\n')

  /** Une porte vise le sous-projet `server/` sous DEUX formes : l'invocation directe
   *  (`npm --prefix server ci`) et le script racine qui la délègue (`npm run server:<x>` — package.json
   *  `server:typecheck` = `npm --prefix server run typecheck`). Ne lire que la première faisait
   *  sous-compter le bucket, qui annonçait alors 1 porte là où le canari en joue deux. */
  const VISE_SERVEUR = /--prefix\s+server\b|\brun\s+server:/
  const PORTES_SERVEUR = CANARI.portes.filter((p) => VISE_SERVEUR.test(p))

  const lignesHooksSession = EVENEMENTS.flatMap((e) =>
    hooksDeSession(e).map(
      (h) => `| \`${e}\` | ${h.matcher.replaceAll('|', ' \\| ')} | \`${h.script}\` | ${h.role} |`,
    ),
  ).join('\n')

  const lignesWorkflows = WORKFLOWS.map(
    (w) =>
      `| \`.github/workflows/${w.fichier}\` | ${w.nom} | ${w.declencheurs.join(', ')}${
        w.crons.length ? ` (cron \`${w.crons.join('`, `')}\`)` : ''
      } | **${w.etat}** — ${w.raison} |`,
  ).join('\n')

  const lignesEtatsPorte = Object.entries(ETATS_PORTE)
    .map(([etat, definition]) => `- **${etat}** — ${definition}`)
    .join('\n')

  /** Non-versionnés : motif de `.gitignore` (DÉRIVÉ) × pourquoi/regénération (ÉDITORIAL). */
  const NON_VERSIONNES = [
    {
      quoi: `PDFs de \`Source/*.pdf\` (\`${motif('*.pdf')}\`)`,
      pourquoi: 'droits Cubicle 7, taille (limite GitHub 100 Mo/fichier)',
      acces:
        'conservés LOCALEMENT ; ré-extraction via `bash scripts/raw/reextract-all.sh <id>…` (Marker, staging `Source/_marker/split/`, **ne promeut pas** — revue manuelle avant d\'écraser `Source/`)',
    },
    {
      quoi: `Staging Marker (\`${motif('Source/_marker/')}\`)`,
      pourquoi: 'intermédiaire de pipeline ; seuls les chapitres curés `Source/<Livre>/NN - *.md` sont committés',
      acces: 'régénéré par le pipeline `scripts/raw/marker-*`',
    },
    {
      quoi: `Images extraites des PDF (\`${motif('/art-ref/')}\`)`,
      pourquoi: 'droits Cubicle 7, ce sont des sorties ; le pipeline lui-même reste tracké sous `scripts/art-ref/`',
      acces: `régénérables via ${listeCode(ART_REF.map((f) => `scripts/art-ref/${f}`))} + les PDFs locaux`,
    },
    {
      quoi: `Sorties de QC (\`${motif('public/qc/*')}\`)`,
      pourquoi: 'planches de revue régénérables — pas du source',
      acces: `régénérables par les scripts \`scripts/qc/\` ; deux exceptions restent VERSIONNÉES : \`${motif('!public/qc/baseline-affine/')}\` (baseline affine, #1176 C3) et \`${motif('!public/qc/soldes/')}\` (les captures que cite le champ \`capture:\` d'un solde — la porte \`verifierCapture\` de \`scripts/git-hooks/porte-du-commit.mjs\` refuse une capture ignorée par git)`,
    },
    {
      quoi: `Réglages Claude Code personnels (\`${motif('.claude/*')}\`)`,
      pourquoi: 'environnement local',
      acces: `exceptions VERSIONNÉES : ${listeCode(
        IGNORES.filter((l) => l.startsWith('!.claude/')).map((l) => l.slice(1)),
      )}`,
    },
  ]

  const lignesNonVersionnes = NON_VERSIONNES.map((n) => `| ${n.quoi} | ${n.pourquoi} | ${n.acces} |`).join('\n')

  const out = `# Reprise après pause

> ⚠️ Fichier GÉNÉRÉ par \`node scripts/docs/build-reprise.mjs\` (\`npm run docs:reprise\`) — NE PAS ÉDITER À LA MAIN.

**Périmètre mesuré / angles morts** — la part FACTUELLE est lue aux fichiers réels : scripts npm et
leur contenu (\`package.json\`), clés \`git config\` posées par \`postinstall\`, hooks Git présents sous
\`scripts/git-hooks/\`, hooks de session déclarés dans \`.claude/settings.json\`, workflows de
\`.github/workflows/\` (nom, déclencheurs, portes \`npm\` exécutées — lues aux corps \`run:\`, forme
inline ET blocs \`run: |\`, \`--prefix\` et \`audit\`/\`ci\` compris ; une forme d'invocation npm inconnue
y fait ÉCHOUER le script plutôt que sous-compter), motifs de \`.gitignore\`, plafond de
workers calculé par \`maxWorkersMono\` (\`scripts/test/partition.mjs\`). Un renommage
casse ce script au lieu de laisser le \`.md\` mentir. **Angles morts** : ce runbook ne mesure PAS
l'état de la machine (auth \`gh\`, PDFs présents, compte Cloudflare) — il dit où ça vit, pas si c'est
là ; une invocation \`npm\` posée AILLEURS que dans un corps \`run:\` (action composite \`uses:\`, script
appelé par une étape) reste hors mesure ; les motivations (« pourquoi ce fichier n'est pas versionné »), la cadence d'archivage et les
conseils de vérification sont de l'ÉDITORIAL fixé dans le script, non re-dérivé à chaque run ; les
secrets d'Actions ne sont pas lisibles depuis le dépôt (leur nom seul est cité).

Référence vivante : que faire pour repartir de zéro (nouvelle machine, clone frais) après une
longue pause. Chaque chemin/symbole cité existe dans le repo — vérifié via \`npm run docs:check\`.

## 1. Redémarrage code (clone nu → jeu qui tourne)

\`\`\`bash
git clone <url> && cd Game
npm install     # vérifie le contrat TypeScript, pose ${CONFIGS.length} réglages git et produit les cibles de code (script "postinstall" de package.json)
npm test        # suite du noyau et des hôtes, processus Vitest Node
npm run godot:ouvrir # jeu Godot local
\`\`\`

**Chantier et publication.** \`npm run ops:chantier -- <N>\` (\`${script('ops:chantier')}\`) ouvre le
chantier du ticket \`<N>\` depuis n'importe quel worktree du dépôt (le chantier se pose à côté de
l'arbre principal) : il pose le worktree lié \`.wt-<N>\` sur \`origin/main\`, crée la branche
\`chantier/<N>\`, y joue \`npm ci\` et imprime le port dev dérivé. L’équipement final copie les docs
Markdown dérivés depuis le principal lorsque le certificat du producteur est valide dans les deux
arbres. La copie vérifie la constance de chaque HEAD et la concordance de l’outillage des arbres
avec le lanceur. Chaque générateur porte son certificat local dans \`docs/.cache/docs-fraicheur.json\`
avec les fichiers réellement lus, les listings réellement parcourus, les requêtes Git, les sondes
de présence et les sorties. Un certificat absent ou incomplet laisse les autres docs frais
copiables. Les certificats locaux du code produit par \`npm ci\` sont conservés. Le code
n'est jamais copié. La finalisation \`docs:build --perimes\` examine la
fraîcheur au rang, y compris après une copie impossible ou interrompue, avec sa raison. Les modes
sélectifs conservent les autres mesures et certificats. Un générateur rouge perd son seul certificat
avant écriture ; une génération réussie reçoit sa nouvelle preuve. La certification exige des sources
stables pendant la génération et au contrôle final. Les captures temporaires vivent dans
\`docs/.cache/lectures/<PID>\`. Un export sans dépôt Git capture l'arbre physique, en excluant
\`node_modules\` et \`docs/.cache\` ; un marqueur \`.git\` défectueux refuse la certification.
Une sélection de code vide n'écrit rien. \`docs:check\` rejoue toujours les générateurs et
vérificateurs, sans écrire de preuve ni modifier les docs. \`npm run ops:publier -- --detache\`
(\`${script('ops:publier')}\`) joue ensuite le train de publication ENTIER depuis ce worktree, détaché
du harnais. Le train capture la tête committée dans un worktree détaché isolé, installe ses dépendances par \`npm ci\` et y exécute les imports, générateurs et étapes. Le WIP, l’index, HEAD et la branche locale du codeur restent intacts. La ref distante reste la branche de chantier originale ; son SHA est capturé avant fetch et sert de bail explicite à chaque push. Une avance concurrente est refusée. Le journal de l’arbre source porte les SHA demandé et publié ainsi que le snapshot, repris par \`--reprendre\` tant que le train n’est pas soldé. Un verrou par branche sérialise les trains ; le snapshot n’est retiré sans forcer qu’après fusion constatée. Une nouvelle tête peut remplacer un train arrêté : son journal est archivé et son snapshot conservé. Si l’ancienne tête publiée porte des commits absents du correctif, le train les fusionne dans le nouveau snapshot avant la finalisation et le push, sous le bail capturé ; une avance distante étrangère reste refusée. \`--etapes\` et \`--veiller\` ne créent aucun snapshot. Le lanceur imprime son \`pid\`, son \`log\` et sa \`veille\` : la commande exacte, COMPOSITE
(\`node <racine>/scripts/ops/publier.mjs --veiller <run>; node <racine>/scripts/ops/publier.mjs --veiller <run> --constat\`),
qui SUIT ce run jusqu'au verdict — elle lit le journal JSON, émet une ligne par transition d'étape, finit sur
la ligne \`PUBLICATION:\` et sort en 0 (vert), 1 (rouge) ou sur un code nommé (indéterminée, arrêt moteur,
borne dépassée), jamais 127 : une veille tuée, son \`--constat\` reprend depuis la dernière transition du
journal et rend le code du verdict. Un train mort sans verdict est CONSTATÉ au journal par sa veille ou par le
prochain \`ops:publier\` : mort en \`fin\`, la publication est verte (\`INTERROMPUE\`, avec la mesure du
principal). C'est la seule veille d'un train : jamais un filtre du log texte écrit à la main. Chaque ligne
porte le numéro \`#<seq>\` de sa transition ; une veille interrompue se RÉ-ARME par
\`… --veiller <run> --depuis <dernier seq lu>; … --veiller <run> --constat\`, sans rien ré-émettre, et sa
borne court depuis le LANCEMENT du run. La CI d'une
branche poussée s'attend de même, en fond : \`npm run ops:ci -- --attendre [<sha>]\` (\`${script('ops:ci')}\`)
attend la course \`CI\` du sha poussé et sort sur son verdict, un code par verdict (verte 0, rouge 1, annulée,
absente, borne dépassée), en nommant sur un rouge les tests en échec de chaque job rouge ; \`--echecs <run>\`
rend cette extraction pour une course nommée. Le train POUSSE la branche
de chantier et ouvre sa PR vers \`main\` à l’étape \`pr\`. L’étape \`file\` attend que la course de branche de la tête soit verte, donc conclue \`success\` (\`verdictJuge\`), et que GitHub ait jugé sa fusionnabilité (\`mergeable_state\` connu), avant d’ARMER l’auto-merge. Une PR entrée en file avant l’un ou l’autre en ressort en \`INVALID_MERGE_COMMIT\` sans course (#5103, #5037), et une course de branche rouge n’arme rien. \`ops:ruleset\` active \`allow_auto_merge: true\` sur le dépôt.

Sur le poste, le train utilise \`gh pr merge --auto --match-head-commit <sha>\` et, après un refus explicite journalisé, \`enqueuePullRequest\`. En session distante Claude Code, il lit la PR par REST et arme l’auto-merge par \`PUT /repos/{owner}/{repo}/pulls/{n}/ccr/auto_merge\`, en vérifiant la tête juste avant et après la demande. Le suivi distant observe les courses \`merge_group\` de la PR lorsque l’API REST masque l’entrée de file. La FILE DE FUSION du serveur juge la PR sur son commit de file et la fusionne, et le train attend cette fusion (borné par \`--file-timeout-min\`). L'étape \`file\`
journalise le compte fourni par l’API. Une course de branche ANNULÉE s'attend, sa relance appartenant à
la reprise serveur, jusqu'à son ${PLAFOND_RELANCES}ᵉ essai, où le train rend la main avec le geste
\`gh run rerun <id> --failed\`. Aucun rebase : l'étape \`file\` reprend une PR par une FUSION
d'\`origin/main\` dans la branche, une fois, si elle est en CONFLIT avec la base (vu sur la PR avant la
demande, ou relu après un refus de la demande) ou éjectée de la file par une course rouge qui lui est
ATTRIBUÉE ; sa finalisation régénère alors les stocks de sites (\`npm run stocks:regen\`) et les commet
(\`chore(stocks)\`, #2525). La même finalisation passe en préflight avant le refus de saleté : une fusion
manuelle d'un lot amorcé se reprend sans nouvelle fusion. Les miroirs de configuration seuls sont commis ;
une sortie par clé doit conserver le reste de son texte de HEAD. La base finalisée évite de remesurer les
stocks à chaque reprise ; un stock resali reste contrôlé. Un refus sans conflit reste rouge ; une PR éjectée par une course de file
ANNULÉE sans job rouge se redemande sur la même tête, sans fusion, dans la même borne ; un run neuf rotationne le log
précédent en \`<branche>.<AAAAMMJJ-HHMMSS>.log\` (péremption 7 jours) — ce n'est pas une archive, le
\`npm ci\` d'\`ops:chantier\` efface \`node_modules/.cache/\`.

**Reprise serveur de file.** Le workflow \`reprise-file.yml\` lit exclusivement le code de \`main\`. Il ne met jamais de PR en file : sous \`GITHUB_TOKEN\`, une entrée ne déclenche pas de workflow \`merge_group\` ([documentation GitHub](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow)). Une PR armée est observée sans alerte ; seule une PR verte du train non armée et hors file est nommée avec le geste \`npm run ops:publier -- --detache\`, une seule fois par PR et tête. Le lecteur partagé avec le train local contrôle la tête publiée et l’entrée GraphQL. Le refus terminal du cas #2499 vise uniquement une entrée \`AWAITING_CHECKS\` enfilée par \`github-actions\` qui a atteint le seuil de ${DELAI_FILE_MS / 60_000} minutes sans course CI \`merge_group\` pour sa tête de groupe et dont l’identité est confirmée à la relecture. Une entrée capable de déclencher une course reste observée au-delà de ce seuil, même si sa CI apparaît plus tard. La veille locale poursuit l’observation dans la borne \`--file-timeout-min\`. Une lecture refusée ou non exhaustive reste indéterminée. Une course de branche annulée, sans job rouge, est relancée par \`rerun-failed-jobs\` ${DELAI_RELANCE_MS / 60_000} minutes après sa dernière mise à jour ; à son ${PLAFOND_RELANCES}ᵉ essai, le geste devient \`gh run rerun <id> --failed\`. Une course rouge reste ignorée. Les commentaires sur la PR et ses tickets cités portent le SHA et le run/attempt ; les relances sont dédupliquées par course et essai. La réconciliation toutes les 10 minutes couvre les PR ouvertes après la CI et les courses annulées. La sonde \`node scripts/ops/reprendre-file.mjs --lecture-seule\` lit ces états sans relancer ni commenter.

**Suivi de vague.** Toute reprise (compaction, lendemain, pause) commence par RELIRE
\`.git/suivi/<N>.json\`, le suivi de l'épique \`<N>\` : seule source du plan et du prochain geste, il vit
dans le répertoire git COMMUN, hors versionnement — un clone frais ne l'a pas. Il ne s'écrit que par
\`npm run ops:suivi -- <N> --<geste> …\` (\`${script('ops:suivi')}\`) ou l'outil du mod \`harnais\` ;
\`-- <N>\` en imprime la situation, \`-- <N> --rendu\` le suivi entier, \`-- <N> --mesurer\` mesure
branche, avance et état d'issue de chaque ticket dans \`<N>.mesure.json\`, \`-- <N> --creer <titre>\` pose le
suivi d'une vague neuve, et sans \`<N>\` il liste les suivis présents. À la relecture, le suivi est CONFRONTÉ à
sa mesure : une mesure absente, périmée ou d'une autre portée, et chaque anomalie (ticket fermé, chantier
qu'aucun suivi ne nomme…), se disent en tête ; sous Claude, le mod relance la mesure, sous Codex
\`-- <N> --mesurer\` le fait à la main.

\`ops:chantier\` annonce le fetch, la création du worktree et chaque équipement avant de les
lancer ; \`ops:suivi -- <N> --mesurer\` annonce chaque geste de sa mesure, puis imprime son profil final. Ces
annonces portent début, fin et durée sur stderr ; la sortie des équipements reste visible.
Lors du \`post-checkout\` initial d'un worktree (ancien SHA de quarante zéros et mesure absente),
le hook annonce cet équipement requis et laisse \`ops:chantier\` le jouer une seule fois.

L’outil de chantier affiche le port historique dérivé du worktree (5174–5272 pour un arbre lié).
Le serveur de l’export Godot choisit un port libre et affiche son URL au démarrage.

\`npm install\` déclenche le script \`postinstall\`, qui joue d'abord \`${CONTRAT_TYPESCRIPT}\` :
version exacte, application de \`${PATCH_TYPESCRIPT}\`, puis vérification du contrat UTF-16 natif
(texte, littéraux, positions et diagnostics). Le cycle de mise à jour et de retrait du correctif
est décrit dans \`${CYCLE_PATCH_TYPESCRIPT}\`. Il pose ensuite : ${listeCode(CONFIGS)} ; puis il produit les
cibles de CODE, jamais commitées (\`npm run gen\`, #2203) — les docs dérivés, eux, se produisent par
\`npm run docs:build\`.

**Sans ce postinstall, ${FAMILLES.length} familles de mécanismes Git sont MORTES.**

${lignesFamilles}

La suite (\`${script('test')}\`) lance un processus Vitest Node avec jusqu’à ${WORKERS} workers. Les
cœurs servis sont bornés par la mémoire DISPONIBLE au lancement (\`capacite\`) : autant de workers que
la mémoire en porte, à l'empreinte d'un worker de son régime (\`EMPREINTES_WORKER_MO\`, \`--regime\` de
\`scripts/test/run.mjs\`), avec refus sous le minimum empirique de \`MINIMUM_WORKERS\` quand les cœurs et les fichiers nommés (\`fichiersNommes\`) le permettent ; une réserve
(\`PARENT_MO\`) déduite par processus Vitest. Les variables
d'environnement \`WFRP_TEST_COEURS\` et \`WFRP_TEST_MEMOIRE_MO\` forcent ces deux mesures pour éprouver les limites d’admission.

Le périmètre Node utilise \`paquetsDeLancement\` : chemins triés, durées séquentielles estimées sous le plafond
de ${PLAFOND_PAQUET_NODE_MS / 60_000} minutes par paquet, hors du budget, puis limite d'argv. Une durée inconnue, nulle ou trop longue reste seule.
Plan et exécution partagent ces paquets ; leurs parents s'enchaînent, chacun avec son surcoût. Les profils
de \`profilsDuLancement\` identifient les acquisitions estimées sur un worker ; l'admission mémoire fraîche
reste souveraine. \`lancerNodeMesure\` rend la concurrence réellement servie pour apprendre le surcoût.
Chaque paquet achevé conserve immédiatement ses profils, durées et verdict, même si le suivant est
interrompu ; une acquisition est une exécution utile, jamais rejouée pour acquérir son profil.

\`src/data/*.json\` (${NB_DATA_JSON} fichiers) est la **SOURCE app-owned** : rien à régénérer après le clone.

Le canari (\`.github/workflows/canari.yml\`, ${CANARI.declencheurs.join(' + ')}, cron
\`${CANARI.crons.join('`, `')}\`) rejoue exactement ce chemin en CI, sur un runner propre, en
${CANARI.portes.length} portes :

${CANARI.portes.map((p) => `- \`${p}\``).join('\n')}

${
    PORTES_SERVEUR.length
      ? `Dont ${PORTES_SERVEUR.length} porte${PORTES_SERVEUR.length > 1 ? 's' : ''} sur le sous-projet \`server/\` (relay coop) :
${listeCode(PORTES_SERVEUR)} — son \`node_modules\` et son typecheck sont indépendants de ceux de la
racine, un clone frais doit les poser AUSSI.

`
      : ''
  }Son step de résumé poste le rapport en commentaire sur l'issue \`canari\` la plus ANCIENNE encore
ouverte — il n'en crée une que s'il n'y en a aucune, et la FERME quand toutes les mesures sont vertes.
C'est le signal qu'un geste manuel a dévié de ce que \`npm install\` pose seul.

## 2. Ce que le clone CONTIENT

- \`${chemin('Source')}/\` — texte des livres en \`.md\`, **citable** (réfs \`LDB <chap> l.<ligne>\`).
- \`src/data/\` — données app-owned (${NB_DATA_JSON} fichiers JSON commités, éditables au Compendium).
- Les gardes de données : ${NB_GUARD_LIBS} fichiers de script (déclarations de types comprises)
  sous \`scripts/guards/lib/\` (dont \`scripts/guards/lib/commentPoison.mjs\`,
  \`scripts/guards/lib/emojiAffordance.mjs\`, \`scripts/guards/lib/hardcode.mjs\`,
  \`scripts/guards/lib/labelLogic.mjs\`).
- Les gardes de SESSION : ${NB_HOOKS_DECLARES} scripts déclarés dans \`.claude/settings.json\`
  (versionné), sur ${NB_HOOKS_SESSION} fichiers \`.mjs\` hors test sous \`scripts/hooks/\` — détail au § 5.
- Les schémas de données : \`src/data/schemas/\` (\`src/data/schemas/types.ts\`,
  \`src/data/schemas/validate.ts\`, \`src/data/schemas/_registry.generated.ts\`,
  \`src/data/schemas/_ids.generated.ts\` (les types des ids), \`src/data/schemas/_catalogue.generated.ts\`,
  \`src/data/schemas/grammaire/\` — le vocabulaire partagé —
  \`src/data/schemas/defs/\` : ${NB_DEFS} fichiers, un par catalogue, et
  \`src/data/schemas/defs-scenes/\` : ${NB_DEFS_SCENES} fichiers pour les documents de scène).
- \`scripts/art-ref/\` — le PIPELINE d'extraction d'images (${listeCode(ART_REF)}) : le code est
  tracké, ses SORTIES (images) ne le sont pas (§ 3).

## 3. Ce que le clone NE contient PAS — et où ça vit

| Non-versionné | Pourquoi (\`.gitignore\`) | Régénération / accès |
|---|---|---|
${lignesNonVersionnes}

Ne sont pas non plus dans le clone, parce que ce ne sont pas des fichiers :

- **Compte Cloudflare du relay coop** — URL de prod dans \`src/hote/coop/page.ts\` (\`RELAY_URL_PROD\`) ;
  redéployable via \`npm run relay:deploy\` (\`${script('relay:deploy')}\`).
- **Publication du jeu** — workflow \`.github/workflows/deploy.yml\` (« ${DEPLOY.nom} »,
  ${DEPLOY.declencheurs.join(', ')}) ; il build le COMMIT de la ref lancée sur un runner propre et le publie pour sa
  cible : \`jeu\` (prod, jeu web, dossier \`jeu/\` de \`cgauche/cgauche.github.io\`) ou \`dev\` (test, export Web
  de l'hôte Godot, dépôt \`cgauche/dev\`). Secrets Actions \`PROD_DEPLOY_KEY\` et \`DEV_DEPLOY_KEY\` (deploy keys
  SSH) requis côté dépôt ; aucun clone local des dépôts publiés nécessaire.
- **Auth \`gh\` (CLI GitHub)** — credentials locales, nécessaires aux commandes \`gh\` manuelles et aux
  gestes \`ops:*\` joués à la main (\`${script('ops:fermer')}\`, \`${script('ops:fermetures-non-citees')}\`).
  La fermeture des issues tourne en CI (job \`fermetures\`, \`GITHUB_TOKEN\`), comme l'export hebdomadaire.

## 4. Archivage des non-versionnés

Cadence recommandée : **à chaque nouveau livre importé** (PDF + art-ref associé), archiver vers
un stockage externe (l'utilisateur y consolide déjà les PDFs sources).

\`\`\`powershell
Compress-Archive -Path "Source\\*.pdf","art-ref" -DestinationPath "<stockage-externe>\\game-sources-$(Get-Date -Format yyyy-MM-dd).zip"
\`\`\`

Adapter \`<stockage-externe>\` (disque externe, cloud perso) — cette commande ne fait QUE lire
les non-versionnés locaux, elle ne touche pas au repo.

## 5. Portes de qualité — où elles vivent, comment vérifier qu'elles tournent

**Hooks Git locaux** (${listeCode(HOOKS_GIT)}) : posés par \`npm install\` via \`core.hooksPath\`.
Vérifier : \`git config core.hooksPath\` doit répondre \`scripts/git-hooks\`. Si vide → hooks MORTS,
refaire \`npm install\`.

**Essai à blanc** : \`npm run porte:essai -- [--message <fichier>] [--index]\` (\`scripts/git-hooks/essai.mjs\`)
appelle les juges du \`pre-commit\`, du \`commit-msg\` (comptes et soldes compris), du \`pre-push\`, de l'état local
du préflight de \`ops:publier\`, de la publication, de la couverture \`ECRIT_LU\`, le banc des écrivains et le plan
du périmètre. Son message synthétisé ferme chaque solde de l'image ; un \`--message\` fourni n'est pas complété,
et les soldes qu'il ne ferme pas sont une note. Il juge le diff
indexé et non indexé, ou l'index seul sous \`--index\`. Il n'écrit ni l'index, ni HEAD, ni aucune ref. Il liste
les refus à venir porte par porte et sort en 1 s'il en existe un. Sans \`--message\`, il imprime le message
qu'il a synthétisé.

**Hooks de session Claude Code** (mise en conformité au démarrage, gardes anti-dérive à l'écriture), déclarés dans
\`.claude/settings.json\` :

| Événement | Déclencheur (matcher) | Script | Rôle |
|---|---|---|---|
${lignesHooksSession}

**CI GitHub Actions** :

| Fichier | Nom | Déclencheurs | État |
|---|---|---|---|
${lignesWorkflows}

La colonne « État » vient du registre \`scripts/gates/workflowsDuDepot.mjs\`, et chaque état y est
MESURÉ sur le YAML (garde \`scripts/gates/workflowsDuDepot.test.mjs\`) :

${lignesEtatsPorte}

Vérifier qu'elles tournent : onglet Actions du dépôt, ou \`gh run list --workflow=canari.yml\`. LA
PORTE est \`.github/workflows/ci.yml\` (« ${CI.nom} », ${CI.declencheurs.join(', ')}). Elle exécute
les courses de branche et de file décrites ci-dessous. Le verdict de la course de file autorise
l'intégration dans \`main\`. Le prologue classe le push (\`scripts/gates/classerPush.mjs\`) : il est
documentaire si le diff est non vide, si tous les chemins changés sont couverts par
${listeCode(Object.keys(DOCUMENTAIRE))} et si aucun ne tombe sous une racine de mod.
Dans la course de file, pour tout push documentaire, les ${NB_GATES_TOUJOURS} gates dont le \`lit\`
chevauche ce périmètre jouent (${listeCode(GATES_TOUJOURS)}) et les ${NB_GATES_SAUTABLES} autres sont sautées.
Après \`npm ci\`, le prologue écrit les gates sautées du push (\`scripts/gates/sauteesDuPush.mjs\`) : en plus
du cas documentaire, une gate qui déclare ses \`zones\` (\`ECRIT_LU\`) saute quand chaque fichier du diff est
dans un dossier de zone hors de \`src/\` qu'elle ne lit pas, ou documentaire (#4903 L4). Il écrit aussi la zone
du push (\`zoneDuPush\`) : quand chaque fichier changé que la suite lit est sous le dossier d'un seul projet, chaque tranche de la
suite ne joue que les tests qui peuvent lire ce projet (\`scripts/test/selectionDeZone.mjs\`, #5037 L2) ; une
tranche vide rend vert, et tout ce que la sélection ne sait pas classer joue.
Hors de ce cas, il écrit les essais écartés (\`scripts/test/essaisEcartes.mjs\`, #5041) : un essai long d'un projet que le push
ne touche pas ne se joue pas, ses témoins (\`TEMOINS\`) si ; \`.github/workflows/filet-de-main.yml\` rejoue la suite entière sur
\`main\` après la fusion.

\`npm run ops:publier\` joue le train : push de la BRANCHE, PR armée, attente de la fusion
par la file, pilotage. Il refuse à la première étape rouge en la nommant,
et son journal sépare le temps machine LOCAL du temps d'ATTENTE de GitHub.

## 6. Gates et livraison

**Régime** (\`scripts/ops/ruleset-main.mjs\`, #2178) : une branche \`chantier/**\` se
pousse **LIBREMENT**, aussi souvent qu'on veut — c'est le push qui déclenche la course de BRANCHE,
un sous-ensemble des gates (le job \`${JOB_DE_BRANCHE}\`). La suite entière (\`${JOB_DE_LA_SUITE}\`) se joue quand la PR sort du BROUILLON, puis à
chaque push (#5041, \`.github/workflows/suite.yml\`) : la PR reste en brouillon tant que \`${JOB_DE_BRANCHE}\` n'est pas vert, et n'entre pas en
file sans elle. La course de FILE joue toutes les gates (#3412, en tête de \`.github/workflows/ci.yml\`), sauf celles que la tête de la PR
a déjà jouées quand le commit de file a son arbre (\`arbreDeLaTete\`, #5041). Avant d'entrer en file, un lot joue ces gates sur sa tête, pendant que sa suite
tourne : \`gh api -X POST repos/${DEPOT}/actions/workflows/ci.yml/dispatches -f ref=<branche>\` (l'essai, en tête de \`ci.yml\`). \`main\` n'avance que par la **FILE DE FUSION**, et c'est le SERVEUR qui la
tient et la SÉRIALISE : le ruleset \`main\` (\`${script('ops:ruleset')}\`, mode \`active\`) exige une PR,
la file (méthode MERGE) et les checks requis sur chaque commit de file, refuse le non-fast-forward et la
suppression. Un push de PLUSIEURS commits est jugé par sa **TÊTE** — c'est la seule unité que la CI joue.

Le hook \`scripts/git-hooks/pre-push.mjs\` est le MIROIR LISIBLE de ce ruleset, jamais la porte : il
nomme ${NB_REFUS_PREPUSH} refus, dont celui de TOUT push vers la ref \`main\`.
Ajouter une gate, c'est ajouter UN step à \`ci.yml\` — rien d'autre ne la récite.

**Rejeu LOCAL \`npm run gates\`** (\`${script('gates')}\`), un confort de diagnostic, jamais une porte :
Les gates de \`ECRIT_LU\` sont refusées à tous les appelants locaux par \`codeur-gates-guard\`.
Pousser la branche puis lire la CI avec \`gh run watch\` ou \`gh run view --log-failed\`.
Les tests de périmètre et \`typecheck:fast\` restent locaux. Sur demande explicite de l'utilisateur,
\`node scripts/gates/sur-demande-utilisateur.mjs --raison "texte de la demande" --gates lint\`,
lancé depuis l'arbre à rejouer (principal ou worktree du dépôt, #5508), annonce le rejeu exceptionnel
et sa raison avant de déléguer au lanceur canonique de cet arbre ; l'exemption porte sur cet appel
seul. Une sonde Vitest sans filtre exige une configuration externe ou ignorée
non suivie, statiquement vérifiable, dont \`test.include\` nomme un seul fichier sans glob.

${NB_GATES_CLASSEES} gates en ${LANES_CI.length} lanes parallèles de LECTEURS — aucune gate
n'écrit dans l'arbre hors de sa porte (\`ecritFerme\`) :

| Lane | Gates |
|---|---|
${lignesLanes}

Une lane est un job de \`ci.yml\` (\`lanesDeCi\`), ou plusieurs quand \`LANE_LOCALE_DE_JOB\`
(\`scripts/gates/gatesDeCi.mjs\`) rattache un job à la lane d'un autre ; le job matrice \`suite\` joue la
gate \`test\` en parties disjointes (\`WFRP_TEST_PARTIE\`), la lane locale la joue entière. \`ECRIT_LU\` (\`scripts/gates/toutes.mjs\`) dit ce
que CHAQUE gate écrit et lit (${NB_GATES_MESUREES} gates mesurées, dont
${NB_ECRIVAINS} écrivain(s) — écriture de chaque run ou écriture POSSIBLE à porte nommée) ; c'est elle
qui rend le classement vérifiable plutôt que déclaratif. La suite est BORNÉE par \`${BORNE_SUITE}\`
pendant que les autres lanes tournent. Options : ${listeCode(OPTIONS_GATES)}. Une gate de \`ci.yml\`
sans entrée ÉCRIT/LU, ou jouée par deux jobs, fait REFUSER le run, avec son nom.

**\`package-lock.json\`** : le régénérer TOUJOURS avec ${NPM_LOCK}, recette exacte de
\`scripts/guards/lib/npmLockHoisted.mjs\` — ${REGEN_RECIPE}. npm 11 ampute les entrées hoistées
\`@emnapi/*\` que \`npm ci\` exige sous npm 10 (Node 22, admis par \`engines\`) ; la garde (pre-commit +
\`src/npm-lock-hoisted-guard.test.ts\`) refuse un lock amputé.
`
  return {
    out,
    path: 'docs/reprise-apres-pause.md',
    staleMsg:
      'docs:reprise — docs/reprise-apres-pause.md est PÉRIMÉ (diverge de package.json, .gitignore, .claude/settings.json, .github/workflows/, scripts/git-hooks/ ou du script).',
    rerunMsg: '  → relancer `npm run docs:reprise` (dérivé jamais commité, #2203).',
    okMsg: 'docs:reprise — OK (docs/reprise-apres-pause.md à jour)',
    writeMsg: `docs/reprise-apres-pause.md — ${WORKFLOWS.length} workflows, ${HOOKS_GIT.length} hooks Git, ${NB_HOOKS_SESSION} gardes de session référencés.`,
  }
}

/** Contrat `rendre()` de `GENERATORS` (scripts/docs/build-all.mjs) : cible → texte, sans écrire. */
export function rendre() {
  const { path, out } = rendu()
  return new Map([[path, out]])
}

export function* produire() {
  yield rendu()
}

if (import.meta.main) await lancerDepuisCLI(import.meta, produire)
