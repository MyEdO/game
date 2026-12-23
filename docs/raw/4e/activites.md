# Atlas RAW — Activités & Événements (Entre deux aventures)

> Base de connaissance des **règles WFRP4 (RAW)**, consolidées sur les livres autorisés, à usage d'agent
> (vérifier que le code respecte le RAW). Chaque règle cite sa source `LIVRE NN l.X-Y`
> (NN = préfixe du fichier de chapitre, l = lignes du `.md` source). **Voir aussi** tisse les renvois
> entre règles ; **Implémente** référence l’état calculé du topic dans le rapport pur.
> Conventions d'abréviation : voir [`sources.md`](../sources.md).
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).
- [Activités de criminel — DSLF 40](#activités-de-criminel--dslf-40)
- [Activités confiées à un mercenaire — HOW 02, 09, 14, 18](#activités-confiées-à-un-mercenaire--how-02-09-14-18)

---

## Sommaire

- [Cadre général « Entre deux aventures »](#cadre-général--entre-deux-aventures-)
- [Tableau des Événements (d100)](#tableau-des-événements-d100)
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
  - [Changement de Carrière](#changement-de-carrière)
  - [Dressage](#dressage)
  - [Entraînement](#entraînement)
  - [Faites-moi une Faveur !](#faites-moi-une-faveur-)
  - [Opérations Bancaires](#opérations-bancaires)
  - [Revenus](#revenus)
- [Artisanat](#artisanat)
- [Consulter Un Expert](#consulter-un-expert)
- [Invention !](#invention-)
- [Passer Commande](#passer-commande)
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

### Règle

#### Le déroulé › Dans l'ordre

Tout ce chapitre est facultatif. (LDB 21 l.110)

1. **Tire un événement** : 1d100 par Personnage. (LDB 22 l.5)
2. **Dépense ton argent.** Le MJ dit ce que tu peux acheter. (LDB 23 l.15)
3. **Choisis tes Activités** : une par semaine, trois au plus, même si l'attente dure des années. (LDB 23 l.5)
4. **Ce qui te reste d'argent disparaît**, sauf ce que tu as mis de côté ou gagné avec une Activité. (LDB 23 l.15, LDB 23 l.19)

### Preuves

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

### Règle

#### Les événements › Ton événement

| 1d100 | Ce qui arrive |
|---|---|
| 01–03 | **Allié inculpé.** Une Activité et un Test de Savoir (Loi) Accessible (+20) le libèrent, si tu as une licence de la Guilde de Droit. Sinon, il faut trois Activités du groupe. Libéré : on te doit une Faveur Majeure. Sinon, il est pendu |
| 04–06 | **Enchères ésotériques.** Un vieux livre pour 10 CO. Il donne +20 à la *Recherche de savoir* d'un Lettré |
| 07–10 | **Trahison !** Un proche se retourne contre toi, et cela pèsera sur la prochaine aventure |
| 11–14 | **Imprévu.** Ta monture s'est enfuie. Test de Dressage (Cheval) Accessible (+20), ou elle est perdue. Sans monture, tu as une ampoule au pied |
| 15–18 | **Eh ! Tu as renversé ma pinte !** Quelqu'un du coin t'en veut et cherchera à se venger |
| 19–21 | **Répression du crime.** Les Voleurs ne tirent rien de *Revenus*, et n'ont droit qu'à une planque pour leur argent |
| 22–25 | **Le prévôt arrive.** Chacun perd 30 % de son argent avant de choisir ses Activités |
| 26–29 | **Fausse monnaie.** *Revenus* et *Opérations bancaires* : 20 % de moins |
| 30–33 | **Profits abondants.** Riverains : *Revenus* donne 50 % de plus |
| 34–36 | **Un homme averti en vaut deux.** Un Point de Chance de plus, au maximum, pendant la prochaine aventure |
| 37–40 | **Festivités.** Tu perds une Activité |
| 41–44 | **Météo défavorable.** Pendant la prochaine aventure, −10 aux Tests sociaux, et la nourriture coûte 20 % de plus |
| 45–48 | **Météo radieuse.** Tu peux prendre une ambition de plus |
| 49–52 | **Mauvaise récolte.** Ruraux : pas de *Revenus*. La nourriture coûte le double pendant la prochaine aventure |
| 53–56 | **Maladie pernicieuse.** Test de Résistance Facile (+40), ou tu attrapes le Flux sanglant |
| 57–60 | **Complications monstrueuses.** *Revenus* ne rapporte rien tant qu'un monstre rôde. Chacun peut donner une Activité pour s'en charger, en jouant la scène. Vaincu, il rapporte un *Revenus* gratuit à chacun |
| 61–63 | **L'étreinte de Morr.** Un proche meurt |
| 64–65 | **Nouvelle lune.** Voleurs : *Revenus* donne 20 % de plus |
| 66–67 | **Vieilles dettes.** On te réclame une Faveur Majeure ou Importante à la prochaine aventure. Tu perds une Activité à t'y préparer |
| 68–69 | **Opportunité de passage.** Citadins et Ruraux : *Revenus* donne 50 % de plus |
| 70–71 | **Paix et sérénité.** Tu commences la prochaine aventure en pleine forme |
| 72–73 | **Colporteur.** Pour 3 sous de bière, +10 à *Dernières nouvelles* |
| 74–76 | **Animal malade.** Test de Soin aux animaux Intermédiaire (+0), ou il meurt |
| 77–79 | **Mise à sac.** On vole tout ton argent avant que tu le places. S'il y avait moins de 1 CO, on prend aussi ton objet le plus précieux |
| 80–82 | **Émeutes.** Courtisans : pas de *Revenus*. Tire tout de suite pour savoir si ta banque fait faillite. +10 pour *Semer la dissension* |
| 83–85 | **Kleptomane.** Tu perds la moitié de l'argent de la dernière aventure |
| 86–88 | **Soupçonné d'hérésie.** Test de Charme Très difficile (−30), ou un Répurgateur devient ton ennemi |
| 89–91 | **Suspect.** Chacun perd une Activité. Voleurs : pas de *Revenus* avant la fin de la prochaine aventure |
| 92–94 | **Rien à signaler** |
| 95–97 | **Considération inattendue.** Quelqu'un que tu as aidé te le rend : un bel objet, ou une bourse au début de la prochaine aventure |
| 98–00 | **Mercenaires particuliers.** *Entraînement* et *Apprentissage particulier* coûtent 20 % de moins pour le combat. +20 aux Tests de l'*Entraînement au combat* |

(LDB 22 l.10-135)

### Preuves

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

### Règle

#### L'argent › Tout disparaît

**À la fin de tes Activités, il ne te reste rien** de l'argent de la dernière aventure. À toi de raconter où il est passé. (LDB 23 l.15, LDB 23 l.17)

- **Pour en garder** : l'Activité *Opérations bancaires*. (LDB 23 l.19)
- **Pour en avoir à la prochaine aventure** : l'Activité *Revenus*. Elle paie après que le reste a disparu. (LDB 23 l.19, LDB 23 l.191)

### Preuves

> « Après avoir effectué un lancer sur le Tableau des Événements, vous pouvez dépenser l'argent avec
> lequel vous avez terminé la dernière aventure. […] tout l'argent restant à votre Personnage est
> considéré dépensé. En totalité. »

L'argent non sécurisé (voir *Opérations Bancaires*) disparaît avant la prochaine aventure. Les Revenus sont crédités **après** le gaspillage (LDB 23 l.191 : « vous est seulement remis une fois que vous avez disposé de l'argent de votre dernière aventure »).

Implémenté sous la règle optionnelle maison `argent-a-gaspiller`, désactivée par défaut (LDB 21 l.108-110 ; arbitrage du 2026-12-18, verbatim au champ `maison`, MyEdO/game#7129) : sans elle, la clôture de l'interlude paie les intérêts d'Entreprise (ADE3 07 l.19), et chaque jour de son repos la compagnie de chaque héros paie le coût d'un jour de son Statut tenu (LDB 57 l.36), ou le héros passe à l'entretien ordinaire. Le travail au tour de campagne n'est pas un entre-deux : il n'y a ni gaspillage ni clôture.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesargent-a-gaspiller)

---

## Devoirs et Responsabilités

**Source :** LDB 23 l.22-56.

### Règle

#### Les devoirs › Aux niveaux 3 et 4 de ta Carrière

**Prends l'Activité *Revenus***, ou tu descends d'un niveau. Tu gardes tes Augmentations, mais ton Statut baisse. Pour remonter, il faut payer les PX de nouveau. (LDB 23 l.33, LDB 23 l.35, LDB 23 l.37)

#### Les devoirs › Elfes

**Une Activité part toujours** à garder le contact avec les tiens, si l'attente dure trois semaines ou plus. (LDB 23 l.56)

### Preuves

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

### Règle

#### Argent et réputation › Revenus

**Travaille à ton métier.** Fais un Test Accessible (+20) de la Compétence en italique au premier niveau de ta Carrière. (LDB 08 l.110, LDB 08 l.120, LDB 23 l.191)

| Statut | Gain, par point de Standing |
|---|---|
| Bronze | 2d10 sous |
| Argent | 1d10 pistoles |
| Or | 1 CO |

(LDB 08 l.114-118)

Raté, tu gagnes la moitié. À −6 DR ou pire, rien. (LDB 08 l.110)

#### Argent et réputation › Opérations bancaires

**À la banque**, à partir du Statut Argent. Choisis un taux de 1 à 10 %, ou lance 1d10. (LDB 23 l.168)

- **Pour retirer**, il faut une autre Activité *Opérations bancaires*, tout de suite ou plus tard. (LDB 23 l.168)
- **Lance alors 1d100.** Au taux ou en dessous, la banque a fait faillite et tu perds tout. Au-dessus, tu reprends ta mise et les intérêts. (LDB 23 l.168)

**Dans une planque**, pour tous. Pas d'intérêts, et tu la vides sans Activité avant une aventure. Lance 1d100 : à 10 ou moins, on t'a tout volé. (LDB 23 l.170)

#### Apprendre › Entraînement

**Une Augmentation hors de ta Carrière**, avec un tuteur. En plus des PX, paie-le : (LDB 23 l.134)

- **Caractéristique ou Compétence de base** : autant de sous que de PX, et 1d10 sous. (LDB 23 l.136)
- **Compétence avancée** : le double. (LDB 23 l.136)

Un tuteur rare se trouve avec *Consulter un expert*. Pour un savoir interdit, il voudra une Faveur Importante. (LDB 23 l.153)

#### Apprendre › Apprentissage particulier

**Un Talent hors de ta Carrière**, avec un tuteur. (LDB 23 l.68, LDB 23 l.70)

- **Prix** : les PX du Talent, et 2d10 pistoles par tranche de 100 PX. (LDB 23 l.72)
- **Test Difficile (−20)** de la Caractéristique ou de la Compétence la plus proche du Talent. (LDB 23 l.72)
- **Raté**, les PX et l'argent sont perdus. Tu gagnes +10 par échec si tu réessaies une autre fois. (LDB 23 l.68, LDB 23 l.72)

#### Dresser › Dressage

**Une nouvelle aptitude pour ton animal**, prise dans le Trait *Dressé* : Test de Dressage Accessible (+20). (LDB 23 l.130)

#### Apprendre › Changement de Carrière

**N'importe quel niveau qui colle à ton histoire**, avec l'accord du MJ. Gratuit si ton niveau est fini, 100 PX sinon. (LDB 23 l.108)

#### Les Faveurs › Ce que tu dois

On te demande souvent une Faveur au lieu d'argent, à rendre plus tard. (LDB 23 l.141, LDB 23 l.143)

| Faveur | Ce qu'elle demande | Pour s'en acquitter |
|---|---|---|
| Mineure | Quelques heures | Une Activité, si le MJ est d'accord |
| Majeure | Jusqu'à plusieurs semaines, avec des risques | Deux Activités de suite ou plus, si le MJ est d'accord |
| Importante | Des mois, au péril de ta vie | Une aventure entière |

(LDB 23 l.147-151)

**La refuser** fait baisser ton Statut de 1, si cela se sait. Et la personne peut se venger. (LDB 23 l.141)

### Preuves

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

### Changement de Carrière

**Source :** LDB 23 l.105-108.

Avec accord du MJ :
- Carrière actuelle **achevée** → changement gratuit vers tout Niveau compatible.
- Carrière **non achevée** → coûte **100 PX**.

Le temps illustre présentations, pots-de-vin, licences, etc.

**Implémente :** [État calculé](../implemente.generated.md#4eactiviteschangement-de-carriere)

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

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesrevenus)

---

## Artisanat

**Source :** LDB 23 l.75-103.

### Règle

#### Fabriquer soi-même › Ce qu'il faut

- **La Compétence Métier** qui convient à l'objet. (LDB 23 l.76)
- **Les outils du métier** : 3 CO. (LDB 23 l.76, LDB 69 l.10)
- **Un atelier** où travailler. Le tien coûte 80 CO. (LDB 23 l.76, LDB 69 l.9)
- **Les matières premières**, achetées avant de commencer : en général un quart du prix de l'objet. Selon ce que tu fabriques, le MJ peut changer ce prix. (LDB 23 l.76)

#### Fabriquer soi-même › Le Test

1. **Prends l'Activité *Artisanat*.** Chacune donne un jet. (LDB 23 l.102)
2. **Fais un Test étendu de Métier.** Le MJ fixe sa Difficulté, le plus souvent d'après la Disponibilité de l'objet : (LDB 23 l.78)

| Disponibilité | Difficulté |
|---|---|
| Commune | Accessible (+20) |
| Limitée | Intermédiaire (+0) |
| Rare | Complexe (−10) |
| Exotique | Très difficile (−30) |

(LDB 23 l.80-85)

3. **Cumule les DR** jusqu'au total, que le MJ fixe d'après le prix de l'objet : (LDB 23 l.87)

| Prix en | DR à réunir |
|---|---|
| Bronze | 5 |
| Argent | 10 |
| Or | 15 ou plus |

(LDB 23 l.89-93)

**Avec des Défauts et des Atouts** : chaque Défaut divise ce total par deux, puis chaque Atout ajoute 5. (LDB 23 l.95)

**Pas fini ?** Garde l'ouvrage chez toi, ou emporte-le en aventure si c'est possible. (LDB 23 l.102)

#### Fabriquer soi-même › En pleine aventure

**Avec du temps, de quoi travailler et la Compétence**, pas de Test : tu fais ton métier. (LDB 09 l.354)

**Test de Métier** si tu te presses, si les conditions sont mauvaises, ou si tu veux inventer ou soigner l'ouvrage. (LDB 09 l.354)

C'est souvent un Test étendu. Le total de DR et le temps suivent l'ampleur de l'ouvrage. (LDB 09 l.356)

#### Fabriquer soi-même › Sans atelier, sans matières premières

**Concocter** : une Activité *Artisanat* gratuite, sans atelier, pour une potion ou un remède d'apothicaire. (LDB 10 l.241) <!-- id: concocter -->

**Concocter** : une Activité *Artisanat* ou *Brasser une potion* gratuite, sans atelier ni laboratoire, avec Métier (Apothicaire) ou Métier (Alchimiste). (VDM 12 l.421) <!-- 4e --> <!-- remplace: concocter -->

**Un atelier d'artisan en entreprise** : les matières premières ne coûtent rien pour le Métier choisi, sauf pour une invention. (ADE3 11 l.19)

### Preuves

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

## Consulter Un Expert

**Source :** LDB 23 l.111-126.

### Règle

#### Faire faire › Trouver qui sait le faire

**Tu connais déjà quelqu'un** : pas besoin de le chercher, si le MJ est d'accord. (LDB 23 l.118)

1. **Prends l'Activité *Consulter un expert*.** Test de Ragot (+0), selon la taille du lieu. (LDB 23 l.118)
2. **Raté** : tu tombes sur un prétendu spécialiste, et le MJ décide de ce que valent ses conseils. (LDB 23 l.118)
3. **Réussi : décide-le à te recevoir**, par un Test de Charme, un don, ou une Faveur plus ou moins grande à rendre un jour. (LDB 23 l.120)

### Preuves

En deux étapes :

1. **Localiser l'expert :** Test **Ragot Intermédiaire (+0)** (Difficulté selon taille de la ville). Succès = expert qualifié trouvé. Échec = charlatan local.
2. **Consulter :** le convvaincre peut demander un Test **Charme**, un don au Temple de Verena, ou une Faveur (Mineure à Importante selon la difficulté du sujet).

Sur succès d'une consultation de savoir : gagne une **Relance Experte** (utilisable uniquement pour un Test lié à ce savoir, avant la fin de la prochaine aventure).

Une relation établie avec un expert = consultable gratuitement (sans Activité) lors des futurs interludes.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesconsulter-un-expert)

---

## Invention !

**Source :** LDB 23 l.154-162.

### Règle

#### Inventer › Le plan

1. **Choisis les objets à combiner** : deux pistolets pour un pistolet à répétition, des pigeons et des bombes pour des pigeons-bombardiers. (LDB 23 l.157)
2. **Dépense 1 Activité** et fais un Test de Métier (Ingénieur). Le MJ fixe la Difficulté selon l'extravagance. (LDB 23 l.157)
3. **Réussi** : le plan est prêt. Chaque DR donne +1 DR à la construction. (LDB 23 l.157)

#### Inventer › La construction

**De tes mains**, par *Artisanat* : Test Très difficile (−30), et le total de DR habituel. Il faut la Compétence de chaque objet combiné. Les matières premières coûtent deux fois le prix de tous ces objets, avec la Disponibilité du plus rare. (LDB 23 l.159)

**Par un autre**, par *Passer commande* : six fois le prix de tous ces objets. Il faut sans doute chercher un expert avant. (LDB 23 l.159, LDB 23 l.162)

**Ce que fait l'invention** : le MJ en fixe les règles. (LDB 23 l.162)

### Preuves

En deux étapes :

**1. Planifier :** décider quels équipements combiner. Test **Métier (Ingénieur)** — Difficulté selon l'extravagance (MJ). Succès → DR obtenus = bonus DR à la phase Construction.

**2. Construire :** via *Artisanat* ou *Passer commande*.
- *Artisanat* : Test Très difficile (−30) ; matériaux = 2× le prix courant des équipements à combiner ; Disponibilité = celle de l'équipement le plus limité.
- *Passer commande* : trouver d'abord un expert (*Consulter un expert*) ; coût = 6× le prix courant des équipements à combiner.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesinvention)

---

## Passer Commande

**Source :** LDB 23 l.179-184.

### Règle

#### Faire faire › Commander

**Pour un objet Exotique ou très spécial**, qui n'est jamais en stock. (LDB 23 l.180, LDB 23 l.182)

1. **Trouve un fournisseur** capable de l'avoir ou de le fabriquer. (LDB 23 l.182, LDB 23 l.184)
2. **Prends l'Activité *Passer commande*** et paie. Un seul objet Exotique par Activité. (LDB 23 l.182)
3. **L'objet t'attend** après ta prochaine aventure. (LDB 23 l.182)

**Plus rare encore** (commande spéciale à la Guilde des Ingénieurs, poison virulent, objet ensorcelé) : au moins deux Activités *Passer commande* de suite, avec l'accord du MJ. Le prix va de très élevé à faramineux. Il peut y falloir une Faveur, ou une aventure entière. (LDB 23 l.100)

### Preuves

Acquérir des objets de rareté **Exotique** (ou très spécialisés, jamais en stock). Nécessite connaître un fournisseur — sinon, faire d'abord *Consulter un expert*.

**Coût :** prix de l'objet à la commande.

**Délai :** l'objet est livré **après la prochaine aventure** (= au début de l'interlude suivant, LDB 23 l.182).

Un seul objet Exotique par Activité *Passer commande*.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitespasser-commande)

---

## Activités de Classe (LDB 23)

**Source :** LDB 23 l.196-250.

### Règle

#### Argent et réputation › Réputation

**Pour les Citadins, les Courtisans et les Lettrés.** Pour les autres, ses Tests sont plus durs d'un cran. (LDB 23 l.197)

Dépense le plus que *Revenus* pourrait te rapporter : 40 sous si tu gagnes 4d10 sous. Puis fais un Test Intermédiaire (+0) de la Compétence qui te fait gagner de l'argent. (LDB 23 l.230, LDB 23 l.234)

| DR | Ton Standing, pendant la prochaine aventure |
|---|---|
| +6 ou plus | +2 |
| Réussi | +1 |
| Raté | Rien |
| −6 ou moins | −1 |

(LDB 23 l.234)

#### Se renseigner et agir › Dernières nouvelles

**Pour les Itinérants et les Riverains.** Pour les autres, ses Tests sont plus durs d'un cran. (LDB 23 l.197)

Test de Ragot Intermédiaire (+0). Réussi, une rumeur intéressante, et une de plus par DR. À −4 DR ou pire, une fausse que tu crois vraie. (LDB 23 l.201, LDB 23 l.203)

#### Se renseigner et agir › Observer une cible

**Pour les Roublards.** Pour les autres, ses Tests sont plus durs d'un cran. (LDB 23 l.197)

Test de Perception Intermédiaire (+0). Réussi, tu peux inverser les dés d'un Test contre cette cible pendant la prochaine aventure. Le MJ te donne aussi des informations selon tes DR, vraies ou fausses. (LDB 23 l.213, LDB 23 l.218)

#### Se renseigner et agir › Recherche de savoir

**Pour les Lettrés.** Pour les autres, ses Tests sont plus durs d'un cran. (LDB 23 l.197)

Il faut une bibliothèque, des archives ou un temple de Verena. Test de Savoir Accessible (+20) sur le sujet, ou d'Intelligence Complexe (−10) si tu n'as pas ce Savoir et que tu sais lire. (LDB 23 l.222, LDB 23 l.224, LDB 23 l.226)

- **Réussi** : une information utile ou cachée, et une de plus par DR. (LDB 23 l.226)
- **À −4 DR ou pire** : une fausse, que tu crois vraie. (LDB 23 l.226)

#### Se renseigner et agir › Semer la dissension

**Pour les Citadins et les Ruraux.** Pour les autres, ses Tests sont plus durs d'un cran. (LDB 23 l.197)

Deux Activités pour monter les gens contre quelqu'un, un groupe ou une institution. Pour un Agitateur, elles comptent aussi comme *Revenus*. (LDB 23 l.238, LDB 23 l.240)

1. **Test de Ragot Accessible (+20)** pour savoir qui compte en ville. (LDB 23 l.242)
2. **Test de Charme**, selon la cible : Facile (+40) contre un noble cruel, Difficile (−20) contre un hospice de Shallya. (LDB 23 l.242)
3. **À la prochaine aventure**, un Test de Charme rassemble la foule contre elle. Le MJ fixe sa Difficulté. (LDB 23 l.244)

- **Réussi** : la foule insulte la cible et lui jette des légumes. À +4 DR ou plus, elle peut lyncher ou incendier. (LDB 23 l.246)
- **Raté** : personne ne bouge, et la cible peut l'apprendre. (LDB 23 l.246)
- **Contre une autre cible**, le Test est plus dur de deux crans. (LDB 23 l.248)

#### Se battre › Entraînement au combat

**Pour les Guerriers et les Itinérants.** Pour les autres, ses Tests sont plus durs d'un cran. (LDB 23 l.197)

Test Intermédiaire (+0) d'une Compétence de Corps à corps ou de Projectiles. Réussi, tu peux inverser les dés d'un Test de cette Compétence pendant la prochaine aventure. Tu peux la prendre plusieurs fois. (LDB 23 l.207, LDB 23 l.209)

### Preuves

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

### Règle

#### Se battre › Tir parfait de Fanmaris

Test de Projectiles (Arc) Complexe (−10). Réussi, une fois pendant la prochaine aventure, après un Round à viser, ton tir gagne tout ce que ses DR permettent : (AA 12 l.9)

| DR du tir | Il gagne |
|---|---|
| +1 | Tu choisis la Localisation |
| +2 à +3 | Perforante. Si l'arme l'est déjà, 2 Dégâts de plus |
| +4 à +5 | Un Coup Critique |
| +6 | Dévastatrice. Si l'arme l'est déjà, Percutante |

(AA 12 l.11-16)

**Jamais Guerrier ?** Ses Tests sont plus durs d'un cran. (AA 12 l.5)

#### Se battre › Défense de Leitdorf

Test de Corps à corps Complexe (−10). Réussi, une fois pendant la prochaine aventure, après au moins un Round Engagé, attaque à −10. L'adversaire se défend sans ses Talents ni ses Augmentations. (AA 12 l.28, AA 12 l.30)

- **Tu gagnes** : tu subis aussi 1d10 Dégâts, sans compter ton armure. (AA 12 l.30)
- **Il gagne** : il t'inflige un Coup Critique. (AA 12 l.30)

**Jamais Guerrier ?** Ses Tests sont plus durs d'un cran. (AA 12 l.5)

#### Se battre › Méthode Alcatani

Il faut *Coude-à-coude* 2. Test de Commandement Complexe (−10). Par DR, un Personnage gagne un rang de *Coude-à-coude* pour la prochaine aventure, sans dépasser le tien. *Exaltant* multiplie leur nombre. (AA 12 l.35, AA 12 l.41, AA 12 l.43)

**Jamais Guerrier ?** Ses Tests sont plus durs d'un cran. (AA 12 l.5)

#### Argent et réputation › Vendre tes aventures

Test de Charme Complexe (−10), ou de Divertissement (Narration) Intermédiaire (+0). Réussi, 2d10 pistoles, et tu peux inverser les dés d'un Test de Charme ou de Narration pendant la prochaine aventure. (AA 12 l.49)

**Jamais Guerrier ?** Ses Tests sont plus durs d'un cran. (AA 12 l.5)

#### Faire faire › Remaniement du contremaître

**Un objet de qualité, contre une mission dangereuse.** (AA 12 l.53)

1. **Choisis une Possession et ses Atouts.** Prix final de 20 CO au plus, sauf avis du MJ. (AA 12 l.55)
2. **Test de Ragot Intermédiaire (+0)** pour trouver qui te confiera la mission. (AA 12 l.57)
3. **Test de Corps à corps ou de Projectiles Complexe (−10).** Tu as l'objet dans tous les cas, et une Blessure critique au hasard. Ton armure ne peut pas la dévier. (AA 12 l.59)

- **Réussi** : retire 20 au jet de la Blessure critique, 01 au moins. (AA 12 l.59)
- **Raté** : ajoute-lui le prix de l'objet en CO. (AA 12 l.59)

**La mission au hasard**, en trois jets. D'abord, où aller : (AA 12 l.66)

| 1d100 | Où aller |
|---|---|
| 01–05 | Une cabane sinistre à l'orée des bois |
| 06–10 | Un abattoir des quartiers pauvres |
| 11–15 | Un rucher aux abeilles très territoriales |
| 16–20 | Un entrepôt qui sent la poudre noire |
| 21–25 | Une tour de signalisation impériale |
| 26–30 | Une auberge-relais pleine de cochon |
| 31–35 | Une maison de ville aux rideaux très épais |
| 36–40 | Un camp militaire |
| 41–45 | Une étable luxueuse, avec deux étalons agressifs |
| 46–50 | Un parc à bestiaux et ses chiens affamés |
| 51–55 | Un égout à l'odeur épouvantable |
| 56–60 | Un bureau plein de papiers et de lampes à huile |
| 61–65 | Une clairière et sa grande pierre levée |
| 66–70 | Une fosse, en plein combat |
| 71–75 | Une caverne jonchée d'os brisés |
| 76–80 | Un cimetière aux tombes remuées |
| 81–85 | Une tour de sorcier au sol couvert d'une étrange substance |
| 86–90 | Un temple de Verena abandonné |
| 91–95 | Une cave aux rendez-vous secrets |
| 96–00 | Un quai pourri |

(AA 12 l.68-92)

Puis quoi trouver : (AA 12 l.66)

| 1d100 | Quoi trouver |
|---|---|
| 01–05 | Un coffre verrouillé, très lourd |
| 06–10 | Des sacs d'épices rares d'Ind |
| 11–15 | Un bocal scellé d'Arabie |
| 16–20 | Une plaque d'or des Terres du Sud |
| 21–25 | Une épée brisée en trois |
| 26–30 | Un collier d'obsidienne |
| 31–35 | Un noble enlevé |
| 36–40 | Une sacoche de poudre de malepierre |
| 41–45 | Un titre de propriété |
| 46–50 | Des décoctions d'apothicaire |
| 51–55 | Un hors-la-loi emprisonné |
| 56–60 | Le marteau de guerre d'un prêtre de Sigmar |
| 61–65 | Un tome interdit |
| 66–70 | Une arme à feu naine |
| 71–75 | Un enfant disparu, en pleurs |
| 76–80 | Un crâne qui semble de cristal |
| 81–85 | Un talisman de jade aux runes étranges |
| 86–90 | Une pièce d'armure d'un général célèbre |
| 91–95 | Une carte et ses secrets |
| 96–00 | Un appareil d'ingénierie naine |

(AA 12 l.94-120)

Et pour qui : (AA 12 l.66)

| 1d100 | Pour qui |
|---|---|
| 01–05 | Un incorrigible romantique |
| 06–10 | Un ingénieur nain courroucé |
| 11–15 | Un noble à la vie dissolue |
| 16–20 | Un chef cuisinier halfling désespéré |
| 21–25 | Un chef de culte |
| 26–30 | Une sentinelle expérimentée |
| 31–35 | Un diplomate elfe |
| 36–40 | Un ratier paranoïaque |
| 41–45 | Un orphelin plaintif |
| 46–50 | Un noble en exil |
| 51–55 | Un Tueur de trolls furieux |
| 56–60 | Un prêtre important |
| 61–65 | Un enquêteur halfling |
| 66–70 | Un elfe masqué, sous une capuche |
| 71–75 | Un marchand nerveux |
| 76–80 | Un répurgateur agressif |
| 81–85 | Un criminel intimidant |
| 86–90 | Un humble enquêteur |
| 91–95 | Un général à la tête d'une armée |
| 96–00 | Un émissaire impérial |

(AA 12 l.122-145)

### Preuves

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

### Règle

#### Gagner ou perdre un Trait › Convalescence

**Une Activité entre deux aventures**, dans un hospice, un temple ou un monastère. Fais un Test de Calme Très Difficile (−30), plus facile si les soins sont bons. (ADE II 9 l.29, ADE II 9 l.33)

- **Réussi** : retire un Trait Psychologique de ton choix. (ADE II 9 l.33)
- **Raté** : à ta prochaine aventure, tu peux inverser un Test de Calme fait pour résister à ce Trait. (ADE II 9 l.33)

### Preuves

Requiert accès à un lieu de repos (hospice, monastère, temple). Contexte : surmonter un Trauma Psychologique.

**Test :** Calme Très Difficile (−30) (Difficulté réductible selon qualité des soins).

- Succès → éliminer **un Trait Psychologique** de son choix.
- Échec → se sent mieux quand même ; peut **inverser** un Test de **Calme** pour résister aux effets du Trait lors de la prochaine aventure.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesnouvelle-activite-convalescence-ade-ii-annexe-i)

---

## Identifier un artefact magique — ADE II 04

**Source :** ADE II 04 l.39-52.

### Règle

#### Trouver un objet magique › L'identifier

- **Avec le Talent *Détection d'artefact*** : touche l'objet et fais un Test d'Intuition. (ADE II 04 l.41)
- **Sinon** : une semaine par essai, en général dans un laboratoire ou une bonne bibliothèque, et un Test de Savoir (Magie) Intermédiaire (+0). (ADE II 04 l.41)

| DR | Ce que tu apprends |
|---|---|
| +6 ou plus | Tout, Particularités comprises |
| +4 à +5 | Ce que c'est, et s'il a des Particularités. Le MJ peut en taire les détails |
| +2 à +3 | Ce que c'est, et ses Particularités visibles |
| +0 à +1 | Ce que c'est, et une Particularité cachée |
| −0 à −1 | Rien, mais tu le sais. Tu vois ses Particularités évidentes |
| −2 à −3 | Tu le prends pour un objet du même genre. Tu vois ses Particularités évidentes |
| −4 à −5 | Pareil, et tu lui crois une Particularité qu'il n'a pas |
| −6 ou moins | Pareil, et tu lui en crois deux ou plus |

(ADE II 04 l.43-52)

### Preuves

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

### Règle

#### Péché et Colère des dieux › Pénitence entre deux aventures

**Pour perdre des Points de Péché**, après un pèlerinage. Test de Prière Accessible (+20) : (ACE 12 l.13, ACE 12 l.15)

- **Réussi** : 1 Point de Péché en moins, ou 2 à +4 DR ou plus. (ACE 12 l.15)
- **Raté** : Exténué, le premier jour de la prochaine aventure. (ACE 12 l.15)
- **Maladresse** : lance plutôt sur la table de la Colère des dieux. (ACE 12 l.15)

### Preuves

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

### Règle

#### Se battre › Arme inhabituelle

**Pour maîtriser une arme très particulière.** Test de Corps à corps ou de Projectiles Complexe (−10), selon l'arme. Raté, tu réessaieras après la prochaine aventure. (ACE 12 l.19, ACE 12 l.21)

### Preuves

Maîtriser une arme trop singulière pour un usage immédiat (ex. l'arme de Harald l'Infâme) exige un entraînement dédié.

> « Après ce difficile entraînement, faites un Test de **Corps à corps** ou de **Projectiles Complexe (−10)** selon la spécialisation de l'arme que vous tentez de maîtriser. Si le Test réussit, vous avez maîtrisé l'arme. Si vous échouez, le Personnage devra attendre le prochain moment de pause après une aventure pour recommencer. » — `ACE 12 l.21`

- Test **Corps à corps** ou **Projectiles Complexe (−10)**, selon la catégorie de l'arme visée.
- Succès → arme maîtrisée (lève le prérequis `requiresMastery`).
- Échec → nouvelle tentative reportée au prochain interlude.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesentrainement-avec-une-arme-inhabituelle-ace)

---

## Tester des objets magiques (ACE)

**Source :** ACE 12 l.23-42.

### Règle

#### Trouver un objet magique › Comprendre comment il marche

**Quand il lui faut un code, un geste ou une énigme** : Test de Recherche Complexe (−10). (ACE 12 l.27, ACE 12 l.29)

| DR | Ce que tu apprends |
|---|---|
| +4 ou plus | Tout ce qu'il peut faire, et ses dangers |
| +0 à +3 | Sa fonction principale, et comment l'activer |
| −0 à −3 | Rien d'utile |
| −4 ou moins | Rien, et un Test contre une Exposition mineure à la Corruption |

(ACE 12 l.33-42)

### Preuves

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

### Règle

#### Argent et réputation › Mécénat

**Payer un auteur de théâtre**, au lieu de placer ton argent. Une Activité *Opérations bancaires* pour donner 5 CO ou plus, une autre pour les reprendre. Fais alors un Test d'Évaluation Intermédiaire (+0) : (ACE 12 l.49)

| DR | Ce que tu récupères | Et à la prochaine aventure |
|---|---|---|
| +6 ou plus | Ta mise et 20 % | Inverse les dés de tous tes Tests de Sociabilité avec un amateur de théâtre |
| +3 à +5 | Ta mise | Inverse les dés d'un Test de Sociabilité avec un amateur d'art |
| +0 à +2 | La moitié | Inverse les dés d'un Test de Sociabilité avec un amateur d'art |
| −0 à −2 | Rien | |
| −3 à −5 | Rien | Un noble offensé veut te provoquer en duel |
| −6 ou moins | Rien | Un inspecteur du fisc ou un répurgateur te surveille |

(ACE 12 l.57-65)

### Preuves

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

### Règle

#### Se renseigner et agir › Recherche universitaire

**Au Collège de magie**, pour apprendre un sort moins cher. Test de Recherche Intermédiaire (+0) : chaque DR retire 100 PX à son prix, qui reste de 100 PX au moins. Achète-le tout de suite. Inutile tant que tu connais moins de sorts que ton Bonus d'Intelligence. (ACE 12 l.53, ACE 12 l.55, ACE 12 l.67)

### Preuves

Consultation des bibliothèques/laboratoires d'un Collège de Magie à Altdorf pour mémoriser un sort à moindre coût.

> « Une fois au Collège, réalisez un Test de **Recherche Intermédiaire (+0)**. Chaque +DR vous permet de mémoriser un sort pour 100PX de moins que son prix normal (pour un minimum de 100PX). Pour bénéficier de cette réduction, vous devez acheter le sort immédiatement. » — `ACE 12 l.55`

> « inutile pour les nouveaux sorciers qui n'ont pas encore appris un nombre de sorts égal à leur Bonus d'Intelligence, mais les sorciers plus expérimentés bénéficient grandement de ces visites, qui leur permettent de rafraîchir leurs connaissances. » — `ACE 12 l.67`

- Test **Recherche Intermédiaire (+0)**.
- Chaque +DR → −100 PX sur le prix du prochain sort mémorisé (plancher 100 PX).
- Achat du sort **immédiat**, sinon la remise est perdue.

**Implémente :** [État calculé](../implemente.generated.md#4eactivitesrecherche-universitaire-ace)

---

## Activités de criminel — DSLF 40

**Source :** DSLF 040 l.5, DSLF 040 l.9-11, DSLF 040 l.15-19, DSLF 040 l.27-31, DSLF 040 l.35-37

### Règle

#### Marché noir › Acheter et vendre en secret

**Pour acheter ce qu'aucune boutique ne vend** : un grimoire interdit, une marchandise bannie, des outils de voleur. Test de Marchandage Intermédiaire (+0). Réussi, tes contacts trouvent l'objet, et son prix augmente de deux fois sa valeur. (DSLF 040 l.9, DSLF 040 l.11)

**Pour vendre un objet illégal**, si tu es Receleur ou Entremetteur. Même Test. Réussi, tu en tires la moitié de son prix, et 10 % de plus tous les 2 DR. (DSLF 040 l.11)

#### Argent et réputation › Tripot

**Pas après *Opérations bancaires*.** (DSLF 040 l.17)

1. **Choisis ton jeu et ta mise.** (DSLF 040 l.17)
2. **Fais un Test de Pari Difficile (−20).** (DSLF 040 l.17)

- **Réussi** : tu reprends ta mise, plus une fois la mise par DR. (DSLF 040 l.19)
- **Raté** : tu la perds, et tu dois à la maison une fois la mise par DR sous zéro. (DSLF 040 l.19)

#### Se renseigner et agir › Fausse identité

1. **Choisis qui tu veux être.** Si son Statut dépasse le tien, paie tout l'argent de tes *Revenus* pour chaque niveau d'écart. (DSLF 040 l.29)
2. **Fais un Test de Divertissement (Interprétation) Complexe (−10).** Bien plus dur pour une personne célèbre, comme l'Empereur. (DSLF 040 l.29, DSLF 040 l.31)

**Réussi**, pendant la prochaine aventure : (DSLF 040 l.29)

- **+2 DR** à tes Tests de Charme et de Représentation sous cette identité. (DSLF 040 l.29)
- **Le Talent *Identité secrète***, si l'aventure se passe dans la même région. (DSLF 040 l.29)

#### Se renseigner et agir › Lancer une rumeur

**Pour faire monter ou baisser le Statut de quelqu'un.** Choisis la rumeur, puis fais un Test de Charme Difficile (−20). (DSLF 040 l.37)

- **Réussi** : son Statut monte ou baisse d'un niveau pendant une semaine. Tu ajoutes un détail à la rumeur tous les 2 DR. (DSLF 040 l.37)
- **À −2 DR ou pire** : les gens croient le contraire, et son Statut bouge dans l'autre sens. (DSLF 040 l.37)

**À −4 DR ou pire**, tu passes aussi pour une commère. (DSLF 040 l.37) <!-- 4e -->

**À −3 DR ou pire**, tu passes aussi pour une commère. (DSLF 040 l.37) <!-- 5e -->

### Preuves

> « Between adventures, criminals often spend their time preparing for a future job. These Endeavours represent the time spent assembling resources to successfully steal the goods or take a life. Any Character may attempt any of these Endeavours. » — DSLF 040 l.5

> « A Black Market provides items that might otherwise raise suspicion, such as grimoires of Necromantic magic, or casks of Bretonnian brandy, recently banned from import to the Reikland. Rogues can buy the tools of their trade, and items impossible to find elsewhere. » — DSLF 040 l.9

> « For this Endeavour, a Character may make a **Challenging (+0) Haggle** Test to let it be known they are looking for an item and are willing to pay. On a success, their contacts find the item for them with its price increased by twice its usual value. Alternatively, Fences and Bawds may use this Endeavour to sell illicit items, making a **Challenging (+0) Haggle** Test to sell something for half the item's standard value. This is increased by 10% for every additional 2 SL. » — DSLF 040 l.11

> « Whether it's an exclusive card table running competition games of Find the Empress, a vicious fight between a terrier and a giant rar, or a back-alley dice tourney, gambling dens carry the promise of thrills and the possibility of riches. Or broken fingers. Do you feel lucky? » — DSLF 040 l.15

> « This Endeavour cannot be carried out after the Banking Endeavour. The Character must specify what manner of gambling they wish to engage in and how much money they wish to put forward. This is the stake. They must then make a **Hard (-20) Gamble** Test. » — DSLF 040 l.17

> « On a success, the character earns back their stake plus the same amount for each +SL. If they fail they lose the stake, and owe the house a debt equal to the stake for every -SL. » — DSLF 040 l.19

> « Whether attempting to get close to a mark, or lay low when a job goes south, criminals know the value of a false identity. While a quick change of clothes may serve in some situations, an alter ego is made more convincing the more time is spent developing them. Charlatans take pride in constructing whole lives for their false personas, going so far as to start businesses or raise families as their other selves. Every layer sells the deception. » — DSLF 040 l.27

> « To undertake this Endeavour, a Character must choose an identity to spend time as. If their chosen identity is of a higher Status than their own, they must spend money equal to their entire *Income* Endeavour per Status level. They must then make a **Difficult (-10) Entertain (Acting)** Test. Should they succeed, any Charm and Performance Tests made as their chosen identity in their next adventure benefit from +2 SL. In addition, any Character who would not normally have the *Secret Identity* Talent counts as having it for their next adventure provided that adventure takes place in the same region as the one in which they established their false identity. » — DSLF 040 l.29

> « If the identity is that of a famous individual, such as Emperor Karl Franz or the playwright Detlef Sierck, the GM should increase the difficulty of the Entertain (Acting) Test significantly. » — DSLF 040 l.31

> « Whether a member of high society or the lowliest thief, the wrong word in the right ear can make or break a reputation. A Thief wishing a rival to come under suspicion may share news of a recent break-in. A Charlatan, hoping to make a mark reliant upon them, might whisper a few rumours about their fellow's recent run of ill luck. Whatever the reason, disinformation is power. » — DSLF 040 l.35

> « Characters may attempt to raise or lower the Status of an individual by spreading rumours. After choosing the rumour they wish to spread, they must make a **Hard (-20) Charm** Test. On a success, the rumour spreads through the town, raising or lowering a target's Status by one level for a week. For every additional +2 SL the Test is achieved by, the Character may add an additional detail to the rumour as it grows in the telling. However, for each -2 SL the Test is failed by, people assume the opposite of whatever the rumours suggest, meaning if a Character tries to lower someone's Status, it is raised instead. On an Impressive Failure or worse, the Character gains a reputation for spreading gossip. » — DSLF 040 l.37

---

## Activités confiées à un mercenaire — HOW 02, 09, 14, 18

**Source :** HOW 02 l.15-17, HOW 09 l.7, HOW 14 l.7, HOW 18 l.7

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

> « Each NPC can help with, or even carry out, specific Endeavours on the Characters' behalf, for a price. Their services can be engaged both during the Between Adventures phase, or while the Characters are otherwise occupied with an adventure. The party can take care of business while, for example, Liriwen Amberbloom gathers information on a mark for them. As Hirelings make their living by their talents, you will always be able to hire them for this purpose, unless they are otherwise engaged, but gaining their trust may reduce the costs required. Some NPCs do not value coin as highly as others, preferring to trade goods or services in kind. » — HOW 02 l.17

> « Liriwen can be hired to either help with the **Study a Mark** or **The Latest News** Endeavours (WFRP, page 201), or carry them out on the Characters' behalf. Having him assist changes them from a **Challenging (+0)** to an **Average (+20)** Test but requires the employing Character to accompany him. » — HOW 09 l.7

> « Henrietta can be hired for etiquette training, assisting in the **Reputation** Endeavour. Doing so reduces the cost of the Endeavour to half the Character's maximum Earning income and changes the Career Skill Test from **Challenging (+0)** to **Easy (+10)**. Scoring an Astounding Failure, however, makes Henrietta try to distance herself from the Character. » — HOW 14 l.7

> « Angela does not care for coin, and can only be hired on a favour-for-a-favour basis. However, she does accept payment as per the **Training** rules (WFRP, page 199) for the purpose of this Endeavour. » — HOW 18 l.7
