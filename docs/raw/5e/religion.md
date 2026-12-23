# Atlas RAW — Religion (Prières, Bénédictions, Miracles)

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Rédigé pour #7377 ; chaque citation est recopiée de `Source/` par script. Le champ **Implémente** est un lien manuscrit vers
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

Cette fiche couvre, en entier, quatre chapitres du CRB : `064 - Chaos Gods.md`, `065 - Prayers.md` (Pray Test, Sin Points, Wrath of the Gods, pénitence, absolution), `066 - Blessings.md` et `067 - Miracles.md`. Chaque Bénédiction et chaque Miracle y a sa rubrique (plage de lignes, folio, en-tête) ; le texte de son effet se lit au `Source/`. Restent à extraire, portés par #1825 : l'histoire et l'organisation des cultes (chapitres 049 à 063 du livre) et les Talents *Bless*, *Invoke* et *Holy Visions* (`CRB 021`, aire `talents`).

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
- [LITTLE PRAYERS — prier sans être Béni](#little-prayers--prier-sans-être-béni)
- [CULTS — commandements et pénitences des dix cultes](#cults--commandements-et-pénitences-des-dix-cultes)

---

## CHAOS GODS — cadre

> « The Ruinous Powers of Chaos are the foremost existential threat to the Old World, but much about them remains a mystery. Merely seeking such knowledge is punishable by death without permission from one of the cults, and seeking such permission attracts intense scrutiny of your person and motives, and is seldom granted. » — `CRB 064 l.5`

> « the Ruinous Powers are the manifestation of sin itself, a warning that all must live within the moral bounds laid down by the cults. » — `CRB 064 l.7`

Les Puissances de la Ruine sont la grande menace ; chercher à les connaître sans la permission d'un culte est puni de mort. Le peuple ne les connaît que par des surnoms (« the Blood God, the Plague Lord, the Lord of Change, and the Prince of Pain », `CRB 064 l.9`), et elles se combattent entre elles (`CRB 064 l.11`). Ce chapitre ne porte aucune mécanique.

## THE BLESSED — qui prie

### Règle

#### Faire une prière › Qui peut prier

- **Le Talent *Béni*** donne toutes les Bénédictions de ton dieu. (CRB 021 l.79, CRB 066 l.5)
- **Le Talent *Invocation*** donne ses Miracles, un par un. (CRB 021 l.348, CRB 067 l.5)
- **Un seul dieu** : on ne prend pas deux fois *Béni* ni *Invocation*. (CRB 021 l.81, CRB 021 l.350)
- **Avec l'un ou l'autre**, tu ne peux apprendre ni la Focalisation, ni les Talents *Magie mineure*, *Magie des Arcanes*, *Magie du Chaos*, *Sorcier !* et *Résistance à la Magie*, et inversement. (CRB 021 l.81, CRB 021 l.350)

### Preuves

> « A small number of the faithful stand apart from their peers, seemingly able to appeal for their deity's direct intervention in the form of miracles. Those who perform such feats are known by many names in different parts of the Old World, including: living saints, gods' servants, the hallowed, divine wills, anointed ones — but, in the Empire, they are most commonly referred to as 'blessed', which is often used as a title. So, if Sister Anna were to be blessed by Sigmar and started to manifest miracles and blessings, she would become 'Blessed Anna', or, in full, 'Blessed Anna, Sister of Sigmar'. » — `CRB 065 l.5`

> « There are two Talents that specifically mark out those Blessed by the gods: *Bless* and *Invoke*. Characters with the *Bless* Talent may enact Blessings, which are minor manifestations of divine will, while the *Invoke* Talent allows the Blessed to call on their gods for more powerful Miracles. For more on these Talents, see **Chapter 4: Skills and Talents**. » — `CRB 065 l.9`

Deux Talents font un Béni : *Bless* ouvre les Bénédictions, manifestations mineures, et *Invoke* les Miracles, plus puissants. « Blessed » sert aussi de titre.

## BLESSINGS AND MIRACLES — le Pray Test

### Règle

#### Faire une prière › Le Test de Prière

1. **Prie à voix haute** : fais un Test de Prière Intermédiaire (+0 DR). (CRB 065 l.13)
2. **Réussi**, la Bénédiction ou le Miracle prend effet. (CRB 065 l.13)
3. **Raté**, ton dieu n'écoute pas. (CRB 065 l.13)
4. **Sur une Maladresse**, tu subis la Colère des dieux. (CRB 065 l.13)

### Preuves

> « Blessing and Miracles are prayers spoken by one of the Blessed, and then empowered by a god. To enact a Blessing or Miracle, make a **Challenging (+0 SL) Pray** Test. If you score a success, your Blessing or Miracle manifests according to its rules, and a high SL will give you bonus effects. If you score a failure, your words are spoken, but your god, for whatever reason, refuses to listen. If you Fumble the Pray Test, you have offended your god and must roll on the **Wrath of the Gods** table. » — `CRB 065 l.13`

Une Bénédiction ou un Miracle se joue par un Test de Pray Challenging (+0 SL). Réussi, la prière se manifeste, et un SL élevé donne des effets en plus ([Bénédictions](#success-levels--bonus-dune-bénédiction), [Miracles](#success-levels-et-touch-miracles--règles-des-miracles)). Raté, le dieu n'écoute pas. Sur un Fumble, le dieu est offensé : jet sur la table [Wrath of the Gods](#wrath-of-the-gods--table-d100). Le double : [`tests.md`](tests.md#criticals-and-fumbles--le-double).

**Implémente :** [État calculé](../implemente.generated.md#5ereligionblessings-and-miracles-le-pray-test)

## LIMITATIONS — parole, unicité, non-cumul

### Règle

#### Faire une prière › Les limites

- **Il faut pouvoir parler.** (CRB 065 l.17)
- **Une prière à la fois :** attends qu'elle prenne fin avant de refaire la même. (CRB 065 l.17)
- **Pas de cumul :** deux personnes qui font la même prière sur la même cible n'ajoutent rien. (CRB 065 l.21)
- **Prier tout bas ou sans conviction** peut rendre le Test plus difficile, au choix du MJ. (CRB 065 l.19)

### Preuves

> « You must be able to speak to intone the required prayer, rite, chant, or song to enact a Blessing or Miracle. Each of your Blessings or Miracles can only be in effect once, meaning you have to wait for an existing one to come to an end before using the same prayer again. Each of the gods have different styles of prayers, designed to be intoned in different ways. Whether these are the warcries of Ulric, the shanties of Manann, or the threnodies of Morr, each requires the words be spoken (or sung) firmly, and with conviction. » — `CRB 065 l.17`

> « To represent this, the GM may require that any Pray Tests that are intoned quietly or without confidence have a higher Difficulty. » — `CRB 065 l.19`

> « Multiple invocations of the same prayer by different individuals do not offer cumulative bonuses. Thus, intoning two *Blessings of Finesse* will only provide a bonus of +10 to *Dexterity*. » — `CRB 065 l.21`

- **Parole** : il faut pouvoir parler pour prier (`CRB 065 l.17`).
- **Unicité** : une même prière du même Béni ne fait effet qu'une fois à la fois ; il attend sa fin pour la redire (`CRB 065 l.17`).
- **Voix basse ou sans conviction** : Difficulté plus haute **[au MJ]** (« the GM may require », `CRB 065 l.19`).
- **Non-cumul** : la même prière dite par plusieurs Bénis ne donne son bonus qu'une fois (`CRB 065 l.21`).

**Implémente :** [État calculé](../implemente.generated.md#5ereligionlimitations-parole-unicite-non-cumul)

## SIN POINTS — gain et total

### Règle

#### Péché et Colère des dieux › Gagner des Points de Péché

**Chaque commandement brisé** te vaut 1 Point de Péché ou plus, selon la gravité, au choix du MJ. Ils s'ajoutent, sans maximum. (CRB 065 l.27)

### Preuves

> « The Blessed are watched closely by the gods, and risk gaining the disfavour of their deities if they should act contrary to their gods' will. In game, this is represented with Sin Points. » — `CRB 065 l.25`

> « If you violate any of the cult strictures listed under your god, the GM will award one or more Sin Points depending on the severity of your offence. Every time you receive a Sin Point, it is added to your running total. There is no maximum to the number of Sin Points you can earn. The more points you have, the more upset your god is likely to be should you call upon divine aid. » — `CRB 065 l.27`

Violer une *stricture* de son dieu donne un ou plusieurs Sin Points selon la gravité **[au MJ]**. Ils s'ajoutent à un total sans maximum.

**Implémente :** [État calculé](../implemente.generated.md#5ereligionsin-points-gain-et-total)

## SIN AND WRATH — quand la Colère tombe

### Règle

#### Faire une prière › Le Test de Prière

**Regarde aussi le dé des unités.** S'il est inférieur ou égal à tes Points de Péché, tu subis la Colère des dieux, même si le Test est réussi. (CRB 065 l.31)

#### Péché et Colère des dieux › Colère des dieux

**Tu tires sur ce tableau** sur une Maladresse au Test de Prière, ou quand son dé des unités est inférieur ou égal à tes Points de Péché. Le MJ peut aussi s'en servir quand tu insultes un dieu. (CRB 065 l.35)

1. **Lance 1d100**, +10 par Point de Péché. (CRB 065 l.37)
2. **Applique le résultat.** (CRB 065 l.37)
3. **Retire 1 Point de Péché.** (CRB 065 l.37)

### Preuves

> « Appealing to your deity when you have been acting contrary to the god's wishes is risky. Whenever you make a Pray Test, if the units die of the result is equal to or less than your current Sin Point total, then you will suffer the Wrath of the Gods, even if the Pray Test is successful. » — `CRB 065 l.31`

> « Whenever you Fumble a Pray Test, or when the units die of a Pray Test is equal or lower than your current Sin Points, roll on the **Wrath of the Gods** table. The GM may also use it, or pluck results from it, whenever you foolishly insult any of the gods. » — `CRB 065 l.35`

> « When rolling on the **Wrath of the Gods** table, add +10 to the roll for each Sin Point you have accrued. After rolling and applying the result, reduce your Sin points by 1, to a minimum of 0. » — `CRB 065 l.37`

- **Deux déclencheurs** : un Fumble au Pray Test, ou un dé des unités inférieur ou égal au total de Sin Points, même sur une réussite (`CRB 065 l.31`, `l.35`). Sans Sin Point, un 0 au dé des unités est à la lettre « equal to » le total : le livre ne tranche pas **[lacune]**. Lecture jouée, révisable : pas de Colère sans Sin Point (`uniteDeLaColere`, `src/engine/magic.ts`).
- **Jet** : d100, +10 par Sin Point (`CRB 065 l.37`).
- **Après le jet** : le résultat s'applique, puis le total baisse de 1, au minimum 0 (`CRB 065 l.37`).
- Le GM peut aussi s'en servir quand on insulte un dieu **[au MJ]** (`CRB 065 l.35`).

**Implémente :** [État calculé](../implemente.generated.md#5ereligionsin-and-wrath-quand-la-colere-tombe)

## WRATH OF THE GODS — table d100

### Règle

#### Péché et Colère des dieux › Colère des dieux

« Péché » est le nombre de tes Points de Péché. (CRB 065 l.37)

| 1d100 | Colère des dieux |
|---|---|
| 01–05 | **Visions sacrées.** Test de Calme Accessible (+2 DR) ou 1 *Sonné*. |
| 06–10 | **Pense à tes actes.** Pendant 1 semaine, tes Tests de Prière réussis ne dépassent pas +0 DR. |
| 11–15 | **Écoute mes leçons.** −1 DR en Prière pendant 1d10 + Péché Rounds. |
| 16–20 | **Prouve ta dévotion.** *À Terre*, jusqu'à un Test de Prière Accessible (+2 DR) réussi. |
| 21–25 | **Tu abuses de ma patience.** Pas de Test de Prière pendant 1d10 Rounds. |
| 26–30 | **Tu ne comprends pas ma volonté.** −1 DR aux Compétences liées à ton dieu, au choix du MJ, pendant 1d10 + Péché heures. |
| 31–35 | **Ton manque de foi m'attriste.** Pas de Test de Prière pendant 1d10 + Péché Rounds. |
| 36–40 | **Partage ma douleur.** 1 + Péché Blessures, sans compter l'Endurance ni les PA. Test de Résistance Accessible (+2 DR) ou 1 *Sonné*. |
| 41–45 | **Ta cause est indigne.** Tes cibles alliées sont *À Terre*. Pendant 1d10 + Péché jours, toute prière à ton dieu échoue sur elles. |
| 46–50 | **Cesse ton babil.** Pas de Test de Prière pendant 2d10 + Péché Rounds. |
| 51–55 | **Sens ma colère.** 1d10 + Péché Blessures. Test de Résistance Intermédiaire (+0 DR) ou 1 *Sonné*. |
| 56–60 | **Je ne t'aiderai pas.** −1 DR à une Compétence liée à ton dieu, au choix du MJ, pendant 1d10 + Péché jours. |
| 61–65 | **Blessures divines.** 1 + Péché *Hémorragique*. |
| 66–70 | **Frappé de cécité.** *À Terre* et 3 *Aveuglé*. Seul un Test de Prière Intermédiaire (+0 DR) réussi en retire, 1 + DR à la fois. |
| 71–75 | **Que vas-tu sacrifier ?** 1d10 + Péché Blessures, sans compter l'Endurance ni les PA. Test de Résistance Complexe (−1 DR) ou 1 *Sonné*. |
| 76–80 | **Tu as péché contre moi.** Pendant 1d10 + Péché Rounds, ton Action est un Test de Prière. |
| 81–87 | **Purge la chair.** 2d10 + Péché Blessures, sans compter l'Endurance ni les PA. Test de Résistance Difficile (−2 DR) ou 1 *Sonné*, plus 1 par DR négatif. |
| 88 | **Interférence démoniaque.** Un démon inférieur apparaît à 2d10 mètres et attaque le plus proche. |
| 89–95 | **Redoute ma colère.** 1 + Péché *Brisé*. |
| 96–100 | **Fais pénitence.** Tu dois faire une Pénitence. |
| 101–105 | **Châtiment.** 0 Blessure, puis *Inconscient* jusqu'à récupérer 1 Blessure. |
| 106–110 | **Ne prends pas mon nom en vain.** Tu perds *Béni* et *Invocation* pendant 1d10 + Péché jours. |
| 111–115 | **Ne te fie pas à tes vanités.** Toutes tes Possessions disparaissent. Chaque Pénitence te rend un objet magique, si tu en avais. |
| 116–120 | **Tu abuses de ma miséricorde.** Tu perds *Béni* et *Invocation* pendant 2d10 + Péché jours. |
| 121–125 | **Contemple ta méchanceté.** Des visions de tous tes échecs. La prochaine fois que tes Points de Chance reviennent, tu n'en reçois que 1. |
| 126–130 | **Tonnerre et foudre.** 0 Blessure et 1 *En Flammes*. |
| 131–135 | **Souffre comme je souffre.** 1 + Péché *Hémorragique* chaque matin, jusqu'à une Pénitence faite. |
| 136–140 | **Excommunication.** Tu perds *Béni* et *Invocation*. Une première Pénitence rend *Béni*, une seconde *Invocation*. Les fidèles de ton dieu le savent : tes Tests avec eux sont Très Difficiles (−3 DR), sans bonus possible. |
| 141–145 | **Prouve ta valeur.** Un Serviteur divin apparaît à moins de 1d100 mètres et attaque, s'interpose ou te sermonne, selon le dieu. |
| 146–150 | **Je te rejette.** Tu perds pour toujours *Béni*, *Invocation* et toutes tes Augmentations de Prière. Les fidèles de ton dieu le savent : tes Tests avec eux sont Très Difficiles (−3 DR), sans bonus possible. |
| 151+ | **Appelé à rendre des comptes.** Ton dieu te juge et tu ne reviens pas. Un Point de Destin te ramène, au moment choisi par le MJ, et tu subis « Je te rejette ». |

(CRB 065 l.41-73)

### Preuves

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

### Règle

#### Péché et Colère des dieux › Serviteurs divins

**Un Serviteur divin** sert un dieu comme un démon sert le Chaos. Il ressemble à un animal, loup blanc pour Ulric ou aigle doré pour Myrmidia, ou à un fidèle mort, comme un prêtre légendaire. Pour son profil, le MJ modifie un animal, un humain ou un démon. (CRB 065 l.77)

### Preuves

> « Divine Servants are supernatural minions of the gods in the material realm, in the same way that Daemons serve the Dark Gods. They tend to take the form either of a favoured animal — such as a white wolf for Ulric or a golden eagle for Myrmidia — or a departed devotee of the god, such as a legendary priest or templar. To construct Divine Servants appropriate to the god at hand, use the rules in **Chapter 12: Bestiary**, modifying an animal, human, or daemon as you see fit. » — `CRB 065 l.77`

Un Serviteur divin est l'équivalent, pour un dieu, d'un démon pour les Dieux Sombres : un animal favori ou un dévot défunt. Son profil se construit depuis un animal, un humain ou un démon du Bestiary **[au MJ]**. Il paraît à la rangée 141–145 de la Colère (`CRB 065 l.71`) et peut porter une pénitence (`CRB 065 l.81`).

## PENANCE — la pénitence

### Règle

#### Péché et Colère des dieux › Pénitence

**Le MJ choisit une Pénitence à la mesure de la faute**, ou te laisse la choisir. Si tu n'es pas assez repentant, d'autres châtiments suivent. Chaque dieu a les siennes. (CRB 065 l.81)

**Tu l'apprends** par une vision, une inspiration ou, très rarement, ton dieu lui-même. Sinon, par un membre de ton culte ou par un Serviteur divin. (CRB 065 l.81)

### Preuves

> « Some Wrath of the Gods results require penance. The GM can decide upon a suitable penance depending on your misdeed, or they may prefer you to choose your own penance, with further punishment awaiting if you are insufficiently penitent. Examples of typical penances are listed in each cult description. Penances may come in the form of a vision, divine inspiration or, very rarely, by direct communication from your deity. If you are not worthy of such contact, a penance may be conveyed through another member of your cult. Alternatively, a Divine Servant of the cult could manifest — this could be a dead teacher, a figure of legend, or an appropriate animal — and inform you what is required. The GM should consider the sins involved, and how the god in question would likely react to these. » — `CRB 065 l.81`

Certains résultats de la Colère exigent une pénitence (rangées 96–100, 111–115, 131–135 et 136–140 : `CRB 065 l.62`, `l.65`, `l.69-70`). Sa teneur est laissée ouverte **[au MJ]** ; chaque culte en donne des exemples dans sa description.

**Implémente :** [État calculé](../implemente.generated.md#5ereligionpenance-la-penitence)

## ABSOLUTION — retirer des Sin Points

### Règle

#### Péché et Colère des dieux › Effacer des Points de Péché

- **Tirer sur la Colère des dieux** en retire 1. (CRB 065 l.37, CRB 065 l.85)
- **Un acte très pieux**, un pèlerinage difficile ou un don important à ton culte : le MJ peut en retirer 1 ou plus sur un Test de Prière réussi. Ce Test risque lui aussi la Colère des dieux. (CRB 065 l.85)

### Preuves

> « If a character behaves in a particularly pious manner, such as completing an arduous pilgrimage, or making a significant donation to their cult, the GM may wish to remove one or more Sin Points with a successful Pray Test, used to show you are begging for absolution. This, of course, also risks the chance of Wrath of the Gods. Otherwise, the only way to remove Sin Points is by rolling on the **Wrath of the Gods** table. » — `CRB 065 l.85`

Deux voies seulement ôtent des Sin Points : un acte pieux (pèlerinage ardu, don important) suivi d'un Pray Test réussi **[au MJ]**, avec son propre risque de Colère ; ou un jet sur la table, qui en retire 1.

**Implémente :** [État calculé](../implemente.generated.md#5ereligionabsolution-retirer-des-sin-points)

## BLESSINGS — acquisition, format et manifestation

### Règle

#### Bénédictions et Miracles › Ce que les autres voient

- **Une Bénédiction** ne se voit pas : on croit à la chance, sauf avec le Talent *Visions sacrées*. (CRB 066 l.45)
- **Un Miracle** saute aux yeux : hurlements de loups pour Ulric, trombes d'eau salée pour Manann. (CRB 066 l.45)

### Preuves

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

### Règle

#### Faire une prière › Prier trop souvent

**Règle optionnelle.** Répéter une prière dans la même scène, sur la même blessure ou sur la même cible peut agacer ton dieu : **1 à 3 Points de Péché**, au choix du MJ. (CRB 066 l.17)

### Preuves

> « Even gentle Shallya grows irritated when the Blessed abuse their privileges. If the GM wishes, multiple uses of Blessings and Miracles in the same scene, on the same injury, on the same target, or similar can anger the gods, and result in Sin Points, typically ranging from 1 to 3. » — `CRB 066 l.17`

Répéter Bénédictions et Miracles dans une même scène, sur la même blessure ou la même cible, peut donner 1 à 3 Sin Points **[au MJ]**. Arbitrage consigné à #5056 et porté par la règle optionnelle `priere-repetee-peche` : 1 Sin Point dès la deuxième fois sur la même cible dans la rencontre.

**Implémente :** [État calculé](../implemente.generated.md#5ereligionpetty-concerns-prieres-repetees)

## Success Levels — bonus d'une Bénédiction

### Règle

#### Faire une prière › Avec de bons DR

**Une Bénédiction :** par tranche de **+2 DR**, choisis un bonus. Tu peux prendre plusieurs fois le même. (CRB 066 l.21, CRB 066 l.27)

- **Portée :** +6 mètres (CRB 066 l.23)
- **Cible :** +1 (CRB 066 l.24)
- **Durée :** +6 Rounds, sauf si elle est instantanée (CRB 066 l.25, CRB 066 l.27)

### Preuves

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

### Règle

#### Bénédictions et Miracles › Les 19 Bénédictions

**Portée 6 mètres, 1 cible, 6 Rounds**, sauf si le tableau dit autre chose. (CRB 066 l.49)

| Bénédiction | Effet |
|---|---|
| *Bataille* | +10 en Capacité de Combat |
| *Chance* | Relance le prochain Test raté, le second jet compte |
| *Charisme* | +10 en Sociabilité |
| *Conscience* | Test de Calme Accessible (+2 DR) pour briser un commandement de ton dieu, ou elle n'agit pas |
| *Convalescence* | Contact, instantané. Une maladie dure 1 jour de moins, une fois par maladie |
| *Courage* | +10 en Force Mentale |
| *Droiture* | L'arme devient Magique |
| *Finesse* | +10 en Dextérité |
| *Grâce* | +10 en Agilité |
| *Guérison* | Contact, instantané. +1 Blessure |
| *La Chasse* | +10 en Capacité de Tir |
| *Protection* | Pour l'attaquer, il faut réussir un Test de Calme Accessible (+2 DR) |
| *Puissance* | +10 en Force |
| *Sagesse* | +10 en Intelligence |
| *Sauvagerie* | À la prochaine Blessure Critique infligée, deux jets, garde le meilleur |
| *Souffle* | Plus besoin de respirer |
| *Ténacité* | Instantané. Retire 1 État, sauf *Souillé* |
| *Vigueur* | +10 en Endurance |
| *Vivacité* | +10 en Initiative |

(CRB 066 l.47-203)

### Preuves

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

### Règle

#### Faire une prière › Avec de bons DR

**Un Miracle :** par tranche de **+2 DR**, ajoute une fois sa Portée, ses Cibles ou sa Durée de départ. Une Portée de 50 mètres passe à 100. (CRB 067 l.9)

- **« Vous »** en Portée ou en Cible ne s'augmente jamais, et une Durée instantanée non plus. (CRB 067 l.9)

#### Faire une prière › Toucher quelqu'un qui ne veut pas

**Test opposé** : ton Corps à corps (Bagarre) ou ton Escamotage contre son Esquive ou son Corps à corps. S'il faut une localisation, inverse les dés de ton jet. (CRB 067 l.13)

### Preuves

> « Miracles are major manifestations of a god's will, awe-inspiring events everyone will notice; a Character with the *Invoke* Talent can empower one of the Miracles for their cult from the following lists. » — `CRB 067 l.5`

> « For every 2 Success Levels you achieve in a Miracle Pray Test, you may add additional Range, Targets, or Duration equal to the initial value listed in the Miracle. So, a Miracle with a Range of 50 yards could be increased by an extra +50 yards for every +2 SL scored. Miracles with a Range and Target of 'You' may only target the Blessed Priest making the Pray Test, and can never have the Range or Targets increased. Similarly, if the Miracle has a Duration of 'Instant', you cannot extend its Duration. » — `CRB 067 l.9`

> « Certain Miracles require you to touch the target. To touch a creature who does not wish to be touched, make an **Opposed Melee (Brawling)** or **Sleight of Hand/Dodge** or **Melee** Test. If required, reverse the Test to determine Hit Location. » — `CRB 067 l.13`

- **Acquisition** : *Invoke* ouvre l'un des Miracles de la liste du culte (`CRB 067 l.5`).
- **SL** : chaque tranche de 2 SL ajoute à Range, Targets **ou** Duration sa valeur initiale, et non le +6 / +1 / +6 des Bénédictions (`CRB 067 l.9`). Un Miracle « You » ne s'étend ni en portée ni en cibles, un Miracle « Instant » ne s'allonge pas. L'Area of Effect n'est pas dans la liste.
- **Contact** : toucher qui s'y refuse demande un Opposed Test de Melee (Brawling) ou Sleight of Hand contre Dodge ou Melee ; ce Test, inversé, donne au besoin la Hit Location (`CRB 067 l.13`). Même règle pour les Sorts : [`magie.md`](magie.md#touch-spells-in-combat--sorts-de-contact).

**Implémente :** [État calculé](../implemente.generated.md#5ereligionsuccess-levels-et-touch-miracles-regles-des-miracles)

## Index des 60 Miracles, par culte

### Règle

#### Bénédictions et Miracles › Apprendre des Miracles

**Avec *Invocation*, tu choisis un Miracle de ton dieu.** Les suivants coûtent des PX. (CRB 021 l.348)

| Miracles déjà connus | Prix du suivant |
|---|---|
| 5 au plus | 100 PX |
| 6 à 10 | 200 PX |
| 11 à 15 | 300 PX |
| 16 à 20 | 400 PX |
| 21 et plus | 500 PX |

(CRB 021 l.352-358)

**Oublier *Béni* ou *Invocation*** coûte 100 PX. Tu perds les prières de ce Talent et ton dieu t'en veut. (CRB 021 l.81, CRB 021 l.350)

### Preuves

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

## LITTLE PRAYERS — prier sans être Béni

### Règle

#### Faire une prière › Prier sans être Béni

**Règle optionnelle.** Dans un lieu saint, avec une offrande et une raison justes, le MJ lance 1d100 en secret : sur **01**, le dieu t'entend. La Compétence Prière peut augmenter tes chances. (CRB 051 l.21)

**S'il t'entend**, il t'aide à sa façon, vers un but qui compte pour lui : un bonus à un jet, une Compétence ou une prière pour une seule fois. (CRB 051 l.21)

### Preuves

> « Prayers to the gods are rarely answered by those not Blessed (see page 116), but the gods do listen sometimes. Prayers offered in holy sites have a chance of receiving divine attention. If the offering, circumstances, and motivation are appropriate, the GM may secretly roll a d100 to see if your prayers are heeded. On a roll of 01, they are. If you have the *Pray* Skill, the GM may increase that chance. When such prayers are answered, the results may not be exactly what you expect — the gods of the Old World do not simply grant wishes — but it will almost always be something that will help you achieve a goal that is important to the deity. This might be a bonus to a dice roll, or a one-off use of a Skill or Prayer that is otherwise unavailable, or some other advantage. » — `CRB 051 l.21`

Règle optionnelle : dans un lieu saint, le GM peut lancer 1d100 en secret ; sur 01, la prière est entendue, et la Compétence Pray peut augmenter cette chance **[au MJ]**. La réponse sert un but du dieu.

## CULTS — commandements et pénitences des dix cultes

### Règle

#### Les dix cultes de l'Empire › Les dix dieux

| Dieu | Domaine | Offrandes |
|---|---|---|
| Manann | Mers et océans, Wasteland | Poisson, gemmes, or |
| Morr | Mort et rêves, Ostermark | Pièces d'argent, encens, bougies |
| Myrmidia | Stratégie, Tilée, Estalie | Lances, boucliers, vœux, trophées |
| Ranald | Ruse, voleurs, chance, pauvres | Cartes, pièces, dés, nourriture |
| Rhya | Fertilité, vie, été, amour | Premières récoltes, blé, fruits |
| Shallya | Miséricorde, guérison, compassion | Nourriture, remèdes, pièces |
| Sigmar | Empire, Reikland | Marteaux, pièces, nourriture |
| Taal | Nature sauvage, printemps, Talabecland | Terre laissée sauvage, premier gibier, animaux |
| Ulric | Guerre, hiver, loups, Middenland | Armes, trophées, bière, peaux de loup |
| Verena | Savoir, justice, sagesse | Livres, connaissances, actes justes |

(CRB 051 l.29-40)

#### Les dix cultes de l'Empire › Manann

**Bénédictions :** *Bataille*, *Courage*, *Sauvagerie*, *Souffle*, *Ténacité*, *Vigueur*. (CRB 066 l.31)

**Miracles :** *Encalminé*, *Générosité de Manann*, *Marcher sur les eaux*, *Mer déchainée*, *Vents favorables*, *Visage de l'homme noyé*. (CRB 067 l.15)

**Commandements :** (CRB 052 l.33)

- Ne siffle pas et ne jure pas en mer ni en terre sainte. (CRB 052 l.33)
- Ne blesse jamais un albatros. (CRB 052 l.34)
- La première prise revient à Manann. (CRB 052 l.35)
- Donne une pièce d'argent et un poisson à chaque temple et sanctuaire de Manann que tu approches. (CRB 052 l.36)
- Traque les serviteurs de Stromfels partout où ils se cachent. (CRB 052 l.37)

**Pénitences :** des pèlerinages risqués en mer, des épreuves de navigation, ou une expédition contre les ennemis du dieu, surtout les fidèles de Stromfels. (CRB 052 l.29)

#### Les dix cultes de l'Empire › Morr

**Bénédictions :** *Chance*, *Courage*, *Droiture*, *Sagesse*, *Souffle*, *Ténacité*. (CRB 066 l.33)

**Miracles :** *Anéantir les morts-vivants*, *Condamné*, *Main de Morr*, *Masque mortuaire*, *Rites funéraires*, *Seuil du Portail*. (CRB 067 l.63)

**Commandements :** (CRB 053 l.37)

- Respecte et protège les morts. (CRB 053 l.37)
- Traque les nécromants et les morts-vivants partout où ils se rassemblent. (CRB 053 l.38)
- Prête attention à tes rêves. (CRB 053 l.39)
- Ne refuse jamais de conduire un service funéraire. (CRB 053 l.40)
- Ne prends jamais part au relèvement d'un mort, sauf si Morr le permet. (CRB 053 l.41)

**Pénitences :** chasser un nécromant et détruire des morts-vivants, ou retrouver et restaurer un lieu de sépulture ou un site sacré abandonné. Parfois, arrêter un serviteur de Khaine. (CRB 053 l.33)

#### Les dix cultes de l'Empire › Myrmidia

**Bénédictions :** *Bataille*, *Chance*, *Conscience*, *Courage*, *Droiture*, *Protection*. (CRB 066 l.34)

**Miracles :** *Appel à la Fureur*, *Bouclier de Myrmidia*, *Inspirant*, *Lance de Myrmidia*, *Soleil flamboyant*, *Œil de l'aigle*. (CRB 067 l.109)

**Commandements :** (CRB 054 l.39)

- Agis avec honneur et dignité en toute chose. (CRB 054 l.39)
- Respecte les prisonniers de guerre et ne tue jamais un ennemi qui se rend. (CRB 054 l.41)
- N'aie aucune pitié pour les ennemis de l'humanité qui ne se repentent pas. (CRB 054 l.43)
- Obéis à tous les ordres honorables. (CRB 054 l.45)
- Préserve les faibles des horreurs de la guerre. (CRB 054 l.47)

**Pénitences :** souvent militaires : vaincre un champion ennemi en combat singulier, entraîner des paysans et les mener à la défense de leur village, protéger une route de pèlerinage. (CRB 054 l.35)

#### Les dix cultes de l'Empire › Ranald

**Bénédictions :** *Chance*, *Charisme*, *Conscience*, *Finesse*, *Protection*, *Vivacité*. (CRB 066 l.35)

**Miracles :** *Grâce de Ranald*, *Invitation*, *Que la chance persiste*, *Riche, pauvre, mendiant, voleur*, *Vous ne m'avez pas vu, n'est-ce pas?*, *Yeux de chat*. (CRB 067 l.153)

**Commandements :** (CRB 055 l.37)

- Une pièce sur dix appartient à Ranald. (CRB 055 l.37)
- Ne livre jamais quelqu'un aux autorités : il n'y a pas de plus grand péché que dénoncer. (CRB 055 l.38)
- Pas de violence, sauf pour te défendre. (CRB 055 l.39)
- Mieux vaut vivre libre et mourir que vivre opprimé. (CRB 055 l.40)
- Il n'y a pas d'honneur parmi les voleurs, mais il y en a parmi les fidèles de Ranald. (CRB 055 l.41)

**Pénitences :** entrer dans un lieu verrouillé et gardé pour y reprendre un objet ou y laisser une preuve de ton passage, humilier un oppresseur des pauvres, ou faire le « Pèlerinage des Doigts », une suite d'épreuves d'adresse et de loyauté. (CRB 055 l.33)

#### Les dix cultes de l'Empire › Rhya

**Bénédictions :** *Conscience*, *Convalescence*, *Grâce*, *Guérison*, *Protection*, *Souffle*. (CRB 066 l.36)

**Miracles :** *Abri de Rhya*, *Caresse de Rhya*, *Enfants de Rhya*, *Récolte de Rhya*, *Secours de Rhya*, *Union de Rhya*. (CRB 067 l.203)

**Commandements :** (CRB 056 l.41)

- Défends de tout mal les familles, les enfants et les cultures. (CRB 056 l.41)
- N'aie jamais honte de la chair que Rhya t'a donnée. (CRB 056 l.42)
- La vie est sacrée : ne fais de mal que si une autre vie est en danger. (CRB 056 l.43)
- Ne juge jamais qui un autre aime. (CRB 056 l.44)
- Interromps l'œuvre du Prince des Excès partout où elle paraît. (CRB 056 l.45)

**Pénitences :** replanter une terre dévastée, aider un foyer brisé, entretenir un bosquet sacré, protéger une famille sans défense, même contre les huissiers et la loi. (CRB 056 l.37)

#### Les dix cultes de l'Empire › Shallya

**Bénédictions :** *Conscience*, *Convalescence*, *Guérison*, *Protection*, *Souffle*, *Ténacité*. (CRB 066 l.37)

**Miracles :** *Amère catharsis*, *Baume pour un esprit blessé*, *Endurance de l'anachorète*, *Innocence immaculée*, *Larmes de Shallya*, *Martyr*. (CRB 067 l.260)

**Commandements :** (CRB 057 l.35)

- Prête toujours assistance sans juger, selon le seul besoin de la personne. (CRB 057 l.35)
- Ne tue jamais, sauf pour te défendre. (CRB 057 l.36)
- Ne tolère ni la pestilence ni ceux qui la répandent. (CRB 057 l.37)
- L'œuvre de Shallya n'est jamais finie : pas de laisser-aller. (CRB 057 l.38)
- Ne prends jamais les armes : un bâton de marche et du courage suffisent. (CRB 057 l.39)

**Pénitences :** toujours aider les malades, les pauvres ou les opprimés : soigner un village frappé par la peste jusqu'à la fin de la maladie, secourir les blessés de guerre, ou accompagner les pèlerins trop malades pour finir leur route. (CRB 057 l.31)

#### Les dix cultes de l'Empire › Sigmar

**Bénédictions :** *Bataille*, *Courage*, *Droiture*, *Protection*, *Puissance*, *Vigueur*. (CRB 066 l.38)

**Miracles :** *Comète à Deux Queues*, *Feu de l'âme*, *Flambeau de Vertu*, *Marteau ardent de Sigmar*, *N'écoutez point la Sorcière*, *Vaincre les impies*. (CRB 067 l.306)

**Commandements :** (CRB 058 l.39)

- Obéis à tes ordres. (CRB 058 l.39)
- Aide les nains et ne leur fais jamais de mal. (CRB 058 l.40)
- Œuvre pour l'unité de l'Empire. (CRB 058 l.41)
- Sois loyal au trône impérial. (CRB 058 l.42)
- Éradique sans pitié les orcs et les gobelins, les adorateurs du Chaos et les sorcières. (CRB 058 l.43)

**Pénitences :** détruire une cellule d'adorateurs du Chaos, démasquer un fonctionnaire corrompu au service de la Ruine ou d'une puissance étrangère, bâtir ou rebâtir une communauté. (CRB 058 l.35)

#### Les dix cultes de l'Empire › Taal

**Bénédictions :** *Bataille*, *Conscience*, *La Chasse*, *Sauvagerie*, *Souffle*, *Vigueur*. (CRB 066 l.39)

**Miracles :** *Bondissant comme un cerf*, *Dent et griffe*, *Enchevêtrement*, *Instincts animaux*, *Roi de la Nature*, *Seigneur de la Chasse*. (CRB 067 l.360)

**Commandements :** (CRB 059 l.37)

- Offre une prière de remerciement pour chaque animal pris. (CRB 059 l.37)
- Passe chaque année une semaine seul dans la nature sauvage. (CRB 059 l.38)
- Évite les armures de métal et vêts-toi de peaux. (CRB 059 l.39)
- Compte sur tes propres talents, pas sur la poudre ni sur la technologie. (CRB 059 l.40)
- Ne blesse jamais un animal, sauf pour te défendre, te nourrir ou le sacrifier. (CRB 059 l.41)

**Pénitences :** débarrasser la nature d'un monstre malade ou mutant, replanter des arbres sacrés, entretenir un bosquet, porter une pierre au sommet d'une montagne, dégager une chute d'eau. Presque toujours, il faut survivre dans la nature. (CRB 059 l.33)

#### Les dix cultes de l'Empire › Ulric

**Bénédictions :** *Bataille*, *Courage*, *Puissance*, *Sauvagerie*, *Ténacité*, *Vigueur*. (CRB 066 l.40)

**Miracles :** *Frisson du givre*, *Fureur d'Ulric*, *Hurlement du loup*, *Jugement du Roi de la neige*, *Morsure de l'hiver*, *Peau de loup d'hiver*. (CRB 067 l.402)

**Commandements :** (CRB 060 l.37)

- Obéis à tes supérieurs. (CRB 060 l.37)
- Défends ton honneur en toute chose et ne refuse jamais un défi. (CRB 060 l.38)
- Sois honnête et droit : hors d'une embuscade, la ruse et la tromperie sont interdites. (CRB 060 l.39)
- Ne porte que des peaux de loups tués avec des armes faites de tes mains. (CRB 060 l.40)
- Pas d'armes à poudre noire. (CRB 060 l.41)

**Pénitences :** des épreuves de force, de courage ou de combat : tuer un monstre puissant, nettoyer un repaire d'hommes-bêtes ou de hors-la-loi. (CRB 060 l.33)

#### Les dix cultes de l'Empire › Verena

**Bénédictions :** *Chance*, *Conscience*, *Courage*, *Droiture*, *Sagesse*, *Vivacité*. (CRB 066 l.41)

**Miracles :** *Entraves à la vérité*, *Épée de justice*, *Justice aveugle*, *La Vérité éclatera*, *Sagesse de la chouette*, *Verena est mon témoin*. (CRB 067 l.444)

**Commandements :** (CRB 061 l.37)

- Ne refuse jamais d'arbitrer une dispute quand on te le demande. (CRB 061 l.37)
- Dis toujours la vérité, sans crainte ni faveur. (CRB 061 l.38)
- Protège le savoir à tout prix. (CRB 061 l.39)
- Ne combats qu'en dernier recours, quand tout le reste a échoué. (CRB 061 l.40)
- Ne deviens jamais l'outil d'une injustice ou d'une hérésie. (CRB 061 l.41)

**Pénitences :** retrouver ou préserver un savoir, réparer une injustice, régler une dispute, de la querelle de bornage entre fermiers au conflit entre deux royaumes. (CRB 061 l.33)

#### Dieux des autres peuples › Prêtres nains, elfes et halflings

- **Nains :** pas de Prêtre, de Nonne ni de Prêtre guerrier. Ils imitent leurs dieux ancêtres au lieu de les prier : choisis une Carrière qui ressemble à ton dieu, comme Tueur ou Soldat pour Grimnir. (CRB 062 l.11, CRB 062 l.13)
- **Elfes :** un clergé, mais ni Bénédictions ni Miracles. Un prêtre elfe prend la Carrière de Sorcier et un Domaine à l'image de son dieu : les Bêtes pour Kurnous, la Vie pour Isha, la Lumière ou le Feu pour Asuryan. (CRB 062 l.29)
- **Halflings :** pas de clergé ni de temples. Un ancien du village apaise le dieu au nom de tous. (CRB 063 l.9)

### Preuves

Chaque culte a ses *strictures* : en briser une vaut un ou plusieurs [Sin Points](#sin-points--gain-et-total). Ses *penances* sont des exemples pour la [pénitence](#penance--la-pénitence) **[au MJ]**.

### Cult of Manann

> « Penances from Manann often involve hazardous, maritime pilgrimages, tests of sailing skills, or expeditions against the sea god's enemies, especially followers of the heretical Cult of Stromfels, god of predators. » — `CRB 052 l.29`

> No whistling or swearing when at sea or on holy ground. — `CRB 052 l.33`  
> Never harm an albatross. — `CRB 052 l.34`  
> First catch to Manann. — `CRB 052 l.35`  
> A silver and fish to every Manannite temple and shrine approached. — `CRB 052 l.36`  
> Hunt down the servants of Stromfels wherever they may hide. — `CRB 052 l.37`  

### Cult of Morr

> « Morr's penances typically involve hunting necromancers and destroying undead, or finding and restoring burial places and holy sites fallen to disuse and disrepair. He also occasionally requires servants of Khaine be stopped from fulfilling their dark deeds. » — `CRB 053 l.33`

> Respect and protect the dead. — `CRB 053 l.37`  
> Hunt down necromancers and the undead wherever they may gather. — `CRB 053 l.38`  
> Pay heed to your dreams. — `CRB 053 l.39`  
> Never refuse to conduct a funeral service. — `CRB 053 l.40`  
> At no time be a party to raising the dead, unless allowed by Morr. — `CRB 053 l.41`  

### Cult of Myrmidia

> « Penances from Myrmidia are usually military in nature. A cultist may be ordered to defeat an enemy champion in single combat, or to train a group of peasants and lead them in the defence of their village. Protecting pilgrimage routes to sites of importance to Myrmidia are also not uncommon. » — `CRB 054 l.35`

> Act with honour and dignity in all matters. — `CRB 054 l.39`  
> Respect prisoners of war, and never kill an enemy who surrenders. — `CRB 054 l.41`  
> Show no mercy to the unrepentant enemies of Humanity. — `CRB 054 l.43`  
> Obey all honourable orders. — `CRB 054 l.45`  
> Preserve the weak from the horrors of war. — `CRB 054 l.47`  

### Cult of Ranald

> « Ranald's penances usually involve stealing into locked and guarded locations to recover precious items or leave a token. Humiliating oppressors of the poor is also common — perhaps by framing a brutal watch captain for a ludicrous crime, for example, or locking him in his own cells. Ranald often sends favoured and disfavoured cultists alike on a Pilgrimage of Fingers, a set of tasks proving capability and loyalty. » — `CRB 055 l.33`

> One coin in ten belongs to Ranald. — `CRB 055 l.37`  
> Never betray another to the authorities; there is no greater sin than informing. — `CRB 055 l.38`  
> Violence is prohibited except in self-defence. — `CRB 055 l.39`  
> It is better to live free and die than live under oppression. — `CRB 055 l.40`  
> There is no honour among thieves, but there is amongst Ranaldans. — `CRB 055 l.41`  

### Cult of Rhya

> « Rhyan penances may involve replanting devastated areas, helping broken households, and maintaining sacred groves. It is also common to find Rhyans tasked to protect helpless families, which can often put them at odds with local bailiffs and law enforcement. » — `CRB 056 l.37`

> Defend families, children, and crops from all harm. — `CRB 056 l.41`  
> Never feel shame for the flesh Rhya gave you. — `CRB 056 l.42`  
> Life is sacred, do no harm lest another life is in danger. — `CRB 056 l.43`  
> Never judge whom another loves. — `CRB 056 l.44`  
> Interrupt the work of the Prince of Excess wherever it may thirst. — `CRB 056 l.45`  

### Cult of Shallya

> « Penances set by Shallya always involve helping the sick, poor, or downtrodden. A cultist might be sent to a village struck by a plague to tend the sick until the disease has passed. Shallya often tasks her servants to help the wounded at war, or patrol popular pilgrimage routes for those unable to complete their journeys due to ill health. » — `CRB 057 l.31`

> Always render assistance without judgement, based only on a person's need. — `CRB 057 l.35`  
> Never kill, except in self-defence. — `CRB 057 l.36`  
> Suffer not pestilence, nor those who would spread it. — `CRB 057 l.37`  
> Shallya's work is never done, so turn not to self-indulgence. — `CRB 057 l.38`  
> Never take up arms; a walking stick and courage will suffice. — `CRB 057 l.39`  

### Cult of Sigmar

> « Sigmarite cultists may be ordered to destroy a cell of Chaos worshippers, or expose a corrupt official who is secretly in league with the Ruinous Powers or a foreign power. It is also common to be tasked with building, or rebuilding, local communities to better promote unity and strength in the Empire. » — `CRB 058 l.35`

> Obey your orders. — `CRB 058 l.39`  
> Aid dwarf-folk, never do them harm. — `CRB 058 l.40`  
> Promote the unity of the Empire. — `CRB 058 l.41`  
> Bear true allegiance to the imperial throne. — `CRB 058 l.42`  
> Root out orcs and goblins, Chaos worshippers, and foul witches without mercy. — `CRB 058 l.43`  

### Cult of Taal

> « Taal's penances usually involve clearing diseased or mutated monsters from wild areas, replanting sacred trees, and maintaining groves important to the cult. A cultist might also be ordered to climb a high mountain and leave a stone on a cairn at the top, or clear an obstruction at the top of a waterfall. Whatever the specific task that must be undertaken, Taal's penances almost always challenge the cultist to survive in the wild. » — `CRB 059 l.33`

> Offer a prayer of thanks for every animal taken. — `CRB 059 l.37`  
> Spend a week alone communing with the wilderness every year. — `CRB 059 l.38`  
> Eschew metal armour; clad yourself in the hides of Taal. — `CRB 059 l.39`  
> Rely on your own skill, not the advances of gunpowder or cold technology. — `CRB 059 l.40`  
> Never harm an animal except in self-defence or for food or sacrifice. — `CRB 059 l.41`  

### Cult of Ulric

> « Penances set by Ulric are almost always tests of strength, courage, and martial skill. Slaying a powerful monster, or clearing out a nest of beastmen or outlaws, are typical tasks. » — `CRB 060 l.33`

> Obey your betters. — `CRB 060 l.37`  
> Defend your honour in all matters, and never refuse a challenge. — `CRB 060 l.38`  
> Stand honest and true; outside an ambush, trickery and deception are forbidden. — `CRB 060 l.39`  
> Only wear pelts from wolves killed by weapons crafted of your own hands. — `CRB 060 l.40`  
> Blackpowder weapons are not befitting a follower of Ulric. — `CRB 060 l.41`  

### Cult of Verena

> « Penances set by Verena normally involve the recovery or preservation of knowledge, the righting of an injustice, or the resolution of a dispute. Cultists may also be sent to recover a long-forgotten book of lore, or to mediate in a difficult quarrel. This could be anything from a farmers' boundary dispute to unpicking the complicated politics of two realms on the brink of war. » — `CRB 061 l.33`

> Never refuse to arbitrate a dispute when asked. — `CRB 061 l.37`  
> Always tell the truth without fear or favour. — `CRB 061 l.38`  
> Protect knowledge at all costs. — `CRB 061 l.39`  
> Combat must be a last resort when all alternative routes are fruitless. — `CRB 061 l.40`  
> Never become a tool of injustice or heresy. — `CRB 061 l.41`  

### Nains, elfes et halflings

> « Those dedicating themselves to the cults of the ancestor gods do not use the Nun, Priest, or Warrior Priest Careers, as dwarfs have a very different relationship with their gods, seeking to emulate them rather than worship or appease them. » — `CRB 062 l.11`

> « Because of this, if you wish to play a dwarf dedicated to one of the ancestor gods, simply choose an appropriate Career to best act like that god. So, if you wanted to emulate Grimnir, effectively becoming a priest of Grimnir, perhaps play a Slayer and join the Cult of the Slayer, or maybe become a Soldier. » — `CRB 062 l.13`

> « Both high elves and wood elves have priesthoods for the gods, but they do not have Blessings and Miracles. Elves do not believe the gods manifest in this fashion, and instead see magic as a gift from the gods. Because of this, if you wish to be an elven priest, use the Wizard Career, and choose from an appropriate Lore to represent the magic your god has gifted you. So, a priest of Kurnous would specialise in the Lore of Beasts, a worshipper of Isha in the Lore of Life, and devotees of Asuryan in the Lore of Light or Fire. » — `CRB 062 l.29`

> « Halflings do not really have priests, and they certainly do not build temples (though humans seem happy to do it for them, especially Sigmarites). There are better things to do than warble on about someone else's business. Of course, they respect the gods, and have shrines on-hand should they need to have a quick natter, but none make a career exclusively talking to just one god — why make yourself so exclusive? Should a particular god need to be appeased, it is usually left up to a local elder to do what is required on behalf of the community, often after a great deal of talking with relevant experts and peers. » — `CRB 063 l.9`

Ni nains, ni elfes, ni halflings ne prient par *Bless* et *Invoke* : les nains imitent leurs ancêtres sous une autre Carrière, les elfes prennent la Carrière Wizard et un Lore, les halflings n'ont pas de clergé.
