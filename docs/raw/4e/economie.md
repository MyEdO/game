# Atlas RAW — Économie : monnaie, marché, fabrication

> Référentiel **autosuffisant** des règles WFRP4 (RAW), consolidé sur les livres autorisés, à usage
> d'agent (répondre + auditer le code sans rouvrir les livres). Chaque règle cite `LIVRE NN l.X-Y`
> (last-recours = la source). Abréviations : [`sources.md`](../sources.md). Index : [`00-index.md`](00-index.md).
>
> Scope : monnaie / achat-vente / Disponibilité / Marchandage / Évaluation / Fabrication / commerce de cargaison (MSRC 38).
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
- [Mercenaires sur mesure — AA 74](#mercenaires-sur-mesure--aa-74)

---

## Possessions — ce que le Guide de l'équipement range sous ce nom

**Source : LDB 58 l.9-27**

Un Personnage reçoit des Possessions par sa Classe et sa Carrière, et en acquiert d'autres en jeu (LDB 58 l.9). Les listes du chapitre rangent sous ce nom les objets, mais aussi les animaux, les véhicules et les mercenaires (LDB 58 l.11-27).

> Verbatim LDB 58 l.9 : « Les Possessions que vous recevez grâce à votre Classe et votre Carrière (voir Chapitre 2 : Personnages) sont suffisantes pour vous lancer, mais vous pouvez désirer plus d'équipement. »

> Verbatim LDB 58 l.11, l.23, l.27 : « LISTES DES POSSESSIONS » · « Animaux et véhicules : page 306 Drogues et poisons : page 306 Herbes et potions : page 307 » · « Possessions diverses : page 308 Mercenaires : page 309 »

---

## Monnaie — conversions et nomenclature

**Source : LDB 57 l.3-26**

### Règle

#### L'argent › Les pièces

| Pièce | Vaut | En argot |
|---|---|---|
| Couronne d'or (CO) | 20 pistoles, ou 240 sous | Mark, Karl, Gelt |
| Pistole d'argent (/–) | 12 sous | Lune, Radis, Blafarde |
| Sou de cuivre (sc) | | Pfennig, Cliquet, Mitraille |

(LDB 57 l.11-13, LDB 57 l.42-44)

- **Lire un prix** : 6/8 veut dire 6 pistoles et 8 sous. 5/– veut dire 5 pistoles. (LDB 57 l.15-21)
- **Le noble**, une pièce courante, vaut 80 sous. (LDB 57 l.21)
- **Une pièce étrangère** vaut son poids, environ 30 grammes d'habitude. Elle attire les soupçons. (LDB 57 l.7)

#### L'argent › Fausse monnaie

**La repérer.** Test d'Évaluation, sur le poids et la dureté de la pièce, le plus souvent opposé aux DR du faussaire. (LDB 57 l.52, LDB 09 l.243)

**En fabriquer :** (LDB 57 l.54)

1. **Test d'Art (Gravure)** pour la matrice. (LDB 57 l.54)
2. **Test de Métier (Forgeron)** pour frapper les pièces, en général avec un aide. (LDB 57 l.54)

**Le faussaire de métier** s'y prend en deux jours de travail : (DSLF 041 l.83)

1. **Le moule**, un par pièce imitée : Test de Métier (Artiste ou Forgeron) Difficile (−20). Il ressert. (DSLF 041 l.83)
2. **La frappe** : un quart d'once de métal par pièce, puis un Test de Métier (Artiste ou Forgeron) Intermédiaire (+0), pour 50 pièces au plus. Raté, les pièces portent un défaut visible : les écouler demande un Test d'Escamotage opposé à la Perception. (DSLF 041 l.83)

- **Un marchand qui les voit** les refuse, sans crier le plus souvent ; un récidiviste finit dénoncé. (DSLF 041 l.85)

**Faux documents et sceaux :** le faussaire doit connaître l'original, puis réussir un Test d'Art (Calligraphie, Gravure ou Sculpture) Complexe (−10), en une semaine de travail par défaut. Réussi, seul un Test de Perception Très difficile (−30) reconnaît le faux ; raté, un Test de Perception Intermédiaire (+0) y suffit. (DSLF 041 l.91)

- **Avec plus de métal précieux**, elle est plus dure à repérer. Avec moins d'un cinquième, bien plus facile. (LDB 57 l.54)
- **Rogner une pièce**, c'est limer un peu d'or ou d'argent sur son bord. Un Test d'Évaluation le voit, plus facile si elle est très rognée. (LDB 57 l.58)

### Preuves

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

### Règle

#### Train de vie › Ce qu'il coûte

**Environ la moitié de ton Standing chaque jour**, dans la monnaie de ton Échelon. À Argent 4, 2 pistoles par jour pour le gîte et le couvert. À Bronze 2, 1 sou. (LDB 57 l.36)

- **Bronze** : une nourriture simple, une chambre partagée. (LDB 57 l.32)
- **Argent** : de bons repas, un lit confortable, de bons vêtements. (LDB 57 l.33)
- **Or** : ce qu'il y a de mieux, et que cela se voie. (LDB 57 l.34)

### Preuves

> « Pour les MJ préférant les chiffres précis, dépenser environ la moitié de votre Standing chaque jour est généralement suffisant pour préserver les apparences, bien que vous puissiez vivre un peu plus simplement. Donc, si vous avez un Statut Argent 4, il faut dépenser au moins 2 pistoles par jour pour le gîte et le couvert, alors que pour un Statut Bronze 2, un sou de cuivre par jour doit être dépensé. » — LDB 57 l.36

Préserver son apparence, c'est s'habiller, manger et utiliser les biens de son rang ; le détail est laissé au MJ, guidé par les trois Échelons (LDB 57 l.30-34). Le chiffre précis : la moitié du Standing, en pièces de l'Échelon, par jour (LDB 57 l.36). Sans ces dépenses, le Statut perçu baisse d'un Standing par semaine (LDB 08 l.93-101, [`carrieres.md`](carrieres.md#statut)).

Arbitrage maison, règle optionnelle `conserver-les-apparences` (#5225, verbatims datés au champ `maison`) : les achats, réparations, Composants, auberges, soins et passages du héros comptent, répartis sur leurs bénéficiaires ; la semaine compte 8 jours (EDO 84 l.13-22) ; le seuil est la moitié du Standing tenu par jour compté, arrondie au sou supérieur ; l'interlude est neutre sous la règle `argent-a-gaspiller` (LDB 23 l.15-17) ; « Tenir les comptes » tient chaque jour (LDB 59 l.11). En fin de semaine, le héros peut compléter ce qui manque.

**Preuve d’implémentation :** LDB 57 l.36

**Implémente :** [État calculé](../implemente.generated.md#4eeconomiele-cout-de-la-vie)

---

## Disponibilité — tiers et table de stock

**Source : LDB 59 l.3-35**

### Règle

#### Acheter › Trouver l'objet

**Regarde sa Disponibilité, puis lance 1d100.** Il est en stock si tu fais ce chiffre ou moins : (LDB 59 l.17-23)

| Disponibilité | Village | Ville | Cité |
|---|---|---|---|
| Commune | toujours | toujours | toujours |
| Limitée | 30 | 60 | 90 |
| Rare | 15 | 30 | 45 |
| Exotique | jamais | jamais | jamais |

(LDB 59 l.25-30)

- **Raté** : réessaie dans une autre agglomération, ou une semaine plus tard dans une Ville ou une Cité. (LDB 59 l.32)
- **Exotique** : le MJ dit si on en trouve. Sinon, fais-le faire ou fabrique-le. (LDB 59 l.21)
- **Tu cherches bien** : ajoute 10 ou 20 au chiffre du tableau. Il faut une journée entière d'achats et de Tests de Ragot, ou une Carrière qui s'y prête, comme Marchand ou Receleur. (LDB 59 l.50)
- **Le lieu compte** : dans un village de pêcheurs, une barque se trouve toujours. (LDB 59 l.49)
- **Pendant la création** de ton Personnage, tu achètes sans restriction. (LDB 58 l.9)

**Combien en stock ?** Un au village, 1d10 en ville, autant que le MJ veut dans une cité. Le double pour un objet Commun, la moitié pour un Rare, arrondie au-dessus. (LDB 59 l.34)

**Tout cela est facultatif.** Le MJ peut dire lui-même ce qu'on trouve. (LDB 59 l.7)

### Preuves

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

**Source : LDB 59 l.3-20**

### Règle

#### Acheter › Sans compter chaque sou <!-- option: Acheter sans compter -->

Ce qui coûte ton Statut ou moins, tu l'achètes autant de fois que tu veux : 2 pistoles ou moins, à Argent 2. (LDB 59 l.11)

**Plus cher**, c'est un seul objet par jour, avec un Test de Marchandage dont le MJ fixe la Difficulté. (LDB 59 l.11)

### Preuves

Les règles d'achat/vente sont **optionnelles** — le MJ peut simplement déclarer ce qui est disponible.

**Option « Tenir les comptes »** (LDB 59 l.11) : si on suit la monnaie sou par sou :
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

**Source : LDB 68 l.25, l.46-48 ; LDB 59 l.15-34, l.45-50 ; LDB 09 l.428-430 ; LDB 12 l.40, l.135-151.**

### Règle

#### Acheter › Par ta Guilde <!-- option: Membre de Guilde -->

**Tu n'as rien trouvé ?** Avec une licence de la bonne Guilde, fais un Test de Ragot. Réussi, relance la Disponibilité. (LDB 68 l.48)

La licence ne s'achète pas : la Guilde la donne à ses membres. (LDB 68 l.25)

### Preuves

> « Si vous possédez une licence de Guilde appropriée, vous pouvez utiliser vos contacts particuliers pour localiser des objets rares. Si vous ratez un Test de Disponibilité quand vous tentez d'acheter un objet, vous pouvez effectuer un Test de Ragot pour en discuter avec vos camarades de Guildes et voir si l'un d'eux sait où vous pouvez trouver ce dont vous avez besoin. Sur un succès, l'un de vos contacts offre quelques suggestions utiles, et vous pouvez relancer le Test de Disponibilité. » — LDB 68 l.48

Le personnage qui détient une licence appropriée peut faire un Test simple de Ragot après l’échec à l’achat d’un article Limité ou Rare. En cas de réussite, la relance reprend le seuil de Disponibilité de l’article. La recherche active d’une journée relève de LDB 59 l.50.

Le négoce déclare les licences dont les contacts peuvent renseigner le client. L’archétype Médecin admet la licence de la Guilde des Médecins, dont les membres prescrivent des remèdes et pratiquent des interventions chirurgicales (LDB 08 l.2273, l.2287, l.2309). L’auteur d’une scène peut ajuster la liste à son négoce.

La difficulté du Ragot de Guilde est un réglage maison, Intermédiaire (+0) par défaut (LDB 12 l.135-151).

**Preuve d’implémentation :** LDB 68 l.48

**Implémente :** [État calculé](../implemente.generated.md#4eeconomieoption-membres-de-guildes)

---

## Marchandage — Test opposé, réductions, Négociateur

**Source : LDB 59 l.37-43**

### Règle

#### Acheter › Marchander

**Test de Marchandage opposé** à celui du vendeur. (LDB 59 l.43)

- **Réussi** : 10 % de moins. (LDB 59 l.43)
- **À +6 DR**, ou avec le Talent *Négociateur* : jusqu'à 20 % de moins. (LDB 59 l.43)
- **Raté de beaucoup** : le vendeur se méfie de ta monnaie. (LDB 59 l.43)

### Preuves

Le **Marchandage** se résout en **Test opposé** (acheteur vs. vendeur).

- **Victoire** : réduit le prix de **10 %**.
- **Succès Stupéfiant** (DR net ≥ 6) ou talent **Négociateur** : réduction jusqu'à **20 %**.
- **Négociateur** (LDB 10 l.814 « vous réduisez ou augmentez le prix des produits de 10 % supplémentaires ») : arbitrage #2547 — les 10 % du Talent s'ajoutent au résultat du Test, une fois (gagné + Négociateur : −20 % ; Stupéfiant + Négociateur : −30 %). « Même effet à la vente, dans l'autre sens » : sur la base de vente (½ du listé, LDB 59 l.54), un Marchandage gagné vaut ½, +10 % au Succès Stupéfiant, +10 % avec Négociateur ; perdu, ¼ (application de l'arbitrage par l'orchestrateur de #665, 2026-10-17, révisable).
- **Défaite grave** : le vendeur se méfie de la monnaie du personnage (botch → commerce bloqué pour la visite).

> Verbatim LDB 59 l.43 : « Marchandage est couramment utilisé par les clients et les vendeurs, généralement avec des Tests opposés. Le Marchandage est prévu et la plupart des prix sont légèrement augmentés pour en tenir compte. Gagner un Test de Marchandage réduit le prix de 10 % (et même jusqu'à 20 % avec un Succès Stupéfiant (+6) ou avec le Talent Négociateur). Rater de beaucoup un Test de Marchandage signifie généralement que le vendeur se méfie de votre monnaie. »

Le MJ peut laisser les achats courants sans Test ; réserver le Marchandage aux achats importants ou aux scènes de PNJ marchands significatifs.

---

## Évaluation — identification qualité et estimation prix

**Source : LDB 59 l.39-41**

### Règle

#### Acheter › Évaluer un objet

**Un objet ordinaire**, tout le monde en connaît la valeur. Pour le reste, fais un Test d'Évaluation : (LDB 09 l.243)

- **Son prix**, à 10 % près, s'il est Rare ou Exotique. (LDB 59 l.41)
- **Sa qualité**, ou un Défaut que le vendeur te cache. Corps à corps marche aussi pour une arme, Métier pour un outil. (LDB 59 l.41, LDB 60 l.42)
- **Un faux** : ton Test est opposé aux DR du faussaire. (LDB 09 l.243)

### Preuves

La compétence **Évaluation** sert à :

1. **Identifier la qualité d'un objet** (Atouts/Défauts) — permet de détecter un vendeur malhonnête proposant un objet Défectueux comme Standard.
2. **Estimer la valeur** des pièces étrangères ou repérer des contrefaçons (usage vendeur).
3. **Estimer le prix** d'objets Rares ou Exotiques **à ±10 %** (LDB 59 l.41).

> Verbatim LDB 59 l.41 : « Tout le monde peut également utiliser Évaluation pour estimer les prix des objets Rares ou Exotiques à +/-10 %. »

**Compétences qui peuvent révéler un Défaut caché** (LDB 60 l.42) : Évaluation, Corps à corps (armes), Métier (outils) — n'importe laquelle fonctionne.

**Nouvelle tentative** : le RAW ne borne pas les nouvelles tentatives d'Évaluation. LDB 12 l.94 accorde un nouvel essai à un résultat marginal (DR 0), sans rien interdire au-delà. Le délai après un échec à DR négatif est une règle optionnelle maison (`marche-evaluation-delai-jours`, défaut 1 jour).

**Talent Détection d'artefact** (LDB 10 l.334) : Test d'Intuition au toucher — une seule tentative par artefact. Révèle l'aura magique et ses règles (par DR).

---

## Vente — base ½, Marchandage, Baisse des prix, Troc

**Source : LDB 59 l.52-76**

### Règle

#### Vendre › Trouver un acheteur

**Lance pour la Disponibilité**, comme si tu cherchais l'objet. Réussi, tu as un acheteur. (LDB 59 l.54)

- **Prix de départ** : la moitié du prix de la liste. (LDB 59 l.54)
- **Après le Marchandage**, il te reste d'habitude entre le quart et la moitié. (LDB 59 l.54)
- **Un Marchand ou un Receleur** qui passe du temps en ville et fait des Tests de Ragot peut trouver quelqu'un à 80 %, si le MJ le veut bien. (LDB 59 l.56)

**Personne n'en veut ?** Divise ton prix par deux : la Disponibilité de l'acheteur monte d'un cran. Recommence autant que tu veux. (LDB 59 l.60)

Un long fusil d'Hochland vaut 100 CO et il est Exotique. À 50 CO, personne. À 12 CO 10/–, deux fois la moitié, l'acheteur est Limité. (LDB 59 l.62)

#### Vendre › Troquer

**Fais deux lots de même prix, puis compte :** (LDB 59 l.66)

| Tu donnes | Pour un Commun | Pour un Limité | Pour un Rare | Pour un Exotique |
|---|---|---|---|---|
| Commun | 1 | 2 | 4 | 8 |
| Limité | 1 pour 2 | 1 | 2 | 4 |
| Rare | 1 pour 4 | 1 pour 2 | 1 | 2 |
| Exotique | 1 pour 8 | 1 pour 4 | 1 pour 2 | 1 |

(LDB 59 l.70-76)

### Preuves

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

### Règle

#### La qualité d'un objet › Prix et Disponibilité

| Chaque | Prix | Disponibilité |
|---|---|---|
| Atout | × 2 | un cran plus rare |
| Défaut | ÷ 2 | un cran plus commun |

(LDB 60 l.11, LDB 60 l.42)

**Un objet Exotique le reste**, même avec des Défauts. (LDB 60 l.44)

- **De Qualité** : plus d'Atouts que de Défauts. (LDB 60 l.11)
- **De Haute Qualité** : aucun Défaut, et plus d'Atouts que d'Encombrement. (LDB 60 l.7)
- **Défectueux** : plus de Défauts que d'Atouts. (LDB 60 l.42)

**Un vendeur peut taire un Défaut.** Un Test d'une Compétence qui s'y prête le révèle : Évaluation, Corps à corps pour une arme, Métier pour un outil. (LDB 60 l.42)

#### La qualité d'un objet › Les Atouts

- **Léger** : 1 Encombrement de moins. (LDB 60 l.18)
- **Pratique** : +1 DR à un Test raté avec lui. Pour une armure, les malus de port baissent d'un cran, de −30 à −20 par exemple. (LDB 60 l.22)
- **Raffiné** : beau, donc signe de rang. Se prend plusieurs fois. (LDB 60 l.26)
- **Solide** : encaisse autant de points de Dégâts que son Indice avant de s'abîmer. Contre une casse nette, lance 1d10 : il tient sur 9 ou plus. Se prend plusieurs fois, et le jet s'améliore de 1 à chaque prise : 7 ou plus pour Solide 3. (LDB 60 l.30, LDB 60 l.32)

#### La qualité d'un objet › Les Défauts

- **Bâclé** : casse sur un Test raté avec un double. Une armure casse sur un Coup Critique à l'endroit qu'elle couvre. (LDB 60 l.50)
- **Laid** : attire de mauvais regards. Les Tests de Sociabilité liés peuvent subir −10. (LDB 60 l.54)
- **Peu fiable** : −1 DR à un Test raté avec lui. Pour une armure, les malus de port doublent. (LDB 60 l.58)
- **Volumineux** : 1 Encombrement de plus. Un vêtement ou une armure pèse 1 même porté, et les malus de Fatigue doublent. Pas pour une babiole. (LDB 60 l.62)

### Preuves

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

### Règle

#### La qualité d'un objet › Dans une ville de guilde <!-- option: Ville de guilde -->

Si la ville a une guilde du métier concerné : (LDB 60 l.38)

- **Un Défaut** rend l'objet plus rare, et non plus commun. (LDB 60 l.38)
- **Le premier Atout** ne le rend pas plus rare. (LDB 60 l.38)
- **Les prix** changent comme d'habitude. (LDB 60 l.38)

### Preuves

Si le MJ indique une ville avec une Guilde d'artisans pertinente :
- Les **Défauts ne réduisent plus la Disponibilité** (ils la réduisent au lieu de l'augmenter — l'inverse du régime normal).
- Le **premier Atout ne réduit pas la Disponibilité** (seulement le prix est doublé).
- Les prix restent modifiés normalement.

---

## Commerce de cargaison (MSRC Compagnon ch.11)

**Source : MSRC Compagnon 13 l.1-350** (Chapitre 11 — Règles du commerce)

### Règle

#### Acheter › Une cargaison, pas à pas

1. **Y a-t-il quelque chose à vendre ?** Lance 1d100. Oui, si tu fais au plus (Taille + Richesse) × 10. (MSRC 40 l.25)
2. **Quoi ?** Un des produits du lieu, au hasard. S'il n'en a pas, lance sur la table des cargaisons. (MSRC 40 l.31, MSRC 40 l.33)
3. **Combien ?** Lance 1d100, arrondis à la dizaine du dessus, et multiplie par Taille + Richesse : c'est l'Encombrement disponible. (MSRC 40 l.37)
4. **À quel prix ?** Encombrement ÷ 10 × prix de base. (MSRC 40 l.89)
5. **Marchande, si tu veux.** Test opposé de Marchandage : le prix bouge de 10 %, jusqu'à 20 % avec Négociateur. (MSRC 40 l.124)

- **Un lieu de « Commerce »** : fais l'étape 1 deux fois, la seconde pour une cargaison au hasard. À l'étape 3, inverse le jet et garde le plus grand des deux. (MSRC 40 l.27, MSRC 40 l.33, MSRC 40 l.41)
- **« Subsistance »** : il n'y a presque rien à vendre. (MSRC 40 l.23, MSRC 40 l.116)
- **N'en prendre qu'une partie** : 10 % plus cher, et jamais moins de 10 Enc. (MSRC 40 l.128)

**Le marchand** a 2d10 + 30 en Marchandage. (MSRC 40 l.126)

#### Acheter › Taille et Richesse d'un lieu

| Lieu | Habitants | Taille |
|---|---|---|
| Hameau | jusqu'à 200 | 1 |
| Village | jusqu'à 1 500 | 2 |
| Ville | jusqu'à 10 000 | 3 |
| Grande ville | plus de 10 000 | 4 |

(MSRC 40 l.45-49)

**Richesse.** Pauvre 1, Moyen 2, Animé 3, Prospère 4, Florissant 5. (MSRC 40 l.53-59)

#### Vendre › Trouver un acheteur

**Lance 1d100.** Oui, si tu fais au plus Taille × 10, ou Taille × 10 + 30 dans un lieu de « Commerce ». Raté : relance une fois en proposant la moitié. (MSRC 40 l.142)

**Où ça ne marche pas :** (MSRC 40 l.136-140)

- **Là où tu l'as achetée**, avant une semaine. (MSRC 40 l.140)
- **Là où on en produit**, sauf un vin ou une eau-de-vie supérieurs : il y a toujours preneur pour 1d10 Enc. (MSRC 40 l.138)
- **Dans un hameau**, sauf des vivres au printemps. Dans un village, le MJ peut accepter 1d10 Enc d'autre chose. (MSRC 40 l.136)

#### Vendre › L'offre

| Richesse du lieu | On t'offre |
|---|---|
| 1 | la moitié du prix de base |
| 2 | 20 % de moins |
| 3 | le prix de base |
| 4 | 5 % de plus |
| 5 | 10 % de plus |

(MSRC 40 l.146-152)

**Marchande, si tu veux**, par un Test opposé de Marchandage. Tu peux aussi refuser l'offre. (MSRC 40 l.154)

**Du métal, là où on le travaille** : 10 % de plus. (MSRC 40 l.112)

**S'en débarrasser.** La moitié du prix de base, sans chercher, dans un lieu de « Commerce ». (MSRC 40 l.156)

#### Vendre › Suivre une rumeur

1. **Dans une auberge**, Test de Ragot (−10). (MSRC 40 l.176)
2. **Réussi** : le MJ choisit un lieu au hasard, puis lance sur la table. (MSRC 40 l.176)
3. **Vends là-bas la bonne marchandise** : autant que tu veux, au double du prix de base. (MSRC 40 l.176)

Table : MSRC 40 l.276-295

#### Marchandises › Prix de base

| CO pour 10 Enc | Print. | Été | Aut. | Hiver |
|---|---|---|---|---|
| Armement | 12 | 10 | 8 | 10 |
| Bois | 3 | 1,5 | 2 | 3,5 |
| Laine | 1 | 1,5 | 2 | 3 |
| Métal | 8 | 8 | 8 | 8 |
| Produits de luxe | 50 | 50 | 50 | 50 |
| Vivres | 1 | 0,5 | 0,25 | 0,5 |

(MSRC 40 l.82-87, MSRC 40 l.89)

#### Marchandises › Prix de base des denrées de Tilée

Agrumes, olives et poisson salé peuvent remplacer les vivres, et la pierre le métal, là où un bien est disponible. (AA 22 l.88)

| CO pour 10 Enc | Print. | Été | Aut. | Hiver |
|---|---|---|---|---|
| Agrumes | 3 | 1 | 0,5 | 1 |
| Olives | 3 | 2 | 2 | 3 |
| Pierre | 5 | 5 | 5 | 5 |
| Poisson salé | 0,5 | 0,3 | 0,5 | 1 |

(AA 22 l.92-97)

#### Marchandises › Vin et eau-de-vie

| 1d10 | Qualité | CO pour 10 Enc |
|---|---|---|
| 1 | Médiocre | 0,5 |
| 2–3 | Passable | 1 |
| 4–5 | Moyen | 1,5 |
| 6–7 | Bon | 3 |
| 8–9 | Excellent | 6 |
| 10 | Supérieur | 12 |

(MSRC 40 l.95-102, MSRC 40 l.162)

**Le MJ lance en secret.** Un marchand malhonnête annonce mieux que ce qu'il vend. Test d'Évaluation (+0) pour connaître la vraie qualité, ou (+20) avec 50 ou plus en Résistance à l'alcool. Raté : le MJ te trompe, d'autant plus que tu as raté. (MSRC 40 l.93)

**Une région renommée**, comme Kemperbad : deux lignes plus bas dans la table. (MSRC 40 l.93)

#### Marchandises › Une cargaison au hasard

| 1d100 | Print. | Été | Aut. | Hiver |
|---|---|---|---|---|
| Vivres | 01–09 | 01–19 | 01–35 | 01–19 |
| Armement | 10–15 | 20–23 | 36–40 | 20–23 |
| Produits de luxe | 16–20 | 24–29 | 41–44 | 24–29 |
| Métal | 21–30 | 30–39 | 45–60 | 30–44 |
| Bois | 31–55 | 40–74 | 61–80 | 45–60 |
| Vin, eau-de-vie | 56–75 | 75–85 | 81–95 | 61–95 |
| Laine | 76–00 | 86–00 | 96–00 | 96–00 |

(MSRC 40 l.71-76)

#### Marchandises › Ce que vend chaque lieu du Reikland

| Lieu | Taille | Rich. | Produits |
|---|---|---|---|
| Altdorf | 4 | 5 | Commerce |
| Ardlich | 2 | 2 | Vivres, Laine |
| Auerswald | 3 | 3 | Commerce, Métal |
| Aussen | 1 | 1 | Subsistance |
| Autler | 2 | 2 | Bois, Vivres |
| Barfsheim | 1 | 1 | Subsistance |
| Berghof | 1 | 2 | Vivres |
| Blutroch | = | – | – |
| Bögenhafen | 3 | 3 | Commerce, Vin, Bois |
| Brandenburg | 1 | 3 | Vin, Eau-de-vie, Vivres |
| Braunwurt | 1 | 1 | Produits de luxe (Textiles) |
| Buchedorf | 2 | 2 | Vivres, Laine |
| Bundesmarkt | 2 | 1 | Vivres |
| Château Grauenburg | 2 | 4 | – |
| Château Reikguard | 3 | 4 | – |
| Diesdorf | 2 | 2 | Vivres |
| Dorchen | 2 | 2 | Vivres |
| Dresschler | 1 | 2 | Vivres, Laine |
| Dunkelburg | 3 | 2 | Vivres, Laine |
| Eilhart | 3 | 3 | Vivres, Vin |
| Finsterbad | 2 | 3 | Vivres, Vin, Laine |
| Flussberg | 1 | 2 | Vivres |
| Frederheim | 2 | 1 | Vivres, Laine |
| Furtild | 1 | 1 | Subsistance |
| Geissbach | 1 | 2 | Vivres |
| Geldrecht | 1 | 1 | Bois, Vivres |
| Gemusenbad | 1 | 1 | Subsistance |
| Gladisch | 1 | 1 | Laine |
| Gluckshalt | 1 | 2 | Vivres |
| Grossbad | 1 | 2 | Vivres |
| Grubevon | 1 | 2 | Vivres |
| Grünburg | 3 | 2 | Commerce |
| Hahnbrandt | 2 | 3 | Armement, Métal |
| Halheim | 1 | 1 | Subsistance |
| Harke | 1 | 1 | Subsistance |
| Hartsklein | 1 | 1 | Produits de luxe (Poterie) |
| Heiligen | 1 | 2 | Vivres |
| Herzhald | 2 | 2 | Bois |
| Hochloff | 1 | 2 | Vivres |
| Hornlach | 2 | 2 | Bois, Vivres |
| Hugeldal | 2 | 3 | Métal |
| Jungbach | 2 | 3 | Eau-de-vie, Vin |
| Kaldach | 1 | 1 | Subsistance |
| Kemperbad | 3 | 4 | Armement, Commerce, Métal, Vin, Eau-de-vie |
| Kleindorf | 1 | 1 | Vivres |
| Koch | 2 | 2 | Armement, Vivres, Métal |
| Merretheim | 1 | 1 | Subsistance |
| Messingen | 2 | 3 | Vivres, Armement, Métal |
| Misthausen | 1 | 1 | Subsistance |
| Naffdorf | 1 | 1 | Subsistance |
| Ostwald | 1 | 3 | Eau-de-vie, Vin |
| Pfeiffer | 1 | 1 | Subsistance |
| Rechtlich | 1 | 1 | Subsistance |
| Rottefach | 2 | 2 | Vivres, Vin |
| Ruhfurt | 1 | 2 | Vivres |
| Schattental | 1 | 2 | Vivres |
| Schlafebild | 1 | 1 | Vivres, Vin |
| Silberwurt | 2 | 2 | Vivres, Laine |
| Sprinthof | 1 | 2 | Vivres, Produits de luxe (Fromage) |
| Steche | 1 | 2 | Vivres, Laine |
| Steindorf | 1 | 1 | Subsistance |
| Stockhausen | 2 | 3 | Eau-de-vie, Vin, Laine |
| Teufelfeuer | 1 | 1 | Subsistance |
| Ubersreik | 3 | 4 | Armement, Commerce, Métal |
| Walfen | = | 2 | Briques, Vivres |
| Weissbruck | 2 | 2 | Commerce, Produits de luxe |
| Wittgendorf | 2 | 1 | Subsistance |
| Wörlitz | 2 | 2 | Vivres |
| Wurfel | 1 | 2 | Vivres |

(MSRC 40 l.180-211, MSRC 40 l.213-240, MSRC 40 l.244-251, MSRC 40 l.255-263)

### Preuves

Ces règles s'appliquent principalement dans le contexte du **voyage en barge sur le Reikland** (Mort sur le Reik). Elles sont une extension optionnelle du commerce LDB pour les **cargaisons en gros**, pas pour les achats d'équipement courant.

> ⚠️ Les contrats de transport sont inaccessibles à l'aventurier classique (réservés aux marchands de talent, plaideurs, noblesse). L'or issu de ces échanges peut être exempté de la règle *Argent à gaspiller* (LDB 23 p.195) à la discrétion du MJ (MSRC 40 l.9) ; cette règle est la règle optionnelle `argent-a-gaspiller`, désactivée par défaut.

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

Test opposé de **Marchandage** vs. le vendeur, facultatif (« les Personnages peuvent négocier le prix », MSRC 40 l.124) : ±10 %, « jusqu'à 20 % si le Personnage possède le Talent Négociateur », procédure renvoyée à « la page 291 du livre de règles WFJDR » (MSRC 40 l.124) = LDB 59 l.43. Règle effective : celle du Marchandage d'objet, cumul de Négociateur compris (arbitrage #2547, 2026-10-09, voir [Marchandage](#marchandage--test-opposé-réductions-négociateur)) — ±10 %, +10 % au Succès Stupéfiant, +10 % avec Négociateur.

**Compétence Marchandage d'un marchand classique** : 32–50 (lancer 2d10+30 ou choisir).

**Achat partiel** (< 10 PE refusé) : le prix de base par 10 PE est augmenté de **+10 %** pour compenser (MSRC 40 l.128). Ordre de composition : la base est majorée, puis le prix est négocié (`(1 + 10 %) × (1 + variation du Marchandage)`, `prixDuLotDeCargaison`).

### Vente de la cargaison

**Demande** :
- Hameaux : pas de demande en général, sauf vivres au printemps (jusqu'à d10 PE d'autres biens à la discrétion du MJ).
- Un emplacement **ne demande pas** ce qu'il produit lui-même (exception : vin/eau-de-vie Supérieur → toujours d10 PE d'acheteurs).
- Interdiction de vendre à l'emplacement d'achat (attendre 1 semaine minimum, ou se déplacer).

**Chance de trouver un acheteur** : Taille × 10, +30 si l'emplacement a Commerce en Produits. Lancer 1d100 ≤ résultat → acheteur trouvé. Si raté : au choix, proposer la moitié de la cargaison et relancer (MSRC 40 l.142).

**Offre de l'acheteur (Mise à prix)** selon la Richesse de l'emplacement :

| Richesse | Offre par rapport au prix de base |
|---|---|
| 1 — Pauvre | 50 % du prix de base |
| 2 — Moyen | −20 % |
| 3 — Animé | Prix de base |
| 4 — Prospère | +5 % |
| 5 — Florissant | +10 % |

La colonne « Description » est décalée d’un rang dans la table de Mise à prix (MSRC 40 l.146-152), et l’exemple de Kemperbad (Prospère, indice 4, +5 %, MSRC 40 l.170) confirme la lecture par indice avec les libellés de la table d’Indice de richesse (MSRC 40 l.51-59). [#1664](https://github.com/MyEdO/game/issues/1664)

Puis Test opposé de **Marchandage**, facultatif (MSRC 40 l.154), pour ajuster (comme à l'achat : ±10 %, +10 % au Succès Stupéfiant, +10 % avec Négociateur).

**Renoncer à la vente** : au prix proposé, avec ou sans Marchandage, les Personnages concluent ou renoncent (MSRC 40 l.154).

**Vente d'urgence** (cargaison invendable, lieu Commerce) : toujours possible pour **½ prix de base**.

### Rumeurs commerciales

Test de **Ragot Complexe (−10)** dans une auberge → lancer d100 sur l'Index géographique pour un emplacement → lancer sur le Tableau des rumeurs. Si la marchandise correspond à la rumeur, vendre **au double du prix de base** à cet emplacement.

---

## Mercenaires — paie au Statut et paie double du danger

### Règle

#### Engager quelqu'un › La paie

**N'importe quelle Carrière**, avec l'accord du MJ. Il peut monter ou baisser le prix. (LDB 75 l.5)

| Pour | Tu paies |
|---|---|
| Un travail rapide | Son Statut : 3 pistoles, à Argent 3 |
| Une journée | 3 fois son Statut |
| Une semaine | 24 fois son Statut |

(LDB 75 l.5, LDB 75 l.17-22)

**Le travail devient dangereux ?** Il veut le double, sauf si tu réussis un Test de Commandement. (LDB 75 l.7)

#### Engager quelqu'un › Quelques prix

| Qui | Travail rapide | Journée | Semaine |
|---|---|---|---|
| Guide local | 5 sc | 15 sc | 10/– |
| Porteur | 1/– | 3/– | 1 CO 4/– |
| Scribe | 2/– | 6/– | 2 CO 8/– |
| Juriste | 3/– | 9/– | 3 CO 12/– |
| Mercenaire expérimenté | 3/– | 9/– | 3 CO 12/– |
| Docteur en médecine | 5/– | 15/– | 5 CO |

(LDB 75 l.15-22)

- **Guide local** : il travaille seul sans Test de Commandement. (LDB 75 l.17)
- **Porteur** : il porte 10 Points d'Encombrement. (LDB 75 l.21)
- **Scribe** : il traduit aussi une ou deux langues courantes. (LDB 75 l.22)
- **Juriste** : 2 à 4 pistoles pour un document simple. (LDB 75 l.18)
- **Mercenaire expérimenté** : il veut une part du butin, au lieu du double en cas de danger. (LDB 75 l.20)
- **Docteur** : 4 à 6 pistoles la visite simple. (LDB 75 l.19)

### Preuves

On peut engager un Mercenaire de n'importe quelle Carrière, avec l'accord du MJ. Il est payé un montant égal à son Statut pour un travail rapide, ou le triple pour une journée complète ; le MJ peut augmenter ou réduire ce montant (`LDB 75 l.5`). Un travail qui devient dangereux double la paie, à moins de réussir un Test de Commandement (`LDB 75 l.7`). La table « Exemples de Mercenaires » donne des coûts à la tâche, à la journée et à la semaine (`LDB 75 l.15-22`) : la semaine y vaut 24 fois le Statut.

> « ils sont rémunérés à un montant égal à leur Statut pour un travail rapide, ou le triple pour une journée complète de travail. » — LDB 75 l.5

> « Si le travail à accomplir s'avère soudain dangereux, les Mercenaires s'attendront au double du salaire normal, à moins que vous ne réussissiez un Test de Commandement. » — LDB 75 l.7

**Lecture du jeu.** Un membre engagé à gages coûte à sa compagnie, sans lui, 24 fois son Statut par semaine, la première semaine payée d'avance à l'embauche. Impayé, il part avec sa bourse. La part que le MJ règle est la règle optionnelle `gages-taux-pct`, 100 % par défaut. L'équipement qu'il apporte peut se payer une fois, à l'embauche, à la part que fixe `gages-equipement-pct`, 0 % par défaut (valeur maison, #7875). Une rencontre marquée dangereuse par son auteur fait tester le Commandement du meneur à son ouverture ; l'échec double la paie de la semaine (arbitrage du 2026-12-01, #5222).

**Écart de la table.** La table suit le barème sur cinq lignes. Le Docteur en médecine fait exception : 5/– × 24 = 6 CO, quand la table dit 5 CO (`LDB 75 l.15-22`). Le barème suit le texte.

**Omission documentée.** Le Mercenaire expérimenté « Demande un partage du butin au lieu d'une indemnité pour le danger » (`LDB 75 l.20`). Cette remarque d'un exemple de la table ne s'implémente pas : aucun partage du butin n'est modélisé.

**Sources RAW** : `LDB 75 l.5`, `l.7`, `l.15-22`. En 5e : [`../5e/avancement.md`](../5e/avancement.md#hirelings--paie).

**Voir aussi** : Hommes de main → [`avancement.md`](avancement.md#hommes-de-main--la-moitié-des-px-de-leur-joueur) ; où en trouver un → [Taverne engendrée](#taverne-engendrée-tav) ; engager l'expert que l'on connaît → [`activites.md`](activites.md#consulter-un-expert).

**Implémente :** [État calculé](../implemente.generated.md#4eeconomiemercenaires-paie-au-statut-et-paie-double-du-danger)

---

## Mercenaires — Test de Commandement pour fuir

### Règle

#### Engager quelqu'un › Le commander

**Test de Commandement** s'il doit faire seul une tâche complexe, ou s'il a une bonne raison de fuir. (LDB 75 l.7)

#### Engager quelqu'un › Son profil

**Par niveau de sa Carrière** : 5 Augmentations dans chaque Caractéristique et chaque Compétence de Carrière, et 1 Talent. Plus fort que cela, il coûte plus cher. (LDB 75 l.7)

### Preuves

Les Tests de Commandement peuvent aussi être requis quand les Mercenaires sont assignés à des tâches autonomes complexes, ou quand ils ont une bonne raison de fuir une rencontre. Le profil rapide d'un Mercenaire ajoute 5 Augmentations à chaque Caractéristique et Compétence de Carrière par niveau, et 1 Talent par niveau (`LDB 75 l.7`).

> « Les Tests de Commandement peuvent aussi être requis quand les Mercenaires sont assignés à des tâches autonomes complexes ou s'ils ont une bonne raison de fuir une rencontre. » — LDB 75 l.7

**Sources RAW** : `LDB 75 l.7`.

**Implémente :** [État calculé](../implemente.generated.md#4eeconomiemercenaires-test-de-commandement-pour-fuir)

---

## Mercenaires — Activité confiée ou aidée

### Règle

#### Le déroulé › Confier une Activité

**Un mercenaire peut t'aider à faire une Activité, ou la faire pour toi**, contre paiement. Même pendant que tu es en pleine aventure. (HOW 02 l.17)

- **Le trouver** : il est toujours libre, sauf s'il est déjà pris. S'il te fait confiance, il peut demander moins. (HOW 02 l.17)
- **Certains préfèrent** un service ou un objet à l'argent. (HOW 02 l.17)

| Spécialiste | Activité | Ce que change son aide |
|---|---|---|
| **Espion** | *Observer une cible*, *Dernières nouvelles* | Accessible (+20) au lieu d'Intermédiaire (+0). Tu dois l'accompagner. Ou il la fait seul |
| **Maître des bonnes manières** | *Réputation* | Moitié prix, et +10 au Test. Sur un Échec Stupéfiant, il prend ses distances |
| **Pisteuse** | *Entraînement* en Pistage ou en Chevaucher | Le prix ordinaire, ou un service |

(HOW 09 l.7, HOW 14 l.7, HOW 18 l.7)

### Preuves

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

> « Liriwen can be hired to either help with the **Study a Mark** or **The Latest News** Endeavours (WFRP, page 201), or carry them out on the Characters' behalf. Having him assist changes them from a **Challenging (+0)** to an **Average (+20)** Test but requires the employing Character to accompany him. » — HOW 09 l.7

> « Henrietta can be hired for etiquette training, assisting in the **Reputation** Endeavour. Doing so reduces the cost of the Endeavour to half the Character's maximum Earning income and changes the Career Skill Test from **Challenging (+0)** to **Easy (+10)**. Scoring an Astounding Failure, however, makes Henrietta try to distance herself from the Character. » — HOW 14 l.7

**Sources RAW** : `HOW 02 l.17-21`, `HOW 05 l.5-7`, `HOW 09 l.5-11`, `HOW 14 l.5-13`, `HOW 18 l.5-7`.

**Voir aussi** : *Réputation*, *Observer une cible*, *Dernières nouvelles* → LDB 23 ; paie au Statut → [Mercenaires — paie au Statut et paie double du danger](#mercenaires--paie-au-statut-et-paie-double-du-danger).

**Implémente :** [État calculé](../implemente.generated.md#4eeconomiemercenaires-activite-confiee-ou-aidee)

---

## Mercenaires — Conscience professionnelle

Tout employé engagé peut tirer au d100 sa façon de travailler (`AA 74 l.186-206`). Une mine tire la même table pour son personnel (`Salzenmund 65 l.72`), une Entreprise pour ses salariés (`ADE3 06 l.42`).

> « Faites un jet dans le tableau Conscience professionnelle pour voir comment le mercenaire aborde son métier. » — AA 74 l.192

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

**Lecture du jeu.** La règle optionnelle `conscience-professionnelle`, allumée par défaut, la tire à l'embauche d'un membre à gages, au recrutement d'une compagnie que mène l'ordinateur, à l'ouverture d'un travail payé à l'interlude, Activité menée ou aide, et pour chaque employé d'une mine ou d'une Entreprise. Ce que change chaque rangée est en donnée, au champ `conscience` de la table. Le tirage est au MJ, puisque la table étoffe un PNJ (`AA 74 l.5`) dont il donne ou non des indices (`AA 74 l.97`) : lui seul voit le dé, la rangée au journal, l'état de l'établissement et la fiche de l'employé ; sans MJ à la table, le dé tombe en silence, et le joueur apprend le caractère à ce qu'il fait (maison). L'avance de la première semaine et le prix d'un travail à l'interlude sont convenus avant le tirage : aucune rangée ne les change (maison). Un combattant la tire une seule fois et la garde quand il change d'employeur (maison). Une compagnie que mène l'ordinateur ne verse pas de gages : son premier membre la mène et ne tire rien, chaque recrue suivante tire la sienne, sauf les créatures sans carrière ni règles de Personnage (maison) ; seuls la paie et la rancune au renvoi y restent sans effet. Un membre détaché d'une autre compagnie du groupe ne tire rien. À l'employé d'un établissement, bâcler vaut ne rien rapporter et n'aider personne : le tire-au-flanc se met au travail sur un ordre de son patron, un Test de Commandement Difficile sur place, qui vaut jusqu'à la clôture de l'interlude ; le distrait et celui qui s'arrête travaillent tant que leur patron est là (maison). Un contremaître tient les mineurs au travail (`Salzenmund 65 l.77`). Une Entreprise ne verse pas de gages : le prix de son niveau les couvre (`ADE3 06 l.24`), et la paie que change une Conscience n'y pèse pas (maison). Les gens d'un Gang, les chevaliers, les prêtres, les voisins et les serfs ne sont pas des salariés et ne tirent rien (maison).

**Hors de cette table.** L'équipage d'un navire suit son propre système de solde et de moral (`MDG 71-77`).

**Sources RAW** : `AA 74 l.186-206`, `Salzenmund 65 l.72-77`, `ADE3 06 l.24, l.42`.

**Voir aussi** : personnel de la mine → [`mine.md`](mine.md#personnel-de-la-mine-staff) ; paie au Statut → [Mercenaires — paie au Statut et paie double du danger](#mercenaires--paie-au-statut-et-paie-double-du-danger).

**Implémente :** [État calculé](../implemente.generated.md#4eeconomiemercenaires-conscience-professionnelle)

---

## Taverne engendrée (TAV)

### Règle

#### Tirer un établissement › Les étapes du tirage

1. **Son rang** : Bronze pour les pauvres, Argent pour les artisans et les voyageurs, Or pour les riches. (TAV 04 l.7)
2. **Le personnel, la carte et les lits.** (TAV 10 l.5)
3. **Son allure**, et une particularité si tu veux. (TAV 07 l.5, TAV 08 l.5)
4. **Les places, les jeux et le spectacle**, puis les clients. (TAV 20 l.13, TAV 21 l.5)

#### Tirer un établissement › Son rang

| 2d10 | En ville | À la campagne |
|---|---|---|
| 2–12 | Bronze | Bronze |
| 13–15 | Argent | Bronze |
| 16–17 | Argent | Argent |
| 18–19 | Or | Argent |
| 20 | Or | Or |

(TAV 04 l.15-21)

**Un relais de diligences** est presque toujours d'Argent. Un village a une ou deux maisons de Bronze. (TAV 04 l.9, TAV 04 l.11)

#### Tirer un établissement › Son nom

Table : effectTables/taverne-nom

#### Tirer un établissement › Le personnel

**Lance 1d10 par colonne**, ici et pour la carte et les lits. (TAV 10 l.5)

| 1d10 | Bronze | Argent | Or |
|---|---|---|---|
| 1 | Patron seul | Au plus juste | Normal |
| 2 | Patron seul | Normal | Normal |
| 3–5 | Au plus juste | Normal | Normal |
| 6–7 | Normal | Normal | Bon |
| 8 | Normal | Bon | Bon |
| 9–10 | Normal | Bon | Excellent |

(TAV 10 l.13-24, TAV 10 l.28-39, TAV 10 l.43-54)

- **Patron seul** : c'est chez lui, parfois sans licence. (TAV 11 l.5)
- **Au plus juste** : un mauvais patron et quelques domestiques. Sans cuisinier, la nourriture est mauvaise. (TAV 11 l.7)
- **Normal** : un patron, des domestiques, un portier, et un cuisinier si on mange. (TAV 11 l.9)
- **Bon, Excellent** : les mêmes en mieux. L'excellent a aussi des artistes, un chasseur de rats et des cochers. (TAV 11 l.11, TAV 11 l.13)
- **Un relais de diligences** a aussi des palefreniers. (TAV 11 l.15)

#### Tirer un établissement › Les boissons servies

**Lance 1d10**, selon le rang : (TAV 10 l.5)

| 1d10 | Bronze |
|---|---|
| 1 | Petite bière, mauvaise |
| 2 | Petite bière |
| 3 | Bière, mauvaise |
| 4–5 | Bière |
| 6 | Petite bière, bière |
| 7 | Bière, bière forte |
| 8 | Bière, bière forte, tord-boyaux |
| 9 | Bière, tord-boyaux, vin |
| 10 | Bière, bière forte, tord-boyaux, vin |

(TAV 10 l.13-24)

| 1d10 | Argent |
|---|---|
| 1–2 | Bière |
| 3–4 | Bière, bière forte |
| 5 | Bière, bière forte, tord-boyaux |
| 6 | Bière, bière forte, vin |
| 7 | Bière, bière naine, bière forte, tord-boyaux, vin |
| 8–9 | Bière, bière forte, eau-de-vie, vin |
| 10 | Bière, bière naine, bière forte, eau-de-vie, vin, bon vin |

(TAV 10 l.28-39)

| 1d10 | Or |
|---|---|
| 1 | Bière, bière forte, eau-de-vie, vin |
| 2–3 | Les mêmes, et du bon vin |
| 4 | Les mêmes, bon vin et bière naine |
| 5 | Bière, bière forte, eau-de-vie, bon vin, excellente eau-de-vie |
| 6 | Les mêmes que 5, et de la bière naine |
| 7 | Bière, bière forte, eau-de-vie, bon vin, vin légendaire |
| 8–9 | Les mêmes que 5, et du vin légendaire |
| 10 | Bière, bière naine, eau-de-vie, bon vin, excellente eau-de-vie, vin légendaire |

(TAV 10 l.43-54)

#### Tirer un établissement › Les plats servis

| 1d10 | Bronze | Argent | Or |
|---|---|---|---|
| 1 | Rien | Un en-cas | Un en-cas |
| 2 | Rien | Ragoût | Repas |
| 3 | Un en-cas, mauvais | Plat simple, mauvais | Carte |
| 4 | Un en-cas | Plat simple, et relance | Carte |
| 5 | Un en-cas, et relance | Plat simple | Carte |
| 6 | Ragoût, mauvais | Repas, mauvais | Belle carte |
| 7 | Ragoût | Repas | Belle carte |
| 8 | Ragoût, et relance | Repas, et relance | Belle carte |
| 9 | Plat simple, mauvais | Carte | Grande carte |
| 10 | Plat simple | Carte | Grande carte |

(TAV 10 l.13-24, TAV 10 l.28-39, TAV 10 l.43-54)

#### Tirer un établissement › Les lits

Le nombre de lits du dortoir, puis le nombre de chambres. +3 au dé pour un relais de diligences : (TAV 18 l.9, TAV 18 l.13, TAV 18 l.19)

| 1d10 | Bronze |
|---|---|
| 1–4 | Rien |
| 5 | Dortoir de 12, mauvais |
| 6 | Dortoir de 12 |
| 7 | Dortoir de 18, mauvais |
| 8 | Dortoir de 18 |
| 9 | Dortoir de 12 et 2 chambres, mauvais |
| 10 | Dortoir de 12, 2 chambres |

(TAV 10 l.13-24)

| 1d10 | Argent |
|---|---|
| 1 | Rien |
| 2 | Dortoir de 12 |
| 3 | Dortoir de 18 |
| 4 | Dortoir de 12, 2 chambres |
| 5 | Dortoir de 12, 6 chambres |
| 6 | Dortoir de 12, 2 chambres, 2 grandes |
| 7 | Dortoir de 12, 6 chambres, 4 grandes |
| 8 | 6 chambres, 2 grandes |
| 9 | 8 chambres, 4 grandes |
| 10 | 8 chambres, 4 grandes, 2 belles |

(TAV 10 l.28-39)

| 1d10 | Or |
|---|---|
| 1–2 | Rien |
| 3 | 6 chambres, 2 grandes |
| 4 | 8 chambres, 4 grandes |
| 5 | 8 chambres, 4 grandes, 2 belles |
| 6–8 | 6 belles chambres |
| 9–10 | 12 belles chambres |

(TAV 10 l.43-54)

#### Tirer un établissement › Son allure

**Lance 1d10**, 5 de plus pour l'Argent, 10 de plus pour l'Or. (TAV 07 l.5)

| 1d10 | Allure |
|---|---|
| 1–3 | **Bouge infâme.** Sol de boue et de paille moisie, fumée, trous de rats, meubles cassés |
| 4–5 | **Pauvre mais digne.** Joncs frais, pots vidés chaque soir, quelques images pieuses |
| 6 | **Très pieuse.** Versets gravés aux poutres et symboles d'un dieu partout |
| 7 ou 14 | **Militaire ou navale.** Armes, uniformes et souvenirs de pays lointains |
| 8 ou 13 | **Excentrique.** Murs penchés, couleurs criardes, meubles dépareillés |
| 9–12 | **La taverne ordinaire.** Rez-de-chaussée en pierre, comptoir large, bon feu, cave fraîche |
| 15 | **Pavillon de chasse.** Arbalètes et têtes d'animaux, même en pleine ville |
| 16 | **Tape-à-l'œil.** Dalles, tapisseries, lustres et dorures |
| 17 | **Au nom d'un protecteur.** Ses armes et son portrait sont partout |
| 18–20 | **Splendide.** Chêne sculpté, étains gravés, vitraux, grands tableaux |

(TAV 07 l.9-20)

#### Tirer un établissement › Une particularité

**Si tu veux : lance 2d10**, 5 de plus pour l'Argent, 10 de plus pour l'Or. Le MJ écarte ce qui ne va pas au lieu. (TAV 08 l.5, TAV 08 l.7)

| 2d10 | Particularité |
|---|---|
| 2 | **Des riches s'encanaillent.** Tire les clients avec 9 de plus |
| 3 | **Réunion politique secrète**, dans une salle à part |
| 4 | **École du soir.** Des amateurs y enseignent leur savoir |
| 5 | **Saccagée** par une bagarre. Peu de stock, un patron inquiet |
| 6 | **Des dettes.** Racket ou impôts : prix montés, jusqu'à 25 % |
| 7 | **Meilleure que prévu.** Un rang de plus pour la carte |
| 8 | **Clients louches.** Tire trois clients criminels |
| 9 | **Un sanctuaire**, souvent à Sigmar |
| 10 | **Tournoi de dés ou de cartes.** 2d10 clients de plus, mises doublées |
| 11–12 | **Presque à sec.** Il reste 2d10 pintes, peut-être coupées d'eau |
| 13 | **Boycottée.** Personne d'autre que vous, et on vous le reprochera |
| 14 | **Provocateurs.** Trois hommes payés par un rival gâchent la soirée |
| 15 | **Personnel absent.** Il compte comme au plus juste |
| 16 | **Un espion** parmi les clients |
| 17 | **Une mascotte étrange**, à qui on passe tout |
| 18 | **Quelque chose d'étrange.** Tire sur la table suivante |
| 19 | **Rien à manger** |
| 20 | **Nourriture mauvaise**, cachée sous les épices. Test de Perception (Goût) (+40) pour le sentir |
| 21 | **Des rats dans les murs** |
| 22 | **Patron superstitieux.** Il chasse qui tente le sort |
| 23 | **Liste noire.** On y entre vite |
| 24 | **Moins bonne que prévu.** Un rang de moins pour la carte |
| 25 | **Prix cassés.** Tout à moitié prix |
| 26 | **Un club** se réunit chaque semaine |
| 27 | **Trésors piégés.** Test d'Escamotage (+0) pour les prendre, ou une aiguille : Test de Résistance (−20), sinon un État Empoisonné, et un de plus par DR d'échec |
| 28 | **Tournoi d'Alvatafl.** 2d10 clients de plus, 3 CO la partie |
| 29 | **Personnel incapable** |
| 30 | **Qui les a laissés entrer ?** Tire un client avec 1d10 |

(TAV 08 l.11-38)

#### Tirer un établissement › Quelque chose d'étrange

| 2d10 | Étrangeté |
|---|---|
| 2 | **Un Ogre**, client, garde du corps ou portier |
| 3 | **Deux à quatre Elfes**, consternés par l'endroit |
| 4 | **Une chambre hantée.** 3 % de chances par nuit que le Fantôme attaque, pendant 1d10 Rounds |
| 5 | **Un patron fanatique**, parfois d'un culte interdit |
| 6 | **Des combats clandestins**, à la cave |
| 7 | **Une sorcière** parmi les clients. Focalisation et Langue (Magick) à 35 + 4d10. Ragot (+0) |
| 8 | **Une chambre maudite.** Y dormir : Test de Calme (+0), ou tu perds tes points de Chance jusqu'à la fin de la séance |
| 9 | **Un mutant**, client ou employé, pas encore perdu |
| 10 | **Des Rats géants** à la cave. Acculés, ils mordent |
| 11 | **Trois à six Nains.** Pour leur plaire, réussis quatre Tests de Résistance à l'alcool de suite |
| 12 | **Un malade contagieux.** *Peste Noire* ou *Vérole Urticante*, par exemple |
| 13 | **Moisissure bleue** sous un lit |
| 14 | **Moisissure jaune** à la cave. Test de Discrétion (−10) pour ne pas la déranger |
| 15 | **Une Araignée géante**, de *Taille (Petite)*, au grenier |
| 16 | **Un objet magique**, gardé ou oublié dans un coin |
| 17 | **Un éclat de malepierre** |
| 18 | **Une caisse de liqueur de rêves** |
| 19 | **1d10 Snotlings** à la cave. Ils volent la nuit |
| 20 | **Un Vampire** parmi les clients |

(TAV 09 l.7-25)

**Une moisissure dérangée** lâche un nuage de 5 mètres pendant 1d10 Rounds. Test de Résistance Accessible (+20) à chaque Round, ou un État, et un de plus par DR d'échec : Empoisonné pour la bleue, Aveuglé pour la jaune. La jaune coûte aussi 1 Blessure par Round. (TAV 09 l.18, TAV 09 l.19)

**Le Vampire** a une chance sur deux de boire un dormeur dans la nuit : Test opposé de Discrétion contre Perception. S'il gagne, 1d10 Blessures et un État Exténué, sans réveiller la victime. (TAV 09 l.25)

#### La salle › Les places

**Lance 1d10 par colonne**, ici, pour les jeux et pour le spectacle. Un banc se partage avec des inconnus. Une table a quatre places, six en se serrant. (TAV 20 l.13, TAV 19 l.13, TAV 19 l.17)

| 1d10 | Bronze | Argent | Or |
|---|---|---|---|
| 1 | 1d10 tabourets | 6 tabourets, 4 tables | 8 tables |
| 2 | 1d10 tabourets | 6 tabourets, 6 tables | 8 tables |
| 3 | 1d10 tabourets, et relance | 6 tabourets, 8 tables | 10 tables |
| 4 | 2 bancs | 8 tables | 10 tables |
| 5 | 2 bancs, et relance | 10 tables | 12 tables |
| 6 | 2 tables | 12 tables | 12 tables |
| 7 | 2 tables, et relance | 6 tables, 2 alcôves | 8 tables, 4 alcôves |
| 8 | 4 tables | 8 tables, 4 alcôves | 8 tables, 4 alcôves |
| 9 | 4 tables, 1 alcôve | 10 tables, 2 alcôves | 12 tables, 6 alcôves |
| 10 | 4 tables, 2 alcôves | 10 tables, 4 alcôves | 12 tables, 6 alcôves |

(TAV 20 l.13-24, TAV 20 l.28-39, TAV 20 l.43-54)

**Une alcôve** cache : −1 DR aux Tests d'Escamotage et de Perception contre ceux qui y sont. (TAV 19 l.21)

#### La salle › Les jeux

| 1d10 | Bronze | Argent | Or |
|---|---|---|---|
| 1 | Aucun | Aucun | Mal vus |
| 2 | La Bête parmi les Tailleurs | Pierres | Mal vus |
| 3 | Pierres | Moulins | Aucun |
| 4 | Moulins | Impératrice écarlate | Moulins |
| 5 | Impératrice écarlate | Cerevis | Impératrice écarlate |
| 6 | Impératrice écarlate | Al-zahr | Cerevis |
| 7 | Al-zahr | Dominos | Boules |
| 8 | Dominos | Fléchettes | Alvatafl |
| 9 | Fléchettes | Alvatafl | Alvatafl |
| 10 | Alvatafl | Boules | Alvatafl |

(TAV 20 l.13-24, TAV 20 l.28-39, TAV 20 l.43-54)

- **La mise** : 3 sous en Bronze, 2 pistoles en Argent, 1 CO en Or. Pour une autre mise, un Test de Charme ou de Marchandage. (TAV 24 l.7)
- **Trouver un adversaire** : un Test de Charme, avec la difficulté du Ragot de ce client. (TAV 24 l.5)
- **Là où c'est mal vu**, le personnel fait un Test de Perception tous les 10 Rounds, puis te demande d'arrêter ou de sortir. (TAV 24 l.13)

#### La salle › Un jeu en quelques Tests

| Jeu | Le Test | Qui gagne |
|---|---|---|
| Al-zahr | Aucun. Le premier choisit un nombre de 7 à 15, puis chacun lance 2 dés | Le premier à faire ce nombre, ou 20 |
| Alvatafl | Intelligence ou Savoir (Guerre) (+0), à chaque tour | 10 DR en tout, ou un Critique |
| Bras de fer | Force (+0), opposé et étendu | 10 DR |
| Bête parmi les Tailleurs | 3 fois CT (+20) | Tes DR sont les quilles tombées, sur 16 |
| Boules | 3 fois CT ou Projectiles (Lancer) (+0) | Le plus de DR |
| Dominos | Pari (+20), opposé | Le plus de DR |
| Fléchettes | 3 fois CT ou Projectiles (Lancer) (+0) par Round | 501 points : un Test réussi vaut le nombre du dé |
| Impératrice écarlate | Pari (+20) | Le plus de DR. À égalité, remise ou abandon |
| Moulins | Intelligence (+40), opposé et étendu, à deux | 9 DR |
| Pierres | Intelligence (+20), opposé et étendu, de deux à quatre | 10 DR |

(TAV 24 l.21, TAV 24 l.25, TAV 24 l.29, TAV 24 l.33, TAV 24 l.37, TAV 24 l.45, TAV 24 l.49, TAV 24 l.53, TAV 24 l.57, TAV 24 l.61)

**Cerevis**, le jeu à boire : à chaque tour, un seul dé pour Pari et Initiative (+20). (TAV 24 l.41)

- **Le plus bas en Pari** prend un hibou. (TAV 24 l.41)
- **Le plus bas en Initiative** a oublié les mots du jeu, et boit une pinte. (TAV 24 l.41)
- **Une pinte** efface aussi un hibou. À la fin, le moins de hiboux gagne. (TAV 24 l.41)

#### La salle › Le spectacle

| 1d10 | Bronze | Argent | Or |
|---|---|---|---|
| 1 | Aucun | Aucun | Aucun |
| 2 | Aucun | Combats de coqs | Aucun |
| 3 | Combats de rats | Comiques | Aucun |
| 4 | Combats de coqs | Conteur | Aucun |
| 5 | Combats d'ours | Musique, mauvaise | Grands artistes |
| 6 | Comiques, mauvais | Musique | Grands artistes |
| 7 | Comiques | Bonne musique | Grands artistes |
| 8 | Conteur | Troupe d'amateurs | Grands artistes |
| 9 | Musique, mauvaise | Troupe d'amateurs | Un carnaval |
| 10 | Musique | Grands artistes | Un carnaval |

(TAV 20 l.13-24, TAV 20 l.28-39, TAV 20 l.43-54)

**Tous les soirs** en Argent et en Or. En Bronze, souvent le soir de Festag. (TAV 25 l.7)

### Preuves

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

**Jeux** (`TAV 24 l.5-61`). La mise ordinaire est de 3 sc au rang Bronze, 2/– au rang Argent, 1 CO au rang Or (`TAV 24 l.7`) ; elle vaut pour tout jeu, et un Personnage peut jouer pour le plaisir. L'égalité à l'Impératrice écarlate appelle une nouvelle mise ou l'abandon (`NADJ 68 l.7`). Les règles de TAV sont abrégées et renvoient à *Nuits agitées & dures journées* pour les règles complètes (`TAV 24 l.9`), que le jeu applique (`NADJ 55 l.3-9, NADJ 56 l.3-10, NADJ 57 l.3-7, NADJ 58 l.3-18, NADJ 59 l.3-13, NADJ 60 l.3-19, NADJ 61 l.3-9, NADJ 62 l.3-9, NADJ 63 l.3-7, NADJ 64 l.3-7, NADJ 65 l.3-9, NADJ 66 l.3-7, NADJ 67 l.3-7, NADJ 68 l.3-9, NADJ 69 l.3-7`). Un établissement qui voit les jeux d'un mauvais œil fait cesser la partie ou sortir les joueurs.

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

> « For this reason, when generating an inn, it is necessary to decide whether it is a Gold Tier venue catering to the well-to-do and found in a wealthy district of town, a Silver Tier venue catering to professional people, scholars, and respectable bohemian types, or a Brass Tier venue catering to the poor and located in one of the sprawling rookeries. » — TAV 04 l.7

> « Large towns and cities have a population large enough to support several Gold and Silver Tier venues, and scores of Brass Tier dives. Smaller towns may lack a high-class venue but are still home to several Silver and Brass Tier places. Villages tend to be home to one or two Brass Tier venues. » — TAV 04 l.9

> « Coaching inns are different and are almost all treated as Silver Tier places. They are used by a wide variety of travellers, so those who are used to more sumptuous venues must put up with relative hardship, whilst those used to the rambunctiousness and cheap prices of an inner-city dive may balk at the cost of the fare and face the marked distaste of staff and patrons if they become drunk and disorderly. » — TAV 04 l.11

| 2d10 | Urban Location | Rural Location | TAV 04 l.15 |
|---|---|---|---|
| 2–12 | Brass | Brass | TAV 04 l.17 |
| 13–15 | Silver | Brass | TAV 04 l.18 |
| 16–17 | Silver | Silver | TAV 04 l.19 |
| 18–19 | Gold | Silver | TAV 04 l.20 |
| 20 | Gold | Gold | TAV 04 l.21 |

> « A distinctive name attached to a distinctive image is a useful advertisement in the Empire, as a largely illiterate populace may misidentify a tavern that lacks a gaudy sign. Most Brass and Silver Tier inns, catering to the uneducated in an often-crowded marketplace, go to great lengths to think up a grandiose name and eye-catching sign. Gold Tier places, quite happy to alienate the hoi polloi, often forego a sign in favour of neatly lettered text, and adopt names associated with stately grandeur rather than a memorable image. » — TAV 05 l.5

> « Gold Tier venues may adopt a plain but stately name, reassuring their clientele that they will be taken seriously and treated with dignified good grace. » — TAV 05 l.9

> « Taverns with quirky names tend to try to live up to their sense of personality through odd décor and regular entertainment. They are usually Silver Tier venues with a sense of fun but may turn out to be rather more serious places beyond the easy-going first impression. » — TAV 05 l.15

> « These taverns seek to appeal to members of a particular profession, species, minority group, or religious persuasion. They choose a name to imply what sort of people they welcome, and what sort of people might want to drink elsewhere. » — TAV 05 l.21

> « Astrological symbols are a common feature of tavern names, including the signs of the Zodiac, one or other of the moons, the sun, the planets, and the twin-tailed comet. » — TAV 05 l.27

> « If you are looking for a brief description of the tavern, roll 1d10 and refer to the table below. If the tavern is a Silver Tier location, add 5 to the roll. If it is a Gold Tier location, add 10 to the roll. » — TAV 07 l.5

| 1–3 | **Dreadful Dive.** Dank, cramped, and squalid. The floor is beaten mud covered in mouldy straw, the walls and fittings are filthy, the air mostly smoke, and where there are windows they are cracked and filthy. Puddles of ale, blood, or worse lie on the floor and the walls are full of rat holes. The furnishings are in terrible repair, besmirched and rotten. The venue is stiflingly hot and clammy in the summer, and ice cold in the winter. | TAV 07 l.9 |
|---|---|---|
| 4–5 | **Genteel Poverty.** Whilst this tavern is clearly poor, it is lovingly looked after. Reeds on the floor are freshly laid each Festag morning. The chamber pots and spitoons are cleaned every night, and possets of Tarrabeth are hung on the walls to dispel bad odours. A few cheap but tasteful religious icons and artworks adorn the walls. | TAV 07 l.10 |
| 6 | **Conspicuous Piety.** It is difficult to tell if this is a tavern or a shrine with religious icons over the walls. Tracts of scripture are left on the tables, the strictures of gods and sayings of their priests are enscribed into the timbers of the ceiling. In the Empire, most places of this sort appeal to Sigmarites, with hammers, comets, portraits of emperors past and present. Ulrican taverns may be decorated with axes, wolf pelts, and the heads of Orcs. Morrite venues place skulls in convenient alcoves and are decorated with bunches of raven feathers. | TAV 07 l.11 |
| 7 | **Military or Naval Theme.** The owners of this venue are keen to come off as patriotic or adventurous, and decorate the walls with military regalia and weaponry, or artefacts from sailing vessels and far off lands. The tavern has the feel of an antiques store with all the regalia and brick-a-brack on show, and it isn’t the most comfortable of venues, though among the trash are conversation pieces of geniune historical interest. | TAV 07 l.12 |
| 8 | **Conspicuously Eccentric.** This tavern appeals to those with a taste for novelty. The walls are sturdy, but lean as precariously as a Tilean tower. Artwork with a scholarly or humourous theme adorns the walls, depicting scenes from history or folklore. The furniture is a motley collection of mismatched pieces, much of which is second hand, and the walls of the venue are plastered in an eccentric paint scheme incorporating eye-catching patterns. | TAV 07 l.13 |
| 9–12 | **Professional Pub.** A typical tavern of the Old World. The ground floor is of stone and the bar is roomy, with pine furniture. The floors are wooden boards. Upper stories are half timber. Beer and wine is stored in a cool, mostly dry cellar. A few pieces of artwork or religious symbols decorate the walls. The mullion windows are protected from the weather by shutters. A roaring fire is lit in chilly weather, and candles or lanterns illuminate the rooms. | TAV 07 l.14 |
| 13 | **Conspicuously Eccentric.** As per result 8. | TAV 07 l.15 |
| 14 | **Military or Naval Theme.** As per result 7. | TAV 07 l.16 |
| 15 | **Hunting Theme.** The tavern gives the impression of being a rural hunting lodge, even if it is in an inappropriate location such as the middle of a city. The walls will be hung with antique crossbows and long rifles, nestled together with the trophy heads of various prized game animals, exotic beasts, and Orcs and Goblins. | TAV 07 l.17 |
| 16 | **Pretentious Palace.** Money does not always buy good taste. The tavern is rather overdone in its attempts to impress, with decor that might not be out of place in a Bretonnian castle, foppish merchant residence, or Dwarf treasury. Flagstones cover the floors, and most of the walls as well. Furnishings are outsized and garishly upholstered, and the rooms bedecked in extravagances such as tapestries, chandliers, and swathes of gold paint. | TAV 07 l.18 |
| 17 | **Pandering to a Patron.** Someone has invested a lot of time and money into this place, and they are keen to let everyone who visits know about it. Whilst the tavern is well appointed, clean, and welcoming, it is rather upfront in regard as to who its patron is. Their heraldry hangs from the walls as banners, shields, or tapestries, and may well be inscribed on tankards and beermats. Their portrait may be found on the walls of the bar, bedrooms, or even the privy. The patron will probably be a local aristocrat of note, but may be a guild or a coaching house. | TAV 07 l.19 |
| 18–20 | **Splendid Venue.** The tavern has had a lot of money spent on making it a truely sumptuous place. The floors are covered in finely pointed flagstones swept morning and night. The furniture is finely crafted from oak and hardwoods. The tankards are of fine pewter, embossed with the name and crest of the establishment. Windows are wrought from coloured patterned glass, and protected by shutters. Massive landscape paintings adorn the walls, depicting famous landmarks and scenes from history and legend. | TAV 07 l.20 |

> « As an option, the GM may decide to generate a quirk, something out of the ordinary. To work out a quirk, roll 2d10. If the tavern is a Silver Tier location, add 5 to the roll. If it is a Gold Tier location, add 10 to the roll. » — TAV 08 l.5

> « The GM should consider whether the quirk applies to the tavern — many of these quirks could have game-changing consequences, would not be suitable for isolated coaching inns, or may make the Characters' stay here a little too distracting — so they should be handled with care and used with discretion. » — TAV 08 l.7

| 2 | **Wealthy Customers Slumming It.** Roll 2d10 on the Customer Table and add 9 to the roll. If this results in a criminal or exotic customer, roll 2d10 on the respective table and add 9. | TAV 08 l.11 |
|---|---|---|
| 3 | **Revolutionary Forum.** A clandestine political rally is being held in the tavern. This is organised by a group such as the Brustellites of Altdorf, or the New Millennialists of Middenheim. The rally will be held in a private room and is initially quiet but grows rowdy as time passes. If the Characters investigate, they may be taken in as converts to the cause or be suspected of spying for the authorities. | TAV 08 l.12 |
| 4 | **Hedge School.** The tavern is host to several amateur scholars and tradesmen who are willing to spend evenings teaching skills and knowledge to the local community. This has a clear prosocial aspect and is generally to the benefit of participants. However, it may also indicate insularity, in that the local community wants to inculcate particular values in its members and avoid sharing wider knowledge and beliefs. | TAV 08 l.13 |
| 5 | **Destruction.** The tavern is recovering after recent riotous behaviour. Many of the tables and bar stools have been smashed and much of the stock has been stolen or ruined. The staff are worried that the landlord won’t be able to pay them. The landlord is worried that he will soon be out of business. | TAV 08 l.14 |
| 6 | **Dues to Pay.** A protection racket is putting the squeeze on the landlord, or he is behind on his taxes. Prices are inflated by up to 25% to ensure the gang boss, or the exciseman, gets his cut. | TAV 08 l.15 |
| 7 | **Surprisingly Good Fare.** The tavern may treat itself as one Tier higher for the purposes of determining what sort of food and drink is available. | TAV 08 l.16 |
| 8 | **Shifty Customers.** This tavern is a haven to the underworld. Roll three times on the Criminal Customer Table. | TAV 08 l.17 |
| 9 | **Shrine.** There is a shrine to one of the gods at the tavern. It may be a small vestibule built into an outside wall or a discrete room used by staff and travellers. The shrine is most likely dedicated to Sigmar, but may be to Ulric (in the north), Taal (in the wilds), Rhya (in the countryside), or Ranald (if the clientele includes thieves). Regular visitors to the tavern will tend to abide by the strictures associated with the god, even if they are not priests themselves. | TAV 08 l.18 |
| 10 | **Dicing or Card Game Tournament.** Tonight the tavern will be playing host to a regular gaming event. This will likely be Al-zahr or Scarlet Empress. There will be 2d10 extra customers present to take part in the games, and the usual stakes will be doubled. | TAV 08 l.19 |
| 11–12 | **Low on Stock.** Due to a missed delivery, or bad batch of brew, the Landlord is down to his last 2d10 pints of ale. He may be honest about the shortfall, or watering down the remaining drink in the hope that no one will notice. | TAV 08 l.20 |
| 13 | **Boycott.** The Characters may be surprised to find that they are the only people patronising the tavern. The landlord has done something to offend the locals, such as holding unpopular religious or political opinions. The tavern staff will be happy to wait on the Characters, but if the Characters stay at the tavern, they may find themselves judged guilty by association. | TAV 08 l.21 |
| 14 | **Provocateurs.** A group of three young men are trying to make life very hard for the staff of the tavern. They demand immediate service, then complain about it once it is offered. They talk loudly and charmlessly to other customers but take offence at the slightest insult. They sing loud and tuneless ditties. Their behaviour is extremely off-putting but stops short of any bannable offence. In fact, they have been paid by the proprietor of a rival tavern to make coming here a miserable experience. | TAV 08 l.22 |
| 15 | **Short-Staffed.** Several staff are currently ill or away without leave. The tavern counts as having a Skeleton Staff. | TAV 08 l.23 |
| 16 | **Secret Agent.** One of the customers is a spy. They may be employed by a local authority to keep an ear out for news of revolution or criminal activity, or by a foreign power to learn of interesting local developments. | TAV 08 l.24 |
| 17 | **Unusual Pet.** The tavern keeps an unusual aniumal as a mascot, such as Beaky the Pelican at the Pelican’s Perch in Marienburg. The owners and regulars will indulge this creature and put up with it upsetting drinks or stealing food, but stangers may find it an unwelcome annoyance. | TAV 08 l.25 |
| 18 | **Exotic Quirk.** Something uncanny, fantastical, or monstrous. Roll again on the Exotic Quirk Table. | TAV 08 l.26 |
| 19 | **No Food.** The landlord is waiting on supplies and desperately apologising to disappointed customers. | TAV 08 l.27 |
| 20–21 | **Poor Quality Food.** Whilst the food served here may usually be decent, or even fine, the landlord has saved money on some Poor Quality ingredients. Customers eating the food will notice it is spiced with more salt, pepper, and herbs than usual on an Easy (+40) Perception (Taste) Test. | TAV 08 l.28 |
| 21 | **Rats in the Walls.** The tavern is suffering from a serious rat infestation. They may spoil food and disturb the rest of sleepers by scampering about after dark. The landlord may be trying to keep the fact of the infestation a secret, but will be desperate to secure the services of a good Rat Catcher. | TAV 08 l.29 |
| 22 | **Superstitious Landlord.** The landlord has a pronounced superstition, maybe because of their Dooming (they may not abide the sound of a drum), a religious belief (they might not tolerate rudeness towards Dwarfs), or something picked up from life at sea (they may hate whistling unless there is no wind). They will take umbrage at any customer they regard as tempting fate, and will ban repeat offenders. | TAV 08 l.30 |
| 23 | **You’re Barred!** The landlord keeps a strict blacklist of banned customers and is quick to add to it in the case of rude or troublesome people. | TAV 08 l.31 |
| 24 | **Surprisingly Poor Fare.** The tavern may treat itself as one Tier lower for the purposes of determining what sort of food and drink is available. | TAV 08 l.32 |
| 25 | **Special Offers.** To drum up some extra custom and get the tavern’s name spread about, the landlord is offering some amazing cut-price deals. Drinks and fare are currently half their normal price. | TAV 08 l.33 |
| 26 | **Esoteric Club.** Once a week, a group with a specific and narrow field of interest meets at the tavern to discuss developments in their field. This may be the academic study of magical innovation, an obscure religious belief, an interest in the history of a foreign nation or monstrous species, the latest discoveries from Lustria, or a similar niche interest. Whilst not unpleasant, these folk will quickly become irritated by anyone who distracts them from their discussion. | TAV 08 l.34 |
| 27 | **Trapped Treasures.** The owner of the tavern has gone to great expense to ensure that the walls are hung with expensive artworks and silver decorations. Anticipating that a thief will one day help themselves to these prizes, he has secreted poisoned needles behind some of the mountings. A character taking a trapped piece from the wall must pass a Challenging (+0) Sleight of Hand Test or be stabbed by a needle, and must pass a Hard (–20) Endurance Test or gain 1 Poisoned Condition, plus a further 1 Poisoned Condition per –SL. | TAV 08 l.35 |
| 28 | **Alvatafl Tournament.** Tonight, the tavern will be playing host to a regular gaming event. This will likely be Alvatafl. There will be 2d10 extra customers present to take part in the games. Stakes begin at 3 GC per game. | TAV 08 l.36 |
| 29 | **Unsuitable Staff.** Whether a result of incompetence or poor morale, the staff seemed comically unsuited to their jobs. The cook fries lobster and boils venison, the servants swear like sailors, the doorman is craven and puny, and the proprietor seems permanently on the verge of a nervous breakdown. | TAV 08 l.37 |
| 30 | **Who Let Them In?** Rough folk who look most out of place. Roll 1d10 on the Customer Table. If this results in a criminal or exotic customer, roll 2d10 on the respective table. These folk may have a reasonable excuse for being here, or they may have simply wandered in whilst the doorman was dozing. | TAV 08 l.38 |

| 2 | **Ogre.** There is an Ogre at the tavern. He may be a guest, journeying the land in the hope of finding employment as a mercenary. If there is an important guest at the tavern, they may have employed the Ogre as a bodyguard. On occasion, a wealthy landlord may even keep an Ogre on as a Doorman, although this is a risky proposition as Ogres are not subtle in their understanding of the finer principles of enforcement, cost a fortune in fresh meat by way of payment, often abandon their posts without warning due to a fit of wanderlust, and may kill and eat another guest. | TAV 09 l.7 |
|---|---|---|
| 3 | **Elf Guests.** A group of two to four Elves. These will most likely be High Elf envoys on a trade mission or matter of political importance. Even if they are at a high class establishment, they will be dismayed at the crudeness and grime of a Human tavern, as well as the lack of sophistication to the fare and entertainment therein. They will be behave with an attitude of benign patronage, or extreme condescension, to any Humans they interact with. The Elves will be pleased to move on as soon as they can, probably to the relief of everyone else in the tavern. | TAV 09 l.8 |
| 4 | **Haunted.** One of the bedrooms is haunted by a Ghost. Mostly it is restful, but there is a 3% chance on any given night that it manifests and attacks a guest. These attacks last 1d10 Rounds, after which the Ghost becomes docile. | TAV 09 l.9 |
| 5 | **Unconventional Beliefs.** Landlord holds extreme religious views and only employs people who do not offend them. Most likely they are a strict Sigmarite with a prejudice against Ulricans but may be a strict Ulrican with a dislike of Sigmarites. They may hold sympathies with a fanatical or heretical sect, or even worship a proscribed deity. | TAV 09 l.10 |
| 6 | **Pit Fight.** The tavern may be the venue for a clandestine pit fight. If so, this will hidden in the bowels of the cellars, or in a suitably private outbuilding. The contestants may be Human, but could include captured Goblins, Giant Spiders, Beastmen, or other creatures. | TAV 09 l.11 |
| 7 | **Unlicensed Magic User.** One of the tavern’s customers is a Witch. Their abilities are left to the GM, but they should at least have the Channelling and Language (Magick) skills of 35+4d10, 4 Petty Spells, and 4 Spells from the Lore of Witchcraft. Challenging (+0) Gossip (see Quality of Gossip on page 18). | TAV 09 l.12 |
| 8 | **Hex.** One of the bedrooms carries the germ of a curse. Maybe there is an unquiet spirit here, or a previous occupant offended the Spites. Should anyone spend the night here, they must take a Challenging (+0) Cool Test. Those that fail suffer horrifying nightmares and lose all remaining Fortune points for the remainder of the session. | TAV 09 l.13 |
| 9 | **Altered Punter.** One of the customers or members of staff at the tavern harbours a mutation. Whilst they haven’t yet fallen to Chaos, they are on a path to corruption. | TAV 09 l.14 |
| 10 | **Giant Rats.** The cellar is infested with Giant Rats. Whilst they shy away from contact with Characters, they defend themselves if cornered and may transmit Ratte Fever. | TAV 09 l.15 |
| 11 | **Dwarf Guests.** A group of three to six Dwarfs. They may be labourers on a local building site (Brass Tier), Engineers planning a new project (Silver Tier), or Merchants looking to set up a new trade route (Gold Tier). For the most part, they will keep to themselves, but anyone who impresses them (usually through demonstrating the ability to pass four consecutive Consome Alcohol Tests) will be treated with gruff but sincere respect. | TAV 09 l.16 |
| 12 | **Plague Carrier.** One of the guests carries the Black Plague, Itching Pox, or similar contagious disease. Whilst this person may not currently be exhibiting symptoms, they could still pass the illness on to anyone they come into contact with. | TAV 09 l.17 |
| 13 | **Blue Mould.** A patch of Blue Mould is growing underneath one of the beds in the tavern. It will be triggered if the bed is shifted or rocked violently. If triggered, the mould releases a cloud of spores for 5 yards around the bed. The cloud lasts for 1d10 Rounds. Characters in the area must pass an Average (+20) Endurance Test or gain 1 Poisoned Condition, plus a further 1 Poisoned Condition per –SL. | TAV 09 l.18 |
| 14 | **Yellow Mould.** A patch of Yellow Mould is growing in a forgotten part of the cellars. Characters who enter the area can avoid triggering the mould on a Difficult (–10) Stealth Test. If triggered, the mould releases a cloud of spores for 5 yards to either side of the patch. The cloud lasts for 1d10 Rounds. Characters in the area must pass an Average (+20) Endurance Test or gain 1 Blinded condition, plus a further 1 Blinded condition per –SL. Also, all Characters receive 1 Wound for every Round spent in the cloud. | TAV 09 l.19 |
| 15 | **Giant Spider.** The attic is home to a Giant Spider. It crept in as a tiny juvenile but has grown on a steady diet of rats, birds, and beetles. It is now Size Small and getting hungrier. Should anyone come up, it will attack them. | TAV 09 l.20 |
| 16 | **Magic Artefact.** The tavern is home to a magical item of some sort. This may be a possession of a member of staff who understands its properties and guards it jealously, or it may lie neglected amongst a jumble of mundane tools and cutlery, or even used as a wall decoration. | TAV 09 l.21 |
| 17 | **Warpstone.** A shard of warpstone has been left on the grounds of the tavern by a previous visitor, either stashed by someone planning to return for it or left as a deliberate corrupting influence. | TAV 09 l.22 |
| 18 | **Cache of Dreamwine.** Among the bottles in the wine cellar is a crate of unmarked bottles, containing a thick, dark wine. This is Dreamwine, which can have catastrophic effects on regular drinkers. See Altdorf: Crown of the Empire or Winds of Magic for more details. | TAV 09 l.23 |
| 19 | **Snotlings.** A band of 1d10 Snotlings have infested a neglected corner of the cellars. They are terrified of the Humans that occasionally come here to leave or retrieve barrels of ale and have so far hidden successfully. At night, they creep out to steal food and shiny items from the kitchen and common room, and the smell of their ordure permeates the establishment. If they are confronted, they cannot be reasoned with and fight for their lives. | TAV 09 l.24 |
| 20 | **Vampire.** One of the guests at the tavern is secretly a Vampire. It may be travelling alone, or in the company of three Human servants. It may display a clue as to its nature, such as avoiding proximity to a religous symbol, being inactive during the hours of daylight, and refusing to eat food or drink wine. During the night, there is a 50% chance that the Vampire will attempt to drink the blood of another guest. It will attempt to prey upon a sleeping guest by making an Opposed Stealth/Percepetion Test. If this is passed, the Vampire drinks the sleeper’s blood, inflicting 1d10 Wounds in the process. The victim is not woken, but will feel weak in the morning, with bruised and broken skin at the site of the bite and a Fatigued Condition. If the victim wakes, they will suffer a Surprised Condition, and the Vampire will attempt to place them in a grapple. If the Vampire succeeds in grappling them in the initial Round of combat, it will bite them and drain blood as described before they can raise the alarm. The Vampire will then attempt to escape or disable its victim through the use of magic. If the Vampire is confident that it can get away with its blood drinking, it will not necessarily kill its victim, but will have no qualms about doing so if it feels it is likely to meet stiff resistance. If things start to go against the Vampire, it will attempt to flee, and any Human servants accompanying the Vampire will fight to the death in order to protect the creature and ensure its escape. | TAV 09 l.25 |

> « **Key to Drinks:** A (Ale), DA (Dwarf Ale), SB (Small Beer), SA (Strong Ale), ES (Excellent Spirits), FW (Fine Wine), LW (Legendary Wine), RS (Rough Spirits), S (Spirits), W (Wine). » — TAV 10 l.7

> « **Key to Board:** CR (Common Room), FR (Fine Room), L (Large Room), R (Room) » — TAV 10 l.9

| d10 | Staff | Drinks | Fare | Board | TAV 10 l.13 |
|---|---|---|---|---|---|
| 1 | Landlord | Small Beer (Poor) | None | None | TAV 10 l.15 |
| 2 | Landlord | Small Beer | None | None | TAV 10 l.16 |
| 3 | Skeleton Staff | Ale (Poor) | Snacks (Poor) | None | TAV 10 l.17 |
| 4 | Skeleton Staff | Ale | Snacks | None | TAV 10 l.18 |
| 5 | Skeleton Staff | Ale | Snacks and roll again | CR (12) (Poor) | TAV 10 l.19 |
| 6 | Adequate Staff | Small Beer, Ale | Stew (Poor) | CR (12) | TAV 10 l.20 |
| 7 | Adequate Staff | Ale, Strong Ale | Stew | CR (18) (Poor) | TAV 10 l.21 |
| 8 | Adequate Staff | A, SA, RS | Stew and roll again | CR (18) | TAV 10 l.22 |
| 9 | Adequate Staff | A, RS, W | Simple Meal (Poor) | CR (12), R (2) (Poor) | TAV 10 l.23 |
| 10 | Adequate Staff | A, SA, RS, W | Simple Meal | CR (12), R (2) | TAV 10 l.24 |

| d10 | Staff | Drinks | Fare | Board | TAV 10 l.28 |
|---|---|---|---|---|---|
| 1 | Skeleton Staff | Ale | Snacks | None | TAV 10 l.30 |
| 2 | Adequate Staff | Ale | Stew | CR (12) | TAV 10 l.31 |
| 3 | Adequate Staff | Ale, Strong Ale | Simple Meal (Poor) | CR (18) | TAV 10 l.32 |
| 4 | Adequate Staff | Ale, Strong Ale | Simple Meal and roll again | CR (12), R (2) | TAV 10 l.33 |
| 5 | Adequate Staff | A, SA, RS | Simple Meal | CR (12), R (6) | TAV 10 l.34 |
| 6 | Adequate Staff | A, SA, W | Meal (Poor) | CR (12), R (2), L (2) | TAV 10 l.35 |
| 7 | Adequate Staff | A, DA, SA, RS, W | Meal | CR (12), R (6), L (4) | TAV 10 l.36 |
| 8 | Quality Staff | A, SA, S, W | Meal and roll again | R (6), L (2) | TAV 10 l.37 |
| 9 | Quality Staff | A, SA, S, W | Menu | R (8), L (4) | TAV 10 l.38 |
| 10 | Quality Staff | A, DA, SA, S, W, FW | Menu | R (8), L (4), FR (2) | TAV 10 l.39 |

| d10 | Staff | Drinks | Fare | Board | TAV 10 l.43 |
|---|---|---|---|---|---|
| 1 | Adequate Staff | A, SA, S, W | Snacks | None | TAV 10 l.45 |
| 2 | Adequate Staff | A, SA, S, W, FW | Meal | None | TAV 10 l.46 |
| 3 | Adequate Staff | A, SA, S, W, FW | Menu | R (6), L (2) | TAV 10 l.47 |
| 4 | Adequate Staff | A, DA, SA, S, W, FW | Menu | R (8), L (4) | TAV 10 l.48 |
| 5 | Adequate Staff | A, SA, S, FW, ES | Menu | R (8), L (4), FR (2) | TAV 10 l.49 |
| 6 | Quality Staff | A, DA, SA, S, FW, ES | Fine Menu | FR (6) | TAV 10 l.50 |
| 7 | Quality Staff | A, SA, S, FW, LW | Fine Menu | FR (6) | TAV 10 l.51 |
| 8 | Quality Staff | A, SA, S, FW, ES, LW | Fine Menu | FR (6) | TAV 10 l.52 |
| 9 | Excellent Staff | A, SA, S, FW, ES, LW | Lavish Menu | FR (12) | TAV 10 l.53 |
| 10 | Excellent Staff | A, DA, S, FW, ES, LW | Lavish Menu | FR (12) | TAV 10 l.54 |

> « **Landlord** – The poor landlord is the only member of staff. The tavern is likely to be his own residence, with a spare room converted to a tap room. The place may not even have a licence and if so, its existence is a secret amongst locals. If this is the case, strangers may not be welcome. Such places are not likely to offer board beyond a common room, or food other than snacks. » — TAV 11 l.5

> « **Skeleton Staff** – The staff consists of a Poor Landlord and just enough Menials to manage the bar and keep the rooms. If food is available at the inn, the lack of a Chef means that it will be of poor quality even if it would normally be normal or fine quality. » — TAV 11 l.7

> « **Adequate Staff** – The staff consists of a Landlord, enough Servants to manage the bar and clean the venue, a Doorman, and a Chef if the venue serves food. » — TAV 11 l.9

> « **Quality Staff** – The staff consists of a Quality Landlord, enough Servants to manage the bar and clean the venue, at least one Quality Doorman, and at least one Quality Chef if the venue serves food. » — TAV 11 l.11

> « **Excellent Staff** – The staff consists of an Excellent Landlord, more than enough Servants to manage the bar and clean the venue, at least one Excellent Doorman, and several Excellent Chefs if the venue serves food. The inn's staff may also include a Groundsman, Entertainers, Stevedores, Coachmen, and a full-time Rat Catcher. » — TAV 11 l.13

> « If the venue is a coaching inn and has anything other than a Skeleton Staff the staff will also include ostlers to care for horses and clean the stables. » — TAV 11 l.15

> « Seeing as it may cause complications to the running of a venue, and that large staffs may lead to the generation of many NPCs, the result of Adequate Staff may be treated as the default result for a typical tavern of any given Tier. » — TAV 11 l.19

> « All coaching inns provide rooms for guests, and many taverns in towns and cities also provide facilities for overnight stays. » — TAV 18 l.5

> « Propped up against the bar, stools are beloved of the tavern's regular customers who know the landlord and bar staff on first-name terms. » — TAV 19 l.9

> « Benches are long trestle tables with a wooden pew to either side. It is generally considered that patrons of a bar will share a bench, even if they are strangers, so Characters occupying a bench may find it difficult to get much privacy. » — TAV 19 l.13

> « A small round table that can comfortably seat four guests but could accommodate six at a squeeze. It is generally considered polite not to sit at a table if there is someone already sat there. » — TAV 19 l.17

> « A private area of the tavern in which a single table is separated from the surrounding bar by curtains or screens. It is considered impolite to disturb other guests who have occupied a booth, and Characters who occupy one can be assured of reasonable privacy. Sleight of Hand or Perception Tests made against those occupying a booth suffer from –1 SL. » — TAV 19 l.21

| d10 | Capacity | Games | Entertainment | TAV 20 l.13 |
|---|---|---|---|---|
| 1 | 1d10 Stools | None | None | TAV 20 l.15 |
| 2 | 1d10 Stools | Beast Among the Tailors | None | TAV 20 l.16 |
| 3 | 1d10 Stools and roll again | Stones | Rat baits | TAV 20 l.17 |
| 4 | 2 Benches | Mühlen | Cock fights | TAV 20 l.18 |
| 5 | 2 Benches and roll again | Scarlet Empress | Bear baits | TAV 20 l.19 |
| 6 | 2 Tables | Scarlet Empress | Comic skits (poor) | TAV 20 l.20 |
| 7 | 2 Tables and roll again | Al-zahr | Comic skits | TAV 20 l.21 |
| 8 | 4 Tables | Dominos | Storytelling | TAV 20 l.22 |
| 9 | 4 Tables, 1 Booth | Darts | Folk music sessions (poor) | TAV 20 l.23 |
| 10 | 4 Tables, 2 Booths | Alvatafl | Folk music sessions | TAV 20 l.24 |

| d10 | Capacity | Games | Entertainment | TAV 20 l.28 |
|---|---|---|---|---|
| 1 | 6 Stools, 4 Tables | None | None | TAV 20 l.30 |
| 2 | 6 Stools, 6 Tables | Stones | Cock Fights | TAV 20 l.31 |
| 3 | 6 Stools, 8 Tables | Mühlen | Comic skits | TAV 20 l.32 |
| 4 | 8 Tables | Scarlet Empress | Storytelling | TAV 20 l.33 |
| 5 | 10 Tables | Cerevis | Folk music sessions (poor) | TAV 20 l.34 |
| 6 | 12 Tables | Al-zahr | Folk music sessions | TAV 20 l.35 |
| 7 | 6 Tables, 2 Booths | Dominos | Folk music sessions (quality) | TAV 20 l.36 |
| 8 | 8 Tables, 4 Booths | Darts | Mummers | TAV 20 l.37 |
| 9 | 10 Tables, 2 Booths | Alvatafl | Mummers | TAV 20 l.38 |
| 10 | 10 Tables, 4 Booths | Bowls | Class act (music or drama) | TAV 20 l.39 |

| d10 | Capacity | Games | Entertainment | TAV 20 l.43 |
|---|---|---|---|---|
| 1 | 8 Tables | Discouraged | None | TAV 20 l.45 |
| 2 | 8 Tables | Discouraged | None | TAV 20 l.46 |
| 3 | 10 Tables | None | None | TAV 20 l.47 |
| 4 | 10 Tables | Mühlen | None | TAV 20 l.48 |
| 5 | 12 Tables | Scarlet Empress | Class act (music or drama) | TAV 20 l.49 |
| 6 | 12 Tables | Cerevis | Class act (music or drama) | TAV 20 l.50 |
| 7 | 8 Tables, 4 Booths | Bowls | Class act (music or drama) | TAV 20 l.51 |
| 8 | 8 Tables, 4 Booths | Alvatafl | Class act (music or drama) | TAV 20 l.52 |
| 9 | 12 Tables, 6 Booths | Alvatafl | Class act (carnival) | TAV 20 l.53 |
| 10 | 12 Tables, 6 Booths | Alvatafl | Class act (carnival) | TAV 20 l.54 |

> « Many taverns keep the equipment needed to run a certain game on the premises. The GM should decide if any of the customers in the taproom are looking for a game or would be willing to play if asked. An unwilling customer might be willing to play a game if a Character asks them and passes a Charm Test (use the difficulty modifier to Gossip Tests for the purposes of Charm Tests). » — TAV 24 l.5

> « Not only does this tavern not provide any equipment for games, but the landlord actively discourages competition. They may regard games as too déclassé for their establishment, too likely to result in brawls, or a form of immoral behaviour in and of themselves. If customers insist on playing a game, members of staff in the same room may take a Perception Test every 10 Rounds to spot them and will ask gamers to either desist or leave once they are spotted. » — TAV 24 l.13

> « There are no special facilities at the tavern for games, but if customers bring their own, the bar staff probably won't object. » — TAV 24 l.17

> « Entertainment covers acts and distractions that are paid for by the owners of the venue. These entertainments may be performed in the public areas of the tavern (in which case customers will not be expected to pay extra as the landlord hopes the acts will drum up extra custom), or in a private room or cellar (in which case tickets will be sold to cover costs and raise extra cash). » — TAV 25 l.5

> « Poorer taverns may only have entertainment at particular times – it is common for inns to make an effort to provide their customers with a distraction on Festag evenings. Silver and Gold Tier venues tend to make their entertainments available every evening, or even on-demand should a wealthy client desire it. » — TAV 25 l.7

> « Clowning and jesting, often involving good-natured mockery of local politics and patrons of the bar. In the case of poor-quality skits, the performer may be crushingly unfunny, or their mockery might not be good-natured. Brass Tier taverns may place down a crate as a stage so that anyone who fancies telling a few jokes can have a go, though venues may have a dedicated stage or function room and facilitate troupes of clowns or satirical puppet shows. » — TAV 25 l.15

> « Regular folk music is usually provided by a few local amateur musicians who provide a session in return for a few free drinks. They work their way through well-known standards such as *The Reik is Wide* and *Thomas Wanderer*. Poor-quality sessions often devolve into discordant rackets with no two players in the same key, but the better folk sessions are capable of virtuoso flourishes and spirited sing-alongs. » — TAV 25 l.23

**Sources RAW** : `TAV 03 l.3-13`, `TAV 04 l.5-21`, `TAV 05 l.3-79`, `TAV 06 l.5-42`, `TAV 07 l.5-20`, `TAV 08 l.5-38`, `TAV 09 l.5-25`, `TAV 10 l.5-54`, `TAV 11 l.5-19`, `TAV 12 l.5-61`, `TAV 13 l.5-33`, `TAV 14 l.5-47`, `TAV 15 l.5-47`, `TAV 18 l.5-9`, `TAV 19 l.5-21`, `TAV 20 l.11-54`, `TAV 24 l.5-61`, `TAV 25 l.5-31`.

**Implémente :** [État calculé](../implemente.generated.md#4eeconomietaverne-engendree-tav)

---

## Boissons, plats et lits d'une taverne (TAV)

### Règle

#### Boire, manger, dormir › À boire

Un Test de Résistance à l'alcool à chaque verre : (TAV 16 l.17)

| Boisson | Prix | Test |
|---|---|---|
| Petite bière | Pinte, 2 sous | Facile (+40) |
| Bière, cidre, hydromel | Pinte, 3 sous | Accessible (+20) |
| Bière forte | Pinte, 5 sous | Intermédiaire (+0) |
| Bière naine | Pinte, 9 sous | Trois Accessibles (+20) |
| Tord-boyaux | Dose, 2 sous. Bouteille, 1 pistole | Accessible (+20) |
| Eau-de-vie | Dose, 4 sous. Bouteille, 2 pistoles | Accessible (+20) |
| Excellente eau-de-vie | Dose, 8 sous. Bouteille, 4 pistoles | Accessible (+20) |
| Vin | Verre, 4 sous. Bouteille, 1 pistole 4 sous | Accessible (+20) |
| Bon vin | Verre, 8 sous. Bouteille, 2 pistoles 8 sous | Accessible (+20) |
| Vin légendaire | Verre, 4 pistoles au moins. Bouteille, 18 | Accessible (+20) |

(TAV 16 l.15-17, TAV 16 l.23-25, TAV 16 l.31, TAV 16 l.37, TAV 16 l.41, TAV 16 l.47, TAV 16 l.53, TAV 16 l.59-61, TAV 16 l.69-71, TAV 16 l.77)

Une bouteille d'alcool fait 8 doses, une bouteille de vin 5 verres. (TAV 16 l.31, TAV 16 l.37)

#### Boire, manger, dormir › À manger

| Plat | Prix |
|---|---|
| En-cas | = |
| Ragoût ou soupe | 4 sous |
| Plat simple | = |
| Repas | 1 pistole |
| Belle carte, repas de qualité | Le double |
| Grande carte | Le triple |

(TAV 16 l.95, TAV 16 l.105, TAV 16 l.113, TAV 16 l.123, TAV 16 l.133, TAV 16 l.139)

- **Une carte** propose ragoûts, plats simples et repas aux prix normaux. (TAV 16 l.127-129)
- **Vivre d'en-cas** : autant de jours que ton Bonus d'Endurance, puis des Tests contre la faim. Le ragoût, lui, nourrit. (TAV 16 l.89, TAV 16 l.99)

#### Boire, manger, dormir › Dormir

| Lit | Prix par nuit |
|---|---|
| Dortoir | 10 sous par personne |
| Chambre, 2 lits ou un lit double | 10 pistoles |
| Grande chambre, 2 lits de plus | 14 pistoles |
| Belle chambre, meublée, avec une clé | 1 CO |

(TAV 18 l.13-15, TAV 18 l.19-21, TAV 18 l.25-27, TAV 18 l.31)

#### Boire, manger, dormir › Mauvaise qualité

**Moitié prix, mais un risque.** Le MJ lance 1d10 en secret pour chacun. Sur 1, Test contre une maladie : (TAV 17 l.9, TAV 17 l.11, TAV 18 l.35)

- **Mauvais plat, mauvaise boisson** : la *Courante Galopante*. Un Test de Perception ou de Métier (Brasseur ou Cuisinier) Facile (+40) s'en rend compte. (TAV 17 l.9, TAV 17 l.11)
- **Mauvais lit** : la *Vérole Urticante*. (TAV 18 l.35)

### Preuves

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

**En-cas et faim** (`TAV 16 l.89`) : « could do so for a number of days equal to their Toughness Bonus but have to test for Starvation if they persist beyond this time without proper food ». **Lecture du jeu** : passé ce nombre de journées de suite, un en-cas ne couvre plus la journée ; la faim commence, et son premier Test vient après deux jours sans nourriture (`LDB 18 l.340`, [Faim et Soif](traumatisme.md#13-faim-et-soif)). Un en-cas ne lève pas une faim commencée ; un vrai repas ou une ration remet le compte à zéro.

**Mauvaise qualité** (`TAV 17 l.7-11`). Un Test Facile (+40) de Perception (Odorat ou Goût) ou de Métier (Brasseur ou Cuisinier) la remarque. Un mauvais plat coûte la moitié du prix ; le livre ne baisse pas celui d'une mauvaise boisson. Par consommateur, 1d10 en Test secret : sur 1, il teste la contraction de la Courante galopante.

| Couchage, par nuit | Prix | Lits | Source |
|---|---|---|---|
| Chambre commune | 10 sc par personne | un par personne | `TAV 18 l.11-15` |
| Chambre | 10/– | 2 simples ou 1 double | `TAV 18 l.17-21` |
| Grande chambre | 14/– | le double d'une chambre | `TAV 18 l.23-27` |
| Belle chambre | 1 CO | 2 simples ou 1 double | `TAV 18 l.29-31` |

**Mauvais lit** (`TAV 18 l.33-35`) : la moitié du prix ; par dormeur, 1d10 en Test secret : sur 1, il teste la contraction de la Vérole urticante.

**Écart avec le LDB.** Le LDB ne chiffre pas la puissance d'une boisson (`LDB 09 l.473`) : TAV la donne, et sa Difficulté remplace la valeur maison. La grande chambre vaut deux chambres au LDB (`LDB 66 l.28`), 14/– dans une taverne engendrée.

**Valeur maison** : un en-cas fin et un ragoût fin coûtent le double du prix ordinaire, comme les repas du même menu.

> « **Fair Price:** 3d for a pint. » — TAV 16 l.15

> « **Average (+20) Consume Alcohol** Test per pint. » — TAV 16 l.17

> « Three **Average (+20) Consume Alcohol** Tests per pint. » — TAV 16 l.25

> « ***Examples:*** *Albion Uisce, Alte Geheerentode Rum, Echte Brandenburger (the Emperor's favourite brandy)* **Fair Price:** 8d per shot, 4/- for a pint bottle (8 shots). **Average (+20) Consume Alcohol** Test per shot. » — TAV 16 l.31

> « ***Examples:*** *Gewürzstraminek Dessert Wine, Grenzstadter Deep Wine, Pritzstock Riesling, Whistler's Finest Rose Wine* **Fair Price:** 8d per glass, 2/8 per bottle (5 glasses). **Average (+20) Consume Alcohol** Test per glass. » — TAV 16 l.37

> « ***Examples:*** *Dwarf Gragrint, Kislevite Samogon, Orc Bitters* **Fair Price:** 2d per shot, 1/- for a pint bottle (8 shots). **Average (+20) Consume Alcohol** Test per shot. » — TAV 16 l.47

> « ***Examples:*** *Egling Geist, Eilhart Obstler, Oberwil Infusion* **Fair Price:** 4d per shot, 2/- for a pint bottle (8 shots). **Average (+20) Consume Alcohol** Test per shot. » — TAV 16 l.53

> « Watered-down ale is often sold openly in cheap taverns. It may be weak and tasteless, but it is still safer than drinking water. » — TAV 16 l.57

> « **Fair Price:** 2d for a pint. » — TAV 16 l.59

> « **Easy (+40) Consume Alcohol** Test per pint. » — TAV 16 l.61

> « **Fair Price:** 5d for a pint. » — TAV 16 l.69

> « **Challenging (+0) Consume Alcohol** Test per pint. » — TAV 16 l.71

> « ***Examples:*** *Aulenbacher, Gewürzstraminek Hock, Heisenberg Rotwein, Loningbruck Ruby, Wurtbader Weißwein* **Fair Price:** 4d per glass, 1/4 per bottle (5 glasses). **Average (+20) Consume Alcohol** Test per glass. » — TAV 16 l.77

> « Most taverns offer some sort of food to their customers. Tavern meals tend to be hearty but simple and sold at slightly inflated prices. Gold Tier venues make more of an effort and may be compared to restaurants in terms of their quality. Unscrupulous landlords are not concerned about using stale ingredients and unhygienic cooking practices. » — TAV 16 l.81

Fair Price: 2d : `TAV 16 l.95`.

> « Stews and soups are often served at taverns together with hunks of stale bread. They are easy to make and nutritious enough that a Character may subsist on stew and never have to worry about Starvation. » — TAV 16 l.99

Fair Price: 4d : `TAV 16 l.105`.

> « *Bread, chunks of boiled Fleeceback with mashed Turnips, stewed tail of Stolz Fathead with Root Vegetables* **Fair Price:** 10d » — TAV 16 l.113

Fair Price: 1/- : `TAV 16 l.123`.

> « A menu consists of a variety of food, enabling patrons to buy » — TAV 16 l.127

> « either stews, simple meals, or meals at normal prices. » — TAV 16 l.129

> « Prepared by a trained cook, a fine menu consists of fine quality meals at double the normal price. Not only will the food be expertly prepared, but it will be served with side dishes and a sweet dessert. Fine quality snacks and stews will also be available. » — TAV 16 l.133

> « A lavish menu consists of dishes prepared from the finest ingredients and cooked by some of the best chefs in the Empire. This food is excellent but costs three times the usual price. Fine quality snacks and stews will also be available, though the proprietors may expect them to be consumed as part of a meal and may regard a guest who lives on such food as tight-fisted and déclassé. » — TAV 16 l.139

> « Poor meals tend to be the same sort of food as regular meals but may be noticeably stale, made with fewer ingredients, or served undercooked or burned. Bacteria and mould can propagate in such food and make people ill. Poor quality drinks do not tend to harbour infection due to their alcoholic content but may still cause illness due to poisonous chemicals or a nauseating taste. » — TAV 17 l.7

> « A Character may notice that food or drink is of poor quality if they pass an **Easy (+40) Perception (Smell), Perception (Taste), Trade (Brewer),** or **Trade (Cook)** Test. Poor meals cost half the price of a regular meal, but anyone consuming them runs a risk of illness. » — TAV 17 l.9

> « The GM should make a Secret Test, rolling a 1d10 for each Character who consumes poor quality food or drink. On a roll of 1, that Character risks becoming ill and must test for contraction of the Galloping Trots (see **WFRP**, page 187). » — TAV 17 l.11

> « Often known as a bunk room, a common room contains several simple single beds. Sleepers share the room with strangers and there is no hope of privacy. In poorer venues, the only toilet facility may be a shared bucket, but landlords who are wary of letting the room get too noisome may arrange for the bucket to be placed in a closet or small adjoining room. The number in brackets indicates the number of beds in the room. » — TAV 18 l.13

> « A small room with 2 single beds or a double bed. A ceramic container is provided for night soil. In many taverns, the purchaser of the room may be provided with a key, though poor-quality rooms lack such basic security. The number in brackets indicates the number of rooms in the inn. » — TAV 18 l.19

> « As a room, but larger and with an additional 2 single beds or double bed. The number in brackets indicates the number of large rooms in the inn. » — TAV 18 l.25

> « **Fair Price:** 14/- per night per room. » — TAV 18 l.27

**Sources RAW** : `TAV 16 l.5-141`, `TAV 17 l.7-11`, `TAV 18 l.11-35`.

**Implémente :** [État calculé](../implemente.generated.md#4eeconomieboissons-plats-et-lits-d-une-taverne-tav)

---

## Clients d'une taverne et qualité du ragot (TAV)

### Règle

#### La salle › Parler aux clients

**Test de Ragot**, à la difficulté du client. Réussi, il donne quelque chose d'utile : un indice, une nouvelle, une adresse. Raté, un silence, ou une histoire sans fin. (TAV 20 l.5, TAV 20 l.7, TAV 20 l.9)

#### La salle › Les clients

**Lance 2d10**, 5 de plus pour l'Argent, 10 de plus pour l'Or. Le MJ choisit s'il y a foule : d'un quart des places à toutes. (TAV 21 l.5)

| 2d10 | Clients | Ragot |
|---|---|---|
| 2 | Une famille pauvre et inquiète | −20 |
| 3 | Trois vieux musiciens | +20 |
| 4 | Quatre révoltés, qui parlent politique | +40 si tu approuves, sinon −20 |
| 5 | Quatre anciens grincheux | −30 |
| 6 | Trois jeunes ouvriers, bruyants | +40 |
| 7 | Quatre petits joueurs, Pari à 25 + 3d10. 20 % de chances d'un tricheur | +20 |
| 8 ou 14 | Un client criminel | Voir plus bas |
| 9 ou 13 | Un client étrange | Voir plus bas |
| 10 | Deux joueurs d'Alvatafl, pendant 2d10 minutes encore | +40 après, −30 pendant |
| 11–12 | Quatre habitués | +20 |
| 15 | Un homme seul qui noie son chagrin | −20 |
| 16 | Trois muletiers. L'écurie est pleine | +20 |
| 17 | Six comédiens en voyage | +20 |
| 18 | Deux jeunes ivrognes | −20 |
| 19 | Deux artisans qui parlent métier | Refusent |
| 20 | Quatre bourgeois contents de l'ordre | +40 si tu approuves, sinon −20 |
| 21 | Un couple d'amoureux | −30 |
| 22 | Trois érudits, qui se disputent | +20 |
| 23 | Les domestiques d'une maison noble | +20, mais rien sur leurs maîtres |
| 24 | Quatre religieux | +0 |
| 25 | Un marchand et trois employés | +20 |
| 26 | Un ménestrel de talent | +20 |
| 27 | Quatre vrais joueurs, à 10 pistoles, Pari à 30 + 4d10. 20 % de chances d'un tricheur | +20 |
| 28 | Des officiers élégants | −20 |
| 29 | Quatre jeunes nobles | −10 |
| 30 | Un grand personnage et sa suite | −20 |

(TAV 21 l.9-36)

#### La salle › Un client criminel

**Lance 1d10**, 5 de plus pour l'Argent, 10 de plus pour l'Or. (TAV 22 l.5)

| 1d10 | Client | Ragot |
|---|---|---|
| 1 | Un vendeur de drogue ou de renseignements | Refuse, mais vend |
| 2–3 | Des bandits de grand chemin ou des naufrageurs, qui jaugent vos bourses | −30 |
| 4–5 | Un braconnier. Gibier à 6 sous, à marchander | +20 |
| 6 | Un receleur aux abois : 10 CO de bijoux pour 4 CO | −20 |
| 7 | Trois ivrognes qui cherchent la bagarre | −30 |
| 8 | Trois hommes d'un gang, que tous respectent | −20 |
| 9–13 | Un coupe-bourse, Discrétion (Urbaine) et Escamotage à 25 + 4d10 | −20 s'il est seul |
| 14 | Un chef de gang et sa garde. Il est rancunier | −10 |
| 15–16 | L'espion d'un bandit de grand chemin, qui note vos richesses et votre route | |
| 17–18 | Trois bravaches, dont un duelliste. Corps à corps (Escrime) à 35 + 4d10 | −10 |
| 19 | Un voleur béni de Ranald, avec Bénédictions et Miracles, à 35 + 4d10 | −20 s'il est seul |
| 20 | Un escroc qui vend une fausse eau-de-vie de luxe | +20 |

(TAV 22 l.9-20)

**Les bijoux du receleur sont recherchés.** Quand on les porte ou les met en gage, le MJ fait un Test de Perception secret à 25 + 2d10. Réussi, quelqu'un les reconnaît. (TAV 22 l.12)

#### La salle › Un client étrange

**Lance 1d10**, 5 de plus pour l'Argent, 10 de plus pour l'Or. (TAV 23 l.5)

| 1d10 | Client | Ragot |
|---|---|---|
| 1–2 | Quatre étrangers venus de loin | −10 |
| 3 | Un amateur de complots | +60 |
| 4 | Trois colporteurs strigany | −20 |
| 5 | Un vieux marchand de bonbons. Vexé si tu n'achètes rien | +40 |
| 6 | Deux bouchers, 2 sous la tranche | +0 |
| 7–8 | Quatre gardes en repos | +40 ou −20, selon les autres clients |
| 9 | Une marchande de vin halfling, qui offre un verre. Un seul, ou le patron se fâche | +40 |
| 10 | Deux sœurs de Shallya contre la boisson | −20 |
| 11 | Un médecin, Guérison à 30 + 3d10, *Chirurgie* | +20 |
| 12–13 | Un prêtre de Sigmar, Prière à 35 + 4d10 | +20 |
| 14–15 | Un sorcier des collèges, à 35 + 4d10, parfois avec son familier | +0 |
| 16 | Un artiste ou un savant célèbre | +0 |
| 17 | Quatre avocats, en pleine affaire | −30 |
| 18–19 | Un noble à la chasse, douze amis et des chiens | −20 |
| 20 | Une grande maison en voyage, qui prend toutes les chambres | −30 |

(TAV 23 l.9-23)

### Preuves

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

> « Taverns are places people come to meet and exchange news and stories. The modifiers given in the tables below give suggestions for how hard or easy it is to engage in gossip with the customers in question. It is left up to the GM to decide what information can be related as the result of a successful Gossip Test. Published adventures often give a list containing a mix of interesting foreshadowing, misleading red herrings, and useful clues. » — TAV 20 l.5

> « The GM should consider that a successful Test ought to relay something potentially useful, either a clue to the ongoing adventure, helpful information about trading (see the Death on the Reik Companion for information about trading rumours), advice on career advancement such as where to find a suitable trapping or tutor, or even just information about the tavern itself or the other guests. » — TAV 20 l.7

> « A failed Test may indicate that the Characters are met with stony silence or could be an excuse to suggest that they are trapped into listening to a long, boring anecdote, or cajoled into supporting a lurid conspiracy theory or extreme political or religious belief. » — TAV 20 l.9

| 2 | **Family Group.** A poor family consisting of man, wife, and two children. They are keeping to themselves and seem rather anxious. If asked they say they are just travelling through and not looking for trouble. Hard (–20) Gossip. | TAV 21 l.9 |
|---|---|---|
| 3 | **Folk Music Trio.** A group of three elderly men playing amateurish folk music. They do not expect to be paid or even applauded and become bashful if this occurs. Average (+20) Gossip. | TAV 21 l.10 |
| 4 | **Radical Loudmouths.** Group of four folk wearing poor working clothes. They are discussing local politics and tend to express revolutionary sympathies. If a Character speaks with them and tends to agree with their politics, they will be Easy (+40) Gossip. If not, they will be Hard (–20) Gossip. | TAV 21 l.11 |
| 5 | **Grumpy Elders.** A group of four elderly locals who glare at anyone who isn’t a regular. Very Hard (–30) Gossip. | TAV 21 l.12 |
| 6 | **Mill Kids.** Group of three youngsters taking a break from work. Very loud, often erupting in gales of laughter. Easy (+40) Gossip. | TAV 21 l.13 |
| 7 | **Petty Gamblers.** A group of four gamers playing Scarlet Empress for penny stakes. They allow others to join their game. Each of them has a Gamble Skill of 25+3d10. There is a 20% chance that one of them is a cheat with a Sleight of Hand Skill of 25+3d10. Average (+20) Gossip. | TAV 21 l.14 |
| 8 | **Criminal Customer.** Someone up to no good – roll on the Criminal Customer Table. | TAV 21 l.15 |
| 9 | **Exotic Customer.** Something unexpected – roll on the Exotic Customer Table. | TAV 21 l.16 |
| 10 | **Gaming Buddies.** A pair of locals deep into a bout of Alvatafl. They will not appreciate being disturbed whilst they play, but after 2d10 minutes they conclude their game and relax. If approached now they are friendly and garrulous. Easy (+40) Gossip provided they get to enjoy their game in peace. Very Hard (–30) Gossip if they are interrupted. | TAV 21 l.17 |
| 11–12 | **Drinkers.** Four local people of a class appropriate to the venue enjoying a drink and a chat. Average (+20) Gossip. | TAV 21 l.18 |
| 13 | **Exotic Customer.** Something unexpected – roll on the Exotic Customer Table. | TAV 21 l.19 |
| 14 | **Criminal Customer.** Someone up to no good – roll on the Criminal Customer Table. | TAV 21 l.20 |
| 15 | **Depressed Drinker.** Forlorn solitary male drowning unspoken sorrows. Hard (–20) Gossip. | TAV 21 l.21 |
| 16 | **Drovers.** A group of three Muleskinners, driving horses, asses, or cattle from nearby farmland to market. Their beasts may be in the stables, in which case there is little room for other animals. Average (+20) Gossip. | TAV 21 l.22 |
| 17 | **Resting Mummers.** A troupe of six travelling players. These young men and women have lots of luggage and split their time between socialising and mending props and costumes. Average (+20) Gossip. | TAV 21 l.23 |
| 18 | **Beer Monsters.** A pair of drunken young men with every intention of continuing to get drunk. They are being loud and boisterous and are not too worried about who they offend. Whilst they might be intimidating, they will not be violent unless seriously provoked. Hard (–20) Gossip. | TAV 21 l.24 |
| 19 | **Talking Shop.** A pair of local Artisans (such as carpenters, masons, thatchers, or smiths) engaged in a conversation about best working practices. They would prefer to be left alone and do not gossip. | TAV 21 l.25 |
| 20 | **Reactionary Loudmouths.** Group of four folk wearing fine clothes. They are discussing local politics and tend to support the status quo. If a Character speaks with them and tends to agree with their politics, they will be Easy (+40) Gossip. If not, they will be Hard (–20) Gossip. | TAV 21 l.26 |
| 21 | **It’s a Date.** A courting couple who are getting to know one another better. They may exchange words with other clientele but save most of their attention for one another. Very Hard (–30) Gossip. | TAV 21 l.27 |
| 22 | **Academics.** A group of three Scholars. They may be taking time off from lecturing at a local university or travelling to a distant university to attend a conference. They may present themselves as genteel at the start of the night but become argumentative as the drink flows. Average (+20) Gossip. | TAV 21 l.28 |
| 23 | **Maids and Manservants.** Senior servants from a nearby noble household. They are discussing the running of the estate and the performance of their staff. They will deem it highly inappropriate to give any details of what their employers are like but other than that Average (+20) Gossip. | TAV 21 l.29 |
| 24 | **Clergy.** A group of four Nuns or junior Priests from a local shrine or temple. They will be off duty and not preaching but will still tend to uphold the tenets of their faith and brook no disrespect. Challenging (+0) Gossip. | TAV 21 l.30 |
| 25 | **Merchant and Staff.** A travelling Merchant in the company of three employees who help carry wares and tend to the pack mules. This group may be in possession of several crates of merchandise, or they may have recently made a sale, in which case they have full purses (and are keeping a close eye on them). Average (+20) Gossip. | TAV 21 l.31 |
| 26 | **Balladeer.** A very refined and talented minstrel. This individual is not necessarily here to play but does have their musical instrument to hand and could be talked into providing a virtuoso performance. Average (+20) Gossip. | TAV 21 l.32 |
| 27 | **Serious Gamblers.** A group of four gamers playing Scarlet Empress for stakes of 10 shillings. They will be happy to allow others to join their game. Each of them has a Gamble Skill of 30+4d10 and may possess the Cardsharp talent. There is a 20% chance that one of them is a cheat with a Sleight of Hand Skill of 25+4d10. Average (+20) Gossip. | TAV 21 l.33 |
| 28 | **Dashing Young Blades.** A group of officers from a local garrison or encamped army. These folk are either minor nobility, or acting as if they are. They behave with dashing and chivalrous manners in public and avoid any talk that might compromise their reputation. Hard (–20) Gossip. | TAV 21 l.34 |
| 29 | **Upper Crust.** A group of four young aristocrats. They are members of local noble households, though none of them are particularly influential in and of themselves. They are out to enjoy some civilised talk about politics and the arts. Difficult (–10) Gossip. | TAV 21 l.35 |
| 30 | **VIP.** A very important person and their entourage — this could be an ambassador from a foreign nation or province, a high-ranking member of a religious order, a plenipotentiary, or a merchant prince. Their entourage could potentially number a dozen or more but will consist of at least one Servant and one bodyguard. Hard (– 20) Gossip. | TAV 21 l.36 |

> « Roll 1d10. If the tavern is a Silver Tier location, add 5 to the roll. If it is a Gold Tier location, add 10 to the roll. » — TAV 22 l.5

| 1 | **Weirdroot Seller.** An individual sat on their own. An observer will notice that occasionally someone will meet with them and money will change hands. They may be an information broker or a seller of intoxicants such as Weirdroot. They will not Gossip but may sell information. | TAV 22 l.9 |
|---|---|---|
| 2–3 | **Petty Pirates.** A group of rough men who keep to themselves and do not wish to be disturbed. They are either a gang of highway robbers or Wreckers, depending on whether the tavern is situated. One of them may try to discover more about the Characters in the hope of robbing them later. Very Hard (–30) Gossip. | TAV 22 l.10 |
| 4–5 | **Poacher.** A Poacher or clandestine fisherman. They have some fresh, portable carcasses they would be willing to sell (a pheasant, trout, small Reik Eel or similar) for a base price of 6d but may be haggled with (they have a Haggle score of 25+4d10). Average (+20) Gossip. | TAV 22 l.11 |
| 6 | **Fence.** A desperate Fence trying to offload some jewellery acquired from a recent heist. They are offering a good deal; for a price of 4 GC, a Character could buy jewellery worth 10 GC. However, the items are hot property, and if the jewellery is pawned or worn at an event by a Character later, make a Secret Perception Test with a score of 25+2d10. If the test is passed someone in the vicinity recognises the items. Hard (–20) Gossip. | TAV 22 l.12 |
| 7 | **Problem Drinkers.** Three drunken young men. They are deliberately insulting to anyone who catches their eye and will take any excuse to start a brawl. Very Hard (–30) Gossip. | TAV 22 l.13 |
| 8 | **Gang Members.** A group of three men. They are keeping to themselves, but if they are observed, it seems that the staff and other regular patrons treat them with extreme respect. If the tavern is in a rural setting, they will be local Outlaws, if it is in a city, they will be Racketeers. Hard (–20) Gossip. | TAV 22 l.14 |
| 9–13 | **Cutpurse.** One of the guests in the tavern is a pickpocket with Stealth (Urban) and Sleight of Hand scores of 25+4d10. If given a suitable opportunity, they will attempt to rob one of the Characters. This can be one of the guests already generated or a lone individual if there is no one else in the bar. Hard (–20) Gossip if encountered alone. | TAV 22 l.15 |
| 14 | **Gang Boss.** A local Crime Lord, out for a night with their underbosses and bodyguards. This group are not looking to start trouble but will be a tough prospect if trouble comes their way. They will harbour a grudge if not treated with diffidence. Difficult (–10) Gossip. | TAV 22 l.16 |
| 15–16 | **Road Agent.** An agent of a highwayman. This individual appraises the wealth carried by guests and where their travels will take them next. Their cover story is that they are travelling to the nearest major city to deal with the effects of a recently deceased relative. They behave a little morose and taciturn if spoken to but may open if Characters persist in talking to them. After the bar closes, they will slip away to make their report. | TAV 22 l.17 |
| 17–18 | **Duellist.** Three young bravos, one of whom is an enthusiastic Duellist. They behave with fine manners but are condescending towards customers of lower Status than themselves (Gold 2). If a Character responds in kind, the duellist will ask them to step outside to satisfy his honour. Use the Excellent Doorman profile for the purpose of a fight, but the Duellist uses a rapier with a Melee (Fencing) of 35+4d10 and the Feint Talent. Difficult (–10) Gossip. | TAV 22 l.18 |
| 19 | **Gentleman Thief.** A guest in the tavern is a devotee of Ranald, with the Bless and Invoke Talents, and Pray, Sleight of Hand, and Stealth (Urban) Skills of 35+4d10. They have access to all Blessings and Miracles of Ranald from the WFRP Core Rulebook. If given an opportunity, they attempt to rob one of the Characters. This can be one of the guests already generated or a lone individual if no one else is in the bar. Hard (–20) Gossip if encountered alone. | TAV 22 l.19 |
| 20 | **Con Artist.** A high-class Charlatan. The Charlatan could be running any sort of scam the GM can think of, but a common one is to pose as a legitimate seller of luxury items, such as exquisite wine or brandy. They claim to have a shipment waiting for the right buyer at a competitive price. Whilst they are aiming this scam at the barman, if the Characters wish to purchase from them, they will be happy to do business. However, the bulk of their wares is cheap imitation plonk. Average (+20) Gossip. | TAV 22 l.20 |

> « Roll 1d10. If the tavern is a Silver Tier location, add 5 to the roll. If it is a Gold Tier location, add 10 to the roll. » — TAV 23 l.5

| 1–2 | **Travellers from Afar.** Folk from a distant land. This group of four may be a family or a group of fellow travellers. They know little of the local language and customs and tend to keep to themselves. Difficult (–10) Gossip. | TAV 23 l.9 |
|---|---|---|
| 3 | **Lurid Conspiracy Theorist.** A chatty individual who quickly turns conversation to a controversial belief, such as local rulers being Vampires, or that a local business provides cover to criminals. Very Easy (+60) Gossip. | TAV 23 l.10 |
| 4 | **Pedlars.** Group of three Strigany Pedlars with several wicker baskets containing pegs, pins, and cutlery. They keep to themselves unless approached by someone interested in their wares. Hard (–20) Gossip. | TAV 23 l.11 |
| 5 | **Confectionary Seller.** An elderly man who walks about the bar with a box of slightly stale sweetmeats. He sells a sweet for a penny. Easy (+40) Gossip but grows offended if a guest does not buy a sweet following a conversation. | TAV 23 l.12 |
| 6 | **Meat Auction.** A local pair who work in a slaughterhouse. They have cuts of beef or mutton that they are willing to sell for 2d per steak. Challenging (+0) Gossip. | TAV 23 l.13 |
| 7–8 | **Off the Beat.** An off-duty watch patrol of four men. Depending on the mien of the other customers, they may either be garrulous and talkative (Easy (+40) Gossip) or rather subdued (Hard (–20) Gossip). | TAV 23 l.14 |
| 9 | **Mootland Wine Merchant.** A Halfling Trader with a keg of Whistler’s Finest Rose Wine. She is offering glasses of it to anyone who fancies a taste. She is hoping that she can generate enough enthusiasm for the wine that the landlord will agree to stock it. Easy (+40) Gossip, but if she is seen passing out more than one glass to a particular guest, the landlord becomes angry with everyone involved. | TAV 23 l.15 |
| 10 | **Missionaries.** A pair of Shallyan Nuns. They warn folk of the dangers of drink and are stern and serious. Whilst the landlord resents them being here, he is too afraid of causing a backlash by barring them. Hard (–20) Gossip. | TAV 23 l.16 |
| 11 | **Healer.** A Physician with a Heal Skill of 30+3d10, the Surgery Talent, and a medical kit containing bandages, poultices, and herbal remedies. Average (+20) Gossip. | TAV 23 l.17 |
| 12–13 | **Sigmarite Priest.** A Priest of Sigmar with the Bless and Invoke Talents, and a Pray Skill of 35+4d10. They have the full complement of Sigmarite Blessings and Miracles from the WFRP Core Rulebook. Average (+20) Gossip. | TAV 23 l.18 |
| 14–15 | **Licensed Wizard.** A Wizard from one of the colleges. They may have their familiar with them, and if so, this will be the cause of significant consternation amongst other guests and bar staff. The Wizard’s college and abilities are left to the GM, but they should at least have the Channelling and Language (Magick) skills of 35+4d10, 4 Petty Spells, and 4 Lore Spells. Challenging (+0) Gossip. | TAV 23 l.19 |
| 16 | **Famous Face.** A celebrated Artist or cultural figure, such as a painter, playwright, sculptor, musician, architect, Scholar, or philosopher. Characters with appropriate Lore Skills may have heard of the individual. They may well be travelling to take on a commission for a new patron and have a small entourage in tow. Challenging (+0) Gossip. | TAV 23 l.20 |
| 17 | **Legal Team.** A group of four Lawyers. They take a table in the corner and are engaged in a hushed discussion. They may be dealing with the intricacies of a difficult case and will most likely be a team representing the same client. There is a chance that they are representing opposing clients and are conspiring to bring the trial to a particular conclusion. Very Hard (–30) Gossip. | TAV 23 l.21 |
| 18–19 | **Hunting Party.** A minor Noble or wealthy Merchant on a hunting expedition (if near the country) or visit from a neighbouring province (if not). They have a dozen friends and Servants with them, including well-armed Guards. If hunting, they have hounds and horses with them, and the stables are probably at capacity. Hard (–20) Gossip. | TAV 23 l.22 |
| 20 | **Regal Progress.** A senior member of an important noble family and their entourage. This may even be a noble household going about on progress. The number of Servants, Guards, and attachés is so large that they will likely command every room in the inn, and most of the seats in the taproom. The staff of the inn will be utterly devoted to providing all their attention to this individual and their senior servants and may even ask other customers to quit the premises altogether. Very Hard (–30) Gossip. | TAV 23 l.23 |

**Sources RAW** : `TAV 20 l.3-9`, `TAV 21 l.5-36`, `TAV 22 l.5-20`, `TAV 23 l.5-23`.

**Implémente :** [État calculé](../implemente.generated.md#4eeconomieclients-d-une-taverne-et-qualite-du-ragot-tav)

---

## Événements de taverne (GMB)

### Règle

#### La salle › Un événement dans la soirée

**Lance 1d100.** Le MJ décide de la suite. (GMB 36 l.213)

| 1d100 | Ce qui arrive |
|---|---|
| 01–02 | La pluie chasse les rats des caniveaux jusque dans la salle. Panique |
| 03–04 | Une naine et un elfe fixent un plateau d'Alvatafl. Personne n'a joué depuis dix minutes |
| 05–06 | Un jeune admirateur harcèle le plus héroïque d'entre vous |
| 07–08 | Des Nains veulent des chambres, deux fûts et leur repas en haut. Ils se méfient de tous |
| 09–10 | Une ombre fume dans chaque coin de la salle, et vous fixe |
| 11–12 | Un Bretonnien défie l'un de vous aux moulins : le perdant paie la note des deux tables |
| 13–14 | Une femme crie qu'un cheval s'est échappé. Trois cochers sortent sans armes : c'est une embuscade |
| 15–16 | Deux clubs de middenball rivaux entrent après leur match |
| 17–18 | Des soldats en uniforme chassent des clients de « leurs » tables. Ils sont moins nombreux qu'eux |
| 19–20 | Un jeune noble offre deux tournées et s'assied avec vous. Une demi-heure après, des Répurgateurs viennent l'arrêter, lui et ses amis |
| 21–22 | Un gobelin en capuche noire fonce dans la salle. C'est un enfant qui fait une farce |
| 23–24 | Une fléchette perdue se plante dans le front de l'un de vous. Rien de grave, mais elle tient bien |
| 25–26 | Des prêtres de Morr entrent boire un verre. Tout le monde cherche le mort |
| 27–28 | Un homme tombe en criant au mutant. La femme en capuche à qui il parlait court vers la porte |
| 29–30 | Un ménestrel joue l'hymne de la province voisine. Personne n'apprécie |
| 31–32 | La patronne offre sa nouvelle bière à qui osera la goûter |
| 33–34 | Un Nain accuse un Halfling de tricher. Les dés tombent dans l'une de vos chopes : ils ont deux faces à cinq points |
| 35–36 | Un Elfe chante, et même les plus endurcis pleurent |
| 37–38 | Un Gnome défie un Ogre au bras de fer. Tous parient sur l'Ogre, et le Gnome sourit |
| 39–40 | De riches clients se font jeter dehors. Leurs verres sont au plus rapide |
| 41–42 | Un homme vend de table en table des drogues, moins cher que d'habitude |
| 43–44 | Un noble, un Halfling rusé, un Tueur nain et un Elfe s'assoient à l'écart. Tout le monde les observe |
| 45–46 | Un jeune homme paie tournée sur tournée : il perd sans cesse au jeu dehors |
| 47–48 | Quelqu'un met ses cochons à l'abri dans la salle |
| 49–50 | Quatre chiens errants poursuivent un chat au collier de bijoux |
| 51–52 | Une fillette entre, tous se taisent. Le patron lui donne un sac de pièces, et elle repart |
| 53–54 | Un Elfe, un Nain et un Halfling entrent. Plusieurs tables éclatent de rire |
| 55–56 | Un prêtre de Verena arrive avec ses parchemins : c'est l'heure du concours de questions |
| 57–58 | De jeunes nobles jouent avec un pistolet qu'ils croient vide. Il ne l'était pas |
| 59–60 | Des ivrognes se lancent un Halfling. Leur ami ogre dort à l'étage, et il se réveille |
| 61–62 | Des Nordlandais frôlent la table de Middenlandais qui jouent. Ils cherchent la bagarre |
| 63–64 | Un Ostlandais accuse des Hauts Elfes de tricher. Ils rient de lui et des humains |
| 65–66 | Une cloche sonne, et des danseurs peu vêtus sortent d'un nuage d'encens rose |
| 67–68 | Des Halflings plument la salle aux cartes. Soudain, un garçon de ferme leur gagne 10 CO |
| 69–70 | Des étudiants plaisantent sur le doyen de leur collège. Il vient d'entrer |
| 71–72 | Un vieil homme coupe les cheveux pour un sou. La salle est pleine d'ivrognes mal rasés |
| 73–74 | Un Halfling défie toute la salle à un jeu à boire. On pousse les tables |
| 75–76 | Un ventriloque fait rire avec sa marionnette. Lui-même semble effrayé de ce qu'elle dit |
| 77–78 | Sept voyageurs toussent, puis tombent morts. D'autres clients se mettent à tousser |
| 79–80 | Des fidèles d'Ulric font la fête. Des sigmarites viennent se plaindre du bruit |
| 81–82 | Un vieil homme verse un somnifère dans l'un de vos verres, et fait signe à ses complices |
| 83–84 | Des Halflings fêtent la semaine de la tourte. Ce n'est pas la bonne semaine |
| 85–86 | Deux Tiléens commencent une partie de dominos. La salle se vide, terrifiée |
| 87–88 | Une bagarre à coups de poing tourne au meurtre au couteau |
| 89–90 | Un marchand et un noble parlent affaires. Le bruit des joueurs dehors met le noble hors de lui |
| 91–92 | Un drôle d'homme en long manteau commande une bière. Ce sont trois enfants l'un sur l'autre |
| 93–94 | Un client ne répond plus au patron. Il est mort poignardé sur son tabouret, sans que personne l'ait vu |
| 95–96 | Quelqu'un montre une belle barre de fer. Un autre entre en courant, droit dedans |
| 97–98 | On crie au pickpocket. Tout le monde soupçonne tout le monde |
| 99–00 | Neuf agitateurs dénoncent dehors les prix du patron. Une brique traverse la fenêtre |

(GMB 36 l.217-266)

### Preuves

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
- **Fabrication magique** (ADE II 21) — règles de création d'artefacts magiques (hors scope économie commune ; voir ADE II directement)

---

## Implémente (refs code)

Couverture confirmée des refs `LDB XX l.YY` dans le code :

| Ref source | Fichier implémentant | Mécanique |
|---|---|---|
| `LDB 59 l.25-35` | `src/engine/disponibilite.ts` | Table de Disponibilité RAW (Commune/Limitée/Rare/Exotique × Village/Ville/Cité) ; `rollAvailability`, `fullStock`, `rollStock` ; colonne lue par la Taille du lieu (`colonneDeLaTaille`, table maison `colonneParTaille` de `src/data/disponibilite.json`) |
| `LDB 59 l.17` | `src/engine/disponibilite.ts` + `src/noyau/merchantFlow.ts` | Règle optionnelle stock sans Test (`fullStock`) ; désactivation Marchandage si `simplifie` |
| `LDB 60 l.3` | `src/engine/appraisal.ts` | Évaluation : estimation ±10 % Rare/Exotique |
| `LDB 60 l.3` | `src/engine/bargain.ts` + `src/noyau/merchantFlow.ts` | Test opposé Marchandage : −10 % achat ; soured sur botch (DR net ≥ 6 en défaite) ; gel du Marchandage cette visite |
| `LDB 60 l.5` | `src/engine/bargain.ts` + `src/noyau/merchantFlow.ts` | Vente base = ½ prix listé ; ¼ sans Marchandage gagné, ½ si gagné, +10 % au Succès Stupéfiant, +10 % avec Négociateur (`resaleRate`, `bargainSellFactor`) |
| `LDB 60 l.3-62` | `src/engine/qualities/craftEconomy.ts` | Facteur prix (`craftPriceFactor` : ×2/Atout, ÷2/Défaut) ; décalage Disponibilité (`shiftAvailability`) ; delta Enc (`craftEncDelta` : Léger −1, Volumineux +1) ; Atouts minimaux d'une classe de qualité (`atoutsMinimaux`) |
| `LDB 10 l.334` | `src/noyau/merchantFlow.ts` | Talent Détection d'artefact : Test Intuition, 1 tentative/artefact, révèle aura par DR |
| `LDB 12 l.94` | `src/noyau/merchantFlow.ts` | Échec d'Évaluation à DR 0 : nouvel essai permis ; à DR négatif, délai maison `marche-evaluation-delai-jours` |

**Fichiers engine** : `src/engine/disponibilite.ts`, `src/engine/bargain.ts`, `src/engine/appraisal.ts`, `src/engine/qualities/craftEconomy.ts`

**Orchestration store** : `src/noyau/merchantFlow.ts`, `src/noyau/rollFlowSpecs.ts` (flows `bargain`/`appraise`), archétypes indexés par `findMerchantArchetypeById` (`src/data/index.ts`), typés par `src/data/schemas/merchants.types.ts`

**Affichage** : les interactions du marchand passent par la projection du jeu Godot.

**Règle optionnelle** : `src/engine/policy.ts` (mode marché `simplifie` → pas de Tests de Disponibilité)

---

## Mercenaires sur mesure — AA 74

**Source :** AA 74 l.97-107, AA 74 l.112-118, AA 74 l.123-129, AA 74 l.134-136, AA 74 l.141-143, AA 74 l.148-152, AA 74 l.157-159, AA 74 l.163, AA 74 l.167-188, AA 74 l.192, AA 74 l.196-206, AA 74 l.210, AA 74 l.214-234

### Règle

#### Un mercenaire à part › Son passé

| 1d100 | Variante |
|---|---|
| 01–25 | Aucune : il vaut ce qu'il annonce |
| 26–40 | Vétéran des aventures |
| 41–55 | Infirme, et il te le cache |
| 56–69 | Esprit ingénieux |
| 70–85 | Voyou repenti |
| 86–95 | Vieux loup de mer |
| 96–00 | Diamant brut |

(AA 74 l.101-107)

- **Vétéran des aventures** : 10 de plus en Initiative ; 5 en CC, Force et Endurance. (AA 74 l.112)
- **Ses Compétences** : 10 de plus en Calme, Esquive et Corps à corps (Base ou Arme d'hast). (AA 74 l.114)
- **Il a** *Combat instinctif*, une arme simple ou une lance, un bouclier et une armure de cuir. (AA 74 l.116, AA 74 l.118)
- **Infirme** : 10 de moins en CC, CT, Initiative, Agilité et Dextérité ; 5 en Force et Endurance ; Mouvement −1. Toutes ses Compétences baissent de 10. (AA 74 l.134, AA 74 l.136)
- **Esprit ingénieux** : 10 de plus en Initiative et Intelligence ; 5 en Force Mentale et Sociabilité. (AA 74 l.148)
- **Ses Compétences** : 10 de plus en Intuition, Perception et Savoir (sa région). Il a une arme simple et une armure de mailles. (AA 74 l.150, AA 74 l.152)
- **Voyou repenti** : 10 de plus en Agilité et Dextérité ; 5 en CC et Sociabilité. (AA 74 l.123)
- **Ses Compétences** : 10 de plus en Discrétion (Urbaine), Escamotage et Perception. (AA 74 l.125)
- **Il a** *Criminel* et *Savoir-vivre (Criminels)*, 10 mètres de corde, des crochets et un masque. (AA 74 l.127, AA 74 l.129)
- **Vieux loup de mer** : 10 de plus en Force, Endurance et Agilité. (AA 74 l.141)
- **Ses Compétences** : 10 de plus en Natation, Ramer, Résistance à l'alcool et Voile. (AA 74 l.143)
- **Diamant brut** : 5 de plus partout, sauf en Endurance et en Intelligence. Et 3 Talents aléatoires. (AA 74 l.157, AA 74 l.159)

#### Un mercenaire à part › Au travail

| 1d100 | Il |
|---|---|
| 01–25 | Travaille honnêtement |
| 26–30 | Refuse de quitter sa région |
| 31–36 | Croit au long contrat que tu laisses espérer, et salit ton nom s'il s'arrête |
| 37–40 | Fait bien, et en veut toujours plus |
| 41–55 | Veut double paie les Marktags et les Festags |
| 56–60 | Se fait payer d'avance, et ne vient pas |
| 61–72 | Demande 10 % de plus |
| 73–85 | En fait le moins possible : Test de Commandement (−20) à chaque ordre, ou il le bâcle |
| 86–89 | Veut tout par écrit, même s'il ne sait pas lire |
| 90–95 | Quitte son poste à la première distraction |
| 96–00 | S'arrête dès que tu tournes le dos |

(AA 74 l.196-206)

#### Un mercenaire à part › Son allure

| 1d100 | Il |
|---|---|
| 01–06 | N'a rien de spécial |
| 07–08 | A un crochet au lieu d'une main † |
| 09–10 | A une fausse jambe † |
| 11–12 | A perdu un œil † |
| 13 | Mute lentement. Cela se verra dans 1d10 mois |
| 14–19 | Est petit et poilu, on le prend pour un nain |
| 20–25 | Est grand et noble, on le prend pour un elfe |
| 26–29 | Bave et postillonne |
| 30–32 | A une voix aiguë et agaçante |
| 33–38 | Est très beau |
| 39–44 | Ricane sans arrêt |
| 45–55 | Garde les traces d'une vérole |
| 56–60 | Pue, et rien n'y fait |
| 61–65 | Est imposant, sans être plus fort pour autant |
| 66–70 | A perdu la moitié de ses dents |
| 71–75 | A l'air furieux en toutes circonstances |
| 76–79 | Paraît jeune et il est vieux, ou l'inverse |
| 80–83 | Porte un tatouage magique, et refuse d'en parler |
| 84–89 | A une moustache, une barbe ou une coiffure superbe |
| 90–94 | Porte des bijoux en toc |
| 95–99 | A une grosse excroissance au visage |
| 00 | Ressemble à quelqu'un que vous connaissez |

(AA 74 l.167-188)

**†** : il subit les pénalités de cette amputation. (AA 74 l.163)

#### Un mercenaire à part › Son caractère

| 1d100 | Il |
|---|---|
| 01–05 | Est équilibré |
| 06–10 | S'attribue les succès, et accuse les autres |
| 11–14 | Est joyeux au début, morose ensuite |
| 15–19 | Vole de petites choses, et accuse le premier halfling venu |
| 20–24 | Est dévot, et quitte un employeur qui n'a pas ses valeurs |
| 25–28 | Se colle aux gens et les touche |
| 29–32 | Ne parle que de middenball |
| 33–36 | Se croit grand stratège |
| 37–40 | Se languit de sa famille |
| 41–45 | A une Corruption mentale |
| 46–50 | Est pingre avec ce qu'il gagne |
| 51–55 | Est fiable, mais tombe dans la mystracine dès qu'il a l'État *Brisé* |
| 56–60 | Cite des auteurs toutes les dix phrases |
| 61–65 | Clame son avis sur une question du moment |
| 66–71 | Joue d'un luth désaccordé |
| 72–75 | Ment sans cesse, et n'avoue aucune faute |
| 76–79 | Donne des conseils inutiles aux chefs |
| 80–86 | A beaucoup d'idées, dont quelques bonnes |
| 87–92 | Se moque de toute croyance |
| 93–96 | Est insolent, et ne supporte aucune moquerie |
| 97–00 | Reste de marbre devant le danger |

(AA 74 l.214-234)

### Preuves

> « Les mercenaires sont différents les uns des autres en termes de capacités. Faites un jet dans le tableau des variantes pour savoir si le mercenaire possède des bonus ou des pénalités qui modifient son profil de base. Les mercenaires n'ont pas forcément l'air d'être particulièrement compétents ou incompétents pour leur employeur au premier abord, mais le MJ peut donner des indices appropriés si les Personnages font passer des « entretiens d'embauche » à leurs mercenaires. » — AA 74 l.97

| Résultat du d100 | Variante | AA 74 l.99 |
|---|---|---|
| 01-25 | Le mercenaire a les performances attendues, n'appliquez pas de variante. | AA 74 l.101 |
| 26-40 | Le mercenaire a de l'expérience dans le domaine de l'aventure et sait se débrouiller seul. Appliquez la variante ; Vétéran des aventures. | AA 74 l.102 |
| 41-55 | Malheureusement, le mercenaire est infirme, faible ou a des capacités plus mauvaises que la moyenne pour toute autre raison, ; et il le cache à tout employeur potentiel. Appliquez la variante Infirme. | AA 74 l.103 |
| 56-69 | Le mercenaire est inhabituellement intelligent. Appliquez la variante Esprit ingénieux. | AA 74 l.104 |
| 70-85 | Le mercenaire a un passé criminel. Appliquez la variante Voyou repenti. | AA 74 l.105 |
| 86-95 | Le mercenaire a passé beaucoup de temps en mer. Appliquez la variante Vieux loup de mer. | AA 74 l.106 |
| 96-00 | Le mercenaire a peu d'expérience, mais beaucoup de potentiel. Appliquez la variante Diamant brut. | AA 74 l.107 |

| – | +5 | – | +5 | +5 | +10 | – | – | – | – | – | – |  | AA 74 l.112 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|

> « **Compétences :** Calme +10, Corps à Corps (Arme d'hast ou Base) +10, Esquive +10 » — AA 74 l.114

> « **Talents :** Combat instinctif » — AA 74 l.116

> « **Possessions :** arme simple ou lance, armure de cuir, bouclier » — AA 74 l.118

| – | +5 | – | – | – | – | +10 | +10 | – | – | +5 | – |  | AA 74 l.123 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|

> « **Compétences :** Discrétion (Urbaine) +10, Escamotage +10, Perception +10 » — AA 74 l.125

> « **Talents :** Criminel, Savoir-vivre (Criminels) » — AA 74 l.127

> « **Possessions :** 10 mètres de corde, jeu de crochets à serrure, masque » — AA 74 l.129

| –1 | –10 | –10 | –5 | –5 | –10 | –10 | –10 | – | – | – | – |  | AA 74 l.134 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|

> « **Compétences :** réduisez toutes les Compétences de 10 » — AA 74 l.136

| – | – | – | +10 | +10 | – | +10 | – | – | – | – | – | AA 74 l.141 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|

> « **Compétences :** Natation +10, Ramer +10, Résistance à l'alcool +10, Voile +10 » — AA 74 l.143

| – | – | – | – | – | +10 | – | – | +10 | +5 | +5 | – | AA 74 l.148 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|

> « **Compétences :** Intuition +10, Perception +10, Savoir (Région) +10 » — AA 74 l.150

> « **Possessions :** arme simple, armure de mailles » — AA 74 l.152

| – | +5 | +5 | +5 | – | +5 | +5 | +5 | – | +5 | +5 | – | AA 74 l.157 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|

> « **Talents :** générez 3 Talents de départ aléatoires supplémentaires comme pour un nouveau Personnage. » — AA 74 l.159

> « Les mercenaires ont tendance à avoir un peu roulé leur bosse et à avoir connu certaines épreuves dans leur vie. Faites un jet dans le tableau Particularités physiques pour savoir quelles marques cette existence a laissées sur le mercenaire. Le cas échéant, les mercenaires subissent les pénalités dues à une amputation décrites en page 180 de **WFJDR**. » — AA 74 l.163

| 01-06 | Le mercenaire a une apparence tout à fait ordinaire. | AA 74 l.167 |
|---|---|---|
| 07-08 | A perdu une main et porte un crochet (voir page 308 de ; WFJDR). | AA 74 l.168 |
| 09-10 | A perdu la partie inférieure de l'une de ses jambes et porte ; une fausse jambe (voir page 308 de WFJDR). | AA 74 l.169 |
| 11-12 | A perdu un œil. | AA 74 l.170 |
| 13 | Le mercenaire est lentement en train de développer une ; mutation. Le changement est subtil et progressif, mais ; dans 1d10 mois, il se sera tout à fait manifesté. | AA 74 l.171 |
| 14-19 | Très petit, trapu et poilu. Parfois pris pour un nain. | AA 74 l.172 |
| 20-25 | Plutôt grand, élancé et possédant une mystérieuse prestance ; aristocratique. Parfois pris pour un elfe. | AA 74 l.173 |
| 26-29 | Bave beaucoup et a du mal à parler pendant longtemps ; sans postillonner sur tous ceux qui se trouvent à proximité. | AA 74 l.174 |
| 30-32 | Timbre de voix aigu et agaçant. | AA 74 l.175 |
| 33-38 | Très beau physiquement. | AA 74 l.176 |
| 39-44 | Sourit d'un air mauvais et ricane constamment. Lui dire de ; garder son sérieux ne fait qu'empirer les choses. | AA 74 l.177 |
| 45-55 | Il est évident à sa peau que cette personne a ; survécu à une vérole. | AA 74 l.178 |
| 56-60 | Puanteur corporelle terrible qui semble défier toute ; tentative pour la masquer ou l'éliminer. | AA 74 l.179 |
| 61-65 | Grand et imposant, même si sa taille apparente n'implique ; pas nécessairement qu'il est réellement fort et résistant. | AA 74 l.180 |
| 66-70 | A perdu plus de la moitié de ses dents et celles qui restent ; sont plutôt décolorées et fragiles. | AA 74 l.181 |
| 71-75 | A toujours une expression et un timbre de voix furieux ; quelle que soit son humeur réelle. | AA 74 l.182 |
| 76-79 | Semble jeune alors qu'il est vieux ou vieux ; alors qu'il est jeune. | AA 74 l.183 |
| 80-83 | Porte un tatouage de sceau magique sur le bras. Refuse de ; dire comment ou pourquoi il l'a reçu. | AA 74 l.184 |
| 84-89 | Magnifique moustache, grosse barbe broussailleuse ou ; coupe de cheveux complexe et colorée. | AA 74 l.185 |
| 90-94 | Porte beaucoup de bijoux en toc. | AA 74 l.186 |
| 95-99 | Grosse excroissance brune sur le nez ou la joue. | AA 74 l.187 |
| 00 | Ressemble énormément à quelqu'un que les Personnages ; connaissent. | AA 74 l.188 |

> « La plupart des mercenaires se montrent raisonnables dans leur travail car ils savent que pour obtenir des contrats, ils doivent entretenir une réputation de travailleur fiable et rester en bons termes avec leurs employeurs. Cela dit, quand il passe un accord avec un mercenaire, l'employeur prend le risque de devoir supporter quelques réserves et pratiques douteuses. Faites un jet dans le tableau Conscience professionnelle pour voir comment le mercenaire aborde son métier. » — AA 74 l.192

| 01-25 | Le mercenaire donne une journée de travail honnête en ; échange d'une paie journalière honnête. | AA 74 l.196 |
|---|---|---|
| 26-30 | Ne travaille que dans sa région locale et ne ; veut voyager nulle part. | AA 74 l.197 |
| 31-36 | Si l'employeur indique ou suggère que le travail va se ; prolonger sur une longue période, mais cesse ensuite ; de faire appel au mercenaire, ce dernier lui en veut ; énormément et s'efforce de ternir sa réputation. | AA 74 l.198 |
| 37-40 | Ambitieux et diligent. S'acquitte toujours bien de sa ; tâche et cherche des occasions d'accomplir des tâches ; supplémentaires et d'acquérir de l'expérience. | AA 74 l.199 |
| 41-55 | N'aime pas que l'employeur lui demande de travailler les ; Marktags et les Festags. Exige d'être payé le double s'il ; doit être en service ces jours-là. | AA 74 l.200 |
| 56-60 | Le mercenaire est un escroc qui exige d'être payé d'avance. ; Que les Personnages cèdent ou non, il ne sera pas là quand il ; aura réellement du travail à faire. | AA 74 l.201 |
| 61-72 | Le mercenaire est quelque peu imbu de sa personne ; et demande 10 % de plus que le prix habituel ; pour ce type d'employé. | AA 74 l.202 |
| 73-85 | Le mercenaire a pour philosophie d'en faire le ; moins possible. L'employeur doit réussir un Test de ; Commandement Difficile (–20) quand il lui donne des ; instructions, sinon l'employé bâcle tout ce qu'il peut. | AA 74 l.203 |
| 86-89 | Horrible bureaucrate et extrêmement tatillon sur les ; procédures. Veut que tout soit couché par écrit avant ; d'accepter un travail, même s'il ne sait pas lire. | AA 74 l.204 |
| 90-95 | A le sentiment que même si le travail est important, il ; passe après les expériences intéressantes et peut très bien ; abandonner son poste s'il est exposé à une distraction ; suffisante. | AA 74 l.205 |
| 96-00 | Dès que l'employeur a le dos tourné, ce mercenaire arrête ; de travailler. | AA 74 l.206 |

> « Les mercenaires peuvent se révéler un peu excentriques et difficiles à vivre, même si certains sont sociables et font d'excellents compagnons de voyage. Faites un jet dans le tableau Traits de personnalité pour déterminer le caractère du mercenaire. » — AA 74 l.210

| 01-05 | Le mercenaire n'a pas d'habitude étrange et est doté d'une personnalité équilibrée. | AA 74 l.214 |
|---|---|---|
| 06-10 | Cherche constamment à être considéré en s'attribuant le mérite de toutes les actions réussies et en accusant les autres de ses échecs. | AA 74 l.215 |
| 11-14 | Enjoué et animé lors de la première rencontre, mais devient morose et critique par la suite. | AA 74 l.216 |
| 15-19 | Commet compulsivement de petits vols. S'il est accusé d'un délit, il affirme immédiatement que le halfling le plus proche est coupable. | AA 74 l.217 |
| 20-24 | Croyances religieuses pieuses. Obéit aux commandements de sa divinité favorite avec davantage de diligence moralisatrice qu'un ; grand prêtre. Ne restera pas au service de quelqu'un dont les valeurs ne correspondent pas à celles de sa religion. | AA 74 l.218 |
| 25-28 | Se tient toujours trop près des autres et les touche sans leur demander leur avis. | AA 74 l.219 |
| 29-32 | Parle constamment, constamment de middenball. Devinez avec qui les Percuteurs de la Porte Sud ont signé pour la prochaine ; saison ? Vous vous rendez compte, Wolfgardt Hoffstedder ! Vous savez ce que ça va changer pour leurs célèbres quatre premières ; formations offensives ? Elles vont vraiment devenir inarrêtables ! Le coach des Ingénieurs va passer des nuits blanches à essayer de ; trouver comment contrer ça ! Middenball, middenball, middenball ! | AA 74 l.220 |
| 33-36 | Obsédé par l'histoire de la guerre. Lit tout ce qu'il trouve sur les conflits, les généraux et les champs de bataille chaque fois qu'il ; en a l'occasion. Connaît le nom de 16 modèles de hallebarde différents. Se prend pour un stratège de génie, mais se révèle à peu ; près aussi stratégique qu'une brique jetée d'une fenêtre. | AA 74 l.221 |
| 37-40 | Très attaché à sa famille. Ses enfants lui manquent. Il passe les moments calmes à contempler avec mélancolie le portrait de son ; conjoint niché dans son médaillon en argent. | AA 74 l.222 |
| 41-45 | Souffre d'une Corruption mentale (voir page 185 de WFJDR). | AA 74 l.223 |
| 46-50 | Pingre. Ne se préoccupe pas tellement de l'importance de son salaire, mais ne supporte pas de dépenser l'argent qu'il gagne. | AA 74 l.224 |
| 51-55 | Très fiable sauf s'il subit un État Brisé pour quelque raison que ce soit. Il gère ce traumatisme en tombant dans une addiction à ; la mystracine qui était jusque-là sous contrôle. | AA 74 l.225 |
| 56-60 | Plutôt prétentieux sur le plan intellectuel. Cite Leonardo da Miragliano et Jacopo Tarradasch toutes les dix phrases. Suggère de ; partir à l'aventure dans des pays étrangers pas parce qu'il pense que ce sera lucratif, mais parce qu'il a beaucoup entendu parler de ; la délicieuse et authentique gastronomie locale. | AA 74 l.226 |
| 61-65 | Clame bruyamment son avis sur un problème social en vogue au sujet duquel son opinion est passionnée. | AA 74 l.227 |
| 66-71 | Transporte avec lui un luth bon marché qui sonne constamment désaccordé. Le sort pour pousser la chansonnette à la moindre occasion. | AA 74 l.228 |
| 72-75 | Mythomane terrifié à l'idée d'admettre qu'il a fait quoi que ce soit de mal et qui méprise tout le monde. | AA 74 l.229 |
| 76-79 | Incapable d'occuper un poste de commandement, mais fournit constamment des conseils inutiles à ceux qui occupent ces postes. | AA 74 l.230 |
| 80-86 | Enthousiaste et créatif avec beaucoup d'idées. Ces idées ne sont pas toutes constructives, mais certaines en valent la peine et il est ; satisfait si ses camarades les adoptent, sans pour autant désirer de louanges ou de récompense. | AA 74 l.231 |
| 87-92 | Mécréant et fier de l'être. Ne respecte pas les croyances spirituelles des autres et fait pleuvoir un dédain cynique sur toute conversation ; parlant de principes ou de valeurs. | AA 74 l.232 |
| 93-96 | Insolent et se moque de tous ceux qui l'entourent. Pense que les gens qui sont offensés devraient arrêter de pleurnicher pour rien. ; Cependant, il est lui-même très susceptible et trouve intolérables les taquineries même les plus gentilles envers lui. | AA 74 l.233 |
| 97-00 | Imperturbable face au danger et aux épreuves. A déjà tout vu et son regard infiniment blasé le prouve. | AA 74 l.234 |
