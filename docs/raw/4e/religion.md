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

> « Pour proférer une Bénédiction ou un Miracle, effectuez un Test de **Prière Intermédiaire (+0)**. Sur un succès, votre Bénédiction, ou votre Miracle, se manifeste selon les règles, et un DR élevé vous donnera des effets bonus. Sur un échec, les mots sont prononcés, mais votre dieu, pour quelque raison que ce soit, refuse de les entendre. Si vous faites une Maladresse au Test de Prière, vous avez offensé votre dieu et vous devez effectuer un lancer sur le tableau de la Colère des dieux. »

**Compétence** : Prière → valeur = Sociabilité (ou bonus de Sociabilité selon la formule de compétence). `LDB 12 l.X` (Compétences avancées) + règle de défaut `LDB 40 l.101-101`.

**Parler est obligatoire** : la Prière doit être entonnée (parlée ou chantée) avec conviction. Un MJ peut imposer une Difficulté plus élevée si la Prière est murmurée ou sans conviction. `LDB 40 l.39-42` (Règle optionnelle « Prêchez, ma sœur ! »).

---

## Restrictions communes

**Sources RAW** : `LDB 40 l.16-19`

1. **Parole requise** : le personnage doit pouvoir s'exprimer pour entonner le rite.
2. **Une instance par Prière** : chaque Bénédiction/Miracle ne peut être actif qu'une seule fois simultanément par lanceur. Il faut attendre la fin d'une Prière avant de la relancer.
3. **Pas de cumul d'instances** : deux invocations de la même Prière par deux personnes différentes ne se cumulent pas (ex. deux Bénédictions de Finesse donnent toujours +10 en Dextérité, pas +20). `LDB 40 l.19`

---

## Petits soucis — règle optionnelle

**Sources RAW** : `LDB 41 l.15-17`

> « Les dieux s'irritent quand les Bienheureux abusent de leurs privilèges. Si le MJ le souhaite, des utilisations multiples de Bénédictions ou de Miracles dans une même scène, sur une même blessure, sur une cible identique ou dans une situation similaire peut provoquer la Colère des dieux, et entraîner l'attribution de Points de Péché, en général entre 1 et 3. »
> — LDB 41 l.17

