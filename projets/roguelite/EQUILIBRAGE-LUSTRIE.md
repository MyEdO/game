# Lustrie — première expédition

La [mesure du lot R7](https://github.com/MyEdO/game/issues/6507) compare trois choix au premier départ. Les mêmes graines relancent chaque fois la compagnie complète avec la carte, les événements de la semaine, la création 5e et le voyage par étapes.

## Résultats sur les graines 1 à 16

Le pilote a joué 48 parties. Pour chacune des 16 graines, les trois compagnies avaient les mêmes carrières, les mêmes ressources et le même état au départ. Les trois parcours ont produit 45 issues et trois immobilisations de voyage. Aucune erreur du pilote.

| Parcours depuis la colonie | Site atteint | Résultat | Vivres moyens à l’arrivée sur site | Blessures restantes en fin de parcours |
| --- | ---: | --- | ---: | ---: |
| Pyramides des Lianes, Swamp Town et retour | 16/16 | 14 retours, 2 immobilisations au retour | 16,56 | 626/634 (99 %) |
| Bassins de Jade, Kroxigor | 16/16 | 1 victoire, 15 défaites | 12,88 | 283/683 (41 %) |
| Terres des Cendres, Vermine de choc | 15/16 | 7 victoires, 8 défaites, 1 immobilisation à l’aller | 9,20 | 409/606 (67 %) |

Les vivres concernent toutes les arrivées sur site. Le rapport de Blessures divise les points restants à la fin par le maximum cumulé à l’entrée sur site, sur les seuls parcours terminés. Les immobilisations correspondent au premier récit de voyage marqué `stalled` par le noyau. La mesure s’arrête à cet instant, sans soin ni transfert de charge. Ce sont les graines 4 et 13 au retour de Swamp Town et 10 à l’aller vers les Terres des Cendres.

**Le Kroxigor est le combat le plus difficile de cet échantillon**, malgré une route plus courte. Seule la graine 7 le bat. La Vermine de choc tombe sur les graines 2, 4, 6, 7, 8, 9 et 13. Les 31 comptes rendus de ces combats signalent zéro mort définitive et un point de Destin consommé, face au Kroxigor. Ces comptes n’incluent pas les rencontres de route.

**Une première excavation rapporte rarement de quoi financer le comptoir.** Les 16 groupes ont visité la boutique. Seul le groupe 15 a vendu du butin, pour 5 CO, soit 75 sous par tentative en moyenne et une médiane nulle. Le script mesure le crédit de la vente séparément des autres gains. Les 14 allers-retours achevés prennent en moyenne 2,71 jours, avec 8,71 rations au retour et les quatre héros encore valides.

La première semaine sans dépense laisse 15 sous dans 10 groupes et 26 sous dans les six autres. Le gaspillage rend donc les 30 CO de départ utiles surtout pendant cette semaine. Sept colonies partent avec trois structures actives, quatre avec deux, quatre avec une et une avec zéro. La compagnie emporte en moyenne 17,81 rations.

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
node --import tsx projets/roguelite/equilibrage-lustrie.ts 1 16
```

Le premier argument fixe la graine initiale, le second le nombre de graines consécutives. Chaque ligne JSON correspond à une partie indépendante. Une erreur de pilotage est signalée avec la graine, le site et un code de sortie non nul. Elle ne compte jamais comme une défaite. Le script ne lit ni n’écrit de sauvegarde. Il rétablit la cadence de combat en sortant.

## Protocole

- La compagnie commence avec quatre postes tirés par le relais du projet, 30 CO, 200 Enc. de bois et une cogue. Le pilote laisse passer la première semaine sans construction ni achat. Le gaspillage de fin d’interlude s’applique. Le premier trajet se fait à pied.
- Aux Pyramides des Lianes, le premier héros disponible tente une excavation. En cas de poursuite, le premier héros disponible tente de semer la patrouille. La compagnie rejoint Swamp Town, vend les ornements d’or et pierres de stèle trouvés au prix du premier acheteur, puis rentre à la colonie. La mesure s’arrête à l’ouverture de la semaine suivante.
- Aux Bassins de Jade et aux Terres des Cendres, la compagnie affronte immédiatement le maître facultatif du site en combat automatique. La mesure s’arrête à l’issue du combat. Elle ne couvre ni une fouille ultérieure ni le trajet de retour.
- Pour régler les fenêtres, le pilote choisit le bouton actif par défaut, à défaut le premier bouton disponible, puis la première valeur disponible d’un réglage. Il n’optimise ni le choix du héros ni les ressources.
- Les bourses et ventes sont en sous de cuivre (240 pour 1 CO). Les jours sont les minutes de jeu écoulées divisées par 1 440. Les rations comptent les objets de vivres individuels portés par les héros. Les provisions de la cogue restent à bord. Le champ `valides` exclut tous les héros hors de combat, dont les morts. Les Blessures restantes des morts comptent pour zéro.

Ces choix de mesure sont propres au script. Les tarifs du butin suivent Lustria 85, lignes 7 et 15 à 21. Les maîtres et les distances sont les adaptations du projet dans `src/noyau/maitre.ts` et `src/noyau/cote.ts`. Les carrières viennent de la sélection du relais dans `src/noyau/colons.ts`, issue de Lustria 82, lignes 39 à 114.
