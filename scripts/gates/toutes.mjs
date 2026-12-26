#!/usr/bin/env node
// `npm run gates` (#1776) — REJEU LOCAL des gates de `ci.yml`, en LANES PARALLÈLES, avec le verdict
// de chacune DANS L'ORDRE DE `ci.yml`. C'est un confort de diagnostic, jamais une porte : la porte
// est le run CI, sur la branche puis sur le commit de la file de fusion par laquelle seule `main`
// avance (ruleset `main`, `scripts/ops/ruleset-main.mjs`).
//
// `--serie` change le MUR, jamais le VERDICT : il joue exactement les mêmes gates en une lane
// unique, dans l'ordre de ci.yml (morsure d'équivalence, `scripts/gates/toutes.test.mjs`). Une
// machine qui ne porte pas les lanes (`lanesPortees`) joue en série sans qu'on le demande.
// `--gates a,b` n'en joue que celles-là — c'est ainsi qu'on rejoue le rouge d'un run CI sans
// repayer les vingt autres.
//
// TROIS PHASES, et l'ordre est la garantie :
//   1. `npm run gen` — `docs:build` et l’installation produisent les cibles de CODE depuis plusieurs
//      lanes : produites ici, elles ne se réécrivent plus.
//   2. les LANES, qui ne contiennent que des LECTEURS (ce qu'une gate écrit encore est FERMÉ par sa
//      porte, `ecritFerme`).
//   3. le RÉSUMÉ, puis la photo de l'arbre. Dans cet ordre : un résumé est ce qu'on vient de payer,
//      il s'imprime AVANT tout ce qui pourrait encore échouer.
//
// UN ROUGE NE COUPE RIEN (#1772) : la tête doit être verte sur TOUTES les gates, donc ce qu'un rouge
// ferait sauter serait payé au passage suivant. Une gate rouge pose son verdict, fait rendre 1 au
// run, et les lanes continuent : le résumé rend TOUS les rouges de la tête en un seul mur. Un
// prérequis absent est un rouge comme un autre : il ne concerne que la gate qui LIT ce chemin
// (chacune teste les SIENS). Seul un signal arrête le run : les arbres en cours sont tués, aucun
// verdict de plus ne serait juste.
//
// SOUS CHARGE, UN PROCESSUS PEUT NE PAS DÉMARRER : le 2026-09-04, quatre lanes en parallèle ont fait
// rendre `3221225794` (STATUS_DLL_INIT_FAILED) au loader Windows sur quatre spawns d'un même run —
// `docs:check` ROUGE à 48,6 s, `build` ROUGE sans une ligne d'erreur, 47 tests de la suite en
// `expected 3221225794`. Tout spawn passe donc par `scripts/guards/lib/spawnResilient.mjs`, qui
// REJOUE ce cas-là (et lui seul) ; le nombre de rejeux est imprimé au résumé — c'est LE compteur de
// pression, la mémoire système ne discriminant rien (100 % à 15 workers comme à 9).
//
// `--liste` n'imprime que le plan (ce qui serait joué) sans rien jouer ; `--serie` joue tout en une
// lane ; `--gates a,b` restreint la liste.
import '../node-requis.mjs'
import { photoArbre } from '../guards/lib/photoArbre.mjs'
export { photoArbre } from '../guards/lib/photoArbre.mjs'
import { spawnSync } from 'node:child_process'
import { arretIndetermine } from '../guards/lib/arretNatif.mjs'
import { spawnBorne, diagnosticArret } from '../guards/lib/processusBorne.mjs'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { enteteArbre, lectureDeLArbre } from '../guards/lib/enteteArbre.mjs'
import { porteDeTousLesProjets } from '../guards/lib/porteDesProjets.mjs'
import { LANE_LOCALE_DE_JOB, gatesDeCi } from './gatesDeCi.mjs'
import {
  compterRejeux,
  rejeux,
} from '../guards/lib/spawnResilient.mjs'
import { jetonsDuVerrou, prendreVerrouAsync, tenantEnUneLigne } from '../test/verrou.mjs'
import { lanceUnGesteLourd, verrouGestesLourds } from '../test/verrouGestesLourds.mjs'
import { PEREMPTION_MS, purgerPerimes } from '../guards/lib/purgerPerimes.mjs'
import { CACHE_FRAICHEUR } from '../docs/lib/cache-fraicheur.mjs'
import { CODE_DIFFERE } from '../guards/lib/codesDeSortie.mjs'
import { RACINES_PRESENTES } from '../guards/lib/racinesPresentes.mjs'
import { ouvertes } from '../guards/lib/couches.mjs'
import { dossierHorsDeSrc } from './classerPush.mjs'
import { RACINES_CITANTES } from '../raw/lib/fichiersCitants.mjs'
const RACINE = fileURLToPath(new URL('../..', import.meta.url))

/**
 * Ce que chaque gate ÉCRIT et LIT dans l'ARBRE, MESURÉ (sonde d'écritures transitives sur les
 * scripts atteints par la commande de `ci.yml`, 2026-09-04 ; chaque ligne re-vérifiée à la source).
 * Repassée le 2026-09-08 (#1709 E) à l'ENREGISTREUR DE LECTURES (`scripts/docs/lib/enregistreur-lectures.mjs`
 * posé en `--import` sur la commande de chaque gate) : `lit` déclare aussi le CODE que la
 * gate exécute — le changer change son verdict, donc c'est une lecture. Angles morts de la sonde,
 * nommés : ce qu'un sous-processus NON-node lit (`git ls-files` de src/source-hygiene-guard.test.ts,
 * `tsc`/`eslint` binaires) lui échappe, et un chemin RELATIF écrit par un enfant dont le `cwd` est un
 * dépôt jetable lui apparaît sous la racine (vérifié fichier par fichier avant d'être écrit ici).
 * C'est cette table, et rien d'autre, qui autorise deux gates à tourner EN MÊME TEMPS : un écrivain
 * et son lecteur dans deux lanes différentes, c'est un lecteur sur un fichier à moitié écrit.
 * Un chemin qui finit par `/` désigne le dossier et tout ce qu'il contient.
 * Ce qui vit HORS de l'arbre n'est pas déclaré : `node_modules/.cache/…` est nommé par PID, et les
 * fixtures de test se fabriquent sous `os.tmpdir()`. `dist/` est ignoré par git mais un sous-dossier
 * qu'une gate lit se déclare : `dist/roguelite/` en `ecritFerme` de `roguelite:construire`, lu par
 * `roguelite:recette`, `dist/malepierre/` de même pour `malepierre:recette`, et `dist/lustrie/` en `ecritFerme` de `lustrie:construire`, lu par `lustrie:recette` ; le reste
 * de `dist/` n'est lu par aucune gate.
 *
 * `prerequis` (optionnel) dit ce que la gate exige d'AVOIR sous la racine pour mesurer quoi que ce
 * soit, et la commande qui le pose : sans lui, elle rend l'erreur brute de son outil, qui ne nomme
 * ni ce qui manque ni ce qu'il faut lancer. Ce que le contrôle prouve : l'ABSENCE FRANCHE du
 * chemin, rien d'autre — un `server/node_modules` présent mais VIDE ou PÉRIMÉ passe, et la gate
 * rend de nouveau son erreur brute ; la fraîcheur des dépendances n'est mesurée nulle part ici.
 *
 * DEUX champs d'écriture, et la différence est le sujet : `ecrit` = ce que la gate écrit à CHAQUE
 * run — interdit à toute autre lane de le lire ; `ecritFerme` = un chemin que la gate PEUT écrire,
 * avec la PORTE qui ferme le cas, nommée au chemin (jamais à la gate). Aucune écriture n'est
 * effacée de la table pour faire passer une lane : elle change de champ, en disant pourquoi.
 *
 * `zones` (optionnel, #4903 L4) : les zones de `COUCHES` dont la gate lit le code, rien d'autre sous `hotes/` et
 * `projets/` ; la part de `lit` qui touche aux zones en DÉRIVE (`lectureDesZones`), et la gate saute sur un push dont
 * chaque fichier est dans un dossier de zone qu'elle ne lit pas (`gatesSautees`, scripts/gates/classerPush.mjs).
 *
 * `delegueeAuPerimetre` (optionnel) : la raison MESURÉE pour laquelle `test:perimetre` ne joue pas cette gate et la
 * laisse à la CI ; tout fichier touché sous son `lit` la nomme au journal (`lignesDeDelegation`, scripts/test/perimetre.mjs).
 */
const RETRAIT_WORKTREE_FERME = "protectionWorktree.mjs : retirerResiduelVide (rmdirSync) et relierFichierGit (writeFileSync exclusif) ne s'appellent que depuis retirerWorktree ; cette gate ne retire aucun worktree du dépôt réel, les bancs de retrait utilisent leurs dépôts jetables ; etatDuDemiRetire n'écrit que sous mkdtempSync d'os.tmpdir(), effacé par rmSync en finally. "

const ERE_HORS_ARBRE = 'porteDEre.mjs (#5544) : la porte d’une ère installe par npm, sous ~/.cache/wfrp-eres/ (hors de l’arbre), le paquet que nomme le verrou de cette ère quand sa version n’est pas celle du node_modules, posé d’un renommage. '

/** Le code des zones que l'arbre porte (`RACINES_PRESENTES`, #2928) : une gate qui lit `src/` lit chaque racine des
 *  zones présente, et la première racine posée y entre sans geste. */
const DOSSIERS_DES_ZONES = RACINES_PRESENTES.map((r) => `${r}/`)

/** Ce que lit une gate qui balaie les CITANTS (`RACINES_CITANTES`, scripts/raw/lib/fichiersCitants.mjs) : chaque racine,
 *  un dossier sous sa barre finale. Dérivé, jamais recopié : une racine citante neuve entre au `lit` sans geste (#5396 A). */
const LIT_DES_CITANTS = RACINES_CITANTES.map((r) => (statSync(join(RACINE, r), { throwIfNoEntry: false })?.isFile() ? r : `${r}/`))

/** Ce que lit le code des `zones` : `src/` entier, et le dossier de chaque zone hors de `src/` que ces zones ouvrent,
 *  de proche en proche (`ouvertes`, scripts/guards/lib/couches.mjs) ; un projet n'est ouvert qu'à lui-même. */
function litDesZones(zones) {
  const vues = new Set()
  const visiter = (z) => {
    if (vues.has(z)) return
    vues.add(z)
    const { libres, enType } = ouvertes(z)
    for (const v of [...libres, ...enType]) visiter(v)
  }
  for (const z of zones) visiter(z)
  return ['src/', ...[...vues].map(dossierHorsDeSrc).filter(Boolean)]
}

/** L'entrée `zones` et `lit` d'une gate qui lit le code des `zones` et les chemins `autres`, hors des zones. */
const lectureDesZones = (zones, autres) => ({ zones, lit: [...litDesZones(zones), ...autres] })

/** Ce que LISENT les gates d'audit du dépôt réel (`GATES_D_AUDIT`, scripts/gates/testsParGate.mjs). */
const LIT_DES_AUDITS = [...DOSSIERS_DES_ZONES, 'scripts/', 'server/', 'docs/', 'Source/', '.claude/', '.codex/', '.github/', 'AGENTS.md', 'package.json', 'package-lock.json', 'tsconfig.json', 'oxlint.config.mjs', 'knip.json', 'knip-exports-baseline.json', '.npmrc']

