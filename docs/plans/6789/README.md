# Placement et édition 2D · #6787 et #6789

Ticket: #6789, #6787

Décision visuelle en attente de Clément. Les captures viennent de Chromium, avec des données de démonstration. Les maquettes de référence et le registre de validation restent inchangés.

## Rencontre dans l’Atelier

À 1280 × 720, la surface du plateau passait à 0 × 0. Le gabarit d’édition cadre désormais la scène derrière les panneaux. Le clic de contrôle en (608, 355) pose Greta sur la case (0, 3). Le cadre de droite permet de changer de camp et de retirer le pion. Pour changer de plateau, il faut d’abord retirer les participants. Sur téléphone, les commandes défilent sous le plan.

| Avant placement | Après placement |
| --- | --- |
| ![Ancien écran sans plateau utilisable](avant-1280.png) | ![Placement d’un PNJ dans une rencontre](apres-1280.jpg) |

[Voir le placement à 390 × 820](apres-390.jpg)

## Éditeur complet

Le gabarit présente les outils de fabrication dans une session distincte. La sonde monte le module web sur une scène vide de 6 × 12 cases puis ouvre le terrain et la carte du monde. Les contenus diffèrent de ceux des maquettes. La comparaison porte sur la disposition et les commandes.

| Référence validée | Proposition web à 1280 × 720 |
| --- | --- |
| ![Scène](../../../hotes/godot/cibles/propositions/outils/editeur-scene.jpg) | ![Scène en plein écran](edition-scene.jpg) |
| ![Terrain](../../../hotes/godot/cibles/propositions/outils/editeur-outil-terrain.jpg) | ![Choix du terrain](edition-tile.jpg) |
| ![Carte du monde](../../../hotes/godot/cibles/propositions/outils/editeur-carte-du-monde.jpg) | ![Carte dans le gabarit commun](edition-carte.jpg) |

Clément peut valider séparément le plateau plein écran sans cadre central et la disposition de la carte avec les commandes de zoom. Le ruban « Scène » reste commun aux documents. Les volets latéraux défilent quand les commandes dépassent leur hauteur.
