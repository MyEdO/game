# Atlas RAW — Déplacement & Voyage (hors combat)

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Rédigé pour #6551 ; chaque citation est recopiée de `Source/`.

Cette fiche couvre la section **The Dangerous Business of Getting from Here to There** du chapitre *Running the Game* du CRB (`CRB 076 l.142-228`) : routes et rivières, durées de trajet, et les quatre tables d10 de rencontres (**Travelling by Road**, **Travelling by River**, **Fellow Travellers**, **City Life**). Elle couvre aussi le saut, **Leaping** et **How Far, Though?** (`CRB 032 l.21-23`, `l.39`), **Jumping Down** (`CRB 032 l.41-43`) la vitesse d'escalade d'une échelle (`CRB 032 l.13`) et **Pursuits** (`CRB 032 l.79-141`). Le reste de *Getting Around* (`CRB 032`) y est aussi : **Climbing** (`l.13-17`), **Swimming** (`l.47-49`), **Row** et **Sail** (`l.69-77`). **Riding** et **Drive** (`CRB 032 l.53-65`), **Navigation** (`CRB 030 l.9-21`), **Camping** (`CRB 030 l.31`), **Foraging** (`CRB 030 l.23-27`) et les deux Talents qui le complètent ferment la fiche.

Le jeu n'a pas de MJ (AGENTS.md, règle 7) : chaque endroit où le texte s'en remet au GM est marqué **[au MJ]** et reçoit un arbitrage.

## Sommaire