export const ECRIT_LU = {
  'agents:check': {
    ecrit: [],
    lit: ['.claude/', '.agents/', '.codex/', 'scripts/agents/', 'scripts/mods/racines.mjs'],
    raison: RETRAIT_WORKTREE_FERME +
      'mode `check` : `runCompat` n’écrit que sous `mode === "sync"` (`runCompat`, scripts/agents/compat-cli.mjs) ; ' +
      'il lit les DEUX côtés de la compat — .claude/ (source) et .agents/ + .codex/ (miroirs comparés), plus son ' +
      'propre code (`FICHIERS_LUS`, `DOSSIERS_LUS`)',
  },
  'test:agents': {
    ecrit: [],
    lit: [
      '.claude/', '.codex/', 'scripts/agents/', 'scripts/hooks/', 'scripts/mods/racines.mjs',
      'scripts/mods/manifestesIndex.mjs', 'CLAUDE.md',
    ],
    raison: RETRAIT_WORKTREE_FERME +
      'les écritures sont INJECTÉES et comptées, jamais faites (`atomicWrite` injecté, scripts/agents/compat.test.mjs) ; ' +
      'LIT les DEUX côtés de la compat sur l’arbre RÉEL, racine `new URL("../../", import.meta.url)` — ' +
      '.claude/settings.json et .codex/hooks.json, CLAUDE.md (contrat sur ses imports `@.claude/credo.md` et ' +
      '`@AGENTS.md`) — sonde `fs` du 2026-09-16 sur `node --test scripts/agents/compat.test.mjs` ; LIT ' +
      'scripts/hooks/ depuis le 2026-09-28 (#2125) : les déclarations de hooks dérivent des registres, que ' +
      '`chargerRegistres` (scripts/agents/compat-cli.mjs) importe',
  },
  'test:hooks': {
    ecrit: [],
    ecritFerme: {
      'node_modules/typescript/dist/api/node/wtf8.js':
        'contrat d’installation TypeScript (scripts/guards/contrat-typescript.mjs) : appliquerCorrectif de scripts/guards/lib/gitPorte.mjs ' +
        'borne git apply à cet unique --include ; postinstall exécute verifierContratTypeScript avant les générateurs et hooks, donc le banc réel ' +
        'rencontre le SDK déjà corrigé : --reverse --check puis return false sans écriture, éprouvé par le banc d’idempotence ; ' +
        'node_modules/ est gitignoré et reste hors des clés de contenu, mais les gates natives lisent ce SDK',
    },
    lit: [
      '.claude/', '.codex/', '.github/workflows/', 'docs/', 'patches/', 'public/', 'scripts/', 'server/', ...DOSSIERS_DES_ZONES, 'Source/',
      'CLAUDE.md', 'AGENTS.md', 'oxlint.config.mjs', 'oxlint.noms-par-ligne.config.mjs', 'knip.json', 'package.json', 'package-lock.json', 'tsconfig.json',
      'knip-exports-baseline.json', 'vitest.config.ts', '.mcp.json',
    ],
    raison: RETRAIT_WORKTREE_FERME + ERE_HORS_ARBRE +
      'session-start.mjs importe compat-cli.mjs : chargerRegistres ne fait que charger les registres de hooks ; runCompat et atomicWrite ne sont pas appelés, et la porte import.meta.main reste fermée ; ' +
      'essai.test.mjs (#5573) joue essai.mjs dans des dépôts instanceDeDepot sous os.tmpdir(), retirés en finally : essai.mjs y écrit des objets git libres (stagerDuTravail, ecrireArbre, commitSansRef sur un index emprunté), ' +
      'les mémos d’analyse de produireLesMiroirs sous <git-common-dir>/hooks-git/memos-analyse/ du dépôt forgé, et, sous un mkdtempSync d’os.tmpdir() retiré en finally, la copie de l’index, COMMIT_EDITMSG et les sorties de ses lancements de fond ; ' +
      'son banc de lancerEnFond écrit sa sortie sous un mkdtempSync d’os.tmpdir() ; l’arbre de travail jugé n’est jamais écrit (produireLesMiroirs sous disque: false, éprouvé par le banc) ; ' +
      'patchCodex.test.mjs écrit son fichier et sa jonction réels uniquement sous mkdtempSync de os.tmpdir(), puis unlinkSync et rmSync en finally ; ' +
      'superviserProcessus.test.mjs écrit ses lanceurs, PID, battements et résultats JSON dans mkdtempSync de os.tmpdir(), puis rmSync en finally ; ses enfants écrivent ces seuls chemins temporaires ; ' +
      'operationsFs.test.mjs écrit sous deux mkdtempSync de os.tmpdir() (racine refusée par l’interception, dehors permis), vérifie la racine vide, puis rmSync en finally ; ' +
      'arbreProcessus.test.mjs et son suspendeur (scripts/test/suspendeurDeMesure.mjs) écrivent pilote, script PowerShell et témoin d’armement dans mkdtempSync de os.tmpdir(), puis rmSync en t.after ; ' +
      'fraicheur-docs.mjs est atteint par build-all : les gardes lisent son code ou appellent ses fonctions sur leurs fixtures, jamais pour écrire le ledger de la racine réelle ; ' +
      'le registre d’écrans que `new-src-file-guard.test.mjs` éprouve est INJECTABLE (`WFRP_REGISTRE_ECRANS`, ' +
      '`cheminRegistre` de scripts/hooks/new-src-file-guard.mjs) et le test en écrit une COPIE sous os.tmpdir() ; ' +
      'le journal de dérogations est injecté par WFRP_JOURNAL_NEW_SRC_GUARD (`cheminJournal`), écrit et vérifié sous os.tmpdir() ; ' +
      'sonde #2489 du 2026-10-08 : journal réel seul pollueur des sept suites avant correction, paire hook/générateurs corrigée sans changement de l’arbre ; ' +
      '`testsSansEcriture.mjs` refuse les mutations fs des processus Node héritant du préchargeur dans la racine, ignorés compris, et photographie état et empreintes avant/après la suite ; ' +
      'les autres fixtures vivent sous os.tmpdir() ; le banc de configuration de lancerLint copie le fichier jugé dans sa fixture temporaire, ' +
      'y écrit .lint-PID-aléatoire.config.mjs et y mesure cette écriture avec le collecteur de lectures, puis exige la suppression de la configuration ; ' +
      'lintStage.test.mjs éprouve aussi les snapshots de compatibilité des agents dans un dossier et un dépôt jetables sous os.tmpdir() ; ' +
      'fichiersLus (scripts/test/lib/bancLister.mjs) copie les fichiers armés et les fichiers d’ignore suivis sous mkdtempSync de os.tmpdir(), y lance la commande du lint, puis rmSync en finally ; ' +
      'nomsParLigneLint.test.mjs (#3821) pose ses fixtures sous mkdtempSync de os.tmpdir(), y lance oxlint --fix sous oxlint.noms-par-ligne.config.mjs, puis rmSync en finally ; ' +
      'enregistreur-lectures.mjs n’écrit sa sortie que si WFRP_LECTURES_RACINE et WFRP_LECTURES_SORTIE sont fournis, avec WFRP_LECTURES_IGNORES requis ; ' +
      'ces variables sont absentes du banc lintStage : installer rend un collecteur sur la fixture temporaire, restauré en finally avant son retrait ; ' +
      'les sorties de l’instrumentation sont dirigées vers les fixtures temporaires par ces variables ; ' +
      'le contrat d’installation TypeScript lit le patch réel sous patches/ et peut corriger uniquement node_modules/typescript/dist/api/node/wtf8.js ; ' +
      'LIT src/ massivement (3 888 chemins) — les gardes de la ' +
      'gate balaient l’arbre réel (stocks nominatifs, garde des nouveaux fichiers, budget de contexte) ; ' +
      'LIT docs/ pour le listing de docs/raw ; le banc de scripts/git-hooks/ injecte sa mesure par mesurerEnRendu ; ' +
      'LIT Source/ par sa porte (scripts/source/porteDuSource.mjs) : scripts/gates/toutes.test.mjs (violationsDesDossiers), ' +
      'et par la passe de la photo (photoArbre.mjs) : scripts/guards/lib/photoArbre.test.mjs ; le corpus copié des migrations n’en porte pas, il ' +
      'forge le sien (`CHAPITRE_FORGE` de scripts/migrations/lib/joue.mjs) ; LIT .codex/hooks.json et .claude/settings.json ' +
      '(parité des canaux), .github/workflows/ci.yml, CLAUDE.md et AGENTS.md qu’il importe (budget de contexte), oxlint.config.mjs et package.json — ' +
      'sonde 2026-09-14 (#1759, après le départ d’`enregistreur-lectures.test.mjs` vers test:docs), ' +
      '4 425 chemins lus ; +4 chemins la même sonde (public/, server/, knip.json, package-lock.json) : ' +
      '`stocks-nominatifs.test.mjs` (test « périmètre — tout JSON suivi dont la FORME est un stock … ») dérive les stocks OUBLIÉS par la FORME — il prend TOUT `.json` ' +
      'suivi par git (`git ls-files --cached -- *.json`), saute les porteurs connus et PARSE le reste, ' +
      'donc public/qc/*.json, server/package.json, server/package-lock.json, server/tsconfig.json, ' +
      'knip.json et package-lock.json ; il n’en écrit aucun, et aucune gate n’écrit sous public/ ni server/ ; ' +
      '+1 écrivain le 2026-09-18 (#1813) : `modulesFeuilles.test.mjs` fabrique l’arbre jetable où il éprouve ' +
      'les graphies d’import qui atteignent une FEUILLE (`mkdtempSync` sous os.tmpdir(), `rmSync` en finally) — ' +
      'sonde `git status --porcelain` avant/après identique, et aucun résidu dans os.tmpdir() ; ' +
      '+1 écrivain le 2026-09-20 (#1825) : `guards/lib/jouer-workflow.test.mjs` écrit ses scripts ' +
      'JOUETS sous `mkdtempSync` de os.tmpdir() (`rmSync` en finally) — l’enveloppe qu’il éprouve charge un ' +
      'FICHIER, et l’arbre n’est jamais écrit ; +2 écrivains le 2026-09-22 (#1873) : ' +
      '`migrations/lib/1825-stocks-atlas-chemins-par-coeur.test.mjs` forge son dépôt sous `mkdtempSync` de ' +
      'os.tmpdir() (`rmSync` en `t.after`) et y joue la migration par `migrations/lib/joue.mjs`, qui COPIE la ' +
      'migration dans ce dépôt (`copyFileSync`) — sonde `git status --porcelain` avant/après identique, et ' +
      'aucun résidu dans os.tmpdir() ; +1 écrivain le 2026-09-23 (#1897) : `migrations/lib/joue.test.mjs` ' +
      'réécrit (`writeFileSync`) les fichiers du dépôt jetable de `joue.mjs:depot` (`mkdtempSync` de ' +
      'os.tmpdir(), `efface` en `t.after`) pour faire mordre `crees`/`rienTouche` — sonde `git status ' +
      '--porcelain` avant/après identique, et aucun résidu `migr-` dans os.tmpdir() ; +1 lecture le 2026-09-23 (#1739) : la garde du dépôt ' +
      '`guards/lib/pdfHorsCouture.test.mjs` LIT tout fichier de code et tout JSON de configuration, suivi ou ' +
      'non indexé — son banc exige que chaque racine de `racinesBalayees` soit couverte par ce `lit` ' +
      '(knip-exports-baseline.json, vitest.config.ts) ; +1 écrivain le 2026-09-27 (#1806) : ' +
      '`git-hooks/docs-rebuild.test.mjs` pose une cale `git` (`mkdtempSync` + `writeFileSync` sous ' +
      'os.tmpdir(), `rmSync` en finally) sur le dépôt jetable de `instanceDeDepot` — sonde ' +
      '`git status --porcelain` avant/après identique, et aucun résidu dans os.tmpdir() ; +1 écrivain le ' +
      '2026-10-15 (#2603) : `git-hooks/reconstruction.mjs`, atteint par ' +
      '`docs-rebuild.mjs` : l’état, les verrous et les journaux de la reconstruction sous `.git/hooks-git/` des dépôts ' +
      '`instanceDeDepot` sous os.tmpdir() ; ' +
      '`guards/lib/cssImages.test.mjs` (#2603) sauve les mémos d’analyse sous `.git/hooks-git/memos-analyse/` de dépôts ' +
      '`instanceDeDepot` sous os.tmpdir(), retirés en finally ; `guards/lib/memosDAnalyse.test.mjs` (#2603) écrit ses mémos ' +
      'sous des `mkdtempSync` d’os.tmpdir(), retirés par `t.after` ; `hooks/stocks-nominatifs.test.mjs` (#2603, 2026-10-16) ' +
      'sauve les mémos d’analyse de la plage du dépôt réel sous un `mkdtempSync` d’os.tmpdir(), retiré par `t.after` ; +3 écrivains le ' +
      '2026-09-30 (#2132) : `hooks/suivi-lien-guard.test.mjs` et `hooks/inject-suivi.test.mjs` forgent un dépôt ' +
      'jetable (`instanceDeDepot`, sous os.tmpdir(), `rmSync` en finally), et le second y écrit `.git/suivi` ' +
      '(suivi et journal `.journal`) ; `ops/suivi.mjs`, que le lien de session importe, et `ops/suiviFichiers.mjs` (#2460), son écriture atomique, n’écrivent que derrière sa porte ' +
      '`import.meta.main` — sonde `git status --porcelain --ignored` avant/après identique, sur le worktree et ' +
      'sur l’arbre principal ; +1 écrivain le 2026-10-07 (#2460) : `hooks/suivi-ecriture-guard.test.mjs` forge un ' +
      'dépôt jetable (`instanceDeDepot`, sous os.tmpdir(), `rmSync` en finally), la garde n’y écrit rien ; +2 écrivains le 2026-10-04 (#2278) : ' +
      '`mods/verifier.test.mjs` forge ses mods sous `mkdtempSync` de os.tmpdir() (`rmSync` en `t.after`), et ' +
      '`mods/verifier.mjs`, qu’il importe, copie sous un `mkdtempSync` de os.tmpdir() effacé en finally ; ' +
      '`scripts/guards/budget-contexte.test.mjs` forge ses fixtures avec instanceDeDepot sous os.tmpdir(), ' +
      'écrit son evenement.json sous cette racine temporaire et la nettoie par rmSync en finally ; ' +
      '`scripts/guards/ouvertures-des-projets.test.mjs` (#5198) écrit sa fixture de COUCHES et ses refs dans le dépôt ' +
      'jetable d’instanceDeDepot, et son evenement.json dans un autre mkdtempSync de os.tmpdir(). Les deux dossiers ' +
      'sont retirés par t.after. La sonde strace du 2026-11-28 confirme les écritures sous TMPDIR, vide à la sortie, ' +
      'avec `git status --porcelain` identique avant et après. Le blob de l’arbre réel est lu par contenuDuBlob ; ' +
      '`mods/murDeMod.test.mjs` crée ses fichiers de sélection native par mkdirSync/writeFileSync ' +
      'sous mkdtempSync(join(os.tmpdir(), "lint-mod-perimetre-")), puis rmSync en finally ; ' +
      'lancerLint y crée sa configuration temporaire .lint- et la retire en finally ; +1 écrivain le 2026-10-07 (#2187) : ' +
      '`hooks/barriere-outil.test.mjs` forge ses arbres (`.git` dossier ou fichier `gitdir:`, LF et CRLF, sous-module) ' +
      'et y écrit le verrou d’outillage sous `mkdtempSync` de os.tmpdir() (`rmSync` en finally) — l’arbre n’est jamais écrit',
  },
  'mods:check': {
    ecrit: [],
    lit: ['.claude/skills/', 'scripts/mods/', 'scripts/guards/lib/lister.mjs', 'scripts/guards/lib/spawnResilient.mjs', 'src/lib/tableTotale.ts', 'src/lib/ordre.mjs'],
    raison:
      'découvre les mods sous .claude/skills/ (`racinesDeMods`, scripts/mods/racines.mjs, par `listerEntrees` de ' +
      'scripts/guards/lib/lister.mjs, qui réexporte src/lib/ordre.mjs), compose ses env par `tableTotale` (src/lib/tableTotale.ts) et lance par l’hôte ' +
      'de processus (scripts/guards/lib/spawnResilient.mjs) ; chaque ' +
      'mod est COPIÉ, sans les artefacts du moteur, sous `mkdtempSync` de os.tmpdir() : `claude plugin validate --strict`, ' +
      '`claude -p` qui y pose ses types, `tsc --project <copie>` (noEmit du tsconfig posé par le moteur) et ' +
      '`claude plugin test` portent sur la COPIE ; le temporaire est effacé en finally (scripts/mods/verifier.mjs). ' +
      'Le CLI vit hors de l’arbre (PATH, ou cache npm de `npx`)',
  },
  'livraison:plage': {
    ecrit: [],
    lit: ['.claude/soldes/', 'scripts/guards/livraison-plage.mjs', 'scripts/guards/lib/', 'scripts/node-requis.mjs', 'scripts/port-dev.mjs', 'src/lib/coupeAuMot.mjs', 'package.json'],
    raison: RETRAIT_WORKTREE_FERME +
      'aucune écriture : la porte de publication (#2328, scripts/guards/lib/livraison.mjs) lit l’HISTOIRE par git — ' +
      'le graphe de `merge-base origin/main..HEAD`, le patch de chaque fusion contre sa fusion automatique ' +
      '(`merge-tree --write-tree`, dont les objets inaccessibles vont à l’odb, jamais à l’arbre), le journal ' +
      'des messages, et les soldes `.claude/soldes/ref-<N>.md`, `<N>.md` de HEAD ; LIT son code, la porte de ' +
      'version de Node (`engines` de package.json) et ce qu’importe l’hôte git (scripts/port-dev.mjs, src/lib/coupeAuMot.mjs)',
  },
  'comptes:plage': {
    ecrit: [],
    lit: [...DOSSIERS_DES_ZONES, 'scripts/', 'Source/', 'package.json', 'package-lock.json', 'tsconfig.json'],
    raison: RETRAIT_WORKTREE_FERME +
      'la porte des comptes (#2705, scripts/guards/lib/corpusDesComptes.mts) lit l’HISTOIRE par git — ' +
      '`merge-base origin/main..HEAD`, et les images de `src/`, `Source/`, `scripts/`, `package.json` et `tsconfig.json` aux deux bornes (`listerImage`, `lireEnLot`) — ' +
      'et pose chacune une fois sous un `mkdtempSync` d’os.tmpdir(), effacé à la sortie du processus, ' +
      '`node_modules` lié (`lierDependances`), celui de l’arbre ou, quand le verrou du commit en diffère, celui que `npm ci --ignore-scripts` installe sous un autre `mkdtempSync` effacé avec les images (`dependancesDe`), et ses cibles de code produites par SON `genererCode` dans un processus fils (cwd = l’image), ' +
      'puis, son `scripts/` retiré, la mesure deux fois : avec une COPIE de `scripts/`, `package.json` et `tsconfig.json` de l’arbre (le détecteur de la tête), ' +
      'puis avec ceux du commit de base lus par git (`detecteurDuCommit`), les déclarations `scripts/raw/decoupes/` de l’image reposées par-dessus chaque détecteur (`poserLesDeclarations`) ; une mesure en échec se rejoue sur une image neuve, effacée en finally, ' +
      'dont les cibles de code sont produites par le `genererCode` du détecteur ; chaque image se mesure dans un processus tsx fils ; ' +
      'puis l’inventaire de la dette de l’arbre (#3021, scripts/guards/lib/inventaireDeDette.mts) se rend sur la sortie et, ' +
      'en CI, au résumé du job (`GITHUB_STEP_SUMMARY`, hors de l’arbre) ; aucune écriture dans l’arbre',
  },
  'test:corpus': {
    ecrit: [],
    lit: LIT_DES_AUDITS,
    raison: ERE_HORS_ARBRE + 'Les audits et rendus du dépôt réel lisent leurs corpus. `scripts/corpus/docs/manual-docs-ratchet.test.mjs` ' +
      'lit la table de routage d’AGENTS.md pour vérifier que les docs à plat sont atteignables. Les copies, mutations et rapports des bancs ' +
      'restent sous os.tmpdir(), retirés en finally. Les générateurs importés gardent leurs écritures derrière leur porte CLI ; ' +
      'les rendus sont lus sans publication dans l’arbre. Les bancs des workflows (scripts/test/lib/bancWorkflows.mjs) atteignent ' +
      'livreForge.testkit.mjs (#5573) : avecLivresForges pose ses livres sous un mkdtempSync d’os.tmpdir(), retiré par rmSync en finally.',
  },
  'test:corpus-isole': {
    ecrit: [],
    lit: LIT_DES_AUDITS,
    raison: ERE_HORS_ARBRE + 'Les audits du dépôt réel joués sans concurrence lisent leurs corpus ; les mémos du périmètre (node_modules/.cache/perimetre) se lisent sans s’écrire, la dérivation pose son entrée et sa sortie sous un `mkdtempSync` d’os.tmpdir(), retiré en finally, et leurs stocks se lisent sans réécriture.',
  },
  'test:ops': {
    ecrit: [],
    lit: [...DOSSIERS_DES_ZONES, 'scripts/', 'oxlint.config.mjs', '.claude/workflows/', '.claude/agents/', '.claude/skills/harnais/', '.claude/settings.json', '.claude/credo.md', '.codex/hooks.json', '.github/workflows/', 'knip.json', 'knip-exports-baseline.json'],
    raison: RETRAIT_WORKTREE_FERME +
      'chevauchements.test.mjs (#6602) prend un dépôt instanceDeDepot sous os.tmpdir() et y écrit ses objets git (ecrireBlob, poserDansIndex sur un index jetable d’un mkdtempSync d’os.tmpdir(), ecrireArbre, commitSansRef), les deux retirés en finally ; ' +
      'session-start.test.mjs copie les configurations réelles .claude/settings.json et .codex/hooks.json, le credo .claude/credo.md et les scripts des hooks dans ses fixtures mkdtempSync sous os.tmpdir(), retirées par t.after ; ses mutations de configuration, hooks, credo et reçus restent dans ces fixtures ; ' +
      'les bancs des workflows (scripts/test/lib/bancWorkflows.mjs) atteignent livreForge.testkit.mjs (#5573) : avecLivresForges pose ses livres sous un mkdtempSync d’os.tmpdir(), retiré par rmSync en finally ; ' +
      'session-start.mjs importe compat-cli.mjs ; le préflight charge registre.mjs dynamiquement via chargerRegistres, jamais runCompat ni atomicWrite ; session-start.test.mjs importe directement bootstrap-conteneur.mjs ; ' +
      'les CLI réellement lancés par session-start.test.mjs sont inject-project-credo.mjs et bootstrap-conteneur.mjs, avec cwd, CLAUDE_PROJECT_DIR et chemin de reçu dans la fixture temporaire ; CLAUDE_CODE_REMOTE=false ferme bootstrap avant tout prérequis ; seul le reçu natif valide est écrit dans la fixture, son absence hors ops et après panne étant éprouvée ; ' +
      'session-runtime.mjs écrit cartes, bootstrap, demande d’arrêt et temporaires dans le registre machine .git/sessions ; session.test.mjs lui injecte uniquement des dossiers mkdtempSync sous os.tmpdir(), supprimés en after ; ' +
      'session-limite.mjs ne fait que lire la queue du transcript et signale au suivi par editer de suivi.mjs, dans le dossier de suivis passé ; session-limite.test.mjs lui passe seulement des mkdtempSync sous os.tmpdir(), y écrit ses transcripts et son suivi, et les retire par t.after ; ' +
      'session-codex.mjs écrit son journal JSONL et stderr dans le dossier de registre injecté ; session-codex.test.mjs injecte seulement des mkdtempSync sous os.tmpdir(), y écrit les doubles app-server et y retire les fixtures après exit des enfants ; ' +
      'session-transitions.mjs ajoute au dossier de registre injecté le journal JSONL <id>.claude.jsonl ; session.test.mjs et session-codex.test.mjs lui injectent seulement des mkdtempSync sous os.tmpdir() ; ' +
      'session-train.test.mjs écrit ses scripts Node et PowerShell, requêtes, réponses, certificats, marqueurs JSON et journal dans ses mkdtempSync sous os.tmpdir(), retirés en finally ou t.after après la fin des processus ; le cwd réel et processusJob.cs sont seulement lus ; ' +
      'session-version.mjs installe Codex côte à côte sous ~/.cache/wfrp-codex, hors de l’arbre, en tâche détachée ; son banc injecte dossier de versions, registre, npm-cli.js et lanceur ; ses versions, verrous, journal, npm-cli.js factice, pilote et préchargement sans réseau de l’entrée CLI s’écrivent dans un mkdtempSync sous os.tmpdir(), retiré par t.after après l’arrêt des enfants ; session-harnais.test.mjs lit les hooks réels sous .claude/skills/harnais/ et les exécute avec ses interfaces injectées, sans écrire ce dossier ; ' +
      'session.test.mjs importe repartition.mjs pour surfaceDe et projeter, fonctions pures sans lecture ni écriture fs ; ses mkdirSync et appendFileSync de traces sont fermés dans executer(registre), que ce banc n’appelle pas ; aucune lecture ni écriture de trace n’est atteinte par ce chemin ; ' +
      'son JobHost Windows ne lance au banc que des enfants Node neutres sous ces dossiers temporaires, jamais Windows Terminal ni un agent ; le lancement WT et l’inventaire sont injectés, et lancerAgent ne lance au banc que des enfants Node neutres sous os.tmpdir() ; ' +
      'chantier.mjs (#4339) crée et lie en dur le node_modules d’un worktree conteneur (lierNodeModules) ; ses bancs ne lui passent que le dépôt jetable de depotGabarit.mjs et son worktree sous os.tmpdir() ; ' +
      'fraicheur-docs.mjs ne reçoit des bancs chantier que leurs dépôts jetables sous os.tmpdir(), ou un copierDocs injecté ; aucun ledger du principal réel n’est écrit ; ' +
      'aucun module atteint n’écrit DANS l’arbre (la liste des écrivains atteints vit au cliquet ' +
      '`ecrivainsAtteints.test.mjs`, pas ici) : les bancs écrivent sous os.tmpdir() — leurs dossiers de ' +
      '`mkdtempSync`, ou les dépôts jetables de `depotGabarit.mjs`, dont toutes les écritures visent ' +
      'os.tmpdir() —, et un module dont l’écriture réelle vise un autre lieu la tient derrière sa porte ' +
      '`import.meta.main`. Les cas qui demandent une explication : `knip-exports-ratchet.mjs` (seul ' +
      '`--sync`, sous la porte de `main()`, écrirait la baseline ; scripts/ops/knip-exports-ratchet.test.mjs écrit et retire uniquement ses fixtures de configuration et de bibliothèque sous os.tmpdir()), `ruleset-main.mjs` (le corps du ruleset ' +
      'part par un fichier de os.tmpdir(), depuis `executer`, que les tests n’appellent jamais), ' +
      '`projet.mjs` (#5233 : `poserLeProjet` écrit `projets/<nom>/`, `COUCHES` et `docs/architecture.md` dans le dépôt réel sous la porte `import.meta.main` seule ; ' +
      'projet.test.mjs lui passe une copie de travail sous un mkdtempSync d’os.tmpdir(), où `src/` et `node_modules/` sont des liens symboliques en lecture, y écrit la config Vitest, chargée en natif sans temporaire (`--configLoader native`), et y lance Vitest sur la recette du projet posé, le cache de Vite sous cette copie, retirée par t.after), ' +
      '`suivi.mjs` et `suiviFichiers.mjs` (#2460) (ils écrivent `.git/suivi/<N>.json` et `<N>.mesure.json`, dans le répertoire git COMMUN et ' +
      'non dans l’arbre, sous sa porte ; ses tests lui passent un dossier de `mkdtempSync`), et `test/verrou.mjs` ' +
      'qu’il atteint (+1 écrivain le 2026-10-05, #2279 : le verrou `.<nom>.verrou` voisin du fichier écrit, le verrou de mesure `.<N>.mesure.verrou` (#2460), leur temporaire et leur reprise, dans ce même ' +
      'dossier, sous cette même porte, et sous `mkdtempSync` en test) ; `synchroniser.mjs` (#2187 : il avance ' +
      'l’arbre PRINCIPAL — fichiers W′, `.git/index`, `.git/index.lock`, `.git/synchro/`, `.git/synchro-conflits/` — ' +
      'sous sa porte `import.meta.main` ; son banc ne le joue que sur des dépôts `instanceDeDepot` sous os.tmpdir()) ; ' +
      '`reconstruction.mjs` (#2603), atteint par `synchroniser.mjs` et `bootstrap-conteneur.mjs` : son état, ses verrous et ses ' +
      'journaux vivent sous `.git/hooks-git/`, hors de l’arbre, et ses bancs ne le jouent que sur des dépôts `instanceDeDepot` ' +
      'sous os.tmpdir() ; `ecritureJsonAtomique.mjs` (scripts/guards/lib), atteint par `publier.mjs`, ' +
      'pour `vigie.mjs` (#2280, #2603 : les mémoires machine des verdicts et des têtes de l’origine, et leurs verrous, sous `<arbre principal>/.git/vigie/`, répertoire git ' +
      'COMMUN, hors de l’arbre ; ses bancs `vigie.test.mjs` et `ci.test.mjs` n’écrivent que sous `mkdtempSync`) ; ' +
      '`reprendre-file.mjs` ne peut ajouter au résumé GitHub que sous sa porte CLI ' +
      '`import.meta.main` ET si `GITHUB_STEP_SUMMARY` est défini ; ' +
      'le runner fournit ce fichier hors du dépôt, et le banc CLI le remplace par un fichier de ' +
      '`mkdtempSync` sous os.tmpdir(), avec événement CI rouge, configuration GitHub temporaire et tokens GitHub vides, sans API ni écriture dans l’arbre ; ' +
      'LIT .github/workflows/ parce que `CHEMIN` de `canari.test.mjs` et le test « les contextes se LISENT ' +
      'dans le ci.yml réel » de `ruleset-main.test.mjs` lisent les workflows RÉELS, et ' +
      'scripts/guards/lib/ par le stock de `fermetures-non-citees.mjs` ; LIT tout fichier JavaScript suivi ' +
      'ou à suivre (`git ls-files -co --exclude-standard` : scripts/, .claude/workflows/, ' +
      'oxlint.config.mjs), que la porte `workflows.test.mjs` parse pour y RECONNAÎTRE les scripts de workflow et ' +
      'les bancs qui importent `jouer-workflow.mjs` (`reconnaissanceDuDepot`, `bancsDeWorkflowDuDepot`), sans ' +
      'processus fils ; LIT .claude/agents/ (le cliquet d’EXCEPTIONS_MECANIQUES exige `.claude/agents/<type>.md`) ; ' +
      '`workflows-joues.test.mjs` joue les scripts de .claude/workflows/ EN PLACE, sur l’arbre réel ; ' +
      'LIT knip.json (le cliquet d’exports le relit). ' +
      'Ce que `soldesSuivis()` lirait de .claude/soldes/ n’est atteint que par le `main()` du script, ' +
      'gardé par `import.meta.main` (fermetures-non-citees.mjs) : les tests passent leurs ' +
      'PROPRES dépôts jetables, et la sonde n’a mesuré aucune lecture sous .claude/soldes/ ; ' +
      '+1 écrivain le 2026-09-18 (#1813) : `plageFermante.test.mjs` prend ses dépôts jetables à ' +
      '`instanceDeDepot` (os.tmpdir()) et y pose `.claude/soldes/42.md` avant de commiter — lire une plage ' +
      'et le solde qu’un commit emporte exige de VRAIS commits ; `rmSync` en finally, et sonde ' +
      '`git status --porcelain` avant/après identique sur l’arbre du dépôt',
  },
  'test:runner': {
    ecrit: [],
    lit: ['scripts/', 'package.json', '.npmrc', '.claude/settings.json', '.codex/hooks.json', 'vitest.config.ts'],
    raison: RETRAIT_WORKTREE_FERME + ERE_HORS_ARBRE +
      'gitDeBanc.test.mjs importe installer du collecteur et ses dépendances sous scripts/ : aucune SORTIE fournie, aucun flush appelé ; ' +
      'ses captures Git restent en mémoire sur des dépôts instanceDeDepot sous os.tmpdir(), restaurés puis supprimés en finally ; ' +
      'chaque cas fabrique son arbre sous os.tmpdir() (`mkdtempSync`), y compris son node_modules/.cache ; ' +
      'LIT package.json (les scripts que le runner relaie) et .npmrc (copié par scripts/node-requis.test.mjs ' +
      'dans son faux arbre, le 2026-09-24, #1801), et les deux configurations de hooks d’agent ' +
      '(.claude/settings.json, .codex/hooks.json : scripts/node-requis.test.mjs y lit les modules lancés, ' +
      'le 2026-09-27, #1801) ; +1 écrivain le 2026-10-05 (#2279 N0) : `test/verrou.test.mjs` fait se disputer ' +
      'le verrou par des processus réels sous un `mkdtempSync` de os.tmpdir() (`rmSync` en finally) ; ' +
      '`scripts/test/perimetre.test.mjs` forge ses dépôts avec mkdtempSync(tmpdir()), mémos compris, et les nettoie par t.after ; ' +
      '+1 écrivain le 2026-10-07 (#2400) : `lintStage.mjs`, atteint par `perimetre.mjs`, dont le banc injecte le lanceur de lint ; ' +
      '+1 le 2026-10-07 (#2404) : `scripts/gen-formats.test.mjs` atteint `ecrireOuVerifier` par le générateur, ' +
      'sans jamais passer sa porte d’écriture `import.meta.main` (formats calculés en mémoire) ; +1 le 2026-10-07 (#2400, fusion de #2456) : ' +
      '`fraicheur-docs.mjs`, atteint par `perimetre.mjs` → `selection-des-derives.mjs` → `build-all.mjs`, n’écrit sa preuve ' +
      '(node_modules/.cache/docs-fraicheur.json) que depuis `executer` sous la porte `import.meta.main` de build-all.mjs, ' +
      'que les bancs de la gate n’appellent pas ; +1 le 2026-10-15 (#2603) : `purgerPerimes.mjs`, atteint par `perimetre.mjs` → ' +
      '`memosDAnalyse.mjs`, ne purge que le dossier de mémos de son appelant (node_modules/.cache/perimetre, ou un ' +
      '`mkdtempSync` d’os.tmpdir() des bancs)',
  },
  'noyau:chargement': {
    ecrit: [],
    lit: [...DOSSIERS_DES_ZONES, 'scripts/', 'Source/', 'package.json', 'tsconfig.json'],
    raison: RETRAIT_WORKTREE_FERME +
      'La garde de chargement (#3058, scripts/guards/chargement-en-premier.mjs) : `git ls-files` des zones (`ZONES` : ' +
      'les zones de COUCHES qui survivent, hors de `racine`), puis des ' +
      'travailleurs (scripts/guards/lib/chargementDUnModule.mjs) qui chargent chaque module par le module runner de Vite ' +
      '(`configFile: false`, aucune config recompilée), avec le greffon `proseSource()` (scripts/source/prose-source-plugin.mjs), ' +
      'qui LIT Source/ pour la prose adressée ; la liste des modules et la sortie de chaque travailleur vont sous un `mkdtempSync` d’os.tmpdir(), effacé ' +
      'en finally (`spawnBorne`, scripts/guards/lib/processusBorne.mjs) ; LIT les zones chargées, son code, ' +
      '`package.json` (`engines`, scripts/node-requis.mjs) et tsconfig.json (transformation de Vite) ; aucun module des ' +
      'zones n’écrit dans l’arbre à son chargement',
  },
  'test:docs': {
    ecrit: [],
    lit: [
      'docs/', ...DOSSIERS_DES_ZONES, '.claude/memory/', 'scripts/docs/', 'scripts/guards/lib/', 'scripts/test/partition.mjs',
      'scripts/lancer-local.mjs', 'scripts/outillage-local.mjs', 'scripts/port-dev.mjs', 'CLAUDE.md',
      'scripts/etape-profilee.mjs',
      'scripts/git-hooks/', 'scripts/hooks/',
      'scripts/test/verrou.mjs', 'scripts/test/memoire.mjs', 'scripts/test/mesures.mjs', 'scripts/test/memoire-precharge.cjs', 'scripts/test/verrouGestesLourds.mjs', 'scripts/test/gitDeBanc.mjs',
      'scripts/test/node-tests.mjs', 'scripts/node-requis.mjs',
      'scripts/raw/', 'scripts/gen-registry.mjs', 'Source/',
      'scripts/gates/', 'scripts/ops/reprendre-file.mjs', 'scripts/ops/ruleset-main.mjs',
      'scripts/art-ref/',
      '.claude/settings.json', '.github/workflows/', '.gitignore', 'package.json', 'patches/',
    ],
    raison: RETRAIT_WORKTREE_FERME +
      'LIT scripts/etape-profilee.mjs : build-all partage les annonces de progression et leur mesure avec les gestes ops ; ' +
      'scripts/docs/check-doc-refs.test.mjs écrit et supprime ses cibles de suites dans des fixtures sous os.tmpdir(), retirées en finally ; sa CLI lit ces fixtures sans publication ; ' +
      'les bancs fraîcheur écrivent leur cache dans leurs dépôts sous os.tmpdir(), supprimés en finally ; ' +
      'ecrireJsonAtomique (scripts/guards/lib/ecritureJsonAtomique.mjs), atteint par les bancs de certification, écrit uniquement leurs caches de fixtures sous os.tmpdir() ; ' +
      'fixtures sous os.tmpdir(), dont celles de scripts/docs/lib/jsdocUnion.test.mjs ' +
      '(jsdoc-native-, zod-native-, union-optional-native-, supprimées en finally) ; ' +
      'scripts/docs/lib/plateforme-win32-fs.test.mjs écrit ses douze fixtures de décodage sous os.tmpdir(), préfixe plateforme-win32-decodage-, ' +
      'puis supprime chaque dossier par rmSync en finally ; ' +
      '`build-passifs.test.mjs` crée ses instances jetables après avoir prouvé ' +
      'os.tmpdir() hors racine canonique par `canoniser` et `relatifSousRacine`, puis exige l’instance hors ' +
      'arbre ; son finally supprime l’instance et exige son absence. TMP/TEMP dans la racine est refusé ' +
      'avant `instanceDeDepot` ; lit les docs et la mémoire RÉELS (les gardes de liens et de références les ' +
      'parcourent en place) ' +
      'et scripts/guards/lib/ (`check-plans-anchors.test.mjs` lit le code de `lister.mjs` et importe ' +
      '`depotGabarit.mjs`), sans rien y écrire ; LIT les trois modules du lanceur local que `build-all.mjs` ' +
      'ramène (sonde 2026-09-08, 50 lectures) ; LIT les fiches et les paquets livrés des projets sous projets/ ' +
      'quand `scripts/docs/build-dossiers-de-chapitre.test.mjs` rend leur état des lieux. ' +
      '`scripts/docs/lib/enregistreur-lectures.test.mjs` charge `src/lib/coupeAuMot.mjs` depuis une fixture ' +
      'pour vérifier la mesure d’un module préchauffé ; ' +
      'LIT scripts/raw/ et scripts/gen-registry.mjs : `scripts/docs/generateurs-contrat.test.mjs` charge les modules ' +
      'des générateurs de `GENERATORS`. LIT Source/ : `scripts/docs/rendre-cible.test.mjs` vérifie le rendu des ' +
      'catalogues de l’Atlas par `build-catalogs.mjs`, qui lit les chapitres. LIT les sources, configurations et inventaires du runbook ' +
      'par `build-reprise.test.mjs` et `rendre` (sonde du 2026-10-07, #2499 : zéro écriture mesurée). ' +
      '`scripts/gates/toutes.mjs` atteint `purgerPerimes`, mais `principal` reste derrière `import.meta.main` ; ' +
      'ni ses mkdir/writeFile ni sa purge ne sont appelés. `scripts/ops/reprendre-file.mjs` garde sa CLI ' +
      'derrière `import.meta.main` : `reprendreFile` et appendFileSync sous GITHUB_STEP_SUMMARY ne sont pas appelés. ' +
      'Les seules sorties de la sonde de lectures sont archivées hors arbre ; +2 écrivains le 2026-10-15 (#2603) : ' +
      '`docs/lib/ecrivain-derives.test.mjs` joue la course passe/post-hook dans un dépôt `instanceDeDepot` sous os.tmpdir() ' +
      '(générateur lent et signaux sous `mkdtempSync`, `rmSync` en finally) ; il importe `docs-rebuild.mjs`, qui atteint ' +
      '`reconstruction.mjs` (état, verrous et journaux sous `.git/hooks-git/` des seuls dépôts jetables) ; ' +
      '`miroirs-d-agents.mjs` y atteint `memosDAnalyse.mjs`, dont les ' +
      'mémos ne s’écrivent que sous `<git-common-dir>/hooks-git/memos-analyse/`, hors de l’arbre, et seulement par un post-hook ' +
      'ou une porte que les bancs ne jouent que dans des dépôts `instanceDeDepot` sous os.tmpdir()'
  },
  'deps:unused': {
    ecrit: [],
    lit: [
      ...DOSSIERS_DES_ZONES, 'scripts/', 'server/', 'docs/', 'Source/', 'package.json', 'knip.json', 'knip-exports-baseline.json',
      'tsconfig.json', 'vitest.config.ts', 'oxlint.config.mjs', '.gitignore', 'CLAUDE.md',
    ],
    raison:
      'knip et le cliquet LISENT ; la baseline ne s’écrit que sous `--sync`, absent de la commande de ci.yml ; ' +
      'LIT docs/ et Source/ — la passe knip OUVRE docs/donnees.md et les trois chapitres ' +
      'Source/ que des tests adressent en tête de module (Psychologie, Aux Armes ANNEXE III, Artefacts ' +
      'magiques) : deux passes d’enregistreur, même ensemble de 5 (2026-09-08) — c’est cette lecture-là ' +
      'qui met la gate sous la clé COMPLÈTE',
  },
  'test:recette': {
    ecrit: [],
    lit: ['scripts/recette/', 'scripts/web/', 'scripts/qc/lib/pngDecode.mjs', 'scripts/qc/lib/pngEncode.mjs', 'package.json'],
    raison: RETRAIT_WORKTREE_FERME + 'le profil de navigateur et les captures vivent hors de l’arbre (le banc capture sous os.tmpdir() et l’efface) ; LIT le dériveur de port qu’il éprouve ; le banc du constructeur de pages (#5547) bâtit et sort son mini-projet sous os.tmpdir()',
  },
  typecheck: {
    ecrit: [],
    lit: [...DOSSIERS_DES_ZONES, 'scripts/', 'server/', 'tsconfig.json', 'package.json', 'vitest.config.ts'],
    raison:
      '`tsc --noEmit --incremental false` : aucune sortie, aucun `.tsbuildinfo` ; LIT package.json et ' +
      'vitest.config.ts (mesurés à la sonde, hors des deux racines de `include`)',
  },
  'pont:godot': {
    ecrit: [],
    ...lectureDesZones(['godot'], ['scripts/', 'Source/', 'tsconfig.json', 'package.json']),
    raison:
      '`vite build` du pont de Godot (hotes/godot/construire.mjs, #2928) sans `--sortie` : `write: false`, le bundle reste ' +
      'en mémoire, exécuté dans un `node:vm`, et rien ne s’écrit ; `configFile: false`, donc aucune config recompilée ; LIT les zones, scripts/ ' +
      '(l’entrée d’hôte `scripts/entree-d-hote.mjs` et le greffon `proseSource()`), Source/ (la prose adressée que le ' +
      'greffon matérialise) et tsconfig.json (`transformWithOxc` de Vite). `--pont-seul` ne charge aucun asset : ' +
      '`chargerAssets` (hotes/godot/asset/charger.mjs) n’est appelé que par `editeur`, `modeleDExport` et `deposerLesAssets` ' +
      '(hotes/godot/construire.mjs), sous `--sonde`, `--rendus`, `--coop`, `--export`, `--bureau` et `--ouvrir` ; aucun écrivain ne joue : ' +
      '`recupererModeles` (#2948) ne joue que sous ces six modes, `deposerLesModeles` (hotes/godot/listage.mjs) que ' +
      'sous `--export` et `--bureau`, dans leur `--sortie` (#3778), `deposerLesPlanches` (hotes/godot/planches.mjs, #3935) que sous `--export`, ' +
      '`deposerLesAvis` (hotes/godot/avis.mjs, #4063) que sous `--export` et `--bureau`, dans leur `--sortie` ; ' +
      'le stockage du bundle exécuté est `stockageDuProcessus(null)` (hotes/godot/stockage.mjs, #3009), en mémoire seule ; ' +
      'la copie importée du projet (`surUneCopie`, `mettreAJourLaCopie`, hotes/godot/construire.mjs, #3935), son marqueur ' +
      '(`ecrireTexteAtomique`) et son verrou (`prendreVerrouAsync`, scripts/test/verrou.mjs) ne jouent que sous `--sonde`, ' +
      '`--rendus`, `--coop`, `--export`, `--bureau` et le pilotage natif (`piloter`), et seulement sous `~/.cache/wfrp-godot-copies/`',
  },
  'godot:sonde': {
    ecrit: [],
    ecritFerme: {
      'hotes/godot/projet/modeles/':
        '`recupererModeles` (hotes/godot/asset/release.ts, #2948) y dépose `<id>.glb`, tiré de la Release ou du cache ' +
        '`~/.cache/wfrp-modeles-3d/` (hors de l’arbre), seulement s’il y manque ou n’a pas la somme de sa provenance commitée, ' +
        'par temporaire exclusif puis renommage (`ecrireTexteAtomique`) : un lecteur concurrent voit l’absent, l’ancien ou ' +
        'le GLB de somme épinglée, jamais un fichier partiel ; `/modeles/*.glb` est gitignoré (hotes/godot/projet/.gitignore) ' +
        'et sa seule autre gate lectrice du dossier, `personnage-3d:tests` (#3145, ses manifestes), suit `godot:sonde` dans la ' +
        'lane `types` du rejeu local (`LANE_LOCALE_DE_JOB`), une SÉRIE dans l’ordre du fichier (`lanesDeCi`) : elle ne lit ' +
        'qu’après l’écriture ; en CI, elle a le runner du job `migrations`, où `recuperer-modeles.mjs` la précède',
      'projets/':
        'le pont vivant (hotes/godot/vivant.mjs, #3945), que chaque recette reçoit en `--pont=` et que le pont natif lance ' +
        'à son premier `rejoindre`, sert le dépôt réel (`servir({ depot })`) : `servirLeDepot` (hotes/godot/servir.mjs) n’y ' +
        'écrit un projet manuscrit qu’à un `PUT depot/<id>`, que seul l’enregistrement de l’éditeur envoie (`_deposer`, ' +
        'hotes/godot/projet/scripts/editeur.gd), que seule la recette `editeur-navire.gd` ouvre, sur le pont figé ' +
        '(`pont_fige.gd`), dont `requeter` n’envoie aucune requête ; les seules recettes qui ouvrent le pont vivant, ' +
        '`partie-vivante.gd` et `campagne.gd`, jouent une partie (`Combat.tscn`) et n’ouvrent pas l’éditeur',
    },
    ...lectureDesZones(['godot'], ['scripts/', 'Source/', 'tsconfig.json', 'package.json']),
    raison:
      '`godot --headless --import`, `--check-only` de chaque script puis exécution des recettes sous `recettes/` ' +
      'déclarant `const RECETTE_AUTONOME := true` (hotes/godot/construire.mjs, #2928, plan M-f), sur ' +
      'une COPIE du projet sous `os.tmpdir()`, que la sonde efface : l’import n’écrit pas `hotes/godot/projet/.godot/` ; ' +
      'le binaire épinglé vit hors de l’arbre (`~/.cache/wfrp-godot/`, ou `GODOT`) ; LIT hotes/ (le projet et son ' +
      'constructeur), scripts/ (`listerDossier`, l’entrée d’hôte et le greffon de prose), les zones du noyau chargées ' +
      'par `chargerAssets`, leurs catalogues et Source/ (prose adressée), tsconfig.json et package.json ; ' +
      'le contrat d’asset et ses écrivains sont chargés par l’entrée Vite, hors de la fermeture statique des imports. ' +
      'Chaque recette reçoit `--pont=<hotes/godot/vivant.mjs>`, qui bâtit le bundle en mémoire (`write: false`). ' +
      'Écrit sous hotes/godot/projet/modeles/ les seuls GLB, et peut écrire sous projets/jeu-de-role/ par le pont vivant ' +
      '(`ecritFerme`) ; `deposerLesModeles` (hotes/godot/listage.mjs, #3778) n’écrit que sous `--export` et `--bureau`, ' +
      '`deposerLesPlanches` (hotes/godot/planches.mjs, #3935) que sous `--export`, `deposerLesAvis` (hotes/godot/avis.mjs, #4063) ' +
      'que sous `--export` et `--bureau`, dans leur `--sortie` ; le stockage du pont vivant ' +
      '(`stockageDuProcessus`, hotes/godot/stockage.mjs, #3009) est le fichier que chaque recette reçoit en ' +
      '`--stockage=`, `stockage.json` dans la COPIE du projet, donc hors de l’arbre. La COPIE est jetable, tirée de la ' +
      'copie importée du projet gardée hors de l’arbre (`surUneCopie`, hotes/godot/construire.mjs, #3935) : ' +
      '`mettreAJourLaCopie` y copie le projet sous `~/.cache/wfrp-godot-copies/<version>/<empreinte du chemin>`, ' +
      'y pose son marqueur `<copie>.json` par `ecrireTexteAtomique` (scripts/guards/lib/ecritureJsonAtomique.mjs, renommage ' +
      'par renommageResilient.mjs) et la garde par le verrou `<copie>.verrou` (`prendreVerrouAsync`, scripts/test/verrou.mjs, ' +
      'temporaire et reprise à côté du verrou) : rien sous l’arbre ; `godot:rendus`, `godot:coop` et `godot:recette` ' +
      'passent par la même copie',
  },
  'godot:web': {
    ecrit: [],
    ecritFerme: {
      'dist/godot/': 'export Web Godot, paquets et avis de licences sous la sortie ignorée par git',
      'hotes/godot/projet/modeles/': 'mêmes GLB épinglés et mêmes écritures atomiques que `godot:sonde`, avant lui dans le job godot',
    },
    ...lectureDesZones(['godot'], ['scripts/', 'Source/', 'tsconfig.json', 'package.json']),
    raison: 'Le constructeur Godot exporte depuis sa copie importée et produit le pont, les paquets, les planches et les licences sous dist/godot/. Les caches sont hors du dépôt.',
  },
  'godot:rendus': {
    ecrit: [],
    ecritFerme: {
      'hotes/godot/projet/modeles/':
        'le même dépôt que `godot:sonde` (`deposerLesAssets`, hotes/godot/construire.mjs) : `recupererModeles` n’y écrit ' +
        'un `<id>.glb` que s’il y manque ou n’a pas la somme de sa provenance, par temporaire exclusif puis renommage ; ' +
        '`godot:rendus` a son job dans ci.yml, sur son runner, et suit `godot:sonde` dans la lane `types` du rejeu local ' +
        '(`LANE_LOCALE_DE_JOB`), une SÉRIE : il ne lui reste rien à écrire, et la gate lectrice du dossier, ' +
        '`personnage-3d:tests`, suit `godot:sonde` dans la lane',
    },
    ...lectureDesZones(['godot'], ['scripts/', 'Source/', 'tsconfig.json', 'package.json']),
    raison:
      '`godot --headless --import`, puis chaque recette sous `recettes/` déclarant `const RECETTE_RENDUE := true` jouée ' +
      'en rendu réel sous `--rendering-method gl_compatibility`, le rendu du Web (`--rendu`, #5037 : `forward_plus` se joue au canari, et ' +
      '`npm run godot:rendus -- --rendu forward_plus` rejoue les deux), menées de front deux cœurs chacune, son moteur et son pont (hotes/godot/construire.mjs, #3951, #3950), ' +
      'sur une COPIE du projet sous `os.tmpdir()`, que le mode efface, ' +
      'tirée de la copie importée de `godot:sonde`, hors de l’arbre (`~/.cache/wfrp-godot-copies/`, `surUneCopie`, #3935), et sur un écran (`xvfb-run` sans `DISPLAY`) ; ' +
      'LIT ce que lit `godot:sonde` : hotes/ (le projet et son ' +
      'constructeur), scripts/, les zones du noyau chargées par `chargerAssets`, leurs catalogues et Source/, ' +
      'tsconfig.json et package.json. Écrit sous hotes/godot/projet/modeles/ les seuls GLB (`ecritFerme`) ; ' +
      '`deposerLesAvis` (hotes/godot/avis.mjs, #4063) n’écrit que sous `--export` et `--bureau`, dans leur `--sortie` ; ' +
      'le stockage du pont (hotes/godot/stockage.mjs, #3009) n’y est jamais ouvert, faute de pont vivant',
  },
  'godot:coop': {
    ecrit: [],
    ecritFerme: {
      'hotes/godot/projet/modeles/':
        'le même dépôt que `godot:sonde` (`deposerLesAssets`, hotes/godot/construire.mjs) : `recupererModeles` n’y écrit ' +
        'un `<id>.glb` que s’il y manque ou n’a pas la somme de sa provenance, par temporaire exclusif puis renommage ; ' +
        '`godot:coop` suit `godot:sonde` dans le job `godot` de ci.yml comme dans la lane `types` du rejeu local ' +
        '(`LANE_LOCALE_DE_JOB`), une SÉRIE : il ne lui reste rien à écrire',
      'server/.wrangler/':
        '`wrangler dev` (`npm run relay:dev`, lancé par `leRelayLocal`, scripts/recette/relayLocal.mjs, #3009) y bâtit le ' +
        'Worker sous `tmp/`, qu’il vide à son arrêt ; l’état du Durable Object va au dossier temporaire de ' +
        '`--persist-to`, que le mode efface ; `.wrangler/` est gitignoré (server/.gitignore), et la seule autre gate ' +
        'lectrice de server/, `server:typecheck`, ne compile que `server/src/` (server/tsconfig.json)',
    },
    ...lectureDesZones(['godot'], ['scripts/', 'server/', 'Source/', 'tsconfig.json', 'package.json']),
    prerequis: [{ chemin: 'server/node_modules', pose: 'npm --prefix server ci' }],
    raison:
      '`godot --headless --import` sur une COPIE du projet sous `os.tmpdir()`, que le mode efface, ' +
      'tirée de la copie importée de `godot:sonde`, hors de l’arbre (`~/.cache/wfrp-godot-copies/`, `surUneCopie`, #3935), puis le relay local ' +
      '(`npm run relay:dev`, server/, sur un port libre de la boucle locale, son état sous `os.tmpdir()`) et les deux ' +
      'recettes de la coop (`RECETTES_DE_LA_COOP`, hotes/godot/construire.mjs, #3009) lancées ensemble, chacune avec ' +
      '`--pont=<hotes/godot/vivant.mjs>`, `--stockage=` et ses données d’utilisateur dans la COPIE ; LIT ce que lit ' +
      '`godot:sonde`, et server/ (le Worker, sa config et ses dépendances). Le relay est arrêté à la fin, son groupe de ' +
      'processus entier ; `deposerLesAvis`, `deposerLesModeles` et `deposerLesPlanches` n’écrivent que sous `--export` ' +
      'et `--bureau`',
  },
  'godot:recette': {
    ecrit: [],
    ecritFerme: {
      'hotes/godot/projet/modeles/':
        'le même dépôt que `godot:sonde` (`deposerLesAssets`, hotes/godot/construire.mjs, par `preparerLePilotage`) : ' +
        '`recupererModeles` n’y écrit un `<id>.glb` que s’il y manque ou n’a pas la somme de sa provenance, par ' +
        'temporaire exclusif puis renommage ; `godot:recette` suit `godot:sonde`, ' +
        '`godot:rendus` et les gates du jeu de rôle dans la lane `types` du rejeu local (`LANE_LOCALE_DE_JOB`), une ' +
        'SÉRIE, et a son job dans ci.yml, sur son runner (#5037)',
    },
    ...lectureDesZones(['godot'], ['scripts/', 'Source/', 'tsconfig.json', 'package.json']),
    raison:
      'Le lot natif (`hotes/godot/lot-de-recettes.mjs --natif`, #3945) prépare sous `os.tmpdir()` le bundle du pont ' +
      'et un clone de la copie importée hors de l’arbre (`~/.cache/wfrp-godot-copies/`). Les jeux `combat`, `editeur` et ' +
      '`compendium` se jouent de front (`jeuxPilotesDeFront`, #3412) par `recette.mjs --natif`. Chaque processus lit ' +
      'le bundle, sert le jeu sans export (`servir.mjs`), possède son stockage du pont (`stockageDuProcessus(null)`) ' +
      'et lance Godot `--headless` sur son clone jetable (`piloter`, hotes/godot/construire.mjs). Les parcours ' +
      '`editeur` et `compendium` servent chacun un dépôt temporaire pour leurs enregistrements. La préparation et les ' +
      'copies sont effacées. Les journaux vont sous `dist/godot-recettes/`, que git ignore et qu’aucune gate ne lit. ' +
      'LIT ce que lit `godot:sonde` et écrit sous hotes/godot/projet/modeles/ les seuls GLB (`ecritFerme`)',
  },
  'jeu-de-role:construire': {
    ecrit: [],
    ...lectureDesZones(['jeu-de-role'], ['scripts/', 'Source/', 'tsconfig.json', 'package.json']),
    raison:
      'Le pont de Godot bâti sur l’entrée du jeu de rôle (`--pont-seul --entree projets/jeu-de-role/godot.ts`, #4936) : ' +
      'ce que fait `pont:godot`, bundle en mémoire, rien d’écrit ; LIT les zones que la sienne ouvre (`hotes/godot/` ' +
      'compris), scripts/, Source/, tsconfig.json et package.json',
  },
  'jeu-de-role:recette': {
    ecrit: [],
    ecritFerme: {
      'hotes/godot/projet/modeles/':
        'le même dépôt que `godot:recette` (`deposerLesAssets` par `preparerLePilotage`) : un `<id>.glb` absent ou de ' +
        'somme fausse, par temporaire exclusif puis renommage ; `jeu-de-role:recette` précède `godot:recette` dans la lane ' +
        '`types` du rejeu local (`LANE_LOCALE_DE_JOB`), une SÉRIE ; en CI, chacun a son job, sur son runner (#5037)',
    },
    ...lectureDesZones(['jeu-de-role'], ['scripts/', 'Source/', 'tsconfig.json', 'package.json']),
    raison:
      'Le lot du jeu de rôle (`projets/jeu-de-role/recettes/lot.mjs`, #4936) joue ses jeux par `jouerLeLot` ' +
      '(`hotes/godot/lot-de-recettes.mjs`, #3945) en natif sur son entrée (`projets/jeu-de-role/godot.ts`) ; mêmes ' +
      'écritures que `godot:recette`, ses journaux sous `dist/jeu-de-role-recettes/`, que git ignore et qu’aucune gate ne lit',
  },
  'roguelite:construire': {
    ecrit: [],
    ecritFerme: {
      'dist/roguelite/':
        'la page du roguelite et ses feuilles sous la sortie ignorée par git ; sa seule gate lectrice, ' +
        '`roguelite:recette`, le suit dans le job `roguelite-recette` de ci.yml, une SÉRIE',
    },
    ...lectureDesZones(['roguelite', 'godot'], ['tsconfig.json', 'package.json', 'scripts/web/']),
    raison:
      'vite (scripts/web/construire-une-page.mjs, lu par projets/roguelite/construire.mjs, #4929, #5010, #5582) empaquette la façade du noyau du roguelite et son interface, ' +
      'qui tirent les zones du dépôt, et recopie la page et ses feuilles sous dist/roguelite/ (`ecritFerme`)',
  },
  'roguelite:recette': {
    ecrit: [],
    ...lectureDesZones(['roguelite'], ['tsconfig.json', 'package.json', 'scripts/recette/', 'scripts/qc/lib/pngDecode.mjs']),
    raison:
      'Le lot (projets/roguelite/recette/lot.mjs, #4929) tire la partie fixe (`partie-fixe.ts`, par tsx, qui lit les ' +
      'zones) puis joue chaque recette dans son processus : le navigateur épinglé (scripts/recette/navigateur.mjs, #5010), ' +
      'installé hors de l’arbre sous PLAYWRIGHT_BROWSERS_PATH, un contexte neuf par page, son profil sous os.tmpdir(), la ' +
      'construction de dist/roguelite/ servie par interception (`route`), polices du kit commun comprises, et le ' +
      'rendu de texte de scripts/recette/polices.conf ' +
      '(FONTCONFIG_FILE, polices DejaVu du système) ; la recette d’images compare chaque écran à ' +
      'projets/roguelite/recette/reference/ par `ecart` (scripts/recette/ecart.mjs). La partie fixe et ' +
      'les captures vont sous dist/roguelite-recette/, que git ignore et qu’aucune gate ne lit. Il LIT aussi ' +
      'dist/roguelite/, absent d’un checkout propre : c’est l’`ecritFerme` de `roguelite:construire`, qui le précède ' +
      'dans le job `roguelite-recette` de ci.yml, une SÉRIE',
  },
  'lustrie:construire': {
    ecrit: [],
    ecritFerme: {
      'dist/lustrie/':
        'la page de Lustrie et ses feuilles sous la sortie ignorée par git ; sa seule gate lectrice, ' +
        '`lustrie:recette`, le suit dans le job `lustrie-recette` de ci.yml, une SÉRIE',
    },
    ...lectureDesZones(['lustrie', 'godot'], ['tsconfig.json', 'package.json', 'scripts/web/']),
    raison:
      'vite (scripts/web/construire-une-page.mjs, lu par projets/lustrie/construire.mjs, #5582, #7006) empaquette la façade du noyau de Lustrie (`partie.ts`) et sa page, ' +
      'qui tirent les zones du dépôt, et recopie la page et ses feuilles sous dist/lustrie/ (`ecritFerme`)',
  },
  'lustrie:recette': {
    ecrit: [],
    ...lectureDesZones(['lustrie'], ['tsconfig.json', 'package.json', 'scripts/recette/']),
    raison:
      'Le lot (projets/lustrie/recette/lot.mjs, #7006) joue chaque recette dans son processus : le navigateur épinglé ' +
      '(scripts/recette/navigateur.mjs, #5010), installé hors de l’arbre sous PLAYWRIGHT_BROWSERS_PATH, un contexte neuf ' +
      'par page, son profil sous os.tmpdir(), la construction de dist/lustrie/ servie par interception (`route`), ' +
      'polices du kit commun comprises, sous le rendu de texte de scripts/recette/polices.conf (FONTCONFIG_FILE, ' +
      'polices DejaVu du système) ; la recette de commerce tire ses parties (`halle.ts`, par tsx, qui lit les ' +
      'zones). Les captures vont sous dist/lustrie-recette/, que git ignore et qu’aucune gate ne lit. Il LIT aussi ' +
      'dist/lustrie/, absent d’un checkout propre : c’est l’`ecritFerme` de `lustrie:construire`, qui le précède dans ' +
      'le job `lustrie-recette` de ci.yml, une SÉRIE',
  },
  'chroniques:construire': {
    ecrit: [],
    ecritFerme: {
      'dist/chroniques/':
        'la page d’observation du projet chroniques et ses feuilles sous la sortie ignorée par git, qu’aucune gate ne lit',
    },
    ...lectureDesZones(['chroniques', 'godot'], ['tsconfig.json', 'package.json', 'scripts/web/']),
    raison:
      'vite (scripts/web/construire-une-page.mjs, lu par projets/chroniques/construire.mjs, #5582, #5584) empaquette la façade du noyau du projet chroniques (`partie.ts`) et sa page, ' +
      'qui tirent les zones du dépôt, et recopie la page et ses feuilles sous dist/chroniques/ (`ecritFerme`)',
  },
  'malepierre:construire': {
    ecrit: [],
    ecritFerme: {
      'dist/malepierre/':
        'la page du projet malepierre et ses feuilles sous la sortie ignorée par git ; sa seule gate lectrice, ' +
        '`malepierre:recette`, le suit dans le job `roguelite-recette` de ci.yml, une SÉRIE',
    },
    ...lectureDesZones(['malepierre', 'godot'], ['tsconfig.json', 'package.json', 'scripts/web/']),
    raison:
      'vite (scripts/web/construire-une-page.mjs, lu par projets/malepierre/construire.mjs, #5582, #5205) empaquette la façade du noyau du projet malepierre (`partie.ts`) et sa page, ' +
      'qui tirent les zones du dépôt, et recopie la page et ses feuilles sous dist/malepierre/ (`ecritFerme`)',
  },
  'malepierre:recette': {
    ecrit: [],
    ecritFerme: {
      'dist/recette-malepierre/':
        'la page des états montrés (`construireUnePage`) et les écrans photographiés de la partie en ligne, sous la ' +
        'sortie ignorée par git, qu’aucune autre gate ne lit',
      'dist/malepierre-recette/':
        'le signalement et l’image de chaque page d’une recette rouge (`jouerLaRecette`, #7804), sous la sortie ignorée par git, qu’aucune gate ne lit',
      'server/.wrangler/':
        'le relay local (`npm run relay:dev`) garde son état dans un dossier de `os.tmpdir()` (`--persist-to`), effacé à ' +
        'son arrêt ; `.wrangler/` est gitignoré (server/.gitignore), et aucune gate ne le lit',
    },
    ...lectureDesZones(['malepierre', 'godot'], ['tsconfig.json', 'package.json', 'scripts/', 'server/']),
    prerequis: [{ chemin: 'server/node_modules', pose: 'npm --prefix server ci' }],
    raison:
      'La recette (scripts/recette/malepierre.mjs, #5742) joue la campagne de la page construite ' +
      '(dist/malepierre/) à la souris dans le navigateur épinglé (scripts/recette/navigateur.mjs, ' +
      '#5010), installé hors de l’arbre sous PLAYWRIGHT_BROWSERS_PATH, un contexte neuf par partie, son profil sous ' +
      'os.tmpdir(), la page servie par interception (`route`) ; elle construit la page de ses états (scripts/recette/etats-de-malepierre.ts) ' +
      'sous dist/recette-malepierre/ (`ecritFerme`), puis joue la partie en ligne de deux navigateurs sur le relay local ' +
      '(`leRelayLocal`, scripts/recette/relayLocal.mjs, MyEdO/game#5325), arrêté à la fin ; rouge, elle écrit ses signalements ' +
      'sous dist/malepierre-recette/ (`ecritFerme`). Elle LIT dist/malepierre/, ' +
      'absent d’un checkout propre : c’est l’`ecritFerme` de `malepierre:construire`, qui la précède dans le job ' +
      '`roguelite-recette` de ci.yml, une SÉRIE',
  },
  'atelier-pnj:construire': {
    ecrit: [],
    ecritFerme: {
      'dist/atelier-pnj/':
        'la page de l’Atelier des PNJ, ses feuilles et `paquets.json` sous la sortie ignorée par git, qu’aucune gate ne lit',
    },
    ...lectureDesZones(['atelier-pnj', 'godot'], ['projets/', 'scripts/', 'Source/', 'tsconfig.json', 'package.json']),
    raison: RETRAIT_WORKTREE_FERME +
      'vite (scripts/web/construire-une-page.mjs, lu par projets/atelier-pnj/construire.mjs, #5582, #5705) empaquette la façade du noyau de l’Atelier des PNJ (`atelier.ts`) et sa page, ' +
      'qui tirent les zones du dépôt, et recopie la page et ses feuilles sous dist/atelier-pnj/ (`ecritFerme`) ; ' +
      '`lireLesPaquets` (scripts/source/projetLivre.mjs, #6549) liste projets/ entier par la porte de tous les projets ' +
      '(`listerProjetsLivres`), lit chaque paquet direct `projets/<projet>/<x>-projet.json` et le matérialise ' +
      '(`materialiserLeDocument`) : LIT Source/ par sa porte (scripts/source/porteDuSource.mjs) pour une adresse de prose ' +
      'qu’un paquet porte ; `writeFileSync` y pose `paquets.json` sous dist/atelier-pnj/ (`ecritFerme`). ' +
      'protectionWorktree.mjs est atteint par porteDuSource.mjs → scripts/raw/_lib.mjs → gitPorte.mjs ; ' +
      'sonde strace 2026-12-09 : aucun git lancé, aucune écriture hors de dist/atelier-pnj/, `git status --porcelain --ignored` identique avant et après',
  },
  'ubersreik:construire': {
    ecrit: [],
    ecritFerme: {
      'dist/ubersreik/':
        'la page du projet ubersreik, ses feuilles, sa ville, ses textures et ses modèles sous la sortie ignorée par git, qu’aucune gate ne lit',
      'projets/ubersreik/releve/habitants/':
        'les mêmes corps épinglés que `atelier-des-villes:construire`',
      'hotes/godot/projet/textures/':
        'les mêmes copies de textures épinglées que `atelier-des-villes:construire` (`recupererEpingles`), qui la précède ' +
        'dans le job `roguelite-recette` et joue chaque fois qu’elle joue (son `lit` contient le sien)',
    },
    ...lectureDesZones(['ubersreik', 'godot'], ['scripts/', 'Source/', 'tsconfig.json', 'package.json']),
    raison:
      'vite (scripts/web/construire-une-page.mjs, lu par projets/ubersreik/construire.mjs, #5582, #5994) empaquette la façade du noyau du projet ubersreik (`partie.ts`) et sa page, ' +
      'qui tirent les zones du dépôt, et recopie la page et ses feuilles sous dist/ubersreik/ (`ecritFerme`) ; ' +
      '`deposerLesRessourcesDImmersion` y dépose sa ville (`villesDImmersion` du seul projet : son `arrivees-quartiers.json`, ' +
      'son relevé et son document de src/scenes/villes/), les textures épinglées de hotes/godot/projet/textures/ ' +
      '(`deposerLesTextures`) et les GLB validés par `listage` (hotes/godot/listage.mjs), comme `atelier-des-villes:construire`. ' +
      'Le greffon de prose (scripts/source/) LIT Source/. ' +
      'Sonde strace 2026-12-21, textures épinglées présentes : aucune écriture hors de dist/ubersreik/ et du cache',
  },
  'atelier-des-villes:construire': {
    ecrit: [],
    ecritFerme: {
      'dist/atelier-des-villes/':
        'la page de l’Atelier des villes, ses feuilles, ses villes, ses textures et ses modèles sous la sortie ignorée par git, qu’aucune gate ne lit',
      'projets/ubersreik/releve/habitants/':
        '`preparerLesHabitants` (scripts/web/construire-une-page.mjs) y tire un corps épinglé du cache ou de la Release, ' +
        'seulement s’il y manque ; les GLB y sont gitignorés, `provenance.json` n’y est jamais écrite',
      'hotes/godot/projet/textures/':
        '`recupererEpingles` (hotes/godot/asset/epingles.ts, lu par `deposerLesTextures`) y copie une texture épinglée, ' +
        'tirée du cache `~/.cache/wfrp-modeles-3d/` (hors de l’arbre) ou de la Release, seulement si elle y manque ou n’a ' +
        'pas la somme de sa provenance commitée ; ses images sont gitignorées (hotes/godot/projet/.gitignore), sa ' +
        '`provenance.json` n’est jamais écrite',
    },
    ...lectureDesZones(['atelier-des-villes', 'godot'], ['projets/', 'scripts/', 'Source/', 'tsconfig.json', 'package.json']),
    raison:
      'vite (scripts/web/construire-une-page.mjs, lu par projets/atelier-des-villes/construire.mjs, #5582, #7142) empaquette la façade du noyau de l’Atelier des villes (`atelier.ts`) et sa page, ' +
      'qui tirent les zones du dépôt, et recopie la page et ses feuilles sous dist/atelier-des-villes/ (`ecritFerme`) ; ' +
      '`deposerLesRessourcesDImmersion` y dépose les villes : `villesDImmersion` liste projets/ entier, lit chaque ' +
      '`arrivees-quartiers.json` et le relevé du projet qui le porte, et chaque document de src/scenes/villes/ ; les textures ' +
      'épinglées de hotes/godot/projet/textures/ (`deposerLesTextures`), et les GLB des kits d’arête, des décors et des ' +
      'véhicules rigides de hotes/godot/projet/modeles/, validés par `listage` (hotes/godot/listage.mjs), dont le cache des ' +
      'vérifications vit hors de l’arbre (`~/.cache/wfrp-modeles-3d/`). Le greffon de prose (scripts/source/) LIT Source/. ' +
      'Sonde strace 2026-12-21, textures épinglées présentes : aucune écriture hors de dist/atelier-des-villes/ et du cache',
  },
  'personnage-3d:tests': {
    ecrit: [],
    ecritFerme: {
      'scripts/personnage-3d/__pycache__/':
        'le bytecode que CPython écrit à l’import des modules de la chaîne 3D, ignoré par `__pycache__/` (.gitignore) : ' +
        'absent des listes que les gates tirent de git (`listerImage`, `git ls-files`) et du step « Arbre inchangé » ; ' +
        'les constructions que `test_vehicule.py`, `test_decor.py`, `test_arete.py`, `test_escalier.py`, `test_toit.py` et `test_element.py` lancent ' +
        'en sous-processus n’en écrivent pas ' +
        '(`PYTHONDONTWRITEBYTECODE`)',
    },
    ...lectureDesZones(['godot'], ['scripts/personnage-3d/', 'package.json']),
    raison:
      '`tests.py` (#3145) dans le venv épinglé d’`environnement.mjs`, qui vit hors de l’arbre ' +
      '(`~/.cache/wfrp-personnage-3d/`) ; les tests écrivent leurs GLB sous `tempfile.TemporaryDirectory()`. LIT ' +
      'package.json (le script npm), scripts/personnage-3d/ (`environnement.mjs` et son `requirements.txt`, `tests.py`, ' +
      'les `test_*.py` et les modules qu’ils importent, base/ compris), `seuils.json` de l’évaluateur (lu à l’import de ' +
      '`seuils.py`) ; `test_vehicule.py` reconstruit les véhicules ' +
      'de `vehicule/` sous `tempfile.TemporaryDirectory()`, d’après les matières de `src/data/materials.json` et les ponts ' +
      'de la caraque (`ponts` de sa fiche dans `src/data/vehicles.json`) et mesure les écarts entre la caraque bâtie et ses ' +
      'ponts, `test_decor.py` les décors de `decor/` et mesure chaque GLB publié d’un décor, lu dans le cache ci-dessous, dans ' +
      'le gabarit de sa recette (`volume.primitives` de sa fiche dans `src/data/props.json`, ses polygones par ' +
      '`polygonesDePrimitive` de `src/data/schemas/props.types.ts`, qui importe `src/geometry/dir8.ts`, que lance ' +
      '`decor/polygones.mjs`), `test_arete.py` les arêtes d’`arete/`, d’après la forme des apparences de ' +
      '`src/data/structureAppearance.json` et la hauteur d’un niveau (`METRES_PER_LEVEL` de ' +
      '`src/noyau/monde/relief.ts`, que lance `arete/niveau.mjs`) et les pièces d’une arête (`PIECES_D_ARETE` de ' +
      '`src/data/schemas/piecesDArete.ts`, que lance `arete/pieces.mjs`, avec la longueur d’un pan, `LONGUEUR_DE_PAN_M`) et leurs places dans une suite ' +
      '(`POSITIONS_DANS_L_OUVERTURE` du même module, que lance `arete/positions.mjs`), `test_escalier.py` les escaliers d’`escalier/` ' +
      'et les pièces d’un côté de marches (`PIECES_D_ESCALIER` du même module, que lance `escalier/pieces.mjs`), ' +
      'chaque famille de kit d’escalier qu’un terrain nomme (`kitDEscalier` de `src/data/terrains.json`) ayant son modèle, ' +
      '`test_toit.py` les pièces de toit de `toit/`, nœuds racine égaux aux pièces d’une arête de toit (`PIECES_DE_TOIT` du même module, que lance `toit/pieces.mjs`) et aucune au-delà de la demi-largeur de pose (`DEMI_LARGEUR_DE_POSE_M`), chaque famille de kit de toit qu’une couverture nomme (`kit` de `src/data/materials.json`) ayant son modèle, ' +
      'tous trois sous les gardes communes aux kits de pièces de `banc_des_kits.py`, et `test_element.py` les éléments ' +
      'sur base d’`element/`, sur les GLB ' +
      'épinglés lus dans le cache `~/.cache/wfrp-modeles-3d/` (hors de l’arbre, rempli par `godot:sonde` avant elle ' +
      'dans la lane `types`, et en CI par `recuperer-modeles.mjs` avant elle dans le job `migrations`, qui dépose aussi les textures épinglées que lit `habiller` de `rendu.py`) ; tous comparent ' +
      'leurs manifestes à ceux commités sous hotes/godot/projet/modeles/. Son `lit` déclare `src/` et `hotes/godot/` entiers, ' +
      'par ses `zones` (#4903 L4) : elle saute avec `godot:sonde`, qui remplit ce cache, et seulement hors de ces dossiers ; ' +
      'ce que chaque test reconstruit se juge sur les entrées d’une reconstruction (`racinesDesReconstructions`, ' +
      'scripts/personnage-3d/changements.mjs, #5037)',
    delegueeAuPerimetre:
      'le CPython de `environnement.mjs` et son venv de bpy (roue win_amd64 de 338 Mo à la première installation) : ' +
      'à venv chaud, 31 s de mur sur le poste, mesuré le 2026-10-29',
  },
  lint: {
    ecrit: [],
    lit: [...DOSSIERS_DES_ZONES, 'scripts/', 'server/', '.claude/', '.agents/', '.codex/', '.github/', 'docs/', 'patches/', 'public/', 'Source/',
      'oxlint.config.mjs', 'oxlint.noms-par-ligne.config.mjs', 'vitest.config.ts', 'package.json'],
    raison:
      'Oxlint sans `--fix` ; LIT sa config explicite, ses plugins sous scripts/, package.json et tout module de code ' +
      'de l’image de travail que `.gitignore` n’écarte pas (#4903 L3 : `murs/zone` juge chacun) : découverte native ' +
      '`oxlint . --config oxlint.config.mjs --debug files`, sonde 2026-11-24 (4 633 fichiers, l’image `TRAVAIL` filtrée sur ' +
      '`EXTENSIONS_DE_SCRIPT`) ; les configurations imbriquées sont désactivées.',
  },
  test: {
    ecrit: [],
    lit: [...new Set([...DOSSIERS_DES_ZONES, ...LIT_DES_CITANTS, 'scripts/', 'docs/', 'server/src/', 'Source/', '.gitattributes', 'vitest.config.ts'])],
    raison:
      'La suite des assets et les bancs du pont récupèrent les GLB épinglés dans des dossiers temporaires hors de l’arbre. ' +
      'LIT scripts/ EN ENTIER, pas les seules racines `scripts/` de son `include` (racinesDeLaSuite.mjs) : ' +
      'les tests de `src/` IMPORTENT les porteurs de garde (`git grep "from \'../../scripts/"` : guards/lib, source, ' +
      'docs/lib, data/lib, qc/lib, raw, migrations, campagne, arene, gen-registry.mjs) ; ' +
      'LIT docs/ ET docs/raw/ (sonde `fs` du 2026-09-16, #1738) : la famille des ' +
      'CLIQUETS ET CONTRATS qui confrontent le code à un doc DÉRIVÉ (data-atlas-complete, ' +
      'index-moteur-ratchet, slots-contrat, structures-contrat, roll-seam-exclusivity-guard, ' +
      'scene-field-editability-guard, oversize-search-blindspot) — d’où la lane ' +
      'SÉPARÉE des trois écrivains de docs/raw ; LIT les racines citantes (`LIT_DES_CITANTS`) : ' +
      'src/raw-ref-integrity.test.ts balaie leurs réfs (`sitesCites`, scripts/guards/lib/rawRefIntegrity.mjs), ' +
      '.claude/, .agents/ et oxlint.config.mjs compris ; aucune autre lecture de .claude/ ni de CLAUDE.md : ' +
      'les deux gardes documentaires qui les balayaient vivent ' +
      'en node:test (scripts/guards/lib/memoryLinks.test.mjs dans test:hooks, ' +
      'scripts/corpus/docs/manual-docs-ratchet.test.mjs dans test:corpus) ; LIT Source/ par sa porte (scripts/source/porteDuSource.mjs) : ' +
      'les bancs de verbatim, de folio et de résolution de prose de src/data/ y jugent les livres extraits ' +
      'que cite books.json ; LIT .gitattributes parce que le verdict de `nonLf` ' +
      '(src/source-hygiene-guard.test.ts) tient à la colonne `-text` que `git ls-files --eol` en tire',
  },
  'docs:build': {
    ecrit: [],
    ecritFerme: {
      [CACHE_FRAICHEUR]:
        'certificat écrit par ecrireJsonAtomique (scripts/guards/lib/ecritureJsonAtomique.mjs), temporaire propre au PID puis renommage sur ce cache gitignoré sous docs/.cache/, hors arbre versionné ; le job docs lit celui de la racine réelle : ' +
        'même job/lane docs de ci.yml, joués séquentiellement par jouerLane ; les autres lanes ne lisent que leurs caches de fixtures sous os.tmpdir()',
      'docs/':
        'les mesures docs/.sources-lues.json sont écrites par build-all.mjs ; ' +
        'les cibles PURES de `GENERATORS` ne sont pas commitées (#2203 A2) : leurs lecteurs les RENDENT ' +
        '(`rendreCible`, scripts/docs/build-all.mjs) ; `ecrireOuVerifier` écrit les cibles pures ' +
        'dont le rendu diffère, et `Arbre inchangé` contrôle les fichiers suivis dans le même job',
      'src/':
        'les cibles de CODE sont produites AVANT toute gate (`npm run gen`, ci-dessous) : `ecrireOuVerifier` ' +
        'ne réécrit pas un rendu identique',
    },
    lit: ['docs/', ...DOSSIERS_DES_ZONES, 'scripts/', 'Source/', 'AGENTS.md', '.claude/credo.md', '.claude/sous-agents.md', '.claude/rules/', '.claude/agents/', '.claude/skills/', '.claude/settings.json', CACHE_FRAICHEUR],
    raison:
      'chaque générateur de `GENERATORS` joué en écriture, puis les vérificateurs purs ; LIT Source/ ' +
      '(catalogues et rapports d’Atlas), les consignes que `check-doc-refs.mjs` balaie (credo, AGENTS.md, ' +
      'règles, agents, skills, `.claude/sous-agents.md`), `.claude/skills/` (`build-ajouter-donnee.mjs`) et ' +
      '`.claude/settings.json` (`build-reprise.mjs`) ; ' +
      'protectionWorktree.mjs est acquis par gitPorte.mjs : ses écrivains retirerResiduelVide (rmdirSync) et ' +
      'relierFichierGit (writeFileSync exclusif) ne s’appellent que depuis retirerWorktree ; aucun générateur de docs:build ne demande un retrait de worktree ; ' +
      'etatDuDemiRetire n’écrit que sous mkdtempSync d’os.tmpdir(), effacé par rmSync en finally',
  },
  'test:raw': {
    ecrit: [],
    ecritFerme: {
      'docs/raw/atlas.generated.md':
        '`build-atlas-index.test.mjs` IMPORTE le générateur de la cible pure de l’Atlas ; son écriture ' +
        'vit sous sa porte `import.meta.main` (scripts/raw/build-atlas-index.mjs), et le banc appelle ' +
        'ses fonctions PURES (`rendre`, `lignesDesCoeurs`, `lignesDesDomaines`). Le cas `--check` ' +
        'le LANCE dans un arbre JETABLE de `os.tmpdir()` dont il est le cwd : seule sa cible y est écrite',
      // Le GLOB, pas un dossier : le re-coupeur sert TOUT livre à liste de découpe
      // (`scripts/raw/decoupes/<id>.json`), et recale tout stock nominatif keyé par ses fichiers.
      'Source/**/*.md':
        '`recouper-source.test.mjs` IMPORTE le re-coupeur des `.md` en service ; ses `writeFileSync` et ' +
        '`rmSync` vivent dans `main()`, sous sa porte `import.meta.main` (`main` de scripts/raw/recouper-source.mjs), ' +
        'et le banc n’appelle que son cœur PUR sur un livre FORGÉ en mémoire ; `reparer-mobilier.test.mjs` ' +
        'IMPORTE la réparation du mobilier de page (#1739), dont l’unique `writeFileSync` vit dans `main()`, ' +
        'derrière sa porte `import.meta.main` ET `--apply` (`main` de scripts/raw/reparer-mobilier.mjs) — le banc n’appelle ' +
        'que ses fonctions PURES (`reparer`, `infidelite`, `motsDe`, `niveauDesFreres`, `niveauDeLegende`, ' +
        '`texteDeBandeau`) sur des textes en mémoire ; `reparer-titres.test.mjs` IMPORTE la réparation des titres ' +
        'd’entrée (#1739), dont l’unique `writeFileSync` vit dans `main()`, derrière sa porte `import.meta.main` ET ' +
        '`--apply` (`main` de scripts/raw/reparer-titres.mjs) — le banc n’appelle que son cœur PUR (`reparerLivre`, ' +
        '`infidelite`) sur un livre forgé en mémoire ; `reparer-titres-de-niveau.test.mjs` IMPORTE la réparation des ' +
        'titres de niveau de carrière (#5341), dont l’unique `writeFileSync` vit dans `main()`, derrière sa porte ' +
        '`import.meta.main` ET `--apply` (`main` de scripts/raw/reparer-titres-de-niveau.mjs) — le banc n’appelle que ' +
        'ses fonctions PURES (`reparer`, `infidelite`) sur des textes en mémoire ; `reparer-schemas-de-progression.test.mjs` ' +
        'IMPORTE la réparation des schémas de progression (#5362), dont l’unique `writeFileSync` vit dans `main()`, ' +
        'derrière sa porte `import.meta.main` ET `--apply` (`main` de scripts/raw/reparer-schemas-de-progression.mjs) — ' +
        'le banc n’appelle que ses fonctions PURES (`reparerLivre`, `apparierBandes`, `infidelite`, `lireReleve`) sur ' +
        'un livre forgé en mémoire ; `reparer-profils.test.mjs` IMPORTE la réparation des profils à plat (#7482), dont ' +
        'l’unique `writeFileSync` vit dans `main()`, derrière sa porte `import.meta.main` ET `--apply` (`main` de ' +
        'scripts/raw/reparer-profils.mjs) — le banc n’appelle que `reparer`, PURE, sur des textes en mémoire ; `corriger-livre.test.mjs` IMPORTE ' +
        'les corrections à la main d’un livre (#7482), dont l’unique `writeFileSync` vit dans `main()`, derrière sa porte ' +
        '`import.meta.main` ET `--apply` — le banc n’appelle que `corriger`, PURE, sur un livre en mémoire ; `sonde-titres.test.mjs` (#7482) pose ' +
        'un livre hors registre sous un mkdtempSync d’os.tmpdir(), retiré par rmSync ; `liste-des-signets.test.mjs` IMPORTE ' +
        'la proposition de liste de découpe (#7482), dont l’unique `writeFileSync` vit dans `main()`, derrière sa porte ' +
        '`import.meta.main` ET `--sortie` — le banc appelle ses fonctions PURES, et lance la CLI sur une description forgée ' +
        'sous un mkdtempSync d’os.tmpdir(), retiré par rmSync, où sa `--sortie` sous le dépôt est refusée ; `reextract-all.test.mjs` (#7482) pose ' +
        'son livre et ses doublures sous un mkdtempSync d’os.tmpdir(), retiré par rmSync ; `reparer-typographie.test.mjs` IMPORTE la réparation typographique (#5526), dont ' +
        'les `writeFileSync` vivent dans `main()`, derrière sa porte `import.meta.main` ET `--apply` (`main` de ' +
        'scripts/raw/reparer-typographie.mjs) — le banc appelle ses fonctions PURES, `refusDe` et la CLI sans `--apply`, sur une racine ' +
        'JETABLE d’os.tmpdir()',
      'scripts/raw/*-stock.json':
        'même porte, même module : le recalage des stocks nominatifs (`recalerStock`) rend un TEXTE, ' +
        'que le seul `main()` écrit derrière `import.meta.main` (`main` de scripts/raw/recouper-source.mjs)',
      // Le GLOB, pas une page : l’outil répare TOUTE page de l’Atlas dont un renvoi d’ancre est mort.
      'docs/raw/**/*.md':
        '`reparer-ancres.test.mjs` IMPORTE l’outil de réparation des renvois d’ancre (#1824) ; son unique ' +
        '`writeFileSync` vit derrière la porte `--apply` de `reparer` (scripts/raw/reparer-ancres.mjs), et ' +
        'le banc ne la passe que sur un Atlas JETABLE d’os.tmpdir() (`avecAtlasFixture`) dont il donne le ' +
        '`rawDir` — les pages du dépôt ne sont jamais écrites',
    },
    lit: ['docs/raw/', 'scripts/raw/', 'scripts/source/', 'scripts/guards/lib/', 'scripts/port-dev.mjs', 'Source/', ...DOSSIERS_DES_ZONES, '.claude/agents/'],
    raison: RETRAIT_WORKTREE_FERME +
      'les lecteurs des cibles pures atteignent build-all.mjs, fraicheur-docs.mjs, enregistreur-lectures.mjs et journal.mjs ; ' +
      'les lecteurs RAW appellent rendreCible/renduDe, sans passer par executerLesGenerateurs ou genererCode, ' +
      'ni par la certification ou la copie de fraîcheur ; ces chemins de rendu n’appellent pas le journal hérité ; ' +
      'build-atlas-index.test.mjs appelle installer sur sa racine rawDir jetable ; l’autoactivation du collecteur reste ' +
      'conditionnée par WFRP_LECTURES_RACINE/WFRP_LECTURES_SORTIE, et testsSansEcriture refuse toute écriture dans l’arbre réel ; ' +
      'harnais de l’Atlas : il lit les fiches que les trois rapports écrivent ; éprouvant les scripts ' +
      'eux-mêmes, il LIT ce qu’ils lisent — Source/ et src/ ; ses deux bancs ' +
      'écrivains (`check-source-format.test.mjs`, `lib/marker-pages.test.mjs`) ne posent que des dossiers ' +
      'JETABLES sous `os.tmpdir()`, retirés par `rmSync` — aucune écriture dans l’arbre ; +3 écrivains le ' +
      '2026-09-20 (#1825) : `apply-livre.test.mjs` et `assemble-domain.test.mjs`, même régime ' +
      'os.tmpdir(), et `assemble-domain.mjs`, ACQUIS par l’import de son banc — ses `writeFileSync` vivent ' +
      'dans `assemble()`, appelée par le seul `main()`, sous sa porte `import.meta.main` ; +4 le 2026-09-20 ' +
      '(#1825) : la fabrique d’Atlas jetable (`atlasFixture.mjs`) et les deux bancs qui la ' +
      'prennent (`_lib.test.mjs`, `build-atlas-index.test.mjs`), même régime os.tmpdir(), et ' +
      '`build-atlas-index.mjs`, ACQUIS par l’import de son banc — son écriture (`ecrireDoc`) vit dans ' +
      '`main()`, sous sa porte `import.meta.main` ; +1 lecture le 2026-09-22 (#1873) : ' +
      '`atlas-domain.workflow.test.mjs` lit les fiches d’agent de .claude/agents/ (frontmatter `tools:`) ' +
      'pour tenir la liste des types SANS outil d’écriture (`typesEnLectureSeule` de scripts/guards/lib/typesDAgent.mjs) — ' +
      'la gate n’est plus sautable : un push qui donne `Edit` à `lecteur` doit la jouer ; +1 écrivain le ' +
      '2026-09-23 (#1739) : `pdf-de.test.mjs`, même régime os.tmpdir() (`avecSource`) — son PDF et ses dossiers de sortie Marker ' +
      'factices ne naissent que sous la racine `source` INJECTÉE dans la couture (scripts/raw/_lib.mjs) ; +3 écrivains le ' +
      '2026-10-15 (#2603) : `ecritureJsonAtomique.mjs`, `renommageResilient.mjs` et `test/verrou.mjs`, ACQUIS par ' +
      '`ecriture-derives.mjs` → `ecrivain-derives.mjs` (l’écrivain unique des dérivés) — `ecrireDoc` n’est appelé que ' +
      'sous la porte `import.meta.main` des scripts de scripts/raw/, que les bancs de la gate n’appellent pas ; +1 écrivain (#5573) : ' +
      '`livreForge.testkit.mjs`, la fabrique des livres forgés des bancs des gardes du Source, pose ses dossiers et fichiers sous un ' +
      'mkdtempSync d’os.tmpdir(), retiré par rmSync en finally (`livresForges`, `avecLivresForges`)',
  },
  'raw:check-refs': {
    ecrit: [],
    lit: ['docs/raw/', 'Source/', 'src/data/books.json', 'src/data/schemas/source/', 'src/lib/regex.ts', 'scripts/raw/', 'scripts/guards/lib/', 'scripts/port-dev.mjs'],
    raison: RETRAIT_WORKTREE_FERME +
      'les écrivains acquis par le producteur pur d’Implémente (ecriture-derives.mjs, ecritureJsonAtomique.mjs, ' +
      'renommageResilient.mjs, test/verrou.mjs) ne sont pas appelés par rendreCible/renduDe ; ' +
      'la commande appelle ces lectures, sans exécution des générateurs ni certification ou copie ; ' +
      'LIT le registre de livres et le normaliseur de références ' +
      '(src/data/books.json, src/data/schemas/source/normalize.ts) et son stock scripts/raw/dead-refs-stock.json, absent quand il est soldé',
  },
  'raw:check-code-refs': {
    ecrit: [],
    lit: [...LIT_DES_CITANTS, 'Source/'],
    raison: RETRAIT_WORKTREE_FERME +
      'LIT toutes les racines citantes (`LIT_DES_CITANTS`) ; ' +
      'aucune écriture dans l’arbre : `ecritureJsonAtomique.mjs`, `renommageResilient.mjs` et `test/verrou.mjs`, ACQUIS (#2603) par ' +
      '`build-implemente.mjs` → `ecriture-derives.mjs` → `ecrivain-derives.mjs` (l’écrivain unique des dérivés), n’écrivent ' +
      'que sous la porte `import.meta.main` de scripts/raw/build-implemente.mjs, que la gate n’appelle pas ; ' +
      'LIT Source/, les stocks scripts/raw/dead-code-refs-stock.json, ' +
      'scripts/raw/empty-line-code-refs-stock.json et scripts/raw/graphy-stock.json (sites différés), absents quand ils sont soldés',
  },
  'raw:check-ancres': {
    ecrit: [],
    lit: ['docs/raw/', 'src/data/books.json', 'src/data/schemas/source/', 'src/lib/regex.ts', 'scripts/raw/', 'scripts/guards/lib/', 'scripts/port-dev.mjs'],
    raison: RETRAIT_WORKTREE_FERME +
      'le lecteur de l’Atlas importe build-all.mjs et ses écrivains ; rendreCible/renduDe n’appellent ni ' +
      'executerLesGenerateurs ou genererCode, ni la certification, la copie ou le journal hérité ; ' +
      'aucune écriture, et AUCUN stock : l’ancre d’un titre se CALCULE (scripts/raw/lib/ancres.mjs), '
      + 'donc un renvoi mort est un renvoi faux, jamais un héritage à geler. LIT les pages de l’Atlas, '
      + 'le registre de livres (énumération des cœurs, `pagesDeLAtlas`) et l’extracteur de liens partagé '
      + '(scripts/guards/lib/liensMarkdown.mjs) ; l’outil qui répare (scripts/raw/reparer-ancres.mjs) '
      + 'écrit sous sa porte `--apply`, que la commande de .github/workflows/ci.yml n’appelle pas',
  },
  'raw:check-folio-continuity': {
    ecrit: [],
    lit: ['docs/raw/', 'Source/', 'src/data/books.json', 'src/data/schemas/source/', 'src/lib/regex.ts', 'scripts/raw/', 'scripts/guards/lib/', 'scripts/port-dev.mjs'],
    raison: RETRAIT_WORKTREE_FERME +
      'LIT le registre de livres, le normaliseur de références, ' +
      'les chapitres extraits (où tout saut, toute jonction ou ancre dupliquée de folio et tout en-tête hors des pages ancrées est rouge, sans stock) et les deux stocks des ancres ' +
      'sans contenu (scripts/raw/empty-folios-perdues-stock.json, scripts/raw/empty-folios-benignes-stock.json) ; ' +
      'aucune écriture n’est atteinte',
  },
  'raw:check-source-tables': {
    ecrit: [],
    lit: ['Source/', 'src/data/books.json', 'src/data/schemas/source/', 'src/lib/regex.ts', 'scripts/raw/', 'scripts/guards/lib/', 'scripts/port-dev.mjs'],
    raison: RETRAIT_WORKTREE_FERME +
      'LIT le registre de livres, le parseur de tables (src/data/schemas/source/decoupe.ts), les dossiers à `dir` de ' +
      'Source/ et son stock nominatif scripts/raw/source-tables-stock.json ; aucune écriture ' +
      'n’est atteinte',
  },
  'raw:check-source-puces': {
    ecrit: [],
    lit: ['Source/', 'src/data/books.json', 'src/data/schemas/source/', 'src/lib/regex.ts', 'scripts/raw/', 'scripts/guards/lib/', 'scripts/port-dev.mjs'],
    raison: RETRAIT_WORKTREE_FERME +
      'LIT le registre de livres, le normaliseur de citations (src/data/schemas/source/decoupe.ts), les dossiers ' +
      'à `dir` de Source/ et son stock nominatif scripts/raw/source-puces-stock.json ; aucune écriture ' +
      'n’est atteinte',
  },
  'raw:check-renvois': {
    ecrit: [],
    lit: ['Source/', 'src/data/books.json', 'src/data/schemas/source/', 'src/lib/regex.ts', 'src/lib/hash.ts', 'scripts/raw/', 'scripts/source/', 'scripts/guards/lib/'],
    raison: RETRAIT_WORKTREE_FERME +
      'LIT le registre de livres, les chapitres des livres couverts par le lecteur fs (scripts/source/lecteur-fs.mjs), ' +
      'le résolveur PUR src/data/schemas/source/renvoi.ts et son stock nominatif scripts/raw/renvois-stock.json ; aucune ' +
      'écriture n’est atteinte',
  },
  'raw:check-source-format': {
    ecrit: [],
    lit: ['Source/', 'src/data/books.json', 'src/lib/regex.ts', 'scripts/raw/', 'scripts/source/nom-ascii.mjs', 'scripts/guards/lib/', 'scripts/port-dev.mjs'],
    raison: RETRAIT_WORKTREE_FERME +
      'LIT le registre de livres et les dossiers FR de Source/ (ceux à `dir` plus les ' +
      'pré-pipeline atteints par balayage), ainsi que son stock nominatif ' +
      'scripts/raw/source-format-stock.json ; aucune écriture n’est atteinte',
  },
  'server:typecheck': {
    ecrit: [],
    lit: ['server/'],
    prerequis: [{ chemin: 'server/node_modules', pose: 'npm --prefix server ci' }],
    raison:
      '`tsc` du sous-projet serveur, sans émission ; PRÉREQUIS : le sous-projet a ses PROPRES dépendances, ' +
      'posées par le step `npm --prefix server ci` de .github/workflows/ci.yml — sans elles `tsc` rend un TS2688 brut sur ' +
      '@cloudflare/workers-types, que rien ne rattache au dossier manquant',
  },
}

