---
name: animer-une-scene
description: Créer ou reprendre une cinématique, un dialogue animé ou un geste de figurine, avec le studio d'animation du kit.
---
<!-- GENERATED: agents:sync; source=.claude/skills/animer-une-scene/SKILL.md -->

# Animer une scène

Le studio lit les figurines du jeu et les joue. Il ne les redessine jamais : un modèle repris change toutes les scènes. #7981

## 1. Où vit quoi
- `hotes/kit/animation/`, sans rien d'un projet : `dessin.ts` (le SVG lu en pièces), `corps.ts` (os, jambes, robe, visage, mesurés sur le dessin), `tourner.ts` (la face tournée de trois quarts), `pose.ts` (`Allure` : ce que fait un corps à un instant), `acteur.ts` (`peindreActeur`, `mainEnScene`, `surLArme`), `postures.ts` (`POSTURES`, `jouer`, `saisir`, `peindreLeSillage`), `assauts.ts` (`assaut`, `duel`, `RECEPTIONS`, `CHUTE`, `RAGE` : ce que jouent l'un et l'autre quand un coup part), `tirs.ts` (`tir`, `enMainAuTir`, `viser` : arc, arme qui s'épaule, arme de poing, lancer, sort, souffle), `gestes.ts` (`porter`, `enMarche`), `objets.ts` (lanterne, torche, chaîne), `temps.ts` (`suivre`, `trajet`, `clignement`), `scene.ts` (`Scene`, `cadrer`, `jouerLaScene`), `lecteur.ts` (`monterLaScene` : la scène et ses commandes), `essais.ts` (`ESSAIS`).
- `hotes/kit/animation/enScene.ts` : un corps qui marche (`auPas`), qui joue (`enJeu`), qui met la main sur un objet de la scène (`mainsSur`).
- `hotes/pions/acteurs.ts` (`acteurDe(apparence)`), `hotes/pions/cinematiques/` (les scènes, un décor par fichier), `hotes/pions/figurants.ts` et `hotes/pions/figurant.ts` (les mêmes mouvements dans le combat du jeu, pour les bipèdes articulés et les bêtes à mâchoire).
- Un geste qui manque naît dans `postures.ts` ou `gestes.ts`, avec son essai dans `ESSAIS` (page `animation/`), jamais dans la scène.
- **Un film hors du jeu** (les arrivées de Malepierre) se refait depuis le dépôt privé `MyEdO/ubersreik-prototype`, dossier `cinematiques/`, dont le `LISEZ-MOI.md` donne les commandes : il lit les figurines et le studio de ce dépôt.
- **Un geste se règle avant d'entrer dans une scène**, seul, en grand, en boucle : `cinematiques/bancDesGestes.ts`, joué par le chasseur, dont la face du jeu est tournée par le calcul (`figureTournee`). Tout corps qui a les mêmes pièces joue les mêmes gestes.

## 2. L'histoire d'abord
- Écris en une phrase ce que veut chacun, ce qui l'en empêche, et l'image qui le montre. Une scène qui ne dit pas ce que font ses gens est une comédie.
- Montre au lieu d'écrire. Une phrase ne répète pas l'image, ne nomme rien qu'on n'ait vu, et aucune ne suit la fin.
- Un objet qui compte se voit avant de servir. Un symbole qu'il faut expliquer se retire.
- Un seul plan, un seul lieu, une seule échelle, du début à la fin. L'histoire se comprend sans le son.
- Seul un film qui joue au film (un vlog, un reportage) coupe et change de lieu : une liste de plans, chacun sa durée, ses mots et son `peindre`, et la même place pour qui nous parle. Modèle : `cinematiques/guideDeLustrie.ts`. Ce qu'une fin révèle se peint, discret, dans chaque plan d'avant.
- Une scène de campagne ou de légende se vérifie au `Source/`, réf nue en tête de fichier ; ce qu'on ajoute y est dit d'adaptation.

