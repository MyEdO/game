# Lustrie — première expédition

La [mesure du lot R7](https://github.com/MyEdO/game/issues/6507) compare trois choix au premier départ. Les mêmes graines relancent chaque fois la compagnie complète avec la carte, les événements de la semaine, la création 5e et le voyage par étapes.

## Résultats sur les graines 1 à 16

Le pilote a joué 48 parties, sous la composition du jeu : la règle « Argent à gaspiller » reste désactivée (MyEdO/game#7129). Pour chacune des 16 graines, les trois compagnies avaient les mêmes carrières, les mêmes ressources et le même état au départ. La mesure joue en cadence automatique : le Conseil de paie ne s’ouvre pas et la paie régulière se verse d’office (`tickCampaignVesselWeek`, `src/noyau/shipCrew.ts`). Les trois parcours ont produit 48 issues, aucune immobilisation de voyage et aucune erreur du pilote.

| Parcours depuis la colonie | Site atteint | Résultat | Vivres moyens à l’arrivée sur site | Blessures restantes en fin de parcours |
| --- | ---: | --- | ---: | ---: |
| Pyramides des Lianes, Swamp Town et retour | 16/16 | 16 retours | 16,31 | 737/737 (100 %) |
| Bassins de Jade, Kroxigor | 16/16 | 6 victoires, 10 défaites | 12,31 | 282/737 (38 %) |
| Terres des Cendres, Vermine de choc | 16/16 | 16 victoires | 8,31 | 633/737 (86 %) |

Les vivres concernent toutes les arrivées sur site. Le rapport de Blessures divise les points restants à la fin par le maximum cumulé à l’entrée sur site, sur les seuls parcours terminés. Les immobilisations correspondent au premier récit de voyage marqué `stalled` par le noyau. La mesure s’arrête à cet instant, sans soin ni transfert de charge. Aucun parcours de cet échantillon n’est immobilisé.

**La première semaine paie le repos de clôture et la solde de la cogue, et nourrit la compagnie.** Sans la règle, chaque jour de ce repos, la compagnie paie le coût d’un jour du Statut de chaque héros (LDB 57 l.36) : de 56 à 104 sous par groupe sur la semaine. La solde des quatre inscrits, 2 304 sous (9 CO 12/–), s’y ajoute pour 14 compagnies ; celles des graines 5 et 6 ne dépensent que 56 et 64 sous. Les 17,81 rations moyennes de la fondation restent intactes au départ, et les 16 compagnies partent avec leurs 737 Blessures sur 737, quatre héros valides chacune.

**Le Kroxigor reste le combat le plus difficile de cet échantillon**, malgré une route plus courte. Il tombe sur les graines 1, 5, 6, 8, 11 et 12. La Vermine de choc tombe sur les 16 graines. Les 32 comptes rendus de ces combats signalent 14 morts définitives, toutes face au Kroxigor, et 192 points de Destin consommés, dont 175 face au Kroxigor. Ces comptes n’incluent pas les rencontres de route.

**Une première excavation ne rapporte pas de quoi financer le comptoir.** Les 16 groupes arrivés à Swamp Town ont visité la boutique et aucun n’a vendu de butin. Les 16 allers-retours achevés prennent en moyenne 2,88 jours, avec les quatre héros encore valides, et rentrent avec 1 à 11 rations.

La solde emporte le tiers d’une fondation à 30 CO : 12 compagnies fondées à 30 CO partent avec 4 792 à 4 840 sous ; celle de la graine 2, fondée à 30 CO, gagne 10 CO pendant la semaine et part avec 7 240 sous ; celle de la graine 5, fondée à 30 CO, avec 7 144 sous ; celle de la graine 6, fondée à 40 CO, avec 9 536 sous ; celle de la graine 13, fondée à 10 CO, avec 32 sous. Sept colonies partent avec trois structures actives, quatre avec deux, quatre avec une et une avec zéro.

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