/**
 * PLAFOND de lanes du rejeu LOCAL. TROIS, et non quatre : la première exécution réelle (2026-09-04) a
 * fait rendre au loader Windows `STATUS_DLL_INIT_FAILED` sur quatre spawns concurrents. Une lane de
 * moins, c'est −25 % de processus simultanés au pire moment, pour un mur inchangé.
 */
export const PLAFOND_LANES = 3

/**
 * Les LANES du rejeu local, DÉRIVÉES de `ci.yml` : une lane par job de gates, ses gates dans l'ordre
 * du fichier (`job` de `gatesDeCi`, qui écarte déjà `JOBS_HORS_REJEU_LOCAL`) — sauf un job de
 * `LANE_LOCALE_DE_JOB` (scripts/gates/gatesDeCi.mjs), dont les gates rejoignent la lane qu'il nomme,
 * qui doit être celle d'un job de gates. Une lane est une SÉRIE ; les lanes tournent ensemble, sur une
 * machine qui les porte (`lanesPortees`). Elles ne portent que des LECTEURS, et la morsure
 * `conflitsEntreLanes` le verrouille.
 * Au-delà de `PLAFOND_LANES` lanes, REFUS nommé : aucun regroupement silencieux.
 *
 * QUI EST LE MUR : chaque run le mesure et l'imprime au résumé (`lanes : docs … · types … · suite …`),
 * et pose la durée de chaque gate dans `node_modules/.cache/gates/durees.json`.
 * PURE. REND `[{ nom, gates }]`.
 */
