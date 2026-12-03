# Le tour de campagne du noyau, à zéro siège : ordres de l'IA, rencontres en parties dérivées, clôture

Ticket: #5753

Design du 2026-12-03, mesuré à `4ac86ec8` (`main`). Évaluation d'ingénierie, révisable : il ne tranche aucune règle de
jeu des livres (aucun livre autorisé ne décrit un tour de campagne à ordres secrets, relevé RAW de #5212 du
2026-11-28). Il couvre le lot A de #5221 (#5753) et les ordres de l'IA (#5695), qui touchent les mêmes fichiers ; le
lot B de #5221, les compagnies tenues par un siège humain, aura son propre design (§ 3.10). Il se supprime quand
#5753 est soldé.

## 1. Qualification

- **Demande** : #5221 (verbatim du 2026-11-28 : « Pas mal des choses que tu m'as remonté sont liés au système de jeu, ce
  n'est pas spécifique a notre jeu, c'est utile a tous les jeux ») ; N2 et N3 de `docs/plans/2026-12-02-monde-qui-joue-seul.md`
  (M1, M2, M3, M5, M6) ; contraintes D1 et D2 de #5325.
- **But réel** : que le monde avance de lui-même. Chaque compagnie de la carte reçoit un ordre ; les ordres se révèlent
  et se résolvent ensemble ; deux camps hostiles au même lieu se battent ; le temps avance d'un tour. Premier
  consommateur : Chroniques (#5585), à zéro siège ; ensuite la V2 de Malepierre (#5215) et le multijoueur (#5325).
- **Livrable** : machinerie du noyau, une couture d'hôte commune, des suites ; puis la configuration de Chroniques.
- **Fini** (lot A) : DoD de #5753 et de #5695 : trois tours à zéro siège et trois compagnies de l'IA, dont une
  collision résolue en rencontre, sauvés en plein tour (rencontre en attente) et rejoués à l'identique ; trois tours
  où le siège de l'hôte ordonne une compagnie non pilotée à côté d'une compagnie de l'IA ; un siège humain refusé sur
  une compagnie pilotée ; l'hôte texte joue un tour où l'IA ordonne.
- **Irréversible** : rien.

## 2. Mesure (à `4ac86ec8`)

- **Position** : `Compagnie.position: RefDeLieu | null` (`src/noyau/etat.ts:509-527`). Ses écrivains : l'op
  `deplacerCompagnie`, qui n'écrit que la compagnie du groupe (`avecLaPosition`, `src/noyau/compagnies.ts:69` ;
  `src/noyau/lieuFlow.ts:58-69`) ; `creerLaCompagnie`, qui pose la compagnie neuve au lieu du groupe
  (`src/noyau/partyFlow.ts:1257`) ; l'entrée d'une scène et le chargement d'un projet, pour la compagnie du groupe.
  Aucun ne pose une autre compagnie ailleurs qu'au lieu du groupe.
- **Faction** : `Compagnie.faction`, posée par l'op `changerDeFaction` pour la seule compagnie du groupe
  (`src/noyau/tenueFlow.ts:78-81`). Lecteurs : `factionsPresentes`, `tenantDe`, `attitudeEnvers`
  (`src/engine/factions.ts:53-68`).
- **Combat entre compagnies** : `lancerLeCombat(rencontre, onVictory, { adversaire })` (`src/noyau/combatSlice.ts:1802`)
  pose le camp « groupe » depuis `party` (`:1812`, `:1833`) et une seule compagnie adverse depuis sa réserve en
  `kind: 'ennemi'` (`:1834-1842`). Son verdict `refusDeLancerLeCombat` (`src/noyau/combatEffects.ts:1876-1900`) exige
  le même lieu que la compagnie du groupe. Au retour, `finalizeBattle` reporte chaque combattant dans `party` ET dans
  la réserve de sa compagnie (`src/noyau/combatFlow.ts:8087-8112`). L'issue se lit sur `kind`
  (`checkBattleOver`, `combatFlow.ts:8308-8334`), jamais sur `party`.
- **IA** : un héros est joué par l'IA en cadence `auto` ou s'il est d'une compagnie pilotée (`aiDriven`,
  `src/noyau/netOwnership.ts:333-336`). Un geste de l'IA passe par `jouerPourLIA` (`src/noyau/cascade.ts:2293`).
  Le pilote des compagnies (`src/noyau/piloteDesCompagnies.ts`) joue recrutement et plans à l'entretien de l'horloge
  (`src/noyau/horloge.ts:64`).
