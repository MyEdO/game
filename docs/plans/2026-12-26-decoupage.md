# Découper les trois plus gros fichiers du dépôt

Ticket: #7919, #7920, #7921

2026-12-26. Mesuré à `0212349df`. Demande de Gégé, 2026-12-26 : « Bon, on va emtamer une grosse refacto, donc on ne lance
plus de nouveau gros dev. L'objectif et de mettre tous les PRs jusqu'au merge ».

## But

Trois fichiers sur le chemin de presque tous les chantiers deviennent des modules par thème. **Le jeu ne change pas** :
on déplace des déclarations, on ne les réécrit pas.

| Fichier | Lignes | Le 2026-12-01 | Le 2026-10-19 | Commits du 21 au 26 décembre (sur 1 574, hors fusions) |
|---|---|---|---|---|
| `src/i18n/messages/fr.ts` | 10 347 | 6 094 | 2 808 | 432 |
| `src/noyau/combatFlow.ts` | 17 421 | 10 407 | 8 665 (`src/state/`) | 277 |
| `src/data/schemas/grammaire/mecanique.ts` | 6 665 | 2 903 | 1 153 | 238 |

**Hors périmètre** : `src/datav2`, tout renommage de champ ou de fonction, toute correction de règle, toute
simplification de code. Un défaut vu en route va dans le rendu avec `fichier:ligne`, jamais dans le diff.

## Le déplacement est déjà écrit

Les scripts de `scripts/ops/sondes/decoupage-2026-12-26/` font les trois découpages en entier. Essayés le 2026-12-26 sur une copie du dépôt à `0212349df` :

| | `fr.ts` | `combatFlow.ts` | `mecanique.ts` |
|---|---|---|---|
| Arrivée | 21 fichiers, un par domaine | 35 modules | 12 modules |
| Importeurs réécrits par le script | 0 (`fr.ts` reste et compose) | 668 | 268 |
| Preuve du déplacement pur | 9 893 clés, 0 écart | 907 déclarations, 7 commentaires d'en-tête à replacer | 577 déclarations, 1 commentaire d'en-tête à replacer |
| Chaque module se charge seul, `src/noyau/index.ts` aussi | sans objet | oui | oui |
| `tsc` juste après le script | 0 erreur | 5 erreurs, dues aux 4 imports de la liste « à la main » | 0 erreur |
| `oxlint --quiet` sur les fichiers écrits | 0 | 0 | 0 |

**Ce qui reste à l'exécutant** : relancer le script sur la tête de `main`, traiter la liste « À LA MAIN » qu'il imprime,
adapter les gardes, tests, générateurs et docs qui nomment l'ancien chemin, et faire passer la suite.

Le script de déplacement a besoin d'un TypeScript 5 ou 6 (la version 7 du dépôt n'a plus d'API JavaScript), installé hors du
dépôt : `npm install --prefix <dossier temporaire> typescript@6`, puis `TYPESCRIPT=<dossier temporaire>/node_modules/typescript`.

| Script ou donnée | Rôle |
|---|---|
| `decouper-fr.mjs`, `fr.domaines.json` | Lot 1 : écrit le découpage, et le prouve avec `--verifier <révision>` |
| `proposer-decoupage.mjs`, `*.themes.txt` | Lots 2 et 3 : répartition sans cycle, recalculée sur l'arbre du jour |
| `*.decoupage.json` | Lots 2 et 3 : la répartition à `0212349df`, déclaration par déclaration |
| `deplacer.mjs` | Lots 2 et 3 : écrit les modules, réécrit les importeurs, supprime l'origine, liste ce qui reste à la main |
| `memes-declarations.mjs` | Lots 2 et 3, **la preuve** : mêmes déclarations, mêmes commentaires, même ordre, mêmes imports |
| `charger.mjs` | Lots 2 et 3, **la preuve du chargement** : chaque module seul, dans un processus neuf |

## Préalable

- **Une seule PR pour les trois lots** : Gégé, 2026-12-26, « evite de multiplier les pr par contre ». Une branche
  (`chantier/7919-decoupage`, ouverte sur la tête de `main`), un lot après l'autre, chacun dans ses commits, qui citent son
  ticket.
- Les PR qui touchent l'un des trois fichiers sont fusionnées, ou mises de côté avec l'accord de Gégé. Le 26 décembre, les trois
  fichiers étaient touchés par 7646, 7809, 7821, 7886, 7889, 7890, 7906, 7910, 7912, 7914 et 7916 ; refaire ce relevé au départ.
