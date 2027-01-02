import test from 'node:test'
import assert from 'node:assert/strict'
import { corpusParGate, ecrivainsParGate, transitif } from '../../gates/ecrivainsAtteints.mjs'
import { statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ECRIT_LU } from '../../gates/ecrit-lu.mjs'
import { GATES } from '../../gates/testsParGate.mjs'
import { DES_TESTS } from './ecrivainsDesTests.mjs'

const RACINE = fileURLToPath(new URL('../../..', import.meta.url))
const CORPUS = corpusParGate(RACINE)
const MESURE = ecrivainsParGate(RACINE, CORPUS)

const ATTENDU = {
  ...DES_TESTS,
  'agents:check': ['scripts/guards/lib/protectionWorktree.mjs', 'scripts/agents/compat-cli.mjs'],
  // +1 le 2026-10-04 (#2278) : la garde copie chaque mod sous un `mkdtempSync` de os.tmpdir(), effacé en
  // finally ; l'arbre n'est jamais écrit.
  'mods:check': ['scripts/mods/verifier.mjs'],
  // #2328
  'livraison:plage': [],
  // #2705 : la porte des comptes pose chaque borne de la plage sous un `mkdtempSync`
  // d'os.tmpdir(), effacé en finally, y lie `node_modules` (`replay-head.mjs`) et y produit et certifie les cibles de code
  // (`genererCode` de `build-all.mjs`, cwd = l'image, et ses écrivains atteints) ; l'arbre n'est
  // jamais écrit.
  'comptes:plage': ['scripts/guards/lib/corpusDesComptes.mts',
    'scripts/docs/build-all.mjs', 'scripts/docs/lib/ecriture-derives.mjs', 'scripts/docs/lib/fraicheur-docs.mjs',
    'scripts/git-hooks/journal.mjs', 'scripts/guards/lib/controleEcritures.mjs', 'scripts/guards/lib/ecritureJsonAtomique.mjs',
    'scripts/guards/lib/renommageResilient.mjs', 'scripts/guards/lib/superviserProcessus.mjs',
    'scripts/migrations/replay-head.mjs', 'scripts/test/verrou.mjs'],
  'deps:unused': [],
  'test:recette': [
    // +1 le 2026-10-08 (#2497) : `node-tests.mjs` écrit le rapport de durées de `dureesNodeTest.mjs` sous un
    // `mkdtempSync` d'os.tmpdir(), retiré par `rmSync` en finally ; l'arbre n'est jamais écrit.
    'scripts/test/node-tests.mjs',
    // +1 le 2026-10-17 (#2586) : `node-tests.mjs` tient le verrou des gestes lourds (`verrou.mjs`) sous le
    // répertoire git COMMUN. L'arbre n'est jamais écrit.
    'scripts/test/verrou.mjs',
    // +2 le 2026-12-03 (#5547) : le banc du constructeur de pages bâtit son mini-projet et sa sortie sous un
    // `mkdtempSync` d'os.tmpdir(), retiré par `rmSync` ; l'arbre n'est jamais écrit.
    'scripts/web/construire-une-page.mjs',
    'scripts/web/construire-une-page.test.mjs',
    // +2 le 2026-12-30 (#7949) : le banc de la visite ensachée pose sa page et sa sortie sous un `mkdtempSync` d'os.tmpdir(),
    // retiré par `rmSync`, et ses fichiers comprimés sous `os.tmpdir()/visite-ensachee/` ; l'arbre n'est jamais écrit.
    'scripts/web/ensacher-une-visite.mjs',
    'scripts/web/ensacher-une-visite.test.mjs',
    // +2 le 2026-12-31 (#7949) : le banc des textures compressées pose son dossier et son cache sous un `mkdtempSync` d'os.tmpdir(),
    // retiré par `rmSync` ; le vrai cache vit sous `node_modules/.cache/`, l'arbre n'est jamais écrit.
    'scripts/web/textures-compressees.mjs',
    'scripts/web/textures-compressees.test.mjs',
    // +2 le 2026-12-30 (#8044) : le banc du rangement des communs bâtit son mini-site sous un `mkdtempSync`
    // d'os.tmpdir(), retiré par `rmSync` ; l'arbre n'est jamais écrit.
    'scripts/web/communs.mjs',
    'scripts/web/communs.test.mjs',
  ],
  typecheck: [],
  lint: [],
  'lint:types': [],
  // La purge des captures périmées du lanceur efface dans `node_modules/.cache`, jamais dans l'arbre versionné.
  test: [
    'scripts/guards/lib/purgerPerimes.mjs',
    'scripts/test/run.mjs',
    'scripts/test/verrou.mjs',
  ],
  'docs:build': [
    'scripts/docs/build-all.mjs',
    'scripts/docs/lib/ecriture-derives.mjs',
    'scripts/docs/lib/fraicheur-docs.mjs',
    'scripts/guards/lib/ecritureJsonAtomique.mjs',
    'scripts/guards/lib/renommageResilient.mjs',
    // +2 le 2026-10-13 (#2603) : `build-all.mjs` importe `etapeHeritee` de `journal.mjs`, qui n'écrit que sous
    // `<git-dir>/hooks-git` et seulement si un hook ancêtre a posé `VARIABLE_DU_JOURNAL` ; `journal.mjs` importe
    // `gitDirDe` de `barriere-outil.mjs`, dont seul `franchir` charge `verrou.mjs`, jamais appelé ici.
    // L'arbre n'est jamais écrit.
    'scripts/git-hooks/journal.mjs',
    'scripts/test/verrou.mjs',
  ],
  'test:raw': ['scripts/guards/lib/protectionWorktree.mjs',
    // #2801
    'scripts/docs/build-all.mjs',
    'scripts/docs/lib/enregistreur-lectures.mjs',
    'scripts/docs/lib/fraicheur-docs.mjs',
    'scripts/git-hooks/journal.mjs',
    // +1 le 2026-10-08 (#2497) : `node-tests.mjs` écrit le rapport de durées de `dureesNodeTest.mjs` sous un
    // `mkdtempSync` d'os.tmpdir(), retiré par `rmSync` en finally ; l'arbre n'est jamais écrit.
    'scripts/test/node-tests.mjs',
    'scripts/docs/lib/ecriture-derives.mjs',
    // #2603 : acquis par `ecriture-derives.mjs` → `ecrivain-derives.mjs`, sous les portes `import.meta.main`.
    'scripts/guards/lib/ecritureJsonAtomique.mjs',
    'scripts/guards/lib/renommageResilient.mjs',
    'scripts/test/verrou.mjs',
    // +1 le 2026-09-20 (#1825) : le banc du contrat d'acceptation de l'Atlas IMPORTE
    // l'acceptation déclarée par chaque lecteur, `croissance.mjs` compris — une ligne de contrat
    // qui nommerait ses lecteurs dans une CHAÎNE ne dirait rien de ce qu'ils déclarent. Le module
    // n'écrit que dans un EXPORT jetable sous `os.tmpdir()` (même raison qu'en `test:hooks`).
    'scripts/migrations/lib/croissance.mjs',
    'scripts/raw/anchor-fill.mjs',
    'scripts/raw/build-implemente.test.mjs',
    'scripts/raw/check-code-refs.test.mjs',
    'scripts/raw/check-entity-in-chapter.test.mjs',
    // +1 le 2026-09-14 (#1739) : le banc du détecteur du format des extractions écrit — il fabrique
    // des dossiers de livre JETABLES sous `os.tmpdir()` (`mkdtempSync`/`mkdirSync`/`writeFileSync`,
    // retirés par `rmSync`) pour éprouver le chemin DISQUE du détecteur. Aucune écriture DANS
    // l'arbre : même classe que `scripts/guards/lib/depotGabarit.mjs` (test:docs) et les dépôts
    // jetables de `scripts/ops/`.
    'scripts/raw/check-source-format.test.mjs',
    'scripts/raw/citation-graphy-guard.test.mjs',
    'scripts/raw/folio-bootstrap.mjs',
    'scripts/raw/folio-bootstrap.test.mjs',
    // +1 le 2026-09-23 (#1739) : le banc de la carte de lignes éprouve le refus du CR isolé
    // (#604) de `carteDuFichier` sur un fichier JETABLE (`mkdtempSync` + `writeFileSync` sous
    // `os.tmpdir()`, `rmSync` en finally). Aucune écriture DANS l'arbre : même classe que
    // `check-source-format.test.mjs` ci-dessus.
    'scripts/raw/lib/carte-lignes.test.mjs',
    // #5573 : la fabrique des livres forgés des bancs des gardes du Source pose ses dossiers et fichiers sous un
    // `mkdtempSync` d'os.tmpdir() (`mkdirSync` + `writeFileSync`), retiré par `rmSync` en finally (`livresForges`,
    // `avecLivresForges`). Aucune écriture DANS l'arbre : même classe que `check-source-format.test.mjs` ci-dessus.
    'scripts/raw/lib/livreForge.testkit.mjs',
    // +1 le 2026-09-14 (#1739) : le banc de la lib de lecture des extractions Marker fabrique
    // des dossiers de tranches JETABLES sous `os.tmpdir()` (`mkdtempSync`/`mkdirSync`/`writeFileSync`,
    // retirés par `rmSync`) pour éprouver `mdsDeMarker`/`mdsDeRestitutions` sur le disque. Aucune
    // écriture DANS l'arbre : même classe que `check-source-format.test.mjs` ci-dessus.
    'scripts/raw/lib/marker-pages.test.mjs',
    // Les lectures page à page du PDF sont importées par `empty-folios-stock.mjs` et `marker-pages.mjs`.
    // `caracteresAffiches` et `lignesAffichees` n'écrivent que la sortie de `pdf-affiche.py`
    // sous un `mkdtempSync` de os.tmpdir(), `rmSync` en finally : aucune écriture
    // DANS l'arbre, même classe que `anchor-fill.mjs` ci-dessus.
    'scripts/raw/lib/pdf-extract.mjs',
    'scripts/raw/reanchor-split.mjs',
    // #4397 : le banc de `--remap` sur le code écrit un fichier source JETABLE (`mkdtempSync` + `writeFileSync`
    // sous `os.tmpdir()`, `rmSync` en finally). Aucune écriture DANS l'arbre : même classe que
    // `check-source-format.test.mjs` ci-dessus.
    'scripts/raw/reanchor.test.mjs',
    'scripts/raw/reconcile.test.mjs',
    // +1 le 2026-09-21 (#1739 S1) : `recouper-source.test.mjs` importe le re-coupeur des `.md` en
    // service pour éprouver son cœur PUR (`recouper`, `planDe`, `contenuDe`, `indexDe`, `recalerStock`)
    // sur un livre FORGÉ en mémoire ; ses `writeFileSync`/`rmSync` vivent dans `main()`, sous sa porte
    // `import.meta.main` (`main` de recouper-source.mjs) — déclarés en `ecritFerme` de `test:raw` (ECRIT_LU).
    'scripts/raw/recouper-source.mjs',
    // #5377 : le banc pose un livre vide sous un `mkdtempSync` de os.tmpdir(), `rmSync` en finally ; l'arbre n'est jamais écrit.
    'scripts/raw/recouper-source.test.mjs',
    // +3 le 2026-09-20 (#1825) : les deux bancs neufs posent leurs fixtures (fiche à intégrer,
    // fiche d'un autre cœur) sous `mkdtempSync` de os.tmpdir(), `rmSync` en finally ;
    // l'assembleur est ACQUIS parce que son banc l'importe. Mesure du 2026-09-21 (#1825 F1-0-C) :
    // `assemble()` ÉCRIT, et le banc l'APPELLE — il lui passe son `rawDir` (même couture que
    // `cheminDeFiche`), pointé sur un `mkdtempSync` de os.tmpdir() : l'arbre n'est jamais écrit, et
    // le banc le mesure aux deux bouts (refus → dossier jetable VIDE ; publication → fiche DANS le
    // jetable, absente de `docs/raw/`).
    'scripts/raw/apply-livre.test.mjs',
    'scripts/raw/assemble-domain.mjs',
    'scripts/raw/assemble-domain.test.mjs',
    // #1825 : la FABRIQUE d'Atlas jetable et les deux bancs qui la prennent posent leur arborescence sous
    // `mkdtempSync` de os.tmpdir(), `rmSync` en finally ; le cas `--check` lance l'écrivain du bloc des cœurs
    // (build-atlas-index.mjs) dans un arbre JETABLE dont il est le cwd.
    'scripts/raw/_lib.test.mjs',
    'scripts/raw/atlasFixture.mjs',
    'scripts/raw/build-atlas-index.test.mjs',
    // #5573 : le banc du lecteur de chapitres forge son corpus de fixture sous un `mkdtempSync` d'os.tmpdir(), y fait
    // écrire ses enfants armés et le retire par `rmSync` en finally ; l'arbre n'est jamais écrit.
    'scripts/source/lecteur-fs.test.mjs',
    // #2155 : les bancs de `test:raw` lancent git par `scripts/test/gitDeBanc.mjs`, qui tient son env isolé
    // (`envDeDepotForge`) de la primitive ; elle n'écrit que sous `mkdtempSync` de os.tmpdir().
    'scripts/guards/lib/depotGabarit.mjs',
    // +1 le 2026-09-21 (#1825) : le banc de la PROJECTION écrit les rendus de fixture que
    // `lireRendu` relit (mode de reprise du workflow) sous `mkdtempSync` de os.tmpdir(), `rmSync` en
    // finally ; depuis #2290 il y fait aussi écrire les fiches de dossier par `ecrireFiche`.
    'scripts/raw/workflow-args.test.mjs',
    // +1 le 2026-10-05 (#2290) : le lanceur ÉCRIT la fiche d'un run de `dossier-de-chapitre`
    // (`ecrireFiche`) — sous `projets/<projet>/dossiers/` par sa seule CLI `ecrire-fiche`, que la gate ne lance
    // pas ; ses bancs lui passent un `dir` sous `mkdtempSync` de os.tmpdir(), et sa copie de garde
    // (`chargerDossiers` avant écriture) naît et meurt sous os.tmpdir(). L'arbre n'est jamais écrit.
    'scripts/raw/workflow-args.mjs',
    // +2 le 2026-10-05 (#2290) : les bancs du chargeur des fiches de dossier et de la population
    // CITANTS forgent leurs fiches sous `mkdtempSync` de os.tmpdir(), `rmSync` en finally.
    'scripts/raw/dossiers.test.mjs',
    'scripts/raw/lib/fichiersCitants.test.mjs',
    // +1 le 2026-09-21 (#1825) : le banc du WORKFLOW joue la reprise de BOUT EN BOUT —
    // rendu du run → fichier → `lireRendu` → workflow → fichier → `assemble`. Il écrit ses deux
    // rendus et son Atlas de sortie sous `mkdtempSync` de os.tmpdir(), `rmSync` en finally ;
    // `assemble` reçoit ce jetable par son `rawDir` (même couture que `cheminDeFiche`), l'arbre
    // n'est jamais écrit, et le banc mesure la fiche DANS le jetable.
    'scripts/raw/atlas-domain.workflow.test.mjs',
    // +1 le 2026-09-22 (#1824) : l'outil qui répare les renvois d'ancre morts, ACQUIS par l'import de
    // son banc — son `writeFileSync` vit derrière la porte `--apply` de `reparer`, que le banc ne
    // passe que sur un Atlas JETABLE d'os.tmpdir() (`avecAtlasFixture`) ; l'arbre n'est jamais écrit.
    'scripts/raw/reparer-ancres.mjs',
    // +1 le 2026-09-23 (#1739) : le banc de la couture du PDF d'un livre pose son `Source/` FACTICE
    // (un PDF, des dossiers de sortie Marker) sous `mkdtempSync` de os.tmpdir(), `rmSync` en finally,
    // et le passe à la couture par son `source` INJECTÉ ; la couture (`_lib.mjs`) n'écrit rien — le
    // seul écrivain, la CLI `pdf-de.mjs`, n'est pas importé (le banc la LANCE, sans argument).
    'scripts/raw/pdf-de.test.mjs',
    // +1 le 2026-09-23 (#1739) : la réparation du mobilier de page, ACQUISE par l'import de son banc —
    // son unique `writeFileSync` vit dans `main()`, derrière `import.meta.main` ET `--apply` ; le banc n'appelle
    // que ses fonctions PURES sur des textes en mémoire, l'arbre n'est jamais écrit.
    'scripts/raw/reparer-mobilier.mjs',
    // +1 le 2026-12-31 (#5461) : la sonde des ancres de page, ACQUISE par l'import de son banc — son unique
    // `writeFileSync` vit dans `main()`, derrière `import.meta.main` ET `--apply` ; le banc n'appelle que ses
    // fonctions PURES sur des textes en mémoire, l'arbre n'est jamais écrit.
    'scripts/raw/sonde-ancres.mjs',
    // +1 le 2026-12-31 (#5395) : la réparation des paragraphes coupés, ACQUISE par l'import de son banc — son unique
    // `writeFileSync` vit dans `main()`, derrière `import.meta.main` ET `--apply` ; le banc n'appelle que ses
    // fonctions PURES sur des textes en mémoire, l'arbre n'est jamais écrit.
    'scripts/raw/reparer-paragraphes.mjs',
    // +1 le 2026-09-23 (#1739) : la sonde des titres d'entrée, ACQUISE par l'import de son banc — elle
    // lit le PDF dans un dossier `mkdtempSync` d'os.tmpdir(), et son `--json` refuse tout chemin sous
    // le dépôt ; le banc n'appelle que ses fonctions PURES sur des fixtures, l'arbre n'est jamais écrit.
    'scripts/raw/sonde-titres.mjs',
    // +1 le 2026-09-24 (#1739) : la réparation des titres d'entrée, ACQUISE par l'import de son banc —
    // son unique `writeFileSync` vit dans `main()`, derrière `import.meta.main` ET `--apply` ; le banc n'appelle
    // que son cœur PUR (`reparerLivre`, `infidelite`) sur un livre forgé en mémoire.
    'scripts/raw/reparer-titres.mjs',
    // +1 le 2026-11-30 (#5341) : la réparation des titres de niveau de carrière, ACQUISE par l'import de son banc —
    // son unique `writeFileSync` vit dans `main()`, derrière `import.meta.main` ET `--apply` ; le banc n'appelle
    // que ses fonctions PURES (`reparer`, `infidelite`) sur des textes en mémoire, l'arbre n'est jamais écrit.
    'scripts/raw/reparer-titres-de-niveau.mjs',
    // +1 le 2026-12-01 (#5362) : la réparation des schémas de progression, ACQUISE par l'import de son banc —
    // son unique `writeFileSync` vit dans `main()`, derrière `import.meta.main` ET `--apply` ; le banc n'appelle
    // que ses fonctions PURES (`reparerLivre`, `apparierBandes`, `infidelite`, `lireReleve`) sur un livre forgé
    // en mémoire, sans lancer le relevé : l'arbre n'est jamais écrit.
    'scripts/raw/reparer-schemas-de-progression.mjs',
    // +1 le 2026-12-22 (#7482) : la réparation des profils à plat, ACQUISE par l'import de son banc — son unique
    // `writeFileSync` vit dans `main()`, derrière `import.meta.main` ET `--apply` ; le banc n'appelle que `reparer`,
    // PURE, sur des textes en mémoire, l'arbre n'est jamais écrit.
    'scripts/raw/reparer-profils.mjs',
    // +1 le 2026-12-23 (#7590) : la réparation des puces, ACQUISE par l'import de son banc — son unique `writeFileSync`
    // vit dans `main()`, derrière `import.meta.main` ET `--apply` ; le banc n'appelle que ses fonctions PURES
    // (`sansPuce`, `estAtteste`, `reparer`) sur des textes en mémoire, l'arbre n'est jamais écrit.
    'scripts/raw/reparer-puces.mjs',
    // +1 le 2026-12-29 (#6140) : le retrait des colonnes et rangées vides, ACQUIS par l'import de son banc — son unique
    // `writeFileSync` vit dans `main()`, derrière `import.meta.main` ET `--apply` ; le banc n'appelle que `reparer`,
    // PURE, sur des textes en mémoire, l'arbre n'est jamais écrit.
    'scripts/raw/reparer-tables-vides.mjs',
    // +1 le 2026-12-22 (#7482) : les corrections à la main d'un livre, ACQUISES par l'import de leur banc — leur unique
    // `writeFileSync` vit dans `main()`, derrière `import.meta.main` ET `--apply` ; le banc n'appelle que `corriger`,
    // PURE, sur un livre en mémoire, l'arbre n'est jamais écrit.
    'scripts/raw/corriger-livre.mjs',
    // +1 le 2026-12-22 (#7482) : le banc de la sonde des titres pose un livre hors registre FORGÉ sous un `mkdtempSync`
    // d'os.tmpdir(), retiré par `rmSync` en finally : l'arbre n'est jamais écrit.
    'scripts/raw/sonde-titres.test.mjs',
    // +2 le 2026-12-22 (#7482) : la proposition de liste de découpe, ACQUISE par l'import de son banc — son unique
    // `writeFileSync` vit dans `main()`, derrière `import.meta.main` ET `--sortie`, et le banc n'appelle que ses
    // fonctions PURES ; et le banc de `reextract-all.sh`, qui pose son livre et ses doublures sous un `mkdtempSync`
    // d'os.tmpdir() retiré par `rmSync` : l'arbre n'est jamais écrit.
    'scripts/raw/liste-des-signets.mjs',
    'scripts/raw/reextract-all.test.mjs',
    // +1 le 2026-12-22 (#7482) : le banc de la liste de découpe lance la CLI sur une description FORGÉE posée sous un
    // `mkdtempSync` d'os.tmpdir() retiré par `rmSync` en finally ; sa `--sortie` sous le dépôt est refusée, c'est
    // l'objet du test : l'arbre n'est jamais écrit.
    'scripts/raw/liste-des-signets.test.mjs',
    // +2 le 2026-12-02 (#5526) : la réparation typographique, ACQUISE par l'import de son banc — ses
    // `writeFileSync` vivent dans `main()`, derrière `import.meta.main` (`--apply` pour le Source, `--sortie` pour
    // le rapport), et `lireEcarts` n'écrit que sous un `mkdtempSync` d'os.tmpdir() retiré par `rmSync` ; le banc
    // n'appelle que ses fonctions PURES et `refusDe` sur une racine `mkdtempSync` jetable, l'arbre n'est jamais écrit.
    'scripts/raw/reparer-typographie.mjs',
    'scripts/raw/reparer-typographie.test.mjs',
  ],
  'raw:check-refs': [
    // #2801
    'scripts/docs/lib/ecriture-derives.mjs',
    'scripts/guards/lib/ecritureJsonAtomique.mjs',
    'scripts/guards/lib/renommageResilient.mjs',
    'scripts/test/verrou.mjs',
  ],
  // La gate enchaîne `citation-graphy-guard.mjs`, qui IMPORTE `fieldBlockMask` de
  // `build-implemente.mjs` (frontière du bloc de champ généré, source unique, #925) ; la réécriture
  // des fiches de ce module passe par `ecrireDoc` derrière sa porte `import.meta.main` (`main` de build-implemente.mjs),
  // d'où l'écrivain unique des dérivés et ce qu'il acquiert (#2603).
  // Mesurée par `scripts/docs/lib/enregistreur-lectures.mjs` en `--import` sur le CLI : ZÉRO écriture.
  'raw:check-code-refs': [
    'scripts/docs/lib/ecriture-derives.mjs',
    'scripts/guards/lib/ecritureJsonAtomique.mjs',
    'scripts/guards/lib/renommageResilient.mjs',
    'scripts/test/verrou.mjs',
  ],
  // #1824
  'raw:check-ancres': [
    // #2801
    'scripts/docs/build-all.mjs',
    'scripts/docs/lib/ecriture-derives.mjs',
    'scripts/docs/lib/fraicheur-docs.mjs',
    'scripts/git-hooks/journal.mjs',
    'scripts/guards/lib/ecritureJsonAtomique.mjs',
    'scripts/guards/lib/renommageResilient.mjs',
    'scripts/test/verrou.mjs',
  ],
  'raw:check-folio-continuity': [],
  'raw:check-source-tables': [],
  'raw:check-source-format': [],
  'raw:check-source-puces': [],
  'raw:check-renvois': [],
  'test:corpus': [
    // +1 le 2026-10-18 (#2586) : les sorties des rendus hôte et win32 sous un `mkdtempSync` d'os.tmpdir(), retiré
    // en finally ; l'arbre n'est jamais écrit.
    "scripts/corpus/docs/manual-docs-ratchet.test.mjs",
    // #3058 : la fixture forgée du mur de clôture sous un `mkdtempSync` d'os.tmpdir(), retirée en finally ; l'arbre
    // n'est jamais écrit.
    "scripts/corpus/guards/clotureDesZonesQuiSurvivent.test.mjs",
    "scripts/corpus/guards/lister.test.mjs",
    "scripts/docs/build-all.mjs",
    "scripts/docs/lib/ecriture-derives.mjs",
    "scripts/docs/lib/fraicheur-docs.mjs",
    "scripts/git-hooks/journal.mjs",
    "scripts/guards/lib/depotGabarit.mjs",
    "scripts/guards/lib/ecritureJsonAtomique.mjs",
    "scripts/guards/lib/lint.testkit.mjs",
    "scripts/guards/lib/lintStage.mjs",
    "scripts/guards/lib/protectionWorktree.mjs",
    "scripts/guards/lib/purgerPerimes.mjs",
    "scripts/guards/lib/renommageResilient.mjs",
    "scripts/migrations/lib/joue.mjs",
    // #5573 : acquis par le banc des workflows (`scripts/test/lib/bancWorkflows.mjs`) ; `avecLivresForges` pose ses
    // livres sous un `mkdtempSync` d'os.tmpdir(), retiré par `rmSync` en finally ; l'arbre n'est jamais écrit.
    "scripts/raw/lib/livreForge.testkit.mjs",
    "scripts/raw/reparer-mobilier.mjs",
    "scripts/raw/reparer-titres.mjs",
    "scripts/raw/sonde-titres.mjs",
    "scripts/raw/workflow-args.mjs",
    // #2724 : `fichiersLus` copie sous un `mkdtempSync` d'os.tmpdir(), retiré par `rmSync` en finally.
    "scripts/test/lib/bancLister.mjs",
    "scripts/test/node-tests.mjs",
    "scripts/test/verrou.mjs",
    "scripts/guards/lib/superviserProcessus.mjs",
    // #4338 : la construction, l'import et le cache restent sous `import.meta.main` ; le test n'importe que les fonctions
    // pures.
    "scripts/personnage-3d/integrer.mjs",
    // #4338 : le banc de la borne écrit sous un `mkdtempSync` d'os.tmpdir(), retiré par `rmSync` en finally.
    "scripts/personnage-3d/integrer.test.mjs",
  ],
  // #2586 : la garde des balayages non résolus dérive par `balayagesNonResolus` de `perimetre.mjs` (mémos lus sans
  // s'écrire, #2732), qui lance ses fichiers par `memoire.mjs` (émissions et diagnostic sous un
  // `mkdtempSync` de `WFRP_MEMOIRE_DOSSIER` ou d'os.tmpdir()), supervisé par `superviserProcessus.mjs` ; l'arbre n'est jamais écrit.
  'test:corpus-isole': [
    "scripts/docs/build-all.mjs",
    "scripts/docs/lib/ecriture-derives.mjs",
    "scripts/docs/lib/fraicheur-docs.mjs",
    "scripts/git-hooks/journal.mjs",
    "scripts/guards/lib/ecritureJsonAtomique.mjs",
    "scripts/guards/lib/lintStage.mjs",
    "scripts/guards/lib/protectionWorktree.mjs",
    "scripts/guards/lib/purgerPerimes.mjs",
    "scripts/guards/lib/renommageResilient.mjs",
    "scripts/guards/lib/superviserProcessus.mjs",
    "scripts/test/memoire.mjs",
    "scripts/test/node-tests.mjs",
    "scripts/test/perimetre.mjs",
    "scripts/test/verrou.mjs",
  ],
  // #5041, ECRIT_LU (`scripts/gates/ecrit-lu.mjs`) : les verdicts verts et le paquet du jugement vont sous
  // `node_modules/.cache/interieurs-des-villes/`.
  'villes:interieurs': ['scripts/web/interieurs-des-villes.mjs', 'scripts/web/paquet-du-noyau.mjs'],
  // #4929, ECRIT_LU (`scripts/gates/ecrit-lu.mjs`) : `construire-une-page.mjs` (#5582) écrit la page et ses feuilles sous `dist/roguelite/`
  // (`ecritFerme`), que git ignore et qu'aucune gate ne lit.
  'roguelite:construire': ['scripts/web/construire-une-page.mjs'],
  // #7006, ECRIT_LU (`scripts/gates/ecrit-lu.mjs`) : `construire-une-page.mjs` (#5582) écrit la page de Lustrie et ses
  // feuilles sous `dist/lustrie/` (`ecritFerme`), que git ignore et qu'aucune gate ne lit.
  'lustrie:construire': ['scripts/web/construire-une-page.mjs'],
  // #5584, ECRIT_LU (`scripts/gates/ecrit-lu.mjs`) : `construire-une-page.mjs` (#5582) écrit la page d'observation et ses
  // feuilles sous `dist/chroniques/` (`ecritFerme`), que git ignore et qu'aucune gate ne lit.
  'chroniques:construire': ['scripts/web/construire-une-page.mjs'],
  'jeu-de-role:construire': ['scripts/web/construire-une-page.mjs'],
  // #5205, ECRIT_LU (`scripts/gates/ecrit-lu.mjs`) : `construire-une-page.mjs` (#5582) écrit la page du projet malepierre et
  // ses feuilles sous `dist/malepierre/` (`ecritFerme`), que git ignore et que lit la seule `malepierre:recette`.
  'malepierre:construire': ['scripts/web/construire-une-page.mjs'],
  // MyEdO/game#5215, #5325, #7804, ECRIT_LU (`scripts/gates/ecrit-lu.mjs`) : `construire-une-page.mjs` écrit la page des états
  // (`etats-de-malepierre.ts`) sous `dist/recette-malepierre/`, et une recette rouge pose les signalements de ses pages sous
  // `dist/malepierre-recette/` (`ecritFerme`), que git ignore et qu'aucune gate ne lit ;
  // `relayLocal.mjs` n'écrit que sous `os.tmpdir()` ; les deux autres comme ci-dessus.
  'malepierre:recette': ['scripts/recette/malepierre.mjs', 'scripts/recette/relayLocal.mjs', 'scripts/web/construire-une-page.mjs'],
  // #5705, ECRIT_LU (`scripts/gates/ecrit-lu.mjs`) : `construire-une-page.mjs` (#5582) écrit la page de l'Atelier des PNJ et
  // ses feuilles sous `dist/atelier-pnj/` (`ecritFerme`), que git ignore et qu'aucune gate ne lit.
  // #6549 : `construire.mjs` écrit `paquets.json` (`lireLesPaquets`) sous le même `dist/atelier-pnj/`
  // (`ecritFerme`).
  'atelier-pnj:construire': ['projets/atelier-pnj/construire.mjs', 'scripts/web/construire-une-page.mjs'],
  // #5994, ECRIT_LU (`scripts/gates/ecrit-lu.mjs`) : `construire-une-page.mjs` (#5582) écrit la page du projet ubersreik et
  // ses feuilles sous `dist/ubersreik/` (`ecritFerme`), que git ignore et qu'aucune gate ne lit, et peut copier des
  // textures épinglées sous `hotes/godot/projet/textures/` (`ecritFerme`).
  'ubersreik:construire': ['scripts/web/construire-une-page.mjs'],
  // #7142, ECRIT_LU (`scripts/gates/ecrit-lu.mjs`) : `construire-une-page.mjs` (#5582) écrit la page de l'Atelier des villes,
  // ses villes, ses textures et ses modèles sous `dist/atelier-des-villes/` (`ecritFerme`), que git ignore et qu'aucune
  // gate ne lit, et peut copier des textures épinglées sous `hotes/godot/projet/textures/` (`ecritFerme`).
  'atelier-des-villes:construire': ['scripts/web/construire-une-page.mjs'],
  // #3145, ECRIT_LU (`scripts/gates/ecrit-lu.mjs`) : `environnement.mjs` écrit le venv et son témoin sous
  // `~/.cache/wfrp-personnage-3d/`, hors de l'arbre.
  'personnage-3d:tests': ['scripts/personnage-3d/environnement.mjs'],
  'server:typecheck': [],
  // #3058, ECRIT_LU (`scripts/gates/ecrit-lu.mjs`) : la garde pose la sortie de chaque lot sous un `mkdtempSync`
  // d'os.tmpdir(), effacé en finally ; `spawnBorne` atteint `superviserProcessus.mjs` (dossier `mkdtempSync`
  // d'os.tmpdir(), `rmSync`), qui atteint `verrou.mjs` par `lancerDetache.mjs` pour la seule constante
  // `PREFIXE_JETON_VERROU`, et avec lui `ecritureJsonAtomique.mjs` et `renommageResilient.mjs`, jamais appelés ici ;
  // `controleEcritures.mjs` ne restitue de rapport que pour un lancement `node --test` sous précharge, que la garde ne
  // fait pas. L'arbre n'est jamais écrit.
  'noyau:chargement': ['scripts/guards/chargement-en-premier.mjs',
    'scripts/guards/lib/controleEcritures.mjs',
    'scripts/guards/lib/ecritureJsonAtomique.mjs', 'scripts/guards/lib/renommageResilient.mjs',
    'scripts/guards/lib/superviserProcessus.mjs', 'scripts/test/verrou.mjs'],
}

