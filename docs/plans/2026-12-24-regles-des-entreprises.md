# Les règles propres à chaque sorte d'Entreprise : biens, aménagements, avantages, région

Ticket: #5481

Dernier reste de #5481 (lots E et F du plan `docs/plans/2026-12-09-entreprises-ade3.md`). Base : `main` à `0ad24774e4`.
Sources : ADE3 06 l.22-46 ; ADE3 09 ; ADE3 10 à 19 (*Trappings*, *Special Rules*, *Expansion*).

## Cadrage

- **Demande** (laurent) : « Et rends génériques les effets qui peuvent l'etre, de toute facon on parle de data driven, flow,
  ops et catalogue, rien hardcodé » (2026-12-22) ; « Ne réinvente pas notre système » (2026-12-23) ; « En terme général, il fil
  ne doit laisser aucun reste » (2026-12-23).
- **But réel** : investir dans une taverne, un temple ou un ordre se joue autrement qu'investir dans un étal.
- **Fini** : chaque phrase mécanique des *Trappings*, *Special Rules* et *Expansion* des dix chapitres a un effet en jeu, ou une
  ligne « narration » ci-dessous ; les entrées du manifeste RAW `evenements-d-entreprise-table-d100` et
  `format-d-une-fiche-d-entreprise` se ferment.
