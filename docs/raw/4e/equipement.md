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

---

<!-- MDG-INTEGRATION -->

## Embarcations de l'Empire (MSRC)

### Règle

#### Le bateau › Quelques bateaux

| Bateau | Prix | Enc | Porte | Mouv. | Long. |
|---|---|---|---|---|---|
| Barque | 6 CO | 25 | 60 | 4 | 5 m |
| Esquif de pêche | 45 CO | 35 | 120 | 6 | 10 m |
| Barge moyenne | 225 CO | 100 | 300 | 8 | 15 m |
| Grande barge | 445 CO | 180 | 500 | 6 | 25 m |
| Bateau de patrouille | 655 CO | 420 | 80 | 9 | 20 m |

(MSRC 07 l.172-178, MSRC 07 l.182)

| Bateau | Avance à | E | B | Dispo. |
|---|---|---|---|---|
| Barque | rames | 35 | 10 | Limitée |
| Esquif de pêche | rames, voile | 40 | 20 | Limitée |
| Barge moyenne | rames, voile | 45 | 60 | Rare |
| Grande barge | rames, voile | 45 | 90 | Rare |
| Bateau de patrouille | rames, voile | 60 | 120 | Exotique |

(MSRC 07 l.172-178)

**Le bateau de patrouille** a 1 PA et un bélier, déjà comptés. (MSRC 07 l.180)

### Preuves

> « \*Les bateaux de patrouille sont renforcés par un placage en bronze qui leur offre 1 Point d'Armure. Ils sont également équipés d'un bélier. Les malus à la vitesse de mouvement et au Chargement sont déjà calculés dans le profil. » — `MSRC 07 l.180`

> « \*\*Ici, Encombrement veut dire le poids et le volume du bateau. Le Chargement est le nombre de Points d'Encombrement que le bateau peut » — `MSRC 07 l.182`

Table des embarcations : `MSRC 07 l.172-178`.

---

## Améliorer un bateau fluvial (MSRC)

### Règle

#### Améliorer › Coque

**Le poids compte.** Chaque point d'Encombrement ajouté en retire un à ce que porte le bateau. (MSRC 12 l.5)

| Pour 10 m de long | Prix | Enc |
|---|---|---|
| Blindage de bronze | 150 CO | +115 |
| Blindage de fer | 200 CO | +100 |
| Coque de course | 220 CO | −50 |
| Lissage | 40 CO | 0 |

(MSRC 12 l.11, MSRC 12 l.13, MSRC 12 l.23, MSRC 12 l.25, MSRC 12 l.42, MSRC 12 l.44)

- **Blindage de bronze** : 1 PA. À gratter tous les trois mois, sinon −1 de Mouvement et −10 aux Tests de Navigation. (MSRC 12 l.17)
- **Blindage de fer** : 2 PA. À gratter tous les mois, sinon le même malus, et il ne protège plus. (MSRC 12 l.19)
- **Lissage** : +1 de Mouvement. Une semaine de chantier au moins. Réparer coûte moitié plus cher, sinon l'effet se perd. (MSRC 12 l.46, MSRC 12 l.48)
- **Coque de course** : deux fois plus vite. Réparer coûte le double, et tout Test de réparation monte d'un cran. (MSRC 12 l.27, MSRC 12 l.37)

**Avec une coque de course, Test de Navigation (−10) toutes les heures.** (MSRC 12 l.35)

| Raté, à | Vitesse |
|---|---|
| 0 à −3 DR | normale |
| −4 ou −5 DR | la moitié |
| −6 DR ou moins | la moitié, jusqu'à une réparation à la moitié du prix de la coque |

(MSRC 12 l.35)

#### Améliorer › Direction, cabine et voiles

| Prix, en CO | Barque | Esquif | Barge moy. | Gr. barge |
|---|---|---|---|---|
| Allégement | 20 | 50 | 150 | 250 |
| Bélier | – | 15 | 30 | 60 |
| Bouteur | 8 | 30 | 60 | 120 |
| Clinfoc | 5 | 20 | 40 | 80 |
| Gréement de course | 8 | 30 | 60 | 120 |
| Murs blindés | 15 | 60 | 120 | 300 |
| Plat-bord | 5 | 15 | 30 | 45 |
| Ralentisseurs | 10 | 45 | 75 | 140 |
| Safran | 5 | 25 | 50 | 120 |

(MSRC 12 l.54, MSRC 12 l.62, MSRC 12 l.70, MSRC 12 l.80, MSRC 12 l.107, MSRC 12 l.115, MSRC 12 l.125, MSRC 12 l.133, MSRC 12 l.207)

| Encombrement | Barque | Esquif | Barge moy. | Gr. barge |
|---|---|---|---|---|
| Allégement | −10 | −15 | −45 | −80 |
| Bélier | – | 30 | 60 | 120 |
| Bouteur | 5 | 35 | 55 | 95 |
| Clinfoc | 5 | 25 | 45 | 70 |
| Gréement de course | 5 | 15 | 25 | 50 |
| Murs blindés | 15 | 40 | 80 | 160 |
| Plat-bord | 5 | 20 | 35 | 60 |
| Ralentisseurs | 15 | 40 | 50 | 110 |
| Safran | 5 | 20 | 40 | 80 |

(MSRC 12 l.56, MSRC 12 l.64, MSRC 12 l.72, MSRC 12 l.82, MSRC 12 l.109, MSRC 12 l.117, MSRC 12 l.127, MSRC 12 l.135, MSRC 12 l.209)

**Un bateau de patrouille** compte comme une barge moyenne, sauf pour le bélier : il l'a déjà. (MSRC 12 l.54, MSRC 07 l.180)