- **Boucle d'un combat** : l'hôte la porte (`jouerLaRencontre`, `src/hote/rencontre.ts` ; `jouerLeCombat`,
  `src/hote/combat.ts:95`). Le noyau n'a aucune boucle jusqu'à `battle.over`.
- **Trajet** : `devisDeTrajet(s, route, depuis, mode, opts)` (`src/noyau/travelFlow.ts:371-398`) calcule vitesse,
  heures par jour et plan de marche, mais lit `s.party` (`:385`, `:388`) ; `routesFrom` (`src/noyau/worldMap.ts:585`).
- **Entrer en scène avec un combat direct** : `Partie.entrer(EntreeEnScene)` (`src/noyau/partie.ts:133`,
  `src/noyau/lancementDeScenario.ts:118-130`), sous verdict.
- **Tirage** : `battleRng` est un singleton dont la save garde la graine de reprise (`src/noyau/battleRng.ts:15`) ;
  `fluxDerive(graine, ...segments): RNG` (`src/engine/dice.ts:55`), sans `graine()`.
- **Tenue d'un héros par un siège** : `net.ownership` (héros → siège), lu par `seatOwns` (`src/noyau/sieges.ts:272`) ;
  une compagnie pilotée refuse tout siège (`compagnieTenueDeLIntention`, `src/noyau/netOwnership.ts:837`).
- **Plusieurs parties** s'ouvrent dans un même contexte JS, une seule branchée, la suspendue gardant état, jetons et
  singletons, tirage compris (`src/noyau/partie.ts:6-8`). Les ids du monde viennent d'un compteur (`prochainId`) ;
  `marquerLesIdsPortes` l'avance au-delà des ids portés (`src/noyau/idsDuMonde.ts:52-55`).
- **Sorties de combat** : `victoire` et `defaite` remettent `battle: null` (`src/noyau/issueDeCombat.ts:51-89`) ; le
  butin et les PX de victoire vont à `party` (`choisirHeros`, `src/noyau/combatEffects.ts:1717-1720`).
- **Chroniques** : 97 lieux, 134 routes (90 à pied), chaque lieu mène à une scène `rencontre-<lieu>` de 8 × 8, sans
  rencontre ni ancre (`projets/chroniques/chroniques-projet.json`) ; aucun profil de compagnie (`contenu.ts:19`).

## 3. La forme

### 3.1 L'état du monde

- `EtatDeJeu.tourDeCampagne: TourDeCampagne | null`, `null` dans un jeu qui ne déclare aucun tour. Son premier
  écrivain est `ouvrirAuGroupe` : un jeu qui déclare un réglage (§ 3.3) ouvre une partie neuve au tour 1
  (`debut` = `gameTime`, `graine` = graine de reprise du tirage, le reste vide) ; une save rouverte garde le sien.
  `TourDeCampagne = { numero; debut: number /* gameTime */; graine: number; ordres: Partial<Record<IdDeCompagnie,
  OrdreDeCampagne>>; trajets: Partial<Record<IdDeCompagnie, TrajetDuTour>>; rencontres: RencontreDuTour[] }`.
  `rencontres` non vide : le tour est révélé et attend ses rencontres ; vide : il attend ses ordres.
- `TrajetDuTour = { route: Id; depuis: RefDeLieu; vers: RefDeLieu; arrivee: number }` : la marche d'une compagnie,
  qui survit aux tours jusqu'à l'arrivée. La position reste à `Compagnie.position` (`null` en route) : le trajet
  n'en est pas une seconde forme, il dit seulement où mène la route.
