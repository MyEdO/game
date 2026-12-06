---
name: ajouter-un-effet
description: Ajouter ou changer un effet de combat (coup, sort, zone, son), Godot ou hôte 2D : rendu en donnée, son CC0, visuel.
---
<!-- GENERATED: agents:sync; source=.claude/skills/ajouter-un-effet/SKILL.md -->

# Ajouter un effet visuel ou sonore

Le noyau résout chaque effet au catalogue ; Godot et l'hôte 2D dessinent et jouent ce qu'ils reçoivent, sans rien décider.
Contrat : `hotes/godot/pont/CONTRAT.md`, sections « Effets », « Musique » et « Lumière ». Épique #3770.

## 1. Le rendu, en donnée
- Un coup, une incantation, une zone : un rendu de `src/data/rendus.json` (schéma `src/data/schemas/defs/rendus.ts`) porte
  la couleur, les phases `depart`, `impact`, `manque`, `parade`, `zone` (un visuel et un son chacune) et le trajet
  (`projectile`, `vitesseMs`, `cloche`). Réutiliser un rendu existant avant d'en créer un.
- Le lier par `rendu` à ce qui le joue : Groupe d'arme (`weaponGroups.json`), forme d'arme (racine d'`apparences.json`,
  qui prime sur le Groupe), objet du Groupe hétérogène `machine-de-guerre` (`trappings.json`), Domaine (`domains.json`), manœuvre (`maneuvers.json`), Type de Souffle
  (`breath-types.json`). La résolution vit dans `src/noyau/effetsDeLAppel.ts` ; ne jamais lire un libellé.
