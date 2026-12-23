# Le duché d'Ubersreik autour de la ville (MyEdO/game#7553)

Ticket: #7553

Atlas et livres : `Source/WH4_FR_BI_Livre_Ubersreik/06 - La province d'Ubersreik.md` (BI), AU2 46-62, AU1 10 l.336-350,
MSRC 13 l.238-244, ADE3 17 (le Domaine).

## Cadrage

Verbatims de laurent (2026-12-22, fil « Étendre Ubersreik à sa région ») :

1. « Ok. On peut étendre Ubersreik avec sa zone alentour ? On a une carte un peu plus grande de la région normalement avec
   les nobles qui contrôlent la région ».
2. « Lustrie arrive à gérer plusieurs niveau, avec skeggy, la zone autour et Lustrie. Ici on aurait ubsreik et sa zone
   autour. On ne va pas aller jusqu au niveau de chronique ».
3. « L intérêt d étendre c est pour jouer un colporteur, un bandit de grand chemin, un noble, pour chasser et ou
   apprivoiser des animaux ou familier … (voir aux tickets en cours) ».
4. « Quand tu fais des maps, s il manque des décors, tu peux en créer », « Vérifie juste qu ils n existent pas dans d autres pr ».

- **But réel** : sortir de la ville et vivre du duché.
- **Critère de fini** : les quatre vies jouées par des suites (`projets/ubersreik/suites/duche.test.ts`) ; la partie s'ouvre
  en ville, en sort et y rentre ; le duché regardé à l'écran.
- **Ne change pas** : le plan de la ville, ses établissements, ses puissances ; aucune machinerie neuve au noyau.
- **Irréversible** : rien.

## Modèle

**Deux cadres.** La carte du monde du projet devient le duché ; la ville y est la région `ubersreik`, avec son `plan`
(`Region.plan`, comme `projets/lustrie/skeggi-projet.json`). Les routes du duché entrent par les quartiers à porte.

**Neuf fiefs**, chacun une région tenue par une faction : le Val de la Dame à l'armée du Reikland, Roche Noire et Graustadt
aux von Jungfreud, Aschaffenberg et la Passe de la Dame Grise aux Aschaffenberg, Karstadt et Grauwerk aux von Bruner,
Teufeltal aux von Schluessel, le Val de la Veuve aux Schadelfaust.

**Ce que chaque vie y trouve :**

| Vie | Au duché |
|---|---|
| Colporteur | marchés de cargaison des bourgs et des villages, chacun ses produits, sa taille et sa richesse ; deux foirails (`marche-aux-bestiaux`) où trouver bêtes et charrettes |
| Bandit | la bande des Buttes de Vongal, où un hors-la-loi se met au service ; brigands, patrouilles et veneurs sur les routes |
| Noble | les maisons, leurs châteaux et leurs manoirs, les villages où fonder une `entreprise-domaine` |
| Chasse et animaux | bois, collines, montagnes, marais et lacs dessinés ; le pavillon de Grunewald et ses veneurs |

**Les scènes** : dix plateaux de plus, un par nature de lieu ou de route, que plusieurs lieux partagent. Cinq décors qui
manquaient aux catalogues et aux PR ouvertes : chevalement, wagonnet, tas de charbon, gibier pendu, affût de chasse,
chacun avec son modèle.

## Valeurs d'adaptation

- **Échelle** : 1 mille = 1,6 km. La barre imprimée de la carte contredit les distances du texte, qui font foi. AU1 10 l.339
  donne « 4 km » en VF et « 4 miles » en VO : l'emplacement suit la carte.
- **Positions, tracés, contours** : relevés et simplifiés ; longueurs mesurées sur le tracé.
- **Taille, richesse et produits** des lieux que MSRC 13 ne cote pas : déduits de leur texte (mine, foire, village).
- **Compagnies, portées, levées** : `projets/ubersreik/contenu.ts`, aux effectifs de Chroniques ; une garnison de six, huit
  ou douze soldats selon la table des garnisons du livre (deux cents hommes au plus, trois à quatre cents, mille).

## Ce qui s'y branche

- #7466 (chasse) : ses milieux se lisent sur les motifs de zone que le duché pose déjà ; le milieu du terrain nu s'y ajoute
  quand sa machinerie est sur `main`.
- La couleur des fiefs et des écus (#7563), l'assaut des lieux fortifiés devant leur enceinte (#7566).
- #7465 (familiers), #7472 (la mine : Roche Noire, Hugeldal, Südenhager, Blitzhöhe).
