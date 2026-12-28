---
name: orchestrer-des-agents
description: À utiliser pour écrire/modifier du code (même « petit »), dispatcher agent ou workflow, au retour d'agent, avant tout agent() sans modèle/effort, avant AskUserQuestion, répondre à l'utilisateur.
---
<!-- GENERATED: agents:sync; source=.claude/skills/orchestrer-des-agents/SKILL.md -->

# Orchestrer des agents

**Un petit changement se code en direct** : il tient en une phrase, son approche est connue, son périmètre
limité (`aborder-un-sujet` § 2). Tout autre code va à un agent sous spec précise, au modèle explicite au
dispatch (`user-passage-fable-derives-opus`) ; moi = décomposer, spécifier, vérifier, intégrer.

## Index

Ce fichier porte le suivi de vague et les étapes 0 à 6 du cycle. Le reste vit en annexes de ce skill : lis
l'annexe au moment de son déclencheur.

| Déclencheur | Annexe |
|---|---|
| Étape 7 : commit, push, fusion de `main`, `ops:publier`, suite en fond ; avant tout `checkout`/`restore`/`reset`/`stash` ; avant de lancer un outil `scripts/ops/` qu'un agent édite | `.agents/skills/orchestrer-des-agents/publication.md` |
| Étape 8 : fermer un ticket ou une phase, annoncer une vague ; écrire un ticket sur un socle | `.agents/skills/orchestrer-des-agents/fermeture.md` |
| Lancer, briefer, surveiller ou fermer une session et vérifier sa livraison | skill `orchestrer-des-sessions` |
| Choisir le type, le modèle et l'effort d'un agent ou d'un `agent()` ; un codeur ou un workflow multi-agents | `.agents/skills/orchestrer-des-agents/calibrage.md` |
| Agents rendus, composer le prochain lot, remonter ou non un sujet à l'utilisateur, défaut dans un autre chantier, plan approuvé à déclarer fini, frictions, validation utilisateur en attente, épique, métriques | `.agents/skills/orchestrer-des-agents/regime-de-vague.md` |
| Question, `AskUserQuestion`, réponse ou retour de l'utilisateur, demande de permission d'outil qui l'atteint | `.agents/skills/orchestrer-des-agents/repondre-a-l-utilisateur.md` |

## Suivi