export function lanesDeCi(gates, laneDeJob = LANE_LOCALE_DE_JOB) {
  const propres = new Set(gates.map((g) => g.job).filter((job) => !(job in laneDeJob)))
  const parLane = new Map()
  for (const { nom, job } of gates) {
    const lane = laneDeJob[job]?.lane ?? job
    if (!propres.has(lane))
      throw new Error(
        `ci.yml : le job ${job} rejoint la lane ${lane} (LANE_LOCALE_DE_JOB, scripts/gates/gatesDeCi.mjs), ` +
          'qu’aucun job de gates de ci.yml ne porte',
      )
    if (!parLane.has(lane)) parLane.set(lane, [])
    parLane.get(lane).push(nom)
  }
  if (parLane.size > PLAFOND_LANES)
    throw new Error(
      `ci.yml porte ${parLane.size} jobs de gates (${[...parLane.keys()].join(', ')}) : le rejeu local en tient ` +
        `${PLAFOND_LANES} au plus (PLAFOND_LANES, scripts/gates/toutes.mjs) — rattache-le à une lane ` +
        '(LANE_LOCALE_DE_JOB, scripts/gates/gatesDeCi.mjs) avant d’ajouter un job',
    )
  return [...parLane].map(([nom, noms]) => ({ nom, gates: noms }))
}