// MyEdO/game#7875, ECRIT_LU (`scripts/gates/toutes.mjs`) : `films.mjs`, que `construire-une-page.mjs` lit, dépose les films d'une
// page sous le `films/` de sa sortie `dist/<projet>/` (`ecritFerme`), que git ignore et qu'aucune gate ne lit.
for (const attendus of Object.values(ATTENDU)) if (attendus.includes('scripts/web/construire-une-page.mjs')) attendus.push('scripts/web/films.mjs')

for (const gate of GATES) ATTENDU[gate].push('scripts/guards/lib/controleEcritures.mjs')

// #5544, ECRIT_LU (`ERE_HORS_ARBRE`, `scripts/gates/ecrit-lu.mjs`) : la porte d'une ère installe ses paquets sous
// `~/.cache/wfrp-eres/`, hors de l'arbre.
for (const gate of ['test:hooks', 'test:runner', 'test:corpus', 'test:corpus-isole']) ATTENDU[gate].push('scripts/guards/lib/porteDEre.mjs')

// MyEdO/game#5195 : le paquet d'une entrée d'hôte (`chargerLHote`) vit sous un `mkdtempSync` d'os.tmpdir(), retiré en finally.
// L'arbre n'est jamais écrit.
for (const gate of ['test:runner', 'test:corpus', 'test:recette', 'villes:interieurs', 'malepierre:recette',
  ...['atelier-des-villes', 'atelier-pnj', 'chroniques', 'jeu-de-role', 'lustrie', 'malepierre', 'roguelite', 'ubersreik'].map((p) => `${p}:construire`)])
  ATTENDU[gate].push('scripts/charger-l-hote.mjs')