- **Le suivi de vague `.git/suivi/<N>.json` est, sur le poste, la SEULE source du plan et du prochain
  geste**, un par épique (#2132). Il se relit EN PREMIER à toute reprise : `npm run
  ops:suivi -- <N>` (situation), `-- <N> --rendu` (suivi entier), `-- <N> --mesurer [--sans-fetch]` (mesure).
- **Il vit dans le `.git` du POSTE, jamais versionné** : une épique ne se REPREND que sur le poste. Une
  session hors du poste (cloud) exécute le lot que nomme son ticket et consigne au TICKET, en commentaire
  daté, ce qu'elle décide ; à la reprise sur le poste, ces commentaires entrent au suivi par son outil
  (`--arbitrer`, `--ajouter-etape`, `--signaler`) avant tout autre geste.
- **Il ne s'écrit que par son outil** (#2460) :
  `mcp__harnais__suivi` ou `npm run ops:suivi -- <N> --<geste> <args>…` (gestes de
  `scripts/ops/suiviDonnee.mjs`, arité fixe : un texte = UN argument), plusieurs gestes ou `--lot <json>`,
  TOUT OU RIEN, sous verrou ; `--creer <titre>` ouvre une vague. Un suivi édité à la main reste « écrit
  hors de l'outil » jusqu'à `--reconnaitre <motif>` EN TÊTE de lot.
- **Il tient dans son BUDGET** (`BUDGET_DU_SUIVI`) : un lot qui le dépasse ET grossit est refusé avec ses
  gestes de condensation.
- **Chaque lecture le CONFRONTE à la mesure** (`confronter`) : le lecteur ne mesure jamais, il demande
  `aMesurer` au mod `harnais` quand il est chargé et lance `--mesurer` autrement. Chaque anomalie se corrige, ou, ACCEPTÉE,
  se tait par `--ignorer-anomalie <genre> <clé> <motif>`.
- **Un ticket prévu = un item** (`--ajouter-item`, ou `--enfiler` puis `--demarrer`), d'état `actif |
  attente | gare | clos` ; ses étapes (`--ajouter-etape`, `--cocher <ticket>.<n>`) s'écrivent AU FIL DE
  L'EAU. Aucun état de branche, d'issue ou de publication n'y est saisi : la mesure (`<N>.mesure.json`)
  le porte.
- **À la FERMETURE d'un ticket**, ses arbitrages utilisateur partent au TICKET, verbatim et datés, PUIS
  l'item passe `clos` et se condense (`--condenser <ticket> <résumé>`). Le task-tracker n'est qu'un
  miroir de session.
- **L'épique porte le design validé** en commentaire daté VERBATIM ; un ticket par lot (gabarit #101,
  labels dont `projet:<nom>` du projet qu'il sert, `projet:noyau` pour le noyau partagé, Bloqué par / Débloque, DoD
  mesurable). Le commentaire de pilotage n'est qu'une PROJECTION du
  suivi, jamais relue comme état. Un brief de codeur est un commentaire DATÉ du ticket, jamais un `docs/`.

## Cycle

**0. Audit de DoD d'abord.** Vague qui reprend des tickets « déjà livrés » → un `juge` relit le DoD MOT
À MOT, preuve par point, AVANT le travail : le constat réordonne la vague et sort les dépendances
jamais écrites. Fermer sur « déjà implémenté » ou « documenté » appelle la même relecture.

**1. Grounding.** Sweep de 3+ fichiers → `lecteur` ; 1-2 lectures ciblées inline = OK. La décision
d'archi reste dans mon fil, **primitives cibles NOMMÉES avant tout code** ; le `Source/`, je l'ouvre
moi-même. Les COMMENTAIRES d'un ticket se lisent à la composition et vont au juge de design (#1561).
Vague transversale → paragraphe de DESIGN (invariant, qui possède quoi, critère « N+1 = une ligne »)
attaqué par un juge AVANT le premier codeur ; deux passes sur la même classe = remonter d'un niveau.
- **Arbre à jour avant toute lecture qui conclut** : bloc `synchroniser` du démarrage, ou `git rev-parse
  HEAD origin/main`. Ouvrir le chantier (`npm run ops:chantier -- <N>`) AVANT le grounding et donner au
  lecteur le chemin ABSOLU du worktree. Refus de synchronisation : corriger la cause nommée puis `npm run
  ops:synchroniser`, jamais `git pull` (#2187).
- **Ticket de plus de ~2 semaines, ou repris d'une session fermée** : RE-MESURE en lecture seule sur
  l'arbre courant contre les consignes de ses porteurs (credo, règles, skills), plus l'inventaire des
  analyses déjà faites ; commentaire « RE-MESURE » au ticket (#1463). Un
  arbitrage UI ancien est un CONTEXTE, jamais un veto (#1829) ; un arbitrage de règle
  de jeu ne périme pas.
- **Avant de prescrire le traitement d'une CLASSE** (texte joueur, références, surfaces, formes de
  données) ou d'ouvrir un ticket : `gh api -X GET search/issues -f q='repo:MyEdO/game <mots>'`, les épiques du domaine, et
  pour une décision d'interface les messages `user` des transcripts ; citer l'arbitrage trouvé avec sa date.
- **Lot de classe** : avant tout code, la classe s'inventorie par script (`git grep`, parcours de
  schéma) et l'inventaire, commande et sortie, se joint aux briefs du codeur ET du juge
  (`user-doctrine-deuxieme-rejet-de-juge-prendre-de-la-hauteur`).

**2. Brief.** Périmètre de fichiers exact, primitives cibles nommées, réfs RAW nues,
chemin ABSOLU du worktree, interdit de tout `git checkout/restore/reset/stash/add/commit`, « rendu
final = données brutes », UN livrable, `npm run test:perimetre` au lieu d'une liste de tests (#2400).
- **Un brief de codeur tient en ~45 min** (juge de diff : 30 min ; #2683) : découper en lots partitionnés par
  FICHIERS disjoints, lancés en parallèle. Au-delà d'1 h, le codeur rend l'item en cours et le reste se
  répartit ; jamais d'items ajoutés par `SendMessage` à un codeur en vol. La borne est un `Monitor` sur
  l'horloge + `TaskStop`, pas le budget écrit.
- **Socle → les trois sections de `.claude/agents/codeur.md`, sinon le codeur REFUSE** ; `## Design
  jugé :` cite le rendu du `juge`.
- **Tout brief de codeur porte `## Audit du neuf :`** (`aborder-un-sujet` § 3, étape 4 ; le hook d'`Agent` le
  refuse sinon) ; une révision qui intègre une trouvaille de juge en faisant naître un mécanisme rejoue l'audit
  sur ce mécanisme, sans ronde de juge de plus. #6560
