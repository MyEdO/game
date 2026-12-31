# Design #5064 et #5212 : le lieu unique du noyau, et l'offre commune aux services et aux Activités

Ticket: #5064, #5212

#5064 porte le lieu possédé, bâti et développé, #5212 le tenant et les factions d'un lieu ; ils se conçoivent
ensemble, comme ces deux tickets le demandent. Voisins : #4277 (établissements, design jugé, lots A à C fusionnés), #5468 (prix sur
l'action d'une entité, premier lot de l'offre).

**Statut.** Design v5, mesuré sur `origin/main` à `3257177c50` puis sur la branche à `2f3e6b26ee`, le 2026-12-01. Évaluation d'ingénierie, révisable :
aucune règle de jeu n'est inventée, les valeurs du hameau sont des valeurs d'adaptation du roguelite (#4947).

**Jugement.** Un juge neuf (fiche `.claude/agents/juge.md`, lecture seule), deux rondes :

- ronde 1, sur la v1 (le lieu seul) : CORRIGER, six points bloquants (B1 à B6) et quinze à corriger (C1 à C15),
  marqués **[Bn]** et **[Cn]** dans le texte ;
- ronde 2, sur la v2 : **les §§ 1 à 6 (le lieu) : ACCEPTER AVEC CORRECTIONS**. Le juge confirme chaque correction
  de la ronde 1 ; ses reliquats N9 à N11 s'intègrent sans nouveau jugement, et L1, L2 et L3 peuvent s'ouvrir.
  **Le § 7 (l'offre), neuf en v2 : CORRIGER**, quatre points bloquants (N1 à N4) qui changent la forme de l'offre.
  La v3 les intègre (marqués **[Nn]**).
- O0 (#5475), un juge neuf sur le § 7 v3 : CORRIGER, quatre points bloquants (D1 à D4) et huit à corriger (D5 à
  D12), mesurés à `60287ab170` et intégrés en v4 (marqués **[Dn]**). Le juge confirme la forme (une seule action
  authorée étendue, une seule couture de paiement, le `mentor` hors prix). Seul D2 (le preneur et la cible choisie à
  la prise) change la forme et demande une seconde ronde, limitée à lui.
- Un juge neuf sur la région (§ 3.8, neuve en v4, première ronde) et sur D2 (seconde ronde) : CORRIGER, deux points
  bloquants (R2 : le domaine de `choix` ; R5 : la mesure de la récolte de MSRC) et quinze à corriger, tous avec une
  correction proposée, intégrés en v5 (marqués **[Rn]**). Le juge confirme que le preneur ferme D2, que la région
  remplace `regions`, les quatre lectures et l'ancre, et que les paliers tiennent avec le § 3.7 et le lot C de #4277.
  Les deux rondes de l'offre sont faites ; les lots L8 et L9 re-mesurent leur inventaire avant de coder.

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
| Région | `campaignDoc.regions`, une clé vers un nom et des scènes (`src/data/schemas/defs-scenes/projet.ts:50-72`), lue par `regionDuLieu`, `regionDeLaHalte`, `regionDuGroupe` (`worldMap.ts:301-319`) et par les modificateurs du marché d'interlude ; `MapRoute.ancreRegionaleDesHaltes` ; `locations.json`, hiérarchie du Codex seul ; météo par saison seule (`travelStages.ts:51-64`, `seaWeather.ts:108`) ; aucun milieu structuré (l'emplacement des ingrédients est en prose, #890) |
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

On ne joue pas à une seule échelle. Un lieu est un nœud d'un arbre à quatre échelles, et chaque système s'attache à
l'échelle où le livre le pose :

| Échelle | Forme | Ce qui s'y attache |
|---|---|---|
| Région (§ 3.8) | région de la carte, imbriquée (province, domaine, fief) | tenant (la maison noble), milieux, décalage de la météo, mer chaude, saturation des Vents, événements d'interlude « dans la région », zone dessinée sur la carte |
| Agglomération | `MapPlace` (hameau, village, ville, colonie, port) | Taille et Richesse (MSRC, MDG, Lustria), Disponibilité, commerce, tenant (Dirigeant, Ruler), offres du lieu |
| Quartier | `MapPlace` d'une région à plan, la ville (`Region.plan`, #4277 D2) | tenant, factions présentes ; passage d'un quartier à l'autre par une route entre eux (#4277 D3) |
| Établissement | `PlaceService` (auberge, temple, forge, ferme de colonie, taverne d'entreprise, maison) | qualité (LDB 66), offres, niveau, tenant, sa scène |

Et une entité à part, la **faction**, qui tient des lieux à n'importe quelle échelle et a un chef.

L'échelle de la **carte** est un choix d'auteur : la carte du Reikland a des villes pour lieux, la carte de la cité
en ruine de Malepierre a des quartiers pour lieux. Une compagnie se pose toujours sur un lieu de la carte.

## 3. La forme

### 3.1 Une désignation unique : `RefDeLieu` [B1, C8]

`RefDeLieu = { lieu: IdDeLieu; etablissement?: IdDEtablissement }`. Un quartier est un lieu de la région à plan de sa
ville (#4277 D2) : `lieu` le désigne, sans champ de plus.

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

### 3.2 La tenue, sur les quatre échelles et sur la faction

La région, `MapPlace`, le quartier et `PlaceService` portent à plat `tenant?` et `presences?: refs('faction')` ; aucun
objet de tenue ne les enveloppe.

- `Tenant = { faction } | { compagnie } | { pnj: IdDEntite } | { heros: IdDeHeros }`. Absent : personne.
- En donnée d'auteur, le tenant est le nœud `{ faction: ref('faction') }`, le même que la branche faction des tenants
  que l'op du monde `changerDeTenant` désigne. Le tenant joué (faction, compagnie, PNJ, héros) est posé dans l'état
  (`EtatDeJeu.tenants`, par la clé du nœud `cleDuNoeud(RefDeLieu)`, `null` pour personne), jamais dans la carte ni
  dans le document d'auteur, qui gardent le seul type d'auteur. Une seule lecture, `tenantDe(etat, ref)` : le tenant
  posé, sinon le tenant d'auteur du nœud. Un PNJ tient par l'op `changerDeTenant` de sa scène, qui le désigne parmi
  les personnages de la scène.
- Un héros n'est jamais écrit par l'auteur : une op le désigne par un état de campagne de forme `heros`
  (`{ heros: { etat } }`, le sélecteur de héros par état) **[C14]**.
- `presences` porte les factions **déclarées** présentes. Les factions des compagnies posées au nœud s'y ajoutent
  **par lecture**, sans recopie : une seule lecture, `factionsPresentes(ref)`. Une compagnie compte au nœud exact de sa
  position, comme une présence déclarée : posée à un établissement, elle n'est pas présente à son lieu.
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

**Les paliers de croissance d'une agglomération.** Lustria 86 l.64 : « New colonies in Lustria begin with a Size and
Wealth of 1 […] A colony with at least 5 Colony Structures increases its Size to 2; a colony with an Established
Reputation […] increases its Wealth to 2 ». C'est le seul cas des livres ; la forme est générique, pour qu'un livre
de projet la complète par ses données (laurent, 2026-12-01 : « Si tout est data driven, ajouter son propre livre
qui complète les données pour étendre les conditions devrait fonctionner ? »).

- Une collection de **croissances** déclare chacune des paliers `{ taille | richesse: n; prerequis: Condition;
  source }`. Un `MapPlace` désigne sa croissance par `croissance`.
- **Le lieu garde ses propres valeurs** (laurent, 2026-12-01 : « Oui les villes doivent pouvoir utiliser leurs
  propres valeurs comme on peut faire une ville à amélioration ») : la Taille et la Richesse que rendent aujourd'hui
  `tailleDuLieu` et `richesseDuLieu` (celles du lieu, ou de son port, § 3.7) sont son départ **[R12]**, et un palier atteint ne fait que les relever. Une colonie neuve
  écrit 1 et 1 (Lustria 86 l.64) ; une ville du livre peut recevoir une croissance sans perdre ses valeurs.
- `tailleDuLieu` et `richesseDuLieu` (§ 3.7) rendent le plus haut entre la valeur du lieu et les paliers atteints,
  sans état stocké : une seule lecture, aucune recopie.
- Lustria fournit la croissance `colonie` (L5) ; le livre du roguelite fournit celle de Grisefosse, avec ses sortes
  et ses paliers jusqu'à la ville, sans code, **après L5**, qui crée la collection **[R16]**. Pour qu'un livre étende
  les paliers sans code, la Condition `etablissements` compte toutes les sortes ou une liste de sortes (§ 3.6), dès
  L4 : « at least 5 Colony Structures » (Lustria 86 l.64) et « three or more of … Ports, Monuments, or Venues
  (including duplicates) » (86 l.98) **[R13]**. La réduction par un mécène (86 l.38) passe par la Faveur due.

### 3.4 La faction [B5]

`Faction = { id, label, chef?: Tenant; grantGroups?: IdDeGroupe[]; relations?: { faction; attitude: 'allie' | 'neutre' | 'hostile' }[]; sorte?; niveau?; source }`.

- **Déclarée** au catalogue : une entrée de `factions.json` (famille `entite`), désignée par `ref('faction')`, éditée
  au Compendium. Les factions propres d'un projet viennent avec son livre (#5218), aux mêmes schémas que la base.
  `chef` naît avec son premier lecteur ; `grantGroups` est né avec `groupesDe` (#5513).
- **Jouée** : la partie ne copie aucune faction. `EtatDeJeu.attitudes` porte les seules attitudes que l'op
  `poserAttitude` a posées, sauvées avec l'état ; le libellé et les relations d'auteur se lisent au catalogue de la
  partie, par la lecture unique `attitudeEnvers` (l'attitude posée, sinon la relation du catalogue, sinon `neutre`).
- **Chef** : un héros, un PNJ, une compagnie. Diriger une faction n'est pas en
  être membre. Les associés d'ADE3 06 l.22 ne passent pas par le tenant, qui reste la compagnie qui bâtit : ce sont
  les investisseurs de l'Entreprise (`EtatDeJeu.entreprises`, `src/noyau/entreprises.ts`), et la composition refuse à
  un personnage une seconde Entreprise (même ligne) (#5481).
- **Membres** : un PNJ par `SceneEntity.faction` puis `Combatant.faction` ; une compagnie par `Compagnie.faction`,
  dont ses membres (le groupe engagé et la réserve de la compagnie du groupe, la réserve d'une autre) héritent par
  lecture, `factionDuMembre` (`src/noyau/compagnies.ts`), que `groupesDe` lit par le lecteur de faction posé au
  branchement. Tout héros placé est d'une compagnie : sa `Combatant.faction` ne compte pas (lecture révisable, L6 peut
  la rouvrir). Une seule faction par membre : le criminel enregistré auprès d'un Petit Roi
  (MCLB 06 l.80) lui doit un quota, ce qui est une Faveur ou une dette, pas une appartenance.
- **Appartenance** : un membre porte les Groupes de sa faction (`grantGroups`, comme une carrière ou une classe), par la
  lecture unique `groupesDe` (`src/engine/groups.ts`), qui lit l'entrée de sa faction au catalogue de la partie
  (`entreeDe('factions', …, catalogueDuProcessus())`) : aucune table n'entre par les contextes (#5513). Le PNJ en est
  membre par `SceneEntity.faction`, que `fiche()` (`src/noyau/monde/sceneNpc.ts`) recopie en `Combatant.faction`. Une
  faction n'est pas un Groupe : le Groupe est une catégorie du LDB (LDB 21), la faction une instance du monde.
- **Niveau** : une faction n'en porte pas. Le gang de DSLF, comme celui d'ADE3 (#5481), est une sorte d'établissement à
  niveaux (§ 3.3) de `lieux-services.json`, dont le tenant est son Boss (#5482) **[N11]**.
- **Relations** : une liste, lue dans un seul sens (ce que la faction pense de `faction`) ; une faction absente de la
  liste est `neutre`. Deux factions peuvent ne pas se voir de la même façon.
- **Camps** : #5210 les déduit des factions et de leurs `relations`.
- `Favor.owedTo` reste une chaîne tant qu'aucun lot ne lit une Faveur par faction. Le créancier d'ADE3 est une
  personne nommée (ADE3 07 l.13 de chaque gabarit), pas une faction : sa dette porte son nom (#5481).

### 3.5 La position : une compagnie posée sur un lieu [B3, C13]

- `Compagnie.position: RefDeLieu | null`. Elle remplace `EtatDeJeu.lieu` : la position du groupe est celle de la
  compagnie du groupe. `lieuOuvert`, `travelPlan` et `enSceneDepuis` restent l'état d'écran, de trajet et d'horloge
  de scène du groupe engagé.
- **Amendement A1 du design de #5199 (D1)** : toute partie ouvre la compagnie du groupe, y compris le jeu de rôle,
  dont la réserve reste vide. Sans cela, `EtatDeJeu.lieu` survit à côté de `Compagnie.position`.
- Une possession qui n'est ni laissée à un lieu ni embarquée est stockée `{ kind: 'avec-son-proprietaire' }` et
  résolue `{ kind: 'avec'; compagnie: IdDeCompagnie }` (`porteurLocalise`), dérivée de la place de son propriétaire
  (`compagnieDeLaPossession`) : avec N compagnies, une monture suit la sienne.
- **Un établissement mène à sa scène.** `PlaceService.scene?: { id }` ; un `PlacePoi` qui vise un service mène
  à la scène de ce service. C'est le seul lien établissement → scène.
- **Le logement d'un membre de réserve** : `MembreDeLaReserve.lieu` devient `{ noeud: RefDeLieu; depuis }` (la clé `ref` est une graphie de référence que refuse `src/data/grammaire-guard.test.ts`). Sans
  logement, un membre est à la position de sa compagnie. Le repos et la qualité se lisent sur l'établissement, dans
  la `worldMap` de l'état, sauvée avec la partie : c'est la réponse au motif de #5302, ne pas dépendre du registre au
  rechargement. Les veilleurs sont les PNJ de la scène de l'établissement ; le projet ré-enregistre ses scènes à
  chaque ouverture. `SceneDuLieu` disparaît ; `installerLeMembre` prend une `RefDeLieu` ;
  `renouvelerLeReposDuLieu` disparaît (le niveau `apporte` la qualité) ; `sejoursPasses` garde des `RefDeLieu`.
- Une rencontre entre compagnies se lance entre les compagnies de même `position.lieu` (#5212) ; le tour qui la
  déclenche est #5221.
- **Amendement L3e (#5474) : la rencontre au même lieu.** Le verdict de la rencontre (`refusDeLancerLeCombat`)
  refuse la compagnie adverse qui ne se tient pas au même `position.lieu` que la compagnie du groupe (`refusAutreLieu`,
  l'établissement ignoré, deux compagnies hors de la carte se tenant ensemble), et le groupe en route
  (`refusEnRoute`). Aucun écrivain de la position de toute compagnie ne naît : on joue la compagnie, puis on la déplace
  (`deplacerCompagnie`) ; l'écrivain généralisé est #5221.
- **Amendement L3f (#5474) : la compagnie jouée.** L'écran du lieu joue une autre compagnie
  (`fenetreChoisir('ecranDuLieu', 'jouer', compagnie)`, `jouerLaCompagnie`) : le groupe engagé passe à la réserve de
  la compagnie qu'il quitte, sans logement, et la compagnie choisie devient la compagnie du groupe, son groupe engagé
  vide et hors de toute scène (`enSceneDepuis` à `null`) ; personne ne change de lieu. Le choix est refusé pour une
  compagnie à aucun lieu de la carte, dans un jeu sans réserve et tant que l'entretien attend ; le combat, la route et
  la scène ferment l'écran. Une compagnie se forme au lieu où se tient le groupe (`creerLaCompagnie`), jamais en route.
  Un héros ne passe d'une compagnie à une autre (`refusDeChangerDeCompagnie`) qu'entre deux compagnies de même
  `position.lieu`, deux compagnies hors de la carte se tenant ensemble, et jamais depuis ou vers la compagnie du
  groupe en route.

### 3.6 Effets et Conditions

| Op du monde ou Effet du Flow | Ce qu'il fait |
|---|---|
| op `changerDeTenant { lieu: RefDeLieu, tenant \| null }` | pose ou retire le tenant |
| op `presenceDeFaction { lieu, faction, presente }` | ajoute ou retire une faction déclarée |
| op `poserAttitude { faction, relation: { faction, attitude } }` | pose ce que la faction pense d'une autre |
| op `deplacerCompagnie { vers: RefDeLieu \| null }` | la compagnie du groupe entre dans un lieu, en sort |
| op `changerDeFaction { faction \| null }` | pose ou retire la faction de la compagnie du groupe |
| `developper { cible, sens: 1 \| -1 }` | monte (sur prérequis) ou descend d'un niveau, sans payer |
| `batir { lieu, sorte }` | crée un établissement d'une sorte au niveau 1 (Lustria 88 l.41 : « Your colony gains one of the Colony Structures » ; une Entreprise bâtie, ADE3 06 l.20) **[N8]** |

| Condition | Ce qu'elle lit |
|---|---|
| `tenant { lieu, tenant }` | qui tient le nœud (`tenantDe`) |
| `presente { lieu, faction }` | `factionsPresentes(lieu)` |
| `niveau { cible, min }` | le niveau d'un établissement ou d'une faction |
| `etablissements { lieu, sortes?, min }` | le nombre d'établissements d'un lieu, de toutes sortes ou des sortes listées (Lustria 86 l.30, l.64, l.98) **[R13]** |
| `position { lieu }` | la compagnie du groupe au lieu (un lieu seul couvre ses établissements ; un établissement compare le nœud) |
| `attitude { faction, relation: { faction, attitude } }` | une relation entre factions ; la Condition `relation` existante reste le camp d'un acteur |

Les cinq premières sont des ops du monde (`src/noyau/opsDuMonde.ts`), déclarées dans `DECLARATIONS_D_OPS` et
portées par l'Effet `ops` d'un Flow ; elles se jouent sans référent. Chaque op du monde déclare son refus pur
(`refusDOpDuMonde`), que le refus de l'Effet `ops` consulte avant tout référent ; les Effets suivants gardent le leur
(`refusDOuverture`, #5148).

`ConditionCtx` reçoit une vue en lecture du monde (carte et attitudes de l'état, catalogue de la partie, compagnies).
La relation `{ faction, attitude }` est un seul nœud de la grammaire, composé par `factions.json`, l'op
`poserAttitude` et la Condition `attitude`. Aucun Effet ne change la Taille ou la Richesse : aucun cas ne le demande
**[C7]**.

### 3.7 Une Richesse unique [C6]

Comme la Taille au lot C de #4277 : `MapPlace.richesse` pour un lieu sans port, la Richesse du port pour un lieu à
port (domaines disjoints, que `mapPlaceSchema` refuse de cumuler), lue par une seule fonction `richesseDuLieu`.
`market.richesse` disparaît ; le port garde sa Richesse, comme sa Taille. Le cas « Misérable » suit l'arbitrage de #1664 (fermé), qui tranche par le numéro.

### 3.8 La région

laurent, 2026-12-01 : « Mais on a pas aussi un niveau au dessus encore ? Avec la récolte de l herboriste, la météo,
les terres possédé par une famille de noble » ; « Et on à plusieurs carte comme dans le starter set et uberesik
montrant les zones contrôlées par des nobles. Même si on a pas de règle précise sur le sujet, ça reste quelque chose
à représenter ».

**Ce que les livres posent.**

- Un découpage imbriqué : Provinces Électrices, provinces rattachées, Domaines « divisés en de nombreux fiefs plus
  petits » (EDOC 05 l.23, l.38, l.67), le fief « gouverné par une Maison noble » (EDOC 05 l.73) ; « Le duché
  comporte sept fiefs, eux-mêmes divisés en nombreux petits Domaines » (Ubersreik 06 l.9), chaque fief avec sa
  maison (Ubersreik 06 l.11-87), sa population et sa garnison (l.125) **[R17]** ; les Domaines du Reikland (LDB 54 l.5).
- La météo : la table d'EDOC 08 vaut pour le Reikland ; « plus au nord du Reikland, ajoutez entre +10 et +30 au
  résultat », plus au sud on retire autant (EDOC 08 l.62-66) ; en mer, une mer plus chaude retire 2 (MDG 13 l.166) **[R17]**.
- Les milieux : l'« Emplacement des ingrédients » d'une potion (VDM 12 l.147, six milieux), la récolte en une
  semaine « dans un lieu adéquat » (VDM 12 l.364, VDM 02 l.800) ; les herbes avec emplacement et saison
  (MSRC 04 l.30-51), que l'on cherche dans « toutes les zones qui se trouvent à une journée de voyage ou moins de
  leur position actuelle », « que si elles sont de saison » (MSRC 04 l.61).
- La Saturation des Vents de Magie, état de la région : « Celle qui a la plus forte saturation détermine le niveau
  de la région » (VDM 14 l.22), qui « augmente d'1 niveau chaque année » (l.19) et par Tempête de Magie (l.111)
  **[R17]**.
- Les événements d'interlude « dans la région » : mauvaise récolte, fausse monnaie (LDB 22 l.40, l.62-64), « the
  local area » (CRB 046 l.5).
- Le domaine noble d'ADE3 : à la 2e Expansion « you take over the whole Estate, as its feudal master » (ADE3 17
  l.25) ; là où « land is held securely », il faut « the Noble Blood Talent », ou avoir « been granted tenure of an
  estate » (l.49), alors que les marches s'y prêtent (l.53) **[R11]**.
- Aucun livre ne fait évoluer une région, et aucun ne chiffre une province ; les chiffres sont à l'échelle de la
  localité (MSRC 13 l.185).

**La forme.** Une région est un nœud de la carte, au-dessus des agglomérations, déclarée dans la `WorldMap` :

`Region = { id: IdDeRegion; label; parent?: IdDeRegion; tenue?: Tenue; milieux?: IdDeMilieu[]; decalageMeteo?: number;
merChaude?: true; terreTenue?: true; etendue?: 'localite' | 'province' | 'grande-province'; contour?: Point[] }`

- **Imbriquée** par `parent` (province, domaine, fief). Un `MapPlace` appartient à une région par `region`, une
  `MapRoute` traverse une région par `region`. Une seule lecture, `regionDe`, rend la région **la plus interne** d'un
  lieu, d'une halte (la route) ou du groupe ; celle du groupe se lit par sa position (`lieu`, qui persiste à travers
  les sous-scènes, `src/noyau/etat.ts:869-870`), plus par la scène **[R7]**. Une portée régionale (un modificateur
  du marché, un événement « dans la région ») touche la région où il est tiré **et ses sous-régions** : la
  correspondance est « la région ou l'un de ses parents » **[R8]**.
- **Tenue** : la tenue du § 3.2. Une maison noble est une faction (§ 3.4) d'une sorte `maison-noble`, dont le chef
  est le seigneur. Le suzerain d'un fief est le tenant de sa région parente, **par lecture** : aucune relation de
  vassalité n'est recopiée.
- **Représentée** : la carte dessine la zone de chaque région (`contour`, tracé par l'auteur dans l'éditeur de la
  carte ; sans contour, la zone de ses lieux) aux couleurs de son tenant. La faction gagne donc ses couleurs
  d'affichage, créées en L8 **[R9]**. C'est la demande de laurent, sans règle attachée.
- **Milieux** : un catalogue de milieux (`milieux.json`), pris aux livres qui les nomment (VDM 12, MSRC 04, Bon
  marcheur LDB 10 l.111-117). Les ingrédients des potions portent leurs milieux et leur Difficulté des ingrédients
  (VDM 12 l.149) en champs, ce qui lève les deux motifs du blocage de `reunir-des-ingredients` (#890) **[R6]** ; les
  herbes portent leurs milieux et leurs saisons (MSRC 04 l.30-51). Deux mesures de « proche », chacune à sa couche
  **[R5]** :
  - *Réunir des ingrédients* (VDM) : « Si le MJ pense qu'un tel endroit est suffisamment proche » (VDM 02 l.800) est
    laissé au MJ ; un milieu de la région où se tient le preneur est la règle optionnelle à valeur maison ;
  - *Récolter* (MSRC) : le livre donne la mesure, les milieux des régions atteignables en une journée de voyage au
    plus, par les km des routes (LDB 51), et une Condition de saison, que L9 crée (aucune Condition ne lit la saison
    aujourd'hui).
- **Météo** : `decalageMeteo` s'ajoute au jet de météo d'étape de la route (`travelFlow.ts:778-823`), borné par le
  validateur à la fourchette du livre (de +10 à +30 au nord, de −30 à −10 au sud, 0 pour un climat tempéré) ; la
  valeur de chaque région est une valeur d'adaptation de la campagne. `merChaude`, lu sur la région de la route
  maritime, alimente l'entrée pure `warmSea` de `rollSeaWeather` (`src/engine/seaWeather.ts:108`), qu'aucun appel ne
  passe aujourd'hui (`src/noyau/seaVoyageFlow.ts:1387`).
- **État régional** : les modificateurs du marché « à la région du tirage »
  (`modificateursDuMarcheDIntermede`, `src/noyau/opsDIntermede.ts:79-118`) se clés par `IdDeRegion`. La Saturation
  des Vents a sa place ici, sans ticket de ce design (§ 6).
- **Étendue** : `etendue` dit si une région couvre « a single city or handful of villages », « a province » ou
  « a grand province » ; c'est ce que lit le bonus de voyage du *Courier Service* (+20, +40 ou +60 selon l'étendue,
  ADE3 10 l.21, l.27), au lot L6. Le reste de la géopolitique (obligations militaires d'un Domaine, LDB 54 l.86 ;
  du domaine noble, ADE3 17 l.27 ; impôts, guerres entre maisons) n'a pas de règle chiffrée : il vit dans les
  factions, leurs relations et le contenu des campagnes. Province, Province Électrice et Empire sont des régions
  parentes, sans forme de plus.
- **Terre tenue** : `terreTenue` marque une région où « land is held securely » (ADE3 17 l.49, le Reikland en
  exemple l.51) ; c'est une valeur d'adaptation de la campagne. L6 la lit pour fonder un domaine noble (§ 4).
- **Le Codex** garde sa propre arborescence (`locations.json`, 55 entrées, chacune avec un `parent` : les sections
  de LDB 54) ; ce n'est pas une imbrication politique, et aucune région ne s'y relie tant qu'aucun cas ne le
  demande **[R10]**.
- **Ce que ce nœud remplace** : `campaignDoc.regions` (`src/data/schemas/defs-scenes/projet.ts:50-72`, une clé vers
  un nom et des **scènes**), `regionDeLaScene`, `regionDuLieu`, `regionDeLaHalte`, `regionDuGroupe`
  (`src/noyau/worldMap.ts:301-319`) et `MapRoute.ancreRegionaleDesHaltes` (`worldmap.ts:232`, une scène ancre par
  route). Deux campagnes déclarent des régions : l'arène (`terres-de-l-arene`) et *Loup et saumure* (`nordland`,
  `kislev`), migrées dans le lot. 14 scènes y sont rattachées sans être la scène d'un lieu (`arene-zone1` à
  `arene-zone13`, `ls-epilogue-salzenmund`) : elles se lisent par la position du groupe, et la migration de l'arène
  pose un lieu au départ (aujourd'hui `lieu = null` sur `arene-zone1`, `src/noyau/entreeEnScene.ts:106`) **[R7]**.
- **Ce qu'elle ne porte pas** : population et garnison des fiefs (Ubersreik 06 l.125) n'ont aucun lecteur ; elles
  restent dans la prose jusqu'à un cas qui les lise.

## 4. Ce que chaque cas devient

| Cas | Échelle | Forme |
|---|---|---|
| Lieu de la carte (MSRC, MDG) | agglomération | `MapPlace` avec Taille, Richesse, tenant (Dirigeant) |
| Établissements (#4277) | établissement | `PlaceService`, plus la tenue, le niveau et sa scène |
| Quartier de Bögenhafen (#4277 D2) | quartier | `MapPlace` de la région à plan de Bögenhafen, avec la tenue |
| Maison ou bâtiment d'une scène (#5212) | établissement | `PlaceService` qui mène à sa scène ; tenu par un PNJ, une faction ou un héros |
| Bâtiment possédé par un héros (variante `immeuble`) | établissement | établissement tenu par le héros |
| Quartier contesté de Malepierre (#5215) | agglomération de la carte de la cité | `MapPlace` tenu par une faction, compagnies posées, rencontre au même lieu |
| Colonie (Lustria 86-88) | agglomération + établissements | `MapPlace` tenu (Ruler) ; structures = établissements des sortes de Lustria ; coût en bois, porté comme fret au lieu (un point de Timber pour une unité de fret : valeur d'adaptation, dite au lot **[C5]**) ; prérequis par `etablissements` ; Size et Wealth à 1 sur le lieu, relevés par la croissance `colonie` (86 l.64, § 3.3) ; *Vacated* par `suspendu` |
| Colonie hors du Nouveau Monde | agglomération | « Unless the GM rules otherwise, Characters are only eligible to use the options in this chapter if they are spending their downtime in a New World colony » (Lustria 86 l.5) : la règle optionnelle « Règles de colonie hors du Nouveau Monde », désactivée par défaut. Une Condition `colonie` lit si le lieu a la croissance `colonie` ; règle active, elle est vraie pour toute agglomération, et un lieu sans croissance propre se lit avec celle de la colonie. Elle garde toute la portée de l.5 : structures, événements (87) et Activités (88) de Lustria **[R14]**. laurent, 2026-12-01 : « Après les colonies c est une ville en devenir. Lustrie montre un système et l adapte à son environnement mais ça peut s appliquer presque partout » |
| Fief, domaine, province (EDOC 05, Ubersreik 06) | région | région imbriquée, tenue par une maison noble (faction), dessinée sur la carte à ses couleurs |
| Domaine noble d'ADE3 (ADE3 17) | établissement | sorte `entreprise-domaine` à 4 niveaux, bâtie au lieu du groupe ; dans une région `terreTenue` (l.49), fonder exige le Talent Sang noble, ou une tenure accordée ; ailleurs (les marches, l.53), rien de plus **[R11]** ; la région du domaine naît avec ses lecteurs (#5481) |
| Récolte de l'herboriste (VDM 12, MSRC 04) | région | deux offres : *Réunir des ingrédients* (VDM, milieu de la région, règle optionnelle) et *Récolter* (MSRC, milieux à une journée de voyage, herbe de saison) (§ 3.8) **[R5]** |
| Entreprise d'ADE3 (les dix gabarits, ADE3 10 à 19) | établissement | sorte `entreprise-*` à 4 niveaux et crédit, tenue par la compagnie qui la bâtit, ses associés étant ses investisseurs ; Fonder et Développer sont des Activités d'interlude à apports et créancier ; dette, intérêt et remboursement (#5481) |
| Gang (DSLF) | établissement | sorte `gang` à 4 niveaux dans sa ville, tenue par son Boss, bâtie et développée par ses Activités (#5482) |
| Petits Rois de Middenheim (MCLB 06, DSLF 060) | factions et établissements | une faction par organisation, tenant à Middenheim un établissement de sorte `gang` à son niveau (DSLF 060 l.57-69) ; une entrée, deux livres ; quota au lot qui adaptera Middenheim |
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
| L5 Colonie | #5064 | sortes de Lustria, Activités *Deforestation* et *Construction*, les croissances et la croissance `colonie`, la règle optionnelle « Règles de colonie hors du Nouveau Monde », `suspendu`, table d'événements | L4, O3 |
| L8 Région | #5064 | § 3.8 : `Region` dans la `WorldMap`, `MapPlace.region`, `MapRoute.region`, `regionDe` (la plus interne, par la position du groupe) et la correspondance par parents ; tenue de la région, couleurs d'affichage de la faction, zone dessinée sur la carte Godot ; `decalageMeteo` (`travelFlow.ts:778-823`), `merChaude` (`seaVoyageFlow.ts:1387`), `terreTenue`, `etendue` ; éditeur de la carte. Disparaissent, avec leurs écrivains et lecteurs **[R9]** : `campaignDoc.regions` (`projet.ts:50-80`, `src/noyau/lancementDeScenario.ts:34`, `:66`, `:85`, `:88-89`, `src/noyau/etat.ts:306`, `:320`, `src/noyau/persistance/save.ts:253`, `src/noyau/sceneEditLecture.ts:601-611`, `src/noyau/sceneEdit.ts:1945`), les quatre lectures de `worldMap.ts:301-326` et leurs appelants (`opsDIntermede.ts:82`, `:100`, `:105`, `restFlow.ts:821`, `negoceDeCargaison.ts:35`), `ancreRegionaleDesHaltes` ; l'arène (`generate.mjs` l.80, l.132, lieu au départ) et *Loup et saumure* (l.755) migrées. Sondes : `git grep -nE "ancreRegionaleDesHaltes\|RegionsDeProjet\|regionsDuPaquetSchema\|regionDuLieu\|regionDeLaHalte\|regionDuGroupe"` vide ; pour les 17 scènes rattachées aujourd'hui, la région d'avant égale celle d'après **[R7]** | L2 |
| L9 Milieux | #5064 | catalogue des milieux ; milieux et Difficulté des ingrédients des potions (#890), milieux et saisons des herbes ; `Region.milieux` ; la Condition de saison ; *Réunir des ingrédients* (VDM 02 l.800, VDM 12 l.364) avec la règle optionnelle de proximité, et *Récolter* (MSRC 04 l.61-70) à une journée de voyage **[R5, R6]** | L8, O3 |
| L6 Entreprise | #5064 | sortes d'établissement d'ADE3 à crédit, dette et créancier, sources de revenu, associés et une Entreprise par personnage, table d'événements | L4, O3 |
| L7 Gang | #5482 | sorte d'établissement `gang` tenue par son Boss, Activités, entretien, puis Gang War (`docs/plans/2026-12-21-gang-dslf.md`) | L4, O3 |

**Tickets.** L1 #5472, L2 #5473, L3 #5474, L4 #5479, L5 #5480, L6 #5481, L7 #5482 ; l'offre : O0 #5475, O1 #5468,
O2 #5476, O3 #5477, O4 et suivants #5478 ; hors périmètre : les postes #5483, la mention `immeuble` #5484.

**Dépendances [C12].**

- Les lots de #5199 (#5250, #5251, #5252) sont fermés : L3 n'attend plus #5199.
- #5212 se disait bloqué par #5205 (la V1 de Malepierre). Aucun lot de ce design n'en dépend techniquement : c'est
  l'ordre V1 puis V2 de #5197, une priorité, pas un blocage. Le ticket #5212 le dit.
- #5218 attend #5068 : L4 l'attend donc aussi.

**Ordre.** L1 et L2 en parallèle (L1 d'abord sur les fichiers de lieu communs), puis L3. L4 après L3, O2 et #5218.
L5 à L7 sont indépendants entre eux. La table d'événements par sorte et `suspendu` naissent avec le premier de ces
lots qui fusionne. Un quartier est un `MapPlace` : il porte sa tenue comme tout lieu (#4277 D2).

## 6. Hors périmètre

- **Faire passer un lieu de Misérable à Prospère, ou de hameau à ville**, quand aucun livre ne porte sa croissance
  (§ 3.3) : laurent l'a mis de côté (« sans parler de comment on passe de misérable à prospère ni de hameau à ville », 2026-12-01). laurent la
  range en règle optionnelle (« C est laissé libre au MJ, donc pas vraiment maison », 2026-12-01) ; le relevé ne
  trouve aucune phrase qui la laisse au MJ, et seul Lustria 86 l.64 en donne une. Le ticket qui la portera tranchera
  la couche, et y ajoutera une croissance en donnée (§ 3.3) **[R15]**.
- L'instanciation d'une mention de carrière `immeuble` en établissement tenu : un ticket à ouvrir **[N10]**.
- Le tour de campagne (#5221), l'IA des compagnies (#5214), le contenu de Malepierre (#5215).
- La **Saturation des Vents de Magie** (VDM 14 l.19-22, l.111) : le moteur la lit déjà (`src/engine/magicEnvironment.ts:95`,
  `src/engine/magic.ts:672`), mais le noyau ne la fournit pas **[R17]** ; un ticket à ouvrir, qui la posera sur la
  région.
- Les deux vocabulaires de météo, `Scene.weather` (`src/data/schemas/defs-scenes/scene.ts:429-440`) et le `Weather`
  du jour de voyage (`src/data/weather.json`), que `combatFlow.ts:1109-1130` départage : un ticket à ouvrir. La
  région n'en change que le jet.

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
| Action d'une entité | `actionAuthoreeSchema` (`src/data/schemas/defs-scenes/scene.ts:177`), lue par `refusDeJouerAction` et `jouerAction` (`src/noyau/interactionsDExploration.ts:96`, `:355`) ; sans `when` propre | `minutes` | `prix`, payé avant le flow (#5468) | nœud `test` du Flow ; ses branches lisent le DR par la Condition `slThreshold` (`src/engine/flowCore.ts:335`, `src/noyau/testsDeScene.ts:231`) | le Flow |
| Service d'un lieu | `PlaceService`, gestes codés par sorte dans `gestesOfferts` (`src/noyau/lieuEnVue.ts:44-53` : boutique, repos, rumeurs, mais aussi `ouvrirLePort` avec `refusAQuai`, `ouvrirLeMarche`, et le chantier par `opensScreen`) **[D9]** ; les couchages et le repas d'une sorte s'appellent déjà `offres` (`offresDAubergeSchema`, `src/data/schemas/defs/lieux-services.ts:35`, LDB 302 ; aussi `PlaceService.rest.offres` et `Scene.rest.offres`) **[D3]** | selon l'écran | choisi dans l'écran : repos par couchage et par nuit (`restFlow.ts:605`, `:866`), panier de la boutique (`merchantFlow.ts:813-816`), soin par acte (`medicFlow.ts:230`) | rumeurs : `openPartyTest` sur une Activité (`innFlow.ts:44`) | par écran |
| Activité | `src/data/activities.json` : 96 entrées, dont 56 d'interlude ou d'auberge ; les autres sont de bataille (19), de voyage (7), de mer (4) et de site à la journée (10, `contexts: []`, Lustria 84 l.44-51) **[D7]** | une Activité (`endeavours`), budget de LDB 23 l.5 | aucun champ ; calculé par les resolvers, débité par `payWithAllocation` (`interludeFlow.ts:553` à `:1360`) | `tests` au choix (4 Activités d'interlude en proposent plusieurs), modale de jet | `outcomes` à bandes de DR ; ou un resolver |
| Effets prestataires | `medicalAid` (soigneur à fiche, tarif par acte), `castSpell` (lanceur PNJ), `openMerchant` | | | le PNJ teste | |

**Les resolvers [N5].** Sur les 96 Activités, 37 portent un resolver d'entrée (28 resolvers distincts ;
`RESOLVER_OWNER`, `src/engine/activities.ts:137-145`, en déclare 29) et 11 bandes en portent un. Sur les 56
Activités d'interlude et d'auberge : 32 portent un resolver d'entrée (23 distincts), 6 resolvers vivent dans des
bandes (`dressageAnimal`, `identifyByResearch`, `income`, `masterWeapon`, `memorizeDiscount`, `wrathOfTheGods`), et
24 n'en ont aucun, dont `penitence`, qui en porte un dans une bande.

**Doublons mesurés.** Le verdict « solvable » : `canAfford` (`src/engine/money.ts:34`) est la primitive pure,
qu'enveloppent `refusDeBourse` (`bourseFlow.ts:34`) et `noteDAubergeCouverte` ; le doublon, ce sont les sites qui
l'appellent en ligne avec leur propre message, `src/noyau/acteDeSoin.ts:216`, `src/noyau/merchantFlow.ts:396`, `:445`,
`src/noyau/dialogue.ts:108` et `src/noyau/landMarketFlow.ts:305`, `:330`
**[D8]** ; deux
formes de montant (la formule de l'op `money`, `mecanique.ts:697`, et des `moneyPartialSchema` fixes) ; quatre
entrées de Test (modale d'Activité, nœud `test`, `openPartyTest`, `tenterLeTest`) ; deux chemins vers une boutique
(`merchant` d'entité, `merchantArchetype` de service) ; deux façons d'ouvrir à un endroit (`ActivityDef.where`,
`PlaceService`) ; deux paiements en objets (`payerEnObjets`, `mecanique.ts:706`, et `paiementEnTrophees` du
roguelite, `projets/roguelite/src/noyau/hameau.ts:60`).

### 7.3 Le périmètre [N2]

L'offre couvre ce qui se **fait à un endroit contre du temps et souvent de l'argent** : les actions d'entité, les
services de lieu, et les 56 Activités d'interlude et d'auberge. Elle ne couvre pas les Activités de bataille (19,
jouées par Round dans `massBattleFlow`), de voyage (7, postes tenus pendant un trajet, `travelPostes.ts`), de mer (4,
`seaActivities.ts`) ni de site (10, à la journée, Lustria 84) **[D7]** : ce sont des **postes** d'une boucle qui a
son propre temps (le Round, l'étape, la journée de fouille), choisis à chaque pas de cette boucle, et non des choses
qu'on va chercher à un endroit. Elles restent `ActivityDef` dans `activities.json`, sous leur `contexts`.

**Les postes passent aussi au Flow (#5483, choix de Clément du 2026-12-31, cité au ticket).** Une Activité tenue par une boucle
porte sa **`resolution`** (`src/data/schemas/grammaire/resolutionDActivite.ts`) : un Flow dont la racine est son Test, et les
branches ce qu'il donne ; sans Test, la branche est donnée d'office. Un poste applique ses ops à son héros, puis sa boucle lit
l'issue avec celles des autres, ou l'écrit dans un état que le Flow du monde ne connaît pas. Elle le dit par des feuilles
qu'elle seule joue, hors de l'union `Effect`, et que `issueDActivite` (`src/engine/resolutionDActivite.ts`) lui range :

| Boucle | Ses feuilles | Ce qu'elle fait de l'issue |
|---|---|---|
| Voyage, l'Étape | `compterALEtape` | `aggregateActivityOutcomes` (`src/engine/activities.ts`) réunit les portes de groupe, les DR de camp, les cartes et les revers de 0 à N titulaires (EDOC 053 l.5) ; `bilanDeLEtape` (`src/noyau/travelPostes.ts`) cumule les fourrages ; le convoi compte ses bras (`src/noyau/convoi.ts`) |
| Bataille, le Round | `peserSurLaBataille`, `enchainerLesScenes` | la Puissance et les Tests d'une armée, selon les touches et les morts du Round, et les Scènes imposées au suivant (`peserLIssue`, `src/noyau/massBattleFlow.ts`) |
| Mer, la semaine | `commerceDOpportunite`, `cartographierLaMer`, `entrainerLEquipage`, `entretenirLeNavire` | le navire, l'équipage, la cale ou la bourse (`src/noyau/seaActivities.ts`) |
| Site, la journée | aucune : ses trouvailles sont des ops | l'issue libère la voie, clôt la fouille et marque les objets pris d'un grief (`src/noyau/sites.ts`) |
| Ouvrage à deux auteurs | `surLesCreateurs` | chacun des créateurs subit ses ops (ADE II 21 l.115) |

Trois Conditions lisent le jet et la Scène : `issueReussie`, `deDuTest` (le d100 lu, deux fouilles de site) et `faitDeBataille`.
La grammaire refuse une feuille ou une Condition de boucle hors des séquences et des `si` jugés au jet (`horsDeSaBoucle`).
Les 16 défenses et poursuites de site gardent leurs champs `defense` et `poursuite`, que lit `src/noyau/sites.ts`.

**Une Activité à cheval [D11].** `recueillir-informations` a pour `contexts` `["voyage","auberge"]` : c'est le poste
canonique du voyage (`travelPostes.ts:75`) et le geste d'auberge (`innFlow.ts:33`). Sa définition reste au poste,
dans sa `resolution` ; l'offre d'auberge le joue (son flow ouvre le Test du poste, comme `innFlow`
aujourd'hui). Son temps à l'auberge est la règle optionnelle `auberge-recueillir-informations-minutes`
(`src/data/reglesOptionnelles.json:993`), que `temps` lit (§ 7.4). Les 55 autres entrées migrent.

### 7.4 La forme

**L'offre est l'action authorée étendue** ; il n'y en a pas d'autre.

`Offre = { id, label?, when?, refus?, choix?, temps, prix?, flow, consume?, unique? }`

- **Le preneur [D2].** Une offre se prend par un héros, le **preneur** : les 56 Activités se jouent chacune par un
  héros, dont le budget d'Activités est le sien (LDB 23 l.5). Aujourd'hui, `cibleDeFeuilleSchema`
  (`src/data/schemas/grammaire/mecanique.ts:1469`) n'a pas de cible pour lui, et `jouerAction(entityId, actionId)`
  (`src/noyau/actionsDuNoyau.ts:284`) ne reçoit pas de héros. Prendre une offre reçoit donc le preneur, facultatif,
  en dernier argument (`.claude/rules/verbes-du-noyau.md`) ; absent, c'est le meneur (`meneurDuMonde`,
  `src/noyau/monde/combatants.ts:241`). À l'interlude, c'est le héros de la fenêtre de choix
  (`fenetreChoisir('interlude', …)`, `src/noyau/interludeFlow.ts:145`), dont `choix` est un axe. Le preneur est une
  variante de `cibleDeFeuilleSchema` (le `on` des feuilles d'op) **et** de `partySelectorSchema`
  (`src/data/schemas/grammaire/mecanique.ts:1493`, que lisent les Conditions `skill`, `talent`, `career`, `status`…),
  résolue à la prise comme `testeur` l'est déjà (`src/engine/flowCore.ts:784-792`) **[R1, R4]**. `testeur` reste le
  héros qui a jeté le Test, qui n'est pas toujours le preneur (Test de groupe).
- **`choix?` : la cible choisie à la prise [D2, R2].** Une entrée désignée, Caractéristique, Compétence, Talent ou
  objet du catalogue, choisie par le joueur au moment de prendre l'offre, parmi celles qu'une Condition admet. Trois
  cas réels : le tuteur d'*Apprentissage* (le Talent ; son prix est « 2D10 pistoles d'argent par 100PX que coûte
  l'achat du Talent », LDB 23 l.72), l'*Entraînement* (« dans une Compétence ou une Caractéristique », LDB 23 l.134 ;
  `entrainementTutorCost`, `src/engine/activities.ts:667`, et la variante `caracteristique`, `:686-689`) et
  *Réunir des ingrédients* (la potion, dont la Difficulté des ingrédients fixe le Test, VDM 12 l.149).
  Les formules de `prix` et de `temps`, `when` et le Flow lisent ce choix. Le prix du tuteur reste ainsi **fixé avant
  le flow** : le choix précède le paiement.
- `temps` : `{ minutes }` (exploration, l'actuel `minutes`) ou `{ activites }` (interlude, LDB 23 l.5, l'actuel
  `endeavours`). La valeur est une formule : elle peut lire une règle optionnelle (le temps de
  `recueillir-informations` à l'auberge, § 7.3). Le temps en Activités passe par la lecture existante
  `coutDeLActivite` (`src/noyau/verdictsDInterlude.ts:127`), qui l'annule quand la période offre l'Activité (`offreDe`,
  CRB 047) ou quand l'expert connu se consulte librement (`consultationLibre`, LDB 23 l.126), et l'ajuste des
  modificateurs `coutDActivite` de la période ; elle lit le preneur **[D6]**.
- `when` / `refus` : la paire `Acces` des routes et des services (#4277 B3) **[C9]**.
- `flow` : le Flow de scène, seul porteur des issues.
- `prix?` : **un prix fixé avant le flow [N3]**. Un montant d'argent en formule (celle de l'op `money` ; elle peut
  tirer un dé, comme le tuteur), des objets s'il y en a, et son payeur (le preneur par défaut, un héros désigné, le
  groupe, ou la portée `compagnie`). Le noyau le juge par le refus de l'offre, l'encaisse, puis joue le flow : une
  offre à prix fixe ne recopie pas son paiement dans son flow. Un prix tiré au dé se juge dans cet ordre **[R3]** :
  le refus pur de l'offre ; le dé du prix, jeté par la porte des jets (`openRoll`, dé de monde ; le `battleRng()`
  d'aujourd'hui, `src/noyau/interludeFlow.ts:1124-1128`, `:1176-1178`, est une dette que le lot solde) ; le verdict
  de `bourseFlow` sur le montant tiré ; un refus à ce point ne consomme pas l'Activité. C'est le cas du tuteur, de la réputation, de
  *Build Gang*, de *Construction*, des miracles du roguelite et de l'offre qui développe. Comme le temps, le prix
  passe par les lectures de la période qui le modulent (`pctDuTuteur` de l'op `modificateurDActivite`, l'op
  `rabaisDIntermede`) **[D6]**.
- **Un prix choisi dans le flow** ne peut pas être payé avant : il se paie là où il se choisit, par l'op `money` ou
  l'op `payerEnObjets` dans un flow, ou par l'écran qui compose le panier. Ce sont le couchage du repos, le panier, le
  soin par acte, le dépôt
  bancaire (LDB 23 l.164-170) et le dépôt du *Mécénat* (ACE 12 l.49) **[D5]**. Le plancher d'un montant choisi
  (`minInvest` du *Mécénat*) est un refus de l'offre (Condition `money`) et un paramètre de l'Effet de dépôt, pas un
  `prix`.
- **Un apport choisi à la composition** : l'apport d'une Entreprise (« At a minimum, Character must pay 10% », ADE3 06
  l.24) est un axe de la composition d'interlude, par associé, payé à la prise de l'Activité par l'allocation de
  `prixDeLaComposition` (#5481).
- **Un temps choisi dans le flow [D11]** (les nuits du repos) avance l'horloge là où il se choisit, comme le prix
  choisi.
- **Une seule couture de paiement** : le prix de l'offre, l'op `money`, l'op `payerEnObjets` et les écrans à panier
  passent tous par `bourseFlow`. `canAfford` reste la primitive pure ; un seul refus de solvabilité, celui de
  `bourseFlow`, remplace les appels en ligne qui portent leur propre message (§ 7.2) **[D8]**.
- **Les gains** du roguelite (`argentAuGroupe`, `projets/roguelite/src/noyau/hameau.ts`) passent par l'op `money`
  directe, pas au `prix` **[D12]**.
- **Les objets [N6]** se paient par `payerEnObjets` (tout ou rien, avec une portée) ; `paiementEnTrophees`
  disparaît. Payer en fret n'a pas d'op aujourd'hui : `payerEnObjets` s'étend au fret dans L5, son premier cas (le
  bois d'une colonie).

**Trois porteurs, une seule forme.**

| Porteur | Où | Ce qu'il remplace |
|---|---|---|
| Une entité (PNJ, objet) | `usable.actions` | l'action authorée |
| Un nœud de lieu (`RefDeLieu`) : agglomération, quartier, établissement | `offres` du nœud | les gestes codés par sorte (`gestesOfferts`, ses six branches) ; `ActivityDef.where` (une Activité « à Altdorf » est une offre du lieu Altdorf) |
| Le catalogue d'interlude | les entrées d'interlude et d'auberge de `activities.json` | les Activités sans lieu |

**Le nom [D3].** Le champ `offres` existant des sortes, de `PlaceService.rest` et de `Scene.rest` (couchages et
repas, LDB 302) devient `couchages`, les paramètres de l'offre de repos ; `offres` désigne désormais l'offre.

Une sorte d'établissement (`lieux-services.json`) déclare ses **offres par défaut** en donnée : l'auberge offre le
repos et les rumeurs, le forgeron la boutique, le port et le marché leur entrée (`ouvrirLePort` et son refus à quai
deviennent l'accès de l'offre), le chantier naval la sienne **[D9]**. Le temple et la guilde n'en ont aucune par
défaut **[N7, D10]** : le RAW n'y vend pas de service. Il n'en parle qu'en passant : un « modeste don au Temple de
Verena du coin » est l'un des moyens de convaincre un expert (LDB 23 l.120), une offrande au temple rend un point de
Détermination quand le MJ le décide (LDB 17 l.83), et la *Recherche de savoir* exige l'accès à « une bibliothèque,
[…] les registres d'une Guilde ou un Temple de Verena » (LDB 23 l.224). Ce dernier devient une condition d'accès de
l'offre, qui lit une guilde ou un temple de Verena au lieu ; une campagne ou un projet pose les siennes (les Larmes de Shallya du
roguelite sont une valeur d'adaptation). Leur `desc` d'attente (`lieux-services.json:68`, `:87`) disparaît. Un
établissement ajoute ses offres ; un niveau les `apporte` (§ 3.3). Le noyau fournit **l'offre qui développe** un
nœud (son prix est le coût du niveau suivant) et **l'offre qui bâtit** une sorte dans un lieu (son prix est le coût
du niveau 1 de cette sorte), une par sorte **[N8]**.

**Les bandes de DR [N1].** Les branches d'un nœud `test` lisent déjà le DR par la Condition `slThreshold` : une
bande d'Activité (`minSL`, `maxSL`) s'écrit `si slThreshold` dans la branche. Le Flow ne gagne aucune forme pour
cela. N'entre au vocabulaire que ce qu'aucune Condition ne lit **[D1]** : la **Maladresse**. Quatre bandes
`on: "maladresse"` sont dans le périmètre (`penitence`, `brasser-une-potion`, `alchimie-ordinaire`,
`haute-alchimie`) ; une telle bande remplace toute autre issue (`matchOutcomes`, `src/engine/activities.ts:174-177`),
et la branche du nœud `test` ne reçoit aujourd'hui que le DR (`src/noyau/testsDeScene.ts:231`). O3 pose une Condition
de Maladresse, lue en tête de la branche `echec`. `palier` et `jet` ne servent que des postes, qui
passent au Flow à leur tour (§ 7.3).

**Les resolvers deviennent des Effets.** Chaque logique propre (test étendu et sa progression, tuteur tiré au dé,
revenu au Statut, dépôt bancaire, commande différée, réputation, dissension en deux temps, dressage, identification,
passage de niveau et changement de carrière) devient un Effet du Flow, au vocabulaire de `effectSchema`, appelé par
le flow de son offre. Le champ `resolver` disparaît des entrées d'interlude et d'auberge ; `ActivityResolver` ne
garde que ceux des quatre postes de mer (§ 7.3) ; un fourrage se dit par son champ `fourrage`.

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
| `endeavours` (2), `consultationLibre` (1) | `temps: { activites }`, lu par `coutDeLActivite` qui garde la consultation libre **[D6]** |
| `minInvest` (1) | un refus de l'offre (Condition `money`) et le paramètre de l'Effet de dépôt du *Mécénat* **[D5]** |
| `stake`, `stakeForm` (39) | affichage de l'enjeu, porté par l'offre |
| `rule` (1) | `when` (règle optionnelle) |
| `classGate` (12) | le Test : il ne fait que durcir la Difficulté hors de la classe (`classGatedDifficulty`, `src/engine/activities.ts:345-357`), il n'interdit rien ; une Difficulté selon la classe de carrière du preneur, dont O3 mesure la lecture (aucune Condition ne lit la classe aujourd'hui) **[D6]** |
| `blocked` (8) | reste un marqueur de blocage de l'offre, lu par le même refus |
| `tests` (39, dont 4 à plusieurs choix), `difficulty` (6), `testMods` (1) | le nœud `test` ; plusieurs Tests au choix : un nœud `choix` devant les nœuds `test` |
| `outcomes` (24) : `on`, `minSL`, `maxSL`, `ops`, `note`, `payoutPct`, `resolver` | branches `reussite`/`echec`, `si slThreshold`, `si` Maladresse en tête d'`echec` **[D1]**, Effets ; `payoutPct` et le resolver de bande deviennent un paramètre de l'Effet de la famille (revenu, colère des dieux) |
| `onSuccess` (4) | la branche `reussite` |
| `resolver` (32) | un Effet par famille (O4 et suivants) |
| `expert: trouve` (2, sans resolver) | une op dans la branche `reussite` qui fait connaître l'expert au preneur (`Combatant.expertConnu`) **[D4]** |
| `expert: requis`, `pourAvancee` (2, à resolver) | `when` : une Condition sur l'expert connu du preneur ; `pourAvancee` lit aussi le caractère Avancé de la Compétence choisie (`choix`) |
| `faveurDue` (1) | une op dans la branche `reussite` : la Faveur que le preneur doit à l'expert (CRB 048 l.92) **[D4]** |
| `sousLEffet` (1) | `when` : une Condition sur l'effet durable du preneur ; la levée reste l'op `leverLEffetDurable` de sa branche **[D4]** |
| `worldRolls` (1, `mendier`) | un dé de monde dans le flow, après le nœud `test` : son pourcentage (une règle optionnelle) et ses ops gardées par Condition **[D4]** |
| l'Exténué d'un échec et l'issue d'Étape (1, `recueillir-informations`) | restent au poste, dans sa `resolution`, que l'offre d'auberge joue (§ 7.3) **[D4, D11]** |
| `compteCommeRevenus` (2), `recettes`, `materiauxDeConstruction`, `difficulteDeConstruction`, `commandeDeConstruction` (2) | entrées à resolver : paramètres de l'Effet de leur famille, vérifiés à son lot |

### 7.6 Lots de l'offre

| Lot | Contenu | Bloqué par |
|---|---|---|
| O0 Jugement | ronde 1 faite (D1 à D12, intégrés) ; ronde 2 sur D2 seul, avec la région | — |
| O1 = #5468 | le `prix` de l'action authorée, payé avant son flow, par le meneur faute de preneur (né en O2) **[R4]** ; la fabrique de bourse du roguelite disparaît | (fil des soins) |
| O2 L'offre au lieu | le preneur et `choix` ; `when`/`refus` et `temps` sur l'offre ; l'ancien `offres` devient `couchages` **[D3]** ; `offres` sur les nœuds de lieu et les sortes ; `gestesOfferts` lit les offres ; boutique, repos, rumeurs, port, marché et chantier passent en offres **[D9]** ; `merchantArchetype` et `merchant` ne font plus qu'un chemin ; les appels en ligne de `canAfford` passent au refus de `bourseFlow` **[D8]** ; `paiementEnTrophees` disparaît | O0, O1, L2 |
| O3 L'interlude | `temps: { activites }` par `coutDeLActivite` ; le catalogue d'interlude lit les offres ; la Condition de Maladresse **[D1]** ; la Difficulté selon la classe de carrière **[D6]** ; les destinations des champs du § 7.5 **[D4]** ; les 23 Activités d'interlude sans resolver ni resolver de bande migrent (`penitence` part avec la colère des dieux) ; l'offre d'auberge joue `recueillir-informations` **[D11]** ; `where` disparaît | O2 |
| O4 à On, par famille de resolvers | chaque famille devient un ou des Effets, ses Activités migrent ; découpage en lots de fichiers disjoints au démarrage d'O4 | O3 |
| Dernier lot | sonde : aucune entrée d'interlude ou d'auberge de `activities.json` ne porte `resolver`, ni à l'entrée ni dans une bande (`outcomes[].resolver`) **[D12]** | O4 à On |
