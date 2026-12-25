# La diplomatie entre factions

Tickets : #7712, et #7194 qu'il demande d'abord. S'appuie sur #7711. Jugé une ronde (AMENDER) ; les amendements sont dans le texte.

## Sources

- **Vassaux et fiefs.** LDB 54 l.5, l.84-86 : un vassal tient sa terre d'un seigneur à qui il prête serment, doit lever et entretenir des soldats, et découpe à son tour ses fiefs. EDOC 05 l.71-73 : un fief relève d'un noble, pas du
  Comte. DSLF 100 l.5-11 : des chefs de bande prêtent serment à un roi des bandits, par amitié, estime ou peur, et peuvent le quitter ou le renverser.
- **Trêves et tributs.** AC 03 l.11 (des trêves des quais, difficiles à respecter), ADE II et EER 007 l.109-111 (la paix tendue de deux provinces). Aucun chiffre.
- **Un ennemi gagné par la menace.** CRB 028 l.158 : « likely to become a future enemy ».
- **L'union d'une ville.** Lustria 18 l.25, 17 l.35 : les factions de Skeggi s'unissent quand la ville est attaquée.
- **Le bras de fer.** DSLF 060 l.51 (+1 DR par niveau du gang), Lustria 18 l.17 (faire croire à la plus grande armée), CRB 028 l.80 (Statut Or, Avantage pour intimider en ville), LDB 09 l.273 (BF + DR cibles, lu : une seule, qui parle pour le camp adverse, lecture maison). Rixe : CRB 038 l.57-65, LDB 18 l.30.
- **Difficulté d'une demande.** CRB 028 l.150-152. Aucun Test ne porte de demande illégale ici : qui fait la loi ne traite pas avec qui vit de délits.
- Le reste (échelle, seuils, durées, montants) est maison, sous une règle optionnelle `diplomatie`, allumée, taguée `maison`. Éteinte : les relations du catalogue et les attitudes posées valent, rien ne bouge.

## Cadrage

