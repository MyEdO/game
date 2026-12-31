# Atlas RAW — Bestiaire & Profils de créature

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Rédigé pour #5216 ; chaque citation est recopiée de `Source/` et vérifiée par script contre le texte. Le champ
> **Implémente** est un lien manuscrit vers le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

Cette fiche couvre, dans le **Bestiary** du CRB, la lecture des Traits optionnels d'un profil et sept profils d'espèce : **Goblin** et **Orc**, **Crypt Ghoul**, **Gor** et **Ungor**, **Clanrat**, **Fenbeast**. Elle couvre cinq profils des peuples du Reikland : **Human Watchman**, **Human Merchant**, **Human Thug**, **Halfling Thief**, **Gnome**, et la troupe nommée d'**Ungrakk**. Elle renvoie à la ligne des autres profils des chapitres 104 à 112 et couvre les localisations des créatures. Elle couvre aussi quatre règles du Trait *Size* en combat (Dégâts, défense contre plus grand, Outnumbering, Swarm) et le changement de Taille d'une créature, les attaques naturelles et les auras (*Bite*, *Breath*, *Horns*, *Tail*, *Tentacles*, *Chill Grasp*, *Ghostly Howl*, *Vomit*, *Corrosive Blood*, *Distracting*, *Hungry*), les Compétences que donne un Trait et *Striding Gait*. Le reste du Bestiary n'est pas couvert ici : les autres définitions des *Creature Traits*, à l'épique 5e #1816. La règle qui crée un Personnage joueur depuis une espèce du Bestiary vit dans [`creation.md`](creation.md#caractéristiques-dune-espèce-du-bestiaire) ; la règle du cœur 4e, dans [`../4e/bestiaire.md`](../4e/bestiaire.md#caractéristiques-aléatoires).

## Sommaire

