# Atlas RAW — Intrigue (High Elf Player's Guide)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Le système vient de *High Elf Player's Guide* (HEPG), complété par *Sea Wardens of Cothique* (SWC), livres VO : leurs
> citations restent en anglais. Difficultés VO et VF se rapprochent par leur modificateur (LDB 12 l.141-150).
> Table : [Difficulté](tests.md#difficulté--table-complète).
>
> ⚠️ Agent-généré. Chaque champ **Implémente** référence
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Amorcer une intrigue (Instigating Intrigue)](#amorcer-une-intrigue-instigating-intrigue)
- [Idée à défendre et adhésion de la cible (Agenda)](#idée-à-défendre-et-adhésion-de-la-cible-agenda)
- [Complexité (The Complexity of Intrigue)](#complexité-the-complexity-of-intrigue)
- [Tactiques de persuasion (The Tactics of Persuasion)](#tactiques-de-persuasion-the-tactics-of-persuasion)
- [Leviers (Exercising Leverage)](#leviers-exercising-leverage)
- [Découvrir un levier (Discovering Leverage)](#découvrir-un-levier-discovering-leverage)
- [Cadres sociaux (Social Arenas)](#cadres-sociaux-social-arenas)
- [Test de persuasion et Activité Intrigue (The Persuasion Test)](#test-de-persuasion-et-activité-intrigue-the-persuasion-test)
- [Développement de l’intrigue (Intrigue Development Table)](#développement-de-lintrigue-intrigue-development-table)
- [Sonder la cible (Target Suspects Table)](#sonder-la-cible-target-suspects-table)
- [Conclusion et démasquage (Is the Intrigue Concluded?)](#conclusion-et-démasquage-is-the-intrigue-concluded)
- [Complications (Complication Table)](#complications-complication-table)
- [Suivre la réputation (Tracking Reputation)](#suivre-la-réputation-tracking-reputation)
- [Intrigue et commerce (Intrigue and Trade)](#intrigue-et-commerce-intrigue-and-trade)
- [Activités d’intrigue (Cast Aspersions, Repair Reputation)](#activités-dintrigue-cast-aspersions-repair-reputation)
- [PNJ d’une intrigue (Intriguing NPCs)](#pnj-dune-intrigue-intriguing-npcs)

---

## Amorcer une intrigue (Instigating Intrigue)

**Source :** HEPG 51 l.3-45

Quatre éléments (HEPG 51 l.17-25) :

> « **An Intriguer:** The party seeking to advance the Intrigue. They can be a single person or a group of people conspiring to advance the Intrigue. » — HEPG 51 l.19

> « **A Target:** An NPC the Intriguer hopes to influence. A Target is usually a single prominent person, such as the Prince of Tiranoc or the admiral of Cothique's navy. » — HEPG 51 l.21

> « **Agenda:** The position or course of action the Intriguer wishes the Target to support. » — HEPG 51 l.23

> « **Tactic:** The method used to influence the Target. This Tactic will result in a Skill Test, usually Bribery, Charm, Entertain (Acting or Storytelling), Gossip, Intimidate, or Leadership. » — HEPG 51 l.25

Trois facteurs optionnels (HEPG 51 l.31-35) : cadres sociaux, priorités de la cible, leviers.

Déroulé en cinq étapes (HEPG 51 l.41-45) :

> « **Step 2 — The Complexity of Intrigue:** GM assigns as a Minor, Moderate, or Major Intrigue. » — HEPG 51 l.42

> « **Step 3 — The Tactics of Persuasion:** Intriguer decides on a Tactic, GM decides if optional factors apply. » — HEPG 51 l.43

> « **Step 4 — The Persuasion Test:** Determines if Intrigue succeeds, fails, or requires further effort. » — HEPG 51 l.44

> « **Step 5 — Developing Intrigue:** If the Intrigue continues, the GM should check for any complications before the process returns to Step 3. » — HEPG 51 l.45

Portée : hors d’Ulthuan et sans Elfe aussi (HEPG 51 l.9) ; une aventure qui a sa propre mécanique d’intrigue garde la sienne (HEPG 51 l.11) ; le MJ garde le dernier mot (HEPG 51 l.13).

**Implémente :** [État calculé](../implemente.generated.md#4eintrigueamorcer-une-intrigue-instigating-intrigue)

---

## Idée à défendre et adhésion de la cible (Agenda)

**Source :** HEPG 51 l.47-63

L’intrigant choisit la cible et l’idée à lui faire adopter (HEPG 51 l.49). L’adhésion obtenue varie :

> « **Fleeting Interest:** The Target agrees with the Agenda but does not adopt it with great enthusiasm. The Agenda becomes a Short-term Ambition for the Target. The Target will work to fulfil the Agenda, but if it is not achieved within a matter of months, they will likely adopt a new Short-term Ambition or, if an Elf, experience a Dream that takes its place. » — HEPG 51 l.59

> « **Solid Commitment:** The Target adopts the Agenda as a Long-term Ambition. The Target will work to fulfil the Agenda for a year or so, but after that time, they may adopt a new Long-term Ambition or, if an Elf, develop an Obsession instead. » — HEPG 51 l.61

> « **Lasting Priority:** The Target adopts the Agenda wholeheartedly. It becomes a Motivation or an Obsession. This could persist indefinitely as long as circumstances allow. » — HEPG 51 l.63

La sympathie sans adoption n’est nommée que par la [table de développement](#développement-de-lintrigue-intrigue-development-table) (HEPG 51 l.204).

**Implémente :** [État calculé](../implemente.generated.md#4eintrigueidee-a-defendre-et-adhesion-de-la-cible-agenda)

---

## Complexité (The Complexity of Intrigue)

**Source :** HEPG 51 l.65-79

> « **Minor Challenge:** A Minor Challenge is one that is easy to resolve. Either it involves a small shift in thinking on behalf of the Target, clear and achievable goals, or an obvious chain of command. » — HEPG 51 l.69

> « **Moderate Challenge:** A Moderate Challenge involves a degree of complexity and ambiguity. Maybe the Agenda has several moving parts or rules of protocol that oblige the Intriguer to tread carefully around the Target. » — HEPG 51 l.73

> « **Major Challenge:** These are ambitious, subtle, and complicated plots that are only likely to succeed if time and care are invested in them. » — HEPG 51 l.77

Exemples de chacune : HEPG 51 l.71, l.75, l.79.

**Implémente :** [État calculé](../implemente.generated.md#4eintriguecomplexite-the-complexity-of-intrigue)

---

## Tactiques de persuasion (The Tactics of Persuasion)

**Source :** HEPG 51 l.81-99

Six voies, chacune sa Compétence : Bribery (HEPG 51 l.85), Charm (HEPG 51 l.87), Entertain Acting ou Storytelling (HEPG 51 l.89), Gossip (HEPG 51 l.91), Intimidate (HEPG 51 l.93), Leadership (HEPG 51 l.95).

L’Intimidation se teste sur la Sociabilité :

> « When using Intimidate to further an Intrigue, base it on Fellowship rather than Strength. » — HEPG 51 l.93

**Pertinence** (HEPG 51 l.99), pénalité laissée au MJ :

> « The GM should feel free to impose penalties on any Persuasion Test unless the Intriguer has researched their target, made appropriate preparations, or defaulted to employing Charm. » — HEPG 51 l.99

**Implémente :** [État calculé](../implemente.generated.md#4eintriguetactiques-de-persuasion-the-tactics-of-persuasion)

---

## Leviers (Exercising Leverage)

**Source :** HEPG 51 l.101-135

Un levier connu et servi par la tactique qui lui répond donne des DR :

> « But if they know about and can choose a tactic to suit, then the GM may provide additional SL to the Persuasion Test. » — HEPG 51 l.103

> « The GM should consider the personality and circumstances of a Target before deciding what forms of Leverage may be suitable for them. If they don't have clear ideas of their own they can roll or choose results from the following table. » — HEPG 51 l.105

| 1d100 | Skill Test | Leverage Factors | Bonus |
|---|---|---|---|
| 01 to 03 | Bribery | Target owes debts | +1 SL |
| 04 to 10 | Charm | Target seeking to prove themself open and friendly | +1 SL |
| 11 to 12 | Entertain (Acting or Storytelling) | Target enjoys spotting allegories in works of fiction | +1 SL |
| 13 to 17 | Gossip | Target likes to speak rather than listen | +1 SL |
| 18 to 20 | Intimidate | Target unsure of how to handle conflict | +1 SL |
| 21 to 24 | Leadership | Target eager to support the efforts of leaders | +1 SL |
| 25 to 27 | Bribery | Target is facing reduced circumstances | +1 SL |
| 28 to 34 | Charm | Target is open to flattery | +1 SL |
| 35 to 36 | Entertain (Acting or Storytelling) | Target looking for distraction | +1 SL |
| 37 to 41 | Gossip | Target seeks to keep abreast of the latest fashions | +1 SL |
| 41 to 43 | Intimidate | Target is physically cowardly | +1 SL |
| 44 to 47 | Leadership | Target looking for inspiration | +1 SL |
| 48 to 50 | Bribery | Target seeking to back a venture | +2 SL |
| 51 to 57 | Charm | Target looking for a friend | +2 SL |
| 58 to 59 | Entertain (Acting or Storytelling) | Target is open to novel experiences | +2 SL |
| 60 to 64 | Gossip | Target seeks the approval of others or to find out if others disapprove of them | +2 SL |
| 65 to 67 | Intimidate | Target hiding shameful secrets | +2 SL |
| 68 to 71 | Leadership | Target looking for someone to emulate | +2 SL |
| 72 to 74 | Bribery | Target is greedy for wealth | +3 SL |
| 75 to 81 | Charm | Target wishes to be reassured that they are desirable | +3 SL |
| 82 to 83 | Entertain (Acting or Storytelling) | Target seeking to prove themself cultured and open-minded | +3 SL |
| 84 to 88 | Gossip | Target enjoys gossip for its own sake | +3 SL |
| 89 to 91 | Intimidate | Target in fear for friends or family | +3 SL |
| 92 to 96 | Leadership | Target lost in life with no calling of their own | +3 SL |
| 97 to 00 | Charm | Target is as vain as Atharti | +4 SL |

**Contradiction de la table** : 41 est imprimé deux fois, à la fin de la rangée 37-41 (HEPG 51 l.120) et au début de la rangée 41-43 (HEPG 51 l.121) ; la source ne départage pas.

**Implémente :** [État calculé](../implemente.generated.md#4eintrigueleviers-exercising-leverage)

---

## Découvrir un levier (Discovering Leverage)

**Source :** HEPG 51 l.137-160

> « If a Character spends some time observing a Target before making a Persuasion Test, they can make a **Hard (–20) Combined Intuition/Perception** Test or a **Difficult (-10) Gossip** Test to figure out what Leverage might work against the Target. » — HEPG 51 l.137

**Résistances** (HEPG 51 l.143) :

> « The GM may choose or randomly generate certain types of Leverage that the Target is irritated by or bored by rather than vulnerable to. In this case the associated tactic grants negative SL to Persuasion Tests rather than positive SL. » — HEPG 51 l.143

**Retournement** (HEPG 51 l.149) :

> « There may also be a small chance that a Target is in the wrong sort of mood at the time of the Persuasion Test and that Leverage that might normally arouse their interest instead arouses their ire. In this case a +1 SL would become a -1 SL even if the Target would normally respond well to the Leverage. » — HEPG 51 l.149

| SL | Perception/Intuition Results | Gossip Results |
|---|---|---|
| +6 or more | Intriguer gets a good idea of what Leverage Factors apply and the degree to which they apply. No unexpected reaction. | Intriguer gets a good idea of what Leverage Factors apply and the degree to which they apply. No unexpected reaction. |
| +4 to +5 | Intriguer gets a good idea of what Leverage Factors apply and the degree to which they apply. 5% chance of unexpected reaction. | Intriguer gets a good idea of what Leverage Factors apply and the degree to which they apply. 5% chance of unexpected reaction. |
| +2 to +3 | Intriguer gets a good idea of what Leverage Factors apply. 10% chance of unexpected reaction. | Intriguer gets a good idea of what Leverage Factors apply. 10% chance of unexpected reaction. |
| +0 to +1 | Intriguer gets a hint of what Leverage Factors apply. 15% chance of unexpected reaction. | Intriguer gets a hint of what Leverage Factors apply. 15% chance of unexpected reaction. |
| -0 to -3 | No effect. | No effect. |
| -4 or less | Target guesses that Intriguer is trying to manipulate them — the Intrigue ends in failure. | Target hears that Intriguer is trying to manipulate them — the Intrigue ends in failure. |

La table porte une ligne +0 et une ligne −0. À −4 ou moins, l’intrigue échoue (HEPG 51 l.160).

**Implémente :** [État calculé](../implemente.generated.md#4eintriguedecouvrir-un-levier-discovering-leverage)

---

## Cadres sociaux (Social Arenas)

**Source :** HEPG 51 l.162-168

> « A Social Arena is a place or situation in which it might be easier or harder to pursue Intrigue or within which a particular Tactic may be more or less effective. » — HEPG 51 l.164

Exemples chiffrés, de −2 à +1 DR :

> « Suggesting to Humans of the Empire that they do more to defy Chaos in the days before Geheimnisnacht: +1 SL. Suggesting to the Humans of the Empire that they rethink their ties with the Dwarfs on a Holy Day of Sigmar: -1 SL. Doing so within the Grand Cathedral of Sigmar: -2 SL. » — HEPG 51 l.168

**Implémente :** [État calculé](../implemente.generated.md#4eintriguecadres-sociaux-social-arenas)

---

## Test de persuasion et Activité Intrigue (The Persuasion Test)

**Source :** HEPG 51 l.170-195

> « Normally, only one Persuasion Test can be made during a 48-hour period, as Targets do not make their mind up regarding an Intrigue without thinking it over and coming to their own decisions. During important social events or tumultuous times, the GM may decide that Persuasion Tests can be made more regularly. » — HEPG 51 l.187

Le Test prend les DR des leviers, des cadres et des autres facteurs (HEPG 51 l.193). La cible n’adopte que ce qui s’accorde à sa personnalité :

> « Targets may be manipulated, but they are not necessarily stupid or whimsical. A Target only adopts an Agenda if it is congruent with their personality. » — HEPG 51 l.195

**Activité** (HEPG 51 l.172) : l’intrigue se joue à l’intermède comme en jeu ; les Tests d’Intuition et les cadres y dépendent du MJ.

> « An Intrigue can be developed during a period of downtime using an *Intrigue* Endeavour. This is worked out exactly as it would be in the course of normal game time. » — HEPG 51 l.172

> « Persuasion Tests and Complications occur as normal. » — HEPG 51 l.172

Au jeu, l’Activité se choisit par acte, une Activité chacun : observer la cible, se renseigner sur elle, la persuader. L’observation y est toujours permise, un cadre compte quand sa condition est vraie, et la réponse tombe aussitôt : il n’y a donc rien à sonder.

**Implémente :** [État calculé](../implemente.generated.md#4eintriguetest-de-persuasion-et-activite-intrigue-the-persuasion-test)

---

## Développement de l’intrigue (Intrigue Development Table)

**Source :** HEPG 51 l.197-208

| SL | Minor Challenge | Moderate Challenge | Major Challenge |
|---|---|---|---|
| +6 or more | The Target adopts the Agenda as a Lasting Priority. | The Target adopts the Agenda as a Fleeting Interest. From now on the Intrigue is treated as a Minor Challenge. | Target is sympathetic to the Agenda, and voices support for it when others mention it, but does not adopt it. From now on, the Intrigue is treated as a Moderate Challenge. |
| +4 to +5 | The Target adopts the Agenda as a Solid Commitment. | The Target is sympathetic to the Agenda, and voices support for it, when others mention it but does not adopt it. From now on, the Intrigue is treated as a Minor Challenge. | From now on the Intrigue is treated as a Moderate Challenge. |
| +2 to +3 | The Target adopts the Agenda as a Fleeting Interest. | From now on, the Intrigue is treated as a Minor Challenge. | From now on, the Intrigue is treated as a Moderate Challenge. |
| +0 to +1 | The Target is sympathetic to the Agenda, and voices support for it when others mention it but does not adopt it. | From now on, the Intrigue is treated as a Minor Challenge. | The Target considers the issue without coming to a conclusion. Future Persuasion Tests benefit from +1 SL. |
| -0 to -1 | The Target is unaffected. | The Target is unaffected. | The Target is unaffected. |
| -2 to -3 | From now on, the Intrigue becomes a Moderate Challenge. | From now on, the Intrigue becomes a Major Challenge. | The Target realises that the Intriguer is trying to manipulate them, and to what end. |
| -4 to -5 | From now on, the Intrigue becomes a Major Challenge. | The Target realises that the Intriguer is trying to manipulate them, and to what end. | The Target realises that the Intriguer is trying to manipulate them, and to what end. |
| -6 or less | The Target realises that the Intriguer is trying to manipulate them, and to what end. | The Target realises that the Intriguer is trying to manipulate them, and to what end. | The Target realises that the Intriguer is trying to manipulate them, and to what end. |

Ses lignes sont signées : +0 à +1 et −0 à −1 se distinguent. Le +1 DR de l’intrigue majeure (HEPG 51 l.204) n’a ni terme ni plafond écrit.

**Implémente :** [État calculé](../implemente.generated.md#4eintriguedeveloppement-de-l-intrigue-intrigue-development-table)

---

## Sonder la cible (Target Suspects Table)

**Source :** HEPG 51 l.210-219

> « Of course, given that the Intriguer is trying to make their part in the process plausibly deniable, they will not be able to tell right away if Target has adopted their Agenda or to what degree. If the Intriguer wishes to know in the moment whether their efforts are successful they may observe the target's reactions, but this does run the risk of arousing the Target's suspicions. This is worked out through an **Opposed Intuition** Test. » — HEPG 51 l.210

| SL | Result |
|---|---|
| +4 or more | Intriguer can intuit how the Target feels about the Agenda, how wholeheartedly they have adopted it, and whether the Intrigue can be concluded. |
| +0 to +3 | Intriguer can intuit whether or not the Target is feeling well-disposed towards the Agenda. |
| -0 to -3 | Intriguer intuits nothing. |
| -4 or less | Intriguer intuits nothing and the Target can intuit that they are up to something. |

**Implémente :** [État calculé](../implemente.generated.md#4eintriguesonder-la-cible-target-suspects-table)

---

## Conclusion et démasquage (Is the Intrigue Concluded?)

**Source :** HEPG 52 l.3-15

> « If the Target comes to adopt the Agenda, then their behaviour over the coming weeks will change as they pursue the Agenda with whatever urgency and resources they are willing to devote to it. » — HEPG 52 l.7

> « In diplomatic circles, few take attempts to manipulate them personally unless embarrassing or harmful forms of Leverage were involved. In such cases, the Target will likely view the Intriguer as an enemy and seek to see them punished. Otherwise, the worst that is likely to happen to an Intriguer is that they gain a bad reputation for being a clumsy player of foolish games. » — HEPG 52 l.11

> « If the Intriguer is a Courtier, or acting as an envoy or ambassador, they will likely find that their reputation suffers, and they may struggle to find continued employment. A Courtier known to have engaged in Intrigues at court or with members of the nobility as a Target may no longer make *Income* Endeavours until they have regained the respect of their peers. » — HEPG 52 l.13

> « It may suit the Target to pretend not to know they are being manipulated, hoping to learn more about the Intriguer's own motives before taking action. They may even overlook the actions of the Intriguer if they have reason to sympathise with the Agenda. In such cases the Intrigue carries on as if it were developing rather than concluded » — HEPG 52 l.15

Aucune carrière ne se nomme *Courtier* : c’est la Classe *Courtiers*, dont *Envoy* (HEPG 25 l.44-52), les Courtisans de la VF. Au jeu, la réputation entachée ferme les *Revenus* à tout héros de cette Classe, sans regarder si la cible était noble ou de la cour.

La durée de la mauvaise réputation n’est pas chiffrée : elle court jusqu’au regain du respect des pairs (HEPG 52 l.13). Voir [Activités d’intrigue](#activités-dintrigue-cast-aspersions-repair-reputation).

**Implémente :** [État calculé](../implemente.generated.md#4eintrigueconclusion-et-demasquage-is-the-intrigue-concluded)

---

## Complications (Complication Table)

**Source :** HEPG 52 l.17-41

> « If the Intriguer wishes to continue the Intrigue, unforeseen complications may arise. These are determined by the GM after the Persuasion Test is resolved, and the GM can decide if the Intriguer is aware of complications. If they are ignorant of important changes in circumstance and merely adopt the same tactic again, the Difficulty of the Persuasion Test should increase. » — HEPG 52 l.19

| 1d10 | Result |
|---|---|
| 01–19 | **No Complication.** The Intrigue may continue with no extra consideration. |
| 20–24 | **Unexpected Benefactor**. An NPC realises that the Target needs money, and they are willing to provide wealth in return for favours. They will regard the Intriguer as a rival if the Intriguer tries to bribe the Target. |
| 25–30 | **Blackmail.** If the Intriguer has engaged in any activity that might compromise their own reputation in the course of their Intrigue, and if a bystander has been in a position to spot this, the Intriguer receives word that they will be exposed unless they pay money. |
| 31–34 | **Compromised Intriguer.** Gossip among people adjacent to the Target means that the Intriguer risks ruining everything if they continue their schemes. Either a new Character takes up the role of Intriguer, or future Persuasion Tests suffer from -3 SL. |
| 35–39 | **Developing Insecurity.** The Target develops a new form of Leverage that might be exploited in future if the Intriguer learns about it. Choose a pertinent result or roll randomly on the **Common Forms of Leverage Table**. |
| 40–45 | **Improvement in Fortune**. The Target is able to mitigate financial difficulties that may have led to the Intriguer exercising Leverage over them. In future, trying to use *Bribery*-based Leverage provides no bonus. |
| 46–50 | **Source of Funds.** If the Intriguer used the *Bribery* Skill for their Persuasion Test, they come to be regarded by the Target as someone who trades money for favours. It may be that the Intriguer is bothered by the Target or those close to them, who believe they are willing to pay for information in a general sense. |
| 51–54 | **Jealous Rival.** Whilst the Intriguer plots, one of the Target's friends or advisors feels that the Intriguer is replacing them in the Target's affections. They have become an enemy of this Intriguer and seek their downfall. |
| 55–59 | **Tired of the Scene.** The Target eschews the social needs that may have led to the Intriguer exercising Leverage. In future, trying to use *Charm*-based Leverage provides no bonus. |
| 60–65 | **My New Best Friend.** Any schmoozing performed by the Intriguer has worked a little too well. Now the Target considers them great company and misses them when they are not around. The Intriguers may find that the Target regularly seeks their companionship and asks after them if they are absent from future events. |
| 66–70 | **Need to Focus.** The Target no longer indulges the distractions that may have led to the Intriguer exercising Leverage over them. In future, trying to use *Entertain*-based Leverage provides no bonus. |
| 71–76 | **Master of Revels.** If the Intriguer used the *Entertain* Skill for their Persuasion Test they, gain a reputation as someone who recounts funny stories, or stages entertainments. They may find that they are approached by NPCs under the assumption that they are a source of entertainment. |
| 77–80 | **Ignore the Wagging Tongues.** The Target no longer seeks the sensations that may have led to the Intriguer exercising Leverage over them. In future, trying to use *Gossip*-based Leverage provides no bonus. |
| 81–86 | **No Need for a Hero.** The Target grows out of the dependence that may have led to the Intriguer exercising Leverage over them. In future, trying to use *Leadership*-based Leverage provides no bonus. |
| 87–92 | **Growing a Spine.** The Target girds themselves against the fears that may have led to the Intriguer exercising Leverage over them. In future, trying to use *Intimidate*-based Leverage provides no bonus . |
| 93–97 | **Counter-intrigue.** Another Intriguer is on the scene, and is trying to bring the Target to their own point of view. Choose a suitable NPC with ambitions of their own who then goes on to make their own Persuasion Test against the Intriguer. |
| 98–00 | **Determined Counter-intrigue.** Another Intriguer is on the scene, and is trying to bring the Target to their own point of view. Choose a suitable NPC with ambitions of their own who then goes on to make their own Persuasion Test against the Intriguer. This Intriguer will make a further 1d10 Persausion Tests unless exposed or found out. They do this at a rate of one Test per week. |

**Contradiction de la table** : l’en-tête imprime *1d10* (HEPG 52 l.23), les rangées vont de 01 à 00 (HEPG 52 l.25-41).

Le prix du chantage (HEPG 52 l.27) et l’effet chiffré des autres rangées, hors *-3 SL* (HEPG 52 l.28), ne sont pas écrits.

**Implémente :** [État calculé](../implemente.generated.md#4eintriguecomplications-complication-table)

---

## Suivre la réputation (Tracking Reputation)

**Source :** SWC 07 l.129-153

### Règle

#### Une intrigue › Suivre sa réputation <!-- option: Suivre sa réputation -->

**À la fin d'une intrigue, d'une Ambition ou d'une aventure**, note en une phrase ce que les PNJ importants retiennent du groupe, ou de l'un de vous. (SWC 07 l.139)

- **Souligne** ce qui s'est fait en public, devant des gens importants, ou a eu de grandes suites. Le reste peut ne pas être noté. (SWC 07 l.141)
- **Au Test de persuasion**, le MJ s'en sert comme d'un levier, en bien ou en mal. Le plus récent et ce qui touche la cible comptent le plus. (SWC 07 l.143)
- **À la création**, vous pouvez choisir une réputation de départ qui plaît autant qu'elle déplaît, ou deux, une bonne et une mauvaise. (SWC 07 l.149)

### Preuves

Option de campagne : un registre des impressions laissées, que le MJ lit comme un levier.

> « Whenever the players finish an intrigue, fulfil an Ambition, or complete an adventure, make a note somewhere of what impressions the most influential NPCs will come away with. This can be a perspective on the party or, if some Characters truly distinguished themselves, individual judgements. These notes do not need to be extremely detailed — short sentences indicating that the party 'honours its commitments', 'avoids direct confrontation', or 'causes a big scene' are best practice. » — SWC 07 l.139

> « When the party attempts a Persuasion Test against an NPC, you can use this growing resume as reference for what impact the party's reputation has as a leverage factor. Turning this list into a Difficulty modifier is a judgement call, like all leverage factors, but you should give more weight to reputational effects that are emphasised; prioritise recent events ahead of historic events, and most importantly, highlight the instances most relevant to the NPC's interests. » — SWC 07 l.143

**Réputation de départ** (SWC 07 l.149) : une réputation neutre à la création, ou deux, l’une bonne, l’autre mauvaise. L’encadré *On Blackpowder* (SWC 07 l.151-153) est d’ambiance.

**Implémente :** [État calculé](../implemente.generated.md#4eintriguesuivre-la-reputation-tracking-reputation)

---

## Intrigue et commerce (Intrigue and Trade)

**Source :** SWC 07 l.155-163

### Règle

#### Une intrigue › Négocier une grosse affaire <!-- option: Négocier une grosse affaire -->

- **Pour un achat**, le marchandage reste un seul Test opposé, contre le Marchandage du marchand : 2d10 + 45. Le MJ peut y ajouter un levier, surtout ta réputation. (SWC 07 l.159)
- **Pour une cargaison ou un contrat**, joue la négociation comme une intrigue. Un marchand rival peut s'en mêler. (SWC 07 l.161)

### Preuves

> « Haggling for trappings is a single Dramatic Test, not an Extended Test, but is Opposed by the *Haggle* Skill of the corresponding merchant (2d10 + 45, by default). » — SWC 07 l.159

> « For arranging larger deals like this, the intrigue rules can be used to expand a single die roll into a set piece negotiation encounter. Besides leverage factors, GMs may introduce rival traders who compete to secure the most valuable trading contracts, or other individuals in the same social arena with alternate offers for the party. » — SWC 07 l.161

**Implémente :** [État calculé](../implemente.generated.md#4eintrigueintrigue-et-commerce-intrigue-and-trade)

---

## Activités d’intrigue (Cast Aspersions, Repair Reputation)

**Source :** SWC 07 l.165-189

### Règle

#### Une intrigue › Salir une réputation <!-- option: Activités d'intrigue -->

**Une Activité entre deux aventures** : Test de Ragot Accessible (+20) pour lancer une rumeur sur ta cible. Test opposé de Ragot si ses gens soignent son image. (SWC 07 l.173)

- **Réussi** : sa nouvelle réputation te sert de levier. La rumeur doit être crédible. Plus elle est folle, plus le Test est dur. (SWC 07 l.175)
- **Raté** : elle apprend que tu parles d'elle. Sur un Échec stupéfiant, tout le monde le sait. (SWC 07 l.177)
- **Une seule fois** par cible entre deux aventures. (SWC 07 l.177)

#### Une intrigue › Refaire sa réputation <!-- option: Activités d'intrigue -->

**Une Activité entre deux aventures** : Test de Charme Accessible (+20). (SWC 07 l.183)

- **Réussi** : tu choisis l'impression que tu laisses, si elle colle à tes actes. Elle te sert de levier. Un ennemi mortel ne change pas d'avis. (SWC 07 l.183)
- **Une autre Compétence** : Intimidation pour faire peur, Commandement pour l'autorité, Subornation pour des dons bien placés, ou celle de tes *Revenus* pour ton métier. (SWC 07 l.185)
- **Pour quelqu'un d'autre** : Test de Ragot Intermédiaire (+0), plus dur s'il n'y met pas du sien. (SWC 07 l.187)
- **Raté** : réessaie avec une autre Activité. Une seule réussite entre deux aventures. (SWC 07 l.189)

### Preuves

**Cast Aspersions** (SWC 07 l.169-177) :

> « Choose a target whose reputation you wish to tarnish. Make an **Average (+20) Gossip** Test to insert a rumour about the target's shortcomings into common discourse. If the target has their own agents burnishing their reputation, make an **Opposed Gossip** Test instead. » — SWC 07 l.173

> « If you succeed, you can use the target's new reputation as leverage in upcoming intrigues. The rumour should be plausible, but you can increase the Difficulty of the Test to encourage more outlandish falsehoods. » — SWC 07 l.175

> « If you fail, the target becomes aware you are spreading rumours about them. Astounding Failures indicate your schemes have become common knowledge, which could mar your own reputation. You cannot *Cast Aspersions* on the same target more than once between adventures. » — SWC 07 l.177

**Repair Reputation** (SWC 07 l.179-189) :

> « You make yourself known to influential people in the vicinity and contrive opportunities to present yourself in a positive light. Make an **Average (+20) Charm** Test. » — SWC 07 l.183

> « The reputation you are establishing will determine the most relevant Skill to Test. *Charm* is the default for making a good impression, but you could instead use *Intimidate* to make people afraid of you, *Leadership* to boost respect for your authority, *Bribery* for targeted acts of charity, or whatever other Skill seems relevant. » — SWC 07 l.185

> « A variant of this Endeavour is working to improve the reputation of another Character or NPC. This is usually a **Challenging (+0) Gossip** Test » — SWC 07 l.187

> « If you fail your Test to *Repair Reputation*, you can use another Endeavour to Test again, but you cannot successfully forge a reputation more than once between adventures. The extra effort can only be made on ensuring your one attempt works as well as it can. » — SWC 07 l.189

Le bonus de levier d’une rumeur ou d’une bonne réputation n’est pas chiffré.

**Au jeu :**

- *Cast Aspersions* est l’Activité « Calomnier la cible d’une intrigue », une fois par cible et par interlude. Ne sont pas joués les agents de la cible, qui rendent le Test opposé (SWC 07 l.173), ni la rumeur extravagante, à Difficulté relevée (SWC 07 l.175).
- *Repair Reputation* est l’Activité « Redorer sa réputation », ouverte au héros dont la réputation est entachée, qu’elle lève. Charme, Intimidation, Commandement et Subornation sont au choix ; la Compétence de revenu (SWC 07 l.185) ne l’est pas. Aucune bonne réputation ne s’y gagne. Une seule réussite par interlude (SWC 07 l.189) : redorée, puis entachée de nouveau avant la clôture, elle attend l’interlude suivant.
- La variante pour un autre Personnage ou un PNJ (SWC 07 l.187) n’est pas jouée. Son inverse, ternir une réputation, est « Calomnier ».

**Implémente :** [État calculé](../implemente.generated.md#4eintrigueactivites-d-intrigue-cast-aspersions-repair-reputation)

---

## PNJ d’une intrigue (Intriguing NPCs)

**Source :** SWC 07 l.191-233

Motivation (SWC 07 l.195-199), Ambitions à court et long terme (SWC 07 l.201-205), sortes d’intrigues (SWC 07 l.215-227) : conseils au MJ, sans Test.

> « Most social Skills are Opposed with *Cool*, or occasionally with *Gossip* or *Haggle*. NPCs undertaking Persuasion Tests need at least one good Persuasion Skill — usually *Charm*, but sometimes *Intimidate* or *Leadership*. 50 is the baseline for NPCs who specialise in this line of work, up to 80 (or higher!) for the most dangerous political operators. If in doubt, randomise the Skill rating as 2d10 + 40. » — SWC 07 l.211

**Implémente :** [État calculé](../implemente.generated.md#4eintriguepnj-d-une-intrigue-intriguing-npcs)
