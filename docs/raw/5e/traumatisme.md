# Atlas RAW — Traumatisme & Blessures critiques

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> ⚠️ Agent-généré + vérifié (passe adversariale). Le champ **Implémente** est un lien manuscrit vers
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

Périmètre : le chapitre **INJURY, HEALING, AND DEATH** (`038 - Injury, Healing, and Death.md`, folios 170-179), en entier. Les États qu'il inflige (*Bleeding*, *Stunned*, *Unconscious*, *Prone*, *Blinded*, *Deafened*, *Fatigued*, *Besmirched*…) sont **définis** à l'aire [`etats`](etats.md) (`CRB 042`) : cette fiche cite la règle de 038 qui les pose et y renvoie. Maladies et *Infection* : fiche [`maladies`](maladies.md) (`CRB 039`) ; poisons : [`maladies`](maladies.md) (`CRB 040`). Les dépenses de Fate qui évitent la mort : [tests.md — Cheating Death](tests.md#cheating-death--how-did-that-miss-et-not-today).

## Sommaire

- [Wounds — la perte de Wounds et le plancher de 0](#wounds--la-perte-de-wounds-et-le-plancher-de-0)
- [Healing Wounds — récupération quotidienne, Heal Skill et Bleeding](#healing-wounds--récupération-quotidienne-heal-skill-et-bleeding)
- [OPEN WOUNDS — plaies non soignées et infection ; Magic, Alchemy, and Healing](#open-wounds--plaies-non-soignées-et-infection--magic-alchemy-and-healing)
- [Critical Wounds — les deux voies et la perte de Wounds additionnelle](#critical-wounds--les-deux-voies-et-la-perte-de-wounds-additionnelle)
- [PULLING YOUR BLOWS — retenir ses coups et assommer](#pulling-your-blows--retenir-ses-coups-et-assommer)
- [Healing Critical Wounds — guérison, Medical Attention et Surgery](#healing-critical-wounds--guérison-medical-attention-et-surgery)
- [Death — mourir de ses blessures et Sudden Death](#death--mourir-de-ses-blessures-et-sudden-death)
- [HEAD CRITICAL WOUNDS — table d100 de la tête](#head-critical-wounds--table-d100-de-la-tête)
- [ARM CRITICAL WOUNDS — table d100 du bras](#arm-critical-wounds--table-d100-du-bras)
- [BODY CRITICAL WOUNDS — table d100 du corps](#body-critical-wounds--table-d100-du-corps)
- [LEG CRITICAL WOUNDS — table d100 de la jambe](#leg-critical-wounds--table-d100-de-la-jambe)
- [Injuries — Broken Bones (Minor, Major)](#injuries--broken-bones-minor-major)
- [Torn Muscles — déchirures (Minor, Major)](#torn-muscles--déchirures-minor-major)
- [CHARACTERISTIC LOSS et HEALING TIMES AND DOWNTIME — encadrés](#characteristic-loss-et-healing-times-and-downtime--encadrés)
- [Amputated Parts — le marquage Amputation (Difficulty) et IMPRESSIVE SCARS](#amputated-parts--le-marquage-amputation-difficulty-et-impressive-scars)
- [Amputated Parts — effets par partie perdue](#amputated-parts--effets-par-partie-perdue)

---

## Wounds — la perte de Wounds et le plancher de 0

### Règle

#### Perdre des Blessures › Combien tu en perds

**1 Dégât, c'est 1 Blessure perdue**, une fois retirés ton Bonus d'Endurance et tes Points d'Armure à l'endroit touché. (CRB 036 l.48, CRB 038 l.9)

**Jamais sous 0.** (CRB 038 l.9)

#### Perdre des Blessures › À 0 Blessure

**Un coup qui te ferait passer sous 0** : une Blessure critique. (CRB 038 l.9, CRB 038 l.45)

### Preuves

Le chapitre s'ouvre sur un cadrage : se blesser est presque inévitable ; combat, accidents, sorts ratés ou simple malchance mènent à la perte de Wounds, à des infections ou à la mort (`CRB 038 l.5`).

**Ce que représentent les Wounds.** La perte de Wounds figure les coupures, contusions et l'épuisement des réserves d'énergie ; elle naît de l'encaissement de **Damage** (renvoi `page 164`, calcul des Damage à l'aire [`combat`](combat.md)) — `CRB 038 l.9`.

**Plancher.** Le nombre minimal de Wounds est **0**. Un personnage qui **serait** porté à des Wounds négatifs subit **à la place** une **Critical Wound** (`CRB 038 l.9`). La séquence d'attaque le redit à l'étape *Apply Damage* : on ne réduit pas les Wounds sous 0, et si les Wounds perdus dépassent les Wounds restants, la cible subit une Critical Wound (`CRB 036 l.50`, aire `combat`). Le détail des Critical Wounds est au topic [Critical Wounds — les deux voies et la perte de Wounds additionnelle](#critical-wounds--les-deux-voies-et-la-perte-de-wounds-additionnelle).

> « Wound loss represents minor cuts, bruises, and depleted reserves of energy. Wounds are lost by sustaining Damage (page 164). The lowest number of Wounds you can ever have is 0. If you would be taken to negative Wounds, you instead suffer a Critical Wound. » — `CRB 038 l.9`

> « You cannot reduce Wounds below 0. If the Wounds lost exceed the target's remaining Wounds, they suffer a Critical Wound (see page 171). » — `CRB 036 l.50`

Le maximum de Wounds (calcul depuis Strength Bonus, Toughness Bonus doublé, Willpower Bonus, *Hardy*) est posé par la fiche de personnage (`CRB 007 l.119`, aire `creation`) ; la guérison restaure les Wounds **jusqu'à ce maximum** (`CRB 007 l.121`).

### Glose de la fiche de personnage — « Critical Injury »

La page **Character Sheet Explained** glose la règle : encaisser des Damage **alors qu'on est déjà à 0 Wounds** donne une Critical Wound (`CRB 007 l.121`). C'est une **condition suffisante**, cas particulier de la définition, et la phrase renvoie elle-même au chapitre (« see page 171 ») : la règle qui s'applique est celle de `CRB 038 l.9`, `CRB 038 l.41`, `CRB 038 l.45` et `CRB 036 l.50` — Critical Wound dès que des Damage **porteraient** les Wounds sous 0, y compris depuis un total positif. Ce n'est pas un écart.

**Constat terminologique** : la glose nomme la blessure **Critical Injury**, terme que le chapitre 038 n'emploie pas — il dit *Critical Wound*, et réserve *Injuries* aux séquelles durables (`CRB 038 l.202`).

> « Damage reduces your Wounds, while Healing restores them, up to your maximum (see page 170). Increasing your Characteristics or gaining certain Talents can increase your maximum Wounds. **If you take Damage when you have 0 Wounds, you suffer a Critical Injury** (see page 171). Record any Critical Injuries and their effects in the large box. » — `CRB 007 l.121`

> « There are two ways to receive a Critical Wound. One is to suffer a Critical Hit, the other is to incur any Damage that would reduce your Wounds below 0. » — `CRB 038 l.41`

**Sources RAW** :
- `CRB 038 l.3`, `l.5` — titre et cadrage du chapitre **INJURY, HEALING, AND DEATH**
- `CRB 038 l.7-9` — **Wounds** : nature de la perte de Wounds, origine (Damage), plancher 0, Critical Wound au lieu de Wounds négatifs
- `CRB 036 l.50` — *Apply Damage* : pas de Wounds sous 0, Critical Wound si les Wounds perdus dépassent les restants — aire `combat`
- `CRB 007 l.119`, `l.121` — fiche de personnage : maximum de Wounds, guérison plafonnée au maximum, glose « Critical Injury » à 0 Wounds, renvoyant à la définition de 038 — aire `creation`

**Voir aussi** :

- [Critical Wounds — les deux voies et la perte de Wounds additionnelle](#critical-wounds--les-deux-voies-et-la-perte-de-wounds-additionnelle)
- [Healing Wounds — récupération quotidienne, Heal Skill et Bleeding](#healing-wounds--récupération-quotidienne-heal-skill-et-bleeding)
- aire [`combat`](combat.md) — séquence d'attaque, *Determine Damage*, *Apply Damage* (`CRB 036`)
- [creation.md](creation.md) — calcul du maximum de Wounds

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismeglose-de-la-fiche-de-personnage-critical-injury)

---

## Healing Wounds — récupération quotidienne, Heal Skill et Bleeding

### Règle

#### Retrouver des Blessures › Par le repos

- **À la fin de chaque jour** : Test de Résistance Accessible (+2 DR). Réussi, tu retrouves ton DR + ton Bonus d'Endurance en Blessures. (CRB 038 l.13)
- **Une journée de repos** : ton Bonus d'Endurance en plus, même si le Test est raté. (CRB 038 l.13)
- **Un Intermède** : toutes tes Blessures. (CRB 044 l.19)
- **Sans boire ni manger** : rien. (CRB 037 l.63)
- **Une flèche, un carreau ou une balle encore dans le corps** : 1 Blessure de chacun ne guérit pas. L'ôter demande un Test de Guérison Intermédiaire (+0 DR), et un chirurgien pour une balle. (CRB 086 l.234)

#### Retrouver des Blessures › Par la Compétence Guérison

**Il te faut** des bandages, un cataplasme ou d'autres fournitures médicales. (CRB 038 l.17)

- **Test de Guérison réussi** : le blessé retrouve ton Bonus d'Intelligence + ton DR en Blessures. Une seule fois par combat, chute ou accident. (CRB 038 l.17)
- **En plein combat** : jamais plus facile qu'Intermédiaire (+0 DR). (CRB 038 l.17)
- **Une Maladresse** : le blessé perd 1d10 Blessures, sans descendre sous 1. (CRB 038 l.19)
- **Pour un animal** : la Compétence Soins aux animaux remplace Guérison. (CRB 038 l.27)

**L'Hémorragie** : chaque Blessure retrouvée retire 1 État Hémorragique. Tu peux refaire un Test de Guérison rien que pour cela, même sans rendre de Blessures. (CRB 038 l.23)

**Un bandage** retire 1 État Hémorragique contre une Action, sans Test. Il est usé. (CRB 042 l.57, CRB 100 l.44)

### Preuves

### Récupération naturelle, en fin de journée

À la **fin de chaque journée**, le personnage fait un **Average (+2 SL) Endurance** Test. En cas de succès, il récupère **SL + Toughness Bonus** Wounds. Si la journée a été passée **au repos** (*restfully*), il récupère **en plus** un nombre de Wounds égal à son **Toughness Bonus**, **même si le Test a échoué** (`CRB 038 l.13`).

> « At the end of each day, make an **Average (+2 SL) Endurance** Test. If successful, you recover Wounds equal to the SL + your Toughness Bonus. If the day was spent restfully, you recover a further number of Wounds equal to your Toughness Bonus even if you failed this Test. » — `CRB 038 l.13`

Entre deux aventures, la Downtime rend **tous** les Wounds (`CRB 044 l.19`, fiche [activites.md](activites.md)) ; les Injuries, elles, se comptent en jours (topic [CHARACTERISTIC LOSS et HEALING TIMES AND DOWNTIME — encadrés](#characteristic-loss-et-healing-times-and-downtime--encadrés)).

### Using the Heal Skill

- **Qui, avec quoi.** Le personnage lui-même ou un autre peut employer la Skill **Heal** pour récupérer davantage de Wounds, **à condition d'avoir accès** à des bandages, cataplasmes ou autres fournitures médicales (`CRB 038 l.17`).
- **Effet.** Un Heal Test réussi rend **Intelligence Bonus + SL** Wounds (`CRB 038 l.17`).
- **Difficulté.** Fixée par les **circonstances** et la **nature de la blessure** ; **en combat**, jamais plus facile que **Challenging (+0 SL)** (`CRB 038 l.17`).
- **Une fois par incident.** Un patient ne bénéficie que d'**un seul jet de Heal par incident** où il a perdu des Wounds — exemples du livre : un combat, une chute, un accident malheureux impliquant le cheval du graf (`CRB 038 l.17`).
- **Fumble.** Un Heal Test fumblé inflige **1d10 Wounds**, sans pouvoir réduire la cible **sous 1 Wound** (`CRB 038 l.19`).

> « You, or another Character, can use the Heal skill to recover more Wounds, so long as they have access to bandages, poultices, or other medical supplies. A successful Heal Test recovers Intelligence Bonus + SL Wounds. The difficulty of the Test is determined by the circumstances and the nature of the injury — during Combat it is never easier than Challenging (+0 SL). A patient can only benefit from one Heal roll per incident in which they lost Wounds, such as a fight, fall, or unfortunate accident involving the graf 's horse. » — `CRB 038 l.17`

> « A fumbled Heal Test inflicts 1d10 Wounds, but cannot reduce the target below 1 Wound. » — `CRB 038 l.19`

La Skill elle-même (Advanced, Int) renvoie à ce chapitre pour ses règles de soin (`CRB 020 l.139-141`, aire `competences`, fiche à extraire).

### Talent qui augmente la guérison

| Talent | Phrase du livre | Réf |
|---|---|---|
| *Robust* | « Whenever you test to heal Wounds you may heal an additional 2 Wounds. » | `CRB 021 l.534` |

### THE HEAL SKILL AND BLEEDING CONDITIONS

On retire **une** Condition *Bleeding* **par Wound récupéré**. La limite d'un usage de Heal par incident ne vaut que pour la **récupération de Wounds** : on peut **encore** employer Heal pour retirer des *Bleeding* — on en retire alors une **par Wound qui aurait été récupéré** (`CRB 038 l.23`). La Condition *Bleeding* est définie à la fiche [`etats`](etats.md) (`CRB 042 l.51-57`).

> « Characters remove one *Bleeding* Condition for each Wound they recover. While the Heal Skill can only be used to recover Wounds once per incident, you can still use it to remove *Bleeding* Conditions — simply remove one for each Wound that would have been recovered. » — `CRB 038 l.23`

### HEALING ANIMALS

Pour soigner un animal, on suit les mêmes règles en remplaçant la Skill **Heal** par **Animal Care** (`CRB 038 l.27`).

> « When attempting to heal an animal, follow the rules for healing as laid out here but replace the Heal Skill with the Animal Care Skill. » — `CRB 038 l.27`

### Silence RAW — « restfully » et « incident »

Le livre ne définit pas ce qu'est une journée passée *restfully* (`CRB 038 l.13`), et ne définit l'**incident** borné à un jet de Heal que par trois exemples (`CRB 038 l.17`). Silence RAW, non comblé ici.

### Écart RAW — la Difficulty du Heal Test qui retire les Bleeding

Le chapitre 038 fixe la Difficulty du Heal Test selon les circonstances et la nature de la blessure (plancher Challenging en combat, `CRB 038 l.17`) et en fait dériver le retrait des *Bleeding* (`CRB 038 l.23`) ; la définition de *Bleeding* fixe ce Test à **Challenging (+0 SL)** dans tous les cas (`CRB 042 l.57`). Le compte retiré concorde (Intelligence Bonus + SL). Écart RAW, non tranché ici.

> « For each Wound you recover by any means, remove a *Bleeding*  Condition. A **Challenging (+0 SL) Heal** Test removes Intelligence Bonus + SL *Bleeding* Conditions. Applying a Bandage requires an Action, but no Test, and removes one *Bleeding* Condition — you may apply a Bandage as part of a Heal Test, even if the Test fails. » — `CRB 042 l.57`

**Sources RAW** :
- `CRB 038 l.11-13` — **Healing Wounds** : Average (+2 SL) Endurance Test en fin de journée, SL + Toughness Bonus ; Toughness Bonus de plus après une journée de repos, même sur échec
- `CRB 038 l.15-17` — **Using the Heal Skill** : fournitures médicales requises, Intelligence Bonus + SL Wounds, Difficulty selon les circonstances (jamais mieux que Challenging en combat), un jet par incident
- `CRB 038 l.19` — Heal Test fumblé : 1d10 Wounds, plancher 1 Wound
- `CRB 038 l.21-23` — **THE HEAL SKILL AND BLEEDING CONDITIONS** : un *Bleeding* retiré par Wound récupéré ; Heal reste utilisable contre *Bleeding* après l'incident
- `CRB 038 l.25-27` — **HEALING ANIMALS** : Animal Care remplace Heal
- `CRB 042 l.57` — retrait des *Bleeding* par Heal (Challenging) et par Bandage — aire `etats`
- `CRB 044 l.19` — Downtime : tous les Wounds récupérés — fiche `activites`
- `CRB 020 l.139-141` — Skill **Heal (Int)**, renvoi aux règles de soin — aire `competences`

**Voir aussi** :

- [OPEN WOUNDS — plaies non soignées et infection ; Magic, Alchemy, and Healing](#open-wounds--plaies-non-soignées-et-infection--magic-alchemy-and-healing)
- [Healing Critical Wounds — guérison, Medical Attention et Surgery](#healing-critical-wounds--guérison-medical-attention-et-surgery)
- [tests.md — Fortune](tests.md#fortune--spend-a-fortune-point-to-et-replenishing-fortune) et [tests.md — CRITICALS AND FUMBLES](tests.md#criticals-and-fumbles--le-double) — relance, Fumble d'un Test
- aire [`etats`](etats.md) — *Bleeding*, Bandage (`CRB 042 l.51-57`)
- aire `talents` (fiche à extraire) — *Field Dressing* (Heal avec Advantage), *Surgery* (`CRB 021 l.264-266`, `CRB 021 l.678-680`)
- [activites.md](activites.md) — Downtime

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismeecart-raw-la-difficulty-du-heal-test-qui-retire-les-bleeding)

---

## OPEN WOUNDS — plaies non soignées et infection ; Magic, Alchemy, and Healing

### Règle

#### Retrouver des Blessures › Une plaie non soignée

**Blessé, sans bandage ni soin** : Test de Résistance Accessible (+2 DR) à la fin du jour. Raté, tu as le symptôme Infection. (CRB 038 l.31)

**Pour l'arrêter** : un Test de Guérison Complexe (−1 DR), un remède aux herbes ou l'équivalent. (CRB 038 l.31)

### Preuves

### OPEN WOUNDS

Le personnage qui a **perdu des Wounds** sans appliquer de **Bandage** (renvoi `page 316`) ni faire soigner sa blessure autrement — par exemple par un usage réussi de Heal — **risque l'infection**. **En fin de journée**, il fait un **Average (+2 SL) Endurance** Test ; **en cas d'échec**, il contracte le Symptom ***Infection*** (renvoi `page 182`) jusqu'à être traité par un **Difficult (-1 SL) Heal** Test réussi, ou jusqu'à obtenir un **Remedy** d'herbes (renvoi `page 314`) ou un autre remède approprié (`CRB 038 l.31`).

> « If you lose Wounds and do not apply a Bandage (page 316) or have your injury seen to in some other way, such as by a successful use of the Heal Skill, you risk infection. At the end of the day, make an **Average (+2 SL) Endurance** Test. If you fail, you incur the *Infection* Symptom (page 182) until you are treated with a successful **Difficult (-1 SL) Heal** Test, or obtain a herbal Remedy (page 314) or other suitable cure. » — `CRB 038 l.31`

Le Symptom *Infection* (un Wound non récupérable par Symptom, Endurance quotidien contre *Festering Wound* puis *Blood Rot*) vit à la fiche [`maladies`](maladies.md) (`CRB 039 l.171-173`). Le Bandage (`CRB 100 l.12`, `l.44`), le *Healing Poultice* et le *Remedy (Symptom)* (`CRB 097 l.35`, `l.37`) vivent à l'fiche [`equipement`](equipement.md).

Pour le traitement d’une plaie, le CRB distingue **la cause du Symptom** et **l’efficacité du remède**. L’*Infection* due à la perte de Wounds disparaît lorsqu’elle produit une *Festering Wound* ou qu’elle est traitée. Celle qu’impose une maladie demeure jusqu’à la guérison de cette maladie (`CRB 039 l.175`).

La ligne *Infection* de **EFFECT OF PRE-PREPARED CURES** donne la difficulté du Test d’Endurance (`CRB 039 l.207-213`). Un *Alchemical Remedy* ou un *Herbal Remedy* se teste à **Average (+2 SL)**, une *Quack Medicine* à **Difficult (–1 SL)**. En règle générale, un succès soulage le Symptom pendant un jour. Un *Astounding Failure* (−6 SL) fait contracter les *Galloping Trots*. Le *Remedy (Symptom)* indique une dose par jour (`CRB 097 l.37`).

> « An *Infection* Symptom caused by lost Wounds is removed once it has caused a *Festering Wound*, or once you have received treatment for the infection. An *Infection* Symptom caused by a disease remains until that disease is cured. » — `CRB 039 l.175`

### Magic, Alchemy, and Healing

Les **Spells** et les **Blessings** peuvent aussi soigner des Wounds, mais tous ces moyens sont **rares, chers, ou les deux** (`CRB 038 l.35`). Le passage, sous le titre **Magic, Alchemy, and Healing** (`CRB 038 l.33`), ne nomme aucun soin alchimique et ne chiffre aucun de ces soins : chacun est porté par son entrée (aires `magie`, `religion`, fiches à extraire).

> « Spells and Blessings can also heal Wounds, though such means are all either rare, expensive, or both. » — `CRB 038 l.35`

**Sources RAW** :
- `CRB 038 l.29-31` — **OPEN WOUNDS** : Wounds perdus sans Bandage ni soin → Average (+2 SL) Endurance en fin de journée ; échec → Symptom *Infection* jusqu'à Difficult (-1 SL) Heal, Remedy ou autre remède
- `CRB 038 l.33-35` — **Magic, Alchemy, and Healing** : Spells et Blessings soignent des Wounds ; rares et/ou chers
- `CRB 039 l.171-175` — Symptom *Infection* et retrait selon la cause — aire `maladies`
- `CRB 039 l.205-213` — *Cures and Tonics*, efficacité des remèdes préparés contre *Infection*
- `CRB 039 l.95-105` — *Packer's Pox* : Easy (+4 SL) Endurance, 1d10 jours, 5d10 jours, *Pox* et *Infection* — aire `maladies`
- `CRB 039 l.107-117` — *Ratte Fever* : Average (+2 SL) après blessure d'un rongeur *Infected*, ou Easy (+4 SL) par la bouche ; 3d10+5 jours, 3d10+10 jours ; *Fever*, *Malaise*, *Pox* — aire `maladies`
- `CRB 039 l.119-127` — *Sea Sickness* : Challenging (+0 SL) au premier voyage, Average (+2 SL) par gros temps ; Average (+2 SL) chaque jour (ou chaque heure) pour en sortir ; *Nausea* — aire `maladies`
- `CRB 039 l.129-139` — *Weevil Cough* : Average (+2 SL) Endurance, 1d10 jours, 1d10 jours, *Coughs and Sneezes* et *Malaise* — aire `maladies`
- `CRB 097 l.35`, `l.37` — *Healing Poultice* (pas d'*Infections* d'une Critical Wound traitée), *Remedy (Symptom)* — aire `equipement`
- `CRB 100 l.12`, `l.44` — Bandage — aire `equipement`

**Voir aussi** :

- [Healing Wounds — récupération quotidienne, Heal Skill et Bleeding](#healing-wounds--récupération-quotidienne-heal-skill-et-bleeding)
- [Healing Critical Wounds — guérison, Medical Attention et Surgery](#healing-critical-wounds--guérison-medical-attention-et-surgery)
- fiche [`maladies`](maladies.md) — *Infection*, *Festering Wound*, *Blood Rot* (`CRB 039`)
- fiches [`equipement`](equipement.md), [`magie`](magie.md), [`religion`](religion.md) — Bandage, Herbs and Remedies, sorts et miracles de soin

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismemagic-alchemy-and-healing)

---

## Critical Wounds — les deux voies et la perte de Wounds additionnelle

### Règle

#### Subir une Blessure critique › Quand

- **Un Coup critique** : ton adversaire fait un double réussi, en attaque ou en défense, même s'il te reste des Blessures. (CRB 038 l.41, CRB 038 l.49)
- **Un coup qui te ferait passer sous 0 Blessure.** (CRB 038 l.41, CRB 038 l.45)

#### Subir une Blessure critique › Sur quel tableau lancer

- **Coup critique** : 1d100 pour l'endroit, sans inverser le jet d'attaque, puis 1d100 sur le tableau de cet endroit. (CRB 038 l.51)
- **Sous 0 Blessure** : 1d100 sur le tableau de l'endroit touché, +10 par Blessure en trop. (CRB 038 l.45)
- **Les deux à la fois** : deux Blessures critiques, l'une à l'endroit touché, l'autre à un endroit tiré au hasard. (CRB 038 l.53)

#### Subir une Blessure critique › Ce que tu subis

1. **Tu perds les Blessures écrites**, après les Dégâts du coup. Elles n'entraînent pas d'autre Blessure critique. (CRB 038 l.72)
2. **Tu subis les effets écrits** : États, fracture, déchirure musculaire, amputation. (CRB 038 l.76)

### Preuves

Les **Critical Wounds** sont graves : os brisés, muscles déchirés, lésions internes, chairs fendues ; débilitantes et dangereuses, et **en accumuler trop expose à la mort** (`CRB 038 l.39`, topic [Death — mourir de ses blessures et Sudden Death](#death--mourir-de-ses-blessures-et-sudden-death)).

**Les deux voies du chapitre** : subir un **Critical Hit**, ou encaisser des **Damage qui réduiraient les Wounds sous 0** (`CRB 038 l.41`).

**Autres sources directes, hors du chapitre.** D'autres passages infligent une Critical Wound sans passer par ces deux voies : la **chute** — Endurance Test raté quand on perd plus de Wounds que son Toughness Bonus, Critical Wound à la jambe, et une seconde à une Location aléatoire sur Astounding Failure (`CRB 037 l.45`) ; le Talent *Dirty Fighting* — *Low Blow!* au lieu des Damage (`CRB 021 l.191`) ; les Spells à *Critical Damage* (`CRB 070 l.15`). Ils vivent aux fiches [`combat`](combat.md), [`magie`](magie.md) ; aire `talents` (fiche à extraire).

> « If you fail, you fall *Prone* and suffer an immediate Critical Wound to your Leg. If the result is an Astounding Failure, take an additional Critical Wound to a random location as well. » — `CRB 037 l.45`

**Exceptions au passage par 0 Wounds.** Quatre expositions qui infligent des Damage écartent expressément la Critical Wound à 0 Wounds et la remplacent par leur propre issue : **Cold** et **Heat** (*Unconscious*, mort en Toughness Bonus **heures** faute d'être réchauffé ou rafraîchi), **Water** (Movement à 1, mort en Toughness Bonus **jours** faute de boire), **Food** (Toughness réduite de 1d10, permanente) — `CRB 037 l.57`, `l.59`, `l.65`, `l.67`, aire [`combat`](combat.md).

> « If you reach 0 Wounds, you do not suffer a Critical Wound, but immediately take the *Unconscious* Condition. You will die in Toughness Bonus hours unless you are somehow warmed up. » — `CRB 037 l.57`

> « If you reach 0 Wounds, you do not suffer a Critical Wound, but reduce your Movement to 1, and you will die in Toughness Bonus days, unless you get something to drink. » — `CRB 037 l.65`

> « If you reach 0 Wounds, you do not suffer a Critical Wound, but permanently reduce your Toughness by 1d10. » — `CRB 037 l.67`

### Inflicting Critical Wounds on an Opponent with 0 Wounds

Si des Damage devaient réduire un personnage **sous 0 Wounds**, on le réduit **à 0** et on lui inflige une Critical Wound. On lance un **d100** sur la table **Critical Wounds** de la **Location frappée** (tables aux folios 173-176). On **ajoute +10 au résultat** pour **chaque Wound infligé au-delà** de ce qu'il fallait pour le porter à 0 (`CRB 038 l.45`).

> « If Damage would reduce a character to below 0 Wounds, instead reduce them to 0 Wounds and inflict a Critical Wound. Roll a d100 on the relevant **Critical Wounds** table for the struck Location (pages 173–176). When rolling on the **Critical Wounds** table, add +10 to the result for every Wound inflicted beyond what was needed to reduce them to 0 Wounds. » — `CRB 038 l.45`

### Inflicting Critical Wounds with Critical Hits

**Tout Critical** sur un **Melee ou Ranged Test**, **en attaque comme en défense**, est un Critical Hit et inflige une Critical Wound (`CRB 038 l.49`). Pour cette Critical Wound, on **n'inverse pas** le jet d'attaque pour trouver la Location (comme pour un coup normal) : on **relance un d100** pour la Location (renvoi `page 164`), **puis un autre d100** sur la table Critical Wounds de cette Location (`CRB 038 l.51`). Le passage ne prévoit pas de bonus de +10 sur cette voie.

**Critical Hit en défense.** Il vaut aussi pour le défenseur d'un Opposed Test (`CRB 036 l.72`), et la Critical Wound frappe **l'adversaire** (« on your opponent », `CRB 024 l.48`). Sa Location se tire **au hasard** par le nouveau d100 de `CRB 038 l.51` ; `CRB 025 l.32` le confirme en sens inverse : choisir un Critical par *I Will Not Fail!* permet de choisir la Location « instead of rolling randomly ».

> « Any successful Melee or Ranged Test that rolls a double is a Critical Hit, even if you are defending in an Opposed Test. » — `CRB 036 l.72`

> « If you choose to score a Critical, you may pick the Hit Location instead of rolling randomly. » — `CRB 025 l.32`

> « Any Critical on a Melee or Ranged Test, whether attacking or defending, is a Critical Hit and inflicts a Critical Wound. » — `CRB 038 l.49`

> « For a Critical Wound caused by a Critical Hit, do not reverse your attack roll to find out the Location of your strike as you would do for a normal hit. Instead, roll a d100 again to work out where your hit landed (see page 164), then roll a d100 again on the relevant **Critical Wounds** table for that Location. » — `CRB 038 l.51`

**Cumul des deux voies.** Un Attack Test qui est **à la fois** un Critical Hit **et** inflige des Damage portant les Wounds sous zéro inflige **deux** Critical Wounds : l'une à la Location obtenue en **inversant** le jet, l'autre à une Location **aléatoire**, comme ci-dessus (`CRB 038 l.53`, encadré en citation dans la source).

> « Attack Tests that both result in a Critical Hit and which inflict Damage that would reduce Wounds below zero inflict two Critical Wounds — one inflicted to a hit location determined by reversing the roll, and an additional one inflicted to a random hit location, as explained above. » — `CRB 038 l.53`

La définition du Critical (double réussi), le Critical Hit au combat et son périmètre (« Melee » seul en `CRB 024 l.48`, « Melee or Ranged » en `CRB 036 l.72`) sont portés par [tests.md — CRITICALS AND FUMBLES](tests.md#criticals-and-fumbles--le-double) (écart déjà nommé là) et l'aire `combat`.

### Additional Wound Loss from Critical Wounds

La colonne **Wounds** des tables Critical Wounds donne les **Wounds supplémentaires** perdus du fait de la Critical Wound. On les calcule **après** tous les autres effets des Damage normaux et des Critical Wounds. Les Wounds perdus de cette façon **ne provoquent pas** de nouveau jet sur les tables (`CRB 038 l.72`).

> « Use the Wounds column on the **Critical Wounds** table to determine additional Wounds lost as a result of that Critical Wound. Work out this extra damage after calculating all other effects of normal damage and Critical Wounds. Wounds caused in this way do not cause further rolls on the **Critical Wounds** table. » — `CRB 038 l.72`

### Modificateurs du jet sur les tables, hors de ce chapitre (renvois)

Le jet sur une table Critical Wounds est modifié ailleurs dans le livre, sans que le chapitre 038 le rappelle : *Undamaging* (attaque à mains nues comprise) — on lance deux fois et on garde le **plus bas** (`CRB 036 l.233`, `CRB 086 l.304`) ; Talent *Strike to Injure* — deux jets, au choix (`CRB 021 l.636`) ; Blessing — deux jets, le meilleur (`CRB 066 l.175`) ; Talent *Dirty Fighting* — infliger *Low Blow!* au lieu des Damage (`CRB 021 l.191`) ; Spells à *Critical Damage* — Critical Wound à la Location frappée, ou au corps (`CRB 070 l.15`). Traits de créature qui ignorent ou filtrent les Critical Wounds (*Painless*, *Regeneration*, *Immunity*, *Many Heads*…) : `CRB 115 l.142`, `l.154`, `l.194`, `l.202`. Ces règles vivent à leurs aires (`combat`, `equipement`, `talents`, `religion`, `magie`, [bestiaire.md](bestiaire.md)).

### Silence RAW — le bonus de +10 dans le cumul de deux Critical Wounds

L'encadré du cumul (`CRB 038 l.53`) ne dit pas si le bonus de +10 par Wound excédentaire (`CRB 038 l.45`) s'applique à la Critical Wound tirée en inversant le jet, à l'autre, ou aux deux. Silence RAW.

**Sources RAW** :
- `CRB 038 l.37-39` — **Critical Wounds** : nature, danger, risque de mort par accumulation
- `CRB 038 l.41` — deux voies : Critical Hit, ou Damage qui réduiraient les Wounds sous 0
- `CRB 037 l.45`, `CRB 021 l.191`, `CRB 070 l.15` — autres sources directes de Critical Wound (chute, *Dirty Fighting*, *Critical Damage*) — aires `combat`, `talents`, `magie`
- `CRB 037 l.57`, `l.59`, `l.65`, `l.67` — Cold, Heat, Water, Food : pas de Critical Wound à 0 Wounds — aire `combat`
- `CRB 038 l.43-45` — voie des 0 Wounds : réduire à 0, d100 sur la table de la Location frappée, +10 par Wound excédentaire
- `CRB 038 l.47-51` — voie du Critical Hit : tout Critical en Melee/Ranged, attaque ou défense ; nouveau d100 de Location puis d100 sur la table
- `CRB 038 l.53` — cumul : deux Critical Wounds (Location inversée + Location aléatoire)
- `CRB 038 l.70-72` — **Additional Wound Loss from Critical Wounds** : colonne Wounds, calculée en dernier, sans nouveau jet
- `CRB 024 l.48`, `CRB 036 l.72-74` — Critical Hit au combat, défenseur compris, Critical Wound à l'adversaire — [tests.md](tests.md#criticals-and-fumbles--le-double), aire `combat`
- `CRB 025 l.32` — *I Will Not Fail!* : Location choisie au lieu d'être tirée au hasard — [tests.md](tests.md#achieving-the-impossible--i-will-not-fail)
- `CRB 036 l.233`, `CRB 086 l.304`, `CRB 021 l.191`, `CRB 021 l.636`, `CRB 066 l.175`, `CRB 070 l.15`, `CRB 115 l.142`, `CRB 115 l.154`, `CRB 115 l.194`, `CRB 115 l.202` — modificateurs du jet et traits, hors foyer

**Voir aussi** :

- [HEAD CRITICAL WOUNDS — table d100 de la tête](#head-critical-wounds--table-d100-de-la-tête), [ARM CRITICAL WOUNDS — table d100 du bras](#arm-critical-wounds--table-d100-du-bras), [BODY CRITICAL WOUNDS — table d100 du corps](#body-critical-wounds--table-d100-du-corps), [LEG CRITICAL WOUNDS — table d100 de la jambe](#leg-critical-wounds--table-d100-de-la-jambe)
- [PULLING YOUR BLOWS — retenir ses coups et assommer](#pulling-your-blows--retenir-ses-coups-et-assommer)
- [Death — mourir de ses blessures et Sudden Death](#death--mourir-de-ses-blessures-et-sudden-death)
- [tests.md — CRITICALS AND FUMBLES](tests.md#criticals-and-fumbles--le-double) et [tests.md — Cheating Death](tests.md#cheating-death--how-did-that-miss-et-not-today) (*How Did That Miss?* se déclenche avant que les Critical Hits ne soient déterminés)
- aire [`combat`](combat.md) — Hit Locations, Damage (`CRB 036`)

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismesilence-raw-le-bonus-de-10-dans-le-cumul-de-deux-critical-wounds)

---

## PULLING YOUR BLOWS — retenir ses coups et assommer

### Règle

#### Coup critique › Retenir tes coups

**Dis-le avant de lancer** : tu ignores les Blessures critiques que tu devrais infliger. (CRB 038 l.57)

**Impossible** avec un projectile, un sort, un Miracle ou une arme qui met En Flammes. Ton arme perd Dévastatrice, Taille, Empaleuse et Perforante. (CRB 038 l.59)

**Pour assommer** : retiens tes coups, touche à la tête avec une arme Assommante, et donne-lui plus d'États Sonné que son Bonus d'Endurance. Ou, hors combat, neutralise en silence une cible qui ne t'a pas vu. (CRB 038 l.61-68, CRB 027 l.86)

### Preuves

**Principe.** Les règles supposent qu'on **veut** infliger toute Critical Wound possible. Pour maîtriser sans tuer, ou à l'entraînement, on peut **ignorer toute Critical Wound** qu'on devrait infliger à ses adversaires, **si l'on déclare** retenir ses coups (*pulling your blow*) **avant** le jet pour toucher ; on décrit alors la scène en conséquence (plat de la lame, etc.) — `CRB 038 l.57`.

**Exclusions et pertes.** On ne peut pas retenir ses coups avec des **projectiles** (*missiles*), des **Spells**, des **Miracles**, ni des armes qui infligent la Condition *Ablaze*. En retenant ses coups, on **perd** les Weapon Qualities *Damaging*, *Hack*, *Impale* et *Penetrating* (`CRB 038 l.59`).

> « The rules assume you wish to inflict every possible Critical Wound you can. It is also possible you may just want to subdue, not kill, your opponents — or you may be sparring. With that in mind, you may ignore any Critical Wound you should inflict upon your opponents if you declare you are 'pulling your blow' before you roll to hit. If you do this, make sure you describe the situation appropriately, making it clear you are using the flat of your blade or otherwise doing what you can to avoid properly hurting your opponent. » — `CRB 038 l.57`

> « You may not pull blows with missiles, Spells, Miracles, or weapons that cause *Ablaze* Conditions. The following Weapon Qualities are lost when pulling your blows: *Damaging*, *Hack*, *Impale*, and *Penetrating*. » — `CRB 038 l.59`

**Assommer** — quatre conditions, toutes requises (`CRB 038 l.61-66`) :

> « If you are trying to knock your opponent out you will need to:
>
> - 1. Declare your intention and that you are pulling your blows.
> - 2. Hit them on the Head Location.
> - 3. Use a weapon with the *Pummel* Quality.
> - 4. Inflict more *Stunned* Conditions than your target's Toughness Bonus. » — `CRB 038 l.61-66`

Ou bien on emploie les règles de **Silent Takedown** (renvoi `page 135`) — `CRB 038 l.68`. La quatrième condition reprend le seuil de *Stunned* : plus de *Stunned* que de Toughness Bonus donne *Unconscious* (`CRB 042 l.119`, aire `etats`) ; la Quality *Pummel* inflige *Stunned* sur un coup à la tête qui inflige des Wounds égaux ou supérieurs au Toughness Bonus (`CRB 086 l.262`, aire `equipement`). Les **Silent Takedowns** (hors combat, cible non avertie, Opposed Melee contre Endurance) vivent à l'aire `intrigue` (`CRB 027 l.80-86`, fiche à extraire) ; le Talent *Strike to Stun* (Improvised Weapons comptées *Pummel*) à l'aire `talents` (`CRB 021 l.640`).

> « Or use the Silent Takedown rules (page 135). » — `CRB 038 l.68`

**Sources RAW** :
- `CRB 038 l.55-57` — **PULLING YOUR BLOWS** : ignorer toute Critical Wound sur déclaration avant le jet pour toucher ; description de la retenue
- `CRB 038 l.59` — exclusions (projectiles, Spells, Miracles, armes à *Ablaze*) ; Qualities perdues
- `CRB 038 l.61-66` — assommer : déclarer, toucher la tête, arme *Pummel*, plus de *Stunned* que le Toughness Bonus de la cible
- `CRB 038 l.68` — alternative : Silent Takedown
- `CRB 042 l.119` — *Stunned* au-delà du Toughness Bonus → *Unconscious* — aire `etats`
- `CRB 086 l.260-262` — Quality *Pummel* — aire `equipement`
- `CRB 027 l.80-86` — **Silent Takedowns** — aire `intrigue`
- `CRB 021 l.638-640` — Talent *Strike to Stun* — aire `talents`

**Voir aussi** :

- [Critical Wounds — les deux voies et la perte de Wounds additionnelle](#critical-wounds--les-deux-voies-et-la-perte-de-wounds-additionnelle)
- aire [`etats`](etats.md) — *Stunned*, *Unconscious*, *Ablaze*
- fiche [`equipement`](equipement.md) ; aires `intrigue`, `talents` (fiches à extraire) — Weapon Qualities, Silent Takedowns, *Strike to Stun*

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismepulling-your-blows-retenir-ses-coups-et-assommer)

---

## Healing Critical Wounds — guérison, Medical Attention et Surgery

### Règle

#### Guérir une Blessure critique › Quand elle est guérie

Quand tous ses États sont retirés et tous ses malus passagers terminés. En attendant, tes Blessures guérissent comme d'habitude. (CRB 038 l.76)

#### Guérir une Blessure critique › « Aide médicale »

- **La Compétence Guérison**, avec un Test réussi. (CRB 038 l.82)
- **Un bandage, un cataplasme de guérison**, ou l'équivalent. Traitée au cataplasme, elle ne s'infecte pas. (CRB 038 l.83, CRB 097 l.35)
- **Un sort ou une prière** réussis qui guérissent des Blessures. (CRB 038 l.84)

#### Guérir une Blessure critique › « Chirurgie »

**Les malus écrits restent** jusqu'à ce que tu voies un docteur ou un barbier-chirurgien, ou que la magie ou un dieu en fasse l'office. (CRB 038 l.88)

**Le Talent *Chirurgie*** : Test de Guérison Intermédiaire (+0 DR) pour traiter une de ces Blessures critiques. Hors combat, garde ton DR ou le chiffre des unités de ton dé, au choix. (CRB 038 l.88, CRB 021 l.680)

### Preuves

### Être Critically Wounded

Avoir reçu **au moins une** Critical Wound, c'est être **Critically Wounded**. Les pénalités et **Injuries** (renvoi `page 176`) subies se lisent à la table Critical Wounds concernée. Une Critical Wound **ne compte comme guérie** que lorsque **toutes les Conditions** qu'elle inflige sont **retirées** et que **tous les modificateurs négatifs non permanents** sont **résolus**. Un personnage Critically Wounded peut **toujours** soigner ses Wounds par les règles normales (`CRB 038 l.76`). Tant qu'il a une Injury, la Critical Wound qui l'a causée ne compte pas comme guérie (`CRB 038 l.202`, topic [Injuries — Broken Bones (Minor, Major)](#injuries--broken-bones-minor-major)) ; une amputation non plus, tant qu'on n'a pas vu de chirurgien (`CRB 038 l.252`).

> « If you have received any Critical Wounds, you are said to be Critically Wounded. Critical Wounds can be very serious. Refer to the appropriate **Critical Wounds** table to see exactly what penalties and Injuries (page 176) you suffer for any Critical Wounds sustained. Critical Wounds do not count as healed until all Conditions they inflict are removed and all non-permanent negative modifiers are resolved. When you are Critically Wounded, you may still heal your Wounds using the normal rules. » — `CRB 038 l.76`

### Medical Attention

Plusieurs résultats de Critical Wound et Conditions **ne peuvent être résolus** qu'après une forme de **Medical Attention**. Comptent comme telle, **ainsi que d'autres moyens et effets à la discrétion du GM** (`CRB 038 l.80-84`) :

> « - Successful use of the *Heal* Skill.
> - Application of a Bandage, Healing Poultice, or similar.
> - Successful use of a Prayer or Spell that heals Wounds. » — `CRB 038 l.82-84`

### Surgery

Certaines blessures dépassent la simple suture. Une Critical Wound **marquée « Surgery »** inflige ses pénalités **jusqu'à** ce qu'on consulte un **doktor** ou **barber-surgeon** formé, ou qu'on trouve un **équivalent magique ou divin**. Un personnage doté du Talent ***Surgery*** peut traiter une telle Critical Wound par un **Challenging (+0 SL) Heal** Test (`CRB 038 l.88`). Le Talent lui-même (SL ou dé des unités au choix pour Heal hors combat ; traitement des Critical Wounds à Surgery) vit à l'aire `talents` (`CRB 021 l.678-680`).

> « Some wounds are beyond simple stitching and foul-smelling poultices. If you suffer a Critical Wound where surgery is required to attend to it (marked 'Surgery'), you suffer the marked penalties until you visit an appropriately trained doktor or barber-surgeon, or somehow source a magical or divine surgery equivalent. A character with the Surgery Talent can treat such a Critical Wound by making a **Challenging (+0 SL) Heal** Test. » — `CRB 038 l.88`

Soin direct d'une Critical Wound par miracle : un Miracle de Shallya soigne 1 Critical Wound (+1 par +2 SL) au terme de 10 – Fellowship Bonus Rounds de prière (`CRB 067 l.296`, fiche [`religion`](religion.md)).

### Silence RAW — Medical Attention « at the GM's discretion »

La liste de Medical Attention est ouverte : d'autres moyens et effets peuvent compter, **à la discrétion du GM** (`CRB 038 l.80`). Le livre ne dit pas non plus si une Medical Attention donnée (un Bandage, par exemple) suffit à résoudre **chaque** effet qui l'exige ou un seul. Silence RAW.

> « Several Critical Wound results and conditions cannot be resolved until you receive some kind of Medical Attention. All of the following count as Medical Attention, as could other means and effects, at the GM's discretion. » — `CRB 038 l.80`

**Sources RAW** :
- `CRB 038 l.74-76` — **Healing Critical Wounds** : Critically Wounded, condition de guérison (Conditions retirées, modificateurs non permanents résolus), soin des Wounds inchangé
- `CRB 038 l.78-84` — **Medical Attention** : Heal réussi, Bandage/Healing Poultice, Prayer ou Spell de soin ; liste ouverte au GM
- `CRB 038 l.86-88` — **Surgery** : pénalités jusqu'au chirurgien ou équivalent magique/divin ; Talent *Surgery* + Challenging (+0 SL) Heal
- `CRB 038 l.202`, `CRB 038 l.252` — Injury et amputation retardent la guérison de la Critical Wound
- `CRB 021 l.678-680` — Talent *Surgery* — aire `talents`
- `CRB 067 l.296` — Miracle de Shallya : soin de Critical Wounds — aire `religion`

**Voir aussi** :

- [Injuries — Broken Bones (Minor, Major)](#injuries--broken-bones-minor-major), [Torn Muscles — déchirures (Minor, Major)](#torn-muscles--déchirures-minor-major)
- [Amputated Parts — le marquage Amputation (Difficulty) et IMPRESSIVE SCARS](#amputated-parts--le-marquage-amputation-difficulty-et-impressive-scars)
- [Death — mourir de ses blessures et Sudden Death](#death--mourir-de-ses-blessures-et-sudden-death) — « healed of one or more Critical Wounds » arrête le compte à rebours
- fiches [`religion`](religion.md), [`magie`](magie.md), [`equipement`](equipement.md) ; aire `talents` (fiche à extraire)

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismesilence-raw-medical-attention-at-the-gm-s-discretion)

---

## Death — mourir de ses blessures et Sudden Death

### Règle

#### Mourir › Quand tu meurs

- **Avec plus de Blessures critiques que ton Bonus d'Endurance**, si une attaque, un sort, un État Hémorragique ou une Blessure critique te rend Inconscient : tu meurs après ton Bonus d'Endurance en Rounds. (CRB 038 l.92)
- **Un résultat « Mort »** sur un tableau des Blessures critiques. (CRB 038 l.92)

**Pour te sauver d'ici là** : guérir au moins une Blessure critique, ou retirer l'État Inconscient. (CRB 038 l.92)

**Pour y échapper** : un Point de Destin. Tu survis, mais tu ne participes plus à la rencontre. (CRB 025 l.26)

#### Mourir › Mort subite <!-- option: Mort subite -->

**Pour les adversaires sans importance** : brigands, petits cultistes. Jamais pour les Personnages ni pour les PNJ au Talent *Chanceux*. (CRB 038 l.96, CRB 038 l.98)

**Une cible qui tombe à 0 Blessure** est morte ou Inconsciente, au choix du MJ. (CRB 038 l.96)

### Preuves

### Death

La mort vient **directement** d'une Critical Wound (les lignes **Death** des quatre tables), ou de ce qu'un personnage **succombe à l'accumulation** de blessures (`CRB 038 l.92`) :

- **Seuil de risque** : avoir **plus de Critical Wounds que son Toughness Bonus**.
- **Déclencheur** : dans cette situation, contracter la Condition ***Unconscious*** du fait d'une **attaque**, d'un **Spell**, d'une Condition ***Bleeding***, ou des **effets d'une Critical Wound** — on commence alors à succomber.
- **Compte à rebours** : on **meurt au bout de Toughness Bonus rounds**, **sauf** si l'on est **guéri d'une ou plusieurs Critical Wounds** ou si la Condition *Unconscious* est **retirée**.

> « Death can result directly from a Critical Wound or if a Character succumbs to many injuries. If you have more Critical Wounds than your Toughness Bonus, you are at risk of death. In such circumstances, should you incur the *Unconscious* Condition from an attack, Spell, *Bleeding* Condition, or the effects of a Critical Wound, you begin to succumb to your injuries. You will perish after Toughness Bonus rounds unless you are healed of one or more Critical Wounds or the *Unconscious* Condition is removed. » — `CRB 038 l.92`

La Condition *Unconscious* (et son réveil : quand l'effet qui l'a causée prend fin, `CRB 042 l.135` ; retombée en fin de Round si l'on dépense de la Fortune sans en résoudre la cause, `CRB 042 l.137`) est définie à l'aire `etats`. Éviter la mort : *Not Today!* (Fate), [tests.md — Cheating Death](tests.md#cheating-death--how-did-that-miss-et-not-today).

### Sudden Death

Option du GM : plutôt que de suivre le détail des blessures de tous les participants, il peut trancher par les règles de **Sudden Death** — quand une cible atteint **0 Wounds**, le GM la déclare simplement **morte ou inconsciente** (`CRB 038 l.96`). Elle sert pour les PNJ de second plan (brigands, cultistes de bas rang), mais **ne doit pas** servir pour les **Player Characters**, ni pour les PNJ dotés du Talent ***Luck*** (`CRB 038 l.98` ; Talent *Luck* : +1 Fortune maximum, `CRB 021 l.388-390`, aire `talents`).

> « As the GM, you may not wish to track the details of injuries for all participants, and can instead simply determine if someone is dead or not using the Sudden Death rules. In this case, when a target reaches 0 Wounds, the GM can simply declare them dead or unconscious. » — `CRB 038 l.96`

> « Sudden Death is useful for determining the fate of background NPCs such as brigands or low-tier cultists, but it should not be used to determine the fate of Player Characters, or for NPCs with the *Luck* Talent. » — `CRB 038 l.98`

Le choix se fait PNJ par PNJ, dans la scène : l'auteur dit lequel est important, donc épargné, et lequel en meurt au lieu de tomber Inconscient. Décision au ticket #2654 (2026-10-16).

### Silence RAW — l'articulation du compte à rebours avec les autres voies de mort

Le livre porte d'autres morts à rebours hors de ce chapitre, sans les articuler avec `CRB 038 l.92` : *Unconscious* + *Bleeding* à 0 Wounds → d10 par Round, mort si le résultat est inférieur ou égal au nombre de *Bleeding*, ou dès 10 *Bleeding* ou plus (`CRB 042 l.55`) ; *Unconscious* + *Poisoned* → Endurance Test tous les Toughness Bonus Rounds ou la mort (`CRB 042 l.103`) ; suffocation → mort en Toughness Bonus Rounds après *Unconscious* à 0 Wounds (`CRB 037 l.51`) ; froid et chaleur → *Unconscious* à 0 Wounds puis mort en Toughness Bonus heures (`CRB 037 l.57`, `CRB 037 l.59`) ; soif → mort en Toughness Bonus jours (`CRB 037 l.65`). Le chapitre 038 nomme le *Bleeding* parmi les déclencheurs de son propre compte à rebours, mais ne dit pas si les deux mécaniques (TB rounds, et d10 du *Bleeding*) courent ensemble. Silence RAW, non tranché ici.

> « If you are *Unconscious*, *Bleeding*, and at 0 Wounds, then at the end of each Round roll a d10. If the result is equal to or less than the number of *Bleeding* Conditions you have, you die. If you roll a 10, remove one *Bleeding* Condition. You cannot wake up until all *Bleeding* Conditions are removed. If you reach 10 or more *Bleeding* Conditions in this state, you die. » — `CRB 042 l.55`

### Silence RAW — « healed of one or more Critical Wounds » en quelques rounds

La sortie du compte à rebours par la guérison d'une Critical Wound (`CRB 038 l.92`) renvoie à la définition de la guérison — toutes Conditions retirées et modificateurs non permanents résolus (`CRB 038 l.76`) ; le livre ne dit pas quels moyens, à l'échelle du round, guérissent une Critical Wound, hors les soins qui le disent expressément (Miracle, `CRB 067 l.296` ; *Regeneration*, `CRB 115 l.202`). Silence RAW.

### Silence RAW — Sudden Death : mort ou inconscient

Sudden Death laisse au GM le choix entre **mort** et **inconscient** à 0 Wounds (`CRB 038 l.96`), sans critère. Silence RAW.

**Sources RAW** :
- `CRB 038 l.90-92` — **Death** : mort directe par Critical Wound ; plus de Critical Wounds que le Toughness Bonus + *Unconscious* (attaque, Spell, *Bleeding*, Critical Wound) → mort après Toughness Bonus rounds, sauf guérison d'une Critical Wound ou retrait d'*Unconscious*
- `CRB 038 l.94-96` — **Sudden Death** : à 0 Wounds, le GM déclare mort ou inconscient
- `CRB 038 l.98` — Sudden Death : PNJ de second plan ; jamais les PJ ni les PNJ à *Luck*
- `CRB 021 l.388-390` — Talent *Luck* — aire `talents`
- `CRB 042 l.55`, `l.103`, `l.135`, `l.137` — *Bleeding*, *Poisoned*, réveil d'*Unconscious* — aire `etats`
- `CRB 037 l.51`, `l.57`, `l.59`, `l.65` — suffocation, froid, chaleur, soif — aire `combat`
- `CRB 025 l.26` — *Not Today!* — [tests.md](tests.md#cheating-death--how-did-that-miss-et-not-today)

**Voir aussi** :

- [Critical Wounds — les deux voies et la perte de Wounds additionnelle](#critical-wounds--les-deux-voies-et-la-perte-de-wounds-additionnelle)
- [Healing Critical Wounds — guérison, Medical Attention et Surgery](#healing-critical-wounds--guérison-medical-attention-et-surgery)
- [tests.md — Cheating Death](tests.md#cheating-death--how-did-that-miss-et-not-today), [tests.md — Fate](tests.md#fate--nature-rareté-et-replenishing-fate), [tests.md — Fortune](tests.md#fortune--spend-a-fortune-point-to-et-replenishing-fortune)
- aire [`etats`](etats.md) — *Unconscious*, *Bleeding*, *Poisoned*

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismesilence-raw-sudden-death-mort-ou-inconscient)

---

## HEAD CRITICAL WOUNDS — table d100 de la tête

### Règle

#### Tableaux › Tête

Table : table/crbCriticalsTete <!-- 5e -->

### Preuves

Table d100 de la Location **Head**, colonnes `d100`, `Description`, `Wounds` (perte additionnelle, topic [Critical Wounds — les deux voies et la perte de Wounds additionnelle](#critical-wounds--les-deux-voies-et-la-perte-de-wounds-additionnelle)), `Additional Effects`. Les lignes vont de `03 or less` à `00 or more` (`Shattered Skull`, **Death**) : la ligne `00 or more` suit `95–99` (lecture : 100 et au-delà, le livre ne l'écrit pas en chiffres). Les marques **Amputation (Difficulty)** renvoient au topic [Amputated Parts — le marquage Amputation (Difficulty) et IMPRESSIVE SCARS](#amputated-parts--le-marquage-amputation-difficulty-et-impressive-scars), les **Broken Bone** au topic [Injuries — Broken Bones (Minor, Major)](#injuries--broken-bones-minor-major), la Medical Attention au topic [Healing Critical Wounds — guérison, Medical Attention et Surgery](#healing-critical-wounds--guérison-medical-attention-et-surgery).

**HEAD CRITICAL WOUNDS**

| d100          | Description         | Wounds | Additional Effects                                                                                                                                                                                                            |
|---------------|---------------------|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| 03 or less | Dramatic Injury  | 0      | A scratch to the cheek leaving you with an impressive duelling scar. Gain 1 Bleeding Condition. Once healed, the scar gives a +1 SL bonus to appropriate social Tests. You can only gain this benefit once.             |
| 04–09         | Ear Bash            | 1      | Your ear is left ringing. Gain 1 Deafened Condition.                                                                                                                                                                          |
| 10–12         | Poked Eye           | 1      | The blow glances across your eye socket. Gain 1 Blinded Condition.                                                                                                                                                            |
| 13–17         | Minor Cut           | 1      | The strike pierces your cheek. Gain 1 Bleeding Condition.                                                                                                                                                                     |
| 18–20         | Rattling Blow       | 1      | The blow floods your vision with flashing lights. Gain 1 Stunned Condition.                                                                                                                                                   |
| 21–25         | Black Eye           | 2      | A blow glances your eye. Gain 2 Blinded Conditions.                                                                                                                                                                           |
| 26–30         | Sliced Ear          | 2      | A blow cuts into your ear. Gain 1 Bleeding and 2 Deafened Conditions.                                                                                                                                                         |
| 31–35         | Struck Forehead  | 2      | A solid blow strikes your forehead. Gain 2 Bleeding Conditions and a Blinded Condition that cannot be removed until all Bleeding Conditions are removed.                                                                   |
| 36–40         | Fractured Jaw       | 2      | The blow fractures your jaw. Gain 1 Stunned Condition. Suffer a Broken Bone (Minor) Injury.                                                                                                                                |
| 41–45         | Broken Nose         | 3      | A solid blow to the nose. Gain 1 Bleeding Condition. Make a Challenging (+0 SL) Endurance Test or also gain a Stunned Condition.                                                                                           |
| 46–50         | Major Eye Wound  | 3      | A blow strikes your eye socket. Gain 1 Bleeding Condition. Also gain 1 Blinded Condition that cannot be removed until you receive Medical Attention (see page 172).                                                        |
| 51–55         | Broken Jaw          | 3      | The blow breaks your jaw. Gain 2 Stunned Conditions. Suffer a Broken Bone (Major) Injury.                                                                                                                                  |
| 56–60         | Major Ear Wound  | 3      | The blow destroys the hearing in one ear permanently. Gain 4 Deafened Conditions. If you suffer this result again, your hearing is permanently lost.                                                                       |
| 61–65         | Concussive Blow  | 4      | A solid thump to the skull. Take 1 Deafened and 1d10 Stunned Conditions. Gain a Fatigued Condition that lasts for 1d10 days.                                                                                               |
| 66–75         | Smashed Teeth       | 4      | The blow knocks out several teeth. Gain 2 Bleeding Conditions. Lose 1d10 teeth — Amputation (Easy +4 SL).                                                                                                                  |
| 76–80         | Mangled Ear         | 4      | A blow tears your ear apart. Gain 2 Bleeding and 3 Deafened Conditions. Lose your ear — Amputation (Average +2 SL).                                                                                                        |
| 81–85         | Devastated Eye   | 5      | A strike to your eye bursts it. Gain 2 Bleeding and 1 Stunned Condition. Lose your eye — Amputation (Difficult -1 SL).                                                                                                     |
| 86–94         | Disfiguring Blow | 5      | The blow destroys your eye and nose. Gain 3 Bleeding and 2 Stunned Conditions. Lose your eye and nose — Amputation (Hard -2 SL).                                                                                           |
| 95–99         | Mangled Jaw         | 5      | The blow shatters your jaw and destroys your tongue, sending teeth flying. Gain 4 Bleeding and 3 Stunned Conditions. Suffer a Broken Bone (Major) Injury and lose your tongue and 1d10 teeth — Amputation (Hard -2 SL). |
| 00 or more | Shattered Skull  | Death  | Your head is caved in and you collapse, instantly dead. A suitably bladed weapon may decapitate you instead, your severed head landing 1d10 yards away in a random direction.                                           |

— `CRB 038 l.100-123`

### Silence RAW — « appropriate social Tests » et l'oreille perdue deux fois

`Dramatic Injury` donne +1 SL aux Tests sociaux **appropriés**, une seule fois, sans les nommer (`CRB 038 l.104`). `Major Ear Wound` détruit l'ouïe d'une oreille et, au second tirage, l'ouïe est perdue **permanently** (`CRB 038 l.116`), sans que le livre en chiffre l'effet ; la règle de l'oreille amputée ne vise que la perte des **deux** oreilles (Disadvantage aux Perception Tests d'ouïe, `CRB 038 l.264`). Silence RAW.

### Appendix III — la table Head reprise à l'identique

L'**Appendix III** reprend les quatre tables Critical Wounds (`CRB 118 l.5-105`), dans l'ordre Arm, Head, Body, Leg : la table **HEAD CRITICAL WOUNDS** y suit la table Arm (`CRB 118 l.32-55`). Ses vingt lignes sont identiques à celles du chapitre (`CRB 038 l.100-123`), renvoi de la Medical Attention à `page 172` compris (`CRB 118 l.46` comme `CRB 038 l.114`).

**Sources RAW** :
- `CRB 038 l.100-123` — **HEAD CRITICAL WOUNDS** : 20 lignes, de `03 or less` (`Dramatic Injury`) à `00 or more` (`Shattered Skull`, Death)
- `CRB 038 l.264` — oreilles perdues — topic [Amputated Parts — effets par partie perdue](#amputated-parts--effets-par-partie-perdue)
- `CRB 118 l.32-55` — Appendix III, même table

**Voir aussi** :

- [ARM CRITICAL WOUNDS — table d100 du bras](#arm-critical-wounds--table-d100-du-bras), [BODY CRITICAL WOUNDS — table d100 du corps](#body-critical-wounds--table-d100-du-corps), [LEG CRITICAL WOUNDS — table d100 de la jambe](#leg-critical-wounds--table-d100-de-la-jambe)
- [Amputated Parts — effets par partie perdue](#amputated-parts--effets-par-partie-perdue) — Ear, Eye, Nose, Teeth, Tongue
- aire [`etats`](etats.md) — *Bleeding*, *Blinded*, *Deafened*, *Stunned*, *Fatigued*

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismeappendix-iii-la-table-head-reprise-a-l-identique)

---

## ARM CRITICAL WOUNDS — table d100 du bras

### Règle

#### Tableaux › Bras

Table : table/crbCriticalsBras <!-- 5e -->

### Preuves

Table d100 de la Location **Arm**, de `10 or less` (`Jolted Wrist`) à `136 or more` (`Brutal Dismemberment`, **Death**). Plusieurs lignes renvoient à **Amputated Parts** pour traiter la main ou le bras comme perdus le temps de l'effet, et deux à une **Surgery** ou à une **Medical Attention**.

**ARM CRITICAL WOUNDS**

| d100           | Description             | Wounds | Additional Effects                                                                                                                                                                                                                                                                              |
|----------------|-------------------------|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| 10 or less  | Jolted Wrist            | 0      | Drop any item held in that hand.                                                                                                                                                                                                                                                                |
| 11–20          | Jarred Arm              | 0      | Drop anything held in that hand, which is useless for 1d10 – TB Rounds (minimum 1). For this time, treat the hand as lost (see Amputated Parts, page 177).                                                                                                                                   |
| 21–25          | Minor Cut               | 1      | Your upper arm is cut. Gain a Bleeding Condition.                                                                                                                                                                                                                                               |
| 26–30          | Bleeding Hand           | 1      | Take 1 Bleeding Condition. While suffering from that Bleeding Condition, make an Average (+2 SL) Dexterity Test before taking Actions involving items held in that hand. If you fail, you drop the item.                                                                                  |
| 31–45          | Sprain                  | 1      | Suffer a Torn Muscle (Minor) Injury.                                                                                                                                                                                                                                                            |
| 46–50          | Torn Muscles            | 1      | The blow slams into your forearm. Gain a Bleeding Condition and a Torn Muscle (Minor) Injury.                                                                                                                                                                                                |
| 51–55          | Wrenched Arm            | 2      | Drop any item held in that hand. The arm is useless for 1d10 Rounds (see Amputated Parts, page 177).                                                                                                                                                                                         |
| 56–60          | Gaping Wound            | 2      | Gain 2 Bleeding Conditions. Until you receive Surgery to stitch the cut, any Wounds to the wounded arm inflict an additional Bleeding Condition.                                                                                                                                             |
| 61–65          | Ruptured Ligament    | 2      | Drop any item held in that hand. Suffer a Torn Muscle (Major) Injury.                                                                                                                                                                                                                           |
| 66–80          | Clean Break             | 2      | Drop any item held in that hand and gain a Broken Bone (Minor) Injury. Pass a Difficult (-1 SL) Endurance Test or gain a Stunned Condition.                                                                                                                                                  |
| 81–85          | Deep Cut                | 3      | Gain 2 Bleeding Conditions. Gain 1 Stunned Condition and suffer a Torn Muscle (Minor) Injury.                                                                                                                                                                                                |
| 86–90          | Crushed Elbow           | 3      | Drop whatever was held in that hand and gain a Broken Bone (Major) Injury.                                                                                                                                                                                                                      |
| 91–95          | Damaged Artery       | 3      | Gain 4 Bleeding Conditions.                                                                                                                                                                                                                                                                     |
| 96–109         | Dislocated Shoulder  | 4      | The arm is useless until the shoulder is reset (see Amputated Parts, page 177). An Extended Average (+2 SL) Heal Test reaching 6 SL resets the arm. After this, for 1d10 days, Tests made using the arm suffer a -1 SL penalty.                                                           |
| 110–115        | Severed Finger          | 4      | You lose a finger — Amputation (Average +2 SL). Gain a Bleeding Condition.                                                                                                                                                                                                                      |
| 116–120        | Cleft Hand              | 4      | Your hand is splayed. Lose 1 finger — Amputation (Difficult -1 SL). Gain 2 Bleeding and 1 Stunned Condition. For every successive Round in which you do not receive Medical Attention, lose another finger. If you lose all fingers, you lose the hand — Amputation (Difficult -1 SL). |
| 121–125        | Mauled Bicep            | 5      | The blow rips bicep from bone. You drop anything held in that hand and suffer 2 Bleeding, 1 Stunned, and a Torn Muscle (Major) Injury.                                                                                                                                                       |
| 126–130        | Mangled Hand            | 5      | You lose your hand — Amputation (Hard -2 SL). Gain 2 Bleeding Conditions.                                                                                                                                                                                                                       |
| 131–135        | Sliced Tendons          | 5      | The blow leaves your arm useless — Amputation (Very Hard -3 SL). Gain 3 Bleeding and 1 Stunned Condition.                                                                                                                                                                                    |
| 136 or more | Brutal Dismemberment | Death  | Your arm is severed or torn away. You expire from shock and blood loss almost instantly.                                                                                                                                                                                                     |

— `CRB 038 l.125-148`

L'**Appendix III** reprend cette table à l'identique quant aux effets (`CRB 118 l.7-30`), mais ses renvois à **Amputated Parts** pointent `page 178` (`CRB 118 l.12`, `l.17`, `l.24`) là où le chapitre pointe `page 177` (`CRB 038 l.130`, `l.135`, `l.142`) ; le titre **Amputated Parts** est imprimé au folio 177 (`CRB 038 l.248`, avant le marqueur du folio 178 en `CRB 038 l.252`).

### Silence RAW — la cadence de l'Extended Heal Test de `Dislocated Shoulder`

`Dislocated Shoulder` remet l'épaule par un **Extended Average (+2 SL) Heal** Test atteignant 6 SL, sans dire à quel rythme se font les Tests (`CRB 038 l.142`) ; la ligne jumelle `Dislocated Knee` précise « with one Test made each Round » (`CRB 038 l.192`). Silence RAW. Tests étendus : [tests.md — EXTENDED TESTS](tests.md#extended-tests--les-tests-étendus).

**Sources RAW** :
- `CRB 038 l.125-148` — **ARM CRITICAL WOUNDS** : 20 lignes, de `10 or less` à `136 or more` (Death)
- `CRB 118 l.7-30` — Appendix III, même table, renvois `page 178`

**Voir aussi** :

- [Amputated Parts — effets par partie perdue](#amputated-parts--effets-par-partie-perdue) — Arm, Hand, Fingers
- [Torn Muscles — déchirures (Minor, Major)](#torn-muscles--déchirures-minor-major), [Injuries — Broken Bones (Minor, Major)](#injuries--broken-bones-minor-major)
- [HEAD CRITICAL WOUNDS — table d100 de la tête](#head-critical-wounds--table-d100-de-la-tête), [BODY CRITICAL WOUNDS — table d100 du corps](#body-critical-wounds--table-d100-du-corps), [LEG CRITICAL WOUNDS — table d100 de la jambe](#leg-critical-wounds--table-d100-de-la-jambe)

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismesilence-raw-la-cadence-de-l-extended-heal-test-de-dislocated-shoulder)

---

## BODY CRITICAL WOUNDS — table d100 du corps

### Règle

#### Tableaux › Corps

Table : table/crbCriticalsCorps <!-- 5e -->

### Preuves

Table d100 de la Location **Body**, de `10 or less` (`Winded`) à `116 or more` (`Torn Apart`, **Death**). Deux lignes font contracter une maladie (`Gut Wound` : *Festering Wound* ; `Internal Bleeding` : *Blood Rot*), renvoyées à la fiche [`maladies`](maladies.md) (`CRB 039 l.37`, `CRB 039 l.59-65`) ; `Winded` renvoie à la suffocation (`CRB 037 l.47-51`, aire `combat`).

**BODY CRITICAL WOUNDS**

| d100           | Description                   | Wounds | Additional Effects                                                                                                                                                                                                                                                       |
|----------------|-------------------------------|--------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| 10 or less  | Winded                        | 0      | Suffocate for 1 Round as you get your breath back.                                                                                                                                                                                                                       |
| 11–15          | Gut Blow                      | 1      | Pass an Average (+2 SL) Endurance Test or vomit, suffering a Stunned Condition for 1 Round and gaining the Besmirched Condition.                                                                                                                                      |
| 16–25          | Flesh Wound                   | 1      | Gain 1 Bleeding Condition.                                                                                                                                                                                                                                               |
| 26–30          | Low Blow!                     | 1      | Gain a Stunned Condition.                                                                                                                                                                                                                                                |
| 31–35          | Twisted Back                  | 1      | Suffer a Torn Muscle (Minor) Injury.                                                                                                                                                                                                                                     |
| 36–50          | Bruised Ribs                  | 2      | All Agility Tests suffer a -1 SL penalty for 1d10 days.                                                                                                                                                                                                                  |
| 51–55          | Wrenched Collar Bone       | 2      | Randomly select one arm. Drop whatever is held in that hand; the arm is useless for 1d10 Rounds (see Amputated Parts, page 177).                                                                                                                                      |
| 56–60          | Ragged Wound                  | 2      | Take 2 Bleeding Conditions.                                                                                                                                                                                                                                              |
| 61–65          | Cracked Ribs                  | 2      | The hit cracks one or more ribs. Gain a Stunned Condition. Gain a Broken Bone (Minor) Injury.                                                                                                                                                                         |
| 66–70          | Gaping Wound                  | 3      | Take 3 Bleeding Conditions. Until you receive Surgery, any Wounds you receive to the body inflict an additional Bleeding Condition as the cut reopens.                                                                                                                |
| 71–75          | Painful Cut                   | 3      | Gain 2 Bleeding Conditions and a Stunned Condition. Take a Hard (-2 SL) Endurance Test or scream out in agony. On an Astounding Failure (-6 SL), gain the Unconscious Condition as you black out from the pain.                                                    |
| 76–80          | Pulled Back                   | 3      | Your back turns to white pain as you pull a muscle. Suffer a Stunned Condition and a Torn Muscle (Major) Injury.                                                                                                                                                      |
| 81–85          | Arterial Damage               | 3      | Gain 4 Bleeding Conditions. Until you receive Surgery, every time you receive Damage to the Body Hit Location, gain 2 Bleeding Conditions.                                                                                                                            |
| 86–90          | Gut Wound                     | 4      | Gain 2 Bleeding Conditions and contract a Festering Wound (see Disease and Infection, page 179).                                                                                                                                                                      |
| 91–95          | Fractured Hip                 | 4      | Gain a Stunned Condition. Take a Challenging (+0 SL) Endurance Test or also gain the Prone Condition. Suffer a Broken Bone (Minor) Injury.                                                                                                                            |
| 96–100         | Major Chest Wound          | 4      | You take a significant wound to your chest, flensing skin from muscle and sinew. Take 4 Bleeding Conditions. Until you receive Surgery to stitch the wound together, any Wounds you receive to the body also inflict 2 Bleeding Conditions as the tears reopen. |
| 101–105        | Smashed Rib Cage           | 5      | Gain a Stunned Condition that can only be removed through Medical Attention. Take 1 Bleeding Condition and a Broken Bone (Major) Injury.                                                                                                                              |
| 106–110        | Spinal Cord Damage         | 5      | Gain 3 Stunned Conditions and a Broken Bone (Major) Injury. Your legs never work again — Amputation (Very Hard -3 SL).                                                                                                                                                |
| 111–115        | Internal Bleeding             | 5      | Gain a Bleeding Condition that can only be removed through Surgery. Contract Blood Rot (see Disease and Infection, page 179).                                                                                                                                         |
| 116 or more | Torn Apart                    | Death  | You are hacked in two. The top half lands in a random direction, and all creatures within 2 yards are showered in blood.                                                                                                                                              |

— `CRB 038 l.150-173`

L'**Appendix III** reprend cette table (`CRB 118 l.57-80`), avec le renvoi **Amputated Parts** à `page 178` (`CRB 118 l.67`) contre `page 177` au chapitre (`CRB 038 l.160`).

### Écart RAW — le seuil de l'Astounding Failure de `Painful Cut`

`Painful Cut` donne *Unconscious* « On an Astounding Failure (-6 SL) » (`CRB 038 l.164`) ; l'**Outcomes Table** range sous `Astounding Failure` la ligne `–5 or less` (`CRB 024 l.108`). Écart RAW, non tranché ici.

### `Spinal Cord Damage` : les deux jambes — lecture par composition, et ce qui reste non dit

`Spinal Cord Damage` rend **les jambes** inutilisables pour toujours, avec **une seule** marque Amputation (`CRB 038 l.171`). **Lecture par composition** (non écrite telle quelle par le livre) : la jambe perdue se traite « as a lost foot », sans Dodge (`CRB 038 l.284`), et le pied perdu prévoit le **second** pied — Movement à 1, -5 Weapon Skill et Agility de plus (`CRB 038 l.276`) ; deux jambes perdues reviennent donc à deux pieds perdus, Dodge exclu.

> « Treat this as a lost foot, but you cannot use the Dodge Skill at all. » — `CRB 038 l.284`

**Silence RAW restant** : la ligne ne porte qu'**une** marque Amputation pour deux membres (`CRB 038 l.171`), et le livre ne dit pas si l'Endurance Test du marquage (`CRB 038 l.252`) se fait une fois ou par jambe.

**Sources RAW** :
- `CRB 038 l.150-173` — **BODY CRITICAL WOUNDS** : 20 lignes, de `10 or less` à `116 or more` (Death)
- `CRB 118 l.57-80` — Appendix III, même table, renvoi `page 178`
- `CRB 024 l.108` — Outcomes Table, Astounding Failure à –5 — [tests.md](tests.md#outcomes-table--lecture-du-sl-final)
- `CRB 039 l.37`, `CRB 039 l.59-65` — *Blood Rot*, *Festering Wound* — aire `maladies`
- `CRB 037 l.47-51` — **Drowning and Suffocation** — aire `combat`

**Voir aussi** :

- [Amputated Parts — effets par partie perdue](#amputated-parts--effets-par-partie-perdue) — Leg, Foot
- [Injuries — Broken Bones (Minor, Major)](#injuries--broken-bones-minor-major), [Torn Muscles — déchirures (Minor, Major)](#torn-muscles--déchirures-minor-major)
- [tests.md — OUTCOMES TABLE](tests.md#outcomes-table--lecture-du-sl-final)
- fiche [`maladies`](maladies.md)

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismespinal-cord-damage-les-deux-jambes-lecture-par-composition-et-ce-qui-reste-non-dit)

---

## LEG CRITICAL WOUNDS — table d100 de la jambe

### Règle

#### Tableaux › Jambe

Table : table/crbCriticalsJambe <!-- 5e -->

### Preuves

Table d100 de la Location **Leg**, de `10 or less` (`Jabbed Toe`) à `126 or more` (`Shattered Pelvis`, **Death**).

**LEG CRITICAL WOUNDS**

| d100           | Description           | Wounds | Additional Effects                                                                                                                                                                                                                                                                       |
|----------------|-----------------------|--------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| 10 or less  | Jabbed Toe            | 0      | Pass an Average (+2 SL) Endurance Test or suffer Disadvantage on Tests based on Agility until the end of your Turn.                                                                                                                                                                   |
| 11–20          | Lost Footing          | 0      | Pass a Challenging (+0 SL) Athletics Test or gain the Prone Condition.                                                                                                                                                                                                                   |
| 21–25          | Twisted Ankle         | 1      | Tests relying on the leg, such as those made to run, Climb, or Dodge, suffer Disadvantage for 1d10 - Toughness Bonus Rounds (minimum 1).                                                                                                                                              |
| 26–40          | Minor Cut             | 1      | Gain 1 Bleeding Condition.                                                                                                                                                                                                                                                               |
| 41–45          | Thigh Strike          | 1      | A blow slams into your upper thigh. Gain a Bleeding Condition and take an Average (+2 SL) Endurance Test or gain the Prone Condition.                                                                                                                                                 |
| 46–50          | Sprained Ankle        | 1      | Gain a Torn Muscle (Minor) Injury.                                                                                                                                                                                                                                                       |
| 51–55          | Twisted Knee          | 2      | You twist your knee too far. Tests using the leg suffer a Disadvantage penalty for 1d10 Rounds.                                                                                                                                                                                       |
| 56–60          | Bad Cut               | 2      | Gain 2 Bleeding Conditions. Pass a Challenging (+0 SL) Endurance Test or gain the Prone Condition.                                                                                                                                                                                    |
| 61–65          | Badly Twisted Knee | 2      | Gain a Torn Muscle (Major) Injury.                                                                                                                                                                                                                                                       |
| 66–70          | Badly Cut Toe         | 2      | Gain 1 Bleeding Condition. After the encounter, make a Challenging (+0 SL) Endurance Test. If you fail, lose 1 toe — Amputation (Average +2 SL).                                                                                                                                      |
| 71–75          | Ruptured Tendon    | 3      | Gain 1 Stunned and the Prone Condition. Pass a Hard (-2 SL) Endurance Test or gain the Unconscious Condition. Suffer a Torn Muscle (Major) Injury.                                                                                                                                    |
| 76–80          | Torn Thigh            | 3      | Gain 3 Bleeding Conditions. Until you receive Surgery to stitch the cut, any associated leg Wounds you receive inflict an additional Bleeding Condition.                                                                                                                              |
| 81–85          | Hacked Leg            | 3      | Gain 2 Bleeding, 1 Stunned, the Prone Condition, and suffer a Broken Bone (Minor) Injury.                                                                                                                                                                                             |
| 86–95          | Dislocated Knee       | 4      | Gain the Prone Condition and your leg is useless (see Amputated Parts, page 177) until the knee is reset. An Extended Average (+2 SL) Heal Test reaching 6 SL resets the knee, with one Test made each Round. After this, for 1d10 days, Movement is halved.                    |
| 96–100         | Cracked Shin          | 4      | Gain 1 Stunned and the Prone Condition. Further, suffer a Broken Bone (Minor) and Torn Muscle (Major) Injury.                                                                                                                                                                         |
| 101–105        | Broken Knee           | 4      | You gain 1 Bleeding, 1 Stunned, the Prone Condition, and a Broken Bone (Major) Injury.                                                                                                                                                                                                   |
| 106–115        | Crushed Foot          | 4      | Make an Average (+2 SL) Endurance Test. If you fail, gain the Prone Condition and lose 1 toe, plus 1 additional toe for each SL below 0 — Amputation (Average +2 SL). Gain 2 Bleeding Conditions. If you do not receive Surgery within Toughness Bonus days, you lose the foot. |
| 116–120        | Severed Foot          | 5      | Your foot is severed— Amputation (Hard -2 SL). You gain 3 Bleeding, 2 Stunned, and the Prone Condition.                                                                                                                                                                               |
| 121–125        | Cut Tendon            | 5      | Your leg collapses. Gain 2 Bleeding, 2 Stunned, and the Prone Condition and your leg never works again — Amputation (Very Hard -3 SL).                                                                                                                                                |
| 126 or more | Shattered Pelvis      | Death  | The blow shatters your pelvis, severing a leg. You die instantly from traumatic shock.                                                                                                                                                                                                   |

— `CRB 038 l.175-198`

L'**Appendix III** reprend cette table (`CRB 118 l.82-105`), avec le renvoi **Amputated Parts** à `page 178` (`CRB 118 l.99`) contre `page 177` au chapitre (`CRB 038 l.192`).

### Silence RAW — `Crushed Foot` : la perte du pied sans marque Amputation propre

`Crushed Foot` fait perdre le pied faute de **Surgery** sous Toughness Bonus **jours** (`CRB 038 l.195`). Le livre ne précise pas si l'amputation du pied qui en découle porte sa propre marque **Amputation (Difficulty)** — la ligne n'en marque que pour les orteils. Silence RAW.

**Sources RAW** :
- `CRB 038 l.175-198` — **LEG CRITICAL WOUNDS** : 20 lignes, de `10 or less` à `126 or more` (Death)
- `CRB 118 l.82-105` — Appendix III, même table, renvoi `page 178`

**Voir aussi** :

- [Amputated Parts — effets par partie perdue](#amputated-parts--effets-par-partie-perdue) — Leg, Foot, Toes
- [Injuries — Broken Bones (Minor, Major)](#injuries--broken-bones-minor-major), [Torn Muscles — déchirures (Minor, Major)](#torn-muscles--déchirures-minor-major)
- [HEAD CRITICAL WOUNDS — table d100 de la tête](#head-critical-wounds--table-d100-de-la-tête), [ARM CRITICAL WOUNDS — table d100 du bras](#arm-critical-wounds--table-d100-du-bras), [BODY CRITICAL WOUNDS — table d100 du corps](#body-critical-wounds--table-d100-du-corps)
- aire [`etats`](etats.md) — *Prone*, *Stunned*, *Unconscious*, *Bleeding*

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismesilence-raw-crushed-foot-la-perte-du-pied-sans-marque-amputation-propre)

---

## Injuries — Broken Bones (Minor, Major)

### Règle

#### Os et muscles › Fracture

| | Mineure | Majeure |
|---|---|---|
| L'os | cassé, mais bien aligné | cassé de travers, ou en éclats |
| Guérison | 30 + 1d10 jours | 40 + 1d10 jours |
| Test de Résistance à la fin | Accessible (+2 DR) | Intermédiaire (+0 DR) |
| Raté, bras | −1 DR aux Tests d'Agilité avec ce bras | −2 DR aux Tests d'Agilité avec ce bras |
| Raté, corps ou jambe | −1 de Mouvement et −10 d'Agilité, pour toujours | −2 de Mouvement et −20 d'Agilité, pour toujours |
| Raté, tête | −1 DR aux Tests de Langue parlée | −2 DR aux Tests de Langue parlée |

(CRB 038 l.218, CRB 038 l.222, CRB 038 l.228, CRB 038 l.230)

**Tant que l'os n'est pas guéri** : (CRB 038 l.218, CRB 038 l.228)

- **Bras ou jambe** : le membre ne sert plus. Compte-le comme perdu. (CRB 038 l.218)
- **Tête** : −3 DR aux Tests de Langue, et tu ne prends que du liquide. (CRB 038 l.220)
- **Corps** : un Désavantage aux Tests de Force et d'Agilité, Mouvement divisé par deux. (CRB 038 l.220)

**Pour éviter le Test de Résistance** : un Test de Guérison de la même Difficulté, réussi dans la semaine, et un bandage gardé tout du long. S'il se défait, un autre Test de Guérison dans la journée. (CRB 038 l.224, CRB 038 l.230)

**Tant que la fracture, la déchirure ou l'amputation dure**, sa Blessure critique ne compte pas comme guérie. (CRB 038 l.202)

### Preuves

Les **Injuries** sont des **séquelles durables** infligées par les Critical Wounds, qui exigent un traitement spécialisé ou une autre démarche. **Tant qu'on a une Injury, la Critical Wound qui l'a causée ne compte pas comme guérie** (`CRB 038 l.202`). Les tables nomment deux familles : **Broken Bone** et **Torn Muscle** (ce dernier au topic [Torn Muscles — déchirures (Minor, Major)](#torn-muscles--déchirures-minor-major)).

> « Injuries are lasting ailments inflicted by Critical Wounds that require specialist treatment or some other step to address. While you have an Injury, the Critical Wound that caused it does not count as healed. » — `CRB 038 l.202`

**Broken Bones.** Les petites fractures peuvent guérir seules, les fractures graves, os saillant, non. Un Broken Bone est marqué ***Minor*** ou ***Major*** (`CRB 038 l.206`).

> « Small fractures may heal on their own accord, but severe breaks, with bone protruding at odd angles from the flesh, are a different matter entirely. If you suffer a Broken Bone, it will be marked as *Minor* or *Major*. » — `CRB 038 l.206`

Dans la source, deux encadrés (**CHARACTERISTIC LOSS**, **HEALING TIMES AND DOWNTIME**, `CRB 038 l.208-214`) s'intercalent entre cette introduction et les sous-titres **Minor**/**Major** ; ils sont au topic [CHARACTERISTIC LOSS et HEALING TIMES AND DOWNTIME — encadrés](#characteristic-loss-et-healing-times-and-downtime--encadrés).

### Broken Bone (Minor)

- **Nature.** Os fracturé mais aligné : il **peut guérir seul, sans Medical Attention**. La Hit Location **ne peut être utilisée** jusqu'à guérison (`CRB 038 l.218`).
- **Bras ou jambe** : on n'a plus qu'un membre, l'autre étant trop douloureux ; on applique les règles du **bras ou de la jambe amputés** (`CRB 038 l.218`, topic [Amputated Parts — effets par partie perdue](#amputated-parts--effets-par-partie-perdue)).
- **Tête** : régime liquide et **-3 SL** à tous les **Language Tests** (`CRB 038 l.220`).
- **Corps** : **Disadvantage** aux Tests fondés sur **Strength** et **Agility**, **Movement** divisé par deux (`CRB 038 l.220`).
- **Guérison** : **30 + 1d10 jours**. À l'issue, un **Average (+2 SL) Endurance** Test réussi = os bien ressoudé, sans séquelle. **Échec** : -1 SL aux Agility Tests avec le bras atteint ; **-1 Movement** et **-10 Agility** permanents pour le corps ou la jambe ; -1 SL aux Language Tests parlés pour la tête (`CRB 038 l.222`).
- **Heal en amont** : un **Average (+2 SL) Heal** Test réussi **dans la semaine** de la fracture **dispense** de l'Endurance Test, à condition que la zone reste **immobilisée** toute la guérison ; si le bandage est défait, un nouvel Average (+2 SL) Heal Test **dans la journée** est requis pour conserver la dispense (`CRB 038 l.224`).

> « You have fractured one of your bones, but it is still aligned, meaning it may heal of its own accord without Medical Attention. The Hit Location cannot be used until the breakage heals. For arm and leg hits, you are down to one limb as the other is too painful to use, and may require binding. Use the rules for an amputated arm or leg to represent this (see **Amputated Parts**, page 177). » — `CRB 038 l.218`

> « For head hits, you will be down to a liquid diet and will suffer a penalty of -3 SL to all Language Tests. For body hits, your strength and mobility will be severely limited: you suffer Disadvantage on Tests based on Strength and Agility, and halve your Movement. » — `CRB 038 l.220`

> « **Healing:** A fractured bone will take 30 + 1d10 days to heal. At the end of this, a successful **Average (+2 SL) Endurance**  Test means the bone has set well, and no long-term effects will be suffered. If the Test is failed, you suffer -1 SL to all Agility Tests when using a damaged arm, a permanent loss of -1 Movement and -10 to your Agility Characteristic for a badly healed body or leg hit, or -1 SL to spoken Language Tests for a badly healed head hit. » — `CRB 038 l.222`

> « A successful **Average (+2 SL) Heal** Test within a week of receiving the fracture will negate the need for the Endurance Test, but the affected area must remain bound and held in place for the duration of the healing. If the binding should be undone, another **Average (+2 SL) Heal** Test enacted within a day will need to be passed to avoid the Endurance Test. » — `CRB 038 l.224`

### Broken Bone (Major)

- **Nature.** Os gravement brisé, de travers ou esquillé : **guérira mal sans Medical Attention**. La Hit Location est de fait **inutilisable** jusqu'à guérison ; **toutes les règles** du Broken Bone (Minor) s'appliquent (`CRB 038 l.228`).
- **Guérison** : **10 jours de plus** ; **tous les Tests associés** sont **Challenging (+0 SL)**. **Échec** : –2 SL aux Agility Tests avec le bras atteint ; **-2 Movement** et **-20 Agility** permanents pour le corps ou la jambe ; -2 SL aux Language Tests parlés pour la tête (`CRB 038 l.230`).

> « One of your bones is badly broken, and is either resting at an odd angle, or has splintered at the point of breakage. It is unlikely to heal properly without Medical Attention. The Hit Location is effectively unusable until the breakage heals. Use all the same rules as for *Broken Bone (Minor)*. » — `CRB 038 l.228`

> « **Healing:** Healing takes 10 days longer. All associated Tests are Challenging (+0 SL). If the Test is failed, you suffer –2 SL to all Agility Tests when using a damaged arm, a permanent loss of -2 Movement and -20 to your Agility Characteristic for a badly healed body or leg hit, or -2 SL to spoken Language Tests for a badly healed head hit. » — `CRB 038 l.230`

### Silence RAW — « unlikely to heal properly without Medical Attention »

Le Major est « unlikely to heal properly without Medical Attention » (`CRB 038 l.228`), mais aucune règle ne chiffre ce que change l'absence de Medical Attention : la guérison (`CRB 038 l.230`) reprend le mécanisme du Minor, dont la seule dispense passe par un Heal Test (`CRB 038 l.224`). Silence RAW.

**Sources RAW** :
- `CRB 038 l.200-202` — **Injuries** : séquelles durables ; la Critical Wound n'est pas guérie tant que dure l'Injury
- `CRB 038 l.204-206` — **Broken Bones** : marque *Minor* ou *Major*
- `CRB 038 l.216-224` — **Minor** : Location inutilisable ; bras/jambe = règles d'amputation ; tête -3 SL Language, régime liquide ; corps Disadvantage Strength/Agility et Movement /2 ; 30 + 1d10 jours puis Average (+2 SL) Endurance, séquelles sur échec ; dispense par Average (+2 SL) Heal dans la semaine
- `CRB 038 l.226-230` — **Major** : règles du Minor ; +10 jours, Tests Challenging (+0 SL) ; séquelles doublées

**Voir aussi** :

- [Torn Muscles — déchirures (Minor, Major)](#torn-muscles--déchirures-minor-major)
- [CHARACTERISTIC LOSS et HEALING TIMES AND DOWNTIME — encadrés](#characteristic-loss-et-healing-times-and-downtime--encadrés) — perte de Characteristic, jours et Downtime
- [Amputated Parts — effets par partie perdue](#amputated-parts--effets-par-partie-perdue)
- [Healing Critical Wounds — guérison, Medical Attention et Surgery](#healing-critical-wounds--guérison-medical-attention-et-surgery)

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismesilence-raw-unlikely-to-heal-properly-without-medical-attention)

---

## Torn Muscles — déchirures (Minor, Major)

### Règle

#### Os et muscles › Déchirure musculaire

| | Mineure | Majeure |
|---|---|---|
| Tests avec cet endroit | −1 DR | −2 DR |
| Si c'est une jambe | Mouvement divisé par deux | Mouvement divisé par deux |
| Guérison | 30 jours moins ton Bonus d'Endurance | autant, puis −1 DR encore pendant la même durée |
| Test de Guérison réussi | 1 jour de moins, et 1 de plus par DR après le premier, une seule fois | ne raccourcit rien |

(CRB 038 l.238, CRB 038 l.240, CRB 038 l.244, CRB 038 l.246)

### Preuves

Entorses ou déchirures de muscles ou ligaments : douleur importante et perte d'usage possible selon la gravité, marquée ***Minor*** ou ***Major*** (`CRB 038 l.234`).

> « Sprains or tears to your muscles or ligaments result in significant pain and possible loss of use depending upon the severity, which will be marked as *Minor* or *Major*. » — `CRB 038 l.234`

### Torn Muscle (Minor)

- **Effet** : **-1 SL** à tous les Tests impliquant la Location ; si c'est une **jambe**, **Movement** divisé par deux (`CRB 038 l.238`).
- **Guérison** : guérison **partielle** en **30 - Toughness Bonus jours**. Un usage réussi de Heal réduit ce délai d'**1 jour**, plus **1 jour par SL après le premier** — bénéfice obtenu **une seule fois** (`CRB 038 l.240`).

> « One of your muscles is sprained or torn, resulting in impaired capabilities and much pain. Suffer a penalty of -1 SL to all Tests involving the Location. If a leg is hit, also halve your Movement. » — `CRB 038 l.238`

> « **Healing:** The muscle will partially heal in 30 - Toughness Bonus days. Successful use of the Heal Skill reduces the time by 1 day, plus a further day per SL after the first — you can gain this benefit once. » — `CRB 038 l.240`

### Torn Muscle (Major)

- **Effet** : mêmes effets que le Minor, mais les pénalités sont de **-2 SL** à tous les Tests (`CRB 038 l.244`).
- **Guérison** : guérison partielle en **30 - Toughness Bonus jours**, après quoi la pénalité tombe à **-1 SL** aux Tests concernés ; guérison **complète** après **30 - Toughness Bonus jours supplémentaires**. Heal ne sert guère qu'à **mesurer** l'étendue des dégâts (`CRB 038 l.246`).

> « One of your muscles or some important tendons have been severely damaged, resulting in extreme pain and a significant loss in capability of the afflicted limb. Suffer the same effects as *Torn Muscle (Minor)*, but the penalties are -2 SL to all Tests. » — `CRB 038 l.244`

> « **Healing:** The muscle will partially heal in 30 - Toughness Bonus days, after which the penalty for using the limb reduces to -1 SL to all relevant Tests. The muscle will completely heal after another 30 - Toughness Bonus days. Use of the Heal Skill does little but inform you of the extent of the damage. » — `CRB 038 l.246`

### Silence RAW — ce qui reste d'un Torn Muscle (Minor) « partially » guéri

Le Minor guérit **partiellement** en 30 - Toughness Bonus jours (`CRB 038 l.240`) ; le livre ne dit ni ce qui subsiste après cette guérison partielle, ni quand il guérit complètement — à la différence du Major, dont les deux étapes sont chiffrées (`CRB 038 l.246`). Silence RAW.

**Sources RAW** :
- `CRB 038 l.232-234` — **Torn Muscles** : marque *Minor* ou *Major*
- `CRB 038 l.236-240` — **Minor** : -1 SL aux Tests de la Location, Movement /2 pour une jambe ; guérison partielle en 30 - Toughness Bonus jours, réduite par Heal une fois
- `CRB 038 l.242-246` — **Major** : -2 SL ; -1 SL après 30 - Toughness Bonus jours, guérison complète après 30 - Toughness Bonus jours de plus ; Heal informatif seulement

**Voir aussi** :

- [Injuries — Broken Bones (Minor, Major)](#injuries--broken-bones-minor-major)
- [ARM CRITICAL WOUNDS — table d100 du bras](#arm-critical-wounds--table-d100-du-bras), [BODY CRITICAL WOUNDS — table d100 du corps](#body-critical-wounds--table-d100-du-corps), [LEG CRITICAL WOUNDS — table d100 de la jambe](#leg-critical-wounds--table-d100-de-la-jambe) — lignes qui infligent un Torn Muscle

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismesilence-raw-ce-qui-reste-d-un-torn-muscle-minor-partially-gueri)

---

## CHARACTERISTIC LOSS et HEALING TIMES AND DOWNTIME — encadrés

### Règle

#### Os et muscles › Perdre des points de Caractéristique

**Retire-les d'abord de la valeur de départ.** Arrivée à 0, retire les Augmentations achetées. (CRB 038 l.210)

#### Os et muscles › Compter les jours

**Un Intermède** dure environ une semaine, 8 jours au calendrier de l'Empire. (CRB 038 l.214)

### Preuves

### CHARACTERISTIC LOSS

Blessures terribles, sorts horribles ou autres événements peuvent faire **perdre des points de Characteristic**. On réduit **d'abord la Characteristic de base** ; si une Characteristic de base tombe à **0**, on **retire les Advances** achetés (`CRB 038 l.210`). Pertes chiffrées par ce chapitre : Broken Bone mal ressoudé (`CRB 038 l.222`, `l.230`), pied perdu (`CRB 038 l.276`), dents (`CRB 038 l.292`), orteils (`CRB 038 l.298`).

> « Sometimes, terrible injuries, horrific spells, or other events may cause your Character to suffer a loss to their Characteristics. When this occurs, reduce the base Characteristic first. If your Character finds themselves in the unfortunate position of having a base Characteristic reduced to 0, then remove any Advances you may have purchased. » — `CRB 038 l.210`

### HEALING TIMES AND DOWNTIME

Les délais de récupération des Injuries sont donnés en **jours** et supposent qu'on tienne le compte des jours écoulés. **Chaque Downtime** (renvoi `page 190`) dure **environ une semaine**, soit **8 jours** du calendrier impérial (renvoi `page 289`) — `CRB 038 l.214`. La Downtime elle-même (et la récupération de tous les Wounds qu'elle accorde, `CRB 044 l.19`) est à la fiche [activites.md](activites.md).

> « The recovery times from various Injuries are given in days and assume that you are keeping track of the number of days that have passed. Each Downtime (page 190) is about a week long, or 8 days by the Imperial calendar (page 289). » — `CRB 038 l.214`

### Silence RAW — Characteristic à 0 et Advances épuisés

L'encadré retire les Advances quand la base atteint 0 (`CRB 038 l.210`), sans dire ce qui se passe si la perte excède encore les Advances, ni si les Advances retirés se perdent en points ou en nombre. Silence RAW.

**Sources RAW** :
- `CRB 038 l.208-210` — **CHARACTERISTIC LOSS** : base d'abord, puis Advances si la base tombe à 0
- `CRB 038 l.212-214` — **HEALING TIMES AND DOWNTIME** : délais en jours ; une Downtime ≈ une semaine = 8 jours impériaux
- `CRB 044 l.19` — Downtime : tous les Wounds récupérés — fiche `activites`

**Voir aussi** :

- [Injuries — Broken Bones (Minor, Major)](#injuries--broken-bones-minor-major), [Torn Muscles — déchirures (Minor, Major)](#torn-muscles--déchirures-minor-major) — délais en jours
- [Amputated Parts — effets par partie perdue](#amputated-parts--effets-par-partie-perdue) — pertes de Characteristic permanentes
- [activites.md](activites.md) — Downtime, Endeavours
- [avancement.md](avancement.md) — Advances

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismesilence-raw-characteristic-a-0-et-advances-epuises)

---

## Amputated Parts — le marquage Amputation (Difficulty) et IMPRESSIVE SCARS

### Règle

#### Perdre un membre › Sur le coup

1. **Test de Résistance**, de la Difficulté écrite après « Amputation ». Raté, tu tombes À Terre. (CRB 038 l.252)
2. **Raté à −1 DR ou pire** : 1 État Sonné aussi. **À −4 DR ou pire** : tu es Inconscient. (CRB 038 l.252)
3. **Il faut un chirurgien.** Avant lui, cette Blessure critique ne guérit pas. (CRB 038 l.252)

#### Perdre un membre › Cicatrices impressionnantes

**Assez de cicatrices et de membres en moins**, si le MJ est d'accord : +1 DR aux Tests d'Intimidation et −1 DR aux Tests de Charme, pour toujours. (CRB 038 l.256)

### Preuves

### Amputated Parts

Nombre de Critical Wounds graves font perdre une partie du corps — doigts, mains, pieds, voire une jambe. Au-delà d'une partie tranchée, il est temps de chercher un **remplacement** pour atténuer les pénalités (renvoi **Chapter 11: Consumer Guide** ; *Prosthetics*, `CRB 098`, fiche [`equipement`](equipement.md)) — `CRB 038 l.250`.

**Le marquage « Amputation (Difficulty) »** (`CRB 038 l.252`) :

- on doit réussir un **Endurance Test** de la **Difficulty** marquée entre parenthèses, **ou** gagner la Condition ***Prone*** ;
- sur une **Failure (-1 SL) ou pire**, on gagne **aussi** une Condition ***Stunned*** ;
- sur une **Impressive Failure (-4 SL or worse)**, on gagne la Condition ***Unconscious*** ;
- **toute amputation** exige une **Surgery** pour guérir correctement : la Critical Wound associée **ne compte pas comme guérie** tant qu'on n'a pas vu de **chirurgien** (renvoi **Surgery**, `page 172`, topic [Healing Critical Wounds — guérison, Medical Attention et Surgery](#healing-critical-wounds--guérison-medical-attention-et-surgery)).

> « Many of the more severe Critical Wounds result in the loss of a body part, such as fingers, hands, feet, or even a whole leg! Should a Character suffer more than one severed body part, it is probably time to start looking for an appropriate replacement to mitigate any possible penalties (see **Chapter 11: Consumer Guide**). » — `CRB 038 l.250`

> « Whenever you suffer a Critical Wound marked '**Amputation (Difficulty)**', you must pass an Endurance Test (the Difficulty is marked in the parentheses) or gain the *Prone* Condition. On a Failure (-1 SL) or worse, you also gain a *Stunned* Condition; on an Impressive Failure (-4 SL or worse), gain the *Unconscious*  Condition. All amputations require Surgery to heal properly, the associated Critical Wound does not count as healed until you visit a surgeon. See **Surgery** on page 172. » — `CRB 038 l.252`

### IMPRESSIVE SCARS

Cicatrices et amputations sont courantes dans l'Empire, voire recherchées. Qui accumule **assez** de cicatrices visibles, d'appendices tranchés et autres marques d'une vie rude, **et si le GM l'accepte**, gagne un bonus **permanent** de **+1 SL** aux **Intimidate** Tests et subit **-1 SL** aux **Charm** Tests (`CRB 038 l.256`). Le nez perdu compte **toujours** comme Impressive Scar, à +2 SL / -2 SL (`CRB 038 l.288`).

> « Scars and amputations are common in the Empire, and even sought out as a mark of an accomplished duelist or street tough. Should you accumulate a sufficient number of visible scars, severed appendages, and other marks of hard-lived life, and the GM agrees, you gain a permanent bonus of +1 SL to Intimidate Tests, and incur -1 SL penalty to Charm Tests. » — `CRB 038 l.256`

### Écart RAW — le seuil de l'Impressive Failure du marquage Amputation

Le marquage Amputation fixe l'*Unconscious* à « an Impressive Failure (-4 SL or worse) » (`CRB 038 l.252`) ; l'**Outcomes Table** range sous `Impressive Failure` la ligne `–3 to –4` (`CRB 024 l.107`). La borne « Failure (-1 SL) or worse » du même passage concorde, elle, avec la ligne `–1 to –2` (`CRB 024 l.106`). Écart RAW, non tranché ici.

### Silence RAW — « a sufficient number » de cicatrices

Le nombre de cicatrices qui ouvre **IMPRESSIVE SCARS** n'est pas fixé ; la règle requiert l'accord du GM (`CRB 038 l.256`). Silence RAW.

**Sources RAW** :
- `CRB 038 l.248-250` — **Amputated Parts** : perte de parties du corps ; remplacement (Consumer Guide)
- `CRB 038 l.252` — marquage **Amputation (Difficulty)** : Endurance Test ou *Prone* ; *Stunned* sur Failure ; *Unconscious* sur Impressive Failure (-4 SL) ; Surgery requise, Critical Wound non guérie avant le chirurgien
- `CRB 038 l.254-256` — **IMPRESSIVE SCARS** : +1 SL Intimidate, -1 SL Charm, permanent, avec accord du GM
- `CRB 024 l.106-107` — Outcomes Table, lignes Failure et Impressive Failure — [tests.md](tests.md#outcomes-table--lecture-du-sl-final)

**Voir aussi** :

- [Amputated Parts — effets par partie perdue](#amputated-parts--effets-par-partie-perdue)
- [Healing Critical Wounds — guérison, Medical Attention et Surgery](#healing-critical-wounds--guérison-medical-attention-et-surgery)
- [tests.md — OUTCOMES TABLE](tests.md#outcomes-table--lecture-du-sl-final)
- fiche [`equipement`](equipement.md) — Prosthetics (`CRB 098`)
- aire [`etats`](etats.md) — *Prone*, *Stunned*, *Unconscious*

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismesilence-raw-a-sufficient-number-de-cicatrices)

---

## Amputated Parts — effets par partie perdue

### Règle

#### Perdre un membre › Ce que tu perds

| Perdu | Pour toujours |
|---|---|
| Doigt | −1 DR par doigt aux Tests de cette main. À 4 doigts, compte la main. |
| Main | Un Désavantage aux Tests qui demandent deux mains, et pas d'arme à deux mains. Tu peux sangler un bouclier à ce bras. |
| Main principale | Aussi −2 DR aux Tests de Corps à corps de l'autre main. 100 PX en retirent 1. |
| Bras | Comme la main, sans bouclier. |
| Orteil | −1 d'Agilité et −1 de Capacité de Combat, par orteil. |
| Pied | Mouvement divisé par deux, arrondi au supérieur. −10 de Capacité de Combat et d'Agilité, moins les orteils déjà perdus à ce pied. Un Désavantage aux Tests d'Esquive et d'Athlétisme. |
| Deux pieds | Mouvement de 1, et encore −5 de Capacité de Combat et d'Agilité. |
| Jambe | Comme le pied, et plus d'Esquive du tout. |
| Œil | Rien. |
| Deux yeux | Un Désavantage aux Tests où la vue compte. On t'attaque au corps à corps avec un Avantage. |
| Oreille | Rien. |
| Deux oreilles | Un Désavantage aux Tests de Perception à l'ouïe. |
| Nez | +2 DR aux Tests d'Intimidation et −2 DR aux Tests de Charme. Un Désavantage aux Tests d'odorat. |
| Langue | Tu rates tout Test de Langue parlée. |
| Dents | −1 de Sociabilité par paire. Passé la moitié (16 humain, 18 elfe, 20 nain ou halfling), tes repas durent deux fois plus longtemps. |

(CRB 038 l.258-302)

### Preuves

Effets par partie perdue, dans l'ordre de la source (`CRB 038 l.258-302`) :

| Partie | Effet (synthèse) | Réf |
|---|---|---|
| **Arm** | Règles de la main perdue ; pas de bouclier sanglé, faute de bras | `CRB 038 l.260` |
| **Ear** | Aucune pénalité mesurable pour une oreille ; les deux : Disadvantage aux Perception Tests d'ouïe | `CRB 038 l.264` |
| **Eye** | On compense un œil ; les deux : Disadvantage à tous les Tests influencés par la vue, et les adversaires ont Advantage pour vous toucher en mêlée | `CRB 038 l.268` |
| **Fingers** | -1 SL par doigt perdu aux Tests utilisant cette main ; à 4 doigts ou plus perdus, règles de la main tranchée | `CRB 038 l.272` |
| **Foot** | Movement divisé par deux (arrondi au supérieur), permanent ; -10 Weapon Skill et Agility ; Disadvantage aux Dodge et Athletics Tests ; second pied : Movement 1, -5 Weapon Skill et Agility de plus ; la pénalité de Characteristic est réduite du nombre d'orteils déjà perdus sur ce pied | `CRB 038 l.276` |
| **Hand** | Disadvantage aux Tests qui requièrent normalement deux mains ; pas d'armes à deux mains ; bouclier sanglable ; main principale perdue : -2 SL aux Melee Tests de la main secondaire, réduit de 1 SL par 100 XP dépensés ; deux mains : prothèses nécessaires | `CRB 038 l.280` |
| **Leg** | Comme un pied perdu, et la Skill Dodge est inutilisable | `CRB 038 l.284` |
| **Nose** | Compte toujours comme Impressive Scar, à +2 SL / -2 SL ; Disadvantage aux Tests d'odorat | `CRB 038 l.288` |
| **Teeth** | -1 Fellowship permanent par paire de dents ; au-delà de la moitié (Humans : 16 ; Elves : 18 ; Halflings et Dwarfs : 20), alimentation solide difficile — affaire de roleplay | `CRB 038 l.292`, `l.294` |
| **Toes** | -1 Weapon Skill et Agility permanents par orteil | `CRB 038 l.298` |
| **Tongue** | Échec automatique à tous les Language Tests impliquant la parole | `CRB 038 l.302` |

Texte verbatim, entrée par entrée :

> « Use the rules for lost hand, but you cannot strap a shield to the arm since you do not have one. » — `CRB 038 l.260`

> « Losing an ear is painful, but does not lead to any measurable penalty. Should you have the bad luck to lose both your ears, you suffer Disadvantage on all hearing-based Perception Tests. » — `CRB 038 l.264`

> « Losing an eye is horrendous, but you soon learn to compensate. Should you have the misfortune to lose both eyes, you suffer Disadvantage on all Tests influenced by sight and opponents gain Advantage on Tests made to hit you in melee. » — `CRB 038 l.268`

> « Losing a finger results in lessened grip, you suffer a -1 SL penalty to all Tests using the hand in question per finger lost. Once 4 or more fingers are lost on a hand, use the rules for a severed hand. » — `CRB 038 l.272`

> « Losing a foot reduces your Movement by half, rounding up, permanently. Further, you lose 10 points each of Weapon Skill and Agility, and suffer Disadvantage on all Dodge and Athletics Tests. If you lose a second foot, reduce your Movement to 1, and lose another 5 points of Weapon Skill and Agility. Reduce the Characteristic penalty caused by a lost foot by the number of toes previously severed from that appendage, if any. » — `CRB 038 l.276`

> « You suffer Disadvantage on all Tests that typically rely on the use of two hands and you cannot wield two-handed weapons; however, a shield can be strapped to the injured arm. Should the lost hand be your primary hand, remember that there is a -2 SL penalty to Melee Tests made with weapons using your off-hand. For every 100 XP you spend, you can reduce this penalty by 1 SL as you relearn how to do everything with the other hand. If you lose both hands, you will need to use prosthetics in order to manipulate objects. » — `CRB 038 l.280`

> « Treat this as a lost foot, but you cannot use the Dodge Skill at all. » — `CRB 038 l.284`

> « A loss of a nose is an unsettling injury. This always counts as an Impressive Scar, but the bonus and penalty increase to +2 SL and -2 SL respectively. All Tests involving the sense of smell suffer Disadvantage. » — `CRB 038 l.288`

> « Loss of teeth may be unsightly and can make eating difficult. For every two teeth you lose, you also suffer a permanent loss of 1 from your Fellowship Characteristic. » — `CRB 038 l.292`

> « Further, once more than half your teeth (Humans: 16; Elves: 18; Halflings and Dwarfs: 20) are lost, you find consuming solids significantly more difficult than your peers, doubling eating times, and making some foodstuffs nigh-on impossible to eat, which is largely a matter of roleplaying and narrative description of your actions. » — `CRB 038 l.294`

> « Loss of toes has an adverse effect on your balance. For each toe lost, suffer a permanent loss of -1 to your Weapon Skill and Agility Characteristics. » — `CRB 038 l.298`

> « A loss of a tongue leaves you grunting and humming, or relying on sign language, for communication. You automatically fail all Language Tests involving speaking. » — `CRB 038 l.302`

La pénalité de main secondaire (-2 SL) est celle de la table des modificateurs d'attaque (`CRB 036 l.170`, aire `combat`) ; le Talent *Ambidextrous*, qui l'annule (`CRB 021 l.23-25`), est à l'aire `talents`.

### Silence RAW — la main perdue et le Talent qui annule la pénalité de main secondaire

La main principale perdue fait jouer « a -2 SL penalty to Melee Tests made with weapons using your off-hand », réductible par XP (`CRB 038 l.280`) ; le livre ne dit pas comment cette réduction s'articule avec le Talent *Ambidextrous*, qui supprime déjà la pénalité de main secondaire (`CRB 021 l.25`), ni si la réduction par XP est une dépense dédiée au sens du chapitre **Spending XP**. Silence RAW.

**Sources RAW** :
- `CRB 038 l.258-260` — **Arm**
- `CRB 038 l.262-264` — **Ear**
- `CRB 038 l.266-268` — **Eye**
- `CRB 038 l.270-272` — **Fingers**
- `CRB 038 l.274-276` — **Foot**
- `CRB 038 l.278-280` — **Hand**
- `CRB 038 l.282-284` — **Leg**
- `CRB 038 l.286-288` — **Nose**
- `CRB 038 l.290-294` — **Teeth**
- `CRB 038 l.296-298` — **Toes**
- `CRB 038 l.300-302` — **Tongue**
- `CRB 036 l.170` — modificateur d'attaque « weapon is in the off-hand (-2 SL) » — aire `combat`
- `CRB 021 l.23-25` — Talent *Ambidextrous* — aire `talents`

**Voir aussi** :

- [Amputated Parts — le marquage Amputation (Difficulty) et IMPRESSIVE SCARS](#amputated-parts--le-marquage-amputation-difficulty-et-impressive-scars)
- [HEAD CRITICAL WOUNDS — table d100 de la tête](#head-critical-wounds--table-d100-de-la-tête), [ARM CRITICAL WOUNDS — table d100 du bras](#arm-critical-wounds--table-d100-du-bras), [BODY CRITICAL WOUNDS — table d100 du corps](#body-critical-wounds--table-d100-du-corps), [LEG CRITICAL WOUNDS — table d100 de la jambe](#leg-critical-wounds--table-d100-de-la-jambe)
- [CHARACTERISTIC LOSS et HEALING TIMES AND DOWNTIME — encadrés](#characteristic-loss-et-healing-times-and-downtime--encadrés)
- [avancement.md](avancement.md) — dépense d'XP
- fiches [`combat`](combat.md), [`equipement`](equipement.md) ; aire `talents` (fiche à extraire) — main secondaire, Prosthetics

**Implémente :** [État calculé](../implemente.generated.md#5etraumatismesilence-raw-la-main-perdue-et-le-talent-qui-annule-la-penalite-de-main-secondaire)
