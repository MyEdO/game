# Lustrie — première expédition

La [mesure du lot R7](https://github.com/MyEdO/game/issues/6507) compare trois choix au premier départ. Les mêmes graines relancent chaque fois la compagnie complète avec la carte, les événements de la semaine, la création 5e et le voyage par étapes.

## Résultats sur les graines 1 à 16

Le pilote a joué 48 parties, sous la composition du jeu : la règle « Argent à gaspiller » reste désactivée (MyEdO/game#7129). Pour chacune des 16 graines, les trois compagnies avaient les mêmes carrières, les mêmes ressources et le même état au départ. Les trois parcours ont produit 45 issues, 3 immobilisations de voyage et aucune erreur du pilote.

| Parcours depuis la colonie | Site atteint | Résultat | Vivres moyens à l’arrivée sur site | Blessures restantes en fin de parcours |
| --- | ---: | --- | ---: | ---: |
| Pyramides des Lianes, Swamp Town et retour | 15/16 | 15 retours, 1 immobilisation à l’aller | 16,53 | 697/697 (100 %) |
| Bassins de Jade, Kroxigor | 15/16 | 6 victoires, 9 défaites, 1 immobilisation à l’aller | 12,53 | 203/697 (29 %) |
| Terres des Cendres, Vermine de choc | 15/16 | 15 victoires, 1 immobilisation à l’aller | 8,53 | 563/697 (81 %) |

Les vivres concernent toutes les arrivées sur site. Le rapport de Blessures divise les points restants à la fin par le maximum cumulé à l’entrée sur site, sur les seuls parcours terminés. Les immobilisations correspondent au premier récit de voyage marqué `stalled` par le noyau. La mesure s’arrête à cet instant, sans soin ni transfert de charge. Les trois immobilisations sont celles de la graine 12, à l’aller, un héros hors de combat dès le premier jour.

**Le repos de clôture de la première semaine se paie et nourrit la compagnie.** Sans la règle, chaque jour de ce repos, la compagnie paie le coût d’un jour du Statut de chaque héros (LDB 57 l.36) : de 56 à 104 sous par groupe sur la semaine. Les 17,81 rations moyennes de la fondation restent intactes au départ, et les 16 compagnies partent avec leurs 737 Blessures sur 737, quatre héros valides chacune.

**Le Kroxigor reste le combat le plus difficile de cet échantillon**, malgré une route plus courte. Il tombe sur les graines 3, 5, 6, 7, 9 et 11. La Vermine de choc tombe sur les 15 graines arrivées. Les 30 comptes rendus de ces combats signalent 24 morts définitives, dont 23 face au Kroxigor, et 202 points de Destin consommés, dont 178 face au Kroxigor. Ces comptes n’incluent pas les rencontres de route.

**Une première excavation ne rapporte pas de quoi financer le comptoir.** Les 15 groupes arrivés à Swamp Town ont visité la boutique et aucun n’a vendu de butin. Les 15 allers-retours achevés prennent en moyenne 2,80 jours, avec les quatre héros encore valides, et rentrent avec 1 à 11 rations.

La première semaine ne dépense que le repos payé : 13 compagnies fondées à 30 CO partent avec 7 096 à 7 144 sous ; celle de la graine 2, fondée à 30 CO, gagne 10 CO pendant la semaine et part avec 9 544 sous ; celle de la graine 6, fondée à 40 CO, part avec 9 536 sous ; celle de la graine 13, fondée à 10 CO, avec 2 336 sous. Sept colonies partent avec trois structures actives, quatre avec deux, quatre avec une et une avec zéro.

| Poste | Carrières des 16 groupes |
| --- | --- |
| Front | 10 soldats, 6 gardes |
| Tir | 10 chasseurs, 6 chasseurs de primes |
| Soins | 10 herboristes, 5 médecins, 1 nonne |
| Exploration | 8 voleurs, 5 ratiers, 3 éclaireurs |

Dix des onze carrières proposées apparaissent. Aucun tueur sur ces 16 tirages. Les petits effectifs, le choix du premier héros et l’absence de préparation limitent la portée des résultats. Pour vérifier le rendement d’une expédition préparée, il reste à comparer des achats et constructions de première semaine, puis plusieurs sorties de la même compagnie. Les chiffres ci-dessus ne mesurent pas la durée d’une campagne jusqu’à la victoire.

## Rejouer

Depuis la racine du dépôt, avec les dépendances installées, exécuter

```sh
node --import tsx projets/lustrie/equilibrage.ts 1 16
```

Le premier argument fixe la graine initiale, le second le nombre de graines consécutives. Chaque ligne JSON correspond à une partie indépendante. Une erreur de pilotage est signalée avec la graine, le site et un code de sortie non nul. Elle ne compte jamais comme une défaite. Le script ne lit ni n’écrit de sauvegarde. Il rétablit la cadence de combat en sortant.

## Protocole

- La compagnie commence avec quatre postes tirés par le relais du projet, 30 CO, 200 Enc. de bois et une cogue. Le pilote laisse passer la première semaine sans construction ni achat. La règle « Argent à gaspiller » reste désactivée : la clôture ne gaspille aucune bourse, et chaque jour de son repos la compagnie paie le coût d’un jour du Statut de chaque héros, qui le nourrit. Le premier trajet se fait à pied.
- Aux Pyramides des Lianes, le premier héros disponible tente une excavation. En cas de poursuite, le premier héros disponible tente de semer la patrouille. La compagnie rejoint Swamp Town, vend les ornements d’or et pierres de stèle trouvés au prix du premier acheteur, puis rentre à la colonie. La mesure s’arrête à l’ouverture de la semaine suivante.
- Aux Bassins de Jade et aux Terres des Cendres, la compagnie affronte immédiatement le maître facultatif du site en combat automatique. La mesure s’arrête à l’issue du combat. Elle ne couvre ni une fouille ultérieure ni le trajet de retour.
- Pour régler les fenêtres, le pilote choisit le bouton actif par défaut, à défaut le premier bouton disponible, puis la première valeur disponible d’un réglage. Il n’optimise ni le choix du héros ni les ressources.
- Les bourses et ventes sont en sous de cuivre (240 pour 1 CO). Les jours sont les minutes de jeu écoulées divisées par 1 440. Les rations comptent les objets de vivres individuels portés par les héros. Les provisions de la cogue restent à bord. Le champ `valides` exclut tous les héros hors de combat, dont les morts. Les Blessures restantes des morts comptent pour zéro.

Ces choix de mesure sont propres au script. Les tarifs du butin suivent Lustria 85, lignes 7 et 15 à 21. Les maîtres et les distances sont les adaptations du projet dans `src/noyau/maitre.ts` et `src/noyau/cote.ts`. Les carrières viennent de la sélection du relais dans `src/noyau/colons.ts`, issue de Lustria 82, lignes 39 à 114.
