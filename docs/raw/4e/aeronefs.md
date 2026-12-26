# Atlas RAW — Aéronefs (L'Empire en Ruine, Dwarf Player's Guide)

> Règles **RAW** du vol, du cœur **4e**, consolidées depuis *L'Empire en Ruine* (EER) et le *Dwarf Player's Guide*
> (DPG), à usage d'agent. Chaque règle cite `LIVRE NN l.X-Y`. Abréviations : [`sources.md`](../sources.md).
> Index : [`00-index.md`](00-index.md).
>
> EER décrit un seul appareil, le *Loup du Ciel*, dirigeable moyen ; DPG donne les profils de tous et renvoie à EER pour
> le détail du vol (DPG 28 l.27). Chaque champ **Implémente** référence le [rapport calculé](../implemente.generated.md)
> (`npm run raw:implemente`).

## Sommaire

- [Profils des aéronefs](#profils-des-aéronefs)
- [Armement d'un aéronef](#armement-dun-aéronef)
- [Piloter un aéronef](#piloter-un-aéronef)
- [Surcharge d'un aéronef](#surcharge-dun-aéronef)
- [Le vent en vol](#le-vent-en-vol)
- [Vent très fort de côté ou de face](#vent-très-fort-de-côté-ou-de-face)
- [Propulsions et charbon](#propulsions-et-charbon)
- [Altitude](#altitude)
- [Localisations d'un dirigeable](#localisations-dun-dirigeable)
- [Critiques d'un dirigeable](#critiques-dun-dirigeable)
- [Incendie à bord d'un dirigeable](#incendie-à-bord-dun-dirigeable)
- [S'écraser](#sécraser)
- [Réparer un aéronef](#réparer-un-aéronef)
- [Gyrocoptères : pointe de vitesse et variantes](#gyrocoptères--pointe-de-vitesse-et-variantes)
- [Bombes aériennes](#bombes-aériennes)

---

## Profils des aéronefs

**Source :** DPG 29 l.29-36 · EER 014 l.33-35

| Appareil | Prix | Équipage | Enc. | Contenance | Disponibilité | Force motrice | M | E | B | Longueur (yards) |
|---|---|---|---|---|---|---|---|---|---|---|
| Gyrocoptère | 250 CO | 1 | 40 | 10 | Exotique | Vapeur | 20 | 40 | 10 | 5 |
| Gyrobombardier | 350 CO | 1 | 60 | 20 | Exotique | Vapeur | 15 | 45 | 10 | 8 |
| Ballon de guerre | 800 CO | 2 | 100 | 60 | Exotique | Vapeur, vent | 4 | 45 | 15 | 15 |
| Dirigeable (petit) | 1000 CO | 2 | 120 | 60 | Exotique | Vapeur, vent | 6 | 35 | 15 | 15 |
| Dirigeable (moyen) | 2000 CO | 3 | 180 | 120 | Exotique | Vapeur, vent | 6 | 40 | 20 | 30 |
| Dirigeable (grand) | 5000 CO | 10 | 250 | 180 | Exotique | Vapeur, vent | 6 | 50 | 30 | 45 |

EER imprime le dirigeable moyen au même profil, avec deux Mouvements, 2 ou 6 (EER 014 l.35). Le Mouvement se lit en
yards par Tour au combat et en miles par heure en voyage (DPG 28 l.19).

**Lecture du jeu** (maison, révisable, #7421). En voyage, le Mouvement se lit en kilomètres par heure, comme pour tout véhicule
(LDB 51 l.193).

**Implémente :** [État calculé](../implemente.generated.md#4eaeronefsprofils-des-aeronefs)

---

## Armement d'un aéronef

**Source :** DPG 27 l.7 · DPG 29 l.40, l.52-58, l.66 · LDB 85 l.439

> « are often surprisingly well-armed for their size, packing a pair of prow-mounted Breaker Cannons » — DPG 29 l.40

> « can transport whole formations of Dwarf warriors, and are equipped with Organ Gun broadsides » — DPG 29 l.40

> « Most are equipped with a Steam Gun, but some variants replace this weapon with a Brimstone Gun, or strip out the weapon entirely » — DPG 29 l.54

> « a lighter Clattergun in place of the Gyrocopter's main weapon » — DPG 29 l.56

Toute pièce d'artillerie naine demande ses servants :

> « For each crew member lacking the appropriate skill, or for every skilled crew member below the required number, the Test is made at a (-10) penalty. » — DPG 27 l.7

Le ballon de guerre se voit mal :

> « painted in neutral colours that blend into the sky, imposing a –20 modifier on enemy Perception Tests to spot them » — DPG 29 l.66

**Lecture du jeu** (maison, révisable, #7421). Un appareil porte ses pièces de série tant que sa scène ne lui en donne pas
d'autres : le petit dirigeable, deux canons Briseurs à dix boulets ; le grand, un canon orgue par bord, dont les tubes tirent
toujours en Salve (DPG 27 l.88) ; le dirigeable moyen et
le ballon de guerre, rien. Seul à bord, le pilote en est le premier servant. Premier servant de plusieurs pièces, il passe de l'une
à l'autre sans Action. L'équipe demandée est l'Indice d'Arme d'équipe de la pièce, un seul servant quand elle n'en a pas ; ce
malus s'ajoute à ceux du Défaut, à terre comme à bord. Tout combattant en altitude tire « en vol », au −20 du Trait Vol
(LDB 85 l.439), que DPG 29 l.58 n'écrit que pour le gyrocoptère. Le −20 du ballon de guerre vaut contre la Perception du Test de
Surprise, pour lui et ceux qu'il porte. Une pièce détruite ou perdue, une munition tirée manquent à la bataille suivante ;
l'avitaillement les revend, la pièce à son bord, coffre vide. La bordée (MDG 14 l.128) porte les mêmes malus en DR : le −20 du
tir en vol retire 2 DR au Test d'équipage, chaque servant manquant 1 DR à sa pièce.

**Implémente :** [État calculé](../implemente.generated.md#4eaeronefsarmement-d-un-aeronef)

---

## Piloter un aéronef

**Source :** EER 014 l.7 · DPG 21 l.27-33 · DPG 28 l.19-21 · DPG 29 l.21, l.52-58

La Compétence est **Voile (Aéronef)** (DPG 21 l.27-33) :

> « you cannot operate a skycraft unless you have Advances in the Sail (Skycraft) Specialisation » — DPG 21 l.33

Elle n'ouvre pas non plus les autres Spécialisations de Voile :

> « if a Character's only Sail Specialisation is in Skycraft, they do not treat other Sail Specialisations as a Basic Skill » — DPG 21 l.33

EER, qui ne connaît pas cette Spécialisation, laisse un marin piloter le ballon et retire **3 DR** à qui n'a pas **Savoir
(Ingénierie)** :

> « Si ce n'est pas le cas, tous les Tests de **Voile** effectués pour contrôler le dirigeable subissent une pénalité de –3 DR. » — EER 014 l.7

Le Test ne vient que lorsqu'on pousse la machine :

> « Tests of Sail (Skycraft) are only necessary when pushing a machine beyond its usual capabilities » — DPG 21 l.31

Décoller et atterrir demandent toujours un Test **Accessible (+20)** ; raté, il retarde l'appareil ou l'abîme, sans chiffre
imprimé :

> « Take-off and landing always require an **Average (+20)** Test, with failed Tests delaying departure, or inflicting damage on the vehicle, its occupants, or the landing zone. » — DPG 21 l.31

> « Gyrocopters cannot take-off and land in combat without expending a Move to do so » — DPG 29 l.58

**Lecture du jeu** (maison, révisable, #7421). Tout aéronef suit la phrase du gyrocoptère : en combat, le pilote prend son
Mouvement et fait le Test ; raté, l'appareil reste où il est. Au sol, il n'avance pas et ne manœuvre pas. En voyage, un raté
n'atteint ni les occupants ni la zone d'atterrissage. Savoir mener un bateau ne suffit pas à piloter : DPG 21 l.33 l'emporte.

En combat, le pilote mène aussi le canon à vapeur, et l'appareil tient l'air sur place :

> « The typical gyrocopter is an open frame of metal and wood with a seat for one pilot, who also operates the steam cannon. » — DPG 29 l.52

> « Gyrocopters take-off vertically, and are capable of hovering in place. » — DPG 29 l.54

> « Movement details how many yards-per-Turn it moves in combat » — DPG 28 l.19

**Lecture du jeu** (maison, révisable, #7421). Seul un pilote manœuvre un aéronef, de son Mouvement : son Action lui reste. Tant
qu'il est apte et à bord, l'appareil n'a pas de tour à lui, sauf en mer, où l'équipage n'en a pas. Une seule manœuvre par appareil
et par Round, d'un mètre par point de Mouvement : le pilote choisit d'avancer de 0 à tout le Mouvement, virage compris, et avance
de cette distance sans aucun Test. Seule la pointe de vitesse en demande un. Les pièces d'un seul bord ne déséquilibrent pas un appareil (MDG 12 l.434-435 vaut pour les bateaux).

**Implémente :** [État calculé](../implemente.generated.md#4eaeronefspiloter-un-aeronef)

---

## Surcharge d'un aéronef

**Source :** EER 014 l.37 · DPG 28 l.19

> « Le Test de **Voile** subit une pénalité de -1 DR pour chaque tranche de 10% d'excédent de capacité. » — EER 014 l.37

DPG dit de même pour tout véhicule de son chapitre (DPG 28 l.19). Ni l'un ni l'autre n'imprime de plafond ni de perte de
Mouvement.

**Implémente :** [État calculé](../implemente.generated.md#4eaeronefssurcharge-d-un-aeronef)

---

## Le vent en vol

**Source :** EER 014 l.13-28

Le vent se tire au début du voyage, force et direction, puis se revoit à l'aube, à midi, au crépuscule et à minuit :

> « Un résultat de 1 indique que la force du vent a changé d'une catégorie, avec 50 % de chances de se renforcer et 50 % de chances de faiblir. » — EER 014 l.13

Un vent Calme ne peut devenir que Léger, un vent Très fort que Fort. Un Test de **Perception Intermédiaire (+0)** remarque les
signes d'un changement (EER 014 l.13).

**Lecture du jeu** (maison, révisable, #7421). Le guet ne se fait que si une tempête est à un cran, seul cas où l'annonce change
un choix.

| Force (d10) | Vent arrière (1-3) | Vent latéral (4-7) | Vent de face (8-10) |
|---|---|---|---|
| 1-2 Calme | – | – | – |
| 3-4 Léger | +5 % | – | −5 % |
| 5-6 Modéré | +10 % | +5 % (note 2) | −10 % |
| 7-8 Fort | +20 % | +10 % (note 2) | −20 % |
| 9-10 Très fort | +25 % | note 3 | note 3 |

Un vent latéral a une chance sur deux de venir de chaque bord (EER 014 l.27). Note 2, le louvoyage, sans Difficulté imprimée :

> « L'augmentation de déplacement indiquée ne peut être obtenue qu'en louvoyant, ce qui nécessite un Test de **Voile** réussi. » — EER 014 l.28

**Voir aussi.** Le même tableau sur le fleuve : MSRC 07 l.21-41, [`deplacement.md`](deplacement.md).

**Implémente :** [État calculé](../implemente.generated.md#4eaeronefsle-vent-en-vol)

---

## Vent très fort de côté ou de face

**Source :** EER 014 l.29, l.43

Trois conduites : se poser, tenir l'air, ou tourner la poupe au vent.

> « Il faut réussir un Test de **Voile** pour faire atterrir le ballon et démonter ses composants les plus fragiles avant qu'il soit endommagé par les vents violents. » — EER 014 l.29

> « Si le ballon ne peut pas atterrir, il faut réussir un Test de **Voile Complexe (–10)** pour le diriger de façon à ce qu'il ne subisse pas de dommages. » — EER 014 l.29

Raté, le ballon subit un Coup Critique à une Localisation tirée, et perd **2d10 × 30 centimètres** d'altitude. Poupe au vent, il
fonce dans la direction du vent jusqu'à ce que celui-ci faiblisse (EER 014 l.29). Continuer dans ce vent brûle 1 Enc de charbon
par Round (EER 014 l.43).

> « En cas d'échec, faites un jet dans le tableau de Localisation des Dégâts du ballon et appliquez un Coup Critique à la Localisation en question. Le dirigeable perd aussi 2d10 x 30 centimètres d'altitude. » — EER 014 l.29

**Lecture du jeu** (maison, révisable, #7421). La Localisation se tire dans la colonne du côté d'où souffle le vent : Avant de face,
Côté de côté, Arrière de l'arrière. Le Critique et le Test raté ne coûtent qu'une perte d'altitude à eux deux.

**Implémente :** [État calculé](../implemente.generated.md#4eaeronefsvent-tres-fort-de-cote-ou-de-face)

---

## Propulsions et charbon

**Source :** EER 014 l.11, l.41-43 · DPG 29 l.52, l.66

- **Ailettes et ailerons** : M 2, même face au vent, sans charbon (EER 014 l.41). Un vent de face plus faible que *Très fort* ne leur
  retire rien ; un vent arrière ou de côté les aide comme les turbines.
- **Turbines à vapeur** : M 6 (EER 014 l.43).

> « L'aéronef contient 90 Enc de charbon quand les Personnages embarquent à bord. Le moteur à vapeur consomme 10 Enc de charbon par tranche de 6 heures d'utilisation. » — EER 014 l.43

Une esquive, ou un vent Très fort de côté ou de face, le porte à 1 Enc par Round :

> « Il brûle aussi du charbon plus rapidement si l'aéronef est forcé d'effectuer une manœuvre d'esquive ou de continuer de voler avec un vent latéral ou de face *Très fort*. » — EER 014 l.43

> « S'il est poussé à ces extrémités, le moteur devient très peu efficace et brûle 1 Enc de charbon par Round. » — EER 014 l.43

Le gyrocoptère part avec huit heures de charbon ; le ballon de guerre, avec une semaine (DPG 29 l.66) :

> « Before takeoff, the engine is primed with enough coal to last eight hours, or four if repeated use is made of the steam cannon. » — DPG 29 l.52

**Lecture du jeu** (maison, révisable, #7421). En combat, un Round brûle 1 Enc au plus, que l'appareil esquive, tienne ce vent, ou
les deux. L'esquive est la Voile que le pilote oppose à un coup de corps à corps (DPG 28 l.23) : elle brûle quand le coup
s'applique, une relance n'ajoute rien. Sans esquive, le vent brûle en fin de Round, en vol. Seul le navire de campagne en voyage
aérien suit son charbon, et seule une propulsion qui brûle une cargaison en perd ; l'altitude ne coûte rien en combat. Cale vide, elle s'arrête, en combat comme en
voyage : il reste les ailettes. L'usage répété du canon à vapeur commence à son deuxième tir depuis le décollage ; ce qui reste
des huit heures est alors réduit de moitié, une seule fois par vol. Le gyrocoptère de bât armé suit la même règle ; les autres
pièces, dont le canon à soufre, ne prennent rien à la réserve.

**Implémente :** [État calculé](../implemente.generated.md#4eaeronefspropulsions-et-charbon)

---

## Altitude

**Source :** EER 014 l.11, l.45 · DPG 28 l.19 · DPG 29 l.27, l.66 · LDB 85 l.437

> « Sauf s'il est décidé de voler plus haut, partez du principe que le ballon vole à 30 mètres d'altitude. » — EER 014 l.11

Le *Loup du Ciel* monte jusqu'à 600 mètres :

> « Pour chaque heure passée au-dessus de 150 mètres, le moteur consomme 2 Enc de charbon par tranche de 150 mètres supplémentaire. » — EER 014 l.45

**Lecture du jeu** (maison, révisable, #7421). En voyage, le groupe choisit son altitude avec sa propulsion, à la première étape du
jour et quand le vent change : la croisière, 100 pieds, ou un palier de 500 pieds, jusqu'à l'altitude maximum du moment. Au-dessus
de 500 pieds, chaque tranche de 500 pieds, même entamée, brûle 2 Enc de charbon par heure, aux ailettes aussi. Seul paie l'appareil
dont le moteur brûle une cargaison. Un palier que la soute ne tient pas n'est pas offert ; quand elle n'y suffit plus en route,
l'appareil redescend à 500 pieds. En combat, le pilote monte ou descend de tout son Mouvement, trois pieds par mètre, sans Test,
jusqu'à l'altitude maximum du moment, et jamais jusqu'aux 65 pieds où l'on s'écrase. L'adversaire remonte quand une perte de
20 pieds l'écraserait, s'il n'a pas de manœuvre à faire et n'est accolé à personne. Le ballon de guerre peut s'amarrer en l'air
(DPG 29 l.66) : le livre n'en imprime aucun effet, le jeu n'en donne aucun.

**Lecture du jeu** (maison, révisable, #7421). La règle de la cible en vol du Trait Vol (LDB 85 l.437) vaut pour tout appareil
en vol et son équipage : du sol, la Portée monte d'une catégorie, Extrême est hors de portée, comme toute cible en vol d'une arme
à Portée unique ; un tireur en vol garde la Portée ordinaire. Deux corps d'altitudes différentes ne sont pas au contact, et une
aire ne prend que qui est à l'altitude de son centre. Une Zone d'Effet de Sort est à l'altitude du corps en vol qui occupe sa
case centrale, sinon au sol ; une attaque en chaîne ne rebondit qu'à l'altitude de la cible précédente ; un Sort de contact ne
traverse pas deux altitudes. Un Sort à portée chiffrée n'a pas de catégorie de Portée : LDB 85 l.437 mesure la distance
horizontale, sa portée ne change pas. Un corps ne barre le passage, l'arrêt et la place, et ne couvre d'un tir, qu'à son altitude :
on marche et l'on s'arrête sous un appareil en vol. Une fumée garde l'altitude de sa pose : entre deux corps à cette altitude elle
coupe la Ligne de Vue ; quand l'un des deux est à une autre altitude, elle ne la coupe que si celui qui est à la sienne s'y tient. Limite : une créature au Trait Vol n'a pas d'état « en vol » dans le jeu,
elle se vise et se frappe comme au sol.

**Implémente :** [État calculé](../implemente.generated.md#4eaeronefsaltitude)

---

## Localisations d'un dirigeable

**Source :** EER 014 l.49-58 · DPG 28 l.23

> « Attacks against vehicles usually gain a bonus due to the vehicle's Enormous or Monstrous Size, and in melee are opposed by the driver's Drive, Row, or Sail Skill (as appropriate). » — DPG 28 l.23

> « If a melee attack is made against a stationary vehicle, or a vehicle the attacker is on board, the defender does not roll and counts as scoring –10 SL. » — DPG 28 l.23

**Lecture du jeu** (maison, révisable, #7421). Deux appareils accolés à la même altitude se frappent d'un bord à l'autre. Un appareil
est en marche quand il vole et qu'il a quitté une case au moins à sa dernière manœuvre : celle du Round, ou celle du Round d'avant
tant que son pilote n'a pas manœuvré. Son pilote jette alors sa Voile (Aéronef), avec les DR de ses manœuvres (Savoir (Ingénierie),
surcharge), contre chaque coup de corps à corps venu du dehors, seconde frappe à deux armes comprise. L'Avantage de l'échange est au
pilote, les Dégâts et les Critiques à la coque ; son propre double ne fait aucun Critique. À l'arrêt, au sol, frappé de son bord, ou
sans pilote en état de se défendre, personne ne jette et la coque compte −10 DR. Un tir ne s'oppose jamais à la Voile. L'esquive
brûle du charbon (EER 014 l.43, [Propulsions et charbon](#propulsions-et-charbon)).

L'Endurance modifie les Dégâts subis, les Blessures disent ce qu'il encaisse. La Localisation se lit au dé d'attaque inversé, ou à
1d100, selon le côté d'où vient l'attaque (EER 014 l.49).

| d100 | Avant | Côté | Arrière |
|---|---|---|---|
| 01-50 | Coque | Ballon | Moteur |
| 51-60 | Pont | Pont | Pont |
| 61-70 | Moteur | Moteur | Coque |
| 71-00 | Ballon | Coque | Ballon |

**Implémente :** [État calculé](../implemente.generated.md#4eaeronefslocalisations-d-un-dirigeable)

---

## Critiques d'un dirigeable

**Source :** EER 014 l.62-66, l.83-93, l.99, l.103 · DPG 29 l.21

> « Si l'attaquant obtient un double, l'aéronef subit un Coup Critique correspondant à la Localisation touchée. De plus, tous les coups qui touchent une fois que le score de Blessures du ballon est tombé à zéro infligent des Blessures Critiques. » — EER 014 l.62

- **Coque** : la cargaison se déverse, 1 Enc par Round et par Coup Critique subi (EER 014 l.66).
- **Pont** : Test d'**Athlétisme Intermédiaire (+0)** pour qui s'y tient, sous peine d'une attaque à Dégâts +6 (EER 014 l.83). Une
  *Explosion* s'esquive : +1 à +2 **Accessible (+20)**, +3 à +4 **Intermédiaire (+0)**, +5 ou plus **Complexe (−10)**
  (EER 014 l.85-93).
- **Moteur** : vitesse −25 %, et −1 DR à tous les Tests de Voile (EER 014 l.99).
- **Ballon** : altitude maximum −150 mètres ; au quatrième Coup Critique, il redescend jusqu'au sol (EER 014 l.103).

DPG ajoute à tout Critique contre un appareil en vol une perte soudaine d'altitude :

> « A Critical hit against a flying vehicle results in a sudden loss of altitude — startling and nauseating the crew at best, triggering a crash with nearby terrain at worst. » — DPG 29 l.21

**Lecture du jeu** (maison, révisable, #7421). La perte est celle de la tempête, 2d10 pieds (EER 014 l.29). L'altitude maximum
baissée par un Critique du ballon ramène aussitôt l'appareil qui la dépasse ; le quatrième le pose, sans autre perte. Hors
bataille, une brèche coûte dix Rounds de fuite, 10 Enc par Critique, une seule fois : l'équipage déplace la charge.
L'*Explosion* ne prend que le Pont : qui tient cette station Teste l'Esquive ou subit la touche ; un coup porté ailleurs ne prend
personne dans son souffle (EER 014 l.85), là où la règle générale prend tous ceux du rayon (LDB 62 l.254). En voyage
comme en bataille, qui n'a pas pris d'autre station se tient au Pont.

**Implémente :** [État calculé](../implemente.generated.md#4eaeronefscritiques-d-un-dirigeable)

---

## Incendie à bord d'un dirigeable

**Source :** EER 014 l.68-79, l.95, l.99, l.105

Des projectiles enflammés dans la cale mettent le feu au charbon. L'intensité, en États *En flammes*, égale les Dégâts de
l'attaque ; à chaque Round, l'appareil subit autant de Dégâts et perd autant d'Enc de charbon, puis on lance 1d10 (EER 014 l.68) :

| d10 | Effet |
|---|---|
| 1 | Faiblissante : intensité −1d10 |
| 2-4 | Stable |
| 5-8 | Intense : intensité +1d10 |
| 9-10 | Se répand : le feu prend aussi sur le pont, à 1d10 États |

Sur le pont et dans le ballon, le jet perd 1 (EER 014 l.95, l.105) ; le moteur ne prend pas feu (EER 014 l.99). À bord, deux
bidons d'eau, Test de **Métier (Ingénieur) Accessible (+20)**, −2d10, un usage ; deux bâches, Test d'**Athlétisme Complexe
(−10)**, −1d10, trois usages (EER 014 l.79). Éteindre le ballon demande un Test d'**Athlétisme Intermédiaire (+0)** pour y grimper
(EER 014 l.105). Un feu du pont qui se répand ajoute un État *En flammes* à la coque (EER 014 l.95).

**Lecture du jeu** (maison, révisable, #7421). Un feu du ballon se répand au pont, à 1d10 États. Un feu qui devrait gagner une
partie déjà en flammes s'attise de 1d10 (MDG 13 l.601), sauf du pont à la coque, où l'État s'ajoute (EER 014 l.95). La bataille
finie, le feu se joue encore au même rythme tant qu'un membre du groupe est debout à bord et qu'il reste des Blessures à
l'appareil ; puis il est éteint. Un feu né d'un Critique du voyage se joue de même, avant que le trajet reprenne.

Un coup qui pose *En flammes* sur l'appareil allume un foyer à l'emplacement touché, d'autant d'États que de Blessures infligées : à la
coque si un lot de la cale ne résiste pas au feu (supposé chez l'ennemi), au ballon s'il a déjà un Critique, au pont toujours, au moteur jamais.
Éteindre coûte une Action, l'ascension du ballon comprise ; un échec n'use ni bidon ni bâche ; le matériel suit l'appareil et se
remplace là où l'on commerce. Le feu ronge toute marchandise qui ne résiste pas au feu, et ôte des Blessures à l'appareil :
l'Endurance a déjà réduit le coup qui l'allume (EER 014 l.49, l.68, l.77). Hors du Round de bataille, chaque héros à bord a ce geste avant que la coque brûle.

**Implémente :** [État calculé](../implemente.generated.md#4eaeronefsincendie-a-bord-d-un-dirigeable)

---

## S'écraser

**Source :** EER 014 l.109-111

> « Si une perte brutale d'altitude fait entrer le dirigeable en contact avec des cimes d'arbres ou des rochers pointus, le vaisseau s'écrase. » — EER 014 l.109

Chacun à bord fait un Test de **Dextérité Intermédiaire (+0)** sous peine de tomber de 20 mètres, ou dépense un Point de Destin pour finir
dans les branches, à 2d10 mètres du sol (EER 014 l.109). Qui se trouve sous l'épave subit d10+2 Blessures (EER 014 l.111).

**Lecture du jeu** (maison, révisable, #7421). Une perte brutale d'altitude, Coup Critique ou tempête, qui amène l'appareil à
65 pieds ou moins, les 20 mètres de la chute, l'écrase sur tout terrain ; la descente au plafond du Ballon crevé, non. Le Point
de Destin s'offre après le Test raté. Qui finit dans les branches quitte le combat jusqu'à sa fin. L'équipage d'un appareil
abattu se bat au sol. En voyage, le groupe perd son appareil et sa cale, et gagne à pied le lieu connu le plus proche.

**Implémente :** [État calculé](../implemente.generated.md#4eaeronefss-ecraser)

---

## Réparer un aéronef

**Source :** EER 014 l.115 · DPG 28 l.25 · EDOC 07 l.351-355

> « Les effets d'un Coup Critique peuvent être atténués si quelqu'un qui dispose des bons outils passe 15 minutes à réparer et réussit un Test de **Métier (Ingénieur) Difficile (–20)**. Le vaisseau contient assez de matériaux pour trois réparations maximum. » — EER 014 l.115

DPG, pour tout véhicule de son chapitre : une réparation de fortune, jusqu'à la fin de l'aventure :

> « This is a **Difficult (−10) Trade (Engineering)** Test (or other relevant Trade Specialisation) to restore 1d10+SL Wounds to the vehicle, or undo the effects of a Critical. » — DPG 28 l.25

> « These problems return at the end of the adventure. » — DPG 28 l.25

Une réparation durable veut un atelier et des gens du métier :

> « Lasting repairs to a vehicle require specialist facilities and a team of professionals » — DPG 28 l.25

> « Les Dégâts causés à un véhicule peuvent être réparés de façon permanente en réussissant un Test de Compétence **Métier**, à condition que les matériaux, les outils et les installations de travail soient disponibles. » — EDOC 07 l.351

> « Chaque réparation prend une heure et restaure (1d10 + DR) points de Dégâts. » — EDOC 07 l.353

**Lecture du jeu** (maison, révisable, #7421). Le groupe répare hors bataille, avant la halte d'un jour de vol, en l'air ou au sol,
et là où l'appareil est posé. Il faut les outils professionnels de l'Ingénieur sur celui qui jette. Un essai prend 15 minutes, réussi ou
non, de fortune aussi. Chaque dirigeable porte trois lots de matériaux ; seule une réussite en use un, et les lots se rachètent où
l'on commerce. Un gyrocoptère n'en porte pas : il ne se répare que de fortune. Ce qui est rafistolé reste au registre sans effet, et revient
à l'ouverture de l'intermède suivant. Pour de bon, l'appareil se répare là où il est posé, dans une ville au moins qui commerce : un
artisan à 65 prend 1 CO par Blessure, ou le groupe s'y met à l'atelier, sans payer. Le Test est de Métier (Ingénieur), l'heure passe qu'il
réussisse ou non, et une réussite répare aussi les Critiques. Ce qui était rafistolé s'y répare et ne revient plus.

**Implémente :** [État calculé](../implemente.generated.md#4eaeronefsreparer-un-aeronef)

---

## Gyrocoptères : pointe de vitesse et variantes

**Source :** DPG 21 l.157-161 · DPG 29 l.52-60

> « all Gyrocopters can achieve incredible bursts of speed in combat, moving up to 5 times their Move with a **Challenging (+0) Sail (Skycraft)** Test » — DPG 29 l.58

> « Failed Tests may place unexpected pressure upon the vehicle's steam engine, resulting in reduced acceleration or loss of altitude. » — DPG 29 l.58

Le Talent *Casse-cou* donne son DR à ce Test :

> « **Tests**: Sail (Skycraft) Tests to fly fast and dangerous » — DPG 21 l.161

**Lecture du jeu** (maison, révisable, #7421). La pointe est la manœuvre du pilote, d'un seul Test, hors Test d'équipage : elle commence dès que la
distance choisie dépasse le Mouvement en vigueur, et va jusqu'à cinq fois ce Mouvement. Réussie, l'appareil avance de toute la
distance. Ratée, il avance comme à une manœuvre ratée, de son Mouvement au plus ; à −4 DR ou pire, il perd aussi
2d10 pieds, et s'écrase s'il vole trop bas. Le livre la dit gourmande en charbon, sans chiffre : rien n'est compté. L'adversaire
la prend quand sa cible reste hors de portée après une avance ordinaire et qu'il peut perdre 20 pieds sans s'écraser.

Décoller ou atterrir en combat coûte un Mouvement (DPG 29 l.58). Variantes, une fiche chacune ; ce que le livre ne change pas,
prix compris, est celui du modèle (maison). Le canon à vapeur tire sa vapeur du moteur et use sa réserve (DPG 29 l.52,
[Propulsions et charbon](#propulsions-et-charbon)) :

| Variante | Change | Source |
|---|---|---|
| Au canon à soufre | un canon à soufre au lieu du canon à vapeur | DPG 29 l.54 |
| Sans canon | aucune pièce, M 25 | DPG 29 l.54 |
| Rapide | aucune pièce, aucune bombe, M 25, Endurance 5 | DPG 29 l.58 |
| De bât (« Pack Mule ») | aucune pièce, M 15, 300 Enc | DPG 29 l.60 |
| De bât, armé | M 15, 250 Enc ; le canon à vapeur est maison | DPG 29 l.60 |
| Gyrobombardier de ravitaillement | aucun râtelier de bombes, 60 Enc | DPG 29 l.56 |

**Implémente :** [État calculé](../implemente.generated.md#4eaeronefsgyrocopteres-pointe-de-vitesse-et-variantes)

---

## Bombes aériennes

**Source :** DPG 27 l.109-117 ; DPG 29 l.54, l.56, l.66, l.68-70

| Bombe | Prix | Enc | Disponibilité | Portée | Dégâts | Atouts et Défauts | Source |
|---|---|---|---|---|---|---|---|
| Aérienne | 3 CO | 1 | Rare | 50 | +10 | Explosion 3, Dangereuse, Percutante, Perforante | DPG 27 l.110 |
| Vengeresse | 10 CO | 1 | Exotique | 50 | +10 | Explosion 6, Dangereuse, Percutante, Perforante | DPG 27 l.111 |

Elles tombent sous l'appareil, et leur Portée est une hauteur :

> « This weapon can only fire at targets directly below the vehicle. The weapon's Range denotes vertical distance, with shots beyond Extreme Range presumed to land far wide of the target. » — DPG 27 l.115

> « Explosives installed in a vehicle's bomb racks may be fired at any point during a vehicle's Move, allowing the pilot to fly over a target, drop their payload, then continue their movement after if they wish. » — DPG 27 l.115

La vengeresse rebondit :

> « scatter the attack (**WFRP Core Rulebook**) as though it had missed, then inflict Damage a second time, this time with the *Blast 3* Quality. If the scatter roll is a 9 or 10, the bomb fails to bounce, and the second instance of Damage does not trigger. » — DPG 27 l.117

Qui en porte :

> « The craft's stabilisers are also fitted with a small payload of Aerial Bombs. » — DPG 29 l.54

> « Most are equipped with bouncing, multi-explosive Grudgebuster Bomb racks, and a lighter Clattergun in place of the Gyrocopter's main weapon. » — DPG 29 l.56

> « War Balloons are rarely heavily armed, but may carry a complement of Aerial Bombs, along with Handguns and Crossbows for the crew. » — DPG 29 l.66

Le chapitre des aéronefs dit la Portée sans objet ; le tableau des pièces en donne une, en hauteur, et le jeu suit le tableau :

> « As a dropped weapon, the bomb's range is irrelevant. Aerial bombs are smaller, however, and so do less damage. » — DPG 29 l.70

**Lecture du jeu** (maison, révisable, #7421). Larguer est le tir de la pièce, à l'Action de son servant, sur une case que l'appareil
couvre ou qu'il a survolée pendant le Round ; au sol, rien ne se largue. La hauteur, en yards (l'altitude en pieds, par trois), se lit
aux bandes de Portée ordinaires ; au-delà d'Extrême, le largage se refuse. Ni la Taille, ni le couvert, ni une défense de la cible ne
comptent : c'est une case qu'on vise. Le tir en vol et les servants manquants pèsent. Une bombe à côté explose là où la Dispersion la
porte depuis la case visée, au plus à la moitié de la hauteur : 9 la fait tomber sous l'appareil, 10 sur la case visée. Un Incident
de Tir remplace la Dispersion. Le second souffle d'une vengeresse part de la case où elle vient d'éclater, touche réussie ou non.

De série, au choix du jeu : quatre bombes aériennes au gyrocoptère, au canon à soufre comme sans canon ; huit vengeresses au
gyrobombardier. Un ballon de guerre ou un dirigeable en reçoit par la scène. L'adversaire compte ses bombes, passe au-dessus du plus
grand groupe et ne largue que là où son souffle ne prend aucun des siens.

**Implémente :** [État calculé](../implemente.generated.md#4eaeronefsbombes-aeriennes)
