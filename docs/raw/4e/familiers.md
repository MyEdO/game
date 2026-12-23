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

- Le familier **créé** naît du Rituel *Créer un familier* ([règle et NI](magie.md#créer-un-familier--traits-de-familier-vdm)) : de **combat**, de **pouvoir** ou de **sorts**, selon le Domaine de son créateur.
- Le familier **animal** (blaireau, chat, corbeau, renard, hibou, hermine) est une bête sauvage sensible à l'Aethyr, liée par le Rituel *Spirit-Bonding*. C'est un familier de pouvoir ; aucun sacrifice n'est demandé, mais sa mort éprouve son maître.

> **Verbatim** (`ADE3 65 l.5`) : « Unlike homunculi, which absorb a portion of the wizard's soul-energy during creation, gifted animals are spirit-bonded without any initial sacrifice. »

**Implémente :** [État calculé](../implemente.generated.md#4efamiliersdeux-sortes-de-familiers)

**Voir aussi :** [Créer un familier — Traits de familier (VDM)](magie.md#créer-un-familier--traits-de-familier-vdm)

---

## Trouver un animal doué

**Sources RAW :** `ADE3 69 l.5-13`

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

**Omission documentée.** Trois Traits s'achètent et se disent « Sans effet en jeu » à l'offre : *Télépathie animale*, *Messager*, *Partage sensoriel*. Le joueur commande lui-même le familier, qui suit le groupe sur la carte et n'y part jamais seul : il n'y a ni consigne à transmettre, ni message à porter, ni lieu à voir de loin. Les **manières** du maître sont un jeu d'acteur : aucun PNJ n'y réagit, le Test de Calme qui les tait n'aurait rien à éviter.

**Non joué encore.** *Invisibilité* (`ADE3 71 l.81`) se dit aussi « Sans effet en jeu » : aucun combattant du jeu ne peut être invisible, ni par ce Trait, ni par un Sort. Le vocabulaire commun aux deux est l'objet de #6222.

**Implémente :** [État calculé](../implemente.generated.md#4efamiliersce-qu-un-familier-apporte-a-son-maitre)

---

## Comportement et communication

**Sources RAW :** `ADE3 70 l.27-29`, `l.33-39`, `l.41-43` · `VDM 13 l.372-374`, `l.378`, `l.444`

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

- *Empoisonné*, *Exténué*, *Hémorragique* et maladies ne le touchent que d'une source magique ; *En flammes* épargne un familier *Empreint d'Aqshy*, hors autre source magique.
- Il guérit au rythme des autres Personnages ; ni la Guérison, ni les miracles, ni aucun soin non magique ne l'aident, les sorts de soin oui.
- Ses Coups Critiques diminuent son pouvoir ; il ne mange ni ne boit, à la différence d'un familier animal.

> **Verbatim** (`VDM 13 l.548`) : « Toutefois, les soins non magiques n'ont pas d'effet sur eux, pas plus que la Compétence Guérison et les miracles de guérison ne les aident. »

**Lecture du jeu.** « le MJ devra adapter leur Localisation à sa forme » (`VDM 13 l.546`) : un familier créé garde la table commune des Localisations, quelle que soit la forme que le joueur lui imagine (valeur maison, #7465).

**Implémente :** [État calculé](../implemente.generated.md#4efamiliersetats-maladies-soins-d-un-familier-cree)

---

## Corruption et mort d'un familier

**Sources RAW :** `ADE3 70 l.45-49` · `VDM 13 l.536-538`, `l.374` · `EDO 05 l.54`, `l.97`

- Quand un familier animal est exposé à une Influence corruptrice, son maître teste aussi, et réciproquement ; exposés à la même source, chacun ne teste qu'une fois. Un familier subit Corruption et mutations comme un humain.
- **Mort d'un familier animal** : son maître réussit un Test de Calme Difficile (−20), Intermédiaire (+0) pour un sorcier elfe, ou subit 2d10 Blessures sans BE ni armure. Il gagne dans tous les cas un Trauma. Une mort naturelle n'en cause pas ; une maladie en est une (`EDO 05 l.97`).
- L'animal subit la même épreuve à la mort de son maître ; s'il survit et dépense un Point de Destin, il peut demeurer en élémentaire mineur ou esprit de la nature.
- Un familier créé suit son maître mort ou s'efface.

> **Verbatim** (`EDO 05 l.97`) : « ce décès de cause naturelle »

> **Verbatim** (`ADE3 70 l.49`) : « If the familiar dies, the caster must make a **Hard (–20) Cool** Test or suffer 2d10 Wounds ignoring TB and Armour (Elven wizards can roll at **Challenging (+0)** Difficulty instead). »

**Implémente :** [État calculé](../implemente.generated.md#4efamilierscorruption-et-mort-d-un-familier)
