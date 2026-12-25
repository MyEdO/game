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
- [Activité : concocter du feu-dragon](#activité--concocter-du-feu-dragon)
- [Activité : jurer un serment](#activité--jurer-un-serment)
- [Bière de brassin : force et particularités](#bière-de-brassin--force-et-particularités)
- [Activité : prononcer le Serment de Tueur](#activité--prononcer-le-serment-de-tueur)
- [Humeur des Nains (table 1d10)](#humeur-des-nains-table-1d10)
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

**Lecture retenue**, pour les Rancunes : *A Grudge to Bear* donne une place de plus au carnet du héros, que le joueur remplit d'une Rancune ordinaire de la campagne. *Personal Satisfaction* règle la plus ancienne Rancune en cours du héros, jamais une de sang ; *Ancestral Satisfaction* règle la plus ancienne, de sang ou non, chez tous ceux qui la portent (`LSS 41 l.73`, `LSS 41 l.105`, `LSS 41 l.133`, maison).

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesevenements-de-karak-table-1d100)

---

## Activité : concocter du feu-dragon

**Source :** LSS 42 l.75-79

> « Drakefire is an alchemical liquid, created by the Engineers Guild as a weapon for the irondrake corps. When discharged from a firearm, it lances forward as a bolt of energy ignited by the air and punches clean through enemy armour. Suffice to say, such a volatile substance can be dangerous to mix safely. » — LSS 42 l.77

> « To *Concoct Drakefire*, you require chemical ingredients worth 2/– (*Common* Availability), and either access to a laboratory or the *Concoct* Talent (**WFRP**, page 135). Make a **Challenging (+0) Trade (Alchemist** or **Engineer)** Test. If you succeed, you produce enough drakefire for 12 + SL shots. If you Fumble, the mixture explodes — you take 1d10 + 4 Damage to a random location, and are probably looking at some expensive laboratory repairs. » — LSS 42 l.79

Le Guide du joueur nain le vend aussi tout prêt, douze tirs à la fois (DPG 25 l.41) :

> « For ease of use, the effects that ammunition have on the Range, Damage, Qualities, and Flaws of ranged weapons have been included in the weapon profiles listed in this chapter. When replacing spent ammunition for personal weapons, Dwarfs can buy 12 bullets and powder for 3/3, and 12 crossbow bolts for 5/- (both have Common Availability). 12 shots of Drakefire can either be purchased for 1GC (Rare Availability), or concocted as an Endeavour. » — DPG 25 l.41

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesactivite-concocter-du-feu-dragon)

---

## Activité : jurer un serment

**Source :** LSS 42 l.112-120

| Point | Règle | Réf |
|---|---|---|
| Condition | le groupe suit les Rancunes de groupe, pas les Ambitions de groupe | LSS 42 l.116 |
| Prise | tous les Personnages du groupe la choisissent pendant le même intermède | LSS 42 l.116 |
| Effet | une Rancune de groupe de plus, de sang ou non, aux avantages ordinaires | LSS 42 l.118 |
| Contenu | les griefs d'un PNJ présent, qui accepte le service du groupe, ou l'affaire laissée par un mort | LSS 42 l.120 |

**Lecture retenue** : le serment lie tous les Nains du groupe, seuls à qui l'Activité s'offre (maison). Juré par une partie d'entre eux avant la fin de l'intermède, il est à refaire.

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesactivite-jurer-un-serment)

## Bière de brassin : force et particularités

**Source :** LSS 42 l.46-73

Un brassin se fait pour soi ; un brasseur nain qui vend le sien passe par l’Activité *Revenus* (LSS 42 l.48). Sa force se choisit au brassage : c’est la Difficulté du Test de Résistance à l’alcool de qui le boit. Aucun Nain qui se respecte ne brasse en dessous d’Intermédiaire (+0), et Difficile (−20) n’a rien de rare (LSS 42 l.50).

Le brasser est une Activité d'interlude : 6 sous d'ingrédients, une brasserie et des outils de brasseur, un Test étendu de 5 DR, un Test de **Métier (Brasseur) Accessible (+20)** par Activité (LSS 42 l.50). Chaque particularité change les DR à réunir, 1 au moins (LSS 42 l.56).

Un brassin a trois particularités au plus (LSS 42 l.56). Un enrichissement joue au Test réussi (LSS 42 l.54), un baume allège l’échec (LSS 42 l.55), un effet secondaire complique la vie du buveur (LSS 42 l.56).

| Particularité | Effet | DR | Réf |
|---|---|---|---|
| Exaltante | Test réussi : les Tests de Calme s’inversent pendant 1 + DR heures | +2 | LSS 42 l.63 |
| Réparatrice | Test réussi : deux fois le Bonus d’Endurance en Blessures | +4 | LSS 42 l.64 |
| Fortifiante | Test réussi : Bonus d’Endurance doublé contre la première attaque qui touche, dans les 1 + DR heures ; une chope de plus vaut une attaque de plus | +6 | LSS 42 l.65 |
| Vivifiante | Aucun malus de CC ni d’Agilité ; « la pièce tourne » ignoré au Tableau d’Ivresse | +2 | LSS 42 l.67 |
| Stabilisante | Aucun malus de CT ni de Dextérité ; « tous vous prendre un par un » ignoré | +2 | LSS 42 l.68 |
| Clémente | +20 aux Tests qui fixent la durée de l’ivresse et de la gueule de bois | +4 | LSS 42 l.69 |
| Punitive | Malus de Caractéristique doublés, plafond −30 ; moitié du Bonus d’Endurance pour devenir Ivre | −4 | LSS 42 l.71 |
| Indigeste | Test raté : 4 Blessures, sans Endurance ni armure | −4 | LSS 42 l.72 |
| Ruineuse | L’Exténué de la gueule de bois dure 5 − DR jours, non des heures | −4 | LSS 42 l.73 |

**Lecture retenue** : un brassin donne huit pintes, dont les ingrédients valent le quart du prix (LDB 23 l.76), au prix de la bière du Livre de base, et ne se revend pas (l.48) ; la brasserie est l'atelier du lieu ; la force va d'Intermédiaire (+0) à Très difficile (−30), sans DR de plus (maison).

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesbiere-de-brassin-force-et-particularites)

---

## Activité : prononcer le Serment de Tueur

**Source :** LSS 42 l.122-128

> « When you choose this Endeavour, you spend the week severing your links to clan and kin, resolving all outstanding business, shedding your worldly possessions, and dedicating yourself to the path of redemption by way of glorious doom. » — LSS 42 l.126

> « At the end of the week, you change to level 1 of the Slayer Career (**WFRP**, page 114), becoming a Troll Slayer. This costs 0 XP, even if you are from a different Class, or have failed to complete your Career. If your GM permits you to enter the Slayer Career at a higher Career level — either using the normal Career Path for a Slayer, or the alternate Slayer Career levels in the **Dwarf Player's Guide**, page 58 — this transition costs 100 XP instead. » — LSS 42 l.128

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-nainesactivite-prononcer-le-serment-de-tueur)

