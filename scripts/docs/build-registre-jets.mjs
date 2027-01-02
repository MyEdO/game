// REGISTRE des chemins de jet, généré : les familles qui ouvrent un jet, les nœuds `test` de la donnée et leurs
// routeurs (`scripts/guards/lib/routeursDeTest.mjs`). Sortie : docs/registre-jets.md. Re-run :
// node scripts/docs/build-registre-jets.mjs (npm run docs:registre-jets).
// Le lanceur des dérivés applique le mode `--check` en CLI et depuis `build-all.mjs`. #1066, #1474
import { readFileSync } from 'node:fs'
import { listerArbre } from '../guards/lib/lister.mjs'
import { estModule } from '../guards/lib/importGraph.mjs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lancerDepuisCLI } from './lib/ecriture-derives.mjs'
import { scanFlowTestEngineRoll } from '../guards/lib/flowTestEngineRoll.mjs'
import { scanRouteursDeTest } from '../guards/lib/routeursDeTest.mjs'
import { estFichierVitest, estKitDeTest } from '../guards/lib/fichierVitest.mjs'

/** Les familles CANONIQUES d'ouverture de jet : la génération vérifie que chacune est exportée par son fichier. */
const SEAM_CALLERS = [
  { name: 'openRoll', file: 'src/noyau/rollSeam.ts', role: 'LA porte déclarative : le call-site DÉCRIT un `RollRequest`, la porte résout la policy de surfaçage M/V/I.' },
  { name: 'openPartyTest', file: 'src/noyau/rollSeam.ts', role: 'Porte du jet de groupe à désignation d’office (meilleur ou assisté, sans candidats) — même policy ; un Test dont le groupe désigne le testeur passe par `openSkillTest` (#6561).' },
  { name: 'openWorldTest', file: 'src/noyau/rollSeam.ts', role: 'Porte du jet de MONDE (aucun acteur porteur) — propriétaire = le siège MJ via `worldOwner`.' },
  { name: 'makeRollFlow', file: 'src/noyau/rollFlowFactory.ts', role: 'La FABRIQUE de flux de jet : une spec (`resolve`/`reresolve`/`rollActor`…) devient un flux à modale.' },
  { name: 'FLOWS', file: 'src/noyau/rollFlowSpecs.ts', role: 'Le CATALOGUE des specs de flux montées par `makeRollFlow` — leur `resolve` scelle l’issue (`murs/issue-scellee`).' },
  { name: 'openSkillTest', file: 'src/noyau/effets/testDuFlux.ts', role: 'Ouvre l\'étape `testDeScene` d\'un nœud `test` de Flow AUTHORÉ (donnée : sorts, effets déclenchés, consommables).' },
  { name: 'rollTableStep', file: 'src/noyau/tableDEtape.ts', role: 'Étape de cascade « à table » : le dé est lu en table (d100 → fourchette), surfacé comme une étape.' },
]

