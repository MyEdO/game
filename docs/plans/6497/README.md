# Lustrie, le comptoir et la côte

Ticket: #6497

Depuis l’accueil, **Lustrie** ouvre le roguelite dans `roguelite/`. Le menu de la partie, dans le coin droit, donne accès aux sauvegardes et à l’ancienne aventure, **Grisefosse**, dans `roguelite/grisefosse/`. Les emplacements sont séparés. Une sauvegarde de Grisefosse ne devient pas une colonie. Le changement de schéma du monde et des sites change le format de sauvegarde commun. Les sauvegardes de formats antérieurs peuvent être refusées.

## Une première semaine

1. Choisir la graine **7** pour suivre la [recette jouée dans Chromium](../../../projets/roguelite/recette/lustrie.mjs). Fonder le comptoir. Résoudre les événements des quatre colons.
2. Examiner les importations et les exportations du port. Cliquer sur un bâtiment pour en voir la fiche, puis reprendre la semaine. Les activités dépendent du héros actif. La fermeture de l’interlude peut faire perdre l’or des bourses. Vérifier la somme annoncée avant de clore.
3. Pour reproduire la recette, passer directement aux activités puis clore la semaine. Pour développer le comptoir, choisir plutôt **Déforestation** ou **Construction**. Le fret initial comprend 200 Enc. de bois.
4. Sur la carte, partir à pied aux **Pyramides des Lianes**. Franchir les étapes, entrer sur le site, choisir qui va fouiller. La recette recharge la partie ici et contrôle que les mêmes actions sont disponibles.
5. Quitter le site, rejoindre **Swamp Town**. La boutique reprend les objets des héros. Le marché concerne les marchandises. La présence d’un marchand dépend du tirage.
6. Rentrer au comptoir et achever le récit de voyage pour ouvrir une nouvelle semaine. Le journal de l’écran ne conserve que la séance courante.

[Comptoir](comptoir.jpg) · [Interlude](semaine.jpg) · [Carte](carte.jpg) · [Fouille sur téléphone](site-mobile.jpg) · [Marché](marche.jpg)

## Reconnaître la compagnie

Les portraits identifient les héros sur les cartes et les négociants pendant le marchandage. La route, les relais et le bivouac gardent leur paysage sans figurines superposées. Les couchages portent le nom des héros.

| Marche sur la piste | Bivouac |
| --- | --- |
| [![Compagnie en route](terre.jpg)](terre.jpg) | [![Répartition des couchages](nuit.jpg)](nuit.jpg) |

Lors d’un test de voyage, les portraits et les noms à gauche ouvrent les fiches. Le trait doré désigne le héros qui joue. Le bandeau du bas rassemble le héros et ses dés, l’activité et son résultat, puis les conséquences possibles. Les commandes restent sous le jet. **Lancer la suite** joue les tests restants jusqu’à la prochaine décision.

[Après le premier lancer](terre-jet.jpg) · [Relance](terre-relance.jpg) · [Test étendu sur téléphone](terre-mobile.jpg)

Comparer le [récit à l’entrée du site](recit.jpg) et l’[arrivée à Swamp Town sur téléphone](arrivee.jpg). La cour du relais est réservée aux destinations hors site. Pendant la [traversée](mer.jpg), ouvrir les [postes de bord](bord.jpg), choisir un héros dans le socle puis son poste et sa station. Sur [téléphone](bord-mobile.jpg), les quatre noms sont disposés sur deux rangées. Le poste occupé porte le nom de son titulaire. La flèche de retour reprend le voyage.

## Acheter et vendre

La halle et le port partagent le même registre de cargaison. Choisir le négociant puis le porteur et la quantité. Pour vendre, choisir « Vendre » puis un lot du chargement. Chaque lot affiche sa quantité et, si elle existe, son estimation avant marchandage. Le premier lot est sélectionné par défaut. « Brader ou déplacer le lot » ouvre les autres actions. Sur [téléphone](halle-vente-mobile.jpg), le compte suit la liste des lots. Les commandes de vente, de braderie et de transfert restent soumises aux conditions du moteur. L’échoppe traite séparément les possessions des héros et le paiement du panier.

