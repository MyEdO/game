# Écrans en scène : ce qui vaut pour chacun (#7875)

Travaille dans l'arbre et sur la branche que l'orchestrateur te donne. Lis d'abord `CLAUDE.md`, `.claude/credo.md`, `AGENTS.md`,
`.claude/sous-agents.md`, `.claude/rules/maquettes.md`. Ne committe pas, ne pousse pas, ne change pas de branche. Opus seulement si
tu délègues, et ne délègue pas.

- La maquette qui fait foi se REGARDE avant tout code (outil Read) aux trois tailles, et sa source donne ses mots et ses cotes :
  `/mnt/project-files/malepierre/ecran/ecrans-de-la-bande/ecrans2.mjs`, `/mnt/project-files/malepierre/ecran/semaine-de-la-bande/semaine.mjs`.
- L'écran est un gabarit du kit (`GABARITS`, `hotes/kit/gabarits.ts`), nommé `…DeScene`, dessiné par les seules pièces de
  `hotes/kit/piecesDeScene.ts`. Une pièce qui manque s'ajoute à ce module, une fois, et y sert à tous.
- Il lit les MÊMES zones de l'hôte que l'écran d'aujourd'hui (`src/hote/…`). Une donnée que la maquette montre et que l'hôte ne
  donne pas s'ajoute à l'hôte, dite en mots de joueur, jamais lue du noyau par `hotes/pions` ni devinée au rendu.
- Il sert tout jeu en scène (`seJoueEnScene()`, option `enScene` de `Campagne`), donc Lustrie (`nuit`) et Malepierre (`malepierre`) : rien ne nomme Malepierre dans
  `hotes/` ni `src/`. Aucune couleur en dur : les variables `--gs-*` du thème.
- L'écran `bois` d'origine reste pour les jeux qui ne sont pas en scène et pour les 211 états validés de
  `hotes/godot/cibles/validees.json`, dont aucune empreinte ne bouge ; mais son rhabillage en scène
  (`hotes/kit/fenetresDeScene.css`) disparaît dans ce geste, avec tout ce que ton écran remplace.
- Rien n'y défile à 1280 × 720 et au-dessus sauf une liste longue, dans son panneau ; rien ne se chevauche ; le bas de l'écran
  est occupé. Contrôle à 1150 × 960 (la fenêtre de Gégé), 1280 × 720, 1920 × 1080, 390 × 844, 844 × 390, avec une bande de
  VINGT membres du clan Eshin et avec un groupe de Lustrie.
- Chaque geste de l'écran actuel existe encore dans le neuf : liste-les avant (audit), pointe-les après. Clavier : une touche
  par geste, sans doublon avec `hotes/kit/commandes.ts`.
- Un écran de jeu ne montre aucun terme technique ni anglais.
- Portraits cadrés sur la tête ; l'orange ne dit que les blessures ; le choisi a son cadre doré éclairé.

## Audit du neuf :

Avant d'écrire, rends l'audit au fichier que ton brief nomme : zones lues, gestes, ce que la maquette montre et que l'hôte n'a
pas, ce que le kit offre déjà (`docs/primitives.md` + `git grep`), cas canonique `fichier:ligne`. Puis code sans attendre.

## Preuves

- Vitest des fichiers touchés sous `flock -w 3000 /tmp/wfrp-lourd.lock`, `--maxWorkers=1` ; trois mutations rouges.
- Captures du JEU RÉEL (page construite, `/opt/pw-browsers/chromium`), aux cinq tailles, dans le dossier que ton brief nomme ; pose-les
  à côté de la maquette et écris les écarts que tu vois, un par un.
- Script de mesure : textes qui débordent, boutons recouverts (`elementFromPoint`), à chaque taille : zéro.
- Oxlint des fichiers touchés. Pas de typecheck complet : l'orchestrateur le passe.
- Rien ne te survit : aucun processus en fond à ta sortie ; ne tue que ce que tu as lancé ; supprime tes sondes.