- **Allégement** : plus de cabine, et 75 % de cargaison en plus. Un bateau construit ainsi coûte 75 % du prix. (MSRC 12 l.119)
- **Bélier** : 5 PA à la proue. Quand tu percutes, l'autre bateau prend tous les Dégâts. (MSRC 12 l.211)
- **Bouteur** : +20 aux Tests de Navigation avec une personne à chaque gouvernail, −1 de Mouvement. (MSRC 12 l.66)
- **Cabine de luxe**, 155 CO et 40 Enc : +10 aux Tests de Sociabilité à l'intérieur, si le MJ l'accepte. (MSRC 12 l.99, MSRC 12 l.101, MSRC 12 l.103)
- **Clinfoc** : 5 % de mieux vent arrière, rien de côté, malus doublé par vent contraire. Il allonge le bateau de 10 %. (MSRC 12 l.129)
- **Gréement de course**, clinfoc compris : 10 % de mieux vent arrière ou de côté, 5 % de moins de malus par vent contraire. −10 aux Tests de Navigation, et Dégâts doublés au gréement. (MSRC 12 l.137, MSRC 12 l.140)
- **Murs blindés** : un abri complet, tir à (−30) contre qui est derrière. (MSRC 12 l.85)
- **Plat-bord** : un abri moyen à qui s'accroupit, tir à (−20). (MSRC 12 l.111)
- **Ralentisseurs** : 1 ou 2 de Mouvement en moins contre le courant, en plus dans son sens. (MSRC 12 l.74)
- **Safran** : ajoute à chaque Test de Navigation un Test de Force. Réussi, ses DR s'additionnent. À −6 DR ou sur une Maladresse, tu passes par-dessus bord. (MSRC 12 l.58)
- **Sabord**, 15 CO le petit, 85 CO le grand : tu tires à l'abri. L'ouvrir ou le fermer prend une Action. (MSRC 12 l.91, MSRC 12 l.95)

#### Améliorer › Rames

- **Dame de nage fermée**, 5 CO et 5 Enc pièce : la rame ne sort plus de son crochet. Sans elle, un Test de Ramer raté coûte une Action pour la remettre. (MSRC 12 l.146, MSRC 12 l.148, MSRC 12 l.150)
- **Cuillère**, 5 CO pièce : pour aller plus vite, Test de Force. Réussi, le bateau gagne ton Bonus de Force en mètres ce Round. (MSRC 12 l.154, MSRC 12 l.158)

#### Améliorer › Armes montées

| Arme | Prix | Enc | Portée | Dégâts | Rech. |
|---|---|---|---|---|---|
| Baliste | 30 CO | 20 | 100 | +12 | 3 |
| Petit canon | 40 CO | 30 | 50 | +10 | 4 |
| Canon moyen | 100 CO | 50 | 75 | +14 | 6 |
| Petite catapulte | 20 CO | 25 | 50 | +10 | 3 |
| Catapulte moy. | 40 CO | 40 | 75 | +15 | 3 |
| Fusil à salve | 10 CO | 5 | 50 | +9 | 7 |
| Mortier | 50 CO | 50 | 30 | +20 | 4 |
| Pierrier | 20 CO | 5 | 30 | +15 | 4 |

(MSRC 12 l.223-232)

| Arme | Atouts et Défauts |
|---|---|
| Baliste | Pointue, Empaleuse, Perforante |
| Petit canon | Explosion 2, Dévastatrice, Dangereuse |
| Canon moyen | Explosion 3, Dévastatrice, Dangereuse |
| Catapultes | Dévastatrice, Percutante, Imprécise |
| Fusil à salve | Explosion 2, Dangereuse |
| Mortier | Explosion 5, Dévastatrice, Percutante, Dangereuse |
| Pierrier | Explosion 2, Dangereuse |

(MSRC 12 l.223-232)

**La Compétence.** Projectiles (Ingénierie). Balistes et catapultes n'ont pas l'Atout À Poudre noire. (MSRC 12 l.234)

- **Canon** : il ne pivote pas, il tire droit devant lui. (MSRC 12 l.185)
- **Catapulte et mortier** : deux ou trois Actions pour les tourner, trois pour un mortier ou une catapulte moyenne. (MSRC 12 l.189, MSRC 12 l.195)
- **Fusil à salve** : à chaque tir, Test de Résistance (+20), ou 1 Blessure par DR négatif. À −6 DR ou moins, une Blessure Critique au bras. (MSRC 12 l.219)
- **Fourquine**, 1 CO : +10 au tir pour un fusil long. Une Action pour le reposer dessus après la recharge. (MSRC 12 l.199, MSRC 12 l.203)
- **Arme cachée** : 10 % de plus en prix et en poids. (MSRC 12 l.164)

#### Améliorer › Munitions de canon

- **Boulet** : Percutante. (MSRC 12 l.178)
- **Mitraille** : Explosion 5. (MSRC 12 l.180)
- **Boulet chaîné** : aucun Atout, mais une Blessure Critique au gréement si tu réussis avec 4 DR ou plus. (MSRC 12 l.182)

#### Améliorer › Vapeur et magie

**Un moteur à vapeur**, 500 CO et 200 Enc : le Mouvement normal du bateau, quel que soit le vent. Test de Métier (Ingénieur) à la place de Navigation. Il prend la moitié de la place, avec une semaine de charbon ou deux jours de bois. (MSRC 12 l.249, MSRC 12 l.251, MSRC 12 l.253, MSRC 12 l.255)

**Une panne** : sur un double ou à −6 DR quand le Test est raté, ou sur une Blessure Critique à la coque. (MSRC 12 l.255)

Table : MSRC 12 l.260-265

**Un enchantement**, rare, cher et passager : +3 de Mouvement, ou plus rien qui ralentisse le bateau, ou les deux. (MSRC 12 l.241)

### Preuves

> « Les bateaux standard qui figurent p. 32-33 représentent les embarcations types que vous pouvez rencontrer sur les voies fluviales de l'Empire. Cependant, toutes sortes de modifications peuvent être apportées à un bateau, si on en a les moyens. Ces modifications peuvent ajouter à l'Encombrement du véhicule : pour chaque Point d'Encombrement ajouté, le véhicule perd un point de Chargement. » — `MSRC 12 l.5`