- **Ne change pas** : crédit, dette, personnel, concurrents, mine, gang de DSLF, `garde.ts` (#7672).

## Modèle

Aucune sorte n'est nommée par le code : tout se lit dans `src/data/lieux-services.json`.

1. **Un aménagement est une marque** (`MarqueDeSorte`). Un niveau ouvre des choix (`niveaux[k].amenagements`), chacun `parmi` des marques de
   la sorte ; un choix sans alternative se fait d'office. La marque posée garde le choix et le niveau qui l'ont ouverte, et part avec
   lui. Elle ajoute au niveau ce qu'un niveau sait porter (`apporte`), des pièces (`biens`), des gens (`gens`) ou une rangée de table
   (`rangee`). Une seule lecture : `apportsActifs` (`src/engine/croissances.ts`). Le choix se pose par `src/noyau/amenagements.ts`.
2. **Un bien est une Possession ou un objet de sac marqué de son établissement** (`BienDEntreprise`). Livraison, vol, dégradation,
   amélioration, acquisition, perte de niveau : `src/noyau/biensDEntreprise.ts`.
3. **Une Source exige sa pièce** (`sources[].exige`), une par héros et par interlude (`piecesQuiServent`).
4. **Les Événements de bien** sont l'op `bienDeLEntreprise` et ses quatre gestes ; `sousGarde` ferme le vol.
5. **Les avantages** (`apporte.avantages`) sont des passifs projetés sur les investisseurs, sous condition de versement, de Source prise,
   de lieu ou de dieu (`avantagesDe`).
6. **Les suites d'un gain** (`apporte.auGain`) se jouent au héros qui prend ses Revenus (`src/noyau/gainsDEntreprise.ts`).
7. **Un niveau que la dette suspend** rend ses pièces, livrées de nouveau quand elle est soldée ; un choix refait par un niveau
   supérieur garde le premier, qui sert de nouveau si ce niveau se perd (`amenagementSert`).
8. **Le territoire et la terre tenue** se lisent sur les régions de la carte : `etendue`, `terreTenue`, Condition `terreTenue`.
9. **Un Talent ou une Compétence offerts** sont des offres du lieu sous la Condition `gereUneEntreprise`.

## Les dix chapitres

Les valeurs que le livre laisse ouvertes sont au champ `maison` de chaque sorte.

| Réf | Règle | En jeu |
|---|---|---|
| 06 l.42 | Une Entreprise qui perd souvent ses biens voit baisser son Statut | règle optionnelle `pertes-d-entreprise` |
| 10 l.15-17 | Livraisons à cheval, en chariot, en barque, en bateau | Sources à `exige` |
| 10 l.19, l.23, l.27 | Un moyen de transport ; un par investisseur, ou un gros ; un de plus | aménagements des niveaux 1, 2 et 4 |
| 10 l.21, l.27 | +20, +40 ou +60 aux Tests de voyage dans le territoire | marques `territoire-*`, avantage à `gagnant` et `ou` |
| 10 l.25 | Le dépôt garde et répare les biens | `sousGarde`, `entretien` |
| 11 l.23, l.25 | Place louée, atelier d'un nouveau Métier, devanture, outils fins | aménagements des niveaux 3 et 4 |
| 12 l.19, l.29 | *Criminel* à qui a versé 1 CO ; *Caïd* à un seul | offres `vie-de-crime`, `devenir-caid` |
| 12 l.27, l.29 | Repaire mouvant, chambre forte, façade, armurerie | `sousGarde`, `planque`, Source, gens |
| 13 l.19, l.41-54 | Dieu consacré ; Prière et *Visions sacrées* dans l'enceinte ; un Talent par dieu | choix `consacre` ; avantages à `dieu` et `sansRival` |
| 13 l.21-27 | Relique ; bibliothèque, atelier, fortifications ; une Bénédiction ; un Miracle | aménagements ; `sortOuvert` |
| 13 l.31 | Second Événement propre | op `graceDuCulte` |
| 14 l.19 | +20 en Commandement envers les loyaux sujets, 1 CO versée | avantage à `groupes` |
| 14 l.21, l.49-75 | Ordre séculier, templier, ou l'un des trois nommés : un Talent à la Carrière | aménagement `regle` |
| 14 l.25-29 | Destriers bardés ; bibliothèque, atelier, défenses, garnison ; un objet magique | aménagements ; tables des artefacts |
| 15 l.19 | *Résistance à l'alcool* à la Carrière ; partir ivre mort | avantage ; offre `partir-ivre-mort` |
| 15 l.21-25 | Cheval et selle ; tromblon et barricades ; diligence | aménagements, `sousGarde` |
| 16 l.19 | Marchandage +20 ou Disponibilité +20 selon la Source prise | avantages à `gagnant`, op `disponibilite` |
| 16 l.19 | Une Faveur contre la réussite d'office au Marchandage | règle optionnelle `marchandage-contre-faveur`, op `reussiteDOffice` |
| 16 l.23-27 | Logement ou loyer ; atelier, attelage, entrepôt gardé | aménagements des niveaux 2 à 4 |
| 17 l.19 | Statut compté double aux Tests, 6 sous versés | op `statutDouble` |
| 17 l.23-29 | Cheval ; trois puis deux aménagements, ou une ménagerie | `nombre`, `seuls` |
| 17 l.49-53 | En terre tenue, *Noblesse* ou une tenure accordée | `prerequis` du niveau 1 |
| 18 l.17, l.25-27 | Roulotte ; loges ; scène, coulisses, atelier, bêtes dressées | aménagements |
| 18 l.19 | Représentation et Musicien de Base, ou une Spécialisation à la Carrière | offres de la Troupe, op `competenceAuChoix` |
| 18 l.19 | Un numéro neuf : trois Revenus à +50 % | Activité `nouveau-numero`, `revenusDIntermede.fois` |
| 19 l.19 | *Lire/Écrire* au premier Revenu, sinon *Lecture rapide* ; Recherche de savoir +20 | `auGain` ; avantage à `modDActivite` |
| 19 l.21-25 | Cheval et selle ; cheval et chariot ; commis en recherche | aménagements ; offre |
| 12 l.31, 15 l.25, 16 l.27, 19 l.25 | Un réseau d'informateurs | offre `ecouter-ses-informateurs` |

**Hors du jeu** : le +20 aux Tests sociaux envers « the grateful lay-person » (13 l.29), un PNJ que choisit le MJ et qu'aucune entité
du jeu ne porte ; dit au champ `maison` du Temple.

**Narration**, sans effet : signes et langue codée (12 l.17, l.21), taille du territoire de la Bande (12 l.23-29), secret des colis
(10 l.25), voix au conseil du culte (13 l.27), suites des chevaliers et Cercle intérieur (14 l.23, l.29), achat en gros (16 l.25),
soldats dus à l'électeur (17 l.27), chariot qui se déplie en scène (18 l.23), corvées et gaspillage des apprentis, clients venus
d'autres provinces, politique locale (11 l.21-25), armurerie « well-stocked » (12 l.27), salle au trésor et armurerie de l'Ordre (14 l.17),
provisions de la taverne assiégée (15 l.23).

## Preuves

`src/noyau/biens-d-entreprise.hors-store.test.ts` (sorte de fixture) : chaque geste, chaque portée, éteints hors d'eux.
La fidélité de la donnée réelle au livre se montre par une sonde jouée à la livraison, collée au solde `.claude/soldes/5481.md`.
