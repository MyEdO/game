# Atlas RAW — Religion (Prières, Bénédictions, Miracles)

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Rédigé pour #7377 ; chaque citation est recopiée de `Source/` par script. Le champ **Implémente** est un lien manuscrit vers
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

Cette fiche couvre, en entier, quatre chapitres du CRB : `064 - Chaos Gods.md`, `065 - Prayers.md` (Pray Test, Sin Points, Wrath of the Gods, pénitence, absolution), `066 - Blessings.md` et `067 - Miracles.md`. Chaque Bénédiction et chaque Miracle y a sa rubrique (plage de lignes, folio, en-tête) ; le texte de son effet se lit au `Source/`. Restent à extraire, portés par #1825 : la religion et les cultes, avec leurs *strictures* et leurs pénitences (chapitres 049 à 063 du livre), et les Talents *Bless*, *Invoke* et *Holy Visions* (`CRB 021`, aire `talents`).

Le jeu n'a pas de MJ (AGENTS.md, règle 7) : chaque endroit où le texte s'en remet au GM est marqué **[au MJ]** ; sauf mention, aucun arbitrage de ces renvois n'est consigné dans cette fiche.

## Sommaire

- [CHAOS GODS — cadre](#chaos-gods--cadre)
- [THE BLESSED — qui prie](#the-blessed--qui-prie)
- [BLESSINGS AND MIRACLES — le Pray Test](#blessings-and-miracles--le-pray-test)
- [LIMITATIONS — parole, unicité, non-cumul](#limitations--parole-unicité-non-cumul)
- [SIN POINTS — gain et total](#sin-points--gain-et-total)
- [SIN AND WRATH — quand la Colère tombe](#sin-and-wrath--quand-la-colère-tombe)
- [WRATH OF THE GODS — table d100](#wrath-of-the-gods--table-d100)
- [DIVINE SERVANTS](#divine-servants)
- [PENANCE — la pénitence](#penance--la-pénitence)
- [ABSOLUTION — retirer des Sin Points](#absolution--retirer-des-sin-points)
- [BLESSINGS — acquisition, format et manifestation](#blessings--acquisition-format-et-manifestation)
- [PETTY CONCERNS — prières répétées](#petty-concerns--prières-répétées)
- [Success Levels — bonus d'une Bénédiction](#success-levels--bonus-dune-bénédiction)
- [BLESSINGS BY CULT — table](#blessings-by-cult--table)
- [Index des 19 Bénédictions](#index-des-19-bénédictions)
- [Success Levels et Touch Miracles — règles des Miracles](#success-levels-et-touch-miracles--règles-des-miracles)
- [Index des 60 Miracles, par culte](#index-des-60-miracles-par-culte)

---

## CHAOS GODS — cadre

> « The Ruinous Powers of Chaos are the foremost existential threat to the Old World, but much about them remains a mystery. Merely seeking such knowledge is punishable by death without permission from one of the cults, and seeking such permission attracts intense scrutiny of your person and motives, and is seldom granted. » — `CRB 064 l.5`

> « the Ruinous Powers are the manifestation of sin itself, a warning that all must live within the moral bounds laid down by the cults. » — `CRB 064 l.7`

Les Puissances de la Ruine sont la grande menace ; chercher à les connaître sans la permission d'un culte est puni de mort. Le peuple ne les connaît que par des surnoms (« the Blood God, the Plague Lord, the Lord of Change, and the Prince of Pain », `CRB 064 l.9`), et elles se combattent entre elles (`CRB 064 l.11`). Ce chapitre ne porte aucune mécanique.

## THE BLESSED — qui prie

> « A small number of the faithful stand apart from their peers, seemingly able to appeal for their deity's direct intervention in the form of miracles. Those who perform such feats are known by many names in different parts of the Old World, including: living saints, gods' servants, the hallowed, divine wills, anointed ones — but, in the Empire, they are most commonly referred to as 'blessed', which is often used as a title. So, if Sister Anna were to be blessed by Sigmar and started to manifest miracles and blessings, she would become 'Blessed Anna', or, in full, 'Blessed Anna, Sister of Sigmar'. » — `CRB 065 l.5`

> « There are two Talents that specifically mark out those Blessed by the gods: *Bless* and *Invoke*. Characters with the *Bless* Talent may enact Blessings, which are minor manifestations of divine will, while the *Invoke* Talent allows the Blessed to call on their gods for more powerful Miracles. For more on these Talents, see **Chapter 4: Skills and Talents**. » — `CRB 065 l.9`

Deux Talents font un Béni : *Bless* ouvre les Bénédictions, manifestations mineures, et *Invoke* les Miracles, plus puissants. « Blessed » sert aussi de titre.

## BLESSINGS AND MIRACLES — le Pray Test

> « Blessing and Miracles are prayers spoken by one of the Blessed, and then empowered by a god. To enact a Blessing or Miracle, make a **Challenging (+0 SL) Pray** Test. If you score a success, your Blessing or Miracle manifests according to its rules, and a high SL will give you bonus effects. If you score a failure, your words are spoken, but your god, for whatever reason, refuses to listen. If you Fumble the Pray Test, you have offended your god and must roll on the **Wrath of the Gods** table. » — `CRB 065 l.13`

Une Bénédiction ou un Miracle se joue par un Test de Pray Challenging (+0 SL). Réussi, la prière se manifeste, et un SL élevé donne des effets en plus ([Bénédictions](#success-levels--bonus-dune-bénédiction), [Miracles](#success-levels-et-touch-miracles--règles-des-miracles)). Raté, le dieu n'écoute pas. Sur un Fumble, le dieu est offensé : jet sur la table [Wrath of the Gods](#wrath-of-the-gods--table-d100). Le double : [`tests.md`](tests.md#criticals-and-fumbles--le-double).

**Implémente :** [État calculé](../implemente.generated.md#5ereligionblessings-and-miracles-le-pray-test)

## LIMITATIONS — parole, unicité, non-cumul

> « You must be able to speak to intone the required prayer, rite, chant, or song to enact a Blessing or Miracle. Each of your Blessings or Miracles can only be in effect once, meaning you have to wait for an existing one to come to an end before using the same prayer again. Each of the gods have different styles of prayers, designed to be intoned in different ways. Whether these are the warcries of Ulric, the shanties of Manann, or the threnodies of Morr, each requires the words be spoken (or sung) firmly, and with conviction. » — `CRB 065 l.17`

> « To represent this, the GM may require that any Pray Tests that are intoned quietly or without confidence have a higher Difficulty. » — `CRB 065 l.19`

> « Multiple invocations of the same prayer by different individuals do not offer cumulative bonuses. Thus, intoning two *Blessings of Finesse* will only provide a bonus of +10 to *Dexterity*. » — `CRB 065 l.21`

- **Parole** : il faut pouvoir parler pour prier (`CRB 065 l.17`).
- **Unicité** : une même prière du même Béni ne fait effet qu'une fois à la fois ; il attend sa fin pour la redire (`CRB 065 l.17`).
- **Voix basse ou sans conviction** : Difficulté plus haute **[au MJ]** (« the GM may require », `CRB 065 l.19`).
- **Non-cumul** : la même prière dite par plusieurs Bénis ne donne son bonus qu'une fois (`CRB 065 l.21`).

**Implémente :** [État calculé](../implemente.generated.md#5ereligionlimitations-parole-unicite-non-cumul)

## SIN POINTS — gain et total

> « The Blessed are watched closely by the gods, and risk gaining the disfavour of their deities if they should act contrary to their gods' will. In game, this is represented with Sin Points. » — `CRB 065 l.25`

> « If you violate any of the cult strictures listed under your god, the GM will award one or more Sin Points depending on the severity of your offence. Every time you receive a Sin Point, it is added to your running total. There is no maximum to the number of Sin Points you can earn. The more points you have, the more upset your god is likely to be should you call upon divine aid. » — `CRB 065 l.27`

Violer une *stricture* de son dieu donne un ou plusieurs Sin Points selon la gravité **[au MJ]**. Ils s'ajoutent à un total sans maximum.

**Implémente :** [État calculé](../implemente.generated.md#5ereligionsin-points-gain-et-total)

## SIN AND WRATH — quand la Colère tombe

> « Appealing to your deity when you have been acting contrary to the god's wishes is risky. Whenever you make a Pray Test, if the units die of the result is equal to or less than your current Sin Point total, then you will suffer the Wrath of the Gods, even if the Pray Test is successful. » — `CRB 065 l.31`

> « Whenever you Fumble a Pray Test, or when the units die of a Pray Test is equal or lower than your current Sin Points, roll on the **Wrath of the Gods** table. The GM may also use it, or pluck results from it, whenever you foolishly insult any of the gods. » — `CRB 065 l.35`

> « When rolling on the **Wrath of the Gods** table, add +10 to the roll for each Sin Point you have accrued. After rolling and applying the result, reduce your Sin points by 1, to a minimum of 0. » — `CRB 065 l.37`

- **Deux déclencheurs** : un Fumble au Pray Test, ou un dé des unités inférieur ou égal au total de Sin Points, même sur une réussite (`CRB 065 l.31`, `l.35`). Sans Sin Point, un 0 au dé des unités est à la lettre « equal to » le total : le livre ne tranche pas **[lacune]**. Lecture jouée, révisable : pas de Colère sans Sin Point (`uniteDeLaColere`, `src/engine/magic.ts`).
- **Jet** : d100, +10 par Sin Point (`CRB 065 l.37`).
- **Après le jet** : le résultat s'applique, puis le total baisse de 1, au minimum 0 (`CRB 065 l.37`).
- Le GM peut aussi s'en servir quand on insulte un dieu **[au MJ]** (`CRB 065 l.35`).

**Implémente :** [État calculé](../implemente.generated.md#5ereligionsin-and-wrath-quand-la-colere-tombe)

## WRATH OF THE GODS — table d100

| d100 | Result | Réf |
|---|---|---|
| 01–05 | Holy Visions: Visions of your god plague your senses. Attempt an Average (+2 SL) Cool Test. If you fail, gain one Stunned Condition. The GM determines what the visions may be. | `CRB 065 l.43` |
| 06–10 | Think Over Your Deeds: Any successful Pray Test cannot achieve more than +0 SL for the next week. | `CRB 065 l.44` |
| 11–15 | Heed My Lessons: You suffer a -1 SL penalty to your Pray Skill for the next 1d10 + Sin Points Rounds. | `CRB 065 l.45` |
| 16–20 | Prove Your Devotion: Gain the Prone Condition. This Condition is not removed until you score a success with an Average (+2 SL) Pray Test. | `CRB 065 l.46` |
| 21–25 | You Try My Patience: You cannot enact any Pray Tests for 1d10 Rounds. | `CRB 065 l.47` |
| 26–30 | You Do Not Understand My Intent: You suffer a penalty of -1 SL to any Skills associated with your deity (as determined by the GM) for the next 1d10 + Sin Points hours. | `CRB 065 l.48` |
| 31–35 | Your Lack of Faith is a Sorrow to Me: You cannot enact any Pray Tests for 1d10 + Sin points Rounds. | `CRB 065 l.49` |
| 36–40 | Share My Pain: You suffer 1 + Sin Points Wounds, ignoring Toughness Bonus and Armour Points. Also, attempt an Average (+2 SL) Endurance Test. If you fail, gain one Stunned Condition. | `CRB 065 l.50` |
| 41–45 | Your Cause Is Unworthy: Your allied targets gain the Prone Condition. Any Blessings or Miracles of your deity targeting them automatically fail for the next 1d10 + Sin Points days. | `CRB 065 l.51` |
| 46–50 | Cease Your Prattling: You cannot enact any Pray Tests for the next 2d10 + Sin points Rounds. | `CRB 065 l.52` |
| 51–55 | Feel My Wrath: You suffer 1d10 + Sin Points Wounds. Also attempt a Challenging (+0 SL) Endurance Test. If you fail, gain one Stunned Condition. | `CRB 065 l.53` |
| 56–60 | I Shall Not Aid You: You suffer a penalty of -1 SL to a Skill associated with your deity (as determined by the GM) for the next 1d10 + Sin Points days. | `CRB 065 l.54` |
| 61–65 | Divine Wounds: Gain 1 + Sin Points Bleeding Conditions. | `CRB 065 l.55` |
| 66–70 | Struck Blind: Gain the Prone Condition. Gain 3 Blinded Conditions, which can only be removed by passing a Challenging (+0 SL) Pray Test, with success removing 1 + SL Blinded Conditions. | `CRB 065 l.56` |
| 71–75 | What Will You Sacrifice?: You suffer 1d10 + Sin Points Wounds, ignoring Toughness Bonus and Armour Points Also, attempt a Difficult (-1 SL) Endurance Test. If you fail, gain one Stunned Condition. | `CRB 065 l.57` |
| 76–80 | You Have Sinned Against Me: Your god is extremely annoyed and forces you to enact Pray Tests as your Action for the next 1d10 + Sin Points Rounds as a penance. | `CRB 065 l.58` |
| 81–87 | Purge the Flesh: You suffer 2d10 + Sin Points Wounds, ignoring Toughness Bonus and Armour Points. Also, attempt a Hard (-2 SL) Endurance Test. If you fail, gain one Stunned Condition, plus one Stunned Condition for every -1 SL. | `CRB 065 l.59` |
| 88 | Daemonic Interference: The Dark Gods answer your pleas instead of your patron. A Lesser Daemon appears within 2d10 yards of your position and attacks the nearest target. | `CRB 065 l.60` |
| 89–95 | Fear My Wrath: Gain 1 + Sin Points Broken Conditions. | `CRB 065 l.61` |
| 96–100 | Go On Penance: You must go on a Penance. | `CRB 065 l.62` |
| 101–105 | Castigation: You are reduced to 0 Wounds (if you are not there already) then gain an Unconscious Condition, which cannot be removed until you regain at least 1 Wound. | `CRB 065 l.63` |
| 106–110 | Do Not Use My Name in Vain: You lose the Bless and Invoke Talents for the next 1d10 + Sin Points days. | `CRB 065 l.64` |
| 111–115 | Rely Not upon Your Vanities: You have all of your Trappings removed. For each Penance you complete, you will have one taken magical item returned to you, should you have any. | `CRB 065 l.65` |
| 116–120 | You Abuse My Mercy: You lose the Bless and Invoke Talents for the next 2d10 + Sin Points days. | `CRB 065 l.66` |
| 121–125 | Behold Your Wickedness: You suffer excruciating visions of all your failures, which seem to take an eternity, but are over in a moment. The next time you would normally refresh your pool of Fortune Points you only gain 1. | `CRB 065 l.67` |
| 126–130 | Thunderbolts and Lightning: Your god smites you. You are reduced to 0 Wounds (if you are not there already) and gain an Ablaze Condition. | `CRB 065 l.68` |
| 131–135 | Suffer as I Suffer: You gain 1 + Sin Points Bleeding Conditions every morning, until you have performed a Penance. | `CRB 065 l.69` |
| 136–140 | Excommunication: You lose the Bless and Invoke Talents until you perform 2 Penances; the first Penance returns the Bless Talent, and the second returns the Invoke Talent. All cultists of your god are automatically aware of your circumstance. Tests to interact with them are automatically Very Hard (-3 SL), and may not be positively modified above this. | `CRB 065 l.70` |
| 141–145 | Prove Your Worth: A Divine Servant of your deity appears within 1d100 yards and attacks, intervenes, berates, or similar according to the nature of the offended god. | `CRB 065 l.71` |
| 146–150 | I Cast You Out: You are abandoned by your god. You permanently lose the Bless and Invoke Talents, and lose all Pray Advances. Further, all cultists of your god are automatically aware of your circumstance; all Tests to interact with them are automatically Very Hard (-3 SL), and may not be positively modified above this. | `CRB 065 l.72` |
| 151+ | Called to Account: You are summoned before your god to face final judgement. Unless you have a Fate Point, you never return. If you spend a Fate Point, you are returned at a point of the GM's choosing, and also suffer the effects of I Cast You Out. | `CRB 065 l.73` |

- **[au MJ]** : la teneur des visions (01–05), les Compétences associées au dieu (26–30, 56–60), le point de retour (151+). La forme du Divine Servant (141–145) suit la nature du dieu offensé.
- Le livre écrit « ignoring Toughness Bonus and Armour Points » aux rangées 36–40, 71–75 et 81–87, et ne l'écrit pas à la rangée 51–55 (`CRB 065 l.53`).
- « plus one Stunned Condition for every -1 SL » de la rangée 81–87 s'ajoute au premier *Stunned* (`CRB 065 l.59`).
- États posés : [`etats.md`](etats.md#sommaire). Le Fate Point de la rangée 151+ : [`tests.md`](tests.md#cheating-death--how-did-that-miss-et-not-today).

**Implémente :** [État calculé](../implemente.generated.md#5ereligionwrath-of-the-gods-table-d100)

## DIVINE SERVANTS

> « Divine Servants are supernatural minions of the gods in the material realm, in the same way that Daemons serve the Dark Gods. They tend to take the form either of a favoured animal — such as a white wolf for Ulric or a golden eagle for Myrmidia — or a departed devotee of the god, such as a legendary priest or templar. To construct Divine Servants appropriate to the god at hand, use the rules in **Chapter 12: Bestiary**, modifying an animal, human, or daemon as you see fit. » — `CRB 065 l.77`

Un Serviteur divin est l'équivalent, pour un dieu, d'un démon pour les Dieux Sombres : un animal favori ou un dévot défunt. Son profil se construit depuis un animal, un humain ou un démon du Bestiary **[au MJ]**. Il paraît à la rangée 141–145 de la Colère (`CRB 065 l.71`) et peut porter une pénitence (`CRB 065 l.81`).

## PENANCE — la pénitence

> « Some Wrath of the Gods results require penance. The GM can decide upon a suitable penance depending on your misdeed, or they may prefer you to choose your own penance, with further punishment awaiting if you are insufficiently penitent. Examples of typical penances are listed in each cult description. Penances may come in the form of a vision, divine inspiration or, very rarely, by direct communication from your deity. If you are not worthy of such contact, a penance may be conveyed through another member of your cult. Alternatively, a Divine Servant of the cult could manifest — this could be a dead teacher, a figure of legend, or an appropriate animal — and inform you what is required. The GM should consider the sins involved, and how the god in question would likely react to these. » — `CRB 065 l.81`

Certains résultats de la Colère exigent une pénitence (rangées 96–100, 111–115, 131–135 et 136–140 : `CRB 065 l.62`, `l.65`, `l.69-70`). Sa teneur est laissée ouverte **[au MJ]** ; chaque culte en donne des exemples dans sa description.

**Implémente :** [État calculé](../implemente.generated.md#5ereligionpenance-la-penitence)

## ABSOLUTION — retirer des Sin Points

> « If a character behaves in a particularly pious manner, such as completing an arduous pilgrimage, or making a significant donation to their cult, the GM may wish to remove one or more Sin Points with a successful Pray Test, used to show you are begging for absolution. This, of course, also risks the chance of Wrath of the Gods. Otherwise, the only way to remove Sin Points is by rolling on the **Wrath of the Gods** table. » — `CRB 065 l.85`

Deux voies seulement ôtent des Sin Points : un acte pieux (pèlerinage ardu, don important) suivi d'un Pray Test réussi **[au MJ]**, avec son propre risque de Colère ; ou un jet sur la table, qui en retire 1.

**Implémente :** [État calculé](../implemente.generated.md#5ereligionabsolution-retirer-des-sin-points)

## BLESSINGS — acquisition, format et manifestation

> « Blessings are minor manifestations of divine will; a Character with the *Bless* Talent receives all six Blessings for their cult as listed in **Blessings by Cult**. » — `CRB 066 l.5`

Le Talent *Bless* donne d'un coup les six Bénédictions du culte.

**PRAYER FORMAT** (`CRB 066 l.7-13`), commun aux Bénédictions et aux Miracles :

> « **Range:** A range in yards, or marked as 'Touch', showing you need to touch your target. » — `CRB 066 l.10`

> « **Target:** The number of targets affected; it may just be you. » — `CRB 066 l.11`

> « **Duration:** The duration of the prayer, usually expressed as 'Instant' or as a number of Rounds. » — `CRB 066 l.12`

**DIVINE MANIFESTATIONS** :

> « Blessings are subtle, completely imperceptible to those without the *Holy Visions* Talent, their manifestation usually indistinguishable to good fortune. In this way, clerics of the Old World without the *Bless* Talent often appear to be as effective as those with it. By comparison, Miracles are overtly manifest, always accompanied by holy signs and portents, which should reflect the circumstances and relevant deity. For instance, an Ulrican Miracle may be accompanied by a chill wind and the spectral howl of wolves, while those receiving a Miracle of Manann may find themselves drenched in saltwater. » — `CRB 066 l.45`

Une Bénédiction ne se remarque pas sans le Talent *Holy Visions* ; un Miracle est toujours manifeste. **BLESSING NAMES** : chaque culte a ses propres noms de Bénédiction, l'effet reste le même (`CRB 066 l.205-207`).

**Implémente :** [État calculé](../implemente.generated.md#5ereligionblessings-acquisition-format-et-manifestation)

## PETTY CONCERNS — prières répétées

> « Even gentle Shallya grows irritated when the Blessed abuse their privileges. If the GM wishes, multiple uses of Blessings and Miracles in the same scene, on the same injury, on the same target, or similar can anger the gods, and result in Sin Points, typically ranging from 1 to 3. » — `CRB 066 l.17`

Répéter Bénédictions et Miracles dans une même scène, sur la même blessure ou la même cible, peut donner 1 à 3 Sin Points **[au MJ]**. Arbitrage consigné à #5056 et porté par la règle optionnelle `priere-repetee-peche` : 1 Sin Point dès la deuxième fois sur la même cible dans la rencontre.

**Implémente :** [État calculé](../implemente.generated.md#5ereligionpetty-concerns-prieres-repetees)

## Success Levels — bonus d'une Bénédiction

> « For every +2 SL you score in a Pray Test when attempting a Blessing, you may choose one of the following benefits: » — `CRB 066 l.21`

| Option | Par tranche de +2 SL | Réf |
|---|---|---|
| Range | +6 yards | `CRB 066 l.23` |
| Targets | +1 | `CRB 066 l.24` |
| Duration | +6 Rounds | `CRB 066 l.25` |

> « If the Blessing in question has a Duration of 'Instant', you may not extend the Duration. You may choose the same option more than once. For instance, if you rolled +4 SL on a *Blessing of Healing*, you could heal three targets you were touching, two targets up to 6 yards away, or one target up to 12 yards away. » — `CRB 066 l.27`

Chaque tranche de +2 SL achète **une** option, et la même peut se reprendre. Une Bénédiction « Instant » ne s'allonge pas.

**Implémente :** [État calculé](../implemente.generated.md#5ereligionsuccess-levels-bonus-d-une-benediction)

## BLESSINGS BY CULT — table

Six Bénédictions par culte (`CRB 066 l.29-41`) :

| Culte | 1 | 2 | 3 | 4 | 5 | 6 | Réf |
|---|---|---|---|---|---|---|---|
| Manann | Battle | Breath | Courage | Hardiness | Savagery | Tenacity | `CRB 066 l.31` |
| Morr | Breath | Courage | Fortune | Righteousness | Tenacity | Wisdom | `CRB 066 l.33` |
| Myrmidia | Battle | Conscience | Courage | Fortune | Protection | Righteousness | `CRB 066 l.34` |
| Ranald | Charisma | Conscience | Finesse | Fortune | Protection | Wit | `CRB 066 l.35` |
| Rhya | Breath | Conscience | Grace | Healing | Protection | Recuperation | `CRB 066 l.36` |
| Shallya | Breath | Conscience | Healing | Protection | Recuperation | Tenacity | `CRB 066 l.37` |
| Sigmar | Battle | Courage | Hardiness | Might | Protection | Righteousness | `CRB 066 l.38` |
| Taal | Battle | Breath | Conscience | Hardiness | The Hunt | Savagery | `CRB 066 l.39` |
| Ulric | Battle | Courage | Hardiness | Might | Savagery | Tenacity | `CRB 066 l.40` |
| Verena | Conscience | Courage | Fortune | Righteousness | Wisdom | Wit | `CRB 066 l.41` |

**Implémente :** [État calculé](../implemente.generated.md#5ereligionblessings-by-cult-table)

## Index des 19 Bénédictions

Rubriques de `CRB 066 l.47-203` ; en-têtes verbatim.

| Prière | Réf | Folio | Range | Target | Duration |
|---|---|---|---|---|---|
| Blessing of Battle | `CRB 066 l.47-53` | 221 | 6 yards | 1 | 6 rounds |
| Blessing of Breath | `CRB 066 l.55-61` | 221 | 6 yards | 1 | 6 rounds |
| Blessing of Charisma | `CRB 066 l.63-69` | 221 | 6 yards | 1 | 6 rounds |
| Blessing of Conscience | `CRB 066 l.71-77` | 221 | 6 yards | 1 | 6 rounds |
| Blessing of Courage | `CRB 066 l.79-85` | 221 | 6 yards | 1 | 6 rounds |
| Blessing of Finesse | `CRB 066 l.87-93` | 221 | 6 yards | 1 | 6 rounds |
| Blessing of Fortune | `CRB 066 l.95-101` | 221 | 6 yards | 1 | 6 rounds |
| Blessing of Grace | `CRB 066 l.103-109` | 221 | 6 yards | 1 | 6 rounds |
| Blessing of Hardiness | `CRB 066 l.111-117` | 221 | 6 yards | 1 | 6 rounds |
| Blessing of Healing | `CRB 066 l.119-125` | 221 | Touch | 1 | Instant |
| Blessing of The Hunt | `CRB 066 l.127-133` | 221 | 6 yards | 1 | 6 rounds |
| Blessing of Might | `CRB 066 l.135-143` | 221 | 6 yards | 1 | 6 rounds |
| Blessing of Protection | `CRB 066 l.145-151` | 221 | 6 yards | 1 | 6 rounds |
| Blessing of Recuperation | `CRB 066 l.153-157` | 221 | Touch | 1 | Instant |
| Blessing of Righteousness | `CRB 066 l.159-165` | 221 | 6 yards | 1 | 6 rounds |
| Blessing of Savagery | `CRB 066 l.167-175` | 221 | 6 yards | 1 | 6 rounds |
| Blessing of Tenacity | `CRB 066 l.177-183` | 221 | 6 yards | 1 | Instant |
| Blessing of Wisdom | `CRB 066 l.185-193` | 221 | 6 yards | 1 | 6 rounds |
| Blessing of Wit | `CRB 066 l.195-203` | 221 | 6 yards | 1 | 6 rounds |

**Implémente :** [État calculé](../implemente.generated.md#5ereligionindex-des-19-benedictions)

## Success Levels et Touch Miracles — règles des Miracles

> « Miracles are major manifestations of a god's will, awe-inspiring events everyone will notice; a Character with the *Invoke* Talent can empower one of the Miracles for their cult from the following lists. » — `CRB 067 l.5`

> « For every 2 Success Levels you achieve in a Miracle Pray Test, you may add additional Range, Targets, or Duration equal to the initial value listed in the Miracle. So, a Miracle with a Range of 50 yards could be increased by an extra +50 yards for every +2 SL scored. Miracles with a Range and Target of 'You' may only target the Blessed Priest making the Pray Test, and can never have the Range or Targets increased. Similarly, if the Miracle has a Duration of 'Instant', you cannot extend its Duration. » — `CRB 067 l.9`

> « Certain Miracles require you to touch the target. To touch a creature who does not wish to be touched, make an **Opposed Melee (Brawling)** or **Sleight of Hand/Dodge** or **Melee** Test. If required, reverse the Test to determine Hit Location. » — `CRB 067 l.13`

- **Acquisition** : *Invoke* ouvre l'un des Miracles de la liste du culte (`CRB 067 l.5`).
- **SL** : chaque tranche de 2 SL ajoute à Range, Targets **ou** Duration sa valeur initiale, et non le +6 / +1 / +6 des Bénédictions (`CRB 067 l.9`). Un Miracle « You » ne s'étend ni en portée ni en cibles, un Miracle « Instant » ne s'allonge pas. L'Area of Effect n'est pas dans la liste.
- **Contact** : toucher qui s'y refuse demande un Opposed Test de Melee (Brawling) ou Sleight of Hand contre Dodge ou Melee ; ce Test, inversé, donne au besoin la Hit Location (`CRB 067 l.13`). Même règle pour les Sorts : [`magie.md`](magie.md#touch-spells-in-combat--sorts-de-contact).

**Talents qui donnent ou renforcent un Miracle**

| Talent | Phrase du livre | Réf |
|---|---|---|
| *Invoke (Deity)* | « Upon learning the Talent, you gain one Miracle of your choice from those available to your patron. You may now memorise additional Miracles from those available to your patron for the following cost in XP. » | `CRB 021 l.348` |
| *Holy Hatred* | « When causing Wounds with a Miracle, you may deal +2 Wounds. » | `CRB 021 l.316` |

Un Miracle de plus coûte 100 XP jusqu'à 5 Miracles connus, 200 de 6 à 10, 300 de 11 à 15, 400 de 16 à 20, 500 au-delà (`CRB 021 l.352-358`).

**Implémente :** [État calculé](../implemente.generated.md#5ereligionsuccess-levels-et-touch-miracles-regles-des-miracles)

## Index des 60 Miracles, par culte

Six Miracles par culte ; en-têtes verbatim. « AoE (X yards) » : ni ce chapitre ni celui des Bénédictions ne disent si X est un rayon ou un diamètre **[lacune]**.

### Miracles of Manann

Liste : `CRB 067 l.15-61`.

| Prière | Réf | Folio | Range | Target | Duration |
|---|---|---|---|---|---|
| Becalm | `CRB 067 l.17-25` | 222 | Fellowship Bonus miles | 1 sailing vessel within line of sight | 1 hour |
| Drowned Man's Face | `CRB 067 l.27-31` | 222 | Fellowship yards | 1 | Fellowship Bonus Rounds |
| Fair Winds | `CRB 067 l.33-41` | 222 | Initiative Bonus miles | 1 sailing vessel within line of sight | 1 hour |
| Manalt's Bounty | `CRB 067 l.43-49` | 222 | Special | Special | Instant |
| Sea Legs | `CRB 067 l.51-55` | 223 | Fellowship yards | 1 | Fellowship Bonus Rounds |
| Waterwalk | `CRB 067 l.57-61` | 223 | You | You | Fellowship Bonus minutes |

**Implémente :** [État calculé](../implemente.generated.md#5ereligionmiracles-of-manann)

### Miracles of Morr

Liste : `CRB 067 l.63-107`.

| Prière | Réf | Folio | Range | Target | Duration |
|---|---|---|---|---|---|
| Death Mask | `CRB 067 l.65-69` | 223 | You | You | Fellowship Bonus Rounds |
| Destroy Undead | `CRB 067 l.71-77` | 223 | Yo | AoE (Fellowship Bonus yards) | Instant |
| Dooming | `CRB 067 l.79-85` | 223 | Touch | 1 | Instant |
| Last Rites | `CRB 067 l.87-93` | 223 | 1 yard | 1 | Instant |
| Portal's Threshold | `CRB 067 l.95-101` | 223 | Touch | Special | Until sunrise |
| Stay Morr's Hand | `CRB 067 l.103-107` | 223 | Touch | 1 | Fellowship Bonus hours |

**Implémente :** [État calculé](../implemente.generated.md#5ereligionmiracles-of-morr)

### Miracles of Myrmidia

Liste : `CRB 067 l.109-151`.

| Prière | Réf | Folio | Range | Target | Duration |
|---|---|---|---|---|---|
| Blazing Sun | `CRB 067 l.111-115` | 224 | Special | Special | Instant |
| Eagle's Eye | `CRB 067 l.117-121` | 224 | Fellowship yards | You | Fellowship Bonus Rounds |
| Fury's Call | `CRB 067 l.123-129` | 224 | You | AoE (Fellowship Bonus yards) | Fellowship Bonus Rounds |
| Inspiring | `CRB 067 l.131-137` | 224 | You | AoE (Fellowship Bonus yards) | Fellowship Bonus Rounds |
| Shield of Myrmidia | `CRB 067 l.139-145` | 224 | Fellowship yards | Fellowship Bonus | Fellowship Bonus Rounds |
| Spear of Myrmidia | `CRB 067 l.147-151` | 224 | You | You | Fellowship Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5ereligionmiracles-of-myrmidia)

### Miracles of Ranald

Liste : `CRB 067 l.153-201`.

| Prière | Réf | Folio | Range | Target | Duration |
|---|---|---|---|---|---|
| An Invitation | `CRB 067 l.155-161` | 224 | 1 yard | 1 | Instant |
| Cat's Eyes | `CRB 067 l.163-167` | 224 | Fellowship yards | You | Fellowship Bonus Rounds |
| Cheat the Odds | `CRB 067 l.169-175` | 224 | You | You | Special |
| Ranald's Grace | `CRB 067 l.177-181` | 225 | Touch | 1 | Fellowship Bonus Rounds |
| Trickster's Glamour | `CRB 067 l.183-195` | 225 | 1 yard | 1 | Fellowship Bonus minutes |
| You Saw Nothing | `CRB 067 l.197-201` | 225 | Fellowship yards | 1 | Fellowship Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5ereligionmiracles-of-ranald)

### Miracles of Rhya

Liste : `CRB 067 l.203-258`.

| Prière | Réf | Folio | Range | Target | Duration |
|---|---|---|---|---|---|
| Rhya's Children | `CRB 067 l.205-213` | 225 | You | AoE (Fellowship yards) | Fellowship Bonus Rounds |
| Rhya's Harvest | `CRB 067 l.215-221` | 225 | Touch | Special | 1 Round |
| Rhya's Shelter | `CRB 067 l.223-229` | 225 | You | You | Special |
| Rhya's Succour | `CRB 067 l.231-237` | 225 | Fellowship yards | Fellowship Bonus | Instant |
| Rhya's Touch | `CRB 067 l.239-250` | 225 | Touch | 1 | Special |
| Rhya's Union | `CRB 067 l.252-258` | 226 | Touch | Special | Fellowship Bonus hours |

**Implémente :** [État calculé](../implemente.generated.md#5ereligionmiracles-of-rhya)

### Miracles of Shallya

Liste : `CRB 067 l.260-304`.

| Prière | Réf | Folio | Range | Target | Duration |
|---|---|---|---|---|---|
| Anchorite's Endurance | `CRB 067 l.262-268` | 226 | Fellowship yards | 1 | Fellowship Bonus Rounds |
| Balm to a Wounded Mind | `CRB 067 l.270-274` | 226 | Touch | 1 | Fellowship Bonus minutes |
| Bitter Catharsis | `CRB 067 l.276-282` | 226 | Touch | 1 | Instant |
| Martyr | `CRB 067 l.284-288` | 226 | Fellowship yards | 1 | Fellowship Bonus Rounds |
| Shallya's Tears | `CRB 067 l.290-296` | 226 | Touch | 1 | Special |
| Unblemished Innocence | `CRB 067 l.298-304` | 226 | Touch | 1 | Instant |

**Implémente :** [État calculé](../implemente.generated.md#5ereligionmiracles-of-shallya)

### Miracles of Sigmar

Liste : `CRB 067 l.306-358`.

| Prière | Réf | Folio | Range | Target | Duration |
|---|---|---|---|---|---|
| Beacon of Righteous Virtue | `CRB 067 l.308-314` | 226 | You | You | Fellowship Bonus Rounds |
| Heed Not the Witch | `CRB 067 l.316-324` | 226 | You | You with AoE (Fellowship Bonus yards) | Fellowship Bonus Rounds |
| Sigmar's Fiery Hammer | `CRB 067 l.326-330` | 227 | You | You | Fellowship Bonus Rounds |
| Soulfire | `CRB 067 l.332-340` | 227 | You | AoE (Fellowship Bonus yards) | Instant |
| Twin-tailed Comet | `CRB 067 l.342-350` | 227 | Fellowship yards | AoE (Fellowship Bonus yards, maximum) | Instant |
| Vanquish the Unrighteous | `CRB 067 l.352-358` | 227 | You | AoE (Fellowship Bonus yards) | Fellowship Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5ereligionmiracles-of-sigmar)

### Miracles of Taal

Liste : `CRB 067 l.360-400`.

| Prière | Réf | Folio | Range | Target | Duration |
|---|---|---|---|---|---|
| Animal Instincts | `CRB 067 l.362-366` | 227 | Touch | 1 | Fellowship Bonus hours |
| King of the Wild | `CRB 067 l.368-372` | 227 | Fellowship yards | 1 | Fellowship Bonus minutes |
| Leaping Stag | `CRB 067 l.374-378` | 227 | You | You | Fellowship Bonus Rounds |
| Lord of the Hunt | `CRB 067 l.380-384` | 227 | You | You | Fellowship Bonus hours |
| Tanglefoot | `CRB 067 l.386-394` | 228 | Fellowship yards | AoE (Fellowship Bonus yards) | Instant |
| Tooth and Claw | `CRB 067 l.396-400` | 228 | You | You | Fellowship Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5ereligionmiracles-of-taal)

### Miracles of Ulric

Liste : `CRB 067 l.402-442`.

| Prière | Réf | Folio | Range | Target | Duration |
|---|---|---|---|---|---|
| Hoarfrost's Chill | `CRB 067 l.404-410` | 228 | You | AoE (Fellowship yards) | Fellowship Bonus Rounds |
| Howl of the Wolf | `CRB 067 l.412-416` | 228 | Fellowship yards | Special | Fellowship Bonus Rounds |
| Pelt of the Winter Wolf | `CRB 067 l.418-422` | 228 | Touch | 1 | Fellowship Bonus hours |
| The Snow King's Judgement | `CRB 067 l.424-430` | 228 | Fellowship yards | 1 | Instant |
| Ulric's Fury | `CRB 067 l.432-436` | 228 | Fellowship yards | 1 | Fellowship Bonus Rounds |
| Winter's Bite | `CRB 067 l.438-442` | 228 | You | You | Fellowship Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5ereligionmiracles-of-ulric)

### Miracles of Verena

Liste : `CRB 067 l.444-488`.

| Prière | Réf | Folio | Range | Target | Duration |
|---|---|---|---|---|---|
| As Verena Is My Witness | `CRB 067 l.446-450` | 229 | You | You | Fellowship Bonus Rounds |
| Blind Justice | `CRB 067 l.452-456` | 229 | You | You | Fellowship Bonus Rounds |
| Shackles of Truth | `CRB 067 l.458-466` | 229 | Fellowship Bonus yards | 1 | Fellowship Bonus Rounds |
| Sword of Justice | `CRB 067 l.468-472` | 229 | You | You | Fellowship Bonus Rounds |
| Truth Will Out | `CRB 067 l.474-482` | 229 | Fellowship Bonus yards | 1 | Instant |
| Wisdom of the Owl | `CRB 067 l.484-488` | 229 | You | You | Fellowship Bonus Rounds |

**Implémente :** [État calculé](../implemente.generated.md#5ereligionmiracles-of-verena)

La portée « Yo » de *Destroy Undead* (`CRB 067 l.73`) est la coquille imprimée au folio 223, recopiée telle quelle ; le texte (« ripples forth from your body », `CRB 067 l.77`) dit « You ».
