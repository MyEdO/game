# Design #5064 et #5212 : le lieu unique du noyau, et l'offre commune aux services et aux Activités

Ticket: #5064, #5212

#5064 porte le lieu possédé, bâti et développé, #5212 le tenant et les factions d'un lieu ; ils se conçoivent
ensemble, comme ces deux tickets le demandent. Voisins : #4277 (établissements, design jugé, lots A à C fusionnés), #5468 (prix sur
l'action d'une entité, premier lot de l'offre).

**Statut.** Design v3 mesuré sur `origin/main` à `3257177c50`, le 2026-12-01. Évaluation d'ingénierie, révisable :
aucune règle de jeu n'est inventée, les valeurs du hameau sont des valeurs d'adaptation du roguelite (#4947).

**Jugement.** Un juge neuf (fiche `.claude/agents/juge.md`, lecture seule), deux rondes :

- ronde 1, sur la v1 (le lieu seul) : CORRIGER, six points bloquants (B1 à B6) et quinze à corriger (C1 à C15),
  marqués **[Bn]** et **[Cn]** dans le texte ;
- ronde 2, sur la v2 : **les §§ 1 à 6 (le lieu) : ACCEPTER AVEC CORRECTIONS**. Le juge confirme chaque correction
  de la ronde 1 ; ses reliquats N9 à N11 s'intègrent sans nouveau jugement, et L1, L2 et L3 peuvent s'ouvrir.
  **Le § 7 (l'offre), neuf en v2 : CORRIGER**, quatre points bloquants (N1 à N4) qui changent la forme de l'offre.
  La v3 les intègre (marqués **[Nn]**) ; le § 7 n'est pas rejugé ici, les deux rondes étant faites. Son jugement est
  le premier geste de l'offre (O0, § 7.6), avant O2.

## Qualification

- **But réel**. laurent, 2026-12-01, fil des soins du roguelite :
  - « l ensemble des systèmes vivent ensemble en harmonie et non séparément et chacun pour sa geule » ;
  - « il faut garder en tête tout les systèmes pour avoir quelque chose d harmonieux et le hameaux du roguelite
    sera un exemple d implémentation » ;
  - « je me demande à quel granularité on joue maintenant » ;
  - « Au final entre les services et les activités, on commence à voir un pont commun qui se rapproche non ? »
- **Livrable** : ce design, jugé, puis les tickets d'implémentation ouverts avec leurs dépendances (DoD de #5064
  et de #5212). Pas de code avant la validation.
- **Critère de fini** : chaque système de lieu et chaque chose qui s'offre (§ 1, § 7.2) a sa place dans une seule
  forme ; chaque cas dit ce qu'il en devient (§ 4, § 7).
- **Ce qui ne change pas** :
  - les lots fusionnés de #4277 (qualité à trois niveaux, établissement identifié, offres de repos, accès, taille
    unique) ;
  - le design jugé de #5199 (compagnies), sauf l'amendement A1 (§ 3.4) ;
  - la monnaie par héros (`user-arbitrage-bourse-personnelle-trapping`), aucun inventaire de groupe (`AGENTS.md`) ;
  - aucune migration de save (`user-arbitrage-saves-reset-pas-migration`) ;
  - une donnée d'auteur ne désigne un héros que par emplacement (`user-arbitrage-editeur-heros-par-emplacement`) ;
  - le noyau ne prend que des formes génériques (`user-doctrine-noyau-generique-besoins-des-projets`) ;
  - la règle de chantier de #5197 : une capacité migre tous ses consommateurs dans son chantier ;
  - « La majorité des choses doivent être data driven et/ou passer par un flow » (laurent, 2026-12-01).
- **Irréversible** : rien.

## 1. Inventaire (mesuré)

### 1.1 Le code

| Notion | Porteurs aujourd'hui |
|---|---|
| Lieu | `MapPlace` (`src/noyau/worldMap.ts:62`) ; `SceneDuLieu`, copie d'une scène pour la réserve d'une compagnie (`src/noyau/etat.ts:471-489`, #5302) ; les lieux du roguelite, des scènes sans carte (`grisefosse-auberge`, `grisefosse-hospice`) |
| Désignation d'un lieu **[B1]** | `EtatDeJeu.lieu` (`etat.ts:871`) ; `PossessionLocation { kind: 'au-lieu'; placeId }` (`src/engine/possession.ts:24-27`), lue par `carriersColocated` (`src/engine/cargo.ts:252`) et `possessionsFlow.ts:163`, `:220` ; l'Effet `openPort { placeId }` (`src/data/schemas/defs-scenes/effets.ts:279`) ; `ActivityDef.where` (`src/data/schemas/defs/activities.ts:162`) ; `commissions[].placeId` (`etat.ts:402`) ; `TradeRumour.placeId` |
| Position | `lieu`, `lieuOuvert`, `travelPlan`, `enSceneDepuis` du groupe seul (`etat.ts:871-878`) ; `MembreDeLaReserve.lieu` (`etat.ts:489`) ; `PossessionLocation 'avec-le-groupe'` |
| Taille | une source, `tailleDuLieu` (`worldMap.ts:276`, lot C de #4277) |
| Richesse | deux porteurs : `port.richesse` (`src/data/schemas/defs-scenes/worldmap.ts:47`) et `market.richesse` (`:76`) |
| Établissement | `PlaceService` (`worldMap.ts:127`), lu par `placeServices` (`:445`) ; sortes dans `src/data/lieux-services.json` ; un `PlacePoi` vise soit une scène, soit un service, jamais les deux (`worldmap.ts:116-120`) **[B3]** |
| Bâtiment possédé **[B2]** | la variante `Possession { nature: 'immeuble'; buildingId }` (`possession.ts:100-103`), sans écrivain (aucun catalogue de `buildingId`, `possession.ts:187`) ; les 87 trappings de carrière `"nature": "immeuble"` de `src/data/careerLevels.json` sont des **mentions** **[N10]** (`natureDeMentionSchema`, `src/data/schemas/grammaire/valeurs.ts:975`), jamais instanciées |
| Bâtiment à niveaux | `BATIMENTS` du roguelite (`projets/roguelite/src/jeu/valeurs.ts:47-77`), niveaux dans `ContenuDuProjet.batiments` (`projets/roguelite/format.ts:43`) ; ce qu'un palier change est codé dans le projet : qualité du relais (`valeurs.ts:373`), Disponibilité (`:380`), rayon de la forge (`jeu/boutiques.ts:190`), plafond de carrière (`jeu/carrieres.ts:28`), recrues (`jeu/etat.ts:94-97`), tarifs de l'hospice (`jeu/soins.ts`), destinations (`jeu/expedition.ts:79`) **[B4]** |
| Tenant, faction | aucun ; `Favor.owedTo` est une chaîne libre (`src/engine/favor.ts:15`) ; `Station.faction` (`src/noyau/stations.ts:29`) est un homonyme qui désigne un camp **[C11]** |
| Appartenance | `groups.json` (96 Groupes, LDB 21), `Combatant.groups`, `Scene.groups`, lus par `groupesDe` (`src/engine/groups.ts:90`) |
| Allégeance | `Combatant.patron` (homme de main) ; Condition `relation { who, is }` (camp d'un acteur) **[C11]** |
| Effets et Conditions de lieu | aucun : `ConditionCtx` (`src/engine/flowCore.ts:187`) ne voit ni le lieu ni la carte |

### 1.2 Les livres

| Système | Ce qui a un état | Ce qui le fait évoluer | Ce qu'il ouvre |
|---|---|---|---|
| Lieu du commerce, MSRC 13 | Taille 1 à 4 (l.44-50, l.274), Richesse (l.55-60), Dirigeant (l.185), Garnison (l.276) | rien | cargaison (l.26, l.38), acheteur (l.146), prix (l.150-156) |
| Disponibilité, LDB 59 | trois tailles (l.25-30) | rien | achat |
| Port, MDG 15 | Taille, Dirigeant, Richesse, Surplus, Demande (l.479) | événements d'escale, temporaires (l.129, l.249-263) | commerce maritime |
| Établissement, LDB 66 et #4277 | qualité à trois niveaux (l.5) | rien | repos, repas |
| Colonie, Lustria 86-88 | Size, Wealth, structures (86 l.26-98), Timber, Ruler (86 l.56) ; une structure peut être *Vacated* (86 l.30) | Activités *Deforestation*, *Construction*, payée à la sélection (88 l.15, l.41) ; Size et Wealth passent à 2 (86 l.64) ; table d'événements qui remplace celle du LDB (87 l.7) | bateau, Bénédiction, repos, Activités (86 l.72-100) |
| Entreprise, ADE3 05-20 | gabarit, niveau 1 à 4 (08 l.7), dette et créancier (07 l.15-29), sources de revenu (06 l.40) ; une Expansion peut être perdue (*Looming Bankruptcy*, 09 l.11) | Expansion (08 l.5-9) ; table d'événements au choix (09 l.5) | revenu, règles par gabarit (16 l.19) |
| Gang, DSLF 058-061 | niveau 1 à 4, lié à sa ville (059 l.5, l.15-21), un Boss (058 l.5) | *Build Gang* : payé, puis Test, argent perdu sur échec (059 l.13) ; entretien par *Organising Crime* sinon −1 (058 l.7) ; Gang War (060 l.51) | Muscle, Ressources, Influence (059 l.27-51) |
| Petits Rois, MCLB 06 et DSLF 060 | les organisations criminelles de **Middenheim** (MCLB 06 l.65-76 **[C1]**), chacune à un niveau d'organisation (DSLF 060 l.57-69, de Bleyden niveau 1 à « The Man » niveau 4 **[C10]**) | rien | quota du criminel enregistré (MCLB 06 l.80-84) |
| Faveurs, LDB 23 | trois niveaux (l.145) | | |

**Ce que les livres ne disent pas.**

- Aucun livre ne donne de relations entre factions (allié, hostile) ; DSLF 060 l.57-69 donne seulement des
  organisations nommées et leur niveau **[C10]**.
- ADE3 08 l.5-9 ne dit pas ce que coûte une Expansion en Activités ; ADE3 06 l.20 dit qu'acquérir une Entreprise
  coûte une Activité. Que l'Expansion en coûte une aussi est une déduction, tranchée au plus juste au lot ADE3
  (`user-doctrine-regle-laissee-ouverte-tranchee-au-plus-juste`) **[C2]**.
- Un seul livre fait changer la Taille ou la Richesse d'un lieu : Lustria 86 l.64, pour une colonie, jusqu'à 2.
  Aucune phrase ne dit que ce changement est laissé au MJ ; ailleurs, une Taille réduite n'existe qu'en donnée
  (MDG 15 l.488-489, MSRC 13 l.189).
- Aucun livre ne relie les niveaux d'entreprise d'ADE3 à ceux du gang de DSLF (`docs/raw/4e/crime-organise.md`).
- Aucun livre ne convertit un point de Timber en encombrement **[C5]**.

### 1.3 L'état de l'art

- *Mount & Blade II* : un fief a un propriétaire (un clan, lui-même d'un royaume), une prospérité, et des bâtiments à
  niveaux construits par projets ; un niveau modifie les valeurs du fief.
- *Pathfinder: Kingmaker* : une colonie a un rang et des bâtiments ; un bâtiment ouvre des bonus et des marchandises.
- *Darkest Dungeon* : le hameau a des bâtiments améliorés par paliers, payés en ressources rapportées d'expédition ;
  un palier ouvre un service ou baisse son coût. C'est le hameau du roguelite.
- *Crusader Kings III* : un comté est tenu par un personnage ; les factions sont des entités à membres et à chef.

Le modèle commun : **un lieu est un nœud, à plusieurs échelles ; il a un détenteur ; ses bâtiments ont des niveaux
qui modifient le nœud et ouvrent des services ; les organisations sont des entités à part, avec un chef, qui
tiennent des lieux.**

## 2. La réponse à la granularité

On ne joue pas à une seule échelle. Un lieu est un nœud d'un arbre à trois échelles, et chaque système s'attache à
l'échelle où le livre le pose :

| Échelle | Forme | Ce qui s'y attache |
|---|---|---|
| Agglomération | `MapPlace` (hameau, village, ville, colonie, port) | Taille et Richesse (MSRC, MDG, Lustria), Disponibilité, commerce, tenant (Dirigeant, Ruler), offres du lieu |
| Quartier | quartier d'un `MapPlace` (#4277 D2) | tenant, factions présentes, passage (#4277 D3) |
| Établissement | `PlaceService` (auberge, temple, forge, ferme de colonie, taverne d'entreprise, maison) | qualité (LDB 66), offres, niveau, tenant, sa scène |

Et une entité à part, la **faction**, qui tient des lieux à n'importe quelle échelle, a un chef et peut avoir un
niveau (le gang de DSLF, l'entreprise territoriale d'ADE3, chaque Petit Roi).

L'échelle de la **carte** est un choix d'auteur : la carte du Reikland a des villes pour lieux, la carte de la cité
en ruine de Malepierre a des quartiers pour lieux. Une compagnie se pose toujours sur un lieu de la carte.

## 3. La forme

### 3.1 Une désignation unique : `RefDeLieu` [B1, C8]

`RefDeLieu = { lieu: IdDeLieu; etablissement?: IdDEtablissement }`, et `quartier?: IdDeQuartier` avec #4277 D2,
qui crée le quartier.

- `IdDeLieu` est la marque de l'id d'un `MapPlace` ; `RefDeLieu` la compose. Tout champ qui nomme un lieu prend
  l'une ou l'autre.
- Elle migre, dans le lot qui la crée (L2) : `PossessionLocation 'au-lieu'`, `openPort.placeId`
  (`effets.ts:279`, un `z.string()`), `commissions[].placeId`, `TradeRumour.placeId`, `AlterationDuMarche.placeId`
  (`src/engine/seaVoyage.ts:231`), `TrajetEnVue.destination`, les extrémités des routes, les lecteurs de
  `possessionsFlow.ts`. `ActivityDef.where` disparaît avec l'offre (§ 7, O3).
- **La preuve se fait au type [N9]** : L2 colle au ticket l'inventaire des champs, schémas compris, dont la valeur
  est un id de `MapPlace`, mesuré contre l'index des ids (`src/data/_ids.generated.ts`), et chacun passe à
  `IdDeLieu`. Un `git grep` sur un nom de champ ne suffit pas.
- `validateScene` et le validateur de carte refusent une `RefDeLieu` qui ne résout pas.

### 3.2 La tenue, sur les trois échelles et sur la faction

`Tenue = { tenant?: Tenant; presences?: IdDeFaction[] }`, portée par `MapPlace`, le quartier et `PlaceService`.

- `Tenant = { faction } | { compagnie } | { pnj: IdDEntite } | { heros: IdDeHeros }`. Absent : personne.
- Un héros n'est jamais écrit par l'auteur : un Effet le désigne par un état de campagne de forme `heros`
  (`designerHeros`, `src/data/schemas/grammaire/mecanique.ts:1495`) **[C14]**.
- `presences` porte les factions **déclarées** présentes. Les factions des compagnies posées au lieu s'y ajoutent
  **par lecture**, sans recopie : une seule lecture, `factionsPresentes(ref)`.
- Le Dirigeant de MSRC 13 l.185 et de MDG 15 l.479, et le Ruler de Lustria 86 l.56, sont le tenant du lieu.
- **Le bâtiment possédé est un établissement tenu [B2].** La variante `Possession 'immeuble'`, sans écrivain,
  disparaît en L2 ; posséder une auberge, c'est tenir l'établissement. Une mention de carrière `immeuble` reste une
  mention ; l'instancier en établissement tenu est le travail d'un lot de création, hors de ce design.
- Une possession laissée dans un établissement (la planque, le bois d'une colonie) s'y localise par
  `PossessionLocation { kind: 'au-lieu'; ref: RefDeLieu }`.

### 3.3 Le niveau, porté par la sorte d'établissement [B6, C3, C4]

- **Une seule identité.** La sorte d'un établissement reste `PlaceService.kind`, entrée de
  `src/data/lieux-services.json`. Une sorte qui se développe y déclare ses `niveaux` ; l'établissement ne porte
  que `niveau: number`. Les sortes de Lustria (ferme, fortification…), d'ADE3 (taverne…) et du hameau y entrent, les
  livres sous leur `source`, le roguelite par son livre (#5218). Aucun `gabarits.json`.
- **Un niveau déclare** :
  - `cout` : de l'argent et des objets (trapping ou fret) ;
  - `prerequis?` : une `Condition` ;
  - `apporte?` : les champs de l'établissement qu'il fixe (qualité, offres), appliqués par la seule lecture
    `placeServices`, du niveau 0 au niveau atteint ;
  - `source`.
- **Domaines disjoints.** Un établissement dont la sorte a des niveaux n'écrit pas les champs que ces niveaux
  fixent : le validateur le refuse, comme la Taille d'un lieu à port (lot C de #4277).
- **Payer et monter sont deux gestes.** Le coût se paie par l'offre qui développe (§ 7 : son prix est le coût du
  niveau suivant, payé avant son flow) ; l'Effet `developper` ne paie rien, il vérifie le prérequis et monte d'un
  niveau. *Build Gang* paie, teste, et ne monte que sur réussite (DSLF 059 l.13) ; *Construction* paie à la
  sélection (Lustria 88 l.41) ; le hameau paie et monte.
- **Ce qu'un niveau ouvre ailleurs** se lit par la Condition `niveau` dans un `when` : celui d'une offre (§ 7),
  d'un service et d'une route (`Acces`). Ce qu'il change **hors du noyau** (plafond de carrière et recrues du
  roguelite) reste une règle du projet, qui lit le niveau par la lecture `niveauDe(ref)` de la porte **[B4]**.
- **Le niveau suspendu** (*Vacated*, Lustria 86 l.30 ; *Looming Bankruptcy*, ADE3 09 l.11) : un niveau conservé
  dont l'apport est retiré. Deux cas réels, une forme (`suspendu` sur l'établissement), qui naît avec le premier
  des lots L5 et L6 qui fusionne **[C4]**.

### 3.4 La faction [B5]

`Faction = { id, label, chef?: Tenant; groupes?: IdDeGroupe[]; relations?: { faction; attitude: 'allie' | 'neutre' | 'hostile' }[]; sorte?; niveau?; source }`.

- **Déclarée** par la campagne (`CampaignDoc.factions`, à côté de `worldMap` et `regions`) et **jouée** dans
  `EtatDeJeu.factions`, comme `worldMap` (`etat.ts:866`), qui entre dans la save sans liste tenue à la main
  (`src/noyau/persistance/save.ts:62-72`).
- **Chef** : le Boss d'un gang (DSLF 058 l.5), un héros, un PNJ, une compagnie. Diriger une faction n'est pas en
  être membre. Les associés d'ADE3 06 l.22 peuvent n'être qu'une partie de la compagnie, et un personnage ne gère
  qu'une Entreprise (même ligne) : L6 étend le tenant à plusieurs héros et pose ce refus, avec ses cas **[N11]**.
- **Membres** : un PNJ par `SceneEntity.faction` puis `Combatant.faction` ; une compagnie par `Compagnie.faction`,
  dont ses membres héritent par lecture ; un héros hors compagnie par `Combatant.faction`. Une seule faction par
  membre : le héros patron d'un gang en est le chef, pas un membre ; le criminel enregistré auprès d'un Petit Roi
  (MCLB 06 l.80) lui doit un quota, ce qui est une Faveur ou une dette, pas une appartenance.
- **Appartenance** : un membre porte les Groupes de sa faction, par la lecture unique `groupesDe`
  (`src/engine/groups.ts:90`), qui reçoit la table des factions en argument (le moteur reste pur). Une faction n'est
  pas un Groupe : le Groupe est une catégorie du LDB (LDB 21), la faction une instance du monde.
- **Niveau** : une faction d'une sorte d'organisation (gang de DSLF, gang d'ADE3) porte `niveau`, sur le patron du
  § 3.3 ; la collection des sortes d'organisation naît avec le premier des lots L6 et L7. Elle ne fusionne pas avec
  `lieux-services.json` : la règle de fusion vise N instances d'un même système, or une sorte d'établissement a des
  offres, une scène et un accueil, lus par `placeServices`, et une sorte d'organisation a du Muscle, des Ressources
  et de l'Influence (DSLF 059 l.15-21), lus par les factions. Ce qu'elles partagent, la déclaration des niveaux, est
  une forme de `src/data/schemas/grammaire/`, composée par les deux **[N11]**.
- **Camps** : #5210 les déduit des factions et de leurs `relations`.
- `Favor.owedTo` reste une chaîne tant qu'aucun lot ne lit une Faveur par faction ; il devient une `IdDeFaction`
  avec le créancier d'ADE3 (L6).

### 3.5 La position : une compagnie posée sur un lieu [B3, C13]

- `Compagnie.position: RefDeLieu | null`. Elle remplace `EtatDeJeu.lieu` : la position du groupe est celle de la
  compagnie du groupe. `lieuOuvert`, `travelPlan` et `enSceneDepuis` restent l'état d'écran, de trajet et d'horloge
  de scène du groupe engagé.
- **Amendement A1 du design de #5199 (D1)** : toute partie ouvre la compagnie du groupe, y compris le jeu de rôle,
  dont la réserve reste vide. Sans cela, `EtatDeJeu.lieu` survit à côté de `Compagnie.position`.
- `PossessionLocation 'avec-le-groupe'` devient `{ kind: 'avec'; compagnie: IdDeCompagnie }` : avec N compagnies,
  une monture suit la sienne.
- **Un établissement mène à sa scène.** `PlaceService.scene?: { id }` ; un `PlacePoi` qui vise un service mène
  à la scène de ce service. C'est le seul lien établissement → scène.
- **Le logement d'un membre de réserve** : `MembreDeLaReserve.lieu` devient `{ ref: RefDeLieu; depuis }`. Sans
  logement, un membre est à la position de sa compagnie. Le repos et la qualité se lisent sur l'établissement, dans
  la `worldMap` de l'état, sauvée avec la partie : c'est la réponse au motif de #5302, ne pas dépendre du registre au
  rechargement. Les veilleurs sont les PNJ de la scène de l'établissement ; le projet ré-enregistre ses scènes à
  chaque ouverture. `SceneDuLieu` disparaît ; `installerLeMembre` prend une `RefDeLieu` ;
  `renouvelerLeReposDuLieu` disparaît (le niveau `apporte` la qualité) ; `sejoursPasses` garde des `RefDeLieu`.
- Une rencontre entre compagnies se lance entre les compagnies de même `position.lieu` (#5212) ; le tour qui la
  déclenche est #5221.

### 3.6 Effets et Conditions

| Effet du Flow | Ce qu'il fait |
|---|---|
| `changerDeTenant { ref, tenant \| null }` | pose ou retire le tenant |
| `presenceDeFaction { ref, faction, presente }` | ajoute ou retire une faction déclarée |
| `poserAttitude { faction, envers, attitude }` | change une relation |
| `deplacerCompagnie { compagnie, vers: RefDeLieu }` | entre dans un lieu, en sort |
| `developper { cible, sens: 1 \| -1 }` | monte (sur prérequis) ou descend d'un niveau, sans payer |
| `batir { lieu, sorte }` | crée un établissement d'une sorte au niveau 1 (Lustria 88 l.41 : « Your colony gains one of the Colony Structures » ; une Entreprise bâtie, ADE3 06 l.20) **[N8]** |
| `fonder { sorte, chef }` | crée une faction d'une sorte d'organisation au niveau 1 (DSLF 058 l.5 ; ADE3 06 l.20) **[N8]** |

| Condition | Ce qu'elle lit |
|---|---|
| `tenant { ref, tenant }` | qui tient le nœud |
| `presente { ref, faction }` | `factionsPresentes(ref)` |
| `niveau { cible, min }` | le niveau d'un établissement ou d'une faction |
| `etablissements { lieu, sorte, min }` | le nombre d'établissements d'une sorte dans un lieu (Lustria 86 l.30, l.98) |
| `position { compagnie?, ref }` | une compagnie (celle du groupe par défaut) au nœud |
| `attitude { faction, envers, attitude }` | une relation entre factions ; la Condition `relation` existante reste le camp d'un acteur |

`ConditionCtx` reçoit une vue en lecture du monde (carte, factions, compagnies). Chaque Effet a son refus pur
(`refusDOuverture`, #5148). Aucun Effet ne change la Taille ou la Richesse : aucun cas ne le demande **[C7]**.

### 3.7 Une Richesse unique [C6]

Comme la Taille au lot C de #4277 : `MapPlace.richesse`, fournie par le port du catalogue quand le lieu en référence
un (domaines disjoints, validateur), lue par une seule fonction `richesseDuLieu`. `port.richesse` en surcharge et
`market.richesse` disparaissent. Le cas « Misérable » suit l'arbitrage de #1664 (fermé), qui tranche par le numéro.

## 4. Ce que chaque cas devient

| Cas | Échelle | Forme |
|---|---|---|
| Lieu de la carte (MSRC, MDG) | agglomération | `MapPlace` avec Taille, Richesse, tenant (Dirigeant) |
| Établissements (#4277) | établissement | `PlaceService`, plus la tenue, le niveau et sa scène |
| Quartier de Bögenhafen (#4277 D2) | quartier | quartier avec la tenue, créé par D2 |
| Maison ou bâtiment d'une scène (#5212) | établissement | `PlaceService` qui mène à sa scène ; tenu par un PNJ, une faction ou un héros |
| Bâtiment possédé par un héros (variante `immeuble`) | établissement | établissement tenu par le héros |
| Quartier contesté de Malepierre (#5215) | agglomération de la carte de la cité | `MapPlace` tenu par une faction, compagnies posées, rencontre au même lieu |
| Colonie (Lustria 86-88) | agglomération + établissements | `MapPlace` tenu (Ruler) ; structures = établissements des sortes de Lustria ; coût en bois, porté comme fret au lieu (un point de Timber pour une unité de fret : valeur d'adaptation, dite au lot **[C5]**) ; prérequis par `etablissements` ; Size et Wealth passent à 2 (86 l.64), dérivés de ses structures, domaine disjoint de la Taille d'auteur ; *Vacated* par `suspendu` |
| Entreprise bâtie (ADE3 : Tavern, Market Parlour…) | établissement | sorte ADE3 à 4 niveaux, tenue par un héros ou une compagnie d'associés ; Expansion = offre d'interlude qui développe ; dette et créancier au lot ADE3 |
| Entreprise territoriale (ADE3 : Criminal Gang, Courier Service, Noble Estate) | faction | faction d'une sorte d'organisation ADE3, dont le chef est le héros ; son territoire est l'ensemble des nœuds qu'elle tient |
| Gang (DSLF) | faction | faction d'une sorte d'organisation DSLF, chef le Boss, présente dans sa ville ; entretien au lot DSLF |
| Petits Rois de Middenheim (MCLB 06, DSLF 060) | factions | une faction par organisation, chacune à son niveau (DSLF 060 l.57-69), tenant des quartiers de Middenheim ; une entrée, deux livres ; quota au lot qui adaptera Middenheim |
| Hameau du roguelite | agglomération + établissements | voir ci-dessous |
| Animal possédé (LDB 23) | aucune | hors lieu, reste à son ticket |

**Le hameau, exemple d'implémentation [B4, C15].**

- Le roguelite reçoit une `WorldMap` d'un lieu, `grisefosse` (Taille 1, tenu par la compagnie du joueur), dont la
  scène est la place du hameau. Cela revient sur « le roguelite n'a pas de carte » du design de #5122 : la carte n'a
  pas d'écran, elle porte le lieu.
- Relais, hospice, salle d'armes, forge et cartographe sont des établissements des sortes du livre du roguelite
  (#5218), chacun avec sa scène. « Améliorer » est l'offre qui développe (§ 7).
- Relais : le niveau `apporte` la qualité du repos (aujourd'hui `CHAMBRE_DU_RELAIS`, `valeurs.ts:373`). Le nombre de
  recrues (`jeu/etat.ts:94-97`) reste une règle du projet, qui lit `niveauDe`.
- Hospice : ses soins sont les actions de la sœur de Shallya (#5122 lot B), donc des offres d'entité (§ 7), gardées
  par `niveau`, à prix en formule. Aucune prestation de soin sur `PlaceService`, comme #5122 l'a tranché.
- Forge : le niveau `apporte` l'offre de boutique et son rayon (`jeu/boutiques.ts:190`) ; la Disponibilité par
  palier (`valeurs.ts:380`) suit le même chemin.
- Salle d'armes : le plafond de carrière (`jeu/carrieres.ts:28`) reste une règle du projet, qui lit `niveauDe`.
- Cartographe : les destinations (`jeu/expedition.ts:79`) deviennent des routes de la carte gardées par `niveau`,
  quand #5206 les passe en scènes.
- `ContenuDuProjet.batiments` disparaît (commentaire de #5064 du 2026-11-28). Sonde : `git grep -n "batiments" --
  projets/roguelite/src` vide hors de la donnée des lieux.

## 5. Lots du lieu

Chaque lot migre ses consommateurs et donne un écrivain à chaque champ neuf (éditeur Godot du lieu,
`src/hote/editeur.ts`), créer, modifier, supprimer, prouvé par test.

| Lot | Ticket | Contenu | Bloqué par |
|---|---|---|---|
| L1 Richesse unique | #5064 | § 3.7 | — |
| L2 Désignation, tenue et factions | #5212 | `IdDeLieu`, `RefDeLieu` et la migration du § 3.1 ; la tenue sur `MapPlace` et `PlaceService` ; `Possession 'immeuble'` retirée ; `Faction`, chef, membres, `groupesDe` ; Effets et Conditions de tenue et d'attitude ; hôte texte (tenant et factions d'un lieu) | — |
| L3 Compagnies posées | #5212 | § 3.5 avec l'amendement A1 ; `EtatDeJeu.lieu`, `SceneDuLieu` et `'avec-le-groupe'` disparaissent ; `PlaceService.scene` ; rencontre entre compagnies au même lieu ; sauver et recharger | L2 |
| L4 Niveau | #5064 | § 3.3 ; `developper`, `batir`, `niveau`, `etablissements`, `niveauDe` ; le hameau du roguelite migré | L3, O2, #5218 |
| L5 Colonie | #5064 | sortes de Lustria, Activités *Deforestation* et *Construction*, Size et Wealth dérivés, `suspendu`, table d'événements | L4, O3 |
| L6 Entreprise | #5064 | sortes d'ADE3 (établissement et organisation), `fonder`, dette et créancier, sources de revenu, associés et une Entreprise par personnage, table d'événements | L4, O3 |
| L7 Gang | #5064 | sorte d'organisation DSLF, `fonder` (s'il n'est pas né en L6), entretien, Activités du gang, Gang War | L4, O3 |

**Tickets.** L1 #5472, L2 #5473, L3 #5474, L4 #5479, L5 #5480, L6 #5481, L7 #5482 ; l'offre : O0 #5475, O1 #5468,
O2 #5476, O3 #5477, O4 et suivants #5478 ; hors périmètre : les postes #5483, la mention `immeuble` #5484.

**Dépendances [C12].**

- Les lots de #5199 (#5250, #5251, #5252) sont fermés : L3 n'attend plus #5199.
- #5212 se disait bloqué par #5205 (la V1 de Malepierre). Aucun lot de ce design n'en dépend techniquement : c'est
  l'ordre V1 puis V2 de #5197, une priorité, pas un blocage. Le ticket #5212 le dit.
- #5218 attend #5068 : L4 l'attend donc aussi.

**Ordre.** L1 et L2 en parallèle (L1 d'abord sur les fichiers de lieu communs), puis L3. L4 après L3, O2 et #5218.
L5 à L7 sont indépendants entre eux. La table d'événements par sorte et `suspendu` naissent avec le premier de ces
lots qui fusionne. La tenue des quartiers entre avec #4277 D2.

## 6. Hors périmètre

- **Faire passer un lieu de Misérable à Prospère, ou de hameau à ville**, hors d'une colonie : laurent l'a mis de
  côté (« sans parler de comment on passe de misérable à prospère ni de hameau à ville », 2026-12-01). laurent la
  range en règle optionnelle (« C est laissé libre au MJ, donc pas vraiment maison », 2026-12-01) ; le relevé ne
  trouve aucune phrase qui la laisse au MJ, et seul Lustria 86 l.64 en donne une. Le ticket qui la portera tranchera
  la couche, et créera l'Effet qui change la Taille ou la Richesse.
- L'instanciation d'une mention de carrière `immeuble` en établissement tenu : un ticket à ouvrir **[N10]**.
- Le tour de campagne (#5221), l'IA des compagnies (#5214), le contenu de Malepierre (#5215).
- `locations.json` (hiérarchie du Codex) et `campaignDoc.regions` : aucun cas de l'inventaire ne les lit avec le
  lieu.

## 7. L'offre : un service et une Activité d'interlude ont la même forme

### 7.1 La demande

laurent, 2026-12-01 (fil des soins du roguelite) :

- « Vendre des soins ou vendre des services ? Je dis ça car dans les activités entre aventure on peut payer des
  services aussi, et recevoir un sort/miracle contre rétribution on dirait au final un flow »
- « D ailleurs si on peut éviter de mettre dans chaque service payant le flow de payement… »
- « Sachant que comme a d autres endroits, le prix est une formule vu qu il peut être en partie aléatoire et calculé
  comme le mentor pour apprendre des compétences et ou talents »
- « Au final entre les services et les activités, on commence à voir un pont commun qui se rapproche non ? »

Le prix sur l'action d'une entité est ouvert en #5468, tenu par le fil des soins : c'est le premier lot de cette
forme.

### 7.2 Inventaire (mesuré à `3257177c50`)

| Ce qui s'offre | Porteur | Temps | Prix | Test | Issues |
|---|---|---|---|---|---|
| Action d'une entité | `actionAuthoreeSchema` (`src/data/schemas/defs-scenes/scene.ts:177`), lue par `refusDeJouerAction` et `jouerAction` (`src/noyau/interactionsDExploration.ts:96`, `:355`) ; sans `when` propre | `minutes` | aucun (#5468) ; recopié dans le flow au roguelite (`mouvementDeBourse`) | nœud `test` du Flow ; ses branches lisent le DR par la Condition `slThreshold` (`src/engine/flowCore.ts:335`, `src/noyau/testsDeScene.ts:231`) | le Flow |
| Service d'un lieu | `PlaceService`, gestes codés par sorte dans `gestesOfferts` (`src/noyau/lieuEnVue.ts`) | selon l'écran | choisi dans l'écran : repos par couchage et par nuit (`restFlow.ts:605`, `:866`), panier de la boutique (`merchantFlow.ts:813-816`), soin par acte (`medicFlow.ts:230`) | rumeurs : `openPartyTest` sur une Activité (`innFlow.ts:44`) | par écran |
| Activité | `src/data/activities.json` : 96 entrées, dont 56 d'interlude ou d'auberge ; les autres sont de bataille (19), de voyage (7), de mer (4) et de site à la journée (8) | une Activité (`endeavours`), budget de LDB 23 l.5 | aucun champ ; calculé par les resolvers, débité par `payWithAllocation` (`interludeFlow.ts:553` à `:1360`) | `tests` au choix (4 Activités d'interlude en proposent plusieurs), modale de jet | `outcomes` à bandes de DR ; ou un resolver |
| Effets prestataires | `medicalAid` (soigneur à fiche, tarif par acte), `castSpell` (lanceur PNJ), `openMerchant` | | | le PNJ teste | |

**Les resolvers [N5].** Sur les 96 Activités, 37 portent un resolver d'entrée (28 resolvers distincts ;
`RESOLVER_OWNER`, `src/engine/activities.ts:137-145`, en déclare 29) et 11 bandes en portent un. Sur les 56
Activités d'interlude et d'auberge : 32 portent un resolver d'entrée (23 distincts), 6 resolvers vivent dans des
bandes (`dressageAnimal`, `identifyByResearch`, `income`, `masterWeapon`, `memorizeDiscount`, `wrathOfTheGods`), et
24 n'en ont aucun, dont `penitence`, qui en porte un dans une bande.

**Doublons mesurés.** Trois verdicts « solvable » (`refusDeBourse`, `canAfford`, `noteDAubergeCouverte`) ; deux
formes de montant (la formule de l'op `money`, `mecanique.ts:697`, et des `moneyPartialSchema` fixes) ; quatre
entrées de Test (modale d'Activité, nœud `test`, `openPartyTest`, `tenterLeTest`) ; deux chemins vers une boutique
(`merchant` d'entité, `merchantArchetype` de service) ; deux façons d'ouvrir à un endroit (`ActivityDef.where`,
`PlaceService`) ; deux paiements en objets (`payerEnObjets`, `mecanique.ts:706`, et `paiementEnTrophees` du
roguelite, `projets/roguelite/src/noyau/hameau.ts:60`).

### 7.3 Le périmètre [N2]

L'offre couvre ce qui se **fait à un endroit contre du temps et souvent de l'argent** : les actions d'entité, les
services de lieu, et les 56 Activités d'interlude et d'auberge. Elle ne couvre pas les Activités de bataille (19,
jouées par Round dans `massBattleFlow`), de voyage (7, postes tenus pendant un trajet, `travelPostes.ts`), de mer (4,
`seaActivities.ts`) ni de site (8, à la journée, Lustria 84) : ce sont des **postes** d'une boucle qui a son propre
temps (le Round, l'étape, la journée de fouille), choisis à chaque pas de cette boucle, et non des choses qu'on va
chercher à un endroit. Elles restent `ActivityDef` dans `activities.json`, sous leur `contexts` ; leur sort est un
ticket à part.

### 7.4 La forme

**L'offre est l'action authorée étendue** ; il n'y en a pas d'autre.

`Offre = { id, label?, when?, refus?, temps, prix?, flow, consume?, unique? }`

- `temps` : `{ minutes }` (exploration, l'actuel `minutes`) ou `{ activites: n }` (interlude, LDB 23 l.5, l'actuel
  `endeavours` ; 0 pour `consultationLibre`). Dans le périmètre du § 7.3, ce sont les deux seules unités.
- `when` / `refus` : la paire `Acces` des routes et des services (#4277 B3) **[C9]**.
- `flow` : le Flow de scène, seul porteur des issues.
- `prix?` : **un prix fixé avant le flow [N3]**. Un montant d'argent en formule (celle de l'op `money` ; elle peut
  tirer un dé, comme le tuteur), des objets s'il y en a, et son payeur (un héros désigné, le groupe, ou la portée
  `compagnie`). Le noyau le juge par le refus de l'offre, l'encaisse, puis joue le flow : une offre à prix fixe ne
  recopie pas son paiement dans son flow. C'est le cas du tuteur, de la réputation, de *Build Gang*, de
  *Construction*, des miracles du roguelite et de l'offre qui développe.
- **Un prix choisi dans le flow** (le couchage et les nuits du repos, le panier, le soin par acte, l'apport de 10 %
  d'une Entreprise, ADE3 06 l.24) ne peut pas être payé avant : il se paie là où il se choisit, par l'op `money` ou
  l'op `payerEnObjets` dans un flow, ou par l'écran qui compose le panier.
- **Une seule couture de paiement** : le prix de l'offre, l'op `money`, l'op `payerEnObjets` et les écrans à panier
  passent tous par `bourseFlow`, et un seul verdict de solvabilité remplace `refusDeBourse`, `canAfford` et
  `noteDAubergeCouverte`.
- **Les objets [N6]** se paient par `payerEnObjets` (tout ou rien, avec une portée) ; `paiementEnTrophees`
  disparaît. Payer en fret n'a pas d'op aujourd'hui : `payerEnObjets` s'étend au fret dans L5, son premier cas (le
  bois d'une colonie).

**Trois porteurs, une seule forme.**

| Porteur | Où | Ce qu'il remplace |
|---|---|---|
| Une entité (PNJ, objet) | `usable.actions` | l'action authorée |
| Un nœud de lieu (`RefDeLieu`) : agglomération, quartier, établissement | `offres` du nœud | les gestes codés par sorte (`gestesOfferts`) ; `ActivityDef.where` (une Activité « à Altdorf » est une offre du lieu Altdorf) |
| Le catalogue d'interlude | les entrées d'interlude et d'auberge de `activities.json` | les Activités sans lieu |

Une sorte d'établissement (`lieux-services.json`) déclare ses **offres par défaut** en donnée : l'auberge offre le
repos et les rumeurs, le forgeron la boutique. Le temple et la guilde n'en ont aucune par défaut : le RAW ne donne
pas de service de temple vendu **[N7]** ; une campagne ou un projet pose les siennes (les Larmes de Shallya du
roguelite sont une valeur d'adaptation). Leur `desc` d'attente (`lieux-services.json:68`, `:87`) disparaît. Un
établissement ajoute ses offres ; un niveau les `apporte` (§ 3.3). Le noyau fournit **l'offre qui développe** un
nœud (son prix est le coût du niveau suivant) et **l'offre qui bâtit** une sorte dans un lieu (son prix est le coût
du niveau 1 de cette sorte), une par sorte **[N8]**.

**Les bandes de DR [N1].** Les branches d'un nœud `test` lisent déjà le DR par la Condition `slThreshold` : une
bande d'Activité (`minSL`, `maxSL`) s'écrit `si slThreshold` dans la branche. Le Flow ne gagne aucune forme pour
cela. N'entre au vocabulaire que ce qu'aucune Condition ne lit : `palier` (4 bandes) et `jet` (le d100 du résultat, 2
bandes), mesurés et posés par O3.

**Les resolvers deviennent des Effets.** Chaque logique propre (test étendu et sa progression, tuteur tiré au dé,
revenu au Statut, dépôt bancaire, commande différée, réputation, dissension en deux temps, dressage, identification,
passage de niveau et changement de carrière) devient un Effet du Flow, au vocabulaire de `effectSchema`, appelé par
le flow de son offre. Le champ `resolver` disparaît des entrées d'interlude et d'auberge ; `RESOLVER_OWNER` et
`runActivityResolver` ne gardent que les resolvers des postes du § 7.3 (`forage`, ceux de la mer), jusqu'au ticket
qui les traitera.

**Le prix formule.** Le tuteur (`apprenticeshipTutorCost`, `entrainementTutorCost`, `src/engine/activities.ts:658`,
`:667`, formules par modèle de progression `src/engine/modeleDeProgression.ts:79-94`), la réputation
(`coutDeReputation`) et les tarifs fixes deviennent des `prix` en formule. Le vocabulaire des formules s'étend de ce
que ces cas lisent (dés, Statut, coût du niveau suivant), mesuré au lot qui les migre. Le drapeau `mentor`
(LDB 07 l.89) n'est pas un prix : il reste une règle de progression.

### 7.5 La migration des Activités, champ par champ [N4]

Mesure sur les 56 entrées d'interlude et d'auberge (`git show HEAD:src/data/activities.json`). O3 la re-mesure et
la colle au ticket avant de migrer.

| Champ (entrées) | Destination |
|---|---|
| `id`, `label`, `icon`, `desc`, `descRef`, `source`, `maison`, `type` (56) | l'offre : identité et affichage |
| `contexts` (56) | le porteur : `interlude` donne le catalogue d'interlude, `auberge` l'offre de la sorte auberge |
| `where` (5) | le porteur : une offre du lieu |
| `endeavours` (2), `consultationLibre` (1) | `temps: { activites }` |
| `minInvest` (1) | `prix` |
| `stake`, `stakeForm` (39) | affichage de l'enjeu, porté par l'offre |
| `rule` (1), `classGate` (12) | `when` (règle optionnelle ; classe de carrière) ; la pénalité hors classe va au Test |
| `blocked` (8) | reste un marqueur de blocage de l'offre, lu par le même refus |
| `tests` (39, dont 4 à plusieurs choix), `difficulty` (6), `testMods` (1) | le nœud `test` ; plusieurs Tests au choix : un nœud `choix` devant les nœuds `test` |
| `outcomes` (24) : `on`, `minSL`, `maxSL`, `ops`, `note`, `payoutPct`, `resolver` | branches `reussite`/`echec`, `si slThreshold`, Effets ; `payoutPct` et le resolver de bande deviennent un paramètre de l'Effet de la famille (revenu) |
| `onSuccess` (4) | la branche `reussite` |
| `resolver` (32) | un Effet par famille (O4 et suivants) |
| `expert` (4), `failExtenue` (1), `stageOutcome` (1), `faveurDue` (1), `sousLEffet` (1), `compteCommeRevenus` (2), `worldRolls` (1), `recettes`, `materiauxDeConstruction`, `difficulteDeConstruction`, `commandeDeConstruction` (2) | paramètres de l'Effet de leur famille ; chacun se vérifie à son lot |

### 7.6 Lots de l'offre

| Lot | Contenu | Bloqué par |
|---|---|---|
| O0 Jugement | jugement du § 7 v3 par un juge neuf, deux rondes au plus | — |
| O1 = #5468 | le `prix` de l'action authorée, payé avant son flow ; `mouvementDeBourse` disparaît | (fil des soins) |
| O2 L'offre au lieu | `when`/`refus` et `temps` sur l'offre ; `offres` sur les nœuds de lieu et les sortes ; `gestesOfferts` lit les offres ; boutique, repos, rumeurs passent en offres ; `merchantArchetype` et `merchant` ne font plus qu'un chemin ; un seul verdict de solvabilité ; `paiementEnTrophees` disparaît | O0, O1, L2 |
| O3 L'interlude | `temps: { activites }` ; le catalogue d'interlude lit les offres ; `palier` et `jet` ; les 24 Activités d'interlude sans resolver d'entrée migrent ; `where` disparaît | O2 |
| O4 à On, par famille de resolvers | chaque famille devient un ou des Effets, ses Activités migrent ; découpage en lots de fichiers disjoints au démarrage d'O4 | O3 |
| Dernier lot | sonde : aucune entrée d'interlude ou d'auberge de `activities.json` ne porte `resolver` | O4 à On |
