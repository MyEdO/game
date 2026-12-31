# Atlas RAW — Avancement (Points d'Expérience)

> Référentiel autosuffisant des règles WFRP4 (RAW). Chaque règle cite `LDB NN l.X` (source = dernier recours). Voir [`sources.md`](../sources.md), [`00-index.md`](00-index.md).
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

Ce fichier couvre tout ce qui concerne **l'acquisition et la dépense de Points d'Expérience (PX)** : gain par le MJ, coûts d'Augmentation (Caractéristique / Compétence / Talent), complétion de Niveau, changement de Carrière, règles hors carrière. Il renvoie à [`carrieres.md`](carrieres.md) pour la structure des Carrières (niveaux, schéma de progression, liste des compétences/talents disponibles) et à [`competences.md`](competences.md) / [`talents.md`](talents.md) pour les définitions.

## Sommaire

- [Vue d'ensemble](#vue-densemble)
- [Gain de PX — attribution par le MJ](#gain-de-px--attribution-par-le-mj)
- [Hommes de main — la moitié des PX de leur Joueur](#hommes-de-main--la-moitié-des-px-de-leur-joueur)
- [Coût des Augmentations — table verbatim](#coût-des-augmentations--table-verbatim)
- [Augmentation de Caractéristique](#augmentation-de-caractéristique)
- [Augmentation de Compétence](#augmentation-de-compétence)
- [Augmentations hors carrière (coût doublé)](#augmentations-hors-carrière-coût-doublé)
- [Augmentation de Talent](#augmentation-de-talent)
- [Compléter un Niveau de Carrière](#compléter-un-niveau-de-carrière)
- [Changer de Niveau au sein de la même Carrière](#changer-de-niveau-au-sein-de-la-même-carrière)
- [Ascension vers le pouvoir (MSRC)](#ascension-vers-le-pouvoir-msrc)
- [Changer pour une Nouvelle Carrière](#changer-pour-une-nouvelle-carrière)
- [Table de synthèse des coûts de Carrière](#table-de-synthèse-des-coûts-de-carrière)
- [Règles optionnelles de scénario (T3 — attribution événementielle)](#règles-optionnelles-de-scénario-t3--attribution-événementielle)

---

## Vue d'ensemble

> « La Carrière de votre Personnage va influer sur son gain en expérience. Chaque Carrière propose trois formes d'Augmentation : *Augmentation de Caractéristique, Augmentation de Compétence* et *Augmentation de Talent* – chacune d'entre elles étant acquise avec des Points d'Expérience (PX). Vous pouvez également utiliser des PX pour Changer de Carrière. Votre Niveau de Carrière détermine quels sont les Caractéristiques, Compétences et Talents disponibles pour vous. »
> — LDB 07 l.37

Les trois formes d'Augmentation partagent le même principe : chaque Augmentation ajoute +1 et coûte un nombre de PX qui dépend du nombre d'Augmentations déjà achetées pour cet élément précis. Les coûts de Caractéristique et de Compétence sont dans le même tableau (à des colonnes différentes) ; les Talents suivent une formule linéaire séparée.

**Sources RAW** : `LDB 07 l.37`

---

## Gain de PX — attribution par le MJ

### Règle

#### Gagner des PX › À la fin de la séance

Le MJ donne des PX à chaque joueur : (LDB 51 l.232)

| La séance | D'ordinaire | Fin d'aventure | Fin de campagne |
|---|---|---|---|
| Insuffisante | 75 | 100 | 150 |
| Bonne | 100 | 150 | 200 |
| Exceptionnelle | 125 | 200 | 250 |

(LDB 51 l.244-249)

- **25 à 50 PX de plus** pour un rôle très bien joué, un beau travail d'équipe, ou quelque chose du genre. (LDB 51 l.234)
- **Une aventure publiée** donne ses propres récompenses. (LDB 51 l.234)

#### Gagner des PX › Tes ambitions

| Ambition réussie | La tienne | Celle du groupe |
|---|---|---|
| À court terme | 50 PX | 50 PX chacun |
| À long terme | 500 PX, ou la retraite | 500 PX chacun |

(LDB 06 l.477, LDB 06 l.479-482, LDB 06 l.519, LDB 06 l.523)

### Preuves

Le MJ attribue les PX à la fin de chaque séance, selon la performance du groupe ; un bonus de 25 à 50 PX récompense l'interprétation ou le travail d'équipe, et une aventure officielle indique ses propres récompenses par séance (`LDB 51 l.232-234`). Valeurs de la table « Récompense en points d'expérience » (`LDB 51 l.242-249`) :

> « À la fin de chaque séance de jeu, vous devriez attribuer des PX à vos Joueurs. »
> — LDB 51 l.232

| Performance | Session normale | Fin d'aventure | Fin de campagne |
|---|---|---|---|
| Insuffisante | 75 | 100 | 150 |
| Bonne | 100 | 150 | 200 |
| Exceptionnelle | 125 | 200 | 250 |

Les tomes de la campagne **L'Ennemi dans l'Ombre** et **Mort sur le Reik** donnent des listes d'objectifs narratifs en fin de chapitre, sans barème générique : chaque chapitre propose ses propres récompenses. Le **Pouvoir derrière le Trône** donne le barème d'aventure le plus détaillé (voir section T3 ci-dessous).

**Lecture retenue** : le scénario déclenche la récompense et choisit la Performance et le bonus, arbitrage de Clément du 2026-11-29 (#5295, #5223). Le barème est la donnée du modèle de progression 4e ; un poste 5e lu pour un héros 4e vaut 0. En 5e : [`../5e/avancement.md`](../5e/avancement.md#awarding-xp--barème-de-récompense).

**Sources RAW** : barème générique = `LDB 51 l.232-249` ; barème T3 = `PDT 74 l.3-9, PDT 75 l.3-51`.

**Implémente :** [État calculé](../implemente.generated.md#4eavancementgain-de-px-attribution-par-le-mj)

---

## Hommes de main — la moitié des PX de leur Joueur

### Règle

#### Gagner des PX › Un Homme de main

**Il gagne la moitié de tes PX**, arrondie à l'inférieur, et c'est toi qui les dépenses pour lui. Si ton Personnage meurt, il peut devenir le suivant. (LDB 75 l.11)

### Preuves

Un Homme de main est un membre permanent du groupe (Mercenaire, compagnon, ami, animal familier ou autre PNJ). Il peut avoir une fiche de Personnage complète, et il est lié à un Joueur. Il gagne la moitié des PX de ce Joueur, arrondie à l'inférieur, et c'est le Joueur qui les dépense pour lui. Si le Personnage du Joueur meurt, l'Homme de main peut devenir son PJ de remplacement (`LDB 75 l.11`).

> « Les Hommes de main sont des Mercenaires, des compagnons, des amis, des animaux familiers ou d'autres PNJ qui sont effectivement des membres permanents de votre groupe. Contrairement aux PNJ, les Hommes de main peuvent avoir des fiches de Personnages complètes, comme les PJ, et sont généralement liés à un Joueur, que ce soit comme employé, ami, proche ou autre. Les Hommes de main gagnent la moitié des PX de ce Joueur, arrondie à l'inférieur, que le Joueur peut dépenser pour le compte de l'Homme de main. »
> — LDB 75 l.11

**Lecture retenue (ingénierie, révisable, #4907 du 2026-11-30, complétée le 2026-12-02)** :
- La moitié des PX du Joueur est le **seul** revenu en PX de l'Homme de main. Il n'est la cible d'aucun gain direct : ni récompense de séance, ni Ambition de groupe, ni ses propres Ambitions personnelles, ni son propre Événement d'intermède à PX.
- L'Homme de main reçoit ⌊N/2⌋ de chaque gain de N PX de son patron, où que chacun soit placé, au groupe ou en réserve. Après le report d'une victoire, la cible `groupe` d'une récompense inclut la réserve : défaut préexistant, suivi en #5649.
- L'arrondi à l'inférieur s'applique à **chaque gain** du Joueur, au moment où il le reçoit : deux gains de 25 PX rapportent 24 PX, pas 25.
- Un gain négatif (perte de PX) du patron ne touche pas l'Homme de main : le livre ne dit que « gagnent ».
- Le lien se pose sur une fiche complète. Le Mercenaire au profil rapide de `LDB 75 l.7` n'en est pas un.
- Seules les bêtes-compagnons qui combattent avec le groupe sont des Hommes de main (tranché par Clément le 2026-12-02, #4907).
- Une bête-compagnon est un Homme de main sans PX : sans carrière, elle ne peut rien acheter (`LDB 76 l.9` ; arbitrage de Clément du 2026-12-02, #4907 : « Sans carrière ils ne peuvent rien acheter. D'ailleurs peut etre pas besoin de leur donner de l'xp dans ces conditions »).

**Sources RAW** : `LDB 75 l.11`. En 5e, le même texte : [`../5e/avancement.md`](../5e/avancement.md#hommes-de-main-henchmen).

**Voir aussi** : paie des Mercenaires → [`economie.md`](economie.md#mercenaires--paie-au-statut-et-paie-double-du-danger) ; personnalisation d'une créature → [`bestiaire.md`](bestiaire.md).

**Implémente :** [État calculé](../implemente.generated.md#4eavancementhommes-de-main-la-moitie-des-px-de-leur-joueur)

---

## Coût des Augmentations — table verbatim

### Règle

#### Dépenser tes PX › Caractéristiques et Compétences

**Une Augmentation donne +1.** Son prix monte avec celles que tu as déjà prises dans cette Caractéristique ou cette Compétence. (LDB 07 l.45, LDB 07 l.47, LDB 07 l.78, LDB 07 l.80)

| Déjà prises | Caractéristique | Compétence |
|---|---|---|
| 0 à 5 | 25 PX | 10 PX |
| 6 à 10 | 30 PX | 15 PX |
| 11 à 15 | 40 PX | 20 PX |
| 16 à 20 | 50 PX | 30 PX |
| 21 à 25 | 70 PX | 40 PX |
| 26 à 30 | 90 PX | 60 PX |
| 31 à 35 | 120 PX | 80 PX |
| 36 à 40 | 150 PX | 110 PX |
| 41 à 45 | 190 PX | 140 PX |
| 46 à 50 | 230 PX | 180 PX |
| 51 à 55 | 280 PX | 220 PX |
| 56 à 60 | 330 PX | 270 PX |
| 61 à 65 | 390 PX | 320 PX |
| 66 à 70 | 450 PX | 380 PX |
| 71 et plus | 520 PX | 440 PX |

(LDB 07 l.51-70)

**Il n'y a pas de maximum.** (LDB 07 l.49, LDB 07 l.84)

### Preuves

Table copiée verbatim depuis `LDB 07 l.51-70` (colonne « Augmentations » = nombre d'Augmentations **déjà achetées** pour cet élément avant d'acheter la prochaine) :

| Augmentations déjà achetées | Coût Caractéristiques (PX) | Coût Compétences (PX) |
|---|---|---|
| 0 à 5 | 25 | 10 |
| 6 à 10 | 30 | 15 |
| 11 à 15 | 40 | 20 |
| 16 à 20 | 50 | 30 |
| 21 à 25 | 70 | 40 |
| 26 à 30 | 90 | 60 |
| 31 à 35 | 120 | 80 |
| 36 à 40 | 150 | 110 |
| 41 à 45 | 190 | 140 |
| 46 à 50 | 230 | 180 |
| 51 à 55 | 280 | 220 |
| 56 à 60 | 330 | 270 |
| 61 à 65 | 390 | 320 |
| 66 à 70 | 450 | 380 |
| 71 et + | 520 | 440 |

> « Les Augmentations coûtent 25 PX chacune, et ce sera le cas pour chaque Point acquis, tant que votre nombre précédent d'Augmentation est compris entre 0 et 5. »
> — LDB 07 l.47

**Sources RAW** : `LDB 07 l.51-70`

**Aucun plafond maximum** : le LDB précise explicitement qu'aucune limite au nombre d'Augmentations n'est imposée, « même si les niveaux les plus élevés se révèlent extrêmement onéreux » (`LDB 07 l.49`).

---

## Augmentation de Caractéristique

> « Le coût en PX d'une Augmentation de Caractéristique est indiqué dans le tableau de Coût des Augmentations de Caractéristique et Compétence, et dépend du nombre d'Augmentations de Caractéristique déjà achetées pour cette dernière. »
> — LDB 07 l.45

> « Chaque Augmentation de Caractéristique ajoute +1 à la Caractéristique associée. »
> — LDB 07 l.47

**Disponibilité** par Niveau de Carrière (schéma de progression, `LDB 07 l.41-43`) :

- **Niveau 1** : les 3 Caractéristiques marquées `h` (icône de base).
- **Niveau 2** : + la Caractéristique marquée d'un symbole cuivré.
- **Niveau 3** : + la Caractéristique marquée d'un symbole argenté.
- **Niveau 4** : + la Caractéristique marquée d'un symbole doré.

Les Caractéristiques des niveaux inférieurs restent disponibles aux niveaux supérieurs (cumul ascendant). Les Caractéristiques non disponibles peuvent être achetées hors carrière au double du coût.

> **Note** : le Tir (CT) et le Combat (CC) sont historiquement appelés « Capacités » mais sont bien des Caractéristiques et s'augmentent au même coût. (`LDB 07 l.72`)

**Sources RAW** : `LDB 07 l.41-72`

**Voir aussi** : [`carrieres.md`](carrieres.md) pour la structure du Schéma de Progression par Carrière.

**Implémente :** [État calculé](../implemente.generated.md#4eavancementaugmentation-de-caracteristique)

---

## Augmentation de Compétence

> « Le coût en PX d'une Augmentation de Compétence est indiqué dans le tableau de Coût des Augmentations de Caractéristiques et Compétences, et dépend du nombre d'Augmentations de Compétence que vous avez déjà achetées pour lui attribuer. »
> — LDB 07 l.78

> « Chaque Augmentation de Compétence ajoute +1 à votre niveau de Compétences. Ainsi, si vous avez acheté 9 Augmentations en Discrétion et que votre Discrétion était de 31, votre Discrétion atteint donc 40. Les 5 premières Augmentations vous coûtent 10 PX chacune, et les 4 suivantes 15 PX. »
> — LDB 07 l.80

**Disponibilité** : les Compétences de tous les Niveaux de Carrière **jusqu'au courant inclus** sont accessibles. Un personnage au Niveau 3 peut augmenter les Compétences des Niveaux 1, 2 et 3 (`LDB 07 l.76`). Chaque Spécialisation est une Compétence distincte (LDB 09 l.44).

> **Note** : une des Compétences du 1er Niveau de Carrière est écrite en italique — c'est la Compétence de Carrière « que vous utiliserez pour Gagner de l'argent » (`LDB 07 l.82`).

**Sources RAW** : `LDB 07 l.75-84`

**Voir aussi** : [`competences.md`](competences.md) pour la définition des Compétences et la règle des Spécialisations.

**Implémente :** [État calculé](../implemente.generated.md#4eavancementaugmentation-de-competence)

---

## Augmentations hors carrière (coût doublé)

### Règle

#### Dépenser tes PX › Hors de ta Carrière

- **Caractéristiques et Compétences** : le double du prix, si le MJ est d'accord. Il peut demander que tu trouves un mentor. (LDB 07 l.89, LDB 07 l.91)
- **Talents** : pas avec des PX seuls. Il faut l'Activité *Apprentissage particulier*, entre deux aventures. (LDB 07 l.93)

### Preuves

> « Si le MJ est d'accord, cela ne pose aucun problème, mais, dans ce cas, le coût en est doublé. De plus, le MJ peut exiger que vous trouviez un mentor qui puisse vous enseigner cette formation inhabituelle. »
> — LDB 07 l.89

> « Les Augmentations de Caractéristique et de Compétence hors Carrière coûtent le double de PX indiqués dans le Tableau de Coût des Augmentations de Caractéristique et Compétence. »
> — LDB 07 l.91

> « Normalement, il n'est pas possible d'acheter des Talents hors Carrière avec des PX, même si les Activités Entraînement et Apprentissage particulier du Chapitre 6 offrent la possibilité d'en acheter comme s'il s'agissait d'Augmentations de Carrière et permettent également d'apprendre des Talents hors Carrière. »
> — LDB 07 l.93

Résumé :
- **Caractéristiques hors carrière** : coût × 2 (avec accord du MJ, éventuellement mentor requis).
- **Compétences hors carrière** : coût × 2 (avec accord du MJ, éventuellement mentor requis).
- **Talents hors carrière** : **impossibles** avec des PX en jeu normal. Les Activités **Entraînement** et **Apprentissage particulier** (ch. 6) constituent l'exception.

**Sources RAW** : `LDB 07 l.88-93`

**Implémente :** [État calculé](../implemente.generated.md#4eavancementaugmentations-hors-carriere-cout-double)

---

## Augmentation de Talent

### Règle

#### Dépenser tes PX › Talents

- **La première fois** : 100 PX. (LDB 07 l.107)
- **Le même Talent encore** : 200 PX la deuxième fois, 300 PX la troisième, et ainsi de suite. (LDB 07 l.105, LDB 07 l.107)
- **Certains Talents** ne se prennent qu'une fois : leur fiche le dit. (LDB 07 l.109)

#### Dépenser tes PX › Ce que ta Carrière te permet

- **Caractéristiques** : trois au premier niveau, puis une de plus à chaque niveau. (LDB 07 l.41, LDB 07 l.43)
- **Compétences** : celles de ton niveau et des niveaux d'avant. (LDB 07 l.76)
- **Talents** : ceux de ton niveau actuel seulement. (LDB 07 l.103)

### Preuves

> « Les Augmentations de Talent coûtent 100 PX + 100 PX par Augmentation déjà achetée pour ce Talent. »
> — LDB 07 l.105

> « La première fois que vous achetez un nouveau Talent (pour 100 PX), cela vous donne accès aux règles spéciales de ce Talent. Si vous achetez un Talent à plusieurs reprises (il vous en coûtera 200 PX la deuxième fois et 300 PX la troisième fois), vous aurez accès aux capacités supplémentaires indiquées dans la description du Talent. »
> — LDB 07 l.107

Formule : **coût de la N+1ᵉ acquisition = 100 × (N + 1)** où N = nombre d'acquisitions déjà faites.

| Acquisition | Coût |
|---|---|
| 1ʳᵉ (nouveau Talent) | 100 PX |
| 2ᵉ | 200 PX |
| 3ᵉ | 300 PX |
| Nᵉ | N × 100 PX |

**Disponibilité** : les Talents ne sont disponibles **qu'au Niveau de Carrière où ils sont listés** (`LDB 07 l.103`). Un personnage Niveau 3 ne peut acheter que les Talents du Niveau 3 (pas des niveaux inférieurs déjà franchis).

> « Les Talents ne sont disponibles que lorsque vous avez atteint le niveau de Carrière où ils sont indiqués. Ainsi, si vous êtes un Apothicaire de Renom, vous ne pouvez acheter que les Talents indiqués sous Apothicaire de Renom et pas ceux indiqués sous Apprenti Apothicaire, Apothicaire ou Maître Apothicaire. »
> — LDB 07 l.103

> **Note** : certains Talents ne peuvent pas être achetés plusieurs fois — voir la description de chaque Talent. (`LDB 07 l.109`)

**Sources RAW** : `LDB 07 l.100-109`

**Voir aussi** : [`talents.md`](talents.md) pour la liste des Talents et les restrictions de multi-achat.

**Implémente :** [État calculé](../implemente.generated.md#4eavancementaugmentation-de-talent)

---

## Compléter un Niveau de Carrière

### Règle

#### Monter de niveau › Finir ton niveau

Ton niveau est fini quand tu as : (LDB 07 l.124)

- **toutes les Caractéristiques** qu'il t'ouvre, au nombre d'Augmentations demandé ; (LDB 07 l.124)
- **huit des Compétences** qu'il t'ouvre, au même nombre ; (LDB 07 l.124)
- **un Talent** de ce niveau. (LDB 07 l.124)

| Niveau de Carrière | Augmentations dans chacune |
|---|---|
| 1 | 5 |
| 2 | 10 |
| 3 | 15 |
| 4 | 20 |

(LDB 07 l.126-131)

**Une Carrière à plus de huit Compétences**, comme Frère Loup : huit suffisent. Pour finir le premier niveau, celle qui te fait gagner de l'argent, en italique, doit en être. (MCLB 54 l.17) <!-- 4e -->

**Rien ne t'oblige à monter** : tu peux garder ton niveau aussi longtemps que tu veux. (LDB 07 l.133)

### Preuves

> « Compléter une Carrière signifie que vous maîtrisez votre vocation actuelle et que vous êtes prêt à en embrasser une nouvelle. »
> — LDB 07 l.122

Pour compléter un Niveau de Carrière, il faut (`LDB 07 l.124`) :

1. Avoir le nombre d'Augmentations requis **dans toutes les Caractéristiques de Carrière** disponibles à ce Niveau.
2. Avoir le même nombre d'Augmentations dans **au moins 8 des Compétences** disponibles (cumulées jusqu'au Niveau courant).
3. Posséder **au moins 1 Talent** du Niveau courant.

**Table des Augmentations requises** (verbatim `LDB 07 l.126-131`) :

| Niveau | Augmentations requises (par Caractéristique et Compétence) |
|---|---|
| 1 | 5 |
| 2 | 10 |
| 3 | 15 |
| 4 | 20 |

> **Note** : achever un Niveau n'oblige pas à changer de Carrière. On peut rester au Niveau 1 indéfiniment si on le souhaite. (`LDB 07 l.133`)

**Sources RAW** : `LDB 07 l.121-133`

**Implémente :** [État calculé](../implemente.generated.md#4eavancementcompleter-un-niveau-de-carriere)

---

## Changer de Niveau au sein de la même Carrière

### Règle

#### Monter de niveau › Passer au suivant

- **Niveau fini** : 100 PX pour le niveau suivant, ou pour n'importe quel niveau plus bas. (LDB 07 l.137)
- **Sauter un niveau** : seulement si le MJ est d'accord, d'habitude après un événement de la partie. 100 PX si ton niveau est fini, 200 sinon. (LDB 07 l.140)

### Preuves

> « Si vous avez achevé votre Niveau de Carrière actuel, vous pouvez passer au Niveau de Carrière suivant, ou à n'importe quel Niveau de Carrière inférieur pour 100 PX. Donc, si vous avez achevé Chasseur (Chasseur Niveau 2), vous pouvez passer à Pisteur (Chasseur Niveau 3) ou à Traqueur (Chasseur Niveau 1) pour 100 PX, mais pas à Maître de la Chasse (Chasseur Niveau 4). »
> — LDB 07 l.137

Règles précises :

- **Niveau suivant** : possible uniquement si le Niveau actuel est **complété** ; coût 100 PX.
- **Niveau inférieur** : toujours possible pour 100 PX (sans condition de complétion).
- **Saut de Niveau** (sauter un Niveau) : normalement **interdit** sauf avec l'accord du MJ, justifié par des événements narratifs (`LDB 07 l.140`).

> « Avec l'accord du MJ, vous pouvez également sauter des Niveaux de Carrière, fait normalement expliqué par des événements dans le jeu. »
> — LDB 07 l.140

Coût d'un saut accordé par le MJ : 100 PX si le Niveau courant est achevé, 200 PX sinon (`LDB 07 l.140`).

**Sources RAW** : `LDB 07 l.136-139`, `LDB 07 l.140`

**Implémente :** [État calculé](../implemente.generated.md#4eavancementchanger-de-niveau-au-sein-de-la-meme-carriere)

---

## Ascension vers le pouvoir (MSRC)

### Règle

#### Monter de niveau › Guerrier de Tzeentch

**Il faut aussi une offrande à chaque niveau** : un acte majeur de corruption et de changement, comme gagner un citoyen loyal à la cause ou soulever une région. Le MJ juge s'il suffit. (MSRC 61 l.177)

### Preuves

Propre à la Carrière de Guerrier de Tzeentch (`MSRC 61 l.171`, schéma `MSRC 61 l.197`) : monter d'un Niveau y exige, en plus des PX, une offrande.

> « Il ne suffit pas de dépenser les Points d'Expérience requis pour progresser dans cette Carrière : les Puissances de la Ruine exigent davantage de leurs adeptes élus. Un acte majeur de corruption et de changement, faisant office d'offrande à Tzeentch, est nécessaire chaque fois que vous souhaitez passer à un niveau supérieur. Vous pouvez, par exemple, recruter un ancien citoyen loyal qui se dévouera à la cause du changement ou fomenter une rébellion qui verra des duchés entiers se détacher du giron de l'Empire. Les détails sont du ressort de votre MJ : lui seul peut juger de la satisfaction de Tzeentch à l'égard des exploits de votre Personnage. »
> — MSRC 61 l.177

Le jugement de l'acte est laissé au MJ : arbitrage maison à la règle optionnelle `ascension-vers-le-pouvoir`.

**Sources RAW** : `MSRC 61 l.175-177`

**Implémente :** [État calculé](../implemente.generated.md#4eavancementascension-vers-le-pouvoir-msrc)

---

## Changer pour une Nouvelle Carrière

### Règle

#### Changer de Carrière › Le prix

| Nouvelle Carrière, au niveau 1 | Niveau fini | Niveau pas fini |
|---|---|---|
| De la même Classe | 100 PX | 200 PX |
| D'une autre Classe | 200 PX | 300 PX |

(LDB 07 l.144, LDB 07 l.156-159)

- **Au même niveau** dans une autre Carrière de ta Classe : 100 PX, si ton niveau est fini et que le MJ est d'accord. Certaines Carrières, comme Sorcier, demandent les bases d'abord. Les Talents des niveaux que tu sautes te restent fermés. (LDB 07 l.148)
- **Le MJ** peut demander ce qui, dans la partie, explique le changement. (LDB 07 l.146)

#### Changer de Carrière › Entre deux aventures

**Avec l'Activité *Changement de Carrière*** et l'accord du MJ, tu prends n'importe quel niveau qui colle à ton histoire. C'est gratuit si ton niveau est fini, 100 PX sinon. (LDB 23 l.106)

### Preuves

> « Si vous avez achevé votre Niveau de Carrière actuel, vous pouvez faire vos débuts au premier Niveau d'une autre Carrière de votre Classe pour 100 PX, ou pour 200 PX si vous n'avez pas achevé votre Niveau de Carrière actuel. Si vous voulez commencer le premier Niveau d'une Carrière d'une Classe différente, il vous en coûtera 100 PX supplémentaires. »
> — LDB 07 l.144

> « votre MJ pourra vous demander de justifier tout changement de Carrière par des événements qui se produiront en cours de jeu »
> — LDB 07 l.146

**Cas particulier — même Niveau dans une autre Carrière** : si le Niveau actuel est achevé et avec l'accord du MJ, il est possible de rejoindre le même Niveau de Carrière d'une autre Carrière de la même Classe pour 100 PX (`LDB 07 l.148`). Restrictions : certaines Carrières exigent les bases préalables (ex. Sorcier) ; les Talents des Niveaux non parcourus ne sont pas disponibles.

**Activité « Changement de Carrière »** : entre deux aventures, le changement peut aussi s'effectuer via l'Activité Changement de Carrière (`LDB 23 l.102`).

**Récapitulatif des règles de cible** :

- Nouvelle Carrière → **1er Niveau uniquement** (sauf cas particulier ci-dessus).
- Même Classe : coût de base (100 ou 200 PX selon complétion).
- Classe différente : +100 PX.

**Sources RAW** : `LDB 07 l.144-148`

**Implémente :** [État calculé](../implemente.generated.md#4eavancementchanger-pour-une-nouvelle-carriere)

---

## Table de synthèse des coûts de Carrière

Verbatim depuis `LDB 07 l.152-159` (tableau « Coût des Changements de Carrière et de Talent ») :

| Progression | Coût en PX |
|---|---|
| +1 Augmentation de Talent | 100 PX + 100 PX par fois où le Talent a déjà été pris |
| Quitter une Carrière achevée | 100 PX |
| Quitter une Carrière inachevée | 200 PX |
| Embrasser une nouvelle Classe | +100 PX |

**Sources RAW** : `LDB 07 l.152-159`

**Implémente :** [État calculé](../implemente.generated.md#4eavancementtable-de-synthese-des-couts-de-carriere)

---

## Règles optionnelles de scénario (T3 — attribution événementielle)

Le **Pouvoir derrière le Trône** (Tome 3) propose en Annexe IV le barème de PX le plus structuré des tomes autorisés. Il s'agit d'une liste d'objectifs narratifs et de fourchettes d'attribution, non d'une règle générique — chaque scénario peut établir le sien.

> « Les Points d'Expérience suivants peuvent être octroyés pendant l'aventure, en général à la fin de chaque session de jeu. Ces récompenses permettent aussi aux Joueurs d'avoir une idée de la progression du scénario. N'hésitez pas à attribuer des Points d'Expérience supplémentaires aux Personnages qui font preuve d'un grand sens de l'observation, proposent de bonnes idées, ou de façon générale, rendent le jeu plus agréable pour tout le monde. »
> — PDT 74 l.5

**Barème T3 — Jeu de rôle** (`PDT 74 l.7-10`) :

| Type de session | PX attribués |
|---|---|
| Session à fort jeu de rôle | 70 à 100 PX |
| Session mixte (RP + action) | 30 à 50 PX |
| Excellente interprétation individuelle | jusqu'à 70 PX supplémentaires par Personnage |

**Barème T3 — Objectifs narratifs** (sélection représentative, `PDT 75 l.4-51`) :

| Objectif | PX |
|---|---|
| Rencontres mineures (par rencontre) | 10 à 30 PX |
| Obtenir le soutien d'un PNJ majeur | 15 à 60 PX (selon importance) |
| Victoire sur un adversaire important | 30 à 50 PX |
| Défaite d'un boss principal (Wasmeier) | 50 PX |
| Empêcher un assassinat capital | 40 PX |
| Récompense finale (complot déjoué) | 200 PX + 1 Point de Destin |
| Bonus documents secrets trouvés | +100 PX + 1 Point de Destin |

> « Les Personnages reçoivent chacun 200 Points d'Expérience et 1 Point de Destin pour avoir déjoué un complot visant la chute de la ville. S'ils ont trouvé tous les documents secrets de Wasmeier, ils obtiennent 100 Points d'Expérience et 1 Point de Destin supplémentaires. »
> — PDT 75 l.70

**Une nuit à l'Opéra** (*Nuits agitées et dures journées*) donne le même genre de liste, à titre indicatif (`NADJ 30 l.7-24`) :

| Objectif | PX |
|---|---|
| Déjouer le complot de la bombe de Dammenblatz | 50 |
| Contrecarrer les étudiants en artillerie, à chaque fois | 10 |
| Éviter la vengeance d'Edvard Lowenhertz | 30 |
| Capturer Edvard ; Edwina | 10 chacun, 5 pour les tuer |
| Déjouer l'attaque de Kavenner sur Rechtshandler | 20 |
| Révéler que Kavenner est un cultiste de Slaanesh | 20 |
| Éviter un incident entre les Toppenheimer et Pfeifraucher, chacun | 10 |
| Garder Albrecht Oldenhaller en vie, à l'abri des cultistes de Nurgle | 10 |
| Empêcher la confrontation entre Hubkind, la Comtesse et la Gravin | 30 |
| Persuader Hubkind de poursuivre l'*Ordo Ultima* ou le culte de Nurgle | 20 |
| Empêcher le vol des clés du professeur Pakker | 15 |

> « n'hésitez pas à attribuer des PX à tout ceux qui le méritent, en utilisant le montant des récompenses ci-dessus à titre indicatif. »
> — NADJ 30 l.22

**Sources RAW** : `PDT 74 l.3-9, PDT 75 l.3-65`, `NADJ 30 l.7-22`

**Implémente :** [État calculé](../implemente.generated.md#4eavancementregles-optionnelles-de-scenario-t3-attribution-evenementielle)

---

## Voir aussi

- [`carrieres.md`](carrieres.md) — structure des Carrières, Schéma de Progression, Classes, Statut.
- [`competences.md`](competences.md) — liste des Compétences, Spécialisations (identité par spec).
- [`talents.md`](talents.md) — liste des Talents, plafonds de multi-achat, effets des niveaux supplémentaires.
- [`activites.md`](activites.md) — Activités entre aventures : Changement de Carrière, Entraînement, Apprentissage particulier (voies d'achat de Talents hors carrière).

---

## Implémente

Module principal : `src/engine/advancement.ts`

| Fonction | Règle couverte | Ref code |
|---|---|---|
| `ADVANCE_COST_TABLE` | Table des coûts verbatim | `LDB 07 l.51-70` |
| `advanceCost(n, kind, inCareer, discount)` | Coût de la N+1ᵉ Augmentation ; ×2 hors carrière | `LDB 07 l.45/78/91` |
| `buyCharAdvance(hero, char, inCareer)` | Achat d'une Augmentation de Caractéristique | `LDB 07 l.45-72` |
| `buySkillAdvance(hero, ref, inCareer, discount)` | Achat d'une Augmentation de Compétence (par spec distincte) | `LDB 07 l.78-84`, `LDB 09 l.44` |
| `talentCost(timesAlready)` | Coût d'une Augmentation de Talent | `LDB 07 l.105` |
| `buyTalent(hero, talentName)` | Achat d'une Augmentation de Talent | `LDB 07 l.100-109` |
| `careerCompletionAdvances(level)` | Augmentations requises pour compléter (5 × niveau) | `LDB 07 l.126-131` |
| `isCareerLevelComplete(hero, level, opts)` | Conditions de complétion d'un Niveau | `LDB 07 l.124` |
| `careerChangeCost(completed)` | Coût de base d'un changement de Carrière | `LDB 07 l.118` |
| `validateCareerChange(hero, newCareer, newLevel, ctx)` | Règles de cible + surcoût Classe différente | `LDB 07 l.137`, `LDB 07 l.152-159` |
| `changeCareer(hero, newCareer, newLevel, ctx)` | Application du changement (mute le héros) | `LDB 07 l.137`, `LDB 07 l.140` |

**Refs code dans le fichier** :
- `LDB 09 l.42` (Spécialisation = Compétence distincte)
- `LDB 07 l.118` (coût de base : 100 PX si complété, 200 sinon)
- `LDB 07 l.137` (Niveau suivant ou inférieur au sein de la même Carrière)
- `LDB 07 l.140` (saut de Niveau accordé par le MJ)
- `LDB 07 l.144` (1er Niveau d'une autre Carrière ; +100 PX si la Classe diffère)
- `LDB 07 l.148` (même Niveau d'une autre Carrière de la Classe, accord du MJ)
