# Atlas RAW — Économie : monnaie, marché, marchandage & main-d'œuvre

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés.
> Chaque règle cite `LIVRE NN l.X-Y` (dernier recours : la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).

Cette fiche couvre **Money** (`CRB 082`), **Going to Market** (`CRB 083`), les encadrés **Guilders** (`CRB 091`) et **Negotiating a Discount** (`CRB 028`). La qualité d'un objet se lit dans [`equipement`](equipement.md), la paie des mercenaires dans [`avancement`](avancement.md#hirelings--paie).

## Sommaire

- [MONEY — les pièces et leur valeur](#money--les-pièces-et-leur-valeur)
- [Criminal Coinage — fausse monnaie et rognage](#criminal-coinage--fausse-monnaie-et-rognage)
- [Availability — tiers et table de stock](#availability--tiers-et-table-de-stock)
- [GUILDERS — relancer la Disponibilité par sa Guilde](#guilders--relancer-la-disponibilité-par-sa-guilde)
- [Bargaining — marchander et évaluer](#bargaining--marchander-et-évaluer)
- [Selling — vendre, baisser son prix, troquer](#selling--vendre-baisser-son-prix-troquer)

---

## MONEY — les pièces et leur valeur

**Sources RAW** : `CRB 082 l.5-11`, `CRB 082 l.43-45`

**Implémente :** [État calculé](../implemente.generated.md#5eeconomiemoney-les-pieces-et-leur-valeur)

### Règle

#### L'argent › Les pièces

| Pièce | Vaut |
|---|---|
| Couronne d'or (CO) | 20 pistoles, ou 240 sous |
| Pistole d'argent (/–) | 12 sous |
| Sou de cuivre (sc) | |

(CRB 082 l.9-11)

- **Une pièce étrangère** vaut son poids, environ 30 grammes d'habitude. Elle attire les soupçons. (CRB 082 l.5)

### Preuves

> « The Empire's coins are usually minted in three denominations: brass pennies (d), silver shillings (/), and gold crowns (GC). Coins weigh around an ounce and, as their inherent value is determined by weight, even foreign coins can be easily valued with a set of scales, though they will likely draw a suspicious eye. » — `CRB 082 l.5`

> « Standard coin values are: » — `CRB 082 l.7`

> « 1 gold crown (1 GC) = 20 silver shillings (20/–) = 240 brass pennies (240d) » — `CRB 082 l.9`

> « 1 silver shilling (1/–) = 12 brass pennies (12d) » — `CRB 082 l.11`

> « Altdorf may be the current capital of Reikland and the Empire, but coinage standards are established in the city-state of Nuln to the south. Historically, Nuln was the Empire's capital until House Holswig-Schliestein restored the throne to Altdorf in 2429 IC, and many Imperial institutions still call that city home. The Nuln Standard only governs coin weight and metallurgy; the designs on coins vary significantly across the provinces. » — `CRB 082 l.45`

---

## Criminal Coinage — fausse monnaie et rognage

**Sources RAW** : `CRB 082 l.29-41`, `CRB 027 l.248-250`

**Implémente :** [État calculé](../implemente.generated.md#5eeconomiecriminal-coinage-fausse-monnaie-et-rognage)

### Règle

#### L'argent › Fausse monnaie

**La repérer.** Test d'Évaluation, sur le poids et la dureté de la pièce. (CRB 082 l.35)

**En fabriquer :** (CRB 027 l.250)

1. **Test d'Art (Gravure) Difficile (−2 DR)** pour la matrice. (CRB 027 l.250)
2. **Test de Métier (Forgeron)** pour frapper les pièces, en général avec un aide. (CRB 027 l.250, CRB 082 l.37)

- **Avec plus de métal précieux**, elle est plus dure à repérer. Avec moins d'un cinquième, bien plus facile. (CRB 082 l.37)
- **Rogner une pièce**, c'est limer un peu d'or ou d'argent sur son bord. Un Test d'Évaluation le voit, plus facile si elle est très rognée. (CRB 082 l.41)
- **En faire un métier** : passe par l'Activité *Revenus*. (CRB 027 l.250)

### Preuves

> « Of course, if there is money involved, there will be folk looking to take any advantage they can, including criminal options. For the Rogues in your party, two schemes concerning coins are worth knowing. » — `CRB 082 l.29`

> « The diversity of coinage circulating the Empire means counterfeiting is rife. Reiklanders may be accustomed to seeing coins from other provinces, but are always wary of being scammed. » — `CRB 082 l.33`

> « A successful **Evaluate** Test will detect counterfeit coins, typically by inspecting coins for weight and hardness. » — `CRB 082 l.35`

> « Actually producing counterfeit coins is much harder. It requires an **Art (Engraving)** Test to carve a convincing stamping die, then a **Trade (Smith)** Test to strike the coins, usually with the aid of an assistant. Including a higher precious metal content makes Evaluate Tests to detect counterfeits more difficult; using less than a fifth makes it much easier to spot the fake coins. » — `CRB 082 l.37`

> « Embezzlers can trim slivers of precious metal away from the edges of coins. This scam is called 'clipping' or 'shaving' and is practised mainly by shopkeepers or tollkeepers who have access to large quantities of other peoples' money. Gold and silver filings are then melted down and sold to jewellers, counterfeiters, or fences. Clipped coins can be detected with the *Evaluate* Skill; the more clipped the coin, the easier the Test. » — `CRB 082 l.41`

> « Counterfeit currency is common, often involving coating a base metal, such as lead, in a thin layer of gold or silver. Real currency is sometimes debased by clipping, removing a small amount of precious metal from the edges. Merchants are on the lookout for such things, and a successful Evaluate Test reveals if a payment contains any obviously dodgy currency. » — `CRB 027 l.248`

> « When forging coinage, a **Hard (-2 SL) Art (Engraving) Test** is made to create a convincing die, followed by a Trade (Smith) Test to strike the coins. Unless relevant to the events of an adventure, this is best handled via the *Income* Endeavour (page 199). » — `CRB 027 l.250`

---

## Availability — tiers et table de stock

**Sources RAW** : `CRB 081 l.9`, `CRB 083 l.5-31`

**Implémente :** [État calculé](../implemente.generated.md#5eeconomieavailability-tiers-et-table-de-stock)

### Règle

#### Acheter › Trouver l'objet

**Regarde sa Disponibilité, puis lance 1d100.** Il est en stock si tu fais ce chiffre ou moins : (CRB 083 l.9-17)

| Disponibilité | Village | Ville | Cité |
|---|---|---|---|
| Commune | toujours | toujours | toujours |
| Limitée | 30 | 60 | 90 |
| Rare | 15 | 30 | 45 |
| Exotique | jamais | jamais | jamais |

(CRB 083 l.21-26)

- **Raté** : réessaie dans une autre agglomération, ou une semaine plus tard dans une Ville ou une Cité. (CRB 083 l.28)
- **Exotique** : le MJ dit si on en trouve. Sinon, fais-le faire ou fabrique-le. (CRB 083 l.15)
- **Tu cherches bien** : ajoute 10 ou 20 au chiffre du tableau. Il faut une journée entière d'achats et de Tests de Ragot, ou une Carrière qui s'y prête, comme Marchand ou Receleur. (CRB 083 l.31)
- **Le lieu compte** : dans un village de pêcheurs, une barque se trouve toujours. (CRB 083 l.30)
- **Pendant la création** de ton Personnage, tu achètes sans restriction. (CRB 081 l.9)

### Preuves

> « The Trappings you receive from your Class and Career (see **Chapter 2: Character**) are enough to get you started, but you might want more equipment. During Character Creation, additional items can be purchased from the lists in this chapter without restriction. However, once you start to play, the availability of some Trappings is limited, so make sure you buy everything you want and can afford before you begin play. » — `CRB 081 l.9`

> « Once you start play, the availability of rarer goods is restricted. A village market may only have a few locally sourced goods for sale, whilst the emporiums and market squares of the Empire's cities may contain all manner of exotic fare. » — `CRB 083 l.5`

> « All Trappings have an Availability: either *Common*, *Scarce*, *Rare*, or *Exotic*. » — `CRB 083 l.9`

> « *Common* items are found in almost every corner of the Empire and are always assumed to be readily available. » — `CRB 083 l.11`

> « *Scarce* and *Rare* items are less common, and you need to pass an **Availability** Test to find any locally in stock; the chance of passing the Test depends upon the settlement size. » — `CRB 083 l.13`

> « *Exotic* items are exceedingly rare, and only available if the GM says so, or if you commission the item from an appropriate artisan (perhaps with a *Commission* Endeavour, see page 197), or make it yourself (perhaps with a *Crafting* Endeavour, see page 198). » — `CRB 083 l.15`

> « Once you know an item's Availability, check it on the following table to see if it is in stock. » — `CRB 083 l.17`

|  | Village | Town | City | `CRB 083 l.21` |
|---|---|---|---|---|
| -------- | -------------- | -------------- | -------------- | `CRB 083 l.22` |
| Common | In stock! | In stock! | In stock! | `CRB 083 l.23` |
| Scarce | 30% | 60% | 90% | `CRB 083 l.24` |
| Rare | 15% | 30% | 45% | `CRB 083 l.25` |
| Exotic | Not in stock | Not in stock | Not in stock | `CRB 083 l.26` |

> « If you fail an Availability Test for *Scarce* or *Rare* items, you can either reroll when you arrive at a new settlement or you can try again next week if the settlement is Town-size or larger. » — `CRB 083 l.28`

> « The GM may overrule Availability as dictated by local details. For example, basic rowboats are automatically available if the adventure is located in a fishing village that features a renowned boat-builder. » — `CRB 083 l.30`

> « Availability percentages can be increased by +10% or +20% if you are especially diligent, belong to a relevant Career such as Merchant or Fence, or spend an entire day shopping and making Gossip Tests. » — `CRB 083 l.31`

---

## GUILDERS — relancer la Disponibilité par sa Guilde

**Sources RAW** : `CRB 091 l.27`

**Implémente :** [État calculé](../implemente.generated.md#5eeconomieguilders-relancer-la-disponibilite-par-sa-guilde)

### Règle

#### Acheter › Par ta Guilde

**Tu n'as rien trouvé ?** Avec une licence de la bonne Guilde, fais un Test de Ragot Intermédiaire (+0 DR). Réussi, relance la Disponibilité. (CRB 091 l.27)

### Preuves

> « If you have an appropriate guild licence, you can use your special contacts to locate rare items. If you fail an Availability Test when trying to buy an item, you can make a **Challenging (+0 SL) Gossip** Test to talk with your fellow guilders and see if any of them know where you might find what you need. If you succeed, one of your contacts has a few useful suggestions, and you can reroll the Availability Test. » — `CRB 091 l.27`

---

## Bargaining — marchander et évaluer

**Sources RAW** : `CRB 083 l.35-39`, `CRB 084 l.31`, `CRB 028 l.182`, `CRB 020 l.125`, `CRB 020 l.137`, `CRB 027 l.46`

**Implémente :** [État calculé](../implemente.generated.md#5eeconomiebargaining-marchander-et-evaluer)

### Règle

#### Acheter › Marchander

**Test de Marchandage Intermédiaire (+0 DR) opposé** à celui du vendeur. Un seul par vendeur. (CRB 028 l.182)

- **Réussi** : 10 % de moins sur le total. (CRB 028 l.182)
- **À +6 DR** : 20 % de moins. (CRB 028 l.182)

#### Acheter › Évaluer un objet

**Un objet ordinaire**, tout le monde en connaît la valeur. Pour le reste, fais un Test d'Évaluation : (CRB 020 l.125)

- **Son prix**, s'il est Rare ou Exotique. (CRB 083 l.37)
- **Sa qualité**, ou un Défaut que le vendeur te cache. Corps à corps marche aussi pour une arme, Métier pour un outil. (CRB 083 l.37, CRB 084 l.31)
- **Un faux**. (CRB 020 l.125)
- **L'objet le plus cher d'une pièce**, d'un coup d'œil : Test Complexe (−1 DR). (CRB 027 l.46)

### Preuves

> « People of the Empire love a good bargain, and eager shoppers fill town squares looking for the best deals. When buying goods, there are two primary Skills to Test: Evaluate and Haggle. » — `CRB 083 l.35`

> « Evaluate is used to identify the quality of an item (see **Craftsmanship** below). Vendors can use Evaluate to appraise coins for their exchange value, or spot counterfeits. Anyone can also use Evaluate to estimate the prices of *Rare* or *Exotic* items. » — `CRB 083 l.37`

> « Haggle is used by buyers and sellers, typically in Opposed Tests. Haggling is expected and most prices are marked up to account for this. See page 143 for the effects of using the Haggle Skill. » — `CRB 083 l.39`

> « A Trapping is called a Flawed Trapping if it has more Item Flaws than Qualities. Each Flaw halves the listed price and improves Availability by one step. Many vendors sell Flawed items, but pretend they are anything but. A successful Test with any appropriate Skill — such as *Evaluate*, or *Melee* for weapons, or *Trade* for tools — will spot such underhanded activities. » — `CRB 084 l.31`

> « Most purchases are resolved by paying the prices listed in **Chapter 11: Consumer Guide**. Characters wishing to haggle can instead make an **Opposed Challenging (+0 SL) Haggle Test** against the seller. On a success, the total price is reduced by 10%, or 20% with an Astounding Success (+6 SL). Only one Haggle Test can be made per vendor, as most merchants have little patience for negotiating every individual item. » — `CRB 028 l.182`

> « Lets you determine the value of goods. Everybody is assumed to know the relative worth of general items, but Evaluate allows you to identify the value of curious and unique items, recognise forgeries, or spot flaws. » — `CRB 020 l.125`

> « Secure better deals when negotiating with others, when purchasing goods for example. Typically involves an Opposed Haggle Test (page 131). » — `CRB 020 l.137`

| Learn a thing's value | An Evaluate Test to learn something's value, or a Difficult (-1 SL) Evaluate Test to quickly spot the most valuable thing in a room. | `CRB 027 l.46` |
|---|---|---|

---

## Selling — vendre, baisser son prix, troquer

**Sources RAW** : `CRB 083 l.43-55`

**Implémente :** [État calculé](../implemente.generated.md#5eeconomieselling-vendre-baisser-son-prix-troquer)

### Règle

#### Vendre › Trouver un acheteur

**Lance pour la Disponibilité**, comme si tu cherchais l'objet. Réussi, tu as un acheteur. (CRB 083 l.43)

- **Prix de départ** : la moitié du prix de la liste. (CRB 083 l.43)
- **Après le Marchandage**, il te reste d'habitude entre le quart et la moitié. (CRB 083 l.43)
- **En passant du temps en ville**, avec des Tests de Ragot, tu peux trouver quelqu'un à 80 %, si le MJ le veut bien. (CRB 083 l.45)

**Personne n'en veut ?** Divise ton prix par deux : la Disponibilité de l'acheteur monte d'un cran. Recommence autant que tu veux. (CRB 083 l.49)

Un long fusil d'Hochland est Exotique et vaut 100 CO. À 50 CO, personne. À 12 CO 10/–, deux fois la moitié, l'acheteur est Limité. (CRB 083 l.51)

#### Vendre › Troquer

**Prends la Disponibilité de l'objet le plus rare de l'échange, et divise-la par deux**, arrondie en dessous. Lance 1d100 : à ce chiffre ou moins, tu as trouvé quelqu'un. (CRB 083 l.55)

Un Test de Marchandage peut rendre l'échange meilleur pour toi. Le MJ dit si l'objet intéresse quelqu'un. (CRB 083 l.55)

### Preuves

> « Selling your Trappings during desperate times, or simply offloading loot, is handled in exactly the same fashion as buying, but this time you will be making money, not spending it. So, you first check for Availability of a buyer in the same fashion as checking for stock. You then bargain and trade, with Evaluate Tests and Haggle Tests as the GM prefers, and finally you set a price. Typically, the base cost when selling is half the item's listed price, meaning, when selling second-hand, you usually make between a quarter to half an item's worth after Haggling. » — `CRB 083 l.43`

> « If you put time into Gossip Tests and wandering the local town, you might find someone willing to pay up to 80% of the item's listed value, though that is left in the hands of the GM. » — `CRB 083 l.45`

> « If you cannot find a buyer, you can try lowering the price. Each time you halve the money you are willing to accept, the Availability of a buyer increases by one step. » — `CRB 083 l.49`

> « **Example:** *Corporal Schütze has fled his State Army regiment with a stolen Hochland Long Rifle, and is keen to sell. As it is an* Exotic *item, there are no immediate buyers he can find on the street. The GM determines the base price Schütze can expect is half the weapon's value (so 50 GC), so Schütze decides to drop the price by half two times, saying he will accept 12 GC 10/–, which increases the Availability of a buyer two steps from* Exotic *to* Scarce*.* » — `CRB 083 l.51`

> « Rural and mercantile commerce often involves trading one commodity for another without exchanging money. Some folks see this as a preferable and more honest form of exchange that does away with the risk of fraudulent currency and unwelcome taxation. If you wish to barter one or more items for something of roughly equivalent value, note the Availability of the rarest item involved in the transaction. Halve this value, rounding down, and roll to see if you've found someone wiling to partake in the trade. If successful, the deal goes ahead, though players may make a Haggle Test if they want to argue for more favourable terms. It is up to the GM if anyone is willing to make a particular trade — looted hand weapons may be of limited use to a boat builder, for example. » — `CRB 083 l.55`
