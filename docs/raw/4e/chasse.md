# Atlas RAW — Chasse, chiens et faucons (Deft Steps, Light Fingers)

> Référentiel **autosuffisant** des règles du cœur **4e** (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> ⚠️ Agent-généré. Chaque champ **Implémente** référence
> le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Chasse : cadre du chapitre et droit de chasse (Hunter and Hunted)](#chasse--cadre-du-chapitre-et-droit-de-chasse-hunter-and-hunted)
- [Chasser comme Activité (Hunting as Endeavour)](#chasser-comme-activité-hunting-as-endeavour)
- [Gibier : terrains et Difficultés (Hunting Considerations)](#gibier--terrains-et-difficultés-hunting-considerations)
- [Valeur du gibier et des dépouilles (A Fast Buck)](#valeur-du-gibier-et-des-dépouilles-a-fast-buck)
- [Tenue de chasseur et prix des bêtes (Animals and Equipment)](#tenue-de-chasseur-et-prix-des-bêtes-animals-and-equipment)
- [Chiens de chasse et leurs dressages (Hounds)](#chiens-de-chasse-et-leurs-dressages-hounds)
- [Faucons de chasse et leurs dressages (Hawks)](#faucons-de-chasse-et-leurs-dressages-hawks)
- [Chasse noble (A Noble Pursuit)](#chasse-noble-a-noble-pursuit)
- [Pavillons de chasse (Hunting Lodges)](#pavillons-de-chasse-hunting-lodges)
- [Garde-chasse et braconnier : les deux Carrières](#garde-chasse-et-braconnier--les-deux-carrières)
- [Braconnage : tolérance, gangs et peines](#braconnage--tolérance-gangs-et-peines)

---

## Chasse : cadre du chapitre et droit de chasse (Hunter and Hunted)

**Source :** DSLF 121 l.3-9

*Deft Steps, Light Fingers* (DSLF) est un livre VO, autorisé comme source d'un système absent de la VF ; ses citations restent en anglais, sans traduction. Le chapitre ouvre au folio 130 (DSLF 121 l.3) et court jusqu'au folio 141 (DSLF 132 l.61).

La chasse nourrit riches et pauvres des campagnes (DSLF 121 l.5). Le droit impérial attache la bête à la terre qu'elle foule (DSLF 121 l.7) :

> « Even wild beasts belong, under Imperial law, to whoever owns the land they tread upon. » — DSLF 121 l.7

> « The laws surrounding who may hunt where are layered, complex, and usually to the advantage of the nobility. » — DSLF 121 l.7

> « Those that hunt against the law are known as poachers. » — DSLF 121 l.9

Aucune valeur chiffrée dans ce passage ; les peines sont au topic [Braconnage](#braconnage--tolérance-gangs-et-peines).

**Ce que les catalogues portent déjà.** Les chapitres DSLF 121 et 124 (activité, tables du gibier) sont transcrits dans [`catalogue-divers.md`](catalogue-divers.md), DSLF 125 (prix) dans [`catalogue-equipement.md`](catalogue-equipement.md), DSLF 126 et 127 (chiens, faucons) dans [`catalogue-creatures.md`](catalogue-creatures.md), DSLF 131 et 132 (Carrières) dans [`catalogue-carrieres.md`](catalogue-carrieres.md). Cette fiche y renvoie pour les tables et les profils, et ne les recopie pas. Les chapitres DSLF 122, 123, 128, 129 et 130 ne sont dans aucun catalogue.

**Implémente :** [État calculé](../implemente.generated.md#4echassechasse-cadre-du-chapitre-et-droit-de-chasse-hunter-and-hunted)

---

## Chasser comme Activité (Hunting as Endeavour)

**Source :** DSLF 121 l.11-17, DSLF 118 l.13-19, DSLF 116 l.5-13, DSLF 117 l.7-30, DSLF 119 l.7-11, DSLF 126 l.61, DSLF 127 l.43

### Règle

#### Chasser › Trouver à manger

**Test de Survie en extérieur Intermédiaire (+0)**, comme Activité de voyage. Chaque DR nourrit 2 personnes pour une journée. (DSLF 118 l.15)

- **Le Talent** *Œil du chasseur* ou *Pêcheur* : son bonus habituel, en forêt, collines, plaines ou marais. (DSLF 118 l.17)
- **Fais cuire la viande**, ou risque la *Courante Galopante*. (DSLF 118 l.19)
- **Entre deux aventures** : une Activité donne 3 Tests, qui s'ajoutent. (DSLF 121 l.17)

**Le terrain change tes DR :** (DSLF 117 l.20)

| Terrain | Chasse | Pêche |
|---|---|---|
| Bois clairs, plaines | +1 DR | |
| Forêt profonde | −1 DR | |
| Marais | | +1 DR |
| Montagnes | −1 DR | −2 DR |

(DSLF 117 l.24-30)

**Deux Activités de voyage à la fois**, parmi chercher de l'eau, chasser, cueillir et éclairer : −1 DR à chacune. (DSLF 116 l.13)

#### Chasser › Cuisiner

**Test de Métier (Cuisinier) Accessible (+20)**, ou de Survie en extérieur Intermédiaire (+0). Raté, chaque DR en moins gâche une journée de nourriture d'une personne. (DSLF 119 l.7, DSLF 119 l.11)

### Preuves

**En voyage.** La chasse est une Activité de voyage (*Travel Endeavour*) du chapitre voisin du même livre (DSLF 121 l.13) :

> « Hunting may be carried out as a Travel Endeavour as described on page 125. By default, this endeavour is carried out to find easy game, such as rabbits, squirrels, and birds; enough to make for a nourishing stew, but nothing to boast about. » — DSLF 121 l.13

Le folio 125 porte le *Hunt (or Fish) Endeavour* (DSLF 118 l.13), qui donne le Test et le rendement :

> « In general, a Hunt or Fish Endeavour provides enough food to keep two people fed for a day for every SL of a **Challenging (+0) Outdoor Survival** Test. » — DSLF 118 l.15

> « A Character with *Hunter's Eye* or *Fisherman* receives the usual bonus for this Talent as long as they are within Light Woodland, Hills, Deep Forest, Temperate Plains or Wetland. » — DSLF 118 l.17

> « Note that any food acquired through hunting or fishing will have to be cooked with a Cook Endeavour in order to avoid the risk of contracting the Galloping Trots. » — DSLF 118 l.19

**Gibier plus imposant.** Viser une proie précise change le terrain requis et la Difficulté (DSLF 121 l.15) :

> « If a Character is hoping to bag more impressive game the endeavour is more challenging. The table on page 124 explains the particular terrain and Test difficulty that must be considered in order to take down particular prey. » — DSLF 121 l.15

Voir [Gibier : terrains et Difficultés](#gibier--terrains-et-difficultés-hunting-considerations).

**Aide des bêtes** (DSLF 121 l.15) :

> « Hounds and hawks may also help provide assistance to a Character undertaking a Hunting Endeavour. » — DSLF 121 l.15

Les conditions de cette aide sont aux topics [Chiens](#chiens-de-chasse-et-leurs-dressages-hounds) (DSLF 126 l.61) et [Faucons](#faucons-de-chasse-et-leurs-dressages-hawks) (DSLF 127 l.43).

**Entre deux aventures** (DSLF 121 l.17) :

> « Hunting may also be taken as a General Endeavour as described on page 196 of the Warhammer Fantasy Roleplay Core Rulebook. This represents a Character spending a significant time hunting during downtime. Because a downtime endeavour covers a more significant period of time, the Character may make three Tests, and the results are cumulative. » — DSLF 121 l.17

Côté VF, le folio 196 tombe dans le chapitre des Activités, aux [Activités Répandues (LDB 23)](activites.md#activités-répandues-ldb-23), qui n'en compte aucune de chasse (motif cherché dans LDB 23 : chass).

**Modificateurs de terrain en voyage.** La *Terrain Table* du folio 124 donne, pour la colonne *Hunt/Fish*, un modificateur en DR par terrain, chasse puis pêche (DSLF 117 l.24-30) ; la table entière est dans [`catalogue-divers.md`](catalogue-divers.md) § [DSLF 117].

| Terrain | Chasse | Pêche | Réf |
|---|---|---|---|
| Light Woodland | +1 SL | – | DSLF 117 l.25 |
| Hills | – | – | DSLF 117 l.26 |
| Deep forest | -1 SL | – | DSLF 117 l.27 |
| Temperate Plains | +1 SL | – | DSLF 117 l.28 |
| Wetland | – | +1 SL | DSLF 117 l.29 |
| Mountains | -1 SL | -2 SL | DSLF 117 l.30 |

> « Here is a list of suggested modifiers for certain Endeavours depending on the terrain. Some of these penalties may be mitigated if the party have access to particular equipment or magic. » — DSLF 117 l.20

**Cumul d'Activités de voyage** (DSLF 116 l.5-13) :

> « Similarly, two of the Water, Hunt, Forage, and Scout Endeavours can be attempted by the same Character with a -1 SL penalty to each. » — DSLF 116 l.13

> « If a character does both a travel endeavour and a camp endeavour, they must pass a **Hard (-20) Endurance** Test or gain a *Fatigued* Condition. » — DSLF 116 l.7

**Cuisson.** La viande chassée appelle le *Cook Endeavour*, dont le Test est, d'ordinaire, un **Average (+20) Trade (Cook)** ou un **Challenging (+0) Outdoor Survival** (DSLF 119 l.7) ; un échec fait perdre de la nourriture (DSLF 119 l.11) :

> « In addition, one person-day of food is lost or spoiled for every level of failure. » — DSLF 119 l.11

La table des Échecs critiques de cuisine est dans [`catalogue-divers.md`](catalogue-divers.md) § [DSLF 119].

**Rapprochement VF.** Le livre de base et le compagnon de *L'Ennemi dans l'Ombre* ont leur propre règle, déjà portée par l'Atlas :

- *Trouver de la nourriture et des herbes*, option de la Compétence Survie en extérieur : voir [Survie en extérieur (Int)](competences.md#survie-en-extérieur-int--base), qui porte la chasse, la pêche et le piégeage.
- *Approvisionnement*, Activité de voyage, qui renvoie à cette option : voir [Activités de Voyage (1 par Étape)](deplacement.md#activités-de-voyage-1-par-étape) et [Activités de Voyage — EDOC 5](activites.md#activités-de-voyage--edoc-5).
- Les Talents nommés par DSLF 118 l.17 répondent à [Œil du chasseur](talents.md#œil-du-chasseur) et [Pêcheur](talents.md#pêcheur).

Les rendements diffèrent. La VF nourrit deux personnes sur un Test réussi, puis deux de plus par DR, et demande un équipement approprié ; DSLF compte deux personnes par DR et ne nomme pas d'équipement (DSLF 118 l.15). DSLF ne renvoie pas à l'option de la VF et ne dit pas qu'il la remplace.

**Ambiguïtés.** (1) DSLF 121 l.15 place au folio 124 la table des proies ; ce folio porte la *Terrain Table*, sans aucune proie (DSLF 117 l.18-30). La table qui donne terrain et Difficulté par proie est au folio 132 (DSLF 124 l.26-39). (2) Le chapitre ne dit pas si le modificateur de terrain de DSLF 117 l.24-30 s'ajoute à la Difficulté par proie de DSLF 124 l.30-39. (3) Il ne dit pas combien de bêtes un Test réussi rapporte quand une proie précise est visée, ni comment les *Days of Food* de DSLF 124 l.9 s'articulent avec les deux personnes par DR de DSLF 118 l.15 (motifs cherchés dans DSLF 121-132 : per SL, every SL, Days of Food). (4) DSLF 121 l.17 dit les trois résultats *cumulative* sans préciser si ce sont les DR ou les prises.

**Lecture du jeu**, maison et révisable (#7466). Sur (3) : la bête visée est tuée autant de fois que le rendement du Test nourrit de ses *Days of Food*, une fois au moins (`priseDeChasse`, `src/engine/travelStages.ts`). Sur (2) : la table de DSLF 117 l.24-30 ne s'applique pas, le rendement étant celui de LDB 09 l.563. La Difficulté de la proie durcit celle de l'Activité des crans qui la séparent de Challenging (+0) (`voiesDuGibier`, `src/engine/activities.ts`). Une bête absente de la route laisse la place au petit gibier. Sur (4) : les prises s'ajoutent, pas les DR ; entre deux aventures le chasseur choisit avant chaque Test le petit gibier ou une bête des lieux à une journée de marche, et peut rentrer plus tôt (`choixDeChasse`, `src/noyau/recolte.ts`). Sur DSLF 118 l.17 : le « usual bonus » est celui de LDB 10 l.864 et l.915. Le niveau du Talent compte au Test de l'Activité (LDB 10 l.19) si le site chassé est de ces terrains, et pour *Pêcheur* si une eau le borde (`testDActivite.milieux`, `src/engine/flowCore.ts`). Cette eau est celle d'une route fluviale ou maritime, ou celle que la carte dessine, rivière, lac ou mer, à une heure de marche du site (`portee` de `src/data/milieux.json`, `milieuxAuSite`, `src/noyau/milieuxDeLaCarte.ts`). À part ce Test, le porteur nourrit chaque jour les siens, avec son équipement (op `nourrirLesSiens`, `nourrisDuJour`, `src/noyau/upkeep.ts`) ; *Œil du chasseur* ne le fait qu'en route et hors d'une marche forcée.

**Implémente :** [État calculé](../implemente.generated.md#4echassechasser-comme-activite-hunting-as-endeavour)

---

## Gibier : terrains et Difficultés (Hunting Considerations)

**Source :** DSLF 124 l.26-39, DSLF 122 l.3-19

### Règle

#### Chasser › Une bête précise

| Bête | Où | Difficulté |
|---|---|---|
| Blaireau, poulet, tétras, lapin, rat | Forêt, collines, plaines | Intermédiaire (+0) |
| Castor | Forêt, marais | Intermédiaire (+0) |
| Chèvre des montagnes | Collines, montagnes | Complexe (−10) |
| Sanglier | Forêt | Complexe (−10) |
| Loup | Forêt, collines, plaines | Complexe (−10) |
| Ours | Partout | Difficile (−20) |
| Petit cerf | Forêt, collines, plaines | Difficile (−20) |
| Grand cerf | Forêt, collines, plaines | Très Difficile (−30) |

(DSLF 124 l.30-39)

**Un sanglier** se bat aussi souvent qu'il fuit. (DSLF 122 l.15)

### Preuves

La table modifie le Test de Survie en extérieur de l'Activité de chasse (DSLF 124 l.28) :

> « This table provides ideas for the sort of terrain particular game may be found in, and modifiers to Outdoor Survival Tests made as part of a Hunting Endeavour. » — DSLF 124 l.28

La table elle-même (DSLF 124 l.30-39) est transcrite dans [`catalogue-divers.md`](catalogue-divers.md) § [DSLF 124]. Lecture par Difficulté, avec le rapprochement VF par la valeur du modificateur :

| Difficulté VO | Rapprochement VF | Proies et terrains |
|---|---|---|
| Challenging (+0) | Intermédiaire (+0) | Badger, Chicken, Grouse, Rabbit, Rat : Deep Forest, Hills, Light Woodland, Temperate Plains (DSLF 124 l.32) ; Beaver : Deep Forest, Light Woodland, Wetlands (DSLF 124 l.33) |
| Difficult (-10) | Complexe (-10) | Mountain Goat : Hills, Mountains (DSLF 124 l.34) ; Wild Boar : Deep Forest, Light Woodland (DSLF 124 l.35) ; Wolf : Deep Forest, Hills, Light Woodland, Temperate Plains (DSLF 124 l.36) |
| Hard (-20) | Difficile (-20) | Bear : Any (DSLF 124 l.37) ; Small Deer : Deep Forest, Hills, Light Woodland, Temperate Plains (DSLF 124 l.38) |
| Very Hard (-30) | Très Difficile (-30) | Large Deer : Deep Forest, Hills, Light Woodland, Temperate Plains (DSLF 124 l.39) |

DSLF n'énonce pas lui-même cette correspondance ; voir [Difficulté — table complète](tests.md#difficulté--table-complète). Le nom VO *Difficult* vaut ici -10, alors que le chapitre IV du même livre écrit Difficult (-20%) (DSLF 060 l.9) : la valeur imprimée fait foi, pas le nom.

**Moyens et risques par proie** (DSLF 122 l.5-19), descriptifs et sans autre Test :

- *Fish* : au filet ou à la ligne ; beaucoup de pêcheurs évitent le Stirpike, agressif (DSLF 122 l.7). Le poisson est absent de la table des terrains (DSLF 124 l.30-39) ; il a une ligne à la table des valeurs (DSLF 124 l.10).
- *Rabbits* : au collet ou à la fronde (DSLF 122 l.9).
- *Deer* : proie noble, dont l'abattage illégal expose à une peine sévère (DSLF 122 l.11).
- *Goats* : proie des montagnards (DSLF 122 l.13).
- *Boar* (DSLF 122 l.15) :

> « Boar are as likely to stand and fight as flee, making hunting these creatures dangerous. » — DSLF 122 l.15

- *Birds* : au filet ; les œufs d'oiseaux de proie sont recherchés, sans prix donné (DSLF 122 l.17).
- *Regional Delicacies* : décor gastronomique, sans règle (DSLF 122 l.19).

**Conservation.** Savoir apprêter et conserver la prise relève de la survie en extérieur ; aucune durée n'est chiffrée (DSLF 122 l.5) :

> « Part of the knowledge of outdoor survival is the ability to prepare a catch for eating, as well as knowing tricks for preserving the food over many days. » — DSLF 122 l.5

**Terrain d'une province.** La table demande un terrain ; le livre qui décrit une province dit lequel elle porte.

- Le Nordland (ADE I 01 l.87) :

> « Depuis la communauté la plus à l'ouest à Hargendorf jusqu'à l'est à Neues Emskrank, la côte se compose de basses-terres sableuses entrecoupées de marécages et de tourbières. » — ADE I 01 l.87

- Le Reikland (ADE I 01 l.301) :

> « Il est largement recouvert par la forêt de Reikwald, bien que des humains y aient établi des routes, des villes et des fermes. » — ADE I 01 l.301

**Implémente :** [État calculé](../implemente.generated.md#4echassegibier-terrains-et-difficultes-hunting-considerations)

---

## Valeur du gibier et des dépouilles (A Fast Buck)

**Source :** DSLF 124 l.3-24, DSLF 123 l.3-7

### Règle

#### Chasser › Ce qu'une bête rapporte

| Bête | Jours de nourriture | Prix |
|---|---|---|
| Poisson | 1 | 3 sous |
| Rat † | ¼ | 1 sou |
| Tétras | ½ | 3 sous |
| Poulet | 1 | 5 sous |
| Lapin | 1 | 6 sous |
| Castor † | 1 | 1 pistole 6 sous |
| Blaireau † | 1 | 1 pistole 2 sous |
| Chèvre des montagnes | 15 | 5 pistoles |
| Sanglier | 15 | 4 pistoles |
| Loup † | 6 | 15 pistoles |
| Ours † | 20 | 2 CO |
| Petit cerf | 15 | 15 pistoles |
| Grand cerf | 25 | 1 CO 10 pistoles |

(DSLF 124 l.7-22)

† On ne la mange qu'en temps de famine : seule la peau se vend. (DSLF 124 l.24)

**Une bête abîmée ou qui sent** vaut bien moins. Le prix change aussi avec la saison. (DSLF 124 l.5)

### Preuves

La table *THE VALUE OF GAME* (DSLF 124 l.7-22) donne pour treize bêtes les jours de nourriture, les autres usages et le prix ; elle est transcrite dans [`catalogue-divers.md`](catalogue-divers.md) § [DSLF 124]. Le prix va de 1d (Rat, DSLF 124 l.11) à 2GC (Bear, DSLF 124 l.20).

**Ce que vaut le prix** (DSLF 124 l.5) :

> « Bear in mind that these change with the seasons, and with how much the buyer might suspect the goods are illicit. The suggested price is for an animal corpse in fair condition. Mangled specimens, or those showing signs of decay, barely fetch a fraction of this price. » — DSLF 124 l.5

Ni l'écart de saison, ni la décote d'une marchandise suspecte, ni la fraction d'une dépouille abîmée ne sont chiffrés.

**Bêtes marquées d'un astérisque** : Rat, Beaver, Badger, Wolf et Bear (DSLF 124 l.11, l.15, l.16, l.19, l.20) :

> « These animals are not commonly eaten, and barely considered edible by folk in the Empire. Most folk would consider them famine food at best, and their meat alone has no commercial value. » — DSLF 124 l.24

**Peaux, trophées et sous-produits** (DSLF 123 l.5-7), sans prix propre :

> « A temple of Ulric is a ready purchaser of wolf pelts, too. » — DSLF 123 l.5

> « Although Ulricans are supposed to catch their own wolf, the less scrupulous have been known to buy them on the black market. » — DSLF 123 l.5

La viande d'ours est médiocre, sa peau a de la valeur (DSLF 123 l.5). Têtes de grands cerfs et d'ours pour les murs de la petite noblesse, dents en bijoux et charmes, duvet et plumes pour les chapeaux (DSLF 123 l.7) ; la tête de licorne est si rare qu'elle est souvent contrefaite :

> « Unicorn heads make the ultimate trophy, but are so rare that they are often faked. » — DSLF 123 l.7

**Rapprochement VF.** Le livre de base vend un Poulet vivant 5sc (LDB 70 l.24), le même nombre que les 5d de la ligne Chicken (DSLF 124 l.13).

**Ambiguïtés.** (1) La colonne *Days of Food* ne dit pas pour combien de personnes (DSLF 124 l.9). (2) La colonne *Other uses* nomme des sous-produits sans dire si le prix les comprend ; DSLF 124 l.5 dit seulement que le prix vaut pour la dépouille entière. (3) Un Loup rapporte 6 jours de nourriture et 15/- (DSLF 124 l.19) : d'après la note, sa viande n'a aucune valeur marchande (DSLF 124 l.24).

**Lecture du jeu**, maison et révisable (#7466). Chaque bête est un objet au prix du livre ; le Rat se prend par lots de quatre, le Tétras par lots de deux, un jour de nourriture chacun. La dépecer rend ses *Days of Food* en rations d'un jour, sans prix, et une dépouille vendable. Une bête prise reste en bon état : la fraction de l.5, non chiffrée, ne se joue pas. La dépouille vaut le prix de la bête entière pour celles que marque l'astérisque, le quart, arrondi au sou supérieur, pour les autres. Une ration nourrit une personne un jour, ce qui tranche (1).

**Implémente :** [État calculé](../implemente.generated.md#4echassevaleur-du-gibier-et-des-depouilles-a-fast-buck)

---

## Tenue de chasseur et prix des bêtes (Animals and Equipment)

**Source :** DSLF 125 l.3-28

### Règle

#### Chiens et faucons › Les acheter

| Achat | Prix | Enc | Disponibilité |
|---|---|---|---|
| *Tenue de chasseur* | 15 pistoles | 2 | Rare |
| *Lockhund du Hochland* | 2 CO | | Commune |
| *Bamse du Nordland* | 4 CO | | Limitée |
| *Chien des marais de Grootsch* | 5 CO | | Limitée |
| *Faucon colombier* | 10 CO | 1 | Rare |
| *Faucon rouge d’Arabie* | 25 CO | 1 | Exotique |

(DSLF 125 l.5-12)

**La tenue** donne +2 DR à la Discrétion, là où elle imite les plantes. (DSLF 125 l.16)

### Preuves

La table des prix, Encombrements et Disponibilités (DSLF 125 l.5-12 : Hunter's Garb, trois chiens, deux faucons) est transcrite dans [`catalogue-equipement.md`](catalogue-equipement.md) § [DSLF 125].

**Hunter's Garb** (DSLF 125 l.14-16) : vêtement de camouflage végétal, 15/-, Enc 2, Rare (DSLF 125 l.7).

> « It may look bizarre and unwieldy out of context, but it gives a bonus of +2 SL to any Stealth Tests that are made in the appropriate terrain. » — DSLF 125 l.16

Le terrain approprié est celui dont la tenue imite la flore :

> « This clothing made to resemble the local flora, with fronds, leaves, and even flowers, hanging from it. » — DSLF 125 l.16

**Rapprochement VF.** Le livre de base ne vend qu'un chien, le Chien de chasse, 2CO, Disponibilité Rare (LDB 70 l.16) ; le Hochland Lockhund coûte le même prix, 2GC, mais il est Common (DSLF 125 l.8). Aucun faucon ne figure à la table des animaux du livre de base (motif cherché dans LDB 70 : faucon).

Les lignes 18 à 28 sont un récit, la légende de Markus Wulfhart, sans règle ni profil ; l'*Amber Bow* y est nommé sans valeur de jeu (DSLF 125 l.18-28).

**Lecture du jeu**, maison et révisable (#7466). La tenue portée donne ses +2 DR à la Discrétion en prairie, forêt, colline, marais, clairière ou jungle, là où se tient la compagnie de son porteur, et jamais dans une scène d'intérieur ni dans une agglomération, sauf à la Discrétion rurale, qui se joue hors d'elle (`horsDesMurs`, `src/data/skills.json`) (`skillDRBonus.milieux`, `src/data/trappings.json` ; `milieuxDuTest`, `src/noyau/milieuxDeLaCarte.ts`) ; deux tenues n'en valent qu'une.

**Implémente :** [État calculé](../implemente.generated.md#4echassetenue-de-chasseur-et-prix-des-betes-animals-and-equipment)

---

## Chiens de chasse et leurs dressages (Hounds)

**Source :** DSLF 126 l.3-61

### Règle

#### Chiens et faucons › Quel chien

- **Lockhund du Hochland** : tous les petits animaux, surtout le blaireau. (DSLF 126 l.7)
- **Bamse du Nordland** : les bêtes rapides, cerf et renard. (DSLF 126 l.9)
- **Chien des marais de Grootsch** : le gibier d'eau. (DSLF 126 l.11)

#### Chiens et faucons › Dresser un chien

**Une heure avec lui, puis Test de Dressage Complexe (−10).** Raté, il se repose un jour. Commence par *Dressé (Dompté)*. (DSLF 126 l.45)

| Dressage | Sur ton ordre |
|---|---|
| Creuser | Test de Dressage Accessible (+20) : il creuse là où tu veux |
| Au pied | Test de Dressage Accessible (+20) : il revient tout de suite |
| Chasse | Test de Dressage Accessible (+20) : il poursuit, tue et rapporte, avec un Test de Corps à corps Intermédiaire (+0) |
| Arrêt | Il montre ce qui a une odeur, même de la contrebande |
| Rabattre | Test de Dressage Intermédiaire (+0) : il pousse la bête où tu veux |
| Pistage | Il suit une odeur que tu lui donnes |

(DSLF 126 l.47-59)

**Un seul de ces dressages** suffit pour qu'il t'aide à chasser. (DSLF 126 l.61)

### Preuves

**Trois races**, dont les profils (Caractéristiques, Traits, options) sont transcrits dans [`catalogue-creatures.md`](catalogue-creatures.md) § [DSLF 126] :

| Race | Emploi selon le livre | Réf | Profil |
|---|---|---|---|
| Hochland Lockhund | tout petit animal ; blaireau | DSLF 126 l.7 | DSLF 126 l.13-21 |
| Nordlander Bamse | proies rapides, cerf et renard | DSLF 126 l.9 | DSLF 126 l.23-31 |
| Grootscher Marsh Hound (Westerlander) | gibier d'eau, marais | DSLF 126 l.11 | DSLF 126 l.33-41 |

Les bâtards des ratiers et les terriers, pour lapins et blaireaux, n'ont pas de profil (DSLF 126 l.5). Les trois races portent d'office *Tracker* (DSLF 126 l.19, l.29, l.39) et ont la même liste d'options du Trait *Trained* (DSLF 126 l.21, l.31, l.41) : Broken, Dig, Entertain, Fetch, Guard, Heel, Hunt, Magic, Point, Round, Track, War.

L'emploi par race n'est lié à aucun bonus chiffré.

**Apprendre un dressage** (DSLF 126 l.45) :

> « The first trait a hunting hound should acquire is **Trained (Broken)**. In order to grant a dog a Hunting Trait the owner of the animal must spend an hour with the animal teaching it the behaviour and then pass a **Difficult (-10) Animal Training** Test. If the test is failed the dog must be left to rest for a day and then the process can be attempted again. » — DSLF 126 l.45

**Les six dressages de chasse** (DSLF 126 l.47-59) :

- *Dig* :

> « If the trainer passes an **Average (+20) Animal Training** Test the animal will dig in a certain spot, on command. This might help make pit traps, or uncover buried items. » — DSLF 126 l.49

- *Heel* :

> « If the trainer passes an **Average (+20) Animal Training** Test the animal comes to heel immediately when commanded, whatever the distraction. » — DSLF 126 l.51

- *Hunt* :

> « If the trainer passes an **Average (+20) Animal Training** Test the animal will pursue a quarry, then attempt to kill it and retrieve it. You can use a **Challenging (+0) Melee** Test to determine whether it is successful. » — DSLF 126 l.53

- *Point* (aucun Test nommé) :

> « The animal points reliably to the item sought by the trainer provided that that item has a distinctive scent. This is used for indicating a quarry and is also useful for pointing out contraband. Some dogs are very ostentatious in their pointing, but others can do this more subtly. » — DSLF 126 l.55

- *Round* :

> « If the trainer passes an **Challenging (+0) Animal Training** Test the animal is able to position itself to manipulate the quarry to move in a certain way, without spooking it. This can also be used for activities like herding. » — DSLF 126 l.57

- *Track* (aucun Test nommé) :

> « The animal has the *Tracker* Trait, and will perform it on command with instructions: for example, searching for and following a scent it has been given a sample of. » — DSLF 126 l.59

**Aide à la chasse** (DSLF 126 l.61) : un seul de ces dressages suffit.

> « When undertaking a Hunting Endeavour a suitably trained hound (a hound with any of these traits counts as suitably trained) may grant assistance to any Character called on to make an Outdoor Survival Test to determine the success or failure of a hunt. Whilst other Characters may also provide assistance, the presence of a hunting hound may free them up to perform other Endeavours. » — DSLF 126 l.61

DSLF ne chiffre pas cette aide. Côté VF, l'aide à un Test est le [Soutien (Assistance)](tests.md#soutien-assistance), qui exige de l'aidant une Augmentation dans la Compétence du Test ; DSLF ne dit pas comment un chien satisfait cette condition.

**Rapprochement VF : le Trait Dressé.** Le livre de base définit neuf options de Dressé (LDB 85 l.100-118) et laisse en créer d'autres :

« Vous êtes libre de créer vos propres Compétences spécifiques. » (LDB 85 l.102)

Entertain, Fetch, Guard, Magic et War figurent aux options des profils (DSLF 126 l.21) sans être définis par DSLF ; par leur objet, ils répondent à Divertir, Rapporter, Garder, Magie et Guerre (LDB 85 l.104-114). *Broken*, que DSLF ne définit pas non plus, répond à Dompté (LDB 85 l.106). *Dig*, *Heel*, *Hunt*, *Point*, *Round* et *Track* n'ont pas d'équivalent dans la liste du livre de base. *Tracker* répond à [Pisteur](combat.md#5-catalogue-des-traits-de-créature-ldb-85--effets-mécaniques) (LDB 85 l.268-270). DSLF n'énonce aucune de ces correspondances.

**Rapprochement VF : le temps et la Difficulté.** Au livre de base, un dressage s'ajoute par une Activité entre deux aventures, sur un Test de Dressage Accessible (+20) : voir [Dressage](activites.md#dressage). DSLF demande une heure et un Test Difficult (-10) (DSLF 126 l.45), sans dire s'il remplace cette Activité ni s'il faut en dépenser une.

**Ambiguïtés.** (1) Les Tests de DSLF 126 l.49-53 et l.57 s'ajoutent au Test d'apprentissage de l.45, et le texte ne dit pas s'ils se font une fois pour toutes ou à chaque ordre donné. (2) *Should* (DSLF 126 l.45) conseille Broken en premier sans en faire une condition. (3) Le Test de *Melee* de *Hunt* ne dit pas qui le passe, du chien ou d'un Personnage (DSLF 126 l.53). (4) *Track* donne *Tracker* (DSLF 126 l.59), que les trois profils ont déjà. (5) L'aide est accordée à qui possède *any of these traits* (DSLF 126 l.61) ; le texte ne dit pas si Broken, nommé avant la liste, compte.

**Lecture du jeu**, maison et révisable (#7466). L'Activité [Dressage](activites.md#dressage) apprend aussi ces dressages, un par Test réussi, aux bêtes de la Spécialisation *Chien* et à la Difficulté de DSLF 126 l.45 (`disciplineDeChasse`, `src/data/traits.json` ; `ciblesDeDressage`, `src/noyau/dressageDInterlude.ts`) ; l'heure de leçon et le jour de repos tiennent dans la semaine. Sur (1) : les Tests nommés par dressage sont ceux de l'ordre donné, qui ne se tirent pas. En rencontre, la bête possédée est membre du groupe, jouée à son tour (arbitrage du 2026-11-23, #4804) ; sa poursuite est donc son attaque, ce qui tranche (3) : le Test de *Melee* est le sien. *Dig*, *Halt*, *Point* et *Round* n'ont pas d'effet propre hors de l'aide à la chasse. Sur (2) : Dompté se propose en tête, sans être exigé. Sur (4) : *Track* donne Pisteur au chien qui ne l'a pas (`idsDesTraitsGagnes`, `src/engine/possession.ts`). Sur (5) : Dompté seul ne compte pas ; toute bête dressée à la chasse, présente et en état d'agir, soutient un chasseur au Test de chasse, en voyage un seul par Étape, son maître d'abord (`betesDeChasse`, `src/noyau/recolte.ts` ; `soutienDesBetes`, `src/noyau/travelPostes.ts`), ni au poisson ni au piégeage.

**Implémente :** [État calculé](../implemente.generated.md#4echassechiens-de-chasse-et-leurs-dressages-hounds)

---

## Faucons de chasse et leurs dressages (Hawks)

**Source :** DSLF 127 l.3-43

### Règle

#### Chiens et faucons › Dresser un faucon

**Trois heures avec lui, puis Test de Dressage Difficile (−20).** Raté, il se repose un jour. Commence par *Dressé (Dompté)*. (DSLF 127 l.33)

| Dressage | Sur ton ordre |
|---|---|
| Chasse au vol | Il poursuit, tue et rapporte, avec un Test de Corps à corps Intermédiaire (+0) |
| Tournoyer | Il tourne au-dessus de la proie pour te la montrer |
| Retour au poing | Test d'Emprise sur les animaux opposé à sa Force Mentale : il revient tout de suite |

(DSLF 127 l.35-41)

**Un seul de ces dressages** suffit pour qu'il t'aide à chasser. (DSLF 127 l.43)

### Preuves

La fauconnerie est un loisir de gens aisés plus qu'un moyen de se nourrir (DSLF 127 l.5) :

> « Hunting with hawks is more of a genteel pastime than a way of feeding oneself, given the cost and time it takes to train a hawk. » — DSLF 127 l.5

**Deux espèces**, dont les profils sont transcrits dans [`catalogue-creatures.md`](catalogue-creatures.md) § [DSLF 127] :

- *Dove Hawk* (DSLF 127 l.13-20), le faucon de chasse le plus commun de l'Empire :

> « They are not large, but are powerful and can easily deal with an adult rabbit. » — DSLF 127 l.9

- *Arabyan Redhawk* (DSLF 127 l.22-29), prisé des nobles ; certains États d'Arabie en interdisent l'exportation :

> « Large, well-trained Redhawks can reach extraordinarily high prices among wealthy aficionados. » — DSLF 127 l.11

Ce surprix n'est pas chiffré ; les prix de base sont 10GC et 25GC (DSLF 125 l.11-12). Les deux espèces ont les mêmes options du Trait *Trained* (DSLF 127 l.20, l.29) : Broken, Circle, Hunt, Return.

**Apprendre un dressage** (DSLF 127 l.33) ; le paragraphe écrit deux fois *dog* pour le faucon, cité tel quel :

> « The first trait a hunting hawk should acquire is **Trained (Broken)**. In order to grant a dog a Hunting Trait the owner of the animal must spend three hours with the animal teaching it the behaviour and then pass a **Hard (-20) Animal Training** Test. If the test is failed the dog must be left to rest for a day and then the process can be attempted again. » — DSLF 127 l.33

**Les trois dressages de chasse** (DSLF 127 l.35-41) :

- *Hunt* :

> « The animal will pursue a quarry, then attempt to kill it and retrieve it to order. You can use a **Challenging (+0) Melee** Test to determine success. » — DSLF 127 l.37

- *Circle* (aucun Test nommé) :

> « The animal is trained to spot potential quarry, and even other things, from its vantage point in the sky and then slowly circle it, to indicate its position. » — DSLF 127 l.39

- *Return* :

> « Hawks usually return to their handler, but can be recalcitrant. With this trait the handler is allowed to make a **Charm Animal** Test opposed by the hawk's WP, to have it return immediately and without complications. » — DSLF 127 l.41

**Aide à la chasse** (DSLF 127 l.43) ; la phrase est tronquée dans le `Source/`, citée telle quelle :

> « When undertaking a Hunting Endeavour a suitably trained hawk (a hawk with any of these traits counts as suitably trained) may grant assistance to any Character called on to make an Outdoor Survival Test to determine » — DSLF 127 l.43

La phrase parallèle des chiens se poursuit par le succès ou l'échec de la chasse (DSLF 126 l.61).

**Différences avec les chiens.** Trois heures au lieu d'une et Hard (-20) au lieu de Difficult (-10) pour apprendre (DSLF 127 l.33, DSLF 126 l.45) ; aucun Test d'*Animal Training* dans la description de chaque dressage (DSLF 127 l.37-41).

**Rapprochement VF.** *Return* a pour objet voisin l'option Revenir à la maison du Trait Dressé (LDB 85 l.116), sans Test au livre de base. L'Activité de [Dressage](activites.md#dressage) et les correspondances de Difficulté et de Broken sont au topic [Chiens](#chiens-de-chasse-et-leurs-dressages-hounds).

**Ambiguïtés.** (1) Le texte ne dit pas ce qui arrive à un faucon sans *Return* qui ne revient pas, ni après un Test raté (DSLF 127 l.41). (2) Comme pour les chiens, le Test de *Melee* de *Hunt* ne dit pas qui le passe (DSLF 127 l.37).

**Lecture du jeu**, maison et révisable (#7466) : la même que pour les [chiens](#chiens-de-chasse-et-leurs-dressages-hounds), aide à la chasse comprise, à la Spécialisation *Faucon* et à la Difficulté de DSLF 127 l.33. *Circle* et *Return* n'ont pas d'effet propre hors de cette aide : le joueur conduit son faucon à son tour, retour compris, et sur (1) aucun faucon ne se perd.

La mode altdorfeuse de la fauconnerie et le meurtrier *the Warhawk* sont du récit, sans règle (DSLF 127 l.7).

**Implémente :** [État calculé](../implemente.generated.md#4echassefaucons-de-chasse-et-leurs-dressages-hawks)

---

## Chasse noble (A Noble Pursuit)

**Source :** DSLF 128 l.3-35

Section descriptive : aucun Test, aucun prix, aucune table. Les nobles chassent à cheval, avec suite, rabatteurs ou chiens (DSLF 128 l.9) ; ils gèrent leurs chasses et leurs reproducteurs (DSLF 128 l.11).

> « Certainly, it is not done for food, as a good hunt costs more to host than the most lavish banquet. » — DSLF 128 l.9

*Impressing One's Peers* (DSLF 128 l.13-23) : chasses mondaines et chasses d'initiés, récit et décor. Les demigriffons et les griffons sont recherchés comme montures, sans règle de capture ni de dressage (DSLF 128 l.23, l.35) ; le dressage du demigriffon est chez *Aux Armes* : voir [AA : Combat Monté étendu et dressage](combat.md#aa--combat-monté-étendu-et-dressage).

Deux amorces d'aventure, sans valeur de jeu : *A Reckless Rampage*, une Manticore à reprendre vivante (DSLF 128 l.25-27), et *Abominable Endeavours*, une Stirland Abomination à rapporter ou à voler au zoo d'Altdorf (DSLF 128 l.29-33).

**Implémente :** [État calculé](../implemente.generated.md#4echassechasse-noble-a-noble-pursuit)

---

## Pavillons de chasse (Hunting Lodges)

**Source :** DSLF 129 l.3-25, DSLF 130 l.3-27

Section descriptive : ni prix de construction, ni entretien, ni règle de siège. Les pavillons sont au fond des terres sauvages et se défendent comme des forteresses (DSLF 129 l.5) :

> « They are often in areas beset by Orcs, Goblins, or Beastmen, and they need to be defended whether the lord of the manor is at home or not. » — DSLF 129 l.5

*A Place of Privacy* (DSLF 129 l.9-19) : lieux à l'écart du regard public, de politique et de rumeurs. Le personnel y est rare hors séjour (DSLF 129 l.19) :

> « Most hunting lodges though either close down completely while their owners are not present, or keep a small staff, perhaps only one family, to keep the place ticking over. » — DSLF 129 l.19

*Strange Times at the Lodge* (DSLF 129 l.21-25) : deux amorces d'aventure. La première porte la seule somme de la section :

> « The current bounty paid for Wyverns by the City Council of Bechafen is 60 GC, and reducing all the time. » — DSLF 129 l.23

La seconde est un chantier saboté par des Skavens de Middenheim (DSLF 129 l.25).

**Pavillon type** (DSLF 130 l.3-27), décor de lieu : palissade de bois et porte fortifiée, bâtiment principal à tour de pierre (DSLF 130 l.7-11) ; rez-de-chaussée, réserve de matériel de chasse, salon et bureau (DSLF 130 l.13-15) ; premier étage, quatre grandes chambres (DSLF 130 l.17-19) ; deuxième étage, serviteurs, gardes et autel de Taal (DSLF 130 l.21-23) ; troisième étage, observatoire accessible par la tour (DSLF 130 l.25-27).

**Implémente :** [État calculé](../implemente.generated.md#4echassepavillons-de-chasse-hunting-lodges)

---

## Garde-chasse et braconnier : les deux Carrières

**Source :** DSLF 131 l.3-91, DSLF 132 l.3-59, DSLF 132 l.79-83

Les deux Carrières complètes (Compétences, Talents et Possessions par Niveau) sont transcrites dans [`catalogue-carrieres.md`](catalogue-carrieres.md) § [DSLF 131] et § [DSLF 132]. Même liste de Races pour les deux (DSLF 131 l.5, DSLF 132 l.5) :

> « Dwarf, Halfling, Human, Wood Elf » — DSLF 131 l.5

| Carrière | Niveau 1 | Niveau 2 | Niveau 3 | Niveau 4 | Réf |
|---|---|---|---|---|---|
| Gamekeeper | Underkeeper – Brass 4 | Gamekeeper – Silver 1 | Head Gamekeeper – Silver 2 | Master Gamekeeper – Silver 4 | DSLF 131 l.27, l.33, l.43, l.55 |
| Poacher | Scrumper – Brass 2 | Poacher – Brass 4 | Master Poacher – Silver 1 | Champion Poacher – Silver 4 | DSLF 132 l.27, l.33, l.43, l.55 |

**Schémas de progression.** La lettre `h` de l'extraction tient la place du glyphe du premier Niveau : elle marque aussi le titre du Niveau 1 (DSLF 131 l.27, DSLF 132 l.27).

- Gamekeeper (DSLF 131 l.21-23) : BS, I et Int au Niveau 1 ; WS au Niveau 2 ; Ag au Niveau 3 ; WP au Niveau 4.
- Poacher (DSLF 132 l.21-23) : BS, Ag et Dex au Niveau 1 ; Int au Niveau 2 ; WS au Niveau 3 ; I au Niveau 4.

**Lien avec les bêtes de chasse.** *Animal Training (Any)*, la Compétence qui dresse chiens et faucons, vient au Niveau 3 des deux Carrières (DSLF 131 l.45, DSLF 132 l.45) ; le Master Poacher a parmi ses Possessions une bête de chasse :

> « **Trappings:** Hunting Hound or Hawk, Quality Weapon » — DSLF 132 l.53

Le texte ne dit pas laquelle ni avec quels dressages.

**Points de lecture.** La Classe n'est pas imprimée dans les deux fichiers (motif cherché dans DSLF 131-132 : Class). *Animal Care* (DSLF 131 l.29) et *Set Trap* (DSLF 132 l.29) sont en italique dans leur liste, sans explication au chapitre. La *Hunting Suit* du Niveau 2 (DSLF 131 l.41) ne porte pas le nom de l'objet *Hunter's Garb* (DSLF 125 l.7), et le livre ne les rapproche pas.

**Rapprochement VF.** Le livre de base a le Chasseur : voir [Classes, Carrières & Statut](carrieres.md). DSLF ne rapproche pas ses deux Carrières de celle-ci.

**Tâches du garde-chasse** (DSLF 131 l.69-81), récit sans règle : éliminer les nuisibles et avertir des menaces (DSLF 131 l.71), attirer et retenir le gibier (DSLF 131 l.73), guider les proies vers les chasseurs nobles (DSLF 131 l.75), tenir lieu d'officier de la loi (DSLF 131 l.81). *Looking for Adventure* : amorces de vie d'aventurier pour les deux Carrières, sans règle (DSLF 131 l.87-91, DSLF 132 l.79-83).

**Implémente :** [État calculé](../implemente.generated.md#4echassegarde-chasse-et-braconnier-les-deux-carrieres)

---

## Braconnage : tolérance, gangs et peines

**Source :** DSLF 132 l.61-77, DSLF 132 l.85-87, DSLF 122 l.9-11, DSLF 131 l.83-85

### Règle

#### Braconner › Ce que tu risques

**Toute bête appartient au maître des terres.** Chasser sans son accord, c'est braconner. (DSLF 121 l.7-9)

- **D'habitude** : un doigt coupé. (DSLF 132 l.87)
- **Un seigneur clément** : servir un temps Taal ou Rhya. (DSLF 132 l.87)
- **Un seigneur cruel** : il lâche ses chiens sur toi. (DSLF 132 l.87)
- **Près du Reikwald** : on te lâche la nuit, sans arme. Reviens, et tu es libre. (DSLF 132 l.87)

**Un lapin** passe souvent. **Un cerf** se paie cher. (DSLF 122 l.9-11)

Les voisins t'aident souvent, et un patrouilleur peut fermer les yeux contre un faisan. (DSLF 132 l.77)

### Preuves

**Peine** (DSLF 132 l.87), seule règle de sanction du chapitre :

> « Throughout the Old World the typical punishment for poaching is for the miscreant to lose a finger. More lenient lords may force a poacher to serve the cults of Taal or Rhya for a period of time. Crueller lords may set a poacher loose on their estate before turning the hounds on them. » — DSLF 132 l.87

> « In estates by the Reikwald it is seen as sporting to turn a poacher loose at night without weapons, if they can make it back to civilisation without being caught by Forest Goblins or Beastmen they are considered to have earned their reprieve. » — DSLF 132 l.87

La durée du service au culte n'est pas chiffrée. Aucun Test du livre ne règle le risque d'être pris.

**La proie change le risque** (DSLF 122 l.9-11) :

> « Most noble estates have no interest in rabbits, so a poacher can often get away with taking a brace. » — DSLF 122 l.9

> « Deer are a noble quarry, and killing one of these illegally can result in harsh punishment. » — DSLF 122 l.11

**Complicité locale** (DSLF 132 l.65-77) : voisins complices, prises partagées, agents qui ferment les yeux :

> « The locals are apt to stick together and even some of the roadwardens and other officials will turn a blind eye for a brace of pheasant or a cut of venison. » — DSLF 132 l.77

**Gardes et braconniers** (DSLF 131 l.85) : entente tacite, ou guerre où le garde-chasse tire pour tuer et pose des pièges.

**Bandes de braconniers** (DSLF 132 l.73-77) : un braconnier ambitieux organise un réseau de villages et vit du travail d'autrui (DSLF 132 l.75). Le passage n'a pas de règle et ne renvoie pas au gang du chapitre IV : voir [Fonder et agrandir un gang](crime-organise.md#fonder-et-agrandir-un-gang-assemble-the-gang-build-gang).

**Rapprochements.** Le livre de base cite une peine plus lourde, l'amputation de deux doigts, parmi les plus répandues (LDB 08 l.3488) :

« L'amputation de deux doigts est l'une des peines les plus répandues appliquée à un chasseur surpris en train de braconner. » (LDB 08 l.3488)

*Mort sur le Reik Compagnon* évoque le braconnage du faisan, du cerf ou du sanglier sur les domaines protégés, sans peine chiffrée (MSRC 09 l.110). Le chapitre des lois de DSLF ne nomme pas le braconnage (motif cherché dans DSLF 081-100 : poach) ; ses peines par type de crime sont dans [`catalogue-divers.md`](catalogue-divers.md) § [DSLF 90].

**Lecture du jeu**, maison et révisable (#7466). « Braconner » est une Activité entre deux aventures, là où un Guet veille (`braconner`, `src/data/activities.json`) : trois Tests de chasse au plus, sur des terres gardées qui offrent partout le petit gibier et le gibier noble, petit cerf, grand cerf et sanglier (`gibier.noble`, `src/data/trappings.json`), celui-ci plus facile d'un cran. Une prise est un délit, Mineur au petit gibier, Grave au gibier noble ; un garde-chasse peut passer après chaque Test (`ronde-du-garde-chasse`, `src/data/tables.json`), et le chasseur peut rentrer avant le suivant. Pris pour un délit Grave, il subit une des quatre peines de DSLF 132 l.87 (`peine-du-braconnier`), le service au culte durant trente jours ; pour un délit Mineur, il est seulement chassé des terres (DSLF 122 l.9). Un noble est relâché. Rentré sans avoir été vu, il n'en répond plus. La prise n'est pas confisquée. Les deux doigts de LDB 08 l.3488 ne se jouent pas : la peine est celle de DSLF, chapitre de la chasse.

**Implémente :** [État calculé](../implemente.generated.md#4echassebraconnage-tolerance-gangs-et-peines)