test('aucune gate n’acquiert un module ÉCRIVAIN sans que ÉCRIT/LU soit re-mesurée', () => {
  const mesure = MESURE
  assert.deepEqual(Object.keys(mesure).sort(), Object.keys(ATTENDU).sort(), 'les gates de ci.yml ont changé')
  const ecarts = Object.entries(mesure)
    .map(([gate, scripts]) => [gate, scripts.filter((s) => !ATTENDU[gate].includes(s))])
    .filter(([, neufs]) => neufs.length)
  assert.deepEqual(
    ecarts,
    [],
    ecarts.map(([gate, neufs]) => `« ${gate} » atteint ${neufs.length} module(s) écrivain(s) de plus`).join(' ; ') +
      ` : mesure ce qu'ils écrivent DANS L'ARBRE, déclare-le dans ECRIT_LU (scripts/gates/ecrit-lu.mjs) — ecrit, ou ecritFerme ` +
      'avec sa porte — puis inscris-les ici.',
  )
})

test('aucune entrée PÉRIMÉE : chaque écrivain inscrit est encore atteint par sa gate, et encore écrivain', () => {
  const mesure = MESURE
  const perimes = Object.entries(ATTENDU)
    .map(([gate, inscrits]) => [gate, inscrits.filter((s) => !(mesure[gate] ?? []).includes(s))])
    .filter(([, scripts]) => scripts.length)
  assert.deepEqual(
    perimes,
    [],
    perimes.map(([gate, scripts]) => `« ${gate} » n'atteint plus, ou n'a plus pour écrivain : ${scripts.join(', ')}`).join(' ; ') +
      ' — retire chaque entrée, justifie le retrait dans le commit ou le solde, et relis ECRIT_LU.',
  )
})