/**
 * Plafond de durée par gate, en SECONDES : ×3 de la pire durée observée, jamais moins. Sans plafond,
 * une gate bloquée tient sa lane pour toujours — vécu : `server:typecheck` a rendu 0xC0000142 après
 * 33 434 s (9 h 17). Une gate EXPIRÉE est un ROUGE nommé, pas un silence.
 * Mesures de référence : pire gate hors `test` = `typecheck` 77,8 s (série du 2026-09-07 ; ×3 = 233,
 * largement sous les 600) ; `docs:build` 252,7 s sur un clone froid le 2026-09-30 (poste Windows de
 * 16 cœurs chargé, #2203) ; ×3 = 759 ;
 * `test` 339,2 s le 2026-09-26 (conteneur Linux de 4 cœurs, 3 workers, borne de tas 3 072 Mo, run
 * `mconf`) ; ×3 = 1 018.
 */
export const TIMEOUTS = { defaut: 600, test: 1020, 'docs:build': 760 }

/** Seuil de cœurs pour lancer les autres portes en parallèle de la suite Vitest. */
export const COEURS_SUITE_EN_LANES = 10

/**
 * La machine porte-t-elle les LANES ? La suite en prend `COEURS_SUITE_EN_LANES` : les autres lanes
 * n'ont de place qu'AU-DELÀ. Jusqu'à la borne, la suite prend la machine entière, et tout ce qui
 * tourne à côté d'elle ne rend plus un verdict mais une expiration. Mesuré le 2026-09-24 (#1801) sur
 * un conteneur Linux de 4 cœurs et 15,6 Go : la suite SEULE y monte à 14,9 Go (95 %, bloc `[diag]`
 * du run CI 35986843571, même gabarit) ; deux runs en lanes y ont fait EXPIRER `test`, `test:hooks`
 * et `build` (1 817 s pour `build`, 18 s seul) sous une pression mémoire pleine (PSI `full` à 90 %
 * sur 5 min). En deçà, le run est une SÉRIE, dite au journal.
 */
