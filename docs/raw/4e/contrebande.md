# Atlas RAW — Contrebande (Salzenmund, City of Salt and Silver)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Le système vient de *Salzenmund: City of Salt & Silver* (Salzenmund), livre VO : ses citations restent en anglais.
> Difficultés VO et VF se rapprochent par leur modificateur (LDB 12 l.141-150) : Average (+20) Accessible,
> Challenging (+0) Intermédiaire, Difficult (-10) Complexe, Hard (-20) Difficile, Very Hard (-30) Très difficile.
> Table : [Difficulté](tests.md#difficulté--table-complète). *Bribery* est la [Subornation](competences.md#subornation-soc--base),
> *Dealmaker* le Talent [Négociateur](talents.md#négociateur).
>
> « Lecture du jeu » : valeurs maison, révisables (#7473).
>
> ⚠️ Agent-généré. Chaque champ **Implémente** référence
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Contrebande : le crime, la taxe et le garde (Smuggling, Risky Business)](#contrebande--le-crime-la-taxe-et-le-garde-smuggling-risky-business)
- [Natures de marchandise et Subornation (Type of Cargo)](#natures-de-marchandise-et-subornation-type-of-cargo)
- [Pris avec la cargaison : plaider, amende et saisie](#pris-avec-la-cargaison--plaider-amende-et-saisie)
- [Trouver une cargaison (Obtaining a Cargo, Anything to Sell?)](#trouver-une-cargaison-obtaining-a-cargo-anything-to-sell)
- [Marchandise illicite et prix d'achat (Illicit Cargo, Smuggled Goods Generator)](#marchandise-illicite-et-prix-dachat-illicit-cargo-smuggled-goods-generator)
- [Vendre la cargaison (Making a Profit)](#vendre-la-cargaison-making-a-profit)
- [Revenus et événements de contrebande (The Short Way, Smuggling Events Table)](#revenus-et-événements-de-contrebande-the-short-way-smuggling-events-table)
- [Rumeurs de contrebande (Rumours)](#rumeurs-de-contrebande-rumours)
- [Réseaux et routes du Nordland (By Land and Water)](#réseaux-et-routes-du-nordland-by-land-and-water)

---

## Contrebande : le crime, la taxe et le garde (Smuggling, Risky Business)

**Source :** Salzenmund 69 l.3-31, Salzenmund 71 l.9

### Règle

#### Faire de la contrebande › Qui te contrôle

- **Sur la route ou le fleuve** : le patrouilleur, qui regarde ta cargaison. (Salzenmund 69 l.31)
- **À la livraison** : le Guet, qu'une arrivée tardive intrigue. (Salzenmund 69 l.31)
- **Aux portes de la ville** : le commis des taxes, qui lit tes papiers et tes timbres. (Salzenmund 69 l.31)

**Ils connaissent presque tous les tours** : fausses étiquettes, doubles fonds, faux papiers, timbres volés. Certains ont fait ce métier. (Salzenmund 69 l.31)

### Preuves

Le contrebandier est un criminel, sans la protection de la loi (Salzenmund 69 l.11) :

> « To smuggle is to commit a crime, and to be a Smuggler is to be a criminal. They place themselves outside the law, risking its punishments and forsaking its protections » — Salzenmund 69 l.11

Trois mobiles, qui se cumulent : l'appât du gain, la foi ou la cause, la couverture d'une autre activité, souvent l'espionnage (Salzenmund 69 l.13, l.15, l.19, l.23). Le profit vient de la taxe évitée, et grandit quand la marchandise est interdite (Salzenmund 69 l.17) :

> « While a merchant pays a tax on their goods — sometimes coming and going, almost always limiting the profits — the smuggler uses various means to evade these taxes and fees, meaning they can sell their wares for a lower price while making a larger profit. » — Salzenmund 69 l.17

**Qui contrôle, et ce qu'il sait** (Salzenmund 69 l.31) : patrouilleur des routes ou des fleuves, homme du Guet devant une livraison tardive, commis des taxes aux portes de la ville.

> « The enemy of the smuggler is the officer of the law, whether a suspicious road- or riverwarden checking a cargo, a watchman wondering about a late-night delivery at a tavern, or an exciseman scrutinising receipts and tax stamps at the city gates. These men and women, sometimes ex-smugglers themselves, know most of the tricks of the trade: mislabelled barrels and crates, false bottoms, hidden compartments, forged bills of lading, stolen tax stamps, and so on. » — Salzenmund 69 l.31

Le livre ne donne ni la probabilité d'un contrôle, ni le Test qui cache une cargaison, ni le taux d'une taxe (Salzenmund 69 l.17, l.31, l.62).

**Le contrôle, chez les livres voisins.** La présence du Guet au D10 et ses Tests opposés de Perception contre Discrétion (DSLF 084 l.13-33) : [Présence du Guet](justice.md#présence-du-guet--modificateurs-et-table-d10-determining-watch-presence). Le contrôle à quai de MDG évalue les droits de douane à 10 % de la cargaison qui n'est pas cachée (MDG 15 l.247).

**Règles du commerce adaptées** (Salzenmund 71 l.9) : la contrebande suit celles de MSRC 13, voir [Commerce de cargaison](economie.md#commerce-de-cargaison-msrc-compagnon-ch11), et vaut hors du Nordland.

> « The Trade rules (**Death on the Reik Companion**, page 70) provide Merchants and other Characters means to find, buy, and sell goods legally. In this section, we provide guidelines to adapt those rules to smuggling and a Smugglers campaign, as well as what to do if you wish to handle matters more abstractly. While the guidelines are focused on Nordland, GMs can use them in any part of the Empire. » — Salzenmund 71 l.9

**Lecture du jeu.**

- Le contrôle se joue à l'arrivée au lieu qui en a un, une fois par lot et par entrée ; ce qui s'achète sur place n'y est pas contrôlé, et des papiers en dispensent.
- Il suit la table de présence du Guet : la cargaison passe sans fouille à 5 ou moins, soit 50 % et 10 de plus par point de présence pour la fouille (DSLF 084 l.27-33). La fouille est un Test opposé de Discrétion contre la Perception du Guet.
- Le garde reconnaît toujours la contrebande qu'il trouve, sans le Test de Savoir (Loi) de DSLF 084 l.41 : il connaît les tours du métier (Salzenmund 69 l.31).

**Non joué.**

- La taxe de sortie (Salzenmund 69 l.17, l.62) : le livre n'en donne ni le taux ni le contrôle.
- La ronde de nuit devant une livraison à la taverne (Salzenmund 69 l.31) : une situation nommée, sans Test ni valeur.
- Les tours du métier (faux fonds, faux connaissements, timbres volés ; Salzenmund 69 l.31) : cités sans effet chiffré, la Discrétion les couvre.

**Implémente :** [État calculé](../implemente.generated.md#4econtrebandecontrebande-le-crime-la-taxe-et-le-garde-smuggling-risky-business)

---

## Natures de marchandise et Subornation (Type of Cargo)

**Source :** Salzenmund 69 l.33-42

### Règle

#### Faire de la contrebande › Acheter le silence d'un garde

**Test de Subornation**, jamais plus facile qu'Intermédiaire (+0) : (Salzenmund 69 l.33)

| Cargaison | Test |
|---|---|
| Taxée et courante : laine, cuir, bière, papier | Intermédiaire (+0) |
| De luxe : vin fin, soie, parfum | Complexe (−10) |
| Interdite : armes, armures, drogues | Difficile (−20) |
| Trahison ou hérésie : malepierre, livres interdits | Très Difficile (−30) |

(Salzenmund 69 l.37-42)

### Preuves

Dans l'embarras, la Subornation sauve (Salzenmund 69 l.33). La table en donne la Difficulté selon la marchandise :

> « The table below can help guide your judgement for Bribery tests, based on the item smuggled and keeping in mind relevant Skills and Talents. Barring special circumstances, it is never easier than a **Challenging (+0)** difficulty to convince the authorities to just keep quiet and look the other way. » — Salzenmund 69 l.33

**TYPE OF CARGO** (Salzenmund 69 l.37-42), reproduite telle quelle :

| Difficulty | Modifier | Types of Item |
|---|---|---|
| Challenging | 0 | Taxed common items such as wool or cloth, leather goods, beer, paper |
| Difficult | –10 | Luxury items such as fine wines or liquors, high quality cloth or silks, perfumes, fancy feathers |
| Hard | –20 | Banned normal items such as weapons, armour, or intoxicants |
| Very Hard | –30 | Treasonous or heretical items, such as anti-Sigmarite tracts, necromantic ingredients, warpstone, or forbidden tomes |

**Le prix du garde** n'est pas dans ce livre : la Subornation VF (LDB 09 l.541-544) et la table d'intégrité et de prix (DSLF 096 l.5-28) sont au topic [Pot-de-vin](justice.md#pot-de-vin-bribery).

**La gravité du crime** : fraude fiscale *Moderate* (DSLF 091 l.65), transport de biens interdits *Serious* (DSLF 091 l.67) ; le contrebandier n'y a pas de degré *Heinous*. Voir [Crimes par Carrière](justice.md#crimes-par-carrière-crimes-by-career).

**Lecture du jeu.**

- Quatre natures, dans l'ordre de la table : taxée courante, taxée de luxe, interdite, subversive (`src/data/contrebande.json`). La nature d'un lot est la pire entre la sienne et celle que le lieu donne à son bien.
- Le délit est modéré, grave dès l'interdite, odieux dès la subversive : cette dernière se range avec la substance interdite du receleur (DSLF 091 l.25) et la nécromancie (DSLF 091 l.75).
- Le prix du garde se dit dès la Subornation réussie, quand DSLF ne le donne qu'à +1 DR (DSLF 096 l.25-26) : Salzenmund fait de cette Compétence la sortie d'embarras (Salzenmund 69 l.33).

| Difficulty | Modifier | Types of Item | Salzenmund 69 l.37 |
|---|---|---|---|
| Challenging | 0 | Taxed common items such as wool or cloth, leather goods, beer, paper | Salzenmund 69 l.39 |
| Difficult | –10 | Luxury items such as fine wines or liquors, high quality cloth or silks, perfumes, fancy feathers | Salzenmund 69 l.40 |
| Hard | –20 | Banned normal items such as weapons, armour, or intoxicants | Salzenmund 69 l.41 |
| Very Hard | –30 | Treasonous or heretical items, such as anti-Sigmarite tracts, necromantic ingredients, warpstone, or forbidden tomes | Salzenmund 69 l.42 |

**Implémente :** [État calculé](../implemente.generated.md#4econtrebandenatures-de-marchandise-et-subornation-type-of-cargo)

---

## Pris avec la cargaison : plaider, amende et saisie

**Source :** Salzenmund 69 l.44-48

### Règle

#### Faire de la contrebande › Pris avec la cargaison

**Une marchandise courante, une taxe impayée** : Test de Charme ou de Savoir (Loi), avec un modificateur du MJ. (Salzenmund 69 l.46)

- **Réussi** : une amende sur-le-champ, qui paie les papiers qui manquaient. (Salzenmund 69 l.46)
- **Raté** : une amende, et la marchandise est saisie. Sur une Maladresse, on t'arrête aussi. (Salzenmund 69 l.46)
- **Déjà pris une fois** : saisie, sans doute la prison, peut-être la marque au fer ou la corde. (Salzenmund 69 l.46)
- **Des armes pour une révolte, un pamphlet contre Sigmar** : le MJ décide, et c'est grave. (Salzenmund 69 l.48)

### Preuves

**Bien ordinaire et fraude fiscale** (Salzenmund 69 l.46) : un Test de Charme ou de Savoir (Loi), réussi, change la faute en amende qui achète les papiers.

> « In cases of mundane items and tax evasion, a successful **Charm** or **Lore (Law)** Test with appropriate modifiers results in a spot fine to buy the needed paperwork — and sometimes that fine even gets to the proper authorities. A failed roll results in a fine, confiscation of the goods, and arrest if the result is a Fumble. » — Salzenmund 69 l.46

**Récidive** (Salzenmund 69 l.46) :

> « Repeat offenders surely suffer confiscation, probable jailing, and perhaps even branding, assuming the local noble hasn't decided to go straight to hanging. » — Salzenmund 69 l.46

**Contrebande subversive** (Salzenmund 69 l.48) :

> « Finding oneself nabbed with subversive contraband, such as swords for revolting peasants or pamphlets denouncing Sigmar as a Daemon, can result in severe legal consequences. GMs should treat this as a plot device and judge the results according to the needs of their campaigns. » — Salzenmund 69 l.48

| Issue | Amende | Marchandise | Arrestation |
|---|---|---|---|
| Test réussi | oui, elle achète les papiers | gardée | non |
| Test raté | oui | saisie | seulement sur une Maladresse |
| Récidive | — | saisie | probable, marque au fer possible |
| Subversive | — | au MJ | au MJ |

**Peines et suite** : [Pris par le Guet](justice.md#pris-par-le-guet-caught-by-the-watch) (DSLF 085 l.7-11), [Cour et procès](justice.md#cour-et-procès-a-day-in-court-the-basic-trial-process), [Peines](justice.md#peines--degrés-et-listes-degrees-of-punishment-typical-punishments) (DSLF 090 l.5-47).

**Points laissés ouverts** : la Difficulté du Test, dite *appropriate modifiers*, et le montant de l'amende (Salzenmund 69 l.46). La *spot fine* de DSLF est d'une autre sorte : elle prend tout l'argent et les objets de valeur, et n'achète rien (DSLF 085 l.9).

**Lecture du jeu.**

- Le Test se fait à la Difficulté de la nature transportée (Salzenmund 69 l.37-42).
- L'amende vaut 10 % de la valeur de la cargaison, le taux du droit de douane de MDG 15 l.247. Les papiers couvrent leur nature et les moindres. Qui ne paie pas est saisi et condamné.
- La marchandise interdite, non subversive, se plaide comme la taxée, à sa Difficulté : les *swords for revolting peasants* (Salzenmund 69 l.48) tiennent à l'acheteur, que le jeu ne connaît pas.
- Récidiviste ou subversif : aucune amende n'est offerte, la cargaison est saisie même si le Test réussit ; raté, il y a arrestation.
- La marque et la pendaison (Salzenmund 69 l.46) n'ont pas de tirage propre : qui est arrêté passe en procès, où valent les peines de DSLF.

**Non joué.** La sévérité de la guilde des orfèvres du Nordland contre qui passe de l'argent, et les disparus de Laurelorn (Salzenmund 69 l.46) : du décor de province, sans valeur.

> « If caught, the smuggler faces the long arm of the law. » — Salzenmund 69 l.44

**Implémente :** [État calculé](../implemente.generated.md#4econtrebandepris-avec-la-cargaison-plaider-amende-et-saisie)

---

## Trouver une cargaison (Obtaining a Cargo, Anything to Sell?)

**Source :** Salzenmund 71 l.11-43

### Règle

#### Faire de la contrebande › Trouver une cargaison

**Demande autour de toi**, avec des Tests de Ragot, ou reçois l'offre d'un fournisseur. Lance 1d100 : quelqu'un a quelque chose à vendre si tu fais au plus (Taille + Richesse) × 10, ou × 10 + 20 dans un lieu de « Commerce ». (Salzenmund 71 l.13, Salzenmund 71 l.43)

| Lieu | Habitants | Taille |
|---|---|---|
| Village | jusqu'à 200 | 1 |
| Petite ville | jusqu'à 1 500 | 2 |
| Ville | jusqu'à 10 000 | 3 |
| Grande ville | plus de 10 000 | 4 |

(Salzenmund 71 l.25-30)

**Richesse** : Misérable 0, Pauvre 1, Moyen 2, Animé 3, Prospère 4, Florissant 5. (Salzenmund 71 l.34-41)

### Preuves

Trois voies (Salzenmund 71 l.13) :

> « Either something arrives from a known supplier, perhaps another Smuggler; someone looking to sell something contacts the Smuggler with an offer; or the Smuggler goes out looking for goods to sell, quietly asking around or chasing down rumours via **Gossip** Tests. » — Salzenmund 71 l.13

La Difficulté de ce Test de Ragot n'est pas donnée.

**Chance qu'il y ait une cargaison** (Salzenmund 71 l.43) : (Taille + Richesse) × 10, +20 si le lieu a *Trade* parmi ses produits.

> « Add the Size and Wealth ratings together, then multiply that by 10 to find the chance that a particular location has contraband. If the town has 'Trade' listed under the 'Produces' column, add 20% to the chance to reflect the greater likelihood of something being available. » — Salzenmund 71 l.43

*Exemple* (Salzenmund 71 l.43) : Taille 2 et Richesse 3 donnent 50 %, 70 % avec *Trade*.

**Indices** (Salzenmund 71 l.25-41) :

| Settlement Type | Population Size | Rating | Réf |
|---|---|---|---|
| Village | 1–200 | 1 | Salzenmund 71 l.27 |
| Small Town | 201–1,500 | 2 | Salzenmund 71 l.28 |
| Town | 1,501–10,000 | 3 | Salzenmund 71 l.29 |
| City | More than 10,000 | 4 | Salzenmund 71 l.30 |

| Wealth | Rating | Réf |
|---|---|---|
| Squalid | 0 | Salzenmund 71 l.36 |
| Poor | 1 | Salzenmund 71 l.37 |
| Average | 2 | Salzenmund 71 l.38 |
| Bustling | 3 | Salzenmund 71 l.39 |
| Prosperous | 4 | Salzenmund 71 l.40 |
| Wealthy | 5 | Salzenmund 71 l.41 |

Ce sont les indices de MSRC sous d'autres noms, aux mêmes seuils de population (MSRC 13 l.44-60) : [Indices de référence](economie.md#indices-de-référence).

**Écart avec le commerce légal** : la chance de base est la même (MSRC 13 l.26), mais un lieu de Commerce y donne un second jet (MSRC 13 l.28), pas +20.

**Points laissés ouverts** : la quantité offerte. Le livre n'en dit rien ; celle de MSRC 13 l.38 est la règle qu'il adapte (Salzenmund 71 l.9).

**Lecture du jeu.**

- « Chercher sous le manteau » demande un Test de Ragot Intermédiaire (+0) du groupe, une fois par lieu et par jour ; réussi, la chance ci-dessus se tire, puis la marchandise, puis la quantité de MSRC 13 l.38.

**Non joué.** Le fournisseur connu et le vendeur qui vient de lui-même (Salzenmund 71 l.13) : le livre les renvoie à la campagne en cours. Une rumeur d'offre en tient lieu, voir [Rumeurs](#rumeurs-de-contrebande-rumours).

> « To determine if there is anything available to smuggle in the first place, consult the **Gazetteer of Nordland** on page 112 and note the Community Size and Wealth entries. » — Salzenmund 71 l.17

| Settlement Type | Population Size | Rating | Salzenmund 71 l.25 |
|---|---|---|---|
| Village | 1–200 | 1 | Salzenmund 71 l.27 |
| Small Town | 201–1,500 | 2 | Salzenmund 71 l.28 |
| Town | 1,501–10,000 | 3 | Salzenmund 71 l.29 |
| City | More than 10,000 | 4 | Salzenmund 71 l.30 |

| Wealth | Rating | Salzenmund 71 l.34 |
|---|---|---|
| Squalid | 0 | Salzenmund 71 l.36 |
| Poor | 1 | Salzenmund 71 l.37 |
| Average | 2 | Salzenmund 71 l.38 |
| Bustling | 3 | Salzenmund 71 l.39 |
| Prosperous | 4 | Salzenmund 71 l.40 |
| Wealthy | 5 | Salzenmund 71 l.41 |

**Implémente :** [État calculé](../implemente.generated.md#4econtrebandetrouver-une-cargaison-obtaining-a-cargo-anything-to-sell)

---

## Marchandise illicite et prix d'achat (Illicit Cargo, Smuggled Goods Generator)

**Source :** Salzenmund 71 l.45-51, Salzenmund 71 l.71-81

### Règle

#### Faire de la contrebande › Ce qu'on te propose

| 1d100 | Marchandise | Tu paies |
|---|---|---|
| 01–60 | **Taxée, ordinaire.** Étoffe, laine, vivres secs, minerai | 50 % |
| 61–85 | **Taxée, de luxe.** Bonne eau-de-vie, bon vin, beau tissu, soie, œuvres d'art | 60 % |
| 86–95 | **Interdite, ordinaire.** N'importe quel objet interdit | 70 % |
| 96–99 | **Interdite, spéciale.** Poudre, armes, objet unique volé, écrits hérétiques, objet magique | 80 % |
| 00 | **Trahison !** Nécromancie, démons, Chaos, ou ce qui menace un Électeur | 90 % |

(Salzenmund 71 l.73-79)

- **Le prix de base** est celui de la liste. Le MJ fixe celui des marchandises spéciales et de trahison. (Salzenmund 71 l.81)
- **Marchander** : Test opposé de Marchandage Intermédiaire (+0). Réussi, 10 % de moins encore. Raté, le vendeur ne bouge plus. Pas pour la trahison, qui se joue. (Salzenmund 71 l.81)

### Preuves

**Produit local interdit ailleurs** (Salzenmund 71 l.47) :

> « The Gazetteer lists the products an area is known for, such as fish, wool, or timber, and it may be that a local product is itself the illicit cargo. Perhaps a guild in another town has had it banned because their own goods cannot compete. » — Salzenmund 71 l.47

**Cargaison de couverture** (Salzenmund 71 l.49) : les biens ordinaires servent à cacher la vraie cargaison.

> « These are not the kinds of things a Smuggler usually looks for, though often they are handy for hiding the real cargo, and so a Smuggler buys them as a cover. » — Salzenmund 71 l.49

**SMUGGLED GOODS GENERATOR** (Salzenmund 71 l.73-79), reproduite telle quelle :

| d100 Roll | Type Available | Cost Modifier | Notes |
|---|---|---|---|
| 01–60 | Taxed, Ordinary | 50% | Everyday trade items such as cloth, wool, dried foods, metal ores |
| 61–85 | Taxed, Luxury | 60% | Luxury goods such as fine brandy, good wine, quality cloth, silks, and fine artworks |
| 86–95 | Banned, Ordinary | 70% | Any ordinary or luxury item that is banned |
| 96–99 | Banned, Special | 80% | Suppressed dangerous items, such as gunpowder or weapons, stolen unique luxury items, heretical tracts, or magic items |
| 00 | Treason! | 90% | Anything to do with necromancy, daemonology, or Chaos, or anything that might jeopardise the safety or rule of an Elector |

**Prix d'achat** (Salzenmund 71 l.81) : le *Cost Modifier* est la part du prix de liste que paie le contrebandier.

> « The Cost Modifier represents the average price after discount on an item, based on tax rates and legal status. This is what the average Smuggler would expect to pay — the greater the risk, the greater the discount. Items under Banned Special and Treason! should have their price set by the Gamemaster. » — Salzenmund 71 l.81

**Marchandage à l'achat** (Salzenmund 71 l.81) :

> « A Character can try an opposed **Challenging (+0) Haggle** Test to obtain an additional 10% off, except for Treason! items. GMs should make bargaining for these a matter of roleplaying. Failure, however, means the seller stands firm. » — Salzenmund 71 l.81

**Contradictions internes** : (1) *the greater the risk, the greater the discount* (Salzenmund 71 l.81), alors que la part payée monte de 50 % à 90 % avec le risque (Salzenmund 71 l.75-79)  ; le jeu suit la table. (2) Les armes sont *Banned normal items* pour la Subornation (Salzenmund 69 l.41) et *Banned, Special* au générateur (Salzenmund 71 l.78). (3) Les tracts hérétiques sont *Treasonous or heretical* là (Salzenmund 69 l.42) et *Banned, Special* ici (Salzenmund 71 l.78). Le livre ne relie pas les cinq statuts du générateur aux quatre natures de la table de Subornation.

**Lecture du jeu.**

- Chaque statut tire dans une liste de cargaisons du catalogue, et chaque cargaison y porte sa nature (`src/data/contrebande.json`) : les listes et ce rattachement sont maison, le livre ne donnant que des exemples.
- Le prix de liste est le prix de base de la cargaison en gros (MSRC 13 l.71-89), non celui du Guide des consommateurs que nomme Salzenmund 71 l.81.
- *An additional 10% off* se lit 10 % du prix demandé. En Trahison, aucun Marchandage.
- Le prix des biens que le livre laisse au MJ est écrit au catalogue (`src/data/cargoes.json`) : écrits défendus et ingrédients impies, au-dessus des produits de luxe.
- Un lieu peut dire ce qui est taxé ou interdit chez lui ; sa liste remplace celle du générateur pour ce statut (Salzenmund 71 l.47).
- La cargaison de couverture (Salzenmund 71 l.49) donne +20 au Test de Discrétion du contrôle quand chaque porteur d'un lot illicite charge au moins autant d'Enc licites : le livre n'en chiffre pas l'effet. Seuls les lots illicites sont saisis.

**Non joué.**

- Provoquer soi-même une querelle commerciale pour en profiter (Salzenmund 71 l.47) : le livre n'en donne ni Test ni durée ; l'interdit d'un lieu est une donnée de sa carte.

| d100 Roll | Type Available | Cost Modifier | Notes | Salzenmund 71 l.73 |
|---|---|---|---|---|
| 01–60 | Taxed, Ordinary | 50% | Everyday trade items such as cloth, wool, dried foods, metal ores | Salzenmund 71 l.75 |
| 61–85 | Taxed, Luxury | 60% | Luxury goods such as fine brandy, good wine, quality cloth, silks, and fine artworks | Salzenmund 71 l.76 |
| 86–95 | Banned, Ordinary | 70% | Any ordinary or luxury item that is banned | Salzenmund 71 l.77 |
| 96–99 | Banned, Special | 80% | Suppressed dangerous items, such as gunpowder or weapons, stolen unique luxury items, heretical tracts, or magic items | Salzenmund 71 l.78 |
| 00 | Treason! | 90% | Anything to do with necromancy, daemonology, or Chaos, or anything that might jeopardise the safety or rule of an Elector | Salzenmund 71 l.79 |

**Implémente :** [État calculé](../implemente.generated.md#4econtrebandemarchandise-illicite-et-prix-d-achat-illicit-cargo-smuggled-goods-generator)

---

## Vendre la cargaison (Making a Profit)

**Source :** Salzenmund 71 l.53-59, MSRC 13 l.143-146

### Règle

#### Faire de la contrebande › Vendre

**Le plus sûr** : avoir l'acheteur et le prix avant d'acheter. Un Test opposé de Marchandage Intermédiaire (+0) peut l'améliorer. (Salzenmund 71 l.55)

**Sinon, cherche un acheteur** là où tu passes, avec le même jet que pour trouver une cargaison. Annonce ton prix, puis fais un Test opposé de Marchandage Intermédiaire (+0) : (Salzenmund 71 l.57, Salzenmund 71 l.59)

| Test | Il paie, par rapport à ton achat | Avec *Négociateur* |
|---|---|---|
| Réussi | 10 % de plus | 20 % de plus |
| Raté | 20 % de moins | 10 % de moins |

(Salzenmund 71 l.59)

**Avant, tu peux faire du charme.** Test de Charme Intermédiaire (+0) : +1 DR réussi, −1 DR raté. (Salzenmund 71 l.59)

### Preuves

**Acheteur connu d'avance** (Salzenmund 71 l.55) : c'est l'usage du métier.

> « Unlike the travelling Merchant, Smugglers don't often buy a cargo without first knowing who is going to buy it and how much they'll pay. The business is too risky already. A Character operating like this can attempt an opposed **Challenging (+0) Haggle** Test to get a better deal from the buyer » — Salzenmund 71 l.55

**Acheteur à trouver** (Salzenmund 71 l.57) : la même chance que pour la cargaison.

> « To find a buyer, follow the same process as above, adding the Size and Wealth ratings and multiplying by 10 — adding 20 if a Trade town — to obtain the chance of finding a buyer. The Character sets their own sale price. If the Gamemaster thinks it within reason — don't forget the buyer's Evaluate Skill, if present! — then the bargaining begins. » — Salzenmund 71 l.57

**Offre de l'acheteur** (Salzenmund 71 l.59) :

> « If the Character is successful with an **Opposed Challenging (+0) Haggle** Test, the buyer's top offer is 10% over what the Character paid, 20% if the Character has the *Dealmaker* Talent. If the Character loses the Test, the buyer offers 20% less than what was paid, 10% if the Character has *Dealmaker*. A Character may improve their result by 1 SL on a successful **Challenging (+0) Charm** Test but suffers –1 SL on a failure. » — Salzenmund 71 l.59

| Marchandage de vente | Sans Négociateur | Avec Négociateur |
|---|---|---|
| Gagné | prix payé +10 % | prix payé +20 % |
| Perdu | prix payé -20 % | prix payé -10 % |

**Prix de liste** (Salzenmund 71 l.81) :

> « Items that are Taxed Ordinary, Taxed Luxury, and Banned Ordinary sell for their list price in the Consumers' Guide (**WFRP**, page 288). » — Salzenmund 71 l.81

**Écart avec le commerce légal** : MSRC tire l'acheteur sur la Taille seule, +30 si Commerce (MSRC 13 l.146), et part d'une Mise à prix selon la Richesse (MSRC 13 l.150-156) ; ici, Taille et Richesse, +20, et l'offre part du prix payé.

**Revente sur place** : Salzenmund n'en dit rien ; la règle qu'il adapte l'interdit pendant une semaine (MSRC 13 l.143).

« Les Personnages doivent se déplacer pour tenter de trouver un acheteur pour les biens qu'ils ont achetés ou attendre au moins une semaine avant de tenter de les vendre à l'emplacement actuel. » (MSRC 13 l.143)

**Contradiction apparente** : le prix de liste (Salzenmund 71 l.81) et le prix payé +10 % (Salzenmund 71 l.59) ne donnent pas la même vente. Une marchandise payée 50 % de la liste et revendue +10 % part à 55 % de la liste.

**Lecture du jeu.**

- Le prix de liste vaut pour l'acheteur connu d'avance (Salzenmund 71 l.55, l.81), qu'une rumeur de demande désigne ; le prix payé vaut pour l'acheteur de rencontre (Salzenmund 71 l.59).
- Le joueur ne fixe pas son prix (Salzenmund 71 l.57) : l'offre de Salzenmund 71 l.59 le plafonne déjà. L'Évaluation de l'acheteur, qui ne juge que ce prix, ne se joue donc pas.
- Le Test de Charme est au choix du joueur, avant le Marchandage.
- Faute d'acheteur, la moitié du lot se propose une seconde fois (MSRC 13 l.146). Une recherche close sans vente ferme ce lieu au lot pour une semaine.
- Un lot illicite ne se vend pas au port, et ne se brade nulle part ; des papiers dispensent du contrôle, sans rendre le lot vendable au grand jour.

**Implémente :** [État calculé](../implemente.generated.md#4econtrebandevendre-la-cargaison-making-a-profit)

---

## Revenus et événements de contrebande (The Short Way, Smuggling Events Table)

**Source :** Salzenmund 71 l.61-69, Salzenmund 71 l.83-96, LDB 23 l.187-193, LDB 08 l.110-120

### Règle

#### Faire de la contrebande › Entre deux aventures

**Sans jouer chaque cargaison**, fais l'Activité *Revenus*. Un contrebandier tire alors aussi un événement de contrebande, en plus de ses autres événements. (Salzenmund 71 l.63, Salzenmund 71 l.69)

| 1d10 | Événement |
|---|---|
| 1 | **Dénoncé !** Test de Discrétion Difficile (−20), ou tu ne gagnes rien |
| 2 | **Vendeur aux abois.** Moitié de gains en plus. Pourquoi est-il si pressé ? |
| 3 | **Au voleur !** Test de Perception Difficile (−20), ou on te vole tout et tu ne gagnes rien |
| 4 | **Marché saturé.** Moitié de gains en moins |
| 5 | **Trouvaille.** 1d10 CO de plus, cachées dans la marchandise |
| 6 | **Nouveaux associés.** Gains doublés. Test de Charme Complexe (−10), ou un chef de bande en prend 60 % |
| 7 | **Il me le faut !** Test de Marchandage Accessible (+20) : gains doublés, ou triplés avec *Négociateur* |
| 8 | **Entourloupe.** Test d'Évaluation Difficile (−20), ou c'était du faux ou du gâté, et tu ne gagnes rien |
| 9 | **Jour de marché.** Lance tes gains deux fois et garde le meilleur |
| 10 | **Corruption.** Tu ne gagnes rien. Paie 1d10 pistoles, ou plus de *Revenus* avant d'avoir changé de ville |

(Salzenmund 71 l.85-96)

### Preuves

**La voie courte** (Salzenmund 71 l.63) : l'Activité [Revenus](activites.md#revenus) et la règle Gagner de l'argent, telles quelles.

> « If you'd rather just get on with the game, use the *Income* Endeavour (WFRP, page 198) and the Earning rules (WFRP, page 52) to represent an average income. » — Salzenmund 71 l.63

**Quand tirer un événement** (Salzenmund 71 l.69) : en plus des autres événements de la période.

> « During a period of downtime, any Smuggler Character who wishes to make an *Income* Endeavour should also roll on the Smuggling Events Table in addition to any other events that occur during that period. As with the *Income* Endeavour in general, questions raised in Smuggling Events are intended for flavour rather than serious consequences, though the GM may well like to elaborate on any interesting situations in subsequent adventures. » — Salzenmund 71 l.69

**SMUGGLING EVENTS TABLE** (Salzenmund 71 l.85-96), reproduite telle quelle :

| d10 Roll | Event |
|---|---|
| 1 | **Ratted Out!** Someone — a competitor, enemy, or even an upstanding citizen — has snitched on you to the law. The heat is on. Make a **Hard (–20) Stealth** Test. If you fail, you earn nothing from the *Income* Endeavour. |
| 2 | **Desperate Seller.** Someone is willing to let contraband go for a steal, meaning more profit for you. When determining income you may make 50% extra. But what is the item and why is the seller so anxious? |
| 3 | **Help! The Watch!** While stopping to eat or sleep, someone finds your goods and steals them. To whom does a crook turn? Unless you pass a **Hard (–20) Perception** Test you earn nothing from this Endeavour. |
| 4 | **Flooded Market.** You arrive in town only to find someone has beaten you to market. Nobody wants what you’re selling. When determining income you may make 50% less. |
| 5 | **Lucky Find.** You thought it was ordinary contraband but hidden inside you find something someone would pay a lot for. But where did it come from, and what if you’re caught? Earn d10 GC on top of your normal income. |
| 6 | **New Partners.** Your business is successful. Too successful. People have noticed. Earn double the normal amount, but unless you pass a **Difficult (–10) Charm** Test the local crime boss wants a 60% cut as your ‘employer’. |
| 7 | **It Must Be Mine!** The buyer wants what you have and is willing to pay. If you pass an **Average (+20) Haggle** Test you double the amount earned. Triple it if you have the *Dealmaker* Talent. |
| 8 | **Switcheroo.** This isn't what you paid for. You've been sold worthless fakes or spoiled goods. Unless you pass a **Hard (–20) Evaluate** Test you earn nothing from this Endeavour. |
| 9 | **Market Day.** You have several buyers and can take the best offer. Roll Earnings twice and take the highest. |
| 10 | **Corruption.** Not only does the Watch take your bribe, but your goods, too. You earn nothing from this Endeavour. Furthermore, unless you pay d10 shillings in bribes, you will be unable to take the *Income* Endeavour again unless you move to another town or city. |

**Points laissés ouverts** : (1) la part de 60 % du parrain (Salzenmund 71 l.92) ne dit pas si elle se prend sur le gain doublé ou sur l'ordinaire ; (2) les gains de d10 GC (Salzenmund 71 l.91) ne disent pas s'ils tombent quand le Test de Revenus échoue ; (3) l'interdit de Salzenmund 71 l.96 ne dit pas s'il se lève au retour dans la ville quittée.

**Lecture du jeu.**

- La table se tire quand un héros de la Carrière de Contrebandier prend l'Activité Revenus, avant son Test ; les Activités qui ne font que compter comme Revenus ne la tirent pas.
- La part du parrain se prend sur le gain doublé : il reste 80 % du gain ordinaire.
- L'interdit tient au héros et à sa ville, jusqu'à ce qu'il prenne ses Revenus dans une autre.
- Les questions que pose la table (Salzenmund 71 l.88, l.91) restent de l'ambiance (Salzenmund 71 l.69) : aucune suite n'est jouée.

| d10 Roll | Event | Salzenmund 71 l.85 |
|---|---|---|
| 1 | **Ratted Out!** Someone — a competitor, enemy, or even an upstanding citizen — has snitched on you to the law. The heat is on. Make a **Hard (–20) Stealth** Test. If you fail, you earn nothing from the *Income* Endeavour. | Salzenmund 71 l.87 |
| 2 | **Desperate Seller.** Someone is willing to let contraband go for a steal, meaning more profit for you. When determining income you may make 50% extra. But what is the item and why is the seller so anxious? | Salzenmund 71 l.88 |
| 3 | **Help! The Watch!** While stopping to eat or sleep, someone finds your goods and steals them. To whom does a crook turn? Unless you pass a **Hard (–20) Perception** Test you earn nothing from this Endeavour. | Salzenmund 71 l.89 |
| 4 | **Flooded Market.** You arrive in town only to find someone has beaten you to market. Nobody wants what you’re selling. When determining income you may make 50% less. | Salzenmund 71 l.90 |
| 5 | **Lucky Find.** You thought it was ordinary contraband but hidden inside you find something someone would pay a lot for. But where did it come from, and what if you’re caught? Earn d10 GC on top of your normal income. | Salzenmund 71 l.91 |
| 6 | **New Partners.** Your business is successful. Too successful. People have noticed. Earn double the normal amount, but unless you pass a **Difficult (–10) Charm** Test the local crime boss wants a 60% cut as your ‘employer’. | Salzenmund 71 l.92 |
| 7 | **It Must Be Mine!** The buyer wants what you have and is willing to pay. If you pass an **Average (+20) Haggle** Test you double the amount earned. Triple it if you have the *Dealmaker* Talent. | Salzenmund 71 l.93 |
| 8 | **Switcheroo.** This isn't what you paid for. You've been sold worthless fakes or spoiled goods. Unless you pass a **Hard (–20) Evaluate** Test you earn nothing from this Endeavour. | Salzenmund 71 l.94 |
| 9 | **Market Day.** You have several buyers and can take the best offer. Roll Earnings twice and take the highest. | Salzenmund 71 l.95 |
| 10 | **Corruption.** Not only does the Watch take your bribe, but your goods, too. You earn nothing from this Endeavour. Furthermore, unless you pay d10 shillings in bribes, you will be unable to take the *Income* Endeavour again unless you move to another town or city. | Salzenmund 71 l.96 |

**Implémente :** [État calculé](../implemente.generated.md#4econtrebanderevenus-et-evenements-de-contrebande-the-short-way-smuggling-events-table)

---

## Rumeurs de contrebande (Rumours)

**Source :** Salzenmund 71 l.98-113, MSRC 13 l.180

### Règle

#### Faire de la contrebande › Une rumeur

**Dans un marché ou une taverne**, un Test de Ragot Complexe (−10) réussi donne un tirage. Le MJ ne dit pas ce que la rumeur cache. (Salzenmund 71 l.100)

| 1d10 | On raconte | C'est |
|---|---|---|
| 1 | Une taxe de plus sur les garde-manger des tavernes | Vivres importés, bon vin, eau-de-vie |
| 2 | On s'arrache les objets finis à Middenheim | Objets de luxe |
| 3 | Des mineurs font grève dans les Collines d'argent | Ils veulent des armes et offrent de l'argent |
| 4 | Une reine des contrebandiers a le butin d'un naufrage sur les bras | Objets de luxe |
| 5 | On enrage de ne plus pouvoir couper le bois de Laurelorn | Armes |
| 6 | Un mineur a trouvé un filon étrange. Ses cheveux ont blanchi | Objets très anciens |
| 7 | Des marchandises bloquées par les taxes, des acheteurs qui s'impatientent | Objets courants ou de luxe |
| 8 | Un Sorcier de Jade paie pour qu'on lui rapporte quelque chose de Laurelorn | Ingrédients de sort interdits |
| 9 | Les étudiants de Middenheim font la fête plus que d'habitude | Alcools importés, drogues, liqueur de rêves |
| 10 | Encore une taxe sur les œufs de cane de Marienburg | Mets rares |

(Salzenmund 71 l.102-113)

### Preuves

**Le Test** (Salzenmund 71 l.100) :

> « Whenever a Character is in a suitable location, such as a bustling market or a lively tavern, they may make a **Difficult (–10) Gossip** Test. If the Test is successful they may roll once on the table. While each rumour hints at the contraband, you decide what it really is — but don't tell the Characters. Let them guess. The table is geared for Nordland, but with a few appropriate changes can be used anywhere in the Empire. » — Salzenmund 71 l.100

**Table** (Salzenmund 71 l.102-113), reproduite telle quelle :

| d10 | Rumour | Contraband |
|---|---|---|
| 1 | They upped the pantry tax on Salzenmund taverns! How am I supposed to make ends meet? | Imported foods, fine wine and brandy |
| 2 | Big demand for finished goods in Middenheim. The Silversmiths’ Guild can’t keep up with it. | Luxury items |
| 3 | Heard there’s a strike in the Silver Hills. No, not that kind! Miners refusin’ to work! | Wanted: Weapons, armour. Offering: Silver. |
| 4 | Up in Hargendorf the Smuggler Queen got stuck with a load that wreckers took off a van Haagen ship. Sellin’ at a markdown. | Luxury items |
| 5 | Folks along the Demst are ticked off that they can’t take more wood from Laurelorn. Tempers are getting hot. | Weapons |
| 6 | Some miner near Oldenlitz hit a crazy strike. Everyone’s talkin’ about it, but no one knows what it is. They say his hair turned white, though. | Ancient artefacts |
| 7 | Goods are held up in Beeckerhoven ‘cause of export taxes, and the Altdorf buyers are getting antsy. | Ordinary or luxury items |
| 8 | I hear there’s a guy near Salkalten, a Jade Wizard, who’ll pay for something to be brought from Laurelorn. But I don’t need my neck stretched. | Forbidden sorcerous ingredients |
| 9 | Friend in Middenheim says students are partying more than usual. | Imported liquors, weirdroot, Moonflower, Dreamwine |
| 10 | Don’t that beat all? Another tax on Marienburg canal duck eggs! Are they trying to strangle the trade? | Rare foodstuffs |

Le livre n'attache aucun prix à une rumeur juste. MSRC, dont le Test est le même, Ragot Complexe (-10), fait vendre au double du prix de base la marchandise d'une [rumeur commerciale](economie.md#rumeurs-commerciales) (MSRC 13 l.180).

**Lecture du jeu.**

- Le Test se fait à la suite d'une recherche réussie sous le manteau (Salzenmund 71 l.100, *bustling market*).
- Une rumeur demande des biens, en offre, ou les deux (la troisième, Salzenmund 71 l.106). Une demande tient lieu de jet d'acheteur et paie le prix de liste ; une offre tient lieu de jet de présence et de statut. Chacune s'éteint une fois servie.
- Les noms du Nordland sont retirés, et chaque marchandise se rapporte au catalogue : l'argent devient du métal, les artefacts anciens des produits de luxe interdits.

**Non joué.**

- Les drogues de la neuvième rumeur (*weirdroot, Moonflower, Dreamwine*, Salzenmund 71 l.112) : elles ne sont pas des cargaisons, la demande ne porte que sur le vin et l'eau-de-vie.
- Le rabais de la quatrième (*Sellin’ at a markdown*, Salzenmund 71 l.107) : non chiffré ; l'offre part à la part de prix de son statut.

| d10 | Rumour | Contraband | Salzenmund 71 l.102 |
|---|---|---|---|
| 1 | They upped the pantry tax on Salzenmund taverns! How am I supposed to make ends meet? | Imported foods, fine wine and brandy | Salzenmund 71 l.104 |
| 2 | Big demand for finished goods in Middenheim. The Silversmiths’ Guild can’t keep up with it. | Luxury items | Salzenmund 71 l.105 |
| 3 | Heard there’s a strike in the Silver Hills. No, not that kind! Miners refusin’ to work! | Wanted: Weapons, armour. Offering: Silver. | Salzenmund 71 l.106 |
| 4 | Up in Hargendorf the Smuggler Queen got stuck with a load that wreckers took off a van Haagen ship. Sellin’ at a markdown. | Luxury items | Salzenmund 71 l.107 |
| 5 | Folks along the Demst are ticked off that they can’t take more wood from Laurelorn. Tempers are getting hot. | Weapons | Salzenmund 71 l.108 |
| 6 | Some miner near Oldenlitz hit a crazy strike. Everyone’s talkin’ about it, but no one knows what it is. They say his hair turned white, though. | Ancient artefacts | Salzenmund 71 l.109 |
| 7 | Goods are held up in Beeckerhoven ‘cause of export taxes, and the Altdorf buyers are getting antsy. | Ordinary or luxury items | Salzenmund 71 l.110 |
| 8 | I hear there’s a guy near Salkalten, a Jade Wizard, who’ll pay for something to be brought from Laurelorn. But I don’t need my neck stretched. | Forbidden sorcerous ingredients | Salzenmund 71 l.111 |
| 9 | Friend in Middenheim says students are partying more than usual. | Imported liquors, weirdroot, Moonflower, Dreamwine | Salzenmund 71 l.112 |
| 10 | Don’t that beat all? Another tax on Marienburg canal duck eggs! Are they trying to strangle the trade? | Rare foodstuffs | Salzenmund 71 l.113 |

**Implémente :** [État calculé](../implemente.generated.md#4econtrebanderumeurs-de-contrebande-rumours)

---

## Réseaux et routes du Nordland (By Land and Water)

**Source :** Salzenmund 69 l.50-70

### Règle

#### Faire de la contrebande › Au Nordland, qui passe quoi

- **De main en main** : une cargaison change plusieurs fois de contrebandiers avant d'arriver. (Salzenmund 69 l.52)
- **Salzenmund** est le carrefour. Dag Olhauser y mène le trafic, et refuse ce qui touche au Chaos ou à l'impie. (Salzenmund 69 l.58)
- **L'argent du Nordland** est taxé en sortant ; celui des autres provinces, comme le Reikland, en arrivant. (Salzenmund 69 l.62)
- **La côte**, vers Neues Emskrank et Hargendorf, est à la Reine des contrebandiers. (Salzenmund 69 l.64)
- **Middenheim**, au sud, est aux Petits Rois. Les Poissons d'Altdorf cherchent à les contourner. (Salzenmund 69 l.66, Salzenmund 69 l.68, Salzenmund 69 l.70)

### Preuves

Passage de cadre, sans Test ni valeur. Un bien passe d'ordinaire de main en main (Salzenmund 69 l.52) :

> « More commonly, smuggled goods find their way through a series of smugglers, passing from hand to hand across a variety of gangs and networks, each buying from the other and selling to the next, until the goods reach their destination. » — Salzenmund 69 l.52

- Salzenmund est le carrefour du trafic, sous la main de Dag Olhauser, qui refuse la marchandise impie (Salzenmund 69 l.58).
- L'argent du Nordland est taxé à la sortie, celui d'autres provinces, dont le Reikland, à l'arrivée (Salzenmund 69 l.62).
- Trois routes : au nord vers Neues Emskrank et Hargendorf, domaine de la *Smuggler Queen* (Salzenmund 69 l.64), au sud vers Middenheim (Salzenmund 69 l.66).
- À Middenheim, les Petits Rois tiennent presque tout le trafic (Salzenmund 69 l.68) ; les Poissons d'Altdorf cherchent à les contourner (Salzenmund 69 l.70).

Ces organisations ont leurs règles ailleurs : [Gunna von Sperren](crime-organise.md#gunna-von-sperren--smuggler-queen-of-nordland), [Petits Rois](crime-organise.md#quotas-des-petits-rois-de-middenheim), [gangs d'ADE3](entreprises.md#gang-criminel--guerres-de-territoire). La graphie varie dans la source : *van Sperren* (Salzenmund 69 l.64), *von Sperren* chez DSLF (DSLF 063 l.3).

**Implémente :** [État calculé](../implemente.generated.md#4econtrebandereseaux-et-routes-du-nordland-by-land-and-water)

---
