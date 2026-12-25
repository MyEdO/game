# Atlas RAW — Bestiaire & Profils de créature

> Base de connaissance des **règles WFRP4 (RAW)**, consolidées sur les livres autorisés, à usage d'agent
> (vérifier que le code respecte le RAW). Chaque règle cite sa source `LIVRE NN l.X-Y`
> (NN = préfixe du fichier de chapitre, l = lignes du `.md` source). **Voir aussi** tisse les renvois
> entre règles ; **Implémente** référence l’état calculé du topic dans le rapport pur.
> Conventions d'abréviation : voir [`sources.md`](../sources.md).
>
> ⚠️ **Brouillon agent-généré** — fidélité contrôlée par une passe de vérification adversariale.
> Les entrées marquées y restent à corriger.
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).

## Sommaire

- [Introduction au Bestiaire (LDB 76)](#introduction-au-bestiaire)
- [Localisation des créatures non humaines](#localisation-des-créatures-non-humaines)
- [Localisations alternatives (Serpents, Araignées)](#localisations-alternatives)
- [Traits Standard de créature](#traits-standard-de-créature)
- [Structure d'un profil de créature](#structure-dun-profil-de-créature)
- [Traits Facultatifs et personnalisation](#traits-facultatifs-et-personnalisation)
- [Taille : catégories, Blessures et modificateurs](#taille--catégories-blessures-et-modificateurs)
- [Utiliser les Tailles (agrandir/réduire)](#utiliser-les-tailles)
- [Modificateurs de Taille en combat](#modificateurs-de-taille-en-combat)
- [Caractéristiques aléatoires (LDB 77)](#caractéristiques-aléatoires)
- [Créez le vôtre — PNJ de carrière (EDO 11)](#créez-le-vôtre--pnj-de-carrière-edo)
- [L'argent des PNJ (EDO 11)](#largent-des-pnj-edo)
- [Index des Traits de créature (renvois)](#index-des-traits-de-créature)
- [Catalogue du bestiaire](#catalogue-du-bestiaire)
- [Trait de créature : Créature marine (MDG)](#trait-de-créature--créature-marine-mdg)
- [Trait Redoutable — variante de formulation (MDG)](#trait-redoutable--variante-de-formulation-mdg)
- [Bêtes d'Ulthuan (SWC)](#bêtes-dulthuan-swc)
- [Bilan de fidélité](#bilan-de-fidélité)

- **La Mer des Griffes (MDG)** <!-- MDG-INTEGRATION -->
- [Traits de créature de *L'Empire en Ruine* (EER, EERC)](#traits-de-créature-de-lempire-en-ruine-eer-eerc) — `EER 103 l.141-145`, `EERC 078 l.29`, `EERC 079 l.21`, `EERC 080 l.25-27`
- [Quand les peaux-vertes se disputent — TT 03](#quand-les-peaux-vertes-se-disputent--tt-03)
- [Gabarits d'Orques et de Gobelins — TT 03](#gabarits-dorques-et-de-gobelins--tt-03)
- [Gabarits de trolls — TT 10](#gabarits-de-trolls--tt-10)
- [Gabarits de morts-vivants et du Chaos (TNP, WBM)](#gabarits-de-morts-vivants-et-du-chaos-tnp-wbm) — `TNP 06 l.7`, `TNP 12 l.5-7`, `TNP 23 l.25-33`, `WBM 13 l.5`, `WBM 14 l.5`
- [Gabarits d'esprits des bois et d'objets animés (Salzenmund, EERC)](#gabarits-desprits-des-bois-et-dobjets-animés-salzenmund-eerc)
- [Où vivent les morts sans repos (LDB, LRC, ADE I, EERC, EW, TNP)](#où-vivent-les-morts-sans-repos-ldb-lrc-ade-i-eerc-ew-tnp) — `LDB 56 l.24`, `ADE I 05 l.166`, `EW 05 l.31`, `TNP 03 l.9`

---

## Introduction au Bestiaire

**Source RAW** : `LDB 76 l.4-13`

Le chapitre 76 sert d'introduction au bestiaire WFRP4. Les créatures présentées sont des **exemples génériques représentatifs de leur espèce**. Le MJ est invité à les personnaliser en :

- utilisant les **caractéristiques** du chapitre ;
- ajoutant des **Compétences et des Talents** jugés nécessaires ;
- utilisant éventuellement le **système complet de Carrière** pour créer de terrifiants adversaires.

> « La façon la plus simple de le faire est d'utiliser les Traits de créature ; toutes les créatures possèdent un ou plusieurs Traits de créature standard, mais d'autres peuvent être ajoutés si besoin est, et peuvent être mêlés à des Compétences et des Talents, à votre convenance. » — `LDB 76 l.9-11`

Les **Traits Facultatifs** listés à côté de chaque créature représentent certains des Traits les plus courants de l'espèce. On peut cependant appliquer **n'importe quel Trait** à n'importe quelle créature si cela correspond au jeu voulu (`LDB 76 l.16-19`).

**Implémente :** [État calculé](../implemente.generated.md#4ebestiaireintroduction-au-bestiaire)

---

## Localisation des créatures non humaines

**Source RAW** : `LDB 76 l.22-45`

### Règle

#### Lire un profil › Où le coup porte

- **Quadrupède** : les bras deviennent les pattes avant, les jambes les pattes arrière. (LDB 76 l.17)
- **Oiseau** : les bras deviennent les ailes. (LDB 76 l.17)
- **Deux Tailles de plus que toi** : pas de jet, tu touches ce qui est à ta portée, ou ce que tu vois si tu tires. (LDB 76 l.19)
- **Queue, tentacule ou aile, sur une Blessure Critique** : lance sur le tableau du bras et adapte la description. (LDB 76 l.21)

### Preuves

En principe, déterminer une **Localisation** pour une créature non humaine est simple :

- **Quadrupèdes** : remplacer les bras par les membres antérieurs, les jambes par les membres postérieurs.
- **Oiseaux** : remplacer les bras par les ailes.
- **Autres** : certaines créatures nécessitent une attention particulière → utiliser les **Localisations Alternatives** (voir section suivante).

> « Pour toute créature de 2 catégories plus grande que vous (voir Taille page 342), choisissez une Localisation correspondant à ce qui est le plus proche de vous (ou en Ligne de Vue pour tirer). » — `LDB 76 l.19-22`

> « Si un animal possède une Localisation sans Tableau de Critiques, comme un tentacule, une queue ou une aile, faites un jet sur le Tableau des Bras et décrivez le résultat de façon appropriée. » — `LDB 76 l.21-23`

**Voir aussi** : [Tableau de Localisation humanoïde](combat.md#tableau-de-localisation-humanoïde) — `combat.md` ; Critiques et Frappe Mortelle — `combat.md`.

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairelocalisation-des-creatures-non-humaines)

---

## Localisations alternatives

**Source RAW** : `LDB 76 l.28-35` (tableaux)

### Règle

#### Lire un profil › Serpents et araignées

| Serpent | Araignée | Touché |
|---|---|---|
| 01–19 | 01–09 | Tête |
| – | 10–79 | Pattes |
| 20–00 | 80–00 | Corps ou abdomen |

(LDB 76 l.27-29)

### Preuves

| Serpents | | Araignées | |
|---|---|---|---|
| 01–19 | Tête | 01–09 | Tête |
| 20–00 | Corps | 10–79 | Pattes |
| | | 80–00 | Abdomen |

> Verbatim : `LDB 76 l.28-35`.

Ces deux tables remplacent la table humanoïde standard pour les morphologies concernées. Toutes les autres créatures — quadrupèdes, oiseaux, créatures à tentacules — utilisent le **tableau humanoïde réétiquetté** (membres antérieurs = bras, membres postérieurs = jambes, ailes = bras).

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairelocalisations-alternatives)

---

## Traits Standard de créature

**Source RAW** : `LDB 76 l.31-35`

### Règle

#### Changer une créature › Ajouter des Traits

**N'importe quelle créature peut recevoir** *Animosité, Arme, Armure, Brutal, Coriace, Craintif, Élite, Endurant, Grand, Haine, Intelligent, Meneur, Préjugé, Rapide, Rusé*, en plus de ses Traits facultatifs. (LDB 76 l.33, LDB 76 l.35)

**Ceux qui changent son profil** : (LDB 85 l.67)

| Trait | Effet |
|---|---|
| **Brutal** | +10 en Force et en Endurance, 10 de moins en Agilité, 1 de moins en Mouvement |
| **Coriace** | +10 en Endurance et en Force Mentale |
| **Élite** | +20 en Capacité de Combat, Capacité de Tir et Force Mentale |
| **Endurant** | Son Bonus d'Endurance en Blessures de plus, avant l'effet de la Taille |
| **Grand** | +10 en Force et en Endurance, 5 de moins en Agilité |
| **Intelligent** | +20 en Intelligence, +10 en Initiative |
| **Meneur** | +10 en Sociabilité et en Force Mentale. Jamais avec *Bestial* |
| **Rapide** | 1 de plus en Mouvement, +10 en Agilité |

(LDB 85 l.67, LDB 85 l.79, LDB 85 l.126, LDB 85 l.130, LDB 85 l.158, LDB 85 l.203, LDB 85 l.229, LDB 85 l.286)

**Son arme et son armure ne sont que des suggestions.** (LDB 76 l.37)

### Preuves

Les Traits suivants sont ajoutés à la liste **Facultative de toutes les créatures** sans exception :

> *Animosité, Arme, Armure, Brutal, Coriace, Craintif, Élite, Endurant, Grand, Haine, Intelligent, Meneur, Préjugé, Rapide, Rusé*

> « La plupart des créatures possèdent une Arme indiquée en suggestion, et peut-être aussi une Armure, mais cela n'empêche pas de les modifier comme bon vous semble. » — `LDB 76 l.37`

Ces Traits dits « standard » peuvent donc être ajoutés à **n'importe quelle créature du bestiaire** sans justification spéciale, en dehors des Traits Facultatifs spécifiques à l'espèce.

**Voir aussi** : [Index des Traits de créature](#index-des-traits-de-créature) ; Traits Facultatifs.

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairetraits-standard-de-creature)

---

## Structure d'un profil de créature

**Source RAW** : `LDB 76 l.44-46` (Schéma des Profils du Bestiaire)

### Règle

#### Lire un profil › Les lignes

- **Attributs** : les dix Caractéristiques, le Mouvement et les Blessures. (LDB 76 l.43)
- **Traits** : ce qu'elle a presque toujours. (LDB 76 l.44)
- **Facultatif** : ce que tu peux ajouter pour faire ta propre version. (LDB 76 l.45)

**Armure 2 (6)**, dans les livres récents : 2 Points d'Armure, et 6 à retirer des Dégâts en comptant le Bonus d'Endurance. (ZI 14 l.1019) <!-- 4e -->

**Compétence absente du profil** : teste la Caractéristique seule. Les bêtes n'ont que des Compétences simples, comme Corps à corps ou Discrétion, qui montrent leur instinct. (ZI 14 l.1027) <!-- 4e -->

### Preuves

Un profil de créature comprend les champs suivants :

| Champ | Contenu |
|---|---|
| **Nom** | Nom de la créature |
| **Description** | Présentation narrative |
| **Attributs** | Les 12 Attributs (Caractéristiques) de la créature |
| **Traits** | Traits que la créature possède presque toujours |
| **Facultatif** | Traits courants que l'on peut ajouter lors de la création d'une version personnalisée |

Les **12 Attributs** = les 10 Caractéristiques standard (CC, CT, F, E, I, Ag, Dex, Int, FM, Soc) + **M** (Mouvement) + **B** (Blessures). Un « **–** » dans le profil imprimé indique une caractéristique **inexistante** (→ 0 en runtime ; pas de valeur de repli inventée).

> Le profil imprimé d'une créature inclut ses **Compétences** et **Talents** quand la créature a un comportement plus élaboré qu'une bête sauvage. Ces données sont traitées comme des données d'auteur (valeurs de Test imprimées → avances dérivées).

**Traits de créature** (LDB 85) : voir [Index des Traits de créature](#index-des-traits-de-créature) et `combat.md` § traits — toutes les définitions sont dans `LDB 85` ; seules les règles *systémiques* (Taille, Blessures, Localisations) sont dupliquées ici.

**Sources RAW** :
- `LDB 76 l.44-46` — schéma complet des champs d'un profil.
- `LDB 76 l.46` (spawn.ts l.163-164) — « – » du schéma = caractéristique inexistante → 0.

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairestructure-d-un-profil-de-creature)

---

## Traits Facultatifs et personnalisation

**Source RAW** : `LDB 76 l.11-13` (principe) + `LDB 76 l.45` (champ Facultatif)

Les Traits Facultatifs d'un profil représentent les variations courantes de l'espèce. L'auteur du scénario peut les choisir au moment de poser la créature dans une scène. Ils se **fusionnent avant toutes les dérivations** (armes, armure, psycho, Nuée, Taille optionnelle…).

Règle d'application des Traits Facultatifs modificateurs de profil (**Élite, Coriace, Brutal, Rapide…** — LDB 85) :
- Le **profil imprimé est final** pour les traits déjà inclus (« cuits »).
- Un Trait Facultatif **ajouté par l'auteur** s'applique en DIRECT via `liveTraits` (collecteur passif), sans modifier `characteristics` (base bestiaire) → pas de double-compte.

**Profil commun à ajuster — Fanatique religieux** (`EER 010 l.23-41`) : un seul profil (Bronze 1) vaut pour le pèlerin déterminé de n'importe quelle foi (`EER 010 l.25`), Fils d'Ulric du Middenland ou bandes de flagellants des terres sigmarites (`EER 010 l.23`). Deux ajustements imprimés :
- **Fils d'Ulric** (`EER 010 l.39`) : Talent Assaut féroce, Corps à corps (Base) de 60.
- **Flagellant** (`EER 010 l.41`) : Talent Charge berserk, Corps à corps (Base) devient Corps à corps (Fléau), Trait Arme (Fléau) +9.

Code : `fanatique-religieux` (`src/data/creatures.json`) porte le profil de base ; les deux ajustements y sont en texte (`desc`).

**Sources RAW** :
- `EER 010 l.23-41` — Fanatique religieux, Fils d'Ulric, Flagellant.
- `LDB 76 l.45` — « **Facultatif :** Traits de créature courants que vous pouvez ajouter si vous créez votre propre version. »
- `LDB 85 l.339-340` — « Utiliser les Tailles » (si la Taille Facultative change la catégorie → ±10 F/E, ∓5 Ag).

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairetraits-facultatifs-et-personnalisation)

---

## Taille : catégories, Blessures et modificateurs

**Source RAW** : `LDB 85 l.343-406`

### Catégories de Taille

Sept catégories, de la plus petite à la plus grande (`LDB 85 l.343-344`) :

| Catégorie | Exemples |
|---|---|
| Minuscule | Papillon, souris, pigeon |
| Très Petite | Chat, faucon, bébé humain |
| Petite | Rat géant, halfling, enfant humain |
| **Moyenne** | **Nain, elfe, humain** — standard implicite des espèces jouables |
| Grande | Cheval, ogre, troll |
| Énorme | Griffon, vouivre, manticore |
| Monstrueuse | Dragon, géant, Prince démon |

> La Taille **Moyenne** est le standard implicite (pas de Trait Taille nécessaire pour les espèces jouables). — `LDB 85 l.344` + commentaire code `src/engine/size.ts` l.5-6.

### Blessures par Taille

Formule de base = **BF + 2×BE + BFM** (Taille Moyenne). Modificateurs par catégorie (`LDB 85 l.391-406`) :

| Taille | Blessures |
|---|---|
| Minuscule | 1 (fixe) |
| Très Petite | Bonus d'Endurance (BE) |
| Petite | (2×BE) + BFM |
| Moyenne | BF + (2×BE) + BFM |
| Grande | (BF + 2×BE + BFM) × 2 |
| Énorme | (BF + 2×BE + BFM) × 4 |
| Monstrueuse | (BF + 2×BE + BFM) × 8 |

> Verbatim : `LDB 85 l.391-406`.

Le trait **Endurant** ajoute +BE aux Blessures calculées (appliqué avant tout modificateur de Taille, `LDB 85`).

**Sources RAW** :
- `LDB 85 l.343-344` — sept catégories (table Taille/Exemples).
- `LDB 85 l.391-406` — Blessures par catégorie (table verbatim ci-dessus).

**Voir aussi** : [Modificateurs de Taille en combat](#modificateurs-de-taille-en-combat) ; [Taille dans combat.md](combat.md#taille--catégories-et-modificateurs-de-combat) (récapitulatif en-combat, renvoi ici pour le détail des Blessures).

**Implémente :** [État calculé](../implemente.generated.md#4ebestiaireblessures-par-taille)

---

## Utiliser les Tailles

**Source RAW** : `LDB 85 l.339-340`

### Règle

#### Changer une créature › La grandir ou la rapetisser

**Par Taille en plus** : 10 de plus en Force et en Endurance, 5 de moins en Agilité. L'inverse pour la rapetisser. Refais ensuite le total de ses Blessures. (LDB 85 l.340)

### Preuves

Pour agrandir une créature d'une catégorie de Taille (transformer par exemple une Araignée Géante en Araignée Gigantesque) :

> « augmentez alors **F**  et **E** de +10, et réduisez **Ag** de -5 par catégorie de taille supérieure. Inversez le procédé si vous voulez rendre une créature plus petite. » — `LDB 85 l.340`

Ces modificateurs s'appliquent **par catégorie d'écart**. Ils sont cumulatifs sur plusieurs catégories.

**Sources RAW** :
- `LDB 85 l.339-340` — règle d'agrandissement/réduction.

**Implémente :** [État calculé](../implemente.generated.md#4ebestiaireutiliser-les-tailles)

---

## Modificateurs de Taille en combat

**Source RAW** : `LDB 85 l.357-387`

### Si la créature est plus grande

(`LDB 85 l.359-363`)

- Ses armes gagnent l'Atout **Dévastatrice** si elle est d'une catégorie supérieure.
- Ses armes gagnent aussi **Percutante** si elle est supérieure d'au moins **deux catégories**.
- Les Dégâts sont **multipliés par le nombre de catégories supérieures** (2 catégories = ×2, 3 = ×3…). Cette multiplication est calculée **après** application des autres modificateurs.
- Toutes les frappes réussies activent la règle optionnelle **Frappe Mortelle** (même si la cible survit, `LDB 85 l.362`).

### Si la créature est plus petite

(`LDB 85 l.364-367`)

- Elle gagne un **bonus de +10 pour toucher** (mêlée ET tir).

### Défense contre les grosses créatures

(`LDB 85 l.369-370`)

- Pénalité de **DR −2 par catégorie supérieure de l'adversaire** quand on utilise CC pour se défendre en Test opposé (il vaut mieux esquiver un Géant).

### Mouvement en combat

(`LDB 85 l.373-374`)

- Une créature plus grande **ignore la nécessité de se Désengager** : elle dégage les combattants de taille inférieure, se déplaçant où elle veut.

### Force Opposée

(`LDB 85 l.377-378`)

- Si la créature est **supérieure d'au moins 2 Tailles** → elle **gagne automatiquement** les Tests opposés de Force.
- Si elle est **supérieure de 1 Taille** → la plus petite doit obtenir un **Critique** pour pouvoir s'opposer.

### Peur et Terreur par Taille

(`LDB 85 l.382-383`)

Si la créature est considérée comme agressive, elle provoque :
- **Peur** chez toute créature plus petite qu'elle.
- **Terreur** chez toute créature plus petite d'**au moins deux catégories**.
- Le niveau de Peur/Terreur = différence de catégories (ex. Grande vs Petite = Terreur 2).

### Piétinement

(`LDB 85 l.386-387`)

Une créature plus grande peut effectuer une **Attaque de Piétinement comme Action Gratuite** au prix de **1 Avantage** quand elle frappe vers le bas sur un adversaire plus petit. L'attaque inflige **Bonus de Force +0** Dégâts et utilise la Compétence **Corps à corps (Bagarre)**.

> Verbatim extrait clé : `LDB 85 l.360-378` (voir Read source).

**Sources RAW** :
- `LDB 85 l.359-363` — Dévastatrice/Percutante, ×N Dégâts, Frappe Mortelle.
- `LDB 85 l.364-367` — +10 pour toucher (plus petit).
- `LDB 85 l.369-370` — pénalité −2 DR/catégorie en Parade.
- `LDB 85 l.373-374` — désengagement gratuit du plus grand.
- `LDB 85 l.377-378` — Force Opposée (autoWin ≥ +2 cat / needCrit +1 cat).
- `LDB 85 l.382-383` — Peur/Terreur par Taille.
- `LDB 85 l.386-387` — Piétinement (BF+0, Corps à corps Bagarre, 1 Avantage).
- `LDB 14 l.142-165` — mod tir −30..+60 par écart de Taille.

**Voir aussi** : [Localisation des créatures non humaines](#localisation-des-créatures-non-humaines) ; [Taille — tir sur créature grande](combat.md#taille--catégories-et-modificateurs-de-combat).

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairepietinement)

---

## Caractéristiques aléatoires

**Source RAW** : `LDB 77 l.108-110` (chapitre Les populations du Reikland)

### Règle

#### Changer une créature › La rendre unique

**Pour chaque Caractéristique** : retire 10 et ajoute 2d10. Si elle vaut 5, lance juste 1d10. (LDB 77 l.108)

**Pour en faire un Personnage de joueur**, comme un Soldat ogre ou un Noble vampire : fais ces jets, puis donne-lui une Carrière. (LDB 77 l.110)

### Preuves

Les profils du Bestiaire présentent leurs Caractéristiques en **nombres ronds** (« comme 20, 25 ou 30 ») ; la règle vaut pour tout le Bestiaire, PNJ humains compris (`LDB 77 l.85`). Bascule d'auteur `combat.randomChars` (« Si vous souhaitez ») :

> « Soustrayez -10 et ajoutez 2d10. Une Caractéristique de 30 se traduit donc par 2d10+20. Si une Caractéristique vaut 5, lancez juste 1d10. » — source `LDB 77 l.108`

Les Caractéristiques inexistantes (« – » → 0) **ne sont pas tirées**.

La même méthode sert à créer un PJ d'une race réservée aux PNJ, avec une Carrière appropriée ; le livre prévient qu'il faut alors adapter un peu les règles, sans dire lesquelles (`LDB 77 l.110`) :

> « Cette méthode peut aussi être utilisée pour créer des PJ à partir de races généralement réservées aux PNJ, en utilisant les Caractéristiques aléatoires et en ajoutant une Carrière appropriée, créant, par exemple, un Soldat ogre, un Ingénieur skaven ou un Noble vampire. Cela demandera bien sûr une petite adaptation des règles pour fonctionner, mais si vous désirez jouer avec ce genre de personnages, ce n'est pas bien difficile à faire. » — source `LDB 77 l.110`

Le cœur 5e porte la même règle sans la clause d'adaptation : [`../5e/creation.md`](../5e/creation.md#caractéristiques-dune-espèce-du-bestiaire) ; ses profils d'espèce : [`../5e/bestiaire.md`](../5e/bestiaire.md).

La règle vaut aussi pour la base d'une espèce de création (`baseChar`, valeur du profil moins 10, `LDB 77 l.108`) : sous la création 4e, une base de −5 (profil à 5) lance juste 1d10. Réassignée, elle lit la première face de la paire qu'elle tient, et chaque jet de sa ligne affiche cette face (maison révisable, #5216 : `LDB 77 l.110` ; `LDB 05 l.339` ne dit rien d'une face) ; la répartition des 100 Points ne tire aucun dé (`LDB 05 l.341`). Au cœur 5e, la clause du 5 est absente ([`../5e/creation.md`](../5e/creation.md#caractéristiques-dune-espèce-du-bestiaire)) : un profil varié au hasard et une base d'espèce suivent toujours −10 + 2d10 (#5216, #5883).

Une Caractéristique de **1 à 4** sort **inchangée** (RAW déduit, `LDB 77 l.108` : la variation corrige un nombre rond, et la clause du 5 écarte un résultat nul ou négatif ; MyEdO/game#5748).

Un **individu nommé** (`named`, `isNamed`) **n'est pas varié** : la bascule est sans objet sur sa fiche (RAW déduit, `LDB 77 l.85` : un PNJ nommé est le produit de la variation, pas un profil moyen de type ; MyEdO/game#5883).

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairecaracteristiques-aleatoires)

---

## Créez le vôtre — PNJ de carrière (EDO)

**Source RAW** : `EDO 11 l.17-21` (Appendice 2, Nouvelles règles), exemple `EDO 11 l.21-40`

### Règle

#### Changer une créature › Lui donner une Carrière

1. **Pars d'un profil**, comme celui de l'Humain, tel quel ou tiré au hasard. (EDO 11 l.19)
2. **Par niveau de Carrière** jusqu'au sien : 5 de plus à chaque Caractéristique et à chaque Compétence du niveau, et au moins 1 Talent. (EDO 11 l.19)
3. **Donne-lui l'équipement** de ce niveau et des niveaux en dessous. (EDO 11 l.19)

### Preuves

Un PNJ part d'un profil du bestiaire (ou de son tirage aléatoire, [Caractéristiques aléatoires](#caractéristiques-aléatoires)) et franchit des niveaux de Carrière :

> « Un moyen simple de créer un PNJ est d'utiliser les statistiques présentées dans le Bestiaire **WFJDR** (ou de les générer au hasard comme d'habitude) et d'attribuer au personnage certaines Carrières. Pour chaque niveau de Carrière que vous souhaitez que le PNJ atteigne, ajoutez +5 à toutes les Compétences et Caractéristiques disponibles, puis ajoutez au moins 1 Talent pour chaque niveau de Carrière terminé. Une fois cela fait, répertoriez simplement les équipements de la Carrière actuelle ainsi que tous les niveaux de Carrière inférieurs, et vous avez terminé ! » — `EDO 11 l.19`

> « Pour créer rapidement un Doktor humain, diplômé de l'université, prenez l'humain de base (WFJDR page 311) et passez-le aux niveaux de carrière suivants : Étudiant en médecine (Médecin 1), Médecin (Médecin 2), Doktor (Médecin 3). Pour chaque niveau de carrière saisi, ajoutez +5 à chaque caractéristique et compétence disponibles, puis ajoutez un talent. » — `EDO 11 l.21`

Lecture arbitrée (#773, arbitrages utilisateur R1 à R4 du 2026-11-08, verbatim au ticket) :

- **R1** : le +5 se cumule Niveau par Niveau. Une Caractéristique ou une Compétence apparue au Niveau *k* d'une carrière portée au Niveau *N* reçoit 5 × (*N* − *k* + 1).
- **R2** : sur plusieurs carrières, les bonus s'additionnent sur tous les Niveaux traversés. La dernière carrière est l'actuelle.
- **R3** : les équipements sont des objets réels de l'inventaire du PNJ, et l'objet réel prend la place du Trait Arme ou Armure.
- **R4** : les équipements sont ceux des Niveaux 1 à *N* de la carrière actuelle, sans ceux de la Classe.

Arbitrages utilisateur du 2026-11-08 sur les ajouts de Talent et les montures (#773, verbatim au ticket) :

- Une Compétence qu'un Talent ajoute aux carrières (« Ajoutez … à n'importe quelle Carrière que vous entamez », `LDB 10 l.70`, `l.745`, `l.891`) est une Compétence de carrière. Elle reçoit le +5 à chaque Niveau atteint à partir de celui où le Talent est pris, dans cette carrière puis dans les suivantes.
- Un Talent qu'un Talent ajoute (« Le Talent Frénésie est ajouté à la liste des Talents de n'importe laquelle de vos Carrière », `LDB 10 l.467`) rejoint les Talents disponibles des Niveaux suivants.
- Une dotation de possession (monture, véhicule) n'est pas posée avec le PNJ : l'auteur pose la monture à côté de lui.

Jeu sans MJ (règle 7) : l'auteur du PNJ choisit dans l'éditeur ses Talents, ses Compétences « Au choix » et ses dotations au choix. Ce qu'il laisse libre est tiré d'une graine stable, l'id du PNJ.

**Sorts d'un PNJ lanceur de sorts** (#3715). Un PNJ, du Bestiaire comme de carrière, dont le profil n'imprime aucun sort reçoit d'office ce que ses Talents de lanceur chiffrent :

> « Quand vous prenez ce Talent, vous pratiquez, et mémorisez de façon permanente, un nombre de Sorts égal à votre Bonus de Force Mentale. » — `LDB 10 l.714` (Magie mineure)

> « Vous êtes béni par l'un des dieux, et pouvez donc effectuer l'un des Miracles de votre culte. » — `LDB 10 l.625` (Invocation)

> « Votre chef de la Ruine vous confère immédiatement l'accès à un seul Sort du Domaine choisi » — `LDB 10 l.706` ; « Lorsque vous prenez ce Talent, qui coûte à chaque fois 100 PX, vous apprenez un autre Sort du Domaine choisi » — `LDB 10 l.708` (Magie du Chaos : un Sort par prise du Talent)

> « Un Personnage ayant Magie du Chaos (Tzeentch) peut sélectionner des Sorts dans la liste des Sorts d'Arcanes, la liste des Sorts d'Arcanes du Chaos et la liste des Sorts du Domaine de Tzeentch. » — `EDOC 13 l.262`

Béni donne déjà les Bénédictions du culte au spawn (`LDB 10 l.109`). Magie des Arcanes (« Vous pouvez à présent mémoriser des Sorts du Domaine choisi pour le prix en PX suivant », `LDB 10 l.686`) et les Traits Lanceur de Sorts (« le type de magie spécifique est indiqué entre parenthèses », `LDB 85 l.207`) et Miracles (« La divinité concernée est indiquée entre parenthèses », `LDB 85 l.233`) ne chiffrent aucun sort.

Arbitrage utilisateur du 2026-11-08 (#3715, carte de décision, verbatim au ticket) : à la question « Combien de sorts connaît un PNJ à Magie des Arcanes dont le profil n'en liste aucun ? », Clément choisit « Aucun d'office », dont la conséquence lue sur la carte est : « L'auteur choisit tous les sorts dans l'éditeur. Sans choix de sa part, le PNJ n'en lance aucun. » Aucun sort de Domaine n'est donc tiré, pour Magie des Arcanes comme pour un Trait de lanceur.

Jeu sans MJ (règle 7) : l'auteur choisit les sorts du PNJ dans l'inspecteur de l'éditeur. Un sort hors des listes qu'ouvrent ses Talents et Traits de lanceur est refusé, comme un sort au-delà d'un quota chiffré (Magie mineure, Invocation, Magie du Chaos) ; les sorts de Domaine des Arcanes n'ont pas de plafond. Ce que l'auteur laisse libre dans un quota est tiré d'une graine stable, l'id du PNJ. Une liste de sorts imprimée au profil fait foi : elle n'est jamais complétée, et l'auteur n'y ajoute rien.

Lecture d'ingénierie, révisable : la parenthèse du Trait Lanceur de Sorts est un texte libre (« Bêtes, n'importe laquelle du Chaos, Mort ou Ombres ») ; le Trait ouvre donc tous les Sorts, mineurs, d'Arcane, de Domaine et du Chaos, et l'auteur lit la parenthèse. Celle de Miracles nomme une divinité : le Trait ouvre ses Miracles.

L'exemple ne se recalcule pas : son profil (`EDO 11 l.27-32`) ne se retrouve pas en appliquant la règle. Ce qui s'en vérifie, c'est le Statut du Niveau atteint (**Argent 5**, `EDO 11 l.27`) et les possessions de la carrière (`EDO 11 l.38-40`).

Son argent : [L'argent des PNJ](#largent-des-pnj-edo).

**Voir aussi** : [Caractéristiques aléatoires](#caractéristiques-aléatoires) ; [Carrières](carrieres.md) — `carrieres.md`.

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairecreez-le-votre-pnj-de-carriere-edo)

---

## L'argent des PNJ (EDO)

**Source RAW** : `EDO 11 l.42-44` (Appendice 2, Nouvelles règles), exemple `EDO 11 l.46`, renvoi à `LDB 08 l.105-118`

### Règle

#### Lire un profil › Ce qu'il a en poche

**Si son profil n'indique pas d'argent**, lance les dés du Revenu de son Statut. Un Doktor, Argent 5, porte 5d10 pistoles. (EDO 11 l.44, EDO 11 l.46)

| Échelon | Par niveau de Statut |
|---|---|
| Bronze | 2d10 sous |
| Argent | 1d10 pistoles |
| Or | 1 CO |

(EDO 11 l.44)

### Preuves

> « La plupart des personnages de l'Empire utilisent des pièces de monnaie. Pour déterminer au hasard ce que possède un PNJ, faites un jet de Gagner de l'argent en utilisant le Statut du Personnage, comme indiqué dans **WFJDR**, page 51. Les PNJ ayant de l'argent indiqué dans leur équipement ignorent cette option. » — `EDO 11 l.44`

> « *Helga Langstrasse, le Doktor, a un Statut Argent 5, elle possède donc 5d10 pièces d'argent.* » — `EDO 11 l.46`

La page 51 du Livre de base ouvre « Gagner de l'argent grâce au Statut » (`LDB 08 l.105`, folio 51), et non la Richesse initiale de la création (`LDB 05 l.574-583`, folio 37). Ce passage joue un Test avant la somme du Statut :

> « Lorsque vous Gagnez de l'argent, effectuez un Test **Spectaculaire Accessible (+20)** (voir page 152) contre votre Compétence de Carrière vous permettant de Gagner de l'argent (la Compétence indiquée en italique du premier Niveau de Carrière). Sur un succès, vous gagnez l'argent indiqué dans le tableau ci-dessous. Sur un Échec, vous ne gagnez que la moitié de la somme. Sur un Échec Stupéfiant (-6), vous avez passé une très mauvaise semaine et vous n'avez rien gagné (ou alors l'argent vous a été volé, ou vous avez vécu une mésaventure similaire). » — `LDB 08 l.110`

| Échelon | Somme gagnée par Standing |
|---------|---------------------------|
| Bronze  | 2d10 sous de cuivre       |
| Argent  | 1d10 pistoles d'argent    |
| Or      | 1 couronne d'or           |

— `LDB 08 l.114-118`

Arbitrage utilisateur du 2026-11-08, verbatim au ticket #3712 : le PNJ reçoit les dés seuls du tableau à son Statut, comme l'exemple (`EDO 11 l.46`) ; le Test Spectaculaire Accessible de `LDB 08 l.110` (la moitié sur un Échec, rien sur un Échec Stupéfiant) est écarté.

Jeu sans MJ (règle 7) : le PNJ à Statut est le PNJ de carrière ([Créez le vôtre](#créez-le-vôtre--pnj-de-carrière-edo)), dont le Statut est celui du Niveau atteint. Ses dés se tirent à son apparition, sur la graine de son id, et l'argent va dans sa Bourse.

L'argent qu'une dotation de carrière indique en texte (les « Pistoles d'argent » du Marchand 1, les « 50 pistoles d'argent » du Colporteur 4) ne devient aucun objet : ce PNJ tire sa bourse comme s'il n'en portait pas.

**Voir aussi** : [Revenus](activites.md#revenus) — `activites.md` ; [Créez le vôtre](#créez-le-vôtre--pnj-de-carrière-edo).

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairel-argent-des-pnj-edo)

---

## Index des Traits de créature

**Source RAW** : `LDB 85 l.1-447` (chapitres Traits de créature)

Les Traits de créature sont **définis dans `LDB 85`** et sont indexés ici pour référence rapide. Leurs règles complètes sont transcrites dans les domaines suivants :

- **Traits d'attaque naturelle** (Arme, Morsure, Attaque Caudale, Cornes, Tentacules, Souffle, Vomissement, Regard Pétrifiant, Hurlement Fantomatique, Étreinte Glaciale, Langue Préhensile, À Distance) → [`combat.md`](combat.md) §§ *Traits d'attaque naturelle* + *Souffle et attaques de zone*.
- **Traits de défense et résilience** (Armure, Immunité, Résistance à la Magie, Protection, Démoniaque, Increvable, Régénération, Sang Corrosif, Éthéré, Instable, Insensible à la Douleur, Fabriqué, Mort-Vivant, Vampirique) → [`combat.md`](combat.md) § *Traits de défense et de résilience*.
- **Traits de psychologie et comportement** (Bestial, Peur, Terreur, Haine, Animosité, Préjugé, Immunité Psychologique, Belliqueux, Frénésie, Rage, Territorial, Dressé, Effrayé, Affamé, Perturbant, Stupide, Nuée) → [`psychologie.md`](psychologie.md) + [`combat.md`](combat.md) § *Traits de comportement*.
- **Traits de mouvement et d'attributs** (Bond, Foulée, Vol, Grimpant, Amphibie, Arboricole, Limicole, Furtif, Infravision, Vision Nocturne, Pisteur) → [`deplacement.md`](deplacement.md) + [`combat.md`](combat.md) § *Traits de mouvement*.
- **Traits de magie** (Magique, Lanceur de Sorts, Béni, Miracles, Mutation, Corruption, Corruption Mentale) → [`magie.md`](magie.md) + [`corruption.md`](corruption.md).
- **Taille** → présent fichier § [Taille](#taille--catégories-blessures-et-modificateurs).
- **Modificateurs de profil** (Élite, Grand, Coriace, Brutal, Rapide, Intelligent, Rusé, Meneur, Endurant) → tous définis `LDB 85 l.122-203` ; effets en `passive: GameOp[]` dans `traits.json`.

### Traits standard (ajoutés à toute créature)

`LDB 76 l.31-35` : *Animosité, Arme, Armure, Brutal, Coriace, Craintif, Élite, Endurant, Grand, Haine, Intelligent, Meneur, Préjugé, Rapide, Rusé*.

### Traits d'attaque naturelle : déclenchement RAW

Ces traits octroient une ou plusieurs manœuvres d'attaque à la créature (`LDB 85`) :

| Trait | Déclenchement | Coût | Notes |
|---|---|---|---|
| **Arme (Indice)** | Action normale | — | Arme de C-à-C standard |
| **À Distance (Indice)(Portée)** | Action normale | — | Attaque à distance |
| **Morsure (Indice)** | Attaque gratuite | 1 Avantage | `LDB 85 l.237` |
| **Attaque Caudale (Indice)** | Attaque gratuite | 1 Avantage | Cible Taille inférieure → À Terre (`LDB 85 l.47`) |
| **Cornes (Aspect)(Indice)** | Attaque gratuite | — | À la Charge seulement (`LDB 85 l.83`) |
| **Tentacules # (Indice)** | Attaque gratuite par tentacule | — | Empêtré si Dégâts ; Empoignade possible (`LDB 85 l.405`) |
| **Souffle (Indice)(Type)** | Attaque gratuite zone | 2 Avantages | Portée BE+20m, zone BF cible ; Magique (`LDB 85 l.317-330`) |
| **Vomissement** | Attaque gratuite zone | 3 Avantages | Portée BE, zone 2m ; corrosif ; État Sonné (`LDB 85 l.442-447`) |
| **Regard Pétrifiant** | Action | 1+ Avantages | CT/Init opposé, +1DR/Avantage ; pétrification à 6+ DR (`LDB 85 l.290`) |
| **Hurlement Fantomatique** | Gratuite (hors Action) | Tous Avantages ≥ 2 | Zone Init mètres ; 1d10 Blessures + Test Résistance ou Brisé (`LDB 85 l.168`) |
| **Étreinte Glaciale** | Action | 2 Avantages | Test opposé CC/Esquive ; 1d10+DR Blessures sans PA ; Magique (`LDB 85 l.138`) |
| **Langue Préhensile (Indice)(Portée)** | Attaque gratuite | 1 Avantage | Distance ; Empêtré ; tire la cible si Taille inférieure (`LDB 85 l.211-213`) |

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairetraits-d-attaque-naturelle-declenchement-raw)

---

## Catalogue du bestiaire

Les chapitres suivants du LDB listent les profils de créatures individuelles. Ils sont **transcrits verbatim** dans [`catalogue-creatures.md`](catalogue-creatures.md), un bloc `## [ABBR NN] <titre>` par chapitre source :

| Chapitre | Titre | Contenu |
|---|---|---|
| `LDB 77` | Les populations du Reikland | Humains, halflings, nains, elfes — PNJ de civilisation + règle carac. aléatoires |
| `LDB 78` | Les Bêtes du Reikland | Faune commune (loup, sanglier, cheval, griffon, etc.) |
| `LDB 79` | Les bêtes monstrueuses du Reikland | Géants, trolls, ogres, araignées géantes… |
| `LDB 80` | Les hordes de peaux-vertes | Gobelins, orques, trolls verts, chamans |
| `LDB 82` | Les morts sans repos | Zombies, squelettes, fantômes, vampires, nécromancers |
| `LDB 83` | Esclaves des Ténèbres | Skavens, cultistes du Chaos, hommes-bêtes, démons |
| **ZI** | Le Zoo Impérial | Créatures exotiques (tigre à dents de sabre, etc.) + trait Redoutable |
| **EDO** | L'Ennemi dans l'Ombre | Créatures du Chaos : Horreurs, Furies, etc. |
| **MSR/MSRC** | Mort sur le Reik | Créatures aquatiques, PNJ nommés statblockés |
| **PDT** | Le Pouvoir derrière le Trône | Créatures de scénario |
| **NADJ** | Nuits agitées | Créatures de scénario |
| **ADE I/II** | Archives de l'Empire | Créatures supplémentaires, Ogres (ADE II) |

> **Ces chapitres NE sont PAS transcrits dans ce fichier.** Le présent document couvre le **système** ; le catalogue des statblocs individuels est dans `src/data/creatures.json` (source app-owned, éditée dans le Compendium).

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairecatalogue-du-bestiaire)

---


---

<!-- MDG-INTEGRATION -->

## Trait de créature : Créature marine (MDG)

**Source RAW** : `MDG 16 l.15-19`

La **Mer des Griffes** (MDG) introduit un nouveau Trait de créature, **Créature marine**, propre au bestiaire marin. Il décrit une bête adaptée à l'océan et **inadaptée à la vie sur terre**. C'est un Trait distinct d'**Aquatique** (MSRC) : Aquatique permet seulement de respirer sous l'eau et de se déplacer à pleine vitesse en immersion ; **Créature marine** ajoute en plus une **pénalité hors de l'eau** et un **risque de suffocation**.

Effets mécaniques (le profil suppose un environnement aquatique) :
- Dans l'eau, la créature se déplace de **tout son M**.
- **Sortie de l'eau** : son **M tombe à 1** et **tous ses Tests subissent −2 DR**.
- La créature doit être **immergée pour respirer**. Hors de l'eau, elle doit être **régulièrement aspergée d'eau** sous peine de **suffoquer** (règle de suffocation p. 181 du LDB).

> « La créature est chez elle dans l'océan et est inadaptée à la vie sur terre. Le profil de ce type de créature part du principe qu'elle se trouve dans un environnement aquatique et qu'elle se déplace de tout son M dans l'eau. Si elle est sortie de l'eau, son M tombe à 1 et tous les Tests qu'elle effectue subissent –2 DR. » — `MDG 16 l.17`

> « Les créatures possédant le Trait *Créature marine* doivent être immergées pour respirer correctement. Si elles sont sorties de l'eau, elles doivent être régulièrement aspergées d'eau, sinon elles se mettent à suffoquer comme décrit en page 181 de **WFJDR**. » — `MDG 16 l.19`

Créatures MDG portant ce Trait : Anguille mâcheprise, Stylet, Élémentaire de mer, Gargantuan, Wyrm des mers, Hydre d'os, Sangsue des abysses, Léviathan-phare, Léviathan noir, Triton (`MDG 16 l.63/82/103/129/187/224/241/259/272/305`). Les créatures **amphibies** (Baudroye, Crabe boxeur, Kharibde, Syrène bleue) ne portent **pas** ce Trait et ne subissent pas la pénalité terrestre.

**Voir aussi** : [Index des Traits de créature](#index-des-traits-de-créature) ; Trait *Aquatique* (MSRC) — `combat.md` § *Traits de mouvement* ; Trait *Amphibie* — `deplacement.md`.

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairetrait-de-creature-creature-marine-mdg)

---

## Trait Redoutable — variante de formulation (MDG)

**Source RAW** : `MDG 16 l.9-13`

### Règle

#### Changer une créature › Un monstre seul contre le groupe

***Redoutable*** lui rend ses Avantages à chaque Tour, jusqu'à son Indice. Dépense-les pour ses pouvoirs, comme le Souffle ou le Vomissement. (ZI 14 l.1039, ZI 14 l.1045) <!-- 4e -->

**Si l'Indice dépasse le nombre de Personnages**, baisse-le ou retire-le. (ZI 14 l.1041) <!-- 4e -->

### Preuves

La **Mer des Griffes** rappelle et reformule le Trait **Redoutable (Indice)**, déjà introduit par le Zoo Impérial (`ZI 14 l.1045`). La règle de fond est **identique** (regain d'Avantage au début du tour jusqu'à l'Indice), mais MDG en donne une formulation propre et **ajoute une clause d'interaction** avec les règles d'**Avantage de groupe** d'*Aux Armes !* (AA).

- Au début de son tour, si la créature n'a pas autant d'Avantages que son **Indice** de Redoutable (par défaut **1**), elle gagne **immédiatement tous les Avantages manquants**.
- **Pas de regain** si la créature est sous l'effet d'un État **Empêtré**, **Inconscient** ou **Surpris**.
- **Clause AA** : avec les règles d'Avantage de groupe d'*Aux Armes !*, la créature **génère un nombre d'Avantages égal à son Indice de Redoutable pour la réserve d'Avantages des adversaires**.

> « Si, au début de son tour, la créature n'a pas autant d'Avantages que son *Indice* de Redoutable le voudrait (par défaut, 1), elle gagne immédiatement tous les Avantages qui lui manquent. Si la créature est sous l'effet d'un État *Empêtré*, *Inconscient* ou *Surpris*, elle ne gagne pas d'Avantage. » — `MDG 16 l.11`

> « Si vous utilisez les règles d'Avantage de groupe du supplément **Aux Armes !**, la créature génère un nombre d'Avantages égal à son Indice dans le Trait *Redoutable* pour la réserve d'Avantages des adversaires. » — `MDG 16 l.13`

Indices observés dans le bestiaire MDG : Redoutable 1 (Baudroye, Hydre d'os, Sangsue des abysses), Redoutable 2 (Kharibde, Wyrm des mers, Léviathan-phare), Redoutable 3 (Élémentaire de mer, Gargantuan, Triton), Redoutable 5 (Léviathan noir). Le **Kharibde** porte un cas particulier (« **Gigue d'os** ») : son Indice passe de *Redoutable 2* à *Redoutable 4* tant qu'il reste Engagé après avoir gagné 1 Avantage en combat (`MDG 16 l.152`).

**Voir aussi** : [Avantage permanent — Trait *Redoutable* (Grim) (ZI)](combat.md#avantage-permanent--trait-redoutable-grim-zi) — `combat.md` ; Avantage de groupe (AA) — `combat.md`.

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairetrait-redoutable-variante-de-formulation-mdg)

---

## Traits de créature de L'Empire en Ruine (EER, EERC)

**Source RAW** : `EER 103 l.141-145`, `EERC 078 l.29`, `EERC 079 l.21`, `EERC 080 l.25-27`

**Portail vivant** — Sheerargetru, exalté et supérieurement exalté (`EER 103 l.115`, `l.133`) :

- Le démon consacre son Action à un Test de **Force Mentale Intermédiaire (+0)** ; en cas de succès, 1d10 démons mineurs appropriés à son dieu apparaissent (`EER 103 l.143`).
- S'il subit des Blessures pendant le Round : Test de **Calme Accessible (+20)**, sous peine de ne pas pouvoir invoquer et de devoir refaire un Test au Round suivant (`EER 103 l.145`).
- Échec Impressionnant ou pire : le portail est fermé pour le reste de la rencontre (`EER 103 l.145`).

> « En cas d'Échec Impressionnant ou pire, le démon exalté a perdu la faveur de son dieu, qui a fermé le portail pour le reste de la rencontre. » — `EER 103 l.145`

**Main massue** — ettin maudit (`EERC 078 l.29`) :

> « Toutes les Blessures Critiques infligées par un ettin maudit gagnent +30 sur le jet de sévérité. » — `EERC 078 l.29`

**Trépas dangereux** — squig colossal (`EERC 079 l.21`) : à sa mort, la créature s'effondre.

> « Quiconque se trouve à 3 mètres ou moins d'un squig colossal quand il meurt doit réussir un Test d'**Esquive Intermédiaire (+0)** sous peine de subir 2d10 Dégâts, réduits par le Bonus d'Endurance et les Points d'Armure, mais restant toujours de 1 minimum. » — `EERC 079 l.21`

**Imprégné de mort** — colosse nécrofex (`EERC 080 l.25`), dans un rayon de 80 mètres autour de la créature :

- Sort du Domaine de la Mort ou de la Nécromancie lancé avec succès : +1 DR.
- Sort des Domaines de *Ghyran*, *Hysh* et *Azyr* : pénalité de –10 à la tentative de lancement.

**Jardin de cadavres** — colosse nécrofex (`EERC 080 l.27`) :

> « si le colosse est vaincu, 3d10 zombies jaillissent de ses restes et attaquent toute créature vivante à proximité. » — `EERC 080 l.27`

Les profils de l'ettin maudit, du squig colossal et du colosse nécrofex sont au [catalogue](catalogue-creatures.md).

**Voir aussi** : [Index des Traits de créature](#index-des-traits-de-créature).

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairetraits-de-creature-de-l-empire-en-ruine-eer-eerc)

## Bêtes d'Ulthuan (SWC)

**Règle RAW** : le supplément VO décrit les bêtes d'Ulthuan et les Héritiers de Mathlann ; ses profils de lion blanc, de grand aigle et de roc diffèrent de ceux déjà publiés.

> « The Scions of Mathlann are a professional regiment of High Elf spearmen who assist in patrolling the city, especially the Palace District and temples on the surface. They are sponsored by Prince Dalloran and bear shields that make their allegiance clear, for their regimental heraldry is clearly designed to leave people in mind of that of the ruling house. They are not the only soldiers to patrol the city, as many of the noble families with property in the city sponsor their own militias, but they are funded by Prince Dalloran himself and are numerous and well-equipped as a result. » — `SWC 03 l.380`

Les deux profils impriment la même ligne de Traits (`SWC 03 l.392`, `l.408`).

> « **Traits:** Bestial, Bite +6, Flight 100, Night Vision, Size (Large), Weapon (Talons) +8 **Optional:** Frenzy, Trained (Broken, Drive, Magic, War) » — `SWC 03 l.853`

> « **Traits:** Armour 2 (6), Bestial, Bite +9 (Fast, Penetrating), Fury, Grim 2, Night Vision, Size (Large), Skittish, Stealthy, Stride, Tracker, Weapon (Claws) +10 (Fast, Penetrating) **Skills:** Melee (Brawling) 65, Stealth (Rural) 62 (+4 SL from Stealthy) **Optional:** Champion, Frenzy, Size (Average), Magical, Painless, Territorial, Trained (Broken, Drive, Guard, Magic, Mount, Shock Cavalry, War) » — `SWC 06 l.19`

> « **Traits:** Bite +6, Flight 100, Size (Large), Skittish, Territorial, Weapon (Claws) +8 » — `SWC 06 l.35`

> « **Traits:** Cold-blooded, Constrictor, Dark Vision, Grim 3, Hungry, Marine Creature, Size (Monstrous), Stealthy, 8 × Tentacles +9, Weapon (Beak) +12 » — `SWC 06 l.51`

**Phénix.** Un profil par âge, un Trait lié aux vents tourbillonnants, une vulnérabilité à l'Exposition.

> « **Traits:** Attuned to Magic, Bite +7, Flight 100, Magical, Phoenix Reborn, Size (Large), Territorial, Vulnerable to Cold, Wake of Fire, Ward 8+, Weapon (Claws) +9 **Talents:** Acute Sense (Vision) » — `SWC 06 l.65`

> « **Attuned to Magic:** All Phoenixes are invigorated when the Winds of Magic blow and weakened by their absence. When using the Swirling Winds table in **Warhammer Fantasy Roleplay**, page 238, refer to the following table to determine the effect on Phoenixes. When not using the table, similar degrees of excess or insufficient magic cause a similar effect. » — `SWC 06 l.79`

**Effets des vents sur les phénix** (`SWC 06 l.69-75`) :

| 1d10 | Modifier | Effect on Phoenixes |
|---|---|---|
| 1 | –30 | The *Ward 8+* Trait becomes *Ward 10*. All Tests made by the Phoenix suffer a –2 SL penalty. |
| 2–3 | –10 | The *Ward 8+* Trait becomes *Ward 9+*. All Tests made by the Phoenix suffer a –1 SL penalty. |
| 4–7 | – | No effect |
| 8–9 | +10 | All Tests made by the Phoenix benefit from +1 SL. |
| 10 | +30 | The *Ward 8+* Trait becomes *Ward 7+*. All Tests made by the Phoenix benefit from +2 SL. |

> « **Vulnerable to Cold:** Endurance Tests to withstand Cold Exposure (**WFRP**, page 81) suffer a –4 SL penalty. » — `SWC 06 l.81`

> « **Wake of Fire:** Any creature that comes into physical contact with a Flamespyre Phoenix, including those who are struck by them in melee, gains an *Ablaze* Condition. Furthermore, when the Phoenix makes a Move, they may also spend their Action to shed a rain of burning cinders. All creatures under the path of the Phoenix must make a **Challenging (+0) Dodge** test or receive an *Ablaze* Condition, and flammable objects will be set on fire. » — `SWC 06 l.83`

> « **Phoenix Reborn:** Should a Flamespyre Phoenix be slain, they explode in a shower of flaming cinders. If the Winds of Magic are at an ebb, the creature perishes, yet if the air is suffused with magic, the fiery fragments recoalesce, with a booming inrush of air and a flash of light, the Phoenix is reborn to fight anew. When a Flamespyre Phoenix dies, they may take a special extra Action in which they attempt to cast the following spell as if they were a spellcaster with *Arcane Magic (Lore of Fire)* and *Language (Magick) 50.* The spell can only be cast using the Lore of Fire and will be affected if *Aqshy* is suffused or absent in the area at the time of the Phoenix's death. » — `SWC 06 l.85`

> « If the spell is successful, record the SL scored on the Casting Test. For the next 2d10 Rounds, a blaze the equivalent of a large bonfire burns at the site of the Phoenix's death. Once this time is up, the fires coalesce into the form of a reborn Flamespyre Phoenix. This creature has 1d10 Wounds, plus a further 1d10 for every +1 SL scored on the Casting Test. » — `SWC 06 l.89`

> « **Traits:** Armour 2 (8), Attuned to Magic, Bite +8, Flight 80, Freezing Aura, Magical, Size (Large), Territorial, Ward 8+, Weapon (Claws) +10 **Talents:** Acute Sense (Vision) » — `SWC 06 l.105`

> « **Attuned to Magic:** See Flamespyre Phoenix on page 83. **Vulnerable to Heat:** Endurance Tests to withstand Heat Exposure (**WFRP**, page 181) suffer a –4 SL penalty. » — `SWC 06 l.107`

> « **Freezing Aura:** When a creature is engaged in combat, or otherwise in close contact with a Frostheart Phoenix, they must Test every Turn for Cold Exposure (**WFRP**, page 181). » — `SWC 06 l.109`

> « **Mounts:** Flamespyre and Frostheart Phoenixes are proud and intelligent creatures. Whilst they can be used as mounts, they are not given the option for *Trained* Traits, as they will only behave according to their own whim. They are known to befriend Elves and seek common cause with them in much the same way as many Dragons and Great Eagles do. Should one grant an Elf help, the Elf will require magical protection so as not to suffer from heat or cold due to proximity to the Phoenix. » — `SWC 06 l.111`

**Sources RAW** :
- `SWC 03 l.380-414` — Héritiers de Mathlann et leur Sentinelle
- `SWC 03 l.849-857` — profil du roc
- `SWC 06 l.13-51` — lion blanc, grand aigle, kraken
- `SWC 06 l.55-111` — phénix, vents tourbillonnants, renaissance, aura de gel, monte

**Voir aussi** :
- [Catalogue du bestiaire](#catalogue-du-bestiaire)

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairebetes-d-ulthuan-swc)

---

## Gabarits de morts-vivants et du Chaos (TNP, WBM)

**Source RAW** : `TNP 06 l.7-19`, `TNP 07 l.7`, `TNP 08 l.7`, `TNP 12 l.5-7`, `TNP 13 l.5-17`, `TNP 14 l.5-15`, `TNP 23 l.25-33`, `WBM 10 l.19`, `WBM 13 l.5`, `WBM 14 l.5`

### Règle

#### Gabarits de morts-vivants › Appliquer un gabarit

**Prends le profil du Squelette ou du Zombie**, ajoute ce que donne le gabarit, puis refais le total des Blessures. (TNP 04 l.7, TNP 11 l.5)

#### Gabarits de morts-vivants › Morts d'une fosse commune

**Sur un Squelette ou un Zombie.** Plusieurs corps n'en font plus qu'un. (TNP 06 l.5, TNP 06 l.7)

- **Caractéristiques** : 20 de plus en Force et Endurance ; 5 de moins en Agilité et Dextérité ; Capacité de Tir à 0. (TNP 06 l.13, TNP 06 l.19)
- **Traits** : *Corruption (Mineure), Insensible à la douleur, Stupide, Nuée*. (TNP 06 l.15)
- **Si tu veux** : *Bestial, Régénération, Taille (Grande), Territorial*. (TNP 06 l.17)

#### Gabarits de morts-vivants › Revenant

- **Caractéristiques** : 15 de plus en Capacité de Combat et Endurance ; 10 de plus en Capacité de Tir, Force, Initiative, Intelligence, Force Mentale et Sociabilité. (TNP 09 l.11)
- **Compétences** : 20 de plus en Corps à corps (Base ou Deux mains) ; 10 en Intimidation, Commandement et Perception. (TNP 09 l.13)
- **Talents** : *Vigilance, Coude-à-coude, Menaçant, Robuste*. (TNP 09 l.15)
- **Équipement** : armure de mailles, arme simple, et un bouclier ou une arme à deux mains. (TNP 09 l.17)

#### Gabarits de morts-vivants › Champion revenant

- **Caractéristiques** : 40 de plus en Force Mentale ; 30 de plus en Capacité de Combat, Intelligence et Sociabilité ; 25 de plus en Endurance ; 20 de plus en Capacité de Tir, Force et Initiative. (TNP 10 l.11)
- **Compétences** : 30 de plus en Langue (Classique) et Savoir (Guerre) ; 20 en Intimidation, Corps à corps (Base ou Deux mains), Commandement, Savoir (Histoire) et Perception. (TNP 10 l.13)
- **Talents** : *Vigilance, Combat instinctif, Coude-à-coude, Menaçant, Robuste, Coup puissant 2, Seigneur de guerre*. (TNP 10 l.15)
- **Équipement** : armure de plates, arme simple, et un bouclier ou une arme à deux mains. (TNP 10 l.17)

#### Gabarits de morts-vivants › Liche maître des cadavres

**Sur un Zombie**, qui perd le Trait *Fabriqué*. (TNP 07 l.7)

- **Caractéristiques** : 45 de plus en Force Mentale ; 40 de plus en Intelligence ; 20 de plus en Capacité de Tir ; 15 de plus en Initiative ; 10 de plus en Capacité de Combat, Endurance et Sociabilité. (TNP 07 l.13)
- **Compétences** : 20 de plus en Calme ; 15 en Intimidation et Langue (Magick) ; 10 en Focalisation, Langue (Nehekhara), Savoir (Magie) et Perception. (TNP 07 l.15)
- **Talents** : *Magie des Arcanes, Magie noire (Nécromancie), Dur à cuire, Menaçant, Magie mineure, Lire/Écrire, Seconde vue*. (TNP 07 l.17)
- **Sorts** : 3 mineurs, 2 des Arcanes, 1 de Nécromancie. (TNP 07 l.19)

#### Gabarits de morts-vivants › Seigneur liche

**Sur un Zombie**, qui perd le Trait *Fabriqué*. (TNP 08 l.7)

- **Caractéristiques** : 70 de plus en Force Mentale ; 65 de plus en Intelligence ; 30 de plus en Initiative ; 20 de plus en Capacité de Combat, Capacité de Tir, Endurance et Sociabilité ; 10 de plus en Dextérité. (TNP 08 l.13)
- **Compétences** : 30 de plus en Calme, Langue (Magick) et Savoir (Magie) ; 25 en Intimidation ; 20 en Focalisation, Langue (Nehekhara), Commandement et Perception ; 15 en Corps à corps (Base ou Armes d'hast). (TNP 08 l.15)
- **Talents** : *Harmonisation aethyrique, Magie des Arcanes (Shyish), Magie noire (Nécromancie), Dur à cuire, Diction instinctive, Perception de la magie, Menaçant 2, Magie mineure, Lire/Écrire, Seconde vue, Mage de guerre*. (TNP 08 l.17)
- **Sorts** : 4 mineurs, 8 des Arcanes et du Domaine de la Mort, 3 de Nécromancie. (TNP 08 l.19)

#### Gabarits de morts-vivants › Montures mortes-vivantes

**Sur toute bête qu'on peut monter**, de Taille Grande au plus. Intelligence, Force Mentale et Sociabilité tombent à 0. (TNP 12 l.7, TNP 13 l.17, TNP 14 l.15)

- **Les deux gagnent** : *Fabriqué, Infravision, Peur 2, Insensible à la douleur, Mort-vivant, Instable*. (TNP 13 l.13, TNP 14 l.13)
- **Squelettique** : 10 de moins en Capacité de Combat, Capacité de Tir, Initiative et Agilité. Elle a *Armure 2* et ne vole plus. (TNP 13 l.5, TNP 13 l.11, TNP 13 l.13)
- **Putréfiée** : Mouvement −1, Capacité de Combat divisée par deux, 25 de moins en Initiative et 20 en Agilité. Si elle volait, son *Vol* est divisé par deux. (TNP 14 l.5, TNP 14 l.11)
- **Le cavalier** : un Squelette, un Zombie, un Revenant ou une Liche peut avoir 20 de plus en Chevaucher, pour sa sorte de monture. (TNP 12 l.5)

#### Gabarits de morts-vivants › Charrette à cadavres

- **À 8 mètres ou moins**, les autres morts-vivants ne sont plus *Instables*. (TNP 23 l.25)
- **À 8 mètres ou moins**, +20 pour lancer un sort de Nécromancie. (TNP 23 l.27)
- **Avec un brasero de malefeu**, elle perd ce bonus de Nécromancie : à la place, −20 à tout Test de Savoir (Magie) à 8 mètres ou moins. (TNP 23 l.31, TNP 23 l.33)
- **Détruite**, tout cela s'arrête. (TNP 23 l.27)
- **Une Liche ou un Nécromancien** peut la conduire, avec 20 de plus en Chevaucher (Charrette à cadavres). (TNP 12 l.5)

#### Gabarits du Chaos › Appliquer un gabarit

**Pars d'un profil du livre de base**, le Guerrier du Chaos par exemple, ajoute ce que donne le gabarit, puis refais le total des Blessures. (WBM 04 l.11)

#### Gabarits du Chaos › Élu

- **Caractéristiques** : 10 de plus en Capacité de Combat et Initiative ; 5 de plus en Force et Endurance. (WBM 08 l.11)
- **Compétences** : 20 de plus en Corps à corps (deux au choix) ; 10 en Calme, Esquive et Langue (Bataille). (WBM 08 l.13)
- **Talents** : *Combat instinctif, Déterminé*. (WBM 08 l.15)
- **Équipement** : armure de plates complète, arme simple ou fléau, et un bouclier, une arme d'hast ou une arme à deux mains. (WBM 08 l.17)

#### Gabarits du Chaos › Chevalier du Chaos

- **Caractéristiques** : 10 de plus en Capacité de Combat et Agilité ; 5 de plus en Force et Initiative. (WBM 09 l.11)
- **Compétences** : 20 de plus en Chevaucher ; 10 en Athlétisme, Soin aux animaux, Langue (Bataille) et Corps à corps (Base et Cavalerie). (WBM 09 l.13)
- **Talents** : *Cavalier émérite, Coup puissant*. (WBM 09 l.15)
- **Équipement** : un destrier du Chaos, armure de plates complète, lance, arme simple, bouclier. (WBM 09 l.17)

#### Gabarits du Chaos › Réprouvé

- **Caractéristiques** : 15 de plus en Force Mentale ; 10 de moins en Initiative et Agilité ; 15 de moins en Capacité de Combat ; 20 de moins en Intelligence et Sociabilité ; 30 de moins en Capacité de Tir. (WBM 10 l.11)
- **Compétences** : 10 de plus en Corps à corps (Bagarre). (WBM 10 l.13)
- **Talents** : *Sans peur (Tout), Frénésie, Endurci*. (WBM 10 l.15)
- **Équipement** : armure de plates complète. (WBM 10 l.17)
- **Mutations** : plusieurs. Ses os et ses cornes frappent comme un coup-de-poing. (WBM 10 l.19)

#### Gabarits du Chaos › Héros exalté

- **Caractéristiques** : 25 de plus en Capacité de Combat, Initiative et Force Mentale ; 20 de plus en Agilité ; 15 de plus en Force et Endurance ; 10 de plus en Capacité de Tir, Intelligence et Sociabilité. (WBM 11 l.11)
- **Compétences** : 20 de plus en Corps à corps (deux au choix) ; 15 en Calme, Esquive, Intimidation, Intuition et Commandement ; 10 en Langue (Bataille), Savoir (Guerre) et Perception. (WBM 11 l.13)
- **Talents** : *Vigilance, Maîtrise du combat, Combat instinctif, Exaltant, Déterminé, Seigneur de guerre*. (WBM 11 l.15)
- **Équipement** : armure de plates complète, arme simple, bouclier, et une arme d'hast ou à deux mains. (WBM 11 l.17)
- **À cheval**, s'il a un destrier du Chaos : 20 de plus en Chevaucher. (WBM 11 l.19)

#### Gabarits du Chaos › Seigneur du Chaos

- **Caractéristiques** : 35 de plus en Capacité de Combat et Force Mentale ; 30 de plus en Endurance et Initiative ; 25 de plus en Force et Agilité ; 15 de plus en Intelligence et Sociabilité ; 10 de plus en Capacité de Tir. (WBM 12 l.11)
- **Compétences** : 30 de plus en Commandement ; 25 en Calme, Intimidation et Intuition ; 20 en Savoir (Guerre), Corps à corps (deux au choix) et Perception ; 15 en Esquive et Langue (Bataille). (WBM 12 l.13)
- **Talents** : *Vigilance, Maîtrise du combat, Combat instinctif, Exaltant, Chanceux, Déterminé, Inébranlable, Seigneur de guerre*. (WBM 12 l.15)
- **Équipement** : armure de plates complète, arme simple, bouclier, et une arme d'hast ou à deux mains. (WBM 12 l.17)
- **À cheval**, s'il a un destrier du Chaos : 20 de plus en Chevaucher. (WBM 12 l.19)

#### Gabarits du Chaos › Sorcier du Chaos

- **Caractéristiques** : 20 de plus en Intelligence et Force Mentale ; 15 de plus en Initiative ; 10 de plus en Endurance, Dextérité et Sociabilité. (WBM 15 l.11)
- **Compétences** : 20 de plus en Perception ; 15 en Calme et Intuition ; 10 en Esquive, Divertissement (Narration), Langue (Magick), Savoir (Magie) et Corps à corps (Base ou Armes d'hast) ; 5 en Focalisation. (WBM 15 l.13)
- **Talents** : *Magie des Arcanes, Magie mineure, Seconde vue*. (WBM 15 l.15)
- **Sorts** : 3 mineurs, et jusqu'à 6 des Arcanes. (WBM 15 l.19)
- **À cheval**, s'il a un destrier du Chaos : 20 de plus en Chevaucher. (WBM 15 l.21)

#### Gabarits du Chaos › Seigneur sorcier

- **Caractéristiques** : 35 de plus en Intelligence ; 30 de plus en Force Mentale ; 20 de plus en Initiative et Dextérité ; 15 de plus en Endurance et Agilité ; 10 de plus en Capacité de Combat et Sociabilité ; 5 de plus en Force. (WBM 16 l.11)
- **Compétences** : 30 de plus en Intuition et Perception ; 25 en Calme, Divertissement (Narration) et Langue (Magick) ; 20 en Focalisation, Esquive et Savoir (Magie) ; 15 en Commandement ; 10 en Savoir (Théologie) et Corps à corps (Base ou Armes d'hast). (WBM 16 l.13)
- **Talents** : *Harmonisation aethyrique, Magie des Arcanes, Diction instinctive 2, Chanceux, Perception de la magie, Menaçant, Magie mineure, Seconde vue, Sixième sens*. (WBM 16 l.15)
- **Sorts** : 6 mineurs, et jusqu'à 12 des Arcanes. (WBM 16 l.19)
- **À cheval**, s'il a un destrier du Chaos : 20 de plus en Chevaucher. (WBM 16 l.21)

#### Gabarits du Chaos › La magie des Sorciers

- **Leur Domaine** : Feu, Mort, Métal ou Ombre. Marqué par un dieu, un Sorcier peut prendre celui de Tzeentch, de Slaanesh ou de Nurgle. (WBM 13 l.5)
- **En armure**, ils lancent mal leurs sorts, comme tout le monde. Une armure du Chaos ne les gêne pas. (WBM 14 l.5)

### Preuves

Un gabarit ajoute ses modificateurs de Caractéristiques, Traits, Compétences et Talents à un profil de base. Ces deux livres sont en VO et fournissent la donnée ([`sources.md`](../sources.md)).

**Profils de base** :

> « The following template can be applied to either the Zombie or Skeleton Characteristics. » — `TNP 06 l.7`

- Seigneur liche et Liche maître des cadavres : Caractéristiques de base du Zombie, sans le Trait *Fabriqué* (`TNP 07 l.7`, `TNP 08 l.7`).
- Morts de fosse commune : la CT est réduite à 0 (`TNP 06 l.19`).

**Montures mortes-vivantes** :

> « The following templates can be applied to any creature that might normally have the *Trained (Mount)* Trait, whose Size Trait is *Large* or smaller. Where a Characteristic reads '-1/2,' that Trait is halved with the final value rounded down. Where it reads '-All,' that Characteristic can no longer be used. » — `TNP 12 l.7`

- Compétences supplémentaires du cavalier : Chevaucher (Monture putréfiée) +20 ou Chevaucher (Monture squelettique) +20 pour un Squelette, un Zombie, un Revenant ou une Liche ; Chevaucher (Charrette à cadavres) +20 pour une Liche ou un Nécromancien (`TNP 12 l.5`).
- Trait *Vol* : perdu par la Monture squelettique (`TNP 13 l.5`), réduit de moitié pour la Monture putréfiée (`TNP 14 l.5`).
- Intelligence, Force Mentale et Sociabilité ramenées à 0 (`TNP 13 l.17`, `TNP 14 l.15`).

**Charrette à cadavres**, *Vigor Mortis* et *Balefire Brazier* :

> « Any Undead within 8 of the Corpse Cart are no longer subject to the *Unstable* rule. The Corpse Cart itself continues to be subject to this, reflecting the dangerous nature of the magic it holds. » — `TNP 23 l.25`

> « In addition, any attempt to cast a spell from the Lore of Necromancy within 8 of the Corpse Cart is made at +20. These effects end should the Corpse Cart be destroyed. » — `TNP 23 l.27`

> « These warpstone torches burn with witchlight, consuming the winds of magic and forcing all Lore (Magic) checks made within 8 of them to suffer a -20 penalty. » — `TNP 23 l.31`

Le brasero remplace le bonus de la charrette aux Sorts de Nécromancie (`TNP 23 l.33`).

**Guerriers et sorciers du Chaos** :

- Réprouvé du Chaos : extrémités armées, équivalentes à un coup-de-poing (`WBM 10 l.19`).
- Domaines d'un Sorcier du Chaos : Feu, Mort, Métal ou Ombre ; avec la Marque d'un dieu, le Domaine de Tzeentch, de Slaanesh ou de Nurgle (`WBM 13 l.5`).

> « Chaos Sorcerers suffer from the effects of wearing armour like other spellcasters. However, many of them are gifted with suits of Chaos Armour by their patron gods, and Chaos Armour does not inhibit spellcasting. » — `WBM 14 l.5`

Les profils et les exemples nommés sont au [catalogue](catalogue-creatures.md).

**Voir aussi** : [Créez le vôtre — PNJ de carrière (EDO)](#créez-le-vôtre--pnj-de-carrière-edo) ; [Index des Traits de créature](#index-des-traits-de-créature).

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairegabarits-de-morts-vivants-et-du-chaos-tnp-wbm)

## Gabarits d'esprits des bois et d'objets animés (Salzenmund, EERC)

**Source :** Salzenmund 59 l.27-105, EERC 027 l.13-17

### Règle

#### Esprits des bois › Appliquer un gabarit

**Prends l'Esprit des bois et ajoute ce que donne sa nature.** Les Compétences sont leur valeur finale ; une Compétence plus basse que sa Caractéristique prend celle-ci. (Salzenmund 59 l.27, Salzenmund 59 l.29)

**Un esprit qui sert une Naïade** peut avoir *Amphibie* au lieu d'*Arboricole*. (Salzenmund 59 l.105)

#### Esprits des bois › Pie-grièche

- **En plus** : 10 en Capacité de Combat, Initiative, Sociabilité. 6 en Dextérité. 5 en Capacité de Tir et en Endurance. 5 de moins en Intelligence. (Salzenmund 59 l.39)
- **Traits** : *Vol 8, Rage, Nuée, Pisteur*. (Salzenmund 59 l.41)
- **Compétences** : Corps à corps (Base) 58, Pistage 47. (Salzenmund 59 l.41)
- **Talents** : *Charge berserk, Frappe précise, Frappe blessante*. (Salzenmund 59 l.41)

#### Esprits des bois › Malicieux

- **En plus** : 20 en Intelligence. 15 en Sociabilité. 10 en Capacité de Combat, Initiative, Force Mentale. (Salzenmund 59 l.51)
- **Traits** : *Perturbant, Vol 6, Lanceur de Sorts (Magie mineure)*. (Salzenmund 59 l.53)
- **Compétences** : Représentation (Danser) 65, Charme 62, Focalisation 56. (Salzenmund 59 l.55, Salzenmund 59 l.57)
- **Talents** : *Attirant, Distraire, Imitation*. (Salzenmund 59 l.59)
- **Sorts** : *Feux follets, Sommeil*. (Salzenmund 59 l.59)

#### Esprits des bois › Terreur

- **En plus** : 20 en Initiative. 10 en Force Mentale et en Sociabilité. 5 en Capacité de Combat et en Intelligence. 15 de moins en Force. (Salzenmund 59 l.69)
- **Traits** : *Perturbant, Terreur 2*. (Salzenmund 59 l.71)
- **Compétences** : Intimidation 64, Charme 58, Corps à corps (Base) 52. (Salzenmund 59 l.73)
- **Talents** : *Menaçant, Discret*. (Salzenmund 59 l.75)

#### Esprits des bois › Désespoir

- **En plus** : 20 en Intelligence. 15 en Endurance et en Initiative. 10 en Force Mentale et en Sociabilité. 20 de moins en Agilité, 10 en Capacité de Combat et en Capacité de Tir. (Salzenmund 59 l.85)
- **Traits** : *Condamnation, Lanceur de Sorts (Domaine de la Vie), Protection*. (Salzenmund 59 l.87)
- **Compétences** : Divertissement (Prophétie) 71, Focalisation 60, Intuition 55, Charme 47. (Salzenmund 59 l.89)
- **Talents** : *Détection d'artefact, Menaçant, Sixième sens*. (Salzenmund 59 l.91)
- **Sorts** : *Forêt d'épines*. (Salzenmund 59 l.93)
- ***Condamnation*** : il est *Béni (Morr)* et prononce le Miracle *Condamné*, sur sa Force Mentale. (Salzenmund 59 l.95)

#### Esprits des bois › Un esprit pour compagnon

**Un esprit peut suivre un lanceur de sorts qui lui a rendu un grand service, ou qui lui plaît.** Il compte comme un employé. (Salzenmund 59 l.99)

1. **Nourris-le de magie chaque jour**, comme un sort de NI 3. (Salzenmund 59 l.99)
2. **Si tu échoues**, il n'est qu'une lueur de bougie pour la journée. (Salzenmund 59 l.99)
3. **Après trois jours d'échec de suite**, il te quitte. (Salzenmund 59 l.99)

#### Objets animés › Une enseigne ou une statue prend vie

**Prends le profil de la créature représentée**, et change ceci : (EERC 027 l.17)

- **Intelligence, Force Mentale, Sociabilité** : 0. (EERC 027 l.17)
- **Traits en plus** : *Corruption (Mineure), Fabriqué, Immunité (Critiques), Immunité Psychologique, Instable*. (EERC 027 l.17)
- **Statue** : *Armure 3* en métal, *Armure 4* en pierre. (EERC 027 l.17)

### Preuves

> « The following templates are applied to the base characteristics above to create different forms of Spites. » — Salzenmund 59 l.29

> « The Spite uses its Willpower for Dooming, not the *Invoke* Talent. » — Salzenmund 59 l.95

> « An attendant Spite is treated as a Hireling, as per the rules in **WFRP** page 309. » — Salzenmund 59 l.99

> « Leur profil est le même que celui de la créature d'origine, avec les modifications suivantes : **Caractéristiques :** Intelligence, Force Mentale et Sociabilité sont toutes de 0. » — EERC 027 l.15

Le Malicieux et le Désespoir portent des Compétences imprimées sous leur Caractéristique : Focalisation 56 et 60 pour une Force Mentale de 73, Charme 47 pour une Sociabilité de 51 (Salzenmund 59 l.55, Salzenmund 59 l.89).

**Implémente :** [État calculé](../implemente.generated.md#4ebestiairegabarits-d-esprits-des-bois-et-d-objets-animes-salzenmund-eerc)

## Où vivent les morts sans repos (LDB, LRC, ADE I, EERC, EW, TNP)

**Source RAW** : `LDB 56 l.24`, `LRC 079 l.58`, `ADE I 05 l.166`, `ADE I 05 l.454-460`, `EERC 115 l.25-27`, `EW 05 l.31`, `TNP 03 l.9`, `TNP 04 l.43`

Les livres situent ces morts-vivants au Reikland ; aucun ne chiffre leur nombre.

- **Helspire**, au-dessus du Défilé de la Hache :

> « Alors l'Helspire se révèle être une citadelle de morts sans repos et de chevaliers squelettes, parcourant la montagne, terrorisant à la fois les Reiklanders et les Bretonniens. » — `LDB 56 l.24`

- **Fort du Sang**, dans les Montagnes Grises :

> « Que ce nid de nécromanciens soit resté si longtemps à nos frontières sans réponse est une honte » — `LRC 079 l.58`

> « Le roi Zaladrin assiège le Fort du Sang et tue le Chevalier de Sang à la tête des morts-vivants. » — `ADE I 05 l.166`

- **Tertre de Krell**, sur les flancs du Frugelhorn (`ADE I 05 l.454-460`) :

> « La dépouille mort-vivante de Krell fut placée dans une tombe restaurée, protégée par la magie et scellée par des prêtres de Morr et Verena. » — `ADE I 05 l.458`

> « Ses restes furent rapportés au tertre dans lequel Sigmar l'avait enterré, et ses défenses magiques furent renforcées. » — `EERC 115 l.27`

- **Furdienst**, marais des deux rives du Reik entre Carroburg et les Plaines d'Altdorf :

> « Gastwirt warns that the Furdienst is haunted by Bog Mummies, long-dead creatures animated by pooling dark magic, who are utterly inimical to the living. » — `EW 05 l.31`

- **La Parade nocturne**, bande errante du Vorbergland, vue vers Amchensee (`TNP 04 l.43`) :

> « Setting out from the Grey Mountains when both moons shine as crescents, he leads his charges through the Vorbergland, calling the dead to him wherever they go. » — `TNP 03 l.9`

**Voir aussi** : [Gabarits de morts-vivants et du Chaos (TNP, WBM)](#gabarits-de-morts-vivants-et-du-chaos-tnp-wbm).

**Implémente :** [État calculé](../implemente.generated.md#4ebestiaireou-vivent-les-morts-sans-repos-ldb-lrc-ade-i-eerc-ew-tnp)

## Bilan de fidélité

### Système couvert

| Topic | Source | État |
|---|---|---|
| Introduction bestiaire | `LDB 76 l.4-19` | ✅ verbatim cité |
| Localisation créatures non humaines | `LDB 76 l.22-45` | ✅ tables verbatim |
| Traits Standard | `LDB 76 l.31-35` | ✅ liste verbatim |
| Structure du profil | `LDB 76 l.44-46` | ✅ |
| Traits Facultatifs | `LDB 76 l.45` + spawn.ts | ✅ |
| 7 catégories de Taille | `LDB 85 l.343-344` | ✅ table verbatim |
| Blessures par Taille | `LDB 85 l.391-406` | ✅ table verbatim |
| Utiliser les Tailles | `LDB 85 l.339-340` | ✅ verbatim |
| Mods Taille en combat | `LDB 85 l.357-387` | ✅ |
| Caractéristiques aléatoires | `LDB 77 l.108` | ✅ implémenté (`variationAleatoire` : `randomizeChars`, `variationDEspece`) |
| PNJ de carrière | `EDO 11 l.17-21` | ✅ implémenté (`porterAuParcours`, arbitrages #773) |
| L'argent des PNJ | `EDO 11 l.42-46` | ✅ implémenté (`argentDuPnj`, `richesseAuxFaces`), arbitrage du 2026-11-08 |
| Sorts d'un PNJ lanceur de sorts | `LDB 10 l.625`, `l.706-714`, `EDOC 13 l.262` | ✅ implémenté (`sortsDuPnj`, arbitrage #3715) |
| Index Traits — déclenchement | `LDB 85 l.83-455` | ✅ tableau de synthèse |

### Catalogue créatures — flagué

Les chapitres `LDB 77-83`, `ZI`, `EDO`, `MSR/MSRC`, `PDT`, `NADJ`, `ADE I/II` constituent le catalogue des statblocs individuels. Non transcrits ici (→ catalogue séparé).

### Refs code confirmées

- `src/engine/size.ts` — `LDB 85 l.343-406` (7 catégories, Blessures, mods combat).
- `src/noyau/monde/spawn.ts` — `LDB 76 l.45` (Facultatifs), `LDB 77 l.108` (carac. aléatoires).
- `src/engine/pnjDeCarriere.ts` — `EDO 11 l.17-21` (PNJ de carrière : +5 par Niveau, Talents, dotations de la carrière actuelle), `EDO 11 l.42-46` (son argent, `argentDuPnj`).
- `src/engine/sortsDuPnj.ts` — `LDB 10 l.625`, `l.706-714`, `EDOC 13 l.262` (sorts d'un PNJ : choix de l'auteur, quotas de Magie mineure, Invocation et Magie du Chaos).
- `src/engine/creatureAttacks.ts` — `LDB 85 traits` (grantsManeuvers par id).
- `src/engine/creatureEquip.ts` — `LDB 85 l.405` (Tentacules, compte/attaques gratuites).
- `src/engine/combat.ts` — `LDB 85 l.253` (Nuée : ignore les règles de Taille), `l.360-362` (Atouts, multiplicateur de Dégâts, Frappe Mortelle par Taille), `l.366` (+10 au plus petit), `l.387` (Piétinement).
- `src/noyau/combatFlow.ts` — `LDB 85 l.373-374` (désengagement gratuit, `startDisengage`), `LDB 85 l.386-387` (Piétinement, `armeDeLaGratuite`), `LDB 85 l.253`, `l.370` (pénalité de Parade, hors Nuée, `defenseEnv`).
- `src/engine/psychology.ts` l.119-130 — `LDB 85 l.382-383` (Peur/Terreur par Taille).
- `src/noyau/aim-bigger.test.ts` — `LDB 76 l.40` (localisation gratuite ≥ 2 cat).

### Écarts ou points à vérifier

- La règle **Piétinement** « utilise la Compétence Corps à corps (Bagarre) » (`LDB 85 l.387`) : vérifier que le code utilise bien cette Compétence (pas Corps à corps base générique).
- La règle **Nuée** (`LDB 85 l.252-258`) est synthétisée dans `combat.md` — ce fichier ne la re-transcrit pas (renvoi).
- **Chapitres chamaniques / sorts de créatures** (Lanceur de Sorts, Béni, Miracles) : règle dans `magie.md` / `religion.md`, pas ici.
- La règle d'**Animosité** (LDB 85 l.25 → LDB 21 l.X) est dans `psychologie.md`.

---

## Quand les peaux-vertes se disputent — TT 03

**Source :** TT 03 l.55-70

### Règle

#### Se quereller › Les pousser à se battre entre eux

**Refuse-leur un vrai combat, monte-les les uns contre les autres, ou montre que l'un d'eux complote.** Leur chef fait un Test de Commandement Intermédiaire (+0). Raté, lance ici : (TT 03 l.55)

| 1d10 | Résultat |
|---|---|
| 1–2 | Des insultes, sans plus |
| 3–5 | Deux d'entre eux se battent aux poings, les autres regardent |
| 6–7 | 1d10 s'acharnent sur le plus faible |
| 8 | Le chef en prend un pour responsable et l'attaque à l'arme |
| 9 | Deux camps se forment et se séparent |
| 10 | 1d10+1 se battent à l'arme |

(TT 03 l.65-70)

**Pour arrêter la violence**, le chef refait ce Test à chaque Round. −2 DR s'il y a un Hobgobelin dans le groupe. (TT 03 l.59)

**Rien ne se passe** devant un danger évident, devant quelqu'un qu'ils *haïssent* ou qui leur fait *Peur*, ou sous les ordres d'un Orque noir. (TT 03 l.57)

### Preuves

> « Opponents of Orcs and Goblins can use this tendency against them, by denying them a straight fight, setting them against each other, or presenting evidence (real or fabricated) that some members plan to undermine or attack others. If Characters contrive a situation in which a group of Orcs and Goblins might squabble, have the leader of the group make a **Challenging (+0) Leadership** Test. If the test is failed, roll on the table below. » — TT 03 l.55

> « This tactic does not work in situations where there is a clear and present danger to the Orcs and Goblins, if a Character who the Orcs and Goblins suffer *Hatred* against, or who subjects them to *Fear* or *Terror,* is in the vicinity, or if the Orcs and Goblins are being led by a Black Orc. » — TT 03 l.57

> « The leader of a group may make further Leadership Tests each Round to stop the violence. These tests suffer from a –2 SL penalty if the group includes a Hobgoblin. » — TT 03 l.59

| **D10** | **Result** | TT 03 l.63 |
|---|---|---|
| 1–2 | **Jibes.** The Orcs and Goblins sneer and jeer at one another, but only feelings are hurt. | TT 03 l.65 |
| 3–5 | **Brawl.** Two members of the group attack one another with fists. Other members of the group gather around to spectate. | TT 03 l.66 |
| 6–7 | **Bullying.** 1d10 members of the group begin to beat up their weakest member. | TT 03 l.67 |
| 8 | **Scapegoat.** The leader of the group reestablishes order by blaming a subordinate and attacking them with weapons. | TT 03 l.68 |
| 9 | **Mutiny.** The group splits in two mutually resentful factions who go their separate ways. | TT 03 l.69 |
| 10 | **Fight.** 1d10+1 members of the group attack each other with weapons. | TT 03 l.70 |

---

## Gabarits d'Orques et de Gobelins — TT 03

**Source :** TT 03 l.110, TT 03 l.220, TT 03 l.276, TT 03 l.302-304, TT 03 l.338-343, TT 03 l.365-487, TT 03 l.531-561, TT 09 l.40-52

### Règle

#### Gabarits de peaux-vertes › Appliquer un gabarit

1. **Choisis une créature et un gabarit**, et ajoute ses bonus au profil. (TT 03 l.340, TT 03 l.341)
2. **Refais le total des Blessures.** (TT 03 l.342)
3. **S'il a une monture**, 15 de plus en Chevaucher. (TT 03 l.343)

#### Gabarits de peaux-vertes › Qui prend quoi

- **Orque noir** : pas de tirailleur ni de chaman. (TT 03 l.220)
- **Gnoblar** : pas de seigneur de guerre ni de chaman. (TT 03 l.110)
- **Snotling** : soldat ou tirailleur seulement, avec des armes de lancer pour tout équipement. (TT 03 l.276)
- **Chaman et seigneur chaman** : retire le Trait *Armure*. (TT 03 l.487)
- **Orque sauvage** : un bouclier pour toute armure, et ses peintures valent *Protection 10*. (TT 03 l.447)
- **Ogre** : le chef est un Cogneur, le seigneur de guerre un Tyran, l'élite un Tripes-de-fer. (TT 09 l.46, TT 09 l.52)
- **Équipement d'un Ogre** : un gant de fer au lieu du bouclier, qui compte comme une targe. (TT 09 l.42)
- **Chasseur ogre** : un tirailleur, avec Projectiles (Lancer) et trois javelots. (TT 09 l.44)
- **Boucher et maître massacreur** : le chaman et le seigneur chaman, avec la Magie de la Gueule. **Ventre-Feu** : un chaman du Domaine du Feu. (TT 09 l.48)
- **Ogre qui lance des sorts** : échange les bonus d'Intelligence et d'Endurance du gabarit. (TT 09 l.50)

#### Gabarits de peaux-vertes › Soldat

- **En plus** : 5 en Capacité de Combat, Force, Endurance, Force Mentale. 10 en Initiative. (TT 03 l.369)
- **Compétences, en plus** : 10 en Calme, Esquive, Corps à corps (Base ou Armes d'hast). (TT 03 l.371)
- **Talents** : *Combat instinctif, Déterminé*. (TT 03 l.373)
- **Équipement** : arme simple, lance, bouclier, armure de cuir. (TT 03 l.375)

#### Gabarits de peaux-vertes › Tirailleur

- **En plus** : 5 en Capacité de Tir et en Force Mentale. 10 en Initiative et en Agilité. (TT 03 l.385)
- **Compétences, en plus** : 10 en Esquive, Perception, Projectiles (Arc, Fronde ou Lancer), Discrétion (Rurale ou Souterraine). (TT 03 l.387)
- **Talents** : *Tir précis, Fuite !*. (TT 03 l.389)
- **Équipement** : arc, arc court ou fronde avec 12 tirs, ou armes de lancer. Arme simple. (TT 03 l.391)

#### Gabarits de peaux-vertes › Élite

- **En plus** : 10 en Capacité de Combat, Force, Endurance, Agilité. 15 en Force Mentale. 20 en Initiative. (TT 03 l.401)
- **Compétences, en plus** : 15 en Calme et en Esquive. 10 en Intimidation, 5 en Commandement. 20 en Corps à corps (Base, Armes d'hast ou À deux mains). (TT 03 l.403)
- **Talents** : *Vigilance, Combat instinctif, Déterminé*. (TT 03 l.405)
- **Équipement** : arme d'hast ou à deux mains, arme simple, bouclier, mailles. (TT 03 l.407)

#### Gabarits de peaux-vertes › Chef

- **En plus** : 25 en Capacité de Combat, Initiative, Force Mentale. 20 en Agilité. 15 en Force et en Endurance. 10 en Capacité de Tir, Intelligence, Sociabilité. (TT 03 l.417)
- **Compétences, en plus** : 15 en Calme, Esquive, Intimidation, Intuition, Commandement, Corps à corps (deux au choix). 10 en Savoir (Guerre) et en Perception. (TT 03 l.419)
- **Talents** : *Vigilance, Combat instinctif, Assaut féroce, Exaltant, Déterminé, Seigneur de guerre*. (TT 03 l.421)
- **Équipement** : celui de l'élite, ou des plates. Au choix, un arc et 12 flèches, avec 10 en Projectiles (Arc). (TT 03 l.423, TT 03 l.425)

#### Gabarits de peaux-vertes › Seigneur de guerre

- **En plus** : 35 en Capacité de Combat et en Force Mentale. 30 en Endurance et en Initiative. 25 en Force et en Agilité. 15 en Intelligence et en Sociabilité. 10 en Capacité de Tir. (TT 03 l.435)
- **Compétences, en plus** : 30 en Commandement. 25 en Calme, Intimidation, Intuition. 20 en Savoir (Guerre), Corps à corps (deux au choix), Perception. 15 en Esquive. (TT 03 l.437)
- **Talents** : ceux du chef, avec *Chanceux* et *Inébranlable*. (TT 03 l.439)
- **Équipement** : celui du chef. L'arc va avec 15 en Projectiles (Arc). (TT 03 l.441, TT 03 l.443)

#### Gabarits de peaux-vertes › Chaman

- **En plus** : 15 en Initiative, Intelligence, Force Mentale. 10 en Dextérité. 5 en Endurance. (TT 03 l.457)
- **Compétences, en plus** : 20 en Perception. 15 en Calme et en Intuition. 10 en Esquive, Divertissement (Narration), Langue (Magick), Savoir (Magie), Corps à corps (Base ou Armes d'hast). 5 en Focalisation. (TT 03 l.459)
- **Talents** : *Magie des Arcanes, Magie mineure, Seconde vue*. (TT 03 l.461)
- **Sorts** : 3 mineurs et 3 de son Domaine au plus. (TT 03 l.465)

#### Gabarits de peaux-vertes › Seigneur chaman

- **En plus** : 35 en Intelligence. 30 en Force Mentale. 20 en Initiative et en Dextérité. 15 en Endurance et en Agilité. 10 en Capacité de Combat et en Sociabilité. 5 en Force. (TT 03 l.475)
- **Compétences, en plus** : 30 en Intuition et en Perception. 25 en Calme, Divertissement (Narration), Langue (Magick). 20 en Focalisation, Esquive, Savoir (Magie). 15 en Commandement. 10 en Savoir (Théologie), Corps à corps (Base ou Armes d'hast). (TT 03 l.477)
- **Talents** : ceux du chaman, avec *Harmonisation aethyrique, Diction instinctive 2, Chanceux, Perception de la magie, Menaçant, Sixième sens*. (TT 03 l.479)
- **Sorts** : 6 mineurs et 9 de son Domaine au plus. (TT 03 l.483)

#### Gabarits de peaux-vertes › Leurs montures

| Cavalier | Monture |
|---|---|
| **Orque, Orque sauvage** | Sanglier de guerre |
| **Orque noir**, chef ou seigneur de guerre | Sanglier de guerre |
| **Gobelin, Hobgobelin** | Loup géant |
| **Gobelin des forêts** | Araignée géante |
| **Gobelin de la nuit**, soldat ou élite | Squig sauteur |
| **Gobelin de la nuit**, chef, seigneur ou chaman | Squig géant |
| **Ogre**, élite ou chef | Crocs-de-givre |

(TT 03 l.537, TT 03 l.541, TT 03 l.545, TT 03 l.549, TT 03 l.553, TT 03 l.557, TT 03 l.561)

### Preuves

> « Gnoblars do not tend to manifest much in the way of individual talent, and have no ability to employ Waaagh! magic. A Gnoblar may not make use of the Warlord, Shaman, or Shaman Lord templates. » — TT 03 l.110

> « Black Orcs typically fight as blocks of heavy infantry. They may take the Soldier or Elite template but may not be Skirmishers. Black Orc Shamans are unheard of, as they embody Gork and Mork in their martial discipline and do not manifest magical abilities. They may take the Chief or Warlord template. » — TT 03 l.220

> « Snotlings rarely manifest much in the way of potential. They do not craft their own weapons or armour, and no Orc or Goblin would waste time making military equipment for them or teaching them basic drill or discipline. A peculiarly talented Snotling may take the Skirmisher or Soldier template, but the only equipment they would benefit from would be throwing weapons such as knives, rocks, or javelins. » — TT 03 l.276

> « A caste of Ogres known as Butchers play a similar role as Shamans or Priests. They practice a debased form of magic incorporating the consumption of particular food and invoking the Great Maw. This magical lore is covered on page 82, though additional information can be found in **Archives of the Empire Volume 2**. Another caste of Ogre spellcasters are known as Firebellies, who derive their powers through the worship of a volcano known as the Fire Mouth, which the Ogres believe imbues a supplicant with magical power provided they survive an ordeal involving the consumption of molten lava. Firebellies can be made using the Shaman template and have access to spells from the Lore of Fire. Note that Ogres use Toughness rather than Intelligence for the basis of casting spells. » — TT 03 l.302

> « Ogre leaders are known as Bruisers and their overlords as Tyrants, and can be represented by the Chief and Warlord templates respectively. » — TT 03 l.304

> « Ogres do not use shields, however they may take Ironfists instead. Rules for Ironfists can be found in **Archives of the Empire Volume 2**. They can be counted as Bucklers. » — TT 09 l.42

> « Ogre Hunters live alongside Ogre communities. They can be made using the Skirmisher Template. However they have *Ranged (Throwing)* and three javelins rather than a bow or a sling. » — TT 09 l.44

> « Ogre spellcasters use Toughness rather than Intelligence for the purpose of determining their Language (Magick) Skill, so swap the bonus for Intelligence with that of the bonus for Toughness when using a template to make an Ogre Butcher or Firebelly. » — TT 09 l.50

> « To use a template, abide by the following process: » — TT 03 l.338

> « Choose a basic creature. » — TT 03 l.340

> « Choose a template to apply to the creature, adding new Skills, Talents, Traits, and Trappings as appropriate. » — TT 03 l.341

> « Recalculate Wounds, as Strength, Toughness, and Willpower may well have improved. » — TT 03 l.342

> « Select a mount from page 19 if required. Add Ride (Any) +15 to the Skills of Characters with a mount. » — TT 03 l.343

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 03 l.367 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| +5 |  | +5 | +5 | +10 |  |  |  | +5 | TT 03 l.369 |

> « **Skills:** Cool +10, Dodge +10, Melee (Basic or Polearm) +10 » — TT 03 l.371

> « **Talents:** Combat Reflexes, Resolute » — TT 03 l.373

> « **Trappings:** Hand Weapon, Leather Armour, Shield, Spear » — TT 03 l.375

> « Lightly armed warriors practiced in sneak attacks, harassing enemies with missiles, and keeping lookout. » — TT 03 l.379

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 03 l.383 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| +5 |  |  | +10 | +10 |  |  | +5 | TT 03 l.385 |

> « **Skills:** Dodge +10, Perception +10, Ranged (Bow, Sling, or Throwing) +10, Stealth (Rural or Underground) +10 » — TT 03 l.387

> « **Talents:** Accurate Shot, Flee! » — TT 03 l.389

> « **Trappings:** Bow, Short Bow, or Sling with ammunition for 12 shots, or Throwing Weapons, Hand Weapon » — TT 03 l.391

> « Warbands often include small coteries of elite warriors who guard important individuals or lead less-experienced warriors. Orc elites are commonly termed 'Big 'Uns'. » — TT 03 l.395

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 03 l.399 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| +10 |  | +10 | +10 | +20 | +10 |  |  | +15 | TT 03 l.401 |

> « **Skills:** Cool +15, Dodge +15, Intimidate +10, Leadership +5, Melee (Basic, Polearm, or Two-Handed) +20 » — TT 03 l.403

> « **Talents:** Combat Aware, Combat Reflexes, Resolute » — TT 03 l.405

> « **Trappings:** Choice of appropriate Polearm or Two-Handed Weapon, Hand Weapon, Mail Armour, Shield » — TT 03 l.407

> « A Chief may lead a small warband or be subordinate to the warlord in a larger one. They are experienced warriors who rule mostly by their intimidating reputation. » — TT 03 l.411

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 03 l.415 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| +25 | +10 | +15 | +15 | +25 | +20 |  | +10 | +25 | +10 | TT 03 l.417 |

> « **Skills:** Cool +15, Dodge +15, Intimidate +15, Intuition +15, Leadership +15, Lore (Warfare) +10, Melee (any two) +15, Perception +10 » — TT 03 l.419

Talents: Combat Aware, Combat Reflexes, Furious Assault, Inspiring, Resolute, Warleader : `TT 03 l.421`.

Trappings: Choice of appropriate Polearm or Two-Handed Weapon, Hand Weapon, Mail or Leather and Mail or Plate Armour, Shield : `TT 03 l.423`.

> « **Options:** A Chief may take a Bow and 12 Arrows. If they do, they can also take the Ranged (Bow) +10 Skill » — TT 03 l.425

> « The Warlord may rule over a single tribe in a particular vicinity or may command a coalition of allied or vassalised bands over a wider region. » — TT 03 l.429

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 03 l.433 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| +35 | +10 | +25 | +30 | +30 | +25 |  | +15 | +35 | +15 | TT 03 l.435 |

> « **Skills:** Cool +25, Dodge +15, Intimidate +25, Intuition +25, Leadership +30, Lore (Warfare) +20, Melee (any two) +20, Perception +20 » — TT 03 l.437

> « **Talents:** Combat Aware, Combat Reflexes, Furious Assault, Inspiring, Luck, Resolute, Unshakable, Warleader » — TT 03 l.439

Trappings: Choice of appropriate Polearm or Two-Handed Weapon, Hand Weapon, Mail or Leather and Mail or Plate Armour, Shield : `TT 03 l.441`.

> « **Options:** A Warlord may take a Bow and 12 Arrows. If they do, they can also take the Ranged (Bow) +15 Skill. » — TT 03 l.443

> « Under normal circumstances, a Savage Orc will use no armour other than a Shield. They do retain their enchanted warpaint and benefit from the corresponding *Ward 10* Creature Trait. » — TT 03 l.447

> « Petty magicians and mystics, a Shaman acts as the spiritual advisor of the warband, guiding their chiefs and assisting in warfare with their crude but powerful spells. » — TT 03 l.451

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 03 l.455 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| +5 | +15 |  | +10 | +15 | +15 | TT 03 l.457 |

> « **Skills:** Channelling +5, Cool +15, Dodge +10, Entertain (Storytelling) +10, Intuition +15, Language (Magick) +10, Lore (Magic) +10, Melee (Basic or Polearm) +10, Perception +20 » — TT 03 l.459

> « **Talents:** Arcane Magic, Petty Magic, Second Sight » — TT 03 l.461

Trappings: Hand Weapon, Ritual Dress incorporating many ingredients and fetishes, Staff : `TT 03 l.463`.

> « **Spells:** Choose up to 3 spells from the Petty Magic list and up to 3 from a suitable magical lore. » — TT 03 l.465

> « Few Shamans weather the trials of casting untrained magic for long, but Shaman Lords are mighty and intuitive spellcasters and may lead in place of a Warlord. » — TT 03 l.469

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 03 l.473 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| +10 |  | +5 | +15 | +20 | +15 | +20 | +35 | +30 | +10 | TT 03 l.475 |

> « **Skills:** Channelling +20, Cool +25, Dodge +20, Entertain (Storytelling) +25, Intuition +30, Language (Magick) +25, Leadership +15, Lore (Magic) +20, Lore (Theology) +10, Melee (Basic or Polearm) +10, Perception +30 » — TT 03 l.477

> « **Talents:** Aethyric Attunement, Arcane Magic, Instinctive Diction 2, Luck, Magical Sense, Menacing, Petty Magic, Second Sight, Sixth Sense » — TT 03 l.479

Trappings: Hand Weapon, Ritual Dress incorporating many ingredients and fetishes, Staff : `TT 03 l.481`.

> « **Spells:** Choose up to 6 spells from the Petty Magic list and up to 9 from a suitable magical lore. » — TT 03 l.483

> « For the most part, Shamans have the same problems with armour that Wizards do. When using the templates to create a Shaman, remove the *Armour* Trait from the basic creature. » — TT 03 l.487

> « The mounts used by Orcs and Goblins and similar creatures are as varied as Orcs and Goblins themselves, and usually suited to the environment within which the tribe spends most of its time. Plains-dwelling Common Goblins and Hobgoblins prefer fleet-footed wolves, whilst the Forest Goblins tend to capture and raise various breeds of Giant Spider as mounts, and Night Goblins may be able to train and capture bouncing Squigs. » — TT 03 l.531

> « Orcs prefer to ride the War Boar, a mount as tough, intractable, and belligerent as they are. Ogre cavalry ride upon the Mournfang, a hulking carnivore with massive protruding tusks that can be found throughout the Mountains of Mourn. » — TT 03 l.533

> « Any Orc or Savage Orc may take a War Boar as a mount. » — TT 03 l.537

> « Black Orcs usually fight as heavy infantry but a Black Orc Chief or Warlord may take a War Boar as a mount. » — TT 03 l.541

> « Any Common Goblin may take a Giant Wolf as a mount. » — TT 03 l.545

> « Any Forest Goblin may take a Giant Spider as a mount. » — TT 03 l.549

> « Night Goblin Soldiers and Elites may take a Hopping Squig as a mount. Night Goblin Chiefs, Warlords, Shamans, and Shaman Lords may take a Giant Squig as a mount. Even larger Squigs are occasionally used as war beasts by Night Goblins, though such creatures are rare and difficult to handle. » — TT 03 l.553

> « Any Hobgoblin may take a Giant Wolf as a mount. » — TT 03 l.557

> « Any Ogre Elite or Chief may take a Mournfang as a mount. » — TT 03 l.561

---

## Gabarits de trolls — TT 10

**Source :** TT 10 l.99-227

### Règle

#### Gabarits de trolls › Appliquer un gabarit

**Un seul type** : troll de pierre, des rivières, du Chaos ou de bile. (TT 10 l.99)

**Puis ce que tu veux parmi** : vieux, affamé, massif. La sorcière troll part d'un troll des rivières. (TT 10 l.106, TT 10 l.111)

#### Gabarits de trolls › Types

- **De pierre** : 5 de plus en Endurance, 10 de plus en Escalade. *Armure 3, Résistance à la Magie 2, Vision nocturne*. Talents *Nomade, Bon marcheur (Terrain rocheux)*. (TT 10 l.121, TT 10 l.123, TT 10 l.125, TT 10 l.127)
- **Des rivières** : 5 de plus en Initiative. *Amphibie, Perturbant, Vision nocturne, Furtif, Limicole*. (TT 10 l.137, TT 10 l.139)
- **Du Chaos** : 10 de plus en Capacité de Combat et en Force Mentale, 5 de plus en Force et en Initiative. *Corruption (Mineure)*, et 2 jets sur la table des mutations physiques. Son vomi expose à une Corruption Modérée. (TT 10 l.149, TT 10 l.151, TT 10 l.153)
- **De bile** : 10 de plus en Endurance et en Force Mentale, 5 de plus en Initiative, 10 de moins en Capacité de Combat. *Sang corrosif, Corruption (Modérée), Maladie (Flux Sanglant), Perturbant*. Il ne régénère que la moitié de 1d10, et son vomi suit le sort *Flot de corruption*. (TT 10 l.163, TT 10 l.165, TT 10 l.167, TT 10 l.169)

#### Gabarits de trolls › Vieux, affamé, massif, sorcière

- **Vieux** : 10 de plus en Capacité de Combat, Force, Endurance, 5 de plus en Force Mentale, 5 de moins en Initiative, 1 de moins en Mouvement. *Énorme, Insensible à la douleur, Vision nocturne*. *Furtif* tant qu'il ne bouge pas et n'agit pas. Talent *Bon marcheur* sur son terrain. (TT 10 l.179, TT 10 l.181, TT 10 l.183)
- **Affamé** : 10 de plus en Capacité de Combat et en Initiative, 5 de plus en Agilité, 1 de plus en Mouvement, 5 de moins en Intelligence et 10 de moins en Force Mentale. *Frénésie, Affamé*. Un repas de Taille Moyenne pris en paix met fin au gabarit. Sans rien manger pendant 24 heures, il souffre de la Faim. (TT 10 l.193, TT 10 l.195)
- **Massif** : 5 de plus en Force et en Endurance, 3 de moins en Initiative, 5 de moins en Agilité, 1 de moins en Mouvement. *Énorme, Insensible à la douleur*. (TT 10 l.205, TT 10 l.207)
- **Sorcière** : 10 de plus en Force et en Endurance, 5 de plus en Initiative, 30 de plus en Intelligence, 20 de plus en Force Mentale. *Énorme, Souffle 10 (Poison)*. 20 de plus en Focalisation (Shyish) et en Langue (Magick), Domaine de la Mort. Talents *Harmonisation aethyrique, Baratiner, Diction instinctive, Perception de la magie, Seconde vue, Mage de guerre*. Dans l'eau, elle n'est plus *Stupide*. (TT 10 l.221, TT 10 l.223, TT 10 l.225, TT 10 l.227)

### Preuves

> « In order to create a unique Troll, a GM must first decide what type it is. There are Type Templates for four types of Troll, and only one of these templates can be applied. » — TT 10 l.99

Stone Troll : `TT 10 l.101`.

River Troll : `TT 10 l.102`.

Chaos Troll : `TT 10 l.103`.

Bile Troll : `TT 10 l.104`.

> « There are then four types of Character Template that can be applied to a Troll. These can either be applied singly, or in combination. A Troll may therefore end up with 5 templates applied, provided it meets the required criteria. » — TT 10 l.106

Old Troll : `TT 10 l.108`.

Hungry Troll : `TT 10 l.109`.

Hulking Troll : `TT 10 l.110`.

> « Troll Hag (may only apply if the River Troll Template has been applied first) » — TT 10 l.111

> « Stone Trolls live in mountainous areas. In times of privation, they eat the stone itself and have absorbed its qualities. They have tough, rock-like hides and display a degree of resistance to magic. » — TT 10 l.115

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 10 l.119 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|

> « **Traits:** Armour 3, Magic Resistance 2, Night Vision » — TT 10 l.123

Skills: Climb +10 : `TT 10 l.125`.

Talents: Rover, Strider (Rocky) : `TT 10 l.127`.

> « River Trolls lurk in stagnant swamps and overgrown river banks. To their rank body odour is added the fetid stink of a river bottom. The reeking stench is enough to overcome the hardiest constitutions. » — TT 10 l.131

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 10 l.135 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|

> « **Traits:** Amphibious, Distracting, Night Vision, Stealthy, Swamp-strider » — TT 10 l.139

> « Chaos Trolls are larger and more vicious than other types of Troll, and always bear signs of mutation. » — TT 10 l.143

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 10 l.147 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| +10 |  | +5 |  | +5 |  |  |  | +10 | TT 10 l.149 |

> « **Traits:** Corruption (Minor) » — TT 10 l.151

> « **Dark Gods' Blessings:** Roll twice on the Physical Corruption Table (**WFRP** page 184, or the Khorne Column of **Enemy in Shadows Companion** page 66). **Corrupting Vomit:** A Chaos Troll's vomit corrodes not just the body, but the soul. Those hit risk exposure to Corruption (Moderate). » — TT 10 l.153

> « Bile Trolls are the descendants of a Troll horde which challenged a Champion of Nurgle. After feeding on their enemies' corpses, the Bile Trolls were cursed to a painwracked existence, infested with virulent disease. » — TT 10 l.157

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 10 l.161 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| -10 |  |  | +10 | +5 |  |  |  | +10 | TT 10 l.163 |

> « **Traits:** Corrosive Blood, Corruption (Moderate), Disease (The Bloody Flux), Distracting » — TT 10 l.165

> « **Rotten Regeneration:** A Bile Troll’s *Regeneration* provides 1d10 Wounds divided by 2, rounded down. » — TT 10 l.167

> « **Bileful Vomit:** A Bile Troll’s Vomit attack follows the rules for the Lore of Nurgle spell *Stream of Corruption* (**WFRP** page 257). » — TT 10 l.169

> « As Trolls get older, they grow in size but their thoughts slow down. The earth grows up around them, until one might not even notice they were there. » — TT 10 l.173

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 10 l.177 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| -1 | +10 |  | +10 | +10 | -5 |  |  |  | +5 | TT 10 l.179 |

> « **Traits:** Night Vision, Painless, Size (Enormous) **That's No Mound:** It can be difficult to tell where earth ends and monster begins. As long as the Old Troll has not moved or taken an Action, it possesses the *Stealthy* Trait. » — TT 10 l.181

> « **Talents:** Strider (Home Terrain) » — TT 10 l.183

> « A hungry Troll is driven into a pained, berserk frenzy. These Trolls move with incredible speed, the smell of blood driving them into horrendous feeding frenzies. » — TT 10 l.187

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 10 l.191 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| +1 | +10 |  |  |  | +10 | +5 |  | -5 | -10 | TT 10 l.193 |

> « **Traits:** Frenzy, Hungry **Sated:** Should the Troll be provided with a meal of a creature of Size Average or larger, and is allowed to consume it in peace, this template no longer applies. **Starving:** A Hungry Troll is close to starving, and if it does not eat within 24 hours, it will begin to suffer from Starvation (**WFRP**, page 181). » — TT 10 l.195

> « Abundance of food, or conducive environmental conditions, can cause some Trolls to grow to a prodigious size. Such Trolls tend to grow complacent and sluggish. » — TT 10 l.199

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 10 l.203 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| -1 |  |  | +5 | +5 | -3 | -5 | TT 10 l.205 |

> « **Traits:** Painless, Size (Enormous) » — TT 10 l.207

> « Giant River Troll Hags are hateful and bitter creatures, far larger and more dangerous than their common kin and able to shape the Winds of Magic. They prey upon anything foolish to enter the brackish waters in which they dwell and are often used as warnings to teach children not to wander into swamps or close to riverbanks. Troll Hags savour the flesh of Human children over that of any other creature. » — TT 10 l.211

> « The sight of a Giant River Troll Hag shambling from the water in pursuit of her prey is truly terrifying. Her massive bulk glistens with stinking swamp slime as she hefts a huge, crudely wrought net stuffed with entrapped food. Like other Trolls, Troll Hags have a voracious appetite and will eat anything. All manner of things can be found in their nets, including writhing bog-octopi, recently captured soldiers, gleaming treasures hauled from the deeps, and other fermented morsels. » — TT 10 l.213

> « Orcs sometimes lure Troll Hags from their lairs, using live Goblins on the ends of long fishing lines as bait to draw them forth. With their bellies full, the Troll Hag can be convinced to join an Orc horde onto the field of battle, their fearsome nature, massive strength, and their ability to cast hexes and curses upon their foes making them terrible enemies indeed. » — TT 10 l.215

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 10 l.219 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| +10 | +10 | +5 |  |  | +30 | +20 | TT 10 l.221 |

> « **Traits:** Breath +10 (Poison), Size (Enormous) » — TT 10 l.223

> « **Skills:** Channelling (Shyish) +20, Language (Magick) +20. » — TT 10 l.225

> « **Talents:** Aethyric Attunement, Arcane Magic (Lore of Death), Blather, Instinctive Diction, Magical Sense, Second Sight, War Wizard **Water Wise:** Whilst it is within a body of water, a River Troll Hag does not suffer from the *Stupid* Trait. **Petty Magic Spells:** Bearings, Careful Step, Drain, Marsh Lights **Arcane Spells:** Terrifying, Ward **Lore of Death Spells:** Caress of Laniph, Soul Vortex, Steal Life » — TT 10 l.227