export const lanesPortees = (machine) => machine > COEURS_SUITE_EN_LANES

/** Dossier des sorties de gate : un fichier par gate et par PID (patron `scripts/test/run.mjs`). */
export const dossierSorties = (racine) => join(racine, 'node_modules', '.cache', 'gates')

/** Durées du dernier run, par gate — la mesure qui compose les LANES et pose les TIMEOUTS. */
const fichierDurees = (racine) => join(dossierSorties(racine), 'durees.json')

/** Nom de FICHIER de la sortie d'une gate : le nom de gate porte des `:`, que Windows refuse. */
export const fichierDeSortie = (gate, pid) => `${encodeURIComponent(gate)}-${pid}.txt`

/** Motif de nom d'une sortie de gate : `<segment>-<pid>.txt` (`fichierDeSortie`). */
const MOTIF_SORTIE = /-\d+\.txt$/


/**
 * PRÉREQUIS ABSENTS d'une gate : les entrées de son `prerequis` (ECRIT_LU) dont le `chemin`, relatif
 * à `racine`, n'existe pas. Une gate dont le prérequis manque ne mesure RIEN — elle rend l'erreur
 * brute de son outil, à la place de la commande qui pose ce qui manque.
 * REND `[{ chemin, pose }]`, vide quand tout est là (le cas courant : aucune lecture de plus).
 */
