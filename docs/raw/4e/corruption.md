# Atlas RAW — Corruption & Mutations

> Référentiel **autosuffisant** des règles WFRP4 (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Domaine couvert : Points de Corruption (gains/pertes), seuil, Test de Résistance, dissolution corps/esprit,
> tables de mutation physique et mentale (verbatim), limites → damnation, Sombre Pacte, absolution,
> extensions EDO Compagnon (tables par dieu). Hors-scope : apparence visuelle des mutations (couche art).
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Points de Corruption — définition et modèle](#points-de-corruption--définition-et-modèle)
- [Gagner des Points de Corruption — deux sources](#gagner-des-points-de-corruption--deux-sources)
- [Sombre Pacte — gain volontaire pour relancer](#sombre-pacte--gain-volontaire-pour-relancer)
- [Influences corruptrices — niveaux et DR requis](#influences-corruptrices--niveaux-et-dr-requis)
  - [Exposition Mineure (+1 PC sur échec)](#exposition-mineure-1-pc-sur-échec)
  - [Exposition Modérée (0–2 PC selon DR)](#exposition-modérée-02-pc-selon-dr)
  - [Exposition Majeure (0–3 PC selon DR)](#exposition-majeure-03-pc-selon-dr)
- [Seuil « Corrompu » — déclenchement du Test](#seuil--corrompu---déclenchement-du-test)
- [Talent Âme Pure — augmentation du seuil](#talent-âme-pure--augmentation-du-seuil)
- [Dissolution du corps et de l'esprit — procédure de mutation](#dissolution-du-corps-et-de-lesprit--procédure-de-mutation)
- [Déterminer corps ou esprit (table par espèce)](#déterminer-corps-ou-esprit-table-par-espèce)
- [Tableau de Corruption Physique (d100, verbatim LDB 19)](#tableau-de-corruption-physique-d100-verbatim-ldb-19)
- [Tableau de Corruption Mentale (d100, verbatim LDB 19)](#tableau-de-corruption-mentale-d100-verbatim-ldb-19)
- [Limites de Corruption — devenir Damné](#limites-de-corruption--devenir-damné)
- [Perdre des Points de Corruption](#perdre-des-points-de-corruption)
  - [Sombres Murmures](#sombres-murmures)
  - [Absolution](#absolution)
- [Résilience — « Je te renie ! » (LDB 17)](#résilience---je-te-renie---ldb-17)
- [Mutations supplémentaires de la campagne (EDO, EERC)](#mutations-supplémentaires-de-la-campagne-edo-eerc)
- [Tables étendues par dieu — EDOC chapitre 8](#tables-étendues-par-dieu--edoc-chapitre-8)
  - [Table Physique étendue (d100, Khorne/Nurgle/Slaanesh/Tzeentch/Toute Puissance)](#table-physique-étendue-d100)
  - [Tableau Tête Bestiale (d100, sous-table)](#tableau-tête-bestiale-d100-sous-table)
  - [Table Mentale étendue (d100, par dieu)](#table-mentale-étendue-d100-par-dieu)
  - [Tableau des Obsessions](#tableau-des-obsessions)
- [Magie du Chaos — gain de Corruption à l'apprentissage (LDB Talents)](#magie-du-chaos--gain-de-corruption-à-lapprentissage-ldb-talents)
- [Talent Résistance (Mutation) — LDB 10](#talent-résistance-mutation--ldb-10)
- [Voir aussi](#voir-aussi)
- [Implémentation — src/engine/corruption.ts](#implémentation--srcenginecorruptionts)

---

## Points de Corruption — définition et modèle

> « Les Points de Corruption sont utilisés pour représenter la lente dérive de votre âme vers les Dieux Sombres du Chaos. Chaque fois que vous êtes exposé à une potentielle source de Corruption, vous risquez d'accumuler des Points. Plus ce total est important, plus vous vous rapprochez du Chaos et plus votre âme s'assombrit, jusqu'à ce qu'éventuellement, vous changiez… »
> — LDB 19 l.7

Persistés sur `Combatant.corruption` (entier ≥ 0). Les effets mécaniques des mutations sont lus à la volée (mêmes mécanismes que les traumatismes). Les mutations subies sont listées dans `Combatant.mutations : Mutation[]`.

**Sources RAW** : `LDB 19 l.5-11`

---

## Gagner des Points de Corruption — deux sources

Deux mécanismes distincts permettent d'accumuler des Points de Corruption : les **Influences corruptrices** (passives, Test requis) et les **Sombres Pactes** (actifs, dépense volontaire).

**Sources RAW** : `LDB 19 l.10-12`

---

## Sombre Pacte — gain volontaire pour relancer

### Règle

#### Gagner de la Corruption › Sombre Pacte

**Prends 1 Point de Corruption pour relancer un Test**, même s'il a déjà été relancé. C'est toujours ton choix, jamais celui du MJ. (LDB 19 l.17)

**Le pacte** provoque un signe inquiétant, inventé ou tiré sur le tableau des Incantations imparfaites. (LDB 19 l.21, LDB 19 l.23) <!-- option: Embrasser les ombres -->

### Preuves

> « Vous pouvez décider de recevoir volontairement un Point de Corruption pour pouvoir relancer un Test, même si un deuxième jet a déjà été effectué. C'est toujours un choix qui vous appartient – jamais le MJ ne peut prendre cette décision à votre place. »
> — LDB 19 l.17

Un Sombre Pacte coûte **+1 Point de Corruption** et permet de **relancer un Test** — le verbatim ci-dessus ne restreint PAS au Test raté (contrairement à la Chance, LDB 17 l.23) et couvre explicitement le cas où « un deuxième jet a déjà été effectué » (Chance → Sombre Pacte → résultat possible sur le même Test).

Le MJ peut suggérer l'option, mais **la décision appartient toujours au joueur**.

L'option « Embrasser les Ombres » (encart) encourage le MJ à enjoliver narrativement le pacte (animaux qui fuient, plantes qui pourrissent, jet sur la table des Incantations Imparfaites…).

**Sources RAW** : `LDB 19 l.13-23` (Sombres Pactes), `LDB 19 l.17` (gain volontaire pour relancer)

---

## Influences corruptrices — niveaux et DR requis

### Règle

#### Gagner de la Corruption › Résister à une influence

**Face à une chose, un lieu ou un être souillé par le Chaos**, fais un Test Intermédiaire (+0), au choix du MJ : Résistance contre une influence physique, Calme contre une influence spirituelle. (LDB 19 l.27, LDB 19 l.29)

| Ton Test | Mineure | Modérée | Majeure |
|---|---|---|---|
| Raté | 1 Point | 2 Points | 3 Points |
| 0 ou +1 DR | – | 1 Point | 2 Points |
| +2 ou +3 DR | – | – | 1 Point |
| +4 DR ou plus | – | – | – |

(LDB 19 l.35, LDB 19 l.48, LDB 19 l.58)

#### Gagner de la Corruption › Exposition mineure

- Voir un démon mineur. (LDB 19 l.37)
- Toucher un mutant, de la malepierre raffinée ou un objet imprégné de Chaos. (LDB 19 l.38)
- Être près de malepierre. (LDB 19 l.40)
- Rester longtemps près d'adorateurs du Chaos, d'un de leurs temples, de skavens ou d'un repaire de mutants. (LDB 19 l.41)
- Céder au désespoir, à la rage ou aux excès, ou vouloir à tout prix changer ton sort. (LDB 19 l.39)

#### Gagner de la Corruption › Étudier le Liber Chaotica

**Recherche de savoir** dans ce livre interdit : un seul Test d'Intelligence Accessible (+20). C'est une exposition mineure. À −6 DR ou pire, tire aussitôt une mutation mentale. (ADE II 07 l.151)

**Le garder est dangereux** : les répurgateurs brûlent ses lecteurs, et les cultistes tuent pour l'avoir. (ADE II 07 l.153)

#### Gagner de la Corruption › Exposition modérée

- Être en présence de plusieurs démons. (LDB 19 l.50)
- Toucher un démon, de la malepierre ou un objet profané. (LDB 19 l.51)
- Rester longtemps près de malepierre raffinée. (LDB 19 l.53)
- Passer un moment dans un lieu souillé par *Dhar*. (LDB 19 l.54)
- S'abandonner au désespoir, à la rage ou aux excès, ou désirer ardemment être quelqu'un d'autre. (LDB 19 l.52)

#### Gagner de la Corruption › Exposition majeure

- Être en présence d'un démon majeur. (LDB 19 l.60)
- Toucher longtemps un démon, de la malepierre ou un objet profané. (LDB 19 l.61)
- Pactiser avec un démon. (LDB 19 l.62)
- Utiliser de la malepierre raffinée. (LDB 19 l.63)
- Rester longtemps dans un lieu souillé par *Dhar*. (LDB 19 l.64)

### Preuves

Quand un personnage rencontre une Influence corruptrice, il effectue un **Test de Résistance Intermédiaire (+0)** ou un **Test de Calme Intermédiaire (+0)** selon le MJ :
- **Physique** → Résistance
- **Spirituelle / psychologique** → Calme

### Exposition Mineure (+1 PC sur échec)

> « Sur un échec à un Test pour résister à une exposition mineure, gagnez 1 Point de Corruption. »
> — LDB 19 l.35

Exemples d'Expositions Mineures :
- Voir un Démon Mineur.
- Être en contact avec un mutant, une malepierre raffinée ou un artefact imprégné de Chaos.
- Se laisser aller au désespoir, la rage, les excès ou avoir impérativement besoin de changer son sort.
- Se trouver à proximité d'une malepierre.
- Se retrouver de façon prolongée en présence d'adorateurs du Chaos, de temples du Culte du Chaos, de skavens, d'antres de mutants, ou autres.

**Sources RAW** : `LDB 19 l.34-41`

### Exposition Modérée (0–2 PC selon DR)

> « Si un Test se conclut par un échec, vous gagnez 2 Points de Corruption. Sur un Succès Minime (0-1 DR), gagnez 1 Point de Corruption. Sur un Succès (2+ DR), vous ne gagnez aucun Point de Corruption. »
> — LDB 19 l.48

| Résultat du Test | Points gagnés |
|---|---|
| Échec | 2 |
| Succès Minime (0-1 DR) | 1 |
| Succès (2+ DR) | 0 |

Exemples d'Expositions Modérées :
- Se retrouver en présence de plusieurs Démons.
- Être en contact avec un Démon, une malepierre ou un artefact profané.
- S'abandonner au désespoir, la rage, les excès, ou désirer ardemment devenir quelqu'un d'autre.
- Exposition prolongée à une malepierre raffinée.
- Brève exposition à un environnement contaminé par *Dhar*.

**Sources RAW** : `LDB 19 l.44-54`

### Exposition Majeure (0–3 PC selon DR)

> « Sur chaque échec à un Test pour résister à une exposition majeure, gagnez 3 Points de Corruption. Sur un Succès Minime (0-1 DR), gagnez 2 Points de Corruption. Sur un Succès (2-3), gagnez 1 Point de Corruption. Sur un Succès Impressionnant (4+ DR), vous ne gagnez aucun Point de Corruption. »
> — LDB 19 l.58

| Résultat du Test | Points gagnés |
|---|---|
| Échec | 3 |
| Succès Minime (0-1 DR) | 2 |
| Succès (2-3 DR) | 1 |
| Succès Impressionnant (4+ DR) | 0 |

Exemples d'Expositions Majeures :
- Se retrouver en présence d'un Démon majeur.
- Être en contact prolongé avec un Démon, une malepierre ou un artefact profané.
- Lier un pacte avec un Démon.
- Utiliser une malepierre raffinée.
- Exposition prolongée à un environnement contaminé par *Dhar*.

**Sources RAW** : `LDB 19 l.57-64`

---

## Seuil « Corrompu » — déclenchement du Test

### Règle

#### Muter › Quand tu risques de muter

**Tu gagnes de la Corruption et ton total dépasse** ton Bonus de Force Mentale + ton Bonus d'Endurance : fais tout de suite un Test de Résistance Intermédiaire (+0). (LDB 19 l.70)

- **Réussi** : rien cette fois. Tu referas le Test au prochain Point gagné. (LDB 19 l.70)
- **Raté** : tu mutes. (LDB 19 l.70)

### Preuves

> « Si vous gagnez plus de Points de Corruption que votre Bonus de Force Mentale + votre Bonus d'Endurance, effectuez immédiatement un Test de Résistance Intermédiaire (+0). »
> — LDB 19 l.70

**Condition de déclenchement** : `corruption > BFM + BE`

- **Succès** : la Corruption est contenue pour cette fois. Le Test devra être repassé à chaque nouveau gain de Point de Corruption tant que le seuil reste dépassé.
- **Échec** : dissolution du corps et de l'esprit → **mutation** (voir ci-dessous).

**Sources RAW** : `LDB 19 l.67-72`

---

## Talent Âme Pure — augmentation du seuil

### Règle

#### Muter › Les Talents qui aident

- ***Âme pure*** : ta limite avant de faire le Test monte de 1 par fois où tu as pris ce Talent. (LDB 10 l.56)
- ***Résistance (Mutation)*** : tu réussis d'office ton premier Test de la séance contre une mutation. (LDB 10 l.1020)

### Preuves

> « Votre âme est pure, très résistante aux déprédations du Chaos. Vous pouvez gagner un nombre de Points de Corruption supplémentaires égal à votre niveau d'Âme pure avant d'avoir à effectuer un Test pour savoir si vous êtes corrompu. »
> — LDB 10 (Talents) l.37

**Maxi** : Bonus de Force Mentale.

Effet mécanique : le seuil de déclenchement devient `corruption > BFM + BE + niveau_Âme_pure`.

**Sources RAW** : `LDB 10 l.52-56`

---

## Dissolution du corps et de l'esprit — procédure de mutation

### Règle

#### Muter › Tu mutes

1. **Perds des Points de Corruption** : autant que ton Bonus de Force Mentale. (LDB 19 l.76)
2. **Corps ou esprit ?** Lance 1d100 sur le tableau ci-dessous. (LDB 19 l.76)
3. **Quelle mutation ?** Lance 1d100 sur le tableau physique ou mental. (LDB 19 l.83)

Table : LDB 19 l.78-81

**Si elle se voit** : malus à tes Tests de Sociabilité, selon les circonstances. Les gens fuient, appellent la Garde ou les répurgateurs. (LDB 19 l.114)

**La mutation** apparaît peu à peu, au lieu d'un coup. (LDB 19 l.181) <!-- option: Mutation lente -->

### Preuves

Quand le Test de Résistance au seuil est raté :

1. Le personnage **perd autant de Points de Corruption que la valeur de son Bonus de Force Mentale** (réduction immédiate).
2. Lancer un **d100** pour déterminer si c'est le **corps** ou l'**esprit** qui mute (table par espèce, ci-dessous).
3. Lancer un second **d100** sur le **Tableau de Corruption Physique** ou **Mentale** selon le résultat.
4. La mutation est appliquée immédiatement (effets mécaniques permanents).
5. Vérifier les **Limites de Corruption** (voir § Limites).

> « D'abord, vous perdez autant de Points de Corruption que la valeur de votre Bonus de Force Mentale alors que vous subissez une mutation. Ensuite, effectuez un lancer de pourcentage et reportez-vous au tableau qui suit pour définir si c'est votre corps ou votre esprit qui va renaître. »
> — LDB 19 l.76

**Sources RAW** : `LDB 19 l.73-83`

---

## Déterminer corps ou esprit (table par espèce)

### Règle

#### Muter › Ogres et gnomes

- **Un ogre** : le corps sur 01–10, l'esprit au-delà. (ADE II 02 l.176-177)
- **Un gnome** : comme un humain. (NADJ 15 l.174)

### Preuves

| | Elfe | Halfling | Humain | Nain |
|---|---|---|---|---|
| **Corps** | — | 01–10 | 01–50 | 01–05 |
| **Esprit** | 01–100 | 11–100 | 51–100 | 06–100 |

- Les **Elfes** mutent toujours mentalement.
- Les **Nains** mutent presque toujours mentalement (seulement 5 % physique).
- Les **Humains** mutent à 50/50.
- Les **Halflings** mutent principalement mentalement (10 % physique).

- Les **Ogres** : Corps 01–10, Esprit 11–00 (`ADE II 02 l.172-177`).
- Les **Gnomes** « mutent de la même manière que les humains » (`NADJ 15 l.174`).

Données : `src/data/mutation-nature.json`, un document par race (`refChar` de l'espèce), dé `d100`.

**Sources RAW** : `LDB 19 l.76-81` ; `ADE II 02 l.172-177` ; `NADJ 15 l.174`

---

## Tableau de Corruption Physique (d100, verbatim LDB 19)

### Règle

#### Mutations physiques › Tableau physique

Table : mutationTables/physique <!-- 4e -->

### Preuves

> « Utilisez les descriptions ci-dessous afin d'inventer votre version de la mutation. Prenez le temps de décrire la façon dont elle se manifeste, en ne lésinant pas sur les détails perturbants. Dans tous les cas, si votre mutation est visible à l'œil, non seulement vous subirez des pénalités à vos Tests de Sociabilité en fonction des circonstances, mais il est probable que les gens prennent la fuite en vous voyant, que la Garde soit appelée, ou que les Répurgateurs interviennent, rendant votre vie de plus en plus difficile. »
> — LDB 19 l.114

| D100 | Nom | Effet |
|---|---|---|
| 01–05 | Pattes d'animaux | +1 Mouvement |
| 06–10 | Corpulent | -1 Mouvement, +5 Force, +5 Endurance |
| 11–15 | Doigts distendus | +10 Dextérité |
| 16–20 | Émacié | -10 Force, +5 Agilité |
| 21–25 | Œil énorme | +10 aux Tests de Perception impliquant la vue |
| 26–30 | Articulation supplémentaire aux jambes | +5 Agilité |
| 31–35 | Bouche supplémentaire | Effectuer un lancer sur le Tableau des Localisations afin de déterminer où cette bouche apparaît. |
| 36–40 | Tentacule épais | Vous gagnez le Trait de Créature Tentacule. (LDB 85) |
| 41–45 | Peau brillante | Produit une lumière équivalente à celle d'une bougie. |
| 46–50 | Beauté surnaturelle | +10 Sociabilité. Vous ne gardez jamais de cicatrice. |
| 51–55 | Visage inversé | -20 aux Tests de Sociabilité |
| 56–60 | Peau d'acier | +2 PA à toutes les Localisations, -10 Agilité |
| 61–65 | Langue pendante | -10 à tous les Tests de Langue lorsque vous parlez. |
| 66–70 | Plumes éparses | Effectuez deux lancers sur le Tableau des Localisations pour déterminer où ces plumes apparaissent. |
| 71–75 | Court sur pattes | -1 Mouvement |
| 76–80 | Écailles épineuses | +1 PA à toutes les Localisations |
| 81–85 | Cornes asymétriques | +1 PA à la Tête. Compte comme une Arme de Créature dont le nombre de Dégâts est égal à votre Bonus de Force (LDB 85) |
| 86–90 | Suintement de pus | Effectuez un lancer sur le Tableau des Localisations pour déterminer l'origine du suintement |
| 91–95 | Groin poilu | +10 Pistage |
| 96–00 | Choix du MJ | Le MJ choisit une mutation ou un Trait de Créature. (LDB 85) |

**Sources RAW** : `LDB 19 l.116-135`

---

## Tableau de Corruption Mentale (d100, verbatim LDB 19)

### Règle

#### Mutations mentales › Tableau mental

Table : mutationTables/mentale <!-- 4e -->

### Preuves

> « Un esprit corrompu est peut-être moins facilement repérable que des tentacules protubérants, mais les conséquences sur votre vie peuvent être tout aussi désastreuses. »
> — LDB 19 l.142

| D100 | Nom | Effet |
|---|---|---|
| 01–05 | Atroces désirs | -5 Sociabilité, -5 Force Mentale |
| 06–10 | Bête intérieure | +10 Force Mentale, -5 Sociabilité, -5 Intelligence |
| 11–15 | Rêves chaotiques | Gagnez l'État Exténué pendant les deux premières heures de chaque journée. |
| 16–20 | Formication | -5 Initiative, -5 Dextérité |
| 21–25 | Imprévisible fantaisiste | -5 Intelligence, -5 Force Mentale |
| 26–30 | Terrible inquiétude | -10 Force Mentale |
| 31–35 | Pulsions de haine | Sujet à l'Hostilité (Psychologie) envers tous ceux qui ne sont pas de votre race. |
| 36–40 | Cœur desséché | +10 Force Mentale, -10 Sociabilité |
| 41–45 | Pensées envieuses | -10 Sociabilité |
| 46–50 | Esprit solitaire | -10 aux Tests lorsque vous êtes seul |
| 51–55 | Blocage mental | -10 Intelligence |
| 56–60 | Urgence profanatoire | -10 Force Mentale, +10 Agilité |
| 61–65 | Morale douteuse | Gagnez 1 État Brisé si vous échouez à un Test dérivé de la Force Mentale. |
| 66–70 | Esprit suspicieux | -5 Initiative, -5 Intelligence |
| 71–75 | Accro à l'adrénaline | +10 Force Mentale, -10 Initiative |
| 76–80 | Visions torturées | -10 Initiative |
| 81–85 | Totalement déséquilibré | -20 Sociabilité, +10 Force Mentale |
| 86–90 | Infinie malveillance | -10 à tous les Tests qui ne sont pas destinés à blesser autrui. +10 à tous les Tests destinés à blesser autrui. |
| 91–95 | Colère impie | Sujet à Frénésie (Psychologie), +10 à la Capacité de Combat |
| 96–00 | Affreusement nerveux | +5 Agilité, -5 Sociabilité |

**Sources RAW** : `LDB 19 l.144-166`

---

## Limites de Corruption — devenir Damné

### Règle

#### Muter › Trop de mutations

**Ton Personnage est perdu**, et passe au MJ, s'il a : (LDB 19 l.87, LDB 19 l.89)

- plus de mutations physiques que son Bonus d'Endurance. (LDB 19 l.87)
- ou plus de mutations mentales que son Bonus de Force Mentale. (LDB 19 l.87)

### Preuves

> « Une âme ne peut supporter qu'une certaine dose de Corruption avant de s'effondrer et d'être remplacée par une chose informe, mutante et bredouillante. Si vous survivez assez longtemps pour recevoir plus de mutations que la valeur de votre Bonus d'Endurance ou plus de mutations mentales que votre Bonus de Force Mentale, vous avez basculé dans le Chaos, et votre âme devient alors propriété des impitoyables dieux du Chaos. »
> — LDB 19 l.87

**Condition de damnation** (strictement « plus de », jamais « autant que ») :
- mutations **physiques** > BE (l.87 écrit « plus de mutations », en regard des « mutations mentales » de la même phrase), **ou**
- mutations **mentales** > BFM

Quand l'une de ces limites est dépassée, le personnage est **damné** : il devient un PNJ contrôlé par le MJ (LDB 19 l.89).

**Sources RAW** : `LDB 19 l.87-89`

---

## Perdre des Points de Corruption

### Règle

#### Perdre de la Corruption › Sombres murmures

**Le MJ te propose une trahison.** Si tu l'accomplis, perds 1 Point de Corruption. Si tu refuses, tu le gardes. (LDB 19 l.99, LDB 19 l.105)

- Laisser un ennemi s'échapper. (LDB 19 l.101)
- Tirer « par accident » sur un allié. (LDB 19 l.102)
- S'endormir pendant ton tour de garde. (LDB 19 l.103)

#### Perdre de la Corruption › Absolution

**Une grande action contre le Chaos** peut t'en retirer. Le MJ dit combien. Par exemple : (LDB 19 l.171)

- Purifier un temple profané par les Dieux Sombres. (LDB 19 l.173)
- Faire un pèlerinage, et recevoir au bout la bénédiction d'un grand prêtre. (LDB 19 l.174)
- Détruire un objet maudit, ou le rendre inoffensif. (LDB 19 l.176)
- Entrer dans un ordre saint opposé au Chaos. (LDB 19 l.177)

### Preuves

### Sombres Murmures

> « Le MJ peut demander à ce que vous dépensiez un de vos Points de Corruption afin de vous servir de la noirceur qui consume lentement votre âme et de pervertir vos actes. »
> — LDB 19 l.99

Le personnage perd **1 Point de Corruption** s'il accepte de commettre un acte répréhensible dicté par le MJ. Ce choix reste **optionnel** (refuser = garder le Point). Exemples :
- Laisser un ennemi s'échapper.
- Tirer sur un allié « accidentellement ».
- S'endormir lors de son tour de garde.

**Sources RAW** : `LDB 19 l.96-105`

### Absolution

> « L'empreinte laissée par les Dieux Sombres ne peut pas s'effacer aussi facilement. »
> — LDB 19 l.169

Les limites précises sont laissées à l'appréciation du MJ. Exemples de voies d'absolution :
- Purifier un temple profané par les Dieux Sombres (risque d'exposition supplémentaire).
- Détruire un artefact maudit ou le rendre inoffensif, contrecarrant les plans des Dieux Sombres.
- Rejoindre un ordre saint et vouer sa vie à un dieu s'opposant au Chaos.
- Effectuer un pèlerinage saint et recevoir la bénédiction d'un grand prêtre à la fin du périple.

L'absolution **retire des Points de Corruption** — en quelle quantité, le RAW le laisse au MJ.

**Sources RAW** : `LDB 19 l.168-182`

---

## Résilience — « Je te renie ! » (LDB 17)

### Règle

#### Muter › Refuser une mutation

**Dépense 1 Point de Résilience** : tu ne mutes pas, mais tu ne perds aucun Point de Corruption. (LDB 17 l.67)

### Preuves

> « **Je te renie ! :** vous pouvez choisir de ne pas développer la mutation obtenue. Et comme vous ne mutez pas, vous ne perdez aucun Point de Corruption. »
> — LDB 17 l.67

Coût : **1 Point de Résilience**.

Condition : le personnage doit avoir de la Résilience disponible au moment où la mutation serait appliquée (après échec au Test du Seuil).

Effets :
- La mutation est **refusée** — elle ne s'applique pas.
- Le personnage **ne perd aucun Point de Corruption** (la réduction de BFM n'a pas lieu, contrairement à une mutation subie normalement).
- La Résilience reste réduite définitivement de 1.

> « Garder de la Résilience afin de contrer l'influence du Chaos est une bonne chose, mais cela ne retire en aucun cas vos Points de Corruption, ce qui signifie que la mutation est toujours [menaçante]. »
> — LDB 17 l.72

**Sources RAW** : `LDB 17 l.64-72`

---

## Mutations supplémentaires de la campagne (EDO, EERC)

### Règle

#### Mutations physiques › Mutations de L'Ennemi dans l'Ombre

- **Chair nécrosée** : tu fais Peur 3, −20 de Sociabilité. (EDO 11 l.184)
- **Crétin** : −40 d'Intelligence, jusqu'à 10 au plus bas, et le Trait *Stupide*. (EDO 11 l.190)
- **Écailles épineuses** : −10 de Dextérité et de Sociabilité, +1 Point d'Armure partout. Il ne sert pas à dévier un Critique. (EDO 11 l.196)
- **Pattes (Chèvre)** : +1 Mouvement. (EDO 11 l.204)
- **Tête bestiale (Chien)** : −20 de Sociabilité, −10 d'Intelligence, le Talent *Sens aiguisé* (Odorat) et le Trait *Morsure* +5. (EDO 11 l.210)
- **Tête pointue** : −5 d'Intelligence, −10 de Sociabilité, +1 Point d'Armure à la tête. Seuls les couvre-chefs faits pour toi te vont. (EDO 11 l.216)

### Preuves

L'Appendice 2 de *L'Ennemi dans l'Ombre* introduit six mutations physiques propres à la campagne (pas sur les tables d100 génériques) et des Traits de Créature associés.

| Mutation | Effets |
|---|---|
| **Chair Nécrosée** | Gagne le Trait Peur 3, -20 Sociabilité. |
| **Crétin** | Perdez 40 Intelligence (minimum 10). Gagne le Trait de créature Stupide. |
| **Écailles Épineuses** | Perdez 10 Dextérité et 10 Sociabilité. Gagnez +1 PA sur tous les emplacements. Ce PA ne peut pas être utilisé pour la Déviation Critique. |
| **Pattes (Chèvre)** | Gagnez +1 Mouvement. |
| **Tête bestiale (Chien)** | Perdez 20 Sociabilité et 10 Intelligence. Obtenez le Talent Sens aiguisé (Odorat) et le Trait Morsure +5. |
| **Tête Pointue** | Perdez 5 Intelligence et 10 Sociabilité. Gagnez +1 PA à la localisation Tête. Les couvre-chefs ne conviennent que s'ils sont spécialement conçus. |

Ces mutations sont associées aux créatures de la campagne (mutants du Chapitre 2, cultistes). Elles ne figurent pas sur les tables d100 LDB 19 et sont attribuées directement par le MJ.

**Déclencheur de Frénésie** (`EERC 024 l.21`), mutation de Marsie Wagnershoff :
- **Activation** : toucher la cible et y consacrer une Action.
- **Test de la cible** : **Force Mentale Difficile (–20)**, sous peine d'entrer en *Frénésie*.
- **Première cible du frénétique** : au choix du porteur, parmi les créatures situées à 4 mètres ou moins ; aucun autre contrôle.
- **Fin** : quand le frénétique tombe à 1 Blessure ou moins.
- **Code** : `declencheur-de-frenesie` (`src/data/mutations.json`), classée physique (valeur maison, le livre ne le dit pas). Son pouvoir actif est une dette ouverte : #7422.

**Sources RAW** : `EDO App.2 l.183-216`, `EERC 024 l.19-21`

---

## Tables étendues par dieu — EDOC chapitre 8

### Règle

#### Muter › Les tableaux des dieux du Chaos

Ils offrent plus de mutations que ceux du livre de base, pour un mutant que le MJ crée. (EDOC 12 l.58)

- **Un dieu du Chaos est derrière la mutation** : tire sur le tableau de ce dieu. (EDOC 12 l.58)
- **Peu importe lequel** : tire sur celui de tous les dieux. (EDOC 12 l.58)

#### Mutations physiques › Physiques, tous les dieux

Table : mutationTables/edoc-phys-toute

#### Mutations physiques › Physiques, Khorne

Table : mutationTables/edoc-phys-khorne

#### Mutations physiques › Physiques, Nurgle

Table : mutationTables/edoc-phys-nurgle

#### Mutations physiques › Physiques, Slaanesh

Table : mutationTables/edoc-phys-slaanesh

#### Mutations physiques › Physiques, Tzeentch

Table : mutationTables/edoc-phys-tzeentch

#### Mutations physiques › Tête bestiale

**Tous les dieux** (EDOC 12 l.158)

Table : mutationTables/edoc-tete-bestiale-toute

**Khorne** (EDOC 12 l.156)

Table : mutationTables/edoc-tete-bestiale-khorne

**Nurgle** (EDOC 12 l.156)

Table : mutationTables/edoc-tete-bestiale-nurgle

**Slaanesh** (EDOC 12 l.156)

Table : mutationTables/edoc-tete-bestiale-slaanesh

**Tzeentch** (EDOC 12 l.156)

Table : mutationTables/edoc-tete-bestiale-tzeentch

#### Mutations physiques › Cacher une mutation

**Pour ces mutations des tableaux par dieu** : (EDOC 12 l.141)

- **Des vêtements la cachent** : Pattes, Grandes oreilles, Visage sans traits, Exophtalmie, Carapace, Bouche supplémentaire, Tentacule épais, Branchies, Œil unique, Visage difforme, Tête de mort, Peau hérissée de pointes, Mains et pieds à ventouses, Queue, Écailles épineuses, Trois yeux, Pieds palmés, Groin poilu, Ailes. (EDOC 12 l.143)
- **Rien ne la cache** : Bec, Tête bestiale, Extrémités armées, Pattes d'oiseau, Peau ardente, Griffes, Nuage de mouches, Crête sur la tête, Doigts distendus, Mauvais œil, Œil pédonculé, Fourrure, Peau brillante, Sans tête, Sauteur, Langue pendante, Longs bras, Longues jambes, Long cou, Bras multiples, Jambes multiples, Crétin, Couleurs changeantes, Court sur pattes, Peau transparente, Bicéphale, Cornes asymétriques, Peau étrange. (EDOC 12 l.147)
- **Pattes** : il te faut un Test d'Athlétisme Complexe (−10) pour marcher à une allure normale. (EDOC 12 l.145)

#### Mutations mentales › Mentales, tous les dieux

Table : mutationTables/edoc-mental-toute

#### Mutations mentales › Mentales, Khorne

Table : mutationTables/edoc-mental-khorne

#### Mutations mentales › Mentales, Nurgle

Table : mutationTables/edoc-mental-nurgle

#### Mutations mentales › Mentales, Slaanesh

Table : mutationTables/edoc-mental-slaanesh

#### Mutations mentales › Mentales, Tzeentch

Table : mutationTables/edoc-mental-tzeentch

#### Mutations mentales › Obsessions

**Pour les mutations *Haine sporadique* et *Terribles phobies***, lance 2d10. (EDOC 12 l.217, EDOC 12 l.241)

| 2d10 | Obsession |
|---|---|
| 2 | Objets inanimés |
| 3 | Pauvreté |
| 4 | Feu |
| 5 | Figures ou symboles de guerre |
| 6 | Figures ou symboles d'autorité |
| 7 | Figures ou symboles religieux |
| 8 | Monstres |
| 9 | Mutants |
| 10 | Halflings |
| 11 | Humains |
| 12 | Nains |
| 13 | Elfes |
| 14 | Animaux sauvages |
| 15 | Animaux domestiques |
| 16 | Magie |
| 17 | Maladie |
| 18 | Eau |
| 19 | Richesse |
| 20 | Bonheur |

(EDOC 12 l.170-197)

### Preuves

Le Compagnon de *L'Ennemi dans l'Ombre* (Chapitre 8 : Les mutants dans l'Empire) introduit des tables complètes de mutations **par Puissance de la Ruine** (Khorne / Nurgle / Slaanesh / Tzeentch / Toute Puissance). Ces tables remplacent ou complètent les tables LDB 19 pour les créations de PNJ mutants contextualisés.

> « Le tableau ci-après introduit de nombreuses nouvelles mutations simples, et propose cinq colonnes pour un jet de dés aléatoire : une pour chacune des Puissances de la Ruine, et une cinquième si l'identité de la Puissance n'est pas cruciale. »
> — EDOC 8

**Note importante** : les notes de bas de tableau indiquent trois niveaux de dissimulation :
1. Mutation dissimulable seulement par des vêtements.
2. Test d'**Athlétisme Complexe (-10)** pour marcher à allure normale (spécifique Pattes).
3. Mutation **non dissimulable**.

### Table Physique étendue (d100)

| Toute Pce | Khorne | Nurgle | Slaanesh | Tzeentch | Nom | Effets |
|---|---|---|---|---|---|---|
| 01–03 | 01–04 | 01–03 | 01–05 | 01–07 | Pattes [1,2] | +1 Mouvement |
| 04 | 05–08 | 04 | 06 | 08–09 | Sang acide | Gagne le Trait de créature Sang corrosif |
| 05–06 | 09 | — | 07 | 10–12 | Bec [3] | Gagne le Trait de créature Morsure +3 |
| 07–10 | 10–15 | 05–07 | 08–10 | 13 | Tête bestiale [3] | Voir table Tête Bestiale |
| 11 | 16–19 | 08 | 11–12 | 14–15 | Extrémités armées [3] | Réduit la Dextérité à 0 de façon permanente. Vous ne pouvez pas être désarmé |
| 12–13 | 20 | 09–10 | 13 | 16 | Grandes oreilles [1] | Gagne le Talent Sens aiguisé (Ouïe) |
| 14–15 | — | 11 | — | 17–19 | Pattes d'oiseau [3] | Gagne le Trait de créature Arboricole |
| 16 | — | 12 | — | 20–21 | Visage sans traits [1] | Gagne le Trait de créature Peur 2 |
| 17 | 21–22 | 13 | 14–15 | 22 | Souffle du feu | Gagne le Trait de créature Souffle 5 (Feu) |
| 18–19 | 23 | 14–16 | — | 23 | Exophtalmie [1] | +10 Initiative |
| 20 | 24–25 | — | — | 24 | Peau ardente [3] | Les créatures ou objets qui vous touchent physiquement doivent réussir un Test d'Athlétisme ou gagner un État En flammes |
| 21–22 | 26–27 | 17–19 | 16–17 | 25–26 | Carapace [1] | +1 PA sur deux Localisations au hasard |
| 23–24 | 28–31 | 20–21 | 18–20 | 27–28 | Griffes [3] | Les mains comptent comme une Arme aux Dégâts équivalents à votre Bonus de Force |
| 25 | — | 22–25 | — | — | Nuage de mouches [3] | Gagne le Trait de créature Perturbant |
| 26 | — | 26–29 | 21–22 | — | Corpulent | -1 Mouvement, +5 Force, +5 Endurance |
| 27–28 | 32 | 30–31 | 23–24 | 29–30 | Crête sur la tête [3] | Gagne le Talent Attirant avec les mutants et les hommes-bêtes |
| 29–30 | 33–35 | 32 | 25–27 | 31–32 | Cri assourdissant | Gagne le Trait de créature Perturbant |
| 31 | 36 | — | 28–29 | 33–34 | Doigts distendus [3] | +10 Dextérité |
| 32–33 | — | 33–34 | 30–32 | 35–36 | Bras élastiques | Toute arme de corps à corps compte comme ayant une Allonge de deux pas supérieure |
| 34 | 37–39 | 35–37 | 33 | 37 | Émacié | -10 Force, +5 Agilité |
| 35 | — | 38–39 | 34–36 | 38–39 | Mauvais œil [3] | Peut lancer le Sort Mauvais œil (LDB 49 p.255) en dépensant 1 Chance, sans Test ; subit une Incantation imparfaite mineure |
| 36 | 40–41 | — | 37 | 40–41 | Articulations supplémentaires | +5 Agilité |
| 37 | 42–43 | 40 | 38–40 | 42–44 | Bouche supplémentaire [1] | Jet sur le Tableau des Localisations |
| 38–39 | — | 41–43 | 41 | 45 | Œil pédonculé [3] | Voit par dessus ou autour des obstacles |
| 40 | — | 44–46 | 42–44 | 46–47 | Tentacule épais [1] | Gagne le Trait de créature Tentacules |
| 41–43 | — | 47–51 | — | 48 | Odeur pestilentielle | Gagne le Trait de créature Perturbant |
| 44 | 44 | 52 | 45–46 | 49 | Fourrure [3] | Ne souffre plus de l'Exposition aux climats froids ; effets de l'Exposition aux climats chauds doublés (LDB 18 l.326-334) |
| 45–47 | — | 53–54 | 47–48 | 50 | Branchies [1] | Peut respirer sous l'eau |
| 48 | 45–47 | — | 49–50 | 51–52 | Peau brillante [3] | Équivaut à la lueur d'une chandelle |
| 49 | 48–50 | 55–56 | — | 53 | Sans tête [3] | Gagne le Trait de créature Peur 2 ; les coups portés à la tête sont considérés comme ratés |
| 50–51 | 51 | 57–58 | 51 | 54 | Sauteur [3] | Mouvement réduit de 2, ne peut être augmenté ; gagne le Trait de créature Bond |
| 52 | — | — | 52–57 | 55 | Beauté surnaturelle | +10 Sociabilité, jamais de cicatrices |
| 53–54 | 52–55 | — | 58–59 | 56 | Peau d'acier | +2 PA à toutes les Localisations, -10 Agilité |
| 55 | 56–58 | 59 | 60–61 | — | Langue pendante [3] | -10 à tous les Tests de Langue en parlant |
| 56–57 | 59 | — | 62–63 | 57–58 | Longs bras [3] | Si armes de même Allonge, la vôtre est considérée comme plus longue (LDB 62 p.297) |
| 58–59 | 60 | — | 64 | 59–60 | Longues jambes [3] | +2 Mouvement |
| 60–61 | — | — | 65 | 61–62 | Long cou [3] | La moitié des coups au corps sont des coups à la tête |
| 62 | 61–63 | 60–61 | 66–67 | 63–64 | Bras multiples [3] | Gagne une Attaque gratuite |
| 63–64 | 64–65 | 62–63 | 68–69 | 65–66 | Jambes multiples [3] | +1 Mouvement |
| 65–66 | 66 | 64–66 | 70 | 67 | Œil unique [1] | -20 CT |
| 67 | — | — | 71–72 | 68–70 | Plumes éparses | Double jet sur le Tableau des Localisations |
| 68–69 | 67 | 67–68 | 73 | — | Crétin [3] | -40 Int (min 10) ; gagne le Trait de créature Stupide |
| 70–71 | 68 | 69 | 74 | — | Tête pointue | Gagne Stupide ; ne peut pas porter de heaume standard ; -5 Int ; -10 Soc ; +1 PA Tête |
| 72 | 69 | 70–72 | — | 71–73 | Visage difforme [1] | Gagne Peur 1 ; -20 Intuition pour ceux qui essaient de détecter vos mensonges |
| 73 | — | 73–78 | — | — | Chair putréfiée | Gagne Peur 3 et -20 Soc |
| 74–75 | 70 | — | 75–77 | 74–76 | Couleurs changeantes [3] | Gagne le Trait de créature Perturbant |
| 76–77 | 71 | 79 | 78 | 77 | Court sur pattes [3] | -1 Mouvement |
| 78–79 | 72–75 | — | — | — | Tête de mort [1] | Gagne le Trait de créature Peur 2 |
| 80 | 76–78 | — | 79–81 | — | Peau hérissée de pointes [1] | Ne peut pas porter d'armure ; +1 PA sur toutes les Localisations ; gagne une attaque gratuite (Arme +4) lors d'une Charge |
| 81–82 | 79 | 80–81 | 82–83 | 78–79 | Mains et pieds à ventouses [1] | Gagne le Trait de créature Grimpant |
| 83–84 | 80–81 | 82–84 | 84–85 | 80–82 | Queue [1] | Gagne le Trait de créature Attaque caudale +3 |
| 85 | 82–84 | — | 86–87 | 83 | Écailles épineuses [1] | -10 Dex ; -10 Soc ; +1 PA à toutes les Localisations |
| 86–87 | 85 | 85–87 | 88–90 | 84 | Trois yeux [1] | Gagne le Talent Sens aiguisé (Vue) |
| 85 | 88 | 86 | 88–89 | — | Peau transparente [3] | Gagne le Trait de créature Peur 2 |
| 89–90 | 87–88 | 90 | 91–92 | 86–87 | Bicéphale [3] | Gagne le Talent Ambidextre |
| 91 | 89–92 | 91–92 | — | 88 | Cornes asymétriques [3] | +1 PA à la tête ; compte comme un Trait Arme dont l'indice est égal à votre BF |
| 92–94 | 93–94 | 93–94 | 93–95 | 89–91 | Peau étrange [3] | Couleur ou texture inhabituelle (orange, rayée, tachetée, à pustules…) |
| 95 | 95–96 | — | 96–97 | 92–95 | Malefrénésie | Gagne le Trait de créature Frénésie ; quand en Frénésie, gagne temporairement une autre mutation aléatoire |
| 96–97 | 97 | 95–96 | 98 | 96 | Pieds palmés [1] | Gagne le Trait de créature Amphibie |
| 98 | 98 | 97–00 | — | — | Suintement de pus | Lancer sur le Tableau de localisation |
| 99 | 99 | — | — | 97 | Groin poilu [1] | +10 Pistage |
| 00 | 00 | — | 99–00 | 98–00 | Ailes [1] | Gagne le Trait de créature Vol 60 |

**Notes de la table :**
1. Mutation dissimulable seulement par des vêtements.
2. Test d'**Athlétisme Complexe (-10)** pour marcher à allure normale (Pattes).
3. Mutation **non dissimulable**.

**Sources RAW** : `EDOC 12 l.63-147`

### Tableau Tête Bestiale (d100, sous-table)

Utilisée quand la table physique étendue indique « Tête bestiale ». Lance sur cette sous-table pour déterminer l'animal.

| Toute Pce | Khorne | Nurgle | Slaanesh | Tzeentch | Animal | Effets |
|---|---|---|---|---|---|---|
| 01–05 | 01–10 | 01–05 | 01–05 | 01–10 | Ours | +1 PA à la tête ; gagne le Trait de créature Morsure +9 |
| 06–15 | 11–25 | 06–20 | 06–10 | 11–20 | Sanglier | +1 PA à la tête ; gagne le Trait de créature Cornes (Défenses) |
| 16–25 | 26–45 | — | 11–15 | 21–30 | Taureau | +1 PA à la tête ; gagne le Trait de créature Cornes |
| 26–30 | 46–60 | 21–35 | 16–25 | 31–40 | Chien | Gagne le Trait de créature Morsure +5 ; gagne le Talent Sens aiguisé (Odorat) |
| 31–35 | 61–65 | 36–40 | 26–35 | 41–50 | Aigle | Gagne le Trait de créature Morsure +4 |
| 36–50 | — | 41–60 | — | 51–60 | Rat | Gagne le Trait de créature Morsure +3 et Infecté |
| 51–55 | — | 61–80 | — | 61–70 | Araignée géante | Gagne le Trait de créature Morsure +3 et Venin (Intermédiaire) |
| 56–80 | 66–80 | 81–95 | 36–75 | 71–80 | Chèvre | Gagne le Trait de créature Cornes |
| 81–95 | 81–99 | — | 76–80 | 81–90 | Loup | +1 PA à la tête ; gagne le Trait de créature Morsure +6 ; gagne le Talent Sens aiguisé (Odorat) |
| 96–00 | 00 | 96–00 | 81–00 | 91–00 | Serpent | +1 PA à la tête ; gagne les Traits de créature Morsure +3 et Venin (Accessible) |

**Sources RAW** : `EDOC 12 l.150-163`

### Table Mentale étendue (d100, par dieu)

| Toute Pce | Khorne | Nurgle | Slaanesh | Tzeentch | Nom | Effets |
|---|---|---|---|---|---|---|
| 01 | — | 01–02 | 01–03 | 01–05 | Fuite aethyrique | Gagne le Talent Sorcier ! ; -5 Sociabilité, -5 Intelligence |
| 02–04 | 01–05 | 03–04 | 04–06 | 06–09 | Esprit animal | Gagne le Trait de créature Bestial pendant 1d10 heures après un échec à un Test lié à la FM |
| 05–08 | 06–09 | 05–07 | 07–10 | 10–11 | Atroces désirs | -5 Sociabilité, -5 Force Mentale |
| 09 | 10–11 | 08–10 | 11–13 | 12–16 | Modèle de corruption | Si soumis à Psychologie, gagne le Trait de créature Corruption (Mineure) ; -10 Sociabilité |
| 10–13 | 12–17 | 11–14 | 14–15 | 17–19 | Bête intérieure | +10 FM ; -5 Soc ; -5 Int |
| 14–15 | 18–21 | 15–17 | 16–19 | 20–21 | Douleur transcendée | Gagne le Trait de créature Insensible à la douleur ; -20 Initiative, -20 Intelligence |
| 16–19 | 22–24 | 18–21 | 20–23 | 22–24 | Âme blasphématoire | Gagne le Trait de créature Haine (Religion) ; +10 FM |
| 20–22 | 25–29 | 22–25 | 24–25 | — | Esprit anéanti | Gagne le Trait Immunité Psychologique pendant 1d10 Rounds lorsque vous prenez un État Brisé ; ensuite subissez 1d10 États Brisé |
| 23–24 | 30–33 | 26–27 | 26–28 | 25–29 | Rêves chaotiques | État Exténué les deux premières heures suivant le réveil chaque jour |
| 25–27 | 34–35 | 28–32 | 29–31 | — | Formication | -5 Initiative, -5 Dextérité |
| 28–30 | 36–38 | — | 32–34 | 30–34 | Imprévisible fantaisiste | -5 Initiative, -5 FM |
| 31–33 | 39–43 | — | 35–37 | — | Haine sporadique | Gagne Haine (Cible) ; lancer sur le Tableau des Obsessions au début de chaque jour |
| 34–35 | — | — | 38–41 | 35–39 | Corruption sublime | Gagne l'État Exténué chaque semaine sans gain de Corruption (ou sans avoir fait gagner de Corruption à autrui) ; perte des États Exténués si l'une ou l'autre situation se produit |
| 36–38 | 44–48 | 33–35 | — | 40–41 | Pulsions de haine | Sujet à Animosité envers toutes les autres races |
| 39–42 | 49–50 | 36–38 | 42–45 | 42–44 | Cœur desséché | +10 FM, -10 Soc |
| 43–47 | — | 39–43 | 46–48 | 45–47 | Désespoir obsédant | Gagne le symptôme Malaise pendant 1d10 heures en cas d'échec à un Test lié à la FM |
| 48–49 | 51–54 | 44–46 | 49–53 | — | Masochisme pressant | Gagne le Trait Belliqueux : impossible de Fuir volontairement (LDB 15 p.165) |
| 50–52 | — | — | 54–58 | 48–52 | Pensées envieuses | -10 Sociabilité |
| 53–55 | — | 47–51 | — | 53–54 | Répugnance persistante | Gagne le Symptôme Nausée pendant 1d10 heures après avoir été confronté à de la saleté |
| 56–58 | — | 52–56 | 59–62 | — | Esprit solitaire | -10 à tous les Tests lorsque le Personnage est seul |
| 59–61 | 55–57 | 57–59 | 63–64 | — | Blocage mental | -10 Intelligence |
| 62–63 | 58–60 | 60–62 | — | 55–58 | Errance mentale | -10 Int, +10 FM ; gagne le Trait Stupide si seul |
| 64–66 | — | 63–66 | 65–67 | 59–61 | Paranoïa galopante | Gagne le Trait Nerveux, +10 Initiative |
| 67–69 | 61–63 | 67–70 | 68–72 | 62–64 | Panique extrême | -10 FM, +10 Agilité |
| 70–72 | 64–66 | 71–74 | 73–76 | 65–66 | Faim intense | Gagne le Trait de créature Affamé |
| 73–76 | 67–68 | 75–78 | 77–78 | 67–71 | Moral en berne | Gagne l'État Brisé en cas d'échec à un Test lié à la FM |
| 77–79 | 69–71 | 79–83 | 79–81 | 72–75 | Maladie de l'âme | Gagne le Symptôme Convulsions pendant 1d10 heures en cas d'échec à un Test lié à la FM |
| 80–82 | 72–75 | 84–85 | 82–83 | 76–80 | Esprit suspicieux | -5 Initiative, -5 Intelligence |
| 83–86 | 76–77 | 86–87 | — | 81–83 | Terribles phobies | Gagne le Trait Effrayé (Cible) ; déterminer la Cible avec un jet sur le Tableau des Obsessions |
| 87–89 | 78–82 | — | 84–87 | 84–86 | Accro à l'adrénaline | +10 FM, -10 Initiative |
| 90–92 | 83–87 | 88–92 | 88–90 | 87–88 | Visions torturées | -10 Initiative |
| 93–94 | 88–92 | 93–97 | 91–94 | 89–93 | Totalement déséquilibré | -20 Soc, +10 FM |
| 95–97 | 93–97 | — | 95–98 | 94–97 | Infinie malveillance | -10 aux Tests ne blessant personne ; +10 sur les Tests visant à blesser |
| 98–00 | 98–00 | 98–00 | 99–00 | 98–00 | Affreusement nerveux | +5 Agilité, -5 Sociabilité |

### Tableau des Obsessions

Jet 2d10, pour Haine sporadique (`EDOC 12 l.217`) et Terribles phobies (`EDOC 12 l.234`) :

| 2d10 | Obsession | 2d10 | Obsession |
|---|---|---|---|
| 2 | Objets inanimés | 12 | Nains |
| 3 | Pauvreté | 13 | Elfes |
| 4 | Feu | 14 | Animaux sauvages |
| 5 | Figures/Symboles de guerre | 15 | Animaux domestiques |
| 6 | Figures/Symboles d'autorité | 16 | Magie |
| 7 | Figures/Symboles religieux | 17 | Maladie |
| 8 | Monstres | 18 | Eau |
| 9 | Mutants | 19 | Richesse |
| 10 | Halflings | 20 | Bonheur |
| 11 | Humains | | |

**Sources RAW** : `EDOC 12 l.170-239`

**Implémente :** [État calculé](../implemente.generated.md#4ecorruptiontableau-des-obsessions)

---

## Magie du Chaos — gain de Corruption à l'apprentissage (LDB Talents)

> « Par accident ou à dessein, vous avez cédé une partie de votre âme à l'un des Dieux Sombres, et pouvez à présent pratiquer les infâmes magies du Chaos. Votre chef de la Ruine vous confère immédiatement l'accès à un seul Sort du Domaine choisi et vous gagnez un Point de Corruption lorsque le Sort s'insinue dans votre esprit. Lorsque vous prenez ce Talent, vous apprenez un autre Sort du Domaine choisi et gagnez un Point de Corruption. »
> — LDB 10 l.707-709

Le Talent **Magie du Chaos (Domaine)** coûte 100 PX par prise et confère **+1 Point de Corruption à chaque apprentissage**.

**Sources RAW** : `LDB 10 l.703-711`

---

## Talent Résistance (Mutation) — LDB 10

> « Votre forte constitution vous permet de survivre plus facilement à une menace spécifique. Vous pouvez réussir automatiquement le premier Test pour résister à la menace spécifiée, telle que Magie, Poison, Maladie, Mutation, à chaque séance de jeu. »
> — LDB 10 l.1020

**Maxi** : Bonus d'Endurance.

Quand la menace choisie est **Mutation** : réussir automatiquement le premier Test de Résistance au seuil par séance de jeu. Si le DR requis est important, utiliser le Bonus d'Endurance comme DR.

**Sources RAW** : `LDB 10 l.1016-1020`

---

## Voir aussi

- [`destin.md`](destin.md) — « Je te renie ! » (§ Dépenser de la Résilience)
- [`psychologie.md`](psychologie.md) — Frénésie (Colère impie), Hostilité (Pulsions de haine), Animosité
- [`etats.md`](etats.md) — État Exténué (Rêves chaotiques, Bête intérieure), État Brisé (Morale douteuse)
- [`traumatisme.md`](traumatisme.md) — Collecteur passif unifié `passiveMods(c)` (trauma.ts) qui lit aussi les mutations

---

## Implémentation — src/engine/corruption.ts

### Confirmé implémenté

| RAW | Code | Verdict |
|---|---|---|
| Points de Corruption sur `Combatant.corruption` | `Combatant.corruption` (engine/types.ts) | **OK** |
| `corruptionGain(level, success, dr)` → points selon niveau/DR | `corruptionGain` | **OK** |
| Seuil `corruption > BFM + BE` → Test Résistance Intermédiaire | `corruptionThresholdExceeded` | **OK** |
| Talent Âme Pure → seuil + niveau | `talentFormule(c, 'corruptionThreshold')` (`src/engine/combatFeatures/talents.ts`) | **OK** |
| Dissolution : -BFM Points, d100 corps/esprit par espèce | `applyMutation` → `mutationKindFor` | **OK** |
| Table corps/esprit par race (Elfe/Halfling/Humain/Nain, Ogre, Gnome) | `natureDeMutationDe` → `mutationKindFor` | **OK** |
| Tirage sur table physique/mentale | `rollMutation(kind, rng)` (data/mutations) | **OK** |
| Limites : physique > BE ou mentale > BFM → damné | `mutationLimitExceeded` → `hero.damned = true` | **OK** |
| PA naturels des mutations (apAll / apLocations) | `mutationArmourBonus(c, loc)` | **OK** |
| Sombre Pacte (gain volontaire pour relancer) | `gainCorruption` + étape `seuilDeCorruption` | **OK** |
| « Je te renie ! : vous pouvez choisir de ne pas développer la mutation obtenue » (LDB 17 l.67) — 1 Résilience, pas de mutation | étape `renierLaMutation` | **OK** |
| Mods passifs via collecteur unifié passiveMods | `passive: GameOp[]` sur `Mutation` (mutations.json) | **OK** |
| Traits de créature via mutation (Tentacule, Stupide…) | `attachMutation` → copie `m.traits` sur `c.traits` | **OK** |
| Traits psychologiques via mutation (Frénésie) | `attachMutation` → `grantPsychTrait` de `m.passive` | **OK** |
| Pulsions de haine : Animosité envers « tous ceux qui ne sont pas de votre race » (LDB 19 l.152 ; EDOC 12 l.219) | `grantPsychTrait` `animosite` sur le Groupe relatif `autres-races` (`relatif: autresRacesQueLePorteur`, `vise`) ; les Races sont les Groupes à marqueur `race` (`racesDe`, `src/engine/groups.ts`) | **OK** |
| Sombres Murmures (LDB 19 l.95-105 — choix OPTIONNEL, refuser garde le PC) | `DialogueChoice.flow` porte `{ op: 'corruption', amount: -1 }` (`src/engine/ops/esprit.ts`) ; le choix EST le dialogue d'auteur (accepter/refuser), rien de plus au moteur | **OK** |
| Absolution (LDB 19 l.167-178 ; l.171 : « Les limites précises de ce qui peut être nécessaire pour perdre de la Corruption sont laissées à l'appréciation du MJ ») | quantité AUTHORABLE : `{ op: 'corruption', amount: -n }` (`applyOps`, `src/engine/ops/esprit.ts`) décrémente `corruption`, plancher 0, sans passer par `ctx.onCorruption` (pas de seuil/mutation sur un retrait) ; éditable au Compendium Godot | **OK** |

### Lectures de Pulsions de haine, recommandées, révisables

#3045 : lectures recommandées et révisables.

- **Qui est d'une autre race** : lecture littérale de `LDB 19 l.152`, « tous ceux qui ne sont pas de votre race ». Toute source qui ne porte aucune des Races du porteur est visée, une source sans Race comprise (une bête, un démon). Lecture contraire, citable (`EDOC 12 l.219`, « envers toutes autres races ») : seules les sources qui portent une autre Race.
- **Un porteur sans Race** : il n'a aucune Race à partager, donc il vise toute source sauf lui-même. C'est la même lecture littérale de `LDB 19 l.152`, appliquée à un porteur sans marqueur `race`. Lecture contraire : un porteur sans Race ne vise personne.
- **Quels Groupes sont des Races** (marqueur `race`, `groups.json`) : ceux qu'un livre nomme race. `humain` (`LDB 05 l.5`, `ADE II 09 l.15`) ; `nain` et `elfe` (`ADE II 09 l.15`, `LDB 05 l.37`, `LDB 05 l.214`) ; `halfling` (`LDB 05 l.214`, `ADE I 02 l.259`) ; `gnome` (`NADJ 14 l.64`, `NADJ 15 l.116`) ; `ogre` (`ADE II 02 l.200`) ; `peau-verte` (`LDB 45 l.24`, « les races peuplant l'Empire comme les peaux-vertes »), seul Groupe qui couvre aussi « les orcs » de `ADE II 09 l.15`, et gobelins et snotlings (`creatures.json`) ; `skaven` (`LDB 84 l.69`, « une race malveillante d'hommes-rats ») ; `homme-bete` (`LDB 83 l.11`, « devant toutes les autres races »). Non marqués : `tileen`, une nation, et `teutogen`, des clans humains (`Middenheim 01 l.49`) ; `elfe-noir`, qu'aucun passage VF ne nomme race, Groupe porté par aucune créature, seulement Cible d'une Animosité. Lecture contraire : un Groupe `orque` distinct (catalogue A1).

### Note : « Écailles Épineuses » — version LDB vs EDOC

La version LDB 19 donne uniquement `+1 PA à toutes les Localisations` (pas de malus). La version EDOC donne `-10 Dex ; -10 Soc ; +1 PA`. La version actuellement dans `mutations.json` suit LDB 19 (source principale). Si la version EDOC est souhaitée pour les PNJ mutants contextualisés, il faudra une entrée distincte.
