# Spec #5481 — Les Entreprises d'ADE3 (lot L6 du lieu unique)

Ticket: #5481

## Reprise (2026-12-09)

État à la reprise, par lot du Découpage :

- **A, B, C, D1 et D2** : livrés par la PR #6629 (`chantier/5481`), qui verse ce plan. Les Révisions 1 à 11
  ci-dessous sont les décisions jugées ; le code les suit.
- **E (région)** : spec rédigée, section « Lot E — détail » en fin de fichier, **non jugée** (la ronde 1 du juge a été
  arrêtée avant son rendu). Elle se juge avant tout code. Depuis sa rédaction, `main` a reçu `MondeEnLecture.trajet`
  (`engine/factions.ts`, la route et la lignée de régions du groupe en route, EDOC 08 l.163) : E1 s'y raccorde au lieu
  d'ouvrir un `regionsDuGroupe` parallèle.
- **F (règles spéciales par gabarit)** : non spécifié. Contenu au Découpage, avec les ajouts des Révisions 10-11 (Temple
  AE2, bonus social +20 contre les Groupes avec Knightly 14 l.19 par `socialMod`, Temple AE1 laïc en omission au
  manifeste, entrée 38 de `src/data/raw.manifest.json`).
- **Solde** (`.claude/soldes/5481.md`, à écrire à la dernière PR) : omissions documentées (s'associer, prose de l'Atelier
  contre sa table, champ `entreprise` d'auteur, combine désespérée de 01-02, refus d'une remise en 24-26, Temple AE1
  laïc) et le changement de manifeste de #5064.
- #5482 (gang de DSLF) : `fonder` et la sorte d'organisation y naissent, pas ici (courrier du 2026-12-08 sur #5482).

Fil : https://claude.ai/code/project/chan_01WKJrT9hnXuNNoVYuJCqWJP?thread=cmsg_01WKJrT9hnXuNNoVYuJCqWJP14VpnvG3JChsFpuMqcBoQG · `chantier/5481`
Base : `chantier/5480` à `ee2092af99` (PR #6542, contient `origin/main` à `4724796605`) ; la branche `chantier/5481` part
de `origin/main` après la fusion de #6542.
Design : `docs/plans/2026-12-01-lieu-unique.md` § 3.3, § 3.4, § 3.6, § 3.8, § 4 (l.427-430), § 7.4 (l.604-607).
Source : `Source/Archives of the Empire - Volume III/05` à `20` (ADE3, VO autorisée pour son périmètre).
Inventaire mesuré : `docs/plans/2026-12-08-entreprises-ade3-inventaire.md` (§ 1 le RAW par mécanique, § 2 l'existant, § 3 les manques).
Couche : **système** (règles d'un livre). Les silences du livre sont tranchés au plus juste en valeur maison
révisable (doctrine `user-doctrine-regle-laissee-ouverte-tranchee-au-plus-juste`), tagués `maison`.

## Qualification

- **But réel** : qu'un héros fonde ou rachète une Entreprise d'ADE3, s'endette auprès d'un créancier, en tire ses
  revenus, la développe sur quatre niveaux, subisse ses événements, et que la forme serve aux projets (le hameau du
  roguelite développe déjà ses établissements par les mêmes niveaux).
- **Livrable** : une PR par lot sur `chantier/5481`, la dernière portant le solde `.claude/soldes/5481.md`.
- **Critère de fini** : chaque point de l'Attendu du ticket joué par un banc (`*.hors-store.test.ts`, fixtures
  `catalogueAvec`), typecheck complet, `docs:check`, `test:perimetre`, CI verte.
- **Ce qui ne change pas** : la monnaie par héros et `bourseFlow` ; aucun inventaire de groupe ; aucune migration de save ;
  `niveaux` / `developper` / `batir` / l'offre qui développe (#5479) ; la composition d'interlude (`flowDeLActivite`) ;
  la table remplaçante (`tableQuiRemplace`, #5480).
- **Irréversible** : aucun.

## Correction de l'Attendu du ticket

- « Le coût en Activités de l'Expansion : silence d'ADE3 08 l.5-9 » est faux. 08 l.5 : « Expansion also costs an
  Endeavour for the Character taking the lead in Expanding the Enterprise. » Une Activité, du meneur, sans Test (le
  texte n'en nomme aucun). Ce n'est pas une valeur maison.

## Décisions de structure (à juger)

### S1. Les dix gabarits sont des sortes d'établissement ; aucune faction fondée

Le design (§ 4 l.429-430) et le ticket rangent *Criminal Gang*, *Courier Service* et *Noble Estate* en faction d'une
sorte d'organisation, créée par `fonder`. Proposition : **les dix sont des sortes d'établissement** (`lieux-services.json`,
4 niveaux), bâties par `batir` au lieu du groupe ; le **territoire** de ceux qui en ont un est une **région** de la carte,
désignée à la fondation.

- Chaque gabarit a un local au niveau 1 : dépôt (10 l.19), atelier (11 l.17), repaire (12 l.17), lieu de culte (13 l.17),
  chapitre (14 l.17), taverne (15 l.17), étal (16 l.17), une ferme ou une loge du domaine (17 l.17), chariot puis lieu
  permanent au N3 (18 l.17, l.25), imprimerie (19 l.17).
- Ce que la faction apportait (un territoire = l'ensemble des nœuds tenus) se lit plus simplement par la région désignée :
  bonus du *Courier Service* (10 l.21, l.27) « within the area », turf du gang (12 l.17, l.23-29), domaine noble (17 l.25,
  l.29). La tenue d'une région par le héros au N3 du domaine (17 l.25) passe par le `Tenant` existant
  (`{ compagnie }`), sans faction neuve.
- Une faction fondée en cours de partie demanderait une entrée de catalogue créée à l'exécution (le catalogue n'en a
  aucune aujourd'hui, `EtatDeJeu` ne porte que `attitudes` et `tenants`). Aucun lecteur d'ADE3 ne l'exige.
- `fonder` et la sorte d'organisation ne naissent pas ici : leur premier lecteur est le gang de DSLF (Muscle, Ressources,
  Influence, DSLF 059 l.15-21), #5482, qui reçoit un courrier. L'Atlas confirme deux échelles distinctes
  (`docs/raw/4e/crime-organise.md:172`).
- Le design se corrige (`docs/plans/2026-12-01-lieu-unique.md` § 3.4 « Niveau », § 3.6 ligne `fonder`, § 4 l.427, l.430,
  § 5 L6/L7) dans le commit du lot A.

### S2. L'état d'une Entreprise : `EtatDeJeu.entreprises`, clé du nœud

- Une Entreprise est un établissement dont la sorte déclare du crédit (S3). Son état joué vit dans
  `EtatDeJeu.entreprises: Record<CleDuNoeud, Entreprise>` (clé `cleDuNoeud(RefDeLieu)`, comme `tenants`), pas sur
  `PlaceService` : ce sont des valeurs de partie, sans saisie d'auteur (aucun écrivain d'éditeur à créer).
- `Entreprise = { investi: Record<IdDeHeros, number>; dette?: Dette; region?: IdDeRegion }` ; `Dette = { montant: number;
  creancier: string (S4); impayes: 0 | 1 | 2 }`, montants en sous de cuivre.
  - `investi` : ce que chaque héros a payé (fondation et Expansions). Il porte les associés (06 l.22) et les seuils des
    règles spéciales (« invested at least 1 gold crown », 12 l.19, 14 l.19 ; « 6 brass pennies », 17 l.19, 18 l.19 ;
    « 1 silver shilling », 19 l.19). Investisseurs = clés de `investi`.
  - `dette` absente : aucune dette, aucun intérêt (06 l.36). Elle s'efface au remboursement complet.
  - Le tenant du nœud reste la compagnie du groupe qui bâtit (`batir`, inchangé) : le `Tenant` ne devient pas pluriel.
    Le design (§ 3.4 « L6 étend le tenant à plusieurs héros ») se corrige : les associés sont les investisseurs.

### S3. Le crédit par niveau, verbatim du livre

`niveauDEtablissementSchema` (`src/data/schemas/grammaire/etablissement.ts`) gagne `credit?: { minimum: montant; interet:
montant }`. Présent : un créancier peut financer ce niveau, l'apport du héros est au moins `minimum`, et tant qu'une dette
court, l'intérêt dû est celui du **plus haut niveau atteint dont la dette court** (« Until all Debt is repaid, Interest
Payments are made at the new Expanded rate », 09 l.103). Les valeurs sont celles du livre (inventaire § 1.6), pas un
10 % calculé : le Gang fonde à `minimum` 0 (12 l.9). Le validateur refuse `minimum` > `cout.montant`. Les niveaux de
Lustria et du roguelite n'en portent pas.

### S4. Le créancier (question au juge)

Le livre laisse le créancier au MJ (07 l.7) et en suggère quatre par gabarit : ce sont des **personnes nommées**, pas des
organisations (15 l.13 : « Irmalinda Bek, stern village matriarch; Randall Wurterkunst, exploitative franchise landlord;
… » ; 10 l.13 : « Heilwig Foxe, postmaster general and Imperial spy; … »), plus la créancière d'exemple Grafina von
Wallenstein (20 l.21). Le ticket demande `Favor.owedTo` en `IdDeFaction` « si le créancier en est une ».

Proposition au plus juste : **le créancier est un nom**. La sorte déclare `creanciers: string[]`, les suggestions
verbatim de son gabarit, plus Grafina pour les dix ; le joueur en choisit un à l'emprunt (M6 : choix joueur). `Dette.creancier`
et `Favor.owedTo` restent des chaînes : aucun créancier d'ADE3 n'est une faction, donc la condition du ticket
(« si le créancier en est une ») ne se présente pas, et aucun lecteur ne lit une Faveur par faction. *New Creditor*
(09 l.63) remplace le nom par un autre de la liste.

Alternative rejetée : une entrée de `factions.json` par créancier (41 personnes en factions, sans relation, sans membre ni
territoire) : une faction n'est pas une personne (design § 3.4).

### S5. Les silences tranchés au plus juste (valeurs maison, révisables)

| # | Silence | Tranché | Pourquoi |
|---|---|---|---|
| M1 | Part de chaque associé à la fondation et à l'Expansion (06 l.22, l.24) | chacun choisit son apport à la composition ; la somme des apports ≥ `minimum` | « paying collectively » (06 l.24) |
| M2 | Qui paie l'intérêt (06 l.36 « the Characters invested ») | les investisseurs, comme un prix `payeur: groupe` restreint à eux (`bourseFlow`) | même lecture |
| M3 | Intérêt payé en partie (07 l.23) | tout ou rien : un intérêt non payé en entier est manqué, rien n'est prélevé | « unable to afford… in full » |
| M4 | Remise à zéro du compteur d'impayés (07 l.27-29) | jamais tant que la dette court ; le compteur s'efface avec la dette | le texte compte « first, second, third » sans remise |
| M5 | « manage » (06 l.22) | un investisseur gère : un héros n'est investisseur que d'une Entreprise | aucun autre rôle dans le livre ; *Co-Ownership* (09 l.95) fait un « co-owner » |
| M6 | Choix du créancier entre les branches d'un palier (07 l.27-29) | le joueur choisit entre les branches chiffrées du palier ; les branches narratives (jambes cassées, politiciens, prison) sont omises et documentées | règle 7 d'AGENTS.md : choix joueur |
| M7 | Le créancier d'une Expansion (§ 1.4) | celui de la dette en cours ; sans dette, un neuf au choix (S4) | aucune dette à deux créanciers dans le livre |
| M8 | Produit d'un Trapping saisi ou vendu (07 l.28, 09 l.11) | au créancier, sans réduire la dette | « debt collectors to take… » ; « All outstanding Debts remain » (09 l.11) |

Chaque M se déclare par une règle optionnelle à valeur maison (`docs/regles-optionnelles.md`) seulement quand il a deux
valeurs jouables ; sinon c'est une constante sourcée au code, avec sa réf et le tag `maison` dans le commentaire.

## Découpage

| Lot | Contenu | Dépend de |
|---|---|---|
| **A** Fonder, la dette, l'Expansion | S1-S3, les dix sortes (niveaux, coût, crédit), Activité *Fonder une Entreprise* (apport composé, reste en dette, créancier), intérêt à la clôture, Activité *Rembourser*, Expansion à crédit refusée sous dette, une Entreprise par héros, investisseurs | — |
| **B** Impayés et créancier | S4, trois paliers (07 l.27-29) et leurs branches (M6), Faveurs au créancier, saisie du Trapping le plus précieux, perte de l'Entreprise ; Grafina ; Étape 5 de la création (06 l.20) | A |
| **C** Sources de revenu | `apporte.sources` par niveau (Compétence, Statut), Revenus et Gain avec l'Entreprise au Statut de la Source (06 l.40), relevé de Statut par niveau ; limites d'usage (10 l.17, 18 l.27, 19 l.25) | A |
| **D** Événements | table d'ADE3 09 au choix d'un investisseur, une par Entreprise (09 l.5), rangées 55-60 par sorte, exclusions du Gang (12 l.53) ; niveau suspendu (*Looming Bankruptcy*) ; `developper.sens: -1` (*Breakup*) ; rachat | A, B, C |
| **E** Région | `Region.etendue`, `Region.terreTenue` et leurs écrivains d'éditeur ; bonus de voyage du *Courier Service* ; domaine noble (17 l.25, l.49, l.53) | A |
| **F** Règles spéciales par gabarit | les règles spéciales et les Trappings de chaque niveau des dix gabarits | A, C |

Le détail de B à F s'écrit après le lot A, chacun jugé avant d'être codé, comme pour #5480.

## Lot A — détail

### A1. Les dix sortes (données)
- Dix entrées de `src/data/lieux-services.json`, `source` ADE3 et chapitre : `service-de-coursiers` (10),
  `atelier-d-artisan` (11), `bande-criminelle` (12), `temple` (13), `ordre-de-chevalerie` (14), `taverne` (15 ; la sorte
  `taverne` existe sans niveaux : elle reçoit les niveaux d'ADE3, sans nouvelle sorte), `etal-de-marche` (16),
  `domaine-noble` (17), `troupe-de-spectacle` (18), `maison-d-edition` (19). Les ids finaux suivent
  `docs/ajouter-une-donnee.md` (grep des variantes avant).
- Quatre niveaux chacun : `cout.montant` et `credit { minimum, interet }` verbatim (inventaire § 1.6), `payeur: heros`.
- Anomalies de la Source (inventaire § 1.10) : la prose fait foi contre la table d'exemple du *Crafting Workshop*
  (11 l.39-44, illustration) ; l'intérêt décroissant de la Troupe (18 l.27) et le N4 de la Maison d'édition (19 l.25) se
  saisissent tels quels.

### A2. L'état (S2) et sa lecture
- `EtatDeJeu.entreprises`, sauvé avec l'état, vide à la partie neuve ; lectures pures dans `src/noyau/entreprises.ts` :
  `entrepriseDe(s, ref)`, `investisseurs(s, ref)`, `entrepriseDuHeros(s, heroId)`, `interetDu(s, ref)` (S3).

### A3. Fonder (06 l.20, l.24 ; 07 l.13)
- Activité d'interlude *Fonder une Entreprise* (`activities.json`, `temps.activites: 1`) : composition = la sorte (parmi
  celles à `credit`), l'apport de chaque héros preneur (borné par sa bourse ; somme ≥ `minimum` du N1, ≤ `cout`), le
  créancier (S4) si la somme < `cout`. Flow : `batir` (inchangé), puis une op `fonderLEntreprise` qui écrit
  `investi` et la `dette` (`cout − apports`). L'apport se paie dans le flow par `bourseFlow` (design § 7.4 l.604-607).
- Refus : un héros preneur déjà investisseur d'une autre Entreprise (M5, 06 l.22) ; somme < `minimum` (06 l.24).
- *For Sale* (06 l.52) : un exemple à vendre se rachète au même coût ; il n'a pas de règle de plus et n'entre pas en
  données (matière de scénario).

### A4. L'intérêt à la clôture (07 l.19)
- `cloreLInterlude` : après les Événements et les Activités, **avant** le débit des `gaspillages`, chaque Entreprise
  endettée prélève `interetDu` aux investisseurs (M2). Non payé en entier (M3) : `impayes` + 1 et une entrée de journal ;
  les conséquences du palier sont au lot B (A pose seulement le compteur).
- L'intérêt n'amortit pas la dette (07 l.19).

### A5. Rembourser (07 l.15)
- Activité *Rembourser sa dette* (`temps.activites: 1`) : montant composé, de 1 sou à `dette.montant`, payé par le
  preneur, qui doit être investisseur ; à 0, `dette` s'efface (M4).

### A6. Développer une Entreprise (08 l.5-9)
- L'offre qui développe (`offreQuiDeveloppe`) d'un établissement à `credit` : refusée tant que `dette` court (08 l.9) ;
  coûte 1 Activité au meneur (08 l.5) ; son prix accepte un apport composé ≥ `credit.minimum` du niveau suivant, le
  reste s'ajoutant à la dette auprès du créancier en cours (M7, 09 l.103). Le meneur doit être investisseur ; son
  apport s'ajoute à `investi`.
- Un établissement sans `credit` garde l'offre de #5479 inchangée (Lustria, roguelite).

### A7. Preuves du lot A
- Banc `entreprises.hors-store.test.ts` : fonder à l'apport minimal (dette = coût − apport) ; refus sous le minimum ;
  refus d'un héros déjà investisseur ; deux associés aux apports différents ; intérêt prélevé à la clôture avant le
  gaspillage (le liquide restant le paie) ; intérêt manqué (bourses insuffisantes) : rien prélevé, `impayes` 1 ;
  remboursement partiel puis total (dette effacée, plus d'intérêt) ; Expansion refusée sous dette, puis à crédit avec
  l'intérêt du N2 ; Gang fondé à apport 0.
- Mutation rouge puis verte : l'ordre intérêt / gaspillage ; le refus d'Expansion sous dette.
- Validateur : `minimum` > `cout` refusé.
- Typecheck complet, `docs:check` (design corrigé, vocabulaire), `test:perimetre`.

## Hors périmètre

- `fonder`, la sorte d'organisation et le gang de DSLF : #5482 (courrier au ticket, S1).
- Le Codex des Entreprises (fiche lisible des gabarits) : aucun écran demandé par le ticket ; l'hôte Godot lit l'état par
  la projection existante des établissements.

## Questions au juge

1. S1 : les dix en établissements, territoire par région, sans faction fondée ni `fonder` : la correction du design
   tient-elle, ou un lecteur d'ADE3 exige-t-il la faction ?
2. S2 : l'état hors de `PlaceService` et les associés par `investi` plutôt qu'un `Tenant` pluriel.
3. S4 : le créancier en nom (suggestions verbatim de la sorte et Grafina), `owedTo` inchangé : la lecture du ticket
   tient-elle ?
4. S5 : chaque M est-il le plus juste, et lequel demande une règle optionnelle plutôt qu'une constante ?
5. Lot A : l'apport composé par héros dans la composition d'interlude est-il la bonne couture (design § 7.4), et
   l'Expansion par l'offre qui développe (prix composé) plutôt qu'une Activité à part ?

## Révision 0 (2026-12-08, avant le retour du juge) : tout par données, ops et Flows

laurent, 2026-12-08 : « Toi aussi tu tente de réinventer la roue malgres le data driven, les ops et les flow ? »
Relu dans ce sens, trois points du lot A et des lots B-C codaient ce que les données, les ops et les Flows portent :

- **R0-1. Le seul neuf du noyau est la dette.** Elle a un état (`EtatDeJeu.entreprises`, S2) et trois ops du monde déclarées
  (`DECLARATIONS_D_OPS`, refus pur `refusDOpDuMonde`) : `emprunter { montant, creancier }` (crée ou accroît la dette du nœud
  de l'Entreprise et écrit `investi`), `rembourser { montant }`, `payerLInteret`. Fonder, Rembourser et l'Expansion sont des
  Activités et une offre **en données** dont le Flow compose `batir` / l'offre qui développe, l'op `money` (l'apport, par
  `bourseFlow`) et ces ops. Aucune « op fonderLEntreprise » (A3 corrigé) ; aucune logique de fondation dans le code.
- **R0-2. L'intérêt à la clôture est un Flow déclaré**, pas un prélèvement codé dans `cloreLInterlude`. Le seul ajout à la
  clôture est le moment où il se joue (07 l.19 : après les Activités, avant le débit des `gaspillages`) ; ce qu'il fait
  (`payerLInteret`, puis le palier d'impayé) vit en données. A4 corrigé.
- **R0-3. Les paliers d'impayé (lot B) sont des Flows en données**, un par palier, sur une table ou une collection éditable :
  un choix (`kind: choice`) entre les branches chiffrées (M6), faites d'ops existantes (`faveurAcquise` pour la Faveur,
  l'intérêt suivant majoré, la saisie, la perte de l'établissement). Le code ne connaît que le compteur `impayes`.
- **R0-4. Le Statut d'une Source (lot C)** étend l'op existante `revenusDIntermede` (aujourd'hui `standing` s'ajoute ; il
  manque le palier Laiton/Argent/Or substitué, 06 l.40), au lieu d'un mécanisme parallèle.
- **R0-5. Inventaire de réutilisation exigé de chaque lot** : avant tout symbole neuf, le brief liste les ops, Effets,
  Conditions et Flows existants qui couvrent le besoin (`docs/vocabulaire-mecanique.md`, `docs/primitives.md`), comme le
  lot F de #5480.

## Révision 1 (2026-12-08), après la ronde 1 (CORRIGER, 4 bloquants, 9 à corriger, 5 notes, tous intégrés)

Cette révision prime sur S1-S5, A1-A7 et la Révision 0 là où elles diffèrent.

### Bloquants
- **B1 → `investi` compte les quatre paiements** : « (as Start-Up Costs, Expansion Costs, Debt Repayments or Interest
  Payments) » (12 l.19, 14 l.19, 17 l.19, 18 l.19, 19 l.19). L'apport à la fondation, l'apport à l'Expansion, chaque
  remboursement et chaque intérêt payé s'ajoutent à `investi[heroId]` du payeur. Le banc le vérifie après un intérêt et
  après un remboursement.
- **B2 → ids distincts.** Les dix sortes d'ADE3 sont neuves, préfixe `entreprise-` (`entreprise-coursiers`,
  `entreprise-atelier`, `entreprise-bande`, `entreprise-temple`, `entreprise-ordre`, `entreprise-taverne`,
  `entreprise-etal`, `entreprise-domaine`, `entreprise-troupe`, `entreprise-edition`) ; les sortes d'auteur `taverne` et
  `temple` restent intactes (83 tavernes, 14 temples de projets). Banc : une taverne d'auteur n'a ni offre « développer »
  ni compte changé (la sonde du juge, promue en test).
- **B3 → l'Expansion est une Activité.** *Développer son Entreprise* (`temps.activites: 1`, 08 l.5), même composition que
  *Fonder* ; la cible est l'Entreprise du preneur (`entrepriseDuHeros`, M5) ; son flow est l'Effet `developper`.
  `offreQuiDeveloppe` n'est pas offerte pour une sorte dont le niveau suivant porte `credit` (`worldMap.ts:607-617`).
  *Merger Opportunity* (lot D) passera par l'op existante `activiteOfferte`.
- **B4 → la couture de l'apport.**
  - La composition gagne un axe `apports: Record<IdDeHeros, number>` (sous de cuivre), chaque apport borné par la bourse
    de son héros, la somme bornée par `[credit.minimum, cout]` ; un apport < `cout` exige le choix d'un créancier
    (`creancier`). Seul le preneur dépense l'Activité (06 l.20). Payé à la prise (`conclureLaPrise`) par
    `payWithAllocation({ debits })` (`bourseFlow.ts:260`, atomique) ; « payé dans le flow » est retiré.
  - `refusDuBatiment` ne juge plus le `cout` entier pour une sorte à `credit` : il juge la somme des apports et le
    minimum.
  - **On étend le canonique au lieu d'une op neuve** : les Effets `batir` et `developper` reçoivent, par réécriture dans
    `flowDeLActivite` (comme `financerUneExpedition`, `verdictsDInterlude.ts:641-645`), `entreprise: { apports,
    creancier? }` quand la sorte porte `credit` ; ils écrivent l'état de l'Entreprise du nœud qu'ils créent ou montent
    (`investi`, `dette = cout − Σ apports` ajoutée à la dette en cours). Le nœud est connu là où il est créé ; aucune
    op ne le recherche après coup. La Révision 0 (op `emprunter`) est remplacée par cette extension.
  - « Ce qui ne change pas » : la composition d'interlude s'étend (axe `apports`), elle n'est plus listée inchangée.

### À corriger
- **C1 → l'intérêt passe par `devisDeCloture`.** `DevisDeCloture` porte `interets` calculés purement (montant, payeurs,
  payé ou non) ; les `gaspillages` se calculent sur les bourses **après** intérêt ; `cloreLInterlude` débite dans cet
  ordre. Payeurs = les investisseurs (M2) : la cotisation se répartit par une variante « liste de héros » de
  `Cotisation` (`bourseFlow.ts:50`) ou l'export de `debitsDesPorteurs` (`:291`) ; le codeur prend l'existant le plus
  général et le nomme au rendu. Banc : le revenu de la période ne paie pas l'intérêt (crédité après le gaspillage,
  LDB 23 l.191).
- **C2 → refuser de payer.** « or choose not to pay it » (07 l.23) : le devis de clôture offre, par Entreprise endettée,
  de ne pas payer (lot A, choix du joueur, compté comme manqué). « no intention of repaying » (07 l.29) : au lot B, ce
  refus déclaré déclenche le troisième palier.
- **C3 → M6 et le choix du créancier deviennent une règle optionnelle** (renvoi au MJ, 07 l.7, l.27-29), valeur maison
  « choix du joueur », au lot B. Le nom du créancier choisi à l'emprunt reste un choix de composition (pas d'effet
  mécanique entre créanciers).