export const prerequisAbsents = (entree, racine) =>
  (entree?.prerequis ?? []).filter(({ chemin }) => !existsSync(join(racine, chemin)))

/** Ce qu'un refus de prérequis écrit dans la sortie de la gate — c'est cette queue que le résumé
 *  imprime, et le MÊME texte que la préflight de `scripts/ops/etapesDuTrain.mjs` rend AVANT la série. PURE. */
export const refusDePrerequis = (nom, absents) =>
  `${absents
    .map(({ chemin, pose }) => `[gates] ${nom} — prérequis absent : \`${chemin}\` (le pose : \`${pose}\`)`)
    .join('\n')}\n`

/** Deux chemins déclarés se RECOUVRENT quand l'un préfixe l'autre : une fiche de `docs/raw/` est
 *  sous `docs/`, donc l'écrire c'est écrire dans ce que lit quiconque lit `docs/`. */
const chevauche = (a, b) => a.startsWith(b) || b.startsWith(a)

/** Couples « une lane ÉCRIT ce qu'une AUTRE lit » — la liste doit être VIDE. Seul `ecrit` compte :
 *  un chemin passé en `ecritFerme` porte, AU CHEMIN, la porte qui ferme son cas. */
export function conflitsEntreLanes(lanes, ecritLu = ECRIT_LU) {
  const conflits = []
  for (const a of lanes)
    for (const b of lanes) {
      if (a.nom === b.nom) continue
      for (const ecrivain of a.gates)
        for (const lecteur of b.gates)
          for (const ecrit of ecritLu[ecrivain]?.ecrit ?? [])
            for (const lu of ecritLu[lecteur]?.lit ?? [])
              if (chevauche(ecrit, lu))
                conflits.push(`lane ${a.nom} : ${ecrivain} ÉCRIT ${ecrit} · lane ${b.nom} : ${lecteur} LIT ${lu}`)
    }
  return conflits
}

/**
 * Refus de COUVERTURE : gate de ci.yml sans entrée ÉCRIT/LU, ou dont `lit` est vide. La liste doit
 * être VIDE — une gate ajoutée à la CI ARRÊTE `npm run gates` tant qu'on n'a pas dit ce qu'elle écrit
 * et ce qu'elle lit. Où elle court, c'est son job de `ci.yml` qui le dit (`lanesDeCi`).
 */
export function refusDeCouverture(noms, ecritLu = ECRIT_LU) {
  const refus = []
  for (const nom of noms) {
    if (!ecritLu[nom]) refus.push(`${nom} : aucune entrée ÉCRIT/LU — la mesurer avant de la placer`)
    // `lit` NON VIDE, pas seulement l'entrée : c'est `lit` qui décide si la gate est sautable sur un
    // push documentaire (`gatesSautables`, scripts/gates/classerPush.mjs) — une gate sans lecture
    // mesurée jouerait toujours, en silence.
    else if (!ecritLu[nom].lit?.length)
      refus.push(`${nom} : entrée ÉCRIT/LU sans « lit » — mesure ce qu'elle lit, ou elle jouera sur tout push`)
  }
  return refus
}

/**
 * Le verdict de la TABLE des gates `gates` (ci.yml ENTIER) : couverture d'`ecritLu` (`refusDeCouverture`), lanes
 * lisibles (`lanesDeCi`), aucune lane n'écrit ce qu'une autre lit (`conflitsEntreLanes`) : TOUS les refus.
 * `lanes` : les lanes déclarées, vides si leur lecture refuse.
 * Juge de `principal` et de l'essai à blanc des portes (`scripts/git-hooks/essai.mjs`).
 * @param {{ nom: string }[]} gates @returns {{ refus: string[], lanes: { nom: string, gates: string[] }[] }}
 */
export function verdictDeLaTable(gates, ecritLu = ECRIT_LU) {
  const refus = []
  const manques = refusDeCouverture(gates.map((g) => g.nom), ecritLu)
  if (manques.length) refus.push(`ECRIT_LU ne couvre pas ci.yml :\n${manques.map((m) => `  ${m}`).join('\n')}\n[gates] scripts/gates/toutes.mjs : ECRIT_LU.`)
  let lanes = []
  try {
    lanes = lanesDeCi(gates)
  } catch (e) {
    refus.push(e.message)
  }
  const conflits = conflitsEntreLanes(lanes, ecritLu)
  if (conflits.length) refus.push(`une lane écrit ce qu'une autre lit :\n${conflits.map((c) => `  ${c}`).join('\n')}`)
  return { refus, lanes }
}

/** Plafond d'une gate, en millisecondes. */
export const limiteDe = (gate) => (TIMEOUTS[gate] ?? TIMEOUTS.defaut) * 1000

/**
 * Lanes RÉELLEMENT jouées. `--serie` en rend UNE, portant les mêmes gates dans l'ordre de ci.yml :
 * c'est ici, et nulle part ailleurs, que les deux modes se séparent — le reste du lanceur (commande,
 * commande, plafond, verdict) est commun, donc le verdict l'est aussi.
 */
export function lanesAJouer(aJouer, { serie = false, lanes }) {
  const noms = new Set(aJouer.map((g) => g.nom))
  if (serie) return [{ nom: 'serie', gates: aJouer.map((g) => g.nom) }]
  return lanes.map((l) => ({ ...l, gates: l.gates.filter((n) => noms.has(n)) })).filter((l) => l.gates.length)
}