> « Une fine couche de bronze ou de fer ajoute respectivement 1 ou 2 Points d'Armure à la coque d'un bateau, mais augmente son poids et nécessite un entretien régulier, qui consiste à sortir complètement le bateau de l'eau pour gratter la coque. » — `MSRC 12 l.15`

> « **Bronze :** 1 PA ; doit être gratté au moins une fois tous les trois mois pour éviter que l'oxydation ne fasse apparaître des irrégularités à la surface de la coque et qu'elle ne se recouvre d'algues, ce qui augmenterait la traînée et réduirait la maniabilité du bateau (-1 M, -10 aux Tests de **Navigation**). La valeur d'armure du blindage ne serait cependant pas affectée. » — `MSRC 12 l.17`

> « **Fer :** 2 PA ; doit être gratté au moins une fois par mois pour éviter l'apparition de taches de rouille, ce qui augmenterait la traînée et réduirait la maniabilité du bateau (-1 M, -10 aux Tests de **Navigation**). Si ce processus d'entretien n'est pas respecté, alors le blindage rouille et perd toute sa valeur d'armure. » — `MSRC 12 l.19`

> « Comme tout le monde le sait, les nobles les plus riches sont de fervents passionnés de concours et de paris. Dans le but de surpasser leurs pairs, certains propriétaires de bateaux nantis ont dépensé sans compter dans la recherche et l'artisanat afin de concevoir une coque de bateau parfaitement taillée pour la vitesse. Une coque de course est lisse comme le verre et possède une forme ingénieusement pensée pour réduire la traînée au strict minimum, ce qui permet au bateau de se déplacer avec une rapidité équivalente à deux fois sa vitesse de Mouvement normale. » — `MSRC 12 l.27`

> « Cependant, un bateau doté d'une coque de course est difficile à manier, et nécessite de faire un Test de **Navigation Complexe (–10)** toutes les heures. Si le résultat est un Échec Minime (0 ou -1 DR) ou Normal (-2 ou -3 DR), la vitesse de Mouvement n'excède pas la vitesse normale du bateau ; si c'est un Échec Impressionnant (–4 ou -5 DR), la vitesse de Mouvement normale est réduite de moitié ; si c'est un Échec Stupéfiant (–6 DR), la coque est endommagée et le bateau ne peut plus aller plus vite que la moitié de sa vitesse de Mouvement normale jusqu'à ce qu'il soit réparé pour un prix égal à la moitié du coût de la coque (mentionné précédemment). » — `MSRC 12 l.35`

> « Les réparations ordinaires effectuées sur une coque de course coûtent le double du prix mentionné p. 30, et nécessitent un savoir-faire avancé : tous les Tests nécessaires pour réparer le bateau sont un degré de difficulté au-dessus de la normale. » — `MSRC 12 l.37`

> « Moins radical qu'une coque de course, ce procédé consiste à lisser la coque d'un bateau à l'aide de sable et de pierres abrasives, afin d'éliminer les irrégularités qui risqueraient d'augmenter la traînée. Un premier lissage nécessite au moins une semaine de travail dans un chantier naval et ajoute au bateau +1 M. » — `MSRC 12 l.46`

> « Toute réparation effectuée sur une coque lissée coûte 50 % plus cher que pour une coque normale (voir p. 30) ; opter pour des réparations moins coûteuses, c'est perdre les avantages conférés par le lissage. » — `MSRC 12 l.48`

> « Un safran permet de mieux diriger un bateau, mais nécessite la présence d'un barreur athlétique pour le manier en raison de la résistance accrue de l'eau. Tous les Tests de **Navigation** réalisés pour diriger le bateau doivent s'accompagner d'un Test de **Force** ; si le Personnage réussit le Test de **Force**, les DR de celui-ci peuvent être additionnés à ceux du Test de **Navigation**. Il n'y a pas de pénalité si le résultat de ce Test de **Force** supplémentaire est un Échec normal. Cependant, un Échec Stupéfiant ou une Maladresse résultera en un violent mouvement du gouvernail qui enverra le malheureux barreur par-dessus bord ! » — `MSRC 12 l.58`

> « Pour une maniabilité maximale, un gouvernail auxiliaire appelé bouteur peut être ajouté à la proue du bateau. Cet ajout réduit la vitesse de Mouvement du bateau de –1, mais avec deux barreurs bien entraînés assignés à chaque gouvernail, tous les Tests de **Navigation** réalisés pour diriger le bateau reçoivent un bonus de +20. » — `MSRC 12 l.66`

> « Cet appareil consiste en deux larges volets de bois qui peuvent être dépliés de chaque côté du bateau. Lorsque le bateau remonte une rivière, le déploiement des ralentisseurs augmente la traînée et réduit la vitesse de Mouvement de 1–2 points, selon qu'ils ont été partiellement ou complètement déployés. Lorsque le bateau navigue dans le sens du courant, ils permettent d'augmenter sa vitesse de Mouvement d'un nombre de points identiques. » — `MSRC 12 l.74`

> « Les murs d'une cabine ou de toute autre superstructure sont blindés à l'aide de plaques de fer. Tout Personnage ou PNJ situé derrière un mur blindé bénéficie d'une couverture totale (**WFJDR**, p. 161) rendant les tirs de projectiles contre lui Très Difficile. » — `MSRC 12 l.85`

> « Les sabords sont des ouvertures pratiquées dans le pavois (voir ci-après) ou dans les murs d'une superstructure et fermées par un volet, qui servent à tirer avec une arme à projectiles tout en restant à couvert. Les sabords larges permettent l'utilisation de canons, de balistes et autres armes lourdes manœuvrées par les membres de l'équipage, tandis que les petits sabords sont réservés aux armes à feu individuelles, aux arcs et aux arbalètes. Ouvrir ou fermer un sabord nécessite une action. » — `MSRC 12 l.95`