- Ce que le groupe ne voit pas ne se montre pas (#3950) : `effetsDeLAppel` passe chaque effet par la vision du groupe
  (`src/noyau/visionDuGroupe.ts`). Un coup, une incantation ou une zone dont l'auteur est hors de vue arrive avec `de`,
  `depart` et `trajet` à `null` : seule son arrivée ou sa nappe joue. Tout visuel et tout son neufs acceptent donc un
  effet sans auteur (`Effets._partir`, recette `projet/recettes/vision-du-combat.gd`).
- Une lumière : son ton (`lightTones.json`) porte `visuel` (feu, flammèche, lueur) et `son` en boucle ; posée hors de vue, elle arrive sans l'un ni l'autre (`lumiereDeLaScene`).
- Un flottant : son texte est un message de `src/i18n/messages/fr.ts` (clés `fx.*`), sa teinte `TEINTE_DU_FLOTTANT` ;
  un son de la partie (pas, heurt, victoire, dés) : son id dans `SONS_DE_LA_PARTIE` (`effetsDeLAppel.ts`).
- Une zone qui dure (`battle.zones`) : la nappe de son rendu, son son en boucle `zoneBoucle` ; une zone de scène
  ne se voit qu'avec son `rendu`. Ses cases changent sous la même `cle` (`caseDeZoneEnVue`) : réconcilier par case ; une zone qui coupe la vue se
  montre entière dès que le groupe en voit le bord. Une entité qui dure (État, Psychologie,
  action durable) : sa marque (`champsDeMarque`, `grammaire/marque.ts` : `marqueCouleur`, `marqueVisuel` de marque
  (`effets/marques/`) ou de lumière (`effets/flammes/`), `marqueSon` en boucle), lue sur le combattant par
  `marquesDuCombattant`, nommée par l'hôte (`texteDeLaMarque`).
  Une météo : ses valeurs (nombre, vitesse, sens, taille, teinte, opacité, couches de brume) et son `son` en boucle
  (`ambiance.json › iso.weather`), que le noyau rend par regard (`meteoDuRegard`, `src/noyau/monde/meteo.ts`).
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
  `npm run gen`. Godot le joue sur le bus d'`AudioServer` nommé par son canal
  (`hotes/godot/projet/default_bus_layout.tres`, recette `mixage.gd`), au volume que le joueur y règle.
- Le verser à sa Release `modeles-3d-<c>`, `<c>` le premier caractère de son empreinte (#4823) : `npm run godot:transfert -- <nom> hotes/godot/projet/sons/<nom>.ogg ...` fabrique
  le commit `transfert/<nom>` et imprime son `git push` ; `.github/workflows/transfert.yml` vérifie les empreintes,
  verse sans écraser et supprime la branche.

## 3. Le visuel, s'il est neuf
Le vocabulaire est fermé de chaque côté, à étendre ensemble :
- hôte 2D : une entrée de `VISUELS` ou de `PROJECTILES` (`hotes/kit/effets.ts`), ou de `MARQUES` pour la marque d'un
  État (`hotes/kit/etats.ts`), peinte à l'encre, au pinceau et au lavis, jamais en pixel art ; la teinte d'un visuel ou
  d'un projectile à la planche du kit (`TEINTES`, `hotes/kit/planche.ts`), celle d'une marque à son État
  (`marqueCouleur`). L'écran de combat des pions (`hotes/pions/ecranDeCombat.ts`) ne peint que les phases et
  trajets reçus, et pose sur chaque pion les marques de `Pas.marques` ; il joue le son de chaque effet et de chaque
  phase, et celui de chaque marque en boucle, par le lecteur du kit (`hotes/kit/sons.ts`), que le site des pages sert
  sous `sons/` (`deposerLesSons`, `scripts/web/construire-le-site.mjs`) : un son neuf du registre y part seul ;
- schéma : `visuelDEffetSchema` et `projectileSchema` (`rendus.ts`), `visuelDeLumiereSchema`
  et `visuelDeMarqueSchema` (`grammaire/marque.ts`, qui reprend les visuels de lumière), puis le
  stock nommé de `src/data/schemas/grammaire/valeurs-de-champ.test.ts` ;
- Godot : une scène sous `hotes/godot/projet/effets/<famille>/<id>.tscn` (`visuels`, `projectiles`, `flammes`, `marques` ; le nom
  du fichier est l'id de la donnée), réglée dans l'éditeur par `npm run godot:ouvrir`. Un éclat : ses gerbes
  `CPUParticles3D` en enfants directs, son `OmniLight3D` `Eclair`, son `AnimationPlayer` dont l'animation `eclat`
  (jouée à la pose) pose l'émission à 0, éteint l'éclair et retire la scène au bout de sa vie. Une flamme ou une marque : ses gerbes
  enregistrées continues, sans autre enfant ; une marque place les siennes depuis `MiseEnPage.point_du_visuel_de_marque`
  (la tête au-dessus, les jambes en dessous). Une météo : sa structure dans `effets/meteo/averse.tscn` (repère, boîte, alignement, goutte et
  sa matière, locales à la scène) et `effets/meteo/nappe.tscn`, que `Meteo`
  (`hotes/godot/projet/scripts/meteo.gd`) instancie en n'y écrivant que la donnée (#4081). Un projectile : `Corps`, sa
  maille, et s'il luit sa traînée et sa lampe. Les gerbes prennent leur quad dans `effets/particule_lumineuse.tres` ou
  `particule_mate.tres`.

## 4. Le voir et le prouver
- L'atelier le montre sans liste propre : la vitrine (`vitrineDesEffets`) parcourt les catalogues, l'onglet Effets
  offre un bouton par effet (règle `.claude/rules/hote-godot.md`).
- `src/noyau/vitrineDesEffets.test.ts` pour la donnée ; une recette Godot (`hotes/godot/projet/recettes/effets.gd`,
  `foyers.gd`, `meteo.gd`, `atelier-du-vehicule.gd`) pour le rendu. La vitrine porte chaque météo du catalogue
  (`meteos`), que la section « Météo » de l'onglet Effets pose. `npm run godot:sonde` les joue toutes, et vérifie que chaque
  visuel, projectile et fichier de la vitrine est connu de Godot : sa scène existe (`Effets.chemin_de_l_effet`).
- Ce qui change l'image se prouve sous les deux rendus, Forward+ hors d'une page et compatibilité dans la page
  (#3951) : une recette `const RECETTE_RENDUE := true`, lue aux pixels, que `npm run godot:rendus` joue sous chacun.
- Hôte 2D : la planche du kit (`node hotes/kit/construire.mjs`, puis `npx vite dist/kit` et
  `recette.html` ; publiée sous https://myedo.github.io/game/kit/) rejoue chaque effet en boucle ; l'écran de combat d'une
  bataille de Malepierre le montre en jeu.

## 5. La méthode : planche, regard, correction
Méthode du skill pixelfx (github.com/patch-gg/pixelfx, MIT), pour les deux hôtes. Un effet écrit d'un trait est
médiocre ; un brouillon rendu, regardé et corrigé devient bon.
- Dire l'effet en une ligne : ce qu'il est, comment il bouge, sa teinte, sa durée. Direction ouverte : 3 à 5 brouillons
  vraiment différents, tous rendus, le meilleur gardé, les autres supprimés.
- Le rendre en planche d'images (8 instants du début à la fin ; un `Dessin` du kit se peint à tout instant par
  `peindre(ctx, ms)`, une scène Godot par sa recette rendue), sur un fond clair et sur un sol sombre, et la regarder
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

## Pièges connus
- Sous le rendu de compatibilité, une particule `CPUParticles3D` pas encore née se peint en noir : un éclat naît d'un
  coup (`explosiveness` 1), une gerbe continue naît d'avance (`preprocess`). Une gerbe lumineuse se fond par addition.
  Une zone qui dure pose l'éclat de son visuel en continu (`Effets.pose_continue`) : chaque gerbe émet sans fin, née
  d'avance, et tout autre enfant (éclair, `AnimationPlayer`) est retiré ; un éclat ne règle donc que des gerbes en
  enfants directs.
- La `taille` d'une gerbe est sa vraie mesure, en mètres (#3832) : une particule ne garde son échelle que par
  `billboard_keep_scale`, réglé dans les ressources partagées `effets/particule_*.tres`. Juger une taille au rendu
  réel, par une recette rendue (`npm run godot:rendus`) : la sonde headless ne peint rien.
- Un son en boucle (`Effets.son_en_boucle(son)`) libéré juste avant la sortie fuit : attendre
  `Foyer.SON_LIBERE_S` après avoir libéré son lecteur.
- Un nœud qui prend la couleur de l'effet est du groupe `teinte`, enregistré dans la scène : une gerbe garde son dégradé
  blanc à son opacité et reçoit la teinte par `color`, une lampe par `light_color`, une maille par une copie de sa
  matière en surcharge (`Effets.teinter`, qui ne modifie jamais une ressource de la scène).
- Rejouer l'animation `eclat` dans l'éditeur rejoue l'éclat ; son dernier geste (`queue_free` de la racine, à la fin
  exacte de l'animation) retire la scène en jeu.
- Plusieurs éclats d'un même visuel posés ensemble : `add_child(eclat, true)`, sinon Godot les renomme.
- Toute arithmétique, comparaison d'ordre ou mesure GDScript vit dans `mise_en_page.gd` (garde
  `src/hote/derive-du-noyau.hors-store.test.ts`).
- Une recette ne contrôle un projectile qu'après le temps de son vol (`trajet.dureeS`), jamais au nombre d'images.