- **But** : ce que deux factions pensent l'une de l'autre bouge avec leurs actes ; elles concluent, tiennent et trahissent des accords ; le joueur prête serment, reçoit un fief, se retourne.
- **Fini** : les attendus de #7194 et de #7712.
- **Ne change pas** : les relations du catalogue comme point de départ ; ce que chaque cran fait (#7191) ; la justice et les délits ; qui commande un lieu (un allié ne commande pas les hommes de l'autre, `tenantEnPersonne`).
- **Hors de ce plan, et où** : le Guet (DSLF 084) est livré par #7420. L'allégeance sigmarite ou ulricaine d'un groupe (EER 007 l.222-240), son score et ses DR de Sociabilité, est au contenu de #7461, qui la nomme.
- **Écran** : « Diplomatie », maquette à valider avant de le brancher.

## Audit du neuf

| Neuf | Canonique | Verdict |
|---|---|---|
| ce que A pense de B, en score | `jauges.json`, `engine/jauges.ts` ; `Jeu.attitudes` | jauge `entente`, porteur `relation` ; `Jeu.attitudes` porte son état à la place du cran, seule vérité ; le cran se lit au palier (`palier.attitude`) |
| constats d'une relation | `constatDeJaugeSchema`, `noterLeFacteur`, cadence d'une semaine | mêmes, constats ajoutés |
| accords | rien (aucune trêve ni alliance au dépôt) | catalogue `accords.json`, état `Jeu.accords` |
| fief | op `changerDeTenant`, `passerALaFaction` | réemployés |
| redevance | `refusDuMontant`, bourse d'une compagnie, `soldeDuJour`, déplacement d'hommes vers un lieu (`rejoindreUnLieu`) | réemployés |

## L'entente (#7194)

**Parties.** Une faction juge ; est jugée une faction, ou la compagnie d'un joueur (ni pilotée, ni garde), pour elle-même (`Jeu.reputations[compagnie][faction]`), à partir de ce que vaut sa faction. Un joueur ne traite jamais au nom d'une
faction que l'ordinateur mène. Un lieu tenu en propre par une compagnie met sur pied une garde qui la sert (`Compagnie.sert`).

Une jauge par sens, 0 à 100. Paliers : guerre 0-10, hostile 11-30, rival 31-45, neutre 46-75, allié 76-100. Une paire sans état vaut le milieu du palier que le catalogue déclare (`neutre` sans relation), et une semaine
sans grief l'y ramène de 1d10. L'op `poserAttitude` pose le milieu du palier. Un constat se note à la relation de qui le subit, et se compte à la fin de la semaine, comme chez un chef.

| Constat (chez A, envers B) | Dés |
|---|---|
| des hommes de B ont combattu ceux de A | −1d10 |
| B a pris un lieu de A | −3d10 |
| B a fait céder A en ville | −1d10 |
| ils ont vaincu dans le même camp | +1d10 |
| B a relâché des hommes de A sans rançon | +1d10 |
| B a débauché un chef de A, ou l'a reçu avec le lieu | −1d10 |
| B paie ce qu'il doit à A / y manque | +1d10 / −2d10 |
| B a trahi un accord avec un tiers | −1d10 |
| B lui fait un présent | +1d10 |

Entre deux parties qui ont un lieu, une présence ou une compagnie dans une même ville, les actes ne mènent jamais sous `hostile` : un Guet et un gang n'en viennent pas au combat de rue, ce que #7191 refuse.

**Union.** En ville, une faction sans lieu ni présence dans la ville, en guerre avec le tenant du lieu ou avec une faction qui y a une place, trouve toutes les autres contre elle : leurs compagnies présentes se rallient au camp de la ville (`seRallie`), et
aucun bras de fer ne s'y joue tant qu'elle y est. Les alliés de l'attaquant restent avec lui. Ni l'union ni le bras de fer ne jouent dans Chroniques, dont aucune région n'est une ville au sens d'`enVille`.

**Bras de fer.** Le camp le plus nombreux debout a +1 DR, +2 s'il compte le double (maison, d'après Lustria 18 l.17). En 5e, un jeteur de Statut Or face à un camp sans Or a l'Avantage pour intimider. À DR égal, si un joueur en est, une rixe : un combat sans armes à distance où chacun retient ses coups, dont le perdant cède la place. Entre deux camps de l'ordinateur, le Test opposé tranche seul.

## Les accords

Parmi les factions, une partie est une faction qui traite (`factions.traite` : `accords`, ou `mariages` pour les maisons nobles ; absent : gobelins, hommes-bêtes, skinks ; ni les services impériaux, l'armée, le Guet d'Ubersreik, les veilles et les bandes de passage, qui ne décident pas pour elles : aucun ne traite). Du côté d'un joueur, c'est sa compagnie. La marque `treve` d'un établissement (DSLF 060 l.51) est autre chose : elle vaut pour
ses murs, pas entre deux parties.

`accords.json` : cinq natures. `cran` : celui que l'accord tient dans les deux sens tant qu'il court. `rupture` : celui où tombe, au moins, qui est trahi.

| Nature | Cran | Dure | Dû | Trahi | Entente attendue |
|---|---|---|---|---|---|
| trêve | neutre | 8 semaines | | hostile | 20 |
| tribut | neutre | sans terme | de l'argent, du débiteur | hostile | reçu : 5 ; versé : 40 |
| alliance | allié | sans terme | | rival | 65 |
| mariage | allié | sans terme ; finit avec l'époux | une dot, une fois | hostile | 70, Statut Or, deux maisons ou un héros de Statut Or non marié |
| serment | allié | sans terme | des hommes ou de l'argent, du vassal | guerre | du seigneur : 45 ; du vassal : 75 |

