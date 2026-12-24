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
- Navires — profil et Caractéristiques (MDG) : Caractéristiques de bateau (Coût, Équipage, Voiles/Avirons M (É), Man, Taille, E/BE, B/BB, Contenance), table de surcharge, Traits vs Améliorations
- Construction navale (MDG) : 4 étapes (Taille → propulsion ±2 M / min 3 → coût-Manœuvre → coût-vitesse), tables standard et de coût
- Traits de navire (MDG) : Peu maniable, Renforcé, Robuste, Solide (effets E/B/Contenance/DR + modif. coût)
- Améliorations de navire (MDG) : Ancre, Bélier, Blindage, Cabine de luxe, Clinfoc, Embarcation de bord, Figure de proue, Freins, Lissage, Nid-de-pie, Propulsion à vapeur, Ralentisseurs latéraux, Sabord
- Pièces d'artillerie navale (MDG) : Balistes/Canons/Mortiers/Pierriers, munitions, placement des canons, nouveaux Atouts/Défauts (Arme d'équipe, Tir de zone)

---

## Encombrement — calcul et seuils

**Source : LDB 61 l.4-17**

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
débarrassant d'équipement (LDB 61 l.43).

**Fatigue du voyage** : États *Exténué* accumulés **en fin de journée de voyage** ;
ne s'annulent qu'avec un long repos (LDB 61 l.47).

> Voir [`deplacement.md`](deplacement.md) §§ « Encombrement et fatigue de voyage »
> pour l'intégration dans la cascade de voyage.

---

## Encombrement — règles spéciales

**Source : LDB 61 l.16-29**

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
  mystracine » (`EERC 033 l.15`). LDB 71 l.33 n'imprime aucun Test pour la mystracine ; VDM 03 l.579
  donne un Test d'**Intelligence Difficile (−20)**, et VDM 03 l.583 en fait le minimum pour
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

#### Poisons du Zoo impérial (`ZI 13 l.470-515`)

Vendus déjà préparés (`ZI 13 l.721-728`) : leur emploi n'exige pas la Compétence de préparation. L'onguent n'est pas un cataplasme (`ZI 13 l.451`) ; il enduit une arme.

| Poison | Coût | Disponibilité | Forme | Effet | Réf |
|---|---|---|---|---|---|
| Baiser de la vouivre | 12 CO | Exotique | Onguent | sur Blessure : Résistance ou 5 Blessures qui ignorent Endurance et Armure ; l'arme s'emploie dans les 2+1d10 Rounds | `l.476` |
| Boursoufleur | 3 CO | Rare | Potion | Résistance Difficile (–20) ou Blessure Critique au torse | `l.488` |
| Boursoufleur | 3 CO | Rare | Onguent | sur Blessure : 1d10 Blessures de plus ; l'arme s'emploie dans l'heure | `l.486-488` |
| Long sommeil | 3 CO | Rare | Potion | Résistance Difficile (–20), puis, endormi, une seconde ou la mort | `l.496`, `l.505` |
| Sibilance | 1 CO 10/– | Rare | Potion | six heures : toute tâche physique inflige *Exténué* ; Résistance Intermédiaire (+0) à la fin de chaque heure pour y mettre fin | `l.513-515` |

**[au MJ]**, valeurs maison révisables portées par chaque entrée : la Difficulté du Test du baiser de la vouivre (Intermédiaire), l'heure où s'endort la victime du long sommeil (8 heures après la prise), le compte d'*Exténué* de la sibilance (un par heure).

Non modélisés : le Test de Corps à corps Intermédiaire (+0) pour enduire une lame en combat (`ZI 13 l.455`), la pénalité de détection (`l.496`), le doublement des *Exténué* d'autres causes sous sibilance (`l.513`).

