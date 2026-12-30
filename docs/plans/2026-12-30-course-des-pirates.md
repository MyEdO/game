# La course en mer : guetter un navire, le rattraper, prendre sa cargaison (MyEdO/game#8024)

Ticket: #8024

Sources : MDG 13 l.354-402 (course-poursuite), DSLF 099 l.7-21 (l'embuscade, la bourse ou la vie), Lustria 23 l.7-15 (Port Reaver), Lustria 86 l.53-61 (ce que les ports demandent).
Socle : l'embuscade du tour (`src/noyau/embuscade.ts`), le navire à soi au tour (`2026-12-30-prise-en-mer.md`), les contrats que l'IA remplit (`src/noyau/convoi.ts`, l'offre « commande du Naufragé »).

## Cadrage

- **But réel** : jouer un pirate de Port Reaver au tour de campagne (jalon 1 de Lustrie), et croiser les pirates quand on commerce par la mer.
- **Critère de fini** : à Port Reaver, une compagnie qui a son knarr guette la route de la Playa ; un marchand de Skeggi y passe sur le sien ; elle le poursuit en deux à quatre manches, le somme, et prend sa bourse et ce que sa cale peut porter, ou l'aborde sur un plateau de mer. Le même contrat de livraison s'offre au joueur qui a un navire. Sur cinq parties de quarante tours, l'IA mène au moins une course à son terme.
- **Ne change pas** : l'embuscade à terre, la course de Chroniques (sa manche garde ses nombres), les marchés imprimés, les histoires.
- **Irréversible** : rien.

## Inventaire

| Besoin | Existant étendu | Changement |
|---|---|---|
| Guetter en mer | `seGuette(s, route)` (`ordres.ts:102`) | reçoit la compagnie ; une route de mer se guette par qui a au bout de cette route un navire qui la suit et qui part (`bateauxDeLaRoute`, `refusDeNaviguer`), et un homme debout qui sait le mener (`peutTenter` à la Compétence de sa propulsion) |
| Les proies | `proiesDe` (`croisements.ts`) | en mer, les compagnies parties sur leur navire (`trajet.bateau`) ; un passager d'un navire de ligne n'en est pas une. Le reste de la loi est celle de la terre, supériorité en nombre comprise |
| Rattraper | acte `barrage` de `jugerLEmbuscade` | en mer, l'acte `poursuite` le remplace : chaque manche est une paire de Tests de Navigation, un par bord, à la Compétence de la propulsion qui donne son Mouvement au navire (`mouvementDuBateau`) ; la manche suivante s'insère jusqu'à l'issue (`pursuitOutcome`) |
| Le calcul d'une manche | `jouerLaMancheDePoursuite` (`voyageEnMer/poursuite.ts`) | la soustraction des deux gains (`pursuitDistanceGain`, `pursuitLowMPenalty`) s'extrait en fonction pure de `src/engine/seaNavigation.ts`, lue par les deux |
| Prendre | `detrousser`, `prendreLaCargaison` (`embuscade.ts`) | en mer, la proie qui cède perd sa bourse, ses ballots à livrer et autant de ses lots que la cale du pirate en porte (`splitCargo`, `carrierFreeEnc`) ; elle garde son navire et poursuit sa route. Battue, elle perd le navire et tout ce qu'il porte, comme à terre une charrette : il s'amarre au port de la bande, et `quitterLesBateauxPerdus` rend l'équipage à la loi de la partie 1 |
| Le plateau | `MapRoute.ambush`, `routeSansPlateau` (`rencontre.ts:111`) | une scène de deux ponts bord à bord, et l'exigence au chargement étendue aux routes de mer |
| La proie | `LEVEES`, `PROFILS` (`projets/lustrie/skeggi.ts`), les offres d'un établissement | des données : une faction de marins de Skeggi, son profil de quatre marins au but `servir` avec un knarr, sa levée ; une offre du négociant de la Playa, « dix lances pour Port Reaver », de la forme de la commande du Naufragé, ouverte à qui a un navire |
| Le danger | but `detrousser` (`forces.ts`, `guetATenir`) | des données : une faction de forbans, son profil de quatre marins au but `detrousser` avec un knarr, sa levée à Port Reaver |

## Les nombres

| Valeur | Choix | D'où |
|---|---|---|
| Une manche | dix Rounds, l'écart multiplié par dix | MDG 13 l.356 |
| Distance qui fait échapper | 30, « faible lumière, fjords ou criques », lue par l'id de sa rangée (`faible-lumiere-fjords`) | MDG 13 l.363-369 ; le guet se tient aux criques de la côte, valeur maison |
| Distance de départ | 10 ; 20 si la proie a repéré la bande | maison (« le MJ définit un nombre », MDG 13 l.361) : un seul écart net de dix rattrape la proie surprise, un seul la sauve si elle a repéré |
| Égalité à la manche | aucun changement, la manche se rejoue | MDG 13 l.400 |
| Le contrat | dix lances (7,5 CO), caution 8 CO, rendue avec 6 CO de plus à la livraison ; une commande tous les seize jours | Port Reaver demande des armes, Lustria 86 l.60 ; tarifs d'adaptation, à la forme de la commande du Naufragé |
| Les marins | quatre, l'équipage du knarr | `src/data/vehicles.json`, MDG 12 |

À Mouvement égal, un bord ne gagne sur l'autre que par ses DR (tableau MDG 13 l.379-396). Tirage de 20 000 courses de deux knarrs aux mêmes nombres : 2,2 manches en moyenne, plus de quatre une fois sur onze ; la proie surprise est rattrapée 62 fois sur cent à Voile égale (45), 76 par de meilleurs marins (55 contre 40), 36 par de moins bons (35 contre 50) ; qui a repéré la bande est rattrapé 38 fois sur cent.

## Écarté, et pourquoi

- *Capturer le navire de qui cède* : il faudrait un équipage de prise et rendre ses hommes à terre en pleine route ; la proie qui cède garde son navire.
- *Le tribut au prorata* de Port Reaver : le péage fixe posé avec le port reste.
- *Les parts de prise* (MDG 14 l.291-300) : elles ne se jouent que sous `solde-des-hommes-de-main`, éteinte en Lustrie.
- *Le canon et le tir entre navires* : les deux knarrs n'en portent pas.
- *Le marché du port pour l'IA* : acheter dans l'un de ces ports pour revendre dans l'autre ne rapporte que par le Marchandage ; le marchand vit d'un contrat.

## Preuve

`embuscade.hors-store.test.ts` : le guet refusé sans navire, sans marin, offert avec ; la proie sur son navire et le passager ; la course gagnée, perdue, à égalité ; la prise de ce que la cale porte, le navire gardé par qui cède et pris à qui est battu ; la course de Chroniques aux mêmes nombres (tests présents). `projets/lustrie/suites/ports.test.ts` : une partie qui guette à Port Reaver, prend les lances du marchand et les vend ; le contrat rempli par le joueur. Mesure de cinq parties de quarante tours : contrats livrés par mer, courses, issues, manches par course.
