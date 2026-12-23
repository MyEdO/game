# Poursuite complexe et Complications (#451)

Ticket: #451

Demande : laurent, 2026-12-23, « Bah faut les faire alors », en réponse aux deux options des livres que la poursuite livrée par #511
et #7389 ne joue pas. Consigne du même jour : « En terme général, il fil ne doit laisser aucun reste ».

## Cadrage

- **But** : la Poursuite complexe (AA 10 l.306-434) et les deux Complications (LDB 15 l.113-119) se jouent partout où s'ouvre
  une poursuite (rencontre fuie, chasse, Effet `startPursuit`), au choix de la table.
- **Livrable** : trois règles optionnelles `flag` du cœur 4e, éteintes par défaut comme toute option de livre :
  `poursuite-complexe`, `poursuite-esquive-moi-ca`, `poursuite-epreuves-du-terrain`. Un même moteur, aucune poursuite parallèle.
- **Ne change pas** : la poursuite simple sans option, la course d'Obstacles de la 5e, la poursuite en mer, le verdict rendu à qui l'a
  ouverte (`VerdictDePoursuite`).
- **Fini** : chaque ligne des trois tableaux d'Aux Armes est une donnée éditable et jouée ; suites et contrôles verts.

Jugé par un sous-agent neuf avant l'exécution (une ronde), puis le code relu ligne à ligne contre les livres (une ronde) : l'ouvrier de l'échelle, les sables mouvants, les choux, le seau, les bêtes et
les chutes de selle ou de véhicule se jouent, là où le premier jet les laissait au texte.

## Inventaire

| Besoin du livre | Existant à étendre |
|---|---|
| Entrée unique, dénouement, rôles, Mouvement en selle ou à l'attelage | `src/noyau/coureurs.ts`, `ouvrirLaPoursuite` (`src/noyau/pursuitFlow.ts`) |
| Manches, phases, clôture | socle `sequenceCore.ts` ; gabarit `poursuiteParObstacles.ts` |
| Règle dont le cœur ou l'option choisit la voie | `regles.poursuite.variants` (`when.rule`), `obstaclesDePoursuite` |
| Table d'Obstacles et Tests au choix | `tables.json`, `obstacleDePoursuiteSchema` |
| Conséquences | `GameOp` : `condition` (`escapeStrength`), `fall`, `wounds`, `charDRBonus`, `exposeDisease`, `suffocate`, `blessureCritique` |
| Se libérer d'Empêtré | `resolveRecoverTest`, `appliquerLaRecuperation` |
| Attelage | `vehicleTravel().draft.montureId`, `mountProfileById` |
| Avance d'une rupture | `BattleState.avance`, `AVANCE_DE_RUPTURE` |

**Dette traversée.** Un figurant (`PursuitFoe`) n'est qu'un Mouvement et une valeur : il ne sait ni percevoir, ni tomber, ni
s'épuiser. Sa fiche entière devient un porteur de l'état le temps de la course (`CampsDePoursuite.fiches`, lue par `acteursEnJeu`
comme `serieSubie`) : `PursuitFoe`, `jetDuFigurant` et leurs branches disparaissent des trois flux, un héros et un figurant suivent le
même code. `BattleState.avance`, un nombre déjà converti en Distance simple, devient la rupture elle-même (sa voie, l'Avantage
dépensé), que chaque règle convertit.

**Audit du neuf.** `poursuiteComplexe.ts` : une famille de séquence de plus, comme `poursuiteParObstacles.ts`, sans équivalent (positions
individuelles). `courseComplexe`, champ de `regles.poursuite` : aucune donnée de seuil, de progression ni d'épuisement n'existe.
`blessureCritique.entree` : l'op tire toujours sa table, le livre nomme ici l'entrée. Le reste étend.

## Modèle

1. **Positions.** Chaque coureur a une position en points de 10 m. La Distance d'un poursuivi est son écart au poursuivant le plus proche.
   Un groupe resserré part d'une même position ; qui est à plus de 16 m des siens au plateau part de la sienne.
2. **Évasion.** Par milieu du lieu (tableau l.314-327) ; plusieurs milieux, le seuil le plus bas (« Plus les lieux sont encombrés, plus le
   nombre […] est faible »). Un poursuivi dont l'écart l'atteint quitte la course, échappé.
3. **Round.** Une bande : le Test de chaque coureur libre, Accessible (+20), l'Athlétisme de M 3, 2, 1 à +0, −20, −30. La
   progression s'applique par ordre d'Initiative selon le tableau ; −5 DR ou pire : chute et À Terre. Un coureur gêné (À Terre,
   Empêtré, Surpris, Action verrouillée) ne court pas ce Round et se relève ou tente de se libérer.
4. **Obstacles.** Immobiles, à une position. L'atteindre arrête le coureur : perçu d'office ou par le Test de la rangée, puis il
   s'arrête, contourne ou négocie ; non perçu, il négocie à la Difficulté inaperçue. Réussi, il court le reste de sa progression ;
   raté, les ops de la rangée, et l'obstacle reste devant lui s'il bloque.
5. **Obstacle créé.** Après la course, un poursuivi libre peut chercher (Perception du milieu) ou lâcher un objet que la table reconnaît,
   puis le déployer (Athlétisme +0).
