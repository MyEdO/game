---
name: animer-une-scene
description: Créer ou reprendre une cinématique, un dialogue animé ou un geste de figurine, avec le studio d'animation du kit.
---
<!-- GENERATED: agents:sync; source=.claude/skills/animer-une-scene/SKILL.md -->

# Animer une scène

Le studio lit les figurines du jeu et les joue. Il ne les redessine jamais : un modèle repris change toutes les scènes. #7981

## 1. Où vit quoi
- `hotes/kit/animation/`, sans rien d'un projet : `dessin.ts` (le SVG lu en pièces), `corps.ts` (os, jambes, robe, visage, mesurés sur le dessin), `pose.ts` (`Allure` : ce que fait un corps à un instant), `acteur.ts` (`peindreActeur`, `mainEnScene`, `surLArme`), `postures.ts` (`POSTURES`, `jouer`, `saisir`, `peindreLeSillage`), `assauts.ts` (`assaut`, `duel`, `RECEPTIONS`, `CHUTE`, `RAGE` : ce que jouent l'un et l'autre quand un coup part), `gestes.ts` (`porter`, `enMarche`), `objets.ts` (lanterne, torche, chaîne), `temps.ts` (`suivre`, `trajet`, `clignement`), `scene.ts` (`Scene`, `cadrer`, `jouerLaScene`), `lecteur.ts` (`monterLaScene` : la scène et ses commandes), `essais.ts` (`ESSAIS`).
- `hotes/pions/acteurs.ts` (`acteurDe(apparence)`, `acteurDeTroisQuarts(apparence, dessin)`), `hotes/pions/cinematiques/` (les scènes, un décor par fichier), `hotes/pions/figurants.ts` (les mêmes mouvements dans le combat du jeu, pour chaque pion qui a son trois quarts).
- Un geste qui manque naît dans `postures.ts` ou `gestes.ts`, avec son essai dans `ESSAIS` (page `animation/`), jamais dans la scène.

## 2. L'histoire d'abord
- Écris en une phrase ce que veut chacun, ce qui l'en empêche, et l'image qui le montre. Une scène qui ne dit pas ce que font ses gens est une comédie.
- Montre au lieu d'écrire. Une phrase ne répète pas l'image, ne nomme rien qu'on n'ait vu, et aucune ne suit la fin.
- Un objet qui compte se voit avant de servir. Un symbole qu'il faut expliquer se retire.
- Un seul plan, un seul lieu, une seule échelle, du début à la fin. L'histoire se comprend sans le son.
- Une scène de campagne ou de légende se vérifie au `Source/`, réf nue en tête de fichier ; ce qu'on ajoute y est dit d'adaptation.

## 3. Le jeu des corps
- **Un combat se joue avec `jouer`**, un temps par ligne : `[ms, x, posture, rythme, retouches]`. Un coup est une suite : `garde`, `elan` (240 à 400 ms), `fente` au rythme `sec` (150 à 330 ms), la même tenue 100 à 170 ms, `suite` au rythme `jete`, `garde`.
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
- D'une marche à une posture, le premier temps est `saisir(corps, allure de la marche)`. D'un côté à l'autre, `demiTour`.
- Un bras ne s'allonge pas : si la main n'atteint pas, avance l'épaule (`torse`) ou rapproche la figurine, et mesure l'écart entre la main posée (`brasPoses`) et sa cible à chaque instant tenu. Lanterne et arme basse se portent par `porter`.
- **À genoux**, le tibia du fond est couché et la pointe du pied touche le sol : un talon replié sur la semelle fait mal à voir. Regarde chaque pied à la loupe.
- Personne ne se fige : respiration, `clignement`, regard vers l'action, sursaut au choc. Aucun geste ne se répète en boucle à la vue de tous.
- Aucune arme, aucun éclat ne reste devant un visage, demi-tours compris : l'arme y passe couchée. Rien ne dépasse derrière une tête qui lui fasse des cornes.
- Rien ne traverse : l'ordre de peinture suit `y` ; un corps qui tombe ne tombe sur personne et ne cache pas la suite ; ce qui dépasse d'une porte passe devant le mur ; une lumière ne passe pas un mur.
- Une arme lourde se soulève : une seconde, deux mains (`aDeux`), la masse qui traîne au sol avant de monter.
- Un défaut du dessin (pièce qui manque, étoffe commune à deux membres, `data-visage` absent) se corrige à la figurine, pas dans le studio.

