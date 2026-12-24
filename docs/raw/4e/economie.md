# Atlas RAW — Économie : monnaie, marché, fabrication

> Référentiel **autosuffisant** des règles WFRP4 (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Scope : monnaie / achat-vente / Disponibilité / Marchandage / Évaluation / Fabrication / commerce de cargaison (MSRC 11).
> Renvoie à **Équipement** pour les prix individuels des objets (armes, armures, trappings — non retranscrits ici).
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Possessions — ce que le Guide de l'équipement range sous ce nom](#possessions--ce-que-le-guide-de-léquipement-range-sous-ce-nom)
- [Monnaie — conversions et nomenclature](#monnaie--conversions-et-nomenclature)
- [Le coût de la vie](#le-coût-de-la-vie)
- [Disponibilité — tiers et table de stock](#disponibilité--tiers-et-table-de-stock)
- [Achat — procédure et Disponibilité](#achat--procédure-et-disponibilité)
- [Option Membres de Guildes](#option-membres-de-guildes)
- [Marchandage — Test opposé, réductions, Négociateur](#marchandage--test-opposé-réductions-négociateur)
- [Évaluation — identification qualité et estimation prix](#évaluation--identification-qualité-et-estimation-prix)
- [Vente — base ½, Marchandage, Baisse des prix, Troc](#vente--base-½-marchandage-baisse-des-prix-troc)
- [Fabrication (LDB) — Atouts et Défauts d'objet](#fabrication-ldb--atouts-et-défauts-dobjet)
- [Option Guildes d'artisans](#option-guildes-dartisans)
- [Commerce de cargaison (MSRC Compagnon ch.11)](#commerce-de-cargaison-msrc-compagnon-ch11)
- [Mercenaires — paie au Statut et paie double du danger](#mercenaires--paie-au-statut-et-paie-double-du-danger)
- [Mercenaires — Test de Commandement pour fuir](#mercenaires--test-de-commandement-pour-fuir)
- [Mercenaires — Activité confiée ou aidée](#mercenaires--activité-confiée-ou-aidée)
- [Mercenaires — Conscience professionnelle](#mercenaires--conscience-professionnelle)
- [Taverne engendrée (TAV)](#taverne-engendrée-tav)
- [Boissons, plats et lits d'une taverne (TAV)](#boissons-plats-et-lits-dune-taverne-tav)
- [Clients d'une taverne et qualité du ragot (TAV)](#clients-dune-taverne-et-qualité-du-ragot-tav)
- [Événements de taverne (GMB)](#événements-de-taverne-gmb)
- [Voir aussi](#voir-aussi)
- [Implémente (refs code)](#implémente-refs-code)

---

## Possessions — ce que le Guide de l'équipement range sous ce nom

**Source : LDB 58 l.9-27**

Un Personnage reçoit des Possessions par sa Classe et sa Carrière, et en acquiert d'autres en jeu (LDB 58 l.9). Les listes du chapitre rangent sous ce nom les objets, mais aussi les animaux, les véhicules et les mercenaires (LDB 58 l.11-27).

> Verbatim LDB 58 l.9 : « Les Possessions que vous recevez grâce à votre Classe et votre Carrière (voir Chapitre 2 : Personnages) sont suffisantes pour vous lancer, mais vous pouvez désirer plus d'équipement. »

> Verbatim LDB 58 l.11, l.23, l.27 : « LISTES DES POSSESSIONS » · « Animaux et véhicules : page 306 Drogues et poisons : page 306 Herbes et potions : page 307 » · « Possessions diverses : page 308 Mercenaires : page 309 »

---

## Monnaie — conversions et nomenclature

**Source : LDB 57 l.3-26**

```
1 couronne d'or (CO)  =  20 pistoles d'argent (/)  =  240 sous de cuivre (sc)
1 pistole (/)         =  12 sous de cuivre (sc)
```

> Verbatim LDB 57 : « 1 pistole d'argent (1/–) = 12 sous de cuivre (12sc). 1CO = 20/– = 240sc »

Pièce habituelle : ~30 g. La valeur est déterminée par le poids — les pièces étrangères s'évaluent à la balance mais attirent les soupçons.

**Noble** : pièce de 80sc (1/3 CO), dite répandue dans l'Empire.

**Notation usuelle** : `6/8` = 6 pistoles et 8 sous = 80sc = 1 noble.

**Simplification de jeu** : tout transposer en sous de cuivre (1sc ≈ 1 € pour s'y retrouver en valeurs relatives). 10 pistoles ≈ 120 €, 10 CO ≈ 2 400 €.

---

## Le coût de la vie

**Source : LDB 57 l.26-36**

> « Pour les MJ préférant les chiffres précis, dépenser environ la moitié de votre Standing chaque jour est généralement suffisant pour préserver les apparences, bien que vous puissiez vivre un peu plus simplement. Donc, si vous avez un Statut Argent 4, il faut dépenser au moins 2 pistoles par jour pour le gîte et le couvert, alors que pour un Statut Bronze 2, un sou de cuivre par jour doit être dépensé. » — LDB 57 l.36

Préserver son apparence, c'est s'habiller, manger et utiliser les biens de son rang ; le détail est laissé au MJ, guidé par les trois Échelons (LDB 57 l.30-34). Le chiffre précis : la moitié du Standing, en pièces de l'Échelon, par jour (LDB 57 l.36). Sans ces dépenses, le Statut perçu baisse d'un Standing par semaine (LDB 08 l.93-101, [`carrieres.md`](carrieres.md#statut)).

Arbitrage maison, règle optionnelle `conserver-les-apparences` (#5225, verbatims datés au champ `maison`) : les achats, réparations, Composants, auberges, soins et passages du héros comptent, répartis sur leurs bénéficiaires ; la semaine compte 8 jours (EDO 12 l.21-30) ; le seuil est la moitié du Standing tenu par jour compté, arrondie au sou supérieur ; l'interlude est neutre sous la règle `argent-a-gaspiller` (LDB 23 l.15-17) ; « Tenir les comptes » tient chaque jour (LDB 59 l.11). En fin de semaine, le héros peut compléter ce qui manque.

**Preuve d’implémentation :** LDB 57 l.36

**Implémente :** [État calculé](../implemente.generated.md#4eeconomiele-cout-de-la-vie)

---

## Disponibilité — tiers et table de stock

**Source : LDB 59 l.1-35**

Chaque Possession possède l'un de quatre tiers :

| Disponibilité | Description |
|---|---|
| **Commune** | Disponible partout, toujours en stock — pas de Test requis |
| **Limitée** | Moins courante — Test de Disponibilité selon la taille d'agglomération |
| **Rare** | Peu commune — Test de Disponibilité |
| **Exotique** | Introuvable sans commande ou fabrication spéciale — jamais en stock automatiquement |

### Table de Disponibilité

Verbatim LDB 59 l.25-35 :

| | Village | Ville | Cité |
|---|---|---|---|
| Commune | En Stock ! | En Stock ! | En Stock ! |
| Limitée | 30 % | 60 % | 90 % |
| Rare | 15 % | 30 % | 45 % |
| Exotique | Pas en Stock | Pas en Stock | Pas en Stock |

**Quantité en stock** (LDB 59 l.29-35) :
- Village : 1 objet en stock
- Ville : 1d10 objets
- Cité : autant que le MJ juge approprié
- ×2 pour les objets Communs ; ÷2 (arrondi sup.) pour les Rares

**Échec au Test** : réessayer dans une nouvelle agglomération, ou la semaine suivante si la taille est au moins Ville.

---

## Achat — procédure et Disponibilité

**Source : LDB 59 l.1-20**

Les règles d'achat/vente sont **optionnelles** — le MJ peut simplement déclarer ce qui est disponible.

**Option « Tenir les comptes »** (LDB 59 l.12) : si on suit la monnaie sou par sou :
- Objet coûtant ≤ Statut du personnage (ex. Statut Argent 2 → ≤ 2 pistoles) : achat libre, autant de fois que nécessaire.
- Objet au-delà du Statut : maximum **1 achat par jour**, avec un Test de **Marchandage** (difficulté fixée par le MJ selon le prix et le marché local).

**Objet Exotique** (LDB 59 l.18-20) : uniquement via :
1. Décision du MJ (objet disponible localement)
2. Commande auprès d'un artisan (Activité *Passer Commande*, LDB 23 p.199)
3. Fabrication personnelle (Activité *Artisanat*, LDB 23 p.196)

**Modificateurs de recherche active** (LDB 59 l.50) :
- +10 % à +20 % à la Disponibilité si le personnage appartient à une Carrière pertinente (Marchand, Receleur) ou passe **une journée entière** à chercher et à faire des Tests de Ragot.

---

## Option Membres de Guildes

**Source : LDB 68 l.25, l.46-48 ; LDB 59 l.15-34, l.45-50 ; LDB 09 l.430-432 ; LDB 12 l.40, l.135-151.**

> « Si vous possédez une licence de Guilde appropriée, vous pouvez utiliser vos contacts particuliers pour localiser des objets rares. Si vous ratez un Test de Disponibilité quand vous tentez d'acheter un objet, vous pouvez effectuer un Test de Ragot pour en discuter avec vos camarades de Guildes et voir si l'un d'eux sait où vous pouvez trouver ce dont vous avez besoin. Sur un succès, l'un de vos contacts offre quelques suggestions utiles, et vous pouvez relancer le Test de Disponibilité. » — LDB 68 l.48

Le personnage qui détient une licence appropriée peut faire un Test simple de Ragot après l’échec à l’achat d’un article Limité ou Rare. En cas de réussite, la relance reprend le seuil de Disponibilité de l’article. La recherche active d’une journée relève de LDB 59 l.50.

Le négoce déclare les licences dont les contacts peuvent renseigner le client. L’archétype Médecin admet la licence de la Guilde des Médecins, dont les membres prescrivent des remèdes et pratiquent des interventions chirurgicales (LDB 08 l.2237, l.2251, l.2275). L’auteur d’une scène peut ajuster la liste à son négoce.

La difficulté du Ragot de Guilde est un réglage maison, Intermédiaire (+0) par défaut (LDB 12 l.135-151).

**Preuve d’implémentation :** LDB 68 l.48

**Implémente :** [État calculé](../implemente.generated.md#4eeconomieoption-membres-de-guildes)

---

## Marchandage — Test opposé, réductions, Négociateur

**Source : LDB 59 l.37-43**

Le **Marchandage** se résout en **Test opposé** (acheteur vs. vendeur).

- **Victoire** : réduit le prix de **10 %**.
- **Succès Stupéfiant** (DR net ≥ 6) ou talent **Négociateur** : réduction jusqu'à **20 %**.
- **Négociateur** (LDB 10 l.818 « vous réduisez ou augmentez le prix des produits de 10 % supplémentaires ») : arbitrage #2547 — les 10 % du Talent s'ajoutent au résultat du Test, une fois (gagné + Négociateur : −20 % ; Stupéfiant + Négociateur : −30 %). « Même effet à la vente, dans l'autre sens » : sur la base de vente (½ du listé, LDB 59 l.54), un Marchandage gagné vaut ½, +10 % au Succès Stupéfiant, +10 % avec Négociateur ; perdu, ¼ (application de l'arbitrage par l'orchestrateur de #665, 2026-10-17, révisable).
- **Défaite grave** : le vendeur se méfie de la monnaie du personnage (botch → commerce bloqué pour la visite).

> Verbatim LDB 59 l.43 : « Marchandage est couramment utilisé par les clients et les vendeurs, généralement avec des Tests opposés. Le Marchandage est prévu et la plupart des prix sont légèrement augmentés pour en tenir compte. Gagner un Test de Marchandage réduit le prix de 10 % (et même jusqu'à 20 % avec un Succès Stupéfiant (+6) ou avec le Talent Négociateur). Rater de beaucoup un Test de Marchandage signifie généralement que le vendeur se méfie de votre monnaie. »

Le MJ peut laisser les achats courants sans Test ; réserver le Marchandage aux achats importants ou aux scènes de PNJ marchands significatifs.

---

## Évaluation — identification qualité et estimation prix

**Source : LDB 59 l.39-41**

La compétence **Évaluation** sert à :

1. **Identifier la qualité d'un objet** (Atouts/Défauts) — permet de détecter un vendeur malhonnête proposant un objet Défectueux comme Standard.
2. **Estimer la valeur** des pièces étrangères ou repérer des contrefaçons (usage vendeur).
3. **Estimer le prix** d'objets Rares ou Exotiques **à ±10 %** (LDB 59 l.41).

> Verbatim LDB 59 l.41 : « Tout le monde peut également utiliser Évaluation pour estimer les prix des objets Rares ou Exotiques à +/-10 %. »

**Compétences qui peuvent révéler un Défaut caché** (LDB 60 l.42) : Évaluation, Corps à corps (armes), Métier (outils) — n'importe laquelle fonctionne.

**Nouvelle tentative** : le RAW ne borne pas les nouvelles tentatives d'Évaluation. LDB 12 l.94 accorde un nouvel essai à un résultat marginal (DR 0), sans rien interdire au-delà. Le délai après un échec à DR négatif est une règle optionnelle maison (`marche-evaluation-delai-jours`, défaut 1 jour).

**Talent Détection d'artefact** (LDB 10 l.336) : Test d'Intuition au toucher — une seule tentative par artefact. Révèle l'aura magique et ses règles (par DR).

---

## Vente — base ½, Marchandage, Baisse des prix, Troc

**Source : LDB 59 l.52-76**

### Prix de vente de base

> Verbatim LDB 59 l.54 : « le prix de base quand vous vendez est moitié moins cher que le prix listé de l'objet, ce qui signifie que, lors d'une vente d'objets d'occasion, vous gagnez généralement entre un quart et la moitié de la valeur listée de l'objet après le Marchandage. »

- Base vente : **½ prix listé**
- Avec Marchandage de vente gagné : **½ prix listé**, +10 % au Succès Stupéfiant, +10 % avec Négociateur (arbitrage #2547, 2026-10-09, application du 2026-10-17)
- Sans Marchandage ou perdu : **¼ prix listé**
- Avec Carrière Receleur/Marchand + Tests de Ragot actifs : jusqu'à **80 %** du prix listé (à la discrétion du MJ)

**Disponibilité d'un acheteur** : même mécanique que pour le stock d'achat (30/60/90 % selon taille d'agglomération pour les objets Limités).

### Baisse des prix

> Verbatim LDB 59 l.60 : « Chaque fois que vous divisez l'argent que vous êtes disposé à accepter par deux, la Disponibilité d'un acheteur augmente d'un cran. »

*Exemple LDB* : un long fusil d'Hochland (Exotique, valeur 100 CO) → base vente = 50 CO. En divisant 2× par 2 → 12 CO 10/– (+2 crans de Disponibilité : Exotique → Limitée).

### Ratios de Troc

**Source : LDB 59 l.64-76**

| Objet échangé ↓ \ Objet acquis → | Commune | Limitée | Rare | Exotique |
|---|---|---|---|---|
| Commune | 1 : 1 | 2 : 1 | 4 : 1 | 8 : 1 |
| Limitée | 1 : 2 | 1 : 1 | 2 : 1 | 4 : 1 |
| Rare | 1 : 4 | 1 : 2 | 1 : 1 | 2 : 1 |
| Exotique | 1 : 8 | 1 : 4 | 1 : 2 | 1 : 1 |

Les lots sont définis en comparant les prix listés des deux objets pour constituer deux lots de valeur équivalente.

---

## Fabrication (LDB) — Atouts et Défauts d'objet

**Source : LDB 60 l.3-62**

### Principes

Les objets disponibles varient en qualité. Un objet peut avoir des **Atouts** (meilleur, plus cher, plus rare) et des **Défauts** (moins bon, moins cher, plus commun).

**Classes de qualité** (LDB 60 l.10-46) :
- **Haute Qualité** : aucun Défaut ET plus d'Atouts que d'Encombrement
- **Qualité** : plus d'Atouts que de Défauts
- **Standard** : équilibre (ni plus d'Atouts ni plus de Défauts)
- **Défectueuse** : plus de Défauts que d'Atouts

### Atouts d'objet

> Verbatim LDB 60 l.11 : « Pour chaque Atout d'objet de la Possession, doublez son prix et baissez sa disponibilité d'un cran. »

**Facteur prix** : chaque Atout × 2 (cumulatif : 2 Atouts → ×4).
**Disponibilité** : chaque Atout → +1 cran vers Rare/Exotique.

| Atout | Effet mécanique |
|---|---|
| **Léger** | Réduit l'Enc de 1 (LDB 60 l.18) |
| **Pratique** | Échec au Test : +1 DR. Armure : pénalités −1 niveau (ex. −30 → −20) |
| **Raffiné** | Signe de statut social (peut être pris plusieurs fois — cumulatif en prestige) |
| **Solide (Indice)** | Encaisse *Indice* Points de Dégâts avant pénalités + Test de Sauvegarde 9+ (1d10) contre casse instantanée (Lame piégée, etc.) ; chaque prise supplémentaire : sauvegarde +1 (9+→8+→7+…) |

*Exemple LDB* : épée Solide 3 → encaisse 3 Dégâts, Sauvegarde 7+.

*Exemple LDB* : pelle Raffiné+Solide → ×4 prix listé, dispo Commune → Rare.

### Défauts d'objet

> Verbatim LDB 60 l.42 : « Chaque Défaut divise le prix listé par deux et améliore la Disponibilité d'un cran. »

**Exception** : les objets Exotiques restent Exotiques même Défectueux (LDB 60 l.44).

| Défaut | Effet mécanique |
|---|---|
| **Bâclé** | Casse sur tout double lors d'un Test échoué. Armure bâclée : casse sur n'importe quel Coup Critique à sa Localisation |
| **Laid** | Attire des attentions négatives. Tests de Sociabilité associés : pénalité possible −10 |
| **Peu Fiable** | Échec au Test : −1 DR. Armure : pénalités portées ×2 |
| **Volumineux** | +1 Enc (petites babioles exclues). Vêtements/armures : Enc 1 même portés ; pénalités Fatigue ×2 |

*Exemple LDB* : chemise de mailles Volumineuse+Peu fiable → ¼ du prix listé, dispo Rare → Commune.

**Repérer un Défaut caché** (LDB 60 l.42) : Test réussi d'Évaluation, Corps à corps (armes) ou Métier (outils) — la liste n'est pas exhaustive.

---

## Option Guildes d'artisans

**Source : LDB 60 l.34-38**

Si le MJ indique une ville avec une Guilde d'artisans pertinente :
- Les **Défauts ne réduisent plus la Disponibilité** (ils la réduisent au lieu de l'augmenter — l'inverse du régime normal).
- Le **premier Atout ne réduit pas la Disponibilité** (seulement le prix est doublé).
- Les prix restent modifiés normalement.

---

## Commerce de cargaison (MSRC Compagnon ch.11)

**Source : MSRC Compagnon 13 l.1-350** (Chapitre 11 — Règles du commerce)

Ces règles s'appliquent principalement dans le contexte du **voyage en barge sur le Reikland** (Mort sur le Reik). Elles sont une extension optionnelle du commerce LDB pour les **cargaisons en gros**, pas pour les achats d'équipement courant.

> ⚠️ Les contrats de transport sont inaccessibles à l'aventurier classique (réservés aux marchands de talent, plaideurs, noblesse). L'or issu de ces échanges peut être exempté de la règle *Argent à gaspiller* (LDB 23 p.195) à la discrétion du MJ (MSRC 13 l.9) ; cette règle est la règle optionnelle `argent-a-gaspiller`, désactivée par défaut.

### Indices de référence

**Richesse** :

| Richesse | Indice |
|---|---|
| Misérable | — |
| Pauvre | 1 |
| Moyen | 2 |
| Animé | 3 |
| Prospère | 4 |
| Florissant | 5 |

**Taille d'emplacement** :

| Type | Population | Indice |
|---|---|---|
| Hameau | Jusqu'à 200 | 1 |
| Village | Jusqu'à 1 500 | 2 |
| Ville | Jusqu'à 10 000 | 3 |
| Grande ville | > 10 000 | 4 |

> Les prix du commerce de cargaison sont exprimés entièrement **en Couronnes d'or** pour simplifier les calculs (convertir avec LDB 57 si nécessaire).

### Étape 1 — Disponibilité d'une cargaison

Chance de trouver une cargaison = **(Taille + Richesse) × 10 %**. Lancer 1d100 ; ≤ résultat → cargaison disponible.

*Exemple* : hameau Taille 1 + Richesse Moyenne 2 = 3 × 10 = **30 %**.

Un emplacement avec **Commerce** en colonne Produits : lancer 2× (marchandises locales + cargaison aléatoire).

### Étape 2 — Type de cargaison

Si l'emplacement a un produit volumineux listé → c'est le type proposé. Sinon, lancer sur le **Tableau des cargaisons aléatoires** :

#### Tableau des cargaisons aléatoires (d100, par saison)

| d100 | Vivres | Armement | Produits de luxe | Métal | Bois | Vin/Eau-de-vie | Laine |
|---|---|---|---|---|---|---|---|
| Printemps | 01–09 | 10–15 | 16–20 | 21–30 | 31–55 | 56–75 | 76–00 |
| Été | 01–19 | 20–23 | 24–29 | 30–39 | 40–74 | 75–85 | 86–00 |
| Automne | 01–35 | 36–40 | 41–44 | 45–60 | 61–80 | 81–95 | 96–00 |
| Hiver | 01–19 | 20–23 | 24–29 | 30–44 | 45–60 | 61–95 | 96–00 |

#### Tableau des prix de base (CO par 10 PE de cargaison)

| | Vivres | Armement | Produits de luxe | Métal | Bois | Vin/Eau-de-vie | Laine |
|---|---|---|---|---|---|---|---|
| Printemps | 1 | 12 | 50 | 8 | 3 | *variable* | 1 |
| Été | 0,5 | 10 | 50 | 8 | 1,5 | *variable* | 1,5 |
| Automne | 0,25 | 8 | 50 | 8 | 2 | *variable* | 2 |
| Hiver | 0,5 | 10 | 50 | 8 | 3,5 | *variable* | 3 |

**Notes par type** :
- **Vivres** : prix minimal à la récolte (automne), maximal au début du printemps (« disette »).
- **Bois** : plus cher en hiver/printemps (mauvais temps = métier de forestier difficile).
- **Laine** : toujours demandée ; chute au printemps (tonte).
- **Métal** : stable toute l'année ; +10 % prix de vente si l'emplacement de destination a « Travail des métaux » en Produits.
- **Produits de luxe** : prix stable ; inclut textiles locaux, poterie, verre, épices importées, soies, mithril, bière Bugman XXXXXX.
- **Armement** : recherché au printemps (campagnes militaires), demandé en permanence. Armes simples, armures cuir, carreaux (pas de canons/poudre — barges spécialisées).
- **Subsistance** : certains petits emplacements ne produisent rien d'échangeable.

#### Vin et eau-de-vie — qualité secrète

Déterminer la qualité en secret (d10) ; le marchand malhonnête peut tenter de faire passer une qualité inférieure. Test d'**Évaluation Intermédiaire (+0)** pour connaître la vraie qualité. Si Résistance à l'alcool ≥ 50 : Test Accessible (+20). Échec → fausse indication proportionnelle au degré d'échec.

| d10 | Qualité | Prix / 1 cargaison |
|---|---|---|
| 1 | Médiocre | 0,5 CO |
| 2–3 | Passable | 1 CO |
| 4–5 | Moyen | 1,5 CO |
| 6–7 | Bon | 3 CO |
| 8–9 | Excellent | 6 CO |
| 10 | Supérieur | 12 CO |

Certaines zones (ex. Kemperbad) produisent de qualité supérieure → augmenter la qualité de **+2 échelons**.

### Étape 3 — Taille de la cargaison (en Points d'Encombrement)

Taille disponible = **(Taille + Richesse) × résultat 1d100**, arrondi à la dizaine supérieure.

*Exemple* : Dorchen, village Taille 2 + Richesse Moyenne 2 = 4. Jet d100 = 36 → arrondi 40 → cargaison = 4 × 40 = **160 PE**.

**Centre de Commerce** (Richesse issue du Commerce dans l'Index) : inverser le résultat du d100 et prendre le plus grand des deux.
*Suite exemple* : 36 inversé = 63 → arrondi 70 → cargaison = 4 × 70 = **280 PE**.

### Étape 4 — Marchandage à l'achat

Test opposé de **Marchandage** vs. le vendeur, facultatif (« les Personnages peuvent négocier le prix », MSRC 13 l.127) : ±10 %, « jusqu'à 20 % si le Personnage possède le Talent Négociateur », procédure renvoyée à « la page 291 du livre de règles WFJDR » (MSRC 13 l.127) = LDB 59 l.43. Règle effective : celle du Marchandage d'objet, cumul de Négociateur compris (arbitrage #2547, 2026-10-09, voir [Marchandage](#marchandage--test-opposé-réductions-négociateur)) — ±10 %, +10 % au Succès Stupéfiant, +10 % avec Négociateur.

**Compétence Marchandage d'un marchand classique** : 32–50 (lancer 2d10+30 ou choisir).

**Achat partiel** (< 10 PE refusé) : le prix de base par 10 PE est augmenté de **+10 %** pour compenser (MSRC 13 l.131). Ordre de composition : la base est majorée, puis le prix est négocié (`(1 + 10 %) × (1 + variation du Marchandage)`, `prixDuLotDeCargaison`).

### Vente de la cargaison

**Demande** :
- Hameaux : pas de demande en général, sauf vivres au printemps (jusqu'à d10 PE d'autres biens à la discrétion du MJ).
- Un emplacement **ne demande pas** ce qu'il produit lui-même (exception : vin/eau-de-vie Supérieur → toujours d10 PE d'acheteurs).
- Interdiction de vendre à l'emplacement d'achat (attendre 1 semaine minimum, ou se déplacer).

**Chance de trouver un acheteur** : Taille × 10, +30 si l'emplacement a Commerce en Produits. Lancer 1d100 ≤ résultat → acheteur trouvé. Si raté : au choix, proposer la moitié de la cargaison et relancer (MSRC 13 l.146).

**Offre de l'acheteur (Mise à prix)** selon la Richesse de l'emplacement :

| Richesse | Offre par rapport au prix de base |
|---|---|
| 1 — Pauvre | 50 % du prix de base |
| 2 — Moyen | −20 % |
| 3 — Animé | Prix de base |
| 4 — Prospère | +5 % |
| 5 — Florissant | +10 % |

La colonne « Description » est décalée d’un rang dans la table de Mise à prix (MSRC 13 l.150-156), et l’exemple de Kemperbad (Prospère, indice 4, +5 %, MSRC 13 l.174) confirme la lecture par indice avec les libellés de la table d’Indice de richesse (MSRC 13 l.52-60). [#1664](https://github.com/MyEdO/game/issues/1664)

Puis Test opposé de **Marchandage**, facultatif (MSRC 13 l.158), pour ajuster (comme à l'achat : ±10 %, +10 % au Succès Stupéfiant, +10 % avec Négociateur).

**Renoncer à la vente** : au prix proposé, avec ou sans Marchandage, les Personnages concluent ou renoncent (MSRC 13 l.158).

**Vente d'urgence** (cargaison invendable, lieu Commerce) : toujours possible pour **½ prix de base**.

### Rumeurs commerciales

Test de **Ragot Complexe (−10)** dans une auberge → lancer d100 sur l'Index géographique pour un emplacement → lancer sur le Tableau des rumeurs. Si la marchandise correspond à la rumeur, vendre **au double du prix de base** à cet emplacement.

---

## Mercenaires — paie au Statut et paie double du danger

On peut engager un Mercenaire de n'importe quelle Carrière, avec l'accord du MJ. Il est payé un montant égal à son Statut pour un travail rapide, ou le triple pour une journée complète ; le MJ peut augmenter ou réduire ce montant (`LDB 75 l.5`). Un travail qui devient dangereux double la paie, à moins de réussir un Test de Commandement (`LDB 75 l.7`). La table « Exemples de Mercenaires » donne des coûts à la tâche, à la journée et à la semaine (`LDB 75 l.15-22`) : la semaine y vaut 24 fois le Statut.

> « ils sont rémunérés à un montant égal à leur Statut pour un travail rapide, ou le triple pour une journée complète de travail. » — LDB 75 l.5

> « Si le travail à accomplir s'avère soudain dangereux, les Mercenaires s'attendront au double du salaire normal, à moins que vous ne réussissiez un Test de Commandement. » — LDB 75 l.7

**Lecture du jeu.** Un membre engagé à gages coûte à sa compagnie, sans lui, 24 fois son Statut par semaine, la première semaine payée d'avance à l'embauche. Impayé, il part avec sa bourse. La part que le MJ règle est la règle optionnelle `gages-taux-pct`, 100 % par défaut. Une rencontre marquée dangereuse par son auteur fait tester le Commandement du meneur à son ouverture ; l'échec double la paie de la semaine (arbitrage du 2026-12-01, #5222).

**Écart de la table.** La table suit le barème sur cinq lignes. Le Docteur en médecine fait exception : 5/– × 24 = 6 CO, quand la table dit 5 CO (`LDB 75 l.15-22`). Le barème suit le texte.

**Omission documentée.** Le Mercenaire expérimenté « Demande un partage du butin au lieu d'une indemnité pour le danger » (`LDB 75 l.20`). Cette remarque d'un exemple de la table ne s'implémente pas : aucun partage du butin n'est modélisé.

**Sources RAW** : `LDB 75 l.5`, `l.7`, `l.15-22`. En 5e : [`../5e/avancement.md`](../5e/avancement.md#hirelings--paie).

**Voir aussi** : Hommes de main → [`avancement.md`](avancement.md#hommes-de-main--la-moitié-des-px-de-leur-joueur) ; où en trouver un → [Taverne engendrée](#taverne-engendrée-tav) ; engager l'expert que l'on connaît → [`activites.md`](activites.md#consulter-un-expert).

**Implémente :** [État calculé](../implemente.generated.md#4eeconomiemercenaires-paie-au-statut-et-paie-double-du-danger)

---

## Mercenaires — Test de Commandement pour fuir

Les Tests de Commandement peuvent aussi être requis quand les Mercenaires sont assignés à des tâches autonomes complexes, ou quand ils ont une bonne raison de fuir une rencontre. Le profil rapide d'un Mercenaire ajoute 5 Augmentations à chaque Caractéristique et Compétence de Carrière par niveau, et 1 Talent par niveau (`LDB 75 l.7`).

> « Les Tests de Commandement peuvent aussi être requis quand les Mercenaires sont assignés à des tâches autonomes complexes ou s'ils ont une bonne raison de fuir une rencontre. » — LDB 75 l.7

**Sources RAW** : `LDB 75 l.7`.

**Implémente :** [État calculé](../implemente.generated.md#4eeconomiemercenaires-test-de-commandement-pour-fuir)

---

## Mercenaires — Activité confiée ou aidée

Un mercenaire peut aider à une Activité, ou la mener à la place du Personnage, contre paiement. Il s'engage à l'interlude ou pendant l'aventure ; gagner sa confiance peut baisser son prix (`HOW 02 l.17`).

> « Each NPC can help with, or even carry out, specific Endeavours on the Characters' behalf, for a price. » — HOW 02 l.17

| Mercenaire | Activité | Aide | Mène seul | Revers | Prix |
|---|---|---|---|---|---|
| Liriwen (`HOW 09 l.7-11`) | *Observer une cible*, *Dernières nouvelles* | Test Accessible (+20) au lieu d'Intermédiaire (+0), son employeur l'accompagne | oui | Maladresse : on l'a vu avec le groupe | 3/–, 9/– par jour, 3 CO par semaine, ou une information, ou un Délice de Ranald |
| Henrietta (`HOW 14 l.5-11`) | *Réputation* | Coût ramené à la moitié du revenu maximal, Test « Easy (+10) » | non | Échec Stupéfiant : elle prend ses distances | 3/–, 9/– par jour, 3 CO 4/– par semaine ; jamais pour un Statut de Bronze |
| Lantern (`HOW 05 l.5-7`) | aucune : intimider, livrer | porte 15 points d'Encombrement | oui, hors Activité | Test Intermédiaire (+0) de Force Mentale raté : il recourt à la violence | 6/–, 1 CO par jour, 6 CO par semaine, en pièces ou en viande |
| Angela (`HOW 18 l.5-7`) | *Entraînement* : Pistage, Chevaucher (Cheval) | maître | non | aucun | le prix de l'Entraînement, sinon un service contre un service |

**Lecture du jeu.** L'offre se paie quand on la prend, et vaut pour l'interlude suivant (`delayedEffect`, `auProchainInterlude`). L'aide est l'Effet `seFaireAider`, qui joue l'op `modificateurDActivite` : modificateur au Test, part du coût. L'Activité menée est l'Effet `confierUneActivite` : l'exécutant jette le Test, ses conséquences vont à l'employeur, qui n'y dépense aucune Activité ; le `revers` lit la Maladresse et le DR du même jet.

**« Easy (+10) ».** La Difficulté Facile vaut +40 (`LDB 12 l.145-148`) : le nom et le nombre du livre se contredisent. L'aide vaut +10, valeur maison : c'est le bonus d'un Personnage qui apporte son soutien (`LDB 12 l.189`).

**Sources RAW** : `HOW 02 l.17-21`, `HOW 05 l.5-7`, `HOW 09 l.5-11`, `HOW 14 l.5-13`, `HOW 18 l.5-7`.

**Voir aussi** : *Réputation*, *Observer une cible*, *Dernières nouvelles* → LDB 23 ; paie au Statut → [Mercenaires — paie au Statut et paie double du danger](#mercenaires--paie-au-statut-et-paie-double-du-danger).

**Implémente :** [État calculé](../implemente.generated.md#4eeconomiemercenaires-activite-confiee-ou-aidee)

---

## Mercenaires — Conscience professionnelle

Tout employé engagé peut tirer au d100 sa façon de travailler (`AA 09 l.450-471`). Une mine tire la même table pour son personnel (`Salzenmund 65 l.72`), une Entreprise pour ses salariés (`ADE3 06 l.42`).

> « Faites un jet dans le tableau Conscience professionnelle pour voir comment le mercenaire aborde son métier. » — AA 09 l.456

| d100 | Particularité | Ce que le jeu en fait |
|---|---|---|
| 01-25 | Travail honnête, paie honnête | Rien ne change |
| 26-30 | Ne travaille que dans sa région, ne voyage pas | Un membre à gages quitte sa compagnie quand elle prend la route |
| 31-36 | En veut à qui cesse de l'employer, ternit sa réputation | Renvoyé, il coûte 1 Standing à l'employeur jusqu'à l'ouverture du prochain interlude (maison) ; d'une Entreprise, à chacun de ses investisseurs (maison) |
| 37-40 | Ambitieux et diligent | Rien ne change |
| 41-55 | Payé double les Marktags et les Festags | Un quart de paie en plus par semaine, 2 jours sur 8 (maison) |
| 56-60 | Escroc payé d'avance, absent au travail | Un membre à gages part aussitôt avec son avance, le travail payé à l'interlude ne se fait pas, l'employé d'une mine ou d'une Entreprise ne vient pas, sauf tenu par un contremaître |
| 61-72 | 10 % de plus que le prix habituel | 10 % de paie en plus |
| 73-85 | En fait le moins possible : Commandement Difficile (−20) en donnant les instructions, sinon il bâcle | Le Test à l'ouverture d'une rencontre, ou du travail payé à l'interlude ; raté, −20 à ses Tests, ou son aide perdue (maison) |
| 86-89 | Tatillon, veut tout par écrit | Rien ne change, le contrat se tient pour écrit (maison) |
| 90-95 | Peut abandonner son poste s'il est distrait | Sans son employeur auprès de lui, −20 à ses Tests (maison) |
| 96-00 | Arrête de travailler dès que l'employeur a le dos tourné | De même (maison) |

**Lecture du jeu.** La règle optionnelle `conscience-professionnelle`, allumée par défaut, la tire à l'embauche d'un membre à gages, au recrutement d'une compagnie que mène l'ordinateur, à l'ouverture d'un travail payé à l'interlude, Activité menée ou aide, et pour chaque employé d'une mine ou d'une Entreprise. Ce que change chaque rangée est en donnée, au champ `conscience` de la table. Le tirage est au MJ, puisque la table étoffe un PNJ (`AA 09 l.266`) dont il donne ou non des indices (`AA 09 l.360`) : lui seul voit le dé, la rangée au journal, l'état de l'établissement et la fiche de l'employé ; sans MJ à la table, le dé tombe en silence, et le joueur apprend le caractère à ce qu'il fait (maison). L'avance de la première semaine et le prix d'un travail à l'interlude sont convenus avant le tirage : aucune rangée ne les change (maison). Un combattant la tire une seule fois et la garde quand il change d'employeur (maison). Une compagnie que mène l'ordinateur ne verse pas de gages : son premier membre la mène et ne tire rien, chaque recrue suivante tire la sienne, sauf les créatures sans carrière ni règles de Personnage (maison) ; seuls la paie et la rancune au renvoi y restent sans effet. Un membre détaché d'une autre compagnie du groupe ne tire rien. À l'employé d'un établissement, bâcler vaut ne rien rapporter et n'aider personne : le tire-au-flanc se met au travail sur un ordre de son patron, un Test de Commandement Difficile sur place, qui vaut jusqu'à la clôture de l'interlude ; le distrait et celui qui s'arrête travaillent tant que leur patron est là (maison). Un contremaître tient les mineurs au travail (`Salzenmund 65 l.77`). Une Entreprise ne verse pas de gages : le prix de son niveau les couvre (`ADE3 06 l.24`), et la paie que change une Conscience n'y pèse pas (maison). Les gens d'un Gang, les chevaliers, les prêtres, les voisins et les serfs ne sont pas des salariés et ne tirent rien (maison).

**Hors de cette table.** L'équipage d'un navire suit son propre système de solde et de moral (`MDG 14`).

**Sources RAW** : `AA 09 l.450-471`, `Salzenmund 65 l.72-77`, `ADE3 06 l.24, l.42`.

**Voir aussi** : personnel de la mine → [`mine.md`](mine.md#personnel-de-la-mine-staff) ; paie au Statut → [Mercenaires — paie au Statut et paie double du danger](#mercenaires--paie-au-statut-et-paie-double-du-danger).

**Implémente :** [État calculé](../implemente.generated.md#4eeconomiemercenaires-conscience-professionnelle)

---

## Taverne engendrée (TAV)

Une taverne se tire table par table : son rang, son nom, son ambiance, une particularité, puis ce qu'elle offre (`TAV 03 l.3-13`, `TAV 10 l.5`).

> « In order to generate a random inn you must first decide what tier of venue it is. » — TAV 10 l.5

| Étape | Jet | Modificateur | Source |
|---|---|---|---|
| Rang | 2d10, une colonne en ville, une à la campagne ; un relais de poste est presque toujours de rang Argent | aucun | `TAV 04 l.5-21` |
| Nom | 1d100 ; ou l'un des douze styles de nom | aucun | `TAV 06 l.5-42`, `TAV 05 l.3-79` |
| Ambiance | 1d10 | +5 Argent, +10 Or | `TAV 07 l.5-20` |
| Particularité (facultative) | 2d10 | +5 Argent, +10 Or | `TAV 08 l.5-38` |
| Particularité exotique | 2d10, sur le résultat 18 de la table précédente | aucun | `TAV 09 l.5-25` |
| Personnel, boissons, nourriture, couchage | 1d10 sur la table du rang | couchage : +3 pour un relais de poste | `TAV 10 l.11-54`, `TAV 18 l.9` |
| Capacité, jeux, spectacle | 1d10 sur la table du rang | aucun | `TAV 20 l.11-54` |

| Rang, 2d10 | En ville | À la campagne |
|---|---|---|
| Bronze | 2-12 | 2-15 |
| Argent | 13-17 | 16-19 |
| Or | 18-20 | 20 |

**Personnel** (`TAV 11 l.5-15`). Le tenancier seul n'offre guère que des en-cas et une chambre commune. Un personnel réduit n'a pas de cuisinier : son plat est de mauvaise qualité, même tiré normal ou fin. Un personnel suffisant, de qualité ou d'excellence compte portier et cuisinier du même niveau ; un relais y ajoute des palefreniers. Les profils : aubergiste (`TAV 12 l.7-61`), domestique et serviteur (`TAV 13 l.7-33`), cuisinier (`TAV 14 l.7-47`), videur (`TAV 15 l.7-47`) ; le serviteur n'a qu'un niveau, le même du personnel suffisant à l'excellence.

**Capacité** (`TAV 19 l.5-21`). Un banc se partage entre inconnus ; une table assied quatre clients, six en se serrant ; une alcôve donne −1 DR à l'Escamotage et à la Perception contre ses occupants.

**Particularités à effet de prix ou de carte** (`TAV 08 l.15-33`) : racket ou impôts (prix gonflés de 25 % au plus), offres spéciales (boissons et plats à moitié prix), rien à manger, plats de mauvaise qualité, personnel absent (compte comme un personnel réduit), tournoi (mises doublées), tournoi d'Alvatafl (3 CO la partie), chère d'un rang au-dessus ou au-dessous.

**Jeux** (`TAV 24 l.5-61`). La mise ordinaire est de 3 sc au rang Bronze, 2/– au rang Argent, 1 CO au rang Or (`TAV 24 l.7`) ; elle vaut pour tout jeu, et un Personnage peut jouer pour le plaisir. L'égalité à l'Impératrice écarlate appelle une nouvelle mise ou l'abandon (`NADJ 16 l.137`). Les règles de TAV sont abrégées et renvoient à *Nuits agitées & dures journées* pour les règles complètes (`TAV 24 l.9`), que le jeu applique (`NADJ 16 l.13-145`). Un établissement qui voit les jeux d'un mauvais œil fait cesser la partie ou sortir les joueurs.

**Spectacle** (`TAV 25 l.5-31`). Une salle publique ne se paie pas ; une salle privée vend des billets. Le rang Bronze n'offre souvent de spectacle que certains soirs, l'Argent et l'Or chaque soir.

**Lecture du jeu.**
- « and roll again » ajoute un second jet, un seul : la mention du second jet ne se rejoue pas.
- Personnel, boissons, nourriture et couchage se jettent chacun à part, puisque le relais n'ajoute +3 qu'au couchage.
- `TAV 10 l.23` « CR (12), R (2) (Poor) » : la mauvaise qualité porte sur les chambres seules.
- `TAV 08 l.28-29` imprime « 20–21 » puis « 21 » : 20 vaut pour les plats de mauvaise qualité, 21 pour les rats.

**Clients qui se louent.** Un ogre de passage voyage dans l'espoir de se louer comme mercenaire (`TAV 09 l.7`). On l'engage depuis l'écran du lieu, à [gages](#mercenaires--paie-au-statut-et-paie-double-du-danger) : une semaine d'avance, montrée sur l'offre. Il entre au groupe et quitte la taverne. Par valeur maison se louent aussi les clients seuls que rien n'attache :

| Client | Carrière, Niveau | Source |
|---|---|---|
| Ogre | Mangeur d'hommes, 2 | `TAV 09 l.7` |
| Braconnier | Braconnier, 1 | `TAV 22 l.11` |
| Coupe-bourse, sous le métier qu'il se donne | Voleur, 1 | `TAV 22 l.15` |
| Guérisseur | Médecin, 2 | `TAV 23 l.17` |
| Baladin | Saltimbanque, 1 | `TAV 21 l.32` |

Le Niveau, maison, vaut 1 pour un métier de Bronze, 2 sinon. En 5e, la carrière est sa jumelle quand le livre de base 5e la republie. Attendre quatre heures, valeur maison, fait venir d'autres clients ; la particularité, donc l'ogre, ne se retire pas.

> « He may be a guest, journeying the land in the hope of finding employment as a mercenary. » — TAV 09 l.7

**Omissions documentées.** L'ogre « cost a fortune in fresh meat by way of payment » et déserte sans prévenir (`TAV 09 l.7`) : il touche les gages de son Statut et ne déserte pas. Le sorcier patenté (`TAV 23 l.19`) ne se loue pas : ses sorts ne se tirent pas.

**Valeurs maison** : la situation (ville, campagne, relais) se tire à chances égales quand l'auteur ne l'impose pas ; tous les relais sont de rang Argent ; les prix gonflés le sont de 25 %.

**Sources RAW** : `TAV 03 l.3-13`, `TAV 04 l.5-21`, `TAV 05 l.3-79`, `TAV 06 l.5-42`, `TAV 07 l.5-20`, `TAV 08 l.5-38`, `TAV 09 l.5-25`, `TAV 10 l.5-54`, `TAV 11 l.5-19`, `TAV 12 l.5-61`, `TAV 13 l.5-33`, `TAV 14 l.5-47`, `TAV 15 l.5-47`, `TAV 18 l.5-9`, `TAV 19 l.5-21`, `TAV 20 l.11-54`, `TAV 24 l.5-61`, `TAV 25 l.5-31`.

**Implémente :** [État calculé](../implemente.generated.md#4eeconomietaverne-engendree-tav)

---

## Boissons, plats et lits d'une taverne (TAV)

Chaque boisson a son prix et son Test de Résistance à l'alcool (`TAV 16 l.7-77`).

| Boisson | Prix | Test | Source |
|---|---|---|---|
| Petite bière, pinte | 2 sc | Facile (+40) | `TAV 16 l.55-61` |
| Bière, pinte | 3 sc | Accessible (+20) | `TAV 16 l.7-17` |
| Bière forte, pinte | 5 sc | Intermédiaire (+0) | `TAV 16 l.63-71` |
| Bière naine, pinte | 9 sc | trois Tests Accessibles (+20) | `TAV 16 l.19-25` |
| Alcool rude, verre | 2 sc, 1/– la pinte | Accessible (+20) | `TAV 16 l.43-47` |
| Spiritueux, verre | 4 sc, 2/– la pinte | Accessible (+20) | `TAV 16 l.49-53` |
| Alcool d'excellence, verre | 8 sc, 4/– la pinte | Accessible (+20) | `TAV 16 l.27-31` |
| Vin, verre | 4 sc, 1/4 la bouteille | Accessible (+20) | `TAV 16 l.73-77` |
| Vin fin, verre | 8 sc, 2/8 la bouteille | Accessible (+20) | `TAV 16 l.33-37` |
| Vin légendaire, verre | 4/– au moins, 18/– la bouteille | Accessible (+20) | `TAV 16 l.39-41` |

| Plat | Prix | Nourrit | Source |
|---|---|---|---|
| En-cas | 2 sc | non : Bonus d'Endurance jours au plus, puis la faim | `TAV 16 l.87-95` |
| Ragoût | 4 sc | oui | `TAV 16 l.97-105` |
| Plat simple | 10 sc | oui | `TAV 16 l.107-113` |
| Repas | 1/– | oui | `TAV 16 l.115-123` |
| Menu | ragoût, plat simple ou repas au prix normal | oui | `TAV 16 l.125-129` |
| Menu fin | repas fins au double du prix ; en-cas et ragoûts fins | oui | `TAV 16 l.131-135` |
| Menu somptueux | le triple du prix ; en-cas et ragoûts fins | oui | `TAV 16 l.137-141` |

**En-cas et faim** (`TAV 16 l.89`) : « could do so for a number of days equal to their Toughness Bonus but have to test for Starvation if they persist beyond this time without proper food ». **Lecture du jeu** : passé ce nombre de journées de suite, un en-cas ne couvre plus la journée ; la faim commence, et son premier Test vient après deux jours sans nourriture (`LDB 18 l.342`, [Faim et Soif](traumatisme.md#13-faim-et-soif)). Un en-cas ne lève pas une faim commencée ; un vrai repas ou une ration remet le compte à zéro.

**Mauvaise qualité** (`TAV 17 l.7-11`). Un Test Facile (+40) de Perception (Odorat ou Goût) ou de Métier (Brasseur ou Cuisinier) la remarque. Un mauvais plat coûte la moitié du prix ; le livre ne baisse pas celui d'une mauvaise boisson. Par consommateur, 1d10 en Test secret : sur 1, il teste la contraction de la Courante galopante.

| Couchage, par nuit | Prix | Lits | Source |
|---|---|---|---|
| Chambre commune | 10 sc par personne | un par personne | `TAV 18 l.11-15` |
| Chambre | 10/– | 2 simples ou 1 double | `TAV 18 l.17-21` |
| Grande chambre | 14/– | le double d'une chambre | `TAV 18 l.23-27` |
| Belle chambre | 1 CO | 2 simples ou 1 double | `TAV 18 l.29-31` |

**Mauvais lit** (`TAV 18 l.33-35`) : la moitié du prix ; par dormeur, 1d10 en Test secret : sur 1, il teste la contraction de la Vérole urticante.

**Écart avec le LDB.** Le LDB ne chiffre pas la puissance d'une boisson (`LDB 09 l.475`) : TAV la donne, et sa Difficulté remplace la valeur maison. La grande chambre vaut deux chambres au LDB (`LDB 66 l.28`), 14/– dans une taverne engendrée.

**Valeur maison** : un en-cas fin et un ragoût fin coûtent le double du prix ordinaire, comme les repas du même menu.

**Sources RAW** : `TAV 16 l.5-141`, `TAV 17 l.7-11`, `TAV 18 l.11-35`.

**Implémente :** [État calculé](../implemente.generated.md#4eeconomieboissons-plats-et-lits-d-une-taverne-tav)

---

## Clients d'une taverne et qualité du ragot (TAV)

Les clients présents se tirent, et chacun donne sa Difficulté au Test de Ragot (`TAV 20 l.5-9`). Un Test réussi livre une information utile ; un Test raté, le silence ou une longue anecdote.

| Table | Jet | Modificateur | Source |
|---|---|---|---|
| Clients | 2d10 | +5 Argent, +10 Or | `TAV 21 l.5-36` |
| Clients criminels | 1d10, sur 8 ou 14 à la table des clients | +5 Argent, +10 Or | `TAV 22 l.5-20` |
| Clients exotiques | 1d10, sur 9 ou 13 à la table des clients | +5 Argent, +10 Or | `TAV 23 l.5-23` |

- Deux Difficultés pour un même groupe : les tribuns, selon qu'on abonde dans leur sens (`TAV 21 l.11`, `TAV 21 l.26`) ; les compagnons de jeu, selon qu'on attend la fin de leur partie (`TAV 21 l.17`) ; la patrouille au repos, selon l'humeur des autres clients (`TAV 23 l.14`).
- Sans Difficulté : les artisans en grande discussion (`TAV 21 l.25`), le vendeur de racine étrange (`TAV 22 l.9`) et l'indicateur de bandits (`TAV 22 l.17`).
- Hors de ces tables, la magicienne sans licence est Intermédiaire (+0) (`TAV 09 l.12`).

**Valeurs maison** : deux groupes de clients par taverne, le livre laissant l'affluence au MJ, d'un quart de la salle à la salle pleine (`TAV 21 l.5`).

**Sources RAW** : `TAV 20 l.3-9`, `TAV 21 l.5-36`, `TAV 22 l.5-20`, `TAV 23 l.5-23`.

**Implémente :** [État calculé](../implemente.generated.md#4eeconomieclients-d-une-taverne-et-qualite-du-ragot-tav)

---

## Événements de taverne (GMB)

Cinquante événements au d100, deux points chacun, que toute taverne de l'Empire peut connaître (`GMB 36 l.211-266`).

> « The following table contains 50 random events that could happen in any tavern in the Empire. » — GMB 36 l.213

Aucun ne porte de règle chiffrée : l'événement s'annonce, la suite est à jouer.

**Valeur maison** : l'événement se tire quand le groupe passe la soirée à la taverne, une offre de quatre heures.

**Sources RAW** : `GMB 36 l.211-266`.

**Implémente :** [État calculé](../implemente.generated.md#4eeconomieevenements-de-taverne-gmb)

---

## Voir aussi

- **Équipement** (`docs/raw/` à venir) — prix individuels des armes, armures, trappings (LDB 62–63 + AA)
- **Compétences** (`competences.md`) — fiches Évaluation, Marchandage, Ragot, Métier
- **Activités** (LDB 23 p.196/199) — *Artisanat* et *Passer Commande* pour les objets Exotiques
- **Statut social** (LDB 8) — simplification des achats par Statut
- **Voyage** (`deplacement.md`) — coûts diligence/barge, frais d'écluse (MSRC Compagnon ch.10)
- **Fabrication magique** (ADE II 4) — règles de création d'artefacts magiques (hors scope économie commune ; voir ADE II directement)

---

## Implémente (refs code)

Couverture confirmée des refs `LDB XX l.YY` dans le code :

| Ref source | Fichier implémentant | Mécanique |
|---|---|---|
| `LDB 59 l.25-35` | `src/engine/disponibilite.ts` | Table de Disponibilité RAW (Commune/Limitée/Rare/Exotique × Village/Ville/Cité) ; `rollAvailability`, `fullStock`, `rollStock` ; colonne lue par la Taille du lieu (`colonneDeLaTaille`, table maison `colonneParTaille` de `src/data/disponibilite.json`) |
| `LDB 59 l.18` | `src/engine/disponibilite.ts` + `src/noyau/merchantFlow.ts` | Règle optionnelle stock sans Test (`fullStock`) ; désactivation Marchandage si `simplifie` |
| `LDB 60 l.3` | `src/engine/appraisal.ts` | Évaluation : estimation ±10 % Rare/Exotique |
| `LDB 60 l.3` | `src/engine/bargain.ts` + `src/noyau/merchantFlow.ts` | Test opposé Marchandage : −10 % achat ; soured sur botch (DR net ≥ 6 en défaite) ; gel du Marchandage cette visite |
| `LDB 60 l.5` | `src/engine/bargain.ts` + `src/noyau/merchantFlow.ts` | Vente base = ½ prix listé ; ¼ sans Marchandage gagné, ½ si gagné, +10 % au Succès Stupéfiant, +10 % avec Négociateur (`resaleRate`, `bargainSellFactor`) |
| `LDB 60 l.3-62` | `src/engine/qualities/craftEconomy.ts` | Facteur prix (`craftPriceFactor` : ×2/Atout, ÷2/Défaut) ; décalage Disponibilité (`shiftAvailability`) ; delta Enc (`craftEncDelta` : Léger −1, Volumineux +1) ; Atouts minimaux d'une classe de qualité (`atoutsMinimaux`) |
| `LDB 10 l.336` | `src/noyau/merchantFlow.ts` | Talent Détection d'artefact : Test Intuition, 1 tentative/artefact, révèle aura par DR |
| `LDB 12 l.94` | `src/noyau/merchantFlow.ts` | Échec d'Évaluation à DR 0 : nouvel essai permis ; à DR négatif, délai maison `marche-evaluation-delai-jours` |

**Fichiers engine** : `src/engine/disponibilite.ts`, `src/engine/bargain.ts`, `src/engine/appraisal.ts`, `src/engine/qualities/craftEconomy.ts`

**Orchestration store** : `src/noyau/merchantFlow.ts`, `src/noyau/rollFlowSpecs.ts` (flows `bargain`/`appraise`), archétypes indexés par `findMerchantArchetypeById` (`src/data/index.ts`), typés par `src/data/schemas/merchants.types.ts`

**Affichage** : les interactions du marchand passent par la projection du jeu Godot.

**Règle optionnelle** : `src/engine/policy.ts` (mode marché `simplifie` → pas de Tests de Disponibilité)

