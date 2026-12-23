# Atlas RAW — Bestiaire & Profils de créature

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Rédigé pour #5216 ; chaque citation est recopiée de `Source/` et vérifiée par script contre le texte. Le champ
> **Implémente** est un lien manuscrit vers le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

Cette fiche couvre, dans le **Bestiary** du CRB, la lecture des Traits optionnels d'un profil et six profils d'espèce : **Goblin** et **Orc**, **Crypt Ghoul**, **Gor** et **Ungor**, **Clanrat**. Elle couvre cinq profils des peuples du Reikland : **Human Watchman**, **Human Merchant**, **Human Thug**, **Halfling Thief**, **Gnome**. Elle couvre aussi trois règles du Trait *Size* en combat (défense contre plus grand, Outnumbering, Swarm). Le reste du Bestiary n'est pas couvert ici : autres profils, localisations des créatures, les autres définitions des *Creature Traits*, à l'épique 5e #1816 ; le Trait que ces six profils portent sans équivalent au catalogue (*Striding Gait*) relève de #5977. La règle qui crée un Personnage joueur depuis une espèce du Bestiary vit dans [`creation.md`](creation.md#caractéristiques-dune-espèce-du-bestiaire) ; la règle du cœur 4e, dans [`../4e/bestiaire.md`](../4e/bestiaire.md#caractéristiques-aléatoires).

## Sommaire

