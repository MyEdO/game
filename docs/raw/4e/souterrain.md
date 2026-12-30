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
- [Galeries tenues par les skavens : rencontres, bluff et fuite (PDTC, LRC)](#galeries-tenues-par-les-skavens--rencontres-bluff-et-fuite-pdtc-lrc)
- [Combattre à l'étroit](#combattre-à-létroit)
- [Voir sous terre](#voir-sous-terre)
- [Porter la seule lumière](#porter-la-seule-lumière)
- [Intégrité et risque d'instabilité](#intégrité-et-risque-dinstabilité)
- [Éboulement, effondrement, dégagement](#éboulement-effondrement-dégagement)
- [Activité : creuser un tunnel](#activité--creuser-un-tunnel)

---

## Étapes d'un trajet souterrain

**Sources RAW :** `LSS 34 l.5-17`

### Règle

#### Le trajet › Les étapes du trajet

1. **Le MJ compte les Étapes**, souvent une par jour : 20 km en 8 heures de marche. (LSS 34 l.7)
2. **Avant le départ**, l'un de vous fait un Test d'Orientation Intermédiaire (+0), avec +2 DR s'il a une bonne carte. Réussi, une Étape de moins, sans descendre sous une. (LSS 34 l.9)
3. **À chaque Étape**, le MJ tire l'état des tunnels. (LSS 35 l.7)
4. **Chacun fait une Activité.** Un Test raté te donne un État Exténué. Il reste en général jusqu'à la fin du trajet, ou jusqu'à un bon camp. (LSS 36 l.7, LSS 36 l.9)
5. **Le MJ lance 1d10.** Sur 8 ou plus, il tire une rencontre. (LSS 37 l.5)

**Si le trajet sort au grand jour**, passe aux règles du voyage en surface pour ces Étapes. (LSS 35 l.27)

#### Le trajet › Quelques routes

| Route | Étapes |
|---|---|
| Karak Azgaraz à Karak Norn | 12 |
| Karak Norn à Karak Hirn | 20 |
| Karaz-a-Karak à Barak Varr | 25 |
| Karak Kadrin à Karak Azul | 50 |
| La route de Kislev | 95 |

(LSS 34 l.13-17)

### Preuves

- Un trajet souterrain (*delve*) relie deux lieux. Chaque Étape tire son état de galerie, puis joue ses Activités et ses Rencontres.
- Nombre d'Étapes : au MJ, sur la base d'une journée de route de 8 heures, environ 13 miles (21 km). Exemples : 12 de Karak Azgaraz à Karak Norn, 20 de Karak Norn à Karak Hirn, 25 de Karaz-a-Karak à Barak Varr, 50 de Karak Kadrin à Karak Azul, 95 pour la route de Kislev.
- Au départ, un Test d'**Orientation Intermédiaire (+0)** réussi retire 1 Étape (minimum 1).

> **Verbatim** (`LSS 34 l.9`) : « At the start of a delve, one Character can make a **Challenging (+0) Navigation** Test, with a +2 SL bonus if they have a decent map. If they succeed, reduce the number of Stages by 1, to a minimum of 1. »

**Lectures :** une Étape vaut une journée de route. Le bonus d'une carte est de +20 (`LSS 36 l.33`), sans cumul avec le +2 DR de `LSS 34 l.9` : le Test ne rend que réussite ou échec.

> « A delve is an underground journey between two locations. When you embark on a delve, start by deciding your intended destination (or at least the direction of travel). The GM then breaks the journey into Stages. Each Stage has its own phase for generating Tunnel Conditions, Endeavours, and Encounters. » — LSS 34 l.5

> « The number of Stages is left up to the GM but can be based on a day's travel. It is assumed that this involves 8 hours spent on the move, with the rest of the time spent making camp, cooking, and resting. A party can cover about 13 miles during this time, though journeys through underground tunnels are not efficient ways to cover ground. » — LSS 34 l.7

| Karak Azgaraz to Karak Norn | 12 | LSS 34 l.13 |
|---|---|---|
| Karak Norn to Karak Hirn | 20 | LSS 34 l.14 |
| Karaz-a-Karak to Barak Varr (via Mad Dog Pass) | 25 | LSS 34 l.15 |
| Karak Kadrin to Karak Azul (via Karaz-a Karak, Mad Dog Pass, and Karak Eight Peaks) | 50 | LSS 34 l.16 |
| The Kislev Run (Red Eye Foothills, to Zhufbar, to Karak Angazbar, to Karak Hirn, to Abasko Mountains) | 95 | LSS 34 l.17 |

**Implémente :** [État calculé](../implemente.generated.md#4esouterrainetapes-d-un-trajet-souterrain)

**Voir aussi :** [Système par Étapes (EDOC — optionnel)](deplacement.md#système-par-étapes-edoc--optionnel), [Expédition dans la jungle : Étapes](lustrie.md#expédition-dans-la-jungle--étapes)

---

## État des galeries

**Sources RAW :** `LSS 35 l.5-29` (table) · `LSS 35 l.31-83` (effets)

### Règle

#### Le trajet › L'état des tunnels

**Lance 1d10 à chaque Étape**, selon l'endroit : (LSS 35 l.13)

| État | Ungdrin Ankor | Frontière naine | Terriers maudits |
|---|---|---|---|
| Surveillé | 1–2 | 1 | – |
| Entretenu | 3–4 | 2–3 | 1 |
| Désert | 5–6 | 4–5 | 2–4 |
| Croulant | 7–8 | 6–7 | 5–7 |
| Occupé | 9–10 | 8–10 | 8–10 |

(LSS 35 l.17-21)

- **Ungdrin Ankor** : la grande route souterraine des Montagnes du Bord du Monde, de Karak Kadrin à Karak Azul, et ses voies vers Barak Varr. (LSS 35 l.11)
- **Frontière naine** : les Voûtes, les Montagnes Grises, les Montagnes Noires, la Norsca. (LSS 35 l.11)
- **Terriers maudits** : là où les Nains n'ont plus rien, comme le sud des Montagnes du Bord du Monde. (LSS 35 l.11)

#### Le trajet › Ce que l'état change

- **Surveillé** : +10 pour monter le camp. Tu peux te reposer. Le MJ tire deux rencontres et vous choisissez. (LSS 35 l.35)
- **Entretenu** : tu peux te reposer. (LSS 35 l.45)
- **Désert** : +1 DR en Perception à l'oreille, −1 DR en Calme. (LSS 35 l.55)
- **Croulant** : chacun fait un Test d'Athlétisme Intermédiaire (+0). Raté, il choisit : un État Exténué, ou un jet d'effondrement. (LSS 35 l.65)
- **Occupé** : chacun fait un Test de Discrétion (Souterraine) Accessible (+20). Si l'un rate, on vous poursuit, avec une Distance de 2, et 1 de plus par Personnage qui a réussi. (LSS 35 l.75, LSS 35 l.77)

**S'il y a un combat**, l'état donne la lumière et la solidité : (LSS 35 l.23)

| État | Lumière | Solidité |
|---|---|---|
| Surveillé | Éclairé | À toute épreuve |
| Entretenu | Lueur lointaine | À toute épreuve |
| Désert | Noir complet | Usé |
| Croulant | Lueur lointaine | Fragile |
| Occupé | Lueur lointaine | Usé |

(LSS 35 l.39-41, LSS 35 l.47-49, LSS 35 l.57-59, LSS 35 l.67-69, LSS 35 l.81-83)

### Preuves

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

> « At the start of each Stage, the GM determines Tunnel Conditions. This gives a general impression of what this part of the delve will be like, and what Characters can expect to encounter in the dark. Its effects are similar to those imposed by weather when undertaking overground travel. » — LSS 35 l.7

> « A delve can move through multiple of these habitats, so always check for the party's location at the start of each Stage. Then roll 1d10 to determine which condition applies until the next Stage. » — LSS 35 l.13

> « **Conditions Ungdrin Ankor Dwarfen Frontier Dread Warrens** Patrolled 1–2 1 – » — LSS 35 l.17

> « Maintained 3–4 2–3 1 Deserted 5–6 4–5 2–4 Crumbling 7–8 6–7 5–7 » — LSS 35 l.19

> « Characters delving in a *Patrolled* Stage gain +10 on Tests made as part of the *Make Camp* Endeavour and are eligible to select the *Recuperate* Endeavour. In addition, when rolling for Encounters at the end of this Stage, the GM rolls 2d10 and reads both Encounters. The players then choose which Encounter they would like to confront. » — LSS 35 l.35

> « The chance of encountering wandering patrols is left to the GM's discretion, but Characters can improve their odds of meeting sentinels with **Secret Signs (Miner)** or **Track** Tests or improve their odds of slipping unnoticed using the *Stealth (Underground)* Skill. » — LSS 35 l.37

> « The party's route shows signs of having received attention from other delvers in the past few years, with vulnerable caverns buttressed, and torch sconces installed (if now extinguished). The Characters are recommended to proceed with caution. It is even odds whether these furnishings were installed by Dwarfs, Goblins, or Skaven. Characters delving in a *Maintained* Stage are eligible to select the *Recuperate* Endeavour. » — LSS 35 l.45

> « Characters in a *Deserted* Stage are jumpy. They gain +1 SL on all Perception Tests based on hearing, and a −1 SL penalty to Cool Tests until they leave the Stage. » — LSS 35 l.55

> « Every Character makes an **Average (+20) Stealth (Underground)** Test to sneak through the *Occupied* Stage. If every Character succeeds, they avoid further attention from their enemies. » — LSS 35 l.75

> « If any Characters fail, the occupiers give chase. Resolve the action as a pursuit. The starting Distance is 2, +1 for every Character who succeeded on their Stealth (Underground) Test. » — LSS 35 l.77

> « There are far too many enemies in an *Occupied* Stage for a party to combat them alone and live. However, precise use of force in carefully planned engagements may help the party to bypass most of the threat. » — LSS 35 l.79

**Implémente :** [État calculé](../implemente.generated.md#4esouterrainetat-des-galeries)

**Voir aussi :** [Intégrité et risque d'instabilité](#intégrité-et-risque-dinstabilité)

---

## Activités sous terre

**Sources RAW :** `LSS 36 l.5-39`

### Règle

#### Activités sous terre › Trouver à boire

**Test de Survie en extérieur Intermédiaire (+0).** Réussi, de l'eau pour plusieurs compagnons, pendant 1 jour, et 1 de plus par DR. (LSS 36 l.15)

#### Activités sous terre › Monter la garde

**Test de Perception Intermédiaire (+0).** Réussi, personne n'est Surpris jusqu'à l'Étape suivante, et vous avez +20 contre le danger qui rôde. (LSS 36 l.21)

#### Activités sous terre › Installer le camp

**Test de Guérison ou de Survie en extérieur Intermédiaire (+0).** Réussi, tu retires un État Exténué, à toi ou à un allié, et un de plus par DR. Ou bien ton Test de Guérison soigne comme d'habitude. (LSS 36 l.27)

#### Activités sous terre › Cartographier la route

**Un Test à chaque Étape**, de Métier (Cartographe) Intermédiaire (+0) ou d'Art (Dessin) Complexe (−10). (LSS 36 l.31)

- **Une carte finie** : +20 au Test qui réduit les Étapes, dans un sens ou dans l'autre. (LSS 36 l.33)
- **La vendre** : 1 CO si elle est juste, 3 CO ou plus si tu prends le temps de l'embellir. (LSS 36 l.33)

#### Activités sous terre › Récupérer

**Seulement dans un tunnel Surveillé ou Entretenu, et sans État Exténué.** Tu guéris chaque jour ton Bonus d'Endurance en Blessures de plus. (LSS 36 l.39)

### Preuves

Chaque Personnage tente une Activité par Étape. Un Test d'Activité raté donne un État *Exténué*, qui ne part qu'à la fin du trajet ou par *Make Camp* (`LSS 36 l.9`).

| Activité | Test | Réussite | Réf |
|---|---|---|---|
| *Find Water* | Survie en extérieur Intermédiaire (+0) | l'eau d'autant de compagnons pour 1 + DR jours | l.13-15 |
| *Keep Watch* | Perception Intermédiaire (+0) | personne n'est *Surpris* jusqu'à l'Étape suivante ; +20 contre *Lurking Danger* | l.19-21 |
| *Make Camp* | Guérison ou Survie en extérieur Intermédiaire (+0) | retire 1 *Exténué*, plus un par DR ; ou les soins usuels de Guérison | l.25-27 |
| *Map the Route* | Métier (Cartographe) Intermédiaire (+0) ou Art (Dessin) Complexe (−10), à chaque Étape | une carte du trajet : +20 au Test du départ ; vendue 1 CO, 3 CO et plus si embellie | l.31-33 |
| *Recuperate* | aucun | par jour, des Blessures en plus à hauteur du Bonus d'Endurance ; galerie *Patrolled* ou *Maintained*, sans État *Exténué* | l.37-39 |

> **Verbatim** (`LSS 36 l.9`) : « Any *Fatigued* Conditions gained as part of a delve cannot usually be removed until the delve is complete, or a Character succeeds on the *Make Camp* Endeavour. »

> « Whilst making their way through the dark, Characters have a chance to complete one Delving Endeavour each, in whatever order the players choose. The Endeavours below reflect actions that are most feasible whilst on the move and beneath the earth. Nonetheless, it can be exhausting to balance extra responsibilities with the physical exertion of a long journey. » — LSS 36 l.7

> « Make a **Challenging (+0) Outdoor Survival** Test. If you succeed, you find enough water to prevent a number of companions from suffering from thirst for 1 + SL days. » — LSS 36 l.15

> « Make a **Challenging (+0) Perception** Test. If you succeed, no party member can be *Surprised* until the next Stage of the delve, and all Characters gain +20 on Tests to avoid the *Lurking Danger* Encounter (page 56). » — LSS 36 l.21

> « Make a **Challenging (+0) Heal** or **Outdoor Survival** Test. If you succeed, remove 1 *Fatigued* Condition from yourself or an ally, and additional *Fatigued* Conditions equal to the SL. Alternatively, a successful Heal Test provides the usual benefits of that Skill, per **WFRP**, page 123. » — LSS 36 l.27

> « Viable routes for underground travel are rarely consistent, so delvers place a high value on recent, accurate maps that can lead them to their destination. To create a map that imparts a bonus to those following it subsequently, a Character must make a **Challenging (+0) Trade (Cartographer)** or **Difficult (–10) Art (Drawing)** Test. The Test must be made at every Stage of the delve. » — LSS 36 l.31

> « For each day that passes, you may heal extra Wounds equal to your Toughness Bonus, as though you were taking it easy (**WFRP**, page 181). You can only choose this Endeavour if the Tunnel Conditions for this Stage are *Patrolled* or *Maintained*. You cannot choose this Endeavour if you have the *Fatigued* Condition. » — LSS 36 l.39

**Implémente :** [État calculé](../implemente.generated.md#4esouterrainactivites-sous-terre)

---

## Rencontres sous terre

**Sources RAW :** `LSS 37 l.5-22`

### Règle

#### Rencontres › La table

| 2d10 | Rencontre |
|---|---|
| 2 | **Un mal oublié.** Malepierre ou démon enchaîné. Test de Résistance (+0) contre une exposition Modérée à la Corruption |
| 3–4 | **Passage bouché.** Dégagez-le : Test de Résistance (+0) chacun, ou un État Exténué. Ou bien un détour, une Étape de plus |
| 5–6 | **Un danger rôde.** Test d'Esquive (+0) chacun, ou 8 Dégâts à un endroit au hasard |
| 7–8 | **Marche pénible.** Test de Résistance ou de Survie en extérieur (+20) chacun, ou un État Exténué |
| 9–12 | **Désorientés.** L'un de vous réussit un Test d'Orientation ou de Signes secrets (Mineur) (+0), ou une Étape de plus |
| 13–14 | **Air ou eau empoisonnés.** Test de Résistance (−10) chacun, ou 1 Blessure, et 1 de plus par DR d'échec |
| 15–16 | **Un gouffre.** Test d'Escalade (+20). Raté, tu passes, mais un objet de valeur tombe au fond |
| 17–18 | **Un tunnel à explorer.** Une Étape de plus. L'un de vous réussit un Test de Savoir (Géologie) ou d'Orientation (+20), et vous trouvez du minerai, un riche à sauver ou vos ennemis |
| 19 | **De vieux morts.** Enterrez-les, ou un Test d'Évaluation (+20) trouve ce qui a de la valeur |
| 20 | **Un raccourci.** L'un de vous réussit un Test d'Orientation ou de Signes secrets (Mineur) (+20), et vous sautez l'Étape suivante |

(LSS 37 l.11-22)

### Preuves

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

| 2 | **Forgotten Evil:** By dreadful chance, the delvers encounter a bedrock of warpstone or a bound Daemon entombed in the abyss, and the malevolent force begins working its baleful magic upon the delvers. Each Character makes a **Challenging (+0) Endurance** Test to resist Moderate Exposure to Corruption (**WFRP**, page 182). Whether the Characters want to interact any further with their discovery is up to them. | LSS 37 l.13 |
|---|---|---|
| 3–4 | **Congestion:** Rockfall, flooding, or enemy barricades block the party’s progress. The Characters can labour to clear the obstacle, but each Character must make a **Challenging (+0) Endurance** Test to do so — any Characters that fail gain a *Fatigued* Condition. Alternatively, the Characters can double back and find another way round, which adds +1 Stage to the delve. | LSS 37 l.14 |
| 5–6 | **Lurking Danger:** Goblin archers, Skaven assassins, or slithering monsters stalk the party’s progress. Instead of attacking in force, they strike when the delvers let their guard down before melting into the shadows. Each Character makes a **Challenging (+0) Dodge** Test or suffers 8 Damage to a random Hit Location. If a Character succeeds on the *Keep Watch* Endeavour at this Stage, every Character gains +20 on this Test. | LSS 37 l.15 |
| 7–8 | **Rough March:** Tight fits, steep elevation, thin air, and oppressive heat make this part of the delve even tougher than usual. Each Character makes an **Average (+20) Endurance** or **Outdoor Survival** Test. Characters that fail gain a *Fatigued* Condition. | LSS 37 l.16 |
| 9–12 | **Turned Around:** It is hard to make one’s way in the dark, especially without landmarks to orient yourself, and when every tunnel looks the same. One Character can make a **Challenging (+0) Navigation** or **Secret Signs (Miner)** Test to keep track of their route — if they fail, the party adds +1 Stage to the delve. | LSS 37 l.17 |
| 13–14 | **Poisoned Earth:** The Characters are breathing pockets of bad air, or drinking water that has been tainted by industrial run-off or Skaven pestilence. Each Character must make a **Difficult (−10) Endurance** Test or suffer 1 Wound, plus additional Wounds equal to the negative SL. | LSS 37 l.18 |
| 15–16 | **Yawning Pit:** A sheer drop into the abyss punctures the party’s route. The Characters can climb around or over the sinkhole with an **Average (+20) Climb** Test. Characters that fail just about make it to safety but drop a valuable trapping that comes loose and slips into the dark. Retrieving these trappings from the seemingly bottomless pit will be perilous. | LSS 37 l.19 |
| 17–18 | **Optional Detour:** The Characters discover a new tunnel just off their route, which shows signs of recent activity. Taking the detour adds an extra Stage to their delve, and requires one Character to make an **Average (+20) Lore (Geology)** or **Navigation** Test. If they succeed, they discover something of value — rare mineral deposits, a rich NPC to rescue, or an opportunity to spy on (or ambush) their enemies. | LSS 37 l.20 |
| 19 | **Archaeological Remains:** The Characters discover the bodies of fallen warriors. They may be ancients interred long ago, or a more recent party of delvers that perished in the dark. Depending on their sentimentality, the Characters could bury the dead properly or make an **Average (+20) Evaluate** Test to identify valuables for looting. Of course, in the Old World, the dead do not always rest easy… | LSS 37 l.21 |
| 20 | **Shortcut:** An unexpected side tunnel, recently opened or excavated, suggests a more direct way forward than planned. One Character can make an **Average (+20) Navigation** or **Secret Signs (Miner)** Test to take advantage of the shortcut — if they succeed, the party skips the next Stage of their delve. | LSS 37 l.22 |

**Implémente :** [État calculé](../implemente.generated.md#4esouterrainrencontres-sous-terre)

---

## Galeries tenues par les skavens : rencontres, bluff et fuite (PDTC, LRC)

**Sources RAW :** `PDTC 63 l.51-58` · `LRC 093 l.17-37` · `LRC 093 l.41-61`

Deux lieux de *L'Ennemi Intérieur* : les égouts de Middenheim et Karak Skygg. Les rangées des deux tables sont au
catalogue (`src/data/tables.json`).

- **Égouts de Middenheim** : une rencontre par tranche de 10 minutes, au taux du livre, puis 1d10 sur la table.

> « Comme toutes les galeries sous la cave ont été investies par les skavens et leurs fidèles, il y a 80 % de chance de rencontrer quelqu'un par plage de 10 minutes passées ici. À chaque fois que c'est le cas, lancez 1d10 et consultez le tableau ci-dessous, ou choisissez le résultat que vous préférez. » — `PDTC 63 l.51`

- **Karak Skygg** : 1d100 sur la table. Tant qu'aucune alarme n'est donnée, tous les Tests pour passer inaperçu ont la même Difficulté.

> « Le groupe peut avoir à faire des Tests de **Discrétion** ou de **Divertissement (Interprétation)** de temps à autre, mais du moment qu'aucune alarme n'a été donnée, tous les Tests pour éviter d'être remarqué ou apaiser les soupçons sont de niveau **Accessible (+20)**. » — `LRC 093 l.21`

- **Bluffer** : Charme opposé au Calme ou à la Force Mentale des ennemis rencontrés.

> « Ces Tests de **Charme** seront opposés au **Calme** ou à la **Force Mentale** des ennemis rencontrés (disponibles dans les profils correspondants). » — `LRC 093 l.49`

- **Combattre** : un renfort peut survenir à chaque Round, tiré sur la même table.

> « Pour chaque Round de combat, il y a 15 % de chance que d'autres skavens leur tombent dessus par hasard. Lancez un dé selon le tableau ci-avant pour voir ce qui arrive à ce moment-là. » — `LRC 093 l.55`

- **Fuir** : un Test étendu pour chacun.

> « Pour réussir leur fuite, chacun des Personnages doit faire un Test étendu de **Discrétion Accessible (+20)** et obtenir un total d'au moins 5 DR. Le *Chapitre 5* du **Pouvoir derrière le Trône** comprend des règles détaillées pour les poursuites et les filatures dans les rues bondées de Middenheim pendant la semaine du Carnaval ; vous pouvez les utiliser pour ajouter de la précision au processus de poursuite : chaque Round sans mouvement impose une pénalité cumulative de –10 au Test du Round suivant. » — `LRC 093 l.61`

**Implémente :** [État calculé](../implemente.generated.md#4esouterraingaleries-tenues-par-les-skavens-rencontres-bluff-et-fuite-pdtc-lrc)

---

## Combattre à l'étroit

**Sources RAW :** `LSS 38 l.7-31`

### Règle

#### La place › Trou de rat

**On n'y avance qu'à plat ventre.** Prends l'État À Terre, gratuitement. Il ne part qu'une fois sorti. (LSS 38 l.15)

- **Skavens, Gobelins, Goules et Talents** *Contorsionniste* ou *Bon marcheur (Rocaille)* : même À Terre, tu peux Marcher. (LSS 38 l.15)
- **Plus petit que Moyen** : tu passes normalement. Plus grand : tu n'entres pas. (LSS 38 l.15)
- **C'est un lieu étroit** : pas d'Esquive sans le Talent *Combattant en espace clos*, et −20 aux armes plus longues que Moyenne. (LSS 38 l.17)

#### La place › Couloir bas

**On y marche courbé**, à vitesse normale, avec −10 aux Tests de mouvement. (LSS 38 l.23)

- **Sur une Maladresse**, le MJ peut remplacer la table par un coup de tête : 8 Dégâts à la tête et un État Sonné. (LSS 38 l.23)
- **Pas pour** les Skavens, les Gobelins, les Goules, le Talent *Bon marcheur (Rocaille)* et ceux qui sont plus petits que Moyen. (LSS 38 l.23)
- **De Taille Grande ou plus** : À Terre, jusqu'à la sortie. Trolls et Rats-ogres peuvent quand même Marcher. (LSS 38 l.25)
- **C'est un lieu étroit**, comme le trou de rat. (LSS 38 l.27)

#### La place › Grande caverne

**Aucune règle de plus.** Si elle est plus petite, le MJ peut gêner les créatures Énormes ou Monstrueuses. (LSS 38 l.31)

### Preuves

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

> « Most warriors can only navigate ratholes at a crawl. Skaven and Goblins usually create them to help them ambush busier passageways. The tunnels are so narrow that other creatures struggle to pursue through them, a deliberate design feature. » — LSS 38 l.13

> « An *Average* Size creature can only traverse a Rathole by voluntarily gaining the *Prone* Condition (**WFRP**, page 169) as a Free Action. You cannot remove the *Prone* Condition until you re-enter a space large enough for you to stand. Skaven, Goblins, Crypt Ghouls, and Characters with the *Contortionist* or *Strider (Rocky)* Talents (**WFRP**, page 145) have a little more room to manoeuvre — they can Walk in a Rathole even whilst *Prone*, unless the Condition is also inflicted by another source. Larger than *Average* creatures cannot enter a Rathole at all, but smaller than *Average* creatures move through them normally, perhaps ducking their head a little. » — LSS 38 l.15

> « Ratholes always count as enclosed spaces, preventing the use of the *Dodge* Skill without the *Enclosed Fighter* Talent, and imposing a −20 penalty on attacks made by weapons with Reach greater than *Average* (per **WFRP**, page 161). » — LSS 38 l.17

> « Underpasses are tunnels just large enough to accommodate workers, smugglers, and sentries from Dwarf holds and Human mines. They are rarely suitable for a marching army, but small adventuring parties use them to avoid battles raging in the larger thoroughfares. » — LSS 38 l.21

> « Creatures of *Large* Size or greater must voluntarily gain the *Prone* Condition as a Free Action to enter an Underpass, which cannot be removed until they re-enter a larger space. Trolls, Rat Ogres, and *Large* creatures with the *Contortionist* or *Strider (Rocky)* Talents can still Walk whilst *Prone*, unless the Condition is also inflicted by another source. » — LSS 38 l.25

> « Underpasses always count as enclosed spaces, preventing the use of the *Dodge* Skill without the *Enclosed Fighter* Talent, and imposing a −20 penalty on attacks made by weapons with Reach greater than *Average*. » — LSS 38 l.27

> « The most intact stretches of the Underway are so massive that entire armies can pass through them, even with gyrocopters or wyverns flying overhead. By default, no special rules for space apply whilst fighting in a Grand Cavern, but GMs can shrink their size if appropriate so that *Monstrous* (and perhaps *Enormous*) creatures suffer movement penalties, must adopt the *Prone* Condition, or are unable to enter them at all. » — LSS 38 l.31

**Implémente :** [État calculé](../implemente.generated.md#4esouterraincombattre-a-l-etroit)

---

## Voir sous terre

**Sources RAW :** `LSS 38 l.37-70` · `LDB 14 l.75-85` · `EDOC 048-054`

### Règle

#### La lumière › Y voit-on ?

| Lumière | Effet |
|---|---|
| **Noir complet** | −3 DR à tout Test où il faut voir, même avec *Vision nocturne* |
| **Lueur lointaine** | Tu vois à 20 mètres par niveau de *Vision nocturne*. Sans ce Talent, −2 DR en mêlée et −3 DR au tir |
| **Éclairé** | Tu vois jusqu'où va la lumière, et 20 mètres de plus par niveau de *Vision nocturne* |

(LSS 38 l.47, LSS 38 l.51, LSS 38 l.57)

- **Plus vite que la Marche, dans le noir complet** : Test d'Athlétisme Intermédiaire (+0), avec ces −3 DR, ou tu tombes. (LSS 38 l.47)
- **Une seule torche allumée** suffit pour que le reste du lieu ait une lueur lointaine. (LSS 38 l.53)

#### La lumière › Portée des lumières

| Source | Mètres |
|---|---|
| Lueur du jour | 0, mais sert à la *Vision nocturne* |
| Champignons lumineux | 1 |
| Bougie | 10 |
| Chandelier de douze bougies | 15 |
| Torche ou lanterne | 20 |
| Lampe-tempête | 20, ou 30 droit devant |
| Brasero ou foyer | 40 |
| Grand feu | 50 ou plus |

(LSS 38 l.61-70)

**Celui qui porte la seule lumière** a −10 aux Tests de vue, sauf si elle n'éclaire que devant. Les tirs contre lui ont +20. (LSS 38 l.76)

### Preuves

| Niveau | Ce que l'on voit | Pénalité |
|---|---|---|
| *Pitch Black* | rien, même avec *Vision nocturne*, sans lumière apportée | −3 DR aux Tests qui profitent de la vue ; plus vite que la Marche : Athlétisme Intermédiaire (+0), avec ce −3 DR, ou tomber |
| *Distant Light* | *Vision nocturne* : 20 yards par niveau ; sans elle, 1 yard autour d'une lueur | attaque dans l'ombre : −2 DR au corps à corps, −3 DR au tir |
| *Illuminated* | la portée de chaque source, +20 yards par niveau de *Vision nocturne* | aucune |

Portées (l.61-70) : lueur naturelle 0 yard (compte pour *Vision nocturne*), champignon lumineux 1, bougie 10, candélabre 15, lanterne ou torche 20, lampe-tempête 20 ou 30 dans un arc dirigé de 90°, brasero ou foyer 40, feu de joie 50 et plus.

> **Verbatim** (`LSS 38 l.43`) : « Per **WFRP** page 180, creatures suffer a −30 penalty to all sight-influenced Tests when they cannot see. »
> **Verbatim** (`LSS 38 l.47`) : « When moving faster than a Walk through the rough ground of a tunnel in pitch darkness, you must make a **Challenging (+0) Athletics** Test (with the −3 SL penalty) to not fall over. »

**Lectures :** le malus d'un Test de vue est de −30, en place du −3 DR qui dirait deux fois la même gêne. L'attaque garde les Difficultés du Livre de base (`LDB 14 l.75-85`). La chute ne se joue que dans un lieu que régit cette règle, jamais de nuit en surface ; son −3 DR veut un Test réussi de 3 DR.

> « Some underground halls are designed so that shafts of light peer through cracks in the earth or are cultivated with bioluminescent growths. This small glimmer of radiance reveals little by itself but counts as a light source for Characters with *Night Vision* (**WFRP**, page 141), allowing them to see 20 yards ahead of them for each level of *Night Vision*. Characters without *Night Vision* can barely see anything, except that which is directly illuminated by the spotlight, or within 1 yard of bioluminescence. Take a −2 SL penalty on melee attacks, and a −3 SL penalty on shooting attacks when attacking in darkness. » — LSS 38 l.51

> « If some parts of a battlefield are *Illuminated* or lit by a creature's light source, it is safe to assume the rest of the battlefield benefits from *Distant Light* (yawning pits into the abyss notwithstanding). » — LSS 38 l.53

> « An *Illuminated* area has its own light source — a circle of candles, a line of torches, a roaring hearth, etc. Any Characters can see features within the illumination range of those items. Characters with *Night Vision* extend the illumination range of those items by 20 yards per level of *Night Vision*, as normal. » — LSS 38 l.57

| Light Source | Illumination Range | LSS 38 l.61 |
|---|---|---|
| Glimmer of natural light | 0 yards (counts as light source for purposes of *Night Vision*) | LSS 38 l.63 |
| Bioluminescent fungi | 1 yard | LSS 38 l.64 |
| Candle | 10 yards | LSS 38 l.65 |
| Candelabra (holds a dozen candles) | 15 yards | LSS 38 l.66 |
| Lantern/Torch | 20 yards | LSS 38 l.67 |
| Storm Lantern | 20 yards, or 30 yards when directed in specific 90° arc | LSS 38 l.68 |
| Brazier or hearth | 40 yards | LSS 38 l.69 |
| Bonfire | 50+ yards | LSS 38 l.70 |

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

### Règle

#### L'effondrement › La solidité

**Trois niveaux** : À toute épreuve, comme chez les Nains. Usé, quand on ne l'entretient plus. Fragile, comme chez les Skavens. (LSS 38 l.84, LSS 38 l.86, LSS 38 l.88)

**Quand une action menace le tunnel**, le MJ lance 1d100. 10 de plus s'il est Usé, 20 de plus s'il est Fragile. (LSS 38 l.92, LSS 38 l.94)

| Résultat | Ce qui arrive |
|---|---|
| **Baisse** | Un niveau de solidité de moins. S'il est déjà Fragile, un éboulis |
| **Éboulis** | 1d10 Dégâts à la tête, pour le fautif et ceux à moins de 3 mètres. Test d'Esquive (−10) : 1 de moins, et 1 de plus par DR |
| **Tout tombe** | 1d10 + 10 Dégâts à la tête et l'État À Terre, pour tous. Vous voilà enfermés |

(LSS 38 l.98, LSS 38 l.100, LSS 38 l.102)

#### L'effondrement › Ce qui le provoque

| Action | Rien | Baisse | Éboulis | Tout tombe |
|---|---|---|---|---|
| Une créature Moyenne ou Grande fait une Maladresse, Court ou tombe | 1–99 | 100–115 | 116+ | – |
| Arme à *Poudre noire* | 1–75 | 76–115 | 116+ | – |
| Arme, sort ou Miracle qui blesse une zone | 1–50 | 51–99 | 100+ | – |
| Une créature Énorme ou Monstrueuse fait de même | 1–50 | 51–99 | 100–115 | 116+ |
| Arme servie par un équipage | – | 1–75 | 76–115 | 116+ |
| Petite secousse | – | 1–75 | 76–99 | 100+ |
| Tremblement de terre | – | 1–50 | 51–75 | 76+ |

(LSS 38 l.110-118)

### Preuves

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

> « **Rock Solid:** It is a point of pride for any Dwarf miner that any tunnel dug and maintained by their clan will not collapse. Deployment of siege weapons, rampaging monsters, and destructive magic can test that claim to its limit. » — LSS 38 l.84

> « **Weathered:** Even a well-designed underground network erodes over time, as tectonic events, follow-up excavations, and routine wear take their toll. Whilst Dwarfs are diligent in their maintenance, their enemies are rarely so assiduous. » — LSS 38 l.86

> « **Flimsy:** Tunnels dug haphazardly by careless excavators or burrowing monsters rarely hold up for long under the weight of earth above them. Skaven tunnels are notorious for burying hundreds in cave-ins, but life is cheap in the Under-empire. » — LSS 38 l.88

> « Whenever an action takes place in the underground environment that might lead to a collapse consult the Actions that Risk Integrity Table. » — LSS 38 l.92

> « Choose the action (or best equivalent action) and roll to see the effect. If the environment is Weathered, add 10 to the roll; if it is Flimsy, add 20. » — LSS 38 l.94

| Action | 01 to 50 | 50 to 75 | 76 to 99 | 100 to 115 | 116 or more | LSS 38 l.110 |
|---|---|---|---|---|---|---|
| Creature of *Average* or *Large* Size Fumbles an attack, Runs, Sprints, or is knocked Prone | No Effect | No Effect | No Effect | Decrease Integrity | Minor Collapse | LSS 38 l.112 |
| Using a weapon with the *Blackpowder* Quality | No Effect | No Effect | Decrease Integrity | Decrease Integrity | Minor Collapse | LSS 38 l.113 |
| Using a damage-dealing weapon, Miracle, or spell that has an area of effect or the *Blast* Quality | No Effect | Decrease Integrity | Decrease Integrity | Minor Collapse | Minor Collapse | LSS 38 l.114 |
| Creature of *Enormous* or *Monstrous* Size Fumbles an attack, Runs, Sprints, or is knocked *Prone* | No Effect | Decrease Integrity | Decrease Integrity | Minor Collapse | Cave-In | LSS 38 l.115 |
| Using a weapon with the *Crewed* Flaw | Decrease Integrity | Decrease Integrity | Minor Collapse | Minor Collapse | Cave-In | LSS 38 l.116 |
| Minor Tremor | Decrease Integrity | Decrease Integrity | Minor Collapse | Cave-In | Cave-In | LSS 38 l.117 |
| Earthquake | Decrease Integrity | Minor Collapse | Cave-In | Cave-In | Cave-In | LSS 38 l.118 |

**Implémente :** [État calculé](../implemente.generated.md#4esouterrainintegrite-et-risque-d-instabilite)

---

## Éboulement, effondrement, dégagement

**Sources RAW :** `LSS 38 l.100-106`

### Règle

#### L'effondrement › Ensevelis

**Il faut creuser avant d'étouffer.** Chacun fait un seul Test de Résistance ou de Savoir (Géologie) Accessible (+20). Avec 10 DR à vous tous, vous sortez. (LSS 38 l.104)

**Un point de Destin** te sauve : tu te jettes dans un tunnel encore debout, ou quelqu'un vient te tirer de là. Pas toujours un ami. (LSS 38 l.106)

### Preuves

- **Éboulement** (*Minor Collapse*) : 1d10 Dégâts à la tête pour le dernier responsable et les créatures à 3 yards de lui ; un Test d'**Esquive Complexe (−10)** réussi les réduit de 1 + DR.
- **Effondrement** (*Cave-In*) : tous les combattants subissent 1d10 + 10 Dégâts à la tête et l'État *À Terre*, puis sont ensevelis.
- **Dégagement** : un seul Test chacun, **Résistance** ou **Savoir (Géologie) Accessible (+20)** ; à 10 DR en commun, le groupe sort. Sinon il étouffe.
- **Destin** : un point dépensé à la chute met à l'abri dans une galerie intacte ; un point dépensé après un dégagement raté vaut un sauvetage par un PNJ.

> **Verbatim** (`LSS 38 l.104`) : « Each creature trapped by the cave-in can make one **Average (+20) Endurance** or **Lore (Geology)** Test before they suffocate. If you generate a total of 10 SL between you, you dig your way out. »
> **Verbatim** (`LSS 38 l.106`) : « Firstly, when the rocks first fall, you can spend a Fate point to scramble into a still-intact tunnel section. This allows you to reach the surface. Secondly, Characters who fail to dig themselves out after a cave-in can spend a Fate point to be rescued by an NPC before they perish. »

> « **Minor Collapse:** The creature last responsible for increasing the Instability, and creatures within 3 yards of them, suffer a 1d10 Damage hit to the head. Characters who succeed on a **Difficult (−10) Dodge** Test find enough cover to reduce Damage by 1 + SL. » — LSS 38 l.100

> « **Cave-In:** Being underground during a cave-in is bad news. All creatures involved in the fight suffer 1d10 + 10 Damage to the head and gain the *Prone* Condition. » — LSS 38 l.102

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