## 3. Le jeu des corps
- Pour revoir les gestes en mêlée, suivre « Simuler et filmer deux bandes » dans `ajouter-un-effet`. La commande `npm run malepierre:bataille -- --liste` donne les recrues disponibles pour un combat direct.
- **Une bête** ouvre la gueule à l’élan et referme les mâchoires au choc. Suivre la hiérarchie des pivots du cou, de la tête et de la mâchoire, y compris les têtes multiples. Vérifier les appuis, la queue et les ailes avec `anglesDeLaBete` et `peindreLaBete`. Contrôler le cadrage sur le plus grand corps et le plus petit.
- Dans « Figurines », éprouver **Frappe**, **Encaisse un coup** et **Tombe** sur un quadrupède et sur une bête à deux pattes. Regarder les griffes à la réception et les membres encore en l’air à la fin de la chute. En **Charge**, regarder les deux extrémités d’une hampe à deux mains.
- Dans « Domaines de magie », arrêter le trait d’essai avec le curseur. La main et le projectile doivent se rejoindre au lâcher, même avec un bâton dans l’autre main. Toucher **Lecture** pour vérifier le retour en garde.
- En bataille, caler le geste sur le `choc` fourni à `frapper`. Une charge raccourcit l’élan. Pour un tir ou un sort, suivre aussi `ajouter-un-effet`.
- **Un combat entre humanoïdes se joue avec `jouer`**, un temps par ligne : `[ms, x, posture, rythme, retouches]`. Un coup est une suite : `garde`, `elan` (240 à 400 ms), `fente` au rythme `sec` (150 à 330 ms), la même tenue 100 à 170 ms, `suite` au rythme `jete`, `garde`.
- **Un grand coup s'annonce** : `elanHaut`, tenu 250 à 350 ms, puis `abat` au rythme `sec`, et l'arme reste au sol 300 à 400 ms. C'est là que l'autre agit ; sans ce temps, une esquive paraît gratuite.
- **Une esquive part après l'annonce et finit avant l'impact**, hors de la place frappée, et le coup touche cette place. La roulade : `boule`, puis `boule` avec `{ tour: 0.5 }`, puis `{ tour: 1 }`, en 400 à 450 ms ; elle avance d'environ trois hauteurs de hanche.
- Entre deux coups, celui qui a l'avantage recule d'un pas et le montre (cri, arme ramenée derrière) : son arme ne pend pas devant le visage de l'autre.
- **On voit qui est visé** : celui qui frappe baisse la tête et les yeux vers sa cible, et personne d'autre ne tombe près du point d'impact.
- **Une grande arme se tient à deux mains** (`aDeux`), et la main du fond glisse sur la hampe : vers le fer à l'élan, vers l'autre main à l'impact (`ecart`). Au repos ou en marche, l'arme va sur l'épaule (geste `epaule`, posture `A_L_EPAULE`) : la main au bout du manche (`plusBas`), le manche posé, le fer derrière. Elle se plante au sol avant qu'une main la quitte.
- **Il court ou marche selon sa vitesse** (`course`) : de 0,16 à 0,2 unité par milliseconde il court, le talon jamais replié dans la cuisse. `enMarche` y met tout le corps : buste penché, tête droite, épaules qui tournent, rebond lourd des larges. Un orc fait peu de pas, et de grands.
- **Une charge** se court penché (`penche` 0,4 à 0,5), l'arme en arrière (geste `charge`). Un ralenti (`ralentir`) la laisse lire si le héros y traverse la foule. Deux masses séparées se voient d'abord, plan large ; elles courent l'une vers l'autre, et les chocs tombent en moins d'une seconde, de l'avant vers l'arrière. Chacun a son vis-à-vis, sa rangée (`y`) et son issue ; celui qu'on suit court devant, dans la rangée libre la plus proche. Une foule se fait de quelques dessins, repris sous d'autres ids et d'autres teintes.
- **Un corps posé** : ce qui est au sol devant ses pieds se peint avant lui si `y` est plus petit ; un objet visible sous ses semelles le fait flotter.
- Un coup interrompu reste levé : il ne se baisse pas pour se relever. Chaque combattant du fond a un adversaire et se bat jusqu'à la fin du duel (`duel`).
- **Celui qui reçoit répond dans les 100 ms** : `pare`, `recule` ou `plie`, au rythme `jete`. Celui qui tombe passe par `cede` avant `surLeDos`, avec un rebond.
- Place les combattants pour que l'arme touche : lis la pointe avec `surLArme` et fais naître l'étincelle là, jamais à une coordonnée écrite.
- D'une marche à une posture, le premier temps est `saisir(corps, allure de la marche)`. D'un côté à l'autre, `demiTour` ; `versLaGauche` donne alors le côté du départ et ne change pas.
- Un bras ne s'allonge pas : si la main n'atteint pas, avance l'épaule (`torse`) ou rapproche la figurine, et mesure l'écart entre la main posée (`brasPoses`) et sa cible à chaque instant tenu. Lanterne et arme basse se portent par `porter`.
- **À genoux**, le tibia du fond est couché et la pointe du pied touche le sol : un talon replié sur la semelle fait mal à voir. Regarde chaque pied à la loupe.
- Qui est à genoux ne se retourne pas : un demi-tour le montre debout, de face. Il se lève d'abord, ou reste du côté où il est tombé.
- **Un poing se ferme tout seul** sur ce que tient la main (`tient`, avec son `angle`) : ses doigts suivent la hampe, son poignet l'avant-bras (`peindreLePoing`). Une main ouverte à plat sur un manche est toujours une faute.
- **Aucun arrêt franc ni saut entre deux poses** : la tête et le regard partent avant le corps, l'étoffe arrive après ; qui recule ou avance d'un pas en garde rassemble d'abord ses pieds ; le coude de la corde reste au niveau de la flèche ; un corps roulé garde sa ceinture et ses bottes.
- Personne ne se fige : respiration, `clignement`, regard vers l'action, sursaut au choc. Aucun geste ne se répète en boucle à la vue de tous.
- Aucune arme, aucun éclat ne reste devant un visage, demi-tours compris : l'arme y passe couchée. Rien ne dépasse derrière une tête qui lui fasse des cornes.
- Rien ne traverse : l'ordre de peinture suit `y` ; un corps qui tombe ne tombe sur personne et ne cache pas la suite ; ce qui dépasse d'une porte passe devant le mur ; une lumière ne passe pas un mur.
- **Un tir se règle sur l'instant où cela part** (`tir`, 800 ms avant) : la flèche prise, posée, tirée jusqu'à la joue, et le trait ne vole qu'alors. L'arc est dans la main du fond, la corde dans l'autre ; `viser` lève le tout vers la cible.
- Une arme lourde se soulève : une seconde, deux mains (`aDeux`), la masse qui traîne au sol avant de monter.
- Un groupe se reconnaît d'un plan à l'autre à une seule pièce partagée (`coiffe`), posée à la mesure de chaque tête : elle ne cache pas les yeux. Qui se voit de dos porte des cheveux ; une coiffure qui n'en a pas derrière laisse une tête nue.
- Un défaut du dessin (pièce qui manque, étoffe commune à deux membres, `data-visage` absent) se corrige à la figurine, pas dans le studio.

