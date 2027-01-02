<!-- GENERATED: agents:sync; source=.claude/skills/animer-une-scene/juge-des-gestes.md -->
# Ce que le juge des gestes refuse

## Pour une bataille filmée

Confier le film à un juge indépendant avec les deux compositions, les rangs, la graine et le zoom.
Lire une première fois à vitesse normale. Reprendre ensuite les actions litigieuses image par image,
en gardant un plan large pour distinguer la mise en scène du mouvement propre de la figurine.

Noter sur 10 les modèles et leur cohérence, les gestes et appuis, les impacts, la magie et la
lisibilité de la caméra. Pour chaque famille, citer un instant et ce que voit le joueur. Écrire
« non observé » quand le film ne permet pas de trancher. Un sort connu peut ne jamais partir.
Conserver le défaut le plus gênant et son minutage, corriger, puis rejouer à paramètres constants.
Comparer le même geste avant et après en vérifiant que le reste de la mêlée reste lisible.
Retrouver l'action dans le journal, car une même graine ne garantit pas la même seconde du film.
Vérifier que le bilan, les rangs, les sorts et l'équipement n'ont pas changé entre les prises.
En cas d'escalade apparente, relever la couche des cases du chemin et la hauteur du sol.
Revoir aussi le retour du corps sur ses appuis et les figurines placées entre l'arme et sa cible.
Pour une revue légère, réutiliser les films et ne refaire que les prises touchées, une à la fois.
Distinguer la vue spectateur et la vue du groupe. Pour chaque prise, préciser la méthode de lecture
et les passages revus au ralenti. Si le premier examen se fait sur des planches, indiquer le pas
entre les images et réserver le jugement du rythme à une lecture continue.
Pour vérifier la reproductibilité, filmer deux exécutions indépendantes avec `--cadence-fixe`,
le même navigateur, le même zoom et les mêmes effectifs. Vérifier les horodatages du flux décodé
et comparer les débuts de chaque geste par pion dans `chronologie.changements`. Une classe peut
changer sur la même image qu’une autre. Relever les décalages en images et les gestes absents.
À 25 images/s, l’image n commence à (n − 1) × 40 ms dans le film. Examiner les deux prises
autour de chaque écart. Conserver la moins bonne si le défaut reste visible sur l’une des deux.
Un décodage intégral à vitesse réelle vérifie la cadence. Si le juge ne reçoit que des images,
lui donner des suites jointives à la cadence source et distinguer ce qu’il a vu du rythme ressenti en lecture native.
Quand une note minimale est demandée par critère, conserver chaque note. Une moyenne peut masquer
un défaut. Pour un geste absent, joindre une autre prise du même rang où il apparaît.
Pour produire les prises, suivre « Simuler et filmer deux bandes » dans `ajouter-un-effet`.

## D'abord les trois temps

Tout geste se note d'abord sur trois temps, et celui qui en manque un repart au travail, si beau que soit son dessin (fiche `user-doctrine-animations-jugees-avant-de-montrer`) :

1. **L'annonce** : le corps dit ce qu'il va faire avant de le faire (il s'accroupit avant de sauter, il arme avant de frapper), assez longtemps pour se voir.
2. **L'action** : rapide et nette, portée par le poids du corps, sur une courbe lisible.
3. **La réaction** : le choc se voit, le corps encaisse, l'arme finit sa course, puis il se remet en place.

Une marche, une course ou une garde n'ont ni annonce ni choc en boucle : elles se jugent à leurs appuis.

## Puis ce qui a déjà été refusé

Chaque critère vient d'un reproche de l’utilisateur sur une animation. Le juge n'a rien dessiné. Il regarde chaque geste image par image, puis en gros plan sur les mains, les pieds et l'objet. Un doute se dit, il ne compte pas comme un refus.

1. **Taille des objets.** À l'échelle du porteur, en vrais centimètres (un homme fait 1,75 m). « Ta torche est géante ». Mesurer : longueur de l'objet divisée par la hauteur du corps.
2. **Prise.** Le manche passe dans le poing, la main est du bon côté, l'arme prolonge le bras sans casser le poignet. « le marteau pris n importe comment », « Ça doit faire mal aux poignées », « ces espèces de mains horribles ».
3. **Deux mains.** Une arme à deux mains garde ses deux mains. La main libre fait quelque chose de sensé. « je ne sais pas ce qu il essaye de faire avec sa 2nd main ».
4. **Devant, derrière.** Rien ne passe à travers rien, d'une image à l'autre : objet, bras, jambe, vêtement, décor. « Le marteau passe de entre ses jambes à devant se jambes », « éléments qui passent devant derrière ».
5. **Membres.** Un bras ne s'allonge pas, un coude, un genou et une cheville plient dans le bon sens et pas trop. « bras qui s allonge », « ils se tordent », « Ça doit faire mal au talon ».
6. **Tête et corps ensemble.** Le visage ne tourne pas sans le corps, et personne ne se retourne comme une feuille de papier. « les visages qui se tournent alors que le reste non ».
7. **Pieds.** Ils portent le corps, ne glissent pas, ne flottent pas, ne sautillent pas. « Que le chef orque flotte », « glissent au lieu de se déplacer », « il sautille », « ses pieds font de drôle de mouvement ».
8. **Poids et intention.** Un coup part, frappe et revient sans s'interrompre. On comprend le geste sans son nom. Une charge est une charge, une esquive évite vraiment. « l esquive j en suis moyen convaincu », « est ce d ailleurs une posture de charge ? ».
9. **Port.** Une arme à l'épaule repose dessus. Personne ne la traîne ni ne la tient droite comme un piquet. « on dirait surtout qu il l enfonce dans son esseule », « presque droit comme un piquet ».
10. **Dessin constant.** Couleur, trait et proportions ne changent pas d'une image à l'autre, et tout a le même niveau de détail. « Au niveau de l'épaule y a des changement de couleur ».
11. **Danger et bon sens.** Une flamme ne touche ni barbe ni chapeau. Un objet posé reste posé, un objet tenu ne se téléporte pas.
12. **Raccord.** La boucle se referme sans saut, sauf quand le geste a une fin nette.

Rendu : une ligne par défaut, `geste | instant | critère | ce qu'on voit | ce qu'il faut`, du plus gênant au moins gênant, puis les doutes. Ne rien dire des gestes acceptés, sinon leur liste en une ligne, et une note sur 10 par famille.
