# Le monde qui joue seul : un projet d'observation, et l'outillage commun des projets

Ticket: #5580

Plan de cadrage du 2026-12-02, mesuré à `e0db64fc` (`main`). Évaluation d'ingénierie, révisable : il ne tranche
aucune règle de jeu. Il se supprime quand l'épique est soldée.

**Jugement.** Un juge neuf (fiche `.claude/agents/juge.md`), ronde 1 sur la v1 : CORRIGER, sept points bloquants
(une couture mal citée ; P1 supposait l'écrivain de position de L3e ; la vue du monde manquait au noyau ; la faction
d'une compagnie, l'écrivain de position et la rencontre entre compagnies déjà tenus par #5474 ; la chronique laissée au
projet ; la construction de page dupliquée) et six à corriger, intégrés en v2. Ronde 2 sur la v2 : CORRIGER, un point
bloquant (la géographie à la base n'avait ni place au schéma ni couture de composition) et huit à corriger (N0 à bâtir
sur les lecteurs existants, la faction et la position de toute compagnie, le journal daté, le lieu du constructeur de
page), intégrés en v3 sans troisième ronde.

## 1. Qualification

- **Demande** (laurent, 2026-12-02, en fil) : « Avec notre ssytème de bande, nos lieux, et tout ce qui en découle, on
  peut imaginer un "jeu" qui affiche une map du Reikland/Empire avec ses villes, ses lieux ... et le jeu joue tout
  seule, nous on est un peu comme "Dieu" qui observe le monde évoluer tout seul. Le but c'est juste dans brancher tout
  ce qui tu as fait sur un vrai projet. » Puis : « L'occasion aussi de voir les outils/rules/skills/agents/docs sur les
  projets » ; « On est encore en cours de migration donc pas certains qu'ils soient dans l'état attendu » ; « Les rules
  peuvent etre bien pour les projets (genre le système de cat je crois) ».
