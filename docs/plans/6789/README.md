# Placement et édition 2D · #6787 et #6789

Ticket: #6789, #6787

Décision visuelle en attente de Clément. Les captures viennent de Chromium. L’éditeur utilise le projet publié La Diligence et le placement une rencontre de démonstration. Les maquettes de référence et le registre de validation restent inchangés.

## Éditeur de campagne

La sonde temporaire monte le module web sur la campagne La Diligence. Chaque paire montre la référence et le rendu interactif à la même taille de 1707 × 780. [La première proposition](https://github.com/MyEdO/game/tree/b39f84b892169f3bf38fff843e9f62d612667367/docs/plans/6789) montrait une arène isométrique vide.

| Maquette validée | Éditeur web |
| --- | --- |
| ![Porte de référence](../../../hotes/godot/cibles/propositions/outils/editeur-scene.jpg) | ![Porte sélectionnée dans la couche 0](edition-scene.jpg) |
| ![Terrain de référence](../../../hotes/godot/cibles/propositions/outils/editeur-outil-terrain.jpg) | ![Pinceau de trois cases sur le plan](edition-tile.jpg) |
| ![Personnage de référence](../../../hotes/godot/cibles/propositions/outils/editeur-supprimer.jpg) | ![Personnage sélectionné dans la cour](edition-personnage.jpg) |
| ![Carte de référence](../../../hotes/godot/cibles/propositions/outils/editeur-carte-du-monde.jpg) | ![Auberge sélectionnée sur la carte](edition-carte.jpg) |

Le parcours sélectionne une porte, choisit les pavés, peint avec un pinceau de 3 × 3 cases, annule, sélectionne le palefrenier puis ouvre la carte et clique sur l’auberge.

### Écarts à examiner

- Le plan quadrillé représente les 48 × 50 cases et les 188 entités de la scène publiée. La maquette utilise une esquisse de 32 × 38 cases et 22 entités. Le plan s’ouvre sur la sélection quand elle existe et se cadre en entier sinon.
- La carte porte les quatre lieux et les trois routes du projet. Les segments droits suivent les zones cliquables. Le projet ne fournit pas le fleuve et les forêts de l’illustration.
- L’onglet des réglages et le zoom restent accessibles. La sonde sans dépôt, sans partie d’essai et sans page de retour désactive Enregistrer et Tester et masque la croix. Les avertissements de validation viennent du projet chargé.
- Le contrôle de disposition couvre aussi des largeurs de 1280, 950 et 390 pixels. Sur téléphone, les panneaux défilent sous le plan.

## Rencontre dans l’Atelier

À 1280 × 720, la surface du plateau passait à 0 × 0. Le gabarit d’édition cadre désormais la scène derrière les panneaux. Le clic de contrôle en (608, 355) pose Greta sur la case (0, 3). Le cadre de droite permet de changer de camp et de retirer le pion. Pour changer de plateau, il faut d’abord retirer les participants. Sur téléphone, les commandes défilent sous le plan.

| Avant placement | Après placement |
| --- | --- |
| ![Ancien écran sans plateau utilisable](avant-1280.png) | ![Placement d’un PNJ dans une rencontre](apres-1280.jpg) |

[Voir le placement à 390 × 820](apres-390.jpg)