> « Les nantis de l'Empire aiment voyager confortablement, et les cabines que l'on peut trouver sur le bateau d'un noble sont très différentes de celles d'un navire de commerce ou d'un navire à passagers. Pour le prix indiqué ci-dessus et à condition de disposer d'un espace équivalent à celui occupé par deux cabines ordinaires, vous pourrez naviguer sur les rivières de l'Empire confortablement et avec classe. À la discrétion du MJ, tous les Tests de **Sociabilité** réalisés par le propriétaire d'une cabine de luxe bénéficient d'un bonus de +10, à condition qu'ils soient réalisés à l'intérieur de la cabine en question. » — `MSRC 12 l.103`

> « La coque est surélevée au-dessus du pont, environ à hauteur de taille pour un personnage humain. En plus d'empêcher les vagues hautes de noyer le pont du bateau, le plat-bord offre une couverture moyenne à un Personnage ou PNJ s'accroupissant sur le pont (**WFJDR**, p. 161) et les tirs de projectiles contre lui sont rendus Difficiles. » — `MSRC 12 l.111`

> « Un bateau peut être débarrassé de toutes ses cabines et superstructures afin de le rendre plus léger ou de maximiser l'espace de chargement. Réaliser ce procédé sur un bateau standard coûte le prix indiqué ci-dessus ; construire un bateau dénué de cabines ou superstructures coûte 75 % du prix d'un bateau normal. Le poids du bateau est réduit comme indiqué ci-dessus, et l'espace de chargement est augmenté de 75 % par rapport à la capacité normale. » — `MSRC 12 l.119`

> « Un clinfoc est une voile supplémentaire située à la proue et qui nécessite un beaupré pour être ajoutée au bateau, augmentant sa longueur de 10 %. Gonflé par un vent arrière, le clinfoc accorde au bateau un bonus de vitesse de Mouvement de +5 % par rapport à la valeur indiquée dans le Tableau des vents (p. 28). Il est inutile en cas de vent de côté, et double le malus à la vitesse de Mouvement en cas de vent contraire. » — `MSRC 12 l.129`

> « En plus d'avoir développé la coque de course (voir ci-avant), les propriétaires de bateaux nantis de l'Empire, ou plutôt, les talentueux constructeurs de bateaux à leur service, ont inventé un système de voiles et de gréements pensé spécifiquement pour la vitesse, au détriment d'une certaine solidité. Un gréement de course accorde un bonus de vitesse de Mouvement de +10 % par rapport à la valeur indiquée dans le Tableau des vents (p. 28), mais seulement en cas de vent arrière ou de vent de côté. En cas de vent contraire, le malus à la vitesse de Mouvement est réduit de -5 %. Le gréement de course inclut un clinfoc (voir ci-avant), et les avantages des deux ne sont pas cumulables. » — `MSRC 12 l.137`

> « Cependant, cette rapidité a un prix. Ce gréement de course complexe nécessite un équipage expérimenté pour le manier, ce qui impose un malus de –10 à tous les Tests de **Navigation**, pour piloter le bateau. De plus, tous les coups infligés au gréement causent le double de Dégâts. » — `MSRC 12 l.140`

> « Une dame de nage est une sorte de crochet qui sert à maintenir l'aviron en place sur un bateau à rames. La plupart sont soit sculptées directement dans le bois de la coque et ont une forme de C, soit des pièces en métal en forme de U qui pivotent pour accompagner le mouvement de l'aviron. Dans les deux cas, l'aviron peut sortir de la dame de nage si le rameur échoue à un Test de **Ramer**, et il faut dépenser une action pour le replacer correctement avant de continuer à ramer. Les dames de nage fermées empêchent ce genre d'incidents de se produire. L'aviron peut être glissé dans un trou pratiqué dans la coque, ou attaché à une dame de nage ordinaire grâce à des lanières de cuir, mais dans tous les cas, il ne risque plus de sortir. » — `MSRC 12 l.150`

> « Les avirons standards sont dotés de pelles longues et fines, qui conviennent à la plupart des usages. Les cuillères, comme leur nom l'indique, possèdent une pelle plus courte, plus large et courbée, qui exerce donc plus de pression sur l'eau. Cependant, leur bon maniement requiert davantage de force. Avec une cuillère, un rameur peut avoir à faire un Test de **Force** si l'on souhaite que le bateau aille plus vite, et s'il réussit, il peut ajouter son Bonus de Force en mètres à la vitesse de Mouvement du bateau pour ce Round. » — `MSRC 12 l.158`

> « Certains pirates, et autres équipages souhaitant paraître inoffensifs dissimulent les armes montées de leur bateau derrière des sabords et à l'intérieur de fausses caisses, ne les dévoilant que lorsqu'ils sont prêts à passer à l'action. Toutes les armes figurant dans cette section peuvent être cachées, mais leur prix et leurs points d'encombrement augmentent alors de 10 %. » — `MSRC 12 l.164`

> « Le **boulet** est un boulet de canon standard, qui pulvérise sa cible avec une efficacité redoutable. Un canon chargé avec un boulet gagne l'Atout d'arme Percutante. C'est la munition idéale pour endommager ou couler un autre bateau, ou détruire un bâtiment. » — `MSRC 12 l.178`

> « La **boîte à mitraille** est un sac rempli de balles de plomb qui transforme le canon en une sorte de fusil géant. Un canon chargé avec une boîte à mitraille gagne l'Atout d'arme Explosion 5. C'est une munition destinée à être utilisée contre un groupe d'ennemis, pour nettoyer le pont d'un bateau avant de l'aborder, par exemple. » — `MSRC 12 l.180`

> « Le **boulet chaîné** est constitué de deux boulets reliés par une chaîne. Tiré par un canon, il fend l'air et lamine les cibles peu solides ou s'enroule violemment autour des plus résistantes. Un canon chargé avec un boulet chaîné ne gagne aucun Atout, mais inflige un Coup Critique automatique au gréement d'un bateau si le Test de **Projectiles** est réussi avec un Succès Impressionnant (+4 DR) ou mieux. Les boulets chaînés sont conçus pour détruire les gréements et voiles d'un bateau afin de l'immobiliser. » — `MSRC 12 l.182`