---

## Humeur des Nains (table 1d10)

**Source :** LSS 48 l.39-48

Entre deux aventures, après les Événements, 1d10 dit l'humeur des Nains du lieu, plus ou moins 2 au plus selon que le groupe a satisfait ou non leur honneur. Elle dure jusqu'à la fin de la prochaine aventure (LSS 48 l.39).

| 1d10 | Humeur | Effet | Réf |
|---|---|---|---|
| −1 | *A Grudge Too Far* | −10 aux Tests sociaux envers les Nains du lieu ; un PNJ connu du groupe se fait Tueur | LSS 48 l.45 |
| 0-2 | *Angry* | −5 aux Tests sociaux envers les Nains du lieu | LSS 48 l.46 |
| 3-9 | *Grumbling* | aucun | LSS 48 l.47 |
| 10-12 | *Satisfied* | +5 en Sociabilité aux Nains du lieu ; +1 Point de Chance au maximum de chaque Personnage | LSS 48 l.48 |

**Lecture retenue** : la règle est optionnelle, active par défaut, et se tire dans un lieu que tiennent les Royaumes nains. Chaque Rancune réglée depuis le dernier intermède ajoute un point au dé, chaque Rancune perdue en retire un, dans la limite de deux ; le malus vaut, pendant la prochaine aventure, sur tout Test de Sociabilité dont l'interlocuteur est dit Nain (`vsGroups`) (maison). Le PNJ qui se fait Tueur et les +5 en Sociabilité des Nains du lieu restent au récit, sans effet chiffré (maison).

**Implémente :** [État calculé](../implemente.generated.md#4eforteresses-naineshumeur-des-nains-table-1d10)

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