**Accepter.** Un tribut, ou le serment d'un vassal, ne se demande qu'à deux fois moins fort que soi. `interet` = entente du sollicité − attendue + 10 par doublement de la force du demandeur sur la sienne (deux au plus ; la faiblesse du demandeur ne compte pas contre lui) + 10 s'ils ont un ennemi commun en guerre. Il accepte à 0 ou plus. Un
joueur qui propose jette un Test de Charme Intermédiaire : +10 par DR, −10 par DR d'échec. Une proposition par partie et par semaine, par messager, d'où qu'il soit. Force : hommes debout des compagnies et des lieux tenus. Une faction qui fait la loi
(`justice`) ne traite pas avec une qui vit de délits (`delits`), ni avec une compagnie dont un membre est recherché.

**Dû.** Toutes les quatre semaines : une semaine de solde, la moindre des deux entre les hommes du débiteur et ceux du créancier, 1 CO au moins ; ou, pour un vassal, un homme sur dix, un au moins, envoyés au lieu le plus proche du seigneur. Réglé d'un geste
avant l'échéance suivante ; sinon `duManque`, et au deuxième manque de suite l'accord est rompu par sa faute. Une faction de l'ordinateur règle toujours : le joueur créancier est crédité, entre deux factions rien ne bouge, elles n'ont pas de trésor. La dot :
quatre fois cette somme, une fois. EDOC 05 l.240 donne l'échelle d'un impôt de fief.

**Présent.** Une semaine de solde des hommes de la compagnie, 1 CO au moins ; refusé à qui l'estime déjà (entente ≥ 60).

**Serment.** Une compagnie sans faction, ou déjà dans celle du seigneur : elle entre dans sa faction (op `changerDeFaction`). Refusé à qui en sert une autre.

**Fief.** Un vassal qui a versé son dû deux fois, que son seigneur estime (entente ≥ 60) et qui ne tient aucun lieu demande un fief, un seul par serment : le lieu du seigneur le moins gardé, hors d'une ville gouvernée, si ce n'est pas son dernier. Il le tient
en son nom (`{ compagnie }`). Les soldats du seigneur le quittent pour son autre lieu le plus proche ; le Guet et la milice restent.

**Rompre.** `denoncer`, après huit semaines et rien dû : le fief est rendu, l'accord finit sans suite. Un mariage ne se dénonce pas, il finit avec l'époux. `trahir`, à tout moment : le fief est gardé, l'entente tombe au moins au cran `rupture` dans les deux sens, et toute faction
qui traite note `parjure` ; les deux parties ne se reparlent qu'après le délai d'un refus. Tant que l'accord court, l'autre partie n'est ni une proie ni une ennemie : l'attaquer demande d'abord de trahir. La compagnie qui rompt son serment quitte la faction du seigneur. Une trêve arrivée à son terme finit sans suite.

**L'ordinateur.** Une fois par semaine, après le compte, chaque faction qui traite, dans l'ordre du catalogue, un accord au plus par paire :
1. trahit, jamais avant huit semaines, un accord si l'autre est trois fois moins fort et que son entente propre est au plus `rival` ;
2. à deux contre un en sa défaveur, propose une trêve à qui elle est hostile ; à quatre contre un, un tribut ;
3. propose une alliance à qui partage son ennemi en guerre, un mariage si les deux sont des maisons et déjà alliées de cœur (≥ 70).

Une partie sous accord n'est jamais une proie (`proiesDe`). Une proposition à une compagnie de joueur attend sa réponse une semaine. Un refus vaut quatre semaines de silence.

## Lots

1. Entente : jauge, état, constats, op, lectures ; équilibre mesuré sur les suites de Lustrie, Ubersreik, Chroniques.
2. Union, modificateurs du bras de fer, rixe.
3. Accords : catalogue, état, gestes, dû, fief, serment, trahison, journal.
4. L'ordinateur, simulation à graine : aucun accord en boucle, moins d'un accord trahi sur quatre en vingt semaines.
5. Écran « Diplomatie », après la maquette.