> « Les canons peuvent être montés à la proue, à la poupe ou sur les côtés d'un bateau. Contrairement aux balistes, les canons ne peuvent pas pivoter et ne peuvent donc tirer que dans une seule direction, vers l'avant, l'arrière ou perpendiculairement au bateau selon leur placement. » — `MSRC 12 l.185`

> « Les catapultes sont des armes à tir indirect qui projettent des rochers, des bombes ou des bombes incendiaires haut dans les airs, lesquelles retombent ensuite avec fracas sur la cible. Les catapultes sont faciles à construire, mais difficiles à manœuvrer, particulièrement quand il s'agit de toucher une cible mouvante. La visée est donc un processus laborieux qui requiert 2 ou 3 actions pour déplacer la catapulte, en fonction de sa taille. » — `MSRC 12 l.189`

> « Et comme les catapultes moyennes, les mortiers requièrent 3 actions pour être déplacés ; il est donc assez compliqué de viser précisément quand on tire au mortier. » — `MSRC 12 l.195`

> « **Coût :** 1 CO la pièce. » — `MSRC 12 l.199`

> « Des baguettes terminées par une fourche, fixées au plat-bord d'un bateau afin de servir d'appui au canon d'un fusil long à Poudre noire, comme un tromblon, un fusil du Hochland, un pistolet à répétition ou une mitrailleuse. La visée est facilitée (+10 aux jets d'attaque), mais une action est nécessaire pour replacer l'arme sur la fourquine après avoir rechargé. » — `MSRC 12 l.203`

> « Un bélier en métal peut être fixé à la proue du bateau ; ainsi si votre bateau en percute un autre, vous pouvez être certain que c'est l'autre bateau qui recevra tous les dégâts. Il accorde également 5 PA à la proue du bateau. La possession d'un bélier est considérée par la Patrouille fluviale et autres autorités comme la preuve accablante qu'un équipage a l'intention de foncer sur les autres bateaux pour les couler, et quiconque possède un bélier sur son bateau a donc tout intérêt à disposer également d'une lettre d'autorisation venant d'un noble local ou autre puissance, à moins de vouloir être pris pour un pirate. » — `MSRC 12 l.211`

> « Un fusil à salve est assez semblable à un pistolet à répétition, mais contrairement à ce dernier, tous ses canons tirent en même temps. Il comporte généralement sept canons : un au milieu, et six autres disposés tout autour, formant un hexagone. Bien que mortel pour ceux qui se trouvent du mauvais côté de ses canons, le fusil à salve n'est pas sans danger pour l'utilisateur inexpérimenté. Chaque fois qu'il tire, l'utilisateur doit faire un Test de **Résistance Accessible (+20)**, et le violent recul de l'arme contre son épaule lui inflige 1 Blessure pour chaque DR négatif. S'il fait un Échec Stupéfiant, il se voit infliger un Coup Critique à l'épaule : utilisez le tableau des Blessures critiques au bras (**WFJDR**, p. 175-176), en ajustant au besoin quelques détails, pour illustrer la blessure subie à l'épaule. » — `MSRC 12 l.219`

> « Ces armes relèvent de la spécialisation Ingénierie. **Note :** Les balistes et les catapultes ne possèdent pas l'Atout À Poudre noire. » — `MSRC 12 l.234`

> « Certains sorciers peuvent enchanter un bateau en échange d'une certaine somme, de manière à ce qu'un vent gonfle continuellement ses voiles ou que l'eau se meuve sous la coque pour le faire avancer, ce qui augmente sa vitesse de Mouvement de 3 points et/ou l'immunise contre les effets du temps et autres facteurs pouvant altérer la vitesse de Mouvement d'un bateau. Ces enchantements sont généralement temporaires et incroyablement onéreux, et c'est à vous qu'il revient de décider si les Personnages peuvent y avoir accès à un moment donné de l'aventure. » — `MSRC 12 l.241`

> « La Guilde des ingénieurs nains et l'École impériale d'ingénierie ont toutes deux développé des moteurs à vapeur, et un de ces modèles pourrait être adapté pour propulser un bateau. Cependant, un moteur à vapeur est énorme et très lourd, et prendrait une place considérable, qui aurait pu autrement être utilisée pour transporter des marchandises et/ou des passagers : le moteur occuperait environ la moitié de la capacité de Contenu du bateau. Cette valeur inclut le stockage du charbon nécessaire pour faire avancer le bateau pendant une semaine, ou du bois pour deux jours. » — `MSRC 12 l.253`

> « Un bateau propulsé par un moteur à vapeur conserve sa vitesse de Mouvement standard tant qu'il est approvisionné en carburant, sans tenir compte de la direction du vent. Il nécessite d'être manœuvré par un ingénieur qualifié, qui réalisera des Tests de **Métier (Ingénieur)** plutôt que les habituels Tests de **Navigation**. Malgré tout, les moteurs à vapeur ne sont pas toujours fiables, et en dépit de leur taille et de leur grosse machinerie, leurs mécanismes sont assez fragiles. En cas d'échec au Test de **Métier (Ingénieur)**, si un double est obtenu au jet de dé ou si l'échec est Stupéfiant, ou en cas de Coup Critique à la coque du bateau, lancez 1d100 selon le tableau suivant : » — `MSRC 12 l.255`

Prix et poids : `MSRC 12 l.11-13`, `l.23-25`, `l.42-44`, `l.54-56`, `l.62-64`, `l.70-72`, `l.80-82`, `l.91-93`, `l.99-101`, `l.107-109`, `l.115-117`, `l.125-127`, `l.133-135`, `l.146-148`, `l.154-156`, `l.207-209`, `l.249-251`. Armes montées : `MSRC 12 l.223-232`. Défaillance du moteur à vapeur : `MSRC 12 l.259-265`.

