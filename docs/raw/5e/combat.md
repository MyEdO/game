# Atlas RAW — Combat

> Référentiel **autosuffisant** des règles du cœur **5e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> ⚠️ Agent-généré + vérifié (passe adversariale, ticket #6137) ; chaque citation est recopiée de `Source/` et vérifiée par script contre le texte. Le champ
> **Implémente** est un lien manuscrit vers le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

Cette fiche couvre, en entier, les cinq chapitres de combat du livre de base 5e (CRB, VO) : `033 - Combat.md`, `034 - Taking Your Turn.md`, `035 - Moving in Combat.md`, `036 - Attacking.md` et `037 - Momentum.md` — ce dernier porte aussi **Leadership in Combat**, **Intimidate in Combat** et **Non-Combat Damage**. Les mécaniques que ces chapitres invoquent sans les définir vivent à leur aire : Critical Wounds et mort (aire `traumatisme`, `CRB 038`, [`traumatisme.md`](traumatisme.md)), Conditions (aire `etats`, `CRB 042`, [`etats.md`](etats.md)), *Fear* et *Terror* (aire `psychologie`, `CRB 041`, [`psychologie.md`](psychologie.md)), Weapon Qualities, Flaws, Reach et bandes de portée ([`equipement.md`](equipement.md), `CRB 086`), Opposed Tests, Advantage/Disadvantage et double hors combat ([`tests.md`](tests.md)).

## Sommaire

- [COMBAT — Timing, Combat Summary et Rounds](#combat--timing-combat-summary-et-rounds)
- [Combat Initiative Order — l'ordre d'Initiative](#combat-initiative-order--lordre-dinitiative)
- [Surprise — l'embuscade](#surprise--lembuscade)
- [TAKING YOUR TURN — Move, Action et Free Actions](#taking-your-turn--move-action-et-free-actions)
- [MOVING IN COMBAT — MOVEMENT TABLE et Sprinting](#moving-in-combat--movement-table-et-sprinting)
- [ENGAGED — Charging, Disengaging et Fleeing](#engaged--charging-disengaging-et-fleeing)
- [ATTACKING — les quatre étapes de l'attaque](#attacking--les-quatre-étapes-de-lattaque)
- [DAMAGING WEAPONS AND ARMOUR — armes et armures endommagées](#damaging-weapons-and-armour--armes-et-armures-endommagées)
- [Critical Hits and Fumbles — OOPS! TABLE et Misfires](#critical-hits-and-fumbles--oops-table-et-misfires)
- [Ranged Combat — opposition au tir, Weapon Groups et Reach](#ranged-combat--opposition-au-tir-weapon-groups-et-reach)
- [Reload — le rechargement, Repeater et Rapid Reload](#reload--le-rechargement-repeater-et-rapid-reload)
- [Combat Modifiers — tables de modificateurs, Aimed Shots et Called Shots](#combat-modifiers--tables-de-modificateurs-aimed-shots-et-called-shots)
- [Helpless Targets — les cibles sans défense](#helpless-targets--les-cibles-sans-défense)
- [Outnumbering — Outnumbering et Surrounded](#outnumbering--outnumbering-et-surrounded)
- [Shooting into a Group — tirer dans un groupe ou dans une mêlée](#shooting-into-a-group--tirer-dans-un-groupe-ou-dans-une-mêlée)
- [Two-weapon Fighting — le combat à deux armes](#two-weapon-fighting--le-combat-à-deux-armes)
- [Unarmed Combat — Grappling et attaques Undamaging](#unarmed-combat--grappling-et-attaques-undamaging)
- [Mounted Combat — le combat monté](#mounted-combat--le-combat-monté)
- [Scatter — la déviation](#scatter--la-déviation)
- [MOMENTUM — gagner, perdre et dépenser le Momentum](#momentum--gagner-perdre-et-dépenser-le-momentum)
- [Advantage and Disadvantage in combat — inventaire des sources](#advantage-and-disadvantage-in-combat--inventaire-des-sources)
- [Leadership in Combat — ordres, ralliement et transfert de Momentum](#leadership-in-combat--ordres-ralliement-et-transfert-de-momentum)
- [Intimidate in Combat — l'intimidation](#intimidate-in-combat--lintimidation)
- [Non-Combat Damage — Falling, Drowning](#non-combat-damage--falling-drowning)
- [Exposure, Thirst and Starvation — exposition, soif et faim](#exposure-thirst-and-starvation--exposition-soif-et-faim)

---

## COMBAT — Timing, Combat Summary et Rounds

### Règle

#### Un combat › Le déroulement

1. **Qui est surpris ?** Le MJ le décide, en général au premier Round seulement. (CRB 033 l.21)
2. **Le Round commence** : ce qui arrive « au début du Round » arrive maintenant. (CRB 033 l.22)
3. **Chacun joue son Tour**, dans l'ordre d'Initiative : un Mouvement et une Action. (CRB 033 l.23)
4. **Le Round finit** quand tous ont joué : ce qui arrive « à la fin du Round » arrive maintenant. (CRB 033 l.24)
5. **Un nouveau Round commence**, sans surprise cette fois, jusqu'à ce qu'un camp fuie ou soit vaincu. (CRB 033 l.19, CRB 033 l.25)

**Un Round** dure quelques secondes. Le MJ peut en décider autrement. (CRB 033 l.13)

#### Un combat › Hors combat

**Le MJ peut compter en Rounds** quand le temps presse, ou pour que chacun puisse agir, par exemple pendant un Test étendu. (CRB 033 l.43)

### Preuves

Le combat utilise **les mêmes règles de base** que le reste du jeu, mais les actions s'y résolvent **moment par moment** : le minutage et d'autres facteurs y comptent davantage, d'où un jeu de règles plus structuré (`CRB 033 l.7`). Le combat commence quand la diplomatie échoue, n'est jamais tentée ou n'est pas comprise (`CRB 033 l.5`).

### Timing — Round, Turn, Initiative Order

Le temps du combat se découpe en trois unités (`CRB 033 l.11-15`) :

- **Round** : le temps qu'il faut à **tous** les personnages pour tenter un Test et se mettre en position ; normalement quelques secondes, le GM pouvant en fixer la durée exacte si nécessaire (`CRB 033 l.13`).
- **Turn** : pendant un Round, chaque combattant a un Turn pour accomplir **une Action et un Move** (`CRB 033 l.14`).
- **Initiative Order** : chaque combattant joue en général son Turn dans l'ordre de **Combat Initiative**, du plus haut au plus bas (`CRB 033 l.15`) ; cet ordre est tiré au d10 au début du combat (topic suivant, `CRB 033 l.29`).

### Combat Summary — la boucle du combat

Le combat suit ces étapes **jusqu'à ce qu'un camp fuie ou soit vaincu** (`CRB 033 l.19`) :

1. **Surprise** : le GM détermine si des personnages sont *Surprised* ; normalement au premier Round seulement (`CRB 033 l.21`) ;
2. **début du Round** : ce que les règles placent au début du Round se résout ici (`CRB 033 l.22`) ;
3. **chacun joue son Turn**, dans l'ordre de Combat Initiative, la plus haute d'abord : normalement un Move et une Action (`CRB 033 l.23`) ;
4. **fin du Round**, quand tous ont joué : ce que les règles placent à la fin du Round se résout ici (`CRB 033 l.24`) ;
5. on **répète les étapes 2 à 5** jusqu'à l'issue du combat (`CRB 033 l.25`).

> « - 1. **Determine Surprise:** The GM determines if any Characters are *Surprised*. This normally only happens in the first Round of combat.
> - 2. **Round Begins:** If the rules call for something to happen at the start of the Round, it happens now.
> - 3. **Characters Take Turns:** Each combatant takes a Turn in Combat Initiative order, starting with the highest *Initiative*. Each Character can normally perform a Move and an Action on their Turn (see page 162).
> - 4. **Round Ends:** The Round ends when all combatants have taken a Turn. If the rules call for something to happen at the end of the Round, it happens now.
> - 5. **Repeat Steps 2–5 As Required:** Continue to play through Rounds until the combat is resolved. » — `CRB 033 l.21-25`

Deux points structurels :

- la **Surprise** n'est déterminée qu'à l'étape 1, qui n'est pas répétée : la boucle reprend à l'étape 2 (`CRB 033 l.25`) ;
- les étapes 2 et 4 sont des **points d'accroche** : tout ce que les règles placent au début ou à la fin du Round s'y résout (`CRB 033 l.22`, `CRB 033 l.24`). Exemples d'effets accrochés à la fin du Round, portés par leur aire : jet de Cool contre *Broken*, jet d'Endurance contre *Stunned*, perte de *Surprised* (aire `etats`, `CRB 042 l.69`, `CRB 042 l.117`, `CRB 042 l.127`).

### ROUNDS OUTSIDE COMBAT — les Rounds hors combat

Hors combat, les actions **n'ont en général pas besoin** d'être résolues en Rounds ; le GM peut néanmoins les employer quand le minutage compte ou pour garantir à chacun l'occasion d'agir, par exemple pendant un Extended Test (`CRB 033 l.43` ; Extended Tests : [`tests.md`](tests.md#extended-tests--les-tests-étendus)).

### Silence RAW — la fin du combat

La boucle s'arrête quand « one side flees or is defeated » (`CRB 033 l.19`) ou « until the combat is resolved » (`CRB 033 l.25`). Le livre ne définit ni « defeated » ni le moment exact où un combat est « resolved » ; or cette borne déclenche la perte du Momentum (« You also lose any Momentum when combat ends, or there is otherwise a pause in fighting » — `CRB 037 l.17`). Silence RAW, non tranché ici.

**Sources RAW** :
- `CRB 033 l.5-7` — ouverture du chapitre : le combat suit les règles de base, résolues moment par moment, sous une structure plus stricte
- `CRB 033 l.11-15` — **Timing** : Round, Turn (une Action et un Move), Initiative Order
- `CRB 033 l.19-25` — **Combat Summary** : cinq étapes, la Surprise à l'étape 1, boucle des étapes 2 à 5 jusqu'à résolution
- `CRB 033 l.43` — **ROUNDS OUTSIDE COMBAT** : Rounds employés hors combat à la discrétion du GM
- `CRB 037 l.17` — la fin du combat fait perdre le Momentum (topic MOMENTUM)

> « Combat uses the same core rules as the rest of the game, but actions are resolved moment by moment. Timing and a host of other factors become more important, so combat follows a more structured set of rules. » — `CRB 033 l.7`

> « - **Rounds:** A Round is enough time for all Characters to attempt a Test and move into position. It is normally just a few seconds, the GM can decide exactly how long if necessary.
> - **Turns:** During a Round, each combatant has a Turn to perform an Action and a Move.
> - **Initiative Order:** Each combatant usually takes their Turn in Combat Initiative order, from highest to lowest. » — `CRB 033 l.13-15`

> « Outside combat, actions do not usually need to be resolved in Rounds. The GM may use them whenever timing matters or to ensure everyone has a chance to act, however, such as during an Extended Test (page 131). » — `CRB 033 l.43`

**Voir aussi** :

- [Combat Initiative Order — l'ordre d'Initiative](#combat-initiative-order--lordre-dinitiative)
- [Surprise — l'embuscade](#surprise--lembuscade)
- [TAKING YOUR TURN — Move, Action et Free Actions](#taking-your-turn--move-action-et-free-actions)
- [MOMENTUM — gagner, perdre et dépenser le Momentum](#momentum--gagner-perdre-et-dépenser-le-momentum) — perte du Momentum à la fin du combat
- [EXTENDED TESTS — les Tests étendus](tests.md#extended-tests--les-tests-étendus)
- [CONDITIONS — règles générales : durée, Momentum, cumul et liste fermée](etats.md#conditions--règles-générales--durée-momentum-cumul-et-liste-fermée) — effets de début et de fin de Round des Conditions (`CRB 042`)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatsilence-raw-la-fin-du-combat)

---

## Combat Initiative Order — l'ordre d'Initiative

### Règle

#### Un combat › Qui joue en premier

1. **Au début du combat, lance 1d10 + ton Bonus d'Initiative.** Le MJ peut lancer une fois pour plusieurs PNJ. (CRB 033 l.29)
2. **Le plus haut résultat joue d'abord.** L'ordre reste le même à chaque Round. (CRB 033 l.29)
3. **À égalité** : la plus haute Initiative. Encore à égalité : un Test opposé d'Initiative, et le vainqueur choisit qui commence. (CRB 033 l.29)

**Certains Talents** changent cet ordre. (CRB 033 l.29)

### Preuves

L'ordre de jeu est tiré **une fois, au début du combat** (`CRB 033 l.29`) :

1. chaque combattant lance **1d10 + son Initiative Bonus** ; le GM peut lancer pour plusieurs PNJ, voire tous, d'un seul jet ;
2. les plus hauts résultats agissent avant les plus bas ;
3. **égalité de Combat Initiative** → agit d'abord celui qui a la plus haute **Initiative** (la Characteristic) ;
4. **égalité d'Initiative aussi** → un **Opposed Initiative Test**, dont le vainqueur choisit qui agit en premier (Opposed Tests : [`tests.md`](tests.md#opposed-tests--les-tests-opposés)) ;
5. certains Talents modifient l'ordre d'Initiative (aire `talents`, fiche à extraire).

L'ordre ainsi tiré n'est pas retiré à chaque Round : le texte le fixe au début du combat (`CRB 033 l.29`). Un effet, ailleurs dans le chapitre, le bouscule : l'entrée 3–4 de l'**OOPS! TABLE** fait agir en dernier au Round suivant, quels que soient l'ordre d'Initiative, les Talents et les règles spéciales (`CRB 036 l.87`).

**L'exemple du livre** (`CRB 033 l.31-33`) déroule les deux départages : Tollich (*Initiative* 38, Initiative Bonus 3, jet 5 → 8) et Perdita (*Initiative* 43, Initiative Bonus 4, jet 6 → 10) ; les cultistes (*Initiative* 35) reçoivent un seul jet de groupe, 8. Perdita agit la première ; Tollich et les cultistes sont à égalité à 8, et Tollich passe devant grâce à sa plus haute *Initiative* (38 contre 35).

**Sources RAW** :
- `CRB 033 l.29` — **Combat Initiative Order** : 1d10 + Initiative Bonus au début du combat, jet groupé possible pour les PNJ, départage à l'Initiative puis par Opposed Initiative Test, Talents modificateurs
- `CRB 033 l.31-33` — exemple Tollich, Perdita et les cultistes
- `CRB 036 l.87` — **OOPS! TABLE**, 3–4 : agir en dernier au Round suivant, quel que soit l'ordre (topic Critical Hits and Fumbles)

> « Combatants take their Turns in Combat Initiative order. This is determined at the start of any combat by rolling a d10 and adding the character's Initiative Bonus — the GM may choose to roll for several or all NPCs at once. Those with higher results act before those with lower results. If two or more combatants have the same Combat Initiative, the one with the higher Initiative acts first. If they also have the same Initiative, they make an Opposed Initiative Test, with the winner choosing who acts first. Some Talents can modify Initiative order (see **Chapter 4: Skills and Talents**). » — `CRB 033 l.29`

> « *The cultists all have an Initiative of 35. The GM rolls for all of them at once, with a final result of 8. Perdita's result of 10 means she acts first, but Tollich and the cultists both have a result of 8. However, as Tollich has the higher Initiative score (38 vs 35), he acts before the cultsists.* » — `CRB 033 l.33` (« cultsists » est la graphie du livre)

**Voir aussi** :

- [COMBAT — Timing, Combat Summary et Rounds](#combat--timing-combat-summary-et-rounds)
- [Critical Hits and Fumbles — OOPS! TABLE et Misfires](#critical-hits-and-fumbles--oops-table-et-misfires) — entrée 3–4
- [OPPOSED TESTS — les Tests opposés](tests.md#opposed-tests--les-tests-opposés)
- aire `talents` (fiche à extraire) — Talents qui modifient l'ordre d'Initiative

**Implémente :** [État calculé](../implemente.generated.md#5ecombatcombat-initiative-order-l-ordre-d-initiative)

---

## Surprise — l'embuscade

### Règle

#### La Surprise › Surprendre l'ennemi

**En te cachant**, en venant d'où il ne t'attend pas, pendant une distraction, ou en attaquant d'un coup un ennemi qui ne se méfie pas. Le MJ a le dernier mot. (CRB 033 l.37)

#### La Surprise › Repérer l'embuscade

1. **S'il y a une chance de la voir**, faites un Test opposé de Discrétion et de Perception : en général, la pire Discrétion de l'embuscade contre la meilleure Perception d'en face. (CRB 033 l.39)
2. **Si l'embuscade gagne**, chaque adversaire est *Surpris*. (CRB 033 l.39)

**Le Talent *Vigilance*** donne un Test de Perception Intermédiaire (+0 DR) pour l'éviter. Si le MJ accordait déjà un Test, il est réussi d'office. (CRB 021 l.133)

### Preuves

Prendre l'ennemi au dépourvu donne un avantage décisif. La Surprise peut s'obtenir en se cachant, en approchant par une direction inattendue, en exploitant une diversion, en attaquant soudain des adversaires imprudents, ou par un plan astucieux ; **le GM a le dernier mot** sur sa possibilité (`CRB 033 l.37`).

**Procédure** (`CRB 033 l.39`) :

- s'il existe une chance que les embusqués soient **détectés**, on fait un **Opposed Stealth/Perception Test**, en général entre **la pire Stealth des embusqués** et **la meilleure Perception de leurs adversaires** ;
- si les embusqués l'emportent, **chaque adversaire gagne la Condition *Surprised*** (effets : aire `etats`, `CRB 042 l.121-127`) ;
- sinon, le combat commence normalement.

La Surprise se détermine à la première étape du **Combat Summary** et n'arrive normalement qu'au premier Round (`CRB 033 l.21`). Le Talent *Combat Aware* permet un **Challenging (+0 SL) Perception** Test pour éviter la Condition *Surprised* (aire `talents`, fiche à extraire, `CRB 021 l.133`). Les modificateurs d'attaque contre une cible *Surprised* sont au topic [Combat Modifiers — tables de modificateurs, Aimed Shots et Called Shots](#combat-modifiers--tables-de-modificateurs-aimed-shots-et-called-shots), qui porte aussi l'écart avec le texte de la Condition.

### Laissé au GM — la Surprise sans chance de détection

Le livre ne donne ce Test que si les attaquants embusqués risquent d'être repérés (`CRB 033 l.39`). Sans ce risque, le GM décide seul de la Surprise (`CRB 033 l.37`).

**Sources RAW** :
- `CRB 033 l.37` — sources de Surprise ; le GM a le dernier mot
- `CRB 033 l.39` — Opposed Stealth/Perception Test (pire Stealth des embusqués contre meilleure Perception adverse) ; victoire → chaque adversaire gagne *Surprised*
- `CRB 033 l.21` — étape 1 du Combat Summary, en principe au seul premier Round
- `CRB 042 l.121-127` — Condition *Surprised* (aire `etats`)

> « Catching your enemies unawares can give you a decisive advantage. Characters might achieve Surprise by hiding, approaching from an unexpected direction, exploiting a distraction, or suddenly attacking unwary opponents. Clever plans may also catch the enemy off guard — the GM has the final say on the possibility of Surprise. » — `CRB 033 l.37`

> « If there is a chance the ambushers will be detected, make an Opposed Stealth/Perception Test, usually between the worst Stealth among the ambushers and the best Perception among their opponents. If the ambushers win, each opponent gains the *Surprised* Condition (page 187). Otherwise, combat begins normally. » — `CRB 033 l.39`

**Voir aussi** :

- [COMBAT — Timing, Combat Summary et Rounds](#combat--timing-combat-summary-et-rounds)
- [Combat Modifiers — tables de modificateurs, Aimed Shots et Called Shots](#combat-modifiers--tables-de-modificateurs-aimed-shots-et-called-shots) — cible *Surprised* ; écart +1 SL contre +2 SL
- [OPPOSED TESTS — les Tests opposés](tests.md#opposed-tests--les-tests-opposés)
- [Surprised — surpris](etats.md#surprised--surpris) (`CRB 042 l.121-127`)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatlaisse-au-gm-la-surprise-sans-chance-de-detection)

---

## TAKING YOUR TURN — Move, Action et Free Actions

### Règle

#### Ton Tour › Un Mouvement et une Action

- **Dans l'ordre que tu veux.** (CRB 034 l.9)
- **Tu peux te passer de l'un ou de l'autre**, mais il est perdu jusqu'au Round suivant. (CRB 034 l.9)
- **Une Action** : dis ce que tu fais. Le MJ dit s'il faut un Test. (CRB 034 l.23, CRB 034 l.25)
- **Un saut ou une escalade qui demande un Test** prend aussi ton Action. (CRB 034 l.17)

#### Ton Tour › Les actions gratuites

- **Crier, dégainer, boire une potion** : elles ne prennent pas ton Action. Le MJ décide de ce qui en est une. (CRB 034 l.37, CRB 034 l.39)
- **S'il faut un Test**, ce n'en est en général pas une. (CRB 034 l.39)
- **Autant que tu veux**, tant que ça reste raisonnable. (CRB 034 l.39)

#### Ton Tour › Sur la Défensive

**Prends ton Action et choisis une Compétence** pour te défendre : parer, esquiver, tenir une porte, contrer un sort. Tu as +2 DR aux Tests de défense avec elle, jusqu'au début de ton prochain Tour. (CRB 034 l.43, CRB 034 l.45)

### Preuves

**Ouverture du Turn.** Au début de ton Turn, le GM décrit la situation et répond à tes questions sur l'environnement ; une fois la situation connue, tu déclares ce que tu veux faire (`CRB 034 l.7`).

**Contenu du Turn** (`CRB 034 l.9`) :

- normalement **un Move et une Action**, **dans n'importe quel ordre** ; narrativement ils se produisent ensemble et peuvent se décrire comme une seule manœuvre ;
- on peut **renoncer** au Move ou à l'Action ; mais une fois le Turn fini, il faut attendre le Round suivant pour agir de nouveau.

Les descriptions vivantes sont encouragées, et le GM peut récompenser un bon roleplay (`CRB 034 l.11`) — consigne de table, sans valeur chiffrée.

### Move

Les distances exactes sont **en général sans importance** : le **Movement Attribute** sert de guide, et le GM dit si une destination est trop lointaine pour un seul Turn (`CRB 034 l.15`). Un mouvement **difficile** (escalade, `CRB 032 l.13-17` ; saut, [deplacement.md](deplacement.md#leaping--le-saut)) peut exiger un Skill Test ; dans ce cas il **consomme aussi l'Action** (`CRB 034 l.17`). Distances, charge, désengagement et fuite : topics [MOVING IN COMBAT — MOVEMENT TABLE et Sprinting](#moving-in-combat--movement-table-et-sprinting) et [ENGAGED — Charging, Disengaging et Fleeing](#engaged--charging-disengaging-et-fleeing) (`CRB 034 l.19`).

### Action

L'Action sert à **faire quelque chose** : attaquer, sauter de toit en toit, s'arrêter pour évaluer la situation ; ce qu'on peut tenter n'est limité que par l'imagination, les capacités du personnage, l'environnement et le jugement du GM (`CRB 034 l.23`). La procédure est celle de tout Test (`CRB 034 l.25`) : tu décris, **le GM décide si un Test est requis**, puis le résultat est narré par toi et le GM, ce qui clôt l'Action — même procédure que DESCRIBE ACTION, voir [MAKING A TEST](tests.md#making-a-test--déclenchement-et-procédure-du-test). Attaques : topic [ATTACKING — les quatre étapes de l'attaque](#attacking--les-quatre-étapes-de-lattaque) ; prières et magie : fiches [`religion`](religion.md), [`magie`](magie.md) ; usages de Skills et Talents en combat : aires `competences` et `talents` (fiches à extraire) (`CRB 034 l.27`).

**L'exemple du livre** (`CRB 034 l.29-33`) : Molli demande s'il y a un étage, le GM confirme un balcon ; elle y monte et pousse une table par-dessus la rambarde, **en utilisant son Move et son Action**. Le balcon est à portée d'un Turn ; basculer la table exige un **Average (+2 SL) Athletics** Test. Athletics 34, elle obtient 21, soit **–1 SL**, porté à **+1 SL** par le +2 SL de la Difficulty : elle réussit. Le GM décide que chacun en dessous doit réussir un **Opposed Dodge Test contre +3 SL** ou être frappé ; seule Salundra échoue. L'exemple montre qu'un effet d'Action non-attaque peut imposer aux cibles un Test opposé à un SL que fixe le GM ; ce +3 SL n'est pas le SL final de Molli (+1 SL), et l'exemple ne dit pas d'où le GM le tire.

### Free Actions

Certaines choses **n'utilisent pas l'Action** — crier un avertissement, dégainer une arme, boire une potion : ce sont des **Free Actions**, qui ne comptent pas dans la limite d'un Move et d'une Action par Round (`CRB 034 l.37`). Le **GM décide** de ce qui compte comme Free Action, avec une règle générale : **tout ce qui exige un Test est une Action**. Il n'y a **pas de limite stricte** au nombre de Free Actions par Round, mais le bon sens s'applique, et le GM est l'arbitre final (`CRB 034 l.39`).

Le livre crée lui-même des exceptions à la règle générale de `CRB 034 l.39` (tout Test est une Action) : le **Leadership** Test de ralliement et celui de transfert de Momentum se font en Free Action (`CRB 037 l.27`, `CRB 037 l.29`) ; le cavalier fait ses Ride Tests de Sprint, Leap ou Charge en Free Action (`CRB 036 l.239`). La règle générale reste donc un défaut que des règles nommées surchargent.

### On the Defensive

Comme Action, on **choisit une Skill à employer défensivement** : jusqu'au début de son prochain Turn, on gagne **+2 SL aux Tests défensifs** faits avec cette Skill (`CRB 034 l.43`). Exemples donnés : se préparer à esquiver ou parer, tenir une porte, apprêter Language (Magick) pour contrer des Spells hostiles, ou toute autre chose que le GM accepte (`CRB 034 l.45`).

**Sources RAW** :
- `CRB 034 l.7` — ouverture du Turn : le GM décrit, le joueur déclare
- `CRB 034 l.9` — un Move et une Action, dans n'importe quel ordre, abandon possible
- `CRB 034 l.11` — descriptions vivantes, récompense possible du roleplay
- `CRB 034 l.15-19` — **Move** : Movement Attribute comme guide, mouvement difficile = Skill Test qui consomme l'Action
- `CRB 034 l.23-27` — **Action** : décrire, le GM décide du Test, narration ; renvois Attacking, magie, prières, Skills
- `CRB 034 l.29-33` — exemple Molli et la table
- `CRB 034 l.37-39` — **Free Actions** : hors limite Move + Action, le GM décide, tout Test est une Action, pas de limite stricte
- `CRB 034 l.43-45` — **On the Defensive** : Skill défensive choisie, +2 SL aux Tests défensifs jusqu'au prochain Turn
- `CRB 037 l.27`, `CRB 037 l.29`, `CRB 036 l.239` — Tests faits en Free Action par règle nommée

> « On your Turn, you normally have one Move and one Action, which you can take in either order. Narratively, these happen together, so feel free to describe them as a single manoeuvre. You can also skip taking a Move or Action, though once your Turn ends you must wait until the next Round to act again. » — `CRB 034 l.9`

> « Difficult movement, such as climbing or jumping (page 156), may require a Skill Test. If so, it also uses your Action. » — `CRB 034 l.17`

> « Describe what you want to do. The GM decides whether a Test is required. The results are then narrated by you and the GM, ending your Action. » — `CRB 034 l.25`

> « *The balcony is close enough to reach in a single Turn, but heaving the table over the edge requires an Average (+2 SL) Athletics Test. Molli's Athletics is 34 and she rolls a 21, giving -1 SL, but with the +2 SL from the Difficulty she succeeds by +1 SL and the table crashes down!* » — `CRB 034 l.31`

> « Some things do not use your Action, such as shouting a warning, drawing a weapon, or drinking a potion. These are Free Actions and do not count towards your limit of a Move and an Action in a Round. » — `CRB 034 l.37`

> « The GM decides what counts as a Free Action, but as a general rule, anything that requires a Test is an Action. There is no strict limit to the number of Free Actions you can take in a Round, but common sense applies — you may shout a warning and quickly quaff a potion, but attempting to drink half a dozen dubious concoctions in a single round is not reasonable. The GM is the final arbiter of such questions. » — `CRB 034 l.39`

> « Sometimes it is better to prepare than act. As your Action, choose a Skill to use defensively. Until the start of your next Turn, you gain +2 SL on defensive Tests using that Skill. » — `CRB 034 l.43`

> « This might mean preparing to dodge or parry incoming attacks, holding a doorway, readying Language (Magick) to counter hostile Spells, or anything else you can think of and the GM agrees to. » — `CRB 034 l.45`

**Voir aussi** :

- [MOVING IN COMBAT — MOVEMENT TABLE et Sprinting](#moving-in-combat--movement-table-et-sprinting)
- [ENGAGED — Charging, Disengaging et Fleeing](#engaged--charging-disengaging-et-fleeing)
- [ATTACKING — les quatre étapes de l'attaque](#attacking--les-quatre-étapes-de-lattaque)
- [Leadership in Combat — ordres, ralliement et transfert de Momentum](#leadership-in-combat--ordres-ralliement-et-transfert-de-momentum) — Tests en Free Action
- [MAKING A TEST — déclenchement et procédure du Test](tests.md#making-a-test--déclenchement-et-procédure-du-test)
- [Leaping — le saut](deplacement.md#leaping--le-saut) et [Climbing — la vitesse sur une échelle](deplacement.md#climbing--la-vitesse-sur-une-échelle)
- [CASTING TEST — le Test d'incantation](magie.md#casting-test--le-test-dincantation)
- aires `competences`, `talents` (fiches à extraire)

**Implémente :** [État calculé](../implemente.generated.md#5ecombaton-the-defensive)

---

## MOVING IN COMBAT — MOVEMENT TABLE et Sprinting

### Règle

#### Se déplacer › La distance

**Avec ton Mouvement**, sans Test : (CRB 035 l.9)

| Mouvement | Marche | Course |
|---|---|---|
| 1 | 2 mètres | 4 mètres |
| 2 | 4 mètres | 8 mètres |
| 3 | 6 mètres | 12 mètres |
| 4 | 8 mètres | 16 mètres |
| 5 | 10 mètres | 20 mètres |
| 6 | 12 mètres | 24 mètres |
| 7 | 14 mètres | 28 mètres |
| 8 | 16 mètres | 32 mètres |
| 9 | 18 mètres | 36 mètres |
| 10 | 20 mètres | 40 mètres |

(CRB 035 l.13-25)

**Sur un plan** : une case vaut 2 mètres. Une créature plus grande qu'un humain en occupe plusieurs. (CRB 035 l.7)

#### Se déplacer › Courir plus loin

1. **Prends ton Action** : Test d'Athlétisme Accessible (+2 DR). (CRB 035 l.37)
2. **Ajoute à ton Mouvement du Round** ta distance de Course, plus tes DR en mètres. (CRB 035 l.37)

**Exemple** : Mouvement 4 et −2 DR, 14 mètres de plus. (CRB 035 l.37)

### Preuves

**Deux modes de suivi des positions** (`CRB 035 l.5-7`) :

- **sans grille** : les positions relatives sont décrites et le GM arbitre le mouvement ; même en Rounds serrés, il suffit en général de narrer comment le personnage se faufile (`CRB 035 l.5`) ;
- **grille ou carte de bataille** : le livre recommande une grille d'**1 pouce, chaque case valant 2 yards** ; un personnage de Movement 4 peut donc marcher (Walk) de 4 cases ou courir (Run) de 8 cases. Une créature de taille humaine occupe une case, une plus grande en occupe davantage selon son Trait *Size* (aire `bestiaire`, `CRB 115`). Sans grille, on mesure : **1 Movement = 1 pouce** (`CRB 035 l.7`).

**La MOVEMENT TABLE** donne la distance en yards parcourue normalement en un Turn, **en marchant ou en courant**, **sans** Athletics Test de sprint ; ce déplacement **utilise le Move** du Turn (`CRB 035 l.9`). En marchant, 2 × Movement ; en courant, 4 × Movement, lecture de la table.

**MOVEMENT TABLE** (`CRB 035 l.11-25`) — verbatim :

| Movement | Walk (yards) | Run (yards) |
|----------|--------------|-------------|
| 0        | 0            | 0           |
| 1        | 2            | 4           |
| 2        | 4            | 8           |
| 3        | 6            | 12          |
| 4        | 8            | 16          |
| 5        | 10           | 20          |
| 6        | 12           | 24          |
| 7        | 14           | 28          |
| 8        | 16           | 32          |
| 9        | 18           | 36          |
| 10       | 20           | 40          |

### Sprinting — le sprint

On peut, **en Action**, sprinter : cela exige un **Average (+2 SL) Athletics** Test, et la distance s'ajoute au Move du Round. On sprinte **sa Run movement + SL** en yards (`CRB 035 l.37`). Exemple du livre : Move 4, **–2 SL** → 14 yards supplémentaires (16 – 2 = 14). L'exemple établit qu'un SL négatif — donc un Test raté — **réduit** la distance sans l'annuler (`CRB 035 l.37`). Le cavalier fait ce Test en Ride, en Free Action, avec le Movement de sa monture (`CRB 036 l.239`).

### Silence RAW — le plancher de la distance de sprint

La formule *Run movement + SL* (`CRB 035 l.37`) n'a pas de plancher écrit : un SL inférieur ou égal à l'opposé de la Run movement (par exemple –8 SL avec Movement 2) donnerait une distance nulle ou négative. Le livre ne le traite pas. Silence RAW, non tranché ici.

**Lectures maison révisables** (#6790) :

- le Move se **court** : la distance d'un Turn est la Run movement, sans Test (`CRB 035 l.7`, `CRB 035 l.9`) ; elle revient à la Walk pour qui rampe (*Prone*, `CRB 042 l.109`) ou porte un Trait qui interdit la course ;
- *Sprinter* (`CRB 115 l.284`) multiplie toute distance courue, le Move, le Sprint, la Charge et la fuite ; *Bounce* (`CRB 115 l.37`) multiplie la Charge et le Sprint, pas le Move ni la fuite, qui se fait « you may Flee as your Move » (`CRB 035 l.55`).

Données : `src/data/regles.json › mouvement` (champ `allure`) et `› course`, variantes du cœur 5e.

**Sources RAW** :
- `CRB 035 l.5` — theatre of the mind : positions relatives, le GM arbitre
- `CRB 035 l.7` — grille de 1 pouce = 2 yards, Movement 4 = Walk 4 cases ou Run 8 cases, occupation selon *Size*, sans grille 1 Movement = 1 pouce
- `CRB 035 l.9` — la MOVEMENT TABLE : Walk ou Run sans Athletics Test, en utilisant le Move
- `CRB 035 l.11-25` — **MOVEMENT TABLE**
- `CRB 035 l.37` — **Sprinting** : Action, Average (+2 SL) Athletics, Run + SL yards en plus du Move ; exemple Move 4, –2 SL = 14 yards
- `CRB 036 l.239` — Mounted Combat : Movement de la monture, Ride Tests de sprint en Free Action

> « You may alternatively wish to use a grid or battle map, with tokens or Citadel Miniatures to track positions. We recommend a 1-inch grid, with each square representing 2 yards. A character with Movement 4 can therefore Walk 4 squares or Run 8 squares. Human-sized creatures occupy a single square, while larger creatures occupy more according to their Size Trait (page 360). If playing without a grid, you can measure distances, where 1 Movement equals 1 inch on the board. » — `CRB 035 l.7`

> « The **Movement Table** shows how many yards you can normally move in a single Turn, either Walking or Running, without having to make an Athletics Test to sprint. Doing this will use your Move for your Turn. » — `CRB 035 l.9`

> « On your Turn, you can use your Action to sprint. This requires an **Average (+2 SL) Athletics** Test, and the distance covered is in addition to your Move this round. You sprint your Run movement + SL in yards (see the **Movement Table** for your Run movement). So, a character with Move 4 who rolled -2 SL would sprint an additional 14 yards (16-2=14). » — `CRB 035 l.37`

**Voir aussi** :

- [TAKING YOUR TURN — Move, Action et Free Actions](#taking-your-turn--move-action-et-free-actions)
- [ENGAGED — Charging, Disengaging et Fleeing](#engaged--charging-disengaging-et-fleeing) — portée de Charge mesurée sur la Run movement
- [Mounted Combat — le combat monté](#mounted-combat--le-combat-monté)
- [Mouvement (Movement)](creation.md#mouvement-movement) — valeur de Movement d'une espèce
- aire `bestiaire` — Trait *Size* (`CRB 115`)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatsilence-raw-le-plancher-de-la-distance-de-sprint)

---

## ENGAGED — Charging, Disengaging et Fleeing

### Règle

#### Se déplacer › Charger

- **Il te faut** ne pas être *Engagé*. (CRB 035 l.41)
- **Prends ton Mouvement**, jusqu'à ta distance de Course. (CRB 035 l.41)
- **Ton Action est alors une attaque** au corps à corps. (CRB 035 l.41)
- **Tu gagnes l'Élan** si la cible était au moins à autant de mètres que ton Mouvement. (CRB 035 l.41)

#### Quitter le corps à corps › Engagé

- **Tu l'es** avec qui tu attaques ou qui t'attaque au corps à corps. (CRB 035 l.29)
- **Tu ne l'es plus** après un Round complet sans vous attaquer. (CRB 035 l.31)
- **D'ordinaire à 2 mètres au plus.** Une arme d'Allonge Très longue engage jusqu'à 4 mètres, une Considérable jusqu'à 6. (CRB 036 l.145, CRB 086 l.42, CRB 086 l.43)

#### Quitter le corps à corps › Te désengager

- **Tu as l'Élan** : perds-le, et pars sans risque. Tu peux Charger quelqu'un d'autre, courir, ou reculer pour tirer. (CRB 035 l.47)
- **Sinon, prends ton Action** : un Test opposé, ton Esquive ou ta Représentation (Acrobatie) contre le meilleur Corps à corps de ceux qui t'engagent. (CRB 035 l.49)
- **En sous-nombre**, tu fais ce Test avec un Désavantage. **Encerclé**, tu ne peux pas te désengager. (CRB 035 l.49)
- **Réussi** : tu n'es plus *Engagé*, et tu te déplaces normalement. (CRB 035 l.51)
- **Raté** : tes adversaires gagnent l'Élan, et tu restes *Engagé*. (CRB 035 l.51)

#### Quitter le corps à corps › Fuir

1. **Prends ton Mouvement**, même encerclé. (CRB 035 l.55)
2. **Chaque adversaire avec qui tu es *Engagé* gagne l'Élan.** Il peut le perdre pour t'attaquer aussitôt au corps à corps. (CRB 035 l.57)
3. **Prends 1 État *Brisé* par adversaire** avec qui tu étais *Engagé*. (CRB 035 l.57)

**Si tu y mets aussi ton Action**, te rattraper peut ouvrir une poursuite. (CRB 035 l.33)

### Preuves

### ENGAGED

Quand tu **fais** une Melee Attack ou en **es la cible**, tu deviens **Engaged** avec ton adversaire : deux combattants pris dans un corps-à-corps (`CRB 035 l.29`). Si **aucun des deux n'attaque l'autre pendant un Round complet**, l'engagement cesse (`CRB 035 l.31`). Si un adversaire Engaged utilise son Move **et** son Action pour fuir, tenter de le rattraper peut déclencher une **Pursuit** (fiche [`deplacement`](deplacement.md), `CRB 032 l.79-126`) (`CRB 035 l.33`).

La distance d'engagement par défaut n'est pas écrite dans ce chapitre ; elle se lit à la définition de la Reach : une arme **Very Long** engage jusqu'à 4 yards et une **Massive** jusqu'à 6, au lieu de 2 par défaut (`CRB 086 l.42-43`, aire `equipement`), repris au combat (`CRB 036 l.145`, topic Ranged Combat).

### Charging — la charge

Si tu **n'es pas déjà Engaged**, tu peux utiliser ton **Movement** pour **Charger** ; dans ce cas, ton **Action doit être un Melee Test**. Si ta cible était, **avant la charge**, à **au moins ton Movement en yards** mais **dans ta Run range** (MOVEMENT TABLE), tu **gagnes aussi le Momentum** en percutant l'adversaire (`CRB 035 l.41`). Le Momentum ainsi gagné donne Advantage aux Melee Tests (`CRB 037 l.13`, topic MOMENTUM).

Le cavalier fait ses Tests de Charge en Ride en Free Action, avec le Movement de sa monture, et peut compter le Strength Bonus de la monture pour la Weapon Damage en chargeant (`CRB 036 l.239`, `CRB 036 l.243`).

### Silence RAW — « at least your Movement in yards »

La borne basse de la charge à Momentum est « at least your Movement in yards away » (`CRB 035 l.41`). Le livre ne dit pas comment le Movement se lit en yards : la valeur de **Movement** prise telle quelle (4 yards pour Movement 4), ou le Movement converti à l'échelle de la grille, où 1 Movement vaut 1 pouce, soit une case de 2 yards (`CRB 035 l.7`), ce qui donne la colonne **Walk (yards)** de la MOVEMENT TABLE (8 yards pour Movement 4). La borne haute, elle, renvoie explicitement à la table (« within your Run range (see the **Movement Table**) »). Silence RAW, non tranché ici.

### Silence RAW — le moment du gain de Momentum à la charge

Le texte dit « you also gain Momentum as you barrel into your opponent » (`CRB 035 l.41`) sans préciser si ce Momentum est acquis **avant** le Melee Test de l'Action (il lui donnerait alors Advantage, `CRB 037 l.13`) ou **après** sa résolution. Silence RAW, non tranché ici.

### Disengaging — se désengager

Engaged, tu as **deux options** pour quitter le combat (`CRB 035 l.45`) :

1. **Avec Momentum** : tu peux **le perdre** pour t'éloigner de tes adversaires **sans pénalité** ; tu te déplaces ensuite normalement, y compris pour **Charger** une autre cible, **courir** ou **reculer pour attaquer à distance** (`CRB 035 l.47`).
2. **Sans Momentum** : tu dois utiliser ton **Action** pour un **Dodge** ou **Perform (Acrobatics)** Test, **opposé par la plus haute Melee Skill** parmi les ennemis avec qui tu es Engaged (`CRB 035 l.49`) :
   - si tu es **Outnumbered**, ce Test se fait **avec Disadvantage** ;
   - si tu es **Surrounded**, tu **ne peux pas** te désengager du tout (définitions : topic [Outnumbering — Outnumbering et Surrounded](#outnumbering--outnumbering-et-surrounded)) ;
   - **réussite** : tu n'es plus Engaged et tu te déplaces normalement ; **échec** : **tes adversaires gagnent le Momentum** et tu restes Engaged (`CRB 035 l.51`).

Autres voies de sortie : le Talent *Drilled* permet aux alliés de se désengager librement d'un adversaire avec qui son porteur est aussi Engaged (`CRB 021 l.228`) ; le Talent *Shieldsman* permet, une fois par Round, de perdre le Momentum pour renoncer aux dégâts d'un Opposed Melee Test gagné et repousser l'adversaire de 2 yards, qui n'est alors plus Engaged (`CRB 021 l.592`) — aire `talents` ; une créature plus grande n'a pas besoin de se désengager de combattants plus petits (`CRB 115 l.238`) (aire `bestiaire`, Trait *Size*).

Deux Talents réagissent au Désengagement réussi :

> « If you Disengage from combat, you may immediately make an extra Move to sprint away from your opponent. » — `CRB 021 l.278`, *Flee!*

> « If an opponent Disengages from you, you can attempt a **Challenging (+0 SL) Athletics**, **Drive**, or **Ride** Test after their Turn ends. A success provides an extra Move to chase after them and lets you freely Disengage from all other opponents to do so. » — `CRB 021 l.510`, *Relentless*

**Arbitrages maison** (révisables, #7376) :

- *Flee!* : le Move de plus est un Mouvement entier, à part de celui du Turn, versé par le Momentum, par le Test réussi et par la retraite couverte de *Drilled*. Ses pas ne rapprochent pas de l'adversaire quitté. Il ne sert ni à la Charge ni au Sprint.
- *Relentless* : seul un Désengagement ouvre la poursuite ; *Fleeing*, l'écart de *Step Aside* (`CRB 021 l.616`) et le départ d'une créature plus grande (`CRB 115 l.238`) n'en sont pas un. Le Move ne prend rien au prochain Turn du porteur, le mène au contact de l'adversaire parti, sinon au plus près, et n'est pas offert quand aucune case ne l'en rapproche. Un porteur *Surrounded* poursuit : le Désengagement libre du Talent passe avant l'interdit général (`CRB 035 l.49`). Un porteur sans Mouvement ou *Broken* ne poursuit pas. En selle, le Test est celui de *Ride*.

### Fleeing — la fuite

Si tu ne peux pas t'échapper autrement, tu peux **Fuir en guise de Move**. La fuite est souvent **involontaire** — causée par *Terror* (aire `psychologie`, `CRB 041 l.41-45`) ou la magie — ou peut être la seule option si l'on ne peut pas se désengager. On peut fuir **même Surrounded**, en se jetant sur les lames ennemies (`CRB 035 l.55`). La Condition *Broken* impose de fuir avec le Move et de sprinter avec l'Action (aire `etats`, `CRB 042 l.67`).

Quand tu choisis de fuir (`CRB 035 l.57`) :

- **chaque adversaire Engaged gagne immédiatement le Momentum**, qu'il peut **perdre pour faire une Melee Attack gratuite** contre toi ;
- tu gagnes **1 Condition *Broken* par ennemi** avec qui tu étais Engaged (aire `etats`).

### Note de lecture — le coût de la fuite : le Move, et l'Action pour sprinter

> « If an Engaged opponent uses their Move and Action to flee, attempting to catch them may trigger a Pursuit (page 158). » — `CRB 035 l.33`

> « If you cannot escape otherwise, you may Flee as your Move. » — `CRB 035 l.55`

> « On your Turn, you must use your Move to Flee and Action to Sprint (page 163) until you find a hiding place beyond the sight of any enemy. » — `CRB 042 l.67`

La règle **Fleeing** fait de la fuite un Move ; la Condition *Broken* y ajoute l'Action, employée à sprinter (topic [MOVING IN COMBAT](#moving-in-combat--movement-table-et-sprinting)). L'adversaire Engaged qui « uses their Move and Action to flee » (`CRB 035 l.33`) est celui qui fuit de son Move et sprinte de son Action. Lecture par composition des trois passages, pas d'écart ; la fiche `etats` traite la fuite imposée par *Broken* : [Silence RAW — la fuite imposée par Broken et les Broken de Fleeing](etats.md#silence-raw--la-fuite-imposée-par-broken-et-les-broken-de-fleeing).

### Silence RAW — l'attaque gratuite contre un fuyard et la limite d'une attaque supplémentaire par Turn

L'attaque gratuite du Fleeing se paie en perdant le Momentum (`CRB 035 l.57`), et la règle **MOMENTUM AND EXTRA ATTACKS** limite à une attaque supplémentaire payée en Momentum par Turn (`CRB 037 l.21`). Le livre ne dit pas si ce Turn est celui de l'attaquant ou s'il couvre aussi une attaque faite pendant le Turn du fuyard, ni donc si cette attaque gratuite consomme la limite. Silence RAW, non tranché ici.

**Sources RAW** :
- `CRB 035 l.29-31` — **ENGAGED** : faire ou subir une Melee Attack engage ; un Round complet sans attaque mutuelle désengage
- `CRB 035 l.33` — fuite d'un adversaire Engaged (Move + Action) → Pursuit possible
- `CRB 035 l.41` — **Charging** : pas déjà Engaged, Movement = Charge, Action = Melee Test, Momentum si la cible était au moins à son Movement en yards et dans sa Run range
- `CRB 035 l.45-51` — **Disengaging** : perdre le Momentum pour partir sans pénalité ; sinon Action, Dodge ou Perform (Acrobatics) opposé par la plus haute Melee Skill adverse, Disadvantage si Outnumbered, impossible si Surrounded ; échec = Momentum aux adversaires
- `CRB 035 l.55-57` — **Fleeing** : en Move, même Surrounded ; chaque adversaire Engaged gagne le Momentum et peut le perdre pour une Melee Attack gratuite ; 1 *Broken* par ennemi Engaged
- `CRB 086 l.42-43` — Reach Very Long / Massive : 4 / 6 yards au lieu de 2 par défaut (aire `equipement`)
- `CRB 036 l.239`, `CRB 036 l.243` — Charge montée
- `CRB 021 l.228`, `CRB 021 l.592` — *Drilled*, *Shieldsman* (aire `talents`)
- `CRB 021 l.278`, `CRB 021 l.510` — *Flee!*, *Relentless* : le Move de plus du Désengagement et sa poursuite
- `CRB 115 l.238` — *Size* : pas de Disengage face à plus petit (aire `bestiaire`)
- `CRB 042 l.67` — *Broken* : fuir avec le Move et sprinter avec l'Action (aire `etats`)
- `CRB 032 l.79-126` — **Pursuits** (aire `deplacement`)

> « When you make or are the target of a Melee Attack, you become Engaged with your opponent. This represents two combatants locked in close combat. » — `CRB 035 l.29`

> « If neither of you attacks the other for a full Round, you are no longer Engaged. » — `CRB 035 l.31`

> « If an Engaged opponent uses their Move and Action to flee, attempting to catch them may trigger a Pursuit (page 158). » — `CRB 035 l.33`

> « If you are not already Engaged, you may use your Movement to Charge. If you do, your Action must be a Melee Test. If your target was at least your Movement in yards away before you Charged, but within your Run range (see the **Movement Table**), you also gain Momentum as you barrel into your opponent. » — `CRB 035 l.41`

> « If you have Momentum (see page 168), you may lose it to move away from your opponents without penalty. You may then move normally, including Charging another target, Running, or retreating to attack at range. » — `CRB 035 l.47`

> « If you do not have Momentum, you must use your Action to make a Dodge or Perform (Acrobatics) Test, opposed by the highest Melee Skill among foes you are Engaged with. While Outnumbered (page 167), make this Test with Disadvantage. If you are Surrounded (page 167), you cannot Disengage at all. » — `CRB 035 l.49`

> « If you succeed, you are no longer Engaged and may move normally. Should you fail, your opponents gain Momentum and you remain Engaged. » — `CRB 035 l.51`

> « If you cannot escape otherwise, you may Flee as your Move. Fleeing is often involuntary, caused by *Terror* (page 184) or magic, or may be your only option if you cannot Disengage. You may Flee even if you are Surrounded, throwing yourself into your enemies' blades for the merest chance at escape. » — `CRB 035 l.55`

> « When you choose to Flee, each Engaged opponent immediately gains Momentum, which they may lose to make one free Melee Attack against you. You gain 1 *Broken* Condition for each enemy you were Engaged with. » — `CRB 035 l.57`

**Voir aussi** :

- [MOVING IN COMBAT — MOVEMENT TABLE et Sprinting](#moving-in-combat--movement-table-et-sprinting)
- [MOMENTUM — gagner, perdre et dépenser le Momentum](#momentum--gagner-perdre-et-dépenser-le-momentum)
- [Outnumbering — Outnumbering et Surrounded](#outnumbering--outnumbering-et-surrounded)
- [Ranged Combat — opposition au tir, Weapon Groups et Reach](#ranged-combat--opposition-au-tir-weapon-groups-et-reach) — Melee Weapon Reach
- aire `deplacement` ([`deplacement.md`](deplacement.md#pursuits--les-poursuites)) — Pursuits (`CRB 032 l.79-141`)
- [Broken — brisé : fuite et ralliement](etats.md#broken--brisé--fuite-et-ralliement) (`CRB 042 l.65-69`)
- [Terror (Rating) — la Terreur](psychologie.md#terror-rating--la-terreur) (`CRB 041 l.41-45`)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatsilence-raw-l-attaque-gratuite-contre-un-fuyard-et-la-limite-d-une-attaque-supplementaire-par-turn)

---

## ATTACKING — les quatre étapes de l'attaque

### Règle

#### Au corps à corps › Toucher au corps à corps

**Il te faut.** Une arme prête, et une cible à son Allonge. (CRB 036 l.5)

**Attaquer.** Test opposé : ton Corps à corps contre son Corps à corps ou son Esquive. Le plus haut DR l'emporte, même si les deux jets sont ratés. À égalité, l'attaquant touche. (CRB 036 l.9, CRB 024 l.83)

**Tu as l'Élan.** Avantage à tes Tests de Corps à corps : tu peux inverser les dés si c'est mieux (71 devient 17). (CRB 037 l.13, CRB 024 l.52)

#### Quand ça touche › Où ça touche

Inverse les chiffres de ton jet : 23 devient 32, le bras droit. Avec un Avantage, inverse le résultat que tu as gardé. (CRB 036 l.19)

| 1d100 | Résultat |
|---|---|
| 01-09 | tête |
| 10-24 | bras gauche |
| 25-44 | bras droit |
| 45-79 | corps |
| 80-89 | jambe gauche |
| 90-00 | jambe droite |

(CRB 036 l.19)

**Contre un gaucher**, échange les deux bras : 10-24 est le bras secondaire, 25-44 le bras principal. (CRB 036 l.28-29)

Une créature d'une autre forme peut avoir son propre tableau. (CRB 036 l.21)

#### Quand ça touche › Dégâts

**Blessures perdues.** Dégâts de l'arme + DR − Bonus d'Endurance − armure à cet endroit. Toujours 1 au minimum. Au corps à corps, le DR est l'écart entre les deux jets ; à distance, celui de ton tir. (CRB 036 l.40, CRB 036 l.46, CRB 036 l.48)

**Plus de Blessures qu'il n'en reste.** La cible tombe à 0 et subit une Blessure critique. (CRB 036 l.50)

#### Quand ça touche › Un double aux dés

**Double réussi.** Coup critique : une Blessure critique tout de suite, en plus des Dégâts. Vaut aussi pour le défenseur, même s'il perd l'échange. (CRB 036 l.72, CRB 036 l.74)

**Double raté.** Maladresse : tu lâches ton arme, et ta prochaine Action sert à la ramasser. Le MJ peut préférer lancer sur le Tableau des Oups ! (CRB 036 l.78, CRB 036 l.80)

**Double raté, mais plus haut DR.** Dans un Test opposé, tu gagnes l'échange et tu subis quand même ta Maladresse. (CRB 036 l.96)

#### Au corps à corps › Sans la bonne Compétence de mêlée

**Attaque avec ta Capacité de Combat.** L'arme garde ses Défauts et perd ses Atouts. (CRB 036 l.123)

- **Arme d'escrime** : tu peux aussi prendre Corps à corps (Base), sans ses Atouts. (CRB 036 l.137)
- **Fléau** : il devient Dangereux. (CRB 036 l.138)
- **Arme de cavalerie, à pied** : à deux mains, Corps à corps (Arme à deux mains) sans malus ; à une main, c'est une arme improvisée. (CRB 036 l.135, CRB 036 l.136)

#### Au corps à corps › Allonge

**Jusqu'à 4 mètres** avec une arme Très longue, 6 mètres avec une arme Considérable, au lieu de 2. (CRB 036 l.145, CRB 086 l.42, CRB 086 l.43)

**Ton arme est plus longue que la sienne** : +1 DR à ta défense. (CRB 036 l.144)

### Preuves

**Prérequis** (`CRB 036 l.5`) :

- **Ranged Attack** : la cible doit être **dans la portée** de l'arme (aire `equipement`, `CRB 086 l.120-128`) et **en ligne de vue** ;
- **Melee Attack** : la cible doit être **dans la Weapon Reach** de l'arme (aire `equipement`, `CRB 086 l.33-47`) et il faut avoir **une arme prête**.

### 1: Roll to Hit — le jet pour toucher

- **Mêlée** : un **Opposed Melee Test** contre la cible ; le plus haut SL l'emporte (`CRB 036 l.9` ; mécanique : [OPPOSED TESTS](tests.md#opposed-tests--les-tests-opposés), égalité au profit de l'attaquant `CRB 024 l.83`).
- **Distance** : un **Ranged Test** avec l'arme ; réussite = touché, échec = raté (`CRB 036 l.11`). Les cas où le tir peut être opposé sont au topic [Ranged Combat — opposition au tir, Weapon Groups et Reach](#ranged-combat--opposition-au-tir-weapon-groups-et-reach).
- Dans les deux cas, un **double réussi** est un **Critical Hit**, un **double raté** un **Fumble** (`CRB 036 l.13`, topic Critical Hits and Fumbles).

### 2: Determine Hit Location — la localisation

Si l'attaque touche, on **inverse les chiffres du jet réussi** et on lit la table **HIT LOCATIONS** : 23 devient 32, le bras droit. **Avec Advantage**, on inverse le **résultat final**, et non le jet de dés d'origine (`CRB 036 l.19`). Les créatures à anatomie inhabituelle peuvent avoir leur propre table (aire `bestiaire`, `CRB 036 l.21`).

**HIT LOCATIONS** (`CRB 036 l.23-32`) — verbatim :

| d100  | Location                    |
|-------|-----------------------------|
| 01–09 | Head                        |
| 10–24 | Left Arm (or Secondary Arm) |
| 25–44 | Right Arm (or Primary Arm)  |
| 45–79 | Body                        |
| 80–89 | Left Leg                    |
| 90–00 | Right Leg                   |

Une Critical Wound issue d'un Critical Hit ne lit **pas** cette localisation inversée : on relance un d100 de localisation (aire `traumatisme`, `CRB 038 l.51`).

### 3: Determine Damage — les dégâts

Chaque arme a une **Weapon Damage** : en général le **Strength Bonus modifié** pour une arme de mêlée, un **nombre fixe** pour une arme à distance (valeurs : aire `equipement`, `CRB 036 l.38`). **Damage = Weapon Damage + SL de l'attaque** : en mêlée, le **SL final de l'Opposed Melee Test** ; à distance, le **SL du Ranged Test réussi** (`CRB 036 l.40-42`).

### 4: Apply Damage — appliquer les dégâts

On retranche de la Damage le **Toughness Bonus** de la cible et les **Armour Points** de la localisation frappée ; le reste est le nombre de **Wounds perdues** (`CRB 036 l.46`). Une attaque qui inflige des dégâts cause **toujours au moins 1 Wound**, même si TB et armure ramènent le total à 0 ou moins (`CRB 036 l.48`). Les Wounds ne descendent **pas sous 0** ; si les Wounds perdues **dépassent** les Wounds restantes, la cible subit une **Critical Wound** (aire `traumatisme`, `CRB 038 l.43-45`) (`CRB 036 l.50`).

Exceptions au minimum d'1 Wound portées par ce chapitre : les attaques **Undamaging** (`CRB 036 l.233`) ; l'entrée 1–2 de l'**OOPS! TABLE** ignore TB et AP (`CRB 036 l.86`) ; la lutte ignore les AP (`CRB 036 l.227`).

Chaque étape porte son **Summary** dans la source :

> « **Summary:** Test to hit your opponent with your weapon. This Test is Opposed in melee. » — `CRB 036 l.15`

> « **Summary:** Reverse your 'roll to hit' Test result to determine a Hit Location. » — `CRB 036 l.34`

> « **Summary:** Damage = Weapon Damage + SL » — `CRB 036 l.42`

> « **Summary:** Wounds Lost (minimum 1) = Damage − Toughness Bonus − Armour Points » — `CRB 036 l.52`

### Talents qui changent l'attaque ou sa défense

Les Talents qui changent la pénalité d'un Called Shot, la Damage, une Quality, un Flaw ou l'issue d'une défense (chapitre `CRB 021`).

| Talent | Effet | Réf |
|---|---|---|
| *Accurate Shot* | Les Ranged Attacks réussies infligent +1 Damage, ou +2 si l'on a pris le temps de viser. | `CRB 021 l.9` |
| *Berserk Charge* | En chargeant, +2 Damage au coup. | `CRB 021 l.71` |
| *Careful Strike* | En Melee Attack, la pénalité d'un Called Shot est réduite à −1 SL ; aucune pénalité si l'attaque a Advantage. | `CRB 021 l.101` |
| *Deadeye Shot* | En Ranged Attack, la pénalité d'un Called Shot est réduite à −1 SL, et supprimée pour un Aimed Shot. | `CRB 021 l.175` |
| *Dirty Fighting* | Après un Called Shot au corps, à mains nues, qui inflige au moins 1 Wound, on peut renoncer aux Damage normaux pour infliger la Critical Wound *Low Blow!*. | `CRB 021 l.191` |
| *Fast Shot* | Si l'on n'est pas Engaged, une seule attaque, d'une arme chargée au Trait *Pistol*, avant le premier Turn du Round. | `CRB 021 l.254` |
| *Gunner* | Avec une arme Blackpowder, Engineering ou Explosive, on ignore le Défaut *Dangerous*. | `CRB 021 l.302` |
| *In-fighter* | Un adversaire à l'arme plus longue ne gagne aucun bonus pour se défendre contre le porteur. | `CRB 021 l.336` |
| *Sharpshooter* | Les Ranged Tests ne subissent aucune pénalité quand la cible est *Prone* ou à couvert. | `CRB 021 l.588` |
| *Step Aside* | Après une défense réussie avec Dodge, on peut se déplacer de 2 yards au plus et l'on n'est plus Engaged ; les adversaires n'en tirent aucune attaque gratuite. | `CRB 021 l.616` |
| *Strike Mighty Blow* | +1 Damage avec les armes de mêlée, ou +2 si l'attaque a eu Advantage. | `CRB 021 l.632` |
| *Strike to Stun* | Toutes les Improvised Weapons ont l'Atout *Pummel*. | `CRB 021 l.640` |
| *Sure Shot* | Les Ranged Attacks infligent +1 Damage et peuvent ignorer une armure au Défaut *Partial* ; avec une arme à Atout *Impale*, aussi celle au Défaut *Weakpoints*. | `CRB 021 l.676` |

> « Your successful Ranged Attacks inflict +1 Damage, or +2 if you took the time to aim (page 167). » — `CRB 021 l.9`

> « When you Charge, add +2 Damage to your strike. » — `CRB 021 l.71`

> « When making a Melee Attack, the penalty for making a Called Shot is reduced to -1 SL. If your attack is made with Advantage, you may make a Called Shot at no penalty. » — `CRB 021 l.101`

> « When making a Ranged Attack, the penalty for making a Called Shot is reduced to -1 SL, or removed entirely if you are making an aimed shot (page 167). » — `CRB 021 l.175`

> « If you make a Called Shot to the body with an unarmed strike and deal any Wounds, you may choose to sacrifice the normal Damage to inflict the *Low Blow!* Critical Wound (see page 175). » — `CRB 021 l.191`

> « If you are not Engaged, you may make a single attack with a loaded weapon with the *Pistol* Trait before the first turn of the Round. » — `CRB 021 l.254`

> « When using a Blackpowder, Engineering, or Explosive weapon, you ignore the *Dangerous* Flaw. » — `CRB 021 l.302`

> « Opponents receive no bonus for defending against you with a longer weapon (see page 300). » — `CRB 021 l.336`

> « Ranged Tests you make do not incur any penalties from your target being *Prone* or in cover. » — `CRB 021 l.588`

> « If you successfully use Dodge to defend against an attack, you may move up to 2 yards as you dive away, and no longer count as Engaged. Opponents do not gain a free attack when you do this. » — `CRB 021 l.616`

> « You inflict +1 extra Damage with melee weapons, or +2 if your attack was made with Advantage. » — `CRB 021 l.632`

> « You count all Improvised Weapons as having the *Pummel* Quality. » — `CRB 021 l.640`

> « Your Ranged Attacks inflict +1 Damage, and may ignore armour with the *Partial* Flaw. If your weapon has the *Impale* Quality, you can ignore armour with the *Weakpoints* Flaw as well. » — `CRB 021 l.676`

*Fast Shot* fixe aussi son prix et son rang : l'attaque prend l'Action du Round, laisse le Movement, et aucune autre attaque ne suit au Turn ; plusieurs tireurs se résolvent dans l'ordre d'Initiative.

> « This attack uses your Action for the Round. If multiple Characters use *Fast Shot*, resolve their attacks in Combat Initiative order. When your turn arrives, you act as normal, but cannot make another attack. » — `CRB 021 l.254`

### Silence RAW — la localisation d'un jet fait avec Disadvantage

La règle de localisation ne nomme que l'Advantage : « When rolling with Advantage, reverse the final result not the original dice roll. » (`CRB 036 l.19`). Le livre ne dit pas si, pour une attaque faite avec Disadvantage (tir sur une cible Engaged, `CRB 036 l.203`, par exemple), la localisation lit de même le résultat final ou le jet de dés d'origine ; le **Summary** de l'étape parle du « 'roll to hit' Test result » (`CRB 036 l.34`) sans distinguer les deux cas. Silence RAW, non tranché ici.

### Silence RAW — le SL des dégâts d'un tir opposé

La Damage d'un tir se calcule avec « the SL of your successful Ranged Test » (`CRB 036 l.40`), alors que trois règles du même chapitre permettent d'**opposer** un tir : Dodge à Point Blank Range (`CRB 036 l.115`), toute Melee Skill contre un tireur Engaged (`CRB 036 l.117`), et la Quality *Pistol* qui fait opposer le tir « as if a melee attack » (`CRB 086 l.254`). Le livre ne dit pas si, dans ces cas, la Damage prend le SL du Ranged Test seul ou le SL final du Test opposé (règle de mêlée, `CRB 036 l.40`). Silence RAW, non tranché ici pour une arme ; le *Breath* d'une créature, toujours opposé, prend le SL du Test opposé à chaque cible ([Attaques naturelles et auras](bestiaire.md#attaques-naturelles-et-auras)).

**Sources RAW** :
- `CRB 036 l.5` — prérequis : portée et ligne de vue pour le tir ; Weapon Reach et arme prête pour la mêlée
- `CRB 036 l.9-15` — **1: Roll to Hit** : Opposed Melee Test ; Ranged Test non opposé ; doubles → Critical Hit / Fumble
- `CRB 036 l.19-34` — **2: Determine Hit Location** : inversion du jet réussi (du résultat final avec Advantage), table **HIT LOCATIONS** (`l.23-32`), tables propres au Bestiary
- `CRB 036 l.38-42` — **3: Determine Damage** : Weapon Damage + SL (SL final de l'Opposed en mêlée, SL du Ranged Test réussi à distance)
- `CRB 036 l.46-52` — **4: Apply Damage** : – TB – AP, minimum 1 Wound, plancher 0, excédent → Critical Wound
- `CRB 038 l.43-51` — Critical Wound à 0 Wounds et localisation d'une Critical Wound de Critical Hit (aire `traumatisme`)
- `CRB 036 l.203` — tir sur une cible Engaged avec Disadvantage (topic Shooting into a Group)
- `CRB 024 l.83` — égalité d'un Opposed Test au profit de l'attaquant ([`tests.md`](tests.md#opposed-tests--les-tests-opposés))

> « To make a Ranged Attack, your target must be within your weapon's range (page 302) and in your line of sight. To make a Melee Attack, you must be within Weapon Reach of your target (page 300) and have a weapon ready. » — `CRB 036 l.5`

> « **Melee:** Make an Opposed Melee Test against your target. The combatant with the higher SL wins (see page 130). » — `CRB 036 l.9`

> « **Ranged:** Make a Ranged Test using your weapon. On a success, you hit. On a failure, your attack misses. » — `CRB 036 l.11`

> « If your attack hits, reverse the digits of your successful hit roll and compare the result to the **Hit Locations** table. For example, a roll of 23 becomes 32, striking the right arm. When rolling with Advantage, reverse the final result not the original dice roll. » — `CRB 036 l.19`

> « Each weapon has a Weapon Damage (see pages 301 and 303). This is usually your modified Strength Bonus for melee weapons, or a fixed number for ranged weapons. » — `CRB 036 l.38`

> « The Damage you deal on a successful attack is your weapon's Weapon Damage plus the SL of your attack. For Melee Attacks, use the final SL of the Opposed Melee Test. For Ranged Attacks, use the SL of your successful Ranged Test. » — `CRB 036 l.40`

> « Subtract your target's Toughness Bonus and the Armour Points protecting the struck Hit Location from your Damage. The remainder is the number of Wounds they lose. » — `CRB 036 l.46`

> « An attack that inflicts Damage always causes at least 1 Wound, even if Toughness Bonus and Armour reduce the total to 0 or less. » — `CRB 036 l.48`

> « You cannot reduce Wounds below 0. If the Wounds lost exceed the target's remaining Wounds, they suffer a Critical Wound (see page 171). » — `CRB 036 l.50`

**Voir aussi** :

- [Critical Hits and Fumbles — OOPS! TABLE et Misfires](#critical-hits-and-fumbles--oops-table-et-misfires)
- [Ranged Combat — opposition au tir, Weapon Groups et Reach](#ranged-combat--opposition-au-tir-weapon-groups-et-reach)
- [Combat Modifiers — tables de modificateurs, Aimed Shots et Called Shots](#combat-modifiers--tables-de-modificateurs-aimed-shots-et-called-shots)
- [Unarmed Combat — Grappling et attaques Undamaging](#unarmed-combat--grappling-et-attaques-undamaging)
- [Shooting into a Group — tirer dans un groupe ou dans une mêlée](#shooting-into-a-group--tirer-dans-un-groupe-ou-dans-une-mêlée) — tir avec Disadvantage sur une cible Engaged
- [OPPOSED TESTS — les Tests opposés](tests.md#opposed-tests--les-tests-opposés)
- [ADVANTAGE AND DISADVANTAGE — inversion des chiffres et cumul](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul)
- [Critical Wounds — les deux voies et la perte de Wounds additionnelle](traumatisme.md#critical-wounds--les-deux-voies-et-la-perte-de-wounds-additionnelle) (`CRB 038`)
- fiche [`equipement`](equipement.md) — Weapon Damage, portées, Armour Points (`CRB 086`)
- aire `bestiaire` — tables de localisation des anatomies inhabituelles

**Implémente :** [État calculé](../implemente.generated.md#5ecombatsilence-raw-le-sl-des-degats-d-un-tir-oppose)

---

## DAMAGING WEAPONS AND ARMOUR — armes et armures endommagées

### Règle

#### S'abîmer › Arme abîmée

**Chaque dégât à l'arme**, par une Maladresse ou un sort, retire 1 à ses Dégâts. (CRB 036 l.58)

**À +0, ou BF + 0**, elle ne vaut plus qu'une Arme improvisée, qu'on ne peut plus réparer. Abîmée encore, elle ne sert plus à rien au corps à corps. (CRB 036 l.58, CRB 031 l.17)

**Incassable** : elle ne casse, ne rouille et ne s'émousse presque jamais. (CRB 086 l.276)

#### S'abîmer › Armure abîmée

**Chaque dégât à l'armure** retire 1 PA à l'endroit touché. À 0, elle n'y sert plus à rien. (CRB 036 l.62, CRB 036 l.64)

**Ce qui l'abîme** : par exemple une arme de *Taille*, 1 point par coup qui touche, au bouclier aussi, avant de compter les Dégâts. (CRB 086 l.228)

#### Réparer › Réparer une arme

**Par un artisan** : 10 % du prix de l'arme par point de Dégâts perdu. (CRB 031 l.17)

**Toi-même** : Test étendu de Métier (Forgeron) (+2 DR), un par heure, 5 DR par point. Il faut les outils, plus un atelier au-delà d'un point. (CRB 031 l.15)

#### Réparer › Réparer une armure

**Par un artisan** : 10 % du prix de base par PA perdu. Un endroit complètement brisé : 30 %, et sans doute une longue attente. (CRB 031 l.23)

**Toi-même** : Test étendu de Métier (Forgeron) (+2 DR), un par heure, 5 DR par point. Il faut les outils, plus un atelier pour la plate. (CRB 031 l.21)

### Preuves

### Damaged Weapons

Certains résultats de Fumble (OOPS! TABLE, entrée 3–4) ou certains Spells peuvent endommager une arme. **Chaque point de dégât reçu réduit sa Damage de 1**. Si la Damage tombe à **+0 (ou +SB + 0)**, l'arme est méconnaissable et compte désormais comme une **Improvised Weapon** ; une Improvised Weapon endommagée est **inutilisable en mêlée** (`CRB 036 l.58`).

### Damaged Armour

Chaque fois qu'il est demandé d'endommager une pièce d'armure, on **réduit de 1 les AP** de la localisation endommagée ; si les AP y tombent à **0**, l'armure y est **inutilisable** (`CRB 036 l.62-64`).

### Réparation — renvoi à l'aire `artisanat`

Le chapitre de combat ne dit pas comment réparer (le texte de l'armure la dit parfois irréparable, `CRB 036 l.62`) ; le chapitre **Cunning Crafts** le règle (aire `artisanat`, fiche à extraire, non retranscrit au-delà de ce résumé) :

- **arme** : **Average (+2 SL) Extended Trade (Smith)** Test, avec Trade Tools (et un Workshop au-delà d'un point de dégât), **5 SL par point de Damage**, **1 heure par Test** ; ou un artisan pour **10 % du coût de l'arme par point** ; une arme réduite en Improvised Weapon **ne se répare pas** (`CRB 031 l.15-17`) ;
- **armure** : même Test (Workshop pour la Plate Armour), 5 SL par point, 1 heure par Test ; ou **10 % du prix de base par AP perdu**, et **30 %** pour une section complètement brisée (`CRB 031 l.21-23`).

> « Weapons can be fixed by appropriate artisans for 10% of the weapon's cost per Damage point sustained. Weapons reduced to Improvised Weapons cannot be repaired. » — `CRB 031 l.17`

> « If a section of your armour is completely broken, it will cost you 30% of the armour's base cost to fix just that area, and you will likely be waiting some time before it is completed. » — `CRB 031 l.23`

**Sources RAW** :
- `CRB 036 l.58` — **Damaged Weapons** : –1 Damage par point, à +0 (ou +SB + 0) Improvised Weapon, Improvised endommagée inutile en mêlée
- `CRB 036 l.62-64` — **Damaged Armour** : –1 AP à la localisation, à 0 l'armure y est inutile
- `CRB 087 l.89-95` — **Quick Armour** : Light, Medium et Heavy Armour, AP 1 / 3 / 5 à toutes les localisations ; lue au catalogue des trappings sous le cœur 5e (#6968)
- `CRB 031 l.13-23` — **Repairing Weapons**, **Repairing Armour** (aire `artisanat`)

> « Some Fumble results (see page 165) or Spells may damage your weapon. For each point of Damage your weapon receives, reduce its Damage by –1. If the Damage is reduced to +0 (or +SB + 0), the weapon is mangled beyond all recognition, and now counts as an Improvised Weapon. If an Improvised Weapon is damaged, it is considered useless for melee combat. » — `CRB 036 l.58`

> « As blows rain down on your armour, it can be damaged, possibly permanently. Whenever you are instructed to damage a piece of armour, reduce the AP in the damaged Hit Location by 1. » — `CRB 036 l.62`

> « If this lowers the AP to 0 in that Location, the armour there is rendered useless. » — `CRB 036 l.64`

**Voir aussi** :

- [Critical Hits and Fumbles — OOPS! TABLE et Misfires](#critical-hits-and-fumbles--oops-table-et-misfires) — entrée 3–4
- fiche [`equipement`](equipement.md) — Improvised Weapons, Armour Points (`CRB 086`)
- aire `artisanat` (fiche à extraire) — **Repairing Weapons**, **Repairing Armour** (`CRB 031 l.13-23`)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatreparation-renvoi-a-l-aire-artisanat)

---

## Critical Hits and Fumbles — OOPS! TABLE et Misfires

### Règle

#### Coup critique › Un double réussi

- **Un double réussi** à un Test de Corps à corps ou de Projectiles, en attaque comme en défense. (CRB 036 l.72, CRB 038 l.49)
- **Avec une arme Empaleuse** : aussi 10, 20, 30 et ainsi de suite, si le Test est réussi. (CRB 086 l.232)

#### Coup critique › Ce qui se passe

1. **Tire l'endroit** : 1d100 sur le tableau « Où ça touche », sans inverser ton jet. (CRB 038 l.51)
2. **Tire la Blessure critique** : 1d100 sur le tableau des Blessures critiques de cet endroit. (CRB 038 l.51)
3. **La cible perd les Blessures écrites**, après les Dégâts du coup. Elles n'entraînent pas d'autre Blessure critique. (CRB 038 l.72)

Le DR et le vainqueur du Test opposé ne changent pas. (CRB 036 l.74)

**Le coup fait aussi tomber la cible sous 0** : elle subit deux Blessures critiques, l'une à l'endroit donné par ton jet inversé, l'autre à un endroit tiré au hasard. (CRB 038 l.53)

#### Maladresse › Un double raté

**Un double raté** à un Test de Corps à corps ou de Projectiles. Dans un Test opposé, tu peux gagner l'échange et subir quand même ta Maladresse. (CRB 036 l.78, CRB 036 l.96)

**Tu lâches ton arme**, et ta prochaine Action sert à la ramasser. Le MJ peut préférer lancer sur le Tableau des Oups ! (CRB 036 l.80)

#### Maladresse › Tableau des Oups !

| 1d10 | Ce qui t'arrive |
|---|---|
| 1-2 | **Tu te blesses.** Tu perds 1 Blessure, sans compter ni Bonus d'Endurance ni armure. |
| 3-4 | **Ton arme s'abîme** et subit 1 Dégât. Au prochain Round, tu agis en dernier. |
| 5-6 | **Tu es mal placé.** −1 DR à ton Action au prochain Round. |
| 7 | **Tu trébuches.** Tu perds ton prochain Mouvement. |
| 8 | **Tu lâches prise.** Tu perds ta prochaine Action. |
| 9 | **Tu te tords la cheville.** −1 DR avec une jambe, au hasard, pendant 1d10 Rounds. Compte comme une Blessure critique. |
| 10 | **Tu touches un allié** à portée, au hasard. Le chiffre des unités de ton jet donne le DR. Sans allié à portée, tu te frappes : tu es Sonné. |

(CRB 036 l.86-92)

#### Maladresse › Incident de tir

**99 ou 00** avec une arme à poudre noire, d'ingénierie ou explosive. Lance 1d10, au lieu du Tableau des Oups ! (CRB 036 l.102)

| 1d10 | Ce qui se passe |
|---|---|
| 1-8 | **Le coup ne part pas.** Une arme à feu se recharge, un explosif est perdu. |
| 9-10 | **L'arme explose.** Tous ses Dégâts à ton bras principal, avec +0 DR. |

(CRB 036 l.112-113)

### Preuves

Le double hors combat (Critical Success, Fumble, bascule à ±5 SL) est porté par [CRITICALS AND FUMBLES — le double](tests.md#criticals-and-fumbles--le-double) ; ce topic porte la voie de combat (`CRB 036 l.66-113`).

### Critical Hits

**Tout Melee ou Ranged Test réussi qui fait un double est un Critical Hit, même en défense dans un Opposed Test** (`CRB 036 l.72`). Le Critical Hit inflige **immédiatement une Critical Wound** ; l'attaque se résout par ailleurs **normalement**, calcul du SL et désignation du vainqueur de l'Opposed Test compris (`CRB 036 l.74`). Le SL n'est donc pas porté à +5 comme hors combat. La Critical Wound vise l'adversaire (« on your opponent », `CRB 024 l.48`) ; sa localisation est relancée et sa gravité tirée sur les tables de l'aire `traumatisme` (`CRB 038 l.47-53`).

### Fumbles

**Tout Melee ou Ranged Test raté qui fait un double est un Fumble** (`CRB 036 l.78`). **Par défaut**, on **lâche son arme** et on doit **dépenser sa prochaine Action pour la ramasser** ; **alternativement**, le GM peut lancer sur l'**OOPS! TABLE** (`CRB 036 l.80`).

**OOPS! TABLE** (`CRB 036 l.82-92`) :

| d10 | Résultat |
|---|---|
| 1–2 | On se touche soi-même : 1 Wound perdue, sans compter Toughness Bonus ni Armour Points. |
| 3–4 | L'arme de mêlée vibre, ou l'arme de tir s'enraye ou s'abîme : l'arme subit 1 Damage. Au Round suivant, on agit en dernier, quels que soient l'ordre d'Initiative, les Talents et les règles spéciales. |
| 5–6 | Mauvaise position, ou prise perdue sur l'arme de tir : −1 SL à son Action du Round suivant. |
| 7 | Faux pas : on perd son prochain Move. |
| 8 | Arme mal maniée ou munitions lâchées : on perd sa prochaine Action. |
| 9 | Cheville tordue : −1 SL quand on se sert d'une jambe, tirée au hasard, pendant 1d10 Rounds. Cela compte comme une Critical Wound. |
| 10 | On touche un allié à portée, tiré au hasard ; le dé des unités du jet donne le SL du coup. Si aucun allié ne peut être touché, on se frappe au visage : 1 *Stunned*. |

> Verbatim (`CRB 036 l.82-92`) :
>
> | d10 | Result |
> |------|--------|
> | 1–2 | You catch a part of your anatomy (we recommend you play this for laughs) — lose 1 Wound, ignoring Toughness Bonus or Armour Points. |
> | 3–4 | Your melee weapon jars badly, or ranged weapon malfunctions or slightly breaks — your weapon suffers 1 Damage. Next Round, you will act last regardless of Combat Initiative order, Talents, or special rules as you recover (see page 161). |
> | 5–6 | Your manoeuvre was misjudged, leaving you out of position, or you lose grip of a ranged weapon. Next Round, your Action suffers a penalty of -1 SL. |
> | 7 | You stumble badly, finding it hard to right yourself. Lose your next Move. |
> | 8 | You mishandle your weapon, or you drop your ammunition. Miss your next Action. |
> | 9 | You overextend yourself or stumble and twist your ankle. Suffer -1 SL when using one of your legs (randomly determined) for 1d10 Rounds. This counts as a Critical Wound. |
> | 10 | You completely mess up, hitting 1 random ally in range using your rolled units die to determine the SL of the hit. If that is not possible, you somehow hit yourself in the face and gain a Stunned Condition (see page 186). |

Donnée : `src/data/oups.json`, variante du cœur 5e.

L'entrée 3–4 endommage l'arme (topic DAMAGING WEAPONS AND ARMOUR) ; l'entrée 9 compte comme une Critical Wound (aire `traumatisme`) ; l'entrée 10 inflige *Stunned* (aire `etats`, `CRB 042 l.113-119`).

### Opposed Tests and Fumbles

Dans un Opposed Test, on peut **faire un Fumble et gagner quand même** si son SL est plus haut que celui de l'adversaire (`CRB 036 l.96`). Exemple : Molli fait 66, Fumble à –3 SL ; son adversaire fait 92, –5 SL ; Molli gagne de 2 SL **mais subit son Fumble**, en lançant sur l'OOPS! TABLE (`CRB 036 l.98`).

### Misfires!

Avec une arme **Blackpowder, Engineering ou Explosive**, un jet de **99 ou 00** est un **Misfire** : on lance sur la **MISFIRE TABLE** et non sur l'OOPS! TABLE (`CRB 036 l.102`).

**MISFIRE TABLE** (`CRB 036 l.108-113`) :

| d10 | Résultat |
|---|---|
| 1–8 | Le coup ne part pas : une arme à feu doit être rechargée, un explosif est inutilisable. |
| 9–10 | Catastrophe : l'arme explose et inflige tous ses Damage au bras principal du tireur, à +0 SL. |

> Verbatim (`CRB 036 l.108-113`) :
>
> | d10  | Result |
> |------|--------|
> | 1–8  | The weapon fails to fire. If a gun, it must be reloaded. If an explosive, it is a dud. |
> | 9–10 | Catastrophe! The weapon explodes, dealing full Damage to your primary arm with +0 SL for the hit. |

Constat : la table est imprimée dans la source sous l'intitulé **Ranged Combat** (`CRB 036 l.104-106`), entre la phrase d'introduction et ses puces ; elle se rattache par son nom à **Misfires!** (`CRB 036 l.102`). Donnée : `src/data/oups.json › incidentDeTir`, variante du cœur 5e.

### Melee et Ranged — le périmètre de la voie de combat

Constat : `CRB 024 l.48` ne nomme que les « Combat Melee Tests », mais le livre étend lui-même la voie de combat au tir, en trois endroits : le renvoi du chapitre des Tests, le chapitre de combat et le chapitre des blessures. `CRB 024 l.48` en est une formulation partielle, non une règle concurrente. Même lecture côté Tests : [CRITICALS AND FUMBLES](tests.md#criticals-and-fumbles--le-double).

> « Criticals and Fumbles work a little differently when making Melee or Ranged Tests in combat — see page 165. » — `CRB 024 l.128`

> « Any successful Melee or Ranged Test that rolls a double is a Critical Hit, even if you are defending in an Opposed Test. » — `CRB 036 l.72`

> « Any Critical on a Melee or Ranged Test, whether attacking or defending, is a Critical Hit and inflicts a Critical Wound. » — `CRB 038 l.49`

### Écart RAW — l'effet par défaut d'un Fumble au combat

> « you roll on the **Oops Table** for a Fumble » — `CRB 024 l.48`

> « By default, you drop your weapon and must spend your next Action retrieving it. Alternatively, the GM may roll on the **Oops! Table**. » — `CRB 036 l.80`

L'un fait de l'OOPS! TABLE l'effet du Fumble, l'autre en fait une option du GM derrière un effet par défaut. Le chapitre des Tests renvoie lui-même au chapitre de combat pour le détail : « Criticals and Fumbles work a little differently when making Melee or Ranged Tests in combat — see page 165. » — `CRB 024 l.128` (la page 165 est celle de **Critical Hits and Fumbles**, `CRB 036 l.66`). Écart RAW entre les deux énoncés (constaté aussi dans `tests.md`). Le choix que `CRB 036 l.80` laisse au GM est la règle optionnelle `combat-maladresse` : *arme lâchée* par défaut, ou *Oops! Table*. Lecture maison : une attaque sans arme qui puisse tomber (naturelle, à mains nues, un engin servi) tire la table sous les deux valeurs.

### Le 00 : un double, donc Fumble ou Misfire

La définition du double est celle des deux dés : dizaines et unités montrent le même chiffre (11, 22, 33, 44…) (`CRB 076 l.99`). Un 00 est fait de deux dés à 0 (« If both dice roll 0, the result is 100 » — `CRB 004 l.33`) : il répond à cette définition, et il est toujours un échec (`CRB 024 l.39`) ; c'est donc un **Fumble**. La règle **Misfires!** le confirme : elle nomme 99 et 00 ensemble et les envoie sur la MISFIRE TABLE au lieu de l'OOPS! TABLE (`CRB 036 l.102`), table qui ne sert qu'aux Fumbles. Avec toute autre arme, un 00 est un Fumble ordinaire. Lecture par composition des trois passages ; même lecture côté Tests : [CRITICALS AND FUMBLES](tests.md#criticals-and-fumbles--le-double).

**Sources RAW** :
- `CRB 036 l.68` — Critical Hits et Fumbles, moments d'adresse et d'erreur
- `CRB 036 l.72-74` — **Critical Hits** : double réussi, Melee ou Ranged, même en défense ; Critical Wound immédiate puis résolution normale
- `CRB 036 l.78-80` — **Fumbles** : double raté ; par défaut arme lâchée et Action suivante pour la ramasser, OOPS! TABLE en option du GM
- `CRB 036 l.82-92` — **OOPS! TABLE**
- `CRB 036 l.96-98` — **Opposed Tests and Fumbles** : Fumble et victoire cumulables ; exemple Molli 66 contre 92
- `CRB 036 l.102` — **Misfires!** : 99 ou 00, Blackpowder/Engineering/Explosive, MISFIRE TABLE au lieu de l'OOPS! TABLE
- `CRB 036 l.108-113` — **MISFIRE TABLE**
- `CRB 024 l.48` — voie des Combat Melee Tests au chapitre des Tests ([`tests.md`](tests.md#criticals-and-fumbles--le-double))
- `CRB 024 l.128`, `CRB 038 l.49` — la voie de combat vaut pour les Melee et Ranged Tests
- `CRB 076 l.99`, `CRB 004 l.33`, `CRB 024 l.39` — définition du double, lecture du 00, échec automatique
- `CRB 038 l.47-53` — Critical Wounds de Critical Hits : localisation relancée, Critical Hit et excédent de Wounds cumulés (aire `traumatisme`)

> « Any successful Melee or Ranged Test that rolls a double is a Critical Hit, even if you are defending in an Opposed Test. » — `CRB 036 l.72`

> « A Critical Hit inflicts an immediate Critical Wound (see page 171). The attack is otherwise resolved normally, including calculating SL and determining the winner of any Opposed Test. » — `CRB 036 l.74`

> « Any failed Melee or Ranged Test that rolls a double is a Fumble. » — `CRB 036 l.78`

> « In an Opposed Test, you can Fumble and still win if your SL is higher than your opponent's. This is fine, and not a little hilarious, as you ineffectually tussle with your even worse opponent, potentially injuring yourself in the process. » — `CRB 036 l.96`

> « **Example:** *Molli attacks with her dagger and rolls 66, a Fumble with -3 SL. Her opponent rolls 92 for -5 SL. Molli wins the Opposed Test by 2 SL, but still suffers the effects of her Fumble, rolling on the Oops! Table to see what happens.* » — `CRB 036 l.98`

> « If you are using a Blackpowder, Engineering, or Explosive weapon and roll 99 or 00, your weapon Misfires: roll on the **Misfire Table** instead of the **Oops! Table**. » — `CRB 036 l.102`

**Voir aussi** :

- [CRITICALS AND FUMBLES — le double](tests.md#criticals-and-fumbles--le-double) — double hors combat, cas du 00
- [ATTACKING — les quatre étapes de l'attaque](#attacking--les-quatre-étapes-de-lattaque)
- [DAMAGING WEAPONS AND ARMOUR — armes et armures endommagées](#damaging-weapons-and-armour--armes-et-armures-endommagées)
- [Combat Initiative Order — l'ordre d'Initiative](#combat-initiative-order--lordre-dinitiative) — entrée 3–4
- [Critical Wounds — les deux voies et la perte de Wounds additionnelle](traumatisme.md#critical-wounds--les-deux-voies-et-la-perte-de-wounds-additionnelle) (`CRB 038`)
- [Stunned — étourdi : Movement réduit et seuil d'Unconscious](etats.md#stunned--étourdi--movement-réduit-et-seuil-dunconscious) (`CRB 042`)
- fiche [`equipement`](equipement.md) — armes Blackpowder, Engineering, Explosive (`CRB 086`)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatle-00-un-double-donc-fumble-ou-misfire)

---

## Ranged Combat — opposition au tir, Weapon Groups et Reach

### Règle

#### À distance › Toucher à distance

**Il te faut.** Une cible à portée de ton arme, et que tu vois. (CRB 036 l.5)

**Tirer.** Test de Projectiles. Réussi, tu touches ; raté, tu manques. La cible ne s'oppose pas, sauf par Esquive à bout portant, à toute distance avec un bouclier de 2 PA ou plus, ou par Corps à corps si vous êtes Engagés l'un contre l'autre. (CRB 036 l.11, CRB 036 l.115, CRB 036 l.117, CRB 087 l.36)

**Tu es Engagé et tu veux tirer.** Impossible, sauf avec une arme Pistolet. (CRB 036 l.116)

#### À distance › Bonus et malus à distance

Tout s'additionne au DR de ton tir. (CRB 036 l.151)

- **+2 DR** : bout portant (4 mètres au plus). (CRB 036 l.158)
- **+2 DR** : cible Monstrueuse. (CRB 036 l.157)
- **+1 DR** : portée Courte (jusqu'à la moitié de la portée). (CRB 036 l.158)
- **+1 DR** : cible plus grande que toi. (CRB 036 l.157)
- **+1 DR** : cible Surprise. (CRB 036 l.159)
- **+1 DR** : ton Action précédente a servi à la viser, arme en main. Perdu si tu fais autre chose avant de tirer, comme bouger ou te défendre. (CRB 036 l.160, CRB 036 l.175)
- **−1 DR** : portée Longue (jusqu'au double). (CRB 036 l.158)
- **−1 DR** : cible plus petite que toi. (CRB 036 l.157)
- **−1 DR** : cible à couvert ou À Terre. (CRB 036 l.159)
- **−1 DR** : brouillard ou faible lumière. (CRB 036 l.160)
- **−1 DR** : tu as bougé avant de tirer. (CRB 036 l.161)
- **−2 DR** : portée Extrême (jusqu'au triple). (CRB 036 l.158)
- **−2 DR** : pluie et vent. (CRB 036 l.160)
- **−2 DR** : tu vises une localisation précise. (CRB 036 l.179)
- **−3 DR** : temps extrême ou noir complet. (CRB 036 l.160)

#### À distance › Portées

La Portée écrite sur l'arme est sa portée Moyenne, sans bonus ni malus. (CRB 086 l.122)

| Portée | Jusqu'à |
|---|---|
| Bout portant | 4 mètres |
| Courte | Portée ÷ 2 |
| Moyenne | Portée |
| Longue | Portée × 2 |
| Extrême | Portée × 3 |

(CRB 086 l.122, CRB 086 l.126-128)

#### À distance › Sans la bonne Compétence

**Impossible de tirer**, sauf : (CRB 086 l.104, CRB 036 l.125)

- **arbalète et armes de lancer** : avec ta Capacité de Tir, −1 DR ; (CRB 086 l.114, CRB 036 l.129)
- **armes d'ingénierie** : avec Projectiles (Poudre noire), −2 DR ; (CRB 086 l.118, CRB 036 l.128)
- **poudre noire et explosifs** : avec Projectiles (Ingénierie), sans malus. (CRB 086 l.110, CRB 036 l.127)

### Preuves

### Ranged Combat — considérations propres au tir

Trois règles s'ajoutent pour le tir (`CRB 036 l.106`, puces `CRB 036 l.115-117`) :

- un tir **ne peut normalement pas être opposé avec une Melee Skill** ; à **Point Blank Range**, la cible peut toutefois l'opposer avec **Dodge** (`CRB 036 l.115`) ;
- on **ne peut pas tirer en étant Engaged**, sauf avec une arme dotée de la Quality ***Pistol*** (`CRB 036 l.116` ; la Quality : aire `equipement`, `CRB 086 l.252-254`) ;
- si l'on tire sur une cible avec qui l'on est **Engaged**, elle peut opposer le tir avec **n'importe quelle Melee Skill** (`CRB 036 l.117`).

Le tir opposé n'a pas de règle de dégâts propre : voir « Silence RAW — le SL des dégâts d'un tir opposé » au topic [ATTACKING](#attacking--les-quatre-étapes-de-lattaque).

### Weapon Groups

On teste la **Specialisation de Skill appropriée**, par exemple Melee (Basic) ou Ranged (Blackpowder) ; les armes se répartissent en **Weapon Groups**, chacun lié à une Specialisation (`CRB 036 l.121`).

- **Mêlée hors groupe** : avec une arme de mêlée d'un groupe où l'on n'a **aucun Advance**, on peut quand même tester sa **Weapon Skill** ; on **ne bénéficie pas** des Qualities de l'arme, mais on **subit** ses Flaws (`CRB 036 l.123`).
- **Distance hors groupe** : **impossible**, sauf trois exceptions (`CRB 036 l.125-129`) :
  - Ranged (Engineering) sert aussi pour les armes Blackpowder et Explosive ;
  - les armes Engineering peuvent s'employer avec Ranged (Blackpowder), mais ces Tests sont **toujours au moins Hard (-2 SL)** ;
  - un **Ballistic Skill** Test permet d'attaquer avec les armes Crossbow et Throwing, ces attaques étant **toujours au moins Difficult (-1 SL)**.

### Melee Weapon Group Special Rules

Règles propres à certains groupes de mêlée (`CRB 036 l.133-138`) :

- à pied, une **Cavalry Weapon à deux mains** peut s'employer avec Melee (Two-handed) sans pénalité ;
- une **Cavalry Weapon à une main** compte comme **Improvised Weapon** à pied ;
- une **Fencing Weapon** peut s'employer avec Melee (Basic), **sans** ses Qualities ;
- un **Flail** sans Advance en Melee (Flail) gagne la Flaw ***Dangerous***.

Melee n'a pas de Specialisation **Parry** au cœur 5e (`CRB 020 l.169`) : le groupe **Fencing** range le Buckler, le Main Gauche et le Swordbreaker (`CRB 086 l.73-78`). Le Groupe *Parade* se lit *Escrime* au cœur 5e (`luComme`, `src/data/weaponGroups.json` ; Q8, #6163).

### Melee Weapon Reach

La Reach (catégories : aire `equipement`, `CRB 086 l.33-47`) a deux effets en combat (`CRB 036 l.142-145`) :

- **en opposition à une Melee Attack**, on gagne **+1 SL** si l'arme de l'attaquant est **plus courte** que la sienne ; `CRB 036 l.142` renvoie à la page 300, où la règle vise les *defensive Melee Tests* (`CRB 086 l.47`) : la Parade, pas l'Esquive ;
- une arme **Very Long** engage jusqu'à **4 yards**, une arme **Massive** jusqu'à **6 yards**.

**Sources RAW** :
- `CRB 036 l.106`, `CRB 036 l.115-117` — **Ranged Combat** : pas d'opposition en Melee Skill sauf Dodge à Point Blank ; pas de tir Engaged sauf *Pistol* ; tir sur une cible Engaged opposable par toute Melee Skill
- `CRB 036 l.121-129` — **Weapon Groups** : Specialisation par groupe ; mêlée hors groupe sur Weapon Skill sans Qualities et avec Flaws ; distance hors groupe interdite sauf trois exceptions
- `CRB 036 l.133-138` — **Melee Weapon Group Special Rules** : Cavalry, Fencing, Flail
- `CRB 020 l.169`, `CRB 086 l.73-78` — Specialisations de Melee, sans Parry ; armes du groupe **Fencing**
- `CRB 086 l.144-198` — table des armes à distance par groupe (Price, Enc, Range, Damage, Qualities and Flaws) et munitions ; lue au catalogue des trappings sous le cœur 5e (#6968)
- `CRB 036 l.142-145` — **Melee Weapon Reach** : +1 SL en défense contre une arme plus courte ; engagement à 4 / 6 yards
- `CRB 086 l.33-47`, `CRB 086 l.252-254` — catégories de Reach, Reach and Defence, Quality *Pistol* (aire `equipement`)

> « Ranged Attacks cannot normally be opposed with Melee Skills. At Point Blank Range (page 302), however, the target may oppose the attack with Dodge. » — `CRB 036 l.115`

> « You cannot make Ranged Attacks while Engaged, unless your weapon has the Pistol Quality (see page 305). » — `CRB 036 l.116`

> « If you make a Ranged Attack against a target you are Engaged with, they may oppose the attack with any Melee Skill. » — `CRB 036 l.117`

> « If you are using a Melee Weapon from a Weapon Group you have no Advances in, you may still Test against your Weapon Skill. In such a case, you do not benefit from its Qualities (page 304), but your attack still suffers from the weapon's Flaws. » — `CRB 036 l.123`

> « Ranged Weapons are typically more complicated, and you cannot make Ranged Attacks with a weapon from a Weapon Group you have no Advances in, save for a few exceptions: » — `CRB 036 l.125`

> « - Ranged (Engineering) can be used with Blackpowder and Explosive weapons.
> - You may also use Engineering Weapons with Ranged (Blackpowder), but such Tests are always at least Hard (-2 SL).
> - You may make a Ballistic Skill Test to attack with Crossbow and Throwing weapons, but these attacks are always at least Difficult (-1 SL). » — `CRB 036 l.127-129`

> « - On foot, you may use a two handed Cavalry Weapon with Melee (Two-handed) with no penalty, if you prefer.
> - Single-handed Cavalry Weapons count as Improvised Weapons when on foot.
> - You may use a Fencing Weapon with Melee (Basic), but cannot use its Qualities when doing so.
> - Using a Flail without any Advances in Melee (Flail) causes such weapons to gain the *Dangerous* Flaw. » — `CRB 036 l.135-138`

> « **Specialisations:** Basic, Brawling, Cavalry, Fencing, Flail, Polearm, Two-handed. » — `CRB 020 l.169`

> « | FENCING              |          |        |              |            |         |                                               |
> | Buckler              | 1 GC     | 1      | Common       | Personal   | +SB + 1 | Parry, Undamaging                             |
> | Foil                 | 5 GC     | 1      | Scarce       | Average    | +SB + 3 | Fast, Impale, Precise, Undamaging             |
> | Main Gauche          | 1 GC     | 0      | Scarce       | Short      | +SB + 2 | Defensive, Impale, Parry                      |
> | Rapier               | 5 GC     | 1      | Scarce       | Long       | +SB + 4 | Fast, Impale                                  |
> | Swordbreaker         | 1 GC 2/6 | 0      | Rare         | Short      | +SB + 1 | Defensive, Parry, Trap Blade                  | » — `CRB 086 l.73-78`

> « If your weapon is longer than your opponent's, you benefit from +1 SL to defensive Melee Tests as you find it easier to keep them at bay. » — `CRB 086 l.47`

> « - When opposing a Melee Attack Test, you gain +1 SL if the attacker's weapon is shorter than yours.
> - If your weapon is Very Long, you can Engage enemies up to 4 yards away, or 6 yards if its Reach is Massive. » — `CRB 036 l.144-145`

**Voir aussi** :

- [ATTACKING — les quatre étapes de l'attaque](#attacking--les-quatre-étapes-de-lattaque) — silence sur le SL d'un tir opposé
- [Combat Modifiers — tables de modificateurs, Aimed Shots et Called Shots](#combat-modifiers--tables-de-modificateurs-aimed-shots-et-called-shots) — Point Blank, Short, Long, Extreme
- [ENGAGED — Charging, Disengaging et Fleeing](#engaged--charging-disengaging-et-fleeing)
- [Shooting into a Group — tirer dans un groupe ou dans une mêlée](#shooting-into-a-group--tirer-dans-un-groupe-ou-dans-une-mêlée)
- fiche [`equipement`](equipement.md) — Weapon Groups, Qualities, Flaws, Reach (`CRB 086`)
- aire `competences` (fiche à extraire) — Specialisations de Melee et de Ranged

**Implémente :** [État calculé](../implemente.generated.md#5ecombatmelee-weapon-reach)

---

## Reload — le rechargement, Repeater et Rapid Reload

### Règle

#### À distance › Recharger

- **Arme avec Recharge** : après un tir, dépense autant d'Actions que son Indice. Il n'y a pas de Test. (CRB 086 l.296)
- **À répétition** : l'arme tire autant de coups que son Indice, puis se recharge entièrement. S'il lui reste des coups, elle demande une Action de moins. (CRB 086 l.266, CRB 086 l.296)
- **Talent *Rechargement rapide*** : une Action de moins. (CRB 021 l.498)

### Preuves

Une arme à Flaw *Reload* qui a servi exige, avant de resservir, **autant d'Actions que son Reload Rating** ; une arme *Repeater* qui a encore des coups non tirés en exige **une de moins** (`CRB 086 l.296`). Aucun Test n'est nommé : chaque Action de rechargement est une Action du Turn (`CRB 034 l.9`), et la règle générale de `CRB 034 l.39` (tout Test est une Action) ne fait pas du rechargement un Test.

Une arme *Repeater* contient **Rating coups** et se recharge seule après chaque tir ; une fois tous ses coups tirés, elle se recharge entièrement par la règle normale (`CRB 086 l.266`).

Le Talent **Rapid Reload** réduit de 1 le Rating du Flaw *Reload* de l'arme employée (`CRB 021 l.498`) ; le Talent n'est ni à niveaux ni cumulable (`CRB 021 l.5`).

### Lectures maison — équipe, plancher, équipage et interruption

- **Arme d'équipe** (`AA 10 l.236-241`) : le CRB ne connaît pas ce Flaw d'Aux Armes. « Temps de recharge doublé » double le nombre d'Actions ; le –1 de Rapid Reload s'applique au Rating avant le doublement. Le Soutien de `AA 10 l.247` porte sur un Test qui n'existe plus au 5e et ne s'applique pas. Valeur maison révisable (#6163).
- **Plancher** : un Rating ramené à 0 ne demande aucune Action ; l'arme reste prête : le tir ou le changement de munition la recharge sur place (`dechargerApresUsage`). Valeur maison révisable (#6163).
- **Équipage** : seules les Actions du porteur comptent ; la présence de l'équipage fait le temps (`AA 10 l.236-241`). Les servants sans tour propre d'une pièce de navire restent engagés sur leur coque comme au 4e (`MDG 12 l.444-460`, `MDG 14 l.39`, `MDG 14 l.53`). Valeur maison révisable (#6163).
- **Interruption** : `CRB 086 l.296` ne remet pas le compte à zéro sur une blessure ; la remise à zéro du cœur 4e n'est pas convertie.

**Sources RAW** :
- `CRB 086 l.264-266` — **Repeater (Rating)** : Rating coups, rechargement automatique, rechargement complet par la règle normale
- `CRB 086 l.294-296` — **Reload (Rating)** : autant d'Actions que le Rating, une de moins à coups restants
- `CRB 021 l.496-498` — **Rapid Reload** : –1 au Rating du Flaw *Reload*
- `CRB 034 l.9`, `CRB 034 l.39` — un Move et une Action par Turn ; tout Test est une Action
- `AA 10 l.236-241`, `AA 10 l.247` — Arme d'équipe : temps de recharge doublé, Soutien du Test de rechargement

> « Your weapon holds Rating shots, automatically reloading after each time you fire. When you use all your shots, you must fully reload the weapon using the normal rules. » — `CRB 086 l.266`

> « The weapon is slow to reload. Once you have used such a weapon, you must then spend a number of Actions equal to the weapon's *Reload* Rating before you can use it again. If a *Repeater* weapon has unfired shots, it needs 1 less Action to reload. » — `CRB 086 l.296`

> « You reload ranged weapons with practised ease. When using a weapon with the *Reload* Flaw, reduce the number of the *Reload*  Flaw by 1. » — `CRB 021 l.498`

**Voir aussi** :

- [TAKING YOUR TURN — Move, Action et Free Actions](#taking-your-turn--move-action-et-free-actions)
- [Ranged Combat — opposition au tir, Weapon Groups et Reach](#ranged-combat--opposition-au-tir-weapon-groups-et-reach)
- fiche [`equipement`](equipement.md) — Qualities et Flaws (`CRB 086`)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatlectures-maison-equipe-plancher-equipage-et-interruption)

---

## Combat Modifiers — tables de modificateurs, Aimed Shots et Called Shots

### Règle

#### Au corps à corps › Bonus et malus au corps à corps

Sans rien de tout cela, le Test est Intermédiaire (+0 DR). Tout s'additionne au DR de l'attaquant, jamais à celui du défenseur. (CRB 036 l.149, CRB 036 l.151)

- **+2 DR** : cible encerclée. (CRB 036 l.167)
- **+1 DR** : cible en sous-nombre : au moins deux Engagés contre un. (CRB 036 l.167, CRB 036 l.191)
- **+1 DR** : cible Surprise. La règle de l'État dit +2 DR. (CRB 036 l.168, CRB 042 l.123)
- **+1 DR** : cible Empêtrée. (CRB 036 l.170)
- **+1 DR** : tu es en hauteur. (CRB 036 l.169)
- **−1 DR** : tu es À Terre. (CRB 036 l.169)
- **−1 DR** : la cible est en hauteur. (CRB 036 l.171)
- **−1 DR** : tu es dans la boue, l'eau ou un terrain difficile. (CRB 036 l.167)
- **−1 DR** : endroit étroit, avec une arme d'Allonge Moyenne. (CRB 036 l.168)
- **−2 DR** : endroit étroit, avec une arme plus longue. (CRB 036 l.168)
- **−2 DR** : arme en main secondaire. (CRB 036 l.170)
- **−2 DR** : tu vises une localisation précise. (CRB 036 l.179)

### Preuves

Les Combat Tests sont **en général Challenging (+0 SL)** ; les circonstances peuvent accorder un modificateur de SL positif ou négatif aux Ranged ou Melee Tests (`CRB 036 l.149`). **Ces modificateurs ne s'appliquent qu'aux Attack Tests**, jamais aux Tests faits pour s'opposer à une attaque : le +1 SL qu'un attaquant tire de l'outnumbering n'inflige pas automatiquement –1 SL au Melee Test du défenseur qui pare le coup (`CRB 036 l.151`). Modificateurs de SL et moment d'application : [SL Modifiers](tests.md#sl-modifiers--origine-moment-dapplication-et-marge-du-gm).

**Modificateurs d'une Ranged Attack** : on additionne tous ceux qui s'appliquent (`CRB 036 l.153-161`).

| Bonus | Malus |
|---|---|
| Cible plus grande que soi : +1 SL ; Monstrueuse : +2 SL | Cible plus petite que soi : −1 SL (*Size*, page 360) |
| Portée Short : +1 SL ; Point Blank : +2 SL | Portée Long : −1 SL ; Extrême : −2 SL |
| Cible *Surprised* : +1 SL | Cible à couvert ou *Prone* : −1 SL |
| Une Action passée à viser cette cible au Turn précédent : +1 SL | Brouillard ou faible lumière : −1 SL ; pluie et vent : −2 SL ; temps extrême ou noir complet : −3 SL |
| | Tireur qui s'est déplacé avant de tirer : −1 SL |

> Verbatim (`CRB 036 l.153-161`) :
>
> | Positive Modifiers | Negative Modifiers |
> |---|---|
> | Size is larger than you (+1 SL) or Monstrous (+2 SL) | Target is smaller than you (-1 SL), see Size (page 360) |
> | Range is Short (+1 SL) or Point Blank (+2 SL) | Range is Long (-1 SL), or Extreme (-2 SL) |
> | Target is Surprised (+1 SL) | Target is in cover or Prone (-1 SL) |
> | You spent an Action last Turn aiming at the target (+1 SL) | Fog or poor lighting (-1 SL), rain and wind (-2 SL) or extreme weather or pitch blackness (-3 SL) |
> | | Attacker moved before firing (-1 SL) |

Les bandes de portée : Point Blank = 4 yards, Short = Range ÷ 2, Long = Range × 2, Extreme = Range × 3 (`CRB 086 l.120-128`, aire `equipement`).

**Modificateurs d'une Melee Attack** : on additionne tous ceux qui s'appliquent (`CRB 036 l.163-171`).

| Bonus | Malus |
|---|---|
| Cible Outnumbered : +1 SL ; Surrounded : +2 SL | Attaquant dans la boue, dans l'eau ou en terrain difficile : −1 SL |
| Cible *Surprised* : +1 SL | Attaquant dans un espace clos avec une arme d'Allonge Moyenne : −1 SL ; plus longue : −2 SL |
| Attaquant en hauteur : +1 SL | Attaquant *Prone* : −1 SL |
| Cible *Entangled* : +1 SL | Arme dans la main secondaire : −2 SL |
| | Défenseur en hauteur : −1 SL |

> Verbatim (`CRB 036 l.163-171`) :
>
> | Positive Modifiers | Negative Modifiers |
> |---|---|
> | Target is outnumbered (+1 SL) or surrounded (+2 SL) | Attacker is in mud, water, or difficult terrain (-1 SL) |
> | Target is Surprised (+1 SL) | Attacker is in an enclosed space with a weapon of Average (-1 SL) or greater (-2 SL) reach. |
> | Attacker has high ground (+1 SL) | Attacker is Prone (-1 SL) |
> | Target is Entangled (+1 SL) | Attacker's weapon is in the off-hand (-2 SL) |
> | | Defender has high ground (-1 SL) |

### Aimed Shots

En dépensant une **Action à viser** sa cible, on gagne **+1 SL au prochain tir contre elle** ; il faut avoir l'arme en main, et le bonus est **perdu si l'on fait autre chose** avant de tirer, comme se déplacer ou se défendre (`CRB 036 l.175`). C'est aussi une ligne de la table (`CRB 036 l.160`).

**Lecture maison révisable** (#6790) : « if you do anything else before taking your shot » (`CRB 036 l.175`) couvre tout geste du tireur, soit une autre Action, un Move, une Free Action ou une défense **jetée** (contre une attaque, une manœuvre ou un Sort). Un déplacement subi, une attaque reçue sans défense jetée et un Test passif (Endurance, Cool) la laissent ; annuler le Move la rend. Viser une autre cible reste ouvert et remplace la première. Donnée : `src/data/regles.json › viser`, champs `perdueATout` et `cibleRetenue`.

### Called Shots

Viser une **localisation précise** coûte **–2 SL** à l'Attack Test ; en cas de réussite, l'attaque touche la localisation choisie (`CRB 036 l.179`).

### Écart RAW — la cible Surprised : +1 SL ou +2 SL

Ligne de la table MELEE ATTACK MODIFIERS, cellule `Target is Surprised (+1 SL)` (`CRB 036 l.168`), contre le texte de la Condition :

> « You can take no Action or Move on your Turn and cannot defend yourself in Opposed Tests. Any opponent trying to strike you in melee gains a bonus of +2 SL. » — `CRB 042 l.123`

La table de mêlée donne +1 SL contre une cible *Surprised*, le texte de la Condition +2 SL à qui la frappe en mêlée. Écart RAW, non tranché ici (Condition : aire `etats`).

### Silence RAW — cumul de la table et des Conditions

Le livre ne dit pas si les lignes de table qui nomment une Condition (*Surprised* et *Prone* au tir, `CRB 036 l.159` ; *Surprised* et *Entangled* en mêlée, `CRB 036 l.168`, `CRB 036 l.170`) s'ajoutent aux effets propres de ces Conditions (`CRB 042`) ou les remplacent. Silence RAW, non tranché ici.

**Lecture maison révisable** (#6790) : « Attacker moved before firing » (`CRB 036 l.161`) ne vise que le Mouvement parcouru avant le tir pendant le même Turn, pousser un engin compris ; se déplacer après le tir ne le gêne pas. Donnée : `src/data/regles.json › tir-en-mouvement`, champ `avantLeTir`.

**Sources RAW** :
- `CRB 036 l.149` — Combat Tests en général Challenging (+0 SL), modificateurs de circonstance
- `CRB 036 l.151` — modificateurs réservés aux Attack Tests ; le +1 SL d'outnumbering de l'attaquant n'est pas un –1 SL du défenseur
- `CRB 036 l.153-161` — **RANGED ATTACK MODIFIERS - ADD ALL THAT APPLY**
- `CRB 036 l.163-171` — **MELEE ATTACK MODIFIERS - ADD ALL THAT APPLY**
- `CRB 036 l.175` — **Aimed Shots** : Action de visée, +1 SL au prochain tir sur la cible, perdu si l'on fait autre chose
- `CRB 036 l.179` — **Called Shots** : –2 SL, localisation choisie
- `CRB 086 l.120-128` — bandes de portée (aire `equipement`)
- `CRB 042 l.123` — *Surprised* (aire `etats`)

> « Combat Tests are usually Challenging (+0 SL). Circumstances may grant an SL modifier or penalty to Ranged or Melee Tests. » — `CRB 036 l.149`

> « These modifiers apply to Attack Tests only, not to Tests made to oppose an attack. If an attacker gains +1 SL on a Melee Test due to outnumbering their target, the defender does not automatically suffer -1 SL on a Melee Test made to parry that blow simply because they are outnumbered. » — `CRB 036 l.151`

> « If you spend an Action aiming at your target, you gain +1 SL on your next ranged attack against them. You must have your ranged weapon in hand to aim, and the bonus is lost if you do anything else before taking your shot, such as moving or defending yourself. » — `CRB 036 l.175`

> « If you wish to target a specific Hit Location, you take a -2 SL penalty to your Attack Test. If you succeed, the attack hits whichever location you wish. » — `CRB 036 l.179`

**Voir aussi** :

- [ATTACKING — les quatre étapes de l'attaque](#attacking--les-quatre-étapes-de-lattaque)
- [Outnumbering — Outnumbering et Surrounded](#outnumbering--outnumbering-et-surrounded)
- [Advantage and Disadvantage in combat — inventaire des sources](#advantage-and-disadvantage-in-combat--inventaire-des-sources)
- [SL Modifiers — origine, moment d'application et marge du GM](tests.md#sl-modifiers--origine-moment-dapplication-et-marge-du-gm)
- [DIFFICULTY AND CHARACTER MODIFIERS — DIFFICULTY TABLE](tests.md#difficulty-and-character-modifiers--difficulty-table)
- [Surprised — surpris](etats.md#surprised--surpris), [Prone — à terre](etats.md#prone--à-terre), [Entangled — entravé : STRENGTH OF MATERIALS](etats.md#entangled--entravé--strength-of-materials) (`CRB 042`)
- fiche [`equipement`](equipement.md) — portées, Reach (`CRB 086`)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatsilence-raw-cumul-de-la-table-et-des-conditions)

---

## Helpless Targets — les cibles sans défense

### Règle

#### Quand ça touche › Une cible sans défense

**Cible endormie, inconsciente, ou qui choisit de ne pas se défendre.** Au corps à corps ou à bout portant, tu ne lances pas : tu touches et tu choisis ton résultat. Si tu choisis un Coup critique, tu choisis aussi l'endroit. Pour un jeu plus mortel, le MJ peut décider qu'une telle attaque tue. (CRB 036 l.183, CRB 036 l.185, CRB 036 l.187)

### Preuves

Contre une cible **endormie, inconsciente ou autrement Helpless**, une **Melee Attack** (ou une **Ranged Attack à Point Blank Range**) ne se lance pas : on **choisit le résultat** du jet d'attaque. On **touche automatiquement**, et l'on peut **choisir la localisation** si l'on obtient un **Critical Hit** (`CRB 036 l.183`). Si le GM préfère un jeu plus létal, une telle attaque **tue simplement** la cible (`CRB 036 l.185`) — option de table explicite. Enfin, qui **peut** s'opposer à une attaque mais **choisit de ne pas le faire** compte comme Helpless (`CRB 036 l.187`).

La Condition *Unconscious* rend Helpless en renvoyant à cette règle (aire `etats`, `CRB 042 l.131`).

**Lecture maison révisable** (#6790) : renoncer à s'opposer (`CRB 036 l.187`) se choisit dans la fenêtre de défense, une fois l'attaque lancée ; le coup de corps à corps ou à bout portant prend alors le résultat choisi (`CRB 036 l.183`) à la place du dé jeté, un tir de plus loin garde le sien, sans opposition. Donnée : `src/data/regles.json › cible-sans-defense`, champ `defenseRenoncable`.

### Silence RAW — le choix d'un double contre une cible Helpless

Le résultat étant **choisi**, rien n'empêche dans le texte de choisir un double (donc un Critical Hit, `CRB 036 l.72`) ni n'impose de choisir le résultat qui maximise le SL. Le livre ne borne pas ce choix (« you choose the result of your attack roll instead of rolling », `CRB 036 l.183`). Silence RAW, non tranché ici.

**Sources RAW** :
- `CRB 036 l.183` — Melee Attack ou Ranged Attack à Point Blank contre une cible Helpless : résultat choisi, touche automatique, localisation choisie sur Critical Hit
- `CRB 036 l.185` — option létale : l'attaque tue
- `CRB 036 l.187` — renoncer à s'opposer = Helpless
- `CRB 042 l.131` — *Unconscious* : Helpless (aire `etats`)

> « When making a Melee Attack (or a Ranged Attack at Point Blank Range) against a sleeping, unconscious, or otherwise Helpless target, you choose the result of your attack roll instead of rolling. You automatically hit and may choose the Hit Location if you score a Critical Hit. » — `CRB 036 l.183`

> « If the GM prefers a more lethal game, any such attack against a Helpless target simply kills them. » — `CRB 036 l.185`

> « If you can Oppose an attack but choose not to, you count as Helpless. » — `CRB 036 l.187`

**Voir aussi** :

- [Critical Hits and Fumbles — OOPS! TABLE et Misfires](#critical-hits-and-fumbles--oops-table-et-misfires)
- [ATTACKING — les quatre étapes de l'attaque](#attacking--les-quatre-étapes-de-lattaque)
- [Unconscious — inconscient, Helpless et réveil](etats.md#unconscious--inconscient-helpless-et-réveil) (`CRB 042`)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatsilence-raw-le-choix-d-un-double-contre-une-cible-helpless)

---

## Outnumbering — Outnumbering et Surrounded

### Règle

#### Au corps à corps › Bonus et malus au corps à corps

**En sous-nombre.** Votre camp a au moins deux fois plus d'Engagés que le sien dans cette mêlée. Une créature Grande compte pour deux, Énorme pour trois, Monstrueuse pour quatre ; mais pour une seule quand c'est elle qui est en surnombre. (CRB 036 l.191, CRB 115 l.246, CRB 115 l.250-252, CRB 115 l.256)

**Encerclé.** La cible n'a aucune issue. Il y faut en général trois attaquants, ou deux dans un endroit étroit. (CRB 036 l.195)

### Preuves

**Outnumbering.** On surpasse en nombre un adversaire **seulement si son camp compte au moins deux fois plus de combattants Engaged** que le sien ; **seuls les combattants Engaged les uns avec les autres** comptent ; au doute, **le GM décide** (`CRB 036 l.191`). Le Talent *Combat Master* fait compter son porteur pour deux (aire `talents`, `CRB 021 l.137`) ; une créature compte selon sa Taille **quand on cherche si elle est surpassée en nombre** (`CRB 115 l.246`), et l'exemple compte aussi selon leur Taille les créatures du camp qui surpasse (`CRB 115 l.254`) ; seule exception, une créature qui en surpasse de **plus petites** qu'elle compte pour une (`CRB 115 l.256`) (aire `bestiaire`, `CRB 115 l.244-256`).

> « Larger creatures count as several creatures for the sake of working out if they are outnumbered in combat. » — `CRB 115 l.246`

> « So, you would need 4 *Size (Average)* creatures to outnumber a *Size (Large)* creature by 2 to 1, or 4 *Size (Large)* creatures to outnumber a *Size (Monstrous)* creature by 2 to 1. » — `CRB 115 l.254`

> « Conversely, since larger opponents are daunting enough, they do not count as multiple opponents when working out if they receive a bonus for outnumbering smaller creatures. Thus, 2 *Size (Large)* Ogres outnumber 1 *Size (Average)* Human 2 to 1, not 4 to 1. » — `CRB 115 l.256`

**Surrounded.** Une cible est encerclée si elle n'a **aucune voie de fuite** ; cela exige en général **au moins trois attaquants**, deux pouvant suffire dans un espace confiné comme un tunnel ou un couloir étroit (`CRB 036 l.195`).

**Effets en combat** : +1 SL / +2 SL aux Melee Attacks contre une cible Outnumbered / Surrounded (`CRB 036 l.167`), sans –1 SL symétrique au Melee Test du défenseur (`CRB 036 l.151`, topic Combat Modifiers) ; Disengage avec Disadvantage si Outnumbered, impossible si Surrounded (`CRB 035 l.49`) ; Flee possible même Surrounded (`CRB 035 l.55`).

**Sources RAW** :
- `CRB 036 l.191` — **Outnumbering** : au moins deux fois plus de combattants Engaged, seuls les Engaged comptent, le GM tranche au doute
- `CRB 036 l.195` — **Surrounded** : aucune voie de fuite, en général trois attaquants, deux en espace confiné
- `CRB 021 l.137` — *Combat Master* (aire `talents`)
- `CRB 115 l.244-256` — **Outnumbering Larger Creatures** : compte par Taille (`l.246`), exemple qui compte aussi le camp qui surpasse (`l.254`), exception du plus grand qui surpasse plus petit (`l.256`) (aire `bestiaire`)

> « You outnumber an opponent only if your side has at least twice as many Engaged combatants as theirs. Only combatants Engaged with one another count when determining this. If there is any doubt, the GM decides who outnumbers whom. » — `CRB 036 l.191`

> « A target is surrounded if they have no route of escape. This usually requires at least three attackers, though two may suffice in a confined space such as a tunnel or narrow hallway. » — `CRB 036 l.195`

**Voir aussi** :

- [Combat Modifiers — tables de modificateurs, Aimed Shots et Called Shots](#combat-modifiers--tables-de-modificateurs-aimed-shots-et-called-shots) — +1 SL / +2 SL d'outnumbering et de surrounded
- [ENGAGED — Charging, Disengaging et Fleeing](#engaged--charging-disengaging-et-fleeing)
- aire `talents` (fiche à extraire) — *Combat Master*
- aire `bestiaire` — **Outnumbering Larger Creatures** (`CRB 115`)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatoutnumbering-outnumbering-et-surrounded)

---

## Shooting into a Group — tirer dans un groupe ou dans une mêlée

### Règle

#### À distance › Tirer dans un groupe ou une mêlée

**Tirer dans la mêlée.** Désavantage. Si c'est lui qui te fait manquer, tu touches un combattant de la mêlée au hasard. Si peu t'importe qui tu touches, tire comme dans un groupe. (CRB 036 l.203, CRB 036 l.205)

**Tirer dans un groupe de six ou plus.** Avantage, mais c'est le MJ qui tire au hasard qui est touché. (CRB 036 l.199)

### Preuves

### Shooting into a Group

Tirer dans un groupe d'**une demi-douzaine ou plus** accorde **Advantage**, mais on **ne choisit pas** quel membre on touche, alliés mêlés compris ; sur une attaque réussie, **le GM tire la cible au hasard** parmi les candidats vraisemblables (`CRB 036 l.199`).

### Shooting into Melee

Les tirs contre des cibles **Engaged** subissent **Disadvantage**. Si ce Disadvantage **fait rater** une attaque qui aurait autrement touché, on touche à la place **un combattant engagé dans la mêlée**, tiré au hasard par le GM (`CRB 036 l.203`). Si l'on se moque de qui l'on touche, on traite la mêlée comme un **groupe** (Shooting into a Group) (`CRB 036 l.205`).

### Silence RAW — la mêlée de moins de six traitée en groupe

Shooting into a Group exige au moins une demi-douzaine de cibles (`CRB 036 l.199`) ; Shooting into Melee permet de traiter **la mêlée** en groupe (« If you do not care who you hit, treat the melee as a group instead » — `CRB 036 l.205`) sans redire ce seuil. Le livre ne dit pas si une mêlée de moins de six combattants peut être traitée en groupe, ni si elle donne alors Advantage. Silence RAW, non tranché ici.

**Sources RAW** :
- `CRB 036 l.199` — **Shooting into a Group** : six ou plus, Advantage, cible tirée au hasard par le GM
- `CRB 036 l.203` — **Shooting into Melee** : Disadvantage ; raté dû au Disadvantage → un combattant engagé dans la mêlée est touché, au hasard
- `CRB 036 l.205` — option : traiter la mêlée comme un groupe

> « Shooting into a group of half a dozen or more grants Advantage, but you cannot choose which member of the group you hit, including any allies mixed into the fray. On a successful attack, the GM randomly determines the target from among the likely candidates. » — `CRB 036 l.199`

> « Ranged attacks against Engaged targets suffer Disadvantage. If this causes an attack that would otherwise have hit to miss, you instead hit a combatant engaged in the melee chosen at random by the GM. » — `CRB 036 l.203`

> « If you do not care who you hit, treat the melee as a group instead (see **Shooting into a Group**). » — `CRB 036 l.205`

**Voir aussi** :

- [Advantage and Disadvantage in combat — inventaire des sources](#advantage-and-disadvantage-in-combat--inventaire-des-sources)
- [Ranged Combat — opposition au tir, Weapon Groups et Reach](#ranged-combat--opposition-au-tir-weapon-groups-et-reach)
- [ADVANTAGE AND DISADVANTAGE — inversion des chiffres et cumul](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatsilence-raw-la-melee-de-moins-de-six-traitee-en-groupe)

---

## Two-weapon Fighting — le combat à deux armes

### Règle

#### Deux armes › Tes deux mains

- **Une arme dans chaque main** : n'importe quelles armes à une main. (CRB 036 l.213)
- **Main secondaire** : −2 DR. (CRB 036 l.215)
- **Talent *Ambidextre*** : aucun malus. (CRB 021 l.25)
- **Parer de la main secondaire** : sans malus avec une arme de Parade. (CRB 086 l.246)

#### Deux armes › Attaquer des deux

1. **Attaque avec une arme.** (CRB 036 l.214)
2. **Perds l'Élan pour attaquer aussitôt avec l'autre**, −2 DR si c'est ta main secondaire. (CRB 036 l.214, CRB 036 l.215)

- **Arme de Parade en second** : si la première attaque a touché, la cible ne peut pas se défendre. (CRB 086 l.246)
- **Talent *Maniement de deux armes*** : tu ne perds pas l'Élan. Dagues et couteaux deviennent des armes de Parade. (CRB 021 l.232)
- **Une seule attaque de plus par Tour** se paie avec l'Élan. (CRB 037 l.21)

### Preuves

Avec une arme dans chaque main (`CRB 036 l.211-215`) :

- on peut manier **deux armes à une main quelconques** ;
- **après avoir attaqué avec une arme**, on peut **dépenser le Momentum** pour **attaquer immédiatement avec l'arme de l'autre main** ;
- les attaques de la **main secondaire** subissent **–2 SL** (même valeur dans la table des modificateurs, `CRB 036 l.170`).

Les Talents *Ambidextrous* et *Dual Wielder* atténuent ces pénalités (`CRB 036 l.217` ; aire `talents`, `CRB 021 l.23-25`, `CRB 021 l.230-232`). Cette attaque supplémentaire tombe sous la limite **MOMENTUM AND EXTRA ATTACKS** (une par Turn, `CRB 037 l.21`).

*Ambidextrous* lève le –2 SL des Tests qui reposent sur la seule main secondaire, attaques comprises (`CRB 021 l.25`). Une arme dotée de la Quality ***Parry*** (Buckler, Main Gauche, Swordbreaker, `CRB 086 l.74-78`) ignore le –2 SL de la main secondaire quand elle défend, et la seconde attaque faite avec elle est Unopposed si la première a touché (`CRB 086 l.246`, aire `equipement`). Le –2 SL s'applique aussi à la Parade de la main secondaire, sauf arme *Parry* (arbitrage Q3, #6163, 2026-12-07). Le Buckler est aussi un *Shield* : 1 AP, et +1 SL en opposition qui ne se cumule pas avec *Defensive* (`CRB 087 l.34`, `CRB 087 l.63`).

*Dual Wielder* dispense de perdre le Momentum pour l'attaque de la seconde arme, et donne la Quality *Parry* aux Daggers, Knives et armes semblables en combat à deux armes (`CRB 021 l.232`). Le livre n'exige pas que la première attaque touche (`CRB 036 l.214`) : une Melee ratée fait perdre le Momentum (`CRB 037 l.17`), qui ne paie alors plus la seconde.

Cible de la seconde attaque : le livre ne la nomme pas (`CRB 036 l.214`). Lecture maison (#6163) : elle vise la cible de la première, dont *Parry* suppose les défenses compromises (`CRB 086 l.246`) ; si l'arme de l'autre main ne l'atteint plus, l'attaque n'est pas offerte.

Une arme qui en vaut deux (la *Rune of Fury*, #7464). Lecture maison : avec *Dual Wielder*, elle offre une fois, après un coup de cette arme, l'attaque de la seconde arme sans Momentum, contre la même cible et à –2 SL (`CRB 021 l.232`, `CRB 036 l.214-215`).

**Sources RAW** :
- `CRB 036 l.211-215` — deux armes à une main ; Momentum dépensé pour attaquer de l'autre main ; –2 SL en main secondaire
- `CRB 036 l.217` — *Ambidextrous*, *Dual Wielder*
- `CRB 037 l.21` — une attaque supplémentaire payée en Momentum par Turn
- `CRB 021 l.25` — *Ambidextrous* (aire `talents`)
- `CRB 021 l.232` — *Dual Wielder* (aire `talents`)
- `CRB 086 l.246` — Quality *Parry* (aire `equipement`)
- `CRB 087 l.34`, `CRB 087 l.63` — Quality *Shield*, Buckler (aire `equipement`)

> « - You may wield any two one-handed weapons.
> - After attacking with one weapon, you may spend Momentum (page 168) to immediately attack with the weapon in your other hand.
> - Attacks made with your off hand suffer -2 SL. » — `CRB 036 l.213-215`

> « **Note:** The *Ambidextrous* and *Dual Wielder* Talents can mitigate penalties associated with two-weapon fighting. » — `CRB 036 l.217`

> « You have a knack for fighting with a weapon in each hand. When fighting with two weapons (see page 167), you do not have to lose Momentum in order to make a free attack with a second weapon. Additionally, when fighting with two weapons, Daggers, Knives, and similar weapons you wield gain the *Parry* Quality. » — `CRB 021 l.232`

> « You can use your off-hand far better than most folk, either by training or innate talent. You do not suffer the –2 SL penalty to Tests relying solely on your secondary hand, including attacks made with weapons held in that hand. » — `CRB 021 l.25`

> « *Parry* weapons are light, defensive implements designed for dual wielding. *Parry* weapons used to defend against attacks ignore the normal –2 SL off hand penalty (see page 166). When dual wielding, if your first attack hits, the second attack is Unopposed if made with a *Parry* weapon, as your agile weapon slips past your opponent's compromised defences. » — `CRB 086 l.246`

> « When Opposing an attack with *Dodge* or *Melee*, a shield provides +1 SL (this does not stack with the *Defensive* Quality) and applies its AP should the attack hit you. » — `CRB 087 l.34`

> « | Buckler                         | 1 GC      | 1   | Common       | –                | –          | 1  | Shield                   | » — `CRB 087 l.63`

**Voir aussi** :

- [MOMENTUM — gagner, perdre et dépenser le Momentum](#momentum--gagner-perdre-et-dépenser-le-momentum)
- [Combat Modifiers — tables de modificateurs, Aimed Shots et Called Shots](#combat-modifiers--tables-de-modificateurs-aimed-shots-et-called-shots)
- aire `talents` (fiche à extraire) — *Ambidextrous*, *Dual Wielder*

**Implémente :** [État calculé](../implemente.generated.md#5ecombattwo-weapon-fighting-le-combat-a-deux-armes)

---

## Unarmed Combat — Grappling et attaques Undamaging

### Règle

#### Mains nues › Frapper

**Test de Corps à corps (Bagarre)**, comme toute attaque. (CRB 036 l.221)

**Dégâts** : ton Bonus de Force, + DR. Sans griffes ni crocs, tes coups sont Inoffensifs : l'armure de la cible est doublée, et le coup peut ne rien lui enlever. Pour une Blessure critique, lance deux fois et garde le plus bas. (CRB 086 l.69, CRB 036 l.233)

#### Empoigner › Saisir

**À mains nues, dis-le avant de lancer.** Si tu gagnes l'échange, pas de Dégâts : vous êtes Empoignés, et ton adversaire est Empêtré. (CRB 036 l.225)

#### Empoigner › À ton Tour, empoigné

**Ton Action est un Test opposé de Force.** Gagné, choisis : (CRB 036 l.225)

- tu le blesses : Bonus de Force + DR, sans compter l'armure, à l'endroit donné par ton jet ; (CRB 036 l.227)
- tu lui donnes un État Empêtré, et 1 de plus par DR après le premier ; (CRB 036 l.228)
- tu perds un État Empêtré, et 1 de plus par DR après le premier. (CRB 036 l.229)

### Preuves

Un Melee (Brawling) Test réussi à mains nues se traite **comme tout autre Test de combat**, avec **une option de plus** : la lutte (`CRB 036 l.221`).

### Grappling — la lutte

Au lieu d'infliger des dégâts par une attaque à mains nues, on peut tenter d'**agripper et immobiliser** l'adversaire ; il faut **déclarer cette intention avant le jet pour toucher** (`CRB 036 l.225`) :

- si l'on **gagne l'Opposed Test**, on est en **lutte** (Grappling) avec l'adversaire, qui gagne une Condition ***Entangled*** (aire `etats`, `CRB 042 l.75-89`) ;
- si l'on **commence son Turn en lutte**, on doit faire un **Opposed Strength Test** en guise d'Action ; si on le gagne, on choisit **une** option (`CRB 036 l.227-229`) :
  - infliger **SB + SL** de dégâts, la localisation étant tirée du jet de Strength Test, **en ignorant les Armour Points** ;
  - donner à l'adversaire **une Condition *Entangled*, plus une par SL après le premier** ;
  - **se retirer une Condition *Entangled***, plus une par SL après le premier.

### Undamaging and Unarmed Attacks

Sans griffes, crocs ou autre arme naturelle, les attaques **sans arme** sont ***Undamaging*** : les **AP de la cible sont doublés**, l'attaque **n'inflige pas le minimum d'1 Wound**, et si une **Critical Wound** est infligée, on **lance deux fois** sur la table et l'on garde **le résultat le plus bas** (`CRB 036 l.233`). La même Flaw est définie pour les armes à l'aire `equipement` (`CRB 086 l.302-304`).

### Silence RAW — la sortie de la lutte et le Turn de l'adversaire

Le livre dit ce que fait celui qui **commence son Turn** en lutte (`CRB 036 l.225`), mais pas comment la lutte **prend fin**, ni ce que peut faire l'adversaire agrippé à son propre Turn, au-delà de la règle générale de la Condition *Entangled* (retrait par Opposed Strength Test contre la source, `CRB 042 l.77`). Silence RAW, non tranché ici.

### Silence RAW — la localisation tirée du Strength Test

L'option de dégâts lit la localisation « using your Strength Test roll » (`CRB 036 l.227`) sans dire si ce jet s'inverse comme à l'étape 2 de l'attaque (`CRB 036 l.19`). Silence RAW, non tranché ici.

### Silence RAW — le tiers qui frappe un combattant en lutte

Le CRB ne donne aucun modificateur à qui attaque un combattant en lutte sans l'être lui-même : le +20 / +10 selon l'Avantage des lutteurs est une règle du 4e (fiche `4e/combat.md`), sans équivalent au Grappling (`CRB 036 l.223-229`). Au 5e, seuls comptent les effets d'*Entangled* (`CRB 042 l.75-89`).

**Sources RAW** :
- `CRB 036 l.221` — Melee (Brawling) traité comme tout Test de combat, plus l'option de lutte
- `CRB 036 l.225` — **Grappling** : déclaration avant le jet ; victoire → lutte et *Entangled* ; début de Turn en lutte → Opposed Strength Test en Action
- `CRB 036 l.227-229` — trois options de la lutte gagnée : SB + SL ignorant les AP ; *Entangled* + 1 par SL après le premier ; retrait d'*Entangled* + 1 par SL après le premier
- `CRB 036 l.233` — **Undamaging and Unarmed Attacks** : AP doublés, pas de minimum d'1 Wound, Critical Wound lancée deux fois, le plus bas
- `CRB 042 l.75-89` — *Entangled* (aire `etats`)
- `CRB 086 l.302-304` — Flaw *Undamaging* (aire `equipement`)

> « Not every fight in **WFRP** involves guns or swords. Many conflicts are settled with good old-fashioned fisticuffs. A successful Melee (Brawling) Test for unarmed combat is handled in the same way as any other combat Test, but you have one extra option: you may enter a Grapple! » — `CRB 036 l.221`

> « Instead of inflicting damage with an unarmed attack, you can attempt to Grapple and immobilise your opponent. You must declare this is your intent before rolling to hit your opponent. If you win the Opposed Test, you and your opponent are Grappling and your opponent gains an *Entangled* Condition (page 186). If you begin your Turn Grappling, you must make an Opposed Strength Test for your Action. If you win, you can do one of the following: » — `CRB 036 l.225`

> « - Deal SB + SL Damage using your Strength Test roll to determine the Hit Location affected. You ignore any Armour Points as you wrench arms and pull muscles.
> - Give your opponent an *Entangled* Condition, plus one more for each SL after the first.
> - Remove an *Entangled* Condition from yourself, plus one more for each SL after the first. » — `CRB 036 l.227-229`

> « For those lacking claws, fangs, or some other natural enchancement, attacks made without a weapon are *Undamaging*. Any AP the target posses are doubled, attacks do not inflict a minimum of 1 Wound, and, if a Critical Wound is inflicted, roll twice on the Critical Wound table and choose the lower result. » — `CRB 036 l.233` (« enchancement » et « posses » sont la graphie du livre)

**Voir aussi** :

- [ATTACKING — les quatre étapes de l'attaque](#attacking--les-quatre-étapes-de-lattaque) — minimum d'1 Wound
- [Entangled — entravé : STRENGTH OF MATERIALS](etats.md#entangled--entravé--strength-of-materials) (`CRB 042`)
- fiche [`equipement`](equipement.md) — Flaw *Undamaging* (`CRB 086`)
- [Critical Wounds — les deux voies et la perte de Wounds additionnelle](traumatisme.md#critical-wounds--les-deux-voies-et-la-perte-de-wounds-additionnelle) (`CRB 038`)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatsilence-raw-la-localisation-tiree-du-strength-test)

---

## Mounted Combat — le combat monté

### Règle

#### À ton tour › Se déplacer en selle

**Te déplacer.** Tu utilises le Mouvement de ta monture. (CRB 036 l.239)

**Sprinter, sauter ou Charger.** Test de Chevaucher, en Action gratuite. Avec le Mouvement de ta monture, si l'action demande un Test. (CRB 036 l.239)

**Terrain difficile, gué, monture qui prend peur.** Un Test, en général avec tes Compétences et non celles de la monture. Ailleurs, aucun Test pour avancer. (CRB 032 l.53)

**Acrobatie en selle.** Sauter sur un chariot, hisser un allié au galop : la Compétence qui convient ou Chevaucher, la plus basse des deux. Raté, c'est le plus souvent une chute de 2 mètres. (CRB 032 l.53)

#### À ton tour › Attaquer en selle

**Ta cible est plus petite que ta monture.** Avec une arme de Cavalerie, Avantage à ton Test de Corps à corps : tu peux inverser les dés si c'est mieux. (CRB 036 l.240)

**Tu Charges.** Compte les Dégâts de ton arme avec le Bonus de Force de ta monture. (CRB 036 l.243)

#### À ton tour › Faire agir la monture

**Tu lui commandes une Action.** Test de Chevaucher. Sans Test avec le Talent Cavalier émérite. (CRB 021 l.538) <!-- id: ordre-5e -->

**Le Talent Cavalier émérite.** Avantage aux Tests de Chevaucher qui restent à faire, et +1 au Mouvement de la monture dans une Poursuite. (CRB 021 l.538)

**Elle piétine.** Contre un ennemi plus petit qu'elle, une attaque gratuite, en perdant l'Élan : Corps à corps (Bagarre), avec son Bonus de Force en Dégâts. (CRB 115 l.260)

**Elle quitte le combat.** Elle n'a pas à se Désengager d'ennemis plus petits qu'elle. (CRB 115 l.238)

#### Quand on attaque › Se défendre en selle

**Tu Esquives.** Désavantage à ton Test, sauf avec le Talent Acrobaties équestres. (CRB 036 l.244)

#### Quand on attaque › Attaquer un cavalier

**Choisis ta cible.** Le cavalier ou sa monture, à chaque attaque. (CRB 036 l.241)

**Tu vises le cavalier au corps à corps.** Désavantage si tu es plus petit que sa monture, sauf avec une arme d'Allonge Longue ou plus. (CRB 036 l.241)

#### Quand on attaque › Se défendre contre une monture

**Elle est plus grande que toi.** Au Corps à corps, tu te défends à −2 DR. L'Esquive n'a pas ce malus. (CRB 115 l.230)

**Test opposé de Force contre elle.** Plus grande que toi d'une catégorie, elle gagne, sauf si tu obtiens un Critique : comparez alors vos DR. De deux catégories, elle gagne toujours. (CRB 115 l.242)

**Elle est agressive.** Elle te fait Peur si elle est plus grande que toi. (CRB 115 l.234, CRB 036 l.246)

#### Quand ça tourne mal › La monture prend peur

**Elle est Nerveuse.** Au premier bruit fort, ou devant la magie, elle gagne 3 États Brisé. (CRB 105 l.201)

#### Quand ça tourne mal › Tomber de selle

**Dégâts de la chute.** 3 par mètre − Bonus d'Endurance. L'armure ne protège pas. S'il perd plus de Blessures que son Bonus d'Endurance : Test de Résistance Intermédiaire (+0 DR) ; raté, il est À Terre avec une Blessure critique à la jambe. (CRB 037 l.45)

#### Ta monture › Dressée ou pas

**Elle est Dressée (Guerre).** Elle a +10 en Capacité de Combat et ne craint pas les bruits forts. (CRB 115 l.354)

**Elle n'est pas Dressée (Guerre).** Désavantage à tous les Tests qui la concernent, et elle s'enfuira très probablement, quoi que tu veuilles. (CRB 032 l.55, CRB 036 l.242)

### Preuves

Le combat monté suit les règles ordinaires, **avec ces ajouts** (`CRB 036 l.237-244`) :

- pour le Move, le cavalier a le **Movement Attribute de sa monture** ; il fait ses **Ride Tests en Free Action** pour tout Test de Sprint, Leap, Charge ou similaire, avec le Movement de la monture (`CRB 036 l.239`) ;
- tout **Melee Test fait avec une Cavalry weapon** par un cavalier contre une cible **plus petite que sa monture** gagne **Advantage** (`CRB 036 l.240`) ;
- l'attaquant **choisit** de viser le cavalier ou la monture ; viser le cavalier en mêlée (ou le toucher, etc.) donne **Disadvantage** si l'attaquant est **plus petit que la monture** (*Size*, aire `bestiaire`), **sauf** avec une arme de Reach **Long ou plus** (`CRB 036 l.241`) ;
- pour être efficace au combat, une monture doit avoir le Trait ***Trained (War)*** ; sinon elle subit les pénalités de **Riding a Mount** : Disadvantage à tout Test qui l'implique, et elle fuira très probablement quoi que veuille le cavalier (`CRB 036 l.242` ; aire `deplacement`, `CRB 032 l.55` ; aire `bestiaire`, `CRB 115 l.354`) ;
- en **chargeant**, on peut compter le **Strength Bonus de la monture** pour calculer la Weapon Damage (`CRB 036 l.243`) ;
- monté, on subit **Disadvantage aux Dodge Tests**, sauf avec le Talent ***Trick Rider*** (aire `talents`, `CRB 036 l.244`).

La plupart des montures étant plus grandes que les personnages, elles peuvent causer *Fear* et gagner d'autres avantages de combat (aire `bestiaire`, `CRB 036 l.246`).

**Silence RAW** : le chapitre ne dit pas si une monture *Trained (War)* agit à son propre Turn, avec sa propre Action, ni si elle attaque d'elle-même ; ni `CRB 036 l.242`, ni `CRB 032 l.55`, ni `CRB 115 l.354` ne le règlent. Silence RAW, non tranché ici.

**Lectures maison révisables** (#6163) :

- « every Test involving them » (`CRB 032 l.55`) : tout Test **fait** par la monture chevauchée ou par son cavalier, en bataille ; jamais un Test qui les vise ;
- « most likely they will simply flee » (`CRB 032 l.55`) laisse la fuite au MJ : règle optionnelle maison à modéliser, suivie par #6793 ;
- la Charge montée peut compter le Strength Bonus de la monture : le meilleur des deux Strength Bonus, avec la **Taille du cavalier** (`CRB 036 l.243`) ; les Dégâts de Taille : [`bestiaire.md`](bestiaire.md#trait-size-en-combat) ;
- *Skittish* ne retire pas son Turn à la monture (`CRB 115 l.274`) : la monture chevauchée qui le porte garde son tour ;
- le Sprint monté est une Free Action (`CRB 036 l.239`) : sa distance s'ajoute au Move sans l'entamer, elle se court avant ou après l'Action, et la Charge reste ouverte tant que le Move est intact (#6790) ;
- **un seul Sprint monté par Turn** : le livre ne borne pas les Free Actions et s'en remet au bon sens (`CRB 034 l.39`). Donnée : `src/data/actions.json › course`, champ `coutDuCavalier` (#6790).

**Dépendances** : toucher le cavalier (`CRB 036 l.241`) passe par le Test opposé de toucher (`CRB 070 l.35`, règle `sort-de-contact`), qui lit le même Disadvantage, comme l'Esquive opposée à une manœuvre.

**Sources RAW** :
- `CRB 036 l.237` — le combat monté suit les règles ordinaires, plus les ajouts
- `CRB 036 l.239-244` — les six ajouts : Movement et Ride Tests en Free Action ; Advantage à la Cavalry weapon contre plus petit que la monture ; choix cavalier/monture et Disadvantage du plus petit sans Reach Long ; *Trained (War)* requis, pénalités de la page 157 sinon ; SB de la monture à la charge ; Disadvantage aux Dodge Tests sans *Trick Rider*
- `CRB 032 l.55` — monture sans *Trained (War)* : Disadvantage à tout Test qui l'implique, fuite probable (aire `deplacement`)
- `CRB 115 l.354` — *Trained (War)* : seule une monture qui l'a combat sans Disadvantage à tous les Tests (aire `bestiaire`)
- `CRB 036 l.246` — montures plus grandes : *Fear* et avantages de Size

> « - For the purposes of their Move, riders count as having the Movement Attribute of their mount. Further, riders take Ride Tests as Free Actions for any Tests to Sprint, Leap, Charge, or similar, and use their mount's Movement Attribute.
> - Any Melee Test made with a Cavalry weapon by a rider against a target smaller than their mount gains Advantage.
> - You choose whether to target a rider or their mount. If you attempt to hit the rider in melee, touch them, or similar, you suffer Disadvantage on the Test if you are smaller Size than the mount (see page 360), unless your weapon has a reach of Long or greater.
> - In order for a mount to be effective in combat, it must have the *Trained (War)* Trait (page 363). Otherwise they are subject to the penalties described on page 157.
> - When Charging, you may count as having your mount's Strength Bonus for the purpose of calculating Weapon Damage.
> - When riding, you suffer Disadvantage on Dodge Tests unless you have the *Trick Rider* Talent. » — `CRB 036 l.239-244`

> « **Note:** Most mounts are bigger than Characters, meaning they may cause *Fear* and gain other combat advantages as explained on page 360. » — `CRB 036 l.246`

> « For more on mounts in combat, see page 168. Mounts that do not have the *Trained (War)* Trait are worse than useless in combat. Apply Disadvantage to every Test involving them, and most likely they will simply flee regardless of the rider's wishes. » — `CRB 032 l.55`

> « **War:** The animal is trained for war, it gains +10 *Weapon Skill* and may ignore *Skittish* for loud noises. Only mounts with this Trait may be used in combat without suffering Disadvantage to all Tests. » — `CRB 115 l.354`

**Voir aussi** :

- [MOVING IN COMBAT — MOVEMENT TABLE et Sprinting](#moving-in-combat--movement-table-et-sprinting)
- [ENGAGED — Charging, Disengaging et Fleeing](#engaged--charging-disengaging-et-fleeing)
- [Advantage and Disadvantage in combat — inventaire des sources](#advantage-and-disadvantage-in-combat--inventaire-des-sources)
- aire `bestiaire` — *Size*, *Trained (War)* (`CRB 115`)
- fiche [`deplacement`](deplacement.md) — **Riding a Mount** hors combat (`CRB 032`)
- aire `talents` (fiche à extraire) — *Trick Rider*

**Implémente :** [État calculé](../implemente.generated.md#5ecombatmounted-combat-le-combat-monte)

---

## Scatter — la déviation

### Règle

#### À distance › Arme de jet qui manque

Lance 1d10. T est la cible. (CRB 036 l.250)

| 1 | 2 | 3 |
|---|---|---|
| 4 | T | 5 |
| 6 | 7 | 8 |

(CRB 036 l.252-255)

- **1 à 8** : elle part dans cette direction, à 2d10 mètres, mais jamais plus loin que la moitié de la distance entre toi et la cible. (CRB 036 l.257)
- **9** : elle tombe à tes pieds. (CRB 036 l.257)
- **10** : elle tombe aux pieds de la cible. (CRB 036 l.257)

Sers-t'en chaque fois qu'il faut une direction au hasard. (CRB 036 l.259)

### Preuves

Sur un **Ranged (Throwing) Test raté**, on lance **1d10** et on lit le diagramme ; « T » marque la cible (`CRB 036 l.250`).

Diagramme (`CRB 036 l.252-255`) — verbatim :

| 1 | 2 | 3 |
|---|---|---|
| 4 | T | 5 |
| 6 | 7 | 8 |

- **1–8** donne une **direction** : on lance **2d10** pour la distance de déviation en yards, **sans dépasser la moitié de la distance** entre le lanceur et la cible ;
- **9** : l'arme tombe **aux pieds du lanceur** ;
- **10** : elle tombe **aux pieds de la cible** (`CRB 036 l.257`).

Le Scatter peut servir **chaque fois qu'une direction aléatoire est requise** (`CRB 036 l.259`).

**Sources RAW** :
- `CRB 036 l.250` — Scatter sur un Ranged (Throwing) Test raté
- `CRB 036 l.252-255` — diagramme
- `CRB 036 l.257` — 1–8 direction et 2d10 yards plafonnés à la moitié de la distance ; 9 aux pieds du lanceur ; 10 aux pieds de la cible
- `CRB 036 l.259` — emploi général pour toute direction aléatoire

> « On a failed Ranged (Throwing) Test, roll 1d10 and consult the following diagram to see where your weapon lands. 'T' marks the Target. » — `CRB 036 l.250`

> « A roll of 1–8 provides a direction: roll 2d10 to determine the distance the weapon scatters in yards — it scatters no more than half the distance between you and the target. A roll of 9 and the weapon lands at your feet. A 10, and it lands at your target's feet. » — `CRB 036 l.257`

> « Scatter can be used whenever a random direction is required. » — `CRB 036 l.259`

**Voir aussi** :

- [Ranged Combat — opposition au tir, Weapon Groups et Reach](#ranged-combat--opposition-au-tir-weapon-groups-et-reach)
- fiche [`equipement`](equipement.md) — armes Throwing, Quality *Blast* (`CRB 086`)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatscatter-la-deviation)

---

## MOMENTUM — gagner, perdre et dépenser le Momentum

### Règle

#### Prendre le dessus › En combat

**L'Élan.** Tu l'as ou tu ne l'as pas : le gagner deux fois ne change rien. Chacun suit le sien, et le MJ celui des PNJ. (CRB 037 l.7, CRB 037 l.11)

#### Prendre le dessus › Ce que ça donne

**Un Avantage à tous tes Tests de Corps à corps**, contre n'importe quel adversaire. Rien pour les autres Tests. (CRB 037 l.13)

#### Prendre le dessus › Gagner

- **Tu gagnes un Test opposé de Corps à corps** en combat, en attaque ou en défense. (CRB 037 l.11)
- **Tu charges** une cible à une distance d'au moins ton Mouvement. (CRB 035 l.41)
- **Il rate son désengagement**, ou il fuit alors que vous êtes Engagés. (CRB 035 l.51, CRB 035 l.57)
- **Un allié te le donne** par un Test de Commandement. (CRB 037 l.29)

**Impossible** tant que tu as Peur. (CRB 041 l.25)

#### Prendre le dessus › Perdre

- **Tu rates un Test de Corps à corps**, ou tu perds un Test opposé de Corps à corps même avec des DR. (CRB 037 l.17)
- **Tu subis des Dégâts.** (CRB 037 l.17)
- **Tu reçois un État.** (CRB 037 l.17)
- **Le combat s'arrête**, ou fait une pause. (CRB 037 l.17)

#### Prendre le dessus › Dépenser

**Tu perds l'Élan** pour l'un de ces effets : (CRB 037 l.17)

- te désengager sans malus ; (CRB 035 l.47)
- frapper un adversaire Engagé qui fuit ; (CRB 035 l.57)
- attaquer aussitôt avec ta seconde arme ; (CRB 036 l.214)
- piétiner un adversaire plus petit que toi ; (CRB 115 l.260)
- essayer de le donner à un allié ; (CRB 037 l.29)
- ce que permet un Talent ou un Trait de créature. (CRB 037 l.17)

**Une seule attaque de plus par Tour** se paie ainsi, même si tu regagnes l'Élan. (CRB 037 l.21)

### Preuves

Le **Momentum** est l'état de l'attaquant qui a frappé le premier et bien : il se **gagne** en frappant un adversaire d'une Melee Attack et sert ensuite à **garder la main** (`CRB 037 l.5`). **Tous** les personnages, PNJ compris, l'utilisent ; chaque joueur tient le compte de son Momentum, le GM celui des PNJ (`CRB 037 l.7`) — en notant par exemple un « m » à côté des Wounds, ou un pion près de la figurine (`CRB 076 l.83`).

> **Piège de terminologie.** Dans le CRB, l'**Advantage** est l'inversion des chiffres du d100, distincte du Momentum ([`tests.md`](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul)). L'**Appendix I** convertit : gagner, perdre ou dépenser de l'Advantage d'un matériel antérieur se lit gagner, perdre ou perdre le Momentum (`CRB 116 l.15`, aire `conversion`, fiche à extraire).

### Nature — binaire

On **a le Momentum ou on ne l'a pas** : le gagner deux fois n'a **aucun effet supplémentaire** (`CRB 037 l.11`). Il n'y a ni compteur ni plafond.

### Effet — Advantage aux Melee Tests

Avec le Momentum, on gagne **Advantage** (inversion des chiffres, [`tests.md`](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul)) **à tout Melee Test** que l'on fait — y compris contre un autre personnage que celui « dont » on a tiré le Momentum. **Aucun autre Test** n'en bénéficie (`CRB 037 l.13`). Il vaut pour tout Melee Test que l'on fait, en attaque comme en défense. *Lecture* (non écrite par le livre) : le Melee Test qu'un adversaire oppose à un Disengage (`CRB 035 l.49`) est lui aussi un Melee Test qu'il fait, donc couvert.

### Gagner le Momentum — inventaire

| Déclencheur | Qui gagne | Réf |
|---|---|---|
| Réussir un **Opposed Melee Test** contre un adversaire en combat | le vainqueur | `CRB 037 l.11` |
| **Charger** une cible située au moins à son Movement en yards et dans sa Run range | le chargeur | `CRB 035 l.41` |
| Un adversaire **rate son Disengage** | les adversaires dont il voulait se défaire | `CRB 035 l.51` |
| Un adversaire **fuit** (Flee) | chaque adversaire Engaged, immédiatement | `CRB 035 l.57` |
| **Leadership** : le meneur perd son Momentum, en Free Action, et réussit son Leadership Test | l'allié choisi par le meneur | `CRB 037 l.29` |

Gains propres à un Talent ou à un Trait : *Drilled* (transfert à des alliés au coude à coude, `CRB 021 l.228`), *Slayer* (Momentum automatique quand une créature plus grande le charge, `CRB 021 l.600`) — aire `talents` ; *Grim* (gain en fin de Turn s'il ne l'a pas, `CRB 115 l.122`) — aire `bestiaire`.

### Ce qui empêche de gagner le Momentum

- être sujet à ***Fear*** (aire `psychologie`, `CRB 041 l.25`) ; même blocage du gain par les Traits *Afraid (Target)* et *Fear (Rating)* (aire `bestiaire`, `CRB 115 l.7`, `CRB 115 l.104`) et le Talent *Frightening* (aire `talents`, `CRB 021 l.290`) ;
- une Condition qui le **dit expressément** — par défaut on peut gagner le Momentum sous une Condition (aire `etats`, `CRB 042 l.7`) ;
- le Talent *Distract* d'un adversaire : en utilisant son Move, le porteur fait un Opposed Test d'Athletics, de Perform ou de Sleight of Hand contre la Perception d'une cible à 2 yards ou moins ; s'il le gagne, la cible perd le Momentum et **ne peut le regagner**, ni faire aucun Test avec Advantage, jusqu'à la fin du prochain Turn du porteur (aire `talents`, `CRB 021 l.199`).

### Perdre le Momentum — inventaire

On perd le Momentum (`CRB 037 l.17`) :

- en **ratant un Melee Test**, y compris en **perdant un Opposed Test** où l'on avait obtenu un SL, insuffisant pour battre l'adversaire ;
- en **subissant des dégâts** ;
- en **se voyant infliger une Condition** — redit par le chapitre des Conditions (aire `etats`, `CRB 042 l.7`) ;
- **à la fin du combat**, ou lors de toute **pause dans les combats**.

Perte infligée par un Talent adverse : *Distract* — l'adversaire perd son Momentum, ne peut le regagner ni faire aucun Test avec Advantage jusqu'à la fin du prochain Turn du porteur (aire `talents`, `CRB 021 l.199`).

Le chapitre du GM le rappelle : on peut ôter le Momentum à l'ennemi autrement qu'en gagnant un Opposed Melee Test — un tir qui inflige une Wound, tout ce qui inflige une Condition (`CRB 076 l.81`).

Rétentions propres à un Talent (aire `talents`, non retranscrites) : *Resolute* (garder le Momentum en gagnant une Condition, sur Cool Test, `CRB 021 l.518`), *Reversal* (le garder quand on est frappé alors que son Test a réussi, `CRB 021 l.522`).

### Dépenser le Momentum — chaque option

Constat de vocabulaire : la source emploie indifféremment **« lose »** (`CRB 035 l.47`, `CRB 035 l.57`, `CRB 037 l.29`) et **« spend »** (`CRB 036 l.214`, `CRB 037 l.17`, `CRB 037 l.21`) pour la dépense : dans les deux cas, le Momentum disparaît.

Ce que l'on peut faire en perdant son Momentum :

| Option | Effet | Réf |
|---|---|---|
| **Se désengager** | quitter ses adversaires sans pénalité, puis se déplacer normalement (y compris Charger, courir, reculer pour tirer) | `CRB 035 l.47` |
| **Frapper un fuyard** | une Melee Attack gratuite contre l'adversaire qui fuit (Momentum gagné par sa fuite) | `CRB 035 l.57` |
| **Attaquer de la seconde arme** | après une attaque, attaquer aussitôt de l'autre main (Two-weapon Fighting) | `CRB 036 l.214` |
| **Transférer à un allié** | en Free Action, perdre le Momentum pour un Leadership Test ; réussite → Momentum à un allié choisi | `CRB 037 l.29` |
| **Talents et Creature Traits** | bénéfices nommés par l'entrée (attaque d'une arme secondaire, bile acide…) | `CRB 037 l.17` |

**Talents et Creature Traits qui dépensent le Momentum** :

| Entrée | Aire | Réf |
|---|---|---|
| *Disarm* (rattraper l'arme arrachée) | `talents` | `CRB 021 l.195` |
| *Drilled* (transfert aux alliés porteurs du Talent) | `talents` | `CRB 021 l.228` |
| *Furious Assault* (attaque supplémentaire, une fois par Round) | `talents` | `CRB 021 l.294` |
| *In-fighter* (l'adversaire perd le Momentum pour finir l'in-fighting) | `talents` | `CRB 021 l.336` |
| *Shieldsman* (AP du bouclier à un allié, ou repousser l'adversaire en renonçant aux dégâts) | `talents` | `CRB 021 l.592` |
| *War Wizard* (tenter en Free Action un Spell de Casting Number 5 ou moins) | `talents` | `CRB 021 l.728` |
| *Bite* (Free Attack) | `bestiaire` | `CRB 115 l.27` |
| *Chill Grasp* (attaque en Action) | `bestiaire` | `CRB 115 l.58` |
| *Ghostly Howl* (Free Attack, une fois par Turn : cibles vivantes dans un rayon en yards égal à la Force) | `bestiaire` | `CRB 115 l.118` |
| *Petrifying Gaze* (en Action : une cible vivante en vue, 1 *Stunned* plus 1 par SL au-delà du premier, pierre à 6+ SL) | `bestiaire` | `CRB 115 l.198` |
| *Stomp* (Free Attack) | `bestiaire` | `CRB 115 l.260` |
| *Tail* (Free Attack) | `bestiaire` | `CRB 115 l.312` |
| *Tongue* (Free Attack à distance : Dégâts SB +0, la proie plus petite entraînée est Engagée ; Portée au MJ, défaut 3 yards de Small à Large, 12 au-delà) | `bestiaire` | `CRB 115 l.328` |

Le Talent *Dual Wielder* dispense de perdre le Momentum pour l'attaque de la seconde arme (`CRB 021 l.232`) ; le Trait *Belligerent* rend immunisé à *Fear* tant qu'on a le Momentum (`CRB 115 l.19`) ; le Trait *Unstable* fait perdre des Wounds à la créature qui finit un Round Engaged avec des adversaires qui ont le Momentum quand elle ne l'a pas (`CRB 115 l.362`). La Quality *Trap Blade* laisse au porteur de *Disarm* perdre le Momentum pour attraper la lame arrachée (aire `equipement`, `CRB 086 l.272`). Le Talent *Feint* exige d'avoir le Momentum quand l'adversaire ne l'a pas (`CRB 021 l.262`). 

Constat : une entrée du CRB écrit encore « lose Advantage » (Miracle *Hoarfrost's Chill* `CRB 067 l.410`) : recensée et discutée au topic [ADVANTAGE AND DISADVANTAGE](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul) de `tests.md`.

### MOMENTUM AND EXTRA ATTACKS

**Quelles que soient les circonstances**, un personnage ou un PNJ ne peut **dépenser le Momentum que pour une attaque supplémentaire par Turn**, même s'il regagne le Momentum après l'avoir fait (`CRB 037 l.21`).

### Note de lecture — introduction contre règle : le défenseur gagne aussi le Momentum

> « In combat, Momentum is gained by striking an opponent with a Melee Attack, and can later be used to maintain a dominant position. » — `CRB 037 l.5`

> « Whenever you make a successful Opposed Melee Test against an opponent in combat, you gain Momentum. » — `CRB 037 l.11`

La l.5 est l'introduction du chapitre ; la l.11 est la règle, et elle vaut pour quiconque gagne l'Opposed Melee Test, **défenseur compris** (le Test est opposé des deux côtés, `CRB 036 l.9`). Deux passages le confirment : le chapitre du GM parle de prendre le Momentum en « winning Opposed Melee Tests » (`CRB 076 l.81`), et *Shieldsman* joue « if you win an Opposed Melee Test while attacking or defending » (`CRB 021 l.592`). Pas d'écart.

> « or, if you win an Opposed Melee Test while attacking or defending, you may forgo damage to push your opponent up to 2 yards directly away and no longer count as Engaged. » — `CRB 021 l.592`

### Le vainqueur d'un Opposed Melee Test dont le propre jet a échoué gagne le Momentum

Un Opposed Test se gagne sans réussir son propre jet : −1 SL bat −4 SL, et l'emporte de 3 SL (`CRB 024 l.81`). C'est cette victoire qui compte pour le Momentum, quel que soit le SL brut du vainqueur (`CRB 037 l.11`, `CRB 076 l.81`) : un orc à –2 SL contre –4 SL gagne le Test (`CRB 024 l.140`). De même, perdre un Opposed Test où l'on avait obtenu un SL fait perdre le Momentum (`CRB 037 l.17`, `CRB 021 l.522`). Le vainqueur gagne le Momentum, le perdant le perd.

### Écart RAW — perdre le Momentum par des dégâts ou par une Wound

> « You lose Momentum when you fail a Melee Test — including losing an Opposed Test where you gained some SL, but not enough to beat your opponent — suffer Damage, or have a Condition inflicted upon you. » — `CRB 037 l.17`

> « Remember that Characters can take Momentum from enemies in ways other than winning Opposed Melee Tests. Ranged attacks that inflict a Wound, for example, or anything that inflicts a Condition can also remove Momentum. » — `CRB 076 l.81`

La règle dit « suffer Damage », le chapitre du GM « inflict a Wound ». Les deux ne divergent que lorsqu'une attaque inflige des dégâts sans Wound, ce que le livre permet aux attaques *Undamaging* (« attacks do not inflict a minimum of 1 Wound », `CRB 036 l.233`). Écart RAW, non tranché ici.

### Silence RAW — « a pause in fighting »

La perte « when combat ends, or there is otherwise a pause in fighting » (`CRB 037 l.17`) ne définit pas la pause (un Round sans attaque ? la fin de l'engagement, `CRB 035 l.31` ?). Silence RAW, non tranché ici.

### Silence RAW — attaques supplémentaires qui ne coûtent pas de Momentum

La limite de `CRB 037 l.21` vise les seules attaques payées en Momentum, une par Turn. Le livre ne dit pas si une attaque supplémentaire **sans** dépense — celle de *Dual Wielder* (`CRB 021 l.232`), l'attaque de *Frenzy* (« may make an extra Melee Attack as a Free Action once per round » — `CRB 041 l.31`, aire `psychologie`), les Free Attacks de *Tentacles* (« They gain one Free Attack per tentacle. » — `CRB 115 l.316`, aire `bestiaire`) — compte dans cette limite, ni comment la limite par Turn s'articule avec *Furious Assault*, qui joue une fois par Round (`CRB 021 l.294`). Silence RAW, non tranché ici. L'articulation avec l'attaque gratuite contre un fuyard est au topic [ENGAGED](#engaged--charging-disengaging-et-fleeing).

### Silence RAW — pas d'attaque supplémentaire générique

Le chapitre ne donne **aucune** dépense générique « une attaque de plus » ouverte à tous : l'attaque supplémentaire payée en Momentum n'existe que par une règle nommée (seconde arme `CRB 036 l.214`, fuyard `CRB 035 l.57`, Talents et Traits `CRB 037 l.17`). La règle **MOMENTUM AND EXTRA ATTACKS** (`CRB 037 l.21`) borne ces cas, elle n'en crée pas. Constat de lecture, non tranché ici.

**Sources RAW** :
- `CRB 037 l.5` — le Momentum se gagne en frappant d'une Melee Attack et sert à garder la main
- `CRB 037 l.7` — tous l'utilisent ; le joueur tient le sien, le GM celui des PNJ
- `CRB 037 l.11` — **Gaining Momentum** : réussir un Opposed Melee Test ; binaire
- `CRB 037 l.13` — Advantage à tout Melee Test, contre n'importe quel adversaire ; aucun autre Test
- `CRB 037 l.17` — **Losing Momentum** : Melee Test raté (Opposed perdu compris), Damage, Condition, fin du combat ou pause ; dépenses par Talents et Creature Traits
- `CRB 037 l.21` — **MOMENTUM AND EXTRA ATTACKS** : une attaque supplémentaire payée en Momentum par Turn
- `CRB 035 l.41`, `CRB 035 l.47`, `CRB 035 l.51`, `CRB 035 l.57` — Charge, Disengage, Disengage raté, Flee
- `CRB 036 l.214` — Two-weapon Fighting
- `CRB 037 l.29` — transfert par Leadership
- `CRB 042 l.7` — Condition : perte immédiate ; gain possible sauf mention contraire (aire `etats`)
- `CRB 041 l.25` — *Fear* : pas de gain (aire `psychologie`)
- `CRB 076 l.81-83` — rappel du GM : tir qui blesse, Condition ; suivi du Momentum des PNJ
- `CRB 116 l.15` — **Appendix I** : Advantage des matériels antérieurs = Momentum (aire `conversion`)
- `CRB 021 l.195/199/228/232/262/290/294/336/518/522/592/600/728`, `CRB 115 l.7/19/27/58/104/118/122/198/260/312/328/362` — Talents et Creature Traits qui touchent au Momentum (aires `talents`, `bestiaire`)
- `CRB 086 l.272` — *Trap Blade* : perdre le Momentum pour attraper la lame (aire `equipement`)

> « Experienced fighters know that a warrior who strikes first and strikes well is likely to win a fight. In combat, Momentum is gained by striking an opponent with a Melee Attack, and can later be used to maintain a dominant position. » — `CRB 037 l.5`

> « All characters, including NPCs, use Momentum. It is up to each player to keep track of whether they have Momentum or not, while the GM keeps track of NPCs. » — `CRB 037 l.7`

> « Whenever you make a successful Opposed Melee Test against an opponent in combat, you gain Momentum. You either have Momentum or you don't, so gaining Momentum twice has no additional effect. » — `CRB 037 l.11`

> « When you have Momentum, you gain Advantage (page 130) on any Melee Test you make. You gain this benefit even if you are attacking a character other than the one you gained Momentum 'from'. The benefits of Momentum do not apply to any other Tests. » — `CRB 037 l.13`

> « You lose Momentum when you fail a Melee Test — including losing an Opposed Test where you gained some SL, but not enough to beat your opponent — suffer Damage, or have a Condition inflicted upon you. You also lose any Momentum when combat ends, or there is otherwise a pause in fighting. Some Talents and Creature Traits also allow you to spend Momentum to gain certain benefits, such as making an attack with a secondary weapon or vomiting acidic bile upon one's foes. » — `CRB 037 l.17`

> « No matter the circumstances, a character or NPC may only spend Momentum to make one additional attack each Turn, even if they gain Momentum again after doing so. » — `CRB 037 l.21`

> « When you incur a Condition, you immediately lose Momentum. You can still gain Momentum while suffering from one, unless the Condition states otherwise. » — `CRB 042 l.7`

> « When subject to *Fear*, you may not gain Momentum, and Melee Attacks made against you by the source of your *Fear* benefit from Advantage. » — `CRB 041 l.25`

> « The GM needs to keep track of which NPCs and enemies have Momentum. You could mark an 'm' beside their Wounds, or place a counter next to their model to show when they have Momentum available. » — `CRB 076 l.83`

> « In this edition, Advantage refers to swapping the results of a die roll when doing so would benefit you. When older materials refer to Advantage, it means Momentum. If an ability or effect would cause a creature to gain any amount of Advantage, they gain Momentum instead. If it would cause them to lose any amount of Advantage, they lose Momentum instead. If an expenditure of Advantage is required, that creature loses Momentum instead. » — `CRB 116 l.15`

**Voir aussi** :

- [ENGAGED — Charging, Disengaging et Fleeing](#engaged--charging-disengaging-et-fleeing) — gains et dépenses liés au mouvement
- [Two-weapon Fighting — le combat à deux armes](#two-weapon-fighting--le-combat-à-deux-armes)
- [Leadership in Combat — ordres, ralliement et transfert de Momentum](#leadership-in-combat--ordres-ralliement-et-transfert-de-momentum)
- [Advantage and Disadvantage in combat — inventaire des sources](#advantage-and-disadvantage-in-combat--inventaire-des-sources)
- [ADVANTAGE AND DISADVANTAGE — inversion des chiffres et cumul](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul)
- [OPPOSED TESTS — les Tests opposés](tests.md#opposed-tests--les-tests-opposés)
- [CONDITIONS — règles générales : durée, Momentum, cumul et liste fermée](etats.md#conditions--règles-générales--durée-momentum-cumul-et-liste-fermée) — Conditions et Momentum (`CRB 042 l.7`)
- [Fear (Rating) — la Peur](psychologie.md#fear-rating--la-peur) (`CRB 041`)
- aire `talents` (fiche à extraire) ; aire `bestiaire` — Creature Traits (`CRB 115`)
- aire `conversion` (fiche à extraire) — **Appendix I** (`CRB 116`)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatsilence-raw-pas-d-attaque-supplementaire-generique)

---

## Advantage and Disadvantage in combat — inventaire des sources

### Règle

#### Un Avantage, un Désavantage › Ce qu'ils changent au jet

- **Un Avantage** : tu peux inverser les chiffres du jet si c'est mieux. 71 devient 17. (CRB 024 l.52)
- **Un Désavantage** : tu dois les inverser si c'est pire. 19 devient 91. (CRB 024 l.52)
- **Les deux** s'annulent. (CRB 024 l.54)
- **Plusieurs du même genre** : chacun après le premier donne +1 DR, ou −1 DR. (CRB 024 l.54)

#### Un Avantage, un Désavantage › Tu as un Avantage

- **L'Élan**, à tes Tests de Corps à corps. (CRB 037 l.13)
- **Ta cible est À Terre ou Aveuglée**, au corps à corps. Pas si tu es Aveuglé toi aussi. (CRB 042 l.61, CRB 042 l.109)
- **Ta cible a Peur de toi**, au corps à corps. (CRB 041 l.25)
- **Tu tires dans un groupe** de six ou plus. (CRB 036 l.199)
- **À cheval, avec une arme de cavalerie**, contre plus petit que ta monture. (CRB 036 l.240)
- **Tu dépenses un point de Chance** avant le jet. (CRB 025 l.9)
- **On t'aide**, si le MJ l'accepte. (CRB 024 l.144)

#### Un Avantage, un Désavantage › Tu as un Désavantage

- **Tu tires sur une cible Engagée.** (CRB 036 l.203)
- **Ta cible est dans le noir.** (CRB 024 l.31)
- **Tu es Aveuglé**, au corps à corps. (CRB 042 l.61)
- **Tu es À Terre**, à tout Test où tu bouges. (CRB 042 l.109)
- **Tu te désengages en sous-nombre.** (CRB 035 l.49)
- **Tu vises un cavalier** en étant plus petit que sa monture, sans arme Longue ou plus. (CRB 036 l.241)
- **Ta monture n'est pas dressée pour la guerre**, à tout Test où elle compte. (CRB 036 l.242)
- **Tu esquives à cheval** sans le Talent *Acrobaties équestres*. (CRB 036 l.244)

### Preuves

La mécanique (inversion des chiffres, annulation mutuelle, sources surnuméraires converties en ±1 SL) est portée par [ADVANTAGE AND DISADVANTAGE](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul) (`CRB 024 l.50-54`). Ce topic recense les sources d'Advantage et de Disadvantage que posent les chapitres de combat, et renvoie celles des aires voisines qui touchent un Test de combat. Le chapitre du GM ferme la porte à l'improvisation : le GM ne donne presque jamais Advantage ni Disadvantage quand les règles ne le demandent pas (`CRB 076 l.95`).

**Principe propre au combat** : une source d'Advantage s'attache au Test qu'elle nomme. Les chapitres de combat le disent pour un modificateur de SL : le +1 SL qu'un attaquant tire de l'outnumbering n'inflige **pas** automatiquement –1 SL au défenseur (`CRB 036 l.151`).

**Sources posées par les chapitres de combat** :

| Source | Effet | Test visé | Réf |
|---|---|---|---|
| Avoir le **Momentum** | Advantage | tout Melee Test | `CRB 037 l.13` |
| Se désengager en étant **Outnumbered** | Disadvantage | Dodge ou Perform (Acrobatics) de Disengage | `CRB 035 l.49` |
| Tirer dans un **groupe de six ou plus** | Advantage | Ranged Test | `CRB 036 l.199` |
| Tirer sur une cible **Engaged** | Disadvantage | Ranged Test | `CRB 036 l.203` |
| Cavalier, **Cavalry weapon**, cible plus petite que la monture | Advantage | Melee Test | `CRB 036 l.240` |
| Viser le **cavalier** en étant plus petit que la monture, sans Reach Long ou plus | Disadvantage | le Test d'attaque | `CRB 036 l.241` |
| Monture **sans *Trained (War)*** | Disadvantage | tout Test qui implique la monture | `CRB 036 l.242`, `CRB 032 l.55` |
| **Monté** sans *Trick Rider* | Disadvantage | Dodge Tests | `CRB 036 l.244` |

**Hors des attaques** (Non-Combat Damage) : Exposure au froid et à la chaleur, soif et faim infligent Disadvantage à des familles de Tests (`CRB 037 l.57`, `CRB 037 l.59`, `CRB 037 l.65`, `CRB 037 l.67`) — topic [Exposure, Thirst and Starvation](#exposure-thirst-and-starvation--exposition-soif-et-faim).

**Autres sources qui touchent un Test de combat** :

- obscurité : Disadvantage aux Melee, Ranged et Perception Tests fondés sur la vue contre une cible dans le noir (`CRB 024 l.31`, [`tests.md`](tests.md#darkness-and-tests--lobscurité-et-les-tests-fondés-sur-la-vue)) ;
- ***Fear*** : les Melee Attacks **de la source** de la peur ont Advantage contre qui la subit (aire `psychologie`, `CRB 041 l.25`) ; même portée, restreinte à la source, par *Frightening* (porteur du Talent, aire `talents`, `CRB 021 l.290`) et par le Trait *Afraid (Target)* (« by the Target », `CRB 115 l.7`). Le Trait *Fear (Rating)* l'accorde au contraire à **toutes** les Melee Attacks contre l'effrayé (aire `bestiaire`, `CRB 115 l.104`). Écart RAW nommé par la fiche `psychologie` : [Écart RAW — qui gagne l'Advantage contre l'effrayé](psychologie.md#écart-raw--qui-gagne-ladvantage-contre-leffrayé) ;
- Conditions : *Blinded* (Disadvantage à ses Melee Attacks, Advantage aux Melee Attacks contre soi, sauf si l'adversaire est lui aussi *Blinded*, `CRB 042 l.61`), *Prone* (Disadvantage aux Tests de mouvement, Advantage aux Melee Attacks contre soi, `CRB 042 l.109`) — aire `etats` ;
- dépense d'un **Fortune Point** : Advantage sur un Test avant le jet (`CRB 025 l.9`, [`tests.md`](tests.md#fortune--spend-a-fortune-point-to-et-replenishing-fortune)) ;
- **Getting Help** : avec la permission du GM, le personnage à la plus haute Skill fait le Test avec Advantage (`CRB 024 l.144`, [`tests.md`](tests.md#getting-help--se-faire-aider-sur-un-test)) ;
- Talents (aire `talents`, fiche à extraire) : *Beat Blade* — après une Melee Attack réussie sans Damage, les Melee Attacks contre l'adversaire ont Advantage jusqu'à la fin du prochain Turn du porteur (`CRB 021 l.63`) ; *Distract* — l'adversaire ne peut faire **aucun** Test avec Advantage jusqu'à la fin du prochain Turn du porteur (`CRB 021 l.199`) ; *Inspiring* — Advantage aux Leadership Tests en combat (`CRB 021 l.340`) ;
- Critical Wounds et séquelles (aire `traumatisme`) : perte des deux yeux — Disadvantage aux Tests influencés par la vue, Advantage aux adversaires pour toucher en mêlée (`CRB 038 l.268`) ; *Twisted Ankle* — Disadvantage aux Tests de la jambe, Dodge compris (`CRB 038 l.181`) ; *Twisted Knee* — Disadvantage aux Tests utilisant la jambe (`CRB 038 l.185`) ; tables : [LEG CRITICAL WOUNDS — table d100 de la jambe](traumatisme.md#leg-critical-wounds--table-d100-de-la-jambe).

### Silence RAW — Advantage d'origine multiple sur une même attaque

Une Melee Attack peut cumuler Momentum, *Fear* de la cible et cible *Prone* — trois sources d'Advantage. La règle générale convertit chaque source après la première en +1 SL (`CRB 024 l.54`) ; le chapitre de combat ne la redit pas et n'y déroge pas. Le chapitre des Conditions pose au contraire le **non-cumul** des effets de Conditions différentes : « You can also be subject to multiple, different Conditions at once. When this occurs, the effects do not stack; you suffer the highest of the two penalties and apply it. » — `CRB 042 l.13` ; la fiche `etats` en nomme l'écart avec `CRB 024 l.54` : [Écart RAW — non-cumul des Conditions différentes contre cumul des sources de Disadvantage](etats.md#écart-raw--non-cumul-des-conditions-différentes-contre-cumul-des-sources-de-disadvantage). Le livre ne dit pas comment se combinent deux sources d'Advantage portées par deux Conditions différentes de la cible (*Prone* et *Blinded*), ni si une ligne de la table **MELEE ATTACK MODIFIERS** et la Condition qu'elle nomme comptent comme une ou deux sources (voir « Silence RAW — cumul de la table et des Conditions », topic Combat Modifiers). Silence RAW, non tranché ici.

**Sources RAW** :
- `CRB 024 l.50-54` — mécanique de l'Advantage et du Disadvantage ([`tests.md`](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul))
- `CRB 076 l.95` — origines légitimes (Momentum, Talents, Spells, Miracles, Fortune) ; le GM ne doit presque jamais l'accorder hors règle
- `CRB 036 l.151` — le +1 SL d'outnumbering de l'attaquant n'est pas un –1 SL du défenseur
- `CRB 037 l.13`, `CRB 035 l.49`, `CRB 036 l.199`, `CRB 036 l.203`, `CRB 036 l.240`, `CRB 036 l.241`, `CRB 036 l.242`, `CRB 036 l.244` — sources des chapitres de combat
- `CRB 032 l.55` — monture sans *Trained (War)* (aire `deplacement`)
- `CRB 037 l.57`, `CRB 037 l.59`, `CRB 037 l.65`, `CRB 037 l.67` — Disadvantage d'exposition, de soif, de faim
- `CRB 024 l.31`, `CRB 041 l.25`, `CRB 042 l.61`, `CRB 042 l.109`, `CRB 025 l.9`, `CRB 024 l.144`, `CRB 021 l.63/199/290/340`, `CRB 115 l.7/104`, `CRB 038 l.181/185/268` — sources des aires voisines
- `CRB 042 l.13` — **Multiple Conditions** : des Conditions différentes ne se cumulent pas (aire `etats`)

> « This ability to reverse the numbers in your roll comes from Momentum (page 167), certain Talents, Spells, and Miracles, and from spending Fortune. The GM should almost never grant Advantage or inflict Disadvantage when the rules do not specifically call for it. » — `CRB 076 l.95`

> « Advantage and Disadvantage cancel each other out. If you have multiple sources of Advantage, each one after the first grants +1 SL, while multiple sources of Disadvantage inflict -1 SL. » — `CRB 024 l.54`

**Voir aussi** :

- [MOMENTUM — gagner, perdre et dépenser le Momentum](#momentum--gagner-perdre-et-dépenser-le-momentum)
- [Combat Modifiers — tables de modificateurs, Aimed Shots et Called Shots](#combat-modifiers--tables-de-modificateurs-aimed-shots-et-called-shots)
- [Shooting into a Group — tirer dans un groupe ou dans une mêlée](#shooting-into-a-group--tirer-dans-un-groupe-ou-dans-une-mêlée)
- [Mounted Combat — le combat monté](#mounted-combat--le-combat-monté)
- [ADVANTAGE AND DISADVANTAGE — inversion des chiffres et cumul](tests.md#advantage-and-disadvantage--inversion-des-chiffres-et-cumul)
- [DARKNESS AND TESTS — l'obscurité et les Tests fondés sur la vue](tests.md#darkness-and-tests--lobscurité-et-les-tests-fondés-sur-la-vue)
- [`etats.md`](etats.md), [`psychologie.md`](psychologie.md), [`traumatisme.md`](traumatisme.md) ; aire `talents` (fiche à extraire) ; aire `bestiaire`

**Implémente :** [État calculé](../implemente.generated.md#5ecombatsilence-raw-advantage-d-origine-multiple-sur-une-meme-attaque)

---

## Leadership in Combat — ordres, ralliement et transfert de Momentum

### Règle

#### Commander et menacer › Donner un ordre

**Test de Commandement.** Tes subordonnés obéissent, sans opposition. Si la cible n'est pas sous tes ordres, ou si l'ordre est très risqué, le Test est opposé à son Calme. Contre un autre chef : un Test opposé de Commandement, et on suit le vainqueur. (CRB 037 l.25)

#### Commander et menacer › Encourager

**Test de Commandement, Action gratuite**, si tu n'es pas Brisé. Réussi, il retire 1 État Brisé à un allié, puis 1 de plus par DR après le premier, au même ou à d'autres. (CRB 037 l.27)

#### Commander et menacer › Passer l'avantage à un allié

**Perds l'Élan et fais un Test de Commandement, Action gratuite.** Réussi, un allié de ton choix gagne l'Élan. (CRB 037 l.29)

### Preuves

Un **Leadership** Test permet de donner des ordres clairs et avec autorité à des PNJ (`CRB 037 l.25`) :

- ordres à des **subordonnés naturels** (un noble à ses serfs, un sergent à ses troupes) : en général **non opposés** ;
- **sans hiérarchie naturelle**, ou ordre **particulièrement difficile** (charger une hydre de front) : Test **opposé par la Cool** des cibles ;
- **autorité contestée** : **Opposed Leadership Test**, les ordres du vainqueur sont suivis ; ce désaccord mine le moral, sans effet chiffré.

**Ralliement** : tant qu'on n'a **pas soi-même la Condition *Broken***, on peut, **en Free Action**, faire un Leadership Test pour **retirer une Condition *Broken* à un allié** choisi, **plus une** *Broken* (de cet allié ou d'un autre) **par SL après le premier** (`CRB 037 l.27` ; *Broken* : aire `etats`, `CRB 042 l.65-69`).

**Transfert de Momentum** : **en Free Action**, on **perd son Momentum** pour faire un Leadership Test ; en cas de réussite, on peut **donner le Momentum à un allié** de son choix (`CRB 037 l.29`).

### Laissé au GM — fréquence des Free Actions de Leadership

Ralliement et transfert sont des Free Actions. Leur nombre par Round n'a pas de limite stricte : le bon sens s'applique, et le GM tranche (`CRB 034 l.39`). Le Talent *Inspiring* donne Advantage aux Leadership Tests en combat (aire `talents`, `CRB 021 l.340`).

**Sources RAW** :
- `CRB 037 l.25` — ordres : non opposés aux subordonnés naturels, opposés par la Cool sinon, Opposed Leadership Test en cas d'autorité contestée
- `CRB 037 l.27` — ralliement en Free Action, sans être *Broken* : –1 *Broken* à un allié, +1 par SL après le premier
- `CRB 037 l.29` — transfert de Momentum en Free Action : perdre le Momentum, Leadership Test, Momentum à un allié
- `CRB 034 l.39` — Free Actions sans limite stricte

> « A **Leadership** Test allows you to issue orders to NPCs clearly and with authority. If you're attempting to order your natural subordinates — a noble commanding serfs, or a sergeant commanding their troops — commands are usually unopposed. If there is no natural hierarchy in place, or the order is particularly challenging — such as ordering your soldiers to charge a hydra head on — the Test is Opposed by your targets' Cool. If you are contesting another's authority, make an Opposed Leadership Test — the orders of the winner will be followed, though such disagreements are usually terrible for morale. » — `CRB 037 l.25`

> « You may use Leadership to encourage an ally, as long as you don't have the *Broken* Condition. As a Free Action, make a Leadership Test to remove a *Broken* Condition from one ally of your choice, plus one additional *Broken* Condition from that ally or another for each SL after the first. » — `CRB 037 l.27`

> « Leadership can also be used to transfer Momentum. As a Free Action, lose Momentum to make a Leadership Test. If you succeed, you may grant Momentum to one ally of your choice. » — `CRB 037 l.29`

**Voir aussi** :

- [MOMENTUM — gagner, perdre et dépenser le Momentum](#momentum--gagner-perdre-et-dépenser-le-momentum)
- [TAKING YOUR TURN — Move, Action et Free Actions](#taking-your-turn--move-action-et-free-actions)
- aire `competences` (fiche à extraire) — Leadership, Cool
- [Broken — brisé : fuite et ralliement](etats.md#broken--brisé--fuite-et-ralliement) (`CRB 042`)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatlaisse-au-gm-frequence-des-free-actions-de-leadership)

---

## Intimidate in Combat — l'intimidation

### Règle

#### Commander et menacer › Intimider

**Test d'Intimidation opposé au Calme, une Action.** Réussi, la cible a Peur de toi. Ton Indice de Peur est 1, plus 1 par DR après le premier. (CRB 037 l.33)

- **Contre un groupe** : −2 DR. (CRB 037 l.35)
- **Groupe bien commandé** : c'est le Commandement de son chef qui s'oppose. (CRB 037 l.35)
- **Groupe sans chef** : c'est le plus faible Calme du groupe. (CRB 037 l.37)

### Preuves

**En Action**, on fait un **Intimidate** Test **opposé par la Cool** de la cible ; en cas de réussite, la cible **a peur** de soi (*Fears*), en traitant l'intimidateur comme ayant une **Fear rating de 1, plus 1 par SL après le premier** (`CRB 037 l.33` ; *Fear* : aire `psychologie`, `CRB 041 l.21-25`).

- Intimider **un groupe** porte la Difficulty à **Hard (-2 SL)** (`CRB 037 l.35`).
- Contre un ennemi **bien commandé**, le Test est opposé par la **Leadership** de celui qui commande (`CRB 037 l.35`).
- Contre une **cohue désorganisée**, il est opposé par la **plus basse Cool** du groupe (`CRB 037 l.37`).

**Sources RAW** :
- `CRB 037 l.33` — Intimidate en Action, opposé par la Cool ; réussite → *Fear* rating 1 + 1 par SL après le premier
- `CRB 037 l.35` — groupe : Hard (-2 SL) ; ennemi bien commandé : opposé par la Leadership du chef
- `CRB 037 l.37` — cohue : opposé par la plus basse Cool
- `CRB 041 l.21-25` — *Fear (Rating)* (aire `psychologie`)

> « You can threaten a foe in the hopes of leaving them demoralised. As an Action make an Intimidate Test opposed by the target's Cool. If successful, the target *Fears* you, treating you as having a *Fear* rating of 1, plus 1 more for each SL after the first. » — `CRB 037 l.33`

> « Intimidating a group of foes raises the Difficulty of the Test to Hard (-2 SL). When fighting a well-led enemy, the Test is Opposed by the Leadership Skill of whoever is in charge. » — `CRB 037 l.35`

> « When fighting a disorganised rabble, the Test is Opposed by the lowest Cool among the foe, as fear easily spreads among such groups. » — `CRB 037 l.37`

**Voir aussi** :

- [Leadership in Combat — ordres, ralliement et transfert de Momentum](#leadership-in-combat--ordres-ralliement-et-transfert-de-momentum)
- [MOMENTUM — gagner, perdre et dépenser le Momentum](#momentum--gagner-perdre-et-dépenser-le-momentum) — *Fear* empêche de gagner le Momentum
- [Fear (Rating) — la Peur](psychologie.md#fear-rating--la-peur) (`CRB 041`)
- aire `competences` (fiche à extraire) — Intimidate, Cool, Leadership

**Implémente :** [État calculé](../implemente.generated.md#5ecombatintimidate-in-combat-l-intimidation)

---

## Non-Combat Damage — Falling, Drowning

### Règle

#### Quand ça tourne mal › Tomber

**Dégâts.** 3 par mètre − Bonus d'Endurance. L'armure ne protège pas. (CRB 037 l.45)

**Si tu perds plus de Blessures que ton Bonus d'Endurance.** Test de Résistance (+0 DR). Raté : À Terre et une Blessure Critique à la jambe. Sur un Échec Stupéfiant, une deuxième, tirée au hasard. (CRB 037 l.45)

#### Quand ça tourne mal › Se noyer ou étouffer

**Si tu t'y es préparé.** Tu retiens ton souffle 10 secondes par point de Bonus d'Endurance. (CRB 037 l.49)

**Si tu es pris de court.** Tu étouffes tout de suite. (CRB 037 l.49)

**À chaque Round sans air.** Tu perds 1 Blessure. À 0, tu es Inconscient, et tu meurs après ton Bonus d'Endurance en Rounds. (CRB 037 l.51)

### Preuves

Le chapitre `037` se clôt sur les autres façons courantes de subir des dégâts en jeu (`CRB 037 l.41`).

### Falling — la chute

On subit **3 Damage par yard** de chute, réduits par le **Toughness Bonus** mais **pas** par l'armure. Si l'on perd **plus de Wounds que son Toughness Bonus**, on fait un **Challenging (+0 SL) Endurance** Test ; en cas d'échec, on tombe ***Prone*** et l'on subit **immédiatement une Critical Wound à la jambe** ; sur une **Astounding Failure**, on subit **en plus une Critical Wound à une localisation aléatoire**. Un saut volontaire vers le bas peut atténuer les dégâts (**Jumping Down**, [deplacement.md](deplacement.md#jumping-down--chute-volontaire), `CRB 032 l.41-43`) (`CRB 037 l.45`). Un accident de véhicule se traite comme une chute (aire `deplacement`, `CRB 032 l.63`). Donnée : `src/data/regles.json › chute`, variante du cœur 5e (champ `degatsDeChute`).

Le Talent *Catfall* fait de toute chute de son porteur une chute délibérée : il peut faire un Athletics Test pour réduire les Damage, et gagne Advantage aux Athletics Tests faits en tombant (`CRB 021 l.109`)

### Drowning and Suffocation — noyade et asphyxie

Préparé, on retient son souffle **Toughness Bonus × 10 secondes** sans Test ; ensuite on peut commencer à suffoquer ou se noyer. **Pris au dépourvu**, on suffoque **immédiatement** (`CRB 037 l.49`). **Chaque Round** d'asphyxie fait perdre **1 Wound** ; à **0 Wounds**, on reçoit **immédiatement la Condition *Unconscious***, puis l'on meurt d'asphyxie ou de noyade en **Toughness Bonus Rounds** (`CRB 037 l.51` ; mort : aire `traumatisme`).

**Sources RAW** :
- `CRB 037 l.41` — **Non-Combat Damage** : autres sources courantes de dégâts
- `CRB 037 l.45` — **Falling** : 3 Damage/yard – TB sans armure ; Wounds perdues > TB → Challenging (+0 SL) Endurance ; échec → *Prone* et Critical Wound à la jambe ; Astounding Failure → Critical Wound aléatoire en plus ; Jumping Down
- `CRB 037 l.49-51` — **Drowning and Suffocation** : TB × 10 secondes préparé ; 1 Wound par Round ; 0 Wounds → *Unconscious*, mort en TB Rounds
- `CRB 032 l.41-43`, `CRB 032 l.63` — Jumping Down, accident de véhicule (aire `deplacement`)

> « When you fall, you suffer 3 Damage for each yard, reduced by your Toughness Bonus, but not any Armour you may be wearing. If you lose more Wounds than your Toughness Bonus, make a **Challenging (+0 SL) Endurance** Test. If you fail, you fall *Prone* and suffer an immediate Critical Wound to your Leg. If the result is an Astounding Failure, take an additional Critical Wound to a random location as well. If you are intentionally jumping down rather than falling, you may mitigate the Damage (see **Jumping Down** page 157). » — `CRB 037 l.45`

> « If prepared, you can hold your breath for Toughness Bonus x 10 seconds without a Test. After that, you may start to suffocate or drown. If you are unprepared and suddenly deprived of air, you will start to suffocate immediately. » — `CRB 037 l.49`

> « Each Round you are being suffocated, you lose 1 Wound. Should you reach 0 Wounds, you immediately receive the *Unconscious* Condition. After that, you will die of suffocation or drowning in Toughness Bonus Rounds. » — `CRB 037 l.51`

**Voir aussi** :

- [ATTACKING — les quatre étapes de l'attaque](#attacking--les-quatre-étapes-de-lattaque) — Apply Damage, Critical Wound à l'excédent
- [Advantage and Disadvantage in combat — inventaire des sources](#advantage-and-disadvantage-in-combat--inventaire-des-sources)
- [Critical Wounds — les deux voies et la perte de Wounds additionnelle](traumatisme.md#critical-wounds--les-deux-voies-et-la-perte-de-wounds-additionnelle), [Death — mourir de ses blessures et Sudden Death](traumatisme.md#death--mourir-de-ses-blessures-et-sudden-death), [CHARACTERISTIC LOSS et HEALING TIMES AND DOWNTIME — encadrés](traumatisme.md#characteristic-loss-et-healing-times-and-downtime--encadrés) (`CRB 038`)
- [Prone — à terre](etats.md#prone--à-terre), [Unconscious — inconscient, Helpless et réveil](etats.md#unconscious--inconscient-helpless-et-réveil), [Fatigued — fatigué : -1 SL et repos](etats.md#fatigued--fatigué---1-sl-et-repos) (`CRB 042`)
- [Jumping Down — chute volontaire](deplacement.md#jumping-down--chute-volontaire) (`CRB 032`) ; véhicules : aire `deplacement`, #6977

**Implémente :** [État calculé](../implemente.generated.md#5ecombatdrowning-and-suffocation-noyade-et-asphyxie)

---

## Exposure, Thirst and Starvation — exposition, soif et faim

### Règle

#### Dormir dehors › Froid et chaleur

**Test de Résistance toutes les 4 heures** dans le gel, un désert brûlant ou une tempête. Toutes les 2 heures si les conditions sont extrêmes. (CRB 037 l.55)

| Échec | Froid | Chaleur |
|---|---|---|
| Premier | Désavantage aux Tests de Capacité de Tir, d'Agilité et de Dextérité | Désavantage aux Tests d'Intelligence et de Force Mentale, 1 État Exténué |
| Deuxième | Désavantage à tous les Tests | Désavantage à tous les Tests, 1 État Exténué |
| Les suivants | 1d10 Dégâts sans compter l'armure | 1d10 Dégâts sans compter l'armure |

(CRB 037 l.57, CRB 037 l.59)

**À 0 Blessure.** Pas de Blessure Critique, mais tu es Inconscient, et tu meurs après ton Bonus d'Endurance en heures si personne ne te réchauffe, ou ne te rafraîchit. (CRB 037 l.57, CRB 037 l.59)

- **+2 DR contre le froid** : tu te reposes dans un sac de couchage. (CRB 100 l.46)
- **Une pénalité contre le froid** : tu n'as pas de bon manteau. Le livre ne la chiffre pas. (CRB 089 l.39)
- **+1 DR contre la chaleur** : tu as retiré toute ton armure. (CRB 037 l.59)

#### Dormir dehors › Faim et soif

| | Sans eau | Sans nourriture |
|---|---|---|
| Test de Résistance | chaque jour | tous les 2 jours |
| Premier échec | Désavantage aux Tests d'Intelligence, de Force Mentale et de Sociabilité | Désavantage aux Tests de Force et d'Endurance |
| Les suivants | Désavantage à tous les Tests, et 1d10 Dégâts sans compter l'armure | Désavantage à tous les Tests, et 1d10 Dégâts sans compter l'armure |
| À 0 Blessure | Pas de Blessure Critique. Ton Mouvement tombe à 1, et tu meurs après ton Bonus d'Endurance en jours si tu ne bois pas | Pas de Blessure Critique. Tu perds 1d10 en Endurance, pour toujours |

(CRB 037 l.65, CRB 037 l.67)

- **−1 DR de plus** à chaque nouveau Test. (CRB 037 l.63)

**Sans boire ni manger.** Tu ne récupères ni Blessures ni État Exténué par le repos. (CRB 037 l.63)

### Preuves

### Exposure — l'exposition

**Toutes les 4 heures** dans un environnement difficile (gel, désert brûlant, tempête), un **Endurance** Test ; **toutes les 2 heures** en environnement extrême (`CRB 037 l.55`).

| Échec | **Cold** (`CRB 037 l.57`) | **Heat** (`CRB 037 l.59`) |
|---|---|---|
| 1er | Disadvantage aux Tests fondés sur Ballistic Skill, Agility et Dexterity | Disadvantage aux Tests fondés sur Intelligence et Willpower, + 1 *Fatigued* |
| 2e | Disadvantage à tous les Tests | Disadvantage à tous les Tests, + 1 *Fatigued* |
| suivants | 1d10 Damage, en ignorant les Armour Points | 1d10 Damage, en ignorant les Armour Points |
| à 0 Wounds | pas de Critical Wound, *Unconscious* immédiat, mort en Toughness Bonus heures sauf réchauffement | pas de Critical Wound, *Unconscious* immédiat, mort en Toughness Bonus heures sauf rafraîchissement |
| modificateurs | le manteau évite des pénalités non chiffrées (`CRB 089 l.39`), le sac de couchage accorde +2 SL au repos (`CRB 100 l.46`) | ôter toute armure : +1 SL aux Endurance Tests contre la chaleur |

Constat : tableau de synthèse, les sources sont en prose (`CRB 037 l.57-59`, `CRB 089 l.39`, `CRB 100 l.46`).

### Thirst and Starvation — soif et faim

Les Endurance Tests contre la soif et la faim deviennent **de plus en plus difficiles** : **–1 SL cumulatif par Test après le premier**. Sans nourriture ni eau, on **ne guérit pas les Wounds** et on **ne récupère pas de *Fatigued*** naturellement (`CRB 037 l.63`).

| | **Water** (`CRB 037 l.65`) | **Food** (`CRB 037 l.67`) |
|---|---|---|
| fréquence | un Endurance Test par jour sans eau | un Endurance Test tous les 2 jours sans nourriture |
| 1er échec | Disadvantage aux Tests fondés sur Intelligence, Willpower et Fellowship | Disadvantage aux Tests fondés sur Strength et Toughness |
| échecs suivants | Disadvantage à tous les Tests et 1d10 Damage en ignorant les Armour Points | Disadvantage à tous les Tests et 1d10 Damage en ignorant les Armour Points |
| à 0 Wounds | pas de Critical Wound ; Movement réduit à 1, mort en Toughness Bonus jours sauf à boire | pas de Critical Wound ; Toughness réduite définitivement de 1d10 (**Characteristic Loss**, aire `traumatisme`, `CRB 038 l.208`) |

Constat : tableau de synthèse, la source est en prose (`CRB 037 l.65-67`).

Ces règles **dérogent** à la règle d'Apply Damage selon laquelle un excédent de Wounds inflige une Critical Wound (`CRB 036 l.50`) : à 0 Wounds, l'exposition, la soif et la faim n'infligent pas de Critical Wound (`CRB 037 l.57`, `CRB 037 l.59`, `CRB 037 l.65`, `CRB 037 l.67`).

### Silence RAW — la valeur du bonus ou de la pénalité de Trapping contre le froid

La règle du froid renvoie aux Trappings — « Certain Trappings may provide bonuses or penalties to these Tests, for example a coat (page 309). » — `CRB 037 l.57` —, et l'entrée **Coat** du chapitre d'équipement annonce des pénalités sans manteau, sans les chiffrer : « without a good coat or similar, you will receive penalties to resist cold exposure (see page 170). » — `CRB 089 l.39`. Aucune valeur n'est donnée (contrairement à la chaleur, où ôter son armure donne +1 SL, `CRB 037 l.59`). Silence RAW, non tranché ici.

### Silence RAW — « without food and water »

`CRB 037 l.63` interdit la guérison naturelle aux personnages « without food and water » ; le livre ne précise pas si l'absence d'**un seul** des deux suffit. Silence RAW, non tranché ici.

**Sources RAW** :
- `CRB 037 l.55-59` — **Exposure** : Test toutes les 4 h (2 h en extrême) ; Cold et Heat
- `CRB 089 l.39`, `CRB 100 l.46` — Coat et Bedroll contre le froid, aire `equipement`
- `CRB 037 l.63-67` — **Thirst and Starvation** : –1 SL cumulatif, pas de guérison naturelle ; Water et Food
- `CRB 038 l.208` — **CHARACTERISTIC LOSS** (aire `traumatisme`)
- `CRB 089 l.39` — **Coat** : pénalités sans manteau contre le froid, non chiffrées (aire `equipement`)

> « Every 4 hours spent in a difficult environment — such as subzero temperatures, a hot desert, or a howling storm — requires you to take an Endurance Test. Extreme environments require a Test every 2 hours. » — `CRB 037 l.55`

> « **Cold:** Your first failure inflicts Disadvantage on Tests based on Ballistic Skill, Agility, and Dexterity. The second failure inflicts Disadvantage on all Tests. Subsequent failures cause 1d10 Damage, ignoring Armour Points. If you reach 0 Wounds, you do not suffer a Critical Wound, but immediately take the *Unconscious* Condition. You will die in Toughness Bonus hours unless you are somehow warmed up. Certain Trappings may provide bonuses or penalties to these Tests, for example a coat (page 309). » — `CRB 037 l.57`

> « **Heat:** Your first failure inflicts Disadvantage on Tests based on Intelligence and Willpower, and adds a *Fatigued* Condition. The second failure inflicts Disadvantage on all Tests, and adds another *Fatigued* Condition. Subsequent failures cause 1d10 Damage ignoring Armour Points. If you reach 0 Wounds, you do not suffer a Critical Wound, but immediately take the *Unconscious* Condition. You will die in Toughness Bonus hours unless you are somehow cooled off. Stripping off all armour grants +1 SL on Endurance Tests to resist exposure to heat. » — `CRB 037 l.59`

> « Running out of provisions can be bad. Running out of water is worse. Endurance Tests to withstand thirst and hunger become increasingly difficult (cumulative -1 SL for each Test after the first). Characters without food and water cannot heal Wounds or recover *Fatigued* naturally. » — `CRB 037 l.63`

> « **Water:** Every day without water requires you to take an Endurance Test. The first failed Test inflicts Disadvantage on Tests based on Intelligence, Willpower, and Fellowship. Second and subsequent failures inflict Disadvantage on all Tests, and cause 1d10 Damage ignoring Armour Points. If you reach 0 Wounds, you do not suffer a Critical Wound, but reduce your Movement to 1, and you will die in Toughness Bonus days, unless you get something to drink. » — `CRB 037 l.65`

> « **Food:** Every 2 days without food requires an Endurance Test. The first failed Test inflicts Disadvantage on Tests based on Strength and Toughness. Second and subsequent failures inflict Disadvantage on all Tests, and cause 1d10 Damage ignoring Armour Points. If you reach 0 Wounds, you do not suffer a Critical Wound, but permanently reduce your Toughness by 1d10. See **Characteristic Loss**, page 177. » — `CRB 037 l.67`

**Voir aussi** :

- [Critical Wounds — les deux voies et la perte de Wounds additionnelle](traumatisme.md#critical-wounds--les-deux-voies-et-la-perte-de-wounds-additionnelle), [Death — mourir de ses blessures et Sudden Death](traumatisme.md#death--mourir-de-ses-blessures-et-sudden-death), [CHARACTERISTIC LOSS et HEALING TIMES AND DOWNTIME — encadrés](traumatisme.md#characteristic-loss-et-healing-times-and-downtime--encadrés) (`CRB 038`)
- [Prone — à terre](etats.md#prone--à-terre), [Unconscious — inconscient, Helpless et réveil](etats.md#unconscious--inconscient-helpless-et-réveil), [Fatigued — fatigué : -1 SL et repos](etats.md#fatigued--fatigué---1-sl-et-repos) (`CRB 042`)
- fiche [`equipement`](equipement.md) — **Coat** (`CRB 089 l.39`)

**Implémente :** [État calculé](../implemente.generated.md#5ecombatsilence-raw-without-food-and-water)