- Les autres comptes savent qu'on n'ouvre plus de PR sur ces trois fichiers jusqu'à la fusion.
- Le lot suivant part quand Claude a relu les commits et les preuves du précédent sur la branche.

## Méthode des lots 2 et 3

`B` est le sha de base, `D` le dossier `scripts/ops/sondes/decoupage-2026-12-26`, `O` le fichier d'origine, `V` le dossier d'arrivée (barre finale comprise).

1. Noter `B`, la tête de la branche avant le lot.
2. Si `O` a changé depuis `0212349df` : recaler dans une copie de `D/<fichier>.themes.txt` la ligne de début de chaque thème sur
   sa première déclaration, puis `node D/proposer-decoupage.mjs O <thèmes> <decoupage.json>`.
3. `TYPESCRIPT=… node D/deplacer.mjs O V <decoupage.json>`.
4. Replacer les commentaires d'en-tête listés « À LA MAIN » dans le module qui porte ce qu'ils décrivent, tels quels.
   `npm run lint:noms-par-ligne` remet les longs imports en forme.
5. **Premières preuves**, sorties complètes au rendu : `node D/memes-declarations.mjs B O V<module>.ts…` (`0 écart(s)`) et
   `node D/charger.mjs V<module>.ts… src/noyau/index.ts src/noyau/tablesDuJeu.ts` (`0 en échec`). Lister les seuls modules
   d'arrivée du lot, pas ceux qui vivaient déjà dans le dossier.
6. **Premier commit** : le déplacement. **Second commit** : tout le reste de la liste « À LA MAIN », les gardes, les tests, les
   générateurs, les docs, et les citations de l'ancien chemin que portent les déclarations déplacées elles-mêmes (elles
   feraient échouer la preuve si elles étaient corrigées avant). Si une porte du dépôt refuse le premier commit seul, un seul
   commit, avec les sorties de l'étape 5 obtenues avant les corrections.
7. `npm run typecheck`, `npm run lint`, `npm run docs:check`, `npm run test:perimetre`, puis la suite complète par la CI.
   `git diff --diff-filter=D --name-only B` : `O` seul.
8. La PR reste en brouillon jusqu'au bout du lot 3 ; CI de branche verte et trois lots relus, la marquer prête, sans la
   mettre dans la file.

**Si `main` change `O` pendant le lot** : jeter les commits du lot, et ceux des lots suivants, puis relancer les scripts, jamais
une fusion à la main.
Aucune réexportation, aucun fichier de compatibilité (`murs/reexportation`).

**Un test qui LIT le texte de l'ancien fichier doit lire tous les modules d'arrivée.** Pointé sur un seul, ou sur rien, il passe
au vert sans plus rien garder. Pour chacun, prouver qu'il garde encore : poser la faute qu'il interdit dans un module d'arrivée,
le voir rougir, la retirer.

**Une entrée de liste blanche se répartit par module, la somme reste la même.** Répartir une entrée en plusieurs fait croître un
stock nominatif : le commit porte `CLIQUET: <fichier> +N — <motif>`.

## Lot 1 — `fr.ts` (#7919)

- `node D/decouper-fr.mjs D/fr.domaines.json`, puis `node D/decouper-fr.mjs D/fr.domaines.json --verifier B`.
- `src/i18n/messages/fr.ts` garde `parametres` et compose les 21 fichiers de `src/i18n/messages/fr/`. Ses importeurs ne bougent pas.
- **Un préfixe vit dans un seul fichier, par le type** : `domaines.ts` donne à chaque préfixe son domaine, et chaque fichier
  satisfait `TextesDe<'<domaine>'>`. Un préfixe étranger, neuf ou en double ne compile pas.
- Un préfixe apparu depuis dans `fr.ts` arrête le script : l'ajouter à une copie de `fr.domaines.json`, dans le domaine dont il
  parle.