- `RencontreDuTour = { lieu: RefDeLieu; camps: readonly [IdDeCompagnie[], IdDeCompagnie[]] }`.
- Tout entre dans la `SaveGame` (famille « du monde » de D1 de #5325) ; la lecture d'une save juge les ids de
  compagnie et de lieu.

### 3.2 Un seul écrivain de la position et de la faction (M1, M5)

- L'op `deplacerCompagnie` reçoit `compagnie?: { id }` (absente : la compagnie du groupe), et `changerDeFaction`
  aussi. `avecLaPosition` prend la compagnie en paramètre. Départs et arrivées du tour passent par cette op, jamais
  par une écriture directe.
- Le verbe `creerLaCompagnie` reste au lieu du groupe ; une compagnie se pose ailleurs par l'op. Un projet pose ses
  compagnies de départ par un Flow de son paquet (ops `deplacerCompagnie` et `changerDeFaction` sur la compagnie),
  joué à l'ouverture comme tout fait du monde.

### 3.3 La configuration du jeu

`JeuOuvert.reglageDuTour: ReglageDuTour | null` (clé distincte de l'état du tour, `EtatDeJeu.reglageDuTour`), posé par l'hôte à chaque ouverture comme `profilsDeCompagnie`, local
au client (`LOCALES_AU_CLIENT`). `ReglageDuTour = { duree: number /* minutes */; rencontre: string }` : la durée d'un
tour, et l'id de la rencontre, à ancre `adversaire`, que porte la scène de chaque lieu (`MapPlace.scene`). Le verdict
d'ouverture refuse une durée non entière ou nulle, et un lieu de la carte dont la scène manque ou ne porte pas cette
rencontre. Le noyau ne porte aucune valeur du projet : durée, rencontre, compagnies, factions et profils sont à lui.

### 3.4 Qui tient une compagnie (lot A)

Une compagnie pilotée (`Compagnie.pilotage`) est tenue par l'IA : un siège qui joue `ordonner` sur elle est refusé par
la couture existante (`compagnieTenueDeLIntention`, `src/noyau/netOwnership.ts:837`), la route d'`ordonner` nommant
la compagnie en sujet. Une autre compagnie que celle du groupe suit le repli universel de la route (`intentAllowedFor`,
`:843-845`) ; la règle de route qui la donne à un siège précis est du lot B.

**Garde du lot** : `resoudreLeTour` est refusé tant que la compagnie du groupe est sur la carte avec un membre vivant :
son groupe engagé vit dans `party` (`etat.ts:509-527`), et sa rencontre est le lot B. Le seul jeu à tour aujourd'hui,
Chroniques, n'a pas de groupe.

### 3.5 Les ordres (phase 1)

- `OrdreDeCampagne = { verbe: 'tenir' } | { verbe: 'deplacer'; route: Id; vers: RefDeLieu }`.
- Verbe `ordonner(compagnie, ordre)`, classe `monde`. Ordres possibles (`ordresPossibles`) : `tenir`, et `deplacer`
  par chaque route du lieu ouverte au mode `pied` (`routesFrom`). Refusé : aucun tour déclaré, compagnie en route
  (son trajet la mène), sans membre vivant, hors carte, ou tour révélé. Un ordre se change jusqu'à la révélation.
- **Le voyage du groupe** (`partirEnVoyage`) est refusé dans une partie à tour : se déplacer est un ordre du tour
  (D1 de #5325). Un seul trajet de compagnie survit, celui du tour.
- **La marche à pied** est une valeur maison du tour (aucun livre ne décrit ce tour) : une compagnie marche ; les
  barges et diligences ont leurs passages payants, qu'un ordre n'achète pas.

### 3.6 L'IA donne ses ordres (#5695)

À la révélation, avant tout calcul, chaque compagnie pilotée sans ordre donne le sien par `jouerPourLIA` et le verbe
`ordonner`, comme un siège. Le choix suit le profil (`ProfilDeCompagnie.ordres?: { cible: 'conquerir' }`, déclaré par
le projet) : marcher vers le lieu le plus proche (Dijkstra en km sur les routes à pied, égalité par id) dont le tenant
n'est pas sa faction, par la route du premier pas ; tenir s'il est déjà sur un tel lieu, ou s'il n'en existe aucun.
Sans `ordres` : tenir. Le choix ne tire aucun dé : il se lit sur l'état, donc la même graine rejoue les mêmes ordres.

### 3.7 La révélation et la résolution (phase 2)

Verbe `resoudreLeTour()`, classe `monde`. Refusé sans tour déclaré, en combat, sous une fenêtre qui tient la main, tour déjà révélé, et
sous la garde du lot (§ 3.4). Une compagnie non pilotée sans ordre tient. Il joue, dans l'ordre de `compagnies` :

1. Les ordres de l'IA (§ 3.6).
2. Les départs : `deplacer` pose `trajets[c]` (arrivée = `debut` + durée de marche lue sur `devisDeTrajet`, qui
   reçoit l'effectif de marche en paramètre au lieu de lire `s.party`, en mode `pied`, chaque jour comptant 24 h) et
   joue `deplacerCompagnie { compagnie: c, vers: null }`.
3. Le temps avance de `duree` (`avancerLeTemps`). La suite (arrivées et collisions) est une clôture de la table
   `clotures`, `reprendreLeTour` : si l'entretien ouvre une séquence, elle se joue après sa fermeture.
4. Les arrivées : tout trajet dont `arrivee` ≤ `gameTime` joue `deplacerCompagnie { compagnie, vers }` et s'efface.
5. Les collisions, lieu par lieu dans l'ordre de `worldMap.places` : les compagnies présentes à membre vivant se
   partagent en deux camps. Le premier camp est la première compagnie présente et toute compagnie présente qui ne lui
   est pas hostile ; le second, les compagnies hostiles à elle (attitude `hostile` dans un sens ou l'autre,
   `attitudeEnvers` entre leurs factions ; sans faction : neutre). Un second camp non vide fait une
   `RencontreDuTour`. Trois factions mutuellement hostiles au même lieu font encore deux camps ; #5210 fera un camp
   par faction (courrier « Prérequis partagé » posé sur #5210).
6. Sans rencontre : clôture (§ 3.9).

### 3.8 Les rencontres, chacune dans sa partie dérivée (D1, D2 de #5325)

Le monde n'a aucune scène pendant la résolution ; chaque rencontre se joue dans une partie dérivée, et revient au monde
par un rapport. Le groupe humain ne quitte donc jamais sa propre partie, et aucun butin ne lui va par erreur.

- **Dériver** : `partieDeLaRencontre(monde, i) → SaveGame` (PUR) : la save du monde, sans scène, sa compagnie du
  groupe (vide et hors carte, garde du § 3.4), ses seules compagnies du lieu, la graine
  `fluxDerive(graine, numero, cleDuNoeud(lieu)).graine()` (le type de retour de `fluxDerive` s'élargit à
  `RNGAGraine`, sans second hachage). Rouverte par l'hôte (`rouvrirLaSauvegarde`). L'hôte ne dérive la rencontre
  i + 1 qu'après le rendu de la rencontre i (les ids, ci-dessous) : elle dérive toujours la première rencontre en
  attente. Elle la rouvre sous un pilotage explicite (`{ cadence: 'auto', desFixes }`, les dés fixés lus sur la partie
  du monde), jamais sous les préférences de l'hôte (`src/hote/partie.ts:171`), et la ferme après le rendu.
- **Jouer** : l'hôte entre par la porte existante, `Partie.entrer({ scene, combat: { rencontre, camps } })`, la scène du
  lieu et la rencontre du réglage, les camps lus dans la rencontre en attente de la partie dérivée ; aucun verbe neuf.
  `lancerLeCombat` généralise son option : `adversaire` devient
  `camps?: { groupe?: AdversaireDuCombat[]; adverses: AdversaireDuCombat[] }`. Sans `groupe`, le camp « groupe » est
  `party`, comme aujourd'hui ; avec, `party` doit être vide et ce sont les membres vivants des réserves listées, en
  `kind: 'heros'`, au départ de la scène ; les adverses se forment à l'ancre de la rencontre. Le verdict
  `refusDeLancerLeCombat` exige que toutes les compagnies soient au même lieu et ne compare à la compagnie du groupe
  que sans `groupe`. Le camp `groupe` est joué par l'IA en cadence `auto`, ou par le pilotage de sa compagnie
  (`aiDriven`) ; le camp `adverses`, `kind: 'ennemi'`, par l'IA à défaut de `gmSeat` : la partie dérivée n'a pas de
  siège humain (lot A). Sans `groupe`, le plafond `tailleDuGroupe` vaut toujours pour l'adversaire ; avec, il ne vaut
  pas (une compagnie a de 5 à 15 membres, #5199). `EntreeEnScene.combat` (`src/noyau/lancementDeScenario.ts:120`),
  `MachinerieDuNoyau.lancerLeCombat` (`src/noyau/machinerieDuNoyau.ts:72`) et malepierre migrent ; l'ancre de scène
  `EncounterDef.adversaire` reste, c'est un point d'entrée.
- **Le butin** : une partie dérivée n'a pas de groupe engagé (`party` vide) ; le combat n'a pas de `onVictory` ; ce
  que portent les vaincus reste sur eux, rendu à leur réserve par `finalizeBattle`. Le butin entre camps naîtra avec
  son premier lecteur.
- **Rapporter** : `rapportDeLaRencontre(partie) → RapportDeRencontre = { lieu; numero; issue: 'victoire' | 'defaite'
  | 'impasse'; compagnies: Compagnie[]; possessions: Possession[]; journal: EntreeDuJournal[] }`, les possessions
  étant celles dont le propriétaire est un membre (`finalizeBattle` y écrit bêtes et montures,
  `src/noyau/combatFlow.ts:8133-8155`), l'issue lue au camp « groupe » par l'hôte
  (`jouerLeCombat`). Verbe du monde `rendreLaRencontre(rapport)` : il valide le rapport à la frontière (le lieu et le
  tour de la première rencontre en attente, les mêmes compagnies, les mêmes membres), remplace la seule `reserve` de
  ces compagnies (jamais leur position ni leur faction, dont l'op reste le seul écrivain) et les possessions de leurs
  membres, avance le compteur d'ids
  du monde au-delà des ids portés (`marquerLesIdsPortes`), ajoute le journal, retire la rencontre.
- **La prise du lieu**, valeur maison du tour (lacune du système, révisable) : si le tenant du lieu est une faction
  du camp vaincu, ou personne, la faction de la première compagnie du camp vainqueur devient le tenant (op
  `changerDeTenant`). Le vaincu qui survit reste au lieu : le tour suivant, son ordre (le sien ou celui de l'IA) le
  fait partir ou se rebattre. Aucune retraite automatique n'est écrite.
- **L'hôte** : `jouerLeTourDeCampagne(o, ecoute)` (`src/hote/tour.ts`) envoie `resoudreLeTour`, joue les fenêtres du
  monde qui ont un geste attendu jusqu'au repos (l'entretien peut ouvrir une séquence avant la clôture
  `reprendreLeTour`), comme le fait `jouerLaRencontre`, puis, pour chaque rencontre, dérive la partie, y entre, joue `jouerLeCombat` en cadence `auto`, rend le
  rapport par `rendreLaRencontre`, et rend les issues avec leurs pas (rejeu dans `pions`). La
  boucle du combat reste à l'hôte. L'hôte texte joue les mêmes verbes.

### 3.9 La clôture (phase 4)

Quand aucune rencontre n'attend : `numero + 1`, `debut = gameTime`, `ordres = {}`, `graine` = graine de reprise du
tirage. Chaque fait du tour (ordre révélé, départ, arrivée, rencontre et issue, changement de tenant) s'écrit au
journal du noyau en entrée typée (`ecrireAuJournal`), que la chronique de #5585 relit.

### 3.10 Ce qui reste à d'autres tickets, et pourquoi

- **Le lot B (#5221)** : les compagnies tenues par un siège humain. Il pose la règle de route d'`ordonner` vers le siège
  qui tient les membres (et une compagnie partagée entre deux sièges), le secret par siège de la projection, la
  rencontre où entre la compagnie du groupe (son `party`, toujours au camp `groupe` : un camp `kind: 'ennemi'` est
  joué par le `gmSeat`, `src/noyau/sieges.ts:253-257`), l'échéance et le rattrapage par l'IA (ordres, bataille et
  après-bataille, D2.4 de #5325), le passage de main au même écran (commentaire de #5221 du 2026-11-29), et le DoD
  « deux sièges et une IA ». Le découpage est consigné au ticket le 2026-12-03 : les deux rondes du jugement ont buté
  sur cette seule famille.
- **D1 entier** (la table des 135 clés de la save, les parties de bande en phase 3, la plage d'ids par partie) :
  lot 1 de #5325. Ce lot n'en prend que ce que ses rencontres exigent : une partie dérivée et son rapport typé,
  limité aux réserves des compagnies du lieu, au journal et aux ids portés.
- **« Explorer » et les verbes d'ordre déclarés par un projet** : aucun ordre de compagnie n'a de lecteur ;
  l'exploration de #5274 est ouverte. Ticket de suite #5755, sous #5221.
- **Les Effets des lieux à la clôture** (#5064) : ouverts avec #5064, qui n'a pas d'Effet de lieu à jouer.
- **#5212 ne bloque plus** : ses lots L2 (#5473) et L3 (#5474) sont fermés et livrent tenue, factions et
  compagnies posées ; le reste de son DoD (scène de test, hôte texte) n'est pas lu par le tour.

### 3.11 La partie sans siège (M6)

Une partie ouvre toujours la compagnie du groupe (amendement A1 du lieu). Sans siège, elle reste vide et hors carte :
elle n'a ni ordre ni rencontre. `checkPartyWiped` est neutre à `party` vide (`src/noyau/partyWipe.ts:53`).

## 4. Lots (un chantier, `chantier/5753`)

| Lot | Contenu | Preuve |
|---|---|---|
| T1 | Ops `deplacerCompagnie` et `changerDeFaction` sur toute compagnie ; `fluxDerive` à graine | suite des ops : une compagnie quelconque déplacée et ralliée, une inconnue refusée |
| T2 | État, réglage, premier tour à l'ouverture, `ordonner`, `resoudreLeTour`, `devisDeTrajet` à effectif, départs, arrivées par clôture, collisions, clôture ; voyage refusé sous tour ; save | suite du tour (sans combat) |
| T3 | `lancerLeCombat` à camps ; partie dérivée, entrée par `Partie.entrer`, rapport, `rendreLaRencontre`, prise ; `jouerLeTourDeCampagne` ; malepierre migré | `src/hote/tour.hors-store.test.ts` : trois tours à zéro siège et trois compagnies de l'IA, une collision résolue et rendue, une save prise rencontre en attente rechargée et rejouée à l'identique ; `npm test -- projets/malepierre` |
| T4 (#5695) | `ProfilDeCompagnie.ordres`, ordres de l'IA, refus d'un siège humain ; hôte texte | même suite : trois tours où le siège de l'hôte ordonne une compagnie non pilotée à côté d'une compagnie de l'IA, la même graine rejouant les mêmes ordres ; refus d'un siège sur la compagnie pilotée ; l'hôte texte joue un tour où l'IA ordonne |
| P2 (#5585) | Chroniques : factions, compagnies de départ, profils, rencontre de chaque scène, page qui joue le tour, chronique | recette : dix tours à la graine 1, identiques au rechargement ; un combat rejoué |

## 5. Pistes écartées

- **Une boucle de monde dans le projet** : verbatims 7 et 15 de #5197.
- **Jouer la rencontre dans la partie du monde** : la scène et le butin du groupe humain en seraient changés (jugement
  v1, point 3) ; D1 de #5325 l'écarte.
- **Jouer chaque compagnie en la rendant compagnie du groupe** (`jouerLaCompagnie`) : refusé hors de l'écran du lieu,
  et refusé pour une compagnie pilotée (`lieuFlow.ts:132-139`) ; un faux joueur.
- **Résoudre les collisions par la Puissance de bataille** (`src/engine/massBattle.ts`) : H4 de l'épique retient le
  combat tactique automatique, rejouable.
- **Attendre #5210** : deux camps couvrent deux factions rivales et leurs alliés ; #5210 ne change que le partage.
- **Une retraite automatique du vaincu** : aucun lecteur ne l'exige ; l'ordre du tour suivant décide.
- **Collisions sur une route** : le ticket ne vise que le même lieu.

## 6. Jugement

Ronde 1 (juge neuf, 2026-12-03) : CORRIGER, cinq points bloquants (aucun écrivain de position ni de faction pour une
compagnie quelconque ; un second écrivain de position ; la rencontre jouée dans la partie du monde ; deux sièges non
définis ; l'échéance et le rattrapage renvoyés sans citation) et huit à corriger, intégrés en v2.

Ronde 2 (juge neuf, 2026-12-03) sur la v2 : CORRIGER. Dix points résolus ; trois bloquants l'étaient en partie, tous
sur la compagnie d'un siège humain (sa rencontre, sa tenue, le rattrapage d'une bataille, le passage de main), plus un
point neuf de la même famille (le camp adverse d'un siège joué par le `gmSeat`) et quatre mineurs (ids des parties
dérivées, type de `fluxDerive`, une citation, le rapport qui écrivait la position). Diagnostic : le livrable voulait
fermer deux classes, dont une ne convergeait pas. Recadrage en v3 : il ne ferme plus que le lot A (#5753), les
quatre mineurs intégrés ; le lot B reste à #5221. Livrable neuf, jugé en ronde neuve.

Ronde 1 du lot A (juge neuf, 2026-12-03) sur la v3 : CORRIGER, quatre bloquants (DoD de #5695 réécrit à zéro siège
et hôte texte absent ; clé `tourDeCampagne` partagée entre réglage et état ; `livrerLaRencontre` doublant
`Partie.entrer` ; aucun refus sans tour déclaré) et six à corriger (possessions hors du rapport ; pilotage de la partie
dérivée pris aux préférences de l'hôte ; fenêtres du monde non jouées par l'hôte ; parallèle à `devisDeTrajet` ; DoD
réparti sur deux suites ; renvois non tracés). Tous de forme locale, intégrés en v4 sans nouvelle ronde ; la v4 se
prouve par sa suite et par le juge du diff.
