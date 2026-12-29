# Atlas RAW — Religion (Prières, Bénédictions, Miracles)

> Base de connaissance des **règles WFRP4 (RAW)**, consolidées sur les livres autorisés, à usage d'agent
> (vérifier que le code respecte le RAW). Chaque règle cite `LIVRE NN l.X-Y`
> (NN = préfixe du fichier de chapitre, l = lignes du `.md` source). **Voir aussi** tisse les renvois
> entre règles ; **Implémente** référence l’état calculé du topic dans le rapport pur.
> Conventions d'abréviation : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Scope : règles de Foi (Bienheureux, Bénédictions, Miracles), Points de Péché, Colère des dieux,
> table d100 Colère verbatim, structure des cultes et commandements.  
> **Hors-scope de ce fichier** : catalogue détaillé des bénédictions par culte (→ *catalogue séparé*),
> texte de chaque miracle par culte (→ *catalogue séparé*), commandements culte par culte (→ ch. 26-39).  
> **ZÉRO invention** — tout ce qui n'est pas citable est absent.
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).
- [Dons de Khaine — TOS 29, SWC 04](#dons-de-khaine--tos-29-swc-04)

---

## Sommaire

- [La Foi — qui peut prier ?](#la-foi--qui-peut-prier-)
- [Bénédictions vs Miracles — différence mécanique](#bénédictions-vs-miracles--différence-mécanique)
- [Effectuer une Bénédiction ou un Miracle — procédure](#effectuer-une-bénédiction-ou-un-miracle--procédure)
- [Restrictions communes](#restrictions-communes)
- [Petits soucis — règle optionnelle](#petits-soucis--règle-optionnelle)
- [Degrés de Réussite — bénéfices bonus Bénédictions](#degrés-de-réussite--bénéfices-bonus-bénédictions)
- [Degrés de Réussite — bénéfices bonus Miracles](#degrés-de-réussite--bénéfices-bonus-miracles)
- [Larmes de Shallya — Prière ininterrompue](#larmes-de-shallya--prière-ininterrompue)
- [Manifestations divines — visible vs discret](#manifestations-divines--visible-vs-discret)
- [Points de Péché — définition et accumulation](#points-de-péché--définition-et-accumulation)
- [Péché et Colère Divine — déclenchement](#péché-et-colère-divine--déclenchement)
- [Colère des dieux — déclencheur Maladresse](#colère-des-dieux--déclencheur-maladresse)
- [Table d100 — Colère des dieux (verbatim)](#table-d100--colère-des-dieux-verbatim)
- [Pénitence](#pénitence)
- [Retirer des Points de Péché](#retirer-des-points-de-péché)
- [Petites Prières — règle optionnelle](#petites-prières--règle-optionnelle)
- [Cultes — structure générale (renvoi)](#cultes--structure-générale-renvoi)
- [Commandements — système (renvoi)](#commandements--système-renvoi)
- [Implémente](#implémente)
- [Voir aussi](#voir-aussi)
- [Bilan de fidélité](#bilan-de-fidélité)

- **La Mer des Griffes (MDG)** <!-- MDG-INTEGRATION -->
- **Culte de Manann (MDG)** — commandements universels (renvoi WFJDR p.205), croyances communes (domaine du dieu en mer, conter ses exploits), commandements locaux, plafond de 3 bénédictions de navires par lune (−1d10 Humeur / +1 Point de Péché au-delà).
- **Miracles de Manann (8)** — Apaiser les eaux, Bénédiction de l'albatros (navire incoulable), Bénédiction du marinier (+1 DR Natation/Ramer/Voile), Contre-courants, Malédiction de la mer (+2 Dégâts), Navigation bénie, Repousser une créature marine, Respiration aquatique. + Sel sacré (50 %, 5 usages).
- **Culte de Stromfels (MDG)** — Dieu Requin / Naufrageur, culte = crime capital (Traité elfe 2150 CI) ; 4 commandements (dont contrainte d'avancement Force-d'abord) ; restriction des Talents par le Péché (Invocation ≥2, Béni ≥5) ; Bénédictions identiques à Manann ; pénitences.
- **Miracles de Stromfels (7)** — Faire fi de l'Humeur de Manann (table d10), Flairer le sang (Pistage Facile +40), Lame de fond (IC 15), Mal de mer, Malédiction de la maîtresse cruelle (Calme Complexe −10 / Exténué), Sacrifice à Stromfels (double Indice de Voie d'eau), Vents de tempête. Portées indexées sur la **Force** (≠ Sociabilité).

---

## La Foi — qui peut prier ?

**Sources RAW** : `LDB 40 l.5-10`

### Règle

#### Faire une prière › Qui peut prier

- **Le Talent *Béni*** donne les six Bénédictions de ton dieu. (LDB 10 l.109, LDB 41 l.5)
- **Le Talent *Invocation*** donne ses Miracles, un par un. (LDB 10 l.625, LDB 42 l.5)
- **Un seul dieu** : on ne prend pas deux fois *Béni* ni *Invocation*. (LDB 10 l.109, LDB 10 l.625)
- **Avec *Invocation***, tu ne peux apprendre ni *Magie mineure* ni *Magie des Arcanes*. (LDB 10 l.625)

### Preuves

Deux Talents identifient les « Bienheureux » (terme officiel VF pour les personnages bénis par un dieu) :

| Talent | Capacité |
|---|---|
| **Béni** | Permet d'accorder des **Bénédictions** (manifestations mineures) |
| **Invocation** | Permet de pratiquer des **Miracles** (manifestations majeures) |

> « Un petit nombre de croyants se distingue de leurs pairs en étant, à priori, capables de faire
> appel à l'intervention directe de leur divinité sous forme de Miracles. »
> — LDB 40 l.5

Un personnage Béni obtient les six Bénédictions de son culte (liste par culte `LDB 41 l.29-41`).  
Un personnage avec Invocation peut pratiquer l'un des Miracles de son culte (liste par culte `LDB 42-43`).

---

## Bénédictions vs Miracles — différence mécanique

**Sources RAW** : `LDB 40 l.12-13`, `LDB 41 l.44-47`

### Règle

#### Bénédictions et Miracles › Les 19 Bénédictions

**Portée 6 mètres, 1 cible, 6 Rounds**, sauf si le tableau dit autre chose. (LDB 41 l.52, LDB 41 l.54)

| Bénédiction | Effet |
|---|---|
| *Bataille* | +10 en Capacité de Combat |
| *Chance* | Relance le prochain Test raté, le second jet compte |
| *Charisme* | +10 en Sociabilité |
| *Conscience* | Test de Force Mentale Accessible (+20) pour briser un commandement de ton dieu, ou pas d'Action |
| *Convalescence* | Contact, instantané. Une maladie dure 1 jour de moins, une fois par maladie |
| *Courage* | +10 en Force Mentale |
| *Droiture* | L'arme devient Magique |
| *Finesse* | +10 en Dextérité |
| *Grâce* | +10 en Agilité |
| *Guérison* | Contact, instantané. +1 Blessure |
| *La Chasse* | +10 en Capacité de Tir |
| *Protection* | Pour l'attaquer, il faut réussir un Test de Force Mentale Accessible (+20) |
| *Puissance* | +10 en Force |
| *Sagesse* | +10 en Intelligence |
| *Sauvagerie* | Aux Blessures critiques infligées ensuite, deux jets, garde le meilleur |
| *Souffle* | Plus besoin de respirer |
| *Ténacité* | Instantané. Retire 1 État |
| *Vigueur* | +10 en Endurance |
| *Vivacité* | +10 en Initiative |

(LDB 41 l.50-210)

#### Bénédictions et Miracles › Apprendre des Miracles

**Avec *Invocation*, tu choisis un Miracle de ton dieu.** Chaque nouveau coûte **100 PX par Miracle que tu connais déjà** : 300 PX si tu en connais 3. (LDB 10 l.625)

**Oublier *Invocation*** coûte 100 PX. Tu perds tous tes Miracles et ton dieu t'en veut beaucoup. (LDB 10 l.625)

### Preuves

| Aspect | Bénédictions | Miracles |
|---|---|---|
| Talent requis | Béni | Invocation |
| Visibilité | Subtiles, imperceptibles (chance aux yeux de qui ne possède pas Visions sacrées) | Manifestes, toujours accompagnées de signes sacrés visibles |
| Test | Prière Intermédiaire (+0) | Prière Intermédiaire (+0) |
| Compétence | Prière (Sociabilité) | Prière (Sociabilité) |
| NI requis | Non (succès simple suffit) | Non (succès simple suffit) |
| Contre-sort possible | Non (LDB 46 l.154 : ne cible pas) | Non (idem) |

Les Bénédictions restent généralement discrètes : seuls ceux qui possèdent le Talent **Visions sacrées** les perçoivent distinctement.

---

## Effectuer une Bénédiction ou un Miracle — procédure

**Sources RAW** : `LDB 40 l.12-13`

### Règle

#### Faire une prière › Le Test de Prière

1. **Prie à voix haute** : fais un Test de Prière Intermédiaire (+0). (LDB 40 l.13)
2. **Réussi**, la Bénédiction ou le Miracle prend effet. (LDB 40 l.13)
3. **Raté**, ton dieu n'écoute pas. (LDB 40 l.13)
4. **Sur une Maladresse**, tu subis la Colère des dieux. (LDB 40 l.13)

**Regarde aussi le dé des unités.** S'il est inférieur ou égal à tes Points de Péché, tu subis la Colère des dieux, même si le Test est réussi. (LDB 40 l.36)

### Preuves

> « Pour proférer une Bénédiction ou un Miracle, effectuez un Test de **Prière Intermédiaire (+0)**. Sur un succès, votre Bénédiction, ou votre Miracle, se manifeste selon les règles, et un DR élevé vous donnera des effets bonus. Sur un échec, les mots sont prononcés, mais votre dieu, pour quelque raison que ce soit, refuse de les entendre. Si vous faites une Maladresse au Test de Prière, vous avez offensé votre dieu et vous devez effectuer un lancer sur le tableau de la Colère des dieux. »

**Compétence** : Prière → valeur = Sociabilité (ou bonus de Sociabilité selon la formule de compétence). `LDB 12 l.X` (Compétences avancées) + règle de défaut `LDB 40 l.101-101`.

**Parler est obligatoire** : la Prière doit être entonnée (parlée ou chantée) avec conviction. Un MJ peut imposer une Difficulté plus élevée si la Prière est murmurée ou sans conviction. `LDB 40 l.39-42` (Règle optionnelle « Prêchez, ma sœur ! »).

---

## Restrictions communes

**Sources RAW** : `LDB 40 l.16-19`

### Règle

#### Faire une prière › Les limites

- **Il faut pouvoir parler.** (LDB 40 l.17)
- **Une prière à la fois :** attends qu'elle prenne fin avant de refaire la même. (LDB 40 l.17)
- **Pas de cumul :** deux personnes qui font la même prière sur la même cible n'ajoutent rien. (LDB 40 l.19)
- **Prier tout bas ou sans conviction** peut rendre le Test plus difficile, au choix du MJ. (LDB 40 l.40, LDB 40 l.42) <!-- option: Prier haut et fort -->

### Preuves

1. **Parole requise** : le personnage doit pouvoir s'exprimer pour entonner le rite.
2. **Une instance par Prière** : chaque Bénédiction/Miracle ne peut être actif qu'une seule fois simultanément par lanceur. Il faut attendre la fin d'une Prière avant de la relancer.
3. **Pas de cumul d'instances** : deux invocations de la même Prière par deux personnes différentes ne se cumulent pas (ex. deux Bénédictions de Finesse donnent toujours +10 en Dextérité, pas +20). `LDB 40 l.19`

---

## Petits soucis — règle optionnelle

**Sources RAW** : `LDB 41 l.15-17`

### Règle

#### Faire une prière › Prier trop souvent <!-- option: Prier trop souvent -->

Répéter une prière dans la même scène, sur la même blessure ou sur la même cible peut agacer ton dieu : **1 à 3 Points de Péché** et la Colère des dieux, au choix du MJ. (LDB 41 l.17)

### Preuves

> « Les dieux s'irritent quand les Bienheureux abusent de leurs privilèges. Si le MJ le souhaite, des utilisations multiples de Bénédictions ou de Miracles dans une même scène, sur une même blessure, sur une cible identique ou dans une situation similaire peut provoquer la Colère des dieux, et entraîner l'attribution de Points de Péché, en général entre 1 et 3. »
> — LDB 41 l.17

Arbitrage utilisateur du 25 novembre 2026 (#5056) : « 1 Péché dès la 2e sur la cible ». Dès la 2e fois dans la rencontre, la même Prière réussie sur la même cible donne au lanceur le Péché de la règle optionnelle `priere-repetee-peche` (défaut 1, de 0 à 3) ; la Colère suit la règle du Péché (`LDB 40 l.36`). La rencontre court d'une entrée en combat à la suivante (#4863, [`equipement.md`](equipement.md#effets)).

**Implémente :** [État calculé](../implemente.generated.md#4ereligionpetits-soucis-regle-optionnelle)

---

## Degrés de Réussite — bénéfices bonus Bénédictions

**Sources RAW** : `LDB 41 l.20-27`

### Règle

#### Faire une prière › Avec de bons DR

**Une Bénédiction :** par tranche de **+2 DR**, choisis un bonus. Tu peux prendre plusieurs fois le même. (LDB 41 l.21, LDB 41 l.27)

- **Portée :** +6 mètres (LDB 41 l.23)
- **Cible :** +1 (LDB 41 l.23)
- **Durée :** +6 Rounds, sauf si elle est instantanée (LDB 41 l.25, LDB 41 l.27)

### Preuves

Pour chaque **+2 DR** obtenus au Test de Prière sur une Bénédiction, choisir **un** des bénéfices suivants :

| Option | Bonus |
|---|---|
| Portée | +6 mètres |
| Cibles | +1 cible |
| Durée | +6 Rounds |

Une même option peut être choisie plusieurs fois. Si la Durée est « Instantanée », l'option Durée n'est pas disponible.

> Exemple (LDB 41 l.27) : +4 DR sur Bénédiction de Guérison → soigner 3 cibles au contact, ou 2 cibles à 6 m, ou 1 cible à 12 m.

---

## Degrés de Réussite — bénéfices bonus Miracles

**Sources RAW** : `LDB 42 l.7-13`

### Règle

#### Faire une prière › Avec de bons DR

**Un Miracle :** par tranche de **+2 DR**, ajoute une fois sa Portée, ses Cibles ou sa Durée de départ. Une Portée de 50 mètres passe à 100. (LDB 42 l.9)

- **« Vous »** en Portée ou en Cible ne s'augmente jamais, et une Durée instantanée non plus. (LDB 42 l.11)
- **Certains Miracles** offrent un autre bonus, dit dans leur texte. (LDB 42 l.13)

### Preuves

Pour chaque **+2 DR** obtenus au Test de Prière sur un Miracle, ajouter la valeur de portée, durée ou cible **égale à celle indiquée dans la description** du Miracle. Donc un Miracle à portée 50 m gagne +50 m par +2 DR.

- **Portée/Cible « Vous »** : ne peut jamais être augmentée.
- **Pas de Durée** : l'option Durée n'apporte rien.
- Certains Miracles ont des bénéfices supplémentaires optionnels indiqués dans leur propre description.

---

## Larmes de Shallya — Prière ininterrompue

**Sources RAW** : `LDB 43 l.93-97`

> « Vous priez pendant 10 – (votre Bonus de Sociabilité) Rounds, et vous guérissez la cible d'1 Blessure Critique. Pour chaque +2 DR, vous pouvez guérir une autre Blessure Critique. Si vos Prières sont interrompues, la cible ne reçoit aucun bénéfice. » — `LDB 43 l.97`

La guérison (1 Blessure Critique, +1 par +2 DR) suit le Test de Prière ; la durée de Prière (10 − BSoc Rounds) et son interruption sont un temps d'incantation, distinct de la Durée de l'effet.

**Implémente :** [État calculé](../implemente.generated.md#4ereligionlarmes-de-shallya-priere-ininterrompue)

---

## Manifestations divines — visible vs discret

**Sources RAW** : `LDB 41 l.44-47`

### Règle

#### Bénédictions et Miracles › Ce que les autres voient

- **Une Bénédiction** ne se voit pas : on croit à la chance, sauf avec le Talent *Visions sacrées*. (LDB 41 l.46)
- **Un Miracle** saute aux yeux : hurlements de loups pour Ulric, trombes d'eau salée pour Manann. (LDB 41 l.48)

### Preuves

> « Les Bénédictions sont subtiles, imperceptibles à ceux qui ne possèdent pas le Talent Visions sacrées… Par contre, les Miracles se manifestent ouvertement, toujours accompagnés de signes ou de présages sacrés, qui devraient refléter la situation et la divinité pertinente. »

Exemples (non exhaustifs) : hurlements de loups spectraux pour Ulric, trempés d'eau salée pour Manann.

---

## Points de Péché — définition et accumulation

**Sources RAW** : `LDB 40 l.23-31`

### Règle

#### Péché et Colère des dieux › Gagner des Points de Péché

**Chaque commandement brisé** te vaut 1 Point de Péché ou plus. Ils s'ajoutent, sans maximum. (LDB 40 l.25)

| Faute | Points de Péché | Contre un prisonnier, chez Myrmidia |
|---|---|---|
| Légère | 1 | Lui refuser de l'eau |
| Grave | 2 | Le battre |
| Impardonnable | 3 ou plus | Le torturer ou le tuer |

(LDB 40 l.29)

**Le MJ peut prévenir** le joueur avant sa faute. (LDB 40 l.31)

### Preuves

Les Points de Péché représentent la disgrâce d'un Bienheureux aux yeux de son dieu.

- **Gain** : le MJ octroie 1 Point de Péché ou plus chaque fois que le personnage viole un commandement de son dieu.
- **Proportionnalité** : de 1 à 3 Points selon la gravité de l'infraction. Le MJ doit considérer l'ampleur de l'infraction.
  - Exemple (Myrmidia) : refuser de l'eau à un prisonnier = 1 Péché ; le battre = 2 Péchés ; le torturer/tuer = 3+ Péchés minimum.
- **Pas de maximum** : le total de Points de Péché est illimité.
- **Persistés** sur `Combatant.sinPoints` (entier ≥ 0).

> « Si vous violez n'importe lequel des commandements de votre dieu, le MJ vous octroiera un Point de Péché ou plus. »
> — LDB 40 l.25

---

## Péché et Colère Divine — déclenchement

**Sources RAW** : `LDB 40 l.35-36`

### Règle

#### Péché et Colère des dieux › Colère des dieux

**Tu tires sur ce tableau** sur une Maladresse au Test de Prière, ou quand son dé des unités est inférieur ou égal à tes Points de Péché. Le MJ peut aussi s'en servir quand tu insultes un dieu. (LDB 40 l.46)

1. **Lance 1d100**, +10 par Point de Péché. (LDB 40 l.46)
2. **Applique le résultat.** (LDB 40 l.46)
3. **Retire 1 Point de Péché.** (LDB 40 l.46)

### Preuves

> « Chaque fois que vous effectuez un Test de Prière, si le dé des unités est inférieur ou égal à votre total actuel de Points de Péché, vous subirez la Colère des dieux, même si le Test de Prière est réussi. »

Règles précises :
- Ne s'applique que si le personnage **a péché** (sinPoints > 0). À 0 Points de Péché, aucun déclenchement automatique.
- Le **dé des unités** du jet d100 est comparé au total de Péché. Un résultat 00 compte comme unité = 0.
- Se cumule avec la Maladresse : une Maladresse déclenche la Colère des dieux **indépendamment** du Péché.
- « Chaque fois » : tout Test de Prière, incantation, scène, Activité ou acte de pénitence, est lu une fois, à son dénouement.

**Implémente :** [État calculé](../implemente.generated.md#4ereligionpeche-et-colere-divine-declenchement)

---

## Colère des dieux — déclencheur Maladresse

**Sources RAW** : `LDB 40 l.12-13`, `LDB 40 l.46`

La Colère des dieux est déclenchée par **deux chemins distincts** :
1. **Maladresse** (double raté) au Test de Prière — toujours, indépendamment du Péché.
2. **Péché actif** — dé des unités ≤ sinPoints, même sur un Test réussi.

Le MJ peut aussi utiliser la table ou y piocher des résultats chaque fois qu'un personnage insulte un dieu. `LDB 40 l.46`

**Modificateur au jet de Colère** : ajouter **+10 par Point de Péché** au jet d100 sur le tableau. `LDB 40 l.46`

**Après le jet** : réduire les Points de Péché de 1 (minimum 0). `LDB 40 l.46`

**Implémente :** [État calculé](../implemente.generated.md#4ereligioncolere-des-dieux-declencheur-maladresse)

---

## Table d100 — Colère des dieux (verbatim)

**Sources RAW** : `LDB 40 l.52-101`

### Règle

#### Péché et Colère des dieux › Colère des dieux

« Péché » est le nombre de tes Points de Péché. (LDB 40 l.46)

| 1d100 | Colère des dieux |
|---|---|
| 01–05 | **Visions sacrées.** Test de Résistance Accessible (+20) ou 1 *Sonné*. |
| 06–10 | **Pense à tes actes.** Pendant 1 semaine, tes Tests de Prière réussis ne dépassent pas 0 DR. |
| 11–15 | **Écoute mes leçons.** −10 en Prière pendant 1d10 + Péché Rounds. |
| 16–20 | **Prouve ta dévotion.** *À Terre*, jusqu'à un Test de Prière Accessible (+20) réussi. |
| 21–25 | **Tu abuses de ma patience.** Pas de Test de Prière pendant 1d10 Rounds. |
| 26–30 | **Tu ne comprends pas ma volonté.** −10 aux Compétences liées à ton dieu, au choix du MJ, pendant 1d10 + Péché heures. |
| 31–35 | **Ton manque de foi m'attriste.** Pas de Test de Prière pendant 1d10 + Péché Rounds. |
| 36–40 | **Partage ma douleur.** 1 + Péché Blessures, sans compter l'Endurance ni les PA. Test de Résistance Accessible (+20) ou 1 *Sonné*. |
| 41–45 | **Ta cause est indigne.** Tes cibles sont *À Terre*. Pendant 1d10 + Péché jours, toute prière à ton dieu échoue sur elles. |
| 46–50 | **Cesse ton babil.** Pas de Test de Prière pendant 2d10 + Péché Rounds. |
| 51–55 | **Sens ma colère.** 1d10 + Péché Blessures. Test de Résistance Intermédiaire (+0) ou 1 *Sonné*. |
| 56–60 | **Je ne t'aiderai pas.** −10 à une Compétence liée à ton dieu, au choix du MJ, pendant 1d10 + Péché jours. |
| 61–65 | **Blessures divines.** 1 + Péché *Hémorragique*. |
| 66–70 | **Frappé de cécité.** *À Terre* et 1 + Péché *Aveuglé*. Seul un Test de Prière Intermédiaire (+0) réussi en retire, 1 + DR à la fois. |
| 71–75 | **Que vas-tu sacrifier ?** 1d10 + Péché Blessures, sans compter l'Endurance ni les PA. Test de Résistance Complexe (-10) ou 1 *Sonné*. |
| 76–80 | **Tu as péché contre moi.** Pendant 1d10 + Péché Rounds, ton Action est un Test de Prière. |
| 81–87 | **Purge la chair.** 2d10 + Péché Blessures, sans compter l'Endurance ni les PA. Test de Résistance Difficile (-20) ou 1 *Sonné* ; à −4 DR ou pire, *Inconscient* au moins 1d10 Rounds. |
| 88 | **Interférence démoniaque.** 1d10 démons inférieurs apparaissent à 2d10 mètres et attaquent les plus proches. |
| 89–95 | **Redoute ma colère.** 1 + Péché *Brisé*. |
| 96–100 | **Fais pénitence.** Tu dois faire une Pénitence. |
| 101–105 | **Châtiment.** 0 Blessure, puis *Inconscient* jusqu'à récupérer 1 Blessure. |
| 106–110 | **Ne prends pas mon nom en vain.** Tu perds *Béni* et *Invocation* pendant 1d10 + Péché jours. |
| 111–115 | **Ne te fie pas à tes vanités.** Toutes tes Possessions disparaissent. Chaque Pénitence te rend un objet magique, si tu en avais. |
| 116–120 | **Tu abuses de ma miséricorde.** Tu perds *Béni* et *Invocation* pendant 2d10 + Péché jours. |
| 121–125 | **Contemple ta cruauté.** Des visions de tes échecs te laissent un trouble psychologique durable, à choisir avec le MJ. |
| 126–130 | **Tonnerre et foudre.** 0 Blessure et 1 *En flammes*. |
| 131–135 | **Souffre comme je souffre.** 1 + Péché *Hémorragique* chaque matin, jusqu'à une Pénitence faite. |
| 136–140 | **Excommunication.** Tu perds *Béni* et *Invocation*. Une première Pénitence rend *Béni*, une seconde *Invocation*. Les fidèles de ton dieu le savent : tes Tests avec eux sont Très Difficiles (-30), sans bonus possible. |
| 141–145 | **Prouve ta valeur.** Un Serviteur divin apparaît à 1d100 mètres et attaque, s'interpose ou te sermonne, selon le dieu. |
| 146–150 | **Je te rejette.** Tu perds pour toujours *Béni*, *Invocation* et toutes tes Augmentations de Prière. Les fidèles de ton dieu le savent : tes Tests avec eux sont Très Difficiles (-30), sans bonus possible. |
| 151+ | **Appelé à rendre des comptes.** Ton dieu te juge et tu ne reviens pas. Un Point de Destin te ramène, au moment choisi par le MJ, et tu subis « Je te rejette ». |

(LDB 40 l.54-89)

### Preuves

> Modificateur au jet : +10 par Point de Péché accumulé.  
> Après résolution : réduire Points de Péché de 1 (min 0).

| Pourcentage | Résultat |
|---|---|
| 01–05 | **Visions sacrées** : les visions de votre dieu tourmentent vos sens. Effectuez un Test de *Résistance Accessible (+20)*. Sur un échec, gagnez 1 État *Sonné*. Le MJ détermine ce qu'impliquent les visions. |
| 06–10 | **Pensez à vos actes** : tout Test de Prière réussi ne peut pas obtenir plus de 0 DR pour la semaine suivante. |
| 11–15 | **Tenez compte de mes enseignements** : vous subissez une pénalité de −10 à votre Compétence Prière pour les 1d10 + (Points de Péché) prochains Rounds. |
| 16–20 | **Prouvez votre dévotion** : gagnez l'État *À Terre*. Cet État ne peut être retiré jusqu'à ce que vous obteniez un succès sur un Test de *Prière Accessible (+20)*. |
| 21–25 | **Vous abusez de ma patience** : vous ne pouvez pas effectuer de Tests de Prière pendant 1d10 Rounds. |
| 26–30 | **Vous ne comprenez pas ma volonté** : vous subissez une pénalité de −10 à toutes les Compétences associées à votre divinité (déterminées par le MJ) pour les 1d10 + (Points de Péché) prochaines heures. |
| 31–35 | **Je trouve inquiétant votre manque de foi** : vous ne pouvez pas effectuer de Tests de Prière pendant 1d10 + (Points de Péché) en Rounds. |
| 36–40 | **Partagez ma douleur** : vous subissez 1 + (Points de Péché) Blessures, qui ignorent le Bonus d'Endurance et les PA. Effectuez également un Test de *Résistance Accessible (+20)*. Sur un échec, gagnez 1 État *Sonné*. |
| 41–45 | **Votre cause est indigne** : vos cibles gagnent l'État *À Terre*. Elles ne pourront plus être l'objet d'aucune Bénédiction ou Miracle de votre divinité, qui échouent automatiquement pendant les 1d10 + (Points de Péché) prochains jours. |
| 46–50 | **Cessez vos babillages** : vous ne pouvez pas effectuer de Tests de Prière pendant les 2d10 + (Points de Péché) prochains Rounds. |
| 51–55 | **Ressentez ma colère** : vous subissez 1d10 + (Points de Péché) Blessures. Effectuez aussi un Test de *Résistance Intermédiaire (+0)*. Sur un échec, vous gagnez 1 État *Sonné*. |
| 56–60 | **Je ne vous aiderai pas** : vous subissez une pénalité de −10 à une Compétence associée à votre divinité (déterminée par le MJ) pour les 1d10 + (Points de Péché) prochains jours. |
| 61–65 | **Blessures divines** : gagnez 1 + (Points de Péché) États *Hémorragique*. |
| 66–70 | **Frappé de cécité** : gagnez l'État *À Terre*. Gagnez 1 + (Points de Péché) État *Aveuglé*, qui peuvent uniquement être retirés en réussissant un Test de *Prière Intermédiaire (+0)*, qui retire 1 + DR État *Aveuglé*. |
| 71–75 | **Qu'allez-vous sacrifier ?** : vous subissez 1d10 + (Points de Péché) Blessures, ignorant le Bonus d'Endurance et les PA. Effectuez aussi un Test de *Résistance Complexe (−10)*. Sur un échec, vous gagnez 1 État *Sonné*. |
| 76–80 | **Vous avez péché contre moi** : votre dieu est extrêmement contrarié et vous oblige à effectuer des Tests de Prière pour votre Action pendant les 1d10 + (Points de Péché) prochains Rounds comme pénitence. |
| 81–87 | **Purifier la chair** : vous subissez 2d10 + (Points de Péché) Blessures, qui ignorent le Bonus d'Endurance et les PA. Effectuez aussi un Test de *Résistance Difficile (−20)*. Sur un échec, vous gagnez 1 État *Sonné*. Si vous échouez avec −4 DR ou moins, gagnez 1 État *Inconscient* qui dure un minimum de 1d10 Rounds. |
| 88 | **Interférences démoniaques** : les Dieux Sombres répondent à votre demande à la place de votre divinité. 1d10 démons inférieurs apparaissent à 2d10 mètres de votre position, et attaquent les cibles les plus proches. |
| 89–95 | **Redoutez ma colère** : gagnez 1 + (Points de Péché) États *Brisé*. |
| 96–100 | **Faites pénitence** : vous devez faire Pénitence. |
| 101–105 | **Châtiment** : votre total de Points de Blessures est réduit à 0 (si ce n'est pas déjà le cas) puis vous gagnez 1 État *Inconscient*, qui ne peut pas être retiré jusqu'à ce que vous récupériez au moins 1 Point de Blessure. |
| 106–110 | **Ne prononcez pas mon nom en vain** : vous perdez les Talents *Béni* et *Invocation* pour les 1d10 + (Points de Péché) prochains jours. |
| 111–115 | **Ne vous attachez pas aux futilités** : toutes vos Possessions vous sont ôtées, vous laissant nu. Pour chaque Pénitence achevée, vous récupérerez un Objet magique, si vous en aviez. |
| 116–120 | **Vous abusez de ma miséricorde** : vous perdez les Talents *Béni* et *Invocation* pour les 2d10 + (Points de Péché) prochains jours. |
| 121–125 | **Contemplez votre cruauté** : vous subissez des visions insupportables de tous vos échecs, ce qui semble durer une éternité, mais s'arrête en un instant. Discutez avec votre MJ pour déterminer un Trait Psychologique personnalisé reflétant la façon dont votre Personnage fait face à cette expérience traumatique. |
| 126–130 | **Tonnerre et foudre** : votre dieu vous foudroie. Vous êtes réduit à 0 Point de Blessure (si vous ne l'étiez pas déjà) et gagnez l'État *Enflammé*. |
| 131–135 | **Souffrez comme je souffre** : vous gagnez 1 + (Points de Péché) États *Hémorragique* chaque matin, jusqu'à ce que vous ayez effectué une Pénitence. |
| 136–140 | **Excommunication** : vous perdez les Talents *Invocation* et *Béni* jusqu'à ce que vous ayez effectué 2 Pénitences ; la première restitue le Talent *Béni*, et la seconde le Talent *Invocation*. Tous les fidèles de votre dieu sont automatiquement informés de votre état ; tous les Tests pour interagir avec eux sont automatiquement *Très Difficile (−30)*, et ne peuvent être modifiés positivement. |
| 141–145 | **Prouvez votre valeur** : un Serviteur de votre divinité apparaît à 1d100 mètres et attaque, intervient, réprime ou agit d'une façon similaire selon la nature du dieu offensé. |
| 146–150 | **Je te chasse** : votre dieu vous abandonne. Vous perdez les Talents *Béni* et *Invocation* de façon permanente, et toutes les Améliorations de Prière. De plus, tous les fidèles de votre dieu sont automatiquement informés de votre situation : tous les Tests pour interagir avec eux sont automatiquement *Très difficile (−30)*, et ne peuvent être modifiés positivement. |
| 151+ | **Appelé à rendre des comptes** : vous êtes convoqué devant votre dieu pour affronter le jugement dernier. À moins que vous n'ayez des Points de Destin, vous ne reviendrez jamais. Si vous dépensez un Point de Destin, vous êtes renvoyé à un moment choisi par le MJ, et vous subissez également les effets de *Je te chasse* (ci-dessus). |

**Note d'implémentation** : l'entrée 81–87 possède un palier d'échec aggravé (−4 DR ou moins → État *Inconscient*), porté par le palier `test.onFailHard` de la rangée `colere-purifier-la-chair` (`src/data/miscast.json`). `LDB 40 l.93-95`.

---

## Pénitence

**Sources RAW** : `LDB 40 l.98-100`

### Règle

#### Péché et Colère des dieux › Pénitence

**Le MJ choisit une Pénitence à la mesure de la faute**, ou te laisse la choisir. Si tu n'es pas assez repentant, d'autres châtiments suivent. Chaque dieu a les siennes. (LDB 40 l.100)

**Tu l'apprends** par une vision, une inspiration ou, très rarement, ton dieu lui-même. Sinon, par un membre de ton culte ou par un Serviteur divin. (LDB 40 l.100)

#### Péché et Colère des dieux › Serviteurs divins

**Un Serviteur divin** sert un dieu comme un démon sert le Chaos. Il ressemble à un animal, loup blanc pour Ulric ou aigle doré pour Myrmidia, ou à un fidèle mort, comme un prêtre légendaire. Pour son profil, le MJ modifie un animal, un humain ou un démon. (LDB 40 l.96)

### Preuves

Certaines entrées de la Colère des dieux exigent une Pénitence. Le MJ détermine une pénitence appropriée à la faute (ou laisse le joueur proposer, avec châtiment supplémentaire si non repentant). Des exemples typiques sont listés dans la description de chaque culte. Les Pénitences peuvent se manifester via des visions, de l'inspiration divine, un autre membre du culte, ou un Serviteur divin.

**Ce que le jeu reconnaît** — les actes jouables, au champ `penitences` du dieu (`src/data/gods.json`) ; un aspect a ceux de son dieu :

| Dieu | Acte | Réf |
|---|---|---|
| Manann | Test de Voile ; tuer un adorateur de Stromfels | `LDB 26 l.29` |
| Morr | détruire un mort-vivant ou un nécromancien | `LDB 27 l.39` |
| Myrmidia | Test de Commandement ; tuer un serviteur du Chaos | `LDB 28 l.35` |
| Ranald | Test de Crochetage ; cambriolage | `LDB 29 l.37` |
| Rhya | Test de Guérison ; Test de Soin aux animaux | `LDB 30 l.35` |
| Shallya | Test de Guérison | `LDB 31 l.33` |
| Sigmar | tuer un serviteur du Chaos | `LDB 32 l.23` |
| Taal | tuer un mutant ; Test d'Escalade | `LDB 33 l.41` |
| Ulric | tuer un homme-bête, un hors-la-loi ou un monstre | `LDB 34 l.37` |
| Verena | rechercher un savoir perdu | `LDB 35 l.29` |
| Solkan | tuer un serviteur du Chaos | `ADE3 44 l.5` |
| Vieille Foi | Test de Survie en extérieur | `ADE3 51 l.5` |
| Handrich, Stromfels, Evawn, Mabyn, Ringil, déesse-araignée | un acte de leur domaine (maison) | — |
| Tout dieu qui a des Bénis | l'Activité *Don à son culte* (règle `actes-de-foi`) | `LDB 40 l.50` |

- **Une fois par semaine** pour le culte entier, tous actes confondus (maison).
- **Pénitence due** : l'acte l'achève d'office, sans Test (`LDB 40 l.100`). Il avance d'un cran toutes les rangées de Colère qui en attendent.
- **Aucune Pénitence due, mais un Péché** : l'acte offre le Test d'absolution de l'Activité Pénitence (`ACE 12 l.15`), 1 Point de Péché, 2 dès +4 DR. Accepter prend la semaine, réussi ou non ; refuser ne coûte rien. `LDB 40 l.50`
- L'Activité Pénitence réussie achève aussi une Pénitence due. `ACE 12 l.15`
- Cadences, en donnée (règle `actes-de-foi`, maison) : un commandement enfreint pèse une fois par jour, les pénitences d'un culte valent une fois par semaine. `LDB 40 l.29`, `LDB 40 l.100`
- Rangées levées par des Pénitences : 96–100 (un Point de Péché de plus par semaine due, maison), 111–115, 131–135, 136–140. `LDB 40 l.78-86`
- Chaque châtiment dû coexiste avec les autres, la même rangée deux fois comprise. `LDB 40 l.78-86`
- Rangées levées par un Test de Prière : 16–20 (Accessible), 66–70 (Intermédiaire). Le Test se rejoue à la fin de chaque Round, en combat et hors combat, sans coûter d'Action. `LDB 40 l.59`, `LDB 40 l.71`
- Rangée 88 : la sorte des démons inférieurs se tire au dé (table `demons-inferieurs`, maison). `LDB 40 l.76`
- Rangée 121–125 : le joueur choisit son Trait Psychologique parmi six (maison) ; l'IA le tire. `LDB 40 l.83`
- Rangée 151+ : les effets de 146–150, puis la mort, que seul un Point de Destin évite. `LDB 40 l.89`
- Les fidèles du dieu, pour les −30 de 136–140 et de 146–150 : les Groupes que ce dieu est seul à accorder, et l'interlocuteur qui sert ce dieu ou l'un de ses aspects. `LDB 40 l.86`, `LDB 40 l.88`

**Serviteurs divins** : séides surnaturels du dieu dans le royaume matériel, prenant l'apparence d'un animal préféré ou d'un dévot défunt. Construits avec les règles du bestiaire (ch. 12). `LDB 40 l.94-96` Chaque dieu a le sien au `serviteur` de `gods.json` (maison), Magique ; à la rangée 141–145 il attaque le prêtre. `LDB 40 l.87`

---

## Retirer des Points de Péché

**Sources RAW** : `LDB 40 l.49-50`

### Règle

#### Péché et Colère des dieux › Effacer des Points de Péché

- **Tirer sur la Colère des dieux** en retire 1. (LDB 40 l.46, LDB 40 l.50)
- **Un acte très pieux**, un pèlerinage difficile ou un don important à ton culte : le MJ peut en retirer 1 ou plus sur un Test de Prière réussi. Ce Test risque lui aussi la Colère des dieux. (LDB 40 l.50)

### Preuves

Deux seuls moyens de retirer des Points de Péché :

1. **Jet de Colère des dieux** : après chaque déclenchement, réduire le total de 1 (minimum 0) automatiquement.
2. **Comportement pieux** (règle optionnelle) : un pèlerinage difficile, une donation importante, ou une acte d'expiation notable → le MJ peut accorder le retrait de 1 Point de Péché ou plus avec un **Test de Prière réussi** (pour illustrer l'imploration d'absolution). Ce Test risque lui-même de déclencher la Colère des dieux.

**La donation importante, en jeu** : l'Activité *Don à son culte* (`don-au-culte`), 1 CO et une Activité (maison), au temple du dieu du héros ou de l'un de ses aspects (maison ; le temple dit son dieu, `PlaceService.dieu`). Elle vaut un acte de [Pénitence](#pénitence), à la même cadence, et ne s'ouvre qu'à qui a une faute à racheter et n'a pas déjà fait pénitence de la semaine. `LDB 40 l.50` La Vieille Foi n'a pas de temple : ses fidèles lisent le refus. L'Activité *Pénitence* d'Altdorf reste un pèlerinage (`ACE 12 l.15`).

> « Sinon, la seule façon de retirer des Points de Péché est d'effectuer un lancer sur le tableau de la Colère des dieux. »
> — LDB 40 l.50

---

## Petites Prières — règle optionnelle

**Sources RAW** : `LDB 25 l.23-24`

### Règle

#### Faire une prière › Prier sans être Béni <!-- option: Prier sans être Béni -->

Dans un lieu saint, avec une offrande et une raison justes, le MJ lance 1d100 en secret : sur **01**, le dieu t'entend. La Compétence Prière peut augmenter tes chances. (LDB 25 l.24)

**S'il t'entend**, il t'aide à sa façon, vers un but qui compte pour lui : un bonus à un jet, une Compétence ou une prière pour une seule fois. (LDB 25 l.24)

### Preuves

Les Prières adressées par des non-Bienheureux dans des sites sacrés peuvent exceptionnellement être entendues. Le MJ lance secrètement 1d100 : réponse sur un résultat de 01 seulement. Si le suppliant possède la Compétence Prière, le MJ peut augmenter ce pourcentage. La réponse n'est jamais un simple octroi de vœu, mais quelque chose d'utile au but de la divinité.

---

## Cultes — structure générale (renvoi)

**Sources RAW** : `LDB 25 l.5-17`

Les cultes sont organisés en **ordres** (monastiques, templiers, presbytéraux, mendiants) qui vouent allégeance au chef du culte et non à la noblesse locale. Ils entretiennent des **sites sacrés** (temples, abbayes, sanctuaires) à travers le Vieux Monde. Le **Grand Conclave** (créé par Magnus le Pieux) réunit tous les cinq ans les représentants des dix cultes principaux de l'Empire.

Les dix cultes siégeant au Grand Conclave : Manann, Morr, Myrmidia, Ranald, Rhya, Shallya, Sigmar, Taal, Ulric, Verena. `LDB 25 l.35-36`

**Bénédictions par culte (6 bénédictions chacun)** — catalogue à produire séparément (ch. 41) :

| Culte | Bénédictions |
|---|---|
| Manann | Bataille, Courage, Sauvagerie, Souffle, Ténacité, Vigueur |
| Morr | Chance, Courage, Droiture, Sagesse, Souffle, Ténacité |
| Myrmidia | Bataille, Chance, Conscience, Courage, Droiture, Protection |
| Ranald | Chance, Charisme, Conscience, Finesse, Protection, Vivacité |
| Rhya | Conscience, Convalescence, Grâce, Guérison, Protection, Souffle |
| Shallya | Conscience, Convalescence, Guérison, Protection, Souffle, Ténacité |
| Sigmar | Bataille, Courage, Droiture, Puissance, Protection, Vigueur |
| Taal | Bataille, Conscience, La Chasse, Sauvagerie, Souffle, Vigueur |
| Ulric | Bataille, Courage, Puissance, Sauvagerie, Ténacité, Vigueur |
| Verena | Chance, Conscience, Courage, Droiture, Sagesse, Vivacité |

**Vieille Foi** (`vieille-foi`, `ADE3 53 l.5-15`, livre VO) — un panthéon sans liste de culte :

| Talent | Ce qu'il donne |
|---|---|
| Béni | six Bénédictions au choix, parmi toutes `ADE3 53 l.13` |
| Invocation | aucun Miracle ; une Bénédiction de plus au choix `ADE3 53 l.15` |
| Prière suivante, avec Invocation | une Bénédiction, au prix qu'Invocation donne aux Miracles (`LDB 10`) `ADE3 53 l.15` |

Carrières : Nonne, Prêtre, Prêtre guerrier. `ADE3 53 l.5-9`

---

## Commandements — système (renvoi)

**Sources RAW** : `LDB 40 l.23-31`, `LDB 41 l.76` (Bénédiction de Conscience), ch. 26-39 (un culte par chapitre)

### Règle

#### Les dix cultes de l'Empire › Les dix dieux

| Dieu | Sphères | Adorateurs | Offrandes |
|---|---|---|---|
| *Manann* | Mers, océans, Wasteland | Marins, pêcheurs, marchands | Poisson, gemmes, or |
| *Morr* | Mort et rêves, Ostermark | Fossoyeurs, endeuillés, chasseurs de morts-vivants, mystiques | Pièces d'argent, encens, bougies |
| *Myrmidia* | Stratégie martiale, Tilée, Estalie | Estaliens, stratèges, Tiléens | Lances, boucliers, vœu de devoir, trophées |
| *Ranald* | Duperie, voleurs, chance, pauvres | Voleurs, parieurs, pauvres | Cartes, pièces, dés, nourriture |
| *Rhya* | Fertilité, vie, été | Fermiers, herboristes, sages-femmes | Premières récoltes, froment, fruit |
| *Shallya* | Miséricorde et guérison | Pauvres, médecins, malades, femmes battues | Nourriture, remèdes, pièces |
| *Sigmar* | L'Empire, Reikland | Le peuple de l'Empire | Marteaux, pièces, nourriture |
| *Taal* | Régions sauvages, printemps, Talabecland | Bergers, forestiers, et autre population rurale | Les régions sauvages, premier gibier tué lors d'une chasse, animaux |
| *Ulric* | Guerre, hiver, loups, Middenland | Guerriers, Middenlanders | Armes, trophées, bière, peaux de loups |
| *Verena* | Apprentissage, justice, sagesse | Scribes, juristes, érudits | Livres, connaissances, actions justes |

(LDB 25 l.40-51)

#### Les dix cultes de l'Empire › Manann

**Bénédictions :** =. (LDB 41 l.31)

**Miracles :** =. (LDB 42 l.15)

**Commandements :** (LDB 26 l.33)

- Ne siffle pas et ne jure pas en mer ni en terre sainte. (LDB 26 l.33)
- Ne blesse jamais un albatros. (LDB 26 l.34)
- La première prise revient à Manann. (LDB 26 l.35)
- Donne une pièce d'argent et un poisson à chaque temple et sanctuaire de Manann que tu approches. (LDB 26 l.36)
- Traque les serviteurs de Stromfels partout où ils se cachent. (LDB 26 l.37)

**Pénitences :** des pèlerinages risqués en mer, des épreuves de navigation, ou une expédition contre les ennemis du dieu, surtout les fidèles de Stromfels. (LDB 26 l.29)

**Autres Miracles :** =. (MDG 10 l.234)

**Trois navires bénis au plus entre deux pleines lunes de Mannslieb.** Au-delà, chaque Test de Prière raté coûte au navire **1d10 d'Humeur de Manann** et te vaut **1 Point de Péché**. (MDG 10 l.236)

**En mer, révère Manann avant tout autre dieu**, et respecte ses enfants : Triton, les naïades, les esprits de l'eau, les sirènes et certains monstres marins. Les autres commandements changent d'un port à l'autre : le MJ les invente. (MDG 10 l.102, MDG 10 l.108, MDG 10 l.110)

**Sel sacré :** de l'eau de mer prise à marée haute à l'équinoxe de printemps, bénie par 2 heures de prière. Il a **50 % de chances** d'agir : (MDG 10 l.114, MDG 10 l.116)

- **Jeté sur des eaux agitées**, il les calme. (MDG 10 l.118)
- **Jeté dans la brume**, il l'éclaircit d'un cran : Purée de pois, Brouillard, Brume, Dégagé. (MDG 10 l.119)
- **Frotté sur les mains d'un fidèle**, il lui donne **+1 DR** aux Tests de Navigation pendant 1d10 heures. (MDG 10 l.120)
- **Jeté sur une créature aquatique** d'Intelligence 15 au plus, il l'oblige à un Test de Calme Complexe (-10) ou à subir 1 *Brisé*. (MDG 10 l.121)
- **En haute mer**, il rend mangeable la nourriture gâtée. (MDG 10 l.122)

#### Les dix cultes de l'Empire › Morr

**Bénédictions :** =. (LDB 41 l.33)

**Miracles :** =. (LDB 42 l.72)

**Commandements :** (LDB 27 l.41)

- Respecte et protège les morts. (LDB 27 l.41)
- Traque les nécromants et les morts-vivants partout où ils se rassemblent. (LDB 27 l.42)
- Prête attention à tes rêves. (LDB 27 l.43)
- Ne refuse jamais de conduire un service funéraire. (LDB 27 l.44)
- Ne prends jamais part au relèvement d'un mort, sauf si Morr le permet. (LDB 27 l.45)

**Pénitences :** chasser un nécromant et détruire des morts-vivants, ou retrouver et restaurer un lieu de sépulture ou un site sacré abandonné. Parfois, arrêter un serviteur de Khaine. (LDB 27 l.39)

#### Les dix cultes de l'Empire › Myrmidia

**Bénédictions :** =. (LDB 41 l.34)

**Miracles :** =. (LDB 42 l.118)

**Commandements :** (LDB 28 l.37)

- Agis avec honneur et dignité en toute chose. (LDB 28 l.37)
- Respecte les prisonniers de guerre et ne tue jamais un ennemi qui se rend. (LDB 28 l.38)
- N'aie aucune pitié pour les ennemis de l'humanité qui ne se repentent pas. (LDB 28 l.39)
- Obéis à tous les ordres honorables. (LDB 28 l.40)
- Préserve les faibles des horreurs de la guerre. (LDB 28 l.41)

**Pénitences :** souvent militaires : vaincre un champion ennemi en combat singulier, entraîner des paysans et les mener à la défense de leur village, protéger une route de pèlerinage. (LDB 28 l.35)

**Autres Miracles :** =. (AA 06 l.467)

**L'honneur t'engage, toi.** Une ruse de guerre menée par ton armée ne le viole pas, si le but la justifie. (AA 06 l.219)

**Les prisonniers** à respecter sont les humains, les nains, les elfes et les halflings. Exécuter un skaven, un orc ou un gobelin vaincu offense rarement la déesse ; le faire souffrir pour rien, si. (AA 06 l.223)

**Un ordre contre-productif** n'est plus tenu pour honorable si tu dis pourquoi. Mais la déesse a déjà puni qui désobéissait sans voir toute la stratégie. (AA 06 l.231, AA 06 l.233)

**Les faibles** sont ceux qui ne combattent pas. (AA 06 l.237)

#### Les dix cultes de l'Empire › Ranald

**Bénédictions :** =. (LDB 41 l.35)

**Miracles :** =. (LDB 42 l.165)

**Commandements :** (LDB 29 l.39)

- Une pièce sur dix appartient à Ranald. (LDB 29 l.39)
- Ne livre jamais quelqu'un aux autorités : il n'y a pas de plus grand péché que dénoncer. (LDB 29 l.40)
- Pas de violence, sauf pour te défendre. (LDB 29 l.41)
- Mieux vaut vivre libre et mourir que vivre opprimé. (LDB 29 l.42)
- Il n'y a pas d'honneur parmi les voleurs, mais il y en a parmi les fidèles de Ranald. (LDB 29 l.43)

**Pénitences :** entrer dans un lieu verrouillé et gardé pour y reprendre un objet ou y laisser une preuve de ton passage, humilier un oppresseur des pauvres, ou faire le « Pèlerinage des Doigts », une suite d'épreuves d'adresse et de loyauté. (LDB 29 l.37)

**Autres Miracles :** =, à acheter en PX avec la Carrière de Prêtre du livre de base. (DSLF 015 l.5)

**Un prêtre peut servir un seul visage de Ranald**, avec les mêmes Bénédictions mais d'autres Miracles. Un prêtre de niveau 2 ou plus peut passer d'un visage à l'autre : il garde les Miracles qu'il connaît. (DSLF 013 l.5, DSLF 013 l.11, DSLF 014 l.5)

- **Le Rôdeur nocturne**, dieu des voleurs : *Écouler le butin*, *Longue allonge*, *Piste Froide*, *Règne du silence*, *S’en sortir à la parole*, *Sons lointains*, *Visage du pauvre*, *Grâce de Ranald*, *Invitation*, *Que la chance persiste*, *Vous ne m'avez pas vu, n'est-ce pas?*, *Yeux de chat*. (DSLF 018 l.3, DSLF 018 l.67)
- **Le Joueur**, dieu du hasard : *Crise de confiance*, *Empathie parfaite*, *Faire monter les enjeux*, *Forcer la main du hasard*, *Fortune généreuse*, *Le Maître du jeu*, *Grâce de Ranald*, *Que la chance persiste*, *Riche, pauvre, mendiant, voleur*, *Yeux de chat*. (DSLF 019 l.3, DSLF 019 l.55)
- **Le Trompeur**, dieu des menteurs : *Embobiner*, *Malice de Ranald*, *Un mensonge colossal*, *Un pigeon idéal*, *Visage oublié*, *Grâce de Ranald*, *Que la chance persiste*, *Riche, pauvre, mendiant, voleur*, *Vous ne m'avez pas vu, n'est-ce pas?*, *Yeux de chat*. (DSLF 022 l.3, DSLF 022 l.56)
- **Le Protecteur**, défenseur des pauvres : *Libère ton esprit*, *Lutte des classes*, *Moment de lucidité*, *Retour à l’envoyeur*, *Serrez les rangs*, *Sous ma protection*, *Invitation*, *Que la chance persiste*, *Riche, pauvre, mendiant, voleur*, *Vous ne m'avez pas vu, n'est-ce pas?*, *Yeux de chat*. (DSLF 024 l.3, DSLF 024 l.53)

**Tenter la faveur de Ranald :** avant d'acheter un Miracle, tu peux faire un Test de Prière Complexe (-10). Réussi, le Miracle coûte **moitié prix**. Raté, tu gagnes 1 Point de Péché, et il coûte 10 PX de plus par DR négatif. (DSLF 016 l.85)

#### Les dix cultes de l'Empire › Rhya

**Bénédictions :** =. (LDB 41 l.36)

**Miracles :** =. (LDB 43 l.3)

**Commandements :** (LDB 30 l.37)

- Défends de tout mal les familles, les enfants et les cultures. (LDB 30 l.37)
- N'aie jamais honte de la chair que Rhya t'a donnée. (LDB 30 l.38)
- La vie est sacrée : ne fais de mal que si une autre vie est en danger. (LDB 30 l.39)
- Ne juge jamais qui un autre aime. (LDB 30 l.40)
- Interromps l'œuvre du Prince des Excès partout où elle paraît. (LDB 30 l.41)

**Pénitences :** replanter une terre dévastée, aider un foyer brisé, entretenir un bosquet sacré, protéger une famille sans défense, même contre les huissiers et la loi. (LDB 30 l.35)

**Autres Miracles :** =. (ADE3 64 l.3)

#### Les dix cultes de l'Empire › Shallya

**Bénédictions :** =. (LDB 41 l.37)

**Miracles :** =. (LDB 43 l.52)

**Commandements :** (LDB 31 l.35)

- Prête toujours assistance sans juger, selon le seul besoin de la personne. (LDB 31 l.35)
- Ne tue jamais, sauf pour te défendre ou contre un cultiste du Seigneur des Mouches. (LDB 31 l.36)
- Traque les serviteurs du Seigneur des Mouches partout où ils sévissent. (LDB 31 l.37)
- L'œuvre de Shallya n'est jamais finie : pas de laisser-aller. (LDB 31 l.38)
- Ne prends jamais les armes : un bâton de marche et du courage suffisent. (LDB 31 l.39)

**Pénitences :** toujours aider les malades, les pauvres ou les opprimés : soigner un village frappé par la peste jusqu'à la fin de la maladie, secourir les blessés de guerre, ou accompagner les pèlerins trop malades pour finir leur route. (LDB 31 l.33)

#### Les dix cultes de l'Empire › Sigmar

**Bénédictions :** =. (LDB 41 l.38)

**Miracles :** =. (LDB 43 l.109)

**Commandements :** (LDB 32 l.25)

- Obéis à tes ordres. (LDB 32 l.25)
- Aide les nains et ne leur fais jamais de mal. (LDB 32 l.26)
- Œuvre pour l'unité de l'Empire. (LDB 32 l.27)
- Sois loyal au trône impérial. (LDB 32 l.28)
- Éradique sans pitié les peaux-vertes, les adorateurs du Chaos et les sorcières. (LDB 32 l.29)

**Pénitences :** détruire une cellule d'adorateurs du Chaos, démasquer un fonctionnaire corrompu au service de la Ruine ou d'une puissance étrangère, bâtir ou rebâtir une communauté. (LDB 32 l.23)

**Rapporter le Fragment de l'Illustre pierre à son sanctuaire** efface tous les Points de Péché d'un fidèle de Sigmar ou d'Ulric. S'il n'en a pas, il peut ajouter le Talent *Béni* à sa Carrière. (EERC 008 l.51)

#### Les dix cultes de l'Empire › Taal

**Bénédictions :** =. (LDB 41 l.39)

**Miracles :** =. (LDB 43 l.154)

**Commandements :** (LDB 33 l.43)

- Offre une prière de remerciement pour chaque animal pris. (LDB 33 l.43)
- Passe chaque année une semaine seul dans la nature sauvage. (LDB 33 l.44)
- Évite les armures de métal et vêts-toi de peaux. (LDB 33 l.45)
- Compte sur tes propres talents, pas sur la poudre ni sur la technologie. (LDB 33 l.46)
- Ne blesse jamais un animal, sauf pour te défendre, te nourrir ou le sacrifier. (LDB 33 l.47)

**Pénitences :** débarrasser la nature d'un monstre malade ou mutant, replanter des arbres sacrés, entretenir un bosquet, porter une pierre au sommet d'une montagne, dégager une chute d'eau. Presque toujours, il faut survivre dans la nature. (LDB 33 l.41)

**Autres Miracles :** =. (DSLF 079 l.3)

#### Les dix cultes de l'Empire › Ulric

**Bénédictions :** =. (LDB 41 l.40)

**Miracles :** =. (LDB 43 l.206)

**Commandements :** (LDB 34 l.39)

- Obéis à tes supérieurs. (LDB 34 l.39)
- Défends ton honneur en toute chose et ne refuse jamais un défi. (LDB 34 l.40)
- Sois honnête et droit : hors d'une embuscade, la ruse et la tromperie sont interdites. (LDB 34 l.41)
- Ne porte que des peaux de loups tués avec des armes faites de tes mains. (LDB 34 l.42)
- Pas de Poudre noire, de heaume, d'arbalète ni de technologie. (LDB 34 l.43)

**Pénitences :** des épreuves de force, de courage ou de combat : tuer un monstre puissant, nettoyer un repaire d'hommes-bêtes ou de hors-la-loi. (LDB 34 l.37)

**Autres Miracles, si le MJ les accepte :** *Anéantissement des faibles*, *Cœur du loup*, *Engelure*, *Force du givre*, *Hurlement de la bataille*, *Morsure du loup*, *Tempête de glace*. (PDTC 35 l.5)

**Rapporter le Fragment de l'Illustre pierre à son sanctuaire** efface tous les Points de Péché d'un fidèle de Sigmar ou d'Ulric. S'il n'en a pas, il peut ajouter le Talent *Béni* à sa Carrière. (EERC 008 l.51)

#### Les dix cultes de l'Empire › Verena

**Bénédictions :** =. (LDB 41 l.41)

**Miracles :** =. (LDB 43 l.263)

**Commandements :** (LDB 35 l.31)

- Ne refuse jamais d'arbitrer une dispute quand on te le demande. (LDB 35 l.31)
- Dis toujours la vérité, sans crainte ni faveur. (LDB 35 l.32)
- Protège le savoir à tout prix. (LDB 35 l.33)
- Ne combats qu'en dernier recours, quand tout le reste a échoué. (LDB 35 l.34)
- Ne deviens jamais l'outil d'une injustice ou d'une hérésie. (LDB 35 l.35)

**Pénitences :** retrouver ou préserver un savoir, réparer une injustice, régler une dispute, de la querelle de bornage entre fermiers au conflit entre deux royaumes. (LDB 35 l.29)

#### Autres cultes › Handrich, dieu du commerce

**Bénédictions :** =. (ADE3 34 l.11)

**Miracles :** =. Ils s'invoquent aussi après un Test réussi, pour en améliorer le résultat. Ne pas tirer profit d'un de ces Miracles te vaut **1 Point de Péché**. (ADE3 34 l.5)

**Commandements :** (ADE3 31 l.13)

- **Pas de jour sans profit.** De l'argent de préférence, mais un gain pour toi suffit, comme te faire payer une tournée. Plus tu es haut placé, plus Handrich exige. (ADE3 31 l.19)
- **Dis vrai en affaires.** Ne mens pas sur ta marchandise et ne vends rien qui ne soit pas à toi. Tu peux en revanche exagérer, taire un défaut ou te servir de ce que tu sais. (ADE3 31 l.23, ADE3 31 l.25)
- **Aide ceux qui s'aident.** Partage tes gains sans encourager la paresse : pas d'aumône à un mendiant, plutôt un travail. (ADE3 31 l.29, ADE3 31 l.31)
- **Obtiens toujours la meilleure affaire**, sans pitié. Ce n'est pas toujours la plus rentable : un client content revient. (ADE3 31 l.37, ADE3 31 l.39)

#### Autres cultes › Stromfels, le Dieu Requin

**Bénédictions :** =. (MDG 11 l.152)

**Miracles :** =. (MDG 11 l.146)

**À 2 Points de Péché**, tu ne peux plus te servir du Talent *Invocation*. **À 5**, du Talent *Béni* non plus. (MDG 11 l.148)

**Commandements :** (MDG 11 l.60)

- **Ne fais jamais de prisonniers**, même contre rançon : abandonne-les ou jette-les à la mer. Tranche d'abord la langue d'un prêtre de Manann. (MDG 11 l.64, MDG 11 l.66)
- **Cherche le pouvoir pour lui-même.** Respecte un chef fort, renverse un chef affaibli. (MDG 11 l.70)
- **Le pouvoir vient de la force du corps.** Un Prêtre de Stromfels monte d'abord sa Force jusqu'au minimum du niveau suivant de sa Carrière, avant ses autres Caractéristiques. Sinon, il gagne des Points de Péché. (MDG 11 l.74)
- **Offre un sacrifice à chaque équinoxe** : un humain ou un elfe, jeté à la mer ou noyé. (MDG 11 l.78)

**Pénitences :** nager parmi les requins, partir en raid, mener un grand assaut. Pour une offense grave, combattre un requin gris à barbelures avec une dague pour seule arme. (MDG 11 l.82)

#### Autres cultes › Solkan, le Vengeur

**Bénédictions :** =. (ADE3 47 l.11)

**Miracles :** =. (ADE3 47 l.5)

**Avec un seul Point de Péché ou de Corruption**, tu ne peux faire ni Bénédiction ni Miracle. (ADE3 47 l.5)

**Commandements :** (ADE3 45 l.3)

- Révère chaque jour la lumière purificatrice du soleil. (ADE3 45 l.5)
- Ne tolère rien de souillé par la Ruine : cherche-le et détruis-le, sans pause ni négociation. (ADE3 45 l.6)
- Étouffe toute émotion, sauf la juste fureur. (ADE3 45 l.7)
- Ne tolère aucun signe d'impureté : ni flirt, ni musique, ni danse, ni frivolité. (ADE3 45 l.8)
- Pas de compromis, jamais. (ADE3 45 l.9)

**Pénitences :** des épreuves de volonté et de pureté : venger un grand tort, anéantir ce qui est souillé, brûler ce qui t'est cher. (ADE3 44 l.5)

#### Autres cultes › Khaine, dieu du meurtre

**Commandements :** (ADE3 42 l.3)

- Toute mort est sacrée, mais seul le meurtre l'est pour Khaine. (ADE3 42 l.5)
- Le meurtre est un acte de dévotion : ne le bâcle pas. (ADE3 42 l.6)
- Le meurtre est sa propre récompense. (ADE3 42 l.7)
- Ne laisse passer aucune occasion de tuer. (ADE3 42 l.8)
- Ne trahis pas le culte, même dans la mort. (ADE3 42 l.9)
- Ne cache pas l'œuvre de Khaine, même si elle te fait découvrir. (ADE3 42 l.10)

**Pénitences :** d'ordinaire, le fautif devient la prochaine victime. Un meurtre spectaculaire peut lui rendre la faveur du dieu. (ADE3 41 l.5)

#### Autres cultes › La Vieille Foi

**Commandements :** (ADE3 52 l.3)

- Respecte tout ce qui est naturel. (ADE3 52 l.5)
- Ne blesse un animal que pour te défendre ou te nourrir. (ADE3 52 l.6)
- Ne trouble pas les lieux de pouvoir. (ADE3 52 l.7)
- Prends soin des sites sacrés : répare-les, et honore-les quand on leur a manqué de respect. (ADE3 52 l.8)
- Garde vivantes les traditions de la Vieille Foi. (ADE3 52 l.9)

**Pénitences :** passer du temps seul dans la nature. La punition la plus dure est l'exil définitif. (ADE3 51 l.5, ADE3 51 l.7)

#### Dieux des autres peuples › Déesse-Araignée, déesse des gobelins

**Bénédictions :** =. (ZI 01 l.193)

**Miracles :** =. (ZI 01 l.195)

#### Dieux des autres peuples › Evawn, déesse gnome

**Domaine :** voyage, commerce et vol. (NADJ 15 l.126)

**Bénédictions :** =. (NADJ 15 l.126)

**Miracles :** =. (NADJ 15 l.126)

**Commandements :** (NADJ 15 l.140)

- Une pièce sur dix appartient à Evawn. (NADJ 15 l.142)
- Fais un profit chaque jour, par le vol ou par le commerce. (NADJ 15 l.143)
- Ne te fais jamais prendre à mentir. (NADJ 15 l.144)
- Ne reste jamais plus d'un mois au même endroit. (NADJ 15 l.145)
- Vole ce qui est utile aux gnomes et rapporte-le à ton clan. (NADJ 15 l.146)

#### Dieux des autres peuples › Mabyn, déesse gnome

**Domaine :** ombres, vengeance et magie. (NADJ 15 l.127)

**Bénédictions :** =. (NADJ 15 l.127)

**Miracles :** = (NADJ 15 l.127)

**Commandements :** (NADJ 15 l.152)

- Protège à tout prix les galeries des gnomes. (NADJ 15 l.154)
- Venge toujours un tort fait à toi, à ton clan ou à ton terrier. (NADJ 15 l.155)
- Ne révèle jamais à l'extérieur où se trouve ton terrier. (NADJ 15 l.156)
- Exerce-toi à l'épée au moins une heure par jour. (NADJ 15 l.157)
- Ne te laisse jamais repérer quand tu veux passer inaperçu. (NADJ 15 l.158)

#### Dieux des autres peuples › Ringil, dieu gnome

**Domaine :** divertissement, espionnage et tromperie. (NADJ 15 l.128)

**Bénédictions :** =. (NADJ 15 l.128)

**Miracles :** =. (NADJ 15 l.128)

**Commandements :** (NADJ 15 l.164)

- Ne refuse jamais une demande raisonnable de divertir autrui. (NADJ 15 l.166)
- Ne partage aucun secret hors de ton clan, de ton culte ou de tes amis. (NADJ 15 l.167)
- Pas de moment sérieux sans une plaisanterie, une chanson ou un tour. (NADJ 15 l.168)
- Une farce est la meilleure des vengeances. (NADJ 15 l.169)
- Apprends un secret utile chaque semaine. (NADJ 15 l.170)

#### Dieux des autres peuples › Prêtres nains, elfes et halflings

- **Nains :** pas de Prêtre, de Nonne ni de Prêtre guerrier. Ils imitent leurs dieux ancêtres au lieu de les prier : choisis une Carrière qui ressemble à ton dieu, comme Tueur ou Soldat pour Grimnir. (LDB 36 l.9, LDB 36 l.11)
- **Elfes :** un clergé, mais ni Bénédictions ni Miracles. Un prêtre elfe prend la Carrière de Sorcier et un Domaine à l'image de son dieu : les Bêtes pour Kurnous, la Vie pour Isha, la Lumière ou le Feu pour Asuryan. (LDB 37 l.17)
- **Halflings :** pas de clergé ni de temples. Un ancien du village apaise le dieu au nom de tous. (LDB 38 l.9)

**Les prêtres elfes de Mathlann**, dieu de la mer, ont deux Miracles : *Manteau de Mathlann*, *Poumons d’eau*. (Lustria 35 l.103)

### Preuves

Les commandements sont les préceptes spécifiques à chaque culte dont la violation génère des Points de Péché. Chaque culte (ch. 26-39) liste ses propres commandements. La **Bénédiction de Conscience** oblige à réussir un Test de Force Mentale pour briser un commandement de la divinité du prêtre. Catalogue séparé : commandements de chaque culte (ch. 26-39).

**Ce que le jeu reconnaît** — les actes jouables, au champ `commandements` du dieu (`src/data/gods.json`), leur prix en valeur maison (`LDB 40 l.25-31` laisse le nombre de Points au MJ) :

| Dieu | Acte | Péché | Réf |
|---|---|---|---|
| Myrmidia | s'en prendre à un humain, nain, elfe ou halfling Inconscient, hors Chaos ; à un neutre éveillé | 3 ; 2 | `LDB 28 l.38` ; `LDB 28 l.41` |
| Myrmidia | extorquer, voler | 1 | `LDB 28 l.37` |
| Ranald | violence hors légitime défense ; sur un Inconscient | 2 ; 3 | `LDB 29 l.41` |
| Ranald | rejoindre la guilde des chasseurs de primes | 2 | `LDB 29 l.40` |
| Rhya | violence hors légitime défense ; sur un Inconscient | 2 ; 3 | `LDB 30 l.39` |
| Shallya | violence hors légitime défense, sur un Inconscient, hors suivant de Nurgle | 2 ; 3 | `LDB 31 l.36-37` |
| Shallya | prendre une arme autre qu'un bâton ; tripot | 2 ; 1 | `LDB 31 l.39` ; `LDB 31 l.38` |
| Sigmar | s'en prendre à un Nain | 2 | `LDB 32 l.26` |
| Taal | blesser une bête hors légitime défense | 2 | `LDB 33 l.47` |
| Taal | porter une armure de métal ; prendre une arme à poudre ou technologique | 1 | `LDB 33 l.45-46` |
| Ulric | porter poudre, arbalète, heaume | 1 | `LDB 34 l.43` |
| Ulric | mentir, duper, voler | 1 | `LDB 34 l.41` |
| Verena | violence hors légitime défense ; sur un Inconscient | 2 ; 3 | `LDB 35 l.34` |
| Verena | extorquer ; mentir ou répandre des rumeurs | 2 ; 1 | `LDB 35 l.35` ; `LDB 35 l.32` |
| Handrich | répandre des rumeurs | 1 | `ADE3 31 l.25` |
| Solkan | se livrer aux amusements | 1 | `ADE3 45 l.8` |
| Stromfels | augmenter une autre Caractéristique avant la Force | 1 | `MDG 11 l.72-74` |
| Vieille Foi | blesser une bête hors légitime défense ; abattre la forêt | 2 | `ADE3 52 l.6` ; `ADE3 52 l.5` |

- Le prêtre est averti avant l'acte, pour tous ceux que son geste atteint (Explosion, Tir de zone, tas, pilonnage, volée, zone et cibles d'un sort), et renonce ou persiste (`LDB 40 l.25-31`), pour toute la volée quand il renonce à une cible (maison) ; une fenêtre qui offre déjà ce choix (attaque gratuite, coup sur un fuyard, arme saisie au vol) porte l'avertissement sur l'option qui l'enfreint. Un sort qui arme son lanceur avertit sur l'arme choisie, en combat et hors combat ; inscrit sur un parchemin, un sort n'est pas lancé et n'avertit pas (`VDM 12 l.79`). Servir une pièce de siège, chef ou renfort, c'est prendre une arme (`LDB 31 l.39`). Le Péché tombe à l'acte accompli, une fois par jour et par commandement (maison).
- « Légitime défense » : la règle `legitime-defense` (`src/data/regles.json`, `LDB 40 l.29`, maison).
- Un prêtre que nul joueur ne tient n'enfreint jamais de plein gré : il choisit une autre cible s'il lui en reste une, sous Frénésie seulement parmi les ennemis les plus proches (`LDB 21 l.33`) ; au contact des seules cibles que son dieu protège, il se désengage par Esquive, sinon se met sur la défensive ; si tout le camp adverse lui est interdit, il se bat, et ne pèche pas (maison). Un coup ordonné que son dieu retient (la bordée d’une coque, le coup dû au fuyard, `LDB 15 l.63`) ne part pas, et le journal le dit ; une cible qu’il contourne de lui-même ne dit rien. Un coup de plus (Tir rapide, 2ᵉ frappe, enchaînement, attaque gratuite, Riposte choisie, rebond ou cible en plus d’un sort) ne part pas s’il ne lui reste qu’une cible protégée, et ne dit rien non plus ; un projectile de volée peut encore suivre le premier sur sa cible (maison).
- Sous la **Bénédiction de Conscience**, ami ou ennemi, prêtre ou non, le béni passe un Test de Force Mentale Accessible (+20) avant chacun de ces actes, pour le dieu du lanceur ; raté, il perd son Action (`LDB 41 l.76`) : à son tour, celle de ce tour, que rien ne lui rend, ni la suite d’une attaque gratuite ni une Action de plus ; hors de son tour (Riposte, attaque gratuite, coup sur un fuyard), celle de son prochain tour, et elle seule : une Action de plus y reste offerte, le livre ne disant pas laquelle il perd (maison) ; servant d’une pièce sans tour propre, celle du Round. L’échec tient : le même geste contre les mêmes commandements reste refusé jusqu’à la fin du tour en combat (sans tour propre, celui de la coque qu’il sert), jusqu’au lendemain hors combat (maison).

---

## Implémente

| Règle | Module | Fonction / variable |
|---|---|---|
| Branche Prière (Soc, pas de NI) | `src/engine/magic.ts` | `castInfo()` : `castInfoIsPrayer` → `skill:'priere', requireNI:false` |
| Test de Prière et évaluation | `src/engine/magic.ts` | `resolveCasting()`, `evaluateCasting()` |
| Péché et Colère Divine (dé unités ≤ sinPoints) | `src/engine/magic.ts` | `uniteDeLaColere(roll, sinPoints)` |
| « Pensez à vos actes » (0 DR plafonné) | `src/engine/magic.ts` | `plafondDeDR(c, skill)` |
| Prières au choix (Vieille Foi) : quota par Talent, prix | `src/engine/sortsDuPnj.ts`, `src/engine/grimoire.ts` | `choixDeSorts()`, `spellCost()` ; quota au `prieresAuChoix` du dieu |
| Commandements reconnus, culte du prêtre, infractions d'un geste | `src/engine/magic.ts` | `commandementsDe()`, `culteDe()`, `infractionsDuGeste()` |
| Avertissement avant l'infraction (renoncer, persister) | `src/noyau/infraction.ts` | `franchirLaPorte()`, `franchirLaConscience()`, `sansChoix()` : seul module à délivrer le `LaissezPasser` que tout coup et toute arme prise en main exigent |
| Péché à l'acte accompli | `src/noyau/triggeredEffects.ts` | `jouerLAgression()`, `jouerLePort()`, `jouerLActivite()`, `jouerLAugmentation()` |
| Talent Prière (+1 DR / acquisition) | `src/engine/magic.ts` | `castTestTalentDR(c, 'Prière')` |
| Table Colère des dieux (d100 + +10/Péché) | `src/engine/miscast.ts` | `rollMiscast('colere', sinPoints, domainId, pose, cat)` |
| Expiation Péché (−1 après jet Colère) | `src/noyau/combat/contrecoupDuSort.ts` | `finishMiscast()` |
| Colère au dé de tout Test de Prière (Maladresse + Péché) | `src/noyau/combat/contrecoupDuSort.ts`, `src/noyau/triggeredEffects.ts` | `jouerLaColereDuTest()`, lue par `jouerLIssueDuTest()` et par l'incantation |
| Actes de pénitence, une fois par semaine | `src/engine/magic.ts`, `src/engine/actesReconnus.ts` | `penitencesDe()`, `acteDejaPaye()` |
| Offre d'absolution, Pénitence achevée par l'acte | `src/noyau/triggeredEffects.ts` | `sourceDesPenitences()`, `prendreLActe()` |
| Ce que lève une Pénitence | `src/engine/conditions.ts` | `effetsAPenitence()`, `acheverUnePenitence()`, op `penitenceAchevee` |
| Tests envers les fidèles (136–140, 146–150) | `src/engine/magic.ts` | `groupesDesFideles()`, `difficulteEnversLesFideles()` |
| Petits soucis (Péché d'une Prière répétée sur la même cible) | `src/engine/magic.ts`, `src/noyau/combat/resolutionDuSort.ts` | `pechesDeLaPriereRepetee()`, `consignerLaPriere()`, `applyCast()`, règle `priere-repetee-peche` |
| sinPoints persisté | `src/data/types` → `Combatant.sinPoints` | — |
| Dissipation (Miracles NON dissipables) | `src/engine/magic.ts` | `isDispellableSpell()` : `castInfoIsPrayer` → `false` |

---

## Voir aussi

- [`magie.md`](magie.md) — règles d'incantation arcanique (Focalisation, ZdE, Imparfaites, Contre-sort) ; la Prière partage la structure de `resolveCasting` mais branche sur la famille (`castInfoIsPrayer`).
- [`etats.md`](etats.md) — États déclenchés par la Colère des dieux (Sonné, À Terre, Aveuglé, Inconscient, Hémorragique, Brisé, Enflammé, Exténué).
- [`destin.md`](destin.md) — Point de Destin consommé pour l'entrée 151+ de la Colère.
- [`corruption.md`](corruption.md) — Péché ≠ Corruption (deux systèmes indépendants : Péché = disgrâce divine, Corruption = taint du Chaos).
- [`talents.md`](talents.md) — Béni, Invocation, Visions sacrées, Destinée (acquis via Miracle « Condamné »).

---


---

<!-- MDG-INTEGRATION -->

VÉRIFIÉ — aucune correction nécessaire. Toutes les réfs `MDG 10/11 l.X` résolvent exactement, toutes les citations « » sont verbatim, toutes les valeurs mécaniques sont sourcées. Les topics ci-dessous sont validés tels quels (collez l'original). Détail du contrôle ligne par ligne :

TOPIC 1 (Culte de Manann) — `MDG 10 l.100` = ligne 100 (« Les commandements exposés dans WFJDR (en page 205) sont universels. ») VERBATIM ✓ ; croyance « domaine en mer » = l.102 ✓ ; croyance « conter exploits » = l.104 ✓ ; commandements locaux = l.108+110 ✓ ; `MDG 10 l.236` = ligne 236, citation plafond 3 navires VERBATIM (incl. « voir page 130 ») ✓.

TOPIC 2 (Miracles de Manann) — plage `l.232-303` correcte ; chaque ligne de table vérifiée : Apaiser l.240-242 ✓, Albatros l.244-250 ✓ (citation l.250 VERBATIM), Marinier l.252-256 ✓, Contre-courants l.258-268 ✓ (−1 M / −1 DR Man, l.266-268), Malédiction de la mer l.270-278 ✓ (+2 Dégâts), Navigation bénie l.280-284 ✓ (Humeur +2d10 −1/Péché), Repousser l.286-294 ✓ (Aquatique/Créature marine), Respiration aquatique l.296-302 ✓ (BSoc minutes). Sel sacré l.112-122 ✓, citation l.116 VERBATIM, Int ≤ 15 / Calme Complexe (−10) / Brisé (l.121) ✓.

TOPIC 3 (Culte de Stromfels) — `MDG 11 l.3` = titre ✓ ; `l.56-78` = COMMANDEMENTS ✓ ; `l.148` = restriction Talent ✓ ; crime capital l.19 VERBATIM ✓ ; cmd 1 l.62-66 ✓, cmd 2 l.68-70 ✓, cmd 3 l.72-74 + citation Force l.74 VERBATIM ✓, cmd 4 l.76-78 ✓ ; restriction Invocation≥2 / Béni≥5 l.148 VERBATIM ✓ ; Bénédictions l.152 ✓ ; Pénitences l.80-82 ✓. Faits (Casa Squallo / Myrmidia / Sartosa / Traité 2150 CI / pas de hiérarchie ni ordres ni livres) tous confirmés (l.5/9/13/17-19/40).

TOPIC 4 (Miracles de Stromfels) — plage `l.146-225` correcte ; Faire fi l.156-171 ✓, table l.166-171 (4 lignes d10 transcrites mot pour mot ✓), Flairer le sang l.173-177 ✓ + citation l.177 VERBATIM ✓, Lame de fond l.179-185 ✓ (IC 15), Mal de mer l.187-195 ✓ (BF heures), Malédiction maîtresse cruelle l.197-205 ✓ (Calme Complexe −10 / Exténué persiste), Sacrifice à Stromfels l.207-215 ✓ (double Indice Voie d'eau), Vents de tempête l.217-225 ✓ (Force minutes, +1 cran).

SEULE RÉSERVE (non bloquante, à laisser tel quel) : dans le « Voir aussi » du Topic 1, l'équivalence `WFJDR p.205 = LDB 26` est une assertion éditoriale du topic, non vérifiable depuis ces deux seuls fichiers MDG (la source dit seulement « WFJDR, page 205 »). Mapping plausible (chap. religion du LDB) ; conservé.

## Bilan de fidélité

**Couvert et vérifié** : règles de base Bénédictions/Miracles, Points de Péché (accumulation, proportionnalité), Péché et Colère Divine (deux déclencheurs), table d100 Colère des dieux verbatim complète (01–151+), Pénitence, Serviteurs divins, règle optionnelle Petites Prières, structure cultes/ordres/Grand Conclave, table Bénédictions par culte (mapping uniquement).

**Catalogue à transcrire séparément** :
- Bénédictions — 17 Bénédictions nommées avec Portée/Cible/Durée/effet (`LDB 41 l.52-164`).
- Miracles par culte — Manann (5), Morr (5), Myrmidia (6), Ranald (5), + Rhya (`LDB 43`), Shallya, Sigmar, Taal, Ulric, Verena (`LDB 42`).
- Commandements de chaque culte — ch. 26-39 (un fichier par culte ou catalogue unique).

**Écarts code identifiés** :
- Toutes les rangées de la Colère se jouent. Hors combat, les créatures de 88 et de 141-145 ouvrent leur combat dans la scène où se tient le groupe ; en route, en intermède ou à l'écran d'un lieu, ou sans place pour la créature, combat compris, l'appel reste sur le prêtre jusqu'à la prochaine scène du groupe où elle tient, et ne se perd qu'avec lui, mort ou sorti de la partie (valeur maison des deux rangées, `src/data/miscast.json` ; `ouvrirLInvocation`, `src/noyau/summonFlow.ts`).

---

## Dons de Khaine — TOS 29, SWC 04

**Source :** TOS 29 l.9-43, SWC 04 l.139-151

### Règle

#### Dons de Khaine › Utiliser un don

**Avec le Talent *Dons de Khaine***, dès que tu fais couler le sang au corps à corps : (TOS 29 l.9)

1. **Test de Capacité de Combat Intermédiaire (+0)**, sans dépenser d'Action. +2 DR si le coup a tué. (TOS 29 l.9)
2. **Atteins les DR du Don** que tu veux. Ou dépense 1 point de Chance, sans Test. (TOS 29 l.9)

**Un Haut Elfe** qui s'en sert passe aussitôt en Yenlui sombre. (TOS 29 l.11)

| Don | DR | Effet |
|---|---|---|
| *Danse funeste de Khaine* | 1 | +2 DR en Esquive jusqu'à ton prochain Tour |
| *Dague de Khaine* | 1 | L'arme devient *Dévastatrice*, *Magique* et *Précise* jusqu'à la fin de ton prochain Tour |
| *Main de Khaine* | 1 | Test opposé, ta Représentation (Danse) contre son Calme : gagne, et la cible est *Surprise* |
| *Lame cachée de Khaine* | 2 | Une attaque gratuite de plus à la dague, avec ton Corps à corps (Base) |
| *Dard de Khaine* | 2 | Pendant 6 Rounds, ton arme donne 1 État *Empoisonné* chaque fois qu'elle blesse |
| *Toucher de Khaine* | 2 | +3 DR au corps à corps jusqu'à la fin de ton prochain Tour |
| *Tourment éternel de Khaine* | 3 | Seulement après un coup mortel. Le mort ne peut plus être relevé ni contacté. Tu gagnes 1 point de Chance |
| *Cri de guerre de Khaine* | 4 | Tu causes la *Terreur* à tout ennemi à portée de ton arme |

(TOS 29 l.13-43)

#### Dons de Khaine › Un PNJ fidèle de Khaine

**Trois Dons lui suffisent d'un point de Chance**, sans dépenser d'Action ni avoir blessé. Il doit chercher à tuer pour de bon, et sacrifier à Khaine à chaque Nuit de la mort. (SWC 04 l.139)

- *Danse funeste de Khaine* : +2 DR en Esquive jusqu'à la fin du Tour. (SWC 04 l.143)
- *Main de Khaine* : elle prend son Mouvement, et l'adversaire doit le voir. Test opposé de sa Représentation (Danse) contre le Calme : s'il gagne, l'adversaire est *Surpris*. (SWC 04 l.147)
- *Toucher de Khaine* : +2 DR au corps à corps jusqu'à la fin du Tour. (SWC 04 l.151)

### Preuves

> « The acolyte of Khaine is so devoted that they can invoke his secret names to channel his unholy influence against their victims, confusing and terrifying them before their inevitable evisceration. If this Character draws blood from an opponent using a Melee Skill, they can take a **Challenging (+0) Weapon Skill** Test to use a Gift of Khaine as a Free Action. They must succeed by the appropriate SL to use the gift. Blows that kill an opponent add +2 SL. By spending a Fortune Point, they may invoke a Gift without a Test. » — TOS 29 l.9

> « Using a Gift of Khaine puts any high elf automatically into the Dark Yenlui state (**High Elf Players Guide**, page 46). » — TOS 29 l.11

> « The Khainite shrieks one of the hidden names of Khaine, terrifying their foes with primal dread of their impending doom. They gain the *Terror* Trait against any opponent within weapon range. » — TOS 29 l.15

> « The Khainite makes a dramatic flourish to cast the gore from their weapon into the air. They dance through the blood and flesh as it falls upon them. They add +2 SL to any Dodge Tests they make until their next Turn. » — TOS 29 l.19

> « The Khainite whispers one of Khaine's secret names to their blade, granting its edge fresh and death-dealing sacrament. The imbued weapon gains the *Damaging*, *Magical*, and *Precise* Qualities until the end of its wielder's next turn. » — TOS 29 l.23

> « The Khainite wipes lifeblood from their blade, dragging their victim's soul into the clutches of Khaine. This Gift can only be used following an attack that kills. The body cannot be revived by necromancy, nor can their soul be contacted using magic. It is in Khaine's realm, where they will scream for eternity. The Khainite gains 1 Fortune Point. » — TOS 29 l.27

> « Fresh blood drips as the Khainite traces a complex pattern with their blade. Their victim, enthralled by the sight, begins to welcome evisceration. Make an **Opposed Perform (Dancing)/ Cool** Test. If the Khainite wins, the target is *Surprised*. » — TOS 29 l.31

> « Partly-obscured by the spray of blood, a dagger strikes from an impossible angle. Counts as an additional free attack from a dagger using the Khainite's Melee (Basic) Skill. » — TOS 29 l.35

> « Invoking Khaine in his aspect of the scorpion, the Khainite licks blood from their weapon. Their saliva mingles with the fresh blood, creating a vicious poison. For the next 6 Rounds, the Khainite's weapon inflicts a *Poisoned* Condition every time it causes Damage. » — TOS 29 l.39

> « The Khainite's blood rushes hot as the god's will propels their hand. Until the end of their next Turn, they add +3 SL to any Melee Tests they make. » — TOS 29 l.43

> « These abilities are part technique, part religious rite, and part strict regimen. For the purpose of an NPC follower of Khaine, a Gift of Khaine can be used as a Free Action provided that character is behaving in such a way Khaine would approve of (sincerely seeking to kill another individual), regularly worships Khaine and sacrifices to him each Death Night (as all Dark Elf assassins and Witch Elves do), and spends a point of Fortune. » — SWC 04 l.139

> « A character using this ability performs a weaving dance during melee combat. For the rest of the Turn, they may add +2 SL to any Dodge Tests they make. » — SWC 04 l.143

> « A character using this ability can choose to trace a complex pattern in the air as their Move, hoping to enthral an opponent and leave them stupefied. This opponent must be able to see the character. If so, an **Opposed Perform (Dancing)/Cool** Test is made. If the character succeeds on this Test, their opponent receives the *Surprised* Condition. » — SWC 04 l.147

> « A character using this ability is inspired by Khaine as they strike in melee. For the rest of the Turn, they may add +2 SL to any Melee Tests they make. » — SWC 04 l.151