- **À adapter** :
  - **rouges sur l'arbre découpé** : `src/noyau/cascade-consequence-guard.test.ts` (lit les clés de `fr.ts` par regex, doit lire
    les 21 fichiers ; seule l'assertion sur le gabarit du rédacteur le trahit), `src/noyau/roll-line-combat.hors-store.test.ts`
    (exempte le seul chemin `fr.ts`) ;
  - **citent le chemin** : `scripts/gen-verbes.mjs`, `scripts/guards/lib/labelLogic.mjs`, `hotes/godot/polices.hors-store.test.ts`,
    `src/noyau/rollSeam.ts` (commentaire), le skill `ajouter-un-effet` (`.claude` seul, le miroir se régénère par
    `npm run agents:sync`), les fiches de `hotes/godot/cibles/propositions/`.

## Lot 2 — `combatFlow.ts` (#7920)

- `O` = `src/noyau/combatFlow.ts`, `V` = `src/noyau/combat/`.
- **Un bloc est indivisible** : 53 fonctions, 1 731 lignes, la boucle du tour (`advanceTurn`, `runEnemyAI`, `doAttack`,
  `applyAttackResult`…), dans `derouleDuTour` (environ 2 300 lignes). `lancer` en fait environ 2 000, les autres de 40 à 1 300.
- **Neuf modules de `src/noyau/combat/` importaient déjà `combatFlow`** (`approche`, `chargeDeChoc`, `desarconnement`, `occupant`,
  `perteHorsCoup`, `triggeredTest`, `turnHooks`, `vortex`, plus `purifierLaChair.testkit.ts`) : ces ronds existaient, ils
  restent, sans effet au chargement (les huit premiers se chargent seuls).
- `docs/architecture.md` interdit d'extraire l'aperçu (`previewAttack`) « → cycle » : ce cycle n'existe plus dès que `attackEnv`
  et `defenseEnv` ont leur module (`environnement`). Le même document présente `src/noyau/combat/` comme des modules feuilles qui
  n'importent rien de `combatFlow` : à réécrire, le dossier porte désormais le flux.