Arbitrage utilisateur du 25 novembre 2026 (#5056) : « 1 Péché dès la 2e sur la cible ». Dès la 2e fois dans la rencontre, la même Prière réussie sur la même cible donne au lanceur le Péché de la règle optionnelle `priere-repetee-peche` (défaut 1, de 0 à 3) ; la Colère suit la règle du Péché (`LDB 40 l.36`). La rencontre court d'une entrée en combat à la suivante (#4863, [`equipement.md`](equipement.md#effets)).

**Implémente :** [État calculé](../implemente.generated.md#4ereligionpetits-soucis-regle-optionnelle)

---

## Degrés de Réussite — bénéfices bonus Bénédictions

**Sources RAW** : `LDB 41 l.20-27`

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

> « Les Bénédictions sont subtiles, imperceptibles à ceux qui ne possèdent pas le Talent Visions sacrées… Par contre, les Miracles se manifestent ouvertement, toujours accompagnés de signes ou de présages sacrés, qui devraient refléter la situation et la divinité pertinente. »

Exemples (non exhaustifs) : hurlements de loups spectraux pour Ulric, trempés d'eau salée pour Manann.

---

## Points de Péché — définition et accumulation

**Sources RAW** : `LDB 40 l.23-31`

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
- Rangées levées par un Test de Prière : 16–20 (Accessible), 66–70 (Intermédiaire). Le Test coûte l'Action en combat, se rejoue à volonté, et suit l'interdiction de prier. `LDB 40 l.59`, `LDB 40 l.71`
- Rangée 88 : la sorte des démons inférieurs se tire au dé (table `demons-inferieurs`, maison). `LDB 40 l.76`
- Rangée 121–125 : le joueur choisit son Trait Psychologique parmi six (maison) ; l'IA le tire. `LDB 40 l.83`
- Rangée 151+ : les effets de 146–150, puis la mort, que seul un Point de Destin évite. `LDB 40 l.89`
- Les fidèles du dieu, pour les −30 de 136–140 et de 146–150 : les Groupes que ce dieu est seul à accorder, et l'interlocuteur qui sert ce dieu ou l'un de ses aspects. `LDB 40 l.86`, `LDB 40 l.88`

**Serviteurs divins** : séides surnaturels du dieu dans le royaume matériel, prenant l'apparence d'un animal préféré ou d'un dévot défunt. Construits avec les règles du bestiaire (ch. 12). `LDB 40 l.94-96` Chaque dieu a le sien au `serviteur` de `gods.json` (maison), Magique ; à la rangée 141–145 il attaque le prêtre. `LDB 40 l.87`

---

## Retirer des Points de Péché

**Sources RAW** : `LDB 40 l.49-50`

Deux seuls moyens de retirer des Points de Péché :

1. **Jet de Colère des dieux** : après chaque déclenchement, réduire le total de 1 (minimum 0) automatiquement.
2. **Comportement pieux** (règle optionnelle) : un pèlerinage difficile, une donation importante, ou une acte d'expiation notable → le MJ peut accorder le retrait de 1 Point de Péché ou plus avec un **Test de Prière réussi** (pour illustrer l'imploration d'absolution). Ce Test risque lui-même de déclencher la Colère des dieux.

**La donation importante, en jeu** : l'Activité *Don à son culte* (`don-au-culte`), 1 CO et une Activité (maison), au temple du dieu du héros ou de l'un de ses aspects (maison ; le temple dit son dieu, `PlaceService.dieu`). Elle vaut un acte de [Pénitence](#pénitence), à la même cadence, et ne s'ouvre qu'à qui a une faute à racheter et n'a pas déjà fait pénitence de la semaine. `LDB 40 l.50` La Vieille Foi n'a pas de temple : ses fidèles lisent le refus. L'Activité *Pénitence* d'Altdorf reste un pèlerinage (`ACE 12 l.15`).

> « Sinon, la seule façon de retirer des Points de Péché est d'effectuer un lancer sur le tableau de la Colère des dieux. »
> — LDB 40 l.50

---

## Petites Prières — règle optionnelle

**Sources RAW** : `LDB 25 l.23-24`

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
| « Pensez à vos actes » (0 DR plafonné) | `src/engine/magic.ts` | `prayerMaxZeroDR(c)` |
| Prières au choix (Vieille Foi) : quota par Talent, prix | `src/engine/sortsDuPnj.ts`, `src/engine/grimoire.ts` | `choixDeSorts()`, `spellCost()` ; quota au `prieresAuChoix` du dieu |
| Commandements reconnus, culte du prêtre, infractions d'un geste | `src/engine/magic.ts` | `commandementsDe()`, `culteDe()`, `infractionsDuGeste()` |
| Avertissement avant l'infraction (renoncer, persister) | `src/noyau/infraction.ts` | `franchirLaPorte()`, `franchirLaConscience()`, `sansChoix()` : seul module à délivrer le `LaissezPasser` que tout coup et toute arme prise en main exigent |
| Péché à l'acte accompli | `src/noyau/triggeredEffects.ts` | `jouerLAgression()`, `jouerLePort()`, `jouerLActivite()`, `jouerLAugmentation()` |
| Talent Prière (+1 DR / acquisition) | `src/engine/magic.ts` | `castTestTalentDR(c, 'Prière')` |
| Table Colère des dieux (d100 + +10/Péché) | `src/engine/miscast.ts` | `rollMiscast('colere', sinPoints, domainId, pose, cat)` |
| Expiation Péché (−1 après jet Colère) | `src/noyau/combatFlow.ts` | `finishMiscast()` |
| Colère au dé de tout Test de Prière (Maladresse + Péché) | `src/noyau/combatFlow.ts`, `src/noyau/triggeredEffects.ts` | `jouerLaColereDuTest()`, lue par `jouerLIssueDuTest()` et par l'incantation |
| Actes de pénitence, une fois par semaine | `src/engine/magic.ts`, `src/engine/actesReconnus.ts` | `penitencesDe()`, `acteDejaPaye()` |
| Offre d'absolution, Pénitence achevée par l'acte | `src/noyau/triggeredEffects.ts` | `sourceDesPenitences()`, `prendreLActe()` |
| Ce que lève une Pénitence | `src/engine/conditions.ts` | `effetsAPenitence()`, `acheverUnePenitence()`, op `penitenceAchevee` |
| Tests envers les fidèles (136–140, 146–150) | `src/engine/magic.ts` | `groupesDesFideles()`, `difficulteEnversLesFideles()` |
| Petits soucis (Péché d'une Prière répétée sur la même cible) | `src/engine/magic.ts`, `src/noyau/combatFlow.ts` | `ciblesDejaPriees()`, `consignerLaPriere()`, `applyCast()`, règle `priere-repetee-peche` |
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