/** Le corps rendu et les messages du lanceur, sans rien écrire. */
function rendu() {
  const ROOT = fileURLToPath(new URL('../..', import.meta.url))
  const OUT = 'docs/registre-jets.md'
  const TOOL = 'build-registre-jets'

  /** Fichiers de PRODUCTION (hors tests) d'un jeu de dossiers, en chemin relatif POSIX, en ORDRE TOTAL. */
  function prodFiles(...dirs) {
    return dirs.flatMap((d) =>
      listerArbre(join(ROOT, d), { filtre: (rel) => estModule(rel) && !estFichierVitest(rel) && !estKitDeTest(rel) })
        .map((rel) => ({ rel: `${d}/${rel}`, text: readFileSync(join(ROOT, d, rel), 'utf8') })),
    )
  }

  const introuvables = SEAM_CALLERS.filter(({ name, file }) =>
    !new RegExp(`^export (async )?(function|const|class) ${name}\\b`, 'm').test(readFileSync(join(ROOT, file), 'utf8')))
  if (introuvables.length) {
    console.error(`${TOOL} — familles d'ouverture de jet introuvables (SEAM_CALLERS) : ${introuvables.map((c) => `${c.name} (${c.file})`).join(', ')}`)
    process.exit(1)
  }

  // --- population AUTHORÉE (donnée, pas code) ---------------------------------------------------
  // Nœuds `test` des Flows authorés des DEUX racines de donnée (`src/data`, `src/scenes`) : le nœud
  // `{ kind: 'test', test, success, fail }` de `Flow` (engine/flowCore.ts), la forme UNIQUE du jet
  // en donnée. Ils ne sont PAS un stock : c'est de la donnée, dont les chemins de résolution sont
  // dénombrés ci-dessous.
  //
  // Le critère est `kind === 'test'`, pas « l'objet porte une propriété `test` » : cette dernière
  // forme compte AUSSI l'enveloppe qui épingle le nœud (une rangée de Critique porte `test` ET le
  // nœud porte son `FlowTest`), soit 78 objets pour 39 nœuds dans `criticals.json` — et elle rate le
  // point : ce qu'un registre de jets dénombre, ce sont les JETS.

  /** Fichiers `.json` d'un jeu de dossiers, en chemin relatif POSIX. Chaque dossier est rendu en ordre
   *  total par `listerArbre` ; le tri final ordonne la CONCATÉNATION des dossiers. */
  function jsonFiles(...dirs) {
    return dirs
      .flatMap((d) => listerArbre(join(ROOT, d), { filtre: (rel) => rel.endsWith('.json') }).map((rel) => `${d}/${rel}`))
      .sort()
  }

  /** Nœuds `kind:'test'` d'un document, à toute profondeur. */
  function countNoeudsTest(o) {
    if (!o || typeof o !== 'object') return 0
    let n = Array.isArray(o) ? 0 : (o.kind === 'test' && o.test !== undefined ? 1 : 0)
    for (const k of Object.keys(o)) n += countNoeudsTest(o[k])
    return n
  }

  const authoredByFile = []
  for (const rel of jsonFiles('src/data', 'src/scenes')) {
    let doc
    try { doc = JSON.parse(readFileSync(join(ROOT, rel), 'utf8')) } catch { continue }
    const n = countNoeudsTest(doc)
    if (n) authoredByFile.push([rel, n])
  }
  const authoredTests = authoredByFile.reduce((n, [, c]) => n + c, 0)

  // --- nœuds authorés NON ROUTÉS par la porte -----------------------------------------------------
  // Un nœud `test` n'atteint les routeurs canoniques que si personne ne l'a résolu AVANT. Le garde
  // `flowTestEngineRoll` (#1657) mesure les fonctions de `src/engine/**` qui LISENT un nœud et le
  // ROULENT ; là où l'une d'elles est le résolveur d'un document, les nœuds de ce document n'ont
  // AUCUNE fenêtre — ni enjeu affiché, ni Chance, ni Pacte, ni Résilience, et la valeur testée n'est
  // pas celle de la porte (#1685).
  // Le RATTACHEMENT document → site moteur est DÉCLARÉ : aucun scan ne relie un `.json` à la fonction
  // qui le lit. Ses DEUX bouts sont vérifiés à chaque génération — le document porte des nœuds, et le
  // site figure dans le stock mesuré du garde. Une entrée dont le site a quitté le stock est PÉRIMÉE
  // et fait échouer le générateur : c'est le cliquet qui vide cette section.
  const NON_ROUTES = []
  // Le stock du garde indexe le SITE DU DÉ ; il porte AUSSI le nom du résolveur et sa ligne de
  // DÉCLARATION. Les deux servent, et pas au même endroit : le cliquet mord sur le site du dé (ce que
  // le garde mesure), tandis que le doc CITE la déclaration — le symbole backtiqué d'une phrase se lit
  // à ±2 lignes du `fichier:ligne` qu'elle cite, et le nom d'une fonction ne se lit qu'à sa déclaration.
  const stockGarde = new Map(
    scanFlowTestEngineRoll(prodFiles('src/engine')).map((x) => [`${x.file}:${x.line}`, x]))
  const nonRoutes = []
  const desyncNonRoutes = []
  for (const [rel, site, lot, pourquoi] of NON_ROUTES) {
    const n = authoredByFile.find(([f]) => f === rel)?.[1]
    if (!n) {
      desyncNonRoutes.push(`${rel} : déclaré NON ROUTÉ, mais le document ne porte aucun nœud \`test\``)
      continue
    }
    const mesure = stockGarde.get(site)
    if (!mesure) {
      desyncNonRoutes.push(`${rel} : site ${site} ABSENT du stock mesuré de \`flowTestEngineRoll\` — entrée PÉRIMÉE (le nœud passe-t-il par la porte ? retirer l'entrée)`)
      continue
    }
    nonRoutes.push([rel, n, site, lot, pourquoi, mesure.fn, `${mesure.file}:${mesure.fnLine}`, mesure.name])
  }
  if (desyncNonRoutes.length) {
    console.error(`${TOOL} — section « nœuds NON ROUTÉS » désynchronisée :`)
    for (const l of desyncNonRoutes) console.error(`  ${l}`)
    process.exit(1)
  }
  const nonRoutesTotal = nonRoutes.reduce((n, [, c]) => n + c, 0)

  // --- ROUTEURS d'un nœud `test` (#1874) : DÉRIVÉS du code qui route (`routeursDeTest.mjs`) ----------
  // Le générateur ne déclare que le RÔLE de chacun, en prose ; leur liste, leur fichier et leurs portes
  // viennent du scan. Un rôle sans routeur mesuré (routeur débranché) et un routeur sans rôle (code qui
  // route en silence) font ÉCHOUER la génération.
  const ROLES_DES_ROUTEURS = {
    runFlow: 'hôte de SCÈNE d\'`executerFlow` : modale de Test au groupe, Test d\'équipage d\'un navire.',
    ouvrirLeTestDuFlow: 'nœud `test` de `runFlow` : les dés sociaux du Test (Réaction au Statut, Capricieux) tombent d\'abord au monde, puis la modale de Test s\'ouvre.',
    runCombatFlow: 'hôte de COMBAT d\'`executerFlow` : remet le nœud et la continuation à `resolveFlowTest`.',
    runSceneConsumableFlow: 'hôte du consommable bu HORS combat : modale restreinte au buveur.',
    runConsumable: 'remède administré : le Test de soin s\'est jeté dans la fenêtre du soin (`etapeDuSoin.ts`), sa branche se joue sur le patient.',
    runPureFlowLines: 'hôte PUR des effets déclenchés sans voie de jet : il LÈVE sur un nœud `test`, jamais de branche muette.',
    jouerLeTestDecide: 'ce que `resolveFlowTest` a décidé : Test d’acteur en combat et hors combat. Le siège qui tient le porteur joue une étape influençable dans la séquence d’accueil. Les automates résolvent le Test directement.',
    resolveInlineFlowTest: 'nœud `test` RACINE d\'un effet déclenché que personne ne tient : son dé tombe sur place, branche jouée par `runPureFlowLines`.',
    bandeTriggeredTest: 'MÊME porte, N TESTEURS (#1657) : une BANDE de N rangées pour les porteurs surfacés.',
    collectRoundEndTestSteps: 'Tests de FIN DE ROUND d\'un porteur surfacé : une étape influençable par source d\'effet.',
    routeTriggeredTest: 'Porte canonique des Tests déclenchés en et hors combat. Un Test subi simple et autonome hors rencontre conserve sa modale. Les Tests de gain d’État et d’entretien à l’horloge rejoignent la cascade par `runCombatFlow`.',
    jeterLActiviteConfiee: 'Test de l’Activité confiée à un exécutant payé : une étape de l’interlude jetée par lui, ou, secret, tiré sans fenêtre (`tirerEnSecret`).',
    brancheDesRevenus: 'Revenus d\'une semaine de travail en compagnie : une étape de séquence jetée par chaque membre, dont l\'effet Revenus de la branche ouverte se verse à sa bourse.',
    CORPS_DU_FRANCHISSEMENT: 'escalade d\'une arête : modale restreinte au grimpeur en combat, testeur proposé au groupe en exploration.',
  }
  const routeurs = new Map()
  for (const { file, fn, porte } of scanRouteursDeTest(prodFiles('src'))) {
    const r = routeurs.get(fn) ?? { file, portes: [] }
    r.portes.push(porte)
    routeurs.set(fn, r)
  }
  const desyncRouteurs = [
    ...Object.keys(ROLES_DES_ROUTEURS).filter((fn) => !routeurs.has(fn))
      .map((fn) => `${fn} : rôle déclaré, mais aucun code ne lui remet de nœud \`test\` (routeur débranché ? retirer le rôle)`),
    ...[...routeurs].filter(([fn]) => !Object.hasOwn(ROLES_DES_ROUTEURS, fn))
      .map(([fn, r]) => `${fn} (${r.file}) : route un nœud \`test\` vers ${r.portes.join(', ')} sans rôle déclaré`),
  ]
  if (desyncRouteurs.length) {
    console.error(`${TOOL} — routeurs de nœud \`test\` désynchronisés (ROLES_DES_ROUTEURS) :`)
    for (const l of desyncRouteurs) console.error(`  ${l}`)
    process.exit(1)
  }
  const leves = [...routeurs].filter(([, r]) => r.portes.includes('(lève)')).map(([fn]) => `\`${fn}\``)

  // --- ASSERTION INVERSE (#1657) : « … et AUCUN AUTRE chemin » ---------------------------------
  // Vérifier que les routeurs EXISTENT dit qu'un chemin canonique est disponible ; ça ne dit pas qu'il
  // est le SEUL. Le second bout se mesure sur le moteur : un `src/engine/**` qui LIT un nœud `test` et le
  // ROULE court-circuite la porte, quel que soit le nombre de routeurs en place. Le scan est celui du
  // garde (`flowTestEngineRoll`), déjà chargé ci-dessus pour la section des non-routés : la population
  // attendue est VIDE, et le générateur refuse de publier « tous routés » tant qu'elle ne l'est pas.
  if (stockGarde.size) {
    console.error(`${TOOL} — assertion INVERSE en échec : ${stockGarde.size} site(s) de \`src/engine/**\` résolvent un nœud \`test\` HORS de la porte :`)
    for (const [site, x] of stockGarde) console.error(`  ${site} [${x.famille} ${x.fn} → ${x.name}]`)
    console.error('  → le moteur REND le nœud (patron `miscast.mkTest`) ou le DIFFÈRE (`UpkeepDeferTest`) ; il ne le roule pas.')
    process.exit(1)
  }

  // --- rendu -------------------------------------------------------------------------------------
  const esc = (s) => (s ?? '—').split('|').join('\\|')
  let out = `# Registre des chemins de jet — GÉNÉRÉ\n\n`
  out += `> ⚠️ Fichier GÉNÉRÉ par \`node scripts/docs/build-registre-jets.mjs\` (\`npm run docs:registre-jets\`) — NE PAS ÉDITER À LA MAIN.\n`
  out += `> Source : le code des routeurs (\`scripts/guards/lib/routeursDeTest.mjs\`) et la donnée (\`src/data\`, \`src/scenes\`).\n\n`

  out += `## À quoi ça sert\n\n`
  out += `Répondre à « **par où passe ce jet ?** » sans relire les flux. Un flux DÉCLARE son jet à une famille d'ouverture ;\n`
  out += `un nœud \`test\` de la donnée prend un routeur. Il n'y a pas d'autre chemin, et c'est la structure qui le tient :\n\n`
  out += `- un dé ne se tire, et une cible ne se compose, que dans les fichiers de \`PORTE_DU_JET\` (\`murs/porte-du-jet\`, \`oxlint.config.mjs\`) ;\n`
  out += `- une issue ne se scelle que dans la spec d'un flux de jet (\`murs/issue-scellee\`) ;\n`
  out += `- une étape, une bande, un tirage et une ouverture EXIGENT leur enjeu (\`StakeRef\`) et leur Difficulté : les types de \`src/noyau/rollSeam.ts\` ;\n`
  out += `- un enjeu du moteur se nomme dans son dataset ou se dérive, une ligne sort du monteur (\`murs/jet-declare\`) ;\n`
  out += `- le moteur ne roule pas le nœud \`test\` qu'il lit (\`scripts/guards/lib/flowTestEngineRoll.mjs\`).\n\n`
  if (nonRoutesTotal) {
    out += `**Porter le nœud canonique n'est pas passer par la porte** : ${nonRoutesTotal} nœuds authorés sont résolus DANS le moteur,\n`
    out += `avant tout routeur. Le rattachement document → résolveur est DÉCLARÉ dans le générateur (aucun scan ne relie un\n`
    out += `\`.json\` à la fonction qui le lit) et vérifié contre le stock mesuré du garde \`flowTestEngineRoll\`.\n\n`
  }

  // --- familles canoniques ---
  out += `## Familles CANONIQUES d'ouverture de jet\n\n`
  out += `| Famille | Site | Rôle |\n|---|---|---|\n`
  for (const c of SEAM_CALLERS) {
    out += `| \`${c.name}\` | \`${c.file}\` | ${esc(c.role)} |\n`
  }
  out += `\n_${SEAM_CALLERS.length} familles énumérées — chacune vérifiée à la génération._\n\n`

  // --- population authorée ---
  out += `## Population AUTHORÉE (donnée, pas code)\n\n`
  out += `**${authoredTests}** nœuds \`test\` (\`{ kind: 'test', test: FlowTest, reussite, echec }\`) dans **${authoredByFile.length}** documents\n`
  out += nonRoutesTotal
    ? `de \`src/data\` et \`src/scenes\` : **${authoredTests - nonRoutesTotal} ROUTÉS** par la porte, **${nonRoutesTotal} NON ROUTÉS** (résolus DANS le\nmoteur — mesure ci-dessous). Ce n'est pas un stock : la donnée n'a pas de call-site à router.\n\n`
    : `de \`src/data\` et \`src/scenes\`, **tous ROUTÉS** par la porte. Ce n'est pas un stock : la donnée n'a pas de\ncall-site à router.\n\n`
  out += `### Les ${authoredTests - nonRoutesTotal} routés — ${routeurs.size} routeurs dérivés du code\n\n`
  out += `Un routeur est la déclaration de module où un nœud \`test\` passe la main avec ses conséquences : le membre\n`
  out += `\`test\` d'un hôte d'\`executerFlow\` (seul marcheur de Flow), un appel qui reçoit les deux branches d'un nœud,\n`
  out += `ou une conditionnelle qui en choisit une (\`(inline)\`). Liste, fichiers et portes : \`scripts/guards/lib/routeursDeTest.mjs\`\n`
  out += `(critère et angles morts en tête) ; le rôle seul est déclaré, et un rôle sans routeur comme un routeur sans rôle\n`
  out += `font échouer la génération.\n\n`
  out += `| Routeur | Fichier | Portes | Rôle |\n|---|---|---|---|\n`
  for (const [fn, r] of [...routeurs].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    out += `| \`${fn}\` | \`${r.file}\` | ${r.portes.map((p) => `\`${p}\``).join(', ')} | ${esc(ROLES_DES_ROUTEURS[fn])} |\n`
  }
  out += `\nFail-closed de la donnée : ${leves.join(', ')} ${leves.length > 1 ? 'lèvent' : 'lève'} sur un nœud \`test\` — un hôte sans voie\n`
  out += `de jet ne joue jamais une branche en silence.\n\n`
  out += `ASSERTION INVERSE (« … et aucun AUTRE chemin ») : la génération ÉCHOUE si un seul site de \`src/engine/**\`\n`
  out += `lit un nœud \`test\` et le roule (même scan que le garde \`flowTestEngineRoll\`). Exister ne suffit pas à une\n`
  out += `porte : elle doit être la SEULE.\n\n`
  // La section « NON routés » ne se rend QUE s'il y en a : un doc dérivé décrit ce qui EST, jamais un mal
  // éteint. À zéro, il ne reste qu'une LIGNE DE MESURE — le cardinal, vérifié à chaque génération.
  if (!nonRoutesTotal) {
    out += `**0 nœud authoré hors porte** (cardinal vérifié à chaque génération contre le stock du garde\n`
    out += `\`flowTestEngineRoll\`, \`scripts/guards/lib/\`) : aucun nœud \`test\` de la donnée n'est consommé avant\n`
    out += `d'atteindre un routeur.\n`
  } else {
    out += `### Les ${nonRoutesTotal} NON routés — résolus dans le moteur, aucune fenêtre\n\n`
    out += `Le fail-closed ci-dessus **ne les protège pas** : leur nœud est consommé avant d'atteindre un routeur, donc rien\n`
    out += `ne lève. Conséquence pour le joueur : ni enjeu affiché, ni Chance, ni Pacte, ni Résilience, et la valeur testée\n`
    out += `n'est pas celle de la porte (#1685). Le résolveur de chacun est mesuré NOMINATIVEMENT par le garde\n`
    out += `\`flowTestEngineRoll\` (\`scripts/guards/lib/\`) : les sites ci-dessous sont vérifiés contre son stock à chaque\n`
    out += `génération, et une entrée dont le site a disparu fait ÉCHOUER le générateur.\n\n`
    for (const [rel, n, site, lot, pourquoi, fn, decl, motif] of nonRoutes) {
      out += `- \`${rel}\` — **${n}** nœud${n > 1 ? 's' : ''}, joué${n > 1 ? 's' : ''} par \`${fn}\` (\`${decl}\`) ; meurt en ${lot}.\n`
      out += `  \`${fn}\` ${pourquoi}\n`
      out += `  Dé mesuré par le garde : \`${motif}\` à \`${site}\`.\n`
    }
  }
  out += `\n### Par document\n\n`
  if (nonRoutesTotal) {
    out += `| Document | Nœuds \`test\` | dont NON ROUTÉS | Résolveur moteur | Site du dé | Meurt en |\n|---|---|---|---|---|---|\n`
    for (const [rel, n] of authoredByFile) {
      const nr = nonRoutes.find(([f]) => f === rel)
      out += `| \`${rel}\` | ${n} | ${nr ? `**${nr[1]}**` : '—'} | ${nr ? `\`${nr[5]}\` (\`${nr[6]}\`)` : '—'} | ${nr ? `\`${nr[7]}\` \`${nr[2]}\`` : '—'} | ${nr ? nr[3] : '—'} |\n`
    }
    out += `\n_${nonRoutesTotal} nœuds NON ROUTÉS dans ${nonRoutes.length} documents sur ${authoredByFile.length}._\n\n`
  } else {
    out += `| Document | Nœuds \`test\` |\n|---|---|\n`
    for (const [rel, n] of authoredByFile) out += `| \`${rel}\` | ${n} |\n`
    out += `\n_${authoredTests} nœuds authorés dans ${authoredByFile.length} documents, tous routés._\n\n`
  }

  out += `## Périmètre mesuré et angles morts\n\n`
  out += `- Mesuré : les familles nommées par le générateur, chacune cherchée à son site, et les nœuds \`test\` de \`src/data\` et \`src/scenes\`.\n`
  out += `- Angles morts : les call-sites du code ne sont pas énumérés (les murs et les types les tiennent) ; un nœud \`test\` construit par le code ne se compte pas.\n`

  return {
    out,
    path: OUT,
    staleMsg: `${TOOL} — docs/registre-jets.md est PÉRIMÉ (la population ou ses routeurs ont bougé).`,
    rerunMsg: 'Régénérer : npm run docs:registre-jets',
    okMsg: `${TOOL} — docs/registre-jets.md à jour`,
    writeMsg: `${TOOL} — docs/registre-jets.md écrit (${SEAM_CALLERS.length} familles, ${authoredTests} nœuds authorés dont ${nonRoutesTotal} NON routés)`,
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