---

## Navires — profil et Caractéristiques (MDG)

**Source : MDG 12 l.5-81**

### Règle

#### Le navire › Lire sa fiche

- **Équipage (Éq.)** : ceux qu'il porte sans problème. Une Petite créature compte pour la moitié d'une place, une Grande pour 3, une Énorme pour 9, une Monstrueuse pour 27. (MDG 12 l.21, MDG 12 l.25-33)
- **Voiles et Avirons** : son Mouvement, puis l'équipage minimum entre parenthèses. (MDG 12 l.39, MDG 12 l.41, MDG 12 l.45)
- **Man** : le bonus ou le malus à la Manœuvre. (MDG 12 l.50)
- **Taille** : sa longueur en mètres. (MDG 12 l.54)
- **Endurance (E)** : ses dizaines sont son Bonus d'Endurance, à retirer des Dégâts qu'il reçoit. (MDG 12 l.58)
- **Blessures (B)** : les dizaines de ce qu'il lui reste sont son Bonus de Blessures, utile dans une collision. (MDG 12 l.62, MDG 12 l.64)
- **Contenance (Cont.)** : l'Encombrement qu'il porte. Les sacs de l'équipage ne comptent pas. (MDG 12 l.68, MDG 12 l.77)

#### Le navire › Trop chargé

| Au-dessus de la Contenance | Effet |
|---|---|
| Un peu | −1 de Mouvement, −1 DR en Manœuvre |
| De 20 % | −2 de Mouvement, −2 DR en Manœuvre |
| De 40 % | −3 de Mouvement, −3 DR en Manœuvre |
| De 50 % | Il ne prend pas la mer |

(MDG 12 l.70-75)

#### Le navire › Quelques navires

| Navire | CO | Voiles | Avir. | Cont. |
| --- | --- | --- | --- | --- |
| Coracle | 2 | – | 3 (1) | 10 |
| Chaloupe | 6 | – | 3 (1) | 60 |
| Esquif | 45 | 3 (2) | 3 (2) | 120 |
| Knarr | 60 | 4 (2) | 3 (4) | 150 |
| Barge | 225 | 3 (3) | 3 (4) | 300 |
| Langskip | 250 | 4 (4) | 6 (30) | 100 |
| Cogue | 300 | 5 (8) | – | 300 |
| Boutre d'Inja | 400 | 5 (8) | – | 300 |
| Grande barge | 445 | 3 (3) | 3 (4) | 500 |
| Chébec arabien | 500 | 7 (15) | 4 (30) | 400 |
| Caraque | 550 | 5 (10) | – | 600 |
| Caravelle tiléenne | 550 | 7 (12) | – | 650 |
| Galère de guerre | 600 | 6 (16) | 4 (30) | 150 |
| Bateau de patrouille | 655 | 4 (4) | 4 (12) | 80 |
| Loup impérial | 1 200 | 7 (30) | 4 (40) | 500 |
| Galion bretonnien | 2 500 | 8 (60) | – | 600 |
| Croiseur | 3 500 | 8 (80) | – | 1 400 |
| Bateau-trésor cathayen | 10 000 | 9 (200) | – | 4 000 |

(MDG 12 l.83-103)

| Navire | Éq. | Man | Taille | E | B |
| --- | --- | --- | --- | --- | --- |
| Coracle | 1 | – | 3 | 25 | 10 |
| Chaloupe | 2 | +2 | 10 | 35 | 10 |
| Esquif | 3 | +1 | 15 | 40 | 20 |
| Knarr | 4 | −1 | 15 | 40 | 30 |
| Barge | 4 | – | 20 | 45 | 60 |
| Langskip | 32 | – | 25 | 50 | 60 |
| Cogue | 15 | −1 | 25 | 45 | 50 |
| Boutre d'Inja | 15 | – | 25 | 45 | 60 |
| Grande barge | 4 | – | 30 | 45 | 90 |
| Chébec arabien | 35 | – | 40 | 60 | 80 |
| Caraque | 20 | – | 35 | 55 | 90 |
| Caravelle tiléenne | 20 | – | 40 | 55 | 100 |
| Galère de guerre | 35 | – | 35 | 65 | 100 |
| Bateau de patrouille | 15 | – | 25 | 60 | 120 |
| Loup impérial | 50 | – | 55 | 75 | 180 |
| Galion bretonnien | 90 | – | 60 | 75 | 220 |
| Croiseur | 90 | – | 60 | 75 | 275 |
| Bateau-trésor cathayen | 220 | – | 130 | 50 | 400 |

(MDG 12 l.83-103)

**Leurs Traits.** (MDG 12 l.83-103)

- **Bélier, Renforcé 2, Solide 2** : bateau de patrouille. (MDG 12 l.83-103)
- **Bélier, Renforcé, Solide** : galère de guerre, Loup impérial. (MDG 12 l.83-103)
- **Renforcé, Solide** : galion bretonnien, croiseur. (MDG 12 l.83-103)
- **Solide** : chébec arabien. (MDG 12 l.83-103)
- **Robuste** : caraque, caravelle tiléenne, cogue. (MDG 12 l.83-103)
- **Peu maniable** : cogue, knarr. (MDG 12 l.83-103)

### Preuves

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

### Règle

#### Construire › Choisir la Taille

**Pars de ce tableau**, ou d'un des navires plus haut, puis change ce que tu veux. (MDG 12 l.116)

| Taille | Prix | Voiles | Avir. | Cont. |
| --- | --- | --- | --- | --- |
| Minuscule | 10 CO | 3 (1) | 3 (1) | 50 |
| Très Petite | 50 CO | 4 (2) | 4 (2) | 100 |
| Petite | 200 CO | 5 (4) | 5 (12) | 200 |
| Moyenne | 500 CO | 6 (8) | 5 (20) | 400 |
| Grande | 1 000 CO | 7 (15) | 4 (30) | 1 000 |
| Énorme | 2 500 CO | 8 (30) | – | 2 000 |
| Monstrueuse | 5 000 CO | 9 (80) | – | 4 000 |

