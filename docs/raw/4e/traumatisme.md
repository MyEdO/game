# Atlas RAW — Traumatisme & Blessures critiques (LDB 18)

> Référentiel **scoped** des règles WFRP4 (RAW) du **chapitre 18 — Traumatisme** du Livre de base,
> à usage d'agent (vérifier que le code respecte le RAW). Chaque règle cite `LDB 18 l.X-Y`
> (l = lignes du fichier `Source/Warhammer v4 - Livre de base version corrigee/18 - Traumatisme.md`).
> Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> ⚠️ **Tables de Critiques** (Tête / Bras / Torse / Jambe, `LDB 18 l.56-186`) — déjà transcrites verbatim dans
> **[combat.md § Critiques et Frappe Mortelle](combat.md#critiques-et-frappe-mortelle)** (lignes 542–641).
> Ce fichier ne les re-transcrit **pas** — renvoi systématique.
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Points de Blessure — perte, réduction, À Terre et Inconscient](#1-points-de-blessure--perte-réduction-à-terre-et-inconscient)
- [Blessures Critiques — déclenchement et overflow](#2-blessures-critiques--déclenchement-et-overflow)
- [Retenir ses coups](#3-retenir-ses-coups)
- [Tableaux des Critiques — renvoi](#4-tableaux-des-critiques--renvoi)
- [Mort — condition et mort lente](#5-mort--condition-et-mort-lente)
- [Option : Mort Subite](#6-option--mort-subite)
- [Fractures (Mineure / Majeure)](#7-fractures-mineure--majeure)
- [Déchirures musculaires (Mineure / Majeure)](#8-déchirures-musculaires-mineure--majeure)
- [Amputation — choc, traitement et séquelles permanentes](#9-amputation--choc-traitement-et-séquelles-permanentes)
- [Guérison des Points de Blessure](#10-guérison-des-points-de-blessure)
- [Guérison des Blessures Critiques — Aide Médicale et Chirurgie](#11-guérison-des-blessures-critiques--aide-médicale-et-chirurgie)
- [Exposition (chaleur et froid)](#12-exposition-chaleur-et-froid)
- [Faim et Soif](#13-faim-et-soif)
- [Noyade et Suffocation](#14-noyade-et-suffocation)

---

## 1. Points de Blessure — perte, réduction, À Terre et Inconscient

### Règle

#### Perdre des Blessures › Combien tu en perds

**1 Dégât, c'est 1 Blessure perdue.** D'habitude, retire d'abord ton Bonus d'Endurance et tes Points d'Armure à l'endroit touché. (LDB 18 l.13)

**Exemple.** 10 Dégâts au bras, Bonus d'Endurance 3, 1 Point d'Armure : tu perds 6 Blessures. (LDB 18 l.13)

**Jamais sous 0.** Et perdre des Blessures ne donne aucun malus. (LDB 18 l.19, LDB 18 l.298)

#### Perdre des Blessures › À 0 Blessure

1. **Tu tombes À Terre**, et tu ne peux pas te relever avant d'avoir guéri 1 Blessure. (LDB 18 l.15) <!-- id: zero-terre -->
2. **Si personne ne te guérit**, tu tombes Inconscient après ton Bonus d'Endurance en Rounds, jusqu'à guérir 1 Blessure. (LDB 18 l.15) <!-- id: zero-inconscient -->

**Un coup de plus qui te blesse** : une Blessure critique. (LDB 18 l.17) <!-- id: zero-coup -->

**Tout coup de plus qui te blesse** : une Blessure critique, avec +10 au lancer par Blessure. (AA 45 l.5, AA 45 l.15) <!-- remplace: zero-coup --> <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->

### Preuves

**Formule de base** (`LDB 18 l.12-19`) :

> Dégâts infligés − Bonus d'Endurance (BE) − PA = PB perdus

BE et PA réduisent les Dégâts **sauf indication contraire** (certaines règles les ignorent explicitement : Blessures critiques overflow, Suffocation, Exposition — voir sections ci-dessous).

**À 0 PB** (`LDB 18 l.15`) : le personnage gagne l'État **À Terre** s'il ne le possède pas déjà. Il ne peut pas s'en débarrasser tant qu'il n'a pas récupéré au moins 1 PB. Si aucune guérison ne survient **avant un nombre de Rounds égal à son BE**, il gagne l'État **Inconscient**. Il ne reprend pas conscience tant qu'il n'a pas récupéré au moins 1 PB.

> « Si vous perdez tous vos Points de Blessure, les atteintes vous accablent et vous gagnez l'État *À Terre* si vous ne le possédez pas déjà. […] si vous n'êtes pas guéri avant un nombre de Rounds égal à votre Bonus d'Endurance, vous perdrez connaissance, et gagnerez l'État *Inconscient*. » — `LDB 18 l.15`

**Minimum 0** (`LDB 18 l.19`) : les PB ne passent jamais en négatif au runtime — le minimum est 0. La valeur « négative fictive » est calculée uniquement pour le modificateur d'overflow sur les Critiques (§ 2).

**Sources RAW** : `LDB 18 l.12-19`.

**Voir aussi** : États À Terre / Inconscient → [etats.md](etats.md) (LDB 16) ; [Guérison des PB](#10-guérison-des-points-de-blessure).

**Implémente :** [État calculé](../implemente.generated.md#4etraumatisme1-points-de-blessure-perte-reduction-a-terre-et-inconscient)

---

## 2. Blessures Critiques — déclenchement et overflow

### Règle

#### Subir une Blessure critique › Quand

- **Un Coup critique** : ton adversaire fait un double réussi, même s'il te reste des Blessures. (LDB 18 l.23)
- **Un coup qui te ferait passer sous 0 Blessure.** (LDB 18 l.17, LDB 18 l.23) <!-- id: quand-zero -->
- **Un coup qui te fait tomber à 0 Blessure**, ou qui te blesse alors que tu y es déjà. (AA 45 l.5, AA 45 l.15) <!-- remplace: quand-zero --> <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->

#### Subir une Blessure critique › Sur quel tableau lancer

- **Coup critique** : 1d100 pour l'endroit, sans inverser le jet d'attaque, puis 1d100 sur le tableau de cet endroit. (LDB 18 l.53)
- **Sous 0 Blessure** : 1d100 sur le tableau de l'endroit touché. Si tu as moins de Blessures en trop que ton Bonus d'Endurance, −20 au lancer, au minimum 01. (LDB 18 l.17) <!-- id: overflow -->
- **À 0 Blessure** : 1d100 sur le tableau de l'endroit touché, +10 par Blessure en trop. (AA 45 l.15) <!-- remplace: overflow --> <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->

**Un coup** n'inflige qu'une seule Blessure critique. (AA 45 l.21) <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->

#### Subir une Blessure critique › Ce que tu subis

1. **Tu perds les Blessures écrites**, sans retirer ni Bonus d'Endurance ni armure. Elles n'entraînent jamais d'autre Blessure critique. (LDB 18 l.53)
2. **Tu subis les effets écrits** : États, fracture, déchirure musculaire, amputation. (LDB 18 l.53)

**Inconscient** : tu le restes jusqu'à la fin de la rencontre ou jusqu'à des soins médicaux, sauf si le tableau dit autre chose. (LDB 18 l.53)

**Un résultat sans nombre de Blessures** est une Blessure triviale : elle ne compte pas parmi celles qui te font mourir. (AA 46 l.13) <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->

### Preuves

**Deux sources** (`LDB 18 l.22-38`) :

1. **Coup Critique** — déclenché en combat (double réussi en CC/Projectiles ; voir [combat.md](combat.md)).
2. **Overflow de PB** — on subit plus de Dégâts qu'on ne possède de PB (excédent négatif).

**Modificateur d'overflow** (`LDB 18 l.17`) : si le nombre de Points de Blessure passés en négatif est **inférieur** au BE — strictement ; égalité → pas de −20 —, appliquer **−20 au résultat sur le Tableau des Critiques**, minimum 01. Le −20 ne vaut que pour le Critique né du dépassement (#1595 c.6222318751).

> « Si vos Points de Blessure en négatifs sont inférieurs à votre Bonus d'Endurance (donc inférieur à -4 Points de Blessure si votre BE est de 4), vous ôtez -20 à votre résultat sur le Tableau des Critiques avec un résultat minimum de 01 » — `LDB 18 l.17`

Exemple : BE 4, 2 PB restants, 8 Dégâts → dépassement 6 ≥ BE → **pas** de −20 ; dépassement 3 < BE → **−20** ; dépassement 4 = BE → **pas** de −20.

**PB d'une Blessure critique** (`LDB 18 l.53`) : les PB perdus indiqués dans le Tableau **ignorent BE et PA**. Ces PB perdus n'entraînent **pas** eux-mêmes de nouvelles Blessures critiques.

**Sources RAW** : `LDB 18 l.17`, `l.34-41`, `l.62`.

**Voir aussi** : déclenchement du Coup Critique → [combat.md § Critiques](combat.md#critiques-et-frappe-mortelle) (LDB 13/14) ; tableaux complets → [§ 4](#4-tableaux-des-critiques--renvoi).

**Implémente :** [État calculé](../implemente.generated.md#4etraumatisme2-blessures-critiques-declenchement-et-overflow)

---

## 3. Retenir ses coups

### Règle

#### Coup critique › Retenir tes coups

**Dis-le avant de lancer** : tu ignores les Coups critiques que tu obtiens. (LDB 18 l.30) <!-- id: retenir -->

**Dis-le avant de lancer** : tu n'infliges une Blessure critique que si ta cible tombe à 0. (AA 45 l.37) <!-- remplace: retenir --> <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->

**Impossible** avec un projectile, un sort ou une arme qui met En Flammes. Ton arme perd Empaleuse, Percutante, Perforante et Taille. (AA 45 l.39) <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->

### Preuves

(`LDB 18 l.30`) Le personnage peut **déclarer qu'il retient ses coups avant d'effectuer le lancer**. Tout Coup Critique obtenu est alors ignoré. Applicable en entraînement ou pour maîtriser un adversaire sans le blesser grièvement.

> « Une fois ces spécificités présentes dans votre esprit, vous pouvez décider d'ignorer tout Coup Critique que vous obtiendrez si vous déclarez que vous "retenez vos coups" **avant d'effectuer votre lancer**. » — `LDB 18 l.30`

**Sources RAW** : `LDB 18 l.30`.

**Implémente :** [État calculé](../implemente.generated.md#4etraumatisme3-retenir-ses-coups)

---

## 4. Tableaux des Critiques — renvoi

### Règle

#### Tableaux › Tête

Table : table/criticalsTete <!-- 4e --> <!-- id: critiques-tete -->

Table : table/aaCriticalsTete <!-- 4e --> <!-- remplace: critiques-tete --> <!-- option: Blessures à la façon d'Aux Armes -->

#### Tableaux › Bras

Table : table/criticalsBras <!-- 4e --> <!-- id: critiques-bras -->

Table : table/aaCriticalsBras <!-- 4e --> <!-- remplace: critiques-bras --> <!-- option: Blessures à la façon d'Aux Armes -->

#### Tableaux › Corps

Table : table/criticalsCorps <!-- 4e --> <!-- id: critiques-corps -->

Table : table/aaCriticalsCorps <!-- 4e --> <!-- remplace: critiques-corps --> <!-- option: Blessures à la façon d'Aux Armes -->

#### Tableaux › Jambe

Table : table/criticalsJambe <!-- 4e --> <!-- id: critiques-jambe -->

Table : table/aaCriticalsJambe <!-- 4e --> <!-- remplace: critiques-jambe --> <!-- option: Blessures à la façon d'Aux Armes -->

### Preuves

> ⚠️ **Les quatre tableaux de Critiques (Tête / Bras / Torse / Jambe, `LDB 18 l.56-186`) sont transcrits verbatim dans [combat.md § Critiques et Frappe Mortelle](combat.md#critiques-et-frappe-mortelle) (lignes 542–641). Ne pas re-transcrire ici.**

**Procédure de tirage** (`LDB 18 l.53-55`) :

1. Lancer **1ᵉʳ d100** → Tableau de Localisation humanoïde (Tête / Bras / Torse / Jambe).
2. Lancer **2ᵉ d100** → ligne du Tableau des Critiques de la localisation.
3. Appliquer les **PB perdus** (ignorent BE et PA).
4. Appliquer les **Effets supplémentaires** (États, Fractures, Déchirures, Amputations).
5. Les Dégâts non critiques de l'attaque utilisent **la nouvelle localisation** (`LDB 18 l.55`).

Certains résultats indiquent **Inconscient** — le personnage reste inconscient jusqu'à la fin de la rencontre ou jusqu'à Aide Médicale, sauf mention contraire dans l'entrée.

Résultat **00** dans l'un des quatre tableaux = **mort instantanée** (Décapitation / Éventré / Démembrement brutal / Bassin fracassé).

**Sources RAW** : `LDB 18 l.53-55`.

**Voir aussi** : tables complètes → [combat.md § Critiques](combat.md#critiques-et-frappe-mortelle) ; Fractures → [§ 7](#7-fractures-mineure--majeure) ; Déchirures → [§ 8](#8-déchirures-musculaires-mineure--majeure) ; Amputations → [§ 9](#9-amputation--choc-traitement-et-séquelles-permanentes).

**Implémente :** [État calculé](../implemente.generated.md#4etraumatisme4-tableaux-des-critiques-renvoi)

---

## 5. Mort — condition et mort lente

### Règle

#### Mourir › Quand tu meurs

- **Inconscient, à 0 Blessure, avec plus de Blessures critiques que ton Bonus d'Endurance** : tu meurs à la fin du Round, sauf si on guérit l'une d'elles d'ici là. (LDB 18 l.34)
- **Un résultat « Mort »** sur un tableau des Blessures critiques. (LDB 18 l.38)
- **Inconscient, avec un ennemi armé Engagé contre toi** : il peut te tuer s'il le veut. (LDB 18 l.36) <!-- id: achever -->
- **Inconscient, face à un ennemi armé** : il peut te tuer s'il y dépense une Action. (AA 46 l.9) <!-- remplace: achever --> <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->
- **Une Blessure triviale** ne compte pas dans ce total. (AA 46 l.13) <!-- 4e --> <!-- option: Blessures à la façon d'Aux Armes -->

**Pour y échapper** : un Point de Destin, s'il t'en reste. (LDB 18 l.40)

### Preuves

**Mort lente** (`LDB 18 l.34`) : si un personnage est **Inconscient** avec **0 PB**, comparer son **total de Blessures critiques** à son **BE**. Si ce total **dépasse** le BE → mort à la **fin du Round**, sauf si quelqu'un guérit au moins une Blessure critique avant.

> « Si vous obtenez l'État *Inconscient* et que vous avez 0 Point de Blessure, comparez le total de Blessures critiques dont vous souffrez avec votre Bonus d'Endurance. Si le total de Blessures critiques dépasse celui de votre Bonus d'Endurance, vous succombez à vos terribles lésions et mourrez à la fin du Round. » — `LDB 18 l.34`

**Mort instantanée par résultat 00** (`LDB 18 l.38-40`) : certains résultats des Tableaux de Critiques indiquent directement Mort — mort immédiate, pas de Test de Résistance possible.

**Destin** (`LDB 18 l.40`) : si la mort est imminente, le joueur peut dépenser un Point de Destin (renvoi LDB 17 — voir [destin.md](destin.md)).

**Sources RAW** : `LDB 18 l.38-40` (mort instantanée) ; `LDB 18 l.34` (mort lente).

**Voir aussi** : [Option : Mort Subite](#6-option--mort-subite) ; Destin → [destin.md](destin.md).

**Implémente :** [État calculé](../implemente.generated.md#4etraumatisme5-mort-condition-et-mort-lente)

---

## 6. Option : Mort Subite

### Règle

#### Mourir › Mort subite <!-- option: Mort subite -->

**Pour les adversaires sans importance** : brigands, cultistes, animaux sauvages. Jamais pour les Personnages ni pour les PNJ importants. (LDB 18 l.44, LDB 18 l.46) <!-- id: subite-qui -->

**Une cible qui subit plus de Dégâts qu'il ne lui reste de Blessures** meurt, ou tombe Inconsciente, au choix. (LDB 18 l.46) <!-- id: subite -->

**Pour les adversaires sans importance** : brigands, petits cultistes. Jamais pour les Personnages ni pour les PNJ au Talent *Chanceux*. (AA 45 l.43, AA 45 l.45) <!-- remplace: subite-qui --> <!-- 4e -->

**Une cible qui tombe à 0 Blessure** est morte ou Inconsciente, au choix du MJ. (AA 45 l.43) <!-- remplace: subite --> <!-- 4e -->

### Preuves

(`LDB 18 l.44-46`) Règle optionnelle : quand une cible subit **plus de Dégâts qu'elle ne possède de PB**, elle meurt de façon dramatique ou gagne immédiatement l'État **Inconscient** (au choix du MJ). Recommandée pour les PNJ non importants. **Ne s'applique jamais aux PJ ni aux PNJ importants.**

> « Lorsque votre cible subit plus de Dégâts qu'elle ne possède de Points de Blessure, elle meurt de façon dramatique ou gagne immédiatement l'État *Inconscient*. » — `LDB 18 l.46`

Jeu sans MJ (règle 7) : un héros qui combat dans le camp adverse reste un PJ au sens de cette option et n'y est jamais soumis. Arbitrage au ticket #5252 (commentaire 7262284927, 2026-11-29).

Le choix se fait PNJ par PNJ, dans la scène : l'auteur dit lequel est important, donc épargné, et lequel en meurt au lieu de tomber Inconscient. Décision au ticket #2654 (2026-10-16).

**Sources RAW** : `LDB 18 l.44-46`.

**Implémente :** [État calculé](../implemente.generated.md#4etraumatisme6-option-mort-subite)

---

## 7. Fractures (Mineure / Majeure)

### Règle

#### Os et muscles › Fracture

| | Mineure | Majeure |
|---|---|---|
| L'os | cassé, mais bien aligné | cassé de travers, ou en éclats |
| Guérison | 30 + 1d10 jours | 40 + 1d10 jours |
| Test de Résistance à la fin | Accessible (+20) | Intermédiaire (+0) |
| Raté, pour toujours | −5 | −10 |

(LDB 18 l.196, LDB 18 l.200, LDB 18 l.206, LDB 18 l.210)

**Tant que l'os n'est pas guéri** : (LDB 18 l.198, LDB 18 l.208)

- **Bras ou jambe** : le membre ne sert plus. Compte-le comme perdu. (LDB 18 l.198)
- **Tête** : −30 aux Tests de Langue, et tu ne prends que du liquide. (LDB 18 l.198)
- **Corps** : −30 de Force et d'Agilité, Mouvement divisé par deux. (LDB 18 l.198)

**Le malus pour toujours** touche les Tests d'Agilité, ou les Tests de Langue si c'est la tête. (LDB 18 l.200)

**Pour éviter le Test de Résistance** : un Test de Guérison de la même Difficulté, réussi dans la semaine, et un bandage gardé tout du long. S'il se défait, un second Test de Guérison dans les 24 heures. (LDB 18 l.202, LDB 18 l.210)

### Preuves

Source : `LDB 18 l.191-211`.

Un traumatisme **Fracture** est soit **Mineure** soit **Majeure**. La Localisation touchée est **inutilisable** tant que l'os n'est pas guéri. Les effets selon la localisation sont communs aux deux variantes :

| Localisation | Effets immédiats |
|---|---|
| **Bras / Jambe** | Règles de Membre Amputé (voir [§ 9](#9-amputation--choc-traitement-et-séquelles-permanentes)) |
| **Tête** | Régime liquide obligatoire, −30 aux Tests de Langue |
| **Torse** | −30 en Force et en Agilité ; Mouvement ÷ 2 |

### Fracture (Mineure) — `LDB 18 l.195-202`

L'os est fracturé mais aligné ; peut guérir sans intervention chirurgicale.

**Guérison** :
- Durée : **30 + 1d10 jours**.
- À la fin : Test de **Résistance Accessible (+20)**. Succès → guérison complète. Échec → pénalité **permanente −5** aux Tests liés (Agilité pour Bras/Jambe/Torse ; Tests de Langue pour Tête).
- Avec un **Test de Guérison Accessible (+20) réussi dans la semaine** suivant la fracture : pas de Test de Résistance requis (zone bandée et immobile pendant toute la guérison). Si le bandage est défait : second Test de Guérison dans les 24 h pour éviter le Test de Résistance final.

### Fracture (Majeure) — `LDB 18 l.205-211`

L'os est salement fracturé ou a éclaté : « Il est fort peu probable qu'il se soigne correctement sans intervention médicale » (`LDB 18 l.206`).

**Guérison** :
- Durée : **40 + 1d10 jours** (10 jours supplémentaires).
- Tous les Tests de guérison passent en **Intermédiaire (+0)** (au lieu de Accessible +20).
- Pénalité permanente en cas d'échec : **−10** (au lieu de −5).

**Sources RAW** : `LDB 18 l.195-202` (Mineure) ; `LDB 18 l.205-211` (Majeure).

**Voir aussi** : [Amputation — Membre amputé](#9-amputation--choc-traitement-et-séquelles-permanentes) ; [Guérison des Blessures Critiques](#11-guérison-des-blessures-critiques--aide-médicale-et-chirurgie).

**Implémente :** [État calculé](../implemente.generated.md#4etraumatismefracture-majeure-ldb-18-l-205-211)

---

## 8. Déchirures musculaires (Mineure / Majeure)

### Règle

#### Os et muscles › Déchirure musculaire

| | Mineure | Majeure |
|---|---|---|
| Tests avec cet endroit | −10 | −20 |
| Si c'est une jambe | Mouvement divisé par deux | Mouvement divisé par deux |
| Guérison | 30 jours moins ton Bonus d'Endurance | autant, puis −10 encore pendant la même durée |
| Test de Guérison réussi | 1 jour de moins, et 1 de plus par DR, une seule fois | ne raccourcit rien |

(LDB 18 l.218, LDB 18 l.220, LDB 18 l.227, LDB 18 l.229)

### Preuves

Source : `LDB 18 l.213-229`.

### Déchirure musculaire (Mineure) — `LDB 18 l.217-220`

Un muscle est déchiré : **−10 à tous les Tests** concernant la Localisation touchée. Si **Jambe** : Mouvement ÷ 2.

**Guérison** :
- Durée : **30 − BE jours**.
- Un Test de **Guérison réussi** réduit cette durée d'1 jour (+ 1 par DR supplémentaire). Cet avantage ne peut être obtenu **qu'une seule fois**.

### Déchirure musculaire (Majeure) — `LDB 18 l.224-229`

Pénalité portée à **−20** (même localisation/Mouvement que Mineure).

**Guérison en deux temps** :
1. Première moitié (**30 − BE jours**) → pénalité passe à **−10**.
2. Seconde moitié (**30 − BE jours** supplémentaires) → guérison complète.

La Compétence Guérison ne raccourcit pas la Majeure (elle informe seulement que le membre est inutilisable jusqu'à guérison complète).

**Sources RAW** : `LDB 18 l.217-220` (Mineure) ; `LDB 18 l.224-229` (Majeure).

**Voir aussi** : [Guérison des Blessures Critiques](#11-guérison-des-blessures-critiques--aide-médicale-et-chirurgie).

**Implémente :** [État calculé](../implemente.generated.md#4etraumatismedechirure-musculaire-majeure-ldb-18-l-224-229)

---

## 9. Amputation — choc, traitement et séquelles permanentes

### Règle

#### Perdre un membre › Sur le coup

1. **Test de Résistance**, de la Difficulté écrite après « Amputation ». Raté, tu tombes À Terre. (LDB 18 l.235)
2. **Raté à −2 DR ou pire** : 1 État Sonné aussi. **À −4 DR ou pire** : tu es Inconscient. (LDB 18 l.235)
3. **Il faut un chirurgien.** Avant lui, cette Blessure critique ne guérit pas. (LDB 18 l.237, LDB 18 l.316)

#### Perdre un membre › Ce que tu perds

| Perdu | Pour toujours |
|---|---|
| Doigt | −5 par doigt aux Tests de cette main. Raté, le chiffre des unités donne une Maladresse : 1 avec un doigt perdu, 1 ou 2 avec deux, et ainsi de suite. À 4 doigts, compte la main. |
| Main | −20 aux Tests avec cette main, et pas d'arme à deux mains. Tu peux sangler un bouclier à ce bras. |
| Main principale | Aussi −20 aux Tests d'arme de l'autre main. 100 PX en retirent 5. |
| Bras | Comme la main, sans bouclier. |
| Orteil | −1 d'Agilité et −1 de Capacité de Combat, par orteil. |
| Pied | Mouvement divisé par deux, −20 aux Tests où il faut bouger, comme l'Esquive. |
| Jambe | Comme le pied, et plus d'Esquive du tout. |
| Œil | −5 aux Tests de Sociabilité par orbite vide visible. |
| Deux yeux | −30 aux Tests où la vue compte : armes, Esquive, Chevaucher. |
| Oreille | −5 aux Tests de Sociabilité par oreille, si on voit ton visage. |
| Deux oreilles | −20 aux Tests de Perception à l'ouïe. |
| Nez | −20 de Sociabilité, −30 aux Tests d'odorat. |
| Langue | Tu rates tout Test de Langue parlée. |
| Dents | −1 de Sociabilité par paire. Passé la moitié (16 humain, 18 elfe, 20 nain ou halfling), tes repas durent deux fois plus longtemps. |

(LDB 18 l.241-283)

### Preuves

Source : `LDB 18 l.231-283`.

### Mécanique de choc (`LDB 18 l.235-237`)

Quand un résultat de Critique indique **Amputation (Difficulté)**, Test de **Résistance** à la difficulté indiquée :

| Résultat | Effet |
|---|---|
| Succès | Aucun effet supplémentaire |
| Échec (jusqu'à −2 DR) | État *À Terre* |
| Échec (−2 DR ou pire) | État *À Terre* + État *Sonné* |
| Échec (−4 DR ou pire) | État *À Terre* + *Sonné* + *Inconscient* |

> « À chaque fois que vous subissez une Blessure critique où il est indiqué *Amputation (Difficulté)*, vous devez réussir un Test de **Résistance** (la difficulté est indiquée entre parenthèses) ou gagner 1 État *À Terre*. Sur un échec (−2 DR) ou pire, vous recevez également un État *Sonné*. Si vous échouez avec au moins −4 DR, gagnez un État *Inconscient*. » — `LDB 18 l.235`

### Traitement (`LDB 18 l.237`)

Toute amputation nécessite une **Chirurgie** pour être traitée. La blessure ne peut pas guérir sans intervention d'un chirurgien (voir [§ 11](#11-guérison-des-blessures-critiques--aide-médicale-et-chirurgie)).

### Séquelles permanentes par partie amputée (`LDB 18 l.240-283`)

| Partie | Effets permanents |
|---|---|
| **Bras** | Règles de la main + impossible de sangler un bouclier à ce bras. Deux bras : autonomie sévèrement réduite. |
| **Dents** | −1 Sociabilité par paire perdue. Plus de la moitié : nourriture solide très difficile. (Humains 16 / Elfes 18 / Nains & Halflings 20 dents.) |
| **Doigts** | −5 aux Tests de la main par doigt perdu. Unités 1 = Maladresse, 2 = unités 1 et 2, etc. 4 doigts+ → règle main tranchée. |
| **Jambe** | Règles du pied + impossible d'utiliser le Talent Esquive. |
| **Langue** | Tout Test de Langue impliquant la parole = échec automatique. |
| **Main** | −20 aux Tests de cette main ; pas d'arme à deux mains. Main principale perdue : −20 aux Tests d'Arme de la main secondaire (réductible −5 par 100 PX). |
| **Nez** | −20 Sociabilité permanent + −30 aux Tests d'odorat. |
| **Œil** | Deux yeux perdus : −30 aux Tests liés à la vue. −5 Sociabilité par orbite vide visible. |
| **Oreille** | Deux oreilles perdues : −20 aux Tests de Perception (ouïe). −5 Sociabilité par oreille perdue visible. |
| **Orteils** | −1 permanent Agilité + −1 permanent Capacité de Combat par orteil perdu. |
| **Pied** | Mouvement ÷ 2 permanent + −20 aux Tests de mobilité (Esquive inclus). Deux pieds : marche quasi impossible. |

**Sources RAW** : `LDB 18 l.235-283`.

**Voir aussi** : [Chirurgie](#11-guérison-des-blessures-critiques--aide-médicale-et-chirurgie) ; États → [etats.md](etats.md).

**Implémente :** [État calculé](../implemente.generated.md#4etraumatismesequelles-permanentes-par-partie-amputee-ldb-18-l-240-283)

---

## 10. Guérison des Points de Blessure

### Règle

#### Retrouver des Blessures › Par le repos

- **Une fois par jour, après une bonne nuit** : Test de Résistance Accessible (+20). Tu retrouves ton DR + ton Bonus d'Endurance en Blessures. (LDB 18 l.294)
- **Une journée entière de repos** : ton Bonus d'Endurance en plus. (LDB 18 l.294)
- **Sans boire ni manger** : rien. (LDB 18 l.336)
- **Une flèche, un carreau ou une balle encore dans le corps** : 1 Blessure de chacun ne guérit pas. L'ôter demande un Test de Guérison Intermédiaire (+0), et un chirurgien pour une balle. (LDB 62 l.248)

#### Retrouver des Blessures › Par la Compétence Guérison

- **Test de Guérison réussi** : le blessé retrouve ton Bonus d'Intelligence + ton DR en Blessures. Une seule fois par rencontre. (LDB 09 l.260)
- **Ou bien** : 1 État Hémorragique de moins, et 1 de plus par DR. (LDB 09 l.261)
- **Avec un bandage** : 1 État Hémorragique de plus en moins, par un Test de Guérison ou de Dextérité réussi. (LDB 74 l.41)
- **Avec des pansements, un cataplasme ou un liquide stérile** : la blessure ne s'infecte pas. (LDB 09 l.260)

### Preuves

Source : `LDB 18 l.287-298`.

Un personnage est **blessé** s'il a perdu au moins 1 PB. Il n'y a **aucune pénalité** à être blessé (les PB perdus représentent petites coupures et bleus).

**Guérison naturelle** (une fois par jour, après une bonne nuit de sommeil) :
1. Test de **Résistance Accessible (+20)**.
2. Sur succès : récupère **DR + BE** PB.

**Guérison par repos** : pour chaque **journée de repos complet**, récupère également **BE** PB (sans Test).

**Guérison assistée** (`LDB 18 l.296`) : via Compétence Guérison ou matériel (bandages, cataplasmes). Avec matériel stérile → pas d'Infection suite à la blessure. Voir Compétence Guérison (LDB 09).

> « Une fois par jour, vous pouvez tenter, sans aide médicale, un Test de **Résistance Accessible (+20)**, après avoir passé une bonne nuit de sommeil. Vous guérissez un nombre de Points de Blessure équivalent à votre DR + Bonus d'Endurance. » — `LDB 18 l.294`

**Sources RAW** : `LDB 18 l.287-298`.

**Voir aussi** : Compétence Guérison → [competences.md](competences.md) (LDB 09 l.255-269) ; [Guérison des Blessures Critiques](#11-guérison-des-blessures-critiques--aide-médicale-et-chirurgie) ; Faim/Soif → [§ 13](#13-faim-et-soif) (sans provisions : pas de récupération naturelle).

**Implémente :** [État calculé](../implemente.generated.md#4etraumatisme10-guerison-des-points-de-blessure)

---

## 11. Guérison des Blessures Critiques — Aide Médicale et Chirurgie

### Règle

#### Guérir une Blessure critique › Quand elle est guérie

Quand tous ses États sont retirés et tous ses malus passagers terminés. (LDB 18 l.302)

#### Guérir une Blessure critique › « Aide médicale »

- **La Compétence Guérison.** (LDB 18 l.308)
- **Un bandage, un cataplasme de guérison**, ou l'équivalent. Traitée au cataplasme, elle ne donne pas d'Infection mineure. (LDB 18 l.309, LDB 72 l.20)
- **Un sort ou une prière** qui guérit des Blessures. (LDB 18 l.310)

#### Guérir une Blessure critique › « Chirurgie »

**Les malus écrits restent** jusqu'à ce que tu voies un chirurgien, ou que la magie ou un dieu en fasse l'office. (LDB 18 l.314)

**Le Talent *Chirurgie*** permet de traiter ces Blessures critiques, hors combat. (LDB 10 l.180, LDB 10 l.182)

**Opérer un mal interne** : Test étendu de Guérison Intermédiaire (+0), de 5 à 10 DR d'après le MJ. (LDB 10 l.182)

- **À chaque Test** : le patient perd 1d10 Blessures et prend 1 État Hémorragique. (LDB 10 l.182)
- **À la fin** : il fait un Test de Résistance Accessible (+20), ou attrape une Infection mineure. (LDB 10 l.182)

### Preuves

Source : `LDB 18 l.301-318`.

**Gravement Blessé** (`LDB 18 l.302`) : au moins une Blessure critique présente. Les Blessures critiques ne sont pas guéries tant que tous les États associés n'ont pas été retirés ET que les modificateurs non permanents n'ont pas été supprimés.

### Aide Médicale (`LDB 18 l.305-310`)

Certaines entrées des Tableaux de Critiques exigent une **Aide Médicale** pour retirer un État ou lever une restriction. Formes acceptées :
- Compétence Guérison (Test réussi).
- Bandage, cataplasme ou équivalent.
- Sort ou Prière de soin.

### Chirurgie (`LDB 18 l.312-318`)

Certaines entrées exigent une **Chirurgie** (indiquée dans le résultat). Les pénalités persistent jusqu'à intervention d'un chirurgien compétent (barbier-chirurgien, magie, prière). Une amputation ne peut pas guérir sans chirurgie.

> « Certaines blessures requièrent bien plus que l'application de cataplasmes à l'odeur nauséabonde et quelques points de suture. » — `LDB 18 l.314`

**Sources RAW** : `LDB 18 l.302-303` (Gravement Blessé) ; `LDB 18 l.305-310` (Aide Médicale) ; `LDB 18 l.312-318` (Chirurgie).

**Voir aussi** : Compétence Guérison → [competences.md](competences.md) ; [Fractures](#7-fractures-mineure--majeure) ; [Déchirures](#8-déchirures-musculaires-mineure--majeure) ; [Amputation](#9-amputation--choc-traitement-et-séquelles-permanentes).

**Implémente :** [État calculé](../implemente.generated.md#4etraumatismechirurgie-ldb-18-l-312-318)

---

## 12. Exposition (chaleur et froid)

### Règle

#### Dormir dehors › Froid et chaleur

**Test de Résistance toutes les 4 heures** dans le gel, un désert brûlant ou une tempête. Toutes les 2 heures si les conditions sont extrêmes. (LDB 18 l.326)

| Échec | Froid | Chaleur |
|---|---|---|
| Premier | −10 en Capacité de Tir, Agilité et Dextérité | −10 en Intelligence et Force Mentale, 1 État Exténué |
| Deuxième | −10 dans toutes les autres Caractéristiques | −10 dans toutes les autres Caractéristiques, 1 État Exténué |
| Les suivants | 1d10 Dégâts sans compter l'armure, au moins 1 Blessure. À 0 Blessure, tu es Inconscient | 1d10 Dégâts sans compter l'armure, au moins 1 Blessure |

(LDB 18 l.328, LDB 18 l.332)

- **+20 contre le froid** : tu te reposes dans un sac de couchage. (LDB 74 l.60)
- **Une pénalité contre le froid** : tu n'as pas de bon manteau. Le livre ne la chiffre pas. (LDB 65 l.44)
- **Contre la chaleur** : te débarrasser d'un objet lourd annule un échec. (LDB 18 l.330)

### Preuves

Source : `LDB 18 l.325-332`.

Après **4 heures** dans un environnement difficile (températures négatives, désert brûlant, tempête), un Test de **Résistance** est requis. En conditions **extrêmes** : toutes les **2 heures**.

### Chaleur (`LDB 18 l.328-330`)

| Échec n° | Effet |
|---|---|
| 1er | −10 Intelligence + −10 Force Mentale + 1 État *Exténué* |
| 2e | Toutes les autres Caractéristiques −10 + 1 État *Exténué* supplémentaire |
| 3e+ | 1d10 Dégâts (ignorent PA ; minimum 1 PB) |

Se débarrasser d'une Possession lourde annule 1 Test échoué.

### Froid (`LDB 18 l.332`)

| Échec n° | Effet |
|---|---|
| 1er | −10 CT + −10 Agilité + −10 Dextérité |
| 2e | Toutes les autres Caractéristiques −10 |
| 3e+ | 1d10 Dégâts (ignorent PA ; minimum 1 PB). À 0 PB : *Inconscient* immédiat |

**Sources RAW** : `LDB 18 l.325-332`.

**Voir aussi** : Possessions accordant bonus/malus aux Tests d'Exposition (LDB 65 l.44 / LDB 74 l.60).

**Implémente :** [État calculé](../implemente.generated.md#4etraumatismefroid-ldb-18-l-332)

---

## 13. Faim et Soif

### Règle

#### Dormir dehors › Faim et soif

| | Sans eau | Sans nourriture |
|---|---|---|
| Test de Résistance | chaque jour | tous les 2 jours |
| Premier échec | −10 en Intelligence, Force Mentale et Sociabilité | −10 en Force et Endurance |
| Les suivants | −10 dans toutes les autres Caractéristiques, et 1d10 Dégâts sans compter l'armure, au moins 1 Blessure | −10 dans toutes les autres Caractéristiques, et 1d10 Dégâts sans compter l'armure, au moins 1 Blessure |

(LDB 18 l.338, LDB 18 l.340)

- **−10 de plus** à chaque nouveau Test. (LDB 18 l.336)

**Sans boire ni manger.** Tu ne récupères ni Blessures ni État Exténué par le repos. (LDB 18 l.336)

### Preuves

Source : `LDB 18 l.335-341`.

Tests de Résistance de difficulté croissante (−10 supplémentaires par Test raté). Sans provisions : **impossible de récupérer des PB** ou de se débarrasser de l'État *Exténué* naturellement.

### Eau (`LDB 18 l.338`)

Test de Résistance chaque **jour** sans eau.

| Échec n° | Effet |
|---|---|
| 1er | −10 Intelligence + −10 Force Mentale + −10 Sociabilité |
| 2e+ | Toutes les autres Caractéristiques −10 + 1d10 Dégâts (ignorent PA ; minimum 1 PB) |

### Nourriture (`LDB 18 l.340`)

Test de Résistance tous les **deux jours** sans nourriture.

| Échec n° | Effet |
|---|---|
| 1er | −10 Force + −10 Endurance |
| 2e+ | Toutes les autres Caractéristiques −10 + 1d10 Dégâts (ignorent PA ; minimum 1 PB) |

**En-cas de taverne** (`TAV 16 l.89`) : ils tiennent la faim en échec un nombre de jours égal au Bonus d'Endurance, puis viennent les Tests ([Plats d'une taverne](economie.md#boissons-plats-et-lits-dune-taverne-tav)).

**Sources RAW** : `LDB 18 l.335-341`.

**Voir aussi** : Provisions / rations → [deplacement.md](deplacement.md#provisions-en-voyage) (consommation par jour), [maladies.md](maladies.md#provisions-et-privations-en-mer--eau-rations-faim-mdg) (eau, rations, faim en mer) ; [Guérison des PB](#10-guérison-des-points-de-blessure) (sans provisions : pas de récupération).

**Implémente :** [État calculé](../implemente.generated.md#4etraumatismenourriture-ldb-18-l-340)

---

## 14. Noyade et Suffocation

### Règle

#### Quand ça tourne mal › Se noyer ou étouffer

**Si tu t'y es préparé.** Tu retiens ton souffle 10 secondes par point de Bonus d'Endurance. (LDB 18 l.344)

**Si tu es pris de court.** Tu étouffes tout de suite. (LDB 18 l.344)

**À chaque Round sans air.** Tu perds 1 Blessure. À 0, tu es Inconscient, et tu meurs après ton Bonus d'Endurance en Rounds. (LDB 18 l.344)

### Preuves

Source : `LDB 18 l.344`.

**Retenir son souffle** (préparation) : durée = **BE × 10 secondes** sans Test.

**Suffocation soudaine** (sans préparation) : perd **1 PB par Round**. À 0 PB → État *Inconscient* immédiat. Après un nombre de Rounds égal au **BE** à 0 PB → mort.

> « Vous perdez 1 Point de blessure par Round que vous passez à suffoquer. Si vos Points de blessure passent à 0, gagnez immédiatement l'État Inconscient. Après cela, et au bout d'un nombre de Rounds égal à votre Bonus d'Endurance, vous mourez par suffocation ou par noyade. » — `LDB 18 l.344`

**Sources RAW** : `LDB 18 l.344`.

**Voir aussi** : États → [etats.md](etats.md) ; sorts infligeant Suffocation (Ombres étrangleuses, Transmutation de Chamon).

**Implémente :** [État calculé](../implemente.generated.md#4etraumatisme14-noyade-et-suffocation)
