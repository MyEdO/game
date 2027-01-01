# Atlas RAW — Magie (règles)

> Base de connaissance des **règles WFRP4 (RAW)**, consolidées sur les livres autorisés, à usage d'agent
> (vérifier que le code respecte le RAW). Chaque règle cite sa source `LIVRE NN l.X-Y`
> (NN = préfixe du fichier de chapitre, l = lignes du `.md` source). **Voir aussi** tisse les renvois
> entre règles ; **Implémente** référence l’état calculé du topic dans le rapport pur.
> Conventions d'abréviation : voir [`sources.md`](../sources.md).
>
> ⚠️ **Brouillon agent-généré** — fidélité contrôlée par une passe de vérification adversariale (voir
> § *Bilan de fidélité* en bas). Les entrées marquées y restent à corriger.
> Les champs **Implémente** référencent le [rapport calculé](../implemente.generated.md) (`npm run raw:implemente`).
>
> **Catalogue de sorts** (sorts mineurs, arcanes, de domaine, du chaos, magie noire) : à transcrire
> séparément depuis `LDB 47 - Listes des sorts.md`, `LDB 48 - Magie des Couleurs.md`,
> `LDB 49 - Sorcellerie.md`, `LDB 50 - Magie noire.md`, `LDB 51 - Magie du Chaos.md`
> et `Source/Warhammer v4 - 1.0 L'ennemi dans l'Ombre/` (sorts de Tzeentch).
> Ce fichier couvre les **règles** et les **tables mécaniques** uniquement.

## Sommaire

- [L'Aethyr et les Vents de Magie](#laethyr-et-les-vents-de-magie)
- [Seconde Vue](#seconde-vue)
- [Types de sorts](#types-de-sorts)
- [Mémoriser des sorts](#mémoriser-des-sorts)
- [Test d'incantation](#test-dincantation)
- [Incantation Critique](#incantation-critique)
- [Maladresse d'incantation → Incantation Imparfaite](#maladresse-dincantation--incantation-imparfaite)
- [Influences Malfaisantes (le « 8 »)](#influences-malfaisantes-le--8-)
- [Tableau des Incantations Imparfaites Mineures (d100 verbatim)](#tableau-des-incantations-imparfaites-mineures-d100-verbatim)
- [Tableau des Incantations Imparfaites Majeures (d100 verbatim)](#tableau-des-incantations-imparfaites-majeures-d100-verbatim)
- [Tableau Magie sauvage (d100 verbatim)](#tableau-magie-sauvage-d100-verbatim)
- [Focalisation (Test étendu)](#focalisation-test-étendu)
- [Focalisation Critique](#focalisation-critique)
- [Maladresse de Focalisation](#maladresse-de-focalisation)
- [Interruptions de Focalisation](#interruptions-de-focalisation)
- [Repousser les Vents (armure et tenue)](#repousser-les-vents-armure-et-tenue)
- [Dissipation / Contre-sort](#dissipation--contre-sort)
- [Dissiper des sorts permanents](#dissiper-des-sorts-permanents)
- [Durée des sorts](#durée-des-sorts)
- [Grimoires (lancer depuis le livre)](#grimoires-lancer-depuis-le-livre)
- [Projectiles Magiques](#projectiles-magiques)
- [Composants / Ingrédients](#composants--ingrédients)
- [Restrictions d'incantation (parole, unicité, ligne de vue)](#restrictions-dincantation-parole-unicité-ligne-de-vue)
- [Sorts de Contact en Combat](#sorts-de-contact-en-combat)
- [Avantages et Magie](#avantages-et-magie)
- [Attributs des domaines de la Magie des Couleurs (LDB 48)](#attributs-des-domaines-de-la-magie-des-couleurs-ldb-48)
- [Zone d'Effet (ZdE)](#zone-deffet-zde)
- [Magie Elfique (Qhaysh)](#magie-elfique-qhaysh)
- [Magie Noire (Dhar)](#magie-noire-dhar)
- [Malepierre](#malepierre)
- [Magie Naturelle](#magie-naturelle)
- [Sorcellerie (domaine hors-Collège)](#sorcellerie-domaine-hors-collège)
- [Magie skaven (LRCC 23)](#magie-skaven-lrcc-23)
- [Magie de la Waaagh (TT)](#magie-de-la-waaagh-tt)
- [Oubli définitif d'un Sort (TT)](#oubli-définitif-dun-sort-tt)
- [Bilan de fidélité](#bilan-de-fidélité)

- **La Mer des Griffes (MDG)** <!-- MDG-INTEGRATION -->
- Magie des mers — modificateurs des Vents en mer (Bête/Feu/Cieux/Vie) — `MDG 11 l.7-15`
- Sorts de magie des mers (collège du baron Henryk) — 6 sorts Vie/Cieux — `MDG 11 l.17-86`

- **Les Vents de Magie (VDM)** <!-- VDM-INTEGRATION -->
  - [Seconde vue (révision VDM)](#seconde-vue-révision-vdm) — `VDM 10 l.11`
  - [Mémoriser des sorts (révision VDM)](#mémoriser-des-sorts-révision-vdm) — `VDM 10 l.19`
  - [Grimoires (révision VDM)](#grimoires-révision-vdm) — `VDM 10 l.23-25`
  - [Incantation Critique révisée (Puissance totale)](#incantation-critique-révisée-puissance-totale) — `VDM 10 l.52-56`
  - [Projectiles magiques (révision VDM)](#projectiles-magiques-révision-vdm) — `VDM 10 l.68`
  - [Vortex aléatoires (nouveau — VDM)](#vortex-aléatoires-nouveau--vdm) — `VDM 10 l.70-97`
  - [Sorts de Contact — bâton enchanté (ajout VDM)](#sorts-de-contact--bâton-enchanté-ajout-vdm) — `VDM 10 l.103`
  - [Test de Focalisation révisé (réserve d'énergie)](#test-de-focalisation-révisé-réserve-dénergie) — `VDM 10 l.131-141`
  - [Focalisation Critique révisée (VDM)](#focalisation-critique-révisée-vdm) — `VDM 10 l.145`
  - [Maladresse de Focalisation révisée (VDM)](#maladresse-de-focalisation-révisée-vdm) — `VDM 10 l.149`
  - [Influences malveillantes (révision VDM)](#influences-malveillantes-révision-vdm) — `VDM 10 l.157-159`
  - [Malepierre (révision VDM — consommation)](#malepierre-révision-vdm--consommation) — `VDM 10 l.163-165`
  - [Repousser les Vents (ajouts VDM)](#repousser-les-vents-ajouts-vdm) — `VDM 10 l.169`
  - [Dissipation (ajouts VDM)](#dissipation-ajouts-vdm) — `VDM 10 l.186`
  - [Domaines magiques multiples (nouveau — VDM)](#domaines-magiques-multiples-nouveau--vdm) — `VDM 10 l.190-192`
  - [Plusieurs Domaines (HEPG)](#plusieurs-domaines-hepg) — `HEPG 35 l.23-31`, `HEPG 41 l.11-15`
  - [Sorts à deux Vents (HEPG)](#sorts-à-deux-vents-hepg) — `HEPG 37 l.5-11`, `HEPG 35 l.33-35`
  - [Haute Magie : apprentissage et incantation (HEPG)](#haute-magie--apprentissage-et-incantation-hepg) — `HEPG 35 l.17-57`, `HEPG 38 l.5-45`, `HEPG 39 l.5-7`, `HEPG 42 l.21-37`, `HEPG 43 l.11-57`
  - [Surmenage magique (HEPG)](#surmenage-magique-hepg) — `HEPG 39 l.9-17`, `HEPG 41 l.19-21`
  - [Runes des Cadai (HEPG)](#runes-des-cadai-hepg) — `HEPG 40 l.5-15`
  - [Domaine de la Haute Magie (HEPG)](#domaine-de-la-haute-magie-hepg) — `HEPG 42 l.5-247`
  - [Prêtres elfes et sanctuaires (HEPG)](#prêtres-elfes-et-sanctuaires-hepg) — `HEPG 44 l.195`, `HEPG 44 l.207-228`
  - [Prêtre-forgeron de Vaul (HEPG)](#prêtre-forgeron-de-vaul-hepg) — `HEPG 45 l.3-77`, `HEPG 45 l.85-242`
  - [Tisseur de tempêtes, prêtre de Mathlann (HEPG)](#tisseur-de-tempêtes-prêtre-de-mathlann-hepg) — `HEPG 46 l.3-83`, `HEPG 46 l.87-243`
  - [Maître du savoir de Hoeth (HEPG)](#maître-du-savoir-de-hoeth-hepg) — `HEPG 47 l.3-75`, `HEPG 47 l.87-244`
  - [Robes de sorcier et bâtons enchantés](#robes-de-sorcier-et-bâtons-enchantés) — `VDM 72 l.3-33, VDM 73 l.3-15`, `HEPG 41 l.27-35`
  - [Surincantation révisée + Tableau de Surincantation (VDM)](#surincantation-révisée--tableau-de-surincantation-vdm) — `VDM 10 l.194-215`
  - [Tableau des Incantations Imparfaites Mineures — révision VDM (d100 verbatim)](#tableau-des-incantations-imparfaites-mineures--révision-vdm-d100-verbatim) — `VDM 10 l.222-241`
  - [Tableau des Incantations Imparfaites Majeures — révision VDM (d100 verbatim)](#tableau-des-incantations-imparfaites-majeures--révision-vdm-d100-verbatim) — `VDM 10 l.248-267`
  - [Nouveaux Sorts d'Arcane (VDM)](#nouveaux-sorts-darcane-vdm) — `VDM 11 l.3-94`
  - [La Magie Rituelle (nouveau — VDM)](#la-magie-rituelle-nouveau--vdm) — `VDM 12 l.3-35`
  - [Rituels — liste (VDM)](#rituels--liste-vdm) — `VDM 12 l.38-394`
  - [Créer un Fabriqué — profil & Traits de Fabriqué (VDM)](#créer-un-fabriqué--profil--traits-de-fabriqué-vdm) — `VDM 12 l.84-133`
  - [Élémentaires mineurs (VDM)](#élémentaires-mineurs-vdm) — `VDM 12 l.86-100`
  - [Créer un familier — Traits de familier (VDM)](#créer-un-familier--traits-de-familier-vdm) — `VDM 12 l.135-173`
  - [Nouvelles Activités magiques (VDM)](#nouvelles-activités-magiques-vdm) — `VDM 13 l.3-36`
  - [Saturation environnementale (niveaux d'intensité)](#saturation-environnementale-niveaux-dintensité) — `VDM 85 l.3-24`
  - [Corruption environnementale](#corruption-environnementale) — `VDM 85 l.27-65`
  - [Tempêtes de Magie](#tempêtes-de-magie) — `VDM 85 l.76-105`
  - [Lignes de force et pierres gardiennes](#lignes-de-force-et-pierres-gardiennes) — `VDM 86 l.3-22`
  - [Propriétés des pierres gardiennes](#propriétés-des-pierres-gardiennes) — `VDM 86 l.31-64`
  - [Cercles d'oghams](#cercles-doghams) — `VDM 86 l.67-72`
  - [Corruption des lignes de force et pierres gardiennes](#corruption-des-lignes-de-force-et-pierres-gardiennes) — `VDM 87 l.12-28`
  - [Nexus de puissance et jonctions telluriques](#nexus-de-puissance-et-jonctions-telluriques) — `VDM 87 l.30-46`
  - [Appuis arcaniques](#appuis-arcaniques) — `VDM 87 l.49-69`
  - [Grand Vortex](#grand-vortex) — `VDM 87 l.3-9`
  - [Corruption des Nexus et Appuis arcaniques (Morrslieb)](#corruption-des-nexus-et-appuis-arcaniques-morrslieb) — `VDM 87 l.71-76`
  - [Lieux magiques de *L'Empire en Ruine* (EER)](#lieux-magiques-de-lempire-en-ruine-eer) — `EER 040 l.15`, `EER 084 l.7-423`
  - [Lieux de pouvoir de l'Empire (VDM)](#lieux-de-pouvoir-de-lempire-vdm) — `VDM 88 l.3-19, VDM 89 l.3-29, VDM 90 l.3-27, VDM 91 l.3-56, VDM 92 l.3-25, VDM 93 l.3-27`
  - [Résumé des phénomènes arcaniques (table verbatim)](#résumé-des-phénomènes-arcaniques-table-verbatim) — `VDM 87 l.79-102`
- [Haute Magie — HEPG 35, 37 à 41](#haute-magie--hepg-35-37-à-41)
- [Magie noire des Elfes — TOS 27, 28](#magie-noire-des-elfes--tos-27-28)
- [Magie des peaux-vertes — TT 11](#magie-des-peaux-vertes--tt-11)
- [Magie des Ogres — ADE II 07-16, TT 09](#magie-des-ogres--ade-ii-07-16-tt-09)
- [Slanns — Lustria 52, 53](#slanns--lustria-52-53)
- [Petits prodiges — ADE3 79 à 87](#petits-prodiges--ade3-79-à-87)
- [Sorcellerie des campagnes — RM 48, ADE3 56](#sorcellerie-des-campagnes--rm-48-ade3-56)
- [Prêtres-mages des Hauts Elfes — HEPG 44 à 47](#prêtres-mages-des-hauts-elfes--hepg-44-à-47)
- [Focaliser du Dhar et lieux du Chaos — EDOC 085-106](#focaliser-du-dhar-et-lieux-du-chaos--edoc-085-106)

---

## L'Aethyr et les Vents de Magie

**Sources RAW :** `LDB 45 l.3-39`

L'Aethyr est une dimension infinie, lieu de reproduction des démons et des esprits, existant au-delà du monde physique. Une grande déchirure vers l'Aethyr existe dans le Nord de l'Empire ; la magie en suinte à l'état brut. Ces énergies tournoyantes — les **Vents de Magie** — soufflent à travers le monde.

Les Collèges de Magie (comme les elfes) enseignent que la magie se divise en **huit Vents distincts**, chacun identifié par une couleur. Chaque Collège humain se spécialise dans un unique Vent ; les humains ne doivent utiliser qu'un seul Vent (décret des elfes : utiliser plusieurs Vents est trop dangereux pour l'esprit humain, trop facilement corruptible).

- Les **elfes** perçoivent les Vents naturellement (Seconde vue) et peuvent étudier la Haute Magie (*Qhaysh*).
- Les **nains** méprisent la magie et y sont partiellement insensibles ; aucun sorcier nain n'est connu.
- Les **halflings** n'en ont cure sauf pour les spectacles.

**Voir aussi :** [Magie Elfique](#magie-elfique-qhaysh), [Magie Noire](#magie-noire-dhar), [Sorcellerie](#sorcellerie-domaine-hors-collège)

---

## Seconde Vue

**Sources RAW :** `LDB 46 l.5-9`

### Règle

#### Voir les Vents › La Seconde vue

**Le Talent *Seconde vue* te fait percevoir les Vents de Magie**, avec tous tes sens. (LDB 46 l.7)

- **Toute Compétence qui s'y prête** marche avec ces sens, surtout Intuition, Perception et Pistage : suivre la trace qu'un sorcier laisse dans l'air, reconnaître le Vent qui souffle ici. (LDB 46 l.9)
- **Elle ne s'éteint jamais.** Le MJ peut te demander un Test, ou le faire à ta place, même quand tu ne cherches rien. (LDB 46 l.9)
- **La *Vision des morts*** (*Ce qui frappe*) : un mort te l'accorde du doigt posé sur l'œil. Elle ne montre que Shyish et Dhar, et finit avec les esprits qui l'ont donnée. Seconde vue peut la remplacer, à deux niveaux de Difficulté de plus. (CQF 08 l.169, CQF 08 l.183, CQF 08 l.185)

### Preuves

Le Talent **Seconde vue** (LDB 10) permet de percevoir les Vents de Magie et leur influence sur le monde. Elle affecte tous les sens (manifestation dépend de l'expérience du lanceur). Avec la Seconde vue, on peut utiliser les compétences **Intuition**, **Perception** et **Pistage** avec les sens aethyriques. La Seconde vue ne se désactive pas : le MJ peut demander des Tests spontanés pour percevoir des détails magiques.

**Implémente :** [État calculé](../implemente.generated.md#4emagieseconde-vue)

---

## Types de sorts

**Sources RAW :** `LDB 46 l.12-14`

### Règle

#### Apprendre › Les sortes de sorts

| Sorte | Pour qui |
|---|---|
| **Sorts mineurs** | Qui a *Magie mineure* |
| **Sorts de Domaine** | Qui a *Magie des Arcanes* pour ce Domaine |
| **Sorts d'Arcane** | Tout Domaine. Ils comptent comme des sorts du tien, avec son effet |
| **Sorts du Chaos** | Qui a *Magie du Chaos* |

(LDB 46 l.14, LDB 47 l.307)

**On n'apprend un sort de Domaine ou d'Arcane que de quelqu'un qui a le même Talent.** (LDB 47 l.307)

### Preuves

Quatre types de sorts :
- **Sorts Mineurs** : tours utilisant des quantités négligeables de Magie.
- **Sorts d'Arcane** : sorts génériques accessibles à tout étudiant de n'importe quel Domaine de Magie ou de Magie du Chaos.
- **Sorts de Domaine** : nécessitent le Talent `Magie des Arcanes (X)` correspondant.
- **Sorts du Chaos** : pratiqués par ceux qui ont vendu leur âme au Chaos.

**Voir aussi :** [Magie Noire](#magie-noire-dhar), [Magie du Chaos — LDB 51](#magie-elfique-qhaysh)

**Implémente :** [État calculé](../implemente.generated.md#4emagietypes-de-sorts)

---

## Mémoriser des sorts

**Sources RAW :** `LDB 46 l.16-20`

### Règle

#### Apprendre › Mémoriser un sort

**Dépense les PX, et tu le connais pour toujours.** Un sort seulement copié dans ton grimoire ne se lance qu'avec le livre en main. (LDB 46 l.18, LDB 46 l.20)

| Sorts déjà connus, jusqu'à | Mineur : Bonus de Force Mentale | Domaine ou Arcane : Bonus d'Intelligence |
|---|---|---|
| 1 fois le Bonus | 50 PX | 100 PX |
| 2 fois | 100 PX | 200 PX |
| 3 fois | 150 PX | 300 PX |
| 4 fois | 200 PX | 400 PX |
| et ainsi de suite | 50 PX de plus | 100 PX de plus |

(LDB 10 l.689-693, LDB 10 l.715-719)

Avec un Bonus d'Intelligence de 4, les 4 premiers sorts coûtent 100 PX chacun, les 4 suivants 200 PX. (LDB 10 l.695)

#### Apprendre › Les Talents de lanceur de sorts

- ***Magie mineure*** : tu connais tout de suite autant de sorts mineurs que ton Bonus de Force Mentale. (LDB 10 l.711)
- ***Magie des Arcanes*** : un seul Domaine, d'habitude. Pas avec *Béni* ni *Invocation*. Tu peux l'oublier pour 100 PX, et tu perds alors tous tes sorts. (LDB 10 l.695, LDB 10 l.697)
- ***Magie du Chaos*** : chaque fois que tu le prends, pour 100 PX, un sort du Domaine et 1 point de Corruption. Un seul Domaine du Chaos, d'habitude. (LDB 10 l.703, LDB 10 l.705)

### Preuves

Transcrire un sort dans un grimoire ne suffit pas à l'apprendre. Pour **mémoriser** un sort (pouvoir le lancer sans grimoire), il faut dépenser le montant de PX indiqué dans le Talent de lanceur de sorts. Un sort mémorisé est connu de façon permanente, sauf circonstances particulières.

> **Verbatim** (l.20) : « Une fois qu'un Sort a été mémorisé, un lanceur de Sorts le connaît de façon permanente, sauf circonstances particulières. »

**Implémente :** [État calculé](../implemente.generated.md#4emagiememoriser-des-sorts)

---

## Test d'incantation

**Sources RAW :** `LDB 46 l.14`, `LDB 46 l.22-24`, `LDB 47 l.5-11`, `LDB 51 l.5`, `LDB 85 l.205-207`, `EDOC 100 l.20`, `EDOC 102 l.5, EDOC 103 l.3-5`, `EDOC 103 l.11-15`, `ADE II 13 l.18-20`

### Règle

#### Le sort › Lancer

**Lancer un sort.** Test de Langue (Magick). Réussi avec un DR au moins égal au Niveau d'Incantation (NI) du sort, il part. Sinon, rien ne se passe. (LDB 46 l.24)

#### Ce qui aide ou gêne › Les Vents tourbillonnants <!-- option: Vents tourbillonnants -->

Avant une scène, ou à chaque Round là où la magie se déchaîne, le MJ lance 1d10. Le résultat change tous les Tests d'Incantation et de Focalisation. Avec le Talent Seconde vue, un Test de Perception Facile (+40) le remarque. (LDB 46 l.184)

| 1d10 | Résultat |
|---|---|
| 1 | −30 |
| 2-3 | −10 |
| 4-7 | rien |
| 8-9 | +10 |
| 10 | +30 |

(LDB 46 l.188-192)

### Preuves

Pour lancer un sort : effectuer un **Test de Langue (Magick)** (compétence avancée, Caractéristique = Intelligence).

- **Succès ET DR ≥ NI du sort** → sort lancé.
- **Succès mais DR < NI** → tentative échoue (sort pas assez puissant), rien ne se produit.
- **Échec** → tentative échoue, rien ne se produit.

La compétence **Prière**, **Langue (Magick)** et **Focalisation** sont des **compétences avancées** : sans au moins 1 Augmentation, le Test est impossible (pas de repli sur la Caractéristique seule). Exception : le Trait de créature **Lanceur de Sorts** (LDB 85 l.206-207) autorise l'incantation sans la compétence — Test sur la Caractéristique seule.

> **Verbatim** (l.24) : « Pour lancer un Sort, effectuez un Test de Langue (Magick). Sur un succès, comparez votre DR au Niveau d'Incantation (NI) du Sort (indiqué dans sa description). Si votre DR est égal ou supérieur au NI du Sort, il est lancé comme dans la description du Sort. Sur un échec, la tentative échoue et rien ne se produit. »

Avec **Allure démoniaque**, un 10 dans la colonne de Tzeentch accorde le Trait **Lanceur de Sorts (au choix)**. Le lanceur désigne un seul Domaine avant de recevoir le Trait. Il peut lancer les sorts de ce Domaine pendant la durée de l'Allure. Les listes communes de Sorts mineurs, d'Arcane et d'Arcanes du Chaos sont distinctes des Domaines. Le Domaine de la Gueule est réservé aux ogres.

> **Verbatim** (`EDOC 100 l.20`) : « Lanceur de sorts (au choix) »
>
> **Verbatim** (`EDOC 103 l.15`) : « Lancez 1d10 sur le Tableau de la page 78, et appliquez le Trait pertinent pour toute la durée du Sort. »
>
> **Verbatim** (`LDB 85 l.207`) : « La créature peut lancer des Sorts : le type de magie spécifique est indiqué entre parenthèses. »

**Implémente :** [État calculé](../implemente.generated.md#4emagietest-d-incantation)

---

## Incantation Critique

**Sources RAW :** `LDB 46 l.26-32`

### Règle

#### Quand ça tourne mal › Un double aux dés

**Double réussi.** Incantation critique : lance sur les Imparfaites Mineures, sauf avec le Talent Diction instinctive. Puis choisis : une Blessure critique en plus des Dégâts ; ou le sort part quel que soit ton DR ; ou, si ton DR suffit, il ne peut pas être Dissipé. (LDB 46 l.28, LDB 46 l.30-32) <!-- id: incantation-critique -->

### Preuves

Un **Critique** au Test d'incantation (double réussi, `LDB 46 l.28` renvoie à la p.159) signifie que les Vents ont développé une force dangereuse. À moins de posséder le Talent **Diction instinctive**, effectuer un jet sur le Tableau des Incantations Imparfaites Mineures. On peut **aussi** choisir l'un des effets suivants : le jet sur l'Imparfaite Mineure **demeure**, l'effet choisi s'y ajoute. `LDB 46 l.28` : « Mais vous pouvez aussi choisir » ; `VDM 10 l.52` : « peut également choisir ».

- **Incantation Critique** : si le sort inflige des Dégâts, il inflige également une Blessure Critique (`LDB 18 l.7-25`, `l.53`).
- **Puissance totale** : le sort est lancé quel que soient son NI et le DR obtenu — mais il peut être Dissipé.
- **Force inéluctable** : si le DR est suffisant pour lancer le sort, il ne peut pas être Dissipé.
- **Localisation de la Blessure critique d'Incantation, silence du texte** : `LDB 46 l.28` renvoie le Critique à la p.159 (« Si vous obtenez un Critique (voir page 159) à votre lancer d'Incantation »). `LDB 18 l.53` relance la Localisation de tout Coup Critique (« Lorsque vous encaissez un **Coup Critique (voir page 159)**, vous ne déterminez pas la Localisation en inversant votre lancer comme d'habitude. À la place, lancez 1d100 et référez-vous à **Déterminer la Localisation (voir page 159)** »). `LDB 46 l.104` fixe celle de la touche d'un *Projectile magique* par inversion (« la Localisation atteinte est déterminée en inversant les dés lancés pour le Test de Langue (Magick) »). Aucun passage ne dit laquelle sert à la Blessure critique d'Incantation.
- **Choix (A), décision d'orchestrateur, ingénierie révisable, non entérinée** (#1595 ; seules les contradictions du texte remontent à game-2e) : la Localisation de la Blessure critique d'Incantation est **relancée au 1d100** (`LDB 18 l.53`), en `ldb` comme en `aa`. Déclencheur unique : `CompteDesCritiques.relance` (`critiquesDuCoup`, `src/engine/critical.ts`), cause `incantation-critique`.
- **Tout Sort qui inflige des Dégâts** : « si le Sort inflige des Dégâts, il inflige également une Blessure Critique » (`LDB 46 l.30`) ; « si le Sort inflige des Dégâts, il inflige aussi une Blessure Critique » (`VDM 10 l.54`). Code : l'effet est offert à tout Sort dont la résolution inflige des Dégâts à une cible (`sortInfligeDesDegats`, `src/engine/magic.ts`) ; hors Projectile, la Blessure critique est sèche (`applyCoupCritiqueSec`, `src/noyau/combat/critiquesDuCoup.ts`). Décision de règle #3059, 2026-11-05.
- **Localisation d'un Sort non Projectile** : seul `LDB 18 l.53` la donne (« vous ne déterminez pas la Localisation en inversant votre lancer comme d'habitude. À la place, lancez 1d100 et référez-vous à **Déterminer la Localisation (voir page 159)** ») ; l'inversion de `LDB 46 l.104` ne vise que « Quand un *Projectile magique* est lancé avec succès ».
- **Miracles et Bénédictions, exclus par la nature de leur Test** : « Pour lancer un Sort, effectuez un Test de Langue (Magick). » (`LDB 46 l.24`) ; « Si vous obtenez un Critique (voir page 159) à votre lancer d'Incantation » (`LDB 46 l.28`) ; « Pour proférer une Bénédiction ou un Miracle, effectuez un Test de **Prière Intermédiaire (+0)**. » (`LDB 40 l.13`).
- **Zone à N cibles, Dégâts par Round, silence du texte, décision d'orchestrateur révisable, non entérinée** (#1035 c.6234339186, 2026-10-17) : une Blessure critique par cible qui subit des Dégâts ; un Sort à Dégâts par Round n'en inflige qu'une par cible, à la première infliction de Dégâts.

> **Verbatim** (l.28) : « À moins que vous n'ayez le Talent Diction instinctive, effectuez un lancer sur le Tableau des Incantations Imparfaites Mineures lorsque la puissance dépasse votre contrôle. Mais vous pouvez aussi choisir l'un des effets suivants : »
> **Verbatim** (l.31-32) : « **Puissance totale :** le Sort est lancé, quels que soient son NI et votre DR obtenu, mais il peut être Dissipé. » / « **Force inéluctable :** si vous obtenez suffisamment de DR pour lancer votre Sort, il ne peut être Dissipé. »
> **Verbatim** (l.30) : « **Incantation Critique :** si le Sort inflige des Dégâts, il inflige également une Blessure Critique. Voir page 172 pour plus de détails. »
> **Verbatim** (`VDM 10 l.52`) : « Le Personnage doit effectuer un lancer sur le Tableau des Incantations Imparfaites Mineures (voir **WFJDR**, page 234) à moins qu'il ne dispose du Talent *Diction instinctive*. Un Personnage qui obtient une Incantation Critique peut également choisir l'un des trois effets supplémentaires suivants : »

**Implémente :** [État calculé](../implemente.generated.md#4emagieincantation-critique)

---

## Maladresse d'incantation → Incantation Imparfaite

**Sources RAW :** `LDB 46 l.86-88`

### Règle

#### Quand ça tourne mal › Un double aux dés

**Double raté.** Lance sur les Imparfaites Mineures. (LDB 46 l.88)

### Preuves

Un **double raté** au Test d'incantation entraîne une **Incantation Imparfaite**. Lancer 1d100 et consulter le Tableau des Incantations Imparfaites Mineures.

> **Verbatim** (l.88) : « Si vous perdez le contrôle de l'énergie magique que vous focalisez, les choses se passent toujours mal. Si vous obtenez une Maladresse à votre Test d'Incantation, vous subissez une Incantation Imparfaite. Lancez 1d100 et consultez le Tableau des Incantations Imparfaites Mineures. »

**Implémente :** [État calculé](../implemente.generated.md#4emagiemaladresse-d-incantation-incantation-imparfaite)

---

## Surincantation

**Sources RAW :** `LDB 47 l.13-17` (Sorts) · `LDB 41 l.21-27` (Bénédictions) · `LDB 42 l.7-13` (Miracles)

### Règle

#### Le sort › Des DR en trop : la Surincantation

**Par tranche de 2 DR au-delà du NI.** Ajoute une fois la valeur de départ de la Portée, de la Zone d'Effet, de la Durée ou des Cibles. Tu peux prendre plusieurs fois la même. Un sort sur « Vous » ne vise que toi, un sort de Contact ne va pas plus loin, un sort sans Durée ne dure pas plus. (LDB 47 l.15, LDB 47 l.17) <!-- id: surincantation -->

### Preuves

Dépenser le surplus de Degrés de Réussite pour amplifier un sort réussi. Budget = **un pas par +2 DR de
surplus** — surplus = `DR − NI effectif` pour un Sort : le NI que le jet devait atteindre, doublé à la
lecture au grimoire (`LDB 47 l.21`), réduit par un Rituel (`VDM 12 l.40`) ; **DR entier** si le Sort est
Focalisé au LDB (NI considéré comme nul, `LDB 46 l.135`) et pour une Prière (Bénédiction/Miracle : pas de
NI). Les modificateurs de NI d'un lieu ou d'un objet ne sont branchés à aucun jet de combat. *Puissance
totale* (`LDB 46 l.31`) ne retire pas le NI : un Sort que le jet a lancé garde son surplus au-delà du NI
(augmenté des dizaines du lancer sous `VDM 10 l.55`) ; un Sort qu'elle seule lance n'a aucun pas. Un Sort
dissipé (`LDB 46 l.159`) n'a aucun pas. La Focalisation sous `magie-vdm-incantation`
(`VDM 10 l.133`, `l.137` : NI réduit de la réserve) n'est pas encore ce calcul : écart suivi depuis #3059.
Une clause « par +N DR » ou « si vous obtenez +N DR » de la description (`LDB 47 l.17`, `LDB 42 l.13`)
est l'**option du Sort** : en donnée, `de: 'option'` sur son échelle ou son palier. Le lanceur lui alloue des DR du même
surplus, par crans (`cransDOption`, `src/engine/overcast.ts`). Une formule « + DR » ou « pour chaque
DR au Test d'Incantation » lit le DR total.
Le surplus se répartit librement entre les axes (même axe répétable). L'EFFET d'un pas **dépend de la
source** :

| Source (`spell.family`) | Axes | Effet d'UN pas |
| --- | --- | --- |
| **Sort** (`arcane`/`mineure`/`chaos`/domaines) | Portée · **ZdE** · Durée · Cible | **+valeur initiale** (×initial) |
| **Miracle** (`invocation`) | Portée · Durée · Cible (**pas de ZdE**) | **+valeur initiale** (×initial) |
| **Bénédiction** (`beni`) | Portée · Durée · Cible (**pas de ZdE**) | **+6 m** Portée / **+1** Cible / **+6 Rounds** Durée (FIXE) |

Restrictions (RAW) : Portée « **Vous** » → seul le lanceur, ni Portée ni Cibles augmentables ; Cible
« **Vous** » → Cibles non augmentables, une Portée chiffrée reste extensible (`LDB 47 l.15`, `VDM 10 l.199` ;
un Miracle « Vous » porte les deux, `LDB 42 l.11`) ; la ZdE centrée sur le lanceur reste agrandissable ; Portée « **Contact** » non extensible **pour un Sort/Miracle**
(une **Bénédiction** étend même le Contact : `LDB 41 l.27`, Guérison touchée → 6 m / 12 m), ses Cibles
restent extensibles ; toute Durée chiffrée (Rounds, minutes, heures) se prolonge, pas une Durée
Instantané, absente ou « Spécial » ; pas de ZdE sur un sort sans ZdE ; Cible « **Spécial** » → pas de
cibles supplémentaires (`LDB 47 l.28`). Prédicat unique `overcastAxesFor` (`src/engine/overcast.ts`),
surplus et budget uniques `castOvercastSurplus`, `castOvercastBudget` (`src/engine/magic.ts`) : la modale et le noyau les lisent.

> **Verbatim Sort** (`LDB 47 l.15`) : « Pour chaque +2 DR que vous obtenez à un Test d'Incantation, vous
> pouvez ajouter une valeur de Portée, de Zone d'Effet, de Durée ou de Cible égale à la valeur initiale
> indiquée dans la description du Sort. »
> **Verbatim Bénédiction** (`LDB 41 l.23-25`) : « Portée : +6 mètres », « Cibles : +1 », « Durée : +6 Rounds »

**Implémente :** [État calculé](../implemente.generated.md#4emagiesurincantation)

---

## Influences Malfaisantes (le « 8 »)

**Sources RAW :** `LDB 46 l.90-92`

### Règle

#### Quand ça tourne mal › Un double aux dés

**Un 8 sur le dé des unités, près d'une Influence corruptrice.** Lance sur les Imparfaites Mineures, ou sur les Majeures si le jet en donnait déjà une Mineure. (LDB 46 l.92) <!-- id: influence -->

### Preuves

Incanter à proximité d'une **source de Corruption** (voir LDB 19) rend le contrôle des Vents plus difficile. Lors d'un Test de Langue (Magick) ou de Focalisation à proximité d'une Influence corruptrice :

- tout lancer dont le **dé des unités est 8** (symbole à huit pointes du Chaos) → **Incantation Imparfaite Mineure**.
- Si une Incantation Imparfaite Mineure avait déjà été obtenue pour une autre raison lors de ce Test → elle devient **Majeure**.

> **Verbatim** (l.92) : « tout lancer obtenant un 8 (représentant le symbole du Chaos à huit pointes) sur le dé des unités entraîne une Incantation Imparfaite Mineure, car la Magie s'emballe. »

**Implémente :** [État calculé](../implemente.generated.md#4emagieinfluences-malfaisantes-le-8)

---

## Tableau des Incantations Imparfaites Mineures (d100 verbatim)

**Sources RAW :** `LDB 46 l.34-57`

### Règle

#### Quand ça tourne mal › Incantations Imparfaites Mineures

Table : LDB 46 l.38-57 <!-- id: mineures -->

### Preuves

| d100 | Nom | Effet |
|------|-----|-------|
| 01–05 | Signe de Sorcière | La prochaine créature vivante à naître dans un rayon de 1 km mute. |
| 06–10 | Lait caillé | Tout le lait dans un rayon de 1d100 mètres tourne instantanément. |
| 11–15 | Mildiou | Un nombre de champs égal au Bonus de Force Mentale dans un rayon de (BFM) km subissent une calamité ; toutes les cultures pourrissent pendant la nuit. |
| 16–20 | Cérumen | Les oreilles se bouchent instantanément de cire épaisse. Gagnez 1 État **Assourdi**, qui ne peut être retiré que par un Test réussi de Guérison. |
| 21–25 | Lueur occulte | Lueur sinistre liée au Domaine, émettant autant de lumière qu'un grand bûcher, durée au moins 1d10 Rounds. |
| 26–30 | Murmures mortels | Réussir un Test de **Force Mentale Accessible (+20)** ou gagner 1 Point de Corruption. |
| 31–35 | Rupture | Le nez, les yeux et les oreilles saignent. Gagnez 1d10 États **Hémorragique**. |
| 36–40 | Secousse spirituelle | Gagnez l'État **À Terre**. |
| 41–45 | Délié | Sur la personne, toutes les boucles se détachent et tous les lacets se délacent (chute de ceintures, sacs, ouverture de poches, glissement d'armure). |
| 46–50 | Tenue indisciplinée | Les vêtements semblent se tordre par leur propre volonté. Recevez 1 État **Enchevêtré** avec une Force de 1d10 × 5 pour résister. |
| 51–55 | Malédiction de la sobriété | Tout l'alcool dans un rayon de 1d100 mètres s'évente, goût infect et amer. |
| 56–60 | Drain de l'âme | Gagnez 1 État **Exténué**, qui dure 1d10 heures. |
| 61–65 | Distraction | Si Engagé en combat : gagnez l'État **Surpris**. Sinon : complètement décontenancé, incapable de se concentrer quelques instants. |
| 66–70 | Visions impies | Des visions éphémères d'actes profanes vous harcèlent. Recevez l'État **Aveuglé** ; réussir un Test de **Calme Intermédiaire (+0)** ou en gagner un autre. |
| 71–75 | Langue maladroite | Tous les Tests de Langue (y compris d'Incantation) subissent −10 pendant 1d10 Rounds. |
| 76–80 | L'horreur ! | Réussir un Test de **Calme Difficile (−20)** ou gagner 1 État **Brisé**. |
| 81–85 | Malédiction de corruption | Gagnez 1 Point de Corruption. |
| 86–90 | Double problème | L'effet du sort se produit ailleurs dans un rayon de 1d10 km. À la discrétion du MJ, cela devrait avoir des conséquences. |
| 91–95 | Multiplication d'infortune | Effectuer deux lancers sur cette table, en relançant tout résultat entre 91–00. |
| 96–00 | Chaos en cascade | Effectuer un nouveau lancer sur le Tableau des Incantations Imparfaites **Majeures**. |

**Implémente :** [État calculé](../implemente.generated.md#4emagietableau-des-incantations-imparfaites-mineures-d100-verbatim)

---

## Tableau des Incantations Imparfaites Majeures (d100 verbatim)

**Sources RAW :** `LDB 46 l.60-83`

### Règle

#### Quand ça tourne mal › Incantations Imparfaites Majeures

Table : LDB 46 l.64-83 <!-- id: majeures -->

### Preuves

| d100 | Nom | Effet |
|------|-----|-------|
| 01–05 | Voix fantomatiques | Toutes les personnes dans un rayon de (Force Mentale) mètres entendent de sombres murmures du Chaos. Toutes les créatures douées de conscience : Test de **Calme Accessible (+20)** ou gagner 1 Point de Corruption. |
| 06–10 | Regard maudit | Les yeux prennent une couleur anormale liée au Domaine pendant 1d10 heures. Tant que les yeux ont cette couleur : 1 État **Aveuglé** qui ne peut être retiré d'aucune façon. |
| 11–15 | Choc aethyrique | Subir 1d10 Blessures ignorant le Bonus d'Endurance et les PA. Test de **Résistance Accessible (+20)** ou gagner également 1 État **Sonné**. |
| 16–20 | Marche de la mort | Pendant 1d10 heures, toutes les plantes vivantes proches fanent et meurent. |
| 21–25 | Rébellion intestinale | Les intestins deviennent incontrôlables. Gagnez 1 État **Exténué** qui ne peut être retiré tant qu'on ne peut pas changer de vêtement et se nettoyer. |
| 26–30 | Feu de l'âme | Gagnez 1 État **Enflammé** : enveloppé de flammes impies de la couleur du Domaine. |
| 31–35 | Propos ésotériques | Jacassements inintelligibles pendant 1d10 Rounds. Impossible de communiquer verbalement ni d'effectuer de Test d'Incantation ; actions normales sinon. |
| 36–40 | Essaim | Engagé par une nuée de rats, araignées géantes, serpents aethyriques (au choix du MJ) avec le Trait Nuée. Après 1d10 Rounds (si non détruite), la nuée bat en retraite. |
| 41–45 | Poupée de chiffon | Projeté à 1d10 mètres dans les airs dans une direction aléatoire. 1d10 Points de Blessure à l'atterrissage ignorant les PA + État **À Terre**. |
| 46–50 | Membre gelé | Un membre (déterminé au hasard) gèle sur place pendant 1d10 heures, inutile comme s'il avait été **Amputé**. |
| 51–55 | Vue assombrie | Perte du bénéfice du Talent Seconde vue pendant 1d10 heures. Les Tests de Focalisation subissent également −20 pour la durée. |
| 56–60 | Clairvoyance chaotique | Gagner une réserve bonus de 1d10 Points de Chance (peut dépasser la limite naturelle). Chaque dépense = +1 Point de Corruption. Points restants perdus en fin de session. |
| 61–65 | Lévitation | Soulevé par les Vents, flottant 1d10 mètres au-dessus du sol pendant 1d10 minutes. Retour continuel à la position de lévitation quand laissé tranquille. Voir règles de Chute à la fin. |
| 66–70 | Régurgitation | Vomissements incontrôlables. Gagnez l'État **Sonné**, qui dure 1d10 Rounds. |
| 71–75 | Secousse du Chaos | Toutes les créatures dans un rayon de 1d100 mètres : Test d'**Athlétisme Accessible (+20)** ou gagner l'État **À Terre**. |
| 76–80 | Cœur de traître | Les Dieux Sombres incitent à commettre une horrible perfidie. Attaquer ou trahir un allié dans toute la mesure de ses capacités → regagner tous les Points de Chance. Faire perdre un Point de Destin à un autre Personnage → gagner +1 Point de Destin. |
| 81–85 | Terrible affaiblissement | Gagner 1 Point de Corruption + 1 État **À Terre** + 1 État **Exténué**. |
| 86–90 | Puanteur infernale | Gagner le Trait de Créature Perturbant (voir LDB 85) ; inimitié de quiconque a de l'odorat. Dure 1d10 heures. |
| 91–95 | Drain de puissance | Incapable d'utiliser le Talent permettant de lancer des Sorts (Magie des Arcanes / Magie du Chaos ou similaire) pendant 1d10 minutes. |
| 96–00 | Contre-réaction aethyrique | Quiconque dans un rayon en mètres = BFM (allié ou ennemi) subit 1d10 Blessures ignorant BE et PA + État **À Terre**. Si aucune cible à portée : la tête du lanceur **explose**, mort instantanée. |

**Implémente :** [État calculé](../implemente.generated.md#4emagietableau-des-incantations-imparfaites-majeures-d100-verbatim)

> **Note :** La table de la **Colère des dieux** (prières, LDB 40 l.52-96) est implémentée dans `src/data/miscast.json` (table `miscast-colere`, lue par `src/engine/miscast.ts`) mais appartient au domaine **Religion** → voir `religion.md`, « Table d100 — Colère des dieux (verbatim) ».

---

## Tableau Magie sauvage (d100 verbatim)

**Sources RAW :** `EERC 021 l.65`, `EERC 022 l.48-62`

### Règle

#### Quand ça tourne mal › Magie sauvage

**Près d'une puissante source de Chaos**, le MJ peut remplacer les tables d'Incantations Imparfaites par celle-ci. (EERC 021 l.65)

Table : effectTables/magie-sauvage-eerc

### Preuves

Près d'une puissante source de Chaos, ce tableau peut remplacer ceux des Incantations Imparfaites : à Altdorf, ou dans un autre des neuf lieux tombant sous l'œil de Tzeentch, après la récupération de Ghal-Maraz (`EERC 021 l.65`, « vous pouvez remplacer »).

| d100 | Effet |
|---|---|
| 01-20 | Les Vents se calment : les Vents de Magie meurent autour de vous, cessant de nourrir les créatures démoniaques. Toutes les créatures situées à 2d10 mètres ou moins et possédant à la fois les Traits Démoniaque et Instable doivent effectuer un Test de Commandement Intermédiaire (+0). Celles qui échouent se dissolvent immédiatement et retournent dans le royaume du Chaos. |
| 21-35 | Caprice de Tzeentch : choisissez au hasard un PNJ ou un monstre situé à 1d10 mètres ou moins du lanceur. Cette créature doit effectuer un Test de Commandement Complexe (–10). Si elle échoue, elle subit un Dégât par Degré d’Échec. En cas de Maladresse Critique, la créature reçoit 1d10 Dégâts par Degré d’Échec. Rien ne peut réduire ces Dégâts, y compris l’Armure, les Talents et les Sorts. |
| 36-45 | Recul du Chaos : toutes les créatures situées à 2d10 mètres ou moins et possédant le Trait Démoniaque voient leur nombre d’Indice réduit d’1d10 (max. 10) pour ce Round uniquement. |
| 46-55 | Tempête de feu rose : quiconque tente de lancer un Sort à 2d10 mètres ou moins produit automatiquement une langue de flammes roses au lieu de l’effet du Sort voulu. Il s’agit d’un Projectile magique qui inflige +6 Dégâts ignorant l’Armure. |
| 56-65 | Équilibre précaire : les Vents de Magie sont temporairement en équilibre avec la puissance du Chaos. Faites un jet dans les tableaux des Incantations Imparfaites normalement. |
| 66-75 | L’œil du cyclone : les Vents de Magie ne sont pas troublés et rien ne se passe… pour cette fois. |
| 76-85 | Déferlement de Magie : les Vents de Magie connaissent une montée brutale et inattendue. Faites deux jets dans les tableaux des Incantations Imparfaites. |
| 86-90 | Vague rose : toutes les créatures situées à 1d10 mètres ou moins et possédant le Trait Démoniaque ne peuvent effectuer ni Mouvement ni Action lors de ce Round. Au lieu de cela, leur chair bout et tremble, et une horreur rose sort de leur peau à la fin du Round, atterrissant à côté d’elles. Les créatures elles mêmes ne sont pas blessées par ce phénomène. |
| 91-94 | Marée chaotique : toutes les créatures situées à 1d10 mètres ou moins et possédant le Trait Démoniaque diminuent leur Indice de 1 pour ce Round uniquement. |
| 95-99 | Possession démoniaque : choisissez au hasard un lanceur de Sorts ennemi situé à 2d10 mètres ou moins. Le PNJ ou le monstre choisi doit réussir un Test de Force Mentale Complexe (–10) sous peine de passer le Round à se tordre de douleur tandis que son corps se déforme et se métamorphose. À la fin du Round, la peau du lanceur de Sorts tombe comme une mue et un démon sort des vestiges du cadavre. Si aucun lanceur de Sorts ennemi n’est à portée, considérez ce résultat comme 66-75 : L’œil du cyclone. |
| 100 | Invoqué d’au-delà du monde : de nouveaux démons apparaissent dans le royaume des mortels aux côtés du lanceur de Sorts. 1d10 entités démoniaques appropriées surgissent. |

**État du code :** la table est au catalogue (`magie-sauvage-eerc`, `src/data/tables.json`), ses rangées en texte. Dette ouverte, #7422 : `miscastTableId` (`src/engine/miscast.ts`) ne l'offre pas à la place des Incantations Imparfaites, et ses effets ne s'appliquent pas.

**Voir aussi :** [Tableau des Incantations Imparfaites Mineures](#tableau-des-incantations-imparfaites-mineures-d100-verbatim), [Tableau des Incantations Imparfaites Majeures](#tableau-des-incantations-imparfaites-majeures-d100-verbatim)

**Implémente :** [État calculé](../implemente.generated.md#4emagietableau-magie-sauvage-d100-verbatim)

---

## Focalisation (Test étendu)

**Sources RAW :** `LDB 46 l.131-154`

### Règle

#### Le sort › Accumuler avant de lancer : la Focalisation

**Focaliser.** Test étendu de Focalisation, un par Round. Quand le total de tes DR atteint le NI, tu lances au Round suivant avec un NI de 0. Si ce lancer échoue, tout est perdu et tu lances sur les Imparfaites Mineures. (LDB 46 l.133, LDB 46 l.135) <!-- id: focaliser -->

### Preuves

Certains sorts nécessitent plus de magie que disponible normalement. La **Focalisation** permet d'attirer les Vents et de les concentrer via la Compétence **Focalisation** (avancée, Caractéristique = Force Mentale, spécialisée par Domaine/Vent).

**Procédure :**
1. Effectuer un **Test étendu de Focalisation** (chaque Round = 1 jet).
2. Quand le **DR cumulé atteint le NI du sort** choisi : la Focalisation est réussie.
3. Au **Round suivant**, lancer le sort avec les règles d'incantation normales, mais en considérant le NI du sort comme **0**.
4. Si le Test d'incantation échoue après une Focalisation réussie : l'énergie focalisée est perdue + Incantation Imparfaite Mineure (l'énergie se libère de l'emprise aethyrique).

> **Verbatim** (l.135) : « Quand votre DR atteint le NI du Sort choisi, vous avez réussi à focaliser suffisamment de magie pour le lancer. Pendant le prochain Round, vous pouvez lancer votre Sort en utilisant les règles d'Incantation normales, mais considérez le Niveau d'Incantation du Sort choisi comme étant de 0. »

Les Avantages **ne s'appliquent pas** aux Tests de Focalisation (contrairement aux Tests d'Incantation).

> **Verbatim** (l.128) : « Les Avantages en combat s'appliquent aux Tests d'Incantation, pas aux Tests de Focalisation. »

**Implémente :** [État calculé](../implemente.generated.md#4emagiefocalisation-test-etendu)

---

## Focalisation Critique

**Sources RAW :** `LDB 46 l.137-139`

### Règle

#### Le sort › Accumuler avant de lancer : la Focalisation

**Double réussi.** Tu peux lancer au Round suivant, quel que soit ton total. Lance sur les Imparfaites Mineures, sauf avec le Talent Harmonisation aethyrique. (LDB 46 l.139) <!-- id: focalisation-critique -->

### Preuves

Un **Critique** (double réussi) lors de la Focalisation signifie qu'un flux puissant a été concentré : le sort peut être lancé au Round suivant **quel que soit le DR cumulé atteint jusqu'alors**. Cependant, tant de magie concentrée si rapidement entraîne un contrecoup : lancer 1d100 sur le Tableau des Incantations Imparfaites Mineures, **sauf** si le Talent **Harmonisation aethyrique** est possédé.

> **Verbatim** (l.139) : « tant de magie concentrée si rapidement en un endroit entraîne un contrecoup magique : lancez 1d100 et consultez le Tableau des Incantations Imparfaites Mineures (voir p.234), sauf si vous possédez le Talent Harmonisation aethyrique (voir p.138). »

**Implémente :** [État calculé](../implemente.generated.md#4emagiefocalisation-critique)

---

## Maladresse de Focalisation

**Sources RAW :** `LDB 46 l.141-143`

### Règle

#### Le sort › Accumuler avant de lancer : la Focalisation

**Double raté, ou raté sur un multiple de 10.** Lance sur les Imparfaites Majeures. (LDB 46 l.143) <!-- id: maladresse-de-focalisation -->

### Preuves

La définition de **Maladresse est élargie** lors d'un Test de Focalisation : considérer comme Maladresse tout double **ou** tout résultat se terminant par un 0 au-delà de la Compétence : donc 00, 99, 90, 88, etc. Une Maladresse de Focalisation → Incantation Imparfaite **Majeure** (pas Mineure).

> **Verbatim** (l.143) : « Concentrer les Vents de la Magie en un flux important est dangereux. Considérez comme Maladresse tout double ou tout résultat terminant par un 0 au-delà de votre Compétence, donc 00, 99, 90, 88, etc. Si vous obtenez une Maladresse à un Test de Focalisation, vous subissez une Incantation Imparfaite. Lancez 1d100 et consultez le Tableau des Incantations Imparfaites Majeures. »

**Implémente :** [État calculé](../implemente.generated.md#4emagiemaladresse-de-focalisation)

---

## Interruptions de Focalisation

**Sources RAW :** `LDB 46 l.145-147`

### Règle

#### Le sort › Accumuler avant de lancer : la Focalisation

**On te blesse ou on te dérange.** Test de Calme Difficile (−20). Raté, tes DR sont perdus et tu lances sur les Imparfaites Mineures. (LDB 46 l.147)

### Preuves

La concentration est vitale pour focaliser. Si perturbé par quelque chose (bruits forts, Dégâts subis, lumières aveuglantes ou autres) : réussir un Test de **Calme Difficile (−20)** ou subir une **Incantation Imparfaite Mineure** et perdre **tous les DR accumulés** jusqu'alors au Test étendu de Focalisation.

> **Verbatim** (l.147) : « Si vous êtes perturbé par quelque chose – bruits forts, Dégâts subis, lumières aveuglantes ou autres –, vous devrez réussir un Test de Calme Difficile (−20) ou subir une Incantation Imparfaite Mineure et perdre tous les DR accumulés jusque-là au Test étendu de Focalisation. »

**Implémente :** [État calculé](../implemente.generated.md#4emagieinterruptions-de-focalisation)

---

## Repousser les Vents (armure et tenue)

**Sources RAW :** `LDB 46 l.153-155` ; troisième exemption (Sorcier du Chaos) `VDM 10 l.169`, gatée par la règle optionnelle `magie-vdm-incantation` (VDM 10 l.5)

### Règle

#### Ce qui aide ou gêne › Ta tenue

**Une armure en métal ou en cuir.** −1 DR à l'Incantation et à la Focalisation par Point d'Armure, sur ta localisation la mieux protégée. Le Domaine du Métal ignore le métal, celui des Bêtes ignore le cuir. (LDB 46 l.153, LDB 46 l.155)

**Une tenue qui ne va pas avec ton Vent, selon le MJ.** −1 DR à ces mêmes Tests. (LDB 46 l.153)

### Preuves

Porter les couleurs appropriées au Vent manipulé aide à l'attirer. C'est pourquoi la majorité des Magisters portent la tenue de leur Ordre.

**Pénalités :**
- **Tenue inappropriée** (« selon le MJ ») : −1 DR à tous les Tests d'Incantation et de Focalisation ; règle optionnelle `magie-tenue-du-vent`, éteinte par défaut, valeur maison : la tenue appropriée est une robe de sorcier liée au Domaine du Vent (`VDM 72 l.21`).
- **Armure en métal** (chargée de *Chamon*, le vent doré) : −1 DR par PA de la localisation **la mieux protégée** du corps, pour chaque PA d'armure portée.
- **Armure en cuir** (conserve des traces de *Ghur*, l'ambré) : même pénalité.

**Exemptions par Talent :**
- `Magie des Arcanes (Métal)` → peut porter des armures métalliques sans pénalité.
- `Magie des Arcanes (Bêtes)` → peut ignorer les pénalités des armures de cuir.
- `Magie du Chaos` (VDM 10 l.169, règle `magie-vdm-incantation`) → peut ignorer les pénalités des armures du Chaos.

> **Verbatim** (LDB 46 l.153) : « tout Lanceur de Sorts portant une armure subit une pénalité de -1 DR à tous ses Tests d'Incantation et de Focalisation, pour chaque PA sur la Localisation la mieux protégée du corps. »

**Implémente :** [État calculé](../implemente.generated.md#4emagierepousser-les-vents-armure-et-tenue)

---

## Dissipation / Contre-sort

**Sources RAW :** `LDB 46 l.157-159` · `LDB 13 l.108-110` — chanter une salve de dissipations est l'une des postures de la règle **OPTION** « Sur la défensive » (titre l.108) : elle range la Dissipation parmi les **Tests de défense**, qui gagnent +20 jusqu'au début du prochain Tour.

### Règle

#### Le sort › Contrer un sort

**Pendant qu'on le lance.** Test opposé de Langue (Magick). Gagné, le sort est dissipé. Perdu, il part avec le DR du Test opposé. Une fois par Round, si le sort te vise ou vise un point que tu vois, à autant de mètres que ta Force Mentale. (LDB 46 l.159)

### Preuves

Si un sort **vous cible** ou vise un point **visible** à une distance en mètres **égale** à votre Force Mentale, vous pouvez opposer le Test d'Incantation avec Langue (Magick), en chantant un **Contre-sort**. *(Échelle du plateau : 2 m par case — la portée RAW en mètres devient `floor(FM / 2)` cases, `counterspellCandidates`.)*

**Procédure :**
1. Effectuer un **Test opposé de Langue (Magick)**.
2. **Succès** : le sort est **dissipé**.
3. **Échec** : le sort se résout normalement, mais utilise le **DR du Test opposé** (le DR net : DR lanceur − DR contre-lanceur) pour déterminer si l'incantation a réussi.

**Limites :**
- On ne peut tenter de dissiper qu'un **seul sort chaque Round**.
- Les Prières (Bénédictions/Miracles) ne peuvent pas être dissipées — **INFÉRENCE** du mot « Sort » de l.159 (aucun passage n'énonce le cas des Prières, dont la résolution vit sous `LDB 40`), pas un verbatim.
- Le seul verrou RAW est **Force inéluctable** (l.32) : c'est l'un des **trois effets d'Incantation Critique au CHOIX** du lanceur (l.30-32), et il n'immunise qu'« si vous obtenez suffisamment de DR pour lancer votre Sort ». Les deux autres choix n'immunisent pas — « **Puissance totale** » (l.31) est explicitement dissipable. Avec ou sans choix, l'Incantation Critique renvoie au **Tableau des Incantations Imparfaites Mineures** (l.28), à moins du Talent Diction instinctive : le choix s'y ajoute (« Mais vous pouvez aussi choisir »).

> **Verbatim** (l.159) : « Si un Sort vous cible, ou vise un point que vous pouvez voir à une distance en mètres égale à votre Force Mentale, vous pouvez opposer le Test d'Incantation avec Langue (Magick), car vous chantez un Contre-sort. Effectuez un Test opposé de Langue (Magick). Sur un succès, vous dissipez le Sort ; sur un échec, le Sort utilise le DR du Test opposé pour déterminer si l'incantation a réussi normalement. Vous ne pouvez tenter de dissiper qu'un seul Sort chaque Round. »
> **Verbatim** (l.31-32) : « **Puissance totale :** le Sort est lancé, quels que soient son NI et votre DR obtenu, mais il peut être Dissipé. » / « **Force inéluctable :** si vous obtenez suffisamment de DR pour lancer votre Sort, il ne peut être Dissipé. »
> **Verbatim** (`LDB 13 l.110`) : « Qu'en est-il si vous souhaitez vous préparer à éviter ou parer les coups, à tenir une position défensive ou utiliser Langue (Magick) afin de lancer une salve de dissipations ? Pour votre Action, choisissez une Compétence que vous allez utiliser en défense et vous gagnerez un bonus de +20 à tous les Tests de défense que vous effectuerez jusqu'au début du prochain Tour. »

**Implémente :** [État calculé](../implemente.generated.md#4emagiedissipation-contre-sort)

---

## Dissiper des sorts permanents

**Sources RAW :** `LDB 46 l.161-165`

### Règle

#### Le sort › Contrer un sort

**Un sort déjà en place.** Action : Test étendu de Langue (Magick). Il prend fin quand le total de tes DR atteint son NI. À plusieurs, chacun fait son Test, ou un Test Soutenu si vous avez le même Domaine. (LDB 46 l.163, LDB 46 l.165)

### Preuves

Pour dissiper un sort à **effet durable** déjà en place :
- Action entière du dissipateur.
- **Test étendu de Langue (Magick)** : quand le DR cumulé atteint le NI du sort, il est dissipé.
- Plusieurs lanceurs sur le même sort : chacun lance séparément. S'ils utilisent le même Domaine, ils peuvent choisir d'effectuer un **Test Soutenu** à la place.

> **Verbatim** (l.163, l.165) : « Il faut pour cela effectuer un Test étendu de Langue (Magick). Quand votre DR atteint la NI du Sort, vous le dissipez avec succès. » / « Plusieurs lanceurs de Sorts tentant de dissiper le même Sort effectuent leur lancer séparément. S'ils incantent en utilisant le même Domaine, ils peuvent décider d'effectuer un Test Soutenu à la place. »

**Implémente :** [État calculé](../implemente.generated.md#4emagiedissiper-des-sorts-permanents)

---

## Durée des sorts

**Sources RAW :** `LDB 46 l.94-96`, `LDB 47 l.309`

### Règle

#### Le sort › Lancer

**Il dure.** Tu ne peux pas l'arrêter avant la fin de sa Durée, sauf en le dissipant. (LDB 46 l.96)

### Preuves

Un sort lancé avec succès reste actif pour sa **Durée** (indiquée dans la description du sort) à moins d'être dissipé. On **ne peut pas simplement mettre fin à ses sorts** déjà en jeu — il faut Dissiper.

Les durées se lisent :
- **Instantanée** : effet immédiat, pas de persistance.
- **N Rounds** (littéral ou formule `(Bonus de X) Rounds`).
- **N minutes / heures / jours** (horloge de campagne).
- **Jusqu'au lever du soleil** : durée jusqu'à la prochaine aube.
- **Marqueur « + »** en fin de Durée, en Rounds comme d'horloge (`LDB 47 l.309`) : quand le sort doit prendre fin, un Test de Force Mentale peut prolonger la Durée de +1 Round.

> **Verbatim** (`LDB 47 l.309`) : « **Remarque :** tous les Sorts marqués d'un « + » à la fin de leur Durée gagnent le texte supplémentaire suivant : lorsque le Sort doit prendre fin, vous pouvez effectuer un Test de Force Mentale pour prolonger la Durée pour +1 Round. »

> **Verbatim** (l.96) : « Si un Sort est lancé avec succès, il reste actif pour sa Durée à moins d'être dissipé. Vous ne pouvez pas simplement mettre fin à vos Sorts déjà en jeu, mais vous pouvez tenter de les Dissiper. »

**Implémente :** [État calculé](../implemente.generated.md#4emagieduree-des-sorts)

---

## Grimoires (lancer depuis le livre)

**Sources RAW :** `LDB 46 l.98-100`

### Règle

#### Les grimoires › Lancer un sort du livre

- **Le sort vient d'un Domaine que tu possèdes.** (LDB 46 l.100)
- **Garde les deux mains libres.** (LDB 47 l.21)
- **Son NI est doublé.** (LDB 46 l.100)

### Preuves

Un lanceur peut activer un sort depuis un **grimoire** si le sort appartient au Domaine qu'il possède, mais cela **double le Niveau d'Incantation** (NI × 2).

> **Verbatim** (l.100) : « Un lanceur de Sorts peut en activer un depuis un grimoire si le Sort appartient au Domaine qu'il possède, mais cela double le Niveau d'Incantation. »

**Implémente :** [État calculé](../implemente.generated.md#4emagiegrimoires-lancer-depuis-le-livre)

---

## Projectiles Magiques

**Sources RAW :** `LDB 46 l.102-104`

### Règle

#### Le sort › Lancer

**Projectile magique.** Dégâts du sort + DR + Bonus de Force Mentale − Bonus d'Endurance − armure. Inverse les chiffres de ton jet pour savoir où il touche. (LDB 46 l.104) <!-- id: projectile-magique -->

### Preuves

Les sorts indiqués *Projectile magique* suivent des règles de résolution spécifiques :

1. **Localisation atteinte** : déterminée en **inversant les dés** du Test de Langue (Magick), puis en consultant le Tableau des Localisations (LDB 13 l.133). Il n'y a **pas de « coup ciblé » libre** (RAW).
2. **Dégâts totaux** = Dégâts du sort + DR du Test de Langue (Magick) + Bonus de Force Mentale du lanceur.
3. Ces Dégâts sont **réduits normalement** par le Bonus d'Endurance et les PA de la cible.

- **Déviation d'un Critique de Projectile, RAW déduit, évaluation d'arbitre révisable, non entérinée** (#1595 c.6231943159, feuille 5) : la Blessure critique d'une Incantation Critique (« si le Sort inflige des Dégâts, il inflige également une Blessure Critique » — `LDB 46 l.30`) portée par un *Projectile magique* se dévie. La Déviation exige « une Blessure Critique issue d'une attaque visant un emplacement protégé par une armure » (`LDB 63 l.30`) ; le livre range les sorts parmi les attaques (« contre les Attaques magiques ou à distance » — `LDB 47 l.408`), le Projectile touche une Localisation et ses Dégâts « sont réduits normalement par l'Endurance et les PA de la cible » (`LDB 46 l.104`). La Blessure supplémentaire suit le recompte des Dégâts du sort à PA−n (voir `combat.md` [§ 5 Déviation Critique par l'armure](combat.md#5-déviation-critique-par-larmure-ldb-63)).
- **Sort qui ignore les PA, ou dont un Domaine contourne les PA** : **Lecture du silence, décision d'orchestrateur révisable, non entérinée** (#1595 c.6232294713, 2026-10-17) : sa Blessure critique se dévie, la Déviation se lisant sur la pièce (`LDB 63 l.13`, `l.30`, `l.21`) ; la lecture contraire est citable (`LDB 63 l.32`, `ADE II 21 l.347`) ; le livre écrit ses exclusions ailleurs (`EDO 82 l.27`, Impénétrable `LDB 63 l.76`). Blessure supplémentaire 0 ; Métal : [§ Domaine du Métal](#domaine-du-métal-chamon--vent-doré). Verbatims : `combat.md` [§ 5](combat.md#5-déviation-critique-par-larmure-ldb-63).
- **Sort Souffle, Projectile délivré par l'attaque de Souffle, lecture d'orchestrateur révisable, non entérinée** (#6109) : « Souffle est un *Projectile magique* dont les Dégâts sont égaux à votre Bonus d'Endurance » (`LDB 47 l.505`) ; *Flot de Corruption* « compte comme un *Projectile magique* avec des Dégâts équivalents à votre Bonus d'Endurance, et il ignore les PA » et porte les Traits Corrosif et Poison (`LDB 51 l.17`). Le Test opposé CT/Esquive du Souffle (`LDB 85 l.320`) décide qui est touché ; chaque cible touchée subit le total du Projectile (l.101), sur le DR tel qu'elle le subit (`LDB 85 l.302`, `LDB 10 l.1022`). La clause « Pour chaque tranche de +2 DR, vous pouvez augmenter les Dégâts de +2 » (`LDB 51 l.17`) est un bénéfice de Surincantation (`LDB 47 l.17`) : l'option du Sort (`damagePerSL`), payée sur le surplus au-delà du NI (#6288). Le Vomissement du Troll de bile joue ce sort (`TT 10 l.169`) : une Attaque gratuite à 3 Avantages (`LDB 85 l.445`), sans Test de Langue, dont les Dégâts sont le Bonus d'Endurance plus le Bonus de Force Mentale de la créature (l.101).

> **Verbatim** (l.104) : « Quand un Projectile magique est lancé avec succès et qu'il cible un autre Personnage, la Localisation atteinte est déterminée en inversant les dés lancés pour le Test de Langue (Magick). […] Le DR du Test de Langue (Magick) est ajouté aux Dégâts du Sort et à votre Bonus de Force Mentale pour déterminer le total de Dégâts infligés. Ces Dégâts sont réduits normalement par l'Endurance et les PA de la cible. »

**Implémente :** [État calculé](../implemente.generated.md#4emagieprojectiles-magiques)

---

## Composants / Ingrédients

**Sources RAW :** `LDB 46 l.110-117`

### Règle

#### Ce qui aide ou gêne › Un composant

**Le sacrifier en lançant.** Une Imparfaite Majeure devient Mineure, une Mineure n'a pas d'effet. Il est consumé dans tous les cas. (LDB 46 l.114)

**L'acheter.** Autant de pistoles que le NI, et pour un seul sort. (LDB 46 l.116)

### Preuves

Les lanceurs peuvent focaliser leur magie au moyen d'un **composant approprié** avant le déclenchement, protégeant contre les Incantations Imparfaites.

**Effets :**
- Toute **Incantation Imparfaite Majeure** devient une **Mineure**.
- Aucune **Incantation Imparfaite Mineure** n'a d'effet.
- Le composant est **consumé** (même sans Imparfaite).

**Coût :** pour les Sorts d'Arcane et de Domaine = NI du sort en **pistoles d'argent**. Les composants sont spécifiques à un sort (indiqués dans la liste de sorts du Domaine).

**Exceptions par Domaine :**
- **Magie Naturelle** : composants obligatoires pour tout lancement ; trouvables avec Savoir (Herboristerie) ou achetables 5 sous de cuivre chacun. (DR + 1 composants sur un jet réussi.)
- **Sorcellerie** : coût en **sous de cuivre** (NI du sort en sc, pas en pa) ; trouvables par Survie en extérieur (1 + DR composants). Sans composant = jet obligatoire sur Imparfaites Mineures.

> **Verbatim** (l.114) : « Si vous utilisez un composant quand vous incantez, toute Incantation Imparfaite Majeure devient une Incantation Imparfaite Mineure, et aucune Incantation Imparfaite Mineure n'a d'effet. Utilisé ainsi, le composant est consumé ou détruit par le processus, même si aucune Incantation Imparfaite n'a été obtenue. »

**Implémente :** [État calculé](../implemente.generated.md#4emagiecomposants-ingredients)

---

## Restrictions d'incantation (parole, unicité, ligne de vue)

**Sources RAW :** `LDB 46 l.119-124`

### Règle

#### Le sort › Lancer

**Il te faut.** Pouvoir parler, à voix haute, et voir ta cible, sauf si le sort dit le contraire. Bâillonné, étouffé ou sous l'eau, tu ne lances rien ; si ta voix est seulement gênée, le MJ rend le Test plus difficile. (LDB 46 l.120, LDB 46 l.124)

**Le même sort deux fois.** Impossible tant que le premier dure. (LDB 46 l.122)

**Plusieurs sorts sur la même cible.** Leurs effets ne s'additionnent pas : seuls comptent le meilleur bonus et le pire malus. (LDB 46 l.122)

### Preuves

- **Parole** : il faut être capable de parler (ni bâillonné, ni asphyxié, ni immergé) pour incanter. Voix inhibée → difficulté augmentée par le MJ. La Langue Magick doit être parlée (ou chantée pour le Domaine de la Lumière) clairement et **souvent à voix haute** — la magie est tout sauf subtile. Plus le NI est élevé, plus le sort est chanté fort.
- **Unicité** : chaque sort ne peut être **actif qu'une seule fois** simultanément. Il faut attendre la fin du sort ou sa Dissipation avant de le relancer.
- **Non-cumul des bonus** : les sorts fournissant des bonus ou pénalités **ne se cumulent pas**. Le **meilleur bonus** et la **pire pénalité** sont appliqués.
- **Ligne de vue** : sauf indication contraire, le lanceur doit **voir** sa cible.

> **Verbatim** (l.122) : « les Sorts fournissant des bonus ou des pénalités ne se cumulent pas. Au lieu de cela, le meilleur bonus et la pire pénalité sont appliqués à chaque Sort lancé sur vous. »

---

## Sorts de Contact en Combat

**Sources RAW :** `LDB 46 l.106-108`

### Règle

#### Le sort › Lancer

**Sort de contact, sur une cible qui refuse.** Puis Test opposé : ton Corps à corps (Bagarre) contre son Corps à corps ou son Esquive. Gagné, tu la touches. Un Projectile magique frappe à l'endroit que donne ce Test, chiffres inversés. (LDB 46 l.108)

### Preuves

Pour les sorts nécessitant de **toucher la cible** en combat (ou si la cible ne veut pas être touchée) :
1. Effectuer le Test d'Incantation.
2. Puis effectuer un **Test opposé de Corps à corps (Bagarre)** (vs Corps à corps ou Esquive de la cible).
3. Si le sort est un *Projectile magique*, le Test de Corps à corps (Bagarre) est utilisé pour déterminer la **Localisation** (à la place du Test de Langue Magick inversé).

Le livre ne dit pas ce que devient l'allié consentant, la cible sans défense ni le contact manqué : lectures maison, au champ `maison` de la règle `sort-de-contact` (`src/data/regles.json`).

**Implémente :** [État calculé](../implemente.generated.md#4emagiesorts-de-contact-en-combat)

---

## Avantages et Magie

**Sources RAW :** `LDB 46 l.126-128`

### Règle

#### Le sort › Lancer

**Tes Avantages.** Ils comptent à l'Incantation, pas à la Focalisation. +1 Avantage si la cible a déjà été visée ce Round par un sort du même Domaine. (LDB 46 l.128)

### Preuves

- Les Avantages en combat s'appliquent aux Tests d'**Incantation** (pas de Focalisation).
- Gain d'Avantage spécifique pendant l'incantation : si la cible a déjà été visée par un sort **du même Domaine** durant ce Round → +1 Avantage (le renforcement du Vent aide à focaliser la magie).

**Implémente :** [État calculé](../implemente.generated.md#4emagieavantages-et-magie)

---

## Attributs des domaines de la Magie des Couleurs (LDB 48)

### Règle

#### Les huit Couleurs › Ce que chaque sort ajoute

**À chaque sort réussi de ton Domaine**, en plus de l'effet du sort : (LDB 47 l.307)

| Domaine | Effet |
|---|---|
| **Bête** (Ghur) | Si tu veux, *Peur (1)* pendant 1d10 Rounds |
| **Cieux** (Azyr) | Les Dégâts ignorent les armures de métal, et sautent sur tous les autres à 2 mètres, sauf qui a *Magie des Arcanes (Cieux)* : un Projectile magique, ton Bonus de Force Mentale en Dégâts |
| **Feu** (Aqshy) | Si tu veux, 1 État *En Flammes* à chaque cible, sauf qui a *Magie des Arcanes (Feu)*. Et chaque État *En Flammes* à moins de ton Bonus de Force Mentale en mètres donne +10 pour focaliser et incanter |
| **Lumière** (Hysh) | Si tu veux, 1 État *Aveuglé* à chaque cible, sauf qui a *Magie des Arcanes (Lumière)*. Démons et morts-vivants prennent en plus ton Bonus d'Intelligence en Dégâts, sans compter Endurance ni armure |
| **Métal** (Chamon) | Les Dégâts ignorent l'armure de métal, et gagnent autant que ses PA là où ils frappent |
| **Mort** (Shyish) | Si tu veux, 1 État *Exténué* à chaque cible vivante. Un seul à la fois |
| **Ombres** (Ulgu) | Les Dégâts ignorent toute armure non magique |
| **Vie** (Ghyran) | +10 pour focaliser et incanter à la campagne ou dans la nature. Après l'effet du sort, les vivants perdent leurs États *Exténué* et *Hémorragique*. Les morts-vivants prennent en plus ton Bonus de Force Mentale en Dégâts, sans compter Endurance ni armure |

(LDB 48 l.9-11, LDB 48 l.104-106, LDB 48 l.199-201, LDB 48 l.300-302, LDB 48 l.397, LDB 48 l.497-499, LDB 48 l.586, LDB 48 l.686)

- **Ombres** : +20 en Discrétion tant que dure un sort de protection du Domaine. (VDM 51 l.5) <!-- 4e -->
- **Vie** : un *Fabriqué* ne compte pas comme un vivant. (VDM 39 l.7) <!-- 4e -->

**Le Mystique** peut prendre *Magie des Arcanes (Cieux)* au niveau Prophète, mais n'apprend que *Ironie du Destin*, *Maudit* et les trois *Signes d'Amul*. Pour le reste, il lui faut la Carrière de Sorcier. (LDB 48 l.112)

#### Les Skavens › Après un sort réussi

**À chaque sort réussi**, pendant 1d10 Rounds : (LRCC 23 l.183)

| Domaine | Effet |
|---|---|
| **Ruine** | +1 DR aux Tests d'Initiative et d'Agilité |
| **Peste** | Le Trait *Perturbant* |
| **Ruse** | Le Trait *Furtif* |

(LRCC 23 l.183, LRCC 23 l.285, LRCC 23 l.417)

### Preuves

> Ces Attributs s'appliquent **automatiquement** (ou de façon optionnelle selon le libellé « vous pouvez ») chaque fois qu'un sort **du Domaine concerné** est lancé avec succès. Ils complètent les règles d'incantation générales décrites ci-dessus (Test d'incantation, Focalisation, etc.). Les sorts d'Arcane communs (LDB 47) ou les Prières n'ont **pas** de Domaine assigné et ne bénéficient donc d'aucun Attribut.

**Sources RAW :** `LDB 48 l.9 / l.106 / l.201 / l.300 / l.397 / l.499 / l.586 / l.686` (Bête/Cieux/Feu/Lumière/Métal/Mort/Ombres/Vie)

**Implémente :** [État calculé](../implemente.generated.md#4emagieattributs-des-domaines-de-la-magie-des-couleurs-ldb-48)

---

### Domaine de la Bête (Ghur — Vent Ambre)

**Sources RAW :** `LDB 48 l.7`

> « Chaque fois que vous lancez avec succès un Sort du Domaine de la Bête, vous pouvez aussi gagner le Trait de créature Peur 1 (voir page 341) pour les 1d10 prochains Rounds. »

Effet post-incantation appliqué **au lanceur** : acquisition optionnelle de `Peur 1` pour `1d10` Rounds.

**Implémente :** [État calculé](../implemente.generated.md#4emagiedomaine-de-la-bete-ghur-vent-ambre)

---

### Domaine des Cieux (Azyr — Vent Céruléen)

**Sources RAW :** `LDB 48 l.104-106`

> « Les Sorts infligeant des Dégâts ignorent les PA des armures en métal, et se dirigent vers toutes les autres cibles dans les 2 mètres, à l'exception de ceux possédant le Talent Magie des Arcanes (Cieux), infligeant un nombre de Dégâts égal à votre Bonus de Force Mentale, traités comme un Projectile magique. »

**Implémente :** [État calculé](../implemente.generated.md#4emagiedomaine-des-cieux-azyr-vent-ceruleen)

---

### Domaine du Feu (Aqshy — Vent Rouge)

**Sources RAW :** `LDB 48 l.201`

> « Vous pouvez infliger +1 État Enflammé à quiconque ciblé par des Sorts du Domaine du Feu, à moins qu'il ne possède également le Talent Magie des Arcanes (Feu). Chaque État Enflammé situé à une distance en mètres égale à votre Bonus de Force Mentale ajoute +10 aux tentatives de Focalisation ou d'Incantation avec Aqshy. »

Double effet : (1) rider optionnel `+1 État Enflammé` sur chaque cible (sauf porteurs du Talent) ; (2) chaque état `Enflammé` actif à portée (≤ BFM mètres) octroie `+10` aux Tests de Focalisation/Incantation du lanceur.

**Implémente :** [État calculé](../implemente.generated.md#4emagiedomaine-du-feu-aqshy-vent-rouge)

---

### Domaine de la Lumière (Hysh — Vent Blanc)

**Sources RAW :** `LDB 48 l.300-302`

> « Vous pouvez infliger un État Aveuglé aux cibles des Sorts du Domaine de la Lumière, à moins qu'ils ne possèdent le Talent Magie des Arcanes (Lumière).
> Si une cible possède les Traits de créature Démoniaque ou Mort-vivant, les Sorts infligent une frappe supplémentaire avec un nombre de Dégâts égal à votre Bonus d'Intelligence qui ignore le Bonus d'Endurance et les PA. »

Double effet : (1) rider optionnel `+1 État Aveuglé` sur chaque cible (sauf porteurs du Talent) ; (2) frappe supplémentaire `BInt` dégâts ignorant BE+PA contre les cibles `Démoniaque` ou `Mort-vivant`.

**Implémente :** [État calculé](../implemente.generated.md#4emagiedomaine-de-la-lumiere-hysh-vent-blanc)

---

### Domaine du Métal (Chamon — Vent Doré)

**Sources RAW :** `LDB 48 l.397`

> « Les Sorts infligeant des Dégâts ignorent les PA des armures métalliques, et infligent un bonus de Dégâts égal au nombre de PA de l'armure métallique portée à n'importe quelle Localisation frappée. Donc, si votre Sort frappe un Bras protégé par 2 PA d'une armure métallique, il inflige +2 Dégâts supplémentaires et ignore les PA. »

- **Lecture du silence, décision d'orchestrateur révisable, non entérinée** (#1595 c.6232294713, 2026-10-17) : Déviation d'une Blessure critique de sort du Métal à un emplacement protégé par une armure métallique. Le bonus se fige à la frappe (« si votre Sort frappe un Bras protégé par 2 PA d'une armure métallique, il inflige +2 Dégâts supplémentaires et ignore les PA » — `LDB 48 l.397`), la Blessure Critique étant « issue d'une attaque » (`LDB 63 l.30`) : la Déviation n'ôte aucune Blessure, Blessure supplémentaire 0. Le texte ne dit pas si ce bonus se relit quand « vos PA sont à présent réduits de 1 Point » (`LDB 63 l.32`). Déviabilité même du cas : [§ Projectiles Magiques](#projectiles-magiques).

**Implémente :** [État calculé](../implemente.generated.md#4emagiedomaine-du-metal-chamon-vent-dore)

---

### Domaine de la Mort (Shyish — Vent Améthyste)

**Sources RAW :** `LDB 48 l.495`

> « Vous pouvez assigner +1 État Exténué à chaque cible vivante affectée par un Sort de ce Domaine. Une cible peut n'avoir qu'un seul État Exténué gagné de cette façon à la fois. »

Rider optionnel `+1 État Exténué` sur chaque cible vivante (sans limite par sort, mais une cible ne peut accumuler qu'un seul état `Exténué` issu de cet Attribut à la fois).

**Implémente :** [État calculé](../implemente.generated.md#4emagiedomaine-de-la-mort-shyish-vent-amethyste)

---

### Domaine des Ombres (Ulgu — Vent Gris)

**Sources RAW :** `LDB 48 l.582-586`, `VDM 51 l.5`, `ADE II 21 l.347`

> « De plus, les Sorts lancés depuis le Domaine des Ombres ignorent tous les PA non magiques. » — `LDB 48 l.586`

> « De plus, les Sorts lancés depuis le Domaine des Ombres qui infligent des Dégâts ignorent tous les Points d'Armure non magiques. » — `VDM 51 l.5`

> « L'armure magique protège également des attaques qui ignorent les protections des armures non magiques. » — `ADE II 21 l.347`

**Implémente :** [État calculé](../implemente.generated.md#4emagiedomaine-des-ombres-ulgu-vent-gris)

---

### Domaine de la Vie (Ghyran — Vent de Jade)

**Sources RAW :** `LDB 48 l.677-685`

> « Recevez un bonus de +10 aux lancers pour Incanter ou Focaliser dans un environnement rural ou sauvage. Les créatures vivantes – par exemple, les créatures ne possédant pas les Traits Démoniaque ou Mort-vivant – ciblées par des Sorts d'Arcane issus du Domaine de la Vie se voient retirer tous les États Exténué et Hémorragique, après que tous les autres effets ont été appliqués, alors que des flots magiques de vie les traversent. Les créatures avec le Trait de créature Mort-vivant, à l'inverse, subissent un nombre de Dégâts supplémentaires égal à votre Bonus de Force Mentale, ignorant le Bonus d'Endurance et les PA, si elles sont affectées par un Sort issu du Domaine de la Vie. »

Triple effet : (1) `+10` à Incanter/Focaliser en environnement rural/sauvage (bonus du lanceur) ; (2) toutes les cibles **vivantes** voient retirer leurs états `Exténué` et `Hémorragique` après application des effets ; (3) toutes les cibles `Mort-vivant` subissent `+BFM` dégâts ignorant BE+PA.

**Implémente :** [État calculé](../implemente.generated.md#4emagiedomaine-de-la-vie-ghyran-vent-de-jade)

---

**Voir aussi :** [Test d'incantation](#test-dincantation), [Focalisation](#focalisation-test-étendu), [Projectiles Magiques](#projectiles-magiques)

---

## Zone d'Effet (ZdE)

**Sources RAW :** `LDB 47 l.28`

### Règle

#### Le sort › Lire un sort

- **Portée « Vous »** : toi seul. « Contact » : touche la cible. (LDB 47 l.27)
- **ZdE** : tous ceux qui sont dans ce diamètre, amis compris. (LDB 47 l.28)
- **Cible « Spécial »** : la description l'explique. Tu ne peux pas en ajouter avec tes DR. (LDB 47 l.28)
- **Durée « + »** : quand le sort doit finir, un Test de Force Mentale le prolonge d'un Round. (LDB 47 l.309)

### Preuves

Les sorts marqués **ZdE** affectent tous les individus à l'intérieur de ce **diamètre** (pas d'un rayon). Diamètre typique : `(Bonus de Force Mentale) mètres`, valeur littérale, ou `Spécial`.

> **Verbatim** (LDB 47 l.28) : « Les Sorts marqués ZdE (Zone d'Effet) affectent tous les individus à l'intérieur de ce diamètre. »

**Implémente :** [État calculé](../implemente.generated.md#4emagiezone-d-effet-zde)

---

## Magie Elfique (Qhaysh)

**Sources RAW :** `LDB 45 l.87-91`

*Qhaysh* est le mélange de plusieurs Vents de Magie réunis en une énergie étincelante — la **Haute Magie** des elfes. Les hauts elfes expérimentent plusieurs Vents dans leur apprentissage avant que les plus prometteurs n'étudient Qhaysh. Les elfes sylvains se concentrent sur les Vents jade (Ghyran) et ambre (Ghur) ; les plus puissants étudient soit la Haute Magie, soit la Magie noire.

> **Verbatim** (LDB 45 l.89) : « C'est le mélange de plusieurs Vents de Magie réunis en une énergie étincelante et aveuglante. Cette magie est impressionnante et difficile, et les elfes affirment qu'elle dépasse les capacités du genre humain. »

**Implémente :** [État calculé](../implemente.generated.md#4emagiemagie-elfique-qhaysh)

---

## Magie Noire (Dhar)

**Sources RAW :** `LDB 45 l.93-97`, `LDB 50 l.5-9`, `LDB 50 l.61`, `EDOC 098 l.44-53, EDOC 099 l.3-5, EDOC 100 l.3-7`, `EDOC 101 l.5-13`, `EDOC 103 l.32-34`

*Dhar* (Magie noire) est la méthode **plus dangereuse** de lancer des sorts en utilisant plusieurs Vents simultanément (contrairement à Qhaysh). Pratiquée principalement par les enchanteurs maléfiques, nécromanciens et sorcières puissantes. Source de puissance brute mais souillée d'effets secondaires terribles — corruption, déformation physique et mentale surnaturelle.

*Dhar* se perçoit comme un bourbier stagnant pour ceux ayant la Seconde vue. Il se rassemble dans les endroits saturés de mal ou de corruption. Si dense, il peut se cristalliser en **malepierre**.

**Sources de *Dhar*** (`EDOC 098 l.46-53`) : malepierre, Sort de Magie noire, skaven ou du Chaos, site sacré du Chaos, pierre gardienne brisée, créature ou artefact imprégné, repaire de skavens, de nécromancien ou de vampire. Chacune donne de +1 à +3 DR aux Tests de **Focalisation (*Dhar*)** à proximité, selon sa puissance (« déterminé par le MJ »).

**Lancer avec *Dhar*** (`EDOC 100 l.3-7`) :

| Le Test | Ce qu'il coûte |
|---|---|
| Surincantation | un pas par **+1 DR** au-dessus du NI, et non par +2 DR |
| Double, en Focalisation ou en Langue (Magick) | une Influence corruptrice mineure |
| Résultat contenant un 8 | tous les êtres vivants à Force Mentale mètres : Influence corruptrice mineure et Incantation imparfaite mineure, un seul résultat pour tous |
| 88 | la même zone, Influence et Incantation imparfaite majeures |

> **Verbatim** (`EDOC 100 l.5`) : « Lorsque vous lancez des Sorts avec *Dhar*, des Surincantations se produisent pour chaque +1 DR obtenu au-dessus du Niveau d'Incantation du Sort, et non pour chaque +2 DR. »

> **Verbatim** (`CCF 14 l.29`) : « Any target who takes damage from a Lore of Dark Magic spell experiences the sorceress's vicious spite. In addition to Overcasting, any success with 3+ SL over the CN inflicts 2 x SL additional hits to the Body Hit Location with Damage equal to the base CN of the spell that ignores Armour Points. »

- **Attribut du Lore of Dark Magic** (`CCF 14 l.29`, VO) : une cible blessée, à 3 DR ou plus au-delà du NI, reçoit au Corps 2 × ces DR touches de plus, chacune aux Dégâts du NI, sans PA. Le livre ne dit pas quel « SL » se double : lu comme les DR au-delà du NI (maison, révisable).
- **Quatre Sorts** (`CCF 14 l.9-53`, VO) : *Arnzipal's Black Horror* (NI 13, Force Complexe (−10) ou 3 Blessures, le nuage dérive), *Doombolt* (NI 7, projectile +8, +4 de plus sur un Test de Langue (Magick) Difficile (−20), raté : Imparfaite Majeure), *Shroud of Despair* (NI 8, 1 État Exténué par DR, Calme Intermédiaire (+0) ou Brisé), *Word of Pain* (NI 7, Calme Complexe (−10) diminué des DR d'Incantation ; raté, autant de DR en moins à la Capacité de Combat et de Tir).

**Influence maléfique de Tzeentch** (`EDOC 101 l.5-13`) : dans une zone qu'il influence, un résultat contenant un 9 en Incantation ou en Focalisation coûte une Incantation imparfaite mineure et donne *Empreint de Magie* (+1 DR aux Sorts lancés à Bonus de Force Mentale mètres, une fois par lancement) jusqu'au début du prochain tour ; 99, une Incantation imparfaite majeure et une Horreur rose à 1d10 mètres.

**Option : Sorts du Chaos** (`EDOC 103 l.32-34`) : les ingrédients n'y protègent de rien ; tout double en Focalisation ou en Langue (Magick) fait perdre 1 Augmentation hors de la Carrière actuelle, à défaut un Talent d'une autre Carrière, à défaut 1d10 Intelligence.

**Domaines de Magie noire du Livre de base** (`LDB 50`) : Démonologie (l.7-57) et Nécromancie (l.59 et suivantes), quatre Sorts chacune.

**Voir aussi :** [Malepierre](#malepierre), [Magie Noire — LDB 50 (sorts)](#listes-de-sorts--à-transcrire-séparément)

**Implémente :** [État calculé](../implemente.generated.md#4emagiemagie-noire-dhar)

---

## Malepierre

**Sources RAW :** `LDB 45 l.99-105` · `LDB 19 l.40` (Exposition à la Corruption au contact/usage) · `LDB 19 l.51-53` (contact/usage prolongés, exposition modérée) · `LDB 46 l.167-176` (mécanique d'usage en Incantation/Focalisation).

### Règle

#### Ce qui aide ou gêne › La malepierre

**S'en servir pour lancer ou focaliser.** Ton DR est doublé, mais elle compte comme une Influence corruptrice, et t'expose à la Corruption. (LDB 46 l.176)

### Preuves

La **malepierre** est un éclat de magie pure dans le plan matériel — manifestation de l'essence du Chaos, très corruptrice. Facettes dures comme du silex, lueur verte désagréable. Propriétés :
- Contact direct : risque de maladie, folie, mutation.
- Ingestion même en petite quantité : transformation abominable garantie.
- Source d'énergie pour sorts et rituels (utilisée par cultistes du Chaos et skavens malgré les dangers).
- Utilisation **officiellement interdite** par les pouvoirs en place.
- `LDB 46 l.176` : « Un Sorcier utilisant une malepierre pour Incanter ou Focaliser double son DR
  pour les Tests appropriés. En plus, Incanter ou Focaliser à l'aide d'une malepierre entraîne une
  influence corruptrice. » — règle INCONDITIONNELLE (`engine/magic.ts:malepierreDR`), sans gate
  d'option. Seule la réserve FINIE de NI (`VDM 10 l.165`, `1 g = 20 NI`) relève de l'option
  `magie-vdm-incantation` (`TrappingData.niPerGram`/`niConsumedPerDR`).

**Implémente :** [État calculé](../implemente.generated.md#4emagiemalepierre)

---

## Magie Naturelle

**Sources RAW :** `LDB 45 l.111-113`, `LDB 48 l.788-794`

### Règle

#### Hors des Collèges › Magie naturelle

**Aucun sort sans composant.** Il se trouve près des villages : (LDB 48 l.790)

- **En cherchant de la nourriture** avec Savoir (Herboristerie) : 1 + DR composants. (LDB 48 l.792)
- **En l'achetant** : 5 sous l'un. (LDB 48 l.792)

### Preuves

Pratiquée en marge de l'Empire, en dehors des Collèges. Concerne l'espace entre le monde matériel et le royaume des esprits, le folklore et les esprits. Jadis répandue, pratiquement éradiquée par deux siècles de persécution.

**Règles spécifiques :**
- Les composants sont **obligatoires** pour tout lancement (partie intégrante du processus).
- Composants trouvables avec **Savoir (Herboristerie)** : DR + 1 composants sur un jet réussi de recherche de nourriture.
- Achat : **5 sous de cuivre** chacun.

**Voir aussi :** [Composants / Ingrédients](#composants--ingrédients)

---

## Sorcellerie (domaine hors-Collège)

**Sources RAW :** `LDB 45 l.115-117`, `LDB 49 l.5-7`

### Règle

#### Hors des Collèges › Sorcellerie

- **Focaliser ou lancer t'oblige à lancer sur la table des Incantations Imparfaites Mineures**, sauf avec un composant. (LDB 49 l.5)
- **Si un autre jet t'y envoie quand même**, le composant ne sert à rien. (LDB 49 l.5)
- **Chaque jet sur ces tables** te donne 1 point de Corruption. (LDB 49 l.5)
- **Si tu veux, 1 État *Hémorragique*** à chaque cible d'un sort du Domaine. (LDB 49 l.5)
- **Un composant** coûte le NI du sort en sous, ou se trouve avec Survie en extérieur : 1 + DR composants. (LDB 49 l.5)

### Preuves

La Sorcellerie n'est pas réellement malveillante mais a une réputation méritée de lien avec le mal. Les sorciers sont souvent autodidactes, utilisent plusieurs Vents, manquent de discipline et courent un risque considérable de corruption.

**Règles spécifiques du Domaine de Sorcellerie :**
- **Corruption obligatoire** : chaque fois qu'un jet est effectué sur le Tableau des Incantations Imparfaites (quelle que soit la cause), gagner **1 Point de Corruption**.
- **État Hémorragique infligeable** : on peut infliger 1 État Hémorragique à toute cible d'un sort du Domaine de Sorcellerie.
- **Imparfaite systématique** : focaliser ou lancer des Sorts de ce Domaine **nécessite systématiquement** un jet sur le Tableau des Incantations Imparfaites Mineures, à moins d'utiliser un composant. Si un jet sur le Tableau des Incantations Imparfaites doit malgré tout être effectué, le composant ne sert à rien : il n'en réduit pas la sévérité.
- **Composants bon marché** : NI du sort en **sous de cuivre** (au lieu des pistoles d'argent habituelles). Trouvables avec Survie en extérieur : 1 + DR composants.

> **Verbatim** (LDB 49 l.5) : « À chaque fois qu'un pratiquant de la Sorcellerie fait un jet sur le Tableau des Incantations Imparfaites, il gagne 1 Point de Corruption. »

**Implémente :** [État calculé](../implemente.generated.md#4emagiesorcellerie-domaine-hors-college)

---

## Magie skaven (LRCC 23)

**Sources RAW :** `LRCC 23 l.15`, `LRCC 23 l.37`, `LRCC 23 l.105`, `LRCC 23 l.107`, `LRCC 23 l.183`, `LRCC 23 l.285`, `LRCC 23 l.417`

### Règle

#### Les Skavens › Qui apprend quoi

| Lanceur | Carrière | Domaine |
|---|---|---|
| **Prophète gris** | Sorcier | Peste, Ruse ou Ruine, un seul |
| **Sorcier du clan Eshin** | Sorcier | Ruse |
| **Technomage** | Sorcier, après un niveau complet d'Ingénieur | Ruine |
| **Prêtre de la Peste** | Prêtre guerrier : *Magie mineure* au lieu de *Béni*, *Magie des Arcanes* au lieu d'*Invocation*. Langue (Magick) au premier niveau, Focalisation (Dhar) au deuxième | Peste |

(LRCC 23 l.19, LRCC 23 l.27)

- **Ces trois Domaines et leurs sorts mineurs** sont réservés aux Skavens. (LRCC 23 l.15, LRCC 23 l.37)
- **Le MJ décide** si un Skaven peut apprendre les sorts mineurs et d'Arcane ordinaires. (LRCC 23 l.15, LRCC 23 l.37)

#### Les Skavens › Amulettes de malepierre

**Avant de lancer ou de focaliser, un Skaven peut en avaler jusqu'à trois** : +2 DR chacune. (LRCC 23 l.33)

**Avec trois**, le DR du Test est d'abord doublé, puis tu ajoutes les 6 DR. Mais c'est comme lancer près d'une Influence malfaisante. (LRCC 23 l.33)

### Preuves

- **Listes propres** (`LRCC 23 l.15`) : les lanceurs skavens ont « leur propre liste » de sorts mineurs et d'Arcane ; l'accès aux Sorts d'Arcane communs (`LDB 47 l.303`) est laissé au MJ. Les Domaines de la Peste, de la Ruse et de la Ruine sont interdits aux non-skavens.
- **Magie mineure skaven** (`LRCC 23 l.37`) : choisie comme la Magie mineure ordinaire ; l'accès d'un skaven à la Magie mineure ordinaire (`LDB 47 l.39`) est laissé au MJ ; seuls les skavens apprennent la Magie mineure skaven. Six sorts : `LRCC 23 l.39`, `l.51`, `l.59`, `l.71`, `l.85`, `l.93`.
- **Magie des Arcanes skaven** (`LRCC 23 l.105`) : options supplémentaires de chaque Domaine skaven, sorts de Domaine « à tous les égards ».
- **Durée « + »** (`LRCC 23 l.107`) : même règle que `LDB 47 l.309` — « lorsque le sort doit prendre fin, vous pouvez effectuer un Test de Force Mentale pour en prolonger la durée de +1 Round ». Elle porte aussi sur une Durée d'horloge (`LRCC 23 l.311`, « (Bonus de Force Mentale) minutes+ »).
- **Effets de Domaine**, à chaque lancement réussi, pour 1d10 Rounds : Ruine, +1 DR aux Tests basés sur l'Initiative ou l'Agilité (`LRCC 23 l.183`) ; Peste, Trait Perturbant (`LRCC 23 l.285`) ; Ruse, Trait Furtif (`LRCC 23 l.417`).

**Arbitrage (règle 7)** : `magie-skaven-sorts-ordinaires` (`src/data/reglesOptionnelles.json`, maison), désactivée par défaut.

**Implémente :** [État calculé](../implemente.generated.md#4emagiemagie-skaven-lrcc-23)

---

## Listes de sorts — à transcrire séparément

Les catalogues de sorts (NI, portée, cible, durée, description mécanique) sont dans les fichiers source suivants. Ils ne sont **pas** dans ce fichier (volume trop important) :

| Fichier source | Contenu |
|---|---|
| `LDB 47 - Listes des sorts.md` | Sorts Mineurs, Sorts d'Arcane, Sorts de Domaine de chaque Collège (Feu, Lumière, Jade, Céleste, Ambre, Or, Métal, Ombres) |
| `LDB 48 - Magie des Couleurs.md` | Attributs de Domaine par Vent (règles spécifiques de Cieux, Métal, Ombres…) + sorts complémentaires |
| `LDB 49 - Sorcellerie.md` | Sorts de Magie Naturelle + Sorcellerie |
| `LDB 50 - Magie noire.md` | Sorts de Nécromancie + Démonologie |
| `LDB 51 - Magie du Chaos.md` | Sorts de Nurgle, Slaanesh, Tzeentch (LDB) |
| `EDO - Sorts de Tzeentch` | Sorts additionnels Tzeentch (`Source/Warhammer v4 - 1.0 L'ennemi dans l'Ombre/`) |

Les specs curées de tous ces sorts sont dans `src/data/spellspecs/` (une entrée par sort, couvrant les 243 sorts) — voir `src/engine/spellspec.ts`.

---


---

<!-- MDG-INTEGRATION -->

## Magie des mers — modificateurs des Vents en mer

**Sources RAW :** `MDG 11 l.7-15`

### Règle

#### Ce qui aide ou gêne › Les Vents en mer

| Domaine | En mer |
|---|---|
| **Bête** | Critiques et Maladresses aussi sur un résultat qui finit par 0 |
| **Feu** | −1 DR en Focalisation. +1 DR si tu focalises sur un bateau en flammes |
| **Cieux** | En Incantation, +1 DR par *Violente tempête*, −1 DR par *Calme plat* |
| **Vie** | DR de Focalisation doublés. Mais une Focalisation Critique donne une Incantation Imparfaite Majeure, ou Mineure avec *Harmonisation aethyrique* |

(MDG 11 l.9, MDG 11 l.11, MDG 11 l.13, MDG 11 l.15)

### Preuves

Le « Département des arts magiques maritimes » du collège du baron Henryk (Marienburg) prévient les apprentis que les Vents de Magie se rassemblent et soufflent de manière étrange sur les mers. Certains Vents sont plus difficiles à contrôler, d'autres déferlent en rafales écrasantes. Les modificateurs suivants s'appliquent aux Tests de **Focalisation** et d'**Incantation** en mer, par Domaine :

- **Domaine de la Bête (*Ghur*)** : la définition de Maladresse — et de Critique — est élargie pour les Sorts de ce Domaine. Les Incantations/Focalisations critiques **et** les Maladresses se produisent à la fois sur les **doubles** et sur les **résultats se terminant par un 0** (Ghur repose parmi les bêtes de l'abysse et peut réagir au lanceur).
- **Domaine du Feu (*Aqshy*)** : les Tests de **Focalisation** subissent **−1 DR** en mer (*Aqshy* est difficile à invoquer). **Exception** : si un bateau est actuellement rongé par les flammes, Focaliser *Aqshy* sur ce vaisseau donne **+1 DR** (en plus des bénéfices normaux des États *En flammes* appliqués au Domaine du Feu — cf. Attribut Feu LDB 48).
- **Domaine des Cieux (*Azyr*)** : météo-dépendant. Les Sorts du Domaine des Cieux lancés pendant une **Violente tempête** bénéficient de **+1 DR** aux Tests d'**Incantation** ; ceux lancés en période de **Calme plat** subissent **−1 DR** aux Tests d'**Incantation**.
- **Domaine de la Vie (*Ghyran*)** : *Ghyran* sature les mers (puissance facile pour un sorcier de Jade) mais fluctue. Les **DR des Tests de Focalisation sont doublés** sur les mers, mais une **Focalisation Critique** y donne une **Incantation Imparfaite Majeure** (au lieu de Mineure). Avec le Talent **Harmonisation aethyrique**, on lance sur le tableau des Incantations Imparfaites **Mineures** à la place.

> **Verbatim** (MDG 11 l.9) : « Pour les Sorts de ce Domaine, les Incantations et Focalisations critiques ainsi que les Maladresses se produisent à la fois sur les doubles et les résultats se terminant par un 0. »

> **Verbatim** (MDG 11 l.11) : « Les Tests de Focalisation pour ce Domaine subissent -1 DR. Cependant, si un bateau est en feu, *Aqshy* se précipite vers lui. Focaliser *Aqshy* sur un vaisseau actuellement rongé par les flammes donne +1 DR »

> **Verbatim** (MDG 11 l.13) : « Les Sorts du Domaine des Cieux lancés pendant une Violente tempête bénéficient de +1 DR sur les Tests d'Incantation. Les Sorts lancés en période de Calme plat subissent -1 DR sur les Tests d'Incantation. »

> **Verbatim** (MDG 11 l.15) : « Les DR des Tests de Focalisation sont doublés sur les mers, mais une Focalisation Critique donne une Incantation Imparfaite Majeure au lieu de Mineure. Si vous possédez le Talent *Harmonisation aethyrique*, faites un lancer sur le tableau des Incantations Imparfaites Mineures à la place. »

**Voir aussi :** [Focalisation (Test étendu)](#focalisation-test-étendu), [Focalisation Critique](#focalisation-critique), [Maladresse de Focalisation](#maladresse-de-focalisation), [Domaine du Feu (Aqshy — Vent Rouge)](#domaine-du-feu-aqshy--vent-rouge)

**Implémente :** [État calculé](../implemente.generated.md#4emagiemagie-des-mers-modificateurs-des-vents-en-mer)

---

## Sorts de magie des mers (collège du baron Henryk)

**Sources RAW :** `MDG 11 l.17-86`

Le collège du baron Henryk enseigne des Sorts particulièrement adaptés à la vie en mer, peu connus hors de Marienburg, rattachés aux Domaines de la **Vie** (*Ghyran*) et des **Cieux** (*Azyr*). Six sorts sont décrits (NI, portée, cible, durée, effet mécanique → transcrits dans [`catalogue-sorts.md`](catalogue-sorts.md)) :

- **Domaine de la Vie** — *Bourbier vivant* (NI 8 : enlise un navire, −2 Mouvement et −3 DR de Manœuvre, dégagement par Test étendu de Navigation) ; *Que d'eau, que d'eau* (NI 6 : purifie et remplit les tonneaux d'eau du navire) ; *Tourbillon* (NI 6 : crée un tourbillon dans la ZdE, agrandissable par Surincantation — Tourbillon / Puissant vortex / Maelstrom / Maelstrom primordial selon le DR).
- **Domaine des Cieux** — *Bienfait de Bel Shanaar* (NI 2 : +2 DR aux Tests d'Orientation du sorcier vers une destination connue) ; *Mer d'huile* (NI 10 : impose l'effet *Calme plat* du tableau Effet du vent sur la ZdE) ; *Solution de tir optimal de Niezlib* (NI 6 : +1 DR aux Tests pour tirer au canon depuis le navire).

Ces sorts manipulent des objets de jeu « navals » (navire, Manœuvre, tourbillon, Effet du vent, canon) propres aux règles maritimes de MDG ; seul *Bienfait de Bel Shanaar* (bonus d'Orientation) relève d'une mécanique générique RAW déjà supportée.

> **Verbatim** (MDG 11 l.31, *Bourbier vivant*) : « Tant qu'il est pris dans le bourbier, le bateau subit -2 à sa Caractéristique de Mouvement et ajuste sa Caractéristique de Manœuvre de -3 DR. »

> **Verbatim** (MDG 11 l.86, *Solution de tir optimal de Niezlib*) : « Pendant toute la durée du Sort, les Tests effectués pour tirer avec un canon bénéficient de +1 DR. »

**Voir aussi :** [Magie des mers — modificateurs des Vents en mer](#magie-des-mers--modificateurs-des-vents-en-mer), [Surincantation](#surincantation), [Zone d'Effet (ZdE)](#zone-deffet-zde)

**Implémente :** [État calculé](../implemente.generated.md#4emagiesorts-de-magie-des-mers-college-du-baron-henryk)

---

## Seconde vue (révision VDM)

> **Ruleset OPTIONNEL** (`VDM 10 l.5-7`) : VDM 10 propose des règles d'incantation qui **remplacent** celles du LDB (chap. 8 = Atlas folios 46-51) **si le groupe choisit de les activer** — c'est une règle optionnelle, module-gatée, jamais un remplacement forcé (doctrine « une entité, N livres, N variantes »). Verbatim (l.7) : « *Bien entendu, vous êtes libre d'utiliser celles que vous souhaitez.* » Les topics ci-dessous ne documentent QUE ce que VDM change ou ajoute par rapport aux topics LDB déjà présents plus haut dans cette fiche.

**Sources RAW :** `VDM 10 l.11`, `l.13`

Delta VDM sur la [Seconde Vue](#seconde-vue) du LDB : outre Intuition / Perception / Pistage, VDM ouvre la Seconde vue à **« d'autres Compétences »** pour obtenir des renseignements sur les Vents, et précise que le Talent est **inaliénable** (le lanceur ne peut en être privé), au risque d'être submergé par les Vents à un moment inopportun.

> **Verbatim** (VDM 10 l.11) : « il peut utiliser ce Talent et effectuer des Tests d'Intuition, de Perception, de Pistage ou d'autres Compétences pour obtenir des renseignements. »
> **Verbatim** (VDM 10 l.13) : « Les Personnages dotés de ce Talent, dont ils ne sauraient être privés, peuvent être conscients des Vents de Magie, ou même submergés par eux à un moment inopportun. »

**Voir aussi :** [Seconde Vue (LDB)](#seconde-vue), [Types de sorts](#types-de-sorts)

---

## Mémoriser des sorts (révision VDM)

**Sources RAW :** `VDM 10 l.19`

Delta VDM : le coût de mémorisation d'un sort est explicitement rattaché au montant de PX indiqué dans les Talents **`Magie mineure`** (sorts mineurs) ou **`Magie des Arcanes`** (sorts de Domaine).

> **Verbatim** (VDM 10 l.19) : « Les lanceurs de sorts les mémorisent en dépensant un montant de PX indiqué dans les Talents *Magie mineure* ou *Magie des Arcanes*. »

**Voir aussi :** [Mémoriser des sorts (LDB)](#mémoriser-des-sorts)

---

## Grimoires (révision VDM)

**Sources RAW :** `VDM 10 l.23`, `l.25`

Delta VDM sur les [Grimoires (LDB)](#grimoires-lancer-depuis-le-livre) : un grimoire contient **généralement quatre sorts d'un même Domaine** ; pour lancer depuis le livre, le lanceur doit avoir **ses deux mains libres** pour en feuilleter les pages. Le doublement du NI (déjà couvert par le LDB) est confirmé.

> **Verbatim** (VDM 10 l.23) : « Les grimoires sont des livres contenant des instructions pour lancer des Sorts, généralement quatre du même Domaine de Magie. »
> **Verbatim** (VDM 10 l.25) : « Il doit avoir ses deux mains libres pour en feuilleter les pages. Pour symboliser sa méconnaissance du Sort, son NI est doublé. »

**Voir aussi :** [Grimoires (LDB)](#grimoires-lancer-depuis-le-livre)

---

## Incantation Critique révisée (Puissance totale)

**Sources RAW :** `VDM 10 l.52`, `l.54`, `l.55`, `l.56`

### Règle

#### Quand ça tourne mal › Un double aux dés

**Double réussi.** Incantation critique : lance sur les Imparfaites Mineures, sauf avec le Talent Diction instinctive. Puis choisis : une Blessure critique en plus des Dégâts ; ou le sort part, et le chiffre des dizaines de ton jet s'ajoute à ton DR pour la Surincantation ; ou il ne peut pas être Dissipé. (VDM 10 l.52, VDM 10 l.54-56) <!-- remplace: incantation-critique --> <!-- 4e -->

### Preuves

Delta VDM sur l'[Incantation Critique (LDB)](#incantation-critique). Un double sur un Test d'incantation **réussi** entraîne une Incantation Critique : jet sur le Tableau des Incantations Imparfaites Mineures (sauf Talent `Diction instinctive`), et choix possible d'un des trois effets. **VDM redéfinit « Puissance totale »** : au lieu de « le sort est lancé quel que soit le DR », le sort est lancé ET le lanceur **ajoute le chiffre des dizaines de son lancer d'Incantation à son DR** pour obtenir une Surincantation. Les deux autres effets sont inchangés.

> **Verbatim** (VDM 10 l.54) : « **Incantation Critique :** si le Sort inflige des Dégâts, il inflige aussi une Blessure Critique. »
> **Verbatim** (VDM 10 l.55) : « **Puissance totale :** le Sort est lancé. Le lanceur peut ajouter le chiffre des dizaines de son lancer d'Incantation à son DR pour obtenir une Surincantation (voir page 23). »
> **Verbatim** (VDM 10 l.56) : « **Force inéluctable :** le Sort ne peut pas être Dissipé. »

**Voir aussi :** [Incantation Critique (LDB)](#incantation-critique), [Surincantation révisée (VDM)](#surincantation-révisée--tableau-de-surincantation-vdm)

---

## Projectiles magiques (révision VDM)

**Sources RAW :** `VDM 10 l.68`

### Règle

#### Le sort › Lancer

**Projectile magique.** Dégâts du sort + Bonus de Force Mentale − Bonus d'Endurance − armure. Inverse les chiffres de ton jet pour savoir où il touche. Le DR ne compte plus : c'est la Surincantation qui augmente les Dégâts. (VDM 10 l.68, VDM 10 l.198) <!-- remplace: projectile-magique --> <!-- 4e -->

### Preuves

Delta VDM sur les [Projectiles Magiques (LDB)](#projectiles-magiques). La localisation reste déterminée en **inversant le résultat** du Test d'Incantation (Tableau des Localisations). **VDM simplifie le calcul des Dégâts** : Dégâts totaux = **Dégâts du Sort + Bonus de Force Mentale du lanceur** — le DR du Test d'Incantation **n'est plus ajouté** (le LDB ajoutait sort + DR + BFM). Endurance et PA de la cible sont retranchés comme d'habitude.

> **Verbatim** (VDM 10 l.68) : « Pour calculer les Dégâts, ajoutez le Bonus de Force Mentale du lanceur aux Dégâts du Sort. »

**Voir aussi :** [Projectiles Magiques (LDB)](#projectiles-magiques), [Sorts de Contact en Combat](#sorts-de-contact-en-combat)

---

## Vortex aléatoires (nouveau — VDM)

**Sources RAW :** `VDM 10 l.72`, `l.74`, `l.78`, `l.79`, `l.82`, `l.84` (table)

### Règle

#### Quand ça tourne mal › Les Vortex aléatoires

1. **Il apparaît.** Tout près de toi, sans te toucher. Choisis une direction et fais un Test de Force Mentale Accessible (+20). (VDM 10 l.78)
2. **Il part.** Réussi : 2d10 mètres dans ta direction. Raté : dans une direction au hasard. Il frappe tout sur son chemin, toi compris. (VDM 10 l.79)
3. **Chaque Round ensuite,** à la fin de ton tour : 2d10 mètres, dans la direction que donne la table, jusqu'à la fin de la Durée. (VDM 10 l.82)

| 1d10 | Résultat |
|---|---|
| 1 | Il disparaît. |
| 2 | Nord. Sans grille : tu choisis. |
| 3 | Nord-est. Sans grille : tu choisis. |
| 4 | Est. Sans grille : tu choisis. |
| 5 | Il ne bouge pas. Sans grille : tu choisis. |
| 6 | Sud-est. Sans grille : il ne bouge pas. |
| 7 | Sud. Sans grille : le MJ choisit. |
| 8 | Sud-ouest. Sans grille : le MJ choisit. |
| 9 | Ouest. Sans grille : le MJ choisit. |
| 10 | Nord-ouest. Sans grille : le MJ choisit. |

(VDM 10 l.88-97)

### Preuves

Nouveauté VDM : certains sorts portent *« Vortex aléatoire »* dans leur description — un maelstrom d'énergie magique échappant au contrôle du lanceur, qui peut dévier vers le lanceur ou ses alliés, à effet durable et déplacement aléatoire chaque Round. Fonctionnement :

1. Test d'Incantation réussi → le vortex est invoqué ; sa **Zone d'Effet est adjacente au lanceur mais ne le touche pas**. Le lanceur choisit une direction et effectue un Test de **Force Mentale Accessible (+20)** pour la trajectoire initiale.
2. Test réussi → la ZdE s'écarte immédiatement de **2d10 mètres** dans la direction choisie ; échec → déplacement immédiat dans une direction **aléatoire**. Dans les deux cas, le vortex impacte tout sur son chemin (**y compris le lanceur**).
3. À chaque Round suivant, à la fin du tour du lanceur, le vortex se déplace de **2d10 mètres** dans une direction aléatoire. Un **1** au dé de direction fait disparaître prématurément le vortex ; sinon il continue jusqu'à la fin de la Durée du Sort.

> **Verbatim** (VDM 10 l.72) : « Un *Vortex aléatoire* est généralement très dangereux, car il peut dévier en direction du lanceur ou de ses alliés. »
> **Verbatim** (VDM 10 l.78) : « il invoque un vortex. La Zone d'Effet est adjacente au lanceur, mais ne le touche pas. Il choisit alors une direction et effectue un Test de **Force Mentale Accessible (+20)** pour déterminer la trajectoire initiale. »
> **Verbatim** (VDM 10 l.79) : « Si le Test est réussi, la Zone d'Effet s'écarte immédiatement de 2d10 mètres du lanceur dans la direction choisie. »
> **Verbatim** (VDM 10 l.82) : « Obtenir 1 sur le dé de direction aléatoire conduit à la disparition prématurée du vortex. »

**Tableau de mouvements du vortex (d10, recopié verbatim VDM 10 l.84-97) :**

| Lancer | Direction du mouvement – Sur une grille | Direction du mouvement – De manière abstraite |
|--------|------------------------------------------|-----------------------------------------------|
| 1 | Disparition du vortex | Disparition du vortex |
| 2 | Nord | Le lanceur choisit une direction |
| 3 | Nord-est | Le lanceur choisit une direction |
| 4 | Est | Le lanceur choisit une direction |
| 5 | Le vortex ne bouge pas | Le lanceur choisit une direction |
| 6 | Sud-est | Le vortex ne bouge pas |
| 7 | Sud | Le MJ choisit une direction |
| 8 | Sud-ouest | Le MJ choisit une direction |
| 9 | Ouest | Le MJ choisit une direction |
| 10 | Nord-ouest | Le MJ choisit une direction |

**Voir aussi :** [Zone d'Effet (ZdE)](#zone-deffet-zde), [Durée des sorts](#durée-des-sorts)

---

## Sorts de Contact — bâton enchanté (ajout VDM)

**Sources RAW :** `VDM 10 l.103`, `VDM 73 l.11`, `VDM 73 l.13`

### Règle

#### Le sort › Lancer

**Bâton enchanté.** Il touche à ta place, avec son Allonge : prends la Compétence de Corps à corps qui lui va, comme Armes d'hast. Il ne fait pas de Dégâts de plus. (VDM 10 l.103) <!-- 4e -->

### Preuves

Ajout VDM aux [Sorts de Contact en Combat (LDB)](#sorts-de-contact-en-combat). Le socle reste : Test d'Incantation réussi, puis **Test opposé de Corps à corps (Bagarre)** contre Corps à corps ou Esquive (localisation d'un *Projectile magique* déterminée par ce test). VDM ajoute que certains objets magiques (ex. bâtons enchantés) permettent de profiter de leur **allonge** : on remplace alors le Test de Corps à corps (Bagarre) par un Test de **Corps à corps plus approprié** (ex. *Corps à corps (Arme d'hast)* pour un bâton enchanté). Ce test sert **uniquement** à toucher la cible avec l'objet — ce n'est **pas** une attaque infligeant des Dégâts en plus des effets du Sort.

> **Verbatim** (VDM 10 l.103) : « Certains objets magiques, comme des bâtons enchantés, permettent à un lanceur de sorts de profiter de leur allonge quand ils lancent des Sorts de contact. »

**NI :** un bâton enchanté **porté** réduit de 1 le NI des Sorts de son Domaine associé (minimum 0), et de tout Sort d'Arcane.

> **Verbatim** (`VDM 73 l.11`) : « Tant qu'un lanceur de sorts porte un bâton enchanté, il réduit de 1 le NI des Sorts du Domaine associé, jusqu'à un minimum de 0. Ceci s'applique également à n'importe quel Sort d'Arcane qu'il lance. »

**Bâton qui attire *Dhar* :** tant qu'il est porté, un Test contre la Corruption par jour, Exposition Mineure.

> **Verbatim** (`VDM 73 l.13`) : « Autrement dit, les sorciers qui manipulent plus d'un vent doivent utiliser un bâton qui est propre à chaque vent, ou bien qui attire Dhar. Ce dernier est source d'Exposition Mineure à la Corruption (**WFJDR**, page 182) et tant que le lanceur de sorts le porte, il doit effectuer un Test contre la Corruption une fois par jour. »

**Implémente :** [État calculé](../implemente.generated.md#4emagiesorts-de-contact-baton-enchante-ajout-vdm)

**Voir aussi :** [Sorts de Contact en Combat](#sorts-de-contact-en-combat)

---

## Test de Focalisation révisé (réserve d'énergie)

**Sources RAW :** `VDM 10 l.131`, `l.133`, `l.137`, `l.139`, `l.141`

### Règle

#### Le sort › Accumuler avant de lancer : la Focalisation

**Focaliser.** Action : Test étendu de Focalisation. Chaque DR gagné baisse de 1 le NI du sort, jusqu'à 0. Lance quand tu veux ; si ce lancer échoue, tout est perdu et tu lances sur les Imparfaites Mineures. Ce qui reste après un lancer est perdu, et ne sert pas à la Surincantation. (VDM 10 l.131, VDM 10 l.133, VDM 10 l.135, VDM 10 l.137) <!-- remplace: focaliser --> <!-- 4e -->

**Tu arrêtes pour faire autre chose.** Vide d'abord ta réserve, pour une Action au début de ton tour. Sinon, compte-le comme un dérangement. (VDM 10 l.139, VDM 10 l.141) <!-- 4e -->

### Preuves

**Changement majeur VDM** sur la [Focalisation (LDB)](#focalisation-test-étendu) (« une Focalisation plus intéressante », intro VDM 10 l.7). Le modèle passe d'un « DR cumulé qui doit atteindre le NI puis lancer à NI 0 » à une **réserve d'énergie** : le lanceur choisit le Vent à canaliser, dépense une Action pour un **Test étendu de Focalisation**, et **chaque DR obtenu réduit le NI du sort de 1, jusqu'à un minimum de 0**. Quand il juge la réserve suffisante, il effectue son Test d'Incantation en lançant au **NI réduit** ; toute énergie excédentaire est perdue une fois le sort lancé. Un échec du Test d'Incantation après Focalisation → énergie perdue + Incantation Imparfaite Mineure.

- L'énergie canalisée **ne peut pas** servir à surincanter un sort (mais réduire assez le NI rend la Surincantation plus probable).
- Interrompre la Focalisation pour autre chose que lancer le sort est une **Interruption** (`VDM 10 l.139`), jouée à la fin du tour ; une Action de plus (`ADE II 21 l.236`), même passée à focaliser, n’efface pas l’Interruption qu’une autre Action du même tour a causée ; le lanceur peut prendre une Action en début de tour pour **évacuer en sécurité** l'énergie accumulée.

> **Verbatim** (VDM 10 l.131) : « Chaque DR s'ajoute à une réserve spéciale d'énergie que le Personnage peut utiliser pour réduire le NI de tout Sort qu'il est capable de lancer en se servant du Vent canalisé. »
> **Verbatim** (VDM 10 l.133) : « Chaque DR obtenu de cette manière réduit le NI d'un Sort de 1, jusqu'à un minimum de 0. Une fois que le Personnage pense avoir amassé suffisamment d'énergie, il doit faire un Test d'Incantation, lançant ainsi le Sort au NI réduit. Toute énergie supplémentaire est perdue une fois que le Sort est lancé. »
> **Verbatim** (VDM 10 l.137) : « L'énergie canalisée ne peut pas être utilisée pour surincanter un Sort, même si, bien sûr, réduire suffisamment le NI d'un Sort rendra la Surincantation plus probable. »

**Voir aussi :** [Focalisation (LDB)](#focalisation-test-étendu), [Interruptions de Focalisation](#interruptions-de-focalisation), [Surincantation révisée (VDM)](#surincantation-révisée--tableau-de-surincantation-vdm)

---

## Focalisation Critique révisée (VDM)

**Sources RAW :** `VDM 10 l.145`

### Règle

#### Le sort › Accumuler avant de lancer : la Focalisation

**Double réussi.** Ajoute ton Bonus de Force Mentale à tes DR. Lance sur les Imparfaites Mineures, sauf avec le Talent Harmonisation aethyrique. (VDM 10 l.145) <!-- remplace: focalisation-critique --> <!-- 4e -->

### Preuves

Delta VDM sur la [Focalisation Critique (LDB)](#focalisation-critique). Un double **réussi** au Test de Focalisation permet d'ajouter **immédiatement un DR bonus égal au Bonus de Force Mentale** au Test étendu de Focalisation (le LDB, lui, autorisait à lancer le sort au Round suivant quel que soit le DR cumulé). Le lanceur doit aussi jeter sur le Tableau des Incantations Imparfaites Mineures, **sauf** s'il possède le Talent `Harmonisation aethyrique`.

> **Verbatim** (VDM 10 l.145) : « il peut immédiatement ajouter au Test étendu de Focalisation un DR bonus égal à son Bonus de Force Mentale. Il doit également faire un lancer sur le Tableau des Incantations Imparfaites Mineures, sauf s'il possède le Talent *Harmonisation aethyrique*. »

**Voir aussi :** [Focalisation Critique (LDB)](#focalisation-critique)

---

## Maladresse de Focalisation révisée (VDM)

**Sources RAW :** `VDM 10 l.149`

### Règle

#### Le sort › Accumuler avant de lancer : la Focalisation

**Double raté.** Lance sur les Imparfaites Mineures. (VDM 10 l.149) <!-- remplace: maladresse-de-focalisation --> <!-- 4e -->

### Preuves

Delta VDM sur la [Maladresse de Focalisation (LDB)](#maladresse-de-focalisation). VDM **simplifie** la définition (Maladresse = simplement **un double raté** au Test étendu de Focalisation ; le LDB élargissait aux résultats terminant par 0 : 00, 99, 90, 88…) **et adoucit la conséquence** : le jet se fait sur le Tableau des Incantations Imparfaites **Mineures** (le LDB envoyait sur les **Majeures**).

> **Verbatim** (VDM 10 l.149) : « Si le lanceur de sorts rate un Test étendu de Focalisation et obtient un double, il commet une Maladresse : il doit effectuer un lancer sur le Tableau des Incantations Imparfaites Mineures. »

**Voir aussi :** [Maladresse de Focalisation (LDB)](#maladresse-de-focalisation)

---

## Influences malveillantes (révision VDM)

**Sources RAW :** `VDM 10 l.157`, `l.159`

### Règle

#### Quand ça tourne mal › Un double aux dés

**Jet raté près d'une Influence corruptrice.** Lance sur les Imparfaites Mineures, ou sur les Majeures si le jet en donnait déjà une Mineure. (VDM 10 l.157) <!-- remplace: influence --> <!-- 4e -->

### Preuves

**Changement VDM** sur les [Influences Malfaisantes « le 8 » (LDB)](#influences-malfaisantes-le--8-). À proximité d'une Influence corruptrice, VDM **abandonne le mécanisme du dé des unités à 8** : désormais **tout lancer raté** (Test d'Incantation ou de Focalisation) impose un jet sur le Tableau des Incantations Imparfaites Mineures. Si le Test aboutissait déjà à un jet sur les Mineures (ex. Focalisation Critique, Maladresse de Focalisation), il se fait **à la place sur les Majeures**. Précision : les lanceurs de **Domaines sombres** ne sont pas eux-mêmes considérés comme une Influence malveillante pour leurs propres Tests.

> **Verbatim** (VDM 10 l.157) : « Tout lancer raté impose au Personnage un lancer sur le Tableau des Incantations Imparfaites Mineures. »
> **Verbatim** (VDM 10 l.159) : « Les lanceurs de sorts qui utilisent des Domaines sombres ne sont pas considérés comme étant des Influences malveillantes pour ce qui est de leurs propres Tests d'Incantation et de Focalisation. »

**Voir aussi :** [Influences Malfaisantes (LDB)](#influences-malfaisantes-le--8-), [Malepierre (révision VDM)](#malepierre-révision-vdm--consommation)

---

## Malepierre (révision VDM — consommation)

**Sources RAW :** `VDM 10 l.163`, `l.165`

### Règle

#### Ce qui aide ou gêne › La malepierre

**Elle s'use.** Un gramme disparaît pour 20 NI d'énergie donnés. (VDM 10 l.165) <!-- 4e -->

### Preuves

Delta VDM sur la [Malepierre (LDB)](#malepierre). L'usage de malepierre **double tout DR** obtenu aux Tests d'Incantation ou de Focalisation, mais exerce une Influence corruptrice dangereuse et compte comme **Influence malveillante** (cf. topic ci-dessus). VDM ajoute une **règle de consommation chiffrée** : il faut suivre le nombre de NI qu'un morceau peut fournir avant épuisement — **1 gramme de malepierre ≈ 20 NI d'énergie magique**.

> **Verbatim** (VDM 10 l.163) : « Un lanceur de sorts qui utilise de la malepierre double tout DR qu'il obtient lors de Tests d'Incantation ou de Focalisation. »
> **Verbatim** (VDM 10 l.165) : « Habituellement, 1 gramme de malepierre équivaut à 20 NI d'énergie magique. »

**Voir aussi :** [Malepierre (LDB)](#malepierre), [Influences malveillantes (VDM)](#influences-malveillantes-révision-vdm)

---

## Repousser les Vents (ajouts VDM)

**Sources RAW :** `VDM 10 l.169`

### Règle

#### Ce qui aide ou gêne › Ta tenue

**Sorcier du Chaos.** Il porte une armure du Chaos sans malus. (VDM 10 l.169) <!-- 4e -->

### Preuves

Ajouts VDM à [Repousser les Vents (LDB)](#repousser-les-vents-armure-et-tenue). Le socle reste : **−1 DR** aux Tests d'Incantation et de Focalisation **par PA** sur la Localisation la mieux protégée (métal = *Chamon*, cuir = *Ghur*), exemptions `Magie des Arcanes (Métal)` pour le métal et `Magie des Arcanes (Bête)` pour le cuir. VDM ajoute : les **Sorciers du Chaos peuvent porter des armures du Chaos sans pénalité**, et le MJ peut décider que d'autres tenues sont inappropriées et imposer des pénalités similaires.

> **Verbatim** (VDM 10 l.169) : « Les Sorciers du Chaos peuvent porter des armures du Chaos sans pénalité. »

**Voir aussi :** [Repousser les Vents (LDB)](#repousser-les-vents-armure-et-tenue)

---

## Dissipation (ajouts VDM)

**Sources RAW :** `VDM 10 l.186`

### Règle

#### Le sort › Contrer un sort

**Ton propre sort.** +1 DR à ce Test. (VDM 10 l.186) <!-- 4e -->

### Preuves

Ajout VDM à la [Dissipation / Contre-sort (LDB)](#dissipation--contre-sort) et à [Dissiper des sorts permanents](#dissiper-des-sorts-permanents). Le socle reste inchangé (Test opposé de Langue (Magick), une seule tentative par Round ; sorts permanents = Test étendu jusqu'à ce que le DR cumulé atteigne le NI ; plusieurs dissipateurs d'un même Domaine peuvent faire un **Test Soutenu**). VDM ajoute un bonus : un lanceur qui **dissipe son propre Sort** reçoit **+1 DR** au Test de Langue (Magick).

> **Verbatim** (VDM 10 l.186) : « Un lanceur de sorts qui dissipe son propre Sort reçoit un bonus de +1 DR au Test de Langue (Magick). »

**Voir aussi :** [Dissipation / Contre-sort (LDB)](#dissipation--contre-sort), [Dissiper des sorts permanents](#dissiper-des-sorts-permanents)

---

## Domaines magiques multiples (nouveau — VDM)

**Sources RAW :** `VDM 10 l.190`, `l.192`

### Règle

#### Apprendre › Plusieurs Domaines

- **Un Elfe** peut apprendre autant de Domaines que son Bonus de Force Mentale. Avant chaque nouveau : 20 Augmentations en Focalisation et 8 sorts du précédent. (VDM 10 l.190) <!-- 4e -->
- **N'importe qui** peut ajouter à son Domaine un seul Domaine sombre. (VDM 10 l.192) <!-- 4e -->

### Preuves

Nouveauté VDM. Un lanceur **elfe** peut apprendre un nombre de **Domaines magiques égal à son Bonus de Force Mentale**. Il ne peut acheter un nouveau Talent `Magie des Arcanes` qu'après avoir dépensé **au moins 20 Améliorations dans la Compétence Focalisation** ET **appris 8 Sorts du Domaine précédent**. Par ailleurs, **n'importe quel** lanceur peut apprendre **un unique Domaine sombre** en plus d'un autre Domaine.

> **Verbatim** (VDM 10 l.190) : « Un lanceur de sorts elfe peut apprendre un nombre de Domaines magiques égal à son Bonus de Force Mentale. »
> **Verbatim** (VDM 10 l.192) : « N'importe quel lanceur de sorts peut apprendre un unique Domaine sombre en plus d'un autre Domaine. »

**Voir aussi :** [Magie Elfique (Qhaysh)](#magie-elfique-qhaysh), [Magie Noire (Dhar)](#magie-noire-dhar)

---

## Plusieurs Domaines (HEPG)

**Sources RAW :** `HEPG 35 l.23-31`, `HEPG 41 l.11-15`

Un mage elfe pratique plusieurs *Magie des Arcanes*. Un Sort d'Arcane commun se retient **sous un Domaine**, celui où il est acheté :

- il prend l'attribut de ce Domaine, et se focalise par la Compétence *Focalisation* qui le canalise ;
- retenu sous deux Domaines, il s'achète deux fois : chaque achat compte pour le **prix** du suivant, mais le seuil de sorts d'un nouveau Domaine demande des sorts **différents** ;
- au lancement, le mage choisit entre les attributs des Domaines où il l'a retenu.

Seuils avant un nouveau Domaine : 10 Augmentations de Focalisation et 4 sorts du Domaine précédent en Ulthuan, 20 et 8 ailleurs. L'exemption d'armure (métal pour le Métal, cuir pour la Bête) ne vaut qu'au Sort lancé dans ce seul Domaine.

> **Verbatim** (HEPG 35 l.25) : « However, if you later went on to learn spells from the Lore of Heavens, they would need to be new, different spells. »
> **Verbatim** (HEPG 35 l.27) : « if you learn the Arcane Lore spell *Bolt* as part of your training in the Lore of Fire you ought to record it as *Bolt (Fire)* »
> **Verbatim** (HEPG 35 l.27) : « it would be *Bolt (Heavens)* and count as a new spell in terms of calculating how much XP it costs to learn. »
> **Verbatim** (HEPG 35 l.29) : « you could select from several Lore Attributes when casting it. »
> **Verbatim** (HEPG 41 l.11) : « these exceptions only apply if the caster is solely using the particular Wind of Magic and Lore of Magic that the exception would normally apply to. »

**Voir aussi :** [Domaines magiques multiples](#domaines-magiques-multiples-nouveau--vdm), [Repousser les Vents](#repousser-les-vents-armure-et-tenue), [Sorts à deux Vents (HEPG)](#sorts-à-deux-vents-hepg)

**Implémente :** [État calculé](../implemente.generated.md#4emagieplusieurs-domaines-hepg)

---

## Sorts à deux Vents (HEPG)

**Sources RAW :** `HEPG 37 l.5-11`, `HEPG 35 l.33-35`

Un Sort d'Arcane elfique réunit plusieurs Vents. Il s'achète quand on pratique le Domaine de **chacun** et qu'on en a chaque Focalisation, et il se compte au dernier Domaine appris. À l'usage :

- **Focalisation** : la Compétence la plus faible des Vents réunis ;
- **abondance ou rareté d'un Vent** : la condition la moins favorable ;
- **attribut de Domaine** : au choix parmi ses Vents, le premier listé à défaut ;
- **armure** : aucune exemption (`HEPG 41 l.13`).

> **Verbatim** (HEPG 37 l.5) : « These Elven Arcane spells may be purchased once you are capable of channelling all the Winds of Magic required to power the spell and once you have purchased all the *Arcane Magic (Lore)* Talents pertaining to those Winds. »
> **Verbatim** (HEPG 37 l.7) : « should any modifiers apply due to the abundance or scarcity of a particular Wind of Magic in a particular circumstance, the least favourable condition is applied. »
> **Verbatim** (HEPG 37 l.11) : « you may choose a Lore Attribute from either of their listed Winds' Lores. »

**Voir aussi :** [Plusieurs Domaines (HEPG)](#plusieurs-domaines-hepg), [Test de Focalisation révisé](#test-de-focalisation-révisé-réserve-dénergie)

**Implémente :** [État calculé](../implemente.generated.md#4emagiesorts-a-deux-vents-hepg)

---

## Haute Magie : apprentissage et incantation (HEPG)

**Sources RAW :** `HEPG 35 l.17-57`, `HEPG 38 l.5-45`, `HEPG 39 l.5-7`, `HEPG 42 l.21-37`, `HEPG 43 l.11-57`

La Haute Magie s'apprend par la Carrière de **Mage** (haut elfe), prise au Niveau 1, jamais par celle de Sorcier. Ses étapes :

- **Niveau 2** (Étudiant mage) : quatre des sorts de Magie mineure elfiques (`HEPG 36`) au moins, même pour qui maîtrise déjà des Domaines ;
- ***Béni d'Isha*** : *Magie mineure* et ces quatre sorts, le Niveau 2 achevé, une Force Mentale d'au moins 80 et, pour **chacun** des huit Vents, 10 Augmentations de Focalisation, *Magie des Arcanes* et quatre sorts du Domaine ;
- ***Haute Magie*** : *Focalisation (Qhaysh)* et *Béni d'Isha*.

**Focalisation (Qhaysh)** : jamais plus d'Augmentations que la plus faible des huit Focalisations. Un PNJ dont le profil ne donne qu'elle canalise tout Vent à son Niveau. Quand plusieurs Vents sont affaiblis, −1 ou −2 DR à la Focalisation, à la main du MJ ; bonus équivalents quand plusieurs soufflent fort.

**Talent *Haute Magie*** : l'inaccessibilité d'un Vent ne gêne plus l'incantation des Sorts des huit Domaines ; ses Niveaux s'ajoutent aux DR de Surincantation d'un Sort de Haute Magie lancé ; ses Sorts coûtent 200 PX par bande du Bonus d'Intelligence (200, 400, 600…).

***Bénédiction de Lileath*** : +1 DR par Niveau à la Focalisation (*Qhaysh*), et un sort d'aura de plus en jeu par Niveau (`HEPG 38 l.39`). Aucun livre ne limite le nombre d'auras en jeu : la seconde moitié n'ouvre donc rien de plus ; un même Sort, lui, ne s'ajoute jamais à lui-même (`LDB 46 l.122`).

**Options de Surincantation** : certaines demandent en plus un Test du lanceur (`HEPG 42 l.35`) ; raté, l'option ne joue pas et ses DR sont dépensés.

**Incantation** : l'exigence verbale habituelle ; aucun composant ne protège d'une Imparfaite.

**Cinquième Niveau** d'une Carrière : achevé à 25 Augmentations dans ses sept Caractéristiques et dans huit de ses Compétences, avec un Talent du Niveau.

> **Verbatim** (HEPG 35 l.19) : « At least four of these spells must be learned. »
> **Verbatim** (HEPG 38 l.9) : « You may never have more Advances in Channelling (Qhaysh) than you do in Channelling (Aqshy), Channelling (Azyr), »
> **Verbatim** (HEPG 38 l.21) : « lack of access to a particular Wind does not impact spellcasting. »
> **Verbatim** (HEPG 39 l.7) : « material ingredients provide no safety benefits for High Magic spells. »
> **Verbatim** (HEPG 42 l.35) : « If you pass an **Average (+20) Dexterity** Test, all magic items carried by the target are revealed to you »

**Voir aussi :** [Magie Elfique (Qhaysh)](#magie-elfique-qhaysh), [Plusieurs Domaines (HEPG)](#plusieurs-domaines-hepg), [Surmenage magique (HEPG)](#surmenage-magique-hepg)

**Implémente :** [État calculé](../implemente.generated.md#4emagiehaute-magie-apprentissage-et-incantation-hepg)

---

## Surmenage magique (HEPG)

**Sources RAW :** `HEPG 39 l.9-17`, `HEPG 41 l.19-21`

Un **elfe** qui surincante un Sort de Haute Magie risque le surmenage dès que les DR dépensés, toutes options comprises, dépassent son Bonus de Force Mentale : **1 % par DR au-delà**. Le d100 se jette juste après le Sort, qui prend effet dans tous les cas.

- **Surmené** : plus aucune incantation pendant autant de **jours** que le nombre tiré ; les Talents des sens restent.
- **Double** : définitif.
- **Rachat** : un point de Chance efface un surmenage temporaire, un point de Destin un surmenage définitif.
- **Marque arcanique** : l'elfe qui en tirerait une sur un Sort de Haute Magie subit à la place 1d10 jours de surmenage.

> **Verbatim** (HEPG 39 l.13) : « The likelihood of burnout is a % chance equal to the excess number of SL used in Overcasting. »
> **Verbatim** (HEPG 39 l.15) : « If the number rolled is a double, Burnout is permanent. »
> **Verbatim** (HEPG 41 l.21) : « they suffer 1d10 days of Magical Burnout instead. »

**Voir aussi :** [Haute Magie : apprentissage et incantation (HEPG)](#haute-magie--apprentissage-et-incantation-hepg)

**Implémente :** [État calculé](../implemente.generated.md#4emagiesurmenage-magique-hepg)

---

## Runes des Cadai (HEPG)

**Sources RAW :** `HEPG 40 l.5-15`

Un lanceur elfe qui possède *Lire/Écrire* trace des runes divines avant d'incanter un Sort de Haute Magie. Il lui faut un jeu de pierres gravées de ces runes, ou un nécessaire d'écriture.

- **Tracer** : 1 Round par rune, sur un Test de **Savoir (Magie) Intermédiaire (+0)** ; au plus Bonus de Force Mentale runes.
- **User d'une rune** : elle relance un seul de ces jets, au lancer d'un Sort de Haute Magie : Focalisation, Incantation, résultat d'Imparfaite, Test de Corruption, surmenage.
- **La garder** : le lanceur la voit et reste à portée de bras. Éloigné, il doit la tracer de nouveau.

> **Verbatim** (HEPG 40 l.5) : « a Character may deploy a number of Cadai runes equal to their Willpower Bonus. »
> **Verbatim** (HEPG 40 l.7) : « provided the caster can clearly see the runes and remains within arm's length of them, they may use each rune to provide one of the following benefits when casting a High Magic spell, »
> **Verbatim** (HEPG 40 l.15) : « they must refocus on them to receive the benefits, which means they must be deployed again. »

**Voir aussi :** [Haute Magie : apprentissage et incantation (HEPG)](#haute-magie--apprentissage-et-incantation-hepg), [Surmenage magique (HEPG)](#surmenage-magique-hepg)

**Implémente :** [État calculé](../implemente.generated.md#4emagierunes-des-cadai-hepg)

---

## Domaine de la Haute Magie (HEPG)

**Sources RAW :** `HEPG 42 l.5-247`

Seize sorts, réservés au Talent *Haute Magie*. Quatre portent aussi un texte de Lustria (*Apothéose*, *Déforgeage arcanique*, *Drain de magie*, *Marcher entre les mondes*) ; celui du HEPG fait foi. Ce que ce Domaine demande aux règles communes :

- **Options à Test** : certaines ne jouent qu'après un Test du lanceur ; raté, le Sort garde ses valeurs et les DR sont dépensés (`l.95`, `l.247`).
- **Dissipation d'ensemble** : *Drain de magie* ôte sans Test étendu les Sorts permanents de sa Zone et l'énergie focalisée ; à +7 DR, les Bénédictions et Miracles aussi (`l.93-95`).
- **Aura qui se renforce** : l'Indice de Protection du *Bouclier de Saphery* gagne 1 à chaque autre Sort de Haute Magie lancé (`l.197`).
- **Vortex** : la *Tempête* saute les deux premières étapes du vortex aléatoire et se déplace dès la troisième (`l.225`) ; à +4 DR, un volant qui rate son Test tombe ; à +5 DR, elle frappe bâtiments et machines de guerre à +15 Dégâts (`l.229`).
- **Errance** : la victime du *Mirage de Teclis* marche dans une direction au hasard ; après trois Tests ratés, le lanceur la dirige par un Test de Commandement, qu'il refait à chaque changement de direction, et à +3 DR le Sort dure alors des heures (`l.137-139`).
- **Phénomènes** : la *Coruscation de Finreir* ouvre un appui arcanique, Faille du Warp ou Portail magique, dont le bonus (1d10 / 2) se retire à chaque Round (`l.51-53`) ; le *Blocage* prive de leur bonus les sites de magie (`l.81`).
- **Relance offerte à qui tire** : la *Malédiction d'attraction* fait relancer chaque tir manqué contre ses cibles (`l.65`).
- **Doubles** : la *Fortune capricieuse* fait de tout double d'un Test de magie une Incantation Imparfaite, sans Critique, et rate les Dissipations sur un double ; ses options étendent l'échec aux autres Actions, puis la rendent Majeure (`l.123-125`).
- **Dégâts à chaque Round** : la *Conflagration* frappe de nouveau au début de chaque Round, au DR de son incantation ; une option les fait croître ; l'immersion complète y met fin (`l.107-111`).
- **Corps perdu** : ce que détruit le *Grand bannissement* ne revient pas, un Démon avant 1 001 jours, un Mort-vivant jamais (`l.151`) ; à +3 DR, l'*Extinction d'âme* réduit les corps en poussière (`l.213`).
- **Mort relevé** : l'*Apothéose* à +10 DR relève un mort, qui meurt au terme sans retour (`l.19`).

> **Verbatim** (HEPG 42 l.93) : « Persistent spells within the Area of Effect are immediately Dispelled without an Extended Test, and magic accumulated by Channelling spellcasters is lost. »
> **Verbatim** (HEPG 42 l.197) : « Every time you cast another High Magic spell, improve the *Ward* Trait by 1. »
> **Verbatim** (HEPG 42 l.225) : « it skips steps #1–2 and instead proceeds to move 2d10 yards as per step #3 »
> **Verbatim** (HEPG 42 l.247) : « The spell's duration is increased to Intelligence Bonus minutes if you pass a **Hard (–20) Willpower** Test. »

**Voir aussi :** [Haute Magie : apprentissage et incantation (HEPG)](#haute-magie--apprentissage-et-incantation-hepg), [Vortex aléatoires (nouveau — VDM)](#vortex-aléatoires-nouveau--vdm)

**Implémente :** [État calculé](../implemente.generated.md#4emagiedomaine-de-la-haute-magie-hepg)

---

## Magie de la Waaagh (TT)

**Sources RAW :** `TT 11 l.15-23` ; `TT 11 l.25-57` ; `TT 11 l.61-84` ; `TT 11 l.86-120` ; `TT 11 l.122-268` ; `TT 11 l.272-294` ; `TT 11 l.298-438` ; `TT 11 l.440-444`

Les Chamans orcs et gobelins suivent les règles de magie du livre de base, avec ces ajouts, quel que soit le Sort lancé, Magie mineure comprise :

- **Isolé** : sans autre Orc ni Gobelin en vue ni aux alentours, −2 DR à la Focalisation et à l'Incantation (`l.21`).
- **La foule** : à la Focalisation, +1 DR par Orc, par Hobgobelin et par paire de Gobelins à Force Mentale mètres ou moins (`l.22`).
- **L'Imparfaite** : toute Imparfaite se tire sur le tableau de la Waaagh, à la place des tableaux Mineur et Majeur, à +2 par Orc, par Hobgobelin et par paire de Gobelins à Bonus de Force Mentale mètres ou moins ; sa dernière rangée court de 111 au-delà (`l.23`, `l.84`).
- **Petite Waaagh, prendre confiance** : dès qu'une Incantation donne des DR, un Point de Chance s'achète à la place de la Surincantation ; il peut dépasser le maximum et se perd à la fin de la rencontre (`l.124`).
- **Grande Waaagh** : tout Sort lancé retire l'État *Brisé* aux Orcs, Hobgobelins et Gobelins à Force Mentale mètres ou moins (`l.298`).

> **Verbatim** (TT 11 l.21) : « they suffer –2 SL to any Channelling or Casting Tests. »
> **Verbatim** (TT 11 l.22) : « the Shaman benefits by +1 SL for every Orc, Hobgoblin, and 2 Goblins within Willpower yards. »
> **Verbatim** (TT 11 l.23) : « use the Waaagh! Miscast Table on page 96 rather than the Major or Minor Miscast Tables, and add 2 to the result for every Orc, Hobgoblin, and 2 Goblins within Willpower Bonus yards. »
> **Verbatim** (TT 11 l.124) : « If they generate any SL on their Casting Tests, they may spend it on Overcasting or may use it to buy a single Fortune Point. »
> **Verbatim** (TT 11 l.298) : « any Orcs, Hobgoblins, or Goblins within Willpower yards lose any *Broken* Conditions. »

**Qui prend quel Domaine** (`l.25-57`) : l'Orc et l'Orc sauvage, la Grande Waaagh ; le Gobelin, le Gobelin de la Nuit et le Gobelin des Forêts, la Petite ; l'Hobgobelin, l'une ou l'autre ; son seigneur Chaman peut connaître les deux, deux Sorts au plus dans l'un (`l.57`). Les deux Domaines sont fermés aux autres peuples (`domains.json`, `onlyGroups`).

**Les objets des Chamans** (`l.86-112`), dans `src/data/trappings.json` :

- **Bâton de cuivre** : tenu, son porteur compte toujours pour isolé, et la foule ne s'ajoute pas à ses Imparfaites (`l.92`).
- **Pendeloques de chaman** : une Incantation réussie peut se relancer, le second résultat tient (`l.96`).
- **Effigie de Mork** et **Effigie de Gork** : même relance, l'une à l'Esquive et au Corps à corps qui s'opposent à une attaque, l'autre au Corps à corps qui attaque (`l.100`, `l.104`).
- **Amulette verte luisante** : Résistance à la Magie 2 ; à chaque Sort qui vise son porteur, 1d100 : au 01, 1d10 Blessures sans Bonus d'Endurance ni Armure, et l'État *À Terre* (`l.108`).
- **Bâton de chaman** : 1d10 par bâton, autant d'Orcs qui comptent toujours à portée (`l.112`).

**L'étranger** (`l.114-120`) : le mage d'un autre peuple qui étudie un tel objet ou un tel Sort s'expose à la Corruption et au tableau de la Waaagh, dont l'usage est laissé ouvert **[au MJ]**, lu au champ `maison` des deux Domaines.

**Champichaman** (`l.276-280`) : mangé en une Action, il fait compter 2d10 Gobelins de plus à portée pendant 2d10 Rounds, et ce nombre s'ajoute à toute Imparfaite. Le Gobelin de la Nuit sous son effet qui tire « Shroom Spurt » passe un Test de Résistance ou finit en carré de champichamans (`l.66`).

**Araignée crâne-pourpre** (`l.282-294`) : qui perd une Blessure et s'empoisonne à sa morsure passe un Test de Calme Accessible ou gagne 1 point de Corruption. Le Chaman des Gobelins des Forêts y gagne pour 2d10 heures +2d10 en Focalisation et en Langue (Magick), et la relance de ses Imparfaites.

**Idoles de Gork et de Mork** (`l.440-444`) : à Force Mentale mètres ou moins, le Chaman a +1 DR à l'Incantation et à la Focalisation, et +1 DR de plus à tout Sort lancé avec succès du Domaine du dieu, la Grande Waaagh pour Gork, la Petite pour Mork (`src/data/arcane-phenomena.json`).

> **Verbatim** (TT 11 l.92) : « they count as isolated from other Orcs and Goblins »
> **Verbatim** (TT 11 l.112) : « Roll 1d10 for any given staff. The Shaman always counts as being within Willpower Bonus yards of this many Orcs when Channelling, Casting, or rolling on the Waaagh! Miscast Table. »
> **Verbatim** (TT 11 l.120) : « Exactly how this risk manifests is left up to the GM »
> **Verbatim** (TT 11 l.276) : « For the next 2d10 Rounds, they make Channelling Tests and Casting Tests as if there are 2d10 additional Goblins within Willpower Bonus yards. »
> **Verbatim** (TT 11 l.294) : « the Shaman may also reroll any results they generate on the Waaagh! Miscast Table. »
> **Verbatim** (TT 11 l.444) : « may benefit from +1 SL to any Casting and Channelling Tests they make. »

**Les Sorts** (`src/data/spells.json`, Domaines `waaagh-mineure` et `waaagh-majeure`) : douze de la Petite Waaagh (`l.126-268`), douze de la Grande (`l.300-438`). La fiche de TT fait foi, celle du guide français passe en source jumelle ; les quatre qu'imprime aussi `EER 079 l.71-129` gardent la fiche d'EER, celle de TT ne valant que sous la règle optionnelle `magie-tt-petite-waaagh`. Ce que le livre laisse ouvert se lit au champ `maison` de chaque Sort :

- **À qui obéit la bête envoûtée** (`l.136`) : au joueur du lanceur, sans changer de camp.
- **L'Avantage compté « pour tous les Tests de Corps à corps »** (`l.358`, `l.418`, `l.438`) : il s'ajoute au Test sans se gagner ni se perdre ; sous l'Avantage de groupe, il va à la réserve.
- **« Compte comme ayant Corps à corps 55 »** (`l.382`) : au moins 55.
- **Le rayon sans largeur** (`l.396-406`) : 1 mètre.

Le livre ne dit pas si le Chaman se compte, ni si l'ennemi compte, ni l'arrondi d'une paire incomplète **[lacune]** : lectures au champ `maison` des Domaines `waaagh-mineure` et `waaagh-majeure`.

**Voir aussi :** [Maladresse d'incantation → Incantation Imparfaite](#maladresse-dincantation--incantation-imparfaite)

**Implémente :** [État calculé](../implemente.generated.md#4emagiemagie-de-la-waaagh-tt)

---

## Oubli définitif d'un Sort (TT)

**Sources RAW :** `TT 11 l.80`

De 91 à 95 sur le tableau de la Waaagh, le Chaman gagne l'État *Aveuglé* et oublie pour toujours l'un de ses Sorts, tiré au hasard.

> **Verbatim** (TT 11 l.80) : « permanently forgets one of his spells, determined at random. »

**Voir aussi :** [Magie de la Waaagh (TT)](#magie-de-la-waaagh-tt)

**Implémente :** [État calculé](../implemente.generated.md#4emagieoubli-definitif-d-un-sort-tt)

---

## Prêtres elfes et sanctuaires (HEPG)

**Sources RAW :** `HEPG 44 l.195`, `HEPG 44 l.207-228`

**Carrières** : elles couvrent les Niveaux 3 à 5 et se prennent le Niveau 2 de Mage achevé, jamais à la création. Le Niveau 4 demande les Caractéristiques et les Talents du Niveau 3 ; les Compétences des Niveaux 1 et 2 comptent. La Compétence de gain devient celle du Niveau 3.

**Sorts du culte** : ce sont des Sorts de Haute Magie. Un prêtre qui apprend un autre Sort de Haute Magie avant ceux de son culte est traité comme un Étudiant mage (Argent 2) pour son Statut et ses Revenus. Un Mage peut les apprendre auprès d'un tuteur ou dans leurs livres.

**Sacrifices** : certaines options de Surincantation demandent un sacrifice, et souvent un état de Yenlui ; un Mage s'y plie aussi.

**Conduite** : ni Point de Péché ni Commandement. Le prêtre qui vit selon son culte peut changer de +1 ou −1 DR tout Test qui touche son Yenlui, et gagne +1 DR à ses Tests de Sociabilité envers les Elfes qui respectent son dieu.

**Sanctuaire** : pour l'Elfe sorcier, mage ou prêtre qui réussit un Test de **Prière Intermédiaire (+0)**, le lieu vaut une jonction tellurique (+1 à +3 DR à l'Incantation).

> **Verbatim** (HEPG 44 l.195) : « Elven Wizards, Mages, and Priests can access this divine magic by passing a **Challenging (+0) Pray** Test. »
> **Verbatim** (HEPG 44 l.211) : « will be treated as a Student Mage (Silver 2) for the purposes of Status and *Income* Endeavours. »
> **Verbatim** (HEPG 44 l.228) : « They may benefit from +1 SL to any Fellowship tests they make with other Elves who respect the god they follow. »

**Voir aussi :** [Prêtre-forgeron de Vaul (HEPG)](#prêtre-forgeron-de-vaul-hepg), [Haute Magie : apprentissage et incantation (HEPG)](#haute-magie--apprentissage-et-incantation-hepg)

**Implémente :** [État calculé](../implemente.generated.md#4emagiepretres-elfes-et-sanctuaires-hepg)

---

## Prêtre-forgeron de Vaul (HEPG)

**Sources RAW :** `HEPG 45 l.3-77`, `HEPG 45 l.85-242`

Haut elfe ou elfe sylvain. Neuf Sorts, dont six jouent sur un **objet en cours de fabrication** : un seul de ces Sorts par objet, sauf exception écrite.

**Sacrifices** : l'état de Yenlui doit être Clair. La **cécité** est un sacrifice permanent. Un **objet ouvragé** inflammable d'au moins 2 CO, détruit avant la Focalisation, vaut sacrifice pour 1d10 heures.

***Mind over Body*** (max 3) : 20 minutes de contemplation puis un Test de **Prière Intermédiaire (+0)** ; les effets durent 1d10 heures, plus autant de d10 que de DR. Niveau 1, insensible à la douleur ; niveau 2, vue divine et immunité à *Aveuglé* ; niveau 3, la Détermination ignore les pénalités des Blessures critiques aux Tests étendus.

***Cadai Meditation*** : une heure par jour, puis un Test de **Prière Accessible (+20)** ; réussi, le Yenlui devient Clair.

| Sort | NI | Effet | Options (Yenlui Clair et sacrifice) |
|---|---|---|---|
| *Artist's Touch* | 0 | *Raffiné*, objet non magique | — |
| *Patience of Vaul* | 0 | DR exigés au quart, objet non magique | — |
| *Vaul's Grace* | 7 | *Léger*, arme ou armure non magique | — |
| *Vaul's Rage* | 5 | Projectile +6 et 2 *En flammes* à BFM mètres, Esquive ou *À terre* et *Sonné* ; +3 et 1 *En flammes* à deux fois BFM | — |
| *Divination of Flames* | 4 | voit autour de la forge | objet : +2 DR invisibles, +3 DR cibles sans ligne de vue |
| *Divination of Stones* | 6 | trouve les minéraux rares, de quoi servir 1d10 d'Encombrement d'objets magiques : Savoir (Magie) Difficile (−10) au lieu de Très difficile (−30) | objet : +3 DR ithilmar |
| *Fires of Perfection* | 9 | objet magique sans Défaut, Particularité ni Malédiction | cécité : +5 DR un autre Sort sur l'objet |
| *Wisdom of the Skysteel* | 11 | objet non magique en ithilmar, Enc −2 (minimum 0) | cécité : +4 DR fragilise l'ithilmar, Yenlui vers Sombre ; +6 DR objet magique |
| *Fortress of Hotek* | 14 | une défense de la forge parmi quatre | cécité : une défense de plus par +2 DR |

> **Verbatim** (HEPG 45 l.55) : « The sacrifice of an object will count towards the stipulation for 1d10 hours. »
> **Verbatim** (HEPG 45 l.69) : « If you pass, you gain the following benefits for 1d10 + SLd10 hours. »
> **Verbatim** (HEPG 45 l.87) : « Unless otherwise specified, only one such spell may be cast for the improvement of each item. »
> **Verbatim** (HEPG 45 l.111) : « the SL required for any Extended Tests involved in the process is reduced to a quarter with no impact on the quality of the finished product. »

**Voir aussi :** [Prêtres elfes et sanctuaires (HEPG)](#prêtres-elfes-et-sanctuaires-hepg), [Domaine de la Haute Magie (HEPG)](#domaine-de-la-haute-magie-hepg)

**Implémente :** [État calculé](../implemente.generated.md#4emagiepretre-forgeron-de-vaul-hepg)

---

## Tisseur de tempêtes, prêtre de Mathlann (HEPG)

**Sources RAW :** `HEPG 46 l.3-83`, `HEPG 46 l.87-243`

**Sacrifices** : payés à l'incantation, en États *Exténué* et en Blessures ; ils ouvrent les options, qui demandent un Yenlui Clair.

***Eye of the Storm*** (max 3) : 20 minutes de contemplation puis un Test de **Prière Intermédiaire (+0)** ; les effets durent 1d10 heures, plus autant de d10 que de DR. Niveau 1, rien n'interrompt la Focalisation ; niveau 2, *Exténué* se récupère en deux fois moins de temps et ne pénalise ni la Focalisation ni l'Incantation ; niveau 3, ±1 aux dés des tables de météo.

**À bord** : un Tisseur de tempêtes au Yenlui Clair ou Équilibré ajoute +5 + 1d10 à l'Humeur de Manann.

| Sort | NI | Effet | Sacrifice | Options (Yenlui Clair) |
|---|---|---|---|---|
| *Fishbonding* | 0 | se lie à un poisson ni magique ni prédateur, attitude améliorée d'un cran | — | — |
| *Stormsense* | 0 | connaît les tempêtes alentour | — | — |
| *Ocean's Fury* | 8 | tempête croissante, non magique, trois fois BFM minutes | — | — |
| *Spirits of the Waves* | 5 | élémentaire errant ; un navire touché subit un Critique de gréement | — | +3 DR un élémentaire de plus |
| *Armour of Mathlann* | 10 | navire à un mât : Armure 2 | 2 *Exténué* | +2 DR un mât ; +4 DR Armure 3 ; +6 DR gréement et équipage |
| *Call of the Seas* | 14 | appelle un wyrm des mers, neutre et sans maître | 2 *Exténué*, 2 Blessures | +5 DR amical ; +8 DR il ne repart pas, Yenlui vers Sombre |
| *Cloak of Mathlann* | 11 | navire à un mât : −3 DR pour le voir ou lui tirer dessus | 2 *Exténué*, 1 Blessure | +2 DR un mât ; +8 DR arches noires et monstres, Yenlui vers Sombre |
| *Mistress of the Deep* | 9 | océanide : à 20 mètres, **Calme Complexe (−10)** ou envoûté, *Sans défense* et attiré vers elle | 1 *Exténué*, 1 Blessure | +3 DR elle se déplace à 6 ; +5 DR le lanceur est sourd à l'appel |
| *Waterlungs* | 7 | la cible respire sous l'eau | 1 *Exténué* | +4 DR sens intacts ; +4 DR elle se noie à l'air, Yenlui vers Sombre |
| *Writhing Mists* | 6 | alliés : −20 aux tirs qui les visent, +20 en Discrétion | 1 *Exténué* | +3 DR la brume se déplace ; +3 DR *Peur 1* aux alliés |

> **Verbatim** (HEPG 46 l.83) : « While aboard a ship, Storm Weavers add +5 + 1d10 to Manann's Mood (see **Sea of Claws**, page 130) while their Yenlui State is Light or Balanced. »
> **Verbatim** (HEPG 46 l.71) : « You are immune to any distractions that would normally interrupt Channelling. »

**Voir aussi :** [Prêtres elfes et sanctuaires (HEPG)](#prêtres-elfes-et-sanctuaires-hepg), [Domaine de la Haute Magie (HEPG)](#domaine-de-la-haute-magie-hepg)

**Implémente :** [État calculé](../implemente.generated.md#4emagietisseur-de-tempetes-pretre-de-mathlann-hepg)

---

## Maître du savoir de Hoeth (HEPG)

**Sources RAW :** `HEPG 47 l.3-75`, `HEPG 47 l.87-244`

**Sacrifices** : un Test étendu de Recherche, propre à chaque Sort, réussi dans la semaine qui précède l'incantation. Passé ce délai, un Test de **Recherche Très difficile (−30)** remémore l'étude sur-le-champ ; raté, tout est à refaire. Une bibliothèque de sorcier bien garnie donne +2 DR, celles de la Tour blanche +5 DR.

***Sanctuary of the Mind*** (max 3) : 20 minutes de contemplation puis un Test de **Prière Intermédiaire (+0)** ; les effets durent 1d10 heures, plus autant de d10 que de DR. Niveau 1, aucun Point de Corruption dû à l'incantation ; niveau 2, +1 DR en Recherche ; niveau 3, aucun malus dû à l'état de Yenlui.

| Sort | NI | Effet | Étude | Options (Yenlui Clair et étude) |
|---|---|---|---|---|
| *Divine Stylus* | 0 | écrit en caractères de lumière | — | — |
| *Enlightenment* | 0 | animal : +20 Intelligence et Force Mentale, perd *Bestial* et *Nerveux* | — | — |
| *Arcane Insight* | 8 | pouvoirs et malédictions d'un objet ; Test d'Intelligence pour sa création | — | — |
| *Greater Spirit Bond* | 4 | porte le lien avec un familier à Force Mentale milles | — | — |
| *Crucible of Light* | 6 | épée magique et *Rapide* | −10, 10 DR | +3 DR *Défensive* ou *Précise* ; +5 DR trois Talents ; +7 DR permanent, à la forge |
| *Mnemonic Control* | 6 | le prochain Test de Savoir ou de Langue réussit | −10, 10 DR | +2 DR vaut pour l'Incantation ; +3 DR efface un souvenir |
| *Psychic Sending* | 7 | message d'une minute au loin | −10, 10 DR | +3 DR image ; +4 DR inconnu dont on sait le nom |
| *Sacred Wards* | 11 | zone : un effet parmi quatre | −10, 20 DR | +6 DR semaines au lieu d'heures |
| *Soulcraft* | 10 | lie un Fantôme à une pierre gardienne ou à une ligne tellurique | — | — |
| *The Primary Words* | 15 | communique avec toute créature mortelle | −20, 20 DR | +2 DR espèces aînées ; +4 DR esprits et Démons |

> **Verbatim** (HEPG 47 l.63) : « If you fail, you may not access the Overcasting options until you make the required sacrifice again. »
> **Verbatim** (HEPG 47 l.73) : « You are immune to any Corruption points that result from spellcasting. »

**Voir aussi :** [Prêtres elfes et sanctuaires (HEPG)](#prêtres-elfes-et-sanctuaires-hepg), [Domaine de la Haute Magie (HEPG)](#domaine-de-la-haute-magie-hepg)

**Implémente :** [État calculé](../implemente.generated.md#4emagiemaitre-du-savoir-de-hoeth-hepg)

---

## Robes de sorcier et bâtons enchantés

**Sources RAW :** `VDM 72 l.3-33, VDM 73 l.3-15`, `HEPG 41 l.27-35`

**Robes** : +1 DR (fonctionnelle), +2 DR (ordinaire) ou +3 DR (élaborée) à la Focalisation. Une robe est liée à un Domaine : un Sorcier de Collège, de village ou dissident qui n'en pratique pas le Domaine subit −1 DR à ses Tests d'Incantation et de Focalisation. Celle d'un elfe ne sert qu'un Vent, jamais *Qhaysh*.

**Bâton enchanté** : −1 au NI, minimum 0, des Sorts du Domaine associé et de tout Sort d'Arcane. Un bâton de *Dhar* est une source d'Exposition Mineure à la Corruption, testée chaque jour. Le **bâton de Lileath** des mages de la Tour Blanche vaut pour chaque Domaine des Couleurs et la Haute Magie.

> **Verbatim** (VDM 72 l.19) : « Un Sorcier de Collège, de village ou dissident qui porte une robe liée à un Domaine de Magie qu'il ne pratique pas subit −1 DR à tous ses Tests d'Incantation et de Focalisation. »
> **Verbatim** (VDM 73 l.11) : « Tant qu'un lanceur de sorts porte un bâton enchanté, il réduit de 1 le NI des Sorts du Domaine associé, jusqu'à un minimum de 0. Ceci s'applique également à n'importe quel Sort d'Arcane qu'il lance. »
> **Verbatim** (HEPG 41 l.29) : « such robes will only provide a benefit to a single Wind of Magic, and no single set of robes will help to channel *Qhaysh*. »
> **Verbatim** (HEPG 41 l.35) : « Such staffs reduce the CN of spells from any Colour Magic Lore and the Lore of High Magic by 1. »

**Voir aussi :** [Sorts de Contact — bâton enchanté](#sorts-de-contact--bâton-enchanté-ajout-vdm), [Repousser les Vents](#repousser-les-vents-armure-et-tenue)

**Implémente :** [État calculé](../implemente.generated.md#4emagierobes-de-sorcier-et-batons-enchantes)

---

## Surincantation révisée + Tableau de Surincantation (VDM)

**Sources RAW :** `VDM 10 l.196`, `l.201`, `l.205` (titre), `l.207`, `l.215` (table)

### Règle

#### Le sort › Des DR en trop : la Surincantation

**Dépense les DR au-delà du NI.** Une seule fois par colonne. Un sort sur « Vous » ou de Contact ne change ni de cible ni de portée ; un sort Instantané ou sans Durée ne dure pas plus, un sort sans Zone n'en gagne pas. (VDM 10 l.196, VDM 10 l.199, VDM 10 l.201) <!-- remplace: surincantation --> <!-- 4e -->

Table : VDM 10 l.207-215 <!-- 4e -->

### Preuves

**Système de Surincantation révisé par VDM** (à distinguer de la [Surincantation LDB](#surincantation)). Les DR générés au-delà du NI effectif (même calcul de budget que le LDB, Focalisation VDM mise à part : voir [Surincantation](#surincantation)) peuvent être dépensés pour améliorer un sort réussi, sous restrictions : la Surincantation augmente **Portée, Zone d'Effet, Durée ou nombre de Cibles** (et **Dégâts** pour un *Projectile magique*) ; les Portées « Vous »/« Contact » et les Durées « Instantané » ne s'augmentent pas ; les sorts sans ZdE ne s'agrandissent pas ; Cible « Spécial » interdit les cibles supplémentaires. **VDM introduit un tableau à seuils de DR** (au lieu du « ×valeur initiale par pas » du LDB) : les effets se choisissent **dans plusieurs colonnes, mais chaque colonne une seule fois par incantation** ; tout DR restant est perdu.

> **Verbatim** (VDM 10 l.196) : « Si un lancer d'Incantation génère des DR au-delà de ceux requis pour lancer un Sort, le lanceur de sorts peut dépenser les DR restants en Surincantation. »
> **Verbatim** (VDM 10 l.201) : « Les effets peuvent être choisis dans plusieurs colonnes, mais chacune ne peut être choisie qu'une seule fois par incantation. Tout DR restant est perdu. »

**Tableau de Surincantation (recopié verbatim VDM 10 l.207-215) :**

| DR | Cible additionnelle | Dégât en plus | Portée étendue | ZdE étendue | Durée prolongée |
|------------|---------------------|---------------|----------------|-------------|-----------------|
| 1 | +1 Cible | +1 Dégât | 2 × Portée | ZdE listée | Durée listée |
| 2 | +1 Cible | +2 Dégâts | 2 × Portée | ZdE listée | 2 × Durée |
| 3 | +1 Cible | +3 Dégâts | 2 × Portée | 2 × ZdE | 2 × Durée |
| 5 | +2 Cibles | +4 Dégâts | 3 × Portée | 2 × ZdE | 2 × Durée |
| 8 | +2 Cibles | +5 Dégâts | 3 × Portée | 2 × ZdE | 3 × Durée |
| 13 | +2 Cibles | +6 Dégâts | 3 × Portée | 2 × ZdE | 3 × Durée |
| 21 ou plus | +3 Cibles | +7 Dégâts | 4 × Portée | 3 × ZdE | 3 × Durée |

*Exemple RAW (VDM 10 l.203) : Hengus lance Fléchette (NI 0) avec 5 DR ; sorts sans ZdE et Instantané → il dépense 3 DR pour +3 Dégâts (0 + BFM + 3) et 1 DR pour doubler la Portée (2 × Force Mentale mètres) ; le DR restant est perdu.*

**Voir aussi :** [Surincantation (LDB)](#surincantation), [Incantation Critique révisée (VDM)](#incantation-critique-révisée-puissance-totale), [Zone d'Effet (ZdE)](#zone-deffet-zde)

---

## Tableau des Incantations Imparfaites Mineures — révision VDM (d100 verbatim)

**Sources RAW :** `VDM 10 l.218` (titre), `l.222`, `l.241` (bornes de table `l.222-241`)

### Règle

#### Quand ça tourne mal › Incantations Imparfaites Mineures

Table : VDM 10 l.222-241 <!-- remplace: mineures --> <!-- 4e -->

#### Marques Arcaniques › Recevoir une Marque

- **Quand** : un 86–90 sur la table des *Incantations Imparfaites Mineures*. (VDM 10 l.239)
- **Laquelle** : 1d10 sur la table du Vent de ton Domaine. (VDM 10 l.239)
- **Tu as déjà cette Marque, ou aucune ne convient à ta tradition** : tire sur la table des *Incantations Imparfaites Majeures*. (VDM 10 l.239)

#### Marques Arcaniques › Hysh, la Lumière

Table : effectTables/vdm-marques-arcaniques-lumiere

#### Marques Arcaniques › Chamon, le Métal

Table : effectTables/vdm-marques-arcaniques-metal

#### Marques Arcaniques › Ghyran, la Vie

Table : effectTables/vdm-marques-arcaniques-vie

#### Marques Arcaniques › Azyr, les Cieux

Table : effectTables/vdm-marques-arcaniques-cieux

#### Marques Arcaniques › Ulgu, les Ombres

Table : effectTables/vdm-marques-arcaniques-ombres

#### Marques Arcaniques › Shyish, la Mort

Table : effectTables/vdm-marques-arcaniques-mort

#### Marques Arcaniques › Aqshy, le Feu

Table : effectTables/vdm-marques-arcaniques-feu

#### Marques Arcaniques › Ghur, les Bêtes

Table : effectTables/vdm-marques-arcaniques-bete

### Preuves

Table d100 **révisée par VDM** (entrées différentes de la table LDB : ajout de *Souffle glacial*, *Regard maudit*, *Murmures mortels*, *Marqué par la Magie*, etc.). Recopiée verbatim (fourchettes intactes) :

| d100 | Effet |
|------|-------|
| 01–05 | Signe de Sorcière : la prochaine créature vivante à naître dans un rayon de 1 mille mute. |
| 06–10 | Lait caillé : tout le lait dans un rayon de 1d100 mètres tourne instantanément. |
| 11–15 | Mildiou : un nombre de champs égal à votre Bonus de Force Mentale dans un rayon de (Bonus de Force Mentale) milles subissent une calamité, et toutes les cultures pourrissent pendant la nuit. |
| 16–20 | Cérumen : vos oreilles se bouchent instantanément à cause d'une cire épaisse. Recevez 1 État Assourdi, qui ne peut être retiré jusqu'à ce que quelqu'un les nettoie pour vous (avec un Test de Guérison Accessible (+20) réussi). |
| 21–25 | Souffle glacial : la température de votre environnement immédiat baisse soudainement et l'air expiré est visible. Les personnes situées dans un rayon de (Bonus de Force Mentale) mètres autour de vous doivent réussir un Test de Résistance Intermédiaire (+0) ou bien subir soudain un malus de −10 à leur Capacité de Tir, Agilité et Dextérité à cause du froid jusqu'à ce qu'ils quittent la zone. Cet effet dure 1 minute. |
| 26–30 | Délié : sur votre personne, toutes les boucles se détachent et tous les lacets se délacent, ce qui peut entraîner la chute de ceintures et de sacs, l'ouverture des poches et le glissement de l'armure. |
| 31–35 | Tenue indisciplinée : vos vêtements semblent se tordre par leur propre volonté. Recevez 1 État Empêtré avec une Force de 1d10 × 5 pour résister. |
| 36–40 | Malédiction de la sobriété : tout l'alcool dans un rayon de 1d100 mètres s'évente, prenant un goût infect et amer. Ceci aide à comprendre pourquoi le lancement de sorts est mal vu dans de nombreuses tavernes du Vieux Monde. |
| 41–45 | Langue maladroite : vous subissez une pénalité de −10 à tous les Tests de Langue (y compris les Tests d'Incantation) pendant 1d10 Rounds. |
| 46–50 | Distraction : si vous êtes engagé en combat, vous recevez l'État Surpris. Sinon, vous êtes complètement décontenancé, le cœur battant et incapable de vous concentrer pendant quelques instants. |
| 51–55 | Visions impies : des visions éphémères d'actes profanes et impies vous harcèlent. Recevez l'État Aveuglé ; réussissez un Test de Calme Intermédiaire (+0) ou gagnez-en un autre. |
| 56–60 | Regard maudit : vos yeux prennent une couleur anormale associée à votre Domaine pendant 1d10 heures. Tant que vos yeux gardent cette couleur, vous possédez 1 État Aveuglé qui ne peut être retiré d'aucune façon. Durant cette période, vous perdez la capacité d'utiliser les Talents Perception de la magie et Seconde vue. |
| 61–65 | Rupture : votre nez, vos yeux et vos oreilles saignent abondamment. Recevez 1 État Hémorragique. |
| 66–70 | Murmures mortels : le MJ peut choisir deux symboles inversés dans le Tableau des Symboles (voir page 45). Réussissez un Test de Force Mentale Accessible (+20) ou recevez 1 Point de Corruption. |
| 71–75 | L'horreur ! : vous êtes bouleversé par un afflux soudain de visions dérangeantes du Royaume du Chaos. Le MJ peut choisir un symbole inversé dans le Tableau des Symboles (voir page 45). Réussissez un Test de Calme Difficile (−20) ou recevez 1 État Brisé. |
| 76–80 | Malédiction de corruption : recevez 1 Point de Corruption. |
| 81–85 | Rébellion intestinale : vos intestins deviennent incontrôlables et vous vous souillez. Recevez 1 État Exténué qui ne peut être retiré tant que vous ne pouvez pas changer de vêtements et vous nettoyer. |
| 86–90 | Marqué par la Magie : le vent que vous manipulez vous marque physiquement. Consultez la page 58 pour les Marques de Hysh, la page 70 pour les Marques de Chamon, la page 82 pour les Marques de Ghyran, la page 94 pour les Marques d'Azyr, la page 106 pour les Marques d'Ulgu, la page 118 pour les Marques de Shyish, la page 130 pour les Marques d'Aqshy et la page 142 pour les Marques de Ghur. Si aucune Marque arcanique ne convient à votre tradition magique, ou si vous obtenez une Marque que vous possédez déjà, effectuez un nouveau lancer sur le Tableau des Incantations Imparfaites Majeures. |
| 91–95 | Multiplication d'infortune : effectuez deux lancers sur cette table, en relançant tous les résultats entre 91–00. |
| 96–00 | Chaos en cascade : effectuez un nouveau lancer sur le Tableau des Incantations Imparfaites Majeures. |

**Voir aussi :** [Tableau des Incantations Imparfaites Mineures (LDB)](#tableau-des-incantations-imparfaites-mineures-d100-verbatim), [Influences malveillantes (VDM)](#influences-malveillantes-révision-vdm)

---

## Tableau des Incantations Imparfaites Majeures — révision VDM (d100 verbatim)

**Sources RAW :** `VDM 10 l.248`, `l.267` (bornes de table `l.248-267`)

### Règle

#### Quand ça tourne mal › Incantations Imparfaites Majeures

Table : VDM 10 l.248-267 <!-- remplace: majeures --> <!-- 4e -->

### Preuves

Table d100 **révisée par VDM** (imprimée à la suite des Mineures, sans en-tête réimprimé dans l'extraction ; référencée comme « Tableau des Incantations Imparfaites Majeures » aux VDM 10 l.157/239/241). Recopiée verbatim :

| d100 | Effet |
|------|-------|
| 01–05 | Voix fantomatiques : toutes les personnes dans un rayon de (Force Mentale) mètres entendent de sombres murmures envoûtants émanant du Royaume du Chaos. Toutes les créatures douées de conscience doivent réussir un Test de Calme Accessible (+20) ou recevoir 1 Point de Corruption. |
| 06–10 | Choc aethyrique : vous subissez 1d10 Blessures qui ignorent le Bonus d'Endurance et les Points d'Armure. Réussissez un Test de Résistance Accessible (+20) ou recevez également 1 État Sonné. |
| 11–15 | Marche de la mort : vos pas sèment la mort sur votre passage. Pour les 1d10 prochaines heures, toutes les plantes vivantes près de vous fanent et meurent. |
| 16–20 | Double problème : l'effet du Sort que vous lancez se produit également ailleurs dans un rayon de 1d10 milles. À la discrétion du MJ, dans la mesure du possible, cela devrait entraîner des conséquences. |
| 21–25 | Feu de l'âme : recevez 1 État En flammes, alors que vous êtes enveloppé de flammes impies de la couleur associée à votre Domaine. |
| 26–30 | Propos ésotériques : vous jacassez de façon inintelligible pendant 1d10 Rounds. Pendant ce temps, vous ne pouvez pas communiquer verbalement ni effectuer de Test d'Incantation, mais vous pouvez tout de même agir normalement. |
| 31–35 | Essaim : vous êtes Engagé par une nuée aethyrique de rats, araignées géantes ou autres créatures similaires (au choix du MJ). Utilisez les profils standards pour le type de créature concerné, en ajoutant le Trait de créature Nuée. Après 1d10 Rounds, si elle n'a pas été détruite, la nuée bat en retraite. |
| 36–40 | Poupée de chiffon : vous êtes projeté à 1d10 mètres dans les airs dans une direction aléatoire, subissant 1d10 Points de Blessure à l'atterrissage qui ignorent les Points d'Armure, et recevez l'État À Terre. |
| 41–45 | Membre gelé : l'un de vos membres (déterminé au hasard) gèle sur place pendant 1d10 heures, il est inutile comme s'il avait été Amputé (voir WFJDR, page 180). |
| 46–50 | Vue assombrie : vous perdez le bénéfice du Talent Seconde vue pendant 1d10 heures. Les Tests de Focalisation subissent également une pénalité de −20 pour la durée de l'effet. |
| 51–55 | Clairvoyance chaotique : gagnez une réserve bonus de 1d10 Points de Chance (qui peut dépasser votre limite naturelle). Chaque fois que vous dépensez l'un de ces points, recevez 1 Point de Corruption. Tous les Points restant à la fin de la session sont perdus. Le MJ peut également vous attribuer un nombre de symboles inversés égal à votre Bonus de Force Mentale (voir page 45). |
| 56–60 | Lévitation : vous êtes soulevé par les Vents de Magie, flottant 1d10 mètres au-dessus du sol pendant 1d10 minutes. Les autres Personnages peuvent vous déplacer de force, et vous pouvez avancer à l'aide de Sorts, d'ailes ou autres, mais vous revenez continuellement à votre position de lévitation lorsqu'on vous laisse tranquille. Référez-vous aux règles de Chute (voir WFJDR, page 166) pour voir ce qui arrive quand la lévitation prend fin. |
| 61–65 | Régurgitation : vous régurgitez de façon incontrôlable bien plus de vomissures nauséabondes que votre corps ne peut en contenir. Recevez l'État Sonné, qui dure 1d10 Rounds. |
| 66–70 | Secousse du Chaos : toutes les créatures dans un rayon de 1d100 mètres doivent réussir un Test d'Athlétisme Accessible (+20) ou recevoir l'État À Terre. |
| 71–75 | Oubli : le Sort que vous essayez de lancer a disparu de votre mémoire. Si vous l'aviez appris par cœur auparavant, vous ne vous rappelez plus et vous devez à nouveau le mémoriser. Si vous le lancez à l'aide d'un grimoire, la page sur laquelle il est inscrit s'enflamme. Le Sort est perdu et, à moins qu'une action appropriée ne soit entreprise rapidement, le grimoire reçoit un État En flammes. |
| 76–80 | Cœur de traître : les Dieux Sombres vous incitent à commettre une horrible perfidie. Si vous attaquez ou trahissez un allié dans toute la mesure de vos capacités, regagnez tous vos Points de Chance. Si vous faites perdre un Point de Destin à un autre Personnage, gagnez +1 Point de Destin. |
| 81–85 | Terrible affaiblissement : recevez 1 Point de Corruption, 1 État À Terre et 1 État Exténué. |
| 86–90 | Puanteur infernale : vous sentez vraiment mauvais ! Vous recevez le Trait de créature Perturbant (voir WFJDR, page 341), et probablement l'inimitié de toute personne ayant de l'odorat. Cet effet dure 1d10 heures. |
| 91–95 | Drain de puissance : vous êtes incapable d'utiliser le Talent vous permettant de lancer des Sorts (en général Magie des Arcanes), pendant 1d10 minutes. |
| 96–00 | Contre-réaction aethyrique : quiconque situé dans un rayon en mètres égal à votre Bonus de Force Mentale, qu'il soit allié ou ennemi, subit 1d10 Points de Blessure qui ignorent le Bonus d'Endurance et les PA, et reçoit 1 État À Terre. S'il n'y a aucune cible à portée, la magie n'a nulle part où aller, donc votre tête explose, vous tuant instantanément. |

**Voir aussi :** [Tableau des Incantations Imparfaites Majeures (LDB)](#tableau-des-incantations-imparfaites-majeures-d100-verbatim), [Tableau des Incantations Imparfaites Mineures (VDM)](#tableau-des-incantations-imparfaites-mineures--révision-vdm-d100-verbatim)

---

## Nouveaux Sorts d'Arcane (VDM)

**Sources RAW :** `VDM 11 l.5`, `l.7`, `l.13-15`, `l.21-23`, `l.29-31`, `l.41-43`, `l.53-55`, `l.63`, `l.65-67`, `l.78-80`, `l.86`, `l.86`, `l.88-90`

VDM ajoute des Sorts d'Arcane, apprenables par un lanceur de **n'importe quel Domaine**. Cadre : ils sont considérés **en tous points comme des Sorts de Domaine** et ne s'apprennent/enseignent qu'entre porteurs du même Talent `Magie des Arcanes`. Plusieurs sont conçus pour renforcer les **Fabriqués** (ex. la bête des marais). *Le détail mécanique de ces sorts relève du catalogue de sorts (`src/data/spells.json`) ; on ne consigne ici que le cadre et la liste des NI.*

> **Verbatim** (VDM 11 l.5) : « Les lanceurs de sorts de n'importe quel Domaine de Magie peuvent apprendre des Sorts d'Arcane. »
> **Verbatim** (VDM 11 l.7) : « Ils ne peuvent être appris et enseignés qu'à ceux partageant le même Talent *Magie des Arcanes* (voir **WFJDR**, page 242) »

| Sort d'Arcane (VDM) | NI | Note (règle) |
|---|---|---|
| Agressivité de la Maresang | 2 | Octroie le Trait *Frénésie* à une bête des marais. |
| Argile fertile | 4 | Une bête des marais régénère le double de Points de Blessure. |
| Décrypter une malédiction | 4 | Révèle si un objet est maudit ; échec au Test d'Intelligence → Exposition Modérée à la Corruption. |
| Effondrement de Fabriqué | 6 | Test opposé Force Mentale/Endurance vs Fabriqué → le rend inerte. |
| Perturber la Magie | 8 | Dissipation agressive : cible un sorcier en train de focaliser un Sort/Rituel ; Test opposé de Force Mentale → son sort échoue + Incantation Imparfaite Mineure. |
| Secourir un serviteur magique | 2 | Soigne un Fabriqué/familier (BEnd Points de Blessure ; double avec +3 DR). |
| Silence | 4 | ZdE (BFM) m sans aucun son ; l'incantation dans la zone subit −3 DR. |
| Varech avarié | 4 | Octroie le Trait *Perturbant* à une bête des marais. |

> **Verbatim** *Perturber la Magie* (VDM 11 l.63) : « Vous disposez d'une forme plus agressive de Dissipation qui cible un sorcier en train de focaliser de la magie pour un Sort ou un Rituel. »
> **Verbatim** *Silence* (VDM 11 l.86) : « Ceci perturbe l'incantation qui subit une pénalité de −3 DR. »

**Voir aussi :** [Types de sorts](#types-de-sorts), [Dissipation (ajouts VDM)](#dissipation-ajouts-vdm), [La Magie Rituelle (VDM)](#la-magie-rituelle-nouveau--vdm)

---

## La Magie Rituelle (nouveau — VDM)

**Sources RAW :** `VDM 12 l.5`, `l.11`, `l.21`, `l.27`, `l.29`, `l.31`, `l.33`

### Règle

#### Accomplir un Rituel › Les étapes

**Un sort très puissant, qui demande des composants, des conditions et des sacrifices.** (VDM 12 l.5)

1. **Pratique un des Domaines** que le Rituel demande. (VDM 12 l.23)
2. **Connais-le** : paie ses PX. Ou lis-le dans un grimoire, les deux mains libres, et son NI est multiplié par 4. (VDM 12 l.11, VDM 12 l.25)
3. **Réunis ses composants.** Ils sont obligatoires, et consommés. Ils adoucissent aussi une Incantation Imparfaite. (VDM 12 l.27)
4. **Remplis ses conditions**, de lieu ou de moment. (VDM 12 l.29)
5. **Focalise, puis lance-le** comme un sort, en faisant ses sacrifices. (VDM 12 l.21, VDM 12 l.31)

**Commencé, il doit être achevé.** Sinon, ses conséquences tombent. (VDM 12 l.33)

### Preuves

Nouveauté VDM : les **Rituels** sont des sorts puissants et complexes dont l'incantation dépend souvent d'un environnement particulier et de composants rassemblés ; opérations dangereuses exigeant de concentrer de grandes quantités de magie et de **renoncer à une partie de soi**. Un Rituel peut être commencé **depuis un grimoire** (si le Domaine est possédé, deux mains libres) mais son **NI est alors quatre fois** la normale.

> **Verbatim** (VDM 12 l.11) : « Le NI du Rituel est alors quatre fois ce qu'il serait en temps normal. »

**Anatomie d'un Rituel (VDM 12 l.19-35) :**
- **NI** : comme les Sorts, mais les Rituels demandent bien plus d'énergie.
- **Type** : Domaine(s) autorisé(s) — un lanceur hors de ces Domaines ne peut pas y prendre part.
- **PX d'apprentissage** : coût en PX pour mémoriser le Rituel.
- **Composants** : **non facultatifs** (contrairement aux Sorts) — nécessaires et **consommés** durant le Rituel.
- **Conditions** : exigences environnementales (lieu précis, forte concentration d'énergie magique…).
- **Sacrifices** : le sorcier se défait d'une partie de lui-même au début du Rituel (souvent un risque de blessure, parfois davantage).
- **Conséquences** : une fois entamé, le Rituel doit être achevé, sinon les conséquences décrites se produisent.
- **Description** : effets du Rituel.

> **Verbatim** (VDM 12 l.27) : « **Composants :** les Composants limitent les risques d'Incantation Imparfaite comme pour les Sorts, mais ils ne sont pas facultatifs. Pour que le Rituel fonctionne, les Composants sont donc nécessaires et consommés durant celui-ci. »

**Voir aussi :** [Rituels — liste (VDM)](#rituels--liste-vdm), [Nouvelles Activités magiques (VDM)](#nouvelles-activités-magiques-vdm), [Composants / Ingrédients](#composants--ingrédients)

---

## Rituels — liste (VDM)

**Sources RAW :** `VDM 12 l.40`, `l.56`, `l.72`, `l.137`, `l.177`, `l.189`, `l.207`, `l.228`, `l.244`, `l.260`, `l.280`, `l.303`, `l.317`, `l.334`, `l.350`, `l.368`, `l.382`

### Règle

#### Les Rituels › Tous les Rituels

| Rituel | NI | PX | Domaine |
|---|---|---|---|
| Art de la malédiction | = | = | Tous. La moitié pour Sorcellerie, Démonologie, Nécromancie, Chaos |
| Corrompre une pierre gardienne | = | = | Domaines sombres |
| Créer un Fabriqué | = et ses Traits | = | Tous |
| Créer un familier | = | = | Tous |
| Créer une pierre de pouvoir | = | = | Les huit Vents |
| Créer une propriété de pierre gardienne | = | = | Tous |
| Les Faux croisées | = | = | Mort |
| Graver une pierre d'ogham | = | = | Tous |
| Imprégner un bâton | = | = | Les huit Vents |
| Invocation de démon | = | = | Démonologie |
| Invoquer l'élémentaire de la Mort | 90 | 500 | Mort |
| Invoquer Jack des Cendres | 85 | 500 | Feu |
| Invoquer le Prédateur sanglant | 85 | 500 | Bête |
| Lever une malédiction | = | = | Tous |
| Lier une bête monstrueuse | = | = | Bête |
| Lier un esprit à une pierre de pouvoir | = | = | Les huit Vents |
| Matérialiser le marais-vivant | = | = | Mort, Vie, Ombres, Magie naturelle, Sorcellerie |

(VDM 12 l.40-42, VDM 12 l.56-58, VDM 12 l.72-74, VDM 12 l.137-139, VDM 12 l.177-179, VDM 12 l.189-191, VDM 12 l.207, VDM 12 l.228-230, VDM 12 l.244-246, VDM 12 l.260-262, VDM 12 l.280-282, VDM 12 l.303, VDM 12 l.317-319, VDM 12 l.334-336, VDM 12 l.350-352, VDM 12 l.368-370, VDM 12 l.382-384)

#### Les Rituels › Maudire un objet, lever une malédiction

**Art de la malédiction** donne à un objet un pouvoir, et un revers ironique ou dangereux. Tu les choisis avec le MJ. (VDM 12 l.52)

- **Il faut** l'objet, rien d'autre. (VDM 12 l.44-46)
- **Sacrifice** : 1 Point de Blessure, perdu pour toujours, et une Exposition Modérée à la Corruption. (VDM 12 l.48)
- **Raté** : l'objet est détruit. (VDM 12 l.50)

**Lever une malédiction** retire à l'objet son pouvoir et son revers. Une arme reste *Magique*. (VDM 12 l.346)

- **Il faut** l'objet, et avoir réussi sur lui le sort *Décrypter une malédiction*. (VDM 12 l.338-340)
- **Sacrifice** : à chaque Round de Focalisation, Test de Calme Accessible (+20), ou Exposition Modérée à la Corruption. (VDM 12 l.342)
- **Raté** : rien de plus. (VDM 12 l.344)

#### Les Rituels › Bâton et pierre de pouvoir

**Imprégner un bâton** en fait un bâton enchanté. (VDM 12 l.256)

- **Il faut** un bâton de combat ou une tige de métal aussi longue, et des ornements de ton Domaine. (VDM 12 l.248)
- **Sacrifice** : 1 point de Chance ou de Détermination, qui revient comme d'habitude. (VDM 12 l.252)
- **Raté** : tout est détruit. (VDM 12 l.254)

**Créer une pierre de pouvoir** en fait une de ton Domaine. (VDM 12 l.185)

- **Il faut** deux apprentis au moins. Sur une Jonction tellurique ou un Appui arcanique, le NI est divisé par deux. (VDM 12 l.181)
- **Sacrifice** : 1d10 heures de préparation, pour toi et tes apprentis. (VDM 12 l.183)

**Lier un esprit à une pierre de pouvoir** y enferme un élémentaire mineur. (VDM 12 l.376)

- **Il faut** la pierre et l'élémentaire. Sur une Jonction tellurique ou un Appui arcanique, le NI est divisé par deux. (VDM 12 l.370)
- **Aucun sacrifice**, ni conséquence si tu rates. (VDM 12 l.372, VDM 12 l.374)
- **Tout autre esprit** relève du MJ, et gardera rancune. (VDM 12 l.378)

#### Les Rituels › Pierres gardiennes et oghams

**Créer une propriété de pierre gardienne** ajoute à la pierre Amplification, Isolation, Atténuation ou Réfraction. (VDM 12 l.201)

- **Il faut** une pierre active, sur une ligne de force artificielle. (VDM 12 l.193)
- **Gêner le Grand Vortex** peut t'attirer la colère des Hauts Elfes. (VDM 12 l.203)

**Corrompre une pierre gardienne** la change en source de *Dhar*, et coupe la ligne de force. Les Hauts Elfes traqueront les coupables. (VDM 12 l.66, VDM 12 l.68)

**Graver une pierre d'ogham** en crée une neuve, avec Attraction, Isolation ou Atténuation. (VDM 12 l.240)

- **Il faut** un bloc de granite veiné de quartz, d'environ 1,80 mètre sur 30 centimètres. (VDM 12 l.232)
- **Et avant de commencer** : *Lire/Écrire*, un Test de Langue (Magick) Complexe (−10) et un Test d'Art (Gravure) Accessible (+20). (VDM 12 l.234)

**Pour les trois** : à chaque Round de Focalisation, Test de Résistance Accessible (+20), ou 1 État *Exténué*. (VDM 12 l.60-62, VDM 12 l.195-197, VDM 12 l.236)

#### Les Rituels › Les Faux croisées

**Une gravure qu'un mort-vivant a du mal à franchir**, au-dessus de l'entrée d'une tombe ou d'une grotte. (VDM 12 l.211)

1. **Grave le symbole**, un mort-vivant étant au-delà du passage : Test étendu d'Art (Gravure) Intermédiaire (+0), 20 DR. (VDM 12 l.211)
2. **À chaque Round de Focalisation** : Test de Calme Accessible (+20), ou 1 Blessure sans compter Endurance ni armure. (VDM 12 l.213)
3. **Raté** : l'entité sait que tu veux l'enfermer. (VDM 12 l.215)

| Pour passer | Test | Raté |
|---|---|---|
| Mort-vivant | Calme Très Difficile (−30) | 1 État *Exténué* par DR d'échec |
| Mort-vivant *Fabriqué* | Résistance Très Difficile (−30) | 1 Blessure par DR d'échec |

(VDM 12 l.219, VDM 12 l.223)

**Il peut réessayer à chaque Tour.** Ces États *Exténué* ne partent qu'après une nuit complète. (VDM 12 l.221)

#### Les Rituels › Invoquer un démon

**Le démon apparaît dans ton *Octogramme***, et y reste ton Bonus d'Intelligence en jours. Tu peux lui parler, mais rien ne l'oblige à répondre ou à obéir : il faudra pactiser. (VDM 12 l.272, VDM 12 l.274)

- **Il faut** un de ses noms, un carnage pendant le Rituel, et le sort *Octogramme* lancé juste avant. (VDM 12 l.264, VDM 12 l.266)
- **Bien le connaître** donne jusqu'à +3 DR. (VDM 12 l.276)
- **Sacrifice** : à chaque Round de Focalisation, Test de Résistance Accessible (+20), ou 1 point de Force ou d'Endurance perdu pour toujours, au hasard. (VDM 12 l.268)
- **Raté** : il sait qui l'a dérangé, et le prend mal. (VDM 12 l.270)

#### Les Rituels › Invoquer un élémentaire

**Il faut pour les trois** une Saturation Extrême, un Appui arcanique ou une Tempête de Magie. (VDM 12 l.284, VDM 12 l.307, VDM 12 l.323)

| Élémentaire | Composant | Raté, à ton Bonus de Force Mentale en mètres, toi compris |
|---|---|---|
| **Mort** | Un sablier rempli de poudre d'os d'un roi | Ton Bonus de Force Mentale en Blessures, sans compter Endurance ni armure, et *À Terre* |
| **Feu**, Jack des Cendres | Un énorme bûcher, alimenté tout du long | 4 États *En Flammes* |
| **Bête**, le Prédateur sanglant | Un totem d'os et de peaux de huit gros animaux frais | 12 Dégâts, sans compter le cuir ni la fourrure |

(VDM 12 l.284, VDM 12 l.288, VDM 12 l.305, VDM 12 l.311, VDM 12 l.321, VDM 12 l.327)

- **Sacrifice** : à chaque Round de Focalisation, Test de Résistance, ou 1 État *Exténué*. Intermédiaire (+0) pour la Mort, Accessible (+20) pour les deux autres. (VDM 12 l.286, VDM 12 l.309, VDM 12 l.325)
- **Pour le contrôler** : Test opposé, ta Force Mentale contre sa Force. Raté, il attaque la créature la plus proche jusqu'à sa destruction. (VDM 12 l.295)
- **Il vit** ton Bonus de Force Mentale en jours, le double dans une Saturation Extrême. Tu peux le renvoyer quand tu veux. (VDM 12 l.297, VDM 12 l.299)

#### Les Rituels › Lier une bête monstrueuse

**Elle te sert ton Bonus de Force Mentale en jours**, puis redevient elle-même, pleine de rancune. (VDM 12 l.364)

- **Il faut** le crâne ou la peau d'une bête de son espèce, et son antre à moins de ta Force Mentale en mètres. (VDM 12 l.354, VDM 12 l.356)
- **Pour la contrôler** : Test opposé de Force Mentale. Raté, elle t'attaque presque toujours. (VDM 12 l.362)
- **Sacrifice** : à chaque Round de Focalisation, Test de Résistance Accessible (+20), ou 1 État *Exténué*. (VDM 12 l.358)
- **Raté** : elle sent qu'on a voulu l'asservir, et se sent menacée. (VDM 12 l.360)

#### Les Rituels › Matérialiser le marais-vivant

**Une bête des marais se lève et t'obéit**, ton Bonus de Force Mentale en jours, le double dans une Saturation Extrême. Tu peux la renvoyer quand tu veux. (VDM 12 l.394)

- **Il faut** un cœur-de-pierre et de la matière organique, dans une Saturation Élevée, Extrême ou Corrompue, sur un Appui arcanique ou par une Tempête de Magie. (VDM 12 l.386, VDM 12 l.388)
- **Sacrifice** : à chaque Round de Focalisation, Test de Résistance Accessible (+20), ou 1 point de Force ou d'Endurance perdu pour toujours, au hasard. (VDM 12 l.390)
- **Raté** : tu gardes le cœur-de-pierre. (VDM 12 l.392)

### Preuves

Liste des Rituels VDM (NI / Type / PX d'apprentissage lus dans chaque bloc de règles ; *les descriptions complètes relèvent du catalogue*). Bien noter les NI **variables** (Force Mentale de l'entité, Points de Blessure de la bête).

| Rituel | NI | Type | PX | Effet (résumé) |
|---|---|---|---|---|
| Art de la malédiction | 50 (25) | N'importe quel Domaine (réduit : Sorcellerie/Démonologie/Nécromancie/Chaos) | 200 (100) | Imprègne un objet d'un bienfait + méfait. Sacrifice : 1 PB définitif + Exposition Modérée à la Corruption. |
| Corrompre une pierre gardienne | 60 | N'importe quel Domaine sombre | 450 | Corrompt une pierre gardienne ; interrompt la ligne de force (les hauts elfes de Saphery traquent les responsables). |
| Créer un Fabriqué | 60 | N'importe quel Domaine | 400 | Anime une forme brute en Fabriqué (profil ci-dessous) ; Traits additionnels = +NI. |
| Créer un familier | 45 | N'importe quel Domaine | 250 | Crée un familier (pouvoir/sorts/combat). Sacrifice définitif : 1 PB, Destin ou Résilience. 2ᵉ familier : NI 80, 2 points. |
| Créer une pierre de pouvoir | 64 | N'importe quel Domaine des Huit Vents | 400 | Produit une pierre de pouvoir du Domaine. Jonction tellurique/Appui arcanique → NI ÷ 2. |
| Créer une propriété de pierre gardienne | 40 | N'importe quel Domaine | 300 | Crée un effet Amplification/Isolation/Atténuation/Réfraction sur une pierre gardienne active. |
| Les Faux croisées | Force Mentale de l'entité | Domaine de la Mort | 400 | Grave un seuil bloquant les morts-vivants (Test de Calme/Résistance Très difficile pour passer). |
| Graver une pierre d'ogham | 50 | N'importe quel Domaine | 450 | Crée une pierre d'ogham (Attraction/Isolation/Atténuation). |
| Imprégner un bâton | 35 | N'importe quel Domaine des Huit Vents | 100 | Enchante un bâton de combat / une baguette en métal. Sacrifice : 1 Point de Chance ou Détermination. |
| Invocation de démon | Force Mentale du démon | Domaine de la Démonologie | 400 | Invoque un démon dans un *Octogramme* préparé ; reste BInt jours. Bonus +3 DR selon les recherches sur son nom. |
| Invocation de l'élémentaire incarné de la Mort | 90 | Domaine de la Mort | 500 | Fait éclore un élémentaire incarné de la Mort d'un sablier d'os de monarque. |
| Invocation de Jack des Cendres | 85 | Domaine du Feu | 500 | Convoque un élémentaire incarné du Feu (bûcher). |
| Invocation du Prédateur sanglant | 85 | Domaine de la Bête | 500 | Convoque un élémentaire incarné de la Bête (totem d'os et de peaux). |
| Lever une malédiction | 40 | N'importe quel Domaine | 200 | Lève une malédiction décryptée ; une arme conserve son Atout *Magique*. |
| Lier une bête monstrueuse | égal aux Points de Blessure de la Bête | Domaine de la Bête | 400 | Asservit une bête (BFM jours) via Test opposé de Force Mentale. |
| Lier un esprit à une pierre de pouvoir | 32 | N'importe quel Domaine des Huit Vents | 600 | Lie un élémentaire mineur/esprit à une pierre de pouvoir. Jonction/Appui → NI ÷ 2. |
| Matérialiser le marais-vivant | 40 | Mort, Vie, Ombres, Magie naturelle, Sorcellerie | 400 | Assemble une bête des marais (Fabriqué), vit BFM jours. |

> **Verbatim NI variable** (VDM 12 l.350) : « **NI :** égal aux Points de Blessure de la Bête **Type :** Domaine de la Bête »
> **Verbatim NI variable** (VDM 12 l.207) : « **NI :** Force Mentale de l'entité **Type :** Domaine de la Mort **PX d'apprentissage :** 400 »

**Implémente :** [État calculé](../implemente.generated.md#4emagierituels-liste-vdm)

**Voir aussi :** [La Magie Rituelle (VDM)](#la-magie-rituelle-nouveau--vdm), [Créer un Fabriqué (VDM)](#créer-un-fabriqué--profil--traits-de-fabriqué-vdm), [Créer un familier (VDM)](#créer-un-familier--traits-de-familier-vdm)

---

## Créer un Fabriqué — profil & Traits de Fabriqué (VDM)

**Sources RAW :** `VDM 12 l.84`, `l.103-106` (profil), `l.108`, `l.110`, `l.112` (titre), `l.114-133` (table)

### Règle

#### Fabriqués et élémentaires mineurs › Créer un Fabriqué

**Donne vie à un corps que tu as construit** : automate, marionnette, armure vide, amas de chair. (VDM 12 l.84)

- **Sacrifice** : à chaque Round de Focalisation, Test de Résistance Accessible (+20), ou 1 point de Force ou d'Endurance perdu pour toujours. (VDM 12 l.80)

| M | CC | CT | F | E | B |
|---|---|---|---|---|---|
| 4 | 25 | – | 45 | 45 | 32 |

(VDM 12 l.105-106)

| I | Ag | Dex | Int | FM | Soc |
|---|---|---|---|---|---|
| 10 | 20 | 10 | – | – | – |

(VDM 12 l.105-106)

**Traits** : *Arme* +8, *Fabriqué*, *Insensible à la douleur*, *Instable*, *Taille (Grande)*. (VDM 12 l.108)

**Ajoute des Traits** en montant le NI du Rituel : (VDM 12 l.110)

| Trait | NI |
|---|---|
| Brutal, Cornes (BF+3), Endurant, Se cabrer | +5 chacun |
| Champion, Coriace, Grand, Increvable | +10 chacun |
| Foulée, Grimpant, Rapide | +20 chacun |
| Vol (20) | +30 |
| Taille Minuscule | −20 |
| Taille Très petite | −15 |
| Taille Petite | −10 |
| Taille Moyenne | −5 |
| Taille Énorme | +60 |
| Taille Monstrueuse | +120 |

(VDM 12 l.116-133)

### Preuves

Le Rituel *Créer un Fabriqué* (NI 60, cf. liste) façonne un corps de matériaux bruts (automate de métal, marionnette, amas organique, armure vide…). Profil par défaut d'un Fabriqué :

> **Verbatim** (VDM 12 l.84) : « Par défaut, un Fabriqué a le profil suivant : »

| M | CC | CT | F | E | I | Ag | Dex | Int | FM | Soc | B |
|---|----|----|----|----|----|----|-----|-----|----|-----|----|
| 4 | 25 | – | 45 | 45 | 10 | 20 | 10 | – | – | – | 32 |

**Traits :** Arme +8, Fabriqué, Insensible à la douleur, Instable, Taille (Grande).

Ajouter des Traits de créature augmente le NI du Rituel (force/résistance plus faciles, manœuvrabilité plus difficile) :

**Traits de Fabriqué (modificateur de NI, recopié verbatim VDM 12 l.114-133) :**

| Trait | NI |
|---|---|
| Brutal | +5 |
| Champion | +10 |
| Coriace | +10 |
| Cornes (BF +3) | +5 |
| Endurant | +5 |
| Foulée | +20 |
| Grand | +10 |
| Grimpant | +20 |
| Increvable | +10 |
| Rapide | +20 |
| Se cabrer | +5 |
| Taille (Minuscule) | −20 |
| Taille (Très petite) | −15 |
| Taille (Petite) | −10 |
| Taille (Moyenne) | −5 |
| Taille (Énorme) | +60 |
| Taille (Monstrueuse) | +120 |
| Vol (20) | +30 |

> **Verbatim** (VDM 12 l.108) : « **Traits :** Arme +8, Fabriqué, Insensible à la douleur, Instable, Taille (Grande) »

**Voir aussi :** [Rituels — liste (VDM)](#rituels--liste-vdm), [Élémentaires mineurs (VDM)](#élémentaires-mineurs-vdm)

---

## Élémentaires mineurs (VDM)

**Sources RAW :** `VDM 12 l.90`, `l.92`, `l.94`, `l.96`, `l.98`

### Règle

#### Fabriqués et élémentaires mineurs › Invoquer un élémentaire mineur

**Le même Rituel que pour un Fabriqué**, avec ces changements : (VDM 12 l.88)

- **Le NI total est doublé**, mais il ne faut pas de corps. (VDM 12 l.90)
- **Traits** : *Magique* et *Taille (Petite)*, avec *Empreint de Magie* pour le Vent qui l'a appelé. (VDM 12 l.92, VDM 12 l.94)
- **Pour le contrôler** : Test opposé, ta Force Mentale contre sa Force. Raté, le MJ décide : il disparaît, attaque ou obéit au premier qui lui donne un ordre. (VDM 12 l.96)
- **Il vit** ton Bonus de Force Mentale en jours, le double dans une Saturation Élevée ou Extrême. (VDM 12 l.98)
- **Dans une pierre de pouvoir**, il ne vieillit plus. Libéré, il recommence. (VDM 12 l.100)

### Preuves

Les élémentaires mineurs et esprits de la nature stupides sont considérés comme des **Fabriqués** ; leur convocation suit le Rituel *Créer un Fabriqué* avec ces changements :
- Traits décidés comme pour un assemblage ; s'ils n'occupent pas d'enveloppe, le **NI total est doublé**.
- Ils ont le Trait de créature **Magique**, le Talent **Empreint de Magie (Vent)** correspondant au Vent d'invocation, et le Trait **Taille (Petite)**.
- À la manifestation, l'invocateur fait un **Test opposé de Force Mentale/Force** pour le contrôler ; incontrôlés, ils réagissent au gré du MJ.
- Ils vivent **(Bonus de Force Mentale) jours** ; en Saturation Élevée/Extrême, durée de vie **doublée**. Un élémentaire mineur peut être **lié à une pierre de pouvoir** (Rituel dédié) pour rester sur le plan matériel.

> **Verbatim** (VDM 12 l.90) : « Si les élémentaires mineurs n'ont pas besoin d'occuper une enveloppe, les matérialiser demande plus de Magie. Le NI total est alors doublé. »
> **Verbatim** (VDM 12 l.98) : « La créature vit un nombre de jours égal au Bonus de Force Mentale de l'invocateur. Tant que l'élémentaire mineur se trouve dans une zone de Saturation environnementale Élevée ou Extrême, sa durée de vie est doublée. »

**Voir aussi :** [Créer un Fabriqué (VDM)](#créer-un-fabriqué--profil--traits-de-fabriqué-vdm), [Rituels — liste (VDM)](#rituels--liste-vdm)

---

## Créer un familier — Traits de familier (VDM)

**Sources RAW :** `VDM 12 l.141`, `l.145`, `l.153`, `l.155`, `l.160` (titre), `l.162-173` (table) · `VDM 82 l.9`, `VDM 82 l.21`, `VDM 82 l.23-30` (table), `VDM 82 l.112-179` (apparences)

### Règle

#### En avoir un › Créer un familier

1. **Prépare un réceptacle** : marionnette, chat, petit squelette, grimoire. Une simple idée peut servir, mais le NI double. (VDM 12 l.141)
2. **Accomplis le Rituel** : NI 45, tout Domaine, 250 PX pour l'apprendre. (VDM 12 l.137, VDM 12 l.139)
3. **Sacrifie pour toujours** 1 Point de Blessure, de Destin ou de Résilience, au choix. (VDM 12 l.145) <!-- 4e -->
3. **Sacrifie pour toujours** 1 Point de Blessure ou de Destin, ou 1 point de ton maximum de Chance, au choix. (VDM 12 l.145) <!-- 5e -->
4. **Raté** : le réceptacle est détruit. (VDM 12 l.147)

**Un second familier** : NI 80, et 2 Points à sacrifier. (VDM 12 l.153)

**Sa forme change le NI.** Sans précision, il est humanoïde. (VDM 12 l.155, VDM 12 l.157)

| Il est, ou il a | NI |
|---|---|
| Protection (10+) | +30 |
| Amphibie | +20 |
| Vol (20) | +20 |
| Foulée | +10 |
| Infravision | +5 |
| Sans odorat | −5 |
| Taille (Très petite) | −5 |
| Sans bras | −10 |
| Sans parole | −10 |
| Taille (Minuscule) | −10 |

(VDM 12 l.162-173)

### Preuves

Le Rituel *Créer un familier* (NI 45) imprègne un **réceptacle** (marionnette, chat, petit squelette, grimoire… ou une idée/concept — dans ce cas **NI doublé**) d'une part de l'essence du sorcier. On obtient un familier de **pouvoir**, de **sorts** ou de **combat** — ce sont des Personnages à part entière, obligés de protéger et obéir. **Sacrifice définitif** : au choix 1 Point de Blessure, de Destin ou de Résilience. Un **second familier** porte le NI à **80** et exige **2** de ces points.

> **Verbatim** (VDM 12 l.145) : « Durant le Rituel, le lanceur de sorts doit définitivement abandonner au choix 1 Point de Blessure, de Destin ou de Résilience. »
> **Verbatim** (VDM 12 l.153) : « Le NI passe à 80 et les Sacrifices exigent 2 Points de Blessure, de Destin ou de Résilience. »

Changer la forme du familier modifie le NI :

**Traits de familier (modificateur de NI, recopié verbatim VDM 12 l.162-173) :**

| Trait | NI |
|---|---|
| Amphibie | +20 |
| Foulée | +10 |
| Infravision | +5 |
| Protection (10+) | +30 |
| Sans bras | −10 |
| Sans odorat | −5 |
| Sans parole | −10 |
| Taille (Minuscule) | −10 |
| Taille (Très petite) | −5 |
| Vol (20) | +20 |

**Catégories et Domaine.** Les trois catégories sont mécaniquement distinctes (`VDM 82 l.9`) : **combat** = garde du corps du créateur, **pouvoir** = seconde son maître (lancement de sorts, compréhension de la magie), **sorts** = magicien de plein droit. Le Domaine du lanceur décide des catégories qui lui sont accessibles et de l'apparence habituelle.

**DOMAINES ET FAMILIERS (recopié verbatim `VDM 82 l.23-30`) :**

| Domaine | Apparence habituelle du familier | Catégorie de familier |
|---|---|---|
| Un des Domaines de Collège | Variable, voir page 182 | Combat, pouvoir ou sorts |
| Domaine de la Sorcellerie | Animal de compagnie | Pouvoir |
| Domaine de la Magie naturelle | Animal de compagnie | Pouvoir |
| Domaine de la Nécromancie | Petit fabriqué mort-vivant | Combat ou pouvoir |
| Domaine de la Démonologie ou du Chaos | Entité démoniaque toute petite | Combat, pouvoir ou sorts |

> **Verbatim** (`VDM 82 l.21`) : « Partez du principe qu'ils sont rarement plus grands qu'un chat domestique replet. Les familiers de combat sont un peu plus grands, approchant la taille d'un halfling. »
> **Verbatim** (`VDM 12 l.155`) : « Par défaut, on suppose que les familiers ont une apparence humanoïde. »

**Apparences par Vent.** Ce défaut humanoïde est précisé par `VDM 82 l.112-179` (« Apparences des familiers ») : une forme décrite pour chacune des 24 cases 8 Vents (*Hysh*, *Chamon*, *Ghyran*, *Azyr*, *Ulgu*, *Shyish*, *Aqshy*, *Ghur*) × 3 catégories (combat, pouvoir, sorts) — ex. `VDM 82 l.159` (*Shyish*, combat) : « Un corbeau étrangement grand et puissant avec des yeux améthyste. » Les 24 descriptions vivent verbatim dans [`catalogue-creatures.md`](catalogue-creatures.md) (§ `[VDM 79] Créatures magiques`).

**Voir aussi :** [Rituels — liste (VDM)](#rituels--liste-vdm), [Nouvelles Activités magiques (VDM)](#nouvelles-activités-magiques-vdm), [Atlas Familiers](familiers.md)

---

## Nouvelles Activités magiques (VDM)

**Sources RAW :** `VDM 13 l.5`, `l.13`, `l.19`, `l.23-26`, `l.30`, `l.32`, `l.34`, `VDM 75 l.247`

### Règle

#### Accomplir un Rituel › Entre deux aventures

**L'Activité *Accomplir un Rituel*** divise son NI par deux, arrondi au supérieur. (VDM 13 l.13)

- **Le lieu** : si le MJ est d'accord, tu trouves facilement un endroit à la Saturation Élevée ou Extrême. (VDM 13 l.11)
- **Le risque** : l'effet peut s'éteindre avant la prochaine aventure, ou tes ennemis avoir vent de tes travaux. (VDM 13 l.9)

### Preuves

VDM ajoute des Activités disponibles entre deux aventures pour les lanceurs de sorts (les Activités de confection d'objets magiques restant dans *Archives de l'Empire Vol. II*).

- **Accomplir un Rituel** : mener un Rituel en Activité, dans un lieu propice (Saturation magique Élevée/Extrême aisée à trouver si MJ + Joueur d'accord). Avantage : le **NI du Rituel est réduit de moitié (arrondi à l'entier supérieur)** ; risque : les effets peuvent s'estomper au retour à l'aventure, ou les ennemis prendre des contre-mesures.
- **Améliorer un familier** : le créateur choisit cette Activité et fait un **Test de Recherche Difficile (−20)** ; en cas de succès, le familier peut alors entreprendre une Activité (Entraînement, Apprentissage particulier — sauf Talents Béni/Invocation/Âme pure —, Entraînement à une arme inhabituelle ou Test d'objets magiques selon son type).
- **Brasser une potion** : suit le procédé de fabrication ; requiert tous les ingrédients (ou *Passer commande* / *Réunir des ingrédients*) et l'accès à un **laboratoire**, sauf Talent `Concocter`.
- **Réunir des ingrédients** : passer une semaine dans un lieu adéquat pour rassembler des ingrédients de potions ; réessayable via une seconde Activité en cas d'échec.

> **Verbatim** (VDM 13 l.13) : « Afin de représenter ce second avantage, le NI du Rituel est réduit de moitié (arrondi à l'entier supérieur). »
> **Verbatim** (VDM 13 l.19) : « Pour améliorer son familier, le sorcier qui l'a créé doit choisir cette Activité et effectuer un Test de **Recherche Difficile (−20)**. »
> **Verbatim** (`VDM 75 l.247`) : « L'acquisition des locaux et de l'équipement requis pour un laboratoire alchimique coûte 100 CO. Un laboratoire de piètre qualité coûte 50 CO, mais impose −1 DR aux Tests de brassage. Un laboratoire de bonne qualité coûte 200 CO et donne +1 DR aux Tests de brassage. »

**Voir aussi :** [La Magie Rituelle (VDM)](#la-magie-rituelle-nouveau--vdm), [Créer un familier (VDM)](#créer-un-familier--traits-de-familier-vdm)

---

## Saturation environnementale (niveaux d'intensité)

**Sources RAW :** `VDM 85 l.3-24`

### Règle

#### Un lieu saturé › Les cinq niveaux

**La magie imprègne les lieux**, avec un ou deux Vents plus forts que les autres. (VDM 85 l.5)

| Saturation | Pour lancer un sort | Ce qu'on y voit |
|---|---|---|
| **Basse** | −1 DR en Incantation et en Focalisation | Rien |
| **Normale** | Rien | Rien |
| **Élevée** | Vents dominants : +1 DR en Incantation et en Focalisation | 1 ou 2 effets |
| **Extrême** | Vents dominants : +2 DR en Incantation, +1 DR en Focalisation. Autres : +1 DR en Incantation | 3 ou 4 effets |
| **Corrompue** | Voir « Un lieu corrompu » | Voir « Un lieu corrompu » |

(VDM 85 l.7, VDM 85 l.16, VDM 87 l.98-102)

**Elle monte d'un niveau par an**, si rien ne l'évacue. (VDM 85 l.9)

#### Un lieu saturé › Quel Vent, quels effets

**Le dernier effet de chaque Vent** n'arrive que dans une Saturation Extrême. (VDM 85 l.20)

| Vent | Où | Effets |
|---|---|---|
| **Ghyran**, Vie | Forêts, rivières, champs, lacs, sources, jungles | La végétation pousse, l'air s'embrume, les animaux se font sociables. Des arbres s'éveillent |
| **Azyr**, Cieux | Mers, rivières, montagnes, lacs, tours | Forte pluie, jacinthes des bois, nuées d'oiseaux. Orages violents |
| **Shyish**, Mort | Champs de bataille, déserts, cimetières, marais, cavernes | Calme anormal, plantes flétries, corbeaux. Apparitions |
| **Chamon**, Métal | Montagnes, mines, vallées, villages, volcans | Air lourd, orchidées, animaux qui se disputent et stockent. Sol ferreux |
| **Hysh**, Lumière | Plaines, déserts, toundra, villages, côtes, lacs | Ciel dégagé, chants d'oiseaux, ail des ours. Lumière aveuglante |
| **Ulgu**, Ombres | Vallées, marais, villages, forêts, grottes | Brouillard épais, champignons hallucinogènes, animaux muets. Illusions |
| **Ghur**, Bête | Toundra, forêts, collines, champs, plaines, jungles | Animaux sauvages, ronces, vents hurlants. Animaux géants |
| **Aqshy**, Feu | Déserts, jungles, villages, volcans | Chaleur, grandes orties, animaux irritables. Feux de forêt |

(VDM 85 l.24)

### Preuves

Quand la nature absorbe la magie plus vite qu'elle ne se dissipe, l'environnement se **sature**. La Saturation est classée en **cinq niveaux** : Basse, Normale, Élevée, Extrême, Corrompue. La magie terrestre s'équilibre rarement par couleur : selon la configuration des lieux, un à deux Vents prédominent et déterminent les Effets de Saturation. Des effets de Vents différents peuvent coexister là où plusieurs couleurs sont majoritaires. En temps normal la Saturation **augmente d'1 niveau par an** ; une Tempête de Magie peut la faire grimper brusquement, une ligne de force menant au Grand Vortex peut la faire baisser. Dans une région où un Vent souffle fort, suivre la progression **par couleur** : celle qui a la plus forte saturation détermine le niveau de la région.

Nombre d'Effets de Saturation par niveau :

| Niveau | Effets de Saturation |
|---|---|
| **Basse** | Pas d'Effets de Saturation |
| **Normale** | Pas d'Effets de Saturation |
| **Élevée** | 1 à 2 Effets de Saturation |
| **Extrême** | 3 à 4 Effets de Saturation |

> **Verbatim** (VDM 85 l.7) : « **Élevée :** 1 à 2 Effets de Saturation **Extrême :** 3 à 4 Effets de Saturation »

**Règles d'Incantation (modificateurs de DR selon le niveau)** — toute la magie terrestre ambiante est utilisable par tous les lanceurs de sorts :

- **Basse** (régions pauvres en magie) : **−1 DR** aux Tests d'Incantation **et** de Focalisation de **tous** les Domaines.
- **Normale** : aucun modificateur.
- **Élevée** : **+1 DR** aux Tests d'Incantation **et** de Focalisation pour le ou les **Domaines prépondérants**.
- **Extrême** : **+2 DR** en Incantation pour le ou les Domaines prédominants et **+1 DR** pour tous les autres Domaines (la prose ne mentionne l'Extrême qu'en Incantation ; le *Résumé des phénomènes arcaniques* y ajoute **+1 DR en Focalisation** selon le vent dominant).
- **Corrompue** : voir la [Corruption environnementale](#corruption-environnementale) ci-dessous et le *Résumé* (« +2/+1 DR Domaine de la Magie noire ou du Chaos », exposition mineure à la corruption).

> **Verbatim** (VDM 85 l.16) : « les lanceurs de sorts reçoivent +1 DR à leurs Tests d'Incantation et de Focalisation s'ils se servent du ou des Domaines de Magie prépondérants »
> **Verbatim** (VDM 85 l.16) : « Là où elle est Extrême, les Tests d'Incantation reçoivent un bonus de +2 DR pour le ou les Domaines prédominants et +1 DR pour tous les autres Domaines. »
> **Verbatim** (VDM 85 l.16) : « Une Saturation Basse, c'est-à-dire les régions pauvres en magie, impose une pénalité de −1 DR aux Tests d'Incantation et de Focalisation de tous les Domaines. »

**Effets de Saturation environnementale par Vent** (VDM 85 l.24) — les effets en *italique* apparaissent en premier ; ceux en **gras** ne se rencontrent qu'au niveau Extrême :

| Vent | Environnements sensibles | Effets de Saturation | Surnoms |
|---|---|---|---|
| **Ghyran** (Vie) | Forêts, rivières, terres agricoles, lacs, sources, jungles | *Croissance végétale* ; air embrumé ; animaux sociables ; **arbres conscients** | Les Seins maternels, l'Océan de verdure |
| **Azyr** (Cieux) | Océans, rivières, montagnes, lacs, tours | *Forte pluie* ; jacinthes des bois ; nuées d'oiseaux ; **orages violents** | La Tempête de l'aigle, la Bagarre rugissante |
| **Shyish** (Mort) | Champs de batailles, déserts, cimetières, marais, marécages, cavernes | *Calme anormal* ; plantes flétries ; nuages de corbeaux ; **apparitions fantomatiques** | La Cueillette des corbeaux, le Voile mortel |
| **Chamon** (Métal) | Montagnes, mines, vallées, villages, régions volcaniques | *Pression atmosphérique élevée* ; orchidées des montagnes ; les animaux se disputent et font des provisions ; **sol ferrugineux** | La Couverture du mineur, la Lourde Bataille |
| **Hysh** (Lumière) | Plaines, déserts, toundra, villages, littoraux, lacs | *Ciel dégagé* ; chants d'oiseaux harmonieux ; ail des ours ; **lumière aveuglante** | Le Rayonnement de la jouvencelle, les Rayons scintillants |
| **Ulgu** (Ombres) | Vallées, marais, villages, forêts, grottes | *Brouillard épais* ; champignons hallucinogènes ; animaux silencieux ; **illusions dans le brouillard** | La Brume du filou, la Purée de pois tourneboulante, le Méli-mélo mystérieux |
| **Ghur** (Bête) | Toundra, forêts, collines, terres agricoles, plaines, jungles | *Animaux sauvages* ; buissons ronceux ; vents hurlants ; **animaux gigantesques** | Le Hurlement de rage, le Râtelier du cerf |
| **Aqshy** (Feu) | Déserts, jungles, villages, régions volcaniques | *Vague de chaleur* ; grandes orties ; animaux irascibles ; **feux de forêt soudains** | La Fureur de la comète, la Sécheresse ardente, le Bûcher du sorcier |

**Voir aussi :** [Test d'incantation](#test-dincantation), [Focalisation (Test étendu)](#focalisation-test-étendu), [Grand Vortex](#grand-vortex), [Résumé des phénomènes arcaniques](#résumé-des-phénomènes-arcaniques-table-verbatim)

---

## Corruption environnementale

**Sources RAW :** `VDM 85 l.27-65`

### Règle

#### Un lieu saturé › Un lieu corrompu

**À *Geheimnisnacht* et à *Hexensnacht***, un lieu à la Saturation Extrême a 10 % de chances d'être corrompu. (VDM 85 l.29)

1. **Le MJ choisit** : corruption du Chaos, ou nécromantique. (VDM 85 l.31)
2. **Il lance deux fois** dans la colonne. (VDM 85 l.35, VDM 85 l.52)

| 1d100 | Chaos | Nécromantique |
|---|---|---|
| 01–05 | Colonnes de crânes | Forêt fossilisée |
| 06–10 | Ciel de plomb | Champs stériles |
| 11–15 | Pluie de sang | Loups funestes |
| 16–20 | Animaux enragés | Chauves-souris vampires |
| 21–25 | Herbe tranchante | Eau empoisonnée |
| 26–30 | Arbres murmurants | Morts qui marchent |
| 31–35 | Fleurs toxiques | Terre noircie |
| 36–40 | Voix attirantes | Plantes flétries |
| 41–45 | Animaux sans poils | Nuées d'insectes |
| 46–50 | Vrilles de chair | Oiseaux charognards |
| 51–55 | Arbres cristallisés | Tas d'ossements |
| 56–60 | Terre multicolore | Ciel sans soleil |
| 61–65 | Eau phosphorescente | Pluie de cendres |
| 66–70 | Foudre verte | Nuées d'esprits |
| 71–75 | Temps inconstant | Meutes de goules |
| 76–80 | Plantes pourrissantes | Marais fétide |
| 81–85 | Arbres malades | Froid glacial |
| 86–90 | Eau putride | Animaux squelettiques |
| 91–95 | Nuées de mouches boursouflées | Nuées de chauves-souris |
| 96–00 | Pustules en germination | Brume effroyable |

(VDM 85 l.39-48, VDM 85 l.56-65)

- **Pour lancer un sort** : +1 DR en Incantation et en Focalisation, avec la Magie du Chaos ou la Magie noire selon le cas. (VDM 85 l.35, VDM 85 l.52)
- **Y rester** : Exposition Mineure à la Corruption. (VDM 87 l.102)
- **Nécromantique** : les morts que Morr n'a pas bénis se relèvent, zombies et squelettes. (VDM 85 l.52)

### Preuves

L'énergie magique stagnante se corrompt : ce n'est qu'une question de temps dès qu'une région atteint le niveau **Extrême**. Deux fois par an, à son périgée, **Morrslieb** corrompt créatures et terre (dans l'Empire : **Geheimnisnacht** et **Hexensnacht**). Lors de ces nuits, une zone de Saturation Extrême a **10 % de chance d'être corrompue**. Le MJ choisit alors la nature — **chaotique** ou **nécromantique**.

> **Verbatim** (VDM 85 l.29) : « une zone de Saturation Extrême a 10 % de chance d'être corrompue »

**Corruption chaotique** (VDM 85 l.33-48) : lancer **deux fois** sur le Tableau de Corruption chaotique. Les lanceurs de **Magie du Chaos** gagnent **+1 DR** en Incantation et Focalisation.

> **Verbatim** (VDM 85 l.35) : « Les lanceurs de sorts qui se servent de la Magie du Chaos ont un bonus de +1 DR à leurs Tests d'Incantation et de Focalisation. »

| Lancer | Effet                 | Lancer | Effet                               |
|--------|-----------------------|--------|-------------------------------------|
| 1–5    | Colonnes de<br>crânes | 51–55  | Arbres<br>cristallisés              |
| 6–10   | Ciel de plomb         | 56–60  | Terre multicolore                   |
| 11–15  | Pluie de sang         | 61–65  | Eau<br>phosphorescente              |
| 16–20  | Animaux enragés       | 66–70  | Foudre verte                        |
| 21–25  | Herbe<br>tranchante   | 71–75  | Temps<br>inconstant                 |
| 26–30  | Arbres<br>murmurants  | 76–80  | Plantes<br>pourrissantes            |
| 31–35  | Fleurs toxiques       | 81–85  | Arbres malades                      |
| 36–40  | Voix attirantes       | 86–90  | Eau putride                         |
| 41–45  | Animaux sans<br>poils | 91–95  | Nuées de<br>mouches<br>boursouflées |
| 46–50  | Vrilles de chair      | 96–00  | Pustules en<br>germination          |

**Corruption nécromantique** (VDM 85 l.50-65) : lancer **deux fois** sur le Tableau de Corruption nécromantique. Les lanceurs de **Magie noire** gagnent **+1 DR** en Incantation et Focalisation ; les morts non bénis par Morr se relèvent en zombies et squelettes.

> **Verbatim** (VDM 85 l.52) : « Les lanceurs de sorts qui emploient la Magie noire reçoivent un bonus de +1 DR à leurs Tests d'Incantation et de Focalisation. »

| Lancer | Effet                      | Lancer | Effet                      |
|--------|----------------------------|--------|----------------------------|
| 1–5    | Forêt fossilisée           | 51–55  | Tas d'ossements            |
| 6–10   | Champs stériles            | 56–60  | Ciel dépourvu de<br>soleil |
| 11–15  | Loups funestes             | 61–65  | Pluie de cendres           |
| 16–20  | Chauves-souris<br>vampires | 66–70  | Nuées d'esprits            |
| 21–25  | Eau<br>empoisonnée         | 71–75  | Meutes de<br>goules        |
| 26–30  | Morts qui<br>marchent      | 76–80  | Marais fétide              |
| 31–35  | Terre noircie              | 81–85  | Froid glacial              |
| 36–40  | Plantes flétries           | 86–90  | Animaux<br>squelettiques   |
| 41–45  | Nuées d'insectes           | 91–95  | Nuées de<br>chauves-souris |
| 46–50  | Oiseaux<br>charognards     | 96–00  | Brume effroyable           |

**Voir aussi :** [Saturation environnementale](#saturation-environnementale-niveaux-dintensité), [Influences Malfaisantes (le « 8 »)](#influences-malfaisantes-le--8-), [Magie Noire (Dhar)](#magie-noire-dhar), [Malepierre](#malepierre)

---

## Tempêtes de Magie

**Sources RAW :** `VDM 85 l.76-105`

### Règle

#### Tempête de Magie › Ce qu'elle change

- **+2 DR en Incantation**, en plus des autres bonus. (VDM 85 l.84)
- **Chaque sort lancé** reçoit du MJ 2d10 DR de Surincantation, après les choix du lanceur, et pas toujours à son avantage. (VDM 85 l.103, VDM 85 l.105)
- **Le lieu gagne un niveau de Saturation** tout de suite. (VDM 85 l.101)
- **À chaque Round, le MJ tire le Vent qui déferle** : tout sort réussi de ce Domaine est une Incantation Critique. (VDM 85 l.84)

| 1d10 | Domaine |
|---|---|
| 1 | Bête |
| 2 | Mort |
| 3 | Feu |
| 4 | Cieux |
| 5 | Métal |
| 6 | Vie |
| 7 | Lumière |
| 8 | Ombres |
| 9 | Sorcellerie |
| 10 | Magie noire et Chaos |

(VDM 85 l.88-97)

**Qui contrôle un Appui arcanique** peut choisir ce Vent pour toute la région : Test de Focalisation Difficile (−20). (VDM 85 l.84)

### Preuves

Certaines conjonctions célestes provoquent des **Tempêtes de Magie** qui permettent de lancer des sorts extrêmement puissants ; généralement limitées à une zone réduite, elles se résorbent vite mais laissent une nature sursaturée (corruption, monstres éveillés). Tous les deux ou trois siècles, une tempête de grande ampleur déferle sur le monde ; les conflits gravitent alors autour des [appuis arcaniques](#appuis-arcaniques).

**Règles d'Incantation :** pendant une Tempête, les Tests d'Incantation reçoivent **+2 DR** (cumulatifs avec les autres bonus). À **chaque Round**, lancer **1d10** sur le tableau de Flux magique : les sorts du Domaine indiqué bénéficient **automatiquement d'une Incantation Critique** (à condition que le Test d'Incantation réussisse). Un sorcier qui **contrôle un appui arcanique** peut tenter un **Test de Focalisation Difficile (−20)** pour choisir le Flux magique de toute la région.

> **Verbatim** (VDM 85 l.84) : « Pendant une Tempête de Magie, les Tests d'Incantation sont améliorés avec +2 DR (qui s'ajoutent à d'autres bonus). »
> **Verbatim** (VDM 85 l.84) : « Les sorciers qui contrôlent un appui arcanique peuvent essayer un Test de **Focalisation Difficile (−20)** afin de choisir un Flux magique pour l'ensemble de la région. »

| 1d10 | Flux magique |
|------|--------------|
| 1 | Domaine de la Bête |
| 2 | Domaine de la Mort |
| 3 | Domaine du Feu |
| 4 | Domaine des Cieux |
| 5 | Domaine du Métal |
| 6 | Domaine de la Vie |
| 7 | Domaine de la Lumière |
| 8 | Domaine des Ombres |
| 9 | Sorcellerie |
| 10 | Magie noire et Magie du Chaos |

**Règles environnementales :** une Tempête **augmente instantanément la Saturation d'1 niveau**. À chaque Sort lancé durant la Tempête, le MJ lance **2d10** et ajoute des effets de **[Surincantation](#surincantation)** (à sa discrétion, pas nécessairement à l'avantage du lanceur) — ces effets s'ajoutent **après** que le lanceur a choisi les siens.

> **Verbatim** (VDM 85 l.101) : « Une Tempête de Magie augmente instantanément la Saturation environnementale de la région d'un niveau »
> **Verbatim** (VDM 85 l.103) : « le MJ lance 2d10 et se sert du résultat pour rajouter des effets de Surincantation, décrits à la page 23 »

**Voir aussi :** [Incantation Critique](#incantation-critique), [Surincantation](#surincantation), [Focalisation (Test étendu)](#focalisation-test-étendu), [Appuis arcaniques](#appuis-arcaniques), [Saturation environnementale](#saturation-environnementale-niveaux-dintensité)

---

## Lignes de force et pierres gardiennes

**Sources RAW :** `VDM 86 l.3-22`

### Règle

#### Lignes de force › Les deux sortes

**Près d'une ligne de force** : +1 DR en Incantation. (VDM 86 l.21)

- **Naturelle**, le long d'une rivière ou d'une chaîne de montagnes : la Saturation monte d'un niveau par an là où elle passe. (VDM 86 l.17, VDM 86 l.22)
- **Artificielle**, tracée par des pierres gardiennes vers le Grand Vortex : elle la fait baisser d'un niveau par an, et annule une ligne naturelle au même endroit. (VDM 86 l.19, VDM 86 l.22, VDM 87 l.9)

### Preuves

Les **lignes de force** sont des axes de puissance magique. Les **naturelles** apparaissent le long des rivières, chaînes de montagnes et autres milieux où l'attraction sensible draine les Vents (canalisées par les « Racines du monde » ou la « Toile Géomantique »). Les **artificielles** — réseau de **pierres gardiennes** et cercles de pierres levées créé par elfes, nains et slanns — acheminent l'excédent de magie vers le [Grand Vortex](#grand-vortex). Les pierres gardiennes sont taillées dans une roche magmatique riche en quartz qui entre en résonance avec l'énergie qui la traverse.

**Règles d'Incantation :** ceux qui lancent des sorts **à proximité d'une ligne de force** reçoivent **+1 DR** au Test d'Incantation.

> **Verbatim** (VDM 86 l.21) : « ceux qui lancent des sorts à proximité d'une ligne de force reçoivent un bonus de +1 DR à leur Test d'Incantation »

**Règles environnementales** (VDM 86 l.22) : les effets diffèrent selon le type de ligne —
- **Naturelle** : augmente la Saturation environnementale de **+1 niveau par an** dans les régions traversées.
- **Artificielle** : **réduit** la Saturation selon les règles du [Grand Vortex](#grand-vortex).
- La saturation magique d'une ligne naturelle peut être **annulée** par une ligne artificielle traversant la même zone.

> **Verbatim** (VDM 86 l.22) : « Les premières augmentent la Saturation environnementale de +1 niveau par an dans les régions par lesquelles elle passe. Les secondes réduisent la Saturation environnementale selon les règles du Grand Vortex »

**Voir aussi :** [Propriétés des pierres gardiennes](#propriétés-des-pierres-gardiennes), [Nexus de puissance et jonctions telluriques](#nexus-de-puissance-et-jonctions-telluriques), [Grand Vortex](#grand-vortex), [Corruption des lignes de force et pierres gardiennes](#corruption-des-lignes-de-force-et-pierres-gardiennes)

---

## Propriétés des pierres gardiennes

**Sources RAW :** `VDM 86 l.31-64`

### Règle

#### Lignes de force › Pierres gardiennes

| Propriété | À proximité |
|---|---|
| **Attraction** | Conduit la magie à la pierre suivante. Bloquée, elle devient une Jonction saturée |
| **Réfraction** | En Focalisation, +1 DR pour les Domaines des Collèges, ou pour les seuls Vents qu'elle dévie. −1 DR pour les autres |
| **Atténuation** | −2 DR en Incantation, +2 DR pour dissiper. Empêche une Jonction de saturer |
| **Isolation** | Saturation et corruption ne la passent pas |
| **Amplification** | +2 DR en Incantation. Hors d'une ligne active, la Saturation monte d'un niveau par an |

(VDM 86 l.39, VDM 86 l.45-46, VDM 86 l.52, VDM 86 l.58, VDM 86 l.64)

**Chaque côté d'une pierre** peut avoir sa propriété. (VDM 86 l.33)

### Preuves

La composition minérale d'une pierre gardienne, ses runes et pierres de pouvoir modifient les Vents. Une propriété peut s'appliquer à toute la pierre ou à **un seul de ses parements** (chaque côté d'un même monolithe peut différer).

**Attraction** (VDM 86 l.35-39) — propriété la plus courante : la pierre absorbe la magie et la transmet à la suivante (la première est la « pierre de rassemblement »). Chaque parement peut attirer **une** ligne de force. Là où plusieurs lignes convergent → **Jonction tellurique**. Si l'écoulement n'atteint pas la pierre suivante → **Jonction tellurique saturée** (les Vents s'accumulent et tournoient). Aucun modificateur d'Incantation propre.

> **Verbatim** (VDM 86 l.39) : « Chaque parement de pierre gardienne peut attirer une ligne de force. »

**Réfraction** (VDM 86 l.41-46) — divise la magie brute en ses couleurs. Les Tests de **Focalisation** pour les Domaines enseignés dans les collèges impériaux gagnent **+1 DR** ; **tous les autres Domaines −1 DR**. Quand la pierre réfracte un ou des Vents précis dans une direction, le bonus ne vaut que pour les Domaines liés à ces Vents.

> **Verbatim** (VDM 86 l.45) : « Les Tests de Focalisation réalisés pour des sorts des Domaines enseignés dans les collèges impériaux bénéficient de +1 DR. Tous les autres Domaines reçoivent un malus de −1 DR. »

**Atténuation** (VDM 86 l.48-52) — absorbe l'excédent de magie. Tests d'**Incantation à proximité −2 DR**, mais Tests de **Dissipation +2 DR**. Empêche les Jonctions telluriques d'être saturées. (À la longue, la pierre sature et exige un rituel de purification.)

> **Verbatim** (VDM 86 l.52) : « Les Tests d'Incantation réalisés à proximité de la pierre reçoivent un malus de −2 DR, mais les Tests de Dissipation reçoivent un bonus de +2 DR. »

**Isolation** (VDM 86 l.54-58) — renvoie l'énergie vers sa source (Oracles d'Albion, elfes sylvains ; disposées en groupe/cercle). La **Saturation environnementale et la Corruption ne se propagent pas** dans les lignes créées par des pierres d'isolation.

> **Verbatim** (VDM 86 l.58) : « La Saturation environnementale et la Corruption (page 198) ne se propagent pas dans les lignes de force créées par des pierres d'isolation. »

**Amplification** (VDM 86 l.60-64) — accroît l'énergie à proximité. Ceux qui lancent un sort près d'une pierre d'amplification reçoivent **+2 DR** en Incantation. Si la pierre n'est **pas** sur une ligne de force opérationnelle, la Saturation de la région augmente de **+1 niveau par an**.

> **Verbatim** (VDM 86 l.64) : « ceux qui lancent un sort à proximité d'une pierre d'amplification reçoivent +2 DR à leurs Tests d'Incantation. »

**Voir aussi :** [Lignes de force et pierres gardiennes](#lignes-de-force-et-pierres-gardiennes), [Dissipation / Contre-sort](#dissipation--contre-sort), [Nexus de puissance et jonctions telluriques](#nexus-de-puissance-et-jonctions-telluriques), [Cercles d'oghams](#cercles-doghams)

---

## Cercles d'oghams

**Sources RAW :** `VDM 86 l.67-72`

### Règle

#### Lignes de force › Cercles d'oghams

**Dans le cercle** : +1 DR en Incantation et en Focalisation pour le Domaine de la Vie et la Magie naturelle, en plus des autres bonus. (VDM 86 l.71)

**Une de ses pierres** peut avoir une propriété de pierre gardienne. (VDM 86 l.72)

### Preuves

Les cercles de « pierres d'oghams » (monolithes imprégnés de *Ghyran*, gravés de triskèles par les anciens Belthani) ont développé des propriétés divines en plus de celles d'origine.

**Règles d'incantation :** les sorts du **Domaine de la Vie** et de la **Magie naturelle** lancés au sein d'un cercle druidique reçoivent **+1 DR** aux Tests d'Incantation **et** de Focalisation ; ce bonus est **cumulable** avec d'autres.

> **Verbatim** (VDM 86 l.71) : « les Sorts du Domaine de la Vie et de la Magie naturelle lancés au sein d'un cercle druidique reçoivent +1 DR à leurs Tests d'Incantation et de Focalisation. Ce bonus peut s'ajouter à d'autres. »

**Propriété de pierre gardienne :** une pierre d'ogham peut sinon recevoir **une seule** [propriété de pierre gardienne](#propriétés-des-pierres-gardiennes) ; les cercles dotés de l'**Isolation** sont souvent disposés autour d'une source de corruption.

**Voir aussi :** [Magie Naturelle](#magie-naturelle), [Propriétés des pierres gardiennes](#propriétés-des-pierres-gardiennes)

---

## Corruption des lignes de force et pierres gardiennes

**Sources RAW :** `VDM 87 l.12-28`

### Règle

#### Lignes de force › Quand elles se corrompent

**Une pierre abîmée ou détruite corrompt la ligne** : elle charrie du *Dhar*. (VDM 87 l.14)

- **Près d'une telle ligne** : +1 DR en Incantation pour la Sorcellerie, la Magie noire et le Chaos. C'est une Influence malfaisante pour tous. (VDM 87 l.18)

| Pierre abîmée | Ce qui arrive |
|---|---|
| **Attraction** | Une réserve de *Dhar* en une semaine |
| **Réfraction** | Une ligne de *Dhar* en un jour |
| **Atténuation** | Se remplit de *Dhar*, et devient une Influence malfaisante |
| **Isolation** | Laisse fuir la corruption qu'elle retenait |
| **Amplification** | Une réserve de *Dhar* en quatre jours |

(VDM 87 l.22-26)

**Pour la réparer** : nettoyer la pierre, regraver ses runes, retrouver ses morceaux, ou la remplacer. (VDM 87 l.28)

### Preuves

Une ligne se corrompt quand des pierres gardiennes sont abîmées ou détruites : elle devient une **ligne de *Dhar*** charriant les huit couleurs en flot brut, où la magie s'accumule en **réserves de *Dhar***. Les pierres gardiennes profanées par les hommes-bêtes deviennent des « pierres des hardes ».

**Lignes de *Dhar* :** les lanceurs gagnent **+1 DR** en Incantation avec la **Sorcellerie**, la **Magie noire** ou le **Chaos** à proximité ; ces lignes comptent comme **Influences malveillantes**.

> **Verbatim** (VDM 87 l.18) : « les lanceurs de sorts gagnent +1 DR à leurs Tests d'Incantation quand ils se servent de la Sorcellerie, de la Magie noire ou du Chaos à proximité d'une ligne de *Dhar* »

Incidence de la corruption selon la propriété de la pierre (VDM 87 l.20-26) :

| Propriété corrompue | Effet |
|---|---|
| **Attraction** | La magie non évacuée forme une **réserve de *Dhar* en une semaine** autour de la pierre. |
| **Réfraction** | Mélange des couleurs → **ligne de *Dhar* en une journée**. |
| **Atténuation** | La pierre saturée devient un **réceptacle de *Dhar*** (Influence malveillante). |
| **Isolation** | Brèches et fuites localisées. |
| **Amplification** | **Double** le taux de magie aux jonctions saturées → réserve de *Dhar* **en 4 jours** (au lieu d'une semaine). |

> **Verbatim** (VDM 87 l.26) : « ces pierres doublent le taux de magie aux jonctions saturées et deviennent des réserves de *Dhar* (en 4 jours au lieu d'une semaine). »

**Voir aussi :** [Magie Noire (Dhar)](#magie-noire-dhar), [Sorcellerie](#sorcellerie-domaine-hors-collège), [Corruption des Nexus et Appuis arcaniques (Morrslieb)](#corruption-des-nexus-et-appuis-arcaniques-morrslieb)

---

## Nexus de puissance et jonctions telluriques

**Sources RAW :** `VDM 87 l.30-46`

### Règle

#### Nexus et Appuis › Jonctions et Toile Géomantique

- **Jonction tellurique**, là où des lignes se rejoignent : +1 DR en Incantation, jusqu'à +3 selon leur nombre. (VDM 87 l.40)
- **Nexus de la Toile Géomantique**, connu des seuls Slanns ou presque : +2 DR en Focalisation. (VDM 87 l.46)

### Preuves

Les **nexus de puissance** se situent à l'intersection de plusieurs lignes de force (le plus souvent une pierre gardienne ou un cercle, parfois un point de maillage de la **Toile Géomantique**). En règle générale stables, car la magie y transite continuellement vers le Vortex.

**Jonctions telluriques :** deux à quatre lignes « d'arrivée » et **une seule** de « sortie » qui fusionnent en une ligne plus puissante. On peut y améliorer sorts et rituels, ou fabriquer des **pierres de pouvoir**. Une sortie interrompue → saturation puis corruption.

**Règles :** un lanceur situé à une Jonction tellurique reçoit un bonus d'Incantation dépendant du **nombre de lignes entrantes**, **réductible** par des pierres à propriété **Atténuation** — généralement **+1 DR**, jusqu'à **+3 DR**.

> **Verbatim** (VDM 87 l.40) : « En règle générale, il est de +1 DR, mais il peut atteindre +3 DR. »

**Toile Géomantique :** un maillage d'énergies telluriques naturelles couvrant la planète (utilisé par les prêtres-mages slanns). **Règles :** un lanceur à un **nexus géomantique** reçoit **+2 DR** aux Tests de **Focalisation**.

> **Verbatim** (VDM 87 l.46) : « les lanceurs de sorts qui se trouvent à un nexus géomantique reçoivent +2 DR à leurs Tests de Focalisation. »

**Voir aussi :** [Lignes de force et pierres gardiennes](#lignes-de-force-et-pierres-gardiennes), [Appuis arcaniques](#appuis-arcaniques), [Focalisation (Test étendu)](#focalisation-test-étendu)

---

## Appuis arcaniques

**Sources RAW :** `VDM 87 l.49-69`

### Règle

#### Nexus et Appuis › Appuis arcaniques

**Des lieux si instables et si puissants qu'on se bat pour les tenir.** (VDM 87 l.51)

| Appui | En Incantation | Autour |
|---|---|---|
| **Jonction saturée** | +2 à +8 DR, au choix du MJ. Critique aussi sur une réussite qui finit par 0 | Devient une réserve de *Dhar* au bout d'un an |
| **Faille du Warp** | +1d10/2 DR, à relancer chaque Round | Influence malfaisante. Les invocations donnent deux fois plus de démons |
| **Portail magique** | +1d10/2 DR, à relancer chaque Round, pour une seule couleur | Aucune Influence malfaisante |

(VDM 87 l.57, VDM 87 l.63, VDM 87 l.69)

**La Saturation monte d'un niveau par mois** autour d'eux. Pour une Faille, seulement si rien ne la contient. (VDM 87 l.57, VDM 87 l.63, VDM 87 l.96)

### Preuves

Les **appuis arcaniques** sont des lieux d'énergie si instables qu'on préconise de livrer bataille pour les contrôler. L'appui lui-même est souvent un simple élément du paysage (cercle de pierres, crevasse, geyser) mais son influence peut porter sur des milles.

**Jonctions saturées** (VDM 87 l.53-57) — appui né d'une saturation à l'intersection de lignes interrompues (ou surchargées par une Tempête). **Règles :** bonus d'Incantation de **+2 à +8 DR** selon les conditions de création ; l'**Incantation Critique est deux fois plus probable** (elle survient sur des **doubles** *ou* des réussites **se terminant par 0**) ; la Saturation augmente de **+1 niveau par mois** ; non éliminée dans l'année → la jonction se mue en **réserve de *Dhar***.

> **Verbatim** (VDM 87 l.57) : « les lanceurs de sorts reçoivent un bonus aux Tests d'Incantation qui va de +2 à +8 DR selon les conditions de création de l'appui. »

**Failles du Warp** (VDM 87 l.59-63) — brèches dans le tissu de la réalité (accidents d'incantation, afflux violents). **Règles :** bonus d'Incantation **aléatoire relancé à chaque Round, +1 à +5 DR (1d10/2)** ; comptent comme **Influences malfaisantes** ; le **nombre de démons invoqués est doublé** ; magie non contenue par des pierres gardiennes ou une ligne artificielle → Saturation **+1 niveau par mois**.

> **Verbatim** (VDM 87 l.63) : « les Tests d'Incantation des lanceurs de sorts reçoivent un bonus aléatoire, lancé à chaque Round, qui va de +1 DR à +5 DR (1d10/2) »

**Portails magiques** (VDM 87 l.65-69) — failles ouvertes intentionnellement pour prélever de la magie de l'Aethyr en flux contrôlé. **Règles :** traités comme des failles du Warp, mais ils ne produisent **qu'une seule couleur** de magie et **ne comptent pas** comme Influence malfaisante.

> **Verbatim** (VDM 87 l.69) : « les portails magiques sont considérés comme des failles du Warp, mais ils ne produisent qu'une seule couleur de magie et ne comptent pas comme une Influence malfaisante. »

**Voir aussi :** [Tempêtes de Magie](#tempêtes-de-magie), [Incantation Critique](#incantation-critique), [Influences Malfaisantes (le « 8 »)](#influences-malfaisantes-le--8-), [Corruption des Nexus et Appuis arcaniques (Morrslieb)](#corruption-des-nexus-et-appuis-arcaniques-morrslieb)

---

## Grand Vortex

**Sources RAW :** `VDM 87 l.3-9`

Le Grand Vortex (sur Ulthuan) draine les Vents de Magie du monde via le réseau de lignes de force artificielles.

**Règles :** le Vortex **diminue la Saturation environnementale d'1 niveau par an** dans toute région traversée par des lignes de force **artificielles** — d'où la tendance de ces régions à conserver une quantité de magie **stable**.

> **Verbatim** (VDM 87 l.9) : « le Vortex diminue la Saturation environnementale (page 189) de n'importe quelle région par laquelle transitent des lignes de force artificielles à raison d'1 niveau par an »

**Voir aussi :** [Lignes de force et pierres gardiennes](#lignes-de-force-et-pierres-gardiennes), [Saturation environnementale](#saturation-environnementale-niveaux-dintensité)

---

## Corruption des Nexus et Appuis arcaniques (Morrslieb)

**Sources RAW :** `VDM 87 l.71-76`

### Règle

#### Nexus et Appuis › Quand Morrslieb est pleine

- **Une Jonction saturée** devient une réserve de *Dhar* : une Influence malfaisante, où aucune créature n'est plus *Instable*. +2 DR en Incantation pour la Sorcellerie, la Magie noire et le Chaos. (VDM 87 l.75)
- **Une Faille du Warp** peut devenir un portail du Chaos, d'où sortent des démons. (VDM 87 l.76)

### Preuves

À chaque **Hexensnacht** et **Geheimnisnacht**, Morrslieb provoque des tempêtes de magie viciée : des démons franchissent le monde par les appuis arcaniques corrompus et subsistent grâce au *Dhar* accumulé aux nexus. L'influence de Morrslieb ne peut être expurgée que durant ses phases décroissantes.

- **Nexus** — quand Morrslieb est **pleine**, les **jonctions telluriques saturées deviennent des réserves de *Dhar*** ; celles-ci **annulent le Trait de créature Instable**, ajoutent **+2 DR** en Incantation pour les Domaines de la **Sorcellerie, de la Magie noire et du Chaos**, et sont des **Influences malfaisantes**.
- **Appuis arcaniques** — quand Morrslieb est pleine, les **failles du Warp peuvent se transformer en portails du Chaos** et faire apparaître des démons.

> **Verbatim** (VDM 87 l.75) : « Lorsque Morrslieb est pleine, les jonctions telluriques saturées deviennent des réserves de *Dhar*. »
> **Verbatim** (VDM 87 l.76) : « Lorsque Morrslieb est pleine, les failles du Warp peuvent se transformer en portails du Chaos et des démons éventuellement apparaître. »

**Voir aussi :** [Corruption des lignes de force et pierres gardiennes](#corruption-des-lignes-de-force-et-pierres-gardiennes), [Appuis arcaniques](#appuis-arcaniques), [Magie du Chaos — LDB 51](#magie-elfique-qhaysh), [Magie Noire (Dhar)](#magie-noire-dhar)

---

## Lieux magiques de *L'Empire en Ruine* (EER)

**Sources RAW :** `EER 040 l.15`, `EER 084 l.7`, `EER 084 l.47`, `EER 084 l.98`, `EER 084 l.196`, `EER 084 l.222`, `EER 084 l.269`, `EER 084 l.323`, `EER 084 l.385`, `EER 084 l.423`

### Règle

#### Un lieu saturé › Un lieu empreint d'un seul Vent

**Un sort réussi du Domaine de ce Vent** gagne +1 DR. Une seule fois, même si le lanceur ou un objet en est empreint aussi. (EER 084 l.7)

#### Des lieux précis › Dans l'Empire

- **Château Reiksguard** : −3 DR en Langue (Magick) et en Focalisation, −6 DR pour lancer un sort de Sorcellerie, de Nécromancie, de Démonologie ou du Chaos. (EER 040 l.15)

### Preuves

**Lieu empreint d'un Vent** : toute tentative réussie de lancer un sort du Domaine de ce Vent y gagne **+1 DR**, une seule fois, même si le Personnage ou un objet de la zone est empreint du même Vent (`EER 084 l.7`) :

| Lieu | Vent | Sorts | Réf |
|---|---|---|---|
| 1 | *Ghur* | Domaine de la Bête | `EER 084 l.7` |
| 2 | *Ulgu* | Domaine des Ombres | `EER 084 l.47` |
| 3 | *Chamon* | Domaine du Métal | `EER 084 l.98` |
| 4 | *Azyr* | Domaine des Cieux | `EER 084 l.196` |
| 5 | *Shyish* | Domaine de la Mort | `EER 084 l.222` |
| 6 | *Aqshy* | Domaine du Feu | `EER 084 l.269` |
| 7 | *Hysh* | Domaine de la Lumière | `EER 084 l.323` |
| 8 | *Ghyran* | Domaine de la Vie | `EER 084 l.385` |
| 9 | *Dhar* | Magie noire ou Magie du Chaos | `EER 084 l.423` |

**Château Reiksguard** (`EER 040 l.15`) : **−3 DR** aux Tests de Langue (Magick) et de Focalisation ; **−6 DR** pour lancer un sort des Domaines de la Sorcellerie, de la Nécromancie, de la Démonologie, et toute forme de Magie du Chaos.

> « Entre les murs du château Reiksguard, tous les Tests de **Langue (Magick)** et de **Focalisation** subissent une pénalité de –3 DR. » — `EER 040 l.15`

---

## Lieux de pouvoir de l'Empire (VDM)

**Sources RAW :** `VDM 88 l.3-19, VDM 89 l.3-29, VDM 90 l.3-27, VDM 91 l.3-56, VDM 92 l.3-25, VDM 93 l.3-27`

### Règle

#### Des lieux précis › Dans l'Empire

- **Forge de Henoth** : +2 DR en Incantation pour le Domaine du Métal, −2 DR en Focalisation. Toute Incantation Imparfaite mineure se tire sur la table des Marques arcaniques de Chamon. (VDM 88 l.19)
- **Taverne d'Uli**, pendant un grand débat : jusqu'à +3 DR en Incantation et en Focalisation pour le Domaine du Feu. Lancer *L'Épée ardente de Rhuin* sur une épée de sa forge : NI −2. (VDM 89 l.29)
- **Labyrinthe de l'Ombre**, aux abords : +2 DR en Incantation et en Focalisation pour le Domaine des Ombres. (VDM 91 l.27)
- **Haute Loge et sa caverne** : jusqu'à +2 DR en Incantation et en Focalisation pour le Domaine de la Bête. Dans la caverne, le NI de ses sorts est divisé par deux, arrondi à l'inférieur, et leur Durée double. (VDM 91 l.56)
- **Val de la nécromancienne** : chaque heure, Test de Force Mentale Intermédiaire (+0), ou un État *Exténué*. Il ne part qu'après un jour de repos hors du val, ou pour 1 Point de Détermination. (VDM 92 l.17)
- **Miroir de la nécromancienne**, dans ce val : *Dernières paroles* y fait apparaître le défunt, avec qui parler pendant la Durée. Pour voir à travers le temps, Test de Psychométrie Difficile (−20), ou d'Intelligence. (VDM 92 l.17)
- **Complexe Cairnapan** : le NI des Rituels du Domaine de la Vie est divisé par deux, arrondi à l'inférieur. (VDM 93 l.27)

### Preuves

> « Les Tests d'Incantation pour les Sorts du Domaine du Métal ont un bonus de +2 DR, mais leur Focalisation subit un malus de −2 DR puisque *Chamon* déferle de manière imprévisible. » — `VDM 88 l.19`

> « Le NI des Rituels qui utilisent *Ghyran* est réduit de moitié, arrondi à l'inférieur. » — `VDM 93 l.27`

---

## Résumé des phénomènes arcaniques (table verbatim)

**Sources RAW :** `VDM 87 l.79-102`

Table de synthèse des modificateurs (Incantation / Focalisation / Saturation) et particularités de chaque phénomène.

| Phénomène | Incantation | Focalisation | Saturation | Particularité |
|---|---|---|---|---|
| Ligne de force — **Naturelle** | +1 DR | – | +1 niveau/an | – |
| Ligne de force — **Artificielle** | +1 DR | – | Voir le Grand Vortex | Est reliée au Grand Vortex |
| Pierre gardienne — **Attraction** | – | – | – | Crée une jonction tellurique |
| Pierre gardienne — **Réfraction** | – | +1 DR pour les Domaines des Collèges ; −1 DR pour les autres | – | – |
| Pierre gardienne — **Atténuation** | −2 DR | – | – | +2 DR aux Tests de Dissipation |
| Pierre gardienne — **Isolation** | – | – | Empêche | Ignore le Grand Vortex |
| Pierre gardienne — **Amplification** | +2 DR | – | +1 niveau/an | La ligne de force évacue la saturation |
| **Cercle d'oghams** | +1 DR pour le Domaine de la Vie ou de la Magie naturelle | +1 DR pour le Domaine de la Vie ou de la Magie naturelle | – | Peut posséder une propriété de pierre gardienne |
| **Grand Vortex** | – | – | −1 niveau/an | – |
| Nexus de puissance — **Jonction tellurique** | +1 DR à +3 DR | – | – | – |
| Nexus de puissance — **Toile Géomantique** | – | +2 DR | – | – |
| Nexus de puissance — **Jonction saturée** | +1 à +8 DR ; critiques sur un 0 ou un double | – | +1 niveau/mois | Peut devenir une réserve de Dhar |
| Appui arcanique — **Faille du Warp** | +1 à +5 DR : (1d10/2)/Round | – | +1 niveau/mois | Influence malfaisante |
| Appui arcanique — **Portail magique** | +1 à +5 DR : (1d10/2)/Round | – | +1 niveau/mois | Une unique couleur de magie |
| **Tempête de Magie** | +2 DR, Incantation Critique selon le flux magique | Un Appui arcanique peut contrôler le flux magique | +1 niveau, les Jonctions telluriques peuvent saturer | Flux magique aléatoire lancé à chaque Round |
| Saturation environnementale — **Basse** | −1 DR | −1 DR | – | – |
| Saturation environnementale — **Normale** | – | – | – | – |
| Saturation environnementale — **Élevée** | +1 DR selon le(s) vent(s) dominant(s) | +1 DR selon le(s) vent(s) dominant(s) | 1 à 2 effets | – |
| Saturation environnementale — **Extrême** | +2 DR selon le(s) vent(s) dominant(s), +1 DR pour les autres | +1 DR selon le vent dominant | 3 à 4 effets | – |
| Saturation environnementale — **Corrompue** | +2/+1 DR Domaine de la Magie noire ou du Chaos | +2/+1 DR Domaine de la Magie noire ou du Chaos | 2 corruptions +1 par niveau | Exposition mineure à la corruption |

> ⚠ Table recopiée verbatim (VDM 87 l.81-102) ; les `<br>` de la source ont été aplatis. La ligne **Extrême** ajoute une colonne Focalisation **+1 DR** absente de la prose (VDM 85 l.16, qui ne mentionne l'Extrême qu'en Incantation) — à trancher au `Source/` si le mot compte.

**Voir aussi :** [Saturation environnementale](#saturation-environnementale-niveaux-dintensité), [Lignes de force et pierres gardiennes](#lignes-de-force-et-pierres-gardiennes), [Appuis arcaniques](#appuis-arcaniques), [Grand Vortex](#grand-vortex)

## Bilan de fidélité

### Règles couvertes

| Règle | Source | Statut |
|---|---|---|
| Vents de Magie (8 couleurs, restriction 1 Vent) | LDB 45 l.3-39 | OK |
| Types de sorts (Mineurs/Arcane/Domaine/Chaos) | LDB 46 l.12-14 | OK |
| Mémoriser un sort (PX) | LDB 46 l.16-20 | OK |
| Test d'incantation (Langue Magick, DR ≥ NI) | LDB 46 l.22-24 | OK |
| Compétence avancée (0 avance = pas de test) | LDB 09 | OK |
| Incantation Critique (double réussi) | LDB 46 l.26-32 | Dette #1035 « Incantation Critique offerte aux seuls PROJECTILES » |
| Maladresse → Imparfaite Mineure | LDB 46 l.86-88 | OK |
| Influence corruptrice → le 8 | LDB 46 l.90-92 | OK |
| Tableau Imparfaites Mineures (20 entrées) | LDB 46 l.34-57 | OK — verbatim |
| Tableau Imparfaites Majeures (20 entrées) | LDB 46 l.60-83 | OK — verbatim |
| Focalisation (Test étendu, NI → 0) | LDB 46 l.131-135 | OK |
| Focalisation Critique (Harmonisation aethyrique) | LDB 46 l.137-139 | OK |
| Maladresse Focalisation élargie (0 terminal) | LDB 46 l.141-143 | OK |
| Interruptions de Focalisation (Calme −20) | LDB 46 l.145-147 | OK |
| Repousser les Vents (armure −1 DR/PA) | LDB 46 l.149-155 | OK |
| Avantages → incantation (pas focalisation) | LDB 46 l.128 | OK |
| Dissipation / Contre-sort (Test opposé) | LDB 46 l.157-159 | OK |
| Dissiper sorts permanents (Test étendu) | LDB 46 l.161-165 | OK |
| Durée (pas de fin volontaire) | LDB 46 l.94-96 | OK |
| Grimoire (NI × 2) | LDB 46 l.98-100 | OK |
| Projectile magique (localisation inversée, dégâts) | LDB 46 l.102-104 | OK |
| Composants (Majeure→Mineure, Mineure→annulée) | LDB 46 l.110-117 | OK |
| Restrictions (parole, unicité, non-cumul, LoS) | LDB 46 l.119-124 | OK |
| Sort de Contact en combat (Corps à corps Bagarre, Localisation du Projectile, bâton enchanté) | LDB 46 l.106-108 ; VDM 10 l.99-103 | OK — `engine/sortDeContact.ts`, `noyau/contactDuSort.ts` |
| Attributs de Domaine — Bête (Peur 1 post-incantation) | LDB 48 l.7 | OK — `domainAfterCast` |
| Attributs de Domaine — Cieux (bypass PA métal + AoE 2 m) | LDB 48 l.104-106 | OK — `domainMissileMods` / `effetsDesAttributs` |
| Attributs de Domaine — Lumière (Aveuglé + frappe BInt vs Démons/Mort-vivants) | LDB 48 l.300 | OK — `effetsDesAttributs` |
| Attributs de Domaine — Métal (bypass PA métal + bonus = PA ignorés) | LDB 48 l.397 | OK — `domainMissileMods` (bonusFromBypass) |
| Attributs de Domaine — Mort (Exténué sur vivants, cap 1) | LDB 48 l.495 | OK — `effetsDesAttributs` |
| Attributs de Domaine — Ombres (bypass tous PA non magiques) | LDB 48 l.582-586 | OK — `domainMissileMods` |
| ZdE = diamètre | LDB 47 l.28 | OK |
| Surincantation — Sort (×initial Portée/ZdE/Durée/Cible, +2 DR/pas) | LDB 47 l.13-17 | OK — `engine/overcast.ts` |
| Surincantation — Bénédiction (+6 m / +1 Cible / +6 Rounds FIXE, pas de ZdE) | LDB 41 l.21-27 | OK — `engine/overcast.ts` |
| Surincantation — Miracle (×initial Portée/Durée/Cible, pas de ZdE, « Vous » non augmentable) | LDB 42 l.7-13 | OK — `engine/overcast.ts` |
| Magie Noire / Dhar | LDB 45 l.93-97 | OK |
| Malepierre | LDB 45 l.99-105 | OK |
| Sorcellerie (corruption + Hémorragique + Imparfaite systématique) | LDB 49 l.5-7 | OK |
| Magie Naturelle (composants obligatoires) | LDB 48 l.788-794 | OK |
| Magie de la Waaagh — foule, isolement, tableau d'Imparfaites | TT 11 l.21-23, l.61-84 | OK — `noyau/fouleDuDomaine.ts` |
| Magie de la Waaagh — Domaines par peuple, objets des Chamans, champichaman, idoles | TT 11 l.25-57, l.86-120, l.272-294, l.440-444 | OK — `engine/relanceTenue.ts`, `engine/energieEtrangere.ts`, `noyau/magieDuLieu.ts` |
| Magie de la Waaagh — les Sorts des deux Domaines | TT 11 l.126-268, l.300-438 | OK — `src/data/spells.json` |

### Tables d100 transcrites

- Tableau des Incantations Imparfaites Mineures (20 entrées, 01–00) — verbatim LDB 46 l.34-57.
- Tableau des Incantations Imparfaites Majeures (20 entrées, 01–00) — verbatim LDB 46 l.60-83.
- Tableau des Imparfaites de la Waaagh (22 entrées, 01–111 et plus) → **non transcrit ici**, VO : `TT 11 l.61-84`. Implémenté dans `src/data/miscast.json` (table `miscast-waaagh`).
- Tableau de la Colère des dieux (LDB 40 l.52-96) → **non transcrit ici** — appartient à `religion.md`, « Table d100 — Colère des dieux (verbatim) ». Implémenté dans `src/data/miscast.json` (table `miscast-colere`).

### Refs-code couvertes

Toutes les refs `LDB 46 l.XXX` présentes dans `src/engine/magic.ts` et `src/engine/miscast.ts` sont couvertes par une entrée de ce document. La Surincantation (LDB 47/41/42) est implémentée dans `src/engine/overcast.ts` (math source-aware pure) + `effectiveSpellRangeTiles`/`spellTargetCount` (`magic.ts`), alloué/résolu par réglage `cast.surincantation*`/`applyCast`/`overcastTargetCandidates`.

### Écarts / points à vérifier

1. **Magie Elfique (Qhaysh)** : hors périmètre joueur actuellement.
2. **Sorts du Chaos (LDB 51) et Magie noire (LDB 50)** : les règles de Domaine (Démonologie, Nécromancie, Nurgle/Slaanesh/Tzeentch) et leurs sorts ne sont pas couverts par ce fichier — voir catalogue séparé.
3. **EDO sorts Tzeentch** : intégrés dans `src/data/` mais leur règle de Domaine spécifique (EDO) n'est pas encore documentée ici.
4. **Propagation latérale Cieux (AoE 2 m)** (LDB 48 l.106) : déclarée en données (`DomainData.effects`) mais sa mécanique précise (BFM dégâts Projectile magique vers toutes cibles à 2 m sauf porteurs du Talent) mérite vérification dans `triggeredEffects`.

---

## Haute Magie — HEPG 35, 37 à 41

**Source :** HEPG 35 l.15-19, HEPG 35 l.23-29, HEPG 35 l.33, HEPG 35 l.37-57, HEPG 37 l.5-11, HEPG 38 l.5-9, HEPG 38 l.17, HEPG 38 l.21-31, HEPG 38 l.37-39, HEPG 38 l.43-45, HEPG 39 l.5-7, HEPG 39 l.13-15, HEPG 40 l.5-15, HEPG 41 l.5-7, HEPG 41 l.11-15, HEPG 41 l.21, HEPG 41 l.25, HEPG 41 l.29, HEPG 41 l.33-35

### Règle

#### Haute Magie › Apprendre plusieurs Domaines

- **Un Haut Elfe peut apprendre plusieurs Domaines** : autant que son Bonus de Force Mentale. (HEPG 35 l.23)
- **Avant d'en prendre un nouveau** : 10 Augmentations en Focalisation et 4 sorts du précédent. Hors d'Ulthuan, ou chez les Humains, 20 Augmentations et 8 sorts. (HEPG 35 l.23)
- **Un sort des Arcanes** compte pour le Domaine avec lequel tu l'apprends, et en prend l'Attribut. L'apprendre dans un second Domaine en fait un nouveau sort, à payer de nouveau. (HEPG 35 l.25, HEPG 35 l.27)

#### Haute Magie › Les sorts des Arcanes elfiques

**Chacun réunit plusieurs Vents.** Pour l'apprendre, il te faut le Talent *Magie des Arcanes* et la Focalisation de chacun de ces Vents. Il ne compte que pour le dernier Domaine que tu apprends. (HEPG 37 l.5, HEPG 35 l.33)

- **Focaliser** : avec la plus faible de ces Focalisations. (HEPG 37 l.7)
- **Si un Vent souffle plus ou moins fort ici** : prends la condition la moins bonne. (HEPG 37 l.7)
- **Attribut de Domaine** : au choix parmi ces Vents. (HEPG 37 l.11)
- **L'armure** te gêne toujours, même de métal ou de cuir. (HEPG 41 l.13)

#### Haute Magie › Y accéder

**Seulement par la Carrière de Mage.** Un Haut Elfe passé par celle de Sorcier doit reprendre celle de Mage au premier niveau. (HEPG 35 l.17)

Avant le Talent *Béni d'Isha*, il te faut : (HEPG 35 l.37)

1. **Magie mineure**, et au moins 4 des sorts mineurs des Elfes. (HEPG 35 l.39)
2. **Le niveau Étudiant de la Carrière de Mage**, fini. (HEPG 35 l.40)
3. **80 en Force Mentale**, au moins. (HEPG 35 l.41)
4. **Pour chacun des huit Domaines** : le Talent *Magie des Arcanes*, 10 Augmentations en Focalisation et 4 sorts. (HEPG 35 l.42-57)

Puis, dans l'ordre : (HEPG 38 l.21)

1. ***Béni d'Isha***, réservé aux Elfes. (HEPG 38 l.17)
2. **Focalisation (Qhaysh)** : jamais plus d'Augmentations que dans la plus faible de tes huit Focalisations. (HEPG 38 l.5, HEPG 38 l.9)
3. ***Haute Magie***. (HEPG 38 l.21)

#### Haute Magie › Le Talent Haute Magie

- **Manquer d'un Vent ne te gêne plus** pour lancer un sort des huit Domaines. (HEPG 38 l.21)
- **Sur un sort réussi**, ton niveau de *Haute Magie* s'ajoute aux DR à dépenser en Surincantation, pour un sort de Haute Magie. (HEPG 38 l.21)

| Sorts de Haute Magie que tu connais | Le suivant coûte |
|---|---|
| jusqu'à ton Bonus d'Intelligence | 200 PX |
| jusqu'à 2 fois | 400 PX |
| jusqu'à 3 fois | 600 PX |
| jusqu'à 4 fois | 800 PX |
| et ainsi de suite | 200 PX de plus |

(HEPG 38 l.27-31)

**Le Talent *Bénédiction de Lileath***, jusqu'à ton Bonus d'Initiative. Chaque niveau donne +1 DR en Focalisation (Qhaysh), et te laisse un sort d'aura de plus même si un autre te donne déjà une *Protection*. (HEPG 38 l.35, HEPG 38 l.39)

#### Haute Magie › Lancer

**Comme les sorts de Couleur**, avec plus de choix de Surincantation. (HEPG 39 l.5)

- **Les ingrédients** ne protègent pas : les runes des Cadai les remplacent. (HEPG 39 l.7)
- **Là où un Vent est faible**, la Haute Magie marche quand même. Si plusieurs le sont, −1 ou −2 DR en Focalisation (Qhaysh). S'ils soufflent fort, autant de bonus. (HEPG 38 l.7)
- **L'armure** la gêne, comme toute magie. L'exception du Métal et de la Bête ne vaut que pour un sort de ce seul Domaine. (HEPG 41 l.11, HEPG 41 l.13, HEPG 41 l.15)
- **Pas de Marque des Arcanes** : à la place, 1d10 jours d'épuisement magique. (HEPG 41 l.21)
- **La malepierre** marche, mais te vaut d'être traqué par les tiens. (HEPG 41 l.7)
- **Une robe de mage** : +1 DR en Focalisation, +2 ou +3 selon sa richesse, pour un seul Vent. Aucune n'aide le Qhaysh. (HEPG 41 l.29)
- **Le bâton reçu au niveau de Mage** baisse de 1 le NI des sorts de tous les Domaines de Couleur et de Haute Magie. (HEPG 41 l.35)

#### Haute Magie › Épuisement magique

**Quand tu dépenses en Surincantation plus de DR que ton Bonus de Force Mentale** sur un sort de Haute Magie : (HEPG 39 l.13)

1. **Le sort fait son effet.** (HEPG 39 l.15)
2. **Lance 1d100.** Le risque est de 1 % par DR en trop. (HEPG 39 l.13)
3. **Si tu es touché**, plus aucun sort pendant autant de jours que le résultat. Sur un double, pour toujours. (HEPG 39 l.15)

**L'éviter** : un point de Chance, ou un point de Destin s'il est définitif. (HEPG 39 l.15)

#### Haute Magie › Runes des Cadai

**Un cercle de runes qui te protège.** Il faut *Lire/Écrire*, et de quoi les tracer, ou des pierres gravées. (HEPG 40 l.5)

1. **Test de Savoir (Magie) Intermédiaire (+0)**, un Round par rune, jusqu'à ton Bonus de Force Mentale. (HEPG 40 l.5)
2. **Reste à portée de main des runes**, et vois-les. Si tu pars, il faudra les reposer. (HEPG 40 l.7, HEPG 40 l.15)
3. **Chaque rune sert une fois**, avec un sort de Haute Magie : relance un Test de Focalisation, d'Incantation ou de Corruption, une Incantation imparfaite, ou le jet d'épuisement. (HEPG 40 l.7, HEPG 40 l.9-13)

#### Haute Magie › Un cinquième niveau de Carrière

**Mage, prêtre-forgeron de Vaul, Tisseur de tempêtes et Maître du savoir de Hoeth** ont un cinquième niveau. Pour le finir : 25 Augmentations dans ses sept Caractéristiques et dans huit de ses Compétences, et un Talent de ce niveau. (HEPG 38 l.43, HEPG 38 l.45)

### Preuves

> « High Elves following the Wizard Career may be learning magic as an amusing pastime or because their circumstances do not permit them to study magic seriously. Those following the Mage Career are learning under the tutelage of High Elf Mages in preparation for learning High Magic. » — HEPG 35 l.15

> « An Elf following the Wizard Career may not learn High Magic during that Career. They may later take up a career as a Mage, but they must do so from level 1. No matter how impressive a spellcaster they may be, they must still undergo their novitiation. » — HEPG 35 l.17

> « A list of Petty Magic spells is also given on pages 80-81. Before a High Elf Character becomes a Student Mage, they must demonstrate proficiency in these spells, as they are seen as demonstrating the favour of Isha (and are familiar to the tutors who will go on to direct an aspirant's learning). At least four of these spells must be learned. Even an Elf who has mastered several separate Lores of Magic must learn these Petty spells to begin training in High Magic. » — HEPG 35 l.19

> « Unlike Human Wizards, Elf Wizards may learn to channel multiple Winds of Magic. They may take a number of *Arcane Lore (Colour)* Talents equal to their Willpower Bonus. A High Elf Mage may not purchase a new *'Arcane Lore (Colour)* Talent until they have taken at least 10 Advances in the Channelling Skill of, and learned at least four spells from, the previous Lore. These spells may come from the list of Colour Lore spells given in the **WFRP Core Rulebook** or **Winds of Magic**. These stipulations are more lenient than those provided in the **WFRP Core Rulebook** under the assumption that Elf spellcasters in Ulthuan learn the separate Lores of magic in preparation for learning High Magic. High Elves in other settings or learning from Human institutions are expected to gain 20 Advances in Channelling and eight spells from a particular Lore before being trusted to learn another. » — HEPG 35 l.23

> « An Elf spellcaster could fulfil the stipulation to learn four (or eight) spells from the Lore of Fire by learning four (or eight) Arcane spells. However, if you later went on to learn spells from the Lore of Heavens, they would need to be new, different spells. » — HEPG 35 l.25

> « Normally, any Arcane spells purchased as part of an Arcane Lore benefit from that Lore's Lore Attribute. This means that if you learn the Arcane Lore spell *Bolt* as part of your training in the Lore of Fire you ought to record it as *Bolt (Fire)*. If, for some reason, you later wanted to learn Bolt again as part of the Lore of Heavens you could do so, but whilst it would have a similar effect to *Bolt (Fire)*, it would be *Bolt (Heavens)* and count as a new spell in terms of calculating how much XP it costs to learn. » — HEPG 35 l.27

> « Clearly, there is little utility to be gained from learning the same Arcane spell using multiple Winds, though it does mean you could select from several Lore Attributes when casting it. » — HEPG 35 l.29

> « A list of Elven Arcane spells can be found on pages 81-82. Unlike regular Arcane Magic spells, these spells may not be cast using any one lore, but if the spellcaster possesses a particular combination of lores. Elven Arcane spells may count towards the minimum eight spells required to learn a particular lore of magic. However, ayou may only purchase them once you have the required *Arcane Magic* Talents, they will only count towards the minimum four (or eight) spells required to fulfil the criteria for the latest *Arcane Magic* Talent you are learning. » — HEPG 35 l.33

> « Before you can take the *Blessed by Isha* Talent, and begin to learn High Magic, you must possess the following: » — HEPG 35 l.37

> « Learned the *Petty Magic* Talent and at least four of the spells listed on pages 81-82 » — HEPG 35 l.39

> « Completed Student Mage level of the Mage Career » — HEPG 35 l.40

> « Willpower of not less than 80 » — HEPG 35 l.41

> « At least 10 Advances in the *Channelling* (Aqshy) Skill » — HEPG 35 l.42

> « The *Arcane Magic (Fire)* Talent and at least four spells from the Lore of Fire (including any Arcane Spells or Elven Arcane spells bought as part of the Lore of Fire) » — HEPG 35 l.43

> « At least 10 Advances in the *Channelling* (Azyr) Skill » — HEPG 35 l.44

> « The *Arcane Magic (Heavens)* Talent and at least four spells from the Lore of Heavens (including any Arcane spells or Elven Arcane spells bought as part of the Lore of Heavens) » — HEPG 35 l.45

> « At least 10 Advances in the *Channelling* (Chamon) Skill » — HEPG 35 l.46

> « The *Arcane Magic (Metal)* Talent and at least four spells from the Lore of Metal (including any Arcane Spells or Elven Arcane Spells bought as part of the Lore of Metal) » — HEPG 35 l.47

> « At least 10 Advances in the Channelling (*Ghur*) Skill » — HEPG 35 l.48

> « The *Arcane Magic (Beasts)* Talent and at least four spells from the Lore of Beasts (including any Arcane spells or Elven Arcane spells bought as part of the Lore of Beasts) » — HEPG 35 l.49

> « At least 10 Advances in the *Channelling* (Ghyran) Skill » — HEPG 35 l.50

> « The *Arcane Magic (Life)* Talent and at least four spells from the Lore of Life (including any Arcane spells or Elven Arcane spells bought as part of the Lore of Life) » — HEPG 35 l.51

> « At least 10 Advances in the *Channelling* (Hysh) Skill » — HEPG 35 l.52

> « The *Arcane Magic (Light)* Talent and at least four spells from the Lore of Light (including any Arcane spells or Elven Arcane spells bought as part of the Lore of Light) » — HEPG 35 l.53

> « At least 10 Advances in the *Channelling* (Shyish) Skill » — HEPG 35 l.54

> « The *Arcane Magic (Death)* Talent and at least four spells from the Lore of Death (including any Arcane spells or Elven Arcane spells bought as part of the Lore of Death) » — HEPG 35 l.55

> « At least 10 Advances in the *Channelling* (Ulgu) Skill » — HEPG 35 l.56

> « The *Arcane Magic (Shadows)* Talent and at least four spells from the Lore of Shadows (including any Arcane spells or Elven Arcane spells bought as part of the Lore of Shadows) » — HEPG 35 l.57

> « **Skill: Channelling (Qhaysh) (WP) advanced, unique** You have learned how to channel all eight Winds of Magic and combine them into *Qhaysh*. This Skill is required to learn the *High Magic* Talent. » — HEPG 38 l.5

> « A benefit of *Qhaysh* is that in areas where a particular Wind blows weakly, High Magic may still work, though a drawback is that it is no easier to work in an area where a Wind blows strong. If several Winds are impaired in a particular area, the GM may impose a –1 SL or –2 SL penalty to Channelling Tests using *Qhaysh* depending on the number of Winds impaired and the severity of the impairment. Equivalent bonuses may be granted where several Winds blow strongly. » — HEPG 38 l.7

> « You may never have more Advances in Channelling (Qhaysh) than you do in Channelling (Aqshy), Channelling (Azyr), Channelling (Chamon), Channelling (Ghur), Channelling (Ghyran), Channelling (Hysh), Channelling (Shyish), or Channelling (Ulgu). » — HEPG 38 l.9

> « Only Elves can take this Talent. You served as a novitiate of Isha and received the everqueen's blessing in Ulthuan (if you are of the Asur), or Ariel's blessing in Athel Loren (if you are of the Asrai). You may now learn the *High Magic* Talent. » — HEPG 38 l.17

> « *Channelling* (Qhaysh) Skill and *Blessed by Isha* Talent can take this Talent. When you first take this Talent, you benefit from the ability to draw upon Winds of Magic that would otherwise be inaccessible. When casting a spell from the Lores of Beasts, Death, Fire, Heavens, Life, Light, Metal, or Shadows, lack of access to a particular Wind does not impact spellcasting. If you successfully cast a spell, your level in *High Magic* is added to the Overcasting SL you can spend on Overcasting High Magic spells. » — HEPG 38 l.21

> « You may now memorise spells from the Lore of High Magic for the following cost in XP: » — HEPG 38 l.23

| Number of High Magic spells currently known | XP cost for a new High Magic spell | HEPG 38 l.25 |
|---|---|---|
| Up to Intelligence Bonus x 1 | 200 XP | HEPG 38 l.27 |
| Up to Intelligence Bonus x 2 | 400 XP | HEPG 38 l.28 |
| Up to Intelligence Bonus x 3 | 600 XP | HEPG 38 l.29 |
| Up to Intelligence Bonus x 4 | 800 XP | HEPG 38 l.30 |

> « You have mastered the advanced art of using celestial movements, dreams, and divination to augment the magic of *Qhaysh*. For each level in *Lileath's Blessing*, add +1 SL to Channelling (*Qhaysh*) Tests. Additionally, each level in *Lileath's Blessing* lets you cast an additional aura spell even when you already have another *Ward*-granting spell in play. This multicasting benefit applies to High Magic spells as well as Colour spells. » — HEPG 38 l.39

> « Certain High Elf spellcasters can enter a fifth level in their Career. These careers are the **Mage** (page 90), the **Smith-priest of Vaul** (page 100), the **Storm Weaver** (page 104), and the **Loremaster of Hoeth** (page 108). » — HEPG 38 l.43

> « In order to complete the fifth level of a Career, you must have 25 Advances in all your Career level's seven Characteristics and in eight of its available Skills. You must also have at least 1 Talent from your current Career level. Skills and Talents you have gained from advancement prior to entering your current Career may count towards this. » — HEPG 38 l.45

> « For the most part, High Magic spells are cast using the same rules as Colour Lores, though they offer more Overcasting options than other spells. You can spend Overcasting Success Levels on these effects in addition to increasing Range, Area of Effect, Duration, Targets, or Damage (see **WFRP Core Rulebook**, page 238, or **Winds of Magic**, page 23). The *High Magic* Talent allows you to increase your Overcasting SL for each level in the Talent but take heed: excessive Overcasting with High Magic risks Magical Burnout. » — HEPG 39 l.5

> « You cast High Magic spells with the usual verbal requirement, however, material ingredients provide no safety benefits for High Magic spells. Instead, spellcasters inscribe divine runes to mitigate the dangers of spellcasting. » — HEPG 39 l.7

> « Each time an Elf user of High Magic Overcasts a High Magic spell, compare the total number of SL they spend on Overcasting (including the normal Overcasting options from the **WFRP Core Rulebook** or **Winds of Magic** as well as any Overcasting options available for the High Magic spell in question). If the SL spent exceeds the Willpower Bonus of the caster, there is a risk of Magical Burnout. The likelihood of burnout is a % chance equal to the excess number of SL used in Overcasting. » — HEPG 39 l.13

> « Magical Burnout is rolled for immediately after the spell is cast, so even if Burnout does occur, it does not prevent the spell from taking effect. Magical Burnout prevents all further spellcasting for a number of days equal to the percentile number rolled on the Magical Burnout roll. If the number rolled is a double, Burnout is permanent. You can negate temporary Magical Burnout by spending a Fortune point, and permanent Magical Burnout by spending a Fate point. Magical Burnout does not affect sensory Talents such as *Second Sight*; it only prevents spellcasting. » — HEPG 39 l.15

> « An Elf spellcaster can enhance High Magic spells and make them safer by inscribing divine runes, which are usually arranged in a circle or mandala and can either be drawn with chalk or inscribed into semi-precious stones. To deploy a rune, a Character must possess the *Read/Write* Talent and pass a **Challenging (+0) Lore (Magic)** Test. They must also have a set of stones inscribed with the runes of the Cadai gods, or a writing kit (or equivalent tools). A Cadai rune takes 1 Round to deploy, and a Character may deploy a number of Cadai runes equal to their Willpower Bonus. » — HEPG 40 l.5

> « Once Cadai runes are deployed, provided the caster can clearly see the runes and remains within arm's length of them, they may use each rune to provide one of the following benefits when casting a High Magic spell, » — HEPG 40 l.7

> « Reroll a Channelling Test » — HEPG 40 l.9

Reroll a Casting Test : `HEPG 40 l.10`.

Reroll a Miscast result : `HEPG 40 l.11`.

> « Reroll a Corruption Test » — HEPG 40 l.12

> « Reroll a Magical Burnout roll » — HEPG 40 l.13

> « If the caster leaves the area in which they deployed the runes and then later returns to them, they must refocus on them to receive the benefits, which means they must be deployed again. » — HEPG 40 l.15

> « **Can you use warpstone to boost High Magic as normal?** » — HEPG 41 l.5

> « Yes, though bear in mind that the risks associated with warpstone cause its use to be regarded as wantonly stupid and reckless by High Elves, and any mage dabbling with it will make themselves a pariah and may even be hunted down by swordmasters, shadow warriors, or the Cult of the Forbidden Blade. » — HEPG 41 l.7

> « Normally, casters with the *Arcane Magic (Metal)* Talent may wear metal armour without penalty; those with the *Arcane Magic (Beasts)* Talent may wear leather armour without penalty. However, when a caster knows multiple Winds, these exceptions only apply if the caster is solely using the particular Wind of Magic and Lore of Magic that the exception would normally apply to. » — HEPG 41 l.11

> « So Hallor, the High Elf Mage, could wear metal armour and be able to cast spells from the Lore of Metal with no penalties. However, if he were to cast a spell from another Lore or an Elven Arcane spell that used *Chamon* in conjunction with another Wind, he would suffer the normal penalty for wearing armour (-1 SL to all Channelling and Casting Tests for every Armour Point on the location with the most armour). » — HEPG 41 l.13

> « Spells from the Lore of High Magic are impaired by the wearing of armour like most magic is. » — HEPG 41 l.15

> « No. If an Elf is casting a High Magic spell and causes a Miscast that would result in an Arcane Mark, they suffer 1d10 days of Magical Burnout instead. » — HEPG 41 l.21

> « Potentially, though the creation of one would be an arduous and dangerous process of research and experimentation. » — HEPG 41 l.25

> « Robes provide a bonus that can be added to any Channelling Tests. Practical Robes confer a bonus of +1 SL, Standard Robes a bonus of +2 SL, and Elaborate Robes a bonus of +3 SL. An Elf Wizard may also wear robes, though such robes will only provide a benefit to a single Wind of Magic, and no single set of robes will help to channel *Qhaysh*. » — HEPG 41 l.29

> « Normally if a spellcaster bears an Enchanted Staff, they reduce the CN of spells from the associated Lore by 1 to a minimum of 0. Such staffs are awarded by institutions such as the Colleges of Magic. » — HEPG 41 l.33

> « A High Elf Mage who studies at the White Tower of Hoeth receives a staff decorated with the crescent tokens of Lileath, goddess of dreams and visions, when they reach the level of Mage. Such staffs reduce the CN of spells from any Colour Magic Lore and the Lore of High Magic by 1. These are precious artefacts made to exacting processes by priests of Vaul, and if a mage were to lose one, they will not find it easy to earn another. » — HEPG 41 l.35

---

## Magie noire des Elfes — TOS 27, 28

**Source :** TOS 27 l.11-46, TOS 28 l.5-15

### Règle

#### Lancer › Plus dangereuse que les autres

**Avec un sort du Domaine de la Magie noire, ou en focalisant du *Dhar*** : (TOS 27 l.11)

- **Toute Incantation Imparfaite est Majeure**, sauf avec *Diction instinctive*. Un composant ne l'adoucit pas. (TOS 27 l.11)
- **Un 8 au dé des unités** : une Incantation Imparfaite Majeure et 1 point de Corruption. (TOS 27 l.13)
- **Un Elfe** glisse vers le Yenlui sombre. (TOS 27 l.13)

**Le Trait du Domaine** : qui prend des Dégâts d'un de ces sorts subit ton dépit. Avec 3 DR ou plus au-dessus du NI, choisis un effet d'un de tes pactes, en plus de la Surincantation. (TOS 28 l.5)

#### Lancer › Contrecoups

**Quand un sort de Magie noire est dissipé, un Rituel interrompu, ou le NI dépassé de plus de 4 DR**, lance ici : (TOS 27 l.19)

| 1d100 | À ton Bonus de Force Mentale en mètres |
|---|---|
| 01–11 | Tout devient gris. La chair reprend ses couleurs en quelques jours, les objets jamais |
| 12–24 | Malaise. Test de Calme Intermédiaire (+0) : raté d'au moins 1 DR, on a *Peur* de toi ; raté de moins, on te voue de la *Haine* |
| 25–36 | La gravité vacille. −1 DR à tout Test de mouvement pendant 8 Rounds |
| 37–48 | La matière se défait. Test de Calme Intermédiaire (+0), ou un objet prend 1 Dégât et un Défaut. 1d10 : 1–3 *Laid*, 4–7 *Bâclé*, 8–0 *Peu fiable* |
| 49–61 | À deux fois cette distance, un liquide noir coule des orifices. −2 DR en Perception et en Langue pendant 2d10 Rounds |
| 62–74 | Un seul Vent, au choix du MJ, souffle pendant 1d10 Rounds. Aucun autre sort ne part |
| 75–87 | Des diablotins chuchotent pendant 8 Rounds. −2 DR à tous les Tests, sauf pour les *Morts-vivants* |
| 88–00 | Un éclat de malepierre s'enracine. +2 DR en Incantation et en Focalisation pour la Magie noire, et Exposition Majeure à la Corruption à chaque Round |

(TOS 27 l.39-46)

#### Pactes de l'âme › Le Talent *Pacte de l'âme*

**Réservé aux Elfes, jusqu'à 4 fois** : un pacte à chaque fois, payé en rituels et en sacrifices. (TOS 27 l.31, TOS 27 l.33)

**En lançant un sort de Magie noire**, dépense tes DR de Surincantation pour te protéger de la Corruption. (TOS 27 l.33)

| Pacte avec | Effet au choix |
|---|---|
| **Hekarti** | Un coup de plus au corps, avec le NI du sort en Dégâts, sans compter l'armure. Ou : annule l'Incantation Imparfaite et la Corruption |
| **Un démon de Slaanesh** | 3 personnes à ton Bonus de Force Mentale en mètres : Test de Calme Difficile (−20), ou envoûtées 2d10 Rounds. Pour agir contre toi, il leur faut ce même Test, ou elles sont *Surprises* |
| **Un démon de Tzeentch** | Une Incantation Imparfaite Mineure, tirée sur la table, frappe quelqu'un d'autre à ton Bonus de Force Mentale en mètres |
| **Un démon sans maître** | Tu as *Démoniaque 8+* jusqu'au prochain Round |

(TOS 28 l.11-15)

### Preuves

> « When making a Casting Test for a Spell from the Lore of Dark Magic, or when using Channelling (*Dhar*), treat all Miscast results as Major Miscasts, unless the caster has the *Instinctive Diction* Talent. Ingredients have no effect on reducing the severity of a Miscast. » — TOS 27 l.11

> « A Lore of Dark Magic Spell is a Corrupting Influence in itself, so any roll of an 8 on the units die when making a casting test for a Spell from the Lore of Dark Magic, or when using Channelling (*Dhar*), results in a Major Miscast and the caster gains 1 Corruption Point. The act of casting a Spell from the Lore of Dark Magic moves an elf towards Dark Yenlui (see **High Elf Players' Guide**, page 46). » — TOS 27 l.13

> « Dark elf sorceresses and sorcerers use soul pacts to offset the risk of using dark magic. » — TOS 27 l.15

> « Wizards who meddle with dark magic find that excess *Dhar*  soaks into reality and warps the world around them. When a Lore of Dark Magic Spell is dispelled, a Ritual interrupted without completion, or every time a Casting Test exceeds +4 SL above the Casting Number, roll for a Complication. » — TOS 27 l.19

> « Many dark magic spells are tightly controlled acts of daemonology. Sorceresses call on sinister entities to devour their enemies, manifest vortexes of dark energy, or hurl storms of wicked shards at their foes. » — TOS 27 l.23

> « Sorceresses mitigate Corruption and Major Miscasts by brokering pacts with beings that have mastery over the essence of dark magic. For most sorceresses, this is Hekarti, who has dominion over sorcery, though others try to invoke a Chaos Power or daemon prince through their heralds and daemonic agents. More often than not, the hidden hand behind these agents is the Dark Prince, Slaanesh. Sorceresses make pacts with multiple entities, often to protect themselves from the claim made by other daemons on their soul. The most exalted sorceresses' souls are held together only by dark bargains and sheer willpower. » — TOS 27 l.25

> « All daemons and gods demand sacrifices as part of their bargain: Hekarti desires victims slain by magic, and prefers such victims to be spellcasters themselves, while other entities have peculiar and diverse demands. Sorceresses are arrogant, and most do not see themselves as worshippers or followers, though even then they know they must eventually pay their side of the bargain. » — TOS 27 l.27

Max: 4 : `TOS 27 l.31`.

> « Only elves may take this Talent. Using rituals, sacrifice, and careful negotiation, the magic user has bargained with a dark entity to protect them from the worst effects of *Dhar* on their body and soul. They must continue to placate the entity, who hungers for their soul and demands ever more sacrifice with each passing year. When they cast Spells from the Lore of Dark Magic, they can invest any Overcast SL in protecting themself from Corruption, see **Sorceress Pacts** on page 64. Each time they take this Talent, they can make another pact. » — TOS 27 l.33

| 1d100 | Result | TOS 27 l.37 |
|---|---|---|
| 01–11 | Tongues of enervating force lash the world, leaving desaturated, branching scars on everything within WPB yards. Flesh regains its colour over several days, but inanimate objects are now permanently grey. | TOS 27 l.39 |
| 12–24 | A sensation of wrongness suffuses the souls of all living creatures within WPB yards. They must make a **Challenging (+0) Cool** Test, if they fail by −1 SL or more, they now *Fear* the caster. Any other failure, they gain *Hatred* towards the caster. | TOS 27 l.40 |
| 25–36 | Gravity shifts and skews. Liquids drip upward, small objects levitate, and the ground and air within WPB yards roils and pulsates. Tests related to physical movement suffer a −1 SL penalty for 8 Rounds. | TOS 27 l.41 |
| 37–48 | The natural cohesion of the world comes undone, twisting matter into tendrils and fractal patterns. Characters must take a **Challenging (+0) Cool** Test or their Trappings take 1 Damage and deteriorate to gain a Flaw. Roll 1d10: ; 1–3 Ugly ; 4–7 Shoddy ; 8–0 Unreliable | TOS 27 l.42 |
| 49–61 | Thick black ichor pours from the orifices of all living creatures within WPB x 2 yards. Affected Characters make Perception and Language tests at −2 SL for 2D10 Rounds. | TOS 27 l.43 |
| 62–74 | The clashing energies disperse and leave a single dominant wind of magic for 1d10 Rounds. Only Spells from that Lore can be cast. | TOS 27 l.44 |
| 75–87 | Imps of Chaos flicker in and out of existence for 8 Rounds. They whisper sweet promises and terrible threats, penalising all Tests within WPB yards of the sorceress by −2 SL. This does not affect creatures with the *Undead* Trait. | TOS 27 l.45 |
| 88–00 | A shard of warpstone takes root in the world, clinging to reality like tar. The area within WPB yards of the shard becomes a source malign magical power (+2 SL to all Casting or Channelling Tests for the Lore of Dark Magic) and exposes all in the area to Major Corruption each Round they stay in the area of effect. | TOS 27 l.46 |

> « **Lore Attribute:** Any target who takes damage from a Lore of Dark Magic Spell experiences the sorceress's spite. If the sorceress causes Damage and casts with 3+ SL over the CN, she can choose an additional effect based on her soul pacts. She may use these abilities in conjunction with Overcasting Effects. » — TOS 28 l.5

| Soul Pact | Effects | TOS 28 l.9 |
|---|---|---|
| Hekarti | Spiteful Conjuration. Inflict an additional hit to the Body Hit Location with Damage equal to the base CN of the spell that ignores Armour Points. …or… | TOS 28 l.11 |
| Daemon of Slaanesh | Object of Desire. The caster chooses 3 Characters within WPB yards who must take a Hard (−20) Cool Test. Those who fail are enchanted by the charm and beauty of the caster. For 2d10 Rounds, if they make any hostile actions against the caster, they must first pass a Hard (−20) Cool Test or receive the Surprised Condition. | TOS 28 l.13 |
| Daemon of Tzeentch | Reality Warp. Roll on the Minor Miscast Table, inflicting results on any one Character within WPB yards other than the caster. | TOS 28 l.14 |
| Unaligned Daemon | Infernal Influence. Caster gains the Daemonic 8+ Trait until the next Round. | TOS 28 l.15 |

---

## Magie des peaux-vertes — TT 11

**Source :** TT 11 l.17-23, TT 11 l.27, TT 11 l.59-84, TT 11 l.92-112, TT 11 l.116-124, TT 11 l.276-294

### Règle

#### Lancer › D'où vient la force

**Les chamans suivent les règles ordinaires de la magie**, avec ce qui suit. Leur énergie est la Waaagh!, tirée des Orques et des Gobelins autour d'eux. (TT 11 l.17, TT 11 l.19)

- **En focalisant** : +1 DR par Orque, par Hobgobelin et par paire de Gobelins à ta Force Mentale en mètres. (TT 11 l.22)
- **Isolé**, sans peau-verte en vue ni dans les environs : −2 DR en Focalisation et en Incantation. (TT 11 l.21)

**Ce que chacun connaît, par le Talent *Magie des Arcanes*** : (TT 11 l.27, TT 11 l.39, TT 11 l.57)

- **Orques et Orques sauvages** : la Grande Waaagh!. (TT 11 l.27, TT 11 l.31)
- **Gobelins, Gobelins de la nuit, Gobelins des forêts** : la Petite Waaagh!. (TT 11 l.39, TT 11 l.45, TT 11 l.51)
- **Hobgobelins** : l'une ou l'autre. Un seigneur chaman peut avoir les deux, avec 2 sorts au plus dans l'une d'elles. (TT 11 l.57)

**Petite Waaagh!** : avec au moins 1 DR à l'Incantation, dépense-les en Surincantation, ou contre un point de Chance. Il peut dépasser ton maximum et se perd à la fin de la rencontre. (TT 11 l.124)

#### Lancer › Quand le sort dérape

**Une seule table remplace les Incantations Imparfaites Mineures et Majeures.** Ajoute 2 au dé par Orque, par Hobgobelin et par paire de Gobelins à ton Bonus de Force Mentale en mètres. (TT 11 l.23)

| 1d100 | Effet |
|---|---|
| 01–10 | Un brouillard vert qui sent le moisi |
| 11–15 | Tu bredouilles pendant 1d10 Rounds : ni parole, ni Incantation, ni Focalisation |
| 16–20 | Un beuglement. Tu es *Assourdi*, comme tous ceux qui ont *Sens aiguisé (Ouïe)* à 10 mètres |
| 21–25 | Des champignons te poussent dessus : *Exténué*. Un Gobelin de la nuit sous champichamans fait un Test de Résistance Intermédiaire (+0) ; raté, il devient un carré de champichamans |
| 26–30 | Des éclairs par les oreilles : *Sonné* |
| 31–35 | 2 Blessures, sans compter Endurance ni armure. Test de Résistance Accessible (+20), ou *Sonné* |
| 36–40 | Un Squig sort du sol et t'attaque |
| 41–45 | Le sort part sur une cible au hasard à 10 mètres, toi compris |
| 46–50 | *Sonné* autant de fois que les DR de ton dernier Test de Focalisation ou d'Incantation, au moins 1 |
| 51–55 | 3 Blessures sans compter Endurance ni armure. Les peaux-vertes à 5 mètres : Test de Résistance Intermédiaire (+0), ou 1 Blessure et la *Frénésie* |
| 56–60 | Des cailloux volent : 1d10 coups à 2 Dégâts pour toi, un seul pour chacun à 10 mètres |
| 61–65 | *Aveuglé* pendant 2 Rounds et *Exténué* |
| 66–70 | *En Flammes* |
| 71–75 | Une gifle divine : 1d10 Blessures sans compter Endurance ni armure, et *À Terre* |
| 76–80 | Tu vomis partout : 3 *Sonné* |
| 81–85 | 2 *Sonné*. À 1d10 mètres, chacun fait un Test d'Esquive Intermédiaire (+0) ; raté, 3 Dégâts à une Localisation au hasard |
| 86–90 | 2 *Sonné* et 1d10 Blessures à la tête, sans compter Endurance ni armure |
| 91–95 | Tu oublies un sort à jamais, au hasard. *Aveuglé* |
| 96–100 | *Inconscient*. Les Orques et les Gobelins à 10 mètres sont *Sonnés* |
| 101–105 | Tes yeux fondent : les deux sont perdus, et 1d10+3 Blessures à la tête |
| 106–110 | Ta tête explose. Tu es mort |
| 111 et plus | Pareil, et chaque peau-verte à 10 mètres explose aussi si elle rate un Test de Calme Très Difficile (−30) |

(TT 11 l.63-84)

#### Lancer › Champignons, araignées et babioles

**Le champichaman, l'araignée crâne-pourpre et les objets de chaman**, bâtons, pendeloques, effigies et amulette, ont chacun leur fiche. (TT 11 l.92-112, TT 11 l.276-294)

**Un autre mage qui étudie un de ces objets ou apprend un de ces sorts** risque la Corruption et la table des dérapages à chaque erreur. Le MJ en fixe le détail. (TT 11 l.118, TT 11 l.120)

### Preuves

> « Their spellcasters use magic rules from the rulebook, with the following additions: » — TT 11 l.17

> « Orc and Goblin Shamans draw power from the Waaagh! — the psychic energy of massed Orcs and Goblins. » — TT 11 l.19

> « Provided there are Orcs and Goblins in the general vicinity, the Shaman may make Channelling and Casting Tests as usual and may benefit from tools such as Staffs or other magic items. » — TT 11 l.20

> « If the Shaman is isolated from other Orcs and Goblins (meaning that there are no such creatures visible to it, and that the population is scarce in the surrounding environment) they suffer –2 SL to any Channelling or Casting Tests. » — TT 11 l.21

> « When Channelling, the Shaman benefits by +1 SL for every Orc, Hobgoblin, and 2 Goblins within Willpower yards. » — TT 11 l.22

> « However, if a miscast occurs, use the Waaagh! Miscast Table on page 96 rather than the Major or Minor Miscast Tables, and add 2 to the result for every Orc, Hobgoblin, and 2 Goblins within Willpower Bonus yards. » — TT 11 l.23

> « Orc Shamans are ostracised by most bosses, who would rather they prance about somewhere out of sight. Their spells are brutal, bludgeoning affairs — all Orc Shamans have the *Arcane Magic (Big Waaagh!)* Talent. » — TT 11 l.27

| Roll | Effect | TT 11 l.61 |
|---|---|---|
| 01–10 | Green Haze: The Shaman is surrounded by a cloud of green fog with a horrible musty smell. | TT 11 l.63 |
| 11–15 | Mad Yatterin’: The Shaman’s eyes roll back, and he gabbles unintelligibly for 1d10 Rounds. During this period, he cannot communicate verbally or make any Casting or Channelling Tests. | TT 11 l.64 |
| 16–20 | Ungodly Racket: The Shaman vents Waaagh! Energy as a deafening bellow. He gains the Deafened Condition, as does anyone with Acute Sense (Hearing) Talent within 10 yards. | TT 11 l.65 |
| 21–25 | Shroom Spurt: A crop of fungi grows over the Shaman’s skin, sapping their vitality. Gain a Fatigued Condition. If a Night Goblin Shaman suffers a Shroom Spurt under the influence of Shaman Shrooms, he must make a Challenging (+0) Endurance Test. Those who fail transform into a patch of Shaman Shrooms themselves. | TT 11 l.66 |
| 26–30 | Fzzzaap!: Bolts of energy rocket from the Shaman’s ears, nose, and mouth, and he gains a Stunned Condition. | TT 11 l.67 |
| 31–35 | Body Shock: The Shaman is rocked by uncontrolled magical energy. Suffer two Wounds, ignoring Toughness Bonus and Armour Points. Pass an Average (+20) Endurance Test, or also gain a Stunned Condition. | TT 11 l.68 |
| 36–40 | Squig Magnet: A snarling squig claws itself out of the ground at the Shaman’s feet… seemingly from nowhere. It attacks the Shaman (use profile on page 318 of WFRP). | TT 11 l.69 |
| 41–45 | Whoops!: The spell casts at a random target within 10 yards, including the Shaman himself. | TT 11 l.70 |
| 46–50 | Yuuurgh!: Weird lights flash from the Shaman’s head as he struggles for control. He gains 1 Stunned Condition for every SL gained from his last Channelling Test or Casting Test, to a minimum of 1. | TT 11 l.71 |
| 51–55 | Get Angry!: Energy arcs from the Shaman’s head to other Orcs, Goblins, and Hobgoblins. The Shaman takes 3 Wounds (ignoring TB and Armour Points) and any Orcs, Goblins, and Hobgoblins within 5 yards must pass a Challenging (+0) Endurance Test or take 1 Wound (ignore TB and Armour) and become subject to Frenzy. | TT 11 l.72 |
| 56–60 | Flying Rocks: Small rocks and pebbles lift off the ground and fly around. The Shaman is hit 1d10 times with a Weapon Damage of 2 and anyone within 10 yards is hit once with a Weapon Damage of 2. | TT 11 l.73 |
| 61–65 | Pretty Colours!: Mesmerising technicoloured shapes and lights float around the Shaman’s head. Gain the Blinded Condition for 2 Rounds and 1 Fatigued Condition. | TT 11 l.74 |
| 66–70 | I’z Gone on Fire!: The Shaman bursts into flames and gains an Ablaze Condition. | TT 11 l.75 |
| 71–75 | Gertcha!: Gork (or possibly Mork) takes offence at the Shaman’s spellcasting and delivers a mystical slap. Take 1d10 Wounds (ignore TB and Armour) and the Prone Condition. | TT 11 l.76 |
| 76–80 | Sorcerous Spew: The Shaman projectile vomits everywhere. Gain 3 Stunned Conditions. | TT 11 l.77 |
| 81–85 | Weird Flailing: Mork (or possibly Gork) grabs the Shaman and shakes him about. Gain 2 Stunned Conditions. Anyone within 1d10 yards of the Shaman must make a Challenging (+0) Dodge Test or suffer a hit of 3 Damage to a random Hit Location. | TT 11 l.78 |
| 86–90 | Me ‘Ead ‘Urts!: The Shaman’s head swells with pressure and his eyes bulge. Gain 2 Stunned Conditions and suffer 1d10 Wounds to the head (ignoring TB and Armour). | TT 11 l.79 |
| 91–95 | I’ve Forgot!: The Shaman suffers a catastrophic brainstorm and permanently forgets one of his spells, determined at random. He also gains a Blinded Condition. | TT 11 l.80 |
| 96–100 | I Fink I’m Gonna…: An explosive blast of green energy erupts from the Shaman’s head, and he falls to the ground. Gain the Unconscious Condition. Orcs and Goblins within 10 yards gain a Stunned Condition. | TT 11 l.81 |
| 101–105 | Eye Melta: The Waaagh! energy escapes through the Shaman’s eyes, melting them out of their sockets. The Shaman loses both eyes as if they were amputated and suffers 1d10+3 Wounds to the head. | TT 11 l.82 |
| 106–110 | ‘EADBANG!: The Shaman’s head explodes with the force of raw magic power. He is very dead. | TT 11 l.83 |
| 111 or more | ‘EADBANGERZ!: The Shaman’s head explodes. Any Orc, Hobgoblin, or Goblin within 10 yards failing a Very Hard (–30) Cool Test suffers the same messy fate. | TT 11 l.84 |

> « Some of the more cunning and cautious Shamans have discovered that copper provides a suitable vector for excess Waaagh! energy. Whilst holding the staff, they count as isolated from other Orcs and Goblins (with a –2 SL penalty to Channelling or Casting Tests) and they ignore the presence of Orcs, Hobgoblins, and Goblins when rolling on the Waaagh! Miscast Table. » — TT 11 l.92

> « Many Orc and Goblin Shamans wear bangles and pendants bedecked with bones, teeth, and petty fetishes. These items are imbued with Waaagh! power and help regulate the magical power gathered by the Shaman for the purpose of working magic. A Shaman in possession of Dangly Wotnotz may reroll a successful Casting Test in the hope of getting a better result if they wish. They must accept the results of the second roll. » — TT 11 l.96

> « Formed from dried and enchanted Orc dung, the Effigy of Mork provides a Shaman with insights into how to avoid the blows of his enemies. A Shaman in possession of an Effigy of Mork may reroll any Dodge Tests or Melee Tests made to oppose an attack. The results of the rerolled test must stand as the final result, even if they produce worse consequences for the Shaman. » — TT 11 l.100

> « The Effigy of Gork provides insights into how to inflict harm. A Shaman in possession of an Effigy of Gork may reroll any Melee Tests made to attack an opponent. The results of the rerolled test must stand as the final result, even if they produce worse consequences for the Shaman. » — TT 11 l.104

> « This small and unobtrusive amulet grows with green power every time the wearer is made the target of a hostile spell. The enchantment upon the amulet is powerful but unstable. The bearer is granted the Magic Resistance 2 Talent. However, every time the bearer is targeted by a spell roll 1d100. On the result of a 01 the amulet violently vents its energies. The Shaman suffers 1d10 Wounds (ignore TB and Armour) and the *Prone* Condition. » — TT 11 l.108

> « The most common magic item possessed by a Shaman is a staff adorned with all manner of gruesome trophies and shiny trinkets. These staffs attract Waaagh! energy even when other Orcs and Goblins are nowhere to be seen. Roll 1d10 for any given staff. The Shaman always counts as being within Willpower Bonus yards of this many Orcs when Channelling, Casting, or rolling on the Waaagh! Miscast Table. » — TT 11 l.112

> « Orcs and Goblins employ designs of magical artefacts that do not derive energy from the Winds of Magic, but the Waaagh! energy derived from the innate nature of Orcs, Goblins, and related creatures. If a Witch, Wizard, or other sort of magic user wishes to learn an Orc spell or employ a magic item that uses Waaagh! energy, they are embarking on a very dangerous course of action. » — TT 11 l.118

> « Exactly how this risk manifests is left up to the GM, but any investigation of an Orc or Goblin artefact ought to be an exacting process where any missteps result not only in corruption exposure, but also judicious use of the Waaagh! Miscasts Table. » — TT 11 l.120

> « The spells of Goblin (and some Hobgoblin) Shamans tend to manifest the Waaagh! as spiteful tricks and hexes. Goblin Shamans grow in confidence as their spells work. If they generate any SL on their Casting Tests, they may spend it on Overcasting or may use it to buy a single Fortune Point. Fortune Points earned in this way can take the Shaman's normal Fortune above it's maximum, but must be spent by the end of the encounter, or are lost. » — TT 11 l.124

> « Despite the risk, the consumption of Shaman Shrooms by Night Goblin Shamans is common practice, as they grant the Shaman a powerful infusion of Waaagh! energy. A Shaman may eat a piece of Shaman Shroom as an Action. For the next 2d10 Rounds, they make Channelling Tests and Casting Tests as if there are 2d10 additional Goblins within Willpower Bonus yards. However, they also must also add this number to any results they score on the Waaagh! Miscast Table. » — TT 11 l.276

> « Shaman Shrooms may also influence the result of the Waaagh! » — TT 11 l.278

> « Miscast Table if the Shroom Spurt result is unfortunate enough to occur. » — TT 11 l.280

| M | WS | BS | S | T | I | Ag | Dex | Int | WP | Fel | W | TT 11 l.284 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 3 | 35 | – | 5 | 5 | 20 | 35 | 30 | 5 | 5 | – | 1 | TT 11 l.286 |

> « **Traits:** Arboreal, Night Vision, Size (Tiny), Venom (Challenging), Wallcrawler, Weapon (Fangs) +2 » — TT 11 l.288

> « **Bite of the Purple Skullback:** If a Character suffers from a Wound and subsequently takes a *Poisoned* Condition as a result of a bite by a Purple Skullback, they must pass an **Average (+20) Cool** Test or gain 1 Corruption point as they are haunted by disturbing magical hallucinations. » — TT 11 l.290

> « Forest Goblin Shamans are an exception to this. When they are bitten by a Purple Skullback, they must still take damage and test to avoid being poisoned, but whether or not they gain a *Poisoned* Condition, their connection to the realm of the Spider-God grants them heightened magical abilities. For the next 2d10 hours, the Shaman benefits from an additional 2d10 bonus to their Channelling Skill and Language (Magick) Skill. » — TT 11 l.292

> « During this time, the Shaman may also reroll any results they generate on the Waaagh! Miscast Table. » — TT 11 l.294

---

## Magie des Ogres — ADE II 07-16, TT 09

**Source :** ADE II 12 l.112, ADE II 13 l.5, ADE II 13 l.13-20, TT 09 l.232-234, TT 09 l.258-288

### Règle

#### Lancer › Ce qu'un Ogre peut apprendre

**Quatre Domaines** : la Gueule, les Cieux, la Mort et la Bête, avec les sorts d'Arcane ordinaires. Le Domaine de la Gueule est réservé aux Ogres. (ADE II 12 l.112, ADE II 13 l.20)

**Un Ventre-Feu** suit la Carrière Sorcier, avec *Magie des Arcanes (Feu)*. (ADE II 13 l.5)

**La Langue (Magick) d'un Ogre se base sur l'Endurance**, au lieu de l'Intelligence. (ADE II 13 l.15)

#### Lancer › La viande

**Chaque sort demande son ingrédient**, de la viande le plus souvent. Il coûte 1 pistole par NI du sort, ou se chasse. (ADE II 13 l.11, ADE II 13 l.13)

- **Sans ingrédient** : perds 1 Blessure par NI du sort. (ADE II 13 l.13)
- **Il n'adoucit pas une Incantation Imparfaite.** Pour cela, il faut un morceau plus exotique. (ADE II 13 l.13)

**Sans ingrédient, aucun sort de la Gueule ne part.** Cette règle prend la place de la perte de Blessures. (TT 09 l.282)

**Après un sort de la Gueule réussi**, lance 1d10. Sur un 10, ou au moins le NI du sort, récupère autant de Blessures que ce NI. Compte le NI d'origine, sans la Focalisation ni le grimoire. (ADE II 13 l.20)

#### Lancer › Incantation Imparfaite d'un boucher

**Une table remplace les deux autres pour les bouchers.** Ajoute 20 au dé pour une Incantation Imparfaite Majeure. (TT 09 l.234)

| 1d100 | Effet |
|---|---|
| 01–15 | *Souillé* : −2 DR en Sociabilité jusqu'à ce que tu te laves |
| 16–20 | Tu te mords la langue. Test de Résistance Difficile (−20) ; raté, ni parole ni sort pendant 1d10 Rounds |
| 21–30 | *Frénésie* |
| 31–35 | *Nausée* pendant 1d10 heures |
| 36–40 | Tu perds une dent |
| 41–45 | Tu attrapes le *Flux Sanglant* |
| 46–50 | Une livre de chair à manger d'ici 2d10 Rounds, ou tu souffres comme après 2 jours sans nourriture |
| 51–55 | Tous à 3d10 mètres gagnent *Affamé*. Qui l'a déjà fait un Test de Calme Intermédiaire (+0), ou se jette sur ce qui se mange de plus proche |
| 56–60 | Pendant 1d10 Rounds : Trait *Vomissement*, et à chaque Tour un Test de Résistance Intermédiaire (+0), ou 1 Blessure |
| 61–65 | Un nuage de gaz. À 20 mètres, Test de Résistance Intermédiaire (+0), ou *Nausée* pendant 1d10 heures |
| 66–70 | Tu perds 1d10 dents |
| 71–75 | 3 *Empoisonné*. Le dernier parti, le nuage de gaz de 61–65 |
| 76–80 | Un coup de 1d10 Dégâts au corps |
| 81–85 | Pendant 1d10 Tours, Test de Résistance Complexe (−10), ou tu vomis : à 5 mètres, Test d'Esquive Difficile (−20), ou des Dégâts égaux à ton Bonus d'Endurance et 4 de plus, et *Sonné* |
| 86–90 | Un bout de langue en moins : 1 Blessure, ni parole ni sort pendant 1d10 jours, puis −2 DR à tout Test de parole |
| 91–95 | Un coup de 2d10 Dégâts au corps |
| 96–100 | Mâchoire cassée : 3 *Sonné*, Fracture Majeure, et Test de Résistance Intermédiaire (+0), ou *Inconscient* |
| 101–115 | Un coup de 3d10 Dégâts au corps |
| 116–120 | Tu éclates et tu meurs. À 10 mètres, Test d'Esquive Difficile (−20), ou des Dégâts égaux à ton Bonus d'Endurance et 6 de plus, et *Sonné* |

(TT 09 l.288)

### Preuves

> « Les ogres ne pratiquent pas la magie de la même manière que les autres Races. Bien qu'ils canalisent les mêmes Vents de Magie qui alimentent tous les sorts, ils le font d'une manière très particulière. Les ogres peuvent uniquement apprendre les Domaines de la Gueule, des Cieux, de la Mort et de la Bête. La Gueule comprend ces aspects de la nature et les accorde à ses adeptes les plus dévoués. La seule exception concerne les Ventres-Feu, qui tirent leurs pouvoirs de la Bouche de Feu, une autre divinité ogre. Les ogres peuvent lancer les sorts d'Arcane qui figurent à la page 242 de **WFJDR**, comme n'importe quel autre Sorcier. » — ADE II 12 l.112

> « Bien que de nature arcanique, la magie des ogres est inextricablement liée à leur croyance. Certains ogres, appelés Ventres-Feu, rendent hommage à un grand dieu du feu volcanique connu sous le nom de la Bouche de Feu. À travers de terribles épreuves, ils parviennent à focaliser l'*Aqshy*, le Vent rouge du Feu, dans leurs entrailles. Si vous souhaitez incarner un Ventre-Feu, il vous suffit de modifier la Carrière Sorcier et de choisir le Talent Magie des Arcanes (Feu), moyennant quelques modifications. » — ADE II 13 l.5

> « Attention : ces ingrédients ne sont pas pris en compte dans la réduction du risque d'Incantation Imparfaite (**WFJDR** p. 236). Pour obtenir ces avantages, le lanceur de sorts doit utiliser un morceau de viande plus exotique. Les sorts peuvent faire appel à des ingrédients, comme la bile de troll ou la moelle de rhinox. L'ogre doit les acquérir lui-même ou les acheter pour le coût de 1 pistole par NI du sort en question. Si un lanceur de sorts ogre n'a pas d'ingrédient approprié à portée de main, il perd 1 Blessure pour chaque NI du sort qu'il lance. » — ADE II 13 l.13

> « Enfin, les ogres peuvent apprendre la Compétence Langue (Magick) si elle est disponible pour leur Carrière. Ils peuvent l'utiliser pour les Tests d'Incantation, comme tout autre lanceur de sorts. Cependant, la magie des ogres est bien plus instinctive qu'intellectuelle (après tout, ils font appel à leurs entrailles même dans ces moments-là). Les lanceurs de sorts ogres utilisent l'Endurance au lieu de l'Intelligence pour leur Compétence Langue (Magick). » — ADE II 13 l.15

> « Parfois appelé Gastromancie ou simplement Magie des Entrailles, le Domaine de la Gueule n'est disponible que pour les ogres (voir la Carrière Boucher ogre p. 37). Cette magie met en avant une faim intense, des festins sanglants et une énergie effrénée. Chaque fois qu'un boucher ogre réussit à lancer un sort du Domaine de la Gueule, l'offrande qu'il consomme peut lui permettre de restaurer sa propre santé. Lancez 1d10. Si le résultat est un 10, ou s'il est égal ou supérieur au NI du sort lancé, sans modification de Focalisation et sans utiliser un Grimoire, le Boucher récupère un nombre de Blessures égal au NI non modifié du sort. » — ADE II 13 l.20

> « Whenever an Ogre Butcher successfully casts a spell from the Lore of The Great Maw, the offering they consume may restore their health. Roll 1d10. If the result is a 10, or if it is equal to or higher than the CN of the spell being cast, the Butcher recovers Wounds equal to the CN. » — TT 09 l.232

> « When Butchers suffer a miscast they do not roll on the normal miscasts table. Instead, roll 1d100 on the Gut Magic Miscast Table on the facing page. If the miscast is a Major Miscast, add 20 to the roll. » — TT 09 l.234

> « The butcher places a disembodied limb into trheir mouth and sucks out all the blood and marrow. As the Butcher gulps down the cocktail of juices, their gut gurgles with magical energy, either healing them or, if the maw is displeased, ravaging their insides. If the spell is cast, the Butcher should make an **Easy (+40) Endurance** Test. If the test is passed, the Butcher heals 1 Wound plus 1 Wound for every +1 SL scored on the test. If the test is failed, the Butcher contracts the Bloody Flux. » — TT 09 l.258

> « **Target:** Ogres within AoE (Willpower Bonus Yards) **Duration:** Willpower Bonus Rounds The Butcher consumes the large intestine of a male Mournfang. For the duration of the spell any targets may ignore *Broken* Conditions. » — TT 09 l.266

> « **Target:** AoE (Willpower Yards) » — TT 09 l.274

Duration: Willpower Bonus Rounds : `TT 09 l.276`.

> « The Butcher grinds his way through a lump of earthencrusted bedrock taken from the peak of a mountain, imbuing themself and their charges with supernatural resilience. The Butcher must take a **Challenging (+0) Endurance** Test, and if they fail they lose 1 tooth for every –1 SL they score on the test. If the spell is cast successfully, the Butcher and all friendly Ogres within the Area of Effect benefit from +20 to any Endurance and Cool Tests they are called on to make, and +1 AP to all Hit Locations, for the duration of the spell. » — TT 09 l.278

> « Unlike most other forms of magic, Gut Magic requires ingredients. These ingredients are mentioned in the description of the spell. The ingredients do not provide any additional benefit to spellcasting, such as mitigating miscasts, they are simply needed to make the spell work, and a Butcher without ingredients may not work Gut Magic. » — TT 09 l.282

> « Several further Gut Magic Spells are included in **Archives of the Empire Volume 2**. They are *Bonecrusher, Bullgorger, Braingobbler, Feast of the Fallen, The Maw, Taste Death,* and *Troll Guts*. » — TT 09 l.284

> « **1d100 Effect** 01–15 **Besmirched.** The Butcher loses control of their bowels, with predictably messy results. Ogres, a crude folk, do not set much store by cleanliness, but this is embarrassing nevertheless. The Butcher suffers –2 SL to all Fellowship Tests until they clean themselves up. 16–20 **Gobstopper.** The Butcher bites their tongue. They must make a **Hard (–20) Endurance** Test. If the test is failed they may not speak (so may not cast Gut Magic) as they struggle with the pain. This lasts for 1d10 Rounds. 21–30 **Rage of the Maw.** A part of the Great Maw possesses the Butcher as they open up a direct channel to the power of their god. The Butcher becomes subject to *Frenzy*. 31–35 **Green Around the Gills.** The Butcher suffers from the *Nausea* symptom for the next 1d10 hours. 36–40 **Dental Mishap.** The Butcher loses a single tooth. 41–45 **Runny Guts.** The Butcher immediately contracts the Bloody Flux. 46–50 **Famishing.** The Butcher is wracked by excruciating pangs of hunger. Within the next 2d10 Rounds, they must consume a pound of flesh or suffer the effects of Starvation as if they had gone 2 days without food. 51–55 **Rampant Ravenous Rage.** All creatures and Characters within 3d10 yards gain the *Hungry* Creature Trait. If a creature or Character within range already has the *Hungry* Creature Trait, it must make a **Challenging (+0) Cool** Test or immediately try to consume the nearest edible item or creature. 56–60 **Roiling Reflux.** The Butcher vurps up caustic gobbets of stomach acid. For the next 1d10 Rounds they must take a **Challenging (+0) Endurance** Test each Turn and suffer 1 Wound every time they fail the test. During this time they benefit from the *Vomit* Creature Trait. 61–65 **Flatulent Eruption.** The Butcher's gut churns and writhes, emitting a great cloud of magical by-product. Any Character within 20 yards of the Butcher must take a **Challenging (+0) Endurance** Test. Those who fail suffer from the *Nausea* symptom for the next 1d10 hours. 66–70 **Shattered Teeth.** The Butcher loses 1d10 teeth. 71–75 **Trapped Wind.** A painful build-up of gas causes crippling pain. The Butcher suffers from three *Poisoned* Conditions. These are removed in the normal way. When the last *Poisoned* Condition is removed, the gas is vented, with the same effect as the **Flatulent Eruption** result above. 76–80 **Displeasure of the Maw.** Iridescent light shines from the Butcher's mouth and eyes and they bellow in pain as their god shows his displeasure. The Butcher suffers a hit of 1d10 Damage to their Body Location. 81–85 **Corpomantic Maelstrom.** The Butcher reels and retches. For the next 1d10 Turns, the Butcher must take a **Difficult (-10) Endurance** Test. If the test is failed, they vomit copiously. Any Characters (friend or foe) within 5 Yards of the Butcher must succeed a **Hard (–20) Dodge** Test to avoid the vomit. Those who fail are hit with a Weapon Damage of the Butcher's Toughness Bonus +4 and must take a *Stunned* Condition. 86–90 **Maimed Tongue.** The Butcher bites off a chunk of their own tongue. They suffer a Wound and may not speak (and thus may not cast Gut Magic) for 1d10 days after the miscast. After this time, the wound heals, but the Butcher suffers –2 SL to Language Tests or any other tests involving speech. 91–95 **Gastromantic Ravaging.** The Butcher turns white, emitting a thin wail as their system is ravaged. The Butcher suffers a hit of 2d10 Damage to their Body Location. 96–100 **Jawbreaker.** The Butcher suffers the *Broken Jaw* Critical Wound: They gain 3 *Stunned* Conditions, must pass a **Challenging (+0) Endurance** Test or gain an *Unconscious* Condition, and suffer a **Broken Bone (Major)** injury. 101–115 **Suppurating Ulcers.** The Butcher drops to their knees, blood pouring from their mouth as the Great Maw eats away at them from the inside. The Butcher suffers a hit of 3d10 Damage to their Body Location. 116–120 **Thaumaphagic Catastrophe.** The Butcher spasms and squeals as their magic goes horribly awry before bursting apart in an explosion of stinking offal. The Butcher is killed. Any Characters (friend or foe) within 10 yards of the Butcher must succeed a **Hard (–20) Dodge** Test to avoid the explosion. Those who fail are hit with a Weapon Damage of the Butcher's Toughness Bonus +6 and must take a *Stunned* Condition. » — TT 09 l.288

---

## Slanns — Lustria 52, 53

**Source :** Lustria 52 l.21-31, Lustria 52 l.127-167, Lustria 52 l.171, Lustria 53 l.11, Lustria 53 l.13, Lustria 53 l.31

### Règle

#### Sorts › Ce qu'un Slann connaît

**Tous les sorts de Magie mineure et tous les sorts d'Arcane**, et en plus, au moins : (Lustria 52 l.19, Lustria 52 l.21)

| Génération | Magie des couleurs | Haute Magie |
|---|---|---|
| Cinquième | 8 à 20 | 2 |
| Quatrième | 16 à 32 | 4 |
| Troisième | 20 à 40 | 8 |
| Deuxième | 25 à 50 | 10 |
| Première | 30 et plus | 10 et plus |

(Lustria 52 l.21, Lustria 52 l.23, Lustria 52 l.25, Lustria 52 l.27, Lustria 52 l.29)

**Le MJ peut lui donner n'importe quel autre sort.** Ceux qu'un Slann refuse, comme la Magie noire, prennent une autre forme avec le même effet. (Lustria 52 l.31)

**Il lance la Haute Magie sans parler.** (Lustria 53 l.31)

**Divination et psychométrie** : il s'en sert comme d'une Compétence de base, tout en restant mage. (Lustria 52 l.127)

#### Sorts › Selon la génération

- **Deuxième et première** : un Test d'Incantation réussi est Critique sur un double, ou avec un 0 au dé des unités. En Lustrie, relance les Tests pour percevoir les Vents. (Lustria 52 l.103, Lustria 52 l.144)
- **De la quatrième à la première** : une Incantation Imparfaite Majeure devient Mineure, sauf en lançant par un autre. (Lustria 52 l.67, Lustria 52 l.146)

#### Au combat › Contemplation

**Quand personne ne lui parle, un Slann s'égare dans ses pensées.** Si la situation change autour de lui, Test de Perception : (Lustria 52 l.131)

- **D'ordinaire** : Complexe (−10). (Lustria 52 l.131)
- **Bruit fort, lumière vive** : un nouveau Test, Intermédiaire (+0). (Lustria 52 l.142)
- **Armes ou magie contre lui** : Facile (+40). (Lustria 52 l.142)
- **Prévenu par un autre Slann ou un prêtre Skink** : il s'éveille sans Test. (Lustria 52 l.142)

| DR | Le Slann est |
|---|---|
| +2 ou plus | Éveillé, sans pénalité |
| 0 à +1 | Distrait : Trait *Stupide* jusqu'à la fin de la rencontre |
| −0 à −3 | Dans la brume : 2 *Exténué*, et un Mouvement ou une Action, pas les deux |
| −4 ou moins | Absent : il ne perçoit rien et ne réagit pas |

(Lustria 52 l.137-140)

#### Au combat › Palanquin

**Dessus** : *Vol 16* et *Protection 8+*. Contre les tirs, couvert dur de dos et de côté, couvert léger de face. (Lustria 52 l.165, Lustria 52 l.167)

**Tombé au sol** : −3 DR en Focalisation et en Incantation. (Lustria 53 l.11)

#### Au combat › Téléportation d'urgence

**À 10 Blessures ou moins, ou sur une Blessure Critique avec fracture, déchirure musculaire ou pire**, il lance *Téléportation* gratuitement et aussitôt. Réussi, il part à la chambre des étoiles de la cité-temple la plus proche. (Lustria 52 l.148)

#### Au combat › Télépathie

**Son réseau** : les Slanns et les prêtres Skinks à sa Force Mentale en mètres. Si une ligne de la Toile géomantique passe à cette distance, il touche aussi tout Slann aussi proche d'une autre ligne. (Lustria 52 l.158)

**En Action ou en Mouvement**, un Test d'Intelligence Intermédiaire (+0) permet : (Lustria 52 l.160)

- **De parler** : l'équivalent de 5 minutes de discussion en un Tour. (Lustria 52 l.162)
- **De lancer un sort par un prêtre Skink**, avec les Caractéristiques, Compétences et Talents du Slann. Les Incantations Imparfaites frappent le Skink. (Lustria 52 l.163)

#### Au combat › Prêtre-relique

**L'esprit momifié d'un Slann de la première génération** : (Lustria 52 l.123, Lustria 52 l.152)

- **L'esprit** reste à son Bonus de Force Mentale en mètres du corps. Il lance jusqu'à 2 sorts par Tour s'il ne fait rien d'autre. Il pare, mais ne blesse pas. (Lustria 52 l.152, Lustria 52 l.154, Lustria 52 l.156)
- **Le corps** a autant de Blessures que l'esprit et reste *À Terre*. Il ne peut que diriger un palanquin. Détruit, il emporte l'esprit. (Lustria 52 l.152, Lustria 52 l.156)
- **Des Dégâts à l'un ou à l'autre** peuvent déclencher la téléportation d'urgence. (Lustria 52 l.152)

### Preuves

> « **Fifth Generation:** Most Slann of the Fifth Generation know all Petty Magic and all Arcane Magic not associated with a particular lore. They also know between 8 and 20 spells from any Colour Magic Lores of the GM's choice, and 2 High Magic spells. » — Lustria 52 l.21

> « **Fourth Generation:** All Petty Magic and all Arcane Magic not associated with a particular Lore. They also know between 16 and 32 spells from any Colour Magic Lores of the GM's choice, and 4 High Magic spells. » — Lustria 52 l.23

> « **Third Generation:** All Petty Magic and all Arcane Magic not associated with a particular Lore. They also know between 20 and 40 spells from any Colour Magic Lores of the GM's choice, and 8 High Magic spells. » — Lustria 52 l.25

> « **Second Generation:** All Petty Magic and all Arcane Magic not associated with a particular Lore. They also know between 25 and 50 spells from any Colour Magic Lores of the GM's choice, and 10 High Magic spells. » — Lustria 52 l.27

> « **First Generation:** All Petty Magic and all Arcane Magic not associated with a particular Lore. They also know at least 30 spells from any Colour Magic Lores of the GM's choice, and at least 10 High Magic spells. » — Lustria 52 l.29

> « Should the GM wish, a Slann may know any spell from any spell list. Whilst they would not be so reckless as to work Dark Magic in a direct way, and whilst the WAAAGH! Magics of Orcs and Goblins and the peculiar spells of the Skaven are inscrutable to the Slann, they could easily formulate spells that have equivalent effects, such as spells that summon elementals or dream spirits rather than Daemons and Undead creatures, or which conjure forth swarms of lizards rather than swarms of rats. » — Lustria 52 l.31

> « **Auger and Scryer:** GMs with access to **Altdorf: Crown of the Empire** or **Winds of Magic** may make use of the Psychometry and Augury rules in relation to the Slann. They are also capable of using the Psychometry Skill as if it were a Basic Skill and may ignore the usual prohibition on being both a magician and a Scryer. » — Lustria 52 l.127

> « **Contemplation:** Slann often appear distant and detached. They are not lacking in awareness, but their contemplations into distant events or future likelihoods often take priority over their appreciation of the here and now. » — Lustria 52 l.129

> « When a Slann is not being interacted with, they are likely to become lost in contemplation. Should circumstances in the vicinity of the Slann change, the Slann should make a **Difficult (–10) Perception** Test to see if they realise what is going on. » — Lustria 52 l.131

| SL | Result | Lustria 52 l.135 |
|---|---|---|
| +2 or More | Alive to the Moment. The Slann is alert and may react to happenings in their surroundings with no penalty. | Lustria 52 l.137 |
| 0 to +1 | Detached. The Slann is subject to distraction but has at least some appreciation of what is occurring in their vicinity. They suffer from the Stupid Creature Trait for the rest of the encounter, and then either become fully alert or drift back into meditation depending on the circumstances. | Lustria 52 l.138 |
| –0 to –3 | Thought Fog. The Slann is dimly aware of goings on around them. They suffer from two Fatigued Conditions. On their turn they can either Move or take an Action, but not both. | Lustria 52 l.139 |
| –4 or less | Lost in Thought. The Slann has no awareness of what is going on around them and does not react to actions taken by nearby characters. | Lustria 52 l.140 |

> « Unresponsive Slann may be forced to take their Perception Test again. If loud noises, bright lights, or other stimuli are used to alert the Slann, they may Test again with a **Challenging (+0) Perception** Test to see if they are stirred into awareness. If the Slann is assailed with weapons or magic, this becomes an **Easy (+40) Perception** Test. Also note that because of their Telepathy rule, a Slann who is alerted to dangers by another Slann or a Skink magic-user will become Alive to the Moment. » — Lustria 52 l.142

> « **Knack for Total Power:** These ancient Slann are gifted magicians who can summon overwhelming magical energies where lesser spellcasters might struggle. Such Slann count as scoring a Critical on their successful Casting Tests when rolling a double or when their roll includes a '0' on the units die. Whilst in Lustria, they may also reroll any Tests to perceive the Winds of Magic. » — Lustria 52 l.144

> « **Master of Magical Mishaps:** Experienced Slann rarely make mistakes when casting spells. If such a Slann suffers a Major Miscast, it becomes a Minor Miscast instead. This rule does not apply if the Slann is casting a spell through another spellcaster using their Telepathy rule. » — Lustria 52 l.146

> « **Emergency Teleportation:** Slann are routinely provided with protective amulets that transport them away from harm if they face the risk of injury and death. Whenever a Slann is reduced to 10 Wounds or less, or receives a Critical Wound resulting in broken bones, torn muscles, or worse, they can immediately take a free action to cast the Arcane Spell *Teleport* (**WFRP**, page 244). If the spell is cast successfully, the Slann is immediately transported to the star chamber within a pyramid-temple of the nearest temple-city (or a neighbouring temple-city if that star chamber is not safe). » — Lustria 52 l.148

> « It is plausible that a wizard of another species could adapt such amulets to their own use, but the vast energies of the Geomantic Web are involved in this teleportation, and only the Slann have been known to use them and survive the experience. » — Lustria 52 l.150

> « **Relic Priest:** Relic Priests are the mummified remains of truly ancient Slann. The profile given is for the spirit form of such priests, which must remain within Willpower Bonus yards of their bodies. The bodies possess the same number of Wounds as the spirits. Destroying the body will destroy the spirit with it. Damage to either the body or the spirit may trigger the Emergency Teleportation rule. The spirit may possess its body and use it to direct a palanquin, but other than this, the body itself may not move or take actions. » — Lustria 52 l.152

> « The spirit may cast a spell for either of its actions, meaning it may cast up to two spells per turn if it does not move or take other actions. » — Lustria 52 l.154

> « The body of the Relic Priest counts as having the *Prone* Condition at all times. The spirit may have some meagre ability to fight in melee, though this is just for the purpose of determining defence against attacks; it cannot inflict damage of its own. » — Lustria 52 l.156

> « **Telepathy:** The Slann are in constant contact with each other and their favoured servants via telepathic communication. A Slann may share their thoughts with others in their network, which is defined as those Slann and Skink Priests within Willpower Yards, and, provided that the Slann is within Willpower Yards of a flow of energy in the Geomantic Web, any other Slann within Willpower Yards of a similar flow of energy. » — Lustria 52 l.158

> « As their Action or Move, a Slann may concentrate on telepathic communication by passing a **Challenging (+0) Intelligence** Test. If this Test is passed, the Slann may perform one of the following Actions. » — Lustria 52 l.160

> « **Share Intelligence:** The Slann may ask questions of, and provide answers to, another within their network. This is not an exact process, as Slann are alien in their thinking and given to pondering tangential thoughts even when pressed. However, in a single Turn, a Slann could have the equivalent of a five minute conversation in this manner. » — Lustria 52 l.162

> « **Cast a Spell:** A Slann may seize the consciousness of a Skink Priest in their network for the purpose of casting a spell. The Slann may use their own Characteristics, Skills, and Talents when casting the spell. Any Miscasts are applied to the unfortunate Skink Priest. » — Lustria 52 l.163

> « **Palanquin:** On those occasions when Slann travel abroad, or accompany forces of Lizardmen, they sit atop stone palanquins that float above the earth thanks to ancient devices of forgotten design. These palanquins afford the following Creature Traits to the Slann: Fly 16, Ward 8+. » — Lustria 52 l.165

> « In addition, the palanquin means that the Slann benefits from hard cover from missile fire originating from behind or to either side of the Slann, and soft cover from missile fire originating from in front of the Slann. » — Lustria 52 l.167

> « High Magic is fuelled by a combination of the Winds of Magic, called *Quaysh*. *Quaysh* can be accessed by those who have learned to channel it wherever the other winds blow. A benefit of *Quaysh* is that in areas were a particular wind blows weakly High Magic may still be worked, though a drawback is that it is no easier to work in an area where a Wind blows strong. If several Winds are impaired in a particular area the GM may impose a -1 SL or -2 SL penalty to Channelling Tests using *Quaysh* depending on the number of Winds impaired, and the severity of the impairment. Equivalent bonuses may be granted where several Winds blow strongly. » — Lustria 52 l.171

> « The most powerful Slann spells and meditative techniques rely upon the Geomantic Web. The corpulent Mage-Priests therefore remain ensconced in their Star Chambers most of the time. When they must venture outdoors, Slann usually travel parallel to lines of power and take precautions not to touch the earth (tainted since the Coming of Chaos). Should a Slann fall from their floating palanquin for any reason, their magic is greatly diminished on the ground (-3 SL to Channelling and Casting Tests). » — Lustria 53 l.11

> « High Magic spells used by Slann and Elves are essentially the same, though each species uses different arcane and divine foci to cast them. The Slann also know unique High Magic spells that are unavailable to Elves. Slann Mage-Priests have learned how to telepathically share spells with each other by 'trading' the mental space occupied by High Magic for a spell from another Lore. This means that Slann NPCs with time to meditate could potentially know any spell that your game requires. » — Lustria 53 l.13

> « Slann are capable of casting High Magic spells without speaking, instead using their Language (Magick) Skill telepathically. Physical gestures are minimal, often just the slightest movement of a finger, though some Slann do wave their spindly arms when channelling great quantities of magic. Elves cast High Magic spells with the usual verbal requirements. » — Lustria 53 l.31
## Petits prodiges — ADE3 79 à 87

**Source :** ADE3 79 l.7-15, ADE3 80 l.7-15, ADE3 81 l.7-15, ADE3 82 l.7-15, ADE3 83 l.7-15, ADE3 84 l.7-15, ADE3 85 l.7-15, ADE3 86 l.7-15, ADE3 87 l.7-15

### Règle

#### Petits prodiges › Apprendre et utiliser

**Des effets rapides, payés avec les DR que tu as accumulés en focalisant**, au lieu de les garder pour un sort. (ADE3 79 l.7)

- **Tu en apprends gratuitement un par Domaine** avec ton premier sort, un deuxième au troisième sort, un troisième au sixième. Aucun cours officiel ne les enseigne. (ADE3 79 l.13, ADE3 79 l.15)
- **Un seul par Round**, sans Action sauf mention contraire. (ADE3 79 l.9)
- **En dépenser au moins 1 DR** t'évite de perdre le DR qu'un Round sans focaliser coûte d'ordinaire. (ADE3 79 l.7)

**Sauf mention contraire, l'effet dure jusqu'à ton prochain Tour.** BFM est ton Bonus de Force Mentale. (ADE3 80 l.7, ADE3 84 l.7)

#### Petits prodiges › Bête

- **Visage sauvage, 1 DR** : *Peur 1*. (ADE3 80 l.7)
- **Griffes de Ghur, 1 DR ou plus, au plus ton BFM** : autant de Dégâts en plus à mains nues, même décidé après le jet. (ADE3 80 l.11)
- **Cuir épais, 3 DR** : +1 PA là où tu portes du cuir. (ADE3 80 l.15)

#### Petits prodiges › Mort

- **Yeux de la mort, 1 DR** : le MJ te dit à peu près combien de Blessures il reste à une créature en vue. (ADE3 81 l.7)
- **Murmures funestes, 2 DR** : tu apprends la *Destinée* d'une créature que tu as blessée depuis BFM minutes au plus. (ADE3 81 l.11)
- **Visage de la tombe, 3 DR** : pour ce Round, tu ne respires plus et tu ignores *Exténué*, *Empoisonné* et la maladie. Les *Morts-vivants* t'ignorent, sauf si tu les attaques ou s'ils sont assez malins. (ADE3 81 l.15)

#### Petits prodiges › Feu

- **Attiser, 1 DR** : un feu ordinaire en vue, à ta Force Mentale en mètres, grandit d'un cran. Le MJ peut mettre *En Flammes* ceux qui sont tout près. (ADE3 82 l.7)
- **Embraser, 2 DR** : ton coup de Corps à corps met la cible *En Flammes*. (ADE3 82 l.11)
- **Cri ardent, 3 DR** : un allié qui t'entend perd un *Brisé*. (ADE3 82 l.15)

#### Petits prodiges › Cieux

- **Vision du coup, 1 DR** : +1 DR pour esquiver ou parer une attaque. (ADE3 83 l.7)
- **Lame crépitante, 1 DR ou plus, au plus ton BFM** : autant de Dégâts en plus avec une arme en métal, même décidé après le jet. (ADE3 83 l.11)
- **Vision propice, 3 DR** : un allié qui t'entend gagne +2 DR à un Test de son prochain Tour. (ADE3 83 l.15)

#### Petits prodiges › Métal

- **Renfort, 1 DR** : +1 PA là où tu portes du métal. (ADE3 84 l.7)
- **Cœur de fer, 2 DR** : quand tu reçois une Blessure Critique, l'ennemi lance deux fois et garde la moins grave. (ADE3 84 l.11)
- **Lame de vif-argent, 3 DR** : ce Round, ton arme en métal ignore les PA de métal, et les ajoute à ses Dégâts. (ADE3 84 l.15)

#### Petits prodiges › Vie

- **Étancher, 1 DR** : enlève tous tes *Exténué* et *Hémorragique*. (ADE3 85 l.7)
- **Vigueur, 2 DR et une Action** : touche quelqu'un. Il a +1 DR aux Tests de Force ou d'Endurance, et résiste d'office à la maladie et au poison. (ADE3 85 l.11)
- **Régénérer, 3 DR au début de ton Tour** : Trait *Régénération* jusqu'au Round suivant. (ADE3 85 l.15)

#### Petits prodiges › Lumière

- **Yeux brillants, 1 DR** : tu vois dans le noir, et *Aveuglé* ne compte plus tant que l'effet dure. (ADE3 86 l.7)
- **Lumière qui purge, 2 DR** : ton arme ou une munition. Qui est touché fait un Test de Résistance Intermédiaire (+0), ou devient *Aveuglé*. Un *Démoniaque* prend 3 Dégâts de plus. (ADE3 86 l.11)
- **Perfection de soi, 3 DR** : ignore tes maladies, poisons, Blessures Critiques et mutations. Un membre coupé revient, en pure lumière. (ADE3 86 l.15)

#### Petits prodiges › Ombres

- **Touche d'Ulgu, 1 DR** : ajoute jusqu'à ton BFM en DR à tes Tests de Discrétion de ce Round, après le jet. (ADE3 87 l.7)
- **Pas ton affaire, 2 DR** : un ennemi qui peut viser quelqu'un d'autre le vise à ta place. (ADE3 87 l.11)
- **Ombre qui passe, 3 DR** : rien ne te retient, ni liens, ni prise, ni terrain difficile. Tu te glisses entre des barreaux. (ADE3 87 l.15)

### Preuves

> « In addition to using channelled power to cast difficult or particularly spectacular spells, practised wizards can carefully shape small motes of this power to achieve minor though not insignificant effects. With power gathered from Channelling, a spellcaster with the appropriate *Lore* Talent may learn to use any of the Cants listed below. If they expend at least 1 SL of gathered power using a Cant, they do not lose the SL they normally would for spending a Round without Channelling. » — ADE3 79 l.7

> « These effects are varied, and in most cases do not require an Action to make use of except where explicitly stated. Even if a Cant does not require an Action, a magic-user may make use of no more than one each Round. » — ADE3 79 l.9

> « Cants are taught only informally, and are often discovered and rediscovered in parallel with learning more codified techniques. A Character may learn one Cant for free when they learn their first spell of that Lore. » — ADE3 79 l.13

> « They master a second Cant when they learn their third spell, and a third Cant when they learn their sixth spell. For example, as soon as they learn any one spell from the Lore of Beasts, a Character may choose a Cant such as *Faces of the Wild* (below) and may use that effect as they wish. On learning a third spell of the Lore of Beasts, a Character could learn either *Talons of Ghur* or *Thick Hide*. » — ADE3 79 l.15

> « By expending 1 SL of gathered power, you sprout fangs, fur, claws, or other intimidating features. You gain the *Fear (1)*  Creature Trait until your next turn. » — ADE3 80 l.7

> « You may expend a number of SL of gathered power, up to a maximum of your Willpower Bonus, to add +1 Damage for each to any unarmed attack you make until your next turn. You may decide to apply this effect after you have made your **Melee** Test, but before the GM has described the results. » — ADE3 80 l.11

> « By expending 3 SL of gathered power, you reinforce leather armour you are wearing. Add 1 AP to any hit location protected by leather armour until your next turn. » — ADE3 80 l.15

> « By expending 1 SL of gathered power, you are granted a vision of another creature's death. You may ask how close a creature you can see is to death. The GM must describe, in relative terms, how many Wounds that creature has remaining. » — ADE3 81 l.7

> « By expending 2 SL of gathered power, you can learn the Dooming of any creature you inflicted at least 1 Wound on during the previous Willpower Bonus minutes. » — ADE3 81 l.11

> « By expending 3 SL of gathered power, you can take on the aspect of the grave. For this round, you no longer need to breathe, and can ignore the effects of *Fatigued*, disease, and *Poisoned*. Creatures with the *Undead* Trait will ignore you unless you attack them directly, or if they are intelligent enough to see through your ruse. » — ADE3 81 l.15

> « By expending 1 SL of gathered power, any non-magical fire you can see within Willpower yards grows in intensity. A candle flame burns as violently as a torch, a torch as brightly as a campfire, and so on. This both increases the illumination provided, and may cause nearby creatures to gain an *Ablaze* Condition if the GM rules they were standing close enough to be caught in the enlarged fire. » — ADE3 82 l.7

> « Any time you strike an opponent with a Melee attack, you may expend 2 SL of gathered power to inflict one *Ablaze* Condition upon them. » — ADE3 82 l.11

> « By shouting your encouragement and expending 3 SL of gathered power, one ally who can hear your voice loses one *Broken* Condition. » — ADE3 82 l.15

> « You may expend 1 SL of gathered power to gain +1 SL on any Dodge or Melee Test you make to avoid or parry an attack. » — ADE3 83 l.7

> « You may expend a number of SL of gathered power, up to a maximum of your Willpower Bonus, to add +1 Damage for each to any Melee attack you make with a metal weapon. You may decide to apply this effect after you have made your Melee Test, but before the GM has described the results. » — ADE3 83 l.11

> « By expending 3 SL of gathered power, you peer into what is to come and shout a warning or advice to an ally who can hear your voice. They receive a +2 SL bonus to use on any one Test during their next turn. You may not use this cant on yourself. » — ADE3 83 l.15

> « By expending 1 SL of gathered power, you strengthen metal armour you are wearing. Add 1 AP to any hit location protected by metal armour until your next turn. » — ADE3 84 l.7

> « In response to receiving a Critical Wound, you may choose to expend 2 SL of gathered power. The struck location toughens unnaturally, resisting a potentially mortal blow. Your attacker must roll twice on the appropriate Critical Wound chart, choosing the least harmful result. » — ADE3 84 l.11

> « By expending 3 SL of gathered power, one metal weapon you are holding begins to flow like water. Melee attacks you make this Round count as spells of Chamon and enjoy the benefits listed for spells of the Lore of Metal described on **WFRP**  page 249 — ignoring the AP of metal armour, and inflicting additional Damage equal to the AP of metal armour worn on that Hit Location. » — ADE3 84 l.15

> « By expending 1 SL of gathered power, you remove all *Fatigued*  and *Bleeding* Conditions from yourself. » — ADE3 85 l.7

> « As an Action, you may expend 2 SL of gathered power and touch another creature. Until your next turn, that creature gains +1 SL to all Tests involving their Strength or Toughness, and automatically passes any Test to resist the effects of disease or poison. » — ADE3 85 l.11

> « At the start of your turn, you may expend 3 SL of gathered power to immediately gain the *Regenerate* Creature Trait (**WFRP** page 341) until the start of the next Round. » — ADE3 85 l.15

> « By expending 1 SL of gathered power, your eyes begin to give off a faint light. You gain the Dark Vision Creature Trait until the beginning of your next turn. Additionally, you become immune to the *Blinded* Condition while the effect persists. Blinded Conditions you already have are ignored for the duration of this effect but return once it ends. » — ADE3 86 l.7

> « By expending 2 SL of gathered power, a melee weapon you are holding or a single piece of ammunition begins to glow with furious light. Until your next turn, targets struck by a weapon or piece of ammunition under the effects of this Cant must make a **Challenging (+0) Endurance** Test or gain a *Blinded* Condition. If the target has the *Daemonic* Trait, they take an additional +3 Damage from the attack as well. » — ADE3 86 l.11

> « By expending 3 SL of gathered power, you are engulfed in a cleansing light. Until your next turn, you may ignore the effects of any Diseases, Poisons, Critical Wounds, or Mutations that afflict you. Even severed limbs are temporarily replaced by airy constructions of pure *Hysh*. » — ADE3 86 l.15

> « By expending 1 SL of gathered power, you cloak yourself in raw *Ulgu*. You may add a number of SL up to your Willpower Bonus to any Stealth Tests you make this Round, adding them after the dice have been rolled but before the GM has described the result. » — ADE3 87 l.7

> « By expending 2 SL of gathered power you become less of a threat in the eyes of others. If there is at least one other viable target which a hostile enemy can attack on their next turn, they will attack that target instead. » — ADE3 87 l.11

> « By expending 3 SL of gathered power, you become impossible to restrain. You may slip free of any existing bonds, and all attempts to grab, hold, or otherwise prevent your movement fail. You may pass through difficult terrain without hindrance, and your almost insubstantial form may even slip past barred windows and through other tight spaces. » — ADE3 87 l.15

---

## Sorcellerie des campagnes — RM 48, ADE3 56

**Source :** RM 48 l.5-7, ADE3 56 l.9-13

### Règle

#### Sorcier de village › Les herbes du sorcier de village

**Un sort de sorcellerie de village ne part jamais sans son ingrédient.** (RM 48 l.5)

- **En cueillir** : un Test réussi de Savoir (Plantes), comme pour chercher des herbes, en donne 1 et 1 de plus par DR. (RM 48 l.7)
- **En acheter** : 5 sous pièce. (RM 48 l.7)

#### Sorcier de village › Autres façons d'être sorcier de village

**Guérisseur de bêtes** : dans ta Carrière, remplace : (ADE3 56 l.9)

| À la place de | Prends |
|---|---|
| Savoir (Plantes) | Soin aux animaux |
| Métier (Herboriste) | Dressage |
| Métier (Charmes) | Emprise sur les animaux |

(ADE3 56 l.9)

**Et deux Talents** : *Dur à cuire* à la place de *Travailleur qualifié*, *Robuste* à la place de *Maître artisan (Herboriste)*. (ADE3 56 l.9)

**Au premier niveau de Carrière**, ajoute Signes secrets et Langue (Belthani). Un sorcier de passage repère ainsi les autres, et se fait prévenir des dangers. (ADE3 56 l.11)

### Preuves

> « The Hedgefolk believe their Lore is a gift from the Gods, referring to their spellcasters as the Blessed Few. Due to their ancient traditions and ingrained belief, their spells cannot be cast without ingredients, which are an integral part of their spellcasting process. » — RM 48 l.5

> « Fortunately, the ingredients they use are easily found on the fringes of settlements and are usually herbs or plants. You receive 1 + SL ingredients on a successful foraging roll, using Lore (Herbalism), as described under Gathering Food and Herbs on page 127, or you can buy them for 5 brass pennies. » — RM 48 l.7

> « The Hedge Witch Career emphasises herbalism. You could also consider a Hedge Witch to be an animal doctor. Players who want to demonstrate this can swap Lore (Herbs) for Animal Care, Trade (Herbalist) for Animal Training, Trade (Charms) for Charm Animal, *Craftsman* for *Hardy*, and *Master Craftsman (Herbalist)* for *Robust*. » — ADE3 56 l.9

> « A first tier Hedge Witch should have Secret Signs (Hedge Witch) and Language (Belthani) along with other Skills. This enables a travelling hedge witch to spot local ones and vice versa, impart warnings of dangers, and share information such as where useful herbs grow and where dangers might lurk. » — ADE3 56 l.11

> « Other Hedgefolk are expert craftsmen, able to fashion elaborate charms and talismans for various purposes. Lastly, the relatively unknown hedge walkers are masters of the spirit world, known for their ability to 'walk the hedge', the boundary between the physical and the immaterial. » — ADE3 56 l.13

---

## Prêtres-mages des Hauts Elfes — HEPG 44 à 47

**Source :** HEPG 44 l.11, HEPG 45 l.69-77, HEPG 46 l.63-73, HEPG 46 l.83, HEPG 47 l.61-75

### Règle

#### Lancer › Ce qui les distingue

**Un prêtre haut elfe est un mage** : il se sert des Vents de Magie. Sa Carrière commence au niveau 3. On y entre depuis Mage, ou une Carrière proche de son dieu. (HEPG 44 l.11)

**Le sacrifice** paie certaines Surincantations : (HEPG 45 l.55, HEPG 46 l.63, HEPG 47 l.61)

- **Vaul, la forge** : un objet de ta main, qui brûle et vaut au moins 2 CO, détruit avant de focaliser. Il compte 1d10 heures. Tes yeux comptent pour toujours, et certains sorts n'acceptent qu'eux. (HEPG 45 l.55)
- **Mathlann, la mer** : des *Exténué* et des Blessures, tout de suite. (HEPG 46 l.63)
- **Hoeth, le savoir** : un Test étendu de Recherche, réussi dans la semaine qui précède. Plus vieux, il faut un Test de Recherche Très Difficile (−30) sur place. Raté, pas de Surincantation avant un nouveau sacrifice. +2 DR dans une bonne bibliothèque, +5 DR à la Tour Blanche. (HEPG 47 l.61, HEPG 47 l.63, HEPG 47 l.65)

**Un prêtre de Mathlann à bord**, dont le *Yenlui* n'est pas sombre, ajoute 5 et 1d10 à l'humeur de Manann. (HEPG 46 l.83)

#### Lancer › Méditer

**20 minutes au calme, puis un Test de Prière Intermédiaire (+0).** Réussi, les effets de tous tes niveaux du Talent durent 1d10 heures, et 1d10 de plus par DR. (HEPG 45 l.69, HEPG 46 l.69, HEPG 47 l.71)

| Dieu | Niveau 1 | Niveau 2 | Niveau 3 |
|---|---|---|---|
| **Vaul** | *Insensible à la douleur*, sans État dû à la douleur | Tu vois les formes sans tes yeux. Plus d'*Aveuglé* | La Détermination efface la gêne d'une Blessure Critique sur un Test étendu |
| **Mathlann** | Rien n'interrompt ta Focalisation | *Exténué* part deux fois plus vite et ne gêne plus ta magie | 1 de plus ou de moins à chaque dé de météo |
| **Hoeth** | Aucune Corruption due à tes sorts | +1 DR en Recherche | Plus de malus dû au *Yenlui* |

(HEPG 45 l.71-73, HEPG 46 l.71-73, HEPG 47 l.73-75)

**Vers la lumière** : médite une heure par jour, puis Test de Prière Accessible (+20). Réussi, ton *Yenlui* se tourne vers la lumière. (HEPG 45 l.77)

### Preuves

> « The High Elves' pantheonic worship blurs the line between what Humans would consider priests and mages. All High Elven spellcasters use the Winds of Magic as well as seeking inspiration from their gods. Humans often consider the Elven priests covered in this chapter to be wizards, and in a sense, they are not wrong to do so. Elven Priest Careers are Advanced Careers that only cover levels 3–5, and they can only be entered from the Mage Career or a handful of Careers related to their respective gods. » — HEPG 44 l.11

> « This meditative technique enables an Elf spellcaster to endure physical suffering and even allows them to see after they have been permanently blinded. To make use of this Talent, you must spend no less than twenty minutes in quiet contemplation before making a **Challenging (+0) Pray** Test. If you pass, you gain the following benefits for 1d10 + SLd10 hours. » — HEPG 45 l.69

> « **1 level:** You gain the *Painless* Creature Trait and do not receive Conditions caused by pain. » — HEPG 45 l.71

> « **2 levels:** You gain divine sight. You can see the shapes of objects or creatures in your mind's eye, but not colours, facial expressions, or fine details, save in crafted objects. You make Trade (Smith) Tests without penalty for blindness, and you are immune to the *Blinded* Condition, even from magical or divine sources. » — HEPG 45 l.72

> « **3 levels:** You can use Resolve to ignore Critical Wound penalties on Extended Tests (such as *Crafting* Endeavours). » — HEPG 45 l.73

> « You have learned the basic divine meditation techniques for better achieving a State of Yenlui (Light). Each day during which you meditate for at least an hour and then make an **Average (+20) Pray** Test. If the Test is successful you can adjust your Yenlui State to *Yenlui (Light)*. » — HEPG 45 l.77

> « When performing certain spells of Vaul, you must make a sacrifice to benefit from certain Overcasting options. Blindness counts as a permanent sacrifice, so if you are already blind, you may access the Overcasting options but you may not do so until you are blind. You may also sacrifice crafted items to Vaul. These are flammable objects of a minimum 2 GC value that you destroy before commencing Channelling. The sacrifice of an object will count towards the stipulation for 1d10 hours. After this time, if you wish to Overcast the spell, you must sacrifice another object. » — HEPG 45 l.55

> « When performing certain High Elf Sea Magic spells, you must make a sacrifice to benefit from certain Overcasting options. Sacrifices are paid immediately when the spell is cast, in the form of gaining *Fatigued* Conditions and Wounds as your breath joins the storm. » — HEPG 46 l.63

> « This meditative technique improves the focus and resilience of an Elf spellcaster, and those who fully master it can influence the weather. To make use of this Talent, you must spend no less than twenty minutes in quiet contemplation before making a **Challenging (+0) Pray**  Test. If you pass, you gain the following benefits for 1d10 + SLd10 hours. » — HEPG 46 l.69

> « **1 level:** You are immune to any distractions that would normally interrupt Channelling. » — HEPG 46 l.71

> « **2 levels:** You recover *Fatigued* Conditions in half the normal time that has been decided by the GM (**WFRP**, page 169). In addition, you can ignore penalties to Channelling and Casting Tests from *Fatigued* Conditions. » — HEPG 46 l.72

> « **3 levels:** When rolling on a Weather table (see **Sea of Claws**, page 106 or **Deft Steps Light Fingers**, page 114), you may add or subtract 1 from all die rolls. » — HEPG 46 l.73

> « While aboard a ship, Storm Weavers add +5 + 1d10 to Manann's Mood (see **Sea of Claws**, page 130) while their Yenlui State is Light or Balanced. » — HEPG 46 l.83

> « When performing certain spells of Hoeth, you must make a sacrifice to benefit from certain Overcasting options. Sacrifices come in the form of the deep research and contemplation that it takes to fully comprehend the mysteries of Hoeth. To benefit from the Overcasting options for these spells, you must first pass an Extended Research Test. This Research Test must be made at some point during the week leading up to the spell being performed. If you pass the required Research Test but wait longer than a week before casting the spell, you may make a Very Hard (–30) Research Test on the spot to see if you recall the required information and techniques. » — HEPG 47 l.61

> « If you pass the Test, you may access the Overcasting options. If you fail, you may not access the Overcasting options until you make the required sacrifice again. » — HEPG 47 l.63

> « Extended Research Tests made in a well-stocked spellcaster's library benefit from +2 SL. Those made with access to the libraries at the White Tower of Hoeth benefit from +5 SL. » — HEPG 47 l.65

> « Hoeth's meditative techniques are used by Elf spellcasters to shield their minds from corruption and insanity. To make use of this Talent, you must spend no less than twenty minutes in quiet contemplation before making a **Challenging (+0) Pray** Test. if you pass, you gain the following benefits for 1d10 + SLd10 hours. » — HEPG 47 l.71

> « **1 level:** You are immune to any Corruption points that result from spellcasting. » — HEPG 47 l.73

> « **2 levels:** You can add +1 SL to any Research Tests you make. » — HEPG 47 l.74

> « **3 levels:** You are exempt from the negative modifiers that result from Yenlui States (see page 47). » — HEPG 47 l.75

---

## Focaliser du Dhar et lieux du Chaos — EDOC 085-106

**Source :** EDOC 098 l.46-53, EDOC 099 l.5, EDOC 100 l.5, EDOC 100 l.7, EDOC 101 l.5, EDOC 101 l.9-13

### Règle

#### Focaliser du Dhar › Où le trouver

**À côté d'une source, +1 à +3 DR** à tous les Tests de Focalisation (Dhar). Le MJ choisit selon sa puissance. (EDOC 098 l.46)

- **De la malepierre.** (EDOC 098 l.48)
- **Un sort** de Magie noire, des Skavens ou du Chaos. (EDOC 098 l.49)
- **Un lieu sacré du Chaos** : temple, monolithe ou autre. (EDOC 098 l.50)
- **Une pierre gardienne brisée**, ou la pierre d'une harde d'hommes-bêtes. (EDOC 098 l.51)
- **Une créature ou un artefact** imprégné de *Dhar*. (EDOC 098 l.52)
- **Un repaire** de Skavens, de nécromancien ou de vampire. (EDOC 098 l.53)

#### Focaliser du Dhar › Lancer un sort avec

- **Plus fort** : une Surincantation à chaque DR au-dessus du NI, au lieu de tous les 2 DR. (EDOC 100 l.5) <!-- 4e -->
- **Un double** en Focalisation ou en Langue (Magick) : une Influence corruptrice mineure de plus. (EDOC 100 l.5)
- **Un 8 au dé**, comme 08, 18 ou 82 : tous les vivants à moins de ta Force Mentale en mètres subissent une Influence corruptrice mineure et la même Incantation imparfaite mineure. (EDOC 100 l.7)
- **Un 88** : la Corruption et l'Incantation imparfaite deviennent majeures. (EDOC 100 l.7)
- **Pris, tu finis au bûcher.** (EDOC 099 l.5)

#### Les lieux du Chaos › Le chiffre du dieu

**Dans un temple, près d'un démon, sous un sort ou pendant un rituel du Chaos**, un dé qui montre le chiffre du dieu l'attire. (EDOC 101 l.5)

| Chez Tzeentch | En Incantation ou en Focalisation |
|---|---|
| Un 9, comme 09, 29 ou 92 | Une Incantation imparfaite mineure, et *Empreint de Magie* jusqu'à ton prochain tour |
| Un 99 | Une Incantation imparfaite majeure, et une Horreur rose apparaît à 1d10 mètres |

(EDOC 101 l.13)

***Empreint de Magie*** : tout sort lancé à moins de ton Bonus de Force Mentale en mètres gagne +1 DR, une seule fois même si vous êtes plusieurs à l'avoir. (EDOC 101 l.9, EDOC 101 l.11)

### Preuves

> « Voici une brève liste d'exemples de sources de *Dhar*, qui offrent généralement un Bonus de +1 à +3 DR (déterminé par le MJ) à tous les Tests de **Focalisation (***Dhar***)** à proximité, selon la puissance de la source. » — EDOC 098 l.46

Malepierre : `EDOC 098 l.48`.

> « Sort de Magie noire, skaven ou Chaos » — EDOC 098 l.49

> « Temple, monolithe ou site sacré du Chaos » — EDOC 098 l.50

> « Pierre gardienne brisée (ou pierre des hardes des hommes bêtes) » — EDOC 098 l.51

> « Créatures ou artefacts imprégnés de *Dhar* » — EDOC 098 l.52

> « Repaire de skavens, de nécromancien ou de vampire » — EDOC 098 l.53

> « Certains sorciers méprisent les enseignements limités des Collèges de Magie. Au lieu d'utiliser un seul des Vents de Magie pour alimenter leurs Sorts, ils canalisent sauvagement tous les Vents de Magie disponibles en même temps, les fusionnant en des flux d'énergie corrosive extrêmement puissants et dangereux connus sous le nom de *Dhar*, également appelé Magie noire ou Vent noir de la Magie. Canaliser *Dhar* confère un pouvoir brut extraordinaire, mais si incroyablement dangereux, qu'utiliser son pouvoir est considéré comme hérétique, comme si cela revenait à traiter avec les Puissances de la Ruine. Les personnes reconnues coupables de cet usage sont systématiquement condamnées à la mort par le feu. » — EDOC 099 l.5

> « Lorsque vous lancez des Sorts avec *Dhar*, des Surincantations se produisent pour chaque +1 DR obtenu au-dessus du Niveau d'Incantation du Sort, et non pour chaque +2 DR. Cependant, un double sur les Tests de **Focalisation** ou de **Langage (Magick)** associés compte également comme une Influence corruptrice mineure lorsque les énergies nauséabondes traversent le corps du lanceur de sorts. » — EDOC 100 l.5

> « De plus, tout résultat de Test de **Focalisation** ou de **Langue (Magick)** contenant un 8 (comme 08, 18, 81 ou 82), symbolisant donc l'Étoile à huit branches du Chaos, est particulièrement néfaste. La Magie noire se déchaîne et échappe alors massivement au contrôle du lanceur de sorts. Tous les êtres vivants qui se trouvent à une distance de Force Mentale en mètres subissent une Influence corruptrice mineure et une Incantation imparfaite mineure ; un résultat unique s'applique à tous ceux qui se trouvent dans la zone affectée. Si un 88 est obtenu, l'effet passe à une Influence corruptrice majeure et une Incantation imparfaite majeure. » — EDOC 100 l.7

> « Dans les zones où l'influence des dieux du Chaos est forte, comme, par exemple, dans leurs temples, où leurs démons se manifestent, où leurs sorts font effet, où les cultistes exécutent des rituels en leur honneur, le pouvoir des Puissances de la Ruine peut se manifester. Chaque fois qu'un Test réalisé dans de tels endroits fournit comme résultat le nombre sacré du dieu en question, la marée de la corruption monte et cette divinité du Chaos se rapproche. » — EDOC 101 l.5

> « **Empreint de Magie** Max : 1 » — EDOC 101 l.9

> « Tous les Sorts lancés à votre Bonus de Force Mentale en mètres autour de vous gagnent +1 DR au lancé. Ce Bonus ne peut être appliqué qu'une fois par lancement, quel que soit le nombre de Personnages à proximité possédant ce Talent. » — EDOC 101 l.11

> « Si vous obtenez un 9 à un Test d'**Incantation** ou de **Focalisation** effectué dans une zone influencée par Tzeentch (comme 09, 19, 29, 90, 92, etc), vous subissez : 1 Incantation imparfaite mineure, et vous gagnez le Talent Empreint de Magie jusqu'au début de votre prochain tour. Si vous obtenez 99, vous subissez une Incantation imparfaite majeure et une Horreur rose de Tzeentch se manifeste à 1d10 mètres de votre position (voir page 85). » — EDOC 101 l.13
