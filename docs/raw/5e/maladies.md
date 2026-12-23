# Atlas RAW — Maladies, Infections & Effets des poisons

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Rédigé pour #7336 ; chaque citation est recopiée de `Source/`.

Cette fiche couvre le chapitre **Poisons** du CRB (`CRB 040 l.3-23`) : identification et antidote, Test d'Endurance, dosage selon la Taille et Traits immunisés, et la durée de la Blessure Purulente que soigne le gesundheit (`CRB 039 l.67`). Le reste du chapitre **Disease and Infection** (`CRB 039`) est à extraire, porté par #1825.

Le jeu n'a pas de MJ (AGENTS.md, règle 7) : chaque endroit où le texte s'en remet au GM est marqué **[au MJ]** et reçoit un arbitrage.

## Sommaire

- [Identification et antidote](#identification-et-antidote)
- [Blessure Purulente et cataplasme de gesundheit](#blessure-purulente-et-cataplasme-de-gesundheit)
- [Le Test d'Endurance](#le-test-dendurance)
- [Dosage selon la Taille](#dosage-selon-la-taille)
- [Traits immunisés au poison](#traits-immunisés-au-poison)

---

## Identification et antidote

### Règle

#### Soigner un empoisonné › Trouver l'antidote

1. **Reconnais le poison et l'antidote qu'il faut** : Test de Guérison Complexe (−1 DR), ou de Métier (Empoisonneur) Accessible (+2 DR). (CRB 040 l.5)
2. **Donne l'antidote.** C'est peut-être une herbe, un produit d'alchimiste, ou plus étrange encore. (CRB 040 l.5)

### Preuves

> « Poisons can inflict some of the same symptoms as a disease, but the effects usually don't last quite as long, and treating them requires identifying the poison and administering an appropriate antidote. A **Difficult (-1 SL) Heal** Test, or an **Average (+2 SL) Trade (Poisoner)** Test correctly identifies the poison and the antidote required, which could be anything from a herbal preparation to an alchemical concoction to something far more esoteric. » — `CRB 040 l.5`

Soigner un poison, c'est l'identifier puis administrer son antidote. L'identification est un Test de Heal Difficult (-1 SL) ou de Trade (Poisoner) Average (+2 SL). La nature de l'antidote est laissée ouverte **[au MJ]**.

**Arbitrage révisable.** L'antidote est le solvant à bézoard (`ZI 13 l.548`), le seul que les livres décrivent : une dose du poison versée dedans en fait l'antidote de ce poison. Le Test d'identification se joue quand un soigneur l'administre, à autrui ou à lui-même, sur la voie retenue parmi les deux, chacune à sa Difficulté ; son échec gâche l'antidote.

**Portée.** L'antidote lève tout ce que ce poison a posé : les États, au premier rang desquels *Poisoned* (`CRB 040 l.7`), les Symptômes et les modificateurs. Le *Fatigued* dû au poison reste : il « requires a night's sleep » (`CRB 042 l.95`). Les États d'un autre poison ou d'une autre cause restent.

**Plusieurs préparations.** Une plante peut être un poison sous une préparation et un remède sous une autre (la racine des tombes, `MSRC 04 l.223-225`). Arbitrage révisable : l'antidote ne lève que ce que ses préparations toxiques ont posé.

**Poison qui n'a pas encore agi [lacune].** Ni `CRB 040` ni `ZI 13` n'en parlent. Arbitrage révisable : l'antidote n'annule pas un poison différé qui n'a pas agi.

**Implémente :** [État calculé](../implemente.generated.md#5emaladiesidentification-et-antidote)

## Blessure Purulente et cataplasme de gesundheit

> « How long the Symptoms of the disease last if untreated. At the end of the duration, the disease will come to an end. » — `CRB 039 l.15`

Celle de la Blessure Purulente est *Until cured* (`CRB 039 l.67`).

**Le cataplasme [maison].** L'herbe retranche des jours à la Blessure Purulente (`MSRC 04 l.186`) ; celle du CRB n'en compte pas et dure jusqu'à son traitement. Lecture maison révisable : le même Test Accessible, une fois par jour, la guérit à 2 DR ou plus, au rythme moyen d'une durée de 1d10 jours réduite d'un jour par DR.

**Implémente :** [État calculé](../implemente.generated.md#5emaladiesblessure-purulente-et-cataplasme-de-gesundheit)

## Le Test d'Endurance

### Règle

#### Être empoisonné › Résister

**Presque tout poison se résiste par un Test de Résistance.** Le plus souvent il donne des États *Empoisonné*. Il peut aussi endormir, faire délirer, ou donner les Symptômes d'une maladie. (CRB 040 l.7)

### Preuves

> « Poisoning is almost always handled by having the affected Character make an Endurance Test to avoid or mitigate the effects of the poison. The effects of poisons vary. Most commonly they impose *Poisoned* Conditions on the affected Character, but they may cause sleepiness, delirium, disease Symptoms, or a combination of such factors. » — `CRB 040 l.7`

L'État *Poisoned* : fiche [`etats`](etats.md#poisoned--empoisonné---1-sl-wound-perdue-et-endurance).

## Dosage selon la Taille

### Règle

#### Doser un poison › Combien de doses

- **Une dose force un Test** chez une cible Petite ou Moyenne. (CRB 040 l.11)
- **Chaque dose de plus** rend ce Test plus difficile d'un cran. (CRB 040 l.11)

| Taille de la cible | Ce qu'il faut |
|---|---|
| Petite | 1 dose compte comme 4 |
| Moyenne | Comme prévu |
| Grande | 2 doses comptent comme 1 |
| Énorme | 5 doses comptent comme 1 |
| Monstrueuse | 20 doses comptent comme 1 |

(CRB 040 l.15-21)

### Preuves

> « Most poisons are prepared with the intention of harming a human-sized target. A dose of poison is defined as the amount needed to force a single Endurance Test on characters of *Small* or *Average* Size. For every additional dose applied, the Difficulty of the Endurance Test required to resist the poison worsens by 1 step. When used against creatures of different Sizes, more or less poison may be required. » — `CRB 040 l.11`

**CREATURE SIZE AND DOSAGE** (`CRB 040 l.15-21`) :

| Size | Dosage Effect | Réf |
|---|---|---|
| Small | A single dose counts as 4 doses. | `CRB 040 l.17` |
| Average | Dosage as normal | `CRB 040 l.18` |
| Large | 2 doses count as a single dose. | `CRB 040 l.19` |
| Enormous | 5 doses count as a single dose. | `CRB 040 l.20` |
| Monstrous | 20 doses count as a single dose. | `CRB 040 l.21` |

Chaque dose au-delà de la première durcit le Test d'un cran. Les crans de Taille sont ceux de `CRB 115 l.206` (« There are five steps of Size, ranging from Small to Monstrous. »).

**Préséance.** `l.11` dit qu'une dose force un Test « on characters of *Small* or *Average* Size », la table `l.17` qu'une dose vaut 4 doses contre un *Small*. La table, règle spécifique, l'emporte (`user-arbitrage-preseance-specifique-et-description`) : un *Small* teste trois crans plus dur.

**Arrondi [lacune].** La table ne dit rien d'une fraction de dose (une dose contre un *Large*, trois doses contre un *Large*). Valeur `maison` (`sizes.json`, champ `maison`) : les doses comptées s'arrondissent à l'inférieur, et moins d'une dose ne force aucun Test, puisqu'une dose est ce qu'il faut pour en forcer un (`l.11`).

**Sous *Very Hard* [lacune].** Chaque dose de plus aggrave la Difficulté d'un cran (`l.11`), et la table des Difficultés s'arrête à *Very Hard –3 SL* (`CRB 024 l.75`). Valeur `maison` (`sizes.json`, champ `maison`) : l'échelle continue à −1 DR par cran, jusqu'à −5 DR.

**Doses sur une lame [lacune].** Le livre ne dit pas combien dure une lame enduite d'une dose de plus. Arbitrage révisable : la dose ajoutée rejoint l'enduit en place, dont la durée ne change pas.

**Implémente :** [État calculé](../implemente.generated.md#5emaladiesdosage-selon-la-taille)

## Traits immunisés au poison

### Règle

#### Être empoisonné › Qui ne craint rien

**D'habitude, les créatures qui ont un de ces Traits** : *Fabriqué*, *Démoniaque*, *Éthéré* ou *Mort-vivant*. (CRB 040 l.23)

### Preuves

> « **Note:** Creatures with the following Creature Traits are usually immune to poison: *Construct*, *Daemonic*, *Ethereal*, and *Undead*. » — `CRB 040 l.23`

« Usually » est laissé **[au MJ]**. Arbitrage révisable : sous le cœur 5e, ces quatre Traits sont toujours immunisés au poison, sauf contre un poison qui vise expressément l'un d'eux (la racine des tombes vise les Morts-vivants, `MSRC 04 l.225`). Les Traits : `CRB 115 l.70` (*Construct*), `l.86-88` (*Daemonic*), `l.100` (*Ethereal*), `l.358` (*Undead*). L'immunité suit celle du Trait Immunity (Type) :

> « The creature is completely immune to a certain type of harm, such as poison, magic, or electricity. All harm of that type, including from a Critical Wound, is ignored. » — `CRB 115 l.142`

**Implémente :** [État calculé](../implemente.generated.md#5emaladiestraits-immunises-au-poison)
