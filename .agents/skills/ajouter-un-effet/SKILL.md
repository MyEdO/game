---
name: ajouter-un-effet
description: Combat, sorts, effets et sons CC0. Simuler, filmer et profiler Mordheim.
---
<!-- GENERATED: agents:sync; source=.claude/skills/ajouter-un-effet/SKILL.md -->

# Ajouter un effet visuel ou sonore

Le noyau résout chaque effet au catalogue ; l'hôte 2D dessine et joue ce qu'il reçoit, sans rien décider. Épique #3770.

## 1. Le rendu, en donnée
- Un coup, une incantation, une zone : un rendu de `src/data/rendus.json` (schéma `src/data/schemas/defs/scene/rendus.ts`) porte
  la couleur, les phases `depart`, `impact`, `manque`, `parade`, `zone` (un visuel et un son chacune) et le trajet
  (`projectile`, `vitesseMs`, `cloche`). Réutiliser un rendu existant avant d'en créer un.
- Le lier par `rendu` à ce qui le joue : Groupe d'arme (`weaponGroups.json`), forme d'arme (racine d'`apparences.json`,
  qui prime sur le Groupe), objet du Groupe hétérogène `machine-de-guerre` (`trappings.json`), Domaine (`domains.json`), manœuvre (`maneuvers.json`), Type de Souffle
  (`breath-types.json`). La résolution vit dans `src/noyau/effetsDeLAppel.ts` ; ne jamais lire un libellé.
