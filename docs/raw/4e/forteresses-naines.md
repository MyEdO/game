# Atlas RAW — Forteresses naines (Lords of Stone and Steel)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> ⚠️ Agent-généré + vérifié (passe adversariale). Chaque champ **Implémente** référence
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Les forteresses et leur relevé](#les-forteresses-et-leur-relevé)
- [Hospitalité naine : un non-Nain en forteresse](#hospitalité-naine--un-non-nain-en-forteresse)
- [Événements de karak (table 1d100)](#événements-de-karak-table-1d100)
- [Activité : personnaliser un objet](#activité--personnaliser-un-objet)
- [Activité : brasser une fournée](#activité--brasser-une-fournée)
- [Activité : concocter du feu-dragon](#activité--concocter-du-feu-dragon)
- [Activité : prononcer le Serment de Tueur](#activité--prononcer-le-serment-de-tueur)
- [Tueurs : devoirs du rang et Gardes de Grimnir](#tueurs--devoirs-du-rang-et-gardes-de-grimnir)
- [Savoir (Runes)](#savoir-runes)
- [Canon des Barbe-de-Bronze](#canon-des-barbe-de-bronze)
- [Engloutisseur (Ogre Gorger)](#engloutisseur-ogre-gorger)
- [Dragon de magma et son feu de soufre](#dragon-de-magma-et-son-feu-de-soufre)
- [Idole sauvage de Gork (ou Mork) et son Rituel](#idole-sauvage-de-gork-ou-mork-et-son-rituel)
- [Maladies du Clan Morbidus](#maladies-du-clan-morbidus)

---

## Les forteresses et leur relevé

**Source :** LSS 15 l.65-144

Le relevé donne à chaque place sa Taille, son souverain, sa population, sa Richesse, ses produits et sa garnison (LSS 15 l.67-136), avec sa légende (LSS 15 l.138-144) :

> « **Size:** 1 = Hamlet, 2 = Village, 3 = Town, 4 = Hold **W** = Wealth (see **Death on the Reik Companion**, page 71) » — LSS 15 l.138

> « **Garrison/Militia** = A Garrison is made up of Dwarf warriors, available at all times. A Militia is raised from the local populace, and available only when the need arises. The letter after the number refers to quality. » — LSS 15 l.140

> « **a** — properly drilled, well trained and equipped soldiers. **b** — average troops, moderately well trained » — LSS 15 l.142

> « **c** — poorly trained troops, possibly required to bring their own equipment » — LSS 15 l.144

Le Projet en fait des lieux de `locations.json`. Karak Ravnsvake y est déjà un port (`naval-ports.json`).

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesles-forteresses-et-leur-releve)

---

## Hospitalité naine : un non-Nain en forteresse

**Source :** LSS 40 l.5-11

Un non-Nain n’a par défaut aucune Activité dans une forteresse, sauf exceptions laissées au MJ (LSS 40 l.7) :

> « By default, a non-Dwarf Character cannot take any Endeavours whilst stationed in a Dwarf hold, not even those necessary to maintain their Career level or Status. GMs can make exceptions for Endeavours practised in isolation (e.g. *Combat Training*), performed as a service to the Dwarfs (e.g. *Crafting*, certain kinds of *Income*), or received as a courtesy from their hosts (e.g. *Consult an Expert*). » — LSS 40 l.7

Il tire quand même l’Événement, qui ne l’atteint pas (LSS 40 l.9) :

> « Non-Dwarf Characters should still roll for a Karak Event, as the result might be relevant for Dwarf Characters in the party. However, non-Dwarf Characters are not affected by Events themselves unless the GM rules otherwise — they are sheltered from harm, and deprived of opportunity. » — LSS 40 l.9

Certaines forteresses accueillent mieux (LSS 40 l.11) :

> « Some holds are less restrictive for certain kinds of visitors. Barak Varr is more open to traders, Karak Kadrin has a small Human quarter with architecture sized for them, and Karak Eight Peaks actively solicits mercenaries to be part of the ongoing effort to liberate the hold from Goblins and Skaven. Dwarf-friends are welcome in general. » — LSS 40 l.11

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-naineshospitalite-naine-un-non-nain-en-forteresse)

---

## Événements de karak (table 1d100)

**Source :** LSS 41 l.3-133

La table remplace celle du livre de base quand le groupe passe son intermède dans un karak (LSS 41 l.5) :

> « When the party spends their downtime in a Dwarf karak or major Dwarf outpost, roll on the **Karak Events Table** instead of using the table in **WFRP** pages 193–194. The Events below are most suitable for Dwarf Characters — if a non-Dwarf Characters spends downtime in the karaks, see the Dwarf Hospitality sidebar on page 60. » — LSS 41 l.5

**01–04: Infestation** (LSS 41 l.9)

> « The hold is assaulted from below by Goblins or Skaven. All Characters from the Warrior Class are obliged to join the fighting and must spend an Endeavour on *Income*. Any other Character can choose to fight, as an *Income* Endeavour that uses any Melee or Ranged Skill, whilst counting their Status as Silver 1. No other *Income* Endeavours can be undertaken this downtime. The conflict might be ongoing at the start of the next adventure. » — LSS 41 l.9

**05–07: Cave-in** (LSS 41 l.13)

> « A great tremor shakes the mountains and parts of the hold are buried in rockfall. The GM chooses which halls have been lost, and selects an NPC ally of the party who is trapped in the rubble. Any Character can spend an Endeavour making a **Hard (−20) Endurance**  or **Lore (Geology)** Test to help dig the NPC out. Unless a Character succeeds on the Endeavour during this downtime, the NPC perishes. » — LSS 41 l.13

**8–10: Trolls in the Pantry** (LSS 41 l.17)

> « You have an unfortunate encounter with a nauseous Troll loose in the lower deeps. Unless you succeed on a **Challenging (+0) Dodge** Test, you are doused in corrosive bile, which inflicts 1 Damage on all your weapons and armour. Furthermore, you must succeed on a **Challenging (+0) Endurance** Test or lose an Endeavour recovering from injuries inflicted by the Troll's vomit. By your hand or your allies, the Troll is quickly slain. » — LSS 41 l.17

**11–13: Family Shame** (LSS 41 l.21)

> « One of your kin is accused of disreputable conduct — theft, sloth, incompetence, or cowardice. Their dishonour reflects upon your entire clan. You can spend two Endeavours clearing their name, or helping them atone for the failing. If you do not, the reputational damage to yourself and your clan could persist for years to come. » — LSS 41 l.21

**14–16: The Gates Are Shut** (LSS 41 l.25)

> « Enemies are abroad, and the great gates of the karak are sealed as a defensive measure. Rangers, Riverfolk, and Seafarers earn half of what they usually would from *Income* Endeavours this downtime, as access to hidden routes in and out of the hold is strictly controlled. Exiting the karak in the next adventure could also be a challenge. » — LSS 41 l.25

**17–20: Offence Taken** (LSS 41 l.29)

> « Your words or actions insult another Dwarf, intentionally or otherwise, and the NPC bears a grudge. You can apologise and make amends (two Endeavours), settle the grudge with gold (1d10 GC), or stubbornly refuse and weather the NPC's antagonism in future adventures. » — LSS 41 l.29

**21–23: Siege Mentality** (LSS 41 l.33)

> « Messengers and refugees from the hold's outer dominion warn of raiders prowling the mountains, razing isolated farms and intercepting trade caravans. Peasant Class Characters, except for Miners, cannot use the *Income* Endeavour this downtime, as they focus on making precautions. Food prices in the area are doubled until the end of the next adventure. » — LSS 41 l.33

**24–26: Rough and Tumble** (LSS 41 l.37)

> « You get in a drunken brawl with other Dwarfs. It is all in good fun, but you are left feeling sore. The first time an attack hits you in the next adventure, it inflicts +3 Damage. » — LSS 41 l.37

**27–29: King's Decree** (LSS 41 l.41)

> « The lord of the karak raises taxes to fund a new settlement or military expedition. Each Character must pay 10 brass pennies per Standing if Brass Tier, 5 silver shillings per Standing if Silver Tier, or 1 gold crown per Standing if Gold Tier. Characters that do not pay their taxes by the end of downtime owe the karak's monarch a Favour instead, proportionate to their outstanding debt. » — LSS 41 l.41

**30–31: Four-legged Frailty** (LSS 41 l.45)

> « One of your pets, steeds, or beasts of burden falls ill, as animals are prone to do. If you succeed on an **Average (+20) Animal Care** Test, the animal returns in good health at the start of the next downtime — otherwise the poor creature dies. If you do not have any animals, you instead notch a tooth on an unexpectedly tough meat bone. » — LSS 41 l.45

**32–34: Not Like the Good Old Days** (LSS 41 l.49)

> « Ale tastes thin, food barely satisfies, and there is no good foe around for you to test your mettle against. You grumble your way through your supposed leisure time, complaining that the Everlasting Realm has truly gone to the dogs. » — LSS 41 l.49

**35–38: Call to Arms** (LSS 41 l.53)

> « The horns of the hold summon the clans to war! Characters from the Warrior Class who undertake *Income* Endeavours this downtime may choose to follow the throng into battle. These Characters make a **Challenging (+0) Melee** or **Ranged** Test. If you succeed, you help a fellow fighter out of a tight spot, and they owe you a Major Favour. If you fail, you are the one owing a Major Favour to an NPC. Either way, their normal wages are supplemented by 50%. » — LSS 41 l.53

**39–41: Oaths to Fulfil** (LSS 41 l.57)

> « An NPC owed a Favour comes calling. Depending on the severity, you can pay off the Favour with Endeavours, or deal with it in the next adventure. If you refuse to honour the debt at this time, you are decried as an oathbreaker, which reduces your Standing and has profound ramifications amongst fellow Dwarfs. » — LSS 41 l.57

**42–45: Grim Tidings** (LSS 41 l.61)

> « Every day brings more bad news — mines tapping out, runes fading away, outposts lost to the enemy. You are not immune to the slow decline of the Dwarfen empire's fortunes. For the duration of the next adventure, you reduce your maximum Fortune points by 1, to a minimum of 0. » — LSS 41 l.61

**46–48: Judgement Rendered** (LSS 41 l.65)

> « A long-standing mutual grudge between your clan and another is finally presided over by your monarch. You can attempt a **Challenging (+0) Lore (Law)** Test to convince your lord to settle in your clan's favour; otherwise you have a 50% chance. If your clan wins, you gain 25 XP. If your clan loses, you lose one Endeavour making restitution. » — LSS 41 l.65

**49–51: Not Much to Complain About** (LSS 41 l.69)

> « Whilst some Dwarfs love to make a fuss about nothing, you have a tolerably satisfactory downtime working your trade, filling your stomach, maintaining your weapons, and toasting your ancestors. It is not a bad week. » — LSS 41 l.69

**52–55: A Grudge to Bear** (LSS 41 l.73)

> « Another Dwarf 's brash boasts, drunken antics, unfounded accusations, or personal insults constitute a grave offence. Agree with the GM how this NPC has insulted you. If you are using the rules for Grudges (**Dwarf Player's Guide**, pages 82–84), add the Grudge to your book. » — LSS 41 l.73

**56–58: Dark Days** (LSS 41 l.77)

> « Due to a shortage of lighting fuel, many of the hold's torches and braziers are extinguished. You spend your downtime scrabbling in the dark, which at least trains your eyesight to adapt. For the duration of the next adventure, you count as having an extra level of *Night Vision* (**WFRP**, page 141). » — LSS 41 l.77

**59–60: New Tricks** (LSS 41 l.81)

> « An NPC engineer invents a new kind of trapping, outraging traditionalists who insist the old way of doing things was fine. If you speak up in favour of the new novelty, you might lose respect from your elders — but you can reverse any Tests made whilst crafting or commissioning the trapping this downtime. » — LSS 41 l.81

**61–63: Respect Your Elders** (LSS 41 l.85)

> « A longbeard corners you in a tavern and spends most of the next week telling you their life story. You are obliged to listen attentively, which is tedious, but their experience could be valuable. You lose an Endeavour, but count as having successfully *Consulted an Expert* (**WFRP**, page 197). » — LSS 41 l.85

**64–66: Beardling Apprentice** (LSS 41 l.89)

> « A young Dwarf asks to shadow you and pick up the tricks of your trade. Your duty to your people obliges you to accept, at least for the duration of this downtime. You lose an Endeavour correcting the beardling's many, many mistakes. Your apprentice now owes you a Minor Favour, and will offer Assistance on your Tests whenever they can. » — LSS 41 l.89

**67–69: Goblin Hunt** (LSS 41 l.93)

> « You indulge in the classic Dwarf pastime of hunting Goblins in nearby tunnels, competing to see who can shoot the most. Make an **Average (+20) Ranged (Crossbow)** Test. On a success, you win a wager with your hunting companions, and earn 1 gold crown + 1 silver shilling per SL. On a failure, you owe 1 gold crown to the better shooter, or a Minor Favour if you cannot pay. » — LSS 41 l.93

**70–73: Nose to the Grindstone** (LSS 41 l.97)

> « By Valaya's grace, you are granted the opportunity to knuckle down to some proper work. You increase any earnings you make during this downtime by +20%. If your Earning Skill is the *Endurance* or *Trade* Skill, your earnings instead increase by +50%. » — LSS 41 l.97

**74–76: Promising Find** (LSS 41 l.101)

> « The mining clans discover a rich vein of previously undiscovered minerals — perhaps something especially precious like brightstone, oathgold, or gromril. Miners double their earnings on any *Income* Endeavours this downtime. The cost of raw materials for crafting gear or repairing damaged trappings is halved until the end of the next adventure. » — LSS 41 l.101

**77–80: Personal Satisfaction** (LSS 41 l.105)

> « Someone you bear a grudge against approaches you and makes fair amends. Perhaps they felt guilty, or perhaps they heard what happened to the last person who crossed you. In any case, you gain the restitution you wanted, earn XP if using the rules for Grudges in the **Dwarf Player's Guide**, pages 82–84, and cross their name out of your book. » — LSS 41 l.105

**81–83: A Fine Batch** (LSS 41 l.109)

> « Truly the brewmasters have outdone themselves! It is hard to stay ornery when the ale is this agreeable. You begin the next adventure in a decent mood, after enjoying a week or so of pleasant inebriation. » — LSS 41 l.109

**84–85: Fit for a Dwarf** (LSS 41 l.113)

> « An elder smith in your clan cannot abide the lamentable quality of your gear and decides to do something about it. Choose one of your trappings. If it is damaged, your kin repairs the damage for free. If it is undamaged, it gains a new Item Quality chosen by the GM, or perhaps even a rune! » — LSS 41 l.113

**86–88: Eat, Drink, and Make Merry** (LSS 41 l.117)

> « You attend a great feast, sharing tall tales with other Dwarfs and forging friendships through games and drinking songs. You lose an Endeavour attending the feast and sleeping off the hangover. Make a **Challenging (+0) Consume Alcohol** Test — if you succeed, you learn a lead, rumour, or other piece of intel, and still remember it the following morning. Extra SL provide additional pieces of information, or suggest how that information could be directly useful in the next adventure. » — LSS 41 l.117

**89–91: New Tunnels** (LSS 41 l.121)

> « The ceaseless labour of the mining clans have opened new routes (or re-opened old routes) out of the karak. Underground travel should be a little bit safer. You may reverse a single Test you make as part of a delve in the next adventure. » — LSS 41 l.121

**92–94: Auspicious Runes** (LSS 41 l.125)

> « Many runes are best forged in specific weathers, lunar cycles, or times of the year, and right now the circumstances are just right. Any Characters may reverse Runesmithing Tests they make as part of the *Forge Rune* Endeavour this downtime. » — LSS 41 l.125

**95–97: Wise Old Mentor** (LSS 41 l.129)

> « An elder master of your craft decides to take you under their wing. Their barrage of criticism teaches you a few things worth passing on. You may reverse a single Test of your Earning Skill before the end of the next adventure. » — LSS 41 l.129

**98–100: Ancestral Satisfaction** (LSS 41 l.133)

> « Your kin report a grudge borne by your lord or clan has finally been satisfied. If you are using the rules for Grudges in the **Dwarf Player's Guide**, pages 82–84, you earn XP and cross their name out of your book. If other Characters had the Grudge recorded in their book too, they also cross out the Grudge and earn XP. » — LSS 41 l.133

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesevenements-de-karak-table-1d100)

---

## Activité : personnaliser un objet

### Règle

#### Si tu es un Nain › Retoucher un objet

**Ajoute des Atouts à un objet que tu as déjà.** Il faut les outils du métier, mais ni atelier ni matières premières. Le MJ dit quels Atouts conviennent. (LSS 42 l.93)

**Test étendu de Métier**, un jet par Activité, 5 DR à réunir : (LSS 42 l.95)

| Disponibilité de l'objet | Difficulté |
|---|---|
| Commune | Accessible (+20) |
| Limitée | Intermédiaire (+0) |
| Rare | Complexe (−10) |
| Exotique | Très difficile (−30) |

(LSS 42 l.99-104)

**La même Activité répare** 1 point de Dégâts par DR, ou change l'apparence de l'objet pour 1 DR ou plus. (LSS 42 l.106)

### Preuves

> « You can use this Endeavour to add new Qualities to an existing trapping. Which Qualities are and are not applicable for specific trappings are left to the GM's discretion. To customise a trapping, you require access to the appropriate Trade Tools, but do not have to pay for raw materials or access a Workshop. » — `LSS 42 l.93`

> « Customising a trapping is an Extended Test of the relevant Trade Skill, Testing once per Endeavour, with 5 SL required to succeed. The Difficulty of the Test is set by the Availability of the trapping: » — `LSS 42 l.95`

> « This Endeavour can also be used to repair a damaged trapping (removing 1 Damage point per SL), or make cosmetic changes to a trapping (requiring 1 or more SL, at the GM's discretion). » — `LSS 42 l.106`

Difficulté selon la Disponibilité : `LSS 42 l.99-104`.

---

## Activité : brasser une fournée

### Règle

#### Si tu es un Nain › Brasser une bière

1. **Paie 6 sous d'ingrédients.** Il faut une brasserie et les outils du métier. (LSS 42 l.50)
2. **Choisis sa force** : la Difficulté du Test de Résistance à l'alcool de qui la boira. Un Nain qui se respecte ne descend pas sous Intermédiaire (+0). (LSS 42 l.50)
3. **Ajoute jusqu'à trois particularités**, si tu veux. Chacune change le total de DR, jamais sous 1. (LSS 42 l.52, LSS 42 l.56)
4. **Test étendu de Métier (Brasseur) (+20)**, un jet par Activité, 5 DR à réunir. (LSS 42 l.50)

| Test de Résistance à l'alcool réussi | DR |
|---|---|
| **Inspirante** : pendant 1 + DR heures, inverse les dés de tes Tests de Calme | +2 |
| **Reconstituante** : regagne deux fois ton Bonus d'Endurance en Blessures | +4 |
| **Fortifiante** : ton Bonus d'Endurance compte double contre la première attaque reçue dans les 1 + DR heures ; un verre de plus, une attaque de plus | +6 |

(LSS 42 l.63-65)

| Test raté, mais moins grave | DR |
|---|---|
| **Vivifiante** : aucun malus en CC ni en Ag. Ivre, « la pièce tourne » ne te fait rien | +2 |
| **Stabilisante** : aucun malus en CT ni en Dex. Ivre, « je vais tous vous prendre » ne te fait rien | +2 |
| **Clémente** : +20 aux Tests qui disent combien de temps durent l'ivresse et la gueule de bois | +4 |

(LSS 42 l.67-69)

| Test raté, et plus grave | DR |
|---|---|
| **Sévère** : les malus de Caractéristiques doublent, sans passer le maximum habituel. Ton Bonus d'Endurance compte pour moitié avant d'être ivre | −4 |
| **Indigeste** : perds 4 Blessures, sans armure ni Bonus d'Endurance | −4 |
| **Ruineuse** : la gueule de bois dure 5 − DR jours, et non des heures | −4 |

(LSS 42 l.71-73)

### Preuves

> « Dwarfs are masters of brewing ale, traditionally uncasking their new creations at the festival of Brodag each year. This Endeavour prepares a batch of ale for personal use. Dwarf Brewers (**Dwarf Player's Guide**, page 60) use the *Income* Endeavour if brewing batches for sale. » — `LSS 42 l.48`

> « Brewing a batch of ale costs 6d to acquire ingredients, and requires access to a Brewery and appropriate Trade Tools. It is an Extended Test, requiring 5 SL to succeed. You can make one **Average (+20) Trade (Brewer)** Test per Endeavour. When you brew the batch, decide on its strength, which determines what modifiers apply on Consume Alcohol Tests to drink it. No self-respecting Dwarf would brew a batch of lesser strength than **Challenging (+0)**, and ales of **Hard (−20)** strength are not uncommon. » — `LSS 42 l.50`

> « You may also choose to apply additional Quirks during the brewing process. » — `LSS 42 l.52`

> « **Enrichments** provide additional advantages if you succeed on the Consume Alcohol Test made after drinking them. » — `LSS 42 l.54`

> « **Balms** reduce the penalties for failing Consume Alcohol Tests after drinking them. » — `LSS 42 l.55`

> « **Side Effects** are additional ways the drink can make your life difficult. A batch of ale can have no more than three Quirks applied to it. Each modifies the number of SL required to brew the batch successfully, to a minimum of 1. » — `LSS 42 l.56`

Table des particularités : `LSS 42 l.60-73`.

---

## Activité : concocter du feu-dragon

**Source :** LSS 42 l.75-79

### Règle

#### Si tu es un Nain › Préparer du feu-dragon

1. **Paie 2 pistoles d'ingrédients**, de Disponibilité Commune. Il faut un laboratoire, ou le Talent *Concocter*. (LSS 42 l.79)
2. **Test de Métier (Alchimiste) ou (Ingénieur) (+0).** (LSS 42 l.79)
3. **Réussi** : 12 + DR tirs. (LSS 42 l.79)
4. **Maladresse** : tout explose. 1d10 + 4 Dégâts à un endroit au hasard, et un laboratoire à réparer. (LSS 42 l.79)

**Tout prêt** : 1 CO les 12 tirs, de Disponibilité Rare. (DPG 25 l.41)

### Preuves

> « Drakefire is an alchemical liquid, created by the Engineers Guild as a weapon for the irondrake corps. When discharged from a firearm, it lances forward as a bolt of energy ignited by the air and punches clean through enemy armour. Suffice to say, such a volatile substance can be dangerous to mix safely. » — LSS 42 l.77

> « To *Concoct Drakefire*, you require chemical ingredients worth 2/– (*Common* Availability), and either access to a laboratory or the *Concoct* Talent (**WFRP**, page 135). Make a **Challenging (+0) Trade (Alchemist** or **Engineer)** Test. If you succeed, you produce enough drakefire for 12 + SL shots. If you Fumble, the mixture explodes — you take 1d10 + 4 Damage to a random location, and are probably looking at some expensive laboratory repairs. » — LSS 42 l.79

Le Guide du joueur nain le vend aussi tout prêt, douze tirs à la fois (DPG 25 l.41) :

> « For ease of use, the effects that ammunition have on the Range, Damage, Qualities, and Flaws of ranged weapons have been included in the weapon profiles listed in this chapter. When replacing spent ammunition for personal weapons, Dwarfs can buy 12 bullets and powder for 3/3, and 12 crossbow bolts for 5/- (both have Common Availability). 12 shots of Drakefire can either be purchased for 1GC (Rare Availability), or concocted as an Endeavour. » — DPG 25 l.41

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesactivite-concocter-du-feu-dragon)

---

## Activité : prononcer le Serment de Tueur

**Source :** LSS 42 l.122-128

> « When you choose this Endeavour, you spend the week severing your links to clan and kin, resolving all outstanding business, shedding your worldly possessions, and dedicating yourself to the path of redemption by way of glorious doom. » — LSS 42 l.126

> « At the end of the week, you change to level 1 of the Slayer Career (**WFRP**, page 114), becoming a Troll Slayer. This costs 0 XP, even if you are from a different Class, or have failed to complete your Career. If your GM permits you to enter the Slayer Career at a higher Career level — either using the normal Career Path for a Slayer, or the alternate Slayer Career levels in the **Dwarf Player's Guide**, page 58 — this transition costs 100 XP instead. » — LSS 42 l.128

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesactivite-prononcer-le-serment-de-tueur)

---

## Tueurs : devoirs du rang et Gardes de Grimnir

**Source :** LSS 50 l.23-47

Le MJ peut dispenser un Tueur des devoirs de son rang (LSS 50 l.29) :

> « These social challenges can create rewarding roleplay experiences, and at the GM's discretion, Slayers can ignore the With Great Power… rule (**WFRP**, page 195) as they have no real social status to lose anyway. » — LSS 50 l.29

Les Gardes de Grimnir se gravent par trois Tests à la suite (LSS 50 l.37-47) :

> « Wards of Grimnir are protective tattoos that ward away harmful magics. They are painstaking to apply, and by tradition are only given to doom priests or to Slayers who have already cheated death against a series of notable opponents. It might be technically possible for another Dwarf to bear similar designs, but to provide Wards of Grimnir to a less deserving subject would shame both the tattooist and the recipient. » — LSS 50 l.33

> « - **Very Hard (–30) Lore (Theology)** Test » — LSS 50 l.39

> « - **Hard (–20) Lore (Runes)** Test » — LSS 50 l.40

> « - **Challenging (+0) Art (Tattooing)** Test » — LSS 50 l.41

> « The process takes 10 + 2d10 hours, minus a number of hours equal to your Dexterity Bonus. » — LSS 50 l.43

> « If you fail either Lore Test, the tattoos may look impressive, and count as Wards of Grimnir for the purposes of satisfying the requirement for a trapping. However, they will grant no special benefit. If you fail the Art Test, the tattoos are indistinct, incomplete, or poorly designed, and more work is required to fix them. » — LSS 50 l.45

> « If you pass all Tests, the tattoos not only look impressive but grant an additional 2 levels to any *Magic Resistance* Talent the Character possesses. The maximum number of levels of the *Magic Resistance* Talent the Character can take is also increased to Toughness Bonus + 2. » — LSS 50 l.47

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainestueurs-devoirs-du-rang-et-gardes-de-grimnir)

---

## Savoir (Runes)

**Source :** DPG 21 l.11-17

Une Spécialisation avancée de Savoir, que les Gardes de Grimnir demandent (LSS 50 l.40) :

> « Runelore covers a Dwarf 's knowledge of the history, processes, and effects of magical runes (page 121). Characters can use the Skill to anticipate what materials are useful for crafting a rune, and where those materials can be found. It covers knowledge of famous Runesmiths — what their masterworks were, and the sagas of their original creation. Besides identifying runes and their powers, the Specialisation also covers knowledge of Dwarf magical secrets, such as how to reveal faded or invisible inscriptions. » — DPG 21 l.15

> « By convention, a Runesmith's Apprentice must demonstrate encyclopaedic knowledge of their craft before they are allowed to actually forge their first rune. Unlike most Lore Specialisations, runelore cannot be learned from books. The Runesmiths Guild are forever paranoid that their secrets will fall into unworthy hands, so pass on their lore directly via oral tradition. » — DPG 21 l.17

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainessavoir-runes)

---

## Canon des Barbe-de-Bronze

**Source :** LSS 32 l.41-43

> « Should a Character commission a cannon from the Bronzebeards, it will possess the following qualities in addition to those normally possessed by a Dwarf cannon (**Dwarf Player's Guide** page 99): *Durable 2, Fine 2*. The cannon also suffers no penalties to hit targets at Long or Extreme Range. The asking price for such an engine of destruction is 1,000 GC. » — LSS 32 l.43

Le « Field Cannon » du *Dwarf Player’s Guide* (DPG 27) en donne le profil de base.

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainescanon-des-barbe-de-bronze)

---

## Engloutisseur (Ogre Gorger)

**Source :** LSS 53 l.3-37

> « | 6 | 30 | – | 55 | 55 | 20 | 35 | 15 | 15 | 30 | 5 | 46 | » — LSS 53 l.27

> « **Traits:** Bite +8, Dark Vision, *Hardy*, Hungry, Immunity to Psychology, Infected, Infestation, Size (Large), Tracker, Weapon (Claws) +9 (Impale) **Options:** Fury, Mutation, Painless, Territorial, Wallcrawler » — LSS 53 l.29

> « **Skills:** Athletics 50, Climb 75, Dodge 45, Endurance 85, Intimidate 75, Intuition 40, Melee (Brawling) 50, Outdoor Survival 40, Perception 45, Stealth (Underground) 55, Track 50 » — LSS 53 l.31

> « **Talents:** Acute Sense (Hearing, Smell, Taste), Catfall, Contortionist, Enclosed Fighter, Implacable 2, Shadow, Strider (Rocky), Tenacious, Tunnel Rat » — LSS 53 l.33

> « **Distendable Jaws:** Gorgers may distend their jaws in the same way snakes do to swallow larger prey. Should a Gorger wish to employ their jaws in this way, their Bite Attack benefits from the *Entangling* Quality. » — LSS 53 l.35

> « **Replaceable Teeth:** Should a Gorger lose teeth to a Critical Wound or disease, they will grow back in 1d10 days. » — LSS 53 l.37

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesengloutisseur-ogre-gorger)

---

## Dragon de magma et son feu de soufre

**Source :** LSS 54 l.3-33

> « Magma Dragons are rare monsters of the Dark Lands, but the volcanoes of the Worlds Edge Mountains could make a suitable home for one where they to be driven from their territories. » — LSS 54 l.5

> « | 6 | 65 | 60 | 65 | 75 | 60 | 25 | 15 | 45 | 85 | 15 | 112 | » — LSS 54 l.17

> « **Traits:** Armour 6 (13), Bite +10, Breath +17 (Brimstone Fire), Flight 80, Grim 3, Immunity (Fire, Smoke), Night Vision, Size (Enormous), Tail +9, Weapon (Obsidian Claws) +10 (Hack, Penetrating) **Options:** Magical, Mental Corruption, Size (Monstrous), Spellcaster (Fire) » — LSS 54 l.19

> « **Breath (Brimstone Fire):** Magma Dragons breathe a sulphurous, poisoned flame that inflicts horrific injuries and is said to be the most powerful of all Dragons' deadly exhalations, blinding and burning the great beasts that are often their prey. » — LSS 54 l.29

> « By spending 2 Advantage, a Magma Dragon they can activate their *Breath* as a Free Attack. Choose 1 target they can see within 20 + TB yards. The Magma Dragon makes an **Opposed Ballistic Skill/Dodge** Test against all creatures within SB yards of that target (the Magma Dragon's single roll Opposed by each individual target). Losing targets take Damage equal to the attack's rating, ignoring Armour, and gain an *Ablaze* Condition, a *Blinded* Condition, and two *Poisoned* Conditions. » — LSS 54 l.31

> « The Magma Dragon is immune to their own *Breath*. This attack is magical. » — LSS 54 l.33

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesdragon-de-magma-et-son-feu-de-soufre)

---

## Idole sauvage de Gork (ou Mork) et son Rituel

**Source :** LSS 55 l.3-59

> « | 6 | 45 | – | 70 | 65 | 20 | 10 | – | – | – | – | 52 | » — LSS 55 l.17

> « **Traits:** Armour 4 (10), Construct, Die Hard, Infected, Painless, Size (Large), Stupid (assume an *Intelligence* of 50 for the purpose of testing for stupidity), Unstable, Weapon (Fists) +11 (Pummel) » — LSS 55 l.19

> « **Options:** Size (Enormous, Monstrous) » — LSS 55 l.21

Le Rituel « Rouse Idol of Gork (or Mork) » s’apprend pour 0 PX (LSS 55 l.29-33) :

> « Of course, getting to an Orc or Goblin shaman before they complete such a ritual could make for a tense scenario. » — LSS 55 l.27

> « **CN:** 100 **Type:** Waaagh! Magic » — LSS 55 l.31

> « **Conditions:** The spellcaster requires an inanimate idol of Gork (or Mork) of suitable size and mass. » — LSS 55 l.37

> « **Sacrifices:** Each Round of Channelling, the spellcaster must make an **Average (+20) Endurance** Test or permanently lose a point of either *Strength* or *Toughness*. **Consequences:** The ritual fails. » — LSS 55 l.39

> « If the ritual is successful, a Rogue Idol of Gork (or Mork) of *Size (Large)* is created. » — LSS 55 l.41

> « If the shaman is attempting to create a Rogue Idol of *Size (Enormous),* the CN is raised to 200. If the shaman is attempting to create a Rogue Idol of Size *(Monstrous)*, the CN is raised to 400. » — LSS 55 l.43

> « The Rogue Idol behaves much like an Orc would behave if he found himself to be 12 feet tall and made of solid rock. It will probably prefer to take out its aggression on nearby Dwarfs, Humans, and Skaven, but may occasionally attack nearby Orcs and Goblins if they are in the way. It may prefer to smash up inanimate objects than kill hostile enemies. This errant behaviour is in addition to the effects of the Idol's *Stupid* Trait. » — LSS 55 l.45

> « The shaman who awakened the Idol can attempt to guide it by taking a **Challenging (+0) Leadership** Test each Round. If the Test is a success, the Idol will behave according to the shaman's whim. Otherwise, it will behave as it pleases. » — LSS 55 l.47

> « If the shaman who created the Idol dies, roll on the table below to see what happens to the Idol. » — LSS 55 l.49

> « | 1–2 | **Destroyed:** The Idol collapses into a pile of inert rock and detritus. | » — LSS 55 l.55

> « | 3–4 | **Idol of Gork (or Mork):** The Rogue Idol calmly sits down and reassumes the shape of an effigy of an Orc god. If a shaman decides to use it to create a Rogue Idol in the future, the CN of any *Rouse Idol of Gork (or Mork)* ritual is halved. | » — LSS 55 l.56

> « | 5–6 | **Temporary Rampage:** The Rogue Idol continues to rampage for 1d10 days before sitting down as per the *Idol of Gork (or Mork)* result above. | » — LSS 55 l.57

> « | 7–8 | **Persistent Rampage:** The Rogue Idol continues to rampage for 1d10 months before sitting down as per the *Idol of Gork (or Mork)* result above. | » — LSS 55 l.58

> « | 9–10 | **Possessed:** The spirit of the dead shaman inhabits the Idol. The Idol gains the *Intelligence* and *Willpower* of the shaman, who directs it as he wills. The Idol may not use any of the shaman’s other abilities; controlling the effigy requires all the shaman’s focus and he is likely driven mad by the effort, but it now acts with a greater degree of purpose. | » — LSS 55 l.59

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesidole-sauvage-de-gork-ou-mork-et-son-rituel)

---

## Maladies du Clan Morbidus

**Source :** LSS 61 l.95-113

### Règle

#### Autres maladies › Fièvre du ventre noir

- **Contraction** : Test de Résistance Intermédiaire (+0), après avoir bu de l'eau infectée. (LSS 61 l.103)
- **Incubation** : 1d10 jours. (LSS 61 l.103)
- **Durée** : 2d10 jours. (LSS 61 l.103)
- **Symptômes** : *Toxine* (Grave), *Persistant* (Intermédiaire), *Fièvre*, *Malaise*, *Nausée*. (LSS 61 l.103)
- **Presque inconnue** : −3 DR aux Tests pour la reconnaître ou la soigner. La magie et les miracles la guérissent sans malus. (LSS 61 l.101)
- **Une fiole** reste active 13 mois. Versée dans un puits, elle l'infecte pour 6 mois. (LSS 61 l.97)

#### Autres maladies › Poumon écumant

- **Contraction** : Test de Résistance Accessible (+20), au contact d'un malade, ou à chaque heure près de quelqu'un qui tousse. (LSS 61 l.111)
- **Incubation** : 1d10 jours. (LSS 61 l.111)
- **Durée** : 1d10 + 7 jours. (LSS 61 l.111)
- **Symptômes** : *Toux et éternuements*, *Persistant* (Intermédiaire), *Malaise*, *Blessé*. Un skaven n'a pas *Blessé*. (LSS 61 l.113, LSS 61 l.109)
- **Une seule fois** : qui l'a eu ne l'attrape plus. (LSS 61 l.113)

### Preuves

**Blackbelly Fever** (LSS 61 l.95-103) :

> « A dangerous and debilitating disease concocted in the laboratories of Clan Morbidus and (fortunately) unknown to occur unless their secret pathogens and reagents are employed. Vials of Blackbelly Fever remain potent for 13 months before the concoction breaks down into harmless (but noisome) sludge. Added to a water source such as a pond or well, the disease flourishes briefly, making all water from the source dangerous to drink for the following 6 months. » — LSS 61 l.97

> « As a disease known only to Clan Morbidus, healers are unfamiliar with it. Any Tests made to identify the malady or treat it or its symptoms suffer from –3 SL. This penalty does not apply to spells or Miracles that cure disease. » — LSS 61 l.101

> « **Contraction:** If you fail a **Challenging (+0) Endurance** Test after drinking infected water **Incubation:** 1d10 days **Duration:** 2d10 days **Symptoms:** Blight (Severe), Lingering (Challenging), Fever, Malaise, Nausea » — LSS 61 l.103

**Foaming Lungrot** (LSS 61 l.105-113) :

> « The disease affects Skaven (and rats) as well as their enemies — though to a lesser extent. Skaven suffering the disease do not suffer the *Wounded* Symptom, but they do suffer the *Coughs and Sneezes* and *Malaise* Symptoms. » — LSS 61 l.109

> « **Contraction:** If you fail an **Average (+20) Endurance** Test when contact is made with an infected individual or fail the same Test when an infected individual coughs or sneezes in your immediate vicinity (one Test per hour of exposure) **Incubation:** 1d10 days **Duration:** 1d10 + 7 days » — LSS 61 l.111

> « **Symptoms:** Coughs and Sneezes, Lingering (Challenging), Malaise, Wounded **Permanent:** Once the disease is contracted, you become immune to catching it again. » — LSS 61 l.113

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesmaladies-du-clan-morbidus)

---
