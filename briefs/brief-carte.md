# Brief : la grande carte de la cité, comme la maquette (MyEdO/game#7875)

Arbre : `/home/user/game/.wt-7875` (branche `chantier/7875`). Ne committe pas, ne pousse pas. Lis CLAUDE.md, AGENTS.md, `.claude/rules/maquettes.md`, `docs/primitives.md`, `hotes/kit/carteDuMonde.ts`/`.css`, `hotes/pions/ecranDeLaCarte.ts`, `hotes/pions/joueurDeCampagne.ts`, `hotes/kit/grandeScene.ts`/`.css`.
Maquette validée, elle fait foi : `/mnt/project-files/malepierre/ecran/marcher-dans-la-cite/4-la-cite.jpg` (générée par `page.mjs` du même dossier). L'écran actuel : `/tmp/claude-0/-home-user/84268e88-ca1c-50df-a01f-cbf2ca43375e/scratchpad/tour/06-cite-{1150,1280,1920}.png`.

## Défauts vus par Gégé en jouant (fenêtre 1149×961)
Boutons de zoom perdus au milieu, bouton « Revenir à la rue » au bord, noms cachés par les écus, « des boutons mal placés et autres étrangetés ».

## À faire
1. Même habillage que la grande scène (une seule pièce de cadre, pas un parallèle) : objectif en haut à gauche, gestes en haut à droite (« Revenir à la rue », Journal, La bande, Menu), portraits en bas à gauche, lieu et date et bourse en bas à droite avec le geste armé (« Finir la semaine »). La carte occupe toute la page dessous, rien ne défile.
2. Le lieu choisi ouvre LE panneau de la maquette (nom, tenant, distance, ce qu'on y sait, puis ses gestes numérotés avec leur prix en temps et leur risque), à droite, à filet vert. Un clic sur le geste fait ce qu'il dit, sans deuxième validation. Ce que l'écran actuel sait faire et que la maquette ne montre pas (ordres des compagnies, embuscade, attaque, consignes) garde sa place dans ce panneau : inventorie-le d'abord.
3. Aucun nom de lieu caché par un écu, un portrait, un panneau ou un autre nom, au zoom d'ouverture, aux trois fenêtres 1150×960, 1280×720, 1920×1080 : le placement se calcule (nom sous ou au-dessus de son pion selon ce qui l'occupe). Un test le mesure sur les rectangles.
4. Le zoom : molette et pincement, plus les touches + et -, rien au milieu de l'écran ; s'il faut des boutons (tactile), au coin bas droit, au-dessus du bloc du lieu. La carte s'ouvre sur la cité entière, centrée sur la place du groupe si elle n'y tient pas.
5. Lustrie et les autres projets à carte passent par les mêmes pièces : vérifie-les (suites et image), aucun n'y perd un geste.
Le vert vif reste réservé à la malepierre ; l'orange aux blessures.

## Audit du neuf :
À écrire dans ton rendu AVANT de coder.

## Invariant
Un écran de carte = la même grille de cadre que la scène ; aucun geste de la carte n'existe hors du panneau du lieu ou de la barre de gestes.

## Design jugé : orchestrateur, sur la maquette validée par Gégé le 2026-12-25.

## Règles
Credo ; aucun texte décidé par l'id d'un projet dans le code partagé ; `hotes/pions` n'importe rien de `src/noyau` ; aucune teinte en dur ; l'ancien code et les clés i18n remplacés se suppriment. Aucune édition de source pendant qu'un test tourne.

## Preuves (tout sous `flock /tmp/wfrp-lourd.lock`, un vitest à la fois `--maxWorkers=1` ; PAS de typecheck, l'orchestrateur le joue)
Tests DOM au clic, `hotes/pions/{carte,ecranDeLaCarte,joueurDeCampagne}*.test.ts`, `hotes/kit/carteDuMonde.test.ts`, suites de page de Malepierre et de Lustrie, lint. Captures aux trois fenêtres avec 20 membres (`$S/tour.mjs` du dossier ci-dessus montre comment lever le clan Eshin), regardées et comparées à la maquette. `malepierre:construire` et `lustrie:construire` passent sous le plafond de poids sans le relever.

## Rendu
Fichiers changés, écarts à la maquette (chacun avec sa raison), tests et sortie, captures, reste éventuel.
