# Atlas RAW — Déplacement & Voyage (hors combat)

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Rédigé pour #6551 ; chaque citation est recopiée de `Source/`.

Cette fiche couvre la section **The Dangerous Business of Getting from Here to There** du chapitre *Running the Game* du CRB (`CRB 076 l.142-228`) : routes et rivières, durées de trajet, et les quatre tables d10 de rencontres (**Travelling by Road**, **Travelling by River**, **Fellow Travellers**, **City Life**). Elle couvre aussi le saut, **Leaping** et **How Far, Though?** (`CRB 032 l.21-23`, `l.39`), **Jumping Down** (`CRB 032 l.41-43`) la vitesse d'escalade d'une échelle (`CRB 032 l.13`) et **Pursuits** (`CRB 032 l.79-141`) ; le reste de *Getting Around* (Tests d'escalade, nage, monte, véhicules, `CRB 032`) est porté par #6977. **Foraging** (`CRB 030 l.23-27`) et les deux Talents qui le complètent ferment la fiche.

Le jeu n'a pas de MJ (AGENTS.md, règle 7) : chaque endroit où le texte s'en remet au GM est marqué **[au MJ]** et reçoit un arbitrage.

## Sommaire

- [Cadre — les dangers du voyage](#cadre--les-dangers-du-voyage)
- [Roads & Rivers](#roads--rivers)
- [Travel Times](#travel-times)
- [Sights and Sounds of the Empire — quand tirer](#sights-and-sounds-of-the-empire--quand-tirer)
- [TRAVELLING BY ROAD — table d10](#travelling-by-road--table-d10)
- [TRAVELLING BY RIVER — table d10](#travelling-by-river--table-d10)
- [FELLOW TRAVELLERS — table d10](#fellow-travellers--table-d10)
- [CITY LIFE — table d10](#city-life--table-d10)
- [Leaping — le saut](#leaping--le-saut)
- [Jumping Down — chute volontaire](#jumping-down--chute-volontaire)
- [Climbing — la vitesse sur une échelle](#climbing--la-vitesse-sur-une-échelle)
- [Pursuits — les poursuites](#pursuits--les-poursuites)
- [Foraging — se nourrir en route](#foraging--se-nourrir-en-route)

---

## Cadre — les dangers du voyage

Voyager dans le Vieux Monde est réputé périlleux, surtout hors des routes fréquentées (`CRB 076 l.144`). La façon de représenter ces dangers est laissée au GM (`CRB 076 l.146`) **[au MJ]** : l'arbitrage est la règle optionnelle `voyage-rencontres-du-jour` (`src/data/reglesOptionnelles.json`, voir [Sights and Sounds](#sights-and-sounds-of-the-empire--quand-tirer)).

> « Roads are generally held to be slightly more dangerous than river travel, but cheaper, though seldom as swift — unless you are trying to travel against the current. » — `CRB 076 l.146`

## Roads & Rivers

Description du réseau (`CRB 076 l.150-156`), sans mécanique chiffrée : routes de commerce plus sûres et mieux patrouillées (`l.150`), compagnies de coches, dont The Four Seasons (`l.152`), auberges tous les quinze à vingt miles sur les meilleures routes, camp au bord de la route ailleurs (`l.154`), barges à passagers entre quais fixés, affrètement ou passage sur un cargo pour le reste (`l.156`).

**Talents de l'équipage**

| Talent | Phrase du livre | Réf |
|---|---|---|
| *Old Salt* | « You count as two boatmen towards the minimum number of crew to pilot an ocean-going vessel. » | `CRB 021 l.452` |
| *Waterman* | « You count as two crewmen towards the minimum number of crew to pilot a river vessel. » | `CRB 021 l.732` |
| *River Guide* | « If you also have the appropriate Lore (Local) Skill, you never need to Test — you are assumed to know a safe route. » | `CRB 021 l.530` |

**Arbitrage maison** (révisable, #7376) : le *Lore (Local)* « approprié » est celui d'une région du lieu ou de la route où l'on navigue (`Region.savoir`) ; un lac compte avec les eaux fluviales.

## Travel Times

> « As a rule of thumb, a traveller on foot or in a horse-drawn wagon can cover around 15 miles in a day, while a traveller mounted on a horse can manage around 30. » — `CRB 076 l.175`

| Mode | Distance par jour | Réf |
|---|---|---|
| À pied, chariot attelé | ~15 miles | `CRB 076 l.175` |
| À cheval | ~30 miles | `CRB 076 l.175` |
| Coche express (relais) | ~60 miles | `CRB 076 l.175` |
| Barge, à la descente | ~40 miles | `CRB 076 l.175` |
| Barge, à la remontée | 15 miles au plus | `CRB 076 l.175` |

Ces valeurs supposent de bonnes routes ; leur réduction (route, météo, terrain) est laissée à l'appréciation (`CRB 076 l.177`) **[au MJ]**.

## Sights and Sounds of the Empire — quand tirer

> « You may roll on the following tables to randomly determine what your Player Characters encounter while travelling by road or river, or while traversing a city. » — `CRB 076 l.183`

Le livre ne fixe ni cadence ni probabilité de rencontre, et permet de choisir au lieu de tirer (`CRB 076 l.183`) **[au MJ]**. Arbitrage : règle optionnelle `voyage-rencontres-du-jour` (valeur `maison`) — un d10 par jour de trajet sur la face de la route ; la rencontre se tire sur la table du lieu traversé (route ou rivière).

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementsights-and-sounds-of-the-empire-quand-tirer)

## TRAVELLING BY ROAD — table d10

Table `CRB 076 l.158-171`, donnée `src/data/tables.json › rencontres-de-route` (lieu `route`). Chaque rangée est une description d'ambiance, sans Test ni effet chiffré, sauf la rangée 5 qui renvoie à une autre table.

| d10 | Rencontre | Réf | Effet |
|:---:|---|---|---|
| 1 | Roadside Shrine | `CRB 076 l.162` | Ambiance. |
| 2 | Toll Gate | `CRB 076 l.163` | Ambiance ; aucun péage chiffré. |
| 3 | Funeral Procession | `CRB 076 l.164` | Ambiance. |
| 4 | Gibbet | `CRB 076 l.165` | Ambiance. |
| 5 | Fellow Travellers | `CRB 076 l.166` | « Roll on the Fellow Travellers Table to determine who shares the road. » |
| 6 | Roadside Inn | `CRB 076 l.167` | Ambiance. |
| 7 | Beastman Totem | `CRB 076 l.168` | Ambiance. |
| 8 | Marching Troops | `CRB 076 l.169` | Ambiance. |
| 9 | Corpse | `CRB 076 l.170` | Ambiance. |
| 0 | Pyre | `CRB 076 l.171` | Ambiance. |

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementtravelling-by-road-table-d10)

## TRAVELLING BY RIVER — table d10

Table `CRB 076 l.185-198`, donnée `src/data/tables.json › rencontres-de-riviere` (lieu `riviere`). Descriptions d'ambiance, sauf la rangée 5.

| d10 | Rencontre | Réf | Effet |
|:---:|---|---|---|
| 1 | Drowned Tree | `CRB 076 l.189` | Ambiance. |
| 2 | Ferry Crossing | `CRB 076 l.190` | Ambiance. |
| 3 | Dead Man's Boat | `CRB 076 l.191` | Ambiance. |
| 4 | Fisherman's Catch | `CRB 076 l.192` | Ambiance. |
| 5 | Fellow Travellers | `CRB 076 l.193` | « Roll on the Fellow Travellers Table to determine who shares the river. » |
| 6 | Plague Barge | `CRB 076 l.194` | Ambiance. |
| 7 | Waterborne Revels | `CRB 076 l.195` | Ambiance. |
| 8 | Abandoned Camp | `CRB 076 l.196` | Ambiance. |
| 9 | Warning Shot | `CRB 076 l.197` | Ambiance ; une flèche se plante dans la coque, aucun dégât chiffré. |
| 0 | Riverbank Gallows | `CRB 076 l.198` | Ambiance. |

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementtravelling-by-river-table-d10)

## FELLOW TRAVELLERS — table d10

Table `CRB 076 l.200-213`, donnée `src/data/tables.json › compagnons-de-route`, atteinte par la rangée 5 des deux tables précédentes. Chaque rangée décrit des voyageurs et leur attitude possible (« may share gossip », « may question »), sans Test ni effet chiffré **[au MJ]**.

| d10 | Rencontre | Réf |
|:---:|---|---|
| 1 | Salt of the Old World | `CRB 076 l.204` |
| 2 | Merchants | `CRB 076 l.205` |
| 3 | The Law | `CRB 076 l.206` |
| 4 | Shady Sorts | `CRB 076 l.207` |
| 5 | Entertainers | `CRB 076 l.208` |
| 6 | Nobility | `CRB 076 l.209` |
| 7 | Halflings | `CRB 076 l.210` |
| 8 | Dwarfs | `CRB 076 l.211` |
| 9 | Elves | `CRB 076 l.212` |
| 0 | Travellers from Distant Lands | `CRB 076 l.213` |

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementfellow-travellers-table-d10)

## CITY LIFE — table d10

Table `CRB 076 l.215-228`, donnée `src/data/tables.json › vie-urbaine` (lieu `ville`), destinée à la traversée d'une ville (`CRB 076 l.183`). Descriptions d'ambiance, sans Test ni effet chiffré : Midden (`l.219`), Butcher's Shop (`l.220`), Burned Witch (`l.221`), Noble's Carriage (`l.222`), Witch Hunter's Notice (`l.223`), Sewer Grate (`l.224`), Street Preacher (`l.225`), Halfling Pie Stall (`l.226`), On Leave (`l.227`), Sleeping Ogre (`l.228`).

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementcity-life-table-d10)

## Leaping — le saut

> « These require an Athletics Test, though you may substitute a Perform (Acrobatics) Test if you take a moment to describe your acrobatic feats. » — `CRB 032 l.21`

> « With a decent run-up and a successful Athletics Test, most Characters can leap around their Movement Characteristic in yards. Additional SL after the first can increase this by up to twice that distance » — `CRB 032 l.39`

| Point | Règle | Réf |
|---|---|---|
| Distance à la réussite | le Movement en yards | `CRB 032 l.39` |
| Distance aux SL | un yard de plus par SL après le premier, jusqu'à deux fois le Movement de plus | `CRB 032 l.39` |
| Échec | le personnage tombe ([combat.md](combat.md#falling--la-chute)) | `CRB 032 l.21` |
| Difficulté | Movement 3 ou moins : plus dure ; 5 ou plus : plus facile | `CRB 032 l.23` |
| En combat | le Test prend l'Action | `CRB 034 l.17` |
| En selle | Ride Test en Free Action, au Movement de la monture | `CRB 036 l.239` |
| Trait Bond | Movement doublé au saut | `CRB 115 l.37` |

**Lectures maison révisables** (#6790) : le livre ne chiffre ni la Difficulté de base ni l'ampleur de son changement, la base est **Challenging (+0 SL)** et le changement d'un cran ; il ne chiffre que le saut pris avec élan, le saut sans élan suit les mêmes valeurs ; « up to twice that distance » s'ajoute au Movement, soit trois fois le Movement au plus. Une distance qui demande des SL les exige du Test : en deçà, le personnage manque le bord.

**Hors du code** : la Marginal Failure (-0 SL), qui laisse à quelqu'un une chance de rattraper le sauteur (`CRB 032 l.21`), tombe comme tout échec.

Donnée : `src/data/regles.json › saut`, variante du cœur 5e (Tests `avec-elan` et `sans-elan`, champ `sautAuMouvement`) ; `src/data/actions.json › saut`.

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementleaping-le-saut)

## Jumping Down — chute volontaire

> « When jumping down, make a **Challenging (+0 SL) Athletics** Test. If you succeed, reduce the effective distance of the fall by one yard, and one more for each SL after the first. If this reduces the effective distance to zero, you suffer no damage at all, landing with a graceful roll. » — `CRB 032 l.43`

La chute réduite se résout ensuite par **Falling** ([combat.md](combat.md#falling--la-chute)). Donnée : `src/data/regles.json › chute`, variante du cœur 5e (Test `tenter`, champ `reductionDeChute`).

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementjumping-down-chute-volontaire)

## Climbing — la vitesse sur une échelle

> « Ascending a well-made ladder, even while holding a one-handed weapon, does not require a Test. You move at half rate up or down ladders or other easily climbed surfaces. » — `CRB 032 l.13`

**Lecture maison révisable** (#6790) : « half rate » est la moitié de la **Walk** movement, pas de la Run ; l'exemple du même passage fait gravir Movement + SL yards à qui dépense son Action. Un personnage de Movement 4 gravit donc 4 yards de tout son Move.

> « If you want to climb more quickly, spend your Action to make an **Average**  **(+2 SL) Climb** Test. You will Climb an extra Movement + SL yards. » — `CRB 032 l.13`

> « If both hands are free, you can climb other surfaces with suitable handholds with a Climb Test using your Action for the Turn. You ascend or descend at a rate of ½ Movement + SL in yards. » — `CRB 032 l.15`

**[au MJ]** La Difficulté d'une paroi est celle que sa scène lui donne, et certaines exigent le Talent *Scale Sheer Surface* (`CRB 032 l.17`).

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementclimbing-la-vitesse-sur-une-echelle)

## Pursuits — les poursuites

Ceux qui fuient sont la **Quarry**, ceux qui les poursuivent les **Pursuers** (`CRB 032 l.81`).

**1. Le Test opposé.** Le poursuivant au Movement le plus haut fait un Test opposé contre le poursuivi au Movement le plus bas : Athletics d'ordinaire, Drive, Ride ou Swim selon les circonstances ; à monture ou à véhicule, c'est leur Movement qui compte (`CRB 032 l.81`).

> « If either side wins the Opposed Test by 6 or more SL, the pursuit immediately ends in their favour (see below). Likewise, if the slowest member of one side has at least double the Movement of the fastest member of the other, they automatically win the pursuit. » — `CRB 032 l.83`

Quand des joueurs se poursuivent entre eux, ce seul Test opposé tranche (`CRB 032 l.87`).

**2. Les Facteurs**, chacun en faveur des personnages, de 0 à 3 (`CRB 032 l.89-99`) :

| Poursuivis | Poursuivants |
|---|---|
| Test opposé remporté | Test opposé remporté |
| terrain dense ou plein de cachettes | terrain ouvert, avec peu de cachettes |
| le plus lent des leurs a un Movement supérieur au plus rapide des poursuivants | le plus lent des leurs a un Movement supérieur au plus rapide des poursuivis |

**3. Les Obstacles.** Chaque personnage affronte le sien (`CRB 032 l.101`). Doivent le franchir : tous sans aucun Facteur, la moitié arrondie au supérieur à 1 ou 2, un seul à 3 (`CRB 032 l.103-106`). L'Obstacle se choisit ou se tire au d10 dans l'OBSTACLE TABLE (`CRB 032 l.110`, `l.128-141`) **[au MJ]**.

> « If a Character succeeds with an Astounding Success (6+ SL), they may use their copious free time to grant another Character Advantage on their Test. » — `CRB 032 l.112`

Un objet approprié donne aussi l'Advantage, comme une corde à un Test de Climb ; lesquels est laissé au GM (`CRB 032 l.114`) **[au MJ]**.

**4. L'issue** (`CRB 032 l.118-126`) :

- Quarry, gagné : les personnages s'échappent ;
- Pursuer, gagné : la proie est acculée, « the Quarry cannot immediately escape » (`l.122`) ;
- Quarry, perdu : les personnages sont rattrapés ; ceux qui ont franchi leur Obstacle peuvent s'échapper en abandonnant les autres (`l.124`) ;
- Pursuer, perdu : la proie s'échappe ; ceux qui ont franchi leur Obstacle peuvent continuer seuls, chacun avec une occasion d'attaquer ou d'entraver le plus lent des poursuivis (`l.126`).

**Arbitrages maison** (révisables, #7389), portés par la table `obstacles-de-poursuite` (`src/data/tables.json`) : l'Obstacle se tire toujours au d10 ; chaque Test est à Challenging (+0 SL) ; le temps de reste d'une réussite Stupéfiante va au personnage suivant, à 6 DR comme l'écrit cette règle (`l.112`), quand la table des issues place ce palier à 5 (`CRB 024 l.101`) ; la corde est le seul objet qui donne l'Advantage ; le terrain est celui des milieux du lieu (`src/data/milieux.json`, champ `couvert`), un lieu sans milieu connu ne compte pas, une montagne non plus, ni dense ni ouverte ; « Rocky » de Bon marcheur (`CRB 021 l.628`) est la montagne. Hors d'un combat comme dans un combat, un coureur est en selle quand sa monture est avec lui, et l'attelage court au Mouvement du véhicule en route (`l.81`). Au-delà de la limite de manches du jeu, la proie s'est échappée (#511).

**Au sortir d'un combat** (arbitrages maison, #511 et #7389) : le camp des personnages choisit de poursuivre l'adversaire en fuite ou de le laisser partir ; l'adversaire poursuit toujours ; entre deux camps qu'aucun joueur ne tient, il n'y a pas de poursuite. Une proie acculée ne peut quitter le combat avant la fin du Round suivant (`l.122`). Le départ des poursuivis (`l.124`) et l'élan des poursuivants (`l.126`) sont le choix de chaque personnage qui a franchi son Obstacle ; « the slowest member of the Quarry » (`l.126`) se retrouve alors seul face à ceux qui ont continué. L'occasion unique de chacun est son prochain Turn ; le dernier passé, la proie encore debout et non Empêtrée s'échappe, et d'ici là elle ne quitte pas le combat.

**Hors d'un combat** (arbitrages maison, #7389), les mêmes choix s'offrent : la rencontre qui suit s'ouvre à ceux qui y sont, sans les personnages partis ou restés derrière ; ses adversaires y sont comptés du plus lent au plus rapide. Contre un recherché que ses chasseurs perdent, chacun de ceux qui ont continué joue une fois le Test opposé de la chasse.

**Talents** qui servent une poursuite, au champ `combat.poursuite` de `src/data/talents.json` : Claquer le fouet (`CRB 021 l.161`), Fuite ! (`l.278`), Impitoyable (`l.510`), Cavalier émérite (`l.538`), Bon marcheur (`l.628`) et Nageur endurant (`l.656`).

**Bon marcheur, hors d'une poursuite** : « You ignore all movement penalties when crossing over or through a specified terrain » (`CRB 021 l.628`). Le cœur 5e ne chiffre aucune pénalité de déplacement d'un terrain nommé : la moitié de l'allure est celle des échelles (`CRB 032 l.13`) et de la nage (`CRB 032 l.47`), le terrain accidenté demande un Test au cavalier d'une monture ombrageuse (`CRB 032 l.53`), le -1 SL du terrain difficile est un malus d'attaque (`CRB 036 l.167`), et le voyage laisse l'effet du terrain sans nombre (`CRB 076 l.177`). La phrase n'a donc rien à lever en jeu.

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementpursuits-les-poursuites)

## Foraging — se nourrir en route

> « Once per day, make an Outdoor Survival Test, modified by the harshness of conditions — for instance, Challenging (+0 SL) while travelling through a relatively welcoming section of the Drakwald, but Hard (-2 SL) if traversing a frigid pass through the Grey Mountains. Success rewards a Character with enough food for themselves, along with one other for each SL after the first. » — `CRB 030 l.25`

Le rendement est le même pour la recherche, la chasse et le piégeage. Donnée : `src/data/regles.json › trouver-de-la-nourriture`, variante du cœur 5e, champ `fourrage`.

> « Use of appropriate tools, such as fish hooks or a spear for fishing or a bow for hunting, may reduce the Difficulty by one step, at the GM's discretion. If game is plentiful and the Characters have access to an Animal Trap (page 310), the GM can allow the Set Trap Skill in place of Outdoor Survival. » — `CRB 030 l.27`

Les outils **[au MJ]** : l'arbitrage est la règle optionnelle `fourrage-outils` (`src/data/reglesOptionnelles.json`). Le piège change la Compétence, pas la Difficulté.

Deux Talents nourrissent sans Test leur porteur et un nombre de personnes égal à son Bonus d'Initiative, avec l'équipement voulu : **Fisherman** (`CRB 021 l.270`), près d'une étendue d'eau, et **Hunter's Eye** (`CRB 021 l.324`), en terre giboyeuse et avec le temps voulu. Le Test ordinaire s'y ajoute. L'op `nourrirLesSiens` les joue (`pecheur` et `oeil-du-chasseur`, `src/data/talents.json`) ; les terrains et l'équipement retenus sont des valeurs maison.

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementforaging-se-nourrir-en-route)
