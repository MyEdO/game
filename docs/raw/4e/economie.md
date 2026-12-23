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
- [Voir aussi](#voir-aussi)
- [Implémente (refs code)](#implémente-refs-code)
- [Mercenaires sur mesure — AA 09](#mercenaires-sur-mesure--aa-09)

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

Arbitrage maison, règle optionnelle `conserver-les-apparences` (#5225, verbatims datés au champ `maison`) : les achats, réparations, Composants, auberges, soins et passages du héros comptent, répartis sur leurs bénéficiaires ; la semaine compte 8 jours (EDO 12 l.21-30) ; le seuil est la moitié du Standing tenu par jour compté, arrondie au sou supérieur ; l'interlude est neutre sous la règle `argent-a-gaspiller` (LDB 23 l.15-17) ; « Tenir les comptes » tient chaque jour (LDB 59 l.11). En fin de semaine, le héros peut compléter ce qui manque.

**Preuve d’implémentation :** LDB 57 l.36

**Implémente :** [État calculé](../implemente.generated.md#4eeconomiele-cout-de-la-vie)

---

## Disponibilité — tiers et table de stock

**Source : LDB 59 l.1-35**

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

**Source : LDB 59 l.1-20**

### Règle

#### Acheter › Sans compter chaque sou

**En option.** Ce qui coûte ton Statut ou moins, tu l'achètes autant de fois que tu veux : 2 pistoles ou moins, à Argent 2. (LDB 59 l.11)

**Plus cher**, c'est un seul objet par jour, avec un Test de Marchandage dont le MJ fixe la Difficulté. (LDB 59 l.11)

### Preuves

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

### Règle

#### Acheter › Par ta Guilde

**Tu n'as rien trouvé ?** Avec une licence de la bonne Guilde, fais un Test de Ragot. Réussi, relance la Disponibilité. (LDB 68 l.48)

La licence ne s'achète pas : la Guilde la donne à ses membres. (LDB 68 l.25)

### Preuves

> « Si vous possédez une licence de Guilde appropriée, vous pouvez utiliser vos contacts particuliers pour localiser des objets rares. Si vous ratez un Test de Disponibilité quand vous tentez d'acheter un objet, vous pouvez effectuer un Test de Ragot pour en discuter avec vos camarades de Guildes et voir si l'un d'eux sait où vous pouvez trouver ce dont vous avez besoin. Sur un succès, l'un de vos contacts offre quelques suggestions utiles, et vous pouvez relancer le Test de Disponibilité. » — LDB 68 l.48

Le personnage qui détient une licence appropriée peut faire un Test simple de Ragot après l’échec à l’achat d’un article Limité ou Rare. En cas de réussite, la relance reprend le seuil de Disponibilité de l’article. La recherche active d’une journée relève de LDB 59 l.50.

Le négoce déclare les licences dont les contacts peuvent renseigner le client. L’archétype Médecin admet la licence de la Guilde des Médecins, dont les membres prescrivent des remèdes et pratiquent des interventions chirurgicales (LDB 08 l.2237, l.2251, l.2275). L’auteur d’une scène peut ajuster la liste à son négoce.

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
- **Négociateur** (LDB 10 l.818 « vous réduisez ou augmentez le prix des produits de 10 % supplémentaires ») : arbitrage #2547 — les 10 % du Talent s'ajoutent au résultat du Test, une fois (gagné + Négociateur : −20 % ; Stupéfiant + Négociateur : −30 %). « Même effet à la vente, dans l'autre sens » : sur la base de vente (½ du listé, LDB 59 l.54), un Marchandage gagné vaut ½, +10 % au Succès Stupéfiant, +10 % avec Négociateur ; perdu, ¼ (application de l'arbitrage par l'orchestrateur de #665, 2026-10-17, révisable).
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

**Talent Détection d'artefact** (LDB 10 l.336) : Test d'Intuition au toucher — une seule tentative par artefact. Révèle l'aura magique et ses règles (par DR).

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

#### La qualité d'un objet › Dans une ville de guilde

Option, si la ville a une guilde du métier concerné. (LDB 60 l.38)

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

1. **Y a-t-il quelque chose à vendre ?** Lance 1d100. Oui, si tu fais au plus (Taille + Richesse) × 10. (MSRC 13 l.26)
2. **Quoi ?** Un des produits du lieu, au hasard. S'il n'en a pas, lance sur la table des cargaisons. (MSRC 13 l.32, MSRC 13 l.34)
3. **Combien ?** Lance 1d100, arrondis à la dizaine du dessus, et multiplie par Taille + Richesse : c'est l'Encombrement disponible. (MSRC 13 l.38)
4. **À quel prix ?** Encombrement ÷ 10 × prix de base. (MSRC 13 l.91)
5. **Marchande, si tu veux.** Test opposé de Marchandage : le prix bouge de 10 %, jusqu'à 20 % avec Négociateur. (MSRC 13 l.127)

- **Un lieu de « Commerce »** : fais l'étape 1 deux fois, la seconde pour une cargaison au hasard. À l'étape 3, inverse le jet et garde le plus grand des deux. (MSRC 13 l.28, MSRC 13 l.34, MSRC 13 l.42)
- **« Subsistance »** : il n'y a presque rien à vendre. (MSRC 13 l.24, MSRC 13 l.119)
- **N'en prendre qu'une partie** : 10 % plus cher, et jamais moins de 10 Enc. (MSRC 13 l.131)

**Le marchand** a 2d10 + 30 en Marchandage. (MSRC 13 l.129)

#### Acheter › Taille et Richesse d'un lieu

| Lieu | Habitants | Taille |
|---|---|---|
| Hameau | jusqu'à 200 | 1 |
| Village | jusqu'à 1 500 | 2 |
| Ville | jusqu'à 10 000 | 3 |
| Grande ville | plus de 10 000 | 4 |

(MSRC 13 l.46-50)

**Richesse.** Pauvre 1, Moyen 2, Animé 3, Prospère 4, Florissant 5. (MSRC 13 l.54-60)

#### Vendre › Trouver un acheteur

**Lance 1d100.** Oui, si tu fais au plus Taille × 10, ou Taille × 10 + 30 dans un lieu de « Commerce ». Raté : relance une fois en proposant la moitié. (MSRC 13 l.146)

**Où ça ne marche pas :** (MSRC 13 l.139-143)

- **Là où tu l'as achetée**, avant une semaine. (MSRC 13 l.143)
- **Là où on en produit**, sauf un vin ou une eau-de-vie supérieurs : il y a toujours preneur pour 1d10 Enc. (MSRC 13 l.141)
- **Dans un hameau**, sauf des vivres au printemps. Dans un village, le MJ peut accepter 1d10 Enc d'autre chose. (MSRC 13 l.139)

#### Vendre › L'offre

| Richesse du lieu | On t'offre |
|---|---|
| 1 | la moitié du prix de base |
| 2 | 20 % de moins |
| 3 | le prix de base |
| 4 | 5 % de plus |
| 5 | 10 % de plus |

(MSRC 13 l.150-156)

**Marchande, si tu veux**, par un Test opposé de Marchandage. Tu peux aussi refuser l'offre. (MSRC 13 l.158)

**Du métal, là où on le travaille** : 10 % de plus. (MSRC 13 l.115)

**S'en débarrasser.** La moitié du prix de base, sans chercher, dans un lieu de « Commerce ». (MSRC 13 l.160)

#### Vendre › Suivre une rumeur

1. **Dans une auberge**, Test de Ragot (−10). (MSRC 13 l.180)
2. **Réussi** : le MJ choisit un lieu au hasard, puis lance sur la table. (MSRC 13 l.180)
3. **Vends là-bas la bonne marchandise** : autant que tu veux, au double du prix de base. (MSRC 13 l.180)

Table : MSRC 13 l.284-303

#### Marchandises › Prix de base

| CO pour 10 Enc | Print. | Été | Aut. | Hiver |
|---|---|---|---|---|
| Armement | 12 | 10 | 8 | 10 |
| Bois | 3 | 1,5 | 2 | 3,5 |
| Laine | 1 | 1,5 | 2 | 3 |
| Métal | 8 | 8 | 8 | 8 |
| Produits de luxe | 50 | 50 | 50 | 50 |
| Vivres | 1 | 0,5 | 0,25 | 0,5 |

(MSRC 13 l.84-89, MSRC 13 l.91)

#### Marchandises › Vin et eau-de-vie

| 1d10 | Qualité | CO pour 10 Enc |
|---|---|---|
| 1 | Médiocre | 0,5 |
| 2–3 | Passable | 1 |
| 4–5 | Moyen | 1,5 |
| 6–7 | Bon | 3 |
| 8–9 | Excellent | 6 |
| 10 | Supérieur | 12 |

(MSRC 13 l.97-104, MSRC 13 l.166)

**Le MJ lance en secret.** Un marchand malhonnête annonce mieux que ce qu'il vend. Test d'Évaluation (+0) pour connaître la vraie qualité, ou (+20) avec 50 ou plus en Résistance à l'alcool. Raté : le MJ te trompe, d'autant plus que tu as raté. (MSRC 13 l.95)

**Une région renommée**, comme Kemperbad : deux lignes plus bas dans la table. (MSRC 13 l.95)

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

(MSRC 13 l.73-78)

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
| Blutroch | 2 | – | – |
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
| Walfen | 2 | 2 | Briques, Vivres |
| Weissbruck | 2 | 2 | Commerce, Produits de luxe |
| Wittgendorf | 2 | 1 | Subsistance |
| Wörlitz | 2 | 2 | Vivres |
| Wurfel | 1 | 2 | Vivres |

(MSRC 13 l.185-216, MSRC 13 l.219-246, MSRC 13 l.251-258, MSRC 13 l.262-270)

### Preuves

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

**Lecture du jeu.** Un membre engagé à gages coûte à sa compagnie, sans lui, 24 fois son Statut par semaine, la première semaine payée d'avance à l'embauche. Impayé, il part avec sa bourse. La part que le MJ règle est la règle optionnelle `gages-taux-pct`, 100 % par défaut. Une rencontre marquée dangereuse par son auteur fait tester le Commandement du meneur à son ouverture ; l'échec double la paie de la semaine (arbitrage du 2026-12-01, #5222).

**Écart de la table.** La table suit le barème sur cinq lignes. Le Docteur en médecine fait exception : 5/– × 24 = 6 CO, quand la table dit 5 CO (`LDB 75 l.15-22`). Le barème suit le texte.

**Omission documentée.** Le Mercenaire expérimenté « Demande un partage du butin au lieu d'une indemnité pour le danger » (`LDB 75 l.20`). Cette remarque d'un exemple de la table ne s'implémente pas : aucun partage du butin n'est modélisé.

**Sources RAW** : `LDB 75 l.5`, `l.7`, `l.15-22`. En 5e : [`../5e/avancement.md`](../5e/avancement.md#hirelings--paie).

**Voir aussi** : Hommes de main → [`avancement.md`](avancement.md#hommes-de-main--la-moitié-des-px-de-leur-joueur).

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

---

## Mercenaires sur mesure — AA 09

**Source :** AA 09 l.360-370, AA 09 l.375-381, AA 09 l.386-392, AA 09 l.397-399, AA 09 l.404-406, AA 09 l.411-415, AA 09 l.420-422, AA 09 l.427, AA 09 l.431-452, AA 09 l.456, AA 09 l.460-470, AA 09 l.475, AA 09 l.479-499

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

(AA 09 l.364-370)

- **Vétéran des aventures** : 10 de plus en Initiative ; 5 en CC, Force et Endurance. (AA 09 l.375)
- **Ses Compétences** : 10 de plus en Calme, Esquive et Corps à corps (Base ou Arme d'hast). (AA 09 l.377)
- **Il a** *Combat instinctif*, une arme simple ou une lance, un bouclier et une armure de cuir. (AA 09 l.379, AA 09 l.381)
- **Infirme** : 10 de moins en CC, CT, Initiative, Agilité et Dextérité ; 5 en Force et Endurance ; Mouvement −1. Toutes ses Compétences baissent de 10. (AA 09 l.397, AA 09 l.399)
- **Esprit ingénieux** : 10 de plus en Initiative et Intelligence ; 5 en Force Mentale et Sociabilité. (AA 09 l.411)
- **Ses Compétences** : 10 de plus en Intuition, Perception et Savoir (sa région). Il a une arme simple et une armure de mailles. (AA 09 l.413, AA 09 l.415)
- **Voyou repenti** : 10 de plus en Agilité et Dextérité ; 5 en CC et Sociabilité. (AA 09 l.386)
- **Ses Compétences** : 10 de plus en Discrétion (Urbaine), Escamotage et Perception. (AA 09 l.388)
- **Il a** *Criminel* et *Savoir-vivre (Criminels)*, 10 mètres de corde, des crochets et un masque. (AA 09 l.390, AA 09 l.392)
- **Vieux loup de mer** : 10 de plus en Force, Endurance et Agilité. (AA 09 l.404)
- **Ses Compétences** : 10 de plus en Natation, Ramer, Résistance à l'alcool et Voile. (AA 09 l.406)
- **Diamant brut** : 5 de plus partout, sauf en Endurance et en Intelligence. Et 3 Talents aléatoires. (AA 09 l.420, AA 09 l.422)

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

(AA 09 l.460-470)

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

(AA 09 l.431-452)

**†** : il subit les pénalités de cette amputation. (AA 09 l.427)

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

(AA 09 l.479-499)

### Preuves

> « Les mercenaires sont différents les uns des autres en termes de capacités. Faites un jet dans le tableau des variantes pour savoir si le mercenaire possède des bonus ou des pénalités qui modifient son profil de base. Les mercenaires n'ont pas forcément l'air d'être particulièrement compétents ou incompétents pour leur employeur au premier abord, mais le MJ peut donner des indices appropriés si les Personnages font passer des « entretiens d'embauche » à leurs mercenaires. » — AA 09 l.360

| Résultat du d100 | Variante | AA 09 l.362 |
|---|---|---|
| 01-25 | Le mercenaire a les performances attendues, n'appliquez pas de variante. | AA 09 l.364 |
| 26-40 | Le mercenaire a de l'expérience dans le domaine de l'aventure et sait se débrouiller seul. Appliquez la variante ; Vétéran des aventures. | AA 09 l.365 |
| 41-55 | Malheureusement, le mercenaire est infirme, faible ou a des capacités plus mauvaises que la moyenne pour toute autre raison, ; et il le cache à tout employeur potentiel. Appliquez la variante Infirme. | AA 09 l.366 |
| 56-69 | Le mercenaire est inhabituellement intelligent. Appliquez la variante Esprit ingénieux. | AA 09 l.367 |
| 70-85 | Le mercenaire a un passé criminel. Appliquez la variante Voyou repenti. | AA 09 l.368 |
| 86-95 | Le mercenaire a passé beaucoup de temps en mer. Appliquez la variante Vieux loup de mer. | AA 09 l.369 |
| 96-00 | Le mercenaire a peu d'expérience, mais beaucoup de potentiel. Appliquez la variante Diamant brut. | AA 09 l.370 |

| – | +5 | – | +5 | +5 | +10 | – | – | – | – | – | – |  | AA 09 l.375 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|

> « **Compétences :** Calme +10, Corps à Corps (Arme d'hast ou Base) +10, Esquive +10 » — AA 09 l.377

> « **Talents :** Combat instinctif » — AA 09 l.379

> « **Possessions :** arme simple ou lance, armure de cuir, bouclier » — AA 09 l.381

| – | +5 | – | – | – | – | +10 | +10 | – | – | +5 | – |  | AA 09 l.386 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|

> « **Compétences :** Discrétion (Urbaine) +10, Escamotage +10, Perception +10 » — AA 09 l.388

> « **Talents :** Criminel, Savoir-vivre (Criminels) » — AA 09 l.390

> « **Possessions :** 10 mètres de corde, jeu de crochets à serrure, masque » — AA 09 l.392

| –1 | –10 | –10 | –5 | –5 | –10 | –10 | –10 | – | – | – | – |  | AA 09 l.397 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|

> « **Compétences :** réduisez toutes les Compétences de 10 » — AA 09 l.399

| – | – | – | +10 | +10 | – | +10 | – | – | – | – | – | AA 09 l.404 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|

> « **Compétences :** Natation +10, Ramer +10, Résistance à l'alcool +10, Voile +10 » — AA 09 l.406

| – | – | – | – | – | +10 | – | – | +10 | +5 | +5 | – | AA 09 l.411 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|

> « **Compétences :** Intuition +10, Perception +10, Savoir (Région) +10 » — AA 09 l.413

> « **Possessions :** arme simple, armure de mailles » — AA 09 l.415

| – | +5 | +5 | +5 | – | +5 | +5 | +5 | – | +5 | +5 | – | AA 09 l.420 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|

> « **Talents :** générez 3 Talents de départ aléatoires supplémentaires comme pour un nouveau Personnage. » — AA 09 l.422

> « Les mercenaires ont tendance à avoir un peu roulé leur bosse et à avoir connu certaines épreuves dans leur vie. Faites un jet dans le tableau Particularités physiques pour savoir quelles marques cette existence a laissées sur le mercenaire. Le cas échéant, les mercenaires subissent les pénalités dues à une amputation décrites en page 180 de **WFJDR**. » — AA 09 l.427

| 01-06 | Le mercenaire a une apparence tout à fait ordinaire. | AA 09 l.431 |
|---|---|---|
| 07-08 | A perdu une main et porte un crochet (voir page 308 de ; WFJDR). | AA 09 l.432 |
| 09-10 | A perdu la partie inférieure de l'une de ses jambes et porte ; une fausse jambe (voir page 308 de WFJDR). | AA 09 l.433 |
| 11-12 | A perdu un œil. | AA 09 l.434 |
| 13 | Le mercenaire est lentement en train de développer une ; mutation. Le changement est subtil et progressif, mais ; dans 1d10 mois, il se sera tout à fait manifesté. | AA 09 l.435 |
| 14-19 | Très petit, trapu et poilu. Parfois pris pour un nain. | AA 09 l.436 |
| 20-25 | Plutôt grand, élancé et possédant une mystérieuse prestance ; aristocratique. Parfois pris pour un elfe. | AA 09 l.437 |
| 26-29 | Bave beaucoup et a du mal à parler pendant longtemps ; sans postillonner sur tous ceux qui se trouvent à proximité. | AA 09 l.438 |
| 30-32 | Timbre de voix aigu et agaçant. | AA 09 l.439 |
| 33-38 | Très beau physiquement. | AA 09 l.440 |
| 39-44 | Sourit d'un air mauvais et ricane constamment. Lui dire de ; garder son sérieux ne fait qu'empirer les choses. | AA 09 l.441 |
| 45-55 | Il est évident à sa peau que cette personne a ; survécu à une vérole. | AA 09 l.442 |
| 56-60 | Puanteur corporelle terrible qui semble défier toute ; tentative pour la masquer ou l'éliminer. | AA 09 l.443 |
| 61-65 | Grand et imposant, même si sa taille apparente n'implique ; pas nécessairement qu'il est réellement fort et résistant. | AA 09 l.444 |
| 66-70 | A perdu plus de la moitié de ses dents et celles qui restent ; sont plutôt décolorées et fragiles. | AA 09 l.445 |
| 71-75 | A toujours une expression et un timbre de voix furieux ; quelle que soit son humeur réelle. | AA 09 l.446 |
| 76-79 | Semble jeune alors qu'il est vieux ou vieux ; alors qu'il est jeune. | AA 09 l.447 |
| 80-83 | Porte un tatouage de sceau magique sur le bras. Refuse de ; dire comment ou pourquoi il l'a reçu. | AA 09 l.448 |
| 84-89 | Magnifique moustache, grosse barbe broussailleuse ou ; coupe de cheveux complexe et colorée. | AA 09 l.449 |
| 90-94 | Porte beaucoup de bijoux en toc. | AA 09 l.450 |
| 95-99 | Grosse excroissance brune sur le nez ou la joue. | AA 09 l.451 |
| 00 | Ressemble énormément à quelqu'un que les Personnages ; connaissent. | AA 09 l.452 |

> « La plupart des mercenaires se montrent raisonnables dans leur travail car ils savent que pour obtenir des contrats, ils doivent entretenir une réputation de travailleur fiable et rester en bons termes avec leurs employeurs. Cela dit, quand il passe un accord avec un mercenaire, l'employeur prend le risque de devoir supporter quelques réserves et pratiques douteuses. Faites un jet dans le tableau Conscience professionnelle pour voir comment le mercenaire aborde son métier. » — AA 09 l.456

| 01-25 | Le mercenaire donne une journée de travail honnête en ; échange d'une paie journalière honnête. | AA 09 l.460 |
|---|---|---|
| 26-30 | Ne travaille que dans sa région locale et ne ; veut voyager nulle part. | AA 09 l.461 |
| 31-36 | Si l'employeur indique ou suggère que le travail va se ; prolonger sur une longue période, mais cesse ensuite ; de faire appel au mercenaire, ce dernier lui en veut ; énormément et s'efforce de ternir sa réputation. | AA 09 l.462 |
| 37-40 | Ambitieux et diligent. S'acquitte toujours bien de sa ; tâche et cherche des occasions d'accomplir des tâches ; supplémentaires et d'acquérir de l'expérience. | AA 09 l.463 |
| 41-55 | N'aime pas que l'employeur lui demande de travailler les ; Marktags et les Festags. Exige d'être payé le double s'il ; doit être en service ces jours-là. | AA 09 l.464 |
| 56-60 | Le mercenaire est un escroc qui exige d'être payé d'avance. ; Que les Personnages cèdent ou non, il ne sera pas là quand il ; aura réellement du travail à faire. | AA 09 l.465 |
| 61-72 | Le mercenaire est quelque peu imbu de sa personne ; et demande 10 % de plus que le prix habituel ; pour ce type d'employé. | AA 09 l.466 |
| 73-85 | Le mercenaire a pour philosophie d'en faire le ; moins possible. L'employeur doit réussir un Test de ; Commandement Difficile (–20) quand il lui donne des ; instructions, sinon l'employé bâcle tout ce qu'il peut. | AA 09 l.467 |
| 86-89 | Horrible bureaucrate et extrêmement tatillon sur les ; procédures. Veut que tout soit couché par écrit avant ; d'accepter un travail, même s'il ne sait pas lire. | AA 09 l.468 |
| 90-95 | A le sentiment que même si le travail est important, il ; passe après les expériences intéressantes et peut très bien ; abandonner son poste s'il est exposé à une distraction ; suffisante. | AA 09 l.469 |
| 96-00 | Dès que l'employeur a le dos tourné, ce mercenaire arrête ; de travailler. | AA 09 l.470 |

> « Les mercenaires peuvent se révéler un peu excentriques et difficiles à vivre, même si certains sont sociables et font d'excellents compagnons de voyage. Faites un jet dans le tableau Traits de personnalité pour déterminer le caractère du mercenaire. » — AA 09 l.475

| 01-05 | Le mercenaire n'a pas d'habitude étrange et est doté d'une personnalité équilibrée. | AA 09 l.479 |
|---|---|---|
| 06-10 | Cherche constamment à être considéré en s'attribuant le mérite de toutes les actions réussies et en accusant les autres de ses échecs. | AA 09 l.480 |
| 11-14 | Enjoué et animé lors de la première rencontre, mais devient morose et critique par la suite. | AA 09 l.481 |
| 15-19 | Commet compulsivement de petits vols. S'il est accusé d'un délit, il affirme immédiatement que le halfling le plus proche est coupable. | AA 09 l.482 |
| 20-24 | Croyances religieuses pieuses. Obéit aux commandements de sa divinité favorite avec davantage de diligence moralisatrice qu'un ; grand prêtre. Ne restera pas au service de quelqu'un dont les valeurs ne correspondent pas à celles de sa religion. | AA 09 l.483 |
| 25-28 | Se tient toujours trop près des autres et les touche sans leur demander leur avis. | AA 09 l.484 |
| 29-32 | Parle constamment, constamment de middenball. Devinez avec qui les Percuteurs de la Porte Sud ont signé pour la prochaine ; saison ? Vous vous rendez compte, Wolfgardt Hoffstedder ! Vous savez ce que ça va changer pour leurs célèbres quatre premières ; formations offensives ? Elles vont vraiment devenir inarrêtables ! Le coach des Ingénieurs va passer des nuits blanches à essayer de ; trouver comment contrer ça ! Middenball, middenball, middenball ! | AA 09 l.485 |
| 33-36 | Obsédé par l'histoire de la guerre. Lit tout ce qu'il trouve sur les conflits, les généraux et les champs de bataille chaque fois qu'il ; en a l'occasion. Connaît le nom de 16 modèles de hallebarde différents. Se prend pour un stratège de génie, mais se révèle à peu ; près aussi stratégique qu'une brique jetée d'une fenêtre. | AA 09 l.486 |
| 37-40 | Très attaché à sa famille. Ses enfants lui manquent. Il passe les moments calmes à contempler avec mélancolie le portrait de son ; conjoint niché dans son médaillon en argent. | AA 09 l.487 |
| 41-45 | Souffre d'une Corruption mentale (voir page 185 de WFJDR). | AA 09 l.488 |
| 46-50 | Pingre. Ne se préoccupe pas tellement de l'importance de son salaire, mais ne supporte pas de dépenser l'argent qu'il gagne. | AA 09 l.489 |
| 51-55 | Très fiable sauf s'il subit un État Brisé pour quelque raison que ce soit. Il gère ce traumatisme en tombant dans une addiction à ; la mystracine qui était jusque-là sous contrôle. | AA 09 l.490 |
| 56-60 | Plutôt prétentieux sur le plan intellectuel. Cite Leonardo da Miragliano et Jacopo Tarradasch toutes les dix phrases. Suggère de ; partir à l'aventure dans des pays étrangers pas parce qu'il pense que ce sera lucratif, mais parce qu'il a beaucoup entendu parler de ; la délicieuse et authentique gastronomie locale. | AA 09 l.491 |
| 61-65 | Clame bruyamment son avis sur un problème social en vogue au sujet duquel son opinion est passionnée. | AA 09 l.492 |
| 66-71 | Transporte avec lui un luth bon marché qui sonne constamment désaccordé. Le sort pour pousser la chansonnette à la moindre occasion. | AA 09 l.493 |
| 72-75 | Mythomane terrifié à l'idée d'admettre qu'il a fait quoi que ce soit de mal et qui méprise tout le monde. | AA 09 l.494 |
| 76-79 | Incapable d'occuper un poste de commandement, mais fournit constamment des conseils inutiles à ceux qui occupent ces postes. | AA 09 l.495 |
| 80-86 | Enthousiaste et créatif avec beaucoup d'idées. Ces idées ne sont pas toutes constructives, mais certaines en valent la peine et il est ; satisfait si ses camarades les adoptent, sans pour autant désirer de louanges ou de récompense. | AA 09 l.496 |
| 87-92 | Mécréant et fier de l'être. Ne respecte pas les croyances spirituelles des autres et fait pleuvoir un dédain cynique sur toute conversation ; parlant de principes ou de valeurs. | AA 09 l.497 |
| 93-96 | Insolent et se moque de tous ceux qui l'entourent. Pense que les gens qui sont offensés devraient arrêter de pleurnicher pour rien. ; Cependant, il est lui-même très susceptible et trouve intolérables les taquineries même les plus gentilles envers lui. | AA 09 l.498 |
| 97-00 | Imperturbable face au danger et aux épreuves. A déjà tout vu et son regard infiniment blasé le prouve. | AA 09 l.499 |