- **C4 → S1 corrigé** : la tenue d'une région au N3 du domaine (17 l.25) se retire (aucune règle ne la lit ; `Region.tenant`
  est un champ d'auteur à faction, `region.ts:30`) ; le turf du Gang n'est pas une région ; `Entreprise.region` naît au
  lot E avec ses deux lecteurs (bonus du *Courier Service*, `terreTenue` à la fondation du domaine).
- **C5 → attributions.**
  - Condition `niveau` et `apporte.offres` : lot C. Les Sources de revenu d'un niveau sont les **offres apportées par ce
    niveau** (`apporte.offres`), une offre d'*Income* à Compétence et Statut ; la Condition `niveau` lit le niveau atteint
    (*Alternate Event* du domaine, 17 l.37).
  - Acquisition « during an adventure » (06 l.20) : matière de scénario ; un Flow de scène compose `batir` et son
    `entreprise` ; aucune règle de plus.
  - Trappings perdus qui baissent le Statut (06 l.42, au MJ) : règle optionnelle au lot C.
  - Partage du produit d'*Income* : sans objet, chaque héros gagne ses propres Revenus (06 l.40, « Characters may
    temporarily substitute for their own ») ; M10 consigné.
- **C6 → corrections du design et du ticket, au commit du lot A** : design § 1.2 l.92-94 (faux silence de l'Expansion),
  § 3.4 « Chef » (tenant pluriel) et l.252-253 (`owedTo`), § 3.4 « Niveau », § 3.6 ligne `fonder`, § 4 l.427-430,
  § 5 L6/L7, § 7.4 l.605 (l'apport est un axe de composition payé à la prise). Ticket : commentaire qui retire `fonder`,
  `owedTo` en `IdDeFaction` et « la faction tient la région », avec la raison (S1, S4).
- **C7 → M9 : le compteur d'impayés est par Entreprise** (l'intérêt est dû par l'Entreprise, 06 l.36 « the Characters
  invested… must pay ») ; `impayes: number` (0 à 3) ; au lot A le compteur monte et se journalise, ses conséquences sont
  au lot B, même chantier, avant le solde.
- **C8 → S3 : « l'intérêt du niveau atteint, tant qu'une dette court »** (09 l.103).
- **C9 → S1 : la position du nœud** ne conditionne l'*Income* (lot C) que là où le livre nomme le lieu (13 l.19 « within the
  Temple's grounds », 11 l.19, 15 l.19). La Troupe (18 l.17) et le repaire changeant (12 l.27) se bâtissent au lieu de
  fondation comme les autres ; leur local ne restreint rien d'autre.

### Notes
- N1 : 40 personnes distinctes (Dunstan Färberg deux fois), plus Grafina comprise.
- N2/N3 : montants de l'état, de `credit` et des apports en sous de cuivre entiers ; le validateur compare `minimum` au
  `cout.montant` résolu.
- N4 : l'Étape 5 de création (lot B) n'a pas de lieu où bâtir : le lot B le tranche (lieu de départ de la partie).

## Révision 2 (2026-12-08), après la ronde 2 (ACCEPTER AVEC CORRECTIONS, 6 à corriger, 3 notes, tous intégrés ; jugement clos à deux rondes)

Prime sur tout ce qui précède. Le lot A se code sur cette base.

- **C-a → `developper.cible` devient optionnelle** ; `flowDeLActivite` la remplit à la prise de *Développer son Entreprise* par
  l'Entreprise du preneur (`entrepriseDuHeros`), au patron de `ouvrirLEtablissement.etablissement` rempli par
  `avecLEtablissement` (`effets.ts:287-291`, `lieuFlow.ts:237`). Sans Entreprise, l'Activité est refusée.
- **C-b → le refus « dette en cours »** (08 l.9) est porté par le verdict de composition de *Développer son Entreprise*, pas
  par `refusDeDevelopper` ni par l'Effet (*Merger Opportunity*, 09 l.103, passera au lot D). Banc dédié.
- **C-c → l'intérêt est un calcul pur du devis.** `payerLInteret` et le « Flow déclaré » de R0-2 sont retirés : la règle est
  uniforme pour les dix gabarits (07 l.19), la déclarer par sorte serait une duplication. `DevisDeCloture.interets` (pur),
  débités par `cloreLInterlude` avant les gaspillages, qui se calculent sur les bourses après intérêt. Le palier d'impayé
  (lot B) se joue après le repos, dans `terminerLInterludeApresLeRepos` (« This could occur immediately, or during the next
  adventure », 07 l.28). L'op `rembourser { montant }` suit le patron de `financerUneExpedition` (prix payé à la prise,
  l'op enregistre : dette diminuée, `investi[preneur]` accru ; `src/engine/faitsDOp.ts:66`).
- **C-d → l'entrée du paiement à la prise** : pour une composition à `apports`, `prixDeLaComposition` rend une allocation
  `{ debits: Record<IdDeHeros, number> }` que `conclureLaPrise` passe à `payWithAllocation({ debits })` à la place de
  `payerLePrix` ; l'ordre reste « payer, puis jouer le flow ; rien de payé sur refus ». Banc : aucun débit quand la prise
  est refusée.
- **C-e → `entreprise: { apports, creancier? }` n'est posé que par la réécriture de la composition**, jamais saisi par un
  auteur (le schéma le refuse à la saisie, comme `mise` contre `bornes`, `mecanique.ts:987-992`). L'acquisition « during an
  adventure » (06 l.20) reste matière de scénario sans forme neuve : une scène peut offrir l'Activité *Fonder*.
- **C-f → refuser de payer** : `Entreprise.interetRefuse?: true`, posé par un geste de la fenêtre d'interlude
  (`refuserLInteret { entreprise }`, dans les gestes de `interludeEnVue.ts`), réservé à un siège qui tient un investisseur
  (patron `intentAllowedFor`, `netOwnership.ts`) ; lu par `devisDeCloture` (intérêt non débité, compté manqué), effacé à la
  clôture. Banc : « ne pas payer » compté comme manqué.
- **N-a → consentement** : les apports des autres héros passent par `canDebitBourse` (`bourseFlow.ts:251-255`), défaut de
  `payWithAllocation` ; un héros d'un autre siège ne se débite pas sans son consentement.
- **N-b → répartition de l'intérêt** : une variante `{ heros: IdDeHeros[] }` de `Cotisation` (`bourseFlow.ts:50`), la plus
  générale (toute dépense d'un sous-ensemble de héros).
- **N-c → un apport à 0 reste une clé de `investi`** (le Gang peut tout emprunter, 12 l.9, l.19) ; verrouillé par le banc.
- Lot B : la saisie (07 l.28) est l'op `objetPerdu { tirage: 'plusPrecieux' }` (`mecanique.ts:839`) ; le nœud de choix est
  `choix` (`flowCore.ts:1019`) ; `faveurAcquise` n'a pas de `owedTo`, à trancher au lot B. Lot C : R0-4 (`revenusDIntermede`)
  et C5 (`apporte.offres`) convergent dans la spec du lot C.

## Lot B — détail (2026-12-08, à juger) : impayés, créancier, Entreprise de départ

Base : `chantier/5481` à `269b429e89` (lot A commité). Coutures relevées par un lecteur (lignes à cette tête).

### B1. Les paliers sont une table de données (07 l.27-29)
- Une table `impayes-d-entreprise` (`src/data/tables.json`, famille des tables d'interlude), trois rangées aux plages 1, 2, 3,
  `source` ADE3 07. La rangée se lit par la valeur `impayes` de l'Entreprise, sans dé, par la lecture existante
  `evenementDuJet(tableId, valeur)` (`verdictsDInterlude.ts:215-218`, `findTableEntry`).
- Chaque rangée porte sa `consequence` : un Flow `choix` binaire (`mecanique.ts:3106-3112`, `oui`/`non`), qui est
  exactement la forme du livre (« … Alternatively, the Creditor may decide that the Character owes them a … Favour ») :
  - 1 *A Conversation* : `oui` = l'intérêt suivant triplé ; `non` = Faveur Mineure due au créancier ;
  - 2 *A Warning* : `oui` = l'op existante `objetPerdu { tirage: 'plusPrecieux' }` (« take the Character or Enterprise's
    most valuable Trappings ») ; `non` = Faveur Majeure ;
  - 3 *An Example* : `oui` = l'Entreprise saisie (« the Enterprise is invariably seized ») ; `non` = Faveur Importante.
  Les branches narratives (politiciens, jambes cassées, prison, exécution) n'ont pas de mécanique : omission documentée
  dans l'entrée de table (`maison`).
- **M6 en règle optionnelle** (C3) : `choix-du-creancier`, `kind: mode`, `options: ['joueur', 'faveur']`, défaut
  `joueur`, tag `maison` (07 l.7, l.27-29 renvoient au MJ). La rangée compose deux branches gardées par la Condition
  existante `regle` : `joueur` → le `choix` ; `faveur` → la Faveur seule. Aucun code ne lit la règle.

### B2. Le moment : après le repos de la clôture (07 l.28 « immediately, or during the next adventure »)
- `SuiteDuReposDInterlude` (`interludeFlow.ts:223-226`) gagne `impayes: { heroId, entreprise: CleDuNoeud }[]`, posé par
  `reglerLesInterets` pour chaque intérêt manqué ; `terminerLInterludeApresLeRepos` joue la rangée de chacun par
  `jouerLaRangee(get, set, rangee, [heros])` (`rangeesDeTable.ts:26-46`), le porteur étant le héros désigné (M11).
- Les ops des branches ne sont **pas** des ops d'intermède : à ce moment `interlude` vaut `null`
  (`jouerLOpDIntermede` lève). D'où B3.

### B3. Trois ops et une Faveur, résolues par le porteur (patron de `rembourser`, `entrepriseDuHeros`)
- `interetMajore { facteur }` (op du monde) : l'Entreprise du porteur garde `majoration: facteur`, lue par
  `interetDu` à la clôture suivante puis effacée (07 l.27 « the next Interest Payment must be triple »).
- `entrepriseSaisie` (op du monde) : retire le nœud de l'Entreprise du porteur par `detruireLesEtablissements`
  (`developpement.ts:174-186`, qui efface aussi `tenants` et `entreprises`) ; la dette s'éteint avec elle (M12).
- La Faveur : l'Effet `grantFavor` (`effets.ts:571`, joué partout, pas seulement en interlude) admet `envers: 'creancier'`
  à la place de `owedTo` (exactement l'un des deux) ; à l'exécution, `owedTo` = `dette.creancier` de l'Entreprise du
  porteur (`favorFlow.ts:31-38`, `grantFavor`). `Favor.owedTo` reste une chaîne (S4).
- `objetPerdu` est une op de feuille sur le porteur : inchangée.

### B4. Renier sa dette (07 l.29 « if a Character indicates they have no intention of repaying »)
- Un réglage de la fenêtre d'interlude `renierLaDette` (patron de `refuserLInteret`, `choixDeFenetre.ts:583`), réservé au
  siège d'un investisseur : à la clôture, l'Entreprise passe directement au palier 3 (`impayes = 3`, aucun intérêt
  débité).

### B5. Valeurs maison neuves
| # | Silence | Tranché | Pourquoi |
|---|---|---|---|
| M11 | Avec des associés, quel « Character » reçoit le palier (07 l.27-29) | l'investisseur au plus grand `investi` (à égalité, le premier investi) ; un seul porteur par palier | le palier vise l'Entreprise (M9) ; « the Character or Enterprise's most valuable Trappings » : un seul objet |
| M12 | Dette d'une Entreprise saisie (07 l.29) | éteinte : le créancier prend l'Entreprise | « seized by the Creditor » ; *Looming Bankruptcy* (09 l.11) dit au contraire « All outstanding Debts remain » pour une fermeture, pas une saisie |
| M13 | Intérêt triplé et paiement manqué à nouveau | la majoration reste due jusqu'à un intérêt payé | « the next Interest Payment must be triple » |

### B6. L'Entreprise de départ (06 l.20 « start with an Enterprise in the Step 5: Trappings stage … after calculating starting wealth »)
- Le brouillon de création gagne `entrepriseDeDepart?: { sorte, apport, creancier? }` à l'étape `trappings`
  (`brouillon.ts:~1043`), l'apport borné par la richesse de départ (`draftWealth`, `brouillon.ts:944-947`) et le minimum ;
  le héros recruté le porte, et la pose suit le patron des biens du héros (`poserLesBiensDuHeros`, `tenueFlow.ts:101`) :
  à l'entrée en scène, au lieu de départ (`worldMap.depart` ou le lieu du groupe, `entreeEnScene.ts:~121-130`), un
  `batir` avec son `entreprise`, sans Activité. Sans carte, la pose attend la première carte, comme les biens.
- Le noyau, son verbe de brouillon et ses preuves avancent sans maquette (#4574) ; le branchement visuel de l'écran de
  création Godot attend sa maquette : un ticket « Bloqué par » la maquette, ouvert au gabarit #101.

### B7. Preuves
- Banc : trois impayés successifs jouent les trois rangées ; chaque branche (`oui`, `non`) ; `regle faveur` saute le choix ;
  la Faveur nomme le créancier ; la saisie retire le nœud et l'Entreprise ; l'intérêt triplé débité à la clôture suivante ;
  `renierLaDette` mène au palier 3 ; M11 avec deux associés ; l'Entreprise de départ posée au lieu de départ, investie de
  l'apport, endettée du reste.
- Mutations : la valeur lue par `evenementDuJet` (palier faux) ; la majoration non effacée après paiement.

### Questions au juge (lot B)
1. La table lue par valeur (`evenementDuJet`) plutôt qu'un champ de règle : bonne couture ?
2. `envers: 'creancier'` sur l'Effet `grantFavor`, et les deux ops résolues par `entrepriseDuHeros` du porteur : minimum
   qui ferme la classe, ou un contexte d'Entreprise dans le Flow est-il plus juste ?
3. M11 à M13 au plus juste ?
4. B6 : la pose au lieu de départ par le patron des biens, et la séparation noyau / écran Godot (maquette).

## Révision 3 (2026-12-08) : juge du lot B, ronde 1 (CORRIGER), corrections intégrées

R3.1 (bloquant, B1 et question 1). Une table de `tables.json` exige un `die` (`grammaire/document.ts:720`) et
`evenementDuJet` lit un JET borné aux faces : la table des impayés n'est pas tirée, elle se lit par la valeur `impayes`.
- La forme canonique d'un document à charge variable existe : `espace.chargeParDiscriminant` de `document()`
  (`document.ts:667`, patron `carrieres-aleatoires.ts:67`, où `colonne` et `variante` portent `die` et `portion` non).
  Le document `tables` gagne ce discriminant : une table `tiree` porte `die` (les 30 tables existantes, migrées par
  `serializeDataset`), une table `parValeur` n'en porte pas. Aucune forme parallèle, aucun drapeau propre au lot.
- Les rangées gardent la forme des rangées de table (`plageOuverteSchema`) : 1, 2, puis `min: 3, max: null` (« 3+ »),
  lues par `findTableEntry(tableOuverte(entries), impayes)` (`engine/tables.ts`, source unique des bandes ouvertes) ;
  le Codex les écrit par `fourchette` sans dé (« 1 », « 2 », « 3+ »). On écarte un `seuil` sur ces rangées : il ferait
  deux formes de rangée dans un même document.
- `rollTable` et `evenementDuJet` refusent une table `parValeur` à la validation des références (fail-fast au
  chargement), pas à l'exécution.

R3.2 (M14, neuf). Au-delà du troisième impayé, le palier 3 se rejoue : la bande « 3+ » de R3.1 le donne sans code.
| M14 | Quatrième impayé et suivants (07 l.29 s'arrête au troisième) | le palier 3 se rejoue | « the third time » est le dernier degré du livre |

R3.3 (B3, M13). `majoration?: number` va sur la dette (`DetteDEntreprise`, `entreprises.ts:19`), pas sur l'Entreprise :
elle meurt avec la dette, comme `impayes`. `entrepriseApresLInteret` l'efface quand l'intérêt est payé ; sinon elle
reste (M13). B3 s'aligne : « lue par `interetDu` à chaque clôture, effacée au premier intérêt payé ». Schéma de
sauvegarde étendu (`save.ts:315`).

R3.4 (B4). Pas de deuxième drapeau : `Entreprise.interetRefuse?: true` devient `refus?: 'interet' | 'dette'`, et le
réglage `refuserLInteret` devient un réglage à trois valeurs (payer, refuser l'intérêt, renier la dette), même siège
d'investisseur. Sous `'dette'`, `entrepriseApresLInteret` pose `impayes = max(impayes + 1, 3)`. Le champ est levé à la
clôture comme aujourd'hui (`reglerLesInterets`).

R3.5 (B6). L'Entreprise de départ suit les TROIS appels de `poserLesBiensDuHeros` (`entreeEnScene.ts:130`,
`partyFlow.ts:1122` recrutement, `partyFlow.ts:1495` remplacement), par un voisin `poserLEntrepriseDeDepart` appelé
au même point :
- mécanisme : `batir(get, set, sorte, undefined, { apports: { [heros]: apport }, creancier })` ;
- idempotent : rien si `entrepriseDuHeros(s, heros)` est défini ; `Combatant.entrepriseDeDepart` est retiré une fois
  l'Entreprise posée (champ au schéma de sauvegarde) ; si `batir` refuse (aucun lieu), le champ reste jusqu'au premier
  lieu et rien n'est payé deux fois ;
- l'apport est DÉBITÉ de la richesse de départ au brouillon (06 l.20 « after calculating starting wealth »), borné par
  elle et par le minimum.
- N1 : s'associer dès la création (06 l.22 « partner up ») n'est pas offert au brouillon : omission documentée au solde.

R3.6 (B1, motif). L'entrée `maison` de la table ne dit pas « sans mécanique » : le livre laisse au créancier le choix de
la sanction selon sa sphère d'influence (07 l.28-29) ; l'arbitrage retient celles qui se jouent sans scénario (les
Trappings, la saisie, la Faveur). La Fracture de jambe et la prison ne sont pas offertes.

R3.7 (M11). Le porteur est l'investisseur VIVANT et PRÉSENT au groupe au plus grand `investi` (à égalité, le premier
investi), comme le devis filtre les morts (`verdictsDInterlude.ts:1402`).

R3.8 (N2, N3). L'Avertissement vise aussi les Trappings de l'Entreprise (07 l.28) : la branche `oui` du palier 2 y
reviendra au lot F, qui les fait naître (noté au lot F). M6 porte `libelles`, `hint`, `ref` « ADE3 07 l.7, l.27-29 »,
`source` et `maison`, comme `test-intimidation-carac` ; `npm run docs:regles-optionnelles`.

R3.9 (B7, preuves ajoutées). Quatrième impayé après une Faveur Importante : palier 3 rejoué ; dette soldée puis
nouvelle dette : intérêt non triplé ; recruter puis remplacer ne bâtit pas deux fois ; l'apport de départ débité.
Mutations : bande « 3+ » refermée en « 3 » (le quatrième impayé passe au rouge) ; majoration non effacée.

## Révision 4 (2026-12-08) : juge du lot B, ronde 2 (ACCEPTER AVEC CORRECTIONS), intégrée — spec du lot B close

R4.1 (R3.1). La table `impayes-d-entreprise` déclare `borneHauteOuverte: true` ; le lecteur fait
`findTableEntry(findEffectTableById(id, cat).entries, impayes)` : `projeterTable` (`catalogue/effectTables.ts:14-22`)
ouvre déjà la bande, aucun second `tableOuverte`.
R4.2. Couverture d'une table `parValeur` : `affinerEntree` de `tables.ts` juge `ecartsDeCouverture(entries, 1, …)`
(`grammaire/valeurs.ts`) ; une rangée oubliée est refusée au chargement. Banc : table `parValeur` à trou refusée.
R4.3. `kind: enumNomme({ tiree, parValeur })` REQUIS ; `chargeParDiscriminant: { tiree: ['die'], parValeur: [] }`,
`requisesParDiscriminant: { tiree: ['die'] }`. Les 30 tables reçoivent `kind: 'tiree'` par un script ponctuel
(patron `scripts/migrations/2026-11-13-4095-rolltable-tableid-sans-die.mjs`), puis `serializeDataset`.
R4.4. Les 6 références de schéma visent la sous-liste `tiree` (forme chaîne de `SousListe`, patron
`idDe('carrieresAleatoires', 'colonne')`) : `mecanique.ts:878` `tirageCommun`, `:980` `inversionDuJet`, `:989`
`financerUneExpedition`, `:1416` `rollTable`, `campagne.ts:67` `remplace`, `domains.ts:73`. Les ids hors schéma
(tables d'intermède des modèles de progression, `save.ts:337`, `interludeFlow.ts:1813`) lèvent à l'exécution par
`deDeTirageDe` (`rangees.ts:53`). Banc : `rollTable` vers une table `parValeur` refusé au chargement.
R4.5. Codex : `registry.ts:1766-1767` et `:1776` ; une table `parValeur` n'affiche aucun dé, ses rangées par
`fourchette(min, max)` sans faces (« 1 », « 2 », « 3+ »).

## Révision 5 (2026-12-08, orchestrateur, après les deux rondes du juge) : la Faveur au créancier
Écart relevé au code : la `consequence` d'une rangée de `tables.json` est un Flow du monde dont la feuille `effet` est
`effectOp` (`grammaire/mecanique.ts:3153`, `:3256`) : elle n'admet que `{ type: 'ops' }`, jamais l'Effet de scène
`grantFavor`. `envers: 'creancier'` sur `grantFavor` (B3) ne peut donc pas être joué par la table.
Tranché : une op du monde `faveurAuCreancier { level }`, de la famille des deux autres ops de l'Entreprise
(`interetMajore`, `entrepriseSaisie`), résolue par le porteur (`entrepriseDuHeros` → `dette.creancier`) et jouée par la
primitive unique `accorderLaFaveur` / `grantFavor` (`favorFlow.ts:31`). `grantFavor.envers` est retiré : l'Effet de scène
et son schéma restent intacts, un socle de moins touché. Écartés : ouvrir la feuille des rangées de table aux Effets de
scène (socle de grammaire pour un seul cas) ; rendre `faveurAcquise` jouable hors intermède (op d'intermède,
`opsDIntermede.ts:64`).

## Lot C — détail (2026-12-09, à juger) : les Sources de revenu

Base : `chantier/5481` (lots A, B1, B2). Mesure d'un lecteur, lignes à la tête `aedacad5b0`.

### C1. Ce que le livre demande (06 l.40, l.46 ; 08 l.5 ; 05 l.11 ; 09 l.47)
- Une Source = (Compétence(s) de gain suggérée(s), Statut). Le Statut de la Source « may temporarily substitute » celui
  du héros pour l'Earning et pour l'Endeavour *Income* (06 l.40). Chaque Expansion ajoute des Sources ou relève leur
  Statut (06 l.46). Les investisseurs l'utilisent (09 l.47 « Other Characters invested … can use it for Income
  Endeavours as normal »).
- Trois formes de niveau (mesurées sur les dix gabarits) : (a) une Source neuve fixe ; (b) le relevé du Statut d'une
  Source nommée ; (c) le relevé d'une Source AU CHOIX du joueur à l'Expansion (« one Source of Income of your choice
  increases to … »). Les relevés sont absolus (« to Silver 5 »).

### C2. Donnée : `apporte.sources` et `apporte.releveAuChoix` sur le niveau (`grammaire/etablissement.ts:28-33`)
- `apporte.sources?: { id, label?, tests?: [{ skill, spec? }], statut, alterne?: true, descRef? }[]` : une entrée dont l'`id`
  est neuf ouvre une Source (a), `tests` et `label` requis ; une entrée dont l'`id` existe à un niveau inférieur relève
  son Statut (b), `statut` seul. Une même forme pour (a) et (b) ; validateur : une Source neuve porte ses `tests`, un
  relevé n'en porte pas, l'id relevé existe plus bas.
- `apporte.releveAuChoix?: statut` (c) : le Statut auquel le joueur relève une Source de son choix à cette Expansion.
- Lecture CUMULATIVE `sourcesAtteintes(niveaux, atteint, releves)` (`src/noyau/entreprises.ts`) : les Sources du niveau 1 au
  niveau atteint, chaque Statut au meilleur de ses relevés (jamais baissé), puis les relevés au choix de l'Entreprise.
  `apportAtteint` (`croissances.ts:67`, dernier niveau qui déclare la clé) ne convient pas : il écrase.
- Les dix sortes reçoivent leurs Sources verbatim des gabarits (lecteur, § 1.3-1.4 de sa carte), Compétences en ids du
  catalogue (« (Any) » = `skill` sans `spec`, « A ou B » = deux `tests`) ; Publishing N2 = un relevé au choix (Silver 2)
  et trois relevés nommés (Silver 1).
- **Hors lot C, au lot F** (Sources liées à un Trapping CHOISI, que F fait naître) : Courier (Sources de transport :
  véhicule requis, 10 l.17-19), Crafting N3/N4 (options), Gang N3/N4 (devanture du repaire), Market N2 (chambre louée),
  Knightly N2 (cotisations, Trappings du N2), Noble N3 (choix de Trappings). Le lot C pose les Sources sans prérequis de
  Trapping ; F ajoutera une Condition de Trapping sur la Source.

### C3. État : `Entreprise.releves?: Record<IdDeSource, Statut>` et `Entreprise.enRepos?: IdDeSource[]`
- `releves` : posé à la prise de *Développer son Entreprise* par la réécriture de `flowDeLActivite` (patron `entreprise` /
  `cible`), depuis un axe de composition `source` (valeurs : les Sources atteintes, plus « aucune » quand le livre dit
  « may optionally », 15 l.21 → M15). Effet `developper.entreprise` étendu d'un `releve?: { source, statut }`.
- `enRepos` : C5.

### C4. Le jeu : l'Activité Revenus existante, un axe `source` (pas d'Activité neuve)
- 06 l.40 dit « using the Income Endeavour » : c'est l'Activité `revenus` / `revenus-5e` (`activities.json:372`, `:449`,
  `resolver: income`), pas une autre. Elle gagne un axe de composition `source` (valeurs : « carrière », défaut, puis les
  Sources de l'Entreprise du preneur au niveau atteint, s'il en est investisseur, `entrepriseDuHeros`), refus par
  `refusDeLaValeur` (Source en repos).
- Avec une Source : `voiesDuTest` (`verdictsDInterlude.ts:~1275`, `case 'income'`) prend les `tests` de la Source au lieu
  de `voiesDeGain` ; `gagnerLesRevenus` (`interludeFlow.ts:887-899`) reçoit le Statut de la Source par son paramètre
  `statut` EXISTANT (substitution « quand il passe le sien », `statusMeets`). `prendreLesRevenus` reste le chemin :
  l'*Income* d'Entreprise EST l'Activité Revenus et compte pour le rang (CRB 048 l.19).
- Aucune nouvelle op ; `revenusDIntermede` inchangé (R0-4 corrigé : la substitution existe déjà).

### C5. L'alternance (18 l.27, 19 l.25)
- Une Source `alterne: true` utilisée à un interlude est refusée à l'interlude suivant. À la clôture
  (`reglerLesInterets` voisin, `cloreLInterlude`), `Entreprise.enRepos` = les Sources `alterne` utilisées pendant cet
  interlude (et donc vidé pour celles qui étaient en repos) : un interlude sur deux, sans compteur d'interludes.

### C6. Valeurs maison neuves
| # | Silence | Tranché | Pourquoi |
|---|---|---|---|
| M15 | « may optionally » (15 l.21) | l'axe offre « aucune » pour ce relevé | le livre rend le relevé facultatif |
| M16 | Qui utilise une Source (05 l.11 vs 09 l.47) | les investisseurs | 09 l.47 ; M5 |
| M17 | Une Source par Endeavour | oui | « the Income Endeavour », un Test de gain |
| M18 | Un relevé plus bas que le Statut courant | ignoré, le meilleur reste | relevés absolus, jamais une baisse |
| M19 | Lieu de l'*Income* | aucun : l'investisseur l'utilise d'où qu'il soit | aucun lieu nommé hors règles spéciales (C9) |

### C7. Règle optionnelle (06 l.40 « other Skills may be accepted at the GM's discretion »)
- `source-competence-de-carriere` (`reglesOptionnelles.json`, booléenne, défaut non, `maison`, `ref` ADE3 06 l.40) : vraie,
  les voies d'une Source s'étendent à celles de la Carrière (`voiesDeGain`). Lue par la Condition `regle`… ou, n'étant
  pas une donnée de Flow, par `regleActive` au seul site `voiesDuTest`.

### C8. Hors lot C
- L'Earning en aventure (LDB 08 l.107, « si le MJ est d'accord ») n'a aucun geste joueur au noyau ; le seul Earning est le
  travail des compagnies (`travailDesCompagnies.ts:83-120`). Le lot C ne le crée pas : au solde, ticket à part si utile.
- 10 l.17 (un véhicule, un héros par semaine) et 06 l.42 (Trappings perdus) : lot F.
- 09 l.107, l.123, l.127, l.35, l.43, l.15, l.31 (Statuts relevés ou suspendus par événement) : lot D, sur le même état.

### C9. Preuves
- Banc : Revenus avec Source (Compétence de la Source, Statut substitué quand il passe celui du héros, gardé sinon) ;
  relevé nommé (b) au niveau atteint ; relevé au choix (c) posé à l'Expansion puis lu ; « aucune » (M15) ; non-investisseur
  sans axe ; alternance (refusée à i+1, rouverte à i+2) ; règle C7 ; schéma (Source neuve sans tests refusée, relevé
  d'un id absent refusé).
- Mutations : lecture non cumulative ; relevé qui baisse ; alternance non levée.

### Questions au juge (lot C)
1. L'axe `source` sur l'Activité Revenus existante plutôt qu'une Activité d'Entreprise : bonne lecture de 06 l.40, et bon
   site ?
2. Une seule forme `apporte.sources` pour (a) et (b), plus `releveAuChoix` pour (c) : minimum qui ferme les dix gabarits ?
3. Le découpage C/F des Sources à Trapping choisi.
4. `enRepos` pour l'alternance, sans compteur d'interludes.
5. C7 : règle optionnelle nécessaire (règle 7, renvoi au MJ), et son site de lecture.

## Révision 6 (2026-12-09) : juge du lot C, ronde 1 (CORRIGER), corrections intégrées

R6.1 (découpage C/F, bloquant). Au lot F ne vont que, par id : Courier, livraisons à cheval, en chariot, en barque, en
bateau fluvial (véhicule) ; Crafting N3/N4, les quatre options ; Gang N3/N4, la devanture du repaire ; Market N2, la
chambre louée. Tout le reste entre au lot C, dont Knightly N2 (cotisations, 14 l.25), Noble N2 (administration), N3 (taxe,
17 l.27) et N4 (taxe → Gold 5, l.29), Crafting N4 (cotisations de guilde, 11 l.25), Gang N4 (tribut, 12 l.31), Courier à
pied (10 l.15), son relevé au choix N3 (l.25) et son échoppe N4 (l.27). Le lot F reçoit nommément la forme (d) : un choix
entre options qui portent une Source, un relevé ou un Trapping (11 l.23, 12 l.27-31, 16 l.23).

R6.2 (06 l.40, bloquant). C1 cite : « Note that a Source of Income can only be used if the Enterprise has the
corresponding Trappings. » Au lot C, les Trappings d'un niveau sont présents par construction (aucun Trapping
d'Entreprise n'existe encore) ; le lot F pose la Condition de Trapping sur TOUTES les Sources (règle générale), et la
règle optionnelle 06 l.42 (Trappings perdus).

R6.3 (Earning, bloquant). L'Earning d'aventure existe : le travail des compagnies (`travailDesCompagnies.ts:80-97`
`payerLeTravail`, LDB 08 l.105-112 ; applier `REVENUS_DU_TRAVAIL` `:111`). Le lot C l'inclut : un membre investisseur
travaille par la Source de son Entreprise quand elle passe sa Carrière : M21 (maison) — la Source au plus haut Statut
qui passe celui du héros (`statusMeets`), à égalité la première ; son Test par les `tests` de la Source (meilleure voie,
`maxBy testValue` comme `testDeGain`), son gain au Statut de la Source. Sinon, la Carrière comme aujourd'hui.

R6.4 (état). Aucune copie de Statut dans l'état : `Entreprise.relevesChoisis?: Partial<Record<niveau, IdDeSource>>` ;
l'Effet `developper` porte `releve?: { source }` (posé par la réécriture) ; `sourcesAtteintes(niveaux, atteint,
relevesChoisis)` lit le Statut sur `niveaux[k].apporte.releveAuChoix`, au meilleur par `statusMeets`
(`engine/social.ts:99`). Le +1 relatif du lot D aura sa forme au lot D.

R6.5. M15 retiré, ainsi que la valeur « aucune » : décliner un relevé n'a aucun effet mécanique ; le relevé au choix est
toujours posé.

R6.6 (couture de l'axe).
- (a) L'axe ne va qu'à l'Activité Revenus de l'édition du héros (`activiteDuVerbe(h, 'income', cat)`, patron `testDeGain`
  `verdictsDInterlude.ts:1251`), pas à tout `resolver: income` (`divertir-les-colons` reste tel quel).
- (b) Porteur jusqu'au résolveur : `CiblesChoisies.sourceId` (`verdictsDInterlude.ts:556`) et `POSE_DE_L_AXE.source:
  'sourceId'` (`:1105`). Le même axe `source` sert à Revenus et à Développer son Entreprise (relevé au choix).
- (c) `prendreLesRevenus(…, statut?)` transmet à `gagnerLesRevenus` (`interludeFlow.ts:903-905`).
- (d) `refusDeRevenus` (`verdictsDInterlude.ts:369-374`) lit les `tests` de la Source choisie : un héros sans Compétence
  de gain prend ses Revenus par une Source.
- (e) « (Any) » se déploie comme la branche joker de `voiesDeGain` (`:1240-1243`), extraite et partagée, jamais recodée.
- Précédent nommé : `divertir-les-colons` (`activities.json:6122`, `tests` + `statut` + `when`, `interludeFlow.ts:982`) ;
  la Source en est l'instance par composition, sur l'Activité Revenus elle-même (le rang compte, CRB 048 l.19).

R6.7 (grammaire). `statut: statutSchema` (`grammaire/valeurs.ts`) ; `tests` par le schéma de test désigné des Activités,
sans difficulté (celle de Revenus vaut) ; `descRef` retiré.

R6.8 (R1 C5 corrigé). Une Source n'est pas une offre apportée (`apporte.offres`) : c'est une valeur de l'axe de Revenus.
La règle optionnelle 06 l.42 exige des Trappings : lot F. La Condition `niveau` (17 l.37) : lot D.

R6.9 (C7 tranché). `source-competence-de-carriere` est lue par `regleActive` à `voiesDuTest` et à `refusDeRevenus`
(pas des Flows).

R6.10 (alternance). La Source prise est portée par le patch `InterludeHeroState` du résolveur (`sourceDeRevenus`), lu à
la clôture pour poser `enRepos`. M20 (maison) : le repos vaut par Entreprise (18 l.27, 19 l.25 ne disent pas par héros ou
par Entreprise ; « you cannot use it » vise la Source).

R6.11 (mineur). Lignes : `activities.json:369` (`revenus`), `:422` (`revenus-5e`). `sourcesAtteintes` vit à côté
d'`apportAtteint` (`croissances.ts`), dont la doc « SEULE lecture d'un apport de niveau » (`:65`) se met à jour.
Mutations ajoutées : Source à Statut plus bas substituée quand même ; `releveAuChoix` lu dans l'état au lieu de la
donnée ; Earning d'un investisseur qui ignore sa Source.

## Révision 7 (2026-12-09) : juge du lot C, ronde 2 (ACCEPTER AVEC CORRECTIONS), intégrée — spec du lot C close

R7.1 (R6.3, l'Earning sans branche d'Entreprise dans le flux).
- (a) Sélecteur pur `sourceDeGain(s, heroId)` (`noyau/entreprises.ts`), porteur de M21 : `{ id, tests, statut } | undefined`.
- (b) `testDeGain(h, cat, voie?: { tests })` (`verdictsDInterlude.ts:1250-1254`) : les voies valent celles de `voie.tests`
  (joker partagé, R6.6e), sinon `voiesDeGain`. Les devoirs du rang (`interludeFlow.ts:1587`) ne le passent pas.
- (c) `payerLeTravail` (`travailDesCompagnies.ts:92`) : un appel, `testDeGain(h, cat, sourceDeGain(get(), h.id))` ; le
  `meta` de l'étape porte `source` en chaîne (id).
- (d) L'applier (`:111`) relit la Source par `sourcesAtteintes` et compte le Statut par un helper extrait de
  `gagnerLesRevenus` (`interludeFlow.ts:889`, le Statut substitué quand il passe celui du héros), partagé par les deux sites.
R7.2 (M21 et l'alternance). M21 exclut les Sources de `enRepos` ; l'Earning ne pose aucun repos (seul `sourceDeRevenus`
du résolveur de Revenus le pose). Banc : un investisseur au travail ne prend pas une Source en repos.
R7.3 (C7). `regleActive('source-competence-de-carriere')` se lit dans `testDeGain(h, cat, voie)` (là où la voie de la
Source se déploie), point partagé par `voiesDuTest`, `refusDeRevenus` et l'Earning.
R7.4 (sauvegarde). `entrepriseSchema` (`noyau/persistance/save.ts:313-317`) s'étend de `relevesChoisis` (clé de niveau en
chaîne → id) et `enRepos` (ids). Banc : sauver puis recharger une Entreprise à Source relevée et une autre au repos.
R7.5 (R6.6b). `PendingActivityFields.sourceId` (`interludeFlow.ts:596`), posé à l'ouverture comme `depotId`
(`:857-859`) ; le cas `income` (`:976-983`) le lit pour passer le Statut à `prendreLesRevenus` et poser
`sourceDeRevenus`.

## Lot D — détail (2026-12-09, à juger) : les Événements d'Entreprise (ADE3 09)

Carte de l'existant (lecteur, 2026-12-09) : le tirage d'interlude est une étape à TABLE par héros (`eventStep`,
`interludeFlow.ts:292-302`), sa table `tableDuHeros` (`verdictsDInterlude.ts:263-266`, remplacement déterministe
`remplace`), sa rangée jouée par `jouerLaRangee` (`rangeesDeTable.ts:26-51`) : ops du monde, ops de feuille, `consequence`
(Flow). Les ops d'intermède deviennent des `ModificateurDIntermede` de la période (`opsDIntermede.ts:67-107`), morts à la
clôture ; `pourLaProchaineAventure` (`mecanique.ts:381-390`) prolonge un modificateur EXÉCUTÉ d'un héros jusqu'à la fin de
la prochaine aventure (ActiveEffect purgé à l'ouverture de l'interlude suivant, `upkeep.ts:244-262`). Rien ne porte une
durée sur une Entreprise.

### D0. Découpage du lot
- **D1** (ce détail) : la table, le choix de la table, une Entreprise par interlude, les effets de période d'une Entreprise,
  et les 32 rangées génériques sauf celles qui touchent un Trapping ou un employé.
- **D2** : les vingt Événements alternatifs (55-60, ADE3 10-19), sur le socle de D1 ; spécifié et jugé après D1.
- **Lot F** : les rangées qui lisent un Trapping ou un employé de l'Entreprise (06-08, 11-13, 37-39, 49-51, 67-69, 92-94),
  parce que le lot F pose les Trappings des niveaux ; D1 les déclare en donnée avec leur prose et `ops: []`, et le manifeste
  RAW garde l'écart jusqu'au lot F.

### D1.1 La table en donnée (09 l.7-139)
`tables.json` : `evenements-d-entreprise`, `kind: tiree`, d100, 32 rangées `min/max/label/descRef (ADE3 09 l.N)`, `enjeu`,
chaque effet en `ops` ou en `consequence` (Flow), aucune valeur dans le code.

### D1.2 Choisir sa table (09 l.5)
« If a Character has invested in an Enterprise, they may choose to instead roll on the Enterprise Events Table … only one
Character can make this substitute — a single Enterprise cannot be affected by more than one Event in the same downtime
phase. »
- Donnée : la table porte `auChoix: { tables: ['tableau-des-evenements','evenements-de-personnage'], quand: Condition }`,
  pendant offert de `remplace` (forcé). Condition neuve `gereUneEntreprise { sansEvenement?: true }`, évaluée pour le héros.
- Verdict : `tablesOffertes(h, s)` = `[tableDuHeros(h, s), ...celles dont auChoix vise la table du modèle et dont la
  Condition est vraie pour h]`. `tableDuHeros` reste la table par défaut.
- Geste : quand `tablesOffertes` en compte deux, l'étape du héros est d'abord un `choiceStep` `tableDEvenement` (patron
  `choixDInverser`, `interludeFlow.ts:469-479`), défaut la table personnelle, dont l'applier insère l'`eventStep` sur la
  table choisie. Le tirage persiste déjà `perHero.evenement.tableId`.
- Une par Entreprise : `sansEvenement` lit `perHero[*].evenement` des autres investisseurs de la même Entreprise
  (`entrepriseDuHeros`) : un tirage d'investisseur sur une table `auChoix` l'a déjà touchée. Seule source de vérité : le
  tirage persisté. Les étapes sont séquentielles, le choix du suivant voit le tirage du précédent.

### D1.3 Les effets de période d'une Entreprise
Les ops de Revenus d'intermède existantes gagnent la portée Entreprise, au lieu d'ops parallèles :
- `revenusInterdits` et `revenusDIntermede` acceptent `entreprise: true` (et `source?: 'laPlusPrise'|'auChoix'` pour 17-20
  et 73-75). Portée Entreprise : ne vise que les Revenus pris PAR une Source de l'Entreprise du héros touché
  (`sourceId`), quel que soit l'investisseur qui les prend ; les Revenus par la carrière ne sont pas visés.
- Stockage : sur l'Entreprise, `Entreprise.periode?: EffetDePeriode[]`, `EffetDePeriode = { op, source (id de rangée),
  jusqua: 'cloture'|'aventure', sourceId? }` : `cloture` meurt à la clôture de l'interlude (« this coming set of
  Endeavours », « until the start of the next adventure »), `aventure` à l'ouverture de l'interlude suivant (« until the
  end of the next adventure », purge à côté de `purgeAdventureEffects`). Un héros a déjà ses modificateurs de période ;
  l'Entreprise n'a pas de fiche, d'où son propre porteur. `jusqua` se lit de `pourLaProchaineAventure` (absent → `cloture`,
  `jusquALaFin` → `aventure`).
- Lecteurs uniques : `blocageDeRevenus` et `revenusDeLaPeriode` (verdicts l.314-368) ajoutent les effets de l'Entreprise
  quand la composition porte un `sourceId` ; `sourcesOuvertes` exclut les Sources d'une Entreprise `revenusInterdits`
  (donc aussi l'Earning du travail, `sourceDeGain`) ; le Statut d'une Source relevée pour la période passe par
  `sourcesDeLEntreprise`.

### D1.4 Les rangées (chaque effet, la couture qui le porte)
| Rangée | Effet (verbatim abrégé) | Couture |
|---|---|---|
| 01-02 Looming Bankruptcy | perd les avantages de la dernière Expansion, garde dette et intérêt, rétablie à la dette soldée ; sans Expansion, fermeture, dette restante | `Entreprise.suspendue?: true` : `niveauxDe` lit `atteint - 1` pour les apports et les Sources, `interetDu` le niveau réel ; levée par `entrepriseApresLeRemboursement` quand la dette tombe à 0. Niveau 1 : op `entrepriseFermee` (voir Q-D3) |
| 03-05 Recession | ni Earning ni Income par l'Entreprise jusqu'à la fin de la prochaine aventure | `revenusInterdits {entreprise, pourLaProchaineAventure: jusquALaFin}` |
| 06-08, 11-13, 37-39, 49-51, 67-69, 92-94 | Trapping, employé | lot F (D0) |
| 09-10 Interest Inflation | intérêt doublé jusqu'à la dette soldée | `interetMajore {facteur: 2, jusquAuSolde: true}` : `dette.majoration` + `jusquAuSolde`, que `entrepriseApresLInteret` ne lève pas |
| 14-16 New Competition | au moins un Income avec l'Entreprise cette période, à 50 % | `revenusDIntermede {entreprise, pct: -50}` + obligation (Q-D4) |
| 17-20 Forced to Diversify | la Source la plus utilisée indisponible cette période | `revenusInterdits {entreprise, source: 'laPlusPrise'}` ; « la plus utilisée » = valeur maison M22 (Q-D5) |
| 21-23 Dreaded Auditors | une Activité, ou 10 % du coût le plus haut (fondation ou dernière Expansion) | `consequence: choix` : `activitesDIntermede {delta:-1}` ou op `partDuCout {pct: 10}` (neuve : `max(cout)` des niveaux 1..atteint, débité au héros) |
| 24-26 Gimme a Discount | refuser (réputation) ou céder (Statuts des Sources peuvent baisser) | `choix` : refuser = aucun effet mécanique (narratif, prochaine aventure) ; céder = `revenusDIntermede {entreprise, standing: -1}` durable ? (Q-D6, M23) |
| 27-30 I Need a Holiday | le héros ne peut pas prendre Income ; les autres investisseurs si | `revenusInterdits` existant, portée héros (sans `entreprise`) |
| 31-33 Conservative Investments | aucun créancier pour développer cette période | `EffetDePeriode` `creancierInterdit` lu par `refusDuFinancement` |
| 34-36 The Grind | doit prendre un Income avant la prochaine aventure si possible | obligation (Q-D4) |
| 40-41 New Creditor | la dette passe à un autre créancier | op `creancierChange` : tirage au hasard (porte des jets) parmi `creanciers` de la sorte moins l'actuel, maison M24 |
| 42-44 Closed for Refurbishment | pas d'Income cette période ; ensuite bonus au gré du MJ | `revenusInterdits {entreprise}` ; le bonus de Test omis, documenté (pas de valeur dans le livre) |
| 45-48 Creditor Visits | rembourser sans Activité avant la prochaine aventure | `activiteOfferte {activites: ['rembourser-sa-dette']}` |
| 52-54 Breakup Opportunity | si Expansion : perdre la dernière Expansion, dette soldée ; redévelopper plus tard | `choix` : op `entrepriseScindee` = `developper` à rebours (niveau − 1, ses apports) + dette effacée |
| 55-60 Alternate Events | selon le gabarit | D2 : la rangée porte l'op `evenementDeLaSorte {rang: 1|2}`, qui joue la rangée `evenements[rang-1]` de la sorte (`lieuxServices`) par `jouerLaRangee` (Q-D2) |
| 61-63, 76-78 | aucun effet | `ops: []` |
| 64-66 Co-Ownership | accepter : la moitié de la dette payée ; « idées intéressantes » | `choix` : op `detteReduite {pct: 50}` ; les idées : narratives |
| 70-72 Merger | développer tout de suite, sans Activité, même endettée ; coût par créancier ajouté | `activiteOfferte {activites:['developper-son-entreprise']}` + `EffetDePeriode` `expansionMalgreLaDette` lu par `refusDeDevelopperLEntreprise` |
| 73-75 Desperate Customer | une Source au choix +1 au Statut jusqu'à la prochaine aventure | `revenusDIntermede {entreprise, source: 'auChoix', standing: +1}` (choix = `choiceStep` sur les Sources) |
| 79-81 Temporary Expansion | tous les avantages du niveau suivant jusqu'à la fin de la prochaine aventure, intérêt inchangé | `EffetDePeriode` `niveauProvisoire {delta: +1, jusqua: aventure}` lu par `niveauxDe` (apports, Sources), pas par `interetDu` ; sans niveau suivant, sans effet |
| 82-85 Taking Care of Itself | un Income tout de suite, hors budget | `activiteOfferte {activites: ['revenus']}` (à vérifier que l'offre accepte Revenus) |
| 86-88 Innovation | nouvelle Source, Statut de la deuxième plus haute, Compétence de gain différente | `Entreprise.sourcesInventees?: SourceDeRevenu[]`, lue par `sourcesDeLEntreprise` ; la Compétence au choix du héros parmi les Compétences de gain (LDB 08) non utilisées par les Sources, maison M25 |
| 89-91 Rolling Profits | une Source au choix +1 au Statut, durable | `Entreprise.relevesDurables?: Record<IdDeSource, number>` lu par `sourcesAtteintes` |
| 95-97 Unexpected Generosity | pas d'intérêt cette période | `EffetDePeriode` `interetOffert` lu par `interetDu` |
| 98-100 Offer to Buy-Out | accepter : l'Entreprise perdue, dette soldée, 2 × le coût le plus haut partagé | `choix` : op `entrepriseRachetee` : retire l'Entreprise (patron `entrepriseSaisie`), crédite `2 × max(cout)` aux investisseurs au prorata d'`investi` (M26, Q-D7) |

### D1.5 Valeurs maison neuves (révisables, `maison`)
M22 « la plus utilisée » = la Source la plus prise par les investisseurs à l'interlude précédent (`Entreprise.dernieresPrises`),
à égalité ou sans historique la première Source ; M23 céder la remise = Standing −1 sur toutes les Sources jusqu'à
ce que… (Q-D6) ; M24 nouveau créancier au hasard parmi les autres ; M25 Compétence de l'Innovation au choix ; M26 rachat
au prorata d'`investi`.

### D1.6 Preuves
Banc `entreprises.hors-store.test.ts` (fixtures `catalogueAvec`) : choix de la table offert à l'investisseur seul et une
fois par Entreprise ; chaque couture neuve par une rangée (03-05 jusqu'à la fin de l'aventure : Revenus et travail
refusés puis rouverts à l'interlude suivant ; 09-10 doublé gardé après un intérêt payé ; 01-02 apports du niveau
inférieur, intérêt du réel, rétabli au solde ; 79-81 ; 89-91 ; 98-100) ; sauvegarde des champs neufs ; mutations.

### Questions au juge (lot D)
- Q-D1 `auChoix` + Condition `gereUneEntreprise` contre un choix codé : la forme data-driven est-elle juste, et la Condition
  hors du lieu du groupe (évaluée pour un héros) a-t-elle déjà un contexte (`conditionCtxDe` lit le lieu) ?
- Q-D2 Alternate Events : rangée de la sorte (`lieuxServices.evenements`) jouée par une op, ou `si` sur la sorte dans la
  rangée de la table ?
- Q-D3 01-02 sans Expansion : « the business must close … All outstanding Debts remain » : la dette survit à
  l'établissement. Garder l'Entreprise sans établissement (niveau 0, `fermee`) ou une dette orpheline ?
- Q-D4 Obligations (14-16, 34-36 ; et 11 alt 2) : refuser la clôture tant que le héros peut et n'a pas pris Revenus, ou
  imposer Revenus à sa première Activité ? « if possible ».
- Q-D5/Q-D6/Q-D7 les valeurs maison M22-M26.
- Q-D8 D1.3 : `Entreprise.periode` est-il un porteur parallèle aux `ModificateurDIntermede` (interdit) ou leur extension
  légitime à un porteur sans fiche ?

## Révision 8 (2026-12-09) : juge du lot D, ronde 1 (CORRIGER, 4 bloquants, 16 à corriger), corrections intégrées

Le détail du lot D ci-dessus vaut, sauf ce que cette révision remplace.

### Bloquants
- **R8.B1 Ce qui dure jusqu'au solde vit dans la dette.** `DetteDEntreprise` porte trois champs distincts :
  `majoration` (07 l.27, jusqu'au premier intérêt payé, inchangé), `facteur?: number` (09-10, durable tant que la dette
  court) et `niveauSuspendu?: true` (01-02). `interetDu` = intérêt du niveau × `majoration ?? 1` × `facteur ?? 1`.
  `entrepriseMajoree` n'écrit que `majoration`, et une op neuve n'écrit que `facteur` ; `entrepriseInvestie` étale
  `...e.dette` en recomposant le montant. Ces champs meurent avec la dette par construction : aucun drapeau `jusquAuSolde`,
  aucune fonction de levée. `niveauxDe` lit `atteint − 1` pour les apports et les Sources quand `dette?.niveauSuspendu`,
  `interetDu` lit le niveau réel.
- **R8.B2 L'offre de la table se juge au rang de l'étape.** `ouvrirLInterlude` ne construit plus que l'étape du premier
  héros ; l'applier du dénouement de l'Événement d'un héros (`finishInterludeEvent` et l'inversion) insère l'étape du héros
  suivant (`{ insert }`), choix de table compris s'il y a lieu. `purseStep` reste après. Test : deux investisseurs, le
  premier prend la table d'Entreprise, le second ne voit jamais l'option.
- **R8.B3 82-85 hors budget et par l'Entreprise.** `refusDeRevenus` lit `coutDeLActivite` (l'offre compte, `offreDe`) au
  lieu de `refusDActivite(s, heroId)` à n = 1. `activiteOfferte` gagne `parLEntreprise?: true` : l'offre ne se consomme que
  par des Revenus à `sourceId` de l'Entreprise du héros. La rangée offre `revenus` et `revenus-5e`.
- **R8.B4 98-100 à l'accord de tous.** Le nœud `choix` de Flow gagne `unanime?: 'investisseurs'` : la question se pose à
  chaque investisseur vivant de l'Entreprise du héros, en `choiceStep` successives, `oui` seulement si tous acceptent, un
  refus suffit. Seule 98-100 l'emploie (« If the Character and their co-investors accept », 09 l.139) ; 52-54 et 64-66
  disent « the Character may accept » : choix du seul héros.

### À corriger
1. **Un seul porteur du Statut d'une Source** : `Entreprise.relevesDeStatut?: { source?: IdDeSource; standing: number;
   jusqua: 'cloture'|'aventure'|'durable' }[]` (sans `source` : toutes), appliqué par `sourcesDeLEntreprise` par-dessus
   `sourcesAtteintes`. 73-75 : +1, `cloture` ; 89-91 : +1, `durable` ; 24-26 céder : −1 sur toutes, `aventure` (M23).
   `revenusDIntermede.standing` n'est pas employé par les Entreprises.
2. Le champ de Source visée s'appelle `sourceVisee` (`'laPlusPrise'|'auChoix'`), pas `source`.
3. **31-33** : modificateur de groupe, op d'intermède neuve `financementInterdit {groupe: true}`, lue par
   `refusDuFinancement` ; pas `Entreprise.periode`.
4. **70-72** : l'exception à la dette est portée par l'offre et consommée avec elle : `activiteOfferte {activites:
   ['developper-son-entreprise'], malgreLaDette: true}` ; `refusDeDevelopperLEntreprise` ne refuse pas la dette quand la
   composition prend cette offre (`offreDe`).
5. **42-44** : le bonus est arbitré (M28, maison) : +10 aux Tests de gain par les Sources de l'Entreprise, durable
   (`Entreprise.modDeGain`, lu par `testDeGain` avec la Source). 01-02 « desperate scheme » : accroche d'aventure, omission
   documentée.
6. **Q-D3** : 01-02 sans Expansion = l'établissement revient au niveau 0 (non bâti, état existant), l'Entreprise et sa dette
   restent ; `interetDu` lit le taux du niveau `max(1, atteint)`. 01-02 avec Expansion sans dette : le niveau est perdu sans
   retour (M27, maison : rien ne le suspend, faute de dette à solder). Ops composées : `niveauPerdu` (01-02 sans dette ou
   sans Expansion, 52-54), `detteReduite {pct}` (64-66 à 50, 52-54 à 100) ; `entrepriseRachetee` retire l'Entreprise et sa
   dette (patron `entrepriseSaisie`) et crédite la somme.
7. **14-16** : le héros qui a tiré seul (« the Character … receives only 50 % », 09 l.31).
8. **Obligations (14-16, 34-36)** : op d'intermède `revenusObliges {parLEntreprise?}`, un prédicat `obligationDeRevenus`
   lu par `refusDActivite` (refuse la dépense qui rendrait les Revenus impossibles) et par le refus de clôture tant que
   `refusDeRevenus` vaut `null` (« if possible »).
9. **Une seule donnée des prises** : `Entreprise.dernieresPrises?: IdDeSource[]` (Sources prises à l'interlude précédent par
   ses investisseurs), écrite à la clôture ; `enRepos` disparaît (lot C migré) et se dérive (`alterne` ∩
   `dernieresPrises`) ; M22 « la plus utilisée » la lit aussi.
10. **Coût de référence** (21-23, 98-100) : un lecteur `coutDeReference = max(cout[1], cout[atteint])`.
11. **86-88** : avec une seule Source, le Statut est le sien (M25 étendue) ; la Source inventée a pour libellé « Innovation »
    suivi de la Compétence (i18n), sa Compétence au choix du héros parmi les Compétences de gain (LDB 08) qu'aucune Source
    n'emploie.
12. Le blocage par l'Entreprise passe par `sourcesOuvertes` / `refusDeLaSource` (message `entreprise.sourceInterdite`,
    distinct de `sourceEnRepos`), jamais par `blocageDeRevenus` sans `sourceId` : les Revenus de carrière restent ouverts.
13. **Q-D1** : `auChoix` retenu ; la Condition `gereUneEntreprise` (sans drapeau) s'évalue avec `party: [h]` et
    `monde.entreprises` au contexte ; l'exclusion « Entreprise déjà touchée » est portée par `tablesOffertes`.
14. **`Entreprise.periode`** : ses `op` sont des `ModificateurDIntermede` ; ses lecteurs sont `modificateursDe` (étendu aux
    effets de l'Entreprise du héros, avec `parLEntreprise`) et `sourcesOuvertes` (hors interlude aussi, pour l'Earning) ;
    les effets `cloture` se purgent après `reglerLesInterets` ; les ops neuves rejoignent `OpDeLEntreprise`. Portée :
    `parLEntreprise: true` vise les Revenus pris par une Source de l'Entreprise ; `investisseurs: true` les étend à tous ses
    investisseurs (03-05, 17-20, 42-44), sans lui le héros qui a tiré (14-16, 27-30 sans `parLEntreprise`).
15. Manifeste RAW : une entrée pour les rangées 55-60 (D2) et une pour les rangées à Trapping et employé (lot F), chacune à
    son ticket.
16. **40-41** : la dette vendue garde son montant et ses `impayes`, seul `creancier` change (lecture consignée).

### Notes intégrées
- `pourLaProchaineAventure: 'pendant'` est refusé par le schéma sur une op de Revenus.
- Lustria : `auChoix` s'offre aussi contre la table de Lustrie, les deux remplaçant l'Events Table (Lustria 87 l.7,
  ADE3 09 l.5) : lecture consignée.
- D2 aura une troisième durée (« the round of Endeavours following the next adventure ») : le paramètre naît en D2.
- `niveauxDe` reste l'unique lecteur du niveau effectif d'une Entreprise.

## Révision 9 (2026-12-09) : juge du lot D, ronde 2 (ACCEPTER AVEC CORRECTIONS), intégrée — spec du lot D1 close

- **N1** : l'étape du héros suivant se POUSSE dans la fenêtre d'insertion après `jouerLaRangee` (derrière les étapes que la
  conséquence de la rangée a poussées), elle ne se déclare pas par `{ insert }` (`commitStep`, `cascade.ts:1554-1555`).
  Expéditions et régional restent posés à l'ouverture devant le premier héros, `purseStep` reste dernière. Test : une
  rangée à conséquence `test` pour A, l'étape de B suit le Test de A.
- **P1** : prédicat unique `viseLesRevenus(m, sourceId?)` (patron `viseLaClasse`, verdicts l.306), appliqué par
  `blocageDeRevenus` (qui ignore les modificateurs `parLEntreprise` sans `sourceId`) et par `revenusDeLaPeriode`, qui
  reçoit la `sourceId`. Schéma : `investisseurs` exige `parLEntreprise` ; `groupe` exclut `investisseurs`.
- **P2** : `offreDe`, `coutDeLActivite` et `depenserDesActivites` reçoivent la `sourceId` : une offre `parLEntreprise` ne
  se consomme que par des Revenus à Source de l'Entreprise.
- **P3** : `choix.unanime: 'investisseurs'` : votent les investisseurs vivants qui participent à l'interlude (`perHero`),
  chacun en `choiceStep` à son `actorId` ; un `choiceStep` résolu d'office vaut `non` ; la branche `oui` attend le dernier
  accord (continuation du Flow sur les N étapes).
- **P4** : `dernieresPrises` est un multiset (une entrée par Revenus pris) ; M22 en lit le mode (ex aequo : la première
  Source) ; `enRepos` dérivé = `alterne` ∩ ensemble des prises, même sémantique, aventure comprise. Le champ `enRepos`
  du lot C n'est pas encore publié : aucune compatibilité de sauvegarde.
- **P5** : `detteReduite` qui amène la dette à 0 la supprime, par `entrepriseRemboursee` (l.184-188).
- **P6** : `financementInterdit` ne se lit qu'au développement (`niveau.entreprise` défini), pas à la fondation.
- **P7** : M28 se pose, ne s'accroît pas (`modDeGain` = 10, pas += 10) ; il arrive à `testDeGain` par la `SourceAtteinte`
  que calcule `sourcesDeLEntreprise`, lecteur unique.
- Une seule purge pour `relevesDeStatut` et `Entreprise.periode`, aux deux bornes : après `reglerLesInterets` (`cloture`) et
  à côté de `purgeAdventureEffects` (`aventure`).
- M27 consignée comme lecture de l'orchestrateur ; niveau 0 avec dette cohérent avec 08 l.9.

## Lot D2 — détail (2026-12-09, à juger) : les vingt Événements alternatifs (ADE3 10-19) et les exclusions du Gang

Carte de l'existant (lecteur, 2026-12-09, tête 738992b13d). Les principaux points :
- **Rangées 55-60.** Elles jouent `evenementDeLaSorte {rang}`, qui lance `jouerLaRangee` sur
  `lieuxServices.evenements[rang-1]` (`opsDuMonde.ts:311-315`). Le champ est vide pour les dix sortes.
- **Durées.** `Entreprise.periode` connaît `cloture` (« jusqu'au début de la prochaine aventure » : purge après
  `reglerLesInterets`) et `aventure` (« jusqu'à la fin de la prochaine aventure » : purge à l'ouverture de l'interlude
  suivant, `interludeFlow.ts:411`). Rien ne commence à l'interlude suivant.
- **Hook après tirage.** Il n'existe pas. `finishInterludeEvent` (`interludeFlow.ts:482`) est la seule porte d'un tirage
  d'intermède.
- **Ce qui couvre déjà les effets.**
  - Revenus de la période : `revenusDIntermede` et `revenusInterdits`, portées `parLEntreprise`, `investisseurs`,
    `sourceVisee`.
  - Autres ops : `revenusObliges`, `activiteOfferte`, `partDuCout`, `sinMod`, `competenceDeBase`, `niveauProvisoire`,
    `sourceInventee` et `faveurAcquittee`.
  - Flow : le nœud `choix` et le nœud `si`.

### D2.0 Principe : une seule couture neuve pour le différé, les « suites » d'une Entreprise

Deux formes de « plus tard » dans les vingt Événements partagent une même forme.

**Ce qui se joue à l'interlude qui suit la prochaine aventure** :
- Market AE1 : +50 % dans le « downtime following the next adventure » ;
- Gang AE2 : aucun Income « in the round of Endeavours following the next adventure » ;
- Publishing AE2 : ×2 ;
- Workshop AE1 : ×2 « if you discover a new source of supply in the next adventure » ;
- Tavern AE1 : le Statut baisse « if you haven't found a more affordable supplier by the end of that adventure ».

**Ce qui se joue après chaque tirage futur** : Troupe AE2 (« Roll 1d10 after all future rolls on the Enterprise Event
Table »).

**Design : une suite d'Entreprise.**
- **La donnée.** Une suite est une rangée, ou une table, de `tables.json` que l'Entreprise garde :
  `Entreprise.suites?: { table: IdDeTable; rangee?: IdDeRangee; quand: 'interludeSuivant' | 'apresChaqueEvenement';
  heroId }[]`.
- **L'op qui la pose.** Op neuve `suiteDEvenement { table, rangee?, quand }`, posée sur l'Entreprise du héros visé ;
  `heroId` est celui du tireur.
- **L'op qui la lève.** Op neuve `suiteLevee`, qui retire la suite en cours.

**Où se joue une suite** :
- `interludeSuivant` : à `ouvrirLInterlude`, après la purge `aventure` et l'événement régional, avant les étapes
  d'Événement des héros. Elle se joue une fois, puis se retire.
- `apresChaqueEvenement` : dans `finishInterludeEvent`, quand la table tirée est celle des Événements d'Entreprise et que
  l'Entreprise du tireur porte la suite. Elle est poussée derrière la rangée, avant le héros suivant (même règle que N1).
  Elle persiste jusqu'à `suiteLevee`.

**Comment elle se joue.**
- Avec `rangee`, la rangée se joue directement (`jouerLaRangee`, porteur `heroId`) : elle n'a pas de dé.
- Sans `rangee`, la table se tire par une étape à table : le dé passe par la porte unique des jets, comme l'`eventStep`.

**Ce que cela couvre.** La troisième durée n'est pas un nouveau `jusqua`. La suite joue à l'ouverture de l'interlude
suivant une rangée dont les ops ordinaires durent jusqu'à sa clôture.

**Les choix.** Les conditions « si vous avez trouvé… pendant l'aventure » sont des `choix` du tireur dans la rangée
différée. C'est la valeur maison M31 : pas de MJ, le joueur répond de son aventure (règle 7).

**Où vivent les rangées différées et les tables de suite.** Dans `tables.json`, sous une table
`suites-des-evenements-d-entreprise`, `kind: 'tiree'` avec `rangee` explicite. La table du mécène de la Troupe est d10,
`mecene-de-la-troupe`.

### D2.1 Les paramètres neufs des ops existantes (le paramètre naît du deuxième cas réel)

- **P-a `partDuCout.base: 'cout' | 'interet'`** (défaut `cout`), `pct` ≤ 1000.
  - Cas : Courier AE1 « triple the Enterprise's current Interest Payment » (pct 300) ; Noble AE1 « an amount equal to
    your current Interest Payments » (pct 100).
  - M30 (valeur maison) : la base `interet` est l'intérêt du niveau effectif (`credit.interet` de `niveauxDe(...).atteint`),
    dû ou non. Une Entreprise sans dette n'a pas d'intérêt dû (06 l.36), mais l'Événement chiffre un sacrifice.
  - Question au juge : faut-il plutôt prendre `interetDu`, qui vaut 0 sans dette ?
- **P-b `sourceVisee`** s'étend : `'laPlusPrise' | 'auChoix' | { id: IdDeSource } | { sauf: IdDeSource }`, sur
  `revenusDIntermede`, `revenusInterdits` et `statutDeSource`. Le prédicat unique reste `viseLesRevenus`.
  - Cas : Publishing AE1, choix entre `{ id: 'edition-annonces' }` et `{ sauf: 'edition-annonces' }` ; Tavern AE1, `{ id:
    'taverne-boire-et-manger' }` sur `statutDeSource`.
  - Le schéma vérifie que l'id est une Source d'une sorte d'Entreprise.
- **P-c `revenusInterdits.auDelaDe: int ≥ 1`** : refusés après N Revenus par l'Entreprise ce tour.
  - Le lecteur est `refusDeRevenus`, qui compte `st.sourcesDeRevenus` à Source de l'Entreprise.
  - Cas : Gang AE2 « only use the Income Endeavour once in this round ».
- **P-d `revenusObliges.toutes: true`** : tant qu'il reste des Activités, seules celles de Revenus sont admises.
  - Le lecteur est `obligationDeRevenus` et son refus des autres Activités.
  - Cas : Workshop AE2 « use all their Endeavours before the next adventure on Income Endeavours ». La branche `oui` du
    choix porte aussi `activiteOfferte {revenus}` : c'est le bonus « an additional free Income Endeavour ». Offert tout de
    suite à un héros obligé de tout prendre en Revenus, il équivaut à l'offrir à la fin.
  - « Unwilling » : le `choix` (non : rien). « Unable (Elf) » : le refus existant des Revenus s'applique, l'Événement n'a
    pas d'effet.
- **P-e `condition` gagne `pourLaProchaineAventure: 'pendant'`.** Il passe par le report existant des rangées
  (`combatEffects.ts:745`, `pendantLaProchaineAventure`). Cas : Gang AE1, Fatigué au début de la prochaine aventure. Un
  second cas réel existe-t-il ? La question va au juge ; sans lui, P-e reste puisque le report est générique.
- **P-f `sourceInventee`** gagne deux formes, en plus de l'Innovation au choix (D1) :
  - `source: { tests, statut }` : Source fixe. Knightly AE2, Melee (Cavalry), Or 2.
  - `deNiveauSuivant: true` : le héros choisit une Source neuve du niveau suivant. Noble AE2 ; sans niveau suivant, rien.
  - Les deux portent `jusqua?: 'cloture' | 'aventure'`, `SourceInventee.jusqua`, purgé par `entreprisesPurgees`.
  - Une Source inventée sans `jusqua` reste durable (Innovation).
- **P-g `gereUneEntreprise.sortes?: IdDeSorte[]`.** `MondeEnLecture.entreprises` expose la sorte de chaque Entreprise
  (`factions.ts:56`). Cas : les exclusions du Gang (D2.3).

### D2.2 Ops neuves (aucune op existante ne les porte, carte du lecteur)

- **`suiteDEvenement` et `suiteLevee`** (D2.0).
- **`faveurRabaissee`** : une Faveur due par le héros visé descend d'un niveau.
  - Les niveaux : `importante` → `majeure` → `mineure` → acquittée.
  - S'il en doit plusieurs, il la choisit (choiceStep) ; s'il n'en doit aucune, rien.
  - L'écrivain unique est `favorFlow.ts`.
  - Market AE2, 16 l.31 : « a Favour owed by you or the Enterprise ». La Faveur due au créancier d'une Entreprise est une
    Faveur due par le héros (`faveurAuCreancier`), donc couverte.
- **`penalitesDeStatutIgnorees { pourLaProchaineAventure }`**, patron `maladresseIgnoree`.
  - Le lecteur est `ligneDeStatut` (`engine/social.ts:165`) : une ligne de Statut négative tombe à 0.
  - Cas : Noble AE1 « ignore any penalties on Skill Tests due to your Status until the end of the next adventure ».
  - Le moteur ne pose de ligne de Statut qu'aux Tests sociaux (LDB 08) : la portée « Skill Tests » est couverte.

### D2.3 Les exclusions du Gang (12 l.53-57)

« the following events do not take place: A Visit from the Auditors, I Need a Holiday, Merger Opportunity, and Offer to
Buy Out. Instead, such events trigger the onset of a conflict with a rival criminal enterprise … use the details of
Alternative Event 1 ».

- **Les rangées concernées.** Les rangées 21-23, 27-30, 70-72 et 98-100 de `evenements-d-entreprise` reçoivent une
  `consequence` `si { gereUneEntreprise: { sortes: ['entreprise-bande'] } }` :
  - `alors` : `evenementDeLaSorte {rang: 1}` ;
  - `sinon` : l'effet actuel de la rangée (ses ops passent dans la branche).
- **Pourquoi cette forme.** C'est de la donnée sur la table : aucun `if` de sorte dans le code.

### D2.4 Les vingt rangées (`lieuxServices.evenements`, deux par sorte, prose verbatim + effets)

| Sorte | AE1 (55-57) | AE2 (58-60) |
|---|---|---|
| Courier 10 | l.31 `choix` payer : `partDuCout {base: interet, pct: 300}` / tenter de récupérer le colis : `[]` (narratif, « boosting the Enterprise's reputation » non chiffré) | l.35 `revenusDIntermede {pct: 50, parLEntreprise, investisseurs}` (cloture) ; infiltrateurs narratifs |
| Workshop 11 | l.27 `revenusInterdits {parLEntreprise, investisseurs}` + `suiteDEvenement {rangee: atelier-nouvel-approvisionnement, quand: interludeSuivant}` : `choix` « trouvé ? » oui → `revenusDIntermede {pct: 100, parLEntreprise, investisseurs}` | l.29 `choix` accepter : `revenusObliges {toutes}`, `activiteOfferte {revenus, revenus-5e}` / refuser : rien |
| Gang 12 | l.35 `choix` reculer : `revenusInterdits {parLEntreprise, investisseurs}` / riposter : `condition {fatigue, pourLaProchaineAventure: pendant}` (+20 contre les criminels : hors lot, D2.5) | l.39 `revenusDIntermede {pct: 50, parLEntreprise}`, `revenusInterdits {parLEntreprise, auDelaDe: 1}`, `suiteDEvenement {rangee: bande-se-faire-oublier, quand: interludeSuivant}` → `revenusInterdits {parLEntreprise}` |
| Temple 13 | l.29 `choix` châtier : `[]` / assumer : `sinMod {1}` (+20 envers le fidèle : D2.5) | l.31 : lot F (D2.5) |
| Knightly 14 | l.33 `[]` (narratif ; « no effect » sans PNJ) | l.37 `sourceInventee {source: {tests: [corps-a-corps (cavalerie)], statut: or 2}, jusqua: aventure}` |
| Tavern 15 | l.27 `suiteDEvenement {rangee: taverne-fournisseur, quand: interludeSuivant}` : `choix` « trouvé ? » non → `statutDeSource {standing: -1, sourceVisee: {id: taverne-boire-et-manger}, jusqua: durable}` | l.29 `revenusDIntermede {pct: 50, parLEntreprise, investisseurs}` ; rival narratif |
| Market 16 | l.29 `revenusInterdits {parLEntreprise, investisseurs}` + `suiteDEvenement {rangee: etal-demande-accumulee, quand: interludeSuivant}` → `revenusDIntermede {pct: 50, parLEntreprise, investisseurs}` | l.31 `faveurRabaissee` |
| Noble 17 | l.33 `choix` donner : `partDuCout {base: interet, pct: 100}`, `penalitesDeStatutIgnorees {jusquALaFin}` / refuser : rien | l.37 `sourceInventee {deNiveauSuivant, jusqua: cloture}` |
| Troupe 18 | l.29 `[]` (narratif) | l.31 `suiteDEvenement {table: mecene-de-la-troupe, quand: apresChaqueEvenement}` ; d10 : 1-2 `suiteLevee`, 3-7 rien, 8-10 `revenusDIntermede {pct: 100, parLEntreprise, investisseurs, pourLaProchaineAventure: jusquALaFin}` (la faveur demandée par le mécène : narratif, M32) |
| Publishing 19 | l.29 `choix` retirer l'annonce : `revenusDIntermede {pct: -50, parLEntreprise, investisseurs, sourceVisee: {id: edition-annonces}}` / la garder : idem `{sauf: edition-annonces}` | l.33 `choix` réimprimer : `activitesDIntermede {-1}`, `suiteDEvenement {rangee: edition-reimpression, quand: interludeSuivant}` → `revenusDIntermede {pct: 100, parLEntreprise, investisseurs}` / non : rien |

Notes de lecture :
- **« jusqu'au début de la prochaine aventure ».** Courier AE2, Tavern AE2, Market AE1, Noble AE2 et Publishing AE1 :
  `cloture`, cohérent avec D1 (73-75).
- **Les rangées différées** jouent à l'ouverture de l'interlude suivant, et leurs ops vivent jusqu'à sa clôture. Elles
  valent donc pour « the round of Endeavours following the next adventure ».
- **Gang AE2 « If you use the Income Endeavour before the next adventure, you gain +50% »** : le +50 % et le plafond
  valent pour le tireur seul, sans `investisseurs`, puisque le texte s'adresse à « you ». La suite interdit aux
  investisseurs (`parLEntreprise` seul, porteur = tireur).
  - Question au juge : le « you » d'un Événement d'Entreprise vise-t-il le tireur ou tous les investisseurs ?
  - D1 a lu `investisseurs` pour les Événements qui disent « No Character » / « Characters ».
- **Troupe AE2 « double the wealth »** : `pct: 100`. Les pct s'additionnent dans `revenusDeLaPeriode` ; un cumul avec un
  autre +50 % donne ×2,5. Lecture consignée.

### D2.5 Hors lot D2

- **Bonus aux Tests sociaux visant une catégorie de PNJ.** Gang AE1 « +20 bonus to interact with local criminals »,
  Temple AE1 « +20 bonus on all social Tests targeting the grateful lay-person ».
  - Aucun modificateur positif ciblé n'existe ; `socialPsychMod` ne rend que des malus.
  - C'est un système (le ciblage social par catégorie de PNJ), pas une Entreprise : issue neuve, sous-issue de l'épique
    de #5481, au manifeste RAW, la prose restant dans la rangée.
- **Temple AE2 (13 l.31)** : il lit le dieu du Temple, que fixe la consécration (13 l.19, règle spéciale du gabarit).
  Lot F : la rangée y reçoit ses ops. En D2, sa prose avec `ops: []`, et le manifeste RAW garde l'écart (entrée du lot F).
- **`grantTalent` à durée** (Bénédiction pour la prochaine aventure) : naît au lot F avec Temple AE2.

### D2.6 Valeurs maison neuves
- **M30** : base `interet` = intérêt du niveau effectif, dû ou non (P-a).
- **M31** : un fait d'aventure dont dépend un Événement (« if you discover… », « if you haven't found… ») est un `choix`
  du tireur, posé à l'ouverture de l'interlude suivant.
- **M32** : la faveur que demande le mécène de la Troupe (18 l.31) est narrative.

Chacune porte `maison` et sa réf au registre des valeurs maison, comme M22-M29.

### D2.7 Preuves (banc des Entreprises, tables de fixture, aucune donnée livrée)
1. **Suites.** Une `suiteDEvenement interludeSuivant` joue sa rangée à l'ouverture de l'interlude suivant, une fois, avant
   les Événements des héros ; ses Revenus +50 % valent ce tour-là seulement.
2. **Suite après chaque tirage.** Une `suiteDEvenement apresChaqueEvenement` tire sa table après chaque tirage futur de la
   table d'Entreprise par un investisseur de cette Entreprise, pas après un tirage d'une autre Entreprise ; `suiteLevee`
   l'arrête.
3. **P-a à P-g, une preuve chacun** :
   - triple de l'intérêt du niveau ;
   - Source par id et « sauf » ;
   - Revenus refusés au deuxième ;
   - autre Activité refusée sous `toutes` ;
   - Fatigué posé à la sortie de l'interlude ;
   - Source fixe purgée à `aventure` ; Source du niveau suivant purgée à `cloture` ;
   - Condition de sorte vraie pour la seule sorte nommée.
4. **`faveurRabaissee`** : importante → majeure ; mineure → acquittée ; choix entre deux Faveurs.
5. **`penalitesDeStatutIgnorees`** : la ligne de Statut négative d'un Test social tombe à 0 jusqu'à l'ouverture de
   l'interlude suivant.
6. **Exclusions.** Une Entreprise de la sorte de fixture « bande » qui tire la rangée de fixture à garde joue l'AE1 de sa
   sorte ; une autre sorte joue l'effet de la rangée.
7. **Sonde de fidélité au rendu** (non commitée) : les vingt rangées et les quatre gardes du Gang, rangée → ops → ligne
   ADE3.
8. **Manifeste RAW** : l'entrée D2 de D1 se ferme ; une entrée pour D2.5 (bonus social, issue neuve) ; l'entrée du lot F
   gagne Temple AE2.

### Questions au juge (lot D2)
- **Q1.** Les suites (D2.0) sont-elles la bonne forme unique pour la troisième durée et pour le d10 du mécène, plutôt
  qu'un `jusqua: 'interludeSuivant'` ?
- **Q2.** M30, la base `interet` : intérêt du niveau, ou `interetDu` (0 sans dette) ?
- **Q3.** Le « you » de Gang AE2 : le tireur seul ?
- **Q4.** P-e sans second cas réel : admis ?
- **Q5.** D2.5 : le bonus social ciblé hors lot (issue neuve) est-il conforme à « fini sans reste », alors qu'il touche un
  système distinct ?

## Révision 10 (2026-12-09) : juge du lot D2, ronde 1 (CORRIGER, 4 bloquants, 14 à corriger, 7 notes), intégrée

### Bloquants
- **R10.B1 — la suite après chaque tirage ne joue pas sur le tirage qui la pose.**
  - `finishInterludeEvent` lit les suites de l'Entreprise du tireur AVANT `jouerLaRangee`. Une suite posée par la rangée
    tirée ne joue donc pas sur ce tirage (18 l.31 « after all future rolls »).
  - `suiteDEvenement` ne repose pas une suite que l'Entreprise porte déjà (même rangée, même déclencheur).
  - Preuves : Troupe AE2 tiré, aucun d10 sur ce tirage ; au second tirage de la table, un seul d10 ; AE2 tiré deux fois,
    une seule suite.
- **R10.B2 — une seule lecture de portée pour les vingt rangées.**
  - « you » / « your Character » désigne le tireur.
  - « Characters », « No Character », « any Character » ou le nom de l'Entreprise (« the Troupe », « Market Parlour »,
    « Your Enterprise ») désignent ses investisseurs. 12 l.35 oppose « no Characters » à « your Character ».
  - Rangées réécrites :
    - Noble AE2 : la Source vaut pour le seul tireur ;
    - Publishing AE1, branche « retirer » : sans `investisseurs` ;
    - Publishing AE2 : sans `investisseurs` ;
    - Gang AE2 : sans `investisseurs`. La suite de Gang AE2 interdit au seul tireur, dont la portée tombe avec lui (R10.C2).
  - Publishing AE1, branche « garder » (« any Income gained ») : garde `investisseurs`.
  - Une Source au choix de Noble AE2 réservée au tireur passe par le champ neuf `SourceInventee.heroId?`, lu par
    `sourcesDeLEntreprise` pour ce seul héros.
- **R10.B3 — payer pour dire oui : le prix d'un `choix`, sans repli. L'op `partDuCout` et M29 disparaissent.**
  - Le montant d'un prix (`prixDuChoixSchema.montant`) gagne une forme `{ deLEntreprise: { base: 'cout' | 'interet',
    pct } }`, résolue par `resoudreLePrix` (qui reçoit l'état). La lecture se fait sur l'Entreprise du payeur
    (`entrepriseDuHeros`) : `coutDeReference` pour `cout`, `interetDuNiveau` (R10.C5) pour `interet`.
  - Un prix non couvert n'offre pas la branche payante, et la branche « non » se joue (`refusDuPrix`,
    `combatEffects.ts:1697-1698`).
  - Rangées :
    - **21-23 (D1)** : `choix` « payer 10 % » au `prix {deLEntreprise: {base: cout, pct: 10}}` ; `non` =
      `activitesDIntermede {-1}`. Sans les moyens, l'Activité se dépense : c'est 09 l.39 exactement, sans valeur maison.
      M29 et l'op `partDuCout` disparaissent du code, des données, des libellés, de `docs/vocabulaire-mecanique.md` et
      des tests (lot D1 non publié sur main).
    - **Courier AE1** : `choix` « dédommager » au `prix {interet, 300}`, `oui` : rien ; `non` (récupérer le colis) :
      narratif.
    - **Noble AE1** : `choix` « secourir » au `prix {interet, 100}`, `oui` : `penalitesDeStatutIgnorees` ; `non` : rien.
  - Preuves :
    - bourse vide : 21-23 dépense l'Activité, Noble ne pose rien ;
    - bourse pleine : la somme exacte est payée par le seul tireur.
- **R10.B4 — `deNiveauSuivant`.**
  - Le héros choisit parmi les Sources de `sourcesAtteintes(niveaux, reel + 1)` qui diffèrent des siennes, par id neuf ou
    par Statut plus haut.
  - Une Source inventée de même id qu'une Source atteinte la remplace dans `sourcesDeLEntreprise`.
  - Sans niveau suivant, rien.
  - Preuve : Domaine de fixture au niveau 3, sa Source d'impôt au Statut du niveau 4 jusqu'à la clôture, pour le seul
    tireur.

### À corriger
- **R10.C1 — les suites `interludeSuivant` sont des étapes de la séquence de `ouvrirLInterlude`.**
  - Ordre : `[...expeditions, regional, ...suites, premier héros, purseStep]`, et leur applier joue `jouerLaRangee`.
  - Preuve : une suite à `choix` se résout après le régional et avant l'Événement du premier héros.
- **R10.C2 — le porteur d'une suite.**
  - Une suite `interludeSuivant` se joue pour son tireur s'il participe à l'interlude.
  - Sinon, elle se joue pour l'investisseur participant que désigne `porteurDuPalier` (`entreprises.ts:252`), quand ses
    ops portent l'Entreprise.
  - Une suite à portée du seul tireur tombe avec lui.
  - La suite « après chaque tirage » se joue pour le tireur du tirage courant, jamais pour un `heroId` stocké.
- **R10.C3 — une seule forme de suite, et le déclencheur en donnée.**
  - Forme : `Entreprise.suites: ({ rangee; heroId; quand: 'interludeSuivant' } | { rangee; apres: IdDeTable })[]`.
  - Op `suiteDEvenement { rangee, quand?: 'interludeSuivant', apres?: IdDeTable }`, exactement l'un des deux.
  - `finishInterludeEvent` compare la table tirée à `apres` : aucun id de table dans le code.
  - Pas d'étape à table neuve. La suite de la Troupe est une rangée dont l'op est `tirageCommun {table:
    mecene-de-la-troupe}`. `tirageCommun` gagne la cible du héros visé, et le paramètre naît de ce deuxième cas.
  - Les rangées différées vivent dans `tables.json`, table `suites-des-evenements-d-entreprise`.
- **R10.C4 — la sauvegarde.**
  - `entrepriseSchema` (`save.ts:317-331`) gagne :
    - `suites`, avec la rangée et la table existantes au catalogue et un `heroId` investisseur ;
    - `sourcesInventees[].jusqua`, `.heroId` et `.label`.
  - Preuve : aller-retour de sauvegarde avec une suite de chaque forme et une Source à `jusqua`.
- **R10.C5 — un lecteur unique de l'intérêt du niveau.**
  - `interetDuNiveau(s, ref)` = `niveaux[max(1, reel) − 1].credit.interet × (dette?.facteur ?? 1)`.
  - Il est extrait d'`interetDu`, qui le multiplie par `majoration` et le met à 0 sans dette ou sous `interetOffert`.
  - M30 : la base `interet` lit `interetDuNiveau` (le niveau réel, 09 l.11 et l.115), dû ou non : 06 l.36 définit le
    montant, la dispense sans dette n'en fait pas 0.
- **R10.C6 — un `revenusDIntermede` posé sur l'Entreprise vaut aussi pour l'Earning.**
  - Le gain du travail par une Source de l'Entreprise (`payerLeTravail`, applier `revenusDuTravail`) lit le pct des
    `revenusDIntermede` de `Entreprise.periode`, hors interlude compris, par le prédicat `viseLesRevenus`.
  - Classe fermée pour toutes les rangées D1 et D2 qui posent un pct sur l'Entreprise.
  - Preuve : sous Troupe 8-10, un Earning de l'aventure par une Source de la Troupe est doublé.
- **R10.C7 — Workshop AE2 n'a pas d'effet pour un héros qui doit un devoir.**
  - Un héros dont le budget porte un devoir (`InterludeHeroState.elfDuty`) ne reçoit ni `revenusObliges {toutes}` ni
    l'offre (11 l.29, « if they are an Elf »).
  - La garde est la Condition de la branche (`si`) : rien dans l'op.
  - Preuve sur un Elfe.
- **R10.C8 — Market AE2, la Faveur rabaissée.**
  - Options : les Faveurs dues par le héros, et celles dues au créancier de la dette de son Entreprise par l'un de ses
    investisseurs (« owed by you or the Enterprise »).
  - Une Faveur rabaissée dont la progression atteint le seuil du nouveau niveau est acquittée par `acquitterLaFaveur`.
- **R10.C9 — P-e est la forme unique du report d'un État à la prochaine aventure.**
  - Second cas réel : Lustria 88 l.17.
  - Le double quart de Lustria (`activities.json:5942`) et l'issue `penitence` portent `pourLaProchaineAventure:
    'pendant'`, et le filtre implicite de `jouerLesOpsDIssue` (`interludeFlow.ts:1422-1424`) disparaît.
  - L'id de l'État est `extenue`.
  - Preuve : Exténué présent après `cloreLInterlude`, pour Gang AE1 et pour le double quart.
- **R10.C10 — Publishing AE1 « garder ».**
  - Effets : `revenusDIntermede {pct: −50, parLEntreprise, investisseurs}` + `revenusDIntermede {pct: +50,
    parLEntreprise, investisseurs, sourceVisee: {id: edition-annonces}}`.
  - P-b se limite à `{ id }`, sur `revenusDIntermede`, `revenusInterdits` et `statutDeSource`.
- **R10.C11 — le bonus aux Tests sociaux contre des Groupes reste dans #5481.**
  - Il naît au lot F avec Knightly 14 l.19, par extension de `socialMod` (`combatEffects.ts:1415-1421`).
  - Gang AE1 (« local criminals », groupe `criminel`) y reçoit son op, avec une entrée au manifeste RAW jusque-là.
  - Temple AE1 « the grateful lay-person » est un PNJ choisi par le MJ, sans entité en jeu : omission documentée au
    manifeste RAW.
  - Aucune issue neuve.
- **R10.C12 — M32 : le coût du mécène.**
  - Troupe 8-10 pose aussi `faveurAcquise {level: mineure, sens: due}` au héros visé (18 l.31, « provide some other
    favour »).
  - Valeur maison révisable.
- **R10.C13 — M33 : Tavern AE1 « decreases » = −1 au Standing, durable**, au pas de 09 l.107 et l.127.
- **R10.C14 — `sourceInventee.source` reprend le schéma d'une Source d'`apporte.sources`, libellé compris.**
  - Seule 86-88 prend le libellé « Innovation ».
  - Le tournoi de Knightly AE2 porte le sien.

### Notes intégrées
- **R10.N1** : l'id de Fatigué est `extenue`.
- **R10.N2** : la sorte se lit par `sv.kind.id` dans `niveauDeLEntrepriseGeree` (`factions.ts:61-66`).
  `MondeEnLecture.entreprises` reste `investi`.
- **R10.N3** : le lecteur de `penalitesDeStatutIgnorees` est `ligneStatut(acteur)` (`combatEffects.ts:1417-1419`).
- **R10.N4** : formes minimales.
  - P-c devient `revenusInterdits.uneFois: true`.
  - P-g devient `gereUneEntreprise.sorte: ref lieuxServices`.
  - Les exclusions du Gang lisent `{ sorte: entreprise-bande }`.
- **R10.N5** : le différé existant à l'ouverture est `pendingOrders` (`etat.ts:928`, `interludeFlow.ts:419`). Les suites
  vivent sur l'Entreprise pour deux raisons : leur porteur survit au tireur, et le déclencheur « après chaque tirage » est
  durable.
- **R10.N6** : M31 dit que la réponse « trouvé » domine. C'est la lecture d'une table sans MJ, où le joueur répond de son
  aventure.
- **R10.N7** : Publishing AE2 « réimprimer » porte le `si` d'une Activité restante. Sans Activité, la branche ne s'offre
  pas.

### Valeurs maison du lot D2 après la révision
- **M29** : retirée (R10.B3).
- **M30** : base `interet` = `interetDuNiveau`.
- **M31** : choix du tireur sur un fait d'aventure.
- **M32** : la Faveur mineure due au mécène.
- **M33** : −1 au Standing, durable.

## Révision 11 (2026-12-09) : juge du lot D2, ronde 2 (ACCEPTER AVEC CORRECTIONS), intégrée — spec du lot D2 close

- **R11.1 (R10.C7) — Condition neuve `devoirDIntermede`.**
  - Elle est vraie quand le héros évalué porte un devoir cet interlude (`InterludeHeroState.elfDuty`).
  - Elle se lit par un champ `devoirs?: Readonly<Record<string, true>>` de `ConditionCtx`, que `conditionCtxDe` remplit à
    côté de `activites`.
  - Elle s'évalue sur le seul porteur (`ccDuTesteur`).
  - Le `si` de Workshop AE2 joue sa branche sous `not devoirDIntermede`.
  - Jamais `species` : le devoir dépend de la durée et du modèle (LDB 23, `interludeFlow.ts:432-436`).
  - Preuves :
    - un Elfe sur un interlude de 3 semaines ne reçoit rien ;
    - un Elfe sur 1 semaine du LDB, sans devoir, reçoit l'obligation et l'offre.
- **R11.2 (R10.B2) — `sourcesDeLEntreprise(s, ref, heroId?)`.**
  - Sans `heroId`, aucune Source à `heroId` n'est rendue, ni en ajout ni en remplacement.
  - Avec `heroId`, celles de ce héros s'ajoutent ou remplacent.
  - Seuls les lecteurs par héros passent le leur : `sourceDuHeros`, `sourcesOuvertes`, donc `sourceDeGain` et
    `refusDeLaSource`.
  - Preuve : sous Noble AE2, un second investisseur garde la Source d'impôt au Statut du niveau atteint, et le tireur
    l'a au Statut du niveau suivant.
- **R11.3 (R10.B3) — la forme `montant.deLEntreprise`.**
  - Elle exige `payeur: 'heros'` (refine du schéma).
  - L'Entreprise lue est celle du payeur `payeurId`.
  - `prixLisible` (`codex/humanize.ts:987-989`) rend la forme : la part et la base.
  - `docs/vocabulaire-mecanique.md` se régénère par `npm run docs:vocabulaire` et ne s'édite pas.
- **R11.4 (R10.C2, R10.C3) — le porteur et la levée d'une suite.**
  - `suiteDEvenement {…, duTireur?: true}` (Gang AE2, Publishing AE2) se stocke sur la suite.
  - Une suite `duTireur` tombe quand son tireur ne participe pas.
  - Les autres passent à `porteurDuPalier` parmi les participants.
  - `suiteLevee` retire la suite de l'Entreprise dont la `rangee` est la source de l'op : `ContexteDuMonde.source`, posée
    par `jouerLaRangee` (`rangeesDeTable.ts:28`) et propagée par `tirageCommun` (`opsDuMonde.ts:500`).
  - Preuves :
    - 1-2 retire la suite, et un tirage suivant ne lance plus de d10 ;
    - 3-7 la garde ;
    - une suite `duTireur` dont le tireur est mort ne pose rien.

## Lot E — détail (2026-12-09, à juger) : la région d'une Entreprise (ADE3 10, 17)

Carte du lecteur du 2026-12-09 (lecture seule, HEAD de `chantier/5481` après D1). Textes : ADE3 10 l.21, l.27 ;
ADE3 17 l.19, l.25, l.29, l.47-53. ADE3 05-09 ne portent aucune règle de lieu ni de région (grep
`region|territor|province|city|village` : seuls 09 l.31, événement, et 09 l.127, hors sujet).

### E0. Ce qui existe

- `regionSchema` (`grammaire/region.ts:24-46`) : aucun rang de taille, ni `etendue` ni `terreTenue` (`git grep -nE
  "etendue|terreTenue" HEAD -- src` vide ; noms posés par `docs/plans/2026-12-01-lieu-unique.md:359, 391-398, 425`).
- Lecture d'un champ de région par la lignée : `decalageMeteoDeLaRoute`, `auNouveauMonde`, `merChaudeSurLaRoute`
  (`noyau/worldMap.ts:461-471`) ; position `ouSeTient` (l.428, lieu ou route du `travelPlan`) ; `regionDe` (l.439) ;
  `lignee` (l.447). Deux copies privées de `regionDe(s.worldMap, ouSeTient(s))` : `regionOuSeTientLeGroupe`
  (`opsDIntermede.ts:49`), `positionDuMarche` (`merchantFlow.ts:326`).
- `MondeEnLecture` (`engine/factions.ts:43`) porte `positionDuGroupe: RefDeLieu | null` (`null` en route) : aucune
  Condition ne lit une région.
- Classement de Compétence en donnée : `skills.json` `movement: true` lu par `isMovementSkill`. Aucun classement
  « voyager ou naviguer » ; l'enjeu `voyage` couvre aussi les maladies et l'exposition (non pertinent).
- `skillMod` (`mecanique.ts:1333`) : `{skill, mod, sense?}`, ni durée d'aventure ni `when`. Les mods de situation d'un
  Test (`FlowTest.modificateurs`) se jugent sans `monde` (`engine/skills.ts:118-125`) : une Condition de lieu y est
  toujours fausse.
- Prise de Revenus par héros : `interludeFlow.ts:1015-1025` (`sourcesDeRevenus`), différé à la clôture par
  `differerALaCloture` (`opsDIntermede.ts:290`), patron `closeOps: [statusMod]` (`interludeFlow.ts:968-975`).
- Statut aux Tests : `ligneStatut` dans `preparerLeTestDeScene` (`combatEffects.ts:1417-1422`), seul appelant de
  `ligneDeStatut` ; D2 y lit `penalitesDeStatutIgnorees`.
- Fonder : `niveaux[0].prerequis` (`grammaire/etablissement.ts:69`) jugé par `refusDeBatir(s, sorte)`
  (`developpement.ts:102`) sans héros ; `refusDuBatiment` (`verdictsDInterlude.ts:848`) a le `heroId` et ne le passe
  pas. Conditions `has {who, what:'talent'}` et `flag` existent. Le Talent *Noble Blood* est `noblesse`
  (`talents.json:3377`, LDB p.142, « N'importe quel Test influencé par votre Statut »).

### E1. La région (donnée de carte)

- `regionSchema` gagne `etendue?: 'localite' | 'province' | 'grande-province'` et `terreTenue?: true`, nommés
  (`nommerChamps`), sans provenance exigée (fait de carte, comme `decalageMeteo`). L'éditeur est schéma-piloté : les
  deux champs s'écrivent par le geste générique `valeur` ; le banc `ecrituresDesRegions`
  (`src/ecrituresJouees.testkit.ts`) les joue (garde `carte-field-editability-guard.test.ts`).
- Lecteurs dans `worldMap.ts`, sur le patron de la lignée : `etendueDe(carte, region)` = première `etendue` de
  `lignee` ; `terreTenueEn(carte, region)` = `lignee(...).some(r => r.terreTenue)`.
- `MondeEnLecture` gagne `regionsDuGroupe: readonly IdDeRegion[]`, les ids de `lignee(carte, regionDe(carte,
  ouSeTient(s)))`, construit une fois par `conditionCtxDe` ; les deux copies privées (`regionOuSeTientLeGroupe`,
  `positionDuMarche`) se résorbent sur un `regionDuGroupe(s)` exporté de `worldMap.ts`.
- Condition neuve `dansLaRegion {region: IdDeRegion}` : `ctx.monde?.regionsDuGroupe.includes(region)` (sans monde,
  fausse, `flowCore.ts:217`). Une seule Condition, lue par E2 et E4.

### E2. Le territoire d'une Entreprise et le bonus du *Courier Service* (10 l.21, l.27)

- Donnée de niveau : `apporte.territoire?: { etendueMax; bonus?: { competences: SkillRef[]; parEtendue:
  Partial<Record<Etendue, number>> } }`. Coursiers N1 : `etendueMax: province`, `parEtendue {province: 20, localite:
  40}` ; N3 : `etendueMax: grande-province`, `{grande-province: 20, province: 40, localite: 60}`. `apporte` se compose
  par niveau atteint (`placeServices`) : le plus haut niveau qui déclare `territoire` vaut. Compétences « to travel or
  navigate » (M34, maison, révisable) : `orientation`, `navigation`, `conduite-d-attelage`, `ramer`, `voile`,
  `survie-en-exterieur` (Survie : « travel » terrestre hors route ; juge, question 2).
- `Entreprise.territoire?: IdDeRegion` (type `etat.ts`, `entrepriseSchema` de `save.ts` strict). Choix joueur (règle 7 :
  le livre laisse la taille du « patch » à la table) : à la fondation, et à l'Expansion qui relève `etendueMax`, un
  `choiceStep` offre les régions de la lignée du lieu de l'Entreprise dont l'`etendue` ne dépasse pas `etendueMax` ;
  aucune offre (carte sans `etendue`) → pas de territoire, pas de bonus. Le choix entre par la composition existante
  (`CompositionDActivite`, `choixDeFenetre.ts`), pas par une fenêtre neuve.
- Au gain : un héros qui prend ses Revenus par une Source d'une Entreprise dont le niveau effectif (`niveauxDe(...)
  .atteint`) déclare `territoire.bonus` et qui a un `territoire` reçoit, par `differerALaCloture`, un `skillMod` par
  Compétence listée, `mod = parEtendue[etendueDe(territoire)]`, `when: {dansLaRegion: territoire}`,
  `pourLaProchaineAventure: 'jusquALaFin'`. `etendue` absente de `parEtendue` → rien.
- `skillMod` gagne `when?: Condition` et `pourLaProchaineAventure` (champs de `champsDuModExecute`). Lecture : le
  passif d'ActiveEffect `skillMod` à `when` se juge sur le `monde` du sujet ; `SujetContextualise` gagne `monde?`
  (`Pick<ConditionCtx, 'monde'>`), que `modificateursDeSituation` lit aussi (même trou : ses `when` de lieu étaient
  toujours faux). Les sites qui lancent un Test de voyage passent `monde` par un seul assembleur noyau
  `sujetDansLeMonde(s, sujet)` ; sans monde, la garde est fausse (un Test sans monde n'est pas un Test dans un
  territoire).

### E3. Le Statut doublé du *Noble Estate* (17 l.19)

- Donnée de sorte, au niveau 1 (`apporte`, composé à tous les niveaux) : `statutAuxTests?: { facteur: 2; investiMin:
  6 }` (6 sous de cuivre, 17 l.19 ; « Start-Up Costs, Expansion Costs, Debt Repayments or Interest Payments » = ce
  qu'`investi` cumule ; juge, question 3).
- Lecture dans la fermeture `ligneStatut` (`combatEffects.ts`) : `entrepriseDuHeros(s, acteur.id)` dont le niveau
  effectif déclare `statutAuxTests` et `investi[acteur.id] >= investiMin` → `value × facteur`, bonus et malus. Ordre
  avec D2 : le doublement d'abord, puis `penalitesDeStatutIgnorees` (une pénalité ignorée reste nulle).
- Portée : « any Skill Tests » se lit sur les lignes de Statut que le moteur produit (`MOD_DE_BASE_DU_STATUT`,
  `vsStatus`) ; LDB p.50-51 ne crée pas d'autre ligne de Statut.

### E4. Fonder un domaine (17 l.47-53)

- 17 l.49 est une condition d'accès dure (« there is no chance … must have the Noble Blood Talent, or … have been
  granted tenure ») dans les provinces « where land is held securely » ; les marches (l.53) n'en ont pas.
- `entreprise-domaine` niveau 1 `prerequis` : `any [ not terreTenue, has {who: caster, talent: noblesse}, flag
  tenure-accordee ]`. Condition neuve `terreTenue {}`, jugée au lieu du groupe (celui où l'on fonde) :
  `ctx.monde?.terreTenue`, booléen que `conditionCtxDe` pose par `terreTenueEn(carte, regionDuGroupe(s))`.
  `dansLaRegion` ne suffit pas : la liste des terres tenues serait recopiée dans chaque prérequis.
- La tenure accordée (l.51) est un fait de campagne : le drapeau `tenure-accordee`, posé par `setFlag` d'une scène.
  Aucune règle ne dit qui l'accorde : omission documentée au manifeste pour la décision narrative, le drapeau est la
  couture.
- `refusDeBatir(s, sorte, heroId?)` juge `prerequis` avec `caster` = le fondateur ; `refusDuBatiment` lui passe son
  `heroId`.

### E5. Hors lot E

- Le « turf » du Gang (12 l.17-29) n'est pas une région (C4).
- 17 l.25 (soldats dus à l'électeur), 17 l.29 (« major political figure ») : narration.
- Règles de lieu 11 l.19, 13 l.19, 15 l.19 : lot F (C9).

### E6. Valeurs maison neuves

| # | Valeur | Raison |
|---|---|---|
| M34 | Compétences « to travel or navigate » du Courier | 10 l.21 ne les nomme pas |
| M35 | Territoire choisi à la fondation et à l'Expansion qui l'élargit | 10 l.21, l.27 laissent la taille du « patch » à la table |

### E7. Preuves (banc des Entreprises, carte et sortes de fixture)

1. Région : `etendueDe` / `terreTenueEn` par la lignée ; écriture des deux champs par le banc d'éditeur.
2. `dansLaRegion` : vraie au lieu, vraie en route dans la région, fausse ailleurs et sans monde.
3. Courier : fondation avec choix de territoire (offres bornées par `etendueMax`) ; Revenus par la Source → à
   l'aventure suivante, Test d'une Compétence listée +40 dans une localité, 0 hors territoire ; l'aventure d'après, 0 ;
   N3 relève à +60.
4. Noble : malus de Statut −10 doublé à −20, bonus doublé ; investi 5 → simple ; avec `penalitesDeStatutIgnorees` → 0.
5. Domaine : refus en terre tenue sans Talent ; accepté avec `noblesse` au fondateur (pas d'un autre membre), avec le
   drapeau, ou hors terre tenue.
6. Mutations : chaque garde (when, investiMin, terreTenue, etendueMax) retirée fait rougir un test.

### Questions au juge (lot E)

1. `skillMod.when` jugé sur `SujetContextualise.monde` : est-ce la bonne couture, ou un socle existant porte-t-il déjà
   un modificateur de Test gardé par le lieu ?
2. M34 : Survie en extérieur et Perception sont-elles des Tests « to travel or navigate » ?
3. 17 l.19 : `investi` cumule-t-il exactement les quatre postes nommés (intérêts compris) ?
4. E4 : `terreTenue` Condition neuve, ou `dansLaRegion` suffit-elle avec une liste de régions écrite en donnée ?
5. Le choix du territoire (M35) : ce choix est-il une règle 7, ou le territoire se dérive-t-il de la carte ?