## 4. Le trois quarts
- La figurine du jeu n'est dessinée que de face, et **`figureTournee` (`hotes/pions/tourner.ts`) la tourne par le calcul** : jamais une seconde version à la main, qui ne serait plus la même personne. Une retouche se fait donc de face, le trois quarts la suit.
- `tourner` (`hotes/kit/animation/tourner.ts`) la prépare à jouer, au premier `Corps.deCote` : jambe d'aplomb jouée deux fois, bras, armes et carquois de la face, épaulières et pans de manteau à part. Il faut deux bras et deux jambes ; un spectre ou une bête gardent leur face. Il lit les pièces par leur nom (`data-piece`, `data-visage`) ; ce qu'un vêtement laisse flotter de part et d'autre des jambes se dessine sous `data-etoffe="pan"`.
- L'arme et son bras sont toujours du côté de qui regarde ; l'autre bras passe derrière le buste. L'ordre de peinture est celui de `deTroisQuarts` (`acteur.ts`), jamais réglé scène par scène.
- Sourcils de la couleur des cheveux : noirs, ils fâchent tous les visages.
- `aSaPlace` et `angleDegage` tiennent la main et la hampe hors du visage ; une `arme` retouchée à la main se relit sur la planche.

## 5. Un objet qui change de mains
- L'objet a **son propre chemin** (place et angle, `suivre`), les mains y vont : `mainAuPoint`, une part de 0 à 1, puis les doigts qui serrent. Modèle : `cinematiques/remiseDuMarteau.ts`.
- D'une main à l'autre sans que l'objet bouge : la seconde main se ferme plus haut sur le manche, l'autre lâche, puis l'objet suit (`plusBas` négatif, qui revient à 0).
- Deux mains sur le manche, jamais une paume sous la masse. Celui qui donne lâche après que l'autre a serré.
- Peins les corps, puis l'objet, puis par-dessus `peindreLaMain` : la main du fond, et tout le bras du côté de qui regarde.
- Les visages disent la scène : `regardVers` l'objet puis l'autre, sourcils (`colere` négatif pour s'attendrir), un temps d'arrêt avant de décider.
- **Un feu est une seule silhouette** qui ondule, pas des flammes posées côte à côte.
- Un objet se dessine en vrais centimètres (`bancDesGestes.test.ts`) : une torche en fait soixante, pas cent dix.
- Calme le fond (brume, plan serré) dès que deux mains comptent.

## 6. Les mots et le lecteur
- Un nom, une parole ou un âge se disent `sur` celui qu'ils nomment (`Mots.sur`, `auCadre`) ; un titre s'écrit en grand au bas de l'image. Un sous-titre discret au bord de l'écran ne se remarque pas.
- Le lecteur et les plaques sont des pièces d'un écran en scène (`hotes/kit/piecesDeScene.ts`), à ses teintes ; rien ne se redessine dans la page.

- **Ni bruit ni musique** (même fiche que §7) : le studio n'en joue pas. Une scène se comprend à l'image et à ses mots.

## 7. Regarder avant de montrer
- Essayer la figurine dans le studio (`node hotes/pions/animation/construire.mjs`, puis `npx vite dist/animation`). Pour couvrir un jeu, partir également de ses engagements avec `apercuDeLEngagement` et `apparenceDuCombattant`. La galerie regroupe les créatures par espèce et ne porte pas toutes les variantes équipées. Vérifier pour chacune que `corpsAJouer` la prend et que la peinture change entre l’élan, le choc et la reprise.
- `node scripts/recette/planche-de-scene.mjs <scène.ts> 14.3,14.6,14.95 --colonnes 5 --taille 390x220 --sortie <png>` : une planche par geste, des instants serrés de 40 à 150 ms. Des images espacées d'une seconde cachent la raideur, les sauts et les mains fausses.
- À chaque coup, lis cinq choses : les pieds, le bassin, la main qui frappe, ce qu'elle touche, celui qui reçoit. Puis `--loupe x,y,part` sur chaque main qui tient, donne ou reçoit.
- La page construite se regarde sur ordinateur, téléphone et téléphone couché, jusqu'au bout.
- **Rien ne se montre à l’utilisateur sans un juge neuf** (fiche `user-doctrine-animations-jugees-avant-de-montrer`). Il regarde chaque geste image par image puis à la loupe, avec `juge-des-gestes.md`, et ce qu'il refuse se corrige avant l'envoi. Un reproche neuf y entre.
- Dis ce que tu n'as pas vu en mouvement, au lieu de le dire réussi.
