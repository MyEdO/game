# Atlas RAW — Bestiaire & Profils de créature

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Rédigé pour #5216 ; chaque citation est recopiée de `Source/` et vérifiée par script contre le texte. Le champ
> **Implémente** est un lien manuscrit vers le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

Cette fiche couvre, dans le **Bestiary** du CRB, la lecture des Traits optionnels d'un profil et six profils d'espèce : **Goblin** et **Orc**, **Crypt Ghoul**, **Gor** et **Ungor**, **Clanrat**. Le reste du Bestiary n'est pas couvert ici : autres profils, localisations des créatures, définitions des *Creature Traits*, à l'épique 5e #1816 ; les Traits que ces six profils portent sans équivalent au catalogue (*Striding Gait*, *Belligerent*) relèvent de #5977. La règle qui crée un Personnage joueur depuis une espèce du Bestiary vit dans [`creation.md`](creation.md#caractéristiques-dune-espèce-du-bestiaire) ; la règle du cœur 4e, dans [`../4e/bestiaire.md`](../4e/bestiaire.md#caractéristiques-aléatoires).

## Sommaire

- [Lire un profil du Bestiary](#lire-un-profil-du-bestiary)
- [Profils d'espèce](#profils-despèce)
- [Goblin](#goblin)
- [Orc](#orc)
- [Crypt Ghoul](#crypt-ghoul)
- [Gor](#gor)
- [Ungor](#ungor)
- [Clanrat](#clanrat)
- [Écart du profil Orc : tableau contre texte](#écart-du-profil-orc--tableau-contre-texte)
- [Gabarits de créature](#gabarits-de-créature)
- [Options du Chef et du Seigneur de guerre](#options-du-chef-et-du-seigneur-de-guerre)
- [Monture d'un gabarit](#monture-dun-gabarit)
- [Ogres et gabarits](#ogres-et-gabarits)
- [Gabarits de Troll](#gabarits-de-troll)

---

## Lire un profil du Bestiary

Un profil donne l'exemple de base d'une espèce ; on l'adapte en changeant ses Caractéristiques et en ajoutant Compétences, Talents et *Creature Traits*. Tout profil porte un ou plusieurs *Creature Traits* standard ; ses *Optional Traits* sont des variantes courantes de l'espèce (`CRB 102 l.13`).

> « The information presented is for the basic example of each particular individual. You can adapt these entries for variety, or to create more powerful creatures, by changing their Characteristics and adding Skills, Talents, and Creature Traits. The quickest way to create fast NPC adversaries is to use Creature Traits; all creatures come with one or more Creature Traits as standard, but additional ones can be added as required. The listed Optional Traits for a creature present common variants of the species, but you can apply any Trait to any creature if it fits your game. See page 356 for Creature Traits. » — `CRB 102 l.13`

Les Caractéristiques du profil sont des moyennes ; leur individualisation par 2d10 et la création d'un Personnage joueur depuis une espèce de PNJ sont citées dans [`creation.md`](creation.md#caractéristiques-dune-espèce-du-bestiaire) (`CRB 102 l.19`).

Un profil range son équipement sous deux rubriques : **Attacks** (arme et attaques naturelles, avec leurs valeurs entre parenthèses) et **Armour** (*Toughness Bonus*, puis armures). Le chapitre *Bestiary* ne définit pas le préfixe **Optional** d'une ligne d'arme ou d'armure ; il ne définit que les *Optional Traits* (`CRB 102 l.13`).

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairelire-un-profil-du-bestiary)

## Profils d'espèce

Les six profils, rubrique par rubrique : chaque ligne citée est la ligne verbatim de `Source/`, suivie de sa réf (sans guillemets, car les profils répètent mot pour mot les mêmes lignes de Traits et d'armure, qu'une citation entre guillemets n'ancrerait pas à une seule ligne). Aucun ne porte de rubrique *Talents*.

### Goblin

Folio **336** (ancre `data-folio="336"`, `CRB 107 l.3`) ; profil `CRB 107 l.7-53`. Mouvement : colonne **M** du tableau. Aucune rubrique *Talents* dans le profil.

**Caractéristiques** (`CRB 107 l.17-19`) :

| M | WS     | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|---|--------|----|----|----|----|----|-----|-----|----|-----|----|
| 4 | 25     | 30 | 30 | 30 | 20 | 30 | 25  | 20  | 20 | 15  | 11 |

**Attacks** (`CRB 107 l.23-25`) :

> **Hand Weapon** (30/+7) — `CRB 107 l.23`

> **Optional Shortbow and Arrows:** (35/+6) 40 yards, *Impale* — `CRB 107 l.25`

**Armour** (`CRB 107 l.29-35`) :

> **Toughness Bonus:** 3 — `CRB 107 l.29`

> **Optional Light Armour:** +1 AP — `CRB 107 l.31`

> **Optional Helmet:** +2 AP to Head — `CRB 107 l.33`

> **Optional Shield:** +2 AP when Opposing an attack with *Dodge* or *Melee* — `CRB 107 l.35`

**Skills** (`CRB 107 l.39`) :

> Dodge 35, Melee (Basic) 30, Perception 25, Ranged (Bow) 35, Stealth (Rural) 35, Stealth (Underground) 35 — `CRB 107 l.39`

**Traits** (`CRB 107 l.43-49`) :

> **Afraid (Elves):** Elves cause *Fear* against this creature, see page 183 for details — `CRB 107 l.43`

> **Animosity (Orcs and Goblins):** The creature dislikes orcs and goblins, see page 183 — `CRB 107 l.45`

> **Infected:** Wounded opponents must take an **Easy (+4 SL) Endurance** Test to avoid a Festering Wound — `CRB 107 l.47`

> **Night Vision:** See clearly for 20 yards and extend the illumination distance of light sources by 20 yards — `CRB 107 l.49`

**Optional Traits** (`CRB 107 l.53`) :

> *Dark Vision, Hatred (Dwarfs), Ranged (Shortbow and Arrows) +7 (20) (Impale), Striding Gait (Woodland), Venom* — `CRB 107 l.53`

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairegoblin)

### Orc

Folio **337** (ancre `data-folio="337"`, `CRB 107 l.55`) ; profil `CRB 107 l.55-99`. Mouvement : colonne **M** du tableau. Aucune rubrique *Talents* dans le profil.

**Caractéristiques** (`CRB 107 l.61-63`) :

| M   | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|-----|----|----|----|----|----|----|-----|-----|----|-----|----|
| 4   | 25 | 30 | 30 | 30 | 20 | 30 | 25  | 20  | 20 | 15  | 11 |

**Errata.** Le tableau imprimé est faux ([Écart du profil Orc](#écart-du-profil-orc--tableau-contre-texte)) ; la fiche Orc corrigée que l'utilisateur a fournie le 2026-12-05 (consignée à MyEdO/game#6009, image hors dépôt) porte :

| M   | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|-----|----|----|----|----|----|----|-----|-----|----|-----|----|
| 4   | 35 | 30 | 35 | 45 | 20 | 25 | 20  | 18  | 35 | 15  | 14 |

Ses Attacks, Armour, Skills et Traits sont ceux de `CRB 107 l.67-99`.

**Attacks** (`CRB 107 l.67-69`) :

> **Hand Weapon: (40/+7)** — `CRB 107 l.67`

> **Optional Bow and Arrows: (35/+7) 50 yards,** *Impale* — `CRB 107 l.69`

**Armour** (`CRB 107 l.73-81`) :

> **Toughness Bonus:** 4 — `CRB 107 l.73`

> **Optional Light Armour:** +1 AP — `CRB 107 l.75`

> **Optional Medium Armour:** +3 AP — `CRB 107 l.77`

> **Optional Helmet:** +2 AP to Head — `CRB 107 l.79`

> **Optional Shield:** +2 AP when Opposing an attack with *Dodge* or *Melee* — `CRB 107 l.81`

**Skills** (`CRB 107 l.85`) :

> Endurance 50, Melee (Basic) 40, Ranged (Bow) 35 — `CRB 107 l.85`

**Traits** (`CRB 107 l.89-95`) :

> **Animosity (Orcs and Goblins):** The creature dislikes orcs and goblins, see page 183 — `CRB 107 l.89`

> **Belligerent:** As long as they possess Advantage and their opponent does not, they are immune to *Fear* — `CRB 107 l.91`

> **Infected:** Wounded opponents must take an **Easy (+4 SL) Endurance** Test to avoid a Festering Wound — `CRB 107 l.93`

> **Night Vision:** See clearly for 20 yards and extend the illumination distance of light sources by 20 yards — `CRB 107 l.95`

**Optional Traits** (`CRB 107 l.99`) :

> *Painless* — `CRB 107 l.99`

**Implémente :** [État calculé](../implemente.generated.md#5ebestiaireorc)

### Crypt Ghoul

Folio **338** (ancre `data-folio="338"`, `CRB 108 l.3`) ; profil `CRB 108 l.7-39`. Mouvement : colonne **M** du tableau. Aucune rubrique *Talents* dans le profil.

**Caractéristiques** (`CRB 108 l.13-15`) :

| M | WS          | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|---|-------------|----|----|----|----|----|-----|-----|----|-----|----|
| 4 | 30          | –  | 35 | 40 | 30 | 35 | 25  | 20  | 20 | 5   | 13 |

**Attacks** (`CRB 108 l.19-21`) :

> **Filthy Claws:** (35/+6) — `CRB 108 l.19`

> **Bite:** (35/+6) Lose Momentum to make this Free Attack — `CRB 108 l.21`

**Armour** (`CRB 108 l.25`) :

> **Toughness Bonus:** 4 — `CRB 108 l.25`

**Skills** (`CRB 108 l.29`) :

> Melee (Brawling) 35, Stealth 40, Track 40 — `CRB 108 l.29`

**Traits** (`CRB 108 l.33-35`) :

> **Infected:** Wounded opponents must take an *Easy (+4 SL) Endurance* Test to avoid a Festering Wound — `CRB 108 l.33`

> **Night Vision:** See clearly for 20 yards and extend the illumination distance of light sources by 20 yards — `CRB 108 l.35`

**Optional Traits** (`CRB 108 l.39`) :

> *Bestial, Venom (Challenging)* — `CRB 108 l.39`

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairecrypt-ghoul)

### Gor

Folio **345** (ancre `data-folio="345"`, `CRB 109 l.3`) ; profil `CRB 109 l.7-49`. Mouvement : colonne **M** du tableau. Aucune rubrique *Talents* dans le profil.

**Caractéristiques** (`CRB 109 l.17-19`) :

| M | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|---|----|----|----|----|----|----|-----|-----|----|-----|----|
| 5 | 35 | 30 | 35 | 40 | 30 | 35 | 20  | 20  | 30 | 10  | 14 |

**Attacks** (`CRB 109 l.23-25`) :

> **Hand Weapon:** (45/+7) — `CRB 109 l.23`

> **Horns:** (35/+7) Free Attack only when Charging — `CRB 109 l.25`

**Armour** (`CRB 109 l.29-35`) :

> **Toughness Bonus:** 4 — `CRB 109 l.29`

> **Optional Light Armour:** +1 AP — `CRB 109 l.31`

> **Optional Medium Armour:** +3 AP — `CRB 109 l.33`

> **Optional Shield:** +2 AP when Opposing an attack with *Dodge* or *Melee* — `CRB 109 l.35`

**Skills** (`CRB 109 l.39`) :

> Melee (Basic) 45, Perception 35 — `CRB 109 l.39`

**Traits** (`CRB 109 l.43-45`) :

> **Night Vision:** See clearly for 20 yards and extend the illumination distance of light sources by 20 yards — `CRB 109 l.43`

> **Striding Gait (Woodland):** Suffer no penalties for moving through woodland and +1 SL to all Athletics and Stealth Tests in woodland — `CRB 109 l.45`

**Optional Traits** (`CRB 109 l.49`) :

> *Corruption (Minor), Disease (Packer's Pox), Infected, Infestation, Mark of Chaos, Mutation* — `CRB 109 l.49`

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairegor)

### Ungor

Folio **345** (ancre `data-folio="345"`, `CRB 109 l.3`) ; profil `CRB 109 l.51-83`. Mouvement : colonne **M** du tableau. Aucune rubrique *Talents* dans le profil.

**Caractéristiques** (`CRB 109 l.53-55`) :

| M | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|---|----|----|----|----|----|----|-----|-----|----|-----|----|
| 5 | 30 | 30 | 30 | 35 | 30 | 35 | 30  | 20  | 25 | 10  | 11 |

**Attacks** (`CRB 109 l.59-61`) :

> **Hand Weapon:** (35/+7) — `CRB 109 l.59`

> **Optional Shortbow and Arrows:** (40/+6) 40 yards, *Impale* — `CRB 109 l.61`

**Armour** (`CRB 109 l.65-69`) :

> **Toughness Bonus:** 3 — `CRB 109 l.65`

> **Optional Light Armour:** +1 AP — `CRB 109 l.67`

> **Optional Shield:** +2 AP when Opposing an attack with *Dodge* or *Melee* — `CRB 109 l.69`

**Skills** (`CRB 109 l.73`) :

> Melee (Basic) 35, Perception 35, Track 40, Ranged (Bow) 40, Stealth (Rural) 40 — `CRB 109 l.73`

**Traits** (`CRB 109 l.77-79`) :

> **Night Vision:** See clearly for 20 yards and extend the illumination distance of light sources by 20 yards — `CRB 109 l.77`

> **Striding Gait (Woodland):** Suffer no penalties for moving through woodland and +1 SL to all Athletics and Stealth Tests in woodland — `CRB 109 l.79`

**Optional Traits** (`CRB 109 l.83`) :

> *Corruption (Minor), Disease (Packer's Pox), Infected, Infestation, Mutation* — `CRB 109 l.83`

**Implémente :** [État calculé](../implemente.generated.md#5ebestiaireungor)

### Clanrat

Folio **351** (ancre `data-folio="351"`, `CRB 112 l.3`) ; profil `CRB 112 l.15-53`. Mouvement : colonne **M** du tableau. Aucune rubrique *Talents* dans le profil.

**Caractéristiques** (`CRB 112 l.21-23`) :

| M | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|---|----|----|----|----|----|----|-----|-----|----|-----|----|
| 5 | 30 | 30 | 30 | 30 | 40 | 35 | 30  | 20  | 20 | 15  | 11 |

**Attacks** (`CRB 112 l.27`) :

> **Hand Weapon:** (35/+7) — `CRB 112 l.27`

**Armour** (`CRB 112 l.31-37`) :

> **Toughness Bonus:** 3 — `CRB 112 l.31`

> **Optional Light Armour:** +1 AP — `CRB 112 l.33`

> **Optional Medium Armour:** +3 AP — `CRB 112 l.35`

> **Optional Shield:** +2 AP when Opposing an attack with *Dodge* or *Melee* — `CRB 112 l.37`

**Skills** (`CRB 112 l.41`) :

> Athletics 40, Climb 40, Dodge 40, Melee (Basic) 35, Perception 45, Track 50, Stealth (Underground) 40, Stealth (Urban) 40 — `CRB 112 l.41`

**Traits** (`CRB 112 l.45-49`) :

> **Infected:** Wounded opponents must take an **Easy (+4 SL) Endurance** Test to avoid a Festering Wound — `CRB 112 l.45`

> **Night Vision:** See clearly for 20 yards and extend the illumination distance of light sources by 20 yards — `CRB 112 l.47`

> **Striding Gait (Underground):** Suffer no penalties for moving underground and +1 SL to all Athletics and Stealth Tests when underground — `CRB 112 l.49`

**Optional Traits** (`CRB 112 l.53`) :

> *Disease (Ratte Fever), Mutation, Skittish, Tracker* — `CRB 112 l.53`

**Implémente :** [État calculé](../implemente.generated.md#5ebestiaireclanrat)

## Écart du profil Orc : tableau contre texte

Le tableau de Caractéristiques de l'Orc (`CRB 107 l.61-63`, [ci-dessus](#orc)) reproduit, valeur pour valeur, celui du Goblin (`CRB 107 l.17-19`, [ci-dessus](#goblin)) : `4 | 25 | 30 | 30 | 30 | 20 | 30 | 25 | 20 | 20 | 15 | 11` dans l'ordre M, WS, BS, S, T, I, Ag, Dex, Int, WP, Fel, W (`CRB 107 l.19`, `l.63`).

Le texte du même profil Orc contredit ce tableau :

> **Toughness Bonus:** 4 — `CRB 107 l.73`

> « Endurance 50, Melee (Basic) 40, Ranged (Bow) 35 » — `CRB 107 l.85`

> « Orcs are nasty, brutal, belligerent, and almost immune to pain. Muscular and broad-shouldered, they are built for fighting and will not let something as trivial as a lost arm spoil a good scrap. If no enemies can be found, they fight rival tribes of orcs and goblins, and if there are none, they fight each other. Though less numerous than goblins, they are bigger, tougher, and never let them forget it. Larger orcs are stronger, more aggressive, and command greater prestige, for might equals right in their warlike society. Some ride enormous boars into battle, a sight that rarely fails to terrify. » — `CRB 107 l.57`

Le bonus d'une Caractéristique est son chiffre des dizaines (« The first or 'tens' digit of each Characteristic is its bonus value. » — `CRB 014 l.25`) : un *Toughness Bonus* de 4 suppose une Endurance (T) de 40 à 49, que le tableau donne à 30 ; le texte dit l'Orc *bigger, tougher* que le Goblin, dont il recopie la ligne. Le profil Goblin, lui, est cohérent : *Toughness Bonus* 3 (`CRB 107 l.29`) pour T 30 (`CRB 107 l.19`).

**Constat.** Le tableau Orc est le défaut, le texte du profil n'en est pas un : c'est le tableau qui duplique la section voisine (`CRB 107 l.17-19`), et les rubriques Armour et Skills de l'Orc portent leurs propres valeurs. La duplication est celle du livre imprimé : l'utilisateur a lu au folio 337 la ligne de `CRB 107 l.63` (2026-12-05, MyEdO/game#6009).

**Errata.** La fiche Orc corrigée que l'utilisateur a fournie le 2026-12-05 (MyEdO/game#6009) remplace le tableau : M 4, WS 35, BS 30, S 35, T 45, I 20, Ag 25, Dex 20, Int 18, WP 35, Fel 15, W 14 ([Orc](#orc)). Elle s'accorde au *Toughness Bonus* 4 (`CRB 107 l.73`) et à la rubrique Skills (`CRB 107 l.85`), qu'elle garde. `src/data/especesCrb.json › orcs` en dérive ses Caractéristiques (`CRB 102 l.19`).

**Implémente :** [État calculé](../implemente.generated.md#5ebestiaireecart-du-profil-orc-tableau-contre-texte)

## Gabarits de créature

Un gabarit ajoute à une créature de base des bonus de Caractéristiques, des Compétences à un bonus, des Talents, des dotations et des quotas de sorts ; les Blessures se recalculent (`CRB 113 l.5`, `TT 03 l.342`). Gabarits du cœur 5e : *Leader*, *Commander*, *Soldier*, *Skirmisher*, *Elite*, *Spellcaster*, *Spellcaster Lord* (`CRB 113 l.11-145`). Gabarits de *Tribes and Tribulations*, supplément sans cœur : *Soldier*, *Skirmisher*, *Elite*, *Chief*, *Shaman*, *Warlord*, *Shaman Lord* (`TT 03 l.365-483`). Le *Shaman* et le *Shaman Lord* retirent le Trait *Armour* (`TT 03 l.485-487`). Exclusions d'espèce : `TT 03 l.110`, `TT 03 l.220`, `TT 03 l.276`, `TT 03 l.324`.

Exemples d'application : *Ungrakk's Brayherd* (`CRB 114 l.7-133`), *Night Goblin Chief* (`TT 03 l.345-359`). Aucun des deux ne départage, pour une Compétence que la créature tient déjà, le bonus qui s'ajoute de celui qui la remplace (`CRB 114 l.37`, `TT 03 l.355`) : valeur maison au code.

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairegabarits-de-creature)

### Options du Chef et du Seigneur de guerre

Le *Chief* peut prendre un arc et 12 flèches, et alors *Ranged (Bow)* +10 ; le *Warlord* de même, à +15 (`TT 03 l.425`, `TT 03 l.443`, rubriques *Options*). Au code : les `options` du gabarit, chacune prise par l'auteur, l'option de Compétence requérant celle de l'arc.

**Implémente :** [État calculé](../implemente.generated.md#5ebestiaireoptions-du-chef-et-du-seigneur-de-guerre)

### Monture d'un gabarit

`TT 03 l.343`, `TT 03 l.529-613`.

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairemonture-d-un-gabarit)

### Ogres et gabarits

`TT 03 l.302-304`, `TT 09 l.38-52`.

**Implémente :** [État calculé](../implemente.generated.md#5ebestiaireogres-et-gabarits)

### Gabarits de Troll

Un Troll prend un seul gabarit de type (*River*, *Stone*, *Chaos*, *Bile*), puis des gabarits de personnage seuls ou cumulés (*Old*, *Hungry*, *Hulking*, *Troll Hag*), le *Troll Hag* seulement après le *River Troll* (`TT 10 l.99-111`). Leurs bonus sont négatifs compris, Mouvement compris ; ils ajoutent des Traits, et le *Troll Hag* des sorts nommés (`TT 10 l.117-227`). Les gabarits des Orcs et Gobelins ne s'appliquent pas au Troll (`TT 03 l.324`).

Le Vomissement du *Bile Troll* « follows the rules for the Lore of Nurgle spell *Stream of Corruption* (**WFRP** page 257) » (`TT 10 l.169`). Lecture d'orchestrateur révisable, non entérinée (#6109) : une Attaque gratuite de la forme du Souffle, sans la Difficulté Facile du Vomissement, qui joue ce sort en Projectile magique sans Test de Langue. Le sort et sa résolution sont ceux du cœur 4e ([`../4e/magie.md`](../4e/magie.md#projectiles-magiques)) : le CRB n'en a aucune entrée au catalogue (#1816).

Exemples d'application : *Cragtooth*, *Old Stone Troll*, et *Grua Gribbleback*, *River Troll Hag* (`TT 10 l.299-309`, `TT 10 l.319-335`). Grua se recalcule entière ; Cragtooth imprime Int 15 et *Armour 2*, contre Int 10 (aucune table n'ajoute d'Int) et *Armour 3* du *Stone Troll*.

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairegabarits-de-troll)