## 4. Le trois quarts
- La figurine du jeu n'est dessinée que de face ; la tourner la déforme. **Quiconque se bat, marche près de nous ou parle de profil reçoit un dessin de trois quarts** (`TroisQuarts`, dans `hotes/pions/troisQuarts.json`, lu par `troisQuarts.ts` ; le combat du jeu le joue aussitôt), tourné vers la droite, au repère du dessin de face : `dos`, `jambe-*` (`@JAMBE@`), `bassin` ou `robe`, `buste`, `epaules`, `tete`, et la place des deux épaules. Bras, arme, taille et palette viennent de la figurine et la suivent ; ses couleurs s'écrivent en variables (`var(--vet1)`).
- L'arme et son bras sont toujours du côté de qui regarde ; l'autre bras passe derrière le buste. L'ordre de peinture est celui de `deTroisQuarts` (`acteur.ts`), jamais réglé scène par scène.
- Sourcils de la couleur des cheveux : noirs, ils fâchent tous les visages.
- `aSaPlace` et `angleDegage` tiennent la main et la hampe hors du visage ; une `arme` retouchée à la main se relit sur la planche.

## 5. Un objet qui change de mains
- L'objet a **son propre chemin** (place et angle, `suivre`), les mains y vont : `mainAuPoint`, une part de 0 à 1, puis les doigts qui serrent. Modèle : `cinematiques/remiseDuMarteau.ts`.
- Deux mains sur le manche, jamais une paume sous la masse. Celui qui donne lâche après que l'autre a serré.
- Peins les corps, puis l'objet, puis par-dessus `peindreLaMain` : la main du fond, et tout le bras du côté de qui regarde.
- Les visages disent la scène : `regardVers` l'objet puis l'autre, sourcils (`colere` négatif pour s'attendrir), un temps d'arrêt avant de décider.
- Calme le fond (brume, plan serré) dès que deux mains comptent.

## 6. Les mots et le lecteur
- Un nom, une parole ou un âge se disent `sur` celui qu'ils nomment (`Mots.sur`, `auCadre`) ; un titre s'écrit en grand au bas de l'image. Un sous-titre discret au bord de l'écran ne se remarque pas.
- Le lecteur et les plaques sont des pièces d'un écran en scène (`hotes/kit/piecesDeScene.ts`), à ses teintes ; rien ne se redessine dans la page.

- **Ni bruit ni musique** (Clément, 2026-12-29, « pour le moment ») : le studio n'en joue pas. Une scène se comprend à l'image et à ses mots.

## 7. Regarder avant de montrer
- `node scripts/recette/planche-de-scene.mjs <scène.ts> 14.3,14.6,14.95 --colonnes 5 --taille 390x220 --sortie <png>` : une planche par geste, des instants serrés de 40 à 150 ms. Des images espacées d'une seconde cachent la raideur, les sauts et les mains fausses.
- À chaque coup, lis cinq choses : les pieds, le bassin, la main qui frappe, ce qu'elle touche, celui qui reçoit. Puis `--loupe x,y,part` sur chaque main qui tient, donne ou reçoit.
- La page construite se regarde sur ordinateur, téléphone et téléphone couché, jusqu'au bout.
- Fais juger le film fini par un sous-agent neuf, sur des planches, avec la question « qu'est-ce qui passe devant ou change de plan ? ».
- Dis ce que tu n'as pas vu en mouvement, au lieu de le dire réussi.