(MDG 12 l.120-129)

| Taille | Éq. | Longueur | E | B |
| --- | --- | --- | --- | --- |
| Minuscule | 1 | 1 à 10 m | 35 | 10 |
| Très Petite | 2 | 11 à 15 m | 40 | 20 |
| Petite | 5 | 16 à 20 m | 40 | 60 |
| Moyenne | 20 | 21 à 35 m | 40 | 90 |
| Grande | 30 | 36 à 50 m | 50 | 150 |
| Énorme | 50 | 51 à 80 m | 50 | 250 |
| Monstrueuse | 100 | plus de 80 m | 50 | 400 |

(MDG 12 l.120-129)

#### Construire › Voiles ou avirons

**Choisis le moyen principal.** L'autre perd 2 de Mouvement, sans passer sous 3. (MDG 12 l.133)

#### Construire › Changer le prix

- **Manœuvre −2 DR** : 40 % moins cher. (MDG 12 l.141)
- **Manœuvre −1 DR** : 20 % moins cher. (MDG 12 l.142)
- **Manœuvre +1 DR** : 20 % plus cher. (MDG 12 l.143)

| Vitesse | Mouv. | Cont. | Man | Prix |
| --- | --- | --- | --- | --- |
| Escargot | −3 | × 2 | −2 DR |  |
| Très lent | −2 | +50 % | −1 DR |  |
| Lent | −1 | +25 % |  |  |
| Rapide | +1 | −25 % |  |  |
| Très rapide | +2 | −50 % |  | +10 % |
| Foudroyant | +3 | −75 % |  | +10 % |

(MDG 12 l.149-164)

### Preuves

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

### Règle

#### Construire › Traits, à la construction seulement

- **Peu maniable, jusqu'à 3 fois** : −1 DR en Ramer et en Voile. 10 % moins cher. (MDG 12 l.169, MDG 12 l.173, MDG 12 l.175)
- **Renforcé, jusqu'à 3 fois** : +10 d'Endurance. −10 % de Contenance, 10 % plus cher. (MDG 12 l.179, MDG 12 l.181)
- **Robuste** : +2 DR pour affaler les voiles. 10 % plus cher. (MDG 12 l.185, MDG 12 l.187)
- **Solide, jusqu'à 3 fois** : +30 % de Blessures. −10 % de Contenance, 20 % plus cher. (MDG 12 l.191, MDG 12 l.193)

### Preuves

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

### Règle

#### Améliorer › Ce que chacune apporte

**Quand tu veux.** Une amélioration s'ajoute ou se retire à tout moment. Un navire Minuscule ou Très Petit est trop petit pour la plupart. (MDG 12 l.81, MDG 12 l.203)

- **Ancre** : ni vent ni courant n'emportent plus le navire. Pour la lever vite, Test étendu de Force, 15 DR environ, à (−10), ou (−20) au-delà de la Taille Moyenne. (MDG 12 l.211, MDG 12 l.213)
- **Bélier** : 5 PA contre ce qui vient de l'avant. +5 au Bonus d'Endurance pour l'Indice de Collision, quand il frappe de la proue. (MDG 12 l.221)
- **Blindage** : 1 PA à la coque en bronze, 2 en fer. Le fer rouille et ne sert plus dès le premier niveau de Salissures. Deux semaines de pose, un mois au-delà de la Taille Moyenne. (MDG 12 l.230, MDG 12 l.234, MDG 12 l.236)
- **Cabine de luxe** : +10 aux Tests de Sociabilité à l'intérieur, si le MJ l'accepte. (MDG 12 l.244)
- **Clinfoc** : le vent aide plus, voir plus bas. (MDG 12 l.252, MDG 12 l.254)
- **Embarcation de bord** : un bateau Minuscule ou Très Petit, au prix et au poids de son modèle. (MDG 12 l.268, MDG 12 l.270, MDG 12 l.272)
- **Figure de proue** : +1 au Moral si elle a au moins deux fois l'Atout Raffiné. (MDG 12 l.282)
- **Lissage** : +1 de Mouvement. Une à deux semaines de chantier. Réparer coûte moitié plus cher, sinon l'effet se perd. (MDG 12 l.293, MDG 12 l.295)
- **Nid-de-pie** : +1 DR en Perception, +2 DR à partir de la Taille Grande. (MDG 12 l.303)
- **Propulsion à vapeur** : 4 de Mouvement, quel que soit le vent, avec Métier (Ingénieur) pour naviguer. (MDG 12 l.311)
- **Ralentisseurs latéraux** : ouverts, −1 ou −2 de Mouvement. Dans un courant ou un tourbillon, il t'emporte d'autant plus vite. (MDG 12 l.284)
- **Sabord** : un abri complet pour qui tire. L'ouvrir ou le fermer prend une Action. (MDG 12 l.362, MDG 12 l.364)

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

(MDG 12 l.207, MDG 12 l.209, MDG 12 l.225, MDG 12 l.228, MDG 12 l.240, MDG 12 l.242, MDG 12 l.276, MDG 12 l.278, MDG 12 l.289, MDG 12 l.291, MDG 12 l.299, MDG 12 l.301, MDG 12 l.307, MDG 12 l.309, MDG 12 l.358, MDG 12 l.360)

| Taille du navire | Bélier | Clinfoc | Ralentisseurs |
|---|---|---|---|
| Minuscule | 15 CO, 30 Enc | 5 CO, 5 Enc | 10 CO, 15 Enc |
| Très Petite | 15 CO, 30 Enc | 20 CO, 25 Enc | 45 CO, 40 Enc |
| Petite | 30 CO, 60 Enc | 40 CO, 45 Enc | 75 CO, 50 Enc |
| Moyenne | 30 CO, 60 Enc | 80 CO, 70 Enc | 140 CO, 110 Enc |
| Grande | 60 CO, 120 Enc | 160 CO, 135 Enc | 200 CO, 150 Enc |
| Énorme | 120 CO, 240 Enc | 320 CO, 240 Enc | 350 CO, 300 Enc |
| Monstrueuse | 240 CO, 480 Enc | 600 CO, 430 Enc | 500 CO, 550 Enc |

