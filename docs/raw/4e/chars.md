# Atlas RAW — Chars et véhicules attelés en combat (Sea Wardens of Cothique)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d’agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
> Chaque champ **Implémente** référence le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Véhicules et profil d’un char](#véhicules-et-profil-dun-char)
- [Allure d’un char](#allure-dun-char)
- [Attaques contre un char et lieux touchés](#attaques-contre-un-char-et-lieux-touchés)
- [Choc d’un char](#choc-dun-char)
- [Faux de roue](#faux-de-roue)
- [Test de manœuvre](#test-de-manœuvre)
- [Manœuvres du conducteur](#manœuvres-du-conducteur)
- [Manœuvres de combat](#manœuvres-de-combat)
- [Piétiner et écraser](#piétiner-et-écraser)
- [Attaque de passage](#attaque-de-passage)
- [Chars volants et chars de mer](#chars-volants-et-chars-de-mer)
- [Plate-forme de combat](#plate-forme-de-combat)
- [Mort d’une bête de trait](#mort-dune-bête-de-trait)

---

## Véhicules et profil d’un char

**Sources RAW :** `SWC 05 l.7-15` · `SWC 05 l.17-29` (table) · `TOS 24 l.25-30` (table)

- Les règles des chars adaptent celles des véhicules d’EDOC et valent aussi pour charrettes, chariots et diligences ; le livre invite alors le MJ à les modérer ou à les pénaliser (l.9).
- **Charge utile** (*Carries*, l.11) : en points d’Encombrement ; un corps de Taille *Très petite* (*Little*) y compte 2, *Petite* (*Small*) 5, *Moyenne* 10, *Grande* 30. Ce que porte un Personnage n’y compte pas, sauf objet très volumineux.
- **Traction** (*Motive Power*, l.13) : le nombre de bêtes. L’Encombrement du véhicule, de ses occupants et de sa cargaison se réduit au dixième, réparti sur l’attelage. Chaque bête ajoute sa part à ce qu’elle porte et n’a qu’un palier de Surcharge.

| Véhicule | Prix | Enc | Charge | Disponibilité | Traction | E | B | Choc |
|---|---|---|---|---|---|---|---|---|
| *Cart* | 20 CO | 10 | 25 | Commune | 1 | 25 | 10 | M / 2 |
| *Light Wagon* | 75 CO | 30 | 30 | Commune | 2-4 | 50 | 35 | M / 2 |
| *Medium Wagon* | 100 CO | 50 | 60 | Commune | 2-6 | 50 | 60 | M |
| *Heavy Wagon* | 125 CO | 75 | 100 | Commune | 2-8 | 50 | 95 | M |
| *Light Chariot* | 80 CO | 10 | 16 | Exotique | 2 | 35 | 10 | M / 2 |
| *Medium Chariot* | 110 CO | 20 | 24 | Exotique | 2-4 | 50 | 20 | M |
| *Tiranoc Chariot* | 440 CO | 15 | 24 | Exotique | 2 | 50 | 20 | M + 1 |
| *White Lion Chariot* | 440 CO | 25 | 24 | Exotique | 2 | 50 | 20 | M + 1 |
| *Heavy Chariot* | 150 CO | 50 | 32 | Exotique | 4 | 50 | 30 | M |
| *Scourgerunner* (TOS) | aucun | 15 | 26 | Exotique | 2 | 50 | 18 | M |
| *Cold One Chariot* (TOS) | aucun | 20 | 30 | Limitée | 2 | 60 | 20 | M + 1 |

> **Verbatim** (`SWC 05 l.9`) : « If other vehicles are used to do the job of a chariot, the GM should consider moderating these rules or imposing significant additional penalties to Tests. »

**Implémente :** [État calculé](../implemente.generated.md#4echarsvehicules-et-profil-d-un-char)

**Voir aussi :** [Attaques contre un char et lieux touchés](#attaques-contre-un-char-et-lieux-touchés), [Choc d’un char](#choc-dun-char)

---

## Allure d’un char

**Sources RAW :** `SWC 05 l.33` · `SWC 05 l.37-43` (table) · `SWC 05 l.45`

L’allure d’un Round est la distance parcourue, 1 M valant 2 yards par Tour (l.73). Elle retire des DR à tout Test de manœuvre.

| Allure | M | Malus |
|---|---|---|
| Au pas | 1-4 | aucun |
| Au trot | 5-8 | −1 DR |
| Au petit galop | 9-12 | −2 DR |
| Au galop | 13-16 | −3 DR |
| Ventre à terre | 16+ | −4 DR |

- Une charrette ou un chariot conduit comme un char subit −2 DR de plus (l.45).

> **Verbatim** (`SWC 05 l.45`) : « If a cart or wagon is being used to perform like a chariot, any Manoeuvre Tests suffer from a further –2 SL. »

**Implémente :** [État calculé](../implemente.generated.md#4echarsallure-d-un-char)

**Voir aussi :** [Test de manœuvre](#test-de-manœuvre)

---

## Attaques contre un char et lieux touchés

**Sources RAW :** `SWC 05 l.49-55` · `SWC 05 l.57-67`

- En mêlée, un char à l’arrêt est touché d’office ; en mouvement, ou pour un point précis, l’attaque est une attaque ciblée à −20 (l.49).
- Le conducteur d’un char en mouvement attaqué en mêlée peut opposer sa **Conduite d’attelage** (l.49), comme à EDOC 047 l.5 et AA 77 l.5 ; à l’arrêt, non.
- À distance, l’attaque suit la règle ordinaire ; un char est en général de Taille *Grande* (+20). Les traits abîment peu bois et toile ; une attaque ciblée sur une pièce fragile peut en déclencher l’effet, au MJ (AA 76 l.42).
- Un véhicule n’a pas de Blessure critique : une attaque ciblée sur un lieu, qui y obtient un Critique, en produit l’effet ; en mouvement, le conducteur passe aussi un Test de manœuvre **Difficile (−20)** (AA 76 l.46).
- **Plate-forme** : un trou, et la moitié des Dégâts à un passager au hasard (AA 76 l.50). **Harnais** : −4 DR à la Conduite d’attelage (l.56). **Roues** : plus d’avance avant réparation ; en mouvement, c’est un renversement (l.60).

> **Verbatim** (`SWC 05 l.49`) : « melee attacks made against a stationary chariot automatically hit. If the chariot is moving, or a creature wishes to attack a specific, difficult-to-hit spot, count the attack as a Called Shot at –20. »
> **Verbatim** (`SWC 05 l.55`) : « if the vehicle is in motion when a Critical Hit is suffered, the driver must make a **Hard (–20) Manoeuvre** Test to retain control. »
> **Verbatim** (`SWC 05 l.63`) : « The shafts are shattered, the traces cut, or the team is separated from the vehicle in some other way. Drive Tests suffer from –4 SL from now on. »

**Implémente :** [État calculé](../implemente.generated.md#4echarsattaques-contre-un-char-et-lieux-touches)

**Voir aussi :** [Dégâts infligés aux véhicules (EDOC)](deplacement.md#dégâts-infligés-aux-véhicules-edoc), qui étend le Test à qui tombe à 0 Blessure et où le harnais rompu vaut un *Incontrôlable*, [Test de manœuvre](#test-de-manœuvre), [Véhicules et profil d’un char](#véhicules-et-profil-dun-char)

---

## Choc d’un char

**Sources RAW :** `SWC 05 l.71-77`

- Un char qui frappe un ennemi inflige les Dégâts de sa colonne *Strike* ; M y remplace le BF, et vaut la distance que le char parcourt ce Tour-là, non son maximum (l.73).
- Les plus légers frappent à la moitié de M, arrondie à l’inférieur (l.75).
- La frappe a le Défaut *Inoffensive* (l.77).

> **Verbatim** (`SWC 05 l.73`) : « This is determined by the distance the chariot moves in the Turn it strikes — not the maximum it could move if it was unimpeded. By default, 1 M is equal to a rate of 2 yards per Turn. »
> **Verbatim** (`SWC 05 l.77`) : « Chariots also possess the *Undamaging* Flaw when used to strike an enemy. »

**Implémente :** [État calculé](../implemente.generated.md#4echarschoc-d-un-char)

**Voir aussi :** [Piétiner et écraser](#piétiner-et-écraser), [Faux de roue](#faux-de-roue)

---

## Faux de roue

**Sources RAW :** `SWC 05 l.81-83`

- Une paire de faux retire à la frappe du char le Défaut *Inoffensive* et lui donne l’Atout *Percutante*.
- Elle ajoute +2 DR à une manœuvre *Trample and Crush* réussie.

> **Verbatim** (`SWC 05 l.83`) : « Strikes made by the chariot lose the *Undamaging* Flaw. Strikes made by the chariot benefit from the *Impact* Quality. Add +2 SL to successful Trample and Crush manoeuvres (see page 79). »

**Implémente :** [État calculé](../implemente.generated.md#4echarsfaux-de-roue)

**Voir aussi :** [Choc d’un char](#choc-dun-char), [Piétiner et écraser](#piétiner-et-écraser)

---

## Test de manœuvre

**Sources RAW :** `SWC 05 l.87` · `SWC 05 l.91-95` (table)

Un Test de manœuvre est un Test de **Conduite d’attelage**, au malus de l’allure, lu à cette table.

| DR | Issue |
|---|---|
| +0 ou plus | Réussite : la manœuvre a lieu. |
| −0 à −5 | Échec : le char garde son cap et son allure du Round précédent. |
| −6 ou moins | Renversement : 2d10 Dégâts à une Localisation au hasard pour chaque occupant, Test d’**Athlétisme Très difficile (−30)** ou État *À Terre* ; char inutilisable avant réparation par un Métier fait pour, plate-forme perdue. |

> **Verbatim** (`SWC 05 l.94`) : « The driver struggles to control the chariot. It continues in the same direction and at the same speed as it travelled in the previous Round. »
> **Verbatim** (`SWC 05 l.95`) : « The chariot topples over. »

**Implémente :** [État calculé](../implemente.generated.md#4echarstest-de-man-uvre)

**Voir aussi :** [Allure d’un char](#allure-dun-char), [Manœuvres du conducteur](#manœuvres-du-conducteur)

---

## Manœuvres du conducteur

**Sources RAW :** `SWC 05 l.99-111`

Un seul conducteur à la fois. Au début du Round, le char garde son cap et son allure du Tour précédent (l.101). À son Tour, le conducteur choisit une conduite :

| Conduite | Coût | Test | Effet |
|---|---|---|---|
| *Maintain Heading* | aucun | aucun | même cap, même allure ; il garde son Action |
| *Simple Manoeuvre* | Action | aucun | après l’avance : virer de 90° au plus, s’arrêter ou accélérer |
| *Haul on the Reins* | Mouvement et Action | aucun | arrêt net ; les autres occupants passent un Test d’**Athlétisme Intermédiaire (+0)** ou sont *À Terre* |
| *Quick Manoeuvre* | Mouvement et Action | **Accessible (+20)** | avant l’avance : virer de 90° au plus ou changer d’allure |
| *Complex Manoeuvre* | Mouvement et Action | **Complexe (−10)** | demi-tour, ou écart devant un obstacle |

> **Verbatim** (`SWC 05 l.101`) : « At the start of any Round, the chariot is assumed to be travelling in the same direction and at the same speed as it did the previous Turn. »
> **Verbatim** (`SWC 05 l.105`) : « After it has moved, the driver can use their Action to turn up to 90 degrees, bring the chariot to a halt, or increase the speed of the chariot. »

**Implémente :** [État calculé](../implemente.generated.md#4echarsman-uvres-du-conducteur)

**Voir aussi :** [Test de manœuvre](#test-de-manœuvre), [Manœuvres de combat](#manœuvres-de-combat)

---

## Manœuvres de combat

**Sources RAW :** `SWC 05 l.115-119`

- Une attaque que la manœuvre du conducteur donne à qui est à bord se porte à ce moment, hors de son rang d’Initiative de combat.
- Seule une manœuvre de combat réussie le permet ; sinon l’ordre d’Initiative vaut.

> **Verbatim** (`SWC 05 l.117`) : « any characters on board the chariot who can make an attack because of the manoeuvre may do so outside of their normal Combat Initiative. »
> **Verbatim** (`SWC 05 l.119`) : « these exceptions only occur in cases where the driver pulls off a combat manoeuvre. »

**Implémente :** [État calculé](../implemente.generated.md#4echarsman-uvres-de-combat)

**Voir aussi :** [Piétiner et écraser](#piétiner-et-écraser), [Attaque de passage](#attaque-de-passage)

---

## Piétiner et écraser

**Sources RAW :** `SWC 05 l.123-125` · `SWC 05 l.129-135` (table)

Mouvement et Action du conducteur. Test de manœuvre **Intermédiaire (+0)** pour mener le char droit sur l’ennemi ; réussi, son DR (+2 avec des faux) entre dans un Test opposé **Conduite d’attelage / Esquive**. Une cible qui ne peut bouger compte comme ayant tiré 00.

| DR du conducteur | Issue |
|---|---|
| +6 ou plus | choc, cible *À Terre* ; bêtes et gens à bord l’attaquent aussitôt |
| +3 à +5 | choc ; les gens à bord l’attaquent |
| +0 à +2 | la cible perd ses prochains Mouvement et Action ; les gens à bord l’attaquent |
| −0 à −2 | la cible perd son prochain Mouvement ; les gens à bord l’attaquent, puis elle riposte sur une bête, le char ou l’un des gens |
| −3 ou moins | renversement : 2d10 Dégâts aux occupants, Test d’**Athlétisme Très difficile (−30)** ou *À Terre*, char inutilisable |

> **Verbatim** (`SWC 05 l.125`) : « If this Manoeuvre Test is successful, retain the SL, adding a further +2 SL if the chariot is equipped with wheel scythes. »
> **Verbatim** (`SWC 05 l.131`) : « All creatures pulling the chariot and characters on board the chariot may make an immediate melee attack against the target. »

**Implémente :** [État calculé](../implemente.generated.md#4echarspietiner-et-ecraser)

**Voir aussi :** [Choc d’un char](#choc-dun-char), [Test de manœuvre](#test-de-manœuvre)

---

## Attaque de passage

**Sources RAW :** `SWC 05 l.139-141`

- Mouvement et Action du conducteur : Test de manœuvre **Intermédiaire (+0)** pour longer un ennemi.
- Réussi, chacun de l’équipage qui n’a pas agi ce Round peut l’attaquer en mêlée comme s’il venait de Charger.
- La cible riposte sur une bête, le char ou l’un des gens, à son choix, si son Initiative de combat égale ou passe celle du conducteur ; plus basse, elle ne riposte pas.
- Le char peut continuer sa course ; c’est un Désengagement, pas une fuite.

> **Verbatim** (`SWC 05 l.141`) : « any chariot crew who have not made an Action this Round may make a melee attack against the target as if they had Charged into combat. »
> **Verbatim** (`SWC 05 l.141`) : « The chariot may continue to move. This counts as Disengaging rather than Fleeing. »

**Implémente :** [État calculé](../implemente.generated.md#4echarsattaque-de-passage)

**Voir aussi :** [Manœuvres de combat](#manœuvres-de-combat), [Manœuvres du conducteur](#manœuvres-du-conducteur)

---

## Chars volants et chars de mer

**Sources RAW :** `SWC 05 l.145-149`

- *Skycutter* (tiré par un roc) et *Tidecutter* (tiré par un poisson géant) comptent comme *Light Chariot*, l’un en l’air, l’autre sur l’eau ; la Conduite d’attelage les mène.
- Un accident y ajoute la chute ou la perte en mer.
- Prix : 40 CO pour le *Tidecutter*, 500 CO au moins pour le *Skycutter*, sans la bête.

> **Verbatim** (`SWC 05 l.147`) : « Both craft count as Light Chariots, but they can only be flown through the air or pulled across the water, respectively. »

**Implémente :** [État calculé](../implemente.generated.md#4echarschars-volants-et-chars-de-mer)

**Voir aussi :** [Véhicules et profil d’un char](#véhicules-et-profil-dun-char)

---

## Plate-forme de combat

**Sources RAW :** `SWC 05 l.153-157`

Une plate-forme de combat donne à qui s’y tient plusieurs avantages du combat monté :

- le Mouvement est celui des bêtes ; le conducteur sprinte à la Conduite d’attelage ;
- +2 DR à une attaque de mêlée sur une cible plus petite que la plate-forme ;
- qui frappe choisit le passager ou la bête, à −10 s’il vise le passager en étant plus petit que la bête ;
- une bête *Dressée (Guerre)* est un combattant de plus, avec son Action, sa Taille aux Dégâts, sa *Peur* ou sa *Terreur* ;
- −20 à l’Esquive à bord, sauf Talent *Trick Rider* (*Acrobaties équestres*).

> **Verbatim** (`SWC 05 l.157`) : « Any melee attack from a rider on a target smaller than their platform gains a bonus of +2 SL. »
> **Verbatim** (`SWC 05 l.157`) : « Draft animals with the *Trained (War)* Trait are effectively extra combatants and may use their own Action to attack opponents. »

**Implémente :** [État calculé](../implemente.generated.md#4echarsplate-forme-de-combat)

**Voir aussi :** [Mort d’une bête de trait](#mort-dune-bête-de-trait)

---

## Mort d’une bête de trait

**Sources RAW :** `SWC 05 l.161-165` · `SWC 05 l.169-174` (table)

- Une bête morte ou hors d’état : le char ne peut plus avancer, même le corps détaché (l.161).
- En mouvement, le conducteur passe un Test de **Conduite d’attelage Intermédiaire (+0)** ; avant son Tour, l’allure est celle du Tour précédent (l.163).
- Les occupants sont ceux du char, ses bêtes et leurs cavaliers ; *À Terre*, ils perdent le bénéfice de la plate-forme (l.165).

| DR | Issue |
|---|---|
| +3 ou plus | arrêt sûr |
| +0 à +2 | arrêt brusque : **Athlétisme Intermédiaire (+0)** ou *À Terre* |
| −0 à −2 | arrêt heurté : 1d10 Dégâts, **Athlétisme Complexe (−10)** ou *À Terre* |
| −3 ou moins | renversement : 2d10 Dégâts, **Athlétisme Très difficile (−30)** ou *À Terre*, char inutilisable, plate-forme perdue |

> **Verbatim** (`SWC 05 l.161`) : « Should one of the creatures pulling the chariot be killed or incapacitated, the chariot may not move. »
> **Verbatim** (`SWC 05 l.163`) : « the driver of the chariot should make a **Challenging (+0) Drive** Test to bring the vehicle to a safe stop. »

**Implémente :** [État calculé](../implemente.generated.md#4echarsmort-d-une-bete-de-trait)

**Voir aussi :** [Plate-forme de combat](#plate-forme-de-combat), [Test de manœuvre](#test-de-manœuvre)
