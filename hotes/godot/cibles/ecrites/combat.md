# Cible de finition de la famille « combat » (#3935), 2026-11-13

Tirée de la référence de genre (`analyse.md` de ce dossier, 16 captures) et des étalons du jeu. Deux images
d'intention l'accompagnent (`audits/2026-11-13-kit/combat-tour-du-heros-maquette.png`,
`combat-jet-d-attaque-maquette.png`), qui ne valent qu'intention. Évaluation d'ingénierie révisable : la porte de
goût la tranche. Chaque choix dit **[RT]** (suit Rogue Trader), **[genre]** (suit le genre, Rogue Trader non
établi) ou **[dévie]**, avec sa contrainte.

## Parti pris

Le poste de commandement de Rogue Trader : le champ de bataille prend tout l'écran, l'interface tient en trois
ancrages (l'ordre au bord gauche, le meuble de l'actif en bas au centre, la fin du tour en bas à droite) **[RT]**.
Une seule déviation de fond : le dé se montre et arrête le coup, parce que chez nous il se décide **[dévie]**.

## Ce que le joueur voit pendant son tour

1. **Le champ prend tout l'écran.** Plus de colonne de journal ni de panneau posé dessus **[RT]**.
2. **L'ordre du tour est une colonne de portraits au bord gauche, l'actif en bas et agrandi** **[RT]**. Les héros
   sont encadrés de laiton, les adversaires de fer noirci sur fond de cire rouge. Chaque rang porte une barre de vie
   fine ; un médaillon de fer marque où commence le round suivant. Le nom est écrit à côté de chaque portrait
   **[dévie]**, le temps que les bustes de remplacement (#2972) deviennent des portraits distincts.
3. **Le round est un objet**, un cartouche de chêne en haut à gauche **[genre]** (Battle Brothers).
4. **Le meuble de l'actif**, en bas au centre, chêne ferré : son portrait au milieu, qui dépasse du meuble, son nom
   et son arme en main dessous **[RT]**. À gauche, ce qu'il lui reste : les Blessures en barre et en chiffres, le
   Mouvement en jetons (un losange par case), l'Action en sceau de cire (entier : disponible ; brisé : jouée),
   l'Avantage en chiffre **[dévie]** : pas de points d'action chez nous, mais une Action, un Mouvement en cases
   et un Avantage, donc un sceau, des jetons et un chiffre.
5. **Les actions**, à droite du portrait. Les offres de l'Action sont des plaques à pictogramme et à nom
   (« Attaque », « Course », « Défensive ») ; l'offre armée est la plaque de laiton plein. Les offres à candidats
   (sort, focalisation, compétence, objet à poser, jeu d'armes) sont des pastilles rondes qui ouvrent leur liste
   **[dévie]** : Rogue Trader range des dizaines de capacités en cases à icône seule ; nos captures montrent trois
   offres d'Action et cinq familles, assez peu pour garder le nom sur la plaque.
6. **La fin du tour est un gros bouton rond de laiton en bas à droite** **[RT]**. « Annuler le déplacement » et
   « Pause au prochain Round » sont deux petites pastilles à côté, de fer quand elles sont fermées.
7. **La cible survolée** : sa case se cerne de cire rouge, et une infobulle de parchemin s'ouvre à côté d'elle. Elle
   dit son nom, ses Blessures, puis ce que l'offre armée donnerait : la compétence et son seuil, la part de
   l'Avantage, les dégâts, ce que la cible oppose, et qu'un second clic confirme **[dévie]** : le genre pose un
   pourcentage sur la cible ; notre attaque est un Test opposé, son issue ne se résume pas à un pourcentage, et le
   jeu dit déjà ces lignes dans la fenêtre d'aujourd'hui (`attaque.png`). Aucune chance calculée en plus.
8. **Les marques au sol** : la zone atteignable en teinte claire cernée d'un liseré, le trajet en pointillé, la case
   d'arrivée cernée de crème **[genre]** (Wartales, Solasta, Banner Saga). Chaque pion a un socle cerclé de la
   couleur de son camp et une barre de vie fine ; plus de nom ni de chiffres écrits au-dessus de lui **[RT]**.
9. **Le journal fait trois lignes en bas à droite**, écrites sur la scène, sans cadre ; une pastille l'ouvre en
   entier sur un panneau de parchemin **[genre]** (Baldur's Gate 3, Battle Brothers ; non établi pour Rogue Trader).
10. **Le système est une pastille en haut à droite.** Les quatre boutons de texte quittent la scène **[RT]**.
11. **Les cartes des héros quittent l'écran de combat** : l'ordre du tour porte déjà chaque héros, sa vie et ses
    États ; sa fiche s'ouvre au clic sur son portrait ; la bourse sort du combat **[dévie]**, sans contrainte de
    WFRP : Rogue Trader garde les portraits du groupe en haut au centre. C'est un choix de place (780 px de haut), à
    trancher à la porte de goût ; la variante conforme est une rangée de petits portraits en haut au centre.

## Pendant le tour d'un adversaire

Le meuble garde sa place et montre l'adversaire : portrait de fer, nom, Blessures. Les plaques et la fin du tour
se ferment (fer, gris). Ce qu'il fait se lit sur le champ et dans les trois lignes du journal **[genre]** ; le
tour ennemi de Rogue Trader n'est pas établi. Quand il attaque un héros, le bandeau de jet s'ouvre.

## Pendant un jet

**Le bandeau de jet prend la place du meuble de l'actif, en bas, et rien d'autre** : le champ reste visible, les
deux pions du coup gardent leur case cernée **[dévie]**. Rogue Trader ne montre aucun dé et n'arrête pas le coup.
Chez nous le défenseur lance aussi, et le joueur décide avant le dé (la localisation, retenir ses coups) et après
(« Appliquer », « Relancer », « Chance : +1 DR », « Pacte », « Résilience ») : il faut voir les deux dés et
s'arrêter. Le bandeau a toujours la même place, quel que soit le jet. Tout ce qui arrête le combat s'y affiche,
jamais dans une fenêtre à part : un jet, comme l'annonce du début du round quand elle s'affiche (fiche
`user-doctrine-la-cible-prime-sur-l-ancien-ecran`).

- **Attaque et défense** : parchemin dans un cadre de chêne ferré, le titre sur un ruban de toile. Le camp du
  joueur à gauche, l'autre à droite, chacun avec son portrait, sa compétence, son seuil, ses deux dés à dix faces
  (dizaines et unités), le résultat en sceau de cire, le verdict et le DR. Au centre, le DR net en gothique et la
  phrase d'issue. En bas, les gestes : celui que l'Entrée joue en laiton plein, les autres en plaque sombre.
- **Avant le dé**, le centre porte les réglages : la localisation se choisit sur une silhouette (six zones, et « Au hasard »),
  « Retenir ses coups » est une bascule. Les dés sont posés, sans face.
- **Incantation** : le même bandeau avec un seul camp ; le centre porte le sort et sa cible.

## Au coup critique

Le bandeau reste en place et change de contenu : la silhouette avec la localisation touchée en cire rouge, les
Blessures perdues en sceau, le nom du Critique en gothique, le texte du livre en sérif, « Continuer » en laiton
plein **[dévie]**, même contrainte (localisations et Critiques sont à nous). Plus de fenêtre en bas à gauche.

## À la fin du combat

Le champ s'assombrit ; un cartouche de toile au centre dit « Victoire » ou « Défaite » en gothique, un seul
bouton dessous (« Reprendre ») **[genre]**. Le message n'est dit qu'une fois.

## Ce qui reprend le kit tel quel

Panneau de chêne ferré, panneau de parchemin, infobulle, ruban de titre, cadre de portrait de laiton, barre de vie,
bouton en pastille, sceau du dé, séparateur ; les trois polices et leurs rôles ; l'or pour ce qui se presse et rien
d'autre, la cire rouge pour le danger, l'ennemi et l'échec.

## Ce que le combat ajoute au kit, dans l'ordre

1. Cadre de portrait d'adversaire (fer noirci, fond de cire) et rang d'ordre du tour (trois tailles : actif, à
   venir, round suivant), médaillon de round.
2. Plaque d'action à quatre états (repos, survol, armée, fermée) avec pictogramme ; un pictogramme par offre.
3. Jetons du tour : sceau de l'Action (entier, brisé), jeton de Mouvement (plein, dépensé), case de l'Avantage.
4. Gros bouton rond de fin de tour (ouvert, fermé).
5. Bandeau de jet : dé à dix faces (posé, tombé), sceau de résultat (réussite, échec), étiquette de modificateur.
6. Silhouette des localisations (six zones, trois états : libre, choisie, touchée).
7. Marques du champ : socle de pion par camp, cerne de case (arrivée, cible), liseré de zone, trajet.
8. Cartouche de fin de combat.

## Hors de cette cible

Le rendu du champ (sol, murs, lumière, modèles), que la maquette ne fait que suggérer. Les portraits peints
(#2972). Le mouvement (chute des dés, entrée du bandeau), qui se juge sur un enregistrement. L'ordre à vingt-six
combattants (`incantation.png`), dont la coupe est à poser avec sa planche. La bataille de masse.