**Implémente :** [État calculé](../implemente.generated.md#4eequipementpoisons-du-zoo-imperial-zi-13-l-470-515)

### État Empoisonné — mécanique (rappel, LDB 16)

> Voir [`etats.md`](etats.md) § Empoisonné pour la mécanique complète.

Synthèse : chaque Point de Blessure infligé par Empoisonné ignore les modificateurs.
Test de **Résistance** en fin de Round : succès → retire 1 + DR pions d'Empoisonné,
mais gagne 1 État *Exténué*.

---

## Herbes et potions

**Source : LDB 72 l.3-32**

> LDB 72 l.5 : « Les herbes médicinales peuvent être achetées ou cueillies dans la nature (voir
> Trouver de la nourriture et des herbes page 131). Une préparation avec des Outils de profession
> (Herboriste) est en général nécessaire pour extraire les principes médicinaux des plantes et
> concocter des cataplasmes. Les potions peuvent être brassées en utilisant la Compétence
> Métier (Apothicaire). »

Toutes ces substances ont **Enc 0**.

### Table (LDB 72 l.26-32)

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

Le Test se joue à la Difficulté du poison du patient (`LDB 16 l.70`), au dernier des deux Rounds, chacun d'une Action. Lectures maison révisables : raté, il se rejoue au Round suivant sans reprendre le traitement (`LDB 12 l.174`) ; une perte de Blessures du soigneur l'interrompt (`LDB 62 l.335`, `LDB 43 l.97`, `LDB 09 l.308`).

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

Utilisé avec Corde (Enc 1, 8/4 la corde de 10 m). Test d'Athlétisme selon MJ.

---

## Armes magiques nommées

Règle-cadre des armes magiques et Atouts tirés au d100 → [`combat.md`](combat.md#atouts-darme-magiques-ade-ii-4).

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

**Implémente :** [État calculé](../implemente.generated.md#4eequipementchambre-commune-voleurs)

### Offre d'un établissement — asile de nuit (ACE)

Prix absolus et risque de maladie propres à un établissement, distincts des prix listés.

> ACE 04 l.247 : « **Prix :** chambre, commune 5 sc par nuit(5 % de risque d'exposition à la vérole urticante) ; repas, auberge 3 sc (5 % de risque d'exposition à la courante galopante). »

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
| `LDB 61 l.4` | `src/engine/items.ts` : `maxEncumbrance` | Capacité = BF + BE + bonus talent Robuste |
| `LDB 61 l.21` | `src/engine/items.ts` : `totalEncumbrance` l.205 | Objet porté : Enc −1 (armure/vêtement) |
| `LDB 60 l.18/62` | `src/engine/items.ts` : `itemsEncumbrance` | Léger −1 / Volumineux +1 via `craftEncDelta` ; Volumineux porté = Enc 1 (capacité `encPorteeUn`) |
| `LDB 60 l.62` | `src/engine/travel.ts` : `applyTravelFatigue` | Volumineux porté : *Exténué* de voyage doublé (capacité `fatigueDuVoyageDoublee`) |
| `LDB 63 l.12`, `l.92` | `src/engine/wearPenalty.ts` : `penalitesEnVigueur` | Pénalité de port de chaque pièce (`penalitesDePort`) et de son type d'armure (`weaponGroups`, mailles et plate, par pièce), modulée par Pratique puis Peu fiable (`LDB 60 l.22`, `l.58`) |
| `LDB 61 l.33-43` | `src/engine/encumbrance.ts` : `encumbrancePenalties` | Table seuils 0/1/2/3× → paliers Mouvement/Agilité/Fatigue |
| `LDB 61 l.43-43` | `src/engine/encumbrance.ts` : commentaires | Mouvement immédiat ; Fatigue = échelle voyage (fin de journée) |
| `LDB 62 l.28` | `src/engine/items.ts` l.269 | Mains nues : +BF+0, Personnelle, Inoffensive |
| `LDB 63 l.18-21` | `src/engine/items.ts` l.481 / `damageArmour` | PA nette = PA − dégâts pris ; endommagement armure |
| `LDB 72 l.20` | `src/engine/ops.ts` : `opSansObjet` (`preventInfection`) | Cataplasme de guérison : ne panse qu'une Blessure Critique de la rencontre |
| `LDB 72 l.22` | `src/data/trappings.json` (`faxtoryll`, `dose`) ; `src/engine/consumables.ts` : `doseDejaPrise` | Faxtoryll : une dose par Blessure Critique subie |
| `LDB 72 l.24` | `src/data/trappings.json` (`potion-de-guerison`) ; `src/noyau/consumableFlow.ts` : `refusDeConsommer` | Potion de guérison : Bonus d'Endurance de Blessures au-delà de 0 Blessure, refusée sans effet, une dose par rencontre |
| `LDB 72 l.26` | `src/data/trappings.json` (`potion-de-vitalite`) | Potion de vitalité : retire tout *Exténué* |
| `LDB 72 l.28` | `src/data/trappings.json` (`racine-de-terre`, `dose`) ; `src/engine/consumables.ts` : `doseDejaPrise` | Racine de terre : une dose par jour de jeu |
| `LDB 72 l.30` | `src/data/trappings.json` (`soude-commune`, `dose`) ; `src/engine/persistence.ts` : `REPORT_DE_COMBATTANT` (`dosesDeRencontre`) | Soude commune : une dose par rencontre |
| `LDB 74 l.41` | `src/engine/healing.ts` : `pionsRetiresParSoins` (`etats.json` › `hemorragique.retireParSoins.bandage`) | Bandages : +1 pion *Hémorragique* retiré (pas « tout ») |
| `LDB 18 l.263` | `src/engine/items.ts` l.309 | Amputation → pas d'arme à 2 mains |

**Fichiers engine** : `src/engine/encumbrance.ts`, `src/engine/items.ts`, `src/engine/consumables.ts`

**Noyau** : `src/noyau/verdictDeConsommation.ts` (`refusDeConsommer`), `src/noyau/consumableFlow.ts` (`runConsumable`), `src/noyau/combatSlice.ts` (`utiliserLObjet`), `src/noyau/remede.ts` (`remedeDe`, `traitementDuSoin`)

**Données** : `src/data/trappings.json` (catalogue avec `enc`, `kind`, `desc`)

**Écarts code ↔ RAW** :
- **Prothèses** : Crochet (réduction pénalité par PX) et Fausse jambe (récupération Mouvement + Esquive)
  non suivis dans `src/engine/`. Le `Combatant` n'a pas de champ `prosthetics` — à implémenter si les
  Blessures Critiques permanentes sont jouées (LDB 18).
- **Bésicles** (`LDB 67 l.7`) : portées, elles donnent +20 à tout Test de Perception (`besicles.passive`), sans
  distinguer la recherche de détails précis ; le +20 à Lire/Écrire pour déchiffrer une écriture minuscule ou
  inintelligible reste narratif, aucun Test du jeu n'étant désigné comme un déchiffrage.

---

<!-- MDG-INTEGRATION -->

## Navires — profil et Caractéristiques (MDG)

**Source : MDG 12 l.5-81**

Comme les Personnages, les navires ont des **Caractéristiques** qui décrivent leurs capacités et peuvent porter des **Traits** leur donnant des aptitudes spéciales. Aucun bateau n'est strictement identique à un autre : son profil varie selon l'usure, la qualité de construction, l'aménagement et le style. Le profil canonique d'un navire suit le gabarit : *Nom · Coût · Équipage · Voiles M (É) · Avirons M (É) · Man · Taille · E · B · Contenance · Traits et Améliorations* (tables complètes au catalogue).

> « Comme les Personnages, les bateaux ont des Caractéristiques qui décrivent leurs capacités. » — `MDG 12 l.5`

**Coût** : prix d'un bateau neuf sortant du chantier (`MDG 12 l.17`).

**Équipage** : nombre de membres que le navire porte sans problème de place et normalement attendu à bord. Au-delà, le surnombre inflige les pénalités liées à la **Contenance** (`MDG 12 l.21`). Chaque occupant consomme de l'espace d'Équipage **ou** de la Contenance selon sa Taille (`MDG 12 l.23`) :

| Taille | Espaces d'équipage occupés | Enc |
|---|---|---|
| Minuscule | – | – |
| Très Petite | 0,25 | 1 |
| Petite | 0,5 | 3 |
| Moyenne | 1 | 6 |
| Grande | 3 | 18 |
| Énorme | 9 | 54 |
| Monstrueuse | 27 | 162 |

Les objets personnels portés ne comptent pas, sauf très volumineux/lourds : tant qu'un objet n'atteint pas le volume d'une petite caisse (≈30 cm³), il est ignoré pour l'Encombrement du bateau ; le MJ tranche les cas limites (`MDG 12 l.35`).

> « Quelques créatures Minuscules n'ajoutent ni à l'Équipage ni à l'Encombrement mais des douzaines devraient y ajouter. » — `MDG 12 l.35`

**Voiles M (É)** et **Avirons M (É)** : Caractéristique en deux nombres. Le premier (**M**) est le Mouvement du navire avec l'équipage minimum, temps beau, allure modérée. Le second (**É**) est l'effectif minimum requis pour tenir cette vitesse sur une **Période de travail** (8 h pour la voile ; 2 h pour la rame) — un effectif plus important est nécessaire pour une durée plus longue (`MDG 12 l.39`, `MDG 12 l.41`, `MDG 12 l.45`).

**Manœuvre (Man)** : modificateur appliqué aux Tests où la réactivité et l'agilité du navire comptent — notamment les Tests de **Voile** et de **Ramer** en zone dangereuse (`MDG 12 l.50`).

**Taille** : longueur du vaisseau en mètres ; influe sur la vitesse et détermine la Contenance (`MDG 12 l.54`).

**Endurance (E)** : sert à résister aux Dégâts.

> « Le premier chiffre de l'Endurance du bateau est aussi employé comme Bonus d'Endurance (BE). Le BE d'un bateau est déduit de tous les Dégâts qui lui sont infligés avant de les appliquer aux Blessures. » — `MDG 12 l.58`

**Blessures (B)** : quantité de Dégâts encaissable.

> « Le nombre des dizaines des Blessures du vaisseau est aussi employé comme Bonus de Blessures (BB). Ce Bonus est basé sur les Blessures actuelles d'un navire, c'est pourquoi il peut changer au cours d'une rencontre. » — `MDG 12 l.64`

**Contenance** : Encombrement de cargaison portable sans pénalité ; au-delà, vitesse et manœuvrabilité chutent (`MDG 12 l.68`) :

| Encombrement supplémentaire | Effet |
|---|---|
| Supérieur à la Contenance | –1 M, –1 DR Manœuvre |
| Supérieur de 20 % à la Contenance | –2 M, –2 DR Manœuvre |
| Supérieur de 40 % à la Contenance | –3 M, –3 DR Manœuvre |
| Supérieur de 50 % à la Contenance | Impossible de prendre la mer |

> « Les objets personnels que les membres d'équipage portent sur eux ou dans leur sac ne sont normalement pas comptés dans l'occupation de la Contenance. » — `MDG 12 l.77`

**Traits et Améliorations** : les **Traits** sont intégrés à la construction initiale (immuables), les **Améliorations** peuvent être ajoutées/retirées plus tard (`MDG 12 l.81`).

**Sources RAW :** `MDG 12 l.5-81` (intro, Équipage l.21, table espaces l.23-35, Voiles/Avirons l.37-45, Manœuvre l.48-50, Taille l.52-54, E/BE l.56-58, B/BB l.60-64, Contenance + table surcharge l.66-77, Traits/Améliorations l.79-81).

**Voir aussi :** [`catalogue-equipement.md`](catalogue-equipement.md) § [MDG 12] (tables *Exemples de bateaux* et *Caractéristiques de bateau standard*) · § Construction navale (MDG) · § Traits de navire (MDG) · § Améliorations de navire (MDG) · [`deplacement.md`](deplacement.md) (voyage, vitesses).

**Implémente :** [État calculé](../implemente.generated.md#4eequipementnavires-profil-et-caracteristiques-mdg)

---

## Construction navale (MDG)

**Source : MDG 12 l.108-164**

Procédure pour qu'un Personnage construise (ou fasse construire) son vaisseau, ou que le MJ en crée un. On fixe successivement : Taille, mode de propulsion, manœuvrabilité, vitesse, puis Traits/Améliorations (`MDG 12 l.110`). Certains exemples de bateaux ne sont pas reproductibles à l'identique par ces règles — la diversité des constructeurs de la Mer des Griffes l'explique ; la table standard sert de guide approximatif (`MDG 12 l.118`).

**Étape 1 – Taille** : choisir une Taille/un type donne des Caractéristiques de base (table *Caractéristiques de bateau standard*, au catalogue), à ajuster ensuite ; le prix indiqué vaut pour un navire de cette Taille sans modificateur ni élément additionnel (`MDG 12 l.116-129`).

**Étape 2 – Propulsion principale (voiles ou avirons)** : beaucoup de navires ont les deux Caractéristiques mais comptent surtout sur l'une. Choisir la méthode principale et **réduire de 2 le Mouvement de l'autre** (minimum 3). Les plus grandes catégories ne peuvent pas être propulsées à la rame (`MDG 12 l.133`).

**Étape 3 – Coût selon la manœuvrabilité** : un bonus de Manœuvre exige une fabrication minutieuse et coûte cher ; les défauts la réduisent et abaissent le prix (`MDG 12 l.137`) :

| Modificateur de Manœuvre | Modificateur de coût |
|---|---|
| –2 DR | –40 % |
| –1 DR | –20 % |
| +1 DR | +20 % |

**Étape 4 – Coût selon la vitesse** : la vitesse dérive du M des Voiles/Avirons et s'ajuste ; un gain de vitesse rogne la Contenance (et inversement), les pénalités de Manœuvre se cumulant avec l'étape 3 (`MDG 12 l.147`) :

| Trait de vitesse | Mod. vitesse | Mod. Contenance | Mod. Man | Mod. coût |
|---|---|---|---|---|
| Escargot | –3 | Double la Contenance | –2 DR | – |
| Très lent | –2 | +50 % de Contenance | –1 DR | – |
| Lent | –1 | +25 % de Contenance | – | – |
| Moyen | – | – | – | – |
| Rapide | +1 | –25 % de Contenance | – | – |
| Très rapide | +2 | –50 % de Contenance | – | +10 % |
| Foudroyant | +3 | –75 % de Contenance | – | +10 % |

**Sources RAW :** `MDG 12 l.108-164` (intro l.108-112, Étape 1 l.114-129, Étape 2 l.131-133, Étape 3 + table l.135-143, Étape 4 + table l.145-164).

**Voir aussi :** [`catalogue-equipement.md`](catalogue-equipement.md) § [MDG 12] (table *Caractéristiques de bateau standard*) · § Navires — profil et Caractéristiques (MDG) · § Traits de navire (MDG) · § Améliorations de navire (MDG).

**Implémente :** [État calculé](../implemente.generated.md#4eequipementconstruction-navale-mdg)

---

## Traits de navire (MDG)

**Source : MDG 12 l.167-193**

Les **Traits** sont intégrés à la construction initiale et, contrairement aux Améliorations, ne peuvent être ni ajoutés ni modifiés une fois la charpente terminée (`MDG 12 l.169`).

**Peu maniable (Indice)** — jusqu'à **3 niveaux** ; chaque niveau impose **–1 DR** sur tous les Tests de **Ramer** et de **Voile**, et **réduit le coût de base de 10 % par niveau** (`MDG 12 l.171-175`).

**Renforcé (Indice)** — bateau bâti pour le combat ; chaque niveau ajoute **+10 à l'Endurance**, jusqu'à **3 niveaux**. Par niveau : **–10 % de Contenance de base** et **+10 % au coût de base** (`MDG 12 l.177-181`).

**Robuste** — modèle fiable et bien fabriqué ; **+2 DR** sur les Tests d'équipage d'**Affaler les voiles**. **+10 % au coût de base** (`MDG 12 l.183-187`).

**Solide (Indice)** — construit pour endurer la guerre ; jusqu'à **3 niveaux**, chaque niveau **augmente les Blessures de 30 %**. Par niveau : **–10 % de Contenance de base** et **+20 % au coût de base** (`MDG 12 l.189-193`).

**Sources RAW :** `MDG 12 l.167-193` (Peu maniable l.171-175, Renforcé l.177-181, Robuste l.183-187, Solide l.189-193).

**Voir aussi :** [`catalogue-equipement.md`](catalogue-equipement.md) § [MDG 12] (Traits dans la colonne *Traits et Améliorations* des exemples) · § Navires — profil et Caractéristiques (MDG) · § Construction navale (MDG).

**Implémente :** [État calculé](../implemente.generated.md#4eequipementtraits-de-navire-mdg)

---

## Améliorations de navire (MDG)

**Source : MDG 12 l.195-364**

Modifications ajoutables après coup à un vaisseau ; d'autres figurent dans le **Compagnon de Mort sur le Reik**, mais MDG ne retient que celles pertinentes pour les navires et navires de guerre **maritimes** (`MDG 12 l.197-199`). Les bateaux Minuscules et Très Petits sont souvent trop courts pour la plupart de ces Améliorations (`MDG 12 l.203`). Coûts et Poids (Enc) au catalogue.

**Ancre** — fixe le bateau en place : tant qu'elle est abaissée à un emplacement approprié (l'océan est souvent trop profond), ni vents ni courants n'affectent le navire. La **lever rapidement** demande un **Test étendu de Force** au cabestan, **Complexe (–10)** (Petits/Moyens) ou **Difficile (–20)** (plus grands), DR total fonction de la profondeur (≈15 DR en général) (`MDG 12 l.205-213`).

**Bélier** — éperon métallique fixé à l'avant : fournit **5 PA** contre les Dégâts de collision/attaque venant de l'avant, et ajoute **+5 au Bonus d'Endurance** pour le calcul de l'Indice de Collision quand le navire au Bélier frappe l'autre de sa proue (`MDG 12 l.215-221`).

**Blindage** — posable uniquement sur chantier spécialisé (2 semaines pour Petits/Moyens, 1 mois au-delà) ; ports à chantier retenus en adaptation (champ `chantierNavalSpecialise` de `naval-ports.json`) : Dietershafen (`MDG 03 l.196`), Kraka Ravnsvake, chantier d'Hardrak (`MDG 06 l.104`), Altdorf, chantier Spee (`ACE 05 l.882`). Fonctionne comme une armure : les coups à la **Coque** voient leurs Dégâts réduits des **PA** puis du **BE** ; contrairement à l'armure personnelle, il **ne peut pas être sacrifié pour éviter une Blessure Critique**. **Bronze : 1 PA** ; **Fer : 2 PA** mais si le navire devient *Sali*, les plaques de fer rouillent et perdent leurs PA (`MDG 12 l.223-236`).

**Cabine de luxe** — occupe deux cabines normales ; sur autorisation du MJ, son occupant gagne **+10 aux Tests de Sociabilité** faits à l'intérieur (`MDG 12 l.238-244`).

**Clinfoc** — misaine supplémentaire ; nécessite un beaupré (qui rallonge le navire de 10 %). Un bateau à voiles doté d'un Clinfoc utilise la table *Effet du vent (Clinfoc)* au lieu de la table standard (`MDG 12 l.246-264`).

| Effet du vent (Clinfoc) — d10 | Vent arrière | Vent latéral | Vent de face |
|---|---|---|---|
| Calme plat | Encalminé | Encalminé | Encalminé |
| Légère brise | +10 % | +0 % | –10 % |
| Brise fraîche | +25 % | Virement de bord +25 % | –25 % |
| Vent modéré | +25 % | Virement de bord +25 % | –50 % |
| Vent violent | +50 % | Affaler les voiles | Affaler les voiles |
| Violente tempête | Affaler les voiles | Affaler les voiles | Affaler les voiles |

**Embarcation de bord** — un navire à Contenance suffisante peut embarquer un autre bateau (transbordement cargaison/passagers, canot de sauvetage, voire remorquage du grand navire à **M1 et Man –4 DR**). L'embarcation va de Taille Minuscule à Très Petite ; son Coût et son Poids sont ceux de son modèle (`MDG 12 l.266-272`).

**Figure de proue** — sculpture de proue censée porter chance. Si elle est de très bonne facture (au moins deux Atouts *Raffiné*), elle **ajoute +1 au Moral total** (`MDG 12 l.274-282`).

**Freins** — deux ailettes de bois dépliables sur les côtés : ouvrir les freins augmente la résistance et **réduit le M de 1 ou 2** (ouverture à moitié ou totale). Dans un Détroit ou un Tourbillon, ils augmentent d'autant le **M effectif du courant** (`MDG 12 l.284`).

**Lissage** — coque polie pour réduire la résistance ; pose d'1 à 2 semaines en chantier. Confère **M +1**. Réparer une coque lissée coûte **+50 %** ; des réparations moins chères font perdre le bénéfice du Lissage (`MDG 12 l.287-295`).

**Nid-de-pie** — plateforme au sommet du mât ; un Personnage qui s'y trouve gagne sur ses Tests de **Perception** pour repérer en mer **+1 DR** (Taille Petite à Moyenne) ou **+2 DR** (Grande à Monstrueuse) (`MDG 12 l.297-303`).

**Propulsion à vapeur** — confère **M 4** quelle que soit la direction du vent tant qu'il reste du carburant ; entretien par un ingénieur, les Tests de **Navigation** étant remplacés par des Tests de **Métier (Ingénieur)**. Sur un double raté à ce Test, un Échec Stupéfiant ou un Coup Critique à la Coque, on lance dans la table *Panne de Vapeur* (au catalogue) (`MDG 12 l.305-313`).

**Ralentisseurs latéraux** — Amélioration listée (Coût/Poids par Taille au catalogue) (`MDG 12 l.315-354`).

**Sabord** — trappe refermable permettant de tirer à l'abri d'un couvert (grands Sabords : canons/balistes ; petits : arquebuses, arcs, arbalètes). Sans Sabords, on tire depuis le pont, **sans aucun couvert** ; un Sabord donne une **couverture totale**. L'ouvrir/le fermer est **une seule action** ; ouverts, ils sont un danger si le navire coule (`MDG 12 l.356-364`).

**Sources RAW :** `MDG 12 l.195-364` (Ancre l.205-213, Bélier l.215-221, Blindage l.223-236, Cabine de luxe l.238-244, Clinfoc + table l.246-264, Embarcation de bord l.266-272, Figure de proue l.274-282, Freins l.284, Lissage l.287-295, Nid-de-pie l.297-303, Propulsion à vapeur l.305-313, Ralentisseurs latéraux l.315-354, Sabord l.356-364).

**Voir aussi :** [`catalogue-equipement.md`](catalogue-equipement.md) § [MDG 12] (Coûts/Poids des Améliorations, table *Panne de Vapeur*) · § Navires — profil et Caractéristiques (MDG) · § Pièces d'artillerie navale (MDG) (Sabords & tir).

**Implémente :** [État calculé](../implemente.generated.md#4eequipementameliorations-de-navire-mdg)

---

## Pièces d'artillerie navale (MDG)

**Source : MDG 12 l.367-472**

Même les petits marchands s'arment ; MDG liste les pièces les plus fréquentes sur les navires de l'Empire (liste plus complète dans **Aux Armes !**). Les pièces d'artillerie suivent les **règles des armes à main** : impossible de manier une arme de siège sans la compétence du **Groupe d'armes** approprié — les armes du Groupe **Poudre noire** exigent un équipage doté de **Projectiles (Ingénierie ou Poudre noire)** (`MDG 12 l.373-375`). Pour une **baliste**, n'importe quel Personnage peut tenter un Test de **Projectiles (Arbalète)** avec sa CT, mais l'arme **perd alors tous ses Atouts** tout en conservant ses Défauts (`MDG 12 l.377`). Les munitions sont spécifiques : un canon ne tire pas de balles d'arquebuse, ni une baliste de carreaux d'arbalète (`MDG 12 l.379`).

Catégories : **Balistes** (grandes arbalètes à torsion, carreaux à pointe de fer), **Canons** (armes de précision, surtout de Nuln), **Mortiers** (tir en cloche, peu efficaces sur la coque mais mortels sur le pont et incendiaires) et **Pierriers** (tromblons géants sur pivot/trépied) (`MDG 12 l.381-395`). Stats, prix, Enc et munitions : tables au catalogue.

**Placement des canons sur le pont** : concentrer les pièces d'un côté (bordée) ou à la proue donne un avantage tactique mais compromet le déplacement (`MDG 12 l.430`) :
- poids d'un côté **> 25 % de la Contenance** → **–1** supplémentaire au M et à la Man, et **–1 DR** aux Tests de Navigation (`MDG 12 l.432`) ;
- poids d'un côté **> 50 % de la Contenance** → **–2** au M et à la Man, et **–2 DR** aux Tests de Navigation (`MDG 12 l.433`).

Un placement équilibré n'impose pas de pénalité ; du lest de compensation (sacs de sable) peut rééquilibrer la répartition (`MDG 12 l.435`).

**Nouveaux Atouts et Défauts d'arme :**

**Arme d'équipe (Indice)** — Défaut : l'arme n'est efficace qu'avec une équipe entière (tous dotés de la compétence Projectiles requise) ; l'un d'eux est nommé pour faire le Test (`MDG 12 l.440-444`). Un équipage incomplet inflige des pénalités cumulatives :

| Équipage présent | Arme d'équipe 2 | Arme d'équipe 3 | Arme d'équipe 4 |
|---|---|---|---|
| 4 | N/A | N/A | N/A |
| 3 | N/A | N/A | Temps de Recharge doublé |
| 2 | N/A | Temps de recharge doublé | Reçoit le Défaut *Imprécise* |
| 1 | Temps de recharge doublé | Reçoit le Défaut *Imprécise* | Reçoit le Défaut *Dangereuse* |

Si un Défaut ainsi reçu est déjà présent, c'est **–10** supplémentaire à tous les Tests de Projectiles. Un membre peut apporter son **Soutien** au Test de recharge ; un Incident de tir affecte **tous** les membres de l'équipe (`MDG 12 l.458-464`).

**Tir de zone (Indice)** — Atout : nuage de projectiles frappant plusieurs cibles, selon la portée (`MDG 12 l.466-472`) :
- **Bout portant** : une seule cible ; **ajoute l'Indice aux Dégâts**.
- **Courte à Longue** : la cible **plus les (Indice) créatures visibles les plus proches**, deux cibles ne pouvant être à plus de (Indice) mètres l'une de l'autre.
- **Extrême** : comme Courte à Longue, mais **réduit les Dégâts de (Indice)**.

**Sources RAW :** `MDG 12 l.367-472` (règles d'usage l.367-379, catégories l.381-395, tables pièces & munitions l.397-426, placement l.428-435, Arme d'équipe + table l.440-464, Tir de zone l.466-472).

**Voir aussi :** [`catalogue-equipement.md`](catalogue-equipement.md) § [MDG 12] (tables *Pièces d'artillerie* et *Munitions pour pièces d'artillerie*) · [`combat.md`](combat.md) (armes à distance, Atouts/Défauts, Portée) · § Améliorations de navire (MDG) (Sabords).

**Implémente :** [État calculé](../implemente.generated.md#4eequipementpieces-d-artillerie-navale-mdg)

## Parchemins, bâtons et baguettes — ADE II 04

**Source :** ADE II 04 l.398-452. Les objets qu'un lanceur lit ou tient pour incanter.

> « De nombreuses autres espèces ou cultures pourraient néanmoins produire un travail de qualité similaire. » — `ADE II 04 l.15`

### Tableau des parchemins

> « Le premier jet indique de quel Domaine provient le sort, tandis que le second détermine le Niveau d'Incantation maximum du sort. » — `ADE II 04 l.402`

> « Si les NI d'un Domaine sont trop bas, prenez le sort avec le NI le plus bas. » — `ADE II 04 l.402`

| d100 | Domaine | NI max |
|---|---|---|
| 01–03 | Magie Mineure | 0 |
| 04–25 | Arcane | 1 |
| 26–33 | Bête | 2 |
| 34–41 | Mort | 3 |
| 42–49 | Feu | 4 |
| 50–57 | Cieux | 5 |
| 58–65 | Métal | 5 |
| 66–73 | Vie | 6 |
| 74–81 | Lumière | 7 |
| 82–89 | Ombres | 8 |
| 90 | Magie naturelle | 9 |
| 91–93 | Sorcellerie | 9 |
| 94–96 | Démonologie | 10 |
| 97–99 | Nécromancie | 11 |
| 00 | Chaos (n'importe quel dieu du Chaos) | 12 |

### Lire un parchemin

> « Utiliser un parchemin qui produit un sort du Domaine de la Magie naturelle compte comme une source de Corruption mineure. Utiliser un parchemin qui produit un sort des Domaines de la Démonologie, Nécromancie, Sorcellerie ou Chaos compte comme une source de Corruption modérée. » — `ADE II 04 l.418`

> « Pour lancer le sort, l'utilisateur doit brandir le parchemin et lire les mots de commande, puis réussir un Test de **Langue (Magick) Intermédiaire (+0)**. Si le parchemin est destiné à un non-sorcier, l'utilisateur doit réussir un Test de **Langue Difficile (–20)** dans la langue employée sur le parchemin. » — `ADE II 04 l.420`

> « Effectuer ce Test est une Action. Si l'utilisateur réussit le Test, il lance le sort et le parchemin est détruit. S'il échoue, rien ne se passe et il peut réessayer lors des Rounds suivants. » — `ADE II 04 l.422`

> « Lancer un sort à partir d'un parchemin peut entraîner des Incantations Imparfaites, mais les parchemins sont conçus dans des conditions contrôlées de telle sorte que les sorts contenus à l'intérieur agissent toujours comme s'ils étaient lancés avec des composants » — `ADE II 04 l.424`

### Bâtons

> « Si un lanceur de sorts utilise un bâton fait pour attirer un Vent de Magie, les sorts du Domaine correspondant ont leur NI réduit de 1 (jusqu'à un minimum de 0). Si le lanceur de sorts a été formé par un Collège de Magie, ce bénéfice s'applique également à tous les sorts d'Arcane qu'il lance. » — `ADE II 04 l.430`

> « Ces artefacts puisent de façon égale dans tous les Vents de Magie pour renforcer ces Domaines moins connus. » — `ADE II 04 l.432`

> « Si les Personnages trouvent un bâton, effectuez un lancer sur le *Tableau Domaines* de la section des parchemins (page 64) pour découvrir à quelle tradition magique il est associé (en relançant les résultats Magie Mineure ou Arcane). » — `ADE II 04 l.434`

> « Lancer le dé sur le *Tableau Particularités et Malédictions* uniquement si le bâton possède une affinité avec l'un des Domaines suivants : Démonologie, Chaos, Magie naturelle, Nécromancie ou Sorcellerie. Ajoutez également +40 au résultat du lancer. » — `ADE II 04 l.436`

> « Relancez le dé pour tout résultat indiquant que le bâton a été fabriqué par un maître des runes nain, car ces derniers n'ont pas le temps de façonner des artefacts aussi délicats. » — `ADE II 04 l.438`

### Tableau des baguettes

> « Pour bénéficier des pouvoirs d'une baguette, le sorcier doit la tenir dans sa main principale lorsqu'il effectue un Test d'**Incantation** ou de **Focalisation**. » — `ADE II 04 l.442`

- **01–32** — « Baguette de jade : cette baguette augmente la portée des sorts. Doublez la portée des sorts lancés en tenant la baguette de jade. » — `ADE II 04 l.448`
- **33–52** — « Baguette de jais : cette baguette est utilisée par les lanceurs de sorts pour augmenter la durée de leurs sorts. La durée d'un sort lancé avec une baguette de jais est doublée. » — `ADE II 04 l.449`
- **53–74** — « Baguette tellurique : cette baguette aide à contrôler la dispersion des énergies magiques. Lorsqu'un lanceur de sorts l'utilise, il peut ignorer une Incantation Imparfaite Mineure lors d'un Test d'Incantation ou de Focalisation. La magie non maîtrisée est piégée dans la baguette et lentement évacuée dans la terre au cours des 24 prochaines heures. Pendant ce temps, la baguette ne peut pas être utilisée pour ignorer une autre Incantation Imparfaite Mineure. » — `ADE II 04 l.450`
- **75–95** — « Baguette des vents : la baguette est fabriquée de façon à compenser les moments où le souffle des Vents de Magie est faible. Si un lanceur de sorts se trouve dans une situation où les Vents Tourbillonnants lui infligent des modificateurs négatifs (WFJDR, page 238), il peut ignorer ces modificateurs pendant 1d10 Rounds. Après ce délai, la baguette est déchargée. 24 heures sont nécessaires pour qu'elle régénère ses réserves d'énergie magique. » — `ADE II 04 l.451`
- **96–00** — « Bâton interdit : cet artefact magique dangereux aide à focaliser les Vents de Magie en aspirant la vitalité du porteur. Si un lanceur de sorts tente de lancer un sort et échoue, il peut décider de perdre jusqu'à trois Blessures, en ajoutant +1 DR au Test d'Incantation pour chaque Blessure. Après avoir utilisé cette capacité, le Bâton interdit ne peut plus être utilisé pendant 24 heures. » — `ADE II 04 l.452`

**Sources RAW :** `ADE II 04 l.3-16` (cadre), `ADE II 04 l.398-452` (parchemins l.398-424, bâtons l.426-438, baguettes l.440-452).

**Voir aussi :** [`magie.md`](magie.md) (Sorts de Contact — bâton enchanté) · [`activites.md`](activites.md) § Identifier un artefact magique — ADE II 04 · [`corruption.md`](corruption.md)

**Implémente :** [État calculé](../implemente.generated.md#4eequipementtableau-des-baguettes)

## Anneaux, talismans et objets insolites — ADE II 04

**Source :** ADE II 04 l.455-505. Trois tables d100 d'artefacts qui ne sont ni des armes, ni des armures, ni des parchemins ou des bâtons.

> « De nombreux anneaux permettant à leur porteur de lancer un sort, sont souvent fabriqués pour les non-sorciers et lancent le sort avec +0 DR. » — `ADE II 04 l.459`

> « Les objets insolites sont des artefacts magiques plus rares fabriqués dans un but qui peut ne pas sembler utile d'emblée aux aventuriers. » — `ADE II 04 l.490`

### Tableau des anneaux

- **01–37** — « Anneau de sort : un anneau de sort fonctionne de la même façon qu'un parchemin et permet à son porteur de lancer un seul sort. Contrairement à un parchemin, l'anneau ne se détruit pas une fois qu'il a lancé le sort, et le porteur n'a pas besoin de réussir un Test de Langue. Déterminez le sort contenu dans un anneau de sort avec la même méthode que pour un parchemin. Lorsque le porteur lance le sort, l'anneau ne peut plus être utilisé pendant 24 heures. Les anneaux de sort sont rares dans l'Empire, et sont tous immanquablement appelés « l'Anneau de Volans » (comme s'il n'y en avait qu'un), à la grande frustration des sorciers plus avisés, car les techniques nécessaires aux sorciers humains pour fabriquer ces artefacts ont été initialement enseignées sous la supervision de Volans. » — `ADE II 04 l.465`
- **38–64** — « Anneau de coups : le porteur de cet anneau peut utiliser un pouvoir à la fois pendant un tour, puis doit patienter 24 heures avant de le réutiliser. Chaque pouvoir consiste à conférer le bénéfice de l'un des Talents suivants : coup puissant, Frappe assommante et Frappe blessante. » — `ADE II 04 l.466`
- **65–81** — « Anneau rubis de ruine : l'Anneau rubis de ruine est un type d'anneau de sort pouvant être utilisé pour lancer le sort Grands feux d'U'Zhul (WFJDR, page 248) du Domaine du Feu. Contrairement aux anneaux de sort ordinaires, un Anneau rubis de ruine peut être utilisé trois fois au cours d'une période de 24 heures. » — `ADE II 04 l.467`
- **82–00** — « Anneau de protection : ces anneaux sont enchantés pour protéger le porteur d'une Créature précise. Pour déterminer de quelle Créature il s'agit, effectuez un lancer sur le Tableau Créature aléatoire de la page 55. Les Blessures infligées au porteur par cette Créature sont divisées par deux. » — `ADE II 04 l.468`

**Implémente :** [État calculé](../implemente.generated.md#4eequipementtableau-des-anneaux)

### Tableau des talismans

- **01–30** — « Pierre d'obsidienne : ces amulettes sont enchantées pour dissiper les magies hostiles qui ciblent le porteur. Si un sort hostile cible le porteur, lancez un d100 ; si le résultat est inférieur ou égal à 30, le sort échoue. Les tentatives de dissiper la magie hostile en portant cette amulette bénéficient d'un bonus de +3 DR. » — `ADE II 04 l.479`
- **31–45** — « Pierre de l'aube : une pierre de l'aube est souvent fixée sur une pièce d'armure pour l'imprégner d'un niveau de protection supplémentaire. Si la pièce d'armure est endommagée, la pierre de l'aube se brise et permet d'ignorer les dégâts. » — `ADE II 04 l.480`
- **46–58** — « Amulette d'opale : l'amulette d'opale contient un enchantement de guérison puissant. Retirez 1d10 Blessures de la première attaque subie par le porteur. L'amulette peut uniquement être utilisée une fois toutes les 24 heures. » — `ADE II 04 l.481`
- **59–65** — « Graine de renaissance : ces amulettes ressemblent à de simples gravures sur bois, mais sont de puissants artefacts. Le porteur d'une Graine de renaissance compte comme ayant le Trait de créature Régénération (WFJDR, page 341). » — `ADE II 04 l.482`
- **66–73** — « Amulette de cuivre trois-fois-béni : cette amulette réduit les Dégâts de toutes les attaques ciblant le porteur de -1. Le porteur d'une telle amulette reçoit également un bonus de +30 aux Tests de Résistance visant à éliminer l'État Empoisonné. L'amulette devient également verte en présence de poisons. » — `ADE II 04 l.483`
- **74–82** — « Amulette d'argent vertueux : le porteur de cette amulette ne souffre pas des effets de la Peur et bénéficie d'un bonus de +2 DR aux Tests pour résister à la Terreur. » — `ADE II 04 l.484`
- **83–00** — « Charme du voyageur : ces amulettes sont souvent fabriquées par des sorciers de village et sont très appréciées des nomades, marchands ambulants, soldats et vagabonds. Ceux qui les transportent peuvent ignorer le premier État Exténué qu'ils reçoivent chaque jour. » — `ADE II 04 l.485`

**Implémente :** [État calculé](../implemente.generated.md#4eequipementtableau-des-talismans)

### Tableau des objets insolites

- **01–15** — « Chaise percée auto-nettoyante : ces pièces de poterie en céramique légères sont associées à la ville de Marienburg, où la communauté elfique les offre en cadeau à leurs voisins humains. Un Personnage qui utilise régulièrement un tel dispositif obtient un bonus de +10 aux Tests de Résistance visant à éviter d'attraper une maladie. » — `ADE II 04 l.494`
- **16–22** — « Arme illusoire : occasionnellement fabriquées pour les roublards ou les comédiens, ces armes ressemblent à des vraies, mais n'infligent aucun dégât. Les armes illusoires sont généralement des dagues, mais il en existe de plus grandes, ainsi que des carquois de flèches illusoires. » — `ADE II 04 l.495`
- **23–27** — « Luth à accordage automatique : les puristes musicaux ont beau pinailler, un ménestrel en possession d'un de ces luths peut se concentrer sur sa performance sans s'inquiéter de jouer faux. Un musicien équipé d'un luth à accordage automatique bénéficie d'un bonus de +10 aux Test de Musicien (Luth). » — `ADE II 04 l.496`
- **28–33** — « Sable de projection : cette substance fine, mais abrasive, aurait été fabriquée en Ind. Elle est vendue dans de petites pochettes contenant suffisamment de sable pour quatre utilisations. Ce sable peut être jeté de la même façon qu'une fléchette. Il n'inflige pas de dégât, mais si la cible est touchée à la tête, elle subit un État Aveuglé. » — `ADE II 04 l.497`
- **34–42** — « Décret du cinquième domaine : lorsque ce petit parchemin est présenté à quelqu'un avec une explication le décrivant, qu'il s'agisse d'une licence, d'une charte ou d'une lettre de recommandation, l'interlocuteur doit effectuer un Test de Perception Très Difficile (–30). En cas d'échec, le parchemin semble correspondre exactement à la description de son propriétaire. » — `ADE II 04 l.498`
- **43–48** — « Briquet de Dazh : on raconte que ces petits morceaux de silex ont été bénis par un dieu du feu kislévite. Lorsque cet objet est mis en contact avec une matière inflammable, celle-ci s'enflamme automatiquement. » — `ADE II 04 l.499`
- **49–50** — « Pierre hurlante : la pierre hurlante est un artefact peu commun, même parmi les autres objets insolites, et a l'apparence d'un petit crâne taillé dans du granite blanc poli. Lorsqu'une créature vivante de Taille Petite ou plus grande entre dans le champ de vision de la pierre, celle-ci se met à hurler. Les cris prennent fin lorsque le crâne ne peut plus voir la créature vivante, par exemple si celle-ci sort de son champ de vision ou si les yeux du crâne sont couverts. Si quelqu'un tente de se faufiler sans se faire remarquer par le crâne, traitez ce dernier comme s'il avait une Perception de 75. » — `ADE II 04 l.500`
- **51–64** — « Bottes d'anti-pistage : ces bottes ne laissent aucune trace, ce qui rend la traque d'un Personnage qui les porte particulièrement difficile. Tous les Tests de Pistage effectués contre le Personnage subissent une pénalité de –20. » — `ADE II 04 l.501`
- **65–69** — « Miroirs d'omnivision : ces miroirs sont fabriqués par paires. Au lieu de voir sa propre réflexion dans le miroir, un Personnage voit ce qui se trouve en face du miroir associé. L'effet est annulé si les miroirs sont éloignés l'un de l'autre à plus de 800 kilomètres. Si les Personnages trouvent un miroir d'omnivision, il y a 70 % de chance que quelqu'un d'autre possède son double. » — `ADE II 04 l.502`
- **70–75** — « Tasse belliqueuse : plusieurs sinistres récipients à boisson proviennent de Norsca, et certains arrivent jusqu'à l'Empire. Leur apparence varie : certains sont taillés dans le bois tandis que d'autres sont des crânes humains rendus étanches avec du goudron et de l'argile. Ils sont généralement utilisés au début ou à la fin des combats rituels, et nombreuses sont les malheureuses victimes à avoir fait don de leur crâne pour la création d'une nouvelle tasse. Une personne peut boire dans la tasse une fois par jour. Boire de l'eau dans la tasse permet au buveur d'ignorer le premier État Hémorragique qu'il reçoit ce jour. Boire un alcool fort lui permet d'ignorer la première Blessure Critique qu'il reçoit ce jour. Boire le sang frais d'un ennemi vaincu lui accorde 100 PX et 1 point de Corruption. » — `ADE II 04 l.503`
- **76–89** — « Cape elfique : ces capes sont fabriquées par des mages elfes sylvains et apportent un excellent camouflage à leur porteur dans les environnements ruraux. Les Tests de Perception ou de Capacité de Tir effectués à l'encontre du porteur subissent une pénalité de –20. » — `ADE II 04 l.504`
- **90–00** — « Couronne de commandement : ces cercles dorés ont été fabriqués par des sorciers pour aider les commandants militaires à inspirer leurs soldats. Le porteur de la couronne de commandement bénéficie d'un bonus de +20 aux Tests de Commandement. » — `ADE II 04 l.505`

**Sources RAW :** `ADE II 04 l.455-505` (anneaux l.455-468, talismans l.471-485, objets insolites l.488-505).

**Voir aussi :** [`activites.md`](activites.md) § Identifier un artefact magique — ADE II 04 · [`combat.md`](combat.md) (Atouts d'arme magiques, Munitions magiques) · [`maladies.md`](maladies.md) (Test de Contraction) · [`corruption.md`](corruption.md).

**Implémente :** [État calculé](../implemente.generated.md#4eequipementtableau-des-objets-insolites)
