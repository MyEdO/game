# Atlas RAW — Équipement, objets & encombrement

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Rédigé pour #6165 ; chaque citation est recopiée de `Source/`. Le champ **Implémente** est un lien manuscrit vers
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

Cette fiche couvre les chapitres **ENCUMBRANCE** (`CRB 085 l.1-51`, folio 299), **CRAFTSMANSHIP** (`CRB 084 l.1-51`, folios 298-299) et les règles d'**ARMOUR** (`CRB 087 l.11-56`, l.83-95, folio 306-307) du CRB. Elle couvre aussi les tables de prix des possessions (`CRB 088` à `CRB 099`) et les règles d'objet que le catalogue porte (#6981).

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
- [CRAFTSMANSHIP — Item Qualities et Item Flaws](#craftsmanship--item-qualities-et-item-flaws)
- [ARMOUR — pénalités de port](#armour--pénalités-de-port)
- [Armour Qualities et Armour Flaws](#armour-qualities-et-armour-flaws)
- [QUICK ARMOUR — trois bandes cumulées](#quick-armour--trois-bandes-cumulées)
- [Armour and Size — Encumbrance et prix par cran de Taille](#armour-and-size--encumbrance-et-prix-par-cran-de-taille)
- [TRAPPINGS — tables de prix des possessions](#trappings--tables-de-prix-des-possessions)
- [Food, Drink, and Lodging — manger et dormir](#food-drink-and-lodging--manger-et-dormir)
- [POISONS — prix](#poisons--prix)
- [HERBS AND REMEDIES — remèdes en vente](#herbs-and-remedies--remèdes-en-vente)
- [MAGICAL ITEMS — bâton enchanté et robes de sorcier](#magical-items--bâton-enchanté-et-robes-de-sorcier)
- [Reading Lens et prothèses — règles d'objet](#reading-lens-et-prothèses--règles-dobjet)

---

## ENCUMBRANCE — Encumbrance Points et capacité

### Règle

#### Ce que tu portes › Compter

**Chaque objet a un Encombrement (Enc)**, écrit sur sa fiche : (CRB 085 l.5)

| Enc | Exemples |
|---|---|
| 0 | Couteau, pièces, bijoux |
| 1 | Épée, mandoline, besace |
| 2 | Épée bâtarde, tente, sac à dos |
| 3 | Hallebarde, tonnelet, grand sac |

(CRB 085 l.9-14)

- **Ce que tu portes sur toi** compte 1 de moins : armure et vêtements. (CRB 085 l.30)
- **Un sac** : compte son Enc, pas celui des objets rangés dedans. Sa fiche dit combien il contient. (CRB 088 l.5)
- **Un sac à dos** compte comme porté, sur ton dos. (CRB 088 l.25)
- **200 pièces** font 1 Enc. (CRB 085 l.18)
- **Un objet de 4 ou plus** : un seul à la fois, à deux mains le plus souvent. (CRB 085 l.22)

### Preuves

Tout objet pèse un nombre d'**Encumbrance Points** (abrégé « Enc »), en général de 0 à 3 : 0 pour un objet insignifiant, 3 pour un objet difficile à soulever. La capacité portée **sans pénalité** vaut **Strength Bonus + Toughness Bonus** ; un Human moyen commence donc vers 6 Encumbrance Points (`CRB 085 l.5`).

> « Even the doughtiest Dwarf cannot carry a limitless number of Trappings. To help you track how much you are carrying, all items are marked as weighing a number of Encumbrance Points (sometimes abbreviated to 'Enc'), typically from 0–3, where 0 shows a trifling item that is easily carried, and 3 represents something that is a struggle to heft. The number of Encumbrance Points you can carry without penalty is determined by your Strength Bonus + Toughness Bonus. Thus, average Humans begin play able to carry around 6 Encumbrance Points. » — `CRB 085 l.5`

Table **ENCUMBRANCE EXAMPLES** (`CRB 085 l.7-14`), exemples sans valeur de catalogue :

| Enc | Example Trappings | Réf |
|:---:|---|---|
| 0 | Knives, coins, jewellery | `CRB 085 l.11` |
| 1 | Sword, mandolin, sling bag | `CRB 085 l.12` |
| 2 | Bastard sword, tent, backpack | `CRB 085 l.13` |
| 3 | Halberd, cask, large sack | `CRB 085 l.14` |

**Talents qui changent la capacité**

| Talent | Phrase du livre | Réf |
|---|---|---|
| *Strong Back* | « You gain a bonus of +1 SL to any Opposed Strength Test, and the amount of Encumbrance you can carry increases by one. If you wish, you may purchase this Talent a second time, increasing the bonus to +3 SL and the number of additional Encumbrance points to three. » | `CRB 021 l.644` |
| *Sturdy* | « When calculating the number of Encumbrance Points you can carry, count your Strength Bonus twice. » | `CRB 021 l.660` |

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

### Règle

#### Ce que tu portes › Une bête ou un véhicule

**Sa fiche dit ce qu'il porte.** Un passager de taille humaine compte environ 10 Enc. (CRB 085 l.26)

### Preuves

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

### Règle

#### Ce que tu portes › Trop chargé

**Ta limite.** Bonus de Force + Bonus d'Endurance. (CRB 085 l.5)

| Ta charge | Mouvement | Agilité | À la fin d'une journée de voyage |
|---|---|---|---|
| Jusqu'à ta limite | normal | normale | rien |
| Jusqu'au double | −1, au moins 3 | −10 | 1 État Exténué |
| Jusqu'au triple | −2, au moins 2 | −20, au moins 10 | 2 États Exténué |
| Au-delà | tu ne bouges plus | – | – |

(CRB 085 l.38-43, CRB 085 l.51)

- **Cela s'ajoute** aux pénalités de ton armure. (CRB 085 l.34)
- **Au-delà de ta limite** : Désavantage aux Tests de Résistance contre l'État Exténué. (CRB 085 l.34)
- **Pour perdre ces États** : un long repos. (CRB 085 l.51)
- **Pour retrouver Mouvement et Agilité** : pose de l'équipement. (CRB 085 l.47)

### Preuves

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
- [CRAFTSMANSHIP — Item Qualities et Item Flaws](#craftsmanship--item-qualities-et-item-flaws)
- [ARMOUR — pénalités de port](#armour--pénalités-de-port)
- [Armour Qualities et Armour Flaws](#armour-qualities-et-armour-flaws)
- [QUICK ARMOUR — trois bandes cumulées](#quick-armour--trois-bandes-cumulées)
- [Armour and Size — Encumbrance et prix par cran de Taille](#armour-and-size--encumbrance-et-prix-par-cran-de-taille)
- aire [`tests`](tests.md) — Advantage et Disadvantage

**Implémente :** [État calculé](../implemente.generated.md#5eequipementoverburdened-paliers-de-penalite)

---

## Encumbrance and Attributes — retrait des pénalités

Les pénalités de *Movement* et d'*Agility* dues à l'Encumbrance s'appliquent **immédiatement** et ne se retirent **qu'en se débarrassant d'équipement** (`CRB 085 l.47`).

> « *Movement* and *Agility* penalties for Encumbrance are applied immediately and can only be removed by dropping equipment. » — `CRB 085 l.47`

**Implémente :** [État calculé](../implemente.generated.md#5eequipementencumbrance-and-attributes-retrait-des-penalites)

---

## Encumbrance and Travel Fatigue — Fatigued de voyage et long repos

### Règle

#### La route › Voyager trop chargé

**Au-delà de ta limite**, Bonus de Force + Bonus d'Endurance, tu finis chaque journée Exténué : 1 État, ou 2 au-delà du double. Seul un long repos les enlève. Le détail est à *Trop chargé*. (CRB 085 l.5, CRB 085 l.41-42, CRB 085 l.51)

### Preuves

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

---

## CRAFTSMANSHIP — Item Qualities et Item Flaws

### Règle

#### La qualité d'un objet › Prix et Disponibilité

| Chaque | Prix | Disponibilité |
|---|---|---|
| Atout | × 2 | un cran plus rare |
| Défaut | ÷ 2 | un cran plus commun |

(CRB 084 l.9, CRB 084 l.31)

**Un objet Exotique le reste**, même avec des Défauts. (CRB 084 l.33)

- **De Qualité** : plus d'Atouts que de Défauts. (CRB 084 l.9)
- **Défectueux** : plus de Défauts que d'Atouts. (CRB 084 l.31)

**Un vendeur peut taire un Défaut.** Un Test d'une Compétence qui s'y prête le révèle : Évaluation, Corps à corps pour une arme, Métier pour un outil. (CRB 084 l.31)

#### La qualité d'un objet › Les Atouts

- **Léger** : 1 Encombrement de moins. (CRB 084 l.23)
- **Pratique** : +1 DR à un Test raté avec lui. Pour une armure, les malus de port baissent d'un cran, de −3 DR à −2 DR par exemple. (CRB 084 l.27)
- **Raffiné** : beau, donc signe de rang. Se prend plusieurs fois. (CRB 084 l.19)
- **Solide** : encaisse autant de points de Dégâts que son Indice avant de s'abîmer. Contre une casse nette, lance 1d10 : il tient sur 9 ou plus. Se prend plusieurs fois, et le jet s'améliore de 1 à chaque prise : 7 ou plus pour Solide 3. (CRB 084 l.13, CRB 084 l.15)

#### La qualité d'un objet › Les Défauts

- **Bâclé** : casse sur un Test raté avec un double. Une armure casse sur un Coup Critique à l'endroit qu'elle couvre. (CRB 084 l.43)
- **Laid** : attire de mauvais regards. Les Tests de Sociabilité liés peuvent subir −1 DR. (CRB 084 l.47)
- **Peu fiable** : −1 DR à un Test raté avec lui. Pour une armure, les malus de port doublent. (CRB 084 l.51)
- **Volumineux** : 1 Encombrement de plus. Un vêtement ou une armure pèse 1 même porté. Pas pour une babiole. (CRB 084 l.39)

### Preuves

Chaque Item Quality double le prix listé et baisse la Disponibilité d'un cran (`CRB 084 l.9`) ; chaque Item Flaw divise le prix par deux et l'améliore d'un cran, sauf pour un objet Exotic (`CRB 084 l.31-33`).

| Qualité ou Défaut | Effet | Réf |
|---|---|---|
| *Durable* | encaisse +*Durable* Damage points avant toute pénalité ; jet de sauvegarde 9+ sur 1d10 contre la casse instantanée, amélioré de 1 par prise | `CRB 084 l.13` |
| *Fine* | signe de statut, cumulable | `CRB 084 l.19` |
| *Lightweight* | −1 Encumbrance | `CRB 084 l.23` |
| *Practical* | +1 SL à un Test raté avec l'objet ; pénalités de port d'une armure réduites d'un niveau | `CRB 084 l.27` |
| *Bulky* | +1 Encumbrance ; vêtement ou armure Bulky : Enc 1 même porté | `CRB 084 l.39` |
| *Shoddy* | casse sur un Test raté à double ; armure : casse sur tout Critical Hit à la Localisation qu'elle protège | `CRB 084 l.43` |
| *Ugly* | les Tests de Fellowship associés peuvent subir −1 SL | `CRB 084 l.47` |
| *Unreliable* | −1 SL à un Test raté avec l'objet ; pénalités de port d'une armure doublées | `CRB 084 l.51` |

> « Expertly crafted with utility in mind. A failed Test using this item receives +1 SL. If the item is a piece of armour, any penalties for wearing it are reduced by one level (for example from −3 SL to −2 SL). » — `CRB 084 l.27`

> « An awkward design crafted clumsily. Increase Encumbrance by +1 (small trinkets cannot normally have this flaw). *Bulky* clothing and armour are Enc 1 even when worn. » — `CRB 084 l.39`

> « Crafted without any aesthetic awareness whatsoever, *Ugly* items attract negative attention, and related Fellowship Tests might even suffer a –1 SL penalty. » — `CRB 084 l.47`

> « Crafted without attention to functionality, a failed Test using this item receives –1 SL. Further, penalties for wearing *Unreliable* armour are doubled. » — `CRB 084 l.51`

**[au MJ]** *Ugly* : « might even suffer » laisse la pénalité au MJ.

**Implémente :** [État calculé](../implemente.generated.md#5eequipementcraftsmanship-item-qualities-et-item-flaws)

---

## ARMOUR — pénalités de port

### Règle

#### Porter une armure › Les pièces

| Pièce | Où | PA | Enc | Prix |
|---|---|---|---|---|
| **Cuir** | | | | |
| Coiffe de cuir (la calotte du Livre de base) | = | = | = | = |
| Veste de cuir | = | = | = | = |
| Justaucorps de cuir | = | = | = | = |
| Jambières de cuir | = | = | = | = |
| **Mailles** | | | | |
| Chausses de mailles | = | = | = | = |
| Cotte de mailles | = | = | = | = |
| Coiffe de mailles | = | = | = | = |
| Chemise de mailles | = | = | = | = |
| **Plate** | | | | |
| Brassards | = | = | = | = |
| Plastron | = | = | = | = |
| Heaume | = | = | = | = |
| Heaume ouvert | = | = | = | = |
| Jambières d'acier | = | = | = | = |

(CRB 087 l.66-81)

**Les PA** se retranchent des Dégâts reçus à cet endroit. (CRB 087 l.17)

**Portée, une pièce pèse 1 de moins.** (CRB 085 l.30)

- **Des mailles** : −1 DR aux Tests de Discrétion. **De la plate** : −1 DR aussi. (CRB 087 l.85)
- **Heaume** : −2 DR aux Tests de Perception. (CRB 087 l.79)

**Pour une autre Taille que Moyenne** : par cran au-dessus, 1 Encombrement de plus et un prix doublé ; par cran au-dessous, 1 de moins et moitié prix. (CRB 087 l.56)

### Preuves

La colonne **Penalty** dit la pénalité propre à une pièce portée, en plus de celles de l'Encumbrance ; une pénalité peut aussi naître du seul port d'un type d'armure (`CRB 087 l.15`). Au tableau, seul le Helm en porte une, −2 SL en Perception (`CRB 087 l.79`) ; le port de Chainmail ou de Plate donne −1 SL aux Tests de Stealth par type porté (`CRB 087 l.85`) ; le cuir se porte sans pénalité sous toute autre armure (`CRB 087 l.83`).

> « **Penalty:** Any penalty for wearing that specific piece of Armour in addition to those opposed by Encumbrance (page 299). **Note:** Some armour brings a penalty if you wear any of it, such as wearing any chain brings a penalty of –1 SL to Stealth Tests. » — `CRB 087 l.15`

> « Wearing any Chainmail or Plate confers a penalty of –1 SL to Stealth Tests each. » — `CRB 087 l.85`

Lecture consignée à #6986 : le mot *each* compte une fois chaque type porté (Chainmail, Plate), comme l’exemple de la note de `CRB 087 l.15` ; deux pièces de mailles ne donnent que −1 SL.

**Implémente :** [État calculé](../implemente.generated.md#5eequipementarmour-penalites-de-port)

---

## Armour Qualities et Armour Flaws

### Règle

#### Porter une armure › L'une sur l'autre

- **Cuir** : sans malus sous n'importe quelle autre armure. (CRB 087 l.83)
- **Mailles** (*Flexible*) : sous une armure qui n'est pas Flexible. Les PA des deux comptent. (CRB 087 l.26)

#### Porter une armure › Atouts et Défauts

- **Impénétrable** (plate, sauf heaume ouvert) : ignore un Coup Critique causé par un jet impair, comme 11 ou 33. (CRB 087 l.30, CRB 087 l.77, CRB 087 l.78, CRB 087 l.79, CRB 087 l.81)
- **Partielle** (calotte de cuir, coiffe de mailles, heaume ouvert) : ses PA ne comptent pas quand le numéro de l'endroit touché est pair. (CRB 087 l.48, CRB 087 l.67, CRB 087 l.74, CRB 087 l.80)
- **Points faibles** (plate, sauf heaume ouvert) : ses PA ne comptent pas contre le Coup Critique d'une arme *Empaleuse*. (CRB 087 l.52, CRB 087 l.77, CRB 087 l.78, CRB 087 l.79, CRB 087 l.81)

#### Porter une armure › Avec un bouclier

| Bouclier | PA | Enc | Prix |
|---|---|---|---|
| Targe | 1 | 1 | 1 CO |
| Bouclier | 2 | = | = |
| Grand bouclier | 3 | 3 | 3 CO |

(CRB 087 l.62-65)

**En te défendant** par Esquive ou Corps à corps : +1 DR, et ses PA comptent si le coup passe. Ce +1 DR ne s'ajoute pas à celui de *Défensive*. (CRB 087 l.34)

**Avec 2 PA ou plus** : tu peux aussi esquiver un tir, à toute distance. (CRB 087 l.36)

**Un seul bouclier compte à la fois.** (CRB 087 l.36)

**Attaché au bras ou en bandoulière** : ses PA ne couvrent que la tête, le corps et ce bras, mais tu peux tenir une arme d'hast à deux mains, lance ou hallebarde. Avec une targe, l'autre main peut tenir une arme d'Encombrement 0. (CRB 087 l.38)

**Frapper avec** : Arme improvisée, Allonge Personnelle. Il ne te protège plus jusqu'à ton prochain tour. (CRB 087 l.40)

### Preuves

| Qualité ou Défaut | Effet | Réf |
|---|---|---|
| *Flexible* | se porte sous une couche non *Flexible*, avec le bénéfice des deux | `CRB 087 l.26` |
| *Impenetrable* | tout Critical Hit causé par un nombre impair pour toucher est ignoré | `CRB 087 l.30` |
| *Partial* | une frappe dont le numéro de Localisation est **pair** ignore ses AP | `CRB 087 l.48` |
| *Weakpoints* | une arme *Impale* qui inflige un Critical Hit ignore ses AP | `CRB 087 l.52` |

> « The armour does not cover the entire Hit Location. If a strike's Hit Location number is even (see page 164), it ignores the *Partial* armour's AP. » — `CRB 087 l.48`

Lecture de l'orchestrateur, révisable (#7547) : le numéro de Localisation est le dé qui l'a tirée, sur toute touche, celle d'une explosion ou d'un allié touché par erreur comprise ; une Localisation désignée par la règle n'a pas de numéro, et la pièce protège.

La qualité *Shield* (`CRB 087 l.32-40`) relève de #6163.

**Implémente :** [État calculé](../implemente.generated.md#5eequipementarmour-qualities-et-armour-flaws)

---

## QUICK ARMOUR — trois bandes cumulées

### Règle

#### Porter une armure › En version rapide <!-- option: Armure en version rapide -->

Trois armures complètes, qui couvrent tout le corps. (CRB 087 l.89)

| Armure | PA | Enc portée | Prix | Malus |
|---|---|---|---|---|
| Légère | 1 | 0 | 8 CO | – |
| Moyenne | 3 | 4 | 44 CO | −1 DR en Discrétion |
| Lourde | 5 | 10 | 88 CO | −2 DR en Perception et en Discrétion |

(CRB 087 l.91-95)

- **Moyenne** : *Flexible*. (CRB 087 l.94)
- **Lourde** : *Impénétrable*, *Points faibles*. (CRB 087 l.95)

### Preuves

Option du livre : trois bandes d'armure, Light, Medium et Heavy, chacune portée à toutes les Localisations, AP 1, 3 et 5 (`CRB 087 l.89-95`). La phrase de tête dit chaque bande comme la précédente augmentée : Medium ajoute la maille au cuir, Heavy la plate à la maille.

> « For those who want fast, simple rules for armour, use the following. Armour is split into three bands: Light (equivalent to a suit of leather), Medium (with added mail), and Heavy (with added plate). » — `CRB 087 l.89`

Les chiffres de la table le confirment, sommés depuis les pièces du tableau **ARMOUR** (`CRB 087 l.67-81`) avec la réduction de 1 du port (`CRB 085 l.30`) :

| Bande | Pièces | Price | Enc when worn | AP | Penalty |
|---|---|---|---|---|---|
| Light (`l.93`) | Leather Coif, Jack, Leggings | 2 + 3 + 3 = **8 GC** | 0 + 0 + 0 = **0** | **1** | aucune |
| Medium (`l.94`) | Light, Mail Chausses, Coat, Coif | 8 + 10 + 20 + 6 = **44 GC** | 0 + 2 + 2 + 0 = **4** | 1 + 2 = **3** | −1 SL Stealth, la maille (`l.85`) |
| Heavy (`l.95`) | Medium, Bracers, Breastplate, Helm, Plate Leggings | 44 + 12 + 15 + 5 + 12 = **88 GC** | 4 + 1 + 2 + 1 + 2 = **10** | 3 + 2 = **5** | −2 SL Perception, le Helm (`l.79`) ; −2 SL Stealth, maille et plate (`l.85`) |

Lecture consignée à #6986, révisable : au cœur 5e, une bande remplace les types de toutes les bandes plus légères, une seule bande se porte à la fois, et la fonte des possessions va à la bande qui couvre le plus des types portés. Au cœur 4e, chaque armure d'une pièce ne remplace que son type et se superpose aux autres ([fiche 4e](../4e/combat.md#option--armure-règles-rapides-ldb-63-l95-103)). Une bande garde la matière de chaque strate : Medium compte 1 PA de cuir et 2 de maille, Heavy 1 de cuir et 4 de métal, pour les armes et les Vents qui lisent la matière (`CRB 070 l.143`). La colonne *Enc when worn* imprime l'Encombrement porté ; l'Encombrement transporté d'une bande, que le livre n'imprime pas, se déduit de `CRB 085 l.30` : 1, 5 et 11, valeur maison de l'entrée.

**Implémente :** [État calculé](../implemente.generated.md#5eequipementquick-armour-trois-bandes-cumulees)

---

## Armour and Size — Encumbrance et prix par cran de Taille

Une pièce d'armure faite pour une créature plus grande que Size (Average) gagne +1 Encumbrance et double de prix par cran ; plus petite, −1 Encumbrance et prix divisé par deux par cran (`CRB 087 l.56`).

> « Armour gets heavier and more expensive the larger the creature it is made for. For each step above Size (Average), a piece of armour gains +1 Encumbrance and doubles in price. Conversely, for each step below Size (Average), subtract –1 Encumbrance and halve the price. » — `CRB 087 l.56`

**Implémente :** [État calculé](../implemente.generated.md#5eequipementarmour-and-size-encumbrance-et-prix-par-cran-de-taille)

## TRAPPINGS — tables de prix des possessions

### Règle

#### Outils › Au combat

**Un outil est une arme improvisée.** Lourd ou tranchant, comme un pied-de-biche ou une faucille, le MJ peut le compter comme une Arme simple. (CRB 091 l.5)

#### Outils › Ceux qui ont une règle

| Outil | Ce qu'il fait |
|---|---|
| Bésicles | +2 DR pour déchiffrer une écriture minuscule, ou pour chercher un petit détail comme une porte secrète |
| Menottes | État Empêtré, de Force 65. Un seul essai par heure pour s'en libérer, sauf avec les bons outils |
| Nécessaire antipoison | Test de Guérison réussi : tous les États Empoisonné partent. Il faut au moins 2 Rounds |
| Nécessaire de déguisement | Quatre déguisements, pour Divertissement (Interprétation) |
| Outils de crochetage | Sans eux, Désavantage pour crocheter. En avoir sur toi peut paraître louche |

(CRB 091 l.9-21, CRB 027 l.146)

#### Outils › S'éclairer

| Lumière | Elle éclaire à |
|---|---|
| Bougie | 2 mètres |
| Torche ou lanterne | 10 mètres |
| Lampe tempête | 10 mètres, ou 20 si tu la diriges |

(CRB 100 l.48, CRB 100 l.58-64)

- **L'huile** dure 1 heure dans une torche, 4 dans une lanterne, 8 dans une lampe de sûreté. (CRB 100 l.56)
- **La lampe tempête** résiste au vent. Tu peux la diriger ou la cacher d'un coup. (CRB 100 l.60)
- **Une torche** frappe comme une arme improvisée. Sur un Coup critique, elle ajoute 1 État En Flammes. (CRB 100 l.64)
- **La lampe Feinkopf** brille plus fort quand il y a du grisou. Il explose après 1d10 Rounds. (CRB 100 l.50)

#### Outils › Camper et grimper

- **Sac de couchage** : +2 DR aux Tests de Résistance contre le froid quand tu te reposes. (CRB 100 l.46)
- **Tente** : 4 personnes. Une petite en abrite 2, pour la moitié du prix et 1 Enc. Une grande en abrite 8, pour le double et 4 Enc. (CRB 100 l.62)
- **Grappin** : avec une corde, il permet de grimper là où on ne peut pas. (CRB 100 l.52)
- **Bandage** : il enlève 1 État Hémorragique, puis il est usé. (CRB 100 l.44)

### Preuves

Les chapitres de possessions du CRB (086 à 100) donnent chaque objet en une ligne de table : coût, Encumbrance, Disponibilité, et pour les contenants et véhicules la contenance (« Carries »). Sous le cœur 5e, chaque ligne fait foi pour l'objet du catalogue qui en est le pendant ; un objet du LDB sans ligne au CRB n'est pas offert (Clément, 2026-09-18, #1816 ; #6981). Tables lues : **PACKS AND CONTAINERS** (`CRB 088 l.9-23`), **CLOTHING AND ACCESSORIES** (`CRB 089 l.9-33`), **TOOLS AND KITS** (`CRB 091 l.31-73`), **BOOKS AND DOCUMENTS** (`CRB 092 l.9-23`), **TRADE TOOLS AND WORKSHOPS** (`CRB 093 l.9-12`), **ANIMALS AND VEHICLES** (`CRB 094 l.9-29`), **POISONS** (`CRB 096 l.9-20`), **PROSTHETICS** (`CRB 098 l.9-16`), **MAGICAL ITEMS** (`CRB 099 l.13-18`).

Poisons : la table du CRB 096 donne le prix, et renvoie l'effet au chapitre des règles, table **SELECTION OF POISONS** (`CRB 031 l.85-98`) ; chaque poison du catalogue cite ses deux lignes, et son consommable en porte l'effet : un symptôme qu'il octroie sans maladie vit le temps de sa durée (op `grantSymptom` sans `disease`). La racine-vipère et la mystracine posent Stinking Drunk pour la durée de leur ligne (op `intoxicate` à `ivre`, `CRB 031 l.89`, `l.98`) : la rangée tirée de la table **STINKING DRUNK** (`CRB 028 l.216-224`) vit sous cet effet et part avec lui.

Un poison du CRB qui est aussi une herbe de MSRC garde, sous le cœur 5e, les préparations que le CRB n'imprime pas : le juck son cataplasme (`MSRC 04 l.213`), la schlafenkraut sa potion (`MSRC 04 l.260-262`). La ligne du CRB remplace la seule préparation qu'elle décrit (`CRB 031 l.94`, `l.96`) : le juck cru y perd le Test de Force Mentale pour ignorer la démangeaison (`MSRC 04 l.211`), que cette ligne ne reprend pas.

> « The effects of poisons are provided in **Chapter 5: Rules** (see page 155). » — `CRB 096 l.22`

> « Trappings can be packed into backpacks, sacks, and pouches, making them easier to carry. » — `CRB 088 l.5`

Outils et ateliers : un outil de métier (« Trade Tools ») coûte 3 GC, Enc 1, Scarce ; un atelier 80 GC, Rare (`CRB 093 l.11-12`).

> « Trade Tools are needed if you wish to take a Trade Test to make or fix something, and the examples below are a sample of the many options available. Workshops are needed for larger projects, such as creating new trappings. » — `CRB 093 l.5`

Montures et véhicules : le prix des animaux de monte du CRB (`CRB 094 l.15-24`) remplace celui du LDB sous le cœur 5e.

> « Animals are used at all levels of society in the Empire. See **Chapter 12: Bestiary** for sample animal profiles. Like **Packs and Containers** (see page 308), all vehicles have an entry for the number of Encumbrance Points they can carry (Carries). » — `CRB 094 l.5`

**Implémente :** [État calculé](../implemente.generated.md#5eequipementtrappings-tables-de-prix-des-possessions)

## Food, Drink, and Lodging — manger et dormir

### Règle

#### La route › Manger et dormir à l'auberge

| À payer | Prix |
|---|---|
| Repas d'auberge | 1 pistole |
| Lit en chambre commune, la nuit ; gare aux voleurs | 10 sous |
| Chambre privée pour 2, la nuit | 10 pistoles |
| Chambre privée pour 4, la nuit | 20 pistoles |
| Écurie, la nuit | 10 sous |
| Courses pour une journée, 1 Enc | 10 sous |
| Vivres pour 1 jour, 0 Enc | 2 pistoles |

(CRB 090 l.9-22, CRB 090 l.28, CRB 090 l.30)

- **De piètre qualité** : moitié prix, et 10 % de risque d'attraper la Courante galopante avec un repas ou une boisson. (CRB 090 l.5)
- **De grande qualité** : le double. (CRB 090 l.5)

### Preuves

> « Poor quality room and board costs half the listed price, and fine quality costs double the listed price. Consuming poor quality food or drink comes with a 10% risk of exposure to the Galloping Trots (see page 180). » — `CRB 090 l.5`

> « **Room, Common:** Guests sleeping in common rooms should be wary of thieves. » — `CRB 090 l.28`

**Jouée par une valeur maison** (arbitrage du 2026-12-25, #7698) : le livre ne chiffre ni la chance, ni le Test, ni la perte. Chaque nuit réglée où un héros dort en chambre commune tire la table `voleurs-de-la-chambre-commune` (`src/data/tables.json`) sur un dormeur, désigné au dé s'ils sont plusieurs. La règle optionnelle du même nom, active par défaut, la coupe.

- Chance : 10 % par nuit, de deux groupes de clients, chacun criminel une fois sur dix (`TAV 21 l.9-20`), coupe-bourse une fois sur deux (`TAV 22 l.15`).
- Test : la Perception Intermédiaire (+0) du dormeur opposée à l'Escamotage du voleur (`DSLF 027 l.19`), à +20 parce qu'« il est généralement plus facile de passer inaperçu la nuit » (`LRCC 74 l.55`).
- Perte : des pièces à hauteur du Statut (`DSLF 027 l.31`), au plus la bourse.

> « **Room, Inn:** Accommodates 2 guests. Large rooms cost double the price and accommodate 4 guests. » — `CRB 090 l.30`

Table FOOD, DRINK, AND LODGING : `CRB 090 l.7-22`.

---

## POISONS — prix

### Règle

#### Les poisons › Prix d'une dose

| Poison | Prix | Disponibilité |
|---|---|---|
| Racine-vipère | = | = |
| Lotus noir (feuilles) | 6/– | Exotique |
| Lotus noir (sève) | 20 CO | Exotique |
| Dent-de-démon | = | = |
| Bile de nain | = | = |
| Juck | = | = |
| Poison à rats | = | = |
| Schlafenkraut | = | = |
| Crachat d'araignée | = | = |
| Mystracine | = | = |

(CRB 096 l.9-20)

**En avoir n'est pas illégal**, mais on te demandera pourquoi. (CRB 096 l.5)

### Preuves

> « Recreational drugs, although not illegal in most parts of the Empire, are frequently associated with dubious rituals and cults by the Cult of Sigmar. Attitudes are more liberal in large cities where dens can be found offering spit, weirdroot, or Ranald's delight. Even so, getting involved in repeated use of these substances can be ruinous to health and reputation. Poison is not illegal either, but owning poison is bound to raise questions about its intended use. Prices are given for a single dose or application. » — `CRB 096 l.5`

Table POISONS : `CRB 096 l.7-20`.

---

## HERBS AND REMEDIES — remèdes en vente

### Règle

#### Remèdes en vente › Prix d'une dose

| Remède | Prix | Disponibilité |
|---|---|---|
| Tonique digestif | = | = |
| Faxtoryll | = | = |
| Cataplasme de guérison | = | = |
| Belladone | = | = |
| Remède (Malaise, Nausée, Démangeaisons, Infection) | 2/– | Commune |
| Remède (Toux et éternuements, Fièvre, Flux) | 3/– | Commune |
| Remède (Toxine, Bubons, Convulsions, Gangrène) | 4/– | Commune |
| Soude commune | = | = |
| Potion de vitalité | = | = |

(CRB 097 l.9-19)

**Aucun ne pèse** : Encombrement 0. (CRB 097 l.9-19)

#### Remèdes en vente › Ce qu'ils font

- **Tonique digestif** : +2 DR aux Tests pour se remettre d'un mal de ventre, comme le Flux Sanglant ou la Courante Galopante. (CRB 097 l.31)
- **Faxtoryll** : posé sur la plaie, retire tous les États *Hémorragique*, sans Test de Guérison. 1 dose par Blessure Critique. (CRB 097 l.33)
- **Cataplasme de guérison** : une Blessure Critique soignée avec lui ne donne pas d'Infection. (CRB 097 l.35)
- **Remède** : le Symptôme visé disparaît pendant 24 heures. 1 dose par jour. (CRB 097 l.37)
- **Belladone** : Test de Résistance (+0 DR), ou profond sommeil au bout de 2 à 3 heures, pour 1d10 + 4 heures. 1 dose par personne. (CRB 097 l.39)
- **Soude commune** : écrasée sous le nez, retire 1 État *Sonné*. 1 dose par rencontre. (CRB 097 l.41)
- **Potion de vitalité** : retire tous les États *Exténué*. (CRB 097 l.43)

#### Remèdes en vente › Le remède acheté marche-t-il ?

**Un remède tout prêt demande en général un Test de Résistance** : (CRB 039 l.207)

| Symptôme | D'apothicaire | À l'herbe | De charlatan |
|---|---|---|---|
| Malaise, Nausée, Démangeaisons, Infection | +2 DR | +2 DR | −1 DR |
| Toux et éternuements, Fièvre, Flux | +0 DR | −1 DR | −2 DR |
| Toxine, Bubons, Convulsions, Gangrène | −1 DR | −2 DR | −3 DR |

(CRB 039 l.211-215)

- **Réussi** : le Symptôme disparaît pour 1 jour. (CRB 039 l.207)
- **Échec Stupéfiant (−6 DR)** : tu attrapes la Courante Galopante. (CRB 039 l.207)

#### Remèdes en vente › Un vendeur douteux

**Si le vendeur n'est pas sûr**, le MJ peut décider que le remède est faux, ou lancer 1d100 selon sa qualité : (CRB 097 l.23)

| Ce que c'est | Raffiné | Ordinaire | Médiocre |
|---|---|---|---|
| Un poison léger : Test contre la Courante Galopante | 01–05 | 01–15 | 01–25 |
| Un faux : si le malade rate un Test de Calme (+2 DR), il y croit, et le remède marche 2d10 heures | 06–20 | 16–35 | 26–50 |
| Un vrai remède | 21–00 | 36–00 | 51–00 |

(CRB 097 l.25-29)

### Preuves

> « Many remedies on the market will not work as advertised. If a remedy is purchased from a supplier who is not entirely trustworthy, the GM may determine that it is a quack remedy, or even a mild poison. If they wish, they may roll 1d100 on the table below and consult the column according to the quality of product purchased. » — `CRB 097 l.23`

> « **Digestive Tonic:** Provides +2 SL to recovery Tests from stomach ailments such as *Bloody Flux* or *Galloping Trots* (see **Disease and Infection** on page 179). » — `CRB 097 l.31`

> « **Faxtoryll:** When smeared on a wound, poultices made from this herbal coagulant remove all *Bleeding* Conditions without a Heal Test. **Dose:** 1 per Critical Wound. » — `CRB 097 l.33`

> « **Healing Poultice:** This foul-smelling medicinal wrap is made from animal dung and urine combined with any number of common herbs such as sigmafoil, tarrabeth, and valerian. You do not suffer any *Infections* from a Critical Wound treated with a Healing Poultice. » — `CRB 097 l.35`

> « **Remedy (Symptom):** Consuming this remedy results in the symptom being alleviated for 24 hours. **Dose:** 1 per day. » — `CRB 097 l.37`

> « **Nightshade:** Consuming this herb causes the victim to fall into a deep sleep after 2–3 hours, unless a **Challenging (+0 SL) Endurance** Test is passed. A nightshade slumber lasts 1d10 + 4 hours. **Dose:** 1 per person. » — `CRB 097 l.39`

> « **Salwort:** When held under someone's nose, the aroma from a crushed sprig of this herb removes 1 *Stunned* Condition. **Dose:**  1 per encounter. » — `CRB 097 l.41`

> « **Vitality Draught:** Drinking this draught instantly removes all *Fatigued* Conditions. » — `CRB 097 l.43`

> « A plethora of cures for all manner of ailments are available for sale, though their efficacy varies wildly. See **Chapter 11: Consumer Guide** for how to purchase medicines. Off-the-shelf cures are often unreliable and an Endurance Test is usually required to see if the medicine has an effect; the Difficulty depends on the nature of the cure and the Symptom, as shown in the table below. A success staves off the Symptom for 1 day. On an Astounding Failure (-6 SL), contract *Galloping Trots*. » — `CRB 039 l.207`

Tables : HERBS AND REMEDIES `CRB 097 l.7-19`, QUACK REMEDIES `CRB 097 l.25-29`, EFFECT OF PRE-PREPARED CURES `CRB 039 l.209-215`.

---

## MAGICAL ITEMS — bâton enchanté et robes de sorcier

### Règle

#### Bâtons, robes et baguettes › Le bâton

- **Un bâton lié à un Domaine** : −1 au NI de ses sorts, au moins 0. Aucun effet sur un autre Vent. (CRB 099 l.9, CRB 099 l.20)
- **Pour un sort de contact**, il prolonge ton corps. (CRB 099 l.20)
- **Au combat**, c'est un bâton ordinaire, sans rien de *Magique*. (CRB 099 l.20)
- **Prix** : 15 CO, 0 Enc, Exotique. (CRB 099 l.15)

#### Bâtons, robes et baguettes › La robe

| Robe | Focalisation | Prix | Enc | Rareté |
|---|---|---|---|---|
| Fonctionnelle | +1 DR | 3 CO | 1 | Exotique |
| Ordinaire | +2 DR | 9 CO | 2 | Exotique |
| Élaborée | +3 DR | 27 CO | 3 | Exotique |

(CRB 099 l.16-18, CRB 099 l.22)

**Au marché noir**, compte beaucoup plus. En faire commerce fâche les Collèges de Magie. (CRB 099 l.5)

### Preuves

Le bâton enchanté compte comme un Quarterstaff non *Magical* (`CRB 099 l.20`) ; les robes de sorcier donnent +1, +2 ou +3 SL aux Tests de Channelling (`CRB 099 l.22`). L'un et l'autre ne servent que le Domaine du collège qui les a faits (`CRB 099 l.9`), dont les Arcane Spells font partie pour qui le pratique (`CRB 070 l.397`).

> « They are counted as Lore Spells in all ways, meaning they get the Lore Attributes of Lore Spells » — `CRB 070 l.397`

Ces objets se lient au Domaine d’un Collège et ne servent que lui, sans malus pour un autre (`CRB 099 l.9-11`).

> « Robes provide a bonus that can be added to any Channelling Tests. Practical Robes confer a bonus of +1 SL, Standard Robes a bonus of +2 SL, and Elaborate Robes a bonus of +3 SL. » — `CRB 099 l.22`

> « The creation of even the most common magical items is arduous, dangerous, and can be undertaken only by those versed in both craftsmanship and magical enchantment. As such, they are always rare and expensive items. The prices given here are those that might be paid by a buyer on the black market. Purchasing such items will be much more expensive, and treating these items as commodities will earn the ire of the wizards of the Colleges of Magic who make them. » — `CRB 099 l.5`

> « The magic items in this list are those created by the Colleges of Magic. They will be associated with the Lore of Magic taught by that college, and only provide benefits to casting or channelling the Spells and Wind associated with that college. Elven wizards may be gifted with such items too, but will have to choose which Wind the item works with. » — `CRB 099 l.7`

> « Using these items with Winds other than the one they are intended to work with has no effect, and may even be dangerous. » — `CRB 099 l.9`

> « **Enchanted Staff:** Staffs are symbols of power and office to spellcasters, so much so that many of them equip themselves with a mundane staff just to appear serious about their profession. If bearing an Enchanted Staff, reduce the CN of Spells from the associated Lore by 1, to a minimum of 0. An Enchanted Staff acts as an extension of your body for the purposes of touch-range Spells. **Note:** Enchanted Staffs count as non-*Magical* Quarterstaffs. » — `CRB 099 l.20`

Table MAGICAL ITEMS : `CRB 099 l.13-18`.

**Implémente :** [État calculé](../implemente.generated.md#5eequipementmagical-items-baton-enchante-et-robes-de-sorcier)

## Reading Lens et prothèses — règles d'objet

### Règle

#### Perdre un membre › Prothèses

| Prothèse | Prix | Enc | Disponibilité |
|---|---|---|---|
| Cache-œil | = | = | = |
| Crochet | = | = | = |
| Dents en bois | = | = | = |
| Fausse jambe | = | = | = |
| Faux pied | 8/– | 2 | Limitée |
| Nez doré | = | = | = |
| Œil de verre | = | = | = |

(CRB 098 l.11-16, CRB 098 l.22)

Portée, une prothèse a 0 d'Encombrement. (CRB 098 l.5)

- **Crochet** : 100 PX retirent 1 DR du malus aux Tests à deux mains, 200 PX l'effacent. Il compte comme une dague. (CRB 098 l.26)
- **Dents en bois** : plus aucun malus de dents perdues. (CRB 098 l.28)
- **Fausse jambe ou faux pied** : 1 de Mouvement retrouvé. 50 PX rendent le dernier point perdu, 100 PX rendent l'Esquive. (CRB 098 l.22)
- **Nez doré** : plus de malus de Sociabilité pour le nez. (CRB 098 l.24)

### Preuves

Les bésicles (« Reading Lens ») donnent +2 SL aux Tests de déchiffrage et aux Tests de Perception de détails fins (`CRB 091 l.21`).

> « Glass lenses with handles provide a +2 SL bonus to any tests made to decipher tiny or unintelligible writing. Perception Tests to search for fine details such as secret doors or compartments also receive a +2 SL bonus. » — `CRB 091 l.21`

La fausse jambe s'entraîne pour 50 PX (dernier point de *Movement*) puis 100 PX (*Dodge*) (`CRB 098 l.22`) ; le crochet rachète la pénalité à deux mains en SL (`CRB 098 l.26`). Le chapitre des blessures donne là un *Disadvantage*, pas −2 SL (`CRB 038 l.280`) : tant que le crochet est porté, la pénalité de −2 SL tient lieu de *Disadvantage* (lecture maison, #7293).

**Implémente :** [État calculé](../implemente.generated.md#5eequipementreading-lens-et-protheses-regles-d-objet)
