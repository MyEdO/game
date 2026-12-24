# Atlas RAW — Activités & Événements (Entre deux aventures)

> Base de connaissance des **règles WFRP4 (RAW)**, consolidées sur les livres autorisés, à usage d'agent
> (vérifier que le code respecte le RAW). Chaque règle cite sa source `LIVRE NN l.X-Y`
> (NN = préfixe du fichier de chapitre, l = lignes du `.md` source). **Voir aussi** tisse les renvois
> entre règles ; **Implémente** référence l’état calculé du topic dans le rapport pur.
> Conventions d'abréviation : voir [`sources.md`](../sources.md).
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

---

## Sommaire

- [Cadre général « Entre deux aventures »](#cadre-général--entre-deux-aventures-)
- [Tableau des Événements (d100)](#tableau-des-événements-d100)
  - [Trahison, L'Étreinte de Morr](#trahison-létreinte-de-morr)
  - [Météo radieuse](#météo-radieuse)
  - [Paix et sérénité](#paix-et-sérénité)
  - [Eh ! Tu as renversé ma pinte, Rien à signaler](#eh--tu-as-renversé-ma-pinte-rien-à-signaler)
  - [Allié inculpé](#allié-inculpé)
  - [Enchères ésotériques](#enchères-ésotériques)
  - [Imprévu](#imprévu)
  - [Météo défavorable](#météo-défavorable)
  - [Maladie pernicieuse](#maladie-pernicieuse)
  - [Colporteur](#colporteur)
  - [Animal domestique malade](#animal-domestique-malade)
  - [Soupçonné d'hérésie](#soupçonné-dhérésie)
  - [Considération inattendue](#considération-inattendue)
- [Argent à gaspiller](#argent-à-gaspiller)
- [Devoirs et Responsabilités](#devoirs-et-responsabilités)
  - [Avec le pouvoir (Niveaux 3-4)](#avec-le-pouvoir-niveaux-3-4)
  - [Amélioration Elfique / Prestige Elfique](#amélioration-elfique--prestige-elfique)
- [Activités Répandues (LDB 23)](#activités-répandues-ldb-23)
  - [Apprentissage Particulier](#apprentissage-particulier)
  - [Artisanat](#artisanat)
  - [Changement de Carrière](#changement-de-carrière)
  - [Consulter Un Expert](#consulter-un-expert)
  - [Dressage](#dressage)
  - [Entraînement](#entraînement)
  - [Faites-moi une Faveur !](#faites-moi-une-faveur-)
  - [Invention !](#invention-)
  - [Opérations Bancaires](#opérations-bancaires)
  - [Passer Commande](#passer-commande)
  - [Revenus](#revenus)
- [Activités de Classe (LDB 23)](#activités-de-classe-ldb-23)
  - [Dernières Nouvelles (Itinérants, Riverains)](#dernières-nouvelles-itinérants-riverains)
  - [Entraînement au Combat (Guerriers, Itinérants)](#entraînement-au-combat-guerriers-itinérants)
  - [Observer Une Cible (Roublards)](#observer-une-cible-roublards)
  - [Recherche de Savoir (Lettrés)](#recherche-de-savoir-lettrés)
  - [Réputation (Citadins, Courtisans, Lettrés)](#réputation-citadins-courtisans-lettrés)
  - [Semer la Dissension (Citadins, Ruraux)](#semer-la-dissension-citadins-ruraux)
- [Activités de Guerrier — AA Annexe II](#activités-de-guerrier--aa-annexe-ii)
- [Activités de Bataille — ADE II 8](#activités-de-bataille--ade-ii-8)
- [Activités de Voyage — EDOC 5](#activités-de-voyage--edoc-5)
- [Nouvelle Activité : Convalescence — ADE II Annexe I](#nouvelle-activité--convalescence--ade-ii-annexe-i)
- [Règles optionnelles connexes](#règles-optionnelles-connexes)
- [Voir aussi](#voir-aussi)

- **La Mer des Griffes (MDG)** <!-- MDG-INTEGRATION -->
- **Activités en mer (MDG 15)** — 1 Activité/Personnage par semaine de 8 jours à bord ; règles d'interlude *Argent à gaspiller / Avec le pouvoir / Amélioration elfique* suspendues ; liste LDB/AA réalisable ; *Semer la dissension* contre les officiers = −2d10 Moral.
- **Commerce d'opportunité** — investir jusqu'à la valeur d'Encombrement libre en CO ; Test étendu de Marchandage Complexe (−10), 10 DR, 3 tentatives ; gains −tout / −moitié / +10 % / +20 %.
- **Cartographie** — Métier (Cartographe) Complexe (−10), 2 ports ; carte = DR en CO + 2 DR d'Orientation ; option Planque (découverte sur 50 ou moins).
- **Entraînement d'équipage** — Commandement Difficile (−20) + Compétence Difficile (−20) ; +DR(Commandement) à l'équipage PNJ, plafonné aux Augmentations de l'instructeur ; 2 pistoles d'argent/membre.
- **Entretien du navire** — au port (mer −20, chantier +20) ; Métier (Charpentier/Constructeur) Intermédiaire pour l'Usure, Difficile (−20) pour les Critiques ; pièces détachées = Taille du navire, 2 Enc/5 Blessures réparées.
- **Aldorf, la Couronne de l'Empire (ACE)** <!-- ACE-INTEGRATION -->
- **Activités à Altdorf (ACE Annexe I)** — 5 Activités gate `where: altdorf` (proposables SEULEMENT à Altdorf) : Pénitence, Entraînement avec une arme inhabituelle, Tester des objets magiques, Mécénat, Recherche universitaire.
- **Pénitence** — Prière Accessible (+20) ; succès −1 Péché (−2 sur Impressionnant/+4 DR ou mieux) ; échec → État Exténué 1er jour prochaine aventure ; Maladresse → Test Colère des dieux à la place.
- **Entraînement avec une arme inhabituelle** — Corps à corps ou Projectiles Complexe (−10) selon l'arme ; succès = arme maîtrisée, échec = recommencer au prochain interlude.
- **Tester des objets magiques** — Recherche Complexe (−10) ; DR ≥ +4 = plein potentiel + dangers, DR 0 à +3 = fonction principale, échec = rien, échec ≤ −4 = Exposition mineure à la Corruption.
- **Mécénat** — variante d'Opérations bancaires, mise ≥ 5 CO, retrait par Évaluation Intermédiaire (+0) ; bandes de DR de +20 % de profit à perte totale + inspecteur/répurgateur.
- **Recherche universitaire** — Recherche Intermédiaire (+0) ; chaque +DR = −100 PX sur le prix d'un sort (mini 100 PX), achat immédiat requis.

---

## Cadre général « Entre deux aventures »

**Source :** LDB 22 l.3-5, LDB 23 l.1-11.

> « Cela peut prendre plusieurs séances de jeu, mais finalement toutes les aventures s'achèvent. Vous
> pouvez alors passer plusieurs semaines durant lesquelles votre Personnage n'a plus rien à faire avant
> le début de la prochaine aventure. »

Séquence obligatoire :

1. **Lancer 1d100** sur le Tableau des Événements (un tirage par Personnage — LDB 22 l.5).
2. **Dépenser l'argent** de la dernière aventure (voir *Argent à gaspiller*).
3. **Choisir les Activités** (max 1/semaine, max 3 au total — LDB 23 l.5).
4. **Résoudre les conséquences** avant la prochaine aventure.

> « Chaque règle de ce chapitre est optionnelle. » — LDB 21 l.110 (sous le titre `# OPTION : TOUT EST FACULTATIF`, LDB 21 l.108 — l'extraction ouvre la section « Entre deux aventures » en fin de `21 - Psychologie.md`).

**Règle maison recommandée :** la règle optionnelle peut être désactivée entièrement (flag `interlude-actif`, entrée de `src/data/reglesOptionnelles.json` lue par `src/engine/policy.ts`).

---

## Tableau des Événements (d100)

**Source :** LDB 22 l.11-135.

Lancer **1d100** par Personnage. Certains événements n'affectent que le Personnage tirant, d'autres le groupe entier.

| d100 | Événement | Mécanique clé |
|------|-----------|---------------|
| 01–03 | **Allié Inculpé** | Savoir (Loi) Accessible (+20) = 1 Activité ; ou 3 Activités groupe = disculpé. Succès → Faveur Majeure. Échec → allié pendu. |
| 04–06 | **Enchères Ésotériques** | Payer 10 CO → vieux livre ; Lettrés : +20 aux Tests *Recherche de Savoir*. |
| 07–10 | **Trahison !** | Un ami/parent/allié se retourne. Influence la prochaine aventure. |
| 11–14 | **Imprévu** | Monture enfuie → Dressage (Cheval) Accessible (+20). Échec = monture perdue. Sans monture : ampoule (cosmétique). |
| 15–18 | **Eh ! Tu as Renversé Ma Pinte !** | Conflit local, un PNJ cherche vengeance. |
| 19–21 | **Répression du Crime** | Voleurs : aucun Revenu liquide ; Opérations Bancaires → dépôt Haut Risque uniquement. |
| 22–25 | **Le Prévôt Arrive** | Tous perdent **30 %** de leur argent avant les Activités. |
| 26–29 | **Fausse Monnaie** | 1/5 des pièces concerné. Opérations Bancaires : −20 % de l'argent placé ; Revenus : −20 %. |
| 30–33 | **Profits Abondants** | Riverains : +50 % sur l'Activité *Revenus*. |
| 34–36 | **Un Homme Averti En Vaut Deux** | Présage cryptique : **+1 Point de Chance max** pour la prochaine aventure. |
| 37–40 | **Festivités** | Perd **1 Activité** (fête locale). |
| 41–44 | **Météo Défavorable** | Compétences sociales −10 prochaine aventure ; nourriture +20 %. |
| 45–48 | **Météo Radieuse** | Peut ajouter **1 nouvelle Ambition**. |
| 49–52 | **Mauvaise Récolte** | Ruraux : aucun Revenu. Nourriture ×2 dans la région pour la prochaine aventure. |
| 53–56 | **Maladie Pernicieuse** | Test d'**Endurance Facile (+40)**. Échec → contracte le **Flux Sanglant** (LDB 20). |
| 57–60 | **Complications Monstrueuses** | *Revenus* bloqués jusqu'à résolution. Chaque Personnage peut sacrifier 1 Activité pour régler la menace (joué en scène) ; succès → 1 *Revenus* gratuit. |
| 61–63 | **L'Étreinte de Morr** | Mort d'un parent/ami/allié. Causes naturelles ou sinistres. |
| 64–65 | **Nouvelle Lune** | Voleurs : +20 % sur l'Activité *Revenus*. |
| 66–67 | **Vieilles Dettes** | Une Faveur Importante/Majeure s'active. Perd 1 Activité en préparation. |
| 68–69 | **Opportunité de Passage** | Citadins & Ruraux : +50 % d'argent via *Revenus*. |
| 70–71 | **Paix et Sérénité** | Pleine forme au début de la prochaine aventure. |
| 72–73 | **Colporteur** | 3 sc → +10 à tous les Tests *Dernières nouvelles*. |
| 74–76 | **Animal Domestique Malade** | Test **Soin aux animaux Intermédiaire (+0)**. Échec → animal meurt. |
| 77–79 | **Mise À Sac** | Planque dévalisée avant toute *Opérations bancaires*. Si < 1 CO → équipement le plus précieux aussi volé. |
| 80–82 | **Émeutes** | Courtisans : aucun *Revenus*. Banques réputées → vérifier faillite immédiate. *Semer la dissension* : +10 à tous les Tests. |
| 83–85 | **Kleptomane** | Perd **50 %** de l'argent de la dernière aventure. |
| 86–88 | **Soupçonné d'Hérésie** | Test **Charme Très Difficile (−30)**. Échec → gagne un Répurgateur comme némésis. |
| 89–91 | **Suspect** | Tous renoncent à 1 Activité (profil bas). Voleurs : aucun *Revenus* jusqu'à la prochaine aventure. |
| 92–94 | **Rien À Signaler** | Début d'aventure avec un appétit pour le risque. |
| 95–97 | **Considération Inattendue** | Récompense d'un PNJ aidé par le passé. Peut être un objet ou une bourse (disponible à la prochaine aventure). |
| 98–00 | **Mercenaires Particuliers** | Entraînement/Apprentissage particulier, Compétences et Talents **martiaux** : −20 % des coûts (LDB 22 l.135). *Entraînement au Combat* : +20 % à tout Test adapté. |

**Implémente :** [État calculé](../implemente.generated.md#4eactivitestableau-des-evenements-d100)

### Trahison, L'Étreinte de Morr

**Source :** LDB 22 l.18-20, l.77-79.

> « Un ami, un parent ou un allié se retourne contre vous, et les répercussions auront une influence sur votre prochaine aventure. Si vous n'avez pas d'amis, de famille ou d'alliés, votre temps libre est alors merveilleusement calme […]. »

> « L'un des parents, amis ou alliés du Personnage meurt. […] »

Valeur maison (MyEdO/game#7618) : le proche est l'un des Contacts du héros ([Contacts](contacts.md)), tiré au hasard. La Trahison fait tomber leur relation à Froide ; l'Étreinte de Morr le tue. Un héros sans Contact n'y perd rien.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitestrahison-l-etreinte-de-morr)

### Météo radieuse

**Source :** LDB 22 l.58-60.

> « Vous pouvez ajouter une nouvelle Ambition. »

Valeur maison (MyEdO/game#7618) : le héros qui la tire ajoute, quand il veut, une Ambition à celle qu'il a en cours, à court ou à long terme. Tant qu'il en tient deux, chacune se change séparément ; une fois l'une d'elles accomplie, la place n'en tient de nouveau qu'une.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesmeteo-radieuse)

### Paix et sérénité

**Source :** LDB 22 l.93-95.

> « Vous serez en pleine forme au début de votre prochaine aventure. »

Valeur maison (MyEdO/game#7618) : en pleine forme, toutes ses Blessures guéries et plus aucun Exténué.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitespaix-et-serenite)

### Eh ! Tu as renversé ma pinte, Rien à signaler

**Source :** LDB 22 l.26-28, l.125-127.

L'offensé que le meneur désigne et sa vengeance appartiennent à la campagne ; l'Événement tient en une ligne de journal, comme la némésis de *Soupçonné d'hérésie* (MyEdO/game#7618). *Rien à signaler* ne donne aucune règle.

**Implémente :** [État calculé](../implemente.generated.md#4eactiviteseh-tu-as-renverse-ma-pinte-rien-a-signaler)

### Allié inculpé

**Source :** LDB 22 l.10-12.

> « Un Personnage avec une Licence de la Guilde de Droit peut dépenser une Activité pour libérer l'allié en réussissant un Test de **Savoir (Loi) Accessible (+20)**. À défaut, trois Activités dépensées par le groupe le disculperont […]. Si l'allié est libéré, gagnez une Faveur Majeure […]. Dans le cas contraire, l'allié sera pendu ! »

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesallie-inculpe)

### Enchères ésotériques

**Source :** LDB 22 l.14-16.

> « Si vous êtes capable de payer le prix demandé de 10 CO, le livre est à vous ! […] les Personnages Lettrés qui tentent une Activité *Recherche de Savoir* gagnent +20 à leur Test. »

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesencheres-esoteriques)

### Imprévu

**Source :** LDB 22 l.22-24.

> « Si vous réussissez un Test de **Dressage (Cheval) Accessible (+20)**, votre animal bien dressé revient vers la main qui le nourrit. Si vous échouez, votre destrier est parti […]. »

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesimprevu)

### Météo défavorable

**Source :** LDB 22 l.54-56.

> « Pour la prochaine aventure, tous les Tests de Compétences sociales subissent une pénalité de -10 […] et le prix des aliments augmente de 20 % […]. »

Valeur maison (MyEdO/game#7618) : un Test de Compétence sociale est un Test de Sociabilité ; la pénalité suit chaque héros qui vit l'intermède, une seule fois même si deux d'entre eux tirent l'Événement ; un héros de réserve ou détenu, absent de l'intermède, n'y est pas soumis.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesmeteo-defavorable)

### Maladie pernicieuse

**Source :** LDB 22 l.66-68.

> « Faites un Test d'**Endurance Facile (+40)**. Sur un succès, la maladie vous épargne. […] Contractez le Flux Sanglant […]. »

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesmaladie-pernicieuse)

### Colporteur

**Source :** LDB 22 l.97-99.

> « Pour le prix d'un pichet de bière – 3sc –, vous recevez un bonus de +10 pour toutes les Activités *Dernières nouvelles* que vous tentez. »

**Implémente :** [État calculé](../implemente.generated.md#4eactivitescolporteur)

### Animal domestique malade

**Source :** LDB 22 l.101-103.

> « Faites un Test de **Soin aux animaux Intermédiaire (+0)**. Sur un succès, votre animal s'en sort. Sinon, la malheureuse créature meurt. »

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesanimal-domestique-malade)

### Soupçonné d'hérésie

**Source :** LDB 22 l.117-119.

> « Il faut un Test de **Charme Très Difficile (-30)** pour convaincre le chasseur de votre innocence. Sinon, cela signifie que vous avez gagné une némésis […]. »

**Implémente :** [État calculé](../implemente.generated.md#4eactivitessoupconne-d-heresie)

### Considération inattendue

**Source :** LDB 22 l.129-131.

> « Les marques de reconnaissance peuvent varier d'un simple objet de grande qualité à une bourse d'argent (disponible au début de la prochaine aventure). »

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesconsideration-inattendue)

---

## Argent à gaspiller

**Source :** LDB 23 l.14-19.

> « Après avoir effectué un lancer sur le Tableau des Événements, vous pouvez dépenser l'argent avec
> lequel vous avez terminé la dernière aventure. […] tout l'argent restant à votre Personnage est
> considéré dépensé. En totalité. »

L'argent non sécurisé (voir *Opérations Bancaires*) disparaît avant la prochaine aventure. Les Revenus sont crédités **après** le gaspillage (LDB 23 l.191 : « vous est seulement remis une fois que vous avez disposé de l'argent de votre dernière aventure »).

Implémenté sous la règle optionnelle maison `argent-a-gaspiller`, désactivée par défaut (LDB 21 l.108-110 ; arbitrage du 2026-12-18, verbatim au champ `maison`, MyEdO/game#7129) : sans elle, la clôture de l'interlude paie les intérêts d'Entreprise (ADE3 07 l.19), et chaque jour de son repos la compagnie de chaque héros paie le coût d'un jour de son Statut tenu (LDB 57 l.36), ou le héros passe à l'entretien ordinaire. Le travail au tour de campagne n'est pas un entre-deux : il n'y a ni gaspillage ni clôture.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesargent-a-gaspiller)

---

## Devoirs et Responsabilités

**Source :** LDB 23 l.22-56.

Les Personnages peuvent **perdre des Activités** à cause de leur Carrière, Statut ou race.

### Avec le pouvoir (Niveaux 3-4)

**Source :** LDB 23 l.31-37.

Si un Personnage a atteint le **Niveau 3 ou 4** de son Évolution de Carrière et **n'entreprend pas l'Activité *Revenus*** :

> « vous baissez d'un Niveau dans votre Évolution de Carrière ; vous repassez du quatrième Niveau au
> troisième, ou du troisième au deuxième. Cela ne coûte aucun Point d'Expérience. »

Le Statut inférieur entraîne des Revenus moindres lors des futures Activités. Pour récupérer le Niveau perdu : payer à nouveau le coût en PX.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesavec-le-pouvoir-niveaux-3-4)

### Amélioration Elfique / Prestige Elfique

**Source :** LDB 23 l.40-56.

Les Personnages **elfes** doivent entreprendre **1 Activité** supplémentaire pour maintenir le contact avec les leurs (rapports aux agents d'Ulthuan ou aux espions du roi asraï). Cette Activité n'offre aucun avantage mécanique.

**Restriction :** les elfes ne perdent cette Activité **que si la durée entre deux aventures est d'au moins trois semaines** (LDB 23 l.56). Un elfe dispose donc toujours d'au moins deux Activités.

> « Évidemment, si vous pensez que cela pénalise injustement un Personnage elfe, ou rend le jeu moins
> amusant, n'hésitez pas à ignorer une ou deux restrictions. » — LDB 23 l.54.

**Règle optionnelle :** flag `interlude-devoir-elfique` (`src/engine/policy.ts` l.342-348).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesamelioration-elfique-prestige-elfique)

---

## Activités Répandues (LDB 23)

**Source :** LDB 23 l.59-250.

> « Vous pouvez entreprendre un maximum d'une Activité par semaine, et vous pouvez tenter un **maximum
> de trois Activités** au total, et ce, quelle que soit la durée de la période entre deux aventures. »
> — LDB 23 l.5.

N'importe quel Personnage peut tenter n'importe quelle Activité de Classe, mais hors de sa Classe la Difficulté monte d'un Niveau (LDB 23 l.197).

---

### Apprentissage Particulier

**Source :** LDB 23 l.67-72.

Apprendre un Talent **en dehors de sa Carrière**, avec un tuteur. Nécessite un tuteur (chercher via *Consulter un expert* si le Talent est obscur ou hors grande ville).

**Coût tuteur :** `2D10 pistoles d'argent par tranche de 100 PX` que coûte l'achat du Talent.

**Test :** Difficile (−20) avec la Caractéristique ou Compétence la plus pertinente (selon MJ).

- Succès → Talent appris.
- Échec → peut réessayer à une future Activité ; gagne **+10 par tentative ratée**.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesapprentissage-particulier)

---

### Artisanat

**Source :** LDB 23 l.75-103.

Créer de l'équipement du Guide de l'équipement (LDB 11) si le Personnage possède la Compétence Métier appropriée, avec outils et atelier adéquats.

**Matériaux :** coûtent **un quart du prix** de l'équipement (à acheter avant l'Activité — LDB 23 l.76).

**Test étendu de Métier** — Difficulté selon Disponibilité :

| Disponibilité | Difficulté |
|---------------|------------|
| Commune | Accessible (+20) |
| Limitée | Intermédiaire (+0) |
| Rare | Complexe (−10) |
| Exotique | Très difficile (−30) |

**DR requis** selon prix courant :

| Prix courant | DR |
|--------------|----|
| Bronze | 5 |
| Argent | 10 |
| Or | 15+ |

**Modificateurs de DR :**
- Chaque **Défaut** diminue de moitié le nombre de DR requis.
- Chaque **Atout** ajoute +5 (ajouté **après** avoir appliqué les Défauts).

Chaque Activité *Artisanat* = un lancer de Test étendu. Le travail inachevé se conserve.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesartisanat)

---

### Changement de Carrière

**Source :** LDB 23 l.105-108.

Avec accord du MJ :
- Carrière actuelle **achevée** → changement gratuit vers tout Niveau compatible.
- Carrière **non achevée** → coûte **100 PX**.

Le temps illustre présentations, pots-de-vin, licences, etc.

**Implémente :** [État calculé](../implemente.generated.md#4eactiviteschangement-de-carriere)

---

### Consulter Un Expert

**Source :** LDB 23 l.111-126.

En deux étapes :

1. **Localiser l'expert :** Test **Ragot Intermédiaire (+0)** (Difficulté selon taille de la ville). Succès = expert qualifié trouvé. Échec = charlatan local.
2. **Consulter :** le convaincre peut demander un Test **Charme**, un don au Temple de Verena, ou une Faveur (Mineure à Importante selon la difficulté du sujet).

Sur succès d'une consultation de savoir : gagne une **Relance Experte** (utilisable uniquement pour un Test lié à ce savoir, avant la fin de la prochaine aventure).

Une relation établie avec un expert = consultable gratuitement (sans Activité) lors des futurs interludes.

> « Le Personnage peut bien sûr refuser de traiter avec une source aussi douteuse, mais vous ne saurez jamais si vous avez trouvé la perle rare. » — LDB 23 l.118

**Lecture du jeu.** Le Test de Ragot se tire caché : le journal dit « jet caché », sans dé ni issue, et rien ne le relance. Réussi ou raté, il fait connaître un expert nommé, avec un métier et une Relance experte. Celle d'un beau parleur trompe : elle garde le pire de deux dés, sans le dire, et il trompe encore à chaque consultation. L'expert connu se consulte ensuite sans dépenser d'Activité (`LDB 23 l.126`) ; en chercher un autre redemande le Test et l'Activité, et le nouveau prend la place du précédent. « Engager votre expert » le fait entrer au groupe, à gages → [`economie.md`](economie.md#mercenaires--paie-au-statut-et-paie-double-du-danger).

**[au MJ]** Valeurs maison. Le livre donne « carte blanche » au MJ sur le conseil du beau parleur (`LDB 23 l.118`) : c'est la relance trompeuse, et il ouvre comme un vrai les Activités qui exigent un expert. Qui l'on trouve se tire à 1d4 plus la taille du lieu, de 1 pour un hameau à 4 pour une grande ville : jusqu'à 4 un herboriste, 5 ou 6 un apothicaire, au-delà un érudit, tous de troisième Niveau (table `experts`). L'expert ne demande rien pour parler (`LDB 23 l.120`).

**Omission documentée.** Le Magister des Collèges de Magie (`LDB 23 l.122`) n'est pas dans la table : ses sorts ne se tirent pas. L'Érudit de Verena y est l'Érudit, aucune Carrière ne portant ce métier.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesconsulter-un-expert)

---

### Dressage

**Source :** LDB 23 l.129-130.

Test **Dressage Accessible (+20)**. Succès → ajouter 1 Compétence à un animal, choisie parmi les Traits **Dressé** (LDB 85 p.339).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesdressage)

---

### Entraînement

**Source :** LDB 23 l.133-136.

S'entraîner dans une Compétence ou Caractéristique **en dehors de la Carrière**, avec tuteur.

**Coûts :**
- Compétences de Base + Caractéristiques : PX + **1D10 sous de cuivre** (où PX = coût en PX de l'Augmentation).
- Compétences Avancées : **double** du montant ci-dessus.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesentrainement)

---

### Faites-moi une Faveur !

**Source :** LDB 23 l.140-151.

Système transversal aux Activités : une **Faveur** est un engagement futur accepté en échange d'une aide immédiate. Briser une Faveur : réputation ternie, Niveau réduit de 1 (minimum 0) si la rumeur se répand.

**Niveaux de Faveur :**

| Niveau | Description | Résolution |
|--------|-------------|------------|
| **Mineure** | Mission simple, quelques heures | 1 Activité |
| **Majeure** | Entreprise longue et risquée, plusieurs semaines, peut impliquer un voyage | 2+ Activités consécutives |
| **Importante** | Risque mortel, mois de voyage, violence extrême probable | Joué comme aventure complète (pas via Activités) |

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesfaites-moi-une-faveur)

---

### Invention !

**Source :** LDB 23 l.154-162.

En deux étapes :

**1. Planifier :** décider quels équipements combiner. Test **Métier (Ingénieur)** — Difficulté selon l'extravagance (MJ). Succès → DR obtenus = bonus DR à la phase Construction.

**2. Construire :** via *Artisanat* ou *Passer commande*.
- *Artisanat* : Test Très difficile (−30) ; matériaux = 2× le prix courant des équipements à combiner ; Disponibilité = celle de l'équipement le plus limité.
- *Passer commande* : trouver d'abord un expert (*Consulter un expert*) ; coût = 6× le prix courant des équipements à combiner.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesinvention)

---

### Opérations Bancaires

**Source :** LDB 23 l.165-176.

Permettent de **sauver des fonds** pour la prochaine aventure (sinon perdus selon *Argent à gaspiller*). Deux options :

**Investir (Statuts Or et Argent uniquement) :**
- Choisir un *Indice* d'intérêts entre 1 et 10 (ou lancer 1d10). C'est à la fois le taux d'intérêts (%) et le risque de faillite.
- Retrait → autre Activité *Opérations bancaires* → lancer 1d100 : si résultat ≤ Indice → **faillite, argent perdu** ; sinon → fonds + intérêts.

**Planque (tous Personnages) :**
- Cacher sur soi, dans un matelas ou enterré.
- Pas d'intérêts.
- Retrait avant aventure : sans Activité.
- Lancer 1d100 : si résultat ≤ 10 → **planque découverte, argent perdu** ; sinon → somme intacte.

> *Exemple verbatim* — « Gerhard décide de placer son argent dans la prestigieuse banque privée Bent, Crooke & Scarper. Le MJ lance 1d10 avec un résultat de 6. Gerhard gagnera 6 % d'intérêts sur son placement (12 pistoles d'argent), et la banque fera faillite s'il fait 6 ou moins en lançant le d100 quand il tentera d'effectuer un retrait. »

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesoperations-bancaires)

---

### Passer Commande

**Source :** LDB 23 l.179-184.

Acquérir des objets de rareté **Exotique** (ou très spécialisés, jamais en stock). Nécessite connaître un fournisseur — sinon, faire d'abord *Consulter un expert*.

**Coût :** prix de l'objet à la commande.

**Délai :** l'objet est livré **après la prochaine aventure** (= au début de l'interlude suivant, LDB 23 l.182).

Un seul objet Exotique par Activité *Passer commande*.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitespasser-commande)

---

### Revenus

**Source :** LDB 23 l.187-193 + LDB 08 l.106-122 (table Gagner de l'argent grâce au Statut).

Gagner de l'argent entre aventures selon le Statut. Le Personnage décrit brièvement son activité (chasse les primes, patrouille, touche une rente…).

Les Revenus ne sont crédités **qu'après** le gaspillage (LDB 23 l.191), sous la règle `argent-a-gaspiller` ; sans elle, ils s'ajoutent à la bourse gardée. Certains événements du Tableau peuvent directement modifier les Revenus (+/−%).

**Revenus par Statut** (LDB 08 l.110-122) :

| Échelon social | Revenu par Standing |
|----------------|---------------------|
| Bronze | 2d10 sous de cuivre |
| Argent | 1d10 pistoles d'argent |
| Or | 1 couronne d'or |

Test de Compétence de Carrière :
- **Succès** → revenu plein.
- **Échec** → moitié de la somme.
- **Échec Stupéfiant (−6)** → rien.

Les Personnages aux Niveaux 3-4 qui entreprennent *Revenus* **maintiennent automatiquement leur Statut** (voir *Avec le pouvoir*).

Un Courtisan démasqué dans une intrigue n’en prend plus tant que sa réputation reste entachée (HEPG 52 l.13) : voir [Conclusion et démasquage](intrigue.md#conclusion-et-démasquage-is-the-intrigue-concluded).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesrevenus)

---

## Activités de Classe (LDB 23)

**Source :** LDB 23 l.196-250.

Hors Classe spécifiée : Difficulté +1 Niveau (Difficile au lieu de Complexe, etc. — LDB 23 l.197).

---

### Dernières Nouvelles (Itinérants, Riverains)

**Source :** LDB 23 l.200-203 + l.197-198 (le texte est split dans le source OCR).

Apprendre des rumeurs de loin. Test **Ragot Intermédiaire (+0)**.

- Succès → 1 rumeur (chaque DR = 1 rumeur supplémentaire, possiblement liée à la prochaine aventure).
- Échec Impressionnant → rumeur fausse crue vraie (MJ peut lancer en secret).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesdernieres-nouvelles-itinerants-riverains)

---

### Entraînement au Combat (Guerriers, Itinérants)

**Source :** LDB 23 l.206-209.

S'entraîner avec les armes connues. Test **Compétence (Corps à corps ou Projectiles) Intermédiaire (+0)**.

- Succès → peut **inverser** un Test de la Compétence associée **une fois** pendant la prochaine aventure.

Peut être entrepris plusieurs fois (une inversion par Activité réussie).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesentrainement-au-combat-guerriers-itinerants)

---

### Observer Une Cible (Roublards)

**Source :** LDB 23 l.211-221.

Surveiller une cible (marchand, temple, personnalité) pour bénéficier d'un avantage lors d'une future action criminelle ou d'escroquerie.

Test **Perception Intermédiaire (+0)** (Difficulté modifiée selon la cible).

- Succès → peut **inverser** un Test concernant la cible **une fois** pendant la prochaine aventure.
- DR supplémentaires → informations (ou désinformations !) sur la cible.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesobserver-une-cible-roublards)

---

### Recherche de Savoir (Lettrés)

**Source :** LDB 23 l.222-227.

Étendre ses connaissances sur un sujet spécifique (bataille, événement, individu…). Requiert accès à une bibliothèque, des archives de forteresse naine, des registres de Guilde ou un Temple de Verena.

Test **Savoir Accessible (+20)** (spécialisation appropriée). Sans la bonne spécialisation (mais Lettré) : Test **Intelligence Complexe (−10)**.

- Succès → connaissance intéressante, utile ou cachée (chaque DR = une tranche supplémentaire).
- Échec Impressionnant → fausse information crue vraie (MJ peut lancer en secret).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesrecherche-de-savoir-lettres)

---

### Réputation (Citadins, Courtisans, Lettrés)

**Source :** LDB 23 l.229-234.

Dépenser de l'argent pour augmenter son Standing de +1 pour la prochaine aventure (bonus temporaire).

**Coût :** maximum des revenus standards (= revenus max par Statut × Standing). Test **Compétence de Carrière Intermédiaire (+0)**.

- Succès → Standing +1.
- Succès Stupéfiant (+6) → Standing +2.
- Échec → argent perdu (aucun effet).
- Échec Stupéfiant (−6) → Standing −1 pour la prochaine aventure entière.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesreputation-citadins-courtisans-lettres)

---

### Semer la Dissension (Citadins, Ruraux)

**Source :** LDB 23 l.237-249.

Créer des troubles sociaux contre un individu, groupe ou institution. Requiert **deux Activités** (compte aussi comme *Revenus* pour les Agitateurs).

**Étape 1 :** Test **Ragot Accessible (+20)** → identifier les personnes influentes.

**Étape 2 :** Test **Charme** — Difficulté selon la cible :
- Noble oppresseur : Facile (+40).
- Hospice de Shallya : Difficile (−20).

Échec à l'une des étapes → Activité échouée.

**Succès :** pendant la prochaine aventure, peut tenter un Test **Charme** pour ameuter une foule contre la même cible (Difficulté MJ).

- 1 succès → foule qui accoste, crie, lance des légumes.
- Succès Impressionnant/Stupéfiant → lynchage ou incendie possible.
- Échec → pas de révolte ; Échec de plusieurs DR → la cible apprend vos actions.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitessemer-la-dissension-citadins-ruraux)

---

## Activités de Guerrier — AA Annexe II

**Source :** AA 12 l.5-144 (Annexe II — Activités de Guerrier).

> « N'importe quel Personnage peut tenter ces Activités, mais s'il n'a jamais appartenu à la Classe des
> Guerriers, la Difficulté de tous les Tests qu'il effectue monte d'un Niveau. »

| Activité | Test | Bénéfice (prochaine aventure) |
|----------|------|-------------------------------|
| **Tir Parfait de Fanmaris** | Projectiles (Arc) Complexe (−10) | 1×/aventure : après 1 Round de visée, déclarer Tir Parfait — effets cumulatifs par DR (choix localisation / Perforante / Critique auto / Dévastatrice) |
| **Défense de Leitdorf** | Corps à Corps Complexe (−10) | 1×/aventure : attaque opposée −10 où l'adversaire ne peut ni utiliser ses Talents ni ajouter ses Augmentations ; succès = attaquant subit 1d10 Dégâts ignorant armure ; échec adverse = Coup Critique sur l'attaquant |
| **Méthode Alcatani** *(requiert Coude-à-coude ×2)* | Commandement Complexe (−10) | +1 rang Coude-à-coude à jusqu'à DR Personnages pour la durée de l'aventure |
| **Fabuleuse Vente des Aventures du Comte de Punchausen** | Charme Complexe (−10) **ou** Divertissement (Narration) Intermédiaire (+0) | Reçoit 2d10 pistoles + 1× inversion Test Charme/Narration dans l'aventure |
| **Remaniement du Contremaître** | Ragot (+0) pour localiser, puis Corps à Corps **ou** Projectiles Complexe (−10) | Reçoit l'objet désiré + Critique sur localisation aléatoire (gravité variable selon résultat) |

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesactivites-de-guerrier-aa-annexe-ii)

---

## Activités de Bataille — ADE II 8

**Source :** ADE II 08 l.89-131.

> « Cette section comprend des Activités supplémentaires auxquelles peuvent s'adonner les Personnages
> *Entre deux aventures*. Le MJ décide du temps que les Personnages ont à leur disposition et, comme à
> l'accoutumée, ils ne peuvent participer qu'à un maximum de trois Activités. »

Contexte : préparation d'une bataille (siège, campagne militaire). Les Activités ratées **ne peuvent être réessayées** sans une approche différente.

| Activité | Test | Effet |
|----------|------|-------|
| **Discours Inspirant** | Commandement — Difficulté selon écart de Puissance (arrondi dizaine) | Succès → armée +10 au Test de Puissance du 1er Round |
| **Infiltration** *(requiert Planification réussie)* | Discrétion + Perception combiné, **ou** Interprétation + Perception combiné | Succès → +20 à Planification. Échec → doit fuir le camp ennemi |
| **Planification** | Savoir (Guerre) — Difficulté selon écart de Puissance + champ de bataille + plan | Succès → armée +10 à tous les Tests de Puissance. Succès Stupéfiant (+6) → +20 |
| **Rassembler des Forces** | Variable selon la méthode (Commandement, Charme, Intimidation…) | Succès → Puissance +5. Succès Stupéfiant (+6) → +10. Échec Stupéfiant (−6) → −10 |
| **Repérage** | Chevaucher + Perception Intermédiaire (+0) combiné | Succès → effectifs/distance/troupes adverses + +10 à Planification. Échec → fausses infos ou retard |
| **Sabotage** *(requiert Repérage réussi)* | Discrétion **ou** Interprétation — peut s'intégrer à Infiltration | Succès → ennemi −5 Puissance. Succès Stupéfiant (+6) → −10. Échec → combat/fuite |
| **Autres Préparations** | À définir (Compétence + Difficulté + récompense + pénalité sur Échec Stupéfiant) | Variable |

**Option coût de la guerre** : entretien = Σ Statuts des soldats/jour (réduction 50 % → −10 à tous les Tests de Puissance ; aucun entretien → armée se disperse en 2 jours).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesactivites-de-bataille-ade-ii-8)

---

## Activités de Voyage — EDOC 5

**Source :** EDOC 8 l.129-180.

> « En parcourant les routes de l'Empire, les Personnages se retrouveront avec une quantité surprenante
> de temps libre. […] chaque Personnage bénéficie d'une Activité par Étape de son voyage. »

Les Activités de voyage durent toute une Étape de voyage et restent **fatigantes** : un Test raté → État *Exténué*.

À la discrétion du MJ, les Activités LDB 23 peuvent s'effectuer en voyage (EDOC 8 l.135).

| Activité | Test | Effet |
|----------|------|-------|
| **Plein Air** | Survie en extérieur Intermédiaire (+0), −10/degré de météo défavorable | Succès → le groupe n'a pas à tester l'Exposition due à la météo pendant cette Étape |
| **Approvisionnement** | Survie en extérieur (voir LDB 9 l.558-565) | Se réapprovisionner en nourriture/eau |
| **Recueillir des Informations** | Ragot Intermédiaire (+0) | DR questions auxquelles le MJ répond sincèrement selon les habitants |
| **Rester aux Aguets** | Perception Intermédiaire (+0) | Succès → groupe non surpris pendant cette Étape |
| **Établir des Cartes** | Test étendu : Métier (Cartographe) **ou** Art (Dessin) — DR requis = 2 × nombre d'Étapes | Carte terminée → Savoir/Orientation lors d'un voyage futur Accessible (+20) au lieu de (+0) |
| **Pratiquer Une Compétence** | Compétence praticable en voyage — Intermédiaire (+0) | Succès → peut inverser 1 Test de cette Compétence pendant l'aventure suivante ou une étape ultérieure |
| **Récupérer** | — (automatique si aucun État *Exténué* pendant l'Étape) | Cette Étape compte comme « repos » pour la guérison des Blessures |
| **Monter Un Camp** | Survie en extérieur **ou** Guérison Intermédiaire (+0) | Le joueur répartit les DR entre le retrait d'un *Exténué* et les soins. Voir [Activités de Voyage](deplacement.md#activités-de-voyage-1-par-étape) pour le calcul du soin (LDB 09 l.260). |

Note sur les Revenus en voyage : l'Activité *Revenus* (LDB 23) n'est **pas adaptée** pour la plupart des Carrières en voyage — sauf juges/huissiers itinérants, chasseurs, éclaireurs, cochers (EDOC 8 l.167).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesactivites-de-voyage-edoc-5)

---

## Nouvelle Activité : Convalescence — ADE II Annexe I

**Source :** ADE II 09 l.32-33.

Requiert accès à un lieu de repos (hospice, monastère, temple). Contexte : surmonter un Trauma Psychologique.

**Test :** Calme Très Difficile (−30) (Difficulté réductible selon qualité des soins).

- Succès → éliminer **un Trait Psychologique** de son choix.
- Échec → se sent mieux quand même ; peut **inverser** un Test de **Calme** pour résister aux effets du Trait lors de la prochaine aventure.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesnouvelle-activite-convalescence-ade-ii-annexe-i)

---

## Identifier un artefact magique — ADE II 04

**Source :** ADE II 04 l.39-52.

> « Pour identifier un artefact magique, un Personnage doit effectuer un Test de **Savoir (Magie) Intermédiaire (+0)** et consulter le tableau suivant. » — `ADE II 04 l.41`

Table des résultats (`ADE II 04 l.43-52`) :

| DR | Résultat | Conséquences | Réf |
|---|---|---|---|
| +6 ou plus | Succès Stupéfiant | « Le Personnage est capable d'identifier parfaitement l'objet et de découvrir toutes ses Particularités. » | `ADE II 04 l.45` |
| +4 à +5 | Succès Impressionnant | « Le Personnage est capable d'identifier l'objet et sait s'il a des Particularités. Cependant, le MJ peut choisir de ne pas divulguer les détails d'une Particularité. » | `ADE II 04 l.46` |
| +2 à +3 | Succès | « Le Personnage est capable d'identifier l'objet. Même s'il a conscience des Particularités visibles, il ne voit pas celles qui sont cachées. » | `ADE II 04 l.47` |
| 0 à +1 | Succès Minime | « Le Personnage est capable d'identifier l'objet et découvre une Particularité cachée. » | `ADE II 04 l.48` |
| 0 à -1 | Échec Minime | « Le Personnage est incapable d'identifier l'objet, mais a conscience de son échec. Il ne se trompe pas sur la nature de l'artefact. Il reconnaît les Particularités évidentes. » | `ADE II 04 l.49` |
| -2 à -3 | Échec | « Le Personnage confond l'artefact avec un type d'objet similaire. Il reconnaît les Particularités évidentes. » | `ADE II 04 l.50` |
| -4 à -5 | Échec Impressionnant | « Le Personnage confond l'artefact avec un type d'objet similaire. Il reconnaît les Particularités évidentes, mais soupçonne également que l'objet possède une Particularité qu'il n'a pas réellement. » | `ADE II 04 l.51` |
| -6 ou moins | Échec Stupéfiant | « Le Personnage confond l'artefact avec un type d'objet similaire. Il a conscience des Particularités évidentes, mais soupçonne également que l'objet possède au moins deux Particularités qu'il n'a pas réellement. » | `ADE II 04 l.52` |

**Voir aussi** : [Tester des objets magiques (ACE)](#tester-des-objets-magiques-ace), [Détection d'artefact](talents.md).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesidentifier-un-artefact-magique-ade-ii-04)

---

## Trouver un artefact magique — ADE II 04

**Source :** ADE II 04 l.17-36.

> « Le MJ peut décider du type d'objets magiques découverts par les Personnages, mais s'il préfère générer un objet aléatoirement, il peut le faire à l'aide de ce tableau. » — `ADE II 04 l.21`

Tableau de génération, coûts et temps de création (`ADE II 04 l.23-36`) :

| d100 | Résultat | Coût de fabrication | Temps de création | Réf |
|---|---|---|---|---|
| 01–43 | Une arme magique | (Coût de l'arme) × 50 (par capacité) | 2 mois | `ADE II 04 l.27` |
| 44–45 | Une flèche magique | (Coût des flèches) × 30 | 2 semaines pour 6 flèches | `ADE II 04 l.28` |
| 46–51 | Une armure magique | (Coût de l'armure) × 50 (par capacité) | 4 mois | `ADE II 04 l.29` |
| 52–55 | Un bouclier magique | (Coût du bouclier) × 50 (par capacité) | 4 mois | `ADE II 04 l.30` |
| 56–60 | Un parchemin | NI de sort × 10 | 1 semaine | `ADE II 04 l.31` |
| 61–65 | Une baguette | NI de sort × 50 | 3 semaines | `ADE II 04 l.32` |
| 66–70 | Un bâton | – | 4 semaines | `ADE II 04 l.33` |
| 71–89 | Un anneau | NI de sort × 200 | 4 semaines | `ADE II 04 l.34` |
| 90–97 | Un talisman | – | 8 semaines | `ADE II 04 l.35` |
| 98–00 | Un objet insolite | – | – | `ADE II 04 l.36` |

**Voir aussi** : [Identifier un artefact magique](#identifier-un-artefact-magique--ade-ii-04), [Commander un artefact magique](#commander-un-artefact-magique--ade-ii-04), [Particularités et Malédictions](#particularités-et-malédictions--ade-ii-04), [Armes magiques](combat.md).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitestrouver-un-artefact-magique-ade-ii-04)

---

## Commander un artefact magique — ADE II 04

**Source :** ADE II 04 l.54-87.

> « Les Personnages peuvent également obtenir des artefacts magiques en passant commande auprès d'un sorcier ou d'un maître des runes expérimenté. L'avantage de cette démarche pour le Personnage est d'avoir son mot à dire lors de sa création et peut prévoir les atouts du produit fini. » — `ADE II 04 l.56`

> « Par exemple, les Personnages à la recherche de quelqu'un pour fabriquer une épée magique doivent trouver un sorcier expérimenté avec des compétences de forgeron. » — `ADE II 04 l.58`

> « il faut respecter le prix demandé par le fabricant, mais des notions approximatives du coût sont proposées dans le tableau ci-après. » — `ADE II 04 l.69`

> « Notez que les objets hautement personnalisés tels que les bâtons, les talismans et les objets insolites sont plus difficiles à commander, et le prix sera celui du créateur, forcément très élevé, et pas forcément qu'en couronnes d'or. » — `ADE II 04 l.71`

> « Les artisans réputés sont fiers de leur travail et ne fabriqueront des objets qu'avec les Atouts Raffiné et Solide (**WFJDR**, page 292). Notez que cela augmente considérablement le prix de l'objet. » — `ADE II 04 l.79`

> « Les Personnages peuvent commander un objet selon les règles des Activités, mais sa fabrication prendra au moins le double du temps habituel. » — `ADE II 04 l.83`

> « Dans ce cas, les Activités *Consulter un expert* et *Passer commande* (**WFJDR**, pages 197 et 199) doivent avoir été complétées avant d'essayer de fabriquer l'objet. » — `ADE II 04 l.85`

> « Une fois que vous avez trouvé un expert et convenu d'un prix, vous pouvez passer à la section *Le produit fini* à la page suivante. » — `ADE II 04 l.87`

Les prix et délais sont ceux du tableau de génération (`ADE II 04 l.25-36`).

**Voir aussi** : [Trouver un artefact magique](#trouver-un-artefact-magique--ade-ii-04), [Fabriquer un artefact magique](#fabriquer-un-artefact-magique--ade-ii-04).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitescommander-un-artefact-magique-ade-ii-04)

---

## Fabriquer un artefact magique — ADE II 04

**Source :** ADE II 04 l.90-115 ; ZI 13 l.437-468, l.761, l.864-884.

> « Un Personnage avec les Compétences requises peut essayer de créer un artefact magique lui-même à l'aide de l'Activité *Artisanat*. » — `ADE II 04 l.92`

> « Lors de l'utilisation de l'Activité *Artisanat*, la création d'un objet magique nécessite généralement 20 DR au Test étendu (**WFJDR**, page 196). Lors de la fabrication d'un objet nécessitant une autre Compétence Métier, comme une lame magique nécessitant Métier (Forgeron), le sorcier concerné doit effectuer un Test de **Savoir (Magie) Très Difficile (–30)** et un Test de **Métier** approprié avec une Difficulté déterminée par la rareté de l'objet à créer. Par exemple, les Armes simples sont Courantes et nécessitent donc un Test de **Métier Accessible (+20)**. » — `ADE II 04 l.94`

> « Il est acceptable pour un sorcier de collaborer avec un artisan qui lui convient pour la création d'un artefact en se concentrant chacun sur sa propre spécialité. Toutefois, dans ce cas, les deux Personnages doivent passer une Activité *Artisanat* à travailler ensemble. » — `ADE II 04 l.96`

> « Une fois que le Personnage a effectué les deux Tests, ajoutez uniquement le DR du résultat le plus faible au total pour le Test étendu. Quand vous avez atteint 20 DR, l'objet est prêt. La Difficulté du Test de Savoir (Magie) peut être réduite en récupérant des ingrédients particulièrement obscurs et exotiques : de la bile d'estomac de géant, une peau de razorgor, etc. » — `ADE II 04 l.98`

> « La création d'un objet magique nécessite de commencer avec les matériaux bruts. Il est impossible d'enchanter une pièce d'armure ou une arme existante de façon permanente, car la magie doit s'imprégner dans l'objet au cours du processus de fabrication. » — `ADE II 04 l.100`

**Le produit fini** (`ADE II 04 l.102-115`) :

> « À la fin du processus, l'artisan doit effectuer deux Tests : un Test de **Savoir (Magie) Intermédiaire (+0)** et un Test de **Métier Intermédiaire (+0)**. Calculez le DR total et consultez le tableau suivant. » — `ADE II 04 l.104`

| DR | Résultat | Conséquences | Réf |
|---|---|---|---|
| +6 ou plus | Succès Stupéfiant | L'objet est une véritable œuvre d'art et possède l'Atout d'objet Incassable. | `ADE II 04 l.108` |
| +4 à +5 | Succès Impressionnant | Un objet d'excellente qualité est créé sans complications. Ajoutez un Atout d'objet de votre choix (WFJDR, page 292). | `ADE II 04 l.109` |
| +2 à +3 | Succès | L'objet est créé sans complications. | `ADE II 04 l.110` |
| 0 à +1 | Succès Minime | L'objet est fabriqué sans défaut, mais le processus prend bien plus longtemps que prévu. La fabrication de l'artefact requiert 50 % de temps supplémentaire. | `ADE II 04 l.111` |
| 0 à -1 | Échec Minime | L'objet est fabriqué, mais possède une Particularité ou une Malédiction. Lancez un dé sur le Tableau Particularités et Malédictions (page 56). Si le résultat indique que l'objet n'a pas d'effet ou a été fabriqué avec des runes naines, relancez le dé en ajoutant +40 au total pour déterminer le résultat. | `ADE II 04 l.112` |
| -2 à -3 | Échec | L'objet possède deux Particularités ou Malédictions. Effectuez deux lancers sur le Tableau Particularités et Malédictions, en ajoutant +40 au total pour déterminer le résultat. En outre, l'objet présente des défauts. Ajoutez un Défaut d'objet de votre choix (WFJDR, page 292). | `ADE II 04 l.113` |
| -4 à -5 | Échec Impressionnant | Le travail est bâclé et l'artefact obtenu est inutile. Le Sorcier doit tout recommencer. | `ADE II 04 l.114` |
| -6 ou moins | Échec Stupéfiant | La création de l'artefact tourne mal. L'objet libère une puissante explosion magique, entraînant un choc semblable à celui d'une bombe (WFJDR, page 295). | `ADE II 04 l.115` |

**Les composants d'un ouvrage** (Zoo impérial) :

- `ZI 13 l.437-468` : Métiers et modificateurs des potions, des onguents et des poisons ; durée de chaque préparation selon l'état de son composant (potion : un an, six mois, un mois ; onguent : un mois, un mois, une semaine ; crue : composant Frais, un jour ou deux).
- `ZI 13 l.386-405` : degrés de conservation d'une pièce, le Test et le matériel qui la conservent, ce qu'elle devient avec les jours et ce que vaut chaque état (`recolte.json`).
- `ZI 13 l.407` : le sort *Conservation* garde 1 à 2 points d'Encombrement de pièces à l'état Conservé sans limite de temps (`spells.json`, op `piecesMaintenues`).
- `ZI 13 l.459-462` : une préparation crue ne demande aucune Compétence ; une pièce Fraîche se prend telle quelle (`usageBrutDe`).
- `ZI 13 l.763-773`, `ZI 13 l.808-818`, `ZI 13 l.855` : les matières d'ouvrage, écailles de léviathan pour des plates et trempe au sang de dragon (`qualities.json`, `matiere`).
- `ZI 13 l.278-385` : rareté et dangerosité des pièces de créature. Valeurs maison pour ce que le tableau n'imprime pas : une variante prend la rareté de son espèce, un monstre nommé est Unique, une autre espèce reçoit une rareté par comparaison (`creatures.json`), et la dangerosité se lit sur la valeur du profil (1 200, 8 000 et 16 000 PX, `recolte.json`). Ne se récoltent pas : les gens, peaux-vertes, skavens, hommes-bêtes, hommes-lézards, animaux domestiques et familiers, démons, morts-vivants éthérés et êtres sans chair.
- `ZI 13 l.761` : composants que fournissent les Personnages.
- `ZI 13 l.864-884` : DR et composants des objets magiques, Difficulté du Savoir (Magie).

**Voir aussi** : [Commander un artefact magique](#commander-un-artefact-magique--ade-ii-04), [Particularités et Malédictions](#particularités-et-malédictions--ade-ii-04), [Artisanat](#artisanat).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesfabriquer-un-artefact-magique-ade-ii-04)

---

## Tableau de créature aléatoire — ADE II 04

**Source :** ADE II 04 l.118-133.

> « De nombreux effets magiques s'appliquent uniquement à un type de Créature spécifique. Lors de la détermination d'une créature précise pour ces effets magiques, effectuez un lancer sur le tableau ci-dessous. » — `ADE II 04 l.120`

| d100 | Résultat | Réf |
|---|---|---|
| 0–19 | Gobelins et snotlings | `ADE II 04 l.124` |
| 20–29 | Orcs | `ADE II 04 l.125` |
| 30–32 | Démons de Tzeentch | `ADE II 04 l.126` |
| 33–35 | Démons de Nurgle | `ADE II 04 l.127` |
| 36–38 | Démons de Khorne | `ADE II 04 l.128` |
| 39–40 | Démons de Slaanesh | `ADE II 04 l.129` |
| 41–55 | Démons (Tous) | `ADE II 04 l.130` |
| 56-58 | Hommes-bêtes | `ADE II 04 l.131` |
| 59-62 | Squelettes et zombies | `ADE II 04 l.124` |
| 63-65 | Morts-vivants éthérés | `ADE II 04 l.125` |
| 66-69 | Skavens et leurs infâmes semblables | `ADE II 04 l.126` |
| 70-73 | Vampires | `ADE II 04 l.127` |
| 74-75 | Hommes-lézards | `ADE II 04 l.128` |
| 76-78 | Trolls | `ADE II 04 l.129` |
| 79-81 | Humains | `ADE II 04 l.130` |
| 82 | Halflings | `ADE II 04 l.131` |
| 83 | Ogres | `ADE II 04 l.124` |
| 84 | Nains | `ADE II 04 l.125` |
| 85 | Elfes | `ADE II 04 l.126` |
| 86 | Géants | `ADE II 04 l.127` |
| 87-88 | Farfadets, dryades, lémures, hommes arbres | `ADE II 04 l.128` |
| 89-90 | Bêtes* | `ADE II 04 l.129` |
| 91 | Araignées | `ADE II 04 l.130` |
| 92 | Mutants | `ADE II 04 l.131` |
| 93 | Véritables fidèles** | `ADE II 04 l.124` |
| 94 | Lanceurs de sorts*** | `ADE II 04 l.125` |
| 95 | Araignées géantes | `ADE II 04 l.126` |
| 96 | Manticores, chimères | `ADE II 04 l.127` |
| 97 | Pégases | `ADE II 04 l.128` |
| 98 | Griffons, hippogriffes, demigriffons | `ADE II 04 l.129` |
| 99 | Dragons | `ADE II 04 l.130` |
| 00 | Jabberslythes | `ADE II 04 l.131` |

> « \*Créatures avec le Trait Bestial \*\*Créatures avec les Talents Béni ou Invocation \*\*\*Créatures avec les Talents Magie des Arcanes, Magie mineure ou Sorcier ! ou le Trait Lanceur de sorts. » — `ADE II 04 l.133`

**Voir aussi** : [Particularités et Malédictions](#particularités-et-malédictions--ade-ii-04), [Trait Haine et Groupes](psychologie.md).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitestableau-de-creature-aleatoire-ade-ii-04)

---

## Artefacts nommés — ADE II 04

**Source :** ADE II 04 l.135-147.

**Égorgeuse** :
> « Une Égorgeuse ignore les PA d'une armure ayant le Défaut Points faibles. Sinon, cette arme fonctionne comme une Rapière normale. » — `ADE II 04 l.139`

**Maille silencieuse** :
> « La Pénalité de Discrétion de -10 habituellement imposée aux pièces d'armure de maille ne s'applique pas. Cependant, les sorts utilisés pour créer cette armure ne sont pas tout à fait au point, et ceux qui portent la Coiffe ne peuvent s'exprimer qu'en chuchotant. » — `ADE II 04 l.143`

**Massue brise-tibias** :
> « Les Blessures Critiques infligées par cette arme sur les jambes d'un adversaire bénéficient d'un bonus de +20 au lancer sur la Table des Critiques. Sinon, la massue fonctionne comme une Arme simple normale. » — `ADE II 04 l.147`

**Voir aussi** : [Trouver un artefact magique](#trouver-un-artefact-magique--ade-ii-04).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesartefacts-nommes-ade-ii-04)

---

## Particularités et Malédictions — ADE II 04

**Source :** ADE II 04 l.150-183.

> « Lors de la génération aléatoire d'un artefact, le MJ doit lancer discrètement un dé pour savoir si l'objet a une Particularité ou une Malédiction. Les Particularités et les Malédictions ne s'appliquent pas aux parchemins, et, suivant une longue tradition (disons par courtoisie professionnelle), la plupart des bâtons ne sont pas maudits. » — `ADE II 04 l.154`

| d100 | Effet | Réf |
|---|---|---|
| 01–20 | L'artefact n'a pas de Particularité ou de Malédiction. | `ADE II 04 l.158` |
| 21–35 | L'artefact émet une lueur turquoise étrange dès qu'il est utilisé. L'objet a été forgé avec l'aide de rites miraculeux accomplis par un prêtre de l'un des dieux de l'Empire. Choisissez le dieu en gardant à l'esprit le tempérament de la divinité. Par exemple, Shallya n'aide jamais à la fabrication d'une arme. Les effets magiques ne fonctionnent que si l'utilisateur respecte d'abord les exigences du dieu (WFJDR, Chapitre 7) pendant au moins 32 jours consécutifs. | `ADE II 04 l.159` |
| 36–40 | L'effet est obtenu grâce à des runes gravées par un maître des runes nain. L'objet n'a aucun effet négatif, et bénéficie des Atouts d'objet Solide et Raffiné. Cependant, il est probable que le nain qui a fabriqué cet artefact souhaite le récupérer et considère le porteur comme un voleur. L'artefact émet un faible bourdonnement constant. Cet effet augmente la Difficulté des Tests de Discrétion du porteur d'un niveau, et finit par agacer. | `ADE II 04 l.160` |
| 41–45 | L'artefact ne fonctionne que si son utilisateur prononce un mot précis. Le mot en question dépend du MJ, et l'apprendre peut demander du temps et des efforts au Personnage. | `ADE II 04 l.161` |
| 46–50 | Les Vents de Magie sont étroitement liés à cet artefact. Chaque fois qu'il est utilisé, le porteur doit effectuer un Test de Focalisation Très Facile (+60). S'il échoue, le porteur doit effectuer un lancer sur le Tableau des Incantations Imparfaites (WFJDR, page 234), car les Vents s'échappent de l'artefact. Les Personnages sans la Compétence Focalisation Mineures échouent automatiquement à ce Test. | `ADE II 04 l.162` |
| 51–63 | L'effet a été produit à l'aide d'un enchantement temporaire sur l'objet, la magie utilisée était instable ou la durée de vie utile de l'objet touche à sa fin. Après 1d100 jours, les capacités magiques de l'objet disparaissent. | `ADE II 04 l.163` |
| 64–69 | L'artefact puise dans l'énergie du porteur pour une partie de sa force. Ce dernier a anormalement faim, et doit manger le double de la quantité normale de nourriture, sous peine de subir un État Exténué permanent tant qu'il porte l'objet. | `ADE II 04 l.164` |
| 70–75 | L'effet provient de ciselures sinistres, de fétiches grossiers ou de grotesques gravures sur os de baleines. Cet objet cauchemardesque peut effrayer les gens superstitieux et attirer les soupçons indésirables des Répurgateurs. Cet artefact possède le Défaut Laid. | `ADE II 04 l.165` |
| 76–78 | Une pincée de poussière de malepierre a été utilisée pour la création de cet artefact. Ce dernier est une source de Corruption mineure (WFJDR, page 182). | `ADE II 04 l.166` |
| 79–80 | L'objet tire sa puissance de la lumière du soleil ou de l'une des lunes. Il ne fonctionne que pendant la journée ou la nuit, et ne peut pas être utilisé en intérieur ou sous terre. Lancez 1d10 pour déterminer l'astre : 1–6 le soleil, 7–9 Mannslieb, 10 Morrslieb. | `ADE II 04 l.167` |
| 81–84 | L'artefact a été créé par un ermite qui refuse le contact avec quiconque et dont la nature solitaire a légèrement affecté l'objet. Les Tests impliquant cet objet lorsque d'autres personnes sont présentes subissent -1 DR, tandis que ceux effectués dans la solitude bénéficient de +1 DR. | `ADE II 04 l.168` |
| 85–89 | L'objet puise sa force dans la vitalité de son utilisateur. Chaque fois qu'il est utilisé, son utilisateur doit effectuer un Test de Résistance Intermédiaire (+0). S'il échoue, il subit un État Exténué. | `ADE II 04 l.169` |
| 90–93 | L'individu ayant fabriqué cet objet avait beau être un puissant lanceur de sorts, il était piètre artisan. Cet artefact possède le Défaut Peu fiable. | `ADE II 04 l.170` |
| 94–97 | L'objet est entouré d'énergies sauvages. Une créature ou un Personnage avec le Talent Seconde vue peut voir l'objet aussi clairement qu'un phare, même s'il est rangé dans un fourreau ou un sac à dos. Le porteur ne peut pas espérer se cacher de ceux dotés de Seconde vue. | `ADE II 04 l.171` |
| 98–99 | L'objet est vampirique. Tous les matins, il doit être enduit du sang de l'utilisateur jusqu'à satiété (équivalent à une Blessure) pour que ses effets magiques persistent. Si l'objet devient inactif, l'équivalent en sang de trois Blessures de l'utilisateur est nécessaire pour le réactiver. | `ADE II 04 l.172` |
| 100 | L'objet tire sa puissance d'un farfadet capturé, piégé à l'intérieur d'un ornement imposant ou d'un énorme pommeau. Il est retenu prisonnier par magie, mais peut effectuer un Test de Crochetage Difficile (-20) avec une Dex de 58 une fois par jour. S'il réussit, il prend temporairement le contrôle. Il est toujours piégé physiquement à l'intérieur de l'artefact, mais un bruit métallique se fait entendre tandis qu'il lutte contre ses liens. Au cours des 24 prochaines heures, il peut essayer de lancer trois sorts du Domaine de la Vie à avec une FM de 47. Il choisit les sorts les plus gênants susceptibles d'humilier le porteur (comme soigner un adversaire pendant le combat). Les farfadets sont capricieux et cruels ; s'il est libéré, il peut décider de tourmenter ses sauveurs. | `ADE II 04 l.179` |
| 101–111 | L'énergie magique est faiblement liée à l'artefact. Chaque fois qu'il est utilisé, le porteur doit effectuer un Test de Focalisation Accessible (+20). S'il échoue, le porteur doit effectuer un lancer sur le Tableau des Incantations Imparfaites Mineures (WFJDR, page 234), car la magie sauvage s'évapore. Les Personnages sans la Compétence Focalisation échouent automatiquement ce Test. | `ADE II 04 l.180` |
| 112–129 | L'objet est entouré d'énergie magique. Si quelqu'un lance un sort dans un rayon de 10 mètres du porteur, cette personne subit les Vents Tourbillonnants (WFJDR, page 238). | `ADE II 04 l.181` |
| 130–137 | L'énergie magique est à peine liée à l'artefact. Chaque fois qu'il est utilisé, le porteur doit effectuer un Test de Focalisation Intermédiaire (+0). S'il échoue, le porteur doit effectuer un lancer sur le Tableau des Incantations Imparfaites Mineures (WFJDR, page 234), car la magie sauvage s'évapore. Les Personnages sans la Compétence Focalisation échouent automatiquement ce Test. | `ADE II 04 l.182` |
| 138–140 | Un gros morceau de malepierre a été utilisé pour la création de cet artefact. Ce dernier est une source de Corruption Modérée (WFJDR, page 182). | `ADE II 04 l.183` |

**Voir aussi** : [Fabriquer un artefact magique](#fabriquer-un-artefact-magique--ade-ii-04), [Tableau de créature aléatoire](#tableau-de-créature-aléatoire--ade-ii-04), [Identifier un artefact magique](#identifier-un-artefact-magique--ade-ii-04).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesparticularites-et-maledictions-ade-ii-04)

---

## Enchantements temporaires — ADE II 04

**Source :** ADE II 04 l.289-297.

> « Le MJ doit choisir les situations pouvant entraîner un enchantement temporaire sur un objet. À titre indicatif, de tels enchantements ne durent généralement pas plus de 1d100 jours et sont rarement aussi puissants que leur version définitive. Pour déterminer les effets d'un enchantement temporaire, effectuez un lancer sur le tableau associé, mais divisez résultat du dé par deux. L'effet ne dure que 1d100 jours. » — `ADE II 04 l.293`

> « Il obtient 82. Normalement, sa hache recevrait l'effet De mort languissante. Cependant, le résultat est divisé et tombe à 41 : une lame robuste. » — `ADE II 04 l.295`

**Voir aussi** : [Trouver un artefact magique](#trouver-un-artefact-magique--ade-ii-04), [Particularités et Malédictions](#particularités-et-malédictions--ade-ii-04).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesenchantements-temporaires-ade-ii-04)

---

## Règles optionnelles connexes

| Règle | Source | Flag / Note |
|-------|--------|-------------|
| Tout le chapitre est optionnel | LDB 22 l.4 | flag `interlude-actif` (`policy.ts`) |
| Prestige Elfique / Devoir elfique | LDB 23 l.54-56 | flag `interlude-devoir-elfique` (`policy.ts`) |
| Revenus : restriction Investir aux Statuts Or/Argent | LDB 23 l.168 | Non vérifiée côté code (arbitrage jeu-sans-MJ) |
| Activités LDB 23 pendant un voyage | EDOC 8 l.135 | À discrétion du MJ |

---

## Voir aussi

- [`economie.md`](economie.md) — monnaie, Statut, revenus standards (LDB 08).
- [`avancement.md`](avancement.md) — coûts PX, Évolution de Carrière, Niveaux.
- [`maladies.md`](maladies.md) — Flux Sanglant (événement 53-56).
- [`destin.md`](destin.md) — Points de Chance, Points de Destin.
- [`psychologie.md`](psychologie.md) — Traits Psychologiques, Trauma (lien Convalescence).
- [`intrigue.md`](intrigue.md) — Activités d’intrigue : observer, se renseigner, persuader, calomnier, redorer sa réputation (HEPG 51, SWC 07).
- [`deplacement.md`](deplacement.md) — Étapes de voyage (Activités EDOC).

---

---

<!-- MDG-INTEGRATION -->

## Activités en mer — MDG 15

**Source :** MDG 15 l.17, MDG 15 l.266-272.

Cadre spécifique aux **longs voyages maritimes** : les Activités s'intercalent dans la boucle de voyage (vitesse du navire, Humeur de Manann, événements de bord tous les 1d10 jours) au rythme d'**une Activité par semaine complète passée à bord**.

> « Pour chaque semaine complète de voyage, une Activité à bord peut être entreprise. » — `MDG 15 l.17`

Le détail : chaque Personnage dispose d'**une Activité par semaine de 8 jours** de voyage. Ces Activités, parce qu'elles se déroulent en mer, **échappent aux règles d'interlude habituelles** *Argent à gaspiller*, *Avec le pouvoir*… et *Amélioration elfique*.

> « Pour chaque semaine (8 jours) de voyage en mer, chaque Personnage a l'occasion d'effectuer une Activité. Comme elles ont lieu sur les flots, ces Activités ne sont pas soumises aux règles *Argent à gaspiller*, *Avec le pouvoir*… et *Amélioration elfique* (voir page de **WFJDR**, page 195). » — `MDG 15 l.268`

**Activités LDB/AA réalisables à bord** (sous réserve d'installations et d'instructeurs adaptés) : *Apprentissage particulier, Artisanat, Entraînement, Entraînement au combat, Invention !, Recherche de savoir, Semer la dissension*, plus toutes les Activités d'entraînement du supplément *Aux Armes !*.

> « Les Activités suivantes peuvent être entreprises, à condition que des installations et des instructeurs adaptés soient disponibles : *Apprentissage particulier, Artisanat, Entraînement, Entraînement au combat, Invention !, Recherche de savoir, Semer la dissension* et toutes les Activités impliquant un entraînement du supplément **Aux Armes !**. » — `MDG 15 l.270`

**Cas particulier — *Semer la dissension* à bord** : une Activité *Semer la dissension* réussie et **dirigée contre les officiers du navire** coûte **2d10 de Moral** à l'équipage.

> « Une Activité *Semer la dissension* réussie cause une perte de 2d10 de Moral si elle est dirigée contre les officiers du navire. » — `MDG 15 l.272`

À ces Activités importées s'ajoutent **quatre Activités propres à la mer** (ci-dessous) : *Commerce d'opportunité*, *Cartographie*, *Entraînement d'équipage* et *Entretien du navire*.

**Voir aussi** : [Activités Répandues (LDB 23)](#activités-répandues-ldb-23) (Apprentissage particulier, Artisanat, Entraînement, Invention !), [Activités de Classe (LDB 23)](#activités-de-classe-ldb-23) (Recherche de savoir, Semer la dissension, Entraînement au combat), [Activités de Guerrier — AA Annexe II](#activités-de-guerrier--aa-annexe-ii), [Commerce d'opportunité (en mer)](#commerce-dopportunité-en-mer), [Cartographie (Activité en mer)](#cartographie-activité-en-mer), [Entraînement d'équipage](#entraînement-déquipage), [Entretien du navire](#entretien-du-navire).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesactivites-en-mer-mdg-15)

---

## Commerce d'opportunité (en mer)

**Source :** MDG 15 l.274-286.

Activité de spéculation rapide lors d'une escale appropriée. Le Personnage **investit jusqu'à l'équivalent en couronnes d'or de la valeur d'Encombrement disponible et non surchargé** de son navire, puis résout un **Test étendu de Marchandage Complexe (−10) nécessitant 10 DR, en au maximum trois tentatives**.

> « Vous pouvez investir jusqu'à l'équivalent de la valeur totale d'Encombrement disponible et non surchargé de votre bateau en couronnes d'or. Effectuez un Test étendu de **Marchandage Complexe (–10)** nécessitant 10 DR et autorisant jusqu'à trois tentatives. » — `MDG 15 l.276`

| Résultat du Test étendu | Conséquences |
|-------------------------|--------------|
| **Échec de 6 DR** | Vous perdez toutes les couronnes d'or investies. |
| **Échec** | Vous récupérez la moitié des couronnes investies. |
| **Succès** | Vous récupérez toutes les couronnes d'or investies **+10 %**. |
| **Succès de 6 DR** | Vous récupérez toutes les couronnes d'or investies **+20 %**. |

*Exemple verbatim* : « vous disposez de 200 points d'Encombrement disponibles sur votre bateau, donc vous investissez 200 couronnes d'or, puis vous effectuez vos 3 tentatives et vous réussissez. Vous gagnez 220 couronnes d'or. » (`MDG 15 l.286`)

**Voir aussi** : [Activités en mer — MDG 15](#activités-en-mer--mdg-15), [`economie.md`](economie.md) (Marchandage, couronnes d'or, Encombrement).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitescommerce-d-opportunite-en-mer)

---

## Cartographie (Activité en mer)

**Source :** MDG 15 l.288-292.

Dessiner une carte revendable et utile à l'orientation. **Test de Métier (Cartographe) Complexe (−10)** en désignant **deux ports**. En cas de succès, la carte vaut en CO le **nombre de DR obtenus** et accorde **+2 DR aux Tests d'Orientation** lorsqu'on voyage entre les deux ports désignés.

> « Effectuez un Test de **Métier (Cartographe) Complexe (–10)** et désignez deux ports. En cas de succès, vous produisez une carte ayant une valeur en CO égale au nombre de DR obtenus sur le Test. Quand vous voyagez entre les deux ports désignés, la carte fournit +2 DR sur les Tests d'Orientation. » — `MDG 15 l.290`

Lecture maison, révisable : les « deux ports désignés » sont ceux du voyage en cours. La carte a pour sujet la route
maritime de ce voyage, et ses +2 DR ne valent que sur elle.

**Option Planque** : pendant la confection de la carte, on peut tenter **gratuitement** l'Activité *Opérations bancaires : Planque* pour cacher un butin à un endroit indiqué sur la carte. Le trésor est sûr tant qu'on conserve la carte, mais si elle tombe en de mauvaises mains, le butin est **découvert sur un 50 ou moins** (au lieu du 10 ou moins habituel) au lancer d'1d100.

> « si quelqu'un met la main dessus, il est découvert sur un 50 ou moins plutôt que le 10 ou moins habituel sur le lancer d'1d100. » — `MDG 15 l.292`

**Voir aussi** : [Activités en mer — MDG 15](#activités-en-mer--mdg-15), [Opérations Bancaires](#opérations-bancaires) (Planque, découverte sur 10 ou moins), [Activités de Voyage — EDOC 5](#activités-de-voyage--edoc-5) (Établir des Cartes — équivalent terrestre).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitescartographie-activite-en-mer)

---

## Entraînement d'équipage

**Source :** MDG 15 l.294-300.

Former l'équipage (PNJ) dans une **Compétence utile à la gestion du bateau**. **Test de Commandement Difficile (−20)** suivi d'un **Test Difficile (−20) dans la Compétence à enseigner**. En cas de succès, le score de l'équipage dans cette Compétence augmente du **nombre de DR obtenus au Test de Commandement** ; coût : **2 pistoles d'argent par membre entraîné** (frais et grog). Le score enseigné **ne peut dépasser les propres Augmentations** de l'instructeur, et **seuls les PNJ** profitent de l'Activité.

> « Effectuez un Test de **Commandement Difficile (–20)** suivi d'un Test **Difficile (–20)** dans la Compétence à entraîner. En cas de succès, augmentez le score de l'équipage dans la Compétence que vous lui avez apprise d'un nombre égal au nombre de DR obtenus sur le Test de Commandement et dépensez 2 pistoles d'argent en frais et en grog de félicitations par membre de l'équipage entraîné. » — `MDG 15 l.296`

> « Vous ne pouvez pas augmenter un score de Compétence au-delà de vos propres Augmentations dans cette Compétence. Seuls les PNJ peuvent gagner des Augmentations grâce à cette Activité. » — `MDG 15 l.296`

*Exemple verbatim* : « un Personnage possédant 9 Augmentations dans Projectiles (Poudre noire) pourrait servir d'instructeur à un équipage de 30 personnes. Il obtient 5 DR sur son Test de Commandement et réussit son Test de Projectiles (Poudre noire), ce qui fait grimper la Compétence Projectiles (Poudre noire) de l'équipage de 5 Augmentations et lui fait payer 60 pistoles d'argent. » (`MDG 15 l.298`)

**Voir aussi** : [Activités en mer — MDG 15](#activités-en-mer--mdg-15), [Entraînement](#entraînement) (Activité d'Augmentation LDB 23).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesentrainement-d-equipage)

---

## Entretien du navire

**Source :** MDG 15 l.302-306.

**Preuve d’implémentation :** MDG 15 l.304

Réparer l'usure du vaisseau (planches pourries, voiles, coque incrustée). **De préférence au port** ; en mer, **pénalité supplémentaire de −20** ; un port doté de vastes installations de construction navale donne **+20**.

**Usure générale** — **Test de Métier (Charpentier *ou* Constructeur de navires) Intermédiaire (+0)**. Succès → dépenser un Encombrement de **pièces détachées de navire égal à la Taille du navire** et retirer les effets de l'événement de bord *Usure*.

> « effectuez un Test de **Métier (Charpentier** *ou* **Constructeur de navires) Intermédiaire (+0)**. En cas de succès, vous dépensez un nombre de points d'Encombrement de pièces détachées de navire égal à la Taille de votre navire et vous retirez les effets de l'événement de bord Usure. » — `MDG 15 l.304`

**Réparer les Blessures du navire** : **2 points d'Encombrement de pièces détachées par tranche de 5 Blessures** restaurées.

> « vous pouvez les réparer pour un coût de 2 points d'Encombrement de pièces détachées de navire par tranche de 5 Blessures restaurées. » — `MDG 15 l.306`

**Réparer une Blessure Critique** : **Test de Métier (Charpentier *ou* Constructeur de navires) Difficile (−20)**. Succès → dépenser un Encombrement de pièces détachées **et de bois égal à la Taille du navire** et retirer la Blessure Critique.

> « Si votre navire a subi des Blessures Critiques, vous pouvez les réparer en effectuant un Test de **Métier (Charpentier** *ou* **Constructeur de navires) Difficile (–20)**. » — `MDG 15 l.306`

**Voir aussi** : [Activités en mer — MDG 15](#activités-en-mer--mdg-15), [Artisanat](#artisanat) (Métier, Test étendu).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesentretien-du-navire)

---

<!-- ACE-INTEGRATION -->

## Activités à Altdorf — ACE Annexe I

**Source :** ACE 12 l.3-7.

Annexe I de **Aldorf, la Couronne de l'Empire (ACE)** : cinq nouvelles Activités d'interlude, réservées à la capitale impériale. Gate géographique STRICT — contrairement aux Activités Répandues/de Classe (LDB 23), ces cinq-là ne sont proposables qu'au lieu Altdorf de la carte du monde.

> « Elle offre donc aux Personnages tout le loisir de s'adonner à différentes activités entre deux aventures. Dans la section suivante se trouve une liste d'Activités potentielles pour les Personnages. Elles fonctionnent avec les règles de **WFJDR**, p. 195. » — `ACE 12 l.7`

Les cinq Activités : *Pénitence*, *Entraînement avec une arme inhabituelle*, *Tester des objets magiques*, *Mécénat*, *Recherche universitaire* (détail dans les sous-sections ci-dessous).

**Voir aussi** : [Cadre général « Entre deux aventures »](#cadre-général--entre-deux-aventures-), [Activités Répandues (LDB 23)](#activités-répandues-ldb-23) (Opérations Bancaires — Mécénat en est une variante), [Pénitence (LDB 41)](religion.md#pénitence) (renvoi — pénitence MJ-arbitrée en réponse à la Colère des dieux, distincte de l'Activité *Pénitence* ci-dessous), [Colère des dieux — déclencheur Maladresse](religion.md#colère-des-dieux--déclencheur-maladresse), [Corruption & mutation](corruption.md) (Tester des objets magiques — Exposition mineure).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesactivites-a-altdorf-ace-annexe-i)

---

## Pénitence (ACE)

**Source :** ACE 12 l.9-15.

Pèlerinage à Altdorf (ou parcours des chemins saints si déjà sur place) pour se défaire de Points de Péché accumulés.

> « Après un pèlerinage adéquat, faites un Test de **Prière Accessible (+20)**. Si vous réussissez, enlevez 1 point de Péché, ou 2 sur un Succès Impressionnant (+4 DR) ou mieux. Si vous échouez ce Test, vous subissez 1 État *Exténué* le premier jour de votre prochaine aventure : vous souffrez d'une fatigue physique et spirituelle. Si vous faites une Maladresse sur le jet, réalisez un Test sur le Tableau de la Colère des Dieux (**WFJDR**, p. 218) à la place. » — `ACE 12 l.15`

- Test **Prière Accessible (+20)**.
- Succès (+4 DR ou mieux) → **−2** Points de Péché ; succès (0 à +3 DR) → **−1** Point de Péché.
- Échec → 1 État *Exténué* le premier jour de la prochaine aventure.
- Maladresse → Test sur le Tableau de la Colère des dieux **à la place** du résultat normal.

**Voir aussi** : [Points de Péché — définition et accumulation](religion.md#points-de-péché--définition-et-accumulation), [Colère des dieux — déclencheur Maladresse](religion.md#colère-des-dieux--déclencheur-maladresse), [Table d100 — Colère des dieux (verbatim)](religion.md#table-d100--colère-des-dieux-verbatim).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitespenitence-ace)

---

## Entraînement avec une arme inhabituelle (ACE)

**Source :** ACE 12 l.17-21.

Maîtriser une arme trop singulière pour un usage immédiat (ex. l'arme de Harald l'Infâme) exige un entraînement dédié.

> « Après ce difficile entraînement, faites un Test de **Corps à corps** ou de **Projectiles Complexe (−10)** selon la spécialisation de l'arme que vous tentez de maîtriser. Si le Test réussit, vous avez maîtrisé l'arme. Si vous échouez, le Personnage devra attendre le prochain moment de pause après une aventure pour recommencer. » — `ACE 12 l.21`

- Test **Corps à corps** ou **Projectiles Complexe (−10)**, selon la catégorie de l'arme visée.
- Succès → arme maîtrisée (lève le prérequis `requiresMastery`).
- Échec → nouvelle tentative reportée au prochain interlude.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesentrainement-avec-une-arme-inhabituelle-ace)

---

## Tester des objets magiques (ACE)

**Source :** ACE 12 l.23-42.

Étudier un artefact magique dont l'activation n'est pas évidente (code secret, geste, énigme), via la Compétence Recherche — risqué en cas d'échec sévère.

> « Ce qu'ils apprennent dépend du résultat d'un Test de **Recherche Complexe (−10)**. » — `ACE 12 l.29`

Table des résultats (`ACE 12 l.31-42`) :

| DR | Résultat | Information apprise |
|---|---|---|
| +4 ou plus | Succès Impressionnant/Stupéfiant | Étude en profondeur : plein potentiel de l'objet et tous ses dangers éventuels. |
| +0 à +3 | Succès Minime à Succès | Fonction principale de l'objet et comment l'activer. |
| −0 à −3 | Échec Minime à Échec | Aucune information utile sur l'artéfact. |
| −4 ou moins | Échec Impressionnant/Stupéfiant | Rien appris, **et** Test d'Exposition mineure à la Corruption (contamination magique). |

**Voir aussi** : [Corruption & mutation](corruption.md) (Exposition mineure).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitestester-des-objets-magiques-ace)

---

## Mécénat (ACE)

**Source :** ACE 12 l.45-49, ACE 12 l.57-65 (table).

Variante d'Opération Bancaire (ch.23) pratiquée à Altdorf : sponsoriser un dramaturge prometteur plutôt qu'épargner.

> « Comme pour n'importe quel investissement, vous devez réaliser deux Opérations : une première quand vous donnez votre argent (au moins 5 CO) et une seconde quand vous essayez de le récupérer. Quand vous tentez de récupérer votre investissement, faites un Test d'**Évaluation Intermédiaire (+0)** pour voir si vous avez été capable de trouver un auteur de talent, et consultez le tableau ci-contre pour déterminer le résultat. » — `ACE 12 l.49`

Table des résultats (`ACE 12 l.57-65`) :

| DR | Résultat |
|---|---|
| +6 ou plus | Classique instantané ; inverse tout Test de Sociabilité (amateur de théâtre) la prochaine aventure ; investissement récupéré avec un profit de 20 %. |
| +3 à +5 | Succès modéré ; inverse un Test de Sociabilité (amateur d'art) ; investissement récupéré intégralement. |
| +0 à +2 | Trop moralisatrice mais places vendues ; inverse un Test de Sociabilité (amateur d'art) ; moitié de l'investissement récupérée. |
| −0 à −2 | Extrêmement ennuyeuse ; investissement perdu. |
| −3 à −5 | Insultante ; investissement perdu, un noble offensé jure de provoquer en duel les financeurs. |
| −6 ou moins | Désastre ; investissement perdu, attire un inspecteur fiscal ou un répurgateur (au choix). |

**Voir aussi** : [Opérations Bancaires](#opérations-bancaires) (ch.23, dépôt invest/planque).

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesmecenat-ace)

---

## Recherche universitaire (ACE)

**Source :** ACE 12 l.51-55, ACE 12 l.67.

Consultation des bibliothèques/laboratoires d'un Collège de Magie à Altdorf pour mémoriser un sort à moindre coût.

> « Une fois au Collège, réalisez un Test de **Recherche Intermédiaire (+0)**. Chaque +DR vous permet de mémoriser un sort pour 100PX de moins que son prix normal (pour un minimum de 100PX). Pour bénéficier de cette réduction, vous devez acheter le sort immédiatement. » — `ACE 12 l.55`

> « inutile pour les nouveaux sorciers qui n'ont pas encore appris un nombre de sorts égal à leur Bonus d'Intelligence, mais les sorciers plus expérimentés bénéficient grandement de ces visites, qui leur permettent de rafraîchir leurs connaissances. » — `ACE 12 l.67`

- Test **Recherche Intermédiaire (+0)**.
- Chaque +DR → −100 PX sur le prix du prochain sort mémorisé (plancher 100 PX).
- Achat du sort **immédiat**, sinon la remise est perdue.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesrecherche-universitaire-ace)