test('la sonde n’est pas AVEUGLE : elle voit les écrivains connus, et ignore les lecteurs purs', () => {
  const mesure = MESURE
  // Trois vérités indépendantes, chacune vérifiable à la main.
  assert.ok(
    mesure['docs:build'].includes('scripts/docs/lib/ecriture-derives.mjs'),
    '`ecrireOuVerifier` est le seam par lequel tout générateur écrit sa cible',
  )
  assert.ok(
    mesure['test:hooks'].includes('scripts/hooks/new-src-file-guard.test.mjs'),
    'le cas fondateur (un test qui écrit un registre de garde) doit rester visible',
  )
  assert.deepEqual(mesure.typecheck, [], '`tsc --noEmit` n’atteint aucun module écrivain')
  assert.deepEqual(mesure.lint, [], '`oxlint` sans `--fix` n’atteint aucun module écrivain')
})

test('toute gate qui atteint un écrivain a une entrée ÉCRIT/LU qui en parle', () => {
  const muettes = Object.entries(MESURE).filter(([, scripts]) => scripts.length).flatMap(([gate, scripts]) => {
    const e = ECRIT_LU[gate]
    if (!e) return [`${gate} : aucune entrée ÉCRIT/LU`]
    const declare = [...e.ecrit, ...Object.keys(e.ecritFerme ?? {})]
    return declare.length || e.raison.length > 20
      ? []
      : [`${gate} atteint ${scripts.length} module(s) écrivain(s) et ne déclare NI écriture NI raison de n'en pas avoir`]
  })
  assert.deepEqual(muettes, [], muettes.join(' ; '))
})