- **À adapter**, d'après le script et les suites jouées sur l'arbre découpé :
  - **d'abord** `.claude/agents/codeur.md` et `.claude/rules/moteur-et-flux.md` : tant qu'ils citent un chemin mort,
    `npm run gen` échoue et aucune suite Vitest ne démarre ;
  - **imports que le script ne réécrit pas** : `src/noyau/tablesPosees.ts` (import de type
    de tout le module : `./combat/registre` suffit, et lève aussi l'erreur de `fabriquesDuNoyau.ts`),
    `cast-opposition.hors-store.test.ts` (import dynamique, deux modules cibles), `denouement-de-sequence.hors-store.test.ts`
    (`import *` et `spyOn`), `combat/valeur-liee-en-combat.hors-store.test.ts` (import d'effet de bord) ;
  - **rouges sur l'arbre découpé**, sous `src/noyau/` : `cascade-consequence-guard`, `charge-suite-de-tour` (l.772),
    `couture-de-retour` (l.353-354), `geste-de-tour-guard`, `posture-tir` (l.315), `roll-modal-invariant` (l.69 et 103-155),
    `roll-seam-exclusivity-guard`, `monde/echelle-de-scene` (l.47) ; sous `src/` : `combat-hardcode-guard` (l.53),
    `registry-id-branch-guard` (l.106) ;
  - **citent le chemin sans avoir été vus rouges** : `src/i18n-narration-guard.test.ts` (l.387),
    `src/eslint-ordre-total-et-purete.test.ts`, `scripts/git-hooks/porte-du-commit.test.mjs`,
    `scripts/guards/ouvertures-des-projets.test.mjs`, `scripts/hooks/stocks-nominatifs.test.mjs` ;
  - **gardes et générateurs** : `scripts/guards/lib/rollSeamWhitelist.mjs` (deux entrées, `n: 12` et `n: 16`),
    `battleRngEngineLeakWhitelist.mjs`, `hardcode.mjs`, `heroDebout.mjs`, `rollSeamExclusivity.mjs` ;
    `scripts/docs/build-flux-de-jet.mjs` (quatre sites) ; `src/data/primitives.manifest.json`, `src/data/systemes.manifest.json` ;
  - **docs vivants** : `AGENTS.md`, `docs/architecture.md`, `docs/campagne-authoring.md`, `docs/combat-events-coherence.md`, cinq
    fiches de `docs/raw/4e/`, deux de `hotes/godot/cibles/propositions/` ;
  - **commentaires du code** qui nomment `combatFlow` (une soixantaine de fichiers sous `src/`, `git grep -n combatFlow -- src`) :
    le symbole cité donne le module ; sans symbole, écrire `combat/`. `docs/superpowers/` et `docs/plans/` sont datés : ne pas y
    toucher.

## Lot 3 — `mecanique.ts` (#7921)

- `O` = `src/data/schemas/grammaire/mecanique.ts`, `V` = `src/data/schemas/grammaire/mecanique/`.
- **L'ordre de chargement compte** : les schémas zod s'évaluent à l'import. Aucun cycle de valeurs n'est admis, même différé dans
  une fonction. Un bloc de 30 déclarations (540 lignes, autour de `gameOpSchema` et `mecaniqueDe`) reste entier dans
  `opsRecursives`.
- **`DECLARATIONS_D_OPS`** (2 116 lignes, une constante) se déplace entière.
- Les docs générés avant et après sont identiques, aux chemins près : joindre leur diff.
- Les migrations datées de `scripts/migrations/` citent l'état de leur jour : ne pas les réécrire, sauf import cassé.
- **À adapter** :
  - **rouges sur l'arbre découpé** : `src/data/grammaire-guard.test.ts` (21 entrées `mecanique.ts:<symbole>`),
    `src/data/structures-contrat.test.ts` (le commun redéclaré s'attribue autrement : l'attendu ne change pas, c'est le scan qui
    s'adapte), `src/data/structures-prose-nommee.test.ts` (copie le fichier), `src/data/field-consumers.test.ts`,
    `src/decision-du-test-guard.test.ts` (l.40 et 90), `src/scene-field-editability-guard.test.ts` (l.568 et 673),
    `src/oversize-search-blindspot.test.ts` (l'origine sort de la liste gelée, aucun module n'y entre) ;
  - **outils** : `scripts/guards/lib/fieldConsumerTargets.mjs` (`import * as mecanique` devient un import par module, et le
    « foyer » n'est plus un seul fichier), `proseNommee.mjs`, `occurrencesStock.mjs`, `corpusDesComptes.mts`, `structuresLocales.mts`,
    `structuresStock.mjs` ; `scripts/docs/build-mecanique.mjs`, `build-vocabulaire.mjs`, `lib/jsdocUnion.mjs`,
    `lib/slots-registre.mts`, `lib/structures-lexique.mts`, `lib/structures-scan.mts` ;
  - **un message d'erreur** de `mecanique.ts` nomme son propre chemin (l.4250) : second commit ;
  - **commentaires du code** qui nomment le fichier : `git grep -nE "mecanique\.ts|grammaire/mecanique" -- src`.

Le lot 3 supprime ce plan et le dossier des scripts : ils n'ont plus rien à découper.

## Lot 4 — que ça ne regrossisse pas

`combatFlow.ts` a doublé en deux mois. À trancher par Gégé après les trois lots : la règle `max-lines` d'oxlint, avec une liste
décroissante des fichiers déjà au-dessus. Le credo préfère une structure à une garde ; aucune structure ne borne la taille d'un
fichier.

## Consigne à donner à l'exécutant (Codex ou Claude)

> Tu exécutes le lot <n> de `docs/plans/2026-12-26-decoupage.md`, et rien d'autre. C'est un déplacement pur : aucune
> fonction réécrite, renommée, simplifiée ni corrigée. Le déplacement se fait par les scripts que nomme le plan, jamais à la main.
> Interdits : supprimer, sauter ou affaiblir un test ; relever un plafond de garde ; ajouter une réexportation ou un fichier de
> compatibilité ; toucher un fichier que le déplacement n'exige pas ; modifier un de ces scripts sans le dire dans ton rendu.
> Arrête-toi et rapporte si : une preuve liste un écart que le plan ne prévoit pas, un module ne se charge pas seul, un test
> rougit pour une autre raison qu'un chemin, ou `main` a changé le fichier du lot pendant ton travail.
> Rends : le sha de base, les sorties complètes des preuves, la liste des tests et gardes adaptés avec, pour chacun, la faute
> posée qui le fait rougir, et les défauts vus et non corrigés.

Pourquoi ces interdits : #2989 a relevé un lot Codex qui avait retiré un test de contrat, tous ses autres tests étant verts.

## Partage du travail

- **Codex** : l'exécution des trois lots.
- **Claude** : ce plan et ses scripts, la relecture de chaque lot (preuves rejouées, listes blanches et tests relus un par un).
- **Gégé** : l'accalmie sur les autres comptes, et la décision du lot 4.
