# Atlas RAW — Destin, Résilience & Détermination

> Référentiel autosuffisant des règles WFRP4 (RAW). Chaque règle cite `LDB NN l.X-Y` (source = dernier recours). Voir [`sources.md`](../sources.md), [`00-index.md`](00-index.md).
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Vue d'ensemble : Destin vs Résilience](#vue-densemble--destin-vs-résilience)
- [Valeurs de départ à la création](#valeurs-de-départ-à-la-création)
- [Destin & Chance — définitions](#destin--chance--définitions)
- [Dépenser de la Chance](#dépenser-de-la-chance)
- [Dépenser du Destin](#dépenser-du-destin)
- [Regagner du Destin et de la Chance](#regagner-du-destin-et-de-la-chance)
- [Résilience & Détermination — définitions](#résilience--détermination--définitions)
- [Dépenser de la Détermination](#dépenser-de-la-détermination)
- [Dépenser de la Résilience — « Je ne faillirai pas ! » et « Je te renie ! »](#dépenser-de-la-résilience---je-ne-faillirai-pas---et--je-te-renie--)
- [Regagner de la Résilience et de la Détermination](#regagner-de-la-résilience-et-de-la-détermination)
- [Motivation](#motivation)
- [Personnages Sacrifiés (Destin au moment de la mort)](#personnages-sacrifiés-destin-au-moment-de-la-mort)
- [PNJ et Points de Destin / Résilience](#pnj-et-points-de-destin--résilience)
- [Motivation, règles du MJ — GMB 29, 30](#motivation-règles-du-mj--gmb-29-30)

---

## Vue d'ensemble : Destin vs Résilience

### Règle

#### Les réserves › Ce que tu as

- **Destin** : un nombre fixe, qui donne le maximum de ta réserve de Points de Chance. (LDB 17 l.7, LDB 17 l.17)
- **Résilience** : un nombre fixe, qui donne le maximum de ta réserve de Points de Détermination. (LDB 17 l.53)

**Dépenser de la Chance ou de la Détermination** vide la réserve, qui se remplit au fil du jeu. **Dépenser du Destin ou de la Résilience** baisse ce nombre, et le maximum de la réserve avec lui, pour de bon. (LDB 17 l.7)

**Qui en a** : les Personnages Joueurs, et les quelques PNJ importants que le MJ choisit. (LDB 17 l.9)

### Preuves

> « Que ce soit à cause de votre cran, de la chance ou d'une faveur divine, vous avez quelque chose de spécial. Le Destin et la Résilience représentent la façon dont vous sortez du lot. »
> — LDB 17 l.5

Les deux systèmes fonctionnent sur le même patron mais servent des rôles différents :

| Attribut permanent | Réserve courante | Rôle |
|---|---|---|
| **Destin** | **Chance** | Chance, survie, évitement de la mort |
| **Résilience** | **Détermination** | Volonté, endurance psychologique, corruption |

Les deux attributs ont une **valeur permanente** (« Indice ») et une **réserve de Points** qui fluctue. Réduire l'Indice est définitif et réduit aussi la taille maximale de la réserve correspondante.

**Sources RAW** : `LDB 17 l.4-9`

---

## Valeurs de départ à la création

Le Tableau des Attributs (LDB 05) fixe les valeurs de départ selon la race, **avant** répartition des Points supplémentaires :

| Race | Destin de base | Résilience de base | Points supplémentaires |
|---|---|---|---|
| Humain (Reiklander) | 2 | 1 | 3 |
| Nain | 0 | 2 | 2 |
| Halfling | 0 | 2 | 3 |
| Elfe (Haut Elfe / Elfe Sylvain) | 0 | 0 | 2 |

Le **Tableau des Attributs** (`LDB 05`) n'a qu'**une seule colonne « Elfe »** (Haut Elfe et Elfe Sylvain partagent le même profil) : Destin **0**, Résilience **0**, Points supplémentaires **2**.

Les **Points supplémentaires** se répartissent librement entre Destin et Résilience au choix du joueur. Chaque point ajouté à Destin augmente Destin et Chance d'autant ; chaque point ajouté à Résilience augmente Résilience et Détermination.

**Chance de départ = valeur de Destin initiale. Détermination de départ = valeur de Résilience initiale.**

> « Votre Chance de départ est équivalente à votre Destin. Votre Détermination de départ est équivalente à votre Résilience. »
> — LDB 05 l.430

Le talent **Destinée** (liste des talents Humains Reiklanders) est attribué lors de la création ; il peut accorder un Point de Destin supplémentaire — voir la description du talent dans le Chapitre 4.

**Sources RAW** : `LDB 05 l.366-369` (tableau), `LDB 05 l.425-430` (règle de répartition et de définition des réserves initiales)

---

## Destin & Chance — définitions

> « Le Destin est directement lié à vos Points de Chance. Les Points de Chance sont dépensés pour recevoir un bonus mineur [...] et leur nombre ne va pas cesser de fluctuer au cours du jeu. Le Destin détermine le nombre de Points de Chance dont vous pouvez disposer et qui peuvent être sacrifiés lors des circonstances les plus difficiles afin d'éviter une mort certaine. »
> — LDB 17 l.17

- **Destin** : valeur permanente. Plafond de Chance. Peut être *sacrifié* définitivement pour éviter la mort (deux options, voir ci-dessous).
- **Chance** : réserve courante (0 ≤ Chance ≤ Destin). Se dépense pour des avantages mineurs. Se reconstitue au début de chaque session.

**Sources RAW** : `LDB 17 l.12-17`

---

## Dépenser de la Chance

### Règle

#### Dépenser › 1 Point de Chance

- **Relance** un Test raté. (LDB 17 l.23)
- **Ajoute +1 DR** à un Test, après le lancer. (LDB 17 l.24)
- **Agis quand tu veux** dans le Round, sans suivre l'Ordre d'Initiative. Tu le décides au début du Round. (LDB 17 l.25)

### Preuves

Dépenser 1 Point de Chance offre l'une de ces trois options (au choix du joueur) :

1. **Relancer** un Test qui s'est conclu par un **échec**. (La relance ne peut se faire qu'une fois par Test — règle générale de relance, LDB 12.)
2. **Ajouter +1 DR** à un Test après qu'il a été effectué.
3. **Au début du Round**, choisir le moment où l'on agit, **sans tenir compte de l'Ordre d'Initiative**.

> « Vous pouvez dépenser des Points de Chance de votre réserve afin de faire pencher la balance de votre côté [...] Voici les trois options dont vous disposez : Relancer un Test qui s'est conclu par un échec. / Ajouter +1 DR à un Test après qu'il a été effectué. / Au début du Round, choisissez le moment où vous allez agir, sans tenir compte de l'Ordre d'Initiative. »
> — LDB 17 l.21-25

**Sources RAW** : `LDB 17 l.21-25`

**Voir aussi** : [Influencer un test — Chance, Résilience, Talents](tests.md#influencer-un-test--chance-résilience-talents) (dans `tests.md`) pour le contexte d'intégration avec les Tests et les Degrés de Réussite.

**Implémente :** [État calculé](../implemente.generated.md#4edestindepenser-de-la-chance)

---

## Dépenser du Destin

### Règle

#### Dépenser › 1 Point de Destin

**Au moment de mourir**, choisis : (LDB 17 l.29)

- **Meurs un autre jour** : tu survis, assommé, laissé pour mort ou emporté par une rivière, mais tu sors de la rencontre. (LDB 17 l.31)
- **Comment ça a pu rater ?** : tu évites tous les Dégâts et tu continues sans malus, toujours en plein danger. (LDB 17 l.32)

### Preuves

Sacrifier **1 Point de Destin permanent** (réduction définitive de l'Indice) pour éviter la mort. Deux options au choix :

### Option A — « Meurs un autre jour »
> « au lieu de mourir, votre Personnage est mis KO, laissé pour mort, emporté par une rivière, ou, dans tous les cas, éjecté de l'action ; votre Personnage va survivre, peu importent les circonstances normalement fatales, mais il ne prendra plus part à la rencontre actuelle. »
> — LDB 17 l.31-32

Le personnage est hors-jeu pour la rencontre en cours, mais survit. Il peut se faire rouer de coups, couvrir de bleus, ou être capturé durant le processus.

### Option B — « Comment ça a pu rater ? »
> « votre Personnage parvient à éviter complètement les Dégâts grâce à un coup de chance extraordinaire, comme glisser juste au moment où le coup allait porter, ou que l'arme s'enraye mystérieusement, ou qu'une source de lumière, venue de nulle part, aveugle un adversaire ; votre Personnage peut donc poursuivre ce qu'il faisait sans subir aucune pénalité, mais il n'a aucune certitude quant à sa survie au cours des prochains Rounds. »
> — LDB 17 l.32-33

Le personnage reste dans la rencontre mais demeure en danger — il peut avoir à dépenser d'autres Points de Destin dans les Rounds suivants.

> « La première option vous place hors-jeu, mais vous permet de vous battre à nouveau à un moment ultérieur [...] La deuxième option permet de poursuivre le combat aux côtés de vos compagnons, mais vous laisse en plein danger [...] C'est à vous de décider du choix à prendre. »
> — LDB 17 l.35-36

Le MJ décrit la façon dont le personnage survit après la dépense.

**Sources RAW** : `LDB 17 l.29-37`

**Voir aussi** : [Personnages Sacrifiés](#personnages-sacrifiés-destin-au-moment-de-la-mort) ci-dessous (usage du Destin face à la mort au Tableau des Critiques).

**Implémente :** [État calculé](../implemente.generated.md#4edestinoption-b-comment-ca-a-pu-rater)

---

## Regagner du Destin et de la Chance

### Règle

#### Récupérer › Chance et Destin

- **Chance** : tous tes Points au début de chaque séance, jusqu'à la valeur de ton Destin. Certaines rencontres peuvent aussi en donner ou en retirer. (LDB 17 l.41)
- **Destin** : 1 Point, accordé par le MJ pour un acte héroïque hors du commun, d'habitude à la fin d'une aventure importante. (LDB 17 l.43)

**Très longues séances** : regagnez vos Points de Chance à des moments choisis, environ une fois par heure. (LDB 17 l.47)

### Preuves

### Chance

> « Vous regagnez tous vos Points de Chance au début de chaque session de jeu, jusqu'à un maximum équivalent à votre Destin actuel. De plus, certaines rencontres dans le jeu peuvent vous permettre de récupérer (ou de perdre !) des Points de Chance. »
> — LDB 17 l.41

La restauration se fait jusqu'à la valeur courante de Destin (pas la valeur de départ — si Destin a été sacrifié, le plafond est réduit).

**Sources RAW** : `LDB 17 l.41`

**Implémente :** [État calculé](../implemente.generated.md#4edestinchance)

### Option : Longues Séances de Jeu

> « Si vos Joueurs sont plutôt du second type [marathons d'une journée entière], permettez la récupération de Points de Chance à des moments choisis de votre narration, à peu près une fois par heure. »
> — LDB 17 l.47

Règle optionnelle du MJ : restauration intermédiaire au cours d'une longue session, sans attendre le début de la prochaine.

**Sources RAW** : `LDB 17 l.46-47`

**Implémente :** [État calculé](../implemente.generated.md#4edestinoption-longues-seances-de-jeu)

### Destin

> « Votre MJ peut vous accorder un Point de Destin pour un acte de bravoure ou héroïque particulièrement impressionnant. En général, cela ne se produit qu'à la toute fin d'une aventure importante, alors assurez-vous de les dépenser judicieusement car ils se renouvellent rarement. »
> — LDB 17 l.43

Les Points de Destin se renouvellent très rarement — uniquement sur décision du MJ à la fin d'une aventure marquante. Ils ne se régénèrent **pas** automatiquement entre sessions (contrairement aux Points de Chance).

**Sources RAW** : `LDB 17 l.43`

**Implémente :** [État calculé](../implemente.generated.md#4edestindestin)

---

## Résilience & Détermination — définitions

> « Alors que les Points de Destin représentent votre destinée, peut-être tracée par une divinité mystérieuse, la Résilience représente votre volonté et votre détermination à endurer les événements et à vous dépasser quels que soient les obstacles auxquels vous faites face. »
> — LDB 17 l.51

- **Résilience** : valeur permanente. Plafond de Détermination. Peut être *sacrifiée* pour ignorer la Corruption ou forcer un succès.
- **Détermination** : réserve courante (0 ≤ Détermination ≤ Résilience). Se dépense pour des avantages psychologiques et physiques immédiats. Se reconstitue en agissant selon la Motivation.

**Sources RAW** : `LDB 17 l.50-53`

---

## Dépenser de la Détermination

### Règle

#### Dépenser › 1 Point de Détermination

- **Immunisé à la Psychologie** jusqu'à la fin du prochain Round. (LDB 17 l.59)
- **Ignore les malus d'une Blessure critique** jusqu'au début du prochain Round. (LDB 17 l.60)
- **Retire un État.** Si c'est À Terre, regagne aussi 1 Blessure en te relevant. (LDB 17 l.61)

### Preuves

Dépenser 1 Point de Détermination offre l'une de ces options, les trois du chapitre et celle que la Résistance à l'alcool ajoute :

1. Demeurer **immunisé à Psychologie** jusqu'à la fin du **prochain Round**.
2. **Ignorer tous les modificateurs** dus à une **Blessure critique** jusqu'au **début du prochain Round**.
3. **Retirer un État**. Si l'État retiré est *À Terre*, regagner **1 Point de Blessure** au moment de se relever.
4. **Ignorer les modificateurs négatifs de l'ivresse** jusqu'à la fin du **prochain Round** (`LDB 09 l.487`).

> « Vous pouvez dépenser un Point de Détermination pour puiser dans vos réserves : affronter un Ogre terrifiant sans trembler ou ignorer les effets d'un coup extrêmement puissant. Voici les choix dont vous disposez : / Demeurer immunisé à Psychologie jusqu'à la fin du prochain Round. / Ignorer tous les modificateurs dus à une Blessure critique jusqu'au début du prochain Round. / Retirez un État : si vous retirez l'État À Terre, regagnez 1 Point de Blessure lorsque vous vous mettez debout. »
> — LDB 17 l.57-61

> « Vous pouvez dépenser 1 Point de Détermination pour ignorer les modificateurs négatifs de l'ivresse jusqu'à la fin du prochain Round (voir page 171). »
> — LDB 09 l.487

**Sources RAW** : `LDB 17 l.56-61`, `LDB 09 l.487`

**Voir aussi** : [`etats.md`](etats.md) pour la liste des États retirables.

**Implémente :** [État calculé](../implemente.generated.md#4edestindepenser-de-la-determination)

---

## Dépenser de la Résilience — « Je ne faillirai pas ! » et « Je te renie ! »

### Règle

#### Dépenser › 1 Point de Résilience

- **Je ne faillirai pas !** : choisis le résultat du Test au lieu de le lancer, ou même après l'avoir raté. Un Test opposé est gagné d'au moins 1 DR. Sur un Coup Critique, choisis aussi l'endroit touché. (LDB 17 l.68)
- **Je te renie !** : refuse la mutation que tu viens d'obtenir. Tu ne perds alors aucun Point de Corruption. (LDB 17 l.67)

### Preuves

Sacrifier **1 Point de Résilience permanent** (réduction définitive de l'Indice) offre l'une de ces deux options :

### Option A — « Je te renie ! » (anti-Corruption)

> « Vous pouvez choisir de ne pas développer la mutation obtenue. Et comme vous ne mutez pas, vous ne perdez aucun Point de Corruption. »
> — LDB 17 l.67

Refuse l'acquisition d'une mutation (et annule la perte de Points de Corruption associée). Voir Corruption (LDB 19) pour le contexte complet.

### Option B — « Je ne faillirai pas ! » (forcer le succès)

> « au lieu de lancer les dés pour un Test, vous choisissez le résultat, ce qui vous permet de réussir, même dans les pires conditions. Si vous infligez un Coup Critique, vous pouvez choisir la Localisation atteinte, plutôt que de la laisser au hasard. S'il s'agit d'un Test opposé, vous l'emportez avec au moins DR +1. Vous pouvez même faire ce choix après un Test qui a échoué. »
> — LDB 17 l.68

Règles précises :
- On **choisit le résultat** du dé (pas de lancer, ou on ignore un lancer déjà effectué).
- Si le Test produit un Coup Critique : **choix libre de la Localisation** (dérogation à la règle du dé inversé).
- Si Test opposé : victoire garantie avec **au moins DR +1** sur l'adversaire.
- Peut être activé **après un Test raté** (rétroactivement).

**Exemple officiel (LDB 17 l.70)** : Salundra échoue à un Test opposé de 7 DR face à un chef bandit avec 10 Avantages. Elle dépense 1 Point de Résilience → le Test devient un succès avec DR +1, résultat 11 (Coup Critique). Elle choisit la Localisation. Le chef perd ses 10 Avantages.

> « Garder de la Résilience afin de contrer l'influence du Chaos est une bonne chose, mais cela ne retire en aucun cas vos Points de Corruption [...] »
> — LDB 17 l.72 (note complémentaire sur l'option « Je ne faillirai pas ! »)

**Sources RAW** : `LDB 17 l.64-72`

**Voir aussi** : [Influencer un test — Chance, Résilience, Talents](tests.md#influencer-un-test--chance-résilience-talents) (dans `tests.md`) — c'est là que le mécanisme est décrit dans son contexte d'intégration au Test ; la présente section n'en donne que la définition.

**Implémente :** [État calculé](../implemente.generated.md#4edestinoption-b-je-ne-faillirai-pas-forcer-le-succes)

---

## Regagner de la Résilience et de la Détermination

### Règle

#### Récupérer › Détermination et Résilience

- **Détermination** : quand tu agis selon ta Motivation, demande au MJ si tu regagnes un ou plusieurs Points. (LDB 17 l.81)
- **Résilience** : 1 Point, accordé par le MJ pour une action de grande importance qui suit ta Motivation. C'est rare. (LDB 17 l.85)

### Preuves

### Détermination

> « La Détermination est récupérée chaque fois que vous agissez en fonction de votre Motivation [...] Au cours de la partie, chaque fois que vous pensez avoir agi en conséquence, vous pouvez demander à votre MJ si vous pouvez regagner un ou plusieurs Points de Détermination. »
> — LDB 17 l.81

La fréquence et la quantité sont à la discrétion du MJ selon le comportement en jeu.

**Exemple officiel** : Griselda (Motivation « Sigmar ») se rend dans le temple local, prie et fait une offrande → le MJ lui accorde 1 Point de Détermination, mais précise qu'il faudra se rendre dans un temple *différent* pour en regagner un autre de la même façon.

**Lecture du jeu**, maison et révisable (#7318). La Motivation se choisit parmi celles que les livres donnent en exemple (`src/data/motivations.json`), et chacune porte les actes que le jeu lui reconnaît. Un acte rend 1 Point de Détermination, sans dépasser la Résilience ; le même acte ne rend plus rien avant la semaine suivante du calendrier, et la prière compte par scène, ou par lieu hors d'une scène (règle `motivation`, `src/data/regles.json`). Une Motivation du livret du meneur (`GMB 30 l.7-127`) que le jeu reconnaît aux mêmes actes que celle d'un autre livre est la même entrée, à deux sources : Perfection, Connaissance, Vengeance, Espoir (« Trouver l'espoir ») et Violence (« Un bon combat »). « Foi » garde la sienne : elle paie aussi la défense du culte, que « Sigmar » ne nomme pas.

**Option, Motivations ruineuses** (`GMB 30 l.129-131`) :

> « You may offer a Player an additional Resolve Point for following the Character's Motivation in exchange for a Corruption Point if the action appears to aid one or more of the Ruinous Powers. This choice is *always* the Player's to make. »
> — GMB 30 l.131

Le livret nomme Débauche, Violence, Changement et Espoir. Règle optionnelle, éteinte par défaut : un acte d'une de ces quatre Motivations offre au joueur 1 Point de Détermination de plus contre 1 Point de Corruption. Le livre laisse au meneur de voir si l'action sert les Puissances de la Ruine : tout acte reconnu d'une Motivation ruineuse est tenu pour tel. Le choix est toujours au joueur : quand le jeu tranche seul (cadence rapide ou automatique), l'échange n'est pas pris.

**Sources RAW** : `LDB 17 l.81-83`, `GMB 30 l.129-131`

### Résilience

> « Le MJ peut accorder un Point de Résilience permanent pour une action d'une grande importance effectuée en accord avec votre Motivation qui régénérera votre âme, mais de tels événements doivent rester rares. »
> — LDB 17 l.85

Encore plus rare que l'octroi de Points de Destin. Uniquement pour des actions de grande portée narrative liées à la Motivation.

**Exemple officiel** : Griselda finance la construction d'un nouveau temple en l'honneur de Sigmar dans son village natal → le MJ lui accorde 1 Point de Résilience permanent.

**Lecture du jeu** : une campagne l'accorde par l'op `gainResource` (`resilience`) à l'acte qu'elle désigne.

**Sources RAW** : `LDB 17 l.85-87`

**Implémente :** [État calculé](../implemente.generated.md#4edestinresilience)

---

## Motivation

### Règle

#### Récupérer › Ta Motivation

**Un mot ou une phrase** qui dit ce qui fait avancer ton Personnage. Tu la choisis à la création. (LDB 05 l.434)

- **« Amateur de sensations fortes »** : tu regagnes de la Détermination en cherchant le danger. (LDB 05 l.436)
- **« Protéger les faibles »** : en sauvant des gens, ou en risquant ta vie pour eux. (LDB 05 l.438)
- **« Rebelle »** : en enfreignant les règles de tes supérieurs. (LDB 05 l.441)

### Preuves

> « Votre Résilience s'accompagne aussi d'une Motivation. Votre Motivation peut être définie par un simple mot ou une phrase décrivant ce qui fait avancer votre Personnage. »
> — LDB 05 l.422

La Motivation est choisie à la création (étape 3, « Choisir la Motivation »). Elle peut être affinée jusqu'à l'étape 8 (« Donner vie à votre Personnage »). Elle a deux rôles mécaniques :

1. **Conditions de récupération de Détermination** : agir en accord avec la Motivation permet de regagner des Points de Détermination.
2. **Conditions de récupération de Résilience** : des actes majeurs conformes à la Motivation peuvent valoir un Point de Résilience permanent (décision du MJ).

**Exemples officiels** (LDB 05 l.436-442) :
- Gustavus, Érudit : « Amateur de sensations fortes » — regagne de la Détermination en cherchant le danger.
- Clotilda, Chevalier : « Protéger les faibles » — regagne de la Détermination en sauvant autrui.
- Ebba, Sorcière : « Rebelle » — regagne de la Détermination en enfreignant les règles de ses supérieurs.

Autres exemples listés : Perfectionniste, Protectrice, Homme de paix, Martyr pénitent, Esprit brillant.

**Sources RAW** : `LDB 05 l.421-445`

**Implémente :** [État calculé](../implemente.generated.md#4edestinmotivation)

---

## Personnages Sacrifiés (Destin au moment de la mort)

Le Chapitre 18 (Traumatisme) précise l'usage du Destin face à la mort lors des Critiques :

> « Enfin, certains résultats du Tableau des Critiques peuvent mener à la mort. Si c'est ce qui est sur le point de se produire, il est temps de dépenser un Point de Destin s'il vous en reste (voir Destin à la page 170). »
> — LDB 18 l.38, l.40

Cette mention renvoie directement aux deux options « Meurs un autre jour » et « Comment ça a pu rater ? » décrites dans le Chapitre 17. Il n'y a pas d'option supplémentaire au Chapitre 18 : c'est le même mécanisme, déclenché par un résultat mortel sur le Tableau des Critiques.

La mort survient sans dépense de Destin dans ces cas :
- État *Inconscient* + 0 Point de Blessure + total de Blessures critiques > Bonus d'Endurance → mort à la fin du Round (sauf soin d'une Blessure critique).
- Résultat 00 sur les Tableaux de Critiques (Décapitation, Démembrement brutal, Éventré, Bassin fracassé) → mort immédiate.

**Sources RAW** : `LDB 18 l.34`, `LDB 18 l.38`, `LDB 18 l.40`

**Voir aussi** : [`traumatisme.md`](traumatisme.md) pour le fonctionnement complet des Blessures critiques et de la mort.

**Implémente :** [État calculé](../implemente.generated.md#4edestinpersonnages-sacrifies-destin-au-moment-de-la-mort)

---

## PNJ et Points de Destin / Résilience

> « Seules certaines rares personnes possèdent des Points de Destin et de Résilience. Dans la pratique, ce sont les Personnages Joueurs. Vous pouvez décider d'attribuer des Points de Destin et de Résilience à certains PNJ importants, comme ce nécromant qui est une némésis des PJ, ou une sommité locale, ou un chef de culte récurrent. »
> — LDB 17 l.9

Les PNJ ordinaires n'ont pas de Points de Destin ni de Résilience. C'est une prérogative des PJ (et, sur décision du MJ, des PNJ narrativement importants).

Jeu sans MJ (règle 7) : un héros qui combat dans le camp adverse, mené par l'IA, reste un Personnage et garde son Destin ; l'IA décide de le dépenser pour lui, comme elle le fait pour un héros en Auto-combat. Arbitrage au ticket #5252 (commentaire 7262284927, 2026-11-29). Une recrue que le pilote d'une compagnie de l'IA lève seule n'est pas un tel héros : c'est un PNJ, sans Destin ni Résilience, sauf si son profil la désigne PNJ important (`RecrueDuProfil.important`, `Combatant.important`). Valeur révisable, ticket #5959 (commentaire du 2026-12-05).

**Sources RAW** : `LDB 17 l.9`

**Implémente :** [État calculé](../implemente.generated.md#4edestinpnj-et-points-de-destin-resilience)

---

## Motivation, règles du MJ — GMB 29, 30

**Source :** GMB 29 l.5-15, GMB 30 l.7-131

### Règle

#### Récupérer › Changer de Motivation

**Au début d'une séance**, si le MJ est d'accord. Le mieux est d'attendre l'un de ces moments : (GMB 29 l.5) <!-- 4e -->

- tu n'as pas suivi ta Motivation depuis quelques séances ; (GMB 29 l.7) <!-- 4e -->
- tu changes de Carrière ; (GMB 29 l.7) <!-- 4e -->
- tu as accompli une ambition. (GMB 29 l.7) <!-- 4e -->

**Bien joué, ce changement** rapporte 1 point de Détermination de plus. (GMB 29 l.9) <!-- 4e -->

#### Récupérer › Le tour de table <!-- option: Le tour de table -->

**En fin de séance, au moment des PX**, chacun rappelle sa Motivation, et la table juge si on l'a vue. Le joueur et le MJ tranchent. (GMB 29 l.13) <!-- 4e -->

| On l'a vue | Détermination regagnée |
|---|---|
| Pas du tout | 0 |
| Un peu | 1 |
| Beaucoup | 2 |

(GMB 29 l.15) <!-- 4e -->

#### Récupérer › Motivations ruineuses <!-- option: Motivations ruineuses -->

**Ton geste suit ta Motivation et sert une Puissance de la Ruine** : le MJ peut t'offrir 1 point de Détermination de plus, contre 1 point de Corruption. Tu es toujours libre de refuser. (GMB 30 l.131) <!-- 4e -->

#### Récupérer › Exemples de Motivations

| Motivation | Tu regagnes de la Détermination quand |
|---|---|
| Amour | tu fais passer l'être aimé avant ta sécurité ou ton bonheur |
| Argent | tu cherches la richesse et l'amasses |
| Autorité | tu obéis, ou tu aides les autorités |
| Changement | tu vas contre l'ordre des choses |
| Charité | tu aides plus pauvre que toi, tu donnes |
| Connaissance | tu apprends du neuf, ou le répands |
| Contrôle | tu plies le monde à ta volonté |
| Débauche | tu cèdes à tes désirs interdits |
| Devoir | tu tiens ton rôle envers les tiens |
| Envie | tu convoites et prends ce qu'un autre possède |
| Espoir | tu tentes ce qui semble perdu d'avance |
| Foi | tu suis les commandements de ton dieu, ou défends son culte |
| Gloire | tu avances vers ton grand but |
| Gloutonnerie | tu cours après ton vice |
| Infamie | tu fais peur, ou nourris ta légende noire |
| Justice | tu fais justice, ou y aides |
| Liberté | tu choisis ta voie contre l'autorité |
| Ordre | tu suis les règles, surtout à tes dépens |
| Patriotisme | tu fais passer ton pays d'abord |
| Perfection | tu travailles à être parfait dans ton art |
| Plaisir | tu te donnes du mal pour un plaisir de plus |
| Pouvoir | tu étends ton emprise |
| Renommée | tu agis en public, ou fais parler de toi |
| Respect | tu gardes ou gagnes l'estime de tes pairs |
| Ruine | tu mets tes ennemis à genoux |
| Servitude | tu agis pour ton maître |
| Survie | tu te bats pour rester en vie, ou garder ton gagne-pain |
| Union | tu rassembles les gens |
| Vengeance | tu travailles à ta vengeance |
| Violence | tu te bats pour le plaisir de te battre |

(GMB 30 l.67-69, GMB 30 l.119-121, GMB 30 l.7-9, GMB 30 l.11-13, GMB 30 l.15-17, GMB 30 l.63-65, GMB 30 l.19-21, GMB 30 l.23-25, GMB 30 l.71-73, GMB 30 l.27-29, GMB 30 l.51-53, GMB 30 l.31-33, GMB 30 l.43-45, GMB 30 l.47-49, GMB 30 l.55-57, GMB 30 l.59-61, GMB 30 l.39-41, GMB 30 l.75-77, GMB 30 l.79-81, GMB 30 l.83-85, GMB 30 l.87-89, GMB 30 l.91-93, GMB 30 l.35-37, GMB 30 l.95-97, GMB 30 l.103-105, GMB 30 l.107-109, GMB 30 l.111-113, GMB 30 l.115-117, GMB 30 l.99-101, GMB 30 l.123-125) <!-- 4e -->

### Preuves

> « A Character's Motivations are sure to change throughout the course of their adventuring life, and Players and GMs should always be vigilant for when this occurs. Whilst Motivation can be changed at the beginning of every session, it's a good idea to save these changes for the following moments: » — GMB 29 l.5

> « If you find yourself having not played to your Character's Motivation in a few sessions When you change Career When you complete an Ambition. » — GMB 29 l.7

> « Players should use these events to express how their Character has changed, and are encouraged to show off their new Motivation in the coming session. You should award an additional Resolve Point if this change is roleplayed in a believable and dramatic fashion! » — GMB 29 l.9

> « **The 'Check-In'** Sometimes, in the heat of the moment, during an intense scene or Combat, it's difficult to keep track of Motivations, and whether or not they trigger Resolve (**WFRP**, page 172). If you're finding your group forgets about Motivation often, or if you'd rather not worry about it during a session, try using a Check-In instead. » — GMB 29 l.11

> « A Check-In occurs at the same time as handing out XP, and involves everyone going around the table and announcing their Motivation. Next, everyone considers the session they've just played, and decides if that Character expressed their Motivation *'not at all'*, *'a bit'* or *'a lot'*. Everyone should get a say, and should take this opportunity to point out interesting and humorous moments during the session, but ultimately the Player and the GM together have the final say over how much the Motivation was expressed. This is purely subjective, so go more along how it felt, rather than a point-for-point retelling of the session. » — GMB 29 l.13

> « If a Character expressed their Motivation *'not at all'*, they regain no Resolve. If they expressed it *'a bit'*, they regain 1 Resolve Point, or 2 Resolve for *'a lot'*. » — GMB 29 l.15

> « You are motivated by a clear chain of command, and thrive when there are orders to be followed — whether you're giving them, or taking them. Most people who favour such structure either long for the day when they themselves are able to pass commands down the chain to their lessers, or believe themselves to be merely a cog in a greater machine. Following orders or listening to, and assisting, the authorities garners Resolve. » — GMB 30 l.9

> « You are motivated by a need for change, for a better or brighter future. You are discontent with the status quo, and any action you take that shifts this — whether positively or negatively — is better than what we have now, at least. Anything you do that is counter to the norm feeds into this Motivation. » — GMB 30 l.13

> « You are motivated by a need to help people. Whilst many give to charity in pursuit of power, status, or out of boredom, you do it for its own sake. Charity, in your eyes, is its own reward. Helping the less fortunate, and giving what you can, regenerates your Resolve. » — GMB 30 l.17

> « You are motivated by a desire to control the world around you. Perhaps you suffer from anxiety, or were raised in a situation where you were the centre of attention — whatever the reason, you thrive when there are no surprises. You regain Resolve when you seek to bend the world around you to your will. » — GMB 30 l.21

> « You are motivated by forbidden delights. Either the fact that they are forbidden is tantilising to you, or you've lost sight of healthy appetites long ago, you regain Resolve when you give into your obscene desires. » — GMB 30 l.25

> « You are motivated by a need to possess that which others have. It could be anything — wealth, romance, land, power — but you desire these things *because someone else has them*, not for their own merit. When you covet and take from others, you are sure to regenerate Resolve. » — GMB 30 l.29

> « You are motivated by a deep faith in your patron God of choice, and allow the strictures of such to dictate your life. Choose a God to go along with this Motivation, and regain Resolve whenever you go out of your way to follow that God's strictures, or protect the honour and sanctity of their worship. A list of Gods and their strictures can be found in **Chapter VII: Religion and Belief** in **Warhammer Fantasy Roleplay**. » — GMB 30 l.33

> « You are motivated by being known. You want your name to be on everyone's lips, to be well regarded, and to be remembered. When you perform actions in public, or work to spread word of your deeds (real or imaginary), you recover Resolve. » — GMB 30 l.37

> « You are motivated by being untethered and allowed to go where you please. Often freed bondsmen, enslaved individuals, or the children of overly oppressive parents burn with this Motivation. You recover Resolve when you choose your own path in the face of authority. » — GMB 30 l.41

> « You are motivated by a need to achieve great things. You likely have one burning desire — perhaps your Long Term Ambition — which, whenever you work towards it, you recover Resolve. » — GMB 30 l.45

> « You are motivated by an unnatural appetite for something specific, and wish to indulge that vice at all times. When you pursue or partake of your vice, you feed your Motivation and regain Resolve. » — GMB 30 l.49

> « You are motivated by a hope that things can get better. In the Old World, this is a futile Motivation, but it doesn't stop thousands of souls trudging towards it every day. When you perform actions that seem doomed to fail, but you do them anyway because you believe it might work out, you regain Resolve. » — GMB 30 l.53

> « You are motivated by a desire to be remembered and feared. Like fame, infamy is about developing a personal story that will always be bigger than the person you were, but it differs in that you don't want to be remembered kindly. You want to forever serve as a lesson to someone or against something, and whenever you strike fear, or encourage rumours about yourself, you regain Resolve. » — GMB 30 l.57

> « You are motivated by a need to see justice done. Whether it's a belief that justice holds together society, or a perverse fascination with punishment, you see enacting the law of the Gods — though not necessarily the law of the land — as paramount. Whenever you aid or enact your own justice, regenerate Resolve. » — GMB 30 l.61

> « You are motivated by the search for knowledge itself. You don't necessarily want to do anything with that knowledge, but the pursuit is what's important to you. When you learn something new, or encourage the spread of knowledge, you regain Resolve. » — GMB 30 l.65

> « You are motivated by a strong bond of love with someone. Love is often irrational, and causes people to act in ways which deprioritise their own safety or happiness, and doing so is a sure way of earning Resolve. » — GMB 30 l.69

> « You are motivated by an obligation you hold — to family, friends, an organisation, and so on. You likely have a role to play in relation to this obligation, and fulfilling that role is of paramount importance to you. Whenever you perform actions that fulfill that role, you regain Resolve. » — GMB 30 l.73

> « You are motivated by structure and order. You thrive when there is a set framework to operate inside of, and rules to follow. You regain Resolve when you follow the rules — especially to your detriment — and help enforce them. » — GMB 30 l.77

> « You are motivated by love of country. This pride can become toxic — used as a pathetic crutch to cover for your own failings — or could stem from true pride in the history of your people — whether deserved or doctored. You recover Resolve by putting your nation first, and by following the dictates of your rulers — rational or otherwise. » — GMB 30 l.81

> « You are motivated by a need to be perfect. Regardless of what the focus is, you need to be the perfect example of it, a painter, a poet, a cook, whatever. This Motivation exists beyond any tangible benefits of that perfection or profession, and often strays into a truly unhealthy mindset, for perfection is ultimately impossible. Whenever you work towards that perfection, regain Resolve. » — GMB 30 l.85

> « You are motivated by the pursuit of pleasure, fine food, fine wine, fine friends, and so forth. You seek to get the most out of life, and feel fulfilled when in good, comfortable, pleasurable company. You regain Resolve whenever you take a little extra effort to bring a little extra pleasure into your life. » — GMB 30 l.89

> « You are motivated by a quest for power. It doesn't matter what power, and over whom, but you feel safer and more whole when the power of any situation is in your hands. This may translate into literal power — the search for arcane potency or martial excellence — but not necessarily. You just have to exert and extend your reach to recover Resolve. » — GMB 30 l.93

> « You are motivated by the respect of your peers. It's not necessarily about being the best — the best swordsman, the best incantor, the best alchemist — but you need your peers to heed what you say, and admire your works. You may see yourself as first among equals, or merely rising to the level of your heroes, but either way, when you increase or maintain your standing, you regain Resolve. » — GMB 30 l.97

> « You are motivated by a need for revenge. Perhaps someone killed your father and they must prepare to die, or someone ruined your family's business and now you seek to destroy theirs. Whatever the source of your ire, you seek to reenact it on those who hurt you. Whenever you work towards or fulfill your revenge, recover Resolve. » — GMB 30 l.101

> « You are motivated by the ruination of the world around you. You may have a target in mind, a specific nation, family, or organisation, or merely existence itself. Whenever you work to bring your foes to their knees and have them crushed under your boot, you regenerate Resolve. » — GMB 30 l.105

> « You are motivated by your service to another. Servitude is a rare Motivation, because it relies on the mind placing the needs of another above one's own, and trusting in the benevolence of that master. When you act at the behest of those you serve, you recover Resolve. » — GMB 30 l.109

> « You are motivated first and foremost by your own survival, and will do what you can to protect yourself. This Motivation extends to protecting your livelihood, if it comes under existential threat — a hunter defending their hunting grounds from poachers, or an urchin protecting their streets from invading troops. In any situation where you take an active hand to maintain your survival, you regain Resolve. » — GMB 30 l.113

> « You are motivated by uniting others towards a common goal. Whether this stems from dreams of Empire, Shallyan pacifism, or a desire to mend an old feud, you regain Resolve when you act to bring others together. » — GMB 30 l.117

> « You are motivated by the clink of coins. Whilst almost everyone is motivated in some way by money in the Old World, you desire money for its own sake. You may even be loath to spend it once it is yours. Wealth, for you, doesn't necessarily mean power or privilege, but it represents a dependable source of strength for yourself. Whenever you seek out wealth and hoard it, regain Resolve. » — GMB 30 l.121

> « You are motivated by violence, and love the thrill of battle. You might be addicted to the adrenaline, or you're fascinated by the craft of battle. Whatever the case, whenever you engage in violent acts for their own purpose, regenerate Resolve. » — GMB 30 l.125

> « Some Motivations are, themselves, the pathways of the damned. Whilst some are clearly corrupting like **'**Debauchery**'** or **'**Violence**'**, even seemingly innocent Motivations can and do stoke the fire of Chaos within a Character. **'**Change**'** and **'**Hope**'** are admirable Motivations, though they do undeniably play into the machinations of Tzeentch and Nurgle respectively. » — GMB 30 l.129

> « You may offer a Player an additional Resolve Point for following the Character**'**s Motivation in exchange for a Corruption Point if the action appears to aid one or more of the Ruinous Powers. This choice is *always* the Player**'**s to make. See **Warhammer Fantasy Roleplay** page 182 for more on Corruption. » — GMB 30 l.131
