# Atlas RAW — Magie (règles)

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Rédigé pour #7377 ; chaque citation est recopiée de `Source/` par script. Le champ **Implémente** est un lien manuscrit vers
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

Cette fiche couvre, en entier, six chapitres du CRB : `068 - Magic.md` et `069 - The Aethyr.md` (cadre), `070 - Magic Rules.md` (Casting Test, Channelling, Overcasting, tables de Miscast, dissipation, Petty Spells et Arcane Spells), `071 - Colour Magic.md` (huit Lores), `072 - Witch Magic.md` (Hedgecraft, Witchcraft) et `074 - Chaos Magic.md` (Nurgle, Slaanesh, Tzeentch). Chaque Sort y a sa rubrique (plage de lignes, folio, CN, en-tête) ; le texte de son effet se lit au `Source/`. Restent à extraire, portés par #1825 : `073 - Dark Magic.md`, `074 - Chaos Magic.md` et les Talents de magie (`CRB 021`, aire `talents`).

Le jeu n'a pas de MJ (AGENTS.md, règle 7) : chaque endroit où le texte s'en remet au GM est marqué **[au MJ]** ; aucun arbitrage de ces renvois n'est consigné dans cette fiche.

## Sommaire

- [MAGIC — cadre : la magie dans l'Empire](#magic--cadre--la-magie-dans-lempire)
- [THE AETHYR — les Vents de Magie](#the-aethyr--les-vents-de-magie)
- [THE EIGHT LORES — Vents, couleurs et Ordres](#the-eight-lores--vents-couleurs-et-ordres)
- [ELVEN MAGIC, DARK MAGIC, WARPSTONE et OTHER LORES — cadre](#elven-magic-dark-magic-warpstone-et-other-lores--cadre)
- [CASTING TEST — le Test d'incantation](#casting-test--le-test-dincantation)
- [Critical Casting — le double réussi](#critical-casting--le-double-réussi)
- [Fumbled Casting — le double raté](#fumbled-casting--le-double-raté)
- [Duration — durée d'un Sort](#duration--durée-dun-sort)
- [Magic Missiles — les projectiles magiques](#magic-missiles--les-projectiles-magiques)
- [Touch Spells in Combat — Sorts de contact](#touch-spells-in-combat--sorts-de-contact)
- [Ingredients — les ingrédients](#ingredients--les-ingrédients)
- [Spellcasting Limitations — parole, non-cumul, ligne de vue](#spellcasting-limitations--parole-non-cumul-ligne-de-vue)
- [Channelling — la réserve de SL](#channelling--la-réserve-de-sl)
- [Critical and Fumbled Channelling — double et interruption](#critical-and-fumbled-channelling--double-et-interruption)
- [Second Sight et TYPES OF MAGIC IN THE OLD WORLD — où les Vents se rassemblent](#second-sight-et-types-of-magic-in-the-old-world--où-les-vents-se-rassemblent)
- [Overcasting — dépenser le surplus de SL](#overcasting--dépenser-le-surplus-de-sl)
- [Spells — quatre familles et mémorisation](#spells--quatre-familles-et-mémorisation)
- [Grimoires — lancer depuis le livre](#grimoires--lancer-depuis-le-livre)
- [Malignant Influences — sous une influence corruptrice](#malignant-influences--sous-une-influence-corruptrice)
- [Using Warpstone — la malepierre comme carburant](#using-warpstone--la-malepierre-comme-carburant)
- [Armour Repels the Winds — l'armure du lanceur](#armour-repels-the-winds--larmure-du-lanceur)
- [Dispelling — contre-sort et Sorts durables](#dispelling--contre-sort-et-sorts-durables)
- [Multiple Arcane Lores — plusieurs Lores](#multiple-arcane-lores--plusieurs-lores)
- [MINOR MISCAST TABLE — table d100](#minor-miscast-table--table-d100)
- [MAJOR MISCAST TABLE — table d100](#major-miscast-table--table-d100)
- [Petty Spells — règles et index des 25 Sorts](#petty-spells--règles-et-index-des-25-sorts)
- [Arcane Spells — règles et index des 24 Sorts](#arcane-spells--règles-et-index-des-24-sorts)
- [Lore of Beasts — attribut, ingrédients et Sorts](#lore-of-beasts--attribut-ingrédients-et-sorts)
- [Lore of Death — attribut, ingrédients et Sorts](#lore-of-death--attribut-ingrédients-et-sorts)
- [Lore of Fire — attribut, ingrédients et Sorts](#lore-of-fire--attribut-ingrédients-et-sorts)
- [Lore of Heavens — attribut, ingrédients et Sorts](#lore-of-heavens--attribut-ingrédients-et-sorts)
- [Lore of Life — attribut, ingrédients et Sorts](#lore-of-life--attribut-ingrédients-et-sorts)
- [Lore of Light — attribut, ingrédients et Sorts](#lore-of-light--attribut-ingrédients-et-sorts)
- [Lore of Metal — attribut, ingrédients et Sorts](#lore-of-metal--attribut-ingrédients-et-sorts)
- [Lore of Shadows — attribut, ingrédients et Sorts](#lore-of-shadows--attribut-ingrédients-et-sorts)
- [Lore of Hedgecraft — attribut, ingrédients et Sorts](#lore-of-hedgecraft--attribut-ingrédients-et-sorts)
- [Lore of Witchcraft — attribut, ingrédients et Sorts](#lore-of-witchcraft--attribut-ingrédients-et-sorts)
- [Lores of Daemonology et Necromancy — Sorts](#lores-of-daemonology-et-necromancy--sorts)
- [Lore of Nurgle — attribut et Sorts](#lore-of-nurgle--attribut-et-sorts)
- [Lore of Slaanesh — attribut et Sorts](#lore-of-slaanesh--attribut-et-sorts)
- [Lore of Tzeentch — attribut et Sorts](#lore-of-tzeentch--attribut-et-sorts)
- [Dark Magic — corruption, complications et pactes](#dark-magic--corruption-complications-et-pactes)

---

## MAGIC — cadre : la magie dans l'Empire

> « Magical abilities mark you out as a figure of terror and awe in the Empire. Up until 2304 IC and the establishment of the Colleges of Magic in Altdorf, those able to wield magic were reviled and outlawed. Nowadays the rulers of the Empire accept that, under the tutelage of the elves, human wizards have developed eight magical traditions that are relatively safe to learn. Even so, spellcasters within the Empire must either earn a licence at the Colleges of Magic, refrain from casting spells, or hope no one notices their illicit activity. Even licensed wizards are generally feared and avoided; legal status has done little to reduce the superstitious dread of the common folk. » — `CRB 068 l.9`

> « The very source of magic is unstable, and even the most experienced spellcaster can lose focus, resulting in dangerous accidents and unexpected side effects. » — `CRB 068 l.11`

Un lanceur de sorts a sa licence d'un Collège, s'abstient, ou se cache. Même licencié, il est craint et évité. Ce chapitre ne porte aucune mécanique.

## THE AETHYR — les Vents de Magie

> « Scholars of magic derive their learning from the elves, who explained that the source of all magical power is the Aethyr. This infinite dimension, said to be the spawning ground of daemons and spirits, exists beyond the physical world. The elves taught that far to the north of the Empire, a great ragged wound was torn through the fabric of the world to the Aethyr, and it bleeds raw magic. These roiling energies — known as the Winds of Magic — blow throughout the world, gathering and eddying in great, heavenly whorls, only to rain down and permeate the land and the creatures dwelling upon it. It is these powerful Winds that wizards and witches use to fuel their spells. » — `CRB 069 l.5`

> « The Colleges of Magic state this creates eight discrete Winds referred to by colour, each with its own character and strengths. » — `CRB 069 l.9`

> « The elves directed (as a condition of their tuition) that human spellcasters should each only use a single Wind of Magic. They argued that while it is possible to cast spells by drawing from multiple Winds, to do so would be too risky a proposition for limited and corruptible human minds. This wisdom has been adopted by the Colleges, and each specialises in a single Colour. » — `CRB 069 l.13`

> « Witches outside the College system ignore these restrictions and use whatever Winds their spells require, freely accepting the greater risks involved. » — `CRB 069 l.15`

L'Aethyr est la source de toute magie ; elle souffle du nord et se divise en huit Vents de couleur. Peu d'humains perçoivent les Vents, la plupart des elfes y sont sensibles, les nains sont en partie immunisés et n'ont aucun lanceur connu, les halflings y sont indifférents (`CRB 069 l.11`). Un humain des Collèges ne se sert que d'un Vent ; les sorcières hors Collège prennent ceux qu'il leur faut. D'autres traditions existent hors de la Colour Magic (`CRB 069 l.17`), et les savants ne s'accordent pas sur la nature de l'Aethyr (`CRB 069 l.19-23`).

**The Languages of Magick** :

> « The Winds of Magic may blow through all things incessantly, but they are relatively harmless until harnessed by arcane languages collectively called Magick. » — `CRB 069 l.27`

Les Collèges enseignent la *Lingua Praestantia*, simplification de l'*Anoqeyån* des elfes ; beaucoup de sorcières se forgent leur propre langue (`CRB 069 l.27`).

## THE EIGHT LORES — Vents, couleurs et Ordres

> « Each of the eight Winds of Magic has an associated lore, a body of spells and knowledge its adepts use. » — `CRB 069 l.31`

| Lore | Vent | Couleur | Ordre et adeptes | Réf |
|---|---|---|---|---|
| Light | *Hysh* | White | Light Order, hierophants | `CRB 069 l.33-39` |
| Metal | *Chamon* | Gold | Gold Order, alchemists | `CRB 069 l.41-45` |
| Life | *Ghyran* | Jade | Jade Order, druids | `CRB 069 l.47-51` |
| Heavens | *Azyr* | Blue | Celestial Order, astromancers | `CRB 069 l.53-57` |
| Shadows | *Ulgu* | Grey | Grey Order, grey guardians | `CRB 069 l.59-63` |
| Death | *Shyish* | Purple | Amethyst Order | `CRB 069 l.65-69` |
| Fire | *Aqshy* | Red | Bright Order, pyromancers | `CRB 069 l.71-75` |
| Beasts | *Ghur* | Amber | Amber Order, shamans | `CRB 069 l.77-81` |

Chaque Collège étudie un seul Lore. La couleur est celle du chapitre 069 ; le chapitre 071 dit aussi « the Bright Wind of *Aqshy* » (`CRB 071 l.143`).

## ELVEN MAGIC, DARK MAGIC, WARPSTONE et OTHER LORES — cadre

> « High elven mages train in all of the eight Winds as part of their apprenticeships, before the most promising move on to study High Magic: *Qhaysh*, the Silver Wind. » — `CRB 069 l.85`

> « *Dhar*, known commonly as Dark Magic, is a much more dangerous method of casting spells using multiple Winds, achieved by blending them together into the Black Wind of Magic. » — `CRB 069 l.91`

> « Warpstone, also known as wyrdstone, is a rare and dangerous substance, usually manifesting as a rock, hard, sharp, and faceted as knapped flint, and dark in colour, but with an eerie greenish glow. » — `CRB 069 l.97`

> « Those who have direct contact with warpstone risk illness, madness, and mutation, and anyone who ingests so much as a pinch of the stuff dooms themselves to catastrophic warping of body and mind. » — `CRB 069 l.99`

- **Elven Magic** : les hauts elfes apprennent les huit Vents puis, pour les meilleurs, *Qhaysh* ; les elfes sylvains préfèrent les Vents Jade et Ambre (`CRB 069 l.83-87`).
- **Dark Magic** : *Dhar* mêle les Vents sans la sûreté de *Qhaysh*, et corrompt qui le canalise longtemps ; concentré, il se cristallise en malepierre (`CRB 069 l.89-93`).
- **Warpstone** : source d'énergie prisée des skavens et des adeptes du Chaos, au contact corrupteur (`CRB 069 l.95-101`). Sa règle de jeu : [Using Warpstone](#using-warpstone--la-malepierre-comme-carburant).
- **Other Lores** : *Hedgecraft* et *Witchcraft*, punis de mort (`CRB 069 l.103-115`). Leurs Sorts : [Hedgecraft](#lore-of-hedgecraft--attribut-ingrédients-et-sorts), [Witchcraft](#lore-of-witchcraft--attribut-ingrédients-et-sorts).

## CASTING TEST — le Test d'incantation

### Règle

#### Le sort › Lancer

**Lancer un sort.** Test de Langue (Magick). Réussi avec un DR au moins égal au Niveau d'Incantation (NI) du sort, il part. Sinon, rien ne se passe. (CRB 070 l.7, CRB 070 l.9)

**Il te faut.** Pouvoir parler ou chanter, et voir ta cible, sauf si le sort dit le contraire. Si ta voix est gênée, le Test est plus difficile d'un cran. (CRB 070 l.49, CRB 070 l.53)

**Projectile magique.** Dégâts du sort + Bonus de Force Mentale − Bonus d'Endurance − armure. Inverse les chiffres de ton jet pour savoir où il touche. Le DR ne compte pas : c'est la Surincantation qui augmente les Dégâts. (CRB 070 l.31, CRB 070 l.77)

**Sort de contact, sur une cible qui refuse.** Puis Test opposé : ton Corps à corps (Bagarre) ou ton Escamotage contre son Corps à corps ou son Esquive. Gagné, tu la touches. Un Projectile magique frappe à l'endroit que donne ce Test, chiffres inversés. (CRB 070 l.35)

**Bâton enchanté.** Il touche à ta place, avec son Allonge : prends la Compétence de Corps à corps qui lui va, comme Armes d'hast. Il ne fait pas de Dégâts de plus. (CRB 070 l.37)

**Il dure.** Tu ne peux pas l'arrêter avant la fin de sa Durée, sauf en le dissipant. Pour qu'il dure moins, dis-le en le lançant. (CRB 070 l.27)

**Plusieurs sorts sur la même cible.** Leurs effets ne s'additionnent pas : seuls comptent le meilleur bonus et le pire malus. (CRB 070 l.51)

#### Ce qui aide ou gêne › Ta tenue

**Une armure en métal ou en cuir.** −1 DR à l'Incantation et à la Focalisation par Point d'Armure, sur ta localisation la mieux protégée. Le Domaine du Métal ignore le métal, celui des Bêtes ignore le cuir. L'armure que donne un sort ne gêne pas son propre Vent. (CRB 070 l.143)

**Sorcier du Chaos.** Il porte une armure du Chaos sans malus. (CRB 070 l.145)

#### Ce qui aide ou gêne › Un composant

**Le sacrifier.** Annonce-le avant le Test. Une Imparfaite Majeure devient Mineure, une Mineure n'a pas d'effet. Il est consumé dans tous les cas. (CRB 070 l.43, CRB 070 l.45)

**L'acheter.** La moitié du NI en pistoles, et pour un seul sort ; 10 sous pour un sort de NI 0. (CRB 070 l.45)

#### Ce qui aide ou gêne › La malepierre

**S'en servir pour lancer ou focaliser.** Ton DR est doublé, mais elle compte comme une Influence corruptrice. (CRB 070 l.133)

**Elle s'use.** Un gramme disparaît pour 20 DR donnés. (CRB 070 l.135)

**Les skavens.** −4 DR à l'Incantation et à la Focalisation s'ils n'en ont pas. Pour les plus grands prophètes gris, elle n'est pas une Influence corruptrice. (CRB 070 l.139)

#### Ce qui aide ou gêne › Où souffle ton Vent

**Tu focalises là où il se rassemble.** Avantage au Test de Focalisation. (CRB 070 l.71)

| Vent | Domaine | Où il se rassemble |
|---|---|---|
| Aqshy | Feu | Lieux chauds, grands feux, lieux de colère |
| Azyr | Cieux | Hauteurs, sommets, hautes tours |
| Chamon | Métal | Riches mines, cratères de météorite, grandes forges |
| Ghur | Bêtes | Lieux sauvages, tanières |
| Ghyran | Vie | Nature sauvage, jungles, rivières rapides |
| Hysh | Lumière | Plaines venteuses pleines de lumière, sommets |
| Shyish | Mort | Champs de bataille, cimetières, tertres |
| Ulgu | Ombres | Landes brumeuses, forêts sombres, grottes |
| Dhar | Magie noire | Champs de bataille récents, ruines, lieux profanés |
| Qhaysh | Haute magie elfique | Là où les huit Vents se mêlent |
| Magick | Sorcellerie, magie naturelle | Partout, rassemblé nulle part |
| Skaven | Magie skaven | La malepierre et ce qu'elle corrompt |
| Waaagh! | Chamans orques et gobelins | Là où assez de peaux-vertes s'assemblent |

(CRB 070 l.97-109)

### Preuves

> « You can cast Spells you have memorised or those you can read from a grimoire (see page 237). To cast a Spell, make a **Challenging (+0 SL) Language (Magick)** Test. » — `CRB 070 l.7`

> « If the Casting Test is successful, compare the SL to the Casting Number (CN) of the Spell. If the SL is equal to or greater than the CN, you cast the Spell as explained in the Spell description. If not, the Spell fails. » — `CRB 070 l.9`

On lance un Sort mémorisé ou lu dans un [grimoire](#grimoires--lancer-depuis-le-livre) par un Test de Language (Magick) Challenging (+0 SL). Il part si le Test réussit **et** si le SL atteint le Casting Number (CN) ; sinon il échoue.

**Implémente :** [État calculé](../implemente.generated.md#5emagiecasting-test-le-test-d-incantation)

## Critical Casting — le double réussi

### Règle

#### Quand ça tourne mal › Un double aux dés

**Double réussi.** Incantation critique : lance sur les Imparfaites Mineures. Puis choisis : une Blessure critique en plus des Dégâts, là où le sort touche, ou au corps ; ou le sort part, et le chiffre des dizaines de ton jet s'ajoute à ton DR pour la Surincantation ; ou il ne peut pas être Dissipé. Rien de tout cela pour un Sort mineur. (CRB 070 l.13, CRB 070 l.15-17, CRB 070 l.19)

**Double raté.** Lance sur les Imparfaites Mineures. Les DR de ta Focalisation n'y changent rien. (CRB 070 l.23)

**Près d'une Influence corruptrice.** Chaque fois que tu devrais lancer sur les Imparfaites Mineures, lance sur les Majeures. Tu n'es jamais une Influence corruptrice pour toi-même. (CRB 070 l.127, CRB 070 l.129)

### Preuves

> « If you roll doubles on a successful Casting Test, you cause a Critical Casting. Roll on the **Minor Miscast Table** (page 238). Note that the *Instinctive Diction* Talent may help mitigate the risk of Miscasts. If you Critically Cast, you may choose one of the three extra effects: » — `CRB 070 l.13`

> « Critical Damage: If the Spell causes Damage, it also inflicts a Critical Wound to the Hit Location struck (or the Body if none is defined). » — `CRB 070 l.15`

> « Total Power: The Spell is cast. You may add the tens digit of your Casting Test to your SL for the purpose of Overcasting. » — `CRB 070 l.16`

> « Unstoppable Force: The Spell may not be dispelled (see page 237). » — `CRB 070 l.17`

> « Petty Spells do not cause Critical Casting or a Minor Miscast on a Critical. » — `CRB 070 l.19`

Un double réussi fait deux choses : un jet sur la [Minor Miscast Table](#minor-miscast-table--table-d100), et un effet au choix.

- **Critical Damage** : un Sort à Damage inflige en plus une Critical Wound à la localisation touchée, le Corps à défaut (`CRB 070 l.15`). Tables : [`traumatisme.md`](traumatisme.md#critical-wounds--les-deux-voies-et-la-perte-de-wounds-additionnelle).
- **Total Power** : le Sort part, et la dizaine du jet s'ajoute au SL, pour l'Overcasting seulement (`CRB 070 l.16`).
- **Unstoppable Force** : le Sort ne peut pas être dissipé (`CRB 070 l.17`).

Un Petty Spell n'a ni Critical Casting ni Minor Miscast sur un critique (`CRB 070 l.19`).

**Implémente :** [État calculé](../implemente.generated.md#5emagiecritical-casting-le-double-reussi)

## Fumbled Casting — le double raté

> « If you roll doubles on a failed Casting Test, you Fumble the cast. Roll on the Minor Miscast Table. SL gained by channelling may not be used to prevent a fumble. » — `CRB 070 l.23`

Un double raté est un Fumble : jet sur la Minor Miscast Table. La réserve de Channelling n'y change rien. L'exemption des Petty Spells (`CRB 070 l.19`) ne porte que sur le critique.

**Implémente :** [État calculé](../implemente.generated.md#5emagiefumbled-casting-le-double-rate)

## Duration — durée d'un Sort

> « A successfully cast Spell lasts for its Duration. If you wish for a Spell to last for a shorter time than it normally would, you must declare how long the Spell will remain in effect when the Spell is cast. Once the Spell is in effect, it can only be ended before the duration elapses by dispelling it. » — `CRB 070 l.27`

Une durée plus courte se déclare au lancer. Ensuite, seule la [dissipation](#dispelling--contre-sort-et-sorts-durables) y met fin avant terme.

**Implémente :** [État calculé](../implemente.generated.md#5emagieduration-duree-d-un-sort)

## Magic Missiles — les projectiles magiques

> « *Magic missiles* are damage-causing Spells. When a *magic missile* is successfully cast, reverse the dice on the Casting Test to determine where the target is struck using the **Hit Locations** table (page 164). To calculate Damage, add your Willpower Bonus to the Spell's listed Damage. This Damage is reduced by the target's Toughness Bonus and Armour Points as usual. » — `CRB 070 l.31`

Les dés du Casting Test, inversés, donnent la localisation. Damage = celui du Sort + Willpower Bonus, moins Toughness Bonus et Armour Points de la cible. Le SL n'entre pas dans le calcul : il ne compte que par l'[Overcasting](#overcasting--dépenser-le-surplus-de-sl).

**Implémente :** [État calculé](../implemente.generated.md#5emagiemagic-missiles-les-projectiles-magiques)

## Touch Spells in Combat — Sorts de contact

> « Certain Spells require you to touch the target. To touch a creature who does not wish to be touched, make an Opposed Melee (Brawling) or Sleight of Hand Test (generally Opposed by the target's Dodge or Melee Skill) after making a successful Casting Test. If the Spell is a *magic missile*, reverse the Touch Test to determine the Hit Location struck. » — `CRB 070 l.35`

> « Certain magical items, such as enchanted staffs, allow you to benefit from their reach when casting touch Spells. In this case, you may replace Melee (Brawling) or Sleight of Hand with an appropriate Melee Skill, such as Melee (Polearm) in the case of an enchanted staff. This Test is made purely to see if you touch the target with the item. It is not a separate attack that would inflict Damage in addition to the effects of the Spell. » — `CRB 070 l.37`

Toucher qui s'y refuse demande, **après** l'incantation réussie, un Opposed Test de Melee (Brawling) ou de Sleight of Hand, en général contre Dodge ou Melee. Si le Sort est un *magic missile*, la localisation se lit sur ce Test inversé. Un objet comme le bâton enchanté prête sa portée et sa Compétence de mêlée ; ce Test ne vaut pas attaque.

**Implémente :** [État calculé](../implemente.generated.md#5emagietouch-spells-in-combat-sorts-de-contact)

## Ingredients — les ingrédients

> « You may channel your magic through an appropriate ingredient before unleashing your Spell. This protects against Miscasts as the attuned ingredient absorbs the worst of any magical backlash. » — `CRB 070 l.41`

> « To use an ingredient while casting, declare that you are doing so before making the Casting Test. Ingredients reduce Miscast level by one step: reducing a Major Miscast to a Minor one, or reducing a Minor Miscast to no effect. » — `CRB 070 l.43`

> « The ingredient is consumed by the process, even if no Miscast was rolled. Ingredients must be bought for a single Spell and normally cost half the Spell's CN in silver shillings. Ingredients for CN 0 Spells, including Petty Magic Spells, cost 10 pennies. » — `CRB 070 l.45`

L'ingrédient se déclare avant le Casting Test, vaut pour un seul Sort et se consomme toujours. Il baisse le Miscast d'un cran : majeur en mineur, mineur en rien. Prix : la moitié du CN en shillings, 10 pennies au CN 0. *Hedgecraft* et *Witchcraft* ont leurs propres règles.

**Implémente :** [État calculé](../implemente.generated.md#5emagieingredients-les-ingredients)

## Spellcasting Limitations — parole, non-cumul, ligne de vue

> « You must speak or sing to cast Spells. If your voice is inhibited, such as by a gag or coughing fit, the GM should increase the Difficulty of Casting Tests by one step. » — `CRB 070 l.49`

> « When Spells provide bonuses or impose penalties, the best bonus and worst penalty is applied from all Spells that affect the target. They do not stack. » — `CRB 070 l.51`

> « Unless otherwise stated, you must have line of sight to your target. » — `CRB 070 l.53`

- **Parole** : une voix entravée durcit le Casting Test d'un cran **[au MJ]** (« the GM should increase », `CRB 070 l.49`).
- **Non-cumul** : le meilleur bonus et la pire pénalité de Sort s'appliquent (`CRB 070 l.51`).
- **Ligne de vue** : exigée sauf mention contraire (`CRB 070 l.53`).

**Implémente :** [État calculé](../implemente.generated.md#5emagiespellcasting-limitations-parole-non-cumul-ligne-de-vue)

## Channelling — la réserve de SL

### Règle

#### Le sort › Accumuler avant de lancer : la Focalisation

**Focaliser.** Action : Test de Focalisation. Mets les DR de côté. Ils s'ajoutent au DR de ton prochain lancer dans ce Domaine, puis tout est perdu. Si tu fais une pause : Test de Résistance Accessible (+2 DR) à chaque Tour pour les garder. (CRB 070 l.57, CRB 070 l.59)

**Double réussi.** Ajoute ton Bonus de Force Mentale à tes DR. (CRB 070 l.63)

**Double raté.** Tu perds 1d10 DR, puis tu lances sur les Imparfaites Mineures avec +10 par DR perdu. (CRB 070 l.63)

**Tu es blessé, ou tu subis un État.** Test de Calme Difficile (−2 DR). Raté, tu perds 1d10 DR et tu lances sur les Imparfaites Mineures avec +10 par DR perdu. (CRB 070 l.65)

### Preuves

> « You can gather the magical energy needed to cast powerful Spells by channelling. To channel magic, you must decide which Wind of Magic you wish to channel and use your Action to make a **Challenging (+0 SL) Channelling** Test. » — `CRB 070 l.57`

> « Each SL gathered through channelling adds to a pool of power. When you make a Casting Test for a spell of the appropriate Lore, you may add the SL gathered through channelling to the SL of your Casting Test. After making a Casting Test, all gathered power is lost. If you pause Channelling for any reason, you may make an **Average (+2 SL) Endurance** Test each Turn to retain the power — if you fail, the power is lost. » — `CRB 070 l.59`

On canalise **un Vent**, pas un Sort : une Action et un Test de Channelling Challenging (+0 SL). Chaque SL entre dans une réserve, qui s'ajoute au SL d'un Casting Test du Lore correspondant. Tout Casting Test vide la réserve. Une pause demande chaque Turn un Test d'Endurance Average (+2 SL), ou la réserve est perdue.

**Implémente :** [État calculé](../implemente.generated.md#5emagiechannelling-la-reserve-de-sl)

## Critical and Fumbled Channelling — double et interruption

> « Rolling a double on a successful Channelling Test adds an additional Willpower Bonus SL to your pool of power. If you fail and roll doubles, you lose 1d10 SL and then roll on the Minor Miscast Table, adding +10 to the result for each SL of power lost. » — `CRB 070 l.63`

> « If you take damage or suffer a Condition while channelling, you must make a Hard (-2 SL) Cool Test or lose 1d10 SL and roll on the Minor Miscast table, adding +10 per SL as above. » — `CRB 070 l.65`

- **Double réussi** : Willpower Bonus SL de plus dans la réserve. Le texte n'y attache aucun Miscast.
- **Double raté** : 1d10 SL perdus, puis Minor Miscast Table à +10 par SL perdu.
- **Interruption** : tout dégât subi **ou** toute Condition reçue demande un Test de Cool Hard (-2 SL) ; raté, même perte et même jet.

Le débordement au-delà de 00 passe à la table majeure (`CRB 070 l.184`). Le livre ne dit pas si une réserve plus petite que le 1d10 compte les SL jetés ou les SL perdus de fait **[lacune]** ; il écrit « for each SL of power lost ».

**Implémente :** [État calculé](../implemente.generated.md#5emagiecritical-and-fumbled-channelling-double-et-interruption)

## Second Sight et TYPES OF MAGIC IN THE OLD WORLD — où les Vents se rassemblent

### Règle

#### Voir les Vents › La Seconde vue

**Le Talent *Seconde vue* te fait percevoir les Vents de Magie.** (CRB 021 l.570)

### Preuves

> « The *Second Sight* Talent allows you to perceive the Winds of Magic, and may use it to aid you in Perception, Track, or other Skill Tests where traces of the Winds of Magic might provide clues. A Character with the *Second Sight* Talent cannot simply turn it off, even should they wish to. In areas truly saturated by the Winds of Magic, they suffer Disadvantage on Perception Tests to perceive mundane phenomena. » — `CRB 070 l.69`

> « Such places can be a boon to Wizards who know how to draw upon that magic, however. When a Wizard attempts a Channelling Test in an area where that specific type of power has gathered, they gain Advantage on that Test. The table below lists the various lores of magic, and where the associated power tends to gather. » — `CRB 070 l.71`

Le Talent *Second Sight* aide aux Tests où des traces de magie renseignent, et ne s'éteint jamais. Dans un lieu saturé, il donne Disadvantage à la Perception du monde ordinaire. Canaliser un Vent là où il se rassemble donne Advantage au Channelling Test. Quels lieux de la scène comptent est laissé ouvert **[au MJ]**. Advantage et Disadvantage : [`tests.md`](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul).

| Specialisation | Used By | Concentrated In | Réf |
|---|---|---|---|
| Aqshy | Spellcasters who study the Lore of Fire | Hot places, near great fires, sites of fierce anger | `CRB 070 l.97` |
| Azyr | Spellcasters who study the Lore of Heavens | High places, mountain peaks, the top of looming towers | `CRB 070 l.98` |
| Chamon | Spellcasters who study the Lore of Metal | Rich ore mines, meteoric craters, within a mighty forge | `CRB 070 l.99` |
| Dhar | Witches, necromancers, daemonologists, Chaos sorcerers, beastmen bray-shamans | Recent battlefields, ancient ruins, places profaned by dreadful rituals | `CRB 070 l.100` |
| Ghur | Spellcasters who study the Lore of Beasts | The wildest of places and the lairs of beasts | `CRB 070 l.101` |
| Ghyran | Spellcasters who study the Lore of Life | Wild places, jungles, swift streams and rivers | `CRB 070 l.102` |
| Hysh | Spellcasters who study the Lore of Light | Windswept plains dappled in light, mountain peaks | `CRB 070 l.103` |
| Magick | Hedge witches, witches | Diffused throughout the world, not concentrated | `CRB 070 l.104` |
| Qhaysh | High elf mages, Slann mage-priests | Where all eight Winds combine | `CRB 070 l.105` |
| Shyish | Spellcasters who study the Lore of Death | Battlefields, graveyards, cairns, and barrows | `CRB 070 l.106` |
| Skaven | Skaven grey seers and other spellcasters | Within warpstone, and in places corrupted by it | `CRB 070 l.107` |
| Ulgu | Spellcasters who study the Lore of Shadows | Mist shrouded moors, shadowy forests, caves | `CRB 070 l.108` |
| Waaagh! | Orc and goblin shamans | Wherever enough orcs and goblins gather | `CRB 070 l.109` |

Pour la Waaagh, le lieu est la foule : les Orcs, Hobgobelins et paires de Gobelins que compte [`TT 11 l.22`](../4e/magie.md#magie-de-la-waaagh-tt). Dès le premier, le Chaman a l'Advantage au Channelling Test, à la place du +1 DR par tête ; combien font « enough » est laissé ouvert **[au MJ]**, lu au champ `maison` des deux Domaines. L'isolement (`TT 11 l.21`) et le tableau d'Imparfaites (`TT 11 l.23`) valent aussi à la 5e.

**Implémente :** [État calculé](../implemente.generated.md#5emagiesecond-sight-et-types-of-magic-in-the-old-world-ou-les-vents-se-rassemblent)

## Overcasting — dépenser le surplus de SL

### Règle

#### Le sort › Des DR en trop : la Surincantation

**Dépense les DR au-delà du NI.** Au plus ton Bonus d'Intelligence + ton Bonus de Force Mentale. Un sort sur « Vous » ne vise que toi. La portée Contact et les durées Instantanée ou Spéciale ne s'allongent pas, un sort sans Zone n'en gagne pas, et un Sort mineur ne se surincante pas. Les Dégâts ne montent que pour un Projectile magique. (CRB 070 l.75, CRB 070 l.77, CRB 070 l.78, CRB 070 l.79)

| DR | Cibles | Dégâts | Portée | Zone | Durée |
|---|---|---|---|---|---|
| 1 | +1 | +1 | ×2 |  |  |
| 2 | +1 | +2 | ×2 |  | ×2 |
| 3 | +1 | +3 | ×2 | ×2 | ×2 |
| 5 | +2 | +4 | ×3 | ×2 | ×2 |
| 8 | +2 | +5 | ×3 | ×2 | ×3 |
| 13 | +2 | +6 | ×3 | ×2 | ×3 |
| 18 et plus | +3 | +7 | ×4 | ×3 | ×3 |

(CRB 070 l.83-91)

### Preuves

> « If a Casting Test generates SL beyond those required to cast a spell, you can spend the remaining SL on Overcasting. You can spend a number of SL equal to your Intelligence Bonus plus Willpower Bonus in this way. » — `CRB 070 l.75`

> « Overcasting can add additional Range, Area of Effect, Duration, or Targets to the Spell. If the Spell is a *magic missile*, it can also add to the Damage. Spells may have additional options in their descriptions. » — `CRB 070 l.77`

> « Spells with a Range of 'You' only ever target the spellcaster. Spells with a range of 'Touch' or a duration of 'Instant' or 'Special' may not be extended. Spells with no Area of Effect may not have their area increased. » — `CRB 070 l.78`

> « Petty Spells cannot be Overcast. » — `CRB 070 l.79`

Le surplus est le SL au-delà du CN. On en dépense au plus Intelligence Bonus + Willpower Bonus. Il achète Range, AoE, Duration ou Targets, et Damage pour un *magic missile* ; un Sort peut ajouter ses propres options. Restent fixes : la portée « You » ou « Touch », la durée « Instant » ou « Special », l'aire d'un Sort sans AoE, et tout Petty Spell.

**OVERCAST TABLE** (`CRB 070 l.81-91`) :

| SL | Targets | Damage | Range | AoE | Duration | Réf |
|---|---|---|---|---|---|---|
| 1 | +1 | +1 Damage | x 2 | - | - | `CRB 070 l.85` |
| 2 | +1 | +2 Damage | x 2 | - | x 2 | `CRB 070 l.86` |
| 3 | +1 | +3 Damage | x 2 | x 2 | x 2 | `CRB 070 l.87` |
| 5 | +2 | +4 Damage | x 3 | x 2 | x 2 | `CRB 070 l.88` |
| 8 | +2 | +5 Damage | x 3 | x 2 | x 3 | `CRB 070 l.89` |
| 13 | +2 | +6 Damage | x 3 | x 2 | x 3 | `CRB 070 l.90` |
| 18+ | +3 | +7 Damage | x 4 | x 3 | x 3 | `CRB 070 l.91` |

La table ne dit pas ce que valent les SL entre deux rangées, ni si un même surplus se partage entre colonnes **[lacune]**.

**Implémente :** [État calculé](../implemente.generated.md#5emagieovercasting-depenser-le-surplus-de-sl)

## Spells — quatre familles et mémorisation

### Règle

#### Apprendre › Les sortes de sorts

| Sorte | Pour qui |
|---|---|
| **Sorts mineurs** | Qui a *Magie mineure* |
| **Sorts de Domaine** | Qui a *Magie des Arcanes* pour ce Domaine |
| **Sorts d'Arcane** | Tout Domaine. Ils comptent comme des sorts du tien, avec son effet |
| **Sorts du Chaos** | Qui a *Magie du Chaos* |

(CRB 070 l.113, CRB 070 l.117, CRB 070 l.397)

**On n'apprend un sort de Domaine ou d'Arcane que de quelqu'un qui a le même Talent.** (CRB 070 l.397)

#### Apprendre › Mémoriser un sort

**Dépense les PX, et tu le connais.** (CRB 070 l.117)

| Sorts déjà connus | Mineur | Domaine, Arcane ou Chaos |
|---|---|---|
| jusqu'à 5 | 50 PX | 100 PX |
| 6 à 10 | 100 PX | 200 PX |
| 11 à 15 | 150 PX | 300 PX |
| 16 à 20 | 200 PX | 400 PX |
| 21 et plus | 250 PX | 500 PX |

(CRB 021 l.39-43, CRB 021 l.125-129, CRB 021 l.474-478)

#### Apprendre › Les Talents de lanceur de sorts

- ***Magie mineure*** : tu connais tout de suite 3 sorts mineurs. Tu peux l'oublier pour 100 PX, et tu perds alors ces sorts. (CRB 021 l.468, CRB 021 l.470)
- ***Magie des Arcanes*** : un seul Domaine, d'habitude, et un de ses sorts offert. Tu peux l'oublier pour 100 PX, et tu perds alors ses sorts. (CRB 021 l.33, CRB 021 l.35)
- ***Magie du Chaos*** : un seul Domaine, et un de ses sorts offert. 1 point de Corruption à chaque sort que tu apprends. Il ne s'oublie jamais. (CRB 021 l.117, CRB 021 l.119, CRB 021 l.121)

### Preuves

> « The Spells presented in this book come in four varieties. Petty Spells are simple tricks involving small amounts of magic. Lore Spells are those which are exclusive to a particular tradition of magic. Arcane Spells are additional Lore Spells exclusive to their traditions that have similar effects to Arcane Spells of other traditions. Chaos Spells are practised by those who have sold their souls to Chaos. » — `CRB 070 l.113`

> « You can memorise Spells by spending the amount of XP noted in the *Petty Magic*, *Arcane Magic*, and *Chaos Magic* Talents. » — `CRB 070 l.117`

Quatre familles : Petty, Lore, Arcane, Chaos. Le prix en XP d'un Sort mémorisé est au Talent *Petty Magic*, *Arcane Magic* ou *Chaos Magic* (`CRB 021`).

**Talents qui donnent des Sorts, et leur prix**

| Talent | Phrase du livre | Réf |
|---|---|---|
| *Arcane Magic (Lore)* | « Upon learning the Talent, you gain one Spell of your choice from your chosen Lore. » | `CRB 021 l.33` |
| *Chaos Magic (Lore)* | « Each time you obtain a Spell of your chosen Lore, you gain a Corruption Point as the spell infiltrates your mind, never to be forgotten. » | `CRB 021 l.119` |
| *Petty Magic* | « Upon learning the Talent, you manifest three Petty Magic Spells of your choice. You can learn additional Petty Magic Spells for the following cost in XP. » | `CRB 021 l.468` |
| *Witch!* | « Gain one Spell of your choice from any Colour Lore or the Lore of Witchcraft, even if you lack the appropriate *Arcane Magic* Talent. Further, treat that Spell's Channelling Skill and Language (Magick) Skill as a Basic Skills. » | `CRB 021 l.744` |
| *Witch!* | « You can memorise an additional such Spell, and treat its Channelling and Language (Magick) Skills as Basic, for 200 XP; further Spells cost 100 XP more each time. » | `CRB 021 l.744` |

**Prix d'un Sort de plus, en XP, selon le nombre de Sorts connus**

| Sorts connus | *Arcane Magic*, *Chaos Magic* | *Petty Magic* |
|---|---|---|
| 5 au plus | 100 | 50 |
| 6 à 10 | 200 | 100 |
| 11 à 15 | 300 | 150 |
| 16 à 20 | 400 | 200 |
| 21 et plus | 500 | 250 |

Tables : *Arcane Magic* (`CRB 021 l.37-43`), *Chaos Magic* (`CRB 021 l.123-129`), *Petty Magic* (`CRB 021 l.472-478`). **Lecture retenue** : le Sort offert se compte par Talent et par Domaine, le palier par famille de Sorts (« Number of Spells currently known »).

**Talents qui changent une Imparfaite ou l'incantation**

| Talent | Phrase du livre | Réf |
|---|---|---|
| *Aethyric Attunement* | « If you would roll on the **Minor Miscast Table**, you may roll twice and choose whichever result you prefer. You may purchase this Talent a second time to gain the same benefit when rolling on the **Major Miscast Table**. » | `CRB 021 l.17` |
| *Instinctive Diction* | « If you are required to roll on the **Minor Miscast Table**, you may reduce the result by 20. If the final result is less than 01, then no Miscast occurs. If you generate a **Major Miscast** this Talent has no effect. » | `CRB 021 l.344` |
| *War Wizard* | « As a Free Action, you may lose Momentum to attempt to cast one Spell with a Casting Number of 5 or less. If you do this, you may not perform any other Test related to spellcasting this Turn, including Channelling Tests. » | `CRB 021 l.728` |

**Implémente :** [État calculé](../implemente.generated.md#5emagiespells-quatre-familles-et-memorisation)

## Grimoires — lancer depuis le livre

### Règle

#### Les grimoires › Lancer un sort du livre

- **Le sort vient d'un Domaine que tu possèdes.** (CRB 070 l.123)
- **Garde les deux mains libres.** (CRB 070 l.123)
- **Pas de Surincantation**, tant que tu ne l'as pas mémorisé. (CRB 070 l.123)
- **Un grimoire contient** en général quatre sorts d'un même Domaine. (CRB 070 l.121)

### Preuves

> « Grimoires are books containing instructions on how to cast Spells. A typical grimoire contains notes of four Spells from the same Lore of Magic. » — `CRB 070 l.121`

> « You may cast a Spell from a grimoire if the Spell belongs to a Lore of Magic that you possess. You need both hands free to flick through the pages. You cannot Overcast an unmemorised Spell; you need familiarity to modify it beyond the basics. » — `CRB 070 l.123`

Un grimoire type porte quatre Sorts d'un même Lore. On en lance un Sort de son propre Lore, les deux mains libres, sans Overcast. Le texte ne change pas le CN.

**Implémente :** [État calculé](../implemente.generated.md#5emagiegrimoires-lancer-depuis-le-livre)

## Malignant Influences — sous une influence corruptrice

> « If you are subject to a Corrupting Influence and make a Casting Test or Channelling Test, there is an additional risk. Any time you would normally roll on the **Minor Miscast Table**, you must roll on the **Major Miscast Table** instead. » — `CRB 070 l.127`

> « Spellcasters do not count as Malignant Influences in regard to their own Casting and Channelling Tests. » — `CRB 070 l.129`

Soumis à une Corrupting Influence, tout jet de Minor Miscast Table se fait sur la **Major**, à l'incantation comme au Channelling. Un lanceur n'est pas sa propre influence.

**Implémente :** [État calculé](../implemente.generated.md#5emagiemalignant-influences-sous-une-influence-corruptrice)

## Using Warpstone — la malepierre comme carburant

> « Some spellcasters prize warpstone as it can be used as a magical fuel. If you have a piece of warpstone, double any SL you generate on Casting Tests or Channelling Tests. Warpstone counts as a Malignant Influence as explained above. » — `CRB 070 l.133`

> « When warpstone is used as a magical fuel, it is gradually consumed. Keep track of how many SL a particular piece of warpstone has provided. One gram of warpstone is consumed for every 20 SL of magical energy it provides. » — `CRB 070 l.135`

> « In the Empire, the cults and various secular authorities take an extremely dim view of the use of warpstone, and those who possess or use it will be considered to be undertaking acts of Witchcraft even if they are licensed by a College of Magic. There is a thriving black market for the stuff if you possess the right contacts, though it is expensive. » — `CRB 070 l.137`

> « While all spellcasters might benefit from warpstone, skaven spellcasters use it as the primary source of their magical power. All Casting Tests and Channelling Tests made by skaven suffer from -4 SL unless they possess a piece of warpstone. The most accomplished skaven grey seers are experts in utilising warpstone, and do not count it as a Malignant Influence, though other skaven spellcasters do. » — `CRB 070 l.139`

- **Effet** : la malepierre double le SL **généré** aux Casting et Channelling Tests, et compte comme Malignant Influence.
- **Usure** : 1 gramme pour 20 SL fournis.
- **Loi** : la posséder vaut acte de sorcellerie, même pour un mage licencié.
- **Skavens** : -4 SL à ces Tests sans malepierre ; les grey seers les plus accomplis ne la comptent pas comme Malignant Influence.

**Implémente :** [État calculé](../implemente.generated.md#5emagieusing-warpstone-la-malepierre-comme-carburant)

## Armour Repels the Winds — l'armure du lanceur

> « Metal and leather armour can make it harder for a spellcaster to control magical energy due to the fact that they attract *Chamon* (in the case of metal) or *Ghur* (in the case of leather). Spellcasters wearing armour suffer -1 SL to all Casting and Channelling Tests for every Armour Point on the Location with the most armour. Casters using *Chamon* may wear metal armour without penalty, and those using *Ghur* may wear leather armour without penalty. Armour Points granted by Spells do not repel the Spell's Wind. » — `CRB 070 l.143`

> « When creating a creature with the *Spellcaster* Trait or using a Magician Template (see **Chapter 12: Bestiary**), they typically eschew armour in order to make the most of their magical powers. Chaos sorcerers may wear Chaos Armour without penalty. Creatures granted an *Armour* Trait by their own scales or hide do not suffer penalties. » — `CRB 070 l.145`

-1 SL aux Casting et Channelling Tests par Armour Point de la localisation la **mieux** protégée. Exemptions : métal pour *Chamon*, cuir pour *Ghur*, Chaos Armour pour les sorciers du Chaos, Armour Points donnés par un Sort, écailles et peau d'une créature.

**Implémente :** [État calculé](../implemente.generated.md#5emagiearmour-repels-the-winds-l-armure-du-lanceur)

## Dispelling — contre-sort et Sorts durables

### Règle

#### Le sort › Contrer un sort

**Pendant qu'on le lance.** Test opposé de Langue (Magick). Gagné, le sort est dissipé. Perdu, il part avec le DR du Test opposé. Une fois par Round, contre tout sort qui vise une créature ou un point que tu vois, à autant de mètres que ta Force Mentale. (CRB 070 l.149)

**Un sort déjà en place.** Action : Test étendu de Langue (Magick). Il prend fin quand le total de tes DR atteint son NI. À plusieurs, chacun fait son Test, ou aide un autre si vous avez le même Domaine. (CRB 070 l.153, CRB 070 l.155)

**Ton propre sort.** +1 DR à ce Test. (CRB 070 l.155)

### Preuves

> « Once per Round, you may attempt to dispel any Spell that targets a creature or point you can see within Willpower yards. Make an Opposed Language (Magick) Test against the spellcaster attempting to cast the Spell. If you win, the Spell is dispelled and has no effect. If the casting spellcaster wins the Opposed Test, use the SL for the Casting Test. » — `CRB 070 l.149`

> « You may attempt to dispel a Spell with a lasting effect as an Action. Make an **Extended Challenging (+0 SL) Language (Magick)** Test. When your SL reaches the CN of the ongoing Spell, it is dispelled. » — `CRB 070 l.153`

> « Multiple spellcasters attempting to dispel the same Spell make Tests separately. If they know the same Lore of Magic, then they can provide Assistance instead. A spellcaster dispelling their own Spell receives +1 SL to the Language (Magick) Test. » — `CRB 070 l.155`

- **Contre-sort** : une fois par Round, contre un Sort qui vise une créature ou un point vu à Willpower yards ou moins. Opposed Test de Language (Magick) ; perdu, le lanceur garde le SL de son Casting Test.
- **Sort en cours** : une Action, Extended Test de Language (Magick) Challenging (+0 SL), jusqu'à cumuler le CN. Règle du Test étendu : [`tests.md`](tests.md#extended-tests--les-tests-étendus).
- **À plusieurs** : chacun son Test ; Assistance à la place s'ils partagent le même Lore.
- **Son propre Sort** : +1 SL.

**Implémente :** [État calculé](../implemente.generated.md#5emagiedispelling-contre-sort-et-sorts-durables)

## Multiple Arcane Lores — plusieurs Lores

### Règle

#### Apprendre › Plusieurs Domaines

- **Un Elfe** peut apprendre autant de Domaines que son Bonus de Force Mentale. Avant chaque nouveau : 8 sorts du précédent. (CRB 070 l.159)
- **N'importe qui** peut ajouter à son Domaine un seul Domaine sombre, si le MJ est d'accord. (CRB 070 l.159, CRB 021 l.35)

### Preuves

> « An elf spellcaster may learn a number of Arcane Lores equal to their Willpower Bonus. An elf Character may not purchase a new Arcane Magic Talent until they have learned at least 8 Spells from the previous Lore. Any spellcaster may learn a single Dark Lore in addition to another Lore. » — `CRB 070 l.159`

Un elfe apprend jusqu'à Willpower Bonus Arcane Lores, chacun après 8 Sorts du précédent. Tout lanceur peut ajouter un seul Dark Lore à un autre Lore.

> « You may normally learn only one Arcane Lore of Magic. Dark Lores are an exception: depending on your path of study (and with the GM's permission), you may learn a single Dark Lore in addition to one of the other Arcane Lores. » — `CRB 021 l.35`

> « Under normal circumstances, you may not learn more than one Lore of Chaos. Unlike the *Arcane Lore* Talent, once learned, this Talent may never be unlearned. » — `CRB 021 l.121`

**Implémente :** [État calculé](../implemente.generated.md#5emagiemultiple-arcane-lores-plusieurs-lores)

## MINOR MISCAST TABLE — table d100

### Règle

#### Quand ça tourne mal › Incantations Imparfaites Mineures

| 1d100 | Résultat |
|---|---|
| 05 ou moins | Langue pâteuse : −1 DR à tous tes Tests de Langue, Incantation comprise, pendant 1d10 Rounds. |
| 06-10 | Signe de sorcière : la prochaine créature à naître à moins de 1,5 kilomètre est mutante. |
| 11-15 | Distraction : en combat, tu es Surpris. Sinon, tu sursautes et perds ta concentration un instant. |
| 16-20 | Révolte des entrailles : tu te souilles. État Souillé. |
| 21-25 | Tout se défait : boucles et lacets s'ouvrent. Ceinture, bourse, sac et armure peuvent tomber. |
| 26-30 | Vêtements rebelles : 1 État Empêtré, de Force 1d10 × 5. |
| 31-35 | Visions impies : 1 État Aveuglé, et un second si tu rates un Test de Calme Intermédiaire (+0 DR). |
| 36-40 | Lait caillé : tout le lait tourne à 1d100 mètres. |
| 41-45 | Souffle glacé : à moins de ton Bonus de Force Mentale en mètres, Test de Résistance Intermédiaire (+0 DR), ou −1 DR aux Tests de Capacité de Tir, d'Agilité et de Dextérité jusqu'à se réchauffer. |
| 46-50 | Rupture : tu saignes du nez, des yeux et des oreilles. 1 État Hémorragique. |
| 51-55 | Malédiction de sobriété : tout l'alcool à 1d100 mètres devient imbuvable. |
| 56-60 | L'horreur : Test de Psychologie Difficile (−2 DR), ou 1 État Brisé. |
| 61-65 | Vue obscurcie : pendant 1d10 heures, plus de Seconde vue, et −2 DR à la Focalisation. |
| 66-70 | Hurlement : 1 État Assourdi, pendant 1d10 Rounds. |
| 71-75 | Vomissements : État Souillé, et 1 État Sonné pendant 1d10 Rounds. |
| 76-80 | Murmures : Test de Calme Accessible (+2 DR), ou 1 Point de Corruption. |
| 81-85 | Malédiction de corruption : 1 Point de Corruption. |
| 86-90 | Marqué par la magie : ton Vent laisse une marque permanente, le plus souvent dans tes yeux. |
| 91-95 | Malheurs en série : lance deux fois ici, sans tenir compte des bonus ; relance tout résultat de 91 à 00. |
| 96-00 | Chaos en cascade : lance sur les Majeures. Un bonus qui dépasse 00 se reporte sur ce jet. |

(CRB 070 l.165-184)

### Preuves

Folio 238, `CRB 070 l.161-184`.

| d100 | Effect | Réf |
|---|---|---|
| 05 or less | Cloyed Tongue: You suffer a –1 SL penalty to all Language Tests (including Casting Tests) for 1d10 Rounds. | `CRB 070 l.165` |
| 06–10 | Witchsign: The next living creature born within 1 mile is mutated. | `CRB 070 l.166` |
| 11–15 | Driven to Distraction: If in combat, gain the Surprised Condition. Otherwise, you are completely startled, your heart racing, and unable to concentrate for a few moments. | `CRB 070 l.167` |
| 16–20 | Intestinal Rebellion: Your bowels move uncontrollably and you soil yourself. Gain the Besmirched Condition. | `CRB 070 l.168` |
| 21–25 | Unfasten: On your person, every buckle unfastens and every lace unties, which may cause belts to fall, pouches to open, bags to fall, and armour to slip. | `CRB 070 l.169` |
| 26–30 | Wayward Garb: Your clothes seem to writhe with a mind of their own. Receive 1 Entangled Condition with a Strength of 1d10 × 5 to resist. | `CRB 070 l.170` |
| 31–35 | Unholy Visions: Fleeting visions of profane and unholy acts harass you. Receive a Blinded Condition; pass a Challenging (+0 SL) Cool Test or gain another. | `CRB 070 l.171` |
| 36–40 | Soured Milk: All milk within 1d100 yards goes sour instantly. | `CRB 070 l.172` |
| 41–45 | Freezing Breath: The temperature in your immediate vicinity falls suddenly and people's breath can be seen in the air. People within Willpower Bonus yards must make a Challenging (+0 SL) Endurance Test or suffer -1 SL to Ballistic Skill, Agility, and Dexterity based Tests due to the sudden cold until they leave the area. The effect lasts for 1 minute. | `CRB 070 l.173` |
| 46–50 | Rupture: Your nose, eyes, and ears bleed profusely. Gain a Bleeding Condition. | `CRB 070 l.174` |
| 51–55 | Curse of Temperance: All alcohol within 1d100 yards goes bad, tasting bitter and foul. This helps explain why spellcasting is frowned upon in many of the Old World's taverns. | `CRB 070 l.175` |
| 56–60 | The Horror!: You are disturbed by a sudden rush of disturbing visions of the Realm of Chaos. Pass a Hard (-2 SL) Psychology Test or gain 1 Broken Condition. | `CRB 070 l.176` |
| 61–65 | Darkling Sight: You lose the benefit of the Second Sight Talent for 1d10 hours. Channelling Tests also suffer a penalty of -2 SL for the duration. | `CRB 070 l.177` |
| 66–70 | Ululating Scream: Your ears ring with a horrifying shriek only you can hear. Gain 1 Deafened Condition, which lasts for 1d10 Rounds. | `CRB 070 l.178` |
| 71–75 | Regurgitation: You spew uncontrollably, throwing up far more foul-smelling vomitus than your body can possibly contain. Gain the Besmirched Condition and 1 Stunned Condition, which lasts for 1d10 Rounds. | `CRB 070 l.179` |
| 76–80 | Fell Whispers: You hear voices tempting you to consider the path of corruption. Pass an Average (+2 SL) Cool Test or gain 1 Corruption Point. | `CRB 070 l.180` |
| 81–85 | Curse of Corruption: Gain 1 Corruption Point. | `CRB 070 l.181` |
| 86–90 | Marked by Magic: The Wind you work with leaves a permanent mark on your body. Usually this manifests in a change in your eyes, so that they shimmer with fire, shine with light, or are wreathed in shadow. | `CRB 070 l.182` |
| 91–95 | Multiplying Misfortune: Roll twice on this table, rerolling any results between 91–00 and ignoring modifiers. | `CRB 070 l.183` |
| 96–00 | Cascading Chaos: Roll on the Major Miscast Table. If a Minor Miscast roll is positively modified, any overflow past 00 is carried over into the Major Miscast Table. | `CRB 070 l.184` |

- 91–95 : deux jets, sans modificateur, en relançant 91–00.
- 96–00 : jet sur la table majeure. Quand le jet mineur est modifié à la hausse, ce qui dépasse 00 s'y reporte (`CRB 070 l.184`).
- États posés : [`etats.md`](etats.md#sommaire).

**Implémente :** [État calculé](../implemente.generated.md#5emagieminor-miscast-table-table-d100)

## MAJOR MISCAST TABLE — table d100

### Règle

#### Quand ça tourne mal › Incantations Imparfaites Majeures

| 1d100 | Résultat |
|---|---|
| 05 ou moins | Charabia : pendant 1d10 Rounds, impossible de parler ou d'utiliser la Compétence Langue. |
| 06-10 | Puanteur infernale : tu gagnes le Trait Distrayant pendant 1d10 heures. |
| 11-15 | Pantin : tu voles à 1d10 mètres dans une direction au hasard. 1d10 Dégâts sans compter l'armure, et État À Terre. |
| 16-20 | Perte de pouvoir : pendant 1d10 minutes, tu ne peux plus utiliser le Talent qui te donne ce sort. |
| 21-25 | Lévitation : tu flottes à 1d10 mètres du sol pendant 1d10 minutes, puis tu tombes. |
| 26-30 | Choc aethyrique : 1d10 Blessures, sans Endurance ni armure. Test de Résistance Accessible (+2 DR), ou 1 État Sonné. |
| 31-35 | Séisme : à 1d100 mètres, Test d'Athlétisme Accessible (+2 DR), ou État À Terre. |
| 36-40 | Yeux maudits : pendant 1d10 heures, 1 État Aveuglé que rien ne retire, et plus de Seconde vue. |
| 41-45 | Membre figé : un membre au hasard est inutilisable pendant 1d10 heures. |
| 46-50 | Marcheur de mort : pendant 1d10 heures, les plantes meurent sous tes pas. |
| 51-55 | Répulsion aethyrique : −3 DR à l'Incantation et à la Focalisation pendant 2d10 heures. |
| 56-60 | Feu magique : 1 État En Flammes. |
| 61-65 | Nuée : une nuée de rats ou d'araignées aethyriques t'Engage pendant 1d10 Rounds, au plus. |
| 66-70 | Prescience du Chaos : 1 Point de Chance en plus pour la partie, mais chaque Point de Chance dépensé donne 1 Point de Corruption. |
| 71-75 | Fléau : les récoltes pourrissent dans la nuit autour de toi. |
| 76-80 | Affaiblissement : 1 Point de Corruption, États Exténué et À Terre. |
| 81-85 | Cœur de traître : plus de Points de Chance regagnés avant le prochain intermède, ou avant d'avoir trahi un compagnon. |
| 86-90 | Voix fantomatiques : toi et ceux qui sont à moins de ton Bonus de Force Mentale en mètres, Test de Calme Accessible (+2 DR), ou 1 Point de Corruption. |
| 91-95 | Trou de mémoire : tu oublies ce sort, et tu dois le réapprendre. |
| 96 et plus | Retour aethyrique : amis comme ennemis, à moins de ton Bonus de Force Mentale en mètres, 1d10 Blessures sans Endurance ni armure, et État À Terre. S'il n'y a personne, ta tête explose et tu meurs. |

(CRB 070 l.190-209)

### Preuves

Folio 239, `CRB 070 l.186-209`.

| d100 | Effect | Réf |
|---|---|---|
| 05 or less | Gibbering: You gabble unintelligibly for 1d10 Rounds. During this time, you cannot communicate verbally or use the Language Skill, although you may otherwise act normally. | `CRB 070 l.190` |
| 06–10 | Hellish Stench: You now smell really bad! You gain the Distracting Creature Trait (see page 358), and probably the enmity of anyone with a sense of smell. This lasts for 1d10 hours. | `CRB 070 l.191` |
| 11–15 | Ragdoll: You are flung 1d10 yards through the air in a random direction, taking 1d10 Damage on landing, ignoring Armour Points, and receiving the Prone Condition. | `CRB 070 l.192` |
| 16–20 | Power Drain: You are unable to use the Talent used to cast the Spell (usually Arcane Magic, though it could be Chaos Magic, or a similar Talent), for 1d10 minutes. | `CRB 070 l.193` |
| 21–25 | Levitation: You are borne aloft on the Winds of Magic, floating 1d10 yards above the ground for 1d10 minutes. Other creatures may forcibly move you, and you may move using Spells, wings, or similar, but will continually return to your levitating position if otherwise left alone. Refer to the Falling rules (see page 169) for what happens when Levitation ends. | `CRB 070 l.194` |
| 26–30 | Aethyric Shock: You suffer 1d10 Wounds, ignoring your Toughness Bonus and Armour Points. Pass an Average (+2 SL) Endurance Test or also gain a Stunned Condition. | `CRB 070 l.195` |
| 31–35 | Chaos Quake: All creatures within 1d100 yards must pass an Average (+2 SL) Athletics Test or gain the Prone Condition. | `CRB 070 l.196` |
| 36–40 | Hexeyes: Your eyes turn an unnatural colour associated with your Lore for 1d10 hours. While your eyes are discoloured, you have 1 Blinded Condition that cannot be resolved by any means. You lose the ability to use the Magical Sense and Second Sight Talents during this time. | `CRB 070 l.197` |
| 41–45 | Limb Frozen: One limb (randomly determined) is frozen in place for 1d10 hours. The limb is useless, as if it had been amputated (see page 177). | `CRB 070 l.198` |
| 46–50 | Death Walker: Your footsteps leave death in their wake. For the next 1d10 hours, any plant life you tread upon withers and dies. | `CRB 070 l.199` |
| 51–55 | Aethyric Repulsion: You send the Winds around you into a turmoil, swirling about you and refusing to coalesce. It becomes difficult to gather and control magical energy. Suffer -3 SL to all Casting and Channelling Tests for 2d10 hours. | `CRB 070 l.200` |
| 56–60 | Magefire: Gain an Ablaze Condition as you are wreathed in unholy flames with a colour associated with your Lore. | `CRB 070 l.201` |
| 61–65 | Swarmed: You are Engaged by a swarm of aethyric Rats, Giant Spiders, or similar (GM's choice). Use the standard profiles for the relevant creature type, adding the Swarm Creature Trait. After 1d10 Rounds, if not yet destroyed, the swarm retreats. | `CRB 070 l.202` |
| 66–70 | Chaotic Foresight: For the rest of the session, gain 1 Fortune Point, but every time you spend a Fortune Point, gain 1 Corruption Point. | `CRB 070 l.203` |
| 71–75 | Blight: Willpower Bonus fields within Willpower Bonus miles suffer a blight, and all crops rot overnight. | `CRB 070 l.204` |
| 76–80 | Foul Enfeeblement: Gain 1 Corruption Point, a Fatigued Condition, the Prone Condition. | `CRB 070 l.205` |
| 81–85 | Traitor's Heart: The Dark Gods entice you to commit horrendous perfidy. You may no longer regain Fortune Points until the next downtime or until you attack or otherwise betray another Character. | `CRB 070 l.206` |
| 86–90 | Ghostly Voices: The caster and all characters within Willpower Bonus yards hear darkly seductive whispering of voices emanating from the Realm of Chaos. They must pass an Average (+2 SL) Cool Test or gain 1 Corruption Point. | `CRB 070 l.207` |
| 91–95 | Slipped from Memory: The Spell you are attempting to cast becomes unfamiliar and strange to you. If held in memory, you lose access to the Spell and must learn it again. | `CRB 070 l.208` |
| 96+ | Aethyric Feedback: Everyone within a number of yards equal to your Willpower Bonus — friend and foe alike — suffers 1d10 wounds, ignoring Toughness Bonus and Armour Points, and receives the Prone Condition. If there are no targets in range, the magic has nowhere to vent, so your head explodes, killing you instantly. | `CRB 070 l.209` |

- 61–65 : l'espèce de la nuée est laissée ouverte **[au MJ]** (« GM's choice », `CRB 070 l.202`).
- 96+ : sans cible à portée, le lanceur meurt sur le coup (`CRB 070 l.209`).

**Implémente :** [État calculé](../implemente.generated.md#5emagiemajor-miscast-table-table-d100)

## Petty Spells — règles et index des 25 Sorts

> « As Petty Spells are not formally codified, they have many different names. Players are encouraged to devise their own, more characterful names, reflecting their personality. » — `CRB 070 l.217`

Un Petty Spell est au CN 0. Il ne se surincante pas (`CRB 070 l.79`) et n'a pas de Critical Casting (`CRB 070 l.19`). Les `l.213-215` décrivent l'éveil de la magie, sans mécanique.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Animal Friend | `CRB 070 l.219-223` | 240 | 0 | 1 yard | 1 | 1 hour |
| Bearings | `CRB 070 l.225-229` | 240 | 0 | You | You | Instant |
| Careful Step | `CRB 070 l.231-237` | 240 | 0 | You | You | Agility minutes |
| Conserve | `CRB 070 l.239-245` | 240 | 0 | 1 yard | Special | Willpower Bonus days |
| Dart | `CRB 070 l.247-251` | 240 | 0 | Willpower yards | 1 | Instant |
| Dazzle | `CRB 070 l.253-259` | 240 | 0 | Touch | 1 | Willpower Bonus Rounds |
| Drain | `CRB 070 l.261-265` | 240 | 0 | Touch | 1 | Instant |
| Eavesdrop | `CRB 070 l.267-273` | 241 | 0 | Initiative yards | 1 | Willpower Bonus minutes |
| Gust | `CRB 070 l.275-279` | 241 | 0 | Willpower yards | Special | Instant |
| Light | `CRB 070 l.281-287` | 241 | 0 | You | You | Willpower minutes |
| Magic Flame | `CRB 070 l.289-295` | 241 | 0 | You | You | Willpower Bonus Rounds |
| Marsh Lights | `CRB 070 l.297-301` | 241 | 0 | Willpower yards | Special | Willpower minutes |
| Murmured Whisper | `CRB 070 l.303-309` | 241 | 0 | Willpower yards | Special | Willpower Bonus Rounds |
| Open Lock | `CRB 070 l.311-315` | 241 | 0 | Touch | 1 | Instant |
| Produce Small Animal | `CRB 070 l.317-321` | 241 | 0 | Touch | Special | Instant |
| Protection from Rain | `CRB 070 l.323-329` | 241 | 0 | You | You | Willpower Bonus hours |
| Purify Water | `CRB 070 l.331-335` | 241 | 0 | 1 yard | Special | Instant |
| Rot | `CRB 070 l.337-341` | 242 | 0 | 1 yard | Special | Instant |
| Shock | `CRB 070 l.343-347` | 242 | 0 | Touch | 1 | Instant |
| Sleep | `CRB 070 l.349-357` | 242 | 0 | Touch | 1 | Willpower Bonus Rounds |
| Sly Hands | `CRB 070 l.359-363` | 242 | 0 | You | You | Instant |
| Sounds | `CRB 070 l.365-371` | 242 | 0 | Willpower yards | Special | Willpower Bonus Rounds |
| Spring | `CRB 070 l.373-379` | 242 | 0 | Touch | Special | Willpower Bonus Rounds |
| Twitch | `CRB 070 l.381-387` | 242 | 0 | Half Willpower yards | 1 | Instant |
| Warning | `CRB 070 l.389-393` | 242 | 0 | 1 yard | 1 | Instant |

**Implémente :** [État calculé](../implemente.generated.md#5emagiepetty-spells-regles-et-index-des-25-sorts)

## Arcane Spells — règles et index des 24 Sorts

> « Treat Arcane Spells as extra options for every Lore of Magic, including Witch, Dark, and Chaos Lores. They are counted as Lore Spells in all ways, meaning they get the Lore Attributes of Lore Spells, and can only be learned from and taught to those sharing the same *Arcane Magic* or *Chaos Magic* Talent. » — `CRB 070 l.397`

> « How these Spells manifest in practice will depend on the Lore of Magic you use. For instance, a spellcaster using the Lore of Fire's *Drop* may cause the object to overheat, while a practitioner of the Lore of Shadows may make it slightly insubstantial, causing the object to literally slip between the target's fingers. » — `CRB 070 l.399`

Un Arcane Spell compte en tout comme un Sort du Lore du lanceur, attribut compris, et ne s'apprend qu'entre détenteurs du même Talent. Son apparence dépend du Lore.

« AoE (X yards) » : ce chapitre ne dit pas si X est un rayon ou un diamètre **[lacune]**.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Aethyric Armour | `CRB 070 l.401-407` | 242 | 2 | You | You | Willpower Bonus Rounds |
| Aethyric Arms | `CRB 070 l.409-415` | 242 | 3 | You | You | Willpower Bonus Rounds |
| Arrow Shield | `CRB 070 l.417-423` | 243 | 3 | You | AoE (Willpower Bonus yards) | Willpower Bonus Rounds |
| Blast | `CRB 070 l.425-431` | 243 | 4 | Willpower yards | AoE (Willpower Bonus yards) | Instant |
| Bolt | `CRB 070 l.433-437` | 243 | 4 | Willpower yards | 1 | Instant |
| Breath | `CRB 070 l.439-453` | 243 | 6 | Special | Special | Instant |
| Bridge | `CRB 070 l.455-461` | 243 | 4 | Willpower yards | Special | Willpower Bonus Rounds |
| Chain Attack | `CRB 070 l.463-467` | 243 | 6 | Willpower yards | Special | Instant |
| Corrosive Blood | `CRB 070 l.469-475` | 243 | 2 | You | You | Toughness Bonus Rounds or hours |
| Dark Vision | `CRB 070 l.477-483` | 243 | 1 | You | You | Initiative Bonus Rounds |
| Distracting | `CRB 070 l.485-491` | 244 | 4 | You | You | Willpower Bonus Rounds |
| Dome | `CRB 070 l.493-497` | 244 | 7 | You | AoE (Willpower Bonus yards) | Willpower Bonus Rounds |
| Drop | `CRB 070 l.499-503` | 244 | 1 | Willpower yards | 1 | Instant |
| Entangle | `CRB 070 l.505-511` | 244 | 3 | Willpower Bonus yards | 1 | Willpower Bonus Rounds |
| Fearsome | `CRB 070 l.513-519` | 244 | 3 | You | You | Willpower Bonus Rounds |
| Flight | `CRB 070 l.521-527` | 244 | 8 | You | You | Willpower Bonus Rounds |
| Magic Shield | `CRB 070 l.529-535` | 244 | 4 | You | You | Willpower Bonus Rounds |
| Move Object | `CRB 070 l.537-541` | 244 | 4 | Willpower yards | 1 | 1 Round |
| Mundane Aura | `CRB 070 l.543-549` | 244 | 4 | You | You | Willpower minutes |
| Push | `CRB 070 l.551-559` | 245 | 6 | You | AoE (Willpower Bonus yards, maximum) | Instant |
| Silence | `CRB 070 l.561-565` | 245 | 4 | You | AoE (Willpower Bonus yards) | Willpower Bonus minutes |
| Teleport | `CRB 070 l.567-571` | 245 | 3 | You | You | Instant |
| Terrifying | `CRB 070 l.573-579` | 245 | 6 | You | You | Willpower Bonus Rounds |
| Ward | `CRB 070 l.581-587` | 245 | 6 | You | You | Willpower Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5emagiearcane-spells-regles-et-index-des-24-sorts)

## Lore of Beasts — attribut, ingrédients et Sorts

### Règle

#### Les huit Couleurs › Ce que chaque sort ajoute

**À chaque sort réussi de ton Domaine**, en plus de l'effet du sort : (CRB 070 l.397)

| Domaine | Effet |
|---|---|
| **Bête** (Ghur) | Si tu veux, tu causes la *Peur* pendant ton Bonus de Force Mentale en Rounds |
| **Cieux** (Azyr) | Les Dégâts ignorent les armures de métal. Et tu gagnes 1 point de Chance, à dépenser avant ton prochain Tour |
| **Feu** (Aqshy) | Si tu veux, 1 État *En Flammes* à chaque cible, sauf qui a *Magie des Arcanes (Feu)* |
| **Lumière** (Hysh) | Si tu veux, 1 État *Aveuglé* à chaque cible, sauf qui a *Magie des Arcanes (Lumière)*. Démons et morts-vivants perdent en plus ton Bonus d'Intelligence en Blessures, sans compter Endurance ni armure |
| **Métal** (Chamon) | Les Dégâts ignorent l'armure de métal, et gagnent autant que ses PA là où ils frappent |
| **Mort** (Shyish) | Si tu veux, 1 État *Exténué* à chaque cible vivante. Un seul à la fois |
| **Ombres** (Ulgu) | Les Dégâts ignorent toute armure non magique. +2 DR en Discrétion tant que dure un sort de protection |
| **Vie** (Ghyran) | Après l'effet du sort, les vivants perdent leurs États *Exténué* et *Hémorragique*, sauf les Traits *Fabriqué*, *Démoniaque*, *Éthéré* et *Mort-vivant*. Les morts-vivants perdent en plus ton Bonus de Force Mentale en Blessures, sans compter Endurance ni armure |

(CRB 071 l.9, CRB 071 l.77, CRB 071 l.143, CRB 071 l.219, CRB 071 l.295, CRB 071 l.366, CRB 071 l.434, CRB 071 l.507, CRB 071 l.509)

**Le Mystique** peut prendre *Magie des Arcanes (Cieux)*, mais n'apprend que *Ironie du Destin*, *Maudit* et les trois *Signes d'Amul*. Pour le reste, il lui faut une Carrière de lanceur de sorts. (CRB 071 l.289)

### Preuves

> « **Lore Attribute:** The Amber Wind, *Ghur*, carries with it a chill, primal ferocity that is unnerving to beasts and sapient creatures alike. Whenever you cast a Spell from the Lore of Beasts, you may also cause *Fear* (see page 183) for the next Willpower Bonus Rounds. » — `CRB 071 l.9`

> « **Ingredients:** Shamans use animal fur, skin, bone, and pelt, wrapped in sinews and daubed with blood runes to focus the Amber Wind. Often claws are scrimshawed, organs dried, and feathers dipped in rare humours, and it's not uncommon to find excrement, urine, and other excretions also used. » — `CRB 071 l.11`

Lancer un Sort de *Ghur* permet aussi, au choix, de causer la *Fear* pendant Willpower Bonus Rounds. Le texte ne donne pas de Rating **[lacune]** ; la *Fear* : [`psychologie.md`](psychologie.md#fear-rating--la-peur). Les huit Colours ont chacune huit Sorts (`CRB 071 l.5`).

Liste : `CRB 071 l.7-74`.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Amber Talons | `CRB 071 l.13-19` | 245 | 3 | You | You | Willpower Bonus Rounds |
| Beast Form | `CRB 071 l.21-29` | 245 | 5 | You | You | Toughness minutes |
| Beast Master | `CRB 071 l.31-35` | 246 | 10 | Willpower Bonus yards | 1 | Willpower Bonus days |
| Beast Tongue | `CRB 071 l.37-43` | 246 | 3 | You | You | Willpower minutes |
| Flock of Doom | `CRB 071 l.45-51` | 246 | 8 | Willpower yards | AoE (Willpower Bonus yards) | Willpower Bonus Rounds |
| Hunter's Hide | `CRB 071 l.53-59` | 246 | 6 | You | You | Willpower Bonus Rounds |
| The Amber Spear | `CRB 071 l.61-65` | 246 | 10 | Strength yards | 1 (maximum) | Instant |
| Wyssan's Wildform | `CRB 071 l.67-73` | 246 | 8 | You | You | Willpower Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5emagielore-of-beasts-attribut-ingredients-et-sorts)

## Lore of Death — attribut, ingrédients et Sorts

> « **Lore Attribute:** The Purple Wind of *Shyish*  carries with it dry, dusty draughts and the insistent rustling of sand passing through time's hourglass. Targets afflicted by spells from the Lore of Death are drained of life, enervated, and listless. You may assign 1 *Fatigued* Condition to any living target affected by a Spell from this Lore. A target may only ever have a single *Fatigued* Condition gained in this manner at any time. » — `CRB 071 l.77`

> « **Ingredients:** The bones of sentient creatures feature heavily in Amethyst Magic, as do the trappings of death, including wood or nails from coffins, embalming fluids, hourglasses, silver coins, and grave dirt, all carefully presented or engraved. Purple gemstones, materials, and flowers (particularly roses) are also common. » — `CRB 071 l.79`

Une cible vivante touchée par un Sort de ce Lore reçoit, au choix du lanceur, 1 *Fatigued*, jamais plus d'un par cette voie.

Liste : `CRB 071 l.75-140`.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Caress of Laniph | `CRB 071 l.81-87` | 247 | 6 | Touch | 1 (maximum) | Instant |
| Dying Words | `CRB 071 l.89-95` | 247 | 2 | Touch | 1 | Willpower Bonus Rounds |
| Purple Pall of Shyish | `CRB 071 l.97-103` | 247 | 9 | You | You | Willpower Bonus Rounds |
| Sanctify | `CRB 071 l.105-111` | 247 | 10 | Touch | AoE (Willpower Bonus yards) | Willpower minutes |
| Scythe of Shyish | `CRB 071 l.113-119` | 247 | 6 | You | You | Willpower Bonus Rounds |
| Soul Vortex | `CRB 071 l.121-127` | 247 | 10 | Willpower yards | AoE (Willpower Bonus yards) | Instant |
| Steal Life | `CRB 071 l.129-133` | 247 | 8 | Willpower yards | 1 | Instant |
| Swift Passing | `CRB 071 l.135-139` | 247 | 2 | Touch | Special | Instant |

**Implémente :** [État calculé](../implemente.generated.md#5emagielore-of-death-attribut-ingredients-et-sorts)

## Lore of Fire — attribut, ingrédients et Sorts

> « **Lore Attribute:** The Lore of Fire, and the Bright Wind of *Aqshy*, are anything but subtle. Bright spells are bellowed with fervour and manifest themselves in bombastic fashion, with bright flame and searing heat. You may inflict 1 *Ablaze*  Condition on anyone targeted by Spells from the Lore of Fire unless they also possess the *Arcane Magic (Fire)* Talent. » — `CRB 071 l.143`

> « **Ingredients:** Pyromancers use a wide selection of flammable materials as ingredients, which are often immolated as the spell is cast, including coal, oils, fats, and ruddy woods. Trappings immune to fire are also common, such as iron keys, carved sections of fire grate, and small oven stones. » — `CRB 071 l.145`

Au choix, 1 *Ablaze* à toute cible d'un Sort de ce Lore, sauf qui a le Talent *Arcane Magic (Fire)*.

Liste : `CRB 071 l.141-216`.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Aqshy's Aegis | `CRB 071 l.147-153` | 248 | 5 | You | You | Willpower Bonus Rounds |
| Cauterise | `CRB 071 l.155-159` | 248 | 2 | Touch | 1 | Instant |
| Crown of Flame | `CRB 071 l.161-167` | 248 | 8 | You | You | Willpower Bonus Rounds |
| Firewall | `CRB 071 l.169-177` | 248 | 6 | Willpower yards | AoE (Special) | Willpower Bonus Rounds |
| Flaming Hearts | `CRB 071 l.179-187` | 248 | 5 | You | AoE (Fellowship Bonus yards) | Instant |
| Flaming Sword of Rhuin | `CRB 071 l.189-195` | 248 | 8 | Willpower yards | 1 sword (Hand Weapon) | Willpower Bonus Rounds |
| Great Fires of U'Zhul | `CRB 071 l.197-207` | 248 | 12 | Willpower yards | 1 (maximum) + AoE (Willpower Bonus yards) | Willpower Bonus Rounds |
| Purge | `CRB 071 l.209-215` | 249 | 10 | Willpower yards | AoE (Willpower Bonus yards) | Willpower Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5emagielore-of-fire-attribut-ingredients-et-sorts)

## Lore of Heavens — attribut, ingrédients et Sorts

> « **Lore Attribute:** Spells cast from the Lore of Heavens are accompanied by the crackling of lightning and the smell of ozone. Spells that cause Damage ignore Armour Points from metal armour. Further, casting any Celestial Spell gives you a glimpse of the immediate future: gain 1 Fortune Point, which you can use until the start of your next Turn. » — `CRB 071 l.219`

> « **Ingredients:** Astronomical instruments, charts, lenses, and symbols dominate Celestial Magic, as do ingredients associated with augury, such as animal innards, mirrors, glass balls, and bird tongues. Some wind-based spells use wings and feathers, whereas those involving electricity prefer slivers of carved metal. » — `CRB 071 l.221`

Les Sorts à Damage ignorent les Armour Points du métal. Tout Sort de ce Lore donne 1 Fortune Point, à dépenser avant le début du prochain Turn du lanceur.

**MYSTICS** :

> « The Mystic Career can gain access to the *Arcane Magic (Heavens)* Talent. Mystics who take that Talent can only take these Spells: *Fate's Fickle Fingers*, *Starcrossed*, *The First Portent of Amul*, *The Second Portent of Amul*, *The Third Portent of Amul*. To gain access to the rest of the Lore of Heavens, they would need to enter a suitable spellcasting Career. » — `CRB 071 l.289`

Liste : `CRB 071 l.217-286`.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Cerulean Shield | `CRB 071 l.223-229` | 249 | 7 | You | You | Willpower Bonus Rounds |
| Comet of Casandora | `CRB 071 l.231-239` | 249 | 18 | Initiative yards | AoE (2 x Willpower Bonus yards) | Special |
| Coruscating Arc | `CRB 071 l.241-245` | 249 | 12 | Willpower yards | Special | Instant |
| Fate's Fickle Fingers | `CRB 071 l.247-253` | 249 | 6 | You | AoE (Initiative Bonus yards) | Willpower Bonus Rounds |
| Starcrossed | `CRB 071 l.255-261` | 249 | 7 | Initiative yards | 1 | Initiative Bonus Rounds |
| The First Portent of Amul | `CRB 071 l.263-269` | 249 | 3 | You | You | Initiative Bonus Rounds |
| The Second Portent of Amul | `CRB 071 l.271-277` | 250 | 6 | You | You | Initiative Bonus Rounds |
| The Third Portent of Amul | `CRB 071 l.279-285` | 250 | 12 | You | You | Initiative Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5emagielore-of-heavens-attribut-ingredients-et-sorts)

## Lore of Life — attribut, ingrédients et Sorts

> « **Lore Attribute:** Spells cast with *Ghyran*, the Jade Wind, are suffused with life, tending to manifest with a vibrant green light. They are often accompanied by natural phenomena given supernatural qualities. Vines, undergrowth, trees, and rivers all bend to the druid's will. » — `CRB 071 l.293`

> « Living creatures — those without the *Construct*, *Daemonic*, *Ethereal*, or *Undead* Creature Traits — targeted by Spells from the Lore of Life have all *Bleeding* and *Fatigued* Conditions removed after any other effects have been applied as life magic floods through them. Undead targets suffer additional WPB Wounds, ignoring Toughness Bonus and Armour Points. » — `CRB 071 l.295`

> « **Ingredients:** Druids use a wide variety of naturally occurring ingredients, ranging from rare seeds and nuts, humours gathered from sentient creatures in the flush of life, uncommon tree saps, fertile loam, spring waters, and a variety of living ingredients, including plants and smaller animals. » — `CRB 071 l.297`

Une créature vivante visée perd tous ses *Bleeding* et *Fatigued*, après les autres effets. Un mort-vivant subit en plus Willpower Bonus Wounds, sans Toughness Bonus ni Armour Points. Ne sont pas « vivants » : *Construct*, *Daemonic*, *Ethereal*, *Undead*.

Liste : `CRB 071 l.291-363`.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Barkskin | `CRB 071 l.299-305` | 250 | 3 | Touch | 1 | Willpower Bonus Rounds |
| Earthblood | `CRB 071 l.307-313` | 250 | 6 | You | AoE (Willpower Bonus yards) | Willpower Bonus Rounds |
| Earthpool | `CRB 071 l.315-319` | 250 | 7 | Willpower yards | You | Instant |
| Fare of the Land | `CRB 071 l.321-327` | 250 | 4 | Touch | 1 | Willpower Bonus days |
| Forest of Thorns | `CRB 071 l.329-333` | 251 | 6 | Willpower yards | AoE (Willpower Bonus yards) | Willpower Bonus Rounds |
| Lie of the Land | `CRB 071 l.335-341` | 251 | 5 | Initiative Bonus miles | You | Special |
| Lifebloom | `CRB 071 l.343-354` | 251 | 8 | Willpower Bonus yards | Special | Instant |
| Regenerate | `CRB 071 l.356-362` | 251 | 6 | Touch | 1 | Willpower Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5emagielore-of-life-attribut-ingredients-et-sorts)

## Lore of Light — attribut, ingrédients et Sorts

> « **Lore Attribute:** Spells sung from the Lore of Light tend to emit dazzling rays of blinding white light or shroud the caster in shimmering waves of radiance You may choose to inflict one *Blinded* Condition on those targeted by Lore of Light Spells unless they possess the *Arcane Magic (Light)* Talent. Targets with the *Daemonic* or *Undead* Creature Traits also suffer additional IntB Wounds, ignoring Toughness Bonus and Armour Points. » — `CRB 071 l.366`

> « **Ingredients:** Hierophants of the Lore of Light use many artefacts associated with holiness, supplemented by crystals, glass, pyramidions, and small statues carved with sacred symbols, twisting snakes, and moral tales. White candles, silver carvings, and bleached paper are also common. » — `CRB 071 l.368`

Au choix, 1 *Blinded* aux cibles, sauf qui a le Talent *Arcane Magic (Light)*. Une cible *Daemonic* ou *Undead* subit en plus Intelligence Bonus Wounds, sans Toughness Bonus ni Armour Points.

Liste : `CRB 071 l.364-431`.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Banishment | `CRB 071 l.370-378` | 251 | 12 | You | AoE (Willpower Bonus yards) | Instant |
| Blinding Light | `CRB 071 l.380-384` | 251 | 5 | You | You | Instant |
| Clarity of Thought | `CRB 071 l.386-392` | 251 | 6 | Touch | 1 | Intelligence minutes |
| Daemonbane | `CRB 071 l.394-400` | 252 | 10 | Willpower Bonus yards | 1 Daemon | Instant |
| Healing Light | `CRB 071 l.402-408` | 252 | 8 | Willpower Bonus yards | 1 | Instant |
| Net of Amyntok | `CRB 071 l.410-414` | 252 | 8 | Intelligence Bonus yards | 1 | Intelligence Bonus Rounds |
| Phâ's Protection | `CRB 071 l.416-422` | 252 | 10 | You | AoE (Willpower Bonus yards) | Willpower Bonus Rounds |
| Speed of Thought | `CRB 071 l.424-430` | 252 | 8 | You | You | Willpower Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5emagielore-of-light-attribut-ingredients-et-sorts)

## Lore of Metal — attribut, ingrédients et Sorts

> « **Lore Attribute:** The Wind of *Chamon* is dense, and attaches itself to metallic substances. Spells from this lore are accompanied with golden light and heat and are especially effective against foes wearing metal armour. Spells inflicting Damage ignore Armour Points from metal armour and inflict bonus Damage equal to the number of Armour Points of metal armour being worn on any Hit Location struck. So, if your Spell hit an Arm Location protected by 2 Armour Points of metal armour, it would cause an additional +2 Damage and ignore the Armour Points. » — `CRB 071 l.434`

> « **Ingredients:** Heavy metals of all types, esoterically inlaid or carved, comprise the majority of ingredients, though many spells also use trappings associated with a forge, including sections of a bellows marked with mathematical formula, inscribed chunks of an anvil, or fragments of a furnace. » — `CRB 071 l.436`

Les Sorts à Damage ignorent les Armour Points du métal à la localisation touchée, et y ajoutent autant de Damage.

Liste : `CRB 071 l.432-504`.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Crucible of Chamon | `CRB 071 l.438-444` | 253 | 7 | Willpower Bonus yards | 1 object | Instant |
| Enchant Weapon | `CRB 071 l.446-452` | 253 | 6 | 1 yard | Special | Willpower Bonus Rounds |
| Feather of Lead | `CRB 071 l.454-465` | 253 | 5 | Willpower yards | Area of Effect (Willpower Bonus yards) | Willpower Bonus Rounds |
| Fool's Gold | `CRB 071 l.467-475` | 253 | 4 | Touch | 1 | Willpower minutes |
| Forge of Chamon | `CRB 071 l.477-481` | 253 | 9 | Willpower Bonus yards | Special | Willpower minutes |
| Glittering Robe | `CRB 071 l.483-489` | 253 | 6 | You | You | Willpower Bonus Rounds |
| Mutable Metal | `CRB 071 l.491-497` | 253 | 5 | Touch | 1 | Willpower Bonus Rounds |
| Transmutation of Chamon | `CRB 071 l.499-503` | 253 | 12 | Willpower yards | AoE (Willpower Bonus yards) | Willpower Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5emagielore-of-metal-attribut-ingredients-et-sorts)

## Lore of Shadows — attribut, ingrédients et Sorts

> « **Lore Attribute:** Spells cast from the Lore of Shadows are surreptitious and sly: the Magick may be muttered stealthily. Any protective Spells you cast wreathe you in shadows and billowing smoke, providing +2 SL to Stealth Tests for the duration of the Spell. » — `CRB 071 l.507`

> « Furthermore, all Spells cast from the Lore of Shadows inflicting Damage ignore all non-magical Armour Points. » — `CRB 071 l.509`

> « **Ingredients:** Anything used to shroud or conceal is used for Grey Magic ingredients, including cosmetics, scents, scarfs, spectacles, mirrors, and wigs. Items drawn from professions steeped in intrigue and wisdom are also common, with diplomatic artefacts, badges of rank, and the ultimate expression of power — a blade — prevalent. » — `CRB 071 l.511`

Un Sort de protection donne +2 SL aux Tests de Stealth tant qu'il dure ; quels Sorts sont « protective » n'est pas dit **[lacune]**. Les Sorts à Damage ignorent tous les Armour Points non magiques.

Liste : `CRB 071 l.505-571`.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Choking Shadows | `CRB 071 l.513-517` | 254 | 6 | Willpower Bonus yards | 1 | Willpower Bonus Rounds |
| Doppelganger | `CRB 071 l.519-525` | 254 | 10 | You | You | Intelligence Bonus minutes |
| Illusion | `CRB 071 l.527-533` | 254 | 8 | Willpower yards | AoE (Intelligence Bonus yards) | Intelligence minutes |
| Mindslip | `CRB 071 l.535-541` | 254 | 6 | 1 yard | 1 | Intelligence minutes |
| Mystifying Miasma | `CRB 071 l.543-547` | 254 | 6 | Willpower yards | AoE (Willpower Bonus yards) | Willpower Bonus Rounds |
| Shadowsteed | `CRB 071 l.549-557` | 255 | 6 | Willpower Bonus yards | 1 | Until the next dawn |
| Shadowstep | `CRB 071 l.559-563` | 255 | 8 | Willpower yards | You | Instant |
| Shroud of Invisibility | `CRB 071 l.565-571` | 255 | 8 | Touch | 1 | Willpower Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5emagielore-of-shadows-attribut-ingredients-et-sorts)

## Lore of Hedgecraft — attribut, ingrédients et Sorts

### Règle

#### Hors des Collèges › Magie naturelle

**Aucun sort sans composant.** Il se trouve près des villages : (CRB 072 l.9)

- **En cherchant deux heures** : Test de Savoir (Folklore) Accessible (+2 DR), pour 1 + DR composants. (CRB 072 l.11)
- **En l'achetant** : 5 sous l'un. (CRB 072 l.11)

### Preuves

> « **Lore Attribute:** The Hedgefolk believe their lore is a gift from the gods, referring to their spellcasters as the blessed few. Due to their ancient traditions and ingrained belief, their Spells cannot be cast without ingredients, which are an integral part of their spellcasting process. » — `CRB 072 l.9`

> « Fortunately, the ingredients they use are easily found and prepared on the fringes of settlements. You receive 1 + SL ingredients on a successful **Average (+2 SL) Lore (Folklore)** Test after 2 hours of work, or you can buy them for 5 brass pennies each. » — `CRB 072 l.11`

> « **Ingredients:** Hedgefolk use easily sourced local materials prepared to exacting standards using special tools. So, ingredients may include things such as the wings of a dragonfly killed with a silver pin, rods of poplar polished with beeswax on Sonnstill, or bones buried beneath a hedgerow for a winter's month. » — `CRB 072 l.13`

**Ingrédient obligatoire** : sans lui, aucun Sort de ce Lore ne part. On le trouve en 2 heures par un Test de Lore (Folklore) Average (+2 SL), qui en donne 1 + SL, ou on l'achète 5 brass pennies.

Liste : `CRB 072 l.7-78`.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Goodwill | `CRB 072 l.15-19` | 255 | 0 | You | AoE (Fellowship Bonus yards) | Willpower Bonus minutes |
| Halétha's Joy | `CRB 072 l.21-27` | 255 | 0 | Touch | 1 | Fellowship Bonus hours |
| Mirkride | `CRB 072 l.29-39` | 256 | 0 | You | You | Willpower Bonus minutes |
| Nepenthe | `CRB 072 l.41-47` | 256 | 0 | Touch | Special | Willpower Bonus hours |
| Nostrum | `CRB 072 l.49-55` | 256 | 0 | Touch | Special | Dexterity Bonus hours |
| Part the Branches | `CRB 072 l.57-63` | 256 | 0 | You | You | Initiative minutes |
| Protective Charm | `CRB 072 l.65-71` | 256 | 0 | Touch | Special | Willpower Bonus days |
| Shepherd's Eye | `CRB 072 l.73-77` | 256 | 0 | Special | Special | Instant |

**Implémente :** [État calculé](../implemente.generated.md#5emagielore-of-hedgecraft-attribut-ingredients-et-sorts)

## Lore of Witchcraft — attribut, ingrédients et Sorts

### Règle

#### Hors des Collèges › Sorcellerie

- **Un composant n'adoucit une Incantation Imparfaite** que si tu fais 01 à 40 sur la table. Garde ce jet si tu changes de table. (CRB 072 l.81)
- **Il coûte** le NI du sort en sous. (CRB 072 l.81)
- **Ou cherche deux heures** : Test de Savoir (Herboristerie), de Survie en extérieur ou de Piégeage, Accessible (+2 DR), pour 1 + DR composants. (CRB 072 l.81)
- **Focalise** avec Focalisation (Dhar) ou Focalisation (Magick). (CRB 072 l.81)

#### Hors des Collèges › Chaos

| Domaine | Tant que dure le sort, ou à son effet |
|---|---|
| **Nurgle** | Toute cible qui perd une Blessure teste pour une *Blessure Purulente* |
| **Slaanesh** | Les cibles ont −2 DR contre l'*Animosité*, la *Haine* et la Corruption, et +2 DR contre la *Peur* et la *Terreur* |
| **Tzeentch** | Chaque cible fait un Test de Corruption : raté, 1 point de Corruption ; réussi, 1 point de Chance, jusqu'à la fin de la rencontre |

(CRB 074 l.11, CRB 074 l.39, CRB 074 l.69)

### Preuves

> « Ingredients for Witchcraft only reduce Miscast level if you roll 01–40 on a Miscast table (keep the roll if moving down to a new table). They are, however, cheap and readily available: herbs and body parts of small animals for the most part. Ingredients cost a Spell's CN in brass pennies to purchase. Alternatively, you may spend 2 hours foraging with an **Average (+2 SL) Lore (Herbs)**, **Outdoor Survival**, or **Set Trap** Test: a success produces 1 + SL ingredients. The Lore of Witchcraft may be used with Channelling (*Dhar*) or Channelling (Magick). » — `CRB 072 l.81`

> « **Ingredients:** Witches use a medley of common herbs and a horrific mixture of animal body parts, often harvested when a creature is still alive. It is not uncommon to find them clutching lizard eyes, dog toes, donkey gizzard, or much, much worse in their bloody hands as they cast their foul magics. » — `CRB 072 l.83`

- **Ingrédient** : il ne baisse le Miscast que sur un jet de 01–40, jet gardé quand on change de table. Il coûte le CN en brass pennies, ou 2 heures de cueillette et un Test Average (+2 SL) de Lore (Herbs), Outdoor Survival ou Set Trap, qui en donne 1 + SL.
- **Channelling** : (*Dhar*) ou (Magick).
- Le livre n'intitule aucun paragraphe « Lore Attribute » pour ce Lore : ces règles en tiennent lieu.

Liste : `CRB 072 l.79-158`.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Blight | `CRB 072 l.85-96` | 256 | 14 | Willpower Bonus yards | Special | Instant |
| Creeping Menace | `CRB 072 l.98-104` | 257 | 6 | Willpower yards | 1 | Willpower Bonus Rounds |
| Curse of Crippling Pain | `CRB 072 l.106-118` | 257 | 10 | Willpower yards | 1 | Willpower Bonus Rounds |
| Curse of Ill Fortune | `CRB 072 l.120-130` | 257 | 8 | Willpower yards or Willpower Bonus miles (with ingredient) | 1 | Willpower Bonus minutes or days (with ingredient) |
| Glamour | `CRB 072 l.132-138` | 257 | 4 | Touch | 1 adult | Willpower Bonus hours |
| Haunting Horror | `CRB 072 l.140-146` | 257 | 8 | Touch | Special | Willpower days |
| Make Hale | `CRB 072 l.148-152` | 257 | 4 | Touch | 1 | Instant |
| The Evil Eye | `CRB 072 l.154-158` | 257 | 6 | 10 yards (maximum) | 1 (maximum) | Instant |

**Implémente :** [État calculé](../implemente.generated.md#5emagielore-of-witchcraft-attribut-ingredients-et-sorts)

## Lores of Daemonology et Necromancy — Sorts

### Règle

#### Hors des Collèges › Démonologie et Nécromancie

- **Faire paraître un démon mineur** : Test opposé de Focalisation (Dhar) contre son Calme. Gagné, il obéit à un ordre, à la lettre, puis disparaît. Raté, il attaque aussitôt. (CRB 073 l.31)
- **Un octogramme** : aucun démon n'y entre ni n'en sort. (CRB 073 l.41)
- **Les morts-vivants que tu relèves** t'obéissent. Ils retombent si tu meurs ou si tu es *Inconscient*. (CRB 073 l.53, CRB 073 l.61)

### Preuves

> « Perform an Opposed Channelling (*Dhar*)/ Cool Test with the daemon. If successful, the daemon will respond to one command issued by you, quite literally, then vanish (assuming the command is completed before the Duration ends). If failed, the daemon immediately attacks. » — `CRB 073 l.31`

> « Those with the *Daemonic* Trait cannot enter or leave the octagram. » — `CRB 073 l.41`

- Le livre n'intitule aucun paragraphe « Lore Attribute » pour ces deux Lores.

Liste : `CRB 073 l.11-73`.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Destroy Lesser Daemon | `CRB 073 l.11-19` | 258 | 6 | Willpower Bonus yards | 1 Size (Average) or smaller Daemon | Willpower Bonus Rounds |
| Detect Daemon | `CRB 073 l.21-25` | 258 | 4 | Willpower yards | Special | Instant |
| Manifest Lesser Daemon | `CRB 073 l.27-31` | 258 | 8 | Willpower Bonus yards | Special | Willpower Bonus Rounds |
| Octagram | `CRB 073 l.33-41` | 258 | 10 | Touch | AoE (Intelligence Bonus yards across, maximum) | Willpower minutes |
| Raise Dead | `CRB 073 l.47-53` | 258 | 7 | Willpower yards | AoE (Willpower Bonus yards) | Until sunrise |
| Reanimate | `CRB 073 l.55-61` | 258 | 8 | Willpower yards | AoE (Willpower Bonus yards) | Until sunrise |
| Screaming Skull | `CRB 073 l.63-67` | 259 | 8 | Willpower yards | Special | Instant |
| Vanhel's Call | `CRB 073 l.69-73` | 259 | 6 | Willpower yards | Special | Instant |

**Implémente :** [État calculé](../implemente.generated.md#5emagielores-of-daemonology-et-necromancy-sorts)

## Lore of Nurgle — attribut et Sorts

### Règle

#### Hors des Collèges › Miasme pestilentiel

**Un sort de Nurgle, NI 6.** Autour de toi, à moins de ton Bonus de Force Mentale en mètres, pendant autant de Rounds : tout être vivant fait un Test de Résistance Ardu (−2 DR), ou souffre de *Nausée*. Les serviteurs de Nurgle et les moines de la peste n'y sont pas sensibles. (CRB 074 l.21-27)

### Preuves

> « Three of the four Great Powers of Chaos have a unique Lore of Magic — only Khorne, the Blood God, has no Lore of his own, abhorring magic as an insult to warrior honour. Three Spells are provided here for each of the primary Chaos Lores, which can be added to provide flavour to your Chaos cultists in addition to Arcane Spells and the Lore of Daemonology. » — `CRB 074 l.5`

> « The Lore of Nurgle spreads foul disease and filth, mixing bloated excesses of the Jade and Amethyst Winds with whatever corruption comes to hand, then spewing it everywhere. » — `CRB 074 l.9`

> « **Lore Attribute:** Targets of Spells from the Lore of Nurgle become susceptible to infection and disease. While a Spell from the Lore of Nurgle is in effect, any target who suffers a Wound must Test to see if it becomes a *Festering Wound* (see page 180). » — `CRB 074 l.11`

- **Attribut** : tant qu'un Sort de Nurgle agit, chaque Blessure de sa cible demande le Test de *Festering Wound*.

Liste : `CRB 074 l.7-33`.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Festering Inflammation | `CRB 074 l.13-19` | 259 | 5 | Willpower Bonus yards | 1 | Instant |
| Miasma of Pestilence | `CRB 074 l.21-27` | 259 | 6 | You | AoE (Willpower Bonus yards) | Willpower Bonus Rounds |
| Stream of Corruption | `CRB 074 l.29-33` | 259 | 9 | Special | Special | Instant |

**Implémente :** [État calculé](../implemente.generated.md#5emagielore-of-nurgle-attribut-et-sorts)

## Lore of Slaanesh — attribut et Sorts

> « The Lore of Slaanesh revels in torture and excess, all offered to the Prince of Pain and Pleasure for its eternal delight. It is typically wrought by twisting together the Grey, Gold, and Jade Winds into something perverse and exotic. » — `CRB 074 l.37`

> « **Lore Attribute:** Targets of Spells from the Lore of Slannesh find themselves alive to sensation and temptation. While a Spell from the Lore of Slannesh is in effect, targets suffer -2 SL to resist *Animosity*, *Hatred*, and Corruption, but gain +2 SL to resist *Fear* and *Terror*. » — `CRB 074 l.39`

- **Attribut** : tant qu'un Sort de Slaanesh agit, ses cibles ont -2 SL contre *Animosity*, *Hatred* et Corruption, +2 SL contre *Fear* et *Terror*.

Liste : `CRB 074 l.35-63`.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Acquiescence | `CRB 074 l.41-47` | 260 | 5 | Touch | 1 | Willpower Bonus Rounds |
| From Pain, Pleasure | `CRB 074 l.49-55` | 260 | 6 | Touch | 1 | Willpower Bonus Rounds |
| Phantasmagoria | `CRB 074 l.57-63` | 260 | 8 | You | AoE (Willpower Bonus yards) | Willpower Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5emagielore-of-slaanesh-attribut-et-sorts)

## Lore of Tzeentch — attribut et Sorts

> « Tzeentch is the Master of Magic, Treachery, and Lies. The Lore of Tzeentch epitomises this, as it boasts a multitude of powerful spells focusing upon change, all drawing heavily from the Grey, Gold, Blue, and Bright Winds. » — `CRB 074 l.67`

> « **Lore Attribute:** Those affected by Spells of the Lore of Tzeentch are riven by the transformative magic of Chaos. They must pass a **Corruption** Test or gain +1 Corruption Point. Should they pass, they instead gain +1 Fortune Point, which can be used until the end of the encounter. Such are the whims of Tzeentch. » — `CRB 074 l.69`

- **Attribut** : qui est affecté par un Sort de Tzeentch passe un Corruption Test ; raté, +1 Corruption Point ; réussi, +1 Fortune Point jusqu'à la fin de la rencontre.

Liste : `CRB 074 l.65-91`.

| Spell | Réf | Folio | CN | Range | Target | Duration |
|---|---|---|---|---|---|---|
| Boon of Tzeentch | `CRB 074 l.71-77` | 260 | 9 | You | You | Intelligence Bonus days |
| Transformation of Tzeentch | `CRB 074 l.79-83` | 260 | 12 | Willpower Bonus yards | 1 | Willpower Bonus Rounds |
| Treason of Tzeentch | `CRB 074 l.85-91` | 260 | 6 | Willpower yards | AoE (Initiative Bonus yards) | Intelligence Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5emagielore-of-tzeentch-attribut-et-sorts)

## Dark Magic — corruption, complications et pactes

> « When making a Casting Test for a Spell from the Lore of Dark Magic, or when using Channelling (*Dhar*), treat all Miscast results as Major Miscasts, unless the caster has the *Instinctive Diction* Talent. Ingredients have no effect on reducing the severity of a Miscast. » — `TOS 27 l.11`

> « A Lore of Dark Magic Spell is a Corrupting Influence in itself, so any roll of an 8 on the units die when making a casting test for a Spell from the Lore of Dark Magic, or when using Channelling (*Dhar*), results in a Major Miscast and the caster gains 1 Corruption Point. The act of casting a Spell from the Lore of Dark Magic moves an elf towards Dark Yenlui (see **High Elf Players' Guide**, page 46). » — `TOS 27 l.13`

> « When a Lore of Dark Magic Spell is dispelled, a Ritual interrupted without completion, or every time a Casting Test exceeds +4 SL above the Casting Number, roll for a Complication. » — `TOS 27 l.19`

> « Only elves may take this Talent. Using rituals, sacrifice, and careful negotiation, the magic user has bargained with a dark entity to protect them from the worst effects of *Dhar* on their body and soul. They must continue to placate the entity, who hungers for their soul and demands ever more sacrifice with each passing year. When they cast Spells from the Lore of Dark Magic, they can invest any Overcast SL in protecting themself from Corruption, see **Sorceress Pacts** on page 64. Each time they take this Talent, they can make another pact. » — `TOS 27 l.33`

> « Any target who takes damage from a Lore of Dark Magic Spell experiences the sorceress's spite. If the sorceress causes Damage and casts with 3+ SL over the CN, she can choose an additional effect based on her soul pacts. She may use these abilities in conjunction with Overcasting Effects. » — `TOS 28 l.5`

- **Portée** : le Casting Test d'un Sort du Lore of Dark Magic, et tout Test de Channelling (*Dhar*), quel que soit le Lore qu'il sert.
- **Miscast** : toujours Major, sauf Talent *Instinctive Diction* ; les ingrédients n'y font rien.
- **8 aux unités** : un Major Miscast et 1 Point de Corruption, Talent ou non.
- **Yenlui** : lancer un Sort du Lore pousse un elfe vers le Dark Yenlui (`HEPG 16`).
- **Complications** : d100, huit rangées (`TOS 27 l.35-46`), quand un Sort du Lore est dissipé, un Rituel interrompu, ou quand un Casting Test dépasse le CN de plus de 4 SL.
- **Soul Pact** (`TOS 27 l.21-33`) : réservé aux elfes, Max 4 ; le lanceur place des SL d'Overcast pour se garder de la Corruption, un pacte par prise du Talent.
- **Effet de pacte** (`TOS 28 l.5-15`) : à 3 DR ou plus au-delà du CN et si le Sort inflige des Dégâts, un seul effet au choix parmi ceux des pactes tenus, en plus de l'Overcast.

| 1d100 | Complication | Référence |
|---|---|---|
| 01–11 | « Tongues of enervating force lash the world, leaving desaturated, branching scars on everything within WPB yards. Flesh regains its colour over several days, but inanimate objects are now permanently grey. » | `TOS 27 l.39` |
| 12–24 | « A sensation of wrongness suffuses the souls of all living creatures within WPB yards. They must make a **Challenging (+0) Cool** Test, if they fail by −1 SL or more, they now *Fear* the caster. Any other failure, they gain *Hatred* towards the caster. » | `TOS 27 l.40` |
| 25–36 | « Gravity shifts and skews. Liquids drip upward, small objects levitate, and the ground and air within WPB yards roils and pulsates. Tests related to physical movement suffer a −1 SL penalty for 8 Rounds. » | `TOS 27 l.41` |
| 37–48 | « The natural cohesion of the world comes undone, twisting matter into tendrils and fractal patterns. Characters must take a **Challenging (+0) Cool** Test or their Trappings take 1 Damage and deteriorate to gain a Flaw. Roll 1d10: / 1–3 Ugly / 4–7 Shoddy / 8–0 Unreliable » | `TOS 27 l.42` |
| 49–61 | « Thick black ichor pours from the orifices of all living creatures within WPB x 2 yards. Affected Characters make Perception and Language tests at −2 SL for 2D10 Rounds. » | `TOS 27 l.43` |
| 62–74 | « The clashing energies disperse and leave a single dominant wind of magic for 1d10 Rounds. Only Spells from that Lore can be cast. » | `TOS 27 l.44` |
| 75–87 | « Imps of Chaos flicker in and out of existence for 8 Rounds. They whisper sweet promises and terrible threats, penalising all Tests within WPB yards of the sorceress by −2 SL. This does not affect creatures with the *Undead* Trait. » | `TOS 27 l.45` |
| 88–00 | « A shard of warpstone takes root in the world, clinging to reality like tar. The area within WPB yards of the shard becomes a source malign magical power (+2 SL to all Casting or Channelling Tests for the Lore of Dark Magic) and exposes all in the area to Major Corruption each Round they stay in the area of effect. » | `TOS 27 l.46` |

| Pacte | Effet | Référence |
|---|---|---|
| Hekarti | « Spiteful Conjuration. Inflict an additional hit to the Body Hit Location with Damage equal to the base CN of the spell that ignores Armour Points. …or… » | `TOS 28 l.11` |
| Hekarti | « Syphon Harm. Cancels Miscasts and Corruption gain. » | `TOS 28 l.12` |
| Daemon of Slaanesh | « Object of Desire. The caster chooses 3 Characters within WPB yards who must take a Hard (−20) Cool Test. Those who fail are enchanted by the charm and beauty of the caster. For 2d10 Rounds, if they make any hostile actions against the caster, they must first pass a Hard (−20) Cool Test or receive the Surprised Condition. » | `TOS 28 l.13` |
| Daemon of Tzeentch | « Reality Warp. Roll on the Minor Miscast Table, inflicting results on any one Character within WPB yards other than the caster. » | `TOS 28 l.14` |
| Unaligned Daemon | « Infernal Influence. Caster gains the Daemonic 8+ Trait until the next Round. » | `TOS 28 l.15` |

**Sorts du Lore of Dark Magic** (`TOS 28 l.17-222`) :

| Sort | Réf | Page | CN | Portée | Cible | Durée |
|---|---|---|---|---|---|---|
| Arnzipal’s Black Horror | `TOS 28 l.17-23` | 64 | 13 | Willpower yards (or Random Vortex) | AoE (Willpower Bonus yards) | Willpower Bonus Rounds |
| Arnzipal’s Dimensional Door | `TOS 28 l.25-33` | 64 | 10 | Willpower yards | AoE (WPB yards) | WPB Rounds |
| Bladewind | `TOS 28 l.35-41` | 65 | 9 | FelB x 2 yards | AoE (Fellowship Bonus yards) | Instant |
| Chillwind | `TOS 28 l.43-49` | 65 | 10 | Fellowship yards | AoE (Fellowship Bonus yards) | Willpower Bonus Rounds |
| Dark Hand of Destruction | `TOS 28 l.51-57` | 65 | 5 | Touch | 1 (Max) | Instant |
| Darkstar Cloak | `TOS 28 l.59-65` | 65 | 8 | You | You | WPB Rounds |
| Death Spasm | `TOS 28 l.67-73` | 65 | 6 | Willpower yards | 1 | Instant |
| Disturbing Voices | `TOS 28 l.75-81` | 65 | 7 | WPB yards | 1 | 1d10 hours |
| Dominion | `TOS 28 l.83-89` | 65 | 10 | Fel yards | AoE (WPB Yards) | FelB Rounds |
| Doombolt | `TOS 28 l.91-97` | 65 | 7 | Willpower yards | 1 | Instant |
| Grasping Darkness | `TOS 28 l.99-107` | 66 | 9 | Intelligence yards | 1 | Special |
| Memory Leech | `TOS 28 l.109-117` | 66 | 10 | Touch | 1 | Permanent |
| Paralysing Nightmares | `TOS 28 l.119-125` | 66 | 6 | Touch | 1 | 1d10 nights |
| Poisoned Whispers | `TOS 28 l.127-140` | 66 | 8 | Willpower yards | 1 | Special |
| Power of Darkness | `TOS 28 l.142-148` | 66 | 8 | Willpower Bonus yards | AoE (Willpower Bonus yards) | Willpower Bonus Rounds |
| Shroud of Despair | `TOS 28 l.150-156` | 66 | 8 | Willpower yards | AoE (Willpower Bonus yards) | Willpower Bonus Rounds |
| Skies Made Subservient | `TOS 28 l.158-164` | 67 | 10 | Special | Special | Willpower Bonus hours |
| Soul Stealer | `TOS 28 l.166-172` | 67 | 10 | Willpower yards | 1 | Instant |
| Stricken Voices | `TOS 28 l.174-180` | 67 | 9 | Willpower yards | 1 | Willpower Bonus Rounds |
| Stolen Aspect | `TOS 28 l.182-190` | 67 | 7 | Willpower yards | 1 (Maximum) | WPB Rounds |
| Unravelling Will | `TOS 28 l.192-198` | 67 | 7 | Touch | 1 | 1d10 minutes |
| Witch Flight | `TOS 28 l.200-206` | 67 | 9 | Willpower yards | You | Instant |
| Withering Presence | `TOS 28 l.208-214` | 67 | 8 | Touch | 1 | 1d10 hours |
| Word of Pain | `TOS 28 l.216-222` | 67 | 7 | Willpower yards | AoE (Willpower Bonus yards) | Willpower Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5emagiedark-magic-corruption-complications-et-pactes)
