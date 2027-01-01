# Atlas RAW — Équipement, objets & encombrement

> Référentiel **autosuffisant** des règles WFRP4 (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LDB NN l.X-Y`
> (NN = préfixe du fichier de chapitre, l = lignes du `.md` source).
> Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> **Périmètre de ce fichier** : Encombrement, qualités/défauts d'objet, Disponibilité/fabrication
> (→ renvoi `economie.md`), Drogues & Poisons (LDB 71), Herbes & Potions (LDB 72), Prothèses (LDB 73),
> Outils à effet mécanique (LDB 67), Possessions diverses à effet (LDB 74).
> Armes → [`combat.md`](combat.md). Armures → [`combat.md`](combat.md).
> Encombrement voyage + pénalités Mouvement → [`deplacement.md`](deplacement.md) (table complète là-bas).
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).
> Prix / Disponibilité / Fabrication → [`economie.md`](economie.md).

## Sommaire

- [Encombrement — calcul et seuils](#encombrement--calcul-et-seuils)
- [Encombrement — pénalités (Surchargé)](#encombrement--pénalités-surchargé)
- [Encombrement — règles spéciales](#encombrement--règles-spéciales)
- [Qualités d'objet — Atouts et Défauts → voir economie.md](#qualités-dobjet--atouts-et-défauts-renvoi)
- [Drogues et poisons](#drogues-et-poisons)
- [Herbes et potions](#herbes-et-potions)
- [Préparer une potion ou un onguent — ZI 47](#préparer-une-potion-ou-un-onguent--zi-47)
- [Antidotes — ZI 47](#antidotes--zi-47)
- [Concoctions de monstre — ZI 41-50](#concoctions-de-monstre--zi-41-50)
- [Breuvage, skataplasme et maletabac — LRCC 10, 21](#breuvage-skataplasme-et-maletabac--lrcc-10-21)
- [Armes du clan Skryre et des autres clans — LRC 008, 073 ; LRCC 21](#armes-du-clan-skryre-et-des-autres-clans--lrc-008-073--lrcc-21)
- [Dépecer un monstre et vendre les morceaux — ZI 41-50](#dépecer-un-monstre-et-vendre-les-morceaux--zi-41-50)
- [Marché et armurerie d'Ulthuan (HEPG 09)](#marché-et-armurerie-dulthuan-hepg-09)
- [Prothèses](#prothèses)
- [Outils et nécessaires à effet mécanique](#outils-et-nécessaires-à-effet-mécanique)
- [Possessions diverses à effet](#possessions-diverses-à-effet)
- [Armes magiques nommées](#armes-magiques-nommées)
- [Nourriture, boisson et hébergement](#nourriture-boisson-et-hébergement)
- [Catalogue banal — à transcrire séparément](#catalogue-banal--à-transcrire-séparément)
- [Voir aussi](#voir-aussi)
- [Implémente (refs code)](#implémente-refs-code)

- **La Mer des Griffes (MDG)** <!-- MDG-INTEGRATION -->
- Embarcations de l'Empire (MSRC)
- Améliorer un bateau fluvial (MSRC)
- Navires — profil et Caractéristiques (MDG) : Caractéristiques de bateau (Coût, Équipage, Voiles/Avirons M (É), Man, Taille, E/BE, B/BB, Contenance), table de surcharge, Traits vs Améliorations
- Construction navale (MDG) : 4 étapes (Taille → propulsion ±2 M / min 3 → coût-Manœuvre → coût-vitesse), tables standard et de coût
- Traits de navire (MDG) : Peu maniable, Renforcé, Robuste, Solide (effets E/B/Contenance/DR + modif. coût)
- Améliorations de navire (MDG) : Ancre, Bélier, Blindage, Cabine de luxe, Clinfoc, Embarcation de bord, Figure de proue, Freins, Lissage, Nid-de-pie, Propulsion à vapeur, Ralentisseurs latéraux, Sabord
- Pièces d'artillerie navale (MDG) : Balistes/Canons/Mortiers/Pierriers, munitions, placement des canons, nouveaux Atouts/Défauts (Arme d'équipe, Tir de zone)
- [Marchés elfiques — HEPG 09](#marchés-elfiques--hepg-09)
- [Équipement des Elfes noirs — TOS 19 à 24](#équipement-des-elfes-noirs--tos-19-à-24)
- [Armes et reliques des Nains — DPG 24 à 26](#armes-et-reliques-des-nains--dpg-24-à-26)

---

## Encombrement — calcul et seuils

**Source : LDB 61 l.4-17**

### Règle

#### Ce que tu portes › Compter

**Chaque objet a un Encombrement (Enc)**, écrit sur sa fiche : (LDB 61 l.5)

| Enc | Exemples |
|---|---|
| 0 | Couteau, pièces, bijoux |
| 1 | Épée, mandoline, besace |
| 2 | Épée longue, tente, sac à dos |
| 3 | Hallebarde, tonneau, grand sac |

(LDB 61 l.9-13)

- **Ce que tu portes sur toi** compte 1 de moins : armure, vêtements, bijoux. (LDB 61 l.21)
- **Un sac** : compte son Enc, pas celui des objets rangés dedans. Sa fiche dit combien il contient. (LDB 64 l.5)
- **Une besace ou un sac à dos** comptent comme portés, en bandoulière ou sur ton dos. (LDB 64 l.25-27, LDB 64 l.35-37)
- **200 pièces** font 1 Enc. (LDB 61 l.29)
- **Un objet de 4 ou plus** : un seul à la fois, à deux mains le plus souvent. (LDB 61 l.25)

### Preuves

> Verbatim LDB 61 l.5 : « Le nombre de Points d'Encombrement que vous pouvez gérer sans pénalité est
> déterminé par votre Bonus de Force + votre Bonus d'Endurance. »

**Capacité sans pénalité** = **Bonus de Force (BF) + Bonus d'Endurance (BE)**

*Exemple* : humain moyen (F 30, E 30) → BF 3 + BE 3 = **6 Points d'Enc**.

### Exemples d'Encombrement (LDB 61 l.8-16)

| Enc | Possessions types |
|---|---|
| 0 | Couteaux, pièces, bijoux |
| 1 | Épée, mandoline, besace |
| 2 | Épée longue, tente, sac à dos |
| 3 | Hallebarde, tonneau, grand sac |

---

## Encombrement — pénalités (Surchargé)

**Source : LDB 61 l.33-43**

### Règle

#### Ce que tu portes › Trop chargé

**Ta limite.** Bonus de Force + Bonus d'Endurance. (LDB 61 l.5)

| Ta charge | Mouvement | Agilité | À la fin d'une journée de voyage |
|---|---|---|---|
| Jusqu'à ta limite | normal | normale | rien |
| Jusqu'au double | −1, au moins 3 | −10 | 1 État Exténué |
| Jusqu'au triple | −2, au moins 2 | −20 | 2 États Exténué |
| Au-delà | tu ne bouges plus | – | – |

(LDB 61 l.37-40, LDB 61 l.48)

- **Cela s'ajoute** aux pénalités de ton armure. (LDB 61 l.33)
- **Un autre État Exténué**, pour une autre raison : tu en prends un de plus. (LDB 61 l.33)
- **Pour perdre ces États** : un long repos. (LDB 61 l.48)
- **Pour retrouver ton Mouvement** : pose de l'équipement. (LDB 61 l.44)

### Preuves

> Verbatim LDB 61 l.33 : « Les Personnages qui dépassent leur capacité d'Encombrement peuvent être
> ralentis, et seront fatigués par le voyage. La réduction de Mouvement et la Fatigue du voyage
> résultant de l'Encombrement se cumulent avec toutes les pénalités d'Armure. »

| Enc porté | Pénalité |
|---|---|
| ≤ capacité | Pas de pénalité |
| ≤ 2 × capacité | −1 Mouvement (min 3), −10 Agilité, +1 Fatigue du voyage |
| ≤ 3 × capacité | −2 Mouvement (min 2), −20 Agilité, +2 Fatigue du voyage |
| > 3 × capacité | Immobilisé (« Vous ne pouvez pas vous déplacer ») |

**États Exténué bonus** : chaque fois qu'un personnage Surchargé gagne un État *Exténué*
pour une raison autre que la Surcharge elle-même, il gagne **+1 État supplémentaire**
(LDB 61 l.33).

**Pénalités de Mouvement** : appliquées **immédiatement** ; disparaissent seulement en se
débarrassant d'équipement (LDB 61 l.44).

**Fatigue du voyage** : États *Exténué* accumulés **en fin de journée de voyage** ;
ne s'annulent qu'avec un long repos (LDB 61 l.48).

> Voir [`deplacement.md`](deplacement.md) §§ « Encombrement et fatigue de voyage »
> pour l'intégration dans la cascade de voyage.

---

## Encombrement — règles spéciales

**Source : LDB 61 l.16-29**

### Règle

#### Ce que tu portes › Une bête ou un véhicule

**Sa fiche dit ce qu'il porte.** Un passager de taille humaine compte environ 10 Enc. (LDB 61 l.17)

### Preuves

### Bêtes de somme (LDB 61 l.16-19)

Les animaux de trait (mules, chevaux, charrettes, chariots) **ignorent** la formule
BF + BE ; leur capacité est listée dans leur description (champ `Contenu`).
Chaque passager de taille humaine compte pour **~10 Points d'Enc** (modulable par le MJ).

### Objets portés (LDB 61 l.21)

Les objets **portés** (armures, vêtements, bijoux) voient leur Encombrement **réduit de 1**,
comptant souvent à **0** quand ils sont portés.

> Exception LDB 60 l.62 (Défaut « Volumineux ») : une armure/vêtement Volumineux compte
> **Enc 1 même porté** ; ses pénalités de Fatigue sont **×2**. Voir [economie.md §Fabrication](economie.md).
> Lecture (#6816) : la seule pénalité de Fatigue que pose l'Encombrement est l'*Exténué* de fin de journée de voyage
> (`LDB 61 l.38-39`) ; une pièce Volumineux portée en double le nombre.

### Objets surdimensionnés (LDB 61 l.24-25)

Certains objets valent **4 Enc ou plus** (barils, fontes de selles…).
- En principe, on ne peut transporter **qu'un seul** objet surdimensionné.
- Cela nécessite **les deux mains**.

### Petits objets — monnaie (LDB 61 l.28-29)

> Verbatim LDB 61 l.29 : « la monnaie vaut 1 Point d'Encombrement pour 200 pièces. »

Le bon sens dicte le nombre de petits objets transportables.

---

## Qualités d'objet — Atouts et Défauts (renvoi)

Les règles de **Fabrication** (Atouts Léger/Pratique/Raffiné/Solide, Défauts Bâclé/Laid/Peu Fiable/
Volumineux) sont dans **[`economie.md`](economie.md) § Fabrication (LDB 60 l.3-62)**.

L'effet Encombrement des Atouts/Défauts est intégré ci-dessus (§ Objets portés et § Objets surdimensionnés).

---

## Drogues et poisons

**Source : LDB 71 l.5-35**

### Règle

#### Les poisons › Prix d'une dose

| Poison | Prix | Disponibilité |
|---|---|---|
| Brise-cœur | = | = |
| Lotus noir | = | = |

(LDB 71 l.11, LDB 71 l.14)

| Poison | Prix | Disponibilité |
|---|---|---|
| Baiser de la vouivre | = | = |
| Boursoufleur | = | = |
| Long sommeil | = | = |
| Sibilance | = | = |

(ZI 47 l.285-289)

**En avoir n'est pas illégal**, mais on te demandera pourquoi. (LDB 71 l.5)

#### Les poisons › Sur une arme

- **Lotus noir** : dès 1 Blessure subie, 2 États *Empoisonné*. On les combat par un Test de Résistance Complexe (−10). (LDB 71 l.31)
- **Baiser de la vouivre** : une blessure force un Test de Résistance, ou 5 Blessures de plus, sans compter l'Endurance ni l'armure. L'arme doit servir dans les 2 + 1d10 Rounds. Onguent, avec un dard de vouivre (2 Enc). (ZI 47 l.39, ZI 47 l.41, ZI 47 l.43)
- **Boursoufleur** : dès 1 Blessure, 1d10 Blessures de plus, sans Test. L'arme doit servir dans l'heure, et garde des taches vertes, souvent pour toujours. Onguent, potion ou cru, avec une glande d'arachnarok (1 Enc). (ZI 47 l.47, ZI 47 l.49, ZI 47 l.53, ZI 47 l.55)

#### Les poisons › Dans un verre ou un plat

- **Brise-cœur** : 4 États *Empoisonné*. On les combat par un Test de Résistance Complexe (−10). Ni odeur ni couleur. (LDB 71 l.22)
- **Boursoufleur** : Test de Résistance Difficile (−20), ou une Blessure Critique au corps. (ZI 47 l.55)
- **Long sommeil** : Test de Résistance Difficile (−20). Raté, la victime se sent juste un peu fatiguée. Quand elle s'endort, second Test Difficile (−20), ou elle ne se réveille jamais. Avant qu'elle dorme, un antidote puissant ou un sort peut la sauver. Potion, avec une glande de mangeuse d'hommes de la Drakwald (1 Enc). (ZI 47 l.59, ZI 47 l.61, ZI 47 l.63, ZI 47 l.71)
- **Le repérer** dans un plat : −40 aux Tests. (ZI 47 l.63)
- **Schlaff** : Test de Résistance Difficile (−20), ou 1 État *Exténué* par dose. Pas d'antidote courant : quelques jours au lit. (AU3 11 l.195, AU3 11 l.197)
- **Repérer le schlaff** : Test de Perception Facile (+40) si tu connais la victime, Test de Savoir (Médecine) Difficile (−20) pour nommer la cause. (AU3 11 l.195, AU3 11 l.197)
- **Sibilance** : pendant 6 heures, tout effort donne 1 État *Exténué*, ou 2 s'il en donnait déjà un. À la fin de chaque heure, un Test de Résistance Intermédiaire (+0) y met fin, mais les *Exténué* restent jusqu'au repos. Potion, avec un foie de rhinox (1 Enc). (ZI 47 l.75, ZI 47 l.77, ZI 47 l.79, ZI 47 l.81)

#### Les drogues › Prix d'une drogue

| Drogue | Prix | Disponibilité |
|---|---|---|
| Bave | = | = |
| Bonnet de fou | = | = |
| Délice de Ranald | = | = |
| Fleur de lune | = | = |
| Mystracine | = | = |
| Racine de mandragore | = | = |

(LDB 71 l.9-16)

**Légales presque partout** dans l'Empire, mais mal vues du culte de Sigmar. (LDB 71 l.5)

#### Les drogues › Ce qu'elles font

- **Bave** : Test de Résistance Très difficile (−30), ou tu te perds 1d10 minutes dans la vision de ton désir le plus profond. (LDB 71 l.18)
- **Bonnet de fou** : +10 de Force, +4 Blessures et le Talent *Frénésie*, tant que tu mâches et 2d10 minutes de plus. À la fin, tu perds 1d10 Blessures. Qui n'est pas peau-verte fait aussi un Test de Résistance Intermédiaire (+0), ou attrape une Infection Mineure. (LDB 71 l.20)
- **Délice de Ranald** : +1 de Mouvement, +10 de Force, d'Endurance, d'Agilité et de Capacité de Combat pendant 3 heures. Ensuite, −2 de Mouvement et −20 aux mêmes. Durée : un jour. (LDB 71 l.24)
- **Fleur de lune**, vapeurs : Test de Force Mentale Très difficile (−30). Raté, *Inconscient*. Réussi, +20 aux Tests de Calme et 1 État *Exténué*. Durée : 1d10 + 5 heures. (LDB 71 l.26, LDB 71 l.29)
- **Fleur de lune, pour un elfe** : +30 aux Tests contre la Peste Noire. (LDB 71 l.26)
- **Mystracine** : +10 aux Tests d'Endurance et de Force Mentale, −10 aux Tests d'Agilité, d'Initiative et d'Intelligence, tant que tu mâches et 1d10 × 10 minutes de plus. (LDB 71 l.33)
- **Racine de mandragore** : à chaque Round, Test de Force Mentale pour agir ou bouger, l'un ou l'autre. Mouvement réduit de moitié, +20 aux Tests de Calme, tant que tu mâches et 1d10 × 10 minutes de plus. (LDB 71 l.35)
- **Mystracine, pour lire l'avenir** : un Test d'Intelligence Difficile (−20) remplace un Test d'Augure. (VDM 19 l.114)
- **Kurts** : 1 dose, 1 État *Exténué*. 2 doses, *Inconscient*. L'effet vient après 2d10 minutes plus ton Bonus d'Endurance et dure 1d10 heures. (NDS 06 l.103, NDS 06 l.105)
- **Contre le kurts** : un Test de Résistance Intermédiaire (+0) réussi retire 1 heure, et 1 de plus par DR ; il en reste au moins 1. (NDS 06 l.105)
- **Le goût du kurts** dans un plat : Test de Perception Très difficile (−30), réussi d'office avec *Sens aiguisé (Goût)*. (NDS 06 l.99)
- **Amanite mauve** : au bout de 1d10 Rounds, le même Test que pour la mystracine. Qui succombe a des visions du passé et du futur. (EERC 033 l.15)

### Preuves

> LDB 71 l.5 : « Les drogues récréatives, bien qu'elles ne soient pas illégales dans la majeure
> partie de l'Empire, sont fréquemment associées aux rituels douteux et au Culte de Sigmar. »
> « Le poison n'est pas illégal non plus, mais en posséder soulève inévitablement des questions sur
> l'utilisation prévue. »

Toutes ces substances ont **Enc 0**.

### Drogues récréatives

#### Amanite mauve (ni prix ni Disponibilité imprimés)
Champignon souillé par la magie d'une caverne ; suscite des visions du passé et du futur
(`EERC 033 l.15`).

- Effet : 1d10 Rounds après l'ingestion, un Test « comme s'il avait consommé un morceau de
  mystracine » (`EERC 033 l.15`). LDB 71 l.33 n'imprime aucun Test pour la mystracine ; VDM 19 l.114
  donne un Test d'**Intelligence Difficile (−20)**, et VDM 19 l.118 en fait le minimum pour
  l'amanite mauve.
- S'il succombe : une vision au d100 (`EERC 033 l.17-28`), sans effet chiffré. 01-10 Les premiers ·
  11-20 Les voyageurs épuisés · 21-30 La bataille finale commence · 31-40 Les ombres reviennent
  (jet à refaire pour qui n'a pas joué *L'Ennemi dans l'Ombre*) · 41-50 Le grand vert ·
  51-60 L'envol · 61-70 Le retour · 71-80 Les observateurs · 81-90 Le monde plié ·
  91-00 Altdorf en flammes.
- Code : `amanite-mauve` (`src/data/trappings.json`) et `visions-amanite-mauve-eerc`
  (`src/data/tables.json`), en texte. Dette ouverte, #7384 : consommer le champignon n'ouvre ni le
  Test ni le tirage.

#### Bave (1 CO, Rare)
Hallucinogène extrait d'oursins caméléons des marais. Donne des visions d'un désir profond
(amour perdu, ami décédé, enfant disparu).

- Effet : Test d'**Endurance Très difficile (−30)** ou perdu dans un fantasme réaliste
  (géré par le MJ).
- **Durée** : 1d10 minutes.

#### Bonnet de fou (5 CO, Exotique)
Champignons hallucinogènes consommés par les gobelins fanatiques avant la bataille.

- Effet : +10 Force, +4 Blessures, Talent **Frénésie**.
- En fin d'effet : perd **1d10 Points de Blessure**.
- Non peaux-vertes : Test de **Résistance Intermédiaire (+0)** ou **Infection mineure**.
- **Durée** : actif tant que mâché + 2d10 minutes supplémentaires.

#### Délice de Ranald (18/–, Limitée)
Stimulant très addictif, composé synthétique (soufre, mercure…). Inhalé en poudre.

- Effet immédiat : +1 Mouvement, +10 en F / E / Ag / CC.
- Effet différé (après 3 heures) : −2 Mouvement, −20 en CC / E / F / Ag.
- **Durée** : 1 jour.

#### Fleur de lune (5 CO, Limitée)
Mousse séchée de la forêt Laurelorn. Utilisée comme tranquillisant et anesthésique.

- Effets sur les elfes : +30 aux Tests pour résister à la Peste noire.
- Effets sur les autres races (vapeurs inhalées) :
  - Test de **Force Mentale Très difficile (−30)** raté → État *Inconscient*.
  - Réussi : +20 aux Tests de Calme + 1 État *Exténué*.
- **Durée** : 1d10 + 5 heures.

#### Mystracine (4/–, Rare)
Drogue de rue courante. Mâchée pour euphorie et hallucinations.

- Effet : +10 aux Tests d'Endurance et de Force Mentale ; −10 aux Tests d'Agilité,
  d'Initiative et d'Intelligence.
- **Durée** : active tant que mâchée + 1d10 × 10 minutes supplémentaires.

#### Kurts (ni prix ni Disponibilité imprimés)
Drogue tirée de la plante de Gortsiete, versée dans un plat (`NDS 06 l.99-105`).

> « Une dose induit un état de somnolence, faisant gagner un État *Exténué*. Deux doses endorment les Personnages, les faisant gagner l'État *Inconscient*. » — `NDS 06 l.103`

> « Il faut 2d10 + Bonus d'Endurance minutes pour que les effets se déclenchent et durent 1d10 heures. Cette durée est réduite de 1 heure si le Personnage réussit un Test de **Résistance Intermédiaire (+0)**. Elle est réduite de 1 heure supplémentaire par DR obtenu, jusqu'à un minimum d'une heure. » — `NDS 06 l.105`

#### Racine de mandragore (1 CO, Rare)
Substance hallucinogène extrêmement addictive. Pousse sous les potences.

- Effet : chaque Round, Test de **Force Mentale** pour effectuer une Action ou un Mouvement
  (un au choix). Mouvement réduit de moitié. +20 aux Tests de Calme.
- **Durée** : active tant que mâchée + 1d10 × 10 minutes supplémentaires.

### Poisons

#### Brise-cœur (40 CO, Exotique)
Combinaison du venin d'Amphisbaena et de Jabberslythe. Inodore et incolore.

- Effet : ingéré → **4 États *Empoisonné*** infligés.
- Antidote : Test de **Résistance Complexe (−10)**.

#### Lotus noir (20 CO, Exotique)
Sève d'une plante des jungles des Terres du Sud. Utilisée pour enduire les lames.

- Effet : toute victime subissant au moins **1 Point de Blessure** d'une lame
  enduite reçoit immédiatement **2 États *Empoisonné***.
- Antidote : Test de **Résistance Complexe (−10)**.

#### Schlaff (ni prix ni Disponibilité imprimés)
Somnifère mêlé aux repas (`AU3 11 l.189-197`, VO) : parole lente, indifférence, yeux rougis.

> « Should a Character consume Schlaf, then they must pass an immediate **Hard (-20) Endurance** Test or gain one Fatigued Condition for each dose consumed. » — `AU3 11 l.197`

#### Poisons du Zoo impérial (`ZI 47 l.37-81`)

Vendus déjà préparés (`ZI 47 l.281-288`) : leur emploi n'exige pas la Compétence de préparation. L'onguent n'est pas un cataplasme (`ZI 47 l.19`) ; il enduit une arme.

| Poison | Coût | Disponibilité | Forme | Effet | Réf |
|---|---|---|---|---|---|
| Baiser de la vouivre | 12 CO | Exotique | Onguent | sur Blessure : Résistance ou 5 Blessures qui ignorent Endurance et Armure ; l'arme s'emploie dans les 2+1d10 Rounds | `ZI 47 l.43` |
| Boursoufleur | 3 CO | Rare | Potion | Résistance Difficile (–20) ou Blessure Critique au torse | `ZI 47 l.55` |
| Boursoufleur | 3 CO | Rare | Onguent | sur Blessure : 1d10 Blessures de plus ; l'arme s'emploie dans l'heure | `ZI 47 l.54-56` |
| Long sommeil | 3 CO | Rare | Potion | Résistance Difficile (–20), puis, endormi, une seconde ou la mort | `ZI 47 l.63`, `l.73` |
| Sibilance | 1 CO 10/– | Rare | Potion | six heures : toute tâche physique inflige *Exténué* ; Résistance Intermédiaire (+0) à la fin de chaque heure pour y mettre fin | `ZI 47 l.80-82` |

**[au MJ]**, valeurs maison révisables portées par chaque entrée : la Difficulté du Test du baiser de la vouivre (Intermédiaire), l'heure où s'endort la victime du long sommeil (8 heures après la prise), le compte d'*Exténué* de la sibilance (un par heure).

Non modélisés : le Test de Corps à corps Intermédiaire (+0) pour enduire une lame en combat (`ZI 47 l.23`), la pénalité de détection (`l.63`), le doublement des *Exténué* d'autres causes sous sibilance (`l.79`).

**Implémente :** [État calculé](../implemente.generated.md#4eequipementpoisons-du-zoo-imperial-zi-47-l-37-81)

### État Empoisonné — mécanique (rappel, LDB 16)

> Voir [`etats.md`](etats.md) § Empoisonné pour la mécanique complète.

Synthèse : chaque Point de Blessure infligé par Empoisonné ignore les modificateurs.
Test de **Résistance** en fin de Round : succès → retire 1 + DR pions d'Empoisonné,
mais gagne 1 État *Exténué*.

---

## Herbes et potions

**Source : LDB 72 l.3-32**

### Règle

#### Trouver des herbes › Cueillir <!-- option: Trouver de la nourriture et des herbes -->

1. **Compte environ 2 heures.** (LDB 09 l.558)
2. **Fais un Test de Savoir (Herbes)**, selon la Disponibilité de l'herbe : (LDB 09 l.563)

| Disponibilité | Difficulté |
|---|---|
| Commune | +0 |
| Limitée | −10 |
| Rare | −20 |
| Exotique | −30 |

(LDB 09 l.563)

3. **Réussi** : 1 dose de l'herbe cherchée, et 1 de plus par DR. (LDB 09 l.563)

#### Préparer une herbe › Compétence et outils

- **Un cataplasme**, ou tout principe médicinal tiré d'une plante : il faut en général des outils de profession (Herboriste). (LDB 72 l.5)
- **Une potion** : Métier (Apothicaire). (LDB 72 l.5)

#### Remèdes en vente › Prix d'une dose

| Remède | Prix | Disponibilité |
|---|---|---|
| Belladone | = | = |
| Cataplasme de guérison | = | = |
| Faxtoryll | = | = |
| Potion de guérison | = | = |
| Potion de vitalité | = | = |
| Racine de terre | = | = |
| Soude commune | = | = |
| Tonique digestif | = | = |

(LDB 72 l.9-16)

**Aucun ne pèse** : Encombrement 0. (LDB 72 l.9-16)

#### Remèdes en vente › Ce qu'ils font

- **Belladone** : Test de Résistance, ou profond sommeil au bout de 2 à 3 heures, pour 1d10 + 4 heures. 1 dose par personne. (LDB 72 l.18)
- **Cataplasme de guérison** : une Blessure Critique soignée avec lui ne donne pas d'Infection Mineure. (LDB 72 l.20)
- **Faxtoryll** : posé sur la plaie, retire tous les États *Hémorragique*, sans Test de Guérison. 1 dose par Blessure Critique. (LDB 72 l.22)
- **Potion de guérison** : si tu as plus de 0 Blessure, récupère ton Bonus d'Endurance en Blessures. 1 dose par rencontre. (LDB 72 l.24)
- **Potion de vitalité** : retire tous les États *Exténué*. (LDB 72 l.26)
- **Racine de terre** : annule les effets des bubons de la Peste Noire, sauf l'odeur, et donne +10 aux Tests liés à la maladie. 1 dose par jour. (LDB 72 l.28)
- **Soude commune** : écrasée sous le nez, retire 1 État *Sonné*. 1 dose par rencontre. (LDB 72 l.30)
- **Tonique digestif** : +20 aux Tests pour se remettre d'un mal de ventre, comme la Courante Galopante ou le Flux Sanglant. (LDB 72 l.32)

### Preuves

> LDB 72 l.5 : « Les herbes médicinales peuvent être achetées ou cueillies dans la nature (voir
> Trouver de la nourriture et des herbes page 131). Une préparation avec des Outils de profession
> (Herboriste) est en général nécessaire pour extraire les principes médicinaux des plantes et
> concocter des cataplasmes. Les potions peuvent être brassées en utilisant la Compétence
> Métier (Apothicaire). »

Toutes ces substances ont **Enc 0**.

### Table (LDB 72 l.7-16)

| Objet | Coût | Disponibilité |
|---|---|---|
| Belladone | 3 CO | Rare |
| Cataplasme de guérison | 12/– | Commune |
| Faxtoryll | 15/– | Exotique |
| Potion de guérison | 10/– | Limitée |
| Potion de vitalité | 18/– | Limitée |
| Racine de terre | 5 CO | Limitée |
| Soude commune | 12/– | Commune |
| Tonique digestif | 3/– | Commune |

### Effets

Lecture de la **Dose** arbitrée au ticket #4839 (2026-11-23) : une limite d'usage par buveur et par période (rencontre, jour, Blessure Critique) ; « 1 par personne » (Belladone) dit la quantité qui suffit, sans limite. Lecture arbitrée au ticket #4863 (2026-11-24) : la rencontre court d'une entrée en combat à la suivante, comme pour le soin de Guérison (LDB 09 l.260, `soinRencontreUtilise`) ; le jour est le jour de jeu (`dayIndex`) ; la Blessure Critique est celle que le journal des Critiques subies compte (`critEntriesSuffered`).

#### Belladone (3 CO, Rare)
Plonge la victime dans un profond sommeil au bout de 2-3 heures, sauf si elle réussit
un Test de **Résistance**.

- Sommeil induit : **1d10 + 4 heures**.
- **Dose** : 1 par personne.

#### Cataplasme de guérison (12/–, Commune)
Bande médicinale à base d'excréments et d'urine animaux + herbes communes
(sigmafoil, tarrabeth, valériane).

- Effet : **aucune Infection mineure** ne résulte d'une Blessure Critique traitée avec ce cataplasme.

#### Faxtoryll (15/–, Exotique)
Coagulant végétal appliqué sur une plaie.

- Effet : retire **tous les États *Hémorragique*** sans Test de Guérison.
- **Dose** : 1 par Blessure Critique.

#### Potion de guérison (10/–, Limitée)
> Verbatim LDB 72 l.24 : « si vous avez plus de 0 Blessure, récupérez immédiatement un nombre
> de Points de Blessure égal à votre Bonus d'Endurance. »

- Condition d'usage : avoir > 0 Blessure.
- Soin : = **Bonus d'Endurance** du buveur.
- **Dose** : 1 par rencontre.

#### Potion de vitalité (18/–, Limitée)
> Verbatim LDB 72 l.26 : « boire cette décoction retire instantanément tous les États *Exténué*. »

- Effet : retire **tous** les pions *Exténué*.

#### Racine de terre (5 CO, Limitée)
Ingérée pour annuler les effets de bubons causés par la Peste noire.

- Effet : annule les bubons de Peste noire (l'odeur persiste). +10 à tous les Tests concernant la maladie.
- **Dose** : 1 par jour.

#### Soude commune (12/–, Commune)
Branche écrasée maintenue sous le nez.

- Effet : retire **1 État *Sonné***.
- **Dose** : 1 par rencontre.

#### Tonique digestif (3/–, Commune)
- Effet : +20 aux Tests pour se remettre de maux d'estomac (Courante galopante, Flux sanglant — LDB 20).

---

## Préparer une potion ou un onguent — ZI 47

### Règle

#### Préparer une potion ou un onguent › Qui sait le faire

- **Une potion** : Métier (Alchimiste), ou Métier (Apothicaire) à −20. (ZI 47 l.15)
- **Un onguent** : Métier (Alchimiste), ou Métier (Herboriste) à −20. (ZI 47 l.25)
- **Une préparation crue** : aucune Compétence, si tu sais quel morceau avaler. Métier (Cuisinier) ou Métier (Empoisonneur) en cache le goût. (ZI 47 l.29)
- **Pour un poison** : Métier (Empoisonneur) sert à l'appliquer, le doser et en cacher le goût. Métier (Alchimiste ou Apothicaire) ne sert qu'à le créer. (ZI 47 l.35)

#### Préparer une potion ou un onguent › Combien de temps ça se garde

| Composants | Potion | Onguent | Crue |
|---|---|---|---|
| Frais | 1 an, en fiole fermée | 1 mois | 1 ou 2 jours |
| Conservés | 6 mois | 1 mois | Impossible |
| Faisandés | 1 mois | 1 semaine | Impossible |
| Pourris | Souvent inutilisables | Inutilisables | Impossible |

(ZI 47 l.15, ZI 47 l.21, ZI 47 l.29)

#### Préparer une potion ou un onguent › Enduire une arme

- **Une dose** couvre une arme, ou trois flèches ou carreaux. (ZI 47 l.23)
- **Au calme** : pas de Test, en général. (ZI 47 l.23)
- **En combat**, sur une arme qui tranche ou qui perce : une Action et un Test de Corps à corps Intermédiaire (+0). À −5 DR ou pire, tu te blesses et tu subis toi-même l'onguent. (ZI 47 l.23)

### Preuves

> « Les potions sont généralement préparées avec la Compétence Métier (Alchimiste), ou avec la Compétence Métier (Apothicaire) avec une pénalité de -20. Une potion préparée dans les règles de l'art et avec des composants Frais peut être conservée pendant un an dans une fiole ou une bouteille hermétiquement fermée. Les potions créées avec des composants Conservés tiennent six mois, tandis que celles réalisées avec des composants Faisandés ne seront bonnes qu'un mois. Les composants Pourris sont souvent inutilisables pour la préparation de potions. » — `ZI 47 l.15`

> « Les onguents préparés avec des composants Frais ou Conservés peuvent être gardés pendant un mois avant de perdre leurs effets, ou de devenir toxiques. Ceux réalisés avec des composants Faisandés tiennent une semaine, alors que les composants Pourris sont inutilisables. » — `ZI 47 l.21`

> « Les onguents peuvent être appliqués directement sur une plaie ou bien étalés sur une arme ou une armure, selon leur effet. L'application d'un onguent sur une arme ne nécessite généralement pas de Test. Cependant, pour étaler un onguent sur une arme tranchante ou perçante en une Action pendant un combat, un Personnage doit réussir un Test de **Corps à corps Intermédiaire (+0)**. En cas d'échec de -5 DR ou plus, l'aventurier s'est blessé pendant la procédure et a été exposé à l'onguent, comme s'il avait été touché par une arme recouverte de cette substance. Un onguent permet d'enduire une arme ou trois carreaux ou flèches. » — `ZI 47 l.23`

> « La préparation d'onguents exige la Compétence Métier (Alchimiste), mais les Personnages qui possèdent la Compétence Métier (Herboriste) peuvent s'y essayer avec une pénalité de -20. » — `ZI 47 l.25`

> « Leur nom ne laisse pas de place à l'imagination : les préparations crues doivent être mâchées, avalées, bues ou ingérées telles quelles pour qu'elles fassent effet. Il arrive que certaines personnes cuisinent de tels composants, mais cela ne sert qu'à en améliorer le goût ou en faciliter l'ingestion. Les préparations crues exigent des composants Frais. Elles se conservent rarement plus d'un jour ou deux avant de devenir inutilisables, même en cas de cuisson. Aucune Compétence particulière n'est requise pour créer ou consommer une préparation crue, si ce n'est la connaissance des parties de l'animal qu'il faut ingérer. Les Compétences Métier (Cuisinier) et Métier (Empoisonneur) permettent à un Personnage de dissimuler le goût parfois désagréable des composants, que ce soit pour de bonnes ou de mauvaises raisons. » — `ZI 47 l.29`

> « La plupart des poisons sont créés à partir de composants végétaux, mais certains nécessitent le venin de différentes créatures. L'effort supplémentaire requis pour prélever de tels composants est parfois justifié, car les antidotes pour ces poisons sont tout aussi difficiles à préparer. La Compétence Métier (Empoisonneur) est utilisée pour appliquer ces poisons, déterminer la dose requise, en dissimuler le goût et ainsi de suite. La Compétence Métier (Alchimiste ou Apothicaire) peut également servir, mais uniquement pour la création de poisons. » — `ZI 47 l.35`

---

## Antidotes — ZI 47

### Règle

#### Soigner un empoisonné › Les antidotes

| Antidote | Prix | Disponibilité | Composant |
|---|---|---|---|
| Potion à deux têtes | = | = | Sang d'amphisbaena (1 Enc) |
| Solvant à bézoard | = | = | Estomac de chèvre (1 Enc) |

(ZI 47 l.89, ZI 47 l.109, ZI 47 l.291, ZI 47 l.293)

- **Potion à deux têtes** (potion, onguent ou crue) : +40 pour résister à n'importe quel poison. (ZI 47 l.89, ZI 47 l.93)
- **Solvant à bézoard** (potion) : verses-y une goutte d'un poison, et il devient l'antidote de ce poison. Il faut exactement la même préparation, pas une autre de la même recette. Une fois fait, il ne sert contre aucun autre. (ZI 47 l.107, ZI 47 l.113, ZI 47 l.115)
- **Contre une morsure**, le venin de la bête qui a mordu suffit. (ZI 47 l.115)

#### Soigner un empoisonné › Prévenir

**Protection du cerf** (potion, 3 CO, Rare) : bue avant, elle immunise une heure contre tout poison. Bue après, elle ne fait rien. (ZI 47 l.243, ZI 47 l.247, ZI 47 l.307)

### Preuves

> « Une préparation de sang d'amphisbaena confère un bonus de +40 pour résister aux effets de n'importe quel poison. » — `ZI 47 l.93`

> « Le solvant à bézoard est un mélange d'alcool et d'autres liquides conservés dans un estomac de chèvre pendant une nuit, avant d'être introduit dans une potion. Il n'est d'aucune utilité en l'état, mais il suffit d'y verser une goutte de n'importe quel poison pour en faire un antidote à cette substance. Cette capacité est bien entendu très pratique, mais elle est limitée par sa spécificité. En effet, l'antidote n'est efficace que si une goutte du poison particulier à traiter est utilisée. Les poisons similaires, même des mixtures fraîchement préparées avec les mêmes ingrédients, ne fonctionneront pas. Il faut prendre exactement le même poison issu de la même préparation. » — `ZI 47 l.113`

> « Cela ne pose pas de problème lorsqu'il s'agit de traiter la morsure d'un animal venimeux, car il est souvent possible de capturer la créature concernée et d'en extraire le venin. Cependant, il est plus difficile de soigner les empoisonnements criminels, car le coupable ne conserve généralement pas de preuves aussi flagrantes qu'un échantillon du poison utilisé. Quand une goutte du poison ciblé est ajoutée à une potion de solvant à bézoard, celle-ci ne doit pas être utilisée pour en traiter un autre. L'incorporation d'autres substances toxiques ne fait que rendre le mélange légèrement néfaste. » — `ZI 47 l.115`

> « Cette potion, préparée à partir des organes d'un grand cerf, est souvent considérée, à tort, comme un antidote universel. Pourtant, la protection du cerf n'est d'aucune utilité pour le traitement de poisons qui ont déjà été ingérés. Au contraire, elle prend effet lorsqu'elle est bue avant toute exposition à un poison d'origine naturelle ou surnaturelle. Pendant une heure après avoir consommé cette préparation, l'utilisateur est immunisé contre tous les États *Empoisonné*, ainsi que contre tout autre effet d'un poison. » — `ZI 47 l.247`

Prix : `ZI 47 l.290-293`.

---

## Concoctions de monstre — ZI 41-50

### Règle

#### Les concoctions › Prix et composants

| Concoction | Prix | Formes | Composant |
|---|---|---|---|
| Acide de troll | = | Potion, crue | Bile de troll (1 Enc) |
| Bouclier de la forge | = | Onguent | Bave de gueule d'effroi (1 Enc) |
| Camouflarbre | = | Onguent | Chair de sangsue caméléon (2 Enc) |
| Dernier souffle | = | Potion | Os de revenant (1 Enc) |
| Esprit clair | = | Potion | Sang de cornu (1 Enc) |
| Feu de Carroburg | = | Potion | Gelée d'amibe (2 Enc) |
| Feu liquide | = | Potion | Sang de grand taurus (1 Enc) |
| Fléau de la sorcière | = | Potion | Dent de gueule d'effroi (2 Enc) |
| Furie du preyton | = | Potion, onguent, crue | Bile de preyton (1 Enc) |
| Liqueur de serpent du prophète | = | Potion, onguent, crue | Venin d'amphisbaena (1 Enc) |
| Malveillance | = | Potion | Sang de chimère (1 Enc) |
| Poudre de veine | = | Potion, onguent | Serre de noctecorbe (1 Enc) |
| Protection du cerf | = | Potion | Rein ou foie de grand cerf (1 Enc) |
| Razorflamme | = | Potion, onguent | Bile de razorgor (1 Enc) |
| Remède de Lurek | = | Potion | Sang de rhinox ou de loup (1 Enc) |
| Sang-douleur | = | Potion, crue | Bile de squig (1 Enc) |
| Sang de la mer | = | Potion | Sang de wyrm des mers (1 Enc) |

(ZI 47 l.123-279, ZI 47 l.292-310)

**Disponibilité** : Rare. Le remède de Lurek est Limité, le dernier souffle Exotique. (ZI 47 l.292-310)

#### Les concoctions › Attaquer

- **Acide de troll** : perce 8 points d'Encombrement d'équipement, et inflige +9 Dégâts. Jeté comme arme de fortune : Atout *Perforante*, Défaut *Dangereuse*. (ZI 47 l.127)
- **Feu de Carroburg** : tu gagnes une fois le Trait *Souffle (Feu)*, à 10 Dégâts, sans dépenser d'Avantage. Aussitôt après, Test de Résistance Difficile (−20), ou 1 État *En flammes*. (ZI 47 l.183)
- **Feu liquide** : brûle sur n'importe quoi, même un marais. Jeté, il compte comme une bombe incendiaire, et ses États *En flammes* ne peuvent pas s'éteindre pendant 3 Rounds. (ZI 47 l.193)
- **Razorflamme**, dans une bombe incendiaire : ses flammes comptent comme une attaque Magique. (ZI 47 l.259)
- **Razorflamme**, sur une arme qu'on enflamme : pendant 1d10 Rounds, 1 État *En flammes* à chaque coup, et l'Atout *Magique*. En être pris avec peut valoir le bûcher. (ZI 47 l.261, ZI 47 l.263)
- **Malveillance** : Test de Résistance Complexe (−10). Réussi, tu as le Trait *Sang corrosif* pendant 3 Rounds plus ton DR : une créature *Bestiale* qui s'y brûle en te mordant ne te mord plus du combat. Raté, 2 États *Empoisonné*. (ZI 47 l.225)

#### Les concoctions › Tenir au combat

- **Furie du preyton** : *Frénésie* pendant 1d10 Rounds, que rien ne calme avant. (ZI 47 l.211)
- **Sang-douleur** : pendant une heure, le Trait *Insensible à la douleur*, et la plupart des effets des Blessures Critiques ne comptent plus, sauf une amputation. Tu peux quand même en mourir, et tout revient ensuite. (ZI 47 l.269, ZI 47 l.271)
- **Bouclier de la forge**, sur le corps et l'équipement : pendant une heure, 4 PA contre tout feu, même magique, pas d'État *En flammes*, mais −20 d'Agilité et d'Initiative. S'enlève à l'alcool. (ZI 47 l.137, ZI 47 l.139)
- **Fléau de la sorcière** : pendant une heure, le Trait *Résistance à la Magie 3* : 3 DR de moins à tout sort qui te touche. (ZI 47 l.203)
- **Le fléau en plusieurs doses** : chacune ajoute 1 à l'Indice et une heure. Pour chaque dose après la première, Test de Résistance Intermédiaire (+0), ou, pendant 10 Rounds, 1 État *Empoisonné* par Round pour toi et pour qui te touche à main nue. (ZI 47 l.205)

#### Les concoctions › Soigner

- **Poudre de veine**, onguent : retire tous les États *Hémorragique*, sans Test de Guérison. (ZI 47 l.233)
- **Poudre de veine**, potion : pendant une heure, retire 1 État *Hémorragique* à la fin de chacun de tes Rounds. Un vampire qui te mord n'en tire aucune Blessure. (ZI 47 l.235, ZI 47 l.239)
- **Une seconde dose de poudre de veine** pendant la première : Test de Résistance Intermédiaire (+0), ou 1d10 Blessures perdues et 1 État *Exténué*. (ZI 47 l.237)
- **Sang de la mer** : 3 États *Empoisonné* sans Test pour les éviter, ton Bonus d'Endurance en Blessures rendues, et le Trait *Régénération* tant qu'il te reste un *Empoisonné*. (ZI 47 l.279)
- **Remède de Lurek** : dans la minute, efface les malus de l'alcool et l'État *Ivre*. Ensuite, 1 État *Exténué* pendant 10 heures moins ton Bonus d'Endurance, que seuls le temps et le repos retirent. (ZI 47 l.103)
- **Protection du cerf**, bue avant : une heure sans craindre aucun poison. (ZI 47 l.247)

#### Les concoctions › Savoir et se cacher

- **Camouflarbre**, sur tout le corps : +40 aux Tests de Discrétion contre la vue. Sur le visage et les mains : +10, pour un quart de dose. L'odeur, elle, se sent. (ZI 47 l.147, ZI 47 l.151)
- **Dernier souffle**, dans la gorge d'un mort de moins d'un jour : pose-lui trois questions. Il peut se taire, pas mentir. À la quatrième, il devient une chose du Bois mort et attaque tout le monde. (ZI 47 l.159)
- **Esprit clair** : le Trait *À sang-froid*, et tu peux inverser un Test raté de Force Mentale. Mais un État *Surpris* ne part pas dès la première occasion. (ZI 47 l.169)
- **Liqueur de serpent du prophète** : des visions, au choix du MJ, et un Test de Résistance à l'alcool. Réussi : dans l'heure, un point de Chance inverse les dés de n'importe quel Test raté. (ZI 47 l.217)

### Preuves

> « Dans la minute qui suit l'ingestion, les pénalités de Caractéristique dues à des Tests de **Résistance à l'alcool** échoués ou à l'État *Ivre,* ainsi que décrit dans **WFJDR** p. 129. Le buveur subit alors un État *Exténué* pendant un nombre d'heures égal à 10 moins son Bonus d'Endurance. Cette pénalité ne pourra disparaître qu'avec du temps et du repos. » — `ZI 47 l.103`

> « Les sécrétions particulièrement caustiques du système digestif d'un troll sont souvent transportées et vendues dans des fioles prévues à cet effet. L'acide de troll est prisé des alchimistes, des sorciers, des forgerons pour la gravure et des ingénieurs pour la découpe de précision dans des endroits difficiles à atteindre. Extrêmement durable, il doit être manipulé avec précaution, sous peine d'y laisser quelques doigts. Une seule flasque suffit pour traverser 8 points d'Encombrement d'Équipement et inflige +9 Dégâts de base. Si l'acide de troll est utilisé comme une arme de fortune, il possède l'Atout Perforante et le Défaut Dangereuse. » — `ZI 47 l.127`

> « Cette substance gélatineuse, dérivée de la bave de gueule d'effroi, est parfois utilisée par les nains quand ils doivent manipuler des matériaux particulièrement chauds ou bien s'occuper d'un dragon. En effet, il suffit de recouvrir son équipement et son propre corps avec cet onguent pour se préserver temporairement des effets néfastes du feu. Un flacon de bouclier de la forge confère 4 PA contre les Dégâts de feu de toutes sortes, y compris ceux d'origine magique, et immunise contre l'État *En flammes*. En revanche, l'utilisateur subit aussi une pénalité de -20 à l'Agilité et l'Initiative, car il doit veiller constamment à ne pas perdre l'équilibre à cause du produit » — `ZI 47 l.137`

> « glissant dont il est recouvert. Le contenu d'un flacon agit pendant une heure, mais il peut être éliminé avant ce délai en frottant avec de l'alcool. » — `ZI 47 l.139`

> « Le camouflarbre est parfois préparé et utilisé par les elfes sylvains, quand même leur fameuse habilité à arpenter leurs forêts discrètement ne suffit plus à les dissimuler aux proies aux aguets. Étalé sur n'importe quelle surface, il prend lentement l'aspect de son environnement, afin de permettre à son utilisateur de mieux se fondre dans le paysage. Cette substance se distingue toutefois par son odeur nauséabonde. Elle est donc réservée à la traque de créatures à l'odorat peu développé, comme des intrus humains rôdant dans les bois. » — `ZI 47 l.147`

> « Quand un individu se recouvre entièrement de camouflarbre, il bénéficie d'un bonus de +40 pour tous les Tests de **Discrétion** basés sur la vue. Une utilisation plus modeste, par exemple en se limitant au visage et aux mains, confère un bonus de +10 et ne consomme qu'un quart de dose. » — `ZI 47 l.151`

> « Si on déverse cette potion dans la gorge d'un cadavre frais de moins d'un jour, elle permet de le ramener brièvement à la vie. Il peut à peine bouger et s'exprime dans un chuchotement funeste presque inaudible. Il est alors possible de lui poser trois questions. La personne ranimée n'est pas obligée de répondre, mais elle ne peut pas mentir, comme avec le sort *Dernières paroles*. Malheureusement, cette concoction alchimique est instable. Si on ne pose que trois questions à la créature, elle retrouve le repos éternel après quelques minutes. Cependant, si on lui en pose une quatrième, le cadavre se transforme en une chose du Bois mort et s'attaque à toutes les personnes présentes. » — `ZI 47 l.159`

> « Après avoir ingéré cette potion, le consommateur gagne le Trait de créature À sang-froid et peut inverser les Tests échoués basés sur la Force Mentale. S'il reçoit un État *Surpris*, ce dernier n'est pas perdu lors de la première occasion (en général, à la fin du Round ou si la victime est attaquée). » — `ZI 47 l.169`

> « Après avoir bu cette potion, l'utilisateur gagne le Trait de créature Souffle +10 (Feu) (**WFJDR**, p. 341). Il peut activer ce Trait une fois sans dépenser d'Avantage, et les effets de la boisson se dissipent ensuite. Immédiatement après avoir craché du feu, l'utilisateur doit faire un Test de **Résistance Difficile (-20)**. S'il échoue, il subit un État *En flammes*. » — `ZI 47 l.183`

> « Le sang de grand taurus traité par un procédé alchimique est mis en bouteille dans de petites fioles hermétiquement fermées. Lorsqu'il est déversé, il prend feu et brûle pendant un certain temps sur *n'importe quelle surface*, même un sol gelé ou un marais, mais il finira par s'éteindre en l'absence de combustible. Ce liquide est généralement trop rare et précieux pour être utilisé comme une arme, mais si c'est le cas, il est considéré comme une bombe incendiaire (**WFJDR**, p. 295). Cependant, les États *En flammes* dus à cette attaque *ne peuvent pas* être annulés pendant 3 Rounds, même si la cible est complètement plongée dans l'eau. » — `ZI 47 l.193`

> « C'est cette particularité qui permet aux alchimistes de créer la potion du nom de fléau de la sorcière. Préparée à partir de dents broyées, elle confère une protection modérée contre la magie. Après ingestion, l'utilisateur gagne le Trait de créature Résistance à la Magie 3, qui réduit de 3 le DR de tout sort qui l'affecte. Cet effet dure une heure. » — `ZI 47 l.203`

> « Il est possible de consommer plusieurs doses à la fois, chacune augmentant de 1 la valeur de Résistance à la Magie et prolongeant d'une heure la durée de l'effet. On raconte que cette protection pourrait devenir permanente en buvant suffisamment de potions de fléau de la sorcière. C'est cependant une pratique peu judicieuse. L'utilisateur doit faire un Test de **Résistance Intermédiaire (+0)** pour chaque dose ingérée après la première. En cas d'échec, il commence à sécréter la bave visqueuse et toxique qui recouvre chaque gueule d'effroi. Il subit un État *Empoisonné* par Round, tout comme quiconque le touche sans prendre les précautions qui s'imposent, par exemple en portant des gants épais. Cet effet dure pendant dix Rounds. Si l'utilisateur est encore vivant, la potion se dissipe et tous les États *Empoisonné* liés à sa consommation disparaissent. » — `ZI 47 l.205`

> « Le preyton est une créature habitée par un état de rage permanent, que de nombreux mythes tentent d'expliquer. Cependant, une chose est sûre : il est extrêmement facile d'extraire cette fureur de son corps. Quand une personne boit cette potion, elle entre immédiatement dans un État de *Frénésie* (**WFJDR**, p. 190), qui dure 1d10 Rounds et ne peut pas être calmée avant ce délai. » — `ZI 47 l.211`

> « Ce breuvage extrêmement puissant a été distillé avec de petites quantités de venin d'amphisbaena, et permettrait à celui qui l'ingère d'avoir des visions précises d'événements passés et futurs. L'utilisateur n'a plus aucun contrôle sur ce qu'il perçoit, si tant est qu'il perçoive quoi que ce soit. Les informations obtenues ainsi sont laissées à la discrétion du MJ. Il doit effectuer un Test de **Résistance à l'alcool**. En cas de succès, grâce aux avenirs potentiels qui défilent devant lui, il pourra dépenser un point de Chance dans l'heure qui suit pour inverser les dés de n'importe quel Test échoué. » — `ZI 47 l.217`

> « Ce breuvage légendaire serait préparé en mélangeant du sang de chimère avec de nombreux ingrédients exotiques et de la bière naine extra forte. Cette substance transforme alors le sang de celui qui l'ingère en une arme mortelle. Son buveur doit effectuer un Test de **Résistance Complexe (-10)**. En cas de succès, il obtient le Trait de créature Sang corrosif pendant 3+DR Rounds. S'il échoue, il subit deux États *Empoisonné*. Toute créature possédant le Trait de créature Bestial mordant l'utilisateur et recevant des Dégâts en conséquence ne le mordra plus pendant le combat, mais elle pourra toujours attaquer avec d'autres méthodes. » — `ZI 47 l.225`

> « Ce mélange n'est pas aussi populaire que le faxtoryll, mais il est parfois utilisé pour traiter les saignements abondants dans les régions où cette herbe se fait rare. Lorsqu'on la prépare comme un onguent, la poudre de veine peut être étalée sur une plaie pour dissiper tous les États *Hémorragique* sans nécessiter de Test de **Guérison**. » — `ZI 47 l.233`

> « Sous forme de potion, l'effet est moins radical, mais il dure plus longtemps. Après avoir bu une potion de poudre de veine, un Personnage peut annuler un État *Hémorragique* à la fin de chacun de ses Rounds pendant une heure. Cette mixture est parfois utilisée par les gladiateurs et autres lutteurs professionnels en préparation d'un combat difficile. » — `ZI 47 l.235`

> « Cependant, la poudre de veine peut être dangereuse, quelle que soit la façon dont on s'en sert. Si un Personnage utilise une deuxième dose de potion ou d'onguent alors qu'il est déjà sous l'effet de la poudre de veine, il doit réussir un Test de **Résistance Intermédiaire (+0)** ou perdre 1d10 Blessures et subir un État *Exténué*, car son sang commence à coaguler dans ses propres veines. » — `ZI 47 l.237`

> « Les potions de poudre de veine ont une fonction alternative bien moins connue, dans les combats contre les vampires et autres morts-vivants. En effet, il est impossible pour un vampire ou un monstre avec le Trait de créature Vampirique de se nourrir du sang d'une personne sous l'effet de la poudre de veine. Ils ne récupèrent pas de Blessures lorsqu'ils mordent des victimes ayant récemment ingéré une potion de poudre de veine. » — `ZI 47 l.239`

> « Cette potion, préparée à partir des organes d'un grand cerf, est souvent considérée, à tort, comme un antidote universel. Pourtant, la protection du cerf n'est d'aucune utilité pour le traitement de poisons qui ont déjà été ingérés. Au contraire, elle prend effet lorsqu'elle est bue avant toute exposition à un poison d'origine naturelle ou surnaturelle. Pendant une heure après avoir consommé cette préparation, l'utilisateur est immunisé contre tous les États *Empoisonné*, ainsi que contre tout autre effet d'un poison. » — `ZI 47 l.247`

> « Cette préparation, produite à partir des fluides corporels impurs des razorgors, est une forme puissante et corrompue du naphte naturel. La razorflamme est utilisée pour fabriquer des dispositifs explosifs inflammables particulièrement dangereux. Les bombes incendiaires créées à l'aide de razorflamme produisent des flammes surnaturelles qui consument l'esprit comme la chair et comptent comme une attaque Magique. » — `ZI 47 l.259`

> « Un onguent de razorflamme peut être étalé sur n'importe quelle arme puis enflammé. L'arme inflige alors un État *En flammes* à chaque coup. Ce feu brûle pendant 1d10 Rounds. Pendant cette période, l'arme est également considérée comme ayant l'Atout Magique. » — `ZI 47 l.261`

> « L'utilisation de la razorflamme comme une arme est perçue comme une hérésie par de nombreuses religions du Vieux Monde, en particulier par le culte de Morr, qui a pu constater directement les pitoyables vestiges spirituels qui s'échappent des personnes tuées de cette manière. Dans certaines provinces, quiconque est surpris en possession d'une fiole de cette substance est condamnée au bûcher. La razorflamme confisquée est bien entendu utilisée pour en allumer le feu. » — `ZI 47 l.263`

> « La plupart des gens qui boivent du Sang-douleur n'en reprennent jamais plus. En dépit de son utilité indéniable, le prix à payer est souvent trop élevé. Ingérer cette substance permet d'obtenir le Trait de créature Insensible à la douleur et d'ignorer les effets de la plupart des Blessures Critiques, à l'exception d'une amputation. Ainsi, on a déjà observé des utilisateurs continuer de se battre alors qu'ils étaient transpercés par une dizaine de flèches ou d'une pâleur cadavérique à force de perdre du sang. Cet effet dure une heure. Passé ce délai, il se dissipe et toutes les blessures subies se font soudain sentir. » — `ZI 47 l.269`

> « Veuillez noter que cette préparation n'empêche pas son utilisateur de subir une Blessure Critique ou d'en mourir, mais simplement d'en ignorer la plupart des effets. » — `ZI 47 l.271`

> « Le sang de la mer est un des « remèdes » les plus tristement célèbres du Vieux Monde. Son ingrédient principal, qui est à l'origine de son nom, est du sang extrait du foie d'un wyrm des mers adulte, ainsi que des fragments d'autres organes. Il possède d'incroyables capacités régénératives, mais il se distingue aussi par sa toxicité très élevée. L'utilisateur subit immédiatement 3 États *Empoisonné* auxquels il est impossible de résister initialement. Il récupère autant de Blessures que son Bonus d'Endurance et obtient le Trait de créature Régénération. C'est alors à Ranald de choisir si la régénération agira plus rapidement que l'effet du poison. Quand tous les États *Empoisonné* sont dissipés, le Trait de créature Régénération disparaît également. » — `ZI 47 l.279`

Prix et formes : `ZI 47 l.294-310`.

---

## Breuvage, skataplasme et maletabac — LRCC 10, 21

### Règle

#### Les concoctions › Celles des skavens

- **Breuvage skaven** : lance 1d100. L'effet dure 2d10 Rounds moins ton Bonus d'Endurance, au moins 1. (LRCC 21 l.310, LRCC 21 l.312)
- **Qui n'est pas skaven** fait ensuite un Test de Résistance Intermédiaire (+0). Raté : 1 État *Empoisonné* et 1 *Hémorragique*. À −6 DR ou pire, 1 État *En flammes* en plus. (LRCC 21 l.312, LRCC 21 l.314)

| 1d100 | Breuvage |
|---|---|
| 01–29 | **Frelaté** : 2 États *Empoisonné*, rien d'autre |
| 30–59 | **Haineux** : le Trait *Haine* envers tous tes ennemis |
| 60–89 | **Frénétique** : le Trait *Frénésie* |
| 90–100 | **Enragé** : le Trait *Frénésie*, +2 au Bonus de Force pour les Dégâts, et 1 Blessure par Round d'effort |

(LRCC 21 l.316-322)

- **Skataplasme** : rend aussitôt 1d10 + 1 Blessures. Chaque fois, Exposition modérée à la Corruption. (LRCC 21 l.346)
- **Maletabac à priser**, pour la magie skaven : +1 DR à un Test de Focalisation. Sur une Incantation Imparfaite, ajoute 1d10 au lancer sur la table. (LRCC 10 l.162)
- **Dépendance** : un skaven qui mange une amulette de malepierre fait un Test de Force Mentale Complexe (−10). Raté, il lui en faut une par jour, ou −10 à tous ses Tests par jour de manque. Rien n'en guérit. (LRCC 21 l.350)

### Preuves

> « Cette décoction est élaborée à partir de malepierre et du sang de toutes sortes de créatures. Les skavens la boivent pour se rendre plus féroces au combat, mais ses effets secondaires sont imprévisibles. Après en avoir consommé une dose, consultez le tableau à la page suivante. » — `LRCC 21 l.310`

> « Les effets du breuvage skaven persistent pendant 2d10 - Bonus d'Endurance Rounds, avec un minimum d'un Round. Les non-skavens qui ingurgitent cette boisson sont affectés par elle de la même manière que les skavens, mais une fois les effets dissipés, ils doivent immédiatement faire un Test de **Résistance** » — `LRCC 21 l.312`

> « <span id="page-43-0" data-folio="40"></span>**Intermédiaire (+0)**. S'ils échouent, ils subissent un État *Empoisonné* et un État *Hémorragique*. En cas d'Échec Stupéfiant (–6 DR ou pire), s'y ajoute également un État *En flammes*. » — `LRCC 21 l.314`

> « Cet onguent à l'odeur nauséabonde soigne instantanément 1d10+1 Blessures par application. La chair se tord et fusionne de manière perturbante pour refermer la plaie. Chaque utilisation compte comme une Exposition modérée à la Corruption. » — `LRCC 21 l.346`

> « La malepierre est au centre de la vie des skavens et certains peuvent en devenir dépendants. Chaque fois qu'un skaven mange une amulette en malepierre, il doit réussir un Test de **Force Mentale Complexe (–10)** ou devenir dépendant. Un skaven dépendant doit avaler 1 amulette en malepierre par jour ou subir une pénalité cumulative de –10 à tous les Tests pour chaque jour passé sans ingérer de malepierre. Il n'existe aucun remède à la dépendance à la malepierre, et presque tous les skavens puissants consomment des quantités considérables de cette substance. Leur métabolisme y est particulièrement bien adapté, et même si de fortes doses de malepierre restent dangereuses pour la plupart des skavens (d'où le fait qu'ils emploient des vermines de bas rang et des prisonniers pour l'extraire), lorsqu'elle est absorbée en petites quantités, elle semble prolonger indéfiniment leur espérance de vie. » — `LRCC 21 l.350`

> « Les utilisateurs de magie skavens portent souvent sur eux des préparations à base de poudre de malepierre leur permettant d'acquérir plus de pouvoir magique au moment où ils en ont besoin. Tout utilisateur de magie skaven peut absorber une dose de maletabac à priser lorsqu'il effectue un Test de Focalisation. Le tabac à priser fournit +1 DR au Test, mais en cas d'Incantation Imparfaite, il faudra ajouter +1d10 à tous les lancers du tableau d'Incantation Imparfaite. » — `LRCC 10 l.162`

Table BREUVAGE SKAVEN : `LRCC 21 l.316-322`.

---

## Armes du clan Skryre et des autres clans — LRC 008, 073 ; LRCC 21

**Source :** LRC 008 l.115-136, LRC 073 l.31-52, LRCC 21 l.133-225, LRCC 21 l.247-288

### Règle

#### Armes skavens › Tirer à la malepierre

*Le Rat Cornu Compagnon* redonne ces armes avec d'autres valeurs : une règle optionnelle choisit le livre. (LRCC 21 l.260-264)

| Arme, d'après *Le Rat Cornu* | Dégâts | Portée | Recharge |
|---|---|---|---|
| Pistolet à malepierre | +8 | 30 | 1 |
| Mousquet à malepierre | +7 | 40 | 2 |
| Jezaïl à malepierre | +11 | 120 | 4 |

(LRC 008 l.133-135)

| Arme, d'après son *Compagnon* | Dégâts | Portée | Recharge |
|---|---|---|---|
| Pistolet à malepierre | +9 | 30 | 1 |
| Mousquet à malepierre | = | = | 2 |
| Jezaïl à malepierre | +12 | 100 | 3 |

(LRCC 21 l.262-264)

- **L'Atout Malepierre** : l'attaque est magique, et chaque coup qui blesse donne une Exposition mineure à la Corruption. (LRC 008 l.115)
- **Maladresse avec le pistolet, le mousquet ou le jezaïl** : lance 1d10. Sur 1, l'arme explose (Explosion 1) et se détruit. Sinon, lance sur le Tableau des Oups ! (LRCC 21 l.189, LRCC 21 l.217, LRCC 21 l.221)
- **Jezaïl et munitions ordinaires** : Portée 72 et Dégâts +5. (LRCC 21 l.185)

#### Armes skavens › Globes et gaz

- **Globe de vent toxique qui se brise** : un nuage de 3 mètres de diamètre, pendant 1d10 − 1 Rounds. (LRC 008 l.127)
- **Dans le nuage** : Test de Résistance Intermédiaire (+0) à chaque Round. Raté, 4 Blessures, sans compter l'armure ni l'Endurance. (LRC 008 l.127)
- **Lancer raté** : lance 1d10. Sur 1, le globe tombe à tes pieds, intact. De 2 à 9, il tombe à 1d10 mètres de la cible. Sur 10, il se brise à tes pieds. (LRC 008 l.121-125)
- **Sphère de mort** : un nuage deux fois plus grand. Test de Résistance Difficile (−20), ou 1d10 Blessures, réduites par l'Endurance et l'armure. (LRCC 21 l.225)

#### Armes skavens › Armes à deux

- **Le lance-maleflamme, la mitrailleuse et le mortier demandent deux skavens.** L'un vise, l'autre porte la munition. (LRCC 21 l.267)
- **La foreuse à malepierre aussi.** L'un tient la pointe, l'autre porte le condensateur. (LRC 073 l.37)

| 1d10 | Maladresse avec le lance-maleflamme |
|---|---|
| 1 | Il explose : 2d10 + 5 Dégâts à 5 mètres |
| 2–9 | Fuite : 2 États *En flammes* à 3 mètres, 1 de 3 à 6 mètres |
| 10 | Rien ne part ; tu peux tirer au Round suivant |

(LRCC 21 l.199-203)

| 1d10 | Maladresse avec la foreuse à malepierre |
|---|---|
| 1 | Sous terre, le tunnel s'effondre : 1d10 Dégâts et autant d'États *Empêtré* à qui la tient, 1d10 − 3 Dégâts à 5 mètres |
| 2–6 | Elle casse, jusqu'à un Test de Métier (Ingénierie) Très Difficile (−30) |
| 7–8 | Surchauffe : +16 Dégâts, puis elle explose après deux Rounds d'emploi de plus |
| 9–0 | Elle explose : +12 Dégâts, Explosion 5 |

(LRC 073 l.47-52)

- **Mitrailleuse ratling** : lance 1d10 au premier tir qui suit la recharge. C'est l'Indice d'À répétition de la cartouchière. (LRCC 21 l.274, LRCC 21 l.288)
- **Fusée-funeste, sur une Maladresse** : lance 1d100. Pétard mouillé, tir dévié de 2d10 mètres, ou explosion sur le tireur. (LRCC 21 l.133-139)

### Preuves

> « Les attaques des armes possédant l'Atout Malepierre sont considérées comme magiques. En plus des dégâts normaux, chaque coup causant des blessures provoque une Exposition mineure à la Corruption. » — `LRC 008 l.115`

> « Lorsque le globe se brise, il libère un nuage de gaz toxique de 3 mètres de diamètre sur 3 mètres de haut. Le nuage persiste pendant 1d10–1 Round (un lancer de 1 indique qu'un courant d'air ou une brise assez forte permet de le disperser instantanément). Chaque Personnage se trouvant à l'intérieur du nuage doit effectuer un Test de **Résistance Intermédiaire (+0)**, modifié par le Talent Résistance (Poison) et tout autre facteur que le MJ juge pertinent. En cas d'échec, le Personnage en question subit 4 Blessures, sans tenir compte de l'armure et du Bonus d'Endurance. Ce Test doit être répété chaque fois qu'un Personnage termine son tour dans le nuage. » — `LRC 008 l.127`

> « La foreuse à malepierre est un dispositif expérimental skaven qui permet une excavation rapide. Elle peut traverser les formations rocheuses les plus résistantes en seulement quelques secondes. Elle est alimentée par de la malepierre, ce qui la rend potentiellement très instable. La foreuse à malepierre exerce une influence corruptrice majeure. » — `LRC 073 l.33`

> « La foreuse à malepierre se compose d'une pique avec une pointe de malepierre reliée à un condensateur à malepierre enveloppé de laiton par un enchevêtrement de tuyaux et de fils. Elle doit être manipulée par deux skavens : le premier doit porter le condensateur et le deuxième doit faire fonctionner la pointe. » — `LRC 073 l.37`

> « Comme la plupart des inventions de la technomancie du clan Skryre, la foreuse à malepierre est dangereuse et peu fiable. En cas de Maladresse lors de son utilisation, effectuez un lancer selon le tableau suivant : » — `LRC 073 l.45`

> « Semblable en certains points au jezaïl d'Arabie, le jezaïl à malepierre contient une petite quantité de malepierre incorporée dans l'arme lors de sa fabrication ; il en va de même pour ses munitions. Ce fusil peut utiliser de la poudre noire et des balles ordinaires, mais cela réduit sa Portée à 72 et ses Dégâts à +5. » — `LRCC 21 l.185`

> « Si une attaque au jezaïl à malepierre résulte en une Maladresse, lancez 1d10. Si vous obtenez un 1, le jezaïl explose dans les mains de son manieur, s'autodétruisant dans une *Explosion 1* qui inflige les mêmes Dégâts qu'un tir réussi. Si vous obtenez un résultat entre 2 et 10, lancez un dé selon le *Tableau des Oups !* p. 160 de **WFJDR**. » — `LRCC 21 l.189`

> « Il s'agit d'un globe de vent toxique encore plus puissant que la normale, capable de diffuser de grandes quantités de gaz mortel. La sphère de mort est donc identique à un globe de vent toxique ordinaire, mais libère un nuage de fumée deux fois plus important et force ses victimes à réussir un Test de **Résistance Difficile (–20)** pour résister à ses effets ; celles qui y échouent perdent perdent 1d10 Blessures, modifiées par leur Bonus d'Endurance et l'Armure. » — `LRCC 21 l.225`

> « \*Ces armes nécessitent de grosses munitions ou d'autres composants séparés et requièrent donc une équipe d'au moins deux personnes pour être utilisées correctement. Le nombre figurant ici est l'Encombrement supporté par l'artilleur principal (le skaven qui vise avec l'arme et appuie sur la détente). Le *Tableau des munitions* ci-dessous indique la charge supplémentaire que doit porter le second skaven de l'équipe. » — `LRCC 21 l.267`

> « \*\* Générez ce nombre la première fois que vous tirez avec une Mitrailleuse ratling après l'avoir rechargée. » — `LRCC 21 l.288`

Tables : armes à distance `LRC 008 l.131-136` et `LRCC 21 l.245-264`, foreuse `LRC 073 l.41-52`, munitions `LRCC 21 l.271-282`.

---

## Dépecer un monstre et vendre les morceaux — ZI 41-50

### Règle

#### Dépecer un monstre › Quels morceaux garder

1. **Fais un Test de Savoir (Bêtes) ou de Savoir (Remèdes).** Pour une bête venimeuse, Métier (Empoisonneur) va aussi ; pour une bête mystique, Savoir (Magie). (ZI 46 l.64)
2. **Réussi** : tu sais quoi garder, quel que soit ton DR. (ZI 46 l.64)
3. **Raté** : la quantité baisse d'un cran par DR d'échec. (ZI 46 l.64)

| Taille | Ce qu'on en tire |
|---|---|
| Plus petite que Moyenne | 1 Enc |
| Moyenne | 2 Enc |
| Grande | 4 Enc |
| Énorme | 8 Enc |
| Monstrueuse | 16 Enc |

(ZI 46 l.54-58)

#### Dépecer un monstre › Garder la viande

**Le jour même**, un Test de Survie en extérieur et de quoi saler, fumer ou mettre en bocal conservent les morceaux. Raté, ils sont perdus. (ZI 46 l.129)

**Un organe à venin** : Survie en extérieur Complexe (−10), ou Métier (Empoisonneur). (ZI 46 l.131)

| État | Sans rien faire | Conservé | Prix |
|---|---|---|---|
| Frais | Le jour même | | × 2 |
| Conservé | | Jusqu'à 6 jours | × 1 |
| Faisandé | Après 2 jours | Après 6 jours | Moitié |
| Pourri | Après 5 jours | Après 9 jours | 1/8, seulement si Exotique ou Unique |
| Sans valeur | Après 7 jours | Après 12 jours | Rien |

(ZI 46 l.127, ZI 46 l.129, ZI 46 l.133, ZI 46 l.135, ZI 46 l.137-140)

**Le sort *Conservation*** garde sans limite 1 ou 2 points d'Encombrement. Au-delà, les morceaux perdent sans doute leur pouvoir. (ZI 46 l.142)

#### Vendre les morceaux › Le prix

1. **Prends le prix de base** d'un point d'Encombrement, selon la rareté : (ZI 46 l.32, ZI 46 l.34-37)

| Commune | Limitée | Rare | Exotique | Unique |
|---|---|---|---|---|
| 80 sous | 10/– | 1 CO | 3 CO | 5 CO ou plus |

(ZI 46 l.34-37)

2. **Multiplie-le** selon le danger que court le chasseur : (ZI 46 l.41, ZI 46 l.43)

| Inoffensive | Inquiétante | Menaçante | Mortelle |
|---|---|---|---|
| × 0,5 | × 1 | × 2 | × 3 |

(ZI 46 l.45-48)

3. **Multiplie-le** selon l'état des morceaux. (ZI 46 l.125)

#### Vendre les morceaux › Trouver un acheteur

| Où | Test de Ragot |
|---|---|
| Cité | Facile (+40) |
| Ville | Intermédiaire (+0) |
| Village | Très difficile (−30) |

(ZI 46 l.160)

- **Des morceaux connus pour leur poison** attirent des acheteurs louches. Un Test de Ragot raté alerte les autorités. (ZI 46 l.162)
- **Une commande** : un acheteur qui veut du Frais paie en général la chasse. (ZI 46 l.158)
- **Entre deux aventures**, la vente peut être une Activité. (ZI 46 l.164)

#### Vendre les morceaux › Créature par créature

| Créature | Rareté, Taille, danger | 1 Enc | Ce qu'on en dit |
|---|---|---|---|
| Amibe | Limitée, Moyenne, Inquiétante | = | Sa gelée prend feu |
| Amphisbaena | Exotique, Grande, Inoffensive | = | Le venin des deux têtes guérit tout poison |
| Arachnarok | Limitée, Monstrueuse, Menaçante | = | Ses filières broyées font une colle |
| Bête de l'Oblast | Unique, Énorme, Mortelle | 15 CO | La vaincre rend célèbre |
| Brise-Krag | Unique, Énorme, Menaçante | = | Sa corne guérit tous les maux |
| Brochet du Stir | Commune, Grande, Inoffensive | = | Ses écailles disent l'avenir |
| Caledair, la Faux de Feu | Unique, Monstrueuse, Mortelle | 15 CO | Mille usages pour les sorciers |
| Carnosaure | Exotique, Énorme, Menaçante | = | Son rugissement guérit la couardise |
| Chat sauvage | Commune, Moyenne, Inquiétante | = | Fourrure très prisée |
| Chimère | Exotique, Énorme, Mortelle | = | Sa fourrure effraie les animaux |
| Chose du Bois mort | Exotique, Moyenne, Inquiétante | 3 CO | Boire dans son crâne fait voir les morts |
| Cockatrice | Exotique, Grande, Menaçante | = | Ses yeux étourdissent |
| Cornu | Rare, Grande, Inquiétante | = | Ses dents percent toute armure |
| Déchiqueteur de cadavres de Carroburg | Unique, Énorme, Mortelle | 15 CO | Ses écailles font une cape d'invisibilité |
| Dragon barbelé | Exotique, Énorme, Mortelle | = | Ses écailles font des plaies qui ne guérissent pas |
| Dragon de la forêt | Exotique, Énorme, Mortelle | = | Ses écailles font une cape qu'on ne piste pas |
| Fantasma | Unique, Énorme, Mortelle | 15 CO | Son cœur est un rubis |
| Faucon des Montagnes Grises | Rare, Grande, Inquiétante | = | Ses plumes guident les flèches |
| Géant | Rare, Énorme, Menaçante | 2 CO | Ses ongles font des boucliers |
| Grand aigle | Exotique, Énorme, Menaçante | = | Ses yeux guérissent la cécité |
| Grand cerf | Rare, Grande, Inquiétante | = | Longue vie et vigueur |
| Grand taurus | Rare, Énorme, Menaçante | = | Sa corne protège du feu |
| Griffon | Rare, Énorme, Inquiétante | 1 CO | Ses plumes portent bonheur |
| Gueule d'effroi | Exotique, Grande, Menaçante | = | Belles dents et défenses, une fois polies |
| Heomreth | Exotique, Énorme, Mortelle | 9 CO | On ne ment pas en tenant sa serre |
| Il Potente Granchio | Unique, Monstrueuse, Mortelle | = | Carapace de pierres précieuses |
| Léviathan | Exotique, Monstrueuse, Mortelle | = | Ses os sculptés donnent des pouvoirs |
| Lion de guerre de Chrace | Unique, Grande, Menaçante | = | Ses griffes éloignent les animaux |
| Loup géant | Limitée, Moyenne, Inquiétante | 10/– | Signe de la faveur d'Ulric |
| Macareux à bec tranchant | Limitée, Petite, Inoffensive | = | Son bec coupe tout |
| Mangeuse d'hommes de la Drakwald | Limitée, Grande, Menaçante | 1 CO | Un poison indétectable |
| Noctecorbe | Rare, Petite, Inquiétante | 1 CO | Son bec arrête les saignements |
| Ombre du fleuve | Unique, Grande, Menaçante | 10 CO | Un goût unique |
| Peau-de-loup | Exotique, Moyenne, Inquiétante | = | En écorcher un lève la malédiction d'un autre |
| Pégase noir | Exotique, Grande, Menaçante | = | Un oreiller qui endort les fautifs |
| Preyton | Exotique, Grande, Inquiétante | = | Son bois garde une lame tranchante |
| Rat ogre briseur d'os | Exotique, Énorme, Menaçante | = | On en tire de la malepierre |
| Raukos | Unique, Grande, Menaçante | = | Son foie double la vie |
| Razorgor | Limitée, Grande, Inquiétante | = | Son estomac contient tout liquide |
| Revenant | Rare, Moyenne, Inquiétante | 1 CO | Ses os raniment un cadavre |
| Rhinox | Limitée, Grande, Inquiétante | = | Sa queue éloigne les mouches |
| Sangsue caméléon | Limitée, Petite, Inoffensive | = | Une potion pour changer d'apparence |
| Sirène | Rare, Moyenne, Inquiétante | = | Ses cheveux font respirer sous l'eau |
| Sorcière troll des rivières | Rare, Énorme, Menaçante | = | Son filet dissipe les malédictions |
| Squig | Limitée, Moyenne, Inoffensive | 5/– | Bon engrais |
| Stégadon | Exotique, Énorme, Menaçante | = | Plaques que rien ne perce |
| Trégara | Rare, Grande, Inquiétante | = | Son urine chasse les rats |
| Troll des rivières | Rare, Grande, Inquiétante | = | Sa chair fait repousser un membre |
| Ver des marais | Rare, Énorme, Inquiétante | = | Sa peau fait de beaux habits |
| Vieux Dos-de-pus | Unique, Énorme, Menaçante | 10 CO | Son sang rend frénétique |
| Vouivre | Rare, Énorme, Menaçante | 2 CO | Son venin tue n'importe quoi |

(ZI 46 l.66-120)

**Une créature qui n'y est pas** suit la règle du prix. Ces usages sont des rumeurs, souvent sans fondement. (ZI 46 l.15, ZI 46 l.30)

### Preuves

> « Vous trouverez ci-après quelques règles concernant l'étrange marché, pouvant s'avérer lucratif, des « pièces de monstre » qui se développe dans l'Empire et d'autres pays du Vieux Monde. Elles couvrent spécifiquement les organes de créatures prélevés pour d'autres raisons que la préparation du prochain repas. Le plus souvent, on sera intéressé par leurs propriétés inhabituelles, même si parfois infondées. Comme le dit si bien Gromsdottir, la valeur est le produit de la demande, même si cette dernière repose sur des faits discutables. » — `ZI 46 l.15`

> « Le coût de base des pièces de monstres brutes est déterminé par la rareté et la dangerosité de la bête en question. Toutes les créatures sont considérées comme étant « plutôt » dangereuses, mais celles qui possèdent des capacités inhabituelles valent deux fois plus que la moyenne. Bien entendu, certains monstres sont si répugnants que personne n'envisagerait de faire quoi que ce soit de leurs cadavres, sauf peut-être les brûler. Ainsi, le foie de skaven peut avoir une certaine utilité alchimique (en dehors de la fonction qu'il remplissait pour son propriétaire d'origine), mais aucun chercheur n'a encore eu le courage de s'y intéresser. » — `ZI 46 l.30`

> « L'unité de mesure de base est 1 point d'Encombrement. On considère que les parties de créature plus légères comptent tout de même pour 1 Enc, car elles doivent sûrement être manipulées avec précaution. » — `ZI 46 l.32`

> « Certains monstres sont si redoutables que les chasseurs sont en droit d'exiger une prime de risque. À l'inverse, d'autres bêtes sont relativement inoffensives, et le prix diminue en conséquence. Les valeurs attribuées à chaque créature reflètent la menace qu'elle représente pour l'habitant moyen du Vieux Monde. Elles ne doivent pas servir pour préparer des rencontres pour vos Joueurs. En effet, la dangerosité réelle des monstres varie d'un groupe à un autre, et les circonstances d'un tel affrontement doivent également être prises en compte. Un rhinox qui charge en direction de héros équipés d'armes à poudre noire en pleine prairie constitue, au mieux, une menace modérée. Cependant, si le même animal était rencontré dans une clairière au beau milieu de la nuit, la situation risquerait de tourner au désastre pour les aventuriers. » — `ZI 46 l.41`

> « Multipliez le coût de base par point d'Encombrement par le nombre donné ci-dessous pour déterminer le prix final pour chaque morceau de créature. » — `ZI 46 l.43`

> « Ce n'est pas tout de tuer un monstre, il faut encore savoir identifier les parties qui intéresseront les acheteurs potentiels. Il peut s'agir d'un ou plusieurs organes ou bien de son sang qui auraient, selon la rumeur, des propriétés médicinales. Les Personnages doivent faire un Test de **Savoir** approprié pour déterminer ce qui doit être conservé sur le cadavre qui gît à leurs pieds. » — `ZI 46 l.62`

> « Ainsi, un Test de **Savoir (Bêtes ou Remèdes)** permet de reconnaître les parties prisées chez la plupart des créatures. Un Test de **Métier (Empoisonneur)** ou similaire peut être effectué s'il s'agit d'une espèce vénéneuse, venimeuse ou les deux ! **Savoir (Magie)** peut également être utilisé pour les créatures qui possèdent des propriétés « mystiques » susceptibles d'intéresser les sorciers. Si le Test est réussi, le Personnage aura une bonne idée des morceaux à conserver, qu'importe son DR. Pour chaque Degré d'échec, diminuez d'un cran la quantité exploitable qui peut être prélevée sur le paragraphe Quantité exploitable. Par exemple, si un groupe est perplexe quant aux organes prisés sur une bête Énorme et obtient -2 DR sur son Test de Savoir, il ne pourra collecter que 2 points d'Encombrement de parties du monstre. » — `ZI 46 l.64`

> « **Conservé** : la plupart des pièces peuvent être conservées avec un Test de **Survie en extérieur** et un accès au matériel approprié. Il faut par exemple disposer de sel, de grandes quantités de saumure ou d'alcool et d'un contenant de taille appropriée, d'un fumoir, etc. En cas d'échec au Test, la chair est contaminée et inutilisable. La conservation doit avoir lieu quand les parties sont encore fraîches. Les pièces conservées paraîtront encore « acceptables » pour un observateur inexpérimenté, mais elles deviennent « Faisandées » après 6 jours, « Pourries » après 9 jours et perdent toute leur valeur après 12 jours pour les acheteurs avisés. » — `ZI 46 l.129`

> « Il est bien plus difficile de conserver les organes réputés pour leur venin ou leur toxicité. Il faudra alors réussir un Test de **Survie en extérieur Complexe (-10)** ou un Test de **Métier (Empoisonneur)**. » — `ZI 46 l.131`

> « **Faisandé** : les pièces ont commencé à se décomposer, mais elles sont encore utilisables. Celles non conservées deviennent Faisandées en 2 jours. » — `ZI 46 l.133`

> « **Pourri** : les pièces sont rances et viciées. Seules les parties Exotiques et Uniques ont encore de la valeur lorsqu'elles sont pourries. Les parties non conservées deviennent Pourries en 5 jours. Après 7 jours, les parties Pourries n'ont plus aucune valeur et se transforment en un amas de viande impure et infestée de larves. » — `ZI 46 l.135`

> « **Remarque** : les sorciers peuvent utiliser le sort *Conservation* pour maintenir indéfiniment 1 à 2 points d'Encombrement de parties à l'État *Conservé*. Si un sorcier mal avisé tentait de préserver ainsi davantage de pièces, cela provoquerait des perturbations dans les Vents de Magie et la probable disparition des propriétés ésotériques qui font l'intérêt de ces produits pour la plupart des acheteurs. » — `ZI 46 l.142`

> « Il est bien entendu difficile de se procurer des parties de monstre Fraîches, mais il arrive parfois que ce soit exactement ce dont un acheteur a besoin et qu'aucune alternative ni aucun autre degré de conservation ne fasse l'affaire. Dans une telle situation, celui-ci financera généralement la traque de cet animal ou des composants en question. Les prix indiqués ici peuvent vous donner une idée des organes à cibler et de la somme qu'un commanditaire serait prêt à offrir à un groupe de Personnages déterminés à accomplir cette mission. Les sorciers peuvent disposer de contenants inhabituels capables de conserver des éléments selon leurs desiderata (*« Quand vous aurez tué le ver des marais, placez son foie dans cette boîte »*), mais d'autres acheteurs voudront accompagner les Personnages ou exigeront que la créature soit amenée vivante dans le lieu de leur choix. » — `ZI 46 l.158`

> « Il faut réussir un Test de **Ragot Facile (+40)** pour trouver un acheteur potentiel dans une cité, un Test de **Ragot Intermédiaire (+0)** pour en identifier un dans une ville et un Test de **Ragot Très Difficile (-30)** pour en dénicher un dans un village. Les acheteurs peuvent être des apothicaires, des alchimistes, des sorciers ou même des nantis désireux d'essayer des remèdes supposés ou des propriétés inhabituelles attribuées à certaines créatures. » — `ZI 46 l.160`

> « Sachez que si vous cherchez à vendre des pièces de monstres réputées pour être particulièrement toxiques, vos acheteurs seront certainement des individus sans scrupules, avec tout ce que cela implique. De tels clients pourraient être prêts à payer la somme requise sans poser de questions, mais un Test de **Ragot** échoué alors que les Personnages cherchent des acheteurs Criminels attirera l'attention des autorités locales. » — `ZI 46 l.162`

> « Selon les circonstances, la vente de parties de monstres peut être traitée comme une Activité. Il est également possible de créer un acheteur spécifique ou d'utiliser un PNJ approprié et de jouer la transaction avec toutes ses discussions, contrepropositions et négociations. » — `ZI 46 l.164`

Tables : coût de base `ZI 46 l.34-37`, dangerosité `ZI 46 l.45-48`, quantité `ZI 46 l.54-58`, créatures `ZI 46 l.66-120`, état `ZI 46 l.137-140`.

## Marché et armurerie d'Ulthuan (HEPG 09)

**Source :** HEPG 09 l.5-188

Un marché haut-elfe ne vend, hors consommables, que des objets au moins Solides et Raffinés (HEPG 09 l.5) :

> « Other than basic consumables, items purchased from Elven markets will always have at least one level each of the *Durable* and *Fine* Qualities. » — HEPG 09 l.5

Un objet de Disponibilité *Unique* ne se vend pas ; il se fabrique comme un objet Exotique (HEPG 09 l.17-21) :

> « When crafting an item of *Unique* Availability, count it as *Exotic* for the purpose of Difficulty. Raw materials are worth quarter of the item's value throughout Ulthuan, but much more expensive abroad (even securing materials such as ithilmar ore or nightlem wood outside Ulthuan might be regarded as a concern by the High Elves). » — HEPG 09 l.19

**Herbes au marché elfique** (HEPG 09 l.107-120) : Lotus noir 10 CO, Limitée ; Fleur de lune 7 CO, Exotique ; Tonique digestif 1/–, Commune ; Racine de terre 1 CO, Commune ; Faxtoryll 5/–, Limitée ; Potion de guérison 4/–, Commune ; Cataplasme de guérison 5/–, Commune ; Belladone 1 CO, Limitée ; Soude commune 4/–, Commune ; Potion de vitalité 6/–, Commune. Bonnet de fou, Délice de Ranald et Bave ne s'y trouvent pas (HEPG 09 l.105).

**Ithilmar** (HEPG 09 l.74-76) : prix de la pièce de plates × 128, Encombrement réduit de 2.

> « Whilst Ithilmar Armour is light, it is still bulky, and thus a piece of Ithilmar Plate incurs a minimum Enc of 1 when carried rather than worn. » — HEPG 09 l.74

**Armure draconique** (HEPG 09 l.78-89) : prix × 1024.

> « If Dragon Armour is worn on a Hit Location that is struck by an attack that would inflict an *Ablaze* Condition, the Condition is not inflicted. If a Character wearing a full suit of Dragon Armour encounters a circumstance that would see them suffer *Ablaze* Conditions regardless of Hit Locations, they are protected, but a Character wearing partial Dragon Armour would not be. » — HEPG 09 l.80

> « If the attack is noted as ignoring armour, it may not ignore Dragon Armour. » — HEPG 09 l.84

> « The Dragon Armour's AP is doubled against that attack. » — HEPG 09 l.85

**Bâton de nightelm** (HEPG 09 l.184) :

> « If the bearer of a staff is targeted with any spell from the Lores of Witchcraft, Daemonology, Necromancy, Dark Magic, or any Chaos Lore, the bearer counts as having the *Magic Resistance 3* Creature Trait. » — HEPG 09 l.184

**Extrait de racine-soleil** (HEPG 09 l.152) :

> « If a Character drinks, for the following week they benefit from a +20 bonus to any Tests to resist contracting a disease. » — HEPG 09 l.152

**Palliatif viridescent** (HEPG 09 l.154-160), douze heures pour un Elfe : ni Frénésie, ni Préjugé, ni Animosité, ni Haine ; Yenlui Équilibré ; relance des Tests de Calme ratés contre la Peur et la Terreur.

**Implémente :** [État calculé](../implemente.generated.md#4eequipementmarche-et-armurerie-d-ulthuan-hepg-09)

---

## Prothèses

**Source : LDB 73 l.4-29**

### Règle

#### Perdre un membre › Prothèses

| Prothèse | Prix | Enc | Disponibilité |
|---|---|---|---|
| Cache-œil | = | = | = |
| Crochet | = | = | = |
| Dents en bois | = | = | = |
| Fausse jambe | = | = | = |
| Faux pied | = | = | = |
| Merveille d'ingénierie | = | = | = |
| Nez doré | = | = | = |
| Œil de verre | = | = | = |

(LDB 73 l.9-15, LDB 73 l.23)

Portée, une prothèse a 0 d'Encombrement. (LDB 73 l.5)

- **Crochet** : 100 PX retirent 5 du malus aux Tests à deux mains, 400 PX l'effacent. Au combat, il compte comme une dague. (LDB 73 l.19)
- **Dents en bois** : plus aucun malus de dents perdues. (LDB 73 l.21)
- **Fausse jambe ou faux pied** : 1 de Mouvement retrouvé. 100 PX rendent le dernier point perdu, 200 PX rendent l'Esquive. (LDB 73 l.23)
- **Merveille d'ingénierie** : plus aucun effet d'une oreille, d'une main, d'un bras ou d'une jambe perdus. Une Blessure critique à cet endroit la met en panne, et la réparer coûte au moins 10 % de son prix. (LDB 73 l.25)
- **Nez doré** : plus de perte de Sociabilité pour le nez. (LDB 73 l.27)

### Preuves

> LDB 73 l.5 : « Que ce soit à cause d'une maladie, de la guerre ou de la malchance, il est assez
> courant dans l'Empire de perdre une partie de son corps. »

> LDB 73 l.5 : « Toutes les prothèses ont un Encombrement de 0 quand elles sont portées. »

### Table (LDB 73 l.7-18)

| Objet | Coût | Enc (non porté) | Disponibilité |
|---|---|---|---|
| Cache-œil | 6 sc | 0 | Commune |
| Crochet | 3/4 | 1 | Commune |
| Dents en bois | 10/– | 0 | Rare |
| Fausse jambe | 16/– | 2 | Limitée |
| Merveille d'ingénierie | 20 CO | 1 | Exotique |
| Nez doré | 18/– | 0 | Limitée |
| Œil de verre | 1 CO | 0 | Rare |

### Effets

#### Cache-œil (6 sc)
Souvent décoratif. Recouvre un globe oculaire meurtri. Pas d'effet mécanique propre.

#### Crochet (3/4, Commune)
Remplace une main manquante.

- Pénalité de base : **−20** à tous les Tests impliquant deux mains.
- Réduction de la pénalité : pour **100 PX** chaque tranche de 5 points soustraite.
  Pénalité entière supprimée pour **400 PX**.
- En combat : le Crochet est considéré comme une **Dague**.

#### Dents en bois (10/–, Rare)
Souvent magnifiquement sculptées. Ignorent **toutes les pénalités** dues à la perte de dents.

#### Fausse jambe (16/–, Limitée)

> LDB 73 l.23 : « une fausse jambe (ou juste un faux pied, pour la moitié du prix) vous permet
> d'ignorer 1 Point de Mouvement perdu par la perte de votre membre. »

- Faux pied uniquement : **moitié du prix** (8/–).
- Ignore **1 Point de Mouvement** perdu.
- Pour **100 PX** : récupère le dernier Point de Mouvement perdu (entraînement).
- Pour **200 PX** supplémentaires : réapprend **Esquive** (perdue avec la jambe).
- Condition : ne pas perdre la fausse jambe elle-même.

#### Merveille d'ingénierie (20 CO, Exotique)
Prothèse à vapeur commandée à une Guilde d'Ingénieurs.

- Ignore complètement la perte d'une oreille, d'une main, d'un bras ou d'une jambe
  (tant que la machinerie fonctionne).
- Si la Merveille subit une **Blessure Critique** : tombe en panne automatiquement.
  Réparation : **≥ 10 % du prix de base** (selon la Blessure).

#### Nez doré (18/–, Limitée)
Souvent en bois ou céramique (le terme « doré » est resté).

- Ignore la perte de **Sociabilité** due à l'absence de nez.

#### Œil de verre (1 CO, Rare)
Du bois au verre poli. Pas d'effet mécanique propre (cosmétique).

---

## Outils et nécessaires à effet mécanique

**Source : LDB 67 l.3-63**

### Règle

#### Outils › Au combat

**Un outil est une arme improvisée.** Lourd ou tranchant, comme un pied-de-biche ou une faucille, le MJ peut le compter comme une Arme simple. (LDB 67 l.5)

#### Outils › Ceux qui ont une règle

| Outil | Ce qu'il fait |
|---|---|
| Bésicles | +20 pour déchiffrer une écriture minuscule, ou pour chercher un petit détail comme une porte secrète |
| Menottes | Pour s'en libérer : 1 Blessure, et un Test de Force Très Difficile (−30) |
| Nécessaire antipoison | Test de Guérison réussi : tous les États Empoisonné partent. Il faut au moins 2 Rounds |
| Nécessaire de déguisement | Quatre déguisements, pour Divertissement (Interprétation) |
| Outils de crochetage | Sans eux, −10 pour crocheter |

(LDB 67 l.7-13, LDB 67 l.64-66, LDB 09 l.168)

### Preuves

> LDB 67 l.5 : « La majorité des outils sont considérés comme des armes Improvisées quand ils sont
> utilisés durant un combat. Cependant les MJ peuvent décider que des outils lourds ou tranchants
> (par exemple les pieds-de-biche et les faucilles) comptent comme des Armes de poing. »

Seuls les outils conférant un **bonus ou effet de règle** sont listés ici. Les listes de prix
complètes (aiguille, balai, binette…) relèvent du catalogue banal.

### Outils à effet

#### Bésicles (3 CO, Rare ; Enc 0)
> LDB 67 l.7 : « confèrent un bonus de +20 aux Tests de Lire/Écrire pour déchiffrer une écriture
> minuscule ou inintelligible. »

+20 aux Tests de **Perception** pour chercher des détails précis (porte/compartiment secret).

#### Menottes (18/–, Limitée ; Enc 0)
> LDB 67 l.11 : « les prisonniers qui essaient de se libérer de menottes subissent 1 Blessure et
> doivent réussir un Test de Force Très difficile (−30). »

#### Nécessaire antipoison (3 CO, Limitée ; Enc 0)
Contient : petit couteau + herbes + bocal de sangsue.

> LDB 67 l.13 : « Un Test de Guérison réussi avec un nécessaire antipoison retire tous les États
> *Empoisonné*. Le traitement prend au moins deux Rounds. »

Le Test se joue à la Difficulté du poison du patient (`LDB 16 l.70`), au dernier des deux Rounds, chacun d'une Action. Lectures maison révisables : raté, il se rejoue au Round suivant sans reprendre le traitement (`LDB 12 l.174`) ; une perte de Blessures du soigneur l'interrompt (`LDB 62 l.333`, `LDB 43 l.97`, `LDB 09 l.306`).

#### Nécessaire de déguisement (6/6, Limitée ; Enc 0)
Pas de bonus chiffré dans LDB 67 — l'usage relève de la Compétence **Tromperie** (LDB 09).
Inclus pour mémoire (référencé dans les Carrières).

#### Outils de crochetage (15/–, Limitée ; Enc 0)
Requis pour tenter **Crochetage de serrure** (LDB 09 — Dextérité). Sans eux : pénalité ou impossibilité selon le MJ.

#### Télescope (5 CO, Rare ; Enc 0)
Pas de bonus RAW chiffré dans LDB 67 — effet à discrétion du MJ (amélioration de Perception à distance).

### Principe général : Outils de profession

Les Outils de profession et les Ateliers (LDB 69) sont **requis** pour la plupart des Activités
professionnelles (Artisanat, Soins, Herboristerie, Alchimie…). L'absence d'outil approprié
entraîne une **impossibilité ou une pénalité de Test** fixée par le MJ.
Détail complet → [`activites.md`](activites.md) § Artisanat.

---

## Possessions diverses à effet

**Source : LDB 74 l.5-62 (début de section « Possessions Diverses »)**

### Règle

#### Outils › S'éclairer

| Lumière | Elle éclaire à |
|---|---|
| Bougie | 10 mètres |
| Lanterne | 20 mètres |
| Lampe tempête | 20 mètres, ou 30 si tu la diriges |

(LDB 74 l.43, LDB 74 l.56-58)

- **L'huile** dure 4 heures, ou 8 avec une petite flamme de bougie. (LDB 74 l.52)
- **La lampe tempête** résiste au vent. Tu peux la diriger ou la cacher d'un coup. (LDB 74 l.56)
- **La lampe Davrich** brille plus fort quand il y a du grisou. Il explose après 1d10 Rounds. (LDB 74 l.54)

#### Outils › Camper et grimper

- **Sac de couchage** : +20 aux Tests de Résistance contre le froid quand tu te reposes. (LDB 74 l.60)
- **Tente** : 4 personnes. Une petite en abrite 2, pour la moitié du prix et 1 Enc. Une grande en abrite 8, pour le double et 4 Enc. (LDB 74 l.62)
- **Grappin** : avec une corde, il permet de grimper là où on ne peut pas. (LDB 74 l.45)
- **Bandages** : un Test de Guérison ou de Dextérité réussi enlève 1 État Hémorragique de plus. (LDB 74 l.41)

### Preuves

Les objets divers sans effet mécanique (affiche, allumette, assiette…) relèvent du catalogue banal.
Seuls les effets chiffrés sont transcrits ici.

#### Bandages (4 sc, Commune ; Enc 0)
> LDB 74 l.41 : « un Test de Guérison ou de Dextérité réussi retire +1 État *Hémorragique*
> supplémentaire. »

*Note* : l'effet « Objet porté lors d'un soin : pas d'Infection » relève du Cataplasme de guérison
(LDB 72), pas des Bandages seuls.

#### Bougie / douzaine (1/–, Commune ; Enc 0)
> LDB 74 l.43 : « fournit un éclairage sur **10 mètres** lorsqu'elle est allumée. »

#### Lanterne (2/–, Commune ; Enc 1)
> LDB 74 l.58 : « fournit un éclairage sur **20 mètres**. »

#### Lampe tempête (5/–, Peu commune ; Enc 1)
> LDB 74 l.56 : « des obturateurs protègent la flamme du vent, et permet également de diriger la lumière dans un arc de 90° ou de l'obscurcir complètement. Fournit un éclairage sur 20 mètres, ou 30 quand il est ciblé. »

---

### Éclairage — récapitulatif mécanique

| Source | Rayon standard | Rayon ciblé | Ref |
|---|---|---|---|
| Bougie (ou équivalent) | 10 m | — | `LDB 74 l.43` |
| Lanterne | 20 m | — | `LDB 74 l.58` |
| Lampe tempête | 20 m | 30 m (arc 90°) | `LDB 74 l.56` |

Échelle moteur : 1 case = 2 m → Bougie = 5 cases, Lanterne = 10 cases, Lampe tempête 10/15 cases.

Le Talent **Vision nocturne** étend le rayon effectif de toute source de lumière de **+20 m / niveau** (`LDB 11 l.176`).

**Sources RAW :** `LDB 74 l.43` (Bougie), `LDB 74 l.56-58` (Lampe tempête, Lanterne)

**Voir aussi :** `talents.md` § Vision nocturne — extension de portée d'éclairage.

**Implémente :** [État calculé](../implemente.generated.md#4eequipementeclairage-recapitulatif-mecanique)

#### Grappin (1 CO, Limitée ; Enc 1)
> LDB 74 l.45 : « couplé à une corde, il permet de gravir des surfaces inaccessibles. »

Porté avec une Corde (Enc 1, 8/4), il ouvre une paroi que seul le Talent Grimpeur gravit ; le Test d'Escalade reste dû (LDB 15 l.57).

---

## Armes magiques nommées

### Règle

#### Les objets célèbres › Les armes de l'Empire

- **Hache-marteau de Skoll**, à deux mains : +BF+6 de Dégâts. Un disciple d'Ulric qui a le Talent *Béni* et la lève exprès fait un Test de Prière Intermédiaire (+0). Pour chaque DR, un Atout au choix : *Dévastatrice*, *Empaleuse*, *Percutante* ou *Perforante*. (EER 010 l.645, EER 010 l.651)
- **Croc d'Horros**, épée : +BF+6 de Dégâts, Atouts *Raffiné*, *Incassable* et *Dévastatrice*. (EER 010 l.699, EER 010 l.705)
- **Plateloup**, armure de plates : 4 PA partout, et les Traits *Immunité (Feu)*, *Résistance à la Magie (2)* et *Protection 9+*. (EER 010 l.653)
- **Dague d'Emmanuelle** : +BF+2 de Dégâts, et 1 État *Hémorragique* à chaque coup qui blesse. (EER 010 l.483, EER 010 l.487)

#### Les objets célèbres › Ghal-Maraz

- **À qui a le Trait *Instable*** et se bat au contact du porteur : 3 Blessures perdues à la fin de chaque Round. (EER 084 l.448)
- **Coup Critique à la tête** : ajoute 40 au lancer. (EER 084 l.449)
- **Contre orcs, gobelins, snotlings et hobgobelins** : Atout *Percutante*. Pour les gobelins, le porteur a le Trait *Peur (1)*. (EER 084 l.450)

**Baigné dans la Flamme éternelle, il retrouve trois runes :** (EER 084 l.445, EER 093 l.131)

- **Feu** : 1 État *En flammes* à toute cible touchée. (EER 084 l.451)
- **Courage** : +2 DR aux Tests de Calme contre la *Peur* et la *Terreur*. (EER 084 l.452)
- **Brise-sort** : −2 DR à l'incantation de tout sort nuisible qui touche le porteur. (EER 084 l.453)

### Preuves

Règle-cadre des armes magiques et Atouts tirés au d100 → [`combat.md`](combat.md#atouts-darme-magiques-ade-ii-21).

| Arme | Porteur imprimé | Trait Arme | Règle propre |
|---|---|---|---|
| **Dague d'Emmanuelle** | Emmanuelle von Liebwitz | +5 (`EER 010 l.483`) | Chaque coup qui blesse inflige 1 État *Hémorragique* (`EER 010 l.487`) |
| **Hache-marteau de Skoll** | Emil Valgeir, Ar-Ulric | +12 (`EER 010 l.645`) | Deux mains, magique. Levée volontairement par un disciple d'Ulric Béni : Test de **Prière Intermédiaire (+0)**, et par DR un Atout au choix parmi Dévastatrice, Empaleuse, Percutante, Perforante (`EER 010 l.651`) |
| **Croc d'Horros** | Vieran Thugenheim | +12 (`EER 010 l.699`) | Magique, Raffiné, Incassable, Dévastatrice (`EER 010 l.705`) |

**Dégâts au catalogue** : le Trait Arme imprimé moins le Bonus de Force du porteur, et moins 1 pour le Talent Coup puissant de Valgeir et de Thugenheim : +BF+2 pour la dague, +BF+6 pour les deux autres.

**Ghal-Maraz, régénération** (`EER 093 l.129-137`) : placé dans le feu du temple, le marteau perd sa couche ternie, ses runes s'illuminent, et « le pouvoir de l'arme a été régénéré » (`EER 093 l.137`). Trois runes ne fonctionnent qu'ensuite (`EER 084 l.445`) :
- **Rune de Feu** : toute cible touchée reçoit un État *En flammes* (`EER 084 l.451`).
- **Rune de Courage** : +2 DR aux Tests de Calme pour résister à *Peur* et à *Terreur* (`EER 084 l.452`).
- **Rune de Brise-Sort** : –2 DR au Test d'Incantation de tout sort nuisible qui vise le porteur ou l'inclut dans sa Zone d'Effet (`EER 084 l.453`).

**État du code** : `dague-d-emmanuelle`, `hache-marteau-de-skoll`, `croc-d-horros`, `ghal-maraz` et `ghal-maraz-regenere` (`src/data/trappings.json`) ; le marteau régénéré est un objet distinct, qui porte les trois runes. Dettes ouvertes, #7422 : le choix d'Atouts de la Hache-marteau de Skoll et la Rune de Brise-Sort.

**Sources RAW :** `EER 010 l.483-487`, `EER 010 l.645-651`, `EER 010 l.699-705`, `EER 084 l.445-453`, `EER 093 l.129-137`

**Implémente :** [État calculé](../implemente.generated.md#4eequipementarmes-magiques-nommees)

---

## Nourriture, boisson et hébergement

**Source : LDB 66 l.5-28** — prix listés au catalogue (`trappings.json`, LDB 66 l.7-20).

### Règle

#### La route › Manger et dormir à l'auberge

| À payer | Prix |
|---|---|
| Repas d'auberge | 1 pistole |
| Lit en chambre commune, la nuit ; gare aux voleurs | 10 sous |
| Chambre privée pour 2, la nuit | 10 pistoles |
| Chambre privée pour 4, la nuit | 20 pistoles |
| Écurie, la nuit | 10 sous |
| Courses pour une journée, 1 Enc | 10 sous |
| Vivres pour 1 jour, 0 Enc | 2 pistoles |

(LDB 66 l.7-20, LDB 66 l.26, LDB 66 l.28)

- **De piètre qualité** : moitié prix, et 10 % de risque d'attraper la Courante galopante avec un repas ou une boisson. (LDB 66 l.5)
- **De grande qualité** : le double. (LDB 66 l.5)

### Preuves

### Qualité des chambres et des repas

> LDB 66 l.5 : « Les chambres et les repas de piètre qualité coûtent la moitié des prix listés, et ceux de grande qualité coûtent le double des prix listés. Consommer des aliments et des boissons de piètre qualité comporte un risque de 10 % d'exposition à la *Courante galopante* (voir page 186). »

| Qualité | Prix | Courante galopante |
|---|---|---|
| Piètre | ½ des prix listés | 10 % |
| Normale | prix listés | — |
| Grande | double des prix listés | — |

**Taille de la chambre**, distincte de la qualité :

> LDB 66 l.28 : « **Chambre d'auberge :** convient à 2 invités. Les grandes chambres coûtent le double du prix et conviennent à 4 invités. »

**Voir aussi :** [`maladies.md`](maladies.md) — maladies et contraction.

**Implémente :** [État calculé](../implemente.generated.md#4eequipementqualite-des-chambres-et-des-repas)

### Chambre commune — voleurs

> LDB 66 l.26 : « **Chambre, commune :** les invités qui dorment dans des chambres communes doivent se méfier des voleurs. »

**Jouée par une valeur maison** (arbitrage du 2026-12-25, #7698) : le livre ne chiffre ni la chance, ni le Test, ni la perte. Chaque nuit réglée où un héros dort en chambre commune tire la table `voleurs-de-la-chambre-commune` (`src/data/tables.json`) sur un dormeur, désigné au dé s'ils sont plusieurs. La règle optionnelle du même nom, active par défaut, la coupe.

- Chance : 10 % par nuit, de deux groupes de clients, chacun criminel une fois sur dix (`TAV 21 l.9-20`), coupe-bourse une fois sur deux (`TAV 22 l.15`).
- Test : la Perception Intermédiaire (+0) du dormeur opposée à l'Escamotage du voleur (`DSLF 027 l.19`), à +20 parce qu'« il est généralement plus facile de passer inaperçu la nuit » (`LRCC 74 l.55`).
- Perte : des pièces à hauteur du Statut (`DSLF 027 l.31`), au plus la bourse.

**Implémente :** [État calculé](../implemente.generated.md#4eequipementchambre-commune-voleurs)

### Offre d'un établissement — asile de nuit (ACE)

Prix absolus et risque de maladie propres à un établissement, distincts des prix listés.

> ACE 23 l.56 : « **Prix :** chambre, commune 5 sc par nuit(5 % de risque d'exposition à la vérole urticante) ; repas, auberge 3 sc (5 % de risque d'exposition à la courante galopante). »

**Implémente :** [État calculé](../implemente.generated.md#4eequipementoffre-d-un-etablissement-asile-de-nuit-ace)

---

## Catalogue banal — à transcrire séparément

Les chapitres suivants contiennent essentiellement des **listes de prix** sans règle propre :

| Chapitre LDB | Contenu | Traitement |
|---|---|---|
| **64** — Sacs et contenants | Besaces, sacs à dos, coffres… + capacité (Contenu en Enc) | Catalogue — Disponibilité et Contenu utiles pour l'éditeur |
| **65** — Vêtements et accessoires | Chemises, manteaux, bottes, bijoux… | Catalogue banal |
| **66** — Nourriture, boisson et hébergement | Rations, bière, auberge/pension… | Catalogue + qualité → [§ ci-dessus](#nourriture-boisson-et-hébergement) ; règles Faim → [`activites.md`](activites.md) |
| **68** — Livres et documents | Cartes, parchemins, journaux intimes… | Catalogue banal |
| **69** — Outils professionnels et Ateliers | Kits par métier (Forgeron, Herboriste…) | Catalogue — requis pour les Activités (voir `activites.md`) |
| **74** — Possessions diverses | Objet courant (corde, tente, sac de couchage…) | Catalogue — exceptions à effet listées ci-dessus |
| **70** — Animaux et véhicules | Montures, véhicules, animaux de trait + Contenu | Catalogue + règles montures → [`deplacement.md`](deplacement.md) |

---

## Voir aussi

- **Combat** [`combat.md`](combat.md) — armes, armures, dégâts d'arme, dégâts d'armure
- **Déplacement** [`deplacement.md`](deplacement.md) — Mouvement, Encombrement et fatigue voyage,
  montures, véhicules
- **Économie** [`economie.md`](economie.md) — prix, Disponibilité, Marchandage, Fabrication (Atouts/Défauts)
- **États** [`etats.md`](etats.md) — Empoisonné, Hémorragique, Exténué, Sonné (mécaniques complètes)
- **Maladies** [`maladies.md`](maladies.md) — Infection mineure, Peste noire, Courante galopante…
- **Activités** [`activites.md`](activites.md) — Soins, Artisanat, Trouver de la nourriture et herbes

---

## Implémente (refs code)

| Ref source | Fichier | Mécanique |
|---|---|---|
| `LDB 61 l.5` | `src/engine/items/charge.ts` : `maxEncumbrance` | Capacité = BF + BE + bonus talent Robuste |
| `LDB 61 l.21` | `src/engine/items/charge.ts` : `totalEncumbrance` | Objet porté : Enc −1 (armure/vêtement) |
| `LDB 60 l.18/62` | `src/engine/items/charge.ts` : `itemsEncumbrance` | Léger −1 / Volumineux +1 via `craftEncDelta` ; Volumineux porté = Enc 1 (capacité `encPorteeUn`) |
| `LDB 60 l.62` | `src/engine/travel.ts` : `applyTravelFatigue` | Volumineux porté : *Exténué* de voyage doublé (capacité `fatigueDuVoyageDoublee`) |
| `LDB 63 l.12`, `l.90` | `src/engine/wearPenalty.ts` : `penalitesEnVigueur` | Pénalité de port de chaque pièce (`penalitesDePort`) et de son type d'armure (`weaponGroups`, mailles et plate, une fois par type porté), modulée par Pratique puis Peu fiable (`LDB 60 l.22`, `l.58`) |
| `LDB 61 l.33-43` | `src/engine/encumbrance.ts` : `encumbrancePenalties` | Table seuils 0/1/2/3× → paliers Mouvement/Agilité/Fatigue |
| `LDB 61 l.44` | `src/engine/encumbrance.ts` : commentaires | Mouvement immédiat ; Fatigue = échelle voyage (fin de journée) |
| `LDB 62 l.28` | `src/engine/items/mainsNues.ts` : `unarmedWeapon` | Mains nues : +BF+0, Personnelle, Inoffensive |
| `LDB 63 l.18-21` | `src/engine/items/usure.ts` : `damageArmour` | PA nette = PA − dégâts pris ; endommagement armure |
| `LDB 72 l.20` | `src/engine/ops/sansObjet.ts` : `opSansObjet` (`preventInfection`) | Cataplasme de guérison : ne panse qu'une Blessure Critique de la rencontre |
| `LDB 72 l.22` | `src/data/trappings.json` (`faxtoryll`, `dose`) ; `src/engine/consumables.ts` : `doseDejaPrise` | Faxtoryll : une dose par Blessure Critique subie |
| `LDB 72 l.24` | `src/data/trappings.json` (`potion-de-guerison`) ; `src/noyau/consumableFlow.ts` : `refusDeConsommer` | Potion de guérison : Bonus d'Endurance de Blessures au-delà de 0 Blessure, refusée sans effet, une dose par rencontre |
| `LDB 72 l.26` | `src/data/trappings.json` (`potion-de-vitalite`) | Potion de vitalité : retire tout *Exténué* |
| `LDB 72 l.28` | `src/data/trappings.json` (`racine-de-terre`, `dose`) ; `src/engine/consumables.ts` : `doseDejaPrise` | Racine de terre : une dose par jour de jeu |
| `LDB 72 l.30` | `src/data/trappings.json` (`soude-commune`, `dose`) ; `src/engine/persistence.ts` : `REPORT_DE_COMBATTANT` (`dosesDeRencontre`) | Soude commune : une dose par rencontre |
| `LDB 74 l.41` | `src/engine/healing.ts` : `pionsRetiresParSoins` (`etats.json` › `hemorragique.retireParSoins.bandage`) | Bandages : +1 pion *Hémorragique* retiré (pas « tout ») |
| `LDB 18 l.261` | `src/engine/items/armesDuPorteur.ts` : `armesDuSet` | Amputation → pas d'arme à 2 mains |

**Fichiers engine** : `src/engine/encumbrance.ts`, `src/engine/items/`, `src/engine/consumables.ts`

**Noyau** : `src/noyau/verdictDeConsommation.ts` (`refusDeConsommer`), `src/noyau/consumableFlow.ts` (`runConsumable`), `src/noyau/combat/gestes/equipement.ts` (`utiliserLObjet`), `src/noyau/remede.ts` (`remedeDe`, `traitementDuSoin`)

**Données** : `src/data/trappings.json` (catalogue avec `enc`, `kind`, `desc`)

**Écarts code ↔ RAW** :
- **Prothèses** : Crochet (réduction pénalité par PX) et Fausse jambe (récupération Mouvement + Esquive)
  non suivis dans `src/engine/`. Le `Combatant` n'a pas de champ `prosthetics` — à implémenter si les
  Blessures Critiques permanentes sont jouées (LDB 18).

---

<!-- MDG-INTEGRATION -->

## Embarcations de l'Empire (MSRC)

### Règle

#### Le bateau › Quelques bateaux

| Bateau | Prix | Enc | Porte | Mouv. | Long. | Avance à | E | B | Dispo. |
|---|---|---|---|---|---|---|---|---|---|
| Barque | 6 CO | 25 | 60 | 4 | 5 m | rames | 35 | 10 | Limitée |
| Esquif de pêche | 45 CO | 35 | 120 | 6 | 10 m | rames, voile | 40 | 20 | Limitée |
| Barge moyenne | 225 CO | 100 | 300 | 8 | 15 m | rames, voile | 45 | 60 | Rare |
| Grande barge | 445 CO | 180 | 500 | 6 | 25 m | rames, voile | 45 | 90 | Rare |
| Bateau de patrouille | 655 CO | 420 | 80 | 9 | 20 m | rames, voile | 60 | 120 | Exotique |

(MSRC 32 l.21-27, MSRC 32 l.31)

**Trop chargé** : −1 DR aux Tests de Navigation par tranche de 10 % au-dessus de ce que le bateau porte. (MSRC 32 l.31)

**Le bateau de patrouille** a 1 PA et un bélier, déjà comptés. (MSRC 32 l.29)

### Preuves

> « \*Les bateaux de patrouille sont renforcés par un placage en bronze qui leur offre 1 Point d'Armure. Ils sont également équipés d'un bélier. Les malus à la vitesse de mouvement et au Chargement sont déjà calculés dans le profil. » — `MSRC 32 l.29`

> « \*\*Ici, Encombrement veut dire le poids et le volume du bateau. Le Chargement est le nombre de Points d'Encombrement que le bateau peut accueillir sans difficulté. Tous les Tests de Navigation subissent un malus de –1 au DR par tranche de 10 % au-delà de cette capacité. » — `MSRC 32 l.31`

Table des embarcations : `MSRC 32 l.21-27`.

---

## Améliorer un bateau fluvial (MSRC)

### Règle

#### Améliorer › Coque

**Le poids compte.** Chaque point d'Encombrement ajouté en retire un à ce que porte le bateau. (MSRC 39 l.5)

| Pour 10 m de long | Prix | Enc |
|---|---|---|
| Blindage de bronze | 150 CO | +115 |
| Blindage de fer | 200 CO | +100 |
| Coque de course | 220 CO | −50 |
| Lissage | 40 CO | 0 |

(MSRC 39 l.11, MSRC 39 l.13, MSRC 39 l.23, MSRC 39 l.25, MSRC 39 l.41, MSRC 39 l.43)

- **Blindage de bronze** : 1 PA. À gratter tous les trois mois, sinon −1 de Mouvement et −10 aux Tests de Navigation. (MSRC 39 l.17)
- **Blindage de fer** : 2 PA. À gratter tous les mois, sinon le même malus, et il ne protège plus. (MSRC 39 l.19)
- **Lissage** : +1 de Mouvement. Une semaine de chantier au moins. Réparer coûte moitié plus cher, sinon l'effet se perd. (MSRC 39 l.45, MSRC 39 l.47)
- **Coque de course** : deux fois plus vite. Réparer coûte le double, et tout Test de réparation monte d'un cran. (MSRC 39 l.27, MSRC 39 l.37)

**Avec une coque de course, Test de Navigation (−10) toutes les heures.** (MSRC 39 l.35)

| Raté, à | Vitesse |
|---|---|
| 0 à −3 DR | normale |
| −4 ou −5 DR | la moitié |
| −6 DR ou moins | la moitié, jusqu'à une réparation à la moitié du prix de la coque |

(MSRC 39 l.35)

#### Améliorer › Direction, cabine et voiles

| Amélioration | Barque | Esquif | Barge moy. | Gr. barge |
|---|---|---|---|---|
| Allégement | 20 CO, −10 Enc | 50 CO, −15 Enc | 150 CO, −45 Enc | 250 CO, −80 Enc |
| Bélier | – | 15 CO, 30 Enc | 30 CO, 60 Enc | 60 CO, 120 Enc |
| Bouteur | 8 CO, 5 Enc | 30 CO, 35 Enc | 60 CO, 55 Enc | 120 CO, 95 Enc |
| Clinfoc | 5 CO, 5 Enc | 20 CO, 25 Enc | 40 CO, 45 Enc | 80 CO, 70 Enc |
| Gréement de course | 8 CO, 5 Enc | 30 CO, 15 Enc | 60 CO, 25 Enc | 120 CO, 50 Enc |
| Murs blindés | 15 CO, 15 Enc | 60 CO, 40 Enc | 120 CO, 80 Enc | 300 CO, 160 Enc |
| Plat-bord | 5 CO, 5 Enc | 15 CO, 20 Enc | 30 CO, 35 Enc | 45 CO, 60 Enc |
| Ralentisseurs | 10 CO, 15 Enc | 45 CO, 40 Enc | 75 CO, 50 Enc | 140 CO, 110 Enc |
| Safran | 5 CO, 5 Enc | 25 CO, 20 Enc | 50 CO, 40 Enc | 120 CO, 80 Enc |

(MSRC 39 l.53, MSRC 39 l.61, MSRC 39 l.69, MSRC 39 l.79, MSRC 39 l.103, MSRC 39 l.111, MSRC 39 l.121, MSRC 39 l.129, MSRC 39 l.201, MSRC 39 l.55, MSRC 39 l.63, MSRC 39 l.71, MSRC 39 l.81, MSRC 39 l.105, MSRC 39 l.113, MSRC 39 l.123, MSRC 39 l.131, MSRC 39 l.203)

**Un bateau de patrouille** compte comme une barge moyenne, sauf pour le bélier : il l'a déjà. (MSRC 39 l.53, MSRC 32 l.29)

- **Allégement** : plus de cabine, et 75 % de cargaison en plus. Un bateau construit ainsi coûte 75 % du prix. (MSRC 39 l.115)
- **Bélier** : 5 PA à la proue. Quand tu percutes, l'autre bateau prend tous les Dégâts. (MSRC 39 l.205)
- **Bouteur** : +20 aux Tests de Navigation avec une personne à chaque gouvernail, −1 de Mouvement. (MSRC 39 l.65)
- **Cabine de luxe**, 155 CO et 40 Enc : +10 aux Tests de Sociabilité à l'intérieur, si le MJ l'accepte. (MSRC 39 l.95, MSRC 39 l.97, MSRC 39 l.99)
- **Clinfoc** : 5 % de mieux vent arrière, rien de côté, malus doublé par vent contraire. Il allonge le bateau de 10 %. (MSRC 39 l.125)
- **Gréement de course**, clinfoc compris : 10 % de mieux vent arrière ou de côté, 5 % de moins de malus par vent contraire. −10 aux Tests de Navigation, et Dégâts doublés au gréement. (MSRC 39 l.133, MSRC 39 l.135)
- **Murs blindés** : un abri complet, tir à (−30) contre qui est derrière. (MSRC 39 l.83)
- **Plat-bord** : un abri moyen à qui s'accroupit, tir à (−20). (MSRC 39 l.107)
- **Ralentisseurs** : 1 ou 2 de Mouvement en moins contre le courant, en plus dans son sens. (MSRC 39 l.73)
- **Safran** : ajoute à chaque Test de Navigation un Test de Force. Réussi, ses DR s'additionnent. À −6 DR ou sur une Maladresse, tu passes par-dessus bord. (MSRC 39 l.57)
- **Sabord**, 15 CO le petit, 85 CO le grand : tu tires à l'abri. L'ouvrir ou le fermer prend une Action. (MSRC 39 l.87, MSRC 39 l.91)

#### Améliorer › Rames

- **Dame de nage fermée**, 5 CO et 5 Enc pièce : la rame ne sort plus de son crochet. Sans elle, un Test de Ramer raté coûte une Action pour la remettre. (MSRC 39 l.141, MSRC 39 l.143, MSRC 39 l.145)
- **Cuillère**, 5 CO pièce : pour aller plus vite, Test de Force. Réussi, le bateau gagne ton Bonus de Force en mètres ce Round. (MSRC 39 l.149, MSRC 39 l.153)

#### Améliorer › Armes montées

**Chaque arme, son prix et qui peut la servir** : *Les armes de siège*. (AA 78 l.7-59) <!-- remplace: riviere-armes riviere-competence riviere-fusil --> <!-- avec: MSRC -->

| Arme | Prix | Enc | Portée | Dégâts | Rech. | Atouts et Défauts |
|---|---|---|---|---|---|---|
| Baliste | 30 CO | 20 | 100 m | +12 | 3 | Pointue, Empaleuse, Perforante |
| Petit canon | 40 CO | 30 | 50 m | +10 | 4 | Explosion 2, Dévastatrice, Dangereuse |
| Canon moyen | 100 CO | 50 | 75 m | +14 | 6 | Explosion 3, Dévastatrice, Dangereuse |
| Petite catapulte | 20 CO | 25 | 50 m | +10 | 3 | Dévastatrice, Percutante, Imprécise |
| Catapulte moyenne | 40 CO | 40 | 75 m | +15 | 3 | Dévastatrice, Percutante, Imprécise |
| Fusil à salve | 10 CO | 5 | 50 m | +9 | 7 | Explosion 2, Dangereuse |
| Mortier | 50 CO | 50 | 30 m | +20 | 4 | Explosion 5, Dévastatrice, Percutante, Dangereuse |
| Pierrier | 20 CO | 5 | 30 m | +15 | 4 | Explosion 2, Dangereuse |

(MSRC 39 l.217-226) <!-- id: riviere-armes -->

**La Compétence.** Projectiles (Ingénierie). Balistes et catapultes n'ont pas l'Atout À Poudre noire. (MSRC 39 l.228) <!-- id: riviere-competence -->

- **Canon** : il ne pivote pas, il tire droit devant lui. (MSRC 39 l.179)
- **Catapulte et mortier** : deux ou trois Actions pour les tourner, trois pour un mortier ou une catapulte moyenne. (MSRC 39 l.183, MSRC 39 l.189)
- **Fusil à salve** : à chaque tir, Test de Résistance (+20), ou 1 Blessure par DR négatif. À −6 DR ou moins, une Blessure Critique au bras. (MSRC 39 l.213) <!-- id: riviere-fusil -->
- **Fourquine**, 1 CO : +10 au tir pour un fusil long. Une Action pour le reposer dessus après la recharge. (MSRC 39 l.193, MSRC 39 l.197)
- **Arme cachée** : 10 % de plus en prix et en poids. (MSRC 39 l.159)

#### Améliorer › Munitions de canon

- **Boulet et mitraille** : *Munitions de siège*. (AA 78 l.65-90) <!-- remplace: riviere-boulet riviere-mitraille --> <!-- avec: MSRC -->
- **Boulet** : Percutante. (MSRC 39 l.173) <!-- id: riviere-boulet -->
- **Mitraille** : Explosion 5. (MSRC 39 l.175) <!-- id: riviere-mitraille -->
- **Boulet chaîné** : aucun Atout, mais une Blessure Critique au gréement si tu réussis avec 4 DR ou plus. (MSRC 39 l.177) Le livre ne dit ni son prix ni son poids : le jeu compte deux boulets, 16/– et 2 Enc (valeur maison).

#### Améliorer › Vapeur et magie

**Un moteur à vapeur**, 500 CO et 200 Enc : le Mouvement normal du bateau, quel que soit le vent. Test de Métier (Ingénieur) à la place de Navigation. Il prend la moitié de la place, avec une semaine de charbon ou deux jours de bois. (MSRC 39 l.242, MSRC 39 l.244, MSRC 39 l.246, MSRC 39 l.248)

**Une panne** : sur un double ou à −6 DR quand le Test est raté, ou sur une Blessure Critique à la coque. (MSRC 39 l.248)

Table : MSRC 39 l.253-258

**Un enchantement**, rare, cher et passager : +3 de Mouvement, ou plus rien qui ralentisse le bateau, ou les deux. (MSRC 39 l.234)

### Preuves

> « Les bateaux standard qui figurent p. 32-33 représentent les embarcations types que vous pouvez rencontrer sur les voies fluviales de l'Empire. Cependant, toutes sortes de modifications peuvent être apportées à un bateau, si on en a les moyens. Ces modifications peuvent ajouter à l'Encombrement du véhicule : pour chaque Point d'Encombrement ajouté, le véhicule perd un point de Chargement. » — `MSRC 39 l.5`

> « Une fine couche de bronze ou de fer ajoute respectivement 1 ou 2 Points d'Armure à la coque d'un bateau, mais augmente son poids et nécessite un entretien régulier, qui consiste à sortir complètement le bateau de l'eau pour gratter la coque. » — `MSRC 39 l.15`

> « **Bronze :** 1 PA ; doit être gratté au moins une fois tous les trois mois pour éviter que l'oxydation ne fasse apparaître des irrégularités à la surface de la coque et qu'elle ne se recouvre d'algues, ce qui augmenterait la traînée et réduirait la maniabilité du bateau (-1 M, -10 aux Tests de **Navigation**). La valeur d'armure du blindage ne serait cependant pas affectée. » — `MSRC 39 l.17`

> « **Fer :** 2 PA ; doit être gratté au moins une fois par mois pour éviter l'apparition de taches de rouille, ce qui augmenterait la traînée et réduirait la maniabilité du bateau (-1 M, -10 aux Tests de **Navigation**). Si ce processus d'entretien n'est pas respecté, alors le blindage rouille et perd toute sa valeur d'armure. » — `MSRC 39 l.19`

> « Comme tout le monde le sait, les nobles les plus riches sont de fervents passionnés de concours et de paris. Dans le but de surpasser leurs pairs, certains propriétaires de bateaux nantis ont dépensé sans compter dans la recherche et l'artisanat afin de concevoir une coque de bateau parfaitement taillée pour la vitesse. Une coque de course est lisse comme le verre et possède une forme ingénieusement pensée pour réduire la traînée au strict minimum, ce qui permet au bateau de se déplacer avec une rapidité équivalente à deux fois sa vitesse de Mouvement normale. » — `MSRC 39 l.27`

> « Cependant, un bateau doté d'une coque de course est difficile à manier, et nécessite de faire un Test de **Navigation Complexe (–10)** toutes les heures. Si le résultat est un Échec Minime (0 ou -1 DR) ou Normal (-2 ou -3 DR), la vitesse de Mouvement n'excède pas la vitesse normale du bateau ; si c'est un Échec Impressionnant (–4 ou -5 DR), la vitesse de Mouvement normale est réduite de moitié ; si c'est un Échec Stupéfiant (–6 DR), la coque est endommagée et le bateau ne peut plus aller plus vite que la moitié de sa vitesse de Mouvement normale jusqu'à ce qu'il soit réparé pour un prix égal à la moitié du coût de la coque (mentionné précédemment). » — `MSRC 39 l.35`

> « Les réparations ordinaires effectuées sur une coque de course coûtent le double du prix mentionné p. 30, et nécessitent un savoir-faire avancé : tous les Tests nécessaires pour réparer le bateau sont un degré de difficulté au-dessus de la normale. » — `MSRC 39 l.37`

> « Moins radical qu'une coque de course, ce procédé consiste à lisser la coque d'un bateau à l'aide de sable et de pierres abrasives, afin d'éliminer les irrégularités qui risqueraient d'augmenter la traînée. Un premier lissage nécessite au moins une semaine de travail dans un chantier naval et ajoute au bateau +1 M. » — `MSRC 39 l.45`

> « Toute réparation effectuée sur une coque lissée coûte 50 % plus cher que pour une coque normale (voir p. 30) ; opter pour des réparations moins coûteuses, c'est perdre les avantages conférés par le lissage. » — `MSRC 39 l.47`

> « Un safran permet de mieux diriger un bateau, mais nécessite la présence d'un barreur athlétique pour le manier en raison de la résistance accrue de l'eau. Tous les Tests de **Navigation** réalisés pour diriger le bateau doivent s'accompagner d'un Test de **Force** ; si le Personnage réussit le Test de **Force**, les DR de celui-ci peuvent être additionnés à ceux du Test de **Navigation**. Il n'y a pas de pénalité si le résultat de ce Test de **Force** supplémentaire est un Échec normal. Cependant, un Échec Stupéfiant ou une Maladresse résultera en un violent mouvement du gouvernail qui enverra le malheureux barreur par-dessus bord ! » — `MSRC 39 l.57`

> « Pour une maniabilité maximale, un gouvernail auxiliaire appelé bouteur peut être ajouté à la proue du bateau. Cet ajout réduit la vitesse de Mouvement du bateau de –1, mais avec deux barreurs bien entraînés assignés à chaque gouvernail, tous les Tests de **Navigation** réalisés pour diriger le bateau reçoivent un bonus de +20. » — `MSRC 39 l.65`

> « Cet appareil consiste en deux larges volets de bois qui peuvent être dépliés de chaque côté du bateau. Lorsque le bateau remonte une rivière, le déploiement des ralentisseurs augmente la traînée et réduit la vitesse de Mouvement de 1–2 points, selon qu'ils ont été partiellement ou complètement déployés. Lorsque le bateau navigue dans le sens du courant, ils permettent d'augmenter sa vitesse de Mouvement d'un nombre de points identiques. » — `MSRC 39 l.73`

> « Les murs d'une cabine ou de toute autre superstructure sont blindés à l'aide de plaques de fer. Tout Personnage ou PNJ situé derrière un mur blindé bénéficie d'une couverture totale (**WFJDR**, p. 161) rendant les tirs de projectiles contre lui Très Difficile. » — `MSRC 39 l.83`

> « Les sabords sont des ouvertures pratiquées dans le pavois (voir ci-après) ou dans les murs d'une superstructure et fermées par un volet, qui servent à tirer avec une arme à projectiles tout en restant à couvert. Les sabords larges permettent l'utilisation de canons, de balistes et autres armes lourdes manœuvrées par les membres de l'équipage, tandis que les petits sabords sont réservés aux armes à feu individuelles, aux arcs et aux arbalètes. Ouvrir ou fermer un sabord nécessite une action. » — `MSRC 39 l.91`

> « Les nantis de l'Empire aiment voyager confortablement, et les cabines que l'on peut trouver sur le bateau d'un noble sont très différentes de celles d'un navire de commerce ou d'un navire à passagers. Pour le prix indiqué ci-dessus et à condition de disposer d'un espace équivalent à celui occupé par deux cabines ordinaires, vous pourrez naviguer sur les rivières de l'Empire confortablement et avec classe. À la discrétion du MJ, tous les Tests de **Sociabilité** réalisés par le propriétaire d'une cabine de luxe bénéficient d'un bonus de +10, à condition qu'ils soient réalisés à l'intérieur de la cabine en question. » — `MSRC 39 l.99`

> « La coque est surélevée au-dessus du pont, environ à hauteur de taille pour un personnage humain. En plus d'empêcher les vagues hautes de noyer le pont du bateau, le plat-bord offre une couverture moyenne à un Personnage ou PNJ s'accroupissant sur le pont (**WFJDR**, p. 161) et les tirs de projectiles contre lui sont rendus Difficiles. » — `MSRC 39 l.107`

> « Un bateau peut être débarrassé de toutes ses cabines et superstructures afin de le rendre plus léger ou de maximiser l'espace de chargement. Réaliser ce procédé sur un bateau standard coûte le prix indiqué ci-dessus ; construire un bateau dénué de cabines ou superstructures coûte 75 % du prix d'un bateau normal. Le poids du bateau est réduit comme indiqué ci-dessus, et l'espace de chargement est augmenté de 75 % par rapport à la capacité normale. » — `MSRC 39 l.115`

> « Un clinfoc est une voile supplémentaire située à la proue et qui nécessite un beaupré pour être ajoutée au bateau, augmentant sa longueur de 10 %. Gonflé par un vent arrière, le clinfoc accorde au bateau un bonus de vitesse de Mouvement de +5 % par rapport à la valeur indiquée dans le Tableau des vents (p. 28). Il est inutile en cas de vent de côté, et double le malus à la vitesse de Mouvement en cas de vent contraire. » — `MSRC 39 l.125`

> « En plus d'avoir développé la coque de course (voir ci-avant), les propriétaires de bateaux nantis de l'Empire, ou plutôt, les talentueux constructeurs de bateaux à leur service, ont inventé un système de voiles et de gréements pensé spécifiquement pour la vitesse, au détriment d'une certaine solidité. Un gréement de course accorde un bonus de vitesse de Mouvement de +10 % par rapport à la valeur indiquée dans le Tableau des vents (p. 28), mais seulement en cas de vent arrière ou de vent de côté. En cas de vent contraire, le malus à la vitesse de Mouvement est réduit de -5 %. Le gréement de course inclut un clinfoc (voir ci-avant), et les avantages des deux ne sont pas cumulables. » — `MSRC 39 l.133`

> « Cependant, cette rapidité a un prix. Ce gréement de course complexe nécessite un équipage expérimenté pour le manier, ce qui impose un malus de –10 à tous les Tests de **Navigation**, pour piloter le bateau. De plus, tous les coups infligés au gréement causent le double de Dégâts. » — `MSRC 39 l.135`

> « Une dame de nage est une sorte de crochet qui sert à maintenir l'aviron en place sur un bateau à rames. La plupart sont soit sculptées directement dans le bois de la coque et ont une forme de C, soit des pièces en métal en forme de U qui pivotent pour accompagner le mouvement de l'aviron. Dans les deux cas, l'aviron peut sortir de la dame de nage si le rameur échoue à un Test de **Ramer**, et il faut dépenser une action pour le replacer correctement avant de continuer à ramer. Les dames de nage fermées empêchent ce genre d'incidents de se produire. L'aviron peut être glissé dans un trou pratiqué dans la coque, ou attaché à une dame de nage ordinaire grâce à des lanières de cuir, mais dans tous les cas, il ne risque plus de sortir. » — `MSRC 39 l.145`

> « Les avirons standards sont dotés de pelles longues et fines, qui conviennent à la plupart des usages. Les cuillères, comme leur nom l'indique, possèdent une pelle plus courte, plus large et courbée, qui exerce donc plus de pression sur l'eau. Cependant, leur bon maniement requiert davantage de force. Avec une cuillère, un rameur peut avoir à faire un Test de **Force** si l'on souhaite que le bateau aille plus vite, et s'il réussit, il peut ajouter son Bonus de Force en mètres à la vitesse de Mouvement du bateau pour ce Round. » — `MSRC 39 l.153`

> « Certains pirates, et autres équipages souhaitant paraître inoffensifs dissimulent les armes montées de leur bateau derrière des sabords et à l'intérieur de fausses caisses, ne les dévoilant que lorsqu'ils sont prêts à passer à l'action. Toutes les armes figurant dans cette section peuvent être cachées, mais leur prix et leurs points d'encombrement augmentent alors de 10 %. » — `MSRC 39 l.159`

> « Le **boulet** est un boulet de canon standard, qui pulvérise sa cible avec une efficacité redoutable. Un canon chargé avec un boulet gagne l'Atout d'arme Percutante. C'est la munition idéale pour endommager ou couler un autre bateau, ou détruire un bâtiment. » — `MSRC 39 l.173`

> « La **boîte à mitraille** est un sac rempli de balles de plomb qui transforme le canon en une sorte de fusil géant. Un canon chargé avec une boîte à mitraille gagne l'Atout d'arme Explosion 5. C'est une munition destinée à être utilisée contre un groupe d'ennemis, pour nettoyer le pont d'un bateau avant de l'aborder, par exemple. » — `MSRC 39 l.175`

> « Le **boulet chaîné** est constitué de deux boulets reliés par une chaîne. Tiré par un canon, il fend l'air et lamine les cibles peu solides ou s'enroule violemment autour des plus résistantes. Un canon chargé avec un boulet chaîné ne gagne aucun Atout, mais inflige un Coup Critique automatique au gréement d'un bateau si le Test de **Projectiles** est réussi avec un Succès Impressionnant (+4 DR) ou mieux. Les boulets chaînés sont conçus pour détruire les gréements et voiles d'un bateau afin de l'immobiliser. » — `MSRC 39 l.177`

> « Les canons peuvent être montés à la proue, à la poupe ou sur les côtés d'un bateau. Contrairement aux balistes, les canons ne peuvent pas pivoter et ne peuvent donc tirer que dans une seule direction, vers l'avant, l'arrière ou perpendiculairement au bateau selon leur placement. » — `MSRC 39 l.179`

> « Les catapultes sont des armes à tir indirect qui projettent des rochers, des bombes ou des bombes incendiaires haut dans les airs, lesquelles retombent ensuite avec fracas sur la cible. Les catapultes sont faciles à construire, mais difficiles à manœuvrer, particulièrement quand il s'agit de toucher une cible mouvante. La visée est donc un processus laborieux qui requiert 2 ou 3 actions pour déplacer la catapulte, en fonction de sa taille. » — `MSRC 39 l.183`

> « Et comme les catapultes moyennes, les mortiers requièrent 3 actions pour être déplacés ; il est donc assez compliqué de viser précisément quand on tire au mortier. » — `MSRC 39 l.189`

> « Des baguettes terminées par une fourche, fixées au plat-bord d'un bateau afin de servir d'appui au canon d'un fusil long à Poudre noire, comme un tromblon, un fusil du Hochland, un pistolet à répétition ou une mitrailleuse. La visée est facilitée (+10 aux jets d'attaque), mais une action est nécessaire pour replacer l'arme sur la fourquine après avoir rechargé. » — `MSRC 39 l.197`

> « Un bélier en métal peut être fixé à la proue du bateau ; ainsi si votre bateau en percute un autre, vous pouvez être certain que c'est l'autre bateau qui recevra tous les dégâts. Il accorde également 5 PA à la proue du bateau. La possession d'un bélier est considérée par la Patrouille fluviale et autres autorités comme la preuve accablante qu'un équipage a l'intention de foncer sur les autres bateaux pour les couler, et quiconque possède un bélier sur son bateau a donc tout intérêt à disposer également d'une lettre d'autorisation venant d'un noble local ou autre puissance, à moins de vouloir être pris pour un pirate. » — `MSRC 39 l.205`

> « Un fusil à salve est assez semblable à un pistolet à répétition, mais contrairement à ce dernier, tous ses canons tirent en même temps. Il comporte généralement sept canons : un au milieu, et six autres disposés tout autour, formant un hexagone. Bien que mortel pour ceux qui se trouvent du mauvais côté de ses canons, le fusil à salve n'est pas sans danger pour l'utilisateur inexpérimenté. Chaque fois qu'il tire, l'utilisateur doit faire un Test de **Résistance Accessible (+20)**, et le violent recul de l'arme contre son épaule lui inflige 1 Blessure pour chaque DR négatif. S'il fait un Échec Stupéfiant, il se voit infliger un Coup Critique à l'épaule : utilisez le tableau des Blessures critiques au bras (**WFJDR**, p. 175-176), en ajustant au besoin quelques détails, pour illustrer la blessure subie à l'épaule. » — `MSRC 39 l.213`

> « Ces armes relèvent de la spécialisation Ingénierie. **Note :** Les balistes et les catapultes ne possèdent pas l'Atout À Poudre noire. » — `MSRC 39 l.228`

> « Certains sorciers peuvent enchanter un bateau en échange d'une certaine somme, de manière à ce qu'un vent gonfle continuellement ses voiles ou que l'eau se meuve sous la coque pour le faire avancer, ce qui augmente sa vitesse de Mouvement de 3 points et/ou l'immunise contre les effets du temps et autres facteurs pouvant altérer la vitesse de Mouvement d'un bateau. Ces enchantements sont généralement temporaires et incroyablement onéreux, et c'est à vous qu'il revient de décider si les Personnages peuvent y avoir accès à un moment donné de l'aventure. » — `MSRC 39 l.234`

> « La Guilde des ingénieurs nains et l'École impériale d'ingénierie ont toutes deux développé des moteurs à vapeur, et un de ces modèles pourrait être adapté pour propulser un bateau. Cependant, un moteur à vapeur est énorme et très lourd, et prendrait une place considérable, qui aurait pu autrement être utilisée pour transporter des marchandises et/ou des passagers : le moteur occuperait environ la moitié de la capacité de Contenu du bateau. Cette valeur inclut le stockage du charbon nécessaire pour faire avancer le bateau pendant une semaine, ou du bois pour deux jours. » — `MSRC 39 l.246`

> « Un bateau propulsé par un moteur à vapeur conserve sa vitesse de Mouvement standard tant qu'il est approvisionné en carburant, sans tenir compte de la direction du vent. Il nécessite d'être manœuvré par un ingénieur qualifié, qui réalisera des Tests de **Métier (Ingénieur)** plutôt que les habituels Tests de **Navigation**. Malgré tout, les moteurs à vapeur ne sont pas toujours fiables, et en dépit de leur taille et de leur grosse machinerie, leurs mécanismes sont assez fragiles. En cas d'échec au Test de **Métier (Ingénieur)**, si un double est obtenu au jet de dé ou si l'échec est Stupéfiant, ou en cas de Coup Critique à la coque du bateau, lancez 1d100 selon le tableau suivant : » — `MSRC 39 l.248`

Prix et poids : `MSRC 39 l.11-13`, `l.23-25`, `l.41-43`, `l.53-55`, `l.61-63`, `l.69-71`, `l.79-81`, `l.87-89`, `l.95-97`, `l.103-105`, `l.111-113`, `l.121-123`, `l.129-131`, `l.141-143`, `l.149-151`, `l.193`, `l.201-203`, `l.242-244`. Armes montées : `MSRC 39 l.217-226`. Défaillance du moteur à vapeur : `MSRC 39 l.252-258`.

---

## Navires — profil et Caractéristiques (MDG)

**Source : MDG 54 l.5-82**

### Règle

#### Le navire › Lire sa fiche

- **Équipage (Éq.)** : ceux qu'il porte sans problème. Une Petite créature compte pour la moitié d'une place, une Grande pour 3, une Énorme pour 9, une Monstrueuse pour 27. (MDG 54 l.21, MDG 54 l.27-35)
- **Voiles et Avirons** : son Mouvement, puis l'équipage minimum entre parenthèses. (MDG 54 l.41, MDG 54 l.43, MDG 54 l.47)
- **Man** : le bonus ou le malus à la Manœuvre. (MDG 54 l.51)
- **Taille** : sa longueur en mètres. (MDG 54 l.55)
- **Endurance (E)** : ses dizaines sont son Bonus d'Endurance, à retirer des Dégâts qu'il reçoit. (MDG 54 l.59)
- **Blessures (B)** : les dizaines de ce qu'il lui reste sont son Bonus de Blessures, utile dans une collision. (MDG 54 l.63, MDG 54 l.65)
- **Contenance (Cont.)** : l'Encombrement qu'il porte. Les sacs de l'équipage ne comptent pas. (MDG 54 l.69, MDG 54 l.78)

#### Le navire › Trop chargé

| Au-dessus de la Contenance | Effet |
|---|---|
| Un peu | −1 de Mouvement, −1 DR en Manœuvre |
| De 20 % | −2 de Mouvement, −2 DR en Manœuvre |
| De 40 % | −3 de Mouvement, −3 DR en Manœuvre |
| De 50 % | Il ne prend pas la mer |

(MDG 54 l.71-76)

#### Le navire › Quelques navires

| Navire | CO | Voiles | Avir. | Cont. | Éq. | Man | Long. | E | B |
|---|---|---|---|---|---|---|---|---|---|
| Coracle | 2 | – | 3 (1) | 10 | 1 | – | 3 m | 25 | 10 |
| Chaloupe | 6 | – | 3 (1) | 60 | 2 | +2 DR | 10 m | 35 | 10 |
| Esquif | = | = | = | = | = | = | = | = | = |
| Knarr | = | = | = | = | = | = | = | = | = |
| Barge | 225 | 3 (3) | 3 (4) | 300 | 4 | – | 20 m | 45 | 60 |
| Langskip | = | = | = | = | = | – | = | = | = |
| Cogue | = | = | – | = | = | = | = | = | = |
| Boutre d'Inja | = | = | – | = | = | – | = | = | = |
| Grande barge | = | = | = | = | = | – | = | = | = |
| Chébec arabien | = | = | = | = | = | – | = | = | = |
| Caraque | = | = | – | = | = | – | = | = | = |
| Caravelle tiléenne | = | = | – | = | = | – | = | = | = |
| Galère de guerre | = | = | = | = | = | – | = | = | = |
| Bateau de patrouille | = | = | = | = | = | – | = | = | = |
| Loup impérial | = | = | = | = | = | – | = | = | = |
| Galion bretonnien | = | = | – | = | = | – | = | = | = |
| Croiseur | = | = | – | = | = | – | = | = | = |
| Bateau-trésor cathayen | = | = | – | = | = | – | = | = | = |

(MDG 54 l.84-104)

### Preuves

Comme les Personnages, les navires ont des **Caractéristiques** qui décrivent leurs capacités et peuvent porter des **Traits** leur donnant des aptitudes spéciales. Aucun bateau n'est strictement identique à un autre : son profil varie selon l'usure, la qualité de construction, l'aménagement et le style. Le profil canonique d'un navire suit le gabarit : *Nom · Coût · Équipage · Voiles M (É) · Avirons M (É) · Man · Taille · E · B · Contenance · Traits et Améliorations* (tables complètes au catalogue).

> « Comme les Personnages, les bateaux ont des Caractéristiques qui décrivent leurs capacités. » — `MDG 54 l.5`

**Coût** : prix d'un bateau neuf sortant du chantier (`MDG 54 l.17`).

**Équipage** : nombre de membres que le navire porte sans problème de place et normalement attendu à bord. Au-delà, le surnombre inflige les pénalités liées à la **Contenance** (`MDG 54 l.21`). Chaque occupant consomme de l'espace d'Équipage **ou** de la Contenance selon sa Taille (`MDG 54 l.23`) :

| Taille | Espaces d'équipage occupés | Enc |
|---|---|---|
| Minuscule | – | – |
| Très Petite | 0,25 | 1 |
| Petite | 0,5 | 3 |
| Moyenne | 1 | 6 |
| Grande | 3 | 18 |
| Énorme | 9 | 54 |
| Monstrueuse | 27 | 162 |

Les objets personnels portés ne comptent pas, sauf très volumineux/lourds : tant qu'un objet n'atteint pas le volume d'une petite caisse (≈30 cm³), il est ignoré pour l'Encombrement du bateau ; le MJ tranche les cas limites (`MDG 54 l.37`).

> « Quelques créatures Minuscules n'ajoutent ni à l'Équipage ni à l'Encombrement mais des douzaines devraient y ajouter. » — `MDG 54 l.37`

**Voiles M (É)** et **Avirons M (É)** : Caractéristique en deux nombres. Le premier (**M**) est le Mouvement du navire avec l'équipage minimum, temps beau, allure modérée. Le second (**É**) est l'effectif minimum requis pour tenir cette vitesse sur une **Période de travail** (8 h pour la voile ; 2 h pour la rame) — un effectif plus important est nécessaire pour une durée plus longue (`MDG 54 l.41`, `MDG 54 l.43`, `MDG 54 l.47`).

**Manœuvre (Man)** : modificateur appliqué aux Tests où la réactivité et l'agilité du navire comptent — notamment les Tests de **Voile** et de **Ramer** en zone dangereuse (`MDG 54 l.51`).

**Taille** : longueur du vaisseau en mètres ; influe sur la vitesse et détermine la Contenance (`MDG 54 l.55`).

**Endurance (E)** : sert à résister aux Dégâts.

> « Le premier chiffre de l'Endurance du bateau est aussi employé comme Bonus d'Endurance (BE). Le BE d'un bateau est déduit de tous les Dégâts qui lui sont infligés avant de les appliquer aux Blessures. » — `MDG 54 l.59`

**Blessures (B)** : quantité de Dégâts encaissable.

> « Le nombre des dizaines des Blessures du vaisseau est aussi employé comme Bonus de Blessures (BB). Ce Bonus est basé sur les Blessures actuelles d'un navire, c'est pourquoi il peut changer au cours d'une rencontre. » — `MDG 54 l.65`

**Contenance** : Encombrement de cargaison portable sans pénalité ; au-delà, vitesse et manœuvrabilité chutent (`MDG 54 l.69`) :

| Encombrement supplémentaire | Effet |
|---|---|
| Supérieur à la Contenance | –1 M, –1 DR Manœuvre |
| Supérieur de 20 % à la Contenance | –2 M, –2 DR Manœuvre |
| Supérieur de 40 % à la Contenance | –3 M, –3 DR Manœuvre |
| Supérieur de 50 % à la Contenance | Impossible de prendre la mer |

> « Les objets personnels que les membres d'équipage portent sur eux ou dans leur sac ne sont normalement pas comptés dans l'occupation de la Contenance. » — `MDG 54 l.78`

**Traits et Améliorations** : les **Traits** sont intégrés à la construction initiale (immuables), les **Améliorations** peuvent être ajoutées/retirées plus tard (`MDG 54 l.82`).

**Sources RAW :** `MDG 54 l.5-82` (intro, Équipage l.21, table espaces l.23-37, Voiles/Avirons l.39-47, Manœuvre l.49-51, Taille l.53-55, E/BE l.57-59, B/BB l.61-65, Contenance + table surcharge l.67-78, Traits/Améliorations l.80-82).

**Voir aussi :** [`catalogue-equipement.md`](catalogue-equipement.md) § [MDG 54-58] (tables *Exemples de bateaux* et *Caractéristiques de bateau standard*) · § Construction navale (MDG) · § Traits de navire (MDG) · § Améliorations de navire (MDG) · [`deplacement.md`](deplacement.md) (voyage, vitesses).

**Implémente :** [État calculé](../implemente.generated.md#4eequipementnavires-profil-et-caracteristiques-mdg)

---

## Construction navale (MDG)

**Source : MDG 55 l.3-59**

### Règle

#### Construire › Choisir la Taille

**Pars de ce tableau**, ou d'un des navires plus haut, puis change ce que tu veux. (MDG 55 l.11)

| Taille | Prix | Voiles | Avir. | Cont. | Éq. | Longueur | E | B |
|---|---|---|---|---|---|---|---|---|
| Minuscule | 10 CO | = | = | = | = | = | = | = |
| Très Petite | 50 CO | = | = | = | = | = | = | = |
| Petite | 200 CO | = | = | = | = | = | = | = |
| Moyenne | 500 CO | = | = | = | = | = | = | = |
| Grande | 1 000 CO | = | = | = | = | = | = | = |
| Énorme | 2 500 CO | = | – | = | = | = | = | = |
| Monstrueuse | 5 000 CO | = | – | = | = | = | = | = |

(MDG 55 l.15-24)

#### Construire › Voiles ou avirons

**Choisis le moyen principal.** L'autre perd 2 de Mouvement, sans passer sous 3. (MDG 55 l.28)

#### Construire › Changer le prix

- **Manœuvre −2 DR** : 40 % moins cher. (MDG 55 l.36)
- **Manœuvre −1 DR** : 20 % moins cher. (MDG 55 l.37)
- **Manœuvre +1 DR** : 20 % plus cher. (MDG 55 l.38)

| Vitesse | Mouv. | Cont. | Man | Prix |
| --- | --- | --- | --- | --- |
| Escargot | = | = | = |  |
| Très lent | = | = | = |  |
| Lent | = | = |  |  |
| Rapide | = | = |  |  |
| Très rapide | = | = |  | +10 % |
| Foudroyant | = | = |  | +10 % |

(MDG 55 l.44-59)

### Preuves

Procédure pour qu'un Personnage construise (ou fasse construire) son vaisseau, ou que le MJ en crée un. On fixe successivement : Taille, mode de propulsion, manœuvrabilité, vitesse, puis Traits/Améliorations (`MDG 55 l.5`). Certains exemples de bateaux ne sont pas reproductibles à l'identique par ces règles — la diversité des constructeurs de la Mer des Griffes l'explique ; la table standard sert de guide approximatif (`MDG 55 l.13`).

**Étape 1 – Taille** : choisir une Taille/un type donne des Caractéristiques de base (table *Caractéristiques de bateau standard*, au catalogue), à ajuster ensuite ; le prix indiqué vaut pour un navire de cette Taille sans modificateur ni élément additionnel (`MDG 55 l.11-24`).

**Étape 2 – Propulsion principale (voiles ou avirons)** : beaucoup de navires ont les deux Caractéristiques mais comptent surtout sur l'une. Choisir la méthode principale et **réduire de 2 le Mouvement de l'autre** (minimum 3). Les plus grandes catégories ne peuvent pas être propulsées à la rame (`MDG 55 l.28`).

**Étape 3 – Coût selon la manœuvrabilité** : un bonus de Manœuvre exige une fabrication minutieuse et coûte cher ; les défauts la réduisent et abaissent le prix (`MDG 55 l.32`) :

| Modificateur de Manœuvre | Modificateur de coût |
|---|---|
| –2 DR | –40 % |
| –1 DR | –20 % |
| +1 DR | +20 % |

**Étape 4 – Coût selon la vitesse** : la vitesse dérive du M des Voiles/Avirons et s'ajuste ; un gain de vitesse rogne la Contenance (et inversement), les pénalités de Manœuvre se cumulant avec l'étape 3 (`MDG 55 l.42`) :

| Trait de vitesse | Mod. vitesse | Mod. Contenance | Mod. Man | Mod. coût |
|---|---|---|---|---|
| Escargot | –3 | Double la Contenance | –2 DR | – |
| Très lent | –2 | +50 % de Contenance | –1 DR | – |
| Lent | –1 | +25 % de Contenance | – | – |
| Moyen | – | – | – | – |
| Rapide | +1 | –25 % de Contenance | – | – |
| Très rapide | +2 | –50 % de Contenance | – | +10 % |
| Foudroyant | +3 | –75 % de Contenance | – | +10 % |

**Sources RAW :** `MDG 55 l.3-59` (intro l.3-7, Étape 1 l.9-24, Étape 2 l.26-28, Étape 3 + table l.30-38, Étape 4 + table l.40-59).

**Voir aussi :** [`catalogue-equipement.md`](catalogue-equipement.md) § [MDG 54-58] (table *Caractéristiques de bateau standard*) · § Navires — profil et Caractéristiques (MDG) · § Traits de navire (MDG) · § Améliorations de navire (MDG).

**Implémente :** [État calculé](../implemente.generated.md#4eequipementconstruction-navale-mdg)

---

## Traits de navire (MDG)

**Source : MDG 55 l.61-87**

### Règle

#### Construire › Traits, à la construction seulement

- **Peu maniable, jusqu'à 3 fois** : −1 DR en Ramer et en Voile. 10 % moins cher. (MDG 55 l.63, MDG 55 l.67, MDG 55 l.69)
- **Renforcé, jusqu'à 3 fois** : +10 d'Endurance. −10 % de Contenance, 10 % plus cher. (MDG 55 l.73, MDG 55 l.75)
- **Robuste** : +2 DR pour affaler les voiles. 10 % plus cher. (MDG 55 l.79, MDG 55 l.81)
- **Solide, jusqu'à 3 fois** : +30 % de Blessures. −10 % de Contenance, 20 % plus cher. (MDG 55 l.85, MDG 55 l.87)

### Preuves

Les **Traits** sont intégrés à la construction initiale et, contrairement aux Améliorations, ne peuvent être ni ajoutés ni modifiés une fois la charpente terminée (`MDG 55 l.63`).

**Peu maniable (Indice)** — jusqu'à **3 niveaux** ; chaque niveau impose **–1 DR** sur tous les Tests de **Ramer** et de **Voile**, et **réduit le coût de base de 10 % par niveau** (`MDG 55 l.65-69`).

**Renforcé (Indice)** — bateau bâti pour le combat ; chaque niveau ajoute **+10 à l'Endurance**, jusqu'à **3 niveaux**. Par niveau : **–10 % de Contenance de base** et **+10 % au coût de base** (`MDG 55 l.71-75`).

**Robuste** — modèle fiable et bien fabriqué ; **+2 DR** sur les Tests d'équipage d'**Affaler les voiles**. **+10 % au coût de base** (`MDG 55 l.77-81`).

**Solide (Indice)** — construit pour endurer la guerre ; jusqu'à **3 niveaux**, chaque niveau **augmente les Blessures de 30 %**. Par niveau : **–10 % de Contenance de base** et **+20 % au coût de base** (`MDG 55 l.83-87`).

**Sources RAW :** `MDG 55 l.61-87` (Peu maniable l.65-69, Renforcé l.71-75, Robuste l.77-81, Solide l.83-87).

**Voir aussi :** [`catalogue-equipement.md`](catalogue-equipement.md) § [MDG 54-58] (Traits dans la colonne *Traits et Améliorations* des exemples) · § Navires — profil et Caractéristiques (MDG) · § Construction navale (MDG).

**Implémente :** [État calculé](../implemente.generated.md#4eequipementtraits-de-navire-mdg)

---

## Améliorations de navire (MDG)

**Source : MDG 56 l.3-170**

### Règle

#### Améliorer › Ce que chacune apporte

**Quand tu veux.** Une amélioration s'ajoute ou se retire à tout moment. Un navire Minuscule ou Très Petit est trop petit pour la plupart. (MDG 54 l.82, MDG 56 l.11)

- **Ancre** : ni vent ni courant n'emportent plus le navire. Pour la lever vite, Test étendu de Force, 15 DR environ, à (−10), ou (−20) au-delà de la Taille Moyenne. (MDG 56 l.19, MDG 56 l.21)
- **Bélier** : 5 PA contre ce qui vient de l'avant. +5 au Bonus d'Endurance pour l'Indice de Collision, quand il frappe de la proue. (MDG 56 l.29)
- **Blindage** : 1 PA à la coque en bronze, 2 en fer. Le fer rouille et ne sert plus dès le premier niveau de Salissures. Deux semaines de pose, un mois au-delà de la Taille Moyenne. (MDG 56 l.37, MDG 56 l.41, MDG 56 l.43)
- **Cabine de luxe** : +10 aux Tests de Sociabilité à l'intérieur, si le MJ l'accepte. (MDG 56 l.51)
- **Clinfoc** : le vent aide plus, voir plus bas. (MDG 56 l.59, MDG 56 l.61)
- **Embarcation de bord** : un bateau Minuscule ou Très Petit, au prix et au poids de son modèle. (MDG 56 l.75, MDG 56 l.77, MDG 56 l.79)
- **Figure de proue** : +1 au Moral si elle a au moins deux fois l'Atout Raffiné. (MDG 56 l.89)
- **Lissage** : +1 de Mouvement. Une à deux semaines de chantier. Réparer coûte moitié plus cher, sinon l'effet se perd. (MDG 56 l.97, MDG 56 l.99)
- **Nid-de-pie** : +1 DR en Perception, +2 DR à partir de la Taille Grande. (MDG 56 l.107)
- **Propulsion à vapeur** : 4 de Mouvement, quel que soit le vent, avec Métier (Ingénieur) pour naviguer. (MDG 56 l.115)
- **Ralentisseurs latéraux** : ouverts, −1 ou −2 de Mouvement. Dans un courant ou un tourbillon, il t'emporte d'autant plus vite. (MDG 56 l.125)
- **Sabord** : un abri complet pour qui tire. L'ouvrir ou le fermer prend une Action. (MDG 56 l.168, MDG 56 l.170)

#### Améliorer › Prix et poids

| Amélioration | Prix | Enc |
|---|---|---|
| Ancre, jusqu'à la Taille Moyenne | 10 CO | 50 |
| Ancre, au-delà | 20 CO | 75 |
| Blindage en bronze, par 5 m | 250 CO, 500 CO au-delà de Moyenne | 175 |
| Blindage en fer, par 5 m | 330 CO, 560 CO au-delà de Moyenne | 160 |
| Cabine de luxe | 155 CO | 40 |
| Figure de proue | 2 CO | 10 |
| Lissage, par 5 m | 66 CO, 132 CO au-delà de Moyenne | 0 |
| Nid-de-pie | 5 CO, 20 CO au-delà de Moyenne | 5 ou 20 |
| Propulsion à vapeur | 500 CO | 200 |
| Sabord | 15 CO, 85 CO au-delà de Moyenne | 0 |

(MDG 56 l.15, MDG 56 l.17, MDG 56 l.33, MDG 56 l.35, MDG 56 l.47, MDG 56 l.49, MDG 56 l.83, MDG 56 l.85, MDG 56 l.93, MDG 56 l.95, MDG 56 l.103, MDG 56 l.105, MDG 56 l.111, MDG 56 l.113, MDG 56 l.164, MDG 56 l.166)

| Taille du navire | Bélier | Clinfoc | Ralentisseurs |
|---|---|---|---|
| Minuscule | 15 CO, 30 Enc | 5 CO, 5 Enc | 10 CO, 15 Enc |
| Très Petite | 15 CO, 30 Enc | 20 CO, 25 Enc | 45 CO, 40 Enc |
| Petite | 30 CO, 60 Enc | 40 CO, 45 Enc | 75 CO, 50 Enc |
| Moyenne | 30 CO, 60 Enc | 80 CO, 70 Enc | 140 CO, 110 Enc |
| Grande | 60 CO, 120 Enc | 160 CO, 135 Enc | 200 CO, 150 Enc |
| Énorme | 120 CO, 240 Enc | 320 CO, 240 Enc | 350 CO, 300 Enc |
| Monstrueuse | 240 CO, 480 Enc | 600 CO, 430 Enc | 500 CO, 550 Enc |

(MDG 56 l.25, MDG 56 l.27, MDG 56 l.55, MDG 56 l.57, MDG 56 l.121, MDG 56 l.123)

#### Améliorer › Le vent avec un clinfoc

| Force du vent | Effet du vent avec un clinfoc |
|---|---|
| Calme plat | = |
| Légère brise | = |
| Brise fraîche | = |
| Vent modéré | = |
| Vent violent | = |
| Violente tempête | = |

(MDG 56 l.63-71)

**Il faut un beaupré**, qui allonge le navire de 10 %. (MDG 56 l.59)

#### Améliorer › Panne de vapeur

**Quand.** Un double ou un Échec Stupéfiant sur un Test raté de Métier (Ingénieur), ou une Blessure Critique à la coque. (MDG 56 l.117)

Table : critiquesDeCoque/navire-moteur

### Preuves

Modifications ajoutables après coup à un vaisseau ; d'autres figurent dans le **Compagnon de Mort sur le Reik**, mais MDG ne retient que celles pertinentes pour les navires et navires de guerre **maritimes** (`MDG 56 l.5-7`). Les bateaux Minuscules et Très Petits sont souvent trop courts pour la plupart de ces Améliorations (`MDG 56 l.11`). Coûts et Poids (Enc) au catalogue.

**Ancre** — fixe le bateau en place : tant qu'elle est abaissée à un emplacement approprié (l'océan est souvent trop profond), ni vents ni courants n'affectent le navire. La **lever rapidement** demande un **Test étendu de Force** au cabestan, **Complexe (–10)** (Petits/Moyens) ou **Difficile (–20)** (plus grands), DR total fonction de la profondeur (≈15 DR en général) (`MDG 56 l.13-21`).

**Bélier** — éperon métallique fixé à l'avant : fournit **5 PA** contre les Dégâts de collision/attaque venant de l'avant, et ajoute **+5 au Bonus d'Endurance** pour le calcul de l'Indice de Collision quand le navire au Bélier frappe l'autre de sa proue (`MDG 56 l.23-29`).

**Blindage** — posable uniquement sur chantier spécialisé (2 semaines pour Petits/Moyens, 1 mois au-delà) ; ports à chantier retenus en adaptation (champ `chantierNavalSpecialise` de `naval-ports.json`) : Dietershafen (`MDG 16 l.53`), Kraka Ravnsvake, chantier d'Hardrak (`MDG 28 l.27`), Altdorf, chantier Spee (`ACE 35 l.108`). Fonctionne comme une armure : les coups à la **Coque** voient leurs Dégâts réduits des **PA** puis du **BE** ; contrairement à l'armure personnelle, il **ne peut pas être sacrifié pour éviter une Blessure Critique**. **Bronze : 1 PA** ; **Fer : 2 PA** mais si le navire devient *Sali*, les plaques de fer rouillent et perdent leurs PA (`MDG 56 l.31-43`).

**Cabine de luxe** — occupe deux cabines normales ; sur autorisation du MJ, son occupant gagne **+10 aux Tests de Sociabilité** faits à l'intérieur (`MDG 56 l.45-51`).

**Clinfoc** — misaine supplémentaire ; nécessite un beaupré (qui rallonge le navire de 10 %). Un bateau à voiles doté d'un Clinfoc utilise la table *Effet du vent (Clinfoc)* au lieu de la table standard (`MDG 56 l.53-71`).

| Effet du vent (Clinfoc) — d10 | Vent arrière | Vent latéral | Vent de face |
|---|---|---|---|
| Calme plat | Encalminé | Encalminé | Encalminé |
| Légère brise | +10 % | +0 % | –10 % |
| Brise fraîche | +25 % | Virement de bord +25 % | –25 % |
| Vent modéré | +25 % | Virement de bord +25 % | –50 % |
| Vent violent | +50 % | Affaler les voiles | Affaler les voiles |
| Violente tempête | Affaler les voiles | Affaler les voiles | Affaler les voiles |

**Embarcation de bord** — un navire à Contenance suffisante peut embarquer un autre bateau (transbordement cargaison/passagers, canot de sauvetage, voire remorquage du grand navire à **M1 et Man –4 DR**). L'embarcation va de Taille Minuscule à Très Petite ; son Coût et son Poids sont ceux de son modèle (`MDG 56 l.73-79`).

**Figure de proue** — sculpture de proue censée porter chance. Si elle est de très bonne facture (au moins deux Atouts *Raffiné*), elle **ajoute +1 au Moral total** (`MDG 56 l.81-89`).

**Lissage** — coque polie pour réduire la résistance ; pose d'1 à 2 semaines en chantier. Confère **M +1**. Réparer une coque lissée coûte **+50 %** ; des réparations moins chères font perdre le bénéfice du Lissage (`MDG 56 l.91-99`).

**Nid-de-pie** — plateforme au sommet du mât ; un Personnage qui s'y trouve gagne sur ses Tests de **Perception** pour repérer en mer **+1 DR** (Taille Petite à Moyenne) ou **+2 DR** (Grande à Monstrueuse) (`MDG 56 l.101-107`).

**Propulsion à vapeur** — confère **M 4** quelle que soit la direction du vent tant qu'il reste du carburant ; entretien par un ingénieur, les Tests de **Navigation** étant remplacés par des Tests de **Métier (Ingénieur)**. Sur un double raté à ce Test, un Échec Stupéfiant ou un Coup Critique à la Coque, on lance dans la table *Panne de Vapeur* (au catalogue) (`MDG 56 l.109-117`).

**Ralentisseurs latéraux** — deux ailettes de bois dépliables sur les côtés : ouvrir les freins augmente la résistance et **réduit le M de 1 ou 2** (ouverture à moitié ou totale). Dans un Détroit ou un Tourbillon, ils augmentent d'autant le **M effectif du courant** (`MDG 56 l.125`). Coût et Poids par Taille au catalogue (`MDG 56 l.119-123`).

**Sabord** — trappe refermable permettant de tirer à l'abri d'un couvert (grands Sabords : canons/balistes ; petits : arquebuses, arcs, arbalètes). Sans Sabords, on tire depuis le pont, **sans aucun couvert** ; un Sabord donne une **couverture totale**. L'ouvrir/le fermer est **une seule action** ; ouverts, ils sont un danger si le navire coule (`MDG 56 l.162-170`).

**Sources RAW :** `MDG 56 l.3-170` (Ancre l.13-21, Bélier l.23-29, Blindage l.31-43, Cabine de luxe l.45-51, Clinfoc + table l.53-71, Embarcation de bord l.73-79, Figure de proue l.81-89, Lissage l.91-99, Nid-de-pie l.101-107, Propulsion à vapeur l.109-117, Ralentisseurs latéraux l.119-125, Panne de vapeur l.127-160, Sabord l.162-170).

**Voir aussi :** [`catalogue-equipement.md`](catalogue-equipement.md) § [MDG 54-58] (Coûts/Poids des Améliorations, table *Panne de Vapeur*) · § Navires — profil et Caractéristiques (MDG) · § Pièces d'artillerie navale (MDG) (Sabords & tir).

**Implémente :** [État calculé](../implemente.generated.md#4eequipementameliorations-de-navire-mdg)

---

## Pièces d'artillerie navale (MDG)

**Source : MDG 57 l.3-70, MDG 58 l.3-37**

### Règle

#### Tirer › Pièces d'artillerie

**Chaque pièce, son prix et qui peut la servir** : *Les armes de siège*. (AA 78 l.7-59) <!-- remplace: mer-pieces mer-atouts mer-munitions-propres mer-competence --> <!-- avec: MDG -->

| Pièce | Portée | Dégâts | Équipe | Recharge | Prix | Enc | Disponibilité |
|---|---|---|---|---|---|---|---|
| Baliste | 100 m | +12 | 2 | 3 | 30 CO | 20 | Limitée |
| Petit canon | 50 m | +10 | 2 | 4 | 40 CO | 30 | Limitée |
| Canon moyen | 75 m | +14 | 3 | 6 | 100 CO | 50 | Exotique |
| Grand canon | 150 m | +16 | 4 | 8 | 250 CO | 75 | Exotique |
| Mortier | 100 m | – | 3 | 4 | 50 CO | 50 | Exotique |
| Pierrier | 30 m | +14 | – | 4 | 20 CO | 5 | Rare |

(MDG 57 l.33-43) <!-- id: mer-pieces -->

- **La baliste** est Pointue. Les canons et le pierrier sont Dangereux. (MDG 57 l.37, MDG 57 l.39-41, MDG 57 l.43) <!-- id: mer-atouts -->

**À chaque pièce ses munitions.** Un canon ne tire pas de balles d'arquebuse, ni une baliste de carreaux d'arbalète. (MDG 57 l.15) <!-- id: mer-munitions-propres -->

**La Compétence.** Projectiles (Arbalète) pour une baliste, (Ingénierie) ou (Poudre noire) pour le reste. Sans elle, une baliste se tire avec ta Capacité de Tir, mais perd ses Atouts. (MDG 57 l.9, MDG 57 l.11, MDG 57 l.13) <!-- id: mer-competence -->

#### Tirer › Munitions

**Chaque munition et son prix** : *Munitions de siège*. (AA 78 l.65-90) <!-- remplace: mer-munitions --> <!-- avec: MDG -->

| Munition | Prix | Portée | Dégâts | Atouts et Défauts |
|---|---|---|---|---|
| Baliste, carreau | 4 pistoles | – | – | Empaleuse, Perforante |
| Canon, boulet | 8 pistoles | – | – | Explosion 2, Percutante |
| Canon, mitraille | 6 pistoles 6 sous | un quart | −5 | Tir de zone 5 |
| Mortier, bombe | 3 CO | – | +12 | Dangereuse, Explosion 5, Percutante |
| Mortier, bombe incendiaire | 1 CO | la moitié | 1 + DR États En flammes | Dangereuse, Explosion 4 |
| Pierrier, balles | 2 pistoles 2 sous | – | +1 | Empaleuse, Perforante, Tir de zone 3 |
| Pierrier, petites munitions | 2 pistoles 2 sous | – | – | Tir de zone 6 |

(MDG 57 l.45-59, MDG 57 l.61) <!-- id: mer-munitions -->

**Carreau nain norse**, pour une baliste, 8 pistoles : Brise-coque, Empaleuse, Perforante. (MDG 57 l.45-59)

**Tir de zone.** À bout portant, une seule cible, et son Indice s'ajoute aux Dégâts. Plus loin, il touche aussi autant de créatures voisines que son Indice, à cet Indice en mètres au plus l'une de l'autre. À portée extrême, retire l'Indice des Dégâts. (MDG 58 l.35-37)

#### Tirer › L'équipe d'une pièce

**Combien de servants, et s'il en manque** : *Servir à plusieurs*. (AA 79 l.5-24) <!-- remplace: mer-equipe-1 mer-equipe-2 mer-equipe-3 mer-equipe-4 --> <!-- avec: MDG -->

**Chacun doit avoir la Compétence.** Un seul fait le Test pour tirer. Un autre peut l'aider à recharger. (MDG 58 l.7, MDG 58 l.27) <!-- id: mer-equipe-1 -->

| S'il manque | L'arme |
|---|---|
| 1 personne | met deux fois plus de temps à recharger |
| 2 personnes | devient aussi Imprécise |
| 3 personnes | devient aussi Dangereuse |

(MDG 58 l.11-21, MDG 58 l.23) <!-- id: mer-equipe-2 -->

**Un Défaut qu'elle a déjà.** −10 au tir à la place. (MDG 58 l.25) <!-- id: mer-equipe-3 -->

**Incident de tir.** Toute l'équipe le subit. (MDG 58 l.29) <!-- id: mer-equipe-4 -->

#### Tirer › Placer les canons

**Trop de poids d'un seul côté.** Au-delà de 25 % de la Contenance, −1 au Mouvement, −1 en Manœuvre et −1 DR en Navigation. Au-delà de 50 %, −2 partout. Du lest de l'autre côté suffit à l'éviter. (MDG 57 l.67, MDG 57 l.68, MDG 57 l.70)

### Preuves

Même les petits marchands s'arment ; MDG liste les pièces les plus fréquentes sur les navires de l'Empire (liste plus complète dans **Aux Armes !**). Les pièces d'artillerie suivent les **règles des armes à main** : impossible de manier une arme de siège sans la compétence du **Groupe d'armes** approprié — les armes du Groupe **Poudre noire** exigent un équipage doté de **Projectiles (Ingénierie ou Poudre noire)** (`MDG 57 l.9-11`). Pour une **baliste**, n'importe quel Personnage peut tenter un Test de **Projectiles (Arbalète)** avec sa CT, mais l'arme **perd alors tous ses Atouts** tout en conservant ses Défauts (`MDG 57 l.13`). Les munitions sont spécifiques : un canon ne tire pas de balles d'arquebuse, ni une baliste de carreaux d'arbalète (`MDG 57 l.15`).

Catégories : **Balistes** (grandes arbalètes à torsion, carreaux à pointe de fer), **Canons** (armes de précision, surtout de Nuln), **Mortiers** (tir en cloche, peu efficaces sur la coque mais mortels sur le pont et incendiaires) et **Pierriers** (tromblons géants sur pivot/trépied) (`MDG 57 l.17-31`). Stats, prix, Enc et munitions : tables au catalogue.

**Placement des canons sur le pont** : concentrer les pièces d'un côté (bordée) ou à la proue donne un avantage tactique mais compromet le déplacement (`MDG 57 l.65`) :
- poids d'un côté **> 25 % de la Contenance** → **–1** supplémentaire au M et à la Man, et **–1 DR** aux Tests de Navigation (`MDG 57 l.67`) ;
- poids d'un côté **> 50 % de la Contenance** → **–2** au M et à la Man, et **–2 DR** aux Tests de Navigation (`MDG 57 l.68`).

Un placement équilibré n'impose pas de pénalité ; du lest de compensation (sacs de sable) peut rééquilibrer la répartition (`MDG 57 l.70`).

**Nouveaux Atouts et Défauts d'arme :**

**Arme d'équipe (Indice)** — Défaut : l'arme n'est efficace qu'avec une équipe entière (tous dotés de la compétence Projectiles requise) ; l'un d'eux est nommé pour faire le Test (`MDG 58 l.5-9`). Un équipage incomplet inflige des pénalités cumulatives :

| Équipage présent | Arme d'équipe 2 | Arme d'équipe 3 | Arme d'équipe 4 |
|---|---|---|---|
| 4 | N/A | N/A | N/A |
| 3 | N/A | N/A | Temps de Recharge doublé |
| 2 | N/A | Temps de recharge doublé | Reçoit le Défaut *Imprécise* |
| 1 | Temps de recharge doublé | Reçoit le Défaut *Imprécise* | Reçoit le Défaut *Dangereuse* |

Si un Défaut ainsi reçu est déjà présent, c'est **–10** supplémentaire à tous les Tests de Projectiles. Un membre peut apporter son **Soutien** au Test de recharge ; un Incident de tir affecte **tous** les membres de l'équipe (`MDG 58 l.23-29`).

**Tir de zone (Indice)** — Atout : nuage de projectiles frappant plusieurs cibles, selon la portée (`MDG 58 l.31-37`) :
- **Bout portant** : une seule cible ; **ajoute l'Indice aux Dégâts**.
- **Courte à Longue** : la cible **plus les (Indice) créatures visibles les plus proches**, deux cibles ne pouvant être à plus de (Indice) mètres l'une de l'autre.
- **Extrême** : comme Courte à Longue, mais **réduit les Dégâts de (Indice)**.

**Sources RAW :** `MDG 57 l.3-70, MDG 58 l.3-37` (règles d'usage MDG 57 l.3-15, catégories l.17-31, tables pièces & munitions l.33-61, placement l.63-70, Arme d'équipe + table MDG 58 l.5-29, Tir de zone l.31-37).

**Voir aussi :** [`catalogue-equipement.md`](catalogue-equipement.md) § [MDG 54-58] (tables *Pièces d'artillerie* et *Munitions pour pièces d'artillerie*) · [`combat.md`](combat.md) (armes à distance, Atouts/Défauts, Portée) · § Améliorations de navire (MDG) (Sabords).

**Implémente :** [État calculé](../implemente.generated.md#4eequipementpieces-d-artillerie-navale-mdg)

---

## Marchés elfiques — HEPG 09

**Source :** HEPG 09 l.5, HEPG 09 l.9-13, HEPG 09 l.17-21, HEPG 09 l.30-42, HEPG 09 l.44-46, HEPG 09 l.53-68, HEPG 09 l.74, HEPG 09 l.76, HEPG 09 l.78, HEPG 09 l.80-91, HEPG 09 l.105, HEPG 09 l.110-120, HEPG 09 l.128-131, HEPG 09 l.133-139, HEPG 09 l.145-150, HEPG 09 l.152, HEPG 09 l.154-160, HEPG 09 l.169-174, HEPG 09 l.176-188

### Règle

#### Marchés elfiques › Acheter en Ulthuan

- **Ces prix ne valent que chez les Hauts Elfes**, en Ulthuan et dans leurs comptoirs. Ailleurs, le moindre de ces objets est une rareté. (HEPG 09 l.9)
- **Tout objet elfique** est au moins *Solide 1* et *Raffiné 1*, sauf les produits courants. (HEPG 09 l.5)
- **Leur monnaie est le Dragon**, une pièce d'or qui vaut une douzaine de CO. Les petits achats en monnaie humaine coûtent plus cher. (HEPG 09 l.11)
- **Un objet Unique ne se vend pas.** On le confie à qui s'en montre digne, et gare à qui s'en sert mal. Pour en fabriquer un, compte-le comme Exotique ; les matières valent le quart de son prix. (HEPG 09 l.17, HEPG 09 l.19, HEPG 09 l.21)

#### Marchés elfiques › Armes

| Arme | Prix | Enc. | Dégâts | Allonge, Atouts |
|---|---|---|---|---|
| Épée | 4 CO | 1 | BF+4 | Moyenne |
| Dague | 3 CO 4/– | 0 | BF+2 | Très courte |
| Bouclier | 8 CO | 1 | BF+2 | Très courte. Défensive, Protectrice 2 |
| Lance de cavalerie | 4 CO | 3 | BF+6 | Très longue. Percutante, Empaleuse |
| Hallebarde | 8 CO | 3 | BF+4 | Longue. Défensive, Taillade, Empaleuse |
| Lance | 3 CO | 2 | BF+4 | Très longue. Empaleuse |
| Grande hache | 16 CO | 3 | BF+6 | Longue. Taillade, Percutante, Épuisante |
| Grande épée de Hoeth | = | = | = | Longue. Dévastatrice, Taillade |

(HEPG 09 l.30-40)

- **Toutes *Solides 1* et *Raffinées 1***, sauf l'épée de Hoeth, *Solide 3* et *Raffinée 3*. (HEPG 09 l.30-40)
- **Commune**, sauf la grande hache, Limitée, la lance de cavalerie, Rare, et l'épée de Hoeth, Unique. (HEPG 09 l.30-40)
- **La lance de cavalerie** n'est qu'une arme improvisée quand tu n'as pas chargé. (HEPG 09 l.42)
- **La grande épée de Hoeth** sert à la *Danse de l'épée*. Elle n'est pas enchantée. (HEPG 09 l.46)

#### Marchés elfiques › Armures

| Pièce | Ithilmar | Dragon | PA |
|---|---|---|---|
| Plastron | 1 280 CO, Enc. 1 | 10 240 CO, Enc. 3 | 2 |
| Casque ouvert | 256 CO, Enc. 0 | 2 048 CO, Enc. 1 | 2 |
| Brassards | 1 024 CO, Enc. 1 | 8 192 CO, Enc. 3 | 2 |
| Jambières | 1 280 CO, Enc. 1 | 10 240 CO, Enc. 3 | 2 |
| Heaume | 384 CO, Enc. 0 | 3 072 CO, Enc. 2 | 2 |

(HEPG 09 l.53-57, HEPG 09 l.60-64)

- **Comme l'armure de plaques** : *Impénétrable* et *Points faibles*, sauf le casque ouvert, *Partiel*. −10 en Discrétion quand tu la portes. (HEPG 09 l.53-64, HEPG 09 l.68)
- **Malus** : casque ouvert −10 en Perception, heaume −20 en Perception, jambières −10 en Discrétion. (HEPG 09 l.54, HEPG 09 l.56-57)
- **Ithilmar** : *Solide 2* et *Raffiné 2*. Portée à la main, au moins 1 d'Encombrement. Une autre pièce d'ithilmar coûte 128 fois son prix ordinaire. (HEPG 09 l.53-57, HEPG 09 l.74, HEPG 09 l.76)
- **Heaume d'Ithiltaen** : 1 536 CO, *Raffiné 4*, un heaume d'ithilmar pour le reste. (HEPG 09 l.58)
- **Dragon** : *Solide 3* et *Raffiné 2*, en plaques seulement, 1 024 fois le prix ordinaire. (HEPG 09 l.60-64, HEPG 09 l.78, HEPG 09 l.89)

**L'armure de Dragon craint peu le feu.** À un endroit qu'elle couvre : (HEPG 09 l.80, HEPG 09 l.82)

- pas d'État *En Flammes*. Contre des flammes qui ne visent aucun endroit, il faut l'armure complète. (HEPG 09 l.80)
- contre la chaleur, ses PA doublent, et rien ne les ignore. (HEPG 09 l.84, HEPG 09 l.85)
- elle ne protège ni de l'étouffement, ni de la fumée, ni d'une fournaise où l'on reste. (HEPG 09 l.87)

**Cape de Lion blanc** : 20 CO, Enc. 2, Exotique, 2 PA au corps, *Raffinée 2* et *Partielle*. (HEPG 09 l.66)

#### Marchés elfiques › Herbes et boissons

| Produit | Prix | Disponibilité |
|---|---|---|
| Lotus noir | 10 CO | Limitée |
| Fleur de lune | 7 CO | Exotique |
| Tonique digestif | 1/– | Commune |
| Racine de terre | 1 CO | Commune |
| Faxtoryll | 5/– | Limitée |
| Potion de guérison | 4/– | Commune |
| Cataplasme de guérison | 5/– | Commune |
| Belladone | 1 CO | Limitée |
| Soude commune | 4/– | Commune |
| Potion de vitalité | 6/– | Commune |
| Brin de feuillecœur | 1 CO | Exotique |
| Vin de narinocha, la bouteille | 6/– | Limitée |
| Extrait de racine-soleil, la fiole | 2 CO | Limitée |
| Palliatif verdoyant, la fiole | 1 CO | Rare |

(HEPG 09 l.110-120, HEPG 09 l.128-131)

- **Introuvables en Ulthuan** : le champignon Bonnet de fou, le Délice de Ranald et le Crachat d'araignée. (HEPG 09 l.105)
- **Feuillecœur** : brûlée, elle retire 1 État *Exténué* à un dragon qui la respire, et attire tout dragon éveillé qui la voit ou la sent. Il peut mal le prendre. (HEPG 09 l.133, HEPG 09 l.135)
- **Racine-soleil** : 10 doses par fiole. Bois-en une : +20 aux Tests contre les maladies pendant une semaine. (HEPG 09 l.152)

**Palliatif verdoyant** : une dose par fiole. Pour un Elfe, pendant 12 heures : (HEPG 09 l.154)

- pas de *Frénésie*. (HEPG 09 l.156)
- son *Yenlui* devient équilibré. (HEPG 09 l.157)
- ni bonus ni malus d'un Rêve ou d'une Obsession. (HEPG 09 l.158)
- il relance ses Tests de Calme ratés contre la *Peur* et la *Terreur*. (HEPG 09 l.159)
- il oublie *Préjugé*, *Animosité* et *Haine*. (HEPG 09 l.160)

**Vin de narinocha** : Test de Résistance à l'alcool Intermédiaire (+0) par verre. Un Elfe qui devrait lancer sur la table d'ivresse lance ici : (HEPG 09 l.139)

| 1d10 | Jusqu'à ce que tu dessaoules |
|---|---|
| 1–2 | *Yenlui* clair, −1 DR en Perception |
| 3–4 | *Yenlui* sombre, −1 DR en Perception |
| 5–6 | −4 DR en Perception |
| 7–8 | *Yenlui* équilibré |
| 9 | *Yenlui* sombre, −2 DR en Perception |
| 10 | *Yenlui* sombre, −2 DR en Perception |

(HEPG 09 l.145-150)

#### Marchés elfiques › Objets enchantés

| Objet | Prix | Ce qu'il fait |
|---|---|---|
| **Aethyrolabe** | =, Exotique | Test de Savoir (Magie) (+0) pour lire la force des Vents autour de toi, ou (−20) pour trouver où l'un d'eux se concentre |
| **Plume de phénix de feu** | 300 CO, Exotique | Brûle un an : éclaire comme une lanterne, met le feu comme une torche |
| **Plume de phénix de givre** | 400 CO, Exotique | Glacée un an : éclaire comme une bougie, refroidit comme un bloc de glace |
| **Bâton de nuitorme** | 500 CO, Exotique | *Résistance à la Magie 3* contre la Sorcellerie, la Démonologie, la Nécromancie, la Magie noire et le Chaos |
| **Bâton du Bosquet éternel** | =, Rare | −4 DR pour travailler ce bois. L'arme d'hast ou l'arc qu'on en tire est *Solide 4* |
| **Éclat de pierre de voie** | 700 CO, Rare | Test de Prière (+0) pour sentir où est la pierre de voie la plus proche. Sert à méditer sur ton *Yenlui* |

(HEPG 09 l.169-174, HEPG 09 l.176-188)

### Preuves

> « In the markets and emporiums of Ulthuan, items will be made for Elves by Elves. Other than basic consumables, items purchased from Elven markets will always have at least one level each of the *Durable* and *Fine* Qualities. » — HEPG 09 l.5

> « The prices and Availability of items listed here apply only to markets in High Elven cities and outposts. Even the more mundane items, such as herbs gathered in Avelorn or swords crafted by Elven smiths, would be regarded as exotic curios or priceless antiques in the markets of the Empire. » — HEPG 09 l.9

> « The Asur use their own coinage, based around large coins of pure gold called Dragons. A Dragon may be worth the equivalent of a dozen Gold Crowns. High Elf merchants are often more open to fair exchange of goods or services of equivalent value when trading with each other. Human merchants visiting Ulthuan will find that small transactions come with surcharges to account for the inconvenience of dealing with Human coinage. » — HEPG 09 l.11

> « For the sake of convenience, prices are still given in Crowns, Shillings, and Pennies, even if the actual coins used by Elves will be different, and worth more in terms of the precious metals from which they are minted. » — HEPG 09 l.13

> « Certain items described in this section may be found amongst the trappings of Elven heroes and successful adventurers but are not the sort of things sold at a market. Ithilmar helms and greatswords of Hoeth are designed with specific individuals and purposes in mind. They are prized treasures of Ulthuan, and not for sale. » — HEPG 09 l.17

> « When crafting an item of *Unique* Availability, count it as *Exotic* for the purpose of Difficulty. Raw materials are worth quarter of the item's value throughout Ulthuan, but much more expensive abroad (even securing materials such as ithilmar ore or nightlem wood outside Ulthuan might be regarded as a concern by the High Elves). » — HEPG 09 l.19

> « Prices cover the possibility of such an item finding its way to market as a result of theft, scavenging, or desperation. However, items marked with the *Unique* Availability are made to exacting processes and in such small numbers that they almost never appear for sale. Such an item may be granted to a Character if they show promise in a pertinent Career, which may spare them the need to buy it. However, where such items are provided to a Character, those providing them will not tolerate their misuse. Should a Character with a *Unique* item be seen to put it to wicked or ignoble purposes, they will be regarded as an enemy by most Asur. » — HEPG 09 l.21

| Sword | 4 GC | 1 | Common | Average | +SB+4 | Durable 1, Fine 1 | HEPG 09 l.30 |
|---|---|---|---|---|---|---|---|
| Dagger | 3 GC 4/– | 0 | Common | Very Short | +SB+2 | Durable 1, Fine 1 | HEPG 09 l.31 |
| Shield | 8 GC | 1 | Common | Very Short | +SB+2 | Defensive, Durable 1, Fine 1, Shield 2 | HEPG 09 l.32 |
| Lance | 4 GC | 3 | Rare | Very Long | +SB+6* | Durable 1, Fine 1, Impact, Impale | HEPG 09 l.34 |
| Halberd | 8 GC | 3 | Common | Long | +SB+4 | Defensive, Durable 1, Fine 1, Hack, Impale | HEPG 09 l.36 |
| Spear | 3 GC | 2 | Common | Very Long | +SB+4 | Durable 1, Fine 1, Impale | HEPG 09 l.37 |
| (2H) Great Axe | 16 GC | 3 | Scarce | Long | +SB+6 | Durable 1, Fine 1, Hack, Impact, Tiring | HEPG 09 l.39 |
| (2H) Greatsword of Hoeth | 2000 GC | 2 | Unique | Long | +SB+6 | Damaging, Durable 3, Fine 3, Hack | HEPG 09 l.40 |

> « \*Lances count as Improvised Weapons if used on a Turn where you have not Charged. » — HEPG 09 l.42

> « **Greatsword of Hoeth:** Forged beneath the Tower of Hoeth, using techniques even the priests of Vaul are envious of, the Hoeth-forged magical blade is almost as long as an Elf is tall. Perfectly balanced, with enchantments woven when forging and tempering the » — HEPG 09 l.44

> « steel to ensure its perfection, and adorned with ornate patterns on blade and hilt, each is a unique work of art. Whilst they are crafted using magical means, the blades themselves are not enchanted. They are, however, required in order to use sword-dancing techniques (see page 68). » — HEPG 09 l.46

| Breastplate | 1280 GC | 1 | Unique | — | Body | 2 | Durable 2, Fine 2, Impenetrable, Weakpoints | HEPG 09 l.53 |
|---|---|---|---|---|---|---|---|---|
| Open Helm | 256 GC | 0 | Unique | –10 Perception | Head | 2 | Durable 2, Fine 2, Partial | HEPG 09 l.54 |
| Bracers | 1024 GC | 1 | Unique | — | Arms | 2 | Durable 2, Fine 2, Impenetrable, Weakpoints | HEPG 09 l.55 |
| Plate Leggings | 1280 GC | 1 | Unique | –10 Stealth | Legs | 2 | Durable 2, Fine 2, Impenetrable, Weakpoints | HEPG 09 l.56 |
| Helm | 384 GC | 0 | Unique | –20 Perception | Head | 2 | Durable 2, Fine 2, Impenetrable, Weakpoints | HEPG 09 l.57 |
| Ithiltaen Helm | 1536 GC | 0 | Unique | –20 Perception | Head |  | Durable 2, Fine 4, Impenetrable, Weakpoints | HEPG 09 l.58 |
| Breastplate | 10240 GC | 3 | Unique | — | Body | 2 | Durable 3, Fine 2, Impenetrable, Weakpoints | HEPG 09 l.60 |
| Open Helm | 2048 GC | 1 | Unique | –10 Perception | Head | 2 | Durable 3, Fine 2, Partial | HEPG 09 l.61 |
| Bracers | 8192 GC | 3 | Unique | — | Arms | 2 | Durable 3, Fine 2, Impenetrable, Weakpoints | HEPG 09 l.62 |
| Plate Leggings | 10240 GC | 3 | Unique | –10 Stealth | Legs | 2 | Durable 3, Fine 2, Impenetrable, Weakpoints | HEPG 09 l.63 |
| Helm | 3072 GC | 2 | Unique | –20 Perception | Head | 2 | Durable 3, Fine 2, Impenetrable, Weakpoints | HEPG 09 l.64 |
| Cloak | 20 GC | 2 | Exotic | — | Body | 2 | Fine 2, Partial | HEPG 09 l.66 |

> « \* Ithilmar and Dragon Armour behave as Plate in all respects other than where noted, and impose a penalty of –10 to Stealth Tests when worn. » — HEPG 09 l.68

> « Whilst Ithilmar Armour is light, it is still bulky, and thus a piece of Ithilmar Plate incurs a minimum Enc of 1 when carried rather than worn. » — HEPG 09 l.74

> « Prices for Ithilmar Plate are given, though it may also be used for the forging of scale, chain, or barding for horses. Ithilmar Armour pieces are always *Unique* Availability and massively expensive. To work out the price of a piece of Ithilmar Armour, take the listed price for the regular equivalent and double it seven times (multiply it by 128). So a Mail Coif from the **WFRP Core Rulebook** with a cost of 1 GC would be 128 GC if made from ithilmar, a set of Plate Bracers with a cost of 8 GC would be 1024 GC, and so on. We have worked out the price of common ithilmar items in the table above. » — HEPG 09 l.76

> « **Dragon Armour**: This magical mail is also forged in the weapon shops of Vaul's Anvil. It is made of specially crafted enchanted steel that is magically resistant to extremes of heat. Only pieces of plate armour can be Dragon Armour. » — HEPG 09 l.78

> « If Dragon Armour is worn on a Hit Location that is struck by an attack that would inflict an *Ablaze* Condition, the Condition is not inflicted. If a Character wearing a full suit of Dragon Armour encounters a circumstance that would see them suffer *Ablaze* Conditions regardless of Hit Locations, they are protected, but a Character wearing partial Dragon Armour would not be. » — HEPG 09 l.80

> « Furthermore, the armour offers a great deal of protection against attacks that inflict Damage due to them being hot. If an attack is heat-based in any way — such as a Dragon's Fire Breath attack or a spell from the Lore of Fire — then any Hit Location protected by Dragon Armour benefits from the following: » — HEPG 09 l.82

> « If the attack is noted as ignoring armour, it may not ignore Dragon Armour. » — HEPG 09 l.84

> « The Dragon Armour's AP is doubled against that attack. » — HEPG 09 l.85

> « Dragon Armour may also provide protection against other forms of heat or fire at the GM's discretion. Whilst it protects the wearer from short blasts of direct heat, it does not prevent them suffering from lack of air, poisonous fumes, or blinding smoke. A wearer of Dragon Armour still suffers from extreme heat exposure, and if they remain within a hot environment there is only so much the armour can do — a wearer of Dragon Armour could stand to be splashed with hot lava, but they could not go swimming in the caldera of an active volcano. » — HEPG 09 l.87

> « Dragon Armour pieces are always *Unique* Availability and massively expensive. To work out the price of a piece of Dragon Armour, take the listed price for the regular equivalent and double it ten times (multiply it by 1024). So a Helm from the **WFRP Core Rulebook** with a cost of 3 GC would be 3072 GC as Dragon Armour, a Breastplate with a cost of 10 GC would be 10240 GC, and so on. » — HEPG 09 l.89

> « **White Lion Cloak:** The White Lions are fierce predators that roam the wilds of the northernmost kingdoms, particularly Chrace. Their pelts are famed for their thick hides and heavy coats of hair, and can provide a degree of protection. Whilst some White Lion cloaks make it to market, it ought to be noted that in Chrace it is considered vulgar to wear one unless the wearer hunted and slew the White Lion from which the pelt was taken. » — HEPG 09 l.91

> « Certain items are not available in Ulthuan, however. Map Cap Mushrooms, Ranald's Delight, and Spit are made from ingredients that aren't found in the Elven kingdoms, and there is insufficient demand to justify their importation. » — HEPG 09 l.105

| Black Lotus | 10 GC | 0 | Scarce | HEPG 09 l.110 |
|---|---|---|---|---|
| Moonflower | 7 GC | 0 | Exotic | HEPG 09 l.111 |
| Digestive Tonic | 1/– | 0 | Common | HEPG 09 l.113 |
| Earth Root | 1 GC | 0 | Common | HEPG 09 l.114 |
| Faxtoryll | 5/– | 0 | Scarce | HEPG 09 l.115 |
| Healing Draught | 4/– | 0 | Common | HEPG 09 l.116 |
| Healing Poultice | 5/– | 0 | Common | HEPG 09 l.117 |
| Nightshade | 1 GC | 0 | Scarce | HEPG 09 l.118 |
| Salwort | 4/– | 0 | Common | HEPG 09 l.119 |
| Vitality Draught | 6/– | 0 | Common | HEPG 09 l.120 |

| Heartleaf (1 halm) | 1 GC | 0 | Exotic | HEPG 09 l.128 |
|---|---|---|---|---|
| Narinocha Wine, bottle | 6/– | 0 | Scarce | HEPG 09 l.129 |
| Sunroot Extract, vial | 2 GC | 0 | Scarce | HEPG 09 l.130 |
| Viridescent Palliative, vial | 1 GC | 0 | Rare | HEPG 09 l.131 |

> « **Heartleaf:** A dried halm of this herb gives off a pungent smell and fierce bright light when burned. Dragons find the light and the smell stimulating, so the herb is used by the dragonriders of Caledor to rouse their mounts from sleep or summon them to war. A Dragon that inhales the fumes of burning Heartleaf loses 1 *Fatigued* Condition. » — HEPG 09 l.133

> « If Heartleaf is burned where an awakened Dragon can see it or smell it, the Dragon is immediately aware of it. If that Dragon has a history of cooperation with Elves, they know the burning herb is intended to attract their attention and may act accordingly. Even if a Dragon is well-disposed to Elves they may resent being roused, especially if those who sought their attention do not treat them respectfully, expect them to act against their own interests, or do not have a serious reason for interacting with them. Wild or hostile Dragons are unlikely to be friendly if Heartleaf is used to attract their attention. » — HEPG 09 l.135

> « **Narinocha Wine:** During the reign of Caradryel, Aevin Thornchanter was transformed into a narinocha plant while attempting to harness the Wind of *Ghyran*. 750 years later, Alaesir Greydawn dispelled the magic holding Aevin in plant form. The pair used their combined learning to produce a wine fermented from narinocha pods that proved popular in the courts of Ulthuan. It is one of several wines Elves enjoy that instead induce feelings of relaxation and vivid visions. » — HEPG 09 l.137

> « When imbibing a glass of Narinocha Wine, a drinker must make a **Challenging (+0) Consume Alcohol** Test. Those who fail the Test suffer from the effects of alcohol as normal, but any Elves called upon to roll on the Stinking Drunk table use the alternative results given here. » — HEPG 09 l.139

| 1–2 | **Reassuring Mirage.** Gain *Yenlui (Light)*. Until you sober up, Perception Tests suffer from –1 SL. | HEPG 09 l.145 |
|---|---|---|
| 3–4 | **Disquieting Illusion.** Gain *Yenlui (Dark)*. Until you sober up, Perception Tests suffer from –1 SL. | HEPG 09 l.146 |
| 5–6 | **Kaleidoscopic Confusion.** Until you sober up, Perception Tests suffer from –4 SL. | HEPG 09 l.147 |
| 7–8 | **Vision of the Annuliis.** Gain *Yenlui (Balanced)*. | HEPG 09 l.148 |
| 9 | **Dream of Bucolic Avelorn.** Gain *Yenlui (Dark)*. Until sober, Perception Tests suffer from –2 SL. | HEPG 09 l.149 |
| 10 | **Nightmare of Mirai.** Gain *Yenlui (Dark)*. Until you sober up, Perception Tests suffer from –2 SL. | HEPG 09 l.150 |

> « **Sunroot Extract:** This health tonic does much to fortify the constitution, but only regular consumption can be shown to be beneficial. A vial contains ten doses, one of which may be added to a glass of spring water in order to create a refreshing drink. If a Character drinks, for the following week they benefit from a +20 bonus to any Tests to resist contracting a disease. » — HEPG 09 l.152

> « **Viridescent Palliative:** This pale green liquid is consumed by Elves in order to calm their desires. Each vial contains one dose of the palliative. After drinking, for the following 12 hours, an Elf experiences the following effects: » — HEPG 09 l.154

May not enter *Frenzy* : `HEPG 09 l.156`.

Yenlui becomes Balanced : `HEPG 09 l.157`.

> « May not benefit from any bonuses (but may ignore any penalties) resulting from a Dream or Obsession » — HEPG 09 l.158

> « May reroll failed Cool Tests to avoid *Fear* or *Terror* » — HEPG 09 l.159

> « Must ignore *Prejudice, Animosity,* or *Hatred* » — HEPG 09 l.160

| Aethyrolabe | 350 GC | 1 | Exotic | HEPG 09 l.169 |
|---|---|---|---|---|
| Flamespyre Phoenix Feather | 300 GC | 0 | Exotic | HEPG 09 l.170 |
| Frostheart Phoenix Feather | 400 GC | 0 | Exotic | HEPG 09 l.171 |
| Staff of Nightelm | 500 GC | 1 | Exotic | HEPG 09 l.172 |
| Staff of the Eternal Grove | 350 GC | 1 | Rare | HEPG 09 l.173 |
| Wayshard | 700 GC | 0 | Rare | HEPG 09 l.174 |

> « **Aethyrolabe:** A device of interlocking brass discs and crystal lenses that is made by mages at the White Tower of Hoeth. The user of an Aethyrolabe can discern the relative concentrations of the Winds of Magic in a given area on a **Challenging (+0) Lore (Magic)** Test. They may also use the device to point to the nearest concentration of a particular Wind on a **Hard (-20) Lore (Magic)** Test. » — HEPG 09 l.176

> « **Flamespyre Phoenix Feather:** A feather plucked from a Flamespyre Phoenix will continue to burn brightly for about a year, making them prized by those who wish to use them as sources of illumination or combustion. The feather casts light with the same degree of intensity as a lantern, and may set things ablaze as effectively as a torch. » — HEPG 09 l.178

> « **Frostheart Phoenix Feather:** A feather plucked from a Frostheart Phoenix remains freezing cold for about a year. They cast a dim, cold light that provides the same sort of illumination as a candle and radiate sub-zero chill that refrigerates with the same efficacy as a brick of ice. » — HEPG 09 l.180

> « Mages, adventurers, and members of cults of pleasure prize Phoenix feathers, though how to safely transport them is a problem left to the buyer. » — HEPG 09 l.182

> « **Staff of Nightelm:** Groves of nightelm trees once flourished throughout the realm of Ellyrion but most of them were destroyed during the earliest days of strife between Asur and Druchii. Staffs of Nightelm are said to protect their bearers from hostile magic. If the bearer of a staff is targeted with any spell from the Lores of Witchcraft, Daemonology, Necromancy, Dark Magic, or any Chaos Lore, the bearer counts as having the *Magic Resistance 3* Creature Trait. These staffs are sometimes used as the shafts for polearms. » — HEPG 09 l.184

> « **Staff of The Eternal Grove:** The trees of the Eternal Grove of Eataine are bathed in the Winds of Magic. They grow slowly and produce wood of exceptional hardness, so much so that those carpenters who work it must go to tremendous efforts to shape the wood. Any attempts to craft an item from the wood suffer from a penalty of –4 SL. Polearms and bows made from a Staff of the Eternal Grove possess the *Durable* 4 Quality. » — HEPG 09 l.186

> « **Wayshard:** Wayshards are either the remains of waystones that were shattered, or small pocketable waystones in and of themselves. These shards contain the essence of Elven soulstuff to keep them safe from predatory gods, and they would only be sold to an individual who could be trusted to keep them secure and protected from those who would defile them. Wayshards can be used to find a way to the nearest waystone, and are commonly used to navigate the mists of Yvresse. A bearer of a wayshard may use it to aid in Yenlui meditation (page 46) and may make a **Challenging (+0) Pray** Test in order to sense the direction of the nearest waystone. » — HEPG 09 l.188

---

## Équipement des Elfes noirs — TOS 19 à 24

**Source :** TOS 19 l.7-60, TOS 20 l.7-9, TOS 21 l.7-27, TOS 22 l.9-13, TOS 23 l.9-21, TOS 24 l.11-23, TOS 24 l.29-30, TOS 24 l.36-39, TOS 24 l.45-47

### Règle

#### Équipement des Elfes noirs › Armes

**Elles s'achètent sur l'arche noire *Temple of Spite***, si tu passes pour un Elfe noir. Le reste se vend comme ailleurs. (TOS 19 l.5, TOS 19 l.7)

| Arme | Prix | Dégâts | Allonge, Atouts |
|---|---|---|---|
| Ghlaith, lame à échine | 42 CO | BF+3 | Courte. Empaleuse, Précise |
| Lakelui, à deux mains | 126 CO | BF+5 | Longue. Dévastatrice, Empaleuse |
| Lames d'avant-bras | 212 CO | BF+2 | Personnelle. Rapide, Taillade |
| Filet, à une main | 12 CO | BF | Courte. Immobilisante, Défensive, À Enroulement, Lente, Inoffensive |

(TOS 19 l.13-16)

**Toutes sont Raffinées 2**, sauf le filet, Raffiné 1. (TOS 19 l.13-16)

| Arme de tir | Prix | Portée | Dégâts | Recharge et Atouts |
|---|---|---|---|---|
| Arbalète à répétition | = | = | = | Recharge 9, À Répétition 3 |
| Arbalète de poing à répétition | = | = | = | Recharge 9, À Répétition 3, Pistolet |
| Baliste faucheuse | 120 CO | 120 | +12, ou +9 en Salve | Recharge 12, Salve 6, Pointue, Arme d'équipe 2 |
| Faucheuse céleste | 160 CO | 90, même à la verticale | +10, ou +8 en Salve | Recharge 12, Salve 6, Pointue, Arme d'équipe 2 |
| Harpon du ravageur | 96 CO | 36 | +10 | Recharge 3, Pointue, Empaleuse, *Carreau barbelé* |

(TOS 19 l.44-48, TOS 19 l.50, TOS 19 l.52)

***Carreau barbelé*** : qui en prend des Dégâts fait un Test d'Esquive Intermédiaire (+0), ou tombe *À Terre*. Le char le traîne alors sur 1d10 mètres. Arracher le harpon : Test Difficile (−20), et 1 Blessure de plus. (TOS 19 l.60)

#### Équipement des Elfes noirs › Armures

- **Les casques** ont un visage ouvert. Une visière ou une aventail leur ôte le Défaut *Partielle*. (TOS 20 l.7)
- **Cape de dragon des mers** : 2 PA au corps, *Partielle*. Sans *vrasha* chaque semaine, elle perd 1 PA pour toujours. (TOS 20 l.9)

#### Équipement des Elfes noirs › Poisons et breuvages

**Poisons de lame**, dès qu'on perd 1 Blessure : (TOS 21 l.17, TOS 21 l.19, TOS 21 l.21)

| Poison | Test de Résistance | Raté |
|---|---|---|
| *Manbane* | Complexe (−10) | 2 États *Hémorragique* et 3 États *Empoisonné* |
| *Sildru*, venin noir | Difficile (−20) | *Inconscient*, et 2 États *Empoisonné* |
| *Valikh* | Complexe (−10) au début de chaque Round, pour s'en défaire | 1d10 Dégâts à la fin de chaque Round, sans compter l'armure, 1 Blessure au moins |

(TOS 21 l.17, TOS 21 l.19, TOS 21 l.21)

| Breuvage | Effet |
|---|---|
| *Barvalk* | Retire les États *Exténué*. Le froid compte un Test raté de moins |
| *Hushalta*, lait maternel | Tu dors 1d10 heures. Ton Bonus d'Endurance en Blessures tout de suite, puis à chaque heure. +2 DR contre une *Infection Mineure* ou une *Blessure Purulente*. Au réveil, Initiative et Intelligence réduites de 20 par dose pendant 2 heures, le double si tu en reprends dans les 10 heures |
| *Vrasha* | Ni odorat, ni goût, ni toucher, et *Insensible à la douleur*, pendant 1d10 heures. Pour toujours après 10 fois. Un Sang-froid t'accepte comme cavalier. Sur une plaie : retire tous les États *Hémorragique*, rend 2 Blessures, donne 2 États *Exténué* |
| *Breuvage de sorcière* | *Frénésie* et *Haine* de tous, 2d10 minutes. Plus d'ennemis : Test de Calme Complexe (−10), ou tu attaques le plus proche |
| *Zha'Kheril* | 5 de plus en CC et en Agilité pendant une heure. Puis 5 de moins pendant une heure |

(TOS 21 l.7, TOS 21 l.9-13, TOS 21 l.23, TOS 21 l.25, TOS 21 l.27)

#### Équipement des Elfes noirs › Chars

| Char | End. | Bless. | Choc | Enc. | Porte |
|---|---|---|---|---|---|
| Char Scourgerunner | = | = | = | = | = |
| Char de Sang-Froid | = | = | = | = | = |

(TOS 24 l.29-30)

**Deux bêtes chacun.** Le Char Scourgerunner porte un harpon du ravageur. (TOS 22 l.9, TOS 24 l.29-30)

#### Équipement des Elfes noirs › Navires

| Navire | Équip. | Voile | Rames | Man. | Long. | End. | Bless. | Porte |
|---|---|---|---|---|---|---|---|---|
| Navire corbeau | = | = | = | = | = | = | = | = |
| Barque-tempête | = | = | – | – | = | = | = | = |
| Soute-épave | = | = | = | – | = | = | = | = |
| Fléau des marées | = | = | = | = | = | = | = | = |
| Moissonneur funeste | = | 6, une bête | – | = | = | = | = | = |
| Forteresse de mort | = | 6, une bête | – | – | = | = | = | = |
| Avant-coureur | = | 4, une bête | – | = | = | = | = | = |

(TOS 24 l.36-39, TOS 24 l.45-47)

**La forteresse de mort** a un *Blindage* et 3 balistes faucheuses. (TOS 24 l.19, TOS 24 l.46)

***Bête captive*** : une bête marine tire ou porte le navire. Tous les Tests de manœuvre se font en Dressage, au lieu de Voile ou de Ramer. Si elle meurt, le navire ne bouge plus. (TOS 24 l.11)

### Preuves

> « \*All weapons in this chapter are available to buy on *Temple of Spite,* but only for those who appear to be dark elves. Prices are given in gold crowns, as traders on board will take them and change to the ark's 'silver moons' currency (8 GC = 1 silver moon). » — TOS 19 l.7

| Weapon | Price* | Weapon Group | Reach | Damage | Qualities and Flaws | TOS 19 l.11 |
|---|---|---|---|---|---|---|
| Spineblade | 42 GC | Basic | Short | +SB + 3 | Fine 2, Impale, Precise | TOS 19 l.13 |
| Soultaker | 126 GC | Two-handed | Long | +SB + 5 | Damaging, Fine 2, Impale | TOS 19 l.14 |
| Vambrace Blades | 212 GC | Brawling | Personal | +SB + 2 | Fast, Fine 2, Slash | TOS 19 l.15 |
| Net | 12 GC | Parrying | Short | +SB | Entangle, Fine 1, Defensive, Wrap, Slow, Undamaging | TOS 19 l.16 |

> « **Sword.** Dark elf swords are fashioned with the distinctive barbed style of Naggaroth. Nobles traditionally wear two swords as a mark of rank, many favouring *vraith*: sleek blades intended for dual-wielding. » — TOS 19 l.18

> « **Draich.** The *draich* is a class of heavy two-handed blade wielded by Khaine's anointed executioners. They may be an axe or vicious sword, treat as a Greataxe or Zweihänder. » — TOS 19 l.20

> « **Spear.** A Naggarothi spear is a *drannach* or 'sky piercer', a long, heavy-bladed weapon. » — TOS 19 l.22

> « **Spineblade.** A *ghlaith* is a short, archaic weapon with a hooked blade used for duelling, rarely used in recent centuries. The name means 'spineblade', properly used for paralysing blows to the lower back or limbs. » — TOS 19 l.24

> « **Soultaker.** A *lakelui* is a long, barbed blade used to dispatch enemies in a duel. » — TOS 19 l.26

> « **Vambrace blades.** Dark elves may wear fitted vambraces bearing razor sharp blades, used in combat to slash at an opponent's flesh. **Net.** Dark elf beastmasters and gladiators use nets to goad and entangle their opponents. **Note:** unlike the Weighted Net in **Up In Arms**, this is wielded one-handed. » — TOS 19 l.28

> « **Repeater Crossbow**. Before the Sundering, the dwarfs supplied Malerion's armies with the first repeater crossbows, which eventually replaced traditional elven bows. What they lose in range and power, they make up for in rate of fire. They are called *uraithen*, meaning 'death rain'. » — TOS 19 l.30

> « **Repeater Handbow.** A smaller version of the repeater crossbow, favoured by corsairs. Similar to a crossbow pistol, though able to fire 3 shots before reloading. Often carried in a brace of two, to unleash a rapid flurry of bolts at an enemy. » — TOS 19 l.32

> « **Reaper Bolt Thrower.** Reapers are ballistae deployed on dark elf ships, fortifications, and on the battlefield. They can fire a hail of shots or a single missile with considerable force. Bolts are barbed to inflict horrific injuries. » — TOS 19 l.34

> « **Sky Reaper**. A smaller reaper bolt thrower adapted to fire at aerial targets. Usually mounted on towers as defence against high elf dragons, great eagles, and griffons. » — TOS 19 l.36

> « **Ravager Harpoon**. Beastmasters' scourgerunner chariots are armed with a light bolt thrower, which fires barbed harpoons on chains. » — TOS 19 l.38

| Weapon | Price | Weapon Group | Range | Damage | Qualities and Flaws | TOS 19 l.42 |
|---|---|---|---|---|---|---|
| Repeater Crossbow | 12 GC | Crossbow | 48 | +8 | Reload 9, Repeater (3), Fine 1 | TOS 19 l.44 |
| Repeater Handbow | 14 GC | Crossbow | 10 | +6 | Pistol, Reload 9, Repeater (3), Fine 1 | TOS 19 l.45 |
| Reaper Bolt Thrower | 120 GC | Crossbow | 120 | +9 or +12 | Accurate, Salvo (6)\*, Crewed 2, Reload 12 | TOS 19 l.46 |
| Sky Reaper | 160 GC | Crossbow | 90\*\* | +8 or +10 | Accurate, Salvo (6), Crewed 2, Reload 12 | TOS 19 l.47 |
| Ravager Harpoon | 96 GC | Crossbow | 36 | +10 | Accurate, Barbed Bolt, Impale, Reload 3 | TOS 19 l.48 |

> « \* If firing a Salvo, use +9 Damage. » — TOS 19 l.50

> « \*\* Can fire directly upwards without losing range. » — TOS 19 l.52

> « Slash weapons concentrate cutting power to open up gaping wounds. If you cause Critical Damage with the weapon, the target takes a *Bleeding* Condition in addition to any other effects of the critical hit. You may lose Advantage to have your opponent suffer 1 additional *Bleeding* Condition. » — TOS 19 l.56

> « A Barbed Bolt can lodge in its target if they take Damage from the hit. Roll a **Challenging (+0) Dodge** Test to avoid. If failed, the Target falls *Prone* and is dragged towards the Scourgerunner 1d10 yards in the chariot's combat round. Take dragging Damage as page 26 of ***Enemy In Shadows Companion*.**  A **Hard (-20)** Test is required to pull the harpoon free, which inflicts an additional Wound. » — TOS 19 l.60

> « Dark elf helmets are tall, with an open face, sometimes covered by a visor, bevor, or chainmail aventail to protect the face and neck (this removes the *Partial* Flaw). » — TOS 20 l.7

> « **Sea Dragon Cloaks.** Dark elf corsairs wear cloaks fashioned from the hide of a sea dragon. These proclaim their calling and offer protection from the elements and hostile attacks. They provide 2 AP to the Body Hit Location, with the *Partial* Flaw. Wearers must treat their cloak with *vrasha* (see below), and if it is not slathered in the unguent, the cloak begins to disintegrate. Each untreated week, it loses 1 AP, which cannot be recovered. » — TOS 20 l.9

> « **Barvalk.** A restorative liquor originally brewed by dwarfs, carried by dark riders to keep warm when travelling at night. Removes *Fatigued* Conditions and reduces the effects of Cold Exposure (see the page 181, **WFRP Core Rulebook**) by 1 failed Endurance Test. » — TOS 21 l.7

> « **Hushalta.** Also known as 'mother's milk', a thick, acrid liquid which speeds healing. It induces deep sleep with vivid nightmares and lingering hallucinations after waking. High doses can cause memory loss. » — TOS 21 l.9

> « For each dose, fall into a deep slumber for 1d10 hours, recover Toughness Bonus Wounds immediately and Toughness » — TOS 21 l.11

> « Bonus Wounds each hour afterwards, along with +2 SL to the Endurance Test to avoid a *Minor Infection* or *Festering Wound*. For every dose, reduce Initiative and Intelligence by −20 for 2 hours after waking. If another dose is taken within 10 hours of waking, the Characteristic losses are doubled. » — TOS 21 l.13

> « **Black Lotus.** Many dark elves use Black Lotus as blade venom (see the **WFRP Core Rulebook**). » — TOS 21 l.15

> « **Manbane**. One of the most lethal venoms formulated, manbane is made from the *lathranoi* flower. It causes even the smallest cut to bleed copiously. If the target takes at least 1 Wound, take a **Difficult (−10) Endurance** Test or suffer 2 *Bleeding* Conditions and 3 *Poisoned* Conditions. » — TOS 21 l.17

> « **Sildru.** Known as 'dark venom', a blade venom derived from spiders, assassins use *sildru* to cause drawn-out, agonising death. If a target takes at least 1 Wound, they must pass a **Hard (−20) Endurance** Test to avoid the *Unconscious* Condition and 2 *Poisoned* Conditions. » — TOS 21 l.19

> « **Valikh.** A rare blade venom used by the Brides of Burning Blood subcult of witch elves. If a target takes at least 1 Wound, their blood starts to boil. At the end of every subsequent Round, they suffer 1d10 Damage, ignoring AP, with a minimum of 1 Wound. The effect is removed if the target passes a **Difficult (–10) Endurance** Test at the beginning of a Round. » — TOS 21 l.21

> « **Vrasha.** A transparent, viscous fluid made from the saliva and slime oozing from the skin of a cold one or related reptile. Those who ride cold ones daub themselves in *vrasha* to mask their own scent, so tthat he beast will then accept them as a rider. The liquid also numbs their flesh and sense of smell and taste. If used once, lose all sense of smell, taste, and touch and gain the *Painless* Trait for 1d10 hours. After using 10 times, these effects are permanent. Poured onto an open wound, *vrasha* immediately removes all *Bleeding* Conditions and restores 2 Wounds, while inflicting 2 *Fatigued* Conditions. » — TOS 21 l.23

> « **Witchbrew.** Distilled from the blood of hag queens, witchbrew is a rare libation used by Khainites to instill the ecstasy of destruction. Automatically induces *Frenzy* and *Hatred (All)* for 2d10 minutes. If all enemies are dead or gone, take a **Difficult (−10) Cool** Test or attack the nearest living creature. » — TOS 21 l.25

> « **Zha'Kheril.** 'Ireleaf ' is the most common potion mixed by death hags for witch elves to imbibe before battle. It grants +5 WS and +5 Ag. After wearing off, reduce WS and Ag by −5 each for a further hour. **Duration**: 1 hour. » — TOS 21 l.27

> « Beastmasters ride in scourgerunner chariots when hunting swift-moving beasts across the fens and plains. Built to resemble a sleek boat, they run on a single central wheel, pulled along by dark steeds. Charioteers are armed with barbed nets and a Ravager Harpoon which they use to snare and immobilise their prey. » — TOS 22 l.9

> « Cold one chariots are traditionally a gift from Malerion to knights or nobles who please him with their devotion. To possess one is a sign of prestige, even if the cold ones' truculent nature can bring the chariot to a jarring halt at the most inopportune moments. » — TOS 22 l.13

> « These are the most common warships in Druchii fleets, nimble galleys with two masts rigged with lateen sails. Their hulls are shaped into graceful lines with wing-like protrusions and timbers painted jet black. Ravenships mount two reaper batteries (6) on each side (12 in total) » — TOS 23 l.9

> « Larger and faster than a ravenship, the storm barque forgoes oars for an additional mast and less maneuverability. Storm barques were once a common sight in the Sea of Malice, though they grow steadily obsolete as more versatile vessels take precedence. Most originate from cities with limited maritime interests, such as Har Ganeth. Storm barques mount three reaper bolt thrower batteries (9) on each side (18 in total). » — TOS 23 l.13

> « Corsairs treat wrackholds with contempt, as unlovely galleys suited only for landlubbers and cargo. Nevertheless, they are elegant by human standards, with twin masts and a capacious hold used to transport cargo or troops. When carrying soldiers, a wrackhold is fitted with a spiked boarding ramp. Wrackholds mount one reaper bolt thrower fore and aft, and they usually sail with ravenship escorts. » — TOS 23 l.17

> « Dark elf raiding parties are adept at landing these nimble sailing skiffs on beaches and hidden coves. They have one mast, oars, a shallow draft that allows them to beach safely or navigate rivers, and no weapons other than those carried by the crew. » — TOS 23 l.21

> « **Captive Beast:** This ship is carried or pulled by a living sea creature. Any Boat Handling Tests (see **Sea of Claws**, page 103) use the Animal Training Skill rather than Sail or Row. Should the creature die, the ship is becalmed. » — TOS 24 l.11

> « These spire-topped ships are pulled like chariots by helldrakes, controlled by a small crew of beastmasters. They guide the helldrake using magical lances that send explosive bursts of agony through the creatures. Doomreavers are not mounted with weapons and rely on the helldrake's ferocity to attack enemy ships. They usually swim in packs from the same brood, and attack together. » — TOS 24 l.15

> « Death fortresses are rare vessels, the preserve of eccentrics who choose to take to the waves in a howdah mounted on the back of a sea dragon. The howdah is a large, crenellated construction with towers, armed with three reaper bolt throwers, facing to port, starboard, and aft. Some death fortresses are the homes of lone wolf beastmasters, sorceresses, or nobles with wanderlust. If the sea dragon is killed, the howdah sinks with its body. » — TOS 24 l.19

> « Harbingers are small vessels pulled by a juvenile helldrake, like a large chariot. The boat itself is covered against the elements, better suited to the nobles and beastmasters who use them as personal transport. Harbingers are primarily used to travel between vessels in a fleet or for their owners to make landings. » — TOS 24 l.23

| Scourgerunner | 15 | 26 | Exotic | 2 A | 50 | 18 | M | TOS 24 l.29 |
|---|---|---|---|---|---|---|---|---|
| Cold One Chariot | 20 | 30 | Scarce | 2 A | 60 | 20 | M+1 | TOS 24 l.30 |

Les règles qui jouent ces chars : [`chars.md`](chars.md#véhicules-et-profil-dun-char).

| Ravenship | 65 | 10 (18) | 4 (30) | + 1 SL | 50 | 75 | 180 | 350 | Armoured, Flying Jib | TOS 24 l.36 |
|---|---|---|---|---|---|---|---|---|---|---|
| Storm Barque | 80 | 11 (35) | – | – | 60 | 75 | 210 | 450 | Armoured, Flying Jib | TOS 24 l.37 |
| Wrackhold | 35 | 8 (20) | 4 (20) | – | 40 | 65 | 150 | 450 | – | TOS 24 l.38 |
| Tidescourge | 3 | 4 (2) | 3 (2) | + 1 SL | 15 | 35 | 25 | 120 | – | TOS 24 l.39 |

| Doomreaver | 10 | 6 (2) | + 2 SL | 30 | 60 | 100 | 300 | Captive Beast | TOS 24 l.45 |
|---|---|---|---|---|---|---|---|---|---|
| Death Fortress | 20 | 6 (2) | – | 50 | 60 | 200 | 600 | Armoured, Captive Beast | TOS 24 l.46 |
| Harbinger | 2 | 4 (1) | + 2 SL | 15 | 30 | 40 | 80 | Captive Beast | TOS 24 l.47 |

---

## Armes et reliques des Nains — DPG 24 à 26

**Source :** DPG 24 l.9, DPG 24 l.11, DPG 24 l.15, DPG 24 l.17, DPG 24 l.19, DPG 24 l.25-27, DPG 25 l.11, DPG 25 l.41, DPG 25 l.64, DPG 26 l.5, DPG 26 l.11-12, DPG 26 l.19, DPG 26 l.21, DPG 26 l.23, DPG 26 l.29, DPG 26 l.31-37

### Règle

#### Les armes des Nains › Avec ce livre

- **Ses armes remplacent** celles des *Archives de l'Empire*. (DPG 25 l.11)
- **Une arquebuse ou un pistolet nain** ne connaît d'Incident de tir que sur 00. (DPG 25 l.64)
- **12 balles et leur poudre** coûtent 3/3, 12 carreaux 5/–. Leurs effets sont déjà dans le profil de l'arme. (DPG 25 l.41)
- **12 tirs de feu-drac** coûtent 1 CO, Rare. Tu peux aussi les préparer pendant une Activité. (DPG 25 l.41)

#### Les armes des Nains › Leurs Atouts

- ***Arme d'équipe*** : il faut autant de servants que son Indice, avec la bonne Compétence de Projectiles. Un seul tire par Round, les autres rechargent ou la déplacent. (DPG 24 l.9)
- **S'il manque un servant**, la Recharge double. S'il en manque 2, l'arme devient *Imprécise*. S'il en manque 3, *Dangereuse*. (DPG 24 l.11)
- **Elle avait déjà ce Défaut ?** −10 pour tirer, à chaque fois. (DPG 24 l.11)
- **Un Incident de tir** blesse tous les servants, chacun à un endroit au hasard. (DPG 24 l.9)
- ***Salve*** : tu tires autant de coups que tu veux, dans la limite de l'Indice. Chaque coup après le premier ajoute −10 : −10 au deuxième, −20 au troisième. (DPG 24 l.15)
- **Recharger une *Salve*** : les DR de Recharge rendent un seul coup. (DPG 24 l.17)
- **Une *Salve* qui a un Incident de tir sur 00** touche son équipe autant de fois qu'il reste de coups, au moins une. (DPG 24 l.19)
- ***Tir de zone*** : à bout portant, une seule cible, et l'Indice s'ajoute aux Dégâts. (DPG 24 l.25)
- **De courte à longue portée** : la cible, et autant d'autres que l'Indice, à moins de ce nombre de mètres les unes des autres. (DPG 24 l.26)
- **À portée extrême** : pareil, mais l'Indice se retire des Dégâts. (DPG 24 l.27)

#### Les reliques des Nains › Le pavois

**Deux porteurs, et toi debout dessus.** Aucun clan ne vend le sien ; il vaut 15 CO et pèse 4. (DPG 26 l.11, DPG 26 l.5, DPG 26 l.19)

- **Ils comptent comme ta monture**, de Taille Grande. (DPG 26 l.21)
- **Chevaucher** ne les fait ni courir plus vite, ni sauter. Il sert à garder l'équilibre, si l'un d'eux est *Empêtré* par exemple. (DPG 26 l.21)
- **Le poids** : ils se partagent le tien, 10 en général, celui de ton équipement et celui du pavois. (DPG 26 l.19)
- **Ses runes** d'armure, de talisman ou de protection servent à vous trois. (DPG 26 l.23)
- **Le prestige** : le MJ peut t'accorder un bonus en Commandement, en Perception ou ailleurs. (DPG 26 l.23)

#### Les reliques des Nains › La pierre de serment

**Pose-la et monte dessus**, à la place de ton Mouvement. Tant que tu y es debout : (DPG 26 l.31)

- **+20** contre tout ce qui te ferait bouger, l'État *Brisé* compris. (DPG 26 l.33)
- **Ni le nombre, ni une attaque de côté ou dans le dos** ne donnent de bonus contre toi. (DPG 26 l.34)
- **−20 en Esquive.** (DPG 26 l.35)
- **L'abandonner à l'ennemi** est une honte. Beaucoup prêtent alors le serment des Tueurs. (DPG 26 l.29)
- **Elle vaut 25 CO** et pèse 3. Elle porte des runes de talisman ou de protection. (DPG 26 l.12, DPG 26 l.37)

### Preuves

> « For this weapon to operate optimally, it must be crewed by the number of characters equal to its Rating, all with the relevant Ranged skill (e.g. a *Crewed (3)* weapon requires 3 trained crew to operate efficiently). Only one crewmember can fire the weapon each Round, but additional crew can move or reload the weapon in their Turn. Misfires (**WFRP Core Rulebook**) damage all characters crewing the weapon, to a random hit location instead of the Primary Arm. » — DPG 24 l.9

> « A *Crewed* weapon with insufficient crew doubles its *Reload* Rating. In addition, the weapon gains the *Imprecise* Flaw if it is short 2 or more crew, and the *Dangerous* Flaw if it is short 3 or more crew. If this effect would duplicate Flaws the weapon already has, it inflicts −10 on Ranged Tests per duplicated Flaw. » — DPG 24 l.11

> « A *Salvo* weapon can be fired a number of times equal to its Rating before it needs to be reloaded. When shooting a *Salvo* weapon, you can choose to fire a single shot (reducing Salvo by 1), or a batch of missiles (reducing *Salvo* by the number of shots fired). Each missile fired after the first suffers a cumulative −10 on its Ranged Test (−10 for the second shot, −20 for the third shot, etc.). » — DPG 24 l.15

> « The *Reload* Rating of a *Salvo* weapon indicates the SLs required to increase its *Salvo* by 1. A weapon's *Salvo* Rating cannot exceed the number listed in its profile. » — DPG 24 l.17

> « If a Dwarf *Salvo* weapon Misfires (**WFRP Core Rulebook**) on a roll of 00, the crew suffers a number of hits equal to the weapon's remaining *Salvo* Rating (minimum 1). » — DPG 24 l.19

> « **Point Blank**: The shot targets a single individual. Add (Rating) to the weapon's Damage. » — DPG 24 l.25

> « **Short Range to Long Range**: The shot targets a single individual, and also the next (Rating) closest visible creatures. No two targets may be more than (Rating) yards apart. » — DPG 24 l.26

> « **Extreme Range**: As for Short to Long Range but reduce the weapon's Damage by (Rating). » — DPG 24 l.27

> « The weapons listed in this chapter supersede the Dwarf weapons previously published in **Archives of the Empire Volume I**. If you have access to both books, use the weapons printed here — they will better integrate with the new Careers and Talents included in this book. » — DPG 25 l.11

> « For ease of use, the effects that ammunition have on the Range, Damage, Qualities, and Flaws of ranged weapons have been included in the weapon profiles listed in this chapter. When replacing spent ammunition for personal weapons, Dwarfs can buy 12 bullets and powder for 3/3, and 12 crossbow bolts for 5/- (both have Common Availability). 12 shots of Drakefire can either be purchased for 1GC (Rare Availability), or concocted as an Endeavour. » — DPG 25 l.41

> « \*Despite being a Blackpowder weapon, this weapon is sufficiently reliable that it only Misfires (**WFRP Core Rulebook**) on a roll of 00. \*\*In addition to inflicting Damage, this weapon inflicts the *Ablaze* Condition on affected targets. \*\*\*Trollhammer Torpedoes are an alternative ammunition option for use with a Drakegun. » — DPG 25 l.64

> « The following Trappings are rare treasures of the Dwarfs — few in number, and seldom used in battle, except by the most respected warriors. No Dwarf clan would ever willingly sell these heirlooms, though prices have been included for each, as a demonstration of their value in strictly material terms. » — DPG 26 l.5

| Shield Platform | 15 GC | 4 | n/a | DPG 26 l.11 |
|---|---|---|---|---|
| Oathstone | 25 GC | 3 | n/a | DPG 26 l.12 |

> « A Shield Platform requires three Characters to be effective — two bearers, of similar height, to carry the platform, and one rider to stand upon it. When determining if they are Overburdened (**WFRP Core Rulebook**), the bearers must split the Encumbrance of the rider (typically 10 Enc), their Trappings, and the Shield Platform itself (Enc 4) between them, in addition to the Encumbrance of their own Trappings. Consequently, Shield Platforms are usually borne by the strongest of a Dwarf Lord's warriors, and even they rarely have the luxury of an arm free to defend themselves. » — DPG 26 l.19

> « Whilst atop the Shield Platform, the two bearers count as the rider's mount per the rules for Mounted Combat (**WFRP Core Rulebook**), with the mount counting as Large Size. Unlike normal steeds, the rider cannot use the Ride Skill to make their shieldbearers run faster or jump! But Ride Skill Tests may be appropriate when determining if the rider keeps their balance aboard the platform (for example, if a bearer becomes *Entangled*). » — DPG 26 l.21

> « A Shield Platform can be inscribed with Armour, Talismanic, and Protection Runes. When fighting as a unit, both bearers and rider count as carrying those runes, with all corresponding benefits. The inspirational sight of a great warrior borne upon a Shield Platform may provide the rider a bonus to Perception, Leadership, or other Skill Tests, at the GM's discretion. » — DPG 26 l.23

> « Once placed, a warrior vows to stand their ground upon the Oathstone, or die in the attempt. Many suffer the latter fate, and are rewarded for their sacrifice by having the Oathstone placed upon their grave, its power protecting their remains for eternity. In contrast, a warrior who abandons an Oathstone to the enemy has shamed themselves in the eyes of their ancestors, and will commonly take the Slayer Oath to atone. » — DPG 26 l.29

> « In combat, a Character can sacrifice their Move for the Turn to place and stand upon an Oathstone. So long as you remain standing upon an Oathstone: » — DPG 26 l.31

> « You also gain a +20 bonus on any Tests to resist forced movement, including Tests to resist gaining the *Broken* Condition; » — DPG 26 l.33

> « Enemies do not gain bonus attack modifiers for outnumbering you in melee, or for attacking you in the side or rear; » — DPG 26 l.34

> « You suffer a -20 penalty on all Dodge Skill Tests. » — DPG 26 l.35

> « An Oathstone can be inscribed with Talismanic Runes and/or Protection Runes. » — DPG 26 l.37

---
