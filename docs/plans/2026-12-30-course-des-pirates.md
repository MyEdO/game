# La course en mer : guetter un navire, le rattraper, prendre sa cargaison (MyEdO/game#8024)

Ticket: #8024

Sources : MDG 13 l.354-402 (course-poursuite), DSLF 099 l.7-21 (l'embuscade, la bourse ou la vie), Lustria 23 l.7-15 (Port Reaver), Lustria 86 l.53-61 (ce que les ports demandent).
Socle : l'embuscade du tour (`src/noyau/embuscade.ts`), le navire à soi au tour (`2026-12-30-prise-en-mer.md`), les contrats que l'IA remplit (`src/noyau/convoi.ts`, l'offre « commande du Naufragé »).

Ronde 1 du juge, 30 décembre : RÉFUTÉ, cinq points bloquants (B1 à B5), huit non bloquants (N1 à N8).
Ronde 2, le même jour : RÉFUTÉ, deux réponses ne fermaient pas leur point (B2, B5), six points non bloquants ; les autres points de la ronde 1 fermés.

Les deux refus portaient chaque fois sur l'équipage que l'IA lève, jamais sur la course elle-même : le lot se coupe là (#3223).

- **Lot A, la course** : guetter en mer, poursuivre, prendre, le plateau, le contrat offert au joueur. Il se prouve sans aucune compagnie de l'IA au départ du port.
- **Lot B, ceux qui prennent la mer** : le marchand et les forbans que l'IA lève et conduit, leur plan de carrière, leur recrutement à flot. Il se prouve par la partie mesurée.

## Cadrage

- **But réel** : jouer un pirate de Port Reaver au tour de campagne (jalon 1 de Lustrie), et croiser les pirates quand on commerce par la mer.
- **Critère de fini** : à Port Reaver, une compagnie d'au moins trois hommes, dont un sait mener son knarr, guette la route de la Playa ; un marchand de Skeggi y passe sur le sien ; elle le poursuit, une à quatre manches le plus souvent, le somme, et prend sa bourse et ce que sa cale peut porter, ou l'aborde sur un plateau de mer (lot A). Le même contrat de livraison s'offre au joueur qui a un navire (lot A). Le marchand de l'IA part à trois ; sur cinq parties de quarante tours, l'IA mène au moins une course à son terme.
- **Ne change pas** : l'embuscade à terre, la course de Chroniques (sa manche garde ses nombres), les marchés imprimés, les histoires.
- **Irréversible** : rien.

## Inventaire

| Besoin | Existant étendu | Changement |
|---|---|---|
| Guetter en mer | `seGuette(s, route)` (`ordres.ts:102`, `gestes.ts:48`) | reçoit la compagnie ; une route de mer se guette par qui a au bout de cette route un navire qui la suit et qui part (`bateauxDeLaRoute`, `refusDeNaviguer`), et un homme debout qui sait le mener (`peutTenter` à la Compétence d'une propulsion que ses bras servent) ; sans compagnie, non |
| Mener un navire | `propulsionAvarieeDuNavire` (`shipCritical.ts:227` : Mouvement, bras, Compétence, avaries comprises) | `propulsionMenee(s, compagnie, navire)` : parmi les propulsions que ses bras servent, avaries comptées, la plus rapide que l'un d'eux sait mener ; `undefined` quand nul n'en sait mener aucune. `seGuette` et la course lisent la même |
| Les proies | `proiesDe` (`croisements.ts`) | en mer, les compagnies parties sur leur navire (`trajet.bateau`) ; un passager d'un navire de ligne n'en est pas une. Le filtre du fleuve juge la route (`seNavigue`), non le véhicule : un knarr va aussi sur le fleuve. Le reste est la loi de la terre, supériorité en nombre comprise. `guetATenir` pèse la cale de la proie (`cargaisonDe` à flot) |
| Rattraper | acte `barrage` de `jugerLEmbuscade` | en mer, l'acte `poursuite` le remplace : chaque manche est une paire de Tests de Navigation, un par bord, à la Compétence de la propulsion menée ; l'acte porte la Distance ; la manche suivante s'insère jusqu'à l'issue (`pursuitOutcome`). Un bord que nul ne sait mener ne jette rien et prend l'échec au plancher (`UNDERCREW_DR`, la loi d'`issueDeCrise`, MDG 14 l.55) ; l'étape sans jet reste dans la séquence, comme `etapeDEquipageOuDuMonde` |
| Le calcul d'une manche | `jouerLaMancheDePoursuite` (`voyageEnMer/poursuite.ts`) | la soustraction des deux gains (`pursuitDistanceGain`, `pursuitLowMPenalty`) s'extrait en fonction pure de `src/engine/seaNavigation.ts`, lue par les deux |
| La Manœuvre et les avaries du navire | `passifsDuBateau` (`bateauDuVoyage.ts`) | la proie la reçoit déjà de son voyage ; la bande, à quai, la reçoit à son Test : les deux bords ont la leur |
| Voir l'écart | `ecartDePoursuite` (`src/hote/ecran/fenetreDeJet.ts:422`) | la jauge de Distance s'affiche aussi pour l'acte `poursuite` |
| Prendre à qui cède | `detrousser`, `patchDuTransfert`, `loadCargo` | en mer, la proie qui cède, de gré ou à la menace, perd sa bourse, ses ballots à livrer et autant de ses lots que la cale du pirate en charge ; elle garde son navire et poursuit sa route |
| Prendre à qui est battu | `prendreLaCargaison` (`embuscade.ts`) | en mer, le navire du trajet, chargé ou vide, passe à la bande et s'amarre à son port. Une compagnie tenue par un siège en reste exempte, comme à terre (`apresLEmbuscade`) : le joueur battu garde bourse, navire et cargaison, et suit la loi du groupe à terre (`SECOURS`) |
| L'équipage qui n'a plus de navire | `perdreLeBateau` (`voyageursDuTrajet.ts`) | se scinde : le passage sans bateau et le demi-tour en mer. Le vaincu en mer ne reçoit que le demi-tour d'`apresLaRencontreEnChemin`, puis son passage à un navire de ligne, sans Étape de plus, que ce demi-tour effacerait : un seul demi-tour |
| Les ballots en cale | `cargaisonDe(…, aFlot)`, `besoinsDuConvoi`, `postesAPourvoir`, `seSeparerDesBras` | (lot B) à flot, la place libre de la cale se retire de l'excédent des sacs, et l'équipage tient lieu d'escorte ; la compagnie de l'IA dont le navire à quai suit la première route de son chemin recrute à flot |
| Le plateau | `MapRoute.ambush`, `routeSansPlateau` (`rencontre.ts:111`) | une scène de deux ponts bord à bord, sur les deux routes de mer ; l'exigence au chargement couvre toute route ; le test `enMer` de `tour-de-campagne.hors-store.test.ts:236` se réécrit |
| Un marin qui sait la voile | `plan` de `RecrueDeCarriere`, plans du projet (`projets/chroniques/contenu.ts:27`) | (lot B) un plan « Marin de drakkar » au livre de Skeggi : Voile (Drakkar), première Compétence du niveau 1, offerte par la carrière de Marin dans les deux éditions, et un budget de 50 PX aux deux profils, les Compétences d'un plan s'achetant en PX |
| La proie (lot B, sauf l'offre) | `LEVEES`, `PROFILS` (`projets/lustrie/skeggi.ts`), les offres d'un établissement | des données : une faction de marins de Skeggi, son profil de trois marins de drakkar au but `servir` avec un knarr, sa levée ; une offre du négociant de la Playa, « dix lances pour Port Reaver », de la forme de la commande du Naufragé, à qui a un navire (Condition `bateau`) |
| Le danger (lot B) | but `detrousser` (`forces.ts`, `guetATenir`) | des données : une faction de forbans, son profil de quatre marins de drakkar au but `detrousser` avec un knarr, sa levée à Port Reaver |
| La route ouverte à ces deux factions (lot B) | `when` des deux routes et des deux ports | en donnée : `any` du drapeau `ports_du_sud_connus` et de `factionDuGroupe` pour chacune des deux ; la carte du joueur ne change pas |

## Les nombres

| Valeur | Choix | D'où |
|---|---|---|
| Une manche | dix Rounds, l'écart multiplié par dix | MDG 13 l.355 |
| Distance qui fait échapper | 30, « faible lumière, fjords ou criques », lue par l'id de sa rangée (`faible-lumiere-fjords`) | MDG 13 l.363-369 ; le guet se tient aux criques de la côte, valeur maison |
| Distance de départ | 10 ; 20 si la proie a repéré la bande ; en donnée, à côté des seuils (`sea-navigation.json`, `poursuite`) | maison (« le MJ définit un nombre », MDG 13 l.361) : un seul écart net de dix rattrape la proie surprise, un seul la sauve si elle a repéré |
| Tirer pendant la course | non | maison : à cent ou deux cents mètres, MDG 13 l.355-357 fait repasser au Round dès que les équipages peuvent agir l'un sur l'autre ; au tour de campagne, nul ne tire avant l'abordage |
| Le vent | ignoré | maison : les deux navires courent le même |
| Le contrat | dix lances (7,5 CO), caution 8 CO, rendue avec 6 CO de plus à la livraison ; une commande tous les seize jours | Port Reaver demande des armes, Lustria 86 l.60 ; tarifs d'adaptation, à la forme de la commande du Naufragé |
| Un marchand de Skeggi à Port Reaver | reçu contre le péage | maison : Lustria 23 l.7 refoule ou coule qui n'arbore pas le pavillon pirate, l.9 laisse faire escale contre un tribut |

Tirage de 20 000 courses de deux knarrs aux mêmes nombres, la Manœuvre des deux bords comprise : 2,2 manches en moyenne, une seule près d'une fois sur deux, plus de quatre une fois sur onze ; la proie surprise est rattrapée 61 fois sur cent à Voile égale, qui a repéré la bande 37 fois. Le marchand aux dix lances, qui les garde en sacs, perd 10 à son Test : 73 et 50.

## Réponses aux deux rondes

| Point | Réponse |
|---|---|
| B1, route fermée à l'IA | `when` élargi aux deux factions, en donnée |
| B2, marins sans Voile | plan « Marin de drakkar », Voile en première Compétence, 50 PX : trois marins sur trois la savent |
| B3, proie sans Voile | avirons si ses bras y suffisent, sinon l'échec au plancher, sans jet |
| B4, après-combat | un seul demi-tour ; navire vide pris aussi ; joueur battu exempté comme à terre |
| B5, équipage gonflé | la cale compte pour les ballots, l'équipage pour l'escorte ; marchand à trois, forbans à quatre ; le critère dit trois hommes |
| N1, N2 | dits maison au tableau |
| N3 | la Manœuvre aux deux bords |
| N4 | « une à quatre » |
| N5 | test et second plateau à l'inventaire |
| N6 | les textes `maison` de `embuscade-de-hors-la-loi` et `detroussement` se récrivent dans le même commit |
| N7, N8 | à l'inventaire |

## Écarté, et pourquoi

- *Capturer le navire de qui cède* : il faudrait un équipage de prise et rendre ses hommes à terre en pleine route.
- *Le tribut au prorata* de Port Reaver : le péage fixe posé avec le port reste.
- *Les parts de prise* (MDG 14 l.291-300) : elles ne se jouent que sous `solde-des-hommes-de-main`, éteinte en Lustrie.
- *Le marché du port pour l'IA* : acheter dans l'un de ces ports pour revendre dans l'autre ne rapporte que par le Marchandage ; le marchand vit d'un contrat.

## Preuve

`embuscade.hors-store.test.ts` : le guet refusé sans navire, sans marin, offert avec ; la proie sur son navire et le passager ; la course gagnée, perdue, à égalité, par un bord sans marin ; la prise de ce que la cale porte, le navire gardé par qui cède et pris, vide ou chargé, à qui est battu ; un seul demi-tour ; le joueur battu garde son navire ; la course de Chroniques aux mêmes nombres (tests présents). `convoi.hors-store.test.ts` : dix lances en cale n'appellent ni porteur ni garde, et le marchand part à trois. `projets/lustrie/suites/ports.test.ts` : une partie qui guette à Port Reaver, prend les lances du marchand et les vend ; le contrat rempli par le joueur. Mesure de cinq parties de quarante tours : contrats livrés par mer, courses, issues, manches par course.

## Mesure du lot B

Cinq parties de Skeggi de quarante tours (graines 1 à 5), l'IA seule. Un équipage de marins au plafond : dix embuscades en mer, trois évitées, quatre détroussements, trois abordages ; dépouillé de sa bourse, l'équipage n'avance plus la caution des lances et la mer se vide. Le plafond passe à deux équipages : dix-sept embuscades, cinq évitées, six détroussements, six abordages, au moins une course menée à son terme dans chaque partie.

Après la relecture du code (point N3), mêmes graines et mêmes tours : trente-neuf embuscades, mais plus aucune après les tours 7 et 23 aux graines 3 et 4. Deux causes : un équipage levé à la Tour d'Eriksson, son knarr posé loin de l'eau ; un équipage rentré à la Playa en passager, son knarr resté à Port Reaver. Un profil qui arme un navire ne se lève plus qu'à un port, et un équipage à un port sans son navire est oublié comme celui qui l'a perdu : cinquante et une embuscades, vingt-deux évitées, dix-sept détroussements, douze abordages, et chaque partie en compte encore après le tour 32.

## Réponses à la relecture du code

| Point | Réponse |
|---|---|
| B1, une rencontre à adversaire en mer, hors du tour, ouvrait un plateau vide | `embuscadeDuLarge` (`voyageEnMer/abordage.ts`), que lisent le jour de mer, la traversée rapide et l'abordage d'auteur : elle n'en est pas une |
| B2, un navire chargé à quai ailleurs passait au vainqueur | `prendreLaCargaison` laisse ce que la compagnie a laissé `au-lieu` |
| N1, la première propulsion tenue, non la plus vive | `propulsionTenue` prend celle au plus grand Mouvement, avaries comptées |
| N2, tests promis | la course reprise d'une sauvegarde à chaque étape (`embuscade.hors-store.test.ts`), le joueur qui dépouille les marins et vend leurs lances à Port Reaver (`suites/pirates.test.ts`) |
| N3, la mer se vide | un équipage qui a perdu le navire de son profil, ou l'a laissé à un autre port, est oublié à la clôture du tour, et sa levée le remplace, à un port ; chaque marin marchand part avec 8 CO, de quoi avancer une caution de plus |
| N4, deux cales comptées pour un départ | `placeEnCale` prend la plus grande |
| N5, la lance du porteur comptée au ballot | `ballotsDe` s'arrête au nombre demandé, l'objet équipé en dernier |
| N6, le bord sans marin muet | l'étape le dit (`sv.sansPilote`) |