| Achat en halle | Vente du lot |
| --- | --- |
| [![Devis du bois](halle-achat.jpg)](halle-achat.jpg) | [![Bois de la cogue](halle-vente.jpg)](halle-vente.jpg) |

La [recette de commerce](../../../projets/roguelite/recette/commerce.mjs) utilise la graine 2 et une avance de test de 100 CO pour montrer l’achat de 20 Enc. de bois à Swamp Town. La partie normale ne reçoit pas cette avance. Le [jet opposé](marchandage.jpg) prend la place du groupe. Les décisions du [résultat](marchandage-jet.jpg) restent jouables sur la même scène.

Au port de la colonie, la cogue donne accès au [négoce](port-negoce.jpg), au [chantier](port-chantier.jpg), au [recrutement](port-recrutement.jpg) et à [l’avitaillement](port-avitaillement.jpg). Le chantier indique le prix, l’encombrement et le motif d’un refus. Le recrutement indique la solde et l’effectif par poste.

## Progression

La colonie établie atteint **Taille 2 et Richesse 2**. La partie continue après l’annonce. Une ruine annoncée peut détruire la colonie à l’interlude suivant. Une déroute sur un site ramène la compagnie avec ses pertes. En cas de perte de toute la compagnie, un premier renfort de secours permet de repartir. Le relais assure les recrutements suivants.

Les [quatre postes et les carrières](../../../projets/roguelite/CATALOGUE.md), les [ports et les trajets](../../../projets/roguelite/src/noyau/cote.ts), les [terrains et les maîtres](../../../projets/roguelite/src/noyau/maitre.ts) et les [conditions de départ](../../../projets/roguelite/src/noyau/lustrie.ts) documentent les choix d’adaptation. Les six maîtres sont facultatifs. Les autres défenses et les poursuites utilisent des Tests de héros. La sélection des recrues couvre les carrières disponibles dans le catalogue. Le cas général des nouveaux arrivants et les acheteurs préférentiels relèvent de #6507 et #5399.

## Réemploi

Le [projet](../../../projets/roguelite/src/lustrie.ts) configure le [contrôleur](../../../hotes/pions/colonie.ts). Le [gabarit du comptoir](../../../hotes/kit/comptoir.ts) reçoit le lieu, les héros, les décisions et les actions disponibles. Le [panorama](../../../hotes/kit/cote.ts) est commun à l’interlude et au [registre des domaines](../../../hotes/kit/domaines.ts). Chroniques et Ubersreik ouvrent les mêmes fiches en observation. Les ordres de joueur attendent l’activation du groupe dans ces campagnes.

Lancer `npm run roguelite:construire` puis `npm run roguelite:recette`. Les captures de revue sont dans `dist/roguelite-recette/`. Elles ne valent pas approbation visuelle.

## Rejouer les deux fins de partie

La [recette Lustrie](../../../projets/roguelite/recette/lustrie.mjs) joue les décisions à l’écran, sans modifier la caisse ni les jets.

- **Graine 86.** Fouiller les Pyramides et [vendre les ornements](lustrie-vente-butin.jpg) à Swamp Town pour 9 CO. Après deux déforestations, construire la fortification et le lieu de divertissement. La [victoire](lustrie-victoire.jpg) survient à Taille 2 et Richesse 2. Recharger et repartir pour vérifier que la partie continue.
- **Graine 37.** Vérifier l’avertissement de ruine pendant les activités. Rejoindre Swamp Town, puis revenir au comptoir. La [destruction de la colonie](lustrie-ruine.jpg) reste acquise au rechargement. Commencer une nouvelle partie pour retrouver le choix de la graine.
