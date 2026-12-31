# Atlas RAW — Combat naval (La Mer des Griffes)

> Règles **RAW** du combat naval WFRP4, consolidées depuis **La Mer des Griffes** (MDG) ch.12-14, à usage
> d'agent. Chaque topic = **synthèse fidèle** + **Sources RAW** (`MDG NN l.X` ; NN = préfixe du fichier de
> chapitre `Source/WH - V4 - La Mer de Griffe/NN - …`, l = lignes du `.md`) + **citations verbatim** +
> **Voir aussi** + **Implémente** (module `src/`) + **État du code** (✅ fait · ⚠️ partiel · ❌ faux · ⬜ manquant).
>
> ⚠️ **Cette fiche est née d'un constat** : les implémentations naval ont répété des violations RAW faute
> d'avoir lu le mécanisme COMPLET d'abord — une fiche RAW se lit AVANT d'implémenter. Elle est la
> **référence** ; on implémente CONTRE elle, plus de mémoire. Abréviation `MDG` : [`sources.md`](../sources.md).
> Combat à pied / qualités d'arme génériques → [`combat.md`](combat.md).
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Tests d'équipage : mécanisme général](#tests-déquipage--mécanisme-général)
- [Tests d'équipage : les types et leur rôle essentiel](#tests-déquipage--les-types-et-leur-rôle-essentiel)
- [L'équipage comme RESSOURCE — le Round naval](#léquipage-comme-ressource--le-round-naval)
- [Manœuvre / Navigation du navire](#manœuvre--navigation-du-navire)
- [Stats de coque (E, B, Contenance, Man)](#stats-de-coque-e-b-contenance-man)
- [Artillerie : pièces et munitions](#artillerie--pièces-et-munitions)
- [Artillerie : Arme d'équipe et sous-effectif](#artillerie--arme-déquipe-et-sous-effectif)
- [Tir de batterie (la bordée)](#tir-de-batterie-la-bordée)
- [Infliger des Dégâts aux navires](#infliger-des-dégâts-aux-navires)
- [Critiques de navire (Éclats, Voie d'eau, En flammes)](#critiques-de-navire-éclats-voie-deau-en-flammes)
- [Critiques de gréement et propulsion](#critiques-de-gréement-et-propulsion)
- [Collision / éperonnage](#collision--éperonnage)
- [Moral du navire](#moral-du-navire)
- [Navires menés par une bête (Temple of Spite)](#navires-menés-par-une-bête-temple-of-spite)

---

## Tests d'équipage : mécanisme général

### Règle

#### Tests d'équipage › Faire un Test d'équipage

**Sur un grand navire.** À la place d'un Test seul, chacun fait le Test de son rôle, et on additionne les DR. (MDG 72 l.5, MDG 72 l.9)

**Réussi** si le total fait 1 DR ou plus. À 0, le MJ choisit. (MDG 72 l.9)

**Rôle essentiel.** Le MJ peut en désigner un : ses DR comptent double, en bien comme en mal. (MDG 72 l.15)

| Rôle | Compétence |
|---|---|
| Capitaine | = |
| Timonier | = |
| Vigie | = |
| Mousse | = |
| Navigateur | = |
| Artilleur | = |
| Cuisinier | = |
| Chirurgien | = |
| Chansonnier | = |

(MDG 72 l.17-28)

**Un rôle qui ne sert pas au Test.** Tu peux aider comme Mousse. (MDG 72 l.11)

#### Tests d'équipage › Qui lance les dés

**Le joueur** lance pour tous ceux qui tiennent son rôle. À plusieurs personnages dans un même rôle, chacun lance. (MDG 72 l.32)

**Un PNJ** lance seulement si personne d'autre ne tient le rôle, s'il compte dans l'histoire, s'il est meilleur que vous, ou si vous lui laissez la place. (MDG 72 l.34, MDG 72 l.36-38)

**Un saboteur** ne lance pas. Le MJ retire 1 à 5 DR au Test selon ce qu'il fait. (MDG 72 l.40, MDG 72 l.42)

#### Tests d'équipage › Il manque du monde

**Deux rôles pour une personne.** Elle fait les deux jets, avec 2 crans de Difficulté en plus. (MDG 72 l.48)

**Moins que l'équipage minimum.** −2 DR au Test d'équipage, et jamais mieux qu'un Succès Minime. Sur un grand navire, −2 DR par tranche de 10 % qui manque. (MDG 72 l.50)

### Preuves

**Synthèse.** Pour un grand vaisseau, au lieu de Tests individuels, on fait des **Tests d'équipage** : plusieurs
Personnages tenant des **rôles** contribuent, **chacun fait SON Test, tous les DR sont additionnés**. **Total ≥ 1
DR = succès** (le MJ peut accepter 0). Le MJ peut donner des bonus/pénalités en masse. Un rôle peut être déclaré
**essentiel** → son DR (positif OU négatif) **compte double**. **Mousse** est le rôle par défaut de ceux qui ne
sont pas utiles ailleurs (facultatif si on n'a pas un bon niveau de Voile). **Qui lance** : un PJ tenant un rôle
lance pour représenter tous ceux qui le tiennent ; plusieurs PJ au même rôle → tous lancent, total cumulé. **Si
les PJ tiennent plusieurs rôles importants, les PNJ ne contribuent pas** (la perf des PJ représente tout
l'équipage) — un PNJ ne lance QUE pour un rôle qu'aucun PJ n'occupe, ou s'il est plus compétent, ou comme némésis.
Un saboteur **ne lance pas** : le MJ impose −1 à −5 DR. **Manque de bras** : si trop peu de marins, un marin peut
**cumuler 2 rôles** (les deux jets, **+2 crans de Difficulté**) ; si on ne peut toujours pas remplir le minimum,
le Test subit **−2 DR et plafonne au Succès Minime** (sur un grand navire, le modificateur s'applique **par tranche
de 10 % d'équipage manquant**).

**Sources RAW.** `MDG 72 l.5` · `l.9` · `l.11` · `l.15` · `l.32` · `l.34-38` · `l.40-42` · `l.46-50`.

**Citations.**
- `MDG 72 l.9` — « tout le monde effectue son Test individuel et tous les DR sont additionnés… **Si le total est
  de 1 DR ou plus, le résultat global est un succès.** »
- `MDG 72 l.15` — « l'un des rôles est essentiel… **il compte double. Tout DR, ou DR négatif, qu'il génère est
  alors doublé.** »
- `MDG 72 l.34` — « Si les Personnages… jouent plusieurs rôles importants, alors **il n'est pas utile que les PNJ
  contribuent** : la performance des Personnages représente celle de tout l'équipage. »
- `MDG 72 l.48` — « un même membre d'équipage peut cumuler deux rôles… mais la **Difficulté de ces jets augmente
  de 2 crans** pour représenter leur attention divisée. »

**Voir aussi.** [Tests d'équipage : les types](#tests-déquipage--les-types-et-leur-rôle-essentiel) · [L'équipage
comme ressource](#léquipage-comme-ressource--le-round-naval) · [`tests.md`](tests.md) (DR, Succès Minime).

**Implémente :** [État calculé](../implemente.generated.md#4ecombat-navaltests-d-equipage-mecanisme-general)

**État du code.** ✅ somme des DR, essentiel ×2, Moral, « un jet par poste » (PJ + 1 marin représentant).
✅ **Manque de bras** : cumul 2 rôles = +2 crans (`crewActed` + `easeDifficulty(-2)`) ET sous-effectif d'équipage
sous le (É) de la propulsion du jour (`MDG 54 l.43`), −2 DR et plafond Succès Minime, une fois pour un petit
équipage (Taille Petite à Moyenne, `MDG 56 l.107`), par tranche de 10 % manquante pour un grand navire ; le navire de
campagne compte ses héros aptes et ses inscrits (`MDG 61 l.41`), une autre coque son Équipage moins ses marins hors
d'état (`shipUndercrew`/`undercrewPenalty`, #2853), branché aux Tests d'équipage du combat et du voyage par `rangeesDEquipage`).
✅ **Seuil de succès** (MDG 60 l.3) : `crewTestSuccess`, source unique, le « 0 = succès » offert au MJ étant une règle
optionnelle (`equipage-zero-dr-succes`). ✅ saboteur −1 à −5 DR (`shipSaboteurDR`, clampé).
⬜ Chansonnier (bonus de chant non chiffré par le RAW → non modélisé, OK).

---

## Tests d'équipage : les types et leur rôle essentiel

### Règle

#### Tests d'équipage › Quel Test, avec quels rôles

| Le Test | Rôle essentiel | Aussi |
|---|---|---|
| Avancer | Capitaine | Chansonnier, Mousse, Navigateur, Timonier |
| Poursuivre ou fuir | Mousse | Capitaine, Chansonnier, Navigateur, Timonier |
| Manœuvrer | Timonier | Capitaine, Chansonnier, Mousse, Navigateur |
| Voir un danger, une terre, un phare | Vigie | Chansonnier, Mousse, Navigateur, Timonier |
| Garder le cap | Navigateur | Capitaine, Mousse, Timonier, Vigie |
| Affaler les voiles | = | Capitaine, Chansonnier, Timonier, Vigie |
| Chasser les rats | Mousse | Capitaine, Chansonnier, Timonier, Vigie |
| Rude épreuve | = | Chansonnier, Chirurgien, Mousse, Navigateur |
| Réparer | Mousse | Capitaine, Chansonnier, Navigateur, Timonier |
| Tirer une bordée | Artilleur | Capitaine, Chansonnier, Mousse, Timonier |

(MDG 73 l.11, MDG 73 l.17, MDG 73 l.23, MDG 73 l.29, MDG 73 l.35, MDG 73 l.41, MDG 73 l.49, MDG 73 l.59, MDG 73 l.69, MDG 73 l.75)

**Chasser les rats.** Test étendu, 1d10 heures par Test. Un nid demande 10 DR à (+0). Un chat ou un petit chien féroce donne +1 DR. Un Ratier prend le rôle essentiel, avec Projectiles (Fronde). (MDG 73 l.45, MDG 73 l.47)

**Rude épreuve.** Quand la terre est loin depuis trop longtemps, ou que la faim, la maladie ou la peur gagnent. Chaque DR négatif au total retire 1 au Moral. (MDG 73 l.53, MDG 73 l.55)

**Réparer.** Remplace n'importe quel Test de réparation, avec −2 DR si personne n'a le Métier voulu. (MDG 73 l.65, MDG 73 l.67)

### Preuves

**Synthèse.** Chaque situation a son type, qui définit les rôles pertinents (italique RAW = **essentiel**). Tous
partagent le pool **Capitaine / Chansonnier / Mousse / Navigateur / Timonier / Vigie / Artilleur**.

| Type | Rôle essentiel | Note |
|---|---|---|
| **Progression** (Navigation normale) | *Capitaine* | `MDG 73 l.9-11` |
| **Progression en Poursuite** | *Mousse* | `MDG 73 l.13-17` (les Mousses rament/réduisent la voilure) |
| **Manœuvre** (virage serré, obstacle) | *Timonier* | `MDG 73 l.19-23` |
| **Perception** (repérer un péril) | *Vigie* | `MDG 73 l.25-29` |
| **Orientation** (garder le cap) | *Navigateur* | `MDG 73 l.31-35` |
| **Affaler les voiles** (gros vent) | *Mousse* | `MDG 73 l.37-41` |
| **Extermination des nuisibles** (Test étendu) | *Mousse* | `MDG 73 l.43-49` ; Ratier (Projectiles Fronde) possible |
| **Rude épreuve** (moral en mer) | *Cuisinier* | `MDG 73 l.51-59` ; DR négatifs → baisse le Moral |
| **Entretien** (réparations) | *Mousse* | `MDG 73 l.61-69` ; −2 DR si remplace un charpentier formé |
| **Tir de batterie** (bordée) | *Artilleur* | `MDG 73 l.71-75` |

**Sources RAW.** `MDG 73 l.7-75`. **Données.** `src/data/crew-test-types.json` (10 types), `crew-roles.json`.

**État du code.** ✅ `manoeuvre` (Timonier ★) + `batterie` (Artilleur ★) câblés. ⬜ les 8 autres types existent en
donnée mais ne sont pas déclenchés par le jeu (perception, orientation, progression… = futurs).

---

## L'équipage comme RESSOURCE — le Round naval

**Synthèse.** ⚠️ **Le combat naval RAW est ABSTRAIT, pas un tour tactique par cases.** Il repose sur la
**Course-poursuite** (`MDG 65 l.3-68`) : une **Distance** (10 m/point) entre les navires ; **par ordre
d'Initiative, chaque navire fait UN Test de Navigation pour son Mouvement** (MDG 65 l.25), la Distance se recalcule, et
si les navires sont à portée ils **interagissent** (tir, sorts). **Un même Round, un navire se déplace ET peut
tirer** (MDG 65 l.66 : « La caraque peut à présent tirer avec son canon » pendant la poursuite). Ce n'est PAS « 2
actions pour une personne » : ce sont des **équipes différentes en parallèle** (Timonier à la barre PENDANT que
les Artilleurs servent les canons, MDG 60 l.25). **La VRAIE contrainte = l'équipage** : un marin tient **un rôle par
Round** ; cumuler 2 rôles = **+2 crans** (Manque de bras, MDG 61 l.17). Donc **gros équipage → manœuvre ET bordée
simultanées (gens différents)** ; **petit équipage (4 PJ) → on répartit (et on subit le Manque de bras) ou on
choisit**.

> Le RAW NE définit PAS de « N actions par navire par Round » (combat abstrait). Notre adaptation tactique (navire
> = acteur sur la grille) doit donc faire de **l'équipage la ressource** : qui est assigné à un rôle ce Round n'est
> pas disponible pour un autre. C'est CE modèle qui rend l'assignation d'équipage signifiante.

**Sources RAW.** `MDG 65 l.3-68` (course-poursuite, Test de Navigation par Initiative + tir) · `MDG 72 l.32`
(rôles parallèles) · `MDG 72 l.48` (cumul = +2 crans).

**Implémente :** [État calculé](../implemente.generated.md#4ecombat-navall-equipage-comme-ressource-le-round-naval)

**État du code.** ✅ (R3) `battle.crewActed` (par navire, reset au round-start `enterRoundStartPause`) recense les
marins ayant contribué à un Test ce Round. Les rôles Capitaine/Chansonnier/Mousse/Timonier étant dans `manoeuvre`
ET `batterie`, un marin qui contribue aux DEUX le même Round le fait en **cumul à +2 crans** (`difficulteDuRole(cumul)`
→ `easeDifficulty(-2)`) — décision GM : cumul AUTORISÉ (MDG 72 l.48), pas d'exclusion. La bordée est en plus bornée par la
**Recharge** (topic suivant). ✅ Manque de bras GLOBAL (−2 DR + plafond Succès Minime sous le (É) du jour, par
tranche de 10 % pour un grand navire) : `shipUndercrew` → `rangeesDEquipage`. ✅ **Tâches d'équipage PARALLÈLES le même Round** :
manœuvre + bordée(s) + **recharge** coexistent (la bordée/recharge ne consomment PAS `acted`, seule la manœuvre =
1 déplacement/Round), bornées par l'occupation `crewActed` (MDG 72 l.32). La recharge coûte l'Action de son chef de pièce,
comme celle d'une arme portée (`LDB 13 l.106`, arbitrage utilisateur #3595 du 2026-11-07) : sans Tour propre, son
engagement du Round (`rechargeDuTour`).

---

## Manœuvre / Navigation du navire

**Synthèse.** Le « Personnage à la barre » (ou le Test d'équipage *Timonier* ★) fait un **Test de Navigation** —
**Voile** si le navire avance à la voile, **Ramer** aux avirons. Le **Man** (Manœuvrabilité) du navire **modifie
le DR** du Test (ce n'est pas une difficulté : un stat-bloc « −1 DR »). Le virage suit l'issue du Test qui le
porte : Test **individuel** du barreur, le d100 décide (d100 ≤ cible, LDB 12 l.11), le Man ne déplace que le DR ;
Test **d'équipage**, le total des DR, Man compris, doit atteindre **1 DR** (MDG 72 l.9, MDG 73 l.21). Raté, le navire
avance quand même (le virage seul échoue). Le déplacement suit la **Progression** (course-poursuite, tableau DR `MDG 65 l.27-48`). Un navire à
M ≤ 3 subit des pénalités de Poursuite (M3 = −1 DR, M2 = −2, M1 = −3, `MDG 65 l.48`).

**Sources RAW.** `MDG 62 l.9` (Test de Manœuvre = Navigation + Man) · `LDB 12 l.11` (Test individuel : le d100
décide) · `MDG 72 l.9`, `MDG 73 l.21` (Test d'équipage : total ≥ 1 DR, Man compris) · `MDG 65 l.25` (Test de Navigation pour le Mouvement) ·
`MDG 65 l.27-48` (Progression) · `MDG 54 l.93/95` (stat-bloc Man −1 DR) · `MDG 63 l.14` (« Peu maniable »).

**Implémente :** [État calculé](../implemente.generated.md#4ecombat-navalman-uvre-navigation-du-navire)

**État du code.** ✅ Test d'équipage (Timonier ★, total ≥ 1 DR Man compris), barreur seul (réussite du d100), Man en ±DR, Progression,
placement des pièces (Contenance), « Peu maniable »/« Lissage ». ⬜ Vent (direction/force → M), affaler les voiles.

---

## Stats de coque (E, B, Contenance, Man)

**Synthèse.** Profil de navire (`MDG 54 l.86`) : **Voiles M(É)**, **Avirons M(É)**, **Man**, **Taille**, **E**,
**B**, **Contenance**, Traits/Améliorations.
- **Endurance (E)** : le **premier chiffre = BE**, **déduit de TOUS les Dégâts** avant de les appliquer aux Blessures.
- **Blessures (B)** : combien de Dégâts la coque encaisse. Le **chiffre des dizaines des Blessures COURANTES = BB**
  (Bonus de Blessures) → **change au cours de la rencontre** (utilisé pour résister aux collisions).
- **Contenance** : capacité de cargaison/équipage ; au-delà → **−M, −1 DR Manœuvre** (et pire à +20/+40/+50 %).
- **Man** : modificateur de DR des manœuvres.

Profil de départ de chaque Taille de navire, sa longueur en mètres comprise (`MDG 55 l.15-24`) :

| Taille du navire | Coût | Équipage | Voiles M (É) | Avirons M (É) | Longueur | E | B | Contenance |
|---|---|---|---|---|---|---|---|---|
| Minuscule | 10 CO | 1 | 3 (1) | 3 (1) | 1-10 | 35 | 10 | 50 |
| Très Petite | 50 CO | 2 | 4 (2) | 4 (2) | 11-15 | 40 | 20 | 100 |
| Petite | 200 CO | 5 | 5 (4) | 5 (12) | 16-20 | 40 | 60 | 200 |
| Moyenne | 500 CO | 20 | 6 (8) | 5 (20) | 21-35 | 40 | 90 | 400 |
| Grande | 1 000 CO | 30 | 7 (15) | 4 (30) | 36-50 | 50 | 150 | 1 000 |
| Énorme | 2 500 CO | 50 | 8 (30) | – | 51-80 | 50 | 250 | 2 000 |
| Monstrueuse | 5 000 CO | 100 | 9 (80) | – | 81+ | 50 | 400 | 4 000 |

***Le Carroburg*** — bateau de patrouille rapide de la Marine impériale, profil à l'échelle fluviale (`EER 066 l.87-89`) :

| Encombrement du véhicule | Contenance | Force motrice | Mouvement | Endurance | Blessures | Longueur |
|---|---|---|---|---|---|---|
| 180 | 120 | Avirons/Voiles | 10 | 60 | 140 | 35 m |

- **Avirons** : deux rangées de sept de chaque côté (`EER 066 l.81`, `l.91`), jusqu'à 28 rameurs (`EER 066 l.5`).
- **Règles de bateau** : celles de MSRC (`EER 066 l.7`). Les règles simplifiées de `EER 066 l.7-15`, tirées des dirigeables, ne
  servent qu'à qui ne possède pas ce livre.
- **Code** : `le-carroburg` (`src/data/vehicles.json`). Son profil maritime, que le livre n'imprime pas, est une valeur maison
  écrite à l'entrée.

**Sources RAW.** `MDG 54 l.55-78` · `l.86` (table de profil) · `MDG 55 l.15-24` · `EER 066 l.5-15`, `l.81-91` (*Le Carroburg*). **Données.**
`src/data/vehicles.json` (facette `ship`, `hull.rig`, E/B/Man/Contenance par navire), `src/data/ship-construction.json` (`standard`).

**État du code.** ✅ BE déduit (`resolveVolley`/collision), Contenance (`placementPenalty`). ⚠️ **BB dynamique
(dizaines des Blessures courantes)** : vérifier qu'il est relu à l'usage et pas figé. ⬜ Taille du navire dans le
tableau Taille-vs-corps-à-corps (`MDG 68 l.51-72`).

---

## Artillerie : pièces et munitions

**Synthèse.** Pièces d'artillerie (`MDG 57 l.37-43`). Le `+N` des Dégâts = **N + SL** (notation des armes à
distance ; le SL/DR du jet de touche s'ajoute).

| Pièce | Portée | Dégâts | Atouts / Défauts |
|---|---|---|---|
| Baliste | 100 | **+12** | Arme d'équipe 2, Pointue, **Recharge 3** |
| Canon (petit) | 50 | **+10** | Arme d'équipe 2, Dangereuse, **Recharge 4** |
| Canon (moyen) | 75 | **+14** | Arme d'équipe 3, Dangereuse, **Recharge 6** |
| Canon (grand) | 150 | **+16** | Arme d'équipe 4, Dangereuse, **Recharge 8** |
| Mortier | 100 | – | Arme d'équipe 3, **Recharge 4** |
| **Pierrier** | 30 | **+14** | Dangereuse, **Recharge 4** (— **pas Arme d'équipe : solo**) |

**Munitions** (`MDG 57 l.45-59`) — façonnent Dégâts + Atouts : Canon **boulet** (Explosion 2, Percutante),
**mitraille** (−5 Dégâts, Tir de zone 5) ; Pierrier **balles** (+1, Empaleuse, Perforante, Tir de zone 3). **Tir
de zone (Indice)** (`MDG 58 l.29-35`) : Bout portant → +Indice aux Dégâts ; Courte-Longue → touche +Indice cibles
proches ; Extrême → −Indice Dégâts.

**Pièces du *Carroburg*** (`EER 066 l.95-98`), au profil propre, sans *Arme d'équipe* imprimée :

| Pièce | Portée | Dégâts | Atouts / Défauts |
|---|---|---|---|
| Canon (petit) | 100 | **+10** | Dangereuse, Dévastatrice, Explosion 2, **Recharge 4** |
| Pierrier | 30 | **+14** | Dangereuse, Explosion 2, **Recharge 4** |

- **Disposition** (`EER 066 l.91`) : deux canons et huit pierriers ; quatre pierriers portent vers l'avant, quatre pierriers et un
  canon vers chaque flanc.
- **Servants** (`EER 066 l.100`) : groupe d'armes Ingénierie, **Projectiles (Ingénierie) de 55**.
- **Code** : `canon-petit-eer` et `pierrier-eer` (`src/data/siege-engines.json`). Prix, Disponibilité et munitions, que le livre
  n'imprime pas, sont ceux des pièces d'*Aux Armes* (`AA 78 l.55`, `l.59`), valeur maison. L'armement de bord se pose en scène.

**Sources RAW.** `MDG 57 l.37-43` (pièces) · `l.45-59` (munitions) · `MDG 58 l.31-37` (Tir de zone) · `EER 066 l.91-100`
(pièces du *Carroburg*).

**Implémente :** [État calculé](../implemente.generated.md#4ecombat-navalartillerie-pieces-et-munitions)

**État du code.** ✅ (R1) `resolveVolley` prépare l'arme de chaque pièce comme le tir individuel : `weaponWithAmmo`
(munition du chef → Dégâts + **Perforante**/bypass via `woundsFromHit`) puis `crewedFireWeapon` (sous-effectif).
✅ **Explosion / Tir de zone** (multi-cibles, cf. [Munitions à aire](#munitions-à-aire-explosion--tir-de-zone--multi-cibles)).
⬜ RESTE : qualités à chiffre des unités (Percutante/Dévastatrice/Empaleuse) en bordée ; **Dangereuse → Incident** ;
picker de munition par poste + approvisionnement des navires.

---

## Artillerie : Arme d'équipe et sous-effectif

**Synthèse.** Une **Arme d'équipe (N)** ne fonctionne qu'avec **N servants** (tous doivent avoir **Projectiles**
adapté) ; ils en **nomment un** pour faire le jet. Des servants en plus n'aident pas au tir (mais déplacent/
compensent les pertes). **Sous-effectif** (`MDG 58 l.13-23`), pénalités **cumulatives** :

| Servants présents | Arme d'équipe 2 | Arme d'équipe 3 | Arme d'équipe 4 |
|---|---|---|---|
| 3 | — | — | **Recharge doublée** |
| 2 | — | **Recharge doublée** | + **Imprécise** |
| 1 | **Recharge doublée** | + **Imprécise** | + **Dangereuse** |

Si une pièce reçoit un Défaut qu'elle a déjà → **−10 aux Tests de Projectiles** à la place (`MDG 58 l.25`). **Recharger**
une Arme d'équipe : un servant peut apporter son **Soutien** (LDB 12 l.187-198) au Test (`MDG 58 l.27`). **Incident** sur une
Arme d'équipe → **tous les servants** sont touchés (`MDG 58 l.29`).

**Sources RAW.** `MDG 58 l.5-29`. **Citation** `l.23` : « les pénalités… sont **cumulatives**… Arme d'équipe
4 maniée par une seule personne voit son temps de recharge doublé et reçoit *Imprécise* et *Dangereuse*. »

**Voir aussi.** [Tir de batterie](#tir-de-batterie-la-bordée) · [`combat.md`](combat.md) (Imprécise = −1 DR ;
Dangereuse = Incident).

**Implémente :** [État calculé](../implemente.generated.md#4ecombat-navalartillerie-arme-d-equipe-et-sous-effectif)

**État du code.** ✅ (R1) `resolveVolley` dérive l'arme effective de chaque pièce via `crewedFireWeapon(item,
servantsPrésents)` (exposés non-incapacités) AVANT le calcul de Dégâts → un Canon moyen (Arme d'équipe 3) à 1 servant
tire en Recharge ×2 + Imprécise (−1 DR via `attackDRAdjust`). ✅ **Recharge = Test étendu de Projectiles + Soutien**
(LDB 62 l.331 / MDG 58 l.27) : `progresDeRecharge` (cumul de DR vers la Recharge N bakée au pending, ×2 en sous-effectif) + `soutienDetail` GÉNÉRIQUE (un servant
prête +10) → action « Recharger la pièce » du navire (`rechargerLArme`, le verbe de l'arme portée), état `loaded`/`reloadProgress` sur le POSTE, reset
si interrompu. ⬜ Incident de tir (Dangereuse) noté hors périmètre.

---

## Tir de batterie (la bordée)

### Règle

#### Tirer › Lâcher une bordée

**Un seul Test d'équipage de Tir de batterie.** Son total de DR vaut pour toutes les pièces tournées vers l'ennemi, bon ou mauvais. (MDG 73 l.73)

**Les rôles.** Artilleur, qui compte double, et Capitaine, Chansonnier, Mousse, Timonier. (MDG 72 l.15, MDG 73 l.75)

### Preuves

**Synthèse.** **Procédure complète.** **(1) Prérequis** : un ennemi à portée, dans un **arc** où le navire a des
pièces tournées vers lui ; chaque pièce est **servie** (Arme d'équipe N) et **chargée** (pas en cours de Recharge).
**(2)** Le Capitaine décide de lâcher une bordée — **l'alternative** au tir canon-par-canon (chaque pièce ferait
sinon son propre Test de Projectiles). **(3)** UN **Test d'équipage** : *Artilleur* ★ (DR ×2) + Capitaine /
Chansonnier / Mousse / Timonier ; plusieurs PJ Artilleurs lancent (un par équipe de pièce), DR **cumulés** + Moral.
**(4) Succès d'abord** — le Test d'équipage TIENT LIEU du jet de touche de toutes les pièces, son **seuil de succès**
est celui de tout Test d'équipage : **total ≥ 1 DR** (`MDG 72 l.9`, le MJ pouvant accepter 0 — voir
[Tests d'équipage : mécanisme général](#tests-déquipage--mécanisme-général)). Test **raté** → la bordée MANQUE : ni
Dégâts ni Critique (`MDG 70 l.5` ne connaît le Critique que sur un **jet d'attaque réussi**). **(5) Application sur
un Test RÉUSSI** : « le total de DR s'applique à **toutes les armes à feu tournées vers l'ennemi, pour le
meilleur et pour le pire** » → le DR partagé **remplace le jet de touche de chaque pièce** ; par pièce :
**Dégâts = arme (+N = N + DR) + munition − BE − blindage** (plancher 0). Localisation 1d100 (voir topic suivant).
**(6) Après** (réussie ou manquée) : chaque pièce qui a fait feu passe en **Recharge N Rounds** (doublée si
sous-effectif ; Soutien possible) ; Dangereuse → Incident (tous les servants).

**Sources RAW.** `MDG 73 l.71-75` · seuil de succès `MDG 72 l.9` · Critique `MDG 70 l.5`. **Citation** `MDG 62 l.19` :
« **Plutôt que de lancer les dés pour toucher pour chaque canon**, le Test d'équipage de Tir de batterie peut être
effectué et **le total de DR s'applique à toutes les armes à feu tournées vers l'ennemi, pour le meilleur et pour le
pire.** » **Citation** `MDG 72 l.9` : « **Si le total est de 1 DR ou plus, le résultat global est un succès.** Le MJ
peut aussi considérer un résultat de 0 comme un succès en fonction des circonstances. » **Citation** `MDG 70 l.5` :
« Quand **un jet d'attaque réussi** contre un bateau donne un double, il subit un Critique. »

**Voir aussi.** [Arme d'équipe](#artillerie--arme-déquipe-et-sous-effectif) · [Pièces et munitions](#artillerie--pièces-et-munitions)
· [Dégâts aux navires](#infliger-des-dégâts-aux-navires) · [L'équipage comme ressource](#léquipage-comme-ressource--le-round-naval).

**Implémente :** [État calculé](../implemente.generated.md#4ecombat-navaltir-de-batterie-la-bordee)

**État du code.** ✅ **(1)(2)(3)(4-Dégâts)(5)** après refonte : Test d'équipage multi (Artilleur ★) → DR partagé →
chaque pièce préparée comme le tir individuel (effectif via `crewedFireWeapon`, munition via `weaponWithAmmo`) → Dégâts
(`woundsFromHit` plancher 0) + localisation 1d100 + Critique (double OU B=0), le tout **gaté par le succès** du Test
d'équipage (`crewTestSuccess`, MDG 60 l.3 — raté : la bordée manque) ; après tir la pièce est **DÉCHARGÉE**
(`loaded=false`), rechargée par le **Test étendu** `rechargerLArme` (≠ auto-rechargement) + équipage-ressource
(`crewActed`, cumul +2 crans, tâches PARALLÈLES). ✅ **Explosion / Tir de zone** (cf. topic suivant) ; ⬜ RESTE : Dangereuse/Incident.

---

## Munitions à AIRE (Explosion / Tir de zone) — multi-cibles

**Synthèse.** Deux Atouts d'arme/munition à effet de zone, pilotés par la DONNÉE (`qualities.json`, lus par
`resolveQualities`/`caps`) — **aucun id d'arme en dur**, un SEUL résolveur (`resolveWeaponArea`) partagé par le tir
individuel ET la bordée :

- **Explosion (Indice)** (`LDB 62 p.298`) : « **Tous les Personnages situés à *Indice* mètres du point cible frappé
  subissent DR + Dégâts d'arme et gagnent tous les États infligés par l'arme.** » → DR+Dégâts (déjà calculés) +
  propagation des États par le chemin GÉNÉRIQUE `onHit` (`fireTriggers`).
- **Tir de zone (Indice)** (`MDG 58 l.31-37`) : **Bout portant** → 1 cible, **+Indice aux Dégâts** ; **Courte à
  Longue** → la cible + les **Indice cibles visibles les plus proches** ; **Extrême** → idem mais **−Indice aux
  Dégâts**. La bande dérive de la portée (`rangeBandName`), le rayon des mètres→cases via `echelleDe`.
  « Visibles » = Ligne de Vue dégagée depuis le TIREUR (`cibleDegagee`, fumée comprise). Le rayon se mesure depuis
  la cible : la définition d'AA (`AA 49 l.17` : « si elles ne se trouvent pas à plus de (Indice) mètres de
  distance ») prime sur la reprise de MDG (`MDG 58 l.36` : « Deux cibles ne peuvent pas se trouver à plus de
  (Indice) mètres de distance l'une de l'autre »).

**Cibles secondaires EN MER — composition LITTÉRALE de deux règles RAW (INTERPRÉTATION, choix conservateur).** À
l'échelle Mer (`metresPerTile = 10`), un rayon de quelques mètres fait < 1 case : un rayon métrique strict
n'attraperait personne (dégénéré). On compose donc, sans inventer de règle :

- `MDG 68` (Dégâts aux navires) : un coup à la Localisation « **Équipage** » touche un **marin EXPOSÉ** « comme un
  combat normal » (précédent des **Éclats** : Indice marins encaissent un coup, `exposedCrew`) ;
- `MDG 58 l.31-37` / `LDB 62 p.298` : Tir de zone ajoute les *Indice* plus proches ; Explosion touche tous dans le rayon.

→ Quand la cible primaire d'une munition à aire est un **NAVIRE** (`bodyShape:'vehicule'`), les cibles secondaires
sont l'**ÉQUIPAGE EXPOSÉ de ce navire** (`exposedCrew(crewIds)`) — **jusqu'à Indice** marins pour Tir de zone, **tous**
pour Explosion. PAS de cas spécial « navires au contact » : un autre navire n'est touché QUE si la règle métrique
générique (cible = personnage, distance via `echelleDe`) l'attrape. Les Dégâts (+Indice/−Indice par bande),
`woundsFromHit` et la propagation des États (`onHit`) sont COMMUNS aux deux branches.

**Voir aussi.** [Critiques de navire (Éclats)](#critiques-de-navire-éclats-voie-deau-en-flammes) ·
[Tir de batterie](#tir-de-batterie-la-bordée) · [Pièces et munitions](#artillerie--pièces-et-munitions).

**Implémente :** [État calculé](../implemente.generated.md#4ecombat-navalmunitions-a-aire-explosion-tir-de-zone-multi-cibles)

**État du code.** ✅ Tir de zone (3 bandes RAW, corrige l'ancien +Indice Blessures brut → +Indice Dégâts ; ajoute la
bande Extrême) ; ✅ Explosion (rayon Indice + États propagés) ; ✅ branche navale (un membre d'équipage exposé par point d'Indice, comme les Éclats) ; ✅ extensibilité
bordée (onHit générique). ⬜ RESTE : l'AoE « point cible » libre (on vise la cible, pas une case arbitraire) — RAW vise
le « point cible frappé », ce qui coïncide avec la cible de la touche ; suffisant pour les munitions navales.

---

## Infliger des Dégâts aux navires

### Règle

#### Toucher un navire › Où le coup porte

**Inverse le jet d'attaque, ou lance 1d100.** Le Bonus d'Endurance du navire réduit les Dégâts. (MDG 68 l.5, MDG 68 l.7)

| 1d100 | À avirons | À voile | Les deux |
|---|---|---|---|
| 01–09 | Équipage | Équipage | Équipage |
| 10–20 | Avirons | Gréement | Gréement |
| 21–40 | Coque | Coque | Avirons |
| 41–65 | Coque | Coque | Coque |
| 66–84 | Équipements | Équipements | Équipements |
| 85–00 | Cargaison | Cargaison | Cargaison |

(MDG 68 l.9-18)

**Équipage.** Un marin exposé est touché, comme dans un combat normal. S'il n'y en a pas, c'est la coque. Sur un bateau sans pont, ce peut être la cargaison. (MDG 68 l.20)

#### Toucher un navire › Arcs, fusils et épées

**Un tir d'arme légère** ne fait rien au navire. Il peut toucher un marin exposé. (MDG 68 l.41)

**Au corps à corps.** Tu touches toujours, à l'endroit de ton choix si tu peux l'atteindre. Le Bonus d'Endurance du navire se multiplie selon les Tailles, celle de l'attaquant en haut, et remplace les autres effets de Taille : (MDG 68 l.47, MDG 68 l.49, MDG 68 l.51)

| Navire | Petit | Moyen | Grand | Énorme | Mons. |
|---|---|---|---|---|---|
| Minuscule | ×3 | ×2 | ×1 | −1 | −2 |
| Très Petit | ×4 | ×3 | ×2 | ×1 | −1 |
| Petit | – | ×4 | ×3 | ×2 | ×1 |
| Moyen | – | – | ×4 | ×3 | ×2 |
| Grand | – | – | – | ×4 | ×3 |
| Énorme | – | – | – | – | ×4 |

(MDG 68 l.55-72)

**Un tiret** : aucun Dégât. Un attaquant Très Petit a × 4 contre un navire Minuscule, et rien contre les autres. (MDG 68 l.49, MDG 68 l.58-64)

#### Toucher un navire › Navire en feu

**Chaque État En flammes** coûte 1 Blessure par Tour au navire. Il brûle une seule localisation. (MDG 68 l.24)

**À la fin de chaque Tour**, lance 1d10 : (MDG 68 l.26)

| 1d10 | Le feu |
|---|---|
| 1 | retire 1d10 États En flammes |
| 2–4 | ne change pas |
| 5–8 | ajoute 1d10 États En flammes |
| 9–10 | gagne une autre localisation, avec 1d10 États. Si elle brûle déjà, ou si c'est l'équipage, ajoute 1d10 États ici. |

(MDG 68 l.30-37)

**Dans la cale.** Chaque État gâte 1d10 Enc de cargaison par Tour. (MDG 68 l.28)

### Preuves

**Synthèse.** Un navire a **E** (modère les Dégâts via BE) et **B** (encaisse). **Localisation** : **inversez le
jet d'attaque OU lancez 1d100**, puis table par **gréement** (avirons / voile / mixte). Un coup à l'**Équipage**
touche un marin EXPOSÉ (Critique de personnage normal) ; aucun marin exposé → touche la **Coque**. Les **petites
armes** (non-artillerie) n'infligent normalement pas assez pour endommager la coque, mais peuvent toucher un marin
exposé. Le **corps-à-corps** contre la coque touche auto (Localisation au choix) mais dégrade très lentement
(tableau Taille `MDG 68 l.51-72`).

**Table de Localisation** (`MDG 68 l.9-18`, par d100) :

| d100 | Avirons | Voile | Mixte |
|---|---|---|---|
| 01-09 | Équipage | Équipage | Équipage |
| 10-20 | Avirons | Gréement | Gréement |
| 21-40 | Coque | Coque | Avirons |
| 41-65 | Coque | Coque | Coque |
| 66-84 | Équipements | Équipements | Équipements |
| 85-00 | Cargaison | Cargaison | Cargaison |

**Sources RAW.** `MDG 68 l.3-20` (Dégâts/localisation) · `l.41` (petites armes) · `l.45-72` (corps-à-corps).
**Citation** `MDG 68 l.7` : « inversez le résultat obtenu sur le jet d'attaque… **ou lancez 1d100.** »

**Implémente :** [État calculé](../implemente.generated.md#4ecombat-navalinfliger-des-degats-aux-navires)

**État du code.** ✅ localisation 1d100 par gréement (bordée), BE déduit, plancher 0 (vs plancher 1 perso).
⬜ petites armes vs artillerie (seuil de Dégâts), corps-à-corps contre coque, table Taille.

---

## Critiques de navire (Éclats, Voie d'eau, En flammes)

### Règle

#### Blessures Critiques › Quand

**Un double sur une attaque réussie**, ou n'importe quel coup quand le navire est à 0 Blessure. Lance 1d10 sur la table de l'endroit touché. (MDG 70 l.5, MDG 70 l.13)

**L'équipage** suit les règles des personnages. (MDG 70 l.9)

**Éclats.** Autant de marins que l'Indice subissent 9 Dégâts. (MDG 70 l.17)

**Un effet qui ne va pas à ce navire.** Prends le plus proche en gravité. (MDG 70 l.5)

#### Blessures Critiques › Voie d'eau

1. **À chaque Round**, ajoute l'Indice à un total. (MDG 70 l.21)
2. **À la moitié de l'Endurance du navire** : −1 de Mouvement et −1 DR en Navigation. La cargaison perd 1d10 % de sa valeur par Tour, et chaque sabord ouvert compte : ferme-les, ou l'Indice monte de 1. (MDG 70 l.21)
3. **À toute son Endurance** : il coule. (MDG 70 l.23)

**Écoper.** Tous les dix Rounds, Test de Force (+0) par marin : chaque DR retire 1 au total. (MDG 70 l.25)

#### Blessures Critiques › Tomber du gréement

| Navire | Du gréement | Du nid-de-pie |
|---|---|---|
| Minuscule à Petit | 1d10 m | 12 m |
| Moyen à Grand | 2d10 m | 25 m |
| Énorme à Monstrueux | 3d10 m | 40 m |

(MDG 70 l.29, MDG 70 l.31-37)

#### Blessures Critiques › À la coque

Table : critiquesDeCoque/navire-coque

#### Blessures Critiques › Au gréement

Table : critiquesDeCoque/navire-greement

#### Blessures Critiques › Aux avirons

Table : critiquesDeCoque/navire-avirons

#### Blessures Critiques › Aux équipements

Table : critiquesDeCoque/navire-equipements

#### Blessures Critiques › À la cargaison

Table : critiquesDeCoque/navire-cargaison

### Preuves

**Synthèse.** **Un jet d'attaque réussi contre un navire qui donne un DOUBLE → Critique** ; de plus **tout coup
quand B est tombé à 0 = Critique**. On détermine la Localisation, on tire sur la table de Critiques de cette
Localisation. Effets spéciaux : **Éclats (Indice)** → un nombre de marins = Indice subissent **9 Dégâts** ; **Voie
d'eau (Indice)** → total cumulé +Indice/Round ; à E/2 → −1 M et −1 DR Navigation ; à = E → **coule** ; **En flammes
(Indice)** → 1 Blessure/Round/État, propagation via le tableau **Intensité du feu** (d10).

**Sources RAW.** `MDG 70 l.3-23` (Critiques, Éclats, Voie d'eau) · `MDG 68 l.22-37` (En flammes + Intensité du feu).
**Citation** `MDG 70 l.7` : « Quand un jet d'attaque réussi contre un bateau **donne un double, il subit un Critique.
De plus, tous les coups qui touchent une fois que le score de Blessures… est tombé à 0 sont des Critiques.** »

> Éclairage VO : Sea of Claws 22 l.484 — la VF dit « le Critique le plus proche en termes de gravité », la VO « the next most serious Critical Hit » ; la valeur reste celle de la VF

**Renvoi d'AA vers le MSRC.** `AA 76 l.7` : « mieux vaut utiliser les règles de **L'Ennemi dans l'Ombre -
Compagnon** (pour les Dégâts infligés aux véhicules) et de **Mort sur le Reik - Compagnon** (pour les Dégâts infligés
aux navires) ». Bateau fluvial : `MSRC 29 l.31` (« Une fois le bateau réduit à zéro Point de Blessure, chaque nouveau
coup reçu est considéré comme Critique ») ; `MSRC 29 l.47` (« Il coule en un nombre de minutes égal à son Endurance »).
Un navire n'a pas d'Effondrement (`AA 77 l.35` vise la Structure) : il coule, `MDG 70 l.23` (« Quand l'Indice devient
égal au score d'Endurance du navire, il coule. »).

> **Bordée.** Le Test d'équipage de Tir de batterie EST le jet d'attaque de toutes les pièces (`MDG 73 l.73` :
> « plutôt que de lancer les dés pour toucher pour chaque canon ») ; il est **réussi** à un total ≥ 1 DR
> (`MDG 72 l.9`). Sur un Test **réussi**, le 1d100 de localisation (`MDG 68 l.9` « ou lancez 1d100 ») **substitue** le
> jet de touche → un **double sur ce 1d100 = Critique** (un double au jet d'attaque reste un double une fois
> inversé). Sur un Test **raté**, il n'y a ni coup porté ni Critique — `MDG 70 l.7` gate les DEUX cas (« jet d'attaque
> **réussi** », « tous les coups qui **touchent** ») sur une touche.

**Table au d10, et Critique obtenu.** Les tables de Critiques de navire se lancent au **d10**, pas au d100 des
personnages : colonne *Résultat du d10* des tables (`MDG 70 l.45`) ; « la colonne Résultat du d10 du tableau des Blessures
Critiques » (`MDG 70 l.41`). Le double d'un jet d'attaque réussi fait obtenir le Critique à l'attaquant
(`MDG 70 l.5`) ; sur un bateau fluvial, « Quand un double est obtenu au jet de dés, le bateau subit un Coup Critique
là où il a été touché. » (`MSRC 29 l.31`), sans table à lancer. **Silence du texte** : la seconde frappe du talent
*Maniement de deux armes* prend « le lancer du tableau des Critiques » (`LDB 10 l.769`), le second d100 du Coup Critique
d'un personnage (`LDB 18 l.53`) ; ni MDG ni MSRC ne disent quel lancer elle prend contre un navire (voir
[combat.md, Talent *Maniement de deux armes*](combat.md#talent-maniement-de-deux-armes--ldb-10-l769)).

**Implémente :** [État calculé](../implemente.generated.md#4ecombat-navalcritiques-de-navire-eclats-voie-d-eau-en-flammes)

**État du code.** `ouvrirLesCritiques` (`src/noyau/critiqueDeNavire.ts`) résout la localisation, la rangée et ses effets,
en bataille, en route et à quai : les États de coque, les Éclats et les coups à l’équipage. Les Éclats touchent tout le bord, héros,
inscrits et troupe, par un dé ; un inscrit blessé garde ses Blessures au registre (`CrewHire.blessures`). Une rangée ou une
localisation que le navire n’a pas de quoi subir cède sa place (`rangeeQuiJoue`, `localisationApplicable`, valeur maison de
`tables-de-coque.json`). Hors combat, l’équipage se bat contre l’eau aux Rounds mêmes où elle monte : un marin rebouche le Critique,
les autres écopent (`secoursDuRound`, `src/noyau/reparationEnRoute.ts`), les inscrits et la troupe par un Test pour tous (maison).
✅ **Réparations.** La ligne « Réparation » de chaque rangée est en donnée (`critiques-de-coque.json › reparation`) : le chiffre de la
rangée en heures à qui sait le Métier, ses outils sur lui, ou à l’équipage d’un grand navire (`MDG 70 l.41`), son Test étendu quand
le temps presse, en bataille ou contre l’eau, à −2 DR quand l’Entretien remplace un Métier (`MDG 73 l.65`).
✅ **Intensité du feu.** À chaque fin de Round, un d10 par Localisation en feu (`MDG 68 l.30-37`, `src/noyau/incendieDeCoque.ts`),
et 1d10 Enc de cargaison perdus par État de la Cargaison (`MDG 68 l.28`), sauf ce qui résiste au feu : le métal et le sel (maison).
Un coup qui pose *En flammes* sur la coque allume un foyer à l'emplacement touché, des États que pose l'arme ; un marin l'éteint comme
son propre feu, par un Test d'**Athlétisme Intermédiaire (+0)** : un État, et un de plus par DR (`LDB 16 l.84`) (maison, #7421).
✅ (R1) **« tout coup à B=0 = Critique »**. `resolveVolley` critique sur `wounds.current ≤ 0`.
✅ bordée : Critique (double 1d100 OU B=0) **gaté par le succès** du Test d'équipage (`crewTestSuccess`).

---

## Critiques de gréement et propulsion

**Sources RAW.** `MDG 70 l.58-66` · `l.13-41` · `MDG 72 l.5-15`, `MDG 73 l.61-69` · `MDG 78 l.56-77`, `MDG 79 l.63`, `MDG 80 l.41-43` · `LDB 12 l.170-176`.

| d10 | Critique | Mouvement à la voile | Tests de Voile |
|---|---|---|---|
| 2 | Voiles trouées | −1 M | −1 DR |
| 3 | Vergue détachée | M divisé par deux | −1 DR |
| 4 | Voiles déchirées | −2 M | −1 DR |
| 7 | Voiles détruites | Aucune propulsion à la voile | |
| 9 | Vergue brisée | Aucune propulsion à la voile | |
| 10 | Mât brisé | Aucune propulsion à la voile. Une voile improvisée rétablit 25 % de la vitesse normale. | |

Les conséquences immédiates et les réparations figurent dans les [tables de Critiques par Localisation](combat.md#tables-de-critiques-par-localisation-d10). Pour installer la voile improvisée, le Mât brisé demande un Test d’équipage étendu d’Entretien Difficile (−20) à 80 DR. Sa réparation totale se fait à terre (`MDG 70 l.66`). Les rôles de l’Entretien sont Capitaine, Chansonnier, Mousse (essentiel), Timonier et Navigateur (`MDG 73 l.61-69`). Le −2 DR pour une substitution de Métier vise les tests qui remplacent effectivement un Métier. En temps limité, l’Entretien étendu cumule les DR par Round (`MDG 70 l.41`, `LDB 12 l.174`).

Le Test est commun à tous les mâts brisés du navire. Une seule voile improvisée rétablit le quart
de sa vitesse normale. Les autres avaries bloquantes continuent de s’appliquer et les mâts se
réparent complètement à terre. [Arbitrage utilisateur du 28 novembre 2026](https://github.com/MyEdO/game/issues/4111#issuecomment-7244859573)

Pendant « Bateau endommagé », le navire subit un Coup Critique de localisation aléatoire (`MDG 79 l.63`). Appliquer les effets de la rangée (`MDG 70 l.13`). La procédure de voyage rapide dispense des dégâts d’Éclats et des coups à l’Équipage parce que les pertes de son tableau les couvrent déjà (`MDG 78 l.48-50`).

**État du code.** Les rangées portent les effets de Mouvement et de DR. Le navire garde la clé de
la rangée jusqu’à sa réparation. Une rangée réparée de fortune y reste, sous l’effet de sa réparation (`reparation.fortune`). Les anciennes notes de sauvegarde restent affichées et réparables.
En voyage comme en combat, le M et le DR de Voile se lisent sur les critiques actifs. Ce que `MDG 70 l.60-102` juge « à chaque Tour »
(mât fissuré, ancre à la traîne) se juge une fois par jour de route hors bataille (maison) ; le Test à la montée des cordages
rompus et la rupture de la barre sont ceux de leur rangée (`aLaMontee`, `rupture`).

[Progression d’un navire](deplacement.md#progression-dun-navire-mdg) · [Vitesse des longs voyages](deplacement.md#longs-voyages--résolution-et-vitesse-mdg) · [Entretien du navire](activites.md#entretien-du-navire)

**Implémente :** [État calculé](../implemente.generated.md#4ecombat-navalcritiques-de-greement-et-propulsion)

---

## Collision / éperonnage

**Synthèse.** Quand un navire en percute un autre, **chacun reçoit IC de l'autre + le M du navire qui cause la
collision**. Modificateurs (s'éloigne / milieu de coque ×2 / manœuvre pour limiter ou aggraver via Test de
Manœuvre / frontale = IC adverse + M total des deux). Sauf précision, **les coups de collision touchent la Coque**.

**Sources RAW** : `MDG 66 l.25-43`.

**Implémente :** [État calculé](../implemente.generated.md#4ecombat-navalcollision-eperonnage)

**État du code.** ✅ `resolveCollision` (frontal/milieu/poupe/s'éloigne/manœuvre), localisation Coque.

---

## Moral du navire

**Synthèse.** Le **Moral** d'un navire débute à **75** (nouvel équipage/capitaine). Il pèse en **bande de ±DR** sur
les Tests d'équipage. Inutile à suivre si la majorité de l'équipage est des PJ ou très investie. Les DR négatifs
d'une **Rude épreuve** réduisent le Moral d'autant.

**Sources RAW** : `MDG 73 l.55` (Rude épreuve → Moral) · `MDG 74 l.3-11` (Moral 75).

**Implémente :** [État calculé](../implemente.generated.md#4ecombat-navalmoral-du-navire)

**État du code.** ✅ Moral 75 par défaut, bande de DR au Test d'équipage, pont campagne→combat. ✅ Rude épreuve :
Test d'équipage de voyage (`MDG 78 l.27`), jouée par la traversée rapide (`voyageEnMer/journee.ts`, `startFastVoyage`),
jamais une action de combat ; le Moral qu'elle réduit est celui du voyage. ⬜ mutinerie.

---

## Navires menés par une bête (Temple of Spite)

**Sources RAW :** `TOS 24 l.7` (la bête au combat) · `TOS 24 l.9-11` (Trait *Captive Beast*) · `TOS 24 l.13-23` (les trois navires) · `TOS 24 l.41-47` (profils) · `TOS 15 l.305-424` (leurs bêtes) · `TOS 19 l.34, l.46, l.50` (reaper bolt thrower).

- Une créature marine vivante porte ou tire le navire : ses Tests de Navigation se font à l’**Animal Training** au lieu de Sail ou Row (l.11).
- La créature morte, le navire est **encalminé** (l.11) ; la Death Fortress, elle, **sombre** avec sa bête (l.19).
- Au combat, la créature propulse le navire et **se bat pour son équipage**, réduit (l.7) ; le Doomreaver n’a pas d’arme montée et compte
  sur la férocité de son helldrake contre les navires adverses (l.15).
- Le Mouvement *Swim* porte entre parenthèses l’équipage minimum, comme *Sail* et *Oar* (l.41-47).

| Navire | Équipage | Swim M (min.) | Man | Taille | E | B | Contenance | Traits | Bête |
|---|---|---|---|---|---|---|---|---|---|
| Doomreaver | 10 | 6 (2) | +2 DR | 30 | 60 | 100 | 300 | Captive Beast | helldrake |
| Death Fortress | 20 | 6 (2) | – | 50 | 60 | 200 | 600 | Armoured, Captive Beast | sea dragon |
| Harbinger | 2 | 4 (1) | +2 DR | 15 | 30 | 40 | 80 | Captive Beast | juvenile helldrake |

- La Death Fortress porte trois *reaper bolt throwers*, à bâbord, à tribord et en poupe (l.19).
- *Reaper bolt thrower* : Groupe Crossbow, Portée 120, Dégâts +12, ou +9 en Salve, Accurate, Salvo 6, Crewed 2, Reload 12, 120 CO (`TOS 19 l.46, l.50`).
- Le vent : la colonne des navires « propulsés par d’autres moyens » (`MDG 63 l.110`).

**État du code.** ✅ En bataille, la bête est un combattant : sa place à l’eau devant la proue (`autoFormCrews`), qu’elle reprend quand la
coque bouge, son tour (`isPassengerInBattle`), visée pour elle-même ; ni marin, ni couverte, ni touchée, ni prise, ni noyée avec la coque
(`tireLaCoque`). ✅ Morte, `tenirLesBetesDuNavire` arrête le navire et joue la `perte` de son profil. ✅ La Salve de la faucheuse vient de sa
munition. ✅ La Death Fortress porte ses trois balistes, à bâbord, à tribord et en poupe.

> **Verbatim** (`TOS 24 l.11`) : « Should the creature die, the ship is becalmed. »

**Implémente :** [État calculé](../implemente.generated.md#4ecombat-navalnavires-menes-par-une-bete-temple-of-spite)

**Voir aussi :** [Manœuvre / Navigation du navire](#manœuvre--navigation-du-navire), [Critiques de gréement et propulsion](#critiques-de-gréement-et-propulsion)

---

## Bilan de fidélité — après la REFONTE 2026-06-25 (R1 `3e4d9304` · R2 `09b4b77b` · R3 `84597005`)

L'audit adversarial 2026-06-25 (agent indépendant, code ↔ Source) avait confirmé 5 trous + 1 plomberie morte, **tous
issus d'UN choix structurel** : `resolveVolley` ré-implémentait son propre calcul de Dégâts EN PARALLÈLE du tir
individuel, larguant munitions/sous-effectif/qualités. **Refonte** (plan `velvety-puzzling-kettle`) : la volée orchestre
désormais les MÊMES fonctions AGNOSTIQUES que le tir individuel (`weaponWithAmmo` + `crewedFireWeapon` + `woundsFromHit`
à plancher 0), en gardant la localisation/Critique navire. État après refonte :
1. ✅ **Équipage-ressource** (R3) — `battle.crewActed` recense les marins engagés CE ROUND (reset au round-start) ; un
   marin qui fait manœuvre PUIS bordée le même Round cumule à **+2 crans** (`difficulteDuRole(cumul)` → `easeDifficulty(-2)`).
   Décision GM : cumul AUTORISÉ (l.53), pas d'exclusion.
2. ✅ **Arme d'équipe / sous-effectif** (R1) — `resolveVolley` appelle `crewedFireWeapon(item, servantsPrésents)` par
   pièce → Recharge ×2 / Imprécise / Dangereuse en bordée comme en solo (fin de l'incohérence interne).
3. ✅ **Recharge** (R2) — une pièce tirée est déchargée dans son registre (`ShipPoste.loaded`, `unloadWeapon`) ; sa
   recharge est le Test étendu de la pièce (`rechargement-piece`, `progresDeRecharge`, Indice ×2 si sous-effectif), et
   `bearingPostes` ne garde que les pièces prêtes à faire feu (`postesPretsAFaireFeu`).
4. ⚠️ **Munitions** (R1 partiel) — `weaponWithAmmo` fusionne la munition du chef (Dégâts + **Perforante**/bypass via
   `woundsFromHit`). ✅ **Explosion / Tir de zone** (multi-cibles, `resolveWeaponArea`). ⬜ RESTE : **Dangereuse → Incident**.
5. ✅ **« Tout coup à B=0 = Critique »** (R1, `MDG 70 l.5`) — `resolveVolley` critique sur double OU `wounds.current ≤ 0`,
   **sur un Test d'équipage réussi seulement** (MDG 70 l.7 : « jet d'attaque **réussi** » / « coups qui **touchent** »).
6. ✅ **Manque de bras** (`MDG 72 l.48-50`) — cumul de 2 rôles à +2 crans (`doubleRole`/`easeDifficulty`) ET
   sous-effectif d'ÉQUIPAGE global (distinct du sous-effectif d'une pièce) sous le (É) du jour : −2 DR, par tranche
   de 10 % manquante pour un grand navire, + plafond au Succès Minime (`undercrewPenalty`/`capToSuccesMinime`), en
   combat comme en voyage ; facteur de Moral « L'équipage manque de bras » (`MDG 74 l.30`) au recalcul hebdomadaire.
7. ✅ **BB dynamique** confirmé conforme par l'audit (`collision.ts:15` relit `wounds.current`). ✅ Critique de bordée
   (double sur 1d100, sur un Test d'équipage réussi — `MDG 70 l.5`). ⚠️ Arc 3 octants : le RAW ne donne pas d'angle.

> Cette fiche est le **brouillon de référence** ; à confronter à la Source par une passe de vérification (les n° de
> ligne sont post-Marker, le chapitre est sûr, la ligne approximative).