- Ce que le groupe ne voit pas ne se montre pas (#3950) : `effetsDeLAppel` passe chaque effet par la vision du groupe
  (`src/noyau/visionDuGroupe.ts`). Un coup, une incantation ou une zone dont l'auteur est hors de vue arrive avec `de`,
  `depart` et `trajet` à `null` : seule son arrivée ou sa nappe joue. Tout visuel et tout son neufs acceptent donc un
  effet sans auteur.
- Une lumière : son ton (`lightTones.json`) porte `visuel` (feu, flammèche, lueur) et `son` en boucle ; posée hors de vue, elle arrive sans l'un ni l'autre (`lumiereDeLaScene`).
- Un flottant : son texte est un message de `src/i18n/messages/fr/` (clés `fx.*`), sa teinte `TEINTE_DU_FLOTTANT` ;
  un son de la partie (pas, heurt, victoire, dés) : son id dans `SONS_DE_LA_PARTIE` (`effetsDeLAppel.ts`).
- Une zone qui dure (`battle.zones`) : la nappe de son rendu, son son en boucle `zoneBoucle` ; une zone de scène
  ne se voit qu'avec son `rendu`. Ses cases changent sous la même `cle` (`caseDeZoneEnVue`) : réconcilier par case ; une zone qui coupe la vue se
  montre entière dès que le groupe en voit le bord. Une entité qui dure (État, Psychologie,
  action durable) : sa marque (`champsDeMarque`, `grammaire/marque.ts` : `marqueCouleur`, `marqueVisuel` de marque ou de lumière, `marqueSon` en boucle), lue sur le combattant par
  `marquesDuCombattant`, nommée par l'hôte (`texteDeLaMarque`).
  Une météo : ses valeurs (nombre, vitesse, sens, taille, teinte, opacité, couches de brume) et son `son` en boucle
  (`ambiance.json › iso.weather`), que le noyau rend (`fxDuLieu`, `chuteDuCiel`, `src/noyau/monde/meteo.ts`).
- Une musique : une définition `music: true` du registre (`src/data/schemas/sons/defs/`) ; le noyau la choisit
  (`musiqueDeLaPartie`), la scène peut l'imposer (`music.combat`, `music.ambient`).
- Un JSON édité à la main se réécrit par `serializeDataset` (`src/data/schemas/serialize.ts`) : le test de round-trip
  l'exige à l'octet.

## 2. Le son
- Un son CC0 seulement (OpenGameArt, Kenney, Freesound filtré CC0), téléchargé hors du dépôt.
- `npm run godot:son -- <fichier> <nom>.ogg --source "<page (archive : fichier), auteur>" --licence CC0-1.0
  [--filtre <filtres ffmpeg>] [--debut <s>] [--duree <s>]` le convertit en Ogg Vorbis mono 44,1 kHz, le dépose sous
  `hotes/godot/projet/sons/` (ignoré par git) et l'inscrit à `provenance.json` ; elle refuse une autre licence ou un nom
  déjà épinglé. Plusieurs variantes d'un même son : `souffle-1.ogg`, `souffle-2.ogg`…
- Sa définition sous `src/data/schemas/sons/defs/<id>.ts` (`files` : ses variantes, `volume`, `canal` : `ambiance` pour une
  boucle d'ambiance, `interface` pour un son d'interface, absent pour un effet ; une `music` joue sur `musique`), puis
  `npm run gen`. L'hôte le joue sur son canal, au volume que le joueur y règle.
- Le verser à sa Release `modeles-3d-<c>`, `<c>` le premier caractère de son empreinte (#4823) : `npm run godot:transfert -- <nom> hotes/godot/projet/sons/<nom>.ogg ...` fabrique
  le commit `transfert/<nom>` et imprime son `git push` ; `.github/workflows/transfert.yml` vérifie les empreintes,
  verse sans écraser et supprime la branche.

## 3. Le visuel, s'il est neuf
Comparer côte à côte le nouveau geste et deux gestes existants sur les mêmes figurines, à taille de jeu.
Garder leur épaisseur d’encre, leurs ombres, la part de lumière et le temps de retour au repos.
Pour les huit Vents, la planche et la tresse de Haute Magie partagent `TEINTES_DES_VENTS`
dans `hotes/kit/visuelsDesDomaines.ts`. Contrôler les nuances sur les cartes du studio.

Le vocabulaire est fermé au schéma et à l'hôte, à étendre ensemble :
- hôte 2D : une entrée de `VISUELS` ou de `PROJECTILES` (`hotes/kit/effets.ts`, `visuelsDuSort.ts`, `visuelsDeLImpact.ts`), ou de `MARQUES` pour la marque d'un
  État (`hotes/kit/etats.ts`), peinte à l'encre, au pinceau et au lavis, jamais en pixel art ; la teinte d'un visuel ou
  d'un projectile à la planche du kit (`TEINTES`, `hotes/kit/planche.ts`), celle d'une marque à son État
  (`marqueCouleur`). L'écran de combat des pions (`hotes/pions/ecranDeCombat.ts`) ne peint que les phases et
  trajets reçus, et pose sur chaque pion les marques de `Pas.marques` ; il joue le son de chaque effet et de chaque
  phase, et celui de chaque marque en boucle, par le lecteur du kit (`hotes/kit/sons.ts`), que le site des pages sert
  sous `sons/` (`deposerLesSons`, `scripts/web/construire-le-site.mjs`) : un son neuf du registre y part seul ;
- schéma : `visuelDEffetSchema` et `projectileSchema` (`rendus.ts`), `visuelDeLumiereSchema`
  et `visuelDeMarqueSchema` (`grammaire/marque.ts`, qui reprend les visuels de lumière), puis le
  stock nommé de `src/data/schemas/grammaire/vocabulairesNommes.testkit.ts` ;

## 4. Le voir et le prouver
### Simuler et filmer deux bandes
Pour vérifier une mêlée ou un sort en situation, commencer par un combat direct dans les ruines.
Lister les références, choisir les recrues de chaque camp, puis garder la même graine pour le film.

```bash
npm run malepierre:bataille -- --liste
npm run malepierre:bataille -- clan-eshin:sorcier-eshin,rat-geant morts-vivants:necromancien,loup-funeste --graine 2 --essais 3
```

Chaque essai incrémente la graine et écrit un bilan sans navigateur. Les répétitions d’une recrue
dans la liste donnent le nombre d’exemplaires disponibles. Par défaut chacun garde son profil.
Avec `--rang 3`, les carrières commencent au troisième rang de leur plan, sans PX supplémentaires.
Pour ne changer qu’un combattant ou déroger au rang commun, préciser par exemple
`clan-eshin:sorcier-eshin@4,rat-geant`. Les créatures sans carrière gardent leur fiche.
Comparer les sorts connus et les objets au départ avec les sorts effectivement lancés.
Le banc filme les deux camps en vue spectateur. La campagne conserve la vision du groupe.
Quand les deux bandes restent au niveau le plus bas, le banc coupe les étages supérieurs.
Pour un combat sur plusieurs niveaux, il dégage les appuis et le chemin en conservant les cases empruntées.
Pour contrôler une disparition dans le brouillard, revoir la scène dans la campagne.

Changer de bandes pour éprouver les mêmes gestes sur d’autres silhouettes. Le deuxième camp accepte aussi les menaces de la carte, avec leur équipement de départ. Voici quatre prises
reproductibles avec `npm run malepierre:bataille --`, à compléter par `--film` et `--rapproche`.

| Geste à examiner | Groupe | Adversaires | Paramètres |
|---|---|---|---|
| Sceau brisé et chute sur le pont | `soeurs-de-sigmar:matriarche-des-soeurs-de-sigmar,nonne-de-sigmar` | `culte-des-possedes:sorcier-du-chaos,possede` | `--rang 1 --graine 2` |
| Fléchette et déplacement du squig | `bande-de-mordheim:arquebusier-de-rue,bretteur` | `peaux-vertes:chamane-orc-sauvage,squig` | `--rang 4 --graine 1` |
| Comète, roulade et tir | `mercenaires-de-marienburg:duelliste-des-canaux,arquebusier-a-gages` | `repurgateurs:pretre-guerrier-de-sigmar,chien-de-chasse` | `--rang 3 --graine 5` |
| Massue puis cornes parées | `bande-de-mordheim:bretteur,arquebusier-de-rue` | `gladiateurs-mutes:minotaure,gladiateur` | `--rang 2 --graine 2` |

Retenir la graine d’une rencontre où le geste recherché se produit. Remplacer `--essais 3` par
`--film dist/essai.webm` pour enregistrer ce combat sans son avec Chromium.
Ajouter `--rapproche` pour avancer de deux crans de zoom comme en jeu. Choisir un fichier neuf pour chaque prise.
Pour une comparaison en mouvement, ajouter `--cadence-fixe` à `--film`. Chromium avance son horloge
par pas de 40 ms et FFmpeg encode les images à 25 images/s. Le calcul peut prendre plus longtemps que
la projection. Le bilan JSON contient alors `chronologie`. Les entrées de `changements` donnent le numéro
d’image à partir de 1 et les pions dont la marche, le bond, la réaction ou la position au sol sont signalés
à cet instant. Chaque nouvelle entrée remplace la précédente. Le champ `images` inclut une seconde finale.
Un état de pion aide à retrouver un geste. Seule l’image montre où passent l’arme et les appuis.
Faire noter la vidéo avec `.agents/skills/animer-une-scene/juge-des-gestes.md`.
Comparer à graine et effectifs identiques, notamment le départ du trait, les occultations au contact
et le retour en garde. Un sort annoncé peut échouer. Lire le résultat à l’écran avant de juger l’impact.
Pour déplacer les figurines à la main, utiliser « Rencontres » dans l’Atelier des PNJ.
Passer par la campagne pour examiner les conditions propres à un quartier ou à une mission.

### Mesurer les combats hors écran de Malepierre

Pour une attente entre deux semaines, relire d’abord un relevé existant. La lecture se fait hors ligne.
Pour produire un relevé, la commande ouvre une partie isolée dans Chromium, en cadence automatique,
et joue au camp du clan Eshin. Elle garde les mesures brutes dans un nouveau fichier sous `dist/`.

```bash
npm run malepierre:profiler -- --semaines 1 --graine 7919 --sortie dist/profil-ia.json
npm run malepierre:profiler -- --lire dist/profil-ia.json
```

Le cas court couvre la prévision de fondation et la porte Sud. Avec `--semaines 3` et une nouvelle
destination, la même graine permet aussi de comparer Saint-Voller, la porte Ouest et l’Amphithéâtre
(#8184). Garder le même départ et exécuter les mesures successivement, machine au repos.
Comparer d’abord les bandes, le dernier round, les décisions, les reprises et les incantations.
Si le combat a changé, ne pas attribuer l’écart de durée à une optimisation seule.

- Distinguer le temps d’attente au camp, le travail anticipé et les calculs des fils parallèles.
  Deux batailles qui se chevauchent ne font pas attendre la somme de leurs durées.
- Le premier choix comprend la préparation de la décision. Les propositions de sorts peuvent évaluer
  des coups. Ces durées sont inclusives. Une évaluation de coup ne signifie pas une attaque jouée.
- Comparer les personnages par identifiant dans un même combat. Un lieu et des bandes qui changent
  ensemble ne suffisent pas à isoler l’effet de la carte. Pour la qualité du geste, revenir au film.

### Contrôler le rendu
- Vérifier le catalogue réel dans `src/data/rendus.test.ts` et la résolution de l’appel dans
  `src/noyau/effetsDeLAppel.test.ts`. Un sort peut changer de domaine selon son lanceur.
  Rejouer `renduDuSort` avec le combattant issu de la composition du jeu. Sans domaine explicite,
  contrôler aussi la famille avec `domaineAssocie` (par exemple le Chaos et le Dhar).
- Pour régler le geste, suivre `animer-une-scene`. Construire le studio avec
  `node hotes/pions/animation/construire.mjs`, puis ouvrir `npx vite dist/animation`.
  Dans « Domaines de magie », chercher le domaine ou son impact. Comparer les cartes en pause
  au même instant avec le curseur. Le trait d’essai quitte la main à 800 ms et arrive à 1 180 ms.
  Le choc suit le délai propre au dessin. Cette distance commune sert à comparer les gestes.
  En combat, contrôler le temps de vol réel sur le plateau à cases et sur le terrain libre.
  Les deux utilisent `hotes/pions/animationDuCoup.ts` et `hotes/pions/figurants.ts`.
- Pour un sort, suivre la convergence, la main à l’instant du lâcher (`mainEnScene`), la première
  image du vol puis le contact (`frappeMs`). Comparer un tir vertical et un tir de côté entre
  deux tailles différentes. Faire aussi échouer le sort et vérifier que la dissipation reste sur
  le lanceur. Pour une chaîne, repartir de la victime précédente quand le trait rebondit.
- Hôte 2D : la planche du kit (`node hotes/kit/construire.mjs`, puis `npx vite dist/kit` ;
  publiée sous https://myedo.github.io/game/kit/) rejoue chaque effet en boucle ; l'écran de combat d'une
  bataille de Malepierre le montre en jeu.

## 5. La méthode : planche, regard, correction
Méthode du skill pixelfx (github.com/patch-gg/pixelfx, MIT). Un effet écrit d'un trait est
médiocre ; un brouillon rendu, regardé et corrigé devient bon.
- Dire l'effet en une ligne : ce qu'il est, comment il bouge, sa teinte, sa durée. Direction ouverte : 3 à 5 brouillons
  vraiment différents, tous rendus, le meilleur gardé, les autres supprimés.
- Le rendre en planche d'images (8 instants du début à la fin ; un `Dessin` du kit se peint à tout instant par
  `derriere?.(ctx, ms)`, puis la figurine, puis `peindre(ctx, ms)`), sur un fond clair et sur un sol sombre, et la regarder
  (Read sur le PNG).
- Corriger le pire défaut, re-rendre ; trois tours au moins. Défauts et remèdes usuels :
  - illisible à sa taille : moins de teintes, une silhouette nette, un seul foyer, des formes plus grandes ;
  - mou, sans impact : entrée vive et sortie lente, une image de contact blanche d'une ou deux images, durée plus courte ;
  - raide, mécanique : chaque particule varie (taille, vitesse, retard, vie), un mouvement secondaire (étincelles,
    fumée, débris) ;
  - délavé : un contour d'encre, des valeurs plus sombres au bord, le blanc réservé au cœur le plus chaud ;
  - un effet qui disparaît d'un coup : il rétrécit, se dissout ou retombe avant sa fin.
- Un coup se joue par les corps : élan à rebours du coup, pose de frappe au contact exact (sa constante, jamais un temps
  estimé à l'œil), arrêt sur image au contact (jusqu'à 0,2 s, effets et figures ensemble), cible qui réagit à l'opposé
  de l'attaquant, retour.
