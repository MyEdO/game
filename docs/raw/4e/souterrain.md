# Atlas RAW — Sous terre : trajet, combat, effondrement (Lords of Stone and Steel)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> ⚠️ Agent-généré + vérifié (passe adversariale). Chaque champ **Implémente** référence
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Étapes d'un trajet souterrain](#étapes-dun-trajet-souterrain)
- [État des galeries](#état-des-galeries)
- [Activités sous terre](#activités-sous-terre)
- [Rencontres sous terre](#rencontres-sous-terre)
- [Combattre à l'étroit](#combattre-à-létroit)
- [Voir sous terre](#voir-sous-terre)
- [Porter la seule lumière](#porter-la-seule-lumière)
- [Intégrité et risque d'instabilité](#intégrité-et-risque-dinstabilité)
- [Éboulement, effondrement, dégagement](#éboulement-effondrement-dégagement)
- [Activité : creuser un tunnel](#activité--creuser-un-tunnel)

---

## Étapes d'un trajet souterrain

**Sources RAW :** `LSS 34 l.5-17`

- Un trajet souterrain (*delve*) relie deux lieux. Chaque Étape tire son état de galerie, puis joue ses Activités et ses Rencontres.
- Nombre d'Étapes : au MJ, sur la base d'une journée de route de 8 heures, environ 13 miles (21 km). Exemples : 12 de Karak Azgaraz à Karak Norn, 20 de Karak Norn à Karak Hirn, 25 de Karaz-a-Karak à Barak Varr, 50 de Karak Kadrin à Karak Azul, 95 pour la route de Kislev.
- Au départ, un Test d'**Orientation Intermédiaire (+0)** réussi retire 1 Étape (minimum 1).

> **Verbatim** (`LSS 34 l.9`) : « At the start of a delve, one Character can make a **Challenging (+0) Navigation** Test, with a +2 SL bonus if they have a decent map. If they succeed, reduce the number of Stages by 1, to a minimum of 1. »

**Lectures :** une Étape vaut une journée de route. Le bonus d'une carte est de +20 (`LSS 36 l.33`), sans cumul avec le +2 DR de `LSS 34 l.9` : le Test ne rend que réussite ou échec.

**Implémente :** [État calculé](../implemente.generated.md#4esouterrainetapes-d-un-trajet-souterrain)

**Voir aussi :** [Système par Étapes (EDOC — optionnel)](deplacement.md#système-par-étapes-edoc--optionnel), [Expédition dans la jungle : Étapes](lustrie.md#expédition-dans-la-jungle--étapes)

---

## État des galeries

**Sources RAW :** `LSS 35 l.5-29` (table) · `LSS 35 l.31-83` (effets)

L'état se tire à 1d10 au début de chaque Étape, dans la colonne de la région traversée, et vaut jusqu'à l'Étape suivante.

| État | Ungdrin Ankor | Frontière naine | Galeries de l'effroi | Visibilité suggérée | Intégrité suggérée |
|---|:---:|:---:|:---:|---|---|
| *Patrolled* | 1-2 | 1 | — | *Illuminated* | *Rock Solid* |
| *Maintained* | 3-4 | 2-3 | 1 | *Distant Light* | *Rock Solid* |
| *Deserted* | 5-6 | 4-5 | 2-4 | *Pitch Black* | *Weathered* |
| *Crumbling* | 7-8 | 6-7 | 5-7 | *Distant Light* | *Flimsy* |
| *Occupied* | 9-10 | 8-10 | 8-10 | *Distant Light* | *Weathered* |

- **Patrolled** : +10 aux Tests de l'Activité *Make Camp*, l'Activité *Recuperate* est ouverte ; la Rencontre se tire deux fois et les joueurs choisissent (l.35). Croiser ou éviter une patrouille est laissé au MJ (l.37).
- **Maintained** : l'Activité *Recuperate* est ouverte (l.45).
- **Deserted** : +1 DR aux Tests de Perception fondés sur l'ouïe, −1 DR aux Tests de Calme (l.55).
- **Crumbling** : un par un, chaque Personnage passe un Test d'**Athlétisme Intermédiaire (+0)** ; en échec, il choisit entre un État *Exténué* et l'instabilité du lieu (l.65).
- **Occupied** : chaque Personnage passe un Test de **Discrétion (Souterrains) Accessible (+20)**. Tous réussissent : rien. Un seul échoue : poursuite, à une Distance de 2, +1 par Personnage qui a réussi (l.75-77).

> **Verbatim** (`LSS 35 l.65`) : « Each Character that fails must choose: either they gain a *Fatigued* Condition, or the tunnel's Instability Rating is increased by 2. Each time the Instability Rating increases, the GM makes an Instability roll as normal. »
> **Verbatim** (`LSS 35 l.27`) : « Use Tunnel Conditions/Delving Encounters for underground Stages, and Weather/regular Encounters for overground Stages. »

**Lectures :** la colonne est celle de la région de la route. L'« Instability Rating » est ce que l'Intégrité ajoute au jet (`LSS 38 l.94`) : le +2 s'y ajoute, et le jet qui suit lit la première ligne de la table des risques. Un éboulement en route frappe le seul héros qui passe.

**Implémente :** [État calculé](../implemente.generated.md#4esouterrainetat-des-galeries)

**Voir aussi :** [Intégrité et risque d'instabilité](#intégrité-et-risque-dinstabilité)

---

## Activités sous terre

**Sources RAW :** `LSS 36 l.5-39`

Chaque Personnage tente une Activité par Étape. Un Test d'Activité raté donne un État *Exténué*, qui ne part qu'à la fin du trajet ou par *Make Camp* (`LSS 36 l.9`).

| Activité | Test | Réussite | Réf |
|---|---|---|---|
| *Find Water* | Survie en extérieur Intermédiaire (+0) | l'eau d'autant de compagnons pour 1 + DR jours | l.13-15 |
| *Keep Watch* | Perception Intermédiaire (+0) | personne n'est *Surpris* jusqu'à l'Étape suivante ; +20 contre *Lurking Danger* | l.19-21 |
| *Make Camp* | Guérison ou Survie en extérieur Intermédiaire (+0) | retire 1 *Exténué*, plus un par DR ; ou les soins usuels de Guérison | l.25-27 |
| *Map the Route* | Métier (Cartographe) Intermédiaire (+0) ou Art (Dessin) Complexe (−10), à chaque Étape | une carte du trajet : +20 au Test du départ ; vendue 1 CO, 3 CO et plus si embellie | l.31-33 |
| *Recuperate* | aucun | par jour, des Blessures en plus à hauteur du Bonus d'Endurance ; galerie *Patrolled* ou *Maintained*, sans État *Exténué* | l.37-39 |

> **Verbatim** (`LSS 36 l.9`) : « Any *Fatigued* Conditions gained as part of a delve cannot usually be removed until the delve is complete, or a Character succeeds on the *Make Camp* Endeavour. »

**Implémente :** [État calculé](../implemente.generated.md#4esouterrainactivites-sous-terre)

---

## Rencontres sous terre

**Sources RAW :** `LSS 37 l.5-22`

À chaque Étape, 1d10 : sur 8 et plus, 2d10 sur la table.

| 2d10 | Rencontre | Règle |
|:---:|---|---|
| 2 | *Forgotten Evil* | Résistance Intermédiaire (+0) contre une Exposition modérée à la Corruption |
| 3-4 | *Congestion* | déblayer, Résistance Intermédiaire (+0) ou *Exténué* ; ou contourner, +1 Étape |
| 5-6 | *Lurking Danger* | Esquive Intermédiaire (+0) ou 8 Dégâts à une Localisation au hasard ; +20 si l'on a veillé |
| 7-8 | *Rough March* | Résistance ou Survie en extérieur Accessible (+20) ou *Exténué* |
| 9-12 | *Turned Around* | un Personnage : Orientation ou Signes secrets (Mineur) Intermédiaire (+0), sinon +1 Étape |
| 13-14 | *Poisoned Earth* | Résistance Complexe (−10) ou 1 Blessure, plus une par DR négatif |
| 15-16 | *Yawning Pit* | Escalade Accessible (+20) ou un objet de valeur perdu |
| 17-18 | *Optional Detour* | +1 Étape, puis Savoir (Géologie) ou Orientation Accessible (+20) : une trouvaille |
| 19 | *Archaeological Remains* | enterrer les morts, ou Évaluation Accessible (+20) pour les fouiller |
| 20 | *Shortcut* | Orientation ou Signes secrets (Mineur) Accessible (+20) : l'Étape suivante est sautée |

> **Verbatim** (`LSS 37 l.5`) : « Every time the Characters undertake a Stage, the GM should roll 1d10. On an 8+, something unexpected has occurred. »

**Lecture :** cette Rencontre tient lieu du dé de péripétie du jour (`LDB 51 l.208`), jamais les deux (`LSS 37 l.7`).

**Implémente :** [État calculé](../implemente.generated.md#4esouterrainrencontres-sous-terre)

---

## Combattre à l'étroit

**Sources RAW :** `LSS 38 l.7-31`

| Espace | Taille Moyenne | Plus grand | Plus petit |
|---|---|---|---|
| Boyau (*Rathole*) | rampe : *À Terre* volontaire, en action gratuite, tant que le plafond est bas | n'entre pas | passe normalement |
| Passage bas (*Underpass*) | marche normalement, −10 aux Tests de déplacement | *À Terre* volontaire, en action gratuite | passe normalement, sans malus |
| Grande caverne (*Grand Cavern*) | aucune règle d'espace | aucune par défaut | aucune |

- **Boyau** : skavens, gobelins, goules, *Contorsionniste* et *Bon marcheur (Rocailleux)* y Marchent même *À Terre*, sauf si l'État vient d'une autre source (l.15).
- **Passage bas** : skavens, gobelins, goules et *Bon marcheur (Rocailleux)* n'en subissent pas les malus (l.23) ; trolls, rats-ogres et Grandes créatures dotées de *Contorsionniste* ou de *Bon marcheur (Rocailleux)* y Marchent *À Terre* (l.25).
- **Les deux** sont des espaces clos : pas d'Esquive sans *Combattant en espace clos*, −20 aux attaques d'une arme d'Allonge supérieure à Moyenne (l.17, l.27).

> **Verbatim** (`LSS 38 l.23`) : « In addition, if an *Average* Size creature Fumbles in an Underpass, the GM can choose for them to smack their head — taking 8 Damage to the head and a *Stunned* Condition — instead of rolling on the **Oops! Table**. »

**Lecture :** ce choix du MJ est une règle optionnelle maison, allumée.

**Implémente :** [État calculé](../implemente.generated.md#4esouterraincombattre-a-l-etroit)

---

## Voir sous terre

**Sources RAW :** `LSS 38 l.37-70` · `LDB 14 l.75-85` · `EDOC 08`

| Niveau | Ce que l'on voit | Pénalité |
|---|---|---|
| *Pitch Black* | rien, même avec *Vision nocturne*, sans lumière apportée | −3 DR aux Tests qui profitent de la vue ; plus vite que la Marche : Athlétisme Intermédiaire (+0), avec ce −3 DR, ou tomber |
| *Distant Light* | *Vision nocturne* : 20 yards par niveau ; sans elle, 1 yard autour d'une lueur | attaque dans l'ombre : −2 DR au corps à corps, −3 DR au tir |
| *Illuminated* | la portée de chaque source, +20 yards par niveau de *Vision nocturne* | aucune |

Portées (l.61-70) : lueur naturelle 0 yard (compte pour *Vision nocturne*), champignon lumineux 1, bougie 10, candélabre 15, lanterne ou torche 20, lampe-tempête 20 ou 30 dans un arc dirigé de 90°, brasero ou foyer 40, feu de joie 50 et plus.

> **Verbatim** (`LSS 38 l.43`) : « Per **WFRP** page 180, creatures suffer a −30 penalty to all sight-influenced Tests when they cannot see. »
> **Verbatim** (`LSS 38 l.47`) : « When moving faster than a Walk through the rough ground of a tunnel in pitch darkness, you must make a **Challenging (+0) Athletics** Test (with the −3 SL penalty) to not fall over. »

**Lectures :** le malus d'un Test de vue est de −30, en place du −3 DR qui dirait deux fois la même gêne. L'attaque garde les Difficultés du Livre de base (`LDB 14 l.75-85`). La chute ne se joue que dans un lieu que régit cette règle, jamais de nuit en surface ; son −3 DR veut un Test réussi de 3 DR.

**Implémente :** [État calculé](../implemente.generated.md#4esouterrainvoir-sous-terre)

---

## Porter la seule lumière

**Sources RAW :** `LSS 38 l.72-76`

- Le porteur de la seule lumière de la scène subit −10 aux Tests de vue, sauf si sa lampe éclaire dans une direction ou lui protège les yeux.
- Les attaques à distance contre lui gagnent +20.

> **Verbatim** (`LSS 38 l.76`) : « If a creature is carrying the only source of light in a scene, they suffer a −10 penalty on all vision-based Tests, unless they are using a trapping that emits light directionally or otherwise protects the bearer's eyes. In addition, ranged attacks against creatures with the only source of light gain a +20 bonus. »

**Implémente :** [État calculé](../implemente.generated.md#4esouterrainporter-la-seule-lumiere)

---

## Intégrité et risque d'instabilité

**Sources RAW :** `LSS 38 l.78-98` · `LSS 38 l.108-118`

- Trois paliers : *Rock Solid* (+0 au jet), *Weathered* (+10), *Flimsy* (+20).
- Une action qui risque le lieu tire 1d100, plus le palier, dans sa ligne :

| Action | 01-50 | 51-75 | 76-99 | 100-115 | 116+ |
|---|---|---|---|---|---|
| Taille Moyenne ou Grande : Maladresse d'attaque, Course, Sprint, mise *À Terre* | — | — | — | Intégrité −1 | Éboulement |
| Arme à *Poudre noire* | — | — | Intégrité −1 | Intégrité −1 | Éboulement |
| Arme, Miracle ou sort de dégâts à zone d'effet, ou Atout *Explosion* | — | Intégrité −1 | Intégrité −1 | Éboulement | Éboulement |
| Taille Énorme ou Monstrueuse : mêmes gestes | — | Intégrité −1 | Intégrité −1 | Éboulement | Effondrement |
| Arme d'*Équipe* | Intégrité −1 | Intégrité −1 | Éboulement | Éboulement | Effondrement |
| Secousse mineure | Intégrité −1 | Intégrité −1 | Éboulement | Effondrement | Effondrement |
| Tremblement de terre | Intégrité −1 | Éboulement | Effondrement | Effondrement | Effondrement |

> **Verbatim** (`LSS 38 l.98`) : « **Decrease Integrity:** If the environment is Rock Solid, it becomes Weathered; if it is Weathered, it becomes Flimsy; if it is Flimsy, there is a Minor Collapse. »

**Lectures :** les colonnes « 01 to 50 » et « 50 to 75 » se lisent 01-50 et 51-75. Un geste qui relève de plusieurs lignes tire dans la plus sévère. Une chute que cause l'effondrement ne risque pas le lieu à son tour.

**Implémente :** [État calculé](../implemente.generated.md#4esouterrainintegrite-et-risque-d-instabilite)

---

## Éboulement, effondrement, dégagement

**Sources RAW :** `LSS 38 l.100-106`

- **Éboulement** (*Minor Collapse*) : 1d10 Dégâts à la tête pour le dernier responsable et les créatures à 3 yards de lui ; un Test d'**Esquive Complexe (−10)** réussi les réduit de 1 + DR.
- **Effondrement** (*Cave-In*) : tous les combattants subissent 1d10 + 10 Dégâts à la tête et l'État *À Terre*, puis sont ensevelis.
- **Dégagement** : un seul Test chacun, **Résistance** ou **Savoir (Géologie) Accessible (+20)** ; à 10 DR en commun, le groupe sort. Sinon il étouffe.
- **Destin** : un point dépensé à la chute met à l'abri dans une galerie intacte ; un point dépensé après un dégagement raté vaut un sauvetage par un PNJ.

> **Verbatim** (`LSS 38 l.104`) : « Each creature trapped by the cave-in can make one **Average (+20) Endurance** or **Lore (Geology)** Test before they suffocate. If you generate a total of 10 SL between you, you dig your way out. »
> **Verbatim** (`LSS 38 l.106`) : « Firstly, when the rocks first fall, you can spend a Fate point to scramble into a still-intact tunnel section. This allows you to reach the surface. Secondly, Characters who fail to dig themselves out after a cave-in can spend a Fate point to be rescued by an NPC before they perish. »

**Implémente :** [État calculé](../implemente.generated.md#4esouterraineboulement-effondrement-degagement)

**Voir aussi :** [Destin](destin.md)

---

## Activité : creuser un tunnel

**Sources RAW :** `LSS 42 l.13-44`

L'Activité d'interlude *Advance Underground* ouvre une galerie courte : miner un rempart, sortir d'un siège, atteindre un filon, couper la route d'une armée. Un grand ouvrage réclame des clans entiers de mineurs et n'en relève pas (l.15).

- Test étendu de **Résistance Accessible (+20)**, un Test par Personnage et par Activité (l.17).
- À plusieurs sur le même tunnel, un seul peut passer un Test de **Savoir (Géologie) Accessible (+20)** à la place ; les autres gardent la Résistance (l.17).
- Chaque mineur PNJ d'expérience ajoute +1 DR au Test étendu, au début de l'aventure suivante. Cette règle remplace le Soutien, sans limite de nombre (l.44).

Les DR à réunir s'additionnent (l.19-40) :

| Trait du tunnel | Valeur | DR |
|---|---|---|
| Espace | *Rathole* (boyau) | 5 |
| Espace | *Underpass* (passage bas) | 10 |
| Espace | *Grand Cavern* (grande caverne), aux seules machines à vapeur d'ingénieur | 20 ou plus |
| Visibilité | *Pitch Black* · *Distant Light* · *Illuminated* | +0 · +5 · +10 |
| Intégrité | *Flimsy* · *Weathered* · *Rock Solid* | +0 · +5 · +10 |
| Creusement court, peu profond ou peu étendu | une fosse au lieu d'un tunnel | moitié des DR |
| Creusement très étendu | jusqu'à la tente d'un officier ennemi | +5 ou plus |
| Creusement dans le plus grand secret | | +5 |

L'Activité change aussi l'Intégrité d'un tunnel existant. La baisser ne coûte aucun DR de plus, mais l'espace sapé, le secret et les autres facteurs comptent toujours (l.42).

> **Verbatim** (`LSS 42 l.17`) : « If multiple Characters are working on the same tunnel, one of them can make an **Average (+20) Lore (Geology)** Test instead, but all other Characters must use the *Endurance* Skill. »
> **Verbatim** (`LSS 42 l.42`) : « No additional SL is required to decrease the Integrity Rating of a particular stretch of the tunnel, though the area of space that is being undermined, the need for secrecy, and other factors must still be considered. »

**Lectures :** « 20+ » vaut 20 et « +5 or more » vaut 5 (maison). La moitié d'un creusement court se prend sur l'espace, la visibilité et l'intégrité, avant le DR du secret. Étayer un tunnel coûte l'écart entre ses deux Intégrités. Un héros tient un seul tunnel par ville, et la grande caverne s'ouvre à qui a le Métier (Ingénieur). La moitié s'arrondit au supérieur. Le premier équipier à passer le Test de Savoir (Géologie) le garde tant qu'il est du groupe. Les mineurs qui aident sont ceux des mines du groupe dans la même ville, un seul tunnel chacun. Un héros ne renforce ou ne sape que son propre tunnel.

**Implémente :** [État calculé](../implemente.generated.md#4esouterrainactivite-creuser-un-tunnel)

**Voir aussi :** [Intégrité et risque d'instabilité](#intégrité-et-risque-dinstabilité)
