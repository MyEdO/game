# Atlas RAW — Familiers (Vents de Magie, Archives of the Empire III)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> ⚠️ Agent-généré + vérifié (passe adversariale). Chaque champ **Implémente** référence
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Deux sortes de familiers](#deux-sortes-de-familiers)
- [Trouver un animal doué](#trouver-un-animal-doué)
- [Apprivoiser, s'harmoniser, se lier](#apprivoiser-sharmoniser-se-lier)
- [Naissance d'un familier animal](#naissance-dun-familier-animal)
- [Naissance d'un familier créé](#naissance-dun-familier-créé)
- [Ce qu'un familier apporte à son maître](#ce-quun-familier-apporte-à-son-maître)
- [Comportement et communication](#comportement-et-communication)
- [Avancement d'un familier](#avancement-dun-familier)
- [États, maladies, soins d'un familier créé](#états-maladies-soins-dun-familier-créé)
- [Corruption et mort d'un familier](#corruption-et-mort-dun-familier)

---

## Deux sortes de familiers

**Sources RAW :** `VDM 13 l.186-195`, `l.201`, `l.203-210` · `ADE3 65 l.5`, `l.11` · `ADE3 66 l.30`

### Règle

#### En avoir un › Deux sortes de familiers

**Créé par magie.** Il en existe trois : de combat, garde du corps ; de pouvoir, qui aide à lancer des sorts ; de sorts, magicien lui-même. (VDM 13 l.189)

| Le Domaine du sorcier | Le familier qu'il peut créer |
|---|---|
| Un Domaine de Collège, le Chaos ou la Démonologie | combat, pouvoir ou sorts |
| Nécromancie | combat ou pouvoir |
| Sorcellerie, Magie naturelle | pouvoir |

(VDM 13 l.203-210)

**Un animal doué.** Blaireau, chat, corbeau, renard, hibou ou hermine. C'est toujours un familier de pouvoir. Rien à sacrifier pour le lier, mais sa mort te blesse. (ADE3 65 l.5, ADE3 66 l.5)

**Leur différence.** L'animal mange, dort et respire, et n'a pas de mains. On ne choisit pas sa forme, et il apprend moins. En échange, il attire moins l'œil. (ADE3 66 l.29, ADE3 66 l.33, ADE3 66 l.35)

**Sa taille.** Rarement plus grand qu'un gros chat. Celui de combat approche un Halfling. (VDM 13 l.201)

### Preuves

- Le familier **créé** naît du Rituel *Créer un familier* ([règle et NI](magie.md#créer-un-familier--traits-de-familier-vdm)) : de **combat**, de **pouvoir** ou de **sorts**, selon le Domaine de son créateur.
- Le familier **animal** (blaireau, chat, corbeau, renard, hibou, hermine) est une bête sauvage sensible à l'Aethyr, liée par le Rituel *Spirit-Bonding*. C'est un familier de pouvoir ; aucun sacrifice n'est demandé, mais sa mort éprouve son maître.

> **Verbatim** (`ADE3 65 l.5`) : « Unlike homunculi, which absorb a portion of the wizard's soul-energy during creation, gifted animals are spirit-bonded without any initial sacrifice. »

**Implémente :** [État calculé](../implemente.generated.md#4efamiliersdeux-sortes-de-familiers)

**Voir aussi :** [Créer un familier — Traits de familier (VDM)](magie.md#créer-un-familier--traits-de-familier-vdm)

---

## Trouver un animal doué

**Sources RAW :** `ADE3 69 l.5-13`

### Règle

#### En avoir un › Trouver un animal doué

**Guetter la nuit**, avec *Seconde vue* ou *Perception de la magie*. Test de Perception (−20) par nuit. L'espèce est au hasard, adulte à 75 %. (ADE3 69 l.5)

**Chercher un gîte.** Test de Survie en extérieur (+0) ou de Pistage (+20). Tu choisis l'espèce. Une chance sur deux d'y trouver un jeune doué. Une bête qui défend son gîte est *Territoriale*, et l'Emprise sur les animaux s'y fait à (−30). (ADE3 69 l.7)

**L'appeler en méditant dans les bois**, avec *Harmonisation aethyrique*. Test de Focalisation (−10) par nuit. Le MJ choisit l'espèce, une chance sur deux qu'il soit jeune. Il vient à 1 mètre, et reste à apprivoiser. (ADE3 69 l.9, ADE3 69 l.11)

**L'acheter**, par l'Activité *Passer commande*, Disponibilité Exotique. Tu choisis l'espèce, et il est déjà apprivoisé. 200 CO le jeune, 100 CO l'adulte, avant marchandage. (ADE3 69 l.13)

Un jeune s'habitue mieux à toi qu'un adulte. (ADE3 69 l.7)

### Preuves

| Voie | Condition | Test | Issue |
|---|---|---|---|
| Guetter la nuit | *Seconde vue* ou *Perception de la magie* | Perception Difficile (−20), par nuit | espèce au hasard ; 75 % adulte, 25 % jeune |
| Trouver le gîte | aucune ; espèce au choix | Survie en extérieur Intermédiaire (+0) ou Pistage Accessible (+20) | 50 % de chances d'y trouver un jeune doué ; la bête y est *Territoriale* et l'Emprise sur les animaux Très difficile (−30) |
| Méditer dans les bois | *Harmonisation aethyrique* | Focalisation Complexe (−10), par nuit | espèce choisie par le MJ ; 50 % jeune, 50 % adulte ; elle s'approche à 1 mètre |
| Acheter | un marchand spécialisé, Activité *Passer commande* | Disponibilité Exotique | espèce au choix ; 200 CO un jeune, 100 CO un adulte, avant marchandage ; déjà apprivoisé |

> **Verbatim** (`ADE3 69 l.13`) : « The standard cost for a gifted young animal before Haggling is 200 GC (100 GC for a mature animal). The caster may choose the species. Animals purchased by this method have already been tamed. »

**Implémente :** [État calculé](../implemente.generated.md#4efamilierstrouver-un-animal-doue)

---

## Apprivoiser, s'harmoniser, se lier

**Sources RAW :** `ADE3 70 l.5-23`

### Règle

#### En avoir un › Lier un animal

1. **Apprivoise-le** par l'Activité *Dressage*, avec Dressage ou avec Emprise sur les animaux. *Affinité avec les animaux* réussit d'office avec la seconde. Une bête sauvage adulte : Test à (−10). (ADE3 70 l.5)
2. **Garde-le près de toi une semaine**, à 2 à 4 mètres, sauf quand tu dors. Pas de Test. (ADE3 70 l.7)
3. **Accomplis le Rituel du lien** : NI 30, tout Domaine, 150 PX pour l'apprendre. (ADE3 70 l.11)
4. **Raté** : recommence la semaine avant de réessayer. (ADE3 70 l.19)

**Il se calme.** Apprivoisé, il n'est plus *Bestial*. Après la semaine, il n'est plus *Nerveux*. (ADE3 70 l.5, ADE3 70 l.7)

**Plusieurs animaux.** Le NI double pour chaque animal déjà lié. (ADE3 70 l.23)

### Preuves

1. **Apprivoiser** : Activité *Dressage*, par Dressage (briser) ou par **Emprise sur les animaux** (se lier d'amitié ; *Affinité avec les animaux* y réussit d'office). Une bête sauvage adulte se tient à Complexe (−10). L'animal gagne *Dressé (Dompté)*, qui annule *Bestial*.
2. **S'harmoniser** : une semaine de proximité constante (2 à 4 mètres), sans Test. L'animal gagne *Dressé (Magie)*, qui annule *Nerveux*.
3. **Se lier** : Rituel *Spirit-Bonding* (nom maison en jeu : « Lien spirituel »), NI 30, tout Domaine, 150 PX d'apprentissage. Le NI double pour chaque familier animal déjà lié. Échec : l'animal perd *Dressé (Magie)* et une nouvelle semaine d'harmonisation est due.

> **Verbatim** (`ADE3 70 l.5`) : « Befriending is resolved using the **Charm Animal** Skill instead of **Animal Training** (the *Animal Affinity* Talent grants autosuccess for befriending). Mature wild animals are harder to train; reduce **Animal Training** or **Charm Animal** Tests to **Difficult (–10)**. »
> **Verbatim** (`ADE3 70 l.23`) : « the CN of the spirit-bonding ritual is doubled for every existing animal familiar the spellcaster has. »

**Implémente :** [État calculé](../implemente.generated.md#4efamiliersapprivoiser-s-harmoniser-se-lier)

**Voir aussi :** [La Magie Rituelle (VDM)](magie.md#la-magie-rituelle-nouveau--vdm)

---

## Naissance d'un familier animal

**Sources RAW :** `ADE3 68 l.5-12`, `l.14-31`, `l.33-37`, `l.41-87`, `l.89-94`

### Règle

#### Sa fiche › Un animal

| Animal | CC | F | E | I | Ag | Int | FM | Soc | Mouvement |
|---|---|---|---|---|---|---|---|---|---|
| Blaireau | 2d10 + 25 | 1d10 + 10 | 1d10 + 15 | 2d10 + 25 | 2d10 + 25 | 1d10 + 5 | 1d10 + 5 | 1d10 + 5 | 4 |
| Chat | 2d10 + 25 | 1d10 + 10 | 1d10 + 10 | 2d10 + 30 | 2d10 + 35 | 1d10 + 5 | 1d10 + 10 | 1d10 + 10 | 5 |
| Corbeau | 2d10 + 20 | 1d10 + 5 | 1d10 + 5 | 2d10 + 25 | 2d10 + 20 | 1d10 + 10 | 1d10 + 15 | 1d10 + 5 | 2 |
| Renard | 2d10 + 25 | 1d10 + 10 | 1d10 + 10 | 2d10 + 30 | 2d10 + 30 | 1d10 + 10 | 1d10 + 10 | 1d10 + 10 | 5 |
| Hibou | 2d10 + 25 | 1d10 + 5 | 1d10 + 10 | 2d10 + 20 | 2d10 + 20 | 1d10 + 5 | 1d10 + 15 | 1d10 + 5 | 2 |
| Hermine | 2d10 + 30 | 1d10 + 5 | 1d10 + 5 | 2d10 + 35 | 2d10 + 30 | 1d10 + 5 | 1d10 + 5 | 1d10 + 5 | 6 |

(ADE3 68 l.14-31)

Ni Capacité de Tir, ni Dextérité. (ADE3 68 l.8)

**Blessures.** Bonus d'Endurance + Bonus de Force Mentale. (ADE3 68 l.9, ADE3 68 l.27)

**Destin et Résilience.** 2 et 1 pour le chat, le renard, le hibou et l'hermine. 1 et 2 pour le blaireau et le corbeau. (ADE3 68 l.28, ADE3 68 l.29) <!-- 4e -->

**Destin.** 3. (ADE3 68 l.28, ADE3 68 l.29) <!-- 5e -->

**Sa taille.** Très petite. (ADE3 68 l.35)

**Une autre taille.** Un blaireau ou un renard peut être de Petite taille : 2 × Bonus d'Endurance + Bonus de Force Mentale en Blessures. Un rat, une chauve-souris ou un crapaud est Minuscule, avec 1 Blessure. Très jeune, il compte une Taille de moins. (ADE3 68 l.35, ADE3 68 l.37) <!-- option: Varier la taille du familier -->

#### Sa fiche › Ce que l'animal sait faire

**Au départ**, choisis 2 Compétences à +5 Augmentations, 2 à +3, et 2 Talents sur les 3. Il a tous les Traits. (ADE3 68 l.41)

- **Blaireau.** Calme, Résistance, Intuition, Survie en extérieur, Perception, Natation. *Sens aiguisé (Odorat)*, *Seconde vue*, *Sixième sens*. Traits : Armure 1, Belliqueux, Endurant, Vision nocturne, Arme +4. (ADE3 68 l.45, ADE3 68 l.47)
- **Chat.** Athlétisme, Escalade, Esquive, Survie en extérieur, Perception, Discrétion (Rurale ou Urbaine). *Chanceux*, *Grimpeur*, *Seconde vue*. Traits : Vision nocturne, Furtif, Foulée, Arme +3. (ADE3 68 l.51, ADE3 68 l.53, ADE3 68 l.55)
- **Corbeau.** Ragot, Intuition, Perception, Langue (Basse-cour ou Nature sauvage), Orientation, Survie en extérieur. *Perception de la magie*, *Sixième sens*, *Doué en calcul*. Traits : Vol 80, Arme +2. (ADE3 68 l.59, ADE3 68 l.61, ADE3 68 l.63)
- **Renard.** Orientation, Perception, Survie en extérieur, Discrétion (Rurale), Natation, Pistage. *Chanceux*, *Perception de la magie*, *Sens de l'orientation*. Traits : Vision nocturne, Foulée, Pisteur, Arme +3. (ADE3 68 l.67, ADE3 68 l.69, ADE3 68 l.71)
- **Hibou.** Esquive, Intuition, Survie en extérieur, Perception, Discrétion (Rurale), Pistage. *Sens aiguisé (Vue)*, *Chanceux*, *Sixième sens*. Traits : Vol 60, Vision nocturne, Furtif, Arme +3. (ADE3 68 l.75, ADE3 68 l.77, ADE3 68 l.79)
- **Hermine.** Escalade, Esquive, Survie en extérieur, Perception, Discrétion (Rurale), Natation. *Perception de la magie*, *Nomade*, *Seconde vue*. Traits : Morsure +2, Vision nocturne, Furtif, Arme +2. (ADE3 68 l.83, ADE3 68 l.85, ADE3 68 l.87)

**Survie en extérieur** se joue sur l'Initiative, **Escalade et Natation** sur l'Agilité. (ADE3 68 l.93, ADE3 68 l.94)

**Langue (Basse-cour ou Nature sauvage).** Pour parler aux bêtes domestiques, ou aux sauvages. Une seule des deux par animal, sauf le corbeau. Avec son espèce, il se comprend toujours. (ADE3 70 l.39, ADE3 70 l.43)

### Preuves

L'animal devient un Personnage une fois lié. Il n'a ni Capacité de Tir ni Dextérité.

| | Blaireau | Chat | Corbeau | Renard | Hibou | Hermine |
|---|---|---|---|---|---|---|
| CC | 2d10+25 | 2d10+25 | 2d10+20 | 2d10+25 | 2d10+25 | 2d10+30 |
| F | d10+10 | d10+10 | d10+5 | d10+10 | d10+5 | d10+5 |
| E | d10+15 | d10+10 | d10+5 | d10+10 | d10+10 | d10+5 |
| I | 2d10+25 | 2d10+30 | 2d10+25 | 2d10+30 | 2d10+20 | 2d10+35 |
| Ag | 2d10+25 | 2d10+35 | 2d10+20 | 2d10+30 | 2d10+20 | 2d10+30 |
| Int | d10+5 | d10+5 | d10+10 | d10+10 | d10+5 | d10+5 |
| FM | d10+5 | d10+10 | d10+15 | d10+10 | d10+15 | d10+5 |
| Soc | d10+5 | d10+10 | d10+5 | d10+10 | d10+5 | d10+5 |
| Destin | 1 | 2 | 1 | 2 | 2 | 2 |
| Résilience | 2 | 1 | 2 | 1 | 1 | 1 |
| Mouvement | 4 | 5 | 2 | 5 | 2 | 6 |

- **Blessures** : BE + BFM à la Taille Très petite, 2 × BE + BFM à la Taille Petite (au choix pour le blaireau et le renard).
- **Départ** : 2 Compétences de la liste à +5, 2 à +3 ; 2 Talents parmi 3 ; tous les Traits listés.
- **Compétences animales** : Survie en extérieur sur l'Initiative ; Escalade et Natation sur l'Agilité.

> **Verbatim** (`ADE3 68 l.9`) : « Size (Little) gifted animals add WPB to their Wounds. This is an exception to the Size rules on **WFRP** page 341. »
> **Verbatim** (`ADE3 68 l.41`) : « You may choose 2 Skills to gain 5 Advances each, and 2 Skills to gain 3 Advances each. You may select 2 Talents from the 3 choices listed. You begin with all the listed Creature Traits. »

**Implémente :** [État calculé](../implemente.generated.md#4efamiliersnaissance-d-un-familier-animal)

---

## Naissance d'un familier créé

**Sources RAW :** `VDM 13 l.401-420`, `l.424-436`, `l.440`, `l.446-458`, `l.495-505`

### Règle

#### Sa fiche › Un familier créé

| | Combat | Sorts, pouvoir |
|---|---|---|
| CC | 1d10 + 30 | 2d10 + 10 |
| CT | 2d10 + 10 | 2d10 + 10 |
| F | 1d10 + 30 | 2d10 + 10 |
| E | 2d10 + 20 | 2d10 + 10 |
| I, Ag, Dex | 2d10 + 20 | 2d10 + 20 |
| Int, FM | 2d10 + 10 | 1d10 + 30 |
| Soc | 2d10 + 10 | 2d10 + 10 |
| Mouvement | 4 | 4 |

(VDM 13 l.401-418)

**Blessures.** 2 × Bonus d'Endurance + Bonus de Force Mentale. (VDM 13 l.413)

**Destin et Résilience.** 1 et 2 pour le combat, 2 et 1 pour les autres. Son créateur peut lui donner de ses Points de Destin ou de Résilience : le familier les place où il veut. (VDM 13 l.414, VDM 13 l.415, VDM 13 l.420) <!-- 4e -->

**Destin.** 3. Son créateur peut lui donner de ses Points de Destin. (VDM 13 l.414, VDM 13 l.415, VDM 13 l.420) <!-- 5e -->

**Au départ**, choisis 3 Compétences à +5 Augmentations et 3 à +3. Il a tous les Talents, un des deux quand il y a un « ou ». (VDM 13 l.424)

- **Combat.** Athlétisme, Calme, Corps à corps (Base, Escrime, Fléau, Parade ou Arme à deux mains), Escalade, Esquive, Intimidation, Perception, Résistance. *Sans peur (Taille Grande ou plus petite)*, *Réflexes foudroyants* ou *Très fort*, *Petit*, *Costaud*, *Empreint d'un Vent*, *Très résistant* ou *Guerrier né*. (VDM 13 l.428, VDM 13 l.430)
- **Sorts.** Athlétisme, Corps à corps (Base), Discrétion (Rurale), Discrétion (Urbaine), Esquive, Focalisation (un Vent), Intuition, Langue (Classique), Langue (Magick), Perception, Recherche, Savoir (Magie). *Magie mineure*, *Lire/Écrire*, *Seconde vue*, *Perspicace* ou *Imperturbable*, *Petit*, *Empreint d'un Vent*. (VDM 13 l.434, VDM 13 l.436)
- **Pouvoir.** Comme celui de sorts, avec *Assistant magique* en plus. Mais jamais Focalisation, Langue (Magick), *Magie mineure* ni *Magie des Arcanes*. (VDM 13 l.440)

**Son Vent** est celui de son créateur, au choix s'il en a plusieurs. (VDM 13 l.384)

**Son équipement.** Combat : une armure de plates complète et deux armes au plus. Sorts : un grimoire et une dague. Pouvoir : une dague. (VDM 13 l.497, VDM 13 l.499)

**Son équipement de départ compte dans sa charge.** Un familier de combat en plates complètes, à la zweihänder et à la dague, porte 10 pour une limite de 8 : il est Surchargé. (VDM 13 l.505)

**Tout autre objet lui pèse double**, sauf s'il est magique. (VDM 13 l.501)

**Un inconnu s'en méfie** : Tests de Sociabilité à (−20). Il n'a ni Classe ni argent. Si son Statut compte, Bronze 1, ou Argent 1 devant qui a Savoir (Magie). (VDM 13 l.448, VDM 13 l.450, VDM 13 l.452, VDM 13 l.454, VDM 13 l.458)

**Il a le Trait *Magique*.** (VDM 13 l.542)

#### Sa fiche › Empreint d'un Vent

**Un sort du même Domaine lancé à 8 mètres ou moins** gagne +1 DR, une seule fois quel que soit le nombre de sources. (VDM 13 l.467)

**Sa Focalisation remplace une autre Compétence** : (VDM 13 l.469)

| Vent | À la place de |
|---|---|
| Aqshy | la Force Mentale pour entrer en *Frénésie*, Talent qu'il gagne |
| Azyr | Perception |
| Chamon | Évaluation |
| Ghur | Emprise sur les animaux, Savoir (Bête) |
| Ghyran | Savoir (Animaux, Herbes, Plantes), Soin aux animaux |
| Hysh | Recherche |
| Shyish | Intimidation |
| Ulgu | Discrétion |

(VDM 13 l.471-485)

### Preuves

| | Familier de combat | Familier de sorts et de pouvoir |
|---|---|---|
| CC | 1d10+30 | 2d10+10 |
| CT | 2d10+10 | 2d10+10 |
| F | 1d10+30 | 2d10+10 |
| E | 2d10+20 | 2d10+10 |
| I, Ag, Dex | 2d10+20 | 2d10+20 |
| Int, FM | 2d10+10 | 1d10+30 |
| Soc | 2d10+10 | 2d10+10 |
| Blessures | (2 × BE) + BFM | (2 × BE) + BFM |
| Destin | 1 | 2 |
| Résilience | 2 | 1 |
| Mouvement | 4 | 4 |

- **Départ** : 3 Compétences à +5, 3 autres à +3 ; tous les Talents listés, un au choix quand deux sont proposés.
- Le Domaine de son créateur décide de sa catégorie ; le Sacrifice est au choix 1 Point de Blessure, de Destin ou de Résilience, 2 pour un second familier.
- Le créateur peut céder de ses Points de Destin ou de Résilience : le familier en reçoit autant, à placer dans l'une ou l'autre réserve.
- Le familier de **pouvoir** a le profil du familier de sorts, plus *Assistant magique* ; il n'apprend ni Focalisation, ni Langue (Magick), ni *Magie mineure*, ni *Magie des Arcanes*.
- Un familier double l'Encombrement de tout objet physique autre que ses Possessions de départ, sauf d'un objet magique.
- Ni Classe, ni argent ; Tests de Sociabilité avec des inconnus à Difficile (−20).

> **Verbatim** (`VDM 13 l.424`) : « Vous pouvez sélectionner 3 Compétences qui bénéficient de 5 Augmentations chacune et 3 autres Compétences auxquelles vous pouvez ajouter 3 Augmentations à chacune. »

**Omission documentée.** Le Test de Sociabilité à Difficile (−20) avec des inconnus (`VDM 13 l.454`) et le Statut Argent 1 face à qui connaît *Savoir (Magie)* (`VDM 13 l.452`) n'ont pas de prise : un familier ne mène aucun Test social, le groupe parle par ses héros. La table de personnalité (`VDM 13 l.227-243`) donne des idées au joueur, sans règle.

**Implémente :** [État calculé](../implemente.generated.md#4efamiliersnaissance-d-un-familier-cree)

---

## Ce qu'un familier apporte à son maître

**Sources RAW :** `ADE3 71 l.7-67`, `l.69-83` · `VDM 13 l.491-493`

### Règle

#### En jeu › Ce qu'il fait pour toi

**Un familier de pouvoir créé** t'apporte un Soutien de +20 en Focalisation, Savoir (Magie), Langue (Magick), et en Recherche sur la magie. (VDM 13 l.493)

**Un animal, à 4 mètres au plus**, t'apporte +10 en Focalisation, Langue (Magick) et Survie en extérieur, et en Perception quand elle touche à la magie. Peu importe qu'il ait la Compétence. (ADE3 71 l.11, ADE3 66 l.27)

#### En jeu › Le Trait de compagnon

**À 4 mètres au plus, l'animal te prête deux Talents.** Tu les as déjà ? +1 DR. Les Traits de plusieurs animaux servent ensemble. (ADE3 71 l.15)

**Il déteint sur toi**, et ça se remarque. Test de Calme (+20) pour le cacher pendant une rencontre. Chacune de tes mutations aggrave le second effet. (ADE3 71 l.17, ADE3 71 l.19)

| Animal | Talents | Tes manières | Avec la Corruption |
|---|---|---|---|
| Blaireau | *Robuste*, *Persévérant* | tu renifles, tu juges sans tact, tu ne penses qu'à ta tâche | querelleur, agressif |
| Chat | *Chat de gouttière*, *Nomade* | pas silencieux, humeur changeante, insomnies et siestes | distant, hautain |
| Corbeau | *Flairer les ennuis*, *Maître en déguisement* | voix sèche, tu interroges tricheurs et menteurs, tu aimes les énigmes | moqueur, tu juges les autres |
| Renard | *Baratiner*, *Intrigant* | œil rusé, tu parles par énigmes, envie de rôder | paranoïaque, reclus |
| Hibou | *Visions sacrées*, *Sixième sens* | aura magique faible, débats philosophiques, contemplation | obsédé par les détails |
| Hermine | *Œil du chasseur*, *Discret* | gestes brusques, mensonges intéressés, à l'affût d'une occasion | territorial, misanthrope |

(ADE3 71 l.23-67)

#### En jeu › Les pouvoirs d'un animal

**100 PX chacun**, quand sa Carrière les ouvre. (ADE3 71 l.5)

- **Télépathie animale** : vous vous parlez sans mots, à 4 mètres au plus. (ADE3 71 l.71)
- **Messager** : il porte un message jusqu'à 1,6 km par point d'Intelligence, sans Test. (ADE3 71 l.75)
- **Partage sensoriel** : tu vois, entends et sens par lui, jusqu'à 1,6 km par point de Force Mentale, celle de vous deux qui est la plus basse. Ni sort ni télépathie par ce biais. (ADE3 71 l.79)
- **Invisibilité** : une fois par jour, pendant autant d'heures que sa Force Mentale, sans pouvoir l'arrêter. Perception (−30) pour le voir. S'il se cache, il faut *Perception de la magie*. (ADE3 71 l.83)

### Preuves

- **Assistant animal** : +10 aux Tests de Focalisation, de Langue (Magick), de Survie en extérieur, et de Perception quand elle est magique, à 4 mètres au plus, que l'animal ait ou non la Compétence.
- **Assistant magique** (familier créé) : +20, au lieu du +10 du Soutien, aux Tests de Focalisation, de Savoir (Magie), de Langue (Magick), et de Recherche magique.
- **Trait de compagnon** : à 4 mètres, le maître a les deux Talents du Trait ; il gagne +1 DR s'il les connaît déjà. Les Traits de plusieurs familiers se cumulent.

| Trait | Espèce | Talents |
|---|---|---|
| Duperie | Renard | *Baratiner*, *Intrigant* |
| Divination | Hibou | *Visions sacrées*, *Sixième sens* |
| Perception | Hermine | *Œil du chasseur*, *Discret* |
| Résilience | Blaireau | *Robuste*, *Persévérant* |
| Discrétion | Chat | *Chat de gouttière*, *Nomade* |
| Transformation | Corbeau | *Flairer les ennuis*, *Maître en déguisement* |

- Le Trait impose au maître des **manières** de l'animal ; un Test de Calme Accessible (+20) les tait le temps d'une rencontre. Un effet de Corruption s'aggrave avec chaque mutation du maître.
- **Télépathie animale** (4 mètres), **Messager** (Intelligence en milles), **Partage sensoriel** (le plus bas des deux scores de Force Mentale, en milles), **Invisibilité** (une fois par jour, Force Mentale en heures ; Perception Très difficile (−30)).

> **Verbatim** (`ADE3 71 l.11`) : « Each assistant provides the normal +10 bonus (**WFRP** page 155) whether it knows the Skill or not. »
> **Verbatim** (`ADE3 71 l.15`) : « Companion Traits give the caster access to two Talents. If the listed Talents are already known, add +1 SL. Traits of multiple familiars can be used simultaneously. »

**Omission documentée.** Trois Traits s'achètent et se disent « Sans effet en jeu » à l'offre : *Télépathie animale*, *Messager*, *Partage sensoriel*. Le joueur commande lui-même le familier, qui suit le groupe sur la carte et n'y part jamais seul : il n'y a ni consigne à transmettre, ni message à porter. En combat, le groupe voit déjà ce que voit le familier, et le Trait n'ouvre aucun Sort de plus : aucun ne part du corps du familier (`ADE3 71 l.79`). Les **manières** du maître sont un jeu d'acteur : aucun PNJ n'y réagit, le Test de Calme qui les tait n'aurait rien à éviter.

**Lecture maison.** *Invisibilité* (`ADE3 71 l.83`) prend une Action en combat, et se rejoue vingt-quatre heures après la fois précédente. « Se cacher » est l'embuscade : qui n'a pas *Perception de la magie* n'a aucun Test pour repérer le familier invisible, et subit la Surprise sans Test quand aucun autre embusqueur ne lui est visible.

**Implémente :** [État calculé](../implemente.generated.md#4efamiliersce-qu-un-familier-apporte-a-son-maitre)

---

## Comportement et communication

**Sources RAW :** `ADE3 70 l.27-29`, `l.33-39`, `l.41-43` · `VDM 13 l.372-374`, `l.378`, `l.444`

### Règle

#### En jeu › Lui parler, l'envoyer

**L'animal te suit.** À plus de 4 mètres, plus de Trait ni d'aide. (ADE3 70 l.27)

**L'envoyer plus loin** : Test d'Emprise sur les animaux (+20). Porter ou guetter, il comprend. Pour plus compliqué, il peut lui falloir un Test d'Intelligence. (ADE3 70 l.27, ADE3 70 l.29)

**Il peut refuser un lieu dangereux** : Test opposé de Calme contre toi. S'il gagne, il attend à l'abri. (ADE3 70 l.29)

**Se comprendre.** Au début, « reste », « du calme », « sauve-toi ». Au Niveau 2, il peut apprendre la télépathie. Au Niveau 3, ta langue. (ADE3 70 l.33, ADE3 70 l.35, ADE3 70 l.37)

**Un familier créé t'obéit**, sans forcément t'aimer. Il parle ta langue maternelle. Il comprend le Magick : Test de Savoir (Magie) (+40) pour reconnaître un sort qu'il entend. (VDM 13 l.378, VDM 13 l.444)

### Preuves

- Le familier animal suit son maître. Au-delà de 4 mètres, le Trait de compagnon et *Assistant animal* cessent ; l'y envoyer demande un Test d'Emprise sur les animaux Accessible (+20).
- Il peut refuser un lieu hostile par un Test de Calme opposé à celui de son maître.
- Au Niveau 1, le maître ne lui passe que des messages simples ; la Télépathie s'apprend au Niveau 2, la langue du maître au Niveau 3.
- Le familier créé doit obéir à son créateur et n'existe que tant que celui-ci vit et fait partie du groupe. Il parle la langue maternelle de son maître et comprend le Magick.

> **Verbatim** (`VDM 13 l.374`) : « Tant que ce lanceur de sorts est vivant et fait partie du groupe, le familier peut exister. »

**Omission documentée.** L'envoi au-delà de 4 mètres (`ADE3 70 l.27`), le Test d'Intelligence d'une consigne complexe et le refus d'un lieu hostile (`ADE3 70 l.29`) règlent un maître qui commande une bête que le MJ joue. Ici le familier est un Personnage que le joueur mène à son Tour : il s'éloigne ou s'abstient par le choix du joueur, et perd ses Traits de compagnon au-delà de 4 mètres.

**Implémente :** [État calculé](../implemente.generated.md#4efamilierscomportement-et-communication)

---

## Avancement d'un familier

**Sources RAW :** `ADE3 68 l.12` · `ADE3 71 l.5` · `ADE3 72 l.9-47` · `VDM 13 l.286-290`, `l.392`, `l.522-534`, `l.557-625`

### Règle

#### Progresser › Ses PX

**Un animal** : tu lui donnes une part des tiens. Le MJ peut lui en donner pour une séance où il a compté. En tout, 25 à 50 % de ce que gagne un personnage. (ADE3 68 l.12)

**Un familier créé** : tu paies avec tes PX, dépensés pour toi ou pour lui. (VDM 13 l.288)

**Joué par un joueur**, il gagne et dépense les siens. (VDM 13 l.522)

#### Progresser › Sa Carrière

**Il n'en change jamais**, et n'a pas besoin de Possessions pour monter. (VDM 13 l.524, VDM 13 l.526)

**Un familier de pouvoir créé** suit celle des familiers de sorts, sans les Sorts. (VDM 13 l.290)

Il peut aussi suivre celle des animaux. (ADE3 65 l.11)

**Un familier de combat** n'apprend jamais Focalisation, Langue (Magick), *Magie mineure* ni *Magie des Arcanes*. (VDM 13 l.532)

**Un familier de sorts** connaît 4 Sorts au plus, que tu maîtrises déjà. Il en apprend un à chaque Niveau que tu gagnes. (VDM 13 l.284)

#### Progresser › Carrière d'un animal

**Caractéristiques.** Niveau 1 : Int, FM, Soc. Niveau 2 : Ag. Niveau 3 : I. Niveau 4 : CC. (ADE3 72 l.11-13)

- **1. Lié depuis peu.** Calme, Esquive, Divertissement, Intuition, Langue (Basse-cour ou Nature sauvage), Survie en extérieur, Perception, Discrétion (Rurale ou Urbaine). *Assistant animal*, *Imperturbable*, *Perspicace*, *Seconde vue*. Trait de compagnon. (ADE3 72 l.19, ADE3 72 l.21, ADE3 72 l.23)
- **2. Familier animal.** Emprise sur les animaux, Orientation. *Sixième sens*. Télépathie animale, Messager. (ADE3 72 l.27, ADE3 72 l.29, ADE3 72 l.31)
- **3. Compagnon spirituel.** Une langue de son maître, Savoir (Magie). *Affinité avec les animaux*. Partage sensoriel. (ADE3 72 l.35, ADE3 72 l.37, ADE3 72 l.39)
- **4. Petit sorcier.** Charme, Commandement. *Fuite !* Invisibilité. (ADE3 72 l.43, ADE3 72 l.45, ADE3 72 l.47)

#### Progresser › Carrière d'un familier de combat

**Caractéristiques.** Niveau 1 : CC, F, I. Niveau 2 : Ag. Niveau 3 : Dex. Niveau 4 : FM. (VDM 13 l.567-569)

- **1. Nouvellement créé.** Athlétisme, Calme, deux Corps à corps, Escalade, Esquive, Intuition, Langue (Bataille), Perception, Résistance. *Ambidextre*, *Distraire*, *Frappe réactive*, *Guerrier né*. (VDM 13 l.575, VDM 13 l.577)
- **2. Familier de combat.** Un Corps à corps, Chevaucher (Cheval), Discrétion (Rurale ou Urbaine), Intimidation, Savoir (Guerre). *Combat instinctif*, *Endurci*, *Riposte*, *Très fort*. (VDM 13 l.581, VDM 13 l.583)
- **3. Teigne en armure.** Un Corps à corps, Discrétion (Rurale ou Urbaine), Pari, Savoir (Héraldique). *Assaut féroce*, *Impitoyable*, *Frénésie*, *Maniement de deux armes*. (VDM 13 l.587, VDM 13 l.589)
- **4. Diablotin blindé.** Commandement, un Corps à corps. *Coup puissant*, *Frappe blessante*, *Frappe assommante*, *Maîtrise du combat*. (VDM 13 l.593, VDM 13 l.595)

#### Progresser › Carrière d'un familier de sorts

**Caractéristiques.** Niveau 1 : Dex, Int, FM. Niveau 2 : I. Niveau 3 : Ag. Niveau 4 : Soc. (VDM 13 l.599-601)

- **1. Nouvellement invoqué.** Calme, Corps à corps (Base), Discrétion (Rurale ou Urbaine), Esquive, Focalisation (un Vent), Intuition, Langue (Magick), Perception, Ragot, Savoir (Magie). *Harmonisation aethyrique*, *Imperturbable*, *Perception de la magie*, *Perspicace*. (VDM 13 l.607, VDM 13 l.609)
- **2. Familier de sorts.** Charme, Corps à corps (Arme d'hast), Chevaucher (Cheval), Langue, Recherche, Savoir. *Chanceux*, *Diction instinctive*, *Magie des Arcanes* (un Vent), *Sixième sens*. (VDM 13 l.613, VDM 13 l.615)
- **3. Diablotin énigmatique.** Escamotage, Évaluation, Langue, Savoir. *Détection d'artefact*, *Flairer les ennuis*, *Oreille absolue*, *Studieux*. (VDM 13 l.619, VDM 13 l.621)
- **4. Sorcelin.** Langue, Savoir. *Effrayant*, *Mains agiles*, *Mage de guerre*, *Sorcier !* (VDM 13 l.625)

#### Progresser › Entre deux aventures

**Il t'aide** dans ton Activité, comme un autre personnage : +10. Il n'en fait pas lui-même. (VDM 13 l.528)

**Pour qu'il en fasse une**, prends l'Activité *Améliorer un familier* : Test de Recherche (−20), avec son Soutien. Réussi, il peut faire l'une d'elles : (VDM 02 l.783, VDM 02 l.785)

- *Entraînement* (VDM 02 l.787)
- *Apprentissage particulier*, sauf *Béni*, *Invocation* et *Âme pure* (VDM 02 l.788)
- *Entraînement avec une arme inhabituelle*, pour un familier de combat (VDM 02 l.789)
- *Tester des objets magiques*, pour un familier de sorts ou de pouvoir (VDM 02 l.790)

**Les Événements** qui t'arrivent entre deux aventures le touchent aussi. (VDM 13 l.534)

### Preuves

- **PX du familier animal** : une part des PX du maître, que le maître donne sur les siens ; s'y ajoute ce que lui valent les séances où il a compté, en général 25 à 50 % de ce qu'un Personnage gagne.
- **PX du familier créé** : le créateur dépense ses propres PX pour l'améliorer, une seule fois chacun.
- Un familier suit la carrière de sa catégorie et n'en change pas ; il n'a pas à réunir les Possessions d'un Niveau.
- Un Trait de créature de carrière s'achète 100 PX.
- Il ne peut entreprendre d'Activité que par [*Améliorer un familier*](magie.md#nouvelles-activités-magiques-vdm) ; il peut soutenir celle de son créateur (+10).

> **Verbatim** (`ADE3 68 l.12`) : « The maximum familiar XP award is generally 25–50% of the amount earned by a Character. »
> **Verbatim** (`VDM 13 l.524`) : « Les familiers ne peuvent pas changer de Carrière et ne peuvent poursuivre que celle associée à leur catégorie. »

**Implémente :** [État calculé](../implemente.generated.md#4efamiliersavancement-d-un-familier)

---

## États, maladies, soins d'un familier créé

**Sources RAW :** `VDM 13 l.508-518`, `l.544-554`

### Règle

#### En jeu › Blessures, États et soins

**Un animal** souffre et guérit comme tout être vivant. (ADE3 66 l.35)

**Un familier créé**, c'est différent : (VDM 13 l.544)

- **Il guérit au rythme des autres**, mais seuls les sorts le soignent. Ni Guérison, ni miracles. (VDM 13 l.548, VDM 13 l.550)
- **Empoisonné, Exténué, Hémorragique, maladies et infections** : seulement si la source est magique. (VDM 13 l.514, VDM 13 l.518)
- **En flammes** : comme tout le monde. Empreint d'Aqshy, il n'en prend pas les Dégâts, sauf d'un feu magique d'un autre Domaine que le Feu. (VDM 13 l.510)
- **Blessure Critique** : son pouvoir baisse, au lieu d'os cassés ou de sang perdu. S'il n'est pas humanoïde, le MJ adapte l'endroit touché. (VDM 13 l.546)
- **Il ne mange ni ne boit.** (VDM 13 l.554)

### Preuves

- *Empoisonné*, *Exténué*, *Hémorragique* et maladies ne le touchent que d'une source magique ; *En flammes* épargne un familier *Empreint d'Aqshy*, hors autre source magique.
- Il guérit au rythme des autres Personnages ; ni la Guérison, ni les miracles, ni aucun soin non magique ne l'aident, les sorts de soin oui.
- Ses Coups Critiques diminuent son pouvoir ; il ne mange ni ne boit, à la différence d'un familier animal.

> **Verbatim** (`VDM 13 l.548`) : « Toutefois, les soins non magiques n'ont pas d'effet sur eux, pas plus que la Compétence Guérison et les miracles de guérison ne les aident. »

**Lecture du jeu.** « le MJ devra adapter leur Localisation à sa forme » (`VDM 13 l.546`) : un familier créé garde la table commune des Localisations, quelle que soit la forme que le joueur lui imagine (valeur maison, #7465).

**Implémente :** [État calculé](../implemente.generated.md#4efamiliersetats-maladies-soins-d-un-familier-cree)

---

## Corruption et mort d'un familier

**Sources RAW :** `ADE3 70 l.45-49` · `VDM 13 l.536-538`, `l.374` · `EDO 05 l.54`, `l.97`

### Règle

#### En jeu › Corruption

**Un animal et son maître** : quand l'un est exposé, l'autre fait aussi le Test. Exposés ensemble, un Test chacun. (ADE3 70 l.47)

**Un animal** se corrompt et mute comme un humain. (ADE3 70 l.47)

**Un familier créé** aussi. (VDM 13 l.538)

#### En jeu › Sa mort, la tienne

**Ton animal meurt.** Test de Calme (−20), ou (+0) si tu es un sorcier elfe. Raté : 2d10 Blessures, sans Bonus d'Endurance ni armure. Dans tous les cas, un *Trauma*. Rien s'il meurt de vieillesse ou de maladie. (ADE3 70 l.49)

**Tu meurs.** Ton animal passe la même épreuve. S'il survit, un Point de Destin peut le garder en ce monde, élémentaire mineur ou esprit de la nature. (ADE3 70 l.49)

**Un familier créé** disparaît peu à peu, ou te suit, quand tu meurs ou quittes le groupe. (VDM 13 l.374)

### Preuves

- Quand un familier animal est exposé à une Influence corruptrice, son maître teste aussi, et réciproquement ; exposés à la même source, chacun ne teste qu'une fois. Un familier subit Corruption et mutations comme un humain.
- **Mort d'un familier animal** : son maître réussit un Test de Calme Difficile (−20), Intermédiaire (+0) pour un sorcier elfe, ou subit 2d10 Blessures sans BE ni armure. Il gagne dans tous les cas un Trauma. Une mort naturelle n'en cause pas ; une maladie en est une (`EDO 05 l.97`).
- L'animal subit la même épreuve à la mort de son maître ; s'il survit et dépense un Point de Destin, il peut demeurer en élémentaire mineur ou esprit de la nature.
- Un familier créé suit son maître mort ou s'efface.

> **Verbatim** (`EDO 05 l.97`) : « ce décès de cause naturelle »

> **Verbatim** (`ADE3 70 l.49`) : « If the familiar dies, the caster must make a **Hard (–20) Cool** Test or suffer 2d10 Wounds ignoring TB and Armour (Elven wizards can roll at **Challenging (+0)** Difficulty instead). »

**Implémente :** [État calculé](../implemente.generated.md#4efamilierscorruption-et-mort-d-un-familier)