(MDG 12 l.217, MDG 12 l.219, MDG 12 l.248, MDG 12 l.250, MDG 12 l.317, MDG 12 l.319, MDG 12 l.354)

#### Améliorer › Le vent avec un clinfoc

| À la voile | Vent arrière | Vent de côté | Vent de face |
|---|---|---|---|
| Calme plat | Encalminé | Encalminé | Encalminé |
| Légère brise | +10 % | – | −10 % |
| Brise fraîche | +25 % | virer de bord : +25 % | −25 % |
| Modéré | +25 % | virer de bord : +25 % | −50 % |
| Violent | +50 % | affaler les voiles | affaler les voiles |
| Tempête | affaler les voiles | affaler les voiles | affaler les voiles |

(MDG 12 l.256-264)

**Il faut un beaupré**, qui allonge le navire de 10 %. (MDG 12 l.252)

#### Améliorer › Panne de vapeur

**Quand.** Un double ou un Échec Stupéfiant sur un Test raté de Métier (Ingénieur), ou une Blessure Critique à la coque. (MDG 12 l.313)

Table : table/steamBreakdowns

### Preuves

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

### Règle

#### Tirer › Pièces d'artillerie

| Pièce | Portée | Dégâts | Équipe | Recharge |
| --- | --- | --- | --- | --- |
| Baliste | 100 m | +12 | 2 | 3 |
| Petit canon | 50 m | +10 | 2 | 4 |
| Canon moyen | 75 m | +14 | 3 | 6 |
| Grand canon | 150 m | +16 | 4 | 8 |
| Mortier | 100 m | – | 3 | 4 |
| Pierrier | 30 m | +14 | – | 4 |

(MDG 12 l.397-407)

| Pièce | Prix | Enc | Disponibilité |
| --- | --- | --- | --- |
| Baliste | 30 CO | 20 | Limitée |
| Petit canon | 40 CO | 30 | Limitée |
| Canon moyen | 100 CO | 50 | Exotique |
| Grand canon | 250 CO | 75 | Exotique |
| Mortier | 50 CO | 50 | Exotique |
| Pierrier | 20 CO | 5 | Rare |

(MDG 12 l.397-407)

- **La baliste** est Pointue. Les canons et le pierrier sont Dangereux. (MDG 12 l.401, MDG 12 l.403-405, MDG 12 l.407)

**À chaque pièce ses munitions.** Un canon ne tire pas de balles d'arquebuse, ni une baliste de carreaux d'arbalète. (MDG 12 l.379)

**La Compétence.** Projectiles (Arbalète) pour une baliste, (Ingénierie) ou (Poudre noire) pour le reste. Sans elle, une baliste se tire avec ta Capacité de Tir, mais perd ses Atouts. (MDG 12 l.373, MDG 12 l.375, MDG 12 l.377)

#### Tirer › Munitions

| Munition | Prix | Portée | Dégâts |
| --- | --- | --- | --- |
| Baliste, carreau | 4 pistoles | – | – |
| Baliste, carreau nain norse | 8 pistoles | – | – |
| Canon, boulet | 8 pistoles | – | – |
| Canon, mitraille | 6 pistoles 6 sous | un quart | −5 |
| Mortier, bombe | 3 CO | – | +12 |
| Mortier, bombe incendiaire | 1 CO | la moitié | 1 + DR États En flammes |
| Pierrier, balles | 2 pistoles 2 sous | – | +1 |
| Pierrier, petites munitions | 2 pistoles 2 sous | – | – |

(MDG 12 l.410-424, MDG 12 l.426)

| Munition | Atouts et Défauts |
| --- | --- |
| Baliste, carreau | Empaleuse, Perforante |
| Baliste, carreau nain norse | Brise-coque, Empaleuse, Perforante |
| Canon, boulet | Explosion 2, Percutante |
| Canon, mitraille | Tir de zone 5 |
| Mortier, bombe | Dangereuse, Explosion 5, Percutante |
| Mortier, bombe incendiaire | Dangereuse, Explosion 4 |
| Pierrier, balles | Empaleuse, Perforante, Tir de zone 3 |
| Pierrier, petites munitions | Tir de zone 6 |

(MDG 12 l.410-424, MDG 12 l.426)

**Tir de zone.** À bout portant, une seule cible, et son Indice s'ajoute aux Dégâts. Plus loin, il touche aussi autant de créatures voisines que son Indice, à cet Indice en mètres au plus l'une de l'autre. À portée extrême, retire l'Indice des Dégâts. (MDG 12 l.470-472)

#### Tirer › L'équipe d'une pièce

**Chacun doit avoir la Compétence.** Un seul fait le Test pour tirer. Un autre peut l'aider à recharger. (MDG 12 l.442, MDG 12 l.462)

| S'il manque | L'arme |
|---|---|
| 1 personne | met deux fois plus de temps à recharger |
| 2 personnes | devient aussi Imprécise |
| 3 personnes | devient aussi Dangereuse |

(MDG 12 l.446-456, MDG 12 l.458)

**Un Défaut qu'elle a déjà.** −10 au tir à la place. (MDG 12 l.460)

**Incident de tir.** Toute l'équipe le subit. (MDG 12 l.464)

#### Tirer › Placer les canons

**Trop de poids d'un seul côté.** Au-delà de 25 % de la Contenance, −1 au Mouvement, −1 en Manœuvre et −1 DR en Navigation. Au-delà de 50 %, −2 partout. Du lest de l'autre côté suffit à l'éviter. (MDG 12 l.432, MDG 12 l.433, MDG 12 l.435)

### Preuves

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