/** Les `n` dernières lignes non vides d'un texte — la queue qu'on imprime sous un rouge. */
export const queue = (texte, n) =>
  texte
    .split('\n')
    .filter((l) => l.trim() !== '')
    .slice(-n)

/** Lignes de queue imprimées sous chaque rouge du résumé. */
const LIGNES_DE_QUEUE = 40

/** Le script de `package.json` que joue une gate (`npm test` → `test`, `npm run x` → `x`). */
const scriptDeGate = (gate) => (gate.nom === 'test' ? 'test' : gate.nom)

const arretNonConfirme = (arret) => arret?.etat !== 'mort'

/** `nom`, suivi de `PID pid` quand il est connu, de chaque verdict de `verdicts` dont l'arrêt n'est pas prouvé `mort`. */
const indetermineesDe = (verdicts) =>
  [...verdicts].filter(([, verdict]) => arretNonConfirme(verdict.arret)).map(([nom, verdict]) => verdict.arret?.pid == null ? nom : `${nom} PID ${verdict.arret.pid}`)

/**
 * Gestionnaire de SIGINT/SIGTERM : aborte `arret`, le signal que reçoit le lanceur de chaque gate, attend que chaque
 * gate de `gatesEnCours` ait posé son verdict, et nomme celles dont l'arrêt reste indéterminé — leur verrou reste
 * retenu (#1772 #2776). REND 130.
 */
export async function arreterGatesSurSignal({ signal, arret, gatesEnCours, verdicts, journal }) {
  journal(`\n[gates] ${signal} — demande d'arrêt de chaque gate en cours.\n`)
  arret.abort()
  await Promise.allSettled(gatesEnCours)
  const indeterminees = indetermineesDe(verdicts)
  if (indeterminees.length) journal(`[gates] arrêt indéterminé : ${indeterminees.join(', ')} — verrou retenu.\n`)
  return 130
}

/**
 * Joue toutes les gates exigées. `racine`, `argv` et `journal` sont INJECTÉS : sans cela, ni la
 * politique d'arrêt ni le résumé ne se mesurent autrement qu'en jouant les vraies gates.
 * `horloge` porte les chronomètres et l'attente du verrou, jamais l'horloge murale des enfants supervisés.
 * `prendre` prend le verrou des gestes lourds, `lancer` joue chaque gate (`spawnBorne`), `sortir` reçoit le
 * code du gestionnaire de SIGINT/SIGTERM (`process.exit`).
 * REND le code de sortie.
 */
export async function principal({
  racine = RACINE,
  argv = process.argv,
  journal = (t) => process.stderr.write(t),
  ecritLu = ECRIT_LU,
  machine = availableParallelism(),
  env = process.env, signal, verrou: instance, prendre = prendreVerrouAsync, lancer = spawnBorne, horloge = Date.now,
  sortir = process.exit,
} = {}) {
  const rejeuxAvantLeRun = rejeux.total
  const configuration = instance ?? verrouGestesLourds(racine)
  const secondesDepuis = (debut) => (horloge() - debut) / 1000
  const LISTE = argv.includes('--liste')
  const SERIE = argv.includes('--serie') || !lanesPortees(machine) || jetonsDuVerrou(env, configuration.chemin).length > 0
  // `--gates a,b` : la liste NOMMÉE, dans l'ordre de ci.yml. Un nom inconnu du fichier fait REFUSER
  // — une faute de frappe qui jouerait zéro gate en s'annonçant verte serait le pire des verdicts.
  const iGates = argv.indexOf('--gates')
  const demandees = iGates === -1 ? null : String(argv[iGates + 1] ?? '').split(',').map((s) => s.trim()).filter(Boolean)

  journal(`[gates] ${enteteArbre(racine, lectureDeLArbre(racine, porteDeTousLesProjets))}\n`)

  const scripts = JSON.parse(readFileSync(join(racine, 'package.json'), 'utf8')).scripts ?? {}
  const toutesLesGates = gatesDeCi({ cwd: racine })
  if (demandees) {
    const inconnues = demandees.filter((n) => !toutesLesGates.some((g) => g.nom === n))
    if (inconnues.length) {
      journal(
        `[gates] REFUS — ci.yml ne porte aucune gate nommée ${inconnues.join(', ')}.\n` +
          `[gates] gates lisibles : ${toutesLesGates.map((g) => g.nom).join(', ')}\n`,
      )
      return 1
    }
  }
  const gates = demandees ? toutesLesGates.filter((g) => demandees.includes(g.nom)) : toutesLesGates
  journal(`[gates] ${gates.length} gate(s) lues dans ci.yml${demandees ? ` (sur ${toutesLesGates.length})` : ''}\n`)

  // La couverture et les lanes se jugent sur ci.yml ENTIER, jamais sur le sous-ensemble de `--gates` :
  // une gate écartée d'un run ne rend pas la table fautive.
  const { refus: refusDeLaTable, lanes: lanesDeclarees } = verdictDeLaTable(toutesLesGates, ecritLu)
  for (const lane of lanesDeclarees) journal(`[gates] lane ${lane.nom} (job de ci.yml) : ${lane.gates.join(', ')}\n`)
  if (refusDeLaTable.length) {
    for (const refus of refusDeLaTable) journal(`[gates] REFUS — ${refus}\n`)
    return 1
  }

  const aJouer = gates
  if (!argv.includes('--serie') && SERIE)
    journal(
      `[gates] machine de ${machine} cœur(s), pas au-delà des ${COEURS_SUITE_EN_LANES} de la suite : ` +
        'une seule lane, dans l’ordre de ci.yml (`lanesPortees`)\n',
    )
  for (const gate of aJouer) journal(`[gates] ${gate.nom} — à jouer : ${gate.commande}\n`)
  if (LISTE) return 0
  if (!aJouer.length) {
    journal('[gates] rien à jouer.\n')
    return 0
  }

  // `npm run gen` AVANT tout (`genererCode`, scripts/docs/build-all.mjs ; #2203 A2) : `build`, la
  // suite et `docs:build` produisent les cibles de CODE depuis plusieurs lanes ; produites ici, elles
  // ne sont plus réécrites (`ecrireOuVerifier` n'écrit qu'un rendu qui diffère).
  const avantGen = horloge()
  const gen = spawnSync('npm', ['run', 'gen'], {
    cwd: racine,
    stdio: ['ignore', 'ignore', 'pipe'],
    shell: process.platform === 'win32',
    encoding: 'utf8',
    env,
  })
  if (gen.status !== 0) {
    journal(`[gates] REFUS — « npm run gen » rouge (exit ${gen.status}) :\n${gen.stderr ?? ''}\n`)
    return 1
  }
  journal(`[gates] gen — cibles de code produites en ${secondesDepuis(avantGen).toFixed(1)} s\n`)

  mkdirSync(dossierSorties(racine), { recursive: true })
  purgerPerimes({ dossier: dossierSorties(racine), motif: MOTIF_SORTIE, ageMs: PEREMPTION_MS })

  const aJouerParNom = new Map(aJouer.map((g) => [g.nom, g]))
  const verdicts = new Map()
  // #1772 #2586 #2776
  const gatesEnCours = new Set()
  const arretDesGates = new AbortController()
  const signalDesGates = signal ? AbortSignal.any([signal, arretDesGates.signal]) : arretDesGates.signal
  const arretDesAttentes = new AbortController()
  const signalDePrise = AbortSignal.any([signalDesGates, arretDesAttentes.signal])
  let arretSurSignal
  const arreterSurSignal = (signal) => {
    arretSurSignal ??= arreterGatesSurSignal({ signal, arret: arretDesGates, gatesEnCours, verdicts, journal }).then((code) => sortir(code))
  }
  const surSigint = () => arreterSurSignal('SIGINT')
  const surSigterm = () => arreterSurSignal('SIGTERM')
  process.on('SIGINT', surSigint)
  process.on('SIGTERM', surSigterm)
  try {

    /** Un ROUGE de gate rendu SANS spawn : `sortie` écrite dans le fichier de la gate. */
    const rougeSansSpawn = (gate, sortie, code = 1) => {
      const fichier = join(dossierSorties(racine), fichierDeSortie(gate.nom, process.pid))
      writeFileSync(fichier, sortie)
      return { code, expiree: false, fichier, sortie, limiteMs: limiteDe(gate.nom), arret: { etat: 'mort', erreurs: [] } }
    }

    /** Joue UNE gate, sortie dans son fichier, bornée par son plafond, rejouée si elle n'a pas démarré. */
    const jouerGate = async (gate, coeurs, envEnPlus) => {
      const fichier = join(dossierSorties(racine), fichierDeSortie(gate.nom, process.pid))
      // PRÉREQUIS D'ABORD : jouer une gate dont le prérequis manque rend l'erreur brute de son outil
      // (un TS2688 pour `server:typecheck`), qui ne nomme ni le dossier absent ni la commande qui le
      // pose. Le verdict est le même ROUGE, mais il DIT quoi faire — et rien n'est spawné. Ce refus ne
      // pèse que sur CE rejeu local : la gate reste jouée, elle, par la course de file de `ci.yml`.
      const absents = prerequisAbsents(ecritLu[gate.nom], racine)
      if (absents.length) return rougeSansSpawn(gate, refusDePrerequis(gate.nom, absents))
      // La commande est celle de `ci.yml`, TELLE QUELLE : ce qui se rejoue ici est ce que la CI joue.
      // Un script absent de `package.json` est un rouge NOMMÉ, pas un `npm` qui se plaint tout seul.
      const script = scriptDeGate(gate)
      if (!scripts[script]) {
        return rougeSansSpawn(gate, `[gates] ${gate.nom} — aucun script « ${script} » dans package.json (step de ci.yml : ${gate.commande})\n`)
      }
      const envGate = { ...env, ...envEnPlus }
      if (coeurs && !envGate.WFRP_TEST_COEURS) envGate.WFRP_TEST_COEURS = String(coeurs)
      const [commande, ...args] = gate.commande.split(' ')
      const limiteMs = limiteDe(gate.nom)
      try {
        return await lancer({ commande, argv: args, fichier, limiteMs, cwd: racine, env: envGate, signal: signalDesGates, site: `gate ${gate.nom}` })
      } catch (error) {
        // #2776
        return { code: 1, expiree: false, fichier, sortie: '', limiteMs, error,
          arret: arretIndetermine({ operation: 'lancement', cause: error, message: 'lanceur levé : arrêt non prouvé' }) }
      }
    }

    // #1772 #2586
    const poser = (nom, r) => {
      const secondes = secondesDepuis(r.debut)
      const statut = r.expiree ? 'EXPIRÉE' : r.code === 0 ? 'vert' : 'ROUGE'
      verdicts.set(nom, { statut, code: r.code, secondes, fichier: r.fichier, sortie: r.sortie, limiteMs: r.limiteMs, error: r.error, arret: r.arret })
      diagnosticArret(r, (ligne) => journal(ligne + '\n'))
      if (arretNonConfirme(r.arret)) arretDesAttentes.abort()
      journal(`[gates] ${nom} — ${statut} (exit ${r.code}) en ${secondes.toFixed(1)} s · ${r.fichier}\n`)
      return statut
    }

    /** Le refus qui interdit de lancer `nom` : capacité retenue par un arrêt indéterminé, ou arrêt sur signal demandé. */
    const refusDeLancement = (nom) => {
      const indeterminees = indetermineesDe(verdicts)
      if (indeterminees.length) return `[gates] ${nom} — REFUS CAPACITE_ARRET_INDETERMINE : ${indeterminees.join(', ')} ; capacité retenue, arrêt non confirmé.\n`
      return arretSurSignal ? `[gates] ${nom} — REFUS ARRET_SUR_SIGNAL : arrêt demandé, gate non lancée.\n` : null
    }

    /** Joue la gate `nom` de la prise de son verrou à son verdict ; un arrêt indéterminé retient le verrou. */
    const jouerUneGate = async (nom) => {
      const gate = aJouerParNom.get(nom)
      const refusAvantPrise = refusDeLancement(nom)
      if (refusAvantPrise) {
        poser(nom, { ...rougeSansSpawn(gate, refusAvantPrise, 2), debut: horloge() })
        return
      }
      // #2187 #2586
      const lourde = lanceUnGesteLourd(scripts[scriptDeGate(gate)])
      const debutAttente = horloge()
      let verrou = null
      if (lourde) try {
        verrou = await prendre({
          ...configuration, env, horloge, signal: signalDePrise, commande: 'gates ' + nom, cwd: racine,
          attente: { ...configuration.attente, annoncer: (tenant) => {
            journal('[gates] ' + nom + ' — attente du geste lourd : ' + tenantEnUneLigne(tenant) + '\n')
          } },
        })
      } catch (error) {
        // #2776
        poser(nom, { ...rougeSansSpawn(gate, `[gates] ${nom} — prise du verrou levée, gate non lancée.\n`), error, debut: debutAttente })
        return
      }
      if (lourde) journal(`[gates] ${nom} — ${((horloge() - debutAttente) / 1000).toFixed(1)} s d'attente du geste lourd (hors chronomètre)\n`)
      const debutGate = horloge()
      try {
        const refusApresPrise = refusDeLancement(nom)
        const r = refusApresPrise
          ? rougeSansSpawn(gate, refusApresPrise, 2)
          : verrou?.etat === 'refus' ? rougeSansSpawn(gate, verrou.message + '\n', CODE_DIFFERE)
          : await jouerGate(gate, !SERIE && nom === 'test' ? COEURS_SUITE_EN_LANES : null, verrou?.env)
        poser(nom, { ...r, debut: debutGate })
      } finally {
        if (!arretNonConfirme(verdicts.get(nom)?.arret)) verrou?.liberer?.()
      }
    }

    // #1772 #2776
    const jouerLane = async (lane) => {
      const debut = horloge()
      for (const nom of lane.gates) {
        let terminer
        const enCours = new Promise((ok) => { terminer = ok })
        gatesEnCours.add(enCours)
        try {
          await jouerUneGate(nom)
        } finally {
          gatesEnCours.delete(enCours)
          terminer()
        }
      }
      return { nom: lane.nom, secondes: secondesDepuis(debut) }
    }

    const photoDepart = photoArbre(racine)
    const debutTotal = horloge()

    // PHASE 2 — les lanes, qui ne portent que des lecteurs.
    const lanes = lanesAJouer(aJouer, { serie: SERIE, lanes: lanesDeclarees })
    const dureesLanes = await Promise.all(lanes.map(jouerLane))
    const mur = secondesDepuis(debutTotal)

    // PHASE 3 — le RÉSUMÉ D'ABORD, dans l'ordre de ci.yml. L'ordonnancement en lanes ne doit pas
    // devenir l'ordre de LECTURE d'un verdict, et rien de ce qui suit ne peut plus l'empêcher.
    journal('\n[gates] ——— résumé ———\n')
    let code = 0
    for (const gate of gates) {
      const v = verdicts.get(gate.nom)
      if (!v) continue
      const exit = typeof v.code === 'number' ? ` (exit ${v.code})` : ''
      journal(`[gates] ${gate.nom} — ${v.statut}${exit} — ${v.secondes.toFixed(1)} s — ${v.fichier}\n`)
      if (v.statut === 'vert') continue
      code = 1
      if (v.statut === 'EXPIRÉE') journal(`[gates]   expirée au plafond de ${(v.limiteMs / 1000).toFixed(0)} s (TIMEOUTS)\n`)
      if (v.sortie) for (const l of queue(v.sortie, LIGNES_DE_QUEUE)) journal(`[gates]   | ${l}\n`)
    }
    const serieEquivalente = [...verdicts.values()].reduce((n, v) => n + v.secondes, 0)
    journal(
      `[gates] total ${mur.toFixed(1)} s · série équivalente ${serieEquivalente.toFixed(1)} s · lanes : ` +
        `${dureesLanes.map((d) => `${d.nom} ${d.secondes.toFixed(1)} s`).join(' · ') || '(aucune)'}\n`,
    )
    const rejeuxDesGates = [...verdicts.values()].reduce((n, v) => n + compterRejeux(v.sortie), 0)
    const totalRejeux = rejeux.total - rejeuxAvantLeRun + rejeuxDesGates
    journal(
      totalRejeux
        ? `[gates] ${totalRejeux} spawn(s) rejoué(s) — pression système (le processus n'avait pas démarré)\n`
        : '[gates] 0 spawn rejoué — aucune pression de chargement\n',
    )

    // Les durées de CE run sont la mesure des LANES et des TIMEOUTS — écriture au mieux, jamais un verdict.
    try {
      writeFileSync(
        fichierDurees(racine),
        `${JSON.stringify(Object.fromEntries([...verdicts].map(([n, v]) => [n, v.secondes])), null, 2)}\n`,
      )
    } catch {
      /* cache indisponible : la mesure de ce run est perdue, rien d'autre */
    }

    const photoFin = photoArbre(racine)
    if (photoDepart.erreur || photoFin.erreur) {
      journal(`[gates] photo de l'arbre IMPOSSIBLE (${photoDepart.erreur ?? photoFin.erreur}) — vérifie \`git status\` à la main.\n`)
    } else if (photoFin.texte !== photoDepart.texte) {
      journal(
        "[gates] REFUS — l'arbre a CHANGÉ pendant le run : une gate y a écrit ce qu'une autre lisait, et " +
          'aucun verdict de ce run ne vaut. `git status` avant et après diffèrent.\n',
      )
      code = 1
    }
    return code
  } finally {
    process.removeListener('SIGINT', surSigint)
    process.removeListener('SIGTERM', surSigterm)
  }
}

if (import.meta.main) {
  process.exit(
    await principal().catch((e) => {
      process.stderr.write(`[gates] ARRÊT INATTENDU : ${e?.stack ?? e}\n`)
      return 1
    }),
  )
}