- **Le brief ne prescrit jamais un appel d'outil de plus de 270 s** (#2596), ni un outil dont il n'a pas
  vérifié ce qu'il fait (`ops:publier` ne fusionne pas en local, hors conflit avec la base).
- **Un brief POSE les questions, il ne les pré-répond pas** : provenance d'une règle, consommateur, état
  d'un fichier se demandent en SORTIE, citation exigée. Le banni est l'affirmation NON citée : verbatim,
  réf RAW nue, ligne de `package.json`, sortie de sonde collés restent légitimes. **Toute RÈGLE affirmée
  porte sa CITATION VERBATIM** : un rendu d'agent n'est pas une source, recyclé il gagne une fausse autorité.
- **Une citation prouve ce qu'elle RÉPOND** : en justification (limitation, absence, simplification),
  confronter la question à laquelle elle répond DANS SON CONTEXTE (la troncature est la variante
  vicieuse) à celle que le code lui fait porter. Étalon : `src/engine/conditions.ts`.
- **Tout pointeur s'écrit DÉRÉFÉRENCÉ** : `#N` avec son titre (`gh api repos/{owner}/{repo}/issues/<N>
  --jq .title`), lib avec sa ligne de `package.json`, blocage externe avec sa sonde. **Toute ABSENCE
  porte sa sonde ET son périmètre** ; deux mesures ne se confirment que si leurs MÉTHODES DIFFÈRENT. Un
  diagnostic s'écrit en HYPOTHÈSE À RÉFUTER avec sa sonde discriminante.
- **Un brief de juge ne prescrit JAMAIS de mutation** : elle est au codeur, le juge la vérifie.
- **Code de règle : jamais de « parité de comportement »** : le codeur rouvre `Source/`, migre la version
  CORRIGÉE ; un commentaire qui avoue une interprétation ou cite le RAW se re-vérifie au `Source/`.
- **Écran Godot** : nommer la maquette et les primitives en jeu. Citer `docs/primitives.md` et
  `.claude/rules/ecrans-godot.md`.
- **Bascule Godot** : aucune fonctionnalité de l'ancien hôte ne se perd (coop, sauvegardes, roster,
  préférences) ; un comportement à garder va à #3009, un outil d'auteur (Compendium, atelier,
  galeries) à #3006, et le schéma typé et ses catalogues s'exposent à Godot (#3072)
  (`user-doctrine-bascule-godot-parite-fonctionnelle`). Un écran Godot qui n'est pas en place ne se
  recette pas : ni constat ni besoin de parité tiré de son état
  (`user-doctrine-recette-web-suspendue-migration-godot`). Un système hérité dont la forme vient
  d'une limite de l'ancien moteur se redessine contre les capacités du moteur cible, sans porter le
  contournement, cicatrices de la donnée comprises ; la parité ne vaut que pour ce qui marchait et
  plaisait, et ce qui ne plaît pas, l'utilisateur le dit sur pièce, jamais une déduction
  (`user-doctrine-nouveau-moteur-liberer-le-produit`).
- **Mise aux normes** : ce que le geste traverse sort aux normes (un concept = un terme, duplication
  mutualisée, morts purgés) ; l'adjacent qu'il ne traverse pas va au ticket ; tout juge de cumul porte aussi la lentille de la
  LANGUE. Un lot qui touche un CHAMP embarque TOUTES ses conventions.
- **Lot de structure = UN concept sur TOUS ses porteurs** (datasets, ops, tables, scènes, saves,
  éditeur, Codex), jamais par dataset ni « données d'abord » (#1728) ; N sites à la même retouche → le lot est le
  SOCLE qui les rend déclaratifs. Fermeture : un motif qui ne compile plus, ou une garde rouge.
- **Tout compromis de TRANSITION** (shim, branchement gardé) s'inscrit au REGISTRE DES FOSSILES du
  ticket-mère avec la phase qui le tue ; le cliquet de migration meurt avec la dernière démolition. Une
  garde qui nomme l'ancien monde est un test-tombale.
- **Aucun repli qui garde vivant un comportement que la migration élimine**, résolution par label
  comprise : elle supprime les fonctions mortes et les champs de conflation, et remplace la référence
  par une réf typée résolue directement ; une régression transitoire assumée vaut mieux qu'un repli
  propagé (`user-doctrine-pas-de-fallback-legacy`).

**3. Dispatch.** L'effort de chaque étage est MAÎTRISÉ : Workflow `agent()` (`model` + `effort` par
appel), tool Agent (`model` seul ; l'effort vient du frontmatter du type, sinon HÉRITE de la session) ;
un type au `model` épinglé ne reçoit pas de `model` à l'appel (#2537). Workflows
lourds SÉQUENTIELS. Un type qui hérite tous les outils porte `disallowedTools: Agent, Workflow`. **UN
juge par jugement** (design, diff, fermeture), quand il est dû (règle de jeu, socle, structure), nourri du grounding écrit : il ne re-mesure que ce qu'il
conteste ; un workflow multi-agents ne sert que des travaux DIFFÉRENTS. **Un train = 4 ou 5 gestes** :
diff du codeur → commit sur la branche du worktree → push (CI) → juge de diff en parallèle (règle de jeu, socle
ou décision structurante ; sinon ma relecture, `JUGE: aucun juge ; <preuve>`) → corrections.
**Au-delà de 10 fichiers modifiés, le juge de diff se DÉCOUPE** : une passe locale par lot de fichiers
liés, puis une passe d'intégration sur leurs verdicts et les coutures entre lots ; une passe unique
sur un grand diff dilue l'attention.
- **Deux rondes de juge au plus par livrable** (#2683, #3223 ; la porte du commit refuse un `JUGE:` qui en
  déclare plus) : au 2e CORRIGER, diagnostiquer pourquoi le lot ne converge pas, puis recadrer en
  redécoupant le lot ou en réduisant ce qu'il prétend fermer ;
  le lot recadré, dont ce qu'il prétend fermer a changé, se juge comme un livrable neuf. Grief DANS la classe gardée → corrigé ; voisin → ticket
  hors périmètre ; chaque juge reçoit les verdicts précédents et la barre FIGÉE, et l'interdit de
  l'élargir. Chaque grief est le symptôme d'une famille : le codeur balaie ce qu'il a oublié d'autre
  du même genre et rend l'inventaire, commande et sortie, avec sa ronde
  (`user-doctrine-deuxieme-rejet-de-juge-prendre-de-la-hauteur`). Un « 0 occurrence » qui ne réimplémente pas la garde étendue ne prouve rien (#1765). Une
  ALERTE d'une règle prudente n'est pas un site perdu tant que ses appelants n'ont pas été relus
  (`.claude/soldes/1765.md`, « Rectificatif »).
- **Au plus 3 agents en vol** (#2683) : lots par FICHIERS disjoints, le reste en FILE, retouches comprises, chemin
  critique d'abord, preuves différées en série. Type épinglé, modèle non forcé (`.agents/skills/orchestrer-des-agents/calibrage.md`).

**4. Isolation.** Agent qui MUTE des fichiers pendant qu'une session // est active →
`isolation: "worktree"`, à défaut committer au retour. **Les recetteurs sont SÉQUENTIELS** : jamais deux en vol (même serveur dev, même
navigateur).

**5. Attente et reprise.** Un agent background n'est PAS fini avant sa `<task-notification>` : ne pas
lire ni tester son WIP. Avant de relancer un agent mort, vérifier le CONTENU du livrable, jamais `git
status` ; le brief de relance porte l'état VÉRIFIÉ et dit « si le livrable existe déjà, PIVOTE en revue ». Rendu d'un agent repris = tests PÉRIMÉS : je rejoue
`npm run test:perimetre`.
- **Agent rendu depuis plus de 5 min = agent NEUF au brief COURT, jamais `SendMessage`** : son cache vit
  5 min, au-delà la reprise réécrit tout son contexte (#2568).
- **Agent sans signal de vie** : voir le diagnostic dans `regime-de-vague.md` avant toute relance.
- **Reprise d'un worktree : mesurer l'INDEX** (`git diff --cached --stat HEAD`, `--cached --stat
  MERGE_HEAD`, `git diff --stat`, stashes du chantier) : le brief donne ces chiffres et dit « couches à
  séparer », jamais « sans conflit ».
- **Tant qu'un agent ou une commande est en vol, une HORLOGE `Monitor`** sur `sleep 1740`, ré-armée tant
  que l'attente dure : mon cache vit 1 h (#2596). `ScheduleWakeup` ne sert qu'en `/loop`. Au fil
  principal, `commande-piege` refuse toute attente en fond et au premier plan celle sans borne (#2603).

**6. Vérification — par MOI, jamais sur la foi du rapport.** `npm run typecheck:fast` et `npm run
test:perimetre` avant commit et relire le diff. Pour un écran Godot, suivre `.claude/rules/ecrans-godot.md`.
- **Effets à distance qu'un agent ne voit pas** : ses tests ciblés n'en disent rien, le brief exige la
  preuve.
  - Dataset ou champ retiré : rejouer chaque migration de `scripts/migrations/` qui le nomme (sortie 0,
    aucune donnée réécrite), et le corpus `scripts/corpus/migrations/`.
  - Artefact d'un générateur (`scripts/*/generate.mjs`) : modifier le générateur et le relancer, jamais
    l'artefact ; `projets/jeu-de-role/suites/generateurs-byte-stables.test.ts`.
  - Dataset `src/data/*.json` : canonicaliser par `serializeDataset`.
  - Comportement changé : `git grep` les tests qui affirment l'ancien, hors de la liste du brief.
- **Aucun créneau ni feu vert entre sessions pour les gestes lourds** (fusion, `ops:chantier`,
  publication, `test:perimetre`) : chaque session les lance quand son travail l'exige ; le verrou
  machine les sérialise seul, en file FIFO (#2683, #5573). Une mesure faussée par la charge se
  rejoue, la charge se note au ticket.
- ⚠ **Les portes machine sont un PLANCHER** : « portes vertes » ne se dit jamais « vérifié ». **Tout lot
  qui ajoute une donnée ou une mécanique NOMME sa PORTE** (le geste joueur qui l'atteint) dans son DoD, et
  la recette la traverse (garde `src/data/tables.test.ts`).
- **Les CLAIMS ARCHITECTURAUX se contre-grep** ; exiger la SORTIE BRUTE des
  portes au rendu ; un vert ne vaut que s'il porte un compte de tests > 0 (les enfants Vitest tournent
  en `--passWithNoTests`, `scripts/test/partition.mjs`). **Une trouvaille de SONDE devient un test committé** dans le commit de fix.
- **Recette ou jugement d'écran** : suivre la vérification dans `regime-de-vague.md`.
- Au retour de chaque agent, vérifier qu'il ne laisse aucun processus.