test('un import de DOSSIER se résout en son `index`, jamais en dossier (src/data/index.ts : `../i18n`)', () => {
  const corpus = transitif(['src/data/index.ts'], RACINE)
  assert.ok(corpus.includes('src/i18n/index.ts'), '`../i18n` doit atteindre src/i18n/index.ts')
  assert.ok(!corpus.includes('src/i18n'), 'un dossier n’est jamais un module du corpus')
})

test('le corpus de chaque gate ne compte que des FICHIERS', () => {
  const porteurs = Object.entries(CORPUS)
    .map(([gate, corpus]) => [gate, corpus.filter((f) => !statSync(join(RACINE, f)).isFile())])
    .filter(([, dossiers]) => dossiers.length)
  assert.deepEqual(porteurs, [], `${porteurs.map(([gate]) => gate).join(', ')} : corpus porteur de dossiers`)
})

test('les imports effacés n’entrent pas au corpus réel', () => {
  // `renvoi.ts` n'importe `valeurs/source.ts` que pour le TYPE `SourceRef`, et `decoupe/chapitre.ts` pour du code.
  const corpus = transitif(['src/data/schemas/source/renvoi.ts'], RACINE)
  assert.ok(corpus.includes('src/data/schemas/source/decoupe/chapitre.ts'))
  assert.ok(!corpus.includes('src/data/schemas/grammaire/valeurs/source.ts'))
})
