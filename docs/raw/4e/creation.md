# Atlas RAW — Création de Personnage

> Référentiel autosuffisant des règles WFRP4 (RAW). Chaque règle cite `LDB NN l.X` (source = dernier recours). Voir [`sources.md`](../sources.md), [`00-index.md`](00-index.md).
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

Ce fichier couvre le **processus complet de création de Personnage** (étapes 1 à 9 du LDB 04/05) avec toutes les tables verbatim. Il renvoie à [`carrieres.md`](carrieres.md) pour le contenu des Carrières (schémas, compétences/talents par niveau), à [`competences.md`](competences.md) et [`talents.md`](talents.md) pour leurs définitions, et à [`avancement.md`](avancement.md) pour la dépense des PX bonus obtenus à la création.

---

## Sommaire

- [Résumé des 9 étapes](#résumé-des-9-étapes)
- [Étape 1 — Race (Espèce)](#étape-1--race-espèce)
- [Étape 2 — Classe et Carrière](#étape-2--classe-et-carrière)
- [Étape 3 — Attributs (Caractéristiques, Blessures, Destin/Résilience, Mouvement)](#étape-3--attributs)
- [Étape 4 — Compétences et Talents](#étape-4--compétences-et-talents)
- [Étape 5 — Possessions de départ](#étape-5--possessions-de-départ)
- [Étape 6 — Détails supplémentaires (âge, taille, yeux, cheveux, ambitions)](#étape-6--détails-supplémentaires)
- [Étape 7 — Groupe](#étape-7--groupe)
- [Étape 8 — Insuffler la Vie](#étape-8--insuffler-la-vie)
- [Étape 9 — Progression (dépense des PX bonus)](#étape-9--progression)
- [Noms nains — noms de clan](#noms-nains--noms-de-clan)
- [Noms gnomes — prénoms, clans et pseudonymes](#noms-gnomes--prénoms-clans-et-pseudonymes)
- [Noms ogres — nom traditionnel ou reiklander](#noms-ogres--nom-traditionnel-ou-reiklander)
- [Supplément Middenheim — 3 origines humaines](#supplément-middenheim--3-origines-humaines)
- [Supplément ADE I — Nouvelles Carrières de départ](#supplément-ade-i--nouvelles-carrières-de-départ)
- [Suppléments AA et VDM — Seconds jets de Carrière](#suppléments-aa-et-vdm--seconds-jets-de-carrière)
- [Option 100 Points (création par points)](#option-100-points)
- [Caractères, liens et emplois tirés au sort (GMB, GMI)](#caractères-liens-et-emplois-tirés-au-sort-gmb-gmi)
- [Destinées d'exemple (GMB)](#destinées-dexemple-gmb)
- [Prétirés officiels — fiches imprimées](#prétirés-officiels--fiches-imprimées)
- [Les Humains](#les-humains)
- [Les Nains](#les-nains)
- [Les Halflings](#les-halflings)
- [Les Hauts Elfes](#les-hauts-elfes)
- [Les Elfes sylvains](#les-elfes-sylvains)
- [Les Gnomes](#les-gnomes)
- [Les Ogres](#les-ogres)
- [Être un Haut Elfe — HEPG 16 à 20](#être-un-haut-elfe--hepg-16-à-20)
- [Danse de l'épée — HEPG 30](#danse-de-lépée--hepg-30)
- [Origines des Hauts Elfes — HEPG 21 à 25](#origines-des-hauts-elfes--hepg-21-à-25)
- [Origines naines — DPG 17, DPG 19, DPG 20](#origines-naines--dpg-17-dpg-19-dpg-20)
- [Origines du Nordland — Salzenmund 73](#origines-du-nordland--salzenmund-73)
- [Jouer un Skink — Lustria 55, 62, 67](#jouer-un-skink--lustria-55-62-67)
- [Sources RAW](#sources-raw)
- [Voir aussi](#voir-aussi)
- [Implémenté](#implémenté)

---

## Résumé des 9 étapes


> « Suivez les neuf étapes suivantes pour créer votre Personnage. »
> — LDB 04 l.63-82

| # | Étape | PX bonus possibles |
|---|-------|--------------------|
| 1 | Race | +20 PX (résultat aléatoire conservé) |
| 2 | Classe et Carrière | +50 PX (1er jet accepté) ou +25 PX (1 des 3 jets) |
| 3 | Attributs | +50 PX (2d10 gardés tels quels) ou +25 PX (réassignés) |
| 4 | Compétences et Talents | — (choix dans la liste Race + Carrière N1) |
| 5 | Possessions | — |
| 6 | Détails supplémentaires | — |
| 7 | Groupe | — |
| 8 | Insuffler la vie | — |
| 9 | Progression (dépense PX bonus) | — |

**Sources RAW :** `LDB 04 l.56-82`

---

## Étape 1 — Race (Espèce)

### Règle

#### 1. Race › Choisir ou tirer sa Race

Choisis ta Race, ou lance 1d100 sur la table. Garder le premier jet donne **+20 PX**. (LDB 04 l.91)

| 1d100 | Race |
|---|---|
| 01–90 | Humain |
| 91–94 | Halfling |
| 95–98 | Nain |
| 99 | Haut elfe |
| 00 | Elfe sylvain |

(LDB 04 l.95-101)

Si tu veux que les **gnomes** soient jouables, la table devient : (NADJ 14 l.64)

| 1d100 | Race |
|---|---|
| 01–89 | Humain |
| 90–93 | Halfling |
| 94–97 | Nain |
| 98 | Gnome |
| 99 | Haut elfe |
| 00 | Elfe sylvain |

(NADJ 14 l.68-75)

Si tu veux que les **ogres** soient jouables, la table devient : (ADE II 02 l.110)

| 1d100 | Race |
|---|---|
| 01–89 | Humain |
| 90–93 | Halfling |
| 94–97 | Nain |
| 98 | Ogre |
| 99 | Haut elfe |
| 00 | Elfe sylvain |

(ADE II 02 l.114-121)

### Preuves




> « Votre Personnage sera un humain, un nain, un halfling, un haut elfe ou un elfe sylvain. Sinon, vous pouvez lancer un d100, consulter le Tableau des Races aléatoires, et gagner 20 PX si vous acceptez le premier résultat. »
> — LDB 04 l.91

### Tableau des Races aléatoires (verbatim)

`LDB 04 l.95-101`

| 1d100 | Race |
|-------|------|
| 01–90 | Humain |
| 91–94 | Halfling |
| 95–98 | Nain |
| 99 | Haut Elfe |
| 00 | Elfe Sylvain |

### Tableau des Races aléatoires avec le Gnome (verbatim)

`NADJ 14 l.66-75` (folio 87) — race jouable sous la règle optionnelle `creation-gnome-jouable` (`NADJ 14 l.5`).

| 1D100 | Race |
|-------|------|
| 01-89 | Humain |
| 90-93 | Halfling |
| 94-97 | Nain |
| 98 | Gnome |
| 99 | Haut elfe |
| 00 | Elfe sylvain |

### Tableau des Races aléatoires avec l'Ogre

`ADE II 02 l.112-121` (folio 18) — race jouable sous la règle optionnelle `creation-ogre-jouable` (`ADE II 02 l.110`).
La VF imprime la seule colonne Race (Humain, Halfling, Nain, Ogre, Haut elfe, Elfe sylvain) : la colonne 1d100
est perdue. Bornes prises à la VO, nombres seuls (`Archives of the Empire - Vol II/04 - Grabbing a Bite- Ogre
Player Characters.md` l.94-97) : 01-89 / 90-93 / 94-97 / 98 / 99 / 00.

### Table maison avec le Gnome et l'Ogre

Aucun livre n'imprime la table des deux races. Valeur `maison` (`src/data/especes-aleatoires.json ›
races-gnome-et-ogre`) : NADJ 14 l.70 et la VO d’ADE II (« Grabbing a Bite », l.95) ôtent chacun 1 valeur à la seule plage Humain
(LDB 04 l.97 : 01-90 → 01-89) pour leur race ; Halfling et Nain gardent 4 valeurs chacun et se décalent. Avec
les deux races, Humain cède 2 valeurs : 01-88 Humain / 89-92 Halfling / 93-96 Nain / 97 Gnome / 98 Ogre /
99 Haut elfe / 00 Elfe sylvain.

Une rangée désigne une race : le joueur y choisit l'espèce (variante régionale, clan) et garde les +20 PX
(`LDB 04 l.91` ; `ADE I 02 l.257`).

**Bonus PX :** +20 PX si le résultat aléatoire est conservé. `LDB 04 l.91`

---

## Étape 2 — Classe et Carrière

### Règle

#### 2. Carrière › Choisir ou tirer sa Carrière

Choisis une Carrière ouverte à ta Race, ou lance 1d100 sur la table de ta Race : (LDB 05 l.208, LDB 05 l.312)

1. Tu gardes le premier jet : **+50 PX**. (LDB 05 l.210)
1. Sinon, lance deux fois de plus et garde l'un des trois résultats : **+25 PX**. (LDB 05 l.211)
1. Sinon, choisis, ou relance autant que tu veux, sans PX. (LDB 05 l.212)

La table à tirer est à la page de ta Race. (LDB 05 l.210)

Tu commences au premier niveau de ta Carrière. (LDB 05 l.535)

Une Carrière fermée à ta Race reste possible si le MJ est d'accord. (LDB 05 l.316) <!-- option: Une Carrière fermée à ta Race -->

Un Sorcier choisit entre la Carrière du livre de base et celle de son Collège. (VDM 03 l.11)

### Preuves




> « Lancez 1d100 sur le Tableau des Classes et Carrières aléatoires. Si le résultat vous satisfait, conservez-le et gagnez +50 PX. Sinon, faites deux lancers de plus (total 3 choix) ; si l'un convient, gagnez +25 PX. Sinon, choisissez librement sans bonus. »
> — LDB 05 l.210-212

### Tableau des Classes et Carrières aléatoires (verbatim)

`LDB 05 l.213-349`

| Classe | Carrière | Humain | Nain | Halfling | Haut Elfe | Elfe Sylvain |
|--------|----------|--------|------|----------|-----------|--------------|
| CITADINS | Agitateur | 01 | 01–02 | 01–02 | — | — |
| CITADINS | Artisan | 02–03 | 03–08 | 03–07 | 01–03 | 01–05 |
| CITADINS | Bourgeois | 04–06 | 09–14 | 08–10 | 04–05 | — |
| CITADINS | Enquêteur | 07 | 15–16 | 11–12 | 06–07 | — |
| CITADINS | Marchand | 08 | 17–20 | 13–16 | 08–12 | — |
| CITADINS | Mendiant | 09–10 | 21 | 17–20 | — | — |
| CITADINS | Milicien | 11 | 22–24 | 21–22 | 13 | — |
| CITADINS | Ratier | 12–13 | 25 | 23–25 | — | — |
| COURTISANS | Artiste | 14 | 26 | 26–27 | 14 | 06–09 |
| COURTISANS | Conseiller | 15 | 27–28 | 28 | 15–16 | 10–13 |
| COURTISANS | Duelliste | 16 | 29 | — | 17–18 | — |
| COURTISANS | Émissaire | 17 | 30–31 | 29 | 19–21 | 14–20 |
| COURTISANS | Espion | 18 | 32 | 30 | 22–24 | 21–24 |
| COURTISANS | Intendant | 19 | 33–34 | 31–32 | 25–26 | — |
| COURTISANS | Noble | 20 | 35 | — | 27–29 | 25–30 |
| COURTISANS | Serviteur | 21–23 | 36 | 33–38 | — | — |
| GUERRIERS | Cavalier | 24–25 | — | — | 30–33 | 31–35 |
| GUERRIERS | Chevalier | 26 | — | — | 34 | 36–37 |
| GUERRIERS | Garde | 27–28 | 37–39 | 39–40 | 35–36 | 38–39 |
| GUERRIERS | Gladiateur | 29 | 40–42 | 41 | 37–38 | 40–41 |
| GUERRIERS | Prêtre Guerrier | 30 | — | — | — | — |
| GUERRIERS | Soldat | 31–34 | 43–45 | 42–44 | 39–40 | 42–45 |
| GUERRIERS | Spadassin | 35 | 46–48 | — | 41 | — |
| GUERRIERS | Tueur | — | 49–52 | — | — | — |
| ITINÉRANTS | Chasseur de primes | 36 | 53–56 | 45 | 42–44 | 46–47 |
| ITINÉRANTS | Cocher | 37 | 57 | 46–47 | — | — |
| ITINÉRANTS | Colporteur | 38 | 58–59 | 48–49 | — | — |
| ITINÉRANTS | Flagellant | 39–40 | — | — | — | — |
| ITINÉRANTS | Messager | 41 | 60–61 | 50–51 | 45 | 48–50 |
| ITINÉRANTS | Patrouilleur routier | 42 | — | 52 | — | — |
| ITINÉRANTS | Répurgateur | 43 | — | — | — | — |
| ITINÉRANTS | Saltimbanque | 44–45 | 62–63 | 53–55 | 46–48 | 51–55 |
| LETTRÉS | Apothicaire | 46 | 64 | 56 | 49–50 | — |
| LETTRÉS | Érudit | 47–48 | 65–66 | 57–58 | 51–54 | 56 |
| LETTRÉS | Ingénieur | 49 | 67–69 | 59 | — | — |
| LETTRÉS | Juriste | 50 | 70–71 | 60–61 | 55–58 | — |
| LETTRÉS | Médecin | 51 | 72 | 62–63 | 59–60 | — |
| LETTRÉS | Nonne | 52–53 | — | — | — | — |
| LETTRÉS | Prêtre | 54–58 | — | — | — | — |
| LETTRÉS | Sorcier | 59 | — | — | 61–64 | 57–60 |
| RIVERAINS | Batelier | 60–61 | 73–74 | 64 | 65 | — |
| RIVERAINS | Contrebandier | 62 | 75–76 | 65–68 | 66 | — |
| RIVERAINS | Débardeur | 63–64 | 77–78 | 69–71 | — | — |
| RIVERAINS | Femme du fleuve | 65–67 | 79–80 | 72–74 | — | — |
| RIVERAINS | Marin | 68–69 | 81 | 75 | 67–81 | — |
| RIVERAINS | Naufrageur | 70 | 82 | — | — | 61 |
| RIVERAINS | Nautonier | 71 | 83 | 76 | — | — |
| RIVERAINS | Patrouilleur fluvial | 72–73 | — | 77 | — | — |
| ROUBLARDS | Charlatan | 74 | — | 78 | 82–84 | — |
| ROUBLARDS | Entremetteur | 75–76 | — | 79–81 | 85–86 | — |
| ROUBLARDS | Hors-la-loi | 77–80 | 84–86 | 82 | 87–89 | 62–67 |
| ROUBLARDS | Pilleur de tombes | 81 | — | 83 | — | — |
| ROUBLARDS | Rançonneur | 82 | 87 | 84 | — | — |
| ROUBLARDS | Receleur | 83 | 88 | 85 | — | — |
| ROUBLARDS | Sorcier dissident | 84 | — | — | — | — |
| ROUBLARDS | Voleur | 85–87 | 89 | 86–89 | — | — |
| RURAUX | Bailli | 88 | 90–91 | 90 | — | — |
| RURAUX | Chasseur | 89–90 | 92–93 | 91–92 | 90–92 | 68–77 |
| RURAUX | Éclaireur | 91 | 94 | 93 | 93–98 | 78–88 |
| RURAUX | Herboriste | 92 | — | 94–96 | 99–00 | 89–95 |
| RURAUX | Mineur | 93 | 95–99 | 97 | — | — |
| RURAUX | Mystique | 94 | — | — | — | 96–00 |
| RURAUX | Sorcier de village | 95 | — | — | — | — |
| RURAUX | Villageois | 96–00 | 00 | 98–00 | — | — |

**Note :** Un résultat de Race ou de Carrière non disponible (—) : relancer ou choisir librement avec accord du MJ. `LDB 05 l.309-363`

### Classes — description courte

`LDB 05 l.253-357`

- **Citadins** : citoyens respectueux des lois, classe moyenne. Carrières : Agitateur, Artisan, Bourgeois, Enquêteur, Marchand, Mendiant, Milicien, Ratier.
- **Courtisans** : dirigeants et leurs serviteurs spécialisés, statut plus élevé. Carrières : Artiste, Conseiller, Duelliste, Espion, Intendant, Émissaire, Noble, Serviteur.
- **Guerriers** : combattants qualifiés, milieux variés. Carrières : Cavalier, Chevalier, Garde, Gladiateur, Prêtre Guerrier, Spadassin, Soldat, Tueur.
- **Itinérants** : vie sur les routes, majoritairement classe inférieure. Carrières : Chasseur de primes, Cocher, Colporteur, Flagellant, Messager, Patrouilleur routier, Répurgateur, Saltimbanque.
- **Lettrés** : érudits, souvent seuls à savoir lire et écrire. Carrières : Apothicaire, Érudit, Ingénieur, Juriste, Médecin, Nonne, Prêtre, Sorcier.
- **Riverains** : vie sur les rivières et voies navigables, classe inférieure. Carrières : Batelier, Contrebandier, Débardeur, Femme du fleuve, Marin, Naufrageur, Nautonier, Patrouilleur fluvial.
- **Roublards** : activités illégales ou peu recommandables, classe inférieure. Carrières : Charlatan, Entremetteur, Hors-la-loi, Pilleur de tombes, Rançonneur, Receleur, Sorcier dissident, Voleur.
- **Ruraux** : fermes, villages et campagnes, classe inférieure. Carrières : Bailli, Chasseur, Éclaireur, Herboriste, Mineur, Mystique, Sorcier de village, Villageois.

---

## Étape 3 — Attributs

### Règle

#### 3. Caractéristiques › Tirer ses Caractéristiques

1. Lance 2d10 pour chacune des dix Caractéristiques. Garde les résultats dans l'ordre et ajoute le bonus de ta Race : **+50 PX**. (LDB 05 l.337)
1. Sinon, répartis tes dix résultats entre les Caractéristiques, puis ajoute les bonus : **+25 PX**. (LDB 05 l.339)
1. Sinon, relance et répartis, ou oublie les dés et répartis **100 points**, de 4 à 18 par Caractéristique. Ajoute les bonus. Aucun PX. (LDB 05 l.341)

Ajoute ensuite **5 Augmentations** (+1 chacune), réparties comme tu veux entre les trois Caractéristiques du premier niveau de ta Carrière. (LDB 05 l.459, LDB 05 l.463)

#### 3. Caractéristiques › Bonus de Race

| À ajouter aux 2d10 | Humain | Nain | Halfling | Elfe |
|---|---|---|---|---|
| Capacité de Combat | 20 | 30 | 10 | 30 |
| Capacité de Tir | 20 | 20 | 30 | 30 |
| Force | 20 | 20 | 10 | 20 |
| Endurance | 20 | 30 | 20 | 20 |
| Initiative | 20 | 20 | 20 | 40 |
| Agilité | 20 | 10 | 20 | 30 |
| Dextérité | 20 | 30 | 30 | 30 |
| Intelligence | 20 | 20 | 20 | 30 |
| Force Mentale | 20 | 40 | 30 | 30 |
| Sociabilité | 20 | 10 | 30 | 20 |

(LDB 05 l.353-364)

- **Gnome** : CC 20, CT 10, F 10, E 15, I 30, Ag 30, Dex 30, Int 30, FM 40, Soc 15. (NADJ 15 l.17-28)
- **Ogre** : CC 20, CT 10, F 35, E 35, I 0, Ag 15, Dex 10, Int 10, FM 20, Soc 10. (ADE II 02 l.221-232)

#### 3. Caractéristiques › À quoi sert chaque Caractéristique

| Caractéristique | Elle sert à |
|---|---|
| Capacité de Combat (CC) | se battre au Corps à corps, armé ou à mains nues |
| Capacité de Tir (CT) | tirer et lancer |
| Force (F) | faire des Dégâts au Corps à corps, soulever, nager, escalader |
| Endurance (E) | encaisser les Dégâts, résister au poison et aux conditions difficiles |
| Initiative (I) | réagir vite, agir tôt dans le combat, percevoir, avoir de l'intuition |
| Agilité (Ag) | courir, monter à cheval, se cacher, esquiver |
| Dextérité (Dex) | les gestes délicats : jouer d'un instrument, fabriquer, faire les poches |
| Intelligence (Int) | savoir, évaluer, soigner, lancer des Sorts |
| Force Mentale (FM) | résister à la peur, à la terreur et aux influences, se concentrer |
| Sociabilité (Soc) | parler, commander, convaincre, prier |

(LDB 05 l.343-402)

Le **Bonus** d'une Caractéristique est son chiffre des dizaines : Force 39 donne un Bonus de Force de 3. (LDB 05 l.406, LDB 05 l.408)

La moyenne humaine est de 30. (LDB 05 l.331)

#### 3. Caractéristiques › Points de Blessure

**Bonus de Force + 2 × Bonus d'Endurance + Bonus de Force Mentale.** (LDB 05 l.365, LDB 05 l.416)

Un halfling ne compte pas son Bonus de Force : il est Petit. (LDB 05 l.365, LDB 05 l.418)

- Un gnome ne compte pas son Bonus de Force. (NADJ 15 l.29)
- Un ogre double le total. (ADE II 02 l.233)

#### 3. Caractéristiques › Destin et Chance

Prends les valeurs de ta Race, puis répartis ses points supplémentaires comme tu veux entre Destin et Résilience. (LDB 05 l.426)

| Race | Destin | Résilience | À répartir |
|---|---|---|---|
| Humain | 2 | 1 | 3 |
| Nain | 0 | 2 | 2 |
| Halfling | 0 | 2 | 3 |
| Elfe | 0 | 0 | 2 |

(LDB 05 l.353-368)

- **Gnome** : Destin 2, Résilience 0, 2 à répartir. (NADJ 15 l.30-32) <!-- 4e -->
- **Ogre** : Destin 0, Résilience 3, 1 à répartir. (ADE II 02 l.234-236) <!-- 4e -->

Ta **Chance** de départ est égale à ton Destin, ta **Détermination** à ta Résilience. (LDB 05 l.430)

#### 3. Caractéristiques › Motivation

Choisis un mot ou une phrase qui dit ce qui fait avancer ton Personnage : « Protéger les faibles », « Amateur de sensations fortes », « Perfectionniste ». Agir selon ta Motivation te rend des Points de Détermination. (LDB 05 l.434, LDB 05 l.436, LDB 05 l.438, LDB 05 l.443)

Tu peux la choisir plus tard. (LDB 05 l.445)

#### 3. Caractéristiques › Mouvement

Humain 4, nain 3, halfling 3, elfe 5. (LDB 05 l.369)

- **Gnome** 3. (NADJ 15 l.33)
- **Ogre** 6. (ADE II 02 l.237)

| Mouvement | Marche, en mètres | Charge, en mètres |
|---|---|---|
| 3 | 6 | 12 |
| 4 | 8 | 16 |
| 5 | 10 | 20 |

(LDB 05 l.451-455)

Sur une grille, le Mouvement est le nombre de cases par Round. En voyage, c'est le nombre de kilomètres par heure. (LDB 05 l.449)

#### 3. Caractéristiques › Signe astrologique <!-- option: Signe astrologique -->

Après les Caractéristiques, lance 1d100 pour savoir sous quel signe tu es né, et applique son effet. Garder le jet donne **+25 PX** ; choisir son signe ne donne rien. (ADE II 03 l.34, ADE II 03 l.36, ADE II 03 l.38)

| 1d100 | Signe | Effet |
|---|---|---|
| 01–05 | Wymund l'Anachorète | +2 Sociabilité, +2 Initiative, −3 Intelligence |
| 06–10 | La Grande Croix | +2 Force, +2 Force Mentale, −3 Initiative |
| 11–15 | Le Trait du Peintre | +2 Capacité de Tir, +2 Agilité, −3 Capacité de Combat |
| 16–20 | Gnuthus le Buffle | +2 Endurance, +2 Force Mentale, −3 Intelligence |
| 21–25 | Dragomas le Dragon | +2 Force Mentale, +2 Sociabilité, −3 Dextérité |
| 26–30 | Le Crépuscule | +2 Intelligence, +2 Initiative, −3 Force Mentale |
| 31–35 | Le Fourreau de Grungni | +2 Capacité de Combat, +2 Force Mentale, −3 Sociabilité |
| 36–40 | Mammit le Sage | +2 Initiative, +2 Intelligence, −3 Sociabilité |
| 41–45 | Mummit le Fou | Un niveau du Talent Chanceux, −3 Force Mentale |
| 46–50 | Les Deux Bœufs | Un niveau du Talent Maître artisan, −3 Intelligence |
| 51–55 | Le Danseur | Un niveau du Talent Ferveur ardente, −3 Initiative |
| 56–60 | Le Tambour | Un niveau du Talent Noctambule, −3 Force Mentale |
| 61–65 | Le Flûtiste | +2 Sociabilité, +2 Dextérité, −3 Capacité de Combat |
| 66–70 | Vobist le Pâle | Un niveau du Talent Sixième sens, −3 Initiative |
| 71–75 | La Charrette Brisée | Un niveau du Talent Résistance (Maladie), −3 Force Mentale |
| 76–80 | La Chèvre Sauvage | Un niveau du Talent Affinité avec les animaux, −3 Endurance |
| 81–85 | Le Chaudron de Rhya | Un niveau du Talent Volonté de fer, −3 Agilité |
| 86–90 | Cackelfax le Coq | Un niveau du Talent Négociateur, −3 Sociabilité |
| 91–95 | La Scie à Os | +2 Intelligence, +2 Sociabilité, −3 Capacité de Combat |
| 96–00 | L'Étoile du Sorcier | Lance 1d10. 1–3 : un niveau du Talent Sixième sens ; 4–6 : un niveau du Talent Seconde vue, −3 Force ; 7–9 : un niveau du Talent Magie mineure, −3 Force ; 10 : un niveau du Talent Sorcier !, −5 Force |

(ADE II 03 l.42-63)

Pour cerner le caractère du Personnage, sans effet de jeu, relance pour son **ascendant**, l'image qu'il donne aux autres, puis une fois par **demeure** : ses émotions, ses épreuves, sa pensée, ses amours, son argent. (ADE II 03 l.492, ADE II 03 l.496, ADE II 03 l.504-514)

### Preuves




### Détermination des Caractéristiques

> « Lancez 2d10 pour chacune de vos dix Caractéristiques et notez les résultats. »
> — LDB 05 l.337

Trois options, dans l'ordre :

1. **Garder** les 10 résultats tels quels → ajouter les bonus de profil → noter → **+50 PX**. `LDB 05 l.337`
2. **Réassigner** les 10 résultats (changer de Caractéristique, garder les dés) → **+25 PX**. `LDB 05 l.339`
3. **Relancer** ou ignorer les dés → **0 PX**. Option : répartir 100 Points (min 4, max 18 par Caractéristique, avant ajout des bonus). `LDB 05 l.341`

### Tableau des Attributs — profils d'espèce (verbatim)

`LDB 05 l.351-413`

| Attribut | Humain | Nain | Halfling | Elfe (Haut + Sylvain) |
|----------|--------|------|----------|-----------------------|
| Capacité de Combat (CC) | 2d10+20 | 2d10+30 | 2d10+10 | 2d10+30 |
| Capacité de Tir (CT) | 2d10+20 | 2d10+20 | 2d10+30 | 2d10+30 |
| Force (F) | 2d10+20 | 2d10+20 | 2d10+10 | 2d10+20 |
| Endurance (E) | 2d10+20 | 2d10+30 | 2d10+20 | 2d10+20 |
| Initiative (I) | 2d10+20 | 2d10+20 | 2d10+20 | 2d10+40 |
| Agilité (Ag) | 2d10+20 | 2d10+10 | 2d10+20 | 2d10+30 |
| Dextérité (Dex) | 2d10+20 | 2d10+30 | 2d10+30 | 2d10+30 |
| Intelligence (Int) | 2d10+20 | 2d10+20 | 2d10+20 | 2d10+30 |
| Force Mentale (FM) | 2d10+20 | 2d10+40 | 2d10+30 | 2d10+30 |
| Sociabilité (Soc) | 2d10+20 | 2d10+10 | 2d10+30 | 2d10+20 |
| Points de Blessures | BF+(2×BE)+BFM | BF+(2×BE)+BFM | (2×BE)+BFM | BF+(2×BE)+BFM |
| Points de Destin | 2 | 0 | 0 | — (voir p. 0) |
| Résilience | 1 | 2 | 2 | — (voir p. 0) |
| Points supplémentaires | 3 | 2 | 3 | — (voir p. 2) |
| Mouvement (M) | 4 | 3 | 3 | — (voir p. 5) |

**Note :** Les Hauts Elfes et Elfes Sylvains partagent le même profil de Caractéristiques (colonne Elfe). Les valeurs de Destin, Résilience et Mouvement des elfes sont renvoyées aux pages correspondantes du LDB car non imprimées dans ce tableau.

**Blessures (B) :** `BF + (2 × BE) + BFM` ; les halflings ont automatiquement le Talent **Petit** et débutent avec moins de Points de Blessure. `LDB 05 l.418`

**Bonus de Caractéristique (BC) :** premier chiffre de la dizaine. Exemple : F 39 → BF 3. `LDB 05 l.406-444`

### Destin et Résilience

> « Vous commencez avec une valeur de base pour le Destin et la Résilience, puis vous disposez d'un nombre de Points supplémentaires à répartir entre ces Attributs comme bon vous semble. »
> — LDB 05 l.426-458

- **Chance de départ** = valeur de Destin. **Détermination de départ** = valeur de Résilience. `LDB 05 l.430`
- **Motivation** : un mot ou une phrase résumant ce pour quoi le Personnage vit. Utilisée pour regagner des Points de Détermination. `LDB 05 l.433-476`

### Mouvement

| M | Marche | Charge |
|---|--------|--------|
| 3 | 6 | 12 |
| 4 | 8 | 16 |
| 5 | 10 | 20 |

`LDB 05 l.451-485` — voir [`deplacement.md`](deplacement.md) pour l'usage en jeu.

### Augmentations de Caractéristique gratuites (à la création)

> « Consultez votre Carrière au **Chapitre 3 : Classes et Carrières**. Recherchez dans le Schéma de progression les trois Caractéristiques marquées […] sans bordure bronze, argent ou or. Vous pouvez répartir comme bon vous semble un total de 5 Augmentations entre les Caractéristiques […] »
> — LDB 05 l.459

`LDB 05 l.459-463` — les 5 Augmentations initiales s'ajoutent à la valeur après tirage 2d10+bonus.

### Signe astral (ADE II)

> « Lancez 1d100 et consultez le *Tableau des Signes astrologiques* ci-dessous pour savoir sous quel signe votre Personnage est né. Si vous vous en tenez à ce résultat aléatoire, vous gagnez 25 PX. »
> — ADE II 03 l.36

- **Tableau** — `ADE II 03 l.42-63` : vingt rangées imprimées de 5 valeurs, chacune un signe et ses Effets, appliqués aux Attributs de départ (`ADE II 03 l.38`).
- **L'Étoile du Sorcier (96-00)** — sa colonne Effets ordonne « Lancez un 1d10 » et en tire quatre effets (`ADE II 03 l.63`). Le sous-tirage tient aux Effets, donc au seul signe de naissance.
- **Ascendant** — « Réalisez un second jet sur le *Tableau des Signes astrologiques* p. 39 pour trouver votre signe ascendant. » (`ADE II 03 l.496`)
- **Demeures célestes** — « Réalisez un lancer pour chaque demeure sur le *Tableau des Signes astrologiques*, et interprétez le résultat comme bon vous semble. » (`ADE II 03 l.514`) ; les cinq demeures, `ADE II 03 l.502-512`.
- Ces deux étapes sont facultatives et sans effet de jeu (`ADE II 03 l.490-492`).

---

## Étape 4 — Compétences et Talents

### Règle

#### 4. Compétences et Talents › Compétences et Talents de ta Race

Dans la liste de ta Race, prends **trois Compétences à +5** et **trois autres à +3**. (LDB 05 l.484)

Prends tous ses Talents. Quand la liste donne un choix, prends-en un ; quand elle dit « aléatoire », tire-le. (LDB 05 l.484)

Tout le monde parle le reikspiel, sans prendre la Compétence. (LDB 05 l.484)

#### 4. Compétences et Talents › Compétences et Talent de ta Carrière

Répartis **40 Augmentations** entre les huit Compétences du premier niveau, 10 au plus dans chacune. Cette limite ne compte pas les Augmentations de ta Race. (LDB 05 l.535, LDB 05 l.539)

Prends **un seul** des quatre Talents du premier niveau. (LDB 05 l.535)

Quand une Carrière a dix Compétences au premier niveau, tu en montes huit au choix. (AA 02 l.132, AA 02 l.134) <!-- 4e -->

#### 4. Compétences et Talents › Calculer une Compétence

**Caractéristique + Augmentations.** Force 38 et 8 Augmentations d'Escalade donnent Escalade 46. (LDB 05 l.480)

Une Compétence **de Base** s'utilise sans Augmentation. Une Compétence **Avancée** demande au moins une Augmentation. (LDB 05 l.473)

Certains Talents se prennent plusieurs fois : note combien. (LDB 05 l.475)

#### 4. Compétences et Talents › Talents aléatoires

Si tu as déjà le Talent tiré, relance. (LDB 05 l.484)

Table : talentsAleatoires/talents-aleatoires

### Preuves




### Compétences et Talents liés à la Race

> « Vous pouvez sélectionner 3 Compétences auxquelles ajouter 5 Augmentations à chacune, et 3 Compétences auxquelles ajouter 3 Augmentations à chacune. »
> — LDB 05 l.484

`LDB 05 l.483-553`

#### Humains (Reiklanders)
**Compétences :** Calme, Charme, Commandement, Corps à corps (Base), Évaluation, Langue (bretonnien), Langue (wastelander), Marchandage, Projectiles (Arc), Ragot, Savoir (Reikland), Soin aux animaux.
**Talents :** Affable *ou* Perspicace, Destinée, 3 Talents aléatoires.

#### Nains
**Compétences :** Calme, Corps à corps (Base), Divertissement (Narration), Évaluation, Intimidation, Langue (khazalid), Métier (un au choix), Résistance, Résistance à l'alcool, Savoir (Géologie), Savoir (Métallurgie), Savoir (Nains).
**Talents :** Costaud, Déterminé *ou* Obstiné, Lire/Écrire *ou* Impitoyable, Résistance à la Magie, Vision nocturne.

#### Halflings
**Compétences :** Charme, Discrétion (au choix), Escamotage, Esquive, Intuition, Langue (halfling), Marchandage, Métier (Cuisinier), Pari, Perception, Résistance à l'alcool, Savoir (Reikland).
**Talents :** Petit, Résistance (Corruption), Sens aiguisé (Goût), Vision nocturne, 2 Talents aléatoires.

#### Hauts Elfes
**Compétences :** Calme, Commandement, Corps à corps (Base), Divertissement (Chant), Évaluation, Musicien (un instrument au choix), Langue (elthàrin), Natation, Orientation, Perception, Projectiles (Arc), Voile.
**Talents :** Lire/Écrire, Imperturbable *ou* Perspicace, Sens aiguisé (Vue), Seconde vue *ou* Sixième sens, Vision nocturne.

#### Elfes Sylvains
**Compétences :** Athlétisme, Corps à corps (Base), Discrétion (Rurale), Divertissement (Chant), Escalade, Intimidation, Langue (elthàrin), Perception, Pistage, Projectiles (Arc), Résistance, Survie en extérieur.
**Talents :** Dur à cuire *ou* Seconde vue, Lire/Écrire *ou* Très résistant, Nomade, Sens aiguisé (Vue), Vision nocturne.

### Tableau des Talents aléatoires (verbatim)

`LDB 05 l.514-543`

| Lancer | Talent | Lancer | Talent |
|--------|--------|--------|--------|
| 01–03 | Affable | 53–55 | Linguistique |
| 04–06 | Affinité avec les animaux | 56–58 | Lire/Écrire |
| 07–09 | Ambidextre | 59–61 | Maître artisan (un au choix) |
| 10–13 | Âme pure | 62–63 | Noblesse |
| 14–16 | Artiste | 64–66 | Oreille absolue |
| 17–19 | Attirant | 67–69 | Perspicace |
| 20–22 | Bonnes jambes | 70–72 | Réflexes foudroyants |
| 23–26 | Chanceux | 73–75 | Résistance (une au choix) |
| 27–29 | Costaud | 76–78 | Sens aiguisé (un au choix) |
| 30–32 | Doigts de fée | 79–81 | Sens de l'orientation |
| 33–36 | Doué en calcul | 82–85 | Sixième sens |
| 37–40 | Dur à cuire | 86–88 | Tireur de précision |
| 41–43 | Fuite ! | 89–91 | Très fort |
| 44–46 | Guerrier né | 92–94 | Très résistant |
| 47–49 | Imitation | 95–97 | Vision nocturne |
| 50–52 | Imperturbable | 98–00 | Vivacité |

> « Si vous tombez sur un Talent que vous possédez déjà, vous pouvez relancer. » `LDB 05 l.484`

### Compétences et Talents de Carrière

> « Vous commencez au premier niveau de Carrière listé sur votre Évolution de Carrière. Il y a 8 Compétences et 4 Talents répertoriés à ce niveau, et vous pouvez choisir ceux qui vous conviennent le mieux. Répartissez 40 Points d'Augmentations entre vos huit Compétences de départ, sans dépasser plus de 10 Points alloués à une seule Compétence à ce stade. […] Vous pouvez aussi choisir un unique Talent à apprendre. »
> — LDB 05 l.535

`LDB 05 l.534-553`

**Règle Magie mineure à la création :** si le Personnage possède le Talent Magie mineure (Sorcier N1, etc.), il mémorise un nombre de sorts égal à son BFM au départ. `LDB 10 l.715` (voir aussi `src/noyau/creation/brouillon.ts`, `choixDeSortsDuBrouillon`)

---

## Étape 5 — Possessions de départ

### Règle

#### 5. Possessions et argent › Possessions de ta Classe

| Classe | Tu as |
|---|---|
| Citadins | cape, vêtements, dague, chapeau, bourse, besace avec un déjeuner |
| Courtisans | costume luxueux, dague, bourse avec une pince à épiler, des cure-oreilles et un peigne |
| Guerriers | vêtements, arme simple, dague, bourse |
| Itinérants | cape, vêtements, dague, bourse, sac à dos avec une boîte à amadou, une couverture et des rations (1 jour) |
| Lettrés | vêtements, dague, bourse, besace avec un nécessaire d'écriture et 1d10 feuilles de parchemin |
| Riverains | cape, vêtements, dague, bourse, besace avec une flasque d'alcool |
| Roublards | vêtements, dague, bourse, besace avec 2 bougies, 1d10 allumettes et un capuchon ou un masque |
| Ruraux | cape, vêtements, dague, bourse, besace avec des rations (1 jour) |

(LDB 05 l.552-568)

- **Côtiers** : cape, vêtements, dague, bourse, besace avec 10 mètres de corde et une flasque d'alcool. (MDG 09 l.15)

#### 5. Possessions et argent › Possessions de ta Carrière

Tu as toutes les Possessions du premier niveau de ta Carrière. (LDB 05 l.572)

#### 5. Possessions et argent › Argent de départ

Il dépend du Statut du premier niveau de ta Carrière. Le chiffre à côté est le Standing. (LDB 05 l.574)

| Statut | Par point de Standing |
|---|---|
| Bronze | 2d10 sous de cuivre |
| Argent | 1d10 pistoles d'argent |
| Or | 1 couronne d'or |

(LDB 05 l.576-578)

Argent 3 donne 3d10 pistoles. (LDB 05 l.580)

### Preuves




### Possessions par Classe

`LDB 05 l.554-573`

- **Citadins :** cape, vêtements, dague, chapeau, bourse, besace (déjeuner).
- **Courtisans :** costume luxueux, dague, bourse (pince à épiler, cure-oreilles, peigne).
- **Guerriers :** vêtements, arme simple, dague, bourse.
- **Itinérants :** cape, vêtements, dague, bourse, sac à dos (boîte à amadou, couverture, rations 1 jour).
- **Lettrés :** vêtements, dague, bourse, besace (nécessaire d'écriture, 1d10 feuilles de parchemin).
- **Riverains :** cape, vêtements, dague, bourse, besace (flasque d'alcool).
- **Roublards :** vêtements, dague, bourse, besace (2 bougies, 1d10 allumettes, capuchon *ou* masque).
- **Ruraux :** cape, vêtements, dague, bourse, besace (rations 1 jour).

### Possessions de Carrière (Niveau 1)

Voir le **Chapitre 3 : Classes et Carrières** pour les possessions spécifiques à chaque Carrière au Niveau 1. `LDB 05 l.569-576`

> « Lorsque vous débutez la partie, vous obtenez toutes les Possessions de départ listées sous le premier Échelon de votre Évolution de Carrière. » — `LDB 05 l.572`

Le Guide de l'équipement traite les acquisitions qui suivent la dotation de départ (`LDB 05 l.546`).

### Richesse initiale

> « Découvrez le Statut de votre Personnage (Bronze, Argent ou Or, avec un numéro appelé Standing). Multipliez votre Standing par la Richesse initiale. »
> — LDB 05 l.574-583

`LDB 05 l.578-583`

| Statut | Richesse initiale |
|--------|-------------------|
| Bronze | 2d10 sous de cuivre × Standing |
| Argent | 1d10 pistoles d'argent × Standing |
| Or | 1 couronne d'or × Standing |

**Exemple :** Bronze 3 = 6d10 sous de cuivre ; Argent 3 = 3d10 pistoles d'argent ; Or 3 = 3 couronnes d'or.

---

## Étape 6 — Détails supplémentaires

### Règle

#### 6. Détails et histoire › Nom, âge et apparence

Choisis ou tire ton nom, ton âge, ta taille, tes yeux et tes cheveux, à la page de ta Race. (LDB 05 l.703)

#### 6. Détails et histoire › Ambitions

Avec l'accord du MJ, choisis deux ambitions. Tu peux en changer entre deux séances. (LDB 05 l.732, LDB 05 l.736)

- **À court terme** : l'affaire de quelques jours ou quelques semaines, au moins deux ou trois séances. Réussie, elle donne **+50 PX**. Exemple : venger un camarade. (LDB 05 l.740, LDB 05 l.776, LDB 05 l.795)
- **À long terme** : l'affaire de mois ou d'années. Réussie, elle donne **+500 PX**, ou bien le Personnage prend sa retraite et ton prochain Personnage reçoit la moitié de tous les PX qu'il a gagnés. Exemple : posséder un relais de diligences. (LDB 05 l.781, LDB 05 l.785, LDB 05 l.797-800)

### Preuves




`LDB 05 l.703`

> « En ce qui concerne les détails physiques cosmétiques (ces aspects de votre apparence qui n'ont pas d'influence directe sur la partie), vous pouvez soit effectuer des lancers pour les obtenir aléatoirement, soit les choisir parmi ceux proposés pour votre Race. »

### Âge

`LDB 05 l.705-711`

> « L'espérance de vie moyenne pour un humain est d'environ 60 ans, 120 pour les halflings, et plus de 200 pour un nain. Les elfes ne semblent pas vieillir et sont réputés vivre un millier d'années ou plus. »

| Race | Formule |
|------|---------|
| Humain | 15 + 1d10 |
| Nain | 15 + 10d10 |
| Elfe (Haut / Sylvain) | 30 + 10d10 |
| Halfling | 15 + 5d10 |

### Taille

`LDB 05 l.722-728`

> « Les tailles moyennes sont : nain (1,45 mètre), elfe (1,90 mètre), halfling (1 mètre). Les humains ont des tailles qui varient beaucoup plus, se situant dans une moyenne de 1m75 dans le Reikland. Si vous voulez une taille vraiment aléatoire pour les humains, si l'un des dés obtient un 10, lancez un dé supplémentaire et ajoutez le résultat à la hauteur totale. »

| Race | Formule |
|------|---------|
| Humain | 145 + 5d10 cm |
| Nain | 130 + 3d10 cm |
| Elfe (Haut / Sylvain) | 180 + 2d10 cm |
| Halfling | 90 + 2d10 cm |

### Couleur des Yeux (verbatim)

`LDB 05 l.716`

> « Bien que la plupart des races effectuent un seul lancer sur le tableau ci-dessous, les elfes en effectuent deux : leur nature intrinsèquement magique signifie qu'ils ont souvent des yeux de couleurs bigarrées, comme le bleu saphir moucheté d'or, ou un subtil marbré vert mousse et châtaigne. »

`LDB 05 l.742-754`

| 2d10 | Humain Reiklander | Nain | Halfling | Haut Elfe | Elfe Sylvain |
|------|------------------|------|----------|-----------|--------------|
| 2 | Au choix | Houille | Gris clair | Jais | Ivoire |
| 3 | Vert | Plomb | Gris | Améthyste | Anthracite |
| 4 | Bleu pâle | Acier | Bleu pâle | Aigue-marine | Vert lierre |
| 5–7 | Bleu | Bleu | Bleu | Saphir | Vert mousse |
| 8–11 | Gris pâle | Brun terre | Vert | Turquoise | Châtaigne |
| 12–14 | Gris | Marron foncé | Noisette | Émeraude | Châtaigne |
| 15–17 | Marron | Noisette | Marron | Ambre | Marron foncé |
| 18 | Noisette | Vert | Cuivre | Cuivre | Ocre |
| 19 | Marron foncé | Cuivre | Marron foncé | Citrine | Châtain clair |
| 20 | Noir | Or | Marron foncé | Or | Violet |

### Couleur des Cheveux (verbatim)

`LDB 05 l.756-768`

> Toutes les races (sauf elfes) voient leur chevelure grisonner avec l'âge. Les elfes paraissent éternellement jeunes.

| 2d10 | Humain Reiklander | Nain | Halfling | Haut Elfe | Elfe Sylvain |
|------|------------------|------|----------|-----------|--------------|
| 2 | Blond blanc | Blanc | Gris | Argent | Bouleau argenté |
| 3 | Blond doré | Gris | Paille | Blanc | Blond cendré |
| 4 | Blond roux | Blond pâle | Roussâtre | Blond pâle | Or rose |
| 5–7 | Brun doré | Doré | Miel | Blond | Blond miel |
| 8–11 | Brun clair | Cuivre | Châtaigne | Blond intense | Brun |
| 12–14 | Brun foncé | Bronze | Gingembre | Blond cuivré | Brun acajou |
| 15–17 | Noir | Brun | Moutarde | Blond ambré | Brun foncé |
| 18 | Auburn | Brun foncé | Amande | Auburn | Brun clair |
| 19 | Roux | Brun roux | Chocolat | Roux | Ébène |
| 20 | Gris | Noir | Réglisse | Noir | Noir bleuté |

### Ambitions

> « Tous les Personnages ont une Ambition à court terme et une Ambition à long terme. »
> — LDB 05 l.732

- **Court terme :** objectif en quelques jours ou semaines (≥ 2–3 sessions). Réalisé → **+50 PX**. `LDB 05 l.738-740/795`
- **Long terme :** objectif de plusieurs mois ou années. Réalisé → **+500 PX**, ou retraite du Personnage : il devient un PNJ, et la moitié des PX qu'il a gagnés va au prochain Personnage du joueur. `LDB 05 l.779-781/799-802`
- **Ambitions de groupe** : court terme réalisé → **+50 PX chacun** ; long terme réalisé → **+500 PX chacun**, ou la même retraite pour chaque joueur qui la souhaite. `LDB 05 l.810-812/837/841-842`
- **Ambition devenue irréalisable**, l'événement vu par le Personnage : Test de Calme Accessible (+20) ; raté, un Trauma Psychologique. `ADE II 09 l.21`

**Lecture retenue** : ce que rapporte une Ambition, la place qu'elle prend et la retraite qu'elle permet sont la donnée de sa sorte (`src/data/sortesDAmbition.json`), lue sous l'édition du héros payé. La retraite remplace les 500 PX, pour l'Ambition de groupe aussi : le livre donne les deux issues en liste, et « ceux qui font ce choix » reçoivent la moitié de leurs PX au lieu de la récompense commune (`LDB 05 l.841-842`, maison). « PX gagnés » compte les PX reçus en jeu, dépensés ou non, sans ceux de la création (maison). Un héros à la retraite part avec ses biens et ne se recrute plus, son retour étant laissé au MJ (`LDB 05 l.802`, maison) ; il reste tant que ses compagnons sont à terre (maison). Deux Ambitions à long terme accomplies ensemble valent un seul choix (maison). Le premier Personnage neuf du joueur reçoit d'un coup les parts de tous ses héros sortis (maison).

### Rancunes

Le Nain peut suivre des Rancunes à la place des Ambitions, jamais les deux ; un groupe fait surtout de Nains choisit entre les Rancunes et les Ambitions de groupe (VO, `DPG 22 l.7`) :

> « Grudges are an alternate system for Dwarf Characters to generate XP. They supersede the rules for Ambitions detailed in **WFRP Core Rulebook**. A Dwarf Character can track either Grudges or Ambitions, but not both — and a party of mostly Dwarf Characters must decide if they will be using Party Grudges or Party Ambitions. »
> — DPG 22 l.7

| Point | Règle | Réf |
|---|---|---|
| Contenu | l'offense, son auteur (individu, groupe, rarement un objet), la réparation demandée, la date | DPG 22 l.11-19 |
| Durée | une Rancune inscrite ne s'efface que satisfaite | DPG 22 l.21 |
| Rancune de sang | celle qui exige la mort de l'offenseur | DPG 22 l.27-29 |
| Au départ | trois, dont une seule de sang | DPG 22 l.33 |
| Ensuite | une nouvelle à la fin de chaque séance, sans en quitter une autre | DPG 22 l.39-41 |
| De plus dans la séance | chacune retire 1 Point de Chance au début de la séance suivante, dans la limite de ceux qu'on a | DPG 22 l.45 |
| Face à l'offenseur | *Animosité* ; Rancune de sang : *Haine* | DPG 22 l.49 |
| Offenseur mort sans réparer | son plus proche parent adulte, seigneur ou maître en hérite | DPG 22 l.53 |
| Rancune de sang satisfaite | si l'offenseur meurt de la main du Nain, de ses alliés ou de ses proches | DPG 22 l.53 |
| Satisfaite | 25 PX ; de sang, 50 | DPG 22 l.55 |
| Rancunes de groupe | trois au départ, autant de sang qu'on veut ; 25 PX, ou 50, à chacun ; ensuite, tout le groupe inscrit la même comme Rancune personnelle de la séance | DPG 22 l.59-65 |
| Non-Nains du groupe | payés aussi, pour celles du groupe et pour celle qu'inscrivent tous les Nains ; ni livre, ni Trait | DPG 22 l.65-67 |
| Mort du Nain | son joueur reprend avec la moitié des PX gagnés en jeu, moins 25 par Rancune en cours, 50 par Rancune de sang ; un parent en hérite | DPG 22 l.73 |
| Réparations suggérées | tableau | DPG 22 l.75-85 |

**Lecture retenue** : une Rancune est une sorte d'Ambition. Le catalogue `sortesDAmbition.json` sait dire qui la porte, ce qu'elle exclut, combien il s'en prend au départ, par séance et au-delà, le Trait qu'elle fait tenir envers sa Cible et ce qu'elle retient à la mort de son porteur. L'auteur inconnu ou l'objet n'a pas de Cible, donc pas de Trait (`DPG 22 l.13`). Les Hommes de main ne comptent pas dans « surtout de Nains » (maison). L'exclusion vaut tant qu'une Ambition de l'autre sorte court (maison) ; le Point de Chance d'une Rancune de plus se paie à la fin de la séance où elle est prise, quand la Chance se rend (maison). 

**Lecture retenue**, dans la campagne : la Rancune nomme sa Cible, puis ses héritiers, dans l'ordre où l'auteur les écrit (`DPG 22 l.53`) ; le Trait passe à l'héritier quand l'offenseur meurt, et l'étape « abattu » compte les adversaires que le groupe tue, et ceux qu'il laisse à terre au combat gagné (maison). La Rancune que tiennent tous les Nains d'une compagnie paie aussi ses autres héros, une fois, quand le premier Nain l'accomplit (`DPG 22 l.67`). À la mort d'un Nain, le héros suivant de son joueur, s'il est Nain, dit une fois s'il est de sa famille, et reprend alors ses Rancunes en cours (`DPG 22 l.73`). Chaque achat du Talent *Rancune ancestrale* tient lieu d'une Rancune de sang jamais satisfaite : *Haine* de la Cible, 50 PX retenus à la mort, 50 PX par victoire notable, 75 contre une tribu (`DPG 21 l.39-49`) ; la victoire est notable quand le groupe abat au moins un adversaire de la Cible par héros engagé, seuil réglable (maison).

---

## Étape 7 — Groupe

### Règle

#### 6. Détails et histoire › Le groupe et ses ambitions

Décidez ensemble comment vos Personnages se connaissent. (LDB 05 l.808)

Choisissez une ambition de groupe à court terme et une à long terme, différentes des vôtres. Elles changent entre deux séances. (LDB 05 l.812, LDB 05 l.816)

- **À court terme**, réussie : **+50 PX** pour chaque joueur. (LDB 05 l.837)
- **À long terme**, réussie : **+500 PX** pour chaque joueur, ou la retraite pour ceux qui le veulent, avec la moitié des PX gagnés pour leur prochain Personnage. (LDB 05 l.839-842)

### Preuves




`LDB 05 l.785-810`

Concerter les histoires, raisons de se connaître, ambitions communes. Voir LDB 05 pour les exemples. Pas de mécanique de création propre à cette étape.

---

## Étape 8 — Insuffler la Vie

### Règle

#### 6. Détails et histoire › Dix questions sur ton Personnage

1. D'où viens-tu ? (LDB 05 l.852)
1. À quoi ressemble ta famille ? (LDB 05 l.856)
1. Comment était ton enfance ? (LDB 05 l.860)
1. Pourquoi es-tu parti de chez toi ? (LDB 05 l.864)
1. Qui sont tes meilleurs amis ? (LDB 05 l.868)
1. Quel est ton plus grand désir ? (LDB 05 l.872)
1. Quels sont tes meilleurs et tes pires souvenirs ? (LDB 05 l.876)
1. Quelles sont tes croyances religieuses ? (LDB 05 l.883)
1. Envers qui, ou quoi, es-tu loyal ? (LDB 05 l.889)
1. Pourquoi partir à l'aventure ? (LDB 05 l.893)

Avec l'accord du MJ, ton histoire peut te donner un Trait psychologique : amour, camaraderie, haine… (LDB 05 l.903) <!-- option: Un Trait psychologique dès le départ -->

### Preuves




`LDB 05 l.855-867`

Questions de background : origines, famille, enfance, amis, désirs, croyances, loyautés. Pas de mécanique de création ; peut conduire à réviser les choix d'étapes antérieures.

---

## Étape 9 — Progression

### Règle

#### 7. Avant de jouer › Dépenser les PX gagnés

Les PX gagnés à la création se dépensent sur les trois Caractéristiques, les huit Compétences et les quatre Talents du premier niveau de ta Carrière. (LDB 05 l.907, LDB 05 l.909)

| Augmentations déjà prises | Caractéristique, par +1 | Compétence, par +1 |
|---|---|---|
| 0 à 5 | 25 PX | 10 PX |
| 6 à 10 | 30 PX | 15 PX |
| 11 à 15 | 40 PX | 20 PX |
| 16 à 20 | 50 PX | 30 PX |
| 21 à 25 | 70 PX | 40 PX |

(LDB 05 l.913-920)

Un Talent coûte 100 PX, et 100 PX de plus par fois où tu l'as déjà pris. (LDB 05 l.935-936)

### Preuves




> « La dernière étape de la création de votre Personnage consiste à dépenser les bonus de PX que vous avez potentiellement gagnés pendant le processus de création. Dans un premier temps, vous pouvez seulement dépenser vos PX pour augmenter les 3 Caractéristiques, 8 Compétences et 4 Talents disponibles dans votre niveau de Carrière. »
> — LDB 05 l.907

`LDB 05 l.906-907` — voir [`avancement.md`](avancement.md) pour les coûts complets (table verbatim).

---

## Option 100 Points

> « Si vous n'êtes toujours pas satisfait de vos résultats, ignorez tout simplement les dés ! Répartissez comme bon vous semble 100 Points entre les 10 Caractéristiques, avec un minimum de 4 et un maximum de 18 Points alloués à chaque Caractéristique. Ajoutez les bonus du Tableau des Attributs. Il n'y a pas de bonus de PX. »
> — LDB 05 l.341

`LDB 05 l.341` — c'est l'équivalent de relancer, sans bonus PX.

---

## Supplément Middenheim — 3 origines humaines

### Règle

#### Origines › Middenheim

Table : especes/humains-middenheim

Table : carrieresAleatoires/middenheim

- Si la Carrière demande une Guilde, tu en es déjà membre. (MCLB 09 l.53)
- Si tu tires Frère Loup, tu peux prendre Flagellant à la place. (MCLB 09 l.57)
- Un criminel travaille pour l'un des Petits Rois et lui verse sa part, ou il est à son compte et risque gros. (MCLB 09 l.55)
- Un Mineur peut remplacer le Talent Nomade par Criminel. (MCLB 09 l.59)

#### Origines › Middenland

Table : especes/humains-middenland

Table : carrieresAleatoires/middenland

Si tu tires Frère Loup, tu peux prendre Flagellant à la place. (MCLB 09 l.57)

#### Origines › Humain du Nordland

Table : especes/humains-nordland

Table : carrieresAleatoires/nordland

Si tu tires Frère Loup, tu peux prendre Flagellant à la place. (MCLB 09 l.57)

### Preuves




Source : **Middenheim : la Cité du Loup Blanc**, Annexe II, pages PDF 151–157 (`Middenheim ANNEXE II l.1-311`).

Les personnages originaires du **nord de l'Empire** (Middenheim, Middenland, Nordland) n'ont pas accès aux mêmes Compétences et Talents que les Reiklanders à la création. Même répartition : 3 Compétences +5 Augmentations chacune, 3 Compétences +3 Augmentations chacune. `Middenheim ANNEXE II l.6`

### Tableau des Classes et Carrières — Origines nordiques (verbatim)

`Middenheim ANNEXE II l.13-164`

| Classe | Carrière | Middenheimer | Middenlander | Nordlander |
|--------|----------|--------------|--------------|------------|
| LETTRÉS | Apothicaire | 01 | 01 | 01 |
| LETTRÉS | Ingénieur | 02 | 02 | 02 |
| LETTRÉS | Juriste | 03 | 03 | 03 |
| LETTRÉS | Nonne | 04–05 | 04–05 | 04–05 |
| LETTRÉS | Médecin | 06 | 06 | 06 |
| LETTRÉS | Prêtre | 07–11 | 07–11 | 07–10 |
| LETTRÉS | Érudit | 12–13 | 12–13 | 11–12 |
| LETTRÉS | Sorcier | 14 | 14 | 13 |
| CITADINS | Agitateur | 15 | 15 | 14 |
| CITADINS | Artisan | 16–18 | 16–17 | 15–16 |
| CITADINS | Mendiant | 19–21 | 18–19 | 17–18 |
| CITADINS | Enquêteur | 22 | 20 | 19 |
| CITADINS | Marchand | 23–24 | 21 | 20 |
| CITADINS | Ratier | 25–26 | 22–23 | 21–22 |
| CITADINS | Bourgeois | 27–28 | 24–26 | 23–24 |
| CITADINS | Milicien | 29–31 | 27 | 25 |
| COURTISANS | Conseiller | 32 | 28 | 26 |
| COURTISANS | Artiste | 33 | 29 | 27 |
| COURTISANS | Duelliste | 34 | 30 | 28 |
| COURTISANS | Émissaire | 35 | 31 | 29 |
| COURTISANS | Noble | 36 | 32 | 30 |
| COURTISANS | Serviteur | 37–39 | 33–35 | 31–33 |
| COURTISANS | Espion | 40 | 36 | 34 |
| COURTISANS | Intendant | 41 | 37 | 35 |
| RURAUX | Bailli | 42 | 38 | 36 |
| RURAUX | Sorcier de village | 43 | 39 | 37 |
| RURAUX | Herboriste | 44 | 40 | 38 |
| RURAUX | Chasseur | 45 | 41–42 | 39–40 |
| RURAUX | Mineur | 46–47 | 43 | 41 |
| RURAUX | Mystique | 48 | 44 | 42 |
| RURAUX | Éclaireur | 49 | 45 | 43 |
| RURAUX | Villageois | 50–54 | 46–50 | 44–48 |
| ITINÉRANTS | Chasseur de primes | 55 | 51 | 49 |
| ITINÉRANTS | Cocher | 56–57 | 52 | 50 |
| ITINÉRANTS | Saltimbanque | 58–60 | 53–54 | 51–52 |
| ITINÉRANTS | Messager | 61 | 55 | 53 |
| ITINÉRANTS | Colporteur | 62–63 | 56 | 54 |
| ITINÉRANTS | Patrouilleur routier | 64 | 57 | 55 |
| ITINÉRANTS | Répurgateur | 65 | 58 | 56 |
| ITINÉRANTS | Frère Loup | 66–68 | 59–60 | 57–58 |
| RIVERAINS | Batelier | — | 61–62 | 59–60 |
| RIVERAINS | Nautonier | — | 63 | 61 |
| RIVERAINS | Patrouilleur fluvial | — | 64–65 | 62–63 |
| RIVERAINS | Femme du fleuve | — | 66–68 | 64–66 |
| RIVERAINS | Marin | — | 69–70 | 67–70 |
| RIVERAINS | Contrebandier | 69 | 71 | 71–72 |
| RIVERAINS | Débardeur | 70–71 | 72–73 | 73–74 |
| RIVERAINS | Naufrageur | — | 74 | 75 |
| ROUBLARDS | Entremetteur | 72–73 | 75–76 | 76–77 |
| ROUBLARDS | Charlatan | 74 | 77 | 78 |
| ROUBLARDS | Receleur | 75–76 | 78 | 79 |
| ROUBLARDS | Pilleur de tombes | 77 | 79 | 80 |
| ROUBLARDS | Hors-la-loi | 78–79 | 80–83 | 81–84 |
| ROUBLARDS | Rançonneur | 80–82 | 84 | 85 |
| ROUBLARDS | Voleur | 83–86 | 85–87 | 86–87 |
| ROUBLARDS | Sorcier dissident | 87 | 88 | 88 |
| GUERRIERS | Cavalier | 88–89 | 89–90 | 89–90 |
| GUERRIERS | Garde | 90–92 | 91–92 | 91–92 |
| GUERRIERS | Chevalier | 93 | 93 | 93 |
| GUERRIERS | Gladiateur | 94 | 94 | 94 |
| GUERRIERS | Spadassin | 95 | 95 | 95 |
| GUERRIERS | Soldat | 96–99 | 96–99 | 96–99 |
| GUERRIERS | Tueur | — | — | — |
| GUERRIERS | Prêtre guerrier | 100 | 100 | 100 |

**Note Frère Loup :** la Carrière Frère Loup est exclusive aux personnages nordiques. « Un Personnage qui tombe sur la Carrière Frère Loup peut à la place choisir de devenir Flagellant (voir **WFJDR**, p. 80). » Voir section suivante. `Middenheim ANNEXE II l.57`

### Humains de Middenheim

`Middenheim ANNEXE II l.213-218`

**Compétences :** Calme, Charme, Commandement, Corps à corps (Base), Divertissement, Évaluation, Marchandage, Métier (un au choix), Projectiles (Arc), Ragot, Savoir (Middenheim), Subornation.
**Talents :** Destinée, Savoir-vivre (au choix) *ou* Infatigable, 3 Talents aléatoires.

**Spécificité :** les Middenheimers ont toujours le Talent Destinée (accès à l'oratoire de Morr au Morrspark). `Middenheim ANNEXE II l.190`

### Humains du Middenland

`Middenheim ANNEXE II l.241-246`

**Compétences :** Calme, Commandement, Corps à corps (Base), Évaluation, Intimidation, Langue (Wastelander), Marchandage, Projectiles (Arc), Ragot, Savoir (Middenland), Soin aux animaux, Survie en extérieur.
**Talents :** Destinée *ou* Talent aléatoire supplémentaire, Menaçant *ou* Guerrier né, 3 Talents aléatoires.

### Humains du Nordland

`Middenheim ANNEXE II l.266-271`

**Compétences :** Corps à corps (Base), Évaluation, Langue (Norse), Langue (Wastelander), Marchandage, Métier (un au choix), Natation, Projectiles (Arc), Ragot, Résistance à l'alcool, Savoir (Nordland), Voile.
**Talents :** Destinée *ou* Talent aléatoire supplémentaire, Pêcheur *ou* Nomade, Cœur vaillant *ou* Très résistant, 2 Talents aléatoires.

### Carrière : Frère Loup (nordique uniquement)

`Middenheim ANNEXE II l.275-310`

Humain, Bronze 0. Zélotes solitaires d'Ulric, vivent dans la nature, affrontent leurs ennemis en combat individuel. Pas d'uniforme, pas de prédication.

**Alternative Flagellant :** un Personnage qui tombe sur Frère Loup peut à la place choisir de devenir Flagellant. `Middenheim ANNEXE II l.57`

**Schéma de progression :** CC ☐, F ☐, E ☐ (sans bordure de niveau).

**Niveau 1 — Survivant (Bronze 0) :**
Compétences : Calme, Corps à corps (Bagarre), Corps à corps (Base), Escalade, Guérison, Intimidation, Intuition, Résistance, Savoir (Ulric), *Survie en extérieur*.
Talents : Brouet, Charge berserk, Frénésie, Nomade.
Possessions : arme simple, haillons.

**Niveau 2 — Frère Loup (Bronze 0) :**
Compétences : Athlétisme, Discrétion (Rurale), Esquive, Savoir (Bêtes), Savoir (Herbes).
Talents : Dur à Cuire, Endurci, Foulée (au choix), Sens aiguisé (au choix).
Possessions : arme simple, haillons.

**Niveau 3 — Compagnon Loup (Bronze 0) :**
Compétences : Orientation, Perception, Pistage.
Talents : Assaut féroce, Pansement de fortune, Sens de l'orientation, Voyageur aguerri.
Possessions : arme simple, haillons.

**Niveau 4 — Grand Loup (Bronze 0) :**
Compétences : Natation, Soin aux animaux.
Talents : Contrôle de la Frénésie, Effrayant, Ferveur ardente, Sans peur (Hommes-bêtes).
Possessions : arme simple, haillons, respect des autres Frères Loups.

**Règle Carrières plus longues :** certaines Carrières (dont Frère Loup) proposent plus de 8 Compétences au N1 ; il suffit d'en augmenter 8 pour passer au niveau suivant, dont obligatoirement la Compétence pour Gagner de l'argent (italique). `Middenheim ANNEXE II l.61-63`

---

## Noms nains — suffixes patronymiques

`LDB 05 l.627-633`

> « Les noms de famille nains sont basés sur ceux des personnes qui les ont élevés, et les suffixes suivants sont les plus courants : »

| Suffixe | Sens |
|---------|------|
| **–sdottir** | fille de… |
| **–snev** | neveu de… |
| **–sniz** | nièce de… |
| **–sson** | fils de… |

**Exemples :** Ariksson, Grunnasdottir, Skagsnev, Sovrissniz

> « Il est courant, à mesure que les nains vieillissent et accomplissent leurs propres hauts faits, qu'ils adoptent un surnom en fonction de leur apparence physique, leurs prouesses ou leurs actes. Ils sont généralement accordés par consensus de clan, et il est considéré comme déshonorant d'attribuer un nom qui ne représente pas le véritable caractère d'un nain. Si un tel surnom est adopté, il remplace en général le nom de famille. »

**Exemples de surnoms :** Porte-hache, Main habile, Barbe fourchue, Tresse d'acier, Masse rouge, Poing de pierre

**Sources RAW :** `LDB 05 l.623-624`

**Voir aussi :** `talents.md` § Vision nocturne (Talent de départ nain) ; `carrieres.md` § Nains.

**Implémente :** [État calculé](../implemente.generated.md#4ecreationnoms-nains-suffixes-patronymiques)

---

## Noms nains — noms de clan

> « Pour finir, tous les nains portent un nom de clan [...] En pratique, les nains utilisent rarement leur nom de clan en dehors de la société naine. »
> — LDB 05 l.641

- Clans du Reikland et des Montagnes Grises, six chacun : `LDB 05 l.643-645`.
- L'écran du meneur en ajoute dix-huit, et des prénoms nains, humains, elfes et halflings : `GMI 01 l.3-26`.

**Lecture du jeu** : la création tire le nom de clan à la suite du nom ; un PNJ de scène, nommé par les passants, se dit sans lui.

**Sources RAW** : `LDB 05 l.641-645`, `GMI 01 l.3-26`.

**Implémente :** [État calculé](../implemente.generated.md#4ecreationnoms-nains-noms-de-clan)

---

## Noms gnomes — prénoms, clans et pseudonymes

- **Forme** — prénom et nom de clan, ou usage local pour un gnome intégré à une autre culture. Le nom de clan peut être remplacé par un pseudonyme. `NADJ 15 l.55-72`
- **Banque de tirage** — les exemples de prénoms matrilinéaires et patronymiques, les clans de Glimdwarrow et les exemples de pseudonymes. [`races.json`](../../../src/data/races.json) · `NADJ 15 l.63`, `NADJ 15 l.66`, `NADJ 15 l.70-72`

**Implémente :** [État calculé](../implemente.generated.md#4ecreationnoms-gnomes-prenoms-clans-et-pseudonymes)

---

## Noms ogres — nom traditionnel ou reiklander



- **Nom reiklander** — « N'hésitez pas à suivre les directives pour un nom humain (Reiklander) » (`ADE II 02 l.327`). En création, ce choix tire dans la banque humaine au sexe du personnage.
- **Nom traditionnel** — « Pour générer un nom d'ogre, utilisez les deux tableaux de la page suivante et combinez les deux composantes. » (`ADE II 02 l.331`) Deux tirages indépendants, une racine et une terminaison accolées. Les deux listes de `races.json` suivent les faces 01 à 99 puis 00. Tables : `ADE II 02 l.334-357` (1re partie), `ADE II 02 l.361-382` (2e partie).
- **Exemple** — Tergarthash Gutrend (`ADE II 02 l.323`). La racine 65 et la terminaison 19 donnent Tergarthash. Les titres et noms de clan relèvent de leur usage propre (`ADE II 02 l.384-390`).

**Implémente :** [État calculé](../implemente.generated.md#4ecreationnoms-ogres-nom-traditionnel-ou-reiklander)

---

## Supplément ADE I — Nouvelles Carrières de départ

### Règle

#### 2. Carrière › Les Carrières des suppléments

Ces Carrières se choisissent à la création, ou prennent la place de celle que tu as tirée : (ADE I 07 l.5)

| Tu as tiré | Tu peux prendre | Pour |
|---|---|---|
| Soldat | Chevaucheur de blaireau | un halfling du Mootland |
| Patrouilleur routier | Gardechamps | un halfling |
| Messager | Patrouilleur des karak | un nain |
| Chasseur de primes | Rôdeur fantôme | un elfe sylvain |

(ADE I 07 l.11, ADE I 07 l.15, ADE I 07 l.19, ADE I 07 l.23)

### Preuves




Source : **Les Archives de l'Empire vol. 1**, Annexe I, pages PDF 88–92 (`ADE I ANNEXE I l.1-80`).

Quatre nouvelles Carrières disponibles à la création par remplacement d'un résultat aléatoire du tableau LDB :

| Nouvelle Carrière | Race | Remplace (si résultat aléatoire) |
|-------------------|------|----------------------------------|
| Chevaucheur de Blaireau | Halfling du Mootland | Soldat |
| Gardechamps | Halfling | Patrouilleur routier |
| Patrouilleur des Karak | Nain | Messager |
| Rôdeur Fantôme | Elfe sylvain | Chasseur de primes |

Ces Carrières peuvent aussi être choisies librement à la création. `ADE I ANNEXE I l.6-21`

---

## Suppléments AA et VDM — Seconds jets de Carrière

### Règle

#### 2. Carrière › Les Carrières des suppléments

Si tu as tiré l'une de ces Carrières, tu peux relancer 1d100 pour voir si une autre prend sa place, ou garder la première : (AA 02 l.109, AA 02 l.111)

| Tu as tiré | Second jet |
|---|---|
| Cavalier | 01–75 Cavalier, 76–00 Cavalier léger |
| Chevalier | 01–55 Chevalier, 56–65 Chevalier errant, 66–70 Chevalier du Soleil flamboyant, 71–85 Chevalier du Loup Blanc, 86–00 Chevalier Panthère |
| Prêtre guerrier | 01–85 Prêtre guerrier, 86–00 Prêtre de Myrmidia |
| Soldat | 01–40 Soldat, 41–50 Archer, 51–70 Hallebardier, 71–85 Arquebusier, 86–90 Joueur d'épée, 91–96 Piquier, 97–00 Spécialiste de siège |
| Colporteur | 01–75 Colporteur, 76–00 Suiveur de camp |
| Érudit | 01–85 Érudit, 86–00 Cartographe |
| Ingénieur | 01–75 Ingénieur, 76–00 Artilleur |

(AA 02 l.117-128)

Un Tiléen peut aussi prendre, sans relancer : cavalier léger au lieu de cavalier, piquier au lieu de soldat, prêtre de Myrmidia au lieu de prêtre guerrier, nonne ou prêtre de Myrmidia, Morr, Verena, Shallya ou Ranald au lieu de flagellant. (AA 05 l.135-140)

Si tu as tiré l'une de ces Carrières, tu peux relancer 1d100, ou garder la première : (VDM 03 l.17, VDM 03 l.19)

| Tu as tiré | Second jet |
|---|---|
| Apothicaire | 01–15 Alchimiste ordinaire, 16–00 Apothicaire |
| Sorcier | 01–95 Sorcier, ou l'un des huit Sorciers de Collège, 96–00 Magister Vigilant |
| Garde | 01–15 Bedeau, 16–00 Garde |
| Mystique | 01–10 Devin, 11–00 Mystique |

(VDM 03 l.23-31)

### Preuves




> « Plusieurs nouvelles Carrières sont proposées dans ce livre. Si vous utilisez les tableaux de Carrières aléatoires des pages 30-31 de **WFJDR** pour générer une Carrière, reportez-vous au tableau suivant pour voir si la Carrière générée offre d'autres options. Si c'est le cas, relancez le dé pour voir si l'une des Carrières de cet ouvrage s'applique à la place. »
> — `AA 02 l.109`

> « Un Joueur peut toujours choisir de conserver la première Carrière générée, donc s'il génère un Colporteur, il peut décider d'en rester là. Mais, il peut aussi tenter de voir s'il peut devenir un suiveur de camp. En outre, les Carrières sont toutes communes à l'Empire, et les joueurs peuvent y accéder en fonction de leur expérience et des circonstances. »
> — `AA 02 l.111`

> « *Exemple : Gerd Braun est un Personnage généré aléatoirement. Lors de son jet de Carrière, Gerd obtient un 98, ce qui signifie qu'il est Soldat. Gerd décide de relancer le dé pour voir de quel type. Son deuxième jet est de 47, donc Gerd est un archer.* »
> — `AA 02 l.113`

### Jet optionnel d'AA (verbatim)

`AA 02 l.115-128`

| Carrière | Jet optionnel |
|----------|---------------|
| Cavalier | 01 – 75 : Cavalier ; 76 – 00 : Cavalier léger |
| Chevalier | 01 – 55 : Chevalier ; 56 – 65 : Chevalier errant ; 66 – 70 : Chevalier du Soleil flamboyant ; 71 – 85 : Chevalier du Loup Blanc ; 86 – 00 : Chevalier Panthère |
| Prêtre Guerrier | 01 – 85 : Prêtre Guerrier ; 86 – 00 : Prêtre de Myrmidia |
| Soldat | 01 – 40 : Soldat ; 41 – 50 : Archer ; 51 – 70 : Hallebardier ; 71 – 85 : Arquebusier ; 86 – 90 : Joueur d'épée ; 91 – 96 : Piquier ; 97 – 00 : Spécialiste de siège |
| Colporteur | 01 – 75 : Colporteur ; 76 – 00 : Suiveur de camp |
| Érudit | 01 – 85 : Érudit ; 86 – 00 : Cartographe |
| Ingénieur | 01 – 75 : Ingénieur ; 76 – 00 : Artilleur |

### Personnages tiléens (verbatim)

> « Quand vous générez une Carrière pour un Personnage tiléen, utilisez le *Tableau des Classes et Carrières aléatoires*  des pages 30-31 du **Livre de Règles WFJDR**, mais avec les modifications suivantes.
>
> - Un flagellant a peu de chances de venir de Tilée, ou de s'y rendre. Si un Joueur génère un Personnage flagellant, il peut choisir une nonne ou un prêtre vénérant Myrmidia, Morr, Verena, Shallya ou Ranald.
> - Un cavalier peut choisir d'être plutôt un cavalier léger.
> - Un soldat peut choisir d'être plutôt un piquier.
> - Un prêtre guerrier peut choisir d'être plutôt un prêtre de Myrmidia. »
> — `AA 05 l.135-140`

### Second lancer du VDM (verbatim)

> « Si vous vous servez du tableau des Carrières aléatoires de **WFJDR** (pages 30–31) pour en choisir une, référez-vous au tableau ci-dessous pour voir si elle peut donner lieu à plus d'options. Si c'est le cas, lancez à nouveau les dés pour voir si celles de ce livre s'appliquent à la place. »
> — `VDM 03 l.17`

`VDM 03 l.23-31`

| Carrière existante | Second lancer |
|--------------------|---------------|
| Apothicaire | 01-15 : Alchimiste ordinaire ; 16-00 : Apothicaire |
| Sorcier | 01–95 : Choisissez la Carrière de Sorcier dans le Livre de Règles de WFJDR ou bien l'une de celles spécifiques à un Collège (Hiérophante, Alchimiste, Druide, Astromancien, Umbramancien, Spirite, Pyromancien ou Chamane). 96–00 : Magister Vigilant |
| Garde | 01–15 : Bedeau ; 16–00 : Garde |
| Mystique | 01–10 : Devin ; 11–00 : Mystique |

**Portée :** les « tableaux des pages 30-31 » sont les colonnes Humain, Nain, Halfling, Haut Elfe et Elfe sylvain du [Tableau des Classes et Carrières aléatoires](#tableau-des-classes-et-carrières-aléatoires-verbatim) (portions Côtiers comprises, `MDG 09 l.9`). Les colonnes Middenheimer, Middenlander et Nordlander les reçoivent en valeur maison (`AA 02 l.111` ; « Globalement, les Middenlanders ont le même type d'occupation que les Reiklanders » `Middenheim 09 l.51` ; #3908) ; la table norse (`MDG 07 l.271-303`), distincte, non.

---

## Caractères, liens et emplois tirés au sort (GMB, GMI)

### Règle

#### Liens au sort › Liens entre Personnages

**Tire d'où deux Personnages se connaissent**, ou un Personnage et un PNJ. Ton passé reste le tien : un lien qui ne lui va pas se retire. (GMB 36 l.156)

Table : effectTables/liens-entre-personnages

#### Emploi au sort › Qui

**Trois jets font une aventure** : qui vous engage, pour quoi faire, et pourquoi. (GMB 36 l.49)

Table : effectTables/emploi-qui

#### Emploi au sort › Quoi

Table : effectTables/emploi-quoi

#### Emploi au sort › Pourquoi

Table : effectTables/emploi-pourquoi

### Preuves

| Table | Dé | Rend | Réf |
|---|---|---|---|
| Trait, Motivation, Ambition et manie | 1d100 par colonne, 25 rangées | le caractère d'un Personnage ou d'un PNJ | `GMI 01 l.38-64` |
| Liens entre Personnages | 1d100, 50 rangées | d'où deux Personnages se connaissent | `GMB 36 l.154-209` |
| Un emploi : qui, quoi, pourquoi | 3d100, un par colonne | l'accroche d'une aventure | `GMB 36 l.47-152` |

> « Allow these prompts to inspire background elements, instead of changing a background to suit them, or reroll if the result is too outlandish for the situation. » — GMB 36 l.156

Aucune de ces tables ne porte de règle chiffrée. Un lien peut aussi unir un Personnage et un PNJ (`GMB 36 l.156`).

**Lecture du jeu** : sous la règle optionnelle « Caractères et liens tirés au sort », éteinte par défaut, un héros tire son trait et sa manie, puis un lien avec un compagnon, et peut les retirer ; sa Motivation et ses Ambitions restent celles qu'il choisit (`LDB 05 l.431-443`, `LDB 05 l.793-841`). Un PNJ de l'Empire tiré au sort reçoit les quatre : son trait et sa manie se lisent sur sa fiche, sa Motivation et son ambition au seul meneur. Un emploi se pose en objectif.

**Sources RAW** : `GMB 36 l.47-152`, `GMB 36 l.154-209`, `GMI 01 l.38-64`.

**Implémente :** [État calculé](../implemente.generated.md#4ecreationcaracteres-liens-et-emplois-tires-au-sort-gmb-gmi)

---

## Destinées d'exemple (GMB)

### Règle

#### Destinée tirée au sort › Tirer sa Destinée

**Avec le Talent *Destinée***, écris la prédiction de ta mort ou tire-la dans cette liste. (GMB 36 l.270)

Table : effectTables/tableau-des-destinees

### Preuves

Cent Destinées d'exemple au d100, pour le Talent Destinée (`GMB 36 l.268-373`). Le Talent laisse la prédiction à l'accord du joueur et du MJ ; une mort qui y correspond laisse au prochain Personnage la moitié des PX du défunt (`LDB 10 l.315`).

> « The following is a list of 100 example Doomings to be used with the Doomed Talent. » — GMB 36 l.270

**Lecture du jeu** : le héros écrit sa prédiction ou la tire, une seule fois ; la Destinée que nomme son Talent est déjà la sienne.

**Sources RAW** : `GMB 36 l.268-373`, `LDB 10 l.315`.

**Implémente :** [État calculé](../implemente.generated.md#4ecreationdestinees-d-exemple-gmb)

---

## Options de création — Longue Barbe, sang d'Aenarion, elfe ancien

Trois options de deux livres de peuple (`src/data/options-de-creation.json`), chacune sous sa règle optionnelle, éteinte par défaut, aux deux éditions. Le joueur les prend à l'étape « Options », après sa Carrière ; elles s'effacent avec l'espèce qui les ouvre.

### Longue Barbe (Nain)

> « The Character immediately reduces their Fate and Fortune scores by 1. If the Character has 0 Fate, they instead reduce their Resilience and Resolve scores by 1. »
> — `DPG 19 l.99`

- **Âge** : « a good 120 years or more » (`DPG 19 l.101`). Le livre ne donne pas de dé : l'âge se saisit (maison).
- **Statut devant les Nains** : voir [`carrieres.md`](carrieres.md) (Statut devant un seul public) (`DPG 19 l.101`).
- **+10** aux Tests qui évitent un État et à ceux qui en retirent un (`DPG 19 l.103`). Un Test y répond quand son échec pose un État au testeur ou que sa réussite en retire un.
- **En jeu** : un Nain d'âge suffisant qui reçoit un Point de Destin en récompense peut y renoncer pour devenir Longue Barbe, sans la perte de la création (`DPG 19 l.105`).

### Sang d'Aenarion (Haut Elfe)

> « High Elf nobles can choose to determine whether they come from the line of Aenarion — with a 5% chance. Other High Elves have a 1% chance. Alternatively, you may determine this with your GM. »
> — `HEPG 19 l.13`

- **Accès** : un d100, 5 % pour un noble, 1 % sinon ; une seconde règle optionnelle le laisse au choix.
- **Talent** : +1 Point de Destin à la création (`HEPG 19 l.17`), et un prodige au choix : magique, les sorts à moitié prix (`HEPG 19 l.23`) ; martial, sept Talents à moitié prix (`HEPG 19 l.25`). La moitié s'arrondit au supérieur (maison).
- **Chaque semaine** : Test de Calme Accessible (+20), ou le Yenlui passe au Sombre (`HEPG 19 l.19`).
- **Folie de Khaine** : une corruption mentale tirée à la création, qui ne compte comme une Mutation pour aucune règle (`HEPG 19 l.27`).

| 1d100 | Corruption mentale (`HEPG 19 l.31-38`) |
|---|---|
| 01-20 | Hollow Heart |
| 21-40 | Profane Urgency |
| 41-60 | Thrill Hunter |
| 61-74 | Tortured Visions |
| 75-89 | Unending Malice |
| 90-00 | Unholy Rage |

### Elfe ancien (Haut Elfe)

> « For each Time an Elder has lived through – not including the Time of Ending but including the Time of their birth – generate a Career that the Elder pursued during that Time. »
> — `HEPG 20 l.9`

- **Carrières vécues** : une par époque, 10 Augmentations si elle est choisie, 15 si elle est tirée, au plus 5 par Compétence et par époque, sur les Compétences de son premier Niveau (`HEPG 20 l.9`). Exemple chiffré : `HEPG 20 l.11-15`.
- **Fardeaux** : ceux de toutes les époques vécues se cumulent, sauf le Test du Yenlui, celui de la plus ancienne (`HEPG 20 l.11`).
- **L'époque se choisit**, puis l'âge dans sa plage ; un âge tiré hors d'elle ne la change pas (`HEPG 20 l.5`, maison pour l'âge tiré).

| Époque de naissance | Âge | Âge aléatoire | Fardeau | Test de Calme de chaque semaine |
|---|---|---|---|---|
| Time of Steel (`HEPG 20 l.22`) | 130-210 | 120 + 9d10 | 1 Point supplémentaire au lieu de 2 | Facile (+40) |
| Time of Incursion (`HEPG 20 l.23`) | 210-350 | 200 + 15d10 | 5 Points de Corruption | Accessible (+20) |
| Time of Voyages (`HEPG 20 l.24`) | 350-610 | 320 + 30d10 | 1 Activité au plus entre deux aventures, hors devoirs | Intermédiaire (+0), jusqu'au Clair |
| Time of the Sage (`HEPG 20 l.25`) | 610-870 | 580 + 30d10 | Préjugé (Humains) | Complexe (−10) |
| Time of Shadows (`HEPG 20 l.26`) | 870+ | 840 + 30d10 | Destin, Chance, Résilience et Détermination à 0, sans hausse à la création | Difficile (−20) |

**Priorités** : le sang d'Aenarion passe avant le Yenlui, qui passe avant l'âge (`HEPG 20 l.30`). Le Point de Destin du sang s'ajoute donc après la mise à 0 de l'époque des Ombres.

**Voir aussi** : [Yenlui](psychologie.md#yenlui), dont les Tests de chaque semaine déplacent l'état ; ils ne se jouent que sous sa règle optionnelle.

**Sources RAW** :
- `DPG 19 l.95-105` — Longue Barbe
- `HEPG 19 l.13-40` — sang d'Aenarion
- `HEPG 20 l.5-30` — elfe ancien

**Implémente :** [État calculé](../implemente.generated.md#4ecreationelfe-ancien-haut-elfe)

---

## Prétirés officiels — fiches imprimées

Les compagnons de campagne et *Le Zoo impérial* impriment des Personnages prêts à jouer, sans tirage : ligne « Initiales », « Augmentation » et « Courantes », Compétences et Talents à leur Augmentation, possessions, « Richesse de départ » (un nombre de d10 d'une monnaie), « Apparence et personnalité », « Historique » et « Secrets ». Où vit chaque fiche :

| Prétiré | Fiche | Apparence et personnalité | Historique | Secrets |
|---|---|---|---|---|
| Harbull Piedvelu | `EDOC 16 l.421` | `EDOC 16 l.549` | `EDOC 16 l.555` | `EDOC 16 l.561` |
| Werner Murrmann | `EDOC 16 l.577` | `EDOC 16 l.704` | `EDOC 16 l.712` | `EDOC 16 l.718` |
| Wanda Weltschmertz | `EDOC 16 l.734` | `EDOC 16 l.855` | `EDOC 16 l.861` | `EDOC 16 l.865` |
| Johann « Dam'de nage » Dassbüt | `EDOC 16 l.887` | `EDOC 16 l.1012` | `EDOC 16 l.1020` | `EDOC 16 l.1026` |
| Malmir Giluviel | `EDOC 16 l.1042` | `EDOC 16 l.1167` | `EDOC 16 l.1175` | `EDOC 16 l.1183` |
| Kirsten Krank | `EDOC 16 l.1199` | `EDOC 16 l.1315` | `EDOC 16 l.1327` | `EDOC 16 l.1335` |
| Sigrid Sommerfeld | `MSRC 19 l.498` | `MSRC 19 l.635` | `MSRC 19 l.641` | `MSRC 19 l.645` |
| Erina Eberhauer | `PDTP 01 l.3` | `PDTP 01 l.157` | `PDTP 01 l.163` | `PDTP 01 l.167` |
| Golthog | `PDTP 01 l.204` | `PDTP 01 l.355` | `PDTP 01 l.361` | `PDTP 01 l.367` |
| Erich Massenbach | `ZI 14 l.55` | `ZI 14 l.180` | `ZI 14 l.180` | `ZI 14 l.202` |
| Jorunn Gromsdottir | `ZI 14 l.219` | `ZI 14 l.359` | `ZI 14 l.365` | `ZI 14 l.369` |
| Lynathryn Chantenuit | `ZI 14 l.386` | `ZI 14 l.490` | `ZI 14 l.496` | `ZI 14 l.510` |
| Theodosius Schreiber | `ZI 14 l.527` | `ZI 14 l.666` | `ZI 14 l.672` | `ZI 14 l.684` |
| Vasya Ghorshkov | `ZI 14 l.700` | `ZI 14 l.817` | `ZI 14 l.823` | `ZI 14 l.827` |
| Kistiane Brockdorf | `ZI 14 l.848` | `ZI 14 l.974` | `ZI 14 l.980` | `ZI 14 l.984` |

Spécialisations imprimées par ces fiches : Bon marcheur (Rural) `EDOC 16 l.493`, Musicien (Mandoline) `EDOC 16 l.1110`, Savoir (Ostermark) `ZI 14 l.761`.

**Statut du niveau atteint et Richesse de départ.** Les prétirés du *Zoo impérial* sont au niveau 2 de leur carrière (1000 PX dépensés), et leur Richesse de départ se tire au Statut de ce niveau, au barème de la création (`LDB 05 l.578-583`) : Erich Massenbach, Artiste, Argent 3, 3d10 pistoles d'argent (`ZI 14 l.57-62`, `ZI 14 l.97-99`) ; Jorunn Gromsdottir, Apothicaire, Argent 1, 1d10 pistoles (`ZI 14 l.223-225`, `ZI 14 l.269`) ; Lynathryn Chantenuit, Chasseur, Bronze 4, 8d10 sous de cuivre (`ZI 14 l.390-392`, `ZI 14 l.432`) ; Theodosius Schreiber, Érudit, Argent 2, 2d10 pistoles d'argent (`ZI 14 l.529-531`, `ZI 14 l.632`).

### Jeu sans MJ (règle 7) — entrée d'un héros au niveau N

Le RAW ne dit pas comment un héros entre au-delà du niveau 1. Arbitrage du 2026-11-29, verbatim au ticket #5303 : créé au niveau 1, le héros reçoit les PX qu'il faut et les dépense selon le plan conseillé du noyau, en 4e comme en 5e, comme les prétirés du Zoo impérial. Sa Richesse de départ se tire au Statut du niveau atteint, comme celle des prétirés ci-dessus ; ses possessions sont celles de la création au niveau 1 seulement, sans dotation des niveaux suivants (même arbitrage). Précision du 2026-12-02, verbatim au ticket #5601 : « Pour niveau N, sa corresponds aussi avec l'équipement attendu par son plan » : entré au-delà du niveau 1, une fois ses PX dépensés et le niveau atteint, le héros reçoit et porte l'équipement que le plan de carrière de son archétype attend à ce niveau et qu'il ne possède pas (`equiperDuPlan`), ses dotations d'initialisation remises d'abord ; entré au niveau 1, il ne reçoit que les objets de sa création (`LDB 05 l.572`) ; les dotations des niveaux suivants restent hors de ses possessions de création. Code : `porterAuNiveau`, `equiperDuPlan` et `planDuNiveau`, guidé par le plan de carrière de l'archétype (`planDe`, `src/data/plans-de-carriere.json`, valeur maison, #5600) (`src/noyau/monde/planDuNiveau.ts`), `richesseDeLEngagement` (`src/noyau/creation/engagement.ts`).

---

## Sources RAW

| Ref code | Source |
|----------|--------|
| `LDB 04 l.XX` | Livre de Base VF corrigé, chapitre 04 (Les pouvoirs en place) |
| `LDB 05 l.XX` | Livre de Base VF corrigé, chapitre 05 (Humains (Reiklanders)) |
| `LDB 10 l.715` | Livre de Base VF corrigé, chapitre 10 — Magie mineure à la création |
| `Middenheim ANNEXE II l.XX` | Middenheim la Cité du Loup Blanc, Annexe II |
| `ADE I ANNEXE I l.XX` | Archives de l'Empire vol. 1, Annexe I |
| `ADE II 09 l.XX` | Les Archives de l’Empire vol. 2, chapitre 09 — Annexe I |
| `DPG 22 l.XX` | *Dwarf Player's Guide* (VO), chapitre 22 — *Grudges* |
| `ADE II 02 l.XX` | Les Archives de l’Empire vol. 2, chapitre 02 — Les ogres |
| `NADJ 15 l.XX` | Nuits agitées et dures journées, chapitre 15 — Gnomes |
| `AA 02 l.XX` | Aux Armes, chapitre 02 — Introduction |
| `AA 05 l.XX` | Aux Armes, chapitre 05 — La Tilée et les personnages tiléens |
| `VDM 03 l.XX` | Les Vents de Magie, chapitre 03 — Travaux arcaniques |
| `DPG 19 l.XX` | Dwarf Player's Guide, chapitre 19 — origines naines |
| `HEPG 19 l.XX` | High Elf Player's Guide, chapitre 19 — Blood of Aenarion |
| `HEPG 20 l.XX` | High Elf Player's Guide, chapitre 20 — Elders of the Asur |
| `EDOC 16 l.XX` | L'Ennemi dans l'Ombre — Compagnon, chapitre 12 — prétirés |
| `MSRC 19 l.XX` | Mort sur le Reik — Compagnon, chapitre 17 — prétiré |
| `PDTP 01 l.XX` | Le Pouvoir derrière le Trône — Prétirés |
| `ZI 14 l.XX` | Le Zoo impérial, Expéditions prévues — prétirés |

---

## Voir aussi

- [`carrieres.md`](carrieres.md) — Schémas de progression, compétences/talents par niveau, liste complète des Carrières
- [`competences.md`](competences.md) — Définitions des Compétences, valeur de test
- [`talents.md`](talents.md) — Définitions des Talents, effets
- [`avancement.md`](avancement.md) — Coûts PX, changement de Carrière
- [`destin.md`](destin.md) — Destin/Résilience/Chance/Détermination en jeu
- [`caracteristiques.md`](caracteristiques.md) — Définitions des Caractéristiques, Bonus, usage en combat

---

## Implémenté

| Mécanique | Fichier(s) code |
|-----------|----------------|
| Tirage espèce d100 / +20 PX | `src/engine/creation.ts l.31, 62` — `LDB 04 l.91/93` |
| Tirage carrière d100 / +50/+25 PX | `src/engine/creation.ts l.32-33, 74` — `LDB 05 l.210-211` |
| Tirage 2d10 Caractéristiques / +50/+25 PX | `src/engine/creation.ts l.34-35` · `src/engine/character.ts l.315` — `LDB 05 l.337-385` |
| Profils d'espèce (bonus de Caractéristique) | `src/data/species.json` |
| Blessures = BF+(2×BE)+BFM | `src/engine/characteristics.ts` |
| Richesse initiale (Bronze/Argent/Or × Standing) | `src/engine/creation.ts l.11, 102` — `LDB 05 l.578-583` |
| Âge par espèce (15+d10 / 15+10d10 / …) | `src/engine/creation.ts l.109` — `LDB 05 l.705-711` |
| Taille par espèce (145+5d10 cm / …) | `src/engine/creation.ts l.114` — `LDB 05 l.728` |
| Taille des humains, un dé en plus sur un 10 (règle optionnelle `creation-taille-au-de-en-plus`) | `src/data/races.json` (`taille.deEnPlus`) · `src/engine/creation.ts` (`seLanceUnAUn`, `desDuTrait`) — `LDB 05 l.724` |
| Couleur des yeux (choix ou 2d10, deux lancers chez les elfes) | `src/engine/creation.ts` · `src/noyau/creation/brouillon.ts` — `LDB 05 l.703, l.716, l.742-754` |
| Couleur des cheveux (2d10, table par espèce) | `src/engine/creation.ts l.124` — `LDB 05 l.756-768` |
| 5 Augmentations gratuites sur 3 Caractéristiques de carrière | `src/engine/character.ts l.256, 263` — `LDB 05 l.459/463` |
| 40 Augmentations de Compétences de carrière (max 10 / Comp.) | `src/engine/character.ts` (`CAREER_SKILL_ADVANCES`) · `src/noyau/creation/brouillon.ts` |
| Magie mineure : BFM sorts mémorisés à la création | `src/noyau/creation/brouillon.ts` (`choixDeSortsDuBrouillon`) — `LDB 10 l.715` |
| Compétences/Talents des Races LDB | `src/data/species.json` |

---

## Les Humains

### Règle

#### Création › L'Humain

Table : especes/humains-reiklander

#### Création › Carrière à tirer

Table : carrieresAleatoires/humain <!-- 4e -->

Avant de lancer, tu peux choisir de remplacer les Riverains par les Côtiers : (MDG 09 l.9) <!-- 4e -->

Table : carrieresAleatoires/cotiers-humain <!-- 4e -->

#### Création › Carrière en Lustrie

**Pour qui vit en Lustrie depuis un moment.** Un nouveau venu peut garder la table habituelle. (Lustria 82 l.41)

| 1d100 | Carrière |
|---|---|
| 01 | Apothicaire |
| 02 | Ingénieur |
| 03–04 | Interprète |
| 05 | Nonne |
| 06 | Médecin |
| 07–11 | Prêtre |
| 12–13 | Érudit |
| 14 | Sorcier |
| 15 | Agitateur |
| 16–17 | Artisan |
| 18–19 | Mendiant |
| 20 | Enquêteur |
| 21–22 | Marchand |
| 23–24 | Ratier |
| 25 | Bourgeois |
| 26 | Milicien |
| 27 | Conseiller |
| 28 | Artiste |
| 29 | Duelliste |
| 30 | Émissaire |
| 31 | Noble |
| 32–34 | Serviteur |
| 35 | Espion |
| 36 | Intendant |
| 37 | Bailli |
| 38 | Sorcier de village |
| 39 | Herboriste |
| 40–41 | Chasseur |
| 42 | Mineur |
| 43 | Oracle |
| 44 | Éclaireur |
| 45–48 | Villageois |
| 49 | Chasseur de primes |
| 50–51 | Saltimbanque |
| 52–53 | Flagellant |
| 54 | Messager |
| 55 | Colporteur |
| 56–57 | Survivaliste |
| 58–59 | Défricheur |
| 60 | Répurgateur |
| 61 | Batelier |
| 62 | Nautonier |
| 63–64 | Patrouilleur fluvial |
| 65–66 | Femme du fleuve |
| 67–70 | Marin |
| 71 | Contrebandier |
| 72–73 | Débardeur |
| 74 | Naufrageur |
| 75–76 | Entremetteur |
| 77 | Charlatan |
| 78 | Receleur |
| 79–81 | Pilleur de tombes |
| 82–84 | Hors-la-loi |
| 85 | Rançonneur |
| 86–87 | Voleur |
| 88 | Sorcier dissident |
| 89–90 | Cavalier |
| 91 | Garde |
| 92 | Chevalier |
| 93–94 | Gladiateur |
| 95 | Spadassin |
| 96–99 | Soldat |
| 00 | Prêtre guerrier |

(Lustria 82 l.47-110)

**Riverains** : avec *La Mer des Griffes*, remplace-les par les Côtiers. (Lustria 82 l.116)

#### Création › Nom

Un prénom et un nom de famille. Le nom vient souvent d'un métier (Bauer, fermier ; Schmidt, forgeron), d'un trait (Stark, fort ; Lang, grand) ou du lieu de naissance (d'Auerswald). Un noble ajoute « von » et sa terre. (LDB 05 l.596, LDB 05 l.605, LDB 05 l.607)

**Prénoms du Reikland** : Adhemar, Anders, Artur, Beatrijs, Clementia, Detlev, Erika, Frauke, Frederich, Gerner, Gertraud, Haletha, Heinrich, Helga, Henryk, Irmina, Jehanne, Karl, Kruger, Lorelay, Marieke, Sebastien, Sigfreda, Talther, Talunda, Ulrich, Ulrika, Werther, Willelma, Wilryn. (LDB 05 l.598)

#### Création › Âge et apparence

- **Âge** : 15 + 1d10 ans. (LDB 05 l.709-711)
- **Taille** : 145 cm + 5d10, et chaque 10 ajoute un dé. (LDB 05 l.724, LDB 05 l.726-728)
- **Yeux et cheveux** : choisis, ou lance 2d10 pour chacun. (LDB 05 l.703)

| 2d10 | Yeux | Cheveux |
|---|---|---|
| 2 | Au choix | Blond blanc |
| 3 | Vert | Blond doré |
| 4 | Bleu pâle | Blond roux |
| 5–7 | Bleu | Brun doré |
| 8–11 | Gris pâle | Brun clair |
| 12–14 | Gris | Brun foncé |
| 15–17 | Marron | Noir |
| 18 | Noisette | Auburn |
| 19 | Marron foncé | Roux |
| 20 | Noir | Gris |

(LDB 05 l.744-754, LDB 05 l.758-768)

#### Origines › Tiléen

Table : especes/humains-tileens

- **De Luccini** : tu peux échanger un Talent de départ contre *Destinée*. (AA 05 l.120)
- **Né dans l'Empire** : un humain du Reikland, avec Langue (Tiléen) à la place de Langue (Wastelander). (AA 05 l.126)

#### Origines › Altdorf, rive sud

Table : especes/humains-altdorf-rive-sud

#### Origines › Altdorf, quartier Est

Table : especes/humains-altdorf-quartier-est

#### Origines › Altdorf, Hexxerbezrik

Table : especes/humains-altdorf-hexxerbezrik

#### Origines › Altdorf, Docks

Table : especes/humains-altdorf-docks

---

## Les Nains

### Règle

#### Création › Le Nain

Table : especes/nains

Beaucoup de nains ont la Psychologie **Animosité (elfes)**. Le groupe peut s'en passer pour éviter les tensions entre joueurs. (LDB 05 l.76) <!-- option: Animosité (elfes) -->

#### Création › Carrière à tirer

Table : carrieresAleatoires/nain <!-- 4e -->

Avant de lancer, tu peux choisir de remplacer les Riverains par les Côtiers : (MDG 09 l.9) <!-- 4e -->

Table : carrieresAleatoires/cotiers-nain <!-- 4e -->

#### Création › Carrière en Lustrie

**Pour qui vit en Lustrie depuis un moment.** Un nouveau venu peut garder la table habituelle. (Lustria 82 l.41)

| 1d100 | Carrière |
|---|---|
| 01 | Apothicaire |
| 02–04 | Ingénieur |
| 05–06 | Interprète |
| 07 | Médecin |
| 08–09 | Érudit |
| 10–11 | Agitateur |
| 12–17 | Artisan |
| 18 | Mendiant |
| 19–20 | Enquêteur |
| 21–25 | Marchand |
| 26 | Ratier |
| 27–28 | Bourgeois |
| 29–30 | Milicien |
| 31–32 | Conseiller |
| 33 | Artiste |
| 34 | Duelliste |
| 35–36 | Émissaire |
| 37 | Noble |
| 38 | Serviteur |
| 39 | Espion |
| 40 | Intendant |
| 41 | Bailli |
| 42–43 | Chasseur |
| 44–48 | Mineur |
| 49 | Éclaireur |
| 50–53 | Villageois |
| 54–56 | Chasseur de primes |
| 57–58 | Saltimbanque |
| 59–60 | Messager |
| 61 | Colporteur |
| 62–65 | Survivaliste |
| 66–67 | Défricheur |
| 68 | Batelier |
| 69 | Nautonier |
| 70–71 | Femme du fleuve |
| 72–74 | Marin |
| 75 | Contrebandier |
| 76–77 | Débardeur |
| 78 | Naufrageur |
| 79–80 | Receleur |
| 81–82 | Hors-la-loi |
| 83 | Rançonneur |
| 84 | Voleur |
| 85–86 | Garde |
| 87–89 | Gladiateur |
| 90–92 | Spadassin |
| 93–95 | Soldat |
| 96–00 | Tueur |

(Lustria 82 l.47-110)

#### Création › Nom

Un prénom court (Alrik, Bronda, Fenna, Gottri, Snorri), un nom de famille et un nom de clan. Le nom de famille est celui d'un parent suivi de **–sson** (fils), **–sdottir** (fille), **–snev** (neveu) ou **–sniz** (nièce) : Ariksson, Grunnasdottir. Un surnom mérité le remplace : Porte-hache, Barbe fourchue. (LDB 05 l.611, LDB 05 l.617, LDB 05 l.623-633, LDB 05 l.635, LDB 05 l.637)

**Clans nains du Reikland** : Ardrungan, Bryntok, Gazani, Gromheld, Harrazling, Unboki. **Des Montagnes Grises** : Dokkintroll, Ganvalgger, Kvitang, Thrungtak, Wyrgrinti, Zankonk. (LDB 05 l.643, LDB 05 l.645)

#### Création › Âge et apparence

- **Âge** : 15 + 10d10 ans. (LDB 05 l.709-711)
- **Taille** : 130 cm + 3d10. (LDB 05 l.726-728)
- **Yeux et cheveux** : choisis, ou lance 2d10 pour chacun. (LDB 05 l.703)

| 2d10 | Yeux | Cheveux |
|---|---|---|
| 2 | Houille | Blanc |
| 3 | Plomb | Gris |
| 4 | Acier | Blond pâle |
| 5–7 | Bleu | Doré |
| 8–11 | Brun terre | Cuivre |
| 12–14 | Marron foncé | Bronze |
| 15–17 | Noisette | Brun |
| 18 | Vert | Brun foncé |
| 19 | Cuivre | Brun roux |
| 20 | Or | Noir |

(LDB 05 l.744-754, LDB 05 l.758-768)

---

## Les Halflings

### Règle

#### Création › Le Halfling

Table : especes/halflings

#### Création › Carrière à tirer

Table : carrieresAleatoires/halfling <!-- 4e -->

Avant de lancer, tu peux choisir de remplacer les Riverains par les Côtiers : (MDG 09 l.9) <!-- 4e -->

Table : carrieresAleatoires/cotiers-halfling <!-- 4e -->

#### Création › Carrière en Lustrie

**Pour qui vit en Lustrie depuis un moment.** Un nouveau venu peut garder la table habituelle. (Lustria 82 l.41)

| 1d100 | Carrière |
|---|---|
| 01 | Apothicaire |
| 02 | Ingénieur |
| 03–04 | Interprète |
| 05–06 | Médecin |
| 07–08 | Érudit |
| 09–10 | Agitateur |
| 11–15 | Artisan |
| 16–19 | Mendiant |
| 20–21 | Enquêteur |
| 22–25 | Marchand |
| 26–28 | Ratier |
| 29–30 | Bourgeois |
| 31–32 | Milicien |
| 33 | Conseiller |
| 34–35 | Artiste |
| 36 | Émissaire |
| 37–42 | Serviteur |
| 43 | Espion |
| 44 | Intendant |
| 45 | Bailli |
| 46–48 | Herboriste |
| 49–50 | Chasseur |
| 51 | Mineur |
| 52 | Éclaireur |
| 53–56 | Villageois |
| 57 | Chasseur de primes |
| 58–60 | Saltimbanque |
| 61–62 | Messager |
| 63 | Colporteur |
| 64–65 | Survivaliste |
| 66–68 | Défricheur |
| 69 | Batelier |
| 70 | Nautonier |
| 71 | Patrouilleur fluvial |
| 72–73 | Femme du fleuve |
| 74–76 | Marin |
| 77–79 | Contrebandier |
| 80–82 | Débardeur |
| 83–84 | Entremetteur |
| 85 | Charlatan |
| 86 | Receleur |
| 87–89 | Pilleur de tombes |
| 90 | Hors-la-loi |
| 91 | Rançonneur |
| 92–95 | Voleur |
| 96 | Garde |
| 97 | Gladiateur |
| 98–00 | Soldat |

(Lustria 82 l.47-110)

#### Création › Nom

Un prénom long et son diminutif (Esméralda, Esme ; Theodosius, Theo), et un nom de clan : Branche-de-frêne, Biscuit-au-gingembre, Pied-de-foin, Pied-court, Boule-d'épines. (LDB 05 l.683, LDB 05 l.687, LDB 05 l.691, LDB 05 l.699)

#### Création › Âge et apparence

- **Âge** : 15 + 5d10 ans. (LDB 05 l.709-711)
- **Taille** : 90 cm + 2d10. (LDB 05 l.726-728)
- **Yeux et cheveux** : choisis, ou lance 2d10 pour chacun. (LDB 05 l.703)

| 2d10 | Yeux | Cheveux |
|---|---|---|
| 2 | Gris clair | Gris |
| 3 | Gris | Paille |
| 4 | Bleu pâle | Roussâtre |
| 5–7 | Bleu | Miel |
| 8–11 | Vert | Châtaigne |
| 12–14 | Noisette | Gingembre |
| 15–17 | Marron | Moutarde |
| 18 | Cuivre | Amande |
| 19 | Marron foncé | Chocolat |
| 20 | Marron foncé | Réglisse |

(LDB 05 l.744-754, LDB 05 l.758-768)

#### Clans › Venir d'un clan <!-- option: Venir d'un clan halfling -->

Garde sept Compétences de halfling et prends-en quatre à ton clan. Le Talent de ton clan remplace un Talent aléatoire. (ADE I 02 l.257, ADE I 02 l.259, ADE I 02 l.261)

Les listes qui suivent sont déjà complètes. (ADE I 02 l.257)

#### Clans › Cendreplaine

Table : especes/halflings-cendreplaine

#### Clans › Basseronce

Table : especes/halflings-basseronce

#### Clans › Tuilecaramel

Table : especes/halflings-tuilecaramel

#### Clans › Piedfoin

Table : especes/halflings-piedfoin

#### Clans › Piedpaille

Table : especes/halflings-piedpaille

#### Clans › Piedfoin-Piedpaille

Table : especes/halflings-piedfoin-piedpaille

#### Clans › Pochégarée

Table : especes/halflings-pochegaree

#### Clans › Havrebas

Table : especes/halflings-havrebas

#### Clans › Rumster

Table : especes/halflings-rumster

#### Clans › Bordécharde

Table : especes/halflings-bordecharde

#### Clans › Pavéderonces

Table : especes/halflings-pavederonces

#### Clans › Fraisedébois

Table : especes/halflings-fraisedebois

---

## Les Hauts Elfes

### Règle

#### Création › Le Haut Elfe

Table : especes/hauts-elfes

#### Création › Carrière à tirer

Table : carrieresAleatoires/haut-elfe <!-- 4e -->

Avant de lancer, tu peux choisir de remplacer les Riverains par les Côtiers : (MDG 09 l.9) <!-- 4e -->

Table : carrieresAleatoires/cotiers-haut-elfe <!-- 4e -->

#### Création › Carrière en Lustrie

**Pour qui vit en Lustrie depuis un moment.** Un nouveau venu peut garder la table habituelle. (Lustria 82 l.41)

| 1d100 | Carrière |
|---|---|
| 01–02 | Apothicaire |
| 03–05 | Interprète |
| 06–07 | Médecin |
| 08–11 | Érudit |
| 12–15 | Sorcier |
| 16–18 | Artisan |
| 19 | Enquêteur |
| 20–24 | Marchand |
| 25–26 | Bourgeois |
| 27 | Milicien |
| 28–29 | Conseiller |
| 30 | Artiste |
| 31 | Duelliste |
| 32–33 | Émissaire |
| 34–36 | Noble |
| 37–38 | Espion |
| 39 | Intendant |
| 40–41 | Herboriste |
| 42–44 | Chasseur |
| 45–46 | Oracle |
| 47–52 | Éclaireur |
| 53–54 | Chasseur de primes |
| 55–57 | Saltimbanque |
| 58 | Messager |
| 59–60 | Survivaliste |
| 61–63 | Défricheur |
| 64 | Batelier |
| 65–69 | Marin |
| 70–79 | Contrebandier |
| 80 | Débardeur |
| 81–82 | Entremetteur |
| 83–85 | Charlatan |
| 86–88 | Hors-la-loi |
| 89–91 | Cavalier |
| 92–93 | Garde |
| 94 | Chevalier |
| 95–96 | Gladiateur |
| 97 | Spadassin |
| 98–00 | Soldat |

(Lustria 82 l.47-110)

#### Création › Nom

**Un prénom, puis une épithète** : Lande de braises, Cœur d'écume, Bruine d'argent. (LDB 05 l.649, LDB 05 l.653, LDB 05 l.657, LDB 05 l.677, LDB 05 l.679)

**Prénom à tirer** : assemble un début, un milieu si tu veux, et une fin. (LDB 05 l.662)

| 1d10 | Début | Milieu | Fin |
|---|---|---|---|
| 1 | Aes | a | andril |
| 2 | Ath | ath | anel |
| 3 | Dor | dia | ellion |
| 4 | Far | en | fin |
| 5 | Gal | for | il |
| 6 | Im | lor | irian |
| 7 | Lin | mar | mor |
| 8 | Mal | ol | nil |
| 9 | Mor | sor | ric |
| 10 | Ullia | than | wing |

(LDB 05 l.664-675)

#### Création › Âge et apparence

- **Âge** : 30 + 10d10 ans. (LDB 05 l.709-711)
- **Taille** : 180 cm + 2d10. (LDB 05 l.726-728)
- **Yeux et cheveux** : choisis, ou lance 2d10 pour chacun. Un elfe lance deux fois pour ses yeux : ils ont deux couleurs. (LDB 05 l.703, LDB 05 l.716)

| 2d10 | Yeux | Cheveux |
|---|---|---|
| 2 | Jais | Argent |
| 3 | Améthyste | Blanc |
| 4 | Aigue-marine | Blond pâle |
| 5–7 | Saphir | Blond |
| 8–11 | Turquoise | Blond intense |
| 12–14 | Émeraude | Blond cuivré |
| 15–17 | Ambre | Blond ambré |
| 18 | Cuivre | Auburn |
| 19 | Citrine | Roux |
| 20 | Or | Noir |

(LDB 05 l.744-754, LDB 05 l.758-768)

---

## Les Elfes sylvains

### Règle

#### Création › L'Elfe sylvain

Table : especes/elfes-sylvains

#### Création › Carrière à tirer

Table : carrieresAleatoires/elfe-sylvain <!-- 4e -->

Avant de lancer, tu peux choisir de remplacer les Riverains par les Côtiers : (MDG 09 l.9) <!-- 4e -->

Table : carrieresAleatoires/cotiers-elfe-sylvain <!-- 4e -->

#### Création › Carrière en Lustrie

**Pour qui vit en Lustrie depuis un moment.** Un nouveau venu peut garder la table habituelle. (Lustria 82 l.41)

| 1d100 | Carrière |
|---|---|
| 01–02 | Interprète |
| 03 | Érudit |
| 04–07 | Sorcier |
| 08–11 | Artisan |
| 12–14 | Conseiller |
| 15–17 | Artiste |
| 18–23 | Émissaire |
| 24–28 | Noble |
| 29–31 | Espion |
| 32–37 | Herboriste |
| 38–46 | Chasseur |
| 47–51 | Oracle |
| 52–62 | Éclaireur |
| 63–64 | Chasseur de primes |
| 65–68 | Saltimbanque |
| 69–70 | Messager |
| 71–74 | Survivaliste |
| 75–78 | Défricheur |
| 79 | Naufrageur |
| 80–85 | Hors-la-loi |
| 86–89 | Cavalier |
| 90–91 | Garde |
| 92–93 | Chevalier |
| 94–95 | Gladiateur |
| 96–00 | Soldat |

(Lustria 82 l.47-110)

#### Création › Nom

**Un prénom, puis une épithète** : Onde filante, Bras de saule, Coureur de vent. (LDB 05 l.649, LDB 05 l.653, LDB 05 l.657, LDB 05 l.677, LDB 05 l.679)

**Prénom à tirer** : assemble un début, un milieu si tu veux, et une fin. (LDB 05 l.662)

| 1d10 | Début | Milieu | Fin |
|---|---|---|---|
| 1 | Aes | a | arha |
| 2 | Ath | ath | anhu |
| 3 | Dor | dia | dda |
| 4 | Far | en | han |
| 5 | Gal | for | loc |
| 6 | Im | lor | noc |
| 7 | Lin | mar | oth |
| 8 | Mal | ol | ryn |
| 9 | Mor | sor | stra |
| 10 | Ullia | than | wyth |

(LDB 05 l.664-675)

#### Création › Âge et apparence

- **Âge** : 30 + 10d10 ans. (LDB 05 l.709-711)
- **Taille** : 180 cm + 2d10. (LDB 05 l.726-728)
- **Yeux et cheveux** : choisis, ou lance 2d10 pour chacun. Un elfe lance deux fois pour ses yeux : ils ont deux couleurs. (LDB 05 l.703, LDB 05 l.716)

| 2d10 | Yeux | Cheveux |
|---|---|---|
| 2 | Ivoire | Bouleau argenté |
| 3 | Anthracite | Blond cendré |
| 4 | Vert lierre | Or rose |
| 5–7 | Vert mousse | Blond miel |
| 8–11 | Châtaigne | Brun |
| 12–14 | Châtaigne | Brun acajou |
| 15–17 | Marron foncé | Brun foncé |
| 18 | Ocre | Brun clair |
| 19 | Châtain clair | Ébène |
| 20 | Violet | Noir bleuté |

(LDB 05 l.744-754, LDB 05 l.758-768)

#### Origines › Elfe du Nordland

C'est presque toujours un Eonir. (Salzenmund 73 l.39)

---

## Les Gnomes

### Règle

#### Création › Le Gnome

Table : especes/gnomes

#### Création › Carrière à tirer

Table : carrieresAleatoires/gnome

#### Création › Nom

Un prénom et le nom du clan de sa mère : Annearil, Frayne, Hawken, Landweth, Peddlar, Scantleburn, Thorne, Trethewey. Prénoms : Elowen, Kerra, Morwen, Tryfena ; Breward, Daveth, Nivet, Talan. (NADJ 15 l.57, NADJ 15 l.63, NADJ 15 l.66, NADJ 15 l.70, NADJ 15 l.72)

#### Création › Âge et apparence

- **Âge** : 20 + 10d10 ans. (NADJ 15 l.80)
- **Taille** : 100 cm + 1d10 × 2,5 cm. (NADJ 15 l.112)
- **Yeux et cheveux** : choisis, ou lance 2d10 pour chacun. (NADJ 15 l.86, NADJ 15 l.98)

| 2d10 | Yeux |
|---|---|
| 2 | Bleu pâle |
| 3 | Bleu |
| 4 | Bleu profond |
| 5–7 | Turquoise |
| 8–11 | Vert pâle |
| 12–14 | Noisette |
| 15–17 | Brun pâle |
| 18 | Brun |
| 19 | Brun foncé |
| 20 | Violet |

(NADJ 15 l.86-92)

| 2d10 | Cheveux |
|---|---|
| 2 | Noir |
| 3 | Brun foncé |
| 4–6 | Brun |
| 7–10 | Brun pâle |
| 11 | Auburn |
| 12–14 | Roux |
| 15–17 | Blond roux |
| 18 | Blond doré |
| 19 | Blond platine |
| 20 | Blanc |

(NADJ 15 l.98-104)

---

## Les Ogres

### Règle

#### Création › L'Ogre

Table : especes/ogres

Il n'a accès à l'écriture, aux arts complexes et aux Savoirs avancés qu'avec l'accord du MJ. (ADE II 02 l.241, ADE II 02 l.321)

#### Création › Carrière à tirer

Table : carrieresAleatoires/ogre

#### Création › Nom

Un nom de l'Empire, ou un nom traditionnel à tirer. Son titre compte plus que son nom : « le désosseur ». (ADE II 02 l.327, ADE II 02 l.331, ADE II 02 l.386, ADE II 02 l.388)

Lance deux fois 1d100 et colle le début et la fin : 65 et 19 donnent Tergarthash. (ADE II 02 l.331)

| 1d100 | Début | Fin |
|---|---|---|
| 01 | Ar | abba |
| 02 | Ag | addoo |
| 03 | Az | akka |
| 04 | Bargh | ag |
| 05 | Blag | alloo |
| 06 | Boz | alta |
| 07 | Bur | algoo |
| 08 | Dar | alza |
| 09 | Dergh | angoosh |
| 10 | Duth | annash |
| 11 | Far | argo |
| 12 | Feg | argani |
| 13 | Fer | argloo |
| 14 | Fog | arki |
| 15 | Fuzgh | arkash |
| 16 | Gar | arkuga |
| 17 | Gagh | artha |
| 18 | Geg | artaga |
| 19 | Gez | arthash |
| 20 | Gorg | attha |
| 21 | Grum | ebb |
| 22 | Gurz | edd |
| 23 | Hroth | ek |
| 24 | Keggur | elg |
| 25 | Kug | ell |
| 26 | Kuz | elt |
| 27 | Mag | elg |
| 28 | Mar | elz |
| 29 | Margh | eng |
| 30 | Meg | emm |
| 31 | Merrig | enn |
| 32 | Mor | erg |
| 33 | Morg | ergl |
| 34 | Morz | erk |
| 35 | Mug | erkag |
| 36 | Murg | ert |
| 37 | Murgog | erth |
| 38 | Murz | ett |
| 39 | Muz | ew |
| 40 | Murthig | gat |
| 41 | Nar | getha |
| 42 | Narg | gothish |
| 43 | Nag | gratoo |
| 44 | Nagar | grethi |
| 45 | Naz | grothoo |
| 46 | Nartha | gruta |
| 47 | Ner | guta |
| 48 | Nerg | guttash |
| 49 | Neggim | obbi |
| 50 | Nur | oddi |
| 51 | Nug | okka |
| 52 | Nuggith | olgish |
| 53 | Rar | olloo |
| 54 | Rag | oltush |
| 55 | Raggim | olgtha |
| 56 | Raz | olthi |
| 57 | Razog | onga |
| 58 | Rer | onni |
| 59 | Reg | orgoo |
| 60 | Skr | orglish |
| 61 | Tar | ork |
| 62 | Tag | ort |
| 63 | Tazag | orth |
| 64 | Teg | ott |
| 65 | Terg | rag |
| 66 | Thar | reg |
| 67 | Thag | ret |
| 68 | Thaz | reth |
| 69 | Thegiz | rob |
| 70 | Ther | rok |
| 71 | Thug | roth |
| 72 | Torg | rug |
| 73 | Torz | ruk |
| 74 | Tur | rut |
| 75 | Turg | rutag |
| 76 | Tuz | tag |
| 77 | Var | teg |
| 78 | Varg | thorg |
| 79 | Varz | throg |
| 80 | Ver | throt |
| 81 | Verm | thruta |
| 82 | Vug | thrush |
| 83 | Vuz | ubbsh |
| 84 | Vuzzig | uddoo |
| 85 | Yar | ulgoo |
| 86 | Yamith | ulloo |
| 87 | Yer | ultsh |
| 88 | Yeg | ulgi |
| 89 | Yorgh | ulzish |
| 90 | Yorz | ungish |
| 91 | Yur | unnoo |
| 92 | Yug | urga |
| 93 | Yuz | urka |
| 94 | Zar | urthoo |
| 95 | Zargh | urthu |
| 96 | Zag | urthagish |
| 97 | Zer | urutoo |
| 98 | Zeg | uruzi |
| 99 | Zog | uttish |
| 00 | Zor | yogg |

(ADE II 02 l.336-357, ADE II 02 l.361-382)

#### Création › Âge et apparence

- **Âge** : 15 + 5d10 ans. (ADE II 02 l.278)
- **Taille** : 235 cm + 6d10. (ADE II 02 l.315)
- **Yeux et cheveux** : choisis, ou lance 2d10 pour chacun. (ADE II 02 l.286, ADE II 02 l.305)

| 2d10 | Yeux | Cheveux |
|---|---|---|
| 2 | Gris | Marron |
| 3 | Vert | Acajou |
| 4 | Ambre | Blond cendré |
| 5–7 | Noisette | Marron clair |
| 8–11 | Marron | Lie de vin |
| 12–14 | Marron foncé | Marron foncé |
| 15–17 | Ocre | Noir |
| 18 | Noir | Charbon |
| 19 | Mauve | Noir de jais |
| 20 | Bleu nuit | Bleu nuit |

(ADE II 02 l.286-297, ADE II 02 l.305-311)

---

## Être un Haut Elfe — HEPG 16 à 20

**Source :** HEPG 16 l.13-15, HEPG 16 l.21-26, HEPG 16 l.30-38, HEPG 16 l.44-46, HEPG 16 l.50, HEPG 16 l.56, HEPG 16 l.62-66, HEPG 16 l.72-74, HEPG 17 l.9, HEPG 17 l.13-17, HEPG 17 l.21, HEPG 17 l.27-36, HEPG 18 l.7-13, HEPG 18 l.19-28, HEPG 19 l.11-27, HEPG 19 l.33-42, HEPG 20 l.5-11, HEPG 20 l.21-26, HEPG 20 l.30

### Règle

#### Haut Elfe › Yenlui

**L'équilibre entre la lumière et l'ombre de ton âme.** On le note comme un Trait de psychologie, seulement si tu te conduis à l'extrême : *Yenlui* clair, équilibré ou sombre. (HEPG 16 l.13)

| Ce que tu fais | Tu glisses vers |
|---|---|
| Cruauté | l'ombre |
| Excès de plaisirs | l'ombre |
| Gagner un point de Corruption | l'ombre |
| Bonté exceptionnelle | la lumière |
| Te priver de plaisirs | la lumière |
| Méditer longuement, avec un éclat de pierre de voie ou à un sanctuaire des Cadai | la lumière |

(HEPG 16 l.21-26)

**Le MJ décide** : sur un acte marquant, ou en regardant ta conduite à la fin du mois ou au début d'un intermède. (HEPG 16 l.15)

| Yenlui | Ton âge | Malus |
|---|---|---|
| **Sombre** | jusqu'à 350 ans | Haute Magie −2 DR. Endurance et Force Mentale −1 DR |
| | plus de 350 ans | Haute Magie −3 DR. Endurance et Force Mentale −2 DR, Sociabilité −1 DR |
| | plus de 870 ans | Haute Magie −4 DR. Endurance, Force Mentale et Sociabilité −3 DR. Agilité, Dextérité et Intelligence −2 DR |
| **Clair** | jusqu'à 350 ans | Magie noire −2 DR. Endurance et Initiative −1 DR |
| | plus de 350 ans | Magie noire −3 DR. Endurance et Initiative −2 DR, Sociabilité −1 DR |
| | plus de 870 ans | Magie noire −4 DR. Endurance, Initiative et Sociabilité −3 DR. Capacité de Combat, Capacité de Tir et Force −2 DR |

(HEPG 16 l.44-46, HEPG 16 l.62-64, HEPG 16 l.72-74)

**Équilibré** : aucun malus, à tout âge. (HEPG 16 l.45, HEPG 16 l.63, HEPG 16 l.73)

#### Haut Elfe › Obsession

**À la place de ton Ambition à long terme**, si le MJ est d'accord : ce qui te fait vivre, en bien et en mal. (HEPG 17 l.9)

**Une fois par séance**, dis que réussir ou rater un Test de Psychologie irait contre ton Obsession. Si le MJ est d'accord, tu choisis le résultat sans lancer. (HEPG 17 l.21)

| Yenlui | Le revers |
|---|---|
| Clair | Aucun. Tu prends l'avantage et tu ignores le reste |
| Équilibré | Si tu prends l'avantage, elle peut ensuite te nuire |
| Sombre | Elle peut te nuire même si tu n'en tires rien |

(HEPG 17 l.15-17)

| 1d10 | Obsession |
|---|---|
| 1 | Laisser une grande œuvre, d'art ou de savoir |
| 2 | Voir les Elfes noirs vaincus pour de bon |
| 3 | Faire d'un royaume le premier d'Ulthuan |
| 4 | Rebâtir l'empire des Hauts Elfes à travers le monde |
| 5 | Empêcher toute alliance coûteuse avec Humains ou Nains |
| 6 | Voir ce qu'aucun Elfe n'a vu |
| 7 | Trouver une amitié solide, ou l'amour vrai |
| 8 | Répandre une pensée qui rendra la vie meilleure |
| 9 | Gagner richesse et pouvoir pour protéger les tiens |
| 10 | Maîtriser tes passions et trouver la paix |

(HEPG 17 l.27-36)

#### Haut Elfe › Rêves

**Certains Hauts Elfes rêvent de l'avenir**, si le joueur et le MJ le veulent. (HEPG 18 l.7)

1. **Le MJ décrit un rêve**, fait d'images simples qui évoquent un défi à venir sans le montrer. (HEPG 18 l.7)
2. **Tu peux en faire ton Ambition à court terme.** Sinon, tu l'oublies. (HEPG 18 l.7)
3. **Quand il se réalise**, le MJ te le dit : +1 DR à tes Tests réussis, d'une scène à un jour. (HEPG 18 l.9)
4. **À la fin de la séance**, choisis une nouvelle Ambition à court terme. (HEPG 18 l.11)

**Le rêve se réalise dans les quelques séances qui suivent**, et doit pouvoir le faire de plusieurs façons. (HEPG 18 l.13)

| 1d10 | Rêve | Ce qu'il annonce |
|---|---|---|
| 1 | Ulthuan brûle. Un roi et un général se serrent la main, un dragon s'envole | Laisse faire plus doué que toi. Un ami en péril, ou un désastre pour toi |
| 2 | Deux géants en fer noir se battent dans le ciel. L'un tombe | Une vengeance qui échoue, ou un piège |
| 3 | Un maître sculpte une Elfe dans le marbre blanc | Une tentation, une chose perdue à retrouver, un chef-d'œuvre |
| 4 | Une citadelle dans la tempête, un feu vert aux fenêtres, des harpies | Un bâtiment plein de dangers, ou des ennemis qui se rassemblent |
| 5 | Des vents de couleur te roulent, des mages y flottent, calmes | Un grand sacrifice, ou un projet dangereux |
| 6 | Un noble Elfe serre la main d'un roi nain | Une amitié précieuse, ou la trahison d'un proche |
| 7 | Le dieu aux mains sanglantes enrage : on a dispersé ses trésors | Un objet perdu ou retrouvé, ou un ami qui change de camp |
| 8 | Une forteresse flotte entre les glaces et se prépare à l'éperonnage | Une victoire pour qui ose, ou un effort de trop |
| 9 | Des oiseaux aux ailes de feu tournent en criant | Changer de vie, trouver un but, ou tromper la mort |
| 10 | Un vieux dragon bâille et se rendort | Un danger que tu négliges, ou un lieu mal choisi |

(HEPG 18 l.19-28)

#### Haut Elfe › Sang d'Aenarion

**Descendre du premier roi Phénix** : 5 % de chances pour un noble, 1 % pour un autre Haut Elfe, ou un choix avec le MJ. Tu as alors le Talent *Sang d'Aenarion*. (HEPG 19 l.13)

- **Un point de Destin de plus**, à la création. (HEPG 19 l.17)
- **Chaque semaine**, Test de Calme Accessible (+20), ou ton *Yenlui* devient sombre. (HEPG 19 l.19)

Choisis un don : (HEPG 19 l.21)

| Don | Moitié prix sur |
|---|---|
| **Prodige de la magie** | Tes sorts |
| **Prodige des armes** | *Combat instinctif*, *Véloce*, *Réflexes foudroyants*, *Tireur de précision*, *Vivacité*, *Très fort*, *Guerrier né* |

(HEPG 19 l.23, HEPG 19 l.25)

Et subis la folie de Khaine, un Trait de psychologie qui agit comme une mutation mentale sans compter dans leur limite : (HEPG 19 l.27)

| 1d100 | Folie |
|---|---|
| 01–20 | *Cœur desséché* |
| 21–40 | *Urgence profanatoire* |
| 41–60 | *Accro à l'adrénaline* |
| 61–74 | *Visions torturées* |
| 75–89 | *Infinie malveillance* |
| 90–00 | *Colère impie* |

(HEPG 19 l.33-38)

**Qui connaît tes origines te traite à part** : certains te craignent ou veulent t'éliminer, d'autres t'adulent. (HEPG 19 l.42)

#### Haut Elfe › Jouer un ancien

**Choisis à la création l'époque où tu es né**, et ton âge. Tu as vécu toutes celles qui ont suivi. (HEPG 20 l.5)

| Ton âge | Au hasard | Époque |
|---|---|---|
| 40 à 130 | 30 + 10d10 | De la fin |
| 130 à 210 | 120 + 9d10 | De l'acier |
| 210 à 350 | 200 + 15d10 | De l'incursion |
| 350 à 610 | 320 + 30d10 | Des voyages |
| 610 à 870 | 580 + 30d10 | Du sage |
| 870 et plus | 840 + 30d10 | Des ombres |

(HEPG 20 l.21-26)

**Pour chaque époque vécue, sauf celle de la fin**, une Carrière que tu exerçais alors : tirée au sort, elle te donne 15 Augmentations dans les Compétences de son premier niveau ; choisie, 10. Pas plus de 5 par Compétence et par époque. (HEPG 20 l.9)

Et chaque époque vécue pèse sur toi : (HEPG 20 l.11)

| Époque | Fardeau | Test de Calme de la semaine |
|---|---|---|
| De l'acier | 1 seul Point supplémentaire à placer en Destin ou Résilience, au lieu de 2 | Facile (+40) |
| De l'incursion | 5 points de Corruption | Accessible (+20) |
| Des voyages | 1 Activité au plus entre deux aventures, en plus de tes devoirs | Intermédiaire (+0) |
| Du sage | *Préjugé (Humains)* | Complexe (−10) |
| Des ombres | Toutes ses réserves, Destin et Chance compris, à 0, sans pouvoir monter à la création | Difficile (−20) |

(HEPG 20 l.22-26)

- **Le Test de la semaine** : raté, ton *Yenlui* glisse vers la lumière. Ne garde que celui de ton époque de naissance. Les autres fardeaux s'ajoutent. (HEPG 20 l.11, HEPG 20 l.22-26)
- **Si des règles se contredisent** : le Sang d'Aenarion passe avant le *Yenlui*, qui passe avant l'âge. (HEPG 20 l.30)

### Preuves

> « Yenlui is tracked as a Psychology Trait. If an Elf behaves with moderation or balances the light and dark sides of their nature, there is no need to note Yenlui. However, if an Elf behaves in an extreme manner, their Yenlui may be recorded as either *Yenlui (Light)*, *Yenlui (Balanced)*, or *Yenlui (Dark)*, depending on the behaviour exhibited. » — HEPG 16 l.13

> « The GM may decide that Yenlui is altered as the result of a dramatic act. They may also review an Elf 's general behaviour at the end of each month or at the commencement of any downtime period and adjust Yenlui accordingly. Certain spell effects may only work if a Character is in a particular State, or may oblige them to move to another State. » — HEPG 16 l.15

| Acts of cruelty | Move toward Dark | HEPG 16 l.21 |
|---|---|---|
| Acts of extreme indulgence | Move toward Dark | HEPG 16 l.22 |
| Accruing a Corruption point | Move toward Dark | HEPG 16 l.23 |
| Acts of exceptional kindness | Move toward Light | HEPG 16 l.24 |
| Abstaining from pleasure | Move toward Light | HEPG 16 l.25 |
| Deep meditation with a Wayshard or at a Cadai shrine | Move toward Light | HEPG 16 l.26 |

> « Should an Elf attain a Yenlui State, they will suffer from the modifiers given in the table below. Note that there are some benefits to attaining a particular Yenlui State, though they tend to be in the performance of specific Skills or spells. » — HEPG 16 l.30

> « You risk becoming jaded or fatalistic by overexposure to the light of the Cadai. This can be portrayed as a tendency towards indecisive, aloof, or insensitive behaviour. » — HEPG 16 l.34

> « You have become wicked or deviant by overexposure to the darkness of the Cytharai. This can be portrayed as a tendency towards sadistic, wanton, or sociopathic behaviour. » — HEPG 16 l.38

| Dark | High Magic –2 SL | –1 SL to Toughness and Willpower Tests | HEPG 16 l.44 |
|---|---|---|---|
| Balanced | No modifiers | - | HEPG 16 l.45 |
| Light | Dark Magic –2 SL | –1 SL to Toughness and Initiative Tests | HEPG 16 l.46 |

> « It is not necessary for an Elf to behave differently according to their state of Yenlui. Many Elves are comfortable in either Light or Dark States. However, most Elves are influenced by their State of Yenlui. Those in a Dark State may become agitated, anxious, or brooding. Those in a Light State may become detached, absent-minded, or meditative. » — HEPG 16 l.50

> « The older an Elf gets, the more they suffer from the effects of Yenlui. If portraying an older Elf Character (see page 52), they may gain Light Yenlui simply through dint of being elderly and the effects are more pronounced. Elves who are over 350 years of age suffer from the following modifiers if they are in a particular Yenlui State, » — HEPG 16 l.56

| Dark | High Magic –3 SL | –2 SL to Toughness and Willpower Tests – 1 SL to Fellowship Tests | HEPG 16 l.62 |
|---|---|---|---|
| Balanced | No modifiers |  | HEPG 16 l.63 |
| Light | Dark Magic –3 SL | –2 SL to Toughness and Initiative Tests –1 SL to Fellowship Tests | HEPG 16 l.64 |

> « Elves who are over 870 years of age suffer from the following modifiers if they are in a particular Yenlui State, » — HEPG 16 l.66

| Dark | High Magic – 4 SL | – 3 SL to Toughness, Willpower, and Fellowship Tests – 2 SL to Agility, Dexterity, and Intelligence Tests | HEPG 16 l.72 |
|---|---|---|---|
| Balanced | No modifiers | - | HEPG 16 l.73 |
| Light | Dark Magic – 4 SL | – 3 SL to Toughness, Initiative, and Fellowship Tests – 2 SL to Weapon Skill, Ballistic Skill, and Strength Tests | HEPG 16 l.74 |

> « When selecting a Long-term Ambition, you may, with the GM's approval, make it an Obsession instead. While a Long-term Ambition might be a hope a Character has for the future, an Obsession is a primary motivating force, for both good and ill. » — HEPG 17 l.9

> « Managing an Obsession requires collaboration between the player and GM. Both should understand the nature of the obsession and how it occupies the Character in question. » — HEPG 17 l.13

> « A Character in a Yenlui State of *Yenlui (Light)* controls the pull of Obsessions. In this State, the Character may take the benefits of Obsession and ignore negative effects. » — HEPG 17 l.15

> « If a Character has a Yenlui State of *Yenlui (Balanced)*, they may take benefits of Obsession, but if they do so, they may then be subject to a negative effect of Obsession. » — HEPG 17 l.16

> « If a Character has a Yenlui State of *Yenlui (Dark)*, they may benefit from Obsession if they wish, but may then be subject to the negative effects of Obsession even if they do not seek to benefit from it. » — HEPG 17 l.17

> « Once per session, a player may point out that passing or failing a Psychology Test would go against the spirit of their Obsession. Provided the GM agrees, the player may decide on the result of that Psychology Test without needing to roll. » — HEPG 17 l.21

| 1 | To leave an artistic or scholarly legacy. This involves the planning and creation of a great magnum opus that will find admirers for centuries to come. | HEPG 17 l.27 |
|---|---|---|
| 2 | To see the Dark Elves defeated once and for all. To convince other High Elves that Ulthuan's military needs to be reinforced to meet this goal. | HEPG 17 l.28 |
| 3 | To ensure that a particular kingdom becomes the paramount realm in Ulthuan. This may involve rebuilding a shattered kingdom (such as Yvresse) or maintaining the power of an important kingdom (such as Eataine). | HEPG 17 l.29 |
| 4 | To reestablish High Elf dominions around the world. To convince other High Elves that Ulthuan's navies must be reinforced to meet this goal. | HEPG 17 l.30 |
| 5 | To see that Ulthuan does not risk its people or its treasure in attempts to build alliances with Humans or Dwarfs. | HEPG 17 l.31 |
| 6 | To view sights no other Elf has seen by travelling to distant lands and exploring their remote regions. | HEPG 17 l.32 |
| 7 | To find someone in the world with whom you can fully relate through the forging of a solid friendship or true and lasting love. | HEPG 17 l.33 |
| 8 | To educate others in a system of thought that will lead them to live better lives in time to come. This may be a moral mission, one that seeks to wipe out a source of suffering, or the promotion of a form of pleasure-seeking. | HEPG 17 l.34 |
| 9 | To garner greater wealth and power with which to secure the safety and comfort of your family, friends, or neighbours. | HEPG 17 l.35 |
| 10 | To master your emotions, control your nature, and find inner peace. | HEPG 17 l.36 |

> « If a player and their GM agree, a High Elf can be inclined to Dreams. When this Character sleeps, the GM may decide that they experienced a significant Dream. This Dream should consist of simple, striking images that relate to but do not literally depict an upcoming challenge. If the Character chooses, they can replace their current Short-term Ambition with the Dream. Otherwise, it is forgotten. » — HEPG 18 l.7

> « When a Character encounters the situation foretold in their Dream, the GM should inform them that the Dream has come to pass. During the foretold events, any successful Tests made by the Character benefit from an additional +1 SL. The length of time this period lasts should be no shorter than an encounter and no longer than a day. » — HEPG 18 l.9

> « After a Character's Dream comes true, they may choose a new Short-term Ambition at the end of the session. » — HEPG 18 l.11

> « Foreshadowed events should occur within the subsequent few sessions of gameplay. Since fate is a fickle thing, GMs are advised to describe Dreams that could be fulfilled in multiple ways. The table below provides a selection of Dreams and ideas about what they might mean. » — HEPG 18 l.13

| 1 | *The land of Ulthuan is wracked by war, cities burn, and towers topple. To the south, the king and the general clasp their hands in friendship, and the Dragon takes flight.* ; This Dream recollects the story of Phoenix King Morvael and General Mentheus. Perhaps it urges the dreamer to delegate tasks to those more suited to them. It may warn that a friend faces peril or that disaster looms for the dreamer. | HEPG 18 l.19 |
|---|---|---|
| 2 | *A war rages in the heavens. Two mighty figures wearing suits of black iron clash. After a great struggle, one is cast down, and the other yells in triumph.* ; This Dream reflects Khaine’s victory over Vaul. It may portend that an attempt to exact vengeance will fail or warn that someone is trying to trap the dreamer. | HEPG 18 l.20 |
| 3 | *You have served the master sculptor Oeric all your life. You watch in awe as he chisels fine detail into the hair of an Elf maiden made from bone white marble.* ; The Dream may portend a dangerous temptation, the potential recovery of something thought lost, or the undertaking of a masterwork. | HEPG 18 l.21 |
| 4 | *Storms lash at a high citadel on the northern coast of Ulthuan. A burning green witchfire shines from the narrow windows in the tall towers. Flocks of harpies circle around its tallest towers, and waves crash at its base.* ; A vision of the tower of Anlec may portend a building that contains great dangers or the fact that enemies are secretly mustering their strength to assail you. | HEPG 18 l.22 |
| 5 | *Multicoloured winds cascade about you. You are tumbled about, spinning uncontrollably in the furious cyclone. Figures dressed in the panoply of mages float within the tumult, their expressions calm and focused.* ; This vision of the Great Vortex may indicate that the dreamer must make a great sacrifice to avert disaster or undertake a great or dangerous project. | HEPG 18 l.23 |
| 6 | *A High Elf with noble bearing, wearing clothing that is expertly tailored but has clearly been worn in by years of travel, clasps hands with a Dwarf wearing the regalia of their high kings. They smile in friendship.* ; A vision of Malerion before he tried to claim the Phoenix Throne, befriending the Dwarf high king Snorri Whitebeard. Perversely, this vision may portend either the chance to forge a valuable friendship or that someone close to you will betray you. | HEPG 18 l.24 |
| 7 | *The Bloody-handed God rages. He has been tricked, and his precious treasures have been lost and scattered about, stolen and hidden in the mortal world, where the gods are forbidden to tread.* ; The Dream may portend the loss or theft of a precious item or the chance to discover something that had been lost or stolen in the past. Alternatively, the Dream may warn that people who had previously seemed friendly may have changed their position, or that the dreamer should beware of a lover’s manipulations. | HEPG 18 l.25 |
| 8 | *A fortress floats upon a dark sea. Chill winds blow, and mountains of ice drift through the water. The admiral aboard his dragonship orders his crew to close with the enemy and brace for a ram.* ; The Dream suggests that a great victory may be won if the dreamer takes bold and decisive action. However, paradoxically, it may warn against overextending an effort and risking disaster if a consolidation of recent gains is not taken before greater victory is sought. | HEPG 18 l.26 |
| 9 | *From their roosting sites among alabaster pillars of rock, gigantic birds with wings of flame take to the air, circling about and calling to one another with harsh cries.* ; This vision of Flamespyre Phoenixes may promise the dreamer an opportunity to reinvent themselves, find a new purpose in life, or cheat death. | HEPG 18 l.27 |
| 10 | *The ancient Dragon struggles to rouse itself, but the temperature of the world is not to its liking. It shifts its weight onto its other side and yawns and falls to sleep once more.* ; The Dream may warn that the dreamer is foolish to ignore a growing threat in favour of enjoying easy comforts. Alternatively, the Dream may hint that the current environment is not conducive to a hoped for course of action. | HEPG 18 l.28 |

> « Whether cursed or not, the Blood of Aenarion may find themselves cast in the shadow of Khaine. This can manifest in subtle influences on their character — such as being more assertive, dynamic, or prone to rage. Others are impetuous or even violent, troubled by peculiar visions. Some have physical traits, such as strength, maladies, or something as minor as an unusual eye colour. Almost all are exceptional, marked for potential greatness. » — HEPG 19 l.11

> « High Elf nobles can choose to determine whether they come from the line of Aenarion — with a 5% chance. Other High Elves have a 1% chance. Alternatively, you may determine this with your GM. You gain the *Blood of Aenarion* Talent. » — HEPG 19 l.13

> « You carry the Blood of Aenarion, marking you as a descendant of the first phoenix king. You are marked for an exceptional destiny and gain one additional Fate Point at Character Creation. » — HEPG 19 l.17

> « At the end of each week you must make an **Average (+20) Cool** Test or gain the *Yenlui (Dark)* Psychology Trait. » — HEPG 19 l.19

> « Choose one of the following benefits: » — HEPG 19 l.21

> « **Magical Prodigy:** When purchasing spells, you may halve their normal cost in XP. » — HEPG 19 l.23

> « **Martial Prodigy:** The following Talents may be purchased for half their normal cost: *Combat Reflexes*, *Fleet Footed*, *Lightning Reflexes*, *Marksman*, *Sharp*, *Very Strong*, *Warrior Born.* » — HEPG 19 l.25

> « You are also afflicted by the influence of Khaine. This manifests as Mental Mutation present at Character Creation. This does not count as a Mutation for the purposes of any rules, such as mutation limits or the Sacred Wards spell, instead it is a Psychology Trait with the same effects as a Mental Mutation. Roll on the following table and refer to the rules on page 185 of the core **WFRP Core Rulebook**: » — HEPG 19 l.27

| 01-20 | Hollow Heart | HEPG 19 l.33 |
|---|---|---|
| 21-40 | Profane Urgency | HEPG 19 l.34 |
| 41-60 | Thrill Hunter | HEPG 19 l.35 |
| 61-74 | Tortured Visions | HEPG 19 l.36 |
| 75-89 | Unending Malice | HEPG 19 l.37 |
| 90-00 | Unholy Rage | HEPG 19 l.38 |

> « You should discuss with your GM how to play your Character. Given they are over 16, they have likely attended the phoenix king and visited the Shrine of Asuryan. Your Character's Mutation is, therefore, within the realms of normal Elven personality, if a little extreme at times. Commoners descended from Aenarion may not know of their heritage or may not have been scrutinised at 16. » — HEPG 19 l.40

> « Elves who know of your origins treat you differently to others. Suspicions could boil over into hostility, and some Elves see Aenarion's descendants as inherently dangerous. These include the members of the secretive Cult of the Forbidden Blade, an order of duellists that aims to eliminate any who might take up the Widowmaker. Others may exalt you. Elves who want to revive the glory of Aenarion's days may assume you share their ambitions and attempt to recruit you into their intrigues. » — HEPG 19 l.42

> « The natural lifespan of Elves is far longer than Humans, Dwarfs, or Halflings, with some Elves appearing functionally immortal. Whilst the default age for High Elves is much older than other Characters, players may wish to play even older Asur. With experience comes wisdom and expertise, but also melancholy from witnessing their civilisation's long, unavoidable decline. During the **Adding Detail** step of Character creation (**WFRP,** pages 37-41) you may choose to play an Elder. Elder Characters have lived through spans of many years that correspond to a period of upheaval in Asur society. Decide which Time your Elder Character was born in and determine an age for your Character within that range. The Character has lived through all Times after the Time of their birth. For example, a Character born in the Time of Incursion has also lived through the Time of Steel and the Time of Ending. » — HEPG 20 l.5

> « For each Time an Elder has lived through – not including the Time of Ending but including the Time of their birth – generate a Career that the Elder pursued during that Time. Use the **Random Class and Career Table** on page 59 or choose a Career available for your Character. If you choose a Career, you gain 10 Advances to spend on Skills available to the first level of that Career. If you generate a Career randomly, you instead gain 15 Advances. Either way, you cannot invest more than 5 Advances in any single Skill each Time. » — HEPG 20 l.9

> « In addition, for each Time you have lived through, you also gain Burdens. You gain the Burdens of all Times you have lived through, including the Time of your birth. However, Burdens relating to Yenlui are not cumulative. Instead, the Burden that relates to the earliest age applies. **Example:** *Kim is generating a Sea Guard Character, Seluin of Cothique. She decides to make Seluin an Elder, choosing for her to have been born in the Time of Voyages.* » — HEPG 20 l.11

| 40-130 years old | 30 + 10d10 | Time of Ending | All your life, you have warily anticipated the Rhana Dandra. Whilst you may have been alive during invasions of Ulthuan, you were not of fighting age during the bitterest battles. Your chance to bleed for your homeland will come soon enough. | None – this is the default age range for High Elf Characters. Count from this step to determine how many Times an elder Character has lived through. | HEPG 20 l.21 |
|---|---|---|---|---|---|
| 130-210 years old | 120 + 9d10 | Time of Steel | You were of fighting age during the assault on Naggarond and the invasion of Grom the Paunch. You may have been old enough to participate in other campaigns, such as the defence of Couronne, Prince Sigvald’s invasion of Ulthuan, or the sack of Marienburg. | You begin play with only 1 Extra Point (instead of 2) to spend on either Fate or Resilience. ; At the end of each week make an **Easy (+40) Cool** Test or move towards the *Yenlui (Light)* ‘State. | HEPG 20 l.22 |
| 210-350 years old | 200 + 15d10 | Time of Incursion | You lived through the Great Chaos Incursion – perhaps fighting at the sack of Cothique, the Battle of Finuval Plain, or the Battle at the Gates of Kislev. Between the rampage of the Daemon N’Kari, and the summonings at Wailing Fen. This was a Time when Chaos tainted the very soil of Ulthuan. | You begin play with 5 Corruption points. ; At the end of each week make an **Average (+20) Cool** Test or move towards the *Yenlui (Light)* State. | HEPG 20 l.23 |
| 350-610 years old | 320 + 30d10 | Time of Voyages | You were born in the early days of the reign of Bel-Hathor before humans were welcome on Ulthuan. You may have joined the voyages of Finubar, perhaps witnessing the Vampire Wars firsthand, or been one of the first Sea Elves to return to the Old World. | You may never undertake more than 1 Endeavour between adventures, excluding your Duties & Responsibilities. ; At the end of each week make a **Challenging (+0) Cool** Test or gain the *Yenlui (Light)* State. | HEPG 20 l.24 |
| 610-870 years old | 580 + 30d10 | Time of the Sage | You lived through the centuries of escalating Norscan raids that warned of the growing threat posed by Humanity. It took sorcerous enchantment to drive these lesser beings from the seas of your homeland. | You gain the Prejudice (Humans) Psychology Trait. ; At the end of each week make a **Difficult (-10) Cool** Test or move towards the *Yenlui (Light)* State. | HEPG 20 l.25 |
| 870+ years old | 840 + 30d10 | Time of Shadows | You survived the Night of the Restless Dead, when all the known world was menaced by undead horrors. Those older than 1000 might remember the reigns of phoenix kings before Bel-Hathor, but at your age recalling specifics from your youth is tricky… | Your starting Fate, Fortune, Resilience and Resolve are all set to 0 and cannot rise higher during Character Creation ; At the end of each week make a **Hard (-20) Cool** Test or move towards the *Yenlui (Light)* State. | HEPG 20 l.26 |

> « Some of the options available to High Elf Characters may cause issues when deciding which rules take priority over others. As a default, Blood of Aenarion effects take priority over those derived from *Yenlui* States, which take priority over any effects of old age. » — HEPG 20 l.30

---

## Danse de l'épée — HEPG 30

**Source :** HEPG 30 l.5-7, HEPG 30 l.11, HEPG 30 l.13, HEPG 30 l.17-21, HEPG 30 l.23-27, HEPG 30 l.31-33, HEPG 30 l.37-39, HEPG 30 l.43-45, HEPG 30 l.49-51, HEPG 30 l.55-57, HEPG 30 l.61-63, HEPG 30 l.67-69, HEPG 30 l.71-73, HEPG 30 l.75-77

### Règle

#### Danse de l'épée › L'apprendre

- **Le Talent *Danse de l'épée***, une seule fois. Il te donne le *Rituel de purification*. (HEPG 30 l.11, HEPG 30 l.13)
- **Une autre technique** : 100 PX par technique que tu connais déjà. (HEPG 30 l.13)
- **Il faut une grande épée de Hoeth**, sauf dans quelques colonies perdues, où une épée enchantée de famille peut suffire. (HEPG 30 l.5, HEPG 30 l.7)

#### Danse de l'épée › Le Test

**Test de Corps à corps (À deux mains)**, à +0, ou −30 si ton *Yenlui* est sombre. Réussis si ton DR atteint celui de la technique. (HEPG 30 l.17, HEPG 30 l.21)

- **Raté** : tu perds tout ton Avantage. (HEPG 30 l.17)
- **Échec Stupéfiant** : lance aussi sur la table des Maladresses. (HEPG 30 l.17)

#### Danse de l'épée › Les techniques

| Technique | DR | Effet |
|---|---|---|
| **Rituel de purification** | 1 | Quelques minutes. Au lever du soleil, ton *Yenlui* glisse vers la lumière ; au coucher, vers l'ombre |
| *Envol du Phénix* | 1 | Lance ton épée à Bonus de Force + Bonus de Force Mentale en mètres, avec ses Dégâts et *Perforante*. Par DR de plus, 1 mètre et 1 Dégât. Pas en plein corps à corps |
| *Voie du Soleil* | 1 | *Seigneur de guerre* +1, pendant ton Bonus de Force Mentale en Rounds. Par DR de plus, un niveau ou un Round |
| *Voie du Givre* | 1 | Pendant ton Bonus de Capacité de Combat en Rounds, tes coups ignorent 1 PA. Par DR de plus, ajoute 10 à tes jets de Blessure critique |
| *Voie de la Tempête* | 1 | Pare tous les projectiles avec Corps à corps (À deux mains), pendant ton Bonus d'Initiative en Rounds. Par DR de plus, un Round |
| *Voie de la Pluie* | 2 | +1 DR en Esquive, pendant ton Bonus d'Agilité en Rounds. Par DR de plus, encore +1 DR et un Round |
| *Ombres de Loec* | 2 | Réapparais jusqu'à DR × ton Mouvement en mètres, au moins 5. Les ennemis avec qui tu te battais : Test d'Initiative (+0) ou *Surpris* |
| *Voie du Faucon* | 3 | Une cible à ton Bonus de Force Mentale en mètres : Test de Résistance (−10), ou 10 + DR Dégâts sans compter l'armure, et 2 États *Assourdi*. Par DR de plus, 1 mètre et une cible |
| *Voie des Eaux vives* | 3 | Une attaque contre chaque ennemi au contact et à ta portée, trois contre une *Nuée* |
| *Coup final du Maître* | 4 | La cible réussit un Test d'Esquive (−30), ou subit ton coup avec +4 Dégâts. Par DR de plus, +1 Dégât |

(HEPG 30 l.23-27, HEPG 30 l.31-33, HEPG 30 l.37-39, HEPG 30 l.43-45, HEPG 30 l.49-51, HEPG 30 l.55-57, HEPG 30 l.61-63, HEPG 30 l.67-69, HEPG 30 l.71-73, HEPG 30 l.75-77)

### Preuves

> « Swordmasters are trained in the ancient art of Sword-Dancing. These techniques can only be performed with a pure heart and mind, utilising a form of High Magic with a Greatsword of Hoeth, a blade that is as unique as the Swordmaster who wields it. Every day, at sunrise or sunset, a Swordmaster performs a cleansing ritual with their Greatsword, moving fluidly between thirty basic forms to maintain Yenlui. » — HEPG 30 l.5

> « Though the Way of the Sword is taught primarily to those in the Order of Swordmasters, it is believed there are reclusive High Elf colonies where remnants of the ancient art are still taught. If so, it will be an older form of sword-dancing that does not require a Greatsword of Hoeth but may use an enchanted sword passed down as a family heirloom from the time of Aenarion. » — HEPG 30 l.7

> « You have studied the ancient tradition of Sword-dancing and can now memorise its mystical techniques. You learn the Ritual of Cleansing technique. You can learn additional techniques for 100 XP per technique you currently know. So, if you already know 3 techniques, your next technique costs 300 XP to purchase. » — HEPG 30 l.13

> « With intricate and precise movements of body and blade, you channel magic to perform a Sword-dancing technique. To do this, make a **Melee** (**Two-handed**) Test. If your SL reaches the target number (the SL listed in the individual technique description), you succeed and perform the technique as explained in its description. If you fail, you lose all Advantage. On an Astounding Failure, you must also roll on the **Oops! Table** (**WRFP**, page 160).. » — HEPG 30 l.17

> « Spiritual balance is required to make the best of Sword-dancing. The Difficulty of the Melee (Two-Handed) Test varies according to the Yenlui State of the Character making the Test. » — HEPG 30 l.19

> « **Yenlui (Balanced):** Challenging (+0) **Yenlui (Light):** Challenging (+0) **Yenlui (Dark):** Very Hard (–30) » — HEPG 30 l.21

> « You move with precision through a sequence of thirty intricate forms, gradually entering a meditative trance over several minutes. You may adjust Yenlui depending on the time the ritual is performed: towards Light at sunrise and toward Dark at sunset. » — HEPG 30 l.27

> « With a swift spin, you pivot on the spot, launching your sword in a devastating throw with the grace of a Phoenix taking flight. The blade flies SB + WPB yards and strikes with your weapon's Damage. The attack has the Penetrating Quality and each +1 SL increases the range and Damage by 1. You cannot use this technique while Engaged. » — HEPG 30 l.33

> « You move with the speed of wind, becoming a tempest of steel as your blade whips around inspiring those around you. Gain +1 War Leader Talent (WFRP, page 147) for Willpower Bonus Rounds. For each +1 SL, you can take War Leader again or add an extra Round to the duration.. » — HEPG 30 l.39

> « You strike with chilling precision, bringing death quickly as you target weak spots on your opponent. Any successful strikes on opponents over a period of Weapon Skill Bonus Rounds ignore 1 AP. Critical Wound table rolls are increased by +10 for the duration for each +1 SL on your Sword-dancing Test. » — HEPG 30 l.45

> « You move the blade with the swiftness of the wind, effortlessly intercepting a projectile as though a falling leaf. You may Oppose all missile attacks with Melee (Two-handed) over Initiative Bonus Rounds, increased by 1 Round for each +1 SL on your Sword-dancing Test. Arrows are broken and shot from gunpowder weapons is cleaved in two by the blade. » — HEPG 30 l.51

> « You move with effortless agility, twisting and sidestepping attacks like a whisper in the air. You gain +1 SL to Dodge Tests for a number of Rounds equal to your Agility Bonus. Each +1 SL on your Sword-dancing Test gives you an additional +1 SL to Dodge Tests and adds an extra Round to the duration. » — HEPG 30 l.57

> « You enter a state known as 'shadowfast', moving with such speed that you appear blurred and insubstantial to the naked eye. You appear up to SL x your Movement in yards away (to a minimum of 5 yards). Obstacles and terrain impede movement as normal. Any enemies you were Engaged with before you used this technique must pass a Challenging (+0) Initiative Test or gain the Surprised Condition. » — HEPG 30 l.63

> « You emit a high-pitched whistle along the length of your blade, which amplifies as you match the blade's natural frequency. You target someone within Willpower Bonus yards and inflict piercing pain on their eardrums if they fail a Difficult (–10) Endurance Test. The target immediately suffers 10 + Sword-dancing SL Damage (ignoring Armour, but not TB) and receives 2 Deafened Conditions from the pain. Targets slain by this technique crumple to the ground with blood oozing from their ears. Each +1 SL on your Sword-dancing Test may increase the range and number of targets by 1. » — HEPG 30 l.69

> « You unleash a cascade of strikes that flow seamlessly against those surrounding you. You may make a single attack against all enemies who are Engaged with you and within your weapon's reach. If any of these enemies have the Swarm Trait, you may make three attacks against them. » — HEPG 30 l.73

> « With unnatural speed, you strike in a single fluid movement, the steel glinting in the light as it slices through the air. Your opponent must pass a Very Hard (–30) Dodge Test or be unable to avoid the blow that strikes with +4 to the Damage you cause. Each +1 SL on your Sword-dancing Test adds an extra +1 Damage. » — HEPG 30 l.77

---

## Origines des Hauts Elfes — HEPG 21 à 25

**Source :** HEPG 21 l.11, HEPG 21 l.21-23, HEPG 21 l.31, HEPG 21 l.39, HEPG 21 l.47, HEPG 22 l.11, HEPG 22 l.19-23, HEPG 22 l.31-33, HEPG 22 l.41-43, HEPG 22 l.51, HEPG 24 l.27-28, HEPG 24 l.32-34, HEPG 24 l.38, HEPG 25 l.5, HEPG 25 l.7, HEPG 25 l.9, HEPG 25 l.27, HEPG 25 l.33-76

### Règle

#### Ulthuan › Elfe des mers

- **Un Haut Elfe des comptoirs et des navires**, avec les Caractéristiques de tout Elfe. Choisis ton comptoir, puis le royaume d'Ulthuan d'où vient ta famille. (HEPG 24 l.27-28)
- **Compétences** : Calme, Résistance, Divertissement (Chant), Évaluation, Ragot, Marchandage, Langue (Eltharin), Langue (au choix), Corps à corps (Base), Orientation, Voile, Natation. (HEPG 24 l.32)
- **Talents** : *Sens aiguisé* (Vue), *Vision nocturne*, *Loup de mer* ou *Pied marin*, *Sens de l'orientation* ou *Sixième sens*, *Lire/Écrire*, *Uranai mal dégrossi*. (HEPG 24 l.34)
- **Le Talent *Uranai mal dégrossi*** : devant un Haut Elfe de Caledor, d'Ellyrion, d'Avelorn ou de Saphery, ton Standing baisse de 1. Les autres royaumes n'ont pas ce préjugé. (HEPG 24 l.38)

| 1d100 | Carrière |
|---|---|
| 01–02 | Apothicaire |
| 03–04 | Juriste |
| 05–07 | Mage |
| 08–11 | Médecin |
| 12–14 | Érudit |
| 15–17 | Artisan |
| 18–20 | Enquêteur |
| 21–25 | Marchand |
| 26–27 | Marchand aventurier |
| 28 | Bourgeois |
| 29 | Milicien |
| 30–32 | Conseiller |
| 33 | Esthète |
| 34 | Artiste |
| 35 | Duelliste |
| 36–39 | Émissaire |
| 40–42 | Noble |
| 43–44 | Serviteur |
| 45–48 | Espion |
| 49–51 | Éclaireur |
| 52–55 | Chasseur de primes |
| 56–58 | Saltimbanque |
| 59–61 | Messager |
| 62–65 | Batelier |
| 66–69 | Nautonier |
| 70–74 | Marin |
| 75–77 | Contrebandier |
| 78–79 | Débardeur |
| 80–82 | Entremetteur |
| 83–86 | Charlatan |
| 87 | Hors-la-loi |
| 88 | Cavalier |
| 89–90 | Garde |
| 91 | Chevalier |
| 92–94 | Garde maritime |
| 95 | Gladiateur |
| 96 | Spadassin |
| 97–00 | Soldat |

(HEPG 25 l.33-76)

#### Ulthuan › Quelle table lancer

- **La table du livre de base** est surtout celle des Hauts Elfes du Vieux Monde. Lance plutôt celle de ton origine. (HEPG 25 l.5)
- **Serviteur, Villageois, Nautonier et Débardeur** : des métiers d'Ulthuan, qu'aucun Haut Elfe ne ferait pour des Humains. (HEPG 25 l.7)
- **Pas de Prêtre comme première Carrière.** (HEPG 25 l.9)
- **Un Elfe des mers** peut ensuite suivre toute Carrière ouverte aux Hauts Elfes. (HEPG 24 l.28)
- **Avec *La Mer des Griffes***, la table de la Classe Côtier convient aussi, surtout à un Elfe des mers ou d'un royaume extérieur. (HEPG 25 l.27)

#### Royaumes intérieurs › Caledor

- **Compétences** : Escalade, Calme, Divertissement (Chant), Évaluation, Intimidation, Langue (Eltharin), Commandement, Corps à corps (Base), Orientation, Perception, Projectiles (Arc), Natation. (HEPG 21 l.11)
- **Talents** : *Sens aiguisé* (Vue), *Présence imposante* ou *Déterminé*, *Vision nocturne*, *Lire/Écrire*, *Seconde vue* ou *Obstiné*. (HEPG 21 l.11)

#### Royaumes intérieurs › Ellyrion

- **Compétences** : Soin aux animaux, Emprise sur les animaux, Calme, Divertissement (Chant), Évaluation, Langue (Eltharin), Commandement, Corps à corps (Base), Orientation, Perception, Musicien (au choix), Projectiles (Arc), Chevaucher (Cheval). (HEPG 21 l.21-23)
- **Talents** : *Sens aiguisé* (Vue), *Affinité avec les animaux* ou *Sens de l'orientation*, *Vision nocturne*, *Lire/Écrire*, *Seconde vue* ou *Sixième sens*. (HEPG 21 l.21-23)

#### Royaumes intérieurs › Avelorn

- **Compétences** : Athlétisme, Calme, Divertissement (Chant), Ragot, Intuition, Langue (Eltharin), Commandement, Corps à corps (Base), Orientation, Perception, Musicien (au choix), Projectiles (Arc). (HEPG 21 l.31)
- **Talents** : *Sens aiguisé* (Vue), *Attirant* ou *Artiste*, *Vision nocturne*, *Lire/Écrire*, *Seconde vue* ou *Sixième sens*. (HEPG 21 l.31)

| 1d100 | Carrière |
|---|---|
| 01–04 | Apothicaire |
| 05–09 | Mage |
| 10–12 | Médecin |
| 13–19 | Érudit |
| 20–21 | Artisan |
| 22 | Marchand |
| 23 | Marchand aventurier |
| 24–25 | Conseiller |
| 26–28 | Esthète |
| 29–33 | Artiste |
| 34–35 | Duelliste |
| 36–38 | Émissaire |
| 39–41 | Noble |
| 42–43 | Serviteur |
| 44–45 | Espion |
| 46–47 | Intendant |
| 48–51 | Herboriste |
| 52–55 | Chasseur |
| 56–59 | Éclaireur |
| 60–62 | Villageois |
| 63 | Chasseur de primes |
| 64–69 | Saltimbanque |
| 70–73 | Messager |
| 74 | Batelier |
| 75–77 | Marin |
| 78–79 | Contrebandier |
| 80–83 | Entremetteur |
| 84–86 | Charlatan |
| 87 | Hors-la-loi |
| 88–91 | Cavalier |
| 92–93 | Garde |
| 94–95 | Chevalier |
| 96 | Spadassin |
| 97–99 | Soldat |
| 00 | Maître des épées |

(HEPG 25 l.33-76)

#### Royaumes intérieurs › Saphery

- **Compétences** : Calme, Divertissement (Chant), Évaluation, Langue (Eltharin), Savoir (au choix), Corps à corps (Base), Orientation, Perception, Musicien (au choix), Projectiles (Arc), Recherche. (HEPG 21 l.39)
- **Talents** : *Sens aiguisé* (Vue) ou *Studieux*, *Imperturbable* ou *Perspicace*, *Vision nocturne*, *Lire/Écrire*, *Seconde vue*. (HEPG 21 l.39)

#### Royaumes intérieurs › Eataine

- **Compétences** : Charme, Calme, Divertissement (Chant), Évaluation, Ragot, Langue (au choix), Langue (Eltharin), Commandement, Corps à corps (Base), Perception, Voile, Natation. (HEPG 21 l.47)
- **Talents** : *Sens aiguisé* (Vue), *Négociateur* ou *Perspicace*, *Vision nocturne*, *Lire/Écrire*, *Intrigant* ou *Sixième sens*. (HEPG 21 l.47)

#### Royaumes intérieurs › Carrières des royaumes intérieurs

| 1d100 | Carrière |
|---|---|
| 01–03 | Apothicaire |
| 04–06 | Juriste |
| 07–09 | Mage |
| 10–11 | Médecin |
| 12–14 | Érudit |
| 15–17 | Artisan |
| 18–19 | Enquêteur |
| 20–25 | Marchand |
| 26–27 | Marchand aventurier |
| 28–29 | Bourgeois |
| 30–31 | Milicien |
| 32–33 | Conseiller |
| 34–36 | Esthète |
| 37–38 | Artiste |
| 39–41 | Duelliste |
| 42–45 | Émissaire |
| 46–47 | Noble |
| 48–50 | Serviteur |
| 51–53 | Espion |
| 54–55 | Intendant |
| 56 | Herboriste |
| 57 | Chasseur |
| 58–59 | Éclaireur |
| 60 | Villageois |
| 61 | Chasseur de primes |
| 62–64 | Saltimbanque |
| 65–66 | Messager |
| 67–69 | Batelier |
| 70–72 | Nautonier |
| 73–77 | Marin |
| 78–80 | Contrebandier |
| 81–83 | Entremetteur |
| 84–85 | Charlatan |
| 86–87 | Cavalier |
| 88–89 | Garde |
| 90–91 | Chevalier |
| 92–95 | Garde maritime |
| 96 | Gladiateur |
| 97 | Spadassin |
| 98–99 | Soldat |
| 00 | Maître des épées |

(HEPG 25 l.33-76)

#### Royaumes extérieurs › Tiranoc

- **Compétences** : Soin aux animaux, Calme, Résistance, Divertissement (Chant), Langue (Eltharin), Commandement, Corps à corps (Base), Orientation, Perception, Musicien (au choix), Projectiles (Arc), Natation. (HEPG 22 l.11)
- **Talents** : *Sens aiguisé* (Vue), *Imperturbable* ou *Haine* (Elfes noirs), *Vision nocturne*, *Lire/Écrire*, *Persévérant* ou *Sixième sens*. (HEPG 22 l.11)

#### Royaumes extérieurs › Nagarythe

- **Compétences** : Athlétisme, Calme, Résistance, Divertissement (Chant), Langue (Eltharin), Corps à corps (Base), Orientation, Survie en extérieur, Perception, Projectiles (Arc), Discrétion (Rurale), Natation. (HEPG 22 l.19-23)
- **Talents** : *Sens aiguisé* (Vue), *Imperturbable* ou *Persévérant*, *Haine* (Elfes noirs), *Vision nocturne*, *Lire/Écrire*, *Nomade* ou *Sixième sens*. (HEPG 22 l.19-23)

| 1d100 | Carrière |
|---|---|
| 01–03 | Apothicaire |
| 04–05 | Mage |
| 06–07 | Médecin |
| 08–09 | Érudit |
| 10–12 | Artisan |
| 13–15 | Enquêteur |
| 16 | Marchand |
| 17–18 | Marchand aventurier |
| 19 | Conseiller |
| 20 | Esthète |
| 21 | Artiste |
| 22–24 | Duelliste |
| 25–27 | Émissaire |
| 28–29 | Noble |
| 30–32 | Serviteur |
| 33–37 | Espion |
| 38–39 | Intendant |
| 40–43 | Herboriste |
| 44–48 | Chasseur |
| 49–56 | Éclaireur |
| 57–59 | Villageois |
| 60–64 | Chasseur de primes |
| 65–67 | Saltimbanque |
| 68–70 | Messager |
| 71–74 | Guerrier fantôme |
| 75 | Batelier |
| 76 | Contrebandier |
| 77–78 | Entremetteur |
| 79–82 | Charlatan |
| 83–86 | Hors-la-loi |
| 87–90 | Cavalier |
| 91 | Garde |
| 92–93 | Chevalier |
| 94–95 | Gladiateur |
| 96–97 | Spadassin |
| 98–99 | Soldat |
| 00 | Maître des épées |

(HEPG 25 l.33-76)

#### Royaumes extérieurs › Chrace

- **Compétences** : Calme, Résistance, Divertissement (Chant), Évaluation, Guérison, Langue (Eltharin), Commandement, Corps à corps (Base), Orientation, Survie en extérieur, Perception, Projectiles (Arc), Piégeage. (HEPG 22 l.31-33)
- **Talents** : *Sens aiguisé* (Vue), *Dur à cuire* ou *Œil du chasseur*, *Vision nocturne*, *Lire/Écrire*, *Sixième sens*, *Bon marcheur* (Bois). (HEPG 22 l.31-33)

#### Royaumes extérieurs › Cothique

- **Compétences** : Athlétisme, Calme, Divertissement (Chant), Évaluation, Marchandage, Langue (Eltharin), Corps à corps (Base), Orientation, Perception, Projectiles (Arc), Voile, Natation. (HEPG 22 l.41-43)
- **Talents** : *Sens aiguisé* (Vue), *Pied marin* ou *Dur à cuire*, *Vision nocturne*, *Lire/Écrire*, *Sens de l'orientation* ou *Sixième sens*. (HEPG 22 l.41-43)

#### Royaumes extérieurs › Yvresse

- **Compétences** : Calme, Résistance, Divertissement (Chant), Évaluation, Intuition, Langue (Eltharin), Commandement, Corps à corps (Base), Orientation, Perception, Projectiles (Arc), Natation. (HEPG 22 l.51)
- **Talents** : *Sens aiguisé* (Vue), *Imperturbable* ou *Cœur vaillant*, *Vision nocturne*, *Lire/Écrire*, *Déterminé* ou *Endurci*, *Seconde vue* ou *Sixième sens*. (HEPG 22 l.51)

#### Royaumes extérieurs › Carrières des royaumes extérieurs

| 1d100 | Carrière |
|---|---|
| 01–03 | Apothicaire |
| 04–05 | Juriste |
| 06–08 | Mage |
| 09–12 | Médecin |
| 13–16 | Érudit |
| 17–19 | Artisan |
| 20–21 | Enquêteur |
| 22–24 | Marchand |
| 25–26 | Marchand aventurier |
| 27–29 | Bourgeois |
| 30 | Milicien |
| 31–32 | Conseiller |
| 33–34 | Esthète |
| 35 | Artiste |
| 36 | Duelliste |
| 37–39 | Émissaire |
| 40–42 | Noble |
| 43–44 | Serviteur |
| 45–46 | Espion |
| 47–51 | Intendant |
| 52 | Herboriste |
| 53–55 | Chasseur |
| 56–60 | Éclaireur |
| 61–63 | Villageois |
| 64–66 | Chasseur de primes |
| 67 | Saltimbanque |
| 68–69 | Messager |
| 70–71 | Batelier |
| 72–73 | Nautonier |
| 74–77 | Marin |
| 78 | Contrebandier |
| 79 | Entremetteur |
| 80–81 | Charlatan |
| 82–84 | Hors-la-loi |
| 85–88 | Cavalier |
| 89–91 | Garde |
| 92 | Chevalier |
| 93 | Garde maritime |
| 94–95 | Gladiateur |
| 96 | Spadassin |
| 97–99 | Soldat |
| 00 | Maître des épées |

(HEPG 25 l.33-76)

### Preuves
**Coquilles du livre, corrigées dans les tables :** Chevalier d’un royaume extérieur 92, Artisan d’Avelorn 20–21. Sans cela, des résultats du dé se recouvrent ou manquent.


> « **Skills:** Climb, Cool, Entertain (Singing), Evaluate, Intimidate, Language (Elthárin), Leadership, Melee (Basic), Navigation, Perception, Ranged (Bow), Swim **Talents:** Acute Sense (Sight), Commanding Presence *or* Resolute, Night Vision, Read/Write, Second Sight *or* Strong-minded » — HEPG 21 l.11

> « **Skills:** Animal Care, Charm Animal, Cool, Entertain (Singing), Evaluate, Language (Elthárin), Leadership, Melee (Basic), Navigation, Perception, Play (Any), Ranged (Bow), Ride (Horse) » — HEPG 21 l.21

> « **Talents:** Acute Sense (Sight), Animal Affinity *or*  Orientation, Night Vision, Read/Write, Second Sight *or* Sixth Sense » — HEPG 21 l.23

> « **Skills:** Athletics, Cool, Entertain (Singing), Gossip, Intuition, Language (Elthárin), Leadership, Melee (Basic), Navigation, Perception, Play (Any), Ranged (Bow) **Talents:** Acute Sense (Sight), Attractive *or* Artistic, Night Vision, Read/Write, Second Sight *or* Sixth Sense » — HEPG 21 l.31

> « **Skills:** Cool, Entertain (Singing), Evaluate, Language (Elthárin), Lore (Any), Melee (Basic), Navigation, Perception, Play (Any), Ranged (Bow), Research **Talents:** Acute Sense (Sight) *or* Bookish, Coolheaded *or*  Savvy, Night Vision, Read/Write, Second Sight » — HEPG 21 l.39

> « **Skills:** Charm, Cool, Entertain (Singing), Evaluate, Gossip, Language (Any), Language (Elthárin), Leadership, Melee (Basic), Perception, Sail, Swim **Talents:** Acute Sense (Sight), Dealmaker *or* Savvy, Night Vision, Read/Write, Schemer *or* Sixth Sense » — HEPG 21 l.47

> « **Skills:** Animal Care, Cool, Endurance, Entertain (Singing), Language (Elthárin), Leadership, Melee (Basic), Navigation, Perception, Play (Any), Ranged (Bow), Swim **Talents:** Acute Sense (Sight), Coolheaded *or* Hatred (Dark Elves), Night Vision, Read/Write, Tenacious *or* Sixth Sense » — HEPG 22 l.11

> « **Skills:** Athletics, Cool, Endurance, Entertain (Singing), Language (Elthárin), Melee (Basic), Navigation, Outdoor Survival, Perception, Ranged (Bow), Stealth (Rural), » — HEPG 22 l.19

Swim : `HEPG 22 l.21`.

> « **Talents:** Acute Sense (Sight), Coolheaded *or* Tenacious, Hatred (Dark Elves), Night Vision, Read/Write, Rover *or* Sixth Sense, » — HEPG 22 l.23

> « **Skills:** Cool, Endurance, Entertain (Singing), Evaluate, Heal, Language (Elthárin), Leadership, Melee (Basic), Navigation, Outdoor Survival, Perception, Ranged (Bow), Set Trap » — HEPG 22 l.31

> « **Talents:** Acute Sense (Sight), Hardy *or* Hunter's Eye, Night Vision, Read/Write, Sixth Sense, Strider (Woodlands) » — HEPG 22 l.33

> « **Skills:** Athletics, Cool, Entertain (Singing), Evaluate, Haggle, Language (Elthárin), Melee (Basic), Navigation, Perception, Ranged (Bow), Sail, Swim » — HEPG 22 l.41

> « **Talents:** Acute Sense (Sight), Sea Legs *or* Hardy, Night Vision, Read/Write, Orientation *or* Sixth Sense, » — HEPG 22 l.43

> « **Skills:** Cool, Endurance, Entertain (Singing), Evaluate, Intuition, Language (Elthárin), Leadership, Melee (Basic), Navigation, Perception, Ranged (Bow), Swim **Talents:** Acute Sense (Sight), Coolheaded *or* Stout-hearted, Night Vision, Read/Write, Resolute *or* Implacable, Second Sight or Sixth Sense » — HEPG 22 l.51

> « Roll for your Class and Career on the Sea Elf Careers column on page 59. Roll Attributes as any Elf (see page 33 of the **WFRP Rulebook**). Choose a home enclave where you originate or live. This may affect how you view other species and Human nations. Choose an Ulthuan kingdom as your place of origin » — HEPG 24 l.27

> « although you may never have been there, this connection to the homeland is important to your heritage and allegiances. After your starting Career, a Sea Elf Character can follow any Career open to a High Elf. » — HEPG 24 l.28

> « **Skills:** Cool, Endurance, Entertain (Singing), Evaluate, Gossip, Haggle, Language (Elthárin), Language (Any), Melee (Basic), Navigation, Sail, Swim » — HEPG 24 l.32

> « **Talents:** Acute Sense (Sight), Night Vision, Old Salt *or* Sea Legs, Orientation *or* Sixth Sense, Read/Write, Uncouth Uranai » — HEPG 24 l.34

> « High Elves from the Inner Kingdoms view Sea Elves with faint disapproval. When interacting with High Elves from Caledor, Ellyrion, Avelorn, or Saphery, reduce Standing by 1. Asur from the Outer Kingdoms and Eataine do not harbour such prejudice. » — HEPG 24 l.38

> « When generating a High Elf Character, you can roll for a Career on the table in the **WFRP Rulebook** (which primarily represents High Elves in the Old World) or use the following tables to reflect different origins within Ulthuan. Different options are available for Elves of the relatively civilised Inner Kingdoms, the rather rougher Outer Kingdoms, the exceptional circumstances of life in arboreal Avelorn or the wastes of Nagarythe, and the Sea Elves. » — HEPG 25 l.5

> « Note that certain careers (marked with an \*) are not normally available to High Elves. These are careers High Elves would not suffer to follow under a Human regime, but that play a vital role in Ulthuan. » — HEPG 25 l.7

> « Elf Characters cannot become a Priest as a starting Career (see page 99). » — HEPG 25 l.9

> « Players with access to **Sea of Claws** may prefer to roll on the Seafarer Career table for High Elves on page 63. These Careers are eminently suitable for High Elves, especially Sea Elves and Outer Kingdoms Characters. For the Ship's Gunner, use the alternate Skill for High Elves on page 77 of the book. » — HEPG 25 l.27

| Academics | Apothecary | 01-03 | 01-03 | 01-03 | 01-04 | 01-02 | HEPG 25 l.33 |
|---|---|---|---|---|---|---|---|
| Academics | Lawyer | 04-05 | – | 04-06 | – | 03-04 | HEPG 25 l.34 |
| Academics | Mage | 06-08 | 04-05 | 07-09 | 05-09 | 05-07 | HEPG 25 l.35 |
| Academics | Physician | 09-12 | 06-07 | 10-11 | 10-12 | 08-11 | HEPG 25 l.36 |
| Academics | Scholar | 13-16 | 08-09 | 12-14 | 13-19 | 12-14 | HEPG 25 l.37 |
| Burghers | Artisan | 17-19 | 10-12 | 15-17 | 18-21 | 15-17 | HEPG 25 l.38 |
| Burghers | Investigator | 20-21 | 13-15 | 18-19 | – | 18-20 | HEPG 25 l.39 |
| Burghers | Merchant | 22-24 | 16 | 20-25 | 22 | 21-25 | HEPG 25 l.40 |
| Burghers | Merchant Adventurer | 25-26 | 17-18 | 26-27 | 23 | 26-27 | HEPG 25 l.41 |
| Burghers | Townsman | 27-29 | – | 28-29 | – | 28 | HEPG 25 l.42 |
| Burghers | Watchman | 30 | – | 30-31 | – | 29 | HEPG 25 l.43 |
| Courtiers | Advisor | 31-32 | 19 | 32-33 | 24-25 | 30-32 | HEPG 25 l.44 |
| Courtiers | Aestheticist | 33-34 | 20 | 34-36 | 26-28 | 33 | HEPG 25 l.45 |
| Courtiers | Artist | 35 | 21 | 37-38 | 29-33 | 34 | HEPG 25 l.46 |
| Courtiers | Duellist | 36 | 22-24 | 39-41 | 34-35 | 35 | HEPG 25 l.47 |
| Courtiers | Envoy | 37-39 | 25-27 | 42-45 | 36-38 | 36-39 | HEPG 25 l.48 |
| Courtiers | Noble | 40-42 | 28-29 | 46-47 | 39-41 | 40-42 | HEPG 25 l.49 |
| Courtiers | Servant* | 43-44 | 30-32 | 48-50 | 42-43 | 43-44 | HEPG 25 l.50 |
| Courtiers | Spy | 45-46 | 33-37 | 51-53 | 44-45 | 45-48 | HEPG 25 l.51 |
| Courtiers | Warden | 47-51 | 38-39 | 54-55 | 46-47 | – | HEPG 25 l.52 |
| Peasants | Herbalist | 52 | 40-43 | 56 | 48-51 | – | HEPG 25 l.53 |
| Peasants | Hunter | 53-55 | 44-48 | 57 | 52-55 | – | HEPG 25 l.54 |
| Peasants | Scout | 56-60 | 49-56 | 58-59 | 56-59 | 49-51 | HEPG 25 l.55 |
| Peasants | Villager* | 61-63 | 57-59 | 60 | 60-62 | – | HEPG 25 l.56 |
| Rangers | Bounty Hunter | 64-66 | 60-64 | 61 | 63 | 52-55 | HEPG 25 l.57 |
| Rangers | Entertainer | 67 | 65-67 | 62-64 | 64-69 | 56-58 | HEPG 25 l.58 |
| Rangers | Messenger | 68-69 | 68-70 | 65-66 | 70-73 | 59-61 | HEPG 25 l.59 |
| Rangers | Shadow Warrior | – | 71-74 | – | – | – | HEPG 25 l.60 |
| Riverfolk | Boatman | 70-71 | 75 | 67-69 | 74 | 62-65 | HEPG 25 l.61 |
| Riverfolk | Huffer* | 72-73 | – | 70-72 | – | 66-69 | HEPG 25 l.62 |
| Riverfolk | Seaman | 74-77 | – | 73-77 | 75-77 | 70-74 | HEPG 25 l.63 |
| Riverfolk | Smuggler | 78 | 76 | 78-80 | 78-79 | 75-77 | HEPG 25 l.64 |
| Riverfolk | Stevedore* | – | – | – | – | 78-79 | HEPG 25 l.65 |
| Rogues | Bawd | 79 | 77-78 | 81-83 | 80-83 | 80-82 | HEPG 25 l.66 |
| Rogues | Charlatan | 80-81 | 79-82 | 84-85 | 84-86 | 83-86 | HEPG 25 l.67 |
| Rogues | Outlaw | 82-84 | 83-86 | – | 87 | 87 | HEPG 25 l.68 |
| Warriors | Cavalryman | 85-88 | 87-90 | 86-87 | 88-91 | 88 | HEPG 25 l.69 |
| Warriors | Guard | 89-91 | 91 | 88-89 | 92-93 | 89-90 | HEPG 25 l.70 |
| Warriors | Knight | 91-92 | 92-93 | 90-91 | 94-95 | 91 | HEPG 25 l.71 |
| Warriors | Sea Guard | 93 | – | 92-95 | – | 92-94 | HEPG 25 l.72 |
| Warriors | Pit Fighter | 94-95 | 94-95 | 96 | – | 95 | HEPG 25 l.73 |
| Warriors | Protagonist | 96 | 96-97 | 97 | 96 | 96 | HEPG 25 l.74 |
| Warriors | Soldier | 97-99 | 98-99 | 98-99 | 97-99 | 97-100 | HEPG 25 l.75 |
| Warriors | Swordmaster | 100 | 100 | 100 | 100 | – | HEPG 25 l.76 |

---

## Origines naines — DPG 17, DPG 19, DPG 20

**Source :** DPG 19 l.5, DPG 19 l.11-13, DPG 19 l.19-21, DPG 19 l.27-29, DPG 19 l.35-37, DPG 19 l.43-45, DPG 19 l.51-53, DPG 19 l.59-61, DPG 19 l.67-69, DPG 19 l.75-77, DPG 19 l.83-85, DPG 19 l.91-93, DPG 19 l.99, DPG 19 l.101, DPG 19 l.103, DPG 19 l.105, DPG 19 l.111-140, DPG 19 l.146-170, DPG 19 l.174, DPG 19 l.178, DPG 19 l.182, DPG 19 l.188-191, DPG 17 l.98, DPG 17 l.104-132, DPG 20 l.15

### Règle

#### Origines › D'où vient ta famille

**Choisis avec le MJ, ou lance le dé.** Une forteresse absente des listes ci-dessous suit le Nain impérial. (DPG 17 l.98, DPG 19 l.5)

| 1d100 | Origine |
|---|---|
| 01–02 | Bretonnie, vers Parravon |
| 03–04 | Barak Varr, Principautés frontalières |
| 05–10 | Empire, Altdorf |
| 11–13 | Empire, Nuln |
| 14–15 | Empire, Middenheim |
| 16–18 | Empire, Averland |
| 19–24 | Karak Kadrin |
| 25–31 | Karaz-a-Karak |
| 32–35 | Zhufbar |
| 36–38 | Karak Azul |
| 39–40 | Montagnes du Bord du Monde, ailleurs |
| 41–44 | Montagnes Grises, Karak Norn |
| 45–49 | Montagnes Grises, Grim |
| 50–55 | Montagnes Grises, Karak Azgaraz |
| 56–59 | Montagnes Grises, Karak Ziflin |
| 60–64 | Montagnes Grises, ailleurs |
| 65–69 | Les Voûtes, Karak Grom |
| 70–74 | Les Voûtes, Karak Izor |
| 75–79 | Les Voûtes, Karak Bhufdar |
| 80–82 | Les Voûtes, Karak Kaferkammaz |
| 83–84 | Les Voûtes, Karak Eksfilaz |
| 85–86 | Montagnes Noires, Karak Hirn |
| 87–88 | Montagnes Noires, Karak Gantuk |
| 89–90 | Montagnes Noires, Karak Angazbar |
| 91–92 | Montagnes Noires, ailleurs |
| 93–95 | Norsca, Kraka Dorden |
| 96–97 | Norsca, Kraka Drak |
| 98–99 | Norsca, Kraka Ornsmotek |
| 00 | Norsca, Kraka Ravnsvake |

(DPG 17 l.104-132)

#### Origines › Quelle table lancer

- **Celle de ta forteresse**, avec les Carrières propres aux Nains : Prêtre de la forge, Prêtre du foyer, Scribe des runes, Maître des runes, Brasseur, Thane, Ranger de karak, Prêtre de la mort, Martelier et Brise-fer. (DPG 19 l.174)
- **Certaines Carrières du livre de base ont des niveaux nains.** Choisis l'un ou l'autre à chaque montée, ou paie les deux. Sauf mention contraire, le niveau nain ouvre la même Caractéristique. (DPG 20 l.15)
- **Pour une aventure en Lustrie** : Interprète au lieu de Juriste, Défricheur au lieu de Cocher, Survivaliste au lieu de Colporteur. (DPG 19 l.182)
- **Pour une aventure en mer, avec *La Mer des Griffes***, prends une Carrière Côtière à la place : Nautonier et Naufrageur ont la leur, Batelier devient Officier, Femme du fleuve et Marin deviennent *Marin (Côtier)*, Contrebandier et Débardeur deviennent Artilleur de navire. (DPG 19 l.188-191)

#### Origines › Karaz-a-Karak

Table : especes/nains-karaz-a-karak

| 1d100 | Carrière |
|---|---|
| 01 | Apothicaire |
| 02–05 | Ingénieur |
| 06–07 | Prêtre de la forge |
| 08–09 | Prêtre du foyer |
| 10–12 | Juriste |
| 13 | Médecin |
| 14–16 | Scribe des runes |
| 17–18 | Maître des runes |
| 19 | Agitateur |
| 20–24 | Artisan |
| 25 | Mendiant |
| 26–27 | Brasseur |
| 28 | Enquêteur |
| 29–31 | Marchand |
| 32 | Ratier |
| 33–37 | Bourgeois |
| 38 | Milicien |
| 39–40 | Conseiller |
| 41 | Artiste |
| 42 | Duelliste |
| 43–45 | Émissaire |
| 46 | Serviteur |
| 47 | Espion |
| 48–49 | Thane |
| 50–51 | Intendant |
| 52 | Bailli |
| 53 | Chasseur |
| 54–57 | Mineur |
| 58 | Éclaireur |
| 59 | Villageois |
| 60 | Chasseur de primes |
| 61 | Cocher |
| 62–63 | Saltimbanque |
| 64–65 | Messager |
| 66–67 | Colporteur |
| 68–69 | Ranger de karak |
| 70–71 | Batelier |
| 72 | Nautonier |
| 73 | Femme du fleuve |
| 74 | Marin |
| 75 | Contrebandier |
| 76 | Débardeur |
| 77 | Naufrageur |
| 78 | Receleur |
| 79 | Hors-la-loi |
| 80 | Rançonneur |
| 81 | Voleur |
| 82–83 | Prêtre de la mort |
| 84–85 | Garde |
| 86–88 | Martelier |
| 89–90 | Brise-fer |
| 91 | Gladiateur |
| 92 | Spadassin |
| 93–96 | Tueur |
| 97–00 | Soldat |

(DPG 19 l.111-140, DPG 19 l.146-170)

#### Origines › Barak Varr

Table : especes/nains-barak-varr

| 1d100 | Carrière |
|---|---|
| 01 | Apothicaire |
| 02–05 | Ingénieur |
| 06–07 | Prêtre de la forge |
| 08–09 | Prêtre du foyer |
| 10–11 | Juriste |
| 12 | Médecin |
| 13–14 | Scribe des runes |
| 15 | Maître des runes |
| 16–17 | Agitateur |
| 18–22 | Artisan |
| 23 | Mendiant |
| 24–25 | Brasseur |
| 26 | Enquêteur |
| 27–30 | Marchand |
| 31 | Ratier |
| 32–36 | Bourgeois |
| 37 | Milicien |
| 38–39 | Conseiller |
| 40 | Artiste |
| 41 | Duelliste |
| 42–43 | Émissaire |
| 44 | Serviteur |
| 45 | Espion |
| 46 | Thane |
| 47–48 | Intendant |
| 49 | Bailli |
| 50 | Chasseur |
| 51–53 | Mineur |
| 54 | Éclaireur |
| 55 | Villageois |
| 56 | Chasseur de primes |
| 57 | Cocher |
| 58–59 | Saltimbanque |
| 60–61 | Messager |
| 62–63 | Colporteur |
| 64–65 | Ranger de karak |
| 66–68 | Batelier |
| 69–70 | Nautonier |
| 71–72 | Femme du fleuve |
| 73–74 | Marin |
| 75–76 | Contrebandier |
| 77–78 | Débardeur |
| 79 | Naufrageur |
| 80 | Receleur |
| 81 | Hors-la-loi |
| 82 | Rançonneur |
| 83 | Voleur |
| 84–85 | Prêtre de la mort |
| 86–87 | Garde |
| 88–89 | Martelier |
| 90–91 | Brise-fer |
| 92 | Gladiateur |
| 93 | Spadassin |
| 94–97 | Tueur |
| 98–00 | Soldat |

(DPG 19 l.111-140, DPG 19 l.146-170)

#### Origines › Karak Azul

Table : especes/nains-karak-azul

| 1d100 | Carrière |
|---|---|
| 01 | Apothicaire |
| 02–05 | Ingénieur |
| 06–08 | Prêtre de la forge |
| 09–10 | Prêtre du foyer |
| 11–12 | Juriste |
| 13 | Médecin |
| 14–15 | Scribe des runes |
| 16–17 | Maître des runes |
| 18 | Agitateur |
| 19–24 | Artisan |
| 25 | Mendiant |
| 26–27 | Brasseur |
| 28 | Enquêteur |
| 29–31 | Marchand |
| 32 | Ratier |
| 33–37 | Bourgeois |
| 38–39 | Milicien |
| 40–41 | Conseiller |
| 42 | Artiste |
| 43 | Duelliste |
| 44–45 | Émissaire |
| 46 | Serviteur |
| 47 | Espion |
| 48 | Thane |
| 49–50 | Intendant |
| 51–52 | Bailli |
| 53 | Chasseur |
| 54–58 | Mineur |
| 59 | Éclaireur |
| 60 | Villageois |
| 61 | Chasseur de primes |
| 62 | Cocher |
| 63 | Saltimbanque |
| 64–65 | Messager |
| 66–67 | Colporteur |
| 68–69 | Ranger de karak |
| 70–71 | Batelier |
| 72 | Nautonier |
| 73 | Femme du fleuve |
| 74 | Marin |
| 75 | Contrebandier |
| 76 | Débardeur |
| 77 | Naufrageur |
| 78 | Receleur |
| 79–80 | Hors-la-loi |
| 81 | Rançonneur |
| 82 | Voleur |
| 83–84 | Prêtre de la mort |
| 85–87 | Garde |
| 88–89 | Martelier |
| 90–91 | Brise-fer |
| 92 | Gladiateur |
| 93 | Spadassin |
| 94–97 | Tueur |
| 98–00 | Soldat |

(DPG 19 l.111-140, DPG 19 l.146-170)

#### Origines › Karak aux Huit Pics

Table : especes/nains-karak-aux-huit-pics

| 1d100 | Carrière |
|---|---|
| 01 | Apothicaire |
| 02–05 | Ingénieur |
| 06–07 | Prêtre de la forge |
| 08–09 | Prêtre du foyer |
| 10 | Juriste |
| 11 | Médecin |
| 12–13 | Scribe des runes |
| 14 | Maître des runes |
| 15 | Agitateur |
| 16–20 | Artisan |
| 21 | Mendiant |
| 22–23 | Brasseur |
| 24 | Enquêteur |
| 25–27 | Marchand |
| 28 | Ratier |
| 29–32 | Bourgeois |
| 33–34 | Milicien |
| 35–36 | Conseiller |
| 37 | Artiste |
| 38 | Duelliste |
| 39 | Émissaire |
| 40 | Serviteur |
| 41 | Espion |
| 42 | Thane |
| 43 | Intendant |
| 44 | Bailli |
| 45–46 | Chasseur |
| 47–50 | Mineur |
| 51–52 | Éclaireur |
| 53 | Villageois |
| 54 | Chasseur de primes |
| 55 | Cocher |
| 56 | Saltimbanque |
| 57–59 | Messager |
| 60–62 | Colporteur |
| 63–65 | Ranger de karak |
| 66 | Batelier |
| 67 | Nautonier |
| 68 | Femme du fleuve |
| 69 | Marin |
| 70 | Contrebandier |
| 71 | Débardeur |
| 72 | Naufrageur |
| 73 | Receleur |
| 74–75 | Hors-la-loi |
| 76 | Rançonneur |
| 77 | Voleur |
| 78–79 | Prêtre de la mort |
| 80–83 | Garde |
| 84–85 | Martelier |
| 86–87 | Brise-fer |
| 88 | Gladiateur |
| 89 | Spadassin |
| 90–94 | Tueur |
| 95–00 | Soldat |

(DPG 19 l.111-140, DPG 19 l.146-170)

#### Origines › Karak Kadrin

Table : especes/nains-karak-kadrin

| 1d100 | Carrière |
|---|---|
| 01 | Apothicaire |
| 02–05 | Ingénieur |
| 06–07 | Prêtre de la forge |
| 08–09 | Prêtre du foyer |
| 10–11 | Juriste |
| 12 | Médecin |
| 13–14 | Scribe des runes |
| 15 | Maître des runes |
| 16 | Agitateur |
| 17–21 | Artisan |
| 22 | Mendiant |
| 23–25 | Brasseur |
| 26 | Enquêteur |
| 27–29 | Marchand |
| 30 | Ratier |
| 31–35 | Bourgeois |
| 36 | Milicien |
| 37 | Conseiller |
| 38 | Artiste |
| 39 | Duelliste |
| 40–41 | Émissaire |
| 42 | Serviteur |
| 43 | Espion |
| 44 | Thane |
| 45–46 | Intendant |
| 47–48 | Bailli |
| 49–50 | Chasseur |
| 51–54 | Mineur |
| 55 | Éclaireur |
| 56 | Villageois |
| 57 | Chasseur de primes |
| 58 | Cocher |
| 59–60 | Saltimbanque |
| 61–62 | Messager |
| 63–64 | Colporteur |
| 65–66 | Ranger de karak |
| 67 | Batelier |
| 68 | Nautonier |
| 69 | Femme du fleuve |
| 70 | Marin |
| 71 | Contrebandier |
| 72 | Débardeur |
| 73 | Naufrageur |
| 74 | Receleur |
| 75–76 | Hors-la-loi |
| 77 | Rançonneur |
| 78 | Voleur |
| 79–82 | Prêtre de la mort |
| 83–84 | Garde |
| 85–86 | Martelier |
| 87–88 | Brise-fer |
| 89–90 | Gladiateur |
| 91 | Spadassin |
| 92–97 | Tueur |
| 98–00 | Soldat |

(DPG 19 l.111-140, DPG 19 l.146-170)

#### Origines › Zhufbar

Table : especes/nains-zhufbar

| 1d100 | Carrière |
|---|---|
| 01 | Apothicaire |
| 02–07 | Ingénieur |
| 08–10 | Prêtre de la forge |
| 11–12 | Prêtre du foyer |
| 13–14 | Juriste |
| 15 | Médecin |
| 16–17 | Scribe des runes |
| 18–19 | Maître des runes |
| 20–21 | Agitateur |
| 22–27 | Artisan |
| 28 | Mendiant |
| 29–30 | Brasseur |
| 31 | Enquêteur |
| 32–34 | Marchand |
| 35 | Ratier |
| 36–39 | Bourgeois |
| 40 | Milicien |
| 41 | Conseiller |
| 42 | Artiste |
| 43 | Duelliste |
| 44–45 | Émissaire |
| 46 | Serviteur |
| 47 | Espion |
| 48 | Thane |
| 49–50 | Intendant |
| 51 | Bailli |
| 52 | Chasseur |
| 53–57 | Mineur |
| 58 | Éclaireur |
| 59 | Villageois |
| 60 | Chasseur de primes |
| 61 | Cocher |
| 62–63 | Saltimbanque |
| 64–65 | Messager |
| 66–67 | Colporteur |
| 68–69 | Ranger de karak |
| 70–71 | Batelier |
| 72 | Nautonier |
| 73–74 | Femme du fleuve |
| 75 | Marin |
| 76 | Contrebandier |
| 77 | Débardeur |
| 78 | Naufrageur |
| 79 | Receleur |
| 80–81 | Hors-la-loi |
| 82 | Rançonneur |
| 83 | Voleur |
| 84–85 | Prêtre de la mort |
| 86–87 | Garde |
| 88–89 | Martelier |
| 90–91 | Brise-fer |
| 92 | Gladiateur |
| 93 | Spadassin |
| 94–97 | Tueur |
| 98–00 | Soldat |

(DPG 19 l.111-140, DPG 19 l.146-170)

#### Origines › Karak Hirn, montagnes Noires

Table : especes/nains-karak-hirn

| 1d100 | Carrière |
|---|---|
| 01 | Apothicaire |
| 02–05 | Ingénieur |
| 06–07 | Prêtre de la forge |
| 08–09 | Prêtre du foyer |
| 10–11 | Juriste |
| 12 | Médecin |
| 13–14 | Scribe des runes |
| 15 | Maître des runes |
| 16–17 | Agitateur |
| 18–22 | Artisan |
| 23 | Mendiant |
| 24–25 | Brasseur |
| 26 | Enquêteur |
| 27–29 | Marchand |
| 30 | Ratier |
| 31–35 | Bourgeois |
| 36 | Milicien |
| 37–38 | Conseiller |
| 39 | Artiste |
| 40 | Duelliste |
| 41–42 | Émissaire |
| 43 | Serviteur |
| 44 | Espion |
| 45 | Thane |
| 46–47 | Intendant |
| 48–49 | Bailli |
| 50–51 | Chasseur |
| 52–55 | Mineur |
| 56–57 | Éclaireur |
| 58 | Villageois |
| 59 | Chasseur de primes |
| 60 | Cocher |
| 61–62 | Saltimbanque |
| 63–64 | Messager |
| 65–66 | Colporteur |
| 67–69 | Ranger de karak |
| 70–71 | Batelier |
| 72 | Nautonier |
| 73–74 | Femme du fleuve |
| 75 | Marin |
| 76 | Contrebandier |
| 77 | Débardeur |
| 78 | Naufrageur |
| 79 | Receleur |
| 80–81 | Hors-la-loi |
| 82 | Rançonneur |
| 83 | Voleur |
| 84–85 | Prêtre de la mort |
| 86–87 | Garde |
| 88–89 | Martelier |
| 90–91 | Brise-fer |
| 92 | Gladiateur |
| 93 | Spadassin |
| 94–97 | Tueur |
| 98–00 | Soldat |

(DPG 19 l.111-140, DPG 19 l.146-170)

#### Origines › Karak Izor, les Voûtes

Table : especes/nains-karak-izor

| 1d100 | Carrière |
|---|---|
| 01 | Apothicaire |
| 02–05 | Ingénieur |
| 06–07 | Prêtre de la forge |
| 08–09 | Prêtre du foyer |
| 10–11 | Juriste |
| 12 | Médecin |
| 13–14 | Scribe des runes |
| 15 | Maître des runes |
| 16–17 | Agitateur |
| 18–22 | Artisan |
| 23 | Mendiant |
| 24–25 | Brasseur |
| 26 | Enquêteur |
| 27–29 | Marchand |
| 30 | Ratier |
| 31–35 | Bourgeois |
| 36–37 | Milicien |
| 38–39 | Conseiller |
| 40 | Artiste |
| 41 | Duelliste |
| 42–43 | Émissaire |
| 44 | Serviteur |
| 45 | Espion |
| 46 | Thane |
| 47–48 | Intendant |
| 49–50 | Bailli |
| 51 | Chasseur |
| 52–56 | Mineur |
| 57 | Éclaireur |
| 58 | Villageois |
| 59 | Chasseur de primes |
| 60 | Cocher |
| 61–62 | Saltimbanque |
| 63–64 | Messager |
| 65–66 | Colporteur |
| 67–69 | Ranger de karak |
| 70–71 | Batelier |
| 72 | Nautonier |
| 73–74 | Femme du fleuve |
| 75 | Marin |
| 76 | Contrebandier |
| 77 | Débardeur |
| 78 | Naufrageur |
| 79 | Receleur |
| 80–81 | Hors-la-loi |
| 82 | Rançonneur |
| 83 | Voleur |
| 84–85 | Prêtre de la mort |
| 86–87 | Garde |
| 88–89 | Martelier |
| 90–91 | Brise-fer |
| 92 | Gladiateur |
| 93 | Spadassin |
| 94–97 | Tueur |
| 98–00 | Soldat |

(DPG 19 l.111-140, DPG 19 l.146-170)

#### Origines › Karak Norn, montagnes Grises

Table : especes/nains-karak-norn

| 1d100 | Carrière |
|---|---|
| 01 | Apothicaire |
| 02–05 | Ingénieur |
| 06–07 | Prêtre de la forge |
| 08–09 | Prêtre du foyer |
| 10–11 | Juriste |
| 12 | Médecin |
| 13–14 | Scribe des runes |
| 15 | Maître des runes |
| 16–17 | Agitateur |
| 18–22 | Artisan |
| 23 | Mendiant |
| 24–25 | Brasseur |
| 26 | Enquêteur |
| 27–29 | Marchand |
| 30 | Ratier |
| 31–34 | Bourgeois |
| 35–36 | Milicien |
| 37–38 | Conseiller |
| 39 | Artiste |
| 40 | Duelliste |
| 41–42 | Émissaire |
| 43 | Serviteur |
| 44 | Espion |
| 45 | Thane |
| 46–47 | Intendant |
| 48–49 | Bailli |
| 50–51 | Chasseur |
| 52–54 | Mineur |
| 55–56 | Éclaireur |
| 57 | Villageois |
| 58 | Chasseur de primes |
| 59 | Cocher |
| 60–61 | Saltimbanque |
| 62–63 | Messager |
| 64–65 | Colporteur |
| 66–67 | Ranger de karak |
| 68–69 | Batelier |
| 70 | Nautonier |
| 71–72 | Femme du fleuve |
| 73 | Marin |
| 74 | Contrebandier |
| 75 | Débardeur |
| 76 | Naufrageur |
| 77 | Receleur |
| 78–80 | Hors-la-loi |
| 81 | Rançonneur |
| 82 | Voleur |
| 83–84 | Prêtre de la mort |
| 85–87 | Garde |
| 88–89 | Martelier |
| 90–91 | Brise-fer |
| 92 | Gladiateur |
| 93 | Spadassin |
| 94–97 | Tueur |
| 98–00 | Soldat |

(DPG 19 l.111-140, DPG 19 l.146-170)

#### Origines › Nain norse

- **Compétences** : Escalade, Résistance à l’alcool, Calme, Résistance, Divertissement (Narration), Évaluation, Langue (Khazalid), Langue (Norse), Savoir (Nains), Corps à corps (Base), Voile, Métier (une au choix). (DPG 19 l.83)
- **Talents** : *Noctambule* ou *Obstiné*, *Résistance à la Magie*, *Vision nocturne*, *Lire/Écrire* ou *Impitoyable*, *Costaud*. (DPG 19 l.85)

| 1d100 | Carrière |
|---|---|
| 01 | Apothicaire |
| 02–03 | Ingénieur |
| 04–05 | Prêtre de la forge |
| 06–07 | Prêtre du foyer |
| 08 | Juriste |
| 09 | Médecin |
| 10 | Scribe des runes |
| 11 | Maître des runes |
| 12–14 | Agitateur |
| 15–19 | Artisan |
| 20 | Mendiant |
| 21–23 | Brasseur |
| 24 | Enquêteur |
| 25–26 | Marchand |
| 27 | Ratier |
| 28–31 | Bourgeois |
| 32–33 | Milicien |
| 34 | Conseiller |
| 35 | Artiste |
| 36 | Duelliste |
| 37–38 | Émissaire |
| 39 | Serviteur |
| 40 | Espion |
| 41 | Thane |
| 42 | Intendant |
| 43–44 | Bailli |
| 45–46 | Chasseur |
| 47–50 | Mineur |
| 51–52 | Éclaireur |
| 53 | Villageois |
| 54 | Chasseur de primes |
| 55 | Cocher |
| 56–57 | Saltimbanque |
| 58–59 | Messager |
| 60–61 | Colporteur |
| 62–63 | Ranger de karak |
| 64–65 | Batelier |
| 66 | Nautonier |
| 67–68 | Femme du fleuve |
| 69–70 | Marin |
| 71–72 | Contrebandier |
| 73 | Débardeur |
| 74–75 | Naufrageur |
| 76 | Receleur |
| 77–78 | Hors-la-loi |
| 79 | Rançonneur |
| 80 | Voleur |
| 81–82 | Prêtre de la mort |
| 83–84 | Garde |
| 85–86 | Martelier |
| 87–88 | Brise-fer |
| 89–91 | Gladiateur |
| 92 | Spadassin |
| 93–96 | Tueur |
| 97–00 | Soldat |

(DPG 19 l.111-140, DPG 19 l.146-170)

**Dans *La Mer des Griffes***, la liste est différente : (MDG 06 l.50)

Table : especes/nains-norse

#### Origines › Nain impérial

- **Compétences** : Résistance à l’alcool, Calme, Résistance, Divertissement (Narration), Évaluation, Intimidation, Langue (Khazalid), Savoir (Nains), Savoir (Géologie), Savoir (Métallurgie), Corps à corps (Base), Métier (une au choix). (DPG 19 l.91)
- **Talents** : *Résistance à la Magie*, *Vision nocturne*, *Lire/Écrire* ou *Impitoyable*, *Déterminé* ou *Obstiné*, *Costaud*. (DPG 19 l.93)

| 1d100 | Carrière |
|---|---|
| 01 | Apothicaire |
| 02–04 | Ingénieur |
| 05 | Prêtre de la forge |
| 06 | Prêtre du foyer |
| 07–08 | Juriste |
| 09 | Médecin |
| 10–11 | Scribe des runes |
| 12 | Maître des runes |
| 13–14 | Agitateur |
| 15–19 | Artisan |
| 20 | Mendiant |
| 21–22 | Brasseur |
| 23–24 | Enquêteur |
| 25–27 | Marchand |
| 28 | Ratier |
| 29–33 | Bourgeois |
| 34–35 | Milicien |
| 36–37 | Conseiller |
| 38 | Artiste |
| 39 | Duelliste |
| 40–41 | Émissaire |
| 42 | Serviteur |
| 43 | Espion |
| 44 | Thane |
| 45–46 | Intendant |
| 47–48 | Bailli |
| 49–50 | Chasseur |
| 51–54 | Mineur |
| 55 | Éclaireur |
| 56 | Villageois |
| 57–58 | Chasseur de primes |
| 59 | Cocher |
| 60–61 | Saltimbanque |
| 62–63 | Messager |
| 64–65 | Colporteur |
| 66–67 | Ranger de karak |
| 68–69 | Batelier |
| 70 | Nautonier |
| 71–72 | Femme du fleuve |
| 73 | Marin |
| 74–75 | Contrebandier |
| 76–77 | Débardeur |
| 78 | Naufrageur |
| 79 | Receleur |
| 80–82 | Hors-la-loi |
| 83 | Rançonneur |
| 84 | Voleur |
| 85 | Prêtre de la mort |
| 86–87 | Garde |
| 88 | Martelier |
| 89 | Brise-fer |
| 90–91 | Gladiateur |
| 92–93 | Spadassin |
| 94–96 | Tueur |
| 97–00 | Soldat |

(DPG 19 l.111-140, DPG 19 l.146-170)

#### Origines › Nain d'Altdorf

Table : especes/nains-altdorf

#### Origines › Nain du clan Cragforge

- **Compétences** : Résistance à l’alcool, Calme, Résistance, Divertissement (Narration), Évaluation, Intimidation, Langue (Khazalid), Savoir (Nains), Savoir (Géologie), Savoir (Métallurgie), Corps à corps (Base), Métier (Orfèvre). (Salzenmund 73 l.31)
- **Talents** : *Résistance à la Magie*, *Vision nocturne*, *Lire/Écrire* ou *Impitoyable*, *Déterminé* ou *Obstiné*, *Costaud*. (Salzenmund 73 l.31)

#### Origines › Nain du clan Grumsson

- **Compétences** : Résistance à l’alcool, Calme, Résistance, Divertissement (Narration), Évaluation, Intimidation, Langue (Norse), Langue (Khazalid), Savoir (Nains), Corps à corps (Base), Voile, Métier (une au choix). (Salzenmund 73 l.35)
- **Talents** : *Résistance à la Magie*, *Vision nocturne*, *Impitoyable* ou *Obstiné*, *Costaud*, 1 Talent au hasard. (Salzenmund 73 l.35)

#### Longue-barbe › Jouer un ancien

- **Un Nain de plus de 120 ans**, si le MJ l'accepte. (DPG 19 l.99, DPG 19 l.101)
- **Le prix** : 1 Point de Destin et 1 Point de Chance de moins. (DPG 19 l.99)
- **Si tu n'as pas de Destin** : 1 Point de Résilience et 1 Point de Détermination de moins. (DPG 19 l.99) <!-- 4e -->
- **Face à d'autres Nains**, ton Statut compte comme Or 1. S'il est déjà Or, il gagne 1 Standing. Tes revenus ne changent pas. (DPG 19 l.101)
- **Têtu** : +10 aux Tests pour éviter un État, et pour s'en débarrasser. (DPG 19 l.103)
- **En cours de campagne** : le MJ te donne un Point de Destin à la fin d'une longue aventure ? Tu peux y renoncer et devenir Longue-barbe, si ton âge convient. (DPG 19 l.105)

### Preuves
**Coquilles du livre, corrigées dans la table d’origine :** Middenheim 14–15, Karaz-a-Karak 25–31. Sans cela, des résultats du dé se recouvrent ou manquent.


> « This section provides rules for Dwarfs from different homelands, and a new random Class and Career table that incorporates the new Careers in this book. If creating a Dwarf Character from a smaller hold not listed here, use the rules for an Imperial Dwarf, which is an all-round flexible choice for Dwarfs far from the influence of major Karaks. » — DPG 19 l.5

> « **Skills**: Consume Alcohol, Cool, Endurance, Entertain (Storytelling), Evaluate, Language (Khazalid), Leadership, Lore (Dwarfs), Lore (Geology), Lore (Metallurgy), Melee (Basic), Trade (Any One) » — DPG 19 l.11

> « **Talents**: Ancestral Grudge\* *or* Resolute, Magic Resistance, Night Vision, Read/Write *or* Relentless, Sturdy » — DPG 19 l.13

> « **Skills**: Consume Alcohol, Cool, Endurance, Entertain (Storytelling), Evaluate, Haggle, Language (Khazalid), Lore (Dwarfs), Melee (Basic), Navigation, Sail, Trade (Any One) » — DPG 19 l.19

> « **Talents**: Dealmaker *or* Strong-minded, Magic Resistance, Night Vision, Read/Write *or* Resolute, Sturdy » — DPG 19 l.21

> « **Skills**: Climb, Consume Alcohol, Cool, Endurance, Evaluate, Haggle, Intimidate, Language (Khazalid), Lore (Dwarfs), Lore (Metallurgy), Melee (Basic), Trade (Any One) » — DPG 19 l.27

> « **Talents**: Hatred (Orcs and Goblins) *or* Resolute, Magic Resistance, Night Vision, Read/Write *or* Relentless, Sturdy » — DPG 19 l.29

> « **Skills**: Consume Alcohol, Cool, Endurance, Evaluate, Intuition, Language (Khazalid), Lore (Dwarfs), Lore (Geology), Lore (Warfare), Melee (Basic), Set Traps, Trade (Any One) » — DPG 19 l.35

> « **Talents**: Magic Resistance, Night Vision, Read/Write *or* Resolute, Strong-minded *or* Tenacious, Sturdy » — DPG 19 l.37

> « **Skills**: Consume Alcohol, Cool, Endurance, Entertain (Storytelling), Evaluate, Gamble, Intimidate, Language (Khazalid), Lore (Dwarfs), Lore (Metallurgy), Melee (Basic), Trade (Any One) » — DPG 19 l.43

> « **Talents**: Iron Jaw *or* Read/Write, Magic Resistance, Night Vision, Resolute *or* Strong-minded, Sturdy » — DPG 19 l.45

> « **Skills**: Consume Alcohol, Cool, Endurance, Entertain (Storytelling), Evaluate, Language (Khazalid), Lore (Dwarfs), Lore (Engineering), Lore (Geology), Lore (Metallurgy), Melee (Basic), Trade (Any One) » — DPG 19 l.51

> « **Talents**: Magic Resistance, Night Vision, Read/Write *or* Relentless, Strong-minded *or* Tinker, Sturdy » — DPG 19 l.53

> « **Skills**: Consume Alcohol, Climb, Cool, Endurance, Entertain (Storytelling), Evaluate, Haggle, Language (Khazalid), Lore (Dwarfs), Melee (Basic), Play (Horn), Trade (Any One) » — DPG 19 l.59

> « **Talents**: Magic Resistance, Night Vision, Read/Write *or* Relentless, Scale Sheer Surface *or* Strong-minded, Sturdy » — DPG 19 l.61

> « **Skills**: Consume Alcohol, Climb, Cool, Endurance, Entertain (Storytelling), Evaluate, Language (Khazalid), Lore (Dwarfs), Lore (Geology), Melee (Basic), Outdoor Survival, Trade (Any One) » — DPG 19 l.67

> « **Talents**: Enclosed Fighter *or* Resolute, Magic Resistance, Night Vision, Read/Write *or* Relentless, Sturdy » — DPG 19 l.69

> « **Skills**: Consume Alcohol, Climb, Cool, Endurance, Entertain (Storytelling), Evaluate, Language (Khazalid), Lore (Dwarfs), Melee (Basic), Perception, Ranged (Crossbow), Trade (Any One) » — DPG 19 l.75

> « **Talents**: Magic Resistance, Night Vision, Read/Write *or* Relentless, Resolute *or* Stone Soup, Sturdy » — DPG 19 l.77

> « **Skills**: Climb, Consume Alcohol, Cool, Endurance, Entertain (Storytelling), Evaluate, Language (Khazalid), Language (Norse), Lore (Dwarfs), Melee (Basic), Sail, Trade (Any One) » — DPG 19 l.83

> « **Talents**: Carouser *or* Strong-minded, Magic Resistance, Night Vision, Read/Write *or* Relentless, Sturdy » — DPG 19 l.85

> « **Skills**: Consume Alcohol, Cool, Endurance, Entertain (Storytelling), Evaluate, Intimidate, Language (Khazalid), Lore (Dwarfs), Lore (Geology), Lore (Metallurgy), Melee (Basic), Trade (Any One) » — DPG 19 l.91

> « **Talents**: Magic Resistance, Night Vision, Read/Write *or* Relentless, Resolute *or* Strong-minded, Sturdy » — DPG 19 l.93

> « At the GM's discretion, a player generating a Dwarf Character may choose to play a Longbeard, instead of using the usual age range detailed in **WFRP Core Rulebook**. The Character immediately reduces their Fate and Fortune scores by 1. If the Character has 0 Fate, they instead reduce their Resilience and Resolve scores by 1. » — DPG 19 l.99

> « Longbeards have a good 120 years or more of life experience, and are afforded great prestige in Dwarf society. When interacting with other Dwarfs, Longbeards in the Brass or Silver Tier (**WFRP Core Rulebook**) count their Status as Gold 1, whilst Longbeards in the Gold Tier count their Standing as 1 higher. This modified Status affects what modifiers apply to social Skill Tests, but is not used whilst Earning. See page 133 for more detail about how Dwarfs view their elders. » — DPG 19 l.101

> « In addition, Longbeards are notoriously stubborn, resistant to any person, monster, disease, or inanimate object that tries to tell them what to do. They gain +10 on all Tests to avoid gaining a Condition, and on Tests to remove any Conditions they already have. » — DPG 19 l.103

> « During play, if a Dwarf Character is rewarded a Fate point to mark the completion of a long adventure or arc, they may choose to forgo the Fate point to become a Longbeard instead, if their Character is of suitable age. This is most appropriate if there is a significant time break before the start of the next adventure. » — DPG 19 l.105

| Academics | Apothecary | 01 | 01 | 01 | 01 | 01 | 01 | 01 | 01 | 01 | 01 | 01 | DPG 19 l.111 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Academics | Engineer¹ | 02-05 | 02-05 | 02-05 | 02-05 | 02-05 | 02-07 | 02-05 | 02-05 | 02-05 | 02-03 | 02-04 | DPG 19 l.112 |
| Academics | Forge Priest² | 06-07 | 06-07 | 06-08 | 06-07 | 06-07 | 08-10 | 06-07 | 06-07 | 06-07 | 04-05 | 05 | DPG 19 l.113 |
| Academics | Hearth Priest² | 08-09 | 08-09 | 09-10 | 08-09 | 08-09 | 11-12 | 08-09 | 08-09 | 08-09 | 06-07 | 06 | DPG 19 l.114 |
| Academics | Lawyer¹, ³ | 10-12 | 10-11 | 11-12 | 10 | 10-11 | 13-14 | 10-11 | 10-11 | 10-11 | 08 | 07-08 | DPG 19 l.115 |
| Academics | Physician | 13 | 12 | 13 | 11 | 12 | 15 | 12 | 12 | 12 | 09 | 09 | DPG 19 l.116 |
| Academics | Runescribe² | 14-16 | 13-14 | 14-15 | 12-13 | 13-14 | 16-17 | 13-14 | 13-14 | 13-14 | 10 | 10-11 | DPG 19 l.117 |
| Academics | Runesmith² | 17-18 | 15 | 16-17 | 14 | 15 | 18-19 | 15 | 15 | 15 | 11 | 12 | DPG 19 l.118 |
| Burghers | Agitator | 19 | 16-17 | 18 | 15 | 16 | 20-21 | 16-17 | 16-17 | 16-17 | 12-14 | 13-14 | DPG 19 l.119 |
| Burghers | Artisan¹ | 20-24 | 18-22 | 19-24 | 16-20 | 17-21 | 22-27 | 18-22 | 18-22 | 18-22 | 15-19 | 15-19 | DPG 19 l.120 |
| Burghers | Beggar | 25 | 23 | 25 | 21 | 22 | 28 | 23 | 23 | 23 | 20 | 20 | DPG 19 l.121 |
| Burghers | Brewer² | 26-27 | 24-25 | 26-27 | 22-23 | 23-25 | 29-30 | 24-25 | 24-25 | 24-25 | 21-23 | 21-22 | DPG 19 l.122 |
| Burghers | Investigator | 28 | 26 | 28 | 24 | 26 | 31 | 26 | 26 | 26 | 24 | 23-24 | DPG 19 l.123 |
| Burghers | Merchant | 29-31 | 27-30 | 29-31 | 25-27 | 27-29 | 32-34 | 27-29 | 27-29 | 27-29 | 25-26 | 25-27 | DPG 19 l.124 |
| Burghers | Rat Catcher | 32 | 31 | 32 | 28 | 30 | 35 | 30 | 30 | 30 | 27 | 28 | DPG 19 l.125 |
| Burghers | Townsman | 33-37 | 32-36 | 33-37 | 29-32 | 31-35 | 36-39 | 31-35 | 31-35 | 31-34 | 28-31 | 29-33 | DPG 19 l.126 |
| Burghers | Watchman | 38 | 37 | 38-39 | 33-34 | 36 | 40 | 36 | 36-37 | 35-36 | 32-33 | 34-35 | DPG 19 l.127 |
| Courtiers | Advisor | 39-40 | 38-39 | 40-41 | 35-36 | 37 | 41 | 37-38 | 38-39 | 37-38 | 34 | 36-37 | DPG 19 l.128 |
| Courtiers | Artist | 41 | 40 | 42 | 37 | 38 | 42 | 39 | 40 | 39 | 35 | 38 | DPG 19 l.129 |
| Courtiers | Duellist | 42 | 41 | 43 | 38 | 39 | 43 | 40 | 41 | 40 | 36 | 39 | DPG 19 l.130 |
| Courtiers | Envoy | 43-45 | 42-43 | 44-45 | 39 | 40-41 | 44-45 | 41-42 | 42-43 | 41-42 | 37-38 | 40-41 | DPG 19 l.131 |
| Courtiers | Servant | 46 | 44 | 46 | 40 | 42 | 46 | 43 | 44 | 43 | 39 | 42 | DPG 19 l.132 |
| Courtiers | Spy | 47 | 45 | 47 | 41 | 43 | 47 | 44 | 45 | 44 | 40 | 43 | DPG 19 l.133 |
| Courtiers | Thane² | 48-49 | 46 | 48 | 42 | 44 | 48 | 45 | 46 | 45 | 41 | 44 | DPG 19 l.134 |
| Courtiers | Warden | 50-51 | 47-48 | 49-50 | 43 | 45-46 | 49-50 | 46-47 | 47-48 | 46-47 | 42 | 45-46 | DPG 19 l.135 |
| Peasants | Bailiff | 52 | 49 | 51-52 | 44 | 47-48 | 51 | 48-49 | 49-50 | 48-49 | 43-44 | 47-48 | DPG 19 l.136 |
| Peasants | Hunter | 53 | 50 | 53 | 45-46 | 49-50 | 52 | 50-51 | 51 | 50-51 | 45-46 | 49-50 | DPG 19 l.137 |
| Peasants | Miner¹ | 54-57 | 51-53 | 54-58 | 47-50 | 51-54 | 53-57 | 52-55 | 52-56 | 52-54 | 47-50 | 51-54 | DPG 19 l.138 |
| Peasants | Scout | 58 | 54 | 59 | 51-52 | 55 | 58 | 56-57 | 57 | 55-56 | 51-52 | 55 | DPG 19 l.139 |
| Peasants | Villager | 59 | 55 | 60 | 53 | 56 | 59 | 58 | 58 | 57 | 53 | 56 | DPG 19 l.140 |

| Rangers | Bounty Hunter | 60 | 56 | 61 | 54 | 57 | 60 | 59 | 59 | 58 | 54 | 57-58 | DPG 19 l.146 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Rangers | Coachman³ | 61 | 57 | 62 | 55 | 58 | 61 | 60 | 60 | 59 | 55 | 59 | DPG 19 l.147 |
| Rangers | Entertainer | 62-63 | 58-59 | 63 | 56 | 59-60 | 62-63 | 61-62 | 61-62 | 60-61 | 56-57 | 60-61 | DPG 19 l.148 |
| Rangers | Messenger | 64-65 | 60-61 | 64-65 | 57-59 | 61-62 | 64-65 | 63-64 | 63-64 | 62-63 | 58-59 | 62-63 | DPG 19 l.149 |
| Rangers | Pedlar³ | 66-67 | 62-63 | 66-67 | 60-62 | 63-64 | 66-67 | 65-66 | 65-66 | 64-65 | 60-61 | 64-65 | DPG 19 l.150 |
| Rangers | Karak Ranger² | 68-69 | 64-65 | 68-69 | 63-65 | 65-66 | 68-69 | 67-69 | 67-69 | 66-67 | 62-63 | 66-67 | DPG 19 l.151 |
| Riverfolk⁴ | Boatman | 70-71 | 66-68 | 70-71 | 66 | 67 | 70-71 | 70-71 | 70-71 | 68-69 | 64-65 | 68-69 | DPG 19 l.152 |
| Riverfolk⁴ | Huffer | 72 | 69-70 | 72 | 67 | 68 | 72 | 72 | 72 | 70 | 66 | 70 | DPG 19 l.153 |
| Riverfolk⁴ | Riverwoman | 73 | 71-72 | 73 | 68 | 69 | 73-74 | 73-74 | 73-74 | 71-72 | 67-68 | 71-72 | DPG 19 l.154 |
| Riverfolk⁴ | Seaman | 74 | 73-74 | 74 | 69 | 70 | 75 | 75 | 75 | 73 | 69-70 | 73 | DPG 19 l.155 |
| Riverfolk⁴ | Smuggler | 75 | 75-76 | 75 | 70 | 71 | 76 | 76 | 76 | 74 | 71-72 | 74-75 | DPG 19 l.156 |
| Riverfolk⁴ | Stevedore | 76 | 77-78 | 76 | 71 | 72 | 77 | 77 | 77 | 75 | 73 | 76-77 | DPG 19 l.157 |
| Riverfolk⁴ | Wrecker | 77 | 79 | 77 | 72 | 73 | 78 | 78 | 78 | 76 | 74-75 | 78 | DPG 19 l.158 |
| Rogues | Fence | 78 | 80 | 78 | 73 | 74 | 79 | 79 | 79 | 77 | 76 | 79 | DPG 19 l.159 |
| Rogues | Outlaw | 79 | 81 | 79-80 | 74-75 | 75-76 | 80-81 | 80-81 | 80-81 | 78-80 | 77-78 | 80-82 | DPG 19 l.160 |
| Rogues | Racketeer | 80 | 82 | 81 | 76 | 77 | 82 | 82 | 82 | 81 | 79 | 83 | DPG 19 l.161 |
| Rogues | Thief | 81 | 83 | 82 | 77 | 78 | 83 | 83 | 83 | 82 | 80 | 84 | DPG 19 l.162 |
| Warriors | Doom Priest² | 82-83 | 84-85 | 83-84 | 78-79 | 79-82 | 84-85 | 84-85 | 84-85 | 83-84 | 81-82 | 85 | DPG 19 l.163 |
| Warriors | Guard | 84-85 | 86-87 | 85-87 | 80-83 | 83-84 | 86-87 | 86-87 | 86-87 | 85-87 | 83-84 | 86-87 | DPG 19 l.164 |
| Warriors | Hammerer² | 86-88 | 88-89 | 88-89 | 84-85 | 85-86 | 88-89 | 88-89 | 88-89 | 88-89 | 85-86 | 88 | DPG 19 l.165 |
| Warriors | Ironbreaker² | 89-90 | 90-91 | 90-91 | 86-87 | 87-88 | 90-91 | 90-91 | 90-91 | 90-91 | 87-88 | 89 | DPG 19 l.166 |
| Warriors | Pit Fighter | 91 | 92 | 92 | 88 | 89-90 | 92 | 92 | 92 | 92 | 89-91 | 90-91 | DPG 19 l.167 |
| Warriors | Protagonist | 92 | 93 | 93 | 89 | 91 | 93 | 93 | 93 | 93 | 92 | 92-93 | DPG 19 l.168 |
| Warriors | Slayer¹ | 93-96 | 94-97 | 94-97 | 90-94 | 92-97 | 94-97 | 94-97 | 94-97 | 94-97 | 93-96 | 94-96 | DPG 19 l.169 |
| Warriors | Soldier¹ | 97-100 | 98-100 | 98-100 | 95-100 | 98-100 | 98-100 | 98-100 | 98-100 | 98-100 | 97-100 | 97-100 | DPG 19 l.170 |

> « ² This is a new Career exclusive to Dwarf Characters, which can be found on pages 62 -79. » — DPG 19 l.174

> « ⁴ If you have a copy of **Sea of Claws**, see the box on page 63 for replacing the Riverfolk Class with the Seafarer Class. » — DPG 19 l.178

> « If you have a copy of **Lustria**, and expect your Dwarf to be exploring a hazardous locale, you can use the new careers in that supplement by replacing some results on the Dwarf Random Class and Career Table. Specifically, you can choose to play an Interpreter instead of a Lawyer; a Trailblazer instead of a Coachman; or a Survivalist instead of a Pedlar (an exception to the usual rule that Survivalists are replacements for Road Wardens). » — DPG 19 l.182

> « The Huffer and Wrecker can be replaced with their Seafarer counterparts. » — DPG 19 l.188

> « The Boatman can be replaced with the Officer. » — DPG 19 l.189

> « The Riverwoman and Seaman can be replaced with the Sailor. » — DPG 19 l.190

> « The Smuggler and Stevedore can be replaced with the Ship’s Gunner. » — DPG 19 l.191

> « Gamemasters may decide without input from where a Dwarf Character hails when considering the needs of the campaign. Gamemasters might also opt to negotiate such as a decision with the Player of a Dwarf character. » — DPG 17 l.98

| 01- 02 | Bretonnia | Parravon or nearby settlements | DPG 17 l.104 |
|---|---|---|---|
| 03-04 | Border Princes | Barrak Varr | DPG 17 l.105 |
| 05-10 | The Empire | Altdorf | DPG 17 l.106 |
| 11-13 | The Empire | Nuln | DPG 17 l.107 |
| 13-15 | The Empire | Middenheim | DPG 17 l.108 |
| 16-18 | The Empire | Averland | DPG 17 l.109 |
| 19-24 | Worlds Edge Mountains | Karak Kadrin | DPG 17 l.110 |
| 26-31 | Worlds Edge Mountains | Karaz-a-Karak | DPG 17 l.111 |
| 32-35 | Worlds Edge Mountains | Zhufbar | DPG 17 l.112 |
| 36-38 | Worlds Edge Mountains | Karak Azul | DPG 17 l.113 |
| 39-40 | Worlds Edge Mountains | Other Settlements | DPG 17 l.114 |
| 41-44 | Grey Mountains | Karak Norn | DPG 17 l.115 |
| 45-49 | Grey Mountains | Grim Hold | DPG 17 l.116 |
| 50-55 | Grey Mountains | Karak Azgaraz | DPG 17 l.117 |
| 56- 59 | Grey Mountains | Karak Zilfin | DPG 17 l.118 |
| 60 -64 | Grey Mountains | other settlements | DPG 17 l.119 |
| 65-69 | The Vaults | Karak Grom | DPG 17 l.120 |
| 70-74 | The Vaults | Karak Izor | DPG 17 l.121 |
| 75-79 | The Vaults | Karak Bhufdar | DPG 17 l.122 |
| 80 - 82 | The Vaults | Karak KaferKammaz | DPG 17 l.123 |
| 83-84 | The Vaults | Karak Eksfilaz | DPG 17 l.124 |
| 85-86 | Black Mountains | Karak Hirn | DPG 17 l.125 |
| 87-88 | Black Mountains | Karak Gantuk | DPG 17 l.126 |
| 89-90 | Black Mountains | Karak Angazbar | DPG 17 l.127 |
| 91 -92 | Black Mountains | Other Settlements | DPG 17 l.128 |
| 93 -95 | Norsca | Kraka Dorden | DPG 17 l.129 |
| 96-97 | Norsca | Kraka Drak | DPG 17 l.130 |
| 98-99 | Norsca | Kraka Ornsmotek | DPG 17 l.131 |
| 100 | Norsca | Kraka Ravnsvake | DPG 17 l.132 |

> « This section includes updates to the core Careers in **Warhammer Fantasy Roleplay**, which apply when a Dwarf Character enters that Career. It includes new Career levels to replace levels in the original Career, to reflect the unique way in which Dwarfs practise that Career. These alternate Career levels are optional — Dwarf Characters can still use the levels printed in **WFRP** if they choose, or even pay the usual XP cost to Change to a New Level (**WFRP Core Rulebook**) and acquire both the original and alternate versions of that Career level. Unless otherwise stated, alternate Career levels have the same corresponding Characteristic as the Career level they replace. » — DPG 20 l.15

---

## Origines du Nordland — Salzenmund 73

**Source :** Salzenmund 73 l.7, Salzenmund 73 l.15, Salzenmund 73 l.19, Salzenmund 73 l.23, Salzenmund 73 l.31, Salzenmund 73 l.35, Salzenmund 73 l.39, Salzenmund 73 l.45, Salzenmund 73 l.47

### Règle

#### Origines › Humain du Nordland

**D'après *Salzenmund***, la liste change : (Salzenmund 73 l.19)

- **Compétences** : Résistance à l’alcool, Évaluation, Ragot, Marchandage, Langue (Norse), Langue (Wastelander), Savoir (Nordland), Corps à corps (Base), Projectiles (Arc), Voile (au choix), Natation, Métier (une au choix). (Salzenmund 73 l.19)
- **Talents** : *Destinée* ou 1 Talent au hasard, *Pêcheur* ou *Nomade*, *Cœur vaillant* ou *Très résistant*, 2 Talents au hasard. (Salzenmund 73 l.19)
- **Une bourgade isolée** peut n'avoir jamais vu d'Augure : ne prends *Destinée* que si tu le veux. (Salzenmund 73 l.15)

#### Origines › Humain de Salzenmund

- **Compétences** : Charme, Calme, Divertissement (Narration), Évaluation, Ragot, Marchandage, Langue (Norse), Commandement, Savoir (Nordland), Corps à corps (Base), Projectiles (Arc), Métier (une au choix). (Salzenmund 73 l.23)
- **Talents** : *Destinée*, *Perspicace* ou *Affable*, 3 Talents au hasard. (Salzenmund 73 l.23)

### Preuves

> « Each Species has a variety of Skills and Talents to choose from. You may choose 3 Skills to gain 5 Advances each, and 3 Skills to gain 3 Advances each. If a Talent listing presents a choice, you select one Talent from the choices given. Any Random Talents are determined by the Random Talent table (**WFRP**, page 36). If you roll a Talent you already have, you may reroll. » — Salzenmund 73 l.7

> « Doomings in Nordland are carried about by wandering Doomsayers. Though they work hard there are only so many of them, and many far-flung communities can go for decades without seeing one. As such, Characters from remote parts of the province may choose whether to have the *Doomed* Talent or not. » — Salzenmund 73 l.15

> « **Skills:** Consume Alcohol, Evaluate, Gossip, Haggle, Language (Norscan), Language (Wastelander), Lore (Nordland), Melee (Basic), Ranged (Bow), Sail (Any), Swim, Trade (choose one) **Talents:** *Doomed* or Additional Random Talent, *Fisherman* or *Rover*, *Stout-hearted* or *Very Resilient*, 2 Random Talents » — Salzenmund 73 l.19

> « **Skills:** Charm, Cool, Entertain (Storytelling), Evaluate, Gossip, Haggle, Language (Norscan), Leadership, Lore (Nordland), Melee (Basic), Ranged (Bow), Trade (choose one) **Talents:** *Doomed*, *Savvy* or *Suave*, 3 Random Talents » — Salzenmund 73 l.23

> « **Skills:** Consume Alcohol, Cool, Endurance, Entertain (Storytelling), Evaluate, Intimidate, Language (Khazalid), Lore (Dwarfs), Lore (Geology), Lore (Metallurgy), Melee (Basic), Trade (Silversmith) **Talents:** *Magic Resistance*, *Night Vision*, *Read/Write* or *Relentless*, *Resolute* or *Strong-minded*, *Sturdy* » — Salzenmund 73 l.31

> « **Skills:** Consume Alcohol, Cool, Endurance, Entertain (Storytelling), Evaluate, Intimidate, Language (Norscan), Language (Khazalid), Lore (Dwarfs), Melee (Basic), Sail, Trade (any one) **Talents:** *Magic Resistance*, *Night Vision*, *Relentless* or *Strong-minded*, *Sturdy*, 1 Random Talent » — Salzenmund 73 l.35

> « Elves in Nordland prefer to stick within the boundaries of the Laurelorn. The few encountered in the province are Eonir, venturing from their home for their own reasons. High Elves may occasionally visit Nordland's towns to trade or spy, but Wood Elves of the Loren Forest are virtually unknown. » — Salzenmund 73 l.39

> « A handful of Halfling clans are found in Salzenmund (see page 37) and the province, but far fewer than in the south of the Empire. The Halfling Character rules from **Archives of the Empire Volume 1** can be used for these. » — Salzenmund 73 l.45

> « Ogres are itinerant wanderers who rarely settle anywhere for long. So there are no particular Nordland variants of such characters. » — Salzenmund 73 l.47

---

## Jouer un Skink — Lustria 55, 62, 67

**Source :** Lustria 67 l.7, Lustria 67 l.9, Lustria 67 l.17, Lustria 67 l.23-37, Lustria 67 l.41-45, Lustria 67 l.49-53, Lustria 67 l.57, Lustria 67 l.61-83, Lustria 67 l.87, Lustria 67 l.91, Lustria 67 l.95, Lustria 67 l.99, Lustria 67 l.103-105, Lustria 67 l.111-119, Lustria 67 l.123-133, Lustria 67 l.139-158, Lustria 62 l.15-17, Lustria 62 l.23-33, Lustria 55 l.35-44

### Règle

#### Création › Le Skink

- **Seulement si le MJ et les joueurs le veulent**, et pour une aventure en Lustrie. Ailleurs, un Skink souffre du froid, des maladies et de l'hostilité des gens. (Lustria 67 l.7, Lustria 67 l.9)
- **Skink ou Skink caméléon** : le second se cache mieux, mais n'a pas de Destin et n'est presque jamais autre chose qu'Éclaireur. (Lustria 67 l.34, Lustria 67 l.70, Lustria 67 l.76)

#### Création › Caractéristiques

| | Skink | Caméléon |
|---|---|---|
| CC | 2d10 + 10 | 2d10 + 10 |
| CT | 2d10 + 25 | 2d10 + 35 |
| Force | 2d10 + 20 | 2d10 + 20 |
| Endurance | 2d10 + 15 | 2d10 + 15 |
| Initiative | 2d10 + 30 | 2d10 + 30 |
| Agilité | 2d10 + 30 | 2d10 + 35 |
| Dextérité | 2d10 + 20 | 2d10 + 20 |
| Intelligence | 2d10 + 20 | 2d10 + 20 |
| Force Mentale | 2d10 + 15 | 2d10 + 15 |
| Sociabilité | 2d10 + 15 | 2d10 + 10 |
| Mouvement | 6 | 6 |

(Lustria 67 l.23-37)

**Destin** : 1 pour le Skink, 0 pour le caméléon. La Résilience part de 0 pour les deux, avec 2 points en plus à répartir. (Lustria 67 l.34-36) <!-- 4e -->

**Destin** : 1 pour le Skink, 0 pour le caméléon, et 2 points en plus. (Lustria 67 l.34-36) <!-- 5e -->

**Blessures** : 2 fois ton Bonus d'Endurance, plus ton Bonus de Force Mentale. (Lustria 67 l.33)

#### Création › Compétences et Talents

- **Choisis** : 2 Compétences à 5 Augmentations, 2 autres à 3, et 2 Talents. Tu as tous les Traits. (Lustria 67 l.17)
- **Compétences** : Athlétisme, Corps à corps (Base), Discrétion (Rurale), Escalade, Esquive, Perception, Projectiles (Arc, Sarbacane ou Lancer), Survie en extérieur. (Lustria 67 l.41, Lustria 67 l.49)
- **Talents** : *Doigts de fée*, *Guerrier né*, *Imperturbable*, *Perspicace*, *Réflexes foudroyants*, *Tir précis*. (Lustria 67 l.43)
- **Traits** : *Amphibie*, *Arboricole*, *Armure 1*, *À sang-froid*, *Taille (Petite)*, *Vision nocturne*. (Lustria 67 l.45, Lustria 67 l.53)
- **Un caméléon** a en plus les Traits *Caméléon*, *Furtif* et *Sens aiguisé (Vue)*. Il ne peut pas choisir *Guerrier né*. (Lustria 67 l.51, Lustria 67 l.53)

#### Création › Carrière à tirer

**Un Skink naît pour une tâche et ne change jamais de Carrière.** (Lustria 67 l.57)

| 1d100 | Carrière |
|---|---|
| 01–03 | Médecin |
| 04–07 | Érudit |
| 08 | Sorcier |
| 09–13 | Artisan |
| 14–16 | Marchand |
| 17–33 | Bourgeois |
| 34–36 | Émissaire |
| 37 | Noble |
| 38–50 | Serviteur |
| 51–53 | Herboriste |
| 54–60 | Chasseur |
| 61–64 | Mineur |
| 65 | Mystique |
| 66–69 | Éclaireur |
| 70–85 | Villageois |
| 86–88 | Saltimbanque |
| 89–92 | Messager |
| 93–94 | Batelier |
| 95 | Nautonier |
| 96–97 | Hors-la-loi |
| 98–00 | Soldat |

(Lustria 67 l.63-83)

- **Un caméléon** : Noble sur 01, Éclaireur sur tout le reste. (Lustria 67 l.70, Lustria 67 l.76)
- **Érudit** peut devenir Interprète, et **Mystique** peut devenir Oracle. (Lustria 67 l.64, Lustria 67 l.75)
- **Sorcier** est un prêtre skink. Avec *Les Vents de Magie*, préfère Astromancien, Druide ou Chaman. (Lustria 67 l.65)
- **Noble** est un chef skink. (Lustria 67 l.70)
- **Au premier niveau de toute Carrière**, tu peux ajouter Corps à corps (Base) et Projectiles (Arc, Sarbacane ou Lancer). (Lustria 67 l.91)
- **Tes possessions** : une arme, ses munitions, une armure et les outils de ta tâche, rien de plus. Pour monter de niveau, celles de ta communauté comptent. (Lustria 67 l.103, Lustria 67 l.105)

#### Création › Marqué par un Ancien

**Tu peux renoncer à tes 2 points en plus pour porter une marque.** Pas un caméléon. (Lustria 67 l.87)

| Ancien | Tu es | Tu gagnes |
|---|---|---|
| Chotec | Vermillon ou orange | Initiative et Agilité : 10 de plus. *Combat instinctif* |
| Huanchi | Noir | Initiative : 5 de plus, Agilité : 10. *Infravision*, *Furtif*, *Discret* |
| Itzl | À grande crête | Agilité et Sociabilité : 5 de plus. *Affinité avec les animaux* |
| Quetzl | Couvert d'os et de cuir épais | Endurance : 5 de plus, 1 PA de plus. *Endurant*, *Endurci* |
| Sotek | Rouge sang | CC : 10 de plus, Force : 5. *Haine (Skavens)*, *Immunité (Poison)*, *Charge berserk* |
| Tepok | Violet | Initiative : 5 de plus, Intelligence : 15. *Résistance à la Magie 1*, *Sixième sens* |
| Tlazcotl | Jaune | Force Mentale : 10 de plus. *Sans peur (Morts-vivants, Sangs-chauds)* |
| Tzunki | Vert d'eau | CT et Agilité : 5 de plus. *Amphibie*, *Sens aiguisé (Vue)* |
| Les Anciens | Blanc | Sociabilité : 15 de plus. *Meneur*, *Chanceux* |

(Lustria 62 l.23-31)

**Le MJ peut marquer un Saurus ou un Kroxigor de la même façon.** Un Kroxigor ne porte ni la marque d'Huanchi, ni celle d'Itzl, ni celle de Tepok, ni la marque blanche. Deux marques s'additionnent. (Lustria 62 l.15, Lustria 62 l.17, Lustria 62 l.33)

#### Vivre en Skink › Ce qui change pour toi

| Compétence | Pour un Skink |
|---|---|
| Animaux | Soin, Dressage et Emprise ne valent que pour les bêtes à sang froid |
| Résistance à l'alcool | Vaut pour le mezcal. −2 DR contre tout autre alcool |
| Langue | Classique devient la langue des Anciens. Une langue étrangère s'apprend, mais tu la parles mal |
| Savoir | Anatomie : celle des Hommes-lézards. Théologie : les Anciens. Empire : ta région |
| Corps à corps | Base et Arme d'hast seulement |
| Projectiles | Arbalète devient Arc, Fronde devient Lancer, Poudre noire et Ingénierie deviennent Sarbacane |
| Chevaucher | Sang-froid, et seulement avec la marque d'Itzl |
| Signes secrets | Chasseur : des nœuds dans une corde ou une liane |
| Métier | Ni Barbier ni Explosifs |

(Lustria 67 l.111-119)

- **Ton Statut** compte peu. On obéit aux Slanns, puis à ceux qu'ils désignent. (Lustria 67 l.99)
- **Corruption, mutations et ivresse** : comme un Humain. Tu n'attrapes que les maladies des créatures à sang froid. (Lustria 67 l.95)

#### Vivre en Skink › Ta peau et tes armures

- **Tes écailles** : 1 PA partout, sans Encombrement. Sacrifie-les pour ignorer un Critique, comme une armure ; elles repoussent en six mois environ. (Lustria 67 l.123)
- **Un effet qui ronge une armure** ne les abîme pas. Pour le reste, elles comptent comme du cuir. (Lustria 67 l.125)
- **Plates et mailles** pèsent le double sur toi, au lieu de la moitié. (Lustria 67 l.127)
- **L'armure lustrienne**, d'os, de corde et de cuivre, protège comme du cuir et se porte sur les écailles. 1 Encombrement de plus par pièce. (Lustria 67 l.127)
- **Le cuir pourrit** dans la jungle. Le bouclier sert normalement. (Lustria 67 l.129)
- **Escrime, parade, cavalerie, fléau, armes à deux mains, arbalète et poudre** : il te faut une Activité, un maître et l'accord du MJ pour les apprendre. (Lustria 67 l.133)

#### Vivre en Skink › Armes des Hommes-lézards

| Arme | Prix | Dégâts | Atouts |
|---|---|---|---|
| Gourdin d'obsinite, Courte | 1 CO, Limitée | BF + 3 | Perforante |
| Masse à pointes, Moyenne | 2 CO, Limitée | BF + 4 | Perforante, Assommante |
| Sarbacane, portée 20 | 3 CO, Exotique | 0 | Recharge 1 |
| 12 fléchettes | 10/–, Exotique | 1 de plus | – |

(Lustria 67 l.145-158)

- **Une fléchette porte du poison.** Celui de la rainette de Lustrie est le plus connu. (Lustria 67 l.139)
- **Sans Projectiles (Sarbacane)**, tire avec ta Capacité de Tir, mais l'arme devient *Dangereuse*. (Lustria 67 l.139)

#### Vivre en Skink › Blessé à la queue

**Une attaque dans le dos qui touche ta jambe touche ta queue une fois sur deux.** Sur un Critique : (Lustria 55 l.37)

| 1d100 | Effet |
|---|---|
| 01–40 | 1 Blessure, 1 État *Hémorragique* |
| 41–60 | 2 Blessures, 2 États *Hémorragique* |
| 61–80 | **Cassée.** 3 Blessures, 1 État *Sonné*. Agilité : 20 de moins jusqu'à la guérison |
| 81–00 | **Coupée.** 5 Blessures, 5 États *Hémorragique*, 1 État *Sonné*. Agilité : 20 de moins pour toujours |

(Lustria 55 l.41-44)

**Tu as trois doigts et un pouce par main, et 50 à 100 dents.** Un Critique t'en fait perdre deux fois plus. (Lustria 55 l.35)

### Preuves
**Coquille du livre, corrigée dans la table :** Batelier 93–94. Sans cela, des résultats du dé se recouvrent ou manquent.


> « Playable Skinks should only be allowed in games if both the Players and the GM are keen on the idea. **Warhammer Fantasy Roleplay** does lean on the Human experience of the world as a major theme, and fans of Skink Characters should not expect adventures and setting material to appear for such Characters. Skinks regard the settlements and nations of Old Worlders as alien and hostile places, and Old Worlders regard Skinks in the same way. » — Lustria 67 l.7

> « Without the support of their own society, Skinks would find foreign lands just as hostile and unhealthy as visitors from the Old World find life in Lustria. The rules presented below assume that a Skink Character, or Characters, is involved in an adventure in Lustria. GMs should consider that Skinks abroad will suffer from the effects of cooler climates, diseases, and hostile social attitudes. » — Lustria 67 l.9

> « You may choose 2 Skills in which to gain 5 Advances each, and 2 Skills to gain 3 Advances each. You may select 2 Talents from the choices listed. You begin with all the listed Creature Traits. » — Lustria 67 l.17

| Weapon Skill | 2d10+10 | 2d10+10 | Lustria 67 l.23 |
|---|---|---|---|
| Ballistic Skill | 2d10+25 | 2d10+35 | Lustria 67 l.24 |
| Strength | 2d10+20 | 2d10+20 | Lustria 67 l.25 |
| Toughness | 2d10+15 | 2d10+15 | Lustria 67 l.26 |
| Initiative | 2d10+30 | 2d10+30 | Lustria 67 l.27 |
| Agility | 2d10+30 | 2d10+35 | Lustria 67 l.28 |
| Dexterity | 2d10+20 | 2d10+20 | Lustria 67 l.29 |
| Intelligence | 2d10+20 | 2d10+20 | Lustria 67 l.30 |
| Willpower | 2d10+15 | 2d10+15 | Lustria 67 l.31 |
| Fellowship | 2d10+15 | 2d10+10 | Lustria 67 l.32 |
| Wounds | (2 × TB)+WPB | (2 × TB)+WPB | Lustria 67 l.33 |
| Fate | 1 | 0 | Lustria 67 l.34 |
| Resilience | 0 | 0 | Lustria 67 l.35 |
| Extra Points | 2 | 2 | Lustria 67 l.36 |
| Movement | 6 | 6 | Lustria 67 l.37 |

> « **Skills:** Athletics, Climb, Dodge, Melee (Basic), Outdoor Survival, Perception, Ranged (Bow, Blowpipe, or Throwing), Stealth (Rural) » — Lustria 67 l.41

> « **Talents:** Accurate Shot, Coolheaded, Lightning Reflexes, Nimble-Fingered, Savvy, Warrior Born » — Lustria 67 l.43

> « **Creature Traits:** Amphibious, Arboreal, Armour 1 (Scaly Skin), Cold-blooded, Night Vision, Size (Small) » — Lustria 67 l.45

> « **Skills:** Athletics, Climb, Dodge, Melee (Basic), Outdoor Survival, Perception, Ranged (Blowpipe, Bow, or Throwing), Stealth (Rural) » — Lustria 67 l.49

Talents: Accurate Shot, Coolheaded, Lightning Reflexes, Nimble-Fingered, Savvy : `Lustria 67 l.51`.

> « **Creature Traits:** Acute Sense (Sight), Amphibious, Arboreal, Armour 1 (Scaly Skin), Chameleon, Cold-blooded, Night Vision, Size (Small), Stealthy » — Lustria 67 l.53

> « Careers are alien to Skinks; they are spawned with a particular role assigned to them and may not deviate during their lifetime. They may not change Career, no matter how experienced they become. » — Lustria 67 l.57

| Career | Role in Lizardman Society | Skink | Chameleon Skink | Lustria 67 l.61 |
|---|---|---|---|---|
| Physician | The Skink equivalent to the regular career. | 01–03 | – | Lustria 67 l.63 |
| Scholar | Skink scholars are less interested in innovating new understandings of a subject, or analysing existing schools of thought. They are more suited to the administration of temple-cities, but they can grow knowledgeable of local archives for the benefit of their Slann masters. Any Skink who generates a Scholar Character may choose to be an Interpreter instead. | 04–07 | – | Lustria 67 l.64 |
| Wizard | This career can be used to represent the Skink Priest archetype. If you have access to Winds of Magic, you may prefer to use the Astromancer, Druid, or Shaman careers instead. | 08 | – | Lustria 67 l.65 |
| Artisan | Skink Artisans maintain the temple cities and create artefacts of wood, beaten metal, and stone. They tend to find the smelting of metal an alien concept, but their own work is often of equivalent quality to Human smiths. | 09–13 | – | Lustria 67 l.66 |
| Merchant | Accruing wealth is an alien concept to Lizardmen. However, they still need to manage the production and movement of goods, even if they do so in a spirit of altruism. Occasionally, a temple-city facing shortfalls will haggle with its neighbours, though usually for promises of future cooperation in return, rather than payment. Some rare Skinks also trade with warm-bloods. | 14–16 | – | Lustria 67 l.67 |
| Townsman | Skinks in the barrios of the temple-cities tend to involve themselves in the distribution of food and other resources. | 17–33 | – | Lustria 67 l.68 |
| Envoy | Rare Skinks may be allotted roles to approach the administrators of other temple-cities for news or favours. They may even appeal to warm-blooded creatures on occasion. | 34–36 | – | Lustria 67 l.69 |
| Noble | This Career stands in for those rare individuals destined to be Skink chiefs. | 37 | 01 | Lustria 67 l.70 |
| Servant | Many Skinks fulfil the role of Servant, and busy themselves with cleaning the temple-cities, attending to other Lizardmen, and carrying out simple administrative duties. | 38–50 | – | Lustria 67 l.71 |
| Herbalist | These Skinks are typically tasked with finding ingredients for use by Physicians, but may learn a little healing art as they develop. | 51–53 | – | Lustria 67 l.72 |
| Hunter | A common role for Skinks, tasked with acquiring meat in peace time, and forming cohorts of skirmishing troops in war. | 54–60 | – | Lustria 67 l.73 |
| Miner | Skinks make use of copper and precious metals, and operate many mines in the Spine of Sotek and Grey Guardian mountain ranges. | 61–64 | – | Lustria 67 l.74 |
| Mystic | An option for a more feral sort of Skink Priest that may be encountered in wilder Skink communities. Any Skink who generates a Mystic Character may choose to be an Oracle instead. | 65 | – | Lustria 67 l.75 |
| Scout | Whilst they are at home in Lustria, even Lizardman forces and expeditions benefit from Scouts. | 66–69 | 02–100 | Lustria 67 l.76 |
| Villager | Skinks in more isolated communities may either be cut off from the temple-cities, or support them through the raising of crops or livestock. | 70–85 | – | Lustria 67 l.77 |
| Entertainer | Although Lizardmen find the concept of entertainment rather alien, they do still indulge in music, dance, and theatrics for ceremonial and martial purposes. | 86–88 | – | Lustria 67 l.78 |
| Messenger | Communication between Lizardman sites is mostly carried out via telepathic contact, but a cadre of messengers is on call for less important messages, or as an emergency contingency. | 89–92 | – | Lustria 67 l.79 |
| Boatman | Given that Skinks (and Kroxigor) are strong swimmers, much ferrying, fishing, and transportation is achieved without the need for a boat. However, a cadre of Skinks with the skills to manage a boat are kept by most large Lizardman communities. | 92–94 | – | Lustria 67 l.80 |
| Huffer | A small cadre of Skinks will be tasked with ensuring that temple-cities are kept abreast of changes in the flows of local rivers, or condition of local coasts. | 95 | – | Lustria 67 l.81 |
| Outlaw | To be outside the law has little meaning to Skinks, though there may be those who are spawned beyond the knowledge of the Slann, and whose feral lives bear some equivalence to Human bandits. | 96–97 | – | Lustria 67 l.82 |
| Soldier | Committed Skink soldiery are rare, as it is the preserve of the Saurus, but some, particularly those marked by Sotek, devote themselves to the cohorts with military discipline. | 98–100 | – | Lustria 67 l.83 |

> « Skinks (not Chameleon Skinks) may be marked by an Old One. This provides additional Traits, Talents, and Characteristics as explained on page 135. However, being marked in such a way also comes at a cost, in that the two extra points the Skink would otherwise be able to invest into Fate or Resilience must be given up in order to attain the mark. » — Lustria 67 l.87

> « Whilst Skinks are intelligent, they are limited in their ability to learn by their psychological and social context. Certain skills available to Humans, Elves, Dwarfs, and Halflings make little sense to the Skinks. When generating a career, replace any listed skills as described. However, all Skinks possess a degree of instinct in terms of defending themselves. A Skink may add Melee (Basic) and Ranged (Blowpipe, Bow, or Throwing) to the First Tier Skill list of any Career they take. » — Lustria 67 l.91

> « Skinks suffer from Corruption and mutation in the same way as Humans. They roll on the Stinking Drunk Table as Humans. They only suffer from Diseases described as affecting cold-blooded creatures. » — Lustria 67 l.95

> « Status among Lizardmen is stricter than it is in Human society, but less bound by class and career. There is no real snobbery in Lizardmen society, but instinctive respect for authority of the Slann (in all matters) and whatever chain of command those Slann delegate through; Skink chiefs and Saurus officers are deferred to in times of war, Skink Priests are deferred to in matters of religion, and experience is deferred to at other times. Lizardmen do not tend to accept bribes, being less self-interested than Humans, Elves, or Dwarfs. » — Lustria 67 l.99

> « Lizardmen do not tend to place much import on personal possessions, taking and using what they need, and willingly returning it once that need is fulfilled. The items and accoutrements a Human might assume are necessary to advance in a Career mean less to Lizardmen; provided that they are part of a community that holds a stock of a needed item, they can make use of it. » — Lustria 67 l.103

> « A Skink's personal possessions are therefore usually little more than a weapon, ammunition, armour, and whatever tools it requires to fulfil its duties. » — Lustria 67 l.105

| Animal Care, Animal Training, Charm Animal | Skinks may take these skills during the course of their careers, but they may only use them in regard to cold-blooded animals. | Lustria 67 l.111 |
|---|---|---|
| Consume Alcohol | Social drinking is limited to mezcal, the Skinks' mild, fermented cactus-juice. Consume Alcohol applies to this. Tests to resist other forms of alcohol suffer from a penalty of -2 SL. | Lustria 67 l.112 |
| Language | Most languages have no meaning to Lizardmen, and should be ignored. Where a Skink has the opportunity to learn Language (Classical), this refers to Language (Old One), their ability to parse Old One plaques. When a Skink has the option to learn Language (Any), they may learn a foreign tongue, but will always struggle to speak it clearly. | Lustria 67 l.113 |
| Lore | Lore (Anatomy) refers only to Lizardman anatomy. Treat Lore (Theology) as Lore (Old Ones). Replace Lore (Empire) with Lore (Local). | Lustria 67 l.114 |
| Melee | Skinks may only take the Basic and Polearm specialisations. Treat other specialisations as Melee (Basic). | Lustria 67 l.115 |
| Ranged | Treat Ranged (Crossbow) as Ranged (Bow). Treat Ranged (Sling) as Ranged (Throwing). Treat Ranged (Blackpowder) and Ranged (Engineering) as Ranged (Blowpipe). | Lustria 67 l.116 |
| Ride (Horse) or Ride (Any) | Ride (Cold One) — only those marked by Itzl may take this Skill. | Lustria 67 l.117 |
| Secret Signs | Secret Signs (Hunter) refers to patterns in knotted rope or creeper that are peculiar to Lizardmen. | Lustria 67 l.118 |
| Trade | Trade (Barber) and Trade (Explosives) have no meaning to Lizardmen, and should be ignored. | Lustria 67 l.119 |

> « Skinks possess scaly hides that provide them with 1 Point of Armour on all locations at all times. This does not impose encumbrance. The scaly armour can be sacrificed to ignore a Critical just like normal armour, with the assumption being that the blow has hewn off many of the scales on that part of the body, leaving a painful flesh wound in their place. This wound will heal over time, but will be soft and tender until it does so. It generally takes a Skink six months to regrow scales lost in this way. » — Lustria 67 l.123

> « Spells and chemical effects that ruin armour through corrosive or caustic effects do not affect Lizardman scales. Count scales as leather for the purpose of other rules such as spell effects. » — Lustria 67 l.125

> « Lizardmen do not like to wear steel plate or chainmail armour, finding the experience one to which they have a strong natural aversion. A Lizardman could conceivably be forced to wear such armour, but that armour would count twice its ENC (rather than half ) when worn by a Lizardman. They can and do sometimes wear armour constructed out of bone, rope, and beaten plates of copper. This 'Lustrian Armour' offers the same sort of protection as Leather Armour, and can be worn over Lizardmen scales. Each piece imposes an additional point of ENC compared to its Leather equivalent due to the heavier, bulkier components. Count Lustrian Armour as leather for the purpose of other rules such as spell effects. » — Lustria 67 l.127

> « Leather Armour could also be worn, but tends to become distressed and rotten in the humid conditions of the Lustrian jungle. Lizardmen make use of shields normally. » — Lustria 67 l.129

> « Skinks tend to wield short obsinite maces and clubs in battle, but may also use bronze or stone axes, machetes, and knives. » — Lustria 67 l.131

> « Skinks tend not to adapt to weaponry for which special training is required. Fencing weapons, parrying weapons, cavalry weapons, flail weapons, double-handed weapons, and polearms other than spears involve techniques that are not understood by Skinks; likewise crossbows, blackpowder weapons, and engineering weapons. It is feasible that a Skink could develop skill with such weapons, but only as a result of an Endeavour, under the correct circumstances (willing teacher and so on), and only if the GM agrees that the Skink in question should be afforded such exceptional training. » — Lustria 67 l.133

> « Blowpipes represent a new group of ranged weapons. If a Character lacks Ranged (Blowpipe) they may use the weapon with their Ballistic Skill, however, the weapon gains the Dangerous Weapon Quality if used by an untrained Character. Blowpipe darts do little physical damage. Rather, they deliver a dose of poison to their targets. There are a variety of poisons available in Lustria, most infamously the venom of the Lustrian Treefrog (see page 170). Other poisons used on blowpipe darts could be the equivalent to Black Lotus, Heartkill, Moonflower, or Spit (see **WFRP** page 306). » — Lustria 67 l.139

| Weapon | Price | Enc | Availability | Reach | Damage | Qualities and Flaws | Lustria 67 l.143 |
|---|---|---|---|---|---|---|---|
| Obsinite Club | 1 GC | 1 | Scarce | Short | +SB+3 | Penetrating | Lustria 67 l.145 |
| Obsinite Spiked Maul | 2GC | 2 | Scarce | Average | +SB+4 | Penetrating, Pummel | Lustria 67 l.146 |

| Weapon | Price | Enc | Availability | Range | Damage | Qualities and Flaws | Lustria 67 l.150 |
|---|---|---|---|---|---|---|---|
| Blowpipe | 3 GC | 1 | Exotic | 20 | +0 | Reload 1 | Lustria 67 l.152 |

| Ammunition | Price | Enc | Availability | Range | Damage | Qualities and Flaws | Lustria 67 l.156 |
|---|---|---|---|---|---|---|---|
| Blowpipe Dart (12) | 10/- | 0 | Exotic | As weapon | +1 | - | Lustria 67 l.158 |

> « Rare Lizardmen are marked by the Old Ones, chosen for a great destiny. These spawnings can be represented by applying the following changes to the profile of Skinks, Saurus, or Kroxigor. For Skinks, these changes stack with any improvements from their caste (see page 139). » — Lustria 62 l.15

> « It is possible, although extremely rare, for an individual or cohort of Lizardmen to spawn marked by more than one Old One. In that case, combine the bonuses. » — Lustria 62 l.17

| Chotec | Vermilion or orange | Inspired by the Sun God | Initiative +10 ; Ag+10 | None | Combat Reflexes | Lustria 62 l.23 |
|---|---|---|---|---|---|---|
| Huanchi* | Black | Exceptional stealth | Initiative +5 ; Ag+10 | Dark Vision ; Stealthy | Shadow | Lustria 62 l.24 |
| Itzl* | Great crest | Command over beasts | Ag+5 ; Fel+5 | None | Animal Affinity | Lustria 62 l.25 |
| Quetzl | Bony protrusions and thick hide | Protective resilience | T+5 ; Armour +1 | Hardy | Implacable | Lustria 62 l.26 |
| Sotek | Blood red | Relentless ferocity | WS+10 ; S+5 | Hatred (Skaven), Immunity (Poison) | Berserk Charge | Lustria 62 l.27 |
| Tepok* | Purple | Profound understanding | Initiative +5 ; Int+15 | Magic Resistance 1 | Sixth Sense | Lustria 62 l.28 |
| Tlazcotl | Yellow | Impassive determination | WP+10 | None | Fearless (Undead, Warm-bloods) | Lustria 62 l.29 |
| Tzunki | Sea Green | Agility and keen eyesight | BS+5 ; Ag+5 | Amphibious | Acute Sense (Sight) | Lustria 62 l.30 |
| Mark of the Old Ones* | White | Destined for greatness | Fel+15 | Leader | Luck | Lustria 62 l.31 |

\*Skink and Saurus only : `Lustria 62 l.33`.

> « For the purposes of injury and amputation, all species of Lizardmen have the following anatomical differences to Human Characters. Lizardmen have between 50 and 100 teeth. They lose twice as many teeth to Critical Hits which cause the loss of teeth. Lizardmen have three fingers and a thumb on each hand. Most Lizardmen possess four toes on each foot, but some variation exists, and certain spawnings may have three, or three forward-facing toes with a rear-facing toe or dewclaw. » — Lustria 55 l.35

> « A Lizardman who takes a hit to the leg from an attack from the rear will be hit on the tail 50% of the time. Critical Hits to the Tail are handled as follows. » — Lustria 55 l.37

| Roll | Additional Effects | Lustria 55 l.39 |
|---|---|---|
| 01–40 | **Tail Cut.** 1 Wound inflicted. Gain 1 *Bleeding* Condition. | Lustria 55 l.41 |
| 41–60 | **Tail Sliced.** 2 Wounds inflicted. Gain 2 *Bleeding* Conditions. | Lustria 55 l.42 |
| 61–80 | **Tail Broken.** 3 Wounds inflicted. Gain the *Stunned* Condition. The Lizardmen suffers a loss of 20 Ag until the tail is healed. | Lustria 55 l.43 |
| 81–00 | **Tail Struck Off.** 5 Wounds inflicted. Gain 5 *Bleeding* Conditions and the *Stunned* Condition. Tail amputated, resulting in a permanent loss of 20 Ag. | Lustria 55 l.44 |