- **But réel** : deux buts liés. (1) Un projet qui *consomme* la machinerie commune déjà livrée (compagnies, lieux,
  factions, tenue, combat automatique, `pions`, horloge) et qui révèle ce qui lui manque encore pour qu'un monde vive
  sans joueur. (2) Que créer et travailler dans un projet soit outillé et documenté au même niveau pour tous les
  projets, ce que la migration multi-projets (#4903) a laissé inégal.
- **Livrable** : ce plan, l'épique et ses lots ; puis les lots P0 et P1 livrés par PR.
- **Fini** (épique) : sur une carte du Reikland, des compagnies de factions rivales se déplacent de lieu en lieu
  jour après jour, se battent en automatique quand elles se croisent, et le vainqueur change la tenue du lieu ;
  l'observateur suit la carte, le calendrier et la chronique, et rejoue un combat dans `pions`. Le projet ne porte que
  son contenu, sa configuration et sa page ; toute machinerie est au noyau.
- **Déjà tranché** :
  - Aucun jeu n'est principal ; un projet vit sous `projets/<nom>/`, fermé, lit le noyau par sa porte, naît par
    `npm run ops:projet` avec une ligne `COUCHES` sans ouverture (#4903, #5198, #5233).
  - Les règles de chantier de l'épique #5197, verbatims de l'utilisateur du 2026-11-28 : « sans créer un état
    intermédiaire mi-migration car notre fléaux reste les demi migration jamais terminé » (7) ; « Pas mal des choses
    que tu m'as remonté sont liés au système de jeu, ce n'est pas spécifique a notre jeu, c'est utile a tous les jeux »,
    « a notre moteur de jeu, pas aux régles du jeu » (15). Le tour de campagne et les ordres de l'IA sont donc de la
    machinerie du noyau (#5221, #5214), pas du projet.
  - La forme du lieu, de sa tenue, des factions et de la position d'une compagnie : design jugé
    `docs/plans/2026-12-01-lieu-unique.md`.
  - Lancer un combat est une capacité commune (#4903 H7, `src/hote/combat.ts`), rejouée par `pions`.
- **Irréversible** : rien ; tout passe par branche, PR et file de fusion.

## 2. Mesure (à `e0db64fc`)

### 2.1 Ce que le projet peut brancher dès aujourd'hui

| Capacité | Où | État |
|---|---|---|
| Plusieurs compagnies dans une partie, chacune sa réserve et sa position | `Compagnie` (`src/noyau/etat.ts:509-516`), `compagnies`, `compagnieDuGroupe` (:549-552) | fusionné |
| Créer une compagnie, recruter (à gages), engager, mettre en réserve | `creerLaCompagnie`, `recruterLeHeros`, `engagerLeHeros`, `mettreEnReserve` (`src/noyau/actionsDuNoyau.ts:184-199`) | fusionné ; une compagnie se forme au lieu du groupe (`src/noyau/partyFlow.ts:1232`) |
| Richesse de départ, gages hebdomadaires | `JeuOuvert.richesseDeDepartDeCompagnie` (`src/hote/partie.ts:19-26`), `src/noyau/gages.ts` | fusionné |
| Carte du monde : lieux, routes en km, taille, richesse, services, tenant, présences | `WorldMap`, `MapPlace`, `MapRoute` (`src/noyau/worldMap.ts:70`, `:164`, `:196`) | fusionné ; une carte entre dans l'état partiel de `ouvrirAuGroupe` (`src/hote/partie.ts:131`), comme le roguelite (`projets/roguelite/src/noyau/partie.ts:100`) |
| Factions, attitudes, tenant d'un lieu ; Effets de tenue | `src/data/factions.json` (2 entrées), `src/engine/factions.ts` (`tenantDe`, `attitudeEnvers`, `factionsPresentes`), ops `changerDeTenant`, `presenceDeFaction`, `poserAttitude` (`src/engine/faitsDOp.ts:41-43`, `src/noyau/tenueFlow.ts`) | fusionné (#5473) ; une compagnie n'a pas encore de faction (`Compagnie` sans champ) |
| Horloge et calendrier impérial | `src/engine/clock.ts`, geste `laisserPasserLeTemps` | fusionné |
| Combat automatique entre la compagnie du groupe et une autre compagnie | `EncounterSpec.adversaire` (`src/noyau/monde/encounterAuthoring.ts:77-78`), `jouerLeCombat` (`src/hote/combat.ts:95`), prouvé par malepierre (`projets/malepierre/bataille.ts`) | fusionné ; 15 contre 15 : 10 à 20 s (`.claude/soldes/5203.md`) |
| Rejeu d'un combat, écran d'une bande | `hotes/pions/rejeu.ts`, `bande.ts` | fusionné |
| Page web d'un projet | `projets/roguelite/construire.mjs` (vite, kit, pions), `hotes/kit/` | fusionné |

### 2.2 Ce qui manque au noyau pour qu'un monde vive sans joueur

- **M1. Déplacer une compagnie qui n'est pas celle du groupe.** L'op `deplacerCompagnie` n'écrit que la compagnie du
  groupe (`avecLaPosition`, `src/noyau/compagnies.ts:57` ; `src/noyau/lieuFlow.ts:59-66`) ; jouer une autre compagnie
  passe par l'écran du lieu (`refusDeJouerLaCompagnie`, `src/noyau/lieuFlow.ts:130`). Le voyage (`travelFlow`) ne
  mène que le groupe.
- **M2. Une rencontre entre deux compagnies quelconques au même lieu**, aucune n'étant celle du groupe : le camp
  « groupe » d'une rencontre est toujours `compagnieDuGroupe`. C'est le reste du lot L3 du lieu (#5474, #5212 :
  « rencontre entre compagnies au même lieu »).
- **M3. Le tour de campagne** : faire avancer le monde d'un tour, chaque compagnie de l'IA donnant son ordre, résolus
  ensemble dans un ordre déterministe pour la graine, une collision lançant M2 (#5221, libre, déclaré bloqué par
  #5212).
- **M4. Les ordres de l'IA hors combat** : choisir une destination, tenir, recruter, par les verbes du joueur et un
  profil fourni par le projet (#5214, tenu par le fil roguelite).
- **M5. La faction d'une compagnie** : `Compagnie.faction` (design du lieu § 3.4), pas encore écrite.
- **M6. Une partie sans siège joueur** : toute partie ouvre la compagnie du groupe (amendement A1 du lieu). Un
  observateur n'en joue aucune ; à mesurer au design de M3 (une compagnie du groupe vide, hors carte, suffit-elle ?).
- **M7. Une vue du monde qui ne dépend pas du groupe.** `carteEnVue` (`src/noyau/carteEnVue.ts:94-98`) rend `null`
  hors de la fenêtre `carteDuMonde` ou quand le groupe n'est à aucun lieu, et son plan (`:77-89`) ne porte ni tenant
  ni compagnies ; la tenue d'un lieu est projetée par `tenueDuLieuEnVue` (`src/noyau/lieuEnVue.ts:96-109`), câblé sur
  `lieuDuGroupe`, et `planDepuis` exige le lieu du groupe (`carteEnVue.ts:77`). Un observateur a besoin des lieux, des
  routes, du tenant de chaque lieu et des compagnies posées, sans groupe. #3534 pose la même classe.
- **M8. La chronique du monde** : un relevé structuré des faits du monde (déplacements, combats, changements de
  tenant), que le noyau émet et qu'un affichage rend. C'est le journal du noyau (#4574, tenu par un autre compte) ; le
  récapitulatif de chapitre a déjà une `chronique` (`src/noyau/chapitre-recap.hors-store.test.ts:92-100`). Il lui faut
  un journal daté qui survit aux scènes : il se remet à zéro à l'entrée en scène (`src/noyau/entreeEnScene.ts:62`), ce
  que traite #3534 L3 (« journal au jour le jour »).
- **Un dessin manque à `pions`** : aucune carte du monde ; `pions` ne dessine que le plateau tactique, le rejeu et
  l'écran d'une bande. Le jeu de stratégie (#4903 § 9.1) et la cité contestée de malepierre (#5215) en auront besoin.
  Les couleurs d'une faction naissent avec la région (L8 du lieu, #5490) : avant, le tenant se dessine par son nom.
- **La construction d'une page web de projet** est codée en dur pour le roguelite (`projets/roguelite/construire.mjs`,
  `dist/roguelite`, sa façade) : un deuxième projet web en ferait une copie.
- **Qui tient quoi.** M1 et M2 sont le lot L3e de #5474 (DoD : « pose trois compagnies sur […] cinq lieux, les
  déplace, lance une rencontre entre deux compagnies » ; commentaire du 2026-12-02 05:06 : L3e « tranche à son plan un
  writer noyau généralisé ») ; M5 est son lot L3g (`changerDeFaction`, commentaire du 2026-12-02 08:58). Les deux sont
  tenus par le fil du lieu. M2 exige aussi les camps portés par le combattant (#5210 : le camp « groupe » vient de
  `party` et de `kind`) et une scène de rencontre au lieu (`refusDeLancerLeCombat`, `src/noyau/combatEffects.ts:1852`).
  #5210 se déclare bloqué par #5205 (la V1 de malepierre). Deux réserves : L3e peut choisir de déplacer une compagnie
  en la jouant (L3f) plutôt que par un écrivain généralisé (commentaire du 2026-12-02 05:06) ; et l'écrivain de L3g,
  `changerDeFaction`, ne vise que la compagnie du groupe. Si L3e ne pose pas l'écrivain de toute compagnie, ou L3g la
  faction de toute compagnie, N2 les porte.

### 2.3 L'outillage des projets

| Projet | Règle d'agent | Scripts npm | Épique | Recette |
|---|---|---|---|---|
| `roguelite` | `.claude/rules/roguelite.md` | `roguelite:tests`, `:construire`, `:recette` | #4947 | job `roguelite-recette` |
| `jeu-de-role` | `.claude/rules/jeu-de-role.md` | `jeu-de-role:tests`, `:construire`, `:ouvrir`, `:web`, `:bureau`, `:recette`, `:docs` | #5004 | job `jeu-de-role-recette` |
| `malepierre` | **aucune** | **aucun** | #5197 | sa suite seule |

- Le geste `ops:projet` (`scripts/ops/projet.mjs`, #5233) pose `partie.ts`, sa recette, la ligne de `COUCHES` et la
  rangée de `docs/architecture.md` ; il ne pose ni règle d'agent ni script npm. Malepierre, né par lui, n'a donc ni
  l'une ni l'autre.
- Les deux règles existantes répètent le même contrat à la main (zone fermée, lecture par la porte, couture manquante
  en ticket sous l'épique de retours par sa forme générique, `test:perimetre` et `typecheck:fast`, valeurs
  d'adaptation contre règle de jeu, où vivent les arbitrages) : une duplication que chaque projet neuf recopierait.
- Ce que l'épique #5197 a tranché pour tout projet (la `SaveGame` seul état durable, ouvertures qui ne font que
  décroître, aucune demi-migration, la mécanique part d'un système existant) et ce que la composition d'un jeu pose
  (#4919 : un projet compose son catalogue, édition, livres, éléments retenus, contenu propre au livre du projet
  #5218) ne sont écrits dans aucune règle que lise un agent qui travaille sous `projets/`.
- `AGENTS.md` ne route ni « créer un projet » ni « travailler dans un projet ».
- Aucun skill ni agent ne vise les projets ; aucun n'est attendu : la règle à `paths: projets/**` est chargée à la
  lecture de tout fichier de projet, et le geste est un script.

## 3. Hypothèses (révisables)

- **H1. Un projet d'observation, distinct du jeu de stratégie.** Le jeu de stratégie (#4903 § 9.1) donne un siège au
  joueur ; ce projet n'en donne aucun. Les deux consomment la même machinerie (M1 à M6) ; ce projet en est le cas à
  zéro siège, le premier consommateur. Nom de travail : `projets/chroniques/` (« Chroniques du Reikland ») ; le titre
  revient à l'utilisateur, le dossier se renomme par un geste.
- **H2. Le Reikland d'abord, en contenu du projet.** L'Empire vient par extension de la carte. Une `WorldMap` est un
  champ du paquet de projet (`src/data/schemas/defs-scenes/projet.ts:94`), et chaque lieu y mène à une scène du même
  paquet (`defs-scenes/worldmap.ts:151`) : aucune couture ne compose une carte depuis la base. La carte du Reikland est
  donc la carte du projet, ses lieux nommés comme au Codex des lieux (`src/data/locations.json`, racine `reikland`), sa
  scène de rencontre par lieu, les positions et les km qu'aucun livre ne chiffre étant des valeurs d'adaptation
  tracées au ticket du lot. La géographie passe à la base quand un deuxième projet la lit, par la couture que pose
  #3534 L0 (un lieu de carte qui désigne une entrée du Codex, sa scène optionnelle) ; la carte du chapitre 1 du jeu de
  rôle (`carte-edo-ch1`) est une carte de campagne, pas ce deuxième lecteur.
- **H3. Aucune boucle de monde dans le projet.** Faire avancer le monde, choisir les ordres de l'IA, résoudre les
  collisions est M3 et M4, au noyau (verbatims 7 et 15 de #5197). Le projet ne déclare que sa configuration : ses
  compagnies de départ, leurs factions, leurs profils d'IA, la durée d'un tour. Tant que M3 n'est pas livré, le monde
  du projet est posé et son temps passe, mais personne ne bouge ; aucune boucle provisoire n'est écrite pour le faire
  bouger plus tôt.
- **H4. Combat tactique automatique, compagnies de cinq.** Une collision se joue par `jouerLeCombat` en cadence
  `auto`, sans affichage, et l'observateur la rejoue à la demande dans `pions`. Le coût mesuré (10 à 20 s pour 15
  contre 15) fixe l'effectif de départ à cinq, valeur d'adaptation. La Puissance de bataille (ADE II 8,
  `src/engine/massBattle.ts`) se réévalue si un tour doit résoudre plus de quelques collisions.
- **H5. La carte du monde est un dessin de `pions`** (`hotes/pions/carte.ts`) sur la vue du monde du noyau (M7) :
  lieux, routes, tenant de chaque lieu, compagnies posées. Les couleurs de faction attendent #5490.
- **H6. Une règle commune des projets** (`.claude/rules/projets.md`, `paths: projets/**`) porte le contrat de tout
  projet ; la règle d'un projet ne garde que ce qui lui est propre. `ops:projet` pose la règle du projet neuf, qui nomme son épique. C'est la lecture de « Les rules peuvent etre bien pour les projets (genre le système de cat
  je crois) » : « cat » lu comme le catalogue, c'est-à-dire la composition d'un jeu (#4919), que la règle commune
  route. Cette lecture est révisable, consignée au ticket : si « cat » désigne autre chose, seul le contenu de la règle
  change.
- **H7. Une seule commande de suite pour tous les projets** : `npm test -- projets/<nom>`, que `scripts/test/run.mjs`
  filtre par chemin. Les scripts `roguelite:tests` et `jeu-de-role:tests` ne diffèrent que par ce chemin : ils se
  retirent, et aucun script `<nom>:tests` ne naît. Un projet garde les scripts de ses gestes propres (construire,
  recette).

## 4. Lots

| Lot | Contenu | Après | Preuve de fini |
|---|---|---|---|
| P0 #5581 | Outillage commun des projets : `.claude/rules/projets.md` (`paths: projets/**` : contrat commun, composition du catalogue, épique et arbitrages, commande de suite) ; `roguelite.md` et `jeu-de-role.md` réduites à leur propre, leurs fiches et leurs lignes `Porteur :` suivies ; `roguelite:tests` et `jeu-de-role:tests` retirés (H7) ; `ops:projet -- <nom> --epique <N>` pose aussi `.claude/rules/<nom>.md` (ses `paths`, son épique, son label) ; malepierre reçoit la sienne ; `AGENTS.md` route « créer un projet, travailler dans un projet » ; puis `projets/chroniques/` naît par le geste, avec son épique | — | `scripts/ops/projet.test.mjs` prouve la règle posée ; chaque consigne propre des deux règles réduites se retrouve dans la règle commune ou la sienne (relevé au ticket) ; `scripts/guards/memoire-forme.mjs`, 4 Ko par règle, globs par `git ls-files` ; `npm test -- projets/malepierre` et `projets/chroniques` verts ; `docs:check`, typecheck complet, lint |
| C1 #5582 | La construction d'une page web de projet, commune : extraite de `projets/roguelite/construire.mjs` vers `scripts/web/`, paramétrée par l'entrée, la façade et la sortie du projet, lue par chaque projet par l'exception `outillage` de sa ligne de `COUCHES` (comme `recette/commun.mjs`) ; le roguelite migré | — (courrier au fil roguelite) | `npm run roguelite:construire` et `roguelite:recette` verts, images identiques à la référence |
| N0 #5583 | Noyau : la vue du monde sans groupe (M7), par `tenueDuLieuEnVue` et `planDepuis` généralisés à un lieu en paramètre, sans lecteur parallèle ; prérequis partagé avec #3534 | — (courrier au fil du lieu) | suite du noyau : la vue d'une partie dont le groupe n'est à aucun lieu rend lieux, routes, tenants et compagnies posées |
| P1 #5584 | Le monde posé : la carte du Reikland, contenu du projet (H2), ouverte par l'état partiel de `ouvrirAuGroupe` ; la carte dessinée par `pions` (`carte.ts`) sur la vue N0 ; la page d'observation (carte, calendrier, tenants) construite par C1, avec son script `chroniques:construire` joué en CI ; le temps passe par `laisserPasserLeTemps`. Les compagnies y entrent quand L3e sait les poser à des lieux différents | P0, C1, N0 | suite du projet (ouvrir, laisser passer le temps, sauver, recharger) ; test DOM de `carte.ts` ; construction de la page en CI |
| L3e, L3g | Lots du lieu (#5474), tenus par son fil : écrivain de la position de toute compagnie (M1), rencontre entre deux compagnies au même lieu (M2), faction d'une compagnie (M5) | fil du lieu ; M2 après #5210 | DoD de #5474 |
| N2 | Noyau : le tour de campagne (#5221) dans sa forme entière, avec les contraintes D1 et D2 de #5325 ; il consomme les écrivains de L3e et L3g sans en écrire ; une partie sans siège (M6) ; la scène de rencontre d'un lieu | L3e, L3g, #5210 ; design jugé | DoD de #5221 ; une suite joue trois tours à zéro siège et trois compagnies de l'IA |
| N3 | Noyau : les ordres de l'IA hors combat (#5214), par courrier au fil roguelite qui le tient | N2 | une compagnie de l'IA choisit et joue son ordre par les verbes du joueur |
| P2 #5585 | Le monde qui joue : compagnies de départ, factions, profils d'IA et durée d'un tour du projet ; la chronique du noyau (M8, #4574) rendue par `pions` ; le rejeu d'un combat | N2, N3, M8 (#4574, #3534 L3) | recette : dix tours à la graine 1, identiques au rechargement ; un combat rejoué |
| P3 et suite | Les lieux qui se développent (L4 du lieu, #5479), l'économie (marchés, gages), la région et ses maisons nobles, couleurs comprises (L8, #5490), l'Empire | lots du lieu | à leur ouverture |

P0, C1 et N0 partent maintenant ; ils ne touchent aucun ticket tenu. Ce plan écrit par courrier au fil du lieu
(#5474 : L3e pose-t-il l'écrivain de position de toute compagnie, et L3g la faction de toute compagnie ? N0 voisin de
`carteEnVue` et `lieuEnVue`), au fil roguelite
(#5214 ; C1 touche `construire.mjs`) et au compte qui tient #4574 (M8). #5221 est libre ; il se prend à N2.

## 5. Pistes écartées

- **Une boucle de monde dans le projet, en attendant le tour commun** : une demi-migration (verbatim 7 de #5197) et
  une machinerie de jeu hors du noyau (verbatim 15).
- **Jouer chaque compagnie par `jouerLaCompagnie`** pour la déplacer : c'est un choix de l'écran du lieu, refusé hors
  de lui (`refusHorsDeLEcran`), pas une couture ; le détourner ferait du projet un faux joueur.
- **Faire du projet le jeu de stratégie** : H1 ; le siège du joueur s'ajoutera à la machinerie, pas au projet
  d'observation.
- **Dessiner la carte dans le projet** : H5, deux autres projets l'attendent.
- **La géographie à la base commune dès maintenant** : aucune place au schéma ni couture de composition (H2) ;
  elle y passe au deuxième lecteur, par #3534 L0.
- **Une chronique tenue par le projet** : un relevé des faits du monde est de la machinerie (verbatim 15), M8.
- **Poser toutes les compagnies au même lieu pour livrer P1 plus tôt** : un monde qui ne ressemble pas au monde, et un
  état de départ à refaire quand L3e livre l'écrivain.
- **Un script `<nom>:tests` par projet** : H7.
- **Un skill « créer un projet »** : le geste est outillé, la règle à `paths:` se charge d'elle-même ; un skill de plus
  serait un document que personne n'attend.

## 6. Hors périmètre

- Le contenu des lots du lieu (L4 à L9) et de #5214 au-delà des ordres de campagne.
- Le combat manuel dans `pions` (#5209) : l'observateur ne joue pas.
- Le titre du projet, qui revient à l'utilisateur.