- [Cadre — les dangers du voyage](#cadre--les-dangers-du-voyage)
- [Roads & Rivers](#roads--rivers)
- [Travel Times](#travel-times)
- [Navigation — trouver son chemin](#navigation--trouver-son-chemin)
- [Sights and Sounds of the Empire — quand tirer](#sights-and-sounds-of-the-empire--quand-tirer)
- [TRAVELLING BY ROAD — table d10](#travelling-by-road--table-d10)
- [TRAVELLING BY RIVER — table d10](#travelling-by-river--table-d10)
- [FELLOW TRAVELLERS — table d10](#fellow-travellers--table-d10)
- [CITY LIFE — table d10](#city-life--table-d10)
- [Riding et Drive — monter et conduire](#riding-et-drive--monter-et-conduire)
- [Leaping — le saut](#leaping--le-saut)
- [Jumping Down — chute volontaire](#jumping-down--chute-volontaire)
- [Climbing — la vitesse sur une échelle](#climbing--la-vitesse-sur-une-échelle)
- [Swimming — nager](#swimming--nager)
- [Row et Sail — ramer et tenir la voile](#row-et-sail--ramer-et-tenir-la-voile)
- [Pursuits — les poursuites](#pursuits--les-poursuites)
- [Camping — dormir dehors](#camping--dormir-dehors)
- [Foraging — se nourrir en route](#foraging--se-nourrir-en-route)

---

## Cadre — les dangers du voyage

Voyager dans le Vieux Monde est réputé périlleux, surtout hors des routes fréquentées (`CRB 076 l.144`). La façon de représenter ces dangers est laissée au GM (`CRB 076 l.146`) **[au MJ]** : l'arbitrage est la règle optionnelle `voyage-rencontres-du-jour` (`src/data/reglesOptionnelles.json`, voir [Sights and Sounds](#sights-and-sounds-of-the-empire--quand-tirer)).

> « Roads are generally held to be slightly more dangerous than river travel, but cheaper, though seldom as swift — unless you are trying to travel against the current. » — `CRB 076 l.146`

## Roads & Rivers

### Règle

#### La route › Diligence et bateau

**Barge de voyageurs.** Elle va d'un quai prévu à un autre. Descendre ailleurs demande du bagou et un petit pot-de-vin. (CRB 076 l.156)

**Toute autre destination.** Louer un bateau coûte cher. Monter sur un cargo coûte un gros pot-de-vin. (CRB 076 l.156)

#### La route › Auberges

**Sur les bonnes routes.** Une tous les 25 à 30 km, soit une journée à pied. Ailleurs elles sont rares ou absentes, et il faut camper. (CRB 076 l.154)

### Preuves

Description du réseau (`CRB 076 l.150-156`), sans mécanique chiffrée : routes de commerce plus sûres et mieux patrouillées (`l.150`), compagnies de coches, dont The Four Seasons (`l.152`), auberges tous les quinze à vingt miles sur les meilleures routes, camp au bord de la route ailleurs (`l.154`), barges à passagers entre quais fixés, affrètement ou passage sur un cargo pour le reste (`l.156`).

**Talents de l'équipage**

| Talent | Phrase du livre | Réf |
|---|---|---|
| *Old Salt* | « You count as two boatmen towards the minimum number of crew to pilot an ocean-going vessel. » | `CRB 021 l.452` |
| *Waterman* | « You count as two crewmen towards the minimum number of crew to pilot a river vessel. » | `CRB 021 l.732` |
| *River Guide* | « If you also have the appropriate Lore (Local) Skill, you never need to Test — you are assumed to know a safe route. » | `CRB 021 l.530` |

**Arbitrage maison** (révisable, #7376) : le *Lore (Local)* « approprié » est celui d'une région du lieu ou de la route où l'on navigue (`Region.savoir`) ; un lac compte avec les eaux fluviales.

## Travel Times

### Règle

#### La route › Distance par jour

| Tu voyages | Par jour |
|---|---|
| À pied ou en chariot | 25 km |
| À cheval | 50 km |
| En diligence express, qui change de chevaux en route | 100 km |
| En barge, vers l'aval | 65 km |
| En barge, vers l'amont | 24 km au plus |

(CRB 076 l.175)

**Mauvaise route, mauvais temps, terrain difficile.** Tu avances moins. (CRB 076 l.177)

### Preuves

> « As a rule of thumb, a traveller on foot or in a horse-drawn wagon can cover around 15 miles in a day, while a traveller mounted on a horse can manage around 30. » — `CRB 076 l.175`

| Mode | Distance par jour | Réf |
|---|---|---|
| À pied, chariot attelé | ~15 miles | `CRB 076 l.175` |
| À cheval | ~30 miles | `CRB 076 l.175` |
| Coche express (relais) | ~60 miles | `CRB 076 l.175` |
| Barge, à la descente | ~40 miles | `CRB 076 l.175` |
| Barge, à la remontée | 15 miles au plus | `CRB 076 l.175` |

**Arbitrage maison** (révisable, #6977) : le courant donne 35 % vers l'aval et prend 50 % vers l'amont, ce qui mène la barge, 48 km
par jour en eau morte, à 65 et 24 km (`CRB 076 l.175`), dans le « as much as half » de la barque (`CRB 032 l.69`). Rien sur un canal,
ni sur la Bögen (`CRB 078 l.137`). La surcharge (« overladen with goods », `CRB 032 l.69`) prend 10 % par palier du barème de
`river-navigation.json`, 50 % au plus ; vers l'amont, seule compte la plus grande des deux pertes ; un passage payé n'est jamais
surchargé. Donnée : `src/data/regles.json › courant-des-rivieres`, variante du cœur 5e.

Ces valeurs supposent de bonnes routes ; leur réduction (route, météo, terrain) est laissée à l'appréciation (`CRB 076 l.177`) **[au MJ]**.

## Navigation — trouver son chemin

### Règle

#### La route › Trouver son chemin

**Test d'Orientation, un par jour de voyage.** Réussi : la journée se passe sans incident. Raté : des ennuis, au choix du MJ. (CRB 030 l.9)

| Difficulté | Le trajet |
|---|---|
| +6 DR | Une promenade du soir par beau temps, sur un chemin fréquenté |
| +4 DR | Une petite colline à pied, ou la ville voisine à cheval |
| +2 DR | Une journée en terrain dégagé, ou dans une forêt dont tu as la carte ou un Savoir local |
| +0 DR | Deux jours vers un lieu connu de nom, ou un court trajet sur un fleuve fréquenté |
| −1 DR | De nuit et en hâte sur de petites routes, ou à travers des collines sans chemin |
| −2 DR | Une lande marécageuse, ou un fleuve à rapides et à rochers cachés |
| −3 DR | Une jungle presque sans vivres, ou des heures dans une caverne sans lumière |

(CRB 030 l.13-21)

### Preuves

> « Depending on the distance to be covered and the circumstances at hand, trekking through the wilds could be as simple as making a single roll before arriving at the intended destination, or the journey may take up an entire session by itself. A single Navigation Test is sufficient for each day's travel, with a Difficulty determined by the weather conditions, whether or not there is a road or river to follow, and if the Characters have a map or are otherwise familiar with the region. Success means that day's travel concludes without much incident, while failure implies as many challenges and complications as the GM wishes to impose — some advice is provided in **Chapter 9: GM's Guide**. » — `CRB 030 l.9`

Table EXAMPLE NAVIGATION DIFFICULTIES : `CRB 030 l.13-21`.

---

## Sights and Sounds of the Empire — quand tirer

### Règle

#### En chemin › Rencontres sur la route

Table : effectTables/rencontres-de-route <!-- 5e -->

#### En chemin › Rencontres sur le fleuve

Table : effectTables/rencontres-de-riviere <!-- 5e -->

#### En chemin › Compagnons de route

Table : effectTables/compagnons-de-route <!-- 5e -->

#### En chemin › Rencontres en ville

Table : effectTables/vie-urbaine <!-- 5e -->

### Preuves

> « You may roll on the following tables to randomly determine what your Player Characters encounter while travelling by road or river, or while traversing a city. » — `CRB 076 l.183`

Le livre ne fixe ni cadence ni probabilité de rencontre, et permet de choisir au lieu de tirer (`CRB 076 l.183`) **[au MJ]**. Arbitrage : règle optionnelle `voyage-rencontres-du-jour` (valeur `maison`) — un d10 par jour de trajet sur la face de la route ; la rencontre se tire sur la table du lieu traversé (route ou rivière).

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementsights-and-sounds-of-the-empire-quand-tirer)

## TRAVELLING BY ROAD — table d10

Table `CRB 076 l.158-171`, donnée `src/data/tables.json › rencontres-de-route` (lieu `route`). Chaque rangée est une description d'ambiance, sans Test ni effet chiffré **[au MJ]**, sauf la rangée 5 qui renvoie à une autre table. Arbitrage : la suite de chaque rangée, valeur `maison` de la donnée.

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

Table `CRB 076 l.185-198`, donnée `src/data/tables.json › rencontres-de-riviere` (lieu `riviere`). Descriptions d'ambiance, sans Test ni effet chiffré **[au MJ]**, sauf la rangée 5. Arbitrage : la suite de chaque rangée, valeur `maison` de la donnée.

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

Table `CRB 076 l.200-213`, donnée `src/data/tables.json › compagnons-de-route`, atteinte par la rangée 5 des deux tables précédentes. Chaque rangée décrit des voyageurs et leur attitude possible (« may share gossip », « may question »), sans Test ni effet chiffré **[au MJ]**. Arbitrage : la suite de chaque rangée, valeur `maison` de la donnée.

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

## Riding et Drive — monter et conduire

### Règle

#### En selle › Quand faire un Test

**Aucun Test** pour avancer si tu as au moins une Augmentation dans la Compétence. Tu utilises le Mouvement de ta monture. (CRB 032 l.7, CRB 032 l.53)

**Test de Chevaucher** sur un terrain difficile, ou pour passer un gué avec une bête craintive. Ce sont en général tes Compétences qui comptent, pas celles de la monture. (CRB 032 l.53)

**Un geste acrobatique en selle.** Utilise la Compétence du geste ou Chevaucher, la plus basse des deux. (CRB 032 l.53)

**Raté.** Le plus souvent, tu tombes de 2 mètres. (CRB 032 l.53)

#### Conduire › Quand faire un Test pour conduire

**Test de Conduite d'attelage** pour aller plus vite que le véhicule ne le permet, rouler alors qu'il est abîmé, ou poursuivre quelqu'un. (CRB 032 l.63)

**Vitesse.** Le Mouvement des bêtes qui le tirent. (CRB 032 l.63)

**S'arrêter.** Le véhicule roule encore d'autant de mètres que son Mouvement après que tu as tiré les rênes. (CRB 032 l.63)

**Accident.** Bêtes, véhicule et passagers comptent une chute de la moitié de la distance parcourue au dernier Tour. (CRB 032 l.63)

#### Conduire › Réparer un véhicule

**Le remettre en état.** Test du Métier adapté. Soins aux animaux pour les bêtes. (CRB 032 l.65)

#### Prix et charge › Animaux et véhicules

| À vendre | Prix | Porte | Disponibilité |
|---|---|---|---|
| Mule | 10 CO | 14 Enc | Commune |
| Poney | 40 CO | 14 Enc | Commune |
| Cheval de trait | 20 CO | 20 Enc | Commune |
| Cheval de selle | 60 CO | 16 Enc | Commune |
| Cheval de guerre léger | 150 CO | 18 Enc | Commune |
| Destrier | 600 CO | 20 Enc | Limitée |
| Selle et harnais, 4 Enc | 6 CO | | Commune |
| Charrette, un conducteur et une bête | 20 CO | 25 Enc | Commune |
| Chariot, un conducteur et deux chevaux | 75 CO | 30 Enc | Commune |
| Diligence, deux conducteurs et quatre chevaux | 150 CO | 80 Enc | Rare |
| Chien de chasse | 2 CO | | Rare |
| Pigeon voyageur, 1 Enc | 1 pistole | | Limitée |
| Poulet, 1 Enc | 5 sous | | Commune |

(CRB 094 l.9-29, CRB 094 l.31, CRB 094 l.33, CRB 094 l.43)

### Preuves

> « No Test is required for most kinds of movement. If you want something on the other side of a room, you can simply go get it. Equally, so long as you have at least one Advance in an appropriate Ride or Drive skill, handling a mount or vehicle under normal conditions does not require the use of any dice. » — `CRB 032 l.7`

> « When riding a Mount in most conditions, simply replace your Movement speed with your mount's. Tests are required only in difficult circumstances, such as traversing rough terrain or fording a river on a skittish horse. Most Tests should use the rider's Skills rather than the mount's. Unusual actions taken while mounted, such as leaping from the back of a horse onto a wagon or pulling an ally onto your mount at full gallop, use either the appropriate Skill for that action or the Ride Skill, whichever is lower. Failure usually results in Falling (page 169), typically for a distance of 2 yards — about the height of a horse. » — `CRB 032 l.53`

> « For more on mounts in combat, see page 168. Mounts that do not have the *Trained (War)* Trait are worse than useless in combat. Apply Disadvantage to every Test involving them, and most likely they will simply flee regardless of the rider's wishes. » — `CRB 032 l.55`

> « More complex rules for vehicles can be found in various supplements, but the following rules are more than sufficient for most circumstances. » — `CRB 032 l.59`

> « Carts, wagons, steam tanks, and odd dwarfish contraptions rely upon the Drive Skill. Tests are required only to push a vehicle beyond the speeds it was designed for, to keep a damaged vehicle moving, or to engage in thrilling **Pursuits**. Vehicle speeds vary widely, but their Movement is generally the same as that of the animals that haul it. Vehicles cannot stop instantly, and most continue travelling a distance equal to their Movement in yards even after their driver has pulled upon the reins. Ensuing crashes are dangerous for beast, vehicle, and passengers, and should be treated as Falling (page 169) a distance equal to half that travelled on the vehicle's last Turn. » — `CRB 032 l.63`

> « Vehicles can be repaired with a use of the appropriate Trade Skill (page 114), while Animal Care is used to tend to its draught animals. » — `CRB 032 l.65`

Prix des animaux et des véhicules : `CRB 094 l.7-43`.

---

## Leaping — le saut

### Règle

#### Bouger › Sauter

**Test d'Athlétisme, ou de Représentation (Acrobatie) si tu décris tes acrobaties.** Réussi : avec un bon élan, environ ton Mouvement en mètres. Chaque DR après le premier allonge le saut, jusqu'à deux fois cette distance en plus. (CRB 032 l.21, CRB 032 l.39)

**Difficulté.** Plus dure avec un Mouvement de 3 ou moins, plus facile à partir de 5. (CRB 032 l.23)

**Raté.** Tu tombes. Sur un Échec Marginal, quelqu'un peut encore te rattraper. (CRB 032 l.21)

**En combat.** Un saut qui demande un Test prend aussi ton Action. (CRB 034 l.17)

### Preuves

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

La Marginal Failure (-0 SL) laisse à un allié au contact du départ ou de l'arrivée une chance de rattraper le sauteur (`CRB 032 l.21`). **[au MJ]** : le livre ne nomme pas le Test, valeur maison au champ `rattrapage` de la règle.

Donnée : `src/data/regles.json › saut`, variante du cœur 5e (Tests `avec-elan` et `sans-elan`, champ `sautAuMouvement`) ; `src/data/actions.json › saut`.

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementleaping-le-saut)

## Jumping Down — chute volontaire

### Règle

#### Quand ça tourne mal › Tomber

**Sauter exprès vers le bas.** Test d'Athlétisme (+0 DR). Réussi : compte 1 mètre de chute en moins, et 1 de plus par DR après le premier. À 0 mètre, aucun Dégât. (CRB 032 l.43)

**Talent Chat de gouttière.** Toute chute compte comme un saut voulu, avec Avantage au Test d'Athlétisme. (CRB 021 l.109)

### Preuves

> « When jumping down, make a **Challenging (+0 SL) Athletics** Test. If you succeed, reduce the effective distance of the fall by one yard, and one more for each SL after the first. If this reduces the effective distance to zero, you suffer no damage at all, landing with a graceful roll. » — `CRB 032 l.43`

La chute réduite se résout ensuite par **Falling** ([combat.md](combat.md#falling--la-chute)). Donnée : `src/data/regles.json › chute`, variante du cœur 5e (Test `tenter`, champ `reductionDeChute`).

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementjumping-down-chute-volontaire)

## Climbing — la vitesse sur une échelle

### Règle

#### Bouger › Grimper

**Une échelle ou une surface aussi facile.** Aucun Test, à la moitié de ta vitesse, même avec une arme à une main. (CRB 032 l.13)

**Plus vite.** Avec ton Action, Test d'Escalade (+2 DR) : Mouvement + DR mètres de plus. (CRB 032 l.13)

**Une paroi avec des prises.** Il faut tes deux mains et ton Action. Test d'Escalade, à la Difficulté que fixe le MJ : tu montes ou descends de la moitié de ton Mouvement + DR, en mètres. (CRB 032 l.15, CRB 032 l.17)

**Une paroi trop lisse.** Il faut le Talent Grimpeur. (CRB 032 l.17)

### Preuves

> « Ascending a well-made ladder, even while holding a one-handed weapon, does not require a Test. You move at half rate up or down ladders or other easily climbed surfaces. » — `CRB 032 l.13`

**Lecture maison révisable** (#6790) : « half rate » est la moitié de la **Walk** movement, pas de la Run ; l'exemple du même passage fait gravir Movement + SL yards à qui dépense son Action. Un personnage de Movement 4 gravit donc 4 yards de tout son Move.

> « If you want to climb more quickly, spend your Action to make an **Average**  **(+2 SL) Climb** Test. You will Climb an extra Movement + SL yards. » — `CRB 032 l.13`

> « If both hands are free, you can climb other surfaces with suitable handholds with a Climb Test using your Action for the Turn. You ascend or descend at a rate of ½ Movement + SL in yards. » — `CRB 032 l.15`

**[au MJ]** La Difficulté d'une paroi est celle que sa scène lui donne, et certaines exigent le Talent *Scale Sheer Surface* (`CRB 032 l.17`).

**Lecture maison révisable** (#6977) : le Test de l'échelle donne sa distance réussi ou raté, un SL négatif la raccourcit jusqu'à 0.

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementclimbing-la-vitesse-sur-une-echelle)

## Swimming — nager

### Règle

#### Bouger › Nager

**Avec une seule Augmentation en Natation.** Tu te maintiens à flot sans Test. Sans elle, tu te noies tout de suite en eau profonde. (CRB 032 l.47)

**Vitesse.** La moitié de ton Mouvement. Un Test de Natation te fait aller plus loin, comme Athlétisme à la course. (CRB 032 l.47)

**Sous l'eau.** Natation remplace en général Athlétisme et Esquive. (CRB 032 l.47)

**Sauver quelqu'un qui se noie.** Test de Natation (−1 DR) s'il réussit un Test de Calme. Sinon, Test opposé : ta Natation contre sa Force. (CRB 032 l.49)

### Preuves

> « A single Advance in Swim is enough to tread water without making a Test — without it, you immediately begin Drowning (page 169) in deep water. You can swim at half your Movement Speed, and a Swim Test can increase the distance covered in the same way as Athletics can when Running (page 163), and generally is used in place of Athletics and Dodge when submerged in water. » — `CRB 032 l.47`

> « Rescuing someone who is drowning requires a **Difficult (-1 SL) Swim** Test, so long as the victim passes a Cool Test. If they don't, your Swim Test is Opposed by their Strength, regardless of their wishes. » — `CRB 032 l.49`

**Lectures maison révisables** (#6977) : le livre ne chiffre ni le Cool Test de la victime ni sa résistance, tous deux **Challenging (+0 SL)** ; une victime inconsciente ne se débat pas. Secourue, elle gagne la rive que touche son sauveteur, sinon elle reprend son souffle pour le Round. En selle, le sauveteur prend la plus basse de Swim et de Ride, et son échec le fait tomber (`CRB 032 l.53`). En voyage, le groupe entre dans l'eau quand chacun de ses membres valides sait nager.

Donnée : `src/data/regles.json › nage`, dont le sauvetage est dans la variante du cœur 5e ; `src/data/actions.json › sauvetage-d-un-noye`.

---

## Row et Sail — ramer et tenir la voile

### Règle

#### Avancer › Ramer ou tenir la voile

**Une barque.** Mouvement de 4. Jusqu'à moitié moins en remontant le courant ou trop chargée, jusqu'à moitié plus avec le courant. (CRB 032 l.69)

**Ramer plus vite.** Test de Ramer (+0 DR) : 1 de Mouvement en plus, 2 sur un Succès Stupéfiant. Tu gagnes 1 État Exténué. (CRB 032 l.69)

**Ramer sans Test** le reste du temps, sauf passage difficile ou obstacle. (CRB 032 l.69)

**À la voile.** Une seule Augmentation en Voile suffit pour les tâches ordinaires. Test de Voile par gros temps, devant un obstacle imprévu, ou s'il manque du monde sur un grand navire. (CRB 032 l.73)

**Barque contre voilier.** Avec un vent au moins modéré, le voilier gagne toute poursuite sans Test. (CRB 032 l.75)

**Un nœud, ou ligoter quelqu'un.** Voile marche aussi. (CRB 032 l.77)

### Preuves

> « Fishing from the deck of a humble rowboat has saved more than one Reikland village from starvation. Rowboats are slow, reliable, and ubiquitous. They have an effective movement of 4, reduced by as much as half while heading upriver or while overladen with goods, and increased by a similar amount when travelling with a current. A **Challenging (+0 SL) Row** Test can increase the speed by 1, or 2 on an **Astounding Success (+5 SL)**, but leaves the rower *Fatigued*. Otherwise, Row Tests are only required to navigate difficult sections of a river or other obstacle. » — `CRB 032 l.69`

> « Sailing ships ply the seas of the Old World, most engaged in trade or exploration. A few of the Empire's rivers are large enough to accommodate sailing vessels, including the mighty Reik and Talabec Rivers. A single Advance in the Sail Skill is enough to manage ordinary duties without a Test, while rough conditions, unexpected obstacles, or insufficient crew for a larger vessel require a Sail Test with a Difficulty determined by the circumstances. » — `CRB 032 l.73`

> « The speed of sailing vessels depends largely on the wind, but in even moderate conditions they can easily outrun a simple rowboat, even if tacking into the wind, automatically winning any Pursuit. » — `CRB 032 l.75`

> « Sail can also be used to tie various knots that can restrain others, come free with the right tug, and other inventive uses. » — `CRB 032 l.77`

**Lecture maison révisable** (#6977) : forcer la rame se commande au départ d'une descente à l'aviron ; le Test se joue chaque jour où le bateau ne dérive pas, avant la Navigation, et le Mouvement gagné vaut pour les heures de route du jour.

Donnée : `src/data/regles.json › forcer-la-rame`.

---

## Pursuits — les poursuites

### Règle

#### La poursuite › La jouer

1. **Le poursuivant au plus haut Mouvement** et **le fuyard au plus bas Mouvement** font un Test opposé : Athlétisme, Conduite d'attelage, Chevaucher ou Natation. En selle ou en véhicule, compte le Mouvement de la monture. (CRB 032 l.81)
2. **6 DR d'écart ou plus** : la poursuite est gagnée. (CRB 032 l.83)
3. **Sinon, comptez vos atouts**, un pour chacun : vous avez gagné le Test ; le terrain vous sert, dense pour fuir ou ouvert pour poursuivre ; votre plus lent va plus vite que leur plus rapide. (CRB 032 l.93, CRB 032 l.94, CRB 032 l.95, CRB 032 l.99)
4. **Chaque Personnage affronte un obstacle.** Il faut qu'assez d'entre vous le passent : (CRB 032 l.101)

| Vos atouts | Obstacles à passer |
|---|---|
| 0 | Tous |
| 1–2 | La moitié du groupe, arrondie au supérieur |
| 3 | Un seul |

(CRB 032 l.103-106)

- **Le plus lent d'un camp va deux fois plus vite** que le plus rapide de l'autre : son camp gagne d'office. (CRB 032 l.83)
- **Entre joueurs** : un seul Test opposé suffit. (CRB 032 l.87)

#### La poursuite › Passer un obstacle

**Le MJ le choisit, ou lance 1d10** : (CRB 032 l.110)

| 1d10 | Obstacle | Test, par exemple |
|---|---|---|
| 1 | Un chariot renversé, marchandises partout | Athlétisme pour sauter, Esquive pour l'éviter |
| 2 | Un garde trop curieux | Charme ou Intimidation |
| 3 | Un bassin, un canal ou un ruisseau, jusqu'à la poitrine | Natation pour plonger, Athlétisme pour sauter |
| 4 | Un passant hargneux ou une bête affolée | Esquive ou Corps à corps |
| 5 | Un sol boueux ou une foule serrée | Athlétisme ou Résistance pour forcer, Intimidation pour ouvrir la voie |
| 6 | Un long terrain découvert | Athlétisme, Conduite d'attelage ou Chevaucher |
| 7 | Une ruelle sombre ou un feuillage épais | Discrétion pour se cacher, Pistage pour suivre |
| 8 | Un nid-de-poule ou une racine | Résistance, ou Emprise sur les animaux pour la monture |
| 9 | Il faut passer par les toits ou les arbres | Athlétisme pour sauter, Escalade |
| 10 | Un dédale de ruelles ou de ravins | Perception pour les revoir, Orientation pour ne pas te perdre |

(CRB 032 l.130-141)

- **6 DR ou plus** : tu donnes un Avantage au Test d'un autre Personnage. (CRB 032 l.112)
- **Une possession qui aide**, comme une corde pour grimper, donne un Avantage. Le MJ a le dernier mot. (CRB 032 l.114)

#### La poursuite › L'issue

- **Vous fuyez et gagnez** : vous leur échappez. (CRB 032 l.120)
- **Vous fuyez et perdez** : ils vous coincent. Qui a passé son obstacle peut s'enfuir, et laisser les autres. (CRB 032 l.124)
- **Vous poursuivez et gagnez** : vous les coincez, et ils ne peuvent pas s'enfuir aussitôt. (CRB 032 l.122)
- **Vous poursuivez et perdez** : ils s'échappent, et laissent peut-être des indices. Qui a passé son obstacle peut continuer seul, avec une occasion d'attaquer ou de retenir le plus lent. (CRB 032 l.126)

### Preuves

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
- Pursuer, gagné : la proie est acculée et ne peut pas s'échapper aussitôt (`l.122`) ;
- Quarry, perdu : les personnages sont rattrapés ; ceux qui ont franchi leur Obstacle peuvent s'échapper en abandonnant les autres (`l.124`) ;
- Pursuer, perdu : la proie s'échappe ; ceux qui ont franchi leur Obstacle peuvent continuer seuls, chacun avec une occasion d'attaquer ou d'entraver le plus lent des poursuivis (`l.126`).

**Arbitrages maison** (révisables, #7389), portés par la table `obstacles-de-poursuite` (`src/data/tables.json`) : l'Obstacle se tire toujours au d10 ; chaque Test est à Challenging (+0 SL) ; le temps de reste d'une réussite Stupéfiante va au personnage suivant, à 6 DR comme l'écrit cette règle (`l.112`), quand la table des issues place ce palier à 5 (`CRB 024 l.101`) ; la corde est le seul objet qui donne l'Advantage ; le terrain est celui des milieux du lieu (`src/data/milieux.json`, champ `couvert`), un lieu sans milieu connu ne compte pas, une montagne non plus, ni dense ni ouverte ; « Rocky » de Bon marcheur (`CRB 021 l.628`) est la montagne. Hors d'un combat comme dans un combat, un coureur est en selle quand sa monture est avec lui, et l'attelage court au Mouvement du véhicule en route (`l.81`). Au-delà de la limite de manches du jeu, la proie s'est échappée (#511).

**Au sortir d'un combat** (arbitrages maison, #511 et #7389) : le camp des personnages choisit de poursuivre l'adversaire en fuite ou de le laisser partir ; l'adversaire poursuit toujours ; entre deux camps qu'aucun joueur ne tient, il n'y a pas de poursuite. Une proie acculée ne peut quitter le combat avant la fin du Round suivant (`l.122`). Le départ des poursuivis (`l.124`) et l'élan des poursuivants (`l.126`) sont le choix de chaque personnage qui a franchi son Obstacle ; « the slowest member of the Quarry » (`l.126`) se retrouve alors seul face à ceux qui ont continué. L'occasion unique de chacun est son prochain Turn ; le dernier passé, la proie encore debout et non Empêtrée s'échappe, et d'ici là elle ne quitte pas le combat.

**Hors d'un combat** (arbitrages maison, #7389), les mêmes choix s'offrent : la rencontre qui suit s'ouvre à ceux qui y sont, sans les personnages partis ou restés derrière ; ses adversaires y sont comptés du plus lent au plus rapide. Contre un recherché que ses chasseurs perdent, chacun de ceux qui ont continué joue une fois le Test opposé de la chasse.

**Talents** qui servent une poursuite, au champ `combat.poursuite` de `src/data/talents.json` : Claquer le fouet (`CRB 021 l.161`), Fuite ! (`l.278`), Impitoyable (`l.510`), Cavalier émérite (`l.538`), Bon marcheur (`l.628`) et Nageur endurant (`l.656`).

**Bon marcheur, hors d'une poursuite** : « You ignore all movement penalties when crossing over or through a specified terrain » (`CRB 021 l.628`). Le cœur 5e ne chiffre aucune pénalité de déplacement d'un terrain nommé : la moitié de l'allure est celle des échelles (`CRB 032 l.13`) et de la nage (`CRB 032 l.47`), le terrain accidenté demande un Test au cavalier d'une monture ombrageuse (`CRB 032 l.53`), le -1 SL du terrain difficile est un malus d'attaque (`CRB 036 l.167`), et le voyage laisse l'effet du terrain sans nombre (`CRB 076 l.177`). La phrase n'a donc rien à lever en jeu.

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementpursuits-les-poursuites)

## Camping — dormir dehors

### Règle

#### Dormir dehors › Camper

**Sans préparation ni matériel.** 1 État Exténué par jour, et tu risques le froid. (CRB 030 l.31)

**Trouver un bon endroit, avec de l'eau et un abri.** Test de Survie en extérieur : +0 DR près d'une route fréquentée par beau temps, −3 DR dans un marais après une crue. (CRB 030 l.31)

**Des DR en trop.** Ton camp est plus difficile à trouver, ou il compense une tente ou un sac de couchage qui manque. (CRB 030 l.31)

### Preuves

> « Characters sleeping outdoors without preparation or supplies suffer a *Fatigued* Condition each day, along with risking the effects of Exposure (page 170). Finding a suitable location for a camp, with shelter and a source of water, requires an Outdoor Survival Test, modified by how hospitable the locale is — Challenging (+ 0 SL) along a well travelled route in fine weather, or Very Hard (-3 SL) in a sodden salt marsh in the wake of a momentous flood. Additional SL can make your camp harder for others to find, or compensate for the lack of proper equipment, like a tent or bed roll. » — `CRB 030 l.31`

Donnée : `src/data/regles.json › camper`, variante du cœur 5e, champ `camp`. Le livre ne dit ni comment la rudesse des lieux se lit au jeu, ni combien de DR compensent une tente **[au MJ]** : les deux valeurs sont maison, à la donnée. Le Test du camp ne nourrit personne ; la cueillette (`CRB 030 l.25`) est un autre Test, une fois par jour et par personne.

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementcamping-dormir-dehors)

---

## Foraging — se nourrir en route

### Règle

#### Dormir dehors › Trouver à manger

**Test de Survie en extérieur, une fois par jour.** +0 DR dans une région accueillante, −2 DR dans un col gelé. Réussi : à manger pour toi, et pour une personne de plus par DR après le premier. (CRB 030 l.25)

**Avec des hameçons, une lance ou un arc.** Le MJ peut baisser la Difficulté d'un cran. (CRB 030 l.27)

**Avec un piège à animaux, en pays giboyeux.** Le MJ peut accepter un Test de Piégeage à la place. (CRB 030 l.27)

**Talent Œil du chasseur ou Pêcheur.** Sans Test, tu te nourris, toi et autant de personnes que ton Bonus d'Initiative. Il te faut l'équipement, et du temps en pays giboyeux pour l'un, assez d'eau pour l'autre. (CRB 021 l.324, CRB 021 l.270)

### Preuves

> « Once per day, make an Outdoor Survival Test, modified by the harshness of conditions — for instance, Challenging (+0 SL) while travelling through a relatively welcoming section of the Drakwald, but Hard (-2 SL) if traversing a frigid pass through the Grey Mountains. Success rewards a Character with enough food for themselves, along with one other for each SL after the first. » — `CRB 030 l.25`

Le rendement est le même pour la recherche, la chasse et le piégeage. Donnée : `src/data/regles.json › trouver-de-la-nourriture`, variante du cœur 5e, champ `fourrage`.

> « Use of appropriate tools, such as fish hooks or a spear for fishing or a bow for hunting, may reduce the Difficulty by one step, at the GM's discretion. If game is plentiful and the Characters have access to an Animal Trap (page 310), the GM can allow the Set Trap Skill in place of Outdoor Survival. » — `CRB 030 l.27`

Les outils **[au MJ]** : l'arbitrage est la règle optionnelle `fourrage-outils` (`src/data/reglesOptionnelles.json`). Le piège change la Compétence, pas la Difficulté.

Deux Talents nourrissent sans Test leur porteur et un nombre de personnes égal à son Bonus d'Initiative, avec l'équipement voulu : **Fisherman** (`CRB 021 l.270`), près d'une étendue d'eau, et **Hunter's Eye** (`CRB 021 l.324`), en terre giboyeuse et avec le temps voulu. Le Test ordinaire s'y ajoute. L'op `nourrirLesSiens` les joue (`pecheur` et `oeil-du-chasseur`, `src/data/talents.json`) ; les terrains et l'équipement retenus sont des valeurs maison.

**Implémente :** [État calculé](../implemente.generated.md#5edeplacementforaging-se-nourrir-en-route)