- [Lire un profil du Bestiary](#lire-un-profil-du-bestiary)
- [Profils d'espèce](#profils-despèce)
- [Goblin](#goblin)
- [Orc](#orc)
- [Crypt Ghoul](#crypt-ghoul)
- [Gor](#gor)
- [Ungor](#ungor)
- [Clanrat](#clanrat)
- [Fenbeast](#fenbeast)
- [Ungrakk's Brayherd](#ungrakks-brayherd)
- [Peuples du Reikland](#peuples-du-reikland)
- [Human Watchman](#human-watchman)
- [Human Merchant](#human-merchant)
- [Human Thug](#human-thug)
- [Halfling Thief](#halfling-thief)
- [Gnome](#gnome)
- [Localisations d'une créature](#localisations-dune-créature)
- [Autres profils du Bestiaire](#autres-profils-du-bestiaire)
- [Gabarits de créature](#gabarits-de-créature)
- [Options du Chef et du Seigneur de guerre](#options-du-chef-et-du-seigneur-de-guerre)
- [Monture d'un gabarit](#monture-dun-gabarit)
- [Ogres et gabarits](#ogres-et-gabarits)
- [Gabarits de Troll](#gabarits-de-troll)
- [Trait Size en combat](#trait-size-en-combat)
- [Montures et bêtes de guerre de Naggaroth (TOS)](#montures-et-bêtes-de-guerre-de-naggaroth-tos)
- [Changer la Taille d'une créature](#changer-la-taille-dune-créature)
- [Blessures par Taille](#blessures-par-taille)
- [Feu, régénération et guérison réservée](#feu-régénération-et-guérison-réservée)
- [Attaques naturelles et auras](#attaques-naturelles-et-auras)
- [Compétences données par un Trait](#compétences-données-par-un-trait)
- [Terrain d'élection](#terrain-délection)

---

## Lire un profil du Bestiary

### Règle

#### Lire un profil › Les lignes

- **Attributs** : les dix Caractéristiques, le Mouvement et les Blessures. (CRB 103 l.25)
- **Une attaque** donne la Compétence, puis les Dégâts avec le Bonus de Force compris : *Lance (30/+7)*. (CRB 103 l.11)
- **Un tir** donne en plus la portée en mètres : *Arc (30/+7) 50 mètres*. (CRB 103 l.13)
- **Griffes, crocs et cornes** : Allonge Personnelle, sans Atout ni Défaut, sauf mention contraire. (CRB 103 l.15)
- **Armure** rappelle le Bonus d'Endurance, l'armure habituelle et les armures en option. (CRB 103 l.17)
- **Traits facultatifs** : ce que tu peux ajouter pour faire ta propre version. (CRB 102 l.13)

**Une créature qui a des mains** peut porter n'importe quelle arme ou armure, et sait s'en servir sans malus. (CRB 103 l.19)

#### Lire un profil › Où le coup porte

- **Quadrupède** : les bras deviennent les pattes avant, les jambes les pattes arrière. (CRB 103 l.5)
- **Oiseau** : les bras deviennent les ailes. (CRB 103 l.5)
- **Deux Tailles de plus que toi** : pas de jet, tu touches ce qui est à ta portée, ou ce que tu vois si tu tires. (CRB 103 l.5)
- **Queue, tentacule ou aile, sur une Blessure Critique** : lance sur le tableau du bras et adapte la description. (CRB 103 l.7)

#### Lire un profil › Serpents et araignées

| Serpent | Araignée | Touché |
|---|---|---|
| 01–19 | 01–09 | Tête |
| – | 10–79 | Pattes |
| 20–00 | 80–00 | Corps |

(CRB 103 l.5)

#### Changer une créature › Ajouter des Traits

**N'importe quelle créature peut recevoir n'importe quel Trait.** C'est le moyen le plus rapide de faire un adversaire. (CRB 102 l.13)

#### Changer une créature › La rendre unique

**Pour chaque Caractéristique** : retire 10 et ajoute 2d10. (CRB 102 l.19)

**Pour en faire un Personnage de joueur**, comme un Soldat ogre ou un Noble vampire : fais ces jets, puis donne-lui une Carrière. (CRB 102 l.19)

#### Changer une créature › Lui donner une Carrière

**Le système des Carrières sert aussi aux adversaires** : tu choisis combien de PX tu leur donnes. (CRB 102 l.15)

### Preuves

Un profil donne l'exemple de base d'une espèce ; on l'adapte en changeant ses Caractéristiques et en ajoutant Compétences, Talents et *Creature Traits*. Tout profil porte un ou plusieurs *Creature Traits* standard ; ses *Optional Traits* sont des variantes courantes de l'espèce (`CRB 102 l.13`).

> « The information presented is for the basic example of each particular individual. You can adapt these entries for variety, or to create more powerful creatures, by changing their Characteristics and adding Skills, Talents, and Creature Traits. The quickest way to create fast NPC adversaries is to use Creature Traits; all creatures come with one or more Creature Traits as standard, but additional ones can be added as required. The listed Optional Traits for a creature present common variants of the species, but you can apply any Trait to any creature if it fits your game. See page 356 for Creature Traits. » — `CRB 102 l.13`

Les Caractéristiques du profil sont des moyennes ; leur individualisation par 2d10 et la création d'un Personnage joueur depuis une espèce de PNJ sont citées dans [`creation.md`](creation.md#caractéristiques-dune-espèce-du-bestiaire) (`CRB 102 l.19`).

Un profil range son équipement sous deux rubriques : **Attacks** (arme et attaques naturelles, avec leurs valeurs entre parenthèses) et **Armour** (*Toughness Bonus*, puis armures). Le chapitre *Bestiary* ne définit pas le préfixe **Optional** d'une ligne d'arme ou d'armure ; il ne définit que les *Optional Traits* (`CRB 102 l.13`).

Une créature bipède à mains peut recevoir toute arme et toute armure du *Consumer Guide* ; elle est réputée avoir les Compétences qu'il faut pour s'en servir sans pénalité (`CRB 103 l.19`).

> « *Armour* and *weapons* given to bipedal creatures with hands are just suggestions. If the GM wishes, such creatures could be armed and armoured with anything from the Consumer Guide, and can be assumed to have any Skills they need to use the items without penalty. » — `CRB 103 l.19`

**Lecture retenue** (#6968) : le « *If the GM wishes* » se tranche ainsi : une créature du Bestiaire dont le profil n'imprime aucune Compétence manie sans pénalité les armes qu'elle porte, celles de ses Traits comme celles qu'une scène lui donne, Atouts compris ; un profil qui imprime des Compétences suit la règle d'une arme maniée sans Augmentation dans son Groupe (`CRB 086 l.19`), sauf à son arme de tir : tout PNJ tire avec elle sans pénalité, que son profil imprime ou non la Compétence (arbitrage du 2026-12-22, #7417).

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairelire-un-profil-du-bestiary)

## Profils d'espèce

Les sept profils, rubrique par rubrique : chaque ligne citée est la ligne verbatim de `Source/`, suivie de sa réf (sans guillemets, car les profils répètent mot pour mot les mêmes lignes de Traits et d'armure, qu'une citation entre guillemets n'ancrerait pas à une seule ligne). Aucun ne porte de rubrique *Talents*.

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

### Fenbeast

Folio **331** (ancre `data-folio="331"`, `CRB 106 l.175`) ; profil `CRB 106 l.179-213`. Mouvement : colonne **M** du tableau. Aucune rubrique *Talents* dans le profil.

**Caractéristiques** (`CRB 106 l.181-183`) :

| M | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|---|----|----|----|----|----|----|-----|-----|----|-----|----|
| 5 | 35 | –  | 50 | 55 | 10 | 15 | 10  | 10  | –  | –   | 40 |

**Attacks** (`CRB 106 l.187`) :

> **Fists:** (40/+14) Magical — `CRB 106 l.187`

**Armour** (`CRB 106 l.191`) :

> **Toughness Bonus:** 5 — `CRB 106 l.191`

**Skills** (`CRB 106 l.195`) :

> Endurance 65, Melee (Brawling) 40 — `CRB 106 l.195`

**Traits** (`CRB 106 l.199-209`) :

> **Construct:** Never Test Int, WP, or Fel; use T for WP if needed, see page 357 for details — `CRB 106 l.199`

> **Dark Vision:** See in the dark as daylight — `CRB 106 l.201`

> **Infected:** Wounded opponents must make an **Easy (+4 SL) Endurance** Test to avoid a Festering Wound — `CRB 106 l.203`

> **Regeneration:** Regain 1d10 Wounds at start of round. A roll of 10 heals a Critical Wound. At 0 Wounds, roll 8+ to regain one Wound. Cannot Regenerate Wounds or Critical Wounds caused by Fire. — `CRB 106 l.205`

> **Size (Large):** See page 360 for implications of size — `CRB 106 l.207`

> **Stupid:** Must pass an **Easy (+4 SL) Intelligence** Test before acting, unless they are directed by a creature without this Trait. — `CRB 106 l.209`

**Optional Traits** (`CRB 106 l.213`) :

> *Frenzy, Hungry, Infestation, Territorial* — `CRB 106 l.213`

**Lecture retenue** (#7422, valeur maison) : le profil imprime une Intelligence et exige un Test d'Intelligence, alors que *Construct* dispense de tout Test d'Intelligence. Les deux lignes tiennent ensemble si la dispense vaut pour une Caractéristique absente : une Caractéristique que le profil imprime se teste, une Caractéristique « – » est réussie d'office.

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairefenbeast)

## Ungrakk's Brayherd

La troupe d'hommes-bêtes de `CRB 114 l.5`, dans les contreforts boisés des Hägercrybs : quatre individus nommés, chacun *Night Vision* et *Striding Gait (Woodland)*. Leurs rubriques *Talents* et *Spells* se lisent au livre.

**Skrakk - Bestigor (Elite)** (`CRB 114 l.11`) :

| M | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|---|----|----|----|----|----|----|-----|-----|----|-----|----|
| 5 | 50 | 30 | 50 | 55 | 45 | 35 | 20  | 20  | 45 | 10  | 19 |

> **Greataxe:** (65/+11) *Damaging, Hack, Unbalanced* — `CRB 114 l.19`

> **Horns:** (35/+9) Free Attack only when Charging — `CRB 114 l.21`

> Cool 60, Dodge 50, Intimidate 60, Leadership 15, Melee (Basic 65, Two-Handed 65), Perception 60 — `CRB 114 l.37`

**Ungrakk - Gor Beastlord (Commander)** (`CRB 114 l.55`) :

| M | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|---|----|----|----|----|----|----|-----|-----|----|-----|----|
| 5 | 55 | 50 | 55 | 50 | 50 | 45 | 20  | 20  | 50 | 25  | 20 |

> **Hand Weapon:** (75/+9) — `CRB 114 l.63`

> **Horns:** (55/+9) Free Attack only when Charging — `CRB 114 l.65`

> Cool 70, Dodge 65, Intimidate 75, Leadership 50, Lore (Warfare) 40, Melee (Basic 75, Two-Handed 75), Perception 70 — `CRB 114 l.81`

**Swilegrakk - Bray Shaman (Spellcaster)** (`CRB 114 l.109`) :

| M | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|---|----|----|----|----|----|----|-----|-----|----|-----|----|
| 5 | 35 | 30 | 35 | 40 | 40 | 35 | 20  | 30  | 40 | 10  | 15 |

> **Hand Weapon:** (45/+7) — `CRB 114 l.117`

> **Horns:** (35/+7) Free Attack only when Charging — `CRB 114 l.119`

> Channelling (*Ghur*) 50, Cool 50, Dodge 45, Intuition 50, Language (Magick) 45, Melee (Basic) 45, Perception 50 — `CRB 114 l.133`

**Guzgog - Ungor Skirmisher** (`CRB 114 l.159`) :

| M | WS | BS | S  | T  | I  | Ag | Dex | Int | WP | Fel | W  |
|---|----|----|----|----|----|----|-----|-----|----|-----|----|
| 5 | 30 | 40 | 30 | 35 | 40 | 45 | 30  | 20  | 35 | 10  | 12 |

> **Hand Weapon:** (30/+7) — `CRB 114 l.167`

> **Shortbow and Arrows:** (50/+6) 40 yards, Impale — `CRB 114 l.169`

> Dodge 55, Ranged (Bow) 50, Stealth (Rural) 55 — `CRB 114 l.183`

**Sources RAW** :
- `CRB 114 l.11-37` — **Skrakk**
- `CRB 114 l.55-81` — **Ungrakk**
- `CRB 114 l.109-133` — **Swilegrakk**
- `CRB 114 l.159-183` — **Guzgog**

**Implémente :** [État calculé](../implemente.generated.md#5ebestiaireungrakk-s-brayherd)

---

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

## Localisations d'une créature

Sur un quadrupède, un résultat au bras touche une patte avant, un résultat à la jambe une patte arrière ; sur un oiseau, le bras devient l'aile. Un serpent n'a que tête et corps ; une araignée, tête, pattes et corps. Contre une créature de deux Tailles de plus que soi, on touche la Localisation la plus proche, ou celle qu'on voit pour un tir (`CRB 103 l.5`).

> « For snakes, a roll of 01–19 hits the head, 20–00 hits the body. For spiders, 01–09 hits the head, 10–79 hits the legs and 80–00 hits the body. » — `CRB 103 l.5`

Une Localisation sans table de Critiques (tentacule, queue, aile) se lit sur la table du bras, l'effet décrit en conséquence (`CRB 103 l.7`).

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairelocalisations-d-une-creature)

## Autres profils du Bestiaire

Les profils des chapitres 104 à 112 que cette fiche ne recopie pas : la donnée jouée vit dans `src/data/creatures.json`, la ligne imprimée au chapitre. Chacun suit le même ordre : tableau des Caractéristiques, *Attacks*, *Armour*, *Skills*, *Talents* s'il en a, *Traits*, *Optional Traits*.

| Profil | Folio | Réf |
|---|---|---|
| **Human** | 319 | `CRB 104 l.7-31` |
| **Halfling** | 319 | `CRB 104 l.33-59` |
| **Dwarf** | 320 | `CRB 104 l.61-93` |
| **High Elf or Wood Elf** | 320 | `CRB 104 l.95-121` |
| **Ogre** | 324 | `CRB 104 l.319-353` |
| **Boar** | 325 | `CRB 105 l.9-39` |
| **Dog** | 325 | `CRB 105 l.45-83` |
| **Giant Rat** | 326 | `CRB 105 l.89-125` |
| **Giant Spider** | 326 | `CRB 105 l.131-167` |
| **Horse** | 327 | `CRB 105 l.173-205` |
| **Wolf** | 327 | `CRB 105 l.211-243` |
| **Bog Octopus** | 328 | `CRB 106 l.11-45` |
| **Cave Squig** | 329 | `CRB 106 l.55-85` |
| **Demigryph** | 329 | `CRB 106 l.91-127` |
| **Dragon** | 330 | `CRB 106 l.137-173` |
| **Fenbeast** | 331 | `CRB 106 l.179-213` |
| **Giant** | 332 | `CRB 106 l.223-249` |
| **Griffon** | 332 | `CRB 106 l.255-287` |
| **Manticore** | 333 | `CRB 106 l.297-335` |
| **Pegasus** | 334 | `CRB 106 l.341-367` |
| **Troll** | 335 | `CRB 106 l.387-423` |
| **Snotling** | 338 | `CRB 107 l.109-137` |
| **Skeleton** | 339 | `CRB 108 l.45-85` |
| **Zombie** | 340 | `CRB 108 l.103-141` |
| **Dire Wolf** | 341 | `CRB 108 l.147-187` |
| **Ghost** | 341 | `CRB 108 l.193-227` |
| **Cairn Wraith** | 342 | `CRB 108 l.233-271` |
| **Tomb Banshee** | 342 | `CRB 108 l.277-313` |
| **Vampire** | 343 | `CRB 108 l.319-355` |
| **Varghulf** | 344 | `CRB 108 l.361-407` |
| **Minotaur** | 346 | `CRB 109 l.89-125` |
| **Cultist** | 347 | `CRB 110 l.11-39` |
| **Mutant** | 347 | `CRB 110 l.45-71` |
| **Chaos Warrior** | 348 | `CRB 110 l.77-107` |
| **Bloodletter of Khorne** | 349 | `CRB 111 l.13-55` |
| **Daemonette of Slaanesh** | 350 | `CRB 111 l.61-97` |
| **Stormvermin** | 352 | `CRB 112 l.61-99` |
| **Rat Ogre** | 352 | `CRB 112 l.105-139` |

**Lire les Dégâts imprimés.** Le nombre entre parenthèses porte le Bonus de Force et, pour une grande créature, ce que sa Taille ajoute.

> « Where a creature does extra damage due to being a particular Size, this is factored in. » — `CRB 103 l.26`

**Contradictions du livre.**
- *High Elf or Wood Elf* : l'arme de base imprime 40 (`CRB 104 l.103`), *Melee (Basic)* 45 (`CRB 104 l.117`) ; la Compétence fait foi.
- *Dire Wolf* : *Track* 10 sous une Initiative de 35, *Cool* 15 pour une créature qui ne teste jamais sa Force Mentale (`CRB 108 l.151`, `CRB 108 l.167`, `CRB 108 l.171`). *Bog Octopus* : *Climb* 65 sous une Force de 80 (`CRB 106 l.15`, `CRB 106 l.27`). Une Compétence ne descend pas sous sa Caractéristique.
- *Ogre* : *Melee* sans Spécialisation (`CRB 104 l.341`) est celle de son arme de base, à la même valeur (`CRB 104 l.327`). *Giant Rat* (`CRB 105 l.109`), *Giant Spider* (`CRB 105 l.151`) et *Crypt Ghoul* (`CRB 108 l.29`) impriment *Stealth* sans Spécialisation : la valeur vaut pour toutes.
- *Troll* : son *Vomit* imprime 55 (`CRB 106 l.399`), sa Capacité de Tir de 15 et les +4 SL du Test Facile (`CRB 115 l.374`).
- *Dwarf* : *Magic Resistance* sans Indice (`CRB 104 l.91`) ; *Troll* : *Magic Resistance 2* (`CRB 106 l.423`), quand le Trait n’a pas d’Indice (`CRB 115 l.174`).

**Autres règles de ces chapitres.** Un *Necromancer* est un *Human* et le gabarit *Spellcaster* ou *Spellcaster Lord* (`CRB 108 l.89`). Tout mort-vivant à *Construct* est lié par la magie (`CRB 108 l.101`). Le *Chaos Troll* porte une ou plusieurs *Mutations* (`CRB 106 l.381`).

**Implémente :** [État calculé](../implemente.generated.md#5ebestiaireautres-profils-du-bestiaire)

## Gabarits de créature

### Règle

#### Gabarits › Appliquer un gabarit

**Un gabarit fait d'une créature ordinaire un adversaire de rang.** Ajoute ses bonus au profil, puis refais le total des Blessures. (CRB 113 l.5, CRB 113 l.25)

### Preuves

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

### Règle

#### La Taille › Les Tailles

| Taille | Exemples |
|---|---|
| Petite | souris, chat, faucon, bébé humain |
| Moyenne | humain, elfe, nain, halfling, rat géant |
| Grande | cheval, ogre, troll |
| Énorme | griffon, vouivre, manticore |
| Monstrueuse | dragon, géant, démon majeur |

(CRB 115 l.210-216)

#### La Taille › Le plus grand frappe

| Taille | Dégâts en plus |
|---|---|
| Petite, Moyenne | aucun |
| Grande, Énorme | Bonus de Force |
| Monstrueuse | 2 × Bonus de Force |

(CRB 115 l.222-226)

Les profils de PNJ les comptent déjà. Rien en plus pour un tir, une attaque gratuite ou une attaque supplémentaire. (CRB 115 l.220)

#### La Taille › Le plus petit se défend

**−2 DR** quand il pare, quel que soit l'écart. Esquiver ne coûte rien. (CRB 115 l.230)

#### La Taille › Peur

**Une créature agressive fait Peur** à qui est plus petit qu'elle. (CRB 115 l.234)

#### La Taille › Quitter le combat

**Le plus grand n'a pas à se désengager** des plus petits. (CRB 115 l.238)

#### La Taille › Force contre Force

- **Deux Tailles d'écart** : le plus grand gagne, sans jet. (CRB 115 l.242)
- **Une Taille d'écart** : le plus petit ne peut gagner qu'avec un Critique. On compare alors les DR. (CRB 115 l.242)

#### La Taille › Le mettre en sous-nombre

| Taille | Compte pour |
|---|---|
| Petite, Moyenne | 1 créature |
| Grande | 2 créatures |
| Énorme | 3 créatures |
| Monstrueuse | 4 créatures |

(CRB 115 l.248-252)

Il faut donc quatre humains pour mettre un ogre en sous-nombre à deux contre un. Quand ce sont les plus grands qui sont en surnombre, chacun compte pour 1. (CRB 115 l.254, CRB 115 l.256)

#### La Taille › Piétiner

**Contre plus petit que soi**, une attaque gratuite en perdant l'Élan : Corps à corps (Bagarre), Dégâts égaux au Bonus de Force. (CRB 115 l.260)

#### La Taille › Blessures

**Total de base** : Bonus de Force + 2 × Bonus d'Endurance + Bonus de Force Mentale. (CRB 115 l.269)

| Taille | Points de Blessure |
|---|---|
| Petite | 2 × Bonus d'Endurance |
| Moyenne | le total de base |
| Grande | le total × 2 |
| Énorme | le total × 4 |
| Monstrueuse | le total × 8 |

(CRB 115 l.268-272)

### Preuves

**Dégâts.** Une créature plus grande que *Average* ajoute son *Strength Bonus* à ses Dégâts, selon sa seule Taille, sans regarder celle de la cible (`CRB 115 l.222-226`). Ni attaque à distance, ni *Free Attack*, ni attaque supplémentaire ; les profils imprimés comptent déjà cette part (`CRB 115 l.220`). Le cœur 4e, lui, lit l'écart de Taille et active la Frappe mortelle ([`../4e/caracteristiques.md`](../4e/caracteristiques.md)) : le 5e n'imprime ni l'un ni l'autre.

| Taille | Dégâts ajoutés | Réf |
|---|---|---|
| *Small*, *Average* | aucun | `CRB 115 l.222-223` |
| *Large*, *Enormous* | SB | `CRB 115 l.224-225` |
| *Monstrous* | 2 × SB | `CRB 115 l.226` |

> « Large creatures do more Damage when they land a hit. These modifiers don't apply to Ranged Attacks, Free Attacks, or extra attacks. NPC profiles already include these modifiers where appropriate. » — `CRB 115 l.220`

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
- `CRB 115 l.218-226` — **Size Combat Modifiers** : Dégâts ajoutés par Taille, au coup normal de mêlée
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

La kharibde et l'hydre ont cinq têtes (`TOS 15 l.183`, `l.233`) ; drakes et dragon des mers partagent la même entrée *Marine Creature* (`TOS 15 l.337`, `l.371`, `l.415`).

> « **Breath (Fire or Poison):** See the **WFRP Core Rulebook** for details of *Breath* attacks » — `TOS 15 l.215`

**Milieu et monte.**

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

---

## Changer la Taille d'une créature

### Règle

#### Changer une créature › La grandir ou la rapetisser

**Par Taille en plus** : 10 de plus en Force et en Endurance, 5 de moins en Agilité. L'inverse pour la rapetisser. Refais ensuite ses Blessures et ses Dégâts. (CRB 115 l.296, CRB 115 l.300)

### Preuves

Par cran de Taille ajouté : *Strength* et *Toughness* +10, *Agility* −5 ; l'inverse pour la rapetisser (`CRB 115 l.296`). L'Indice de Dégâts qui compte déjà le *Strength Bonus* suit la Force changée.

> « If you wish to use Size to make a creature bigger then increase *Strength* and *Toughness* by +10 and reduce *Agility* by -5 per step of size you increase the creature. Reverse this if you wish to make a creature smaller. » — `CRB 115 l.296`

> « *Its Wounds would increase to 26, its fangs would inflict +5 Damage and its Bite would increase to +6 Damage.* » — `CRB 115 l.300`

**Contradiction du livre.** L'exemple de la *Giant Spider* passée *Large* donne +5 à ses crocs (`CRB 115 l.300`), sans le *Strength Bonus* que la règle ajoute à une créature *Large* (`CRB 115 l.224`). Lecture retenue : la règle, soit +5 et +3 de Taille au coup normal ; la *Bite*, *Free Attack*, reste à +6.

**Sources RAW** :
- `CRB 115 l.294-300` — **Adjusting a Creature's Size** : la règle et l'exemple

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairechanger-la-taille-d-une-creature)

---

## Blessures par Taille

La Taille donne la formule des Blessures, cinq lignes (`CRB 115 l.268-272`) :

| *Size* | Blessures | Réf |
|---|---|---|
| *Small* | 2 × TB | `CRB 115 l.268` |
| *Average* | SB + 2 × TB + WPB | `CRB 115 l.269` |
| *Large* | la même, × 2 | `CRB 115 l.270` |
| *Enormous* | la même, × 4 | `CRB 115 l.271` |
| *Monstrous* | la même, × 8 | `CRB 115 l.272` |

> « Larger creatures have more Wounds: » — `CRB 115 l.264`

**Lecture retenue.** Le livre n'a que cinq Tailles ; les trois plus petites de la 4e (Minuscule, Très petite, Petite) prennent la ligne *Small*, avec au moins 1 Blessure quand TB vaut 0. Valeur maison révisable (`sizes.json`, `maison`).

**Sources RAW** :
- `CRB 115 l.262-272` — **Wounds** : Blessures par Taille

**Implémente :** [État calculé](../implemente.generated.md#5ebestiaireblessures-par-taille)

---

## Feu, régénération et guérison réservée

| *Creature Trait* | Effet | Réf |
|---|---|---|
| *Bestial* | un coup de feu qui blesse donne *Broken* | `CRB 115 l.23` |
| *Regeneration* | début de Round : 1d10 Wounds au-dessus de 0, 1 Wound sur 8+ à 0 ; un 10 rend aussi un Critical Wound entier, membre perdu, pénalités et Conditions compris ; jamais ceux du feu | `CRB 115 l.202` |
| *Vampiric* | une *Bite* réussie rend les Wounds que la cible perd, et rien d'autre ne guérit la créature | `CRB 115 l.366` |

> « It shies away from fire and gains a *Broken* Condition if struck and wounded by it. » — `CRB 115 l.23`

> « If they ever roll a 10 for regenerating, they also fully regenerate a Critical Wound, losing all penalties and Conditions associated with it. Any Wounds or Critical Wounds caused by fire may not be regenerated. » — `CRB 115 l.202`

> « Drinking blood in this way is the *only* way they can heal. » — `CRB 115 l.366`

**Lectures retenues.** Un soin ordinaire rend d'abord les Blessures que le feu n'a pas prises, faute d'ordre au livre. *Regeneration* rend ses Blessures à une créature *Vampiric* qui porte les deux Traits (`CRB 108 l.395`, `CRB 108 l.403`). La réserve de *Vampiric* vise les Blessures, pas les Critical Wounds.

**Sources RAW** :
- `CRB 115 l.23` — **Bestial**
- `CRB 115 l.202` — **Regeneration**
- `CRB 115 l.366` — **Vampiric**

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairefeu-regeneration-et-guerison-reservee)

---

## Attaques naturelles et auras

| *Creature Trait* | Déclenchement | Effet | Réf |
|---|---|---|---|
| *Bite* | perdre la Momentum | Free Attack, Damage = Rating, *Strength Bonus* compris | `CRB 115 l.27` |
| *Horns* | charger | Free Attack, Damage SB +4 | `CRB 115 l.130` |
| *Tail* | perdre la Momentum | Free Attack, Damage SB +2 ; *Prone* à une cible plus petite qui perd des Wounds | `CRB 115 l.312` |
| *Tentacles* | un par tentacule | Free Attack, Damage SB +0 ; *Entangled* si elle cause des Dégâts | `CRB 115 l.316` |
| *Chill Grasp* | perdre la Momentum, prendre l'Action | Test opposé ; 1d10 + SL Wounds, hors *Toughness Bonus* et Armour Points ; *Magical* | `CRB 115 l.58` |
| *Ghostly Howl* | perdre la Momentum, une fois par tour | cibles vivantes à portée de voix : 3 *Deafened*, 1d10 Wounds, Critique à la Tête, *Broken* sur un Test de *Cool* raté ; *Magical* | `CRB 115 l.118` |
| *Breath* | Free Attack, tir | Test opposé BS/Dodge contre une cible vue à 20 + TB yards et toute créature à SB yards d'elle ; Damage du Rating ou du Type, plus le SL | `CRB 115 l.41-50` |
| *Vomit* | commencer son tour Engaged, céder Move et Action | Test opposé contre toutes les cibles à 2 yards ; TB +4, *Stunned*, 1 Damage à l'équipement ; une fois toutes les 12 heures | `CRB 115 l.374` |
| *Corrosive Blood* | chaque blessure reçue | 1d10 Damage à toutes les cibles Engaged, un seul jet | `CRB 115 l.74` |
| *Distracting* | présence | −2 SL à tous les Tests des cibles vivantes à *Toughness Bonus* yards, une seule fois | `CRB 115 l.96` |
| *Hungry* | tuer ou neutraliser un adversaire vivant, ou un corps frais | Test de *Cool*, sinon Move et Action perdus | `CRB 115 l.134` |

> « The creature may lose Momentum to make a Free Attack. The Damage equals Rating and includes their Strength Bonus already. » — `CRB 115 l.27`

> « When the creature charges into combat, they may make a Free Attack with their *Horns*, with a Damage of SB +4. » — `CRB 115 l.130`

> « They may lose Momentum to make a Free Attack that does SB +2 Damage. Smaller-*Size* targets that suffer any Wounds from the attack also gain the *Prone* Condition. » — `CRB 115 l.312`

> « They gain one Free Attack per tentacle. Each tentacle's attack does Damage of SB +0. If they cause Damage, they can also give their opponent an *Entangled* Condition, which will initiate a Grapple between the target and that tentacle. If a tentacle is Grappling, use the tentacle's Free Attack to resolve that Grapple, not the creature's Action (see page 167). » — `CRB 115 l.316`

> « If they lose Momentum, then for their Action, they can attempt an Opposed Weapon Skill/Dodge or Melee Test. If they win, the target loses 1d10 + SL Wounds ignoring Toughness Bonus and Armour Points. This attack is *Magical*. » — `CRB 115 l.58`

> « All living targets within a number of yards equal to the creature's Strength who can hear it immediately gain 3 *Deafened* Conditions and suffer 1d10 Wounds ignoring Toughness Bonus and Armour Points; any Critical Wound is dealt to the Head Location. » — `CRB 115 l.118`

> « The attacker makes an Opposed Ballistic Skill/Dodge Test against all targets (the attacker's single roll Opposed by each individual target). If a creature without a BS makes a Breath Attack, count it as having a BS of 30. Losing targets take Rating Damage. » — `CRB 115 l.41`

| Type de *Breath* | Damage sans Rating | Règle du Type | Réf |
|---|---|---|---|
| *Acid* | TB +4 | 1 Damage aux armes et armures portées | `CRB 115 l.43` |
| *Cold* | SB +2 | *Fatigued* ; tant qu'il dure, la cible frappe en dernier et ses adversaires défendent à +1 SL | `CRB 115 l.44` |
| *Electricity* | SB +2 | ignore l'armure de métal ; *Stunned* | `CRB 115 l.45` |
| *Fire* | SB +3 | *Ablaze* | `CRB 115 l.46` |
| *Poison* | TB +2 | *Poisoned* | `CRB 115 l.47` |
| *Smoke* | aucune | fumée qui bloque la vue et cause la *Suffocation*, Toughness Bonus Rounds | `CRB 115 l.48` |

> « The creature is immune to their own *Breath*. This attack is *Magical*. » — `CRB 115 l.50`

> « The Damage you deal on a successful attack is your weapon's Weapon Damage plus the SL of your attack. » — `CRB 036 l.40`

**Damage du *Breath*.** L'attaque suit la règle d'un tir (« As a ranged attack », `CRB 115 l.41`) : le SL du Test opposé à chaque cible s'ajoute à ses Dégâts. Le Rating imprimé prime sur la formule de son Type. Le *Toughness Bonus* de la fumée est celui de la créature.

> « If the creature starts their Turn engaged in combat, they can give up their Move and Action to activate their *Vomit*. » — `CRB 115 l.374`

> « The attacker performs an Opposed Ballistic Skill/Dodge Test against all targets within 2 yards (the attacker's single roll opposed by each individual target). The Test is Easy (+4 SL) for the vomiting creature, due to the close range, and Challenging (+0 SL) for opponents. » — `CRB 115 l.374`

> « A creature may only *Vomit* once every 12 hours. » — `CRB 115 l.374`

> « Every time they are wounded, blood splashes free and all targets Engaged with them take 1d10 Damage (roll once and apply to all targets). » — `CRB 115 l.74`

> « All living targets within a number of yards equal to the creature's Toughness Bonus suffer a -2 SL penalty to all Tests. A target can only suffer this penalty once, no matter how many *Distracting* foes there are. » — `CRB 115 l.96`

> « If they kill or incapacitate a living opponent (or encounter a fresh body), they must pass an **Average (+2 SL) Cool** Test or feast, losing their next Move and Action. » — `CRB 115 l.134`

**Compétence de l'attaque.** Le livre imprime *Melee (Brawling)* aux profils de bêtes et à *Stomp* (`CRB 115 l.260`) ; aucune entrée du tableau ne nomme sa Compétence. Lecture retenue : les attaques naturelles se jouent sous *Melee (Brawling)*, et une *Melee* imprimée sans Spécialisation vaut pour elles.

**Silences du livre.** « starts their Turn engaged in combat » (`CRB 115 l.374`) se lit : Engaged, sans avoir bougé.

**Sources RAW** :
- `CRB 115 l.27`, `CRB 115 l.58`, `CRB 115 l.130`, `CRB 115 l.312`, `CRB 115 l.316` — attaques naturelles
- `CRB 115 l.41-50` — **Breath**
- `CRB 115 l.74`, `CRB 115 l.96`, `CRB 115 l.118`, `CRB 115 l.374` — zones et auras
- `CRB 115 l.134` — **Hungry**

**Implémente :** [État calculé](../implemente.generated.md#5ebestiaireattaques-naturelles-et-auras)

## Compétences données par un Trait

| *Creature Trait* | Compétence | Valeur imprimée | Réf |
|---|---|---|---|
| *Amphibious* | *Swim* | la Caractéristique, +1 SL aux Tests de *Swim* | `CRB 115 l.11` |
| *Blessed*, *Miracles* | *Pray* | Fel +10 | `CRB 115 l.33`, `CRB 115 l.182` |
| *Spellcaster* | *Channelling* (un Vent), *Language (Magick)* | WP +10, Int +10 | `CRB 115 l.280` |
| *Stealthy* | *Stealth (Rural)* | Ag +10 | `CRB 115 l.288` |
| *Tracker* | *Track* | Int +10 | `CRB 115 l.332` |

> « They have the Swim Skill, add +1 SL to all Swim Tests, and move at full Movement through water. » — `CRB 115 l.11`

> « The creature can enact Blessings, the relevant deity is indicated in parentheses. A creature with this Trait has a Pray Skill at Fel + 10 (or more at the GM's discretion). » — `CRB 115 l.33`

> « Add the Spellcaster or Spellcaster Lord template or, if that wouldn't be appropriate, add Channelling (Choose a Wind) (WP +10) and Language (Magick) (Int + 10) as if they were Basic Skills. » — `CRB 115 l.280`

> « They are granted the Stealth (Rural) Skill at Ag +10. » — `CRB 115 l.288`

> « The creature is granted the Track Skill at Int +10. » — `CRB 115 l.332`

**Lecture retenue.** Une Compétence que le profil imprime garde sa valeur : le Trait donne celle que le profil n'a pas. *Tracker* : *Track* se teste sur l'Initiative (`CRB 020 l.265`), le +10 s'y ajoute.

**Sources RAW** :
- `CRB 115 l.11`, `CRB 115 l.33`, `CRB 115 l.182`, `CRB 115 l.280`, `CRB 115 l.288`, `CRB 115 l.332` — *Creature Traits*
- `CRB 020 l.265` — **Track**

**Implémente :** [État calculé](../implemente.generated.md#5ebestiairecompetences-donnees-par-un-trait)

## Terrain d'élection

*Striding Gait (Terrain)* donne +1 SL aux Tests d'*Athletics* et de *Stealth* dans le terrain nommé, et y lève les pénalités de déplacement (`CRB 115 l.292`). Les profils nomment quatre terrains : *Woodland* (*Dragon*, *Giant Spider*, *Goblin*, *Gor*, *Ungor*, *Minotaur*), *Underground* (*Clanrat*, *Stormvermin*, *Troll*), *Wetlands* (*Bog Octopus*, *Dragon*, *Troll*) et *Mountains* (*Troll*).

> « The creature is at home in the listed terrain. They suffer no penalties for moving through the listed terrain and add +1 SL to Athletics and Stealth Tests in the listed terrain. » — `CRB 115 l.292`

**Silences du livre.** Il ne dit pas quels milieux couvre un terrain : la correspondance vit en valeur maison (`src/data/terrains-d-election.json`). Aucune pénalité de déplacement due au terrain n'est jouée : il n'y a rien à lever.

**Sources RAW** :
- `CRB 115 l.290-292` — **Striding Gait (Terrain)**

**Implémente :** [État calculé](../implemente.generated.md#5ebestiaireterrain-d-election)
