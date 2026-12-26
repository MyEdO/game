# Atlas RAW — Psychologie

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> ⚠️ Agent-généré + vérifié (passe adversariale). Le champ **Implémente** est un lien manuscrit vers
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

Cette fiche porte le chapitre **PSYCHOLOGY** du CRB en entier (`CRB 041`), les *Creature Traits* qui portent une psychologie ou renvoient au chapitre (`CRB 115`), et le relevé des Talents qui immunisent contre la Psychologie ou la modifient (`CRB 021`, détail à l'aire `talents`, fiche à extraire). La **Momentum** vit à l'aire `combat`, les **Conditions** (*Broken*, *Fatigued*…) à l'aire [`etats`](etats.md) : cette fiche y renvoie sans les recopier.

## Sommaire

- [PSYCHOLOGY TEST — le Test de Psychologie (Cool)](#psychology-test--le-test-de-psychologie-cool)
- [Animosity (Target) — l'inimitié](#animosity-target--linimitié)
- [Fear (Rating) — la Peur](#fear-rating--la-peur)
- [Frenzy — la Frénésie](#frenzy--la-frénésie)
- [Hatred (Target) — la Haine](#hatred-target--la-haine)
- [Terror (Rating) — la Terreur](#terror-rating--la-terreur)
- [Immune to Psychology — immunités et neutralisations](#immune-to-psychology--immunités-et-neutralisations)
- [Stupid — et les Creature Traits voisins de la Psychologie](#stupid--et-les-creature-traits-voisins-de-la-psychologie)
- [Talents — ce qui immunise contre la Psychologie ou la modifie](#talents--ce-qui-immunise-contre-la-psychologie-ou-la-modifie)

---

## PSYCHOLOGY TEST — le Test de Psychologie (Cool)

### Règle

#### Le Test › Test de Psychologie

**Face à ce qui déclenche un Trait Psychologique**, fais un Test de Calme. Le MJ en fixe la Difficulté. (CRB 041 l.9)

- **Réussi** : le Trait ne t'affecte pas de toute la rencontre, sauf si les circonstances changent. (CRB 041 l.9)
- **Raté** : tu subis le Trait. (CRB 041 l.9)

### Preuves

Le chapitre s'ouvre sur sa finalité : les émotions et instincts pèsent sur les réactions, et ces règles ajoutent un niveau de drame (`CRB 041 l.5`). Il compte **deux sections** : **Psychology Test** (`CRB 041 l.7`) et **Psychological Traits** (`CRB 041 l.13`), qui liste **cinq** traits, dans cet ordre : *Animosity (Target)* (`l.15`), *Fear (Rating)* (`l.21`), *Frenzy* (`l.27`), *Hatred (Target)* (`l.35`), *Terror (Rating)* (`l.41`).

### La règle du Test

Exposé à l'un de ces traits, on **peut** résister à ses effets en réussissant un **Psychology Test** (`CRB 041 l.9`) :

- la valeur testée est la Skill **Cool** ;
- la **Difficulty est fixée par la GM** ;
- un Test réussi **vaut jusqu'à la fin de la rencontre en cours** (*until the end of the current encounter*) ;
- **d'autres Tests peuvent être requis si les circonstances changent**.

La Skill **Cool** est une Basic Skill fondée sur la Willpower (`CRB 020 l.103`) ; sa description renvoie elle-même au chapitre : rester calme, résister à la peur, résister au Charm et à l'Intimidate, « or to curtail other Psychological effects (see page 183) » (`CRB 020 l.105`) — aire `competences`, fiche à extraire.

Le jet, le calcul du SL et la lecture de la Difficulty suivent la procédure générale des Tests : [ROLL DICE](tests.md#roll-dice--le-d100-et-le-calcul-du-success-level-sl), [DIFFICULTY TABLE](tests.md#difficulty-and-character-modifiers--difficulty-table). L'exemple du chapitre est un **échec simple** : Brokk, *Animosity (Elves)*, lance 68 contre une Cool de 40 et part invectiver les elfes (`CRB 041 l.11`).

On n'aide **normalement pas** à résister à la peur (« Characters cannot normally help resist disease, poison, fear, hazards… », `CRB 024 l.146`) — porteur : topic [Getting Help](tests.md#getting-help--se-faire-aider-sur-un-test).

### Psychology Tests nommés hors du chapitre

D'autres chapitres appellent un Psychology Test à Difficulty imprimée, ou le modifient ; chacun vit à son aire porteuse :

| Source | Test ou modificateur | Effet d'un échec | Aire |
|---|---|---|---|
| *Blackpowder* (Weapon Quality) — `CRB 086 l.206-208` | « **Average (+2 SL) Psychology** » | *Broken* Condition, « even if the shot misses » | `equipement` |
| *The Horror!* (**MINOR MISCAST TABLE**, 56–60) — `CRB 070 l.161`, `l.176` | « Hard (-2 SL) Psychology » | 1 *Broken* Condition | `magie` |
| *Haunting Horror* (Spell) — `CRB 072 l.140-146` | « **Challenging (+0 SL) Psychology** » | *Fatigued* + *Broken*, retirés en quittant le lieu | `magie` |
| *Screaming Skull* (Spell) — `CRB 073 l.63-67` | « **Challenging (+0 SL) Psychology** » | *Broken* Condition | `magie` |
| *Fever* (symptôme) — `CRB 039 l.163-165` | « Any Agility, Dexterity, or Psychology Tests suffer a penalty of -2 SL. » | — | `maladies` |
| Lore of Slaanesh (Lore Attribute) — `CRB 074 l.35`, `l.39` | -2 SL contre *Animosity*, *Hatred* ; +2 SL contre *Fear*, *Terror* | — | `magie` |
| *'Marienburger's Courage!'* (**STINKING DRUNK**, 1–2) — `CRB 028 l.216`, `l.220` | « Gain a bonus of +2 SL to resist Fear. » | — | `social` |

### Silence RAW — la Difficulty, la rencontre et le changement de circonstances

Le Test lui-même laisse trois valeurs au GM, sans barème :

- la **Difficulty** du Psychology Test, fixée par la GM (`CRB 041 l.9`) : aucune table ne la relie au Rating d'un trait ni à la source. Le chapitre des Tests pose un défaut général pour toute Difficulty non précisée — « If a difficulty is not specified, you should assume it is Challenging (+0 SL). » (`CRB 024 l.77`, topic [DIFFICULTY TABLE](tests.md#difficulty-and-character-modifiers--difficulty-table)) ; ici la Difficulty est confiée à la GM, sans valeur imprimée ;
- la borne de l'**encounter** : le chapitre ne définit pas où finit une rencontre — le nom *encounter* (la rencontre comme durée) : `l.9`, `l.43`, sans définition ;
- les **circonstances** qui exigent un nouveau Test (« additional Tests may be required if circumstances change », `CRB 041 l.9`) : aucune liste.

Le chapitre ne dit pas non plus comment un personnage **acquiert** un trait psychologique ; il le fait par d'autres voies, chacune à son aire : Talents (topic [Talents](#talents--ce-qui-immunise-contre-la-psychologie-ou-la-modifie)), **MENTAL CORRUPTION TABLE** (`CRB 043 l.113`, aire `corruption`, à laquelle renvoie aussi le *Creature Trait* **Mental Corruption**, « Roll on the **Mental Corruption Table** found on page 189. », `CRB 115 l.176-178`), Spells et Miracles (aires `magie`, `religion`), *Creature Traits* (aire `bestiaire`).

**Sources RAW** :
- `CRB 041 l.3-5` — titre **PSYCHOLOGY** et finalité du chapitre
- `CRB 041 l.7-9` — **Psychology Test** : Skill Cool, Difficulty fixée par la GM, réussite valable jusqu'à la fin de la rencontre, nouveaux Tests si les circonstances changent
- `CRB 041 l.11` — exemple : Brokk, *Animosity (Elves)*, 68 contre Cool 40
- `CRB 041 l.13` — section **Psychological Traits** (cinq traits, `l.15`, `l.21`, `l.27`, `l.35`, `l.41`)
- `CRB 020 l.103-105` — Skill **Cool (WP)**, renvoi au chapitre Psychology — aire `competences`
- `CRB 024 l.146` — on n'aide normalement pas à résister à la peur — topic [Getting Help](tests.md#getting-help--se-faire-aider-sur-un-test)
- `CRB 086 l.206-208`, `CRB 070 l.161`, `l.176`, `CRB 072 l.140-146`, `CRB 073 l.63-67`, `CRB 039 l.163-165`, `CRB 074 l.35`, `l.39`, `CRB 028 l.216`, `l.220` — Psychology Tests et modificateurs nommés hors du chapitre — aires porteuses au tableau

> « Our emotions and instincts have a powerful impact on how we react in certain circumstances. These rules bring another level of drama to your game and help bring the Old World's inhabitants to life. » — `CRB 041 l.5`

> « If you are exposed to one of the following Psychology Traits, you may resist its effects by passing a Psychology Test using the Cool Skill, with the Difficulty set by the GM. A successful Test lasts until the end of the current encounter, although additional Tests may be required if circumstances change. » — `CRB 041 l.9`

> « Allows you to remain calm under stress, resist fear in the face of horror, and stick to your convictions. It is generally used to resist the attempts of others to Charm or Intimidate you, or to curtail other Psychological effects (see page 183). » — `CRB 020 l.105`

> « The crack of gunfire followed by gouts of smoke and confusion can be terrifying. If you are targeted by a *Blackpowder* weapon, you must pass an **Average (+2 SL) Psychology** Test or take a *Broken* Condition, even if the shot misses. » — `CRB 086 l.208`

**Voir aussi** :

- [Fear (Rating) — la Peur](#fear-rating--la-peur) — le seul trait résisté par un **Extended** Psychology Test
- [Terror (Rating) — la Terreur](#terror-rating--la-terreur)
- [Immune to Psychology — immunités et neutralisations](#immune-to-psychology--immunités-et-neutralisations)
- [ROLL DICE — le d100 et le calcul du Success Level (SL)](tests.md#roll-dice--le-d100-et-le-calcul-du-success-level-sl)
- [DIFFICULTY AND CHARACTER MODIFIERS — DIFFICULTY TABLE](tests.md#difficulty-and-character-modifiers--difficulty-table)
- aire `competences` (fiche à extraire) — Skill Cool, `CRB 020 l.103-105`
- aire [`etats`](etats.md) — *Broken*, *Fatigued*

**Implémente :** [État calculé](../implemente.generated.md#5epsychologiesilence-raw-la-difficulty-la-rencontre-et-le-changement-de-circonstances)

---

## Animosity (Target) — l'inimitié

### Règle

#### Contre un groupe › Animosité (Cible)

**Toujours** : un Désavantage aux Tests de Sociabilité avec ce groupe. (CRB 041 l.17)

**À chaque rencontre avec lui**, fais un Test de Psychologie. Raté, tu dois l'insulter, le rabaisser ou l'attaquer. Cela fait, tu peux supporter sa présence un moment. (CRB 041 l.17)

**La Peur et la Terreur** passent avant : rien ne te force à t'en prendre à ce qui t'effraie. (CRB 041 l.19)

### Preuves

L'*Animosity* est une **inimitié envers une Cible**, normalement un groupe de gens ou de créatures (« 'Nordlanders', 'Beastmen', or 'Nobles' ») (`CRB 041 l.17`). Trois effets :

- **Disadvantage** sur **tous** les Tests fondés sur la Fellowship en interagissant avec ce groupe — la phrase n'est pas conditionnée au résultat du Psychology Test (`CRB 041 l.17`) ;
- **à chaque rencontre**, un Psychology Test réussi, ou l'obligation d'**insulter, dénigrer ou attaquer** la Cible ; une fois cela fait, on peut, à contrecœur (*begrudgingly*), supporter sa présence un temps (*for a while*) (`CRB 041 l.17`) ;
- **préséance de la peur** : être soumis à *Fear* ou *Terror* l'emporte sur l'*Animosity* — on n'est pas contraint d'insulter ou d'attaquer ce que l'on craint (`CRB 041 l.19`).

Le *Creature Trait* **Animosity (Target)** reprend la mécanique côté créature, en renvoyant à la page 183 pour la règle complète : Psychology Test à la rencontre ; sur un échec, la créature doit attaquer la Cible « socially or physically, as appropriate », avec **+1 SL** aux Tests fondés sur la Fellowship pour s'opposer à elle ou la dénigrer (`CRB 115 l.13-15`).

### Sources d'Animosity hors du chapitre

| Source | Animosity conférée ou neutralisée | Aire |
|---|---|---|
| Option des Nains — `CRB 009 l.37-39` | *Animosity (Elves)*, ignorable entre membres du groupe | `creation` — [Nains](creation.md#nains) |
| *Mark of Chaos (God)* — `CRB 115 l.156-166` | Khorne ↔ Slaanesh, Nurgle ↔ Tzeentch : Animosity **envers** les fidèles déclarés du dieu rival, et **subie de leur part** tant que la Marque est visible | `bestiaire` |
| *Hateful Impulses* (**MENTAL CORRUPTION TABLE**, 31–35) — `CRB 043 l.113`, `l.123` | « Subject to Animosity (see page 183) to all not of your species » | `corruption` |
| *'You're My Besht Mate!'* / *'I'll Take Yer All On!'* (**STINKING DRUNK**) — `CRB 028 l.221`, `l.223` | ignorer toutes ses Animosities / « Gain Animosity (Everybody!) » | `social` |
| *Goodwill* (Spell) — `CRB 072 l.15-19` | « *Animosity* and *Hatred* Psychologies have no effect » dans l'Area of Effect | `magie` |
| *Treason of Tzeentch* (Spell) — `CRB 074 l.85-91` | « Targets gain *Animosity (Allies)* » | `magie` |
| Lore of Slaanesh — `CRB 074 l.39` | -2 SL pour résister à l'*Animosity* | `magie` |

### Écart RAW — Fellowship : Disadvantage (Psychology) contre +1 SL (Creature Trait)

Le chapitre impose un **Disadvantage** sur tous les Tests de Fellowship en interaction avec la Cible ; le *Creature Trait* accorde, après un échec, un **+1 SL** aux Tests de Fellowship menés pour s'opposer à la Cible ou la dénigrer. Les deux textes portent sur des Tests de Fellowship visant le même groupe et donnent des modificateurs de sens opposé ; le Trait renvoie pourtant à la page 183 « for full *Animosity* rules » (`CRB 115 l.15`). La fiche ne tranche pas.

> « You have Disadvantage on all Fellowship based Tests while interacting with that group. » — `CRB 041 l.17`

> « On a failure, it must attack the target socially or physically, as appropriate, gaining +1 SL on Fellowship based Tests to oppose or disparage them. See page 183 for full *Animosity* rules. » — `CRB 115 l.15`

### Écart RAW — « Psychology trait » puis « this Talent » (option des Nains)

Le paragraphe des Nains nomme *Animosity (Elves)* un « Psychology trait », puis l'appelle « this Talent » dans la même entrée ; le chapitre **Talents** ne porte aucune entrée *Animosity* (motif cherché dans `CRB 021` : `Animosity` — zéro occurrence). Constat déjà porté par [Nains](creation.md#nains).

> « As such, many dwarfs have the Animosity (Elves) Psychology trait (see page 183 and 356). » — `CRB 009 l.39`

> « So, you may prefer to ignore this Talent between party members. » — `CRB 009 l.39`

### Silence RAW — « for a while »

La durée pendant laquelle on supporte la Cible après l'avoir insultée ou attaquée n'est pas chiffrée (« you can begrudgingly stand their presence for a while if you must », `CRB 041 l.17`) ; la règle générale du Psychology Test (réussite valable jusqu'à la fin de la rencontre, `CRB 041 l.9`) porte sur la **réussite**, pas sur ce répit après un **échec**.

**Sources RAW** :
- `CRB 041 l.15-17` — **Animosity (Target)** : Cible, Disadvantage aux Tests de Fellowship, Psychology Test à chaque rencontre ou insulte/dénigrement/attaque, répit « for a while »
- `CRB 041 l.19` — *Fear* et *Terror* l'emportent sur l'*Animosity*
- `CRB 041 l.11` — exemple : Brokk, *Animosity (Elves)*
- `CRB 115 l.13-15` — *Creature Trait* **Animosity (Target)** — aire `bestiaire`
- `CRB 009 l.37-39`, `CRB 115 l.156-166`, `CRB 043 l.113`, `l.123`, `CRB 028 l.221`, `l.223`, `CRB 072 l.15-19`, `CRB 074 l.85-91`, `CRB 074 l.39` — sources et neutralisations hors du chapitre — aires porteuses au tableau

> « You harbour an enmity for the Target, which will normally be a group of people or creatures, such as 'Nordlanders', 'Beastmen', or 'Nobles'. You have Disadvantage on all Fellowship based Tests while interacting with that group. Each time you encounter them, you must pass a Psychology Test or be compelled to insult, denigrate, or attack them. Once you've done so, you can begrudgingly stand their presence for a while if you must. » — `CRB 041 l.17`

> « Becoming subject to *Fear* or *Terror* quickly outweighs even the most ardent *Animosity* — you are not compelled to insult or attack someone or something you fear or are terrified of. » — `CRB 041 l.19`

> « The creature dislikes the Target. When the creature encounters the object of its Animosity, make a Psychology Test (page 183). On a failure, it must attack the target socially or physically, as appropriate, gaining +1 SL on Fellowship based Tests to oppose or disparage them. See page 183 for full *Animosity* rules. » — `CRB 115 l.15`

> « **Khorne:** The creature benefits from the Frenzy Talent. This creature gains the *Etiquette* (*Followers of Khorne*) Talent and is subject to *Animosity* towards overt followers of Slaanesh. The creature is also subject to *Animosity* by followers of Slaanesh, so long as the Mark of Khorne is visible. » — `CRB 115 l.160` (citation tronquée à la fin de la troisième phrase ; la suite de la ligne porte Magick, Channelling et Talents achetables)

**Voir aussi** :

- [PSYCHOLOGY TEST — le Test de Psychologie (Cool)](#psychology-test--le-test-de-psychologie-cool)
- [Fear (Rating) — la Peur](#fear-rating--la-peur) — préséance de la peur
- [Hatred (Target) — la Haine](#hatred-target--la-haine) — trait voisin, plus fort
- [Nains](creation.md#nains) — option *Animosity (Elves)*
- [ADVANTAGE AND DISADVANTAGE — inversion des chiffres et cumul](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul)
- aire `bestiaire` — *Creature Trait* Animosity, *Mark of Chaos*

**Implémente :** [État calculé](../implemente.generated.md#5epsychologiesilence-raw-for-a-while)

---

## Fear (Rating) — la Peur

### Règle

#### Peur et Terreur › Peur

**Sa valeur (Indice)** est le total de DR à atteindre, avec un Test de Psychologie étendu, un lancer par Round. Tant que tu n'y es pas, tu as Peur. (CRB 041 l.23)

**Tant que tu as Peur** : (CRB 041 l.25)

- Tu ne peux pas gagner l'Élan. (CRB 041 l.25)
- Ce qui te fait Peur a un Avantage pour t'attaquer au Corps à corps. (CRB 041 l.25)

**Plusieurs sources de Peur** : un seul Test, contre l'Indice le plus haut. (CRB 041 l.23)

**Tes alliés connus** ne te font pas Peur. (CRB 041 l.23)

### Preuves

La *Fear* est une **aversion extrême** (`CRB 041 l.23`). C'est le seul trait du chapitre résisté par un **Extended** Psychology Test :

- **déclenchement** : rencontrer une ou plusieurs créatures causant la *Fear*, **sauf alliés connus** (« unless they are known allies », `CRB 041 l.23`) ;
- **un seul** Extended Psychology Test, **un jet par Round** (« one roll each round », `CRB 041 l.23`), avec un **objectif de SL égal au Fear Rating** ;
- **sources multiples** : le Test se fait contre le **plus haut** Fear Rating, et sa réussite vaut pour **toutes** les sources de Rating égal ou inférieur ;
- **fin** : une fois le Test réussi, on n'est **plus soumis** à la *Fear* (`CRB 041 l.23`).

**Tant qu'on y est soumis** (`CRB 041 l.25`) :

- on **ne peut pas gagner de Momentum** — la Momentum vit à l'aire `combat` (`CRB 037 l.11-13`, fiche à extraire) ;
- les **Melee Attacks** portées contre soi **par la source** de sa *Fear* bénéficient de l'**Advantage**.

La procédure générale de l'Extended Test (objectif de SL, fréquence, planchers +1/-1) vit au topic [EXTENDED TESTS](tests.md#extended-tests--les-tests-étendus) ; le chapitre Psychology n'y renvoie pas. Elle fixe la réussite **et l'échec** d'un Test étendu : réussite quand le total atteint le SL requis ; **échec** si le total **passe sous 0 SL**, ou si les tentatives ou le temps sont épuisés ; la GM décide des conséquences de l'échec (`CRB 076 l.113`).

### Qui cause la Fear — les sources du livre

| Source | Fear conférée | Aire |
|---|---|---|
| *Creature Trait* **Fear (Rating)** — `CRB 115 l.102-104` | « (1, if not stated) » | `bestiaire` |
| *Creature Trait* **Terror (Rating)** — `CRB 041 l.45`, `CRB 115 l.324` | *Fear* de Rating égal au Terror Rating, après le Test de Terror | topic [Terror](#terror-rating--la-terreur) |
| *Size* — `CRB 115 l.232-234` | « Aggressive creatures cause *Fear* in those smaller than them. » — aucun Rating | `bestiaire` |
| Montures — `CRB 036 l.246` | « they may cause *Fear* … as explained on page 360 » | `combat` |
| Talent *Frightening* — `CRB 021 l.288-290` | *Fear* Trait de Rating 1, ou 2 si Large | `talents` |
| **Intimidate in Combat** — `CRB 037 l.31-37` | « treating you as having a *Fear* rating of 1, plus 1 more for each SL after the first » | `combat` |
| **Intimidation Tactics** — `CRB 028 l.32/158` | « instill Fear (page 183) » par un Intimidate Test opposé à la Cool | `social` |
| Spells *Fearsome* (`CRB 070 l.513-519`), *Hunter's Hide* (`CRB 071 l.53-59`), *Wyssan's Wildform* (`CRB 071 l.67-73`), *Purple Pall of Shyish* (`CRB 071 l.97-103`), *Crown of Flame* (`CRB 071 l.161-167`), *The Evil Eye* (`CRB 072 l.154-158`), *Shadowsteed* (`CRB 071 l.549-553`, la monture gagne *Fear 1* hors de la lumière du soleil), Lore of Beasts (`CRB 071 l.7-9`) | *Fear*, *Fear 1*, Rating croissant par SL selon le Spell | `magie` |
| Miracles *Death Mask* (`CRB 067 l.65-69`), *Beacon of Righteous Virtue* (`CRB 067 l.308-314`), *Hoarfrost's Chill* (`CRB 067 l.404-410`) | *Fear* | `religion` |

### Qui résiste ou y échappe — renvois

- *Hatred* : immunité à la *Fear* causée par l'ennemi haï (topic [Hatred](#hatred-target--la-haine), `CRB 041 l.39`) ;
- *Frenzy* : immunité à toute autre Psychologie (topic [Frenzy](#frenzy--la-frénésie), `CRB 041 l.31`) ;
- *Creature Traits* **Belligerent** (immunité à la *Fear* tant qu'on a la Momentum, `CRB 115 l.17-19`), **Immune to Psychology**, **Swarm** (topic [Immune to Psychology](#immune-to-psychology--immunités-et-neutralisations)) ;
- Talents *Fearless (Enemy)*, *War Leader* (topic [Talents](#talents--ce-qui-immunise-contre-la-psychologie-ou-la-modifie)) ;
- **Afraid (Target)** fait l'inverse : la créature **subit** la *Fear* de la Cible, résistée par un Extended Psychology Test (`CRB 115 l.5-7`) ;
- *Shaky Morale* (**MENTAL CORRUPTION TABLE**, 61–65) aggrave l'échec : « Gain the Broken Condition if you fail a Fear Test. » (`CRB 043 l.129`, aire `corruption`).

### Écart RAW — le seuil de l'Extended Test : « equal to » contre « more SL than »

Le livre formule **quatre fois** l'objectif du Test étendu contre la *Fear*, avec trois seuils différents (écart déjà relevé sur #6027) :

| Passage | Formulation | Seuil lu |
|---|---|---|
| Psychology, *Fear (Rating)* — `CRB 041 l.23` | « a target number of SL equal to the *Fear* Rating » | SL cumulé **= Rating** |
| *Creature Trait* **Afraid (Target)** — `CRB 115 l.7` | « Until their SL equals or exceeds the Target's Fear Rating » | SL cumulé **≥ Rating** |
| *Creature Trait* **Fear (Rating)** — `CRB 115 l.104` | « Until they have accumulated more SL than the creature's *Fear* Rating » | SL cumulé **> Rating** |
| Talent *Frightening* — `CRB 021 l.290` | « requiring a number of successes equal to your Fear rating » | « successes » **= Rating** (unité non définie) |

Le chapitre Psychology et *Afraid* donnent le même seuil (atteindre le Rating) ; le *Creature Trait* **Fear** exige de le **dépasser** — et renvoie pourtant au chapitre Psychology, page 183, pour la règle de la *Fear* (`CRB 115 l.104`). *Frightening* compte des *successes* (`CRB 021 l.290`), terme que le chapitre n'emploie pas pour un Extended Test. La fiche ne tranche pas.

> « *Fear* represents an extreme aversion to something. When you encounter one or more creatures causing *Fear*, make a single Extended Psychology Test unless they are known allies. Make one roll each round, with a target number of SL equal to the *Fear* Rating. » — `CRB 041 l.23` (trois premières phrases de la ligne ; la suite est citée plus bas)

> « The creature causes supernatural *Fear* in other creatures. Opponents must make an Extended Psychology Test (page 183). Until they have accumulated more SL than the creature's *Fear* Rating (1, if not stated), they cannot gain Momentum, and melee attacks against them benefit from Advantage. See page 183 for *Fear* rules. » — `CRB 115 l.104`

> « The creature gains Fear of the Target. When encountered, they must make an Extended Psychology Test (page 183). Until their SL equals or exceeds the Target's Fear Rating, the creature cannot gain Momentum, and Melee Attacks made against them by the Target benefit from Advantage. See page 183 for *Fear* rules. » — `CRB 115 l.7`

> « You strike fear into the hearts of your enemies. You gain the *Fear* Trait with a rating of 1, or 2 if you are Large (see page 360). Enemies must pass an Extended Psychology Test, requiring a number of successes equal to your Fear rating, with one Test made each turn. Until they do, they cannot gain Momentum, and you gain Advantage on Melee Attacks against them. » — `CRB 021 l.290`

### Écart RAW — qui gagne l'Advantage contre l'effrayé

Le chapitre et *Afraid* réservent l'Advantage aux Melee Attacks portées **par la source** de la *Fear* ; le *Creature Trait* **Fear** l'accorde à **toutes** les attaques de mêlée contre l'effrayé, sans restriction d'auteur.

> « When subject to *Fear*, you may not gain Momentum, and Melee Attacks made against you by the source of your *Fear* benefit from Advantage. » — `CRB 041 l.25`

> « Until they have accumulated more SL than the creature's *Fear* Rating (1, if not stated), they cannot gain Momentum, and melee attacks against them benefit from Advantage. » — `CRB 115 l.104`

### Écart RAW — un jet par Round (Psychology) contre un Test par tour (Frightening)

Le chapitre fixe « Make one roll each round, with a target number of SL equal to the *Fear* Rating. » (`CRB 041 l.23`) ; *Frightening* écrit « one Test made each turn » (`CRB 021 l.290`). Le chapitre **Combat** distingue le Round et le Turn : « During a Round, each combatant has a Turn to perform an Action and a Move. » (`CRB 033 l.14`, aire [`combat`](combat.md)) ; la fiche ne tranche pas.

> « Make one roll each round, with a target number of SL equal to the *Fear* Rating. » — `CRB 041 l.23`

> « Enemies must pass an Extended Psychology Test, requiring a number of successes equal to your Fear rating, with one Test made each turn. » — `CRB 021 l.290`

### Écart RAW — « Fear Conditions » (War Leader)

*War Leader* range la *Fear* parmi les **Conditions** ; la **COMPLETE CONDITION LIST** n'en porte pas (treize Conditions, d'*Ablaze* à *Unconscious*, sans *Fear*), et le chapitre Psychology en fait un trait psychologique.

> « The effect ends if you die, or while you are subject to *Broken*, *Unconscious*, or *Fear* Conditions. » — `CRB 021 l.720`

La **COMPLETE CONDITION LIST** (`CRB 042 l.15`) énumère ses Conditions aux `CRB 042 l.17-29`, sans *Fear*.

### Silence RAW — la Fear sans Rating

- *Size* : les créatures agressives causent la *Fear* aux plus petites, **sans Rating** (`CRB 115 l.234`). *Frightening* renvoie à la page 360 pour un Rating 2 si Large (`CRB 021 l.290`), mais l'entrée *Size* de cette page n'imprime aucun Rating (`CRB 115 l.204-256`). Le défaut « (1, if not stated) » est écrit dans le *Creature Trait* **Fear** (`CRB 115 l.104`), pas dans *Size*.
- *Afraid (Target)* : la Cible peut ne porter aucun Fear Rating ; l'entrée n'en donne pas de défaut (`CRB 115 l.7`).
- Montures : « Most mounts are bigger than Characters, meaning they may cause *Fear* and gain other combat advantages as explained on page 360. » (`CRB 036 l.246`) — ni condition, ni Rating.
- Spells et Miracles qui confèrent la *Fear* sans chiffre **et sans renvoi au *Creature Trait*** (page 358) : *Death Mask* (« you gain *Fear* », `CRB 067 l.69`), *Beacon of Righteous Virtue* (« You cause *Fear* in orcs and goblins », `CRB 067 l.314`), *Hoarfrost's Chill* (« You cause *Fear* (see page 183) », `CRB 067 l.410`), Lore of Beasts (« you may also cause *Fear* (see page 183) », `CRB 071 l.9`) : Rating non imprimé, et le renvoi éventuel vise le chapitre Psychology, pas le Trait qui porte le défaut.
- *Crown of Flame* n'est pas dans ce cas : « You gain +1 *War Leader* Talent (see page 128) and the *Fear* Trait (see page 358). » (`CRB 071 l.167`), donc le Trait **Fear** et son défaut « (1, if not stated) » (`CRB 115 l.104`).

### Silence RAW — la Momentum déjà acquise

La *Fear* interdit de **gagner** la Momentum (`CRB 041 l.25`) ; elle n'est pas une Condition, et c'est le fait de recevoir une **Condition** qui fait perdre la Momentum (`CRB 042 l.7`). Le chapitre ne dit pas si une Momentum **déjà détenue** au moment où l'on devient soumis à la *Fear* se perd.

### Silence RAW — « Fear Test » et « known allies »

- **L'échec du Test étendu contre la Fear.** Ni le chapitre ni la procédure générale ne disent si l'on **reste soumis** à la *Fear* après cet échec, ni si l'on **peut retester** dans la rencontre :
  - le chapitre ne dit que la sortie par la réussite : « Once you succeed, you are no longer subject to *Fear.* » (`CRB 041 l.23`) ;
  - la procédure générale définit l'échec d'un Extended Test : « You fail if your total ever drops below 0 SL, or if you run out of attempts or time. » (`CRB 076 l.113`) ;
  - et en remet la suite à la GM : « The GM decides the consequences of failure and what, if anything, was accomplished. » (`CRB 076 l.113`).
- *Shaky Morale* parle d'**échouer un « Fear Test »** (`CRB 043 l.129`) ; le chapitre ne nomme pas de « Fear Test » mais un Extended Psychology Test, dont l'échec est celui de `CRB 076 l.113` : le livre ne dit pas si « fail a Fear Test » vise cet échec du Test étendu ou un jet manqué.
- *known allies* (`CRB 041 l.23`) : non défini.

**Sources RAW** :
- `CRB 041 l.21-23` — **Fear (Rating)** : Extended Psychology Test, un jet par Round, objectif de SL égal au Rating, sources multiples, sortie de la *Fear*
- `CRB 041 l.25` — effets : pas de Momentum, Advantage aux Melee Attacks de la source
- `CRB 041 l.45` — la *Terror* cause ensuite la *Fear* au même Rating
- `CRB 115 l.5-7` — *Creature Trait* **Afraid (Target)** — aire `bestiaire`
- `CRB 115 l.102-104` — *Creature Trait* **Fear (Rating)**, défaut « (1, if not stated) » — aire `bestiaire`
- `CRB 115 l.17-19` — *Creature Trait* **Belligerent** — aire `bestiaire`
- `CRB 115 l.232-234` — *Size* : **Fear** — aire `bestiaire`
- `CRB 021 l.288-290` — Talent **Frightening** — aire `talents`
- `CRB 021 l.718-720` — Talent **War Leader** — aire `talents`
- `CRB 042 l.7`, `l.15-29` — perte de Momentum à la Condition ; liste des Conditions, sans *Fear* — aire `etats`
- `CRB 037 l.11-13`, `l.31-37` — Momentum ; **Intimidate in Combat** — aire `combat`
- `CRB 036 l.246` — montures et *Fear* — aire `combat`
- `CRB 028 l.32/158` — **Intimidation Tactics** — aire `social`
- `CRB 043 l.113`, `l.129` — *Shaky Morale* — aire `corruption`
- `CRB 070 l.513-519`, `CRB 071 l.7-9`, `l.53-59`, `l.67-73`, `l.97-103`, `l.161-167`, `l.549-553`, `CRB 072 l.154-158` — Spells conférant la *Fear* — aire `magie`
- `CRB 076 l.113` — réussite et échec d'un Extended Test, conséquences de l'échec décidées par la GM — topic [EXTENDED TESTS](tests.md#extended-tests--les-tests-étendus)
- `CRB 067 l.65-69`, `l.308-314`, `l.404-410` — Miracles conférant la *Fear* — aire `religion`

> « When encountering multiple sources of *Fear*, this test is made against the highest *Fear* Rating among them, and passing it applies to all sources of *Fear* of equal or lower rating. Once you succeed, you are no longer subject to *Fear.* » — `CRB 041 l.23`

> « You can threaten a foe in the hopes of leaving them demoralised. As an Action make an Intimidate Test opposed by the target's Cool. If successful, the target *Fears* you, treating you as having a *Fear* rating of 1, plus 1 more for each SL after the first. » — `CRB 037 l.33`

> « The creature loves to win a fight. As long as they possess Momentum, they are immune to *Fear*. » — `CRB 115 l.19`

> « Aggressive creatures cause *Fear* in those smaller than them. » — `CRB 115 l.234`

**Voir aussi** :

- [PSYCHOLOGY TEST — le Test de Psychologie (Cool)](#psychology-test--le-test-de-psychologie-cool)
- [Terror (Rating) — la Terreur](#terror-rating--la-terreur)
- [Hatred (Target) — la Haine](#hatred-target--la-haine) — immunité à la *Fear* de l'ennemi haï
- [Immune to Psychology — immunités et neutralisations](#immune-to-psychology--immunités-et-neutralisations)
- [Talents — ce qui immunise contre la Psychologie ou la modifie](#talents--ce-qui-immunise-contre-la-psychologie-ou-la-modifie)
- [EXTENDED TESTS — les Tests étendus](tests.md#extended-tests--les-tests-étendus)
- [ADVANTAGE AND DISADVANTAGE — inversion des chiffres et cumul](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul)
- aire [`combat`](combat.md) — Momentum (`CRB 037`), Intimidate in Combat, Round et Turn
- aire `bestiaire` — *Creature Traits* Afraid, Fear, Belligerent, Size

**Implémente :** [État calculé](../implemente.generated.md#5epsychologiesilence-raw-fear-test-et-known-allies)

---

## Frenzy — la Frénésie

### Règle

#### Se déchaîner › Frénésie

**Pour entrer en Frénésie** : à ton Tour, réussis un Test de Force Mentale. (CRB 041 l.29)

**Tant que tu es en Frénésie** : (CRB 041 l.31)

- Aucun autre Trait Psychologique ne t'affecte. (CRB 041 l.31)
- +1 Dégât à toutes tes attaques de Corps à corps. (CRB 041 l.31)
- Une attaque de Corps à corps de plus par Round, en Action gratuite. (CRB 041 l.31)
- Tu vas vers l'ennemi le plus proche et tu l'attaques. Ton Mouvement et ton Action ne servent qu'à cela. (CRB 041 l.33)

**Elle cesse** quand tous les ennemis proches sont vaincus, ou quand tu deviens *Sonné* ou *Inconscient*. Tu gagnes alors un État *Exténué*. (CRB 041 l.33)

### Preuves

La *Frenzy* est une rage **volontaire** : on s'y met **à son tour** en réussissant un **Willpower Test** (pas un Psychology Test) (`CRB 041 l.29`). Le chapitre ne la range pas moins parmi les **Psychological Traits** (`CRB 041 l.13`, `l.27`).

**Tant qu'on y est soumis** (`CRB 041 l.31`) :

- **immunité à toute autre Psychologie** ;
- **une Melee Attack supplémentaire**, en Free Action, **une fois par Round** ;
- **+1 Damage** sur toutes les Melee Attacks.

**Contraintes** (`CRB 041 l.33`) :

- se déplacer vers l'**ennemi le plus proche** et l'attaquer ; le Move et l'Action ne servent qu'à ce but ;
- la *Frenzy* dure **jusqu'à ce que tous les ennemis proches soient vaincus** (« until all nearby foes are bested »), ou que l'on devienne *Stunned* ou tombe *Unconscious* ;
- à la sortie, on reçoit **immédiatement** une Condition *Fatigued* — retirée par quelques minutes de repos quand elle vient de la *Frenzy* (`CRB 042 l.95`, aire `etats`).

Le *Creature Trait* **Frenzy** reprend la règle côté créature, avec des écarts (ci-dessous) et deux précisions : la créature **ne peut ni fuir ni battre en retraite**, et attaque l'ennemi **visible** le plus proche (`CRB 115 l.112-114`).

### Qui peut entrer en Frenzy — sources

| Source | Effet | Aire |
|---|---|---|
| Talent *Frenzy* — `CRB 021 l.284-286` | Willpower Test réussi → *Frenzy* ; « The full rules for *Frenzy* are described on page 184. » | `talents` |
| Talent *Battle Rage* — `CRB 021 l.57-59` | si une autre capacité permet la *Frenzy* : entrée **sans Test**, et pas de *Fatigued* à la sortie | `talents` |
| Talent *Flagellant* — `CRB 021 l.272-274` | si une autre capacité permet la *Frenzy* : entrée à chaque Wound subie, **sans Test** | `talents` |
| *Creature Trait* **Frenzy** — `CRB 115 l.112-114` | Willpower Test → *Frenzy* | `bestiaire` |
| *Creature Trait* **Bestial** — `CRB 115 l.21-23` | au-delà de la moitié des Wounds perdues, si elle protège ses petits, est acculée ou a *Territorial* : « it enters *Frenzy* » ; un animal *Trained* (**Broken**) ignore son Trait *Bestial* (`CRB 115 l.338`) | `bestiaire` |
| *Mark of Chaos (God)*, Khorne — `CRB 115 l.160` | « The creature benefits from the Frenzy Talent. » | `bestiaire` |
| *Unholy Rage* (**MENTAL CORRUPTION TABLE**, 91–95) — `CRB 043 l.113`, `l.135` | « subject to Frenzy (see page 184) » | `corruption` |
| *Wyssan's Wildform* (Spell) — `CRB 071 l.67-73` | *Creature Trait* *Frenzy* parmi d'autres | `magie` |
| *Flaming Hearts* (Spell) — `CRB 071 l.179-187` | « may take a *Frenzy* Test (see page 184) » | `magie` |
| *Fury's Call* (Miracle) — `CRB 067 l.123-129` | « Allied characters receive the *Frenzy* Creature Trait (see page 358). » | `religion` |
| *Howl of the Wolf* (Miracle) — `CRB 067 l.412-416` | le loup blanc invoqué porte le *Creature Trait* *Frenzy* | `religion` |
| *Ulric's Fury* (Miracle) — `CRB 067 l.432-436` | un allié peut faire un *Frenzy* Test gratuit à son Turn ; **modifie** la *Frenzy* : au lieu de l'attaque gratuite, +1d10 Damage au premier coup de mêlée du Turn, relancé sur 10 | `religion` |

### Écart RAW — immunité à « all other Psychology » contre « most psychological effects »

Le chapitre et le *Creature Trait* donnent l'immunité à **toute** autre Psychologie ; le Talent *Frenzy*, qui renvoie à la page 184 pour la règle complète, dit « ignore **most** psychological effects ».

> « While subject to *Frenzy,* you are immune to all other Psychology, may make an extra Melee Attack as a Free Action once per round, and inflict +1 Damage on all Melee Attacks. » — `CRB 041 l.31`

> « Making a successful Willpower Test lets you enter a *Frenzy,* allowing you to make additional attacks, ignore most psychological effects, and inflict additional Damage in melee. » — `CRB 021 l.286`

### Écart RAW — la fin de la Frenzy : ennemis proches vaincus contre ennemis hors de vue

Le chapitre fait durer la *Frenzy* jusqu'à ce que **tous les ennemis proches soient vaincus** ; le *Creature Trait* la fait finir quand **plus aucun ennemi n'est en vue**. Les deux textes s'accordent sur *Stunned* et *Unconscious*.

> « You remain in *Frenzy* until all nearby foes are bested, or you become *Stunned* or fall *Unconscious.* » — `CRB 041 l.33`

> « *Frenzy* ends when no enemies remain in sight, or if the creature becomes *Stunned* or *Unconscious*. » — `CRB 115 l.114`

### Silence RAW — Frenzy sans capacité, et la Frenzy de Bestial

- Le chapitre écrit « On your Turn, you may enter a state of *Frenzy* by passing a Willpower Test » (`CRB 041 l.29`) sans dire qui y a droit ; *Battle Rage* et *Flagellant* supposent qu'**une autre capacité** l'accorde (« If another ability would allow you to enter a state of *Frenzy* », `CRB 021 l.59` ; « if another ability or effect allows you to *Frenzy* », `CRB 021 l.274`). Le livre ne dit pas si un personnage sans telle capacité peut tenter le Willpower Test.
- *Bestial* : « or unless it has the *Territorial* Trait. If so, it enters *Frenzy* (see page 184). » (`CRB 115 l.23`) — sans Willpower Test nommé, et sans dire si *If so* vise les trois cas (petits, acculée, *Territorial*) ou le seul dernier.
- *nearby* (`CRB 041 l.33`) : distance non chiffrée.
- La **Difficulty** du Willpower Test d'entrée n'est imprimée ni au chapitre (`CRB 041 l.29`), ni au Talent (`CRB 021 l.286`), ni au *Creature Trait* (`CRB 115 l.114`), et n'est pas confiée à la GM : le défaut général s'applique, « If a difficulty is not specified, you should assume it is Challenging (+0 SL). » (`CRB 024 l.77`).

**Sources RAW** :
- `CRB 041 l.27-29` — **Frenzy** : entrée par Willpower Test, à son tour
- `CRB 041 l.31` — immunité à toute autre Psychologie, Melee Attack supplémentaire en Free Action, +1 Damage
- `CRB 041 l.33` — contraintes, fin de la *Frenzy*, *Fatigued* à la sortie
- `CRB 042 l.95` — *Fatigued* né de la *Frenzy* : quelques minutes de repos — aire `etats`
- `CRB 115 l.112-114` — *Creature Trait* **Frenzy** — aire `bestiaire`
- `CRB 115 l.21-23` — *Creature Trait* **Bestial** — aire `bestiaire`
- `CRB 021 l.57-59`, `l.272-274`, `l.284-286` — Talents *Battle Rage*, *Flagellant*, *Frenzy* — aire `talents`
- `CRB 115 l.160`, `CRB 043 l.113`, `l.135`, `CRB 071 l.67-73`, `l.179-187`, `CRB 067 l.123-129`, `l.412-416`, `l.432-436` — autres sources — aires porteuses au tableau
- `CRB 024 l.77` — Difficulty non précisée : Challenging (+0 SL) — topic [DIFFICULTY TABLE](tests.md#difficulty-and-character-modifiers--difficulty-table)
- `CRB 115 l.338` — *Trained* (**Broken**) : l'animal ignore son Trait *Bestial* — aire `bestiaire`

> « You can work yourself into a frothing rage by howling like a wolf, flaying strips of sinful skin from your unworthy flesh, or simply embracing the deep well of bloodlust within. On your Turn, you may enter a state of *Frenzy* by passing a Willpower Test. » — `CRB 041 l.29`

> « While in this murderous state, you must move towards your nearest foe and attack them. You may only use your Move or Action to further this goal. You remain in *Frenzy* until all nearby foes are bested, or you become *Stunned* or fall *Unconscious.* After your *Frenzy* is over, you immediately receive a *Fatigued*  Condition. » — `CRB 041 l.33`

> « The creature may make a Willpower Test to enter a *Frenzy*  (page 184). While *Frenzied*, they are immune to Psychology, cannot flee or retreat, must attack the nearest visible enemy, gain a Free Attack each Round, +1 Damage, and may only attack or move to attack. *Frenzy* ends when no enemies remain in sight, or if the creature becomes *Stunned* or *Unconscious*. Afterwards, they gain a *Fatigued* Condition. » — `CRB 115 l.114`

**Voir aussi** :

- [PSYCHOLOGY TEST — le Test de Psychologie (Cool)](#psychology-test--le-test-de-psychologie-cool)
- [Immune to Psychology — immunités et neutralisations](#immune-to-psychology--immunités-et-neutralisations)
- [Talents — ce qui immunise contre la Psychologie ou la modifie](#talents--ce-qui-immunise-contre-la-psychologie-ou-la-modifie)
- aire [`combat`](combat.md) — Move, Action, Free Action, Melee Attack
- aire [`etats`](etats.md) — *Fatigued*, *Stunned*, *Unconscious*

**Implémente :** [État calculé](../implemente.generated.md#5epsychologiesilence-raw-frenzy-sans-capacite-et-la-frenzy-de-bestial)

---

## Hatred (Target) — la Haine

### Règle

#### Contre un groupe › Haine (Cible)

**Toujours, contre le groupe haï** : (CRB 041 l.39)

- +1 DR à tes Tests de Corps à corps et de Projectiles. (CRB 041 l.39)
- Il ne peut ni te faire Peur ni t'intimider. La Terreur agit encore. (CRB 041 l.39)
- Tu ne peux pas parler ni traiter avec lui. (CRB 041 l.37)

**À chaque rencontre avec lui**, fais un Test de Psychologie. Raté, tu dois le détruire par le moyen le plus rapide et le plus mortel. (CRB 041 l.37)

**Pour t'arrêter** : tue l'ennemi ou fais-le fuir, ou réussis un nouveau Test à la fin d'un Round, à partir du deuxième. (CRB 041 l.37)

### Preuves

La *Hatred* est une **haine brûlante envers une Cible**, en général un groupe (« 'Hochlanders', 'Bog Octopuses', or 'Goblins' ») (`CRB 041 l.37`) :

- **aucune interaction sociale** possible avec ce groupe, sauf peut-être pour hurler un serment de vengeance ;
- **à chaque rencontre**, un Psychology Test réussi, ou l'obligation de **détruire** le groupe haï par le moyen **le plus rapide et le plus meurtrier** ;
- on se calme une fois l'ennemi tué ou mis en fuite ; pour se retenir avant, on peut retenter un Psychology Test **à la fin de chaque Round après le premier** (`CRB 041 l.37`).

**Effets permanents** (`CRB 041 l.39`) — « always », et « even if you have passed a Psychology Test » :

- **+1 SL** aux Tests de Melee et de Ranged contre le groupe ;
- **immunité à l'*Intimidate* et à la *Fear*** causés par l'ennemi haï — **pas à la *Terror***.

Le *Creature Trait* **Hatred (Target)** (`CRB 115 l.124-126`) et le Talent **Hatred (Group)** (`CRB 021 l.308-312`) reprennent la règle et renvoient à la page 184.

### Sources de Hatred hors du chapitre

| Source | Effet | Aire |
|---|---|---|
| Talent *Hatred (Group)* — `CRB 021 l.308-312` | *Hatred* pour un groupe ; exemples : « beastmen, goblins, orcs, monsters, outlaws, Sigmarites, undead, and witches » | `talents` |
| *Vanquish the Unrighteous* (Miracle) — `CRB 067 l.352-358` | *Hatred* envers orcs, goblins, undead et tout ce qui touche au Chaos ; après avoir tué un tel ennemi, **+2 SL** au lieu de +1 SL | `religion` |
| *Goodwill* (Spell) — `CRB 072 l.15-19` | *Animosity* et *Hatred* sans effet dans l'Area of Effect | `magie` |
| Lore of Slaanesh — `CRB 074 l.39` | -2 SL pour résister à la *Hatred* | `magie` |

Le Talent **Holy Hatred** (`CRB 021 l.314-316`) n'a **aucun** lien avec ce trait : +2 Wounds infligées par un Miracle, sans Psychologie.

### Écart RAW — +1 SL et immunités : « always » (Psychology) contre « While *Hatred* lasts » (Creature Trait)

Le chapitre rend le +1 SL et les immunités **permanents**, même après un Psychology Test réussi ; le Talent *Hatred (Group)* les donne sans condition. Le *Creature Trait* les place sous « While *Hatred* lasts », état qu'il fait naître d'un **échec** au Psychology Test — tout en renvoyant à la page 184 « for full *Hatred* rules ».

> « You always gain a bonus of +1 SL on Melee and Ranged Tests against the specified group, and are immune to *Intimidate* and *Fear* (but not *Terror*) caused by your hated foe, even if you have passed a Psychology Test to control your *Hatred*. » — `CRB 041 l.39`

> « When the creature encounters the Target, they must make a Psychology Test (page 183). On a failure, they become subject to *Hatred*. While *Hatred* lasts, they must attack the hated foe by the fastest and most deadly means possible, gain +1 SL on Melee and Ranged Tests against them, and are immune to *Intimidate* and *Fear* (but not *Terror*) caused by the Target. See page 184 for full *Hatred* rules. » — `CRB 115 l.126`

### Silence RAW — « fastest and most deadly means »

Le moyen « fastest and most deadly means possible » n'est pas défini (`CRB 041 l.37`), ni la durée de l'apaisement (« you calm down sufficiently to consider other courses of action », `CRB 041 l.37`). Le Test de retenue « at the end of each round after the first » (`CRB 041 l.37`) n'a pas de Difficulty imprimée : c'est un Psychology Test, dont la Difficulty est fixée par la GM (`CRB 041 l.9`) ; à défaut d'une Difficulty précisée, le défaut général est « Challenging (+0 SL) » (`CRB 024 l.77`).

**Sources RAW** :
- `CRB 041 l.35-37` — **Hatred (Target)** : pas d'interaction sociale, Psychology Test à chaque rencontre ou destruction, Test de retenue en fin de Round après le premier
- `CRB 041 l.39` — +1 SL Melee/Ranged, immunité *Intimidate* et *Fear* (pas *Terror*), même après un Test réussi
- `CRB 115 l.124-126` — *Creature Trait* **Hatred (Target)** — aire `bestiaire`
- `CRB 021 l.308-312` — Talent **Hatred (Group)** — aire `talents`
- `CRB 021 l.314-316` — Talent **Holy Hatred**, sans Psychologie — aire `talents`
- `CRB 067 l.352-358`, `CRB 072 l.15-19`, `CRB 074 l.39` — Miracle et Spells — aires `religion`, `magie`

> « You bear a burning hatred towards the Target, usually a group of people or creatures, such as 'Hochlanders', 'Bog Octopuses', or 'Goblins'. You can never socially interact with that group, save perhaps to bellow a blood oath of vengeance as you ready your axe for the slaughter. Each time you encounter them, you must pass a Psychology Test or be compelled to destroy the hated group by the fastest and most deadly means possible. Once you have slain your foe or driven them off, you calm down sufficiently to consider other courses of action. If you wish to restrain yourself prior to this, you may attempt another Psychology Test at the end of each round after the first. » — `CRB 041 l.37`

> « You are consumed with hatred toward your foes. You develop *Hatred* for a group. When encountering the subject of your Hatred, you must attempt a Psychology Test or immediately attempt to destroy the hated group by the fastest and most deadly means possible. You gain +1 SL on all Melee and Ranged Tests against the specified group, and are immune to Intimidate and *Fear* (but not *Terror*) caused by them. » — `CRB 021 l.310`

> « Your prayers instil your chosen allies with a burning hatred for the enemies of Sigmar. Allied characters gain *Hatred* (see page 184) towards orcs, goblins, undead, and any associated with Chaos. After slaying such a foe, *Hatred* grants +2 SL to combat Tests instead of +1 SL. » — `CRB 067 l.358`

**Voir aussi** :

- [PSYCHOLOGY TEST — le Test de Psychologie (Cool)](#psychology-test--le-test-de-psychologie-cool)
- [Animosity (Target) — l'inimitié](#animosity-target--linimitié)
- [Fear (Rating) — la Peur](#fear-rating--la-peur)
- [Terror (Rating) — la Terreur](#terror-rating--la-terreur) — non couverte par l'immunité
- [Talents — ce qui immunise contre la Psychologie ou la modifie](#talents--ce-qui-immunise-contre-la-psychologie-ou-la-modifie)
- aire `social` (fiche à extraire) — Intimidate

**Implémente :** [État calculé](../implemente.generated.md#5epsychologiesilence-raw-fastest-and-most-deadly-means)

---

## Terror (Rating) — la Terreur

### Règle

#### Peur et Terreur › Terreur

1. **À la première rencontre**, fais un Test de Psychologie, sauf face à un allié connu. (CRB 041 l.43)
2. **Raté** : gagne autant d'États *Brisé* que l'Indice de Terreur, plus 1 par DR négatif après le premier. (CRB 041 l.43)
3. **Réussi** : aucune Terreur ne t'affecte plus de toute la rencontre. (CRB 041 l.43)
4. **Ensuite, la créature te fait Peur**, avec le même Indice. (CRB 041 l.45)

**Plusieurs sources de Terreur** : un seul Test, contre l'Indice le plus haut. (CRB 041 l.43)

### Preuves

La *Terror* est une terreur glaçante que provoquent certaines créatures (`CRB 041 l.43`) :

- **déclenchement** : **la première** rencontre d'une créature causant la *Terror*, **sauf allié connu** ; un Psychology Test **simple** (pas étendu) ;
- **réussite** : aucun autre effet d'**aucune** *Terror* pour le reste de la rencontre ;
- **échec** : autant de Conditions *Broken* que le **Terror Rating**, **plus une par SL négatif après le premier** ;
- **sources multiples** : le Test se fait contre le **plus haut** Terror Rating (`CRB 041 l.43`).

**Ensuite, quel que soit le résultat**, la créature cause la *Fear*, de **Fear Rating égal à son Terror Rating** (`CRB 041 l.45`) — la *Fear* suit alors sa propre règle (topic [Fear](#fear-rating--la-peur)).

La Condition *Broken* (fuite obligatoire, -1 SL, ralliement par Cool Test hors mêlée) vit à la fiche [`etats`](etats.md) (`CRB 042 l.65-69`) ; la fuite (*Fleeing*), « often involuntary, caused by *Terror* (page 184) », à l'aire `combat` (`CRB 035 l.53-57`, fiche à extraire). *Hatred* n'immunise **pas** contre la *Terror* (`CRB 041 l.39`).

Sources hors du chapitre : *Creature Trait* **Terror (Rating)** (`CRB 115 l.322-324`, aire `bestiaire`) ; Spell *Terrifying* — « You gain the *Terror 1* Creature Trait (see page 362). » (`CRB 070 l.579`, aire `magie`) ; Lore of Slaanesh, +2 SL pour résister à la *Terror* (`CRB 074 l.39`) ; Talent *Stout-hearted*, une Condition *Broken* de moins la première fois dans une rencontre (`CRB 021 l.622-624`, aire `talents`).

### Écart RAW — Broken : « after the first » (Psychology) contre « for each negative SL » (Creature Trait)

Le chapitre ajoute une Condition *Broken* par SL négatif **après le premier** ; le *Creature Trait* en ajoute une par SL négatif, **sans** exclure le premier. Pour un même échec à -3 SL contre une *Terror 2*, le chapitre donne 2 + 2 = 4 *Broken*, le Trait 2 + 3 = 5 (calcul de lecture, pas exemple du livre).

> « If you fail, you receive a number of *Broken* Conditions equal to the creature's *Terror* Rating, plus one more for every negative SL after the first. » — `CRB 041 l.43`

> « On a failure, opponents gain *Broken* Conditions equal to the *Terror* Rating, plus 1 for each negative SL. » — `CRB 115 l.324`

### Silence RAW — l'échec à 0 SL

Un échec peut se lire à **0 SL** (*Marginal Failure*, topic [ROLL DICE](tests.md#roll-dice--le-d100-et-le-calcul-du-success-level-sl)) ; aucun des deux textes ne traite ce cas autrement que par le Rating seul. Le livre ne dit pas non plus si la *Fear* qui suit (`CRB 041 l.45`) est résistée par un nouvel Extended Test **dans la même rencontre**, alors qu'une réussite au Test de *Terror* écarte « no further effects of any *Terror* » (`CRB 041 l.43`).

**Sources RAW** :
- `CRB 041 l.41-43` — **Terror (Rating)** : Psychology Test à la première rencontre, réussite valable pour la rencontre, *Broken* = Rating + SL négatifs après le premier, sources multiples
- `CRB 041 l.45` — la créature cause ensuite la *Fear* au même Rating
- `CRB 115 l.322-324` — *Creature Trait* **Terror (Rating)** — aire `bestiaire`
- `CRB 042 l.65-69` — Condition *Broken* — aire `etats`
- `CRB 035 l.53-57` — *Fleeing* causée par la *Terror* — aire `combat`
- `CRB 070 l.573-579` — Spell *Terrifying* — aire `magie`
- `CRB 074 l.39` — Lore of Slaanesh — aire `magie`
- `CRB 021 l.622-624` — Talent *Stout-hearted* — aire `talents`

> « Some creatures are so profoundly unsettling as to provoke a dire, bone-chilling terror in their foes. When you first encounter a creature causing *Terror*, make a Psychology Test unless they are a known ally. If you pass, you suffer no further effects of any *Terror* for the rest of the encounter. If you fail, you receive a number of *Broken* Conditions equal to the creature's *Terror* Rating, plus one more for every negative SL after the first. When encountering multiple sources of *Terror*, this test is made against the highest *Terror* Rating among them. » — `CRB 041 l.43`

> « After resolving the Psychology Test, the creature causes *Fear*, with a *Fear* Rating equal to their *Terror* Rating. » — `CRB 041 l.45`

> « The creature supernaturally causes bone-chilling *Terror*. When first encountering the creature, opponents must make a Psychology Test (page 183). On a failure, opponents gain *Broken* Conditions equal to the *Terror* Rating, plus 1 for each negative SL. Regardless of the result, it also causes *Fear* (page 183) with an equal *Fear* Rating. » — `CRB 115 l.324`

> « If you cannot escape otherwise, you may Flee as your Move. Fleeing is often involuntary, caused by *Terror* (page 184) or magic, or may be your only option if you cannot Disengage. » — `CRB 035 l.55`

**Voir aussi** :

- [PSYCHOLOGY TEST — le Test de Psychologie (Cool)](#psychology-test--le-test-de-psychologie-cool)
- [Fear (Rating) — la Peur](#fear-rating--la-peur)
- [Hatred (Target) — la Haine](#hatred-target--la-haine)
- [OUTCOMES TABLE — lecture du SL final](tests.md#outcomes-table--lecture-du-sl-final)
- aire [`etats`](etats.md) — *Broken*
- aire [`combat`](combat.md) — *Fleeing*, `CRB 035`

**Implémente :** [État calculé](../implemente.generated.md#5epsychologiesilence-raw-l-echec-a-0-sl)

---

## Immune to Psychology — immunités et neutralisations

### Règle

#### Être immunisé › Créatures sans Peur

- ***Immunité Psychologique*** et ***Nuée*** : la créature ignore toute la Psychologie. (CRB 115 l.138, CRB 115 l.308)
- ***Belliqueux*** : elle ignore la Peur tant qu'elle a l'Élan. (CRB 115 l.19)

### Preuves

Le livre ouvre plusieurs voies pour **ignorer** tout ou partie de la Psychologie :

| Source | Portée | Aire |
|---|---|---|
| *Creature Trait* **Immune to Psychology** — `CRB 115 l.136-138` | « They ignore the Psychology rules (see page 183). » | `bestiaire` |
| *Creature Trait* **Swarm** — `CRB 115 l.306-308` | la nuée « ignores the Psychology rules (see page 183) » | `bestiaire` |
| *Frenzy* — `CRB 041 l.31` | immunité à **toute autre** Psychologie tant qu'on y est | topic [Frenzy](#frenzy--la-frénésie) |
| *Hatred* — `CRB 041 l.39` | *Intimidate* et *Fear* de l'ennemi haï, pas *Terror* | topic [Hatred](#hatred-target--la-haine) |
| *Creature Trait* **Belligerent** — `CRB 115 l.17-19` | *Fear*, tant qu'on a la Momentum | `bestiaire` |
| Talent *Fearless (Enemy)* — `CRB 021 l.256-258` | « fear » d'un groupe d'ennemis choisi | `talents` |
| *Clarity of Thought* (Spell) — `CRB 071 l.386-392` | ignore les modificateurs négatifs mentaux, « Psychologies » compris | `magie` |
| *Goodwill* (Spell) — `CRB 072 l.15-19` | *Animosity* et *Hatred* sans effet | `magie` |
| *Beacon of Righteous Virtue* (Miracle) — `CRB 067 l.308-314` | les alliés gagnent *Fearless (Everything)* | `religion` |
| *Balm to a Wounded Mind* (Miracle) — `CRB 067 l.270-274` | « All Psychology Traits are removed for the duration », puis sommeil jusqu'à l'aube (Cool Test **Challenging (+0 SL)** pour y résister si la cible ne le veut pas) | `religion` |
| *Treason of Tzeentch* (Spell) — `CRB 074 l.91` | « unless immune to that Psychology » : l'immunité à l'*Animosity* écarte les effets suivants du Spell | `magie` |

### Silence RAW — le Construct et la Fear

L'entrée **Construct** retire Intelligence, Willpower et Fellowship et règle le Test fondé sur la Willpower : « If it is ever called upon to Test based on Willpower, use Toughness instead. » (`CRB 115 l.70`). La Skill Cool, valeur du Psychology Test, est fondée sur la Willpower (`CRB 020 l.103`) : le Psychology Test d'un *Construct* se fait sur la **Toughness**.

Reste ouverte la portée de « It has no Intelligence, Willpower, or Fellowship Characteristics, and need never Test them. » (`CRB 115 l.70`) : la même phrase dit que le *Construct* n'a jamais à tester ces Characteristics, et la suivante règle le cas où il y est appelé ; le livre ne dit pas si un Psychology Test en fait partie. Le Miracle *Death Mask* va dans ce sens sans le trancher : les Undead ne sont pas immunisés contre **cette** *Fear* « regardless of any Talents, Traits (including *Construct*) » (`CRB 067 l.69`), alors que l'entrée **Construct** ne nomme ni la *Fear* ni la Psychologie.

**Lecture retenue** (#7422, valeur maison) : un Test d'Intelligence ou de Fellowship d'un *Construct* est réussi d'office, au DR d'un succès automatique (« achieving at least a Marginal Success », `CRB 024 l.39`), sauf si son profil imprime la Caractéristique ([Fenbeast](bestiaire.md#fenbeast)). Le Psychology Test reste un Test, sur la Toughness.

### Silence RAW — « fear » et « Everything » (Fearless)

*Fearless (Enemy)* immunise contre la *fear* d'un groupe d'ennemis choisi (`CRB 021 l.258`) : l'entrée ne dit pas si la *Terror* est couverte (le chapitre distingue les deux traits, `CRB 041 l.39`). Le livre emploie aussi *Fearless (Everything)* (*Mark of Chaos*, Slaanesh, `CRB 115 l.164` ; *Beacon of Righteous Virtue*, `CRB 067 l.314`), alors que l'entrée du Talent demande de choisir « any enemy group, such as Giants, Skeletons, or Trolls » (`CRB 021 l.258`).

**Sources RAW** :
- `CRB 115 l.136-138` — *Creature Trait* **Immune to Psychology** — aire `bestiaire`
- `CRB 115 l.306-308` — *Creature Trait* **Swarm** — aire `bestiaire`
- `CRB 115 l.17-19` — *Creature Trait* **Belligerent** — aire `bestiaire`
- `CRB 115 l.68-70` — *Creature Trait* **Construct** — aire `bestiaire`
- `CRB 041 l.31`, `l.39` — immunités de *Frenzy* et de *Hatred*
- `CRB 021 l.256-258` — Talent **Fearless (Enemy)** — aire `talents`
- `CRB 071 l.386-392`, `CRB 072 l.15-19`, `CRB 074 l.91` — Spells — aire `magie`
- `CRB 067 l.65-69`, `l.270-274`, `l.308-314` — Miracles — aire `religion`
- `CRB 115 l.164` — *Mark of Chaos*, Slaanesh : *Fearless (Everything)* — aire `bestiaire`

> « Whether brave, stupid, or just caught up in the moment, the creature is utterly stoic. They ignore the Psychology rules (see page 183). » — `CRB 115 l.138`

> « You are either brave or crazy enough that fear of certain enemies has become a distant memory. When you take this Talent, choose any enemy group, such as Giants, Skeletons, or Trolls. You are immune to fear from enemies in the chosen group. You may acquire this Talent more than once, choosing a new enemy group each time you do so. » — `CRB 021 l.258`

> « Morr works through you, piercing the Portal to make his presence known to your foes. Your visage takes on a cadaverous mien, and you gain *Fear*. Undead are not immune to this *Fear* regardless of any Talents, Traits (including *Construct*), or other effects. » — `CRB 067 l.69`

> « You calm your target's mind, allowing them to think clearly. The target ignores any negative modifiers to their mental processes, such as Conditions like *Stunned*, Mental Mutations, Psychologies, and so forth while the Spell is in effect. » — `CRB 071 l.392`

**Voir aussi** :

- [Frenzy — la Frénésie](#frenzy--la-frénésie)
- [Hatred (Target) — la Haine](#hatred-target--la-haine)
- [Fear (Rating) — la Peur](#fear-rating--la-peur)
- [Talents — ce qui immunise contre la Psychologie ou la modifie](#talents--ce-qui-immunise-contre-la-psychologie-ou-la-modifie)
- aire `bestiaire` — *Creature Traits*
- fiches [`magie`](magie.md), [`religion`](religion.md) — Spells et Miracles

**Implémente :** [État calculé](../implemente.generated.md#5epsychologiesilence-raw-fear-et-everything-fearless)

---

## Stupid — et les Creature Traits voisins de la Psychologie

**Stupid** n'est pas un trait psychologique du chapitre (`CRB 041 l.13-45` ne le nomme pas) et n'appelle pas de Psychology Test : c'est un *Creature Trait* de comportement (`CRB 115 l.302-304`) :

- la créature n'est pas dénuée de conscience de soi, donc **sans** le Trait *Bestial* ;
- **près d'alliés sans *Stupid***, ceux-ci la guident et **rien ne se passe** ;
- sinon, un **Easy (+4 SL) Intelligence** Test **au début de chaque Round**, ou elle devient très confuse et **perd son Move et son Action** pour ce Turn.

Le lien avec *Immune to Psychology* n'est que de description (« Whether brave, stupid, or just caught up in the moment », `CRB 115 l.138`) : ni l'une ni l'autre entrée ne fait de *Stupid* une immunité.

### Autres Creature Traits qui touchent la Cool, la Broken ou un comportement imposé

| *Creature Trait* | Effet | Réf |
|---|---|---|
| **Cold-blooded** | « They gain Advantage to Cool Tests. » ; la Condition *Surprised* n'est pas perdue la première fois | `CRB 115 l.60-62` |
| **Bestial** | fuit le feu, *Broken* si blessée par lui ; fuit au-delà de la moitié des Wounds, sauf cas qui la font entrer en *Frenzy* ; ignoré par *Trained* (**Broken**) | `CRB 115 l.21-23`, `l.338` |
| **Skittish** | « +3 *Broken* Conditions » face à des effets de magie spectaculaires ou à des bruits violents ; ignoré par *Trained* **Magic** (magie) et **War** (bruits) | `CRB 115 l.274-276`, `l.350`, `l.354` |
| **Hungry** | « **Average (+2 SL) Cool** » Test ou festoyer, perdant le prochain Move et Action | `CRB 115 l.132-134` |
| **Ghostly Howl** | « **Average (+2 SL) Cool** » Test ou *Broken* | `CRB 115 l.116-118` |
| **Territorial** | combat à mort pour son territoire ; condition de la *Frenzy* de *Bestial* | `CRB 115 l.318-320` |

Ces Tests de Cool **ne sont pas** nommés Psychology Tests par leur entrée ; la fiche ne les assimile pas.

### Silence RAW — « near any allies »

*Stupid* ne chiffre pas la distance de « near any allies without the *Stupid* Trait » (`CRB 115 l.304`).

**Sources RAW** :
- `CRB 115 l.302-304` — *Creature Trait* **Stupid** — aire `bestiaire`
- `CRB 115 l.136-138` — *Immune to Psychology* (mention « stupid ») — aire `bestiaire`
- `CRB 115 l.60-62`, `l.21-23`, `l.274-276`, `l.350`, `l.354`, `l.132-134`, `l.116-118`, `l.318-320` — *Creature Traits* voisins — aire `bestiaire`

> « While not devoid of self-awareness (and so lacking the *Bestial* Trait), the creature is stupid. If they are near any allies without the *Stupid* Trait, they guide them and nothing happens. Otherwise, they must pass an **Easy (+4 SL) Intelligence** Test at the start of each Round or become very confused. Should this occur, they will drool, perhaps sitting down or picking their nose, doing little of use, losing both their Move and Action for that Turn. » — `CRB 115 l.304`

> « The creature is cold-blooded and slow to react. They gain Advantage to Cool Tests. If they gain the *Surprised* Condition, this Condition is not lost the first time it should be (typically at the end of the Round or if they are attacked). » — `CRB 115 l.62`

> « The creature is scared by spectacular visible effects of magic or noises such as thunderclaps or explosions. If such occurs, they receive +3 *Broken* Conditions. » — `CRB 115 l.276`

**Voir aussi** :

- [Immune to Psychology — immunités et neutralisations](#immune-to-psychology--immunités-et-neutralisations)
- [Frenzy — la Frénésie](#frenzy--la-frénésie) — *Bestial* et *Territorial*
- [DIFFICULTY AND CHARACTER MODIFIERS — DIFFICULTY TABLE](tests.md#difficulty-and-character-modifiers--difficulty-table)
- aire `bestiaire` — *Creature Traits*
- aire [`etats`](etats.md) — *Broken*, *Surprised*

**Implémente :** [État calculé](../implemente.generated.md#5epsychologiesilence-raw-near-any-allies)

---

## Talents — ce qui immunise contre la Psychologie ou la modifie

### Règle

#### Être immunisé › Les Talents qui comptent

- ***Sans peur*** : le groupe d'ennemis que tu choisis ne te fait plus peur. (CRB 021 l.258)
- ***Cœur vaillant*** : la première fois que tu gagnes des États Brisé dans une rencontre, tu en gagnes 1 de moins. (CRB 021 l.624)
- ***Inébranlable*** : pas de Test contre l'État Brisé quand on te tire dessus à la Poudre noire. (CRB 021 l.708)
- ***Seigneur de guerre*** : les alliés que tu commandes au combat résistent à la Peur avec ton Commandement au lieu de leur Calme. (CRB 021 l.720)
- ***Frénésie*** : tu entres en Frénésie avec un Test de Force Mentale. (CRB 021 l.286)
- ***Contrôle de la Frénésie*** : si autre chose te permet d'entrer en Frénésie, tu y entres sans Test. Tu n'es pas Exténué quand elle finit. (CRB 021 l.59)
- ***Flagellant*** : si autre chose te permet d'entrer en Frénésie, tu peux y entrer sans Test à chaque Blessure. (CRB 021 l.274)
- ***Effrayant*** : tu inspires la Peur, avec un Indice de 1, ou 2 si tu es Grand. (CRB 021 l.290)
- ***Haine*** : tu hais un groupe de ton choix. (CRB 021 l.310)

### Preuves

Relevé des Talents de `CRB 021` qui donnent un trait psychologique, en immunisent ou en changent la résolution. La règle de chaque Talent vit à l'aire `talents` (fiche à extraire) ; seule la part psychologique est relevée ici, avec sa ligne.

| Talent | Ligne | Part psychologique | Topic |
|---|---|---|---|
| *Battle Rage* | `CRB 021 l.57-59` | entrée en *Frenzy* sans Test si une autre capacité la permet ; pas de *Fatigued* à la sortie | [Frenzy](#frenzy--la-frénésie) |
| *Fearless (Enemy)* | `CRB 021 l.256-258` | « immune to fear from enemies in the chosen group » | [Immune to Psychology](#immune-to-psychology--immunités-et-neutralisations) |
| *Flagellant* | `CRB 021 l.272-274` | entrée en *Frenzy* sans Test à chaque Wound subie, si une autre capacité la permet | [Frenzy](#frenzy--la-frénésie) |
| *Frenzy* | `CRB 021 l.284-286` | Willpower Test réussi → *Frenzy* | [Frenzy](#frenzy--la-frénésie) |
| *Frightening* | `CRB 021 l.288-290` | *Fear* Trait de Rating 1, ou 2 si Large | [Fear](#fear-rating--la-peur) |
| *Hatred (Group)* | `CRB 021 l.308-312` | *Hatred* pour un groupe | [Hatred](#hatred-target--la-haine) |
| *Stout-hearted* | `CRB 021 l.622-624` | une Condition *Broken* de moins, la première fois dans une rencontre | [Terror](#terror-rating--la-terreur) |
| *Unshakeable* | `CRB 021 l.706-708` | pas de Test pour résister à la *Broken* quand on est visé par une arme *Blackpowder* (Psychology Test de `CRB 086 l.208`) | [PSYCHOLOGY TEST](#psychology-test--le-test-de-psychologie-cool) |
| *War Leader* | `CRB 021 l.718-720` | les alliés influencés par Leadership en bataille résistent à la *Fear* avec la Leadership du porteur au lieu de leur Cool | [Fear](#fear-rating--la-peur) |

**Voisins sans effet psychologique écrit** — à ne pas confondre :

- *Holy Hatred* (`CRB 021 l.314-316`) : +2 Wounds par Miracle, aucun lien avec la *Hatred* ;
- *Coolheaded* (`CRB 021 l.155-157`) : +5 Willpower, Characteristic de la Skill Cool (`CRB 020 l.103`) ;
- *Iron Will* (`CRB 021 l.364-366`) : Advantage aux Cool Tests pour résister à l'influence d'autrui, « be it through a Fellowship Test or magical means » — l'entrée ne nomme pas la Psychologie ;
- *Resolute* (`CRB 021 l.516-518`) : Cool Test pour garder la Momentum en recevant une Condition ;
- *Flee!* (`CRB 021 l.276-278`) : pas de *Broken* en choisissant de fuir.

**Sources RAW** :
- `CRB 021 l.57-59`, `l.256-258`, `l.272-274`, `l.284-286`, `l.288-290`, `l.308-312`, `l.622-624`, `l.706-708`, `l.718-720` — Talents à part psychologique — aire `talents`
- `CRB 021 l.155-157`, `l.276-278`, `l.314-316`, `l.364-366`, `l.516-518` — voisins sans effet psychologique écrit — aire `talents`

> « You are always on the edge of self-control, ready to slip into a violent *Frenzy* at any moment (see page 184). If another ability would allow you to enter a state of *Frenzy*, you may do so without making a Test. Furthermore, when you exit the *Frenzy*  state, you do not incur a *Fatigued* Condition. » — `CRB 021 l.59`

> « No matter how bad things get, you always seem to come back for more. The first time in an encounter you gain one or more *Broken* Conditions, you gain one less. » — `CRB 021 l.624`

> « You are a jaded veteran who has survived more than one hail of shots from blackpowder weapons. You do not need to Test to resist a *Broken* Condition if shot at by a *Blackpowder* weapon. » — `CRB 021 l.708`

> « Your stern gaze and inspiring words motivate your soldiers to fight on to the end. All allies you influence with Leadership during battle (see page 169) may use your Leadership rather than their Cool to resist *Fear* until the end of the battle. The effect ends if you die, or while you are subject to *Broken*, *Unconscious*, or *Fear* Conditions. » — `CRB 021 l.720`

**Voir aussi** :

- [Fear (Rating) — la Peur](#fear-rating--la-peur)
- [Frenzy — la Frénésie](#frenzy--la-frénésie)
- [Hatred (Target) — la Haine](#hatred-target--la-haine)
- [Immune to Psychology — immunités et neutralisations](#immune-to-psychology--immunités-et-neutralisations)
- aire `talents` (fiche à extraire) — `CRB 021`
- [Carrières](carrieres.md) — Talents de carrière (*Fearless*, *Frenzy*, *Hatred*, *War Leader*…)

**Implémente :** [État calculé](../implemente.generated.md#5epsychologietalents-ce-qui-immunise-contre-la-psychologie-ou-la-modifie)
