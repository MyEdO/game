# Atlas RAW — Équipement, objets & encombrement

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Rédigé pour #6165 ; chaque citation est recopiée de `Source/`. Le champ **Implémente** est un lien manuscrit vers
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

Cette fiche couvre le chapitre **ENCUMBRANCE** du CRB (`CRB 085 l.1-51`, folio 299). Le reste de l'aire (catalogue des Trappings, armes, armures, prix, disponibilité) reste à extraire dans cette fiche (#1825).

Le jeu n'a pas de MJ (AGENTS.md, règle 7) : chaque endroit où le texte s'en remet au GM ou au bon sens est marqué **[au MJ]** ; aucun arbitrage de ces renvois n'est consigné dans cette fiche.

## Sommaire

- [ENCUMBRANCE — Encumbrance Points et capacité](#encumbrance--encumbrance-points-et-capacité)
- [Small Items — la monnaie](#small-items--la-monnaie)
- [Oversized Items — 4 Enc ou plus](#oversized-items--4-enc-ou-plus)
- [Beasts of Burden — bêtes de trait, véhicules et passagers](#beasts-of-burden--bêtes-de-trait-véhicules-et-passagers)
- [Worn Items — Encumbrance réduite de 1](#worn-items--encumbrance-réduite-de-1)
- [Overburdened — paliers de pénalité](#overburdened--paliers-de-pénalité)
- [Encumbrance and Attributes — retrait des pénalités](#encumbrance-and-attributes--retrait-des-pénalités)
- [Encumbrance and Travel Fatigue — Fatigued de voyage et long repos](#encumbrance-and-travel-fatigue--fatigued-de-voyage-et-long-repos)

---

## ENCUMBRANCE — Encumbrance Points et capacité

Tout objet pèse un nombre d'**Encumbrance Points** (abrégé « Enc »), en général de 0 à 3 : 0 pour un objet insignifiant, 3 pour un objet difficile à soulever. La capacité portée **sans pénalité** vaut **Strength Bonus + Toughness Bonus** ; un Human moyen commence donc vers 6 Encumbrance Points (`CRB 085 l.5`).

> « Even the doughtiest Dwarf cannot carry a limitless number of Trappings. To help you track how much you are carrying, all items are marked as weighing a number of Encumbrance Points (sometimes abbreviated to 'Enc'), typically from 0–3, where 0 shows a trifling item that is easily carried, and 3 represents something that is a struggle to heft. The number of Encumbrance Points you can carry without penalty is determined by your Strength Bonus + Toughness Bonus. Thus, average Humans begin play able to carry around 6 Encumbrance Points. » — `CRB 085 l.5`

Table **ENCUMBRANCE EXAMPLES** (`CRB 085 l.7-14`), exemples sans valeur de catalogue :

| Enc | Example Trappings | Réf |
|:---:|---|---|
| 0 | Knives, coins, jewellery | `CRB 085 l.11` |
| 1 | Sword, mandolin, sling bag | `CRB 085 l.12` |
| 2 | Bastard sword, tent, backpack | `CRB 085 l.13` |
| 3 | Halberd, cask, large sack | `CRB 085 l.14` |

**Implémente :** [État calculé](../implemente.generated.md#5eequipementencumbrance-encumbrance-points-et-capacite)

---

## Small Items — la monnaie

Le nombre de petits objets portables avant d'être Encumbered relève du bon sens ; le seul repère chiffré est la monnaie : **1 Encumbrance Point pour 200 pièces** (`CRB 085 l.18`). Le seuil des autres petits objets n'est pas chiffré **[au MJ]**.

> « Common sense usually dictates the number of smaller items someone can carry before becoming Encumbered. To provide a rough guide, money weighs 1 Encumbrance Point per 200 coins. » — `CRB 085 l.18`

**Implémente :** [État calculé](../implemente.generated.md#5eequipementsmall-items-la-monnaie)

---

## Oversized Items — 4 Enc ou plus

Certains grands objets pèsent **4 Encumbrance Points ou plus** (barils, saddlebags). On ne porte **normalement** qu'**un** objet surdimensionné, qui exige **probablement** les deux mains (`CRB 085 l.22`). Les deux modalisateurs (« normally », « likely ») laissent l'exception ouverte **[au MJ]**.

> « Certain large items weigh 4 or more Encumbrance Points, such as barrels or saddlebags. You may normally only carry one oversized object, and it likely requires both hands. » — `CRB 085 l.22`

**Implémente :** [État calculé](../implemente.generated.md#5eequipementoversized-items-4-enc-ou-plus)

---

## Beasts of Burden — bêtes de trait, véhicules et passagers

Les Encumbrance Points des animaux de trait et des véhicules (mules, chevaux, charrettes, chariots) figurent **dans leurs descriptions** ; un passager de taille humaine compte **environ 10 Encumbrance Points**, modifiables par le GM (`CRB 085 l.26`) **[au MJ]**. Les descriptions visées ne sont pas dans ce chapitre (non lues pour cette fiche).

> « Encumbrance Points for draft animals and vehicles like mules, horses, carts, and wagons are listed in their descriptions. Each human-sized passenger is assumed to weigh around 10 Encumbrance Points, modified by the GM as necessary. » — `CRB 085 l.26`

**Implémente :** [État calculé](../implemente.generated.md#5eequipementbeasts-of-burden-betes-de-trait-vehicules-et-passagers)

---

## Worn Items — Encumbrance réduite de 1

Un objet **porté** (armure, vêtements) voit son Encumbrance **réduite de 1**, ce qui le fait souvent compter pour 0 (`CRB 085 l.30`). Le texte ne dit pas de plancher sous 0 en toutes lettres ; « often counting as Encumbrance 0 » est le seul repère.

> « Worn items like armour and clothing have their Encumbrance reduced by 1, often counting as Encumbrance 0 when worn. » — `CRB 085 l.30`

**Implémente :** [État calculé](../implemente.generated.md#5eequipementworn-items-encumbrance-reduite-de-1)

---

## Overburdened — paliers de pénalité

Dépasser sa capacité (`CRB 085 l.5`) rend **Overburdened** : ralenti et sujet à la fatigue (`CRB 085 l.34`). Trois règles dans le même paragraphe :

- la réduction de *Movement* et la Travel Fatigue dues à l'Encumbrance **se cumulent** avec toute pénalité d'Armour (`CRB 085 l.34`) ; les pénalités d'Armour sont définies hors de ce chapitre (non lues pour cette fiche) ;
- tant qu'on est Overburdened, les **Endurance Tests pour résister au *Fatigued*** subissent **Disadvantage** (`CRB 085 l.34`) — l'Advantage/Disadvantage relève de l'aire [`tests`](tests.md) ;
- les paliers sont ceux de la table **OVERBURDENED EXAMPLES** (`CRB 085 l.36-43`), ci-dessous.

> « Characters who exceed their Encumbrance capacity are slowed and prone to fatigue. *Movement* reduction and Travel Fatigue incurred from Encumbrance stacks with any Armour penalties. Endurance Tests to resist the *Fatigued* Condition incur Disadvantage while Overburdened. » — `CRB 085 l.34`

| Enc | Penalty | Réf |
|---|---|---|
| Up to limit | No penalties | `CRB 085 l.40` |
| Up to double limit | –1 Movement (min. 3), –10 Agility, +1 Travel Fatigue | `CRB 085 l.41` |
| Up to triple limit | –2 Movement (min. 2), –20 Agility (min. 10), +2 Travel Fatigue | `CRB 085 l.42` |
| More than 3× | You are unable to move | `CRB 085 l.43` |

Silence RAW : le chapitre ne définit pas « Travel Fatigue » hors de son titre de section (`CRB 085 l.49`) et de la phrase qui suit (`CRB 085 l.51`, topic [Encumbrance and Travel Fatigue](#encumbrance-and-travel-fatigue--fatigued-de-voyage-et-long-repos)) ; il ne dit pas en toutes lettres que « +1 Travel Fatigue » vaut un *Fatigued* par jour de voyage (motifs cherchés dans `085 - Encumbrance.md` : `Travel Fatigue`, `Fatigue`, `day`). Seule la rangée « Up to triple limit » porte un plancher d'Agility (« min. 10 ») ; « Up to double limit » n'en a pas (`CRB 085 l.41-42`).

**Voir aussi** :

- [Encumbrance and Attributes — retrait des pénalités](#encumbrance-and-attributes--retrait-des-pénalités)
- [Encumbrance and Travel Fatigue — Fatigued de voyage et long repos](#encumbrance-and-travel-fatigue--fatigued-de-voyage-et-long-repos)
- aire [`tests`](tests.md) — Advantage et Disadvantage

**Implémente :** [État calculé](../implemente.generated.md#5eequipementoverburdened-paliers-de-penalite)

---

## Encumbrance and Attributes — retrait des pénalités

Les pénalités de *Movement* et d'*Agility* dues à l'Encumbrance s'appliquent **immédiatement** et ne se retirent **qu'en se débarrassant d'équipement** (`CRB 085 l.47`).

> « *Movement* and *Agility* penalties for Encumbrance are applied immediately and can only be removed by dropping equipment. » — `CRB 085 l.47`

**Implémente :** [État calculé](../implemente.generated.md#5eequipementencumbrance-and-attributes-retrait-des-penalites)

---

## Encumbrance and Travel Fatigue — Fatigued de voyage et long repos

Les *Fatigued* d'Encumbrance s'accumulent **à la fin d'une journée de voyage** et ne se retirent **que par un long repos** (`CRB 085 l.51`). La Condition *Fatigued* (−1 SL à tous les Tests) relève de l'aire [`etats`](etats.md#fatigued--fatigué---1-sl-et-repos).

> « *Fatigued* Conditions are accrued at the end of a day's travel and can only be removed with a long rest. » — `CRB 085 l.51`

Silence RAW : « long rest » n'est défini ni chiffré nulle part dans le CRB ; la seule occurrence du motif `long rest` dans tout le dossier du CRB est `CRB 085 l.51`.

### Écart RAW — Fatigued d'Encumbrance : long repos contre fin de la circonstance

Le chapitre des Conditions fait cesser les *Fatigued* « caused by being Overburdened » dès que la circonstance prend fin (`CRB 042 l.97`) ; ce chapitre exige un long repos (`CRB 085 l.51`). L'écart est nommé côté États ([Écart RAW — Fatigued d'Encumbrance](etats.md#écart-raw--fatigued-dencumbrance--fin-de-la-circonstance-contre-long-repos)). Arbitrage tranché au ticket #6165 (préséance du spécifique et de la description) : la règle propre au chapitre Encumbrance, `CRB 085 l.51`, l'emporte.

> « *Fatigued* Conditions caused by being Overburdened (page 299), disease, exposure, or other ongoing effect are removed once that circumstance or effect ends. » — `CRB 042 l.97`

**Voir aussi** :

- [Overburdened — paliers de pénalité](#overburdened--paliers-de-pénalité)
- aire [`etats`](etats.md) — *Fatigued*, `CRB 042 l.91-97`

**Implémente :** [État calculé](../implemente.generated.md#5eequipementecart-raw-fatigued-d-encumbrance-long-repos-contre-fin-de-la-circonstance)
