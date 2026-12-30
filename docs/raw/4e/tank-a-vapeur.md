# Atlas RAW — Tank à vapeur (The Emperor's Wrath)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d’agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
> Chaque champ **Implémente** référence le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Places et charge d’un tank](#places-et-charge-dun-tank)
- [Systèmes d’un tank](#systèmes-dun-tank)
- [Points de Vapeur](#points-de-vapeur)
- [Servir la chaudière](#servir-la-chaudière)
- [Marche d’un tank en combat](#marche-dun-tank-en-combat)
- [Route d’un tank](#route-dun-tank)
- [Incidents d’un tank](#incidents-dun-tank)
- [Armes d’un tank](#armes-dun-tank)
- [Combattre un tank](#combattre-un-tank)
- [Réparer un tank](#réparer-un-tank)
- [Modifications d’un tank](#modifications-dun-tank)
- [Tanks nommés](#tanks-nommés)

---

## Places et charge d’un tank

**Sources RAW :** `EW 16 l.13-17`

- À l’intérieur : cinq Personnages de Taille *Moyenne* ou moins ; sur le toit, cinq de Taille *Moyenne* de plus (l.13).
- Sans tourelle : quatre à l’intérieur, six sur le toit (l.15).
- Encombrement transporté : 2 à l’intérieur, 50 sur le toit (l.17).

**Implémente :** [État calculé](../implemente.generated.md#4etank-a-vapeurplaces-et-charge-d-un-tank)

**Voir aussi :** [Modifications d’un tank](#modifications-dun-tank)

---

## Systèmes d’un tank

**Sources RAW :** `EW 16 l.21-31`

- Trois systèmes se servent de l’intérieur : la **locomotion** (conduire), l’**armement** (tirer ou charger), l’**ingénierie** (la chaudière) (l.21-27).
- Chaque système ne sert qu’une fois par Round, même à plusieurs ; une arme ne tire qu’une fois par Round, mais tous peuvent la charger (l.29).
- Changer de système en combat, par échange avec un allié ou vers une place libre, prend le Mouvement du Tour (l.31).

> **Verbatim** (`EW 16 l.29`) : « Each of these Steam Tank systems can only be used once per combat round, even if multiple Characters are operating the system. »

**Implémente :** [État calculé](../implemente.generated.md#4etank-a-vapeursystemes-d-un-tank)

**Voir aussi :** [Servir la chaudière](#servir-la-chaudière), [Marche d’un tank en combat](#marche-dun-tank-en-combat), [Armes d’un tank](#armes-dun-tank)

---

## Points de Vapeur

**Sources RAW :** `EW 18 l.5-13`

- Le tank n’a pas d’Action : son équipage sert ses systèmes à son Tour (l.5).
- Marcher et tirer dépensent des **Points de Vapeur** (l.9).
- Au début du combat, un Personnage qui sert la chaudière et a au moins une Augmentation en Métier (Ingénieur) choisit combien le tank en a ; sinon il en a 0 (l.9).
- **Pression maximale** : 10 par défaut ; incidents et modifications la changent (l.11).
- Le score descend sous 0 et monte au-delà du maximum, sans limite (l.13).
- Un incident se tire sur-le-champ quand, au Tour d’un Personnage, le score passe sous 0 ou au-dessus du maximum ; un autre au début de chaque Round tant qu’il y est (l.13).

> **Verbatim** (`EW 18 l.13`) : « However, if during a Character's turn a vehicle's Steam Points are reduced below 0, or become higher than the tank's Maximum Pressure rating, it immediately rolls for a Steam Tank Mishap. »

**Implémente :** [État calculé](../implemente.generated.md#4etank-a-vapeurpoints-de-vapeur)

**Voir aussi :** [Servir la chaudière](#servir-la-chaudière), [Incidents d’un tank](#incidents-dun-tank)

---

## Servir la chaudière

**Sources RAW :** `EW 18 l.17-27`

- Une fois par Round, une Action : la quantité de points à gagner ou à perdre se dit avant le Test (l.17).
- **Monter** : Métier (Ingénieur) Intermédiaire (+0) ; **descendre** : Métier (Ingénieur) Accessible (+20) (l.19).
- **Réussite** : la quantité dite, à un écart au choix d’un point par DR au plus (l.21).
- **Échec** : la quantité dite, plus ou moins un écart d’un point par DR négatif au plus, un au moins ; le MJ tranche (l.23).
- Un Échec ne retourne jamais le sens voulu ; il peut réduire l’effet à 0 (l.25).

> **Verbatim** (`EW 18 l.25`) : « No matter how badly the Test fails, an attempt to increase Steam Points can never result in a net reduction of Steam Points, and an attempt to decrease Steam Points can never result in a net increase of Steam Points. »

**Implémente :** [État calculé](../implemente.generated.md#4etank-a-vapeurservir-la-chaudiere)

**Voir aussi :** [Points de Vapeur](#points-de-vapeur), [Incidents d’un tank](#incidents-dun-tank)

---

## Marche d’un tank en combat

**Sources RAW :** `EW 18 l.31-41`

- Une fois par Round, une Action de qui conduit : il dit combien de points il dépense, jamais plus que le tank n’en a (l.31).
- Un point fait avancer de 3 yards, puis permet de tourner de 45° ; ou reculer de 2 yards, puis de tourner de 45° (l.33).
- Un terrain qui gêne divise la vitesse par deux ; clôtures, murs et feuillages peuvent céder sans ralentir, au jugement du MJ (l.35).
- Un ennemi sur la route : un seul Test de Conduite contre l’Esquive de chacun ; manquée, l’arme du tank frappe à +10, à la Taille *Énorme*, sans Avantage gagné ni perdu ni Désengagement (l.37). Un même Personnage n’est touché qu’une fois par Tour (l.39).
- Un allié heurté : la même attaque, d’office à 0 DR ; à égalité, le défenseur l’emporte (l.41).

> **Verbatim** (`EW 18 l.33`) : « For each Steam Point spent, the vehicle moves 3 yards directly forward. After each section of 3 yard movement, the driver may choose to rotate the vehicle 45 degrees in either direction. »

**Implémente :** [État calculé](../implemente.generated.md#4etank-a-vapeurmarche-d-un-tank-en-combat)

**Voir aussi :** [Points de Vapeur](#points-de-vapeur), [Combattre un tank](#combattre-un-tank)

---

## Route d’un tank

**Sources RAW :** `EW 16 l.35-41`

- Un Personnage au moins, avec une Augmentation en Métier (Ingénieur), commande la chaudière : M 4 au pas, 12 heures durant, sans jamais courir. Toutes les 12 heures, Métier (Ingénieur) Intermédiaire (+0), sinon un incident (l.35).
- Allure accélérée : jusqu’à cinq fois cette vitesse. Après chaque heure, l’ingénieur réussit un Test de Métier (Ingénieur) Intermédiaire (+0), sinon un incident ; −10 à M 5-6, −20 à M 7-8, −30 à M 9-10 (l.37).
- Un seul Personnage à la conduite et à la chaudière : −10 à M 5, −20 à M 6, −30 à M 7 (l.39).
- Terrain difficile et mauvais temps ralentissent ; feuillages et ruines cèdent (l.41).

**Implémente :** [État calculé](../implemente.generated.md#4etank-a-vapeurroute-d-un-tank)

**Voir aussi :** [Incidents d’un tank](#incidents-dun-tank)

---

## Incidents d’un tank

**Sources RAW :** `EW 17 l.5-16` (table) · `EW 17 l.18-40`

| d100 | Incident | Effet |
|---|---|---|
| 01-24 | *Out of Control* | au Tour du conducteur, tous les points se dépensent en marche, au choix du MJ ; à 0 point, un autre incident ; le conducteur la reprend par une Action et un Test de Conduite Intermédiaire (+0) (l.20) |
| 25-49 | *Leaking Steam* | +d10 Dégâts à un occupant au hasard ; −1 point à chaque fin de Round, −1 mph en route ; réparé en une heure, Métier (Ingénieur) +0 (l.24) |
| 50-74 | *Overheating* | +d10 Dégâts à tous à bord ; Pression maximale −1, −1 mph en route ; réparé en une heure, Métier (Ingénieur) +0 (l.28) |
| 75-94 | *Weapon Disabled* | une arme au hasard hors d’usage, +d10 Dégâts à ses servants ; réparée en 12 heures, Métier (Ingénieur) +0 (l.32) |
| 95-99 | *Immobilised* | le tank ne marche plus, +d10 Dégâts à qui tient la locomotion et la chaudière ; réparé en atelier (l.36) |
| 00 | *Meltdown* | +2d10 Dégâts à tous à bord, points à 0, tank détruit (l.40) |

- Un incident qui blesse tous ceux de l’intérieur blesse aussi ceux du toit (l.5). L’Endurance et l’Armure réduisent ces Dégâts.

> **Verbatim** (`EW 17 l.5`) : « A Steam Tank suffers Mishaps from battle damage or system stress. When prompted, roll a d100, and consult the chart one page 22 for the Mishap's effects. »

**Implémente :** [État calculé](../implemente.generated.md#4etank-a-vapeurincidents-d-un-tank)

**Voir aussi :** [Points de Vapeur](#points-de-vapeur), [Réparer un tank](#réparer-un-tank)

---

## Armes d’un tank

**Sources RAW :** `EW 19 l.3-23` · `EW 19 l.25-32` (table) · `EW 19 l.36-50` (table) · `EW 19 l.52-110`

- Toutes sont du Groupe Projectiles (Ingénierie) ; une attaque par arme et par Round (l.5).
- L’arme principale coûte 4 Points de Vapeur et tire droit devant ; celle de la tourelle en coûte 2 et tire de tous côtés. Un tir qui mènerait sous 0 point est refusé (l.7-9).
- Trappe ouverte : un Mouvement pour sortir à mi-corps et tirer de ses propres armes, à couvert (−30) ; qui grimpe sur le tank (Athlétisme +0) atteint l’équipage par la trappe d’un tireur neutralisé (l.13-15).
- Une arme démontée, ou une chaudière à l’arrêt, ne tire plus (l.19).

| Arme | Prix | Enc | Disponibilité | Portée | Dégâts | Atouts et Défauts |
|---|---|---|---|---|---|---|
| Canon à vapeur (moyen) | 100 CO | 45 | Exotique | 120 | +12 | *Blackpowder, Dangerous, Reload 6, Crewed 2* |
| Mortier à vapeur | 50 CO | 45 | Exotique | 160 | — | *Blackpowder, Reload 4, Crewed 2* |
| Pierrier de tank | 20 CO | 5 | Rare | 60 | +14 | *Blackpowder, Dangerous, Reload 4* |
| Lance-vapeur | 50 CO | 10 | Exotique | 20 | +6 | *Dangerous, Blast 5* |
| Triple canon feu d’enfer | 500 CO | 75 | Exotique | 130 | +9 | *Blackpowder, Dangerous, Reload 4, Salvo 3* |

- **Boulet** : il peut toucher plusieurs cibles alignées, au jugement du MJ (l.58) ; règle optionnelle « Un boulet traverse une file ».
- **Lance-vapeur** : une cible à 20 yards au plus ; tous les Personnages à 5 yards d’elle, ou entre elle et le tank, sont frappés. Un seul jet de Projectiles (Ingénierie), opposé à l’Esquive de chacun ; qui n’esquive pas subit +6 et le DR, moins son Bonus d’Endurance, sans ses PA ; le tireur ne gagne ni ne perd d’Avantage (l.66).
- ***Crewed*** : l’équipe possède la Compétence ; sous l’effectif, recharge doublée, puis *Imprecise*, puis *Dangerous* (l.68-89).
- ***Salvo*** : autant de tirs que l’indice, −10 cumulé par tir de plus au même Tour ; elle n’a besoin de Recharge qu’à 0 (l.93, l.104, l.110). Son indice de Recharge atteint ne rend qu’un tir (l.34).
- Un raté d’une arme à *Salvo* joue d’abord son effet, puis cette table (l.97-102, l.106) ; le chiffre des unités du tir y sert de DR :

| d10 | Effet |
|---|---|
| 1-4 | tous les servants subissent les Dégâts entiers au bras principal ; l’arme est détruite |
| 5-7 | de même, à une Localisation au hasard |
| 8-9 | de même, une fois par point de *Salvo* restant |
| 10 | un tir par point de *Salvo* restant, dans une direction au hasard, à d100 yards : qui se trouve entre l’arme et ses points de chute fait un Test d’Esquive Très Difficile (−30) ou est touché |

> **Verbatim** (`EW 19 l.7`) : « A gunner cannot choose to use a Steam Tank weapon if attacking would reduce the vehicle to below 0 Steam Points. »

**Implémente :** [État calculé](../implemente.generated.md#4etank-a-vapeurarmes-d-un-tank)

**Voir aussi :** [Points de Vapeur](#points-de-vapeur), [Modifications d’un tank](#modifications-dun-tank)

---

## Combattre un tank

**Sources RAW :** `EW 19 l.112-131`

- Il cause *Terreur 1* (l.114).
- Qui conduit défend à la Conduite ; sans conducteur, ou contre qui a grimpé à bord (Athlétisme +0), le tank a −10 DR d’office (l.116).
- Taille *Énorme* : +40 aux tirs, +10 en mêlée à qui est *Grand* ou plus petit (l.118).
- Endurance 80, Blessures 80, ni Localisation ni Critique ordinaire (l.120). À 0 Blessure, il est détruit (l.122).
- Un incident se tire à 20 Blessures ou plus d’une seule attaque, ou à un Critique qui en inflige une au moins (l.124).
- Attaque ciblée (−20), qui change l’incident qu’elle cause (l.126) :
  - les **roues** : *Weapon Disabled* devient *Immobilised* (l.128) ;
  - une **arme** au choix : *Out of Control* et *Immobilised* deviennent *Weapon Disabled* (l.129) ;
  - la **chaudière** : *Leaking Steam* et *Overheating* s’appliquent deux fois (l.130) ;
  - un **accès**, trappe ou porte : aucun incident, l’accès est détruit et l’équipage se frappe directement (l.131).

> **Verbatim** (`EW 19 l.120`) : « For purposes of absorbing Damage, Steam Tanks have 80 Toughness (reducing all incoming Damage by their Toughness Bonus of 8), and 80 Wounds. »

**Implémente :** [État calculé](../implemente.generated.md#4etank-a-vapeurcombattre-un-tank)

**Voir aussi :** [Incidents d’un tank](#incidents-dun-tank), [Réparer un tank](#réparer-un-tank)

---

## Réparer un tank

**Sources RAW :** `EW 19 l.133-145`

- Hors combat, outils et matériaux en main : une heure, Métier (Ingénieur) Intermédiaire (+0), 1d10 + DR Blessures rendues (l.135).
- Détruit, il se remorque à l’atelier, à 450 d’Encombrement (l.139).
- Une modification se fait à l’atelier de l’École, par faveur ; sur le terrain, par un Test étendu (l.143).

**Implémente :** [État calculé](../implemente.generated.md#4etank-a-vapeurreparer-un-tank)

**Voir aussi :** [Incidents d’un tank](#incidents-dun-tank), [Modifications d’un tank](#modifications-dun-tank)

---

## Modifications d’un tank

**Sources RAW :** `EW 20 l.5-19` · `EW 20 l.23-38` (table) · `EW 20 l.40-76`

| Modification | Condition | Effet |
|---|---|---|
| *Steam cannon* | remplace le *Helblaster tri-gun* | son profil (`EW 19 l.28`) |
| *Steam mortar* | remplace le *Helblaster tri-gun*, exige le toit ouvert | son profil (`EW 19 l.29`) |
| *Reinforced prow* | remplace le *Helblaster tri-gun* | Endurance +10, éperonnage à +12 (l.11) |
| *Swivel guns* | exige le toit ouvert | deux, sans Point de Vapeur, de tous côtés (l.15) |
| *Bazalgette gun-ring* | remplace le *steam gun* | profil du *handgun*, *Blast 2, Impact, Repeater 2, Reload 12* (l.44) |
| *Remove turret* | — | places du tank sans tourelle (l.48) |
| *Fighting platform* | remplace la tourelle | couvert (−30) ; mêlée contre un piéton à l’allonge Longue, +20 (l.54) |
| *Open top* | remplace la tourelle | Endurance et Blessures −20, équipage attaquable à couvert (−30) (l.58) |
| *Emergency vent* | — | une purge réussie : d10 Dégâts à 3 yards, Armure ignorée (l.66) |
| *Additional boiler carriage* | — | Pression maximale +5, vitesse divisée par deux, chaudière ciblée sans −20 (l.72) |
| *Self-destruct system* | — | une Action, Métier (Ingénieur) +0 : *Meltdown*, jusqu’à 3 yards (l.76) |

**Implémente :** [État calculé](../implemente.generated.md#4etank-a-vapeurmodifications-d-un-tank)

**Voir aussi :** [Places et charge d’un tank](#places-et-charge-dun-tank), [Armes d’un tank](#armes-dun-tank)

---

## Tanks nommés

**Sources RAW :** `EW 04 l.13-20` (table) · `EW 04 l.24-31` (table)

| Tank | Configuration |
|---|---|
| Conqueror, Indomitable | *steam cannon* et *steam gun* en tourelle (l.13, l.24) |
| Deliverance | *steam cannon*, *steam gun* en tourelle, *additional boiler carriage* (l.15) |
| Emperor’s Wrath, Old Reliable | *Helblaster tri-gun* et *steam gun* en tourelle (l.17, l.28) |
| Implacable | toit ouvert, *steam mortar* (l.19) |
| Miragliano | *Bazalgette gun-ring* en tourelle ; arme principale non dite (l.26) |
| Von Zeppel | *fighting platform* sur la coque ; arme principale non dite (l.30) |

**Implémente :** [État calculé](../implemente.generated.md#4etank-a-vapeurtanks-nommes)

**Voir aussi :** [Modifications d’un tank](#modifications-dun-tank)