- [Lire un profil du Bestiary](#lire-un-profil-du-bestiary)
- [Profils d'espèce](#profils-despèce)
- [Goblin](#goblin)
- [Orc](#orc)
- [Crypt Ghoul](#crypt-ghoul)
- [Gor](#gor)
- [Ungor](#ungor)
- [Clanrat](#clanrat)
- [Peuples du Reikland](#peuples-du-reikland)
- [Human Watchman](#human-watchman)
- [Human Merchant](#human-merchant)
- [Human Thug](#human-thug)
- [Halfling Thief](#halfling-thief)
- [Gnome](#gnome)
- [Gabarits de créature](#gabarits-de-créature)
- [Options du Chef et du Seigneur de guerre](#options-du-chef-et-du-seigneur-de-guerre)
- [Monture d'un gabarit](#monture-dun-gabarit)
- [Ogres et gabarits](#ogres-et-gabarits)
- [Gabarits de Troll](#gabarits-de-troll)
- [Trait Size en combat](#trait-size-en-combat)
- [Montures et bêtes de guerre de Naggaroth (TOS)](#montures-et-bêtes-de-guerre-de-naggaroth-tos)

---

## Lire un profil du Bestiary

Un profil donne l'exemple de base d'une espèce ; on l'adapte en changeant ses Caractéristiques et en ajoutant Compétences, Talents et *Creature Traits*. Tout profil porte un ou plusieurs *Creature Traits* standard ; ses *Optional Traits* sont des variantes courantes de l'espèce (`CRB 102 l.13`).

> « The information presented is for the basic example of each particular individual. You can adapt these entries for variety, or to create more powerful creatures, by changing their Characteristics and adding Skills, Talents, and Creature Traits. The quickest way to create fast NPC adversaries is to use Creature Traits; all creatures come with one or more Creature Traits as standard, but additional ones can be added as required. The listed Optional Traits for a creature present common variants of the species, but you can apply any Trait to any creature if it fits your game. See page 356 for Creature Traits. » — `CRB 102 l.13`

Les Caractéristiques du profil sont des moyennes ; leur individualisation par 2d10 et la création d'un Personnage joueur depuis une espèce de PNJ sont citées dans [`creation.md`](creation.md#caractéristiques-dune-espèce-du-bestiaire) (`CRB 102 l.19`).

Un profil range son équipement sous deux rubriques : **Attacks** (arme et attaques naturelles, avec leurs valeurs entre parenthèses) et **Armour** (*Toughness Bonus*, puis armures). Le chapitre *Bestiary* ne définit pas le préfixe **Optional** d'une ligne d'arme ou d'armure ; il ne définit que les *Optional Traits* (`CRB 102 l.13`).

Une créature bipède à mains peut recevoir toute arme et toute armure du *Consumer Guide* ; elle est réputée avoir les Compétences qu'il faut pour s'en servir sans pénalité (`CRB 103 l.19`).

> « *Armour* and *weapons* given to bipedal creatures with hands are just suggestions. If the GM wishes, such creatures could be armed and armoured with anything from the Consumer Guide, and can be assumed to have any Skills they need to use the items without penalty. » — `CRB 103 l.19`

**Lecture retenue** (#6968) : le « *If the GM wishes* » se tranche ainsi : une créature du Bestiaire dont le profil n'imprime aucune Compétence manie sans pénalité les armes qu'elle porte, celles de ses Traits comme celles qu'une scène lui donne, Atouts compris ; un profil qui imprime des Compétences suit la règle d'une arme maniée sans Augmentation dans son Groupe (`CRB 086 l.19`), sauf à son arme de tir : tout PNJ tire avec elle sans pénalité, que son profil imprime ou non la Compétence (arbitrage du 2026-12-22, #7417).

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

> **Optional Shield:** +2 AP and +1 SL when Opposing an attack with *Dodge* or *Melee* — `CRB 107 l.35`

**Skills** (`CRB 107 l.39`) :

> Dodge 35, Melee (Basic) 30, Perception 25, Ranged (Bow) 35, Stealth (Rural) 35, Stealth (Underground) 35 — `CRB 107 l.39`

**Traits** (`CRB 107 l.43-49`) :

> **Afraid (Elves):** Elves cause *Fear* against this creature, see page 183 for details — `CRB 107 l.43`

> **Animosity (Orcs and Goblins):** The creature dislikes orcs and goblins, see page 183 — `CRB 107 l.45`

> **Infected:** Wounded opponents must make an **Easy (+4 SL) Endurance** Test to avoid a Festering Wound — `CRB 107 l.47`

> **Night Vision:** See clearly for 20 yards and extend the illumination distance of light sources by 20 yards — `CRB 107 l.49`

**Optional Traits** (`CRB 107 l.53`) :

> *Dark Vision, Hatred (Dwarfs), Striding Gait (Woodland), Venom* — `CRB 107 l.53`

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairegoblin)

### Orc

Folio **337** (ancre `data-folio="337"`, `CRB 107 l.55`) ; profil `CRB 107 l.55-99`. Mouvement : colonne **M** du tableau. Aucune rubrique *Talents* dans le profil.

**Caractéristiques** (`CRB 107 l.61-63`) :

| M   | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|-----|----|----|----|----|----|----|-----|-----|----|-----|----|
| 4   | 35 | 30 | 35 | 45 | 20 | 25 | 20  | 18  | 35 | 15  | 14 |

**Attacks** (`CRB 107 l.67-69`) :

> **Hand Weapon: (40/+7)** — `CRB 107 l.67`

> **Optional Bow and Arrows: (35/+7) 50 yards,** *Impale* — `CRB 107 l.69`

**Armour** (`CRB 107 l.73-81`) :

> **Toughness Bonus:** 4 — `CRB 107 l.73`

> **Optional Light Armour:** +1 AP — `CRB 107 l.75`

> **Optional Medium Armour:** +3 AP — `CRB 107 l.77`

> **Optional Helmet:** +2 AP to Head — `CRB 107 l.79`

> **Optional Shield:** +2 AP and +1 SL when Opposing an attack with *Dodge* or *Melee* — `CRB 107 l.81`

**Skills** (`CRB 107 l.85`) :

> Endurance 50, Melee (Basic) 40, Ranged (Bow) 35 — `CRB 107 l.85`

**Traits** (`CRB 107 l.89-95`) :

> **Animosity (Orcs and Goblins):** The creature dislikes orcs and goblins, see page 183 — `CRB 107 l.89`

> **Belligerent:** As long as they possess Momentum and their opponent does not, they are immune to *Fear* — `CRB 107 l.91`

> **Infected:** Wounded opponents must make an **Easy (+4 SL) Endurance** Test to avoid a Festering Wound — `CRB 107 l.93`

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

> **Infected:** Wounded opponents must make an *Easy (+4 SL) Endurance* Test to avoid a Festering Wound — `CRB 108 l.33`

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

> **Optional Shield:** +2 AP and +1 SL when Opposing an attack with *Dodge* or *Melee* — `CRB 109 l.35`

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

> **Optional Shield:** +2 AP and +1 SL when Opposing an attack with *Dodge* or *Melee* — `CRB 109 l.69`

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

> **Optional Shield:** +2 AP and +1 SL when Opposing an attack with *Dodge* or *Melee* — `CRB 112 l.37`

**Skills** (`CRB 112 l.41`) :

> Athletics 40, Climb 40, Dodge 40, Melee (Basic) 35, Perception 45, Track 50, Stealth (Underground) 40, Stealth (Urban) 40 — `CRB 112 l.41`

**Traits** (`CRB 112 l.45-49`) :

> **Infected:** Wounded opponents must make an **Easy (+4 SL) Endurance** Test to avoid a Festering Wound — `CRB 112 l.45`

> **Night Vision:** See clearly for 20 yards and extend the illumination distance of light sources by 20 yards — `CRB 112 l.47`

> **Striding Gait (Underground):** Suffer no penalties for moving underground and +1 SL to all Athletics and Stealth Tests when underground — `CRB 112 l.49`

**Optional Traits** (`CRB 112 l.53`) :

> *Disease (Ratte Fever), Mutation, Skittish, Tracker* — `CRB 112 l.53`

**Implémente :** [État calculé](../implemente.generated.md#5ebestiaireclanrat)

## Peuples du Reikland

Profils de *The Peoples of the Reikland* portés au bestiaire en entrées propres (#7378), rubrique par rubrique : chaque ligne citée est la ligne verbatim de `Source/`, suivie de sa réf. Les profils génériques du chapitre (*Human*, *Halfling*, *Dwarf*, *High Elf or Wood Elf*) et l'*Ogre* ne sont pas couverts ici : ils relèvent de #1816.

### Human Watchman

Folio **321** (ancre `data-folio="321"`, `CRB 104 l.123`) ; profil `CRB 104 l.123-161`. Mouvement : colonne **M** du tableau.

**Caractéristiques** (`CRB 104 l.129-131`) :

| M              | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|----------------|----|----|----|----|----|----|-----|-----|----|-----|----|
| 4              | 45 | 30 | 40 | 30 | 40 | 35 | 30  | 30  | 30 | 30  | 13 |

**Attacks** (`CRB 104 l.135-137`) :

> **Dagger:** (55/+6) — `CRB 104 l.135`

> **Hand Weapon:** (55/+8) — `CRB 104 l.137`

**Armour** (`CRB 104 l.141-143`) :

> **Toughness Bonus:** 3 — `CRB 104 l.141`

> **Leather Jack:** +1 AP to Arms and Body — `CRB 104 l.143`

**Skills** (`CRB 104 l.147`) :

> Athletics 40, Cool 40, Dodge 40, Gossip 40, Haggle 35, Intimidate 45, Melee (Basic) 55, Perception 50, Ranged (Bow) 35 — `CRB 104 l.147`

**Talents** (`CRB 104 l.151-157`) :

> **Acute Sense (Sight):** May take Perception Tests to detect normally imperceptible details with the associated sense — `CRB 104 l.151`

> **Nose for Trouble:** Advantage on Intuition Tests, and can usually tell where to gamble, fight, or get stinking drunk — `CRB 104 l.153`

> **Supportive:** Advantage and no penalty on Tests to Charm those of higher Status — `CRB 104 l.155`

> **Warrior Born:** +5 WS already added to profile — `CRB 104 l.157`

**Trappings** (`CRB 104 l.161`) :

> Cloak, Clothing, Copper Badge, Dagger, Hand Weapon, Lamp Oil, Lantern and Pole, Leather Jack, Hat, Pouch containing 1d10 Silver Shillings, Sling Bag containing Lunch, Uniform — `CRB 104 l.161`

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairehuman-watchman)

### Human Merchant

Folio **321** ; profil `CRB 104 l.163-197`. Mouvement : colonne **M** du tableau.

**Caractéristiques** (`CRB 104 l.169-171`) :

| M | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|---|----|----|-------------|----|----|-----------|----|-----------|----|-----|----|
| 4 | 30 | 30 | 30          | 30 | 30 | 40        | 30 | 40        | 35 | 45  | 12 |

**Attacks** (`CRB 104 l.175`) :

> **Dagger:** (35/+5) — `CRB 104 l.175`

**Armour** (`CRB 104 l.179`) :

> **Toughness Bonus:** 3 — `CRB 104 l.179`

**Skills** (`CRB 104 l.183`) :

> Animal Care 45, Charm 50, Charm Animal 40, Drive 45, Evaluate 50, Gossip 55, Haggle 55, Intuition 35, Melee (Basic) 35, Navigation 45 — `CRB 104 l.183`

**Talents** (`CRB 104 l.187-193`) :

> **Gregarious:** Advantage on Gossip Tests and can usually tell where in a settlement gossip is likely to be exchanged — `CRB 104 l.187`

> **Strong Back:** Adds +1 SL to Opposed Strength Tests, and can carry an additional Encumbrance point — `CRB 104 l.189`

> **Super Numerate:** Advantage on Evaluate Tests, and can keep track of the passage of time accurately while conscious — `CRB 104 l.191`

> **Suave:** +5 Fel already added to profile — `CRB 104 l.193`

**Trappings** (`CRB 104 l.197`) :

> Abacus, Canvas Tarpaulin, Cloak, Clothing, Dagger, Hat, Mule and Cart containing Wares, Pouch containing 3d10 Shillings, Sling Bag containing Lunch — `CRB 104 l.197`

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairehuman-merchant)

### Human Thug

Folio **322** (ancre `data-folio="322"`, `CRB 104 l.199`) ; profil `CRB 104 l.199-239`. Mouvement : colonne **M** du tableau.

**Caractéristiques** (`CRB 104 l.205-207`) :

| M          | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|------------|----|----|----|----|----|----|-----|-----|----|-----|----|
| 4          | 40 | 30 | 45 | 40 | 35 | 30 | 30  | 30  | 30 | 30  | 15 |

**Attacks** (`CRB 104 l.211-215`) :

> **Dagger:** (50/+6) — `CRB 104 l.211`

> **Hand Weapon:** (50/+8) — `CRB 104 l.213`

> **Knuckledusters:** (45/+6) — `CRB 104 l.215`

**Armour** (`CRB 104 l.219-221`) :

> **Toughness Bonus:** 4 — `CRB 104 l.219`

> **Leather Jack:** +1 AP to Arms and Body — `CRB 104 l.221`

**Skills** (`CRB 104 l.225`) :

> Charm 35, Consume Alcohol 45, Cool 40, Dodge 35, Gamble 35, Gossip 35, Haggle 35, Intimidate 55, Melee (Basic) 50, Melee (Brawling) 45, Stealth (Urban) 35 — `CRB 104 l.225`

**Talents** (`CRB 104 l.229-235`) :

> **Briber:** Advantage on Bribery Tests — `CRB 104 l.229`

> **Cardsharp:** When making an Opposed Gamble Test, if the NPC rolls a double, they may reroll their opponent's Test — `CRB 104 l.231`

> **Iron Jaw:** The first time in an encounter the NPC gains one or more *Stunned* Conditions, they gain one less — `CRB 104 l.233`

> **Very Strong:** +5 S already added to profile — `CRB 104 l.235`

**Trappings** (`CRB 104 l.239`) :

> Clothing, Dagger, Hand Weapon, Hood, Knuckledusters, Leather Jack, Pouch containing 3d10 Brass Pennies, Sling Bag containing 2 Candles and 5 Matches — `CRB 104 l.239`

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairehuman-thug)

### Halfling Thief

Folio **322** ; profil `CRB 104 l.241-279`. Mouvement : colonne **M** du tableau.

**Caractéristiques** (`CRB 104 l.247-249`) :

| M | WS             | BS | S | T | I | Ag | Dex | Int | WP | Fel | W |
|---|----------------|----|---|---|---|----|-----|-----|----|-----|---|
| 3 | 20             | 40 | 30 | 20 | 55 | 40 | 50 | 30 | 40 | 40 | 10 |

**Attacks** (`CRB 104 l.253`) :

> **Dagger:** (25/+5) — `CRB 104 l.253`

**Armour** (`CRB 104 l.257-259`) :

> **Toughness Bonus:** 2 — `CRB 104 l.257`

> **Leather Jerkin:** +1 AP to Body — `CRB 104 l.259`

**Skills** (`CRB 104 l.263`) :

> Athletics 45, Climb 35, Dodge 50, Intuition 60, Melee (Basic) 25, Perception 65, Pick Lock 55, Sleight of Hand 55, Stealth (Urban) 50 — `CRB 104 l.263`

**Talents** (`CRB 104 l.267-275`) :

> **Acute Sense (Taste):** May take Perception Tests to detect normally imperceptible details with the associated sense — `CRB 104 l.267`

> **Catfall:** Advantage on Athletics Tests made while falling and may make Athletics Tests to reduce Damage while falling — `CRB 104 l.269`

> **Flee!:** Tests to flee as the Quarry in a Pursuit benefit from +1 SL — `CRB 104 l.271`

> **Night Vision:** See clearly for 20 yards and extend the illumination distance of light sources by 20 yards — `CRB 104 l.273`

> **Resistance (Chaos):** Automatically pass first Test to resist Corruption each session, Advantage on all further such Tests — `CRB 104 l.275`

**Trappings** (`CRB 104 l.279`) :

> Clothing, Crowbar, Dagger, Hood, Leather Jerkin, Pouch containing 3d10 Brass Pennies, Sack, Sling Bag containing 2 Candles and 1d10 Matches — `CRB 104 l.279`

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairehalfling-thief)

### Gnome

Folio **323** (ancre `data-folio="323"`, `CRB 104 l.281`) ; profil `CRB 104 l.281-313`. Mouvement : colonne **M** du tableau.

**Caractéristiques** (`CRB 104 l.289-291`) :

| M | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|---|----|----|----|----|----|----|-----|-----|----|-----|----|
| 4 | 40 | 30 | 30 | 20 | 30 | 40 | 40  | 30  | 40 | 25  | 11 |

**Attacks** (`CRB 104 l.295`) :

> **Hand Weapon:** (45/+7) — `CRB 104 l.295`

**Armour** (`CRB 104 l.299-303`) :

> **Toughness Bonus:** 2 — `CRB 104 l.299`

> **Optional Leather Jerkin:** +1 AP to Body — `CRB 104 l.301`

> **Optional Helmet:** +2 AP to Head — `CRB 104 l.303`

**Skills** (`CRB 104 l.307`) :

> Charm Animal 45, Melee (Basic) 45, Stealth (Rural) 40 — `CRB 104 l.307`

**Traits** (`CRB 104 l.311-313`) :

> **Hatred (Orcs and Goblins):** Must attack by fastest and most deadly means possible, +1 SL on Melee and Ranged Tests, immune to *Intimidate* and *Fear* caused by them — `CRB 104 l.311`

> **Night Vision:** See clearly for 20 yards and extend the illumination distance of light sources by 20 yards — `CRB 104 l.313`

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairegnome)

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

## Trait Size en combat

**Défense contre plus grand.** Le combattant qui se défend en *Melee* lors d'un Test opposé contre une créature plus grande subit **−2 SL**, un malus fixe quel que soit l'écart de Taille (`CRB 115 l.230`) ; le cœur 4e retire 2 DR par catégorie d'écart ([`../4e/bestiaire.md`](../4e/bestiaire.md)). L'Esquive (*Dodge*) n'est pas une *Melee Skill* : elle n'y est pas soumise.

> « When fighting a creature of larger size, you suffer a penalty of -2 SL when using *Melee* to defend in an Opposed Test. It is better to dodge a giant swinging a tree trunk than try to parry it! » — `CRB 115 l.230`

**Outnumbering.** Pour savoir si elle est surpassée en nombre, une créature compte selon sa Taille : *Small* et *Average* 1, *Large* 2, *Enormous* 3, *Monstrous* 4 (`CRB 115 l.246-252`) ; l'exemple compte aussi les créatures *Large* du camp qui surpasse (`CRB 115 l.254`) ; une créature plus grande que celle qu'elle surpasse compte 1 (`CRB 115 l.256`). La règle d'Outnumbering elle-même : [`combat.md`](combat.md#outnumbering--outnumbering-et-surrounded) (`CRB 036 l.191`).

> « Larger creatures count as several creatures for the sake of working out if they are outnumbered in combat.
>
> - **Small:** Counts as 1 creature
> - **Average:** Counts as 1 creature
> - **Large:** Counts as 2 creatures
> - **Enormous:** Counts as 3 creatures
> - **Monstrous:** Counts as 4 creatures » — `CRB 115 l.246-252`

> « So, you would need 4 *Size (Average)* creatures to outnumber a *Size (Large)* creature by 2 to 1, or 4 *Size (Large)* creatures to outnumber a *Size (Monstrous)* creature by 2 to 1. » — `CRB 115 l.254`

> « Conversely, since larger opponents are daunting enough, they do not count as multiple opponents when working out if they receive a bonus for outnumbering smaller creatures. Thus, 2 *Size (Large)* Ogres outnumber 1 *Size (Average)* Human 2 to 1, not 4 to 1. » — `CRB 115 l.256`

**Swarm.** Une *Swarm* compte pour une seule créature et ignore toutes les règles du Trait *Size* (`CRB 115 l.308`).

> « Swarms are large numbers of the same creature acting as one. The swarm counts as a single creature that ignores the Psychology rules (see page 183), and can ignore the Engaged rules when using its Move. All opponents Engaged with a Swarm automatically lose 1 Wound at the end of every Round as the Swarm overwhelms anything close. The Swarm has five times the Wounds of a normal example of the creature and gains +10 Weapon Skill. Any attempts to shoot the Swarm gain a +4 SL bonus to hit. Swarms ignore all the *Size*  Creature Trait rules. » — `CRB 115 l.308`

**Sources RAW** :
- `CRB 115 l.228-230` — **Defending Against Big Creatures** : −2 SL fixe à la défense en *Melee*
- `CRB 115 l.244-256` — **Outnumbering Larger Creatures** : compte par Taille, exemple, exception du plus grand qui surpasse
- `CRB 115 l.308` — **Swarm** : une seule créature, hors des règles de *Size*

**Voir aussi** :

- [`combat.md`](combat.md#outnumbering--outnumbering-et-surrounded) — Outnumbering et Surrounded
- [`combat.md`](combat.md#melee-weapon-reach) — Reach en défense (`CRB 086 l.47`)

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairetrait-size-en-combat)

## Montures et bêtes de guerre de Naggaroth (TOS)

**Règle RAW** : le supplément VO donne les profils du cœur 5e des bêtes elfes noires. Chaque profil liste ses attaques avec leur valeur et leurs Dégâts, son Armure, ses Compétences et ses Traits.

> « Dark steeds are descended from the horses of Ellyrion and twisted by magic and privation, becoming something altogether more sinister. They are vicious creatures with a taste for flesh, but fine mounts, being swift and sure-footed, as dangerous as their masters. » — `TOS 15 l.9`

> « Dark pegasi make their nests on the Iron Mountains' northernmost peaks. Young pegasi are stolen from these eyries and the majority are sold in Ghrond, for such steeds are favoured by the sorceresses of the Dark Convent. Supreme Sorceress Xalthea and Netathi Fellwhisper keep dark pegasi stabled in *Temple of Spite*. » — `TOS 15 l.45`

> « The kharibdyss is a loathsome beast, seldom seen on land. Untold numbers churn the murky deep off Naggaroth's western coastline, sating their hunger on any creature foolish enough to cross their path. Beastmasters use magic and violence to break their will and shackle them as warbeasts. See page 144 of **Sea of Claws** for more detail. » — `TOS 15 l.145`

> « Only as the dark elves would look upon a hydra's vicious glory and deem it insufficient. Ever since the Dread King's beastmasters first tamed the creatures, the Naggarothi have experimented to raise their raw ferocity and power. » — `TOS 15 l.201`

> « Helldrakes are sinuous sea serpents with dragon-like heads and a maw lined with spine-like teeth. Pack hunters who overcome their marine prey through animal cunning and tenacious ferocity, helldrakes are known to devolve into feeding frenzies, churning the water into bloody froth as they fight for choice morsels. They reside in Naggaroth's shallower waters, following raiding ships to feed off the bounty of dead they leave behind. » — `TOS 15 l.307`

> « Sea dragons are among the ocean's largest creatures. They hold a striking resemblance to their airborne kin, but their bodies are bloated and wingless, adapted to chill waters. Their once-mighty limbs are now claw-tipped flippers, while their long, serpentine tails churn the water into frothing foam. They are capable of tearing apart ships with their teeth or smashing them to splinters with their tail. Whether they were true dragons corrupted by dark magic or a separate species is unknown; their minds are bestial and closed to all. » — `TOS 15 l.387`

**Many Heads.** Une créature à plusieurs têtes compte ses têtes pour les blessures critiques, les attaques et les états.

> « The creature has more than one head. If a Critical Wound affecting the head stuns, kills, or renders the creature unconscious it will only affect the creature once all the heads are either disabled or affected to a similar degree. If the creature has the Bite, Horns, or Tongue Traits it can make a number of free attacks equal to the number of healthy heads. The creature benefits from +2 SL to Perception Tests whilst it has at least two healthy heads. » — `TOS 15 l.251`

> « **Many Heads 5:** The creature has 5 heads, see page 47 for details. » — `TOS 15 l.233`

> « **Breath (Fire or Poison):** See the **WFRP Core Rulebook** for details of *Breath* attacks » — `TOS 15 l.215`

**Milieu et monte.**

> « **Marine Creature:** The creature's profile assumes they are in an aquatic environment and they move their full M in water. If they are removed from the water, their M drops to 1 and all Tests they make suffer from −2 SL. The creature needs to be moist to breathe properly. If they are removed from the water, they must be regularly doused with water or they will begin to suffocate. » — `TOS 15 l.415`

> « **Cold-blooded:** May reverse failed Cool Tests. If they gain the *Surprised* Condition, it is not lost the first time it should be. » — `TOS 15 l.127`

> « Stupid (Replaces Bestial if Trained), Trained (Broken, Mount, War) » — `TOS 15 l.135`

> « **Strider (Mountains, Wetlands):** Suffer no penalties for moving through mountains or wetland and +1 SL to all Athletics and Stealth Tests in mountains or wetland. » — `TOS 15 l.241`

**Sources RAW** :
- `TOS 15 l.9-41` — Dark Steed
- `TOS 15 l.45-97` — Dark Pegasus
- `TOS 15 l.101-135` — Naggarothi Cold One
- `TOS 15 l.145-199` — Kharibdyss
- `TOS 15 l.201-251` — War Hydra, *Many Heads*
- `TOS 15 l.263-303` — Harpy
- `TOS 15 l.307-379` — Helldrake, Juvenile Helldrake
- `TOS 15 l.387-419` — Sea Dragon

**Voir aussi** :
- [Trait Size en combat](#trait-size-en-combat)

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairemontures-et-betes-de-guerre-de-naggaroth-tos)