6. **Rattrapage.** Un poursuivant à Distance 0 charge (le couple sort de la course, face à face) ou dépasse, s'il reste une proie plus loin.
   Le verdict porte ces face-à-face (`abandonnes[].face`), que le combat reprend déjà.
7. **Épuisement.** Rounds courus d'affilée par coureur ; aux Rounds du tableau, Test de Résistance du coureur, de sa monture ou de
   ses animaux de trait ; raté, Exténué. Un animal Exténué passe au pas, sauf Test d'Emprise sur les animaux, de Chevaucher ou de
   Conduite d'attelage.
8. **Rupture du combat.** Avantage : 1, ou 2 dès 3 points ; Esquive : 1 ; Fuite : Test d'Athlétisme lu au tableau de progression, +2 DR
   si le coup a été porté.
9. **« Esquive-moi ça ! »** (poursuite simple). Après chaque manche, le coureur au plus haut DR peut gêner un adversaire : −1 DR à sa
   manche suivante.
10. **« Prendre en compte l'environnement »** (poursuite simple). Chaque manche tire son épreuve sur une table filtrée par les milieux :
    courir, ou les Tests que le livre cite (ruisseau, faille, grille, gardes). Le bonus de Mouvement ne vaut qu'aux manches de course.

## Valeurs maison (le livre laisse la main au MJ)

| Lecture | Pourquoi |
|---|---|
| Lieu sans milieu connu : évasion 10 | le seuil de la poursuite simple |
| Un nouvel obstacle à 1d10 points devant la proie de tête dès que nul n'est devant elle, tiré parmi les rangées du milieu | le MJ « décide » de sa Distance |
| Distance d'auteur `d` sur `e` : même proportion du seuil du milieu | une scène écrite pour la règle simple reste jouable |
| Contourner coûte le reste de la progression, permis si le seuil est ≥ 7 | « si l'environnement le leur permet » |
| Monté ou attelé : le Test de Mouvement remplace celui de la rangée, même Difficulté ; mêmes conséquences | le tableau « part du principe que les participants sont à pied » |
| Chute de selle ou de véhicule : 2 m ; à pied : 0 m | « Déterminez si une chute cause des Dégâts » |
| Perception pour créer : seuil 3 +40, 5 +20, 7 +0, 10 −20, 13 impossible | désert impossible, marché bondé « l'embarras du choix » |
| Déploiement raté : un point perdu ; Échec Impressionnant : Empêtré (Force 2d10+20) | « perdre du Mouvement ou même s'empêtrer » |
| « Jusqu'à ce qu'il puisse se nettoyer » : un jour, ou le sort Toilette | aucune autre action de toilette au jeu |
| Coup de cornes +6 : 6 Dégâts, Localisation au hasard, réduits par BE et PA | l'attaque n'a pas de jet |
| Un poursuivi que tous ont dépassé leur échappe | LDB 15 l.94, « ignoré » |
| Conduite d'office : un poursuivant charge au plus près, sauf cible prioritaire plus loin ; une proie crée un obstacle quand un poursuivant est à 1 point | personne ne tient ce coureur |
| Les marchandises cassées se comptent au journal ; l'ouvrier de l'échelle est une fiche de passage, qui teste et tombe | l'un et l'autre se jouent sans porteur au groupe |
| Passé le 26e Round, le dernier Test du tableau d'épuisement se répète à chaque Round | le tableau s'arrête là |
| La Fuite testée sans avancer (0 point) : le fuyard est rejoint d'emblée | l'avance initiale est ce résultat |
| Charrette de choux renversée : la charrette et les choux ; seau renversé : sa flaque derrière le coureur | « L'obstacle devient deux obstacles », « laisse derrière lui une grosse flaque » |
| Désarçonné sur un Échec Stupéfiant, le pied peut rester pris : la bête traîne son cavalier un Round, puis il l'en tire | EDOC 07 l.180, le délai est au MJ |
| « Esquive-moi ça ! » : un meneur sans joueur gêne l'adversaire au plus bas DR des poursuivis, au plus haut des poursuivants | le livre laisse le choix au Personnage |
| « Esquive-moi ça ! », à DR égal : le plus rapide au Mouvement | le livre ne départage pas |
| Sables mouvants : chaque Round où le Calme est raté, Test de Résistance Intermédiaire ; raté, il suffoque | « commencer à se noyer » sans autre chiffre |
| Flaque d'entrailles : le coureur à qui il manque des Blessures risque la blessure purulente | « blessures non traitées peu avant ou peu après » |
| Sonné (4e) : le coureur perd son Round et retire un pion | LDB 16 l.125, aucune Action |
| Porte gardée abordée en selle ou à l'attelage : le Test social de la rangée, pas celui de Mouvement | on parle aux gardes, on ne les saute pas |
| Seule une proie que nul n'a rejointe crée un obstacle, avant le rattrapage du Round | un poursuivant à 0 point charge déjà |
| Poursuivants à pied derrière un véhicule du groupe : ils courent et s'épuisent à pied | chacun court par son propre Mouvement |
| Épreuves du lieu : Test Intermédiaire, tiré à égalité parmi celles du milieu, dès la deuxième manche | l'exemple du livre commence par la course |

## Lots

L1 socle (fiches, rupture) · L2 données et schémas · L3 séquence complexe · L4 Complications · L5 Atlas, manifeste RAW, écran, solde.
Une seule PR, `corrige #451`.
